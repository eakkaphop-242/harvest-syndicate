import { h } from "preact";
import { useEffect, useState } from "preact/hooks";
import {
  DEFAULT_CHARACTER_APPEARANCE,
  type CharacterAppearance,
  type CharacterCreateInput,
} from "../../shared/protocol.js";
import {
  CharacterBaseWipPreview,
  type CharacterDirection,
  type CharacterFrame,
} from "./character-base-wip-preview.js";
import {
  getThumbnailBackgroundPosition,
  getThumbnailCoord,
  type ThumbnailSlot,
} from "./creator-thumbnails.js";
import "./character-creator.css";

type Choice<T extends string> = { value: T; label: string; swatch?: string };
type Category = "body" | "face-hair" | "accessories" | "clothes";

const categories: { id: Category; label: string }[] = [
  { id: "body", label: "รูปลักษณ์" },
  { id: "face-hair", label: "หน้าและผม" },
  { id: "accessories", label: "เครื่องประดับ" },
  { id: "clothes", label: "เสื้อผ้า" },
];

const categoryHints: Record<Category, string> = {
  body: "เลือกเพศและสีผิวได้ตามใจ ไม่มีผลต่อการเล่น",
  "face-hair": "เลือกทรงผม สีผม และสีตา · ภาพจะอัปเดตเมื่อมี art แยกเลเยอร์",
  accessories: "เลือกหมวกและแว่น · ภาพจะอัปเดตเมื่อมี art แยกเลเยอร์",
  clothes: "แฟชั่น E2 เท่านั้น (ไม่ล็อกตามเพศ) · ชุดกันอากาศอยู่ในระบบ E5",
};

const directionOrder: CharacterDirection[] = [0, 3, 1, 2];
const directionLabels: Record<CharacterDirection, string> = {
  0: "หน้า",
  1: "หลัง",
  2: "ซ้าย",
  3: "ขวา",
};

const genderOptions: Choice<CharacterAppearance["gender"]>[] = [
  { value: "male", label: "ชาย" },
  { value: "female", label: "หญิง" },
  { value: "unspecified", label: "ไม่ระบุ" },
];

const skinOptions: Choice<CharacterAppearance["skinTone"]>[] = [
  { value: "porcelain", label: "ขาวอมชมพู", swatch: "#fbead1" },
  { value: "fair", label: "ผิวขาว", swatch: "#f7c9aa" },
  { value: "warm", label: "ผิวน้ำผึ้ง", swatch: "#f3b282" },
  { value: "tan", label: "ผิวแทน", swatch: "#dc9c5e" },
  { value: "brown", label: "ผิวน้ำตาล", swatch: "#b26842" },
  { value: "deep", label: "น้ำตาลเข้ม", swatch: "#7b412f" },
];

const eyeOptions: Choice<CharacterAppearance["eyeColor"]>[] = [
  { value: "brown", label: "น้ำตาล", swatch: "#8b4b32" },
  { value: "hazel", label: "เฮเซล", swatch: "#9e8734" },
  { value: "green", label: "เขียว", swatch: "#3e9a46" },
  { value: "blue", label: "ฟ้า", swatch: "#3e80dc" },
  { value: "gray", label: "เทา", swatch: "#8e95a0" },
  { value: "violet", label: "ม่วง", swatch: "#9154b8" },
];

const hairStyleOptions: Choice<CharacterAppearance["hairStyle"]>[] = [
  { value: "short", label: "สั้น" },
  { value: "bob", label: "บ๊อบ" },
  { value: "long", label: "ยาว" },
  { value: "curly", label: "หยิก" },
  { value: "ponytail", label: "หางม้า" },
  { value: "braid", label: "ถักเปีย" },
];

const hairColorOptions: Choice<CharacterAppearance["hairColor"]>[] = [
  { value: "black", label: "ดำ", swatch: "#302b2a" },
  { value: "darkBrown", label: "น้ำตาลเข้ม", swatch: "#493126" },
  { value: "brown", label: "น้ำตาล", swatch: "#71442c" },
  { value: "auburn", label: "แดงน้ำตาล", swatch: "#9b4d35" },
  { value: "blonde", label: "บลอนด์", swatch: "#d9b85c" },
  { value: "silver", label: "เงิน", swatch: "#c5c6b7" },
  { value: "blue", label: "น้ำเงิน", swatch: "#4b7890" },
  { value: "pink", label: "ชมพู", swatch: "#bd7184" },
];

const headwearOptions: Choice<CharacterAppearance["headwear"]>[] = [
  { value: "none", label: "ไม่ใส่" },
  { value: "strawHat", label: "หมวกฟาง" },
  { value: "beret", label: "หมวกเบเรต์" },
  { value: "bonnet", label: "หมวกผ้า" },
  { value: "beanie", label: "หมวกไหมพรม" },
  { value: "flowerCrown", label: "มงกุฎดอกไม้" },
];

const glassesOptions: Choice<CharacterAppearance["glasses"]>[] = [
  { value: "none", label: "ไม่ใส่" },
  { value: "round", label: "กรอบกลม" },
  { value: "square", label: "กรอบเหลี่ยม" },
  { value: "thin", label: "กรอบบาง" },
];

const topStyleOptions: Choice<CharacterAppearance["topStyle"]>[] = [
  { value: "workShirt", label: "เสื้อทำงาน" },
  { value: "blouse", label: "เสื้อคอปก" },
  { value: "tunic", label: "เสื้อคลุม" },
  { value: "overalls", label: "เอี๊ยม" },
  { value: "vest", label: "เสื้อกั๊ก" },
  { value: "sweater", label: "เสื้อไหมพรม" },
];

const clothingColorOptions: Choice<CharacterAppearance["topColor"]>[] = [
  { value: "cream", label: "ครีม", swatch: "#efe5c8" },
  { value: "brown", label: "น้ำตาล", swatch: "#8e5e36" },
  { value: "red", label: "แดง", swatch: "#c93c2c" },
  { value: "orange", label: "ส้ม", swatch: "#dc701b" },
  { value: "yellow", label: "เหลือง", swatch: "#e2b20b" },
  { value: "green", label: "เขียว", swatch: "#4b8235" },
  { value: "blue", label: "ฟ้า", swatch: "#4973ac" },
  { value: "purple", label: "ม่วง", swatch: "#7e359b" },
  { value: "rose", label: "ชมพูกุหลาบ", swatch: "#d25b75" },
];

const bottomStyleOptions: Choice<CharacterAppearance["bottomStyle"]>[] = [
  { value: "trousers", label: "กางเกงขายาว" },
  { value: "shorts", label: "กางเกงขาสั้น" },
  { value: "skirt", label: "กระโปรง" },
];

const shoeStyleOptions: Choice<CharacterAppearance["shoeStyle"]>[] = [
  { value: "boots", label: "รองเท้าบูต" },
  { value: "shoes", label: "รองเท้าหนัง" },
  { value: "sandals", label: "รองเท้าแตะ" },
  { value: "sneakers", label: "รองเท้าผ้าใบ" },
];

const shoeColorOptions: Choice<CharacterAppearance["shoeColor"]>[] = [
  { value: "brown", label: "น้ำตาล", swatch: "#7d5130" },
  { value: "black", label: "ดำ", swatch: "#413e46" },
  { value: "cream", label: "ครีม", swatch: "#ddd0b0" },
  { value: "red", label: "แดง", swatch: "#a53b2f" },
  { value: "green", label: "เขียว", swatch: "#466b34" },
  { value: "blue", label: "น้ำเงิน", swatch: "#416588" },
];

function choiceGroup<T extends string>(
  name: string,
  label: string,
  value: T,
  options: Choice<T>[],
  onChange: (value: T) => void,
  variant: "plaque" | "swatch" = "plaque",
  thumbnailSlot?: ThumbnailSlot,
) {
  return h(
    "fieldset",
    { className: `creator-group creator-group--${variant}` },
    h("legend", { className: "creator-group__title" }, label),
    h(
      "div",
      { className: `creator-choice-grid creator-choice-grid--${variant}` },
      ...options.map((option) => {
        const thumbCoord = thumbnailSlot ? getThumbnailCoord(thumbnailSlot, option.value) : null;
        return h(
          "label",
          {
            className: `creator-choice creator-choice--${variant}${thumbCoord ? " has-thumb" : ""}${value === option.value ? " is-selected" : ""}`,
            key: option.value,
          },
          h("input", {
            className: "creator-choice__input",
            type: "radio",
            name,
            value: option.value,
            checked: value === option.value,
            onChange: () => onChange(option.value),
          }),
          option.swatch
            ? h("span", { className: "creator-choice__swatch", style: { backgroundColor: option.swatch }, "aria-hidden": true })
            : null,
          thumbCoord
            ? h("span", {
                className: "creator-choice__thumb",
                style: { backgroundPosition: getThumbnailBackgroundPosition(thumbCoord) },
                "aria-hidden": true,
              })
            : null,
          h("span", { className: "creator-choice__label" }, option.label),
        );
      }),
    ),
  );
}

export function CharacterCreator({
  busy,
  onSubmit,
}: {
  busy: boolean;
  onSubmit: (input: CharacterCreateInput) => void;
}) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Category>("clothes");
  const [directionIdx, setDirectionIdx] = useState(0);
  const [walking, setWalking] = useState(false);
  const [animStep, setAnimStep] = useState<number>(0);
  const [appearance, setAppearance] = useState<CharacterAppearance>({ ...DEFAULT_CHARACTER_APPEARANCE });
  const set = <K extends keyof CharacterAppearance>(key: K, value: CharacterAppearance[K]) =>
    setAppearance((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    setAnimStep(0);
    const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    const intervalMs = walking ? 180 : 650;
    const mod = walking ? 4 : 2;
    const timer = window.setInterval(() => {
      setAnimStep((step) => (step + 1) % mod);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [walking]);

  const direction = directionOrder[directionIdx]!;
  const frame = (walking ? 2 + (animStep % 4) : animStep % 2) as CharacterFrame;
  const rotate = (delta: number) =>
    setDirectionIdx((current) => (current + delta + directionOrder.length) % directionOrder.length);

  const onFormSubmit = (event: Event) => {
    event.preventDefault();
    const characterName = name.trim();
    if (characterName) onSubmit({ name: characterName, appearance });
  };

  let editor;
  if (category === "body") {
    editor = [
      choiceGroup("gender", "เพศ", appearance.gender, genderOptions, (value) => set("gender", value), "plaque"),
      choiceGroup("skinTone", "สีผิว", appearance.skinTone, skinOptions, (value) => set("skinTone", value), "swatch"),
    ];
  } else if (category === "face-hair") {
    editor = [
      choiceGroup("hairStyle", "ทรงผม", appearance.hairStyle, hairStyleOptions, (value) => set("hairStyle", value), "plaque", "hairStyle"),
      choiceGroup("hairColor", "สีผม", appearance.hairColor, hairColorOptions, (value) => set("hairColor", value), "swatch"),
      choiceGroup("eyeColor", "สีตา", appearance.eyeColor, eyeOptions, (value) => set("eyeColor", value), "swatch"),
    ];
  } else if (category === "accessories") {
    editor = [
      choiceGroup("headwear", "หมวก", appearance.headwear, headwearOptions, (value) => set("headwear", value), "plaque", "headwear"),
      choiceGroup("glasses", "แว่นตา", appearance.glasses, glassesOptions, (value) => set("glasses", value), "plaque", "glasses"),
    ];
  } else {
    editor = [
      choiceGroup("topStyle", "แบบเสื้อ", appearance.topStyle, topStyleOptions, (value) => set("topStyle", value), "plaque", "topStyle"),
      choiceGroup("bottomStyle", "ท่อนล่าง", appearance.bottomStyle, bottomStyleOptions, (value) => set("bottomStyle", value), "plaque", "bottomStyle"),
      choiceGroup("topColor", "สีเสื้อ", appearance.topColor, clothingColorOptions, (value) => set("topColor", value), "swatch"),
      choiceGroup("bottomColor", "สีกางเกง / กระโปรง", appearance.bottomColor, clothingColorOptions, (value) => set("bottomColor", value), "swatch"),
      choiceGroup("shoeStyle", "รองเท้า", appearance.shoeStyle, shoeStyleOptions, (value) => set("shoeStyle", value), "plaque", "shoeStyle"),
      choiceGroup("shoeColor", "สีรองเท้า", appearance.shoeColor, shoeColorOptions, (value) => set("shoeColor", value), "swatch"),
    ];
  }

  return h(
    "form",
    { className: "character-creator", onSubmit: onFormSubmit },
    h(
      "div",
      { className: "character-creator__layout" },
      h(
        "aside",
        { className: "character-creator__preview-column", "aria-label": "พรีวิวตัวละคร" },
        h(
          "header",
          { className: "character-creator__hero" },
          h("h2", { id: "login-title", className: "character-creator__title" }, "สร้างตัวละครของคุณ"),
          h("p", { className: "character-creator__subtitle" }, "เลือกสีผิว ใบหน้า ทรงผม และชุดที่เป็นตัวคุณ"),
        ),
        h(
          "div",
          { className: "character-creator__preview-frame" },
          h("div", { className: "wood-plaque character-creator__preview-plaque" }, "พรีวิวตัวละคร"),
          h(
            "div",
            { className: "character-creator__preview-stage" },
            h(CharacterBaseWipPreview, { direction, frame, appearance }),
          ),
          h(
            "div",
            { className: "character-creator__rotate-bar", role: "group", "aria-label": "หมุนทิศทางตัวละคร" },
            h(
              "button",
              {
                type: "button",
                className: "wood-mini-button",
                "aria-label": "หมุนซ้าย",
                disabled: busy,
                onClick: () => rotate(-1),
              },
              "<",
            ),
            h("span", { className: "character-creator__rotate-label" }, `หมุน · ${directionLabels[direction]}`),
            h(
              "button",
              {
                type: "button",
                className: "wood-mini-button",
                "aria-label": "หมุนขวา",
                disabled: busy,
                onClick: () => rotate(1),
              },
              ">",
            ),
          ),
        ),
        h(
          "div",
          { className: "character-creator__pose-row", role: "group", "aria-label": "ท่าทางตัวละคร" },
          h(
            "button",
            {
              type: "button",
              className: `wood-toggle-button${!walking ? " is-active" : ""}`,
              "aria-pressed": !walking,
              disabled: busy,
              onClick: () => setWalking(false),
            },
            "ยืนนิ่ง",
          ),
          h(
            "button",
            {
              type: "button",
              className: `wood-toggle-button${walking ? " is-active" : ""}`,
              "aria-pressed": walking,
              disabled: busy,
              onClick: () => setWalking(true),
            },
            "เดิน",
          ),
        ),
        h(
          "div",
          { className: "character-creator__preview-meta" },
          h("strong", { className: "character-creator__preview-name" }, name.trim() || "ชาวสวนหน้าใหม่"),
          h(
            "p",
            { className: "character-creator__art-status" },
            "Base body 4×6 (#243) + 6 สีผิว × 6 สีตา (#244) + เสื้อ 6 × กางเกง 3 × รองเท้า 4 สลับสีสด (#247/#248) · รอเลเยอร์ผม/หมวกใน ",
            h("a", { href: "https://github.com/eakkaphop-242/harvest-syndicate/issues/246", target: "_blank", rel: "noreferrer" }, "#245–#246"),
          ),
          h(
            "button",
            {
              type: "button",
              className: "character-creator__reset",
              disabled: busy,
              onClick: () => setAppearance({ ...DEFAULT_CHARACTER_APPEARANCE }),
            },
            "คืนค่าลุคเริ่มต้น",
          ),
        ),
        h(
          "p",
          { className: "character-creator__weather-banner" },
          "ชุดกันหนาว/กันฝนเป็นอุปกรณ์ระบบอากาศ (E5) สวมทับแฟชั่นได้ในเกม",
        ),
      ),
      h(
        "div",
        { className: "character-creator__board-frame" },
        h("div", { className: "wood-plaque character-creator__board-plaque" }, "ปรับแต่งตัวละคร"),
        h(
          "div",
          { className: "character-creator__identity" },
          h("label", { className: "character-creator__name-label", for: "character-name" }, "ชื่อตัวละคร"),
          h("input", {
            className: "character-creator__name",
            id: "character-name",
            name: "name",
            type: "text",
            autoComplete: "nickname",
            placeholder: "เช่น มะลิ",
            value: name,
            required: true,
            disabled: busy,
            onInput: (event: Event) => setName((event.currentTarget as HTMLInputElement).value),
            "aria-describedby": "character-name-hint",
          }),
          h("p", { id: "character-name-hint", className: "character-creator__hint" }, "ชื่อนี้จะแสดงให้ผู้เล่นคนอื่นเห็นในหมู่บ้าน"),
        ),
        h(
          "nav",
          { className: "character-creator__tabs", "aria-label": "หมวดปรับแต่งตัวละคร" },
          ...categories.map((item) =>
            h(
              "button",
              {
                type: "button",
                className: `character-creator__tab${category === item.id ? " is-active" : ""}`,
                "aria-pressed": category === item.id,
                disabled: busy,
                onClick: () => setCategory(item.id),
                key: item.id,
              },
              item.label,
            ),
          ),
        ),
        h(
          "div",
          { className: "character-creator__board-body" },
          h("p", { className: "character-creator__category-note" }, categoryHints[category]),
          h("div", { className: `character-creator__options character-creator__options--${category}`, "aria-live": "polite" }, editor),
        ),
        h(
          "div",
          { className: "character-creator__submit-bar" },
          h(
            "button",
            {
              type: "submit",
              className: "character-creator__submit",
              disabled: busy || !name.trim(),
            },
            busy ? "กำลังเตรียมตัว..." : "เริ่มต้นในหมู่บ้าน →",
          ),
        ),
      ),
    ),
  );
}
