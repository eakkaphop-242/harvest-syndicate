import { h } from "preact";
import { useEffect } from "preact/hooks";
import { formatZoneLabel } from "../scenes/town-scene.js";
import {
  describeItem,
  formatWorldClock,
  type CharacterHudSnapshot,
  type WorldClockSnapshot,
} from "../game/game-hud-model.js";
import "./town-hud.css";

export type TownHudToast = { text: string; isError: boolean };

type TownHudProps = {
  name: string;
  zone: string;
  character: CharacterHudSnapshot | null;
  world: WorldClockSnapshot | null;
  selectedSlot: number;
  toast: TownHudToast | null;
  worldReady?: boolean;
  onSelectSlot: (slot: number) => void;
  onLogout: () => void;
};

const HOTBAR_SLOTS = 10;

export function TownHud({
  name,
  zone,
  character,
  world,
  selectedSlot,
  toast,
  worldReady = true,
  onSelectSlot,
  onLogout,
}: TownHudProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key >= "1" && e.key <= "9") {
        onSelectSlot(Number(e.key) - 1);
      } else if (e.key === "0") {
        onSelectSlot(9);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onSelectSlot]);

  const bySlot = new Map((character?.backpack ?? []).map((b) => [b.slot, b]));
  const selectedItem = bySlot.get(selectedSlot);
  const selectedInfo = selectedItem ? describeItem(selectedItem.itemId) : null;

  const staminaCur = character?.stamina.current ?? 100;
  const staminaMax = Math.max(1, character?.stamina.max ?? 100);
  const staminaPct = Math.max(0, Math.min(100, Math.round((staminaCur / staminaMax) * 100)));
  const clockText = formatWorldClock(world);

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
    h(
      "div",
      { className: "town-hud-top" },
      h(
        "div",
        { className: "town-hud-top__left" },
        h(
          "div",
          { className: "wood-plaque town-hud__badge" },
          h("span", { className: "town-hud__name" }, name),
          h("span", { className: "town-hud__sep", "aria-hidden": true }, "·"),
          h("span", { className: "town-hud__zone" }, formatZoneLabel(zone)),
        ),
        clockText ? h("div", { className: "town-hud__clock" }, clockText) : null,
      ),
      h(
        "div",
        { className: "town-hud-top__right" },
        h(
          "div",
          { className: "town-hud__stats" },
          h("span", { className: "town-hud__cash", title: "เหรียญ" }, `🪙 ${character?.cash ?? 0}`),
          h(
            "div",
            { className: "town-hud__stamina", title: `Stamina ${staminaCur}/${staminaMax}` },
            h("span", { className: "town-hud__stamina-label" }, `⚡ ${staminaCur}/${staminaMax}`),
            h(
              "div",
              { className: "town-hud__stamina-track" },
              h("div", {
                className: "town-hud__stamina-fill",
                style: { width: `${staminaPct}%` },
              }),
            ),
          ),
        ),
        h(
          "button",
          {
            type: "button",
            className: "login-button login-button--quiet login-button--compact",
            onClick: onLogout,
          },
          "ออกจากระบบ",
        ),
      ),
    ),
    toast
      ? h(
          "div",
          {
            className: `town-hud__toast${toast.isError ? " is-error" : ""}`,
            role: "status",
            "aria-live": "polite",
          },
          toast.text,
        )
      : null,
    h(
      "div",
      { className: "town-hud-bottom" },
      h(
        "div",
        { className: "town-hud__active-label" },
        selectedInfo
          ? `${selectedInfo.label} · กด Space / E หรือคลิกเพื่อใช้งาน`
          : "WASD / ลูกศร เดิน · 1–0 เลือกช่อง · Space / E ใช้งาน",
      ),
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
            iconBg
              ? h("span", {
                  className: `town-hotbar__sprite${info?.kind === "seed" ? " is-seed" : ""}`,
                  style: { backgroundImage: iconBg },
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
  );
}
