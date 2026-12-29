"""Wallach IX: the domes of the Sisterhood and their landing disc, out on the frozen flats.
Usage: python -X utf8 tools/place_wallach_domes.py [outdir]
From the production design of Dune: Part Three: a cluster of ribbed grey domes with pointed arches at their feet, a round ringed corridor,
the office of the Reverend Mother under high oval openings, and a flared concrete disc on a finned stem, an egg-shaped ship standing on it.
Axes: +z (south) is the entrance, y = 0 the floor, people stand at y = 1; the disc is at the north end, people stand on it at y = 17.
One layer of stone lies under everything (y = -1); under its rim a footing of rock goes down (tools/footing.py) and the hill is cut
back above it: the worldgen shapes nothing (adaptation none), `GROUND` -17 in gen_structures.py."""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import structlib
from voxkit import V, AIR, fam
from place_wallach import spiral
import footing

M = 'minecraft:'
STONE, AND, TILE, TUFF = fam(M + 'stone_bricks'), fam(M + 'polished_andesite'), fam(M + 'deepslate_tiles'), fam(M + 'polished_tuff')
BLACK, DEEP = fam(M + 'polished_blackstone'), fam(M + 'polished_deepslate')
SMOOTH, MUD = M + 'smooth_stone', M + 'brown_terracotta'
PALE, GREY, GLOW = M + 'light_gray_stained_glass', M + 'gray_stained_glass', M + 'pearlescent_froglight[axis=y]'
WATER, CHAIN, LAMP = M + 'water[level=0]', M + 'chain[axis=y]', M + 'lantern[hanging=true]'

# centre x, z, radius: the great dome first
MAIN = (0, 22, 17)
DOMES = dict(pool=(-19, 10, 8), library=(-25, 24, 9), cells=(-17, 38, 9), porch=(0, 41, 7), training=(18, 37, 10), table=(26, 21, 9), store=(20, 7, 7),
             garden=(29, -3, 7), gate=(37, -11, 6))
LINKS = [(MAIN, DOMES[k]) for k in ('pool', 'library', 'cells', 'porch', 'training', 'table', 'store')] + [(DOMES['store'], DOMES['garden']), (DOMES['garden'], DOMES['gate'])]
WALL, LINK = 2.5, 2.4                       # thickness of the domes, radius of the passages between them
TUBE, AXIS, TZ1, TZ2 = 5.3, 4, -18, 6       # the ringed corridor: inner radius, height of its axis, both ends
PAD, PZ, TOP = 17, -30, 16                  # the disc: radius, centre z, level of its floor
SZ = -23                                    # centre of the stair in the stem
EZ = -33                                    # centre of the ship
FRONT, CUT = 48, 24                         # last floor row before the great door; how high the hill is cut away


def rough(x, y, z): return (x * 7 + y * 11 + z * 3 + (x * z) % 5) % 13
def courses(x, y, z): return STONE if y % 2 else AND
def ribbed(x, y, z): return (M + 'calcite', M + 'polished_diorite', M + 'calcite', SMOOTH)[y % 4]        # pale stone inside, grey outside


def domes(X, Y, Z):
    out = []
    for cx, cz, R in (MAIN, *DOMES.values()):
        d = np.sqrt((X - cx - .5) ** 2 + Y ** 2 + (Z - cz - .5) ** 2) - R + .55 * ((np.mod(np.floor(Y), 2) == 1) & (Y < R - 2.5))
        eye = np.maximum(np.hypot(X - cx - .5, Z - cz - .5) - R * .16, R - 1 - Y)      # the round eye at the top
        out.append(np.maximum(d, -eye))
    return np.minimum.reduce(out)
def tube(X, Y, Z):
    r = np.hypot(X - .5, Y - AXIS) - TUBE - 1.5 - .6 * (np.mod(np.floor(Z), 4) < 1)
    return np.maximum.reduce([r, TZ1 - Z, Z - TZ2 - 1])
def disc(X, Y, Z):
    r = np.hypot(X - .5, Z - PZ - .5)
    top = np.maximum(Y - TOP - 1, r - 13 - (TOP + 1 - Y) * 1.33)          # flat top, then the wide sloping rim
    plate = np.maximum.reduce([top, r - PAD, 12.6 - (PAD - r) * .3 - Y])   # a flat cone underneath
    lip = np.maximum.reduce([r - PAD, PAD - 1.2 - r, 12.6 - Y, Y - 14.5])
    stem = np.maximum(r - 4.6, Y - TOP)
    stair = np.maximum(np.maximum(abs(X - .5), abs(Z - SZ - .5)) - 3.5, Y - TOP - 1)
    fins = []
    for a in (0, 180, 225, 315):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        u, w = (X - .5) * c + (Z - PZ - .5) * s, -(X - .5) * s + (Z - PZ - .5) * c
        edge = 6.5 + Y * .75
        fins.append(np.maximum.reduce([abs(w) - 1.05, u - edge, edge - 4 - u, Y - 13]))
    return np.minimum.reduce([plate, lip, stem, stair] + fins)
def egg(X, Y, Z, grow=0):
    y = Y - TOP - 6.5
    w = 5 - np.clip(y, 0, 11) * .13                # broad below, narrow at the top
    q = np.sqrt(((X - .5) / w) ** 2 + ((Z - EZ - .5) / w) ** 2 + np.where(y < 0, y / 6.4, y / 11.2) ** 2)
    return np.maximum((q - 1) * 5 - grow, TOP + 1 - Y)


def passage(a, b, x, y, z):
    """Distance to the axis of the passage between two domes."""
    ax, az, bx, bz = a[0], a[1], b[0], b[1]
    t = max(0, min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)))
    return math.sqrt((x - ax - t * (bx - ax)) ** 2 + (z - az - t * (bz - az)) ** 2 + (y - 2) ** 2)
def rooms(x, y, z): return min(math.sqrt((x - cx) ** 2 + (y - .5) ** 2 + (z - cz) ** 2) - R + WALL for cx, cz, R in (MAIN, *DOMES.values()))


def floor_of(b): return {(x, z) for (x, y, z), s in b.items() if y == -1 and s != AIR}


def build():
    v = V()
    v.sculpt(domes, (-36, 1, 4, 45, 17, 47), courses); v.sculpt(domes, (12, 1, -19, 45, 8, 3), courses)
    v.sculpt(tube, (-8, 1, TZ1, 8, 12, TZ2), lambda x, y, z: TUFF if z % 4 == 0 else courses(x, y, z), keep=True)
    v.sculpt(disc, (-17, 1, -47, 18, TOP, -12), lambda x, y, z: TUFF if y in (13, 14) else AND if y % 4 == 0 else STONE, keep=True)
    solid = {(x, z) for x, y, z in v.b if y < 3}

    # ---- the ground: stone below, gravel and moss around, frozen pools
    near = {}
    for x, z in solid:
        for i in range(-3, 4):
            for j in range(-3, 4):
                if i * i + j * j <= 10: near[(x + i, z + j)] = 1
    for x, z in near:
        if not (-36 <= x <= 46 and -47 <= z <= 48): continue
        inside = (x, z) in solid
        ice = math.sin(x * .21 + 1) + math.sin(z * .27) + .6 * math.sin((x + z) * .4) > .95
        v.set(x, -1, z, STONE[0])
        v.set(x, 0, z, STONE[0] if inside else M + 'packed_ice' if ice else (M + 'gravel', M + 'moss_block', M + 'cobblestone', M + 'mud')[rough(x, 0, z) % 4])
    for x in range(-PAD, PAD + 1):               # frozen water under the disc
        for z in range(PZ - PAD, PZ + PAD + 1):
            if math.hypot(x, z - PZ) < 15 and (x, z) not in solid:
                v.set(x, -1, z, STONE[0]); v.set(x, 0, z, M + 'blue_ice' if rough(x, 1, z) < 3 else M + 'packed_ice')

    # ---- the rooms: hollow, walls in thin dark courses, polished floors
    hollow = set()
    for x in range(-36, 46):
        for z in range(-19, 48):
            for y in range(0, 17):
                d = min([rooms(x, y, z)] + [passage(a, b, x, y, z) - LINK for a, b in LINKS])
                if TZ1 <= z <= TZ2 - 1:
                    d = min(d, math.hypot(x, y + .5 - AXIS) - (TUBE - .8 if z % 4 == 0 else TUBE))
                if y == 0:
                    if d < .6: v.set(x, 0, z, M + 'polished_diorite' if (x + z) % 7 else AND[0])
                elif d < 0: v.set(x, y, z, AIR); hollow.add((x, y, z))
    def outside(x, y, z): return any((q not in hollow) and v.get(*q) in (None, AIR) for q in ((x + 1, y, z), (x - 1, y, z), (x, y + 1, z), (x, y, z + 1), (x, y, z - 1)))
    for x, y, z in hollow:                       # the skin of the rooms only, so that the domes stay grey outside
        for i, j, k in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)):
            p = (x + i, y + j, z + k)
            if p[1] > 0 and v.get(*p) not in (None, AIR) and not outside(*p): v.set(*p, AND[0] if TZ1 <= p[2] <= TZ2 - 1 and p[2] % 4 == 0 and abs(p[0]) < 7 else ribbed(*p))
    # a pale ring around each passage of the great room, a flattened one above the great door
    for a, b in LINKS[:7]:
        for x in range(-15, 16):
            for z in range(7, 38):
                for y in range(1, 7):
                    if -1.1 < math.sqrt(x * x + (y - .5) ** 2 + (z - 22) ** 2) - 14.5 < 1.2 and LINK <= passage(a, b, x, y, z) < LINK + 1.1: v.set(x, y, z, M + 'smooth_quartz')

    # ---- pointed arches at the feet of the domes; open ones are ways in
    def arches(name, facing, offs, h, way=False):
        cx, cz, R = DOMES[name]
        for o in offs:
            for w in (-1, 0, 1):
                for u in range(0, R + 2):
                    for y in range(1, h + (w == 0)):
                        x, z = {'south': (cx + o + w, cz + u), 'north': (cx + o + w, cz - u), 'east': (cx + u, cz + o + w), 'west': (cx - u, cz + o + w)}[facing]
                        if v.get(x, y, z) in (None, AIR): continue
                        d = rooms(x, y, z)
                        if d < 0: continue
                        v.set(x, y, z, GREY if d < 1 and not way else AIR)
    arches('porch', 'south', (0,), 6, True); arches('porch', 'south', (-4, 4), 4)
    arches('cells', 'west', (-4, 0, 4), 5); arches('cells', 'south', (-4, 0, 4), 5)
    arches('training', 'south', (-4, 0, 4), 6); arches('training', 'east', (-4, 0, 4), 6)
    arches('library', 'west', (-4, 0, 4), 5); arches('table', 'east', (-4, 0, 4), 5); arches('pool', 'west', (-3, 1), 4)
    arches('gate', 'east', (0,), 5, True); arches('garden', 'north', (-3, 1), 4); arches('garden', 'east', (0, 4), 4)

    # ---- the office: high oval openings, rings and water in the floor, the petal table, the long table, the hanging spindle
    cx, cz, R = MAIN
    for az in (45, 135, 225, 315):
        for x in range(-17, 18):
            for z in range(cz - 17, cz + 18):
                for y in range(5, 17):
                    r = math.sqrt(x * x + y * y + (z - cz) ** 2)
                    if r < 14: continue
                    da = (math.degrees(math.atan2(z - cz, x)) - az + 180) % 360 - 180; el = math.degrees(math.asin(y / r))
                    if (da * math.cos(math.radians(el)) / 14) ** 2 + ((el - 47) / 17) ** 2 < 1 and v.get(x, y, z) not in (None, AIR):
                        v.set(x, y, z, PALE if rooms(x, y, z) < 1.1 else AIR)
        a = math.radians(az); v.set(round(9 * math.cos(a)), 9, cz + round(9 * math.sin(a)), M + 'light[level=13,waterlogged=false]')
    for x in range(-14, 15):
        for z in range(cz - 14, cz + 15):
            r = math.hypot(x, z - cz)
            if r > 13.6: continue
            k = int(r + .5)
            v.set(x, 0, z, TUFF[0] if k in (5, 8, 11) else M + 'chiseled_tuff' if k == 4 else AND[0] if k in (12, 13) else M + 'polished_diorite')
            if k in (9, 10) and abs(x) > 2 and abs(z - cz) > 2: v.set(x, 0, z, WATER)
            if r < 3.7:
                a = math.degrees(math.atan2(z - cz, x)) % 45
                if r < 1.5: v.set(x, 1, z, TUFF[0] if r > .5 else M + 'chiseled_tuff')
                elif r < 2.9 or 8 < a < 37: v.set(x, 1, z, BLACK[2] + '[type=top]')
    for x in range(-4, 5):
        for z in (13, 14): v.set(x, 1, z, DEEP[0] if abs(x) == 3 else TILE[2] + '[type=top]')
    for x in (-2, 0, 2): v.set(x, 1, 16, f'{BLACK[1]}[facing=south,half=bottom]')
    v.set(-1, 2, 13, M + 'candle[candles=3,lit=true]'); v.set(2, 2, 14, M + 'candle[candles=1,lit=true]')
    for x, z in ((-9, 17), (9, 17)):
        for y in range(5, 12):
            for i, j in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
                if (i, j) == (0, 0) or 6 <= y <= 9: v.set(x + i, y, z + j, BLACK[0])
        y = 12
        while v.get(x, y, z) in (None, AIR) and y < 17: v.set(x, y, z, CHAIN); y += 1
    # the great door: tall and narrow, two dark leaves half open, a flattened ring above
    for z in (TZ2, TZ2 + 1, TZ2 + 2):
        for x in range(-7, 8):
            for y in range(1, 13):
                if v.get(x, y, z) is None or z == TZ2 + 2 and math.hypot(x, z - cz) < 14.5 and v.get(x, y, z) == AIR: continue
                e = (x / 5.5) ** 2 + ((y - 9) / 2.2) ** 2
                v.set(x, y, z, AIR if abs(x) <= 1 and y <= 7 else BLACK[0] if abs(x) <= 3 and y <= 7 else TUFF[0] if .45 < e < 1.25 else ribbed(x, y, z))
    for s in (1, -1):
        for y in range(1, 8): v.set(2 * s, y, TZ2, BLACK[0]); v.set(2 * s, y, TZ2 + 1, BLACK[0])

    # ---- the ringed corridor: side doors, small hanging lamps
    for s in (1, -1):
        for x in range(4, 9):
            for w in (-1, 0, 1):
                for y in range(1, 4 + (w == 0)): v.set(x * s, y, -6 + w, AIR)
    for z in (-14, -6, 2):
        y = 9
        while v.get(0, y, z) not in (None, AIR): y -= 1
        for k in range(y, 5, -1): v.set(0, k, z, CHAIN)
        v.set(0, 5, z, LAMP)

    # ---- the stem: the stair, the lit slit, the round floor of the disc
    v.fill(-2, 1, SZ - 2, 2, TOP + 1, SZ + 2, AIR); v.fill(-1, 1, SZ + 3, 1, 4, TZ1 + 1, AIR); v.fill(-2, 0, SZ - 2, 2, 0, TZ1, BLACK[0])
    for x in range(-13, 14):
        for z in range(PZ - 13, PZ + 14):
            r = math.hypot(x, z - PZ)
            if r < 12.8 and not (abs(x) <= 2 and abs(z - SZ) <= 2): v.set(x, TOP, z, TUFF[0] if int(r + .5) in (7, 12) else MUD)
    spiral(v, 0, SZ, 1, TOP + 1)
    v.set(-2, 1, SZ - 1, f'{STONE[1]}[facing=north,half=bottom]')
    v.set(-2, TOP, SZ - 2, STONE[0])
    for x in range(-3, 4):
        for z in range(SZ - 3, SZ + 4):
            if max(abs(x), abs(z - SZ)) == 3 and not (x == -3 and z <= SZ - 1) and not (z == SZ - 3 and x <= -1): v.set(x, TOP + 1, z, M + 'polished_tuff_wall')
    for y in range(2, 13):
        v.set(0, y, PZ - 4, AIR if v.get(0, y, PZ - 5) is None else M + 'white_stained_glass'); v.set(0, y, PZ - 4, M + 'white_stained_glass'); v.set(0, y, PZ - 3, GLOW)
        if v.get(0, y, PZ - 5) and y < 7: v.set(0, y, PZ - 5, AIR)
    for y in (5, 10, 14): v.set(0, y, SZ, GLOW)

    # ---- the ship: a dark egg, four lights at its foot, a cabin
    v.sculpt(egg, (-6, TOP + 1, EZ - 6, 6, TOP + 18, EZ + 6), lambda x, y, z: TILE if y % 6 == 0 else BLACK)
    for x in range(-5, 6):
        for z in range(EZ - 5, EZ + 6):
            for y in range(TOP + 1, TOP + 13):
                if y < TOP + 7 and math.hypot(x, z - EZ) < min(2.6 + (y > TOP + 1), 4): v.set(x, y, z, AIR)
    for x in (-1, 0, 1):
        for z in range(EZ + 2, EZ + 7):
            for y in range(TOP + 1, TOP + 4 + (x == 0)): v.set(x, y, z, AIR)
    for i in (-1, 1):
        for j in (-1, 1):
            for y in (TOP + 1, TOP + 2):
                p = (3 * i, y, EZ + 3 * j)
                if v.get(*p) and y == TOP + 2: v.set(*p, GLOW)
    v.set(0, TOP + 7, EZ, GLOW); v.chest(0, TOP + 1, EZ - 2, 'south', 'wallach')

    # ---- the rooms around: what the Sisters do there
    def hang(name, dy=3):
        x, z, R = DOMES[name]; y = R
        while v.get(x, y, z) not in (AIR,) and y > 1: y -= 1
        for k in range(y, max(y - dy, 4), -1): v.set(x, k, z, CHAIN)
        v.set(x, max(y - dy, 4), z, LAMP); v.set(x + 2, 3, z + 2, M + 'light[level=11,waterlogged=false]'); v.set(x - 2, 3, z - 2, M + 'light[level=11,waterlogged=false]')
    for n in DOMES: hang(n)
    def around(name, r, st, skip):
        """A ring of furniture against the wall, except towards the passages: st(facing the middle)."""
        x0, z0, _ = DOMES[name]
        for x in range(x0 - 9, x0 + 10):
            for z in range(z0 - 9, z0 + 10):
                q = math.hypot(x - x0, z - z0)
                if not r - .5 <= q < r + .5 or v.get(x, 1, z) != AIR: continue
                a = math.degrees(math.atan2(z - z0, x - x0)) % 360
                if any(abs((a - s + 180) % 360 - 180) < 38 for s in skip): continue
                dx, dz = x0 - x, z0 - z
                st(x, z, ('east' if dx > 0 else 'west') if abs(dx) >= abs(dz) else ('south' if dz > 0 else 'north'), a)
    def way(n, m): a, b = DOMES[n], m; return math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])) % 360
    def books(x, z, f, a):
        for y in (1, 2, 3):
            if v.get(x, y, z) == AIR: v.set(x, y, z, M + 'bookshelf' if y < 3 else TILE[2] + '[type=bottom]')
    around('library', 6, books, (way('library', MAIN), 180))
    x, z, _ = DOMES['library']; v.set(x, 1, z + 1, M + 'lectern[facing=east,has_book=false,powered=false]'); v.chest(x, 1, z - 1, 'east', 'wallach')
    x, z, _ = DOMES['cells']
    for i, j in ((-4, -2), (-4, 1), (-1, 3), (2, 3)):
        v.set(x + i, 1, z + j, M + 'gray_bed[facing=south,occupied=false,part=foot]'); v.set(x + i, 1, z + j + 1, M + 'gray_bed[facing=south,occupied=false,part=head]')
    v.chest(x - 2, 1, z - 4, 'south', 'wallach')
    x, z, _ = DOMES['pool']
    for i in range(-3, 4):
        for j in range(-3, 4):
            q = math.hypot(i, j)
            if q < 2.4: v.set(x + i, 0, z + j, WATER)
            elif q < 3.3: v.set(x + i, 0, z + j, TUFF[0])
    x, z, _ = DOMES['training']
    for i in range(-6, 7):
        for j in range(-6, 7):
            q = int(math.hypot(i, j) + .5)
            if q in (2, 5): v.set(x + i, 0, z + j, TUFF[0])
            elif q < 5: v.set(x + i, 0, z + j, M + 'red_terracotta')
    around('training', 7, lambda x, z, f, a: v.set(x, 1, z, f'{BLACK[1]}[facing={dict(east="west", west="east", north="south", south="north")[f]},half=bottom]') if int(a) % 3 else None, (way('training', MAIN),))
    x, z, _ = DOMES['table']
    for j in range(-3, 4):
        v.set(x + 1, 1, z + j, TILE[0] if abs(j) == 2 else DEEP[2] + '[type=top]')
        if j % 2: v.set(x + 2, 1, z + j, f'{BLACK[1]}[facing=east,half=bottom]'); v.set(x, 1, z + j, f'{BLACK[1]}[facing=west,half=bottom]')
    v.set(x + 1, 2, z, M + 'candle[candles=2,lit=true]')
    for i in (0, 1): v.set(x + i, 1, z + 5, M + 'barrel[facing=up,open=false]')
    v.set(x + 2, 1, z + 5, M + 'smoker[facing=north,lit=false]')
    x, z, _ = DOMES['store']
    for i, j in ((0, -4), (1, -4), (3, 2), (3, 1)): v.set(x + i, 1, z + j, M + 'barrel[facing=up,open=false]')
    x, z, _ = DOMES['garden']
    for i, j, b in ((-3, 1, 'azalea'), (-2, 2, 'fern'), (-3, 2, 'flowering_azalea'), (2, 3, 'fern'), (3, 2, 'azalea'), (1, 3, 'fern')):
        v.set(x + i, 0, z + j, M + 'moss_block'); v.set(x + i, 1, z + j, M + b)

    # the moors are not level and the worldgen shapes nothing: rock under the rim, the hill cut back, a flight down from the porch
    v.floor = floor = floor_of(v.b)
    footing.footing(v, floor, cut=CUT, seed=5)
    footing.flight(v, range(-2, 3), FRONT, 1, cut=CUT)

    v.mark(0, 1, 11, 'bg_mother', 'wallach_domes')
    for p in ((-6, 1, 24), (6, 1, 25), (18, 1, 35), (-22, 1, 24), (-14, 1, 36), (0, 1, 1)): v.mark(*p, 'bg_sister')
    return v


if __name__ == '__main__':
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
    build().save('wallach_domes')
