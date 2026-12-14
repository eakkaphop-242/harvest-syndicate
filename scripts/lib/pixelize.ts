// แปลงภาพจาก Gemini (ภาพใหญ่ ขอบเบลอ สีเยอะ) → แผ่นเรียงเฟรม pixel art ขนาด cell จริง
// ใช้กับภาพนิ่ง (ผัก/ไอคอน) เท่านั้น — มติ 2026-12-11 ดู docs/references/22 ข้อ 2
// ผลลัพธ์ยังต้องเก็บงานด้วยมือ (Pixelorama) ก่อนส่ง PR

export type Rgba = { w: number; h: number; data: Uint8Array };
export type Rgb = [number, number, number];

export type PixelizeOptions = {
  frames: number; // จำนวนเฟรม/ช่องที่ต้องได้
  rows?: number; // ภาพต้นทางวางเป็นกี่แถว (ค่าเริ่ม 1)
  cellW?: number; // ค่าเริ่ม 32
  cellH?: number; // ค่าเริ่ม 32 (พืชสูงใช้ 64)
  colors?: number; // จำนวนสีสูงสุดถ้าไม่มี palette (ค่าเริ่ม 24)
  palette?: Rgb[]; // palette ทีม — ถ้ามี จะบังคับใช้แค่สีนี้
  fit?: "shared" | "each"; // shared = ทุกเฟรมขนาดเดียวกัน (ระยะโต) · each = ขยายแต่ละช่องให้เต็ม (ไอคอน)
  dropShadow?: boolean; // ตัดเงา/แสงไฟที่ผสมกับพื้นหลังออก (งานกลุ่ม) — ผักไม่ใช้ เพราะผักบางชนิดสีม่วงใกล้บานเย็น
  bgTolerance?: number; // ระยะสี RGB ที่ถือว่าเป็นพื้นหลัง (ค่าเริ่ม 64)
};

export type PixelizeResult = {
  sheet: Rgba;
  palette: Rgb[];
  framesFound: number;
  warnings: string[];
};

const idx = (img: { w: number }, x: number, y: number) => (y * img.w + x) * 4;
const dist2 = (a: Rgb, b: Rgb) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/** สีพื้นหลัง = สีที่เจอบ่อยที่สุดตามขอบภาพ */
function detectBackground(img: Rgba): Rgb {
  const buckets = new Map<number, { n: number; sum: Rgb }>();
  const add = (x: number, y: number) => {
    const i = idx(img, x, y);
    const c: Rgb = [img.data[i], img.data[i + 1], img.data[i + 2]];
    const key = ((c[0] >> 4) << 8) | ((c[1] >> 4) << 4) | (c[2] >> 4);
    const b = buckets.get(key) ?? { n: 0, sum: [0, 0, 0] };
    b.n++;
    b.sum[0] += c[0];
    b.sum[1] += c[1];
    b.sum[2] += c[2];
    buckets.set(key, b);
  };
  for (let x = 0; x < img.w; x++) {
    add(x, 0);
    add(x, img.h - 1);
  }
  for (let y = 0; y < img.h; y++) {
    add(0, y);
    add(img.w - 1, y);
  }
  let best = { n: 0, sum: [0, 0, 0] as Rgb };
  for (const b of buckets.values()) if (b.n > best.n) best = b;
  return [best.sum[0] / best.n, best.sum[1] / best.n, best.sum[2] / best.n];
}

/** ลบสีพื้นหลังเฉพาะส่วนที่ต่อถึงขอบภาพ เก็บสีของวัตถุที่บังเอิญใกล้สีพื้นหลัง */
function foregroundMask(img: Rgba, bg: Rgb, tol: number): Uint8Array {
  const size = img.w * img.h;
  const background = new Uint8Array(size);
  const queue = new Int32Array(size);
  const tol2 = tol * tol;
  let head = 0;
  let tail = 0;
  const seed = (p: number) => {
    if (background[p]) return;
    const i = p * 4;
    if (img.data[i + 3] >= 128 && dist2([img.data[i], img.data[i + 1], img.data[i + 2]], bg) > tol2) return;
    background[p] = 1;
    queue[tail++] = p;
  };

  for (let x = 0; x < img.w; x++) {
    seed(x);
    seed((img.h - 1) * img.w + x);
  }
  for (let y = 1; y < img.h - 1; y++) {
    seed(y * img.w);
    seed(y * img.w + img.w - 1);
  }

  // 8-neighbour fill reaches JPEG/compression halos around diagonal edges.
  while (head < tail) {
    const p = queue[head++];
    const x = p % img.w;
    const y = (p / img.w) | 0;
    for (let dy = -1; dy <= 1; dy++) {
      const ny = y + dy;
      if (ny < 0 || ny >= img.h) continue;
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx;
        if (nx >= 0 && nx < img.w) seed(ny * img.w + nx);
      }
    }
  }

  const mask = new Uint8Array(size);
  // Also clear exact/near-exact key-colour pixels inside closed gaps (e.g. bed slats).
  const enclosedBg2 = Math.min(20, tol * 0.35) ** 2;
  for (let p = 0; p < size; p++) {
    const i = p * 4;
    const enclosedBg = dist2([img.data[i], img.data[i + 1], img.data[i + 2]], bg) <= enclosedBg2;
    if (img.data[i + 3] >= 128 && !background[p] && !enclosedBg) mask[p] = 1;
  }
  // ลบกลุ่มพิกเซลที่เล็กกว่า 0.02% ของภาพ
  const minArea = Math.max(4, Math.floor(img.w * img.h * 0.0002));
  const seen = new Uint8Array(mask.length);
  const stack: number[] = [];
  for (let p = 0; p < mask.length; p++) {
    if (!mask[p] || seen[p]) continue;
    const comp: number[] = [];
    stack.push(p);
    seen[p] = 1;
    while (stack.length) {
      const q = stack.pop()!;
      comp.push(q);
      const x = q % img.w;
      const y = (q / img.w) | 0;
      for (const [nx, ny] of [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ]) {
        if (nx < 0 || ny < 0 || nx >= img.w || ny >= img.h) continue;
        const r = ny * img.w + nx;
        if (mask[r] && !seen[r]) {
          seen[r] = 1;
          stack.push(r);
        }
      }
    }
    if (comp.length < minArea) for (const q of comp) mask[q] = 0;
  }
  return mask;
}

/**
 * เงาโปร่งแสง/แสงไฟที่ Gemini วาดทับพื้นหลัง ได้สีพื้นหลังเข้ม ๆ หรืออมส้ม (เงาบานเย็นใต้พุ่มไม้) → ตัดออก เกมวาดเงาเอง
 * ลามจากพื้นหลังเข้าไปเท่านั้น ของสีใกล้เคียงที่มีเส้นขอบล้อมจึงไม่โดน
 */
function cutSpill(img: Rgba, mask: Uint8Array, bg: Rgb) {
  const on = [0, 1, 2].filter((k) => bg[k]! > 170), off = [0, 1, 2].filter((k) => bg[k]! < 85);
  if (!on.length || !off.length) return; // พื้นหลังไม่ใช่สีจัด แยกเงาไม่ได้
  const tinted = (p: number) => Math.min(...on.map((k) => img.data[p * 4 + k]!)) - Math.max(...off.map((k) => img.data[p * 4 + k]!)) >= 64;
  const stack: number[] = [];
  for (let p = 0; p < mask.length; p++) if (!mask[p]) stack.push(p);
  while (stack.length) {
    const p = stack.pop()!, x = p % img.w;
    for (const q of [x > 0 ? p - 1 : -1, x < img.w - 1 ? p + 1 : -1, p - img.w, p + img.w])
      if (q >= 0 && q < mask.length && mask[q] && tinted(q)) { mask[q] = 0; stack.push(q); }
  }
}

/** หาช่วงที่มีวัตถุตามแกนเดียว แล้วรวมช่วงที่ห่างกันน้อยสุดจนเหลือ n ช่วง */
function splitRuns(occupied: boolean[], n: number): [number, number][] | null {
  const runs: [number, number][] = [];
  let start = -1;
  occupied.forEach((on, i) => {
    if (on && start < 0) start = i;
    if (!on && start >= 0) {
      runs.push([start, i - 1]);
      start = -1;
    }
  });
  if (start >= 0) runs.push([start, occupied.length - 1]);
  if (runs.length < n) return null;
  while (runs.length > n) {
    let best = 0;
    for (let i = 1; i < runs.length - 1; i++) {
      if (runs[i + 1][0] - runs[i][1] < runs[best + 1][0] - runs[best][1]) best = i;
    }
    runs.splice(best, 2, [runs[best][0], runs[best + 1][1]]);
  }
  return runs;
}

type Box = { x0: number; y0: number; x1: number; y1: number };

function findFrames(mask: Uint8Array, w: number, h: number, frames: number, rows: number, warnings: string[] = []): Box[] {
  const rowOcc = Array.from({ length: h }, (_, y) => {
    for (let x = 0; x < w; x++) if (mask[y * w + x]) return true;
    return false;
  });
  const rowRuns = splitRuns(rowOcc, rows);
  if (!rowRuns) throw new Error(`หาแถวได้ไม่ครบ ${rows} แถว — ลองเช็ก --rows หรือพื้นหลังภาพ`);
  const perRow = Math.ceil(frames / rows);
  const boxes: Box[] = [];
  for (const [ry0, ry1] of rowRuns) {
    const colOcc = Array.from({ length: w }, (_, x) => {
      for (let y = ry0; y <= ry1; y++) if (mask[y * w + x]) return true;
      return false;
    });
    const need = Math.min(perRow, frames - boxes.length);
    // วัตถุติดกันจนแยกไม่ได้ → แบ่งความกว้างแถวเท่า ๆ กันแทน (Gemini มักวางเป็นช่องเท่ากัน)
    const natural = colOcc.filter((on, i) => on && !colOcc[i - 1]).length;
    if (natural >= 2 && natural < need)
      // บทเรียน 2026-12-11: ผักเก็บซ้ำได้มา 5 ระยะแต่ต้องการ 6 → ตัดเท่า ๆ กันผ่าครึ่งต้น
      warnings.push(`ภาพมีวัตถุแยกกัน ${natural} ชิ้น แต่ต้องการ ${need} — Gemini น่าจะวาดไม่ครบระยะ (ตัดเท่า ๆ กันจะผ่าครึ่งต้น) ให้เจนใหม่หรือใช้ --frames ${natural}`);
    const colRuns =
      splitRuns(colOcc, need) ??
      Array.from({ length: need }, (_, i): [number, number] => [
        Math.floor((i * w) / need),
        Math.floor(((i + 1) * w) / need) - 1,
      ]);
    for (const [x0, x1] of colRuns) {
      let y0 = ry1;
      let y1 = ry0;
      for (let y = ry0; y <= ry1; y++) {
        for (let x = x0; x <= x1; x++) {
          if (mask[y * w + x]) {
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
          }
        }
      }
      boxes.push({ x0, y0, x1, y1 });
    }
  }
  return boxes;
}

/** หดขอบ mask เข้าไป r px — ใช้เก็บสีจากเนื้อใน ไม่เอาขอบที่ผสมกับพื้นหลัง (กันขอบสีพื้นหลังติดมา) */
function erode(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  let cur = mask;
  for (let k = 0; k < r; k++) {
    const next = new Uint8Array(cur.length);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        if (cur[p] && cur[p - 1] && cur[p + 1] && cur[p - w] && cur[p + w]) next[p] = 1;
      }
    }
    cur = next;
  }
  return cur;
}

/** ย่อกล่องหนึ่งลงเป็น tw×th: ช่องที่วัตถุคลุมไม่ถึงครึ่ง = โปร่งใส ไม่มีครึ่งโปร่ง */
function downsample(img: Rgba, mask: Uint8Array, core: Uint8Array, bg: Rgb, b: Box, tw: number, th: number): Rgba {
  const out: Rgba = { w: tw, h: th, data: new Uint8Array(tw * th * 4) };
  const guessed: number[] = []; // ช่องที่ไม่มีเนื้อใน → ยืมสีเพื่อนบ้านทีหลัง
  const bw = b.x1 - b.x0 + 1;
  const bh = b.y1 - b.y0 + 1;
  for (let ty = 0; ty < th; ty++) {
    for (let tx = 0; tx < tw; tx++) {
      const sx0 = b.x0 + Math.floor((tx * bw) / tw);
      const sx1 = b.x0 + Math.max(Math.floor(((tx + 1) * bw) / tw), Math.floor((tx * bw) / tw) + 1);
      const sy0 = b.y0 + Math.floor((ty * bh) / th);
      const sy1 = b.y0 + Math.max(Math.floor(((ty + 1) * bh) / th), Math.floor((ty * bh) / th) + 1);
      let n = 0;
      let fg = 0;
      let nc = 0;
      let nearestCore = -1;
      let nearestCoreD = Infinity;
      let far = -1;
      let farD = -1;
      const cx = (sx0 + sx1 - 1) / 2;
      const cy = (sy0 + sy1 - 1) / 2;
      for (let y = sy0; y < sy1; y++) {
        for (let x = sx0; x < sx1; x++) {
          n++;
          const p = y * img.w + x;
          if (!mask[p]) continue;
          fg++;
          const i = p * 4;
          const d = dist2([img.data[i], img.data[i + 1], img.data[i + 2]], bg);
          if (d > farD) {
            farD = d;
            far = i;
          }
          if (!core[p]) continue;
          nc++;
          const cd = (x - cx) ** 2 + (y - cy) ** 2;
          if (cd < nearestCoreD) {
            nearestCoreD = cd;
            nearestCore = i;
          }
        }
      }
      if (fg * 2 < n) continue;
      const o = idx(out, tx, ty);
      // เลือกสีจากพิกเซลต้นทางที่สะอาดเพียงจุดเดียว ไม่เฉลี่ยสีซึ่งทำให้ขอบนุ่ม
      const sample = nc ? nearestCore : far;
      const c = [img.data[sample], img.data[sample + 1], img.data[sample + 2]];
      out.data[o] = c[0];
      out.data[o + 1] = c[1];
      out.data[o + 2] = c[2];
      out.data[o + 3] = 255;
      if (!nc) guessed.push(ty * tw + tx);
    }
  }
  // ช่องปลายแหลม/ขอบบาง ยืมสีจากเพื่อนบ้านที่มีเนื้อใน (กันสีพื้นหลังผสมติดขอบ)
  const isGuess = new Set(guessed);
  for (let pass = 0; pass < 3 && isGuess.size; pass++) {
    for (const q of [...isGuess]) {
      const x = q % tw;
      const y = (q / tw) | 0;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (nx < 0 || ny < 0 || nx >= tw || ny >= th) continue;
        const r = ny * tw + nx;
        if (isGuess.has(r) || out.data[r * 4 + 3] !== 255) continue;
        out.data.copyWithin(q * 4, r * 4, r * 4 + 3);
        isGuess.delete(q);
        break;
      }
    }
  }
  return out;
}

/** k-means แบบกำหนดผลได้ (ไม่สุ่ม): เริ่มจากสีที่ห่างกันที่สุด */
function kmeans(pixels: Rgb[], k: number): Rgb[] {
  const uniq = [...new Map(pixels.map((p) => [p.join(","), p])).values()];
  if (uniq.length <= k) return uniq;
  const centers: Rgb[] = [uniq[0]];
  const near = uniq.map((p) => dist2(p, centers[0]));
  while (centers.length < k) {
    let far = 0;
    for (let i = 1; i < uniq.length; i++) if (near[i] > near[far]) far = i;
    centers.push(uniq[far]);
    uniq.forEach((p, i) => (near[i] = Math.min(near[i], dist2(p, uniq[far]))));
  }
  for (let iter = 0; iter < 20; iter++) {
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (const p of pixels) {
      const c = nearest(p, centers);
      sums[c][0] += p[0];
      sums[c][1] += p[1];
      sums[c][2] += p[2];
      sums[c][3]++;
    }
    sums.forEach((s, i) => {
      if (s[3]) centers[i] = [Math.round(s[0] / s[3]), Math.round(s[1] / s[3]), Math.round(s[2] / s[3])];
    });
  }
  return centers;
}

/** สีที่เป็น "สีวัตถุผสมพื้นหลัง" (ขอบเบลอของ Gemini) → คืน palette ที่สีนั้นถูกแทนด้วยสีวัตถุ (ตำแหน่งเดิม) */
function despill(pal: Rgb[], bg: Rgb): Rgb[] {
  const mixOf = pal.map((c) => {
    let best = -1;
    let bestErr = 12 * 12; // ต้องอยู่บนเส้นผสมจริง ๆ (เดิม 24 → น้ำตาลซองเมล็ดโดนนับเป็นเขียว+บานเย็น)
    pal.forEach((f, j) => {
      if (f === c) return;
      const fb = [f[0] - bg[0], f[1] - bg[1], f[2] - bg[2]];
      const cb = [c[0] - bg[0], c[1] - bg[1], c[2] - bg[2]];
      const len = fb[0] ** 2 + fb[1] ** 2 + fb[2] ** 2;
      if (!len) return;
      const t = (cb[0] * fb[0] + cb[1] * fb[1] + cb[2] * fb[2]) / len;
      if (t < 0.15 || t > 0.75) return; // ขอบเบลอจริงมีพื้นหลังปน ≥ 25%
      const err = (cb[0] - t * fb[0]) ** 2 + (cb[1] - t * fb[1]) ** 2 + (cb[2] - t * fb[2]) ** 2;
      if (err < bestErr) {
        bestErr = err;
        best = j;
      }
    });
    return best;
  });
  // สีผสม → สีวัตถุต้นทาง (ไล่ต่อถ้าสีต้นทางก็เป็นสีผสมอีกที)
  return pal.map((_, i) => {
    let j = i;
    for (let k = 0; k < pal.length && mixOf[j] >= 0; k++) j = mixOf[j];
    return pal[j];
  });
}

function nearest(p: Rgb, pal: Rgb[]): number {
  let best = 0;
  for (let i = 1; i < pal.length; i++) if (dist2(p, pal[i]) < dist2(p, pal[best])) best = i;
  return best;
}

/** ลบพิกเซลเดี่ยวที่ไม่มีเพื่อนบ้านทึบ 4 ทิศ (เศษหลุดจากการย่อ) */
function dropOrphans(img: Rgba) {
  const solid = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < img.w && y < img.h && img.data[idx(img, x, y) + 3] === 255;
  const kill: number[] = [];
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      if (solid(x, y) && !solid(x + 1, y) && !solid(x - 1, y) && !solid(x, y + 1) && !solid(x, y - 1)) {
        kill.push(idx(img, x, y));
      }
    }
  }
  for (const i of kill) img.data[i + 3] = 0;
}

export function pixelize(img: Rgba, opt: PixelizeOptions): PixelizeResult {
  const cellW = opt.cellW ?? 32;
  const cellH = opt.cellH ?? 32;
  const rows = opt.rows ?? 1;
  const warnings: string[] = [];

  const bg = detectBackground(img);
  const mask = foregroundMask(img, bg, opt.bgTolerance ?? 64);
  if (opt.dropShadow) cutSpill(img, mask, bg);
  const boxes = findFrames(mask, img.w, img.h, opt.frames, rows, warnings);

  // เว้นขอบซ้าย-ขวาช่องละ 1px กันปลายใบล้นช่อง (บรีฟข้อ 5) · วางชิดล่าง (ดิน) กึ่งกลางแนวนอน
  const innerW = cellW - 2;
  const innerH = cellH;
  const maxW = Math.max(...boxes.map((b) => b.x1 - b.x0 + 1));
  const maxH = Math.max(...boxes.map((b) => b.y1 - b.y0 + 1));
  const sharedScale = Math.min(innerW / maxW, innerH / maxH);
  // หดเข้าไปราวครึ่งพิกเซลปลายทาง (อย่างน้อย 2 px) ให้พ้นขอบเบลอของ Gemini
  const core = erode(mask, img.w, img.h, Math.max(2, Math.ceil(0.5 / sharedScale)));

  const sheet: Rgba = { w: cellW * opt.frames, h: cellH, data: new Uint8Array(cellW * opt.frames * cellH * 4) };
  const cells: Rgba[] = boxes.map((b) => {
    const bw = b.x1 - b.x0 + 1;
    const bh = b.y1 - b.y0 + 1;
    const s = opt.fit === "each" ? Math.min(innerW / bw, innerH / bh) : sharedScale;
    const tw = Math.max(1, Math.min(innerW, Math.round(bw * s)));
    const th = Math.max(1, Math.min(innerH, Math.round(bh * s)));
    const cell = downsample(img, mask, core, bg, b, tw, th);
    dropOrphans(cell);
    return cell;
  });

  // ลดสีพร้อมกันทุกเฟรม → ใช้ palette เดียวกันทั้งแผ่น
  const opaque: Rgb[] = [];
  for (const c of cells) {
    for (let i = 0; i < c.data.length; i += 4) {
      if (c.data[i + 3] === 255) opaque.push([c.data[i], c.data[i + 1], c.data[i + 2]]);
    }
  }
  const raw = opt.palette ?? kmeans(opaque, opt.colors ?? 24);
  const mapped = opt.palette ? raw : despill(raw, bg);
  const palette = [...new Map(mapped.map((c) => [c.join(","), c])).values()];

  cells.forEach((c, f) => {
    if (!c.data.some((v, i) => i % 4 === 3 && v === 255)) warnings.push(`เฟรม ${f + 1} ว่าง — วัตถุเล็กเกินไปที่ขนาดนี้`);
    const ox = f * cellW + Math.floor((cellW - c.w) / 2);
    const oy = cellH - c.h;
    for (let y = 0; y < c.h; y++) {
      for (let x = 0; x < c.w; x++) {
        const i = idx(c, x, y);
        if (c.data[i + 3] !== 255) continue;
        const col = mapped[nearest([c.data[i], c.data[i + 1], c.data[i + 2]], raw)];
        const o = idx(sheet, ox + x, oy + y);
        sheet.data[o] = col[0];
        sheet.data[o + 1] = col[1];
        sheet.data[o + 2] = col[2];
        sheet.data[o + 3] = 255;
      }
    }
  });

  if (boxes.length !== opt.frames) warnings.push(`เจอ ${boxes.length} ชิ้น แต่ต้องการ ${opt.frames}`);
  return { sheet, palette, framesFound: boxes.length, warnings };
}

/** ขยายแบบ nearest-neighbor + เส้นแบ่งช่อง ไว้ดูตัวอย่าง (ไม่ใช่ไฟล์เกม) */
export function preview(sheet: Rgba, scale: number, cellW: number, checker: Rgb[] = [[230, 230, 230], [200, 200, 200]]): Rgba {
  const out: Rgba = { w: sheet.w * scale, h: sheet.h * scale, data: new Uint8Array(sheet.w * scale * sheet.h * scale * 4) };
  for (let y = 0; y < out.h; y++) {
    for (let x = 0; x < out.w; x++) {
      const sx = (x / scale) | 0;
      const sy = (y / scale) | 0;
      const s = idx(sheet, sx, sy);
      const o = idx(out, x, y);
      const grid = x % (cellW * scale) === 0 && x > 0;
      const c: Rgb = grid
        ? [255, 0, 128]
        : sheet.data[s + 3] === 255
          ? [sheet.data[s], sheet.data[s + 1], sheet.data[s + 2]]
          : checker[(sx + sy) % 2];
      out.data[o] = c[0];
      out.data[o + 1] = c[1];
      out.data[o + 2] = c[2];
      out.data[o + 3] = 255;
    }
  }
  return out;
}

export function parsePalette(text: string): Rgb[] {
  const cols = text.match(/#?[0-9a-fA-F]{6}\b/g) ?? [];
  return cols.map((h) => {
    const s = h.replace("#", "");
    return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
  });
}
