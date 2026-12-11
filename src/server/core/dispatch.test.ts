import { describe, expect, it } from "vitest";
import { z } from "zod";
import { uint } from "../../shared/protocol.js";
import { CommandQueue } from "./command-queue.js";
import { createDispatcher } from "./dispatch.js";
import { GameError } from "./errors.js";
import type { MessageDef } from "./module.js";
import { RateLimiter } from "./rate-limit.js";

const ctx = { sessionId: "s1", playerId: null };
const big = { ratePerSec: 1000, burst: 1000 }; // ค่าทดสอบเท่านั้น

function setup(defs: MessageDef<any>[], opts: { limiter?: RateLimiter; queueMax?: number; now?: () => number } = {}) {
  const logged: unknown[] = [];
  const d = createDispatcher(defs, {
    queue: new CommandQueue(opts.queueMax ?? 16),
    globalLimiter: opts.limiter ?? new RateLimiter(big),
    now: opts.now,
    log: (e) => logged.push(e),
  });
  return { d, logged };
}

const echo = (handler: MessageDef<{ n: number }>["handler"], extra: Partial<MessageDef<{ n: number }>> = {}): MessageDef<{ n: number }> => ({
  name: "test.do",
  schema: z.object({ n: uint(10) }),
  handler,
  ...extra,
});

describe("dispatch", () => {
  it("ok → ack พร้อม reqId", async () => {
    const { d } = setup([echo(() => {})]);
    expect(await d.dispatch("test.do", ctx, { reqId: 7, data: { n: 1 } })).toEqual({ reqId: 7, name: "test.do", ok: true });
  });

  it("payload ผิด → invalid_payload (ทศนิยม, ติดลบ, เกินเพดาน, ไม่มีซอง, ฟิลด์เกิน)", async () => {
    const { d } = setup([echo(() => {})]);
    for (const raw of [{ reqId: 1, data: { n: 1.5 } }, { reqId: 1, data: { n: -1 } }, { reqId: 1, data: { n: 11 } }, { n: 1 }, { reqId: 1, data: { n: 1 }, x: 1 }, null]) {
      const ack = await d.dispatch("test.do", ctx, raw);
      expect(ack.code).toBe("invalid_payload");
    }
    expect((await d.dispatch("test.do", ctx, { reqId: 3, data: {} })).reqId).toBe(3);
    expect((await d.dispatch("test.do", ctx, { reqId: -1, data: {} })).reqId).toBeNull();
  });

  it("ชื่อไม่รู้จัก → unknown_message", async () => {
    const { d } = setup([]);
    expect((await d.dispatch("nope.x", ctx, { reqId: 1, data: {} })).code).toBe("unknown_message");
  });

  it("GameError → code ของมัน · error อื่น → internal_error ไม่ส่งข้อความดิบ + log", async () => {
    const a = setup([echo(() => { throw new GameError("not_allowed"); })]);
    expect((await a.d.dispatch("test.do", ctx, { reqId: 1, data: { n: 1 } })).code).toBe("not_allowed");
    const b = setup([echo(() => { throw new Error("secret db detail"); })]);
    const ack = await b.d.dispatch("test.do", ctx, { reqId: 1, data: { n: 1 } });
    expect(ack).toEqual({ reqId: 1, name: "test.do", ok: false, code: "internal_error" });
    expect(JSON.stringify(ack)).not.toContain("secret");
    expect(b.logged).toHaveLength(1);
  });

  it("คำสั่งของผู้เล่นคนเดียวกันทำทีละคำสั่ง (กันเงินเบิ้ล)", async () => {
    let balance = 10;
    const spend: MessageDef<{ n: number }> = echo(async ({}, { n }) => {
      const b = balance;
      await new Promise((r) => setTimeout(r, 5));
      if (b < n) throw new GameError("not_allowed");
      balance = b - n;
    });
    const { d } = setup([spend]);
    const acks = await Promise.all([1, 2, 3].map((i) => d.dispatch("test.do", ctx, { reqId: i, data: { n: 10 } })));
    expect(acks.map((a) => a.ok)).toEqual([true, false, false]);
    expect(balance).toBe(0);
  });

  it("คนละผู้เล่นไม่รอกัน", async () => {
    const order: string[] = [];
    const slow = echo(async (c) => {
      if (c.sessionId === "slow") await new Promise((r) => setTimeout(r, 20));
      order.push(c.sessionId);
    });
    const { d } = setup([slow]);
    await Promise.all([
      d.dispatch("test.do", { sessionId: "slow", playerId: null }, { reqId: 1, data: { n: 1 } }),
      d.dispatch("test.do", { sessionId: "fast", playerId: null }, { reqId: 1, data: { n: 1 } }),
    ]);
    expect(order).toEqual(["fast", "slow"]);
  });

  it("คิวเต็ม → busy", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const { d } = setup([echo(() => gate)], { queueMax: 2 });
    const p1 = d.dispatch("test.do", ctx, { reqId: 1, data: { n: 1 } });
    const p2 = d.dispatch("test.do", ctx, { reqId: 2, data: { n: 1 } });
    expect((await d.dispatch("test.do", ctx, { reqId: 3, data: { n: 1 } })).code).toBe("busy");
    release();
    expect((await p1).ok && (await p2).ok).toBe(true);
  });

  it("rate limit รวม และต่อ message (เช่น npc.talk) → rate_limited ไม่เรียก handler", async () => {
    let t = 0;
    let calls = 0;
    const g = setup([echo(() => { calls++; })], { limiter: new RateLimiter({ ratePerSec: 1, burst: 2 }), now: () => t });
    const send = () => g.d.dispatch("test.do", ctx, { reqId: 1, data: { n: 1 } });
    expect([(await send()).ok, (await send()).ok, (await send()).code]).toEqual([true, true, "rate_limited"]);
    t = 1000;
    expect((await send()).ok).toBe(true);
    expect(calls).toBe(3);

    const m = setup([echo(() => {}, { rateLimit: { ratePerSec: 1, burst: 1 } })], { now: () => 0 });
    const talk = () => m.d.dispatch("test.do", ctx, { reqId: 1, data: { n: 1 } });
    expect([(await talk()).ok, (await talk()).code]).toEqual([true, "rate_limited"]);
  });
});
