"""dune:imperial_flagship, the ship of the Padishah Emperor at rest: a mirror sphere 41 blocks wide on an octagonal
plinth, a long ramp to the south, two decks inside and a gold throne room. A placed building, it does not fly.

A mirror shows what is around it: pale sky on top, a dark horizon that follows the line of the dunes, warm sand
underneath. The palette paints that reflection, and the sculpting of voxkit rounds the skin with stairs and slabs.

Coordinates: x = 0 is the axis, south (+z) the ramp; y = 0 is the lowest layer (it rests on the ground).
Walking surfaces: lower deck y = 8, throne room y = 15, emperor's gallery y = 26.
Usage: python -X utf8 tools/gen_flagship.py [outdir]"""
import math, sys
import numpy as np
import structlib
from voxkit import *

M = 'minecraft:'; C = 'create:'; D = 'createdeco:'
R, CY = 20.5, 22.0            # radius and centre height of the sphere
L, T, G = 7, 14, 25           # floor blocks of the lower deck, the throne room and the gallery

SKY = [M + 'smooth_quartz', C + 'polished_cut_calcite', M + 'polished_diorite', C + 'polished_cut_diorite', M + 'polished_andesite']
FAMS = {n: fam(n) for n in SKY}
FAMS.update({n: fam(n) for n in (M + 'polished_tuff', M + 'smooth_sandstone', C + 'polished_cut_limestone', C + 'polished_cut_dripstone')})
GOLD = M + 'gold_block'; BRASS = C + 'brass_block'; SHEET = D + 'brass_sheet_metal'; CUT = M + 'waxed_cut_copper'
DARK = M + 'polished_blackstone'; DARKB = M + 'polished_blackstone_bricks'; GILT = M + 'gilded_blackstone'
SAND = M + 'smooth_sandstone'; CSAND = M + 'cut_sandstone'
GLOW = M + 'ochre_froglight[axis=y]'; CHAIN = M + 'chain[axis=y]'
LANT = M + 'lantern[hanging=false]'; HANG = M + 'lantern[hanging=true]'
CANDLE = M + 'yellow_candle[candles=4,lit=true]'
RAIL = D + 'brass_bars[east=false,north=false,south=false,west=false]'


def noise(x, y, z):
    return (math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453) % 1


def mirror_paint(x, y, z):
    """The reflected desert, read from the direction of the block seen from the centre."""
    dx, dy, dz = x, y + .5 - CY, z
    el = math.degrees(math.asin(max(-1, min(1, dy / (math.hypot(dx, dy, dz) or 1)))))
    az = math.atan2(dx, dz)
    dune = 4.5 * math.sin(2 * az + .6) + 2.5 * math.sin(5 * az)          # the skyline, seen in the mirror
    h = el - dune + (noise(x, y, z) - .5) * 3
    # a soft glint of the sun, high on one side
    if (dx - 7) ** 2 + (dy - 13) ** 2 + (dz - 13) ** 2 < 17: return FAMS[SKY[0]]
    if h > 52: n = SKY[1]
    elif h > 33: n = SKY[2]
    elif h > 17: n = SKY[3]
    elif h > 6: n = SKY[2]                # the pale haze above the horizon
    elif h > 0: n = SKY[1]
    elif h > -8: n = M + 'polished_tuff'  # the far rock
    elif h > -27: n = M + 'smooth_sandstone'
    elif h > -45: n = C + 'polished_cut_limestone'
    else: n = C + 'polished_cut_dripstone'
    return FAMS[n]


def dist(x, y, z): return math.sqrt(x * x + (y + .5 - CY) ** 2 + z * z)
def oct_r(x, z): return max(abs(x), abs(z), (abs(x) + abs(z)) / 1.41)


def plinth(v):
    for y, r in enumerate((23.4, 20.4, 17.4, 13.4)):
        n = int(r) + 1
        for x in range(-n, n + 1):
            for z in range(-n, n + 1):
                d = oct_r(x, z)
                if d > r: continue
                v.set(x, y, z, GILT if d > r - 1 else (DARKB if d > r - 3 else DARK))
    for sx, sz in ((9, 21), (21, 9)):                       # eight lamp posts round the foot
        for a in (-1, 1):
            for b in (-1, 1):
                x, z = sx * a, sz * b
                v.set(x, 1, z, DARKB); v.set(x, 2, z, M + 'polished_blackstone_wall'); v.set(x, 3, z, GOLD); v.set(x, 4, z, LANT)


def hull(v):
    f = lambda X, Y, Z: np.sqrt((X - .5) ** 2 + (Y - CY) ** 2 + (Z - .5) ** 2) - R
    ring = lambda X, Y, Z: np.maximum(f(X, Y, Z), -f(X, Y, Z) - 1.6)
    n = int(R) + 1
    for x in range(-n, n + 1):                              # empty the inside first: the plinth stops at the skin
        for y in range(1, int(CY + R) + 1):
            for z in range(-n, n + 1):
                d = dist(x, y, z)
                if d < R - .5:
                    if y <= L: v.set(x, y, z, DARK)         # solid belly under the lower deck
                    else: v.set(x, y, z, AIR)
    v.sculpt(ring, (-n, 0, -n, n, int(CY + R) + 1, n), mirror_paint)
    for x in range(-n, n + 1):                              # the lining
        for y in range(L + 1, int(CY + R) + 1):
            for z in range(-n, n + 1):
                d = dist(x, y, z)
                if not (R - 2.7 < d <= R - 1.0) or v.get(x, y, z) not in (AIR, None): continue
                az = math.degrees(math.atan2(x, z)) % 30
                rib = min(az, 30 - az) * math.pi / 180 * math.hypot(x, z) < .75
                if y in (L + 6, T + 6, T + 15): v.set(x, y, z, BRASS)
                elif rib: v.set(x, y, z, SHEET)
                elif y == T + 5: v.set(x, y, z, GLOW if (x + z) % 3 == 0 else CUT)
                else: v.set(x, y, z, SAND if y < T + 6 else (CSAND if y < T + 15 else M + 'sandstone'))


def inside(x, y, z, m=2.7): return dist(x, y, z) <= R - m


def floor(v, y, block, zmin=-99, zmax=99):
    n = int(R)
    for x in range(-n, n + 1):
        for z in range(max(-n, zmin), min(n, zmax) + 1):
            if dist(x, y, z) <= R - 1.5: v.set(x, y, z, block(x, z))


def floors(v):
    floor(v, L, lambda x, z: GOLD if x == 0 else (DARKB if (x % 4 == 0 or z % 4 == 0) else DARK))
    floor(v, T, lambda x, z: GILT if abs(math.hypot(x, z) - 11) < .7 else (GOLD if abs(math.hypot(x, z) - 14) < .5 else DARK))
    floor(v, G, lambda x, z: DARKB if (x + z) % 2 else DARK, zmin=6)


def entrance(v):
    for x in range(-4, 5):
        for y in range(L + 1, L + 8):
            for z in range(9, 22):
                if dist(x, y, z) > R + 1: continue
                frame = abs(x) == 4 or y == L + 7
                if not frame: v.set(x, y, z, AIR)
                elif R - 3.2 < dist(x, y, z) <= R: v.set(x, y, z, GOLD if y == L + 7 or z % 3 == 0 else BRASS)
    for z in range(9, 17):
        for x in range(-3, 4): v.set(x, L, z, GOLD if abs(x) == 3 or x == 0 else DARK)
    near = [(x, y, z) for x in range(-5, 6) for y in range(L + 1, L + 9) for z in range(9, 22) if v.get(x, y, z) not in (None, AIR)]
    for k in near:
        if all(v.get(k[0] + a, k[1] + b, k[2] + c) in (None, AIR) for a, b, c in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))): v.set(*k, AIR)
    # the ramp: half a block up for each block towards the ship
    for i in range(16):
        z = 31 - i; y = i // 2
        for x in range(-4, 5):
            for yy in range(0, y):
                if dist(x, yy, z) > R - .5: v.set(x, yy, z, DARKB if abs(x) == 4 else DARK)
            if abs(x) == 4:
                v.set(x, y, z, BRASS)
                if dist(x, y + 1, z) > R - .5: v.set(x, y + 1, z, LANT if i % 4 == 1 else M + 'polished_blackstone_wall')
            elif i % 2: v.set(x, y, z, (C + 'polished_cut_calcite') if x == 0 else DARKB)
            else: v.set(x, y, z, (C + 'polished_cut_calcite_slab' if x == 0 else M + 'polished_blackstone_brick_slab') + '[type=bottom]')


def table(v, x, y, z):
    v.set(x, y, z, M + 'dark_oak_fence'); v.set(x, y + 1, z, M + 'yellow_carpet')


def seat(v, x, y, z, colour='yellow'): v.set(x, y, z, C + colour + '_seat')


def lower_deck(v):
    y = L + 1
    for sx in (-1, 1):                                      # walls of the side rooms, with a wide door
        for z in range(-11, 12):
            for yy in range(L + 1, T):
                if inside(6 * sx, yy, z):
                    door = z in (-6, -5, -4, 3, 4) and yy < L + 4
                    v.set(6 * sx, yy, z, AIR if door else (BRASS if yy == L + 4 else CSAND))
    for z in range(-10, 9, 4):                              # columns of the central hall
        for x in (-4, 4):
            v.fill(x, L + 1, z, x, T - 1, z, SHEET); v.set(x, L + 4, z, GLOW)
    # the heart of the ship, north end of the hall
    for x in range(-2, 3):
        for z in range(-12, -7):
            d = max(abs(x), abs(z + 10))
            if d == 2: v.set(x, L + 1, z, C + 'brass_casing'); v.set(x, T - 1, z, C + 'brass_casing')
            elif d == 1: v.set(x, L + 1, z, DARK)
    v.fill(0, L + 1, -10, 0, L + 1, -10, BRASS)
    for yy in range(L + 2, T - 1): v.set(0, yy, -10, C + 'rose_quartz_lamp[powering=true]' if yy % 2 else M + 'sea_lantern')
    for x in (-2, 2):
        for z in (-12, -8): v.fill(x, L + 2, z, x, T - 2, z, RAIL)
    # west: the guard room (bunks, lockers, a table)
    for z in (-9, -6, -1, 2):
        if inside(-10, y, z, 2.2):
            v.set(-10, y, z, M + 'yellow_bed[facing=west,part=foot]'); v.set(-11, y, z, M + 'yellow_bed[facing=west,part=head]')
    for z in (-7, 0):
        if inside(-10, y, z, 2.2): v.set(-10, y, z, M + 'barrel[facing=up,open=false]'); v.set(-10, y + 1, z, LANT)
    table(v, -8, y, 6); seat(v, -9, y, 6); seat(v, -8, y, 7)
    v.chest(-8, y, -9, 'south', 'sietch')
    # east: the stores
    for x, z, h in ((10, -8, 2), (10, -7, 1), (9, -8, 1), (11, -3, 2), (11, -2, 2), (10, -2, 1), (11, 2, 1), (9, 7, 2), (10, 6, 1)):
        for k in range(h):
            if inside(x, y + k, z, 2.2): v.set(x, y + k, z, M + 'barrel[facing=up,open=false]' if (x + z + k) % 2 else SHEET)
    v.chest(11, y, 0, 'west', 'sietch')
    for x in (-9, 9):
        for z in (-5, 4): v.set(x, T - 1, z, HANG)


def stairs_up(v):
    """Two flights from the lower deck to the throne room, climbing north."""
    st = M + 'polished_blackstone_stairs[facing=north,half=bottom,shape=straight]'
    for sx in (-1, 1):
        for n in range(7):
            z, y = 5 - n, L + 1 + n
            for x in (8 * sx, 9 * sx):
                v.fill(x, L, z, x, y - 1, z, DARK); v.set(x, y, z, st)
                for yy in range(y + 1, y + 5):
                    if yy <= T + 3: v.set(x, yy, z, AIR)
        for z in range(0, 7):                               # railing round the well
            for x in (7 * sx, 10 * sx): v.set(x, T + 1, z, RAIL)
        for x in (8 * sx, 9 * sx): v.set(x, T + 1, 6, RAIL)


def throne_room(v):
    y = T + 1
    for z in range(-7, 11):                                 # the runway
        for x in range(-2, 3): v.set(x, y, z, M + ('yellow_carpet' if abs(x) == 2 else 'black_carpet'))
    gs = lambda f: M + f'waxed_cut_copper_stairs[facing={f},half=bottom,shape=straight]'
    slab = M + 'waxed_cut_copper_slab[type=bottom]'
    # the dais: three steps of half a block, gold
    for k, (w, z0) in enumerate(((7, -8), (6, -9), (5, -11))):
        for x in range(-w, w + 1):
            for z in range(-15, z0 + 1):
                if not inside(x, y, z, 2.2): continue
                h = k // 2
                if k % 2 == 0: v.set(x, y + h, z, slab)
                else: v.set(x, y + h, z, CUT)
    for x in range(-7, 8):
        for z in range(-15, -7):
            if v.get(x, y + 1, z) not in (None, AIR): v.set(x, y, z, CUT)
    # the throne: a seat of gold under a tall back and a sun
    b = y + 2
    v.fill(-2, b - 1, -15, 2, b - 1, -12, GOLD)
    v.set(0, b, -13, gs('north'))
    for x in (-1, 1): v.set(x, b, -13, GOLD); v.set(x, b + 1, -13, CANDLE)
    v.fill(-1, b, -14, 1, b + 4, -14, GOLD); v.fill(0, b + 5, -14, 0, b + 6, -14, GOLD); v.set(0, b + 7, -14, GLOW)
    for x in (-2, 2): v.fill(x, b, -14, x, b + 2, -14, BRASS); v.set(x, b + 3, -14, LANT)
    for x in range(-7, 8):                                  # the sunburst on the north wall
        for yy in range(b - 1, b + 13):
            dx, dy = x, yy - (b + 6)
            r = math.hypot(dx, dy); a = math.degrees(math.atan2(dy, dx)) % 30
            if r < 2.6 or (r < 7.2 and min(a, 30 - a) * math.pi / 180 * r < .55):
                zz = -18
                while zz < -14 and not (v.get(x, yy, zz) == AIR and inside(x, yy, zz, 2.7)): zz += 1
                if v.get(x, yy, zz) == AIR: v.set(x, yy, zz, GOLD if r < 4 else BRASS)
    for x in (-5, 5): v.banner(x, y + 1, -12, 'corrino', 0)
    for sx in (-1, 1):
        for z in (-8, -2, 5):                               # gilded columns up to the vault
            x = 11 * sx
            top = y
            while inside(x, top + 1, z, 2.5): top += 1
            v.fill(x, y, z, x, top, z, SHEET)
            for yy in (y, y + 6, top): v.set(x, yy, z, GOLD)
            v.set(x - sx, y + 6, z, GLOW)
        for z in (-5, -3, -1, 2, 4):                        # benches of the court, facing the runway
            seat(v, 4 * sx, y, z, 'yellow');
        for z in (-5, -1, 4): table(v, 5 * sx, y, z)
        for z in (-7, 8): v.set(3 * sx, y, z, M + 'polished_blackstone_wall'); v.set(3 * sx, y + 1, z, GOLD); v.set(3 * sx, y + 2, z, LANT)


def gallery(v):
    """The Emperor's own floor, over the south half: a balcony on the throne, a bed room and a study."""
    y = G + 1
    st = M + 'polished_blackstone_stairs[facing=south,half=bottom,shape=straight]'
    for sx in (-1, 1):
        for n in range(11):
            z, yy = -5 + n, T + 1 + n
            for x in (13 * sx, 14 * sx):
                if n: v.fill(x, T + 1, z, x, yy - 1, z, CSAND)
                v.set(x, yy, z, st)
                for h in range(yy + 1, yy + 5): v.set(x, h, z, AIR)
            v.set(12 * sx, yy, z, CSAND); v.set(12 * sx, yy + 1, z, RAIL)
            if n: v.fill(12 * sx, T + 1, z, 12 * sx, yy - 1, z, CSAND)
            if inside(15 * sx, yy, z, 2.2):
                v.fill(15 * sx, T + 1, z, 15 * sx, yy, z, CSAND); v.set(15 * sx, yy + 1, z, RAIL)
    for x in range(-18, 19):                                # balcony rail
        if inside(x, y, 6, 2.7) and abs(x) not in (13, 14): v.set(x, y, 6, RAIL)
    for x in (-8, -3, 3, 8): v.fill(x, T + 1, 7, x, G - 1, 7, SHEET); v.set(x, G - 2, 7, GLOW)
    for sx in (-1, 1):                                      # walls of the two rooms
        for z in range(10, 19):
            for yy in range(y, y + 5):
                if inside(4 * sx, yy, z):
                    v.set(4 * sx, yy, z, AIR if z in (11, 12) and yy < y + 3 else (BRASS if yy == y + 4 else CSAND))
    for x in range(-2, 3):                                  # the Emperor's chair on the balcony
        for z in range(8, 11): v.set(x, y, z, M + 'yellow_carpet')
    v.set(0, y, 10, M + 'waxed_cut_copper_stairs[facing=south,half=bottom,shape=straight]')
    for x in (-1, 1): v.set(x, y, 10, GOLD); v.set(x, y + 1, 10, CANDLE)
    # west: the bed chamber
    for x in (-9, -8):
        v.set(x, y, 12, M + 'black_bed[facing=south,part=foot]'); v.set(x, y, 13, M + 'black_bed[facing=south,part=head]')
        v.set(x, y, 14, GOLD)
    v.set(-7, y, 14, LANT); v.set(-10, y, 14, LANT)
    v.chest(-11, y, 9, 'east', 'sietch')
    for x in range(-11, -5):
        for z in range(9, 12): v.put(x, y, z, M + 'yellow_carpet')
    # east: the study
    for x in range(7, 11):
        if inside(x, y + 2, 14, 2.5): v.fill(x, y, 14, x, y + 2, 14, M + 'bookshelf')
    table(v, 8, y, 11); table(v, 9, y, 11); seat(v, 8, y, 10, 'brown'); seat(v, 9, y, 12, 'brown'); v.set(10, y, 11, M + 'lectern[facing=west]')


def lights(v):
    top = int(CY + R - 3)
    for yy in range(top - 5, top + 1): v.set(0, yy, 0, CHAIN)
    c = top - 6                                             # the chandelier
    v.set(0, c, 0, GOLD)
    for k in range(1, 5):
        for dx, dz in ((k, 0), (-k, 0), (0, k), (0, -k)): v.set(dx, c, dz, BRASS)
    for dx, dz in ((4, 0), (-4, 0), (0, 4), (0, -4)):
        v.set(dx, c - 1, dz, CHAIN); v.set(dx, c - 2, dz, GLOW)
    for x in range(-2, 3):
        for z in range(-2, 3):
            if x or z: v.set(x, c, z, GLOW if abs(x) == 2 == abs(z) else BRASS)
    n = int(R)
    for x in range(-n, n + 1, 5):                           # unseen light, so that no corner stays dark
        for z in range(-n, n + 1, 5):
            for yy in (L + 5, T + 4, T + 10, T + 18, G + 5):
                if inside(x, yy, z, 3) and v.get(x, yy, z) == AIR: v.set(x, yy, z, M + 'light[level=12]')


def flagship(save=True):
    v = V(); plinth(v); hull(v); floors(v); entrance(v)
    lower_deck(v); stairs_up(v); throne_room(v); gallery(v); lights(v)
    if save: v.save('imperial_flagship')
    return v


if __name__ == '__main__':
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
    flagship()
