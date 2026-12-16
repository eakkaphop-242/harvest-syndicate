import { h } from "preact";
import { useEffect } from "preact/hooks";
import { BALANCE } from "../../shared/balance-config.js";
import type { BagItem } from "../game/game-hud-model.js";
import { describeItemTh, freshnessLabelTh } from "../game/economy-model.js";
import "./economy-modals.css";

export interface BackpackModalProps {
  bag: readonly BagItem[];
  selectedSlot: number;
  busy: boolean;
  feedback: { tone: "ok" | "err"; text: string } | null;
  onSelectHotbarSlot: (slot: number) => void;
  onMakeCompost: (bags: number) => void;
  onClose: () => void;
}

export function BackpackModal({
  bag,
  selectedSlot,
  busy,
  feedback,
  onSelectHotbarSlot,
  onMakeCompost,
  onClose,
}: BackpackModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const rottenPerBag = BALANCE.crops.fertilizer.compost.rottenPerBag;
  const rottenCount = bag
    .filter((item) => item.freshness === "rotten")
    .reduce((sum, item) => sum + item.qty, 0);
  const craftableBags = Math.floor(rottenCount / rottenPerBag);

  const sortedBag = [...bag].sort((a, b) => a.slot - b.slot);

  return h(
    "div",
    {
      class: "econ-modal-backdrop",
      onClick: (e: MouseEvent) => {
        if (e.target === e.currentTarget) onClose();
      },
    },
    h(
      "div",
      { class: "econ-modal", role: "dialog", "aria-label": "กระเป๋าและทำปุ๋ยหมัก" },
      h(
        "div",
        { class: "econ-modal-header" },
        h(
          "div",
          { class: "econ-modal-title-group" },
          h("h2", { class: "econ-modal-title" }, "กระเป๋าของคุณ (Backpack)"),
          h(
            "p",
            { class: "econ-modal-subtitle" },
            `ใช้งานอยู่ ${sortedBag.length} / ${BALANCE.storage.backpack.startSlots} ช่อง · ตรวจความสดไอเทมและทำปุ๋ยหมักจากผักเน่าได้ทันที`,
          ),
        ),
        h(
          "div",
          { class: "econ-modal-header-right" },
          h("button", { type: "button", class: "econ-close-btn", onClick: onClose, "aria-label": "ปิดกระเป๋า" }, "×"),
        ),
      ),
      feedback
        ? h("div", { class: `econ-status-banner ${feedback.tone === "ok" ? "is-ok" : "is-err"}` }, feedback.text)
        : null,
      h(
        "div",
        { class: "econ-body" },
        // Compost crafting strip
        h(
          "section",
          { class: "econ-col", style: { marginBottom: "10px" } },
          h(
            "div",
            { class: "econ-col-head" },
            h("span", null, "ทำปุ๋ยหมัก (Compost)"),
            h("span", { class: "econ-cap-badge" }, `ผักเน่า ${rottenPerBag} ชิ้น → ปุ๋ยหมัก 1 ถุง (โตไวขึ้น 10%)`),
          ),
          h(
            "div",
            { class: "econ-row" },
            h(
              "div",
              { class: "econ-row-info" },
              h("div", { class: "econ-row-title" }, `ผักเน่าในกระเป๋า: ${rottenCount} ชิ้น`),
              h(
                "div",
                { class: "econ-row-meta" },
                craftableBags > 0
                  ? h("span", { class: "econ-tag is-fresh" }, `ทำปุ๋ยหมักได้สูงสุด ${craftableBags} ถุง`)
                  : h("span", null, `ต้องมีผักเน่าอย่างน้อย ${rottenPerBag} ชิ้น (เก็บจากต้นเหี่ยวหรือผักที่เน่าแล้ว)`),
              ),
            ),
            h(
              "div",
              { class: "econ-row-actions" },
              h(
                "button",
                {
                  type: "button",
                  class: "econ-btn",
                  disabled: busy || craftableBags < 1,
                  onClick: () => onMakeCompost(1),
                },
                "ทำ 1 ถุง",
              ),
              craftableBags > 1
                ? h(
                    "button",
                    {
                      type: "button",
                      class: "econ-btn is-primary",
                      disabled: busy,
                      onClick: () => onMakeCompost(craftableBags),
                    },
                    `ทำทั้งหมด (${craftableBags})`,
                  )
                : null,
            ),
          ),
        ),
        // Backpack slots list
        h(
          "section",
          { class: "econ-col" },
          h(
            "div",
            { class: "econ-col-head" },
            h("span", null, "รายการไอเทมในกระเป๋า"),
            h("span", { class: "econ-cap-badge" }, "ช่อง 1–10 ผูกกับแถบ Hotbar ด้านล่าง"),
          ),
          sortedBag.length === 0
            ? h("div", { class: "econ-empty" }, "กระเป๋าว่างอยู่")
            : h(
                "div",
                { class: "econ-list" },
                sortedBag.map((item) => {
                  const desc = describeItemTh(item.itemId);
                  const fresh = item.freshness ? freshnessLabelTh(item.freshness) : null;
                  const isHotbar = item.slot < 10;
                  const isSelected = item.slot === selectedSlot;
                  return h(
                    "div",
                    { key: `${item.slot}-${item.itemId}`, class: "econ-row" },
                    h(
                      "div",
                      { class: "econ-row-info" },
                      h(
                        "div",
                        { class: "econ-row-title" },
                        h("span", null, `${desc.nameTh} ×${item.qty}`),
                        item.star != null ? h("span", { class: "econ-tag is-star" }, `${item.star}★`) : null,
                        isSelected ? h("span", { class: "econ-tag is-fresh" }, "กำลังถืออยู่") : null,
                      ),
                      h(
                        "div",
                        { class: "econ-row-meta" },
                        h("span", null, isHotbar ? `Hotbar ช่อง ${item.slot + 1}` : `กระเป๋าช่อง ${item.slot + 1}`),
                        fresh && desc.kind === "crop"
                          ? h("span", { class: `econ-tag is-${fresh.tone}` }, fresh.label)
                          : null,
                      ),
                    ),
                    isHotbar
                      ? h(
                          "div",
                          { class: "econ-row-actions" },
                          h(
                            "button",
                            {
                              type: "button",
                              class: `econ-btn${isSelected ? "" : " is-primary"}`,
                              disabled: isSelected,
                              onClick: () => onSelectHotbarSlot(item.slot),
                            },
                            isSelected ? "ถืออยู่แล้ว" : "หยิบถือ",
                          ),
                        )
                      : null,
                  );
                }),
              ),
        ),
      ),
    ),
  );
}
