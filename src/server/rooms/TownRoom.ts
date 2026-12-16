import { Room, Client, ServerError, type AuthContext } from "@colyseus/core";
import { eq } from "drizzle-orm";
import { freshView } from "../../shared/spoilage.js";
import { staminaNow } from "../../shared/stamina.js";
import { CloseCode, DEFAULT_CHARACTER_APPEARANCE, JoinErrorCode, ServerMessages, type Ack } from "../../shared/protocol.js";
import { BoatState, GroundItemState, TownState, PlayerState } from "../../shared/state.js";
import { players } from "../db/schema/index.js";
import { config } from "../core/config.js";
import { CommandQueue, QueueFullError } from "../core/command-queue.js";
import { createDispatcher, playerKey } from "../core/dispatch.js";
import { log } from "../core/log.js";
import { runtime } from "../core/runtime.js";
import type { MessageContext } from "../core/module.js";
import { RateLimiter } from "../core/rate-limit.js";
import { allMessages } from "../core/registry.js";
import { getAccounts, onCharacterDeleted, onRosterChanged, onSessionReplaced, onSessionRevoked } from "../modules/account/index.js";
import { getMovement } from "../modules/movement/index.js";
import { createRefresher, readPlotOwners, syncPlots } from "../modules/farm/plot-board.js";
import { getTheft, setCrimeRoom } from "../modules/crime/index.js";
import { getGround, setGroundListener } from "../modules/inventory/index.js";
import type { GroundRow } from "../modules/inventory/ground.js";
import { findTarget } from "../modules/crime/service.js";
import { getFishing, setFishingNotifier } from "../modules/fishing/index.js";
import { setChatRoom } from "../modules/chat/index.js";

// คิวและ limiter ใช้ร่วมทุกห้อง — ผู้เล่นคนเดียวมีคิวเดียวแม้เปิดหลายห้อง/แท็บ
// สร้างตอนห้องแรกเปิด (หลัง registerAllModules) ไม่ใช่ตอน import
let shared: ReturnType<typeof createDispatcher> | undefined;
let queue: CommandQueue | undefined;
const commandQueue = () => (queue ??= new CommandQueue(config.CMD_QUEUE_MAX));
const dispatcher = () =>
  (shared ??= createDispatcher(allMessages(), {
    queue: commandQueue(),
    globalLimiter: new RateLimiter({ ratePerSec: config.CMD_RATE_PER_SEC, burst: config.CMD_BURST }),
  }));

/** ห้องเดียวทั้งเมือง + ทุกฟาร์ม (มติ docs/tech/19 ข้อ 0.1) — ในอาคารแยกด้วย `PlayerState.zone` */
export class TownRoom extends Room<{ state: TownState }> {
  state = new TownState();
  patchRate = 50; // 20 Hz

  /** 1 บัญชี = 1 ตัวละคร = 1 การเชื่อมต่อ (มติ 19 ข้อ 0.4) */
  private byPlayer = new Map<number, Client>();
  /** การเชื่อมต่อที่รอต่อกลับ (หลุดเน็ต) — เข้าใหม่จากที่อื่นต้องยกเลิกอันนี้ ไม่งั้นตัวละครเงาค้าง */
  private waiting = new Map<number, ReturnType<Room["allowReconnection"]>>();
  /** sessionId ที่ server เตะเอง — onDrop ห้ามเปิดให้ต่อกลับ */
  private kicked = new Set<string>();
  /** ตัวนับเวลาวิ่ง + cache Stamina คร่าวๆ ต่อ session สำหรับกันวิ่งเมื่อหมดแรง */
  private sprintState = new Map<string, { accMs: number; exhaustedUntil: number; draining: boolean }>();

  private ctx(client: Client): MessageContext {
    return { sessionId: client.sessionId, playerId: (client.auth as { playerId?: number } | undefined)?.playerId ?? null };
  }

  /** ต้องล็อกอินและมีตัวละครแล้ว: token จาก `client.auth.token` (สคริปต์) หรือ cookie ของเบราว์เซอร์ (ต้องมาจาก origin ที่อนุญาต) */
  async onAuth(_client: Client, _options: unknown, context: AuthContext) {
    const a = await getAccounts().authenticate({ bearer: context.token, cookieHeader: context.headers.get("cookie"), origin: context.headers.get("origin") });
    if (!a.ok) throw new ServerError(a.code === "account.bad_origin" ? JoinErrorCode.badOrigin : JoinErrorCode.unauthenticated, a.code);
    if (a.playerId == null) throw new ServerError(JoinErrorCode.noCharacter, "account.no_character");
    const [row] = await runtime()
      .db.select({ name: players.name, appearance: players.appearance })
      .from(players)
      .where(eq(players.id, a.playerId))
      .limit(1);
    return {
      playerId: a.playerId,
      name: row?.name ?? "",
      appearance: JSON.stringify(row?.appearance ?? DEFAULT_CHARACTER_APPEARANCE),
    };
  }

  private kick(client: Client, code: number) {
    this.kicked.add(client.sessionId);
    client.leave(code);
  }

  private evictPlayer(playerId: number, code: number) {
    const waiting = this.waiting.get(playerId);
    if (waiting) return void waiting.reject(false);
    const c = this.byPlayer.get(playerId);
    if (c) this.kick(c, code);
  }

  onCreate() {
    onCharacterDeleted((playerId) => this.evictPlayer(playerId, CloseCode.characterDeleted));
    onSessionReplaced((playerId) => this.evictPlayer(playerId, CloseCode.replaced));
    onSessionRevoked((playerId) => this.evictPlayer(playerId, JoinErrorCode.unauthenticated));
    const movement = getMovement();
    const theft = getTheft();
    // กระดานย่าน: อ่านตอนเปิดห้อง และทุกครั้งที่มีตัวละครเกิด/ถูกลบ · งาน Archive (B6) ที่คืนแปลงต้องเรียกตัวเดียวกันนี้
    const refreshPlots = createRefresher(
      async () => syncPlots(this.state.plots, await readPlotOwners(runtime().db, movement.maps)),
      (e) => log.error("โหลดกระดานย่านไม่ได้", { err: e }),
      (fn) => void this.clock.setTimeout(fn, 5_000),
    );
    onRosterChanged(refreshPlots);
    refreshPlots();
    // ส่งถึงผู้เล่นตาม playerId (ไม่ออนไลน์ = ไม่ส่ง · เจ้าของออฟไลน์ดูใน Absence Summary)
    const send = (playerId: number, type: string, payload: unknown) => this.byPlayer.get(playerId)?.send(type, payload);
    setFishingNotifier({
      progress: (id, p) => send(id, ServerMessages.fishingProgress, p),
      catch: (id, p) => send(id, ServerMessages.fishingCatch, p),
      escaped: (id, p) => send(id, ServerMessages.fishingEscaped, p),
    });
    setChatRoom({
      broadcast: (msg) => this.broadcast(ServerMessages.chatMessage, msg),
      playerName: (sessionId) => this.state.players.get(sessionId)?.name ?? "",
    });
    const locate = (playerId: number) => {
      const c = this.byPlayer.get(playerId);
      return c ? movement.locate(c.sessionId) : null;
    };
    setCrimeRoom({
      notifier: {
        raidAlert: (id, p) => send(id, ServerMessages.raidAlert, p),
        raidEnded: (id, p) => send(id, ServerMessages.raidEnded, p),
        castEnded: (id, p) => send(id, ServerMessages.castEnded, p),
        swatted: (id, p) => send(id, ServerMessages.swatted, p),
      },
      world: {
        playerAt: (zone, t, exclude, from) => {
          const map = movement.maps.get(zone);
          return map ? findTarget(map, [...this.byPlayer].map(([pid, c]) => [pid, movement.locate(c.sessionId)] as const), t, exclude, from) : null;
        },
        bodyOf: locate,
        knockback: (id, dir, n) => { const c = this.byPlayer.get(id); if (c) movement.knockback(c.sessionId, dir, n); },
        slow: (id, m, until) => { const c = this.byPlayer.get(id); if (c) movement.slow(c.sessionId, m, until); },
      },
    });
    // ของบนพื้น: โหลดจาก DB ตอนเปิดห้อง แล้ว sync ทุกครั้งที่มีของหล่น/ถูกเก็บ
    const putGround = (r: GroundRow) => {
      const g = new GroundItemState(), v = freshView(r, "backpack", Date.now()); // อยู่บนพื้นไม่กี่นาที คิดความสดครั้งเดียวตอนวางพอ
      Object.assign(g, { zone: r.zone, tx: r.tx, ty: r.ty, level: r.level, itemId: r.itemId, qty: r.qty, star: v.star ?? 0, rotten: v.rotten, reservedUntil: r.reservedUntil?.getTime() ?? 0 });
      this.state.ground.set(String(r.id), g);
    };
    setGroundListener({ added: putGround, removed: (id) => void this.state.ground.delete(String(id)) });
    void getGround().list(runtime().db).then((rows) => rows.forEach(putGround), (e) => log.error("โหลดของบนพื้นไม่ได้", { err: e }));
    // ของบนพื้นที่ไม่มีใครเก็บหายไปเมื่อครบ groundDespawnSeconds (pickup ก็กันของหมดเวลาอยู่แล้ว — ตรงนี้แค่เก็บกวาด)
    this.clock.setInterval(() => {
      getGround().sweep(runtime().db, Date.now()).catch((e) => log.error("ล้างของบนพื้นไม่ได้", { err: e }));
    }, 5_000);
    // เดินแบบ server ตัดสิน: ขยับทุก 50 ms ตามทิศที่ client ส่ง (`movement.move`)
    // วิ่งเร็ว (Shift) = 1.45x และหัก Stamina 1 หน่วยทุก 500 ms (หยุดวิ่งอัตโนมัติถ้า Stamina เหลือน้อยกว่า 5)
    const SPRINT_MULT = 1.45;
    const SPRINT_DRAIN_MS = 500;
    const SPRINT_MIN_STAMINA = 5;
    const trySprint = (sessionId: string, dtMs: number): boolean => {
      const now = Date.now();
      let st = this.sprintState.get(sessionId);
      if (!st) {
        st = { accMs: 0, exhaustedUntil: 0, draining: false };
        this.sprintState.set(sessionId, st);
      }
      if (now < st.exhaustedUntil) return false;
      st.accMs += dtMs;
      if (st.accMs >= SPRINT_DRAIN_MS && !st.draining) {
        const cost = Math.floor(st.accMs / SPRINT_DRAIN_MS);
        st.accMs -= cost * SPRINT_DRAIN_MS;
        const client = this.clients.find((c) => c.sessionId === sessionId);
        const playerId = (client?.auth as { playerId?: number } | undefined)?.playerId;
        if (playerId != null) {
          st.draining = true;
          const db = runtime().db;
          void db
            .select({ stamina: players.stamina, staminaAt: players.staminaAt })
            .from(players)
            .where(eq(players.id, playerId))
            .limit(1)
            .then(async ([row]) => {
              if (!row) return;
              const state = {
                value: row.stamina ?? 0,
                updatedAtMs: row.staminaAt ? row.staminaAt.getTime() : now,
              };
              const cur = staminaNow(state, now);
              if (cur < SPRINT_MIN_STAMINA + cost) {
                st!.exhaustedUntil = now + 2_000;
                return;
              }
              const nextValue = Math.max(0, cur - cost);
              await db
                .update(players)
                .set({ stamina: nextValue, staminaAt: new Date(now) })
                .where(eq(players.id, playerId));
            })
            .catch(() => {})
            .finally(() => {
              st!.draining = false;
            });
        }
      }
      return true;
    };

    // ร่ายขโมย: ครบเวลา/ห่างเป้า → จบหรือยกเลิกผ่านคิวคำสั่งของโจร (ไม่ชนคำสั่งอื่นของโจรเอง)
    this.setSimulationInterval((dt) => {
      movement.tick(this.state.players.entries(), dt, Date.now(), { mult: SPRINT_MULT, trySprint });
      void getFishing().tick(runtime().db, Date.now()).catch((e) => log.error("Fishing minigame tick failed", { err: e }));
      for (const [id, p] of this.state.players.entries()) {
        p.atDock = movement.atDock(id);
        p.fishingZone = movement.fishingZone(id) ?? "";
      }
      const activeBoats = new Set<string>();
      for (const [id, boat] of movement.boats()) {
        activeBoats.add(id);
        let b = this.state.boats.get(id);
        if (!b) { b = new BoatState(); this.state.boats.set(id, b); }
        const boatFacing = (boat as typeof boat & { boatFacing?: import("../../shared/state.js").BoatFacing }).boatFacing ?? "down";
        Object.assign(b, { zone: boat.zone, x: boat.x, y: boat.y, level: boat.level ?? 0, facing: boatFacing, moving: boat.moving, pilotSessionId: id });
      }
      for (const id of [...this.state.boats.keys()]) if (!activeBoats.has(id)) this.state.boats.delete(id);
      for (const job of theft.tick(Date.now(), locate)) {
        commandQueue().run(playerKey({ sessionId: "", playerId: job.thiefId }), () => job.run(runtime().db))
          .catch((e) => {
            if (e instanceof QueueFullError) return job.onSkipped();
            log.error("ร่ายขโมยพัง", { thiefId: job.thiefId, err: e });
          });
      }
    }, 50);

    // message ของโมดูลทั้งหมด (และชื่อที่ไม่รู้จัก รวม "move" แบบเก่าที่ส่งตำแหน่ง) เข้าทางเดียวกัน → ตอบ ack เสมอ
    this.onMessage("*", async (client, type, raw) => {
      const ctx = this.ctx(client);
      // กันคำสั่งค้างจาก socket ที่ถูกเตะหรือถูกแท็บ/เบราว์เซอร์ใหม่แทนที่ไปแล้ว
      if (this.kicked.has(client.sessionId) || (ctx.playerId != null && this.byPlayer.get(ctx.playerId) !== client)) return;
      const ack: Ack = await dispatcher().dispatch(String(type), ctx, raw);
      client.send(ServerMessages.ack, ack);
    });
  }

  onJoin(client: Client) {
    const playerId = this.ctx(client).playerId!;
    // เข้าจากแท็บ/เครื่องใหม่ → เตะอันเก่า (ทั้งที่ออนไลน์อยู่และที่รอต่อกลับ)
    // อันที่หลุดอยู่ (socket ปิดแล้ว) แค่ยกเลิกการรอ → Colyseus เรียก onLeave ให้ · อันที่ออนไลน์อยู่ต้องตัดสาย
    const old = this.byPlayer.get(playerId);
    const waiting = this.waiting.get(playerId);
    if (waiting) waiting.reject(false);
    else if (old && old !== client) this.kick(old, CloseCode.replaced);
    this.byPlayer.set(playerId, client);

    const auth = client.auth as { playerId?: number; name?: string; appearance?: string } | undefined;
    const p = new PlayerState();
    p.name = auth?.name ?? "";
    p.appearance = auth?.appearance ?? JSON.stringify(DEFAULT_CHARACTER_APPEARANCE);
    getMovement().spawn(p, client.sessionId);
    this.state.players.set(client.sessionId, p);
  }

  /** หลุดเน็ต: ตัวละครค้างในโลก (หยุดเดิน) รอกลับมาภายใน RECONNECT_SECONDS */
  onDrop(client: Client) {
    getMovement().stop(client.sessionId);
    getFishing().cancel({ sessionId: client.sessionId });
    const p = this.state.players.get(client.sessionId);
    if (p) p.away = true;
    const playerId = this.ctx(client).playerId!;
    if (config.RECONNECT_SECONDS > 0 && !this.kicked.has(client.sessionId)) {
      const r = this.allowReconnection(client, config.RECONNECT_SECONDS);
      this.waiting.set(playerId, r);
      r.then(() => this.waiting.delete(playerId), () => this.waiting.delete(playerId));
    }
    // ถูกเตะ/ปิดการรอ → ไม่เปิดให้ต่อกลับ Colyseus เรียก onLeave ต่อเอง
  }

  onReconnect(client: Client) {
    const p = this.state.players.get(client.sessionId);
    if (p) p.away = false;
    this.byPlayer.set(this.ctx(client).playerId!, client);
  }

  /** ออกจริง (กดออก หรือหมดเวลารอ) */
  onLeave(client: Client) {
    const playerId = this.ctx(client).playerId;
    if (playerId != null && this.byPlayer.get(playerId)?.sessionId === client.sessionId) this.byPlayer.delete(playerId);
    this.kicked.delete(client.sessionId);
    const movement = getMovement();
    getFishing().cancel({ sessionId: client.sessionId });
    movement.returnToDock(client.sessionId);
    movement.remove(client.sessionId);
    this.state.boats.delete(client.sessionId);
    this.state.players.delete(client.sessionId);
    // คิว/limiter ผูกกับ playerId (ใช้ร่วมทุกแท็บ) — ลบเมื่อไม่มีการเชื่อมต่อของผู้เล่นนี้เหลือแล้ว
    if (playerId == null || !this.byPlayer.has(playerId)) dispatcher().forget(this.ctx(client));
  }
}
