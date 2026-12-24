"""House Harkonnen on Arrakis: dune:carthag, harkonnen_fort, harkonnen_bunker, harkonnen_watchtower.

Same language as tools/colony_house_harkonnen.py at the scale of a landmark: black swollen masses, rounded ribs side by side
like teeth with a black groove between two, stepped towers with round heads, wide axial ramp, red light, one cold white slot inside.
Every mass is one call of mass(): rounded rectangle in plan, a profile (inset by height), ribs counted along the outline.
Coordinates: x = 0 is the middle, front = south (+z), y = 0 the buried ground layer, people stand at y = 1.
Usage: python -X utf8 tools/place_harkonnen.py [output directory] [name ...]"""
import sys, random, structlib
from voxkit import *
M = 'minecraft:'
RIB = fam(M + 'polished_deepslate'); WALL = fam(M + 'polished_blackstone'); RIM = fam('create:polished_cut_deepslate')
TILE = fam(M + 'deepslate_tiles'); BRK = fam(M + 'polished_blackstone_bricks')
DARK, CORE, BAS, BLK = M + 'black_concrete', M + 'deepslate', M + 'smooth_basalt', M + 'blackstone'
WG, RG, SEA, SHR = M + 'white_stained_glass', M + 'red_stained_glass', M + 'sea_lantern', M + 'shroomlight'
BARS, CHAIN = 'createdeco:industrial_iron_bars', M + 'chain[axis=y]'
WHITE, RED = (WG, SEA), (RG, SHR)
SPICE, POWDER = 'dunemm:spice_block', M + 'orange_concrete_powder'


def st(f, facing, half='bottom'): return f'{f[1]}[facing={facing},half={half}]'
def sl(f, t='bottom'): return f'{f[2]}[type={t}]'
def lamp(facing, c='red'): return f'createdeco:{c}_industrial_iron_lamp[facing={facing},inverted=true,lit=true]'
def full(s): return s is not None and s != AIR and not s.partition('[')[0].endswith(('_stairs', '_slab'))
def dome(y0, y1, R, base=0., e=2.2, n=9):
    """Points of a round head: closes a mass of half-width R - base between y0 and y1."""
    k = R - base; return [(y0 + (y1 - y0) * np.sin(i / n * np.pi / 2), base + k * (1 - (1 - np.sin(i / n * np.pi / 2) ** e) ** (1 / e))) for i in range(n + 1)]


def mass(v, cx, cz, hx, hz, r, prof, per=3, gr=(2,), bands=None, rings=(), foot=1, rib=WALL, top=TILE, head=None):
    """Ribbed solid. cx, cz = middle block; hx, hz = half sizes in blocks; prof = [(height, inset)].
    gr = blocks of each period that are grooves; bands = {y: (glass, light)} windows between the ribs, (glass, light, 1) one long slit; rings = plain belts.
    Above `head` the standing ribs stop: belts on a round head, ribs across the back of a long one."""
    cx, cz = cx + .5, cz + .5; bands = bands or {}; ys, ins = zip(*prof); y0, y1 = ys[0], ys[-1]; t = V()
    def parts(X, Y, Z):
        low = Y < (y1 if head is None else head)                                # whole blocks on the ribbed walls, stairs and slabs on the heads only
        X, Y, Z = (np.where(low, np.floor(c) + .5, c) for c in (X, Y, Z)); i = np.interp(Y, ys, ins); i = np.where(low, np.round(i), i); a, b = hx - i, hz - i; q = np.maximum(np.minimum(r, np.minimum(a, b)), .01)
        qx, qz = np.abs(X - cx) - a + q, np.abs(Z - cz) - b + q; px, pz = np.maximum(qx, 0), np.maximum(qz, 0)
        d = np.hypot(px, pz) + np.minimum(np.maximum(qx, qz), 0) - q
        side = qx > qz; ph = np.arctan2(np.where(side, pz, px), np.maximum(np.where(side, px, pz), 1e-6))
        u = np.where(side, np.abs(Z - cz), np.abs(X - cx)); s = np.where(side, hz, hx) - r
        n = np.floor(np.where(ph > 0, s + r * ph, u) + .5).astype(int)
        g = np.isin(n % per, gr) & ~((ph > 0) & ((np.pi / 4 - ph) * r < .9))
        fy = np.floor(Y).astype(int)
        if head is not None:
            c = np.zeros_like(g) if abs(hx - hz) < 1 else np.isin(np.floor((np.abs(Z - cz) if hz > hx else np.abs(X - cx)) + .5).astype(int) % per, gr)
            g = np.where(fy >= head, c, g)
        g &= (fy >= y0 + foot) & ~np.isin(fy, list(rings) + [y for y, b in bands.items() if len(b) > 2])
        return d, g
    def f(X, Y, Z):
        d = parts(X, Y, Z)[0]; g = parts(np.floor(X) + .5, np.floor(Y) + .5, np.floor(Z) + .5)[1]; return np.maximum.reduce([d + g, y0 - Y, Y - y1])
    def pal(x, y, z):
        d, g = parts(np.float64(x + .5), np.float64(y + .5), np.float64(z + .5)); d = -float(d) - bool(g); b = bands.get(y)
        if b and (g or len(b) > 2) and d < 2: return b[0] if d < 1 else b[1]
        if d > 1.6: return top if y > y1 - 1.6 and top else CORE
        if head is not None and y >= head: return DARK if g else RIB if hx != hz or (y - head) % 3 else TILE
        return DARK if g else RIM if y in rings else BRK if y < y0 + foot else rib
    m = int(max(hx, hz)) + 2
    t.sculpt(f, (int(cx - hx) - 2, int(y0), int(cz - hz) - 2, int(cx + hx) + 2, int(np.ceil(y1)), int(cz + hz) + 2), pal)
    for k, s in t.b.items():
        if full(s) or not full(v.b.get(k)): v.b[k] = s


def air(v, x1, y1, z1, x2, y2, z2): v.fill(x1, y1, z1, x2, y2, z2, AIR)
def room(v, x1, y1, z1, x2, y2, z2, floor=WALL[0], per=3, gill=None):
    """Hollow with ribbed walls: black recess between two ribs, rounded ceiling edge. gill = height of a lit slit, colour in LIGHT."""
    for x in range(x1 - 1, x2 + 2):
        for y in range(y1 - 1, y2 + 2):
            for z in range(z1 - 1, z2 + 2):
                ex, ez, ey = x in (x1 - 1, x2 + 1), z in (z1 - 1, z2 + 1), y in (y1 - 1, y2 + 1)
                if not (ex or ey or ez): v.set(x, y, z, AIR); continue
                n = (z - z1) if ex else (x - x1)
                v.set(x, y, z, floor if y == y1 - 1 else (RIB[0] if (x - x1) % per else BAS) if y == y2 + 1 else (DARK if n % per == per // 2 else RIB[0]))
    if gill:
        y, g = gill
        for x in range(x1, x2 + 1):
            for z in (z1 - 1, z2 + 1):
                if (x - x1) % per == per // 2: v.set(x, y, z, g[0]); v.set(x, y, z + (1 if z > z1 else -1), g[1])
        for z in range(z1, z2 + 1):
            for x in (x1 - 1, x2 + 1):
                if (z - z1) % per == per // 2: v.set(x, y, z, g[0]); v.set(x + (1 if x > x1 else -1), y, z, g[1])
    for x in range(x1, x2 + 1): v.set(x, y2, z1, st(RIB, 'north', 'top')); v.set(x, y2, z2, st(RIB, 'south', 'top'))
    for z in range(z1, z2 + 1): v.set(x1, y2, z, st(RIB, 'west', 'top')); v.set(x2, y2, z, st(RIB, 'east', 'top'))


def door(v, x, z, d, w=1, h=3, depth=4, y=1, light=RED):
    """Oval opening through a wall, going inwards from (x, z); d = side that looks outside. Ribbed rim, lamp above."""
    dx, _, dz = DIRS[d]; px, pz = abs(dz), abs(dx)
    for i in range(-1, depth):
        for u in range(-w, w + 1):
            for j in range(h): v.set(x - dx * i + px * u, y + j, z - dz * i + pz * u, AIR)
            if i >= 0: v.set(x - dx * i + px * u, y - 1, z - dz * i + pz * u, TILE[0])
    for u in range(-w - 1, w + 2):
        for j in range(h + 1):
            if abs(u) == w + 1 or j == h: v.set(x + px * u, y + j, z + pz * u, RIM[0])
    for u, a in ((-w, 'west' if px else 'north'), (w, 'east' if px else 'south')): v.set(x + px * u, y + h - 1, z + pz * u, st(RIM, a, 'top'))
    v.set(x, y + h, z, light[0]); v.set(x - dx, y + h, z - dz, light[1])


def ground(v, inside, rim, pave, h=5, soft=M + 'sand', under=None):
    """Floor layer under everything, irregular rim in the ground of the biome, headroom over the open floor."""
    xs = [k[0] for k in v.b]; zs = [k[2] for k in v.b]
    for x in range(min(xs) - 1, max(xs) + 2):
        for z in range(min(zs) - 1, max(zs) + 2):
            d = inside(x, z)
            if d > rim: continue
            if (x, 0, z) not in v.b: v.set(x, 0, z, pave(x, z) if d < 0 or (x, 1, z) in v.b else soft if callable(soft) is False else soft(x, z))
            for y in range(1, 1 + (h if d < 0 else 3)):
                if (x, y, z) not in v.b: v.set(x, y, z, AIR)


def paving(x, z):
    if x % 6 == 0 or z % 6 == 0: return TILE[0]
    return (M + 'polished_deepslate', WALL[0], M + 'deepslate_bricks')[(x // 6 * 7 + z // 6 * 3) % 3]


def wave(seed, k=9):
    """Smooth closed curve around zero: irregular outlines."""
    r = random.Random(seed); c = [(i, r.uniform(-1, 1) / i ** .6, r.uniform(0, 6.28)) for i in range(2, k)]
    return lambda a: sum(m * np.sin(i * a + p) for i, m, p in c)


def blinds(v, x1, x2, y, z, glass=WG, light=SEA, back=1):
    """Row of triangles pointing down (5, 3, 1 wide) in black, in a wall seen from the south; light = block behind, None = real window."""
    for x in range(x1, x2 + 1):
        k = abs((x - (x1 + x2) // 2 + 3) % 6 - 3)
        for j in range(3):
            v.set(x, y + j, z, glass if k <= j else DARK)
            if light: v.set(x, y + j, z - back, light if k <= j else CORE)


def silo(v, x, z, r, h, seed=0, bands=None):
    mass(v, x, z, r, r, r, [(1, 0), (2, 0), (2.01, .4), (h - r * .8, .4)] + dome(h - r * .8, h, r, .4), per=3, gr=(1,), rings=(1, h // 2), bands=bands, head=round(h - r * .8))
    v.set(x, h, z, RIM[0]); v.fill(x, h + 1, z, x, h + 2, z, M + 'polished_blackstone_wall'); v.set(x, h + 3, z, lamp('up'))


def tooth(v, x, z, hx, hz, h, r=2.5, bands=None, per=3, gr=(2,), y0=1):
    """Rounded block: narrow foot, swollen belly, round head."""
    k = min(hx, hz); mass(v, x, z, hx, hz, r, [(y0, .7), (y0 + 1.5, .1), (y0 + h * .45, 0), (y0 + h - 2.6, .4)] + dome(y0 + h - 2.6, y0 + h, k, .4, 2.6), per, gr, bands, head=round(y0 + h - 2.6))


def crate(v, x, z, h=1, y=1):
    for i in range(h): v.set(x, y + i, z, M + 'barrel[facing=up]')
def bunk(v, x, y, z, f):
    dx, _, dz = DIRS[f]; v.set(x, y, z, f'{M}black_bed[facing={f},part=foot]'); v.set(x + dx, y, z + dz, f'{M}black_bed[facing={f},part=head]')
def table(v, x1, x2, y, z1, z2):
    v.fill(x1, y, z1, x2, y, z2, sl(RIM, 'top'))


# ------------------------------------------------------------------------------------------------ CARTHAG
def ramp_edge(z): return max(1., min(14., 1 + (21 - z) / 2))              # height of the walking surface

def carthag():
    v = V()
    # ---- the citadel: two battered tiers, a spine over the nave, two round-headed towers
    mass(v, 0, -25, 27.5, 19.5, 6, [(1, 0), (3, .2), (10, 1.8), (11, 1.2), (12, .6), (13, .8), (14, 1.8)], per=3, bands={9: RED, 5: WHITE}, rings=(12, 13), foot=2)
    mass(v, 0, -26, 21.5, 16.5, 6, [(13, 0), (15, .2), (20, 1.4), (21, .6), (22, .4), (23, 1), (24, 2.4)], per=3, bands={18: RED}, rings=(21, 22))
    for s, h in ((-1, 45), (1, 41)):
        x, z = 15 * s, -24
        ys = [y for y in range(27, h - 9, 4)]
        mass(v, x, z, 8.5, 8.5, 8.5, [(22, 0), (24, 0), (25, .5), (h - 8, 1.2), (h - 7.9, .1), (h - 6.6, .1), (h - 6.5, 1)] + dome(h - 6.5, h, 8.5, 1), per=3, gr=(1,),
             bands={**{y: WHITE for y in ys}, **{y + 1: WHITE for y in ys}, h - 5: RED}, rings=[y + 2 for y in ys] + [h - 8, h - 7], head=h - 6)
        v.set(x, h, z, RIM[0]); v.fill(x, h + 1, z, x, h + 3, z, M + 'polished_blackstone_wall'); v.set(x, h + 4, z, lamp('up'))
        # small shoulder drum behind each tower
        mass(v, 17 * s, -36, 5.5, 5.5, 5.5, [(20, 0), (32 - 3 * s, .5)] + dome(32 - 3 * s, 36 - 3 * s, 5.5, .5), per=3, gr=(1,), bands={28: RED}, head=32 - 3 * s)
    mass(v, 0, -23, 11.5, 17.5, 5, [(13, 0), (16, .1), (28, .8)] + dome(28, 38, 11.5, .8, 2.4), per=3, gr=(1,), rings=(27,), head=28)
    for z in range(-34, -10, 6):                                            # vertebrae
        for x in range(-1, 2): v.put(x, 38, z, RIM[0]); v.put(x, 38, z + 1, st(RIM, 'north'))
    # ---- bastions beside the ramp, each with a round red gill
    for s in (-1, 1):
        x = 15 * s
        mass(v, x, -4, 6.5, 6.5, 6.5, [(1, -.3), (4, 0), (14, .9), (14.1, .2), (16, .2), (16.1, 1)] + dome(16.1, 21, 6.5, 1), per=3, gr=(1,), rings=(14, 15), foot=2, head=16)
        for i in range(-4, 5):
            for j in range(-4, 5):
                q = np.hypot(i, j)
                if q < 4.4:
                    for z in range(1, 3): v.set(x + i, 8 + j, z, RIM[0] if q > 3.3 else DARK)
                    v.set(x + i, 8 + j, 0, CORE if q > 3.3 else SHR)
                    if 3.3 < q: v.set(x + i, 8 + j, 3, RIM[0])
                    else: v.set(x + i, 8 + j, 2, AIR); v.set(x + i, 8 + j, 1, RG if j % 2 == 0 else DARK)
    # ---- terrace edge: low teeth
    for x in range(-24, 25):
        for z in range(-43, -5):
            if (x, 13, z) in v.b and full(v.get(x, 13, z)) and v.get(x, 14, z) is None:
                e = any(v.get(x + a, 13, z + b) is None or not full(v.get(x + a, 13, z + b)) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))
                if e and (abs(x) > 5 or z < -12): v.set(x, 14, z, RIB[0] if (x + z) % 3 else sl(RIM))

    # ---- the ramp
    for z in range(-9, 21):
        h = ramp_edge(z); f = int(h)
        for x in range(-8, 9):
            a = abs(x)
            if a >= 7 and z > 19: continue
            if a >= 6:
                k = h + 1.5; g = int(k)
                if a == 8 and z % 3 == 0: continue
                if z < -5 and a > 7: continue
                v.fill(x, 0, z, x, g - 1, z, DARK if a == 7 and z % 3 == 0 else RIB[0])
                if k > g: v.set(x, g, z, sl(RIB))
                continue
            v.fill(x, 0, z, x, f - 1, z, DARK if a == 5 else CORE)
            if h > f: v.set(x, f, z, sl(TILE if a in (0, 1, 5) else RIM))
            else: v.set(x, f - 1, z, RG if x == 0 else TILE[0] if a in (1, 5) else RIM[0]); x or f < 2 or v.set(0, f - 2, z, SHR)
            for y in range(f if h == f else f + 1, f + 6): v.set(x, y, z, AIR)
        for x in (-6, 6):
            if z % 6 == 1: v.set(x, int(h + 1.5) + (h % 1 == 0), z, lamp('up')); 
    # street passing under the ramp
    for z in range(-1, 4):
        for x in range(-8, 9):
            for y in range(1, 6 if abs(z - 1) < 2 else 5): v.set(x, y, z, AIR)
            v.set(x, 0, z, TILE[0])
        if z in (-1, 3):
            for x in range(-8, 9): v.set(x, 5, z, st(RIM, 'north' if z < 1 else 'south', 'top'))
    for x in (-4, 0, 4): v.set(x, 5, 1, lamp('down'))
    for x in range(-8, 9): v.set(x, 6, 1, RIM[0])

    # ---- Rabban's hall: ribbed nave, every line runs to one slot of white light
    Z0, Z1, W, H = -35, -9, 8.6, 20.
    half = lambda Y: W * np.clip(1 - np.clip((Y - 14) / H, 0, 1) ** 1.8, 0, 1) ** .62
    def nave(X, Y, Z, k=0.):
        rb = (np.floor(Z).astype(int) - Z1) % 3 == 0
        return np.maximum.reduce([np.abs(X - .5) - half(Y - k * .5) - k + rb * (1. if not k else 0), 14 - Y, Z0 - k - Z, Z - Z1 - 1])
    for x in range(-11, 12):
        for y in range(14, 36):
            for z in range(Z0 - 2, Z1 + 1):
                if float(nave(np.float64(x + .5), np.float64(y + .5), np.float64(z + .5), 2.)) < 0: v.set(x, y, z, RIB[0] if (z - Z1) % 3 == 0 else DARK if (z - Z1) % 3 == 1 else WALL[0])
    t = V(); t.sculpt(nave, (-10, 14, Z0, 9, 35, Z1), lambda x, y, z: 'air')
    solid = V(); solid.sculpt(lambda X, Y, Z: -nave(X, Y, Z), (-10, 14, Z0, 10, 34, Z1), lambda x, y, z: RIB if (z - Z1) % 3 == 0 else WALL)
    for k in t.b: v.set(*k, AIR)
    for k, s in solid.b.items():
        if not full(s) and k in t.b: v.b[k] = s
    for z in range(Z0, Z1 + 1):
        for x in range(-9, 10): v.set(x, 13, z, BAS if abs(x) < 2 else WALL[0] if z % 6 else TILE[0])
        if (z - Z1) % 3 == 1:                                              # low slits of light between the ribs
            for s in (-1, 1):
                x = next(x for x in range(6, 12) if v.get(x * s, 16, z) not in (AIR, None)); v.set(x * s, 16, z, WG); v.set((x + 1) * s, 16, z, SEA)
    for x in range(-9, 10):                                                # apse: standing ribs around the slot
        for y in range(14, 35):
            if v.get(x, y, Z0) == AIR:
                a = abs(x); w = 1 if y < 31 else 0
                if a <= w: v.set(x, y, Z0 - 1, WG); v.set(x, y, Z0 - 2, SEA)
                else:
                    v.set(x, y, Z0 - 1, RIB[0]); v.set(x, y, Z0, RIB[0] if a % 3 == 2 else AIR)
    for i, (z, w) in enumerate(((-31, 6), (-32, 5), (-33, 4))):            # dais and the long low seat
        for x in range(-w, w + 1): v.fill(x, 14, z, x, 13 + i, z, WALL[0]); v.set(x, 14 + i, z, sl(RIM) if i == 9 else st(RIM, 'north'))
    for x in range(-4, 5): v.fill(x, 14, -34, x, 16, -34, WALL[0])
    for x in range(-3, 4): v.set(x, 17, -34, st(RIB, 'north')) if abs(x) < 3 else v.set(x, 17, -34, RIB[0])
    for x in (-3, 3): v.set(x, 18, -34, sl(RIB))
    for s in (-1, 1):
        for z in (-13, -19, -25):                                          # blocks of stone with a red heart along the aisle
            v.fill(5 * s, 14, z, 5 * s, 15, z, RIB[0]); v.set(5 * s, 16, z, lamp('up')); v.set(5 * s, 14, z + 1, st(RIB, 'north')); v.set(5 * s, 14, z - 1, st(RIB, 'south'))
        v.banner(5 * s, 14, -29, 'harkonnen'); 
    v.chest(-4, 14, -28, 'east', 'harkonnen')
    # ---- the great opening: rim of ribs, metal lattice in the upper part, light in the frame
    for z in range(-9, -4):
        for x in range(-7, 8):
            for y in range(14, 30):
                q = np.hypot(x / 6.3, max(0, y - 20) / 8.6)
                if q < .8: v.set(x, y, z, AIR)
                elif q < 1.02 and y > 13 and v.get(x, y, z): v.set(x, y, z, (RG if y % 3 else RIM[0]) if z == -6 else SHR if z == -7 and y % 3 else RIM[0])
    for x in range(-6, 7):
        for y in range(18, 29):
            if v.get(x, y, -8) == AIR and np.hypot(x / 6.3, max(0, y - 20) / 8.6) < .82:
                if abs(x) in (0, 3) or y in (18, 22, 26) : v.set(x, y, -8, RIM[0] if y in (18, 22, 26) and abs(x) in (0, 3) else M + 'polished_blackstone_wall' if abs(x) in (0, 3) else BARS)
                else: v.set(x, y, -8, BARS)
    for x in range(-5, 6):
        for z in range(-9, -4): v.set(x, 13, z, TILE[0] if abs(x) != 5 else RIM[0])

    for x in range(-8, 9):                                                 # brow over the opening: triangular blinds
        for j in range(3):
            a = abs((x + 3) % 6 - 3)
            z = next(z for z in range(-4, -20, -1) if full(v.get(x, 30 + j, z)))
            v.set(x, 30 + j, z, WG if a <= j else DARK)
            if v.get(x, 30 + j, z) == WG: v.set(x, 30 + j, z - 1, SEA)
    # ---- council room in the second tier, west of the nave
    room(v, -18, 14, -33, -12, 18, -21, floor=BAS, gill=(16, RED))
    air(v, -11, 14, -28, -5, 16, -27)
    for x in range(-11, -6): v.set(x, 17, -28, RIM[0]); v.set(x, 17, -27, RIM[0])
    for x in (-11, -10, -9):
        for z in (-29, -26):
            for y in (14, 15, 16): v.set(x, y, z, RIM[0])
    table(v, -16, -14, 14, -30, -24); v.set(-15, 15, -29, M + 'red_carpet'); v.set(-15, 15, -26, POWDER.replace('_powder', '')); v.set(-14, 15, -28, M + 'gray_carpet'); v.set(-16, 15, -25, M + 'candle[candles=3,lit=true]')
    for z in range(-30, -23, 2): v.set(-17, 14, z, st(WALL, 'west')); v.set(-13, 14, z, st(WALL, 'east'))
    v.set(-15, 18, -27, lamp('down', 'yellow')); v.set(-15, 18, -31, lamp('down')); v.set(-15, 18, -23, lamp('down')); v.set(-18, 14, -22, M + 'lectern[facing=east]'); crate(v, -12, -33, 2, 14)

    # ---- rooms at the foot of the citadel: armoury (west), spice vault (east)
    room(v, -23, 1, -30, -13, 6, -18, gill=(3, WHITE)); door(v, -28, -24, 'west', depth=5)
    for z in range(-29, -18, 2): v.set(-13, 1, z, M + ('smithing_table' if z % 4 == 3 else 'grindstone[face=floor,facing=west]')); 
    for z in (-28, -20): v.fill(-19, 1, z, -17, 1, z, sl(RIM, 'top')); v.set(-18, 2, z, M + 'red_carpet')
    for x in range(-22, -13, 2): v.set(x, 1, -30, M + 'barrel[facing=south]'); v.set(x, 2, -30, M + 'barrel[facing=south]')
    v.chest(-15, 1, -18, 'north', 'harkonnen')
    for x, z in ((-20, -24), (-15, -24)): v.set(x, 6, z, lamp('down', 'yellow'))
    for z in (-27, -21): v.fill(-18, 1, z, -18, 6, z, RIM[0]); v.set(-18, 5, z + 1, st(RIM, 'north', 'top')); v.set(-18, 5, z - 1, st(RIM, 'south', 'top'))
    room(v, 13, 1, -30, 23, 6, -18, gill=(3, RED)); door(v, 28, -24, 'east', depth=5)
    for x0, z0 in ((14, -29), (14, -21), (20, -29), (20, -21)):            # four bins of spice
        for x in range(x0, x0 + 3):
            for z in range(z0, z0 + 3): v.set(x, 1, z, POWDER if (x - x0, z - z0) == (1, 1) else sl(RIM) if (x + z) % 2 else M + 'orange_concrete')
        v.set(x0 + 1, 2, z0 + 1, SPICE)
    v.chest(18, 1, -30, 'south', 'harkonnen_epice'); v.set(18, 6, -24, lamp('down', 'yellow')); v.set(14, 6, -24, lamp('down', 'yellow')); v.set(18, 6, -28, lamp('down', 'yellow'))

    # ---- west: the barracks, four teeth in a row, one long dormitory
    for i, (z, h) in enumerate(((-34, 11), (-25, 13), (-16, 12), (-7, 10))):
        tooth(v, -38, z, 6.5, 5.2, h, 3, bands={6: RED} if i % 2 else {6: WHITE})
    room(v, -42, 1, -36, -34, 5, -5, gill=(4, WHITE))
    for z in range(-34, -7, 4):
        bunk(v, -41, 1, z, 'west'); bunk(v, -35, 1, z, 'east'); v.set(-42, 1, z + 1, M + 'barrel[facing=up]'); v.set(-34, 1, z + 1, M + 'barrel[facing=up]'); v.set(-42, 2, z + 1, M + 'candle[candles=2,lit=true]')
    for z in range(-34, -6, 6): v.set(-38, 5, z, lamp('down', 'yellow'))
    for z in (-26, -16): table(v, -38, -38, 1, z, z + 2)
    door(v, -32, -16, 'east', depth=3); door(v, -32, -29, 'east', depth=3); v.chest(-38, 1, -36, 'south', 'harkonnen')
    # ---- east: spice yard, three silos, refinery with its stacks
    silo(v, 37, -36, 6, 27, bands={y: RED for y in (9, 15, 20)}); silo(v, 39, -24, 4.8, 17, bands={8: RED}); silo(v, 34, -14, 3.8, 12)
    for a, b, y in (((37, -30), (38, -28), 8), ((38, -20), (35, -17), 7)):
        for z in range(a[1], b[1] + 1): v.fill(a[0] if z < (a[1] + b[1]) / 2 else b[0], y, z, a[0], y, z, M + 'polished_basalt[axis=z]')
    mass(v, 36, -1, 7.5, 6.5, 3, [(1, .3), (3, 0), (8, .6), (9, .1), (10, .1)] + dome(10, 13, 6.5, .3, 2.4), per=3, bands={7: RED}, rings=(9,), head=10)
    room(v, 31, 1, -5, 41, 6, 3, gill=(5, RED)); door(v, 28, -1, 'west', w=2, h=4, depth=4)
    for x, h in ((33, 17), (37, 20), (40, 15)):
        for y in range(11, h): v.set(x, y, -4, M + 'polished_basalt[axis=y]'); [v.put(x + a, y, -4 + b, RIM[0]) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)) if y % 4 == 0]
        v.set(x, h, -4, M + 'campfire[facing=north,lit=true,signal_fire=false]')
    for z in (-4, 0): 
        v.fill(38, 1, z, 40, 3, z + 2, 'create:industrial_iron_block'); v.set(37, 2, z + 1, RG); v.set(38, 2, z + 1, SHR); v.fill(39, 4, z + 1, 39, 6, z + 1, M + 'polished_basalt[axis=y]'); v.set(37, 1, z + 1, M + 'cauldron')
    v.set(33, 1, -5, M + 'blast_furnace[facing=south,lit=true]'); v.set(34, 1, -5, M + 'blast_furnace[facing=south,lit=true]'); v.set(32, 1, 3, SPICE); v.set(33, 1, 3, M + 'barrel[facing=up]'); v.set(34, 6, -1, lamp('down', 'yellow'))
    for x, z, h in ((30, -20, 2), (31, -20, 1), (31, -9, 2), (30, -30, 1), (30, -31, 2)): crate(v, x, z, h)
    # gantry over the yard
    for z in (-32, -10):
        for x in (29, ): v.fill(x, 1, z, x, 9, z, RIM[0]); v.set(x, 1, z + 1, st(RIM, 'north')); v.set(x, 1, z - 1, st(RIM, 'south'))
    for z in range(-32, -9): v.set(29, 10, z, RIM[0] if z % 3 else BAS)
    v.fill(29, 7, -22, 29, 9, -22, CHAIN); v.set(29, 6, -22, 'create:industrial_iron_block'); v.set(29, 5, -22, SPICE)

    # ---- south-west: landing pad on a swollen drum
    px, pz = -27, 24
    mass(v, px, pz, 12.5, 12.5, 12.5, [(1, 0), (2, 0), (4, .8), (4.01, 0), (5, 0)], per=3, gr=(1,), rings=(4,), bands={2: RED}, top=None)
    for x in range(px - 12, px + 13):
        for z in range(pz - 12, pz + 13):
            q = np.hypot(x - px, z - pz)
            if q < 11.6: v.set(x, 4, z, RIM[0] if 7.4 < q < 8.6 else M + 'red_concrete' if q < 1.5 else TILE[0] if (x - px) % 4 == 0 or (z - pz) % 4 == 0 else BAS)
            if 9.6 < q < 10.6 and (abs(x - px) in (0, 7) or z == pz): v.set(x, 4, z, SHR)
    for i in range(5):
        for z in range(pz - 1, pz + 2): x = px + 12 + i; v.fill(x, 1, z, x, 4 - i, z, CORE); v.set(x, 4 - i, z, st(TILE, 'west')) if i else v.set(x, 4, z, TILE[0]); air(v, x, 5 - i, z, x, 9, z)
    mass(v, -38, 34, 3.5, 3.5, 3.5, [(1, 0), (12, .6), (12.1, 0), (14, 0), (14.1, .2)] + dome(14.1, 17.5, 3.5, .2), per=2, gr=(1,), rings=(12,), bands={13: WHITE + (1,)}, head=14)   # control tower
    crate(v, -18, 29, 2); crate(v, -17, 30, 1); crate(v, -16, 29, 1)
    # ---- south-east: workshop and the quarter of the workers
    mass(v, 24, 18, 8.5, 6.5, 3, [(1, .4), (3, 0), (8, .5)] + dome(8, 12, 6.5, .5, 2.6), per=3, bands={5: RED}, head=8)
    room(v, 18, 1, 14, 30, 6, 22, gill=(4, WHITE)); door(v, 15, 18, 'west', w=1, h=3, depth=4)
    for x in range(20, 30, 3): v.set(x, 1, 14, M + 'smithing_table'); v.set(x + 1, 1, 14, M + 'crafting_table'); v.set(x, 1, 22, 'create:industrial_iron_block'); v.set(x + 1, 1, 22, M + 'anvil[facing=east]')
    v.fill(24, 1, 17, 26, 1, 19, 'create:industrial_iron_block'); v.fill(24, 2, 18, 26, 2, 18, 'create:andesite_casing'); v.fill(25, 3, 18, 25, 6, 18, CHAIN)
    v.chest(30, 1, 18, 'west', 'giedi_usine'); v.set(21, 6, 18, lamp('down', 'yellow')); v.set(28, 6, 18, lamp('down', 'yellow'))
    for x, z, a, b, h in ((40, 12, 4, 4, 13), (38, 22, 4.5, 4.5, 17), (33, 32, 4.5, 4.5, 10), (24, 35, 4, 4.5, 15), (16, 32, 3.5, 3.5, 8), (41, 31, 3, 3.5, 8)): tooth(v, x, z, a, b, h, 2.6, bands={h // 2: RED, h // 2 + 4: WHITE} if h > 9 else {4: RED}, gr=(1,))
    # ---- skyline at the back
    tooth(v, -36, -42, 3.5, 2.5, 18, 2.4, gr=(1,), bands={8: RED, 12: RED})
    # ---- the gate of the avenue: two stepped towers, a lattice between them
    for s in (-1, 1):
        mass(v, 10 * s, 37, 4.5, 4.5, 4.5, [(1, -.3), (3, 0), (10, .6), (10.1, -.3), (11.5, -.3), (11.6, 1)] + dome(14 - s, 17 - s, 4.5, 1), per=2, gr=(1,), rings=(10, 11), bands={6: RED}, head=12)
        v.banner(6 * s, 1, 41, 'harkonnen')
    for x in range(-6, 7):
        for y in range(7, 12):
            if y in (7, 11) or abs(x) % 3 == 0: v.set(x, y, 37, RIM[0])
            else: v.set(x, y, 37, BARS)
        v.set(x, 12, 37, sl(RIB) if x % 2 else RIB[0])
    for x in (-4, 0, 4): v.set(x, 6, 37, lamp('down'))
    # low stelae with red light along the avenue
    for z in (24, 29, 34):
        for s in (-1, 1): v.fill(6 * s, 1, z, 6 * s, 2, z, RIB[0]); v.set(6 * s, 3, z, lamp('up')); v.set(6 * s, 1, z + 1, st(RIB, 'north')); v.set(6 * s, 1, z - 1, st(RIB, 'south'))

    # ---- ground
    w = wave(5)
    def inside(x, z):
        a = np.arctan2(z, x); return (abs(x / 43.5) ** 5 + abs(z / 43.5) ** 5) ** .2 * 43.5 - 41.5 - 1.6 * w(a)
    def pave(x, z):
        if abs(x) < 5 and z > 20: return RIM[0] if abs(x) == 4 else BAS if x == 0 else TILE[0] if z % 4 == 0 else RIB[0]
        return paving(x, z)
    ground(v, inside, 2.6, pave)
    for k in [k for k in v.b if abs(k[0]) > 45 or abs(k[2]) > 45]: del v.b[k]
    v.mark(0, 14, -13, 'carthag_officer')
    for p in ((-3, 14, -11), (3, 14, -11), (-3, 14, -24), (3, 14, -24), (-4, 14, -5), (4, 14, -5), (-3, 1, 22), (3, 1, 22), (-29, 1, -12), (22, 1, 8), (-11, 1, 7), (11, 1, 7)): v.mark(*p, 'carthag_g')
    v.save('carthag')


# ------------------------------------------------------------------------------------------------ FORT
def harkonnen_fort():
    """Way of the assault: gate (or the breach beside it), court, guard hall of the keep, stair along the east wall, captain's room above."""
    v = V(); W = 22.5
    # curtain wall: teeth side by side, walk at y = 9 behind round merlons
    mass(v, 0, 0, W, W, 7, [(1, -.5), (3, 0), (8, 1), (9, 1)], per=4, gr=(2,), bands={4: RED}, foot=2)
    def edge(x, z):                                                        # distance inside the outline
        a, b = abs(x) - (W - 7), abs(z) - (W - 7); return 7 - (np.hypot(a, b) if a > 0 and b > 0 else max(a, b))
    for x in range(-23, 24):
        for z in range(-23, 24):
            e = edge(x, z)
            if e > 4.4: 
                for y in range(1, 9): v.rm(x, y, z)
            elif 3.4 < e: 
                for y in range(1, 9): v.set(x, y, z, DARK if (x if abs(x) < 15 else z) % 4 == 2 and 1 < y < 7 else WALL[0] if y < 7 else RIM[0])
            if 1.8 < e <= 4.4: v.set(x, 8, z, TILE[0])
            if .9 < e <= 1.8:
                u = x if abs(x) < abs(z) else z; v.set(x, 9, z, RIB[0]); v.set(x, 10, z, RIB[0] if u % 4 in (0, 1) else sl(RIB)); 
                if u % 4 in (0, 1): v.set(x, 11, z, sl(RIB))
    # corner towers
    for sx in (-1, 1):
        for sz, h in ((1, 18), (-1, 15)):
            mass(v, 18 * sx, 18 * sz, 5.5, 5.5, 5.5, [(1, -.4), (3, 0), (h - 6, .8), (h - 5.9, 0), (h - 4, 0), (h - 3.9, 1)] + dome(h - 3.9, h, 5.5, 1), per=3, gr=(1,), rings=(h - 6, h - 5), bands={5: RED, h - 7: WHITE}, head=h - 4, foot=2)
            v.set(18 * sx, h, 18 * sz, RIM[0]); v.set(18 * sx, h + 1, 18 * sz, lamp('up'))
    for x in range(-22, 23):                                               # the walk goes through the towers
        for z in range(-22, 23):
            if 1.8 < edge(x, z) <= 4.4 and abs(x) > 11 and abs(z) > 11: v.set(x, 8, z, TILE[0]); air(v, x, 9, z, x, 11, z)
    for sx in (-1, 1):
        for sz in (-1, 1): v.set(18 * sx, 11, 19 * sz, lamp('down', 'yellow'))
    # ---- keep: battered hall, second tier, two round towers in front, the great drum behind
    mass(v, 0, -11, 14.5, 10.5, 5, [(1, -.5), (3, 0), (10, 1), (11, 0), (12, 0), (13, 1.2)], per=3, bands={9: RED}, rings=(11, 12), foot=2)
    mass(v, 0, -12, 11.5, 9.5, 5, [(12, 0), (19, .5), (19.1, 0), (21, 0)] + dome(21, 25, 9.5, .4, 2.6), per=3, gr=(1,), rings=(19, 20), head=21)
    mass(v, 0, -15, 7.5, 7.5, 7.5, [(20, 0), (28, .8), (28.1, 0), (29.5, 0), (29.6, .8)] + dome(29.6, 33, 7.5, .8), per=3, gr=(1,), rings=(28, 29), bands={24: WHITE, 25: WHITE, 27: RED}, head=30)
    v.set(0, 33, -15, RIM[0])
    for s, h in ((-1, 27), (1, 24)):
        mass(v, 12 * s, -4, 5.5, 5.5, 5.5, [(1, -.4), (3, 0), (h - 7, .8), (h - 6.9, 0), (h - 5, 0), (h - 4.9, .8)] + dome(h - 4.9, h, 5.5, .8), per=3, gr=(1,), rings=(h - 7, h - 6), bands={6: RED, 14: WHITE, 15: WHITE}, head=h - 5, foot=2)
        v.set(12 * s, h, -4, RIM[0]); v.fill(12 * s, h + 1, -4, 12 * s, h + 2, -4, M + 'polished_blackstone_wall'); v.set(12 * s, h + 3, -4, lamp('up'))
    # guard hall: ribbed, two rows of pillars, a slot of white light at the end of the axis
    room(v, -10, 1, -18, 5, 8, -4, gill=(3, RED)); door(v, 0, 0, 'south', w=2, h=5, depth=4)
    for z in (-15, -11, -7):
        for x in (-7, 2):
            v.fill(x, 1, z, x, 8, z, RIB[0]); 
            for y, h2 in ((1, 'bottom'), (8, 'top')):
                for d, o in DIRS.items(): v.set(x + o[0], y, z + o[2], st(RIB, OPP[d], h2))
            v.set(x, 5, z + 1, lamp('south')) if z == -7 else None
    for y in range(2, 8): v.fill(-3, y, -19, -2, y, -19, WG); v.fill(-3, y, -20, -2, y, -20, SEA)
    table(v, -4, -1, 1, -13, -12); v.set(-3, 2, -13, M + 'candle[candles=3,lit=true]'); v.set(-1, 2, -12, M + 'red_carpet')
    for x in range(-4, 0): v.set(x, 1, -11, st(WALL, 'south')); v.set(x, 1, -14, st(WALL, 'north'))
    for z in (-17, -15): bunk(v, -9, 1, z, 'west')
    for z in (-13, -10, -9): v.set(-10, 1, z, M + 'barrel[facing=up]')
    v.set(-10, 1, -6, M + 'smithing_table'); v.set(-10, 1, -5, M + 'grindstone[face=floor,facing=east]')
    for x, z in ((-3, -9), (-3, -16)): v.set(x, 8, z, lamp('down', 'yellow'))
    # stair shaft behind the east wall of the hall
    air(v, 6, 1, -5, 6, 3, -4); v.fill(6, 4, -5, 6, 4, -4, RIM[0]); air(v, 7, 1, -5, 9, 4, -4)
    for i in range(13):                                                    # z = -6 .. -18
        z = -6 - i
        for x in (7, 8, 9):
            v.fill(x, 1, z, x, i, z, CORE) if i else None
            v.set(x, 1 + i, z, st(TILE, 'north')); air(v, x, 2 + i, z, x, 5 + i, z)
        for x in (6, 10):
            for y in range(1 + i, 6 + i): 
                if y < 14: v.set(x, y, z, DARK if i % 3 == 1 else RIB[0])
        if i % 4 == 2: v.set(10, 4 + i, z, RG); v.set(11, 4 + i, z, SHR)
    # ---- captain's room under the drum: oval vault, wall of triangular blinds over the court
    for x in range(-11, 11):
        for y in range(13, 22):
            for z in range(-20, -3):
                q = abs((x + .5) / 9.4) ** 3 + abs((z + 12) / 7.6) ** 3; hgt = 14 + 6.2 * (1 - min(1, q)) ** .4
                if q < 1 and 14 <= y < hgt: v.set(x, y, z, AIR)
                elif q < 1 and y == 13 and not (x in (7, 8, 9) and z < -9): v.set(x, y, z, BAS if (x + z) % 7 else TILE[0])
                elif q < 1.75 and y > 13 and x not in range(-6, 6) or q < 1.75 and z < -12 and y > 13: 
                    if full(v.get(x, y, z)) or q < 1.3 and y < 19 and abs(x) < 12: v.set(x, y, z, DARK if (z if abs(x) > 7 else x) % 3 == 0 else RIB[0])
                if x in (7, 8, 9) and z in range(-19, -9) and 13 <= y < 18 and y > 1 - z - 6 + 0: v.set(x, y, z, AIR)
    for i in range(8, 13):
        for x in (7, 8, 9): v.set(x, 1 + i, -6 - i, st(TILE, 'north')); air(v, x, 2 + i, -6 - i, x, 5 + i, -6 - i)
    for x in (7, 8, 9):
        v.set(x, 13, -19, TILE[0]); air(v, x, 14, -19, x, 17, -19)
    v.fill(6, 13, -19, 6, 13, -17, TILE[0]); air(v, 5, 14, -19, 6, 16, -17)
    for z in range(-16, -8): v.set(6, 13, z, RIB[0]); v.set(6, 14, z, M + 'polished_blackstone_wall')
    for x in range(7, 10): v.set(x, 13, -9, RIB[0]); v.set(x, 14, -9, M + 'polished_blackstone_wall')
    for x in range(-6, 7):                                                 # the blinds
        for z in range(-6, 0):
            for y in range(14, 19): v.set(x, y, z, AIR) if z < -3 else v.rm(x, y, z)
        for y in range(14, 20): v.set(x, y, -3, RIM[0] if y in (14, 19) or abs(x) == 6 else DARK)
        v.set(x, 13, -3, TILE[0]); v.set(x, 20, -3, RIB[0]); v.set(x, 19, -4, st(RIB, 'south', 'top')); v.set(x, 13, -4, BAS); v.set(x, 13, -5, BAS)
    blinds(v, -5, 5, 15, -3, light=None)
    table(v, -3, 1, 14, -13, -12); v.set(-1, 14, -14, st(WALL, 'north')); v.set(-3, 15, -12, M + 'red_carpet'); v.set(1, 15, -13, M + 'candle[candles=4,lit=true]'); v.set(-1, 15, -12, M + 'gray_carpet')
    for y in range(14, 19): v.set(-1, y, -19, WG); v.set(-1, y, -20, SEA)
    v.set(-1, 14, -18, st(RIB, 'north')); v.set(-2, 14, -18, RIB[0]); v.set(0, 14, -18, RIB[0])
    bunk(v, -8, 14, -13, 'west'); v.chest(-8, 14, -10, 'east', 'harkonnen_capitaine'); v.set(-8, 14, -11, M + 'barrel[facing=up]'); v.banner(-4, 14, -17, 'harkonnen', 0); v.banner(2, 14, -17, 'harkonnen', 0)
    v.set(-5, next(y for y in range(14, 25) if v.get(-5, y, -12) != AIR) - 1, -12, lamp('down')); v.set(3, next(y for y in range(14, 25) if v.get(3, y, -12) != AIR) - 1, -12, lamp('down')); v.set(-1, next(y for y in range(14, 25) if v.get(-1, y, -8) != AIR) - 1, -8, lamp('down', 'yellow'))
    # ---- gate: two swollen towers, raised portcullis, and a badly mended breach west of it
    for s in (-1, 1):
        mass(v, 6 * s, 21, 3.5, 3.5, 3.5, [(1, -.4), (3, 0), (10, .5), (10.1, -.2), (12, -.2), (12.1, .6)] + dome(12.1, 15.5 - s * .5, 3.5, .6), per=2, gr=(1,), rings=(10, 11), bands={5: RED, 6: RED}, head=12, foot=2)
    v.fill(-3, 6, 19, 3, 10, 23, RIB[0]); v.fill(-3, 11, 19, 3, 11, 19, RIB[0]); v.fill(-3, 11, 23, 3, 11, 23, RIB[0]); 
    for x in range(-3, 4): v.set(x, 12, 23, RIB[0] if x % 2 else sl(RIB)); v.set(x, 9, 24, st(RIM, 'north', 'top')); v.fill(x, 9, 23, x, 11, 23, RIB[0] if x % 2 else DARK)
    air(v, -9, 9, 20, 9, 9, 20); air(v, -10, 9, 19, 10, 11, 20); v.fill(-3, 8, 20, 3, 8, 22, TILE[0]); air(v, -3, 9, 20, 3, 11, 22)
    for x in range(-10, 11): v.set(x, 8, 19, TILE[0]); v.set(x, 8, 20, TILE[0])
    air(v, -2, 1, 17, 2, 5, 24)
    for z in range(17, 25):
        for x in range(-2, 3): v.set(x, 0, z, RIM[0] if x == 0 else TILE[0])
        for s in (-1, 1): v.fill(3 * s, 1, z, 3 * s, 5, z, RIB[0] if z % 3 else DARK) if z < 24 else None
    blinds(v, -3, 3, 6, 23, RG, SHR)
    for x in range(-2, 3): v.set(x, 5, 23, BARS); v.set(x, 4, 23, BARS)
    for z in (19, 21): v.set(-2, 5, z, lamp('down')); v.set(2, 5, z, lamp('down'))
    w = wave(11)                                                           # fins on the curtain wall, sand blown against its foot
    for x in range(-24, 25):
        for z in range(-24, 25):
            e = edge(x, z); u = x if abs(z) > abs(x) else z
            if -1 < e < 0 and abs(u) < 13 and u % 4 == 0 and not (z > 0 and abs(x) < 16 and z > abs(x)):
                v.fill(x, 1, z, x, 6, z, RIB[0]); v.set(x, 7, z, st(RIB, OPP['south' if z > 0 else 'north'] if u == x else OPP['east' if x > 0 else 'west']))
            elif -1.6 < e < 0 and v.get(x, 1, z) is None and w(np.arctan2(z, x)) > .35 and not (z > 0 and abs(x) < 11): v.set(x, 0, z, M + 'sand'); v.set(x, 1, z, M + 'sand')
    for x in range(-15, -10):                                              # the breach: cracked, two blocks thick
        for z in range(17, 24):
            for y in range(1, 5):
                if np.hypot(x + 13, max(0, y - 2) * 1.1) < 2.3: v.set(x, y, z, (M + 'cracked_deepslate_bricks', M + 'cracked_deepslate_tiles', M + 'cobbled_deepslate')[(x * 5 + y * 3 + z) % 3] if z in (20, 21) else AIR)
    for x, z in ((-14, 24), (-12, 24), (-13, 16)): v.set(x, 1, z, M + 'cobbled_deepslate_slab[type=bottom]')
    v.set(-13, 5, 16, lamp('north'))
    # ---- court: barracks tooth (west), spice silo (east), stairs to the walk
    mass(v, -12, 9, 4.5, 5.5, 2.6, [(1, .3), (3, 0), (5, .4)] + dome(5, 8, 4.5, .4, 2.6), per=3, head=5)
    room(v, -14, 1, 6, -10, 4, 12); door(v, -7, 9, 'east', w=1, h=3, depth=3)
    for z in (6, 8, 11): bunk(v, -13, 1, z, 'west')
    v.chest(-12, 1, 12, 'north', 'harkonnen'); v.set(-10, 1, 12, M + 'barrel[facing=up]'); v.set(-10, 1, 6, M + 'barrel[facing=up]'); v.set(-12, 4, 9, lamp('down', 'yellow'))
    mass(v, 12, 9, 4.5, 4.5, 4.5, [(1, 0), (7, .3)] + dome(7, 11, 4.5, .3), per=3, gr=(1,), rings=(6,), bands={5: RED}, head=7)
    for x in range(9, 16):
        for z in range(6, 13):
            if np.hypot(x - 12, z - 9) < 3.3: air(v, x, 1, z, x, 6, z)
    door(v, 7, 9, 'west', w=1, h=3, depth=3); v.set(12, 7, 9, RIM[0]); v.set(12, 6, 9, lamp('down', 'yellow'))
    for x, z, s in ((13, 11, POWDER), (14, 11, M + 'orange_concrete'), (12, 11, sl(RIM)), (14, 7, SPICE), (13, 7, POWDER), (14, 8, SPICE)): v.set(x, 1, z, s)
    v.chest(14, 1, 9, 'west', 'harkonnen_epice')
    for i in range(8):                                                     # x = +-17: up to the walk, going north
        for s in (-1, 1):
            z = 6 - i; x = 17 * s
            v.fill(x, 1, z, x, i, z, RIB[0]) if i else None
            v.set(x, 1 + i, z, st(TILE, 'north')); air(v, x, 2 + i, z, x, 5 + i, z)
    for s in (-1, 1): v.fill(17 * s, 1, -2, 17 * s, 7, -2, RIB[0]); [(v.set(x * s, 8, z, TILE[0]), air(v, x * s, 9, z, x * s, 11, z)) for x in (17, 18, 19) for z in (-2, -3)]
    # lamps before the keep, stores
    for s in (-1, 1): v.fill(5 * s, 1, 4, 5 * s, 3, 4, RIB[0]); v.set(5 * s, 4, 4, lamp('up')); v.set(5 * s, 1, 5, st(RIB, 'north')); v.set(5 * s, 1, 3, st(RIB, 'south'))
    for x, z, h in ((6, 16, 2), (7, 16, 1), (7, 15, 1), (-6, 15, 1)): crate(v, x, z, h)
    def inside(x, z): return -edge(x, z) - .5 - 1.1 * w(np.arctan2(z, x))
    ground(v, inside, 1.6, lambda x, z: (RIM[0] if x == 0 else TILE[0]) if abs(x) < 3 and z > 0 else paving(x, z), h=5)
    for k in [k for k in v.b if abs(k[0]) > 24 or abs(k[2]) > 24]: del v.b[k]
    v.mark(-1, 14, -10, 'harkonnen', 'harkonnen_capitaine')
    for p in ((-1, 1, 15), (3, 1, 11), (-4, 1, 8), (0, 1, 3), (-3, 1, -7), (0, 1, -15), (4, 14, -7), (0, 9, 21), (-20, 9, 4), (20, 9, 4)): v.mark(*p, 'harkonnen', 'harkonnen_g')
    v.save('harkonnen_fort')


def rock(x, z):
    """Black rim that fits the sand of Arrakis and the rock of Giedi Prime."""
    return (M + 'blackstone', M + 'deepslate', BAS, M + 'cobbled_deepslate')[(x * 7 + z * 13 + x * z) % 4]

# ------------------------------------------------------------------------------------------------ BUNKER
def harkonnen_bunker():
    v = V()
    # carapace, higher at the front, sinking in black rock at the back
    mass(v, 0, -1, 8.5, 7.5, 4, [(1, 0), (3, .2), (4, .6)] + dome(4, 6, 5, .6, 2.2)[:6] + [(6, 3)], per=3, gr=(1,), head=4, foot=1)
    r = random.Random(4)
    for x in range(-10, 11):                                               # rubble banked against the back and the sides
        for z in range(-10, 6):
            h = 4.3 - 1.25 * max(0, np.hypot(max(0, abs(x) - 7), max(0, -z - 7)) - .3) - max(0, z + 1) * .5 + r.uniform(-.4, .4)
            if (abs(x) > 7 or z < -7) and h > .4:
                for y in range(1, int(h) + 1): v.put(x, y, z, rock(x, z + y))
                if h % 1 > .5: v.put(x, int(h) + 1, z, M + r.choice(('blackstone_slab', 'cobbled_deepslate_slab')) + '[type=bottom]')
    room(v, -5, 1, -6, 5, 4, 4, floor=TILE[0])
    # front: ribbed jaws, a row of triangular blinds each side of the door
    for x in range(-8, 9):
        a = abs(x)
        for y in range(1, 6): v.set(x, y, 6, RIB[0] if a in (2, 8) or y in (1, 5) else DARK); v.set(x, y, 5, WALL[0])
        for y in (2, 3, 4):
            q = abs(a - 5)
            if q <= y - 2 and 3 <= a <= 7: v.set(x, y, 6, WG); v.set(x, y, 5, SEA)
        v.set(x, 6, 6, st(RIM, 'north'))
        if a in (2, 8): v.fill(x, 1, 7, x, 5, 7, RIB[0]); v.set(x, 6, 7, st(RIB, 'north')); v.set(x, 6, 6, RIB[0]); v.set(x, 7, 6, st(RIB, 'north')); v.set(x, 1, 8, st(RIB, 'north'))
    air(v, -1, 1, 5, 1, 3, 9); v.fill(-1, 4, 6, 1, 4, 6, RIM[0]); v.set(0, 4, 7, lamp('down')); v.fill(-1, 4, 5, 1, 4, 5, RIM[0])
    for x in (-1, 1): v.set(x, 3, 6, st(RIM, 'west' if x < 0 else 'east', 'top'))
    for x in (-7, 7): v.fill(x, 1, 4, x, 4, 4, WALL[0])                      # no bare lamp behind the blinds
    # roof: flat crown reached by the ladder, round teeth, mast
    for x in range(-5, 6):
        for z in range(-6, 5):
            if v.get(x, 5, z): v.set(x, 5, z, (RIB if z % 3 else TILE)[0]); air(v, x, 6, z, x, 8, z)
            if abs(x) == 5 or z in (-6, 4): v.set(x, 6, z, RIB[0] if (x + z) % 3 else sl(RIB))
    for y in range(1, 6): v.set(-4, y, -6, M + 'ladder[facing=south]')
    v.set(-4, 6, -6, AIR); v.fill(-4, 1, -7, -4, 6, -7, RIB[0])
    v.set(3, 6, -4, RIM[0]); v.set(3, 7, -4, M + 'polished_blackstone_wall'); v.set(3, 8, -4, lamp('up')); v.banner(0, 6, 3, 'harkonnen', 0)
    # inside: bunks, bench, stores, war table
    for x in (1, 3): v.set(x, 1, -6, M + 'black_bed[facing=north,part=head]'); v.set(x, 1, -5, M + 'black_bed[facing=north,part=foot]')
    v.set(2, 1, -6, M + 'barrel[facing=up]'); v.set(2, 2, -6, M + 'candle[candles=2,lit=true]')
    v.chest(5, 1, -1, 'west', 'harkonnen'); v.chest(-5, 1, 0, 'east', 'harkonnen'); v.set(-5, 1, 2, M + 'smithing_table'); v.set(-5, 1, 3, M + 'grindstone[face=floor,facing=east]')
    v.set(5, 1, 2, M + 'barrel[facing=up]'); v.set(5, 2, 2, M + 'barrel[facing=up]'); v.set(5, 1, 3, M + 'barrel[facing=up]'); table(v, 2, 3, 1, -2, -1); v.set(2, 2, -1, M + 'red_carpet')
    v.set(-2, 4, -2, lamp('down', 'yellow')); v.set(2, 4, 2, lamp('down', 'yellow')); v.set(2, 4, -4, lamp('down'))
    w = wave(8)
    ground(v, lambda x, z: np.hypot(x, z * 1.02) - 8.6 - .8 * w(np.arctan2(z, x)) if z > 4 else (abs(x / 10) ** 4 + abs(z / 10) ** 4) ** .25 * 10 - 9.4 - .5 * w(np.arctan2(z, x)), 1.2, lambda x, z: TILE[0] if abs(x) < 2 and z > 5 else rock(x, z), h=4, soft=rock)
    for k in [k for k in v.b if abs(k[0]) > 10 or abs(k[2]) > 10]: del v.b[k]
    v.mark(0, 1, 0, 'harkonnen', 'harkonnen_g', 'harkonnen_poste')
    for p in ((-3, 1, 8), (3, 1, 8), (0, 6, 0), (-3, 6, 2)): v.mark(*p, 'harkonnen', 'harkonnen_g')
    v.save('harkonnen_bunker')

# ------------------------------------------------------------------------------------------------ WATCHTOWER
def harkonnen_watchtower():
    v = V()
    mass(v, 0, 0, 5.5, 5.5, 5.5, [(1, 0), (3, .2)] + dome(3, 7, 5.5, .2)[:7], per=3, gr=(1,), head=4)
    mass(v, 0, 0, 3.5, 3.5, 3.5, [(1, 0), (13, 0), (14, -.5), (15, -1.5), (16, -2)], per=2, gr=(1,), rings=(7, 12), bands={10: RED, 11: RED}, foot=6)
    mass(v, 0, 0, 5.5, 5.5, 5.5, [(16, 0), (17, 0)], per=3, gr=(), foot=0, rib=RIM)
    mass(v, 0, 0, 5.5, 5.5, 5.5, [(20, 0), (21, 0)] + dome(21, 23, 5.5, 0, 2.2)[:8], per=3, gr=(), foot=0, rib=RIM, head=21)
    for x in range(-6, 7):
        for z in range(-6, 7):
            q = np.hypot(x, z)
            if q < 3.4: air(v, x, 1, z, x, 3, z)
            if q < 1.9: air(v, x, 1, z, x, 15, z); v.set(x, 16, z, TILE[0])
            if q < 5.9:
                if (x, 16, z) in v.b and v.get(x, 16, z) != AIR: air(v, x, 17, z, x, 19, z)
            if 4.4 < q < 5.5:                                              # lattice all round, ribs at the eight points
                post = (abs(x), abs(z)) in ((5, 0), (0, 5), (4, 3), (3, 4))
                for y in (17, 18, 19): v.set(x, y, z, RIM[0] if post or y == 17 else BARS)
            if q < 4.2 and v.get(x, 20, z): v.set(x, 20, z, RG if 1.6 < q < 3.2 else RIM[0]); v.set(x, 21, z, SHR if 1.6 < q < 3.2 else v.get(x, 21, z))
    for x in range(-1, 2):
        for z in range(-1, 2): v.set(x, 7, z, TILE[0] if (x, z) != (0, -1) else AIR); v.set(x, 12, z, TILE[0] if (x, z) != (0, -1) else AIR)
    for y in range(1, 17): v.set(0, y, -1, M + 'ladder[facing=south]'); v.set(0, y, -2, WALL[0])
    v.set(0, 17, -1, AIR)
    for x, z in ((1, 1), (-1, 1)): v.set(x, 6, z, lamp('down', 'yellow')); v.set(x, 11, z, lamp('down')); 
    v.set(0, 15, 1, lamp('down', 'yellow'))
    door(v, 0, 5, 'south', w=1, h=3, depth=3)
    v.set(0, 23, 0, lamp('up')); v.set(0, 22, 0, RIM[0])
    v.chest(3, 1, 0, 'west', 'harkonnen'); v.chest(3, 17, 0, 'west', 'harkonnen'); v.set(-3, 1, 0, M + 'barrel[facing=up]'); v.set(-3, 1, 1, M + 'barrel[facing=up]'); v.set(-3, 2, 0, M + 'candle[candles=2,lit=true]')
    v.banner(-3, 17, 0, 'harkonnen', 12); v.set(-3, 17, -1, M + 'barrel[facing=up]')
    w = wave(3)
    ground(v, lambda x, z: np.hypot(x, z) - 6 - .5 * w(np.arctan2(z, x)), 1.1, lambda x, z: TILE[0] if abs(x) < 2 and z > 2 or np.hypot(x, z) < 4 else rock(x, z), h=3, soft=rock)
    for k in [k for k in v.b if abs(k[0]) > 6 or abs(k[2]) > 6]: del v.b[k]
    v.mark(0, 1, 1, 'harkonnen', 'harkonnen_g', 'harkonnen_poste')
    for p in ((2, 1, 6), (-2, 1, 6), (2, 17, 2), (-2, 17, 2)): v.mark(*p, 'harkonnen', 'harkonnen_g')
    v.save('harkonnen_watchtower')


NAMES = {'carthag': carthag, 'harkonnen_fort': harkonnen_fort, 'harkonnen_bunker': harkonnen_bunker, 'harkonnen_watchtower': harkonnen_watchtower}
if __name__ == '__main__':
    a = sys.argv[1:]; structlib.OUT = a.pop(0) if a and a[0] not in NAMES else 'server/kubejs/data/dune/structure'
    for n in a or NAMES: NAMES[n]()
