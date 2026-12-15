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
import "./styles/theme.css";
import "./styles/base.css";

const wsProto = location.protocol === "https:" ? "wss" : "ws";
const host = import.meta.env.DEV ? `${location.hostname}:2567` : location.host;
const client = new Client(`${wsProto}://${host}`);

let activeRoom: Awaited<ReturnType<typeof client.joinOrCreate>> | undefined;
let currentState: LoginState = { kind: "checking" };
const authChannel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("hs_auth") : undefined;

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
  returnToLoginScene();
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

async function connectToTown(name: string, appearance: CharacterAppearance) {
  returnToLoginScene();
  renderScreen({ kind: "connecting", name, appearance });
  try {
    const room = await client.joinOrCreate("town");
    activeRoom = room;
    room.onLeave((code) => {
      if (activeRoom !== room) return;
      activeRoom = undefined;
      returnToLoginScene();
      console.warn("Town room connection ended.", { code });
      applyRoomRecovery(classifyRoomLeave(code), name, appearance);
    });
    room.onError((code, message) => {
      if (activeRoom !== room) return;
      activeRoom = undefined;
      returnToLoginScene();
      console.error("Town room error.", { code, message });
      applyRoomRecovery(classifyRoomError({ code, message }), name, appearance);
    });
    enterTownScene(room, name, appearance);
    renderScreen({ kind: "connected", name, appearance });
  } catch (error) {
    activeRoom = undefined;
    returnToLoginScene();
    console.error("Failed to connect to town room.", error);
    applyRoomRecovery(classifyRoomError(error), name, appearance);
  }
}

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: 960,
  height: 540,
  scale: { mode: Phaser.Scale.RESIZE },
  pixelArt: true,
  scene: [LoginScene, TownScene],
});

function enterTownScene(
  room: NonNullable<typeof activeRoom>,
  name: string,
  appearance: CharacterAppearance,
) {
  if (game.scene.isActive("LoginScene")) {
    game.scene.stop("LoginScene");
  }
  if (game.scene.isActive(TownScene.KEY)) {
    game.scene.stop(TownScene.KEY);
  }
  game.scene.start(TownScene.KEY, {
    room,
    localName: name,
    localAppearance: appearance,
    onZoneChange: (zone: string) => {
      if (activeRoom === room && currentState.kind === "connected") {
        renderScreen({ kind: "connected", name, appearance, zone });
      }
    },
  });
}

function returnToLoginScene() {
  if (game.scene.isActive(TownScene.KEY)) {
    game.scene.stop(TownScene.KEY);
  }
  if (!game.scene.isActive("LoginScene")) {
    game.scene.start("LoginScene");
  }
}

authChannel?.addEventListener("message", (event) => {
  if (typeof event.data === "object" && event.data !== null && "type" in event.data && event.data.type === "logout") {
    const room = activeRoom;
    activeRoom = undefined;
    returnToLoginScene();
    if (room) void room.leave();
    renderScreen({ kind: "signed-out", info: "ออกจากระบบแล้วจากแท็บอื่น" });
  }
});

void loadSession(consumeLoginNotice());
