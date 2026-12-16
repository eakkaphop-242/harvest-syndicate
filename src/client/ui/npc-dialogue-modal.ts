import { h } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { BagItem } from "../game/game-hud-model.js";
import { describeItemTh } from "../game/economy-model.js";
import type { NpcDialogueView } from "../game/town-npcs.js";
import type { ActiveQuestItem } from "./journal-modal.js";
import "./onboarding-overlay.css";

export interface NpcDialogueModalProps {
  dialogue: NpcDialogueView;
  activeQuest: ActiveQuestItem | null;
  questCompletedText: string | null;
  bag: readonly BagItem[];
  busy: boolean;
  onDeliverQuest: (questId: number) => void;
  onOpenShop: () => void;
  onClose: () => void;
}

export function NpcDialogueModal({
  dialogue,
  activeQuest,
  questCompletedText,
  bag,
  busy,
  onDeliverQuest,
  onOpenShop,
  onClose,
}: NpcDialogueModalProps) {
  const [idx, setIdx] = useState(0);

  const lines = questCompletedText
    ? [questCompletedText]
    : activeQuest
      ? [activeQuest.storyAsk]
      : dialogue.lines;
  const isLast = idx >= lines.length - 1;
  const line = lines[idx] ?? "";

  useEffect(() => {
    setIdx(0);
  }, [dialogue.npcId, activeQuest?.id, questCompletedText]);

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

  const haveQty = activeQuest
    ? bag
        .filter((b) => b.itemId === activeQuest.wantItemId && b.freshness !== "rotten")
        .reduce((sum, b) => sum + b.qty, 0)
    : 0;
  const canDeliver = Boolean(activeQuest && !questCompletedText && haveQty >= activeQuest.wantQty && !busy);
  const wantName = activeQuest ? describeItemTh(activeQuest.wantItemId).nameTh : "";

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
          activeQuest && !questCompletedText
            ? h(
                "p",
                { className: "mint-intro-tip" },
                `คำขอ: ${wantName} ${haveQty}/${activeQuest.wantQty} ชิ้น · รางวัล +${activeQuest.rewardGold} G และความสนิท +${activeQuest.rewardAffinity}`,
              )
            : null,
        ),
      ),
      h(
        "div",
        { className: "mint-intro-footer" },
        h(
          "div",
          { className: "mint-intro-dots", "aria-hidden": true },
          lines.map((_, i) =>
            h("span", { key: i, className: `mint-intro-dot${i === idx ? " is-active" : ""}` }),
          ),
        ),
        h(
          "div",
          { className: "mint-intro-actions" },
          activeQuest && !questCompletedText
            ? h(
                "button",
                {
                  type: "button",
                  className: "mint-intro-btn mint-intro-btn--primary",
                  disabled: !canDeliver,
                  onClick: () => onDeliverQuest(activeQuest.id),
                },
                canDeliver ? `ส่ง${wantName} (${activeQuest.wantQty} ชิ้น)` : `ยังมีไม่ครบ (${haveQty}/${activeQuest.wantQty})`,
              )
            : null,
          dialogue.canOpenShop
            ? h(
                "button",
                {
                  type: "button",
                  className: `mint-intro-btn${activeQuest && !questCompletedText ? "" : " mint-intro-btn--primary"}`,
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
              className: `mint-intro-btn${dialogue.canOpenShop || (activeQuest && !questCompletedText) ? "" : " mint-intro-btn--primary"}`,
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
