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
  "harbor-shack": { key: "bldg:harbor-shack", url: "/game/sprites/buildings/harbor-shack.png", frameWidth: 160, frameHeight: 160, frame: 0 },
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
  windmill: { key: "bldg:windmill", url: "/game/sprites/buildings/windmill.png", frameWidth: 96, frameHeight: 160, frame: 0 },
};

/** Map Tiled `Props` object names onto real sprites in `public/game/sprites/{nature,town,buildings,furniture}/`. */
export const PROP_SPRITES: Record<string, WorldSpriteSpec> = {
  // Trees (8-col or 4-col sheets; frame 0/1 = spring variants)
  "tree-0": { key: "nat:tree-broadleaf", url: "/game/sprites/nature/tree-broadleaf.png", frameWidth: 96, frameHeight: 128, frame: 0 },
  "tree-1": { key: "nat:tree-broadleaf", url: "/game/sprites/nature/tree-broadleaf.png", frameWidth: 96, frameHeight: 128, frame: 1 },
  "tree-2": { key: "nat:tree-broadleaf", url: "/game/sprites/nature/tree-broadleaf.png", frameWidth: 96, frameHeight: 128, frame: 0 },
  "tree-young-0": { key: "nat:tree-broadleaf-young", url: "/game/sprites/nature/tree-broadleaf-young.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  "tree-young-1": { key: "nat:tree-broadleaf-young", url: "/game/sprites/nature/tree-broadleaf-young.png", frameWidth: 64, frameHeight: 64, frame: 1 },
  "palm-0": { key: "nat:tree-palm", url: "/game/sprites/nature/tree-palm.png", frameWidth: 96, frameHeight: 128, frame: 0 },
  "palm-1": { key: "nat:tree-palm", url: "/game/sprites/nature/tree-palm.png", frameWidth: 96, frameHeight: 128, frame: 1 },
  "palm-young-0": { key: "nat:tree-palm-young", url: "/game/sprites/nature/tree-palm-young.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  "palm-young-1": { key: "nat:tree-palm-young", url: "/game/sprites/nature/tree-palm-young.png", frameWidth: 64, frameHeight: 64, frame: 1 },
  "pine-0": { key: "nat:tree-pine", url: "/game/sprites/nature/tree-pine.png", frameWidth: 64, frameHeight: 128, frame: 0 },
  "pine-1": { key: "nat:tree-pine", url: "/game/sprites/nature/tree-pine.png", frameWidth: 64, frameHeight: 128, frame: 1 },
  "pine-young-0": { key: "nat:tree-pine-young", url: "/game/sprites/nature/tree-pine-young.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  "pine-young-1": { key: "nat:tree-pine-young", url: "/game/sprites/nature/tree-pine-young.png", frameWidth: 64, frameHeight: 64, frame: 1 },
  "stump-0": { key: "nat:tree-stump", url: "/game/sprites/nature/tree-stump.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "stump-1": { key: "nat:tree-stump", url: "/game/sprites/nature/tree-stump.png", frameWidth: 32, frameHeight: 32, frame: 1 },
  "stump-2": { key: "nat:tree-stump", url: "/game/sprites/nature/tree-stump.png", frameWidth: 32, frameHeight: 32, frame: 2 },
  "log-0": { key: "nat:tree-log", url: "/game/sprites/nature/tree-log.png", frameWidth: 64, frameHeight: 32, frame: 0 },
  "log-1": { key: "nat:tree-log", url: "/game/sprites/nature/tree-log.png", frameWidth: 64, frameHeight: 32, frame: 1 },
  "log-2": { key: "nat:tree-log", url: "/game/sprites/nature/tree-log.png", frameWidth: 64, frameHeight: 32, frame: 2 },
  // Bushes, reeds & rocks
  "bush-0": { key: "nat:bush-large", url: "/game/sprites/nature/bush-large.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  "bush-1": { key: "nat:bush-large", url: "/game/sprites/nature/bush-large.png", frameWidth: 64, frameHeight: 64, frame: 1 },
  "bush-2": { key: "nat:bush-small", url: "/game/sprites/nature/bush-small.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "tall-grass-0": { key: "nat:tall-grass", url: "/game/sprites/nature/tall-grass.png", frameWidth: 32, frameHeight: 32, frame: 0, flat: true },
  "tall-grass-1": { key: "nat:tall-grass", url: "/game/sprites/nature/tall-grass.png", frameWidth: 32, frameHeight: 32, frame: 1, flat: true },
  "tall-grass-2": { key: "nat:tall-grass", url: "/game/sprites/nature/tall-grass.png", frameWidth: 32, frameHeight: 32, frame: 2, flat: true },
  "rock-0": { key: "nat:boulder", url: "/game/sprites/nature/boulder.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  "rock-1": { key: "nat:stone-small", url: "/game/sprites/nature/stone-small.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  // Landmarks & beach/mountain nature
  "beach-mat-0": { key: "nat:beach-mat", url: "/game/sprites/nature/beach-mat.png", frameWidth: 64, frameHeight: 32, frame: 0, flat: true },
  "beach-mat-1": { key: "nat:beach-mat", url: "/game/sprites/nature/beach-mat.png", frameWidth: 64, frameHeight: 32, frame: 1, flat: true },
  boat: { key: "nat:rowboat", url: "/game/sprites/nature/rowboat.png", frameWidth: 64, frameHeight: 128, frame: 0, flat: true },
  mine: { key: "nat:mine-entrance", url: "/game/sprites/nature/mine-entrance.png", frameWidth: 96, frameHeight: 96, frame: 0 },
  onsen: { key: "nat:hot-spring", url: "/game/sprites/nature/hot-spring.png", frameWidth: 224, frameHeight: 160, frame: 0, flat: true },
  parasol: { key: "nat:parasol", url: "/game/sprites/nature/parasol.png", frameWidth: 96, frameHeight: 96, frame: 0 },
  // Town furniture & farm props
  "barrel-0": { key: "town:barrel", url: "/game/sprites/town/barrel.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "barrel-1": { key: "town:barrel", url: "/game/sprites/town/barrel.png", frameWidth: 32, frameHeight: 32, frame: 1 },
  bench: { key: "town:bench", url: "/game/sprites/town/bench.png", frameWidth: 64, frameHeight: 32, frame: 0 },
  board: { key: "town:notice-board", url: "/game/sprites/town/notice-board.png", frameWidth: 64, frameHeight: 96, frame: 0 },
  crates: { key: "town:crates", url: "/game/sprites/town/crates.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  "fence-h": { key: "town:fence", url: "/game/sprites/town/fence.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "fence-v": { key: "town:fence", url: "/game/sprites/town/fence.png", frameWidth: 32, frameHeight: 32, frame: 1 },
  flowers: { key: "town:wildflowers", url: "/game/sprites/town/wildflowers.png", frameWidth: 32, frameHeight: 32, frame: 0, flat: true },
  fountain: { key: "town:fountain", url: "/game/sprites/town/fountain.png", frameWidth: 160, frameHeight: 128, frame: 0 },
  mail: { key: "town:mailbox", url: "/game/sprites/town/mailbox.png", frameWidth: 32, frameHeight: 64, frame: 0 },
  pillar: { key: "town:gate-pillar", url: "/game/sprites/town/gate-pillar.png", frameWidth: 64, frameHeight: 96, frame: 0 },
  "planter-0": { key: "town:planter", url: "/game/sprites/town/planter.png", frameWidth: 64, frameHeight: 32, frame: 0 },
  "planter-1": { key: "town:planter", url: "/game/sprites/town/planter.png", frameWidth: 64, frameHeight: 32, frame: 1 },
  sign: { key: "town:signpost", url: "/game/sprites/town/signpost.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  streetlamp: { key: "town:streetlamp", url: "/game/sprites/town/streetlamp.png", frameWidth: 64, frameHeight: 96, frame: 0 },
  "stall-empty": { key: "town:stall-empty", url: "/game/sprites/town/stall-empty.png", frameWidth: 96, frameHeight: 96, frame: 0 },
  "topiary-0": { key: "town:topiary", url: "/game/sprites/town/topiary.png", frameWidth: 32, frameHeight: 64, frame: 0 },
  "topiary-1": { key: "town:topiary", url: "/game/sprites/town/topiary.png", frameWidth: 32, frameHeight: 64, frame: 1 },
  "trash-bin": { key: "town:trash-bin", url: "/game/sprites/town/trash-bin.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  // Farm buildings & Master Map V2 structures/props (#307-#309)
  "shipping-bin": BUILDING_SPRITES["shipping-bin"]!,
  silo: BUILDING_SPRITES.silo!,
  "storage-barn": BUILDING_SPRITES["storage-barn"]!,
  "harbor-shack": BUILDING_SPRITES["harbor-shack"]!,
  windmill: BUILDING_SPRITES.windmill!,
  "fishing-boat": { key: "town:fishing-boat", url: "/game/sprites/town/fishing-boat.png", frameWidth: 192, frameHeight: 128, frame: 0 },
  "tour-boat": { key: "town:tour-boat", url: "/game/sprites/town/tour-boat.png", frameWidth: 96, frameHeight: 160, frame: 0 },
  "lake-gazebo": { key: "town:lake-gazebo", url: "/game/sprites/town/lake-gazebo.png", frameWidth: 128, frameHeight: 128, frame: 0 },
  "lake-pier-h": { key: "town:lake-pier", url: "/game/sprites/town/lake-pier.png", frameWidth: 96, frameHeight: 96, frame: 0, flat: true },
  "lake-pier-v": { key: "town:lake-pier", url: "/game/sprites/town/lake-pier.png", frameWidth: 96, frameHeight: 96, frame: 1, flat: true },
  "hay-stack": { key: "town:farm-props", url: "/game/sprites/town/farm-props.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  "hay-round": { key: "town:farm-props", url: "/game/sprites/town/farm-props.png", frameWidth: 64, frameHeight: 64, frame: 1 },
  "trough-h": { key: "town:farm-props", url: "/game/sprites/town/farm-props.png", frameWidth: 64, frameHeight: 64, frame: 2 },
  "trough-v": { key: "town:farm-props", url: "/game/sprites/town/farm-props.png", frameWidth: 64, frameHeight: 64, frame: 3 },
  "stone-well": { key: "town:farm-props", url: "/game/sprites/town/farm-props.png", frameWidth: 64, frameHeight: 64, frame: 4 },
  clothesline: { key: "town:farm-props", url: "/game/sprites/town/farm-props.png", frameWidth: 64, frameHeight: 64, frame: 5 },
  "mine-track-h": { key: "nat:mine-track-h", url: "/game/sprites/nature/mine-track-h.png", frameWidth: 64, frameHeight: 32, frame: 0, flat: true },
  "mine-track-v": { key: "nat:mine-track-v", url: "/game/sprites/nature/mine-track-v.png", frameWidth: 32, frameHeight: 64, frame: 0, flat: true },
  "mine-track-arch": { key: "nat:mine-track-arch", url: "/game/sprites/nature/mine-track-arch.png", frameWidth: 128, frameHeight: 64, frame: 0, flat: true },
  "mine-track-u": { key: "nat:mine-track-u", url: "/game/sprites/nature/mine-track-u.png", frameWidth: 128, frameHeight: 64, frame: 0, flat: true },
  "mine-track-end": { key: "nat:mine-track-end", url: "/game/sprites/nature/mine-track-end.png", frameWidth: 64, frameHeight: 32, frame: 0, flat: true },
  "minecart-empty": { key: "nat:minecart", url: "/game/sprites/nature/minecart.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  "minecart-ore": { key: "nat:minecart", url: "/game/sprites/nature/minecart.png", frameWidth: 64, frameHeight: 64, frame: 1 },
  "mine-shed": { key: "nat:mine-shed", url: "/game/sprites/nature/mine-shed.png", frameWidth: 128, frameHeight: 96, frame: 0 },
  "mine-crane": { key: "nat:mine-crane", url: "/game/sprites/nature/mine-crane.png", frameWidth: 96, frameHeight: 96, frame: 0 },
  "ore-gold": { key: "nat:ore-crystals", url: "/game/sprites/nature/ore-crystals.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  "crystal-small": { key: "nat:ore-crystals", url: "/game/sprites/nature/ore-crystals.png", frameWidth: 64, frameHeight: 64, frame: 1 },
  "crystal-large": { key: "nat:ore-crystals", url: "/game/sprites/nature/ore-crystals.png", frameWidth: 64, frameHeight: 64, frame: 2 },
  "ore-mix": { key: "nat:ore-crystals", url: "/game/sprites/nature/ore-crystals.png", frameWidth: 64, frameHeight: 64, frame: 3 },
  "ore-crates": { key: "nat:ore-crystals", url: "/game/sprites/nature/ore-crystals.png", frameWidth: 64, frameHeight: 64, frame: 4 },
  "ore-barrels": { key: "nat:ore-crystals", url: "/game/sprites/nature/ore-crystals.png", frameWidth: 64, frameHeight: 64, frame: 5 },
  "cow-front": { key: "anim:cow", url: "/game/sprites/animals/cow.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  "cow-right": { key: "anim:cow", url: "/game/sprites/animals/cow.png", frameWidth: 64, frameHeight: 64, frame: 1 },
  "cow-left": { key: "anim:cow", url: "/game/sprites/animals/cow.png", frameWidth: 64, frameHeight: 64, frame: 2 },
  "sheep-front": { key: "anim:sheep", url: "/game/sprites/animals/sheep.png", frameWidth: 48, frameHeight: 48, frame: 0 },
  "sheep-right": { key: "anim:sheep", url: "/game/sprites/animals/sheep.png", frameWidth: 48, frameHeight: 48, frame: 1 },
  "sheep-left": { key: "anim:sheep", url: "/game/sprites/animals/sheep.png", frameWidth: 48, frameHeight: 48, frame: 2 },
  "chicken-front": { key: "anim:chicken", url: "/game/sprites/animals/chicken.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "chicken-right": { key: "anim:chicken", url: "/game/sprites/animals/chicken.png", frameWidth: 32, frameHeight: 32, frame: 1 },
  "chicken-left": { key: "anim:chicken", url: "/game/sprites/animals/chicken.png", frameWidth: 32, frameHeight: 32, frame: 2 },
  barn: BUILDING_SPRITES.barn!,
  coop: BUILDING_SPRITES.coop!,
  // Interior furniture (public/game/sprites/furniture/) — base set from #163 + per-house decor from #268-273
  apron: { key: "furn:apron", url: "/game/sprites/furniture/apron.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "bank-toey-relatives-photo": { key: "furn:bank-toey-relatives-photo", url: "/game/sprites/furniture/bank-toey-relatives-photo.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  bed: { key: "furn:bed", url: "/game/sprites/furniture/bed.png", frameWidth: 64, frameHeight: 96, frame: 0 },
  "carved-woodwork": { key: "furn:carved-woodwork", url: "/game/sprites/furniture/carved-woodwork.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "cat-cushion": { key: "furn:cat-cushion", url: "/game/sprites/furniture/cat-cushion.png", frameWidth: 32, frameHeight: 32, frame: 0, flat: true },
  chair: { key: "furn:chair", url: "/game/sprites/furniture/chair.png", frameWidth: 32, frameHeight: 64, frame: 0 },
  "child-bed": { key: "furn:child-bed", url: "/game/sprites/furniture/child-bed.png", frameWidth: 32, frameHeight: 64, frame: 0 },
  "childhood-siblings-photo": { key: "furn:childhood-siblings-photo", url: "/game/sprites/furniture/childhood-siblings-photo.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "coffee-set": { key: "furn:coffee-set", url: "/game/sprites/furniture/coffee-set.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "cooking-pot": { key: "furn:cooking-pot", url: "/game/sprites/furniture/cooking-pot.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "cow-photo": { key: "furn:cow-photo", url: "/game/sprites/furniture/cow-photo.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  door: { key: "furn:door", url: "/game/sprites/furniture/door.png", frameWidth: 32, frameHeight: 64, frame: 0 },
  "egg-basket": { key: "furn:egg-basket", url: "/game/sprites/furniture/egg-basket.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "equipment-box": { key: "furn:equipment-box", url: "/game/sprites/furniture/equipment-box.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "feed-bin": { key: "furn:feed-bin", url: "/game/sprites/furniture/feed-bin.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "folded-town-flag": { key: "furn:folded-town-flag", url: "/game/sprites/furniture/folded-town-flag.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "food-box-for-others": { key: "furn:food-box-for-others", url: "/game/sprites/furniture/food-box-for-others.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  lamp: { key: "furn:lamp", url: "/game/sprites/furniture/lamp.png", frameWidth: 32, frameHeight: 64, frame: 0 },
  "leo-siblings-photo": { key: "furn:leo-siblings-photo", url: "/game/sprites/furniture/leo-siblings-photo.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "may-leo-photo": { key: "furn:may-leo-photo", url: "/game/sprites/furniture/may-leo-photo.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "messy-documents": { key: "furn:messy-documents", url: "/game/sprites/furniture/messy-documents.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "mismatched-dining-table": { key: "furn:mismatched-dining-table", url: "/game/sprites/furniture/mismatched-dining-table.png", frameWidth: 64, frameHeight: 32, frame: 0 },
  "plush-toy": { key: "furn:plush-toy", url: "/game/sprites/furniture/plush-toy.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  rug: { key: "furn:rug", url: "/game/sprites/furniture/rug.png", frameWidth: 96, frameHeight: 64, frame: 0, flat: true },
  "season-notice-board": { key: "furn:season-notice-board", url: "/game/sprites/furniture/season-notice-board.png", frameWidth: 32, frameHeight: 64, frame: 0 },
  "small-anvil": { key: "furn:small-anvil", url: "/game/sprites/furniture/small-anvil.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "small-case-board": { key: "furn:small-case-board", url: "/game/sprites/furniture/small-case-board.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "small-desk": { key: "furn:small-desk", url: "/game/sprites/furniture/small-desk.png", frameWidth: 64, frameHeight: 32, frame: 0 },
  "small-mannequin": { key: "furn:small-mannequin", url: "/game/sprites/furniture/small-mannequin.png", frameWidth: 32, frameHeight: 64, frame: 0 },
  "spice-shelf": { key: "furn:spice-shelf", url: "/game/sprites/furniture/spice-shelf.png", frameWidth: 32, frameHeight: 64, frame: 0 },
  "stacked-firewood": { key: "furn:stacked-firewood", url: "/game/sprites/furniture/stacked-firewood.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "stray-dog-cushion": { key: "furn:stray-dog-cushion", url: "/game/sprites/furniture/stray-dog-cushion.png", frameWidth: 32, frameHeight: 32, frame: 0, flat: true },
  table: { key: "furn:table", url: "/game/sprites/furniture/table.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  "three-generation-photo": { key: "furn:three-generation-photo", url: "/game/sprites/furniture/three-generation-photo.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "uniform-rack": { key: "furn:uniform-rack", url: "/game/sprites/furniture/uniform-rack.png", frameWidth: 32, frameHeight: 64, frame: 0 },
  "vase-from-may": { key: "furn:vase-from-may", url: "/game/sprites/furniture/vase-from-may.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "wall-tool-rack": { key: "furn:wall-tool-rack", url: "/game/sprites/furniture/wall-tool-rack.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  window: { key: "furn:window", url: "/game/sprites/furniture/window.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  "window-seedling-pot": { key: "furn:window-seedling-pot", url: "/game/sprites/furniture/window-seedling-pot.png", frameWidth: 32, frameHeight: 32, frame: 0 },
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
