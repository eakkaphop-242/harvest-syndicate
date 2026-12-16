import { eq } from "drizzle-orm";
import { BALANCE } from "../../../shared/balance-config.js";
import { ClientMessages } from "../../../shared/protocol.js";
import { GameError } from "../../core/errors.js";
import type { GameModule, MessageContext, MessageDef } from "../../core/module.js";
import { farmTiles } from "../../db/schema/index.js";
import { runtime } from "../../core/runtime.js";
import { getMovement } from "../movement/index.js";
import { mergeWetIntervals, plotState } from "../../../shared/crop-growth.js";
import { rollHarvest } from "../../../shared/crop-harvest.js";
import { canFertilize } from "../../../shared/fertilizer.js";
import { addToBackpack, backpackSlots } from "../../../shared/inventory.js";
import { parseCropItem } from "../../../shared/items.js";
import { spend } from "../../../shared/stamina.js";
import { addFarmingXp, getCachedFarmingProgress } from "../quests/skills.js";
import type { FarmRules } from "./rules.js";
import { createFarm, type Farm, type FarmAction } from "./service.js";

let farm: Farm | null = null;

/** กติกาที่ใช้จริงใน server: Stamina #75 · การโต #51 · เก็บเกี่ยว #52 · กระเป๋า #77 · ปุ๋ย #79 */
export const farmRules: FarmRules = { spend, mergeWetIntervals, plotState, rollHarvest, backpackSlots, addToBackpack, canFertilize };

/**
 * สร้างตอนใช้ครั้งแรก (หลังบูต: ต้องมีแมปและสถานะโลกแล้ว)
 */
export function getFarm(): Farm {
  return (farm ??= createFarm({
    maps: getMovement().maps,
    rules: farmRules,
    world: runtime().world,
    skillProgress: getCachedFarmingProgress,
  }));
}

const handler = (action: FarmAction) => async (ctx: MessageContext, d: { tileX: number; tileY: number; itemId?: string }) => {
  if (ctx.playerId == null) throw new GameError("not_allowed"); // ยังไม่ login (#37) — ฟาร์มต้องผูกบัญชี
  const body = getMovement().locate(ctx.sessionId);
  if (!body || body.away) throw new GameError("not_allowed");
  const now = Date.now();
  await getFarm().act(runtime().db, action, { playerId: ctx.playerId, body, ...d }, now);
  if (action === "till" || action === "water" || action === "plant" || action === "harvest") {
    await addFarmingXp(runtime().db, ctx.playerId, action, now);
  }
};

const msg = <N extends `farm.${FarmAction}`>(name: N): MessageDef<any> => ({
  name,
  schema: ClientMessages[name],
  handler: handler(name.slice(5) as FarmAction),
});

const WET_DURATION_MS = BALANCE.crops.soilWetRealHours * 3_600_000;

/** Domain B: ทำฟาร์ม (G4 Action) — พรวน/รดน้ำ/หว่าน/ใส่ปุ๋ย/เก็บเกี่ยว */
export const farmModule: GameModule = {
  id: "farm",
  domain: "B",
  messages: [msg("farm.till"), msg("farm.water"), msg("farm.plant"), msg("farm.fertilize"), msg("farm.harvest")],
  routes: (r) => {
    /** สถานะช่องดิน/ผักที่มองเห็นได้ในโซน (ทุกคนในโซนเห็นแปลงเดียวกัน) */
    r.get("/farm/tiles", async (req, res) => {
      const zone = typeof req.query.zone === "string" ? req.query.zone.trim() : "";
      if (!zone) return res.status(400).json({ ok: false, code: "invalid_payload" });
      const now = Date.now();
      const rows = await runtime().db.select().from(farmTiles).where(eq(farmTiles.zone, zone));
      const tiles = rows.map((row) => {
        const wet = mergeWetIntervals(row.waterings.map((t) => ({ fromMs: t, toMs: t + WET_DURATION_MS })));
        const watered = wet.some((w) => w.fromMs <= now && now < w.toMs);
        const parsed = row.cropId ? parseCropItem(row.cropId) : null;
        if (!parsed || !row.plantedAt) {
          return {
            tx: row.tx,
            ty: row.ty,
            cropId: null,
            watered,
            progress: 0,
            ready: false,
            withered: false,
            fertilizer: row.fertilizer ?? null,
          };
        }
        const st = plotState(
          {
            slot: parsed.slot,
            plantedAtMs: row.plantedAt.getTime(),
            lastHarvestAtMs: row.lastHarvestAt?.getTime(),
            wet,
            fertilizer: row.fertilizer ?? undefined,
          },
          now,
        );
        return {
          tx: row.tx,
          ty: row.ty,
          cropId: row.cropId,
          watered,
          progress: st.progress,
          ready: st.ready,
          withered: st.withered,
          fertilizer: row.fertilizer ?? null,
        };
      });
      res.json({ ok: true, zone, tiles });
    });
  },
};
