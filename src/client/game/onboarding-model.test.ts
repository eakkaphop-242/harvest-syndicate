import { describe, expect, it } from "vitest";
import {
  applyOnboardingAck,
  applyOnboardingZone,
  buildMintIntroBeats,
  countCompletedSteps,
  createDefaultOnboardingState,
  isOnboardingComplete,
  nextPendingStepId,
} from "./onboarding-model.js";

describe("Phase 3 first-time onboarding model", () => {
  it("builds 3 Mint intro beats personalized with the player name", () => {
    const beats = buildMintIntroBeats("อาจง");
    expect(beats).toHaveLength(3);
    expect(beats[0]?.speaker).toBe("มิ้นท์");
    expect(beats[0]?.body).toContain("อาจง");
  });

  it("progresses through all 4 starter checklist steps via real game actions & zone visits", () => {
    let s = createDefaultOnboardingState();
    expect(countCompletedSteps(s)).toBe(0);
    expect(nextPendingStepId(s)).toBe("till_and_plant");

    // Failed acks do not advance steps
    s = applyOnboardingAck(s, { reqId: 1, name: "farm.plant", ok: false, code: "farm.invalid_tile" });
    expect(s.completed.till_and_plant).toBe(false);

    // 1) Plant
    s = applyOnboardingAck(s, { reqId: 2, name: "farm.plant", ok: true });
    expect(s.completed.till_and_plant).toBe(true);
    expect(nextPendingStepId(s)).toBe("water_crop");

    // 2) Water
    s = applyOnboardingAck(s, { reqId: 3, name: "farm.water", ok: true });
    expect(s.completed.water_crop).toBe(true);
    expect(nextPendingStepId(s)).toBe("visit_plaza");

    // 3) Visit town-plaza from farm-lane-1
    s = applyOnboardingZone(s, "town-plaza", "farm-lane-1");
    expect(s.completed.visit_plaza).toBe(true);
    expect(nextPendingStepId(s)).toBe("harvest_or_ship");

    // 4) Harvest or deposit into Shipping Bin
    s = applyOnboardingAck(s, { reqId: 4, name: "farm.harvest", ok: true });
    expect(s.completed.harvest_or_ship).toBe(true);
    expect(isOnboardingComplete(s)).toBe(true);
    expect(nextPendingStepId(s)).toBeNull();
  });

  it("does not prematurely complete visit_plaza on initial spawn in town-plaza", () => {
    const s = createDefaultOnboardingState();
    const afterSpawn = applyOnboardingZone(s, "town-plaza", "");
    expect(afterSpawn.completed.visit_plaza).toBe(false);
  });
});
