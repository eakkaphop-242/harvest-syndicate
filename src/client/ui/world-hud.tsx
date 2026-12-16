import { h } from "preact";
import "./world-hud.css";

export interface WorldHudProps {
  boating: boolean;
  atDock: boolean;
  fishingZone: string;
  notice: string;
}

export function WorldHud({ boating, atDock, fishingZone, notice }: WorldHudProps) {
  if (!boating && !atDock && !fishingZone && !notice) return null;
  const zoneName = fishingZone === "nearshore" ? "ชายฝั่งตื้น" : fishingZone === "offshore" ? "นอกฝั่ง" : fishingZone === "reef" ? "แนวปะการัง" : "";
  return h(
    "div",
    { className: "world-hud", "aria-live": "polite" },
    boating ? h("div", { className: "world-hud__status" }, "กำลังบังคับเรือพาย") : null,
    boating
      ? h("div", { className: "world-hud__prompt" }, [
          atDock ? "F — ลงเรือที่ท่า" : "",
          zoneName ? `จุดตกปลา: ${zoneName} · Space — ตกปลา` : "",
        ].filter(Boolean).join(" · "))
      : atDock
        ? h("div", { className: "world-hud__prompt" }, "F — ขึ้นเรือพาย")
        : null,
    fishingZone && !boating ? h("div", { className: "world-hud__prompt" }, `โซน: ${zoneName} · ทะเลนี้ต้องใช้เรือ`) : null,
    notice ? h("div", { className: "world-hud__notice" }, notice) : null,
  );
}
