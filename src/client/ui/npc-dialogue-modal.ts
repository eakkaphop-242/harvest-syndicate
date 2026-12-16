import { h } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { BagItem } from "../game/game-hud-model.js";
import { describeItemTh } from "../game/economy-model.js";
import type { NpcDialogueView } from "../game/town-npcs.js";
import type { ActiveQuestItem } from "./journal-modal.js";
import { ItemIcon } from "./item-icon.js";
import "./npc-dialogue-modal.css";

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
      ? [dialogue.lines[0] ?? "", activeQuest.storyAsk]
      : dialogue.lines;

  useEffect(() => {
    setIdx(0);
  }, [dialogue.npcId, activeQuest?.id, questCompletedText]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === " " || e.key === "Enter" || e.key === "f" || e.key === "F") {
        e.preventDefault();
        e.stopPropagation();
        if (idx < lines.length - 1) setIdx((n) => n + 1);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [idx, lines.length, onClose]);

  const isLast = idx >= lines.length - 1;
  const line = lines[idx] ?? "";

  const haveQty = activeQuest
    ? bag
        .filter((b) => b.itemId === activeQuest.wantItemId && b.freshness !== "rotten")
        .reduce((s, b) => s + b.qty, 0)
    : 0;
  const canDeliver = Boolean(activeQuest && !questCompletedText && haveQty >= activeQuest.wantQty && !busy);
  const wantName = activeQuest ? describeItemTh(activeQuest.wantItemId).nameTh : "";

  return h(
    "div",
    {
      class: "npc-dlg-wrap",
      role: "dialog",
      "aria-label": `บทสนทนากับ${dialogue.nameTh}`,
    },
    h(
      "div",
      { class: "npc-dlg-box" },
      h(
        "div",
        { class: "npc-dlg-head" },
        h("span", { class: "npc-dlg-speaker" }, `${dialogue.nameTh} · ${dialogue.roleTh}`),
        h(
          "button",
          { type: "button", class: "npc-dlg-close", onClick: onClose, "aria-label": "ปิดบทสนทนา" },
          "×",
        ),
      ),
      h(
        "div",
        { class: "npc-dlg-body" },
        h(
          "div",
          { class: "npc-dlg-portrait", "aria-hidden": true },
          h(ItemIcon, {
            itemId: activeQuest
              ? activeQuest.wantItemId
              : dialogue.npcId === "mint"
                ? "seed.spring.fast"
                : "crop.spring.mid",
            size: 44,
          }),
        ),
        h(
          "div",
          { class: "npc-dlg-content" },
          h("p", { class: "npc-dlg-text" }, line),
          activeQuest && !questCompletedText
            ? h(
                "div",
                { class: "npc-dlg-quest-strip" },
                h(ItemIcon, { itemId: activeQuest.wantItemId, size: 22 }),
                h(
                  "span",
                  null,
                  `คำขอ: ${wantName} (${haveQty}/${activeQuest.wantQty}) · รางวัล +${activeQuest.rewardGold} G · ความสนิท +${activeQuest.rewardAffinity}`,
                ),
              )
            : null,
        ),
      ),
      h(
        "div",
        { class: "npc-dlg-footer" },
        h(
          "div",
          { class: "npc-dlg-dots", "aria-hidden": true },
          lines.map((_, i) =>
            h("span", { key: i, class: `npc-dlg-dot${i === idx ? " is-active" : ""}` }),
          ),
        ),
        h(
          "div",
          { class: "npc-dlg-actions" },
          activeQuest && !questCompletedText
            ? h(
                "button",
                {
                  type: "button",
                  class: "npc-dlg-btn is-primary",
                  disabled: !canDeliver,
                  onClick: () => onDeliverQuest(activeQuest.id),
                },
                canDeliver ? `ส่ง${wantName} (${activeQuest.wantQty})` : `ยังมีไม่ครบ (${haveQty}/${activeQuest.wantQty})`,
              )
            : null,
          dialogue.canOpenShop
            ? h(
                "button",
                {
                  type: "button",
                  class: `npc-dlg-btn${activeQuest && !questCompletedText ? "" : " is-primary"}`,
                  onClick: () => {
                    onClose();
                    onOpenShop();
                  },
                },
                "เปิดร้านเมล็ด & อัปเกรด",
              )
            : null,
          !isLast
            ? h(
                "button",
                {
                  type: "button",
                  class: "npc-dlg-btn",
                  onClick: () => setIdx((n) => n + 1),
                },
                "ถัดไป ▸",
              )
            : h(
                "button",
                {
                  type: "button",
                  class: "npc-dlg-btn",
                  onClick: onClose,
                },
                "จบการสนทนา",
              ),
        ),
      ),
    ),
  );
}
