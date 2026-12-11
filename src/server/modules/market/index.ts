import { baseSellPrice, starMultiplier } from "../../../shared/items.js";
import type { GameModule } from "../../core/module.js";
import { runtime } from "../../core/runtime.js";
import { calendar } from "../world/clock.js";
import { billingJob, pendingBillingRules } from "./billing.js";
import { shippingBinJob } from "./shipping-bin.js";

const seasonAt = (t: number) => calendar(t, runtime().world.epoch).season;

/** Domain C: ตลาด/บิล — ตอนนี้มีงานตามรอบ Shipping Bin + บิล (#81) */
export const marketModule: GameModule = {
  id: "market",
  domain: "C",
  jobs: [
    shippingBinJob({ seasonAt }),
    billingJob({
      rules: pendingBillingRules, // TODO(#80): เปลี่ยนเป็นกติกาจริงจาก src/shared/billing.ts
      siloValue: (row) => {
        const base = baseSellPrice(row.itemId);
        return base == null ? null : { marketValue: Math.floor(base * starMultiplier(row.star)) * row.qty, freshnessRatio: 1 };
      },
    }),
  ],
};
