import { describe, expect, it } from "vitest";
import {
  buildCropInspector,
  formatPlotOwnerLabel,
  formatTheftEndedMessage,
  theftDurationMs,
} from "./crime-farm-model.js";

describe("crime-farm-model", () => {
  it("formats crop inspector states for tilled, growing, ready, and withered tiles", () => {
    expect(buildCropInspector(null)).toBeNull();

    const tilled = buildCropInspector({
      tx: 1,
      ty: 2,
      cropId: null,
      watered: false,
      progress: 0,
      ready: false,
      withered: false,
      fertilizer: "compost",
    });
    expect(tilled?.tone).toBe("tilled");
    expect(tilled?.fertilizerTh).toContain("ปุ๋ยหมัก");

    const growing = buildCropInspector({
      tx: 1,
      ty: 2,
      cropId: "crop.spring.fast",
      watered: true,
      progress: 0.45,
      ready: false,
      withered: false,
    });
    expect(growing?.titleTh).toBe("ต้นหอม");
    expect(growing?.statusTh).toContain("45%");
    expect(growing?.moistureOk).toBe(true);

    const ready = buildCropInspector({
      tx: 1,
      ty: 2,
      cropId: "crop.spring.fast",
      watered: true,
      progress: 1,
      ready: true,
      withered: false,
    });
    expect(ready?.tone).toBe("ready");

    const withered = buildCropInspector({
      tx: 1,
      ty: 2,
      cropId: "crop.spring.fast",
      watered: false,
      progress: 0.5,
      ready: false,
      withered: true,
    });
    expect(withered?.tone).toBe("withered");
  });

  it("formats theft cast durations, outcomes, and plot owner labels", () => {
    expect(theftDurationMs("crop")).toBe(20_000);
    expect(theftDurationMs("shippingBin")).toBe(45_000);
    expect(formatTheftEndedMessage("swatted").isError).toBe(true);
    expect(formatTheftEndedMessage("success").isError).toBe(false);
    expect(formatPlotOwnerLabel(1, "Demo")).toBe("แปลง 1 · Demo");
    expect(formatPlotOwnerLabel(2, "")).toBe("แปลง 2 · ว่าง");
  });
});
