import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { eq } from "drizzle-orm";
import express from "express";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { assertSafeConfig } from "../../core/config.js";
import { createMemoryDb } from "../../db/memory-db.js";
import { DEFAULT_CHARACTER_APPEARANCE, type CharacterAppearance } from "../../../shared/protocol.js";
import { accounts, bills, characterArchive, economyLedger, players, sessions } from "../../db/schema/index.js";
import type { Database } from "../../db/types.js";
import { checkIdToken, type FetchLike } from "./google.js";
import { createAccounts, type AccountConfig, type DeleteGuards } from "./service.js";

const CLIENT = { clientId: "test-client.apps.googleusercontent.com", clientSecret: "test-secret" };
const H = 3_600_000;
// ค่าทดสอบเท่านั้น (ค่าจริงยังไม่เคาะ [จูน])
const cfg: AccountConfig = {
  google: CLIENT,
  redirectUris: ["http://localhost:5173/api/auth/google/callback"],
  allowedOrigins: ["http://localhost:5173"],
  trustProxy: true, // เทสต์จำลองที่อยู่สาธารณะด้วย X-Forwarded-* (fetch ตั้ง Host เองไม่ได้)
  sessionTtlDays: 1,
  devLogin: true,
  nameMin: 2,
  nameMax: 12,
  deleteCooldownHours: 24,
};

const jwt = (claims: object) => `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.sig`;

let db: Database, close: () => Promise<void>;
let server: Server, base: string;
let now = Date.UTC(2026, 11, 11, 5, 0);
let googleSub = "g-111";
let googleAud = CLIENT.clientId;
let tokenCalls: string[] = [];
let jailed = false;
const deleted: number[] = [];
const replaced: number[] = [];
const revoked: number[] = [];

const fakeFetch: FetchLike = async (_url, init) => {
  tokenCalls.push(init.body);
  return { ok: true, status: 200, json: async () => ({ id_token: jwt({ iss: "https://accounts.google.com", aud: googleAud, exp: Math.floor(now / 1000) + 3600, sub: googleSub }) }) };
};

const guards: DeleteGuards = {
  hasDebt: async (tx, pid) => (await tx.select().from(bills).where(eq(bills.playerId, pid))).some((b) => b.paidAt == null),
  isJailed: async () => jailed,
};

beforeAll(async () => {
  ({ db, close } = await createMemoryDb());
  const acc = createAccounts({
    db: () => db,
    config: cfg,
    fetch: fakeFetch,
    now: () => now,
    guards,
    onCharacterDeleted: (id) => deleted.push(id),
    onSessionReplaced: (id) => replaced.push(id),
    onSessionRevoked: (id) => revoked.push(id),
  });
  const app = express();
  const api = express.Router();
  acc.routes(api);
  app.use("/api", api);
  server = createServer(app);
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => { server.close(); await close(); });
beforeEach(() => { jailed = false; googleAud = CLIENT.clientId; tokenCalls = []; replaced.length = 0; revoked.length = 0; });

/** ส่งโดยแกล้งว่าเข้ามาทางที่อยู่ localhost:5173 (เหมือนผ่าน proxy) */
const req = (path: string, init: RequestInit & { host?: string } = {}) =>
  fetch(`${base}${path}`, { redirect: "manual", ...init, headers: { "x-forwarded-host": init.host ?? "localhost:5173", "x-forwarded-proto": "http", ...(init.headers as object) } });
const body = async (r: Response) => (await r.json()) as {
  ok: boolean;
  code?: string;
  token?: string;
  character?: { name: string; appearance: CharacterAppearance } | null;
  playerId?: number;
};

/** ล็อกอินครบวง: เริ่ม → (Google) → callback โดยเบราว์เซอร์เดิมแนบ cookie state กลับมา */
async function googleLogin(o: { stateCookie?: string | null } = {}): Promise<{ cookie: string; location: string; status: number; code?: string }> {
  const start = await req("/api/auth/google");
  expect(start.status).toBe(302);
  const state = new URL(start.headers.get("location")!).searchParams.get("state")!;
  const stateCookie = start.headers.getSetCookie().find((c) => c.startsWith("hs_oauth_state="))!.split(";")[0]!;
  const sent = o.stateCookie === undefined ? stateCookie : o.stateCookie;
  const cb = await req(`/api/auth/google/callback?code=abc&state=${state}`, { headers: sent ? { cookie: sent } : {} });
  const session = cb.headers.getSetCookie().find((c) => c.startsWith("hs_session="));
  return { cookie: session?.split(";")[0] ?? "", location: cb.headers.get("location") ?? "", status: cb.status, code: cb.status === 400 ? (await body(cb)).code : undefined };
}

async function devLogin(devId: string) {
  return (await body(await req("/api/auth/dev-login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ devId }) }))).token!;
}
const bearer = (t: string) => ({ authorization: `Bearer ${t}` });

describe("Google Login", () => {
  it("ส่งไปหน้า Google พร้อม PKCE + state + scope openid อย่างเดียว · redirect URI ตาม origin ที่เข้ามา", async () => {
    const r = await req("/api/auth/google");
    const u = new URL(r.headers.get("location")!);
    expect(u.origin + u.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(u.searchParams.get("scope")).toBe("openid");
    expect(u.searchParams.get("code_challenge_method")).toBe("S256");
    expect(u.searchParams.get("redirect_uri")).toBe("http://localhost:5173/api/auth/google/callback");
    expect(u.searchParams.get("state")!.length).toBeGreaterThan(20);
  });

  it("เข้าจากที่อยู่ที่ไม่ได้ลงทะเบียน → account.bad_origin", async () => {
    const r = await req("/api/auth/google", { host: "evil.example" });
    expect([r.status, (await body(r)).code]).toEqual([400, "account.bad_origin"]);
  });

  it("callback สำเร็จ → ตั้ง cookie HttpOnly แล้วกลับหน้าเกม · ล็อกอินซ้ำจากเบราว์เซอร์ใหม่เพิกถอน session เก่า", async () => {
    googleSub = "g-login";
    const a = await googleLogin();
    expect(a.location).toBe("http://localhost:5173/");
    expect(a.cookie).toMatch(/^hs_session=/);
    expect(tokenCalls[0]).toContain("code_verifier=");
    const b = await googleLogin();
    expect((await db.select().from(accounts).where(eq(accounts.googleSub, "g-login"))).length).toBe(1);
    const oldMe = await body(await req("/api/auth/me", { headers: { cookie: a.cookie } }));
    expect(oldMe).toEqual({ ok: false, code: "account.unauthenticated" });
    const newMe = await body(await req("/api/auth/me", { headers: { cookie: b.cookie } }));
    expect(newMe).toEqual({ ok: true, character: null });
  });

  it("callback จากเบราว์เซอร์อื่น (ไม่มี/ไม่ตรง cookie state) → account.google_failed ไม่สร้าง session", async () => {
    googleSub = "g-attacker";
    const before = (await db.select().from(sessions)).length;
    expect(await googleLogin({ stateCookie: null })).toMatchObject({ status: 400, code: "account.google_failed", cookie: "" });
    expect(await googleLogin({ stateCookie: "hs_oauth_state=other" })).toMatchObject({ status: 400, code: "account.google_failed", cookie: "" });
    expect((await db.select().from(sessions)).length).toBe(before);
    expect(tokenCalls).toEqual([]); // ไม่ได้แลก code กับ Google ด้วยซ้ำ
  });

  it("state ใช้ได้ครั้งเดียว / ไม่รู้จัก → account.google_failed", async () => {
    const r = await req("/api/auth/google/callback?code=abc&state=nope");
    expect((await body(r)).code).toBe("account.google_failed");
  });

  it("id_token aud ไม่ใช่ของเรา → ไม่สร้าง session กลับหน้าเกมพร้อม login_error", async () => {
    googleAud = "someone-else";
    const a = await googleLogin();
    expect(a.cookie).toBe("");
    expect(a.location).toBe("http://localhost:5173/?login_error=account.google_failed");
  });

  it("ตรวจ id_token: iss/aud/exp/sub", () => {
    const t = 1_800_000_000_000;
    const ok = { iss: "accounts.google.com", aud: "c", exp: t / 1000 + 10, sub: "s" };
    expect(checkIdToken(jwt(ok), "c", t)).toEqual({ sub: "s" });
    expect(() => checkIdToken(jwt({ ...ok, iss: "https://evil" }), "c", t)).toThrow(/iss/);
    expect(() => checkIdToken(jwt({ ...ok, exp: t / 1000 - 1 }), "c", t)).toThrow(/expired/);
    expect(() => checkIdToken(jwt({ ...ok, sub: "" }), "c", t)).toThrow(/sub/);
  });

  it("ไม่ได้ตั้ง TRUST_PROXY → ไม่เชื่อ X-Forwarded-Host (ปลอมที่อยู่ไม่ได้)", async () => {
    const acc = createAccounts({ db: () => db, config: { ...cfg, trustProxy: false } });
    const app = express(); const api = express.Router(); acc.routes(api); app.use("/api", api);
    const s = createServer(app); await new Promise<void>((r) => s.listen(0, r));
    const r = await fetch(`http://localhost:${(s.address() as AddressInfo).port}/api/auth/google`, { redirect: "manual", headers: { "x-forwarded-host": "localhost:5173" } });
    s.close();
    expect((await body(r)).code).toBe("account.bad_origin");
  });

  it("ยังไม่ตั้ง GOOGLE_CLIENT_ID → account.google_not_configured", async () => {
    const acc = createAccounts({ db: () => db, config: { ...cfg, google: undefined } });
    const app = express(); const api = express.Router(); acc.routes(api); app.use("/api", api);
    const s = createServer(app); await new Promise<void>((r) => s.listen(0, r));
    const r = await fetch(`http://localhost:${(s.address() as AddressInfo).port}/api/auth/google`, { redirect: "manual" });
    s.close();
    expect([r.status, (await body(r)).code]).toEqual([503, "account.google_not_configured"]);
  });

  it("browser without Google config returns to the game with an in-app error", async () => {
    const acc = createAccounts({ db: () => db, config: { ...cfg, google: undefined } });
    const app = express(); const api = express.Router(); acc.routes(api); app.use("/api", api);
    const s = createServer(app); await new Promise<void>((r) => s.listen(0, r));
    const r = await fetch(`http://localhost:${(s.address() as AddressInfo).port}/api/auth/google`, {
      redirect: "manual",
      headers: { accept: "text/html", "x-forwarded-host": "localhost:5173", "x-forwarded-proto": "http" },
    });
    s.close();
    expect([r.status, r.headers.get("location")]).toEqual([302, "http://localhost:5173/?login_error=account.google_not_configured"]);
  });
});

describe("session + กัน CSRF", () => {
  it("ไม่มี session → 401", async () => {
    expect((await body(await req("/api/auth/me"))).code).toBe("account.unauthenticated");
  });

  it("POST ด้วย cookie ต้องมี Origin ที่อนุญาต · Bearer ไม่ต้อง", async () => {
    googleSub = "g-csrf";
    const { cookie } = await googleLogin();
    const post = (headers: Record<string, string>) => req("/api/character", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify({ name: "กันซีเซิร์ฟ", appearance: DEFAULT_CHARACTER_APPEARANCE }),
    });
    const patch = (headers: Record<string, string>) => req("/api/character/appearance", {
      method: "PATCH",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(DEFAULT_CHARACTER_APPEARANCE),
    });
    expect((await body(await post({ cookie }))).code).toBe("account.bad_origin");
    expect((await body(await post({ cookie, origin: "https://evil.example" }))).code).toBe("account.bad_origin");
    expect((await body(await post({ cookie, origin: "http://localhost:5173" }))).ok).toBe(true);
    expect((await body(await patch({ cookie }))).code).toBe("account.bad_origin");
  });

  it("session หมดอายุ / ออกจากระบบแล้ว ใช้ไม่ได้", async () => {
    const t = await devLogin("expire");
    expect((await body(await req("/api/auth/me", { headers: bearer(t) }))).ok).toBe(true);
    now += 25 * H; // ttl 1 วัน (ค่าทดสอบ)
    expect((await body(await req("/api/auth/me", { headers: bearer(t) }))).code).toBe("account.unauthenticated");
    const t2 = await devLogin("expire");
    expect((await body(await req("/api/auth/logout", { method: "POST", headers: bearer(t2) }))).ok).toBe(true);
    expect((await body(await req("/api/auth/me", { headers: bearer(t2) }))).code).toBe("account.unauthenticated");
  });

  it("ล็อกอินจากเบราว์เซอร์ที่ 2 และออกจากระบบแจ้งเตะห้องเกม + เพิกถอน session เก่า", async () => {
    const t1 = await devLogin("two-browsers");
    const created = await body(await req("/api/character", {
      method: "POST",
      headers: { "content-type": "application/json", ...bearer(t1) },
      body: JSON.stringify({ name: "สองจอ", appearance: DEFAULT_CHARACTER_APPEARANCE }),
    }));
    expect(created.ok).toBe(true);
    const t2 = await devLogin("two-browsers");
    expect(replaced).toEqual([created.playerId]);
    expect((await body(await req("/api/auth/me", { headers: bearer(t1) }))).code).toBe("account.unauthenticated");
    expect((await body(await req("/api/auth/me", { headers: bearer(t2) }))).ok).toBe(true);
    expect((await body(await req("/api/auth/logout", { method: "POST", headers: bearer(t2) }))).ok).toBe(true);
    expect(revoked).toEqual([created.playerId]);
    expect((await body(await req("/api/auth/me", { headers: bearer(t2) }))).code).toBe("account.unauthenticated");
  });

  it("เก็บแค่ hash ของ token ใน DB", async () => {
    const t = await devLogin("hash");
    const rows = await db.select().from(sessions);
    expect(rows.some((r) => r.tokenHash === t)).toBe(false);
    expect(rows.every((r) => /^[0-9a-f]{64}$/.test(r.tokenHash))).toBe(true);
  });
});

describe("ตัวละคร: 1 บัญชี = 1 ตัว · ลบ", () => {
  const create = (t: string, name: string, appearance: CharacterAppearance = DEFAULT_CHARACTER_APPEARANCE) => req("/api/character", {
    method: "POST",
    headers: { "content-type": "application/json", ...bearer(t) },
    body: JSON.stringify({ name, appearance }),
  }).then(body);
  const del = (t: string) => req("/api/character", { method: "DELETE", headers: bearer(t) }).then(body);

  it("สร้างได้ 1 ตัว · ชื่อผิดรูปแบบ/ซ้ำ ถูกปฏิเสธ · ชื่อไทยได้", async () => {
    const a = await devLogin("alice"), b = await devLogin("bob");
    expect((await create(a, "x")).code).toBe("account.invalid_name");
    expect((await create(a, "<script>")).code).toBe("account.invalid_name");
    expect((await create(a, "ชาวนา ขยัน")).ok).toBe(true);
    expect((await create(a, "อีกตัว")).code).toBe("account.has_character");
    expect((await create(b, "ชาวนา  ขยัน")).code).toBe("account.name_taken"); // เว้นวรรคซ้อนถูกรวม
    expect((await body(await req("/api/auth/me", { headers: bearer(a) }))).character).toEqual({
      id: expect.any(Number),
      name: "ชาวนา ขยัน",
      appearance: DEFAULT_CHARACTER_APPEARANCE,
    });
  });

  it("persists detailed appearance, allows free edits, and rejects unknown values", async () => {
    const t = await devLogin("appearance");
    const invalid = await req("/api/character", {
      method: "POST",
      headers: { "content-type": "application/json", ...bearer(t) },
      body: JSON.stringify({ name: "ผู้เลือกชุด", appearance: { ...DEFAULT_CHARACTER_APPEARANCE, gender: "unknown" } }),
    });
    expect([invalid.status, (await body(invalid)).code]).toEqual([400, "invalid_payload"]);
    const appearance: CharacterAppearance = { ...DEFAULT_CHARACTER_APPEARANCE, gender: "female", hairStyle: "braid", headwear: "strawHat", bottomStyle: "skirt", shoeStyle: "sandals" };
    expect((await create(t, "ผู้เลือกชุด", appearance)).ok).toBe(true);
    expect((await body(await req("/api/auth/me", { headers: bearer(t) }))).character).toMatchObject({
      name: "ผู้เลือกชุด",
      appearance,
    });
    expect((await body(await req("/api/character", { headers: bearer(t) }))).character).toMatchObject({
      appearance,
    });
    const edited = { ...appearance, hairColor: "silver" as const, glasses: "round" as const };
    const update = await req("/api/character/appearance", {
      method: "PATCH",
      headers: { "content-type": "application/json", ...bearer(t) },
      body: JSON.stringify(edited),
    });
    expect([update.status, (await body(update)).ok]).toEqual([200, true]);
    expect((await body(await req("/api/auth/me", { headers: bearer(t) }))).character).toMatchObject({ appearance: edited });
  });

  it("ลบไม่ได้ถ้ามีบิลค้าง / ติดคุก", async () => {
    const t = await devLogin("debtor");
    const { playerId } = await create(t, "ลูกหนี้");
    await db.insert(bills).values({ playerId: playerId!, kind: "upkeep", amount: 10, issuedAt: new Date(now), idempotencyKey: "t-debt" });
    expect((await del(t)).code).toBe("account.has_debt");
    await db.update(bills).set({ paidAt: new Date(now) }).where(eq(bills.playerId, playerId!));
    jailed = true;
    expect((await del(t)).code).toBe("account.in_jail");
  });

  it("ลบแล้ว: ล้างหมด เหลือชื่อใน archive · แจ้งห้องให้เตะ · สร้างใหม่ได้ · ลบซ้ำต้องรอ", async () => {
    const t = await devLogin("reset");
    const { playerId } = await create(t, "เริ่มใหม่");
    await db.update(players).set({ cash: 0 }).where(eq(players.id, playerId!));
    await db.insert(economyLedger).values({ playerId: playerId!, delta: 0, balanceAfter: 0, reason: "test" });
    expect((await del(t)).ok).toBe(true);
    expect(deleted).toContain(playerId);
    expect(await db.select().from(players).where(eq(players.id, playerId!))).toEqual([]);
    expect(await db.select().from(economyLedger).where(eq(economyLedger.playerId, playerId!))).toEqual([]);
    expect((await db.select().from(characterArchive)).map((r) => r.name)).toContain("เริ่มใหม่");
    expect((await create(t, "เริ่มใหม่")).ok).toBe(true); // ชื่อว่างแล้ว ใช้ซ้ำได้
    expect((await del(t)).code).toBe("account.delete_cooldown");
    now += 24 * H;
    const t2 = await devLogin("reset"); // session เดิมหมดอายุพอดี (ttl 1 วัน ค่าทดสอบ)
    expect((await del(t2)).ok).toBe(true);
  });

  it("ยังไม่มีตัวละคร → ลบไม่ได้ (account.no_character)", async () => {
    expect((await del(await devLogin("nobody"))).code).toBe("account.no_character");
  });
});

describe("config", () => {
  it("production เปิด DEV_LOGIN ไม่ได้", () => {
    expect(() => assertSafeConfig({ DEV_LOGIN: true }, "production")).toThrow(/DEV_LOGIN/);
    expect(() => assertSafeConfig({ DEV_LOGIN: true }, "development")).not.toThrow();
    expect(() => assertSafeConfig({ DEV_LOGIN: false }, "production")).not.toThrow();
  });
});
