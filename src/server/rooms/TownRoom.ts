import { Room, Client } from "@colyseus/core";
import { LegacyMoveInput, ServerMessages, type Ack } from "../../shared/protocol.js";
import { TownState, PlayerState } from "../../shared/state.js";
import { config } from "../core/config.js";
import { CommandQueue } from "../core/command-queue.js";
import { createDispatcher } from "../core/dispatch.js";
import type { MessageContext } from "../core/module.js";
import { RateLimiter } from "../core/rate-limit.js";
import { allMessages } from "../core/registry.js";

// คิวและ limiter ใช้ร่วมทุกห้อง — ผู้เล่นคนเดียวมีคิวเดียวแม้เปิดหลายห้อง/แท็บ
// สร้างตอนห้องแรกเปิด (หลัง registerAllModules) ไม่ใช่ตอน import
let shared: ReturnType<typeof createDispatcher> | undefined;
const dispatcher = () =>
  (shared ??= createDispatcher(allMessages(), {
    queue: new CommandQueue(config.CMD_QUEUE_MAX),
    globalLimiter: new RateLimiter({ ratePerSec: config.CMD_RATE_PER_SEC, burst: config.CMD_BURST }),
  }));

export class TownRoom extends Room<{ state: TownState }> {
  state = new TownState();
  patchRate = 50; // 20 Hz

  private ctx(client: Client): MessageContext {
    return { sessionId: client.sessionId, playerId: null }; // TODO: ผูกบัญชีหลังทำ auth (docs/tech/19 หัวข้อ 5 ข้อ 2)
  }

  onCreate() {
    // ของเก่า: client ส่งตำแหน่งเอง — รอ issue เดินแบบ server ตัดสิน (ไม่ผ่านคิว/ไม่มี ack เพราะส่งทุกเฟรม)
    this.onMessage("move", (client, raw) => {
      const parsed = LegacyMoveInput.safeParse(raw);
      const p = this.state.players.get(client.sessionId);
      if (parsed.success && p) { p.x = parsed.data.x; p.y = parsed.data.y; }
    });

    // message ของโมดูลทั้งหมด (และชื่อที่ไม่รู้จัก) เข้าทางเดียวกัน → ตอบ ack เสมอ
    this.onMessage("*", async (client, type, raw) => {
      const ack: Ack = await dispatcher().dispatch(String(type), this.ctx(client), raw);
      client.send(ServerMessages.ack, ack);
    });
  }

  onJoin(client: Client) { this.state.players.set(client.sessionId, new PlayerState()); }
  onLeave(client: Client) {
    this.state.players.delete(client.sessionId);
    dispatcher().forget(this.ctx(client));
  }
}
