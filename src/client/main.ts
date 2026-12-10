import Phaser from "phaser";
import { Client } from "@colyseus/sdk";
import { render, h } from "preact";

class FarmScene extends Phaser.Scene {
  async create() {
    this.add.text(16, 16, "Harvest Syndicate — scaffold", { fontSize: "16px" });
    // dev: Vite (5173) ไม่ proxy เส้นทาง matchmake/WebSocket ของ Colyseus จึงต่อ server ตรงที่ 2567; prod: เสิร์ฟพอร์ตเดียวกัน
    const wsProto = location.protocol === "https:" ? "wss" : "ws";
    const host = import.meta.env.DEV ? `${location.hostname}:2567` : location.host;
    const client = new Client(`${wsProto}://${host}`);
    try { await client.joinOrCreate("town"); } catch { /* server not running */ }
  }
}

new Phaser.Game({ type: Phaser.AUTO, parent: "game", width: 800, height: 600, pixelArt: true, scene: FarmScene });
render(h("div", null, "UI overlay (Preact)"), document.getElementById("ui")!);
