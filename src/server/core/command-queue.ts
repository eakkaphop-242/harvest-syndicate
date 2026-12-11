/**
 * คิวคำสั่งต่อผู้เล่น — คำสั่งของคนเดียวกันทำทีละคำสั่งตามลำดับที่มาถึง
 * (กันเงิน/ของเบิ้ลเมื่อ handler async ซ้อนกัน · มติ docs/tech/19 ข้อ 0.7)
 * คนละผู้เล่นทำขนานกันได้ — ความถูกต้องข้ามผู้เล่นใช้ Tx/ล็อกแถวใน DB
 */
export class QueueFullError extends Error {
  constructor() { super("queue_full"); this.name = "QueueFullError"; }
}

export class CommandQueue {
  private tails = new Map<string, { tail: Promise<unknown>; size: number }>();
  constructor(private readonly maxPending: number) {
    if (!(maxPending >= 1)) throw new Error("invalid maxPending");
  }

  /** รอคิวแล้วรัน `task` · คิวเต็ม → reject ด้วย QueueFullError โดยไม่รัน task */
  run<T>(key: string, task: () => Promise<T> | T): Promise<T> {
    const q = this.tails.get(key) ?? { tail: Promise.resolve(), size: 0 };
    if (q.size >= this.maxPending) return Promise.reject(new QueueFullError());
    q.size += 1;
    const result = q.tail.then(() => task());
    q.tail = result.then(
      () => undefined,
      () => undefined,
    ).finally(() => {
      q.size -= 1;
      if (q.size === 0 && this.tails.get(key) === q) this.tails.delete(key);
    });
    this.tails.set(key, q);
    return result;
  }

  /** จำนวนคำสั่งที่รอ/กำลังทำของ key นี้ */
  pending(key: string): number {
    return this.tails.get(key)?.size ?? 0;
  }
}
