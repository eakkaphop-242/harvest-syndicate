// งานภาพแบบกลุ่ม (art/sets.json) — 1 issue ต่อกลุ่ม, 1 รูป Gemini ต่อชิ้น, ในรูปมีหลายแบบ (+ 4 ฤดูเป็นแถว)
// ใช้ระบบเดียวกับผัก: น้องแนบรูปในคอมเมนต์ issue พิมพ์ชื่อชิ้นไว้เหนือรูป → pnpm art:sweep → ไฟล์เกม
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { parsePalette, pixelize, preview } from "./pixelize.js";
import { addNightSnow } from "./night-snow.js";
import { readImage, writePng } from "./image-io.js";
import { INBOX, PALETTE_FILE } from "./crops.js";

export const SETS_FILE = "art/sets.json";
export const SEASONS_TH = ["ใบไม้ผลิ", "ร้อน", "ใบไม้ร่วง", "หนาว"] as const;

export type Sheet = {
  slug: string;
  th: string;
  aliases?: string[];
  cell: string;
  variants: string[];
  what: string;
  seasons?: boolean;
  seasonRows?: string; // สีของแต่ละฤดูเฉพาะชิ้น เช่น สนไม่ผลัดใบ
  nightSnow?: boolean; // ต่อช่องที่ 4 = กลางคืน + หิมะ (lib/night-snow.ts)
  grow?: boolean; // แต่ละแบบเป็นคนละขนาด (ต้นกล้า → ต้นเล็ก)
  bg?: "magenta" | "cyan";
};
export type ArtSet = { slug: string; th: string; issue: number; dir: string; sheets: Sheet[] };

export function loadSets(file = SETS_FILE): ArtSet[] {
  if (!existsSync(file)) return [];
  return (JSON.parse(readFileSync(file, "utf8")) as { sets: ArtSet[] }).sets;
}

export function findSet(key: string, sets = loadSets()): ArtSet | undefined {
  const k = key.replace(/^#/, "").trim().toLowerCase();
  return sets.find((s) => s.slug === k || s.th === key.trim() || (s.issue > 0 && String(s.issue) === k));
}

export function setList(sets = loadSets()): string {
  return sets.map((s) => `  ${s.slug.padEnd(16)} ${s.th} (#${s.issue || "ยังไม่เปิด"}) · ${s.sheets.map((x) => x.th).join(", ")}`).join("\n");
}

export const rowsOf = (sh: Sheet) => (sh.seasons ? 4 : 1);
export const framesOf = (sh: Sheet) => sh.variants.length * rowsOf(sh);
export const cellOf = (sh: Sheet) => sh.cell.split("x").map(Number) as [number, number];
export const sheetOut = (set: ArtSet, sh: Sheet) => join("public/game/sprites", set.dir, `${sh.slug}.png`);
export const sheetInbox = (set: ArtSet, sh: Sheet) => `${set.slug}--${sh.slug}`;

/** ตรวจ sets.json — คืนรายการปัญหา (ว่าง = ใช้ได้) */
export function validateSets(sets: ArtSet[]): string[] {
  const bad: string[] = [];
  const seen = new Set<string>();
  for (const s of sets) {
    if (seen.has(s.slug)) bad.push(`กลุ่มซ้ำ ${s.slug}`);
    seen.add(s.slug);
    if (!/^[a-z0-9-]+$/.test(s.dir)) bad.push(`${s.slug}: dir ต้องเป็น a-z0-9-`);
    const sheetSeen = new Set<string>();
    for (const sh of s.sheets) {
      if (sheetSeen.has(sh.slug) || sheetSeen.has(sh.th)) bad.push(`${s.slug}: ชิ้นซ้ำ ${sh.slug}`);
      sheetSeen.add(sh.slug).add(sh.th);
      const [w, h] = cellOf(sh);
      if (!(w > 0 && h > 0 && w % 32 === 0 && h % 32 === 0)) bad.push(`${s.slug}/${sh.slug}: cell ${sh.cell} ต้องเป็นทวีคูณ 32`);
      if (sh.variants.length < 1 || sh.variants.length > 6) bad.push(`${s.slug}/${sh.slug}: variants 1–6 แบบ`);
    }
    // ชื่อชิ้นห้ามเป็นส่วนหนึ่งของชื่ออื่น ไม่งั้นป้ายในคอมเมนต์จับผิดชิ้น (เช่น "หิน" กับ "หินเล็ก")
    for (const a of s.sheets)
      for (const b of s.sheets) {
        if (a === b) continue;
        const aNames = [a.th, ...(a.aliases ?? [])];
        const bNames = [b.th, ...(b.aliases ?? [])];
        for (const aName of aNames)
          for (const bName of bNames)
            if (bName.includes(aName)) bad.push(`${s.slug}: ชื่อ "${aName}" อยู่ในชื่อ "${bName}" — ป้ายจะจับผิด`);
      }
  }
  return bad;
}

// สไตล์เดียวกับ prompt ผัก (docs/proposals/issue-49 บรีฟ) — มุม 3/4 เดียวกันทั้งเกม
const BG = { magenta: "pure magenta (#FF00FF)", cyan: "pure cyan (#00FFFF)" };
const SEASONS = "spring (fresh light green), summer (deep lush green), autumn (orange, gold and red-brown), winter (dull dry brown-grey with a little snow on top)";
const seasonRows = (rows = SEASONS) =>
  `Arrange the sheet in FOUR rows, one row per season, top to bottom: ${rows}. Every row has the same variations in the same order and position, so each column is the same object through the seasons.`;

/** prompt ของชิ้นหนึ่ง พร้อมวางใน Gemini */
export function sheetPrompt(sh: Sheet): string {
  const [w, h] = cellOf(sh);
  const n = sh.variants.length;
  return [
    `Pixel art game asset reference, each item fits a ${w}x${h} pixel cell, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, colored outlines, darker shade of each object, flat solid ${BG[sh.bg ?? "magenta"]} background, no text, no watermark, front-lit, readable silhouette.`,
    "Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.",
    `Subject: ${sh.what}. Object only, no floor tile, no background wall or scenery, no ground patch under it (at most a tiny contact shadow).`,
    n === 1 && !sh.seasons
      ? `Draw exactly ONE object, large and centered: ${sh.variants[0]}. No second object, no alternate versions.`
      : `Draw ${n} small variations of this same object side by side in one row, left to right: ${sh.variants.map((v, i) => `(${i + 1}) ${v}`).join(", ")}. ${sh.grow ? "Sizes differ as described; same" : "Same size, same"} camera angle, same pixel scale; only the listed details change.`,
    ...(sh.seasons ? [seasonRows(sh.seasonRows)] : []),
    n === 1 && !sh.seasons
      ? "Every part of the object touches the rest (one connected silhouette, no floating bits), with clear empty background all around, nothing touching the image edge."
      : "Each item is drawn separately with clear empty background space around it, nothing overlapping, nothing touching the image edge.",
    "If a reference image is attached: match its camera angle, pixel size, outline style, shading and lighting exactly, but draw the object described above (do not copy the reference subject).",
  ].join("\n");
}

/** ป้ายสำหรับแยกรูปในคอมเมนต์: ชื่อไทย หรือ slug ของชิ้น */
export function sheetLabels(set: ArtSet): { key: string; re: RegExp }[] {
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return set.sheets.map((sh) => ({
    key: sh.slug,
    re: new RegExp(`${[sh.th, ...(sh.aliases ?? [])].map(esc).join("|")}|\\b${esc(sh.slug)}\\b`, "i"),
  }));
}

export type SheetResult = { ok: boolean; out: string; preview: string; lines: string[] };

/** แปลง art/inbox/<file> → public/game/sprites/<dir>/<slug>.png + preview */
export async function convertSheet(set: ArtSet, sh: Sheet, file: string): Promise<SheetResult> {
  const palette = existsSync(PALETTE_FILE) ? parsePalette(readFileSync(PALETTE_FILE, "utf8")) : undefined;
  const [cw, ch] = cellOf(sh);
  const rows = rowsOf(sh);
  const frames = framesOf(sh);
  const out = sheetOut(set, sh);
  const prev = join(INBOX, `${sheetInbox(set, sh)}-preview.png`);
  try {
    const r = pixelize(await readImage(join(INBOX, file)), { frames, rows, cellW: cw, cellH: ch, palette, fit: "shared", dropShadow: true });
    if (sh.nightSnow) {
      const n = addNightSnow(r.sheet, cw);
      r.sheet = n.sheet;
      if (n.match < 0.6) r.warnings.push(`ภาพหิมะกับภาพปกติไม่ตรงกัน (${Math.round(n.match * 100)}%) — ดูช่องที่ 4 (กลางคืน + หิมะ) ว่าไฟเหลื่อมหน้าต่างไหม`);
    }
    await writePng(out, r.sheet);
    await writePng(prev, preview(r.sheet, cw >= 64 ? 4 : 8, cw));
    const kb = (statSync(out).size / 1024).toFixed(1);
    const shape = rows > 1 ? `${sh.variants.length} แบบ × ${rows} ฤดู` : `${sh.variants.length} แบบ${sh.nightSnow ? " + กลางคืนมีหิมะ" : ""}`;
    return {
      ok: true,
      out,
      preview: prev,
      lines: [
        `✅ ${sh.th}: ${out} (${r.sheet.w}×${r.sheet.h}, ${shape}, ${r.palette.length} สี, ${kb} KB)`,
        `   👀 ดูภาพขยาย: ${prev}`,
        ...r.warnings.map((w) => `   ⚠️  ${w}`),
      ],
    };
  } catch (e) {
    return { ok: false, out, preview: prev, lines: [`❌ ${sh.th} (${file}): ${(e as Error).message}`] };
  }
}
