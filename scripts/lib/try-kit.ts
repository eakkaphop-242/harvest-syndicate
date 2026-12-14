/** ตัวช่วยร่วมของสคริปต์ `pnpm try:*` ที่ลองฟาร์มใน DB หน่วยความจำ */
import { players, weatherDays } from "../../src/server/db/schema/index.js";
import { createMemoryDb } from "../../src/server/db/memory-db.js";
import { farmRules } from "../../src/server/modules/farm/index.js";
import type { FarmRules } from "../../src/server/modules/farm/rules.js";
import { createFarm } from "../../src/server/modules/farm/service.js";
import { standInFarmRules } from "../../src/server/modules/farm/stand-in-rules.js";
import { loadMaps } from "../../src/server/modules/movement/maps.js";
import { lastCutoff } from "../../src/server/modules/world/clock.js";

export function checker() {
  let pass = 0, fail = 0;
  return {
    check(label: string, ok: boolean, info = "") {
      ok ? pass++ : fail++;
      console.log(`${ok ? "✅" : "❌"} ${label}${info ? ` — ${info}` : ""}`);
    },
    done(): number {
      console.log(`\n${pass}/${pass + fail} ผ่าน`);
      return fail ? 1 : 0;
    },
  };
}

/** สุ่มแบบใส่เลขตั้งต้นได้ (mulberry32) — เลขเดิมได้ผลเดิมทุกครั้ง */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const ZONE = "dev-sandbox";
export const MIN = 60_000, HOUR = 60 * MIN;

/**
 * ฟาร์มใน DB หน่วยความจำ 1 ผู้เล่น (แปลง 1 = ช่อง x 1–6, y 5–8) แดดทุกวัน
 * กติกา Stamina + การโต + เก็บเกี่ยว = ตัวจริงที่ server ใช้ (`farmRules`) · กระเป๋า/ปุ๋ยยังเป็นตัวแทนจนกว่า #77/#79 เสร็จ
 */
export async function openTryFarm(rng?: () => number) {
  const { db, close } = await createMemoryDb();
  const epoch = lastCutoff(Date.now());
  const rules: FarmRules = { ...standInFarmRules(), spend: farmRules.spend, mergeWetIntervals: farmRules.mergeWetIntervals, plotState: farmRules.plotState, rollHarvest: farmRules.rollHarvest };
  const farm = createFarm({ maps: loadMaps(undefined, { includeDev: true }), rules, world: { epoch, worldSeed: 1 }, rng });
  await db.insert(weatherDays).values([0, 1, 2, 3, 4, 5].map((day) => ({ day, kind: "sunny" as const })));
  const [{ id }] = await db.insert(players).values({ name: "แดง" }).returning({ id: players.id });
  await farm.assignPlot(db, id, ZONE);
  /** ยืนใต้ช่อง (tx,ty) หันขึ้น */
  const facing = (tx: number, ty: number) => ({ zone: ZONE, x: tx * 32 + 16, y: (ty + 2) * 32, facing: "up" as const });
  const act = (action: Parameters<typeof farm.act>[1], tx: number, ty: number, now: number, itemId?: string) =>
    farm.act(db, action, { playerId: id, body: facing(tx, ty), tileX: tx, tileY: ty, itemId }, now);
  return { db, close, epoch, playerId: id, act };
}
export const PLOT_TILES = [5, 6, 7, 8].flatMap((y) => [1, 2, 3, 4, 5, 6].map((x) => [x, y] as const));
