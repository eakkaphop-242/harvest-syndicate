# 23 — Gemini Asset Brief Pack (ให้ AI ช่วยคิด → ทีมวาดเองทุกชิ้น + ตรวจทุกชิ้น)

> **สถานะ:** ไฟล์อ้างอิง (เสนอโดยเจ้าของงาน 2026-12-10) — **ไม่ได้เปลี่ยนกติกาภาพ AI** ใน [`22`](22-ai-art-prompt-guide.md): ภาพจาก Gemini ใช้เป็น **reference** เท่านั้น ห้ามเป็น asset ในเกม · ทิศทางภาพ ขนาด และ palette ยังเป็นของทีม UX ([`docs/05`](../05-art-controls-ui-spec.md), [Art Direction Board](../art-direction/index.html))
> ใช้คู่กับ Issue template [**Art Asset**](../../.github/ISSUE_TEMPLATE/art_asset.md): **1 asset = 1 Issue** ที่มี checklist ครบ เพื่อให้ทุกชิ้นผ่านตาคนในทีมก่อนเข้าเกม

## ภาพรวม: 1 ชิ้นงาน ผ่าน 4 ด่าน

| ด่าน | ใครทำ | ได้อะไร |
| :--- | :--- | :--- |
| 1. **บรีฟ** | Gemini (แชทข้อความ) + คนสั่ง | รายการว่าชิ้นนี้ต้องมีอะไร: ขนาด เฟรม เลเยอร์ สถานะ ฤดู กลางคืน |
| 2. **ภาพอ้างอิง** | Gemini (เจนภาพ) | ภาพ ref 2–4 แบบ แนบใน Issue (ไม่ commit) |
| 3. **วาดจริง** | ทีม Art ใน Aseprite | ไฟล์ `.aseprite` ใน `art/source/` + export ไป `public/game/` |
| 4. **ตรวจ** | ทีม UX + 1 คน | ติ๊ก checklist ใน Issue/PR ครบ → merge |

ข้อดี: Gemini ช่วยคิดรายการให้ครบ (ลืมเฟรม/สถานะน้อยลง) และช่วยหาไอเดียหน้าตาเร็ว ส่วนชิ้นงานจริงวาดเองทั้งหมด จึงคุมสไตล์ ลิขสิทธิ์ และขนาดได้

---

## ด่าน 1 — Prompt ให้ Gemini ช่วยทำบรีฟ (ข้อความ)

### 1.0 ก้อนกติกาที่ตัดสินแล้ว (Locked Rules)

ใส่ก้อนนี้ทุกครั้งเพื่อให้ Gemini **ไม่ถามซ้ำ** เรื่องที่ใช้กับทุกชิ้น — แหล่งที่มาอยู่ในตาราง แก้ที่ตารางนี้ก่อนแล้วค่อยแก้ก้อน prompt

| กติกา | ค่า | สถานะ / ที่มา |
| :--- | :--- | :--- |
| ขนาด | **32px Hi-bit**: tile `32×32`, ตัวละคร `32×64` ใน canvas `64×64`, ขยาย 2x แบบ nearest-neighbor | ✅ [`docs/05`](../05-art-controls-ui-spec.md) (มติเจ้าของงาน 2026-12-10) |
| เลเยอร์ตัวละคร | body → pants/shoes → shirt/outfit → hair → hat/accessory → tool | ✅ `docs/05` |
| ฤดู | palette swap หญ้า/ต้นไม้/น้ำ/หลังคา — ไม่วาดใหม่ | ✅ `docs/05` |
| กลางวัน/กลางคืน | tint shader + point light (เสาไฟ ตะเกียง ไฟฉาย) — ไม่วาดใหม่ | ✅ `docs/05` |
| คุณภาพผลผลิต | 3 ขั้น ปกติ / เงิน / ทอง | ✅ `B1` |
| พืชไม่รดน้ำ | แค่หยุดโตวันนั้น **ไม่เหี่ยว** — ภาพเหี่ยว/เน่าใช้เฉพาะผักค้างแปลงข้ามฤดู | ✅ `B1` + Audit M1 |
| กลางคืน | โจรต้องมองออกว่าแปลงไหนโตแล้ว → สีพืชโตเต็มที่ต้องไม่มืดเท่าดินเมื่อโดน tint | ✅ ธีมเกม (Domain D) |
| เส้นขอบ | `{OUTLINE}` | 🟡 รอทีม UX (ตัวเลือกบน [Art Direction Board](../art-direction/index.html)) |
| ทิศแสงหลัก | บนเฉียงซ้าย | 🟡 ข้อเสนอ รอทีม UX |
| ล้นช่อง | พืชเตี้ยอยู่ใน `32×32` เป๊ะ · พืชสูงใช้ `32×64` ล้นขึ้นด้านบนเท่านั้น · ห้ามล้นด้านข้าง | 🟡 ข้อเสนอ รอทีม UX |
| บอกว่าพร้อมเก็บ | รูปทรงพืชบอกเอง (MUST) · ประกาย/ไฮไลต์เป็น LATER | 🟡 ข้อเสนอ รอทีม UX |
| ป้ายคุณภาพ | overlay `32×32` ชุดกลาง 1 ชุดใช้กับทุกไอเทม | 🟡 ข้อเสนอ รอทีม UX |
| สีต่อชิ้น | ไม่เกิน 32 สี จาก palette กลางของทีม | 🟡 ข้อเสนอ รอทีม UX กำหนด palette |

> 🟡 = ใส่ใน prompt ได้เลยเพื่อลดคำถาม แต่ทีม UX เปลี่ยนได้ — เมื่อเคาะแล้วเปลี่ยนเป็น ✅ และแก้ก้อน prompt ให้ตรง

### 1.1 Prompt ทำบรีฟ

Copy ทั้งก้อน แล้วแก้ช่อง `{…}`:

```text
You are helping a small indie team plan ONE pixel-art game asset. Do not draw anything. Reply as a checklist in Thai.

Game: top-down 3/4 view multiplayer farming game. Players farm by day; at night some players sneak around as light-hearted thieves while others guard. 4 seasons, day/night lighting, weather.
LOCKED RULES (already decided for the whole game; do not ask about these, do not change them):
- Tiles {TILE}x{TILE} px; hi-bit style; characters 32x64 px inside a 64x64 canvas; scaled up 2x with nearest-neighbor; no anti-aliasing.
- Max 32 colors per asset from the team palette. Outline: {OUTLINE}. Main light from the top-left.
- Characters use paper-doll layers: base body, pants/shoes, shirt/outfit, hair, hat/accessory, held tool.
- Seasons = palette swap; day/night = tint shader + point lights. No redraw for either.
- Short crops stay inside one 32x32 tile; tall crops use 32x64 and may extend upward only; never overflow sideways.
- Crop quality has 3 tiers (normal/silver/gold) shown by one shared 32x32 badge overlay used on every item.
- Unwatered crops just pause growth (no wilting). A withered/rotten look is only for crops left in the field when the season changes.
- Ready-to-harvest must read from the crop's shape itself; sparkle effects are LATER.
- At night thieves must still tell grown crops from soil, so mature plants must stay brighter than the soil under the night tint.
- Do not add new content (new crop variants, colors, items) that is not in the asset request.

Asset to plan: {ASSET NAME} — {ONE LINE: what it is and where it appears}
Category: {character | tile | building | interior | item icon | UI | effect}

List:
1. Exact canvas size(s) and how many separate pieces/files.
2. Every state or variant it needs (directions, animation names with frame counts, growth stages, damaged/broken, empty/full, hover/pressed, etc.). Mark each as MUST for first playable or LATER.
3. Seasonal and night versions needed (or say "handled by tint/lighting, no redraw").
4. Layers to keep separate in the source file.
5. Readability risks at small size (silhouette, contrast with grass/soil).
6. At most 3 questions that are specific to THIS asset only (skip anything covered by the locked rules).
Do not invent gameplay numbers. Do not mention or imitate any existing game, artist or brand.
```

> ใส่คำตอบของ Gemini ลงหัวข้อ "บรีฟ" ใน Issue แล้วให้ทีม UX ตัด/แก้ก่อน — **Gemini เสนอ ทีมตัดสิน**

## ด่าน 2 — Prompt ภาพอ้างอิง (เจนภาพ)

> 🧪 **ผลทดลองจริง (กะหล่ำ 5 ระยะ, 2026-12-10):** ภาพสวยและใช้เป็น ref เรื่องทรง/ลำดับโต/สีได้ดี แต่วัดแล้ว **1 ช่องมี ~9,600 สี** (noise + ไล่สี), รายละเอียดจริงราว **32px ไม่ใช่ 16px**, ขนาดพิกเซลไม่สม่ำเสมอ และระยะสุดท้าย **ล้นช่อง** — ลองย่อเป็น 16×16 จริงแล้วต้นกล้าและเส้นขอบหายเกือบหมด → ยืนยันว่า **ต้องวาดใหม่บน grid** โดยเน้นทรงให้อ่านออกมากกว่ารายละเอียด · *(หลังเปลี่ยนสเปกเป็น 32px ระดับรายละเอียดของภาพนี้ใกล้เป้าหมายแล้ว แต่ยังต้องวาดใหม่เพราะสี/grid/การล้นช่อง)*

### 2.1 ก้อนล็อกสไตล์ (วางหน้าทุก prompt)

```text
Pixel art game asset reference, {TILE}x{TILE} pixel grid, 3/4 top-down view, crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid background in a single plain color, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
```

- `{TILE}` = `32` (สเปก 32px Hi-bit — มติเจ้าของงาน 2026-12-10)
- `{OUTLINE}` = `dark 1-pixel outlines` หรือ `colored outlines, darker shade of each object` (ทีม UX ยังไม่เลือก)
- Gemini ไม่มีช่อง negative prompt แยก จึงเขียน "Avoid:" ไว้ใน prompt เลย
- อยากให้หลายชิ้นดูเป็นชุดเดียวกัน: แนบภาพ ref ที่ทีมเลือกแล้ว แล้วเขียน `Match the palette, outline and shading of the attached image.`

### 2.2 Prompt ตามประเภท (ต่อท้ายก้อน 2.1)

| ประเภท (`art/source/…`) | Prompt |
| :--- | :--- |
| ตัวละคร base body (`characters/`) | `Character turnaround sheet, one 32x64 pixel farmer, plain base body with simple underclothes, 4 directions (front, back, left, right) side by side, neutral standing pose, then a 4-frame walk cycle row for the front view.` |
| ชุด/เลเยอร์แต่งตัว (`characters/`) | `Outfit sheet for a 32x64 pixel character: {OUTFIT} shown alone on an invisible body, 4 directions, aligned so it can be layered over a base body.` |
| NPC / ฝ่ายกลางคืน (`characters/`) | `32x64 pixel {ROLE: e.g. hooded night thief carrying a sack / town guard with a lantern}, 4 directions, idle pose, light-hearted not scary.` |
| สัตว์ (`characters/`) | `Small pixel {ANIMAL} for a farm game, side and front views, idle and 2-frame walk, sized to fit one or two tiles.` |
| tileset พื้น (`tiles/`) | `Seamless top-down tileset sheet: {TERRAIN: grass / tilled soil / watered soil / dirt path / water edge}, include edge and corner pieces, {SEASON} colors.` |
| รั้ว/ของวางบนแปลง (`tiles/`) | `Top-down {OBJECT: wooden fence / gate / scarecrow / sprinkler / trap} pieces on a tile grid, straight, corner and end pieces.` |
| อาคารภายนอก (`buildings/`) | `Exterior of a small {BUILDING} seen from 3/4 top-down, footprint {W}x{H} tiles, visible front wall and door, roof readable from above.` |
| ภายในอาคาร (`interiors/`) | `Interior room layout from 3/4 top-down: {ROOM}, wall and floor tiles plus separate furniture pieces laid out on a grid.` |
| ไอคอนไอเทม/พืช (`items/`) | `Icon sheet on a 32x32 grid: {ITEMS}. One item per cell, strong silhouette, 1-pixel outline.` |
| ระยะโตของพืช (`items/` + `tiles/`) | `Growth stages of {CROP} on one soil tile: seed, sprout, young, mature, ready to harvest, shown left to right on 32x32 (tall crops 32x64).` |
| UI (`ui/`) | `Pixel UI kit: 9-slice wooden panel, button normal/hover/pressed, hotbar slot, selected slot, small HUD icons for {ICONS}. Flat front view.` |
| เอฟเฟกต์/อีโมต | `Small pixel effect sprite sheet: {FX: rain drops / snow / falling leaves / emote bubbles ! ? heart coin}, 4–6 frames per row.` |

> ตัวเลือกใน `{…}` (ชนิดพืช อาคาร ชุด) ต้องมาจากรายการที่ทีมตกลงแล้วในเอกสารฟีเจอร์ — ห้ามให้ Gemini คิดของใหม่เข้าเกมเอง

---

## ด่าน 3–4 — Checklist ตรวจทุกชิ้น

ฉบับเต็มอยู่ใน Issue template [**Art Asset**](../../.github/ISSUE_TEMPLATE/art_asset.md) (เปิด Issue → เลือก "Art Asset") สรุปหัวข้อ:

1. **บรีฟ** — มีบรีฟจากด่าน 1 และทีม UX แก้/อนุมัติแล้ว
2. **Ref** — แนบภาพ Gemini ใน Issue, ระบุว่า "AI reference", prompt ไม่มีชื่อเกม/ศิลปิน/แบรนด์
3. **วาดใหม่** — วาดใน Aseprite เอง **ไม่ trace / ไม่ลดสีจากภาพ AI**; ไม่มีไฟล์ AI ใน `art/source/` หรือ `public/game/`
4. **สเปก** — ขนาดตรง grid, ใช้ palette ทีม, เส้นขอบตามที่ทีมเลือก, ไม่มี anti-aliasing / สีกึ่งโปร่ง
5. **ครบ** — ทุกสถานะ/เฟรม/ทิศที่บรีฟติด MUST, เลเยอร์ paper-doll แยกถูก, ฤดู/กลางคืนตามบรีฟ
6. **ในเกม** — วางในฉากจริงแล้วอ่านออกบนหญ้า/ดิน และตอนกลางคืน, export ไปโฟลเดอร์ตาม [`public/game/README.md`](../../public/game/README.md)
7. **ตรวจ** — ทีม UX + อีก 1 คนติ๊กผ่าน, ใส่ชื่อผู้วาดใน `CONTRIBUTORS.md` ตอน merge
