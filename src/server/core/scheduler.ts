import { and, eq, max } from "drizzle-orm";
import { jobRuns } from "../db/schema/index.js";
import { withTx } from "../db/tx.js";
import type { Database, Tx } from "../db/types.js";

/**
 * Scheduler ตัวเดียวของทั้งเซิร์ฟ (มติ docs/tech/19 ข้อ 0.3) — ไม่ใช้ cron library
 * แต่ละงานมี "งวด" = ช่วงเวลานับจาก epoch (เช่น ทุกวันจริง, ทุก 6 ชม.)
 * ทุก tick: หางวดที่ยังไม่ทำ → ทำทีละงวดใน Tx เดียวกับการ INSERT `job_runs`
 * - รันซ้ำ/หลาย tick ซ้อน → INSERT ชน PK → ข้าม (ไม่เบิ้ล)
 * - server ปิดไปหลายงวด → เปิดมาไล่ทำงวดที่ตกหล่นครบทุกงวดตามลำดับ
 * - งานพัง → Tx ยกเลิกทั้งงวด (ไม่บันทึกว่าทำแล้ว) → tick หน้าลองใหม่
 */
export interface Job {
  name: string;
  /** ความยาวงวด (ms) — งวดที่ n เริ่มที่ epoch + n × periodMs */
  periodMs: number;
  /** ทำงานของงวดนั้น — เขียน DB ผ่าน `tx` เท่านั้น (ledger ใช้ idempotencyKey `${name}:${period}:...`) */
  run: (tx: Tx, period: number, periodStart: Date) => Promise<void>;
}

export interface TickResult { job: string; period: number; status: "done" | "skipped" | "failed"; error?: unknown }

export function createScheduler(db: Database, epoch: number, jobs: Job[], log: (r: TickResult) => void = () => {}) {
  const names = new Set<string>();
  for (const j of jobs) {
    if (names.has(j.name)) throw new Error(`duplicate job: ${j.name}`);
    if (!(j.periodMs > 0)) throw new Error(`job ${j.name}: periodMs must be > 0`);
    names.add(j.name);
  }
  let running: Promise<TickResult[]> | null = null;

  async function runPeriod(job: Job, period: number): Promise<TickResult> {
    try {
      const done = await withTx(db, async (tx) => {
        const ins = await tx.insert(jobRuns).values({ job: job.name, periodKey: period }).onConflictDoNothing().returning();
        if (ins.length === 0) return false;
        await job.run(tx, period, new Date(epoch + period * job.periodMs));
        return true;
      });
      return { job: job.name, period, status: done ? "done" : "skipped" };
    } catch (error) {
      return { job: job.name, period, status: "failed", error };
    }
  }

  async function tickOnce(now: number): Promise<TickResult[]> {
    const results: TickResult[] = [];
    for (const job of jobs) {
      const current = Math.floor((now - epoch) / job.periodMs);
      if (current < 0) continue;
      const [row] = await db.select({ last: max(jobRuns.periodKey) }).from(jobRuns).where(eq(jobRuns.job, job.name));
      // งานใหม่ที่ไม่เคยรัน: เริ่มที่งวดปัจจุบัน (ไม่ย้อนทำงวดก่อนมีงานนี้)
      const from = row?.last == null ? current : row.last + 1;
      for (let p = from; p <= current; p++) {
        const r = await runPeriod(job, p);
        results.push(r);
        log(r);
        if (r.status === "failed") break; // ทำตามลำดับ — งวดที่พังต้องผ่านก่อนไปงวดถัดไป
      }
    }
    return results;
  }

  return {
    /** ไล่ทำงานที่ค้างถึงเวลา `now` (กันรันซ้อน: ถ้ากำลังรันอยู่ รอรอบเดิมจบ) */
    tick(now = Date.now()): Promise<TickResult[]> {
      if (running) return running;
      running = tickOnce(now).finally(() => (running = null));
      return running;
    },
    /** เรียก tick ทุก `everyMs` — คืนฟังก์ชันหยุด */
    start(everyMs: number) {
      const t = setInterval(() => void this.tick(), everyMs);
      void this.tick();
      return () => clearInterval(t);
    },
    /** งวดนี้ของงานนี้ทำแล้วหรือยัง */
    async isDone(job: string, period: number) {
      const r = await db.select().from(jobRuns).where(and(eq(jobRuns.job, job), eq(jobRuns.periodKey, period)));
      return r.length > 0;
    },
  };
}
