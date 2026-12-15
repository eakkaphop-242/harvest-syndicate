---
name: pixel-sprite-qa
description: Checklist and invariants for extracting, palette-swapping, aligning, and visually verifying 4×6 (384×256) modular pixel-art character sprites in Harvest Syndicate. Use whenever creating, editing, or reviewing character body, hair, headwear, glasses, clothing, or shoe sprite sheets.
---

# Pixel Sprite Pipeline & QA Checklist (`384×256`, 6 cols × 4 rows)

Follow every invariant below before committing any modular character sprite or palette change.

## 1. Exact Per-Frame Head Offsets (Never Guess from `topY`)
`player-base-body.png` has its bald crown clamped at `y = 0`, so measuring only `topY` misses upward `-1px` walk bounces on `c3` and `c5`. Always stamp rigid head-attached layers (`hair/*`, `headwear/*`, `glasses/*`) from `col 0` using the cross-correlated head offsets:
- **Row 0 (Front):** `[(0,0), (0,1), (0,0), (0,-1), (-1,0), (0,-1)]`
- **Row 1 (Back):** `[(0,0), (0,1), (0,0), (0,-1), (-1,0), (0,-1)]`
- **Row 2 (Left):** `[(0,0), (0,1), (2,0), (0,-1), (2,0), (0,-1)]`
- **Row 3 (Right):** `[(0,0), (0,1), (-1,0), (0,0), (-1,1), (0,0)]`

## 2. Left → Right Horizontal Mirror Formula
In `player-base-body.png`, Left head spans `x = 17..44` and Right head spans `x = 18..44`.
When mirroring a `64×64` Left cell into Right, ALWAYS map `sx = 63 - x - 1` (so `sx = 44` lands on `x = 18`, zero bald strip at the back of the head).

## 3. Color Separation & Extraction Guardrails
- **Warm-taupe hair vs. peach skin:** Separate by `r - g` (peach skin has `r - g >= 34`, taupe hair has `|r - g| <= 24`), NEVER by `r - b` alone (which drops warm hair highlights).
- **Golden hats (`strawHat`, `beanie`) vs. peach skin:** Apply skin rejection ONLY inside the face bounding box (`x ∈ [18..45]`, `y >= 14`), never on outer hat brims.
- **No bald crown slivers:** Verify `0` exposed base-body skull pixels at `y <= 5` (Front/Side) and `y <= 12` (Back) on every hairstyle.
- **No flat top-edge clipping:** If spiky hair or tall hats rise above `y = 0`, shift down by `1–3px` during extraction so the silhouette stays crisp and pointed.
- **No interior 1px pinholes:** Run a 4-neighbor interior hole fill on solid tops, hats, and boots (never on `sandals`).
- **Crown clipping under full hats:** When `headwear` is `strawHat`, `beret`, `bonnet`, or `beanie`, clip the upper hair crown (`11–12px + headDy`) so fluffy/spiky hair never pokes through the hat.

## 4. Browser Canvas Palette Swap Tolerance
macOS Display P3 ↔ sRGB `<canvas>` readbacks can drift `±1–2` per RGB channel (e.g. `#BDB6A4` → `#BCB6A4`).
- Always request `{ colorSpace: "srgb", willReadFrequently: true }` on scratch 2D contexts.
- Keep `swapRgbaPalette` tolerance at `±2` per channel and ensure all non-swappable fixed accents have `maxChannelDiff >= 3` from every master ramp.

## 5. Mandatory Verification Before PR
1. Render a **3–4× zoomed contact sheet** composited on `player-base-body.png` + `player-eyes.png` across **Front, Back, Left, Right** and **Idle + Walk (`c0, c2, c3, c4, c5`)** and inspect with `read_file`.
2. Run `pnpm check` (automated Vitest checks for binary alpha, zero magenta/skin bleed, 24/24 populated cells, and per-frame head-bob alignment) and `pnpm build`.
