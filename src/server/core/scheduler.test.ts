import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createMemoryDb } from "../db/memory-db.js";
import { jobRuns, weatherDays } from "../db/schema/index.js";
import type { Database } from "../db/types.js";
import { REAL_DAY_MS } from "../modules/world/clock.js";
import { ensureWeather, initWorld } from "../modules/world/service.js";
import { createScheduler, type Job } from "./scheduler.js";

const EPOCH = Date.parse("2026-12-10T21:00:00Z"); // 04:00 ไทย
let db: Database;
let close: () => Promise<void>;
beforeAll(async () => ({ db, close } = await createMemoryDb()), 30_000);
afterAll(() => close());
beforeEach(async () => {
  await db.delete(jobRuns);
  await db.delete(weatherDays);
});

const counter = (name = "test.count", periodMs = REAL_DAY_MS) => {
  const seen: number[] = [];
  const job: Job = { name, periodMs, run: async (_tx, p) => void seen.push(p) };
  return { job, seen };
};

describe("scheduler", () => {
  it("รันสองครั้งในงวดเดียวกัน → ทำครั้งเดียว", async () => {
    const { job, seen } = counter();
    const s = createScheduler(db, EPOCH, [job]);
    await s.tick(EPOCH + 1000);
    await s.tick(EPOCH + 2000);
    expect(seen).toEqual([0]);
  });

  it("server ปิดไป 3 วัน → เปิดมาไล่ทำงวดที่ตกหล่นครบตามลำดับ", async () => {
    const { job, seen } = counter();
    const s = createScheduler(db, EPOCH, [job]);
    await s.tick(EPOCH);
    await s.tick(EPOCH + 3 * REAL_DAY_MS + 5);
    expect(seen).toEqual([0, 1, 2, 3]);
  });

  it("scheduler ใหม่ (restart) ไม่ทำงวดที่ทำแล้วซ้ำ", async () => {
    const a = counter();
    await createScheduler(db, EPOCH, [a.job]).tick(EPOCH);
    const b = counter();
    await createScheduler(db, EPOCH, [b.job]).tick(EPOCH + 10);
    expect(b.seen).toEqual([]);
  });

  it("งานพัง → งวดนั้นไม่ถูกบันทึก (ของที่เขียนใน Tx หายด้วย) → tick หน้าลองใหม่สำเร็จ", async () => {
    let fail = true;
    const job: Job = {
      name: "test.flaky",
      periodMs: REAL_DAY_MS,
      run: async (tx, p) => {
        await ensureWeather(tx, 1, p, p);
        if (fail) throw new Error("boom");
      },
    };
    const s = createScheduler(db, EPOCH, [job]);
    expect((await s.tick(EPOCH))[0]!.status).toBe("failed");
    expect(await db.select().from(weatherDays)).toHaveLength(0);
    expect(await s.isDone("test.flaky", 0)).toBe(false);
    fail = false;
    expect((await s.tick(EPOCH))[0]!.status).toBe("done");
  });

  it("tick ซ้อนกัน → ไม่รันงวดเดียวกันสองครั้ง", async () => {
    const { job, seen } = counter();
    const s = createScheduler(db, EPOCH, [job]);
    await Promise.all([s.tick(EPOCH), s.tick(EPOCH), s.tick(EPOCH)]);
    expect(seen).toEqual([0]);
  });

  it("งวด Bin ทุก 6 ชม. นับจาก 04:00 → 04/10/16/22", async () => {
    const { job, seen } = counter("test.bin", 6 * 3_600_000);
    const s = createScheduler(db, EPOCH, [job]);
    await s.tick(EPOCH);
    await s.tick(Date.parse("2026-12-11T15:30:00Z")); // 22:30 ไทย
    expect(seen).toEqual([0, 1, 2, 3]);
  });
});

describe("world", () => {
  it("initWorld: สร้างครั้งแรกครั้งเดียว ครั้งต่อไปค่าเดิม (epoch ไม่กระโดดแม้ส่งค่าใหม่)", async () => {
    const a = await initWorld(db, { epochOverride: EPOCH, seed: 7 });
    const b = await initWorld(db, { epochOverride: EPOCH + REAL_DAY_MS, seed: 8 });
    expect(b).toEqual(a);
    expect(a).toMatchObject({ epoch: EPOCH, worldSeed: 7 });
  });
  it("epoch ไม่ตรง 04:00 ไทย → ปฏิเสธ", async () => {
    await expect(initWorld(db, { epochOverride: EPOCH + 60_000 })).rejects.toThrow(/ตัดรอบ/);
  });
  it("อากาศ: บันทึกครั้งแรกแล้วไม่ทับ (รันซ้ำผลเท่าเดิม)", async () => {
    const a = await ensureWeather(db, 7, 0, 5);
    const b = await ensureWeather(db, 999, 0, 5); // seed อื่นก็ไม่ทับของเดิม
    expect(b).toEqual(a);
    expect(a).toHaveLength(6);
  });
});
