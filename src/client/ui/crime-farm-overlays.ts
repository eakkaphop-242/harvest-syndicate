import { h } from "preact";
import { useEffect, useState } from "preact/hooks";
import { formatZoneLabel } from "../scenes/town-scene.js";
import type { CropInspectorInfo, RaidAlertState, TheftCastState } from "../game/crime-farm-model.js";
import "./crime-farm-overlays.css";

export function RaidAlertBanner({
  alert,
  onDismiss,
}: {
  alert: RaidAlertState;
  onDismiss: () => void;
}) {
  const targetLabel = alert.target === "shippingBin" ? "กล่อง Shipping Bin" : "แปลงผัก";
  return h(
    "div",
    { class: "raid-alert-banner", role: "alert" },
    h(
      "div",
      null,
      h("div", { class: "raid-alert-banner__title" }, `แจ้งเตือนบุกรุก! มีคนกำลังขโมย${targetLabel}ของคุณ!`),
      h(
        "div",
        { class: "raid-alert-banner__sub" },
        `${formatZoneLabel(alert.zone)} · แปลง ${alert.plot} — รีบวิ่งไปกด [G] เพื่อหวดไล่ผู้บุกรุก!`,
      ),
    ),
    h("button", { type: "button", class: "raid-alert-banner__close", onClick: onDismiss }, "รับทราบ"),
  );
}

export function TheftCastBar({
  cast,
  onCancel,
}: {
  cast: TheftCastState;
  onCancel: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 120);
    return () => window.clearInterval(id);
  }, [cast.startedAtMs]);

  const elapsed = Math.max(0, now - cast.startedAtMs);
  const pct = Math.min(100, Math.round((elapsed / Math.max(1, cast.durationMs)) * 100));
  const leftSec = Math.max(0, Math.ceil((cast.durationMs - elapsed) / 1000));
  const label = cast.targetKind === "shippingBin" ? "กำลังแอบขโมย Shipping Bin..." : "กำลังแอบขโมยผัก...";

  return h(
    "div",
    { class: "theft-cast-bar", role: "status", "aria-live": "polite" },
    h(
      "div",
      { class: "theft-cast-bar__top" },
      h("span", null, `${label} (${leftSec} วิ)`),
      h("button", { type: "button", class: "theft-cast-bar__cancel", onClick: onCancel }, "ยกเลิก"),
    ),
    h(
      "div",
      { class: "theft-cast-bar__track" },
      h("div", { class: "theft-cast-bar__fill", style: { width: `${pct}%` } }),
    ),
  );
}

export function CropInspectorPill({ info }: { info: CropInspectorInfo }) {
  return h(
    "div",
    { class: "crop-inspector-pill", role: "status", "aria-live": "polite" },
    h("span", { class: "crop-inspector-pill__title" }, info.titleTh),
    h("span", null, info.statusTh),
    h(
      "span",
      { class: `crop-inspector-pill__badge ${info.moistureOk ? "is-wet" : "is-dry"}` },
      info.moistureTh,
    ),
    info.fertilizerTh
      ? h("span", { class: "crop-inspector-pill__badge is-fert" }, info.fertilizerTh)
      : null,
  );
}
