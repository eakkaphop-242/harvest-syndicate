import { h } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { NpcDialogueView } from "../game/town-npcs.js";
import "./onboarding-overlay.css";

export interface NpcDialogueModalProps {
  dialogue: NpcDialogueView;
  onOpenShop: () => void;
  onClose: () => void;
}

export function NpcDialogueModal({ dialogue, onOpenShop, onClose }: NpcDialogueModalProps) {
  const [idx, setIdx] = useState(0);
  const isLast = idx >= dialogue.lines.length - 1;
  const line = dialogue.lines[idx] ?? "";

  useEffect(() => {
    setIdx(0);
  }, [dialogue.npcId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        e.stopPropagation();
        if (isLast) onClose();
        else setIdx((i) => i + 1);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [isLast, onClose]);

  return h(
    "div",
    {
      className: "mint-intro-backdrop",
      onClick: (e: MouseEvent) => {
        if (e.target === e.currentTarget) onClose();
      },
    },
    h(
      "div",
      { className: "mint-intro-box", role: "dialog", "aria-label": `บทสนทนากับ${dialogue.nameTh}` },
      h("div", { className: "wood-plaque mint-intro-speaker" }, `${dialogue.nameTh} · ${dialogue.roleTh}`),
      h(
        "div",
        { className: "mint-intro-body" },
        h(
          "div",
          { className: "mint-intro-emblem", "aria-hidden": true },
          h("img", {
            src: dialogue.npcId === "mint" ? "/game/sprites/crops/green-onion-seed.png" : "/game/sprites/ui/hud/coin-icon.png",
            alt: "",
          }),
        ),
        h(
          "div",
          { className: "mint-intro-copy" },
          h("p", { className: "mint-intro-text" }, line),
        ),
      ),
      h(
        "div",
        { className: "mint-intro-footer" },
        h(
          "div",
          { className: "mint-intro-dots", "aria-hidden": true },
          dialogue.lines.map((_, i) =>
            h("span", { key: i, className: `mint-intro-dot${i === idx ? " is-active" : ""}` }),
          ),
        ),
        h(
          "div",
          { className: "mint-intro-actions" },
          dialogue.canOpenShop
            ? h(
                "button",
                {
                  type: "button",
                  className: "mint-intro-btn mint-intro-btn--primary",
                  onClick: () => {
                    onClose();
                    onOpenShop();
                  },
                },
                "เปิดร้านเมล็ดพันธุ์",
              )
            : null,
          h(
            "button",
            {
              type: "button",
              className: `mint-intro-btn${dialogue.canOpenShop ? "" : " mint-intro-btn--primary"}`,
              onClick: () => {
                if (isLast) onClose();
                else setIdx((i) => i + 1);
              },
            },
            isLast ? "ปิด (Esc)" : "ถัดไป",
          ),
        ),
      ),
    ),
  );
}
