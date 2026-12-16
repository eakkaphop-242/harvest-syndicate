export type WorldSpriteSpec = {
  readonly key: string;
  readonly url: string;
  readonly frameWidth: number;
  readonly frameHeight: number;
  readonly frame: number;
  /** True for ground-level props (flowers, hot-spring) that should render beneath walking players. */
  readonly flat?: boolean;
};

export type BuildingsManifest = {
  buildings: Record<string, { sprite: string; size: [number, number]; room?: string; doorTx?: number }>;
  lots: Record<string, Record<string, string | null>>;
};

/** All exterior building spritesheets (4 horizontal frames: day / snow / night / night+snow). */
export const BUILDING_SPRITES: Record<string, WorldSpriteSpec> = {
  barn: { key: "bldg:barn", url: "/game/sprites/buildings/barn.png", frameWidth: 224, frameHeight: 192, frame: 0 },
  blacksmith: { key: "bldg:blacksmith", url: "/game/sprites/buildings/blacksmith.png", frameWidth: 256, frameHeight: 160, frame: 0 },
  carpenter: { key: "bldg:carpenter", url: "/game/sprites/buildings/carpenter.png", frameWidth: 256, frameHeight: 160, frame: 0 },
  coop: { key: "bldg:coop", url: "/game/sprites/buildings/coop.png", frameWidth: 192, frameHeight: 160, frame: 0 },
  "food-stall": { key: "bldg:food-stall", url: "/game/sprites/buildings/food-stall.png", frameWidth: 96, frameHeight: 96, frame: 0 },
  "livestock-shop": { key: "bldg:livestock-shop", url: "/game/sprites/buildings/livestock-shop.png", frameWidth: 256, frameHeight: 192, frame: 0 },
  "npc-home-family": { key: "bldg:npc-home-family", url: "/game/sprites/buildings/npc-home-family.png", frameWidth: 192, frameHeight: 160, frame: 0 },
  "npc-home-single": { key: "bldg:npc-home-single", url: "/game/sprites/buildings/npc-home-single.png", frameWidth: 160, frameHeight: 160, frame: 0 },
  "pet-fashion-shop": { key: "bldg:pet-fashion-shop", url: "/game/sprites/buildings/pet-fashion-shop.png", frameWidth: 192, frameHeight: 160, frame: 0 },
  "player-house": { key: "bldg:player-house", url: "/game/sprites/buildings/player-house.png", frameWidth: 160, frameHeight: 160, frame: 0 },
  "police-station": { key: "bldg:police-station", url: "/game/sprites/buildings/police-station.png", frameWidth: 256, frameHeight: 192, frame: 0 },
  "seed-shop": { key: "bldg:seed-shop", url: "/game/sprites/buildings/seed-shop.png", frameWidth: 160, frameHeight: 160, frame: 0 },
  "shipping-bin": { key: "bldg:shipping-bin", url: "/game/sprites/buildings/shipping-bin.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  silo: { key: "bldg:silo", url: "/game/sprites/buildings/silo.png", frameWidth: 64, frameHeight: 128, frame: 0 },
  "storage-barn": { key: "bldg:storage-barn", url: "/game/sprites/buildings/storage-barn.png", frameWidth: 160, frameHeight: 160, frame: 0 },
  "town-hall": { key: "bldg:town-hall", url: "/game/sprites/buildings/town-hall.png", frameWidth: 320, frameHeight: 320, frame: 0 },
};

/** Map Tiled `Props` object names onto real sprites in `public/game/sprites/{nature,town,buildings}/`. */
export const PROP_SPRITES: Record<string, WorldSpriteSpec> = {
  // Trees (8-col or 4-col sheets; frame 0/1 = spring variants)
  "tree-0": { key: "nat:tree-broadleaf", url: "/game/sprites/nature/tree-broadleaf.png", frameWidth: 96, frameHeight: 128, frame: 0 },
  "tree-1": { key: "nat:tree-broadleaf", url: "/game/sprites/nature/tree-broadleaf.png", frameWidth: 96, frameHeight: 128, frame: 1 },
  "tree-2": { key: "nat:tree-broadleaf", url: "/game/sprites/nature/tree-broadleaf.png", frameWidth: 96, frameHeight: 128, frame: 0 },
  "palm-0": { key: "nat:tree-palm", url: "/game/sprites/nature/tree-palm.png", frameWidth: 96, frameHeight: 128, frame: 0 },
  "palm-1": { key: "nat:tree-palm", url: "/game/sprites/nature/tree-palm.png", frameWidth: 96, frameHeight: 128, frame: 1 },
  "pine-0": { key: "nat:tree-pine", url: "/game/sprites/nature/tree-pine.png", frameWidth: 64, frameHeight: 128, frame: 0 },
  "pine-1": { key: "nat:tree-pine", url: "/game/sprites/nature/tree-pine.png", frameWidth: 64, frameHeight: 128, frame: 1 },
  // Bushes & rocks
  "bush-0": { key: "nat:bush-large", url: "/game/sprites/nature/bush-large.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  "bush-1": { key: "nat:bush-large", url: "/game/sprites/nature/bush-large.png", frameWidth: 64, frameHeight: 64, frame: 1 },
  "bush-2": { key: "nat:bush-small", url: "/game/sprites/nature/bush-small.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "rock-0": { key: "nat:boulder", url: "/game/sprites/nature/boulder.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  "rock-1": { key: "nat:stone-small", url: "/game/sprites/nature/stone-small.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  // Landmarks & beach/mountain nature
  boat: { key: "nat:rowboat", url: "/game/sprites/nature/rowboat.png", frameWidth: 64, frameHeight: 128, frame: 0, flat: true },
  mine: { key: "nat:mine-entrance", url: "/game/sprites/nature/mine-entrance.png", frameWidth: 96, frameHeight: 96, frame: 0 },
  onsen: { key: "nat:hot-spring", url: "/game/sprites/nature/hot-spring.png", frameWidth: 224, frameHeight: 160, frame: 0, flat: true },
  parasol: { key: "nat:parasol", url: "/game/sprites/nature/parasol.png", frameWidth: 96, frameHeight: 96, frame: 0 },
  // Town furniture & farm props
  bench: { key: "town:bench", url: "/game/sprites/town/bench.png", frameWidth: 64, frameHeight: 32, frame: 0 },
  board: { key: "town:notice-board", url: "/game/sprites/town/notice-board.png", frameWidth: 64, frameHeight: 96, frame: 0 },
  crates: { key: "town:crates", url: "/game/sprites/town/crates.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  "fence-h": { key: "town:fence", url: "/game/sprites/town/fence.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "fence-v": { key: "town:fence", url: "/game/sprites/town/fence.png", frameWidth: 32, frameHeight: 32, frame: 1 },
  flowers: { key: "town:wildflowers", url: "/game/sprites/town/wildflowers.png", frameWidth: 32, frameHeight: 32, frame: 0, flat: true },
  fountain: { key: "town:fountain", url: "/game/sprites/town/fountain.png", frameWidth: 160, frameHeight: 128, frame: 0 },
  mail: { key: "town:mailbox", url: "/game/sprites/town/mailbox.png", frameWidth: 32, frameHeight: 64, frame: 0 },
  pillar: { key: "town:gate-pillar", url: "/game/sprites/town/gate-pillar.png", frameWidth: 64, frameHeight: 96, frame: 0 },
  sign: { key: "town:signpost", url: "/game/sprites/town/signpost.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  streetlamp: { key: "town:streetlamp", url: "/game/sprites/town/streetlamp.png", frameWidth: 48, frameHeight: 96, frame: 0 },
  "stall-empty": { key: "town:stall-empty", url: "/game/sprites/town/stall-empty.png", frameWidth: 96, frameHeight: 96, frame: 0 },
  // Farm buildings placed inside Props layer
  "shipping-bin": BUILDING_SPRITES["shipping-bin"]!,
  silo: BUILDING_SPRITES.silo!,
  "storage-barn": BUILDING_SPRITES["storage-barn"]!,
};

/** Resolve a Tiled `Zones` lot (`type === "lot"`) to its building sprite spec, or null if empty lot. */
export function resolveLotBuilding(
  manifest: BuildingsManifest,
  zone: string,
  lotName: string,
): WorldSpriteSpec | null {
  if (zone.startsWith("farm-lane-") && lotName.startsWith("home-")) {
    return BUILDING_SPRITES["player-house"] ?? null;
  }
  const buildingId = manifest.lots[zone]?.[lotName];
  if (!buildingId) return null;
  const def = manifest.buildings[buildingId];
  if (!def) return null;
  return BUILDING_SPRITES[def.sprite] ?? null;
}

/** Unique spritesheets to preload in TownScene. */
export function allWorldSpritesheets(): WorldSpriteSpec[] {
  const seen = new Map<string, WorldSpriteSpec>();
  for (const spec of [...Object.values(BUILDING_SPRITES), ...Object.values(PROP_SPRITES)]) {
    if (!seen.has(spec.key)) seen.set(spec.key, spec);
  }
  return [...seen.values()];
}
