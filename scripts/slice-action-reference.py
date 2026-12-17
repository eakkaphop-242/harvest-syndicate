#!/usr/bin/env python3
"""ตัดรูป AI reference ของท่าทางผู้เล่น (#250, #251) เป็นแผ่น WIP 64x64 ต่อเฟรม

ใช้: python3 scripts/slice-action-reference.py <ภาพ> <frames> <out.png>
- ภาพ = รูปจาก Gemini พื้น magenta แถว บน→ล่าง = หน้า/หลัง/ซ้าย/ขวา (เหมือน player-base-body.png)
- ตัดเป็นตารางเท่ากัน frames คอลัมน์ x 4 แถว -> ย่อเป็น 64x64 ต่อช่อง -> ตัดพื้นหลัง -> alpha 0/255 -> ลดสี <= 16
- ผลเป็นงาน WIP (ใช้ดู timing เท่านั้น) ไม่ใช่ art สุดท้าย: ของจริงต้องวาดมือ (docs/references/22 ข้อ 2)
"""
import sys
from PIL import Image
import numpy as np

CELL = 64
ROWS = 4
COLORS = 16


def main(src, frames, out):
    frames = int(frames)
    im = Image.open(src).convert("RGB")
    w, h = im.size
    cw, ch = w / frames, h / ROWS
    sheet = Image.new("RGBA", (CELL * frames, CELL * ROWS), (0, 0, 0, 0))
    for r in range(ROWS):
        for c in range(frames):
            box = (round(c * cw), round(r * ch), round((c + 1) * cw), round((r + 1) * ch))
            tile = im.crop(box)
            a = np.asarray(tile).astype(int)
            # magenta key: R,B สูง G ต่ำ
            mag = (a[..., 0] > 180) & (a[..., 2] > 180) & (a[..., 1] < 110)
            fg = (~mag).astype(float)
            small_fg = np.asarray(Image.fromarray((fg * 255).astype("uint8")).resize((CELL, CELL), Image.BOX)) >= 128
            # สีเฉลี่ยเฉพาะพิกเซลที่ไม่ใช่พื้นหลัง กันขอบเป็นสีชมพู
            rgb = a * fg[..., None]
            sm_rgb = np.stack(
                [np.asarray(Image.fromarray(rgb[..., i].astype("uint8")).resize((CELL, CELL), Image.BOX)).astype(float) for i in range(3)],
                -1,
            )
            sm_w = np.asarray(Image.fromarray((fg * 255).astype("uint8")).resize((CELL, CELL), Image.BOX)).astype(float) / 255
            col = np.where(sm_w[..., None] > 0, sm_rgb / np.maximum(sm_w[..., None], 1e-6), 0).clip(0, 255).astype("uint8")
            cell = Image.fromarray(col, "RGB")
            cell = cell.quantize(COLORS, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
            out_a = Image.fromarray((small_fg * 255).astype("uint8"))
            rgba = cell.convert("RGBA")
            rgba.putalpha(out_a)
            sheet.paste(rgba, (c * CELL, r * CELL))
    sheet.save(out, optimize=True)
    print(f"{out}: {sheet.size[0]}x{sheet.size[1]} ({frames} frames x {ROWS} dirs)")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
