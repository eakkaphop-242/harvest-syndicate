import { ClientMessages } from "../../../shared/protocol.js";
import { GameError } from "../../core/errors.js";
import type { GameModule, MessageContext } from "../../core/module.js";
import { runtime } from "../../core/runtime.js";
import { productiveStaminaLast24h } from "../../db/stamina.js";
import { getFarm } from "../farm/index.js";
import { getMovement } from "../movement/index.js";
import { getGround } from "../inventory/index.js";
import { addSkillXp } from "../quests/skills.js";
import { activeEmployersForGuard } from "../contracts/service.js";
import { createTheft, type CrimeWorld, type Theft, type TheftNotifier } from "./service.js";

/** ห้องเกมลงทะเบียนช่องทางส่งข้อความถึงผู้เล่น + ตัวละครในโลกไว้ที่นี่ (ยังไม่มีห้อง = ไม่ส่ง/หวดไม่ได้) */
let notifier: TheftNotifier | null = null;
let world: CrimeWorld | null = null;
export const setCrimeRoom = (r: { notifier: TheftNotifier; world: CrimeWorld }) => void ((notifier = r.notifier), (world = r.world));
const noWorld = (): never => { throw new GameError("not_allowed"); };

let theft: Theft | null = null;
export function getTheft(): Theft {
  return (theft ??= createTheft({
    maps: getMovement().maps,
    farm: getFarm(),
    notify: {
      raidAlert: (id, p) => notifier?.raidAlert(id, p),
      raidEnded: (id, p) => notifier?.raidEnded(id, p),
      castEnded: (id, p) => notifier?.castEnded(id, p),
      swatted: (id, p) => notifier?.swatted(id, p),
    },
    world: {
      playerAt: (z, t, ex, from) => (world ?? noWorld()).playerAt(z, t, ex, from),
      bodyOf: (id) => world?.bodyOf(id) ?? null,
      knockback: (id, d, n) => world?.knockback(id, d, n),
      slow: (id, m, u) => world?.slow(id, m, u),
    },
    ground: getGround(),
    staminaUsedLast24h: productiveStaminaLast24h,
    binEpoch: runtime().world.epoch,
    guardEmployersOf: activeEmployersForGuard,
  }));
}

const who = (ctx: MessageContext) => {
  if (ctx.playerId == null) throw new GameError("not_allowed");
  return ctx.playerId;
};

/** Domain D: ขโมยผักแบบร่าย + หวดไล่ + ของหล่น (#83) — ขโมย Shipping Bin รอ Bin บนแมป */
export const crimeModule: GameModule = {
  id: "crime",
  domain: "D",
  messages: [
    {
      name: "crime.steal",
      schema: ClientMessages["crime.steal"],
      handler: async (ctx, d: { tileX: number; tileY: number }) => {
        const playerId = who(ctx);
        const body = getMovement().locate(ctx.sessionId);
        if (!body || body.away) throw new GameError("not_allowed");
        const now = Date.now();
        await getTheft().start(runtime().db, { playerId, body, ...d }, now);
        await addSkillXp(runtime().db, playerId, "stealth", 10, now);
      },
    },
    {
      name: "crime.stealCancel",
      schema: ClientMessages["crime.stealCancel"],
      handler: (ctx) => getTheft().cancel(runtime().db, who(ctx), Date.now()),
    },
    {
      name: "crime.swat",
      schema: ClientMessages["crime.swat"],
      handler: async (ctx, d: { tileX: number; tileY: number }) => {
        const playerId = who(ctx);
        const body = getMovement().locate(ctx.sessionId);
        if (!body || body.away) throw new GameError("not_allowed");
        const now = Date.now();
        await getTheft().swat(runtime().db, { playerId, body, ...d }, now);
        await addSkillXp(runtime().db, playerId, "defense", 12, now);
      },
    },
  ],
};
