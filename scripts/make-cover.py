#!/usr/bin/env python3
"""Generate the *concept* README cover for Harvest Syndicate as a pixel-art SVG.

This is a placeholder mood image, NOT the art direction (owned by the UX/Art team,
see docs/art-direction/). Style follows the current spec in docs/05: 32px Hi-bit —
32x32 tiles, 32x64 characters (in a 64x64 canvas), top-down 3/4 view, multi-step
shading with light from the top-left, coloured (non-black) outlines, no anti-aliasing.
The canvas is 640x360 shown at 2x (pixel-perfect), like the game.

Pure Python, no dependencies: the SVG is vector-only (one <path> per colour, pixel runs
merged into rectangles) because GitHub's SVG CSP blocks embedded images. Usage:
    python3 scripts/make-cover.py            # writes docs/assets/cover-concept.svg
    python3 scripts/make-cover.py out.png    # also writes a PNG preview (needs Pillow)
"""
import math
import random
import sys
from pathlib import Path

W, H, SCALE, TILE = 640, 360, 2, 32
rnd = random.Random(32)
px = [[(0, 0, 0)] * W for _ in range(H)]


def hx(s):
    s = s.lstrip("#")
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))


def ramp(*cols):
    return [hx(c) for c in cols]


# Colour ramps, dark -> light (hi-bit: several shades per material).
GRASS = ramp("#2d5226", "#3c6e2c", "#4f8c33", "#68a83c", "#86c24a", "#a9d966")
LEAF = ramp("#1d3a27", "#2a5530", "#3a7434", "#52933b", "#72b348", "#9dd05c")
SOIL = ramp("#3a2416", "#51331e", "#694328", "#835733", "#9d6c40")
DIRT = ramp("#80603e", "#9c7b52", "#b89666", "#d0b07e", "#e4c99a")
WOOD = ramp("#3a2214", "#57331c", "#774826", "#985f33", "#b77a45", "#d4995c")
ROOF = ramp("#4a1a1e", "#732a28", "#9c3a30", "#c4503a", "#e0714e")
STONE = ramp("#3d4048", "#585d67", "#777d87", "#989ea6", "#bfc3c9")
WATER = ramp("#1b3b6e", "#234f92", "#2c69b6", "#3c87d2", "#68afe8", "#a6d6f5")
CABBAGE = ramp("#20472b", "#2e6e38", "#46984a", "#6ebb5a", "#a0db7c", "#d2f0a6")
PUMPKIN = ramp("#5e2a10", "#9a4616", "#c8661e", "#ea8c2e", "#ffb453")
RED = ramp("#55131a", "#8a1f27", "#bf3132", "#e3503f", "#ff8b6a")
CORN = ramp("#7e5410", "#bb891c", "#e3b42a", "#fbd64a", "#fff08c")
SKIN = ramp("#6e402c", "#a06448", "#cf8e6a", "#eeb48c", "#ffd6b2")
STRAW = ramp("#6a4b1c", "#9c7630", "#c69d48", "#e6c468", "#fae39a")
DENIM = ramp("#172650", "#223e78", "#305ca4", "#467cc4", "#6ea2de")
CLOAK = ramp("#100d19", "#1b1729", "#29243d", "#3a3454", "#514a70")
BURLAP = ramp("#46311e", "#6a4c2e", "#8f6c3e", "#b48f58", "#d4b47a")
OLIVE = ramp("#262b18", "#3e4524", "#5a6432", "#798646", "#9ca964")
METAL = ramp("#1e3844", "#2c5666", "#3d7a8a", "#5ca2ae", "#9bd0d4")
FEATHER = ramp("#857a72", "#b3a99e", "#d9d0c4", "#f2ece2", "#ffffff")
GLOW = ramp("#c9782a", "#f0a23a", "#ffd25a", "#fff1a8", "#fffbe6")
INK = hx("#2a1a12")

LIGHT = (-0.45, -0.62, 0.64)
_ln = math.sqrt(sum(v * v for v in LIGHT))
LIGHT = tuple(v / _ln for v in LIGHT)
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def put(x, y, c):
    x, y = int(x), int(y)
    if 0 <= x < W and 0 <= y < H:
        px[y][x] = c


def pick(r, t, x, y):
    """Map 0..1 to a ramp shade; dither only near the middle of a step (hi-bit)."""
    t = min(max(t, 0.0), 0.999) * (len(r) - 1)
    i = int(t)
    f = t - i
    if 0.38 < f < 0.62 and i + 1 < len(r):
        return r[i + 1] if (x + y) % 2 else r[i]
    return r[min(i + (1 if f >= 0.62 else 0), len(r) - 1)]


class Layer(dict):
    """A sprite: {(x, y): colour}, drawn in local coordinates then outlined and blitted."""

    def ball(self, cx, cy, rx, ry, r, amb=0.12, lift=0.0):
        for y in range(int(cy - ry), int(cy + ry) + 1):
            for x in range(int(cx - rx), int(cx + rx) + 1):
                nx, ny = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry
                d = nx * nx + ny * ny
                if d <= 1.0:
                    nz = math.sqrt(1 - d)
                    i = max(0.0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2])
                    self[(x, y)] = pick(r, amb + (1 - amb) * i + lift, x, y)

    def cyl(self, x0, y0, w, h, r, lift=0.0):
        for x in range(x0, x0 + w):
            n = (x + 0.5 - x0) / w * 2 - 1
            i = max(0.0, n * LIGHT[0] + math.sqrt(max(0, 1 - n * n)) * LIGHT[2])
            for y in range(y0, y0 + h):
                self[(x, y)] = pick(r, 0.15 + 0.85 * i + lift, x, y)

    def rect(self, x0, y0, w, h, c):
        for y in range(y0, y0 + h):
            for x in range(x0, x0 + w):
                self[(x, y)] = c

    def line(self, x0, y0, x1, y1, c, w=1):
        n = max(abs(x1 - x0), abs(y1 - y0), 1)
        for k in range(n + 1):
            x, y = round(x0 + (x1 - x0) * k / n), round(y0 + (y1 - y0) * k / n)
            self.rect(x, y, w, w, c)

    def outline(self):
        add = {}
        for (x, y), c in self.items():
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                q = (x + dx, y + dy)
                if q not in self:
                    o = (int(c[0] * 0.38), int(c[1] * 0.32), int(c[2] * 0.42 + 12))
                    if q not in add or sum(o) < sum(add[q]):
                        add[q] = o
        self.update(add)
        return self

    def blit(self, ox, oy):
        for (x, y), c in self.items():
            put(ox + x, oy + y, c)


def shadow(cx, cy, rx, ry, k=0.62):
    for y in range(int(cy - ry), int(cy + ry) + 1):
        for x in range(int(cx - rx), int(cx + rx) + 1):
            if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1 and 0 <= x < W and 0 <= y < H:
                r, g, b = px[y][x]
                px[y][x] = (int(r * k), int(g * k), int(b * k + 8))


# --- ground: 32x32 grass tiles (3 variants) ----------------------------------------
def grass_tile(seed):
    t = [[GRASS[3]] * TILE for _ in range(TILE)]
    rr = random.Random(seed)
    for _ in range(5):  # tufts: dark base, mid blades, light tips
        x, y = rr.randrange(2, 29), rr.randrange(3, 30)
        for dx, h in ((0, 2), (1, 3), (2, 2)):
            for k in range(h):
                t[y - k][x + dx] = GRASS[4] if k == h - 1 else GRASS[2] if k == 0 else GRASS[3]
        t[y + 1][x], t[y + 1][x + 1], t[y + 1][x + 2] = GRASS[2], GRASS[2], GRASS[2]
    for _ in range(4):
        x, y = rr.randrange(TILE), rr.randrange(TILE)
        t[y][x] = GRASS[5]
    return t


TILES = [grass_tile(s) for s in (1, 2, 3)]
for y in range(H):
    for x in range(W):
        tx, ty = x // TILE, y // TILE
        px[y][x] = TILES[(tx * 7 + ty * 13) % 3][y % TILE][x % TILE]


# --- dirt paths ------------------------------------------------------------------------
def dirt(x0, y0, w, h):
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            edge = min(y - y0, y0 + h - 1 - y, x - x0, x0 + w - 1 - x)
            wob = (x * 3 + y * 5) % 7 == 0
            if edge == 0 and wob:
                continue  # ragged grass edge
            v = 2 if edge > 1 else 1
            if (x * 13 + y * 29) % 37 == 0:
                v = 3
            elif (x * 17 + y * 11) % 43 == 0:
                v = 1
            put(x, y, DIRT[v])
    for _ in range(w * h // 260):  # pebbles
        stx, sty = rnd.randrange(x0 + 3, x0 + w - 5), rnd.randrange(y0 + 3, y0 + h - 4)
        put(stx, sty, STONE[4]); put(stx + 1, sty, STONE[3]); put(stx, sty + 1, STONE[2]); put(stx + 1, sty + 1, STONE[1])
    for x in range(x0, x0 + w):  # grass overhang on the top edge
        if (x * 7) % 5 == 0:
            put(x, y0, GRASS[4]); put(x, y0 + 1, GRASS[3])


dirt(0, 262, W, 34)
dirt(82, 190, 30, 74)

# --- pond (bottom-left) ---------------------------------------------------------------
PCX, PCY, PRX, PRY = 92, 326, 84, 28
for y in range(PCY - PRY - 3, PCY + PRY + 4):
    for x in range(PCX - PRX - 4, PCX + PRX + 5):
        d = ((x - PCX) / PRX) ** 2 + ((y - PCY) / PRY) ** 2
        if d <= 1.0:
            t = 0.25 + 0.6 * ((y - (PCY - PRY)) / (2 * PRY))  # lighter toward the viewer
            if d > 0.86:
                t -= 0.25  # deep shadow under the bank
            put(x, y, pick(WATER, t, x, y))
        elif d <= 1.13:
            put(x, y, STONE[2] if y < PCY else DIRT[1])
        elif d <= 1.2 and y < PCY:
            put(x, y, STONE[3])
for (x, y, n) in [(40, 318, 10), (70, 330, 14), (118, 314, 8), (128, 338, 12), (92, 342, 6)]:
    for k in range(n):
        put(x + k, y, WATER[5] if k % 4 else WATER[4])
for (x, y) in [(150, 330), (58, 340)]:  # lily pads
    pad = Layer(); pad.ball(0, 0, 6, 3.5, CABBAGE, lift=0.1)
    for k in range(4):
        pad.pop((k, 0), None)
    pad.outline().blit(x, y)
pad_flower = Layer(); pad_flower.ball(0, 0, 2, 2, RED, lift=0.35); pad_flower.blit(147, 328)
for (x, y) in [(14, 312), (20, 316), (170, 314), (176, 318)]:  # cattails
    reed = Layer(); reed.line(0, 0, 0, 16, GRASS[2]); reed.line(1, 4, 3, 12, GRASS[3])
    reed.cyl(-1, -6, 3, 6, WOOD, lift=0.1)
    reed.outline().blit(x, y - 12)

# --- raised field beds + crops ---------------------------------------------------------
FX, FW = 200, 424
BEDS = [100, 134, 168, 202]  # top y of each bed (beds are 28px with a 6px grass gap)
for by in BEDS:
    for y in range(by, by + 28):
        for x in range(FX, FX + FW):
            if y >= by + 24:
                c = SOIL[0] if y == by + 27 else SOIL[1]           # front face of the bed
            elif y == by:
                c = SOIL[3]
            else:
                c = SOIL[3] if (y - by) % 6 == 1 and (x + y) % 9 else SOIL[2] if (y - by) % 6 else SOIL[1]
            put(x, y, c)
    for x in range(FX - 2, FX + FW + 2, 64):                    # wooden bed corners
        b = Layer(); b.cyl(0, 0, 4, 28, WOOD); b.outline().blit(x, by)


def cabbage():
    s = Layer()
    for (dx, dy) in ((-7, 2), (7, 2), (0, 4), (-4, -2), (4, -2)):
        s.ball(dx, dy, 6, 4.5, CABBAGE, amb=0.05)
    s.ball(0, -1, 6, 5.5, CABBAGE, lift=0.18)
    s.line(0, -1, 0, 3, CABBAGE[2]); s.line(-3, 2, -6, 4, CABBAGE[2]); s.line(3, 2, 6, 4, CABBAGE[2])
    return s.outline(), 6


def pumpkin():
    s = Layer()
    s.line(7, 1, 13, -2, LEAF[3], 2); s.ball(13, -1, 4, 3, LEAF, lift=0.1)
    s.ball(0, 0, 10, 7, PUMPKIN)
    for rx in (-5, 0, 5):
        for y in range(-6, 7):
            if (rx, y) in s and abs(y) < 6:
                s[(rx, y)] = PUMPKIN[1] if rx != 0 else PUMPKIN[2]
    s.rect(-1, -9, 2, 3, WOOD[2]); s[(0, -10)] = WOOD[3]
    return s.outline(), 7


def tomato():
    s = Layer()
    s.cyl(-1, -28, 2, 30, WOOD)
    for (dx, dy, r) in ((-4, -22, 5), (4, -16, 5), (-4, -10, 5), (3, -5, 4), (0, -25, 4)):
        s.ball(dx, dy, r, r - 1, LEAF, lift=0.08)
    for (dx, dy) in ((-6, -18), (5, -12), (-3, -6), (6, -21), (1, -2)):
        s.ball(dx, dy, 3, 3, RED, lift=0.05)
        s[(dx - 1, dy - 1)] = RED[4]
    return s.outline(), 2


def corn():
    s = Layer()
    s.cyl(-1, -40, 3, 42, LEAF, lift=0.1)
    for (y, d) in ((-10, -1), (-18, 1), (-26, -1), (-33, 1)):
        s.line(0, y, 8 * d, y - 6, LEAF[4], 2); s.line(8 * d, y - 6, 11 * d, y - 4, LEAF[3], 1)
    s.ball(3, -20, 3, 6, CORN); s.line(1, -14, 4, -26, LEAF[3])
    s.line(0, -40, -3, -46, STRAW[4]); s.line(0, -40, 3, -45, STRAW[3]); s.line(0, -41, 0, -47, STRAW[4])
    return s.outline(), 2


CROPS = [corn, tomato, cabbage, pumpkin]
for row, by in enumerate(BEDS):
    for x in range(FX + 16, FX + FW - 8, 32):
        if (row == 2 and 452 < x < 520) or rnd.random() > 0.93:
            continue  # gap = where the thief already took a cabbage
        sprite, base = CROPS[row]()
        shadow(x + 1, by + 19, 9, 3)
        sprite.blit(x, by + 18 - base)

# fence under the field
FY = 236
for x in range(FX - 8, W, 2):
    put(x, FY, WOOD[4]); put(x, FY + 1, WOOD[3]); put(x, FY + 2, WOOD[1])
    put(x, FY + 8, WOOD[4]); put(x, FY + 9, WOOD[3]); put(x, FY + 10, WOOD[1])
for x in range(FX - 8, W, 2):
    put(x + 1, FY, WOOD[4]); put(x + 1, FY + 1, WOOD[3]); put(x + 1, FY + 2, WOOD[1])
    put(x + 1, FY + 8, WOOD[4]); put(x + 1, FY + 9, WOOD[3]); put(x + 1, FY + 10, WOOD[1])
for x in range(FX - 8, W, 32):
    p = Layer(); p.cyl(0, 0, 5, 18, WOOD); p.rect(0, 0, 5, 1, WOOD[5]); p.outline().blit(x, FY - 4)

# --- house (top-left) ------------------------------------------------------------------
HX, HY, HW = 22, 70, 156
shadow(HX + HW // 2 + 6, HY + 124, HW // 2 + 4, 7)
house = Layer()
for y in range(52, 122):                                   # log walls
    for x in range(0, HW):
        k = (y - 52) % 7
        house[(x, y)] = WOOD[4] if k == 0 else WOOD[1] if k == 6 else WOOD[3] if k < 3 else WOOD[2]
for x in (0, HW - 6):                                       # corner posts
    house.cyl(x, 50, 6, 72, WOOD, lift=0.05)
for i in range(52):                                          # roof (shingles, light top)
    inset = max(0, 14 - i // 2)
    row = i // 6
    for x in range(-10 + inset, HW + 10 - inset):
        t = 0.85 - i / 70
        sh = ROOF[3] if t > 0.6 else ROOF[2]
        if i % 6 == 5:
            sh = ROOF[1]
        elif (x + row * 5) % 10 == 0:
            sh = ROOF[1]
        elif i % 6 == 0:
            sh = ROOF[4]
        house[(x, i)] = sh
for x in range(-10, HW + 10):
    house[(x, 52)] = ROOF[0]; house[(x, 53)] = WOOD[0]
house.cyl(108, -12, 16, 22, STONE)                           # chimney
for y in range(-12, 10, 5):
    for x in range(108, 124):
        if (x + (y // 5) * 4) % 8 == 0 or y % 5 == 0:
            house[(x, y)] = STONE[1]
house.rect(106, -14, 20, 3, STONE[3])
house.rect(64, 82, 28, 40, WOOD[0])                          # door
house.cyl(66, 84, 24, 38, WOOD, lift=-0.05)
for x in (72, 78, 84):
    house.rect(x, 84, 1, 38, WOOD[1])
house.rect(85, 102, 2, 2, CORN[3])
for wx in (14, 112):                                         # glowing windows
    house.rect(wx, 66, 30, 26, WOOD[0])
    for y in range(68, 90):
        for x in range(wx + 2, wx + 28):
            house[(x, y)] = pick(GLOW, 0.9 - (y - 68) / 40, x, y)
    house.rect(wx + 14, 68, 2, 22, WOOD[1]); house.rect(wx + 2, 78, 26, 2, WOOD[1])
    house.rect(wx - 2, 92, 34, 4, WOOD[4]); house.rect(wx - 2, 95, 34, 2, WOOD[1])
    for k in range(0, 30, 5):                                # flower box
        house.ball(wx + 2 + k, 90, 2.5, 2.5, RED if k % 10 else CORN, lift=0.2)
house.cyl(96, 72, 6, 9, METAL); house.rect(97, 75, 4, 4, GLOW[3])  # porch lamp
house.outline().blit(HX, HY + 14)
steps = Layer(); steps.cyl(0, 0, 36, 5, STONE); steps.cyl(4, 5, 28, 5, STONE, lift=-0.05)
steps.outline().blit(HX + 60, HY + 136)


# --- trees -------------------------------------------------------------------------------
def tree(cx, base, size=1.0):
    t = Layer()
    t.cyl(-4, -26, 9, 26, WOOD)
    t.rect(-6, -2, 13, 2, WOOD[2])
    r = 15 * size
    for (dx, dy, k) in ((-r * 0.8, -r * 2.1, 0.75), (r * 0.8, -r * 2.1, 0.75), (0, -r * 2.6, 0.85),
                        (-r * 0.5, -r * 3.1, 0.7), (r * 0.45, -r * 3.2, 0.65), (0, -r * 1.9, 0.8)):
        t.ball(dx, dy, r * k * 1.15, r * k, LEAF, amb=0.08)
    for _ in range(int(10 * size)):
        x, y = rnd.uniform(-r, r), rnd.uniform(-r * 3.5, -r * 1.7)
        if (round(x), round(y)) in t:
            t[(round(x), round(y))] = LEAF[5]
    shadow(cx + 4, base, r * 1.3, 5)
    t.outline().blit(cx, base)


for (x, y, s) in [(8, 120, 1.1), (196, 82, 0.8), (612, 92, 1.15), (560, 70, 0.75), (252, 352, 0.9),
                  (626, 360, 1.0), (16, 262, 0.75)]:
    tree(x, y, s)

# --- shipping bin + chickens --------------------------------------------------------------
shadow(348, 316, 26, 5)
binl = Layer(); binl.rect(0, 0, 44, 22, WOOD[1])
for x in range(0, 44, 7):
    binl.cyl(x + 1, 1, 6, 20, WOOD, lift=0.05)
binl.rect(0, 0, 44, 3, WOOD[5]); binl.rect(0, 21, 44, 2, WOOD[0])
for (dx, dy, rmp) in ((8, -3, PUMPKIN), (18, -4, CABBAGE), (28, -3, RED), (36, -3, CORN)):
    binl.ball(dx, dy, 5, 4, rmp, lift=0.08)
binl.outline().blit(326, 294)


def chicken(x, y, flip=False):
    c = Layer()
    c.ball(0, 0, 7, 5, FEATHER, lift=0.05); c.ball(-6, -6, 4, 4, FEATHER, lift=0.15)
    c.ball(5, -3, 3, 3, FEATHER, amb=0.0)                    # tail
    c.rect(-7, -11, 3, 2, RED[3]); c[(-6, -12)] = RED[2]; c.rect(-11, -6, 2, 2, CORN[3])
    c[(-8, -7)] = INK; c.rect(-8, -4, 1, 2, RED[2])
    c.rect(-2, 5, 1, 3, CORN[2]); c.rect(2, 5, 1, 3, CORN[2])
    c.outline()
    if flip:
        c = Layer({(-k[0], k[1]): v for k, v in c.items()})
    shadow(x, y + 7, 8, 2)
    c.blit(x, y)


for (x, y, f) in [(236, 314, False), (268, 330, True), (210, 338, False), (296, 352, True)]:
    chicken(x, y, f)

# --- characters (32x64 in a 64x64 canvas) ----------------------------------------------------
def farmer():
    s = Layer()
    s.cyl(9, 54, 6, 8, WOOD, lift=-0.1); s.cyl(17, 54, 6, 8, WOOD, lift=-0.1)     # boots
    s.cyl(9, 42, 6, 13, DENIM); s.cyl(17, 42, 6, 13, DENIM)                     # legs
    s.cyl(5, 28, 22, 6, RED)                                                    # shoulders
    s.cyl(2, 29, 6, 15, RED); s.cyl(24, 29, 6, 13, RED)                         # arms
    for y in range(29, 44, 4):                                                  # plaid
        for x in list(range(2, 8)) + list(range(24, 30)):
            if (x, y) in s:
                s[(x, y)] = RED[1]
    s.cyl(8, 30, 16, 16, DENIM, lift=0.05)                                      # overalls
    s.rect(11, 30, 10, 7, DENIM[3]); s.rect(11, 36, 10, 1, DENIM[1])
    s[(10, 31)] = CORN[3]; s[(21, 31)] = CORN[3]
    s.ball(5, 45, 3, 3, SKIN); s.ball(27, 43, 3, 3, SKIN)                        # hands
    s.cyl(13, 24, 6, 5, SKIN)                                                   # neck
    s.ball(16, 18, 9, 8.5, SKIN, lift=0.05)                                     # head
    s.rect(8, 12, 4, 6, WOOD[2]); s.rect(21, 12, 4, 6, WOOD[2])                 # hair
    s.rect(12, 18, 2, 3, INK); s.rect(19, 18, 2, 3, INK); s[(12, 18)] = FEATHER[4]; s[(19, 18)] = FEATHER[4]
    s.rect(10, 22, 2, 1, RED[4]); s.rect(21, 22, 2, 1, RED[4]); s.rect(15, 23, 3, 1, SKIN[1])
    s.ball(16, 12, 15, 4, STRAW, lift=0.1)                                      # hat brim
    s.ball(16, 7, 9, 6, STRAW, lift=0.05)                                       # crown
    s.rect(8, 9, 17, 2, RED[2])
    s.line(22, 30, 34, 30, STRAW[1], 2)                                         # basket handle
    s.line(22, 30, 21, 38, STRAW[1], 2); s.line(34, 30, 35, 38, STRAW[1], 2)
    for (dx, rmp) in ((24, RED), (28, RED), (32, RED), (26, CABBAGE)):
        s.ball(dx, 37 if dx != 26 else 35, 3, 3, rmp, lift=0.15)
    s.cyl(19, 38, 18, 9, STRAW)
    for y in (40, 43):
        s.rect(19, y, 18, 1, STRAW[1])
    return s.outline()


def thief():
    s = Layer()
    s.cyl(6, 50, 6, 10, CLOAK); s.cyl(16, 46, 6, 10, CLOAK)                      # bent legs
    s.rect(4, 59, 9, 3, CLOAK[1]); s.rect(15, 55, 9, 3, CLOAK[1])
    s.ball(26, 26, 11, 11, BURLAP, lift=0.05)                                   # loot sack
    s.rect(23, 14, 6, 3, BURLAP[1])
    s.ball(22, 12, 5, 4, CABBAGE, lift=0.2); s.ball(30, 12, 3, 3, RED, lift=0.2)
    s.line(27, 14, 31, 6, PUMPKIN[3], 2); s.line(31, 6, 33, 3, LEAF[4])
    s.ball(14, 38, 11, 13, CLOAK, lift=0.08)                                    # cloak
    s.rect(5, 40, 18, 2, WOOD[1]); s.rect(12, 40, 3, 2, CORN[3])                # belt
    s.line(16, 31, 26, 20, CLOAK[3], 2)                                         # strap
    s.ball(4, 42, 3, 3, CLOAK, lift=0.2)                                        # glove
    s.ball(13, 20, 10, 10, CLOAK, lift=0.12)                                    # hood
    s.ball(11, 22, 6, 5, CLOAK, amb=0.0, lift=-0.2)
    s.rect(6, 19, 11, 4, SKIN[1]); s.rect(7, 20, 3, 2, FEATHER[4]); s.rect(13, 20, 3, 2, FEATHER[4])
    s[(7, 21)] = INK; s[(13, 21)] = INK
    s.rect(6, 23, 11, 5, CLOAK[1])                                              # mask
    return s.outline()


def guard():
    s = Layer()
    s.cyl(9, 54, 6, 8, WOOD, lift=-0.1); s.cyl(17, 54, 6, 8, WOOD, lift=-0.1)
    s.cyl(9, 42, 6, 13, WOOD, lift=0.1); s.cyl(17, 42, 6, 13, WOOD, lift=0.1)
    s.line(25, 38, 31, 54, STONE[3], 2); s.rect(23, 37, 5, 2, WOOD[1])           # sword
    s.cyl(6, 28, 20, 20, OLIVE); s.rect(6, 41, 20, 2, WOOD[1]); s.rect(14, 41, 3, 2, CORN[3])
    s.cyl(2, 29, 6, 13, OLIVE); s.cyl(24, 22, 6, 12, OLIVE)                      # raised arm
    s.ball(27, 20, 3, 3, SKIN)
    s.cyl(13, 24, 6, 5, SKIN)
    s.ball(16, 18, 9, 8.5, SKIN)
    s.rect(12, 18, 2, 3, INK); s.rect(19, 18, 2, 3, INK); s.rect(14, 23, 4, 1, SKIN[1])
    s.ball(16, 11, 10, 6, OLIVE, lift=0.05); s.rect(6, 13, 20, 2, OLIVE[1])      # cap
    s.rect(24, 6, 7, 2, METAL[1]); s.rect(27, 4, 1, 2, METAL[1])                  # lantern
    s.rect(24, 8, 7, 10, METAL[1]); s.rect(25, 9, 5, 8, GLOW[3]); s.rect(26, 10, 3, 5, GLOW[4])
    return s.outline()


shadow(316, 292, 14, 4); farmer().blit(300, 230)
THIEF_AT = (470, 158)
shadow(THIEF_AT[0] + 14, THIEF_AT[1] + 61, 14, 4); thief_l = thief(); thief_l.blit(*THIEF_AT)
GUARD_AT = (560, 212)
shadow(GUARD_AT[0] + 16, GUARD_AT[1] + 62, 14, 4); guard().blit(*GUARD_AT)
for (x, y) in [(458, 212), (446, 222), (434, 214), (422, 226)]:   # footprints in the soil
    put(x, y, SOIL[0]); put(x + 1, y, SOIL[0]); put(x, y + 1, SOIL[1])
post = Layer(); post.cyl(0, 0, 5, 60, WOOD); post.rect(-1, 0, 14, 3, WOOD[3])
post.rect(9, 3, 1, 4, METAL[1]); post.rect(6, 7, 8, 11, METAL[1]); post.rect(7, 8, 6, 9, GLOW[3])
post.outline().blit(610, 200)

# --- night side: diagonal split + lantern light ------------------------------------------------
def night(x, y):
    return x > 436 - y * 0.14


LIGHTS = [(GUARD_AT[0] + 27, GUARD_AT[1] + 12, 84, 0.62), (620, 212, 70, 0.6)]
for y in range(H):
    for x in range(W):
        if not night(x, y):
            continue
        r, g, b = px[y][x]
        r, g, b = r * 0.3 + 12, g * 0.37 + 18, b * 0.52 + 50
        for (lx, ly, rad, power) in LIGHTS:
            d = math.hypot(x - lx, (y - ly) * 1.15)
            if d < rad:
                k = power * (1 - d / rad) ** 1.5
                k += (BAYER[y % 4][x % 4] / 16 - 0.5) * 0.05  # hi-bit dithered falloff
                k = max(0.0, k)
                r, g, b = r + 200 * k, g + 140 * k, b + 50 * k
        px[y][x] = tuple(min(255, int(v) // 8 * 8) for v in (r, g, b))
for (x, y), c in thief_l.items():                                 # cool moonlight rim on the thief
    gx, gy = THIEF_AT[0] + x, THIEF_AT[1] + y
    if (x - 1, y) not in thief_l or (x, y - 1) not in thief_l:
        if c[0] > 40 and night(gx, gy):
            put(gx, gy, (120, 132, 196))
for y in range(H):                                                # dusk seam
    x = int(436 - y * 0.14)
    put(x, y, (255, 206, 128)); put(x + 1, y, (184, 118, 96))
for _ in range(26):                                               # fireflies
    x, y = rnd.randrange(440, W), rnd.randrange(80, H)
    if night(x, y):
        put(x, y, (255, 244, 150)); put(x + 1, y, (190, 170, 90))

# --- title sign (original pixel font) ------------------------------------------------------------
FONT = {
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "B": ["11110", "10001", "11110", "10001", "10001", "10001", "11110"],
    "C": ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
    "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    "E": ["11111", "10000", "11110", "10000", "10000", "10000", "11111"],
    "F": ["11111", "10000", "11110", "10000", "10000", "10000", "10000"],
    "G": ["01111", "10000", "10000", "10111", "10001", "10001", "01111"],
    "H": ["10001", "10001", "11111", "10001", "10001", "10001", "10001"],
    "I": ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
    "K": ["10001", "10010", "11100", "10010", "10001", "10001", "10001"],
    "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    "M": ["10001", "11011", "10101", "10001", "10001", "10001", "10001"],
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    "R": ["11110", "10001", "10001", "11110", "10010", "10001", "10001"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    "V": ["10001", "10001", "10001", "10001", "01010", "01010", "00100"],
    "W": ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
    "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
    " ": ["00000"] * 7,
}


def text_width(s, sc):
    return len(s) * 6 * sc - sc


def draw_text(s, x0, y0, sc, col, shadow_col=None, shade=None):
    for off, c in (((sc // 2, sc // 2), shadow_col), ((0, 0), col)):
        if c is None:
            continue
        x = x0
        for ch in s:
            for gy, row in enumerate(FONT[ch]):
                for gx, bit in enumerate(row):
                    if bit == "1":
                        for yy in range(sc):
                            cc = shade if (shade and off == (0, 0) and gy == 6 and yy >= sc // 2) else c
                            for xx in range(sc):
                                put(x + gx * sc + xx + off[0], y0 + gy * sc + yy + off[1], cc)
            x += 6 * sc


def plank_sign(x0, y0, w, h):
    rect_l = Layer()
    for y in range(h):
        for x in range(w):
            k = y % 12
            v = 4 if k == 0 else 1 if k == 11 else 3 if (x * 3 + y * 7) % 23 else 2
            rect_l[(x, y)] = WOOD[v]
    for (sx, sy) in ((5, 5), (w - 8, 5), (5, h - 8), (w - 8, h - 8)):
        rect_l.rect(sx, sy, 3, 3, STRAW[3]); rect_l[(sx, sy)] = STRAW[4]; rect_l[(sx + 2, sy + 2)] = STRAW[1]
    for y in range(h):
        for x in range(w):
            put(x0 + x + 4, y0 + y + 4, INK)
    rect_l.outline().blit(x0, y0)


title = "HARVEST SYNDICATE"
tw = text_width(title, 4)
bw, bh = tw + 44, 48
bx, by = (W - bw) // 2, 10
plank_sign(bx, by, bw, bh)
draw_text(title, (W - tw) // 2, by + 10, 4, hx("#fff3d6"), shadow_col=INK, shade=hx("#e0c28e"))

tag = "FARM BY DAY - SCHEME BY NIGHT"
tw2 = text_width(tag, 2)
for y in range(by + bh + 5, by + bh + 29):
    for x in range((W - tw2) // 2 - 10, (W + tw2) // 2 + 10):
        put(x, y, INK)
draw_text(tag, (W - tw2) // 2, by + bh + 10, 2, CORN[3])

note = "CONCEPT - NOT FINAL ART"
nw = text_width(note, 2)
for y in range(H - 24, H - 3):
    for x in range(W - nw - 16, W - 3):
        put(x, y, (20, 18, 32))
draw_text(note, W - nw - 9, H - 20, 2, (176, 184, 212))


# --- export ------------------------------------------------------------------------------------
def to_svg():
    """Pure vector SVG: one <path> per colour; same-colour pixel runs that repeat on the
    next row are merged into one rectangle. GitHub serves SVGs with CSP `default-src 'none'`,
    which blocks embedded data: images, so the cover must be drawn with shapes only."""
    rects, open_ = {}, {}
    for y in range(H + 1):
        row = {}
        if y < H:
            x = 0
            while x < W:
                c, x2 = px[y][x], x + 1
                while x2 < W and px[y][x2] == c:
                    x2 += 1
                row[(x, x2, c)] = True
                x = x2
        nxt = {}
        for key in row:
            nxt[key] = open_.pop(key, y)
        for (x, x2, c), y0 in open_.items():
            rects.setdefault(c, []).append(f"M{x} {y0}h{x2 - x}v{y - y0}h-{x2 - x}z")
        open_ = nxt
    bg = max(rects, key=lambda c: len(rects[c]))
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W * SCALE}" height="{H * SCALE}" '
           f'shape-rendering="crispEdges" role="img" aria-label="Harvest Syndicate concept cover (32px)">',
           f'<rect width="{W}" height="{H}" fill="#{bg[0]:02x}{bg[1]:02x}{bg[2]:02x}"/>']
    for c, segs in rects.items():
        if c != bg:
            out.append(f'<path fill="#{c[0]:02x}{c[1]:02x}{c[2]:02x}" d="{"".join(segs)}"/>')
    out.append("</svg>")
    return "\n".join(out) + "\n"


root = Path(__file__).resolve().parent.parent
svg_path = root / "docs" / "assets" / "cover-concept.svg"
svg_path.parent.mkdir(parents=True, exist_ok=True)
svg_path.write_text(to_svg())
print(f"wrote {svg_path} ({svg_path.stat().st_size // 1024} KB)")

if len(sys.argv) > 1:
    from PIL import Image  # optional PNG preview
    img = Image.new("RGB", (W, H))
    img.putdata([c for row in px for c in row])
    img.resize((W * SCALE, H * SCALE), Image.NEAREST).save(sys.argv[1])
    print(f"wrote {sys.argv[1]}")
