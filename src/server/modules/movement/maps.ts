import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { OUTSIDE, parseTiledMap, type GameMap } from "../../../shared/tilemap.js";
import { connectWorld, placeAll, type BuildingsFile, type WorldFile } from "../../../shared/town.js";

/**
 * โหลดแมป .tmj ทั้งหมดจาก public/game/maps (ไฟล์เดียวกับที่ client โหลด) — id = ชื่อไฟล์
 * แล้วต่อชิ้นแมปตาม `*.world` และวางอาคารตาม `buildings.json` · ไฟล์ขึ้นต้น `dev-` โหลดเฉพาะเครื่อง dev
 */
export function loadMaps(dir = path.resolve("public/game/maps"), opts: { includeDev?: boolean } = {}): Map<string, GameMap> {
  const maps = new Map<string, GameMap>();
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".tmj")).sort()) {
    const source = JSON.parse(readFileSync(path.join(dir, f), "utf8")) as {
      tilesets?: Array<{ firstgid: number; source?: string; tiles?: Array<{ id: number; properties?: Array<{ name: string; value: unknown }> }> }>;
      [key: string]: unknown;
    };
    const boatableGids = new Set<number>();
    for (const ref of source.tilesets ?? []) {
      const tileset = ref.source
        ? JSON.parse(readFileSync(path.resolve(dir, ref.source), "utf8")) as { tiles?: Array<{ id: number; properties?: Array<{ name: string; value: unknown }> }> }
        : ref;
      for (const tile of tileset.tiles ?? []) {
        const name = tile.properties?.find((p) => p.name === "name")?.value;
        if (typeof name === "string" && (name === "sea" || name.startsWith("sea@") || name.startsWith("shallow/sea-"))) {
          boatableGids.add(ref.firstgid + tile.id);
        }
      }
    }
    const m = parseTiledMap(f.replace(/\.tmj$/, ""), source, { boatableGids });
    if (m.properties.devOnly && !opts.includeDev) continue;
    maps.set(m.id, m);
  }
  const json = <T>(f: string) => JSON.parse(readFileSync(path.join(dir, f), "utf8")) as T;
  const files = readdirSync(dir).filter((f) => opts.includeDev || !f.startsWith("dev-")).sort();
  for (const f of files.filter((x) => x.endsWith(".world"))) {
    const w = json<WorldFile>(f);
    for (const p of w.maps ?? []) if (!existsSync(path.join(dir, p.fileName))) throw new Error(`${f}: ไม่มีไฟล์ ${p.fileName}`);
    connectWorld(f, w, maps);
  }
  const data = files.filter((x) => /^(dev-)?buildings\.json$/.test(x)).map((f) => json<BuildingsFile>(f));
  placeAll(maps, { buildings: Object.assign({}, ...data.map((d) => d.buildings)), lots: Object.assign({}, ...data.map((d) => d.lots)) });
  for (const m of maps.values())
    for (const d of m.doors) {
      if (d.targetMap === OUTSIDE) continue; // ปลายทางมาจากล็อตที่อาคารตั้งอยู่
      const t = maps.get(d.targetMap);
      if (!t) throw new Error(`map ${m.id}: ประตูไป "${d.targetMap}" ที่ไม่มี`);
      if (!t.spawns.has(d.targetSpawn)) throw new Error(`map ${m.id}: ประตูไปจุด "${d.targetSpawn}" ที่ไม่มีใน ${t.id}`);
    }
  return maps;
}
