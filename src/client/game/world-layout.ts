export type WorldZonePlacement = {
  zone: string;
  ox: number;
  oy: number;
  widthPx?: number;
  heightPx?: number;
};

export type WorldLayout = {
  zones: Map<string, WorldZonePlacement>;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
};

type RawTiledWorld = {
  maps?: Array<{ fileName?: string; x?: number; y?: number; width?: number; height?: number }>;
};

// Known default dimensions (in px) so neighbor distance checks work even before a chunk .tmj is fetched
const DEFAULT_ZONE_SIZES: Record<string, [number, number]> = {
  mountain: [56 * 32, 42 * 32],
  "town-civic": [44 * 32, 42 * 32],
  "town-plaza": [56 * 32, 38 * 32],
  "farm-lane-1": [124 * 32, 100 * 32],
  "town-docks": [56 * 32, 20 * 32],
  beach: [44 * 32, 58 * 32],
};

export function parseWorldLayout(raw: RawTiledWorld): WorldLayout {
  const zones = new Map<string, WorldZonePlacement>();
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const m of raw.maps ?? []) {
    if (!m.fileName || !m.fileName.endsWith(".tmj")) continue;
    const zone = m.fileName.replace(/\.tmj$/, "");
    const ox = Number(m.x ?? 0);
    const oy = Number(m.y ?? 0);
    const [defW, defH] = DEFAULT_ZONE_SIZES[zone] ?? [1664, 1248];
    const widthPx = m.width ?? defW;
    const heightPx = m.height ?? defH;
    zones.set(zone, { zone, ox, oy, widthPx, heightPx });
    if (ox < minX) minX = ox;
    if (oy < minY) minY = oy;
    if (ox + widthPx > maxX) maxX = ox + widthPx;
    if (oy + heightPx > maxY) maxY = oy + heightPx;
  }

  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 1664;
    maxY = 1248;
  }

  return { zones, bounds: { minX, minY, maxX, maxY } };
}

export function isOutdoorWorldZone(layout: WorldLayout | null, zone: string): boolean {
  return Boolean(layout && zone && !zone.startsWith("interior-") && layout.zones.has(zone));
}

export function zoneOffset(layout: WorldLayout | null, zone: string): { ox: number; oy: number } {
  const entry = layout?.zones.get(zone);
  return entry ? { ox: entry.ox, oy: entry.oy } : { ox: 0, oy: 0 };
}

export function toWorldCoords(
  layout: WorldLayout | null,
  zone: string,
  x: number,
  y: number,
): { wx: number; wy: number } {
  const { ox, oy } = zoneOffset(layout, zone);
  return { wx: ox + x, wy: oy + y };
}

/**
 * Returns all outdoor zones whose bounding box is within `marginPx` of the player/camera world point.
 * Always includes `activeZone` when it is part of the outdoor world.
 */
export function selectVisibleOutdoorZones(
  layout: WorldLayout,
  activeZone: string,
  worldX: number,
  worldY: number,
  marginPx = 960,
): string[] {
  const selected = new Set<string>();
  if (layout.zones.has(activeZone)) selected.add(activeZone);

  for (const z of layout.zones.values()) {
    const w = z.widthPx ?? 1664;
    const h = z.heightPx ?? 1248;
    const nearX = worldX >= z.ox - marginPx && worldX <= z.ox + w + marginPx;
    const nearY = worldY >= z.oy - marginPx && worldY <= z.oy + h + marginPx;
    if (nearX && nearY) {
      selected.add(z.zone);
    }
  }
  return [...selected];
}

/** Depth helper safe across negative-to-positive worldY coordinates (keeps level-0 avatars/props inside [10, 15]) */
export function worldYDepth(baseDepth: number, worldY: number): number {
  return baseDepth + (worldY + 4000) * 0.0002;
}
