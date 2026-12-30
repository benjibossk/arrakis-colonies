"""Caladan: dune:caladan_keep (Castle Caladan on its rock) and dune:caladan_hamlet (triangular timber huts).

Castle: three steep slate gables of different heights on one mossy outcrop. The great hall runs out over the cliff like a ship's bow and looks
at the sea through a half-round lattice window; the residence stands behind the parade ground, with the round door in its stepped rings;
the stair tower joins them. Path, tombs and carved stones on the moor below.
Hamlet: huts whose roof runs down to the ground, crates and masts on the ridges, round a well. The ground layer is only lanes and floors.
Coordinates: x = 0 is the middle, front = south (+z), y = 0 is the ground block, people stand at y = 1.
Usage: python -X utf8 tools/place_caladan.py [output directory] [name ...]"""
import math, re, sys, zlib, structlib
from voxkit import *
structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
M = 'minecraft:'
SB, MSB, TB = fam(M + 'stone_bricks'), fam(M + 'mossy_stone_bricks'), fam(M + 'tuff_bricks')
AND, PDS, DT = fam(M + 'polished_andesite'), fam(M + 'polished_deepslate'), fam(M + 'deepslate_tiles')
CDS, MCO, COB = fam(M + 'cobbled_deepslate'), fam(M + 'mossy_cobblestone'), fam(M + 'cobblestone')
SPR, OAK = fam(M + 'spruce_planks', M + 'spruce_stairs', M + 'spruce_slab'), fam(M + 'dark_oak_planks', M + 'dark_oak_stairs', M + 'dark_oak_slab')
RUST, GRA = fam(M + 'acacia_planks', M + 'acacia_stairs', M + 'acacia_slab'), fam(M + 'granite')
VERD = fam(M + 'waxed_weathered_cut_copper'); MUDB = fam(M + 'mud_bricks'); TUF = TB
PANE = 'create:ornate_iron_window_pane'
FULL = {PANE: 'create:ornate_iron_window'}
LEAF = '_leaves[distance=1,persistent=true,waterlogged=false]'


def rnd(*a): return zlib.crc32(repr(a).encode()) / 2 ** 32
def noise(x, z, s, k=0):
    """Smooth value noise, 0 to 1."""
    x, z = x / s, z / s; i, j = math.floor(x), math.floor(z); a, b = x - i, z - j; a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)
    q = lambda p, r: rnd(k, p, r)
    return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b
def stair(f, facing, half='bottom'): return f'{f[1]}[facing={facing},half={half}]'
def slab(f, t='bottom'): return f'{f[2]}[type={t}]'
def log(n='dark_oak', ax='y', s=True): return f'{M}{"stripped_" if s else ""}{n}_log[axis={ax}]'
def lamp(hang=False): return f'{M}lantern[hanging={"true" if hang else "false"}]'
def chain(ax='y'): return f'{M}chain[axis={ax}]'
def trap(facing, op='true', half='bottom', m='dark_oak'): return f'{M}{m}_trapdoor[facing={facing},half={half},open={op}]'
def hang(v, x, y, z):
    v.set(x, y, z, lamp(True))
    for h in range(y + 1, y + 24):
        if v.get(x, h, z) not in (None, AIR): return
        v.set(x, h, z, chain())
def door(v, x, y, z, facing, wood='dark_oak', hinge='left'):
    for i, h in enumerate(('lower', 'upper')): v.set(x, y + i, z, f'{M}{wood}_door[facing={facing},half={h},hinge={hinge},open=false,powered=false]')
def lay(v, x, y, z, st):
    if v.get(x, y, z) in (None, AIR) and sturdy(v.get(x, y - 1, z), 'up'): v.set(x, y, z, st)


# ================================================================= the castle
F = 9                    # top block of the plateau, people stand at F + 1
HX, RX, TX, TZ = -17, 12, -4, -8       # axis of the hall, axis of the residence, centre of the tower
def pathx(z): return RX + 5 * math.sin((z - 15) / 18 * math.pi * 1.35) if z > 15 else RX


def ground(x, z):
    """Height of the ground block, None outside the outcrop."""
    def boxd(x1, z1, x2, z2, n=1., s=1., w=1., e=1.):
        a = max((x1 - x) * w, (x - x2) * e, 0); b = max((z1 - z) * n, (z - z2) * s, 0); return math.hypot(a, b)
    q = noise(x, z, 6, 1) * 2.8 + noise(x, z, 2.6, 2) * 1.2
    d = min(boxd(-30, -30, -5, 19, n=1.3, s=.8), boxd(-5, -27, 29, 14, n=1.05, s=3)); d = d - q + .6 if d else -1
    if d <= 0: h = 9
    else:                                                              # crags: broken ledges, tall faces between them
        h = 8.6 - d * 1.75 + (noise(x, z, 3.2, 12) - .5) * 5 + (rnd(x // 2, z // 2, 13) - .5) * 1.6; h = 0 if -1.6 < h < .5 else min(8, round(h)) if h > 0 else -1
    if h >= 9: return 9 + max(0, round(6.4 * math.exp(-((x - 31) ** 2 / 14 + (z + 17) ** 2 / 70)) + noise(x, z, 3, 7) * 1.5 - .9)) if x > 25 else 9
    if z > 13 and x > -8:                                             # the moor climbs to the parade ground
        p = min(9, (34.4 - z) * .5); w = abs(x - pathx(z))
        side = max(0, x - 27 - 3 * noise(0, z, 5, 3)) * 1.3 + max(0, -2 - x + 3 * noise(0, z, 4, 4)) * 1.1
        m = math.floor(p) if w < 2.6 else math.floor(p - side + (noise(x, z, 5, 5) - .5) * 2.4 * min(1, (w - 2) / 4))
        h = max(h, min(9, m)) if z < 34 or w < 4 else h
    return h if h >= 0 else None


def rock(x, y, z):
    q = rnd(x, y, z, 5); b = (y + round(noise(x, z, 9, 11) * 3)) % 5
    if q < .10: return MCO[0]
    return (M + 'stone', M + 'andesite', M + 'stone', M + 'tuff', M + 'andesite')[b]


def terrain(v):
    H = {(x, z): ground(x, z) for x in range(-35, 36) for z in range(-35, 36)}
    H = {k: h for k, h in H.items() if h is not None}
    for (x, z), h in H.items():
        low = min(H.get((x + i, z + k), 0) for i, k in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        for y in range(h + 1): v.set(x, y, z, rock(x, y, z))
        steep = h - low
        green = steep < 2 and noise(x, z, 3.5, 21) < .8 or h == 0
        v.set(x, h, z, M + 'grass_block' if green else M + 'moss_block' if noise(x, z, 3, 3) > .68 else MCO[0] if rnd(x, z, 3) < .3 else rock(x, h, z))
        if green and h: v.set(x, h - 1, z, M + 'dirt')
        if steep > 2 and rnd(x, z, 9) < .3: v.set(x, h - 1, z, MCO[0])
    return H


def stone(x, y, z):
    """Big blocks laid in courses of four, wet and mossy at the foot."""
    q = rnd(math.floor((x + (y // 4 % 2) * 3) / 6), y // 4, math.floor((z + (y // 4 % 2) * 3) / 6))
    if y < 13 and rnd(x, y, z) < (14 - y) * .13: return MSB
    return TB if q < .3 else AND if q < .38 else SB


def ashlar(x, y, z):
    """Pale dressed stone of the great hall: long blocks, a rougher course every fourth."""
    if y % 4 == 3: return M + 'andesite'
    return (AND if rnd((x + z + y // 4 * 2) // 4, y // 2, 7) < .55 else SB if rnd(x + z, y, 8) < .75 else TB)[0]


def slate(x, y, z): return CDS if rnd(x // 3, y // 2, z // 2) < .07 else DT


def lining(v, r, wall, floor=None, ceil=None):
    """Empties a room and dresses the solid blocks round it."""
    x1, y1, z1, x2, y2, z2 = r
    v.fill(x1, y1, z1, x2, y2, z2, AIR)
    for x in range(x1 - 1, x2 + 2):
        for z in range(z1 - 1, z2 + 2):
            edge = x in (x1 - 1, x2 + 1) or z in (z1 - 1, z2 + 1)
            if edge and wall:
                for y in range(y1, y2 + 1): v.set(x, y, z, wall(x, y, z))
            elif not edge:
                if floor: v.set(x, y1 - 1, z, floor(x, y1 - 1, z))
                if ceil: v.set(x, y2 + 1, z, ceil(x, y2 + 1, z))


def oct_(cx, cz, r): return lambda x, z: max(abs(x - cx), abs(z - cz), (abs(x - cx) + abs(z - cz)) / 1.42) <= r


def well(v, cx, cz, r, y0, y1):
    """Octagonal ceiling well: dark coffers, a pale luminous sky on top."""
    a, b = oct_(cx, cz, r + .3), oct_(cx, cz, r + 1.5)
    for x in range(cx - r - 2, cx + r + 3):
        for z in range(cz - r - 2, cz + r + 3):
            for y in range(y0, y1 + 3):
                if a(x, z): v.set(x, y, z, AIR if y < y1 else M + 'white_stained_glass' if y == y1 else M + 'sea_lantern' if y == y1 + 1 and (x + z) % 2 == 0 else OAK[0])
                elif b(x, z): v.set(x, y, z, log('dark_oak', 'x') if y == y0 else OAK[0] if (y - y0) % 3 else SPR[0] if y < y1 else OAK[0])


def bull(v, x, y, z, big=1):
    """Head of the bull that killed the Old Duke, on a wall behind it (north), looking south."""
    K = M + 'black_concrete'; H = M + 'bone_block[axis=x]'; q = M + 'quartz_stairs'
    v.fill(x - 1, y, z, x + 1, y + 1, z, K); v.set(x, y - 1, z, K); v.set(x, y - 1, z + 1, M + 'gray_concrete'); v.set(x, y, z + 1, K); v.set(x, y + 1, z + 1, f'{M}polished_blackstone_stairs[facing=north,half=bottom]')
    for s, f in ((-1, 'west'), (1, 'east')):
        v.set(x + 2 * s, y + 1, z, H); v.set(x + 3 * s, y + 1, z, f'{q}[facing={f},half=top]'); v.set(x + 3 * s, y + 2, z, M + 'end_rod[facing=up]' if not big else M + 'quartz_block')
        if big: v.set(x + 3 * s, y + 3, z, f'{q}[facing={f},half=bottom]')


def halfwin(v, cx, y, R, z0, z1, zp, face, axis='z'):
    """Half-round window: tunnel from z0 to z1, small square grid at zp, stepped rings standing out of the outer face(y)."""
    for a in range(-R - 3, R + 4):
        for b in range(0, R + 4):
            d = math.hypot(a, b)
            zf = face(y + b)
            if d <= R + .35:
                for z in range(z0, max(z1, zf) + 1): v.set(cx + a, y + b, z, AIR)
                v.set(cx + a, y + b, zp, PANE)
            elif d <= R + 1.45:
                for z in range(zp - 1, zf): v.set(cx + a, y + b, z, PDS[0])
                v.set(cx + a, y + b, zf, AIR)
            elif d <= R + 2.5: v.set(cx + a, y + b, zf, AND[0]); v.set(cx + a, y + b, zf + 1, AND[0])
    for a in range(-R - 2, R + 3): v.set(cx + a, y - 1, face(y) + 1, AND[0])


def tomb(v, x, y, z, w, h):
    """Carved stone of the family: heavy foot, ribbed body, round back like a barrel."""
    r = w // 2
    for a in range(-r, r + 1):
        for c in range(-r, r + 1):
            e = max(abs(a), abs(c))
            v.set(x + a, y - 1, z + c, SB[0]); v.set(x + a, y, z + c, AND[0] if w > 1 else MSB[0])
            for i in range(1, h):
                if w > 3 and e == r and i > 1: continue
                v.set(x + a, y + i, z + c, M + 'chiseled_stone_bricks' if a == 0 and c == r - (w > 3) and i == h // 2 + 1 else TB[0] if (a + c) % 2 else SB[0])
    k = r if w <= 3 else r - 1
    for c in range(-k, k + 1):
        if w == 1: v.set(x, y + h, z, slab(SB)); continue
        for a in range(-k, k + 1):
            v.set(x + a, y + h, z + c, SB[0] if abs(a) < k else stair(SB, 'east' if a < 0 else 'west'))
            if abs(a) < k: v.set(x + a, y + h + 1, z + c, slab(MSB))
    if w > 3:
        for c in range(-r, r + 1):
            for a in (-r, r): v.set(x + a, y + 1, z + c, stair(AND, 'east' if a < 0 else 'west'))
        for a in range(-r + 1, r):
            for c, f in ((-r, 'south'), (r, 'north')): v.set(x + a, y + 1, z + c, stair(AND, f))


def standard(v, x, z, y=F + 1):
    """Tall green hanging of the House on its mast."""
    v.set(x, y, z, AND[0]); v.fill(x, y + 1, z, x, y + 9, z, log('dark_oak'))
    for a in (-1, 0, 1): v.set(x + a, y + 9, z + 1, log('dark_oak', 'x'))
    for i in range(6):
        for a in (-1, 0, 1):
            if i == 5 and a == 0: continue
            v.set(x + a, y + 8 - i, z + 1, M + ('black_wool' if i == 0 or i == 2 and a == 0 or i == 3 and a else 'green_wool'))


def caladan_keep():
    v = V(); H = terrain(v)
    lean = lambda y: 20.4 + .2 * (y - F)                              # face of the bow
    # ---------------- masses
    ax = lambda X, c: np.abs(X - c - .5)
    ridge = lambda Z: 32.6 + .185 * (Z + 16)
    hroof = lambda X, Y, Z: (ax(X, HX) * 1.42 + Y - ridge(Z)) / 1.74
    hall = lambda X, Y, Z: np.maximum.reduce([ax(X, HX) - 10.5 - .09 * np.maximum(0, 22 - Y), -16 - Z, Z - lean(Y), hroof(X, Y, Z), F + 1 - Y])
    v.sculpt(hall, (-30, F + 1, -16, -4, 44, 28), stone)
    crest = lambda X, Y, Z: np.maximum.reduce([hroof(X, Y, Z) - .55 - .75 * (np.mod(np.floor(Z), 7) == 2), -1.9 - hroof(X, Y, Z), -17 - Z, Z - lean(Y) - 1.5, ax(X, HX) - 11.7])
    v.sculpt(crest, (-30, F + 8, -17, -4, 44, 29), slate)
    train = lambda X, Y, Z: np.maximum.reduce([ax(X, HX) - 9.5 - .08 * np.maximum(0, 20 - Y), -31 - Z - .08 * np.minimum(0, Y - 16), Z + 16, F + 1 - Y, Y - 27.5 - .88 * (Z + 16)])
    v.sculpt(train, (-29, F + 1, -32, -5, 28, -17), stone)
    v.sculpt(lambda X, Y, Z: np.maximum.reduce([ax(X, HX) - 10.2, -32 - Z, Z + 16, Y - 28.6 - .88 * (Z + 16) - .8 * (np.mod(np.floor(X), 5) == 3), 26.8 + .88 * (Z + 16) - Y]), (-29, 12, -32, -5, 29, -17), slate)
    rroof = lambda X, Y, Z: (ax(X, RX) * 1.22 + Y - 35) / 1.58
    res = lambda X, Y, Z: np.maximum.reduce([ax(X, RX) - 12.5 - .07 * np.maximum(0, 20 - Y), -24 - Z, Z - 1, rroof(X, Y, Z), F + 1 - Y])
    v.sculpt(res, (-2, F + 1, -24, 26, 35, 0), stone)
    v.sculpt(lambda X, Y, Z: np.maximum.reduce([rroof(X, Y, Z) - .6 - .75 * (np.mod(np.floor(Z), 6) == 0), -1.7 - rroof(X, Y, Z), -25 - Z, Z - 2, ax(X, RX) - 13.6]), (-2, F + 8, -25, 26, 36, 1), slate)
    tow = lambda X, Y, Z: np.maximum.reduce([ax(X, TX), ax(Z, TZ)]) - 4.5 - .05 * (35 - Y)
    v.sculpt(lambda X, Y, Z: np.maximum.reduce([tow(X, Y, Z), F + 1 - Y, Y - 36]), (-11, F + 1, -15, 3, 35, -1), stone)
    v.sculpt(lambda X, Y, Z: np.maximum.reduce([ax(X, TX) - 5.5, ax(Z, TZ) - 5.5, 36 - Y, Y - 37]), (-11, 36, -15, 3, 36, -1), lambda *_: AND)
    v.sculpt(lambda X, Y, Z: np.maximum.reduce([ax(X, TX) * 1.45 + Y - 45.2, ax(Z, TZ) - 5, 37 - Y]), (-11, 37, -15, 3, 44, -1), stone)
    v.sculpt(lambda X, Y, Z: np.maximum.reduce([ax(X, TX) * 1.45 + Y - 45.4, 42.9 - Y - ax(X, TX) * 1.45, ax(Z, TZ) - 6, 37 - Y]), (-11, 37, -15, 3, 44, -1), slate)
    for u in range(-5, 6):                                             # corbels under the head of the tower
        for x, z, f in ((TX + u, TZ + 5, 'north'), (TX + u, TZ - 5, 'south'), (TX + 5, TZ + u, 'west'), (TX - 5, TZ + u, 'east')):
            if u % 2 and v.get(x, 35, z) in (None, AIR): v.set(x, 35, z, stair(SB, f, 'top'))
    # ---------------- buttresses, string courses
    def buttress(x, z, s, top, out=3):
        for y in range(F + 1, top + 1):
            q = max(0, round(out * (top - y) / (top - F)))
            for k in (0, 1):
                for i in range(q + 1): v.set(x + s * i, y, z + k, TB[0] if y > 11 else MSB[0])
                if y < top and max(0, round(out * (top - y - 1) / (top - F))) < q: v.set(x + s * q, y, z + k, stair(TB, 'west' if s > 0 else 'east'))
    for z in (-13, -7, -1, 5, 11, 17): buttress(-29, z, -1, 20)
    for z in (5, 11, 17): buttress(-5, z, 1, 20, 2)
    for z in (-22, -16, -10, -3): buttress(25, z, 1, 19)

    # ---------------- the great hall
    y0 = F + 1; board = lambda x, y, z: log() if (z - 2) % 4 == 0 and x in (-26, -8) or (x - HX) % 4 == 0 and z == 18 else ashlar(x, y, z)
    def star(x, y, z):                                                 # boards in nested squares round the middle, as in the training scene
        a, b = x - HX, z - 2; k = max(abs(a), abs(b))
        return OAK[0] if k % 3 == 0 else log('dark_oak' if k % 3 == 1 else 'spruce', 'z' if abs(a) > abs(b) else 'x')
    lining(v, (-25, y0, -14, -9, 19, 17), board, star, lambda x, y, z: log('dark_oak', 'x') if (z - 2) % 4 == 0 else SPR[0])
    halfwin(v, HX, y0, 7, 18, 24, 19, lambda y: math.floor(lean(y + .5)) - 1)
    for a in (-9, -5, 5, 9):                                           # ribs of the bow, dark slots between them
        for y in range(F + 1 if abs(a) == 9 else 20, 40):
            z = math.floor(lean(y + .5))
            if abs(a) * 1.42 + y < ridge(z) - 2: v.set(HX + a, y, z, AND[0] if y % 6 else SB[0]); v.set(HX + a, y, z - 1, SB[0])
    for a, top in ((-3, 29), (0, 33), (3, 29)):
        for y in range(23, top + 1):
            z = math.floor(lean(y + .5))
            for q in (z + 1, z, z - 1): v.set(HX + a, y, q, AIR)
            v.set(HX + a, y, z - 2, PANE); v.set(HX + a, y, z - 3, PDS[0])
            for s in (-1, 1): v.set(HX + a + s, y, z, AND[0])
        z = math.floor(lean(top + 1.5))
        for s in (-1, 0, 1): v.set(HX + a + s, top + 1, z, AND[0])
    for a in range(-9, 10): v.set(HX + a, 21, math.floor(lean(21.5)), AND[0])
    for a in range(-9, 10):                                            # inner arch in dark wood
        for b in range(0, 10):
            if 7.35 < math.hypot(a, b) <= 8.6: v.set(HX + a, y0 + b, 18, log('dark_oak', 'x' if b > abs(a) else 'y'))
    well(v, HX, 2, 6, 20, 24)
    for z in (-11, -5, 1, 7, 13):                                      # tall lights between the buttresses (west), between the trusses (east)
        for x in ((-27, -26), (-8, -7)) if z > 1 else ((-27, -26),):
            for y in range(13, 18):
                o = -1 if x[0] < -20 else 1
                for q in range(z, z + 3): v.set(x[0] - 1 if o < 0 else x[1] + 1, y, q, AIR) if y < 18 else None
                for q in (z + 1,):
                    for xx in x: v.set(xx, y, q, AIR)
                    v.set(x[1] if o < 0 else x[0], y, q, PANE)
            for y, st in ((12, 'bottom'), (18, 'top')): v.set(x[0] - 1 if x[0] < -20 else x[1] + 1, y, z + 1, slab(AND, 'top' if st == 'bottom' else 'bottom'))
    for z in range(-12, 17, 4):                                        # brackets that carry the ceiling
        for x, f in ((-25, 'west'), (-9, 'east')):
            v.set(x, 19, z + 2, stair(OAK, f, 'top'))
    v.fill(-21, y0, -14, -13, y0, -12, AND[0]); v.fill(-22, y0, -14, -22, y0, -12, stair(AND, 'east')); v.fill(-12, y0, -14, -12, y0, -12, stair(AND, 'west'))
    for x in range(-21, -12): v.set(x, y0, -11, stair(AND, 'north'))
    # the hearth in the north wall: a low round opening under a ring of long wedge stones, a dark landscape above it
    for a in range(-5, 6):
        for b in range(0, 6):
            d = math.hypot(a, b); x, y = HX + a, y0 + 1 + b
            if d <= 3.3: v.set(x, y, -14, AIR); v.set(x, y, -15, AIR); v.set(x, y, -16, M + 'polished_blackstone_bricks')
            elif d <= 4.9:
                w = SB[0] if int(math.degrees(math.atan2(b, a)) // 15) % 2 else M + 'polished_diorite'
                v.set(x, y, -15, w); v.set(x, y, -14, w)
    for a in range(-3, 4):
        v.set(HX + a, y0, -15, M + 'polished_blackstone')
        if abs(a) < 3: v.set(HX + a, y0 + 1, -15, M + 'campfire[facing=south,lit=true]')
        if abs(a) < 2: v.set(HX + a, y0 + 1 if a else y0 + 2, -16, M + 'shroomlight')
    for a in range(-3, 4):
        for y in (16, 17, 18, 19):
            edge = abs(a) == 3 or y in (16, 19)
            v.set(HX + a, y, -14, log('dark_oak', 'x' if y in (16, 19) else 'y') if edge else M + (('clay', 'clay', 'cyan_terracotta', 'clay', 'cyan_terracotta') if y == 18 else ('green_terracotta', 'gray_terracotta', 'black_terracotta', 'cyan_terracotta', 'green_terracotta'))[a + 2])
    for x, f in ((-19, 'west'), (-15, 'east')):                        # the two high seats, turned to each other before the fire
        v.set(x, y0 + 1, -13, stair(OAK, f)); q = x + (-1 if f == 'west' else 1)
        v.set(q, y0 + 1, -13, trap(f)); v.set(q, y0 + 2, -13, trap(f))
    for x in (-21, -13): v.set(x, y0 + 1, -13, M + 'polished_blackstone_wall'); v.set(x, y0 + 2, -13, M + 'decorated_pot[facing=south]')
    v.fill(HX - 1, y0 + 1, -13, HX + 1, y0 + 1, -12, M + 'green_carpet')
    for x in (-20, -14): v.banner(x, y0 + 1, -12, 'atreides', 0)
    for x in (-25, -24, -10, -9):                                      # green hangings on both sides
        v.fill(x, 13, -14, x, 18, -14, M + 'green_wool'); v.set(x, 17 if x in (-25, -9) else 16, -14, M + 'black_wool')
    # massive square piers: battered plinth, dark neck, heavier shaft up to the ceiling
    for px in (-23, -11):
        for pz in (-10, -2):
            for a in (-1, 0, 1):
                for c in (-1, 0, 1):
                    for y in range(y0, 20):
                        k = AIR if y in (15, 16) and a and c else PDS[0] if y in (y0, 15, 16) else AND[0] if y in (14, 17) else ashlar(px + a, y, pz + c) if y > 17 else SB[0] if rnd(px + a, y, pz + c) < .7 else TB[0]
                        v.set(px + a, y, pz + c, k)
            for a in (-1, 1):
                for c in (-1, 1): v.set(px + a, 16, pz + c, stair(AND, 'east' if a < 0 else 'west', 'top'))
    for x, s in ((-24, 1), (-10, -1)):                                 # the two long carved tables
        for z in range(4, 12): v.set(x, y0, z, slab(OAK, 'top') if z not in (4, 11) else stair(OAK, 'south' if z == 4 else 'north', 'top'))
        v.set(x, y0 + 1, 5, lamp()); v.set(x, y0 + 1, 10, lamp()); v.set(x, y0 + 1, 7, M + 'brown_candle[candles=3,lit=true]')
        v.set(x, y0, 13, M + 'grindstone[face=floor,facing=north]' if s > 0 else M + 'smithing_table')
        for z in (-6, 2) if s > 0 else (2,): v.set(x, y0, z, AND[0]); v.set(x, y0 + 1, z, lamp())
    for x in (-22, -12):
        for z in (-6, 9, 15): hang(v, x, 16, z)
    for x, z in ((-21, 14), (-13, 14)):                                # fighting dummies
        v.set(x, y0, z, M + 'dark_oak_fence'); v.set(x, y0 + 1, z, M + 'hay_block[axis=y]'); v.set(x, y0 + 2, z, M + 'spruce_fence'); v.set(x, y0 + 3, z, log())

    # ---------------- the training room behind it
    T1, T2 = -28, -18
    lining(v, (-24, y0, T1, -10, 15, T2), lambda x, y, z: log('spruce') if (x + 17) % 4 == 0 or (z + 1) % 5 == 0 and x in (-25, -9) else SPR[0] if y % 3 else OAK[0],
           lambda x, y, z: PDS[0] if 3.4 < math.hypot(x - HX, z + 23) < 4.6 else OAK[0] if math.hypot(x - HX, z + 23) < 3.5 else log('spruce', 'x'), lambda x, y, z: log('dark_oak', 'z') if (x + 17) % 4 == 0 else OAK[0])
    v.fill(-23, y0, T2 + 1, -22, y0 + 2, -15, AIR); v.fill(-23, F, T2 + 1, -22, F, -15, AND[0]); v.set(-23, y0 + 3, -15, OAK[0])
    for a in range(-4, 5):                                             # low half-round window to the north
        for b in range(0, 5):
            d = math.hypot(a, b)
            if d < 3.4:
                v.fill(HX + a, 11 + b, -33, HX + a, 11 + b, -29, AIR); v.set(HX + a, 11 + b, -30, PANE)
            elif d < 4.5: v.set(HX + a, 11 + b, -29, log('dark_oak', 'x')); v.set(HX + a, 11 + b, -31, AND[0])
    for x in range(-24, -9, 1):
        if abs(x - HX) > 4 and x % 2: v.set(x, y0 + 1, T1, M + 'tripwire_hook[facing=south]'); v.set(x, y0 + 2, T1, M + 'lightning_rod[facing=up]')
    for z in range(-27, -19, 2): v.set(-24, y0, z, trap('east')); v.set(-24, y0 + 1, z, M + 'end_rod[facing=up]')
    for x, z in ((-20, -25), (-14, -25), (-13, -20)):
        v.set(x, y0, z, M + 'spruce_fence'); v.set(x, y0 + 1, z, M + 'hay_block[axis=y]'); v.set(x, y0 + 2, z, M + 'dark_oak_fence'); v.set(x, y0 + 3, z, log())
    v.fill(-10, y0, -26, -10, y0, -23, slab(OAK, 'top')); v.set(-10, y0 + 1, -25, lamp()); v.set(-10, y0, -21, M + 'anvil[facing=north]'); v.chest(-10, y0, -28, 'west', 'caladan'); v.set(-10, y0, -19, M + 'barrel[facing=up]')
    v.set(-10, y0 + 2, -27, M + 'target')
    for x, z in ((-21, -21), (-13, -26), (-21, -26), (-13, -21)): hang(v, x, 14, z)

    # ---------------- the residence: vestibule, dining room
    sw = lambda x, y, z: AND[0] if y in (y0, 17) else stone(x, y, z)[0]
    lining(v, (2, y0, -10, 22, 17, -5), sw, lambda x, y, z: PDS[0] if (x - RX) % 6 == 0 or z in (-10, -5) else AND[0], lambda x, y, z: log('dark_oak', 'z') if (x - RX) % 3 == 0 else SPR[0])
    dw = lambda x, y, z: log() if (x - RX) % 4 == 2 and z in (-23, -11) or (z + 17) % 4 == 2 and x in (2, 22) else SPR[0] if y % 4 == 1 else OAK[0]
    lining(v, (3, y0, -22, 21, 17, -12), dw, lambda x, y, z: log('dark_oak', 'x') if z % 2 else OAK[0], lambda x, y, z: log('dark_oak', 'x') if (z + 17) % 4 == 2 else SPR[0])
    well(v, RX, -17, 4, 18, 24)
    v.fill(RX - 1, y0, -11, RX + 1, y0 + 3, -11, AIR); v.set(RX - 1, y0 + 3, -11, stair(OAK, 'west', 'top')); v.set(RX + 1, y0 + 3, -11, stair(OAK, 'east', 'top')); v.fill(RX - 1, F, -11, RX + 1, F, -11, PDS[0])
    bull(v, RX, 15, -22)
    v.fill(RX - 1, y0, -22, RX + 1, y0, -22, AND[0]); v.set(RX, y0 + 1, -22, M + 'red_candle[candles=4,lit=true]')
    for x in range(5, 20):                                             # the long table
        v.set(x, y0, -17, slab(OAK, 'top') if x not in (5, 12, 19) else OAK[0])
        if x % 2 == 0: v.set(x, y0, -15, stair(OAK, 'south')); v.set(x, y0, -19, stair(OAK, 'north'))
    for x in (6, 12, 18): v.set(x, y0 + 1, -17, lamp())
    for x, st in ((8, 'flower_pot'), (10, 'white_candle[candles=3,lit=true]'), (14, 'white_candle[candles=3,lit=true]'), (16, 'decorated_pot[facing=north]')): v.set(x, y0 + 1, -17, M + st)
    v.set(3, y0, -17, stair(OAK, 'west')); v.set(21, y0, -17, stair(OAK, 'east'))
    v.fill(3, y0, -22, 3, y0 + 5, -20, COB[0]); v.set(3, y0, -21, M + 'campfire[facing=east,lit=true]'); v.set(3, y0 + 1, -21, AIR); v.set(4, y0, -22, AND[0]); v.set(4, y0, -20, AND[0]); v.fill(4, y0 + 1, -22, 4, y0 + 1, -20, stair(AND, 'west', 'top'))
    for z in (-14, -13): v.set(21, y0, z, M + 'barrel[facing=west]'); v.set(21, y0 + 1, z, slab(OAK))
    v.chest(21, y0, -21, 'west', 'caladan'); v.set(21, y0, -20, M + 'bookshelf'); v.set(21, y0 + 1, -20, lamp())
    for x in (6, 18): hang(v, x, 15, -20); hang(v, x, 15, -14)
    # vestibule
    for x in (6, 18): v.fill(x, y0, -10, x, 17, -10, AND[0]); v.fill(x, y0, -5, x, 17, -5, AND[0]); v.set(x, 16, -9, stair(AND, 'north', 'top')); v.set(x, 16, -6, stair(AND, 'south', 'top')); hang(v, x, 14, -8)
    hang(v, RX, 15, -7); v.fill(19, y0, -8, 19, y0 + 1, -5, M + 'dark_oak_fence'); v.set(22, y0, -10, M + 'bookshelf')
    v.set(22, y0, -7, M + 'smithing_table'); v.set(22, y0, -6, M + 'barrel[facing=up]'); v.set(22, y0 + 1, -6, lamp()); v.set(20, y0, -5, stair(OAK, 'south'))
    for x in (9, 15): v.banner(x, y0, -10, 'atreides', 0)

    # ---------------- the round door: stepped rings in a deep portal, piers with corbelled heads, the bull above
    v.fill(4, y0, 0, 20, 21, 2, SB[0])
    for x in range(4, 21):
        for y in range(y0, 22): v.set(x, y, 0, stone(x, y, 0)[0]); v.set(x, y, 1, stone(x, y, 1)[0]); v.set(x, y, 2, AIR if 6 < x < 18 or y > 20 else stone(x, y, 2)[0])
    cy = 13
    for a in range(-7, 8):
        for y in range(y0, 21):
            d = math.hypot(a, y - cy)
            if d <= 3.45: v.fill(RX + a, y, -1, RX + a, y, 2, AIR); v.set(RX + a, y, -2, log('dark_oak') if abs(a) == 2 else OAK[0] if abs(a) < 2 else SB[0]); v.set(RX + a, y, -3, OAK[0])
            elif d <= 4.5: v.fill(RX + a, y, 0, RX + a, y, 2, AIR); v.set(RX + a, y, -1, PDS[0])
            elif d <= 5.5: v.fill(RX + a, y, 1, RX + a, y, 2, AIR); v.set(RX + a, y, 0, AND[0])
            elif d <= 6.4 and y < 20: v.set(RX + a, y, 2, AIR); v.set(RX + a, y, 1, TB[0] if y > cy + 1 else AND[0])
    v.fill(RX, y0, -4, RX, y0 + 1, -1, AIR); door(v, RX, y0, -2, 'north')
    for x in (RX - 1, RX + 1): v.set(x, y0 + 1, -4, M + 'dark_oak_planks')
    v.fill(RX - 1, y0, -4, RX - 1, y0 + 2, -4, OAK[0]); v.fill(RX + 1, y0, -4, RX + 1, y0 + 2, -4, OAK[0]); v.set(RX, y0 + 2, -4, OAK[0])
    for s in (-1, 1):                                                  # piers
        a, b = (4, 6) if s < 0 else (18, 20); inn, f = (7, 'west') if s < 0 else (17, 'east')
        v.fill(a, y0, 2, b, y0 + 1, 4, AND[0]); v.fill(a, y0 + 2, 2, b, 17, 3, TB[0]); v.fill(a, y0 + 2, 4, b, y0 + 2, 4, stair(AND, 'north'))
        v.fill(a, 18, 2, b, 20, 4, AND[0]); v.fill(a, 17, 4, b, 17, 4, stair(AND, 'north', 'top')); v.fill(inn, 18, 2, inn, 20, 3, AND[0]); v.fill(inn, 17, 2, inn, 17, 3, stair(AND, f, 'top'))
        v.fill(inn, y0, 2, inn, y0 + 1, 3, AND[0]); v.set(inn, y0 + 2, 3, lamp()); v.set(inn, y0 + 2, 2, slab(AND))
    v.fill(4, 20, 2, 20, 20, 3, AND[0]); v.fill(4, 21, 2, 20, 21, 3, SB[0])
    for x in range(4, 21): v.set(x, 21, 4, stair(DT, 'north')); v.set(x, 22, 3, stair(DT, 'north')); v.set(x, 22, 2, DT[0]); v.set(x, 22, 1, DT[0]); v.set(x, 23, 1, stair(DT, 'north'))

    # ---------------- upstairs: the library under the gable
    inner = lambda X, Y, Z: np.maximum.reduce([ax(X, RX) - 10.5, (ax(X, RX) * 1.22 + Y - 31.6) / 1.58, -10 - Z, Z + 2, 19 - Y])
    v.sculpt(inner, (1, 19, -10, 23, 32, -3), lambda *_: AIR)
    for x in range(1, 24):
        for z in range(-11, -1):
            for y in range(18, 34):
                if v.get(x, y, z) in (None, AIR): continue
                near = [v.get(x + i, y + j, z + k) == AIR and 1 < x + i < 23 and -11 < z + k < -2 and y + j > 18 for i, j, k in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))]
                if any(near): v.set(x, y, z, (log('spruce', 'x') if z % 2 else SPR[0]) if y == 18 else log() if (z + 3) % 4 == 0 and z not in (-11, -2) else OAK[0])
    halfwin(v, RX, 20, 4, -2, 1, -1, lambda y: 0)
    v.fill(2, 19, -10, 4, 20, -10, AIR); v.fill(2, 18, -10, 4, 18, -10, SPR[0])
    for x in range(6, 21):
        for y in range(19, 24):
            if v.get(x, y, -10) == AIR and (v.get(x, y + 1, -10) == AIR or y < 23): v.set(x, y, -10, M + 'bookshelf' if (x - RX) % 4 else log())
    for x in range(5, 20):
        if v.get(x, 24, -10) == AIR: v.set(x, 24, -10, slab(OAK))
    for x in (6, 10, 14, 18): v.set(x, 19, -6, slab(OAK, 'top')); v.set(x, 19, -7, slab(OAK, 'top')); v.set(x, 19, -5, stair(OAK, 'south')); v.set(x, 20, -7, lamp() if x in (6, 18) else M + 'white_candle[candles=2,lit=true]')
    v.set(12, 19, -4, M + 'lectern[facing=south,has_book=false,powered=false]'); v.set(21, 19, -9, M + 'cartography_table'); v.set(21, 19, -8, M + 'loom[facing=west]')
    v.set(4, 19, -4, M + 'dark_oak_fence'); v.set(4, 20, -4, M + 'blue_terracotta'); v.chest(19, 19, -3, 'north', 'caladan'); v.set(18, 19, -3, M + 'barrel[facing=up]')
    for x in (8, 16): hang(v, x, 23, -6)
    hang(v, 12, 25, -6)

    # ---------------- the stair tower: turns of twelve steps, watch room under the roof
    v.fill(TX - 2, y0, TZ - 2, TX + 2, 34, TZ + 2, AIR); v.fill(TX - 2, F, TZ - 2, TX + 2, F, TZ + 2, PDS[0])
    ring = []                                                          # clockwise from the south-east corner
    for i in range(4): ring.append((TX + 2 - i, TZ + 2, 'west'))
    for i in range(4): ring.append((TX - 2, TZ + 2 - i, 'north'))
    for i in range(4): ring.append((TX - 2 + i, TZ - 2, 'east'))
    for i in range(4): ring.append((TX + 2, TZ - 2 + i, 'south'))
    lvl = 0
    for i in range(28 + 1):
        x, z, f = ring[i % 16]
        if i % 4 == 0:
            if lvl: v.set(x, F + lvl, z, SB[0])
        else: lvl += 1; v.set(x, F + lvl, z, stair(SB, f))
        if lvl >= 21: break
    v.fill(TX - 1, 30, TZ - 1, TX + 1, 30, TZ + 2, SPR[0]); v.fill(TX + 2, 30, TZ - 2, TX + 2, 30, TZ + 2, SPR[0]); v.fill(TX - 2, 30, TZ + 1, TX - 2, 30, TZ + 2, SPR[0]); v.fill(TX - 2, 30, TZ - 1, TX - 2, 30, TZ, AIR)
    for x in (TX - 1, TX): v.set(x, 31, TZ - 1, M + 'dark_oak_fence')
    v.set(TX - 1, 31, TZ, M + 'dark_oak_fence')
    for a in (-1, 0, 1):                                               # windows on the four sides
        for y in (32, 33):
            for d in (3, 4, 5, 6):
                for x, z in ((TX + a, TZ + d), (TX + a, TZ - d), (TX + d, TZ + a), (TX - d, TZ + a)): v.set(x, y, z, PANE if d == 3 else AIR)
    v.set(TX + 2, 31, TZ + 2, M + 'green_bed[facing=east,part=head]'); v.set(TX + 1, 31, TZ + 2, M + 'green_bed[facing=east,part=foot]'); v.set(TX - 2, 31, TZ + 2, M + 'barrel[facing=up]'); hang(v, TX, 33, TZ)
    for y in (16, 24):
        for x, z in ((TX, TZ + 3), (TX, TZ + 4), (TX, TZ + 5)): v.fill(x, y, z, x, y + 1, z, AIR)
        v.fill(TX, y, TZ + 3, TX, y + 1, TZ + 3, PANE)
    v.fill(TX, 28, TZ, TX, 29, TZ, AIR); hang(v, TX, 27, TZ); hang(v, TX, 15, TZ)
    v.fill(-1, y0, TZ, 1, y0 + 2, TZ, AIR); v.fill(-8, y0, TZ, -7, y0 + 2, TZ, AIR); v.fill(-1, 19, TZ - 2, 1, 20, TZ - 2, AIR)
    for x in (-8, -7, -1, 0, 1): v.set(x, F, TZ, AND[0]); v.set(x, 18, TZ - 2, AND[0]) if x > -2 else None

    for x, z in ((21, -19), (3, -14)):                                 # chimneys
        t = 33 if x > 9 else 32
        v.fill(x, 20, z, x + 1, t, z + 2, SB[0]); v.fill(x, t - 1, z, x + 1, t - 1, z + 2, PDS[0]); v.set(x, t + 1, z + 1, M + 'campfire[facing=north,lit=true,signal_fire=false]'); v.set(x + 1, t + 1, z + 1, slab(PDS))
        for a in (0, 1): v.set(x + a, t + 1, z, slab(PDS)); v.set(x + a, t + 1, z + 2, slab(PDS))
    # ---------------- the back gable: buttresses, two lancets of the dining room, a corbelled oriel
    for x in (0, 7, 16, 23):
        for y in range(F - 5, 23):
            q = max(0, round(3 * (22 - min(22, max(y, F))) / 13))
            for a in (0, 1):
                for i in range(q + 1): v.set(x + a, y, -25 - i, TB[0] if y > 12 else MSB[0])
                if y == 22 or y >= F and round(3 * (21 - y) / 13) < q: v.set(x + a, y, -25 - q, stair(TB, 'south'))
    for x in (4, 5, 19, 20):
        for y in range(12, 17): v.fill(x, y, -26, x, y, -23, AIR); v.set(x, y, -23, PANE)
        v.set(x, 17, -25, stair(AND, 'south', 'top')); v.set(x, 11, -25, stair(AND, 'south'))
    for i, y in enumerate((17, 18)):
        for x in range(9 + (1 - i), 16 - (1 - i)):
            for z in range(-25 - i, -23): v.set(x, y, z, stair(TB, 'south', 'top') if z == -25 - i else SB[0])
    for x in range(9, 16):
        for z in (-27, -26, -25, -24):
            edge = x in (9, 15); corner = edge and z == -27
            for y in range(19, 26):
                if corner: v.set(x, y, z, AIR); continue
                rib = x in (10, 14) and z == -27 or edge and z in (-26, -24)
                v.set(x, y, z, AND[0] if y in (19, 25) or rib and y < 25 else PANE if (z == -27 or edge) and 20 < y else SB[0] if z == -24 or y == 20 else M + 'sea_lantern' if y in (22, 23) and x == 12 and z == -25 else AIR if z > -27 else SB[0])
    for i in range(4):
        for x in range(8 + i, 17 - i):
            for z in range(-28 + i, -23): v.set(x, 26 + i, z, stair(DT, 'south') if z == -28 + i else stair(DT, 'east') if x == 8 + i else stair(DT, 'west') if x == 16 - i else DT[0])
    for x in range(-27, -8):                                           # no board of the ceiling well may show through the slates
        for y in range(20, 36):
            for z in range(-6, 11):
                if (v.get(x, y, z) or '').startswith((M + 'dark_oak', M + 'spruce')) and hroof(x + .5, y + .5, z + .5) > -1.9: v.set(x, y, z, DT[0])
    # ---------------- parade ground
    for x in range(-5, 29):
        for z in range(1, 15):
            if v.get(x, F, z) is None or ground(x, z) != 9: continue
            if v.get(x, y0, z) in (None, AIR):
                k = abs(x - RX); g = max(0, abs(z - 7.5) - 5)
                st = M + 'green_wool' if k <= 1 and z < 14 else PDS[0] if k == 2 or (z % 5 == 4) else AND[0] if k == 3 else (MSB if rnd(x // 3, z // 5) < .3 else SB if rnd(x // 3, z // 5, 1) < .6 else TB)[0]
                v.set(x, F, z, st if x > -4 else M + 'grass_block')
                for y in range(y0, y0 + 6): v.put(x, y, z, AIR)
    for z in (5, 9, 13):
        for x in (RX - 5, RX + 5): standard(v, x, z - 1)
    for x in range(-3, 29):                                            # parapet, open on the path
        if abs(x - RX) > 5 and ground(x, 14) == 9: v.set(x, y0, 14, MSB[0] if rnd(x) < .4 else SB[0]); v.set(x, y0 + 1, 14, slab(AND) if x % 4 else AND[0])
    for z in range(2, 14):
        v.set(28, y0, z, SB[0] if rnd(z) < .6 else MSB[0]); v.set(28, y0 + 1, z, slab(AND) if z % 4 else AND[0]); v.set(28, F, z, SB[0])
    for x in (RX - 5, RX + 5): tomb(v, x, y0, 15, 3, 6)                # carved gate stones
    t = lambda X, Y, Z: np.maximum.reduce([ax(X, 26), ax(Z, 12)]) - 2.5 - .06 * (20 - Y)
    v.sculpt(lambda X, Y, Z: np.maximum.reduce([t(X, Y, Z), F - 3 - Y, Y - 19]), (22, F - 3, 8, 31, 18, 17), stone)
    v.sculpt(lambda X, Y, Z: np.maximum.reduce([ax(X, 26) * 1.6 + Y - 25.4, ax(Z, 12) - 3.5, 19 - Y]), (22, 19, 8, 31, 26, 17), slate)
    for y in (15, 16): v.set(26, y, 14, M + 'orange_stained_glass'); v.set(24, y, 12, M + 'orange_stained_glass'); v.set(28, y, 12, M + 'orange_stained_glass')
    v.set(26, 15, 12, M + 'sea_lantern'); v.set(26, 16, 13, M + 'sea_lantern')

    # ---------------- the path and the graves on the moor
    for z in range(15, 36):
        c = round(pathx(z)); h = ground(c, z)
        if h is None: continue
        up = ground(round(pathx(z - 1)), z - 1)
        for x in (c - 1, c, c + 1):
            g = ground(x, z)
            if g is None: continue
            for y in range(h + 1, h + 6): v.set(x, y, z, AIR)
            v.set(x, h, z, (COB if rnd(x, z) < .5 else MCO)[0] if rnd(x, z, 2) < .7 else M + 'andesite')
            if up is not None and up > h: v.set(x, h + 1, z, stair(MCO if rnd(x, z) < .4 else COB, 'north'))
        if z % 5 == 0:
            s = 1 if z % 2 else -1; x = c + 3 * s; g = ground(x, z)
            if g is not None: v.set(x, g + 1, z, COB[0]); v.set(x, g + 2, z, M + 'mossy_cobblestone_wall'); v.set(x, g + 3, z, lamp())
    busy = {(round(pathx(z)) + a, z) for z in range(13, 37) for a in range(-2, 3)}
    def place(x, z, w, h):
        r = w // 2; cells = [(x + a, z + c) for a in range(-r, r + 1) for c in range(-r, r + 1)]
        if any(c in busy or ground(*c) is None for c in cells): return False
        g = min(ground(*c) for c in cells); top = max(ground(*c) for c in cells)
        if top - g > 2: return False
        busy.update((x + a, z + c) for a in range(-r - 1, r + 2) for c in range(-r - 1, r + 2)); tomb(v, x, top + 1, z, w, h)
        for c in cells: [v.set(c[0], y, c[1], MSB[0]) for y in range(g, top + 1)]
        return True
    for a in ((23, 23, 5, 7), (3, 21, 3, 5), (21, 30, 3, 4), (4, 28, 3, 4), (28, 18, 3, 4)): place(*a)
    for i in range(260):
        x, z = -3 + int(rnd(i, 1) * 34), 16 + int(rnd(i, 2) * 17)
        if (x % 3 or z % 3) or ground(x, z) in (None, 0): continue
        place(x, z, 1, 2 + (rnd(i, 3) < .35))
    for i, (x, z, r) in enumerate(((-3, 24, 2.3), (9, 31, 1.4), (27, 28, 2.0), (-12, 31, 2.4), (-25, 27, 2.2), (30, 5, 1.8), (17, 21, 1.4))):    # boulders
        g = ground(x, z)
        if g is None: continue
        v.sculpt(ellipsoid(x + .5, g + .6, z + .5, r, r * .75, r * .85), (x - 3, g, z - 3, x + 3, g + 3, z + 3), lambda x, y, z: MCO if rnd(x, y, z) < .3 else fam(M + 'andesite') if rnd(x // 2, z // 2) < .5 else fam(M + 'stone'), keep=True)
    for (x, z), h in H.items():
        if v.get(x, h, z) == M + 'grass_block' and v.get(x, h + 1, z) is None and (x, z) not in busy:
            q = rnd(x, z, 31)
            if q < .34: v.set(x, h + 1, z, M + 'short_grass')
            elif q < .42: v.set(x, h + 1, z, M + 'fern')
        elif v.get(x, h, z) == M + 'moss_block' and v.get(x, h + 1, z) is None and rnd(x, z, 32) < .3: v.set(x, h + 1, z, M + 'moss_carpet')

    v.mark(HX, y0, 0, 'caladan_fort')
    for x, y, z in ((-14, y0, -8), (-17, y0, -21), (9, y0, -7), (8, y0, 6), (16, y0, 6), (16, y0, 11), (TX + 1, 31, TZ), (13, 19, -8)): v.mark(x, y, z, 'atreides', 'atreides_g')
    structlib.tight_windows(v.b, FULL, whole=False)   # the corner posts of the greenhouse
    return v


# ================================================================= the hamlet
TURN = {'south': ('south', 'east', 'north', 'west'), 'east': ('east', 'north', 'west', 'south'), 'north': ('north', 'west', 'south', 'east'), 'west': ('west', 'south', 'east', 'north')}
DIRS = ('south', 'east', 'north', 'west')
OXI = fam(M + 'waxed_oxidized_cut_copper')


class Local:
    """Drawing frame of a hut or boat: u across, w along, front = +w looks to `d`. Facings and axes in the states turn with it."""
    def __init__(s, v, x, z, d, y=0): s.v, s.x, s.z, s.y, s.k = v, x, z, y, DIRS.index(d)
    def at(s, u, w): return [(s.x + u, s.z + w), (s.x + w, s.z - u), (s.x - u, s.z - w), (s.x - w, s.z + u)][s.k]
    def st(s, st):
        st = re.sub(r'facing=(north|south|east|west)', lambda m: 'facing=' + TURN[m[1]][s.k], st)
        return re.sub(r'axis=([xz])', lambda m: 'axis=' + ('zx'['xz'.index(m[1])] if s.k % 2 else m[1]), st)
    def set(s, u, y, w, st): x, z = s.at(u, w); s.v.set(x, s.y + y, z, s.st(st))
    def get(s, u, y, w): x, z = s.at(u, w); return s.v.get(x, s.y + y, z)
    def chest(s, u, y, w, f): x, z = s.at(u, w); s.v.chest(x, s.y + y, z, TURN[f][s.k], 'caladan')
    def hang(s, u, y, w): x, z = s.at(u, w); hang(s.v, x, s.y + y, z)


def shingle(kind, seed):
    """Skin of a hut: courses of two, patches of the two other colours, lichen creeping up from the ground."""
    def f(u, y, w):
        c = y // 2; q = rnd(seed, c, (w + c % 2) // 2, u > 0); g = noise(w + seed * 7, y + (40 if u > 0 else 0), 3.2, seed)
        if y <= 2 and q < .75 or y <= 4 and g > .62: return MCO if q < .5 else MSB
        if kind == 'rust': return VERD if g < .27 else GRA if q < .3 else RUST
        if kind == 'verdigris': return RUST if g < .24 else OXI if q < .3 else VERD
        return RUST if g < .3 else MSB if q < .3 else VERD if g > .7 else MCO
    return f


def oculus(L, w, cy, half, big):
    """Round window of the films in a stone gable: a lattice of panes in a ring of dark stone, clipped by the roof."""
    r_in, r_out = (2, 6) if big else (1, 5)
    for y in range(max(1, cy - 2), cy + 3):
        for u in range(-half(y) + 1, half(y)):
            d = u * u + (y - cy) ** 2
            if d <= r_out: L.set(u, y, w, PANE if d <= r_in else PDS[0])


def hut(v, x, z, d, hw, n, rise, kind, seed, nest=None, raised=0, loft=False):
    """Triangular hut: x, z = back end of the ridge, n = length, hw = half width on the ground, rise = levels for one block inwards."""
    L = Local(v, x, z, d, raised); skin = shingle(kind, seed)
    half = lambda y: round(hw - (y - 1) / rise)
    top = max(y for y in range(1, 30) if half(y) >= 1) + 1
    for w in range(n):                                                 # floor, and a dry stone footing for the raised ones
        for u in range(-hw, hw + 1):
            L.set(u, 0, w, SPR[0] if abs(u) < hw and 0 < w < n - 1 else (COB if rnd(x, u, w) < .5 else MCO)[0])
            for y in range(1, raised + 1): L.set(u, -y, w, (COB if rnd(x, u, w, y) < .6 else MCO)[0])
    for y in range(1, top + 1):
        h = half(y) if y < top else 0; up = half(y + 1) if y + 1 < top else 0
        for w in range(n):
            end = w in (0, n - 1); rib = w % 4 == 0 and 2 < w < n - 3
            for u in range(-h + 1, h): L.set(u, y, w, AIR)
            for s in (-1, 1):
                f = OAK if end or rib else skin(s, y, w); inn = 'west' if s > 0 else 'east'
                L.set(s * h, y, w, stair(f, inn) if up < h and h else f[0])
                if h - up > 1: L.set(s * (h - 1), y, w, f[0])
                if end or rib and y % 3 == 1:                          # frame and battens stand proud
                    if y + 1 < top: L.set(s * (h + 1), y, w, stair(OAK, inn) if half(y + 1) < h or not end else OAK[0])
            for g in (1, n - 2):                                       # gable walls, set back under the frame
                if w == g:
                    for u in range(-h + 1, h): L.set(u, y, w, (TB if y == 1 else AND if rnd(seed, y // 2, (u + 9) // 3, g) < .25 else SB)[0])   # grey coursed stone
    for w in range(n): L.set(0, top, w, log('dark_oak', 'z')); L.set(0, top + 1, w, slab(OAK)) if w % 4 else L.set(0, top + 1, w, OAK[0])
    L.set(0, top + 1, n - 1, stair(OAK, 'north')); L.set(0, top + 1, 0, stair(OAK, 'south'))
    # stone door frame under a deep lintel, round claustra windows in both gables
    F1, B1 = n - 2, 1
    for y in (1, 2):
        for u in (-1, 1): L.set(u, y, F1, PDS[0])
    door(v, *(lambda q: (q[0], raised + 1, q[1]))(L.at(0, F1)), TURN['north'][L.k])
    oculus(L, F1, 5, half, False)
    oculus(L, B1, 4, half, half(4) >= 3)
    if hw > 4: L.set(3, 2, F1, PANE); L.set(-3, 2, F1, PANE)
    if half(5) > 2:                                                    # the eave beam leaves the round window clear
        [L.set(s * u, 5, n - 1, log('dark_oak', 'x')) for s in (-1, 1) for u in range(2, half(5))]
        L.set(2, 4, n - 1, lamp(True))
    L.set(0, 0, n - 1, AND[0])
    if raised:
        for u in (-1, 0, 1):
            L.set(u, 0, n, stair(COB, 'north')); L.set(u, -1, n, COB[0]); [L.set(u, y, n, AIR) for y in range(1, 5)]
    # inside
    e = half(2) - 1; mid = n // 2                                      # nothing two blocks high may break the slope
    if raised or hw < 5 or not loft:
        for w in range(3, n - 2, 4):
            for u in range(-half(6) + 1, half(6)): L.set(u, 6, w, log('dark_oak', 'x'))
        L.hang(0, 4 if top > 9 else 3, mid)
    L.set(-e, 1, 2, M + 'green_bed[facing=north,part=head]' if seed % 2 else M + 'brown_bed[facing=north,part=head]'); L.set(-e, 1, 3, (M + 'green_bed' if seed % 2 else M + 'brown_bed') + '[facing=north,part=foot]')
    L.set(e, 1, 2, M + 'barrel[facing=up]'); L.set(e, 2, 2, lamp()); L.set(0, 1, 2, M + 'smoker[facing=south,lit=true]')
    L.set(-e, 1, n - 3, M + 'barrel[facing=up]'); L.set(e, 1, n - 3, M + ('loom[facing=west]' if seed % 2 else 'crafting_table'))
    if hw > 4:
        for w in (4, 5): L.set(e, 1, w, slab(OAK, 'top'))
        L.set(e - 1, 1, 5, stair(SPR, 'west')); L.set(e, 2, 5, M + 'white_candle[candles=3,lit=true]'); L.set(e, 2, 4, M + 'potted_fern')
        L.set(-e, 1, 5, M + 'composter[level=4]')
    if loft:
        for w in range(2, mid + 1):
            for u in range(-half(6) + 1, half(6)): L.set(u, 6, w, SPR[0] if w < mid else log('dark_oak', 'x'))
        for y in (3, 4, 5): L.set(1, y, B1, PDS[0]); L.set(-1, y, B1, PDS[0])      # a ladder does not hold on a pane: the window keeps its middle
        for y in range(1, 7): L.set(1, y, 2, M + 'ladder[facing=south]')
        L.set(0, 1, 2, AIR); L.set(-1, 1, 2, M + 'smoker[facing=south,lit=true]'); L.set(1, 7, 2, AIR)
        L.set(-half(7) + 1, 7, 2, M + 'hay_block[axis=z]'); L.set(-half(7) + 1, 7, 4, M + 'barrel[facing=up]'); L.set(half(7) - 1, 7, 4, M + 'white_wool'); L.set(-half(7) + 1, 8, 4, lamp())
        L.hang(0, 5, mid); L.hang(0, 6, n - 4)
    if nest is not None:                                               # crate on the ridge, lookout and mast
        for u in (-1, 0, 1):
            for w in range(nest - 1, nest + 2):
                if (u, w) == (0, nest): continue
                L.set(u, top + 1, w, stair(OAK, 'west' if u > 0 else 'east' if u < 0 else 'south' if w < nest else 'north', 'top') if u == 0 or w == nest else OAK[0])
                L.set(u, top + 2, w, M + 'dark_oak_fence')
        L.set(0, top + 1, nest, log()); L.set(0, top + 2, nest, log()); L.set(0, top + 3, nest, M + 'lightning_rod[facing=up]')
    return L


def boat(v, x, z, d, n, big=False, colour=RUST):
    """Open boat hauled up on the grass, bow = +w. The ground under it stays as it is."""
    L = Local(v, x, z, d); r = 2 if big else 1
    for w in range(n):
        q = min(r, (n - 1 - w) if w > n - 3 else r); lo = max(0, q - 1) if big else 0
        for u in range(-lo, lo + 1): L.set(u, 1, w, OAK[0] if big else slab(OAK))
        if not big: L.set(0, 2, w, AIR)
        for s in (-1, 1):
            f = 'west' if s > 0 else 'east'
            if q: L.set(s * q, 2 if big else 1, w, stair(colour if w % 3 else OAK, f, 'top'))
            if big and lo: L.set(s * lo, 1, w, stair(OAK, f, 'top'))
    y = 2 if big else 1
    for u in range(-r, r + 1): L.set(u, y, 0, stair(OAK, 'south', 'top') if abs(u) < r else OAK[0])
    if big:
        for w in range(1, n - 2):
            for u in range(-1, 2): L.set(u, 2, w, AIR)
        for w in (2, n - 4): [L.set(u, 2, w, slab(SPR, 'top')) for u in (-1, 0, 1)]
        for h in range(2, 9): L.set(0, h, n // 2, log('spruce') if h < 8 else M + 'spruce_fence')
        for u in range(-2, 3): L.set(u, 7, n // 2, log('spruce', 'x') if u else log('spruce'))
        for u in (-2, -1, 1, 2): L.set(u, 6, n // 2, M + ('green_wool' if abs(u) == 1 else 'white_wool'))
        L.set(1, 2, 1, M + 'barrel[facing=up]'); L.set(-1, 2, 1, M + 'barrel[facing=south]')
    else: L.set(0, 2, n // 2, slab(SPR)); L.set(0, 1, n // 2, SPR[0])
    L.set(0, y, n - 1, OAK[0]); L.set(0, y + 1, n - 1, stair(OAK, 'south')); L.set(0, y + 1, n, slab(OAK)) if big else None
    for s in (-1, 1):                                                  # props
        if big: L.set(s * 2, 1, 2, log('spruce')); L.set(s * 2, 1, n - 4, log('spruce'))


def rack(v, x, z, ax, n, h=4, load='fish'):
    """Drying rack: posts, two bars above the heads, fish or nets under them."""
    for i in range(n):
        for k in (0, 2):
            X, Z = (x + i, z + k) if ax == 'x' else (x + k, z + i)
            if i in (0, n - 1): v.fill(X, 1, Z, X, h - 1, Z, M + 'spruce_fence'); v.set(X, 0, Z, COB[0])
            v.set(X, h, Z, log('spruce', ax))
            if 0 < i < n - 1:
                if load == 'fish': v.set(X, h - 1, Z, M + 'pointed_dripstone[thickness=tip,vertical_direction=down]') if (i + k // 2) % 2 else None
                elif k == 0: v.set(X, h - 1, Z, M + 'cobweb'); v.set(X, h - 2, Z, M + 'cobweb') if i % 3 else None
        X, Z = (x + i, z + 1) if ax == 'x' else (x + 1, z + i)
        if i in (0, n - 1): v.set(X, h, Z, log('spruce', 'z' if ax == 'x' else 'x'))


def caladan_hamlet():
    v = V()
    huts = [(-1, -20, 'south', 5, 12, 2.6, 'rust', 1), (-21, -6, 'east', 5, 10, 2.2, 'verdigris', 2), (19, -9, 'west', 4, 8, 1.7, 'lichen', 3), (20, 4, 'west', 5, 10, 2.2, 'rust', 4),
            (-21, 7, 'east', 4, 9, 1.8, 'rust', 5), (-6, 21, 'north', 4, 8, 2.4, 'verdigris', 6), (8, 21, 'north', 5, 9, 2.0, 'lichen', 7), (13, -21, 'south', 4, 7, 1.6, 'rust', 8)]
    # ---------------- lanes: worn paths from the well to every door, with a ragged edge
    lanes = [((0, 0), (-1, -7)), ((0, 0), (-10, -5)), ((-10, -5), (-10, -6)), ((0, 0), (10, -6)), ((10, -6), (10, -9)), ((0, 0), (9, 3)), ((9, 3), (9, 4)), ((0, 0), (-9, 6)), ((-9, 6), (-11, 7)),
             ((0, 0), (-3, 8)), ((-3, 8), (-6, 12)), ((-3, 8), (3, 9)), ((3, 9), (8, 11)), ((10, -9), (13, -13)), ((-10, -6), (-12, -14)), ((-9, 6), (-13, 14)), ((9, 3), (16, 11)), ((-12, -14), (-16, -17))]
    for x in range(-22, 23):
        for z in range(-22, 23):
            d = math.hypot(x, z) - 3.4
            for (a, b), (c, e) in lanes:
                t = max(0, min(1, ((x - a) * (c - a) + (z - b) * (e - b)) / max(1, (c - a) ** 2 + (e - b) ** 2))); d = min(d, math.hypot(x - a - t * (c - a), z - b - t * (e - b)))
            d += (noise(x, z, 2.5, 51) - .5) * 2.2
            if d > 1.7: continue
            q = rnd(x, z, 52); v.set(x, 0, z, M + 'dirt_path' if q < .62 else M + 'coarse_dirt' if q < .74 else COB[0] if q < .86 else MCO[0])
            for y in range(1, 6): v.put(x, y, z, AIR)
    # ---------------- huts
    A = hut(v, *huts[0], nest=8, loft=True); B = hut(v, *huts[1], nest=6); C = hut(v, *huts[2], raised=1); D = hut(v, *huts[3], nest=3)
    hut(v, *huts[4]); hut(v, *huts[5], nest=3); hut(v, *huts[6], raised=1); hut(v, *huts[7])
    A.chest(4, 1, 6, 'west'); B.chest(4, 1, 6, 'west'); D.chest(4, 1, 6, 'west')
    # ---------------- the well under its little roof
    for x in range(-1, 2):
        for z in range(-1, 2): v.set(x, 0, z, COB[0]); v.set(x, 1, z, M + 'water[level=0]' if x == z == 0 else MCO[0] if (x + z) % 2 else SB[0])
    for x, z in ((-1, 0), (1, 0)): v.fill(x, 2, z, x, 4, z, log('spruce')); v.set(x, 5, z, log('dark_oak', 'x'))
    for x, z in ((-1, -1), (1, -1), (-1, 1), (1, 1), (0, -1), (0, 1)): v.set(x, 2, z, slab(COB))
    v.set(0, 5, 0, log('dark_oak', 'x')); v.set(0, 4, 0, chain()); v.set(0, 3, 0, M + 'cauldron')
    for x in range(-2, 3):
        v.set(x, 5, -1, stair(DT, 'south')); v.set(x, 5, 1, stair(DT, 'north')); v.set(x, 6, 0, slab(DT))
        if abs(x) == 2: v.set(x, 5, 0, log('dark_oak', 'x'))
    v.set(2, 4, 0, lamp(True)); v.set(-2, 4, 0, lamp(True))
    # ---------------- smokehouse
    sx, sz = -13, -18
    for x in range(-2, 3):
        for z in range(-2, 3):
            v.set(sx + x, 0, sz + z, COB[0]); e = abs(x) == 2 or abs(z) == 2
            for y in range(1, 5): v.set(sx + x, y, sz + z, (MCO[0] if y == 1 else PDS[0] if abs(x) == abs(z) == 2 else SB[0]) if e else AIR)
    for i in range(4):
        for z in range(-3, 4):
            for s in (-1, 1):
                if i < 3: v.set(sx + s * (3 - i), 4 + i, sz + z, stair(DT if rnd(i, z, s, 53) < .75 else CDS, 'west' if s > 0 else 'east'))
                if 0 < i < 3 and abs(z) == 2:
                    for u in range(-(2 - i), 3 - i): v.set(sx + u, 4 + i, sz + z, SB[0])
        if i == 3: [v.set(sx, 6, sz + z, DT[0]) or v.set(sx, 7, sz + z, slab(DT)) for z in range(-3, 4)]
    for z in (-1, 0, 1):
        for x in (-1, 0, 1): v.set(sx + x, 5, sz + z, AIR)
        v.set(sx - 1, 4, sz + z, log('spruce', 'z')); v.set(sx + 1, 4, sz + z, log('spruce', 'z')); v.set(sx - 1, 3, sz + z, M + 'pointed_dripstone[thickness=tip,vertical_direction=down]'); v.set(sx + 1, 3, sz + z, M + 'pointed_dripstone[thickness=tip,vertical_direction=down]')
    v.set(sx, 1, sz - 1, M + 'campfire[facing=south,lit=true,signal_fire=false]'); v.set(sx, 5, sz, lamp(True)); door(v, sx, 1, sz + 2, 'north'); v.set(sx, 3, sz + 2, PANE)
    v.fill(sx - 1, 5, sz - 3, sx, 9, sz - 3, SB[0]); v.fill(sx - 1, 0, sz - 3, sx, 4, sz - 3, COB[0]); v.set(sx, 10, sz - 3, M + 'campfire[facing=south,lit=true,signal_fire=false]'); v.set(sx - 1, 10, sz - 3, slab(COB))
    v.set(sx + 3, 1, sz, log('spruce', 'z', False)); v.set(sx + 3, 1, sz + 1, log('spruce', 'z', False)); v.set(sx + 3, 2, sz, log('spruce', 'z', False)); v.set(sx + 3, 1, sz - 1, log('spruce', 'z', False))
    for dz in (-1, 0, 1):                                              # round claustra window on the lane side
        for y in (2, 3, 4):
            v.set(sx + 2, y, sz + dz, PDS[0] if dz and y != 3 else PANE)
    # ---------------- racks, boats, plots, trees
    rack(v, -8, 0, 'x', 5); rack(v, 3, 4, 'x', 6, 5, 'net'); rack(v, 5, -13, 'z', 6); rack(v, -1, 13, 'z', 6, 5, 'net')
    boat(v, 18, 12, 'south', 9, big=True); boat(v, -18, 14, 'south', 6, colour=VERD); boat(v, -14, 21, 'north', 6); boat(v, 2, -4, 'east', 5, colour=VERD)
    def plot(x1, z1, x2, z2, crops):
        for x in range(x1, x2 + 1):
            for z in range(z1, z2 + 1):
                rim = x in (x1, x2) or z in (z1, z2)
                if rim and x in (x1, x2) and z in (z1, z2): v.set(x, 0, z, COB[0]); v.set(x, 1, z, log('spruce')); continue
                if rim: v.set(x, 1, z, slab(SPR) if (x + z) % 5 else MCO[2] + '[type=bottom]'); v.set(x, 0, z, M + 'coarse_dirt'); continue
                if x == (x1 + x2) // 2 and z == (z1 + z2) // 2: v.set(x, 0, z, M + 'water[level=0]'); v.set(x, 1, z, M + 'lily_pad'); continue
                c = crops[(x - x1) % len(crops)]; v.set(x, 0, z, M + 'farmland[moisture=7]'); v.set(x, 1, z, f'{M}{c}[age={3 if c == "beetroots" else 5 + int(rnd(x, z) * 3)}]')
    plot(18, -22, 22, -15, ('carrots', 'beetroots')); plot(-22, -21, -18, -14, ('potatoes', 'wheat'))
    def tree(x, z, h, r):
        v.set(x, 0, z, M + 'dirt')
        for y in range(1, h): v.set(x, y, z, log('spruce', 'y', False))
        for y in range(3, h + 2):
            q = 0 if y > h - 1 else r - ((y - 3) * r / (h - 3)) + (.7 if y % 2 else -.1)
            for i in range(-3, 4):
                for k in range(-3, 4):
                    if math.hypot(i, k) <= max(.4, q) and (i == k == 0 or rnd(i, k, y, x) < .93): v.put(x + i, y, z + k, M + 'spruce' + LEAF)
    tree(19, -2, 11, 2.6); tree(1, 20, 12, 2.8); tree(-19, 1, 9, 2.4); tree(-7, -14, 10, 2.5)
    for x, z in ((3, 0), (-4, 3), (9, -1), (-9, 9), (11, 10)):          # lamp posts, barrels
        v.set(x, 0, z, COB[0]); v.fill(x, 1, z, x, 2, z, M + 'spruce_fence'); v.set(x, 3, z, lamp())
    for x, z in ((-9, -2), (6, 8), (-4, -6), (9, 0), (-10, 11)): v.set(x, 0, z, COB[0]); v.set(x, 1, z, M + 'barrel[facing=up]')
    v.mark(0, 1, 3, 'caladan_hameau')
    for x, z in ((-3, -2), (4, -1), (-3, 9), (10, 7), (-9, 5), (-1, -14)): v.mark(x, 1, z, 'caladan_pecheur')
    v.mark(3, 1, 2, 'atreides', 'atreides_g')
    structlib.tight_windows(v.b, FULL)
    return v


MAKERS = {'caladan_keep': caladan_keep, 'caladan_hamlet': caladan_hamlet}
if __name__ == '__main__':
    for n in sys.argv[2:] or MAKERS: MAKERS[n]().save(n)
