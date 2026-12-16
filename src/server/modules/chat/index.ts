import { ClientMessages, type ChatMessage } from "../../../shared/protocol.js";
import { GameError } from "../../core/errors.js";
import type { GameModule } from "../../core/module.js";
import { getMovement } from "../movement/index.js";

export interface ChatRoomBridge {
  broadcast(msg: ChatMessage): void;
  playerName(sessionId: string): string;
}

let bridge: ChatRoomBridge | null = null;
export const setChatRoom = (b: ChatRoomBridge | null) => {
  bridge = b;
};

let seq = 1;
const lastSentBySession = new Map<string, number>();
const CHAT_COOLDOWN_MS = 800;

export const chatModule: GameModule = {
  id: "chat",
  domain: "F",
  messages: [
    {
      name: "chat.send",
      schema: ClientMessages["chat.send"],
      handler: async (ctx, d: { text: string }) => {
        if (ctx.playerId == null || !bridge) throw new GameError("not_allowed");
        const now = Date.now();
        const prev = lastSentBySession.get(ctx.sessionId) ?? 0;
        if (now - prev < CHAT_COOLDOWN_MS) throw new GameError("rate_limited");
        const clean = d.text.replace(/[\r\n\t]+/g, " ").trim().slice(0, 160);
        if (!clean) throw new GameError("invalid_payload");
        lastSentBySession.set(ctx.sessionId, now);

        const body = getMovement().locate(ctx.sessionId);
        const msg: ChatMessage = {
          id: `${now}-${seq++}`,
          sessionId: ctx.sessionId,
          name: bridge.playerName(ctx.sessionId) || "ชาวบ้าน",
          zone: body?.zone ?? "town-plaza",
          text: clean,
          sentAt: now,
        };
        bridge.broadcast(msg);
      },
    },
  ],
};
