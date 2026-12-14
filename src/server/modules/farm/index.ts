import { ClientMessages } from "../../../shared/protocol.js";
import { GameError } from "../../core/errors.js";
import type { GameModule, MessageContext, MessageDef } from "../../core/module.js";
import { runtime } from "../../core/runtime.js";
import { getMovement } from "../movement/index.js";
import { mergeWetIntervals, plotState } from "../../../shared/crop-growth.js";
import { rollHarvest } from "../../../shared/crop-harvest.js";
import { canFertilize } from "../../../shared/fertilizer.js";
import { addToBackpack, backpackSlots } from "../../../shared/inventory.js";
import { spend } from "../../../shared/stamina.js";
import type { FarmRules } from "./rules.js";
import { createFarm, type Farm, type FarmAction } from "./service.js";

let farm: Farm | null = null;

/** กติกาที่ใช้จริงใน server: Stamina #75 · การโต #51 · เก็บเกี่ยว #52 · กระเป๋า #77 · ปุ๋ย #79 */
export const farmRules: FarmRules = { spend, mergeWetIntervals, plotState, rollHarvest, backpackSlots, addToBackpack, canFertilize };

/**
 * สร้างตอนใช้ครั้งแรก (หลังบูต: ต้องมีแมปและสถานะโลกแล้ว)
 */
export function getFarm(): Farm {
  return (farm ??= createFarm({ maps: getMovement().maps, rules: farmRules, world: runtime().world }));
}

const handler = (action: FarmAction) => async (ctx: MessageContext, d: { tileX: number; tileY: number; itemId?: string }) => {
  if (ctx.playerId == null) throw new GameError("not_allowed"); // ยังไม่ login (#37) — ฟาร์มต้องผูกบัญชี
  const body = getMovement().locate(ctx.sessionId);
  if (!body || body.away) throw new GameError("not_allowed");
  await getFarm().act(runtime().db, action, { playerId: ctx.playerId, body, ...d }, Date.now());
};

const msg = <N extends `farm.${FarmAction}`>(name: N): MessageDef<any> => ({
  name,
  schema: ClientMessages[name],
  handler: handler(name.slice(5) as FarmAction),
});

/** Domain B: ทำฟาร์ม (G4 Action) — พรวน/รดน้ำ/หว่าน/ใส่ปุ๋ย/เก็บเกี่ยว */
export const farmModule: GameModule = {
  id: "farm",
  domain: "B",
  messages: [msg("farm.till"), msg("farm.water"), msg("farm.plant"), msg("farm.fertilize"), msg("farm.harvest")],
};
