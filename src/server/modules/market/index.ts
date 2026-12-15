import type { GameModule } from "../../core/module.js";
import { runtime } from "../../core/runtime.js";
import { billingRules } from "../../../shared/billing.js";
import { calendar } from "../world/clock.js";
import { billingJob, siloValue } from "./billing.js";
import { shippingBinJob } from "./shipping-bin.js";

const seasonAt = (t: number) => calendar(t, runtime().world.epoch).season;

/** Domain C: ตลาด/บิล — ตอนนี้มีงานตามรอบ Shipping Bin + บิล (#81) */
export const marketModule: GameModule = {
  id: "market",
  domain: "C",
  jobs: [
    shippingBinJob({ seasonAt }),
    billingJob({
      rules: billingRules,
      siloValue,
    }),
  ],
};
