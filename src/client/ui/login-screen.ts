import { h, type ComponentChildren } from "preact";
import type { StoreId } from "../../shared/inventory.js";
import type { FarmingSkillView, SkillSummaryView } from "../../shared/skills.js";
import type { CharacterAppearance, CharacterCreateInput, ChatMessage } from "../../shared/protocol.js";
import type { OnlinePlayerView } from "./town-chat.js";
import { CharacterCreator } from "./character-creator.js";
import { CharacterBaseWipPreview } from "./character-base-wip-preview.js";
import { TownHud, type AdminAction, type EconomyAction, type OnboardingAction, type TownHudToast } from "./town-hud.js";
import type { CharacterHudSnapshot, FarmTileView, WorldClockSnapshot } from "../game/game-hud-model.js";
import type { RaidAlertState, TheftCastState } from "../game/crime-farm-model.js";
import type { UpgradesSnapshot } from "../../server/modules/upgrades/service.js";
import type { ShopCatalogSnapshot } from "../game/economy-model.js";
import type { NpcDialogueView } from "../game/town-npcs.js";
import type { ActiveQuestItem, QuestsSnapshot } from "./journal-modal.js";
import type { MarketSummarySnapshot } from "./mailbox-modal.js";
import type { MinimapSnapshot } from "../game/minimap-builder.js";
import type { OnboardingState } from "../game/onboarding-model.js";
import type { AdminInspectorState } from "../scenes/town-scene.js";
import "./login-screen.css";

export type LoginState =
  | { kind: "checking"; notice?: string; label?: string }
  | { kind: "signed-out"; error?: string; notice?: string; info?: string }
  | { kind: "session-error"; error: string; notice?: string }
  | { kind: "needs-character"; error?: string; notice?: string; submitting?: boolean }
  | { kind: "connecting"; name: string; appearance: CharacterAppearance }
  | {
      kind: "connected";
      name: string;
      appearance: CharacterAppearance;
      zone?: string;
      character?: CharacterHudSnapshot | null;
      world?: WorldClockSnapshot | null;
      selectedSlot?: number;
      toast?: TownHudToast | null;
      minimap?: MinimapSnapshot | null;
      adminState?: AdminInspectorState | null;
      onboarding?: OnboardingState | null;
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
      worldReady?: boolean;
    }
  | {
      kind: "connection-error";
      name: string;
      appearance: CharacterAppearance;
      error: string;
      replaced?: boolean;
      allowRetry?: boolean;
    };

type LoginScreenProps = {
  state: LoginState;
  showDevLogin: boolean;
  onGoogleLogin: () => void;
  onDevLogin: () => void;
  onCreateCharacter: (input: CharacterCreateInput) => void;
  onRetrySession: () => void;
  onRetryConnection: (name: string, appearance: CharacterAppearance) => void;
  onSelectHotbarSlot?: (slot: number) => void;
  onAdminAction?: (action: AdminAction) => void;
  onOnboardingAction?: (action: OnboardingAction) => void;
  onEconomyAction?: (action: EconomyAction) => void;
  onLogout: () => void;
};

function CharacterArrival({ name, appearance }: { name: string; appearance: CharacterAppearance }) {
  return h(
    "div",
    { className: "character-arrival", "aria-label": `ตัวละคร ${name}` },
    h(CharacterBaseWipPreview, { direction: 0, appearance }),
    h(
      "div",
      { className: "character-arrival__details" },
      h("p", { className: "character-arrival__eyebrow" }, "ตัวละครของคุณ"),
      h("p", { className: "character-arrival__name" }, name),
      h("p", { className: "character-arrival__note" }, "รูปลักษณ์ถูกบันทึกแล้ว · พร้อมเข้าสู่หมู่บ้าน"),
    ),
  );
}

export function LoginScreen({
  state,
  showDevLogin,
  onGoogleLogin,
  onDevLogin,
  onCreateCharacter,
  onRetrySession,
  onRetryConnection,
  onSelectHotbarSlot,
  onAdminAction,
  onOnboardingAction,
  onEconomyAction,
  onLogout,
}: LoginScreenProps) {
  const error = "error" in state ? state.error : undefined;
  const notice = "notice" in state ? state.notice : undefined;
  const busy = state.kind === "checking" || state.kind === "connecting" || (state.kind === "needs-character" && state.submitting === true);
  const isCreator = state.kind === "needs-character";
  const isArrival = state.kind === "connected" || state.kind === "connecting" || state.kind === "connection-error";

  const logoutButton = (className = "login-button login-button--quiet") =>
    h(
      "button",
      {
        type: "button",
        className,
        onClick: onLogout,
        disabled: busy,
      },
      "ออกจากระบบ",
    );

  if (state.kind === "checking") {
    return h(
      "div",
      { className: "town-loading-curtain", role: "status", "aria-live": "polite" },
      h(
        "div",
        { className: "town-loading-card" },
        h("span", { className: "wood-plaque town-loading-card__plaque" }, "Harvest Syndicate"),
        h(
          "p",
          { className: "town-loading-card__text" },
          h("span", { className: "login-spinner", "aria-hidden": true }),
          ` ${state.label ?? "กำลังตรวจสอบบัญชี..."}`,
        ),
      ),
    );
  }

  let title = "กลับสู่หมู่บ้าน";
  let intro = "เข้าสู่ระบบเพื่อกลับไปยังบ้านและเรื่องราวของคุณ";
  let content: ComponentChildren = [
    h(
      "button",
      {
        type: "button",
        className: "login-button login-button--google",
        onClick: onGoogleLogin,
        disabled: busy,
      },
      h("span", { className: "login-button__mark", "aria-hidden": true }, "G"),
      "เข้าสู่ระบบด้วย Google",
    ),
    showDevLogin
      ? h(
          "button",
          {
            type: "button",
            className: "login-button login-button--quiet",
            onClick: onDevLogin,
            disabled: busy,
          },
          "เข้าโหมดทดสอบในเครื่อง",
        )
      : null,
  ];
  let statusText = "";

  if (state.kind === "session-error") {
    title = "ประตูหมู่บ้านติดขัด";
    intro = "ตรวจสอบสถานะบัญชีไม่สำเร็จ";
    content = [
      h(
        "button",
        { type: "button", className: "login-button", onClick: onRetrySession, disabled: busy },
        "ลองตรวจสอบอีกครั้ง",
      ),
      logoutButton(),
    ];
    statusText = state.error;
  } else if (state.kind === "needs-character") {
    content = h(CharacterCreator, { busy: state.submitting === true, onSubmit: onCreateCharacter });
    statusText = state.submitting ? "กำลังสร้างตัวละคร..." : (state.error ?? "");
  } else if (state.kind === "connecting") {
    title = "กำลังเข้าสู่เมือง";
    intro = "กำลังพาตัวละครของคุณเข้าสู่หมู่บ้าน";
    statusText = "กำลังเชื่อมต่อเซิร์ฟเวอร์...";
    content = h(CharacterArrival, { name: state.name, appearance: state.appearance });
  } else if (state.kind === "connected") {
    return h(TownHud, {
      name: state.name,
      zone: state.zone ?? "",
      character: state.character ?? null,
      world: state.world ?? null,
      selectedSlot: state.selectedSlot ?? 0,
      toast: state.toast ?? null,
      minimap: state.minimap ?? null,
      adminState: state.adminState ?? null,
      onboarding: state.onboarding ?? null,
      onOnboardingAction,
      shopOpen: state.shopOpen ?? false,
      shopCatalog: state.shopCatalog ?? null,
      upgrades: state.upgrades ?? null,
      activeStore: state.activeStore ?? null,
      backpackOpen: state.backpackOpen ?? false,
      mailboxOpen: state.mailboxOpen ?? false,
      marketSummary: state.marketSummary ?? null,
      npcDialogue: state.npcDialogue ?? null,
      npcActiveQuest: state.npcActiveQuest ?? null,
      npcQuestCompletedText: state.npcQuestCompletedText ?? null,
      journalOpen: state.journalOpen ?? false,
      farmingSkill: state.farmingSkill ?? null,
      allSkills: state.allSkills ?? [],
      questsSnapshot: state.questsSnapshot ?? null,
      chatMessages: state.chatMessages ?? [],
      onlinePlayers: state.onlinePlayers ?? [],
      frontFarmTile: state.frontFarmTile ?? null,
      theftCast: state.theftCast ?? null,
      raidAlert: state.raidAlert ?? null,
      economyBusy: state.economyBusy ?? false,
      economyFeedback: state.economyFeedback ?? null,
      onEconomyAction,
      onAdminAction,
      worldReady: state.worldReady ?? true,
      onSelectSlot: (slot) => onSelectHotbarSlot?.(slot),
      onLogout,
    });
  } else if (state.kind === "connection-error") {
    title = state.replaced ? "มีการเข้าสู่ระบบจากที่อื่น" : "ยังเข้าเมืองไม่ได้";
    intro = state.replaced
      ? "เลือกเข้าเมืองในหน้าต่างนี้แทน หรือออกจากระบบเพื่อเปลี่ยนบัญชี"
      : "ตัวละครยังอยู่ครบ ลองเชื่อมต่อเข้าเมืองอีกครั้งหรือออกจากระบบได้";
    statusText = state.error;
    content = [
      h(CharacterArrival, { name: state.name, appearance: state.appearance }),
      state.allowRetry !== false
        ? h(
            "button",
            {
              type: "button",
              className: "login-button",
              onClick: () => onRetryConnection(state.name, state.appearance),
              disabled: busy,
            },
            state.replaced ? "เข้าเมืองในหน้าต่างนี้แทน" : "ลองเข้าเมืองอีกครั้ง",
          )
        : null,
      logoutButton(),
    ];
  } else if (state.kind === "signed-out") {
    statusText = state.error ?? state.info ?? "";
  }

  const statusIsError =
    !busy &&
    (Boolean(error) || state.kind === "connection-error" || state.kind === "session-error");

  const statusBanner = statusText
    ? h(
        "p",
        {
          className: `login-message${statusIsError ? " login-message--error" : ""}`,
          role: statusIsError ? "alert" : "status",
          "aria-live": "polite",
        },
        state.kind === "connecting"
          ? h("span", { className: "login-spinner", "aria-hidden": true })
          : null,
        state.kind === "connecting" ? " " : null,
        statusText,
      )
    : null;

  if (isCreator) {
    return h(
      "main",
      { className: "login-screen login-screen--creator" },
      h(
        "section",
        { className: "login-panel login-panel--creator", "aria-labelledby": "login-title" },
        h(
          "div",
          { className: "creator-topbar" },
          h("span", { className: "wood-plaque creator-topbar__badge" }, "ประตูหมู่บ้าน"),
          h(
            "div",
            { className: "creator-topbar__actions" },
            h("span", { className: "creator-topbar__brand" }, "Harvest Syndicate"),
            logoutButton("login-button login-button--quiet login-button--compact"),
          ),
        ),
        notice ? h("p", { className: "login-message login-message--error", role: "alert" }, notice) : null,
        statusBanner,
        content,
      ),
    );
  }

  return h(
    "main",
    {
      className: `login-screen${isArrival ? " login-screen--arrival" : ""}`,
    },
    h(
      "header",
      { className: "login-brand" },
      h("p", { className: "login-brand__eyebrow" }, "A COZY FARMING TOWN"),
      h("h1", null, "Harvest Syndicate"),
      h("p", { className: "login-brand__tagline" }, "ปลูกเรื่องราวของคุณในหมู่บ้านแสนอบอุ่น"),
    ),
    h(
      "section",
      {
        className: `login-panel${isArrival ? " login-panel--arrival" : ""}`,
        "aria-labelledby": "login-title",
      },
      h("div", { className: "wood-plaque login-panel__plaque" }, "ประตูหมู่บ้าน"),
      h("h2", { id: "login-title" }, title),
      h("p", { className: "login-panel__intro" }, intro),
      notice ? h("p", { className: "login-message login-message--error", role: "alert" }, notice) : null,
      statusBanner,
      h("div", { className: "login-actions" }, content),
      h(
        "p",
        { className: "login-footnote" },
        isArrival
          ? "ฉากเดินเล่นยังอยู่ระหว่างพัฒนา · หน้าต้อนรับและธีมหมู่บ้านจะคงเดิมจนกว่าฉากจริงจะพร้อม"
          : "เข้าสู่ระบบอย่างปลอดภัยด้วยบัญชี Google ของคุณ",
      ),
    ),
    h("p", { className: "login-footer" }, "บ้านอบอุ่น · วันใหม่ · เรื่องราวของเรา"),
  );
}
