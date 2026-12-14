import { eq } from "drizzle-orm";
import { plotKey } from "../../../shared/plot-board.js";
import type { GameMap } from "../../../shared/tilemap.js";
import { farmPlots, players } from "../../db/schema/index.js";
import type { Database } from "../../db/types.js";

/**
 * ใครถือแปลงไหนอยู่ตอนนี้ (กระดานย่าน + ป้ายหน้าบ้าน) — key `zone:plot` → ชื่อเจ้าของ ("" = ว่าง)
 * อ่านจาก `farm_plots` ทุกครั้ง ไม่เก็บชื่อสำเนาไว้ที่อื่น → ลบตัวละคร/ย้ายเข้า Archive แล้วป้ายว่างเอง
 * select เฉพาะชื่อ: ห้ามดึง last_seen_at หรือ id ออกไปกับข้อมูลนี้
 */
export async function readPlotOwners(db: Database, maps: ReadonlyMap<string, GameMap>): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const m of maps.values()) for (const plot of m.plots.keys()) out.set(plotKey(m.id, plot), "");
  const rows = await db.select({ zone: farmPlots.zone, plot: farmPlots.plot, name: players.name }).from(farmPlots).innerJoin(players, eq(players.id, farmPlots.ownerId));
  // แปลงที่แมปไม่มีแล้ว (ถอดชิ้นแมปออก) ไม่ขึ้นกระดาน
  for (const r of rows) if (out.has(plotKey(r.zone, r.plot))) out.set(plotKey(r.zone, r.plot), r.name);
  return out;
}

/** แก้ `target` ให้ตรงกับ `next` เฉพาะช่องที่เปลี่ยน (client ได้แค่ส่วนต่าง) */
export function syncPlots(target: { get(k: string): string | undefined; set(k: string, v: string): unknown; delete(k: string): unknown; keys(): Iterable<string> }, next: ReadonlyMap<string, string>): void {
  for (const k of [...target.keys()]) if (!next.has(k)) target.delete(k);
  for (const [k, v] of next) if (target.get(k) !== v) target.set(k, v);
}

/** เรียกถี่แค่ไหนก็อ่าน DB ทีละครั้ง และครั้งสุดท้ายเห็นข้อมูลล่าสุดเสมอ · พังแล้วลองใหม่ (ไม่ปล่อยชื่อคนที่ลบไปแล้วค้าง) */
export function createRefresher(load: () => Promise<void>, onError: (e: unknown) => void, retry: (fn: () => void) => void): () => void {
  let running = false, dirty = false;
  const run = () => {
    if (running) { dirty = true; return; }
    running = true; dirty = false;
    load().then(() => true, (e) => { onError(e); return false; }).then((ok) => {
      running = false;
      if (dirty) run(); else if (!ok) retry(run);
    });
  };
  return run;
}
