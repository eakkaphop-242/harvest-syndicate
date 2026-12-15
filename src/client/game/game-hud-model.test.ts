import { describe, expect, it } from "vitest";
import {
  cropSlugFromId,
  describeItem,
  formatAckToast,
  formatWorldClock,
  frontTileOf,
  resolvePrimaryAction,
} from "./game-hud-model.js";

describe("game HUD & farming action model", () => {
  it("describes tools, seeds, crops, and fertilizers in Thai", () => {
    expect(describeItem("tool.hoe.wood")).toMatchObject({
      label: "จอบไม้",
      kind: "tool",
      toolSprite: { col: 0, row: 0 },
    });
    expect(describeItem("tool.wateringCan.wood")).toMatchObject({
      label: "บัวรดน้ำไม้",
      kind: "tool",
      toolSprite: { col: 1, row: 0 },
    });
    expect(describeItem("tool.axe.iridium")).toMatchObject({
      label: "ขวานอิริเดียม",
      kind: "tool",
      toolSprite: { col: 2, row: 4 },
    });
    expect(describeItem("seed.spring.fast")).toMatchObject({
      label: "เมล็ดต้นหอม",
      kind: "seed",
      cropSlug: "green-onion",
    });
    expect(describeItem("crop.spring.fast")).toMatchObject({
      label: "ต้นหอม",
      kind: "crop",
      cropSlug: "green-onion",
    });
    expect(describeItem("fertilizer.compost")).toMatchObject({ label: "ปุ๋ยหมัก", kind: "fertilizer" });
    expect(cropSlugFromId("crop.spring.medium")).toBe("cabbage");
  });

  it("computes the exact front tile and prioritizes pickup > harvest > selected tool/seed", () => {
    expect(frontTileOf(64 + 16, 96 + 16, "down")).toEqual({ tileX: 2, tileY: 4 });
    expect(frontTileOf(64 + 16, 96 + 16, "left")).toEqual({ tileX: 1, tileY: 3 });

    const target = { tileX: 5, tileY: 6 };
    expect(resolvePrimaryAction("tool.hoe.wood", target, null, true)).toEqual({
      type: "inventory.pickup",
      payload: target,
    });
    expect(
      resolvePrimaryAction(
        "tool.hoe.wood",
        target,
        { tx: 5, ty: 6, cropId: "crop.spring.fast", watered: true, progress: 1, ready: true, withered: false },
        false,
      ),
    ).toEqual({ type: "farm.harvest", payload: target });
    expect(resolvePrimaryAction("tool.hoe.wood", target, null, false)).toEqual({
      type: "farm.till",
      payload: target,
    });
    expect(resolvePrimaryAction("tool.wateringCan.wood", target, null, false)).toEqual({
      type: "farm.water",
      payload: target,
    });
    expect(resolvePrimaryAction("seed.spring.fast", target, null, false)).toEqual({
      type: "farm.plant",
      payload: { tileX: 5, tileY: 6, itemId: "seed.spring.fast" },
    });
  });

  it("formats world clock and server ack toasts cleanly", () => {
    expect(
      formatWorldClock({ season: "spring", dayInSeason: 3, year: 1, weather: [{ day: 1, weather: "rain" }] }),
    ).toBe("ฤดูใบไม้ผลิ · วันที่ 3 · 🌧️ ฝนตก");
    expect(formatAckToast({ reqId: 1, name: "farm.till", ok: true })).toEqual({
      text: "พรวนดินแล้ว",
      isError: false,
    });
    expect(formatAckToast({ reqId: 2, name: "farm.water", ok: false, code: "farm.not_enough_stamina" })).toEqual({
      text: "Stamina ไม่พอ พักสักครู่หรือกินอาหาร",
      isError: true,
    });
  });
});
