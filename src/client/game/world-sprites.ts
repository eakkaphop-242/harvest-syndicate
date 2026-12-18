export type WorldSpriteSpec = {
  readonly key: string;
  readonly url: string;
  readonly frameWidth: number;
  readonly frameHeight: number;
  readonly frame: number;
  /** True for ground-level props (flowers, hot-spring) that should render beneath walking players. */
  readonly flat?: boolean;
  /** Art issue still pending — file not on disk yet, so skip preload and `pnpm try:interior` draws a placeholder box. Remove when the PNG lands. */
  readonly pendingIssue?: number;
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
  "closed-sign": { key: "town:closed-sign", url: "/game/sprites/town/closed-sign.png", frameWidth: 32, frameHeight: 32, frame: 0 },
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
  // Farm buildings placed inside Props layer
  "shipping-bin": BUILDING_SPRITES["shipping-bin"]!,
  silo: BUILDING_SPRITES.silo!,
  "storage-barn": BUILDING_SPRITES["storage-barn"]!,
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

  // Interior extras for all 6 NPC homes (#141/#313) — art swept from #315. Future sheets: add `pendingIssue` until the PNG lands, then remove it.
  nightstand: { key: "furn:nightstand", url: "/game/sprites/furniture/nightstand.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  stool: { key: "furn:stool", url: "/game/sprites/furniture/stool.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  bookshelf: { key: "furn:bookshelf", url: "/game/sprites/furniture/bookshelf.png", frameWidth: 32, frameHeight: 64, frame: 0 },
  "coat-rack": { key: "furn:coat-rack", url: "/game/sprites/furniture/coat-rack.png", frameWidth: 32, frameHeight: 64, frame: 0 },
  doormat: { key: "furn:doormat", url: "/game/sprites/furniture/doormat.png", frameWidth: 32, frameHeight: 32, frame: 0, flat: true },
  boots: { key: "furn:boots", url: "/game/sprites/furniture/boots.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "wooden-chest": { key: "furn:wooden-chest", url: "/game/sprites/furniture/wooden-chest.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "window-lace": { key: "furn:window-lace", url: "/game/sprites/furniture/window-lace.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  "window-draped": { key: "furn:window-draped", url: "/game/sprites/furniture/window-draped.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  "tea-table-set": { key: "furn:tea-table-set", url: "/game/sprites/furniture/tea-table-set.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  "pet-bowl": { key: "furn:pet-bowl", url: "/game/sprites/furniture/pet-bowl.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "wall-lantern": { key: "furn:wall-lantern", url: "/game/sprites/furniture/wall-lantern.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "wall-shelf": { key: "furn:wall-shelf", url: "/game/sprites/furniture/wall-shelf.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "potted-plant": { key: "furn:potted-plant", url: "/game/sprites/furniture/potted-plant.png", frameWidth: 32, frameHeight: 64, frame: 0 },
  "table-lamp": { key: "furn:table-lamp", url: "/game/sprites/furniture/table-lamp.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "wood-stove": { key: "furn:wood-stove", url: "/game/sprites/furniture/wood-stove.png", frameWidth: 64, frameHeight: 96, frame: 0 },
  "herb-bundle": { key: "furn:herb-bundle", url: "/game/sprites/furniture/herb-bundle.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "stone-hearth": { key: "furn:stone-hearth", url: "/game/sprites/furniture/stone-hearth.png", frameWidth: 96, frameHeight: 96, frame: 0 },
  "sewing-table-set": { key: "furn:sewing-table-set", url: "/game/sprites/furniture/sewing-table-set.png", frameWidth: 64, frameHeight: 32, frame: 0 },
  "yarn-basket": { key: "furn:yarn-basket", url: "/game/sprites/furniture/yarn-basket.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "window-ivy-lace": { key: "furn:window-ivy-lace", url: "/game/sprites/furniture/window-ivy-lace.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  "smith-workbench": { key: "furn:smith-workbench", url: "/game/sprites/furniture/smith-workbench.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  "woodwork-bench": { key: "furn:woodwork-bench", url: "/game/sprites/furniture/woodwork-bench.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  "quench-bucket": { key: "furn:quench-bucket", url: "/game/sprites/furniture/quench-bucket.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "tool-crate": { key: "furn:tool-crate", url: "/game/sprites/furniture/tool-crate.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "kitchen-hearth": { key: "furn:kitchen-hearth", url: "/game/sprites/furniture/kitchen-hearth.png", frameWidth: 96, frameHeight: 96, frame: 0 },
  "baker-table": { key: "furn:baker-table", url: "/game/sprites/furniture/baker-table.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  "pot-rack": { key: "furn:pot-rack", url: "/game/sprites/furniture/pot-rack.png", frameWidth: 64, frameHeight: 32, frame: 0 },
  "meal-table-set": { key: "furn:meal-table-set", url: "/game/sprites/furniture/meal-table-set.png", frameWidth: 64, frameHeight: 64, frame: 0 },
  "hanging-garlic-chili": { key: "furn:hanging-garlic-chili", url: "/game/sprites/furniture/hanging-garlic-chili.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "veg-basket": { key: "furn:veg-basket", url: "/game/sprites/furniture/veg-basket.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  armchair: { key: "furn:armchair", url: "/game/sprites/furniture/armchair.png", frameWidth: 32, frameHeight: 64, frame: 0 },
  "low-tea-table": { key: "furn:low-tea-table", url: "/game/sprites/furniture/low-tea-table.png", frameWidth: 64, frameHeight: 32, frame: 0 },
  "scroll-basket": { key: "furn:scroll-basket", url: "/game/sprites/furniture/scroll-basket.png", frameWidth: 32, frameHeight: 32, frame: 0 },
  "entry-bench": { key: "furn:entry-bench", url: "/game/sprites/furniture/entry-bench.png", frameWidth: 64, frameHeight: 32, frame: 0 },
  "console-cabinet": { key: "furn:console-cabinet", url: "/game/sprites/furniture/console-cabinet.png", frameWidth: 64, frameHeight: 32, frame: 0 },
  "round-coffee-table-set": { key: "furn:round-coffee-table-set", url: "/game/sprites/furniture/round-coffee-table-set.png", frameWidth: 64, frameHeight: 64, frame: 0 },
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
    if (spec.pendingIssue !== undefined) continue;
    if (!seen.has(spec.key)) seen.set(spec.key, spec);
  }
  return [...seen.values()];
}
