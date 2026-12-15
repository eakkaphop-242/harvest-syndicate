import { ClientMessages } from "../../../shared/protocol.js";
import { config } from "../../core/config.js";
import type { GameModule } from "../../core/module.js";
import { loadMaps } from "./maps.js";
import { createMovement, type Movement } from "./service.js";

let movement: Movement | null = null;

/** สร้างตอนบูต (หลังโหลดแมป) — TownRoom เรียก tick ทุก 50 ms */
export function getMovement(): Movement {
  if (movement) return movement;
  const dev = process.env.NODE_ENV !== "production";
  const maps = loadMaps(undefined, { includeDev: dev });
  const zone = config.START_ZONE ?? (dev ? (maps.has("town-plaza") ? "town-plaza" : "dev-sandbox") : undefined);
  if (!zone) throw new Error("ตั้ง START_ZONE (แมปเริ่มต้น) ก่อนเปิด production");
  movement = createMovement(maps, {
    speedTilesPerSec: config.MOVE_SPEED_TILES_PER_SEC,
    hitbox: { w: config.MOVE_HITBOX_W_PX, h: config.MOVE_HITBOX_H_PX },
  }, { zone, spawn: config.START_SPAWN });
  return movement;
}

/** Domain G: เดิน/แมป/ประตูอาคาร */
export const movementModule: GameModule = {
  id: "movement",
  domain: "G",
  messages: [
    { name: "movement.move", schema: ClientMessages["movement.move"], handler: (ctx, dir) => getMovement().setIntent(ctx.sessionId, dir) },
  ],
};
