"""Places carved in rock and House buildings: dune:sietch, ecological_station, harkonnen_fort, caladan_keep,
giedi_factory, arrakeen, kaitain_pavilion, carthag (this file replaces the older versions of gen_structures.py: same sizes, same markers, chests, banners
and useful blocks, so no script changes).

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


# ---------- House Harkonnen: black battered walls, ribs, ribbed drums, few lights ----------
BLK = fam('create:polished_cut_scorchia'); BBRK = fam('create:cut_scorchia_bricks'); RAW = fam('create:cut_scorchia'); DTIL = fam(M + 'deepslate_tiles')
PDEEP = fam(M + 'polished_deepslate'); PBLK = fam(M + 'polished_blackstone'); PBB = fam(M + 'polished_blackstone_bricks')
CD = 'createdeco:industrial_iron_'
def lamp(facing, colour='red'): return f'createdeco:{colour}_industrial_iron_lamp[facing={facing},inverted=true,lit=true]'
def shade(seed, *fams):
    """A few patches of the second and third families in the first: weathering, not noise."""
    r = random.Random(seed); g = {}
    def f(x, y, z):
        k = (x // 3, y // 2, z // 3)
        if k not in g: g[k] = r.choices(fams, [8, 2, 1][:len(fams)])[0]
        return g[k]
    return f


def drum(v, cx, cz, r, y0, y1, pal, rings=(), fins=8, fin=BLK, inner=None):
    """Vertical ribbed cylinder. Axis on the corner or centre given by cx, cz (block coordinates of the axis + .5)."""
    f = cyl('y', cx + .5, cz + .5, r, y0, y1 + 1); b = (int(cx - r) - 2, y0, int(cz - r) - 2, int(cx + r) + 2, y1, int(cz + r) + 2)
    v.sculpt(minus(f, cyl('y', cx + .5, cz + .5, inner, y0 - 1, y1 + 2)) if inner else f, b, pal)
    for y in rings: v.sculpt(minus(cyl('y', cx + .5, cz + .5, r + .7, y, y + 1), cyl('y', cx + .5, cz + .5, r - .6, y - 1, y + 2)), (b[0], y, b[2], b[3], y, b[5]), lambda *_: STEEL)
    for i in range(fins):
        a = 2 * np.pi * i / fins; x, z = int(np.floor(cx + np.cos(a) * (r + .3) + .5)), int(np.floor(cz + np.sin(a) * (r + .3) + .5))
        for y in range(y0, y1): v.set(x, y, z, fin[0])


def harkonnen_fort():
    v = V(); W = 16
    v.fill(-W, -3, -W, W, -3, W, PBLK[0]); v.fill(-W, -2, -W, W, -2, W, AIR); v.fill(-W, -1, -W, W, 10, W, AIR)
    v.fill(-13, -2, -13, 13, -1, 13, M + 'deepslate')
    # court paving: big slabs with dark joints, a drain along the axis
    for x in range(-13, 14):
        for z in range(-13, 14):
            v.set(x, -1, z, DTIL[0] if x % 5 == 2 or z % 5 == 2 else (PDEEP, BLK, RAW)[(x // 5 * 7 + z // 5 * 3) % 3][0])
    for z in range(-12, 14): v.set(0, -1, z, M + 'polished_basalt[axis=z]')
    # curtain wall: leaning outer face, straight inner face, wall walk behind a parapet
    sq = lambda X, Y, Z: np.maximum(np.abs(X - .5), np.abs(Z - .5))
    wall = lambda X, Y, Z: np.maximum.reduce([sq(X, Y, Z) - (16.5 - .24 * (Y + 2)), 12.5 - sq(X, Y, Z), Y - 5])
    body = shade(4, BLK, BBRK, RAW)
    v.sculpt(wall, (-W, -2, -W, W, 4, W), lambda x, y, z: PBLK if y < -1 else DTIL if y == 4 else body(x, y, z))
    for u in range(-12, 13):
        for s, f in ((-1, 'south'), (1, 'north')):
            v.set(u, 5, 15 * s, DTIL[0]); v.set(u, 6, 15 * s, slab(PBLK))
        for s, f in ((-1, 'east'), (1, 'west')):
            v.set(15 * s, 5, u, DTIL[0]); v.set(15 * s, 6, u, slab(PBLK))
    for u in (-8, -4, 4, 8):   # ribs, flush with the foot of the wall
        for s, fx, fz in ((-1, 'east', 'south'), (1, 'west', 'north')):
            v.fill(u, -2, 16 * s, u, 4, 16 * s, PBB[0]); v.set(u, 5, 16 * s, stairs(PBB, fz)); v.fill(16 * s, -2, u, 16 * s, 4, u, PBB[0]); v.set(16 * s, 5, u, stairs(PBB, fx))
            v.set(u, 3, 12 * s, lamp('south' if s < 0 else 'north', 'yellow')); 
    # corner towers: eight-sided, fins, a slit of red light, flared crown
    for sx in (-1, 1):
        for sz in (-1, 1):
            cx, cz = 14 * sx, 14 * sz
            for y in range(-2, 9):
                for dx in range(-2, 3):
                    for dz in range(-2, 3):
                        a = max(abs(dx), abs(dz)); corner = abs(dx) == 2 and abs(dz) == 2
                        if corner and -1 < y < 8: v.set(cx + dx, y, cz + dz, AIR); continue
                        mid = a == 2 and not (dx and dz)
                        v.set(cx + dx, y, cz + dz, AIR if a < 2 and y > 4 else (M + 'polished_basalt[axis=y]' if mid else BBRK[0] if y < 5 else DTIL[0]))
            for dx, dz, f in ((2, 0, 'west'), (-2, 0, 'east'), (0, 2, 'north'), (0, -2, 'south')):
                if dx * sx + dz * sz > 0:
                    v.fill(cx + dx, 2, cz + dz, cx + dx, 3, cz + dz, M + 'red_stained_glass'); v.fill(cx + dx, 6, cz + dz, cx + dx, 7, cz + dz, M + 'iron_bars')
                    ix, iz = dx // 2, dz // 2; v.set(cx + ix, 3, cz + iz, M + 'shroomlight'); v.set(cx + ix, 2, cz + iz, M + 'red_concrete')
                else: v.fill(cx + dx, 5, cz + dz, cx + dx, 6, cz + dz, AIR)       # door to the wall walk
            for i in range(-2, 3):
                for q, f in (((i, -2), 'south'), ((i, 2), 'north'), ((-2, i), 'east'), ((2, i), 'west')):
                    if abs(i) == 1: v.set(cx + q[0], 8, cz + q[1], stairs(DTIL, f, 'top'))
            v.fill(cx - 2, 9, cz - 2, cx + 2, 9, cz + 2, PBLK[0])
            for i in range(-2, 3):   # the crown leans in from the two outer faces, open towards the court
                v.set(cx + i, 10, cz + 2 * sz, stairs(DTIL, 'north' if sz > 0 else 'south')); v.set(cx + 2 * sx, 10, cz + i, stairs(DTIL, 'west' if sx > 0 else 'east'))
            v.set(cx + 2 * sx, 10, cz + 2 * sz, DTIL[0])
            lx, lz = cx + sx, cz - sz   # ladder in the corner away from the doors
            v.fill(lx, 5, lz, lx, 9, lz, f'{M}ladder[facing={"west" if sx > 0 else "east"}]')
            v.banner(cx, 10, cz, 'harkonnen', 0); v.mark(cx, 10, cz - 1, 'harkonnen', 'harkonnen_g')
    # stairs to the wall walk, both sides
    for s, f in ((-1, 'north'), (1, 'north')):
        for i in range(5):
            v.fill(12 * s, -1, 1 - i, 12 * s, i - 1, 1 - i, BBRK[0]); v.set(12 * s, i, 1 - i, stairs(PDEEP, f))
            v.fill(12 * s, i + 1, 1 - i, 12 * s, 9, 1 - i, AIR)
    # gatehouse: two leaning pylons, a heavy lintel, raised portcullis
    for s in (-1, 1):
        pyl = lambda X, Y, Z: np.maximum.reduce([2.5 - np.abs(X - .5) - .0 * Y, np.abs(X - .5) - (6.6 - .22 * (Y + 2)), np.abs(Z - 14.5) - (2.6 - .06 * Y), Y - 9])
    v.sculpt(pyl, (-7, -2, 12, 7, 8, 16), lambda x, y, z: PBB if y < 0 else BLK)
    for s, e in ((-1, 'east'), (1, 'west')):
        v.set(3 * s, 9, 14, DTIL[0]); v.set(3 * s, 9, 13, stairs(DTIL, 'south')); v.set(3 * s, 9, 15, stairs(DTIL, 'north')); v.set(4 * s, 9, 14, stairs(DTIL, e))
        v.set(3 * s, 10, 14, slab(PBLK)); v.fill(4 * s, 1, 16, 4 * s, 6, 16, M + 'polished_basalt[axis=y]')
        v.set(2 * s, 3, 16, stairs(DTIL, 'east' if s > 0 else 'west', 'top')); v.fill(2 * s, -1, 12, 2 * s, 2, 16, PBB[0]); v.fill(2 * s, 3, 12, 2 * s, 3, 15, PBB[0])
        v.set(2 * s, 1, 12, lamp('north')); v.set(2 * s, -2, 16, PBB[0]); v.set(2 * s, 1, 16, 'createdeco:red_industrial_iron_lamp[facing=south,inverted=true,lit=true]')
    v.fill(-2, 4, 12, 2, 4, 15, PBLK[0]); v.fill(-2, 5, 14, 2, 7, 15, BBRK[0]); v.fill(-2, 5, 16, 2, 6, 16, DTIL[0]); v.fill(-2, 4, 16, 2, 4, 16, stairs(DTIL, 'north', 'top')); v.fill(-2, 7, 16, 2, 7, 16, stairs(DTIL, 'north'))
    v.fill(-1, 5, 16, 1, 5, 16, M + 'red_stained_glass'); v.fill(-1, 5, 15, 1, 5, 15, M + 'shroomlight'); v.fill(-2, 8, 14, 2, 8, 15, slab(PBLK)); v.fill(-2, 5, 12, 2, 8, 13, AIR)
    v.fill(-5, 5, 12, 5, 6, 13, AIR); v.fill(-1, 0, 12, 1, 3, 16, AIR); v.fill(-1, 3, 14, 1, 3, 14, M + 'iron_bars[east=true,west=true]')
    v.fill(-1, -1, 12, 1, -1, 14, PDEEP[0]); v.fill(-1, -2, 15, 1, -2, 15, PDEEP[0]); v.fill(-1, -1, 15, 1, -1, 15, stairs(PDEEP, 'north')); v.fill(-1, -2, 16, 1, -2, 16, stairs(PDEEP, 'north')); v.fill(-1, -1, 16, 1, -1, 16, AIR)
    # barracks: black vault with iron arches, bunks, lockers
    vault = lambda r: (lambda X, Y, Z: np.where(Y < 1.5, np.abs(Z + 7) - r, np.hypot(Y - 1.5, Z + 7) - r))
    v.sculpt(inter(vault(4), box(-11, 0, -12, -1, 7, -2)), (-11, 0, -11, -2, 6, -4), lambda *_: BLK)
    v.sculpt(inter(vault(3), box(-10, 0, -12, -2, 7, -2)), (-10, 0, -11, -3, 6, -4), lambda *_: AIR)
    hollow(v, inter(vault(3.2), box(-10, 0, -12, -2, 7, -2)), (-10, 0, -10, -3, 5, -5))
    v.fill(-10, 0, -10, -3, 5, -5, AIR); v.sculpt(minus(inter(vault(4), box(-11, 0, -12, -1, 7, -2)), inter(vault(3), box(-10, 0, -12, -2, 7, -2))), (-11, 0, -11, -2, 6, -4), lambda *_: BLK)
    for x in (-11, -8, -5, -2):
        v.sculpt(minus(inter(vault(4.6), box(x, 0, -13, x + 1, 7, -1)), vault(3.4)), (x, 0, -12, x, 6, -3), lambda *_: STEEL)
    v.fill(-10, 0, -10, -3, 0, -5, 'createdeco:industrial_iron_sheet_metal[axis=x]')
    for x in (-10, -3): v.fill(x, 1, -7, x, 1, -7, AIR)
    v.fill(-8, 0, -4, -5, 3, -3, STEEL[0]); v.fill(-8, 3, -3, -5, 3, -3, stairs(STEEL, 'north')); v.fill(-7, 0, -4, -6, 2, -3, AIR); v.fill(-7, 0, -4, -6, 0, -4, stairs(PDEEP, 'north')); v.fill(-7, 1, -5, -6, 2, -5, AIR)
    for x in range(-10, -2, 2): v.set(x, 1, -10, M + 'red_bed[facing=north,part=head]'); v.set(x, 1, -9, M + 'red_bed[facing=north,part=foot]')
    for x in (-9, -7, -5, -3): v.set(x, 1, -10, M + 'barrel[facing=south]'); v.set(x, 2, -10, slab(PBLK))
    for x in (-8, -5): v.set(x, 5, -7, 'createdeco:yellow_industrial_iron_lamp[facing=down,inverted=true,lit=true]'); v.set(x, 5, -8, 'createdeco:yellow_industrial_iron_lamp[facing=down,inverted=true,lit=true]')
    v.set(-3, 4, -7, M + 'redstone_lamp[lit=true]'); v.chest(-10, 1, -5, 'east', 'harkonnen')
    v.set(-4, 1, -5, M + 'smithing_table'); v.set(-3, 1, -5, M + 'grindstone[face=floor,facing=north]')
    for z in (-8, -6): v.set(-11, 3, z, M + 'red_stained_glass'); v.set(-2, 3, z, M + 'red_stained_glass')
    # spice silo: ribbed drum, domed cap, door to the south
    drum(v, 7, -7, 4, 0, 7, shade(8, BLK, DTIL), rings=(2, 5), fins=8, fin=PBB, inner=3)
    v.sculpt(minus(ellipsoid(7.5, 7, -6.5, 4.4, 2.6, 4.4), cyl('y', 7.5, -6.5, 3, 0, 8)), (2, 7, -12, 12, 9, -2), lambda *_: STEEL)
    hollow(v, cyl('y', 7.5, -6.5, 3, 0, 8), (3, 0, -11, 11, 7, -3))
    v.set(7, 10, -7, lamp('up')); v.set(7, 9, -7, STEEL[0])
    v.fill(5, 0, -9, 9, 0, -5, M + 'orange_concrete_powder'); v.chest(7, 1, -7, 'north', 'harkonnen_epice'); v.set(5, 1, -8, 'dunemm:spice_block'); v.set(9, 1, -6, 'dunemm:spice_block'); v.set(9, 1, -8, M + 'barrel[facing=up]')
    v.fill(6, 0, -3, 8, 3, -2, STEEL[0]); v.fill(6, 3, -2, 8, 3, -2, stairs(STEEL, 'north')); v.fill(7, 0, -4, 7, 2, -2, AIR); v.set(7, 0, -3, stairs(PDEEP, 'north')); v.set(7, 0, -4, PDEEP[0]); v.set(7, 1, -4, AIR); v.set(7, 7, -7, 'createdeco:yellow_industrial_iron_lamp[facing=down,inverted=true,lit=true]')
    v.set(7, 8, -7, STEEL[0])
    # captain's quarters: a leaning black block, a ribbed drum growing out of its roof
    hq = lambda X, Y, Z: np.maximum.reduce([np.abs(X - 7) - (5.2 - .2 * Y), np.abs(Z - 7.5) - (4.7 - .14 * Y), Y - 7])
    hb = shade(11, BLK, RAW)
    v.sculpt(hq, (2, 0, 3, 11, 6, 11), lambda x, y, z: PBB if y == 0 else hb(x, y, z))
    v.fill(4, 1, 5, 10, 5, 10, AIR); v.fill(3, 0, 4, 10, 0, 10, PDEEP[0])
    v.fill(3, 1, 6, 3, 3, 9, AIR)
    v.sculpt(minus(hq, box(4, 1, 5, 11, 6, 11), box(3, 1, 6, 4, 4, 10)), (2, 1, 3, 11, 6, 11), lambda x, y, z: hb(x, y, z))
    for x in (3, 10): v.fill(x, 0, 3, x, 5, 3, PBB[0]); v.set(x, 6, 3, stairs(PBB, 'south')); v.fill(x, 0, 11, x, 5, 11, PBB[0]); v.set(x, 6, 11, stairs(PBB, 'north'))
    for z in (5, 9): v.fill(11, 0, z, 11, 5, z, PBB[0]); v.set(11, 6, z, stairs(PBB, 'west')); v.fill(2, 0, z, 2, 5, z, PBB[0]); v.set(2, 6, z, stairs(PBB, 'east'))
    drum(v, 6.5, 7, 3, 7, 8, lambda *_: DTIL, rings=(8,), fins=0); v.sculpt(cyl('y', 7, 7.5, 1.9, 9, 11), (4, 9, 5, 9, 10, 9), lambda *_: STEEL)
    v.fill(5, 0, 2, 8, 3, 3, DTIL[0]); v.fill(5, 4, 2, 8, 4, 2, stairs(DTIL, 'south')); v.fill(6, 0, 2, 7, 2, 4, AIR); v.fill(6, 0, 3, 7, 0, 3, stairs(PDEEP, 'south')); v.fill(6, 0, 4, 7, 0, 4, PDEEP[0])
    v.fill(6, 3, 2, 7, 3, 2, M + 'red_stained_glass'); v.fill(6, 3, 3, 7, 3, 3, M + 'shroomlight'); v.fill(4, 0, 2, 4, 1, 2, stairs(DTIL, 'east')); v.fill(9, 0, 2, 9, 1, 2, stairs(DTIL, 'west')); v.rm(4, 1, 2); v.rm(9, 1, 2)
    v.fill(4, 1, 2, 4, 1, 2, AIR); v.fill(9, 1, 2, 9, 1, 2, AIR)
    v.fill(6, 0, 5, 7, 0, 9, STEEL[0]); v.set(7, 1, 10, stairs(PBLK, 'south')); v.set(6, 1, 10, stairs(PBLK, 'south')); v.fill(5, 1, 10, 5, 2, 10, M + 'polished_basalt[axis=y]'); v.fill(8, 1, 10, 8, 2, 10, M + 'polished_basalt[axis=y]')
    v.fill(6, 2, 11, 7, 4, 11, M + 'red_stained_glass')
    v.fill(4, 1, 6, 4, 1, 8, PBLK[2] + '[type=top]'); v.set(4, 2, 7, M + 'candle[candles=3,lit=true]'); v.set(4, 1, 10, M + 'lectern[facing=north]'); v.set(3, 1, 6, M + 'cartography_table'); v.fill(3, 1, 8, 3, 2, 9, M + 'chiseled_bookshelf[facing=east,slot_0_occupied=true,slot_1_occupied=true,slot_3_occupied=true]')
    v.chest(10, 1, 10, 'west', 'harkonnen_capitaine'); v.set(10, 1, 5, M + 'barrel[facing=up]'); v.set(10, 2, 5, M + 'barrel[facing=west]')
    for x, z in ((5, 7), (9, 7)): v.set(x, 5, z, 'createdeco:red_industrial_iron_lamp[facing=down,inverted=true,lit=true]')
    # the spice duct from the silo to the quarters, on two trestles
    v.sculpt(cyl('z', 7.5, 6.5, 1.5, -4, 4), (5, 5, -3, 9, 7, 3), lambda *_: DTIL)
    for z in (-1, 2):
        v.fill(6, 5, z, 8, 5, z, STEEL[0]); v.fill(6, 7, z, 8, 7, z, STEEL[0]); v.set(6, 6, z, STEEL[0]); v.set(8, 6, z, STEEL[0])
        for x in (5, 9): v.fill(x, 0, z, x, 5, z, CD + 'support')
    # landing pad: iron octagon, red lamps, fuel post
    for x in range(-11, -2):
        for z in range(3, 12):
            d = max(abs(x + 7), abs(z - 7), (abs(x + 7) + abs(z - 7)) * .72)
            if d <= 4.4: v.set(x, -1, z, M + 'yellow_terracotta' if 3.4 < d and (x + z) % 2 else PBLK[0] if d > 3.4 else CD + 'hull[facing=up]' if (x + z) % 4 else STEEL[0])
    for x, z in ((-9, 7), (-5, 7), (-7, 5), (-7, 9)): v.set(x, -1, z, M + 'red_concrete')
    for x, z in ((-11, 3), (-3, 3), (-11, 11), (-3, 11)): v.set(x, 0, z, lamp('up'))
    v.set(-7, -1, 7, M + 'redstone_lamp[lit=true]')
    v.fill(-12, 0, 5, -12, 1, 6, 'create:copper_casing'); v.fill(-12, 2, 5, -12, 2, 6, slab(STEEL)); v.fill(-12, 0, 8, -12, 0, 9, M + 'barrel[facing=up]'); v.set(-12, 1, 8, M + 'barrel[facing=up]')
    v.fill(12, 0, 6, 12, 0, 8, M + 'barrel[facing=up]'); v.set(12, 1, 7, M + 'barrel[facing=up]')
    for x, z in ((-6, -2), (0, -1), (3, 1), (-2, 6), (0, 12)): v.mark(x, 0, z, 'harkonnen', 'harkonnen_g')
    v.mark(8, 1, 8, 'harkonnen', 'harkonnen_capitaine')
    for k in [k for k in v.b if max(abs(k[0]), abs(k[2])) > W or not -3 <= k[1] <= 10]: del v.b[k]
    return v


# ---------- House Atreides on Caladan: stacked terraces of blue-grey stone, timber and green inside ----------
AND = fam('create:cut_andesite'); ANB = fam('create:cut_andesite_bricks'); SBR = fam(M + 'stone_bricks'); ASU = fam('create:polished_cut_asurine'); DIO = fam('create:polished_cut_diorite')
OCT = lambda r, cx=.5, cz=.5: (lambda X, Y, Z: np.maximum.reduce([np.abs(X - cx), np.abs(Z - cz), (np.abs(X - cx) + np.abs(Z - cz)) * .7071]) - r)
def tier(r, y0, y1, cx=.5, cz=.5): return inter(OCT(r, cx, cz), lambda X, Y, Z: np.maximum(y0 - Y, Y - y1 - 1))
def ring(v, r0, r1, y, b, only=None, cx=0, cz=0):
    """One course of block b between two octagons; b may be a function of (x, z, outward facing)."""
    f, g = OCT(r1, cx + .5, cz + .5), OCT(r0, cx + .5, cz + .5); n = int(r1) + 2
    for x in range(cx - n, cx + n + 1):
        for z in range(cz - n, cz + n + 1):
            if f(x + .5, 0, z + .5) < 0 <= g(x + .5, 0, z + .5):
                d = ('east' if x > cx else 'west') if abs(x - cx) > abs(z - cz) else ('south' if z > cz else 'north')
                k = b(x, z, d) if callable(b) else b
                if k: v.set(x, y, z, k)
OPP = {'east': 'west', 'west': 'east', 'north': 'south', 'south': 'north'}


def caladan_keep():
    v = V(); W = 11
    v.fill(-W, -1, -W, W, -1, W, SBR[0]); v.fill(-W, 0, -W, W, 16, W, AIR)
    stone = shade(21, AND, ANB, SBR)
    # courtyard: worn paving, green edges, a path from the gate
    r = random.Random(5)
    for x in range(-10, 11):
        for z in range(-10, 11): v.set(x, -1, z, AND[0] if abs(x) < 2 and z > 4 else r.choice([M + 'cobblestone', SBR[0], ANB[0], M + 'mossy_cobblestone', SBR[0]]))
    # curtain wall with an arcade under the wall walk
    for y in range(0, 4):
        for u in range(-10, 11):
            for x, z, f in ((u, 10, 'south'), (u, -10, 'north'), (10, u, 'east'), (-10, u, 'west')): v.set(x, y, z, SBR[0] if y == 0 else DIO[0] if y == 3 else stone(x, y, z)[0])
    for u in range(-9, 10):
        for x, z, f, ax in ((u, 9, 'south', 'x'), (u, -9, 'north', 'x'), (9, u, 'east', 'z'), (-9, u, 'west', 'z')):
            v.set(x, 3, z, slab(AND, 'top') if u % 4 != 2 else AND[0])
            if u % 4 == 2 and abs(u) > 2 or abs(u) == 9: v.fill(x, 0, z, x, 2, z, M + 'andesite_wall') if abs(u) < 9 else v.fill(x, 0, z, x, 2, z, ANB[0])
    for u in range(-10, 11):
        for x, z, f in ((u, 11, 'north'), (u, -11, 'south'), (11, u, 'west'), (-11, u, 'east')):
            v.set(x, 0, z, stairs(SBR, f)); v.set(x, 3, z, stairs(DIO, f, 'top')); v.set(x, 4, z, AND[0] if u % 3 else ANB[0]); v.set(x, 5, z, slab(DIO))
            if u % 5 == 0: v.fill(x, 0, z, x, 3, z, ANB[0])
    for u in (-6, 6):
        for x, z in ((u, 10), (u, -10), (10, u), (-10, u)): v.set(x, 1, z, M + 'light_blue_stained_glass'); v.set(x, 2, z, M + 'light_blue_stained_glass')
    # corner bastions: stacked rings that shrink upwards
    for sx in (-1, 1):
        for sz in (-1, 1):
            cx, cz = 9 * sx, 9 * sz
            for y0, y1, rr in ((0, 2, 2.6), (3, 3, 2.9), (4, 5, 2.4), (6, 6, 2.9), (7, 7, 1.7), (8, 8, 1.2)):
                v.sculpt(tier(rr, y0, y1, cx + .5, cz + .5), (cx - 3, y0, cz - 3, cx + 3, y1, cz + 3), lambda x, y, z: DIO if y in (3, 6) else ASU if y > 6 else stone(x, y, z))
            v.set(cx, 9, cz, ASU[2]); v.fill(cx - 1, 4, cz - 1, cx + 1, 5, cz + 1, AIR)
            v.fill(cx - 3 * sx, 4, cz, cx - 2 * sx, 5, cz, AIR); v.fill(cx, 4, cz - 3 * sz, cx, 5, cz - 2 * sz, AIR); v.fill(cx + 2 * sx, 5, cz, cx + 2 * sx, 5, cz, M + 'light_blue_stained_glass'); v.set(cx, 5, cz + 2 * sz, M + 'light_blue_stained_glass')
            v.set(cx + sx, 4, cz + sz, M + 'barrel[facing=up]'); v.set(cx, 5, cz, lantern(True))
    # stairs to the wall walk along the back wall
    for s, f in ((-1, 'west'), (1, 'east')):
        for i in range(4):
            x = s * (3 + i); v.fill(x, 0, -8, x, i, -8, ANB[0]); v.set(x, i, -8, stairs(AND, f)); v.fill(x, i + 1, -8, x, i + 3, -8, AIR)
        v.set(s * 7, 3, -8, AND[0]); v.fill(s * 7, 0, -8, s * 7, 2, -8, M + 'andesite_wall')
    # gatehouse
    v.fill(-3, 0, 9, 3, 5, 11, AND[0]); v.fill(-3, 0, 9, -3, 2, 9, AIR); v.fill(3, 0, 9, 3, 2, 9, AIR); v.fill(-1, 0, 9, 1, 2, 11, AIR); v.fill(0, 3, 9, 0, 3, 11, AIR)
    for z in (9, 10, 11): v.set(-1, 3, z, AIR); v.set(1, 3, z, AIR); v.set(-1, 3, z, stairs(DIO, 'west', 'top')); v.set(1, 3, z, stairs(DIO, 'east', 'top'))
    v.fill(-3, 4, 9, 3, 4, 11, DIO[0]); v.fill(-3, 5, 9, 3, 6, 11, AIR); v.fill(-3, 4, 9, 3, 4, 10, AND[0])
    for x in range(-3, 4): v.set(x, 5, 11, ASU[0] if abs(x) < 3 else ANB[0]); v.set(x, 6, 11, slab(DIO) if abs(x) < 3 else ANB[0])
    v.set(-3, 7, 11, slab(DIO)); v.set(3, 7, 11, slab(DIO)); v.fill(-3, 0, 11, -3, 3, 11, ANB[0]); v.fill(3, 0, 11, 3, 3, 11, ANB[0]); v.set(0, 3, 10, M + 'spruce_fence'); 
    for s, f in ((-1, 'west'), (1, 'east')): v.set(4 * s, 4, 10, stairs(AND, OPP[f])); v.set(4 * s, 5, 10, AIR)
    v.set(-2, 2, 9, AND[0]); v.banner(-3, 0, 9, 'atreides', 8); v.banner(3, 0, 9, 'atreides', 8)
    # the keep: a tower of stacked octagons on a wide podium
    for y0, y1, rr in ((0, 3, 5.6), (4, 8, 4.9), (9, 12, 4.6), (13, 14, 5.4)):
        v.sculpt(tier(rr, y0, y1), (-6, y0, -6, 6, y1, 6), lambda x, y, z: SBR if y == 0 else DIO if y in (4, 9, 14) else ASU if y in (7, 12) else stone(x, y, z))
    ring(v, 5.6, 6.4, 0, lambda x, z, d: stairs(SBR, OPP[d]) if (x, z) not in ((7, 0), (-7, 0)) else None)
    ring(v, 4.9, 5.7, 4, lambda x, z, d: stairs(DIO, OPP[d])); ring(v, 4.6, 5.4, 9, lambda x, z, d: stairs(DIO, OPP[d])); ring(v, 4.6, 5.4, 12, lambda x, z, d: stairs(ASU, OPP[d], 'top'))
    ring(v, 4.4, 5.4, 15, lambda x, z, d: AND[0]); ring(v, 4.4, 5.4, 16, lambda x, z, d: slab(DIO) if x and z and abs(x) != abs(z) else AND[0])
    for x, z, f in ((5, 2, 'east'), (5, -2, 'east'), (-5, 2, 'west'), (-5, -2, 'west'), (2, 5, 'south'), (-2, 5, 'south'), (2, -5, 'north'), (-2, -5, 'north')):   # slim buttresses up the shaft
        v.fill(x, 4, z, x, 11, z, ANB[0]); v.set(x, 12, z, stairs(ANB, OPP[f], 'top'))
    room = OCT(3.9)
    for y0, y1 in ((0, 3), (5, 8), (10, 13)):
        v.sculpt(inter(room, lambda X, Y, Z: np.maximum(y0 - Y, Y - y1 - 1)), (-4, y0, -4, 4, y1, 4), lambda *_: AIR)
        for x in range(-4, 5):
            for z in range(-4, 5):
                if room(x + .5, 0, z + .5) < 0:
                    v.set(x, y0 - 1, z, M + ('dark_oak_planks' if (x + z) % 2 or y0 else 'polished_andesite') if y0 else (M + 'polished_deepslate' if (x + z) % 2 else ASU[0])); v.set(x, y1, z, M + 'dark_oak_log[axis=x]' if z % 3 == 0 and y0 < 10 else v.get(x, y1, z) or AIR)
    for y in (1, 6, 11):    # tall windows on the four faces
        for s in (-1, 1):
            for d in (4, 5):
                v.fill(d * s, y, 0, d * s, y + 1, 0, AIR); v.fill(0, y, -d, 0, y + 1, -d, AIR) if y > 1 else None
                if y > 1: v.fill(0, y, d, 0, y + 1, d, AIR)
            v.fill(4 * s, y, 0, 4 * s, y + 1, 0, M + 'light_blue_stained_glass')
        if y > 1: v.fill(0, y, 4, 0, y + 1, 4, M + 'light_blue_stained_glass'); v.fill(0, y, -4, 0, y + 1, -4, AND[0])
    # door and porch
    v.fill(-2, 0, 5, 2, 3, 6, AND[0]); v.fill(-1, 0, 4, 1, 2, 6, AIR); v.fill(-1, 3, 6, 1, 3, 6, DIO[0]); v.fill(-2, 4, 6, 2, 4, 6, stairs(DIO, 'north')); v.fill(-2, 4, 5, 2, 4, 5, DIO[0])
    v.set(-1, 2, 6, stairs(DIO, 'west', 'top')); v.set(1, 2, 6, stairs(DIO, 'east', 'top')); v.set(-1, 0, 4, AND[0]); v.set(1, 0, 4, AND[0]); v.fill(-1, 1, 4, -1, 2, 4, AND[0]); v.fill(1, 1, 4, 1, 2, 4, AND[0]); v.fill(-1, 3, 4, 1, 3, 4, AND[0])
    v.set(0, 0, 4, M + 'dark_oak_door[facing=north,half=lower,hinge=left]'); v.set(0, 1, 4, M + 'dark_oak_door[facing=north,half=upper,hinge=left]'); v.set(0, 2, 4, M + 'light_blue_stained_glass')
    for s in (-1, 1): v.set(2 * s, 1, 7, M + f'wall_torch[facing=south]')
    for y in range(0, 15): v.set(0, y, -4, AND[0]); v.set(0, y, -3, M + 'ladder[facing=south]')
    # ground floor: the Duke's hall
    v.fill(-1, 0, -1, 1, 0, 2, M + 'green_carpet'); v.fill(-3, 0, -1, -3, 0, 1, stairs(fam(M + 'dark_oak'), 'west')); v.set(3, 0, 0, stairs(fam(M + 'dark_oak'), 'east')); v.set(3, 0, -1, M + 'bookshelf'); v.set(3, 0, 1, M + 'bookshelf'); v.set(3, 1, 1, M + 'potted_fern'); v.set(3, 1, -1, lantern())
    v.set(-2, 0, -3, M + 'bookshelf'); v.set(-2, 1, -3, M + 'bookshelf'); v.set(2, 0, -3, M + 'bookshelf'); v.set(2, 1, -3, M + 'bookshelf'); v.set(0, 2, 0, lantern(True)); v.set(0, 3, 0, M + 'dark_oak_log[axis=x]')
    # first floor: guards' room
    v.chest(3, 5, 0, 'west', 'caladan')
    for x, z in ((-3, 1), (2, 2), (2, -2)):
        dz = 1 if z > 0 else -1; v.set(x, 5, z, f'{M}blue_bed[facing={"north" if dz > 0 else "south"},part=head]') ; v.set(x, 5, z - 0 + dz, f'{M}blue_bed[facing={"north" if dz > 0 else "south"},part=foot]')
    v.set(-2, 5, -3, M + 'barrel[facing=up]'); v.set(-3, 5, -2, M + 'crafting_table'); v.set(-3, 6, -2, lantern()); v.set(0, 7, 0, lantern(True)); v.set(0, 8, 0, M + 'dark_oak_log[axis=x]')
    # second floor: the study
    v.chest(3, 10, 0, 'west', 'caladan'); v.fill(-1, 10, -1, 1, 10, 1, M + 'green_carpet')
    for z in (-2, 2):
        for x in (-3, 3): v.fill(x, 10, z, x, 11, z, M + 'bookshelf'); v.set(x, 12, z, slab(fam(M + 'dark_oak')))
    v.set(-3, 10, 0, M + 'cartography_table'); v.set(-2, 10, 0, stairs(fam(M + 'dark_oak'), 'east')); v.set(-3, 10, 1, slab(fam(M + 'dark_oak'), 'top')); v.set(-3, 10, -1, slab(fam(M + 'dark_oak'), 'top')); v.set(-3, 11, 1, lantern()); v.set(2, 10, 3, M + 'lectern[facing=north]'); v.set(-2, 10, 3, M + 'potted_fern'); v.set(0, 12, 0, lantern(True)); v.set(0, 13, 0, M + 'dark_oak_log[axis=x]')
    for x in range(-4, 5):   # roof terrace: dark slate with a blue compass
        for z in range(-4, 5):
            if OCT(4.4)(x + .5, 0, z + .5) < 0 and v.get(x, 14, z) == DIO[0]: v.set(x, 14, z, ASU[0] if x == 0 or z == 0 or abs(x) == abs(z) else PDEEP[0])
    for u in (-1, 0, 1):     # close the lantern room: parapet blocks and tall panes
        for s in (-1, 1):
            for x, z in ((u, 4 * s), (4 * s, u)):
                if v.get(x, 10, z) == AIR: v.set(x, 10, z, ANB[0] if u else M + 'light_blue_stained_glass')
                if v.get(x, 11, z) == AIR: v.set(x, 11, z, M + 'light_blue_stained_glass')
    v.banner(0, 15, 0, 'atreides', 0)
    # yard: practice targets, smithy lean-to, fountain, green corners
    for x in (-7, -5): v.set(x, 0, 8, M + 'hay_block'); v.set(x, 1, 8, M + 'target')
    v.set(7, 0, 7, M + 'smithing_table'); v.set(8, 0, 7, M + 'grindstone[face=floor,facing=west]'); v.set(8, 0, 6, M + 'barrel[facing=up]'); v.set(7, 0, 8, M + 'anvil[facing=east]'); v.set(8, 0, 8, M + 'blast_furnace[facing=north,lit=false]')
    for x, z in ((-7, -6), (7, -6)):
        v.fill(x - 1, 0, z - 1, x + 1, 0, z + 1, slab(DIO)); v.set(x, -1, z, M + 'water'); v.set(x, 0, z, AIR); v.fill(x, 0, z - 1, x, 0, z - 1, ANB[0])
    for x, z in ((-8, 4), (8, 4), (-8, -4), (8, -4), (-8, 5), (8, -3), (-8, -3)): v.set(x, 0, z, M + 'azalea_leaves[persistent=true]')
    for x, z in ((-8, 0), (8, 0), (-4, 8), (4, 8)): v.set(x, 2, z, lantern(True))
    v.mark(0, 0, 0, 'caladan_fort')
    for x, y, z in ((-2, 0, 7), (2, 0, 7), (-7, 0, 0), (7, 0, 0), (2, 15, 2), (-2, 5, 0)): v.mark(x, y, z, 'atreides', 'atreides_g')
    for k in [k for k in v.b if max(abs(k[0]), abs(k[2])) > W or not -1 <= k[1] <= 16]: del v.b[k]
    return v


def giedi_factory():
    v = V(); body = shade(31, BLK, BBRK, RAW)
    v.fill(-13, -1, -10, 13, -1, 10, PDEEP[0]); v.fill(-13, 0, -10, 13, 24, 10, AIR)
    for x in range(-13, 14):
        for z in range(-10, 11): v.set(x, -1, z, DTIL[0] if x % 4 == 2 or z % 4 == 2 else (PDEEP, PBLK)[(x // 4 + z // 4) % 2][0])
    # hall: leaning side walls, stepped shoulders and a long lantern roof
    prof = lambda X, Y, Z: np.maximum.reduce([np.abs(X - .5) - np.where(Y < 5, 11.6 - .3 * Y, np.where(Y < 8, 10.2 - 1.6 * (Y - 5), 4.6)), np.abs(Z - .5) - (8 - .1 * Y), Y - 10])
    v.sculpt(prof, (-12, 0, -8, 12, 9, 8), lambda x, y, z: PBB if y == 0 else DTIL if y > 6 else body(x, y, z))
    inn = lambda X, Y, Z: np.maximum.reduce([np.abs(X - .5) - np.where(Y < 5, 9.6, np.where(Y < 8, 8.2 - 1.6 * (Y - 5), 3.5)), np.abs(Z - .5) - 6.6, Y - 9])
    v.sculpt(inn, (-10, 0, -7, 10, 8, 7), lambda *_: AIR); hollow(v, inn, (-10, 0, -7, 10, 8, 7))
    v.sculpt(minus(prof, inn), (-12, 0, -8, 12, 9, 8), lambda x, y, z: PBB if y == 0 else DTIL if y > 6 else body(x, y, z))
    for z in (-6, -2, 2, 6):      # portal frames, outside and across the hall
        for s, f in ((-1, 'east'), (1, 'west')):
            v.fill(12 * s, 0, z, 12 * s, 3, z, PBLK[0]); v.set(12 * s, 4, z, stairs(PBLK, f)); v.fill(11 * s, 0, z, 11 * s, 5, z, STEEL[0]); v.set(11 * s, 6, z, stairs(STEEL, f)); v.set(12 * s, 5, z, AIR)
            v.fill(9 * s, 0, z, 9 * s, 4, z, CD + 'support')
        v.fill(-8, 5, z, 8, 5, z, 'create:metal_girder[axis=x,x=true]')
    for s in (-1, 1):          # eaves: full blocks, no daylight through the slope
        for z in range(-7, 8): v.set(10 * s, 4, z, BLK[0]); v.set(9 * s, 5, z, BLK[0] if z % 4 != 2 else STEEL[0]); v.set(8 * s, 6, z, stairs(BLK, 'east' if s < 0 else 'west'))
    for z in (-4, 0, 4):           # slit windows with a cold glow, red ones high up
        for s in (-1, 1): v.set(10 * s, 3, z, M + 'white_stained_glass'); v.set(11 * s, 3, z, M + 'white_stained_glass'); v.set(4 * s, 8, z, M + 'red_stained_glass')
    v.fill(-3, 10, -5, 3, 10, 5, slab(PBLK)); v.fill(0, 10, -6, 0, 11, 5, DTIL[0]); v.fill(0, 12, -6, 0, 12, 5, slab(PBLK))
    # the front: a great leaning gate between two ribbed drums
    v.fill(-4, 0, 8, 4, 6, 8, BLK[0]); v.fill(-4, 7, 8, 4, 8, 8, DTIL[0]); v.fill(-3, 9, 8, 3, 9, 8, stairs(DTIL, 'north'))
    for s, e in ((-1, 'east'), (1, 'west')):
        drum(v, 7 * s, 8, 2.4, 0, 8, lambda *_: BLK, rings=(2, 5), fins=0); v.sculpt(cyl('y', 7 * s + .5, 8.5, 1.6, 9, 11), (7 * s - 2, 9, 6, 7 * s + 2, 10, 10), lambda *_: STEEL); v.set(7 * s, 11, 8, lamp('up'))
        v.fill(2 * s, 0, 8, 2 * s, 6, 8, PBB[0]); v.set(2 * s, 3, 9, lamp('south'))
        for a in (-1, 1): v.fill(7 * s + a, 0, 10, 7 * s + a, 7, 10, PBB[0])
        v.fill(7 * s, 3, 10, 7 * s, 4, 10, M + 'red_stained_glass'); v.fill(7 * s, 3, 9, 7 * s, 4, 9, M + 'shroomlight')
    v.fill(-1, 0, 7, 1, 3, 10, AIR); v.fill(-1, 4, 9, 1, 5, 9, PBB[0]); v.fill(-1, 6, 9, 1, 6, 9, stairs(PBB, 'north')); v.fill(-1, 3, 8, 1, 3, 8, M + 'iron_bars[east=true,west=true]'); v.fill(-1, 5, 9, 1, 5, 9, M + 'red_stained_glass'); v.fill(-1, 5, 8, 1, 5, 8, M + 'shroomlight')
    v.banner(-3, 0, 9, 'harkonnen', 0); v.banner(3, 0, 9, 'harkonnen', 0)
    # three furnace towers against the back wall
    for cx, top, rr in ((-6, 19, 2.6), (0, 24, 2.9), (6, 17, 2.6)):
        t = lambda X, Y, Z, c=cx, T=top, R=rr: np.maximum.reduce([np.hypot(X - c - .5, Z + 6.5) - np.where(Y < 9, R + .5, R - .75 * np.clip((Y - 9) / (T - 11), 0, 1)), Y - T + 1])
        n = int(rr) + 1; v.sculpt(minus(t, box(-13, -1, -6, 14, 9, 8)), (cx - n, 0, -7 - n, cx + n, top - 2, -7 + n), lambda x, y, z: DTIL if y % 6 == 5 else BLK if y < 9 else BBRK)
        for y in range(8, top - 2, 5): v.sculpt(minus(cyl('y', cx + .5, -6.5, rr + .7 - .08 * (y - 8), y, y + 1), cyl('y', cx + .5, -6.5, 1.5, y - 1, y + 2)), (cx - 4, y, -10, cx + 4, y, -3), lambda *_: STEEL)
        for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            v.fill(cx + 2 * dx, 9, -7 + 2 * dz, cx + 2 * dx, top - 2, -7 + 2 * dz, M + 'polished_basalt[axis=y]'); v.set(cx + 2 * dx, top - 1, -7 + 2 * dz, stairs(DTIL, {(1, 0): 'west', (-1, 0): 'east', (0, 1): 'north', (0, -1): 'south'}[dx, dz]))
        v.fill(cx - 1, top - 1, -8, cx + 1, top - 1, -6, DTIL[0]); v.set(cx, top - 1, -7, M + 'hay_block[axis=y]'); v.set(cx, top, -7, M + 'campfire[facing=north,lit=true,signal_fire=true]')
        for dx, dz in ((1, 1), (-1, 1), (1, -1), (-1, -1)): v.set(cx + dx, top, -7 + dz, PBLK[2])
        # furnace mouth inside the hall
        v.fill(cx - 2, 0, -6, cx + 2, 4, -6, BBRK[0]); v.fill(cx - 1, 1, -7, cx + 1, 1, -7, M + 'lava'); v.fill(cx - 1, 0, -7, cx + 1, 0, -7, DTIL[0]); v.fill(cx - 1, 2, -7, cx + 1, 3, -7, AIR); v.fill(cx - 2, 0, -8, cx + 2, 4, -8, DTIL[0]); v.set(cx - 2, 1, -7, DTIL[0]); v.set(cx + 2, 1, -7, DTIL[0]); v.fill(cx - 1, 4, -7, cx + 1, 4, -7, DTIL[0])
        v.fill(cx - 1, 1, -6, cx + 1, 2, -6, M + 'iron_bars[east=true,west=true]'); v.fill(cx - 1, 3, -6, cx + 1, 3, -6, stairs(DTIL, 'south', 'top'))
    # the great ribbed machine on its round dais
    cz = -3
    for rr, y, b in ((3.3, 0, PBLK),): v.sculpt(cyl('y', .5, cz + .5, rr, y, y + 1), (-4, y, cz - 4, 4, y, 0), lambda *_: b)
    v.sculpt(cyl('y', .5, cz + .5, 2.3, 1, 9), (-3, 1, cz - 3, 3, 8, 0), lambda x, y, z: STEEL if y in (1, 4, 8) else DTIL)
    for dx, dz in ((2, 0), (-2, 0), (0, 2), (0, -2), (2, 1), (-2, 1), (2, -1), (-2, -1), (1, 2), (-1, 2), (1, -2), (-1, -2)):
        if (abs(dx) + abs(dz)) == 2: v.fill(dx, 2, cz + dz, dx, 3, cz + dz, M + 'red_stained_glass'); v.fill(dx // 2, 2, cz + dz // 2, dx // 2, 3, cz + dz // 2, M + 'shroomlight')
        else: v.fill(dx, 2, cz + dz, dx, 3, cz + dz, M + 'polished_basalt[axis=y]'); v.fill(dx, 5, cz + dz, dx, 7, cz + dz, M + 'polished_basalt[axis=y]')
    # work bays along both sides, a gantry above
    for s, f in ((-1, 'east'), (1, 'west')):
        for z in (-4, -3, 1, 3): v.set(9 * s, 0, z, f'{M}blast_furnace[facing={f},lit=true]'); v.set(9 * s, 1, z, CD + 'support'); v.set(9 * s, 2, z, 'create:chute')
        for z in (-1, 5): v.set(9 * s, 0, z, M + 'barrel[facing=up]'); v.set(8 * s, 0, z, M + 'barrel[facing=' + f + ']')
        v.fill(7 * s, 4, -5, 8 * s, 4, 6, CD + 'catwalk'); 
        for z in range(-5, 7): v.set(6 * s, 4, z, AIR)
        for z in (-3, 1): v.fill(6 * s, 3, z, 6 * s, 4, z, M + 'chain[axis=y]'); v.set(6 * s, 2, z, M + 'cauldron')
        v.set(5 * s, 4, 4, M + 'redstone_lamp[lit=true]'); v.set(5 * s, 4, -1, 'createdeco:red_industrial_iron_lamp[facing=down,inverted=true,lit=true]')
        v.set(8 * s, 0, 6, M + 'anvil[facing=east]')
    v.set(0, 5, 4, M + 'redstone_lamp[lit=true]')
    v.set(-6, 0, 5, 'create:andesite_casing'); v.set(-6, 1, 5, 'create:depot'); v.set(6, 0, 5, 'create:andesite_casing'); v.set(6, 1, 5, 'create:depot')
    v.chest(-9, 0, 0, 'east', 'giedi_usine'); v.chest(9, 0, 0, 'west', 'giedi_usine'); v.chest(9, 0, 4, 'west', 'harkonnen_capitaine')
    # pipes over the roof from the machine to the towers, tanks at the sides
    for s in (-1, 1):
        for z in (-9, ): v.fill(10 * s, 0, z, 11 * s, 5, z, STEEL[0]); v.fill(10 * s, 6, z, 11 * s, 6, z, slab(STEEL))
        v.fill(8 * s, 8, -7, 10 * s, 8, -7, STEEL[0]); v.fill(10 * s, 0, -8, 10 * s, 8, -8, M + 'polished_basalt[axis=y]')
    v.mark(0, 0, 3, 'giedi_usine', 'harkonnen_chef')
    for x, z in ((-2, 9), (2, 9), (-6, 3), (6, 3), (-3, 0), (4, 0)): v.mark(x, 0, z, 'harkonnen', 'harkonnen_g')
    for k in [k for k in v.b if abs(k[0]) > 13 or abs(k[2]) > 10 or not -1 <= k[1] <= 24]: del v.b[k]
    return v


def step(Y, y0):
    """Battered face: one block back every two rows, bevelled in between."""
    h = np.floor((Y - y0) * 2); return np.floor(h / 4) + np.where(h % 4 == 3, .5, 0)
def mass(x1, z1, x2, z2, y0, y1, cut=0, back=0., sides='wens', batter=True):
    """Block of poured stone, edges included (block indices), battered on the listed sides, a square notch of `cut` blocks at the corners."""
    def f(X, Y, Z):
        o = (step(Y, y0) if batter else 0) + back; n = lambda s: o if s in sides else 0
        w, e, a, b = x1 - X + n('w'), X - x2 - 1 + n('e'), z1 - Z + n('n'), Z - z2 - 1 + n('s'); d = [w, e, a, b, y0 - Y, Y - y1 - 1]
        if cut: d += [np.minimum(p, q) + cut for p, s in ((w, 'w'), (e, 'e')) for q, t in ((a, 'n'), (b, 's')) if s in sides and t in sides]
        return np.maximum.reduce(np.broadcast_arrays(*d))
    return f
JLEAF = M + 'jungle_leaves[persistent=true]'
def palm(v, x, y, z, h, bend=(0, 0)):
    """Date palm: leaning trunk, eight drooping fronds."""
    for i in range(h + 1): v.set(x + round(bend[0] * i / h), y + i, z + round(bend[1] * i / h), M + 'jungle_log[axis=y]')
    x += bend[0]; z += bend[1]; v.set(x, y + h + 1, z, JLEAF)
    for dx in (-1, 0, 1):
        for dz in (-1, 0, 1):
            if (dx, dz) == (0, 0): continue
            pts = ((1, 1), (2, 1), (3, 0)) if not dx or not dz else ((1, 0), (2, -1))
            for i, dy in pts: v.put(x + dx * i, y + h + dy, z + dz * i, JLEAF)
            if not dx or not dz: v.put(x + dx, y + h - 1, z + dz, M + 'cocoa[facing=%s,age=2]' % ('west' if dx > 0 else 'east' if dx < 0 else 'north' if dz > 0 else 'south')) if (dx + dz) > 0 else None


def arrakeen():
    """Residency of Arrakeen: blind stepped masses, thick cantilevered slabs over deep shade, hardly an opening."""
    v = V(); W = 21; CON = shade(31, SSAND, fam(M + 'cut_sandstone', M + 'smooth_sandstone_stairs', M + 'cut_sandstone_slab'), SSAND); con = lambda x, y, z: CON(x, y, z)
    EDGE = fam(M + 'smooth_sandstone'); CAP = lambda *_: EDGE; DARK = lambda *_: DRIP; wood = M + 'dark_oak'; DO = fam(wood + '_planks'); B = (-W, 0, -W, W, 20, W)
    GREEN = M + 'green_terracotta'
    v.fill(-W, -2, -W, W, -2, W, M + 'sandstone'); v.fill(-W, 0, -W, W, 20, W, AIR)
    for x in range(-W, W + 1):    # paving: large poured plates, a joint every six blocks
        for z in range(-W, W + 1): v.set(x, -1, z, LBRICK[0] if (x + 21) % 6 == 0 or (z + 2) % 6 == 0 else (SSAND if ((x + 21) // 6 + (z + 20) // 6) % 2 else LIME)[0])
    def terrace(x1, z1, x2, z2, y0, h, cut, top=2, lip=1, sides='wens'):
        """Battered wall, a recessed strip in the shade, then a thick slab that juts out over it."""
        n = (h - 1) // 2 + 1
        v.sculpt(mass(x1, z1, x2, z2, y0, y0 + h - 1, cut, sides=sides), B, con)
        v.sculpt(mass(x1, z1, x2, z2, y0 + h, y0 + h, cut, n + 1, sides, False), B, DARK)
        v.sculpt(mass(x1, z1, x2, z2, y0 + h + 1, y0 + h + top, cut, n - lip, sides, False), B, CAP)
    # ---- outer wall, front bastions, gate
    for s in (-1, 1):
        a, b = sorted((s * 18, s * 21)); side = 'e' if s > 0 else 'w'
        v.sculpt(mass(a, -4, b, 21, 0, 3, sides=side), B, con); v.sculpt(mass(a, -4, b, 21, 4, 4, 0, 2, side, False), B, DARK); v.sculpt(mass(a - (s > 0), -4, b + (s < 0), 21, 5, 5, 0, 0, side, False), B, CAP)
        v.fill(s * 21, 6, -2, s * 21, 6, 13, EDGE[0])
        a, b = sorted((s * 3, s * 21))
        v.sculpt(mass(a, 18, b, 21, 0, 3, sides='s'), B, con); v.sculpt(mass(a, 18, b, 21, 4, 4, 0, 2, 's', False), B, DARK); v.sculpt(mass(a, 17, b, 21, 5, 5, 0, 0, 's', False), B, CAP)
        [v.set(s * x, 6, 21, EDGE[0]) for x in range(9, 15)]
        # bastion: a low broad block, its slab wider than its waist
        a, b = sorted((s * 14, s * 21)); v.sculpt(mass(a, 14, b, 21, 0, 6), B, con); v.sculpt(mass(a, 14, b, 21, 7, 7, 0, 2, batter=False), B, DARK); v.sculpt(mass(a, 14, b, 21, 8, 8, 0, 0, batter=False), B, CAP); v.sculpt(minus(mass(a, 14, b, 21, 9, 9, 0, 0, batter=False), mass(a, 14, b, 21, 9, 9, 0, 1, batter=False)), B, lambda *_: fam(slab(EDGE), slab(EDGE), slab(EDGE))); v.banner(s * 18, 9, 18, 'atreides', 0)
        v.set(s * 16, 9, 16, lantern(False))
        for y in range(0, 9): v.set(s * 17, y, 14, M + 'ladder[facing=north]'); 
        for y in range(0, 9): v.set(s * 17, y, 15, LBRICK[0])
        v.set(s * 17, 8, 14, M + 'ladder[facing=north]'); v.set(s * 17, 9, 14, AIR); v.set(s * 17, 9, 15, AIR)
        # gate pylon: a wedge that falls away from the opening
        lo, hi = sorted((s * 3, s * 10))
        v.sculpt(inter(mass(lo, 18, hi, 21, 0, 11, batter=False), lambda X, Y, Z, s=s: Y - 11 + np.floor(((X - .5) * s - 2.5) * 2) / 2 * .5), B, con)
        for y in range(1, 9): v.set(s * 5, y, 21, GREEN if y != 6 else M + 'black_terracotta')
        v.set(s * 5, 9, 21, stairs(EDGE, 'north'))
    for s in (-1, 1):
        for z in (-1, 5, 11):
            for y in range(4): v.set(s * (21 - y // 2), y, z, AIR); v.set(s * (20 - y // 2), y, z, DRIP[0])
    v.fill(-2, 5, 18, 2, 5, 21, DRIP[0]); v.fill(-3, 6, 16, 3, 7, 21, EDGE[0]); v.fill(-2, 8, 18, 2, 8, 21, slab(EDGE))
    for x in (-2, 2): v.set(x, 4, 19, stairs(DRIP, 'west' if x < 0 else 'east', 'top')); v.set(x, 4, 20, stairs(DRIP, 'west' if x < 0 else 'east', 'top'))
    v.set(0, 5, 19, M + 'ochre_froglight[axis=y]')
    # steps to the wall walk, both sides of the gate
    for s in (-1, 1):
        for i in range(6): v.fill(s * (6 + i), 0, 17, s * (6 + i), i, 17, LBRICK[0]); v.set(s * (6 + i), i, 17, stairs(EDGE, 'east' if s > 0 else 'west')); v.fill(s * (6 + i), i + 1, 17, s * (6 + i), 8, 17, AIR)
        v.fill(min(s * 12, s * 13), 0, 17, max(s * 12, s * 13), 5, 17, LBRICK[0])
    # ---- the Residency: three terraces that recede
    terrace(-21, -21, 21, -3, 0, 7, 2); terrace(-14, -19, 14, -7, 10, 4, 2, 1); terrace(-8, -18, 8, -9, 16, 3, 1, 1, 1)
    v.sculpt(mass(-5, -15, 5, -11, 20, 20, 0, 0, batter=False), B, lambda *_: fam(slab(EDGE), slab(EDGE), slab(EDGE)))
    # panels: shallow vertical joints that cut the long faces
    for s in (-1, 1):
        for x in (11, 16):
            for y in range(0, 7): v.set(s * x, y, -3 - y // 2, AIR); v.set(s * x, y, -4 - y // 2, DRIP[0])
        for z in (-9, -15):
            for y in range(0, 7): v.set(s * (21 - y // 2), y, z, AIR); v.set(s * (20 - y // 2), y, z, DRIP[0])
        for x in (8,):
            for y in range(10, 14): v.set(s * x, y, -7 - (y - 10) // 2, AIR); v.set(s * x, y, -8 - (y - 10) // 2, DRIP[0])
    for x in (-16, -11, 11, 16):
        for y in range(0, 7): v.set(x, y, -21 + y // 2, AIR); v.set(x, y, -20 + y // 2, DRIP[0])
    # entrance: a deep recess under one great slab without a single pillar
    v.fill(-7, 0, -6, 7, 9, -3, AIR); v.fill(-7, 0, -7, 7, 7, -7, EDGE[0]); v.fill(-8, 0, -6, -8, 7, -3, LBRICK[0]); v.fill(8, 0, -6, 8, 7, -3, LBRICK[0])
    v.fill(-10, 6, -6, 10, 7, 2, EDGE[0]); v.fill(-10, 8, -7, 10, 9, -6, EDGE[0]); v.fill(-10, 8, -5, 10, 8, 2, AIR)
    for x in range(-10, 11): v.set(x, 6, 2, stairs(EDGE, 'north', 'top')); v.set(x, 8, -5, stairs(EDGE, 'north')); v.set(x, 7, 2, slab(EDGE)); v.set(x, 7, 1, LBRICK[0])
    for z in range(-2, 2): v.set(-10, 6, z, stairs(EDGE, 'east', 'top')); v.set(10, 6, z, stairs(EDGE, 'west', 'top'))
    for x in range(-9, 10):
        for z in range(-6, 1): v.set(x, 6, z, DRIP[0] if x % 5 == 0 else PDRIP[0]) if not (abs(x) in (3, 6) and z in (-4, 0)) else v.set(x, 6, z, M + 'ochre_froglight[axis=y]')
    for y, w in ((0, 2), (1, 2), (2, 2), (3, 2), (4, 1)): v.fill(-w, y, -7, w, y, -7, AIR)
    for x in (-2, 2): v.set(x, 4, -7, stairs(EDGE, 'west' if x < 0 else 'east', 'top'))
    for s in (-1, 1):    # hawk colours on both sides of the door, benches in the shade
        v.fill(4 * s, 1, -6, 5 * s, 5, -6, M + 'green_wool') if s > 0 else v.fill(-5, 1, -6, -4, 5, -6, M + 'green_wool'); v.set(4 * s, 4, -6, M + 'black_wool'); v.set(5 * s, 3, -6, M + 'black_wool')
        v.set(4 * s, 0, -6, AIR); v.fill(7 * s, 0, -5, 7 * s, 0, -4, stairs(EDGE, 'east' if s > 0 else 'west'))
    # spine: the slot that splits the upper terraces, two ribs, the green of the House at the back
    v.fill(-2, 10, -9, 2, 19, -7, AIR); v.fill(-2, 10, -10, 2, 18, -10, DRIP[0]); v.fill(-1, 11, -10, 1, 18, -10, GREEN)
    for x, y in ((0, 13), (-1, 14), (1, 14), (0, 14), (-1, 15), (1, 15)): v.set(x, y, -10, M + 'black_terracotta')
    v.fill(-3, 10, -9, -3, 19, -6, EDGE[0]); v.fill(3, 10, -9, 3, 19, -6, EDGE[0]); v.fill(-2, 19, -10, 2, 19, -8, EDGE[0])
    for s in (-1, 1):
        v.set(3 * s, 19, -6, stairs(EDGE, 'north')); v.set(3 * s, 18, -6, EDGE[0])
        for y in (13, 14, 15): v.set(3 * s, y, -6, AIR)
        for y, h in ((12, 'bottom'), (16, 'top')): v.set(3 * s, y, -6, stairs(EDGE, 'north', h))
    # ---- inside: great hall under a shaft of light
    v.fill(-10, 0, -16, 10, 6, -8, AIR); v.fill(-10, 7, -17, 10, 7, -8, PDRIP[0]); v.fill(-3, 7, -15, 3, 9, -11, AIR); v.fill(-11, 10, -16, 11, 13, -11, AIR); v.fill(-3, 14, -16, 3, 18, -11, AIR); v.fill(-3, 10, -10, 3, 13, -10, DRIP[0])
    for x in range(-10, 11):
        for z in range(-16, -7): v.set(x, -1, z, SCO[0] if abs(x) == 9 or z in (-16, -8) else PDRIP[0] if (x // 3 + z // 3) % 2 else DRIP[0])
    v.fill(-2, -1, -6, 2, -1, 18, PDRIP[0]); v.fill(-1, 0, -13, 1, 0, -5, M + 'green_carpet')
    for x in (-6, 6):    # leaning fins instead of columns
        for z in (-15, -12, -9):
            s = 1 if x > 0 else -1; v.fill(x, 0, z, x, 6, z, LIME[0]); v.set(x - s, 5, z, stairs(LIME, 'east' if s > 0 else 'west', 'top')); v.set(x - s, 6, z, LIME[0]); v.set(x - 2 * s, 6, z, stairs(LIME, 'east' if s > 0 else 'west', 'top')); v.set(x - s, 0, z, stairs(LIME, 'east' if s > 0 else 'west'))
            v.set(x - s, 3, z, M + f'wall_torch[facing={"west" if s > 0 else "east"}]')
    for z in range(-15, -10):
        for x, f in ((-4, 'east'), (4, 'west')): v.set(x, 7, z, LIME[0])
    for x in (-2, 2): hang(v, x, 5, -13)
    hang(v, 0, 9, -13, M + 'ochre_froglight[axis=y]')
    for x in (-8, 8):
        for z in (-14, -10): hang(v, x, 5, z)
    # dais, the Duke's chair, the bull's head above it, council benches
    v.fill(-5, 0, -16, 5, 0, -13, LIME[0]); v.fill(-5, 0, -12, 5, 0, -12, stairs(LIME, 'north')); v.fill(-1, 0, -12, 1, 0, -12, stairs(LIME, 'north')); v.fill(-1, 1, -15, 1, 1, -13, M + 'green_carpet')
    v.fill(-4, 1, -17, 4, 6, -17, DO[0]); v.fill(-2, 1, -17, 2, 6, -17, GREEN)
    v.set(0, 1, -15, stairs(DO, 'north')); v.set(-1, 1, -15, trap('west', op='true', m=wood)); v.set(1, 1, -15, trap('east', op='true', m=wood)); v.fill(0, 1, -16, 0, 3, -16, DO[0]); v.set(0, 3, -16, stairs(DO, 'north'))
    v.set(0, 5, -16, M + 'black_concrete'); v.set(0, 4, -16, M + 'black_terracotta'); v.set(0, 4, -15, M + 'polished_blackstone_button[face=wall,facing=south,powered=false]')
    for s, f in ((-1, 'west'), (1, 'east')): v.set(s, 5, -16, M + 'bone_block[axis=x]'); v.set(2 * s, 5, -16, M + 'end_rod[facing=up]'); v.set(2 * s, 6, -16, AIR)
    for x in (-4, 4): v.banner(x, 1, -16, 'atreides', 0); v.set(x, 1, -14, lantern(False))
    v.set(3, 1, -16, M + 'lectern[facing=south]'); v.set(-3, 1, -16, M + 'cartography_table')
    for s, f in ((-1, 'west'), (1, 'east')):
        for z in (-11, -10, -9): v.set(9 * s, 0, z, stairs(DO, f)); v.set(8 * s, 0, z, AIR)
        v.set(9 * s, 0, -8, M + 'decorated_pot')
    # ---- wings: study and mess to the west, armoury and barracks to the east, stairs up to the terrace behind
    for s, f, o in ((-1, 'west', 'east'), (1, 'east', 'west')):
        F = lambda x1, y1, z1, x2, y2, z2, st: v.fill(min(s * x1, s * x2), y1, z1, max(s * x1, s * x2), y2, z2, st)
        F(12, 0, -17, 17, 5, -6, AIR); F(12, 6, -17, 17, 6, -6, PDRIP[0]); F(12, -1, -17, 17, -1, -6, DO[0]); F(11, 0, -17, 11, 6, -6, LBRICK[0]); F(11, 0, -11, 11, 2, -10, AIR); F(11, -1, -11, 11, -1, -10, PDRIP[0]); F(18, 0, -17, 18, 6, -6, CON(0, 0, 0)[0])
        for i in range(10):    # flight along the outer wall
            z = -7 - i; F(17, 0, z, 17, i, z, LBRICK[0]); v.set(17 * s, i, z, stairs(LIME, 'north')); F(17, i + 1, z, 17, max(i + 3, 5), z, AIR)
            if i > 2: F(16, 0, z, 16, i, z, LBRICK[0]); v.set(16 * s, i, z, slab(LIME, 'top') if i < 6 else LBRICK[0])
        for z in range(-17, -11): v.fill(17 * s, 6, z, 17 * s, 9, z, AIR) if z > -17 else None
        for i in range(5, 10): v.fill(17 * s, i + 1, -7 - i, 17 * s, 9, -7 - i, AIR); v.set(17 * s, i, -7 - i, stairs(LIME, 'north')); v.fill(17 * s, 0, -7 - i, 17 * s, i - 1, -7 - i, LBRICK[0])
        for z in range(-16, -11): v.set(16 * s, 10, z, SSAND[0])
        for z in (-14, -8): hang(v, 14 * s, 4, z)
        # upper floor: door to the terrace, gallery around the shaft
        F(12, 10, -14, 15, 12, -13, AIR); F(13, 9, -14, 15, 9, -13, LIME[0]); v.set(13 * s, 12, -14, stairs(LIME, 'north', 'top')); v.set(13 * s, 12, -13, stairs(LIME, 'south', 'top'))
        F(4, 9, -17, 12, 9, -11, DO[0]); 
        for z in range(-15, -10): v.set(4 * s, 10, z, M + 'dark_oak_fence')
        for z in (-16, -11): hang(v, 8 * s, 12, z)
    v.fill(-3, 9, -17, 3, 9, -16, DO[0]); v.fill(-3, 7, -16, 3, 8, -16, LIME[0]); v.fill(-3, 10, -15, 3, 10, -15, M + 'dark_oak_fence')
    for s in (-1, 1): v.fill(min(4 * s, 12 * s), 14, -16, max(4 * s, 12 * s), 14, -11, PDRIP[0])
    v.fill(-3, 14, -17, 3, 18, -17, SSAND[0]); v.fill(-3, 19, -16, 3, 19, -11, LIME[0]); v.fill(-1, 19, -14, 1, 19, -12, M + 'light_gray_stained_glass'); v.fill(-1, 20, -14, 1, 20, -12, AIR)
    # west: the Duke's study below, his room above
    for z in range(-16, -11): v.fill(-12, 0, z, -12, 3, z, M + 'bookshelf'); v.set(-12, 4, z, slab(DO))
    v.fill(-14, 0, -15, -14, 0, -13, slab(DO, 'top')); v.set(-14, 1, -14, M + 'green_candle[candles=3,lit=true,waterlogged=false]'); v.set(-14, 1, -15, M + 'flower_pot'); v.set(-15, 0, -14, stairs(DO, 'west')); v.set(-13, 0, -13, stairs(DO, 'east'))
    v.fill(-14, 0, -8, -13, 0, -7, slab(DO, 'top')); v.set(-13, 1, -8, M + 'potted_dead_bush'); v.set(-15, 0, -8, stairs(DO, 'west')); v.set(-15, 0, -7, stairs(DO, 'west')); v.set(-12, 0, -6, M + 'smoker[facing=south,lit=true]'); v.set(-13, 0, -6, M + 'barrel[facing=up]'); v.set(-12, 0, -8, stairs(DO, 'east')); v.set(-12, 0, -7, stairs(DO, 'east'))
    v.fill(-10, 10, -15, -8, 10, -13, M + 'green_carpet'); v.set(-11, 10, -16, M + 'green_bed[facing=west,part=head]'); v.set(-10, 10, -16, M + 'green_bed[facing=west,part=foot]'); v.set(-11, 10, -15, M + 'barrel[facing=up]'); v.set(-11, 11, -15, lantern(False))
    for x in (-8, -7, -6): v.fill(x, 10, -16, x, 12, -16, M + 'bookshelf')
    v.set(-11, 10, -11, slab(DO, 'top')); v.set(-10, 10, -11, slab(DO, 'top')); v.set(-10, 10, -12, stairs(DO, 'south')); v.set(-11, 11, -11, M + 'potted_azalea_bush')
    # east: armoury and bunks below, the map room above
    for z in (-16, -14, -12): v.set(12, 0, z, M + 'green_bed[facing=west,part=head]'); v.set(13, 0, z, M + 'green_bed[facing=west,part=foot]'); v.set(12, 2, z, slab(DO, 'top')); v.set(12, 3, z, M + 'barrel[facing=up]')
    v.set(12, 0, -8, M + 'smithing_table'); v.set(12, 0, -7, M + 'grindstone[face=floor,facing=west]'); v.set(12, 0, -6, M + 'barrel[facing=up]'); v.set(13, 0, -6, M + 'barrel[facing=south]'); v.set(12, 1, -6, M + 'barrel[facing=west]'); v.set(14, 0, -6, M + 'anvil[facing=east]'); v.set(15, 0, -6, M + 'target')
    v.fill(7, 10, -15, 10, 10, -13, slab(DO, 'top')); v.fill(8, 10, -14, 9, 10, -14, SSAND[0]); v.set(8, 11, -14, M + 'yellow_carpet'); v.set(9, 11, -14, M + 'orange_carpet'); v.set(10, 11, -15, M + 'green_candle[candles=2,lit=true,waterlogged=false]')
    for x in (7, 8, 9, 10): v.set(x, 10, -16, stairs(DO, 'north')); v.set(x, 10, -12, stairs(DO, 'south'))
    v.set(5, 10, -16, M + 'cartography_table'); v.set(6, 10, -16, M + 'bookshelf'); v.set(6, 11, -16, M + 'potted_dead_bush'); v.set(11, 10, -11, M + 'lectern[facing=west]')
    # ---- court, west: the date palms and the basin, water kept in the shade of a slab
    v.fill(-17, -1, 4, -10, -1, 12, DRIP[0]); v.fill(-16, -2, 6, -12, -2, 10, PDRIP[0]); v.fill(-16, -1, 6, -12, -1, 10, M + 'water'); v.fill(-18, 4, 5, -13, 4, 11, EDGE[0]); v.fill(-18, 3, 5, -17, 3, 11, DRIP[0])
    for z in range(5, 12): v.set(-12, 4, z, slab(EDGE, 'top')); v.set(-16, 3, z, stairs(DRIP, 'west', 'top'))
    for z in (6, 10): hang(v, -14, 3, z)
    for x in range(-17, -9): v.set(x, 0, 4, slab(LIME)); v.set(x, 0, 12, slab(LIME)) if x != -9 else None
    for z in range(5, 12): v.set(-10, 0, z, slab(LIME)) if z != 8 else None
    for x, z, h, b in ((-14, 1, 7, (1, 0)), (-6, 8, 6, (0, 1)), (-12, 15, 6, (1, 0)), (6, 14, 7, (-1, 0))):
        v.fill(x - 1, -1, z - 1, x + 1, -1, z + 1, M + 'coarse_dirt'); v.set(x, -1, z, M + 'dirt'); palm(v, x, 0, z, h, b)
        for i, (p, q) in enumerate(((-1, -1), (1, 1), (-1, 1), (1, -1))): v.set(x + p, 0, z + q, slab(DRIP) if i % 2 else M + 'dead_bush')
    # court, east: landing apron, stores under a slab cantilevered from the wall
    v.fill(4, -1, 2, 14, -1, 12, OCH[0]); v.fill(5, -1, 3, 13, -1, 11, M + 'smooth_stone'); v.fill(6, -1, 4, 12, -1, 10, M + 'light_gray_concrete')
    for x in range(6, 13):
        for z in range(4, 11):
            if abs(x - 9) == abs(z - 7) and abs(x - 9) > 1 or (x, z) == (9, 7): v.set(x, -1, z, M + 'green_concrete')
    for x in (4, 14):
        for z in (2, 12): v.set(x, -1, z, M + 'ochre_froglight[axis=y]')
    v.fill(14, 4, 0, 18, 4, 13, EDGE[0]); v.fill(17, 3, 0, 18, 3, 13, DRIP[0])
    for z in range(0, 14): v.set(13, 4, z, slab(EDGE, 'top')); v.set(16, 3, z, stairs(DRIP, 'east', 'top'))
    for z in (3, 10): hang(v, 15, 3, z)
    for x, y, z, st in ((17, 0, 1, 'barrel[facing=up]'), (17, 1, 1, 'barrel[facing=west]'), (17, 0, 2, 'barrel[facing=west]'), (16, 0, 1, 'barrel[facing=up]'), (17, 0, 5, 'smithing_table'), (17, 0, 6, 'crafting_table'), (17, 0, 9, 'waxed_copper_block'), (17, 1, 9, 'waxed_copper_block'), (17, 0, 10, 'waxed_copper_block'), (17, 0, 12, 'hay_block[axis=x]'), (16, 0, 12, 'hay_block[axis=y]'), (17, 1, 12, 'hay_block[axis=x]')): v.set(x, y, z, M + st)
    # avenue: low stone lights
    for z in (3, 7, 11, 15):
        for x in (-3, 3): v.set(x, 0, z, LIME[0]); v.set(x, 1, z, lantern(False))
    v.mark(0, 1, -13, 'atreides', 'atreides_officer')
    for x, y, z in ((-4, 0, 17), (4, 0, 17), (-3, 0, -1), (3, 0, -1), (-3, 0, -8), (3, 0, -8), (8, 0, 14), (-9, 0, 12)): v.mark(x, y, z, 'atreides', 'atreides_g')
    for k in [k for k in v.b if abs(k[0]) > W or abs(k[2]) > W or not -2 <= k[1] <= 20]: del v.b[k]
    return v


def kaitain_pavilion():
    """Audience pavilion of the Imperial gardens: a white rotunda between four stepped pylons, a ribbed dome, gilt edges."""
    import math
    v = V(); q = M + 'smooth_quartz'; Q = fam(q); CAL = fam('create:polished_cut_calcite', 'create:polished_cut_calcite_stairs', 'create:polished_cut_calcite_slab'); G, BR = M + 'gold_block', 'create:brass_block'
    LEAF = M + 'azalea_leaves[persistent=true]'; FLO = M + 'flowering_azalea_leaves[persistent=true]'; B = (-14, -1, -14, 14, 16, 14); R = lambda x, z: math.hypot(x, z)
    v.fill(-14, 0, -14, 14, 16, 14, AIR); v.fill(-14, -1, -14, 14, -1, 14, M + 'grass_block')
    # ---- garden: axes, a ring walk, clipped parterres, four pools
    for x in range(-14, 15):
        for z in range(-14, 15):
            a, b, r = abs(x), abs(z), R(x, z); lo, hi = min(a, b), max(a, b)
            if lo <= 2 or r < 10.6: v.set(x, -1, z, CAL[0] if lo == 2 and r >= 10.6 else Q[0])
            if hi == 14 and lo > 3: v.set(x, 0, z, LEAF); v.set(x, 1, z, LEAF if lo % 5 == 0 else AIR)
            if hi == 14 and lo == 3: v.fill(x, 0, z, x, 1, z, Q[0]); v.set(x, 2, z, G); v.set(x, 3, z, lantern(False))
            if hi == 13 and 4 <= lo <= 13: v.set(x, -1, z, CAL[0])
    for s in (-1, 1):
        for t in (-1, 1):
            v.fill(10 * s, -1, 5 * t, 12 * s, -1, 11 * t, Q[0]); v.fill(11 * s, -1, 6 * t, 11 * s, -1, 10 * t, M + 'water[level=0]')
            for z in (5, 11): v.set(11 * s, 0, z * t, slab(Q)) if z == 11 else None
            for x in range(4, 10):    # clipped beds, low box edging and flowers inside
                for z in (11, 12): 
                    if R(x, z) > 11.6: v.set(x * s, 0, z * t, LEAF if x in (4, 9) else M + ('white_tulip' if (x + z) % 2 else 'allium'))
            v.set(12 * s, 0, 12 * t, Q[0]); v.set(12 * s, 1, 12 * t, LEAF); v.set(12 * s, 2, 12 * t, LEAF); v.set(12 * s, 3, 12 * t, FLO)
    # ---- podium: two steps all round
    v.sculpt(lambda X, Y, Z: np.maximum(np.hypot(X - .5, Z - .5) - np.where(Y < .5, 9.2, 8.7), np.maximum(-Y, Y - 1)), (-10, 0, -10, 10, 0, 10), lambda *_: CAL)
    for i in range(-3, 4):
        for x, z, f in ((i, 8, 'north'), (i, -8, 'south'), (8, i, 'west'), (-8, i, 'east')):
            o = 9 if x == i and abs(z) == 8 else 9; ax, az = (x, o if z > 0 else -o) if abs(z) == 8 else (o if x > 0 else -o, z)
            v.set(ax, 0, az, stairs(Q, f) if abs(i) < 3 else Q[0]); v.set(x, 0, z, Q[0])
    for x in range(-8, 9):
        for z in range(-8, 9):
            r = R(x, z); n = round(math.atan2(z, x) / math.pi * 8)
            if r < 8.3: v.set(x, 0, z, G if 3.6 < r < 4.4 and (abs(x) == abs(z) or not x or not z) else M + 'purple_terracotta' if 3.6 < r < 4.4 else Q[0] if r < 3.6 else (CAL if n % 2 else Q)[0])
    # ---- wall: solid on the diagonals with a niche, open on the axes behind paired columns
    for x in range(-9, 10):
        for z in range(-9, 10):
            r = R(x, z); lo = min(abs(x), abs(z))
            if 6.6 <= r < 7.7 and lo >= 3:
                for y in range(1, 7): v.set(x, y, z, Q[0] if y in (1, 6) else CAL[0])
                if abs(x) == abs(z): v.fill(x, 2, z, x, 5, z, M + 'yellow_stained_glass')
    v.sculpt(lambda X, Y, Z: np.maximum(np.hypot(X - .5, Z - .5) - np.where(Y < 7.5, 8.3, 9.1), np.maximum(6.3 - np.hypot(X - .5, Z - .5), np.maximum(7 - Y, Y - 9))), (-10, 7, -10, 10, 8, 10), lambda *_: Q)
    for x in range(-10, 11):
        for z in range(-10, 11):
            r = R(x, z)
            if 7.75 <= r < 8.6: v.set(x, 7, z, BR)
            if 8.2 <= r < 9.15 and (x, 9, z) in v.b: v.set(x, 9, z, slab(Q) if (x + z) % 3 else Q[0])
    for s in (-1, 1):
        for t in (-1, 1):
            for x, z in ((3, 8), (8, 3)):    # columns with gilt base and capital
                x, z = x * s, z * t; v.set(x, 1, z, G); v.fill(x, 2, z, x, 5, z, M + 'quartz_pillar[axis=y]'); v.set(x, 6, z, G); v.fill(x, 7, z, x, 8, z, Q[0])
            # stepped pylon, a mountain in small
            for y0, y1, a, b in ((0, 3, 6, 10), (4, 7, 7, 10), (8, 10, 7, 9)):
                v.fill(a * s, y0, a * t, b * s, y1, b * t, CAL[0])
            for x in range(6, 11):
                for z in range(6, 11):
                    e = x in (6, 10) or z in (6, 10)
                    if R(x, z) < 8.3: [v.set(x * s, y, z * t, AIR) for y in range(1, 4)] if R(x, z) < 7.7 and x == z == 5 else None
            ew, ns = ('west' if s > 0 else 'east'), ('north' if t > 0 else 'south')
            for i in range(6, 11): v.set(10 * s, 3, i * t, stairs(Q, ew)); v.set(i * s, 3, 10 * t, stairs(Q, ns))
            for i in range(7, 11): v.set(10 * s, 7, i * t, stairs(Q, ew)); v.set(i * s, 7, 10 * t, stairs(Q, ns))
            v.fill(8 * s, 1, 10 * t, 8 * s, 2, 10 * t, BR); v.fill(10 * s, 1, 8 * t, 10 * s, 2, 8 * t, BR); v.fill(8 * s, 4, 10 * t, 8 * s, 6, 10 * t, BR); v.fill(10 * s, 4, 8 * t, 10 * s, 6, 8 * t, BR)
            for x in range(7, 10):
                for z in range(7, 10): v.set(x * s, 11, z * t, G if x == z == 8 else slab(Q))
            v.set(8 * s, 12, 8 * t, Q[0]); v.set(8 * s, 13, 8 * t, G); v.set(8 * s, 14, 8 * t, M + 'end_rod[facing=up]')
    # ---- porches: a deep frame on each axis
    for i in range(-3, 4):
        for x, z, f in ((i, 9, 'north'), (i, -9, 'south'), (9, i, 'west'), (-9, i, 'east')): v.set(x, 8, z, Q[0]); v.set(x, 9, z, G if not i else Q[0] if abs(i) < 3 else slab(Q)); v.set(x, 7, z, stairs(Q, f, 'top')); 
    for x, z in ((0, 9), (0, -9), (9, 0), (-9, 0)): v.set(x, 10, z, G)
    for i in (-2, 2):
        for x, z, f in ((i, 8, 'west' if i < 0 else 'east'), (i, -8, 'west' if i < 0 else 'east'), (8, i, 'north' if i < 0 else 'south'), (-8, i, 'north' if i < 0 else 'south')): v.set(x, 6, z, stairs(Q, f, 'top')); v.set(x, 7, z, Q[0])
    # ---- drum with a clerestory, ribbed dome
    v.sculpt(lambda X, Y, Z: np.maximum(np.maximum(np.hypot(X - .5, Z - .5) - 6.9, 5.7 - np.hypot(X - .5, Z - .5)), np.maximum(9 - Y, Y - 10)), (-8, 9, -8, 8, 9, 8), lambda *_: CAL)
    for x in range(-7, 8):
        for z in range(-7, 8):
            if 5.7 < R(x, z) < 6.9 and round(math.atan2(z, x) / math.pi * 12) % 3 == 1: v.set(x, 9, z, M + 'yellow_stained_glass')
    e = lambda r, h: (lambda X, Y, Z: (np.sqrt(((X - .5) / r) ** 2 + ((Y - 10) / h) ** 2 + ((Z - .5) / r) ** 2) - 1) * min(r, h))
    v.sculpt(minus(inter(e(6.9, 5.4), lambda X, Y, Z: 10 - Y), e(5.7, 4.3)), (-8, 10, -8, 8, 15, 8), lambda *_: Q)
    for x in range(-7, 8):
        for z in range(-7, 8):
            if x and z: continue
            for y in range(10, 15):
                st = v.get(x, y, z)
                if st and 'quartz' in (st if isinstance(st, str) else st[0]): v.set(x, y, z, G)
    v.fill(-1, 15, -1, 1, 15, 1, slab(Q)); v.set(0, 15, 0, G); v.set(0, 16, 0, M + 'end_rod[facing=up]')
    # ---- inside: coffered light, runner, the dais and its gilt back
    for x in range(-6, 7):
        for z in range(-6, 7):
            if 5.3 < R(x, z) <= 6.5 and v.get(x, 7, z) in (None, AIR, Q[0]): v.set(x, 7, z, M + 'sea_lantern' if (x + z) % 2 else Q[0]); v.set(x, 8, z, Q[0])
    for x in range(-6, 7):
        for z in range(-6, 7):
            if R(x, z) <= 5.3: v.fill(x, 7, z, x, 8, z, AIR)
    hang(v, 0, 9, 0, M + 'pearlescent_froglight[axis=y]')
    for x, z in ((1, 0), (-1, 0), (0, 1), (0, -1)): v.set(x, 9, z, M + 'end_rod[facing=%s]' % ('east' if x > 0 else 'west' if x < 0 else 'south' if z > 0 else 'north'))
    v.fill(-3, 1, -5, 3, 1, -4, Q[0]); v.fill(-1, 1, -3, 1, 1, -3, stairs(Q, 'north'))
    for x in (-3, 3): v.set(x, 1, -4, stairs(Q, 'east' if x < 0 else 'west'))
    v.set(0, 2, -4, stairs(Q, 'north')); v.fill(-1, 2, -5, 1, 3, -5, Q[0]); v.fill(0, 2, -5, 0, 5, -5, G); v.set(-1, 4, -5, stairs(Q, 'east')); v.set(1, 4, -5, stairs(Q, 'west'))
    for x in (-1, 1): v.set(x, 2, -4, trap('west' if x < 0 else 'east', op='true', m=M + 'birch'))
    for x in (-3, 3): v.set(x, 2, -5, G); v.set(x, 3, -5, lantern(False))
    for x in (-2, 2): v.set(x, 1, -4, AIR); v.banner(x, 1, -4, 'corrino', 0)
    for z in range(-2, 9): v.set(0, 1, z, M + 'purple_carpet')
    for x in (-1, 1):
        for z in range(-2, 9): v.set(x, 1, z, M + 'white_carpet') if z not in (0,) else None
    for x, f in ((-5, 'west'), (5, 'east')):
        for z in (-1, 1, 2): v.set(x, 1, z if z > 0 else 3, stairs(Q, f)) if z > 0 else None
        v.set(x, 1, -4, M + 'decorated_pot'); v.set(x, 1, 4, Q[0]); v.set(x, 2, 4, M + 'potted_flowering_azalea_bush')
    v.chest(-4, 1, -2, 'east', 'kaitain'); v.chest(4, 1, -2, 'west', 'kaitain')
    for x in (-4, 4):
        for z in (-13, 13): v.set(x, 0, z, AIR); v.banner(x, 0, z, 'corrino', 0 if z > 0 else 8)
    v.mark(0, 1, 0, 'kaitain_pavillon')
    for x, y, z in ((-3, 0, 11), (3, 0, 11), (-3, 1, 3), (3, 1, 3), (11, 0, 0), (-11, 0, 0)): v.mark(x, y, z, 'corrino_g')
    for k in [k for k in v.b if abs(k[0]) > 14 or abs(k[2]) > 14 or not -1 <= k[1] <= 16]: del v.b[k]
    return v


# ---------- Carthag: the Harkonnen seat, one per world ----------
def carthag():
    """Black walled city around a stepped citadel: a blade of steel and red light over the door, two smokestacks behind. Gate to the south."""
    v = V(); W = 31
    BAS = M + 'polished_basalt[axis=y]'; COLD = M + 'sea_lantern'; RG = M + 'red_stained_glass'; SHR = M + 'shroomlight'
    down = lambda c: f'createdeco:{c}_industrial_iron_lamp[facing=down,inverted=true,lit=true]'
    sq = lambda X, Z: np.maximum(np.abs(X - .5), np.abs(Z - .5))
    body = shade(41, BLK, BBRK, RAW); dark = shade(42, BLK, DTIL)
    # cleared terrace all around: without it a dune can bury the gate
    v.fill(-W, -2, -W, W, -2, W, M + 'sandstone'); v.fill(-W, -1, -W, W, -1, W, M + 'sand'); v.fill(-W, 0, -W, W, 26, W, AIR)
    for x in range(-26, 27):
        for z in range(-26, 27):
            a = max(abs(x), abs(z)); v.set(x, -2, z, M + 'deepslate')
            v.set(x, -1, z, M + 'gravel' if a > 24 else DTIL[0] if x % 5 == 2 or z % 5 == 2 else (PDEEP, BLK, RAW)[(x // 5 * 7 + z // 5 * 3) % 3][0])
    # avenue: from the edge of the terrace to the citadel, cold lights in the kerb
    for z in range(-4, W + 1):
        for x in range(-3, 4): v.set(x, -1, z, (STEEL if z % 4 != 2 else PBLK)[0] if abs(x) == 3 else M + 'polished_basalt[axis=z]' if x == 0 else DTIL[0] if z % 4 == 2 else PDEEP[0])
        if z % 4 == 0:
            for x in (-3, 3): v.set(x, -1, z, COLD)
    for z in (4, 10, 16):   # stelae
        for s, f, g in ((-1, 'east', 'west'), (1, 'west', 'east')):
            v.fill(5 * s, 0, z, 5 * s, 3, z, BLK[0]); v.set(5 * s, 4, z, stairs(BLK, g)); v.set(6 * s, 0, z, stairs(PBB, f)); v.set(4 * s, 3, z, lamp(f))

    # rampart: battered outside, straight inside, wall walk at y = 7 behind a parapet
    wall = lambda X, Y, Z: np.maximum.reduce([sq(X, Z) - (24.6 - .26 * (Y + 1)), 19.5 - sq(X, Z), Y - 7])
    v.sculpt(wall, (-25, -1, -25, 25, 6, 25), lambda x, y, z: PBLK if y < 0 else DTIL if y == 6 else body(x, y, z))
    for u in range(-19, 20):
        for s, fx, fz in ((-1, 'east', 'south'), (1, 'west', 'north')):
            for x, z, f in ((u, 22 * s, fz), (22 * s, u, fx)):
                v.set(x, 7, z, DTIL[0]); v.set(x, 8, z, slab(PBLK) if u % 4 else DTIL[0])
            if u % 5 == 0 and (abs(u) < 18):   # ribs outside, brackets under the walk inside
                for x, z, f, o in ((u, 24 * s, fz, (0, -s)), (24 * s, u, fx, (-s, 0))):
                    v.fill(x, -1, z, x, 4, z, PBB[0]); v.set(x, 5, z, stairs(PBB, f)); v.fill(x + o[0], 4, z + o[1], x + o[0], 7, z + o[1], PBB[0]); v.set(x + o[0], 8, z + o[1], stairs(PBB, f))
    for u in (-13, -12, -3, -2, 2, 3, 12, 13):   # slits of red light between the ribs
        for s in (-1, 1):
            for x, z, i, j in ((u, 23 * s, u, 22 * s), (23 * s, u, 22 * s, u)):
                if z == 23 and abs(u) < 10: continue
                v.fill(x, 2, z, x, 4, z, RG); v.fill(i, 2, j, i, 4, j, SHR)
                for y in (2, 3, 4): v.set(x + (x - i), y, z + (z - j), AIR)
    for u in (-15, -5, 5, 15):
        for s, fx, fz in ((-1, 'east', 'south'), (1, 'west', 'north')): v.set(u, 5, 19 * s, lamp(fz, 'yellow')); v.set(19 * s, 5, u, lamp(fx, 'yellow'))
    # corner towers: eight-sided, two stages, flared crown, room at the level of the walk, ladder to the roof
    for sx in (-1, 1):
        for sz in (-1, 1):
            cx, cz = 22 * sx, 22 * sz; X0, Z0 = cx + .5, cz + .5; b = (cx - 5, -1, cz - 5, cx + 5, 14, cz + 5)
            v.sculpt(inter(OCT(4.6, X0, Z0), lambda X, Y, Z: np.maximum(-1 - Y, Y - 6)), b, lambda x, y, z: PBB if y < 1 else body(x, y, z))
            v.sculpt(inter(OCT(3.6, X0, Z0), lambda X, Y, Z: np.maximum(6 - Y, Y - 13)), b, lambda x, y, z: DTIL if y in (6, 12) else dark(x, y, z))
            ring(v, 3.6, 4.6, 6, lambda x, z, d: stairs(DTIL, OPP[d]), cx=cx, cz=cz)
            for x in range(cx - 2, cx + 3):
                for z in range(cz - 2, cz + 3):
                    if abs(x - cx) + abs(z - cz) < 4: v.fill(x, 7, z, x, 11, z, AIR)
            ring(v, 3.6, 4.6, 12, lambda x, z, d: stairs(DTIL, OPP[d], 'top'), cx=cx, cz=cz); v.sculpt(tier(4.6, 13, 13, X0, Z0), b, lambda *_: PBLK)
            ring(v, 3.6, 4.6, 14, lambda x, z, d: DTIL[0] if (x + z) % 2 else slab(DTIL), cx=cx, cz=cz)
            for dx, dz in ((4, 0), (-4, 0), (0, 4), (0, -4)):   # fins
                if dx * sx + dz * sz > 0:
                    v.fill(cx + dx, 0, cz + dz, cx + dx, 11, cz + dz, BAS); v.fill(cx + dx, 0, cz + dz, cx + dx, 5, cz + dz, PBB[0])
                    px, pz = dz // 4, dx // 4
                    for q in (-1, 1):
                        v.fill(cx + dx * 3 // 4 + q * px, 8, cz + dz * 3 // 4 + q * pz, cx + dx * 3 // 4 + q * px, 10, cz + dz * 3 // 4 + q * pz, RG)
            v.fill(cx - 4 * sx, 7, cz - sz, cx, 8, cz - sz, AIR); v.fill(cx - sx, 7, cz - 4 * sz, cx - sx, 8, cz, AIR)     # doors to the walk
            v.fill(cx, 7, cz + 2 * sz, cx, 13, cz + 2 * sz, f'{M}ladder[facing={"north" if sz > 0 else "south"}]')
            v.set(cx + 2 * sx, 11, cz, down('yellow')); v.set(cx - 2 * sx, 11, cz, down('red')); v.set(cx + 2 * sx, 7, cz, M + 'barrel[facing=up]')
            v.set(cx, 14, cz, STEEL[0]); v.fill(cx, 15, cz, cx, 17, cz, CD + 'support'); v.set(cx, 18, cz, lamp('up'))
    # stairs to the walk, against the west wall
    for i in range(7):
        v.fill(-19, -1, 17 - i, -19, i - 1, 17 - i, BBRK[0]); v.set(-19, i, 17 - i, stairs(PDEEP, 'north')); v.fill(-19, i + 1, 17 - i, -19, 9, 17 - i, AIR)

    # gate (south): two leaning pylons, a room above the passage, raised portcullis
    pyl = lambda X, Y, Z: np.maximum.reduce([2.5 - np.abs(X - .5), np.abs(X - .5) - (9.2 - .2 * (Y + 1)), np.abs(Z - 21.5) - (4 - .1 * (Y + 1)), Y - 12])
    v.sculpt(pyl, (-9, -1, 17, 9, 11, 26), lambda x, y, z: PBB if y < 1 else dark(x, y, z))
    v.fill(-2, 6, 19, 2, 9, 23, BLK[0]); v.fill(-2, 10, 19, 2, 10, 23, DTIL[0]); v.fill(-2, 6, 24, 2, 6, 24, stairs(DTIL, 'north', 'top')); v.fill(-2, 7, 24, 2, 9, 24, DTIL[0]); v.fill(-2, 10, 24, 2, 10, 24, stairs(DTIL, 'north'))
    v.fill(-2, 8, 24, 2, 8, 24, RG); v.fill(-2, 8, 23, 2, 8, 23, SHR); v.fill(-2, 11, 20, 2, 11, 22, slab(PBLK))
    v.fill(-9, 7, 20, 9, 8, 21, AIR); v.fill(-2, 9, 20, 2, 9, 21, AIR); v.fill(-9, 9, 20, -7, 9, 21, AIR); v.fill(7, 9, 20, 9, 9, 21, AIR)
    for s, f, g in ((-1, 'east', 'west'), (1, 'west', 'east')):
        v.fill(3 * s, -1, 18, 3 * s, 5, 25, PBB[0]); v.set(2 * s, 5, 22, stairs(DTIL, g, 'top')); v.set(2 * s, 5, 20, stairs(DTIL, g, 'top')); v.set(2 * s, 3, 21, lamp(f)); v.set(2 * s, 3, 23, lamp(f))
        v.fill(6 * s, 0, 26, 6 * s, 1, 26, PBB[0])
        for y in range(3, 11):   # vertical red light on each pylon
            z = max(z for z in range(20, 27) if v.get(5 * s, y, z) not in (AIR, None)); v.set(5 * s, y, z, RG); v.set(5 * s, y, z - 1, SHR if z - 1 > 21 or y not in (7, 8) else AIR)
        v.fill(6 * s, 0, 26, 6 * s, 1, 26, AIR); v.set(5 * s, 11, 22, STEEL[0]); v.banner(5 * s, 12, 22, 'harkonnen')
        v.set(1 * s, 9, 20, down('yellow'))
    v.fill(-2, 4, 22, 2, 5, 22, M + 'iron_bars[east=true,west=true]'); v.set(0, 7, 21, 'create:andesite_casing'); v.set(0, 8, 21, STEEL[0]); v.set(0, 9, 21, M + 'chain[axis=y]')
    v.fill(-2, 0, 17, 2, 3, 26, AIR)
    for s, f in ((-1, 'east'), (1, 'west')): v.set(2 * s, 3, 20, lamp(f)); v.set(2 * s, 3, 23, lamp(f))

    # ---- citadel: three stages leaning back ----
    CZ = -11.5
    base = lambda X, Y, Z: np.maximum.reduce([np.abs(X - .5) - (15.2 - .22 * Y), Z + 3.8 + .26 * Y, -19.4 + .1 * Y - Z, Y - 8])
    mid = lambda X, Y, Z: np.maximum.reduce([np.abs(X - .5) - (12.2 - .22 * (Y - 8)), Z + 6.9 + .22 * (Y - 8), -18.6 + .1 * (Y - 8) - Z, 8 - Y, Y - 13])
    v.sculpt(base, (-16, 0, -20, 16, 7, -3), lambda x, y, z: PBB if y == 0 else DTIL if y == 7 else body(x, y, z))
    v.sculpt(mid, (-13, 8, -19, 13, 12, -6), lambda x, y, z: STEEL if y == 12 else dark(x, y, z))
    crown = lambda r: (lambda X, Y, Z: np.hypot(np.maximum(Y - 13, 0), Z + 12.5) - r)
    v.sculpt(inter(crown(4.6), box(-9, 13, -18, 10, 19, -7)), (-9, 13, -18, 9, 18, -7), lambda *_: BLK)
    for x in (-9, -5, 5, 9): v.sculpt(inter(crown(5.4), box(x, 13, -19, x + 1, 20, -6)), (x, 13, -19, x, 19, -6), lambda *_: STEEL)
    for s in (-1, 1):   # ends of the vault: a half disc of red light
        for y, w in ((14, 2), (15, 2), (16, 1)): v.fill(9 * s, y, -13 - w, 9 * s, y, -13 + w, RG); v.fill(8 * s, y, -13 - w, 8 * s, y, -13 + w, SHR)
    # ribs up the front and the sides
    for x in (5, 8, 11, 14):
        for s in (-1, 1):
            top = 13 if x < 12 else 8
            v.sculpt(lambda X, Y, Z: np.maximum.reduce([np.abs(X - s * x - .5) - .5, Z + 2 + .4 * Y, -9 - Z, Y - top]), (s * x, 0, -9, s * x, top, -3), lambda x_, y, z: PBB if y < 2 else BLK)
    for z in (-17, -13, -9):
        for s, f in ((-1, 'east'), (1, 'west')):
            v.sculpt(lambda X, Y, Z: np.maximum.reduce([np.abs(Z - z - .5) - .5, s * (X - .5) - 16.4 + .4 * Y, 11 - s * (X - .5), Y - 8]), (min(12 * s, 16 * s), 0, z, max(12 * s, 16 * s), 7, z), lambda *_: PBB)
    # smokestacks
    for x in (-10, 10):
        drum(v, x, -16, 2.6, 8, 23, lambda x_, y, z: BBRK if y < 14 else DTIL, rings=(12, 17), fins=8, fin=BLK, inner=1.5)
        v.sculpt(minus(cyl('y', x + .5, -15.5, 3.4, 21, 25), cyl('y', x + .5, -15.5, 1.5, 20, 26)), (x - 4, 21, -20, x + 4, 24, -12), lambda x_, y, z: STEEL if y in (21, 24) else BLK)
        v.fill(x - 1, 8, -17, x + 1, 20, -15, BBRK[0]); v.set(x, 21, -16, M + 'hay_block[axis=y]'); v.set(x, 22, -16, M + 'campfire[lit=true,signal_fire=true]')
        for dx, dz in ((3, 0), (-3, 0), (0, 3), (0, -3)): v.set(x + dx, 23, -16 + dz, RG)

    # audience hall: aisles, high nave, dais
    v.fill(-11, 0, -17, 11, 6, -7, AIR); v.fill(-5, 7, -17, 5, 11, -9, AIR); v.fill(-11, -1, -17, 11, -1, -7, PDEEP[0]); v.fill(-15, -1, -19, 15, -1, -18, PDEEP[0])
    for x in range(-11, 12):
        for z in range(-17, -6): v.set(x, -1, z, DTIL[0] if abs(x) in (6, 11) or z in (-17, -7) else PDEEP[0] if (x + z) % 2 else PBLK[0])
    v.fill(-2, -1, -14, 2, -1, -5, BLK[0]); v.fill(-1, -1, -14, 1, -1, -4, M + 'red_nether_bricks'); 
    for s, f, g in ((-1, 'east', 'west'), (1, 'west', 'east')):
        for z in (-15, -12, -9):
            v.fill(7 * s, 0, z, 7 * s, 6, z, BAS); v.set(7 * s, 0, z, PBB[0]); v.set(6 * s, 6, z, stairs(DTIL, g, 'top')); v.set(8 * s, 6, z, stairs(DTIL, f, 'top')); v.set(6 * s, 3, z, lamp(f))
            v.fill(5 * s, 7, z, 5 * s, 11, z, BAS); v.set(4 * s, 11, z, stairs(DTIL, g, 'top'))
        for z in (-14, -11): v.set(9 * s, 6, z, down('yellow'))
        for z in (-14, -13, -11, -10): v.set(6 * s, 8, z, COLD); v.set(5 * s, 8, z, M + 'gray_stained_glass')
    # dais and throne
    v.fill(-4, 0, -17, 4, 0, -15, DTIL[0]); v.fill(-3, 0, -14, 3, 0, -14, stairs(DTIL, 'north')); v.fill(-1, 0, -16, 1, 0, -15, M + 'red_nether_bricks')
    for s, g in ((-1, 'west'), (1, 'east')): v.set(4 * s, 0, -14, DTIL[0]); v.set(4 * s, 1, -14, lamp('up')); v.fill(2 * s, 1, -17, 2 * s, 9, -17, RG); v.fill(2 * s, 1, -18, 2 * s, 9, -18, SHR); v.fill(3 * s, 1, -17, 3 * s, 10, -17, BLK[0]); v.fill(4 * s, 1, -17, 4 * s, 10, -17, BAS); v.fill(1 * s, 1, -17, 1 * s, 8, -17, BLK[0]); v.set(1 * s, 9, -17, stairs(BLK, 'west' if s > 0 else 'east')); v.set(1 * s, 1, -16, stairs(PBLK, g))
    v.fill(0, 1, -17, 0, 10, -17, STEEL[0]); v.set(0, 1, -16, stairs(PBB, 'north'))
    for x in (-3, 3): v.banner(x, 1, -16, 'harkonnen')
    v.fill(-2, 10, -17, 2, 11, -17, BLK[0])
    for x in (-3, 3):
        for z in (-13, -10): v.fill(x, 9, z, x, 11, z, M + 'chain[axis=y]'); v.set(x, 8, z, down('red'))
    # west aisle: war table; east aisle: ledgers and stores
    v.fill(-10, 0, -10, -9, 0, -8, PBLK[2] + '[type=top]'); v.set(-10, 1, -9, M + 'candle[candles=3,lit=true]'); v.set(-10, 0, -15, M + 'cartography_table'); v.set(-11, 0, -16, M + 'lectern[facing=east]')
    v.fill(-11, 1, -10, -11, 3, -8, M + 'red_concrete'); v.fill(-11, 0, -10, -11, 0, -8, BLK[0]); v.fill(-11, 4, -10, -11, 4, -8, stairs(DTIL, 'west', 'top'))
    v.fill(11, 0, -10, 11, 2, -8, M + 'chiseled_bookshelf[facing=west,slot_0_occupied=true,slot_1_occupied=true,slot_3_occupied=true]'); v.fill(11, 3, -10, 11, 3, -8, slab(DTIL)); v.set(9, 0, -9, M + 'lectern[facing=east]')
    v.fill(10, 0, -16, 11, 0, -15, M + 'barrel[facing=up]'); v.set(11, 1, -16, M + 'barrel[facing=up]')
    v.chest(-10, 0, -12, 'east', 'harkonnen'); v.chest(10, 0, -12, 'west', 'harkonnen')
    # door, windows, blade
    v.fill(-4, 0, -6, 4, 7, -4, BLK[0]); v.fill(-4, 6, -3, 4, 6, -3, stairs(DTIL, 'north', 'top')); v.fill(-4, 7, -3, 4, 7, -3, stairs(DTIL, 'north'))
    for s in (-1, 1): v.fill(4 * s, 0, -4, 4 * s, 7, -4, STEEL[0]); v.fill(3 * s, 1, -4, 3 * s, 4, -4, RG); v.fill(3 * s, 1, -5, 3 * s, 4, -5, SHR)
    v.fill(-2, 0, -7, 2, 4, -3, AIR); v.fill(-2, 4, -5, 2, 4, -5, M + 'iron_bars[east=true,west=true]')
    for s, g in ((-1, 'west'), (1, 'east')): v.set(2 * s, 4, -4, stairs(DTIL, g, 'top')); v.set(2 * s, 4, -6, stairs(DTIL, g, 'top'))
    def win(x, y0, y1, zin, zout): v.fill(x, y0, zin, x, y1, zout, AIR); v.fill(x, y0, zin, x, y1, zin, RG)
    for s in (-1, 1):
        for x in (6, 7, 9, 10): win(x * s, 2, 4, -6, -3)
        for x in (3, 6, 7, 9, 10): v.fill(x * s, 9, -8, x * s, 10, -6, AIR); v.fill(x * s, 9, -9, x * s, 10, -9, RG); (v.fill(x * s, 9, -10, x * s, 10, -10, SHR) if x > 5 else None)
    blade = lambda X, Y, Z: np.maximum.reduce([np.abs(X - .5) - 1.5, Z + 1.9 + .3 * (Y - 7), -11 - Z, 7 - Y, Y - 22])
    v.fill(-1, 8, -9, 1, 11, -8, AIR); v.sculpt(blade, (-1, 7, -11, 1, 21, -2), lambda x, y, z: STEEL if x else BLK)
    v.fill(-1, 8, -11, 1, 11, -10, AIR)
    for y in range(8, 21):
        z = max(z for z in range(-12, -1) if (v.get(0, y, z) or AIR) != AIR); v.set(0, y, z, RG); v.set(0, y, z - 1, SHR)
        if y > 13: v.fill(-1, y, z - 2, 1, y, z - 2, STEEL[0])
    # roof of the first stage: parapet, vents
    for s, f in ((-1, 'east'), (1, 'west')):
        for z in range(-18, -6): v.set(13 * s, 8, z, slab(PBLK) if z % 4 else DTIL[0])
        v.fill(12 * s, 13, -17, 12 * s, 13, -8, AIR)

    # ---- refinery (east): two ribbed silos, duct to the citadel, loading floor ----
    for x in range(8, 20):
        for z in range(-1, 13): v.set(x, -1, z, STEEL[0] if x == 8 or z in (-1, 12) else CD + 'hull[facing=up]' if (x + z) % 3 else PBLK[0])
    for cz in (3, 9):
        drum(v, 15, cz, 3.5, 0, 9, shade(43 + cz, BLK, DTIL), rings=(3, 9), fins=0, inner=2.4)
        for dx, dz in ((3, 0), (0, -3), (0, 3), (2, 2), (2, -2), (-2, 2), (-2, -2)):
            if not (dz == 3 and cz == 3 or dz == -3 and cz == 9): v.fill(15 + dx, 0, cz + dz, 15 + dx, 8, cz + dz, PBB[0])
        v.sculpt(minus(ellipsoid(15.5, 10, cz + .5, 3.3, 2.7, 3.3), box(12, 5, cz - 3, 19, 10, cz + 4)), (11, 10, cz - 4, 19, 12, cz + 4), lambda x, y, z: STEEL if x == 15 or z == cz else BLK)
        for i in (-1, 1):   # tall amber windows: the spice glows inside
            for x, z in ((15 + i, cz - 3), (15 + i, cz + 3), (18, cz + i), (12, cz + i)): v.fill(x, 5, z, x, 7, z, M + 'orange_stained_glass')
        v.set(15, 13, cz, lamp('up'))
        for x in range(13, 18):
            for z in range(cz - 2, cz + 3):
                if abs(x - 15) + abs(z - cz) < 4: v.set(x, 0, z, STEEL[0]); v.fill(x, 1, z, x, 8, z, AIR); v.set(x, 9, z, STEEL[0])
        v.fill(14, 1, cz - 1, 16, 1, cz + 1, M + 'orange_concrete_powder'); v.set(17, 1, cz, 'dunemm:spice_block'); v.set(16, 1, cz + 2, 'dunemm:spice_block'); v.set(16, 2, cz + 1, M + 'orange_concrete_powder')
        v.fill(11, 0, cz - 1, 12, 4, cz + 1, STEEL[0]); v.fill(11, 4, cz - 1, 11, 4, cz + 1, stairs(STEEL, 'east')); v.fill(11, 0, cz, 12, 3, cz, AIR); v.set(12, 0, cz, STEEL[0]); v.set(11, 0, cz, stairs(PDEEP, 'east')); v.set(12, 3, cz, STEEL[0])
        v.set(15, 8, cz, SHR); v.set(15, 7, cz, down('yellow')); v.set(10, 3, cz - 1, lamp('west', 'yellow'))
        v.chest(16, 2, cz, 'west', 'harkonnen_epice' if cz == 3 else 'giedi_usine')
    v.sculpt(cyl('z', 12.5, 6.5, 1.5, -6, 2), (10, 4, -6, 14, 8, 1), lambda *_: DTIL)
    for z in (-3, 0):
        v.sculpt(minus(cyl('z', 12.5, 6.5, 2.1, z, z + 1), cyl('z', 12.5, 6.5, 1.4, z - 1, z + 2)), (10, 4, z, 14, 8, z), lambda *_: STEEL)
    for x in (11, 13): v.fill(x, 0, -1, x, 4, -1, CD + 'support')
    v.fill(11, 5, -1, 13, 5, -1, STEEL[0])
    v.sculpt(cyl('z', 15.5, 11.5, 1.1, 4, 9), (14, 10, 5, 16, 12, 7), lambda *_: STEEL)
    for x, z in ((9, 1), (9, 2), (10, 1), (9, 10), (9, 11), (10, 11)): v.set(x, 0, z, M + 'barrel[facing=up]')
    v.set(9, 1, 1, M + 'barrel[facing=up]'); v.set(9, 1, 11, M + 'barrel[facing=up]'); v.fill(9, 0, 6, 10, 0, 6, 'create:copper_casing'); v.set(10, 1, 6, slab(STEEL)); v.set(9, 1, 6, slab(STEEL))

    # ---- barracks (west): black vault with iron arches ----
    vault = lambda r: (lambda X, Y, Z: np.where(Y < 2.5, np.abs(Z - 4) - r, np.hypot(Y - 2.5, Z - 4) - r))
    v.sculpt(inter(vault(4), box(-19, 0, -1, -8, 8, 9)), (-19, 0, -1, -9, 7, 8), lambda x, y, z: PBB if y == 0 else BLK)
    for x in (-19, -16, -13, -9): v.sculpt(minus(inter(vault(4.7), box(x, 0, -2, x + 1, 8, 10)), vault(3.6)), (x, 0, -1, x, 7, 8), lambda *_: STEEL)
    v.fill(-18, 1, 1, -10, 3, 6, AIR); v.fill(-18, 4, 2, -10, 4, 5, AIR); v.fill(-18, 0, 1, -10, 0, 6, CD + 'sheet_metal[axis=x]')
    for x in range(-18, -9):
        for z, f in ((1, 'north'), (6, 'south')): v.set(x, 4, z, stairs(BLK, f, 'top'))
    v.fill(-9, 1, 2, -8, 4, 5, STEEL[0]); v.fill(-8, 0, 2, -8, 0, 5, PBB[0]); v.fill(-8, 4, 2, -8, 4, 5, stairs(STEEL, 'west')); v.fill(-9, 1, 3, -8, 3, 4, AIR); v.fill(-9, 0, 3, -9, 0, 4, STEEL[0]); v.fill(-8, 0, 3, -8, 0, 4, stairs(PDEEP, 'west'))
    v.set(-7, 3, 2, lamp('east')); v.set(-7, 3, 5, lamp('east'))
    for x in range(-18, -11, 2):
        v.set(x, 1, 1, M + 'red_bed[facing=north,part=head]'); v.set(x, 1, 2, M + 'red_bed[facing=north,part=foot]'); v.set(x + 1, 1, 1, M + 'barrel[facing=south]'); v.set(x + 1, 2, 1, slab(PBLK))
    for x in (-17, -12): v.set(x, 4, 4, down('yellow')); v.set(x, 4, 3, down('yellow'))
    for x in (-18, -15, -14, -11): v.fill(x, 2, 7, x, 2, 7, RG)
    v.chest(-18, 1, 6, 'east', 'harkonnen'); v.set(-16, 1, 6, M + 'grindstone[face=floor,facing=east]'); v.set(-14, 1, 6, M + 'smithing_table'); v.set(-12, 1, 6, M + 'barrel[facing=up]')

    # ---- landing pad (south-west): iron octagon ----
    for x in range(-18, -7):
        for z in range(9, 20):
            d = max(abs(x + 13), abs(z - 14), (abs(x + 13) + abs(z - 14)) * .72)
            if d <= 4.4: v.set(x, -1, z, M + 'yellow_terracotta' if 3.4 < d and (x + z) % 2 else PBLK[0] if d > 3.4 else CD + 'hull[facing=up]' if (x + z) % 4 else STEEL[0])
    for i in range(-2, 3):
        v.set(-13 + i, -1, 14, M + 'red_concrete')
        for x in (-15, -11): v.set(x, -1, 14 + i, M + 'red_concrete')
    for x, z in ((-9, 10), (-9, 18), (-17, 18), (-17, 10)): v.set(x, 0, z, lamp('up'))
    v.fill(-14, 0, 19, -13, 1, 19, 'create:copper_casing'); v.fill(-14, 2, 19, -13, 2, 19, slab(STEEL)); v.fill(-11, 0, 19, -10, 0, 19, M + 'barrel[facing=up]'); v.set(-10, 1, 19, M + 'barrel[facing=up]')

    # ---- crew quarters (south-east): one leaning block, two cells ----
    crew = lambda X, Y, Z: np.maximum.reduce([np.abs(X - 12) - (5.2 - .12 * Y), 13.9 + .12 * Y - Z, Z - 19.6, Y - 5])
    v.sculpt(crew, (6, 0, 13, 17, 4, 19), lambda x, y, z: PBB if y == 0 else DTIL if y == 4 else body(x, y, z))
    for a, b, d, bx in ((8, 11, 10, 8), (13, 15, 14, 15)):
        v.fill(a, 1, 15, b, 3, 18, AIR); v.fill(a, 0, 15, b, 0, 18, CD + 'sheet_metal[axis=x]'); v.fill(d, 1, 14, d, 2, 14, AIR); v.set(d, 0, 14, PDEEP[0]); v.set(d, 0, 13, stairs(PDEEP, 'south')); v.set(d, 3, 14, STEEL[0]); v.set(d, 3, 13, stairs(STEEL, 'south', 'top'))
        v.set(bx, 1, 18, M + 'gray_bed[facing=south,part=head]'); v.set(bx, 1, 17, M + 'gray_bed[facing=south,part=foot]'); v.set(a if bx != a else b, 1, 18, M + 'crafting_table'); v.set(a if bx != a else b, 1, 17, M + 'barrel[facing=up]'); v.set((a + b) // 2, 3, 16, down('yellow'))
    for x in (7, 9, 12, 16): v.fill(x, 0, 13, x, 3, 13, PBB[0]); v.set(x, 4, 13, stairs(PBB, 'south'))
    v.set(8, 2, 14, RG); v.set(11, 2, 14, RG); v.set(15, 2, 14, RG)
    drum(v, 9, 17, 1.5, 5, 6, lambda *_: DTIL, rings=(), fins=0); v.set(9, 7, 17, slab(STEEL)); v.fill(12, 5, 16, 15, 5, 16, M + 'polished_basalt[axis=x]'); v.set(15, 5, 17, STEEL[0]); v.fill(12, 5, 17, 12, 6, 17, CD + 'support')

    # people: tags of our own, the generic harkonnen_g ones are handled by the camps script
    for x in (-3, 3): v.set(x, -1, 17, PDEEP[0]); v.set(x, 0, 17, AIR)  # the gate guards stand here, not inside the wall's footing
    v.mark(0, 1, -15, 'carthag_officer')
    for x, y, z in ((-3, 0, 17), (3, 0, 17), (-4, 0, -2), (4, 0, -2), (-6, 0, 6), (6, 0, 5), (-6, 0, 13), (6, 0, 13), (-5, 0, -13), (5, 0, -13)): v.mark(x, y, z, 'carthag_g')
    for k in [k for k in v.b if max(abs(k[0]), abs(k[2])) > W or not -2 <= k[1] <= 26]: del v.b[k]
    return v

MAKERS = {'sietch': sietch, 'ecological_station': ecological_station, 'harkonnen_fort': harkonnen_fort, 'caladan_keep': caladan_keep, 'giedi_factory': giedi_factory, 'arrakeen': arrakeen,
          'kaitain_pavilion': kaitain_pavilion, 'carthag': carthag}
if __name__ == '__main__':
    for n in sys.argv[2:] or MAKERS: MAKERS[n]().save(n)
