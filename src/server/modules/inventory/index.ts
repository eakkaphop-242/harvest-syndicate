import { ClientMessages } from "../../../shared/protocol.js";
import { GameError } from "../../core/errors.js";
import type { GameModule, MessageContext } from "../../core/module.js";
import { runtime } from "../../core/runtime.js";
import { getFarm } from "../farm/index.js";
import { getMovement } from "../movement/index.js";
import { createStorage, type Storage } from "./storage.js";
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

let storage: Storage | null = null;
export const getStorage = (): Storage => (storage ??= createStorage({ maps: getMovement().maps, farm: getFarm() }));

/** คำสั่งที่ต้องมีตัวละครยืนอยู่ในแมป */
const standing = (ctx: MessageContext) => {
  const body = getMovement().locate(ctx.sessionId);
  if (ctx.playerId == null || !body || body.away) throw new GameError("not_allowed");
  return { playerId: ctx.playerId, body };
};

/** Domain B4: ของบนพื้น (#83 ส่วน 2) + ทำปุ๋ยหมัก (#79) — กติกากองอยู่ที่ shared/inventory.ts (#77) · ความสดคำนวณตอนอ่านใน shared/spoilage.ts (#53) · ฝาก/ถอนที่เก็บ (#202) */
export const inventoryModule: GameModule = {
  id: "inventory",
  domain: "B",
  messages: [
    {
      name: "inventory.pickup",
      schema: ClientMessages["inventory.pickup"],
      handler: async (ctx, d: { tileX: number; tileY: number }) => {
        await getGround().pickup(runtime().db, { ...standing(ctx), ...d }, Date.now());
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
    {
      name: "inventory.deposit",
      schema: ClientMessages["inventory.deposit"],
      handler: async (ctx, d: { tileX: number; tileY: number; slot: number; itemId: string; qty: number }) =>
        void (await getStorage().deposit(runtime().db, { ...standing(ctx), ...d }, Date.now())),
    },
    {
      name: "inventory.withdraw",
      schema: ClientMessages["inventory.withdraw"],
      handler: async (ctx, d: { tileX: number; tileY: number; id: number; qty: number }) =>
        void (await getStorage().withdraw(runtime().db, { ...standing(ctx), ...d }, Date.now())),
    },
  ],
};
