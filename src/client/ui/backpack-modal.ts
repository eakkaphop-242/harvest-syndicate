import { h } from "preact";
import { useEffect, useState } from "preact/hooks";
import { BALANCE } from "../../shared/balance-config.js";
import { cropEatStamina } from "../../shared/upgrades.js";
import type { BagItem } from "../game/game-hud-model.js";
import { describeItemTh, freshnessLabelTh } from "../game/economy-model.js";
import { ItemIcon } from "./item-icon.js";
import "./economy-modals.css";

export interface BackpackModalProps {
  bag: readonly BagItem[];
  selectedSlot: number;
  busy: boolean;
  feedback: { tone: "ok" | "err"; text: string } | null;
  onSelectHotbarSlot: (slot: number) => void;
  onMakeCompost: (bags: number) => void;
  onEatCrop?: (slot: number) => void;
  onClose: () => void;
}

export function BackpackModal({
  bag,
  selectedSlot,
  busy,
  feedback,
  onSelectHotbarSlot,
  onMakeCompost,
  onEatCrop,
  onClose,
}: BackpackModalProps) {
  const [focusedSlot, setFocusedSlot] = useState<number>(selectedSlot);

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

  const totalSlots = Math.max(
    BALANCE.storage.backpack.startSlots,
    ...bag.map((b) => b.slot + 1),
  );
  const bySlot = new Map<number, BagItem>();
  for (const item of bag) bySlot.set(item.slot, item);

  const rottenPerBag = BALANCE.crops.fertilizer.compost.rottenPerBag;
  const rottenCount = bag
    .filter((item) => item.freshness === "rotten")
    .reduce((sum, item) => sum + item.qty, 0);
  const craftableBags = Math.floor(rottenCount / rottenPerBag);

  const focusedItem = bySlot.get(focusedSlot) ?? null;
  const focusedInfo = focusedItem ? describeItemTh(focusedItem.itemId) : null;
  const focusedFresh = focusedItem?.freshness ? freshnessLabelTh(focusedItem.freshness) : null;
  const focusedEatGain =
    focusedItem && focusedItem.freshness !== "rotten"
      ? cropEatStamina(focusedItem.itemId, focusedItem.star)
      : null;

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
            `ใช้งานอยู่ ${bag.length} / ${totalSlots} ช่อง · คลิกช่องเพื่อดูรายละเอียดหรือถือบน Hotbar (ช่อง 1–10)`,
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
        // Visual Icon Grid
        h(
          "section",
          { class: "econ-col", style: { marginBottom: "10px" } },
          h(
            "div",
            { class: "econ-col-head" },
            h("span", null, "ช่องเก็บของในกระเป๋า"),
            h("span", { class: "econ-cap-badge" }, "ช่อง 1–10 ผูกกับ Hotbar ด้านล่าง"),
          ),
          h(
            "div",
            { class: "bp-grid", role: "grid", "aria-label": "ตารางช่องกระเป๋า" },
            Array.from({ length: totalSlots }, (_, idx) => {
              const item = bySlot.get(idx);
              const info = item ? describeItemTh(item.itemId) : null;
              const isEquipped = idx === selectedSlot;
              const isFocused = idx === focusedSlot;
              const keyBadge = idx < 10 ? (idx === 9 ? "0" : String(idx + 1)) : String(idx + 1);
              return h(
                "button",
                {
                  key: idx,
                  type: "button",
                  class: `bp-slot${isEquipped ? " is-equipped" : ""}${isFocused ? " is-focused" : ""}${!item ? " is-empty" : ""}`,
                  title: info && item ? `${info.nameTh} ×${item.qty}` : `ช่องว่าง #${idx + 1}`,
                  onClick: () => {
                    setFocusedSlot(idx);
                    if (idx < 10) onSelectHotbarSlot(idx);
                  },
                },
                h("span", { class: "bp-slot__key" }, keyBadge),
                item
                  ? h(ItemIcon, { itemId: item.itemId, rotten: item.freshness === "rotten", size: 34 })
                  : null,
                item && item.star
                  ? h("span", { class: "bp-slot__star" }, `${item.star}★`)
                  : null,
                item && item.qty > 1
                  ? h("span", { class: "bp-slot__qty" }, String(item.qty))
                  : null,
                item && item.freshness === "rotten"
                  ? h("span", { class: "bp-slot__dot is-rotten", title: "เน่าแล้ว" })
                  : item && item.freshness === "downgraded"
                    ? h("span", { class: "bp-slot__dot is-warn", title: "เริ่มช้ำ" })
                    : null,
              );
            }),
          ),
          // Focused slot detail bar
          h(
            "div",
            { class: "bp-detail-bar" },
            focusedItem && focusedInfo
              ? [
                  h(ItemIcon, { itemId: focusedItem.itemId, rotten: focusedItem.freshness === "rotten", size: 36 }),
                  h(
                    "div",
                    { class: "bp-detail-bar__info" },
                    h("div", { class: "bp-detail-bar__title" }, `${focusedInfo.nameTh} ×${focusedItem.qty}`),
                    h(
                      "div",
                      { class: "econ-row-meta" },
                      h("span", { class: "econ-tag" }, `ช่อง #${focusedItem.slot + 1}`),
                      focusedItem.star
                        ? h("span", { class: "econ-tag is-star" }, `${focusedItem.star}★`)
                        : null,
                      focusedFresh
                        ? h("span", { class: `econ-tag is-${focusedFresh.tone}` }, focusedFresh.label)
                        : null,
                      focusedItem.slot === selectedSlot
                        ? h("span", { class: "econ-tag is-fresh" }, "กำลังถือบน Hotbar")
                        : null,
                    ),
                  ),
                  focusedEatGain != null && onEatCrop
                    ? h(
                        "button",
                        {
                          type: "button",
                          class: "econ-btn is-primary",
                          style: { marginLeft: "auto" },
                          disabled: busy,
                          onClick: () => onEatCrop(focusedItem.slot),
                        },
                        `กิน (+${focusedEatGain} พลังกาย)`,
                      )
                    : null,
                ]
              : h(
                  "div",
                  { class: "bp-detail-bar__empty" },
                  `ช่อง #${focusedSlot + 1} ว่างอยู่ — เก็บผลผลิต ตกปลา หรือซื้อเมล็ดที่ร้านมิ้นท์`,
                ),
          ),
        ),
        // Compost crafting strip
        h(
          "section",
          { class: "econ-col" },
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
              { class: "econ-row-leading" },
              h(ItemIcon, { itemId: "fertilizer.compost", size: 32 }),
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
                      class: "econ-btn is-secondary",
                      disabled: busy,
                      onClick: () => onMakeCompost(craftableBags),
                    },
                    `ทำทั้งหมด (${craftableBags})`,
                  )
                : null,
            ),
          ),
        ),
      ),
    ),
  );
}
