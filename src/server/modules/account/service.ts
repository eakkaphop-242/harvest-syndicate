import { createHash } from "node:crypto";
import express, { type Request, type Response, type Router } from "express";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { listStores } from "../inventory/storage.js";
import { BALANCE } from "../../../shared/balance-config.js";
import { freshView } from "../../../shared/spoilage.js";
import { staminaNow } from "../../../shared/stamina.js";
import { AccountCode, CharacterAppearance, CharacterCreate, type CharacterCreateInput, type CharacterAppearance as CharacterAppearanceInput } from "../../../shared/protocol.js";
import { log } from "../../core/log.js";
import { accounts, bills, characterArchive, farmPlots, inventoryItems, players, sessions } from "../../db/schema/index.js";
import { pgError, withTx } from "../../db/tx.js";
import type { Database, Tx } from "../../db/types.js";
import { parseCookies, serializeCookie } from "./cookies.js";
import { exchangeGoogleCode, googleAuthUrl, pkcePair, randomToken, type FetchLike, type GoogleClient } from "./google.js";

/**
 * บัญชี + ล็อกอิน + ตัวละคร (#37 · มติ docs/tech/19 ข้อ 0.4–0.5)
 * - Google Login → session (cookie `hs_session` สำหรับเบราว์เซอร์ หรือ `Authorization: Bearer` สำหรับสคริปต์)
 * - 1 บัญชี = 1 ตัวละคร · ลบตัวละคร = ล้างหมด เหลือชื่อใน `character_archive`
 */
export const SESSION_COOKIE = "hs_session";
/** ผูก OAuth `state` กับเบราว์เซอร์ที่กดล็อกอิน — กันส่งลิงก์ callback ให้คนอื่นแล้วเขาล็อกอินเป็นบัญชีเรา (login CSRF) */
export const STATE_COOKIE = "hs_oauth_state";
const OAUTH_PENDING_MS = 10 * 60_000; // รอผู้เล่นกดเลือกบัญชีที่หน้า Google ได้นานเท่านี้ (ค่าเทคนิค)
const MAX_OAUTH_PENDING = 1_000;
const NAME_PATTERN = /^[\p{L}\p{M}\p{N}_\- ]+$/u;

export interface AccountConfig {
  google?: GoogleClient;
  redirectUris: string[];
  allowedOrigins: string[];
  trustProxy: boolean;
  sessionTtlDays: number;
  devLogin: boolean;
  nameMin: number;
  nameMax: number;
  deleteCooldownHours: number;
}

/** เงื่อนไขห้ามลบตัวละคร — คุก (Domain D) ยังไม่มีระบบ → ค่าเริ่ม `false` (ยังไม่มีใครติดคุกได้) ต่อของจริงเมื่อทำ `crime` */
export interface DeleteGuards {
  hasDebt(tx: Tx, playerId: number): Promise<boolean>;
  isJailed(tx: Tx, playerId: number): Promise<boolean>;
}

export const defaultDeleteGuards: DeleteGuards = {
  async hasDebt(tx, playerId) {
    const [row] = await tx.select({ n: sql<number>`count(*)::int` }).from(bills).where(and(eq(bills.playerId, playerId), isNull(bills.paidAt)));
    return (row?.n ?? 0) > 0;
  },
  async isJailed() { return false; },
};

export type AuthResult = { ok: true; accountId: number; playerId: number | null } | { ok: false; code: AccountCode };

export interface AccountDeps {
  db: () => Database;
  config: AccountConfig;
  fetch?: FetchLike;
  now?: () => number;
  guards?: DeleteGuards;
  /** หลังสร้างตัวละคร ใน Tx เดียวกัน (ชุดเริ่มต้น #78) — โยน error = ไม่สร้างตัวละคร */
  onCharacterCreated?: (tx: Tx, playerId: number, nowMs: number) => Promise<void>;
  /** แจ้งห้องเกมให้เตะตัวละครที่เพิ่งถูกลบ */
  onCharacterDeleted?: (playerId: number) => void;
  /** แจ้งห้องเกมเมื่อบัญชีล็อกอินใหม่จากเครื่อง/เบราว์เซอร์อื่น → เตะห้องเก่าและยกเลิกสิทธิ์ reconnect */
  onSessionReplaced?: (playerId: number) => void;
  /** แจ้งห้องเกมเมื่อออกจากระบบ → ตัดสายห้องที่ยังเปิดค้างอยู่ทันที */
  onSessionRevoked?: (playerId: number) => void;
  /** หลังบันทึกแล้ว: มีตัวละครเกิด/ถูกลบ → เจ้าของแปลงอาจเปลี่ยน (กระดานย่าน) */
  onRosterChanged?: () => void;
}

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

export function createAccounts(deps: AccountDeps) {
  const cfg = deps.config;
  const now = deps.now ?? Date.now;
  const fetchImpl: FetchLike = deps.fetch ?? ((url, init) => fetch(url, init));
  const guards = deps.guards ?? defaultDeleteGuards;
  /** state → ข้อมูลรอ callback (process เดียว ตามมติ 19 ข้อ 0.1 — restart ระหว่างล็อกอินแค่ต้องกดใหม่) */
  const pending = new Map<string, { verifier: string; redirectUri: string; origin: string; expiresAt: number }>();

  // ---------- session ----------
  async function createSession(accountId: number) {
    const token = randomToken(32);
    const t = now();
    const playerId = await withTx(deps.db(), async (tx) => {
      const [acc] = await tx.select({ playerId: accounts.playerId }).from(accounts).where(eq(accounts.id, accountId)).for("update");
      // 1 บัญชี = 1 active session: ล็อกอินใหม่จากเบราว์เซอร์/เครื่องอื่น → เพิกถอน session เก่าทั้งหมดทันที
      await tx.update(sessions).set({ revokedAt: new Date(t) }).where(and(eq(sessions.accountId, accountId), isNull(sessions.revokedAt)));
      await tx.insert(sessions).values({ tokenHash: hashToken(token), accountId, createdAt: new Date(t), expiresAt: new Date(t + cfg.sessionTtlDays * 86_400_000) });
      await tx.update(accounts).set({ lastLoginAt: new Date(t) }).where(eq(accounts.id, accountId));
      return acc?.playerId ?? null;
    });
    if (playerId != null) deps.onSessionReplaced?.(playerId);
    return token;
  }

  async function resolveToken(token: string | undefined): Promise<AuthResult> {
    if (!token) return { ok: false, code: "account.unauthenticated" };
    const [row] = await deps.db()
      .select({ accountId: accounts.id, playerId: accounts.playerId })
      .from(sessions)
      .innerJoin(accounts, eq(accounts.id, sessions.accountId))
      .where(and(eq(sessions.tokenHash, hashToken(token)), isNull(sessions.revokedAt), gt(sessions.expiresAt, new Date(now()))));
    return row ? { ok: true, ...row } : { ok: false, code: "account.unauthenticated" };
  }

  /**
   * ใช้ทั้ง HTTP และ WebSocket: token จาก Bearer/`_authToken` ไม่ต้องเช็ก origin (เบราว์เซอร์ไม่แนบเอง)
   * ส่วน cookie เบราว์เซอร์แนบให้อัตโนมัติ → ต้องมาจาก origin ที่อนุญาตเท่านั้น (กัน CSRF / Cross-Site WebSocket Hijacking)
   */
  async function authenticate(a: { bearer?: string | null; cookieHeader?: string | null; origin?: string | null; safeMethod?: boolean }): Promise<AuthResult> {
    if (a.bearer) return resolveToken(a.bearer);
    const cookie = parseCookies(a.cookieHeader)[SESSION_COOKIE];
    if (!cookie) return { ok: false, code: "account.unauthenticated" };
    if (!a.safeMethod && (!a.origin || !cfg.allowedOrigins.includes(a.origin))) return { ok: false, code: "account.bad_origin" };
    return resolveToken(cookie);
  }

  // ---------- HTTP helpers ----------
  const publicOrigin = (req: Request) => {
    const fwd = (h: string) => (cfg.trustProxy ? String(req.headers[h] ?? "").split(",")[0]!.trim() : "");
    const proto = fwd("x-forwarded-proto") || req.protocol;
    const host = fwd("x-forwarded-host") || req.headers.host || "";
    return `${proto}://${host}`;
  };
  const bearerOf = (req: Request) => {
    const h = req.headers.authorization;
    return h?.startsWith("Bearer ") ? h.slice(7).trim() : null;
  };
  const authReq = (req: Request) =>
    authenticate({ bearer: bearerOf(req), cookieHeader: req.headers.cookie, origin: req.headers.origin ?? null, safeMethod: req.method === "GET" });
  const fail = (res: Response, status: number, code: AccountCode) => void res.status(status).json({ ok: false, code });
  const setSessionCookie = (res: Response, origin: string, token: string, maxAgeSec: number) =>
    res.append("Set-Cookie", serializeCookie(SESSION_COOKIE, token, { maxAgeSec, secure: origin.startsWith("https:") }));
  const setStateCookie = (res: Response, origin: string, state: string, maxAgeSec: number) =>
    res.append("Set-Cookie", serializeCookie(STATE_COOKIE, state, { maxAgeSec, secure: origin.startsWith("https:"), path: "/api/auth" }));

  async function upsertAccount(googleSub: string) {
    const [row] = await deps.db().insert(accounts).values({ googleSub }).onConflictDoUpdate({ target: accounts.googleSub, set: { googleSub } }).returning({ id: accounts.id });
    return row!.id;
  }

  // ---------- ตัวละคร ----------
  async function createCharacter(accountId: number, input: CharacterCreateInput): Promise<{ ok: true; playerId: number } | { ok: false; code: AccountCode }> {
    const name = input.name.normalize("NFC").trim().replace(/\s+/g, " ");
    const len = [...name].length;
    if (len < cfg.nameMin || len > cfg.nameMax || !NAME_PATTERN.test(name)) return { ok: false, code: "account.invalid_name" };
    try {
      const r = await withTx(deps.db(), async (tx) => {
        const [acc] = await tx.select().from(accounts).where(eq(accounts.id, accountId)).for("update");
        if (!acc) return { ok: false as const, code: "account.unauthenticated" as const };
        if (acc.playerId != null) return { ok: false as const, code: "account.has_character" as const };
        const [p] = await tx.insert(players).values({
          name,
          appearance: input.appearance,
        }).returning({ id: players.id });
        await tx.update(accounts).set({ playerId: p!.id }).where(eq(accounts.id, accountId));
        await deps.onCharacterCreated?.(tx, p!.id, now());
        return { ok: true as const, playerId: p!.id };
      });
      if (r.ok) deps.onRosterChanged?.();
      return r;
    } catch (e) {
      const { code, constraint } = pgError(e);
      if (code === "23505" && constraint === "players_name_unique") return { ok: false, code: "account.name_taken" };
      throw e;
    }
  }

  async function updateCharacterAppearance(accountId: number, appearance: CharacterAppearanceInput): Promise<{ ok: true } | { ok: false; code: AccountCode }> {
    return withTx(deps.db(), async (tx) => {
      const [acc] = await tx.select({ playerId: accounts.playerId }).from(accounts).where(eq(accounts.id, accountId)).for("update");
      if (!acc) return { ok: false, code: "account.unauthenticated" };
      if (acc.playerId == null) return { ok: false, code: "account.no_character" };
      const [player] = await tx.update(players).set({ appearance }).where(eq(players.id, acc.playerId)).returning({ id: players.id });
      if (!player) return { ok: false, code: "account.no_character" };
      return { ok: true };
    });
  }

  async function deleteCharacter(accountId: number): Promise<{ ok: true; playerId: number } | { ok: false; code: AccountCode }> {
    const t = now();
    const r = await withTx(deps.db(), async (tx) => {
      const [acc] = await tx.select().from(accounts).where(eq(accounts.id, accountId)).for("update");
      if (!acc?.playerId) return { ok: false as const, code: "account.no_character" as const };
      const last = acc.lastCharacterDeletedAt?.getTime();
      if (last != null && t - last < cfg.deleteCooldownHours * 3_600_000) return { ok: false as const, code: "account.delete_cooldown" as const };
      const [p] = await tx.select().from(players).where(eq(players.id, acc.playerId)).for("update");
      if (!p) return { ok: false as const, code: "account.no_character" as const };
      if (await guards.hasDebt(tx, p.id)) return { ok: false as const, code: "account.has_debt" as const };
      if (await guards.isJailed(tx, p.id)) return { ok: false as const, code: "account.in_jail" as const };
      await tx.insert(characterArchive).values({ accountId, name: p.name, createdAt: p.createdAt, deletedAt: new Date(t) });
      // ล้างหมด: ตารางที่ผูกผู้เล่นทุกตัว onDelete cascade (เงิน/ledger/ของ/ฟาร์ม/บิล/เหตุการณ์) · accounts.player_id → null
      await tx.delete(players).where(eq(players.id, p.id));
      await tx.update(accounts).set({ lastCharacterDeletedAt: new Date(t) }).where(eq(accounts.id, accountId));
      return { ok: true as const, playerId: p.id };
    });
    if (r.ok) { deps.onCharacterDeleted?.(r.playerId); deps.onRosterChanged?.(); }
    return r;
  }

  // ---------- routes (ติดใต้ /api) ----------
  function routes(r: Router) {
    const json = express.json({ limit: "4kb" });

    r.get("/auth/google", (req, res) => {
      const origin = publicOrigin(req);
      if (!cfg.google) {
        const browserOrigin = cfg.redirectUris.some((uri) => new URL(uri).origin === origin);
        if (req.accepts("html") && browserOrigin) return res.redirect(302, `${origin}/?login_error=account.google_not_configured`);
        return fail(res, 503, "account.google_not_configured");
      }
      const redirectUri = cfg.redirectUris.find((u) => new URL(u).origin === origin);
      if (!redirectUri) return fail(res, 400, "account.bad_origin");
      for (const [k, v] of pending) if (v.expiresAt < now()) pending.delete(k);
      while (pending.size >= MAX_OAUTH_PENDING) {
        const oldest = pending.keys().next().value;
        if (oldest === undefined) break;
        pending.delete(oldest);
      }
      const state = randomToken(24);
      const { verifier, challenge } = pkcePair();
      pending.set(state, { verifier, redirectUri, origin, expiresAt: now() + OAUTH_PENDING_MS });
      setStateCookie(res, origin, state, OAUTH_PENDING_MS / 1000);
      res.redirect(302, googleAuthUrl(cfg.google, { redirectUri, state, challenge }));
    });

    r.get("/auth/google/callback", async (req, res) => {
      const state = typeof req.query.state === "string" ? req.query.state : "";
      const p = pending.get(state);
      pending.delete(state);
      const sameBrowser = !!state && parseCookies(req.headers.cookie)[STATE_COOKIE] === state;
      if (!cfg.google || !p || !sameBrowser || p.expiresAt < now() || typeof req.query.code !== "string") return fail(res, 400, "account.google_failed");
      setStateCookie(res, p.origin, "", 0);
      try {
        const { sub } = await exchangeGoogleCode(cfg.google, { code: req.query.code, redirectUri: p.redirectUri, verifier: p.verifier }, fetchImpl, now());
        const token = await createSession(await upsertAccount(sub));
        setSessionCookie(res, p.origin, token, cfg.sessionTtlDays * 86_400);
        res.redirect(302, `${p.origin}/`);
      } catch (e) {
        log.warn("Google login ไม่สำเร็จ", { reason: (e as Error).message });
        res.redirect(302, `${p.origin}/?login_error=account.google_failed`);
      }
    });

    if (cfg.devLogin) {
      /** ลองบนเครื่องเท่านั้น: ล็อกอินเป็นบัญชีปลอม `dev:<devId>` (production บูตไม่ผ่านถ้าเปิด DEV_LOGIN) */
      r.post("/auth/dev-login", json, async (req, res) => {
        const devId = typeof req.body?.devId === "string" ? req.body.devId.trim() : "";
        if (!/^[a-z0-9_-]{1,32}$/i.test(devId)) return fail(res, 400, "invalid_payload");
        const token = await createSession(await upsertAccount(`dev:${devId}`));
        setSessionCookie(res, publicOrigin(req), token, cfg.sessionTtlDays * 86_400);
        res.json({ ok: true, token });
      });
    }

    r.get("/auth/me", async (req, res) => {
      const a = await authReq(req);
      if (!a.ok) return fail(res, 401, a.code);
      const [p] = a.playerId == null ? [] : await deps.db().select({
        id: players.id,
        name: players.name,
        appearance: players.appearance,
      }).from(players).where(eq(players.id, a.playerId));
      res.json({ ok: true, character: p ?? null });
    });

    r.post("/auth/logout", async (req, res) => {
      const a = await authReq(req);
      if (!a.ok) return fail(res, a.code === "account.bad_origin" ? 403 : 401, a.code);
      const token = bearerOf(req) ?? parseCookies(req.headers.cookie)[SESSION_COOKIE]!;
      await deps.db().update(sessions).set({ revokedAt: new Date(now()) }).where(eq(sessions.tokenHash, hashToken(token)));
      if (a.playerId != null) deps.onSessionRevoked?.(a.playerId);
      setSessionCookie(res, publicOrigin(req), "", 0);
      res.json({ ok: true });
    });

    /** ข้อมูลส่วนตัวของตัวละครเรา (เงิน/แปลง/กระเป๋า) — คนอื่นในห้องไม่เห็น */
    r.get("/character", async (req, res) => {
      const a = await authReq(req);
      if (!a.ok) return fail(res, 401, a.code);
      if (a.playerId == null) return fail(res, 404, "account.no_character");
      const db = deps.db();
      const [p] = await db.select({
        name: players.name,
        cash: players.cash,
        appearance: players.appearance,
        stamina: players.stamina,
        staminaAt: players.staminaAt,
      }).from(players).where(eq(players.id, a.playerId));
      const plots = await db.select({ zone: farmPlots.zone, plot: farmPlots.plot }).from(farmPlots).where(eq(farmPlots.ownerId, a.playerId));
      const now = Date.now();
      const maxStamina = BALANCE.stamina.max;
      const currentStamina =
        p?.stamina == null || p?.staminaAt == null
          ? maxStamina
          : Math.round(staminaNow({ value: p.stamina, updatedAtMs: p.staminaAt.getTime() }, now));
      const rows = await db.select().from(inventoryItems).where(and(eq(inventoryItems.playerId, a.playerId), eq(inventoryItems.container, "backpack"))).orderBy(inventoryItems.slot);
      // ดาว/ความสด ณ ตอนนี้ (#53) — client นับต่อเองได้จาก agedHours ด้วย shared/spoilage.ts
      const backpack = rows.map((i) => {
        const v = freshView(i, "backpack", now);
        return { slot: i.slot, itemId: i.itemId, qty: i.qty, star: v.star, freshness: v.stage, agedHours: v.agedHours };
      });
      res.json({
        ok: true,
        character: {
          name: p?.name,
          cash: p?.cash,
          appearance: p?.appearance,
          stamina: { current: currentStamina, max: maxStamina },
          plots,
          backpack,
          stores: await listStores(db, a.playerId, now),
        },
      });
    });

    r.post("/character", json, async (req, res) => {
      const a = await authReq(req);
      if (!a.ok) return fail(res, a.code === "account.bad_origin" ? 403 : 401, a.code);
      const body = CharacterCreate.safeParse(req.body);
      if (!body.success) return fail(res, 400, "invalid_payload");
      const r2 = await createCharacter(a.accountId, body.data);
      if (!r2.ok) return fail(res, r2.code === "account.name_taken" || r2.code === "account.has_character" ? 409 : 400, r2.code);
      res.json({ ok: true, playerId: r2.playerId });
    });

    r.patch("/character/appearance", json, async (req, res) => {
      const a = await authReq(req);
      if (!a.ok) return fail(res, a.code === "account.bad_origin" ? 403 : 401, a.code);
      const appearance = CharacterAppearance.safeParse(req.body);
      if (!appearance.success) return fail(res, 400, "invalid_payload");
      const r2 = await updateCharacterAppearance(a.accountId, appearance.data);
      if (!r2.ok) return fail(res, r2.code === "account.no_character" ? 404 : 401, r2.code);
      res.json({ ok: true });
    });

    r.delete("/character", async (req, res) => {
      const a = await authReq(req);
      if (!a.ok) return fail(res, a.code === "account.bad_origin" ? 403 : 401, a.code);
      const r2 = await deleteCharacter(a.accountId);
      if (!r2.ok) return fail(res, r2.code === "account.no_character" ? 404 : 409, r2.code);
      res.json({ ok: true });
    });
  }

  return { routes, authenticate, createCharacter, updateCharacterAppearance, deleteCharacter };
}

export type Accounts = ReturnType<typeof createAccounts>;
