/** pnpm try:tiles — ตรวจตัวสร้างพื้น (ไม่เขียนไฟล์) */
import { readFileSync } from "node:fs";
import { ALL_PAIRS, CORNER_SETS, EXTRA_COLORS, FRAMES, PAIRS, SEASONS, T, TERRAINS, buildTileset, field, parseGround, sheet, tsj, type Terrain } from "./lib/tiles.js";

const json = JSON.parse(readFileSync("art/ground.json", "utf8"));
const pal = parseGround(json);
const tiles = buildTileset(pal);
let fail = 0;
const check = (name: string, ok: boolean, info = "") => {
  console.log(`${ok ? "✅" : "❌"} ${name}${info ? ` — ${info}` : ""}`);
  if (!ok) fail++;
};
const px = (img: { w: number; data: Uint8Array }, x: number, y: number) => {
  const i = (y * img.w + x) * 4;
  return img.data.slice(i, i + 4).join(",");
};

// 1. รันซ้ำได้ภาพเดิม
check("รันซ้ำได้ผลเหมือนเดิม", Buffer.compare(Buffer.from(sheet(tiles).data), Buffer.from(sheet(buildTileset(pal)).data)) === 0);

// 2. ใช้แค่สีใน palette
const allowed = new Set([...Object.values(pal).flat(), ...EXTRA_COLORS].map((c) => c.join(",")));
const bad = new Set<string>();
for (const t of tiles)
  for (let i = 0; i < t.img.data.length; i += 4) if (t.img.data[i + 3]) {
    const c = `${t.img.data[i]},${t.img.data[i + 1]},${t.img.data[i + 2]}`;
    if (!allowed.has(c)) bad.add(c);
  }
check("ใช้แค่สีใน art/ground.json", bad.size === 0, bad.size ? [...bad].slice(0, 3).join(" ") : "");

// 3. ลายต่าง ๆ ของพื้นเดียวกัน ขอบ 3 px เหมือนกัน → สลับกันวางได้ไม่เห็นรอย
let varOk = true;
for (const m of ["grass", "dirt", "path", "sand"]) {
  const v = tiles.filter((t) => t.name.startsWith(`${m}-`));
  for (const t of v.slice(1))
    for (let y = 0; y < T; y++)
      for (let x = 0; x < T; x++) if ((x < 3 || x >= T - 3 || y < 3 || y >= T - 3) && px(t.img, x, y) !== px(v[0].img, x, y)) varOk = false;
}
check("ลายสลับ (variant) ขอบตรงกับลายหลัก", varOk);

// 4. พื้นเดี่ยววางต่อกันไม่เห็นตะเข็บ: ความต่างข้ามขอบช่อง ไม่มากกว่าความต่างในช่องเกิน 1.6 เท่า
for (const m of TERRAINS) {
  const t = tiles.find((x) => x.wang?.every((w) => w === m))!.img;
  const diff = (a: number, b: number, horiz: boolean) => {
    let s = 0;
    for (let k = 0; k < T; k++) {
      const p = horiz ? px(t, a, k) : px(t, k, a), q = horiz ? px(t, b, k) : px(t, k, b);
      if (p !== q) s++;
    }
    return s;
  };
  let inside = 0;
  for (let a = 0; a < T - 1; a++) inside += diff(a, a + 1, true) + diff(a, a + 1, false);
  inside /= 2 * (T - 1);
  const seam = (diff(T - 1, 0, true) + diff(T - 1, 0, false)) / 2;
  check(`${m}: ไม่มีตะเข็บ`, seam <= inside * 1.6 + 2, `ข้ามขอบ ${seam.toFixed(1)} · ในช่อง ${inside.toFixed(1)} px ต่างสี`);
}

// 5. ขอบต่อครบ 14 แบบต่อคู่ (+ พื้นเดี่ยว 2 แบบ = 16) และอยู่ใน wangset
const ts = tsj(tiles, pal, "ground.png");
const wang = ts.wangsets[0].wangtiles;
for (const [a, b] of ALL_PAIRS) {
  const n = tiles.filter((t) => t.wang && t.name.startsWith(`${a}/${b}-`)).length;
  check(`${a}/${b}: ขอบต่อครบ`, n === CORNER_SETS.length, `${n}/${CORNER_SETS.length}`);
}
check("wangset มีทุกช่องที่มีมุม", wang.length === tiles.filter((t) => t.wang).length);

// 6. เส้นขอบต่อเนื่องข้ามช่อง: ช่องซ้าย-ขวาที่มุมร่วมตรงกัน ฝั่งพื้นบน/ล่างของพิกเซลชิดขอบต้องตรงกันเกือบทุกแถว
let worst = 0;
for (const L of CORNER_SETS)
  for (const R of CORNER_SETS) {
    if (L[1] !== R[0] || L[2] !== R[3]) continue;
    let miss = 0;
    for (let y = 0; y < T; y++) if ((field(L, T - 1, y).g >= 0.5) !== (field(R, 0, y).g >= 0.5)) miss++;
    worst = Math.max(worst, miss);
  }
check("เส้นขอบต่อเนื่องข้ามช่อง", worst <= 2, `แถวที่ไม่ตรงมากสุด ${worst}/${T}`);

// 7. น้ำขยับครบ 4 เฟรมและแต่ละเฟรมไม่ซ้ำกัน
const sea = tiles.find((t) => t.name === "sea")!;
const frames = sea.anim!.map((id) => Buffer.from(tiles[id].img.data).toString("base64"));
check("ทะเลขยับ 4 เฟรม ไม่ซ้ำกัน", sea.anim!.length === FRAMES && new Set(frames).size === FRAMES);

// 8. ดินพรวนมุมโปร่ง (วางทับพื้นได้)
const till = tiles.find((t) => t.name === "tilled")!.img;
check("ดินพรวนมุมโปร่ง", till.data[3] === 0 && till.data[(T * 16 + 16) * 4 + 3] === 255);

// 9. ทุกฤดูมีช่องเท่ากัน ชื่อตรงกันทุกช่อง (แมพใช้เลขเดียวกัน) และฤดูหนาวสีต่างจากใบไม้ผลิ
const names = tiles.map((t) => t.name).join("|");
let seasonOk = true;
for (const s of SEASONS.slice(1)) if (buildTileset(parseGround(json, s)).map((t) => t.name).join("|") !== names) seasonOk = false;
check("4 ฤดูใช้เลขช่องเดียวกัน", seasonOk);
const winter = buildTileset(parseGround(json, "winter"));
check("ฤดูหนาวพื้นหญ้าเปลี่ยนสี", Buffer.compare(Buffer.from(winter[0].img.data), Buffer.from(tiles[0].img.data)) !== 0);


// 9. น้ำตก + ตลิ่งแม่น้ำ (มติน้ำ 2026-12-11): ต่อท้าย ไม่ทำให้เลขช่องเดิมเลื่อน · ขยับ 4 เฟรม · สายน้ำต่อกันไม่เห็นตะเข็บ
const lastOld = Math.max(...tiles.flatMap((t, i) => (PAIRS.some(([a, b]) => t.name.startsWith(`${a}/${b}-`)) ? [i] : [])));
const firstNew = tiles.findIndex((t) => t.name.startsWith("grass/shallow-") || t.name.startsWith("waterfall-"));
check("ช่องใหม่ (ตลิ่ง/น้ำตก) อยู่ท้าย เลขช่องเดิมไม่เลื่อน", firstNew > lastOld, `เดิมถึง ${lastOld} · ใหม่เริ่ม ${firstNew}`);
for (const part of ["top", "body", "foam"]) {
  const t = tiles.find((x) => x.name === `waterfall-${part}`);
  const fr = t?.anim?.map((id) => Buffer.from(tiles[id].img.data).toString("hex")) ?? [];
  check(`น้ำตก ${part}: ขยับ 4 เฟรมไม่ซ้ำ`, fr.length === FRAMES && new Set(fr).size === FRAMES);
}
{
  const body = tiles.find((x) => x.name === "waterfall-body")!.img;
  const rowDiff = (a: number, b: number) => { let n = 0; for (let x = 0; x < T; x++) if (px(body, x, a) !== px(body, x, b)) n++; return n; };
  const colDiff = (a: number, b: number) => { let n = 0; for (let y = 0; y < T; y++) if (px(body, a, y) !== px(body, b, y)) n++; return n; };
  let inR = 0, inC = 0;
  for (let k = 0; k < T - 1; k++) { inR += rowDiff(k, k + 1); inC += colDiff(k, k + 1); }
  inR /= T - 1; inC /= T - 1;
  check("น้ำตกต่อกันแนวตั้งไม่เห็นตะเข็บ", rowDiff(T - 1, 0) <= inR * 1.6 + 2, `ข้ามขอบ ${rowDiff(T - 1, 0)} · ในช่อง ${inR.toFixed(1)}`);
  check("น้ำตกต่อกันแนวนอนไม่เห็นตะเข็บ", colDiff(T - 1, 0) <= inC * 1.6 + 2, `ข้ามขอบ ${colDiff(T - 1, 0)} · ในช่อง ${inC.toFixed(1)}`);
}
const winterFall = winter.find((x) => x.name === "waterfall-body")!.img;
check("ฤดูหนาวน้ำตกสีเย็นลง (ไม่เป็นน้ำแข็ง)", Buffer.compare(Buffer.from(winterFall.data), Buffer.from(tiles.find((x) => x.name === "waterfall-body")!.img.data)) !== 0);

// 10. หน้าผา/กำแพง/บันได (มติผังเมือง 2026-12-14): ต่อท้าย · ครบทุกชิ้น · ทึบตรงกลาง โปร่งตรงที่พื้นต้องโผล่ · ต่อกันได้
{
  const get = (n: string) => tiles.findIndex((t) => t.name === n);
  const lastWater = Math.max(...tiles.flatMap((t, i) => (t.name.startsWith("waterfall-") ? [i] : [])));
  const names10 = [...["cliff", "wall"].flatMap((k) => [...["n", "w", "e", "nw", "ne", "inw", "ine"].map((e) => `${k}-edge-${e}`), ...["top", "body", "base"].flatMap((r) => ["l", "m", "r"].map((c) => `${k}-${r}-${c}`))]), ...["top", "body", "base"].flatMap((r) => ["l", "m", "r"].map((c) => `stairs-${r}-${c}`))];
  check("หน้าผา/กำแพง/บันได ครบและอยู่ท้าย", names10.every((n) => get(n) > lastWater), `${names10.length} ชิ้น · เริ่ม ${lastWater + 1}`);
  const alpha = (n: string, x: number, y: number) => tiles[get(n)].img.data[(y * T + x) * 4 + 3];
  for (const k of ["cliff", "wall", "stairs"]) {
    let solid = true;
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) if (!alpha(`${k}-body-m`, x, y)) solid = false;
    check(`${k}: ตัวผนังทึบ · พื้นลานบน/ล่างโผล่`, solid && !alpha(`${k}-top-m`, 16, 2) && !alpha(`${k}-base-m`, 16, 30));
    const b = tiles[get(`${k}-body-m`)].img;
    const rd = (a: number, c: number) => { let n = 0; for (let x = 0; x < T; x++) if (px(b, x, a) !== px(b, x, c)) n++; return n; };
    const cd = (a: number, c: number) => { let n = 0; for (let y = 0; y < T; y++) if (px(b, a, y) !== px(b, c, y)) n++; return n; };
    // ลายก่ออิฐมีแถวร่อง จึงเทียบกับความต่างมากสุดในช่อง ไม่ใช่ค่าเฉลี่ย
    let mr = 0, mc = 0;
    for (let i = 0; i < T - 1; i++) { mr = Math.max(mr, rd(i, i + 1)); mc = Math.max(mc, cd(i, i + 1)); }
    check(`${k}: ต่อกันแนวตั้ง/แนวนอนไม่เห็นตะเข็บ`, rd(T - 1, 0) <= mr && cd(T - 1, 0) <= mc, `ตั้ง ${rd(T - 1, 0)}/${mr} · นอน ${cd(T - 1, 0)}/${mc}`);
  }
}

// 11. คลอง: ต่อท้าย · ครบ 15 แบบ · ขยับ 4 เฟรม · ฝั่งบกโปร่ง (วางทับพื้นอะไรก็ได้) · รอยต่อข้ามช่องตรงเป๊ะ
{
  const canals = tiles.flatMap((t, i) => (t.canal ? [{ ...t, i }] : []));
  check("คลองครบ 15 แบบ อยู่ท้าย ขยับ 4 เฟรม", canals.length === 15 && canals.every((c) => c.i > tiles.findIndex((t) => t.name === "stairs-base-r") && c.anim?.length === FRAMES));
  const a = (t: { img: { data: Uint8Array } }, x: number, y: number) => t.img.data[(y * T + x) * 4 + 3] > 0;
  const at = (c: string) => canals.find((t) => t.name === `canal-${c}`)!;
  check("คลอง: ฝั่งบกโปร่ง น้ำทึบ", !a(at("1100"), 16, 4) && a(at("1100"), 16, 28) && !a(at("0011"), 16, 28));
  let miss = 0;
  for (const L of canals) for (const R of canals) {
    if (L.canal![1] === R.canal![0] && L.canal![2] === R.canal![3]) for (let y = 0; y < T; y++) if (a(L, T - 1, y) !== a(R, 0, y)) miss++;
    if (L.canal![3] === R.canal![0] && L.canal![2] === R.canal![1]) for (let x = 0; x < T; x++) if (a(L, x, T - 1) !== a(R, x, 0)) miss++;
  }
  check("คลอง: ขอบต่อข้ามช่องตรงกันทุกคู่", miss === 0, `พิกเซลไม่ตรง ${miss}`);
  check("คลองอยู่ใน wangset ของตัวเอง", ts.wangsets[1].name === "canal" && ts.wangsets[1].wangtiles.length === 15);
}

// 12. ดินใส่ปุ๋ย (#107): เลขช่องคงที่ · ต่างจากดินพรวนธรรมดาพอให้เห็น · มุมโปร่งเหมือนเดิม · เศษปุ๋ยเหมือนกันทั้งแห้ง/เปียก
check("ดินใส่ปุ๋ยเลขช่องคงที่ 345, 346", tiles.slice(345, 347).map((t) => t.name).join() === "tilled-fertilized,tilled-wet-fertilized");
const changed = (a: string, b: string) => {
  const A = tiles.find((t) => t.name === a)!.img, B = tiles.find((t) => t.name === b)!.img;
  const out: number[] = [];
  for (let k = 0; k < T * T; k++) if (px(A, k % T, (k / T) | 0) !== px(B, k % T, (k / T) | 0)) out.push(k);
  return out;
};
const dry = changed("tilled", "tilled-fertilized"), damp = changed("tilled-wet", "tilled-wet-fertilized");
check("ดินใส่ปุ๋ยต่างจากดินพรวน 5–15% ของช่อง", [dry, damp].every((d) => d.length >= T * T * 0.05 && d.length <= T * T * 0.15), `แห้ง ${dry.length} px · เปียก ${damp.length} px`);
const fz = tiles.find((t) => t.name === "tilled-fertilized")!.img;
check("ดินใส่ปุ๋ยมุมโปร่ง", fz.data[3] === 0);

// 13. สะพาน/บันไดข้าง/ท่าเรือ/เสาไฟ/น้ำตกคลอง: เริ่มที่ 347 · ช่องโค้งมองทะลุได้ ตอม่อทึบ · บันไดสองทิศเป็นภาพกลับด้าน · น้ำตกคลองขยับ 4 เฟรม
{
  const im = (n: string) => tiles.find((t) => t.name === n)!.img;
  const op = (n: string, x: number, y: number) => im(n).data[(y * T + x) * 4 + 3] > 0;
  check("ชุดสะพานเริ่มที่ช่อง 347", tiles[347]!.name === "bridge-deck-n");
  check("โค้งสะพานโปร่ง ตอม่อทึบ", !op("bridge-arch-m", 16, 28) && op("bridge-pier", 16, 20) && op("bridge-arch-m", 16, 2));
  const a = im("sidestairs-east-1-m"), b = im("sidestairs-west-1-m");
  let flip = true;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) if (px(a, x, y) !== px(b, T - 1 - x, y)) flip = false;
  check("บันไดข้างตะวันออก/ตะวันตกกลับด้านกัน", flip);
  check("น้ำตกคลองขยับ 4 เฟรม", ["top", "body", "foam"].every((p) => new Set(tiles.find((t) => t.name === `canalfall-${p}`)!.anim!.map((i) => Buffer.from(tiles[i]!.img.data).toString("hex"))).size === FRAMES));
}

// 15. หญ้า: ไม่มีปื้นก้อนใหญ่ที่จะเห็นซ้ำเป็นตาราง (พื้นสีเดียว ≥ 80% ทุกลาย) · ลายใหม่ต่อท้าย
{
  const g = tiles.flatMap((t, i) => (/^grass-\d$/.test(t.name) ? [{ ...t, i }] : []));
  const flat = g.map((t) => { let n = 0; for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) if (px(t.img, x, y) === px(g[0]!.img, 0, 0) || px(t.img, x, y) === pal.grass[2]!.join(",")) n++; return n / (T * T); });
  check("หญ้า 8 ลาย พื้นเรียบ ไม่เห็นเป็นตาราง", g.length === 8 && g[3]!.i === 476 && Math.min(...flat) >= 0.8, `เรียบน้อยสุด ${Math.round(Math.min(...flat) * 100)}%`);
}

// 14. กองหิมะ: ต่อท้าย · 15 แบบ · สีเดียวกันทุกฤดู · นอกกองโปร่ง · ต่อกับขอบหญ้า/ทางในช่องข้าง ๆ พอดี (เส้นขอบเดียวกัน)
{
  const snow = tiles.flatMap((t, i) => (t.name.startsWith("snow-") ? [{ ...t, i }] : []));
  check("กองหิมะครบ 15 แบบ เลขช่อง 461–475", snow.length === 15 && snow[0]!.i === 461 && snow[14]!.i === 475);
  const winter = buildTileset(parseGround(json, "winter"));
  check("กองหิมะสีเหมือนกันทุกฤดู", snow.every((t) => Buffer.compare(Buffer.from(t.img.data), Buffer.from(winter[t.i]!.img.data)) === 0));
  let bad = 0;
  for (const t of snow) {
    const c = [...t.name.slice(5)].map(Number) as [number, number, number, number];
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const { g, dfdy } = field(c, x, y), on = t.img.data[(y * T + x) * 4 + 3]! > 0;
      if (g >= 0.5 ? !on : on && !(dfdy < 0 && g > 0.44)) bad++;
    }
  }
  check("กองหิมะใช้เส้นขอบเดียวกับขอบหญ้า/ทาง", bad === 0, `พิกเซลผิด ${bad}`);
}

console.log(fail ? `\n${fail} ข้อไม่ผ่าน` : `\nผ่านทั้งหมด · ${tiles.length} ช่อง · พื้น ${TERRAINS.length} ชนิด (${(TERRAINS as readonly Terrain[]).join(", ")}) + ดินพรวน/เปียก/ใส่ปุ๋ย`);
process.exit(fail ? 1 : 0);
