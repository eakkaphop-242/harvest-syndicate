import { ClientMessages } from "../../../shared/protocol.js";
import { GameError } from "../../core/errors.js";
import type { GameModule } from "../../core/module.js";
import { getMovement } from "../movement/index.js";

/**
 * โมดูลทดสอบ protocol บนเครื่อง (ไม่มีตรรกะเกม ไม่แตะ DB) — ปิดเมื่อ NODE_ENV=production
 * ลองด้วย `pnpm dev` แล้ว `pnpm try:protocol`
 */
const START_BALANCE = 100; // เงินปลอมสำหรับทดสอบคิว ไม่ใช่ค่าเกม
const wallets = new Map<string, number>();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const devModule: GameModule = {
  id: "dev",
  domain: "A",
  messages: [
    { name: "dev.echo", schema: ClientMessages["dev.echo"], handler: () => {} },
    { name: "dev.fail", schema: ClientMessages["dev.fail"], handler: () => { throw new GameError("not_allowed"); } },
    {
      name: "dev.spend",
      schema: ClientMessages["dev.spend"],
      // อ่านยอด → รอ (จำลอง DB) → หัก: ถ้าไม่มีคิว ส่งพร้อมกันหลายครั้งจะหักเบิ้ล
      handler: async (ctx, { amount }) => {
        const balance = wallets.get(ctx.sessionId) ?? START_BALANCE;
        await sleep(30);
        if (balance < amount) throw new GameError("not_allowed");
        wallets.set(ctx.sessionId, balance - amount);
      },
    },
    {
      name: "dev.teleport",
      schema: ClientMessages["dev.teleport"],
      handler: (ctx, { zone }: { zone: string }) => {
        if (!getMovement().teleport(ctx.sessionId, zone)) {
          throw new GameError("not_allowed");
        }
      },
    },
  ],
};
