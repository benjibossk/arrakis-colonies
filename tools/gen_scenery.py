"""Scenery templates of the seven planets (rocks, sea stacks, topiary, pylons...), placed by tools/gen_planets.py.
At most 31 blocks wide: the reach of a worldgen feature. No air is stored: scenery never digs.
Usage: python tools/gen_scenery.py [server/kubejs] [name prefix]"""
import math, os, random, sys
from nbtlib import File, Compound, List, Int, String

ROOT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs'
ONLY = sys.argv[2] if len(sys.argv) > 2 else ''
OUT = f'{ROOT}/data/dune/structure/scenery'
MC = 'minecraft:'
ALL = {}

def scenery(n):
    def deco(f):
        for i in range(1, n + 1): ALL[f'{f.__name__}_{i}'] = (f, i)
        return f
    return deco

class Noise:
    """Value noise in three dimensions, -1..1."""
    def __init__(s, seed): s.seed = seed; s.c = {}
    def at(s, *p):
        if p not in s.c: s.c[p] = random.Random(hash((s.seed,) + p)).uniform(-1, 1)
        return s.c[p]
    def __call__(s, x, y, z, scale=5.0):
        x, y, z = x / scale, y / scale, z / scale; i, j, k = math.floor(x), math.floor(y), math.floor(z)
        f = [t * t * (3 - 2 * t) for t in (x - i, y - j, z - k)]; r = 0
        for a in (0, 1):
            for b in (0, 1):
                for c in (0, 1): r += s.at(i + a, j + b, k + c) * (f[0] if a else 1 - f[0]) * (f[1] if b else 1 - f[1]) * (f[2] if c else 1 - f[2])
        return r

def solid(inside, box, paint):
    """Every block of the box where inside(x, y, z) holds, painted by paint(x, y, z)."""
    (x1, x2), (y1, y2), (z1, z2) = box
    return {(x, y, z): paint(x, y, z) for x in range(x1, x2 + 1) for y in range(y1, y2 + 1) for z in range(z1, z2 + 1) if inside(x, y, z)}

def grounded(b, sink):
    """Keep only what holds to the ground (face to face)."""
    todo = [p for p in b if p[1] <= sink]; seen = set(todo)
    while todo:
        x, y, z = todo.pop()
        for q in ((x+1, y, z), (x-1, y, z), (x, y+1, z), (x, y-1, z), (x, y, z+1), (x, y, z-1)):
            if q in b and q not in seen: seen.add(q); todo.append(q)
    return {p: s for p, s in b.items() if p in seen}

def layers(bands, n, amp=1.6):
    flat = [b for b, h in bands for _ in range(h)]
    return lambda x, y, z: flat[int(y + amp * n(x, y, z, 9) + 100 * len(flat)) % len(flat)]

DESERT = [('dripstone_block', 5), ('packed_mud', 2), ('light_gray_terracotta', 3), ('dripstone_block', 3), ('brown_terracotta', 1), ('packed_mud', 4), ('dripstone_block', 3), ('terracotta', 1)]

# ---------- Arrakis ----------
@scenery(3)
def rock_spires(i):
    n = Noise(100 + i); r = random.Random(i); spires = [(0, 0, 5.2, 24 + 4 * i)]
    for _ in range(3 + i): a = r.uniform(0, 6.28); d = r.uniform(5, 9); spires.append((d * math.cos(a), d * math.sin(a), r.uniform(2.2, 3.8), r.uniform(8, 19)))
    def inside(x, y, z):
        for cx, cz, w, h in spires:
            if y > h: continue
            t = y / h; rad = w * (1.35 - .95 * t) * (1 + .16 * math.sin(y * 1.1 + cx)) + 1.5 * n(x, y * .5, z, 4)
            if math.hypot(x - cx - .06 * y, z - cz) < rad: return True
        return False
    return grounded(solid(inside, ((-15, 15), (0, 40), (-15, 15)), layers(DESERT, n)), 3)

@scenery(2)
def rock_arch(i):
    n = Noise(200 + i); span, top = (10.5, 13) if i == 1 else (9, 18)
    def inside(x, y, z):
        w = 1.4 * n(x, y, z, 5); best = 99
        for k in range(41):  # tube along a half ellipse, thick at the feet
            a = math.pi * k / 40; px, py = -span * math.cos(a), top * math.sin(a); rad = 2.6 + 2.0 * (1 - math.sin(a)) ** 1.5 + (.6 if px > 0 else 0)
            best = min(best, math.dist((x, y * 1.0, z), (px, py, 1.5 * math.sin(px / 4))) - rad)
        return best < w
    return grounded(solid(inside, ((-15, 15), (0, 24), (-8, 8)), layers(DESERT, n)), 3)

@scenery(3)
def rock_fin(i):
    n = Noise(300 + i); top = (11, 15, 19)[i - 1]
    def inside(x, y, z):
        t = abs(x) / 15; h = top * (1 - t ** 2.4) * (.8 + .35 * n(x, 0, i, 4)) + 1
        w = (3.6 - 2.2 * y / top) * (1 - t ** 3) + 1.3 * n(x, y, z, 4)
        return y < h and abs(z - 2 * math.sin(x / 7 + i)) < w
    return grounded(solid(inside, ((-15, 15), (0, 24), (-8, 8)), layers(DESERT, n)), 3)

@scenery(3)
def rock_boulder(i):
    n = Noise(400 + i); r = random.Random(i); balls = [(0, 2, 0, 3.4 + .5 * i)] + [(r.uniform(-6, 6), 1, r.uniform(-6, 6), r.uniform(1.4, 2.6)) for _ in range(3)]
    return grounded(solid(lambda x, y, z: any(math.dist((x, y * 1.25, z), (a, b, c)) < d + 1.1 * n(x, y, z, 3) for a, b, c, d in balls), ((-10, 10), (0, 9), (-10, 10)), layers(DESERT, n)), 2)

@scenery(3)
def salt_crust(i):
    """Dried salt: raised rims around polygons."""
    r = random.Random(i); pts = [(r.uniform(-16, 16), r.uniform(-16, 16)) for _ in range(20)]; n = Noise(500 + i); b = {}
    for x in range(-14, 15):
        for z in range(-14, 15):
            if math.hypot(x, z) > 13.5 + 2 * n(x, 0, z, 5): continue
            d = sorted(math.dist((x, z), p) for p in pts)
            if d[1] - d[0] < 1.0:
                b[(x, 0, z)] = 'calcite'; b[(x, 1, z)] = 'smooth_quartz_slab[type=bottom]' if n(x, 1, z, 3) > -.1 else 'smooth_quartz'
    return b

@scenery(2)
def salt_teeth(i):
    n = Noise(600 + i); r = random.Random(i + 4); teeth = [(r.uniform(-6, 6), r.uniform(-6, 6), r.uniform(1.2, 2.3), r.uniform(4, 10)) for _ in range(6 + i)]
    return grounded(solid(lambda x, y, z: any(y < h and math.hypot(x - a - .2 * y, z - c) < w * (1.1 - y / h) + .5 * n(x, y, z, 2) for a, c, w, h in teeth), ((-11, 11), (0, 11), (-11, 11)),
                          lambda x, y, z: 'smooth_quartz' if n(x, y, z, 3) > .25 else 'calcite'), 2)

@scenery(3)
def ice_fin(i):
    n = Noise(700 + i); r = random.Random(i + 9); fins = [(r.uniform(-7, 7), r.uniform(-4, 4), r.uniform(5, 9), r.uniform(7, 17)) for _ in range(3)]
    def inside(x, y, z):
        for cx, cz, l, h in fins:
            t = y / h
            if t < 1 and abs(x - cx - .35 * y) < l * (1 - t) + n(x, y, z, 3) and abs(z - cz) < 2.4 * (1 - t) + .7 + .9 * n(x, y, z, 4): return True
    return grounded(solid(inside, ((-15, 15), (0, 18), (-10, 10)), lambda x, y, z: 'blue_ice' if n(x, y, z, 3) > .35 else 'snow_block' if n(x, y * 2, z, 5) > .25 else 'packed_ice'), 3)

# ---------- Caladan ----------
def sea_rock(n): return lambda x, y, z: ('andesite', 'stone', 'tuff', 'stone', 'mossy_cobblestone')[int((n(x, y * 2.2, z, 5) + 1) * 2.5) % 5]
@scenery(3)
def sea_stack(i):
    n = Noise(800 + i); top = (20, 27, 24)[i - 1]; paint = sea_rock(n); two = i == 3
    def inside(x, y, z):
        for cx, cz, h, w in ([(0, 0, top, 6.2)] + ([(9, 4, 15, 3.2)] if two else [])):
            t = y / h
            if t <= 1 and math.hypot(x - cx, (z - cz) * 1.2) < w * (1.15 - .75 * t + .28 * t * t * t) + 1.7 * n(x, y * .7, z, 5): return True
    b = grounded(solid(inside, ((-14, 14), (0, top + 1), (-12, 12)), paint), 3)
    for x, y, z in list(b):
        if y > top * .55 and (x, y + 1, z) not in b: b[(x, y, z)] = 'grass_block' if n(x, y, z, 3) > -.4 else 'moss_block'
        elif y <= top * .3 and n(x, y, z, 2) > .5: b[(x, y, z)] = 'mossy_cobblestone'
    return b

@scenery(3)
def black_stack(i):
    """Enfeil: needles of basalt in the surf, no grass, broken into columns."""
    n = Noise(860 + i); top = (17, 25, 21)[i - 1]; b = {}
    for q in range(-5, 6):
        for s in range(-5, 6):
            cx, cz = q * 2 + s % 2, s * 2; d = math.hypot(cx, cz * 1.3) / (7.5 + i)
            h = int(top * (1 - d ** .75) * (1 + .35 * n(cx, 0, cz, 4)))
            for x in (0, 1):
                for z in (0, 1):
                    for y in range(h): b[(cx + x, y, cz + z)] = 'smooth_basalt' if y == h - 1 else 'blackstone' if n(cx, y, cz, 5) > .45 else 'basalt'
    return grounded(b, 3)

@scenery(3)
def standing_stones(i):
    n = Noise(900 + i); b = {}
    ring = [(8 * math.cos(a), 8 * math.sin(a)) for a in (k * math.tau / 7 for k in range(7))] if i == 1 else [(-4, 0), (0, 1), (5, -1)] if i == 2 else [(0, 0)]
    for k, (cx, cz) in enumerate(ring):
        h = (6 + k * 3 % 4) if i < 3 else 11
        for x in range(-2, 3):
            for y in range(0, h + 2):
                for z in range(-1, 2):
                    if abs(x) <= (1 if y < h - 2 else .6) + (.6 if i == 3 else 0) and abs(z) < 1 + (y < 4) * .5 - (y > h - 1): b[(round(cx) + x, y, round(cz) + z)] = 'mossy_cobblestone' if n(x + cx, y, z, 2) > .2 + .05 * y else 'andesite' if n(x, y, z + cz, 3) > 0 else 'stone'
    if i == 1: b.update({(x, 1, z): 'moss_block' for x in range(-5, 6) for z in range(-5, 6) if math.hypot(x, z) < 4 + n(x, 0, z, 3)})
    return b

@scenery(3)
def mossy_boulder(i):
    n = Noise(1000 + i); r = random.Random(i); balls = [(0, 1.5, 0, 2.4 + .6 * i)] + [(r.uniform(-5, 5), .8, r.uniform(-5, 5), r.uniform(1.2, 2)) for _ in range(2)]
    b = grounded(solid(lambda x, y, z: any(math.dist((x, y * 1.2, z), (a, k, c)) < d + .8 * n(x, y, z, 3) for a, k, c, d in balls), ((-9, 9), (0, 8), (-9, 9)), sea_rock(n)), 2)
    for (x, y, z) in list(b):
        if (x, y + 1, z) not in b and y > 1 and n(x, y, z, 2) > -.2: b[(x, y + 1, z)] = 'moss_carpet'
    return b

@scenery(2)
def fallen_log(i):
    b = {(x, 0, 0): 'spruce_log[axis=x]' for x in range(-5, 6)}; r = random.Random(i)
    for x in range(-5, 6):
        if r.random() < .6: b[(x, 1, 0)] = 'moss_carpet'
    for x in range(-1 - i, 4): b[(x - 2, 0, 1)] = 'spruce_log[axis=x]'
    b[(3, 0, -1)] = 'spruce_log[axis=z]'; b[(3, 0, -2)] = 'spruce_log[axis=z]'; b[(-3, 1, 1)] = 'brown_mushroom'
    return b

# ---------- Kaitain ----------
def leaf(n): return f'{n}_leaves[persistent=true]'
@scenery(3)
def cypress(i):
    h = (13, 17, 21)[i - 1]; b = {(0, y, 0): 'spruce_log' for y in range(0, h - 4)}
    for y in range(2, h + 1):
        t = (y - 2) / (h - 2); rad = (1.35 + .25 * i) * math.sin(math.pi * min(1, .28 + t * .72)) + .35
        for x in range(-3, 4):
            for z in range(-3, 4):
                if math.hypot(x, z) < rad and (x, y, z) not in b: b[(x, y, z)] = leaf('spruce')
    return b

@scenery(3)
def topiary(i):
    b = {}
    for x in range(-3, 4):
        for z in range(-3, 4):
            if max(abs(x), abs(z)) == 3: b[(x, 1, z)] = 'smooth_quartz'
            else: b[(x, 1, z)] = 'grass_block'
            b[(x, 0, z)] = 'calcite'
    if i == 3:   # spiral cone
        for y in range(2, 13):
            for x in range(-2, 3):
                for z in range(-2, 3):
                    if math.hypot(x, z) < 2.6 - .19 * (y - 2) + .5 * math.sin(math.atan2(z, x) + y * 1.05): b[(x, y, z)] = leaf('oak')
    else:
        for cy, rad in (((5, 2.6),) if i == 1 else ((5, 2.6), (9, 1.9), (12, 1.3))):
            b.update({(x, cy + y, z): leaf('oak') for x in range(-3, 4) for y in range(-3, 4) for z in range(-3, 4) if math.sqrt(x*x + y*y + z*z) < rad})
    for y in range(2, 9 if i > 1 else 5): b[(0, y, 0)] = 'oak_log'
    return b

@scenery(2)
def formal_garden(i):
    """A round pond (1) or a flower parterre (2) between hedges and white kerbs."""
    b = {}; R = 11
    for x in range(-R, R + 1):
        for z in range(-R, R + 1):
            d = math.hypot(x, z); path = min(abs(x), abs(z)) <= 1
            if d > R + .4: continue
            b[(x, 0, z)] = 'calcite'; b[(x, 1, z)] = 'smooth_quartz' if path else 'grass_block'
            if d > R - .7 and not path: b[(x, 2, z)] = leaf('oak'); b[(x, 3, z)] = leaf('oak')
            elif 4.2 < d < 5.3: b[(x, 1, z)] = 'chiseled_quartz_block' if path else 'quartz_block'; b[(x, 2, z)] = 'quartz_slab[type=bottom]' if not path or i == 1 else b.get((x, 2, z), 'quartz_slab[type=bottom]')
            elif d <= 4.2:
                if i == 1: b[(x, 1, z)] = 'water'
                else: b[(x, 1, z)] = 'grass_block'; b[(x, 2, z)] = 'white_tulip' if d < 1.6 else 'pink_tulip' if d < 3 else 'allium'
            elif not path and 7 < d < 9.2: b[(x, 2, z)] = ('white_tulip', 'pink_tulip', 'azure_bluet')[int(math.degrees(math.atan2(z, x)) // 15) % 3]
    if i == 1:
        for y, s in ((0, 'calcite'), (1, 'quartz_pillar'), (2, 'quartz_pillar'), (3, 'chiseled_quartz_block'), (4, 'gold_block'), (5, 'end_rod[facing=up]')): b[(0, y, 0)] = s
    return b

@scenery(2)
def obelisk(i):
    b = {}; h = (17, 23)[i - 1]
    for y in range(0, h):
        r = 4 if y < 2 else 3 if y == 2 else 2 if y == 3 else 1.5 - (y > h * .6) * .5 if y < h - 2 else .5
        for x in range(-4, 5):
            for z in range(-4, 5):
                if max(abs(x), abs(z)) <= r and (r != 1.5 or True): b[(x, y, z)] = 'gold_block' if y >= h - 2 or y == int(h * .6) else 'chiseled_quartz_block' if y == 3 else 'smooth_quartz' if y < 3 else 'calcite' if (x + z) % 2 else 'quartz_bricks'
    return b

# ---------- Giedi Prime ----------
@scenery(3)
def basalt_columns(i):
    r = random.Random(i * 7); b = {}
    for q in range(-4, 5):
        for s in range(-4, 5):
            cx, cz = q * 3 + (s % 2) * 1.5, s * 2.6; d = math.hypot(cx, cz)
            if d > 12: continue
            h = max(2, int((9 + 5 * i) * (1 - (d / 12) ** 1.2) * r.uniform(.6, 1.15)) + 2)
            for x in range(-2, 3):
                for z in range(-2, 3):
                    if math.hypot(x, z) < 1.75:
                        for y in range(h): b[(round(cx) + x, y, round(cz) + z)] = 'smooth_basalt' if y == h - 1 else 'basalt'
    return b

@scenery(3)
def slag_heap(i):
    n = Noise(1100 + i); h = (6, 9, 12)[i - 1]; R = (8, 11, 14)[i - 1]; r = random.Random(i)
    b = solid(lambda x, y, z: y < h * (1 - math.hypot(x, z) / R) + 1.3 * n(x, 0, z, 4) + 1.5, ((-15, 15), (0, 14), (-15, 15)),
              lambda x, y, z: 'blackstone' if n(x, y, z, 4) > .1 else 'cobbled_deepslate' if n(x, y, z, 3) > -.3 else 'coal_block')
    for x, y, z in list(b):
        if (x, y + 1, z) not in b and y > 2 and all(q in b for q in ((x+1, y, z), (x-1, y, z), (x, y, z+1), (x, y, z-1), (x, y-1, z))) and r.random() < .07: b[(x, y, z)] = 'magma_block'
    return b

@scenery(2)
def pylon(i):
    h = (22, 29)[i - 1]; b = {}
    for y in range(0, h):
        r = max(1, round(4 - 3.2 * y / (h * .75)))
        for x in (-r, r):
            for z in (-r, r): b[(x, y, z)] = 'polished_blackstone' if y < 3 else 'polished_blackstone_wall[up=true]'
        r0 = max(1, round(4 - 3.2 * (y - 1) / (h * .75)))
        if r0 != r:  # step inwards: a slab ring holds the next storey
            for k in range(-r0, r0 + 1):
                for x, z in ((k, -r0), (k, r0), (-r0, k), (r0, k)): b[(x, y - 1, z)] = 'polished_blackstone'
            for x in (-r, r):
                for z in (-r, r): b[(x, y - 1, z)] = 'polished_blackstone'
    for y in ((h - 7, h - 3) if i == 2 else (h - 4,)):
        for x in range(-6, 7): b[(x, y, 0)] = 'polished_blackstone'; b[(x, y, 1)] = 'polished_blackstone_slab[type=top]'; b[(x, y, -1)] = 'polished_blackstone_slab[type=top]'
        for x in (-6, 6): b[(x, y - 1, 0)] = 'chain[axis=y]'; b[(x, y - 2, 0)] = 'chain[axis=y]'
    b[(0, h - 1, 0)] = 'polished_blackstone'
    for x, z in ((1, 0), (-1, 0), (0, 1), (0, -1)): b[(x, h - 1, z)] = 'polished_blackstone'
    b[(0, h, 0)] = 'polished_blackstone'; b[(0, h + 1, 0)] = 'redstone_block'
    return b

@scenery(2)
def pipeline(i):
    b = {}
    for x in range(-15, 16):
        if i == 2 and 3 < x < 8: continue   # broken
        for y in range(-3, 4):
            for z in range(-3, 4):
                d = math.hypot(y, z); rib = x % 6 == 0
                if (1.7 if not rib else 1.7) < d < (2.75 if not rib else 3.3): b[(x, y + 3, z)] = 'polished_deepslate' if rib else 'polished_blackstone' if z or y < 0 else 'black_concrete'
        if x % 6 == 0:
            for z in (-3, 3): b[(x, 0, z)] = b[(x, 1, z)] = 'polished_deepslate'
    if i == 2:
        b.update({(x, 0, z): 'coal_block' if (x + z) % 3 else 'black_concrete_powder' for x in range(3, 9) for z in range(-2, 3) if (x - 5.5) ** 2 / 9 + z * z / 6 < 1})
    return b

@scenery(2)
def vent(i):
    h = (9, 14)[i - 1]; b = {}
    for y in range(0, h):
        r = 4.4 - 2.2 * (y / h) ** .6
        for x in range(-5, 6):
            for z in range(-5, 6):
                d = math.hypot(x, z)
                if d < r + (y % 4 == 3) * .6 and (d >= r - 1.4 or y < h - 3): b[(x, y, z)] = 'polished_blackstone_bricks' if y % 4 == 3 else 'blackstone' if y < 2 else 'deepslate_bricks'
    b[(0, h - 4, 0)] = 'hay_block'; b[(0, h - 3, 0)] = 'campfire[lit=true,signal_fire=true]'   # tall smoke
    return b

@scenery(3)
def dead_tree(i):
    r = random.Random(i * 3 + 1); b = {}; x = z = 0; h = 6 + 2 * i; log = 'polished_basalt' if i == 2 else 'basalt'   # petrified: no colour on Giedi Prime
    for y in range(0, h):
        b[(x, y, z)] = log
        if y > h // 2 and r.random() < .35: x += r.choice((-1, 1)); b[(x, y, z)] = log
        if y > 3 and r.random() < .6:
            dx, dz = r.choice(((1, 0), (-1, 0), (0, 1), (0, -1))); a, c, u = x, z, y
            for k in range(r.randint(2, 4)):
                a += dx; c += dz; b[(a, u, c)] = log
                if k == 1: u += 1; b[(a, u, c)] = log
    for dx, dz in ((1, 0), (0, 1), (-1, 0)): b[(dx, 0, dz)] = log
    return b

# ---------- Salusa Secundus ----------
SLATE = [('deepslate', 4), ('tuff', 2), ('cobbled_deepslate', 2), ('deepslate', 3), ('smooth_basalt', 2)]
@scenery(3)
def slate_monolith(i):
    """Slabs of wet slate, all leaning the same way."""
    n = Noise(700 + i); r = random.Random(70 + i); slabs = [(0, 0, 5.5, 2.4, 17 + 4 * i)]
    for k in range(1 + i): slabs.append((r.uniform(-9, 9), r.choice((-1, 1)) * r.uniform(5, 9), r.uniform(2.5, 4), r.uniform(1.4, 2.1), r.uniform(6, 13)))
    def inside(x, y, z):
        for cx, cz, w, d, h in slabs:
            u = x - cx - .28 * y; top = h - .55 * (u + w) + n(x, 0, z, 3)   # the top is broken aslant
            if y < top and abs(u) < w * (1 - .35 * y / h) + .5 * n(x, y, z, 4) and abs(z - cz) < d * (1 - .3 * y / h) + .5 * n(x + 50, y, z, 4): return True
        return False
    return grounded(solid(inside, ((-15, 15), (0, 32), (-14, 14)), layers(SLATE, n)), 4)

@scenery(3)
def slate_boulder(i):
    n = Noise(730 + i); r = random.Random(73 + i); balls = [(0, 2, 0, 3 + .5 * i)] + [(r.uniform(-6, 6), 1, r.uniform(-6, 6), r.uniform(1.3, 2.4)) for _ in range(3)]
    return grounded(solid(lambda x, y, z: any(math.dist((x, y * 1.3, z), (a, b, c)) < d + 1.1 * n(x, y, z, 3) for a, b, c, d in balls), ((-10, 10), (0, 9), (-10, 10)), layers(SLATE, n)), 2)

@scenery(3)
def prison_ruin(i):
    """Corner of an old cell block: thick walls worn down, barred windows, chains."""
    n = Noise(760 + i); b = {}; w, d, h = 9 + 2 * i, 8 + i, 5 + i
    def wall(x, y, z):
        c = n(x, y, z, 3); return 'cobbled_deepslate' if c > .3 else 'cracked_deepslate_bricks' if c < -.25 else 'deepslate_bricks'
    for x in range(w + 1):
        for z in range(d + 1):
            for y in range(h + 3):
                side = x < 2 or z < 2 or (z > d - 2 and x < w * .6)
                if side and y < h + 2.4 * n(x, 0, z, 4) - .35 * max(x - 3, 0) - .3 * max(z - 3, 0) + 1: b[(x, y, z)] = wall(x, y, z)
                elif y < 2 and n(x, 9, z, 3) > -.2: b[(x, y, z)] = 'polished_deepslate' if n(x, 5, z, 2) > 0 else 'packed_mud'
    for x in range(4, w - 3, 4):
        for y in (4, 5):
            if (x, y + 1, 0) in b:
                b[(x, y, 0)] = 'iron_bars[east=true,west=true]'; b.pop((x, y, 1), None)
    return grounded(b, 2)

# ---------- Wallach IX ----------
def stone_of(n): return lambda x, y, z: 'polished_andesite' if n(x, y, z, 4) > .35 else 'mossy_cobblestone' if y < 5 and n(x, y, z, 3) < -.4 else 'smooth_stone' if n(x, y, z, 6) > 0 else 'stone'
@scenery(2)
def flared_needle(i):
    """Needle of the landing field of the Sisters: a skirt with a thin rim on a stem, then a long spike."""
    n = Noise(800 + i); h = (30, 38)[i - 1]; rim = (8, 7)[i - 1]
    def inside(x, y, z):
        d = math.hypot(x, z)
        if y <= 1: return d < 5.2
        if y <= 4: return d < 3.4
        if y <= 8: return d < rim * ((9 - y) / 4) ** .8 + 1.2 and y >= 5 + 0 * d
        return d < 2.2 * (1 - (y - 9) / (h - 8)) + .45
    return grounded(solid(inside, ((-10, 10), (0, h), (-10, 10)), stone_of(n)), 2)

@scenery(2)
def round_platform(i):
    n = Noise(820 + i); R = (12.4, 9.4)[i - 1]; b = {}
    for x in range(-13, 14):
        for z in range(-13, 14):
            d = math.hypot(x, z)
            if d > R: continue
            for y in range(4): b[(x, y, z)] = stone_of(n)(x, y, z)
            if R - 1.4 < d and not (z > 0 and abs(x) < 2): b[(x, 4, z)] = 'smooth_stone_slab'
            elif abs(d - R * .55) < .6: b[(x, 3, z)] = 'polished_deepslate'
            elif d < 1.6: b[(x, 3, z)] = 'chiseled_stone_bricks'
    for k in range(2):
        for x in range(-2, 3): b[(x, k + 1, int(R) + 2 - k)] = b[(x, k, int(R) + 2 - k)] = 'stone_bricks'
    return grounded(b, 2)

@scenery(3)
def wind_tree(i):
    """Small dark tree that the wind of the moors has combed one way."""
    r = random.Random(850 + i); b = {}; h = 4 + i; x = 0
    for y in range(h):
        b[(x, y, 0)] = 'dark_oak_log'
        if y > 1: x += 1; b[(x, y, 0)] = 'dark_oak_log[axis=x]'
    for dx in range(-2, 7):
        for dz in range(-2, 3):
            for dy in range(0, 2):
                if (dx - 2) ** 2 / 18 + dz * dz / 5 + dy * dy / 2 < 1 + r.uniform(-.25, .1): b.setdefault((x + dx - 1, h - 1 + dy, dz), 'dark_oak_leaves[persistent=true]')
    return grounded(b, 1)

def save(name, b):
    mn = [min(k[i] for k in b) for i in range(3)]; size = [max(k[i] for k in b) - mn[i] + 1 for i in range(3)]
    assert max(size[0], size[2]) <= 31, (name, size)
    pal, idx, blocks = [], {}, []
    for (x, y, z), st in sorted(b.items(), key=lambda e: (e[0][1], e[0][0], e[0][2])):
        if st not in idx:
            nm, _, pr = st.partition('['); c = {'Name': String(nm if ':' in nm else MC + nm)}
            if pr: c['Properties'] = Compound({k: String(v) for k, v in (kv.split('=') for kv in pr[:-1].split(','))})
            idx[st] = len(pal); pal.append(Compound(c))
        blocks.append(Compound({'pos': List[Int]([Int(x - mn[0]), Int(y - mn[1]), Int(z - mn[2])]), 'state': Int(idx[st])}))
    os.makedirs(OUT, exist_ok=True)
    File({'DataVersion': Int(3955), 'size': List[Int]([Int(v) for v in size]), 'palette': List[Compound](pal), 'blocks': List[Compound](blocks), 'entities': List[Compound]([])}, gzipped=True).save(f'{OUT}/{name}.nbt')
    print(name, size, len(b))

@scenery(3)
def elder_tree(i):
    """A very old tree of the imperial gardens: fat short trunk, long low limbs, a wide dense crown."""
    n = Noise(1400 + i); r = random.Random(1500 + i); wood, limbs = {}, []
    def ball(p, rad, into, state):
        for x in range(int(p[0] - rad) - 1, int(p[0] + rad) + 2):
            for y in range(int(p[1] - rad) - 1, int(p[1] + rad) + 2):
                for z in range(int(p[2] - rad) - 1, int(p[2] + rad) + 2):
                    if max(abs(x), abs(z)) <= 15 and math.dist((x, y, z), p) <= rad: into.setdefault((x, y, z), state)
    def line(a, c, r1, r2):
        steps = int(math.dist(a, c) * 2) + 1; last = None
        for k in range(steps + 1):
            t = k / steps; p = tuple(a[j] + (c[j] - a[j]) * t for j in range(3)); ball(p, r1 + (r2 - r1) * t, wood, 'dark_oak_wood')
            q = tuple(round(v) for v in p)  # step face to face, so a thin limb never breaks
            if last:
                m = list(last)
                for j in range(3):
                    while m[j] != q[j]: m[j] += 1 if q[j] > m[j] else -1; wood.setdefault(tuple(m), 'dark_oak_wood')
            wood.setdefault(q, 'dark_oak_wood'); last = q
    lean = (r.uniform(-1.5, 1.5), 8, r.uniform(-1.5, 1.5))
    line((0, 0, 0), lean, 2.5, 1.5)
    for k in range(5):  # roots
        a = math.tau * k / 5 + r.uniform(-.4, .4); line((0, 3, 0), (4 * math.cos(a), 1, 4 * math.sin(a)), 1.0, .5)
    for k in range(6):  # low limbs: out, down a little, up at the tip
        a = math.tau * (k + i / 3) / 6 + r.uniform(-.25, .25); reach = r.uniform(9.5, 11.5)
        start = (lean[0] * .5, r.uniform(4.5, 6), lean[2] * .5)
        mid = (.55 * reach * math.cos(a + .25), r.uniform(6, 8), .55 * reach * math.sin(a + .25))
        tip = (reach * math.cos(a), r.uniform(4.5, 8), reach * math.sin(a))
        line(start, mid, 1.1, .8); line(mid, tip, .8, .4); limbs += [(tip, r.uniform(2.6, 3.2)), (mid, r.uniform(1.8, 2.3))]
    for k in range(4):  # the high limbs carry the crown
        a = math.tau * k / 4 + r.uniform(-.5, .5); tip = (5.5 * math.cos(a), r.uniform(12, 14), 5.5 * math.sin(a))
        line(lean, tip, 1.0, .4); limbs.append((tip, r.uniform(4, 5)))
    limbs.append(((lean[0], 14, lean[2]), 5.0))
    leaves = {}
    for (x, y, z), rad in limbs:
        for dx in range(-7, 8):
            for dy in range(0, 5):
                for dz in range(-7, 8):
                    q = (round(x) + dx, round(y) + dy, round(z) + dz)
                    d = math.hypot(dx, dz, dy * 1.7) + 1.3 * n(*q, 2.5)
                    if d < rad and max(abs(q[0]), abs(q[2])) <= 15 and q[1] >= 6: leaves[q] = leaf('dark_oak' if n(*q, 5) > .1 else 'oak')
    return {**leaves, **wood}

@scenery(2)
def lily_pool(i):
    """A still rectangular basin flush with the ground, rim of pale stone, water lilies."""
    n = Noise(1600 + i); w, d = ((6, 4), (9, 5))[i - 1]; b = {}
    for x in range(-w - 2, w + 3):
        for z in range(-d - 2, d + 3):
            inside = abs(x) <= w and abs(z) <= d; rim = abs(x) <= w + 1 and abs(z) <= d + 1
            b[(x, 0, z)] = 'calcite'
            b[(x, 1, z)] = 'water' if inside else 'smooth_quartz' if rim else 'calcite'
            b[(x, 2, z)] = b[(x, 3, z)] = 'cave_air'  # cuts a rise of the lawn
            if inside and n(x, 0, z, 3) + .5 * n(x, 7, z, 1) > .25: b[(x, 2, z)] = 'lily_pad'
    return b

@scenery(2)
def orchard(i):
    """Small fruit trees in rows (their oak leaves drop apples), a low drystone wall along one side."""
    n = Noise(1700 + i); b = {}; xs = (-8, -3, 3, 8) if i == 1 else (-6, 0, 6); zs = (-6, 0, 6)
    for x in xs:
        for z in zs:
            if n(x, 0, z, 2) < -.45: continue  # a tree lost
            h = 3 + (n(x, 9, z, 2) > 0)
            b[(x, 0, z)] = 'dirt'
            for y in range(1, h + 1): b[(x, y, z)] = 'oak_log'
            for dx in range(-2, 3):
                for dz in range(-2, 3):
                    for dy in range(0, 3):
                        if abs(dx) + abs(dz) + dy <= (3 if dy else 2) + (n(x + dx, dy, z + dz, 1.5) > .2): b.setdefault((x + dx, h + dy, z + dz), leaf('oak'))
    edge = max(xs) + 3
    for z in range(-9, 10):
        if n(0, 3, z, 3) > -.4: b[(-edge, 0, z)] = b[(-edge, 1, z)] = 'mossy_cobblestone' if n(1, 3, z, 2) > 0 else 'cobblestone'
    return b

@scenery(2)
def rice_terrace(i):
    """Three low paddies stepping up, held by stone walls: flooded mud and the green of pundi rice (seagrass)."""
    n = Noise(1800 + i); b = {}; w, d = ((5, 7), (4, 9))[i - 1]; W = 3 * w + 4
    for x in range(W):
        step = min(2, max(0, x - 1) // (w + 1)); top = step + 1
        for z in range(-d, d + 1):
            wall = x in (0, W - 1) or abs(z) == d or (x % (w + 1) == 0)
            for y in range(0, top + 1): b[(x, y, z)] = 'dirt'
            for y in range(top + 1, 6): b[(x, y, z)] = 'cave_air'  # cuts a rise of the ground
            if wall:  # a wall between two steps holds the higher one
                high = min(2, x // (w + 1)) + 1
                for y in range(0, high + 1): b[(x, y, z)] = 'mossy_stone_bricks' if n(x, y, z, 2) > .15 else 'stone_bricks'
            else:
                b[(x, top - 1, z)] = 'mud'
                b[(x, top, z)] = 'seagrass' if z % 2 == 0 and n(x, 4, z, 1.5) > -.3 else 'water'
    return b

@scenery(2)
def vineyard(i):
    """Rows of vines on posts over turned earth, a strip of paradan melons at one end."""
    n = Noise(1900 + i); b = {}; R = (7, 9)[i - 1]
    for x in range(-R, R + 1):
        for z in range(-R, R + 1):
            if z % 3 == 0 and x < R - 3:
                b[(x, 0, z)] = 'coarse_dirt'; b[(x, 1, z)] = 'oak_fence'
                if n(x, 2, z, 1.5) > -.35: b[(x, 2, z)] = leaf('azalea') if n(x, 5, z, 2) < .3 else leaf('flowering_azalea')
            elif x >= R - 2:
                b[(x, 0, z)] = 'coarse_dirt'
                if n(x, 1, z, 1.2) > .15: b[(x, 1, z)] = 'melon'
    return b

if __name__ == '__main__':
    for name, (f, i) in ALL.items():
        if name.startswith(ONLY): save(name, f(i))
