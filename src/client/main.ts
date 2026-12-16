import Phaser from "phaser";
import { Client } from "@colyseus/sdk";
import { render, h } from "preact";
import type { StoreId } from "../shared/inventory.js";
import type { Season } from "../shared/items.js";
import type { FarmingSkillView, SkillSummaryView } from "../shared/skills.js";
import {
  AccountCode,
  FishingCatch as FishingCatchSchema,
  FishingEscaped as FishingEscapedSchema,
  FishingProgress as FishingProgressSchema,
  type Ack,
  type CharacterAppearance,
  type CharacterCreateInput,
  type ChatMessage,
  type FishingCatch,
  type FishingProgress,
} from "../shared/protocol.js";
import type { OnlinePlayerView } from "./ui/town-chat.js";
import { audioEngine } from "./game/audio-engine.js";
import {
  formatAckToast,
  type CharacterHudSnapshot,
  type FarmTileView,
  type WorldClockSnapshot,
} from "./game/game-hud-model.js";
import {
  formatTheftEndedMessage,
  theftDurationMs,
  type RaidAlertState,
  type TheftCastState,
} from "./game/crime-farm-model.js";
import type { ShopCatalogSnapshot } from "./game/economy-model.js";
import type { UpgradesSnapshot } from "../server/modules/upgrades/service.js";
import { buildNpcDialogue, type NpcDialogueView, type TownNpcId } from "./game/town-npcs.js";
import type { ActiveQuestItem, QuestsSnapshot } from "./ui/journal-modal.js";
import type { MarketSummarySnapshot } from "./ui/mailbox-modal.js";
import type { EconomyAction, TownHudToast } from "./ui/town-hud.js";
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
import { TownScene, type AdminInspectorState, type CrimeSceneEvent } from "./scenes/town-scene.js";
import type { MinimapSnapshot } from "./game/minimap-builder.js";
import {
  applyOnboardingAck,
  applyOnboardingZone,
  loadOnboardingState,
  saveOnboardingState,
  type OnboardingState,
} from "./game/onboarding-model.js";
import { LoginScreen, type LoginState } from "./ui/login-screen.js";
import { WorldHud } from "./ui/world-hud.js";
import { FishingMinigame } from "./ui/fishing-minigame.js";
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
let hudShopOpen = false;
let hudShopCatalog: ShopCatalogSnapshot | null = null;
let hudUpgrades: UpgradesSnapshot | null = null;
let hudActiveStore: { storeKind: StoreId; tileX: number; tileY: number } | null = null;
let hudBackpackOpen = false;
let hudMailboxOpen = false;
let hudMarketSummary: MarketSummarySnapshot | null = null;
let hudNpcDialogue: NpcDialogueView | null = null;
let hudNpcActiveQuest: ActiveQuestItem | null = null;
let hudNpcQuestCompletedText: string | null = null;
let hudJournalOpen = false;
let hudFarmingSkill: FarmingSkillView | null = null;
let hudAllSkills: SkillSummaryView[] = [];
let hudQuestsSnapshot: QuestsSnapshot | null = null;
let hudChatMessages: ChatMessage[] = [];
let hudOnlinePlayers: OnlinePlayerView[] = [];
let hudFrontFarmTile: FarmTileView | null = null;
let hudTheftCast: TheftCastState | null = null;
let pendingStealRequest: { targetKind: "crop" | "shippingBin"; tileX: number; tileY: number } | null = null;
let hudRaidAlert: RaidAlertState | null = null;
let hudEconomyBusy = false;
let hudEconomyFeedback: { tone: "ok" | "err"; text: string } | null = null;
let economyReqSeq = 900_000;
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
    shopOpen: hudShopOpen,
    shopCatalog: hudShopCatalog,
    upgrades: hudUpgrades,
    activeStore: hudActiveStore,
    backpackOpen: hudBackpackOpen,
    mailboxOpen: hudMailboxOpen,
    marketSummary: hudMarketSummary,
    npcDialogue: hudNpcDialogue,
    npcActiveQuest: hudNpcActiveQuest,
    npcQuestCompletedText: hudNpcQuestCompletedText,
    journalOpen: hudJournalOpen,
    farmingSkill: hudFarmingSkill,
    allSkills: hudAllSkills,
    questsSnapshot: hudQuestsSnapshot,
    chatMessages: hudChatMessages,
    onlinePlayers: hudOnlinePlayers,
    frontFarmTile: hudFrontFarmTile,
    theftCast: hudTheftCast,
    raidAlert: hudRaidAlert,
    economyBusy: hudEconomyBusy,
    economyFeedback: hudEconomyFeedback,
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
      const town = game.scene.getScene(TownScene.KEY) as TownScene | undefined;
      if (town && hudWorld) {
        const season = (hudWorld.season === "summer" || hudWorld.season === "autumn" || hudWorld.season === "winter"
          ? hudWorld.season
          : "spring") as Season;
        const weather = hudWorld.weather?.[0]?.weather ?? "sunny";
        town.setWorldAtmosphere(season, hudWorld.minuteOfDay ?? 10, weather);
      }
    }
    renderConnectedHud(name, appearance);
  } catch {
    // Non-fatal: HUD will retry on next action
  }
}

async function fetchUpgrades(name: string, appearance: CharacterAppearance) {
  try {
    const res = await fetch("/api/upgrades", { credentials: "same-origin" });
    if (res.ok) {
      hudUpgrades = (await res.json()) as UpgradesSnapshot;
      renderConnectedHud(name, appearance);
    }
  } catch {
    // Non-fatal
  }
}

async function fetchShopCatalog(name: string, appearance: CharacterAppearance) {
  try {
    const res = await fetch("/api/market/shop", { credentials: "same-origin" });
    if (!res.ok) return;
    const body = (await res.json()) as ShopCatalogSnapshot & { ok?: boolean };
    if (body.ok) {
      hudShopCatalog = {
        season: body.season,
        winterSellMultiplier: body.winterSellMultiplier,
        seeds: body.seeds,
        marketMultipliers: body.marketMultipliers,
      };
      renderConnectedHud(name, appearance);
    }
  } catch {
    // Non-fatal
  }
}

async function fetchMarketSummary(name: string, appearance: CharacterAppearance) {
  try {
    const res = await fetch("/api/market/summary", { credentials: "same-origin" });
    if (!res.ok) return;
    const body = (await res.json()) as MarketSummarySnapshot & { ok?: boolean };
    if (body.ok) {
      hudMarketSummary = {
        absence: body.absence,
        unpaidBills: body.unpaidBills,
        totalOwed: body.totalOwed,
      };
      renderConnectedHud(name, appearance);
    }
  } catch {
    // Non-fatal
  }
}

async function fetchSkillsAndQuests(name: string, appearance: CharacterAppearance) {
  try {
    const [skillsRes, questsRes] = await Promise.all([
      fetch("/api/skills", { credentials: "same-origin" }),
      fetch("/api/quests", { credentials: "same-origin" }),
    ]);
    if (skillsRes.ok) {
      const s = (await skillsRes.json()) as {
        ok?: boolean;
        farming?: FarmingSkillView;
        skills?: SkillSummaryView[];
      };
      if (s.ok && s.farming) hudFarmingSkill = s.farming;
      if (s.ok && Array.isArray(s.skills)) hudAllSkills = s.skills;
    }
    if (questsRes.ok) {
      const q = (await questsRes.json()) as QuestsSnapshot & { ok?: boolean };
      if (q.ok) hudQuestsSnapshot = { activeQuests: q.activeQuests, affinities: q.affinities };
    }
    renderConnectedHud(name, appearance);
  } catch {
    // Non-fatal
  }
}

function economyErrorText(code?: string): string {
  switch (code) {
    case "ledger.insufficient_funds": return "เงินไม่พอสำหรับรายการนี้";
    case "farm.backpack_full": return "กระเป๋าเต็มแล้ว เคลียร์ช่องก่อนนะ";
    case "farm.wrong_season": return "เมล็ดพันธุ์นี้ไม่ตรงฤดูปัจจุบัน";
    case "farm.no_item": return "ไม่พบไอเทมจำนวนนี้ในกระเป๋า";
    case "inventory.wrong_store": return "ไอเทมนี้ไม่สามารถใช้หรือขายในช่องทางนี้ได้";
    case "inventory.store_full": return "ที่เก็บเต็มแล้ว";
    default: return "ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง";
  }
}

async function handleEconomyAction(action: EconomyAction, name: string, appearance: CharacterAppearance) {
  if (action.kind === "open-shop") {
    hudActiveStore = null;
    hudBackpackOpen = false;
    hudMailboxOpen = false;
    hudNpcDialogue = null;
    hudShopOpen = true;
    hudEconomyFeedback = null;
    renderConnectedHud(name, appearance);
    await Promise.all([
      fetchShopCatalog(name, appearance),
      fetchUpgrades(name, appearance),
      refreshHudSnapshots(name, appearance),
    ]);
    return;
  }
  if (action.kind === "upgrade-tool") {
    hudEconomyBusy = true;
    hudEconomyFeedback = null;
    renderConnectedHud(name, appearance);
    try {
      const res = await fetch("/api/upgrades/tool", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: action.toolKind }),
      });
      const body = (await res.json()) as { ok?: boolean; code?: string; toTier?: string; price?: number };
      if (!res.ok || !body.ok) {
        hudEconomyFeedback = { tone: "err", text: economyErrorText(body.code) };
      } else {
        hudEconomyFeedback = {
          tone: "ok",
          text: `อัปเกรดเครื่องมือสำเร็จ! (-${(body.price ?? 0).toLocaleString("en-US")} G)`,
        };
        audioEngine.playSfx("coin");
        await Promise.all([fetchUpgrades(name, appearance), refreshHudSnapshots(name, appearance)]);
      }
    } catch {
      hudEconomyFeedback = { tone: "err", text: "อัปเกรดเครื่องมือไม่สำเร็จ ลองใหม่อีกครั้ง" };
    } finally {
      hudEconomyBusy = false;
      renderConnectedHud(name, appearance);
    }
    return;
  }
  if (action.kind === "expand-land") {
    hudEconomyBusy = true;
    hudEconomyFeedback = null;
    renderConnectedHud(name, appearance);
    try {
      const res = await fetch("/api/upgrades/land", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
      });
      const body = (await res.json()) as { ok?: boolean; code?: string; level?: number; price?: number };
      if (!res.ok || !body.ok) {
        hudEconomyFeedback = { tone: "err", text: economyErrorText(body.code) };
      } else {
        hudEconomyFeedback = {
          tone: "ok",
          text: `ปลดล็อกที่ดินขั้น ${body.level ?? ""} แล้ว! รั้วและต้นไม้ถูกรื้อออกเรียบร้อย (-${(body.price ?? 0).toLocaleString("en-US")} G)`,
        };
        audioEngine.playSfx("coin");
        await Promise.all([fetchUpgrades(name, appearance), refreshHudSnapshots(name, appearance)]);
        const town = game.scene.getScene(TownScene.KEY) as TownScene | undefined;
        void town?.refreshLandLevels();
      }
    } catch {
      hudEconomyFeedback = { tone: "err", text: "ขยายที่ดินไม่สำเร็จ ลองใหม่อีกครั้ง" };
    } finally {
      hudEconomyBusy = false;
      renderConnectedHud(name, appearance);
    }
    return;
  }
  if (action.kind === "open-backpack") {
    hudShopOpen = false;
    hudActiveStore = null;
    hudMailboxOpen = false;
    hudNpcDialogue = null;
    hudBackpackOpen = true;
    hudEconomyFeedback = null;
    renderConnectedHud(name, appearance);
    await refreshHudSnapshots(name, appearance);
    return;
  }
  if (action.kind === "eat-crop") {
    hudEconomyBusy = true;
    hudEconomyFeedback = null;
    renderConnectedHud(name, appearance);
    try {
      const res = await fetch("/api/inventory/eat", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slot: action.slot }),
      });
      const body = (await res.json()) as { ok?: boolean; code?: string; restored?: number; stamina?: number };
      if (!res.ok || !body.ok) {
        hudEconomyFeedback = { tone: "err", text: economyErrorText(body.code) };
      } else {
        hudEconomyFeedback = {
          tone: "ok",
          text: `กินผลผลิตสดแล้ว! ฟื้นพลังกาย +${body.restored ?? 0} (ตอนนี้ ${body.stamina ?? 100})`,
        };
        await refreshHudSnapshots(name, appearance);
      }
    } catch {
      hudEconomyFeedback = { tone: "err", text: "กินไอเทมไม่สำเร็จ ลองใหม่อีกครั้ง" };
    } finally {
      hudEconomyBusy = false;
      renderConnectedHud(name, appearance);
    }
    return;
  }
  if (action.kind === "send-chat" && activeRoom) {
    try {
      activeRoom.send("chat.send", { reqId: ++economyReqSeq, data: { text: action.text } });
    } catch {
      // Ignore if socket closed
    }
    return;
  }
  if (action.kind === "close-backpack") {
    hudBackpackOpen = false;
    hudEconomyFeedback = null;
    renderConnectedHud(name, appearance);
    return;
  }
  if (action.kind === "open-mailbox") {
    hudShopOpen = false;
    hudActiveStore = null;
    hudBackpackOpen = false;
    hudNpcDialogue = null;
    hudMailboxOpen = true;
    hudEconomyFeedback = null;
    renderConnectedHud(name, appearance);
    await Promise.all([fetchMarketSummary(name, appearance), refreshHudSnapshots(name, appearance)]);
    return;
  }
  if (action.kind === "close-mailbox") {
    hudMailboxOpen = false;
    hudEconomyFeedback = null;
    renderConnectedHud(name, appearance);
    return;
  }
  if (action.kind === "close-npc") {
    hudNpcDialogue = null;
    hudNpcActiveQuest = null;
    hudNpcQuestCompletedText = null;
    renderConnectedHud(name, appearance);
    return;
  }
  if (action.kind === "open-journal") {
    hudShopOpen = false;
    hudActiveStore = null;
    hudBackpackOpen = false;
    hudMailboxOpen = false;
    hudNpcDialogue = null;
    hudJournalOpen = true;
    renderConnectedHud(name, appearance);
    await Promise.all([fetchSkillsAndQuests(name, appearance), refreshHudSnapshots(name, appearance)]);
    return;
  }
  if (action.kind === "close-journal") {
    hudJournalOpen = false;
    renderConnectedHud(name, appearance);
    return;
  }
  if (action.kind === "deliver-quest") {
    hudEconomyBusy = true;
    renderConnectedHud(name, appearance);
    try {
      const res = await fetch("/api/quests/deliver", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ questId: action.questId }),
      });
      const body = (await res.json()) as { ok?: boolean; code?: string; storyDone?: string; rewardGold?: number };
      if (!res.ok || !body.ok) {
        showHudToast({ text: economyErrorText(body.code), isError: true }, name, appearance);
      } else {
        hudNpcActiveQuest = null;
        hudNpcQuestCompletedText = body.storyDone ?? "ขอบคุณมากเลยนะ!";
        audioEngine.playSfx("coin");
        showHudToast({ text: `ส่งคำขอสำเร็จ! รับ +${body.rewardGold ?? 0} G`, isError: false }, name, appearance);
        await Promise.all([refreshHudSnapshots(name, appearance), fetchSkillsAndQuests(name, appearance)]);
      }
    } catch {
      showHudToast({ text: "ส่งคำขอไม่สำเร็จ ลองใหม่อีกครั้ง", isError: true }, name, appearance);
    } finally {
      hudEconomyBusy = false;
      renderConnectedHud(name, appearance);
    }
    return;
  }
  if (action.kind === "dismiss-raid") {
    hudRaidAlert = null;
    renderConnectedHud(name, appearance);
    return;
  }
  if (action.kind === "cancel-theft" && activeRoom) {
    hudTheftCast = null;
    pendingStealRequest = null;
    renderConnectedHud(name, appearance);
    try {
      activeRoom.send("crime.stealCancel", { reqId: ++economyReqSeq, data: {} });
    } catch {
      // Ignore if socket closed
    }
    return;
  }
  if (action.kind === "make-compost" && activeRoom) {
    hudEconomyBusy = true;
    hudEconomyFeedback = null;
    renderConnectedHud(name, appearance);
    try {
      activeRoom.send("inventory.makeCompost", { reqId: ++economyReqSeq, data: { bags: action.bags } });
    } catch {
      hudEconomyBusy = false;
      hudEconomyFeedback = { tone: "err", text: "ส่งคำสั่งทำปุ๋ยหมักไม่สำเร็จ" };
      renderConnectedHud(name, appearance);
    }
    return;
  }
  if (action.kind === "pay-bill") {
    hudEconomyBusy = true;
    hudEconomyFeedback = null;
    renderConnectedHud(name, appearance);
    try {
      const res = await fetch("/api/market/pay-bill", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ billId: action.billId }),
      });
      const body = (await res.json()) as { ok?: boolean; code?: string; paidAmount?: number };
      if (!res.ok || !body.ok) {
        hudEconomyFeedback = { tone: "err", text: economyErrorText(body.code) };
      } else {
        hudEconomyFeedback = { tone: "ok", text: `ชำระบิลเรียบร้อย (-${body.paidAmount ?? 0} G)` };
        await Promise.all([fetchMarketSummary(name, appearance), refreshHudSnapshots(name, appearance)]);
      }
    } catch {
      hudEconomyFeedback = { tone: "err", text: "เชื่อมต่อระบบชำระบิลไม่ได้" };
    } finally {
      hudEconomyBusy = false;
      renderConnectedHud(name, appearance);
    }
    return;
  }
  if (action.kind === "close-shop") {
    hudShopOpen = false;
    hudEconomyFeedback = null;
    renderConnectedHud(name, appearance);
    return;
  }
  if (action.kind === "close-store") {
    hudActiveStore = null;
    hudEconomyFeedback = null;
    renderConnectedHud(name, appearance);
    return;
  }
  if (action.kind === "buy-seed") {
    hudEconomyBusy = true;
    hudEconomyFeedback = null;
    renderConnectedHud(name, appearance);
    try {
      const res = await fetch("/api/market/buy-seed", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ itemId: action.itemId, qty: action.qty }),
      });
      const body = (await res.json()) as { ok?: boolean; code?: string; totalCost?: number };
      if (!res.ok || !body.ok) {
        hudEconomyFeedback = { tone: "err", text: economyErrorText(body.code) };
      } else {
        hudEconomyFeedback = { tone: "ok", text: `ซื้อเมล็ดพันธุ์ ×${action.qty} เรียบร้อย (-${body.totalCost ?? 0} G)` };
        await refreshHudSnapshots(name, appearance);
      }
    } catch {
      hudEconomyFeedback = { tone: "err", text: "เชื่อมต่อร้านค้าไม่ได้" };
    } finally {
      hudEconomyBusy = false;
      renderConnectedHud(name, appearance);
    }
    return;
  }
  if (action.kind === "sell-crop") {
    hudEconomyBusy = true;
    hudEconomyFeedback = null;
    renderConnectedHud(name, appearance);
    try {
      const res = await fetch("/api/market/sell-crop", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slot: action.slot, itemId: action.itemId, qty: action.qty }),
      });
      const body = (await res.json()) as { ok?: boolean; code?: string; earned?: number };
      if (!res.ok || !body.ok) {
        hudEconomyFeedback = { tone: "err", text: economyErrorText(body.code) };
      } else {
        hudEconomyFeedback = { tone: "ok", text: `ขายผลผลิต ×${action.qty} ได้รับ +${body.earned ?? 0} G` };
        await Promise.all([refreshHudSnapshots(name, appearance), fetchShopCatalog(name, appearance)]);
      }
    } catch {
      hudEconomyFeedback = { tone: "err", text: "เชื่อมต่อร้านค้าไม่ได้" };
    } finally {
      hudEconomyBusy = false;
      renderConnectedHud(name, appearance);
    }
    return;
  }
  if (action.kind === "deposit" && activeRoom) {
    hudEconomyBusy = true;
    hudEconomyFeedback = null;
    renderConnectedHud(name, appearance);
    try {
      activeRoom.send("inventory.deposit", {
        reqId: ++economyReqSeq,
        data: { tileX: action.tileX, tileY: action.tileY, slot: action.slot, itemId: action.itemId, qty: action.qty },
      });
    } catch {
      hudEconomyBusy = false;
      hudEconomyFeedback = { tone: "err", text: "ส่งคำสั่งฝากของไม่สำเร็จ" };
      renderConnectedHud(name, appearance);
    }
    return;
  }
  if (action.kind === "withdraw" && activeRoom) {
    hudEconomyBusy = true;
    hudEconomyFeedback = null;
    renderConnectedHud(name, appearance);
    try {
      activeRoom.send("inventory.withdraw", {
        reqId: ++economyReqSeq,
        data: { tileX: action.tileX, tileY: action.tileY, id: action.id, qty: action.qty },
      });
    } catch {
      hudEconomyBusy = false;
      hudEconomyFeedback = { tone: "err", text: "ส่งคำสั่งถอนของไม่สำเร็จ" };
      renderConnectedHud(name, appearance);
    }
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
        else if (action.kind === "teleport" && activeRoom) {
          try {
            activeRoom.send("dev.teleport", { reqId: ++economyReqSeq, data: { zone: action.zone } });
            town.setAdminMode(false);
          } catch {
            // Ignore if socket closed
          }
        }
        else if (action.kind === "zoom") town.setAdminZoom(action.zoom);
        else if (action.kind === "overlay") town.setAdminOverlay(action.show);
        else if (action.kind === "atmosphere") town.setAtmospherePreview(action.season, action.minuteOfDay, action.weather);
        else if (action.kind === "atmosphere-reset") town.clearAtmospherePreview();
        else if (action.kind === "exit") town.setAdminMode(false);
      },
      onEconomyAction: (action) => {
        if (currentState.kind !== "connected") return;
        void handleEconomyAction(action, currentState.name, currentState.appearance);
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
  let fishingOpen = false;
  let fishingProgress: FishingProgress | null = null;
  let fishingCatchResult: FishingCatch | null = null;
  let fishingError: string | null = null;

  const sendEnvelope = (name: string, data: unknown = {}) => {
    room.send(name, { reqId: reqId++, data });
  };

  const startFishingRound = () => {
    if (!fishingZone) return;
    if (fishingZone !== "nearshore" && !boating) {
      setNotice("โซนนี้ต้องใช้เรือพาย");
      return;
    }
    fishingProgress = null;
    fishingCatchResult = null;
    fishingError = null;
    fishingOpen = true;
    renderHud();
    sendEnvelope("fishing.cast");
  };

  const closeFishing = () => {
    if (fishingProgress != null) {
      sendEnvelope("fishing.cancel");
    }
    fishingOpen = false;
    fishingProgress = null;
    fishingCatchResult = null;
    fishingError = null;
    renderHud();
  };

  const renderHud = () =>
    render(
      h(
        "div",
        null,
        h(WorldHud, {
          boating,
          atDock,
          fishingZone,
          notice: hudNotice,
          onStartFishing: startFishingRound,
        }),
        fishingOpen
          ? h(FishingMinigame, {
              zone: fishingZone || "nearshore",
              serverState: fishingProgress,
              catchResult: fishingCatchResult,
              errorText: fishingError,
              onHook: () => sendEnvelope("fishing.hook"),
              onControl: (control) => sendEnvelope("fishing.control", control),
              onRetry: startFishingRound,
              onClose: closeFishing,
            })
          : null,
      ),
      root,
    );
  const syncOwnPlayer = () => {
    const state = room.state as unknown as {
      players?: {
        get?: (key: string) => { boating?: boolean; atDock?: boolean; fishingZone?: string } | undefined;
        forEach?: (cb: (val: { name?: string; zone?: string }, key: string) => void) => void;
      };
    };
    const p = state.players?.get?.(room.sessionId);
    boating = p?.boating === true;
    atDock = p?.atDock === true;
    fishingZone = p?.fishingZone ?? "";
    const roster: OnlinePlayerView[] = [];
    state.players?.forEach?.((pl, sid) => {
      roster.push({
        sessionId: sid,
        name: pl.name || "ชาวบ้าน",
        zone: pl.zone || "town-plaza",
        isSelf: sid === room.sessionId,
      });
    });
    const prevSig = hudOnlinePlayers.map((x) => `${x.sessionId}:${x.zone}:${x.name}`).join("|");
    const nextSig = roster.map((x) => `${x.sessionId}:${x.zone}:${x.name}`).join("|");
    if (prevSig !== nextSig) {
      hudOnlinePlayers = roster;
      if (currentState.kind === "connected") {
        renderConnectedHud(currentState.name, currentState.appearance);
      }
    }
    renderHud();
  };

  let noticeTimer: number | undefined;
  const setNotice = (msg: string) => {
    hudNotice = msg;
    if (noticeTimer !== undefined) window.clearTimeout(noticeTimer);
    renderHud();
    if (msg) {
      noticeTimer = window.setTimeout(() => {
        hudNotice = "";
        renderHud();
      }, 3200);
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.repeat) return;
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (fishingOpen) return;
    if ((event.key === "f" || event.key === "F") && (boating || atDock)) {
      sendEnvelope(boating ? "boat.exit" : "boat.enter");
    } else if (event.key === " " && fishingZone && (fishingZone === "nearshore" || boating)) {
      event.preventDefault();
      startFishingRound();
    }
  };

  room.onStateChange(syncOwnPlayer);
  room.onMessage("chat.message", (p: unknown) => {
    if (typeof p === "object" && p && "id" in p && "text" in p && "sessionId" in p) {
      const msg = p as ChatMessage;
      audioEngine.playSfx("chat");
      hudChatMessages = [...hudChatMessages.slice(-39), msg];
      const town = game.scene.getScene(TownScene.KEY) as TownScene | undefined;
      town?.showSpeechBubble(msg.sessionId, msg.text);
      if (currentState.kind === "connected") {
        renderConnectedHud(currentState.name, currentState.appearance);
      }
    }
  });
  room.onMessage("fishing.progress", (payload: unknown) => {
    const parsed = FishingProgressSchema.safeParse(payload);
    if (!parsed.success) {
      console.error("Invalid fishing progress payload.", parsed.error);
      return;
    }
    fishingProgress = parsed.data;
    fishingCatchResult = null;
    fishingError = null;
    fishingOpen = true;
    renderHud();
  });
  room.onMessage("fishing.catch", (p: unknown) => {
    const parsed = FishingCatchSchema.safeParse(p);
    if (!parsed.success) {
      console.error("Invalid fishing catch payload.", parsed.error);
      return;
    }
    fishingProgress = null;
    fishingError = null;
    if (fishingOpen) {
      fishingCatchResult = parsed.data;
      renderHud();
    } else {
      setNotice(`จับได้: ${parsed.data.name} (${parsed.data.rarity}) · ${parsed.data.star}★`);
    }
    if (currentState.kind === "connected") {
      void refreshHudSnapshots(currentState.name, currentState.appearance);
    }
  });
  room.onMessage("fishing.escaped", (payload: unknown) => {
    const parsed = FishingEscapedSchema.safeParse(payload);
    if (!parsed.success) {
      console.error("Invalid fishing escape payload.", parsed.error);
      return;
    }
    fishingProgress = null;
    const reason = parsed.data.reason;
    const message = reason === "missed_hook" ? "เกี่ยวไม่ทัน ปลาหนีไปแล้ว" :
      reason === "too_slack" ? "สายหย่อนเกินไป ปลาหนีไปแล้ว" :
      reason === "line_broke" ? "สายขาด ปลาหนีไปแล้ว" :
      reason === "backpack_full" ? "กระเป๋าเต็ม รับปลาไม่ได้" :
      reason === "cancelled" ? "ยกเลิกรอบตกปลา" :
      reason === "left_zone" ? "ออกจากจุดตกปลา รอบถูกยกเลิก" :
      "ตกปลาไม่สำเร็จ";
    if (fishingOpen && reason !== "cancelled") {
      fishingError = message;
      renderHud();
    } else {
      setNotice(message);
    }
  });
  room.onMessage("ack", (ack: unknown) => {
    if (typeof ack === "object" && ack && "ok" in ack && ack.ok === false && "code" in ack) {
      const code = String(ack.code);
      if (!code.startsWith("fishing.") && !code.startsWith("boat.")) return;
      const msg = code === "fishing.boat_required" ? "โซนนี้ต้องใช้เรือพาย" :
        code === "fishing.not_in_zone" ? "อยู่ที่จุดตกปลาที่กำหนดก่อน" :
        code === "fishing.cooldown" ? "รอสักครู่ก่อนเหวี่ยงเบ็ดอีกครั้ง" :
        code === "fishing.no_pool" ? "ฤดูนี้จุดนี้ไม่มีปลาให้ตก" :
        code === "fishing.active" ? "กำลังตกปลาอยู่แล้ว" :
        code === "fishing.not_active" ? "รอบตกปลาจบไปแล้ว" :
        code === "fishing.not_biting" ? "ปลายังไม่กินเบ็ด" :
        code === "fishing.not_fighting" ? "ยังไม่ได้สู้กับปลา" :
        code === "boat.not_at_dock" ? "ขึ้น/ลงเรือได้เฉพาะที่ท่า" : code;
      if (fishingOpen && code.startsWith("fishing.")) {
        fishingProgress = null;
        fishingError = msg;
        renderHud();
      } else {
        setNotice(msg);
      }
    }
  });
  window.addEventListener("keydown", onKeyDown);
  syncOwnPlayer();
  hudCleanup = () => {
    if (noticeTimer !== undefined) window.clearTimeout(noticeTimer);
    window.removeEventListener("keydown", onKeyDown);
    render(null, root);
  };
}

async function connectToTown(name: string, appearance: CharacterAppearance) {
  returnToLoginScene();
  renderScreen({ kind: "connecting", name, appearance });
  try {
    const room = await client.joinOrCreate("town");
    activeRoom = room;
    setupWorldHud(room);
    room.onLeave((code) => {
      if (activeRoom !== room) return;
      activeRoom = undefined;
      hudCleanup?.();
      hudCleanup = undefined;
      returnToLoginScene();
      console.warn("Town room connection ended.", { code });
      applyRoomRecovery(classifyRoomLeave(code), name, appearance);
    });
    room.onError((code, message) => {
      if (activeRoom !== room) return;
      activeRoom = undefined;
      hudCleanup?.();
      hudCleanup = undefined;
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
    void fetchMarketSummary(name, appearance);
    void fetchSkillsAndQuests(name, appearance);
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
const unlockAudioOnce = () => {
  audioEngine.unlock();
};
window.addEventListener("pointerdown", unlockAudioOnce, { once: true });
window.addEventListener("keydown", unlockAudioOnce, { once: true });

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
        const town = game.scene.getScene(TownScene.KEY) as TownScene | undefined;
        if (town && hudWorld) {
          const season = (hudWorld.season === "summer" || hudWorld.season === "autumn" || hudWorld.season === "winter"
            ? hudWorld.season
            : "spring") as Season;
          const weather = hudWorld.weather?.[0]?.weather ?? "sunny";
          town.setWorldAtmosphere(season, hudWorld.minuteOfDay ?? 10, weather);
        }
        renderConnectedHud(name, appearance);
      }
    },
    onStaminaTick: () => {
      if (activeRoom === room && currentState.kind === "connected") {
        void refreshHudSnapshots(name, appearance);
    void fetchMarketSummary(name, appearance);
    void fetchSkillsAndQuests(name, appearance);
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
    onOpenStore: (target: { storeKind: StoreId; tileX: number; tileY: number }) => {
      if (activeRoom === room && currentState.kind === "connected") {
        hudShopOpen = false;
        hudActiveStore = target;
        hudEconomyFeedback = null;
        renderConnectedHud(name, appearance);
        void refreshHudSnapshots(name, appearance);
    void fetchMarketSummary(name, appearance);
    void fetchSkillsAndQuests(name, appearance);
      }
    },
    onOpenShop: () => {
      if (activeRoom === room && currentState.kind === "connected") {
        void handleEconomyAction({ kind: "open-shop" }, name, appearance);
      }
    },
    onTalkNpc: (npcId: TownNpcId) => {
      if (activeRoom === room && currentState.kind === "connected") {
        const season = (hudWorld?.season === "summer" || hudWorld?.season === "autumn" || hudWorld?.season === "winter"
          ? hudWorld.season
          : "spring") as Season;
        const todayWeather = hudWorld?.weather?.[0]?.weather ?? "sunny";
        const tomorrowWeather = hudWorld?.weather?.[1]?.weather;
        hudShopOpen = false;
        hudActiveStore = null;
        hudBackpackOpen = false;
        hudMailboxOpen = false;
        hudJournalOpen = false;
        hudNpcActiveQuest = null;
        hudNpcQuestCompletedText = null;
        hudNpcDialogue = buildNpcDialogue(npcId, { playerName: name, season, todayWeather, tomorrowWeather });
        renderConnectedHud(name, appearance);
        // Server-authoritative F10 quest card talk roll (persisted immediately if offered)
        void fetch("/api/quests/talk", {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ npcId }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((body: { ok?: boolean; kind?: string; quest?: ActiveQuestItem } | null) => {
            if (activeRoom !== room || currentState.kind !== "connected" || !hudNpcDialogue || hudNpcDialogue.npcId !== npcId) return;
            if (body?.ok && (body.kind === "offered" || body.kind === "active") && body.quest) {
              hudNpcActiveQuest = body.quest;
              renderConnectedHud(name, appearance);
              void fetchSkillsAndQuests(name, appearance);
            }
          })
          .catch(() => {});
      }
    },
    onFrontTileChange: (tile: FarmTileView | null) => {
      if (activeRoom === room && currentState.kind === "connected") {
        hudFrontFarmTile = tile;
        renderConnectedHud(name, appearance);
      }
    },
    onCrimeEvent: (ev: CrimeSceneEvent) => {
      if (activeRoom !== room || currentState.kind !== "connected") return;
      if (ev.kind === "steal-requested") {
        pendingStealRequest = { targetKind: ev.targetKind, tileX: ev.tileX, tileY: ev.tileY };
      } else if (ev.kind === "raid-alert") {
        hudRaidAlert = { zone: ev.zone, plot: ev.plot, target: ev.target, startedAtMs: Date.now() };
        renderConnectedHud(name, appearance);
      } else if (ev.kind === "raid-ended") {
        if (hudRaidAlert && hudRaidAlert.zone === ev.zone && hudRaidAlert.plot === ev.plot) {
          hudRaidAlert = null;
          renderConnectedHud(name, appearance);
        }
      } else if (ev.kind === "cast-ended") {
        hudTheftCast = null;
        pendingStealRequest = null;
        const msg = formatTheftEndedMessage(ev.reason);
        showHudToast(msg, name, appearance);
        void refreshHudSnapshots(name, appearance);
      } else if (ev.kind === "swatted") {
        hudTheftCast = null;
        pendingStealRequest = null;
        showHudToast({ text: "โดนหวดไล่! เคลื่อนไหวช้าลงชั่วคราว", isError: true }, name, appearance);
      }
    },
    onAck: (ack: Ack) => {
      if (activeRoom !== room || currentState.kind !== "connected") return;
      if (ack.name === "crime.steal") {
        if (ack.ok && pendingStealRequest) {
          hudTheftCast = {
            ...pendingStealRequest,
            startedAtMs: Date.now(),
            durationMs: theftDurationMs(pendingStealRequest.targetKind),
          };
          pendingStealRequest = null;
          renderConnectedHud(name, appearance);
        } else {
          pendingStealRequest = null;
          hudTheftCast = null;
        }
      }
      if (ack.name === "crime.swat" && ack.ok) {
        showHudToast({ text: "หวดไล่ผู้บุกรุกสำเร็จ!", isError: false }, name, appearance);
      }
      if (ack.name === "inventory.deposit" || ack.name === "inventory.withdraw" || ack.name === "inventory.makeCompost") {
        hudEconomyBusy = false;
        hudEconomyFeedback = ack.ok
          ? {
              tone: "ok",
              text:
                ack.name === "inventory.makeCompost"
                  ? "ทำปุ๋ยหมักเรียบร้อยแล้ว!"
                  : ack.name === "inventory.deposit"
                    ? "ฝากของเรียบร้อยแล้ว"
                    : "ถอนของกลับกระเป๋าแล้ว",
            }
          : { tone: "err", text: economyErrorText(ack.code) };
        renderConnectedHud(name, appearance);
      }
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
      if (ack.ok) {
        if (ack.name === "farm.till") audioEngine.playSfx("till");
        else if (ack.name === "farm.water") audioEngine.playSfx("water");
        else if (ack.name === "farm.plant" || ack.name === "farm.fertilize") audioEngine.playSfx("plant");
        else if (ack.name === "farm.harvest" || ack.name === "inventory.pickup") audioEngine.playSfx("harvest");
        else if (ack.name === "foraging.clear") {
          const held = hudCharacter?.backpack.find((b) => b.slot === selectedHotbarSlot)?.itemId ?? "";
          if (held.startsWith("tool.pickaxe.")) audioEngine.playSfx("mine");
          else if (held.startsWith("tool.scythe.")) audioEngine.playSfx("scythe");
          else audioEngine.playSfx("chop");
          const town = game.scene.getScene(TownScene.KEY) as TownScene | undefined;
          void town?.refreshWildNodes();
        }
      } else if (ack.name !== "movement.move") {
        audioEngine.playSfx("error");
      }
      if (ack.ok && ack.name !== "movement.move") {
        void refreshHudSnapshots(name, appearance);
    void fetchMarketSummary(name, appearance);
    void fetchSkillsAndQuests(name, appearance);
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
