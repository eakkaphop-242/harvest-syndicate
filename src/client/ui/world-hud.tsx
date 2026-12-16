import { h } from "preact";
import "./world-hud.css";

export interface WorldHudProps {
  boating: boolean;
  atDock: boolean;
  fishingZone: string;
  notice: string;
  onLogout: () => void;
}

export function WorldHud({ boating, atDock, fishingZone, notice, onLogout }: WorldHudProps) {
  const zoneName = fishingZone === "nearshore" ? "ชายฝั่งตื้น" : fishingZone === "offshore" ? "นอกฝั่ง" : fishingZone === "reef" ? "แนวปะการัง" : "";
  return h(
    "div",
    { className: "world-hud", "aria-live": "polite" },
    h("div", { className: "world-hud__header" }, [
      h("div", { className: "world-hud__status" }, boating ? "กำลังบังคับเรือพาย" : "เดินบนบก"),
      h("button", { className: "world-hud__logout", type: "button", onClick: onLogout }, "ออกจากระบบ"),
    ]),
    boating
      ? h("div", { className: "world-hud__prompt" }, [
          atDock ? "E — ลงเรือที่ท่า" : "",
          zoneName ? `  จุดตกปลา: ${zoneName} · Space — ตกปลา` : "",
        ].filter(Boolean).join(" · "))
      : atDock
        ? h("div", { className: "world-hud__prompt" }, "E — ขึ้นเรือพาย")
        : null,
    fishingZone && !boating ? h("div", { className: "world-hud__prompt" }, `โซน: ${zoneName} · ทะเลนี้ต้องใช้เรือ`) : null,
    notice ? h("div", { className: "world-hud__notice" }, notice) : null,
  );
}
