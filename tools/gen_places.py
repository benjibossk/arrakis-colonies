"""Places carved in rock and House buildings: dune:sietch, ecological_station (this file replaces the older versions
that were in gen_structures.py: same sizes, same markers, chests, banners and useful blocks, so no script changes).

Rock = horizontal strata, each one a single material, set back from its neighbours, slightly tilted, cut by fissures.
Coordinates: x = 0 is the middle, front = south (+z). y = -3 is the ground block, y = -2 the first free layer.
Usage: python tools/gen_places.py [output directory] [name ...]"""
import sys, random, structlib
from voxkit import *
structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
M = 'minecraft:'
MUD = fam(M + 'packed_mud', M + 'mud_brick_stairs', M + 'mud_brick_slab'); MUDB = fam(M + 'mud_bricks')
DRIP = fam('create:cut_dripstone'); PDRIP = fam('create:polished_cut_dripstone'); DBRICK = fam('create:cut_dripstone_bricks')
OCH = fam('create:cut_ochrum'); POCH = fam('create:polished_cut_ochrum'); OBRICK = fam('create:cut_ochrum_bricks')
RSS = fam(M + 'smooth_red_sandstone'); GRAN = fam('create:cut_granite'); PGRAN = fam(M + 'polished_granite')
TERRA = fam(M + 'terracotta', M + 'polished_granite_stairs', M + 'polished_granite_slab')
LGT = fam(M + 'light_gray_terracotta', 'create:polished_cut_dripstone_stairs', 'create:polished_cut_dripstone_slab')
SCO = fam(M + 'brown_terracotta', 'create:cut_scoria_stairs', 'create:cut_scoria_slab'); PSCO = fam('create:polished_cut_scoria'); SSAND = fam(M + 'smooth_sandstone'); LIME = fam('create:cut_limestone'); PLIME = fam('create:polished_cut_limestone')
LBRICK = fam('create:cut_limestone_bricks'); XCOP = fam(M + 'waxed_exposed_cut_copper'); SPR = fam(M + 'spruce_planks', M + 'spruce_stairs', M + 'spruce_slab')
STEEL = fam('create:industrial_iron_block', M + 'polished_deepslate_stairs', M + 'polished_deepslate_slab')
def stairs(f, facing, half='bottom'): return f'{f[1]}[facing={facing},half={half}]'
def slab(f, t='bottom'): return f'{f[2]}[type={t}]'
def trap(facing, half='bottom', op='false', m=M + 'spruce'): return f'{m}_trapdoor[facing={facing},half={half},open={op}]'
def lantern(hang=True): return f'{M}lantern[hanging={"true" if hang else "false"}]'


class Rock:
    """Stratified butte with flat faces. prof = [(y, radius, shift x, shift z)], bands = [(thickness, family, setback)] from the bottom,
    faces = [(angle in degrees, distance factor)], squash = depth / width. Only slabs soften it: thin ledges, clean walls."""
    def __init__(s, prof, bands, y0, centre=(0, 0), squash=1., tilt=(.05, .03), seed=1, faces=(), fissures=(), top=None):
        r = random.Random(seed); s.p = np.array(prof, float); s.c = centre; s.q = squash; s.t = tilt; s.top = top; s.fis = fissures
        s.e = y0 + np.cumsum([0] + [b[0] for b in bands]); s.f = [b[1] for b in bands]; s.set = np.array([b[2] for b in bands])
        s.faces = [(np.cos(np.radians(a)), np.sin(np.radians(a)), k) for a, k in faces]
        s.jit = np.array([[r.uniform(-.7, .5) for _ in faces] for _ in bands])
    def band(s, X, Y, Z): return np.clip(np.searchsorted(s.e, Y + s.t[0] * X + s.t[1] * Z, side='right') - 1, 0, len(s.f) - 1)
    def __call__(s, X, Y, Z):
        X, Z = np.floor(X) + .5, np.floor(Z) + .5; b = s.band(X, Y, Z)
        mid = (s.e[b] + s.e[b + 1]) / 2 * .8 + Y * .2; r, sx, sz = (np.interp(mid, s.p[:, 0], s.p[:, i]) for i in (1, 2, 3))
        x, z = X - .5 - s.c[0] - sx, (Z - .5 - s.c[1] - sz) / s.q; th = np.arctan2(z, x); d = np.hypot(x, z)
        o = np.maximum.reduce([x * c + z * n - r * k - s.jit[b, i] for i, (c, n, k) in enumerate(s.faces)]) + s.set[b]
        for a, w, dep in s.fis:
            da = np.abs((th - np.radians(a) + np.pi) % (2 * np.pi) - np.pi) * d; o = np.maximum(o, np.where(da < w, d - r + dep - .25 * Y, -9))
        return np.maximum(o, Y - s.top) if s.top is not None else o
    def pal(s, x, y, z): return s.f[int(s.band(np.array(x + .5), np.array(y + .5), np.array(z + .5)))]


def hollow(v, f, bounds):
    """Air wherever the carved volume left nothing (else the terrain would stay in the rooms)."""
    x1, y1, z1, x2, y2, z2 = bounds
    X, Y, Z = np.meshgrid(*(np.arange(a, b + 1) + .5 for a, b in ((x1, x2), (y1, y2), (z1, z2))), indexing='ij')
    for i, j, k in np.argwhere(f(X, Y, Z) < 0): v.put(int(i) + x1, int(j) + y1, int(k) + z1, AIR)


def seal(v, rock, inside, hole=None):
    """No crack may open a room: rock behind every free side of a room, except through `hole`."""
    X = lambda f, p: float(f(np.array(p[0] + .5), np.array(p[1] + .5), np.array(p[2] + .5)))
    for (x, y, z), st in list(v.b.items()):
        if st != AIR or X(inside, (x, y, z)) >= 0: continue
        for dx, dy, dz in ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1), (0, 1, 0)):
            q = (x + dx, y + dy, z + dz)
            if (q not in v.b or '[' in v.b[q]) and not (hole and X(hole, q) < 0): v.b[q] = rock.pal(*q)[0]
def weather(v, dark, light):
    """The dark recesses stay dark from the side only: what the sky sees is covered in dust."""
    for (x, y, z), st in list(v.b.items()):
        for d in dark:
            if st.split('[')[0] in d and v.b.get((x, y + 1, z), AIR) == AIR: v.b[x, y, z] = st.replace(d[0], light[0]) if '[' not in st else st.replace(d[1], light[1]).replace(d[2], light[2])


def hang(v, x, y, z, st=None):
    """A lantern at (x, y, z) on a chain that goes up to the first solid block."""
    v.set(x, y, z, st or lantern())
    for h in range(y + 1, y + 20):
        if v.get(x, h, z) not in (None, AIR): return
        v.set(x, h, z, M + 'chain[axis=y]')
def lay(v, pts, st):
    """Things laid on the floor, only where the place is free and the floor is full."""
    for x, y, z in pts:
        if v.get(x, y, z) == AIR and '[' not in (v.get(x, y - 1, z) or '[') and v.get(x, y - 1, z) != AIR: v.set(x, y, z, st)


# ---------- the sietch: a butte with a hidden cleft; inside, a hall round a covered cistern, under a shaft of light ----------
def sietch():
    v = V()
    rock = Rock([(-3, 13.2, 0, 0), (0, 12.8, 0, 0), (7.6, 12.2, 0, 0), (8.6, 11.4, 0, 0), (9.4, 8.8, 1.2, -1.6), (12, 7.4, 2, -2), (15.5, 4.4, 3, -2.8)],
                [(2, TERRA, -.4), (2, DRIP, 0), (2, MUD, .4), (1, SCO, 1.3), (3, OCH, -.2), (2, DRIP, .3), (2, MUD, 0), (1, SCO, 1.1), (2, OCH, .3), (1, TERRA, .8), (3, MUD, 0)],
                -3, seed=8, tilt=(.09, .05), top=15.6, faces=((12, 1), (52, 1.03), (90, .98), (128, 1.06), (171, .98), (215, 1.04), (262, 1), (310, 1.05)), fissures=((32, .8, 3.4), (150, .8, 3.2), (195, .7, 3), (238, 1., 4), (265, .7, 2.6), (288, .8, 3.4), (340, .7, 3), (112, .8, 3)))
    hall = union(cyl('y', .5, .5, 8.6, 0, 6.2), ellipsoid(.5, 5.8, .5, 8.6, 3.6, 8.6))
    gallery = inter(cyl('y', .5, .5, 10.6, 4, 7.2), plane(0, 0, 1, -2.5), lambda X, Y, Z: 6.4 - np.hypot(X - .5, Z - .5))
    alcoves = union(*(box(a, 0, -10, a + 2, 2.5, -7) for a in (-6, -3, 2, 5)), box(-10, 0, 1, -7, 3, 5), box(7, 0, -4, 10, 3, 0), box(6, 0, 4, 9, 3, 7))
    lean = lambda X, Y, Z: np.maximum.reduce([np.abs(X - 1 - np.clip(Z - 9, 0, 3) * 1.) - 1.75 + np.clip(Y - 1, 0, 9) * .3, -Y, Y - 4.6, 6 - Z, Z - 12.2])
    door = lambda X, Y, Z: np.maximum.reduce([np.abs(X - 4.5) - 1.75 + np.clip(Y - 1, 0, 9) * .22, -2 - Y, Y - 5.2, 10 - Z, Z - 15])
    shaft = lambda X, Y, Z: np.maximum(np.hypot(X - .5 + (Y - 9) * .12, Z - .5) - 1.45, 8 - Y)
    slits = union(box(-3, 5, 7, -2, 7, 14), box(-14, 5, -1, -7, 6.5, 0))
    void = union(hall, gallery, alcoves, lean, door, shaft, slits)
    B = (-13, -3, -13, 13, 15, 13)
    v.sculpt(minus(rock, void), B, rock.pal, inside=None); hollow(v, void, B)
    seal(v, rock, union(hall, gallery, alcoves), union(lean, door, shaft, slits)); weather(v, [SCO], MUD)
    # everything under the floor is rock; the floor is worn sandstone round the cistern
    for x in range(-10, 11):
        for z in range(-10, 13):
            for y in (-3, -2):
                if v.get(x, y, z) in (None, AIR) and not (x >= 2 and z >= 11): v.set(x, y, z, TERRA[0])
            if v.get(x, 0, z) == AIR or (v.get(x, -1, z) == AIR and z < 11):
                d = np.hypot(x, z); v.set(x, -1, z, SSAND[0] if d > 6.3 else [OCH, MUDB, OCH, SSAND][int(d) % 4][0] if d <= 6.3 else 0)
    # steps from the sand up to the hall
    for x in (3, 4, 5):
        for y in (-2, -1): v.set(x, y, 11, TERRA[0]); 
        v.set(x, -2, 12, TERRA[0]); v.set(x, -1, 12, stairs(MUDB, 'north')); v.set(x, -2, 13, stairs(MUDB, 'north'))
        for y in (0, 1, 2): v.set(x, y, 12, AIR)
        for y in (-1, 0, 1): v.set(x, y, 13, AIR)
    # hangings that keep the moisture in
    for x in (0, 1, 2): v.set(x, 3, 9, AIR)
    for x, s in ((0, 'east'), (2, 'west')):
        for y in (0, 1, 2): v.set(x, y, 8, trap(s, op='true'))
    # cistern: carved rim, water under dark glass, an open basin in the middle
    for x in range(-3, 4):
        for z in range(-3, 4):
            v.set(x, -3, z, PDRIP[0]); rim = max(abs(x), abs(z)) == 3; cut = abs(x) + abs(z) >= 5
            for y in (-2, -1): v.set(x, y, z, (SSAND if y < -1 else POCH)[0] if rim or (cut and max(abs(x), abs(z)) > 2) else M + 'water')
            if not rim and not (abs(x) == 2 and abs(z) == 2): v.set(x, -1, z, M + 'cyan_stained_glass')
            elif not rim: v.set(x, -1, z, POCH[0])
    for x, z, f in ((-1, 0, 'east'), (1, 0, 'west'), (0, -1, 'south'), (0, 1, 'north')): v.set(x, 0, z, stairs(POCH, f))
    for x in (-1, 1):
        for z in (-1, 1): v.set(x, 0, z, slab(POCH))
    v.set(0, 0, 0, M + 'water_cauldron[level=3]')
    # four pillars left standing in the rock, a lamp in each
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = 5 * sx, 5 * sz; fx = 'west' if sx > 0 else 'east'
            for y in range(0, 9):
                if v.get(x, y, z) in (None, AIR) or '[' in str(v.get(x, y, z)): v.set(x, y, z, (PDRIP if y in (0, 5) else MUDB)[0])
            v.set(x, 2, z, M + 'shroomlight')
            for dx, dz, f in ((1, 0, 'west'), (-1, 0, 'east'), (0, 1, 'north'), (0, -1, 'south')):
                if v.get(x + dx, 0, z + dz) == AIR: v.set(x + dx, 0, z + dz, stairs(PDRIP, f))
                v.set(x + dx, 2, z + dz, trap({'west': 'east', 'east': 'west', 'north': 'south', 'south': 'north'}[f], op='true'))
                if v.get(x + dx, 5, z + dz) == AIR: v.set(x + dx, 5, z + dz, stairs(PDRIP, f, 'top'))
    # gallery over the alcoves, with its parapet, and the stairs carved along the west wall
    for x in range(-10, 11):
        for z in range(-11, 0):
            d = np.hypot(x, z)
            if v.get(x, 4, z) == AIR and d >= 6.5 and z <= -3 and v.get(x, 3, z) in (None, AIR): v.set(x, 3, z, slab(MUDB, 'top') if d < 7.4 else MUDB[0])
            if v.get(x, 4, z) == AIR and 6.5 <= d < 7.5 and z <= -4 and v.get(x, 3, z) != AIR: v.set(x, 4, z, POCH[0].replace('polished_cut_ochrum', 'cut_ochrum_wall'))
    for i in range(4):   # steps going north, up to the gallery
        x, z = -7, 1 - i
        for y in range(0, i): v.set(x, y, z, MUDB[0])
        v.set(x, i, z, stairs(MUDB, 'north'))
        for y in range(i + 1, i + 4): v.set(x, y, z, AIR)
    for z in (-3,):
        for y in range(4, 7): v.set(-7, y, z, AIR)
    # sleeping alcoves behind hangings
    for x in (-5, 5):
        for y in (0, 1, 2): v.set(x, y, -7, AIR)
    for x in (-6, -3, 3, 6):
        v.set(x, 0, -9, M + 'brown_bed[facing=north,part=head]'); v.set(x, 0, -8, M + 'brown_bed[facing=north,part=foot]')
    v.set(-5, 0, -9, M + 'barrel[facing=up]'); v.set(-2, 0, -9, M + 'decorated_pot'); v.set(2, 0, -9, M + 'decorated_pot'); v.set(5, 0, -9, M + 'barrel[facing=up]'); v.set(5, 1, -9, M + 'candle[candles=3,lit=true]'); v.set(-5, 1, -9, M + 'candle[candles=2,lit=true]')
    # west: workshop and stores. East: loom, still, water jars
    for (x, y, z), st in {(-9, 0, 2): 'crafting_table', (-9, 0, 3): 'smithing_table', (-9, 0, 4): 'barrel[facing=east]', (-9, 1, 4): 'barrel[facing=east]', (-8, 0, 5): 'barrel[facing=up]', (-9, 1, 2): 'potted_dead_bush',
                          (9, 0, -3): 'loom[facing=west]', (9, 0, -2): 'brown_wool', (9, 1, -2): 'orange_carpet', (9, 0, -1): 'cauldron', (9, 0, -4): 'decorated_pot', (8, 0, -4): 'decorated_pot', (9, 1, -3): 'candle[candles=3,lit=true]',
                          (8, 0, 6): 'barrel[facing=west]', (8, 0, 4): 'decorated_pot', (8, 1, 6): 'candle[candles=2,lit=true]'}.items():
        if v.get(x, y, z) in (None, AIR): v.set(x, y, z, M + st)
    v.chest(7, 0, 5, 'west', 'sietch'); v.chest(-7, 0, -3, 'east', 'sietch') if v.get(-7, 0, -3) in (None, AIR) else v.chest(-6, 0, -4, 'east', 'sietch')
    # rugs, and cushions round the chief's place
    lay(v, [(x, 0, z) for x in (-5, -4, -3) for z in (1, 2, 3) if (x + z) % 2], M + 'orange_carpet'); lay(v, [(x, 0, z) for x in (-5, -4, -3) for z in (1, 2, 3)], M + 'brown_carpet')
    lay(v, [(x, 0, z) for x in (-2, -1, 0, 1, 2) for z in (-5, -4)], M + 'brown_carpet'); lay(v, [(x, 0, z) for x in (3, 4) for z in (1, 2, 3)], M + 'red_carpet')
    v.set(-6, 0, 2, slab(SPR)); v.set(-6, 1, 2, M + 'candle[candles=4,lit=true]')
    # gallery: jars, books, a bed of green kept as a secret
    for x, st in ((-6, 'decorated_pot'), (-4, 'moss_block'), (-3, 'moss_block'), (-2, 'moss_block'), (0, 'chiseled_bookshelf[facing=south]'), (1, 'bookshelf'), (3, 'decorated_pot'), (4, 'barrel[facing=up]'), (6, 'cartography_table')):
        for z in range(-10, -6):
            if v.get(x, 4, z) == AIR and v.get(x, 3, z) not in (None, AIR):
                v.set(x, 4, z, M + st)
                if st == 'moss_block' and v.get(x, 5, z) == AIR: v.set(x, 5, z, M + {-4: 'fern', -3: 'flowering_azalea', -2: 'short_grass'}[x])
                break
    hang(v, -3, 6, -7); hang(v, 3, 6, -7)
    for x, z in ((-7, 5), (7, -2), (0, 6), (-3, -2), (3, 3), (6, -6), (-6, -5)): hang(v, x, 5 if abs(x) < 6 else 4, z)
    for x, z in ((-2, 3), (2, -3), (5, 2), (-1, 7), (-5, -2)):   # water found its way once
        for y in range(6, 13):
            if v.get(x, y, z) == AIR and '[' not in (v.get(x, y + 1, z) or '[') and v.get(x, y + 1, z) != AIR: v.set(x, y, z, M + 'pointed_dripstone[thickness=tip,vertical_direction=down]'); break
    hang(v, 1, 3, 10); v.banner(0, 0, -7, 'fremen')
    for i, (x, z) in enumerate([(-4, 2), (4, 2), (-3, -4), (3, -4), (0, 4)]):
        if v.get(x, 0, z) in (None,) or 'carpet' not in v.get(x, 0, z): v.set(x, 0, z, AIR)
        v.mark(x, 0, z, 'fremen', 'fremen_chef' if i == 0 else 'fremen_g')
    return v


# ---------- Kynes' ecological station: concrete sunk in the rock, a deep lintel, a greenhouse on a terrace ----------
CONC = fam('dunemm:rocksand', 'dunemm:rocksand_stair', 'dunemm:rocksand_slab')
def ecological_station():
    v = V(); r = random.Random(4)
    rock = Rock([(-3, 12.8, 0, 0), (0, 12.6, 0, 0), (6.4, 12, 0, 0), (7.4, 9, -1.6, -1), (9.4, 7.4, -2.2, -1.4), (12, 4.6, -3.2, -2)],
                [(2, TERRA, -.3), (2, DRIP, .2), (1, SCO, 1.1), (2, MUD, 0), (2, OCH, -.2), (1, SCO, 1.2), (2, DRIP, .2), (2, MUD, .2), (2, OCH, 0)],
                -3, centre=(0, -8), squash=.86, seed=5, tilt=(-.07, .04), top=11.4,
                faces=((8, 1.02), (50, 1), (90, 1), (130, 1), (170, 1.03), (208, 1), (248, 1.04), (292, 1), (330, 1.03)), fissures=((200, .8, 3.4), (236, .7, 2.6), (262, .9, 4), (292, .7, 2.6), (318, .8, 3.2), (165, .8, 3)))
    lab = box(-6, 0, -13, 7, 5, -1)
    dome = union(ellipsoid(.5, 5, -6.5, 3.4, 3.2, 3.4), cyl('y', .5, -6.5, 1.5, 5, 13))
    B = (-13, -3, -19, 13, 11, 1)
    v.sculpt(minus(rock, lab, dome), B, rock.pal, inside=None); hollow(v, union(lab, dome), B)
    seal(v, rock, union(lab, dome), None); weather(v, [SCO], MUD)
    for k in [k for k in v.b if k[1] >= 0 and k[2] > -2 and abs(k[0]) < 11]: del v.b[k]   # room for the front and the greenhouse
    for x in (0,):   # the light shaft stays open to the sky, under glass
        for y in range(8, 12):
            for a in (-1, 0, 1):
                for b in (-1, 0, 1):
                    if abs(a) + abs(b) < 2 or v.get(a, y, b - 7) not in (None, AIR): v.set(a, y, b - 7, AIR if y != 9 else 'create:framed_glass')
    # terrace on a fluted retaining wall
    for x in range(-11, 12):
        for z in range(-1, 16):
            for y in (-3, -2, -1):
                edge = abs(x) == 11 or z == 15
                if edge and y > -3 and (z % 2 if abs(x) == 11 else x % 2) and not (abs(x) == 11 and z == 15): continue
                v.set(x, y, z, (DRIP if y < -1 and not edge else CONC)[0])
            if abs(x) < 11 and z < 15: v.set(x, -1, z, (LIME if (x % 6 == 0 or z % 5 == 0) else CONC)[0])
    for x in range(-11, 12):
        for z in range(-1, 16):
            if v.get(x, -1, z) is None:
                f = 'west' if x == 11 else 'east' if x == -11 else 'north'; v.set(x, -1, z, stairs(CONC, f, 'top')); v.set(x, -2, z, trap({'west': 'east', 'east': 'west', 'north': 'south'}[f], op='true', m='dunemm:mesquite'))
    # battered parapet, open in front of the steps
    for z in range(1, 16):
        for sx in (-1, 1): v.set(11 * sx, 0, z, stairs(CONC, 'west' if sx > 0 else 'east') if z % 4 else CONC[0])
    for x in range(-10, 11):
        if abs(x) > 3: v.set(x, 0, 15, stairs(CONC, 'north') if x % 4 else CONC[0])
    for x in range(-3, 4):   # the steps, cut in the terrace
        for y in (-1, 0, 1): v.set(x, y, 15, AIR)
        v.set(x, -2, 15, stairs(LIME, 'north')); v.set(x, -3, 15, CONC[0]); v.set(x, -2, 14, CONC[0]); v.set(x, -1, 14, stairs(LIME, 'north'))
    for x in (-4, 4):
        for y in (-3, -2, -1, 0): v.set(x, y, 15, CONC[0])
        v.set(x, 1, 15, slab(LIME)); v.set(x, 1, 14, AIR)
    # front of the laboratory: a sloping mass, deep slots, and the slab that hangs over the greenhouse
    front = lambda X, Y, Z: np.maximum.reduce([np.abs(X - .5) - 10.4 + Y * .28, -Y - 1, Y - 7, -3 - Z, Z - .2 + Y * .1])
    slab_ = lambda X, Y, Z: np.maximum.reduce([np.abs(X - .5) - 9.6 - (Z + 3) * .1, 6 - Y, Y - 7.5, -4 - Z, Z - 3])
    v.sculpt(minus(front, lab), (-12, -1, -3, 12, 7, 1), lambda x, y, z: (LIME if y in (2, 5) else CONC)); v.sculpt(slab_, (-11, 6, -4, 11, 8, 2), lambda x, y, z: LIME if y == 6 and z == 2 else CONC)
    for x in (-9, -5, 5, 9):   # brackets under the slab
        for z, h in ((0, 5), (1, 5)): v.put(x, h, z, stairs(PDRIP, 'north', 'top')) if z else v.set(x, h, z, PDRIP[0])
    for sx in (-1, 1):   # slots of coloured glass
        for x in (8, 9):
            for y in (2, 3, 4): v.set(x * sx, y, -1, AIR if x == 9 and y == 4 else (M + 'orange_stained_glass_pane' if x == 8 else CONC[0]))
        for y in (2, 3, 4): v.set(8 * sx, y, 0, AIR)
        v.set(8 * sx, 3, -2, M + 'shroomlight')
    for x in (-1, 0, 1):
        for y in range(0, 5):
            for z in (-1, 0): v.set(x, y, z, AIR if y < 3 else PDRIP[0] if y == 3 else CONC[0])
    for x, s in ((-2, 'east'), (2, 'west')):
        for y in range(0, 4): v.set(x, y, -1, PDRIP[0])
    # laboratory: worn stone floor, ribs in the walls, a coffered ceiling
    for x in range(-7, 8):
        for z in range(-14, -1):
            wall = abs(x) == 7 or z == -14
            for y in (-3, -2, -1): v.set(x, y, z, (DRIP if y < -1 else PLIME if (x + z) % 2 else LIME)[0])
            if wall:
                for y in range(0, 5): v.set(x, y, z, (PDRIP if y == 0 else LBRICK if y in (1, 2) else CONC)[0])
            elif np.hypot(x, z + 7) > 3.3: v.set(x, 5, z, (PDRIP if x in (-3, 3) or z in (-11, -3) else CONC)[0])
    for x, f in ((-6, 'west'), (6, 'east')):
        for z in (-13, -8, -2):
            for y in range(0, 4): v.set(x, y, z, 'create:limestone_pillar[axis=y]')
            v.set(x, 4, z, PDRIP[0]); v.set(x - (1 if x > 0 else -1), 4, z, stairs(PDRIP, f, 'top'))
    for x in (-3, 3):
        for z in (-11, -3): v.set(x, 5, z, M + 'sea_lantern'); v.set(x, 4, z, trap('north', 'top', m=M + 'iron'))
    # the reservoir: round, below glass, one hole left to draw from; the dome sends the light down on it
    for x in range(-3, 4):
        for z in range(-10, -3):
            d = np.hypot(x, z + 7)
            if d > 3.3: continue
            v.set(x, -3, z, PDRIP[0])
            for y in (-2, -1): v.set(x, y, z, M + 'water' if d < 2.4 else POCH[0])
            if d < 2.4 and d > 0: v.set(x, -1, z, M + 'light_blue_stained_glass')
    # benches: samples on the west side, bunks and stores on the east
    for z, b in ((-12, 'brewing_stand'), (-11, 'potted_cactus'), (-10, 'potted_dead_bush'), (-6, 'potted_fern'), (-5, 'potted_azalea_bush'), (-4, 'potted_oak_sapling')):
        v.set(-6, 0, z, PLIME[0]); v.set(-6, 1, z, M + b)
        if z not in (-12,): v.set(-6, 3, z, slab(SPR, 'top')); v.put(-6, 4, z, M + ('decorated_pot' if z % 2 else 'candle[candles=2,lit=true]'))
    v.set(-6, 0, -9, M + 'composter[level=5]'); v.set(-6, 0, -3, M + 'water_cauldron[level=3]'); v.set(-6, 0, -7, M + 'barrel[facing=up]')
    for z in (-12, -10): v.set(5, 0, z, M + 'green_bed[facing=east,part=foot]'); v.set(6, 0, z, M + 'green_bed[facing=east,part=head]')
    v.set(6, 0, -11, M + 'barrel[facing=up]'); v.set(6, 1, -11, M + 'lantern[hanging=false]')
    v.chest(6, 0, -7, 'west', 'station'); v.chest(6, 0, -4, 'west', 'station')
    v.set(6, 0, -6, M + 'barrel[facing=up]'); v.set(6, 0, -5, M + 'crafting_table'); v.set(6, 0, -3, M + 'cartography_table')
    for z in (-6, -5): v.set(6, 2, z, slab(SPR, 'top')); v.set(6, 3, z, M + ('potted_cactus' if z == -6 else 'potted_fern'))
    for x in (-3, -2, 2, 3):
        for y in range(0, 3): v.set(x, y, -13, M + ('bookshelf' if (x + y) % 3 else 'chiseled_bookshelf[facing=south]'))
        v.set(x, 3, -13, slab(SPR))
    for x in (-1, 0, 1): v.set(x, 3, -13, slab(SPR, 'top')); v.set(x, 2, -13, M + 'green_wool' if x else M + 'yellow_wool')
    for x in (-1, 0, 1): v.set(x, 1, -13, M + 'green_wool' if x == 0 else M + 'yellow_wool')
    v.set(0, 0, -12, M + 'lectern[facing=south]')
    lay(v, [(x, 0, z) for x in (-2, -1, 0, 1, 2) for z in (-11, -10)], M + 'green_carpet')
    lay(v, [(x, 0, z) for x in (-1, 0, 1) for z in (-2, -3)], M + 'brown_carpet')
    # greenhouse: concrete base, copper ribs that come down outside the glass, framed glass between
    prof = [(7, 0), (7, 1), (7, 2), (7, 3), (6, 4), (5, 5), (4, 5)] + [(x, 6) for x in range(0, 4)]
    for z in range(1, 12):
        rib = z in (1, 4, 8, 11)
        for sx in (-1, 1):
            out = 'west' if sx > 0 else 'east'
            for x, y in prof:
                v.set(x * sx, y, z, CONC[0] if y == 0 else XCOP[0] if rib else 'create:framed_glass')
            if rib:
                v.set(8 * sx, 0, z, CONC[0]); v.set(8 * sx, 1, z, XCOP[0]); v.set(8 * sx, 2, z, stairs(XCOP, out)); v.set(7 * sx, 4, z, stairs(XCOP, out)); v.set(6 * sx, 5, z, stairs(XCOP, out))
                v.set(6 * sx, 3, z, stairs(XCOP, 'east' if sx > 0 else 'west', 'top')); v.set(5 * sx, 4, z, stairs(XCOP, 'east' if sx > 0 else 'west', 'top'))
                if z > 2: v.set(4 * sx, 6, z, slab(XCOP))
            elif z != 2: v.set(8 * sx, 0, z, stairs(CONC, out))
        for x in range(-6, 7):   # the inside
            for y in range(0, 6):
                if (abs(x), y) not in prof and v.get(x, y, z) is None: v.set(x, y, z, AIR)
        if rib and z > 1:
            hang(v, 0, 4, z)
    for x in range(-6, 7):   # south gable
        for y in range(0, 6):
            if (abs(x) < 7 and y < 4) or (abs(x) < 6 and y == 4) or (abs(x) < 4 and y == 5):
                st = AIR if abs(x) < 2 and y < 3 else CONC[0] if y == 0 else XCOP[0] if abs(x) in (2, 5) or (y == 3 and abs(x) < 2) else 'create:framed_glass'
                v.set(x, y, 11, st)
    for x, f in ((-2, 'east'), (2, 'west')): v.set(x, 0, 12, CONC[0]); v.set(x, 1, 12, CONC[0]); v.set(x, 2, 12, CONC[0]); v.set(x, 3, 12, LIME[0])
    for x in (-1, 0, 1): v.set(x, 3, 12, LIME[0])
    for x in range(-2, 3): v.set(x, 4, 12, slab(LIME))
    for z in range(0, 13):
        for x in (-1, 0, 1): v.set(x, -1, z, (LIME if z % 3 else PDRIP)[0])
    # beds: irrigated crops on the left, dune grasses on the right
    for z in range(2, 11):
        for x in (-6, -5, -3): v.set(x, -1, z, M + 'farmland[moisture=7]'); v.set(x, 0, z, f'minecraft:{"wheat" if x < -4 else "carrots"}[age={r.randint(3, 7)}]')
        v.set(-4, -1, z, M + 'water'); v.set(-4, 0, z, AIR)
        for x in range(3, 7):
            v.set(x, -1, z, M + ('grass_block' if z < 6 else 'sand')); q = r.random()
            v.set(x, 0, z, M + ('fern' if q < .3 else 'short_grass' if q < .7 else 'azalea' if q < .85 else 'flowering_azalea') if z < 6 else M + 'dead_bush' if q < .4 else AIR)
        for x in (-2, 2): v.set(x, -1, z, PDRIP[0])
    for y in (0, 1): v.set(5, y, 8, M + 'cactus')
    for x, z in ((4, 8), (6, 8), (5, 7), (5, 9)): v.set(x, 0, z, AIR); v.set(x, 1, z, AIR)
    # working windtraps on both sides, catching the wind above the parapet
    for x in (-9, 9):
        for z in (4, 9):
            v.set(x, 0, z, XCOP[0]); v.set(x, 1, z, 'minecraft:waxed_exposed_copper_grate'); v.set(x, 2, z, 'dune:windtrap'); v.set(x, 3, z, M + 'lightning_rod[facing=up]')
            v.set(x, 0, z + 1, M + 'water_cauldron[level=3]'); v.set(x, 0, z - 1, stairs(XCOP, 'south'))
        v.set(x, 0, 12, M + 'barrel[facing=up]'); v.set(x, 0, 13, M + 'decorated_pot')
        v.set(x + (1 if x < 0 else -1), 0, 13, M + 'barrel[facing=up]')
    for x in (-3, 3): v.set(x, 0, 13, CONC[0]); v.set(x, 1, 13, lantern(False))
    # rocks that take the terrace back
    for cx, cz, h, rad in ((-12.5, 1, 4.5, 2.4), (12.8, 0, 3.6, 2.2), (-12.6, 7, .6, 1.6), (12.6, 10, .2, 1.7), (12.4, 4, 1.6, 1.6)):
        f = Rock([(-3, rad + .5, 0, 0), (h, rad * .55, 0, 0)], [(2, TERRA, 0), (2, DRIP, 0), (1, SCO, .4), (2, MUD, 0), (3, OCH, 0)], -3, centre=(cx, cz), seed=int(cz) + 3, faces=((20, 1), (95, 1), (165, 1), (240, 1), (310, 1)), top=h)
        v.sculpt(f, (int(cx) - 4 if cx < 0 else 10, -3, cz - 4, -10 if cx < 0 else 13, 6, cz + 4), f.pal, keep=True)
    for k in [k for k in v.b if not (-13 <= k[0] <= 13 and -3 <= k[1] <= 11 and -19 <= k[2] <= 15)]: del v.b[k]
    v.mark(0, 0, -10, 'eco_station')
    return v


MAKERS = {'sietch': sietch, 'ecological_station': ecological_station}
if __name__ == '__main__':
    for n in sys.argv[2:] or MAKERS: MAKERS[n]().save(n)
