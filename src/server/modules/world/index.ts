import { BALANCE } from "../../../shared/balance-config.js";
import type { GameModule } from "../../core/module.js";
import { runtime } from "../../core/runtime.js";
import { BIN_PERIOD_MS, calendar, REAL_DAY_MS } from "./clock.js";
import { ensureWeather, forecast } from "./service.js";
import { getMovement } from "../movement/index.js";

/** Domain A: เวลา/ปฏิทิน/อากาศ — ใช้เป็นแม่แบบเวลาเพิ่ม Domain อื่น */
export const worldModule: GameModule = {
  id: "world",
  domain: "A",
  routes: (r) => {
    r.get("/world", async (_req, res) => {
      const { db, world } = runtime();
      const now = Date.now();
      const cal = calendar(now, world.epoch);
      const nextAt = (period: number) => new Date(world.epoch + (Math.floor((now - world.epoch) / period) + 1) * period).toISOString();
      res.json({
        ...cal,
        weather: await forecast(db, world, cal.realDay),
        nextDayCutoff: nextAt(REAL_DAY_MS),
        nextBinCutoff: nextAt(BIN_PERIOD_MS),
      });
    });
  },
  jobs: [
    {
      name: "world.boatReset",
      periodMs: BALANCE.charterCycleRealDays * 24 * 3_600_000,
      run: async () => { getMovement().resetBoatsToDock(); },
    },
    {
      // ทุกตัดรอบ 04:00: บันทึกอากาศวันนี้ + วันพยากรณ์ (ถ้ามีแล้วไม่ทับ)
      name: "world.weather",
      periodMs: REAL_DAY_MS,
      run: async (tx, period) => {
        await ensureWeather(tx, runtime().world.worldSeed, period, period + BALANCE.weather.forecastDays);
      },
    },
  ],
};
