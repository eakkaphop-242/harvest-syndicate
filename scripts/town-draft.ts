/**
 * pnpm town:draft — ร่างแมพเมืองจริง 3 ย่าน ตามผังแบบ A (มติ 2026-12-14 · docs/proposals/town-layout.md)
 *   → public/game/maps/town-{civic,plaza,docks}.tmj + town.world + ห้องข้างใน interior-*.tmj (ห้องเปล่า)
 *   → art/inbox/town-draft*.png (ภาพทั้งเมือง มีป้ายชื่ออาคาร · กลางวัน/กลางคืน/หนาว)
 * เป็น "ร่าง" (devOnly = true) รันซ้ำได้ ทับของเดิม — พอผังผ่านแล้วแก้ต่อใน Tiled และเลิกใช้สคริปต์นี้
 * อาคารอ่านจาก buildings.json · มีภาพจริงใน sprites/buildings ใช้ภาพจริง ไม่มี = กล่องแทน
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import type { BuildingsFile } from "../src/shared/town.js";
import { readImage, writePng } from "./lib/image-io.js";
import { EVENING, NIGHT, lit } from "./lib/light.js";
import { PARAPET, T, blank, blit, buildTileset, parseGround, resolveCell, type Terrain, type TileInfo } from "./lib/tiles.js";
import type { Rgba } from "./lib/pixelize.js";

const MAPS = "public/game/maps", INBOX = "art/inbox";
const json = JSON.parse(readFileSync("art/ground.json", "utf8"));
const tiles = buildTileset(parseGround(json));
const winter = buildTileset(parseGround(json, "winter"));
const idOf = new Map(tiles.map((t, i) => [t.name, i]));
const id = (n: string) => { const i = idOf.get(n); if (i === undefined) throw new Error(`ไม่มีช่อง ${n}`); return i; };
const data = JSON.parse(readFileSync(`${MAPS}/buildings.json`, "utf8")) as BuildingsFile;

// ---------- ตัวช่วยวาดชิ้นแมพ ----------
const W = 48;
/** คลอง: น้ำเต็มช่อง 31–33 · ขอบหินครึ่งช่อง 30 และ 34 — ตำแหน่งเดียวกันทุกชิ้น */
const CX0 = 31, CX1 = 34;
const OPEN = [2, 6, 10, 14, 18, 22, 26, 35, 39, 43]; // คอลัมน์ช่องต่อเหนือ-ใต้ (กว้าง 4) — เว้นคลองและขอบเมือง
type Rect = { x: number; y: number; w: number; h: number };
type Zone = { type: string; name: string; x: number; y: number; w: number; h: number; props?: Record<string, string | number> };
const LAYERS = ["Ground", "Water", "Walls", "Bridge", "Above"] as const;

class Piece {
  layers = Object.fromEntries(LAYERS.map((l) => [l, [] as number[]])) as Record<(typeof LAYERS)[number], number[]>;
  solid: Rect[] = [];
  solid1: Rect[] | null = null;
  zones: Zone[] = [];
  lamps: { x: number; y: number }[] = [];
  labels: { text: string; x: number; y: number }[] = [];
  constructor(readonly name: string, readonly h: number, terrain: (i: number, j: number) => Terrain, canal: (i: number, j: number) => boolean) {
    for (const l of LAYERS) this.layers[l] = Array(W * h).fill(-1);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < W; x++) {
        const n = (((x * 73856093) ^ (y * 19349663)) >>> 0) % 1000;
        this.layers.Ground[y * W + x] = resolveCell(tiles, [terrain(x, y), terrain(x + 1, y), terrain(x + 1, y + 1), terrain(x, y + 1)], n);
        const c = [canal(x, y), canal(x + 1, y), canal(x + 1, y + 1), canal(x, y + 1)].map((v) => (v ? 0 : 1)).join("");
        if (c !== "1111") this.layers.Water[y * W + x] = id(`canal-${c}`);
      }
  }
  put(layer: (typeof LAYERS)[number], x: number, y: number, name: string) { this.layers[layer][y * W + x] = id(name); }
  /** หน่วยเป็นช่อง (ทศนิยมได้) */
  block(x: number, y: number, w: number, h: number) { this.solid.push({ x, y, w, h }); }
  lot(name: string, x: number, y: number, w: number, h: number) { this.zones.push({ type: "lot", name, x, y, w, h }); }
  edges(side: "N" | "S") { OPEN.forEach((x, i) => this.zones.push({ type: "edge", name: `${side}${i + 1}`, x, y: side === "N" ? 0 : this.h - 1, w: 4, h: 1 })); }
  lamp(x: number, y: number) { this.put("Above", x, y - 1, "lamp-top"); this.put("Walls", x, y, "lamp-base"); this.block(x + 0.35, y + 0.4, 0.35, 0.4); this.lamps.push({ x: x + 0.5, y: y - 0.5 }); }
  label(text: string, x: number, y: number) { this.labels.push({ text, x, y }); }
  /** สะพานเรียบข้ามคลอง (ระดับถนน) แถว y, y+1 */
  flatBridge(y: number) {
    for (let x = CX0 - 1; x <= CX1; x++) {
      this.put("Bridge", x, y, "bridge-deck-n"); this.put("Bridge", x, y + 1, "bridge-deck-s");
      this.put("Bridge", x, y + 2, x === CX0 - 1 || x === CX1 ? "bridge-pier" : `bridge-arch-${["l", "m", "r"][x - CX0]}`);
    }
    this.block(CX0 - 1, y, 5, PARAPET.n / T); this.block(CX0 - 1, y + 2 - PARAPET.s / T, 5, PARAPET.s / T);
  }
}
/** น้ำในคลองทึบ ยกเว้นแถวที่มีสะพานเรียบ [y0, y1) */
const canalSolid = (p: Piece, y0: number, y1: number) => p.block(CX0 - 0.5, y0, CX1 - CX0 + 1, y1 - y0);

// ---------- 1. ลานราชการ ----------
const CH = 18;
const civic = new Piece("town-civic", CH,
  (i, j) => (j >= 11 && j <= 15 && i >= 4 && i <= 47) || (i >= 10 && i <= 14 && j >= 12) || (i >= 4 && i <= 6 && j >= 0 && j <= 12) || (i >= 29 && i <= 36 && j >= 4 && j <= 15) ? "path" : "grass",
  (i) => i >= CX0 && i <= CX1);
civic.lot("hall", 7, 7, 10, 4);
civic.lot("clinic", 19, 7, 9, 4);
civic.lot("museum", 37, 6, 10, 5);
civic.flatBridge(12);
canalSolid(civic, 0, 12); canalSolid(civic, 14, CH);
civic.edges("S");
civic.zones.push({ type: "edge", name: "N1", x: 3, y: 0, w: 4, h: 1 });
for (const x of [8, 16, 28, 36, 44]) civic.lamp(x, 15);
civic.label("→ ชายป่า / ป่าลึก", 5, 1);

// ---------- 2. จัตุรัส ----------
const PH = 34, WALL = 2;
const plaza = new Piece("town-plaza", PH,
  (i, j) => {
    if (j <= WALL + 1) return i >= 10 && i <= 14 ? "path" : "grass";
    if (i >= 2 && i <= 29 && j >= 11 && j <= 20) return "path"; // ลานจัตุรัส
    if (i >= 8 && i <= 16 && j >= 4 && j <= 12) return "path"; // หน้าบันไดใหญ่
    if (i >= 26 && i <= 37) return "path"; // ทางเลียบคลองสองฝั่ง
    if (j >= 12 && j <= 18) return "path"; // ถนนหลัก ตะวันตก–ตะวันออก
    if (i >= 2 && i <= 26 && j >= 25 && j <= 27) return "path"; // ถนนตลาด
    if (i >= 7 && i <= 9 && j >= 20) return "path";
    if (i >= 36 && i <= 46 && j >= 25 && j <= 27) return "path";
    return "grass";
  },
  (i, j) => i >= CX0 && i <= CX1 && (j <= WALL || j >= WALL + 3));
["top", "body", "base"].forEach((r, k) => {
  for (let x = 0; x < W; x++) {
    const y = WALL + k;
    if (x >= CX0 && x < CX1) plaza.put("Walls", x, y, `canalfall-${["top", "body", "foam"][k]}`);
    else if (x >= 10 && x <= 13) plaza.put("Walls", x, y, `stairs-${r}-${x === 10 ? "l" : x === 13 ? "r" : "m"}`);
    else plaza.put("Walls", x, y, `wall-${r}-m`);
  }
});
plaza.block(0, WALL + 0.3, 10.2, 2.4); plaza.block(13.8, WALL + 0.3, W - 13.8, 2.4);
canalSolid(plaza, 0, WALL + 0.3); canalSolid(plaza, WALL + 2.7, PH);
plaza.lot("seed", 1, 8, 7, 3);
plaza.lot("carpenter", 17, 8, 8, 3);
plaza.lot("smith", 1, 22, 8, 3);
plaza.lot("ranch", 11, 21, 8, 4);
plaza.lot("pet", 20, 22, 6, 3);
plaza.lot("food", 17, 15, 3, 2);
plaza.lot("tailor", 0, 29, 6, 3);
for (const [i, x] of [10, 13].entries()) plaza.lot(`stall-${i + 1}`, x, 29, 3, 2);
plaza.lot("auction", 17, 28, 9, 4);
plaza.lot("police", 38, 8, 8, 4);
plaza.lot("home-1", 38, 22, 6, 3);
plaza.lot("home-2", 37, 29, 5, 3);
plaza.lot("home-3", 43, 29, 5, 3);
plaza.edges("N"); plaza.edges("S");
plaza.zones.push({ type: "edge", name: "E1", x: W - 1, y: 14, w: 1, h: 4 }, { type: "edge", name: "W1", x: 0, y: 14, w: 1, h: 4 });
plaza.zones.push({ type: "spawn", name: "start", x: 12, y: 13, w: 0, h: 0 });
// สะพานหลักยกสูง แถว 14–15: ทางเลียบคลองลอดใต้ได้สองฝั่ง
const BY = 14, BX0 = 27, BX1 = 37;
for (let x = BX0; x <= BX1; x++) {
  plaza.put("Bridge", x, BY, "bridge-deck-n"); plaza.put("Bridge", x, BY + 1, "bridge-deck-s");
  const face: Record<number, string> = { 27: "pier", 28: "l", 29: "r", 30: "pier", 31: "l", 32: "m", 33: "r", 34: "pier", 35: "l", 36: "r", 37: "pier" };
  plaza.put("Bridge", x, BY + 2, face[x] === "pier" ? "bridge-pier" : `bridge-arch-${face[x]}`);
}
for (const c of [1, 2] as const)
  for (const [dy, part] of (["n", "s", "f"] as const).entries()) {
    plaza.put("Bridge", BX0 - 3 + c, BY + dy, `sidestairs-east-${c}-${part}`);
    plaza.put("Bridge", BX1 + 3 - c, BY + dy, `sidestairs-west-${c}-${part}`);
  }
for (const x of [BX0, BX1]) plaza.block(x, BY, 1, 2.8); // ตอม่อฝั่งบก
for (const x of [BX0 - 2, BX1 + 1]) { // ข้างบันได + ผนังสามเหลี่ยม
  plaza.block(x, BY, 2, PARAPET.n / T); plaza.block(x, BY + 2 - PARAPET.s / T, 2, PARAPET.s / T + 0.8);
}
plaza.solid1 = [
  { x: 0, y: 0, w: W, h: BY + PARAPET.n / T }, { x: 0, y: BY + 2 - PARAPET.s / T, w: W, h: PH - BY - 2 + PARAPET.s / T },
  { x: 0, y: BY, w: BX0 - 2, h: 2 }, { x: BX1 + 3, y: BY, w: W - BX1 - 3, h: 2 },
];
const lv = (name: string, x: number, level: number) => plaza.zones.push({ type: "level", name, x, y: BY, w: 1, h: 2, props: { level } });
lv("ตีนสะพานตะวันตก", BX0 - 2, 0); lv("หัวสะพานตะวันตก", BX0 - 1, 1); lv("หัวสะพานตะวันออก", BX1 + 1, 1); lv("ตีนสะพานตะวันออก", BX1 + 2, 0);
for (const [x, y] of [[9, 7], [14, 7], [5, 13], [22, 13], [5, 19], [22, 19], [29, 10], [35, 10], [29, 20], [35, 20], [29, 28], [35, 28], [43, 13], [9, 26], [19, 26]]) plaza.lamp(x!, y!);
plaza.label("จัตุรัสกลาง", 12, 16); plaza.label("→ ย่านฟาร์ม", 45, 16); plaza.label("← ทำเลทอง", 2.4, 16); plaza.label("ลอดใต้สะพานได้", 28.9, 18);

// ---------- 3. ท่าเรือ ----------
const DH = 18, QUAY = 8;
const docks = new Piece("town-docks", DH,
  (i, j) => (j >= 5 || (i >= 26 && i <= 37) || (i >= 7 && i <= 9) ? "path" : "grass"),
  (i, j) => (i >= CX0 && i <= CX1) || j >= QUAY);
docks.lot("bait", 12, 1, 7, 3);
docks.lot("black-market", 1, 1, 3, 3);
docks.edges("N");
canalSolid(docks, 0, QUAY - 0.5);
const jetties: [number, number][] = [[7, 14], [20, 16]]; // [คอลัมน์ซ้าย, แถวปลาย] กว้าง 3
for (const [x0, end] of jetties)
  for (let y = QUAY - 1; y <= end; y++) ["l", "m", "r"].forEach((c, k) => docks.put("Bridge", x0 + k, y, `jetty-${y === end ? "end" : "body"}-${c}`));
let wx = 0; // น้ำหน้าท่าทึบ เว้นสะพานไม้
for (const [x0, end] of jetties) {
  docks.block(wx, QUAY - 0.5, x0 + 0.1 - wx, DH - QUAY + 0.5);
  docks.block(x0, end + 0.7, 3, DH - end - 0.7);
  wx = x0 + 2.9;
}
docks.block(wx, QUAY - 0.5, W - wx, DH - QUAY + 0.5);
for (const x of [5, 12, 18, 25, 38, 44]) docks.lamp(x, 6);
docks.label("ท่าเรือ", 8.5, 10); docks.label("→ เรือไปหมู่บ้านท่าเรือ (หลัง MVP)", 21.5, 12.5);

// ---------- เขียนไฟล์ Tiled ----------
const props = (o: Record<string, string | number | boolean>) => Object.entries(o).map(([name, value]) => ({ name, type: typeof value === "string" ? "string" : typeof value === "boolean" ? "bool" : "int", value }));
function tmj(w: number, h: number, tileLayers: [string, number[]][], objLayers: [string, Zone[]][]) {
  let oid = 1, lid = 1;
  const layers = [
    ...tileLayers.map(([name, d]) => ({ id: lid++, name, type: "tilelayer", width: w, height: h, x: 0, y: 0, opacity: 1, visible: true, data: d.map((v) => v + 1) })),
    ...objLayers.map(([name, zs]) => ({
      id: lid++, name, type: "objectgroup", x: 0, y: 0, opacity: 1, visible: !name.startsWith("Collision"),
      objects: zs.map((z) => ({ id: oid++, name: z.name, type: z.type, x: z.x * T, y: z.y * T, width: z.w * T, height: z.h * T, rotation: 0, visible: true, ...(z.w || z.h ? {} : { point: true }), ...(z.props ? { properties: props(z.props) } : {}) })),
    })),
  ];
  return { type: "map", version: "1.10", tiledversion: "1.11.0", orientation: "orthogonal", renderorder: "right-down", width: w, height: h, tilewidth: T, tileheight: T, infinite: false, nextlayerid: lid, nextobjectid: oid, tilesets: [{ firstgid: 1, source: "../tiles/ground.tsj" }], properties: props({ devOnly: true, draft: true }), layers };
}
const save = (f: string, o: unknown) => writeFileSync(`${MAPS}/${f}`, JSON.stringify(o) + "\n");
const asZones = (r: Rect[]): Zone[] => r.map((x) => ({ type: "", name: "", ...x }));
const pieces = [civic, plaza, docks];
for (const p of pieces)
  save(`${p.name}.tmj`, tmj(W, p.h, LAYERS.map((l) => [l, p.layers[l]]), [
    ["Collision", asZones(p.solid)], ...(p.solid1 ? [["Collision@1", asZones(p.solid1)] as [string, Zone[]]] : []),
    ["LightSources", p.lamps.map((l) => ({ type: "lamp", name: "", x: l.x, y: l.y, w: 0, h: 0 }))], ["Zones", p.zones],
  ]));
const offY = new Map<string, number>(); let top = 0;
for (const p of pieces) { offY.set(p.name, top); top += p.h; }
const H = top;
save("town.world", { type: "world", onlyShowAdjacentMaps: false, maps: pieces.map((p) => ({ fileName: `${p.name}.tmj`, x: 0, y: offY.get(p.name)! * T })) });

// ห้องข้างในเปล่า ๆ ขนาดตามมติ (docs/core/14) — ให้เดินเข้าออกได้ก่อน
const ROOM: Record<string, [number, number]> = { "seed-shop": [12, 8], blacksmith: [10, 8], carpenter: [12, 8], "livestock-shop": [12, 8], "pet-fashion-shop": [10, 8], "town-hall": [16, 10], "police-station": [14, 9], "npc-home-mint": [10, 7] };
for (const [k, b] of Object.entries(data.buildings!)) {
  if (!b.room) continue;
  const size = ROOM[k]; if (!size) throw new Error(`ไม่มีขนาดห้องของ ${k}`);
  const [w, h] = size, mid = Math.floor(w / 2);
  save(`${b.room}.tmj`, tmj(w, h, [["Ground", Array(w * h).fill(id("dirt-0"))]], [
    ["Collision", asZones([{ x: 0, y: 0, w, h: 1 }])],
    ["Zones", [{ type: "spawn", name: "entry", x: mid + 0.5, y: h - 1.2, w: 0, h: 0 }, { type: "door", name: "ออก", x: mid, y: h - 0.4, w: 1, h: 0.4, props: { targetMap: "@outside", targetSpawn: "-" } }]],
  ]));
}

// ---------- ภาพทั้งเมือง ----------
const TH: Record<string, string> = { "seed-shop": "ร้านเมล็ด", blacksmith: "ช่างเหล็ก", carpenter: "ช่างไม้", "livestock-shop": "ร้านปศุสัตว์", "pet-fashion-shop": "สัตว์เลี้ยง & แฟชั่น", "town-hall": "ศาลากลาง + หอนาฬิกา", "police-station": "สถานีตำรวจ", "food-stall": "ข้าวแกงเมย์", "npc-home-mint": "บ้านมิ้นท์" };
const EMPTY: Record<string, string> = { clinic: "(คลินิก)", museum: "(พิพิธภัณฑ์)", tailor: "(ร้านตัดเสื้อ)", "stall-1": "(แผงเช่า)", "stall-2": "(แผงเช่า)", auction: "(จำนำ/ประมูล)", "home-2": "(บ้าน NPC)", "home-3": "(บ้าน NPC)", bait: "(ร้านอุปกรณ์น้ำ)", "black-market": "(ตลาดมืด)" };
const fill = (img: Rgba, x: number, y: number, w: number, h: number, c: number[]) => { for (let j = Math.max(0, y); j < Math.min(img.h, y + h); j++) for (let i = Math.max(0, x); i < Math.min(img.w, x + w); i++) img.data.set([...c, 255], (j * img.w + i) * 4); };
async function render(ts: TileInfo[], variant: 0 | 1 | 2) {
  const img = blank(W * T, H * T);
  const layer = (l: (typeof LAYERS)[number]) => { for (const p of pieces) p.layers[l].forEach((v, i) => { if (v >= 0) blit(img, ts[v]!.img, (i % W) * T, (Math.floor(i / W) + offY.get(p.name)!) * T); }); };
  for (const l of ["Ground", "Water", "Walls", "Bridge"] as const) layer(l);
  const labels: { text: string; x: number; y: number }[] = [];
  for (const p of pieces) {
    const oy = offY.get(p.name)!;
    for (const l of p.labels) labels.push({ ...l, y: l.y + oy });
    for (const z of p.zones.filter((q) => q.type === "lot").sort((a, b) => a.y + a.h - b.y - b.h)) {
      const k = data.lots?.[p.name]?.[z.name], b = k ? data.buildings![k]! : null;
      const bottom = (z.y + z.h + oy) * T;
      if (!b) { // ที่ว่าง: กรอบเส้นประ
        for (let i = 0; i < z.w * T; i += 12) { fill(img, z.x * T + i, (z.y + oy) * T, 7, 2, [250, 240, 210]); fill(img, z.x * T + i, bottom - 2, 7, 2, [250, 240, 210]); }
        for (let i = 0; i < z.h * T; i += 12) { fill(img, z.x * T, (z.y + oy) * T + i, 2, 7, [250, 240, 210]); fill(img, (z.x + z.w) * T - 2, (z.y + oy) * T + i, 2, 7, [250, 240, 210]); }
        labels.push({ text: EMPTY[z.name] ?? `(${z.name})`, x: z.x + z.w / 2, y: z.y + z.h / 2 + oy });
        continue;
      }
      const w = b.size[0] * T, d = b.size[1] * T, x = (z.x + Math.floor((z.w - b.size[0]) / 2)) * T;
      const file = `public/game/sprites/buildings/${b.sprite}.png`;
      if (existsSync(file)) { const s = await readImage(file); blit(img, s, x, bottom - s.h, variant * w, 0, w, s.h); }
      else {
        const roofH = k === "town-hall" ? d + 2 * T - 40 : d + 2 * T - 44;
        const roof = variant === 1 ? [232, 240, 248] : [158, 84, 66], y0 = bottom - d - 2 * T;
        if (k === "town-hall") { fill(img, x + w / 2 - 34, y0 - 4 * T, 68, 5 * T, [60, 48, 52]); fill(img, x + w / 2 - 32, y0 - 4 * T + 2, 64, 5 * T, [196, 176, 146]); fill(img, x + w / 2 - 20, y0 - 3 * T, 40, 40, [60, 48, 52]); fill(img, x + w / 2 - 17, y0 - 3 * T + 3, 34, 34, [244, 240, 222]); fill(img, x + w / 2 - 38, y0 - 4 * T - 20, 76, 24, roof); }
        fill(img, x, y0, w, bottom - y0, [60, 48, 52]); fill(img, x + 2, y0 + 2, w - 4, roofH - 2, roof);
        for (let j = y0 + 12; j < y0 + roofH - 4; j += 12) fill(img, x + 2, j, w - 4, 2, roof.map((v) => v - 26));
        fill(img, x + 6, y0 + roofH + 2, w - 12, bottom - y0 - roofH - 4, [206, 184, 150]);
        if (b.room) fill(img, x + Math.floor(b.size[0] / 2) * T + 6, bottom - 34, 20, 32, [84, 56, 38]);
        for (let i = 24; i < w - 24; i += 44) if (!b.room || Math.abs(i + 8 - (Math.floor(b.size[0] / 2) * T + 16)) > 24) fill(img, x + i, bottom - 32, 16, 14, variant === 2 ? [255, 216, 120] : [112, 150, 170]);
      }
      labels.push({ text: TH[k!] ?? k!, x: x / T + b.size[0] / 2, y: bottom / T - b.size[1] / 2 - 0.6 });
    }
  }
  layer("Above");
  return { img, labels };
}
const lamps = pieces.flatMap((p) => p.lamps.map((l) => [l.x * T, (l.y + offY.get(p.name)!) * T] as [number, number]));
async function out(file: string, img: Rgba, labels: { text: string; x: number; y: number }[]) {
  const esc = (s: string) => s.replace(/&/g, "&amp;");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${img.w}" height="${img.h}">${labels.map((l) => `<text x="${l.x * T}" y="${l.y * T}" font-family="Thonburi, Noto Sans Thai, sans-serif" font-size="21" font-weight="700" text-anchor="middle" fill="#fff" stroke="#1b1420" stroke-width="5" paint-order="stroke">${esc(l.text)}</text>`).join("")}</svg>`;
  await sharp(Buffer.from(img.data), { raw: { width: img.w, height: img.h, channels: 4 } }).composite(labels.length ? [{ input: Buffer.from(svg) }] : []).png().toFile(`${INBOX}/${file}`);
}
const day = await render(tiles, 0), night = await render(tiles, 2), snow = await render(winter, 1);
await out("town-draft.png", day.img, day.labels);
await out("town-draft-evening.png", lit(day.img, EVENING, 0.25, lamps), []);
await out("town-draft-night.png", lit(night.img, NIGHT, 0.85, lamps), []);
await out("town-draft-winter.png", snow.img, []);
console.log(`แมพ: ${pieces.map((p) => `${p.name} ${W}×${p.h}`).join(" · ")} · town.world`);
console.log(`ภาพ: ${INBOX}/town-draft.png (มีชื่ออาคาร) · -evening · -night · -winter`);
