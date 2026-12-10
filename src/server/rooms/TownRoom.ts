import { Room, Client } from "@colyseus/core";
import { Schema, MapSchema, type } from "@colyseus/schema";
import { MoveInput } from "../../shared/schemas.js";
import { allMessages } from "../core/registry.js";

export class PlayerState extends Schema {
  @type("number") x = 0;
  @type("number") y = 0;
}
export class TownState extends Schema {
  @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
}

export class TownRoom extends Room<{ state: TownState }> {
  state = new TownState();
  patchRate = 50; // 20 Hz

  onCreate() {
    this.onMessage("move", (client, raw) => {
      const parsed = MoveInput.safeParse(raw);
      const p = this.state.players.get(client.sessionId);
      if (parsed.success && p) { p.x = parsed.data.x; p.y = parsed.data.y; } // TODO: server-authoritative (ดู docs/19 หัวข้อ 5)
    });
    // message ของโมดูล Domain ทั้งหมดเข้ามาทางทางเดียว: validate ด้วย Zod แล้วส่งให้ handler
    for (const def of allMessages()) {
      this.onMessage(def.name, async (client, raw) => {
        const parsed = def.schema.safeParse(raw);
        if (!parsed.success) { client.send("ack", { name: def.name, ok: false, error: "invalid_payload" }); return; }
        try {
          await def.handler({ sessionId: client.sessionId, playerId: null }, parsed.data);
          client.send("ack", { name: def.name, ok: true });
        } catch (e) {
          client.send("ack", { name: def.name, ok: false, error: e instanceof Error ? e.message : "error" });
        }
      });
    }
  }
  onJoin(client: Client) { this.state.players.set(client.sessionId, new PlayerState()); }
  onLeave(client: Client) { this.state.players.delete(client.sessionId); }
}
