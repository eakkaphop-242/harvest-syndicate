import { and, asc, eq } from "drizzle-orm";
import { BALANCE } from "../../../shared/balance-config.js";
import { compostFromRotten } from "../../../shared/fertilizer.js";
import { cropItemId, fertilizerItemId, parseCropItem, parseFertilizerItem, type FertilizerKind } from "../../../shared/items.js";
import { agedHoursAt, freshView } from "../../../shared/spoilage.js";
import { frontTile, landAt, plotAt, standingTile, tileSolid, type Facing, type GameMap, type Level, type TileXY } from "../../../shared/tilemap.js";
import { parseToolItem, toolAoEOffsetsForTier, type ToolKind, type ToolTier } from "../../../shared/upgrades.js";
import { GameError } from "../../core/errors.js";
import { farmPlots, farmTiles, inventoryItems, players } from "../../db/schema/index.js";
import { recordProductiveWork, recordStaminaSpend } from "../../db/stamina.js";
import { withTx } from "../../db/tx.js";
import type { Database, Tx } from "../../db/types.js";
import { calendar, seasonEndMs, REAL_DAY_MS, realDayIndex } from "../world/clock.js";
import { ensureWeather } from "../world/service.js";
import type { FarmRules, PlotInput, Stack, Star, StaminaAction, WetInterval } from "./rules.js";

/**
 * Action ทำฟาร์มฝั่ง server (#76 · G4): พรวน / รดน้ำ / หว่าน / ใส่ปุ๋ย / เก็บเกี่ยว
 * ลำดับตรวจ: คูลดาวน์ → ระยะ (ช่องตรงหน้า) → เป็นที่ดินแปลงไหม → แปลงของเราไหม → สถานะช่อง/ไอเทม → Stamina → เขียน
 * ทุกการเขียน (ช่องดิน + กระเป๋า + Stamina) อยู่ใน Tx เดียว — ล้มกลางทาง = ไม่มีอะไรเปลี่ยน
 * ไม่ผูก Colyseus: รับตำแหน่งผู้เล่นและ `now` เข้ามา → ทดสอบได้
 */
/** กองผักที่เก็บได้ — ผักมีดาวเสมอ */
export type HarvestStack = Stack & { star: Star };
export type FarmAction = "till" | "water" | "plant" | "fertilize" | "harvest";

export interface ActInput {
  playerId: number;
  /** ตำแหน่งจาก state ของ server (ไม่ใช่ที่ client ส่ง) */
  body: { zone: string; x: number; y: number; level?: Level; facing: Facing };
  tileX: number;
  tileY: number;
  itemId?: string;
}

export interface FarmDeps {
  maps: Map<string, GameMap>;
  rules: FarmRules;
  world: { epoch: number; worldSeed: number };
  rng?: () => number;
  /** ปุ๋ยที่เปิดใช้แล้ว — Demo มีแค่ compost (manure/fishEmulsion มี type แล้วแต่ยังไม่เปิด) */
  enabledFertilizers?: readonly FertilizerKind[];
  /** ขั้นกระเป๋า — ยังไม่มีที่ซื้ออัปเกรด (ร้านช่าง C6) ทุกคนใช้ขั้น 0 */
  backpackLevel?: (playerId: number) => number;
  /** ความคืบหน้าทักษะปลูก 0..1 = เลเวล ÷ เลเวลสูงสุด (E1 ยังไม่เคาะ/ยังไม่มีระบบ → ค่าเริ่ม 0) · rollHarvest คิดโบนัส 2★/5★ จาก BALANCE เอง */
  skillProgress?: (playerId: number) => number;
}

const H = 3_600_000;
const same = (a: TileXY, b: TileXY) => a.tx === b.tx && a.ty === b.ty;
const fail = (code: ConstructorParameters<typeof GameError>[0]): never => { throw new GameError(code); };

/** ดินชุ่มนานเท่าไรต่อการรด 1 ครั้ง (ปุ๋ยปลาชุ่มนานกว่า — BALANCE.crops.fertilizer.fishEmulsion) */
export const wetMsFor = (f: FertilizerKind | null | undefined) =>
  (f === "fishEmulsion" ? BALANCE.crops.fertilizer.fishEmulsion.soilWetRealHours : BALANCE.crops.soilWetRealHours) * H;

export function createFarm(deps: FarmDeps) {
  const rng = deps.rng ?? Math.random;
  const enabled = deps.enabledFertilizers ?? ["compost"];
  const level = deps.backpackLevel ?? (() => 0);
  const skill = deps.skillProgress ?? (() => 0);
  const lastAction = new Map<number, number>();
  const cooldownMs = BALANCE.actions.cooldownSeconds * 1000;

  // ---------- Stamina ----------
  async function spendStamina(tx: Tx, playerId: number, action: StaminaAction, now: number, o: { wasted?: boolean } = {}) {
    const [p] = await tx.select({ stamina: players.stamina, at: players.staminaAt }).from(players).where(eq(players.id, playerId)).for("update");
    if (!p) fail("not_allowed");
    const state = p!.stamina == null || !p!.at ? { value: BALANCE.stamina.max, updatedAtMs: now } : { value: p!.stamina, updatedAtMs: p!.at.getTime() };
    const r = deps.rules.spend(state, action, now);
    if (!r.ok) fail("farm.not_enough_stamina");
    else {
      await tx.update(players).set({ stamina: r.next.value, staminaAt: new Date(r.next.updatedAtMs) }).where(eq(players.id, playerId));
      // ประวัติการใช้ (ใคร/ทำอะไร/เท่าไร/เมื่อไร) ใน Tx เดียวกัน — #132 นับย้อน 24 ชม.จากตารางนี้
      await recordStaminaSpend(tx, { playerId, action, amount: BALANCE.stamina.cost[action], at: new Date(now), wasted: o.wasted });
    }
  }

  // ---------- กระเป๋า ----------
  type Row = typeof inventoryItems.$inferSelect;
  const backpackRows = (tx: Tx, playerId: number) =>
    tx.select().from(inventoryItems).where(and(eq(inventoryItems.playerId, playerId), eq(inventoryItems.container, "backpack")))
      .orderBy(asc(inventoryItems.slot)).for("update");

  /** ใช้ไอเทม 1 ชิ้นจากกระเป๋า (ช่องเลขน้อยก่อน) — ไม่มี = farm.no_item */
  async function consumeOne(tx: Tx, playerId: number, itemId: string) {
    const row = (await backpackRows(tx, playerId)).find((r) => r.itemId === itemId && !r.rotten);
    if (!row) return fail("farm.no_item");
    if (row.qty > 1) await tx.update(inventoryItems).set({ qty: row.qty - 1 }).where(eq(inventoryItems.id, row.id));
    else await tx.delete(inventoryItems).where(eq(inventoryItems.id, row.id));
  }

  /** ใส่ผลผลิตลงกระเป๋าตามกติกากอง (#77) — ล้น = farm.backpack_full (ทั้ง Tx ยกเลิก) */
  async function putInBackpack(tx: Tx, playerId: number, s: Stack, now: number) {
    const rows = await backpackRows(tx, playerId);
    const lv = level(playerId);
    const size = Math.max(deps.rules.backpackSlots(lv), ...rows.map((r) => (r.slot ?? -1) + 1));
    const bySlot = new Map(rows.filter((r) => r.slot != null).map((r) => [r.slot!, r]));
    const before: (Stack | null)[] = Array.from({ length: size }, (_, i) => {
      const r = bySlot.get(i);
      return r ? { itemId: r.itemId, star: r.star as Stack["star"], rotten: r.rotten, count: r.qty, agedHours: agedHoursAt(r, "backpack", now) } : null;
    });
    const { slots, overflow } = deps.rules.addToBackpack(before.map((x) => (x ? { ...x } : null)), s, lv);
    if (overflow) fail("farm.backpack_full");
    for (let i = 0; i < slots.length; i++) {
      const a = before[i] ?? null, b = slots[i] ?? null, old = bySlot.get(i);
      if (a && b && a.itemId === b.itemId && a.star === b.star && a.rotten === b.rotten && a.count === b.count) continue;
      if (!a && !b) continue;
      if (!b) { await tx.delete(inventoryItems).where(eq(inventoryItems.id, old!.id)); continue; }
      const v = { itemId: b.itemId, qty: b.count, star: b.star, rotten: b.rotten, agedSeconds: b.agedHours * 3600, agedAt: new Date(now) };
      if (old) await tx.update(inventoryItems).set(v).where(eq(inventoryItems.id, old.id));
      else await tx.insert(inventoryItems).values({ ...v, playerId, container: "backpack", slot: i, movedAt: new Date(now) });
    }
  }

  /**
   * ปุ่ม "ทำปุ๋ย" (#79): ผักเน่าในกระเป๋า (ชนิด/ดาวไหนก็ได้) → ปุ๋ยหมัก `bags` ถุง · ไม่เสีย Stamina
   * ใช้กองเล็กก่อนเพื่อให้ช่องว่าง · ไม่พอ = inventory.not_enough_rotten · ไม่มีที่ใส่ถุงปุ๋ย = farm.backpack_full (ไม่มีอะไรเปลี่ยน)
   */
  const makeCompost = (db: Database, playerId: number, bags: number, now: number) => withTx(db, async (tx) => {
    const rotten = (await backpackRows(tx, playerId))
      .filter((r) => freshView(r, "backpack", now).rotten)
      .sort((a, b) => a.qty - b.qty);
    if (compostFromRotten(rotten.reduce((n, r) => n + r.qty, 0)) < bags) throw new GameError("inventory.not_enough_rotten");
    let need = bags * BALANCE.crops.fertilizer.compost.rottenPerBag;
    for (const r of rotten) {
      if (need <= 0) break;
      const n = Math.min(need, r.qty);
      need -= n;
      if (n === r.qty) await tx.delete(inventoryItems).where(eq(inventoryItems.id, r.id));
      else await tx.update(inventoryItems).set({ qty: r.qty - n }).where(eq(inventoryItems.id, r.id));
    }
    await putInBackpack(tx, playerId, { itemId: fertilizerItemId("compost"), star: null, rotten: false, count: bags, agedHours: 0 }, now);
  });

  // ---------- ดินชุ่ม ----------
  /** ช่วงดินชุ่ม = การรดน้ำแต่ละครั้ง + วันจริงที่ฝน/พายุ/หิมะ (ทั้งวัน · weather_days) */
  async function rawWet(tx: Tx, tile: typeof farmTiles.$inferSelect, fromMs: number, now: number): Promise<WetInterval[]> {
    const wet = tile.waterings.map((w) => ({ fromMs: w, toMs: w + wetMsFor(tile.fertilizer) }));
    const d0 = Math.max(0, realDayIndex(fromMs, deps.world.epoch)), d1 = realDayIndex(now, deps.world.epoch);
    if (d1 >= d0) {
      for (const w of await ensureWeather(tx, deps.world.worldSeed, d0, d1))
        if (w.kind !== "sunny") wet.push({ fromMs: deps.world.epoch + w.day * REAL_DAY_MS, toMs: deps.world.epoch + (w.day + 1) * REAL_DAY_MS });
    }
    return wet;
  }
  const wetIntervals = async (tx: Tx, tile: typeof farmTiles.$inferSelect, fromMs: number, now: number) =>
    deps.rules.mergeWetIntervals(await rawWet(tx, tile, fromMs, now));
  /** ตอนนี้ช่องยังเปียกไหม (ไม่ต้องรวมช่วงก่อน) */
  const isWet = async (tx: Tx, tile: typeof farmTiles.$inferSelect, now: number) =>
    (await rawWet(tx, tile, now, now)).some((w) => w.fromMs <= now && now < w.toMs);

  // ---------- เก็บเกี่ยว (ใช้ร่วมกับการขโมย #83) ----------
  type TileRow = typeof farmTiles.$inferSelect;

  /** สถานะพืชในช่อง (ต้องอยู่ใน Tx) — null = ไม่มีพืช */
  async function cropStateTx(tx: Tx, tile: TileRow, now: number) {
    const crop = tile.cropId ? parseCropItem(tile.cropId) : null;
    if (!crop || !tile.plantedAt) return null;
    const start = (tile.lastHarvestAt ?? tile.plantedAt).getTime();
    const input: PlotInput = {
      slot: crop.slot,
      plantedAtMs: tile.plantedAt.getTime(),
      lastHarvestAtMs: tile.lastHarvestAt?.getTime(),
      wet: await wetIntervals(tx, tile, Math.min(start, ...tile.waterings), now),
      fertilizer: tile.fertilizer ?? undefined,
      seasonEndMs: seasonEndMs(tile.plantedAt.getTime(), deps.world.epoch), // หว่านได้เฉพาะฤดูของพืช → ฤดูตอนหว่าน = ฤดูของต้นนี้
    };
    return { crop, state: deps.rules.plotState(input, now) };
  }

  /**
   * เก็บผลผลิตของช่องนี้ทั้งต้น → ใส่กระเป๋า `toPlayerId` · ดาวสุ่มตามสภาพต้น + ทักษะของ `starOwnerId` (เจ้าของแปลง)
   * ยังไม่สุก = farm.not_ready/เหี่ยวแล้ว · กระเป๋าเต็ม = farm.backpack_full (ทั้ง Tx ยกเลิก) · tile ต้องล็อก FOR UPDATE มาแล้ว
   */
  async function harvestTileTx(tx: Tx, tile: TileRow, who: { starOwnerId: number; toPlayerId: number }, now: number): Promise<HarvestStack[]> {
    const cs = await cropStateTx(tx, tile, now);
    if (!cs) return fail("farm.invalid_tile");
    if (!cs.state.ready) fail("farm.not_ready");
    const { stars } = deps.rules.rollHarvest(cs.crop.slot, cs.state.wateredWholeTime, tile.fertilizer ?? "none", skill(who.starOwnerId), rng);
    // ดาวทีละผล → รวมเป็นกองละดาว (ดาวน้อยก่อน) แล้วใส่กระเป๋าทีละกอง — ล้นกองไหน = ยกเลิกทั้งหมด
    const stacks: HarvestStack[] = [...new Set(stars)].sort().map((star) => ({ itemId: tile.cropId!, star, rotten: false, count: stars.filter((s) => s === star).length, agedHours: 0 }));
    for (const s of stacks) await putInBackpack(tx, who.toPlayerId, s, now);
    const set = (v: Partial<typeof farmTiles.$inferInsert>) => tx.update(farmTiles).set({ ...v, updatedAt: new Date(now) }).where(eq(farmTiles.id, tile.id));
    if (cs.crop.slot === "regrow") await set({ lastHarvestAt: new Date(now), harvestCount: tile.harvestCount + 1 });
    else await set({ cropId: null, plantedAt: null, lastHarvestAt: null, fertilizer: null, harvestCount: 0 });
    return stacks;
  }

  /**
   * เก็บกวาดต้นเหี่ยว (มติ 2026-12-14): ได้ผักเน่าไปทำปุ๋ย · ดินยังพรวนอยู่ ปลูกใหม่ได้เลย · ไม่เสีย Stamina ไม่ได้แต้มงานผลิต
   * คืน null = ต้นนี้ยังไม่เหี่ยว · กระเป๋าเต็ม = farm.backpack_full
   */
  async function clearWitheredTx(tx: Tx, tile: TileRow, playerId: number, now: number): Promise<Stack[] | null> {
    if (!(await cropStateTx(tx, tile, now))?.state.withered) return null;
    const s: Stack = { itemId: tile.cropId!, star: 1, rotten: true, count: BALANCE.crops.witheredRottenPerPlant, agedHours: BALANCE.spoilage.rotRealHours };
    await putInBackpack(tx, playerId, s, now);
    await tx.update(farmTiles).set({ cropId: null, plantedAt: null, lastHarvestAt: null, fertilizer: null, harvestCount: 0, updatedAt: new Date(now) }).where(eq(farmTiles.id, tile.id));
    return [s];
  }

  /** ช่องนี้มีพืชสุกพร้อมเก็บไหม */
  const tileReadyTx = async (tx: Tx, tile: TileRow, now: number) => !!(await cropStateTx(tx, tile, now))?.state.ready;

  /** จำนวนต้นที่สุกพร้อมเก็บในแปลงของ `ownerId` ทุกแมป (ใช้คิดเพดานขโมย #83) */
  async function readyCountTx(tx: Tx, ownerId: number, now: number): Promise<number> {
    const tiles = await tx.select().from(farmTiles).where(eq(farmTiles.ownerId, ownerId));
    let n = 0;
    for (const t of tiles) if (await tileReadyTx(tx, t, now)) n++;
    return n;
  }

  /** คูลดาวน์ Action ใช้ร่วมทุกอย่าง (ฟาร์ม + ขโมย) */
  const cooldownLeft = (playerId: number, now: number) => {
    const last = lastAction.get(playerId);
    return last != null && now - last < cooldownMs;
  };

  // ---------- Action ----------
  async function act(db: Database, action: FarmAction, a: ActInput, now: number): Promise<{ harvested?: Stack[] }> {
    if (cooldownLeft(a.playerId, now)) fail("farm.cooldown");

    const map = deps.maps.get(a.body.zone) ?? fail("farm.invalid_tile");
    const t = { tx: a.tileX, ty: a.tileY };
    const inReach = same(t, frontTile(map, a.body, a.body.facing, BALANCE.actions.rangeTiles))
      || (action === "water" && same(t, standingTile(map, a.body)));
    if (!inReach) fail("farm.out_of_range");
    const land = map.lands.length > 0 ? landAt(map, t, a.body.level) : null;
    const plot = land ? land.plot : plotAt(map, t, a.body.level);
    if (!plot || tileSolid(map, t, a.body.level)) fail("farm.invalid_tile");

    const out = await withTx(db, async (tx) => {
      const [owner] = await tx
        .select({ id: farmPlots.ownerId, landLevel: farmPlots.landLevel })
        .from(farmPlots)
        .where(and(eq(farmPlots.zone, map.id), eq(farmPlots.plot, plot!)));
      if (owner?.id !== a.playerId) fail("farm.no_permission");
      if (land && land.tier > (owner.landLevel ?? 1)) fail("farm.land_locked");
      const [tile] = await tx.select().from(farmTiles)
        .where(and(eq(farmTiles.zone, map.id), eq(farmTiles.tx, t.tx), eq(farmTiles.ty, t.ty))).for("update");
      const set = (v: Partial<typeof farmTiles.$inferInsert>) => tx.update(farmTiles).set({ ...v, updatedAt: new Date(now) }).where(eq(farmTiles.id, tile!.id));

      const playerToolTier = async (kind: ToolKind): Promise<ToolTier> => {
        const rows = await backpackRows(tx, a.playerId);
        const order: ToolTier[] = ["wood", "copper", "iron", "gold", "iridium"];
        let best: ToolTier = "wood";
        for (const r of rows) {
          const parsed = parseToolItem(r.itemId);
          if (parsed && parsed.kind === kind && order.indexOf(parsed.tier) > order.indexOf(best)) {
            best = parsed.tier;
          }
        }
        return best;
      };

      const canFarmExtraTile = (et: TileXY): boolean => {
        if (tileSolid(map, et, a.body.level)) return false;
        const eLand = map.lands.length > 0 ? landAt(map, et, a.body.level) : null;
        const ePlot = eLand ? eLand.plot : plotAt(map, et, a.body.level);
        if (ePlot !== plot) return false;
        if (eLand && eLand.tier > (owner.landLevel ?? 1)) return false;
        return true;
      };

      switch (action) {
        case "till": {
          if (tile) fail("farm.invalid_tile"); // พรวนแล้ว
          await spendStamina(tx, a.playerId, "till", now);
          await tx.insert(farmTiles).values({ zone: map.id, tx: t.tx, ty: t.ty, ownerId: a.playerId, updatedAt: new Date(now) });
          const tier = await playerToolTier("hoe");
          if (tier !== "wood") {
            for (const off of toolAoEOffsetsForTier(tier, a.body.facing)) {
              if (off.dx === 0 && off.dy === 0) continue;
              const et = { tx: t.tx + off.dx, ty: t.ty + off.dy };
              if (!canFarmExtraTile(et)) continue;
              await tx
                .insert(farmTiles)
                .values({ zone: map.id, tx: et.tx, ty: et.ty, ownerId: a.playerId, updatedAt: new Date(now) })
                .onConflictDoNothing();
            }
          }
          return {};
        }
        case "water": {
          if (!tile) fail("farm.invalid_tile"); // ยังไม่พรวน
          // ช่องยังเปียกอยู่ (รดไว้/ฝนตก) → หัก Stamina ตามปกติ แต่ไม่ได้แต้มงานผลิต (กันรดช่องเดิมซ้ำปั๊มเกณฑ์โจร)
          await spendStamina(tx, a.playerId, "water", now, { wasted: await isWet(tx, tile!, now) });
          await set({ waterings: [...tile!.waterings, now] });
          const tier = await playerToolTier("wateringCan");
          if (tier !== "wood") {
            for (const off of toolAoEOffsetsForTier(tier, a.body.facing)) {
              if (off.dx === 0 && off.dy === 0) continue;
              const et = { tx: t.tx + off.dx, ty: t.ty + off.dy };
              if (!canFarmExtraTile(et)) continue;
              const [extra] = await tx
                .select()
                .from(farmTiles)
                .where(and(eq(farmTiles.zone, map.id), eq(farmTiles.tx, et.tx), eq(farmTiles.ty, et.ty)))
                .for("update");
              if (extra) {
                await tx
                  .update(farmTiles)
                  .set({ waterings: [...extra.waterings, now], updatedAt: new Date(now) })
                  .where(eq(farmTiles.id, extra.id));
              }
            }
          }
          return {};
        }
        case "plant": {
          const seed = parseCropItem(a.itemId ?? "");
          if (seed?.kind !== "seed") fail("farm.invalid_item");
          if (!tile || tile.cropId) fail("farm.invalid_tile"); // ยังไม่พรวน / มีพืชอยู่แล้ว
          if (seed!.season !== calendar(now, deps.world.epoch).season) fail("farm.wrong_season");
          await consumeOne(tx, a.playerId, a.itemId!);
          // ตัดการรดน้ำที่หมดผลก่อนหว่าน (ไม่ให้ประวัติโตไม่สิ้นสุด)
          const keep = tile!.waterings.filter((w) => w + wetMsFor(tile!.fertilizer) > now);
          await set({ cropId: cropItemId(seed!.season, seed!.slot), plantedAt: new Date(now), lastHarvestAt: null, harvestCount: 0, waterings: keep });
          await recordProductiveWork(tx, { playerId: a.playerId, action: "plant", at: new Date(now) });
          return {};
        }
        case "fertilize": {
          const f = parseFertilizerItem(a.itemId ?? "");
          if (!f || !enabled.includes(f)) fail("farm.invalid_item");
          const check = deps.rules.canFertilize(
            { tilled: !!tile, fertilizer: tile?.fertilizer ?? undefined, plantedAtMs: tile?.plantedAt?.getTime() },
            f!,
          );
          if (!check.ok) fail(check.code === "ALREADY_FERTILIZED" ? "farm.already_fertilized" : "farm.invalid_tile");
          await consumeOne(tx, a.playerId, a.itemId!);
          await set({ fertilizer: f! });
          return {};
        }
        case "harvest": {
          if (!tile) return fail("farm.invalid_tile");
          const cleared = await clearWitheredTx(tx, tile, a.playerId, now);
          if (cleared) return { harvested: cleared };
          const harvested = await harvestTileTx(tx, tile, { starOwnerId: a.playerId, toPlayerId: a.playerId }, now);
          await recordProductiveWork(tx, { playerId: a.playerId, action: "harvest", at: new Date(now) }); // เฉพาะเจ้าของเก็บ — โจรได้ผักไม่ได้แต้ม
          return { harvested };
        }
      }
    });
    lastAction.set(a.playerId, now);
    return out;
  }

  /**
   * ให้ผู้เล่น 1 แปลงในแมปนี้ (แปลงว่างชื่อน้อยสุด) — มีอยู่แล้วคืนแปลงเดิม · null = เต็ม
   * การแจกแปลงจริงตอนสร้างตัวละครอยู่ใน #78 (ชุดเริ่มต้น) — ตอนนี้ใช้ในสคริปต์ลอง/เทส
   */
  /**
   * แจกแปลงว่างแปลงแรก (เรียงตามเลขแปลง) ใน Tx ที่ส่งมา — มีแปลงอยู่แล้วคืนแปลงเดิม · เต็ม = null
   * สร้างตัวละครพร้อมกัน 2 คนแย่งแปลงเดียวกัน: คนที่ชนข้ามไปแปลงถัดไป (ไม่พังทั้ง Tx)
   */
  async function assignPlotTx(tx: Tx, playerId: number, zone: string): Promise<string | null> {
    const map = deps.maps.get(zone);
    if (!map) throw new Error(`farm: ไม่มีแมป ${zone}`);
    const mine = await tx.select().from(farmPlots).where(and(eq(farmPlots.zone, zone), eq(farmPlots.ownerId, playerId)));
    if (mine[0]) return mine[0].plot;
    const taken = new Set((await tx.select({ plot: farmPlots.plot }).from(farmPlots).where(eq(farmPlots.zone, zone))).map((r) => r.plot));
    for (const plot of [...map.plots.keys()].sort((x, y) => x.localeCompare(y, undefined, { numeric: true }))) {
      if (taken.has(plot)) continue;
      const got = await tx.insert(farmPlots).values({ zone, plot, ownerId: playerId }).onConflictDoNothing().returning({ plot: farmPlots.plot });
      if (got[0]) return got[0].plot;
    }
    return null;
  }

  const assignPlot = (db: Database, playerId: number, zone: string) => withTx(db, (tx) => assignPlotTx(tx, playerId, zone));

  return {
    act, makeCompost, assignPlot, assignPlotTx,
    /** ใช้ร่วมกับโมดูลอื่น (ขโมย #83) — ทุกตัวต้องเรียกใน Tx */
    harvestTileTx, tileReadyTx, readyCountTx, spendStamina, putInBackpack,
    cooldownLeft,
    markAction: (playerId: number, now: number) => void lastAction.set(playerId, now),
    forget: (playerId: number) => lastAction.delete(playerId),
  };
}
export type Farm = ReturnType<typeof createFarm>;
