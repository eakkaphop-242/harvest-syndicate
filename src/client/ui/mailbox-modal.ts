import { h } from "preact";
import { useEffect } from "preact/hooks";
import "./economy-modals.css";

export interface UnpaidBillItem {
  id: number;
  kind: string;
  amount: number;
  lateFee: number;
  seized: number;
  owed: number;
  issuedAt: string;
  warn: boolean;
  graceLeftHours: number;
}

export interface AbsenceSummaryView {
  since: string;
  binIncome: number;
  binSales: number;
  billsPaid: number;
  billsPaidCount: number;
  lateFees: number;
  seizedValue: number;
  theft: {
    crop: { times: number; qty: number; value: number };
    shippingBin: { times: number; qty: number; value: number };
  };
}

export interface MarketSummarySnapshot {
  absence: AbsenceSummaryView;
  unpaidBills: UnpaidBillItem[];
  totalOwed: number;
}

export interface MailboxModalProps {
  coins: number;
  summary: MarketSummarySnapshot | null;
  busy: boolean;
  feedback: { tone: "ok" | "err"; text: string } | null;
  onPayBill: (billId: number) => void;
  onClose: () => void;
}

const BILL_KIND_TH: Record<string, string> = {
  "fridge.power": "ค่าไฟตู้เย็น",
  "plot.upkeep": "ค่าดูแลแปลงฟาร์ม",
  "town.tax": "ภาษีหมู่บ้าน",
};

export function MailboxModal({
  coins,
  summary,
  busy,
  feedback,
  onPayBill,
  onClose,
}: MailboxModalProps) {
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

  const abs = summary?.absence;
  const hasAbsenceEvents = Boolean(
    abs &&
      (abs.binSales > 0 ||
        abs.billsPaidCount > 0 ||
        abs.lateFees > 0 ||
        abs.seizedValue > 0 ||
        abs.theft.crop.times > 0 ||
        abs.theft.shippingBin.times > 0),
  );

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
      { class: "econ-modal", role: "dialog", "aria-label": "ตู้จดหมาย บิล และสรุปเหตุการณ์" },
      h(
        "div",
        { class: "econ-modal-header" },
        h(
          "div",
          { class: "econ-modal-title-group" },
          h("h2", { class: "econ-modal-title" }, "ตู้จดหมาย & บิลค้างจ่าย"),
          h("p", { class: "econ-modal-subtitle" }, "สรุปรายได้ Shipping Bin, บิล Auto-Pay, และบิลที่รอชำระ"),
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
          h("button", { type: "button", class: "econ-close-btn", onClick: onClose, "aria-label": "ปิดตู้จดหมาย" }, "×"),
        ),
      ),
      feedback
        ? h("div", { class: `econ-status-banner ${feedback.tone === "ok" ? "is-ok" : "is-err"}` }, feedback.text)
        : null,
      h(
        "div",
        { class: "econ-body" },
        !summary
          ? h("div", { class: "econ-empty" }, "กำลังโหลดข้อมูลจดหมายและบิล...")
          : h(
              "div",
              { class: "econ-split" },
              // Left column: Absence Summary
              h(
                "section",
                { class: "econ-col" },
                h(
                  "div",
                  { class: "econ-col-head" },
                  h("span", null, "สรุปเหตุการณ์ระหว่างไม่อยู่"),
                  h("span", { class: "econ-cap-badge" }, "อัปเดตล่าสุด"),
                ),
                !hasAbsenceEvents
                  ? h("div", { class: "econ-empty" }, "หมู่บ้านสงบสุขดี ไม่มีเหตุการณ์ใหม่ระหว่างที่คุณไม่อยู่")
                  : h(
                      "div",
                      { class: "econ-list" },
                      abs!.binSales > 0
                        ? h(
                            "div",
                            { class: "econ-row" },
                            h(
                              "div",
                              { class: "econ-row-info" },
                              h("div", { class: "econ-row-title" }, `รายได้ Shipping Bin (${abs!.binSales} รอบ)`),
                              h("div", { class: "econ-row-meta" }, "โอนเข้ากระเป๋าอัตโนมัติแล้ว"),
                            ),
                            h("span", { class: "econ-tag is-fresh" }, `+${abs!.binIncome.toLocaleString("en-US")} G`),
                          )
                        : null,
                      abs!.billsPaidCount > 0
                        ? h(
                            "div",
                            { class: "econ-row" },
                            h(
                              "div",
                              { class: "econ-row-info" },
                              h("div", { class: "econ-row-title" }, `ชำระบิลแล้ว (${abs!.billsPaidCount} ใบ)`),
                              h("div", { class: "econ-row-meta" }, "หักผ่านบัญชีเรียบร้อย"),
                            ),
                            h("span", { class: "econ-tag is-warn" }, `-${abs!.billsPaid.toLocaleString("en-US")} G`),
                          )
                        : null,
                      abs!.lateFees > 0
                        ? h(
                            "div",
                            { class: "econ-row" },
                            h(
                              "div",
                              { class: "econ-row-info" },
                              h("div", { class: "econ-row-title" }, "ค่าปรับชำระล่าช้า"),
                            ),
                            h("span", { class: "econ-tag is-rotten" }, `-${abs!.lateFees.toLocaleString("en-US")} G`),
                          )
                        : null,
                      abs!.theft.crop.times > 0 || abs!.theft.shippingBin.times > 0
                        ? h(
                            "div",
                            { class: "econ-row" },
                            h(
                              "div",
                              { class: "econ-row-info" },
                              h("div", { class: "econ-row-title" }, "แจ้งเตือนการขโมย"),
                              h(
                                "div",
                                { class: "econ-row-meta" },
                                `แปลงผัก ${abs!.theft.crop.times} ครั้ง · Shipping Bin ${abs!.theft.shippingBin.times} ครั้ง`,
                              ),
                            ),
                            h("span", { class: "econ-tag is-rotten" }, "ตรวจแปลงด่วน"),
                          )
                        : null,
                    ),
              ),
              // Right column: Unpaid Bills
              h(
                "section",
                { class: "econ-col" },
                h(
                  "div",
                  { class: "econ-col-head" },
                  h("span", null, "บิลค้างจ่าย"),
                  h("span", { class: "econ-cap-badge" }, summary.totalOwed > 0 ? `รวม ${summary.totalOwed} G` : "ไม่มียอดค้าง"),
                ),
                summary.unpaidBills.length === 0
                  ? h("div", { class: "econ-empty" }, "ไม่มีบิลค้างจ่าย — สบายใจได้!")
                  : h(
                      "div",
                      { class: "econ-list" },
                      summary.unpaidBills.map((bill) => {
                        const label = BILL_KIND_TH[bill.kind] ?? bill.kind;
                        const canPay = !busy && coins >= bill.owed;
                        return h(
                          "div",
                          { key: bill.id, class: "econ-row" },
                          h(
                            "div",
                            { class: "econ-row-info" },
                            h(
                              "div",
                              { class: "econ-row-title" },
                              h("span", null, `${label} · ${bill.owed} G`),
                              bill.warn ? h("span", { class: "econ-tag is-rotten" }, "ใกล้ครบกำหนด!") : null,
                            ),
                            h(
                              "div",
                              { class: "econ-row-meta" },
                              bill.lateFee > 0 ? h("span", null, `รวมค่าปรับ ${bill.lateFee} G`) : null,
                              h("span", null, `เหลือเวลาผ่อนผัน ~${bill.graceLeftHours} ชม.`),
                            ),
                          ),
                          h(
                            "div",
                            { class: "econ-row-actions" },
                            h(
                              "button",
                              {
                                type: "button",
                                class: "econ-btn is-primary",
                                disabled: !canPay,
                                onClick: () => onPayBill(bill.id),
                              },
                              "จ่ายเลย",
                            ),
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
