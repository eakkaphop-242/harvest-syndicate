import { ClientMessages } from "../../../shared/protocol.js";
import { GameError } from "../../core/errors.js";
import type { GameModule } from "../../core/module.js";
import { runtime } from "../../core/runtime.js";
import { getFarm } from "../farm/index.js";
import { getMovement } from "../movement/index.js";
import { addSkillXp } from "../quests/skills.js";
import { createFishing } from "./service.js";

export interface FishingNotifier {
  catch(playerId: number, p: import("../../../shared/protocol.js").FishingCatch): void;
}
let notifier: FishingNotifier | null = null;
export const setFishingNotifier = (n: FishingNotifier) => void (notifier = n);

let fishing: ReturnType<typeof createFishing> | null = null;
export function getFishing() {
  if (!fishing) fishing = createFishing({
    movement: getMovement(),
    farm: getFarm(),
    world: runtime().world,
  });
  return fishing;
}

export const fishingModule: GameModule = {
  id: "fishing",
  domain: "I",
  messages: [
    {
      name: "fishing.cast",
      schema: ClientMessages["fishing.cast"],
      handler: async (ctx) => {
        if (ctx.playerId == null) throw new GameError("not_allowed");
        const now = Date.now();
        const fish = await getFishing().cast(runtime().db, { sessionId: ctx.sessionId, playerId: ctx.playerId, now });
        const xpGain = fish.rarity === "rare" ? 30 : fish.rarity === "uncommon" ? 20 : 15;
        await addSkillXp(runtime().db, ctx.playerId, "fishing", xpGain, now);
        const zone = getMovement().fishingZone(ctx.sessionId);
        notifier?.catch(ctx.playerId, { itemId: fish.itemId, name: fish.name, rarity: fish.rarity, zone: zone ?? "nearshore" });
      },
    },
  ],
};
