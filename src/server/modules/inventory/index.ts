import { ClientMessages } from "../../../shared/protocol.js";
import { GameError } from "../../core/errors.js";
import type { GameModule } from "../../core/module.js";
import { runtime } from "../../core/runtime.js";
import { getFarm } from "../farm/index.js";
import { getMovement } from "../movement/index.js";
import { createGround, type Ground, type GroundListener } from "./ground.js";

/** ห้องเกมลงทะเบียนตัวรับ "ของบนพื้นเปลี่ยน" ไว้ที่นี่ (sync เข้า state ให้ทุกคนเห็น) */
let listener: GroundListener | null = null;
export const setGroundListener = (l: GroundListener) => void (listener = l);

let ground: Ground | null = null;
export function getGround(): Ground {
  return (ground ??= createGround({
    maps: getMovement().maps,
    farm: getFarm(),
    listener: { added: (r) => listener?.added(r), removed: (id) => listener?.removed(id) },
  }));
}

/** Domain B4: ของบนพื้น (#83 ส่วน 2) + ทำปุ๋ยหมัก (#79) — กติกากองอยู่ที่ shared/inventory.ts (#77) · ความสดคำนวณตอนอ่านใน shared/spoilage.ts (#53) · ย้ายของ/คลังตามมาทีหลัง */
export const inventoryModule: GameModule = {
  id: "inventory",
  domain: "B",
  messages: [
    {
      name: "inventory.pickup",
      schema: ClientMessages["inventory.pickup"],
      handler: async (ctx, d: { tileX: number; tileY: number }) => {
        if (ctx.playerId == null) throw new GameError("not_allowed");
        const body = getMovement().locate(ctx.sessionId);
        if (!body || body.away) throw new GameError("not_allowed");
        await getGround().pickup(runtime().db, { playerId: ctx.playerId, body, ...d }, Date.now());
      },
    },
    {
      name: "inventory.makeCompost",
      schema: ClientMessages["inventory.makeCompost"],
      handler: async (ctx, d: { bags: number }) => {
        if (ctx.playerId == null) throw new GameError("not_allowed");
        await getFarm().makeCompost(runtime().db, ctx.playerId, d.bags, Date.now());
      },
    },
  ],
};
