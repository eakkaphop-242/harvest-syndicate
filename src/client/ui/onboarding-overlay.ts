import { h } from "preact";
import { useEffect, useState } from "preact/hooks";
import {
  STARTER_STEPS,
  buildMintIntroBeats,
  countCompletedSteps,
  isOnboardingComplete,
  nextPendingStepId,
  type OnboardingState,
} from "../game/onboarding-model.js";
import "./onboarding-overlay.css";

type MintIntroProps = {
  playerName: string;
  onComplete: () => void;
};

export function MintIntroOverlay({ playerName, onComplete }: MintIntroProps) {
  const beats = buildMintIntroBeats(playerName);
  const [step, setStep] = useState(0);
  const current = beats[step] ?? beats[0]!;
  const isLast = step >= beats.length - 1;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onComplete();
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        e.stopPropagation();
        if (isLast) onComplete();
        else setStep((prev) => Math.min(beats.length - 1, prev + 1));
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [beats.length, isLast, onComplete]);

  return h(
    "div",
    { className: "mint-intro-backdrop", role: "dialog", "aria-modal": true, "aria-label": "คำแนะนำเริ่มต้นจากมิ้นท์" },
    h(
      "section",
      { className: "mint-intro-box" },
      h(
        "div",
        { className: "wood-plaque mint-intro-box__speaker" },
        h("span", { className: "mint-intro-box__name" }, current.speaker),
        h("span", { className: "mint-intro-box__sep", "aria-hidden": true }, "·"),
        h("span", { className: "mint-intro-box__role" }, current.role),
      ),
      h(
        "div",
        { className: "mint-intro-box__content" },
        h(
          "div",
          { className: "mint-intro-box__emblem", "aria-hidden": true },
          h("span", { className: "mint-intro-box__emblem-icon" }),
        ),
        h(
          "div",
          { className: "mint-intro-box__copy" },
          h("p", { className: "mint-intro-box__body" }, current.body),
          h("p", { className: "mint-intro-box__tip" }, current.tip),
        ),
      ),
      h(
        "div",
        { className: "mint-intro-box__footer" },
        h(
          "div",
          { className: "mint-intro-box__dots", "aria-label": `ขั้นตอนที่ ${step + 1} จาก ${beats.length}` },
          beats.map((_, i) =>
            h("span", {
              key: i,
              className: `mint-intro-box__dot${i === step ? " is-active" : i < step ? " is-done" : ""}`,
            }),
          ),
        ),
        h(
          "div",
          { className: "mint-intro-box__actions" },
          h(
            "button",
            {
              type: "button",
              className: "login-button login-button--quiet login-button--compact",
              onClick: onComplete,
            },
            "ข้าม (Esc)",
          ),
          h(
            "button",
            {
              type: "button",
              className: "login-button login-button--compact",
              onClick: () => {
                if (isLast) onComplete();
                else setStep((prev) => Math.min(beats.length - 1, prev + 1));
              },
            },
            isLast ? "เริ่มปลูกผักเลย!" : "ถัดไป",
          ),
        ),
      ),
    ),
  );
}

type StarterChecklistProps = {
  state: OnboardingState;
  onToggleCollapse: () => void;
  onDismiss: () => void;
};

export function StarterChecklistWidget({
  state,
  onToggleCollapse,
  onDismiss,
}: StarterChecklistProps) {
  if (state.checklistDismissed) return null;

  const doneCount = countCompletedSteps(state);
  const allDone = isOnboardingComplete(state);
  const activeStepId = nextPendingStepId(state);

  return h(
    "aside",
    {
      className: `starter-checklist${state.checklistCollapsed ? " is-collapsed" : ""}`,
      "aria-label": "ภารกิจเริ่มต้นสำหรับชาวสวนใหม่",
    },
    h(
      "div",
      { className: "starter-checklist__header" },
      h(
        "button",
        {
          type: "button",
          className: "starter-checklist__toggle",
          onClick: onToggleCollapse,
          "aria-expanded": !state.checklistCollapsed,
        },
        h("span", { className: "starter-checklist__title" }, `ภารกิจเริ่มต้น (${doneCount}/${STARTER_STEPS.length})`),
        h("span", { className: "starter-checklist__chevron", "aria-hidden": true }, state.checklistCollapsed ? "▸" : "▾"),
      ),
      h(
        "button",
        {
          type: "button",
          className: "starter-checklist__close",
          onClick: onDismiss,
          title: "ซ่อนรายการ (เปิดใหม่ได้ในเมนู Esc)",
          "aria-label": "ซ่อนภารกิจเริ่มต้น",
        },
        "×",
      ),
    ),
    !state.checklistCollapsed
      ? h(
          "div",
          { className: "starter-checklist__body" },
          allDone
            ? h(
                "div",
                { className: "starter-checklist__done-banner" },
                h("strong", null, "ครบทุกขั้นแล้ว!"),
                h("span", null, "พร้อมลุยชีวิตชาวสวนใน Harvest Syndicate เต็มตัว"),
              )
            : null,
          h(
            "ul",
            { className: "starter-checklist__list" },
            STARTER_STEPS.map((item) => {
              const done = state.completed[item.id];
              const isActive = item.id === activeStepId;
              return h(
                "li",
                {
                  key: item.id,
                  className: `starter-checklist__item${done ? " is-done" : ""}${isActive ? " is-active" : ""}`,
                },
                h("span", { className: "starter-checklist__check", "aria-hidden": true }, done ? "✓" : ""),
                h(
                  "div",
                  { className: "starter-checklist__text" },
                  h("span", { className: "starter-checklist__label" }, item.title),
                  isActive ? h("span", { className: "starter-checklist__hint" }, item.hint) : null,
                ),
              );
            }),
          ),
        )
      : null,
  );
}
