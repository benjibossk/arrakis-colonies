"""The Hollow Ridge (file `sietch.nbt`): an original cave refuge inside a weathered desert ridge.
Usage: python -X utf8 tools/place_sietch.py [outdir] [sietch]
From outside only rock: crests, strata, clefts, drifted sand, a narrow crack to the south, another to the north-west.
Inside: keel-vaulted assembly hall under a long roof slit, stepped cistern, lamp gallery, sparring floor, sleeping cells, workshop.
x east, z south. y=0 is the floor layer and sits one block above the terrain (start_height 0)."""
import sys, zlib, math
import numpy as np, structlib
from voxkit import V, fam, AIR
M = 'minecraft:'
MUD = fam(M + 'packed_mud', M + 'mud_brick_stairs', M + 'mud_brick_slab'); DRIP = fam(M + 'dripstone_block', 'create:cut_dripstone_stairs', 'create:cut_dripstone_slab')
OCH = fam('create:cut_ochrum'); TERRA = fam(M + 'terracotta', M + 'polished_granite_stairs', M + 'polished_granite_slab')
SCO = fam(M + 'brown_terracotta', 'create:cut_scoria_stairs', 'create:cut_scoria_slab'); SMO = fam(M + 'smooth_sandstone')
CUT = fam('create:polished_cut_ochrum')
BANDS = [TERRA, TERRA, TERRA, MUD, MUD, OCH, OCH, OCH, OCH, MUD, MUD, DRIP, TERRA, TERRA, TERRA, SCO, MUD, OCH, OCH, OCH]
LAY, GLYPH = 'create:layered_ochrum', 'create:ochrum_pillar[axis=y]'; GRATE = M + 'waxed_exposed_copper_grate'
LAN, HANG = M + 'lantern[hanging=false]', M + 'lantern[hanging=true]'
CAND = lambda n: M + f'candle[candles={n},lit=true]'
S = 71


# ---------- noise ----------
def rnd2(i, j, seed):
    n = (i.astype(np.int64) * 374761393 + j.astype(np.int64) * 668265263 + seed * 982451653) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535
def noise(x, z, seed):
    i, j = np.floor(x), np.floor(z); u, w = x - i, z - j; u, w = u * u * (3 - 2 * u), w * w * (3 - 2 * w)
    return ((rnd2(i, j, seed) * (1 - u) + rnd2(i + 1, j, seed) * u) * (1 - w) + (rnd2(i, j + 1, seed) * (1 - u) + rnd2(i + 1, j + 1, seed) * u) * w) * 2 - 1
def r1(*k): return zlib.crc32(repr(k).encode()) / 0xffffffff


# ---------- rock ----------
#        cx  cz  rx  rz  turn  height  power (high = steep wall and flat top)
LOBES = [(46, 20, 22, 14.5, 12, 27, 6), (42, 15, 13, 7.5, 14, 37, 7), (55, 21, 7, 6.5, 12, 32, 7), (18, 24, 16.5, 12, 12, 20, 6), (13, 21, 8, 6.5, 12, 27, 7),
         (32, 38, 23, 13, 12, 20, 6), (24, 34, 6, 4.5, 12, 24, 7), (14, 51, 12, 11, 12, 12, 5), (9, 47, 4.5, 6, 12, 18, 6), (56, 46, 12.5, 12, 12, 14, 5), (61, 41, 5.5, 7, 12, 22, 6),
         (36, 54, 17, 9, 0, 14, 5), (45, 55, 6, 5, 12, 19, 6), (61, 10, 7, 6, 12, 16, 5), (66, 61, 3.4, 2.6, 30, 7, 3), (5, 65, 3, 2.4, -20, 5, 3), (52, 64, 3, 2.4, 10, 5, 3)]
def joint(X, Z):
    """Upright blocks between the cracks of the rock: each has its own height and stands a little in or out."""
    a = X * .978 + Z * .208 + noise(X / 6, Z / 6, 41) * 1.6; b = Z * .978 - X * .208 + noise(X / 6, Z / 6, 42) * 1.6
    j = np.floor(b / 5.); i = np.floor((a + 3.1 * (j % 2)) / 6.5)
    return rnd2(i, j, 77)
def rock(X, Y, Z):
    rough = noise(X / 7, Z / 7, 3) * .11 + noise(X / 3, Z / 3, 4) * .055
    jt = joint(X, Z); cleft = np.clip(.09 - np.abs(noise(X / 11, Z / 11, 9)), 0, 1) * 1.7          # vertical cracks
    tone = np.array([0, .02, -.01, 0, .03, -.05, .03, .04, .03, -.02, 0, .03, .02, -.06, .02, .03, .04, .03, -.03, 0])
    ledge = tone[np.floor(Y + bend(X, Z)).astype(int) % len(BANDS)]             # hard beds stand out, soft beds recede
    out = np.full(X.shape, 99.)
    for cx, cz, rx, rz, a, h, p in LOBES:
        a = math.radians(a); u, w = (X - cx) * math.cos(a) + (Z - cz) * math.sin(a), (Z - cz) * math.cos(a) - (X - cx) * math.sin(a)
        t = np.clip(Y / (h * (.74 + .34 * jt + .07 * noise(X / 3, Z / 3, 17))), 0, 1.2)
        out = np.minimum(out, (np.hypot(u / rx, w / rz) + rough + cleft - ledge + (jt - .5) * .13 - (1 - .15 * t - .36 * t ** p) - .035 * np.clip(4 - Y, 0, 4)) * min(rx, rz) + 40 * (t >= 1))
    edge = np.minimum.reduce([X, Z, S - X, S - Z])                              # ragged margin: never cut straight by the frame
    return np.maximum(out, 3.2 + noise(X / 4, Z / 4, 51) * 1.8 - edge)
def bend(X, Z): return X * .07 + Z * .045 + noise(X / 13, Z / 13, 5) * 1.3
def pal(x, y, z): return BANDS[int(math.floor(y + .5 + float(bend(np.array([x + .5]), np.array([z + .5]))[0]))) % len(BANDS)]


# ---------- voids (negative inside) ----------
def B(x1, y1, z1, x2, y2, z2):
    """Block coordinates, both ends included."""
    return lambda X, Y, Z: np.maximum.reduce([x1 - X, X - x2 - 1, y1 - Y, Y - y2 - 1, z1 - Z, Z - z2 - 1])
def arch(x1, y1, z1, x2, y2, z2, axis='x', rise=3.):
    """Box whose top is a pointed vault along the axis."""
    def f(X, Y, Z):
        a, lo, hi = (Z, z1, z2 + 1) if axis == 'x' else (X, x1, x2 + 1)
        d = np.abs(a - (lo + hi) / 2) / ((hi - lo) / 2)
        return np.maximum(B(x1, y1, z1, x2, y2, z2)(X, Y, Z), Y - (y2 + 1 - rise * d ** 1.6))
    return f
def crack(pts, w, h, lean=0.):
    """Winding cleft on the ground floor: narrow, closing towards the top."""
    def f(X, Y, Z):
        d = np.full(X.shape, 99.); Xs = X - lean * (Y - 1)
        for (a, b), (c, e) in zip(pts, pts[1:]):
            L = (c - a) ** 2 + (e - b) ** 2; t = np.clip(((Xs - a) * (c - a) + (Z - b) * (e - b)) / L, 0, 1)
            d = np.minimum(d, np.hypot(Xs - a - t * (c - a), Z - b - t * (e - b)))
        return np.maximum.reduce([d - w * (1 - .75 * np.clip((Y - 3.4) / (h - 3), 0, 1)), 1 - Y, Y - 1 - h])
    return f
def lens(x): return 9.2 * (1 - ((x - 31.5) / 16.5) ** 2)
def hall(X, Y, Z):
    rib = np.where((np.floor(X) % 5 == 1) & (Y > 3), .9, 0)
    w = np.clip(lens(X), 0, 99) * (1 - np.clip((Y - 1) / 15.5, 0, 1) ** 1.7) - rib
    return np.maximum.reduce([np.abs(Z - 38.5) - w, 1 - Y, Y - 16, (np.abs(X - 31.5) - 16)])
WX, WZ = 50, 19      # centre of the cistern
def well(X, Y, Z):
    c = np.maximum(np.abs(X - WX - .5), np.abs(Z - WZ - .5)); d = (np.abs(X - WX - .5) + np.abs(Z - WZ - .5)) * .7071
    r = 11.5 - np.clip(Y - 12, 0, 99) * 1.05
    return np.maximum.reduce([c - r, d - (13.6 - np.clip(Y - 11, 0, 99) * .9), 1 - Y, Y - 21])
def arena(X, Y, Z):
    a, b = np.abs(X - 13.5), np.abs(Z - 52.5); r = 6.6 - np.clip(Y - 4.5, 0, 99) ** 1.5 * .55
    return np.maximum.reduce([a - r, (a * .5 + b * .866) - r, 1 - Y, Y - 9])
CELLS = [24, 29, 34, 39, 44]
ROOMS = [hall, well, arena, arch(9, 1, 20, 36, 12, 24, 'x', 4), arch(54, 1, 42, 63, 6, 52, 'z', 2.5), arch(22, 7, 47, 52, 10, 48, 'x', 1.4), B(32, 1, 52, 35, 4, 54), B(49, 1, 37, 53, 5, 39)]
ROOMS += [arch(x, 7, 51, x + 3, 9, 54, 'z', 1.2) for x in CELLS]
STEPS = [(51 - 1, 2 + i, 36 - i, 52, 5 + i, 36 - i) for i in range(6)] + [(50, 2 + i, 40 + i, 52, 5 + i, 40 + i) for i in range(6)]
WAYS = [B(*s) for s in STEPS] + [B(50, 7, 30, 52, 9, 31), B(50, 7, 45, 52, 10, 48), B(45, 1, 37, 49, 4, 39), crack([(53, 38.5), (58.5, 39), (58.5, 43)], 1.6, 4.5), B(33, 1, 44, 34, 3, 57),
        crack([(24.5, 23), (25.5, 27.5), (25.5, 33)], 1.6, 5), crack([(18, 38.5), (13.5, 41), (13.5, 47)], 1.5, 5), B(5, 1, 21, 9, 3, 22), B(35, 7, 21, 39, 9, 23)] + [B(x + 1, 7, 49, x + 2, 8, 50) for x in CELLS]
MAIN, BACK = crack([(27.5, 73), (28.5, 63.5), (34, 60.5), (34, 56.5)], 1.55, 9, .1), crack([(6, 22), (4.2, 16.5), (-3, 13)], 1.5, 7, -.08)
def slit(X, Y, Z):
    bridge = (np.abs((X - 23) % 6 - 3) < .8) & (np.abs(Y - 19.5) < 1.5)
    return np.maximum.reduce([np.abs(Z - 38.5 - (Y - 12) * .12) - 1.1, np.abs(X - 31.5) - 8.5 + np.clip(Y - 14, 0, 99) * .15, 11 - Y]) + 9 * bridge
def cleft(X, Y, Z): return np.maximum.reduce([np.abs(X - 50.5 - (Z - 19.5) * .3) - 1.2, np.abs(Z - 20 - np.clip(Y - 17, 0, 99) * .75) - 3.2, 16 - Y])   # slanted light over the water
def holes(X, Y, Z):
    out = np.full(X.shape, 99.)
    for i, x in enumerate(CELLS): out = np.minimum(out, np.maximum(np.hypot((X - x - 2) / 1.0, (Y - 8.6 - (i % 2) * .4) / 1.25) - 1, np.maximum(54 - Z, Z - 68)))
    for y, z, x in ((9, 45, 61), (14, 14, 58)): out = np.minimum(out, np.maximum(np.hypot((Z - z) / 1., (Y - y) / 1.3) - 1, x - X))
    return np.minimum(out, np.maximum(np.hypot(X - 13.5, (Y - 6.5) / 1.4) - 1, 56 - Z))
def many(fs): return lambda X, Y, Z: np.minimum.reduce([f(X, Y, Z) for f in fs])


def sietch():
    v = V(); rooms, ways = many(ROOMS), many(WAYS); cracks = many([MAIN, BACK]); light = many([slit, cleft, holes]); void = many([rooms, ways, cracks, light])
    def body(X, Y, Z):
        n = noise(X / 4, Z / 4, 21)
        return np.minimum(rock(X, Y, Z), np.minimum(rooms(X, Y, Z), ways(X, Y, Z)) - 2.4 - n * .8)
    BD = (0, 0, 0, S - 1, 43, S - 1)
    v.sculpt(lambda X, Y, Z: np.maximum(body(X, Y, Z), -void(X, Y, Z)), BD, pal)
    g = [np.arange(n) + .5 for n in (S, 44, S)]; G = np.meshgrid(*g, indexing='ij')
    BODY, VOID, INN = body(*G) < 0, void(*G) < 0, np.minimum(rooms(*G), ways(*G)) < 0
    for x, y, z in zip(*np.nonzero(BODY & VOID)): v.b.setdefault((int(x), int(y), int(z)), AIR)
    inn = lambda x, y, z: 0 <= x < S and 0 <= z < S and 0 <= y < 44 and bool(INN[x, y, z])
    foot = BODY[:, 1, :] | BODY[:, 0, :]
    N4 = ((1, 0), (-1, 0), (0, 1), (0, -1))

    # ---- carved walls: one warm earth, tooled in level courses, a darker dado, a band of signs, mud vaults ----
    for (x, y, z), st in list(v.b.items()):
        if st == AIR or y == 0 or not any(inn(x + i, y + j, z + k) for i, j, k in ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1), (0, -1, 0))): continue
        side = any(inn(x + i, y, z + k) for i, k in N4)
        if '[' in st:                                                      # bevels follow the colour of their course
            f = MUD if y > 9 or not side else OCH; v.b[(x, y, z)] = f[1 if '_stairs' in st else 2] + st[st.index('['):]; continue
        v.b[(x, y, z)] = wall(x, y, z) if side else MUD[0]
    # ---- floors ----
    for x in range(S):
        for z in range(S):
            for y in (1, 7):
                if inn(x, y, z) and not inn(x, y - 1, z): v.set(x, y - 1, z, (OCH[0], M + 'packed_mud')[int(r1(x // 2, y, z // 2) * 1.3)])

    hall_in(v, inn); cistern(v); gallery(v); sparring(v); cells(v); workshop(v); passages(v); windtrap(v); carvings(v); outside(v, foot)
    # people: the elder first, then the inhabitants
    v.mark(24, 1, 38, 'fremen', 'fremen_chef')
    for p in ((29, 1, 41), (52, 7, 29), (43, 1, 38), (20, 1, 22), (13, 1, 52), (57, 1, 46), (36, 7, 48), (33, 1, 53)): v.mark(*p, 'fremen', 'fremen_g')
    return v


def wall(x, y, z):
    if y == 1: return TERRA[0]
    if y in (5, 13) and 16 <= x <= 47 and 28 <= z <= 48 or y == 6 and z < 27 and x < 38 or y == 11 and x > 37 and z < 32: return GLYPH
    return MUD[0] if y > 13 else LAY if y % 3 == 0 else OCH[0]
def stair(f, d, half='bottom'): return f'{f[1]}[facing={d},half={half}]'
def hall_in(v, inn):
    for x in range(16, 48):
        w = lens(x + .5)
        for z in range(28, 49):
            d = abs(z - 38)
            if not inn(x, 1, z): continue
            band = (x + d) % 6                                             # chevrons pointing to the dais
            v.set(x, 0, z, SCO[0] if band == 0 else TERRA[0] if band in (1, 5) else OCH[0])
            if x in (24, 25, 26, 33, 34) and (z < 38) == (x < 30) or x in (32, 35) and z > 38: continue      # the ways in stay flat
            if w > 5 and d > w - 1.9: v.set(x, 1, z, CUT[0]); v.set(x, 2, z, CUT[0] if x % 5 else MUD[0])
            elif w > 5 and d > w - 3.3: v.set(x, 1, z, stair(CUT, 'south' if z > 38 else 'north'))
    for x in range(28, 42):                                                # water rill in the axis, below the floor line
        v.set(x, 0, 38, M + 'water' if x < 41 else M + 'chiseled_sandstone')
        if x % 4 == 0:
            for z in (37, 39): v.set(x, 0, z, M + 'chiseled_sandstone')
    for x in (28, 32, 36, 40):
        for z in (36, 40): v.set(x, 1, z, M + 'sandstone_wall'); v.set(x, 2, z, LAN)
    for x in (18, 19, 20, 21):                                             # dais and carved seat
        for z in range(36, 41): v.put(x, 1, z, CUT[0])
    for z in range(36, 41): v.set(22, 1, z, stair(CUT, 'west'))
    v.set(19, 2, 38, stair(SCO, 'west')); v.set(18, 2, 38, SCO[0]); v.set(18, 3, 38, SCO[0]); v.set(18, 4, 38, M + 'chiseled_sandstone')
    for z in (37, 39): v.set(18, 2, z, SCO[0]); v.set(18, 3, z, LAN)
    for z in (37, 38, 39): v.set(20, 2, z, M + ('red_carpet' if z != 38 else 'white_carpet'))
    for x, z in ((27, 32), (30, 31), (37, 32), (28, 45), (38, 44)):        # cushions on the tiers
        if v.get(x, 2, z) == AIR and '_stairs' not in v.get(x, 1, z) and v.get(x, 1, z) != AIR: v.set(x, 2, z, M + ('orange', 'red', 'brown')[(x + z) % 3] + '_carpet')


def cistern(v):
    for x in range(WX - 11, WX + 12):
        for z in range(WZ - 11, WZ + 12):
            c = max(abs(x - WX), abs(z - WZ)); a = min(abs(x - WX), abs(z - WZ)); top = 0
            if c > 11 or v.get(x, 8, z) != AIR: continue
            if c <= 3: v.set(x, 0, z, M + 'sea_lantern' if (abs(x - WX), abs(z - WZ)) in ((2, 2), (0, 0)) else M + 'blue_terracotta'); v.set(x, 1, z, M + 'water'); continue
            h = min(6, max(1, c - 3 - (1 if a % 4 >= 2 and 4 < c < 9 else 0)))   # zigzag relief on the flights
            for y in range(0, h + 1): v.set(x, y, z, (MUD, OCH, OCH, TERRA, OCH, OCH, OCH)[y][0])
            for y in range(h + 1, 8): v.set(x, y, z, AIR)
            if c == 9 and a % 3 == 0: v.set(x, 6, z, TERRA[0])
            if a == 0 and 5 <= c <= 8:                                     # straight flight in the middle of each side
                d = ('east' if x > WX else 'west') if abs(x - WX) == c else ('south' if z > WZ else 'north')
                v.set(x, h, z, stair(CUT, d))
            if a == c and c in (4, 6, 8): v.set(x, h + 1, z, LAN)
    for i in (-1, 1):
        for k in (-1, 1):                                                  # four tapering piers
            for y in range(7, 17):
                if v.get(WX + 8 * i, y, WZ + 8 * k) == AIR: v.set(WX + 8 * i, y, WZ + 8 * k, (TERRA, OCH, OCH, CUT)[y % 4][0])
            v.set(WX + 8 * i, 7, WZ + 8 * k, M + 'chiseled_sandstone'); v.rm(WX + 8 * i, 99, 0)
    for x, z in ((WX - 10, WZ - 3), (WX - 10, WZ + 5), (WX + 10, WZ - 4), (WX + 10, WZ + 4), (WX - 4, WZ - 10), (WX + 4, WZ - 10)):
        v.set(x, 7, z, M + 'decorated_pot'); v.set(x, 7, z + 1, LAN)
    v.chest(WX, 7, WZ - 10, 'south', 'sietch')


def gallery(v):
    n = 0
    def niche(x, y, z, dx, dz):
        q = (x, y - 1, z)
        if v.get(x, y, z) in (None, AIR) or v.get(x + dx, y, z + dz) in (None, AIR): return 0
        v.set(x + dx, y, z + dz, TERRA[0]); v.set(*q, v.get(*q) if '[' not in v.get(*q) and v.get(*q) != AIR else OCH[0])
        v.set(x, y, z, CAND(1 + int(r1(x, y, z) * 4))); return 1
    for x in range(9, 37):
        for y in range(2, 12):
            if (x + y) % 2: continue
            if v.get(x, y, 20) == AIR: n += niche(x, y, 19, 0, -1)          # the long north wall: a lattice of lamps
            if v.get(x, y, 24) == AIR and not 21 <= x <= 28 and y < 9: n += niche(x, y, 25, 0, 1)
    for z in range(20, 25):
        for y in range(4, 11):
            if (z + y) % 2 == 0 and v.get(9, y, z) == AIR: n += niche(8, y, z, -1, 0)
    print('  lamp niches', n)
    for x in range(9, 37):
        for z in (21, 22, 23): v.set(x, 0, z, TERRA[0] if (x + abs(z - 22)) % 4 == 0 else OCH[0])
    for z in range(20, 25):                                                # balcony at the level of the cistern
        for x in (34, 35, 36):
            if v.get(x, 6, z) == AIR: v.set(x, 6, z, CUT[2] + '[type=top]')
        if v.get(34, 7, z) == AIR: v.set(34, 7, z, M + 'sandstone_wall')


def sparring(v):
    for x in range(6, 21):
        for z in range(45, 61):
            a, b = abs(x - 13), abs(z - 52); d = max(a, a * .5 + b * .866)
            if v.get(x, 1, z) != AIR: continue
            v.set(x, 0, z, TERRA[0] if d < 1.2 else M + 'sand' if d < 4 else SCO[0] if d < 5 else OCH[0])
            if d >= 5.2 and z > 47: v.set(x, 1, z, CUT[2] + '[type=bottom]')
    for x, z in ((8, 50), (18, 50), (8, 54), (18, 54)):
        if v.get(x, 1, z) != AIR: v.set(x, 1, z, CUT[0]); v.set(x, 2, z, LAN)
    for x, z in ((9, 57), (17, 57), (13, 46), (7, 52), (19, 52)):          # lamps along the ledge
        if v.get(x, 1, z) not in (None, AIR) and v.get(x, 2, z) == AIR: v.set(x, 1, z, CUT[0]); v.set(x, 2, z, LAN)
    v.set(13, 1, 58, M + 'target'); v.set(13, 2, 58, M + 'target'); v.set(11, 1, 58, M + 'grindstone[face=floor,facing=north]'); v.set(15, 1, 58, M + 'smithing_table')


def cells(v):
    rug = ('red', 'orange', 'white', 'brown', 'red')
    for i, x in enumerate(CELLS):
        a, b = (x, x + 3) if i % 2 else (x + 3, x)
        v.set(a, 7, 54, M + f'{rug[i]}_bed[facing=south,part=head]'); v.set(a, 7, 53, M + f'{rug[i]}_bed[facing=south,part=foot]')
        v.set(b, 7, 54, M + 'barrel[facing=up]'); v.set(b, 8, 54, LAN)
        v.set(b, 7, 52, (M + 'decorated_pot', M + 'crafting_table', M + 'loom[facing=north]')[i % 3])
        v.set(x + 1, 7, 52, M + f'{rug[i]}_carpet'); v.set(x + 2, 7, 52, M + f'{rug[i]}_carpet')
        for q in (x, x + 3): v.set(q, 8, 50, M + 'candle[candles=2,lit=true]'); v.set(q, 7, 50, SMO[0]); v.set(q, 8, 49, AIR)
    v.chest(CELLS[4] + 3, 7, 51, 'west', 'sietch')


def workshop(v):
    for x in range(54, 64):
        for z in range(42, 53): v.set(x, 0, z, SCO[0] if (x + z) % 4 == 0 else MUD[0])
    for z, bl in ((43, 'loom[facing=west]'), (44, 'loom[facing=west]'), (45, 'orange_wool'), (46, 'light_blue_wool'), (47, 'loom[facing=west]'), (49, 'cartography_table'), (50, 'stonecutter[facing=west]')): v.set(63, 1, z, M + bl)
    v.set(63, 2, 45, M + 'white_wool'); v.set(63, 2, 46, LAN)
    for x in (55, 57, 59):                                                 # stills: heater, cauldron, copper hood and pipe
        v.set(x, 1, 52, M + 'water_cauldron[level=3]'); v.set(x + 1, 1, 52, CUT[0]); v.set(x + 1, 2, 52, M + 'brewing_stand')
        v.set(x, 3, 52, M + 'waxed_cut_copper')
        for y in (4, 5): v.set(x, y, 52, M + 'waxed_copper_block')
    for x in range(55, 61): v.set(x, 4, 52, M + 'waxed_cut_copper')
    for z in (47, 48, 49): v.set(58, 1, z, CUT[0] if z != 48 else M + 'smithing_table')
    v.set(58, 2, 47, LAN); v.set(58, 2, 49, M + 'flower_pot')
    for z in (44, 45, 46): v.set(54, 1, z, M + 'barrel[facing=east]')
    v.set(54, 2, 45, LAN); v.chest(54, 1, 49, 'east', 'sietch')


def passages(v):
    for i in range(6):
        for x in (50, 51, 52): v.set(x, 1 + i, 36 - i, stair(CUT, 'north')); v.set(x, 1 + i, 40 + i, stair(CUT, 'south'))
    for x, z, h in ((33, 55, 'left'), (34, 55, 'right'), (33, 51, 'left'), (34, 51, 'right')):      # two doors and a dry room: the moisture lock
        for y, p in ((1, 'lower'), (2, 'upper')): v.set(x, y, z, M + f'waxed_oxidized_copper_door[facing=north,half={p},hinge={h}]')
        v.set(x, 3, z, M + 'waxed_oxidized_cut_copper'); v.set(x, 0, z, CUT[0])
    for z, h in ((21, 'right'), (22, 'left')):
        for y, p in ((1, 'lower'), (2, 'upper')): v.set(7, y, z, M + f'waxed_oxidized_copper_door[facing=east,half={p},hinge={h}]')
        v.set(7, 3, z, M + 'waxed_oxidized_cut_copper')
    for x in (32, 35): v.set(x, 1, 54, M + 'barrel[facing=up]'); v.set(x, 2, 54, LAN)
    for x, y, z in ((32, 2, 48), (35, 2, 58), (51, 3, 39), (49, 3, 36), (12, 2, 44), (15, 2, 44), (27, 2, 27), (56, 2, 37), (56, 2, 41), (22, 8, 46), (30, 8, 46), (39, 8, 46), (46, 8, 46), (53, 9, 46), (49, 9, 31), (26, 2, 65), (5, 2, 19)):
        if v.get(x, y, z) not in (None, AIR): v.set(x, y, z, LAN); v.set(x, y - 1, z, CUT[0])


def windtrap(v):
    """Copper louvres in a notch between two fins of rock, on the shoulder above the stills; a pipe runs down to them."""
    solid = lambda x, y, z: v.get(x, y, z) not in (None, AIR)
    top = lambda x, z: max([y for y in range(44) if solid(x, y, z)] or [0])
    y0 = min(top(x, z) for x in (53, 54) for z in range(46, 51)); y1 = y0 + 6
    for x in range(53, 60):
        for z in range(45, 52):
            lim = y1 - (z in (45, 51)) * (1 + int(r1(x, z) * 3)) - max(0, 55 - x) * 2 - (x == 59) * int(r1(z, x) * 3)
            for y in range(y0 - 1, y1 + 1):
                if 46 <= z <= 50 and x < 58 and y > y0:
                    if x == 57: v.set(x, y, z, M + 'waxed_weathered_cut_copper' if z % 2 else M + 'waxed_weathered_copper')
                    elif x == 56 and y < y1: v.set(x, y, z, M + 'waxed_weathered_cut_copper_stairs[facing=east,half=top]')
                    else: v.set(x, y, z, AIR)
                elif y <= lim or y <= y0: v.set(x, y, z, pal(x, y, z)[0])


def outside(v, foot):
    """Sand drifted at the foot, ragged rim, soft step down to the terrain."""
    P = np.argwhere(foot); mouths = ((27.5, 69), (1, 14.5))
    for x in range(S):
        for z in range(S):
            m = min(math.hypot(x + .5 - a, z + .5 - b) for a, b in mouths)
            if foot[x, z] and m > 6: continue
            d = float(np.sqrt(((P - (x, z)) ** 2).sum(1)).min()); n = float(noise(np.array([x / 6]), np.array([z / 6]), 31)[0])
            q = [np.array([k]) for k in (x + .5, 1.5, z + .5)]; path = min(MAIN(*q)[0], BACK(*q)[0]) < .5
            if path:
                rim = min(x, z, S - 1 - x, S - 1 - z)
                v.set(x, 0, z, SMO[2] + '[type=bottom]' if rim == 0 else M + 'sand')
                for y in (1, 2, 3): 
                    if v.get(x, y, z) is None or rim < 3: v.set(x, y, z, AIR)
                continue
            if foot[x, z] or m > 7 and min(x, z, S - 1 - x, S - 1 - z) < 1.6 - float(noise(np.array([x / 5]), np.array([z / 5]), 61)[0]) * 3: continue
            if d < 2.6 + n * 1.8: v.b.setdefault((x, 0, z), M + 'sand')
            elif d < 3.4 + n * 1.8 or m < 4.5: v.b.setdefault((x, 0, z), SMO[2] + '[type=bottom]')
            h = min(int(n * 5 - d + 1.2), int(min(x, z, S - 1 - x, S - 1 - z) / 1.5))
            if m > 5 and v.get(x, 0, z) == M + 'sand':
                for y in range(1, min(h, 3) + 1):
                    if v.get(x, y, z) is None: v.set(x, y, z, M + 'sand')


# ---------- openings, benches, claustras, light wells ----------
def ring(v, axis, at, a1, a2, y1, y2, f=OCH, foot=False):
    """Rounded opening one block deep in the plane x = at or z = at: corners cut by stairs, sill corners too with `foot`."""
    P = (lambda a: (at, a)) if axis == 'x' else (lambda a: (a, at)); lo, hi = ('north', 'south') if axis == 'x' else ('west', 'east')
    for a in range(a1, a2 + 1):
        for y in range(y1, y2 + 1): v.set(P(a)[0], y, P(a)[1], AIR)
    for a, d in ((a1, lo), (a2, hi)):
        v.set(P(a)[0], y2, P(a)[1], stair(f, d, 'top'))
        if foot: v.set(P(a)[0], y1, P(a)[1], stair(f, d))
def rug(v, x1, z1, x2, z2, y, ground='red'):
    """Woven rug: dark border, lozenges in the middle. Lies only on a full floor, never under a lamp or a seat."""
    cx, cz = (x1 + x2) / 2, (z1 + z2) / 2
    for x in range(x1, x2 + 1):
        for z in range(z1, z2 + 1):
            edge = x in (x1, x2) or z in (z1, z2) and z2 - z1 > 1; k = int(abs(x - cx) + abs(z - cz)) % 3
            u = v.get(x, y - 1, z)
            if v.get(x, y, z) == AIR and u not in (None, AIR) and '[' not in u and 'water' not in u:
                v.set(x, y, z, M + ('brown' if edge else (ground, 'white', 'orange')[k]) + '_carpet')
def alcove(v, x1, x2, y, z, d, colours=('red', 'orange')):
    """Bench hollowed in a wall that runs along x: a wide rounded mouth, a smaller one behind it. d = +1 south, -1 north."""
    b = 'south' if d > 0 else 'north'
    for x in range(x1 - 1, x2 + 2): v.set(x, y + 3, z, LAY)
    ring(v, 'z', z, x1, x2, y, y + 2)
    for x in range(x1, x2 + 1): v.set(x, y, z, stair(MUD, b)); v.set(x, y - 1, z, MUD[0])
    ring(v, 'z', z + d, x1 + 1, x2 - 1, y + 1, y + 2, MUD)
    for x in range(x1 + 1, x2): v.set(x, y, z + d, MUD[0]); v.set(x, y + 1, z + d, M + colours[x % 2] + '_carpet')
    v.set(x1 + 1, y + 1, z + d, LAN)
    for x in range(x1, x2 + 1):                                            # nothing opens behind it
        for h in range(y, y + 4):
            if v.get(x, h, z + 2 * d) in (None, AIR): v.set(x, h, z + 2 * d, MUD[0])
def lightwell(v, x, z, y):
    """Square shaft of two by two from the ceiling y to the sky, a wider step at the foot, a copper grate flush with the rock."""
    solid = lambda i, j, k: v.get(i, j, k) not in (None, AIR); C = [(x, z), (x + 1, z), (x, z + 1), (x + 1, z + 1)]
    top = min(max(h for h in range(44) if solid(i, h, k)) for i, k in C)
    for i in range(x - 1, x + 3):
        for k in range(z - 1, z + 3):
            if (i, k) not in C and solid(i, y, k): v.set(i, y, k, AIR if not solid(i, y - 1, k) else v.get(i, y, k)); v.set(i, y + 1, k, LAY)
    for i, k in C:
        for h in range(y - 1, 44):
            if solid(i, h, k): v.set(i, h, k, GRATE if h == top else AIR)
    for h in range(y + 2, top + 1):
        for i in range(x - 1, x + 3):
            for k in range(z - 1, z + 3):
                if (i, k) not in C and (h < top - 1 and not solid(i, h, k) or solid(i, h, k) and h < top - 1): v.set(i, h, k, OCH[0])
def carvings(v):
    for i, x in enumerate(CELLS):                                          # doors of the cells: two rounded frames, one in the other
        ring(v, 'z', 49, x, x + 3, 7, 9); ring(v, 'z', 50, x + 1, x + 2, 7, 9, MUD)
        for q in (x, x + 3): v.set(q, 7, 50, OCH[0]); v.set(q, 8, 50, M + 'candle[candles=2,lit=true]')
    for x in CELLS[1:]: ring(v, 'x', x - 1, 51, 53, 8, 9, MUD)             # sill windows from cell to cell: the row reads end to end
    for x in range(24, 41):                                                # claustra over the hall: staggered holes in the thin wall
        for z in range(42, 47):
            for y in (8, 9):
                if (x + y) % 2 == 0 and v.get(x, y, z) not in (None, AIR): v.set(x, y, z, AIR)
    ring(v, 'z', 47, 32, 35, 1, 4); ring(v, 'z', 48, 32, 35, 1, 4); v.set(32, 1, 48, LAN); v.set(35, 1, 48, LAN)      # mouth of the way in, on the hall
    for a, b in ((10, 13), (17, 20), (29, 32)):
        for x in range(a - 1, b + 2):
            for y in range(1, 6):
                if 'candle' in (v.get(x, y, 25) or ''): v.set(x, y, 25, LAY if y == 3 else OCH[0])
        alcove(v, a, b, 1, 25, 1)
    lightwell(v, 22, 21, 12); lightwell(v, 61, 44, 6)
    for i in (0, 2, 4): lightwell(v, CELLS[i] + 1, 51, 10)
    rug(v, 27, 21, 34, 23, 1); rug(v, 10, 21, 20, 23, 1); rug(v, 55, 43, 60, 46, 1, 'orange')
    for a in (23, 38): rug(v, a, 47, a + 10, 48, 7)


if __name__ == '__main__':
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
    if not sys.argv[2:] or 'sietch' in sys.argv[2:]: sietch().save('sietch')
