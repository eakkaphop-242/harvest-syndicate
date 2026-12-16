import { h } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { ChatMessage } from "../../shared/protocol.js";
import "./town-chat.css";

export interface OnlinePlayerView {
  sessionId: string;
  name: string;
  zone: string;
  isSelf: boolean;
}

export interface TownChatProps {
  messages: readonly ChatMessage[];
  onlinePlayers: readonly OnlinePlayerView[];
  disabled?: boolean;
  onSend: (text: string) => void;
}

const ZONE_TH: Record<string, string> = {
  "town-plaza": "จัตุรัสกลางเมือง",
  "town-civic": "ย่านศาลากลาง",
  "farm-lane-1": "ซอยฟาร์ม 1",
  "town-harbor": "ท่าเรือ",
  "town-beach": "ชายหาด",
  "town-mountain": "ภูเขา",
};

export function TownChat({ messages, onlinePlayers, disabled = false, onSend }: TownChatProps) {
  const [draft, setDraft] = useState("");
  const [focused, setFocused] = useState(false);
  const [rosterOpen, setRosterOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [messages.length, focused]);

  // Press Enter anywhere (when no modal/input is focused) to focus chat immediately
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (disabled) return;
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setRosterOpen(false);
        setFocused(true);
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [disabled]);

  const submit = (e: Event) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) {
      inputRef.current?.blur();
      setFocused(false);
      return;
    }
    onSend(clean);
    setDraft("");
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const recent = messages.slice(focused ? -8 : -3);

  return h(
    "div",
    { class: `town-chat${focused ? " is-focused" : ""}`, "aria-label": "แชทและชาวบ้านออนไลน์" },
    rosterOpen
      ? h(
          "div",
          { class: "town-chat__roster-box" },
          h(
            "div",
            { class: "town-chat__roster-head" },
            h("span", null, `ชาวบ้านออนไลน์ (${onlinePlayers.length})`),
            h(
              "button",
              {
                type: "button",
                class: "town-chat__roster-close",
                onClick: () => setRosterOpen(false),
                "aria-label": "ปิดรายชื่อชาวบ้าน",
              },
              "×",
            ),
          ),
          h(
            "ul",
            { class: "town-chat__roster-list" },
            onlinePlayers.map((p) =>
              h(
                "li",
                { key: p.sessionId, class: "town-chat__roster-item" },
                h("span", { class: "town-chat__dot", "aria-hidden": true }),
                h("strong", null, p.isSelf ? `${p.name} (คุณ)` : p.name),
                h("span", { class: "town-chat__roster-zone" }, ZONE_TH[p.zone] ?? p.zone),
              ),
            ),
          ),
        )
      : null,

    h(
      "div",
      { class: "town-chat__feed", ref: logRef, "aria-live": "polite" },
      recent.length === 0
        ? h(
            "div",
            { class: "town-chat__line town-chat__line--hint" },
            h("strong", { class: "town-chat__sender" }, "มิ้นท์:"),
            h("span", { class: "town-chat__text" }, "ทักทายชาวบ้านได้เลย (Esc ปิด)"),
          )
        : recent.map((m) =>
            h(
              "div",
              { key: m.id, class: "town-chat__line" },
              h("strong", { class: "town-chat__sender" }, `${m.name}:`),
              h("span", { class: "town-chat__text" }, m.text),
            ),
          ),
    ),

    h(
      "form",
      { class: "town-chat__bar", onSubmit: submit },
      h("input", {
        ref: inputRef,
        type: "text",
        maxLength: 160,
        class: "town-chat__input",
        placeholder: "พิมพ์ข้อความ... [Enter]",
        value: draft,
        onFocus: () => setFocused(true),
        onBlur: () => setFocused(false),
        onInput: (e: Event) => setDraft((e.target as HTMLInputElement).value),
        onKeyDown: (e: KeyboardEvent) => {
          e.stopPropagation();
          if (e.key === "Escape") {
            e.preventDefault();
            inputRef.current?.blur();
            setFocused(false);
          }
        },
        onKeyUp: (e: KeyboardEvent) => e.stopPropagation(),
      }),
      h(
        "button",
        {
          type: "button",
          class: `town-chat__online-btn${rosterOpen ? " is-active" : ""}`,
          onClick: () => setRosterOpen((v) => !v),
          title: `ชาวบ้านออนไลน์ ${onlinePlayers.length} คน`,
          "aria-label": `ดูรายชื่อชาวบ้านออนไลน์ (${onlinePlayers.length})`,
        },
        h("span", { class: "town-chat__dot", "aria-hidden": true }),
        h("span", null, String(onlinePlayers.length)),
      ),
      h("button", { type: "submit", class: "town-chat__send" }, "ส่ง"),
    ),
  );
}
