import { z } from "zod";
import { envelope, ReqId, type Ack } from "../../shared/protocol.js";
import { GameError } from "./errors.js";
import { CommandQueue, QueueFullError } from "./command-queue.js";
import { RateLimiter } from "./rate-limit.js";
import type { MessageContext, MessageDef } from "./module.js";

/**
 * ทางเดียวที่ message ของโมดูลเข้าสู่ handler (ไม่ผูก Colyseus — ทดสอบได้)
 * ลำดับ: rate limit รวม → ตรวจซอง+Zod → rate limit ต่อ message → คิวต่อผู้เล่น → handler → ack
 */
export interface DispatcherDeps {
  queue: CommandQueue;
  /** จำกัดรวมทุก message ต่อผู้เล่น */
  globalLimiter: RateLimiter;
  now?: () => number;
  log?: (err: unknown, name: string) => void;
}

const reqIdOf = (raw: unknown): number | null => {
  const r = ReqId.safeParse((raw as { reqId?: unknown } | null)?.reqId);
  return r.success ? r.data : null;
};

/** key ของผู้เล่น: บัญชีถ้ามี (หลายแท็บใช้คิวเดียวกัน) ไม่งั้น session */
export const playerKey = (ctx: MessageContext) => (ctx.playerId != null ? `p${ctx.playerId}` : `s${ctx.sessionId}`);

export function createDispatcher(defs: readonly MessageDef<any>[], deps: DispatcherDeps) {
  const now = deps.now ?? Date.now;
  const log = deps.log ?? ((err, name) => console.error(`[${name}]`, err));
  const table = new Map(
    defs.map((d) => [
      d.name,
      { def: d, wrapped: envelope(d.schema as z.ZodType), limiter: d.rateLimit ? new RateLimiter(d.rateLimit) : null },
    ]),
  );

  return {
    names: [...table.keys()],

    async dispatch(name: string, ctx: MessageContext, raw: unknown): Promise<Ack> {
      const reqId = reqIdOf(raw);
      const fail = (code: Ack["code"]): Ack => ({ reqId, name, ok: false, code });
      const key = playerKey(ctx);

      if (!deps.globalLimiter.take(key, now())) return fail("rate_limited");
      const entry = table.get(name);
      if (!entry) return fail("unknown_message");
      const parsed = entry.wrapped.safeParse(raw);
      if (!parsed.success) return fail("invalid_payload");
      if (entry.limiter && !entry.limiter.take(`${key}:${name}`, now())) return fail("rate_limited");

      try {
        await deps.queue.run(key, () => entry.def.handler(ctx, parsed.data.data));
        return { reqId: parsed.data.reqId, name, ok: true };
      } catch (e) {
        if (e instanceof QueueFullError) return fail("busy");
        if (e instanceof GameError) return fail(e.code);
        log(e, name);
        return fail("internal_error");
      }
    },

    /** เรียกตอนผู้เล่นออก เพื่อคืนหน่วยความจำของ rate limiter */
    forget(ctx: MessageContext) {
      const key = playerKey(ctx);
      deps.globalLimiter.forget(key);
      for (const e of table.values()) e.limiter?.forget(key);
    },
  };
}
