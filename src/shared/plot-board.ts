/**
 * กระดานแผนที่ย่าน + ป้ายชื่อหน้าบ้าน (มติ 2026-12-14 · docs/core/14 ข้อ 1.1)
 * บอกแค่ "แปลงไหนเป็นของใคร" — **ห้ามใส่อะไรที่บอกว่าเจ้าของออนไลน์อยู่ไหม/เข้าล่าสุดเมื่อไร/เพิ่งย้ายมา** (โจรใช้เลือกบ้านได้)
 * ฟังก์ชันล้วน ใช้ร่วม server/client
 */

/** key ของ `TownState.plots` */
export const plotKey = (zone: string, plot: string) => `${zone}:${plot}`;

export interface BoardRow {
  plot: string;
  /** ชื่อเจ้าของ · null = แปลงว่าง */
  owner: string | null;
  /** แปลงของผู้เล่นที่กำลังอ่าน (ชื่อตัวละครไม่ซ้ำกันทั้งเซิร์ฟ จึงเทียบด้วยชื่อได้) */
  mine: boolean;
}

/** แถวบนกระดานของย่าน (แมป) หนึ่ง เรียงตามเลขแปลง — ลำดับต้องไม่ขึ้นกับความเคลื่อนไหวของเจ้าของ */
export function boardRows(plots: Iterable<[string, string]>, zone: string, myName: string | null): BoardRow[] {
  const rows: BoardRow[] = [];
  for (const [key, owner] of plots) {
    const i = key.lastIndexOf(":");
    if (key.slice(0, i) !== zone) continue;
    rows.push({ plot: key.slice(i + 1), owner: owner || null, mine: owner !== "" && owner === myName });
  }
  return rows.sort((a, b) => a.plot.localeCompare(b.plot, undefined, { numeric: true }));
}
