"""dune:imperial_hutment, the Emperor's camp on Arrakis: a wide low hutment of metal plates with four broken wings,
and the mirror sphere of tools/gen_flagship.py hanging above it, with open air between the two. No plinth, no ramp:
one goes up by the suspensor column (server_scripts/dune_emperor.js), from the lodestone at the centre of the hall to
the one on the lower deck, both on the axis of the template so that a turned structure keeps them one above the other.

Coordinates: x = 0 is the axis, south (+z) the entrance; y = 0 is the paving. Under it, DEEP layers of foundation.
Usage: python -X utf8 tools/place_emperor.py [outdir]"""
import math, os, sys
import numpy as np
import structlib
import gen_flagship as F
from voxkit import *

M = 'minecraft:'; C = 'create:'; D = 'createdeco:'
DEEP = 4                      # layers under the paving (gen_structures.py: SUNK = DEEP + 1)
DY = 31                       # the sphere of the flagship, lifted this high
LIFT = F.L + DY               # floor block of the lower deck, where the column lands
APEX = 22

# the metal of the hutment: three plates in turn, the pale one is the raised lip
LIP = (M + 'iron_block', M + 'smooth_stone_slab')
PLATE = (M + 'smooth_stone', M + 'smooth_stone_slab')
SHADE = (M + 'polished_andesite', M + 'polished_andesite_slab')
JOINT = (M + 'polished_deepslate', M + 'polished_deepslate_slab')
BANDS = (LIP, PLATE, SHADE, JOINT)
EDGE = (M + 'iron_block', M + 'smooth_stone_slab')
IRON = C + 'industrial_iron_block'; CASE = C + 'andesite_casing'
DEEPS = M + 'polished_deepslate'; TILES = M + 'deepslate_tiles'; BRICK = M + 'deepslate_bricks'
GOLD = M + 'gold_block'; BRASS = C + 'brass_block'
PALE = {C + 'polished_cut_dripstone': C + 'polished_cut_limestone'}      # its belly shows pale sand, not rock
SEAM = M + 'pearlescent_froglight[axis=y]'; LAMP = M + 'sea_lantern'
FOOT = M + 'smooth_sandstone'
PAD = M + 'lodestone'


def noise(x, y, z): return ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) % 101 / 101


def lerp(pts, x):
    if x <= pts[0][0]: return pts[0][1]
    for (a, va), (b, vb) in zip(pts, pts[1:]):
        if x <= b: return va + (vb - va) * (x - a) / (b - a)
    return pts[-1][1]


def roof(x, z):
    """(height, band index, arris) of the metal over (x, z); height 0 where there is none."""
    ax, az = abs(x), abs(z)
    r = max(ax, az)                                  # the middle: a concave pyramid drawn up to a narrow neck
    mid = lerp([(0, APEX), (4, APEX), (7, 18), (13, 13), (20, 9.5), (26, 6.5), (27, 5), (28, 0)], r) if r <= 28 else 0
    u, w = (ax + az) / 1.414, abs(ax - az) / 1.414   # the four wings, along the diagonals
    wing = 0
    if 18 <= u <= 64:
        half = lerp([(18, 12), (40, 10), (56, 7), (64, 4)], u)
        # the broken edge: every plate of a wing ends where it ends, some short, some long
        half -= (0, 1, 3, 0, 2)[(r // 3 * 7) % 5] * (w > 2)
        if w <= half:
            # heights and plate lines follow the square contours, as the body's: the plates stay straight
            wing = lerp([(13, 13), (20, 9.5), (28, 6), (37, 4), (45, 2)], r)
    if wing > mid: h, run, arris = wing, r, ax == az
    else: h, run, arris = mid, r, ax == az or (r == 4)
    if h <= 0: return 0, 0, False
    band = run % len(BANDS)
    arris = arris and band != 3
    if band == 0: h += .6                            # the lip of a plate stands proud of the next
    return max(1, h), band, arris


def hutment(v):
    cells = {(x, z): roof(x, z) for x in range(-46, 47) for z in range(-46, 47)}
    cells = {k: c for k, c in cells.items() if c[0] > 0}
    for (x, z), (h, band, arris) in cells.items():
        full = int(h); slab = h - full >= .5
        low = min(int(cells.get((x + a, z + b), (0,))[0]) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        st, sl = EDGE if arris else BANDS[band]
        for y in range(max(1, min(low + 1, full - 1)), full + 1):
            # under the lip, a dark joint: the plates read one by one
            v.set(x, y, z, st if y == full else (IRON if y % 3 else JOINT[0]))
        if slab: v.set(x, full + 1, z, sl + '[type=bottom]')
        v.set(x, 0, z, TILES)
    return cells


def apron(v):
    for x in range(-9, 10):
        for z in range(27, 40):
            v.set(x, 0, z, DEEPS if abs(x) < 3 else (TILES if (x % 4 == 0 or z % 4 == 0) else BRICK))
            for y in range(1, 7):
                if (x, y, z) not in v.b: v.set(x, y, z, AIR)
    for s in (-7, 7):
        for z in (30, 36):
            v.set(s, 1, z, TILES); v.set(s, 2, z, IRON); v.set(s, 3, z, IRON); v.set(s, 4, z, LAMP)


def ceiling(x, z):
    """Height of the air in the hall: a square inside a square, the highest over the Emperor's light."""
    r = max(abs(x), abs(z + 1))
    if abs(x) <= 4 and z <= -9: return 10             # the throne has its own shaft
    return 11 if r <= 5 else 9 if r <= 9 else 7


def wall(x, y, z, run):
    if run % 4 == 0: return IRON
    if y == 1: return TILES
    if y == 4 and run % 4 == 2: return LAMP
    if y == 6: return CASE
    return DEEPS


def hall(v):
    for x in range(-13, 14):
        for z in range(-16, 15):
            edge = abs(x) == 13 or z in (-16, 14)
            top = ceiling(x, z)
            for y in range(1, top + 1):
                run = z if abs(x) == 13 else x
                v.set(x, y, z, wall(x, y, z, run) if edge else AIR)
            # the square cross of light in the ceiling, over the one in the floor
            cross = not edge and (x == 0 or z == 0)
            st = LAMP if cross else (IRON if (abs(x) in (5, 9) or abs(z + 1) in (5, 9)) else TILES)
            v.set(x, top + 1, z, st)
            for y in range(top + 2, max(ceiling(x + 1, z), ceiling(x - 1, z), ceiling(x, z + 1), ceiling(x, z - 1)) + 2):
                v.set(x, y, z, CASE if y == top + 2 else IRON)
            if edge: continue
            floor = BRICK if (x % 4 == 0 or z % 4 == 0) else TILES
            if (x == 0 and z >= -9) or z == 0: floor = SEAM
            elif abs(x) == 1 and z >= -9 or abs(z) == 1: floor = IRON
            v.set(x, 0, z, floor)
    for x in (-13, 13):                              # tall ribs stand out of the side walls
        for z in (-12, -8, -4, 4, 8, 12):
            s = 1 if x < 0 else -1
            for y in range(1, 8): v.set(x + s, y, z, IRON if y < 7 else CASE)
    v.set(0, 0, 0, PAD)
    for a, b in ((1, 1), (1, -1), (-1, 1), (-1, -1)): v.set(a, 0, b, BRASS)


def corridor(v):
    for z in range(14, 30):
        for x in range(-3, 4):
            v.set(x, 0, z, SEAM if x == 0 else TILES)
            for y in range(1, 8):
                side = abs(x) == 3 or y == 7
                if not side: v.set(x, y, z, AIR)
                elif z < 29: v.set(x, y, z, IRON if (z % 3 == 0 or y == 7) else DEEPS)
        if z % 4 == 2:
            for s in (-3, 3): v.set(s, 4, z, LAMP)
    for x in range(-4, 5):                           # the frame of the door, outside
        for y in range(1, 9):
            if abs(x) == 4 or y == 8: v.set(x, y, 28, BRASS if abs(x) < 4 or y == 8 else EDGE[0])


def throne(v):
    for y, (hw, zf) in enumerate(((6, -9), (4, -11), (2, -12)), 1):     # three steps up to the seat
        for x in range(-hw, hw + 1):
            for z in range(-15, zf + 1):
                v.set(x, y, z, SEAM if x == 0 and z > -13 else (BRASS if z == zf and abs(x) == hw else TILES if z == zf else DEEPS))
    v.set(0, 4, -14, M + 'polished_blackstone_stairs[facing=north,half=bottom,shape=straight]')
    for x in (-1, 1):
        v.set(x, 4, -14, GOLD); v.set(x, 5, -14, M + 'lantern[hanging=false]')
    for y in range(1, 10):                                              # the tall back: dark, two gilt lines, two slits of light
        for x in range(-4, 5):
            st = TILES
            if abs(x) == 4: st = BRASS
            elif abs(x) == 2 and 4 <= y <= 8: st = LAMP
            elif x == 0 and y >= 4: st = GOLD
            elif y == 9 or (abs(x) == 1 and y == 7): st = GOLD
            if y >= 4 or abs(x) > 2: v.set(x, y, -15, st)
    for x in (-7, 7):
        for y in (1, 2, 3, 4): v.set(x, y, -15, IRON)
        v.banner(x, 5, -15, 'corrino', 0)
        v.set(x, 1, -14, GOLD); v.set(x, 2, -14, M + 'lantern[hanging=false]')
    for x in (-11, 11):
        v.chest(x, 1, -15, 'south', 'corrino')
    for x in (-9, 9): v.banner(x, 1, -15, 'corrino', 0)


def lights(v):
    for x in range(-12, 13, 4):
        for z in range(-14, 13, 4):
            y = ceiling(x, z) - 1
            if v.get(x, y, z) == AIR: v.set(x, y, z, M + 'light[level=12]')
    for z in range(16, 28, 4): v.set(0, 5, z, M + 'light[level=12]')


def foundations(v):
    for (x, z) in sorted({(x, z) for x, y, z in v.b if y == 0}):
        for y in range(-DEEP, 0): v.set(x, y, z, FOOT)


def ship():
    """The flagship without its plinth, its door and its ramp; its chests are the Emperor's."""
    s = V()
    F.hull(s); F.floors(s); F.lower_deck(s); F.stairs_up(s); F.throne_room(s); F.gallery(s); F.lights(s)
    for k, t in s.nbt.items():
        if t[0] != '#': s.nbt[k] = 'corrino'
    for k, st in s.b.items():
        base, br, rest = st.partition('[')
        for a, b in PALE.items():
            if base.startswith(a): s.b[k] = b + base[len(a):] + br + rest
    s.set(0, F.L, 0, PAD)
    for y in (F.L + 1, F.L + 2): s.set(0, y, 0, AIR)
    for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)): s.set(a, F.L, b, BRASS)
    return s


def build():
    v = V()
    hutment(v); apron(v); hall(v); corridor(v); throne(v); lights(v); foundations(v)
    s = ship()
    for (x, y, z), st in s.b.items():
        assert (x, y + DY, z) not in v.b, ('the sphere touches the hutment', x, y, z)
        v.b[(x, y + DY, z)] = st
    for (x, y, z), t in s.nbt.items(): v.nbt[(x, y + DY, z)] = t
    return v


if __name__ == '__main__':
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'server', 'kubejs', 'data', 'dune', 'structure')
    v = build()
    v.save('imperial_hutment')
    xs = [k[0] for k in v.b]; zs = [k[2] for k in v.b]
    print('x', min(xs), max(xs), 'z', min(zs), max(zs))
