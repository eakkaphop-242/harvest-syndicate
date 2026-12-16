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
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"chat" | "roster">("chat");
  const inputRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [messages.length, open, tab]);

  // Press Enter anywhere (when no modal/input is focused) to open & focus chat
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (disabled) return;
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setTab("chat");
        setOpen(true);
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
      setOpen(false);
      return;
    }
    onSend(clean);
    setDraft("");
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const recent = messages.slice(-8);

  return h(
    "div",
    { class: `town-chat${open ? " is-open" : ""}`, "aria-label": "แชทและชาวบ้านออนไลน์" },
    open
      ? h(
          "div",
          { class: "town-chat__panel town-chat__log-wrap" },
          h(
            "div",
            { class: "town-chat__subtabs" },
            h(
              "button",
              {
                type: "button",
                class: `town-chat__subtab${tab === "chat" ? " is-active" : ""}`,
                onClick: () => {
                  setTab("chat");
                  requestAnimationFrame(() => inputRef.current?.focus());
                },
              },
              "แชทหมู่บ้าน",
            ),
            h(
              "button",
              {
                type: "button",
                class: `town-chat__subtab${tab === "roster" ? " is-active" : ""}`,
                onClick: () => setTab("roster"),
              },
              `ชาวบ้าน (${onlinePlayers.length})`,
            ),
            h(
              "button",
              {
                type: "button",
                class: "town-chat__min-btn",
                onClick: () => {
                  inputRef.current?.blur();
                  setOpen(false);
                },
                "aria-label": "พับหน้าต่างแชท",
              },
              "×",
            ),
          ),
          tab === "roster"
            ? h(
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
              )
            : [
                h(
                  "div",
                  { class: "town-chat__log", ref: logRef, "aria-live": "polite" },
                  recent.length === 0
                    ? h("div", { class: "town-chat__empty" }, "พิมพ์ทักทายชาวบ้านได้เลย (Esc ปิด)")
                    : recent.map((m) =>
                        h(
                          "div",
                          { key: m.id, class: "town-chat__line" },
                          h("span", { class: "town-chat__zone" }, ZONE_TH[m.zone] ?? m.zone),
                          h("strong", { class: "town-chat__sender" }, `${m.name}:`),
                          h("span", { class: "town-chat__text" }, m.text),
                        ),
                      ),
                ),
                h(
                  "form",
                  { class: "town-chat__form", onSubmit: submit },
                  h("input", {
                    ref: inputRef,
                    type: "text",
                    maxLength: 160,
                    class: "town-chat__input",
                    placeholder: "พิมพ์ข้อความ... (Enter ส่ง · Esc ปิด)",
                    value: draft,
                    onInput: (e: Event) => setDraft((e.target as HTMLInputElement).value),
                    onKeyDown: (e: KeyboardEvent) => {
                      e.stopPropagation();
                      if (e.key === "Escape") {
                        e.preventDefault();
                        inputRef.current?.blur();
                        setOpen(false);
                      }
                    },
                    onKeyUp: (e: KeyboardEvent) => e.stopPropagation(),
                  }),
                  h("button", { type: "submit", class: "town-chat__send" }, "ส่ง"),
                ),
              ],
        )
      : null,

    h(
      "div",
      { class: "town-chat__bar" },
      h(
        "button",
        {
          type: "button",
          class: `town-chat__tab${open ? " is-active" : ""}`,
          onClick: () => {
            setOpen((v) => {
              const next = !v;
              if (next && tab === "chat") requestAnimationFrame(() => inputRef.current?.focus());
              else if (!next) inputRef.current?.blur();
              return next;
            });
          },
        },
        h("span", { class: "town-chat__dot", "aria-hidden": true }),
        h("span", null, `แชท · ออนไลน์ ${onlinePlayers.length}`),
        h("kbd", { class: "town-chat__kbd" }, "Enter"),
      ),
    ),
  );
}
