import { ClientMessages } from "../../../shared/protocol.js";
import { GameError } from "../../core/errors.js";
import type { GameModule } from "../../core/module.js";
import { getMovement } from "../movement/index.js";
import { runtime } from "../../core/runtime.js";
import { telemetryEvents } from "../../db/schema/index.js";

/** Domain I/G: เรือพายชั่วคราว บังคับผ่าน movement.move และ sync ผ่าน Room */
export const boatModule: GameModule = {
  id: "boat",
  domain: "I",
  messages: [
    {
      name: "boat.enter",
      schema: ClientMessages["boat.enter"],
      handler: async (ctx) => {
        if (!getMovement().enterBoat(ctx.sessionId)) throw new GameError("boat.not_at_dock");
        if (ctx.playerId != null) {
          await runtime().db.insert(telemetryEvents).values({
            type: "boat.tripStart",
            playerId: ctx.playerId,
            payload: { zone: getMovement().locate(ctx.sessionId)?.zone ?? "" },
          });
        }
      },
    },
    {
      name: "boat.exit",
      schema: ClientMessages["boat.exit"],
      handler: async (ctx) => {
        if (!getMovement().locate(ctx.sessionId)?.boating) throw new GameError("boat.not_in_boat");
        if (!getMovement().exitBoat(ctx.sessionId)) throw new GameError("boat.no_safe_dock");
        if (ctx.playerId != null) {
          await runtime().db.insert(telemetryEvents).values({
            type: "boat.tripEnd",
            playerId: ctx.playerId,
            payload: { zone: getMovement().locate(ctx.sessionId)?.zone ?? "" },
          });
        }
      },
    },
  ],
};
