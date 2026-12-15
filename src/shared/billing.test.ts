import { describe, expect, it } from "vitest";
import { BALANCE } from "./balance-config.js";
import { autoPay, billStatus, planSeizure, type Bill } from "./billing.js";

const HOUR = 60 * 60 * 1_000;
const DAY = 24 * HOUR;
const issuedAtMs = Date.parse("2026-12-10T21:00:00Z");
const bill = (amount = 1_000, extra: Partial<Bill> = {}): Bill => ({ issuedAtMs, amount, ...extra });

describe("billing rules (#80)", () => {
  it("does not charge a bill paid on time", () => {
    expect(billStatus(bill(1_000, { paidAtMs: issuedAtMs + DAY }), issuedAtMs + 4 * DAY)).toEqual({
      phase: "paid",
      lateFee: 0,
      graceLeftHours: 0,
      warn: false,
    });
  });

  it("keeps grace just before 72 hours and enters late on the 72-hour boundary", () => {
    const before = billStatus(bill(), issuedAtMs + BALANCE.absentPlayer.graceRealHours * HOUR - 1);
    expect(before.phase).toBe("grace");
    expect(before.lateFee).toBe(0);
    expect(billStatus(bill(), issuedAtMs + 72 * HOUR)).toMatchObject({ phase: "late", lateFee: 50, graceLeftHours: 0, warn: false });
  });

  it("warns at 24 hours left and does not warn after grace expires", () => {
    expect(billStatus(bill(), issuedAtMs + 48 * HOUR)).toMatchObject({ phase: "grace", graceLeftHours: 24, warn: true });
    expect(billStatus(bill(), issuedAtMs + 72 * HOUR).warn).toBe(false);
  });

  it("charges 5% on day 4, 10% cumulatively on day 5, and 20% on day 6", () => {
    expect(billStatus(bill(), issuedAtMs + 3 * DAY).lateFee).toBe(50);
    expect(billStatus(bill(), issuedAtMs + 4 * DAY).lateFee).toBe(100);
    expect(billStatus(bill(), issuedAtMs + 5 * DAY).lateFee).toBe(200);
  });

  it("caps simple daily fees at 50% of the original bill", () => {
    expect(billStatus(bill(), issuedAtMs + 20 * DAY).lateFee).toBe(500);
  });

  it("auto-pays whole bills oldest-first and stops when the next bill is unaffordable", () => {
    const first = bill(40), second = bill(70), third = bill(10);
    const result = autoPay(50, [first, second, third]);
    expect(result.paid).toEqual([first]);
    expect(result.paid[0]).toBe(first);
    expect(result.cashLeft).toBe(10);
  });

  it("takes cash, then the highest-value Silo items, then later asset classes only if needed", () => {
    const plan = planSeizure(150, {
      cash: 20,
      silo: [
        { id: 1, itemId: "low", marketValue: 40, freshnessRatio: 1 },
        { id: 2, itemId: "high", marketValue: 200, freshnessRatio: 1 },
      ],
      livestock: [{ id: "cow", value: 50 }],
      extraPlots: [{ id: "plot", value: 90 }],
    });
    expect(plan).toEqual({
      take: { cash: 20, silo: [{ id: 2, value: 150 }], livestock: [], extraPlots: [] },
      refundCash: 20,
      remainingDebt: 0,
    });
  });

  it("skips empty and zero-value asset types, and reports unpaid debt when assets run out", () => {
    expect(planSeizure(100, { cash: 20, silo: [], livestock: [], extraPlots: [] })).toEqual({
      take: { cash: 20, silo: [], livestock: [], extraPlots: [] },
      refundCash: 0,
      remainingDebt: 80,
    });
  });

  it("uses livestock and extra plots last and refunds an indivisible final asset surplus", () => {
    const plan = planSeizure(90, {
      cash: 0,
      silo: [],
      livestock: [{ id: "cow", value: 150 }],
      extraPlots: [{ id: "plot", value: 200 }],
    });
    expect(plan).toEqual({
      take: { cash: 0, silo: [], livestock: [{ id: "cow", value: 150 }], extraPlots: [] },
      refundCash: 60,
      remainingDebt: 0,
    });
  });
});
