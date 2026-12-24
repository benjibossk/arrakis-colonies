"""dune:arrakeen, the city held by the Atreides: a packed town of low wedges and truncated pyramids cut by oblique louvres,
under the Residency (stepped mass behind a prow that carries a V-shaped court with the twenty sacred palms).
Coordinates: x = 0 is the axis of the Residency, south (+z) the main gate; y = 0 is the ground block, people stand at y = 1.
Residency: court and rooms at y = 7 (floor block), stairs cut in the prow. Usage: python -X utf8 tools/place_arrakeen.py [outdir] [name...]"""
import sys, math, structlib
from voxkit import *
M = 'minecraft:'; C = 'create:'
SS = fam(M + 'smooth_sandstone'); CS = fam(M + 'cut_sandstone', M + 'smooth_sandstone_stairs', M + 'cut_sandstone_slab')
LIME = fam(C + 'cut_limestone'); PL = fam(C + 'polished_cut_limestone'); LB = fam(C + 'cut_limestone_bricks')
DR = fam(C + 'cut_dripstone'); OCH = C + 'cut_ochrum'; POCH = C + 'polished_cut_ochrum'
DARK = M + 'brown_terracotta'; SAND = M + 'sand'; CORE = M + 'sandstone'; GLOW = M + 'ochre_froglight[axis=y]'
WOOD = 'dunemm:mesquite'; PLANK = WOOD + '_planks'; LANT = M + 'lantern[hanging=false]'; HANG = M + 'lantern[hanging=true]'
CLOTH = {'brown': M + 'brown_wool', 'orange': M + 'orange_terracotta', 'white': M + 'brown_mushroom_block'}
LEAF = M + 'jungle_leaves[persistent=true]'
GREEN = fam(M + 'dark_prismarine'); LATTICE = M + 'iron_bars'; GRATE = M + 'waxed_exposed_copper_grate'; GLASS = M + 'cyan_stained_glass'
SIDE = {'w': (1, 0), 'e': (-1, 0), 'n': (0, 1), 's': (0, -1)}          # inward direction of each face
def st(f, facing, half='bottom'): return f'{f[1]}[facing={facing},half={half}]'
def sl(f, t='bottom'): return f'{f[2]}[type={t}]'
def trap(facing, half='bottom', op='false'): return f'{WOOD}_trapdoor[facing={facing},half={half},open={op}]'
def rnd(*k):
    """Fixed noise in 0..1."""
    h = 2166136261
    for i in k: h = ((h ^ (int(i) & 0xffff)) * 16777619) & 0xffffffff; h ^= h >> 13
    return (h * 2654435761 & 0xffffffff) / 2 ** 32

def stone(seed, warm=.5):
    """Large poured slabs. A building is pale concrete or sandstone, never a patchwork; thin joints between the plates."""
    A, B, J = (SS, CS, CS) if warm > .55 else (PL, LIME, LB)
    def pal(x, y, z):
        if (x + seed) % 7 == 0 or (z + seed) % 7 == 0: return J
        return A if rnd(seed, (x + seed) // 7, y // 5, (z + seed) // 7) < .7 else B
    return pal
def courses(x, y, z): return (LIME, PL, PL, LB)[y % 4]                    # inner walls: horizontal courses

def outline(x, z):
    """Distance to the foot of the city wall, negative inside."""
    a, b = abs(x), abs(z)
    return max(a - 42, b - 42, (a + b - 68) / 1.414, (a * 1.0 - z * .35 - 53) / 1.06)
def prow(X, Z, g=0.):
    """Chevron of the court: half width against z, moved inwards by g."""
    return np.maximum((np.abs(X - .5) - 6.5 - (27 - Z) * .95) / 1.38 + g, Z - 28 + g)


class City(V):
    def mass(s, r, y0, y1, k, pal, foot=0, more=None):
        """Truncated pyramid on r = (x1, z1, x2, z2), y0..y1 included. k = inset per course on (w, e, n, s), after `foot` upright courses."""
        x1, z1, x2, z2 = r; w, e, n, q = k
        def f(X, Y, Z):
            h = np.maximum(Y - y0 - foot, 0)
            o = np.maximum.reduce([x1 + w * h - X, X - x2 - 1 + e * h, z1 + n * h - Z, Z - z2 - 1 + q * h, y0 - Y, Y - y1 - 1])
            return np.maximum(o, more(X, Y, Z)) if more else o
        s.sculpt(f, (x1, y0, z1, x2, y1, z2), pal)
    def cut(s, r, side, q, ys, depth=1, back=DARK, reach=99):
        """Slot in a leaning face: scans inwards at each height, takes `depth` blocks out and darkens the bottom."""
        x1, z1, x2, z2 = r; dx, dz = SIDE[side]
        for y in ys:
            x, z = {'w': (x1, q), 'e': (x2, q), 'n': (q, z1), 's': (q, z2)}[side]; i = 0
            while s.get(x, y, z) in (None, AIR) and x1 <= x <= x2 and z1 <= z <= z2 and i < reach: x += dx; z += dz; i += 1
            if not (x1 <= x <= x2 and z1 <= z <= z2) or i >= reach: continue
            for _ in range(depth): s.set(x, y, z, AIR); x += dx; z += dz
            s.set(x, y, z, back)
    def cap(s, r, y, over=1, pal=None, light=True):
        """Shadow joint, then a slab that juts out over it: nothing ends flat."""
        x1, z1, x2, z2 = r; pal = pal or (lambda *_: PL)
        s.fill(x1 + 1, y, z1 + 1, x2 - 1, y, z2 - 1, DARK)
        if light:
            for x, z in ((x1 + 1, (z1 + z2) // 2), (x2 - 1, (z1 + z2) // 2), ((x1 + x2) // 2, z1 + 1), ((x1 + x2) // 2, z2 - 1)): s.set(x, y, z, GLOW)
        s.mass((x1 + 1 - over, z1 + 1 - over, x2 - 1 + over, z2 - 1 + over), y + 1, y + 1, (0, 0, 0, 0), pal)
        for x in range(x1 + 1 - over, x2 + over):
            for z, f in ((z1 + 1 - over, 'south'), (z2 - 1 + over, 'north')): s.set(x, y + 1, z, st(PL, f, 'top'))
        for z in range(z1 + 1 - over, z2 + over):
            for x, f in ((x1 + 1 - over, 'east'), (x2 - 1 + over, 'west')): s.set(x, y + 1, z, st(PL, f, 'top'))
        if x2 - x1 > 5 and z2 - z1 > 5: s.mass((x1 + 2, z1 + 2, x2 - 2, z2 - 2), y + 2, y + 2, (.5, .5, .5, .5), pal)
    def wedge(s, r, h, lean, seed, skin='louvre', part=(0, 1), foot=2, steep=None, warm=.5, top=True):
        """House of the city: one roof slope that runs almost to the street, three leaning walls."""
        hip = 'nswe'['wens'.index(lean)] if seed % 2 else 'snew'['wens'.index(lean)]
        k = [1. if d == lean else .5 if d == hip and steep is None else 0. for d in 'wens']; pal = stone(seed, warm); y1 = h
        s.mass(r, 1, y1, k, pal, foot=foot)
        x1, z1, x2, z2 = r; lo, hi = (z1, z2) if lean in 'we' else (x1, x2); n = hi - lo + 1
        a, b = lo + 2 + round((n - 4) * part[0]), hi - 2 - round((n - 4) * (1 - part[1]))
        for q in range(a, b + 1):
            if skin == 'louvre' and (q - a) % 2 == 0: s.cut(r, lean, q, range(3, y1))
        if skin == 'slab' or part != (0, 1): s.cut(r, lean, a - 2 if part[0] > 0 else b + 2 if part[1] < 1 else (lo + hi) // 2, range(2, y1 + 1))
        for d in 'wens' if top else '':          # the upright walls: one long slit of shade, a few narrow slots over it
            if d == lean: continue
            l2, h2 = (z1, z2) if d in 'we' else (x1, x2)
            for q in range(l2 + 2, h2 - 1):
                s.cut(r, d, q, (5,), back=GLOW if (q - l2) % 9 == 4 else DARK, reach=5)
                if (q - l2) % 7 in (3, 5): s.cut(r, d, q, range(7, h - 1), reach=6)
        if top:                       # crown: what is left at the top, a joint and a slab
            i = y1 - foot; ins = [int(math.ceil(q * i)) for q in k]; t = (x1 + ins[0], z1 + ins[2], x2 - ins[1], z2 - ins[3])
            if min(t[2] - t[0], t[3] - t[1]) >= 4: s.cap(t, y1 + 1, pal=pal)
    def pyramid(s, r, h, k, seed, warm=.5, slots='', foot=1):
        pal = stone(seed, warm); s.mass(r, 1, h, (k,) * 4, pal, foot=foot); x1, z1, x2, z2 = r; i = int(math.ceil(k * (h - foot)))
        for d in slots:
            lo, hi = (z1, z2) if d in 'we' else (x1, x2); c = (lo + hi) // 2
            for q in (c - 1, c + 1): s.cut(r, d, q, range(3, h))
        t = (x1 + i, z1 + i, x2 - i, z2 - i)
        if min(t[2] - t[0], t[3] - t[1]) >= 4: s.cap(t, h + 1, pal=pal)
    def room(s, x1, y1, z1, x2, y2, z2, floor=None, lining=courses, ceil=None):
        for x in range(x1 - 1, x2 + 2):
            for y in range(y1 - 1, y2 + 2):
                for z in range(z1 - 1, z2 + 2):
                    if x1 <= x <= x2 and y1 <= y <= y2 and z1 <= z <= z2: b = AIR
                    elif y == y1 - 1: b = floor(x, z) if floor else (PL if (x + z) % 5 else LIME)[0]
                    elif y == y2 + 1: b = ceil or LB[0]
                    else: b = lining(x, y, z)[0]
                    s.set(x, y, z, b)
    def cloth(s, axis, at, y, a, b, colour, sag=2, stripe=None, limit=13):
        """Awning between two facades: from the middle point `at`, looks for a wall on both sides, row by row from a to b."""
        dx, dz = (1, 0) if axis == 'x' else (0, 1)
        for q in range(a, b + 1):
            p0 = (at, q) if axis == 'x' else (q, at); e = []
            for k in (-1, 1):
                i = 0
                while i < limit and s.get(p0[0] + dx * k * i, y, p0[1] + dz * k * i) in (None, AIR): i += 1
                e.append(i)
            if limit in e or sum(e) < 4: continue
            n = sum(e); last = None
            for t in range(1, n):
                u = t / n; h = y - round(4 * sag * u * (1 - u) * (.8 + .35 * rnd(at, q // 2)))
                x, z = p0[0] + dx * (t - e[0]), p0[1] + dz * (t - e[0])
                if s.get(x, h, z) in (None, AIR): s.set(x, h, z, CLOTH[stripe if stripe and q in (a, b) else colour])
    def rib(s, z, x1, x2, y1, y2, R, f, foot=None):
        """Round rib across a room (axis z): fills what lies outside a circle of radius R that touches the middle of the ceiling; jambs from `foot` up."""
        cx, cy = (x1 + x2 + 1) / 2, y2 + 1 - R
        s.sculpt(lambda X, Y, Z: np.where(Y > cy, R - np.hypot(X - cx, Y - cy), R - np.abs(X - cx)), (x1, foot or y1, z, x2, y2, z), lambda *_: f)
    def bay(s, cx, cy, z, R, deep=1):
        """Round bay in a south or north wall: stepped ring, dark lattice, hidden light behind it. `deep` = direction away from the room."""
        n = int(R + 2)
        for x in range(math.floor(cx) - n, math.floor(cx) + n + 1):
            for y in range(math.floor(cy) - n, math.floor(cy) + n + 1):
                X, Y = x + .5 - cx, y + .5 - cy; d = math.hypot(X, Y)
                if d > R + 1: continue
                if d > R: s.set(x, y, z, DR[0]); continue
                bar = abs(abs(X) - abs(Y)) < .6 or abs(d - R * .62) < .45
                s.set(x, y, z, M + 'polished_deepslate' if bar and R > 3 else LATTICE); s.set(x, y, z + deep, AIR); s.set(x, y, z + 2 * deep, GLOW if d < R - .6 else PL[0])
    def jetty(s, r, side, a, b, y0, y1, depth, seed):
        """Heavy upper storey pushed out over the street: raking ribs under it, a slanted hood on top, latticed slits. Leaves the street free up to y0 - 2."""
        x1, z1, x2, z2 = r; dx, dz = SIDE[side]; back = {'w': 'east', 'e': 'west', 'n': 'south', 's': 'north'}[side]; pal = stone(seed, .4)
        at = lambda q, i: {'w': (x1, q), 'e': (x2, q), 'n': (q, z1), 's': (q, z2)}[side] if not i else tuple(c - i * d for c, d in zip(at(q, 0), (dx, dz)))
        def put(q, i, y, b):
            x, z = at(q, i)
            if s.get(x, y, z) in (None, AIR): s.set(x, y, z, b)
        for q in range(a, b + 1):
            k = (q - a) % 3; rib = k == 0 or q == b
            for y in range(y0, y1 + 1):
                for i in range(-9, depth + 1):                            # also fills the gap over a leaning wall
                    slit = not rib and i >= depth - 1 and y0 < y < y1
                    put(q, i, y, (GRATE if i == depth else GLOW if (q - a) % 6 == 1 and y == y0 + 1 else DARK) if slit else DR[0] if y == y0 else PL[0] if rib else pal(*at(q, i)[:1], y, at(q, i)[1])[0])
            for i in range(1, depth + 1): put(q, i, y1 + depth + 1 - i, st(PL, back)); [put(q, i, y, pal(q, y, i)[0]) for y in range(y1 + 1, y1 + depth + 1 - i)]
            for i in range(-9, 1): put(q, i, y1 + 1, PL[0]); put(q, i, y1 + depth, sl(PL))
            x, z = at(q, 1)
            if rib and s.get(*(lambda p: (p[0], 2, p[1]))(at(q, 0))) not in (None, AIR):
                put(q, depth, y0 - 1, st(PL, back, 'top'))
                if depth > 1: put(q, 1, y0 - 1, PL[0]); put(q, 1, y0 - 2, st(PL, back, 'top'))
            elif k == 1 and (q - a) % 6 == 4: put(q, depth, y0 - 1, HANG)
    def lamp(s, x, z, y=1): s.set(x, y, z, M + 'sandstone_wall'); s.set(x, y + 1, z, LANT)
    def door(s, x, z, side, w=1, h=3, depth=4, frame=True):
        """Deep opening from a street into a mass; (x, z) = outermost cell, `side` = the face it opens on."""
        dx, dz = SIDE[side]; px, pz = abs(dz), abs(dx)
        for i in range(depth + 1):
            for j in range(-w - 1, w + 2):
                for y in range(0, h + 2):
                    X, Z = x + dx * i + px * j, z + dz * i + pz * j
                    if y == 0: s.set(X, 0, Z, DR[0] if abs(j) <= w else CORE)
                    elif abs(j) <= w and y <= h: s.set(X, y, Z, AIR)
                    elif frame and s.get(X, y, Z) not in (None, AIR): s.set(X, y, Z, LB[0] if y <= h else DR[0])
    def palm(s, x, z, y, h, seed):
        s.set(x, y, z, 'dunemm:farmsand')
        for i in range(1, h + 1): s.set(x, y + i, z, M + 'jungle_log[axis=y]')
        h += (seed * 5 % 7) // 2; t = y + h; [s.set(x, y + i, z, M + 'jungle_log[axis=y]') for i in range(1, h + 1)]; s.set(x, t + 1, z, LEAF); far = 2
        for dx in (-1, 0, 1):
            for dz in (-1, 0, 1):
                if (dx, dz) == (0, 0): continue
                straight = not dx or not dz
                for i, j in ((1, 0),) if not straight else ((1, 1), (2, 0)) if seed % 2 else ((1, 0), (2, -1)): s.put(x + dx * i, t + j, z + dz * i, LEAF)
                if straight and not seed % 2: s.put(x + dx, t + 1, z + dz, LEAF)


def ground(v):
    for x in range(-45, 46):
        for z in range(-45, 46):
            d = outline(x, z); n = rnd(7, x // 3, z // 3) * 1.6 + rnd(8, x, z) * .8
            hall = math.hypot(x - 32, z + 17) - 13
            if min(d, hall) > 1.2 + n: continue
            if d > 0 and hall > 0:
                v.set(x, 0, z, CORE)
                if min(d, hall) < .3 + n * .8: v.set(x, 1, z, SAND)
                elif rnd(9, x, z) < .75: v.set(x, 1, z, SAND)
                continue
            a = rnd(3, (x + 45) // 5, (z + 43) // 4)
            v.set(x, 0, z, (SS if a < .4 else CS if a < .7 else LIME)[0] if (x + 45) % 5 and (z + 43) % 4 else CORE)
            v.fill(x, 1, z, x, 6, z, AIR)


def walls(v):
    """Leaning rampart with a walk, a parapet that casts a shadow, and heavy wedges that prop it up."""
    pal = stone(2, .75)
    f = np.vectorize(outline)
    def body(X, Y, Z): return np.maximum.reduce([f(X - .5, Z - .5) - .5 + np.maximum(Y - 3, 0) * .5, -4.6 - f(X - .5, Z - .5), Y - 8])
    v.sculpt(body, (-44, 1, -44, 44, 7, 44), pal)
    for x in range(-44, 45):
        for z in range(-44, 45):
            d = outline(x, z)
            if -2.7 < d <= -1.6: v.set(x, 8, z, PL[0] if (x + z) % 4 else LB[0]); v.set(x, 9, z, sl(PL))
            elif -4.6 < d <= -2.7 and v.get(x, 7, z) not in (None, AIR): v.set(x, 7, z, LB[0]); v.fill(x, 8, z, x, 10, z, AIR)
    B = [((-45, -14, -37, -6), 'w', 12), ((-45, 12, -37, 22), 'w', 11), ((-14, -45, -4, -36), 'n', 12), ((12, -45, 24, -36), 'n', 10),
         ((-27, 36, -17, 45), 's', 11), ((17, 36, 28, 45), 's', 12), ((37, 21, 45, 31), 'e', 11), ((-45, -28, -37, -21), 'w', 9)]
    for i, (r, d, h) in enumerate(B): v.wedge(r, h, d, 40 + i, foot=1, steep=0, warm=.7, top=False, skin='louvre' if i % 3 != 2 else 'slab')


def gate(v, axis, seed):
    """Two wedges falling away from the opening, one great lintel, hangings of the House."""
    R = (lambda x1, z1, x2, z2: (x1, z1, x2, z2)) if axis == 's' else (lambda x1, z1, x2, z2: (z1, x1 + 10, z2, x2 + 10))
    P = (lambda x, z: (x, z)) if axis == 's' else (lambda x, z: (z, x + 10)); w = 4 if axis == 's' else 3; pal = stone(seed, .3)
    along = (lambda X, Z: X - .5) if axis == 's' else (lambda X, Z: Z - 10.5)
    for s in (-1, 1):
        a, b = sorted((s * w, s * (w + 8))); r = R(a, 36, b, 45)
        k = [0, 0, 0, .5] if axis == 's' else [0, .5, 0, 0]
        v.mass(r, 1, 15, k, pal, foot=6, more=lambda X, Y, Z, s=s: (Y - 16 + np.maximum(along(X, Z) * s - w - 1, 0) * 1.1) / 1.5)
        side = 's' if axis == 's' else 'e'
        for q in (w + 2, w + 4, w + 6): v.cut(r, side, P(s * q, 0)[0 if axis == 's' else 1], range(3, 15 - (q - w)))
    for q in range(-w + 1, w):
        for d in range(35, 47):
            x, z = P(q, d)
            if d < 46 - (axis == 'e'): v.set(x, 0, z, (LB if q % 3 else DR)[0])
            v.fill(x, 1, z, x, 7, z, AIR) if d < 46 else None
        for d in range(37, 44):
            x, z = P(q, d); v.set(x, 8, z, DR[0]); v.set(x, 9, z, PL[0]); v.set(x, 10, z, PL[0])
            v.set(x, 11, z, PL[0] if 38 < d < 42 else sl(PL))
    f = {'s': 'south', 'e': 'east'}[axis]; o = OPP[f]
    for q in range(-w + 1, w):
        x, z = P(q, 44); v.set(x, 9, z, st(PL, o, 'top')); v.set(x, 10, z, PL[0]); v.set(x, 11, z, st(PL, o))
    x, z = P(0, 40); v.set(x, 8, z, GLOW)
    for q in (-w + 1, w - 1):
        x, z = P(q, 40); v.set(x, 8, z, GLOW)
        x, z = P(q * 1, 45); 
        for y in (8,): v.set(*(lambda p: (p[0], y, p[1]))(P(q, 44)), DR[0])
        x, z = P(q, 45); v.set(x, 8, z, f'{M}white_wall_banner[facing={f}]'); v.nbt[(x, 8, z)] = '#atreides'


def landing_hall(v):
    """Ten-sided drum half sunk between the houses, an open round eye above a round pad (the hall where the thopters land)."""
    cx, cz = 32.5, -16.5; F = [(math.cos(math.radians(a)), math.sin(math.radians(a))) for a in range(18, 378, 36)]
    pal = stone(21, .45)
    def drum(X, Z, r): return np.maximum.reduce([(X - cx) * c + (Z - cz) * n for c, n in F]) - r
    for x in range(18, 46):           # full blocks: clean facets, the shoulder and the lip of the eye in steps
        for z in range(-31, -3):
            X, Z = x + .5, z + .5; d = float(np.hypot(X - cx, Z - cz)); o = float(drum(X, Z, 12.9))
            for y in range(1, 14):
                if (o + max(y - 6, 0) * .5 < 0 and y < 12) or (y > 11 and d < 8.8 - (y - 12)): v.set(x, y, z, pal(x, y, z)[0])
    for x in range(20, 46):
        for z in range(-29, -3):
            d = math.hypot(x + .5 - cx, z + .5 - cz)
            if d < 10.6:
                a = math.degrees(math.atan2(z + .5 - cz, x + .5 - cx)) % 45
                for y in range(1, 14 if d < 6.4 else 9 if d < 7.4 or a < 9 else 10): v.set(x, y, z, AIR)
                if d >= 6.4: v.fill(x, 10, z, x, 11, z, PL[0]); v.set(x, 9 if d < 7.4 or a < 9 else 10, z, LB[0])
                v.set(x, 0, z, DR[0] if 6.4 < d < 7.4 else GLOW if 7.4 <= d < 8.4 and a < 7 else (PL if int(d) % 3 else LB)[0])
                if d < 4.4: v.set(x, 1, z, sl(PL) if d > 3.4 else sl(LB)); v.set(x, 0, z, PL[0])
            elif d < 11.6 and v.get(x, 5, z) not in (None, AIR) and int(math.degrees(math.atan2(z + .5 - cz, x + .5 - cx))) % 24 < 9: v.set(x, 5, z, GLOW); 
    # dark recess behind the ribs of the drum
    for a in range(0, 360, 36):
        for y in range(2, 9):
            for t in range(130, 90, -1):
                x, z = math.floor(cx + math.cos(math.radians(a)) * t / 10), math.floor(cz + math.sin(math.radians(a)) * t / 10)
                if v.get(x, y, z) not in (None, AIR): v.set(x, y, z, DARK); break
    # mouth to the south street, a slab over it
    v.fill(28, 1, -8, 36, 5, -3, AIR); v.fill(28, 0, -8, 36, 0, -3, LB[0]); v.fill(26, 6, -8, 38, 7, -3, PL[0])
    for s in (26, 27, 37, 38): v.fill(s, 1, -7, s, 5, -4, PL[0]); v.fill(s, 1, -3, s, 4, -3, PL[0]); v.set(s, 5, -3, st(PL, 'north'))
    for x in range(26, 39): v.set(x, 6, -2, st(PL, 'north', 'top')); v.set(x, 7, -2, sl(PL)); v.set(x, 8, -4, st(PL, 'north')); v.set(x, 8, -5, st(PL, 'south'))
    v.fill(29, 5, -5, 35, 5, -5, AIR); v.set(32, 6, -5, GLOW); v.set(29, 6, -5, GLOW); v.set(35, 6, -5, GLOW)
    # stores, tool bench, fuel drums of the ground crew
    for x, z, y in ((24, -17, 1), (24, -18, 1), (24, -17, 2), (25, -21, 1), (24, -20, 1), (39, -22, 1), (40, -21, 1), (40, -20, 1), (40, -21, 2)): v.set(x, y, z, M + 'barrel[facing=up]')
    v.fill(40, 1, -15, 40, 1, -12, WOOD + '_slab[type=top]'); v.set(40, 2, -14, LANT); v.set(40, 1, -11, M + 'smithing_table'); v.set(24, 1, -14, M + 'crafting_table'); v.set(24, 1, -13, M + 'blast_furnace[facing=east]')


def residency(v):
    pal = stone(11, .3); pal2 = stone(12, .35)
    # ---- prow and court
    for x in range(-32, 33):          # full blocks, set back every other course: the diagonal reads as tall ribs
        for z in range(4, 29):
            d = float(prow(np.array(x + .5), np.array(z + .5)))
            for y in range(1, 8):
                if d + (y - 1) // 2 < 0: v.set(x, y, z, pal(x, y, z)[0])
    r = (-32, 4, 32, 28)
    for z in (8, 9, 12, 13, 17, 18, 22):
        for d in 'we': v.cut(r, d, z, range(1 if z > 20 else 2, 7), depth=2)
    for x in range(-27, 28):          # parapet of the V, paving
        for z in range(5, 27):
            g = float(prow(np.array(x + .5), np.array(z + .5), 3.))
            if g < 0:
                rim = g > -1.5
                v.set(x, 7, z, PL[0] if rim else (LIME if x % 6 and z % 5 else LB)[0]); v.set(x, 8, z, PL[0] if rim else AIR)
                v.fill(x, 9, z, x, 13, z, AIR)
                if rim and g < -.7: v.set(x, 9, z, sl(PL))
    # stairs in the nose, between two cheeks
    for i, z in enumerate(range(28, 21, -1)):
        for x in range(-3, 4):
            v.fill(x, 1, z, x, i, z, CORE); v.set(x, i + 1, z, st(LIME, 'north')); v.fill(x, i + 2, z, x, 13, z, AIR)
        for s in (-4, 4):
            v.fill(s, 1, z, s, 7, z, PL[0]); v.set(s, 8, z, PL[0] if z < 27 else sl(PL)); v.set(s, 9, z, AIR)
        for s in (-5, 5): v.fill(s, 1, z, s, 6, z, PL[0]); v.set(s, 7, z, PL[0] if z < 27 else st(PL, 'north'))
    for s in (-4, 4): v.fill(s, 1, 29, s, 4, 29, PL[0]); v.set(s, 5, 29, st(PL, 'north')); v.set(s, 8, 26, GLOW); v.set(s, 9, 26, sl(PL))
    v.fill(-3, 8, 18, 3, 13, 21, AIR); v.fill(-3, 7, 9, 3, 7, 21, PL[0])
    for z in range(9, 22): v.set(-3, 7, z, DR[0]); v.set(3, 7, z, DR[0]); v.set(0, 7, z, LB[0]); v.fill(-3, 8, z, 3, 13, z, AIR)
    # the sacred palms, ten on each side, along the edge of the court
    n = 0
    for s in (-1, 1):
        for x, z, h in ((6, 21, 5), (8, 18, 6), (11, 16, 5), (13, 13, 6), (16, 11, 5), (18, 8, 6), (6, 15, 6), (8, 12, 5), (12, 9, 6), (7, 8, 5)):
            v.palm(s * x, z, 7, h, n); n += 1
            for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if v.get(s * x + dx, 8, z + dz) == AIR: v.set(s * x + dx, 8, z + dz, f'{M}sandstone_slab[type=bottom]')
    # the garden: glazed basins round the palms (never open water), beds along the front, a fire between stone benches
    for s in (-1, 1):
        for x in range(9, 16):
            for z in range(10, 18):
                g = float(prow(np.array(s * x + .5), np.array(z + .5), 3.))
                if g < -2.6 and math.hypot((x - 11.6) / 3.6, (z - 13.4) / 4) < 1 and v.get(s * x, 8, z) == AIR: v.set(s * x, 7, z, GLASS); v.set(s * x, 6, z, M + 'sea_lantern' if (x + 2 * z) % 7 == 0 else GREEN[0])
        for x in range(11, 22):
            v.set(s * x, 8, 6, 'dunemm:farmsand')
            if v.get(s * x, 8, 7) in (None, AIR): v.set(s * x, 8, 7, sl(PL))
            if rnd(21, x, s) < .7: v.set(s * x, 9, 6, LEAF)
        v.set(s * 15, 8, 9, LB[0]); v.set(s * 15, 9, 9, M + 'campfire[facing=north,lit=true,signal_fire=false,waterlogged=false]')
        for x, f in ((13, 'west'), (17, 'east')):
            for z in (9, 10):
                if v.get(s * x, 8, z) == AIR and v.get(s * x, 7, z) != GLASS: v.set(s * x, 8, z, st(PL, f if s > 0 else OPP[f]))
    # ---- terraces: a broad foot, shoulders with sloping louvred roofs, the hall, two blades
    A = (-24, -28, 22, 5); v.mass(A, 1, 15, (.5, .5, .5, 0), pal, foot=6)
    for d, qs, y in (('w', (-24, -23, -21, -20, 1, 2), 14), ('e', (2, 1), 14), ('n', (-17, -15, -13, -11, -4, 0, 4, 11, 13, 15, 17), 14)):
        for q in qs: v.cut(A, d, q, range(2, y))
    for q in (*range(-19, -10, 2), *range(-7, 0, 2)): v.cut(A, 'w', q, range(2, 7), 2)
    for q in range(-25, 3): v.cut(A, 'w', q, (8,), reach=9)
    for x in (-19, -17, -15, -13, 13, 15, 17): v.cut(A, 's', x, range(9, 15))
    for x1, x2, d, sd in ((-20, -10, 'w', 13), (10, 18, 'e', 14)):
        r = (x1, -20, x2, 2); k = [1. if q == d else 0. for q in 'we'] + [.5, .5]
        v.mass(r, 16, 22, k, stone(sd, .3), foot=1)
        for q in range(-17, 0, 2):
            if q not in (-9, -7): v.cut(r, d, q, range(17, 23))
        v.fill(x1 + 1, 16, 1, x2 - 1, 16, 1, DARK)
    r = (-20, -27, 18, -21); v.mass(r, 16, 19, (.5, .5, 1, 0), stone(15, .3))
    for q in range(-17, 17, 2): v.cut(r, 'n', q, range(16, 20))
    H = (-12, -26, 12, 2); v.mass(H, 16, 25, (0, 0, 0, 0), pal2)
    for x in (-8, 8): v.cut(H, 's', x, range(20, 26), 2)
    for d in 'we':                    # flanks and back of the hall block: a line of shade under the roof, narrow slots
        for q in range(-25, 1): v.cut(H, d, q, (24,), reach=3)
        for q in (-25, -23, -21): v.cut(H, d, q, range(17, 23), 2, reach=3)
    for q in range(-11, 12): v.cut(H, 'n', q, (24,), reach=3)
    for q in (-10, -8, -6, 6, 8, 10): v.cut(H, 'n', q, range(18, 23), 2, reach=3)
    for x in range(-11, 12):
        for z in (0, 1, 2): v.set(x, 26, z, PL[0] if z < 2 else st(PL, 'north', 'top'))
        v.set(x, 27, 0, st(PL, 'north'))
    v.fill(-11, 25, 1, 11, 25, 1, DARK); v.fill(-7, 25, 1, -6, 25, 1, GLOW); v.fill(6, 25, 1, 7, 25, 1, GLOW)
    for a, b, z1, z2, y, sd in ((-10, -2, -25, -9, 35, 16), (2, 10, -23, -8, 39, 17)):
        s = -1 if a < 0 else 1; r = (a, z1, b, z2)
        slope = lambda X, Y, Z, s=s, y=y: (Y - y - 1 + np.maximum((X - .5) * s - 4.5, 0) * 1.0) / 1.41        # shoulders fall outwards
        v.mass(r, 24, y, (0, 0, 0, 0), stone(sd, .25), more=slope)
        for q in (a + 2, a + 6) if s < 0 else (a + 2, a + 4, a + 6): v.cut(r, 's', q, range(27, y - 5))
        for q in range(z1 + 4, z2 - 2, 2): v.cut(r, 'w' if s < 0 else 'e', q, range(26, y - 4))
        for q in (a + 3, a + 5): v.cut(r, 'n', q, range(26, y - 4))
        v.fill(a + (4 if s < 0 else 1), y + 1, z1 + 5, b - (1 if s < 0 else 4), y + 1, z2 - 4, sl(PL))
    v.fill(-2, 24, -22, 2, 31, -12, DR[0]); v.fill(-1, 26, -12, 1, 30, -12, DARK); v.fill(-1, 32, -21, 1, 32, -13, PL[0]); v.fill(0, 26, -12, 0, 30, -12, GLOW)
    # ---- the great door: a portal block, jambs in steps
    v.mass((-9, 2, 9, 8), 7, 19, (0, 0, 0, 0), pal2); v.fill(-10, 20, 1, 10, 21, 7, PL[0])
    for x in range(-10, 11): v.set(x, 20, 8, st(PL, 'north', 'top')); v.set(x, 21, 8, sl(PL)); v.set(x, 22, 6, st(PL, 'north'))
    v.fill(-10, 22, 1, 10, 22, 5, PL[0])
    for i, (w, h, z) in enumerate(((5, 17, 8), (5, 17, 7), (4, 16, 6), (4, 16, 5), (3, 15, 4), (3, 15, 3), (2, 14, 2), (2, 14, 1), (2, 14, 0))):
        v.fill(-w - 1, 7, z, w + 1, h + 1, z, (DR if i > 1 else PL)[0]) if z < 7 else None
        v.fill(-w, 8, z, w, h, z, AIR); v.fill(-w, 7, z, w, 7, z, LB[0])
    for w, h, z in ((5, 17, 7), (4, 16, 6), (4, 16, 5), (3, 15, 4), (3, 15, 3), (2, 14, 2)):      # heads of the steps are round: concentric arches
        v.rib(z, -w, w, 8, h, w + .5, DR if z in (6, 4, 2) else PL, foot=h - w)
    v.set(0, 16, 5, HANG); v.set(0, 15, 3, HANG)                       # lanterns under the arches
    for x in (-7, 7): v.fill(x, 10, 9, x, 10, 9, AIR); v.set(x, 17, 8, f'{M}white_wall_banner[facing=south]'); v.set(x, 17, 7, PL[0]); v.nbt[(x, 17, 8)] = '#atreides'
    # ---- great hall: nested ribs, throne under a round latticed bay
    def fl(x, z): return (DR if x in (-7, 7) else PL if (z % 5) else LB)[0]
    v.room(-7, 8, -20, 7, 19, -1, fl, ceil=LB[0])
    v.fill(-2, 8, -1, 2, 14, 0, AIR)
    for z in (0, 1):
        for s in (-3, 3): v.fill(s, 8, z, s, 14, z, PLANK)
    for x in range(-5, 6):            # sunken floor and the long rug
        for z in range(-18, -2):
            v.set(x, 7, z, AIR); e = abs(x)
            b = (LIME if (x + z) % 4 else PL)[0]
            if e <= 2 and z > -18: b = M + ('brown_wool' if e == 2 or z in (-17, -3) else 'red_terracotta' if (z + x) % 4 and (z - x) % 4 else 'orange_terracotta')
            v.set(x, 6, z, b)
    for x in range(-2, 3): v.set(x, 7, -3, st(PL, 'south'))
    for s in (-1, 1):
        for z in range(-20, -1):      # stone ledges, coursed wall with slabs that stand out
            if z not in (-10, -9, -8): v.set(s * 7, 8, z, sl(PL, 'top'))
            for y in (10, 13, 16):
                if rnd(5, s, y, z // 3) < .45 and z not in (-10, -9, -8): v.set(s * 7, y, z, st(PL, 'east' if s > 0 else 'west', 'top'))
        for z in (-15, -5): v.set(s * 7, 12, z, HANG); v.set(s * 7, 13, z, PL[0])
        for z in (-12, -6): v.set(s * 7, 8, z, LB[0]); v.set(s * 7, 9, z, LANT)
    for z in (-13, -7, -2):           # the middle ring comes down to the ledge, its two neighbours stop at the lamps
        for d, R, f, foot in ((-1, 6.9, DR, 12), (1, 6.9, DR, 12), (0, 5.9, PL, 8 if z != -2 else 12)):
            if -20 < z + d < -1: v.rib(z + d, -7, 7, 8, 19, R, f, foot)
    # the back wall: washed by a hidden light, one bright line
    v.fill(-7, 18, -18, 7, 19, -18, PL[0]); v.fill(-7, 19, -20, 7, 19, -19, GLOW); v.bay(.5, 13.5, -21, 4.6, -1)
    v.fill(-3, 7, -20, 3, 7, -18, PL[0]); v.fill(-2, 8, -20, 2, 8, -19, LB[0])
    for x in range(-3, 4): v.set(x, 7, -17, st(PL, 'north')); v.set(x, 8, -18, st(LB, 'north') if abs(x) < 3 else AIR)
    for x, h in ((-1, 12), (0, 14), (1, 12)): v.fill(x, 9, -20, x, h, -20, GREEN[0])                    # the throne: tall, angular, dark green
    v.set(-1, 13, -20, st(GREEN, 'east')); v.set(1, 13, -20, st(GREEN, 'west')); v.set(0, 9, -19, st(GREEN, 'north'))
    for x in (-1, 1): v.set(x, 9, -19, M + 'dark_prismarine_slab[type=double]'); v.set(x, 10, -19, sl(GREEN))
    for x in (-2, 2): v.set(x, 9, -20, st(GREEN, 'east' if x < 0 else 'west'))
    for x in (-4, 4): v.set(x, 8, -20, M + 'white_banner[rotation=0]'); v.nbt[(x, 8, -20)] = '#atreides'
    # shaft of light, straight through the roof
    v.fill(-4, 20, -7, 4, 27, -2, PL[0]); v.fill(-3, 20, -6, 3, 27, -3, AIR)
    for x in range(-3, 4): v.set(x, 28, -2, AIR)
    for z in (0, 1):                  # round inner door with a slit of light over it
        v.rib(z, -2, 2, 8, 12, 2.5, DR, foot=11)
        for x in (-2, -1, 1, 2): v.fill(x, 13, z, x, 14, z, DR[0])
    # carved panels: a sun and a worm
    for z in range(-18, -14):
        for y in range(9, 15):
            for s in (-1, 1): v.set(s * 8, y, z, OCH if (y + z) % 3 else POCH); v.set(s * 7, y, z, AIR) if y > 8 else None
    WORM = ('.##.', '#..#', '#.#.', '#...', '.##.', '...#')
    for j, row in enumerate(WORM):
        for i, c in enumerate(row):
            if c == '#': v.set(-8, 14 - j, -18 + i, M + 'chiseled_sandstone'); v.set(8, 14 - j, -15 - i, M + 'chiseled_sandstone')
    # ---- council room, west: one long table, two slits of day
    v.fill(-10, 7, -10, -8, 7, -8, DR[0]); v.fill(-10, 8, -10, -7, 11, -8, AIR)
    v.room(-18, 8, -17, -11, 12, -3, lambda x, z: (LB if x % 4 else DR)[0]); v.fill(-11, 8, -10, -7, 11, -8, AIR)
    for z in range(-15, -4):
        for x in (-16, -15, -14): v.set(x, 8, z, st(DR, 'east' if x == -16 else 'west', 'top') if x != -15 else PLANK) if 0 else v.set(x, 8, z, M + 'polished_andesite_slab[type=top]' if x != -15 else C + 'cut_limestone_slab[type=top]')
        if z % 2: v.set(-17, 8, z, WOOD + '_stair[facing=west,half=bottom]'); v.set(-13, 8, z, WOOD + '_stair[facing=east,half=bottom]')
    v.set(-15, 8, -16, WOOD + '_stair[facing=north,half=bottom]'); v.set(-15, 9, -10, LANT); v.set(-15, 9, -14, M + 'candle[candles=3,lit=true]'); v.set(-15, 9, -6, M + 'candle[candles=3,lit=true]')
    v.set(-16, 9, -8, M + 'flower_pot'); v.set(-14, 9, -12, M + 'brown_carpet')
    for a, b in ((-15, -11), (-8, -4)):
        for z in range(a, b + 1):
            for x in range(-22, -18): v.set(x, 11, z, AIR)
            v.set(-19, 11, z, M + 'white_stained_glass'); v.set(-19, 12, z, GLOW)
    for z in (-14, -9, -4): v.fill(-18, 12, z, -11, 12, z, st(PL, 'north', 'top') if 0 else PL[0])
    v.set(-15, 13, -7, GLOW); v.set(-15, 13, -12, GLOW); v.set(-12, 13, -15, GLOW); v.set(-12, 8, -16, M + 'lectern[facing=west]'); v.set(-18, 8, -17, M + 'cartography_table'); v.set(-11, 8, -4, M + 'bookshelf'); v.set(-11, 9, -4, M + 'bookshelf'); v.set(-11, 8, -3, M + 'bookshelf')
    v.set(-12, 8, -17, f'{M}white_banner[rotation=0]'); v.nbt[(-12, 8, -17)] = '#atreides'
    for z in (-14, -9, -4):           # haunches under the beams, round bay at the end of the table
        for x, f in ((-18, 'west'), (-11, 'east')): v.set(x, 11, z, st(PL, f, 'top')) if z != -9 or x < -11 else None
    v.bay(-14, 10.5, -2, 2.4)
    # ---- the heir's chamber, east: bed under a stone hood, carved wall
    v.fill(8, 7, -10, 10, 7, -8, DR[0]); v.room(10, 8, -16, 16, 12, -3, lambda x, z: PLANK if 11 <= x <= 14 and -13 <= z <= -5 else LB[0]); v.fill(7, 8, -10, 9, 11, -8, AIR)
    for x in range(11, 15):
        for z in range(-12, -5): v.set(x, 7, z, M + ('red_terracotta' if x in (11, 14) or z in (-12, -6) else 'brown_wool' if (x + z) % 3 else 'orange_terracotta'))
    v.fill(11, 8, -16, 16, 8, -14, PL[0]); v.fill(11, 12, -16, 16, 12, -14, PL[0]); v.fill(10, 9, -17, 16, 11, -17, OCH)
    for x, y in ((11, 9), (12, 10), (13, 11), (14, 10), (15, 9), (13, 9), (16, 11)): v.set(x, y, -17, M + 'chiseled_sandstone')
    for x in (13, 14): v.set(x, 9, -16, M + 'brown_bed[facing=north,part=head]'); v.set(x, 9, -15, M + 'brown_bed[facing=north,part=foot]')
    v.set(12, 9, -16, LANT); v.set(15, 9, -16, M + 'candle[candles=2,lit=true]'); v.set(16, 8, -8, M + 'bookshelf'); v.set(16, 9, -8, M + 'bookshelf'); v.set(16, 8, -7, M + 'bookshelf'); v.set(16, 8, -5, WOOD + '_slab[type=top]'); v.set(16, 8, -4, WOOD + '_slab[type=top]')
    v.set(16, 9, -5, LANT); v.set(15, 8, -5, WOOD + '_stair[facing=west,half=bottom]'); v.set(10, 8, -3, M + 'flower_pot'); v.set(13, 13, -8, GLOW)
    v.bay(13.5, 10.5, -2, 2.4)
    for x1, x2 in ((-10, -8), (8, 10)):                                  # the two passages: round heads
        for x in (x1, x2): v.set(x, 11, -10, st(DR, 'north', 'top')); v.set(x, 11, -8, st(DR, 'south', 'top'))
    for z in range(-9, -4): v.set(17, 11, z, M + 'white_stained_glass'); v.fill(18, 11, z, 21, 11, z, AIR)


def houses(v):
    """The town. Each block is a wedge or a truncated pyramid; the slopes turn, the heights change, the streets stay narrow."""
    W = v.wedge; P = v.pyramid
    # west
    W((-41, 23, -31, 31), 11, 's', 51, part=(.35, 1)); W((-27, 20, -17, 28), 9, 'w', 52, 'louvre', (0, .6)); P((-38, 32, -29, 38), 7, .5, 53, .3)
    W((-41, 8, -29, 19), 13, 'e', 54, part=(0, .55), warm=.4); W((-41, -5, -30, 4), 10, 's', 55, 'slab', warm=.4)
    W((-41, -17, -29, -8), 14, 'e', 56, part=(.4, 1), warm=.4); P((-40, -29, -29, -21), 9, .5, 57, .4, 'es')
    # north
    W((-27, -41, -16, -33), 12, 'w', 58, part=(0, .6)); W((-13, -41, 1, -33), 9, 's', 59, 'louvre', (.45, 1)); P((4, -41, 14, -33), 11, .5, 60, .4, 's')
    W((17, -41, 29, -34), 10, 'e', 61, 'louvre', (0, .5))
    # east
    W((28, 1, 41, 6), 8, 'w', 62, 'louvre'); W((29, 14, 41, 21), 12, 'w', 63, part=(0, .6), warm=.4); W((17, 18, 27, 26), 9, 'e', 64, 'slab', warm=.4)
    P((30, 24, 41, 31), 9, .5, 65, .4, 'wn'); W((7, 31, 18, 39), 10, 'n', 66, 'louvre', (.4, 1)); W((21, 30, 29, 39), 13, 'w', 67, 'louvre', warm=.4); P((32, 33, 38, 38), 6, .5, 68, .7)
    W((-24, 9, -23, 10), 1, 'e', 69, top=False) if 0 else None

def overhangs(v):
    """Old quarter: heavy storeys hang over the lanes (after the gates, so that the openings stay as they are)."""
    for a in (((-27, 20, -17, 28), 's', -26, -18, 5, 7, 2, 71), ((29, 14, 41, 21), 'n', 29, 35, 5, 8, 2, 72), ((28, 1, 41, 6), 's', 29, 35, 5, 7, 2, 73), ((-41, -5, -30, 4), 'e', -4, 3, 5, 7, 2, 74),
              ((-41, 8, -29, 19), 'n', -40, -31, 5, 8, 1, 75), ((-27, -41, -16, -33), 's', -26, -17, 5, 8, 2, 76), ((4, -41, 14, -33), 's', 5, 13, 5, 7, 2, 77), ((17, -41, 29, -34), 's', 18, 27, 5, 7, 2, 78),
              ((17, 18, 27, 26), 'w', 19, 25, 5, 7, 2, 79), ((7, 31, 18, 39), 'w', 32, 35, 5, 7, 1, 80), ((21, 30, 29, 39), 'e', 31, 38, 5, 8, 1, 81)): v.jetty(*a)

def home(v, x1, z1, x2, z2, door, kind):
    """A dwelling cut in a mass: thick coursed walls, a bench, a hearth, a rug."""
    v.room(x1, 1, z1, x2, 4, z2, lambda x, z: (M + 'brown_wool' if (x + z) % 2 else M + 'orange_terracotta') if x1 + 1 < x < x2 - 1 and z1 + 1 < z < z2 - 1 else LB[0], lambda x, y, z: (CS, SS, LIME)[y % 3])
    dx, dz, sd, depth = door; v.door(dx, dz, sd, 0 if kind != 'store' else 1, 3 if kind == 'store' else 2, depth)
    cx, cz = (x1 + x2) // 2, (z1 + z2) // 2; v.set(cx, 5, cz, GLOW)
    free = lambda x, z: all(v.get(x + i, 1, z + j) == AIR and v.get(x + i, 2, z + j) != None for i, j in ((0, 0),))
    items = {'family': [(x1, z1, M + 'brown_bed[facing=north,part=head]'), (x1, z1 + 1, M + 'brown_bed[facing=north,part=foot]'), (x2, z1, M + 'furnace[facing=south]'), (x2 - 1, z1, M + 'cauldron'), (x2, z2, M + 'decorated_pot')],
             'store': [(x1, z1, M + 'barrel[facing=up]'), (x1 + 1, z1, M + 'barrel[facing=up]'), (x2, z1, M + 'barrel[facing=up]'), (x2, z1 + 1, M + 'composter'), (x1, z2, M + 'decorated_pot')],
             'smith': [(x1, z1, M + 'blast_furnace[facing=south]'), (x1 + 1, z1, M + 'smithing_table'), (x2, z1, M + 'anvil[facing=east]'), (x2, z2, M + 'barrel[facing=up]'), (x1, z2, M + 'grindstone[face=floor,facing=north]')],
             'inn': [(x1, z1, M + 'barrel[facing=south]'), (x1 + 1, z1, M + 'barrel[facing=south]'), (x2, z1, M + 'smoker[facing=south]'), (x1, z2, WOOD + '_stair[facing=south,half=bottom]'), (x1 + 1, z2, WOOD + '_fence'), (x2, z2, M + 'decorated_pot')]}[kind]
    for x, z, b in items:
        if v.get(x, 1, z) == AIR: v.set(x, 1, z, b)
    if kind == 'inn' and v.get(x1 + 1, 1, z2) == WOOD + '_fence': v.set(x1 + 1, 2, z2, M + 'brown_carpet')
    v.set(x1, 3, cz, HANG); v.set(x1, 4, cz, M + 'chain[axis=y]')


def streets(v):
    home(v, -37, 25, -33, 29, (-31, 27, 'e', 2), 'family'); home(v, -24, 22, -20, 26, (-17, 24, 'e', 3), 'inn')
    home(v, -39, 11, -35, 16, (-36, 19, 's', 3), 'smith'); home(v, 32, 16, 35, 19, (34, 14, 'n', 2), 'family'); home(v, 19, 20, 23, 24, (17, 22, 'w', 2), 'store')
    home(v, -5, -39, -1, -36, (-3, -33, 's', 3), 'family')
    # market, west of the avenue: stalls in the shade against the rampart and in the middle
    for x, z, c, goods in ((-9, 36, 'orange', 'composter'), (-15, 36, 'white', 'barrel[facing=up]'), (-13, 31, 'brown', 'decorated_pot'), (-20, 31, 'orange', 'hay_block[axis=y]'), (-26, 33, 'white', 'barrel[facing=up]')):
        for i in (-2, 2):
            for j in (0, 2): v.fill(x + i, 1, z + j, x + i, 3, z + j, WOOD + '_fence')
        for i in range(-2, 3):
            for j in range(0, 3): v.set(x + i, 4, z + j, CLOTH[c if i % 2 == 0 else 'white' if c != 'white' else 'brown'])
        n = 0 if z > 34 else 2
        for i in (-1, 0, 1): v.set(x + i, 1, z + n, WOOD + '_slab[type=top]')
        v.set(x, 1, z + n, M + goods); v.set(x - 1, 2, z + n, M + 'decorated_pot'); v.set(x + 1, 2, z + n, M + ('melon' if c == 'orange' else 'flower_pot')); v.set(x, 3, z + 1, HANG)
    # stairs to the walk of the rampart
    # square with the well of the old town
    for x, z in ((-25, 13), (-25, 15)): pass
    # cloth between the houses
    for a in (('x', -6, 9, 31, 33, 'brown', 3), ('z', 33, 8, -25, -22, 'orange', 2), ('z', 33, 8, -19, -16, 'white', 3, 'brown'), ('z', 34, 9, -12, -10, 'brown', 2), ('x', 0, 9, 34, 35, 'orange', 3, 'brown'),
              ('x', -29, 8, 22, 25, 'white', 2, 'brown'), ('x', -26, 8, 13, 15, 'brown', 2), ('x', -26, 9, -2, 1, 'orange', 2, 'brown'), ('x', -26, 9, -14, -11, 'white', 2, 'brown'), ('x', -27, 8, -25, -23, 'brown', 2),
              ('z', -31, 8, -22, -19, 'brown', 2), ('z', -31, 8, -10, -7, 'orange', 2, 'brown'), ('z', -31, 8, 7, 10, 'white', 2, 'brown'), ('x', 28, 7, 20, 22, 'orange', 1, 'brown'), ('z', 28, 8, 22, 25, 'brown', 2),
              ('z', 10, 7, 30, 33, 'white', 2, 'brown'), ('x', 19, 7, 32, 36, 'brown', 1), ('z', 29, 8, 11, 14, 'orange', 2), ('z', -1, 6, 29, 31, 'brown', 1), ('x', 25, 8, 1, 3, 'white', 2, 'brown')):
        ax, at, y, p, q, col, sag, *stripe = a; v.cloth(ax, at, y, p, q, col, sag, stripe[0] if stripe else None)
    for x, z in ((-5, 30), (5, 30), (-5, 35), (5, 35), (-29, 20), (-26, 6), (-27, -7), (-27, -19), (-20, -30), (-8, -30), (3, -30), (14, -30), (24, 0), (27, 12), (34, 8), (34, 12), (28, 17), (16, 28), (28, 28), (19, 29), (31, 32), (-28, 31), (-22, 36), (-15, 21), (15, 21), (-21, 12), (21, 12)):
        if v.get(x, 1, z) == AIR and v.get(x, 2, z) == AIR: v.lamp(x, z)


def arrakeen():
    v = City(); ground(v); walls(v); houses(v); landing_hall(v); residency(v); gate(v, 's', 31); gate(v, 'e', 32); overhangs(v); streets(v)
    g = lambda x, y, z: v.mark(x, y, z, 'atreides', 'atreides_g')
    v.mark(0, 7, -4, 'atreides', 'atreides_officer')
    g(-3, 1, 33); g(3, 1, 33); g(33, 1, 9); g(-6, 8, -5); g(6, 8, -15); g(26, 1, -14); g(-18, 1, 29); g(4, 8, 12)
    v.save('arrakeen')

PLACES = {'arrakeen': arrakeen}
if __name__ == '__main__':
    a = sys.argv[1:]; structlib.OUT = a[0] if a else 'server/kubejs/data/dune/structure'
    for n in a[1:] or PLACES: PLACES[n]()
