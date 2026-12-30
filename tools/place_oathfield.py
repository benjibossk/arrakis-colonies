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
RIM = fam(C + 'cut_andesite')          # the bowl alone: the two hands show against it
GLOW = 'dune:glowglobe'; MAST = M + 'polished_blackstone_wall'; SAND = M + 'sand'
X1, Z0, Z1 = 46, -50, 45
OZ = 18                                  # centre of the oath circle
CZ = -37                                 # the colossus: u = z - CZ, from its back (-13) to its bowl
FZ, BZ, H = -4, -21, 9                   # the dais: front, back, height
ROWS = (-12, 3, 18, 33)                  # banner rows


def noise(x, y, z): return ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) % 101 / 101


def worn(x, y, z):                       # one stone, worn: courses and patches of its own cuts
    return BR if y % 6 == 0 else POL if noise(x // 3, y // 4, z // 3) < .3 else STONE


def plaza(v):
    for x in range(-X1, X1 + 1):
        for z in range(Z0, Z1 + 1):
            v.set(x, -1, z, STONE[0])
            b = POL[0] if noise(x // 6, 0, z // 6) < .25 else STONE[0]
            if (abs(x) - 9) % 17 == 0 or (z - 5) % 17 == 0: b = LINE[0]     # wide empty squares, thin pale lines
            if abs(math.hypot(x, z - OZ) - 8) < .55: b = LINE[0]
            if abs(x) <= 4 and z >= -3: b = DARK[0]
            if x == 0 and z >= 5 and z < Z1: b = M + 'water'
            v.set(x, 0, z, b)
    for z in range(5, Z1, 8):
        for s in (-4, 4): v.set(s, 0, z, GLOW)
    for x in range(-9, 10):              # flat basin at the foot of the stair
        for z in range(-3, 6):
            v.set(x, 0, z, DARK[0] if abs(x) == 9 or z in (-3, 5) else M + 'water')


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


# the mantle behind and the curved back: (y, half width, back, front)
MANTLE = ((1, 23, -12, -5), (8, 20, -12, -6), (15, 16, -10, -4), (21, 13, -11, -3), (27, 14, -13, -2),
          (33, 17, -13, 0), (38, 18, -10, 3), (42, 15, -7, 4), (46, 8, -4, 3))
SEAT = ((1, 20, -13, -4), (5, 20, -13, -5), (6, 17, -13, -5), (12, 17, -13, -5))   # the stone seat under the hips


def cowl(X, Y, Z):                       # pointed hood, leaning forward over the lap
    u = Z - .5 - CZ - (1.5 + np.clip(Y - 46, 0, None) * .15)
    rx = 10 - 9 * np.clip((Y - 47) / 10, 0, 1) ** 1.3
    rz = 8.5 - 6 * np.clip((Y - 47) / 10, 0, 1)
    d = np.sqrt(((X - .5) / rx) ** 2 + ((Y - 47) / np.where(Y > 47, 10, 8)) ** 2 + (u / rz) ** 2)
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


def arms():                              # elbows low and wide, forearms rising to the cup
    f = []
    for s in (-1, 1):
        shoulder, elbow, wrist = (s * 14, 38, -3), (s * 19, 24, 0), (s * 11.5, 30.5, 10)
        f += [capsule(shoulder, elbow, 4.4, 3.6), capsule(elbow, wrist, 3.4, 2.2),
              capsule((s * 19, 24, 0), (s * 17.5, 16, -2), 3.0, 1.2)]   # the hanging sleeve
    return union(*f)


def hands():
    f = []
    for s in (-1, 1):
        f.append(capsule((s * 11.5, 30.5, 10), (s * 8.8, 32, 13), 2.4, 2.6))                     # palm on the side of the cup
        for y, x, u in ((29, 2.5, 15.5), (32, 3, 17), (35, 4.5, 19.3)):                          # three fingers wrapping the front
            f.append(capsule((s * 10, y, 13), (s * 7.5, y, u - 1.5), 1.15, 1.1))
            f.append(capsule((s * 7.5, y, u - 1.5), (s * x, y, u), 1.1, .95))
        f.append(capsule((s * 10, 35, 9), (s * 7, 37.5, 13), 1.6, 1.1))                          # thumb over the rim
    return union(*f)


BOWL_Y, BOWL_U = 28, 11


def bowl(X, Y, Z):
    r = np.hypot(X - .5, (Z - .5 - CZ - BOWL_U) * 1.15)
    return np.maximum.reduce([r - np.interp(Y, (BOWL_Y, BOWL_Y + 1, BOWL_Y + 3, BOWL_Y + 8), (4.5, 3, 5.2, 8.6)), BOWL_Y - Y, Y - (BOWL_Y + 8)])


def colossus(v):
    def stone(x, y, z): return worn(x, y, z)
    bounds = (-27, 1, Z0, 27, 58, CZ + 22)
    arm, hand = arms(), hands()
    # the robe stops two blocks short of the arms: a clear hollow sets each sleeve apart
    body = minus(union(loft(MANTLE), loft(SEAT, 6), legs(), skirt), lambda X, Y, Z: np.where(Y < 35, arm(X, Y, Z) - 2.0, 1.0))
    v.sculpt(body, bounds, stone, keep=True)
    folds(v)
    v.sculpt(arm, bounds, lambda x, y, z: BR if y % 4 == 0 else POL, keep=True)   # a shade apart from the robe
    v.sculpt(cowl, (-14, 39, Z0, 14, 58, CZ + 16), stone, keep=True)
    for x in range(-7, 8):               # the hood opening: tall, pointed, deep and empty
        for y in range(40, 54):
            half = 5.6 * math.sin(math.pi * min(1, max(0, (y - 39) / 15.5)) ** .8)
            if abs(x) >= half: continue
            for z in range(CZ + 4, CZ + 17): v.rm(x, y, z)
            v.set(x, y, CZ + 3, SHADE)
    wear(v)
    v.sculpt(bowl, (-12, BOWL_Y, CZ + 2, 12, BOWL_Y + 7, CZ + 22), lambda x, y, z: POL if y == BOWL_Y + 7 else RIM, keep=True)
    for x in range(-9, 10):              # hollow, dark inside
        for z in range(CZ + 4, CZ + 20):
            if math.hypot(x, (z - CZ - BOWL_U) * 1.15) < 6.2:
                for y in (BOWL_Y + 6, BOWL_Y + 7, BOWL_Y + 8): v.rm(x, y, z)
                v.set(x, BOWL_Y + 5, z, DARK[0])
    v.sculpt(hand, (-15, 26, CZ + 6, 15, 40, CZ + 22), lambda x, y, z: POL, keep=True)
    for x in (-4, 0, 4): v.set(x, BOWL_Y + 6, CZ + int(BOWL_U), GLOW)
    sand(v)


def folds(v):
    """Folds cut into the cloth, one and two blocks deep, in the same stone: front, sides and back."""
    def cut(cells, depth):
        for c in cells[:depth]: v.rm(*c)
    for sx in (-1, 1):
        for y in range(1, 40):           # front: the lower robe and the chest
            for x0, d in ((2, 2), (6, 1), (17, 2), (22, 1)):
                x = sx * (x0 + (20 - y) // 9)
                if x0 in (6, 17) and 16 <= y <= 24: continue        # the knees stay round
                zs = [z for z in range(CZ + 22, CZ - 6, -1) if v.get(x, y, z) is not None]
                cut([(x, y, z) for z in zs], d)
        for u0, d in ((-8, 2), (-3, 1), (2, 2)):                      # sides
            for y in range(2, 38):
                z = CZ + u0 + (18 - y) // 7
                xs = [x for x in range(27, 3, -1) if v.get(sx * x, y, z) is not None]
                cut([(sx * x, y, z) for x in xs], d)
        for x0, d in ((4, 2), (10, 1), (15, 2)):                      # back
            for y in range(2, 40):
                x = sx * (x0 + (22 - y) // 10)
                zs = [z for z in range(Z0, CZ) if v.get(x, y, z) is not None]
                cut([(x, y, z) for z in zs], d)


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
    people(v); open_air(v)
    return v


if __name__ == '__main__':
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
    build().save('oath_field')
