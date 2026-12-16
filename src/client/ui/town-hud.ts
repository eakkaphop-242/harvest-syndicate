import { h } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { StoreId } from "../../shared/inventory.js";
import type { Season } from "../../shared/items.js";
import type { FarmingSkillView, SkillSummaryView } from "../../shared/skills.js";
import type { ChatMessage } from "../../shared/protocol.js";
import { formatZoneLabel, type AdminInspectorState } from "../scenes/town-scene.js";
import type { MinimapSnapshot } from "../game/minimap-builder.js";
import type { OnboardingState } from "../game/onboarding-model.js";
import { audioEngine, type AudioSettings } from "../game/audio-engine.js";
import { computeAtmosphere, type ShopCatalogSnapshot } from "../game/economy-model.js";
import { buildCropInspector, type RaidAlertState, type TheftCastState } from "../game/crime-farm-model.js";
import type { NpcDialogueView } from "../game/town-npcs.js";
import { MintIntroOverlay, StarterChecklistWidget } from "./onboarding-overlay.js";
import { BackpackModal } from "./backpack-modal.js";
import { CropInspectorPill, RaidAlertBanner, TheftCastBar } from "./crime-farm-overlays.js";
import { JournalModal, type ActiveQuestItem, type QuestsSnapshot } from "./journal-modal.js";
import { MailboxModal, type MarketSummarySnapshot } from "./mailbox-modal.js";
import { NpcDialogueModal } from "./npc-dialogue-modal.js";
import type { ToolKind } from "../../shared/upgrades.js";
import type { UpgradesSnapshot } from "../../server/modules/upgrades/service.js";
import { ShopModal } from "./shop-modal.js";
import { StorageModal } from "./storage-modal.js";
import { TownChat, type OnlinePlayerView } from "./town-chat.js";
import {
  describeItem,
  type CharacterHudSnapshot,
  type FarmTileView,
  type WorldClockSnapshot,
} from "../game/game-hud-model.js";
import "./town-hud.css";

export type TownHudToast = { text: string; isError: boolean };

export type OnboardingAction =
  | { kind: "complete-intro" }
  | { kind: "toggle-collapse" }
  | { kind: "dismiss-checklist" }
  | { kind: "replay-intro" };

export type EconomyAction =
  | { kind: "open-shop" }
  | { kind: "close-shop" }
  | { kind: "buy-seed"; itemId: string; qty: number }
  | { kind: "sell-crop"; slot: number; itemId: string; qty: number }
  | { kind: "upgrade-tool"; toolKind: ToolKind }
  | { kind: "expand-land" }
  | { kind: "close-store" }
  | { kind: "deposit"; storeKind: StoreId; tileX: number; tileY: number; slot: number; itemId: string; qty: number }
  | { kind: "withdraw"; storeKind: StoreId; tileX: number; tileY: number; id: number; qty: number }
  | { kind: "open-backpack" }
  | { kind: "close-backpack" }
  | { kind: "make-compost"; bags: number }
  | { kind: "eat-crop"; slot: number }
  | { kind: "send-chat"; text: string }
  | { kind: "open-mailbox" }
  | { kind: "close-mailbox" }
  | { kind: "pay-bill"; billId: number }
  | { kind: "close-npc" }
  | { kind: "open-journal" }
  | { kind: "close-journal" }
  | { kind: "deliver-quest"; questId: number }
  | { kind: "cancel-theft" }
  | { kind: "dismiss-raid" };

export type AdminAction =
  | { kind: "zone"; zone: string }
  | { kind: "teleport"; zone: string }
  | { kind: "zoom"; zoom: number }
  | { kind: "overlay"; show: boolean }
  | { kind: "atmosphere"; season: Season; minuteOfDay: number; weather: string }
  | { kind: "atmosphere-reset" }
  | { kind: "exit" };

type TownHudProps = {
  name: string;
  zone: string;
  character: CharacterHudSnapshot | null;
  world: WorldClockSnapshot | null;
  selectedSlot: number;
  toast: TownHudToast | null;
  minimap?: MinimapSnapshot | null;
  adminState?: AdminInspectorState | null;
  onboarding?: OnboardingState | null;
  onOnboardingAction?: (action: OnboardingAction) => void;
  shopOpen?: boolean;
  shopCatalog?: ShopCatalogSnapshot | null;
  upgrades?: UpgradesSnapshot | null;
  activeStore?: { storeKind: StoreId; tileX: number; tileY: number } | null;
  backpackOpen?: boolean;
  mailboxOpen?: boolean;
  marketSummary?: MarketSummarySnapshot | null;
  npcDialogue?: NpcDialogueView | null;
  npcActiveQuest?: ActiveQuestItem | null;
  npcQuestCompletedText?: string | null;
  journalOpen?: boolean;
  farmingSkill?: FarmingSkillView | null;
  allSkills?: readonly SkillSummaryView[];
  questsSnapshot?: QuestsSnapshot | null;
  chatMessages?: readonly ChatMessage[];
  onlinePlayers?: readonly OnlinePlayerView[];
  frontFarmTile?: FarmTileView | null;
  theftCast?: TheftCastState | null;
  raidAlert?: RaidAlertState | null;
  economyBusy?: boolean;
  economyFeedback?: { tone: "ok" | "err"; text: string } | null;
  onEconomyAction?: (action: EconomyAction) => void;
  onAdminAction?: (action: AdminAction) => void;
  worldReady?: boolean;
  onSelectSlot: (slot: number) => void;
  onLogout: () => void;
};

const HOTBAR_SLOTS = 10;

const SEASON_TH: Record<string, string> = {
  spring: "ใบไม้ผลิ",
  summer: "ฤดูร้อน",
  autumn: "ใบไม้ร่วง",
  fall: "ใบไม้ร่วง",
  winter: "ฤดูหนาว",
};

const SEASON_COL: Record<string, number> = {
  spring: 0,
  summer: 1,
  autumn: 2,
  fall: 2,
  winter: 3,
};

const WEATHER_META: Record<string, { label: string; col: number }> = {
  sunny: { label: "แดดออก", col: 0 },
  rain: { label: "ฝนตก", col: 1 },
  storm: { label: "พายุ", col: 2 },
  snow: { label: "หิมะตก", col: 3 },
};

type MapZoneNode = {
  id: string;
  aliases?: readonly string[];
  label: string;
  sub: string;
  pinX: number; // % on world-map-art.webp
  pinY: number;
  markerX: number; // % where chibi head + "คุณอยู่ที่นี่" lands
  markerY: number;
};

// Matches illustrated pixel-art regional map & public/game/maps/town.world topology
const WORLD_MAP_NODES: MapZoneNode[] = [
  { id: "mountain", aliases: ["town-mountain"], label: "ภูเขา", sub: "เหมือง · บ่อน้ำพุร้อน", pinX: 18, pinY: 16, markerX: 15, markerY: 31 },
  { id: "town-civic", label: "ย่านศาลากลาง", sub: "ศาลากลาง · สถานีตำรวจ", pinX: 46, pinY: 20, markerX: 40, markerY: 31 },
  { id: "town-plaza", label: "จัตุรัสกลางเมือง", sub: "ร้านเมล็ด · ช่างไม้ · ร้านค้า", pinX: 39, pinY: 60, markerX: 40, markerY: 50 },
  { id: "farm-lane-1", label: "ซอยฟาร์ม 1", sub: "บ้านและแปลงผักของคุณ", pinX: 85, pinY: 52, markerX: 74, markerY: 44 },
  { id: "beach", aliases: ["town-beach"], label: "ชายหาด", sub: "ตกปลา · เก็บเปลือกหอย", pinX: 15, pinY: 71, markerX: 16, markerY: 81 },
  { id: "town-docks", aliases: ["town-harbor"], label: "ท่าเรือ", sub: "เรือพาย · ส่งสินค้า", pinX: 44, pinY: 89, markerX: 45, markerY: 79 },
];

export function TownHud({
  name,
  zone,
  character,
  world,
  selectedSlot,
  toast,
  minimap = null,
  adminState = null,
  onboarding = null,
  onOnboardingAction,
  shopOpen = false,
  shopCatalog = null,
  upgrades = null,
  activeStore = null,
  backpackOpen = false,
  mailboxOpen = false,
  marketSummary = null,
  npcDialogue = null,
  npcActiveQuest = null,
  npcQuestCompletedText = null,
  journalOpen = false,
  farmingSkill = null,
  allSkills = [],
  questsSnapshot = null,
  chatMessages = [],
  onlinePlayers = [],
  frontFarmTile = null,
  theftCast = null,
  raidAlert = null,
  economyBusy = false,
  economyFeedback = null,
  onEconomyAction,
  onAdminAction,
  worldReady = true,
  onSelectSlot,
  onLogout,
}: TownHudProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() => audioEngine.getSettings());
  const [mapOpen, setMapOpen] = useState(false);
  const [seasonBanner, setSeasonBanner] = useState<string | null>(null);
  const [lastSeenSeason, setLastSeenSeason] = useState<string | null>(null);

  useEffect(() => {
    const cur = world?.season;
    if (!cur) return;
    if (lastSeenSeason && lastSeenSeason !== cur) {
      setSeasonBanner(SEASON_TH[cur] ?? cur);
      const t = window.setTimeout(() => setSeasonBanner(null), 2600);
      setLastSeenSeason(cur);
      return () => window.clearTimeout(t);
    }
    if (!lastSeenSeason) setLastSeenSeason(cur);
  }, [world?.season, lastSeenSeason]);
  const [showControlsHint, setShowControlsHint] = useState(true);
  const [showMinimap, setShowMinimap] = useState(true);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "Escape") {
        if (npcDialogue) {
          onEconomyAction?.({ kind: "close-npc" });
          return;
        }
        if (shopOpen) {
          onEconomyAction?.({ kind: "close-shop" });
          return;
        }
        if (backpackOpen) {
          onEconomyAction?.({ kind: "close-backpack" });
          return;
        }
        if (mailboxOpen) {
          onEconomyAction?.({ kind: "close-mailbox" });
          return;
        }
        if (journalOpen) {
          onEconomyAction?.({ kind: "close-journal" });
          return;
        }
        if (activeStore) {
          onEconomyAction?.({ kind: "close-store" });
          return;
        }
        if (mapOpen) {
          setMapOpen(false);
        } else {
          setMenuOpen((prev) => !prev);
        }
        return;
      }
      if (e.key === "i" || e.key === "I") {
        setMenuOpen(false);
        setMapOpen(false);
        onEconomyAction?.({ kind: backpackOpen ? "close-backpack" : "open-backpack" });
        return;
      }
      if (e.key === "l" || e.key === "L") {
        setMenuOpen(false);
        setMapOpen(false);
        onEconomyAction?.({ kind: mailboxOpen ? "close-mailbox" : "open-mailbox" });
        return;
      }
      if (e.key === "j" || e.key === "J") {
        setMenuOpen(false);
        setMapOpen(false);
        onEconomyAction?.({ kind: journalOpen ? "close-journal" : "open-journal" });
        return;
      }
      if (e.key === "m" || e.key === "M") {
        setMenuOpen(false);
        setMapOpen((prev) => !prev);
        return;
      }
      if (menuOpen || mapOpen || shopOpen || activeStore || backpackOpen || mailboxOpen || journalOpen || npcDialogue) return;
      if (e.key >= "1" && e.key <= "9") {
        onSelectSlot(Number(e.key) - 1);
      } else if (e.key === "0") {
        onSelectSlot(9);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onSelectSlot, onEconomyAction, menuOpen, mapOpen, shopOpen, activeStore, backpackOpen, mailboxOpen, journalOpen, npcDialogue]);

  const bySlot = new Map((character?.backpack ?? []).map((b) => [b.slot, b]));
  const selectedItem = bySlot.get(selectedSlot);
  const selectedInfo = selectedItem ? describeItem(selectedItem.itemId) : null;

  const staminaCur = character?.stamina.current ?? 100;
  const staminaMax = Math.max(1, character?.stamina.max ?? 100);
  const staminaPct = Math.max(0, Math.min(100, Math.round((staminaCur / staminaMax) * 100)));
  const staminaTone = staminaPct <= 25 ? "is-low" : staminaPct <= 50 ? "is-mid" : "is-high";

  const seasonLabel = world ? (SEASON_TH[world.season] ?? world.season) : "ใบไม้ผลิ";
  const seasonCol = world ? (SEASON_COL[world.season] ?? 0) : 0;
  const dayNum = world?.dayOfMonth ?? world?.dayInSeason ?? 1;
  const dayLabel = `วันที่ ${dayNum}`;
  const yearNum = world?.year ?? 1;
  const dateCompactLabel = `วันที่ ${dayNum} • ปี ${yearNum}`;
  const todayWeatherCode = world?.weather?.[0]?.weather ?? "sunny";
  const weatherMeta = WEATHER_META[todayWeatherCode] ?? WEATHER_META.sunny;
  const seasonKey = (world?.season === "summer" || world?.season === "autumn" || world?.season === "winter" ? world.season : "spring") as Season;
  const atmos = computeAtmosphere(seasonKey, world?.minuteOfDay ?? 10, todayWeatherCode);
  const zoneLabel = formatZoneLabel(zone);
  const cashFormatted = (character?.cash ?? 0).toLocaleString("th-TH");
  const unpaidBillCount = marketSummary?.unpaidBills.length ?? 0;
  const activeQuestCount = questsSnapshot?.activeQuests.length ?? 0;

  return h(
    "div",
    { className: "town-hud-layer", role: "region", "aria-label": "ส่วนควบคุมในหมู่บ้าน" },
    h(
      "div",
      {
        className: `town-loading-curtain${worldReady ? " is-ready" : ""}`,
        role: "status",
        "aria-live": "polite",
        "aria-hidden": worldReady,
      },
      h(
        "div",
        { className: "town-loading-card" },
        h("span", { className: "wood-plaque town-loading-card__plaque" }, "Harvest Syndicate"),
        h(
          "p",
          { className: "town-loading-card__text" },
          h("span", { className: "login-spinner", "aria-hidden": true }),
          " กำลังเตรียมหมู่บ้านและแปลงฟาร์ม...",
        ),
      ),
    ),

    // Top row: Left (Ribbon Banner + Square Framed Mini-Map + [M] Button) · Center (Admin Dev Toolbar when F9 active) · Right (Sculpted Wooden Clock/Weather/Gold Plaque + [Esc] Button)
    h(
      "div",
      { className: "town-hud-top" },
      h(
        "div",
        { className: "town-hud-top__left-col" },
        h(
          "button",
          {
            type: "button",
            className: "town-zone-ribbon",
            onClick: () => {
              setMenuOpen(false);
              setMapOpen(true);
            },
            title: "คลิกเพื่อดูตำแหน่งบนแผนที่ (M)",
          },
          h("span", { className: "town-zone-ribbon__text" }, zoneLabel),
        ),
        showMinimap && minimap?.imageUrl
          ? h(
              "button",
              {
                type: "button",
                className: "town-minimap",
                onClick: () => {
                  setMenuOpen(false);
                  setMapOpen(true);
                },
                title: "มินิแมพโซนปัจจุบัน · คลิกเพื่อเปิดแผนที่ใหญ่ (M)",
                "aria-label": `มินิแมพ ${zoneLabel}`,
              },
              h(
                "div",
                { className: "town-minimap__viewport" },
                h("img", {
                  src: minimap.imageUrl,
                  alt: "",
                  className: "town-minimap__img",
                }),
                minimap.playerX >= 0 && minimap.mapWidthPx > 0 && minimap.mapHeightPx > 0
                  ? h("span", {
                      className: "town-minimap__dot",
                      style: {
                        left: `${Math.max(6, Math.min(94, (minimap.playerX / minimap.mapWidthPx) * 100))}%`,
                        top: `${Math.max(6, Math.min(94, (minimap.playerY / minimap.mapHeightPx) * 100))}%`,
                      },
                    })
                  : null,
                h("span", { className: "town-minimap__compass", "aria-hidden": true }, "N"),
              ),
              h("span", { className: "town-minimap__frame", "aria-hidden": true }),
            )
          : null,
        h(
          "button",
          {
            type: "button",
            className: "town-icon-btn town-icon-btn--map",
            onClick: () => {
              setMenuOpen(false);
              setMapOpen((prev) => !prev);
            },
            title: "แผนที่หมู่บ้าน (M)",
            "aria-label": "เปิดแผนที่หมู่บ้าน (M)",
            "aria-expanded": mapOpen,
          },
          h("span", { className: "town-keycap", "aria-hidden": true }, "M"),
        ),
      ),

      adminState?.active
        ? h(
            "div",
            { className: "town-admin-bar", role: "toolbar", "aria-label": "Admin Map Inspector" },
            h("span", { className: "town-admin-bar__title" }, `ADMIN · ${adminState.zone} (${adminState.zoom}×)`),
            h(
              "div",
              { className: "town-admin-bar__row" },
              WORLD_MAP_NODES.map((n) =>
                h(
                  "button",
                  {
                    key: n.id,
                    type: "button",
                    className: `town-admin-btn${adminState.zone === n.id ? " is-active" : ""}`,
                    onClick: () => onAdminAction?.({ kind: "zone", zone: n.id }),
                  },
                  n.label,
                ),
              ),
            ),
            h(
              "div",
              { className: "town-admin-bar__row" },
              [0.4, 0.7, 1, 2].map((z) =>
                h(
                  "button",
                  {
                    key: z,
                    type: "button",
                    className: "town-admin-btn",
                    onClick: () => onAdminAction?.({ kind: "zoom", zoom: z }),
                  },
                  `${z}×`,
                ),
              ),
              h(
                "button",
                {
                  type: "button",
                  className: `town-admin-btn${adminState.showOverlay ? " is-active" : ""}`,
                  onClick: () => onAdminAction?.({ kind: "overlay", show: !adminState.showOverlay }),
                },
                adminState.showOverlay ? "ซ่อน Collision" : "แสดง Collision",
              ),
              h(
                "button",
                {
                  type: "button",
                  className: "town-admin-btn is-active",
                  onClick: () => onAdminAction?.({ kind: "teleport", zone: adminState.zone }),
                  title: "วาร์ปตัวละครมายังโซนนี้ทันที (โหมดทดสอบ)",
                },
                "วาร์ปตัวละครมาที่นี่",
              ),
              h(
                "button",
                {
                  type: "button",
                  className: "town-admin-btn is-danger",
                  onClick: () => onAdminAction?.({ kind: "exit" }),
                },
                "ปิด (F9)",
              ),
            ),
            h(
              "div",
              { className: "town-admin-bar__row" },
              h(
                "button",
                {
                  type: "button",
                  className: "town-admin-btn",
                  onClick: () => onAdminAction?.({ kind: "atmosphere", season: "spring", minuteOfDay: 10, weather: "sunny" }),
                },
                "ใบไม้ผลิ·กลางวัน",
              ),
              h(
                "button",
                {
                  type: "button",
                  className: "town-admin-btn",
                  onClick: () => onAdminAction?.({ kind: "atmosphere", season: "autumn", minuteOfDay: 18, weather: "sunny" }),
                },
                "ใบไม้ร่วง·ยามเย็น",
              ),
              h(
                "button",
                {
                  type: "button",
                  className: "town-admin-btn",
                  onClick: () => onAdminAction?.({ kind: "atmosphere", season: "spring", minuteOfDay: 24, weather: "sunny" }),
                },
                "กลางคืน+ไฟถนน",
              ),
              h(
                "button",
                {
                  type: "button",
                  className: "town-admin-btn",
                  onClick: () => onAdminAction?.({ kind: "atmosphere", season: "summer", minuteOfDay: 12, weather: "rain" }),
                },
                "ฝนตก",
              ),
              h(
                "button",
                {
                  type: "button",
                  className: "town-admin-btn",
                  onClick: () => onAdminAction?.({ kind: "atmosphere", season: "winter", minuteOfDay: 12, weather: "snow" }),
                },
                "หนาว+หิมะ",
              ),
              h(
                "button",
                {
                  type: "button",
                  className: "town-admin-btn",
                  onClick: () => onAdminAction?.({ kind: "atmosphere-reset" }),
                },
                "เวลาจริง",
              ),
            ),
          )
        : null,

      h(
        "div",
        { className: "town-hud-top__right" },
        h(
          "aside",
          { className: "town-clock-plaque", "aria-label": "ฤดูกาล สภาพอากาศ เวลา และเงิน" },
          h(
            "div",
            { className: "town-clock-plaque__top" },
            h(
              "div",
              { className: "town-clock-plaque__season", title: `ฤดู${seasonLabel}` },
              h("span", {
                className: "town-clock-plaque__season-icon",
                style: { backgroundPosition: `-${seasonCol * 24}px 0` },
                "aria-hidden": true,
              }),
            ),
            h(
              "div",
              {
                className: `town-clock-plaque__weather is-${todayWeatherCode}`,
                title: weatherMeta.label,
                "aria-label": weatherMeta.label,
              },
              h("span", {
                className: "town-clock-plaque__weather-icon",
                style: { backgroundPosition: `-${weatherMeta.col * 24}px 0` },
                "aria-hidden": true,
              }),
            ),
            h(
              "div",
              { className: "town-clock-plaque__readout" },
              h("span", { className: "town-clock-plaque__time" }, atmos.clockText),
              h("span", { className: "town-clock-plaque__date", title: `${seasonLabel} · ${dayLabel}` }, dateCompactLabel),
            ),
          ),
          h(
            "div",
            { className: "town-clock-plaque__gold", title: "ยอดเงินของคุณ" },
            h("img", {
              src: "/game/sprites/ui/hud/coin-icon.png",
              alt: "",
              className: "town-clock-plaque__coin",
              width: 18,
              height: 18,
            }),
            h("span", { className: "town-clock-plaque__cash" }, `${cashFormatted} G`),
          ),
        ),
        h(
          "button",
          {
            type: "button",
            className: "town-icon-btn town-icon-btn--menu",
            onClick: () => {
              setMapOpen(false);
              setMenuOpen((prev) => !prev);
            },
            title: "เมนูและตั้งค่า (Esc)",
            "aria-label": "เปิดเมนูและตั้งค่า (Esc)",
            "aria-expanded": menuOpen,
          },
          h("span", { className: "town-keycap town-keycap--wide", "aria-hidden": true }, "Esc"),
        ),
      ),
    ),

    // Center feedback toast (cozy wooden & parchment banner)
    toast
      ? h(
          "div",
          {
            className: `town-hud__toast${toast.isError ? " is-error" : ""}`,
            role: "status",
            "aria-live": "polite",
          },
          h("span", { className: "town-hud__toast-badge", "aria-hidden": true }, toast.isError ? "!" : "✓"),
          h("span", { className: "town-hud__toast-text" }, toast.text),
        )
      : null,

    // Bottom Center: 10-Slot Carved Wooden Hotbar + Floating Active Item Parchment Tag
    h(
      "div",
      { className: "town-hud-bottom" },
      h(
        "div",
        { className: "town-hotbar-wrap" },
        showControlsHint && selectedInfo
          ? h(
              "div",
              {
                className: "town-hotbar__active-tag",
                style: { left: `${selectedSlot * 48 + 31}px` },
              },
              selectedInfo.label,
            )
          : null,
        h(
          "div",
          { className: "town-hotbar", role: "radiogroup", "aria-label": "แถบเครื่องมือและไอเทม" },
          Array.from({ length: HOTBAR_SLOTS }, (_, idx) => {
            const entry = bySlot.get(idx);
            const info = entry ? describeItem(entry.itemId) : null;
            const isSelected = idx === selectedSlot;
            const keyLabel = idx === 9 ? "0" : String(idx + 1);
            const iconBg =
              info?.cropSlug && (info.kind === "crop" || info.kind === "seed")
                ? `url("/game/sprites/crops/${info.cropSlug}-icons.png")`
                : null;

            return h(
              "button",
              {
                key: idx,
                type: "button",
                className: `town-hotbar__slot${isSelected ? " is-selected" : ""}`,
                onClick: () => onSelectSlot(idx),
                title: info ? `${info.label}${entry && entry.qty > 1 ? ` ×${entry.qty}` : ""}` : `ช่อง ${keyLabel}`,
                "aria-pressed": isSelected,
              },
              h("span", { className: "town-hotbar__key" }, keyLabel),
              info?.toolSprite
                ? h("span", {
                    className: "town-hotbar__tool-sprite",
                    style: {
                      backgroundPosition: `-${info.toolSprite.col * 32}px -${info.toolSprite.row * 32}px`,
                    },
                    "aria-hidden": true,
                  })
                : iconBg
                  ? h("span", {
                      className: `town-hotbar__sprite${info?.kind === "seed" ? " is-seed" : ""}`,
                      style: { backgroundImage: iconBg },
                      "aria-hidden": true,
                    })
                  : info?.spriteUrl
                    ? h("img", {
                        className: "town-hotbar__img",
                        src: entry?.freshness === "rotten" ? "/game/sprites/items/rotten-crop.png" : info.spriteUrl,
                        alt: "",
                        "aria-hidden": true,
                      })
                    : info
                      ? h("span", { className: "town-hotbar__emoji", "aria-hidden": true }, info.icon)
                      : null,
              entry && entry.qty > 1 ? h("span", { className: "town-hotbar__qty" }, String(entry.qty)) : null,
            );
          }),
        ),
      ),
    ),

    // Bottom-Right Cluster: 3 Square Wooden Shortcut Icon Buttons ([I] [L] [J]) + Vertical Stamina Meter
    h(
      "div",
      { className: "town-bottom-right" },
      h(
        "div",
        { className: "town-shortcuts-row", role: "toolbar", "aria-label": "เมนูลัด" },
        h(
          "button",
          {
            type: "button",
            className: `town-icon-btn town-icon-btn--bag${backpackOpen ? " is-active" : ""}`,
            onClick: () => {
              setMenuOpen(false);
              setMapOpen(false);
              onEconomyAction?.({ kind: backpackOpen ? "close-backpack" : "open-backpack" });
            },
            title: "กระเป๋า & ทำปุ๋ยหมัก (I)",
            "aria-label": "เปิดกระเป๋า (I)",
            "aria-pressed": backpackOpen,
          },
          h("span", { className: "town-keycap", "aria-hidden": true }, "I"),
        ),
        h(
          "button",
          {
            type: "button",
            className: `town-icon-btn town-icon-btn--mail${mailboxOpen ? " is-active" : ""}`,
            onClick: () => {
              setMenuOpen(false);
              setMapOpen(false);
              onEconomyAction?.({ kind: mailboxOpen ? "close-mailbox" : "open-mailbox" });
            },
            title: unpaidBillCount > 0 ? `ตู้จดหมาย · บิลค้างชำระ ${unpaidBillCount} รายการ (L)` : "ตู้จดหมาย & บิล (L)",
            "aria-label": "เปิดตู้จดหมาย (L)",
            "aria-pressed": mailboxOpen,
          },
          unpaidBillCount > 0 ? h("span", { className: "town-icon-btn__pip is-alert" }, String(unpaidBillCount)) : null,
          h("span", { className: "town-keycap", "aria-hidden": true }, "L"),
        ),
        h(
          "button",
          {
            type: "button",
            className: `town-icon-btn town-icon-btn--journal${journalOpen ? " is-active" : ""}`,
            onClick: () => {
              setMenuOpen(false);
              setMapOpen(false);
              onEconomyAction?.({ kind: journalOpen ? "close-journal" : "open-journal" });
            },
            title: activeQuestCount > 0 ? `สมุดบันทึก · คำขอที่ทำได้ ${activeQuestCount} รายการ (J)` : "สมุดบันทึกคำขอ & ทักษะ (J)",
            "aria-label": "เปิดสมุดบันทึก (J)",
            "aria-pressed": journalOpen,
          },
          activeQuestCount > 0 ? h("span", { className: "town-icon-btn__pip" }, String(activeQuestCount)) : null,
          h("span", { className: "town-keycap", "aria-hidden": true }, "J"),
        ),
      ),
      h(
        "div",
        {
          className: "town-stamina-widget",
          title: `พลังกาย (Stamina) ${staminaCur}/${staminaMax}`,
          "aria-label": `พลังกาย ${staminaCur} จาก ${staminaMax}`,
        },
        h(
          "div",
          { className: "town-stamina-meter" },
          h(
            "div",
            { className: "town-stamina-meter__channel" },
            h("div", {
              className: `town-stamina-meter__fill ${staminaTone}`,
              style: { height: `${staminaPct}%` },
            }),
          ),
          h("img", {
            src: "/game/sprites/ui/hud/stamina-frame.png",
            alt: "",
            className: "town-stamina-meter__frame",
            width: 34,
            height: 120,
          }),
        ),
        h("span", { className: "town-stamina-widget__value" }, `${staminaCur}/${staminaMax}`),
      ),
    ),

    // Mint Mini Intro (first-time players, skippable) & Non-blocking 4-step Starter Checklist
    worldReady && onboarding && !onboarding.introDone
      ? h(MintIntroOverlay, {
          playerName: name,
          onComplete: () => onOnboardingAction?.({ kind: "complete-intro" }),
        })
      : null,
    worldReady && onboarding && onboarding.introDone && !adminState?.active
      ? h(StarterChecklistWidget, {
          state: onboarding,
          onToggleCollapse: () => onOnboardingAction?.({ kind: "toggle-collapse" }),
          onDismiss: () => onOnboardingAction?.({ kind: "dismiss-checklist" }),
        })
      : null,

    // Hamburger Game Menu Modal (Settings + Controls + Logout)
    menuOpen
      ? h(
          "div",
          {
            className: "town-modal-backdrop",
            onClick: (e: MouseEvent) => {
              if (e.target === e.currentTarget) setMenuOpen(false);
            },
          },
          h(
            "section",
            { className: "town-modal", role: "dialog", "aria-modal": true, "aria-label": "เมนูเกมและการตั้งค่า" },
            h("span", { className: "wood-plaque town-modal__plaque" }, "เมนู & ตั้งค่า"),
            h(
              "div",
              { className: "town-modal__profile" },
              h("strong", null, name),
              h("span", null, `โซนปัจจุบัน: ${zoneLabel}`),
            ),
            h(
              "label",
              { className: "town-modal__toggle" },
              h("input", {
                type: "checkbox",
                checked: showMinimap,
                onChange: (e: Event) => setShowMinimap((e.target as HTMLInputElement).checked),
              }),
              h("span", null, "แสดงมินิแมพมุมซ้ายบน"),
            ),
            h(
              "label",
              { className: "town-modal__toggle" },
              h("input", {
                type: "checkbox",
                checked: showControlsHint,
                onChange: (e: Event) => setShowControlsHint((e.target as HTMLInputElement).checked),
              }),
              h("span", null, "แสดงแถบแนะนำปุ่มควบคุมเหนือ Hotbar"),
            ),
            h(
              "div",
              { className: "town-modal__audio" },
              h("p", { className: "town-modal__section-title" }, "เสียงและดนตรีประกอบ"),
              h(
                "label",
                { className: "town-modal__toggle" },
                h("input", {
                  type: "checkbox",
                  checked: audioSettings.muted,
                  onChange: (e: Event) => {
                    const next = audioEngine.updateSettings({ muted: (e.target as HTMLInputElement).checked });
                    setAudioSettings(next);
                  },
                }),
                h("span", null, "ปิดเสียงทั้งหมด (Mute)"),
              ),
              h(
                "label",
                { className: "town-modal__slider-row" },
                h("span", null, `เสียงเอฟเฟกต์ (${Math.round(audioSettings.sfxVolume * 100)}%)`),
                h("input", {
                  type: "range",
                  min: 0,
                  max: 100,
                  value: Math.round(audioSettings.sfxVolume * 100),
                  disabled: audioSettings.muted,
                  onInput: (e: Event) => {
                    const val = Number((e.target as HTMLInputElement).value) / 100;
                    const next = audioEngine.updateSettings({ sfxVolume: val });
                    setAudioSettings(next);
                    audioEngine.playSfx("click");
                  },
                }),
              ),
              h(
                "label",
                { className: "town-modal__slider-row" },
                h("span", null, `เสียงดนตรีคลอ (${Math.round(audioSettings.bgmVolume * 100)}%)`),
                h("input", {
                  type: "range",
                  min: 0,
                  max: 100,
                  value: Math.round(audioSettings.bgmVolume * 100),
                  disabled: audioSettings.muted,
                  onInput: (e: Event) => {
                    const val = Number((e.target as HTMLInputElement).value) / 100;
                    const next = audioEngine.updateSettings({ bgmVolume: val });
                    setAudioSettings(next);
                  },
                }),
              ),
            ),
            h(
              "div",
              { className: "town-modal__keys" },
              h("p", { className: "town-modal__section-title" }, "ปุ่มควบคุม"),
              h("ul", null, [
                h("li", { key: "move" }, "WASD / ลูกศร / คลิกพื้น — เดิน (Shift ค้างเพื่อวิ่งเร็ว)"),
                h("li", { key: "hotbar" }, "1–9, 0 / ลูกกลิ้งเมาส์ — เลือกช่อง Hotbar"),
                h("li", { key: "use" }, "Space / คลิกซ้ายใกล้ตัว — ใช้เครื่องมือ / หว่านเมล็ด"),
                h("li", { key: "interact" }, "คลิกขวา / F — เก็บเกี่ยว / เปิดที่เก็บ / คุย NPC & เข้าร้านค้า"),
                h("li", { key: "crime" }, "R — แอบขโมยผัก/Bin (20–45 วิ) · G — หวดไล่ผู้บุกรุก"),
                h("li", { key: "bag" }, "I — เปิดกระเป๋าเต็ม & ทำปุ๋ยหมัก (Compost)"),
                h("li", { key: "mail" }, "L — เปิดตู้จดหมาย บิล และสรุปตอนไม่อยู่"),
                h("li", { key: "journal" }, "J — เปิดสมุดบันทึกคำขอ NPC (F10) & ทักษะฟาร์ม (E1)"),
                h("li", { key: "map" }, "M — เปิดแผนที่หมู่บ้าน"),
                h("li", { key: "esc" }, "Esc — เปิด/ปิดเมนูนี้"),
              ]),
            ),
            h(
              "div",
              { className: "town-modal__actions" },
              h(
                "button",
                {
                  type: "button",
                  className: "login-button",
                  onClick: () => setMenuOpen(false),
                },
                "กลับเข้าเกม",
              ),
              h(
                "button",
                {
                  type: "button",
                  className: "login-button login-button--quiet",
                  onClick: () => {
                    setMenuOpen(false);
                    onOnboardingAction?.({ kind: "replay-intro" });
                  },
                },
                "ดูคำแนะนำเริ่มต้นอีกครั้ง",
              ),
              h(
                "button",
                {
                  type: "button",
                  className: "login-button login-button--quiet",
                  onClick: () => {
                    setMenuOpen(false);
                    onLogout();
                  },
                },
                "ออกจากระบบ",
              ),
            ),
          ),
        )
      : null,

    // World Map Modal (M) — Illustrated Pixel-Art Regional Map
    mapOpen
      ? (() => {
          const currentNode =
            WORLD_MAP_NODES.find((n) => n.id === zone || n.aliases?.includes(zone)) ?? WORLD_MAP_NODES[2]!;
          return h(
            "div",
            {
              className: "town-modal-backdrop",
              onClick: (e: MouseEvent) => {
                if (e.target === e.currentTarget) setMapOpen(false);
              },
            },
            h(
              "section",
              { className: "town-modal town-modal--map", role: "dialog", "aria-modal": true, "aria-label": "แผนที่หมู่บ้าน" },
              h("span", { className: "wood-plaque town-modal__plaque town-map-modal__title" }, "แผนที่หมู่บ้าน"),
              h("button", {
                type: "button",
                className: "town-map-modal__close",
                onClick: () => setMapOpen(false),
                title: "ปิดแผนที่ (Esc / M)",
                "aria-label": "ปิดแผนที่",
              }),
              h(
                "div",
                { className: "town-map-canvas" },
                h("img", {
                  src: "/game/sprites/ui/hud/world-map-art.webp",
                  alt: "แผนที่ภาพวาดหมู่บ้าน Harvest Syndicate ทั้ง 6 โซน",
                  className: "town-map-canvas__img",
                }),
                WORLD_MAP_NODES.map((node) => {
                  const isHere = node.id === currentNode.id;
                  return h(
                    "div",
                    {
                      key: node.id,
                      className: `town-map-pin${isHere ? " is-here" : ""}${adminState?.active ? " is-clickable" : ""}`,
                      style: { left: `${node.pinX}%`, top: `${node.pinY}%` },
                      onClick: adminState?.active
                        ? () => {
                            onAdminAction?.({ kind: "teleport", zone: node.id });
                            setMapOpen(false);
                          }
                        : undefined,
                      title: adminState?.active ? `คลิกเพื่อวาร์ปไป ${node.label}` : `${node.label} — ${node.sub}`,
                    },
                    h("strong", { className: "town-map-pin__title" }, node.label),
                    h("span", { className: "town-map-pin__sub" }, node.sub),
                  );
                }),
                h(
                  "div",
                  {
                    className: "town-map-player-marker",
                    style: { left: `${currentNode.markerX}%`, top: `${currentNode.markerY}%` },
                    "aria-label": `ตำแหน่งปัจจุบันของคุณ: ${currentNode.label}`,
                  },
                  h("img", {
                    src: "/game/sprites/ui/hud/player-pin-head.png",
                    alt: "",
                    className: "town-map-player-marker__head",
                    width: 30,
                    height: 30,
                  }),
                  h("span", { className: "town-map-player-marker__badge" }, "คุณอยู่ที่นี่"),
                ),
              ),
            ),
          );
        })()
      : null,

    // Mint Seed Shop & Market Modal (B or F at Mint's shop)
    shopOpen
      ? h(ShopModal, {
          coins: character?.cash ?? 0,
          bag: character?.backpack ?? [],
          catalog: shopCatalog,
          upgrades,
          busy: economyBusy,
          feedback: economyFeedback,
          onBuySeed: (itemId, qty) => onEconomyAction?.({ kind: "buy-seed", itemId, qty }),
          onSellCrop: (slot, itemId, qty) => onEconomyAction?.({ kind: "sell-crop", slot, itemId, qty }),
          onUpgradeTool: (toolKind) => onEconomyAction?.({ kind: "upgrade-tool", toolKind }),
          onExpandLand: () => onEconomyAction?.({ kind: "expand-land" }),
          onClose: () => onEconomyAction?.({ kind: "close-shop" }),
        })
      : null,

    // Farm Storage Modal (F / Right-Click at Shipping Bin, Silo, Barn, Fridge)
    activeStore
      ? h(StorageModal, {
          storeKind: activeStore.storeKind,
          tileX: activeStore.tileX,
          tileY: activeStore.tileY,
          bag: character?.backpack ?? [],
          store: character?.stores?.[activeStore.storeKind] ?? { limit: null, items: [] },
          busy: economyBusy,
          feedback: economyFeedback,
          onDeposit: (slot, itemId, qty) =>
            onEconomyAction?.({
              kind: "deposit",
              storeKind: activeStore.storeKind,
              tileX: activeStore.tileX,
              tileY: activeStore.tileY,
              slot,
              itemId,
              qty,
            }),
          onWithdraw: (id, qty) =>
            onEconomyAction?.({
              kind: "withdraw",
              storeKind: activeStore.storeKind,
              tileX: activeStore.tileX,
              tileY: activeStore.tileY,
              id,
              qty,
            }),
          onClose: () => onEconomyAction?.({ kind: "close-store" }),
        })
      : null,

    // Backpack & Compost Modal (I)
    backpackOpen
      ? h(BackpackModal, {
          bag: character?.backpack ?? [],
          selectedSlot,
          busy: economyBusy,
          feedback: economyFeedback,
          onSelectHotbarSlot: (slot) => {
            onSelectSlot(slot);
            onEconomyAction?.({ kind: "close-backpack" });
          },
          onMakeCompost: (bags) => onEconomyAction?.({ kind: "make-compost", bags }),
          onEatCrop: (slot) => onEconomyAction?.({ kind: "eat-crop", slot }),
          onClose: () => onEconomyAction?.({ kind: "close-backpack" }),
        })
      : null,

    // Mailbox, Bills & Absence Summary Modal (L)
    mailboxOpen
      ? h(MailboxModal, {
          coins: character?.cash ?? 0,
          summary: marketSummary,
          busy: economyBusy,
          feedback: economyFeedback,
          onPayBill: (billId) => onEconomyAction?.({ kind: "pay-bill", billId }),
          onClose: () => onEconomyAction?.({ kind: "close-mailbox" }),
        })
      : null,

    // Skills & Quests Journal Modal (J)
    journalOpen
      ? h(JournalModal, {
          farmingSkill,
          allSkills,
          quests: questsSnapshot,
          bag: character?.backpack ?? [],
          onClose: () => onEconomyAction?.({ kind: "close-journal" }),
        })
      : null,

    // Live Town NPC Dialogue (F / Right-Click near Mint or Mochi)
    npcDialogue
      ? h(NpcDialogueModal, {
          dialogue: npcDialogue,
          activeQuest: npcActiveQuest,
          questCompletedText: npcQuestCompletedText,
          bag: character?.backpack ?? [],
          busy: economyBusy,
          onDeliverQuest: (questId) => onEconomyAction?.({ kind: "deliver-quest", questId }),
          onOpenShop: () => onEconomyAction?.({ kind: "open-shop" }),
          onClose: () => onEconomyAction?.({ kind: "close-npc" }),
        })
      : null,

    // Bottom-left Town Chat & Online Villagers
    h(TownChat, {
      messages: chatMessages,
      onlinePlayers,
      disabled: Boolean(
        shopOpen || activeStore || backpackOpen || mailboxOpen || journalOpen || npcDialogue || menuOpen || mapOpen,
      ),
      onSend: (text) => onEconomyAction?.({ kind: "send-chat", text }),
    }),

    // Season Change Transition Overlay (whole-server season roll)
    seasonBanner
      ? h(
          "div",
          { className: "town-season-transition", role: "status", "aria-live": "polite" },
          h(
            "div",
            { className: "town-season-transition__card" },
            h("span", { className: "wood-plaque" }, "เปลี่ยนฤดูกาล"),
            h("h2", null, `ยินดีต้อนรับสู่ฤดู${seasonBanner}`),
            h("p", null, "กำลังปรับบรรยากาศ สภาพอากาศ และรายการเมล็ดพันธุ์ประจำฤดูใหม่..."),
          ),
        )
      : null,

    // Raid Alert Banner (D1/D3)
    raidAlert
      ? h(RaidAlertBanner, {
          alert: raidAlert,
          onDismiss: () => onEconomyAction?.({ kind: "dismiss-raid" }),
        })
      : null,

    // Active Theft Channeling Bar (R)
    theftCast
      ? h(TheftCastBar, {
          cast: theftCast,
          onCancel: () => onEconomyAction?.({ kind: "cancel-theft" }),
        })
      : null,

    // Crop Inspector Pill (when facing a tilled/planted farm tile)
    !theftCast && !shopOpen && !activeStore && !backpackOpen && !mailboxOpen && !journalOpen && !npcDialogue && frontFarmTile
      ? (() => {
          const info = buildCropInspector(frontFarmTile);
          return info ? h(CropInspectorPill, { info }) : null;
        })()
      : null,
  );
}
