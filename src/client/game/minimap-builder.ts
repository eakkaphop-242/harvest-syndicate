export type TileAnimationDef = {
  frames: number[];
  duration: number;
};

export type GroundTilesetMeta = {
  animations: Map<number, TileAnimationDef>;
  colors: Map<number, string>;
};

export type MinimapSnapshot = {
  zone: string;
  imageUrl: string;
  mapWidthPx: number;
  mapHeightPx: number;
  playerX: number;
  playerY: number;
};

function colorForTileName(name: string): string {
  if (!name) return "#6b994e";
  if (name.startsWith("sea")) return "#2c5f8a";
  if (name.startsWith("shallow") || name.startsWith("sand/shallow") || name.startsWith("grass/shallow")) return "#4fa3c7";
  if (name.startsWith("canal") || name.startsWith("waterfall")) return "#3f8799";
  if (name.startsWith("sand")) return "#dcc48e";
  if (name.startsWith("path") || name.startsWith("plaza") || name.startsWith("quay")) return "#b59d7e";
  if (name.startsWith("bridge") || name.startsWith("jetty") || name.startsWith("stairs")) return "#9e8873";
  if (name.startsWith("dirt") || name.startsWith("tilled")) return "#9c7048";
  if (name.startsWith("cliff") || name.startsWith("wall")) return "#7c7e80";
  if (name.startsWith("snow")) return "#dfe9ef";
  return "#6b994e";
}

export function parseGroundTilesetMeta(tsj: Record<string, unknown>): GroundTilesetMeta {
  const animations = new Map<number, TileAnimationDef>();
  const colors = new Map<number, string>();
  const tiles = Array.isArray(tsj.tiles) ? (tsj.tiles as Array<Record<string, unknown>>) : [];

  for (const t of tiles) {
    const id = typeof t.id === "number" ? t.id : -1;
    if (id < 0) continue;

    const props = Array.isArray(t.properties) ? (t.properties as Array<{ name?: string; value?: unknown }>) : [];
    const nameProp = props.find((p) => p.name === "name");
    const name = typeof nameProp?.value === "string" ? nameProp.value : "";
    colors.set(id, colorForTileName(name));

    if (Array.isArray(t.animation) && t.animation.length > 1) {
      const frames: number[] = [];
      let duration = 250;
      for (const f of t.animation as Array<{ tileid?: number; duration?: number }>) {
        if (typeof f.tileid === "number") frames.push(f.tileid);
        if (typeof f.duration === "number" && f.duration > 0) duration = f.duration;
      }
      if (frames.length > 1) {
        animations.set(id, { frames, duration });
      }
    }
  }

  return { animations, colors };
}

type MinimapLayer = {
  name?: string;
  type?: string;
  visible?: boolean;
  data?: number[];
  objects?: Array<{ name?: string; type?: string; x?: number; y?: number; width?: number; height?: number; visible?: boolean }>;
};

export function renderZoneMinimapDataUrl(
  mapData: Record<string, unknown>,
  meta: GroundTilesetMeta,
): string {
  if (typeof document === "undefined") return "";
  const cols = Number(mapData.width ?? 0);
  const rows = Number(mapData.height ?? 0);
  if (cols <= 0 || rows <= 0) return "";

  const scale = 3;
  const canvas = document.createElement("canvas");
  canvas.width = cols * scale;
  canvas.height = rows * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.fillStyle = "#6b994e";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const layers = Array.isArray(mapData.layers) ? (mapData.layers as MinimapLayer[]) : [];
  const tileOrder = ["Ground", "Water", "Snow", "Walls", "Bridge"];
  for (const layerName of tileOrder) {
    const layer = layers.find((l) => l.name === layerName && l.type === "tilelayer" && l.visible !== false);
    if (!layer?.data) continue;
    for (let i = 0; i < layer.data.length; i++) {
      const gid = layer.data[i] ?? 0;
      if (gid <= 0) continue;
      const tid = (gid & 0x1fffffff) - 1;
      const color = meta.colors.get(tid);
      if (!color) continue;
      const tx = i % cols;
      const ty = (i / cols) | 0;
      ctx.fillStyle = color;
      ctx.fillRect(tx * scale, ty * scale, scale, scale);
    }
  }

  // Highlight buildings (lots) and farm plots
  const zonesLayer = layers.find((l) => l.name === "Zones" && l.type === "objectgroup");
  for (const obj of zonesLayer?.objects ?? []) {
    if (obj.visible === false) continue;
    const ox = Math.round(((obj.x ?? 0) / 32) * scale);
    const oy = Math.round(((obj.y ?? 0) / 32) * scale);
    const ow = Math.max(scale, Math.round(((obj.width ?? 32) / 32) * scale));
    const oh = Math.max(scale, Math.round(((obj.height ?? 32) / 32) * scale));
    if (obj.type === "lot") {
      ctx.fillStyle = "#8a5233";
      ctx.fillRect(ox, oy, ow, oh);
      ctx.strokeStyle = "#3e2214";
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + 0.5, oy + 0.5, ow - 1, oh - 1);
    } else if (obj.type === "plot") {
      ctx.fillStyle = "rgba(186, 134, 68, 0.72)";
      ctx.fillRect(ox, oy, ow, oh);
    }
  }

  return canvas.toDataURL("image/png");
}
