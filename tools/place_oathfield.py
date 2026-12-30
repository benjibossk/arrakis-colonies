"""Oath Field (dune:oath_field), a parade ground under the colossus of a seated Water-Keeper: our own design.
Run from the root: python -X utf8 tools/place_oathfield.py [output folder]
x across, +z towards the way in. y = 0 is the paving, y = -1 the bed under it (start_height -1).
Open space is written as air: a position left out of the template keeps the terrain."""
import sys, math, structlib
import numpy as np
from voxkit import *

M = 'minecraft:'; C = 'create:'
STONE = fam(C + 'cut_limestone'); POL = fam(C + 'polished_cut_limestone'); BR = fam(C + 'cut_limestone_bricks')
LINE = fam(C + 'cut_calcite'); DARK = fam(C + 'cut_deepslate'); SHADE = C + 'cut_deepslate'
HAND = M + 'smooth_sandstone'              # the hands: a tone warmer than the robe, so they part from it
BRONZE, RIM = M + 'brown_terracotta', M + 'waxed_exposed_cut_copper'   # the cup alone: dark bronze, a thin lighter edge
SALT = M + 'calcite'                     # the dry channel: what water leaves behind
GLOW = 'dune:glowglobe'; MAST = M + 'polished_blackstone_wall'; SAND = M + 'sand'
X1, Z0, Z1 = 46, -50, 45
OZ = 18                                  # centre of the oath circle
CZ = -37                                 # the colossus: u = z - CZ, from its back (-13) to its bowl
FZ, BZ, H = -4, -21, 9                   # the dais: front, back, height
ROWS = (-12, 3, 18, 33)                  # banner rows


def noise(x, y, z): return ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) % 101 / 101


def worn(x, y, z):                       # one stone, worn: patches that run downwards, as rain streaks would, never in courses
    n = noise(x // 2, (y + x * 3) // 9, z // 3)
    return BR if n < .1 else POL if n < .35 else STONE


def plaza(v):
    for x in range(-X1, X1 + 1):
        for z in range(Z0, Z1 + 1):
            v.set(x, -1, z, STONE[0])
            b = POL[0] if noise(x // 6, 0, z // 6) < .25 else STONE[0]
            if (abs(x) - 9) % 17 == 0 or (z - 5) % 17 == 0: b = LINE[0]     # wide empty squares, thin pale lines
            if abs(math.hypot(x, z - OZ) - 8) < .55: b = LINE[0]
            if abs(x) <= 4 and z >= -3: b = DARK[0]
            v.set(x, 0, z, b)
    for z in range(5, Z1, 8):
        for s in (-4, 4): v.set(s, 0, z, GLOW)
    for x in range(-9, 10):              # flat basin at the foot of the stair
        for z in range(-3, 6):
            v.set(x, 0, z, DARK[0] if abs(x) == 9 or z in (-3, 5) else STONE[0])


def dry(v):
    """The channel down the aisle and the basin at its head, empty: the bed under the paving shows, white with salt."""
    cells = [(0, z) for z in range(5, Z1)] + [(x, z) for x in range(-8, 9) for z in range(-2, 5)]
    for x, z in cells:
        v.set(x, 0, z, AIR)
        v.set(x, -1, z, SALT if noise(x, 3, z) < .75 else STONE[0])


def dais(v):
    def shape(X, Y, Z):                  # half octagon with leaning, ledged faces
        inset = (Y - 1) * .8
        cx = np.abs(X - .5)
        return np.maximum.reduce([cx - (19 - inset), Z - (FZ + 1 - inset), (cx + (Z - FZ)) - (19 - 1.0 - inset * 1.41), BZ - Z, 1 - Y, Y - (H + 1)])
    v.sculpt(shape, (-20, 1, BZ, 20, H, FZ + 1), lambda x, y, z: BR if y % 3 == 0 else STONE)
    for i in range(H):                   # one steep stair cut into the front
        z = FZ - i
        for x in range(-4, 5):
            for yy in range(i + 2, H + 3): v.rm(x, yy, z)
            for zz in range(z + 1, FZ + 2):
                for yy in range(i + 1, H + 3): v.rm(x, yy, zz)
            for yy in range(1, i + 1): v.set(x, yy, z, STONE[0])
            v.set(x, i + 1, z, f'{LINE[1]}[facing=north,half=bottom]')
    for x in range(-20, 21):             # low parapet
        for z in range(BZ, FZ + 2):
            if v.get(x, H, z) is None or v.get(x, H + 1, z) is not None: continue
            if any(v.get(x + a, H, z + b) is None for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))) and not (abs(x) <= 5 and z > -14):
                v.set(x, H + 1, z, f'{POL[2]}[type=bottom]')
    for s in (-1, 1):
        for x, z in ((s * 9, -12), (s * 9, -19)): v.set(x, H + 1, z, POL[0]); v.set(x, H + 2, z, GLOW)


# ---------- the colossus: seated, hunched, knees forward, the bowl held in two hands ----------
def capsule(p, q, r0, r1):
    p, q = np.array(p, float), np.array(q, float); ab = q - p
    def f(X, Y, Z):
        ax, ay, az = X - .5 - p[0], Y - p[1], Z - .5 - CZ - p[2]
        h = np.clip((ax * ab[0] + ay * ab[1] + az * ab[2]) / ab.dot(ab), 0, 1)
        return np.sqrt((ax - h * ab[0]) ** 2 + (ay - h * ab[1]) ** 2 + (az - h * ab[2]) ** 2) - (r0 + (r1 - r0) * h)
    return f


def loft(table, p=2.6):
    """A draped mass from a table of (y, half width, back u, front u): the profile is what the table says."""
    ys, rx, back, front = (np.array(c, float) for c in zip(*table))
    def f(X, Y, Z):
        dx, u = np.abs(X - .5), Z - .5 - CZ
        w, b, fr = np.interp(Y, ys, rx), np.interp(Y, ys, back), np.interp(Y, ys, front)
        mid, rz = (b + fr) / 2, (fr - b) / 2
        d = ((dx / w) ** p + (np.abs(u - mid) / rz) ** p) ** (1 / p)
        return np.maximum.reduce([(d - 1) * np.minimum(w, rz), ys[0] - Y, Y - ys[-1]])
    return f


# the mantle: wide on the ground, narrow and sloping at the shoulders, a neck under the hood: (y, half width, back, front)
MANTLE = ((1, 20, -12, -5), (8, 18, -12, -6), (15, 15, -10, -4), (21, 12.5, -11, -3), (27, 13, -13, -2),
          (32, 13.5, -13, -1), (36, 12, -11, 0), (39, 9, -9, 1), (42, 5.5, -7, 1), (46, 4.5, -5, 1))
SEAT = ((1, 14, -13, 7), (6, 12, -13, 6), (12, 11, -13, 5), (15, 11, -12, 4))   # solid stone seat: no sky under the thighs


def cowl(X, Y, Z):                       # pointed hood, held up clear of the shoulders, leaning forward
    u = Z - .5 - CZ - (1.5 + np.clip(Y - 46, 0, None) * .2)
    t = np.clip((Y - 49) / 9, 0, 1)
    rx, rz = 8.6 - 7.8 * t ** 1.3, 8 - 5.8 * t
    d = np.sqrt(((X - .5) / rx) ** 2 + ((Y - 49) / np.where(Y > 49, 9, 8)) ** 2 + (u / rz) ** 2)
    return (d - 1) * np.minimum(rx, rz)


def legs():
    f = []
    for s in (-1, 1):
        hip, knee, ankle = (s * 8, 15, -6), (s * 11.5, 17, 12.5), (s * 11.5, 3, 9.5)
        f += [capsule(hip, knee, 5.5, 5.8), capsule(knee, ankle, 5.2, 3.6),
              capsule((s * 12, 2, 10), (s * 12.5, 1.5, 16), 3.4, 2.4)]        # the foot, under the hem
    return union(*f)


def skirt(X, Y, Z):                      # the cloth hung between the shins, set well back from them, flaring at the hem
    u = Z - .5 - CZ
    front = np.where(Y < 4, 9 - (Y - 1) * .8, 6.0)
    half = np.interp(Y, (1, 4, 16), (13, 10, 9))
    return np.maximum.reduce([np.abs(X - .5) - half, u - front, front - 3 - u, 1 - Y, Y - 15])


def arms():                              # elbows held in, forearms reaching forward to the cup
    f = []
    for s in (-1, 1):
        shoulder, elbow, wrist = (s * 10, 36, -4), (s * 14, 26, -1), (s * 9.5, 26.5, 11)
        f += [capsule(shoulder, elbow, 3.4, 3.2), capsule(elbow, wrist, 3.2, 2.3)]
    return union(*f)


def sleeves(X, Y, Z):                    # the wide cloth hung from each forearm to the lap: no sky between arm and thigh
    u = Z - .5 - CZ
    x = np.abs(np.abs(X - .5) - np.interp(u, (-1, 11), (13.5, 9.5)))
    low, high = np.interp(u, (-5, 9), (18, 23)), np.interp(u, (-5, -1, 9), (30, 26, 26))
    return np.maximum.reduce([x - 1.4, -5 - u, u - 9, low - Y, Y - high])


CUP_U = 15                               # the cup stands proud of the figure: low enough to leave the whole hood in view
CUP = ((19, 4.6), (20.4, 4.3), (20.8, 1.8), (22.6, 1.7), (23, 2.5), (23.7, 2.5), (24.1, 1.7), (25.1, 1.9), (25.8, 3.3), (27.6, 5.0), (29.8, 5.9), (32, 6.2))


def cup_r(y): return float(np.interp(y, *zip(*CUP)))


def cup(X, Y, Z):                        # foot, stem with its knot, bowl, lip
    ys, rs = zip(*CUP)
    r = np.hypot(X - .5, (Z - .5 - CZ - CUP_U) * 1.1)
    return np.maximum.reduce([r - np.interp(Y, ys, rs), 19 - Y, Y - 32])


def hands():
    """The palm and the thumb of each hand, beside the bowl; the thumb stands up past the lip."""
    f = []
    for s in (-1, 1):
        f.append(capsule((s * 9.5, 26.5, 11), (s * 8, 28, 15), 2.4, 2.1))
        f.append(capsule((s * 8.6, 29, 14), (s * 8.4, 34, 15.5), 1.4, 1.2))
        f.append(capsule((s * 8.4, 34, 15.5), (s * 6.6, 35.5, 17), 1.2, .9))
    return union(*f)


def fingers(v):
    """Three fingers a hand, one block thick with one block of bronze between them, closed round the flank of the bowl:
    they lie on the metal and stop well before its middle."""
    for y in (26, 28, 30):
        r = cup_r(y)
        for x in range(-9, 11):
            for z in range(CZ + CUP_U - 2, CZ + CUP_U + 9):
                d = math.hypot(x - .5, (z - .5 - CZ - CUP_U) * 1.1)
                if r < d <= r + 1.35 and abs(x - .5) >= max(2.5, r * .78): v.set(x, y, z, HAND)


def colossus(v):
    def stone(x, y, z): return worn(x, y, z)
    bounds = (-27, 1, Z0, 27, 57, CZ + 24)
    arm, hand = arms(), hands()
    # the robe stops two blocks short of the arms: a clear hollow sets each sleeve apart
    body = minus(union(loft(MANTLE), loft(SEAT, 6), legs(), skirt), lambda X, Y, Z: np.where(Y < 34, arm(X, Y, Z) - 2.0, 1.0))
    v.sculpt(body, bounds, stone, keep=True)
    folds(v)
    v.sculpt(sleeves, bounds, stone, keep=True)
    v.sculpt(arm, bounds, lambda x, y, z: POL, keep=True)   # a shade apart from the robe
    v.sculpt(cowl, (-12, 41, Z0, 12, 57, CZ + 17), stone, keep=True)
    for x in range(-6, 7):               # the hood opening: tall, pointed, deep and empty
        for y in range(43, 55):
            half = 5.0 * math.sin(math.pi * min(1, max(0, (y - 42) / 13.5)) ** .8)
            if abs(x) >= half: continue
            for z in range(CZ + 4, CZ + 18): v.rm(x, y, z)
            v.set(x, y, CZ + 3, SHADE)
    wear(v)
    v.sculpt(cup, (-8, 19, CZ + 8, 9, 32, CZ + 23), lambda x, y, z: RIM if y in (19, 32) else BRONZE, keep=True)
    for x in range(-7, 9):               # hollow, dark inside
        for z in range(CZ + 8, CZ + 23):
            if math.hypot(x - .5, (z - .5 - CZ - CUP_U) * 1.1) < 4.6:
                for y in (31, 32): v.rm(x, y, z)
                v.set(x, 30, z, DARK[0])
    v.sculpt(hand, (-12, 23, CZ + 8, 13, 37, CZ + 21), lambda x, y, z: HAND, keep=True)
    fingers(v)
    for x in (-2, 0, 3): v.set(x, 31, CZ + CUP_U, GLOW)
    sand(v)
    prune(v)


def prune(v):
    """Drop the crumbs that wear, folds and the hood opening can leave hanging."""
    solid = {p for p, st in v.b.items() if st != AIR}
    seen = {p for p in solid if p[1] <= 0}
    todo = list(seen)
    while todo:
        x, y, z = todo.pop()
        for a, b, c in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)):
            q = (x + a, y + b, z + c)
            if q in solid and q not in seen:
                seen.add(q); todo.append(q)
    for p in solid - seen: v.rm(*p)


def folds(v):
    """Deep vertical folds from the shoulders to the ground, two blocks wide and two or three deep, their beds in a duller
    stone: they part a little as they fall."""
    def groove(cells, depth):
        for c in cells[:depth]: v.rm(*c)
        if len(cells) > depth: v.set(*cells[depth], M + 'polished_andesite')        # its bed, in shadow
    for sx in (-1, 1):
        for y in range(2, 41):
            spread = (40 - y) // 11
            for x0, d, low in ((2, 3, 2), (7, 3, 2), (13, 2, 24)):               # front, chest to knees to hem
                for x in (sx * (x0 + spread), sx * (x0 + spread + 1)):
                    if y >= low: groove([(x, y, z) for z in range(CZ + 22, CZ - 8, -1) if v.get(x, y, z) is not None], d)
            for x0, d in ((3, 3), (10, 2)):                                      # back
                for x in (sx * (x0 + spread), sx * (x0 + spread + 1)):
                    groove([(x, y, z) for z in range(Z0, CZ) if v.get(x, y, z) is not None], d)
        for u0, d in ((-8, 2), (0, 2)):                                          # sides
            for y in range(2, 34):
                for z in (CZ + u0 + (18 - y) // 8, CZ + u0 + (18 - y) // 8 + 1):
                    groove([(sx * x, y, z) for x in range(27, 3, -1) if v.get(sx * x, y, z) is not None], d)


def wear(v):
    """Chipped edges: a share of the blocks that stick out on three sides or more is gone."""
    gone = []
    for (x, y, z), st in v.b.items():
        if z >= BZ or y < 3 or st == AIR: continue
        open_ = sum(v.get(x + a, y + b, z + c) in (None, AIR) for a, b, c in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)))
        if open_ >= 3 and noise(x, y * 7, z * 3) < .35: gone.append((x, y, z))
    for c in gone: v.rm(*c)


def sand(v):
    """Sand drifted against the foot of the colossus: up to five blocks, falling away one by one."""
    solid = {(x, z) for (x, y, z), s in v.b.items() if y == 2 and z < BZ and s != AIR}
    for x in range(-33, 34):
        for z in range(Z0, BZ):
            if (x, z) in solid: continue
            d = min((max(abs(x - a), abs(z - b)) + min(abs(x - a), abs(z - b)) / 2 for a, b in solid), default=99)
            h = int((3.2 if z < CZ + 8 else 2.2) + 2 * noise(x // 5, 1, z // 4) + noise(x, 2, z) - d * .8)
            for y in range(1, h + 1):
                if v.get(x, y, z) in (None, AIR): v.set(x, y, z, SAND)


EAGLE = ('X..X..X', 'XX.X.XX', 'XXXXXXX', '.XXXXX.', '..XXX..', '..XXX..', '.X.X.X.')
HAWK = ('..XXX..', '.X...X.', 'X..X..X', 'XXXXXXX', '.X.X.X.', '...X...', '..X.X..')


def banner(v, x, z, fremen):
    for a in (-1, 0, 1):
        for b in (-1, 0, 1): v.set(x + a, 1, z + b, BR[0] if a or b else POL[0])
    v.set(x, 2, z, POL[0])
    for y in range(3, 20): v.set(x, y, z, MAST)
    for a in range(-3, 4): v.set(x + a, 19, z + 1, M + 'dark_oak_log[axis=x]')
    cloth, mark, art = (M + 'brown_wool', M + 'yellow_terracotta', HAWK) if fremen else (M + 'green_concrete', M + 'white_terracotta', EAGLE)
    for y in range(6, 19):
        for a in range(-3, 4):
            if y == 6 and abs(a) < 2 or y == 7 and a == 0: continue    # swallow tail
            v.set(x + a, y, z + 1, cloth)
    for j, row in enumerate(art):
        for i, ch in enumerate(row):
            if ch == 'X': v.set(x - 3 + i, 16 - j, z + 1, mark)
    v.set(x + 1, 2, z + 1, GLOW); v.set(x - 1, 2, z + 1, GLOW)


def tiers(v):
    for s in (-1, 1):                    # low leaning tiers on two sides; the way in stays open
        for z in range(-20, Z1 + 1):
            for i in range(4):
                x = s * (43 + i)
                if i: v.fill(x, 1, z, x, i, z, STONE[0])
                v.set(x, i + 1, z, f'{POL[1]}[facing={"east" if s > 0 else "west"},half=bottom]')
            if z % 12 == 0: v.set(s * 46, 5, z, GLOW)


def lights(v):
    for s in (-1, 1):
        for x in (6, 12, 17): v.set(s * x, 1, -2 - max(0, x - 12), GLOW)          # along the foot of the dais
        for x in (6, 14, 21):                                                     # at the feet of the colossus
            zs = [z for z in range(CZ, BZ - 1) if v.get(s * x, 1, z) not in (None, AIR)]
            if zs and max(zs) + 1 < BZ: v.set(s * x, 1, max(zs) + 1, GLOW)
        v.set(s * 5, H + 1, -20, GLOW)


def people(v):
    v.mark(2, 1, 16, 'oath_field')                     # announces the place
    for s in (-1, 1):
        v.mark(s * 11, 1, 0, 'veteran', 'yaw:0')        # Fremen at the foot of the stair
        v.mark(s * 8, H + 1, -15, 'veteran', 'yaw:0')  # and two on the dais
        for z in (10, 27):                             # a file of soldiers under the banners, facing the aisle
            v.mark(s * 14, 1, z, 'atreides_patrol' if (s > 0) == (z == 10) else 'veteran', f'yaw:{90 if s > 0 else -90}')
    v.chest(0, H + 1, -20, 'south', 'sietch')


def open_air(v):
    """Everything empty above the paving is air: to y 22 over the whole ground, to the top round the colossus."""
    top = max(y for x, y, z in v.b) + 1
    for x in range(-X1, X1 + 1):
        for z in range(Z0, Z1 + 1):
            for y in range(1, (top if abs(x) <= 28 and z <= CZ + 26 else 22) + 1):
                v.b.setdefault((x, y, z), AIR)


def build():
    v = V()
    plaza(v); dais(v); colossus(v)
    for z in ROWS:
        for s in (-1, 1):
            banner(v, 26 * s, z, s > 0); banner(v, 37 * s, z + 7, s < 0)
    tiers(v); lights(v)
    for c in [c for c, s in v.b.items() if s == AIR]: del v.b[c]
    people(v); open_air(v); dry(v)
    return v


if __name__ == '__main__':
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
    build().save('oath_field')
