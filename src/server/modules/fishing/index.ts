import { ClientMessages } from "../../../shared/protocol.js";
import { GameError } from "../../core/errors.js";
import type { GameModule } from "../../core/module.js";
import { runtime } from "../../core/runtime.js";
import { getFarm } from "../farm/index.js";
import { getMovement } from "../movement/index.js";
import { addSkillXp } from "../quests/skills.js";
import { createFishing } from "./service.js";

export interface FishingNotifier {
  progress(playerId: number, p: import("../../../shared/protocol.js").FishingProgress): void;
  catch(playerId: number, p: import("../../../shared/protocol.js").FishingCatch): void;
  escaped(playerId: number, p: import("../../../shared/protocol.js").FishingEscaped): void;
}
let notifier: FishingNotifier | null = null;
export const setFishingNotifier = (n: FishingNotifier) => void (notifier = n);

let fishing: ReturnType<typeof createFishing> | null = null;
export function getFishing() {
  if (!fishing) fishing = createFishing({
    movement: getMovement(),
    farm: getFarm(),
    world: runtime().world,
    notifier: {
      progress: (id, p) => notifier?.progress(id, p),
      catch: (id, p) => notifier?.catch(id, p),
      escaped: (id, p) => notifier?.escaped(id, p),
    },
    onCatch: async (tx, playerId, result, now) => {
      const xpGain = result.rarity === "rare" ? 30 : result.rarity === "uncommon" ? 20 : 15;
      await addSkillXp(tx, playerId, "fishing", xpGain, now);
    },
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
        await getFishing().cast(runtime().db, { sessionId: ctx.sessionId, playerId: ctx.playerId, now: Date.now() });
      },
    },
    {
      name: "fishing.hook",
      schema: ClientMessages["fishing.hook"],
      handler: (ctx) => getFishing().hook({ sessionId: ctx.sessionId, now: Date.now() }),
    },
    {
      name: "fishing.control",
      schema: ClientMessages["fishing.control"],
      handler: (ctx, input) => getFishing().control({ sessionId: ctx.sessionId, ...input }),
    },
    {
      name: "fishing.cancel",
      schema: ClientMessages["fishing.cancel"],
      handler: (ctx) => getFishing().cancel({ sessionId: ctx.sessionId, now: Date.now() }),
    },
  ],
};
