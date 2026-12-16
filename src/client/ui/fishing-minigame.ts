import { h } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { FISHING_PLAYTEST } from "../../shared/fishing.js";
import type { FishingCatch, FishingProgress } from "../../shared/protocol.js";
import { audioEngine } from "../game/audio-engine.js";
import { ItemIcon } from "./item-icon.js";
import "./fishing-minigame.css";

export interface FishingMinigameProps {
  zone: string;
  serverState: FishingProgress | null;
  catchResult: FishingCatch | null;
  errorText: string | null;
  onHook: () => void;
  onControl: (control: { reeling: boolean; steering: -1 | 0 | 1 }) => void;
  onRetry: () => void;
  onClose: () => void;
}

const ZONE_LABEL_TH: Record<string, string> = {
  nearshore: "ชายฝั่งตื้น",
  offshore: "ทะเลนอกฝั่ง",
  reef: "แนวปะการัง",
};

const RARITY_TH: Record<string, { label: string; tone: string }> = {
  common: { label: "ปลาทั่วไป", tone: "common" },
  uncommon: { label: "ปลาหายาก", tone: "uncommon" },
  rare: { label: "ปลาระดับตำนาน", tone: "rare" },
};

/**
 * Server-driven Fishing Minigame overlay (server clock stays running).
 * Phases are driven by `fishing.progress`, `fishing.catch`, and `fishing.escaped`.
 */
export function FishingMinigame({
  zone,
  serverState,
  catchResult,
  errorText,
  onHook,
  onControl,
  onRetry,
  onClose,
}: FishingMinigameProps) {
  const leftHeldRef = useRef(false);
  const rightHeldRef = useRef(false);
  const reelingHeldRef = useRef(false);
  const lastSentRef = useRef<{ reeling: boolean; steering: -1 | 0 | 1 }>({ reeling: false, steering: 0 });

  const phase = catchResult
    ? "caught"
    : errorText
      ? "escaped"
      : serverState?.phase ?? "connecting";

  const emitControl = () => {
    const steering: -1 | 0 | 1 =
      leftHeldRef.current === rightHeldRef.current ? 0 : rightHeldRef.current ? 1 : -1;
    const reeling = reelingHeldRef.current;
    if (lastSentRef.current.reeling === reeling && lastSentRef.current.steering === steering) return;
    lastSentRef.current = { reeling, steering };
    onControl({ reeling, steering });
  };

  const resetControls = (notifyServer: boolean) => {
    leftHeldRef.current = false;
    rightHeldRef.current = false;
    reelingHeldRef.current = false;
    if (notifyServer && (lastSentRef.current.reeling || lastSentRef.current.steering !== 0)) {
      lastSentRef.current = { reeling: false, steering: 0 };
      onControl({ reeling: false, steering: 0 });
    } else {
      lastSentRef.current = { reeling: false, steering: 0 };
    }
  };

  useEffect(() => {
    if (phase !== "fight") {
      resetControls(false);
    }
    if (phase === "hook") audioEngine.playSfx("fishBite");
    else if (phase === "caught") audioEngine.playSfx("fishCatch");
  }, [phase]);

  useEffect(() => {
    const isLeftKey = (key: string) => key === "ArrowLeft" || key === "a" || key === "A";
    const isRightKey = (key: string) => key === "ArrowRight" || key === "d" || key === "D";
    const isSpace = (e: KeyboardEvent) => e.key === " " || e.code === "Space";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (phase === "hook" && isSpace(e)) {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) onHook();
        return;
      }
      if (phase !== "fight") return;

      if (isSpace(e)) {
        e.preventDefault();
        e.stopPropagation();
        if (!reelingHeldRef.current) {
          reelingHeldRef.current = true;
          emitControl();
        }
      } else if (isLeftKey(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        if (!leftHeldRef.current) {
          leftHeldRef.current = true;
          emitControl();
        }
      } else if (isRightKey(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        if (!rightHeldRef.current) {
          rightHeldRef.current = true;
          emitControl();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (phase !== "fight") return;
      if (isSpace(e)) {
        e.preventDefault();
        e.stopPropagation();
        if (reelingHeldRef.current) {
          reelingHeldRef.current = false;
          emitControl();
        }
      } else if (isLeftKey(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        if (leftHeldRef.current) {
          leftHeldRef.current = false;
          emitControl();
        }
      } else if (isRightKey(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        if (rightHeldRef.current) {
          rightHeldRef.current = false;
          emitControl();
        }
      }
    };

    const onBlur = () => {
      if (phase === "fight") resetControls(true);
    };

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("blur", onBlur);
    };
  }, [phase, onClose, onHook, onControl]);

  const zoneLabel = ZONE_LABEL_TH[zone] ?? zone;
  const rarityInfo = catchResult ? (RARITY_TH[catchResult.rarity] ?? RARITY_TH.common) : null;
  const inTrackingZone =
    serverState != null &&
    Math.abs(serverState.fishPosition - serverState.playerPosition) <= FISHING_PLAYTEST.trackingDistance;
  const tensionSafe =
    serverState != null &&
    serverState.tension >= FISHING_PLAYTEST.safeTensionMin &&
    serverState.tension <= FISHING_PLAYTEST.safeTensionMax;

  const zoneLeft = serverState
    ? Math.max(0, serverState.playerPosition - FISHING_PLAYTEST.trackingDistance)
    : 0;
  const zoneRight = serverState
    ? Math.min(100, serverState.playerPosition + FISHING_PLAYTEST.trackingDistance)
    : 0;
  const zoneWidth = Math.max(0, zoneRight - zoneLeft);

  const meter = (label: string, value: number, tone: "tension" | "strength" | "progress", safe?: boolean) =>
    h("div", { class: "fish-meter", "aria-label": label }, [
      h("div", { class: "fish-meter__head" }, [
        h("span", { class: "fish-meter__label" }, label),
        h("span", { class: "fish-meter__val" }, `${Math.round(value)}%`),
      ]),
      h("div", { class: "fish-meter__track" }, [
        tone === "tension"
          ? h("div", {
              class: "fish-meter__safe",
              style: {
                left: `${FISHING_PLAYTEST.safeTensionMin}%`,
                width: `${FISHING_PLAYTEST.safeTensionMax - FISHING_PLAYTEST.safeTensionMin}%`,
              },
            })
          : null,
        h("div", {
          class: `fish-meter__fill is-${tone}${safe === false && tone === "tension" ? " is-warn" : ""}`,
          style: { width: `${Math.max(0, Math.min(100, value))}%` },
        }),
      ]),
    ]);

  return h(
    "div",
    { class: "fish-overlay", role: "dialog", "aria-label": "มินิเกมตกปลา" },
    h(
      "div",
      { class: "fish-card" },
      h(
        "div",
        { class: "fish-card__header" },
        h(
          "div",
          null,
          h("h3", { class: "fish-card__title" }, `ตกปลา · ${zoneLabel}`),
          h("p", { class: "fish-card__sub" }, "เวลาในเกมเดินต่อตามจริง · กด Esc เพื่อยกเลิก"),
        ),
        h("button", { type: "button", class: "econ-close-btn", onClick: onClose, "aria-label": "ปิดมินิเกมตกปลา" }, "×"),
      ),

      phase === "connecting" || phase === "waiting" || phase === "hook"
        ? h(
            "div",
            {
              class: `fish-stage fish-stage--water${phase === "hook" ? " is-bite" : ""}`,
              onMouseDown: () => {
                if (phase === "hook") onHook();
              },
              onTouchStart: () => {
                if (phase === "hook") onHook();
              },
            },
            h("div", { class: "fish-bobber", "aria-hidden": true }, phase === "hook" ? "❗" : "🎣"),
            h(
              "div",
              { class: "fish-stage__msg", "aria-live": "polite" },
              phase === "hook"
                ? "ปลากินเบ็ดแล้ว! กด Space หรือคลิกทันที!"
                : phase === "waiting" && serverState
                  ? `กำลังรอปลากินเบ็ด... (${serverState.cue}/${serverState.cues})`
                  : "กำลังเหวี่ยงเบ็ดลงน้ำ...",
            ),
          )
        : null,

      phase === "fight" && serverState
        ? h(
            "div",
            { class: "fish-fight" },
            h("div", { class: "fish-track-label" }, [
              h("span", null, "ตามตำแหน่งปลา"),
              h("span", { class: `fish-track-status${inTrackingZone ? " is-hit" : ""}` }, inTrackingZone ? "อยู่ในระยะกรอ" : "ขยับตามปลา!"),
            ]),
            h(
              "div",
              { class: "fish-track", "aria-label": "ตำแหน่งผู้เล่นและปลา" },
              h("div", {
                class: `fish-track__zone${inTrackingZone ? " is-hit" : ""}`,
                style: { left: `${zoneLeft}%`, width: `${zoneWidth}%` },
              }),
              h("div", {
                class: "fish-track__player",
                style: { left: `${serverState.playerPosition}%` },
              }),
              h(
                "div",
                { class: "fish-track__fish", style: { left: `${serverState.fishPosition}%` } },
                "🐟",
              ),
            ),
            h(
              "div",
              { class: "fish-meters" },
              meter("แรงตึงสาย", serverState.tension, "tension", tensionSafe),
              meter("ความทนสาย", serverState.lineStrength, "strength"),
              meter("ความคืบหน้า", serverState.progress, "progress"),
            ),
            h(
              "div",
              { class: "fish-controls" },
              h(
                "button",
                {
                  type: "button",
                  class: "econ-btn",
                  onMouseDown: () => { leftHeldRef.current = true; emitControl(); },
                  onMouseUp: () => { leftHeldRef.current = false; emitControl(); },
                  onMouseLeave: () => { if (leftHeldRef.current) { leftHeldRef.current = false; emitControl(); } },
                  onTouchStart: (e: TouchEvent) => { e.preventDefault(); leftHeldRef.current = true; emitControl(); },
                  onTouchEnd: () => { leftHeldRef.current = false; emitControl(); },
                  onTouchCancel: () => { leftHeldRef.current = false; emitControl(); },
                },
                "◀ ซ้าย",
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "econ-btn is-primary",
                  onMouseDown: () => { reelingHeldRef.current = true; emitControl(); },
                  onMouseUp: () => { reelingHeldRef.current = false; emitControl(); },
                  onMouseLeave: () => { if (reelingHeldRef.current) { reelingHeldRef.current = false; emitControl(); } },
                  onTouchStart: (e: TouchEvent) => { e.preventDefault(); reelingHeldRef.current = true; emitControl(); },
                  onTouchEnd: () => { reelingHeldRef.current = false; emitControl(); },
                  onTouchCancel: () => { reelingHeldRef.current = false; emitControl(); },
                },
                "กรอสาย (Space)",
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "econ-btn",
                  onMouseDown: () => { rightHeldRef.current = true; emitControl(); },
                  onMouseUp: () => { rightHeldRef.current = false; emitControl(); },
                  onMouseLeave: () => { if (rightHeldRef.current) { rightHeldRef.current = false; emitControl(); } },
                  onTouchStart: (e: TouchEvent) => { e.preventDefault(); rightHeldRef.current = true; emitControl(); },
                  onTouchEnd: () => { rightHeldRef.current = false; emitControl(); },
                  onTouchCancel: () => { rightHeldRef.current = false; emitControl(); },
                },
                "ขวา ▶",
              ),
            ),
            h("p", { class: "fish-fight__hint" }, "ลูกศรซ้าย/ขวา (หรือ A/D) ตามปลา · กด Space ค้างเพื่อกรอเมื่อแรงตึงอยู่ในช่วงปลอดภัย"),
          )
        : null,

      phase === "caught" && catchResult
        ? h(
            "div",
            { class: "fish-result is-caught" },
            h(ItemIcon, { itemId: catchResult.itemId, size: 56 }),
            h("div", { class: "fish-result__name" }, `${catchResult.name} (${catchResult.star}★)`),
            rarityInfo
              ? h("span", { class: `fish-rarity is-${rarityInfo.tone}` }, rarityInfo.label)
              : null,
            h("p", { class: "fish-result__note" }, "เก็บปลาเข้ากระเป๋าเรียบร้อยแล้ว!"),
            h(
              "div",
              { class: "fish-result__actions" },
              h(
                "button",
                { type: "button", class: "econ-btn is-primary", onClick: onRetry },
                "เหวี่ยงเบ็ดต่อ",
              ),
              h("button", { type: "button", class: "econ-btn", onClick: onClose }, "ปิด"),
            ),
          )
        : null,

      phase === "escaped"
        ? h(
            "div",
            { class: "fish-result is-escaped" },
            h("div", { class: "fish-result__emoji" }, "💦"),
            h("div", { class: "fish-result__name" }, errorText ?? "ปลาหลุดไปแล้ว!"),
            h("p", { class: "fish-result__note" }, "ลองเหวี่ยงเบ็ดใหม่อีกครั้งนะ"),
            h(
              "div",
              { class: "fish-result__actions" },
              h(
                "button",
                { type: "button", class: "econ-btn is-primary", onClick: onRetry },
                "ลองใหม่",
              ),
              h("button", { type: "button", class: "econ-btn", onClick: onClose }, "ปิด"),
            ),
          )
        : null,
    ),
  );
}
