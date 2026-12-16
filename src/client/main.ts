import Phaser from "phaser";
import { Client } from "@colyseus/sdk";
import { render, h } from "preact";
import { AccountCode, type CharacterAppearance, type CharacterCreateInput } from "../shared/protocol.js";
import {
  accountErrorMessage,
  classifyRoomError,
  classifyRoomLeave,
  createCharacter as createCharacterAccount,
  createLocalDevSession,
  logoutSession,
  readSession,
  type RoomRecovery,
} from "./account.js";
import { LoginScene } from "./scenes/login-scene.js";
import { TownScene } from "./scenes/town-scene.js";
import { LoginScreen, type LoginState } from "./ui/login-screen.js";
import { WorldHud } from "./ui/world-hud.js";
import "./styles/theme.css";
import "./styles/base.css";

const wsProto = location.protocol === "https:" ? "wss" : "ws";
const host = import.meta.env.DEV ? `${location.hostname}:2567` : location.host;
const client = new Client(`${wsProto}://${host}`);

let activeRoom: Awaited<ReturnType<typeof client.joinOrCreate>> | undefined;
let currentState: LoginState = { kind: "checking" };
const authChannel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("hs_auth") : undefined;
let game: Phaser.Game | undefined;
let townSceneActive = false;

function showTown(room: Awaited<ReturnType<typeof client.joinOrCreate>>) {
  if (!game) throw new Error("Phaser game is not initialized");
  game.scene.stop("LoginScene");
  game.scene.start("TownScene", { state: room.state, sessionId: room.sessionId });
  townSceneActive = true;
}

function hideTown() {
  if (!game || !townSceneActive) return;
  game.scene.stop("TownScene");
  game.scene.start("LoginScene");
  townSceneActive = false;
}

function consumeLoginNotice() {
  const url = new URL(location.href);
  const value = url.searchParams.get("login_error");
  if (!value) return undefined;
  url.searchParams.delete("login_error");
  history.replaceState(null, "", url);
  const code = AccountCode.safeParse(value);
  return accountErrorMessage(code.success ? code.data : "account.google_failed");
}

function applyRoomRecovery(recovery: RoomRecovery, name: string, appearance: CharacterAppearance) {
  if (recovery.kind === "signed-out") {
    renderScreen({ kind: "signed-out", error: recovery.message });
    return;
  }
  if (recovery.kind === "needs-character") {
    renderScreen({ kind: "needs-character", error: recovery.message });
    return;
  }
  renderScreen({
    kind: "connection-error",
    name,
    appearance,
    error: recovery.message,
    replaced: recovery.replaced,
    allowRetry: recovery.allowRetry,
  });
}

function renderScreen(state: LoginState) {
  currentState = state;
  const uiRoot = document.getElementById("ui");
  if (!uiRoot) throw new Error("Missing #ui element");
  if (state.kind === "connected") {
    render(null, uiRoot);
    return;
  }
  render(
    h(LoginScreen, {
      state,
      showDevLogin: import.meta.env.DEV,
      onGoogleLogin: beginGoogleLogin,
      onDevLogin: () => void beginDevLogin(),
      onCreateCharacter: (input) => void beginCharacterCreation(input),
      onRetrySession: () => void loadSession(),
      onRetryConnection: (name, appearance) => void connectToTown(name, appearance),
      onLogout: () => void beginLogout(),
    }),
    uiRoot,
  );
}

async function loadSession(notice?: string) {
  renderScreen({ kind: "checking", notice });
  try {
    const session = await readSession();
    if (session.kind === "signed-out") {
      renderScreen({ kind: "signed-out", notice });
      return;
    }
    if (session.kind === "error") {
      renderScreen({ kind: "session-error", error: accountErrorMessage(session.code), notice });
      return;
    }
    if (!session.character) {
      renderScreen({ kind: "needs-character", notice });
      return;
    }
    await connectToTown(session.character.name, session.character.appearance);
  } catch (error) {
    console.error("Could not check account session.", error);
    renderScreen({ kind: "session-error", error: "เชื่อมต่อบริการบัญชีไม่ได้ ตรวจสอบเซิร์ฟเวอร์แล้วลองอีกครั้ง", notice });
  }
}
hideTown();

function beginGoogleLogin() {
  renderScreen({ kind: "checking" });
  window.location.assign("/api/auth/google");
}

async function beginDevLogin() {
  renderScreen({ kind: "checking" });
  try {
    const result = await createLocalDevSession();
    if (result.kind === "error") {
      renderScreen({ kind: "signed-out", error: result.code ? accountErrorMessage(result.code) : "เปิด dev login ไม่ได้ ลองรัน pnpm dev" });
      return;
    }
    await loadSession();
  } catch (error) {
    console.error("Local dev login failed.", error);
    renderScreen({ kind: "signed-out", error: "เปิด dev login ไม่ได้ ลองรัน pnpm dev" });
  }
}

async function beginLogout() {
  const previous = currentState;
  const room = activeRoom;
  activeRoom = undefined;
  hudCleanup?.();
  hudCleanup = undefined;
  renderScreen({ kind: "checking", label: "กำลังออกจากระบบ..." });
  if (room) {
    try {
      await room.leave();
    } catch (error) {
      console.warn("Could not leave town room cleanly during logout.", error);
    }
  }
  try {
    const result = await logoutSession();
    if (result.kind === "ok") {
      authChannel?.postMessage({ type: "logout" });
      renderScreen({ kind: "signed-out", info: "ออกจากระบบแล้ว" });
      return;
    }
    const message = accountErrorMessage(result.code);
    restoreAfterLogoutFailure(previous, message);
  } catch (error) {
    console.error("Logout failed.", error);
    restoreAfterLogoutFailure(previous, "ออกจากระบบไม่สำเร็จ ตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง");
  }
}

function restoreAfterLogoutFailure(previous: LoginState, error: string) {
  if (previous.kind === "needs-character") {
    renderScreen({ kind: "needs-character", error });
    return;
  }
  if (previous.kind === "connected" || previous.kind === "connecting" || previous.kind === "connection-error") {
    renderScreen({
      kind: "connection-error",
      name: previous.name,
      appearance: previous.appearance,
      error,
      allowRetry: true,
    });
    return;
  }
  renderScreen({ kind: "session-error", error });
}

async function beginCharacterCreation(input: CharacterCreateInput) {
  renderScreen({ kind: "needs-character", submitting: true });
  try {
    const result = await createCharacterAccount(input);
    if (result.kind === "error") {
      if (result.code === "account.has_character") {
        await loadSession();
        return;
      }
      if (result.code === "account.unauthenticated") {
        renderScreen({ kind: "signed-out", error: accountErrorMessage(result.code) });
        return;
      }
      renderScreen({ kind: "needs-character", error: accountErrorMessage(result.code) });
      return;
    }
    await loadSession();
  } catch (error) {
    console.error("Character creation failed.", error);
    renderScreen({ kind: "needs-character", error: "สร้างตัวละครไม่สำเร็จ ตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง" });
  }
}

let hudCleanup: (() => void) | undefined;
let hudNotice = "";

function setupWorldHud(room: Awaited<ReturnType<typeof client.joinOrCreate>>) {
  hudCleanup?.();
  const root = document.getElementById("world-hud");
  if (!root) throw new Error("Missing #world-hud element");
  let reqId = 1;
  let boating = false;
  let atDock = false;
  let fishingZone = "";

  const renderHud = () => render(h(WorldHud, {
    boating,
    atDock,
    fishingZone,
    notice: hudNotice,
    onLogout: () => void beginLogout(),
  }), root);
  const sendEnvelope = (name: string, data: unknown = {}) => {
    room.send(name, { reqId: reqId++, data });
  };
  const syncOwnPlayer = () => {
    const state = room.state as unknown as {
      players?: { get?: (key: string) => { boating?: boolean; atDock?: boolean; fishingZone?: string } | undefined };
    };
    const p = state.players?.get?.(room.sessionId);
    boating = p?.boating === true;
    atDock = p?.atDock === true;
    fishingZone = p?.fishingZone ?? "";
    renderHud();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.repeat) return;
    const move: Record<string, [number, number]> = {
      ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
      ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
      ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
      ArrowRight: [1, 0], d: [1, 0], D: [1, 0],
    };
    if (move[event.key]) {
      const [dx, dy] = move[event.key];
      sendEnvelope("movement.move", { dx, dy });
      event.preventDefault();
    } else if (event.key === "e" || event.key === "E") {
      sendEnvelope(boating ? "boat.exit" : "boat.enter");
    } else if (event.key === " " && boating) {
      sendEnvelope("fishing.cast");
      hudNotice = "กำลังตรวจจุดตกปลา...";
      renderHud();
    }
  };
  const onKeyUp = (event: KeyboardEvent) => {
    if (event.key === "ArrowUp" || event.key === "ArrowDown" || event.key === "ArrowLeft" || event.key === "ArrowRight" ||
      event.key.toLowerCase() === "w" || event.key.toLowerCase() === "a" || event.key.toLowerCase() === "s" || event.key.toLowerCase() === "d") {
      sendEnvelope("movement.move", { dx: 0, dy: 0 });
    }
  };

  room.onStateChange(syncOwnPlayer);
  room.onMessage("fishing.catch", (p: unknown) => {
    if (typeof p === "object" && p && "name" in p) {
      hudNotice = `จับได้: ${String(p.name)}${"rarity" in p ? ` (${String(p.rarity)})` : ""}`;
      renderHud();
    }
  });
  room.onMessage("ack", (ack: unknown) => {
    if (typeof ack === "object" && ack && "ok" in ack && ack.ok === false && "code" in ack) {
      const code = String(ack.code);
      hudNotice = code === "fishing.boat_required" ? "โซนนี้ต้องใช้เรือพาย" :
        code === "fishing.not_in_zone" ? "อยู่ที่จุดตกปลาที่กำหนดก่อน" :
        code === "boat.not_at_dock" ? "ขึ้น/ลงเรือได้เฉพาะที่ท่า" : code;
      renderHud();
    }
  });
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  syncOwnPlayer();
  hudCleanup = () => {
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    render(null, root);
  };
}

async function connectToTown(name: string, appearance: CharacterAppearance) {
  renderScreen({ kind: "connecting", name, appearance });
  try {
    const room = await client.joinOrCreate("town");
    activeRoom = room;
    showTown(room);
    setupWorldHud(room);
    room.onLeave((code) => {
      if (activeRoom !== room) return;
      activeRoom = undefined;
      hudCleanup?.();
      hudCleanup = undefined;
      hideTown();
      console.warn("Town room connection ended.", { code });
      applyRoomRecovery(classifyRoomLeave(code), name, appearance);
    });
    room.onError((code, message) => {
      if (activeRoom !== room) return;
      activeRoom = undefined;
      hudCleanup?.();
      hudCleanup = undefined;
      hideTown();
      console.error("Town room error.", { code, message });
      applyRoomRecovery(classifyRoomError({ code, message }), name, appearance);
    });
    renderScreen({ kind: "connected", name, appearance });
  } catch (error) {
    activeRoom = undefined;
    console.error("Failed to connect to town room.", error);
    applyRoomRecovery(classifyRoomError(error), name, appearance);
  }
}

game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: 960,
  height: 540,
  scale: { mode: Phaser.Scale.RESIZE },
  pixelArt: true,
  scene: [LoginScene, TownScene],
});

authChannel?.addEventListener("message", (event) => {
  if (typeof event.data === "object" && event.data !== null && "type" in event.data && event.data.type === "logout") {
    const room = activeRoom;
    activeRoom = undefined;
    if (room) void room.leave();
    hudCleanup?.();
    hudCleanup = undefined;
    hideTown();
    renderScreen({ kind: "signed-out", info: "ออกจากระบบแล้วจากแท็บอื่น" });
  }
});

void loadSession(consumeLoginNotice());
