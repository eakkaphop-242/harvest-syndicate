import { h } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { FarmingSkillView, SkillSummaryView } from "../../shared/skills.js";
import type { QuestNpcId } from "../../shared/quests.js";
import type { BagItem } from "../game/game-hud-model.js";
import { describeItemTh } from "../game/economy-model.js";
import { ItemIcon } from "./item-icon.js";
import "./economy-modals.css";

export interface ActiveQuestItem {
  id: number;
  npcId: QuestNpcId;
  cardId: string;
  titleTh: string;
  wantItemId: string;
  wantQty: number;
  rewardGold: number;
  rewardAffinity: number;
  rewardItemId: string | null;
  rewardItemQty: number;
  storyAsk: string;
  storyDone: string;
  expiresAt: string;
}

export interface NpcAffinityItem {
  npcId: QuestNpcId;
  points: number;
  level: number;
  labelTh: string;
  nextPoints: number | null;
}

export interface QuestsSnapshot {
  activeQuests: ActiveQuestItem[];
  affinities: NpcAffinityItem[];
}

export interface JournalModalProps {
  farmingSkill: FarmingSkillView | null;
  allSkills?: readonly SkillSummaryView[];
  quests: QuestsSnapshot | null;
  bag: readonly BagItem[];
  onClose: () => void;
}

const NPC_NAME_TH: Record<QuestNpcId, string> = {
  mint: "มิ้นท์ · ร้านเมล็ดพันธุ์",
  mochi: "โมจิ · จัตุรัสกลางเมือง",
};

export function JournalModal({ farmingSkill, allSkills = [], quests, bag, onClose }: JournalModalProps) {
  const [tab, setTab] = useState<"quests" | "skills">("quests");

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

  const active = quests?.activeQuests ?? [];
  const affinities = quests?.affinities ?? [];

  const bagCountOf = (itemId: string) =>
    bag
      .filter((b) => b.itemId === itemId && b.freshness !== "rotten")
      .reduce((sum, b) => sum + b.qty, 0);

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
      { class: "econ-modal", role: "dialog", "aria-label": "สมุดบันทึกคำขอ NPC และทักษะฟาร์ม" },
      h(
        "div",
        { class: "econ-modal-header" },
        h(
          "div",
          { class: "econ-modal-title-group" },
          h("h2", { class: "econ-modal-title" }, "สมุดบันทึก · คำขอ & ทักษะ"),
          h("p", { class: "econ-modal-subtitle" }, "ติดตามคำขอจากชาวบ้าน (F10) และเลเวลทักษะทำฟาร์ม (E1)"),
        ),
        h(
          "div",
          { class: "econ-modal-header-right" },
          h("button", { type: "button", class: "econ-close-btn", onClick: onClose, "aria-label": "ปิดสมุดบันทึก" }, "×"),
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
            "aria-selected": tab === "quests",
            class: `econ-tab${tab === "quests" ? " is-active" : ""}`,
            onClick: () => setTab("quests"),
          },
          `คำขอชาวบ้าน (${active.length}/2)`,
        ),
        h(
          "button",
          {
            type: "button",
            role: "tab",
            "aria-selected": tab === "skills",
            class: `econ-tab${tab === "skills" ? " is-active" : ""}`,
            onClick: () => setTab("skills"),
          },
          `ทักษะฟาร์ม & ความสนิท`,
        ),
      ),
      h(
        "div",
        { class: "econ-body" },
        tab === "quests"
          ? active.length === 0
            ? h(
                "div",
                { class: "econ-empty" },
                "ยังไม่มีคำขอที่รับไว้ — ลองเดินไปคุยกับ มิ้นท์ (หน้าร้านเมล็ด) หรือ โมจิ (กลางจัตุรัส) ด้วยปุ่ม F / คลิกขวาดูสิ!",
              )
            : h(
                "div",
                { class: "econ-list" },
                active.map((q) => {
                  const want = describeItemTh(q.wantItemId);
                  const have = bagCountOf(q.wantItemId);
                  const ready = have >= q.wantQty;
                  const rewardSeed = q.rewardItemId ? describeItemTh(q.rewardItemId).nameTh : null;
                  const hoursLeft = Math.max(0, Math.ceil((Date.parse(q.expiresAt) - Date.now()) / 3_600_000));
                  return h(
                    "div",
                    { key: q.id, class: "econ-seed-card" },
                    h(
                      "div",
                      { class: "econ-seed-top" },
                      h(
                        "div",
                        { class: "econ-row-leading" },
                        h(ItemIcon, { itemId: q.wantItemId, size: 32 }),
                        h(
                          "div",
                          { class: "econ-row-info" },
                          h("div", { class: "econ-row-title" }, `${q.titleTh} (${NPC_NAME_TH[q.npcId]})`),
                          h("p", { class: "econ-modal-subtitle", style: { marginTop: "4px" } }, q.storyAsk),
                        ),
                      ),
                      h("span", { class: `econ-tag ${ready ? "is-fresh" : "is-warn"}` }, `${have}/${q.wantQty} ${want.nameTh}`),
                    ),
                    h(
                      "div",
                      { class: "econ-row-meta" },
                      h("span", { class: "econ-tag is-star" }, `รางวัล +${q.rewardGold} G`),
                      h("span", { class: "econ-tag is-fresh" }, `ความสนิท +${q.rewardAffinity}`),
                      rewardSeed && q.rewardItemQty > 0
                        ? h("span", { class: "econ-tag is-market" }, `แถม ${rewardSeed} ×${q.rewardItemQty}`)
                        : null,
                      h("span", null, `เหลือเวลา ~${hoursLeft} ชม. · เดินไปส่งที่ตัว ${q.npcId === "mint" ? "มิ้นท์" : "โมจิ"}`),
                    ),
                  );
                }),
              )
          : h(
              "div",
              { class: "econ-split" },
              // Left: Farming Skill (E1)
              h(
                "section",
                { class: "econ-col" },
                h(
                  "div",
                  { class: "econ-col-head" },
                  h("span", null, "ทักษะทั้งหมด (E1)"),
                  h(
                    "span",
                    { class: "econ-cap-badge" },
                    farmingSkill ? `ฟาร์ม Lv.${farmingSkill.level} / ${farmingSkill.maxLevel}` : "กำลังโหลด...",
                  ),
                ),
                allSkills.length > 0
                  ? h(
                      "div",
                      { class: "econ-list" },
                      allSkills.map((sk) =>
                        h(
                          "div",
                          { key: sk.skill, class: "econ-row" },
                          h(
                            "div",
                            { class: "econ-row-info" },
                            h(
                              "div",
                              { class: "econ-row-title" },
                              `${sk.nameTh} · Lv.${sk.level}/${sk.maxLevel}`,
                              h(
                                "span",
                                { class: "econ-tag is-market" },
                                sk.nextLevelXp != null ? `${sk.xp}/${sk.nextLevelXp} EXP` : `${sk.xp} EXP (MAX)`,
                              ),
                            ),
                            h("div", { class: "econ-row-meta" }, sk.hintTh),
                          ),
                        ),
                      ),
                      farmingSkill
                        ? h(
                            "div",
                            { class: "econ-row" },
                            h(
                              "div",
                              { class: "econ-row-info" },
                              h("div", { class: "econ-row-title" }, "โบนัสคุณภาพผักเมื่อรดน้ำครบ"),
                              h(
                                "div",
                                { class: "econ-row-meta" },
                                h("span", { class: "econ-tag is-star" }, `2★ +${farmingSkill.star2BonusPct}%`),
                                h("span", { class: "econ-tag is-star" }, `5★ +${farmingSkill.star5BonusPct}%`),
                              ),
                            ),
                          )
                        : null,
                    )
                  : farmingSkill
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
                            farmingSkill.nextLevelXp != null
                              ? `EXP: ${farmingSkill.xp} / ${farmingSkill.nextLevelXp}`
                              : `EXP: ${farmingSkill.xp} (เลเวลสูงสุดแล้ว!)`,
                          ),
                          h("div", { class: "econ-row-meta" }, "พรวน/รดน้ำ +2 · หว่าน +4 · เก็บเกี่ยว +12 EXP"),
                        ),
                      ),
                      h(
                        "div",
                        { class: "econ-row" },
                        h(
                          "div",
                          { class: "econ-row-info" },
                          h("div", { class: "econ-row-title" }, "โบนัสคุณภาพผักเมื่อรดน้ำครบ"),
                          h(
                            "div",
                            { class: "econ-row-meta" },
                            h("span", { class: "econ-tag is-star" }, `2★ +${farmingSkill.star2BonusPct}%`),
                            h("span", { class: "econ-tag is-star" }, `5★ +${farmingSkill.star5BonusPct}%`),
                          ),
                        ),
                      ),
                    )
                  : h("div", { class: "econ-empty" }, "กำลังโหลดข้อมูลสกิล..."),
              ),
              // Right: NPC Affinity (F10)
              h(
                "section",
                { class: "econ-col" },
                h(
                  "div",
                  { class: "econ-col-head" },
                  h("span", null, "ความสนิทชาวเมือง"),
                  h("span", { class: "econ-cap-badge" }, "ติดตัวข้ามรอบ 36 วัน"),
                ),
                affinities.length === 0
                  ? h("div", { class: "econ-empty" }, "ยังไม่มีข้อมูลความสนิท")
                  : h(
                      "div",
                      { class: "econ-list" },
                      affinities.map((aff) =>
                        h(
                          "div",
                          { key: aff.npcId, class: "econ-row" },
                          h(
                            "div",
                            { class: "econ-row-info" },
                            h("div", { class: "econ-row-title" }, NPC_NAME_TH[aff.npcId]),
                            h(
                              "div",
                              { class: "econ-row-meta" },
                              h("span", { class: "econ-tag is-fresh" }, `ระดับ ${aff.level} · ${aff.labelTh}`),
                              h(
                                "span",
                                null,
                                aff.nextPoints != null ? `${aff.points} / ${aff.nextPoints} แต้ม` : `${aff.points} แต้ม (สูงสุด)`,
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
              ),
            ),
      ),
    ),
  );
}
