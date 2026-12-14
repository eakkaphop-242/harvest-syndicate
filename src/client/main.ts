import Phaser from "phaser";
import { Client } from "@colyseus/sdk";
import { render, h } from "preact";

const wsProto = location.protocol === "https:" ? "wss" : "ws";
const host = import.meta.env.DEV ? `${location.hostname}:2567` : location.host;
const client = new Client(`${wsProto}://${host}`);

function getUiRoot() {
  const root = document.getElementById("ui");
  if (!root) throw new Error("Missing #ui element");
  return root;
}

type ConnectionState = "connecting" | "connected" | "error";
let activeRoom: Awaited<ReturnType<typeof client.joinOrCreate>> | undefined;

function connectionErrorMessage(error: unknown) {
  if (typeof error === "object" && error !== null && "code" in error) {
    if (error.code === 4401) return "ต้องเข้าสู่ระบบก่อนเข้าเมือง";
    if (error.code === 4403) return "ต้องสร้างตัวละครก่อนเข้าเมือง";
  }
  return "เชื่อมต่อเมืองไม่ได้ ตรวจว่าเซิร์ฟเวอร์ทำงานอยู่แล้วลองอีกครั้ง";
}

function renderConnection(state: ConnectionState, roomId?: string, errorMessage?: string) {
  const messages: Record<ConnectionState, string> = {
    connecting: "กำลังเชื่อมต่อเซิร์ฟเวอร์...",
    connected: "เชื่อมต่อเมืองแล้ว",
    error: "เชื่อมต่อเมืองไม่ได้ ตรวจว่าเซิร์ฟเวอร์ทำงานอยู่แล้วลองอีกครั้ง",
  };

  render(
    h(
      "section",
      {
        role: "status",
        "aria-live": "polite",
        style: {
          backgroundColor: "#fff",
          border: "1px solid #ccc",
          borderRadius: "4px",
          color: "#222",
          fontFamily: "sans-serif",
          margin: "12px",
          padding: "12px",
          width: "fit-content",
        },
      },
      h("p", null, state === "error" ? errorMessage ?? messages.error : messages[state]),
      state === "connected" && roomId ? h("small", null, `Room: ${roomId}`) : null,
      state === "error"
        ? h("button", { type: "button", onClick: () => void connectToTown() }, "ลองเชื่อมต่ออีกครั้ง")
        : null,
    ),
    getUiRoot(),
  );
}

async function connectToTown() {
  renderConnection("connecting");
  try {
    const room = await client.joinOrCreate("town");
    activeRoom = room;
    room.onLeave(() => {
      if (activeRoom !== room) return;
      activeRoom = undefined;
      console.warn("Town room connection ended.");
      renderConnection("error");
    });
    room.onError((code, message) => {
      if (activeRoom !== room) return;
      activeRoom = undefined;
      console.error("Town room error.", { code, message });
      renderConnection("error", undefined, connectionErrorMessage({ code, message }));
    });
    renderConnection("connected", room.roomId);
  } catch (error) {
    activeRoom = undefined;
    console.error("Failed to connect to town room.", error);
    renderConnection("error", undefined, connectionErrorMessage(error));
  }
}

class FarmScene extends Phaser.Scene {
  create() {
    this.add.text(16, 16, "Harvest Syndicate — client boot", { fontSize: "16px" });
  }
}

new Phaser.Game({ type: Phaser.AUTO, parent: "game", width: 800, height: 600, pixelArt: true, scene: FarmScene });
void connectToTown();
