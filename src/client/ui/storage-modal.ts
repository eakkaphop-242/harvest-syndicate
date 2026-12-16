import { h } from "preact";
import { useEffect } from "preact/hooks";
import { storeAccepts, type StoreId } from "../../shared/inventory.js";
import type { BagItem } from "../game/game-hud-model.js";
import {
  describeItemTh,
  freshnessLabelTh,
  STORE_META,
  type StoreSnapshot,
} from "../game/economy-model.js";
import { ItemIcon } from "./item-icon.js";
import "./economy-modals.css";

export interface StorageModalProps {
  storeKind: StoreId;
  tileX: number;
  tileY: number;
  bag: readonly BagItem[];
  store: StoreSnapshot;
  busy: boolean;
  feedback: { tone: "ok" | "err"; text: string } | null;
  onDeposit: (slot: number, itemId: string, qty: number) => void;
  onWithdraw: (id: number, qty: number) => void;
  onClose: () => void;
}

export function StorageModal({
  storeKind,
  bag,
  store,
  busy,
  feedback,
  onDeposit,
  onWithdraw,
  onClose,
}: StorageModalProps) {
  const meta = STORE_META[storeKind];
  const used = store.items.reduce((sum, item) => sum + item.qty, 0);
  const capText = store.limit == null ? `${used} ชิ้น (ไม่จำกัด)` : `${used} / ${store.limit} ชิ้น`;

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
      { class: "econ-modal", role: "dialog", "aria-label": meta.titleTh },
      h(
        "div",
        { class: "econ-modal-header" },
        h(
          "div",
          { class: "econ-modal-title-group" },
          h("h2", { class: "econ-modal-title" }, meta.titleTh),
          h("p", { class: "econ-modal-subtitle" }, meta.subtitleTh),
        ),
        h(
          "div",
          { class: "econ-modal-header-right" },
          h("button", { type: "button", class: "econ-close-btn", onClick: onClose, "aria-label": "ปิดหน้าต่าง" }, "×"),
        ),
      ),
      feedback
        ? h("div", { class: `econ-status-banner ${feedback.tone === "ok" ? "is-ok" : "is-err"}` }, feedback.text)
        : null,
      h(
        "div",
        { class: "econ-body" },
        h(
          "div",
          { class: "econ-split" },
          // Left column: Backpack
          h(
            "section",
            { class: "econ-col" },
            h(
              "div",
              { class: "econ-col-head" },
              h("span", null, "กระเป๋าของคุณ"),
              h("span", { class: "econ-cap-badge" }, meta.acceptHintTh),
            ),
            bag.length === 0
              ? h("div", { class: "econ-empty" }, "กระเป๋าว่างอยู่")
              : h(
                  "div",
                  { class: "econ-list" },
                  bag.map((item) => {
                    const desc = describeItemTh(item.itemId);
                    const rotten = item.freshness === "rotten";
                    const allowed = storeAccepts(storeKind, item.itemId, rotten);
                    const fresh = item.freshness ? freshnessLabelTh(item.freshness) : null;
                    return h(
                      "div",
                      { key: `${item.slot}-${item.itemId}`, class: `econ-row${allowed ? "" : " is-disabled"}` },
                      h(
                        "div",
                        { class: "econ-row-leading" },
                        h(ItemIcon, { itemId: item.itemId, rotten, size: 30 }),
                        h(
                          "div",
                          { class: "econ-row-info" },
                          h(
                            "div",
                            { class: "econ-row-title" },
                            h("span", null, `${desc.nameTh} ×${item.qty}`),
                            item.star != null ? h("span", { class: "econ-tag is-star" }, `${item.star}★`) : null,
                          ),
                          h(
                            "div",
                            { class: "econ-row-meta" },
                            h("span", null, `ช่อง ${item.slot + 1}`),
                            fresh && desc.kind === "crop"
                              ? h("span", { class: `econ-tag is-${fresh.tone}` }, fresh.label)
                              : null,
                            !allowed ? h("span", null, "ใส่ที่เก็บนี้ไม่ได้") : null,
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
                            disabled: busy || !allowed,
                            onClick: () => onDeposit(item.slot, item.itemId, 1),
                          },
                          "ฝาก 1",
                        ),
                        item.qty > 1
                          ? h(
                              "button",
                              {
                                type: "button",
                                class: "econ-btn is-primary",
                                disabled: busy || !allowed,
                                onClick: () => onDeposit(item.slot, item.itemId, item.qty),
                              },
                              "ทั้งหมด",
                            )
                          : null,
                      ),
                    );
                  }),
                ),
          ),
          // Right column: Store contents
          h(
            "section",
            { class: "econ-col" },
            h(
              "div",
              { class: "econ-col-head" },
              h("span", null, "ของในที่เก็บ"),
              h("span", { class: "econ-cap-badge" }, capText),
            ),
            store.items.length === 0
              ? h("div", { class: "econ-empty" }, "ยังไม่มีของในที่เก็บนี้")
              : h(
                  "div",
                  { class: "econ-list" },
                  store.items.map((item) => {
                    const desc = describeItemTh(item.itemId);
                    const fresh = freshnessLabelTh(item.freshness);
                    return h(
                      "div",
                      { key: item.id, class: "econ-row" },
                      h(
                        "div",
                        { class: "econ-row-leading" },
                        h(ItemIcon, { itemId: item.itemId, rotten: item.freshness === "rotten", size: 30 }),
                        h(
                          "div",
                          { class: "econ-row-info" },
                          h(
                            "div",
                            { class: "econ-row-title" },
                            h("span", null, `${desc.nameTh} ×${item.qty}`),
                            item.star != null ? h("span", { class: "econ-tag is-star" }, `${item.star}★`) : null,
                          ),
                          h(
                            "div",
                            { class: "econ-row-meta" },
                            desc.kind === "crop"
                              ? h("span", { class: `econ-tag is-${fresh.tone}` }, fresh.label)
                              : null,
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
                            disabled: busy,
                            onClick: () => onWithdraw(item.id, 1),
                          },
                          "ถอน 1",
                        ),
                        item.qty > 1
                          ? h(
                              "button",
                              {
                                type: "button",
                                class: "econ-btn is-primary",
                                disabled: busy,
                                onClick: () => onWithdraw(item.id, item.qty),
                              },
                              "ทั้งหมด",
                            )
                          : null,
                      ),
                    );
                  }),
                ),
          ),
        ),
      ),
    ),
  );
}
