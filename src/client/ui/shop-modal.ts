import { h } from "preact";
import { useEffect, useState } from "preact/hooks";
import { baseSellPrice, starMultiplier } from "../../shared/items.js";
import { fishShopSellPrice } from "../../shared/fishing.js";
import type { BagItem } from "../game/game-hud-model.js";
import {
  describeItemTh,
  formatGrowMinutesTh,
  freshnessLabelTh,
  seasonLabelTh,
  type ShopCatalogSnapshot,
} from "../game/economy-model.js";
import type { ToolKind } from "../../shared/upgrades.js";
import type { UpgradesSnapshot } from "../../server/modules/upgrades/service.js";
import { ItemIcon } from "./item-icon.js";
import "./economy-modals.css";

export interface ShopModalProps {
  coins: number;
  bag: readonly BagItem[];
  catalog: ShopCatalogSnapshot | null;
  upgrades?: UpgradesSnapshot | null;
  busy: boolean;
  feedback: { tone: "ok" | "err"; text: string } | null;
  onBuySeed: (itemId: string, qty: number) => void;
  onSellCrop: (slot: number, itemId: string, qty: number) => void;
  onUpgradeTool?: (kind: ToolKind) => void;
  onExpandLand?: () => void;
  onClose: () => void;
}

export function ShopModal({
  coins,
  bag,
  catalog,
  upgrades = null,
  busy,
  feedback,
  onBuySeed,
  onSellCrop,
  onUpgradeTool,
  onExpandLand,
  onClose,
}: ShopModalProps) {
  const [tab, setTab] = useState<"buy" | "sell" | "upgrades">("buy");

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

  const sellableItems = bag.filter((item) => (baseSellPrice(item.itemId) ?? fishShopSellPrice(item.itemId)) != null);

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
      { class: "econ-modal", role: "dialog", "aria-label": "ร้านเมล็ดพันธุ์ของมิ้นท์และตลาดผลผลิต" },
      h(
        "div",
        { class: "econ-modal-header" },
        h(
          "div",
          { class: "econ-modal-title-group" },
          h("h2", { class: "econ-modal-title" }, "ร้านเมล็ดพันธุ์ของมิ้นท์"),
          h(
            "p",
            { class: "econ-modal-subtitle" },
            catalog
              ? `ฤดู${seasonLabelTh(catalog.season)} · ซื้อเมล็ดพันธุ์ประจำฤดูหรือขายผลผลิตสดรับเงินทันที (ไม่มีค่าบริการ Shipping Bin)`
              : "กำลังโหลดรายการร้านค้า...",
          ),
        ),
        h(
          "div",
          { class: "econ-modal-header-right" },
          h(
            "div",
            { class: "econ-gold-pill" },
            h("img", { class: "econ-gold-icon", src: "/game/sprites/ui/hud/coin-icon.png", alt: "" }),
            h("span", null, `${coins.toLocaleString("en-US")} G`),
          ),
          h("button", { type: "button", class: "econ-close-btn", onClick: onClose, "aria-label": "ปิดร้านค้า" }, "×"),
        ),
      ),
      h(
        "div",
        { class: "econ-tabs", role: "tablist" },
        h(
          "button",
          {
            type: "button",
            role: "tab",
            "aria-selected": tab === "buy",
            class: `econ-tab${tab === "buy" ? " is-active" : ""}`,
            onClick: () => setTab("buy"),
          },
          "ซื้อเมล็ดพันธุ์ประจำฤดู",
        ),
        h(
          "button",
          {
            type: "button",
            role: "tab",
            "aria-selected": tab === "sell",
            class: `econ-tab${tab === "sell" ? " is-active" : ""}`,
            onClick: () => setTab("sell"),
          },
          `ขายผลผลิตสด (${sellableItems.length})`,
        ),
        h(
          "button",
          {
            type: "button",
            role: "tab",
            "aria-selected": tab === "upgrades",
            class: `econ-tab${tab === "upgrades" ? " is-active" : ""}`,
            onClick: () => setTab("upgrades"),
          },
          "เครื่องมือ & ที่ดิน (B6)",
        ),
      ),
      feedback
        ? h("div", { class: `econ-status-banner ${feedback.tone === "ok" ? "is-ok" : "is-err"}` }, feedback.text)
        : null,
      h(
        "div",
        { class: "econ-body" },
        tab === "upgrades"
          ? !upgrades
            ? h("div", { class: "econ-empty" }, "กำลังโหลดข้อมูลเครื่องมือและที่ดิน...")
            : h(
                "div",
                { class: "econ-list" },
                // B6 Land Expansion section
                h(
                  "section",
                  { class: "econ-col" },
                  h(
                    "div",
                    { class: "econ-col-head" },
                    h("span", null, "ขยายที่ดินแปลงฟาร์ม (B6)"),
                    h(
                      "span",
                      { class: "econ-cap-badge" },
                      upgrades.land
                        ? `แปลง #${upgrades.land.plot} · เปิดแล้ว ${upgrades.land.level}/${upgrades.land.maxLevel} โซน`
                        : "ยังไม่มีแปลงฟาร์ม",
                    ),
                  ),
                  upgrades.land
                    ? h(
                        "div",
                        { class: "econ-list" },
                        h(
                          "div",
                          { class: "econ-row" },
                          h(
                            "div",
                            { class: "econ-row-info" },
                            h(
                              "div",
                              { class: "econ-row-title" },
                              upgrades.land.nextLevel != null
                                ? `เปิดโซนที่ดินขั้น ${upgrades.land.nextLevel} (รื้อรั้วและเคลียร์ต้นไม้)`
                                : "ปลดล็อกที่ดินครบทั้ง 6 โซนแล้ว!",
                            ),
                            h(
                              "div",
                              { class: "econ-row-meta" },
                              upgrades.land.levels.map((lv) =>
                                h(
                                  "span",
                                  {
                                    key: lv.level,
                                    class: `econ-tag${lv.unlocked ? " is-fresh" : ""}`,
                                  },
                                  `${lv.unlocked ? "✓" : "🔒"} ขั้น ${lv.level} (${lv.w}×${lv.h})`,
                                ),
                              ),
                            ),
                          ),
                          upgrades.land.nextPrice != null
                            ? h(
                                "div",
                                { class: "econ-row-actions" },
                                h(
                                  "button",
                                  {
                                    type: "button",
                                    class: "econ-btn is-primary",
                                    disabled: busy || coins < upgrades.land.nextPrice,
                                    onClick: () => onExpandLand?.(),
                                  },
                                  `ขยายที่ดิน (${upgrades.land.nextPrice.toLocaleString("en-US")} G)`,
                                ),
                              )
                            : null,
                        ),
                      )
                    : h("div", { class: "econ-empty" }, "ต้องมีแปลงฟาร์มในซอยฟาร์มก่อนจึงจะขยายที่ดินได้"),
                ),
                // Tool Upgrade section
                h(
                  "section",
                  { class: "econ-col" },
                  h(
                    "div",
                    { class: "econ-col-head" },
                    h("span", null, "อัปเกรดเครื่องมือช่างตีเหล็ก"),
                    h("span", { class: "econ-cap-badge" }, "ไม้ → ทองแดง → เหล็ก → ทอง → อิริเดียม"),
                  ),
                  h(
                    "div",
                    { class: "econ-list" },
                    upgrades.tools.map((tool) => {
                      const canUpgrade =
                        !busy &&
                        tool.owned &&
                        tool.nextTier != null &&
                        tool.nextPrice != null &&
                        coins >= tool.nextPrice;
                      return h(
                        "div",
                        { key: tool.kind, class: "econ-row" },
                        h(
                          "div",
                          { class: "econ-row-leading" },
                          h(ItemIcon, {
                            itemId: tool.nextItemId ?? tool.currentItemId ?? `tool.${tool.kind}.wood`,
                            size: 34,
                          }),
                          h(
                            "div",
                            { class: "econ-row-info" },
                            h(
                              "div",
                              { class: "econ-row-title" },
                              `${tool.nameTh}${tool.currentTierLabelTh ? ` (${tool.currentTierLabelTh})` : ""}`,
                              tool.nextTierLabelTh
                                ? h("span", { class: "econ-tag is-market" }, `→ ${tool.nextTierLabelTh}`)
                                : h("span", { class: "econ-tag is-fresh" }, "ระดับสูงสุด"),
                            ),
                            h(
                              "div",
                              { class: "econ-row-meta" },
                              tool.currentEffectTh
                                ? h("span", { class: "econ-tag" }, `ปัจจุบัน: ${tool.currentEffectTh}`)
                                : null,
                              tool.nextEffectTh
                                ? h("span", { class: "econ-tag is-fresh" }, `ขั้นถัดไป: ${tool.nextEffectTh}`)
                                : null,
                            ),
                          ),
                        ),
                        h(
                          "div",
                          { class: "econ-row-actions" },
                          tool.owned && tool.nextPrice != null
                            ? h(
                                "button",
                                {
                                  type: "button",
                                  class: "econ-btn is-primary",
                                  disabled: !canUpgrade,
                                  onClick: () => onUpgradeTool?.(tool.kind),
                                },
                                `อัปเกรด (${tool.nextPrice.toLocaleString("en-US")} G)`,
                              )
                            : !tool.owned
                              ? h("span", { class: "econ-tag" }, "ไม่มีในกระเป๋า")
                              : h("span", { class: "econ-tag is-star" }, "MAX"),
                        ),
                      );
                    }),
                  ),
                ),
              )
          : !catalog
          ? h("div", { class: "econ-empty" }, "กำลังโหลดข้อมูลตลาด...")
          : tab === "buy"
            ? h(
                "div",
                { class: "econ-seed-grid" },
                catalog.seeds.map((seed) => {
                  const mult = catalog.marketMultipliers[seed.cropId] ?? 1;
                  const marketPct = Math.round(mult * 100);
                  const estSell = Math.floor(seed.baseSellPrice * mult * catalog.winterSellMultiplier);
                  const canBuy1 = !busy && coins >= seed.seedPrice;
                  const canBuy5 = !busy && coins >= seed.seedPrice * 5;
                  return h(
                    "div",
                    { key: seed.itemId, class: "econ-seed-card" },
                    h(
                      "div",
                      { class: "econ-seed-top" },
                      h(
                        "div",
                        { class: "econ-row-leading" },
                        h(ItemIcon, { itemId: seed.itemId, size: 34 }),
                        h(
                          "div",
                          { class: "econ-row-info" },
                          h("div", { class: "econ-row-title" }, `เมล็ด${seed.nameTh}`),
                          h(
                            "div",
                            { class: "econ-row-meta" },
                            h("span", { class: "econ-tag" }, `โต ${formatGrowMinutesTh(seed.growRealMinutes)}`),
                            seed.regrowRealMinutes != null
                              ? h("span", { class: "econ-tag is-fresh" }, `เก็บซ้ำ ×${seed.yieldPerHarvest}`)
                              : null,
                            h("span", { class: "econ-tag is-market" }, `ราคาตลาด ${marketPct}% (~${estSell} G)`),
                          ),
                        ),
                      ),
                      h("div", { class: "econ-seed-price" }, `${seed.seedPrice} G`),
                    ),
                    h(
                      "div",
                      { class: "econ-seed-actions" },
                      h(
                        "button",
                        {
                          type: "button",
                          class: "econ-btn",
                          disabled: !canBuy1,
                          onClick: () => onBuySeed(seed.itemId, 1),
                        },
                        "ซื้อ 1",
                      ),
                      h(
                        "button",
                        {
                          type: "button",
                          class: "econ-btn is-primary",
                          disabled: !canBuy5,
                          onClick: () => onBuySeed(seed.itemId, 5),
                        },
                        `ซื้อ 5 (${seed.seedPrice * 5} G)`,
                      ),
                    ),
                  );
                }),
              )
            : sellableItems.length === 0
              ? h("div", { class: "econ-empty" }, "ยังไม่มีผลผลิตในกระเป๋า — ลองปลูกและเก็บเกี่ยวผักจากแปลงฟาร์มก่อนนะ!")
              : h(
                  "div",
                  { class: "econ-list" },
                  sellableItems.map((item) => {
                    const desc = describeItemTh(item.itemId);
                    const rotten = item.freshness === "rotten";
                    const fresh = item.freshness ? freshnessLabelTh(item.freshness) : null;
                    const base = baseSellPrice(item.itemId) ?? fishShopSellPrice(item.itemId) ?? 0;
                    const mult = catalog.marketMultipliers[item.itemId] ?? 1;
                    const estUnit = rotten
                      ? 0
                      : Math.floor(base * starMultiplier(item.star ?? null) * catalog.winterSellMultiplier * mult);
                    return h(
                      "div",
                      { key: `${item.slot}-${item.itemId}`, class: `econ-row${rotten ? " is-disabled" : ""}` },
                      h(
                        "div",
                        { class: "econ-row-leading" },
                        h(ItemIcon, { itemId: item.itemId, rotten, size: 32 }),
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
                            fresh ? h("span", { class: `econ-tag is-${fresh.tone}` }, fresh.label) : null,
                            rotten
                              ? h("span", null, "ขายไม่ได้ (ใช้ทำปุ๋ยหมักแทนได้)")
                              : h("span", { class: "econ-tag is-market" }, `~${estUnit} G/ชิ้น (ตลาด ${Math.round(mult * 100)}%)`),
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
                            disabled: busy || rotten,
                            onClick: () => onSellCrop(item.slot, item.itemId, 1),
                          },
                          "ขาย 1",
                        ),
                        item.qty > 1
                          ? h(
                              "button",
                              {
                                type: "button",
                                class: "econ-btn is-primary",
                                disabled: busy || rotten,
                                onClick: () => onSellCrop(item.slot, item.itemId, item.qty),
                              },
                              "ขายทั้งหมด",
                            )
                          : null,
                      ),
                    );
                  }),
                ),
      ),
    ),
  );
}
