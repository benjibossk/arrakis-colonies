"""Wallach IX: the Mother School of the Bene Gesserit, on its terrace above the mud flats.
Usage: python -X utf8 tools/place_wallach.py [outdir] [wallach_school]
From Dune: Prophecy: a tapering tower ringed with ledges, a square tower cut by tall slits, long massive wings, and a sunken round cloister
with niches, thin columns, tiers, moss and a round pool. Same palette as the colony style of the House.
Axes: +z (south) is the entrance, y = 0 the ground, people stand at y = 1 in the cloister and at y = T + 1 on the terrace."""
import math, os, sys, zlib
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import structlib
from voxkit import V, AIR, box, inter, plane, fam

M = 'minecraft:'
STONE, BRICK, AND, TILE = fam(M + 'stone_bricks'), fam(M + 'deepslate_bricks'), fam(M + 'polished_andesite'), fam(M + 'deepslate_tiles')
TUFF, SMOOTH, MOSS, CHIS = fam(M + 'polished_tuff'), M + 'smooth_stone', M + 'moss_block', M + 'chiseled_stone_bricks'
POST, WATER, RED, PLANK, SHELF = M + 'stone_brick_wall', M + 'water[level=0]', M + 'red_carpet', M + 'dark_oak_planks', M + 'bookshelf'
GLASS, GLOW = M + 'white_stained_glass', M + 'ochre_froglight[axis=y]'
CALCITE, DIORITE = M + 'calcite', M + 'polished_diorite'
T, CX, CZ = 7, 0, 6            # height of the terrace, centre of the cloister
# the ground it paves (x1, x2, z1, z2), how deep its footing goes, how far its rock and its cutting run out
PAVED, DEEP, SPREAD, CUT = (-39, 39, -36, 37), 16, 7, 18


def st(b, facing, half='bottom'): return f'{b}[facing={facing},half={half}]'
def lamp(hang=True): return f'{M}lantern[hanging={"true" if hang else "false"}]'
def rough(x, y, z): return (x * 7 + y * 11 + z * 3 + (x * z) % 5) % 13
def masonry(x, y, z):
    if y in (1, 2): return BRICK
    if y < T: return TILE if rough(x, y, z) else BRICK
    return AND if y % 8 == 7 else STONE
def dark(x, y, z): return AND if y % 9 == 0 else TILE if y % 9 in (1, 8) else BRICK


def ribbed(x, y, z):
    """Pale stone in thin level courses: the school is dim outside and light within."""
    return (CALCITE, DIORITE, CALCITE, SMOOTH)[y % 4]


def dome(v, cx, cy, cz, R, k=1.0, cut=None, arches=()):
    """Grey dome in level rings; cut = a z beyond which it is sliced off, the slice opened by pointed arches at these x."""
    def f(X, Y, Z):
        d = np.sqrt((X - cx) ** 2 + ((Y - cy) * k) ** 2 + (Z - cz) ** 2) - R + .55 * (np.mod(np.floor(Y), 2) == 1)
        return np.maximum(d, Z - cut) if cut is not None else d
    n = math.ceil(R) + 1
    v.sculpt(f, (math.floor(cx) - n, cy, math.floor(cz) - n, math.floor(cx) + n, cy + math.ceil(R / k), math.floor(cz) + n), lambda x, y, z: STONE if y % 2 else AND)
    for ax, h in arches:
        for a in (-1, 0, 1):
            for y in range(cy, cy + h - abs(a)):
                for i in (1, 2, 3): v.set(ax + a, y, cut - i, AIR if i < 3 else GLOW if a == 0 and y == cy + 1 else TILE[0])


def spiral(v, cx, cz, y1, y2, r=2):
    """Square stair climbing around a pillar, steps two wide; y1 = feet at the bottom, y2 = feet at the top. The shaft must be empty."""
    ring = [(x, -r) for x in range(-r, r)] + [(r, z) for z in range(-r, r)] + [(x, r) for x in range(r, -r, -1)] + [(-r, z) for z in range(r, -r, -1)]
    for i in range(y2 - y1):
        x, z = ring[i % len(ring)]; dx, dz = ring[(i + 1) % len(ring)]; dx -= x; dz -= z
        f = 'east' if dx > 0 else 'west' if dx < 0 else 'south' if dz > 0 else 'north'
        corner = abs(x) == r and abs(z) == r
        v.set(cx + x, y1 + i, cz + z, STONE[0] if corner else st(STONE[1], f))
        if not corner:
            ix, iz = (0, 1 if z < 0 else -1) if abs(z) == r else (1 if x < 0 else -1, 0)
            v.set(cx + x + ix, y1 + i, cz + z + iz, st(STONE[1], f))
    v.fill(cx, y1, cz, cx, y2 - 1, cz, TILE[0])


def school():
    v = V()
    # the terrace: a battered block of dark stone, its floor, its parapet
    v.sculpt(inter(box(-37, 1, -34, 38, T, 31), plane(0, .2, 1, 31.2), plane(1, .2, 0, 38.2), plane(-1, .2, 0, 37.2), plane(0, .2, -1, 34.2)), (-38, 1, -35, 38, T - 1, 31), masonry)
    for x in range(-39, 40):
        for z in range(-36, 38): v.set(x, 0, z, SMOOTH if abs(x) < 3 and z > 20 else MOSS if rough(x, 0, z) < 3 else M + 'cobblestone' if rough(x, 0, z) < 6 else STONE[0])
    for x in range(-36, 37):
        for z in range(-33, 31): v.set(x, T, z, AND[0] if (x % 7 == 0 or z % 7 == 0) else SMOOTH)
    for x in range(-36, 37):
        if x % 2 == 0: v.set(x, T + 1, 30, STONE[0])
        else: v.set(x, T + 1, 30, POST)
    # the sunken cloister: niches around, two tiers, a pool
    R = 13
    for x in range(-R - 3, R + 4):
        for z in range(-R - 3, R + 4):
            q, X, Z = math.hypot(x, z), CX + x, CZ + z
            a = math.degrees(math.atan2(x, z)) % 360; k = (a + 7.5) % 15 - 7.5
            if q <= R + .4:
                v.fill(X, 1, Z, X, T + 1, Z, AIR); v.set(X, 0, Z, AND[0] if int(q) in (6, 11) else SMOOTH if (x + z) % 9 else MOSS)
                if q > R - 1.6: v.set(X, 1, Z, STONE[0] if q > R - .6 else STONE[2] + '[type=bottom]')
            elif q <= R + 1.4:
                v.fill(X, 1, Z, X, T - 1, Z, STONE[0]); v.set(X, T, Z, CHIS); v.set(X, T - 1, Z, AND[0])
                if abs(k) * math.pi / 180 * q < 1.1: v.fill(X, 2, Z, X, T - 2, Z, AIR)       # a niche
            elif q <= R + 2.4 and abs(k) * math.pi / 180 * q < 1.1: v.fill(X, 2, Z, X, T - 2, Z, TILE[0])
    for k in range(24):                                          # thin columns on the rim, and the ring they carry
        t = math.radians(k * 15 + 7.5); x, z = round(math.sin(t) * (R + 1)), round(math.cos(t) * (R + 1)); X, Z = CX + x, CZ + z
        v.set(X, T + 1, Z, CHIS); v.fill(X, T + 2, Z, X, T + 6, Z, POST)
        if k % 2 == 0:
            t = math.radians(k * 15); x, z = round(math.sin(t) * (R + .6)), round(math.cos(t) * (R + .6)); v.set(CX + x, 2, CZ + z, lamp(False)) if v.get(CX + x, 2, CZ + z) in (None, AIR) and v.get(CX + x, 1, CZ + z) not in (None, AIR) else None
    for x in range(-R - 3, R + 4):
        for z in range(-R - 3, R + 4):
            q = math.hypot(x, z)
            if R - .3 <= q <= R + 2.2: v.set(CX + x, T + 7, CZ + z, AND[0]); v.set(CX + x, T + 8, CZ + z, STONE[2] + '[type=bottom]')
    for x in range(-5, 6):                                       # the pool, raised so that its water stays in
        for z in range(-5, 6):
            q = math.hypot(x, z)
            if q <= 5.3: v.set(CX + x, 1, CZ + z, WATER if q <= 4.3 else MOSS if rough(x, 1, z) < 4 else SMOOTH)
    v.set(CX, 1, CZ, CHIS); v.fill(CX, 2, CZ, CX, 4, CZ, POST); v.set(CX, 5, CZ, lamp(False))
    # way in from the plain, under the terrace, between two pylons
    for x in range(-3, 4):
        for z in range(CZ + R - 1, 33):
            if abs(x) < 3: v.fill(x, 1, z, x, 5, z, AIR); v.set(x, 0, z, SMOOTH)
            elif z < 31 and z > CZ + R: v.fill(x, 1, z, x, 5, z, STONE[0])
    for x in range(-2, 3): v.fill(x, 6, 20, x, 6, 30, AND[0])
    for z in (23, 28): v.set(0, 5, z, lamp())
    for s in (1, -1):
        x1, x2 = (4, 9) if s > 0 else (-8, -3)
        v.sculpt(inter(box(x1, 1, 27, x2, 19, 35), plane(0, .16, 1, 35.16), plane(s, .06, 0, s * (x2 if s > 0 else x1) + .06)), (-9, 1, 26, 9, 19, 35), dark)
        for y in range(4, 16):
            f = next(z for z in range(36, 20, -1) if v.get(6 * s, y, z) not in (None, AIR)); v.set(6 * s, y, f, AIR); v.set(6 * s, y, f - 1, GLOW if y in (5, 14) else TILE[0])
    # from the cloister up to the terrace: two stairs cut in the north side
    for s in (1, -1):
        for i in range(T):
            z = CZ - 5 - i
            for x in (8 * s, 9 * s):
                v.set(x, 1 + i, z, st(STONE[1], 'north'))
                if i: v.fill(x, 1, z, x, i, z, STONE[0])
                v.fill(x, 2 + i, z, x, 6 + i, z, AIR)
            for x in (7 * s, 10 * s):
                if math.hypot(x, z - CZ) < R + 1.4: v.fill(x, 1, z, x, 1 + i, z, STONE[0])
        for x in (8 * s, 9 * s):
            for z in range(CZ - 5 - T - 2, CZ - 4 - T): v.set(x, T, z, SMOOTH); v.fill(x, T + 1, z, x, T + 4, z, AIR)
    F = T + 1
    # the great hall, along the north side
    def wing(x1, z1, x2, z2, h):
        v.sculpt(inter(box(x1, F, z1, x2 + 1, F + h, z2 + 1), plane(0, .06, 1, z2 + 1 + .06 * F), plane(0, .06, -1, -z1 + .06 * F), plane(1, .06, 0, x2 + 1 + .06 * F), plane(-1, .06, 0, -x1 + .06 * F)),
                 (x1 - 1, F, z1 - 1, x2 + 1, F + h, z2 + 1), masonry)
        v.fill(x1 + 3, F, z1 + 3, x2 - 3, F + h - 3, z2 - 3, AIR)
    H = 15
    wing(-15, -33, 15, -16, H); wing(-36, -14, -20, 26, 10); wing(20, -14, 36, 26, 10)
    # the roofs: a cluster of ribbed domes, the largest cut open by an arcade
    for x in range(-14, 15):
        for z in range(-31, -17): v.set(x, F + H, z, AND[0])
    for sx in (-9, 10): dome(v, sx, F + H, -23.5, 5.4)
    dome(v, .5, F + H, -23.5, 8.4, 1.05, cut=-19, arches=((-4, 4), (0, 6), (4, 4)))
    for x in range(-12, 13):
        for z in range(-30, -18): v.set(x, T, z, TILE[0] if (x + z) % 2 else AND[0])
    for s in (1, -1):
        for x in range(21, 36):
            for z in range(-12, 25): v.set(x * s, F + 10, z, AND[0])
        for z, R in ((-5.5, 6.6), (6.5, 7.8), (18.5, 6.6)): dome(v, 28.5 * s + (1 if s < 0 else 0), F + 10, z, R, 1.1)
        for x in range(23, 34):
            for z in range(-11, 24): v.set(x * s, T, z, SMOOTH if s < 0 else (DIORITE if (x + z) % 2 else AND[0]))
    # tall slits: hall to the south, wings to the cloister and outside
    def slit(x, z, y1, y2, dx, dz):
        """Cuts the wall from inside to outside, one pane deep in it."""
        for i in range(0, 4):
            for y in range(y1, y2 + 1): v.set(x + dx * i, y, z + dz * i, GLASS if i == 1 else AIR)
    for x in (-11, -8, -5, 5, 8, 11):
        for w in (0, 1 if x > 0 else -1): slit(x + w, -18, F + 3, F + 11, 0, 1); slit(x + w, -31, F + 4, F + 11, 0, -1)
    for z in range(-8, 24, 4):
        for s in (1, -1):
            for w in (0, 1): slit(22 * s, z + w, F + 2, F + 7, -s, 0); slit(34 * s, z + w, F + 2, F + 7, s, 0)
    for z in range(-10, 23, 4):                                  # buttresses between the slits
        for s in (1, -1): v.fill(19 * s, F, z, 19 * s, F + 6, z, STONE[0]); v.set(19 * s, F + 7, z, st(STONE[1], 'east' if s > 0 else 'west'))
    # doors: a recessed portal for the hall, one for each wing
    v.fill(-2, F, -18, 2, F + 6, -14, AIR)
    for i, (w, h) in enumerate(((2, 6), (3, 7), (4, 8))):
        z = -17 + i
        for x in range(-w - 1, w + 2):
            for y in range(F, F + h + 2):
                if abs(x) == w + 1 or y == F + h + 1: v.set(x, y, z, BRICK[0] if i % 2 else AND[0])
                elif z > -16: v.set(x, y, z, AIR)
    for s in (1, -1):
        for x in range(18, 24): v.fill(x * s, F, 5, x * s, F + 3, 7, AIR); v.set(x * s, T, 6, AND[0])
        for z in (4, 8): v.fill(19 * s, F, z, 19 * s, F + 4, z, BRICK[0])
        for z in (5, 6, 7): v.set(19 * s, F + 4, z, BRICK[0])
    # inside the hall: columns, tables, the seat of the Reverend Mother
    solid = lambda x, y, z: v.get(x, y, z) not in (None, AIR, GLASS)
    for y in range(F, F + 13):                                   # round corners, ribbed walls
        for x in range(-13, 14):
            for z in range(-31, -17):
                a, b = abs(x) - 8, max(-26 - z, z + 23)
                if abs(x) < 13 and -31 < z < -18:
                    if a > 0 and b > 0 and math.hypot(a, b) > 4.5: v.set(x, y, z, ribbed(x, y, z))
                elif solid(x, y, z) and not (abs(x) < 4 and z == -18): v.set(x, y, z, ribbed(x, y, z))
    for x in range(-12, 13):                                     # ceiling with three oval wells of light, each in a hanging shell
        for z in range(-30, -18):
            v.set(x, F + 13, z, SMOOTH)
            for c in (-8, 0, 8):
                q = math.hypot((x - c) / 2.6, (z + 24.5) / 4.1)
                if q <= 1: v.set(x, F + 13, z, M + 'white_stained_glass'); v.set(x, F + 14, z, M + 'sea_lantern' if (x + z) % 2 else M + 'quartz_block')
                elif q <= 1.42 and abs(x - c) < 4:
                    for y in range(F + 10, F + 13): v.set(x, y, z, ribbed(x, y, z))
    for x in range(-12, 13):                                     # rings in the floor round the table
        for z in range(-30, -18):
            q = math.hypot(x, z + 23)
            v.set(x, T, z, AND[0] if 4.5 < q <= 5.5 or 8.5 < q <= 9.5 else DIORITE if int(q) % 2 else SMOOTH)
    for z in (-27, -26, -20, -19, -18, -17): v.set(0, F, z, RED)
    for x in range(-3, 4):
        for z in (-30, -29): v.set(x, F, z, AND[0])
        v.set(x, F, -28, st(AND[1], 'north'))
    v.set(0, F + 1, -30, st(M + 'dark_oak_stairs', 'north')); v.set(0, F + 1, -29, RED)
    for x in (-2, 2): v.set(x, F + 1, -30, POST); v.set(x, F + 2, -30, lamp(False))
    for x in range(-2, 3):                                       # the tall white window behind the Reverend Mother
        for y in range(F + 3, F + 11 - abs(x) // 2): v.set(x, y, -31, GLASS); v.set(x, y, -32, M + 'sea_lantern')
    v.banner(-5, F, -30, 'bene_gesserit', 0); v.banner(5, F, -30, 'bene_gesserit', 0)
    for x in range(-2, 3):                                       # the round table: dark petals under a carved ring
        for z in range(-25, -20):
            a, b = x, z + 23
            if abs(a) == 2 and abs(b) == 2: continue
            f = ('west' if a > 0 else 'east') if abs(a) >= abs(b) else ('north' if b > 0 else 'south')
            v.set(x, F, z, M + 'chiseled_deepslate' if not (a or b) else M + 'polished_deepslate' if max(abs(a), abs(b)) == 1 else st(M + 'polished_deepslate_stairs', f, 'top'))
    v.set(0, F + 1, -23, lamp(False))
    for x, z in ((-1, -22), (1, -24)): v.set(x, F + 1, z, f'{M}candle[candles=3,lit=true]')
    for s in (1, -1):
        for z in (-25, -23, -21): v.set(5 * s, F, z, st(M + 'dark_oak_stairs', 'east' if s > 0 else 'west'))
        for z in (-28, -20): v.set(10 * s, F, z, CHIS); v.set(10 * s, F + 1, z, lamp(False))
    # the wings are tubes: a round rib between the slits, two heavier rings on both sides of the doors
    for s in (1, -1):
        for z in range(-10, 23, 4):
            R = 4.8 if z in (2, 10) else 5.5
            for a in range(-5, 6):
                for y in range(F, F + 8):
                    if math.hypot(a, max(0, y - F - 2)) > R and v.get(28 * s + a, y, z) == AIR: v.set(28 * s + a, y, z, CALCITE if R > 5 else DIORITE)
    # west wing: the dormitory of the acolytes; east wing: the library
    for i, z in enumerate(range(-10, 23, 3)):
        if z in (5, 8): continue
        for x, f in ((-33, 'west'), (-23, 'east')):
            if f == 'east' and 2 < z < 10: continue
            w = -1 if f == 'west' else 1
            v.set(x - w, F, z, f'{M}black_bed[facing={f},part=foot]'); v.set(x, F, z, f'{M}black_bed[facing={f},part=head]')
            v.set(x, F, z + 1, M + 'barrel[facing=up]') if i % 2 else v.set(x, F, z + 1, PLANK)
            if i % 2 == 0: v.set(x, F + 1, z + 1, f'{M}candle[candles=1,lit=true]')
    for z in range(-9, 23, 6): v.set(-28, F + 7, z, lamp()); v.set(28, F + 7, z, lamp())
    for z in range(-9, 22, 4):
        if 3 < z < 9: continue
        for x in (*range(25, 28), *range(30, 33)): v.fill(x, F, z, x, F + 3, z, SHELF)
        v.set(24, F, z, PLANK); v.set(33, F, z, PLANK)
        v.set(24, F + 1, z, lamp(False)); v.set(33, F + 1, z, lamp(False))
    v.fill(26, F, 5, 30, F, 7, M + 'dark_oak_slab[type=top]'); v.set(28, F + 1, 6, lamp(False)); v.set(27, F, 9, M + 'lectern[facing=south]')
    v.chest(33, F, 6, 'west', 'wallach'); v.chest(-33, F, 6, 'east', 'wallach')
    # the tapering tower, west of the hall: ledges closer and closer, a room on top
    ax, az = -26, -25; top = 58
    for y in range(F, top):
        t = (y - F) / (top - F); r = 7.6 - 3.6 * t ** .8; ledge = (y - F) % 8 in (6, 7)
        rr = r + (.9 if ledge else 0)
        for x in range(-9, 10):
            for z in range(-9, 10):
                q = math.hypot(x, z)
                if q <= rr: v.set(ax + x, y, az + z, AIR if q <= min(3.7, r - 1) and y < top - 1 else AND[0] if ledge else BRICK[0] if (y - F) % 8 in (0, 5) else TILE[0])
    for y in range(F + 2, top - 4, 8):
        for x, z in SIDE4:
            for i in range(3, 10):
                p = (ax + x * i, az + z * i)
                for j in (0, 1, 2):
                    if v.get(p[0], y + j, p[1]) not in (None, AIR): v.set(p[0], y + j, p[1], GLASS if i == 4 else AIR)
    last = top - 8
    spiral(v, ax, az, F, last)
    for x in range(-3, 4):                                       # floor of the upper room, open over the last steps
        for z in range(-3, 4):
            if math.hypot(x, z) <= 3.7: v.set(ax + x, last - 1, az + z, PLANK)
    ring = 16; ends = [(-2, -2), (-1, -2), (0, -2), (1, -2), (2, -2), (2, -1), (2, 0), (2, 1), (2, 2), (1, 2), (0, 2), (-1, 2), (-2, 2), (-2, 1), (-2, 0), (-2, -1)]
    n = last - F
    for i in range(n - 4, n):
        x, z = ends[i % ring]
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                c = (x + a, z + b)
                if max(abs(c[0]), abs(c[1])) in (1, 2) and c != (0, 0) and i < n - 1 and (a, b) == (0, 0): v.set(ax + c[0], last - 1, az + c[1], AIR)
    x, z = ends[(n - 1) % ring]; v.set(ax + x, last - 1, az + z, STONE[0] if abs(x) == 2 and abs(z) == 2 else v.get(ax + x, last - 1, az + z))
    v.set(ax, last, az, AIR)
    v.chest(ax - 3, last, az, 'east', 'wallach'); v.set(ax, top - 2, az, lamp())
    v.fill(ax + 3, F, az - 1, ax + 14, F + 2, az + 1, AIR)       # door to the hall
    for x in range(ax + 4, ax + 14):
        for z in (-1, 0, 1): v.set(x, T, az + z, AND[0])
        for z in (-2, 2): v.put(x, F, az + z, STONE[0]); v.put(x, F + 1, az + z, STONE[0]); v.put(x, F + 2, az + z, STONE[0])
        for z in range(-2, 3): v.put(x, F + 3, az + z, AND[0]) if v.get(x, F + 3, az + z) in (None, AIR) and not -12 <= x <= 12 else None
    # the square tower, east: slits over its whole height
    bx, bz = 26, -25; h = 40
    v.sculpt(inter(box(bx - 7, F, bz - 7, bx + 8, h, bz + 8), plane(1, .05, 0, bx + 8 + .05 * F), plane(-1, .05, 0, -bx + 7 + .05 * F), plane(0, .05, 1, bz + 8 + .05 * F), plane(0, .05, -1, -bz + 7 + .05 * F)),
             (bx - 8, F, bz - 8, bx + 8, h, bz + 8), masonry)
    v.fill(bx - 3, F, bz - 3, bx + 3, h - 4, bz + 3, AIR)
    for x in range(-5, 6):
        for z in range(-5, 6): v.set(bx + x, h, bz + z, AND[0]) if max(abs(x), abs(z)) == 5 or abs(x) < 4 and abs(z) < 4 else v.set(bx + x, h, bz + z, TILE[0])
    for d in (-2, 0, 2):
        for y in range(F + 6, h - 5):
            for i in range(4, 9):
                for p in ((bx + i, bz + d), (bx - i, bz + d), (bx + d, bz + i), (bx + d, bz - i)):
                    if v.get(p[0], y, p[1]) not in (None, AIR): v.set(p[0], y, p[1], AIR if i > 4 else GLOW if y % 7 == 3 else GLASS)
    v.fill(bx - 14, F, bz - 1, bx - 3, F + 2, bz + 1, AIR)
    for x in range(bx - 14, bx - 3):
        for z in (-1, 0, 1): v.set(x, T, bz + z, AND[0])
        for z in range(-2, 3):
            if x > 12:
                v.put(x, F + 3, bz + z, AND[0])
                if abs(z) == 2: [v.put(x, F + j, bz + z, STONE[0]) for j in (0, 1, 2)]
    # the room of the test of the box: one table, one box, two lamps, in the foot of the square tower
    v.fill(bx - 1, F, bz - 3, bx + 1, F, bz - 3, AND[0]); v.set(bx, F + 1, bz - 3, M + 'polished_blackstone')
    v.set(bx, F, bz - 1, st(M + 'dark_oak_stairs', 'south')); v.set(bx - 3, F, bz - 3, POST); v.set(bx - 3, F + 1, bz - 3, lamp(False)); v.set(bx + 3, F, bz - 3, POST); v.set(bx + 3, F + 1, bz - 3, lamp(False))
    v.chest(bx + 3, F, bz + 3, 'west', 'wallach')
    for x in range(-3, 4):
        for z in range(-3, 4): v.set(bx + x, F + 5, bz + z, AND[0])
    v.set(bx, F + 4, bz, lamp())
    # the terrace: low hedges of moss, two lonely trees bent by the wind are left to the plain
    for s in (1, -1):
        for x in range(14, 17):
            v.set(x * s, F, 27, MOSS); v.set(x * s, F, 28, MOSS)
        v.set(5 * s, F, -13, CHIS); v.set(5 * s, F + 1, -13, POST); v.set(5 * s, F + 2, -13, lamp(False))
    line_rooms(v)
    mossy_wall(v)
    footing(v)
    v.mark(0, F, -10, 'wallach_school')
    for p in ((-7, 1, CZ + 2, 'bg_sister'), (7, 1, CZ + 3, 'bg_sister'), (-12, F, -12, 'bg_sister'), (12, F, -12, 'bg_sister'), (-28, F, 4, 'bg_sister'), (28, F, 3, 'bg_sister'), (0, F + 1, -28, 'bg_mother')): v.mark(*p)
    return v


def noise(x, z, step, seed):
    """0..1, smooth over `step` blocks."""
    def at(i, j): return zlib.crc32(repr((seed, i, j)).encode()) / 0xffffffff
    i, j = x // step, z // step; u, w = (x % step) / step, (z % step) / step
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w


def bedrock(x, y, z):
    k = y + int(3 * noise(x, z, 9, 71))
    return M + ('andesite' if k % 7 in (2, 3) else 'tuff' if k % 11 == 6 else 'cobblestone' if rough(x, y, z) < 2 else 'stone')


def footing(v):
    """The site is not level (the worldgen only keeps it within 14 blocks): a ragged footing of rock under the rim, for
    the low side, and the hill cut back above the paving, in steps, for the high side. No terrain shaping by the worldgen."""
    x1, x2, z1, z2 = PAVED
    for x in range(x1 - SPREAD, x2 + SPREAD + 1):
        for z in range(z1 - SPREAD, z2 + SPREAD + 1):
            out = math.hypot(max(x1 - x, 0, x - x2), max(z1 - z, 0, z - z2))
            if not out:
                if min(x - x1, x2 - x, z - z1, z2 - z) < 2:            # a shell: what it closes in is never seen
                    for y in range(-DEEP, 0): v.set(x, y, z, bedrock(x, y, z))
            else:
                if out > 1.5 + (SPREAD - 1.5) * noise(x, z, 5, 73): continue
                top = -int(out * (1 + 1.6 * noise(x, z, 4, 79)) + 2 * noise(x, z, 3, 83))
                for y in range(-DEEP, max(-DEEP, min(-1, top)) + 1): v.set(x, y, z, bedrock(x, y, z))
            for y in range(1 + int(out * 2), CUT + 1):
                if v.get(x, y, z) is None: v.set(x, y, z, AIR)
    # before the door, a flight down to the low side. Nothing is cut below the paving: where the ground is higher than a
    # step, the step stays buried under it, and one walks out on the ground. A higher hill is cut one block a step.
    for n in range(1, DEEP + 1):
        for x in range(-2, 3):
            for y in range(-DEEP, 1 - n): v.set(x, y, z2 + n, bedrock(x, y, z2 + n))
            v.set(x, 1 - n, z2 + n, st(M + 'stone_brick_stairs', 'north'))
            for y in range(n, CUT + 1): v.set(x, y, z2 + n, AIR)


SIDE4 = ((1, 0), (-1, 0), (0, 1), (0, -1))
ROOMS = ((-12, T + 1, -30, 12, T + 13, -19), (-33, T + 1, -11, -23, T + 8, 23), (23, T + 1, -11, 33, T + 8, 23), (23, T + 1, -28, 29, 36, -22))


def line_rooms(v):
    """Every stone face that looks into a room is turned to pale stone."""
    dull = {t[0] for t in (STONE, BRICK, AND, TILE)}
    for x1, y1, z1, x2, y2, z2 in ROOMS:
        for x in range(x1 - 1, x2 + 2):
            for y in range(y1, y2 + 2):
                for z in range(z1 - 1, z2 + 2):
                    if v.get(x, y, z) not in dull: continue
                    if any(x1 <= x + a <= x2 and y1 <= y + b <= y2 and z1 <= z + c <= z2 and v.get(x + a, y + b, z + c) in (None, AIR)
                           for a, b, c in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))):
                        v.set(x, y, z, (CALCITE, DIORITE, CALCITE, SMOOTH)[y % 4])


def mossy_wall(v):
    """The south face of the terrace: a pale band cut with tapered niches, and moss climbing from the plain."""
    for x in range(-35, 36):
        if abs(x) < 10: continue
        for y in range(1, T):
            z = next((z for z in range(37, 20, -1) if v.get(x, y, z) not in (None, AIR)), None)
            if z is None: continue
            moss = y <= 1 + rough(x, 3, x) % 4
            if x % 3 == 0 and y in (3, 4, 5): v.set(x, y, z, AIR); v.set(x, y, z - 1, DIORITE)
            elif moss: v.set(x, y, z, MOSS if rough(x, y, z) < 4 else M + 'mossy_stone_bricks')
            elif y > 1: v.set(x, y, z, CALCITE if y == 5 else DIORITE if rough(x, y, z) < 9 else STONE[0])
    for k in range(360):                                          # and the foot of the cloister, where the damp stays
        t = math.radians(k)
        for y in (2, 3):
            x, z = round(math.sin(t) * 14), CZ + round(math.cos(t) * 14)
            if rough(x, y, z) < 5 and v.get(x, y, z) not in (None, AIR): v.set(x, y, z, M + 'mossy_stone_bricks')
MAKERS = {'wallach_school': school}
if __name__ == '__main__':
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
    for n in sys.argv[2:] or MAKERS: MAKERS[n]().save(n)
