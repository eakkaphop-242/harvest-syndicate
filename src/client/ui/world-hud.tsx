import { h } from "preact";
import "./world-hud.css";

export interface WorldHudProps {
  boating: boolean;
  atDock: boolean;
  fishingZone: string;
  notice: string;
  onStartFishing?: () => void;
}

export function WorldHud({ boating, atDock, fishingZone, notice, onStartFishing }: WorldHudProps) {
  if (!boating && !atDock && !fishingZone && !notice) return null;
  const zoneName =
    fishingZone === "nearshore"
      ? "ชายฝั่งตื้น"
      : fishingZone === "offshore"
        ? "นอกฝั่ง"
        : fishingZone === "reef"
          ? "แนวปะการัง"
          : "";
  const canFishNow = Boolean(fishingZone && (fishingZone === "nearshore" || boating));

  return h(
    "div",
    { className: "world-hud", "aria-live": "polite" },
    boating ? h("div", { className: "world-hud__status" }, "กำลังบังคับเรือพาย") : null,
    boating
      ? h(
          "div",
          { className: "world-hud__prompt" },
          [atDock ? "F — ลงเรือที่ท่า" : "", zoneName ? `จุดตกปลา: ${zoneName} · Space — เหวี่ยงเบ็ด` : ""]
            .filter(Boolean)
            .join(" · "),
        )
      : atDock
        ? h("div", { className: "world-hud__prompt" }, "F — ขึ้นเรือพาย")
        : null,
    fishingZone && !boating && fishingZone !== "nearshore"
      ? h("div", { className: "world-hud__prompt" }, `โซน: ${zoneName} · ทะเลนี้ต้องใช้เรือพาย`)
      : null,
    fishingZone === "nearshore" && !boating
      ? h("div", { className: "world-hud__prompt" }, `จุดตกปลา: ${zoneName} · กด Space เพื่อเหวี่ยงเบ็ด`)
      : null,
    canFishNow && onStartFishing
      ? h(
          "button",
          {
            type: "button",
            className: "world-hud__fish-btn",
            onClick: onStartFishing,
          },
          "🎣 เหวี่ยงเบ็ดตกปลา",
        )
      : null,
    notice ? h("div", { className: "world-hud__notice" }, notice) : null,
  );
}
