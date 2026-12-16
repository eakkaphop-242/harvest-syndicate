import { h } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { FishingCatch } from "../../shared/protocol.js";
import { audioEngine } from "../game/audio-engine.js";
import { ItemIcon } from "./item-icon.js";
import "./fishing-minigame.css";

export interface FishingMinigameProps {
  zone: string;
  catchResult: FishingCatch | null;
  errorText: string | null;
  onCastSuccess: () => void;
  onRetry: () => void;
  onClose: () => void;
}

type Phase = "waiting" | "bite" | "reeling" | "submitting" | "caught" | "escaped";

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
 * Real-time Stardew-inspired Fishing Minigame overlay (server clock stays running).
 * Phases: waiting (bobber) -> bite ("!") -> reeling (hold Space/mouse to keep fish in green bar) -> submitting -> caught/escaped.
 */
export function FishingMinigame({
  zone,
  catchResult,
  errorText,
  onCastSuccess,
  onRetry,
  onClose,
}: FishingMinigameProps) {
  const [phase, setPhase] = useState<Phase>("waiting");
  const [barPos, setBarPos] = useState(38); // 0..76 (bar height = 24%)
  const [fishPos, setFishPos] = useState(50); // 0..92
  const [progress, setProgress] = useState(32); // 0..100
  const [inZone, setInZone] = useState(false);

  const holdingRef = useRef(false);
  const barPosRef = useRef(38);
  const barVelRef = useRef(0);
  const fishPosRef = useRef(50);
  const fishTargetRef = useRef(55);
  const progressRef = useRef(32);

  // Sync server catch result or error
  useEffect(() => {
    if (catchResult && phase === "submitting") {
      audioEngine.playSfx("fishCatch");
      setPhase("caught");
    }
  }, [catchResult, phase]);

  useEffect(() => {
    if (errorText && phase === "submitting") {
      setPhase("escaped");
    }
  }, [errorText, phase]);

  // Phase 1: Waiting for bite -> Phase 2: Bite window
  useEffect(() => {
    if (phase !== "waiting") return;
    const waitMs = 1100 + Math.floor(Math.random() * 1200);
    const t = window.setTimeout(() => {
      audioEngine.playSfx("fishBite");
      setPhase("bite");
    }, waitMs);
    return () => window.clearTimeout(t);
  }, [phase]);

  // Phase 2: Bite timeout if player doesn't hook in 2.6s
  useEffect(() => {
    if (phase !== "bite") return;
    const t = window.setTimeout(() => setPhase("escaped"), 2600);
    return () => window.clearTimeout(t);
  }, [phase]);

  // Phase 3: Reeling physics loop
  useEffect(() => {
    if (phase !== "reeling") return;
    barPosRef.current = 35;
    barVelRef.current = 0;
    fishPosRef.current = 48;
    fishTargetRef.current = 60;
    progressRef.current = 32;
    holdingRef.current = false;

    // Difficulty slightly scales with zone
    const fishSpeed = zone === "reef" ? 36 : zone === "offshore" ? 30 : 23;
    const barHeight = zone === "reef" ? 24 : 28;
    let lastTime = performance.now();
    let nextRetargetAt = lastTime + 900;
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Green catch bar physics (0 = bottom, 100 = top)
      const accel = holdingRef.current ? 155 : -135;
      barVelRef.current = Math.max(-95, Math.min(95, barVelRef.current + accel * dt));
      barPosRef.current += barVelRef.current * dt;
      if (barPosRef.current < 0) {
        barPosRef.current = 0;
        barVelRef.current = Math.max(0, -barVelRef.current * 0.25);
      } else if (barPosRef.current > 100 - barHeight) {
        barPosRef.current = 100 - barHeight;
        barVelRef.current = Math.min(0, -barVelRef.current * 0.25);
      }

      // Fish smooth AI movement
      if (now >= nextRetargetAt) {
        fishTargetRef.current = 8 + Math.random() * 82;
        nextRetargetAt = now + 700 + Math.random() * 1000;
      }
      const diff = fishTargetRef.current - fishPosRef.current;
      const step = Math.sign(diff) * Math.min(Math.abs(diff), fishSpeed * dt);
      fishPosRef.current = Math.max(4, Math.min(92, fishPosRef.current + step));

      // Overlap check
      const fishCenter = fishPosRef.current + 4;
      const inside = fishCenter >= barPosRef.current && fishCenter <= barPosRef.current + barHeight;
      progressRef.current = Math.max(
        0,
        Math.min(100, progressRef.current + (inside ? 28 : -16) * dt),
      );

      setBarPos(barPosRef.current);
      setFishPos(fishPosRef.current);
      setProgress(progressRef.current);
      setInZone(inside);

      if (progressRef.current >= 100) {
        setPhase("submitting");
        onCastSuccess();
        return;
      }
      if (progressRef.current <= 0) {
        setPhase("escaped");
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [phase, zone, onCastSuccess]);

  // Keyboard controls (Space to hook / hold to reel, Esc to close)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key === " " || e.code === "Space") {
        e.preventDefault();
        e.stopPropagation();
        if (phase === "bite") {
          setPhase("reeling");
        } else if (phase === "reeling") {
          holdingRef.current = true;
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === " " || e.code === "Space") {
        holdingRef.current = false;
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
    };
  }, [phase, onClose]);

  const barHeight = zone === "reef" ? 24 : 28;
  const zoneLabel = ZONE_LABEL_TH[zone] ?? zone;
  const rarityInfo = catchResult ? (RARITY_TH[catchResult.rarity] ?? RARITY_TH.common) : null;

  const handleActionDown = () => {
    if (phase === "bite") {
      setPhase("reeling");
    } else if (phase === "reeling") {
      holdingRef.current = true;
    }
  };
  const handleActionUp = () => {
    holdingRef.current = false;
  };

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

      phase === "waiting" || phase === "bite"
        ? h(
            "div",
            {
              class: `fish-stage fish-stage--water${phase === "bite" ? " is-bite" : ""}`,
              onMouseDown: handleActionDown,
              onTouchStart: handleActionDown,
            },
            h("div", { class: "fish-bobber", "aria-hidden": true }, phase === "bite" ? "❗" : "🎣"),
            h(
              "div",
              { class: "fish-stage__msg" },
              phase === "bite"
                ? "ปลากินเบ็ดแล้ว! กด Space หรือคลิกทันที!"
                : "กำลังรอปลากินเบ็ด... อย่าเพิ่งกดนะ",
            ),
          )
        : null,

      phase === "reeling" || phase === "submitting"
        ? h(
            "div",
            {
              class: "fish-reel-wrap",
              onMouseDown: handleActionDown,
              onMouseUp: handleActionUp,
              onMouseLeave: handleActionUp,
              onTouchStart: handleActionDown,
              onTouchEnd: handleActionUp,
            },
            h(
              "div",
              { class: "fish-reel-track" },
              h("div", {
                class: `fish-reel-bar${inZone ? " is-hit" : ""}`,
                style: { bottom: `${barPos}%`, height: `${barHeight}%` },
              }),
              h(
                "div",
                { class: "fish-reel-target", style: { bottom: `${fishPos}%` } },
                "🐟",
              ),
            ),
            h(
              "div",
              { class: "fish-progress-col" },
              h(
                "div",
                { class: "fish-progress-track" },
                h("div", {
                  class: "fish-progress-fill",
                  style: { height: `${Math.round(progress)}%` },
                }),
              ),
              h("span", { class: "fish-progress-pct" }, `${Math.round(progress)}%`),
            ),
            h(
              "div",
              { class: "fish-reel-hint" },
              h("strong", null, phase === "submitting" ? "กำลังดึงปลาขึ้นฝั่ง..." : "กด Space / คลิกค้าง เพื่อยกแถบสีเขียว"),
              h("p", null, "เลี้ยงให้รูปปลาอยู่ในแถบสีเขียวจนหลอดเต็ม 100%"),
              h(
                "button",
                {
                  type: "button",
                  class: "econ-btn is-primary",
                  onMouseDown: handleActionDown,
                  onMouseUp: handleActionUp,
                },
                "ดึงสายเบ็ด (กดค้าง)",
              ),
            ),
          )
        : null,

      phase === "caught" && catchResult
        ? h(
            "div",
            { class: "fish-result is-caught" },
            h(ItemIcon, { itemId: catchResult.itemId, size: 56 }),
            h("div", { class: "fish-result__name" }, catchResult.name),
            rarityInfo
              ? h("span", { class: `fish-rarity is-${rarityInfo.tone}` }, rarityInfo.label)
              : null,
            h("p", { class: "fish-result__note" }, "เก็บปลาเข้ากระเป๋าเรียบร้อยแล้ว!"),
            h(
              "div",
              { class: "fish-result__actions" },
              h(
                "button",
                {
                  type: "button",
                  class: "econ-btn is-primary",
                  onClick: () => {
                    onRetry();
                    setPhase("waiting");
                  },
                },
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
                {
                  type: "button",
                  class: "econ-btn is-primary",
                  onClick: () => {
                    onRetry();
                    setPhase("waiting");
                  },
                },
                "ลองใหม่",
              ),
              h("button", { type: "button", class: "econ-btn", onClick: onClose }, "ปิด"),
            ),
          )
        : null,
    ),
  );
}
