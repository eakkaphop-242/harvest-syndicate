import { describe, expect, it } from "vitest";
import { CommandQueue, QueueFullError } from "./command-queue.js";

describe("CommandQueue", () => {
  it("task ที่ล้มไม่ทำให้คิวค้าง และคืน key เมื่อว่าง", async () => {
    const q = new CommandQueue(4);
    await expect(q.run("a", () => { throw new Error("x"); })).rejects.toThrow("x");
    expect(await q.run("a", () => 2)).toBe(2);
    await Promise.resolve();
    await new Promise((r) => setTimeout(r, 0));
    expect(q.pending("a")).toBe(0);
  });
  it("เต็ม → QueueFullError", async () => {
    const q = new CommandQueue(1);
    const p = q.run("a", () => new Promise((r) => setTimeout(r, 5)));
    await expect(q.run("a", () => 1)).rejects.toBeInstanceOf(QueueFullError);
    await p;
  });
});
