import { and, asc, count, desc, eq, gt, inArray, lt } from "drizzle-orm";
import { BALANCE } from "../../../shared/balance-config.js";
import { theftCapAllows } from "../../../shared/crime.js";
import { baseSellPrice, starMultiplier } from "../../../shared/items.js";
import type { CastEnded, RaidAlert, RaidEnded, Swatted, TheftOutcome } from "../../../shared/protocol.js";
import { agedHoursAt, freshView } from "../../../shared/spoilage.js";
import { frontTile, levelsReach, plotAt, standingTile, storeAt, type Facing, type GameMap, type Level, type TileXY } from "../../../shared/tilemap.js";
import { GameError } from "../../core/errors.js";
import { accounts, farmPlots, farmTiles, inventoryItems, players, theftEvents } from "../../db/schema/index.js";
import { withTx } from "../../db/tx.js";
import type { Database, Tx } from "../../db/types.js";
import type { Farm, HarvestStack } from "../farm/service.js";
import type { Star } from "../farm/rules.js";
import type { Ground, GroundRow } from "../inventory/ground.js";

/**
 * ขโมยผักแบบร่าย (#83 ส่วนที่ 1 · D1) — มติ docs/game-design/09 ข้อ 1 + 2.3 · docs/core/14
 *
 * - เริ่มร่ายที่ช่องตรงหน้า (แปลงคนอื่น · ผักสุก) → หัก Stamina `stealCast` ทันที (ไม่คืน) → เตือนเจ้าของที่ออนไลน์ (ไม่บอกชื่อโจร)
 * - ครบ `castSecondsCrop` → server จบให้เอง: ได้ผลผลิตทั้งต้น (สุ่มดาวเหมือนเจ้าของเก็บเอง) ลงกระเป๋าโจร
 * - ขยับห่างเป้าเกิน `actions.rangeTiles` ช่อง (นับแบบช่องรอบตัว 8 ทิศ) / ย้ายแมป / หลุด = ยกเลิก
 * - เพดาน: ต้นที่โดนขโมยสำเร็จใน `farmDamageCapWindowHours` ต้องไม่เกิน ⌊ratio × (ต้นสุกตอนนี้ + ต้นที่โดนไปแล้ว)⌋
 *   นับรวมโจรทุกคน (มติ Q4 กันไอดีรองรุม) · ปัดลง → ฟาร์มที่สุกไม่ถึง 4 ต้นขโมยไม่ได้ (มติเจ้าของงาน 2026-12-11)
 * - เขียน `theft_events` 1 แถวต่อการร่าย 1 ครั้ง (ทุกผล) — Absence Summary ของเจ้าของอ่านจากตรงนี้
 *
 * **ลำดับล็อกแถว (กัน deadlock):** ช่องดิน `farm_tiles` → แถว `players` (หลายแถวเรียงตาม id) → กระเป๋า → `theft_events` → `ground_items`
 *   ตรงกับ `farm.act` (ช่อง → Stamina) · หวด: หัก Stamina คนตีคนละ Tx กับการทำของหล่น
 *   ขโมยสวนกัน (A ขโมย B ขณะ B ขโมย A) ล็อกผู้เล่นตามลำดับ id เหมือนกัน → ไม่ไขว้
 *
 * ไม่ผูก Colyseus: ห้องเกมส่งตำแหน่ง/เวลา/ช่องทางแจ้งเตือนเข้ามา → ทดสอบได้
 * การเขียน DB ทุกครั้ง (เริ่ม/จบ/ยกเลิก) ต้องเรียกผ่านคิวคำสั่งของโจร (CommandQueue) — ไม่ชนกับคำสั่งอื่นของโจรเอง
 */

export interface TheftBody { zone: string; x: number; y: number; level?: Level; facing: Facing; away?: boolean }

export interface TheftNotifier {
  raidAlert(victimId: number, p: RaidAlert): void;
  raidEnded(victimId: number, p: RaidEnded): void;
  castEnded(thiefId: number, p: CastEnded): void;
  /** ถึงคนโดนหวด */
  swatted(playerId: number, p: Swatted): void;
}

/** ตัวละครในโลก (ห้องเกมเป็นคนให้) — ใช้หาเป้าหวด/ผลักกระเด็น/ทำให้ช้า */
export interface CrimeWorld {
  /** ผู้เล่นที่ยืนอยู่ช่องนี้และอยู่ชั้นที่ `from` เอื้อมถึง (`levelsReach` · ไม่นับ `exclude`) — null = ไม่มีใคร */
  playerAt(zone: string, tile: TileXY, exclude: number, from: TheftBody): number | null;
  bodyOf(playerId: number): TheftBody | null;
  knockback(playerId: number, dir: Facing, tiles: number): void;
  slow(playerId: number, mult: number, until: number): void;
}

export interface TheftDeps {
  maps: Map<string, GameMap>;
  farm: Pick<Farm, "harvestTileTx" | "tileReadyTx" | "readyCountTx" | "spendStamina" | "putInBackpack" | "cooldownLeft" | "markAction">;
  notify: TheftNotifier;
  /** ส่วน 2 (หวดไล่/ของหล่น) — ไม่ส่ง = หวดไม่ได้ */
  world?: CrimeWorld;
  ground?: Pick<Ground, "dropTx" | "announce">;
  /**
   * Stamina ที่ใช้ผลิตจริงใน 24 ชม. (เกณฑ์ Q4 ≥ `antiAlt.minStaminaLast24h`) — ของจริง = `productiveStaminaLast24h` ใน `db/stamina.ts`
   * บังคับส่ง (ไม่มีค่าเริ่ม) กันลืมต่อแล้วเกณฑ์หายเงียบ ๆ
   */
  staminaUsedLast24h: (tx: Tx, playerId: number, now: number) => Promise<number>;
  /** ช่วงตัด Shipping Bin จัดชิด epoch โลก (runtime.world.epoch) */
  binEpoch?: number;
  /** ทดสอบสุ่มรหัสของจาก Bin ได้โดยควบคุม seed */
  rng?: () => number;
  /** คืนรายชื่อเจ้าของฟาร์มที่ `guardId` มีสัญญาจ้างเฝ้าฟาร์มที่ยังใช้งานได้ ณ `now` (F1 / #133) */
  guardEmployersOf?: (db: Database, guardId: number, now: number) => Promise<number[]>;
}

interface Cast {
  victimId: number;
  zone: string;
  plot?: string;
  tile: TileXY;
  level: Level;
  endsAt: number;
  target: "crop" | "shippingBin";
  bin?: { rowId: number; itemId: string; star: Star | null; qty: number; value: number };
  /**
   * มีคนจองไปจบ/ยกเลิกแล้ว (tick, ยกเลิกเอง, โดนหวด) — ตั้งแบบ sync ก่อน await ใด ๆ
   * ทางที่มาทีหลังเห็น busy แล้วถอย → ไม่มีทางเกิดทั้ง success และ interrupted ของการร่ายเดียวกัน
   */
  busy: boolean;
}

/** งานที่ห้องเกมต้องรันผ่านคิวของโจร */
export interface TheftJob { thiefId: number; run: (db: Database) => Promise<void>; onSkipped: () => void }

const H = 3_600_000;
const fail = (code: ConstructorParameters<typeof GameError>[0]): never => { throw new GameError(code); };
const same = (a: TileXY, b: TileXY) => a.tx === b.tx && a.ty === b.ty;
/** ห่างกันกี่ช่อง (8 ทิศ — ทแยง 1 ช่องนับ 1) */
const tilesApart = (a: TileXY, b: TileXY) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));

/** หาเป้าหวด: คนแรกที่ยืนช่อง `t` ในแมปเดียวกับ `from` และอยู่ชั้นที่เอื้อมถึง (คนใต้สะพานกับบนสะพานหวดกันไม่ได้) */
export function findTarget(map: GameMap, people: Iterable<readonly [number, TheftBody | null]>, t: TileXY, exclude: number, from: TheftBody): number | null {
  const me = { level: from.level, tile: standingTile(map, from) };
  for (const [id, b] of people) {
    if (id === exclude || !b || b.away || b.zone !== map.id) continue;
    const at = standingTile(map, b);
    if (same(at, t) && levelsReach(map, me, { level: b.level, tile: at })) return id;
  }
  return null;
}

export function createTheft(deps: TheftDeps) {
  const casts = new Map<number, Cast>();
  const castMs = BALANCE.theft.castSecondsCrop * 1000;
  const binCastMs = BALANCE.theft.castSecondsShippingBin * 1000;
  const binEpoch = deps.binEpoch ?? 0;
  const rng = deps.rng ?? Math.random;

  async function stolenInWindow(tx: Tx, victimId: number, now: number) {
    const since = new Date(now - BALANCE.theft.farmDamageCapWindowHours * H);
    const [r] = await tx.select({ n: count() }).from(theftEvents).where(and(
      eq(theftEvents.victimId, victimId), eq(theftEvents.target, "crop"), eq(theftEvents.outcome, "success"), gt(theftEvents.createdAt, since)));
    return Number(r?.n ?? 0);
  }

  /** ล็อกแถวผู้เล่น (เรียงตาม id · หลังล็อกช่องดินแล้ว) + ตรวจเกราะของเหยื่อ */
  async function lockPlayers(tx: Tx, victimId: number, thiefId: number | null, now: number) {
    const ids = thiefId == null ? [victimId] : [victimId, thiefId];
    const rows = await tx.select({ id: players.id, shieldUntil: players.shieldUntil }).from(players)
      .where(inArray(players.id, ids)).orderBy(asc(players.id)).for("update");
    const v = rows.find((r) => r.id === victimId);
    if (!v) return fail("farm.invalid_tile");
    if (v.shieldUntil && v.shieldUntil.getTime() > now) fail("crime.shielded");
  }

  /** เพดาน (หลังล็อกแถวเหยื่อแล้ว — กันโจร 2 คนจบพร้อมกันแล้วผ่านเพดานทั้งคู่) */
  async function checkCap(tx: Tx, victimId: number, now: number) {
    if (!theftCapAllows(await deps.farm.readyCountTx(tx, victimId, now), await stolenInWindow(tx, victimId, now))) fail("crime.capped");
  }

  /** เกณฑ์กันไอดีรอง (Q4 · BALANCE.antiAlt) — อายุนับจากบัญชี ไม่ใช่ตัวละคร (ลบแล้วสร้างใหม่ไม่รีเซ็ต) */
  async function checkThief(tx: Tx, thiefId: number, now: number) {
    const [a] = await tx.select({ createdAt: accounts.createdAt }).from(accounts).where(eq(accounts.playerId, thiefId));
    if (!a || now - a.createdAt.getTime() < BALANCE.antiAlt.minAccountAgeHours * H) fail("crime.new_account");
    if ((await deps.staminaUsedLast24h(tx, thiefId, now)) < BALANCE.antiAlt.minStaminaLast24h) fail("crime.new_account");
  }

  const lockTile = (tx: Tx, c: { zone: string; tile: TileXY }) => tx.select().from(farmTiles)
    .where(and(eq(farmTiles.zone, c.zone), eq(farmTiles.tx, c.tile.tx), eq(farmTiles.ty, c.tile.ty))).for("update");

  const record = (db: Database | Tx, thiefId: number, c: Cast, outcome: TheftOutcome, now: number, got?: { itemId: string; qty: number; value: number; star: number | null }) =>
    db.insert(theftEvents).values({ thiefId, victimId: c.victimId, target: c.target, outcome, itemId: got?.itemId ?? null, qty: got?.qty ?? 0, star: got?.star ?? null, value: got?.value ?? 0, createdAt: new Date(now) });

  function ended(thiefId: number, c: Cast, outcome: TheftOutcome, items?: { itemId: string; star: Star | null; count: number }[]) {
    casts.delete(thiefId);
    deps.notify.raidEnded(c.victimId, { zone: c.zone, tileX: c.tile.tx, tileY: c.tile.ty, outcome });
    deps.notify.castEnded(thiefId, { outcome, ...(items ? { items: items.map((s) => ({ itemId: s.itemId, star: s.star, count: s.count })) } : {}) });
  }

  /** เริ่มร่าย — ล้ม = โยน GameError (ไม่หัก Stamina ไม่เตือนใคร) */
  async function start(db: Database, a: { playerId: number; body: TheftBody; tileX: number; tileY: number }, now: number) {
    if (casts.has(a.playerId)) fail("crime.casting");
    if (deps.farm.cooldownLeft(a.playerId, now)) fail("farm.cooldown");
    const map = deps.maps.get(a.body.zone) ?? fail("farm.invalid_tile");
    const t = { tx: a.tileX, ty: a.tileY };
    if (!same(t, frontTile(map, a.body, a.body.facing, BALANCE.actions.rangeTiles))) fail("farm.out_of_range");
    const store = storeAt(map, t);
    if (store?.kind === "shippingBin") {
      if (!store.plot) fail("inventory.no_store");
      const binPlot = store.plot as string;
      if (!levelsReach(map, { level: a.body.level, tile: standingTile(map, a.body) }, { level: store.level, tile: t })) fail("farm.out_of_range");
      const cast = await withTx(db, async (tx) => {
        const [p] = await tx.select({ ownerId: farmPlots.ownerId }).from(farmPlots).where(and(eq(farmPlots.zone, map.id), eq(farmPlots.plot, binPlot)));
        if (!p) fail("inventory.no_store");
        if (p.ownerId === a.playerId) fail("crime.own_plot");
        await checkThief(tx, a.playerId, now);
        await lockPlayers(tx, p.ownerId, a.playerId, now);

        const periodMs = BALANCE.shippingBinCutoffHours * H;
        const periodStart = binEpoch + Math.floor((now - binEpoch) / periodMs) * periodMs;
        const [successes] = await tx.select({ n: count() }).from(theftEvents).where(and(
          eq(theftEvents.victimId, p.ownerId),
          eq(theftEvents.target, "shippingBin"),
          eq(theftEvents.outcome, "success"),
          gt(theftEvents.createdAt, new Date(periodStart)),
        ));
        if (Number(successes?.n ?? 0) >= BALANCE.theft.shippingBinMaxSuccessPerCutoff) fail("crime.capped");

        const rows = await tx.select().from(inventoryItems)
          .where(and(eq(inventoryItems.playerId, p.ownerId), eq(inventoryItems.container, "shippingBin")))
          .orderBy(asc(inventoryItems.id)).for("update");
        const candidates = rows.flatMap((row) => {
          const view = freshView(row, "shippingBin", now);
          if (view.rotten) return [];
          const base = baseSellPrice(row.itemId);
          if (base == null) return [];
          const unit = Math.floor(base * starMultiplier(view.star ?? 1));
          if (unit <= 0) return [];
          return [{ row, star: view.star as Star | null, unit }];
        });
        if (!candidates.length) fail("farm.invalid_tile");

        const picked = candidates[Math.min(candidates.length - 1, Math.floor(rng() * candidates.length))]!;
        const totalValue = candidates.reduce((sum, c) => sum + c.unit * c.row.qty, 0);
        const maxValue = Math.max(picked.unit, Math.floor(totalValue * BALANCE.theft.shippingBinMaxValueRatioPerCast));
        const qty = Math.min(picked.row.qty, Math.max(1, Math.floor(maxValue / picked.unit)));
        await deps.farm.spendStamina(tx, a.playerId, "stealCast", now);
        return {
          victimId: p.ownerId,
          zone: map.id,
          plot: binPlot,
          tile: t,
          level: a.body.level ?? 0,
          target: "shippingBin" as const,
          bin: { rowId: picked.row.id, itemId: picked.row.itemId, star: picked.star, qty, value: picked.unit * qty },
          endsAt: now + binCastMs,
          busy: false,
        } satisfies Cast;
      });
      casts.set(a.playerId, cast);
      deps.farm.markAction(a.playerId, now);
      deps.notify.raidAlert(cast.victimId, { zone: cast.zone, plot: cast.plot!, tileX: t.tx, tileY: t.ty, endsAt: cast.endsAt });
      return { endsAt: cast.endsAt };
    }

    const plot = plotAt(map, t, a.body.level) ?? fail("farm.invalid_tile");

    const cast = await withTx(db, async (tx) => {
      const [p] = await tx.select({ ownerId: farmPlots.ownerId }).from(farmPlots).where(and(eq(farmPlots.zone, map.id), eq(farmPlots.plot, plot)));
      if (!p) return fail("farm.invalid_tile"); // แปลงว่าง ไม่มีเจ้าของ
      if (p.ownerId === a.playerId) fail("crime.own_plot");
      await checkThief(tx, a.playerId, now);
      const [tile] = await lockTile(tx, { zone: map.id, tile: t });
      await lockPlayers(tx, p.ownerId, a.playerId, now);
      if (!tile?.cropId) fail("farm.invalid_tile");
      if (!(await deps.farm.tileReadyTx(tx, tile!, now))) fail("farm.not_ready");
      await checkCap(tx, p.ownerId, now);
      await deps.farm.spendStamina(tx, a.playerId, "stealCast", now);
      return { victimId: p.ownerId, zone: map.id, plot, tile: t, level: a.body.level ?? 0, target: "crop", endsAt: now + castMs, busy: false } satisfies Cast;
    });
    casts.set(a.playerId, cast);
    deps.farm.markAction(a.playerId, now);
    deps.notify.raidAlert(cast.victimId, { zone: cast.zone, plot: cast.plot, tileX: t.tx, tileY: t.ty, endsAt: cast.endsAt });
    return { endsAt: cast.endsAt };
  }

  /** ครบเวลา → เก็บทั้งต้นใส่กระเป๋าโจร (ตรวจเพดาน/ผักยังอยู่ไหมอีกรอบ) */
  async function finish(db: Database, thiefId: number, now: number) {
    const c = casts.get(thiefId);
    if (!c) return;
    let outcome: TheftOutcome = "success";
    let items: { itemId: string; star: Star | null; count: number }[] | undefined;
    try {
      items = await withTx(db, async (tx) => {
        if (c.target === "shippingBin" && c.bin) {
          await lockPlayers(tx, c.victimId, thiefId, now);
          const periodMs = BALANCE.shippingBinCutoffHours * H;
          const periodStart = binEpoch + Math.floor((now - binEpoch) / periodMs) * periodMs;
          const [successes] = await tx.select({ n: count() }).from(theftEvents).where(and(
            eq(theftEvents.victimId, c.victimId),
            eq(theftEvents.target, "shippingBin"),
            eq(theftEvents.outcome, "success"),
            gt(theftEvents.createdAt, new Date(periodStart)),
          ));
          if (Number(successes?.n ?? 0) >= BALANCE.theft.shippingBinMaxSuccessPerCutoff) fail("crime.capped");
          const [row] = await tx.select().from(inventoryItems)
            .where(and(eq(inventoryItems.id, c.bin.rowId), eq(inventoryItems.playerId, c.victimId), eq(inventoryItems.container, "shippingBin")))
            .for("update");
          if (!row || row.qty < c.bin.qty || row.itemId !== c.bin.itemId) return fail("farm.invalid_tile");
          const view = freshView(row, "shippingBin", now);
          if (view.rotten) return fail("farm.invalid_tile");
          await deps.farm.putInBackpack(tx, thiefId, {
            itemId: c.bin.itemId,
            star: c.bin.star,
            rotten: false,
            count: c.bin.qty,
            agedHours: agedHoursAt(row, "shippingBin", now),
          }, now);
          if (row.qty === c.bin.qty) await tx.delete(inventoryItems).where(eq(inventoryItems.id, row.id));
          else await tx.update(inventoryItems).set({ qty: row.qty - c.bin.qty }).where(eq(inventoryItems.id, row.id));
          await record(tx, thiefId, c, "success", now, { itemId: c.bin.itemId, qty: c.bin.qty, value: c.bin.value, star: c.bin.star });
          return [{
            itemId: c.bin.itemId,
            star: c.bin.star,
            rotten: false,
            count: c.bin.qty,
            agedHours: agedHoursAt(row, "shippingBin", now),
          }];
        }

        const [tile] = await lockTile(tx, c);
        await lockPlayers(tx, c.victimId, null, now);
        // ผักยังอยู่และสุกไหม (เจ้าของ/โจรคนอื่นเก็บไปก่อน = interrupted) แล้วค่อยดูเพดาน
        if (!tile || tile.ownerId !== c.victimId || !(await deps.farm.tileReadyTx(tx, tile, now))) return fail("farm.invalid_tile");
        await checkCap(tx, c.victimId, now);
        const got = await deps.farm.harvestTileTx(tx, tile, { starOwnerId: c.victimId, toPlayerId: thiefId }, now);
        const qty = got.reduce((n, s) => n + s.count, 0);
        const value = got.reduce((v, s) => v + Math.floor((baseSellPrice(s.itemId) ?? 0) * starMultiplier(s.star) * s.count), 0);
        const star = got.reduce<number | null>((m, s) => (s.star == null ? m : Math.max(m ?? 0, s.star)), null);
        await record(tx, thiefId, c, "success", now, { itemId: tile.cropId!, qty, value, star });
        return got;
      });
    } catch (e) {
      if (!(e instanceof GameError)) { casts.delete(thiefId); throw e; }
      outcome = e.code === "farm.backpack_full" ? "backpackFull"
        : e.code === "crime.capped" || e.code === "crime.shielded" ? "blocked"
        : "interrupted"; // ผักหาย/ยังไม่สุก (เจ้าของเก็บไปแล้ว)
      await record(db, thiefId, c, outcome, now);
    }
    ended(thiefId, c, outcome, items);
  }

  /** ยกเลิก (โจรปล่อยปุ่ม / ออกนอกระยะ / โดนหวด) — Stamina ไม่คืน · `claimed` = tick จองไว้แล้ว */
  async function stop(db: Database, thiefId: number, outcome: Exclude<TheftOutcome, "success" | "blocked" | "backpackFull">, now: number, claimed = false) {
    const c = casts.get(thiefId);
    if (!c || (!claimed && c.busy)) return fail("crime.no_cast"); // ไม่ได้ร่าย หรือกำลังจบอยู่แล้ว (ช้าไป)
    c.busy = true;
    await record(db, thiefId, c, outcome, now);
    ended(thiefId, c, outcome);
  }

  /**
   * ทุก tick ของห้อง: คืนงานที่ต้องรันผ่านคิวของโจร — ครบเวลา = จบ · ห่างเป้า/ย้ายแมป/หลุด = ยกเลิก
   * `locate(playerId)` = ตำแหน่งตัวละครที่ server ตัดสิน (null = ไม่อยู่ในโลกแล้ว)
   */
  function tick(now: number, locate: (playerId: number) => TheftBody | null): TheftJob[] {
    const jobs: TheftJob[] = [];
    for (const [thiefId, c] of casts) {
      if (c.busy) continue;
      const body = locate(thiefId);
      const map = deps.maps.get(c.zone)!;
      const gone = !body || body.away || body.zone !== c.zone || (body.level ?? 0) !== c.level || tilesApart(standingTile(map, body), c.tile) > BALANCE.actions.rangeTiles;
      if (!gone && now < c.endsAt) continue;
      c.busy = true;
      jobs.push({
        thiefId,
        run: async (db) => {
          try { await (gone ? stop(db, thiefId, "outOfRange", now, true) : finish(db, thiefId, now)); }
          catch (e) {
            // พังแบบไม่คาดคิด (เช่น ตัวละครถูกลบกลางร่าย) — จบการร่ายและบอกทั้งสองฝั่ง ไม่ให้ UI ค้าง
            const c = casts.get(thiefId);
            if (c) ended(thiefId, c, "interrupted");
            throw e;
          }
        },
        onSkipped: () => { c.busy = false; }, // คิวเต็ม → ลองใหม่ tick หน้า
      });
    }
    return jobs;
  }

  // ---------- หวดไล่ (D3) + ของหล่น ----------
  const swatCfg = BALANCE.theft.swat;
  /** ต่อเป้า: อมตะถึงเมื่อไร + เวลาที่โดนแต่ละที แยกตามฟาร์ม (`ownerId`) — นับรวมเจ้าของฟาร์ม + บอดี้การ์ดที่มีสัญญา (#133) */
  const hits = new Map<number, { immuneUntil: number; byOwner: Map<number, number[]> }>();

  /**
   * หวดช่องตรงหน้า: ต้องมีคนยืนอยู่ · ไม่อยู่ในช่วงอมตะ → หัก Stamina `swat`
   * ผล: ตัดร่าย (ถ้ากำลังร่าย) + กระเด็นไปทางที่คนตีหัน + ช้าลง · เจ้าของฟาร์มและบอดี้การ์ดที่มีสัญญานับ hits รวมกันครบ `hitsToDrop` ใน `hitsWindowSeconds` = ของที่ขโมยจากฟาร์มนั้นหล่น (จองให้เจ้าของฟาร์ม)
   * หวดพลาด (ไม่มีใคร/อมตะ) = ไม่หัก Stamina · กำลังร่ายขโมยอยู่หวดไม่ได้
   */
  async function swat(db: Database, a: { playerId: number; body: TheftBody; tileX: number; tileY: number }, now: number) {
    const world = deps.world ?? fail("not_allowed");
    if (casts.has(a.playerId)) fail("crime.casting");
    if (deps.farm.cooldownLeft(a.playerId, now)) fail("farm.cooldown");
    const map = deps.maps.get(a.body.zone) ?? fail("farm.invalid_tile");
    const t = { tx: a.tileX, ty: a.tileY };
    if (!same(t, frontTile(map, a.body, a.body.facing, BALANCE.actions.rangeTiles))) fail("farm.out_of_range");
    const target = world.playerAt(map.id, t, a.playerId, a.body) ?? fail("crime.no_target");
    const h = hits.get(target) ?? { immuneUntil: 0, byOwner: new Map<number, number[]>() };
    if (now < h.immuneUntil) fail("crime.target_immune");
    // จองอมตะแบบ sync ก่อน await — คนหวด 2 คนพร้อมกัน (คนละคิว) ผ่านได้คนเดียว · หัก Stamina ไม่ผ่าน = คืนสิทธิ์
    const prevImmune = h.immuneUntil;
    h.immuneUntil = now + swatCfg.hitImmunitySeconds * 1000;
    hits.set(target, h);
    try {
      await withTx(db, (tx) => deps.farm.spendStamina(tx, a.playerId, "swat", now));
    } catch (e) {
      h.immuneUntil = prevImmune;
      throw e;
    }
    deps.farm.markAction(a.playerId, now);

    const employers = deps.guardEmployersOf ? await deps.guardEmployersOf(db, a.playerId, now) : [];
    const authorizedOwners = Array.from(new Set([a.playerId, ...employers]));

    // ตัดร่าย — จองแบบ sync ก่อน await (ถ้า tick จองไปจบแล้ว = ช้าไป ร่ายนั้นจบตามปกติ)
    const c = casts.get(target);
    const cut = !!c && !c.busy;
    if (cut) await stop(db, target, "interrupted", now);
    world.knockback(target, a.body.facing, swatCfg.knockbackTiles);
    world.slow(target, swatCfg.slowMultiplier, now + swatCfg.slowSeconds * 1000);

    const dropped: { itemId: string; star: number | null; qty: number }[] = [];
    for (const ownerId of authorizedOwners) {
      const list = (h.byOwner.get(ownerId) ?? []).filter((at) => now - at < swatCfg.hitsWindowSeconds * 1000);
      list.push(now);
      if (list.length >= swatCfg.hitsToDrop) {
        h.byOwner.delete(ownerId);
        dropped.push(...(await dropStolen(db, target, ownerId, now)));
      } else {
        h.byOwner.set(ownerId, list);
      }
    }
    hits.set(target, h);

    deps.notify.swatted(target, { slowUntil: now + swatCfg.slowSeconds * 1000, dropped: dropped.length > 0 });
    return { cut, dropped };
  }

  /**
   * โจร `thiefId` ทำของที่ขโมยจากฟาร์มของ `ownerId` (ที่ยังไม่ถูกเอาคืน) หล่นลงพื้นตรงที่ยืน
   * นับจาก theft_events (success · qty − recovered_qty) แล้วหักจากกระเป๋าโจรเท่าที่ยังมี (ชนิดเดียวกัน ดาวไม่เกินที่ขโมย · ดาวสูงก่อน)
   * ของบนพื้นเจ้าของเก็บได้คนเดียว `dropOwnerOnlyPickupSeconds` แล้วใครก็เก็บได้
   * ลำดับล็อก: กระเป๋าโจร → theft_events → ground_items
   */
  async function dropStolen(db: Database, thiefId: number, ownerId: number, now: number) {
    const ground = deps.ground, body = deps.world?.bodyOf(thiefId);
    if (!ground || !body) return [];
    const map = deps.maps.get(body.zone);
    if (!map) return [];
    const at = standingTile(map, body);
    const { rows, out } = await withTx(db, async (tx) => {
      const bag = await tx.select().from(inventoryItems)
        .where(and(eq(inventoryItems.playerId, thiefId), eq(inventoryItems.container, "backpack")))
        .orderBy(desc(inventoryItems.star), asc(inventoryItems.slot)).for("update");
      const conds = [eq(theftEvents.thiefId, thiefId), eq(theftEvents.victimId, ownerId), eq(theftEvents.outcome, "success"), lt(theftEvents.recoveredQty, theftEvents.qty)];
      const evs = await tx.select().from(theftEvents).where(and(...conds)).orderBy(asc(theftEvents.id)).for("update");
      const out: { itemId: string; star: number | null; qty: number }[] = [];
      const rows: GroundRow[] = [];
      for (const ev of evs) {
        let want = ev.qty - ev.recoveredQty;
        for (const r of bag) {
          if (want <= 0) break;
          // ดาวไม่เกินที่ขโมยไป — กันไอดีรองขโมย 1★ แล้วให้ไอดีหลักหวดเอา 5★ ของตัวเองไป (Q4)
          if (r.itemId !== ev.itemId || r.qty <= 0 || (r.star ?? 0) > (ev.star ?? 0)) continue;
          const n = Math.min(want, r.qty);
          r.qty -= n; want -= n;
          if (r.qty > 0) await tx.update(inventoryItems).set({ qty: r.qty }).where(eq(inventoryItems.id, r.id));
          else await tx.delete(inventoryItems).where(eq(inventoryItems.id, r.id));
          rows.push(await ground.dropTx(tx, {
            zone: map.id, tx: at.tx, ty: at.ty, level: body.level ?? 0, itemId: r.itemId, qty: n, star: r.star, rotten: r.rotten,
            agedSeconds: agedHoursAt(r, "backpack", now) * 3600,
            agedAt: new Date(now), reservedFor: ownerId, reservedUntil: new Date(now + BALANCE.theft.dropOwnerOnlyPickupSeconds * 1000), createdAt: new Date(now),
          }));
          out.push({ itemId: r.itemId, star: freshView(r, "backpack", now).star, qty: n });
        }
        // ของที่โจรขาย/ใช้ไปแล้วเอาคืนไม่ได้ → ปิดแถวนี้ไปเลย (ไม่ค้างให้หล่นทีหลังจากของที่ได้มาทางอื่น)
        await tx.update(theftEvents).set({ recoveredQty: ev.qty }).where(eq(theftEvents.id, ev.id));
      }
      return { rows, out };
    });
    ground.announce(rows);
    return out;
  }

  return {
    start,
    swat,
    cancel: (db: Database, thiefId: number, now: number) => stop(db, thiefId, "cancelled", now),
    tick,
    isCasting: (thiefId: number) => casts.has(thiefId),
  };
}
export type Theft = ReturnType<typeof createTheft>;
