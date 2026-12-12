import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createMemoryDb } from "./memory-db.js";
import { players, staminaEvents } from "./schema/index.js";
import { recordStaminaSpend, staminaSpentSince } from "./stamina.js";
import type { Database } from "./types.js";

const H = 3_600_000;
const W = 24 * H;
const NOW = Date.UTC(2026, 11, 12, 6, 0, 0);

let db: Database, close: () => Promise<void>;
let a: number, b: number;

beforeAll(async () => ({ db, close } = await createMemoryDb()), 30_000);
afterAll(() => close());
beforeEach(async () => {
  await db.delete(players); // staminaEvents ลบตาม (cascade)
  [{ id: a }] = await db.insert(players).values({ name: "แดง" }).returning({ id: players.id });
  [{ id: b }] = await db.insert(players).values({ name: "ดำ" }).returning({ id: players.id });
});

const rec = (playerId: number, action: "till" | "water" | "swat" | "chop" | "mine" | "stealCast", amount: number, agoMs: number) =>
  recordStaminaSpend(db, { playerId, action, amount, at: new Date(NOW - agoMs) });

describe("ประวัติการใช้ Stamina (#75 → #132)", () => {
  it("เก็บ ใคร · ทำอะไร · เท่าไร · เมื่อไร", async () => {
    await rec(a, "till", 2, H);
    const [row] = await db.select().from(staminaEvents);
    expect(row).toMatchObject({ playerId: a, action: "till", amount: 2 });
    expect(row!.createdAt.getTime()).toBe(NOW - H);
  });

  it("amount ≤ 0 ไม่เขียนแถว", async () => {
    await rec(a, "till", 0, 0);
    await rec(a, "till", -1, 0);
    expect(await db.select().from(staminaEvents)).toHaveLength(0);
  });

  it("รวมเฉพาะผู้เล่นคนนั้น ในหน้าต่างย้อนหลัง", async () => {
    await rec(a, "till", 2, H);
    await rec(a, "water", 2, 5 * H);
    await rec(b, "till", 2, H);
    expect(await staminaSpentSince(db, a, NOW, W)).toBe(4);
    expect(await staminaSpentSince(db, b, NOW, W)).toBe(2);
  });

  it("ไม่มีประวัติ = 0", async () => {
    expect(await staminaSpentSince(db, a, NOW, W)).toBe(0);
  });

  it("ขอบหน้าต่าง: อายุ 24 ชม.พอดีไม่นับ · เกินไม่นับ · ตอนนี้พอดีนับ · อนาคตไม่นับ", async () => {
    await rec(a, "till", 2, W); // ครบ 24 ชม.พอดี → หลุด
    await rec(a, "till", 3, W + 1);
    await rec(a, "water", 5, W - 1);
    await rec(a, "chop", 7, 0);
    await rec(a, "mine", 11, -1); // อนาคต
    expect(await staminaSpentSince(db, a, NOW, W)).toBe(5 + 7);
  });

  it("กรองตาม Action ได้ · ส่งรายการว่าง = 0 · ไม่ส่ง = ทุก Action", async () => {
    await rec(a, "till", 2, H);
    await rec(a, "water", 2, H);
    await rec(a, "stealCast", 6, H);
    await rec(a, "swat", 3, H);
    expect(await staminaSpentSince(db, a, NOW, W, ["till", "water"])).toBe(4);
    expect(await staminaSpentSince(db, a, NOW, W, ["stealCast"])).toBe(6);
    expect(await staminaSpentSince(db, a, NOW, W, [])).toBe(0);
    expect(await staminaSpentSince(db, a, NOW, W)).toBe(13);
  });

  it("ลบตัวละครแล้วประวัติหายตาม (ไอดีใหม่เริ่มนับจาก 0 — กันนับข้ามตัวละคร)", async () => {
    await rec(a, "till", 2, H);
    await db.delete(players).where(eq(players.id, a));
    expect(await db.select().from(staminaEvents)).toHaveLength(0);
  });
});
