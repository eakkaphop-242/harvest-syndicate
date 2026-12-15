export type TileAnimationDef = {
  frames: number[];
  duration: number;
  kind: "canal" | "water" | "other";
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
  facing?: "up" | "down" | "left" | "right";
};

function colorForTileName(name: string): string {
  if (!name) return "#6b994e";
  if (name.startsWith("sea")) return "#255780";
  if (name.startsWith("shallow") || name.startsWith("sand/shallow") || name.startsWith("grass/shallow")) return "#4fa7cc";
  if (name.startsWith("canal") || name.startsWith("waterfall")) return "#38869b";
  if (name.startsWith("sand")) return "#e2cb96";
  if (name.startsWith("path") || name.startsWith("plaza") || name.startsWith("quay")) return "#c9b393";
  if (name.startsWith("bridge") || name.startsWith("jetty") || name.startsWith("stairs")) return "#a98c68";
  if (name.startsWith("dirt") || name.startsWith("tilled")) return "#a6794f";
  if (name.startsWith("cliff") || name.startsWith("wall")) return "#7c7b78";
  if (name.startsWith("snow")) return "#e6eff4";
  return "#6e9e51";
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
        const isCanal = name.startsWith("canal") || name.startsWith("waterfall");
        // Reverse canal frames if needed so river current flows North -> South (downward)
        const ordered = isCanal ? [...frames].reverse() : frames;
        animations.set(id, {
          frames: ordered,
          duration: isCanal ? Math.min(duration, 200) : duration,
          kind: isCanal ? "canal" : name.startsWith("sea") || name.startsWith("shallow") ? "water" : "other",
        });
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

function roofColorForLot(name?: string): string {
  if (!name) return "#a85c3a";
  if (name.includes("seed") || name.includes("ranch")) return "#4c8749";
  if (name.includes("smith") || name.includes("police") || name.includes("hall")) return "#6e737d";
  if (name.includes("pet") || name.includes("food") || name.includes("stall")) return "#c76c52";
  return "#a85c3a";
}

export function renderZoneMinimapDataUrl(
  mapData: Record<string, unknown>,
  meta: GroundTilesetMeta,
): string {
  if (typeof document === "undefined") return "";
  const cols = Number(mapData.width ?? 0);
  const rows = Number(mapData.height ?? 0);
  if (cols <= 0 || rows <= 0) return "";

  const scale = 4;
  const canvas = document.createElement("canvas");
  canvas.width = cols * scale;
  canvas.height = rows * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.fillStyle = "#6e9e51";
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
      // Subtle highlight stripe on water/canal for depth
      if (color === "#38869b" && (tx + ty) % 3 === 0) {
        ctx.fillStyle = "rgba(215, 246, 255, 0.22)";
        ctx.fillRect(tx * scale + 1, ty * scale + 1, scale - 2, 1);
      }
    }
  }

  // Draw tree & bush canopies from Props for rich forest silhouette
  const propsLayer = layers.find((l) => l.name === "Props" && l.type === "objectgroup");
  for (const obj of propsLayer?.objects ?? []) {
    if (obj.visible === false || !obj.name) continue;
    const px = Math.round(((obj.x ?? 0) / 32) * scale);
    const py = Math.round(((obj.y ?? 0) / 32) * scale);
    if (obj.name.startsWith("tree") || obj.name.startsWith("pine") || obj.name.startsWith("palm")) {
      ctx.fillStyle = "rgba(38, 66, 28, 0.72)";
      ctx.beginPath();
      ctx.arc(px, py - 2, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#4d823b";
      ctx.beginPath();
      ctx.arc(px - 0.5, py - 3, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (obj.name === "fountain") {
      ctx.fillStyle = "#6cd3eb";
      ctx.beginPath();
      ctx.arc(px, py - 3, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#d9f8ff";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // Draw cozy pitched-roof buildings & tilled farm plots
  const zonesLayer = layers.find((l) => l.name === "Zones" && l.type === "objectgroup");
  for (const obj of zonesLayer?.objects ?? []) {
    if (obj.visible === false) continue;
    const ox = Math.round(((obj.x ?? 0) / 32) * scale);
    const oy = Math.round(((obj.y ?? 0) / 32) * scale);
    const ow = Math.max(scale * 2, Math.round(((obj.width ?? 32) / 32) * scale));
    const oh = Math.max(scale * 2, Math.round(((obj.height ?? 32) / 32) * scale));
    if (obj.type === "lot") {
      // Soft drop shadow
      ctx.fillStyle = "rgba(30, 18, 10, 0.28)";
      ctx.fillRect(ox + 2, oy + 2, ow, oh);
      // Roof fill + ridge highlight
      ctx.fillStyle = roofColorForLot(obj.name);
      ctx.fillRect(ox, oy, ow, oh);
      ctx.fillStyle = "rgba(255, 240, 210, 0.26)";
      ctx.fillRect(ox + 1, oy + 1, ow - 2, Math.max(2, Math.floor(oh * 0.35)));
      ctx.strokeStyle = "#3a2113";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(ox + 0.5, oy + 0.5, ow - 1, oh - 1);
    } else if (obj.type === "plot") {
      ctx.fillStyle = "rgba(150, 102, 56, 0.72)";
      ctx.fillRect(ox, oy, ow, oh);
      ctx.strokeStyle = "rgba(92, 58, 28, 0.6)";
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + 0.5, oy + 0.5, ow - 1, oh - 1);
    }
  }

  // Subtle warm parchment vignette around edges
  const grad = ctx.createRadialGradient(
    canvas.width / 2,
    canvas.height / 2,
    Math.min(canvas.width, canvas.height) * 0.35,
    canvas.width / 2,
    canvas.height / 2,
    Math.max(canvas.width, canvas.height) * 0.72,
  );
  grad.addColorStop(0, "rgba(255, 244, 214, 0)");
  grad.addColorStop(1, "rgba(62, 39, 24, 0.22)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  return canvas.toDataURL("image/png");
}
