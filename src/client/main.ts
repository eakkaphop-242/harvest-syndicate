import Phaser from "phaser";
import { Client } from "@colyseus/sdk";
import { render, h } from "preact";
import { AccountCode, type Ack, type CharacterAppearance, type CharacterCreateInput } from "../shared/protocol.js";
import {
  formatAckToast,
  type CharacterHudSnapshot,
  type WorldClockSnapshot,
} from "./game/game-hud-model.js";
import type { TownHudToast } from "./ui/town-hud.js";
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
import { TownScene, type AdminInspectorState } from "./scenes/town-scene.js";
import type { MinimapSnapshot } from "./game/minimap-builder.js";
import {
  applyOnboardingAck,
  applyOnboardingZone,
  loadOnboardingState,
  saveOnboardingState,
  type OnboardingState,
} from "./game/onboarding-model.js";
import { LoginScreen, type LoginState } from "./ui/login-screen.js";
import "./styles/theme.css";
import "./styles/base.css";

const wsProto = location.protocol === "https:" ? "wss" : "ws";
const host = import.meta.env.DEV ? `${location.hostname}:2567` : location.host;
const client = new Client(`${wsProto}://${host}`);

let activeRoom: Awaited<ReturnType<typeof client.joinOrCreate>> | undefined;
let currentState: LoginState = { kind: "checking" };
let selectedHotbarSlot = 0;
let hudCharacter: CharacterHudSnapshot | null = null;
let hudWorld: WorldClockSnapshot | null = null;
let hudZone = "";
let hudToast: TownHudToast | null = null;
let hudMinimap: MinimapSnapshot | null = null;
let hudAdminState: AdminInspectorState | null = null;
let hudOnboarding: OnboardingState | null = null;
let hudWorldReady = false;
let worldReadyFallbackTimer: number | undefined;
let toastTimer: number | undefined;
const authChannel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("hs_auth") : undefined;

function renderConnectedHud(name: string, appearance: CharacterAppearance) {
  if (currentState.kind !== "connected") return;
  renderScreen({
    kind: "connected",
    name,
    appearance,
    zone: hudZone,
    character: hudCharacter,
    world: hudWorld,
    selectedSlot: selectedHotbarSlot,
    toast: hudToast,
    minimap: hudMinimap,
    adminState: hudAdminState,
    onboarding: hudOnboarding,
    worldReady: hudWorldReady,
  });
}

function showHudToast(toast: TownHudToast, name: string, appearance: CharacterAppearance) {
  hudToast = toast;
  if (toastTimer !== undefined) window.clearTimeout(toastTimer);
  renderConnectedHud(name, appearance);
  toastTimer = window.setTimeout(() => {
    hudToast = null;
    renderConnectedHud(name, appearance);
  }, 2400);
}

async function refreshHudSnapshots(name: string, appearance: CharacterAppearance) {
  try {
    const [charRes, worldRes] = await Promise.all([
      fetch("/api/character", { credentials: "same-origin" }),
      fetch("/api/world", { credentials: "same-origin" }),
    ]);
    if (charRes.ok) {
      const body = (await charRes.json()) as { ok?: boolean; character?: CharacterHudSnapshot };
      if (body.ok && body.character) hudCharacter = body.character;
    }
    if (worldRes.ok) {
      hudWorld = (await worldRes.json()) as WorldClockSnapshot;
    }
    renderConnectedHud(name, appearance);
  } catch {
    // Non-fatal: HUD will retry on next action
  }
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
  render(
    h(LoginScreen, {
      state,
      showDevLogin: import.meta.env.DEV,
      onGoogleLogin: beginGoogleLogin,
      onDevLogin: () => void beginDevLogin(),
      onCreateCharacter: (input) => void beginCharacterCreation(input),
      onRetrySession: () => void loadSession(),
      onRetryConnection: (name, appearance) => void connectToTown(name, appearance),
      onSelectHotbarSlot: (slot) => {
        selectedHotbarSlot = slot;
        if (currentState.kind === "connected") {
          renderConnectedHud(currentState.name, currentState.appearance);
        }
      },
      onAdminAction: (action) => {
        const town = game.scene.getScene(TownScene.KEY) as TownScene | undefined;
        if (!town) return;
        if (action.kind === "zone") void town.adminInspectZone(action.zone);
        else if (action.kind === "zoom") town.setAdminZoom(action.zoom);
        else if (action.kind === "overlay") town.setAdminOverlay(action.show);
        else if (action.kind === "exit") town.setAdminMode(false);
      },
      onOnboardingAction: (action) => {
        if (currentState.kind !== "connected" || !hudOnboarding) return;
        if (action.kind === "complete-intro") {
          hudOnboarding = { ...hudOnboarding, introDone: true };
        } else if (action.kind === "toggle-collapse") {
          hudOnboarding = { ...hudOnboarding, checklistCollapsed: !hudOnboarding.checklistCollapsed };
        } else if (action.kind === "dismiss-checklist") {
          hudOnboarding = { ...hudOnboarding, checklistDismissed: true };
        } else if (action.kind === "replay-intro") {
          hudOnboarding = { ...hudOnboarding, introDone: false, checklistDismissed: false, checklistCollapsed: false };
        }
        saveOnboardingState(currentState.name, hudOnboarding);
        renderConnectedHud(currentState.name, currentState.appearance);
      },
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
    hudZone = "";
    hudToast = null;
    hudOnboarding = loadOnboardingState(name);
    hudWorldReady = false;
    if (worldReadyFallbackTimer !== undefined) window.clearTimeout(worldReadyFallbackTimer);
    worldReadyFallbackTimer = window.setTimeout(() => {
      if (activeRoom === room && currentState.kind === "connected" && !hudWorldReady) {
        hudWorldReady = true;
        renderConnectedHud(name, appearance);
      }
    }, 6_000);
    enterTownScene(room, name, appearance);
    renderScreen({
      kind: "connected",
      name,
      appearance,
      zone: hudZone,
      character: hudCharacter,
      world: hudWorld,
      selectedSlot: selectedHotbarSlot,
      toast: null,
      onboarding: hudOnboarding,
      worldReady: false,
    });
    void refreshHudSnapshots(name, appearance);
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
  backgroundColor: "#6a9453",
  scale: { mode: Phaser.Scale.RESIZE },
  pixelArt: true,
  render: {
    pixelArt: true,
    antialias: false,
    roundPixels: true,
    preserveDrawingBuffer: true,
    powerPreference: "high-performance",
  },
  scene: [LoginScene, TownScene],
});

let lastTownSession: { room: NonNullable<typeof activeRoom>; name: string; appearance: CharacterAppearance } | null = null;

function resumeCanvasRendering() {
  game.loop.wake();
  game.scale.refresh();
  if (game.scene.isActive(TownScene.KEY)) {
    const town = game.scene.getScene(TownScene.KEY) as TownScene | undefined;
    town?.handleVisibilityResume();
  }
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    resumeCanvasRendering();
  }
});
window.addEventListener("focus", () => {
  resumeCanvasRendering();
});

game.events.once(Phaser.Core.Events.READY, () => {
  const canvas = game.canvas;
  if (!canvas) return;
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    game.scale.refresh();
    if (lastTownSession && activeRoom === lastTownSession.room && currentState.kind === "connected") {
      enterTownScene(lastTownSession.room, lastTownSession.name, lastTownSession.appearance);
    } else if (game.scene.isActive("LoginScene")) {
      game.scene.start("LoginScene");
    }
  });
});

function enterTownScene(
  room: NonNullable<typeof activeRoom>,
  name: string,
  appearance: CharacterAppearance,
) {
  lastTownSession = { room, name, appearance };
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
    getSelectedItemId: () => {
      const slotEntry = hudCharacter?.backpack.find((b) => b.slot === selectedHotbarSlot);
      return slotEntry?.itemId ?? null;
    },
    onZoneChange: (zone: string) => {
      if (activeRoom === room && currentState.kind === "connected") {
        const prevZone = hudZone;
        hudZone = zone;
        if (hudOnboarding) {
          const next = applyOnboardingZone(hudOnboarding, zone, prevZone);
          if (next !== hudOnboarding) {
            hudOnboarding = next;
            saveOnboardingState(name, next);
          }
        }
        renderConnectedHud(name, appearance);
      }
    },
    onReady: () => {
      if (activeRoom === room && currentState.kind === "connected" && !hudWorldReady) {
        if (worldReadyFallbackTimer !== undefined) {
          window.clearTimeout(worldReadyFallbackTimer);
          worldReadyFallbackTimer = undefined;
        }
        hudWorldReady = true;
        renderConnectedHud(name, appearance);
      }
    },
    onStaminaTick: () => {
      if (activeRoom === room && currentState.kind === "connected") {
        void refreshHudSnapshots(name, appearance);
      }
    },
    onMinimapUpdate: (snap: MinimapSnapshot) => {
      if (activeRoom === room && currentState.kind === "connected") {
        hudMinimap = snap;
        renderConnectedHud(name, appearance);
      }
    },
    onAdminStateChange: (state: AdminInspectorState) => {
      if (activeRoom === room && currentState.kind === "connected") {
        hudAdminState = state;
        renderConnectedHud(name, appearance);
      }
    },
    onHotbarWheel: (delta: -1 | 1) => {
      if (activeRoom === room && currentState.kind === "connected") {
        selectedHotbarSlot = (selectedHotbarSlot + delta + 10) % 10;
        renderConnectedHud(name, appearance);
      }
    },
    onAck: (ack: Ack) => {
      if (activeRoom !== room || currentState.kind !== "connected") return;
      if (hudOnboarding) {
        const next = applyOnboardingAck(hudOnboarding, ack);
        if (next !== hudOnboarding) {
          hudOnboarding = next;
          saveOnboardingState(name, next);
          renderConnectedHud(name, appearance);
        }
      }
      const toast = formatAckToast(ack);
      if (toast) showHudToast(toast, name, appearance);
      if (ack.ok && ack.name !== "movement.move") {
        void refreshHudSnapshots(name, appearance);
      }
    },
  });
}

function returnToLoginScene() {
  lastTownSession = null;
  if (worldReadyFallbackTimer !== undefined) {
    window.clearTimeout(worldReadyFallbackTimer);
    worldReadyFallbackTimer = undefined;
  }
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
