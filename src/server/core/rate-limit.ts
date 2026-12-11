/**
 * Token bucket ต่อ key — เติม `ratePerSec` token/วินาที เก็บได้สูงสุด `burst`
 * ไม่ผูก Colyseus/เวลาจริง (ส่ง `now` เข้ามา) เพื่อให้ทดสอบได้
 */
export interface RateLimit { ratePerSec: number; burst: number }

export class RateLimiter {
  private buckets = new Map<string, { tokens: number; at: number }>();
  constructor(private readonly limit: RateLimit) {
    if (!(limit.ratePerSec > 0) || !(limit.burst >= 1)) throw new Error("invalid rate limit");
  }

  /** true = ผ่าน (ใช้ 1 token) · false = ถี่เกิน */
  take(key: string, now: number): boolean {
    const b = this.buckets.get(key) ?? { tokens: this.limit.burst, at: now };
    b.tokens = Math.min(this.limit.burst, b.tokens + (Math.max(0, now - b.at) / 1000) * this.limit.ratePerSec);
    b.at = now;
    const ok = b.tokens >= 1;
    if (ok) b.tokens -= 1;
    this.buckets.set(key, b);
    return ok;
  }

  /** ลบ key ที่ไม่ใช้แล้ว (เช่น ตอนผู้เล่นออก) */
  forget(prefix: string) {
    for (const k of this.buckets.keys()) if (k === prefix || k.startsWith(`${prefix}:`)) this.buckets.delete(k);
  }
}
