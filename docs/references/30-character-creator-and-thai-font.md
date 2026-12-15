# 30 — Character Creator & Thai Typography Research

Research for expanding the post-login Character Creator. Sources were checked during this research pass. These references inform UX; they do not copy any game's art or assets.

## Character customization references

| Game | Verified pattern | Application |
| :--- | :--- | :--- |
| [Palia — Character Customization](https://palia.wiki.gg/wiki/Character_Customization) | Body type does not determine pronouns. The creator covers skin tone, eye color, hair styles/colors, and glasses; additional colors can be earned later. | Keep identity and clothing choices independent; expose face, hair, and accessories as separate groups. |
| [Sun Haven — Character Creation](https://sunhaven.wiki.gg/wiki/Character_Creation) | Creator groups physical options into body, hair, eyes, face, chest clothing, and pants. The wiki says there is no gender option and most appearance options can later be changed at the Salon. | Use clear, focused categories and keep appearance cosmetic. |
| [Animal Crossing — Player](https://nookipedia.com/wiki/Player) | In New Horizons, players can change face, hairstyle, and skin tone; clothing is not locked by gender/style. Tops, bottoms, dresses, and shoes are separate clothing categories. | Allow any player to choose any top, bottoms, shoes, hair, or accessories, regardless of gender. |

### Adopted creator scope

- One character per account remains unchanged. The creator collects a name and a cosmetic appearance before town entry.
- Gender choices are `male`, `female`, and `unspecified`. They do not affect gameplay or restrict appearance options.
- Initial cosmetic appearance choices are defined by `src/shared/protocol.ts`: skin (`porcelain`, `fair`, `warm`, `tan`, `brown`, `deep`); eyes (`brown`, `hazel`, `green`, `blue`, `gray`, `violet`); hair (`short`, `bob`, `long`, `curly`, `ponytail`, `braid`) with 8 colors; headwear (`strawHat`, `beret`, `bonnet`, `beanie`, `flowerCrown`) plus none; glasses (`round`, `square`, `thin`) plus none; tops (`workShirt`, `blouse`, `tunic`, `overalls`, `vest`, `sweater`) with 9 colors; bottoms (`trousers`, `shorts`, `skirt`) with 9 colors; shoes (`boots`, `shoes`, `sandals`, `sneakers`) with 6 colors. Both the base-body undergarment and all six fashion tops must be full-length modest garments covering the torso cleanly down to the waist (no crop tops or exposed belly/midriff). These are not seasonal protection gear and do not affect hunger, weather, or illness.
- The target experience is a live, front-facing pixel preview that updates with each choice once approved modular art is available. The current WIP preview does not reflect selections. All appearance changes are cosmetic.
- Appearance changes are intended to be free at a future in-game wardrobe. The current creator and authenticated appearance API persist the choices; the full in-game wardrobe UI is not part of this delivery.
- Functional weather gear is a separate overlay/equipment slot in `E5`: cold/wet without protection increases hunger faster; weather gear reduces illness chance, is not fully protective, and wears out. Its seasonal shop, availability, and reset rules belong to `E5`, not character creation.

## Player sprite art brief

The supplied farmer design is a **composite outfit reference**, not a finished modular runtime asset. The repo art standard uses a `64×64` canvas with a `32×64` character, 3/4 top-down view, and at least 2 idle + 4 walk frames per direction. The supplied `32×48` / 3-frame proposal is therefore adapted below. A base-body sheet has since been supplied (4 directions × 3 frames); the separate image named `iZuhwHC2Qu.jpg` is still not in the workspace, so use the supplied sheet and repo art direction without claiming an exact match to the missing reference.

```text
Create an original retro 16-bit pixel-art sprite sheet for a cozy farming RPG, following the project's own 3/4 top-down pixel-art direction: camera tilted down about 30–45 degrees, front and a little of the top visible, not isometric and not straight overhead. Crisp hard-edged pixels, no smoothing or anti-aliasing, 24–32 colors, warm colored outlines (deep brown, not pure black), gentle front/top lighting, consistent pixel scale.

Show one young cozy farmer as a composite outfit reference: straw hat, green shirt under denim overalls, work boots, and a small garden tool or foraging pouch. Cute compact proportions, about 1.5–2 heads tall. Keep the character design, palette, silhouette, lighting, and scale consistent in every frame.

Exact sheet layout: 6 columns × 4 rows, each cell exactly 64×64 pixels (total sheet 384×256). Center a 32×64 character in each cell with the same foot baseline and origin in every frame. Rows from top to bottom: facing down/front, facing up/back, left profile, right profile. Columns from left to right: idle A, idle B, walk 1, walk 2, walk 3, walk 4. Walking frames must form a smooth repeatable cycle with alternating feet and matching arm/tool motion; idle frames are subtle and aligned.

Use a flat, uniform pure magenta (#FF00FF) source background for chroma-key cleanup. Leave clear space around each cell; no overlaps, text, labels, gridlines, tiles, scenery, or ground patch. Add only a tiny contact shadow directly under the feet if needed.

This composite sheet is for art approval and motion reference. For the actual customizable game character, export aligned transparent layers using the same frame grid: base body, hair, hat, shirt/top, bottoms, shoes, and held item. Do not bake weather gear into fashion; rain/cold gear is a separate E5 overlay. Keep each layer registered to the same 64×64 cells and foot baseline.
```

The supplied 4×3 sheet was pixelized to `64×64` cells, reordered into 4 direction rows, and had the dominant magenta-contaminated shade removed. A local ignored WIP is at `art/inbox/character-base-wip.png` (192×256, 12 frames). A second layout, `art/inbox/character-base-6f-placeholder.png` (384×256), repeats the idle pose once and the two walk poses twice to match the engine's six-cell-per-direction layout. Those are still only 3 unique poses per direction; this is a layout/ingestion placeholder, not completed animation or approved runtime art. Artist review, 3 genuinely new frames per direction, aligned transparent modular layers, and in-engine validation remain. `pnpm pixelize` helps normalize the sheet but does not author missing animation.

## Character-creator thumbnail art brief

These are static UI illustrations only; they do not replace the appearance catalog or runtime sprite layers. Keep the existing creator options/schema unchanged. Colors remain DOM swatches, and `none` is not an icon. The complete atlas is 27 thumbnails: 6 hairstyles, 5 headwear, 3 glasses, 6 tops, 3 bottoms, and 4 shoes. Keep the winter jacket/scarf as a separate future `E5` weather-gear illustration, not an `E2` fashion item in the creator.

```text
Create an ORIGINAL pixel-art reference atlas for the 27 selectable Character Creator style options below. Use a strict 3-column × 10-row grid, each cell exactly 32×48 pixels (total 96×480); leave unused cells blank. Center one isolated option thumbnail per used cell with consistent scale, 3/4 top-down pixel-art perspective, warm dark outline, readable silhouette, and padding. Hair/glasses/headwear may use the same neutral head crop; tops, bottoms, and shoes should show only the selected garment on the same neutral mannequin/crop. All six top styles (Rows 6–7) MUST be full-length modest everyday farmwear tops covering the torso down to the waist (NO crop tops, NO bare midriff). Do not combine independent slots or show a full outfit.

Exact order, left to right then top to bottom:
Row 1: hair short, bob, long.
Row 2: hair curly, ponytail, braid.
Row 3: headwear strawHat, beret, bonnet.
Row 4: headwear beanie, flowerCrown, blank.
Row 5: glasses round, square, thin.
Row 6: tops workShirt, blouse, tunic.
Row 7: tops overalls, vest, sweater.
Row 8: bottoms trousers, shorts, skirt.
Row 9: shoes boots, shoes, sandals.
Row 10: shoes sneakers, blank, blank.

No labels, text, letters, gridlines, UI, scenery, background props, color variants, or extra choices. This image is AI reference only and must be redrawn by a human artist. Crisp hard-edged pixels, no blur, gradients, or anti-aliasing. A temporary flat magenta source background is acceptable for reference; final game thumbnails must have genuine transparency.
```

The thumbnail sheet is **not yet generated or approved**. Its handoff is [issue #249](https://github.com/eakkaphop-242/harvest-syndicate/issues/249); UI frame/controls are separate in [issue #242](https://github.com/eakkaphop-242/harvest-syndicate/issues/242).
After a reviewed source image is placed at `art/inbox/creator-thumbnails.png`, the static sheet can use the existing pixelizer:

```sh
pnpm pixelize art/inbox/creator-thumbnails.png --frames 30 --rows 10 --cell 32x48 --colors 32 --out public/game/sprites/characters/creator-option-thumbnails.png
```

## Art handoff issue map (Master + Palette Swap Architecture)

สถาปัตยกรรม sprite ตัวละครใช้หลัก **1 Master สีกลางต่อแบบ + Client Palette Swap (Color-Ramp LUT)** และแยก Base Body เป็น **`body` + `arms-front`** เพื่อไม่ให้เสื้อทับแขนด้านหน้าเวลาหันข้าง และไม่ให้มีพิกเซลสีผิวค้างในไฟล์เสื้อผ้า (เปลี่ยนสีผิว 6 โทน + สีตา 6 สี + สีผม/เสื้อ/ท่อนล่าง/รองเท้าได้ครบทุกท่าโดยไม่ต้องวาดแยกทีละสี):

- **Z-order มาตรฐาน:** `hair-back` → `body` (4-shade skin ramp) → `eyes` (2-shade iris ramp) → `shoes` → `bottoms` → `tops` (ห้ามมีสีผิว) → `arms-front` (ใช้ skin ramp เดียวกับ `body`) → `sleeves-front` (ถ้ามี) → `weather-overlay (E5)` → `hair-front` → `glasses` → `headwear` → `held-tool`
- **กติกา Ramp:** เฉดสีที่สลับได้ต้องใช้ค่า hex ที่ตกลงร่วมกันใน ramp เท่านั้น ส่วนรายละเอียดที่ไม่สลับสี (ตาขาว, กระดุม, โลหะ, เส้นขอบกลาง) ต้องใช้ค่าสีนอก ramp

- [#241 starter outfit reference](https://github.com/eakkaphop-242/harvest-syndicate/issues/241) — concept handoff + แยก 4 เลเยอร์ (ไม่มีสีผิวในเสื้อผ้า, แยก `sleeves-front` ให้รับกับ `arms-front`); not a substitute for modular catalog layers.
- [#242 Character Creator UI atlas](https://github.com/eakkaphop-242/harvest-syndicate/issues/242) — ✅ อนุมัติและตัดชิ้น 9-slice pixel-art (`public/game/sprites/ui/creator/*.png` 13 ไฟล์) เชื่อมเข้าหน้า Login และ Character Creator แล้ว (แยกจาก option thumbnails `#249`).
- [#243 player base-body idle/walk](https://github.com/eakkaphop-242/harvest-syndicate/issues/243) — 4 directions × 6 frames (2 idle + 4 walk), **1 Master skin ramp** แยกเป็น **`body` + `arms-front`**, ซับในเต็มตัวไม่เอวลอย.
- [#244 skin tones and eye colors](https://github.com/eakkaphop-242/harvest-syndicate/issues/244) — **Master `eyes` layer + ตาราง Palette LUT** (6 skin ramps × 4 เฉด + 6 eye ramps × 2 เฉด) สำหรับสลับสีบน `#243` โดยไม่ต้องวาด 6 แผ่นซ้ำ.
- [#245 headwear and glasses](https://github.com/eakkaphop-242/harvest-syndicate/issues/245) — 5 headwear + 3 glasses overlays aligned with `#243`.
- [#246 hairstyles and hair colors](https://github.com/eakkaphop-242/harvest-syndicate/issues/246) — **6 Master hairstyles** (`hair-back`/`hair-front`, 3–4 shade master ramp) + **8 hair-color LUTs** (แทนการวาด 48 แผ่น).
- [#247 tops](https://github.com/eakkaphop-242/harvest-syndicate/issues/247) — **6 Master top styles** (3–4 shade fabric ramp, ไม่มีสีผิว, แยก `sleeves-front` เมื่อคลุมแขนหน้า) + **9 top-color LUTs** (แทนการวาด 54 แผ่น).
- [#248 bottoms/shoes](https://github.com/eakkaphop-242/harvest-syndicate/issues/248) — **3 Master bottoms** (+ 9 color LUTs) และ **4 Master shoes** (+ 6 color LUTs) แทนการวาด 51 แผ่น.
- [#249 option-thumbnail atlas](https://github.com/eakkaphop-242/harvest-syndicate/issues/249) — 27 static creator icons, not animated sprites.
- [#250 farming/interact actions](https://github.com/eakkaphop-242/harvest-syndicate/issues/250) and [#251 sneak/carry/hurt states](https://github.com/eakkaphop-242/harvest-syndicate/issues/251) — player action animation assets using the exact `#243` `body` + `arms-front` split and Master Skin Ramp so all 6 skin tones swap automatically; fishing is deferred until its frame spec is agreed.

## Thai font comparison

| Family | Verified source information | Assessment |
| :--- | :--- | :--- |
| [Sarabun](https://github.com/google/fonts/tree/main/ofl/sarabun) | Thai-first sans-serif family by Suppakit Chalermlarp; includes regular, medium, and bold weights and is licensed under the SIL Open Font License. | Selected and bundled locally for consistent Thai and Latin UI typography across platforms. |
| [Anuphan](https://github.com/google/fonts/tree/main/ofl/anuphan) | By Cadson Demak; its Google Fonts description calls it a loopless version of IBM Plex Thai. Licensed under the SIL Open Font License. | A suitable cleaner/loopless alternative, but not selected for this UI. |
| [Noto Sans Thai](https://fonts.google.com/specimen/Noto+Sans+Thai) | Thai family distributed through Google Fonts with browser-served regular, medium, semibold, and bold weights. | A neutral system fallback; it is not bundled as the primary face. |

Sarabun is bundled from the official Google Fonts repository with its OFL license. The English game wordmark keeps its existing display treatment; Thai headings and interface copy use the shared Sarabun token rather than platform-dependent fallback selection.

## Implementation boundary and impacts

- `src/shared/protocol.ts` is the source of truth for the validated appearance shape and defaults. The server stores it in `players.appearance` and validates updates before persistence.
- The creator's SVG preview was removed. Local development may show the supplied 4-direction × 3-pose base-body WIP sheet, served only by Vite's development middleware from ignored `art/inbox/`; it is not approved final art and is not included in production builds. Appearance selections do not alter this WIP preview.
- The creator screen retains its name, reset, and appearance controls, but uses text and color swatches rather than invented thumbnails until approved UI art exists ([UI atlas issue #242](https://github.com/eakkaphop-242/harvest-syndicate/issues/242)). The adapted sprite-art brief above follows the 3/4 top-down pixel-art and modular art-pipeline spec. Animation production and Colyseus state synchronization remain art/gameplay work.
- Direct impacts: `G1` account/API/DB, `E2` cosmetics, `G2` client UI, and art pipeline `12`. No economy, stamina, or gameplay-stat changes. Appearance is cosmetic and remains compatible with `A5`'s permanent cosmetic carry-over decision.
