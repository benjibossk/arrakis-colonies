"""The capital of Caladan: 224 x 224 blocks, the keep of caladan_keep.nbt untouched on a crag ten blocks high, the town at its
feet, one wall around both.
A plan drawn to the block: twenty huts of a colony and eight houses for its people, straight from our Caladan plans, rows of houses nobody lives in, drawn by
the same hand as those plans, a market, two landing pads, a parade ground, fields, a wall with three gates and nine towers.

Layers: 0 = earth under the town, 1 = the street, 2 = the feet. Nothing is stored above the street where nothing stands, so the land has to be made level
before a tile is laid. North is -z; the keep stands in the north, its stair comes down to the south.

Usage: python -X utf8 tools/gen_caladan_capital.py            checks only, writes nothing
       python -X utf8 tools/gen_caladan_capital.py --out DIR  also writes DIR/structure/caladan_capital/*.nbt and DIR/worldgen/...; --huts FILE: where every hut stands
       ... --views DIR                                        also draws it (needs DUNE_CLIENT_DIR, see render_build.py)
The game takes it from server/kubejs/data/dune (--out server/kubejs/data/dune, then gen_structures.py for the structure, keep_apart.py last)."""
import collections, functools, gzip, itertools, json, math, os, re, sys, zlib
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import nbtrw
import gen_capital_defenses as D
import gen_colony_villages as G
import colony_house_caladan as K
from place_waterworks import turned, turn

N, STREET, FEET = 224, 1, 2
AIR, SUB, SOLID = G.AIR, G.SUB, G.SOLID
LAW = G.PEOPLE['atreides']; BASE, GROUND = LAW['base'], LAW['ground']
STYLE = 'atreides_caladan'
M = 'minecraft:'

# ---------------------------------------------------------------- the plan: x, z, width, depth
KEEP = (47, 8, 71, 70)
LIFT = 10                                                                                                # blocks of bare rock under the keep: it has to stand over the roofs
STEPS = (84, 78, 9, 14)                                                                                  # the stair down from its path to the main street
HUTS = [('fundamentals/townhall5', 37, 105, 27, 31), ('military/barracks3', 16, 74, 27, 27), ('education/school3', 44, 84, 15, 17), ('education/library3', 61, 79, 21, 22),
        ('fundamentals/hospital3', 94, 84, 17, 17), ('craftsmanship/storage/warehouse3', 113, 78, 24, 23), ('craftsmanship/storage/deliveryman3', 138, 90, 13, 11),
        ('fundamentals/tavern3', 112, 105, 16, 15), ('fundamentals/cook3', 112, 120, 18, 17), ('fundamentals/builder3', 69, 143, 15, 15), ('craftsmanship/metallurgy/blacksmith3', 94, 143, 17, 15),
        ('craftsmanship/luxury/baker3', 111, 143, 13, 14), ('agriculture/horticulture/farmer3', 19, 42, 18, 17), ('craftsmanship/metallurgy/mechanic3', 122, 54, 13, 15),
        ('education/university3', 170, 111, 33, 25), ('military/combatacademy3', 122, 11, 21, 20), ('military/archery3', 122, 32, 22, 20), ('mystic/graveyard3', 16, 168, 23, 25),
        ('craftsmanship/metallurgy/smeltery3', 170, 143, 15, 15), ('agriculture/husbandry/fisherman3', 190, 143, 20, 16)]
HOMES = [('fundamentals/residence5', x, z, 13, 13) for x, z in ((16, 105), (136, 105), (149, 119), (16, 143), (47, 143), (124, 143), (44, 168), (53, 190))]
TOWERS = [('military/guardtower5', x, z, 9, 9) for x, z in ((5, 210), (210, 210), (5, 2), (210, 2))]
GATES = [('military/gatehouse3', 79, 210, 19, 9), ('military/gatehouse3', 5, 94, 9, 19), ('military/gatehouse3', 210, 131, 9, 19)]
WATCH = [(x, z, 9, 9) for x, z in ((3, 52), (210, 52), (36, 2), (140, 2), (3, 150))]                     # the same tower, empty: no guard, no bed
ROWS = [(16, 119, 13, 13), (150, 105, 12, 13), (136, 119, 12, 13)] + [(x, 143, 9, 13) for x in (29, 38, 60, 137)] + [(146, 143, 13, 13), (138, 78, 9, 11), (147, 78, 9, 11)] \
    + [(x, 129, 9, 8) for x in (66, 75, 93, 102)] + [(57, 168, 13, 13), (70, 168, 13, 13), (94, 168, 12, 13)] + [(x, 168, 9, 13) for x in range(106, 151, 9)] \
    + [(44, 190, 9, 13), (71, 190, 12, 13), (94, 190, 12, 13)] + [(x, 190, 9, 13) for x in range(106, 151, 9)]
FRONTS = {(75, 129, 9, 8): 'east', (93, 129, 9, 8): 'west', (70, 168, 13, 13): 'east', (94, 168, 12, 13): 'west', (71, 190, 12, 13): 'east', (94, 190, 12, 13): 'west'}   # the corner houses look at the main street
WALLS = [(3, 11, 5, 41), (3, 61, 5, 33), (3, 113, 5, 37), (3, 159, 5, 51), (216, 11, 5, 41), (216, 61, 5, 70), (216, 150, 5, 60), (14, 212, 65, 5), (98, 212, 112, 5), (14, 0, 22, 5), (45, 0, 95, 5), (149, 0, 61, 5)]
BEFORE = {'south': (80, 219, 17, 5), 'west': (0, 97, 5, 12), 'east': (219, 134, 5, 13)}                   # the trodden ground out of each gate, as wide as the verges of TownGround.java
ROADS = [(84, 78, 9, 146), (0, 101, 162, 4), (12, 138, 212, 5), (30, 101, 6, 42), (131, 101, 4, 42), (12, 11, 4, 199), (163, 108, 5, 102), (12, 159, 200, 5), (157, 10, 5, 95), (39, 183, 129, 5), (12, 206, 198, 4)]
MARKET, FOUNTAIN = (65, 105, 46, 24), (84, 112, 9, 9)
STALLS = [(67 + i * 6 + (3 if i > 2 else 0), z, 4, 3) for z in (108, 123) for i in range(7) if i != 3]                          # none on the line from the south gate to the keep
PADS, SHIELD, PARADE = [(162, 10, 48, 48), (162, 60, 48, 48)], (145, 56, 10, 10), (170, 168, 40, 36)
FIELDS = [(16, 12 + 7 * k, 23, 5) for k in range(4)]
TALL = 9                                                                                                 # courses of the wall under its walk


def noise(*a): return zlib.crc32(repr(a).encode()) % 1000 / 1000
def meets(a, b): return a[0] < b[0] + b[2] and b[0] < a[0] + a[2] and a[1] < b[1] + b[3] and b[1] < a[1] + a[3]
def cells(r): return ((x, z) for x in range(r[0], r[0] + r[2]) for z in range(r[1], r[1] + r[3]))


# ---------------------------------------------------------------- the buildings
def plan(path):
    """One of our plans with its ground filled in, entrance on the north side. -> blocks, tiles, size, column of the door (None for a gate)"""
    b, te, size = G.blueprint(STYLE, path)
    return b, te, size, None if 'gatehouse' in path else G.door(b, size)


def empty(b, te):
    """No hut, no bed, no rack: a house that no colony can claim."""
    for at, st in list(b.items()):
        if re.search(r'minecolonies:|_bed\[', st): b[at] = AIR; te.pop(at, None)
    return b, te


@functools.lru_cache(None)
def house(w, d, k):
    """A house of the rows: the hall of our Caladan huts at the size of the lot. k picks its roof and its floors."""
    hand = K.Caladan(); p = K.CPlan('citizen', f'row/{w}x{d}/{k}', 'blockhutcitizen', w, d, (w - 3, 2, d - 4))
    p.fill(0, 1, 0, w - 1, 1, 0, hand.PAVE)
    hand.hall(p, (0, 1, w - 1, d - 1), (4, 3, 2)[k % 3] if d < 9 or w < 9 else (4, 3, 5, 2, 3)[k % 5], 'home', True, ['craft', 'barrel'] if d < 13 else ['craft', 'barrel #dine', 'barrel', 'pot'])
    if k % 3: p.hall = None                                                                              # one front in three keeps its two trees
    p.finish(); hand.close(p); b, te = empty(p.b, p.te)
    return b, te, (w, p.sy, d), (w - 1) // 2


COATS = ('acacia_plank', 'mud_brick', 'deepslate_tile', 'stone_brick')                                    # the red boards of the colony, then three quieter walls
def coat(b, c):
    """The same house in other walls and another roof."""
    if not c: return b
    def one(st): return st.replace('acacia_planks', COATS[c] + 's').replace('acacia_stairs', COATS[c] + '_stairs').replace('acacia_slab', COATS[c] + '_slab')
    return {at: one(st) for at, st in b.items()}


def looks(rows):
    """A shape and a coat for every house of the rows: never those of a house beside it, and no red one on the main street, where the keep has to catch the eye. -> {lot: (k, coat)}"""
    out = {}
    for r in rows:
        near = [out[q] for q in out if meets((r[0] - 6, r[1] - 6, r[2] + 12, r[3] + 12), q)]
        order = sorted(((k, c) for k in range(5) for c in range(4)), key=lambda o: noise(r, o))
        small = min(r[2:]) < 9
        def same(o): return sum((o[0] % 3 == q[0] % 3 if small else o[0] == q[0]) * 2 + (o[1] == q[1]) * 2 for q in near)
        out[r] = min((o for o in order if not (small and o[0] % 3 == 2) and (o[1] or r not in FRONTS)), key=same)
    return out


def spun(b, te, size, door, n):
    """The plan after n quarter turns, its north-west corner back at 0, 0. -> blocks, tiles, size, (door x, z), (way out x, z)"""
    sx, sy, sz = size; far = [turn(x, z, n) for x in (0, sx - 1) for z in (0, sz - 1)]; ox, oz = -min(q[0] for q in far), -min(q[1] for q in far)
    def at(x, z): u, v = turn(x, z, n); return u + ox, v + oz
    names = {st: turned(st, n) for st in set(b.values())}
    B = {(*at(x, z), y): names[st] for (x, y, z), st in b.items()}
    T = {(*at(x, z), y): t for (x, y, z), t in te.items()}
    return {(x, y, z): st for (x, z, y), st in B.items()}, {(x, y, z): t for (x, z, y), t in T.items()}, (sz, sy, sx) if n % 2 else size, door is not None and at(door, 0), turn(0, -1, n)


# ---------------------------------------------------------------- small things, drawn looking north, feet on layer 2
def fence(**on): return M + 'spruce_fence[' + ','.join(f"{k}={'true' if on.get(k) else 'false'}" for k in ('east', 'north', 'south')) + f",waterlogged=false,west={'true' if on.get('west') else 'false'}]"
def trap(way, kind='spruce'): return f'{M}{kind}_trapdoor[facing={way},half=bottom,open=true,powered=false,waterlogged=false]'
def slab(kind, half='bottom'): return f'{M}{kind}_slab[type={half},waterlogged=false]'
def stair(way, kind='spruce'): return f'{M}{kind}_stairs[facing={way},half=bottom,shape=straight,waterlogged=false]'
LIGHT = M + 'lantern[hanging=false,waterlogged=false]'; BARREL = M + 'barrel[facing=up,open=false]'


def well(k):
    b = {(x, y, z): M + ('mossy_cobblestone' if (x + z) % 4 else 'stone_bricks') for x in range(3) for z in range(3) for y in (1, 2)}
    b.update({(1, 1, 1): M + 'water[level=0]', (1, 2, 1): M + 'water[level=0]'})
    for x in (0, 2): b.update({(x, y, 1): fence() for y in (3, 4)}); b.update({(x, 5, z): stair('east' if x == 0 else 'west', 'dark_oak') for z in range(3)})
    b.update({(1, 5, z): M + 'dark_oak_planks' for z in range(3)}); b.update({(1, 6, z): slab('dark_oak') for z in range(3)}); b[1, 4, 1] = M + 'chain[axis=y,waterlogged=false]'
    return b

def garden(k):
    b = {}
    for x in range(7):
        for z in range(5):
            if x in (0, 6) or z in (0, 4): b[x, 1, z] = M + 'coarse_dirt'; continue
            if (x, z) == (3, 2): b[x, 1, z] = M + 'water[level=0]'; continue
            b[x, 1, z] = M + 'farmland[moisture=7]'; b[x, 2, z] = M + ('carrots[age=7]', 'potatoes[age=7]', 'beetroots[age=3]', 'wheat[age=6]')[(k + z) % 4]
    for x in range(7): b[x, 2, 4] = fence(east=x < 6, west=x > 0)
    b[0, 2, 0], b[6, 2, 0] = BARREL, M + 'composter[level=5]'
    return b

def linen(k):
    b = {(x, y, 0): fence(east=y == 5 and x == 0, west=y == 5 and x == 6) for x in (0, 6) for y in (2, 3, 4, 5)}
    for x in range(1, 6): b[x, 5, 0] = fence(east=True, west=True)
    for i, x in enumerate((1, 2, 4, 5)): b[x, 4, 0] = M + ('white_wool', 'light_gray_wool', 'green_wool', 'white_wool', 'brown_wool')[(i + k) % 5]
    b[3, 2, 0] = BARREL
    return b

def cart(k):
    b = {(x, 2, z): slab('spruce', 'top') for x in (1, 2) for z in (1, 2, 3)}; b.update({(x, 2, 0): fence(south=True) for x in (1,)}); b[2, 2, 0] = fence(south=True)
    for z in (1, 3): b[0, 2, z] = trap('west', 'dark_oak'); b[3, 2, z] = trap('east', 'dark_oak')
    load = ((M + 'hay_block[axis=x]',) * 4, (BARREL, M + 'spruce_planks', BARREL, M + 'barrel[facing=north,open=false]'), (M + 'pumpkin', M + 'melon', M + 'pumpkin', BARREL))[k % 3]
    for (x, z), st in zip(((1, 2), (2, 2), (1, 3), (2, 3)), load): b[x, 3, z] = st
    return b

def bench(k): return {(0, 2, 0): trap('west'), (1, 2, 0): stair('south'), (2, 2, 0): stair('south'), (3, 2, 0): trap('east')}
def planter(k):
    b = {(x, 2, 0): M + 'moss_block' for x in (0, 1)}; b.update({(x, 3, 0): M + ('azalea', 'flowering_azalea', 'fern', 'oxeye_daisy', 'poppy')[(k + x) % 5] for x in (0, 1)})
    return b
def crates(k): return {(0, 2, 0): BARREL, (1, 2, 0): M + ('spruce_planks', 'composter[level=3]', 'hay_block[axis=y]')[k % 3], (0, 3, 0): (slab('spruce'), M + 'barrel[facing=north,open=false]', None)[k % 3], (1, 2, 1): (BARREL, None, M + 'pumpkin')[k % 3]}
def logs(k): return {**{(x, 2, 0): M + 'spruce_log[axis=z]' for x in range(3)}, **{(x, 3, 0): M + 'spruce_log[axis=z]' for x in range(2 if k % 2 else 1)}}
def hay(k): return {**{(x, 2, z): M + 'hay_block[axis=y]' for x in range(2) for z in range(2)}, (0, 3, 0): M + 'hay_block[axis=x]', (1, 3, 1): M + 'hay_block[axis=x]' if k % 2 else None}
def hives(k): return {(x, y, 0): (fence() if y == 2 else M + 'beehive[facing=north,honey_level=0]') for x in (0, 2) for y in (2, 3)}
def patch(k): return {(x, 2, z): M + ('poppy', 'cornflower', 'oxeye_daisy', 'dandelion', 'allium')[(k + (x + z) // 2) % 5] if noise(x, z, k) < .8 else None for x in range(4) for z in range(3)}
def bush(k): return {(0, 2, 0): M + ('oak', 'spruce', 'azalea')[k % 3] + '_leaves[distance=7,persistent=true,waterlogged=false]'}
def oak(k): return {**{(0, y, 0): M + 'oak_log[axis=y]' for y in range(2, 7 + k % 3)}, (0, 7 + k % 3, 0): M + 'oak_leaves[distance=1,persistent=true,waterlogged=false]'}
def pine(k): return {**{(0, y, 0): M + 'spruce_log[axis=y]' for y in range(2, 9 + k % 3)}, (0, 9 + k % 3, 0): M + 'spruce_leaves[distance=1,persistent=true,waterlogged=false]'}
def oak_crown(top, c):
    return {(i, y, k): M + 'oak_leaves[distance=2,persistent=true,waterlogged=false]' for y, far in ((top - 3, 2), (top - 2, 2), (top - 1, 1), (top, 1)) for i in range(-far, far + 1) for k in range(-far, far + 1)
            if (i or k) and not (abs(i) == far == abs(k) and (far == 1 and y == top or noise(c, i, y, k) < .6))}
def pine_crown(top, c):
    return {(i, y, k): M + 'spruce_leaves[distance=2,persistent=true,waterlogged=false]' for y in range(4, top + 1) for far in (0 if y == top else 1 if (top - y) % 2 or y > top - 4 else 2,) for i in range(-far, far + 1) for k in range(-far, far + 1)
            if (i or k) and abs(i) + abs(k) <= far}
THINGS = dict(well=well, garden=garden, linen=linen, cart=cart, bench=bench, planter=planter, crates=crates, logs=logs, hay=hay, hives=hives, patch=patch, bush=bush, oak=oak, pine=pine)
SIZES = dict(well=(3, 7, 3), garden=(7, 3, 5), linen=(7, 6, 1), cart=(4, 4, 4), bench=(4, 3, 1), planter=(2, 4, 1), crates=(2, 4, 2), logs=(3, 4, 1), hay=(2, 4, 2), hives=(3, 4, 1), patch=(4, 3, 3), bush=(1, 3, 1), oak=(1, 12, 1), pine=(1, 12, 1))
CROWNS = dict(oak=oak_crown, pine=pine_crown)


# The wells of the turrets: five by five inside, twelve high, the roof flush with what is round it. Only the hole is ours: the turret is a multiblock of its own.
PIT_IN_TOWERS, PIT_IN_GROUND, PIT_HIGH = [(3, 52), (210, 52), (36, 2), (3, 150)], (177, 187), 12
LID = M + 'iron_trapdoor[facing=north,half=top,open=false,powered=false,waterlogged=false]'               # no hand opens it: nobody falls in


# The way out of the lord of the castle: behind the books, down the wall of the keep, under the rampart, out of a rock.
SHAFT, WAY_OUT, LOW = (105, 31), -2, -3                                                                   # the ladder; the row of the rock, outside the wall; the feet in the tunnel
SHELF, MARK, SILL = M + 'chiseled_bookshelf[facing=south,slot_0_occupied=true,slot_1_occupied=true,slot_2_occupied=true,slot_3_occupied=true,slot_4_occupied=true,slot_5_occupied=true]', M + 'lodestone', M + 'polished_blackstone'


class City:
    def __init__(s):
        s.b, s.te, s.boxes, s.doors, s.huts, s.faults, s.rock, s.deep, s.pits = {}, {}, [], [], [], [], set(), set(), {}
        s.surface = {}                                                                                   # (x, z) -> what the ground is for
        for x, z in cells((0, 0, N, N)): s.b[x, 0, z], s.b[x, 1, z] = BASE, GROUND

    def claim(s, kind, r): s.boxes.append((kind, tuple(r)))

    def put(s, x, y, z, st, te=None):
        if not (0 <= x < N and 0 <= z < N and y >= 0 or (x, y, z) in s.deep): s.faults.append(('outside the town', x, y, z, st)); return
        s.b[x, y, z] = st; s.te.pop((x, y, z), None)
        if te: s.te[x, y, z] = te

    def stand(s, kind, r, made, want=None):
        """Turns a plan so that its door is as near as it can be to a street, sets it down, and keeps where its door is."""
        b, te, size, door = made; best = None
        for n in range(4) if want is None else [want]:
            B, T, sz, dr, out = spun(b, te, size, door, n)
            if (sz[0], sz[2]) != r[2:]: continue
            if not dr: best = (0, n, B, T, None, None); break
            a = r[0] + dr[0] + out[0], r[1] + dr[1] + out[1]; way = s.way(a)
            if way is None: continue
            score = len(way) - (1.5 if s.surface.get(way[-1]) in ('market', 'main') else 0)
            if best is None or score < best[0]: best = (score, n, B, T, a, way)
        if best is None: s.faults.append(('no side of it opens on a street', kind, r)); return
        _, n, B, T, a, way = best
        for (x, y, z), st in B.items():
            if st == SUB: st = None if y >= FEET else GROUND if y == STREET else BASE                   # nothing above the street: the land is level there already
            elif st == SOLID: st = BASE if y == 0 else GROUND
            if st: s.put(x + r[0], y, z + r[1], st, T.get((x, y, z)))
        if a: s.doors.append((kind, a, r)); s.path(way, a, r)
        for (x, y, z), st in B.items():
            if re.match('minecolonies:blockhut', st): s.huts.append({'hut': kind, 'block': st.split('[')[0], 'pos': [x + r[0], y, z + r[1]], 'turns': n, 'box': list(r)})

    def taken(s, x, z): return (x, z) in s.full
    def way(s, a, most=40):
        """Shortest walk over free ground from the door to a street."""
        if s.taken(*a) or not (0 <= a[0] < N and 0 <= a[1] < N): return None
        seen, line = {a: None}, collections.deque([a])
        while line:
            c = line.popleft()
            if c in s.surface and s.surface[c] in ('road', 'main', 'market', 'paved'):
                out = []
                while c: out.append(c); c = seen[c]
                return out[::-1]
            for i, k in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                q = c[0] + i, c[1] + k
                if q not in seen and 0 <= q[0] < N and 0 <= q[1] < N and not s.taken(*q) and abs(q[0] - a[0]) + abs(q[1] - a[1]) < most: seen[q] = c; line.append(q)
        return None

    def path(s, way, a, r):
        for x, z in way:
            for i, k in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
                q = x + i, z + k
                if q in s.full or q in s.surface or not (0 <= q[0] < N and 0 <= q[1] < N): continue
                if (i or k) and noise(q, 'edge') < .3: continue
                s.surface[q] = 'path'; s.b[q[0], STREET, q[1]] = M + ('cobblestone' if noise(q) < .5 else 'andesite' if noise(q) < .75 else 'gravel')

    # ------------------------------------------------------------ ground
    def ground(s):
        s.full = {c for k, r in s.boxes if k not in ('fountain', 'stall', 'pad', 'parade', 'shield') for c in cells(r)} | s.rock
        for i, r in enumerate(ROADS):
            for x, z in cells(r):
                if (x, z) in s.surface and i: continue
                s.surface[x, z] = 'road' if i else 'main'
                q, edge = noise(x, z, 1), (x in (r[0], r[0] + r[2] - 1)) if r[3] > r[2] else (z in (r[1], r[1] + r[3] - 1))
                st = LAW['way'][0 if q < .6 else 1 if q < .85 else 2]
                if not i: st = M + ('polished_andesite' if x in (84, 92) else 'stone_bricks' if abs(x - 88) == 2 or q < .35 else 'andesite' if q < .7 else 'cobblestone')
                elif edge and noise(x, z) < .25: st = M + 'mossy_cobblestone'
                s.b[x, STREET, z] = st
        for x, z in cells(MARKET):
            e = min(x - MARKET[0], MARKET[0] + MARKET[2] - 1 - x, z - MARKET[1], MARKET[1] + MARKET[3] - 1 - z); s.surface[x, z] = 'market'
            s.b[x, STREET, z] = M + ('polished_andesite' if e == 0 or (x - 88) % 6 == 0 or (z - 116) % 6 == 0 else 'stone_bricks' if noise(x, z) < .6 else 'andesite' if noise(x, z) < .9 else 'mossy_stone_bricks')

        for g, r in BEFORE.items():
            for x, z in cells(r):
                if (x, z) in s.full or (x, z) in s.surface: continue
                q = noise(x, z, 'verge'); s.surface[x, z] = 'paved'; s.b[x, STREET, z] = M + ('gravel' if q < .45 else 'cobblestone' if q < .6 else 'dirt_path' if q < .85 else 'andesite')

    def post(s, x, z):
        s.put(x, STREET, z, M + 'polished_andesite'); s.put(x, 2, z, M + 'mossy_cobblestone_wall[east=none,north=none,south=none,up=true,waterlogged=false,west=none]')
        for y in (3, 4): s.put(x, y, z, M + 'spruce_fence[east=false,north=false,south=false,waterlogged=false,west=false]')
        s.put(x, 5, z, M + 'lantern[hanging=false,waterlogged=false]')

    def glow(s):
        """Posts on the lawns that the streets and the houses leave in the dark. The light goes as in the game: one less for every block, round what is full."""
        shut = re.compile(r'(stone|bricks|planks|dirt|grass_block|andesite|tuff|granite|cobblestone|deepslate|tiles|terracotta|wool|concrete|_log|_wood|gravel|copper|sand|moss_block|farmland|hay_block|dirt_path)$')
        lit = re.compile('lantern|campfire.*lit=true|glowstone|froglight|industrial_iron_lamp'); w = {**s.b, **s.keep}; wall = {p for p, st in w.items() if shut.search(name(st))}
        light = {}
        def shine(at):
            line = collections.deque([(at, 14)])
            while line:
                p, v = line.popleft()
                if light.get(p, 0) >= v: continue
                light[p] = v
                if v > 1: line.extend((q, v - 1) for i, j, k in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)) for q in [(p[0] + i, p[1] + j, p[2] + k)] if q not in wall and 1 < q[1] < 40)
        for p, st in w.items():
            if lit.search(st) and 1 < p[1] < 40: shine(p)
        doors = {(a[0] + i, a[1] + k) for _, a, _ in s.doors for i in range(-2, 3) for k in range(-2, 3)}
        lots = {c for k, r in s.boxes if k in ('fountain', 'stall', 'pad', 'parade', 'shield') for c in cells(r)}
        open_ = [(x, z) for x, z in cells((8, 5, 208, 207)) if (x, z) not in s.full and (x, z) not in lots and (x, 2, z) not in wall]
        free = [c for c in open_ if c not in s.surface and c not in doors and s.b.get((c[0], STREET, c[1])) == GROUND and not any(re.search('.', name(s.b.get((c[0], y, c[1]), ''))) and not re.search('grass|fern|dandelion|poppy|cornflower|daisy|bluet', s.b[c[0], y, c[1]]) for y in range(2, 7))]
        s.nglow = 0
        while True:
            dark = {c for c in open_ if light.get((c[0], 2, c[1]), 0) < 2}; best = None
            if free and dark:
                got = lambda c: sum((c[0] + i, c[1] + k) in dark for i in range(-9, 10) for k in range(-9 + abs(i), 10 - abs(i)))
                best = max(free, key=lambda c: (got(c), c))
            if best is None or got(best) < 12: break
            s.post(*best); s.nglow += 1; free = [c for c in free if abs(c[0] - best[0]) + abs(c[1] - best[1]) > 6]
            shine((best[0], 5, best[1]))
        s.dark = dark

    def lamps(s):
        """Posts along the kerbs, never in front of a door nor where two streets meet."""
        ways = collections.Counter(c for r in ROADS for c in cells(r)); near = {(a[0] + i, a[1] + k) for _, a, _ in s.doors for i in range(-2, 3) for k in range(-2, 3)}; n = 0
        for j, (x, z, w, d) in enumerate(ROADS):
            long = max(w, d)
            for i in range(6, long - 4, 12):
                side = (i // 12) % 2
                for sd in ((0, 1) if not j else (side,)):
                    c = (x + (w - 1 if sd else 0), z + i) if d > w else (x + i, z + (d - 1 if sd else 0))
                    if c in near or c in s.full or ways[c] > 1 or s.surface.get(c) not in ('road', 'main') or (c[0], FEET, c[1]) in s.b: continue
                    s.post(*c); n += 1
        for x, z, w, d in BEFORE.values():                                                               # and one at each side of a gate, outside
            for c in ((x, z + d - 1), (x + w - 1, z + d - 1)) if w > d else ((x if x < N / 2 else x + w - 1, z), (x if x < N / 2 else x + w - 1, z + d - 1)): s.post(*c); n += 1
        return n

    # ------------------------------------------------------------ what we draw ourselves
    def crag(s):
        """Raises the keep: rock under every block of it, rough at the foot, and a stair down to the main street."""
        under = {(x, z) for x, y, z in s.keep if y == STREET + LIFT}; s.skirt = set()
        def rock(x, y, z):
            q = noise(x // 2, y // 2, z // 2, 'crag'); return M + ('stone' if q < .45 else 'andesite' if q < .7 else 'tuff' if q < .85 else 'mossy_cobblestone')
        for x, z in under:
            for y in range(STREET, STREET + LIFT): s.put(x, y, z, rock(x, y, z))
        ring = under
        for far in (1, 2, 3):
            ring = {(x + i, z + k) for x, z in ring for i, k in K.DIR.values()} - under - s.skirt
            for x, z in ring:
                if (x, z) in s.full or (x, z) in s.surface or not (KEEP[0] - 3 <= x and KEEP[1] - 3 <= z) or STEPS[0] - 2 < x < STEPS[0] + STEPS[2] + 1 and z > 76: continue
                top = int(LIFT - far * 2.6 - noise(x // 3, z // 3, 'skirt') * 5 + noise(x, z, 'skirt') * 2)
                if top < 1: continue
                s.skirt.add((x, z))
                for y in range(STREET, STREET + top + 1): s.put(x, y, z, rock(x, y, z))
                if noise(x, z, 'moss') < .5: s.put(x, STREET + top, z, M + 'moss_block'); s.put(x, STREET + top + 1, z, M + ('fern' if noise(x, z, 'f') < .4 else 'moss_carpet'))
        x0, z0, w, d = STEPS; drop = (0, 0, 1, 2, 3, 4, 5, 5, 6, 7, 8, 9, 10, 10)                       # level with the path of the keep, five steps, a landing, five steps
        for i in range(d):
            h = STREET + LIFT - drop[i]; step = i and drop[i] > drop[i - 1]
            for x in range(x0 - 1, x0 + w + 1):
                edge = x in (x0 - 1, x0 + w)
                for y in range(STREET, h + 1): s.put(x, y, z0 + i, M + ('stone_bricks' if noise(x, y, z0 + i) < .7 else 'mossy_stone_bricks' if noise(x, y, i) < .5 else 'andesite'))
                if edge: s.put(x, h + 1, z0 + i, M + 'stone_bricks'); s.put(x, h + 2, z0 + i, M + ('lantern[hanging=false,waterlogged=false]' if i in (1, 7, 13) else 'stone_brick_slab[type=bottom,waterlogged=false]'))
                elif step: s.put(x, h, z0 + i, M + 'stone_brick_stairs[facing=north,half=bottom,shape=straight,waterlogged=false]')
                s.surface[x, z0 + i] = 'main'
        s.full |= s.skirt | {(x, z) for x, z in cells((x0 - 1, z0, w + 2, d))}

    # ------------------------------------------------------------ life on the lawns
    def live(s):
        """Kitchen gardens, trees, carts, wells, linen, benches: whatever keeps a lawn from being bare. Never on a way, never at a door."""
        green = {c for c in cells((0, 0, N, N)) if c not in s.full and c not in s.surface and s.b.get((c[0], STREET, c[1])) == GROUND and (c[0], FEET, c[1]) not in s.b}
        lots = {c for k, r in s.boxes if k in ('fountain', 'stall', 'pad', 'parade', 'shield') for c in cells(r)}; green -= lots
        within = {c for c in green if 8 <= c[0] < 216 and 6 <= c[1] < 212}
        doors = {(a[0] + i, a[1] + k) for _, a, _ in s.doors for i in range(-1, 2) for k in range(-1, 2)}; used = set(); s.things = collections.Counter(); s.placed = []
        house = {c for k, r in s.boxes if k == 'row' or 'residence' in k for c in cells(r)}; wallish = {c for k, r in s.boxes if k not in ('field',) for c in cells(r)} & s.full
        main = {c for c, k in s.surface.items() if k in ('main', 'market')}; ways = set(s.surface)
        wide = {}
        def by(c, what, far):
            if (id(what), far) not in wide: wide[id(what), far] = {(x + i, z + k) for x, z in what for i in range(-far, far + 1) for k in range(-far, far + 1)}
            return c in wide[id(what), far]
        for kind, many, apart, zone, ring in (('well', 5, 34, lambda c: by(c, house, 7), 1), ('garden', 22, 9, lambda c: True, 1), ('linen', 12, 12, lambda c: by(c, house, 3), 1), ('cart', 11, 15, lambda c: by(c, ways, 3), 1),
                                              ('bench', 30, 8, lambda c: by(c, main, 2) or by(c, ways, 1), 0), ('planter', 26, 5, lambda c: by(c, main, 3), 0), ('crates', 34, 7, lambda c: by(c, wallish, 1), 0), ('logs', 16, 11, lambda c: by(c, wallish, 1), 0),
                                              ('hay', 9, 14, lambda c: True, 1), ('hives', 5, 20, lambda c: True, 1), ('patch', 24, 8, lambda c: True, 0), ('oak', 54, 6, lambda c: not by(c, s.full, 3), 0), ('pine', 34, 5, lambda c: not by(c, s.full, 2), 0), ('bush', 70, 4, lambda c: True, 0)):
            at = []
            for c in sorted(within, key=lambda c: noise(c, kind)):
                if s.things[kind] >= many: break
                if any(abs(c[0] - q[0]) + abs(c[1] - q[1]) < apart for q in at) or c in used or not zone(c): continue
                for turns in sorted(range(4), key=lambda n: noise(c, n)):
                    B, _, size, _, _ = spun({q: st for q, st in THINGS[kind](s.things[kind]).items() if st}, {}, SIZES[kind], None, turns); lot = {(c[0] + x, c[1] + z) for x, z in cells((0, 0, size[0], size[2]))}
                    edge = {(x + i, z + k) for x, z in lot for i in range(-ring, ring + 1) for k in range(-ring, ring + 1)}
                    if not lot <= within or edge & used or lot & doors or kind == 'bench' and not s.faces(c, size, turns, ways): continue
                    for (x, y, z), st in B.items():
                        s.put(x + c[0], y, z + c[1], st)
                    used |= lot; at.append(c); s.things[kind] += 1; s.placed.append((kind, c[0], c[1], size[0], size[2]))
                    if kind in CROWNS:
                        for (i, y, k), st in CROWNS[kind](max(h[1] for h in B), c).items():
                            q = c[0] + i, y, c[1] + k
                            if q not in s.b and (q[0], q[2]) not in s.full and (q[0], q[2]) not in lots: s.put(*q, st)
                    break
        for x, z in green - used:
            q = noise(x, z, 'wild') + (noise(x // 6, z // 6, 'meadow') - .5) * .5
            if q < .2 and (x, FEET, z) not in s.b: s.put(x, FEET, z, M + ('short_grass' if noise(x, z, 2) < .62 else 'fern' if noise(x, z, 2) < .8 else ('dandelion', 'poppy', 'cornflower', 'oxeye_daisy', 'azure_bluet')[int(noise(x // 5, z // 5, 3) * 5)]))

    def faces(s, c, size, turns, ways):
        """A bench looks at the street: its open side is the north of the drawing."""
        i, k = turn(0, -1, turns); return any((x + i * f, z + k * f) in ways for x, z in cells((c[0], c[1], size[0], size[2])) for f in (1, 2))

    def wall(s, r, end=None):
        """Five thick: an outer face of piers and sunk panels under a corbelled parapet, a walk, and a low inner parapet. A ladder in every length."""
        x0, z0, w, d = r; along = d > w; L = max(w, d); out = (x0 > N / 2) if along else (z0 > N / 2)
        def at(u, v): v = 4 - v if out else v; return (x0 + v, z0 + u) if along else (x0 + u, z0 + v)    # v 0 = outside, 4 = the town
        face = ('east' if out else 'west') if along else ('south' if out else 'north'); inner = {'east': 'west', 'west': 'east', 'south': 'north', 'north': 'south'}
        def stone(x, y, z):
            q = noise(x, y, z)
            if y < 4 + noise(x // 3, z // 3) * 3: return M + ('mossy_stone_bricks' if q < .5 else 'mossy_cobblestone' if q < .68 else 'stone_bricks')
            return M + ('cracked_stone_bricks' if q < .09 else 'andesite' if q < .17 else 'tuff_bricks' if noise(x // 2, z // 2, y // 5) < .15 else 'stone_bricks')
        top = FEET + TALL - 1; pier = lambda u: u % 6 == 0 or u == L - 1; step = lambda f, h: f'{M}stone_brick_stairs[facing={f},half={h},shape=straight,waterlogged=false]'
        climb = next(u for u in range(L // 2, L) if u % 6 == 3)
        for u in range(L):
            for v in range(5):
                x, z = at(u, v); s.put(x, 0, z, M + 'stone'); s.put(x, 1, z, M + 'mossy_cobblestone')
                for y in range(FEET, top + 1):
                    if v in (0, 4) and not pier(u):
                        if y == FEET: s.put(x, y, z, step(inner[face] if v == 0 else face, 'bottom')); continue
                        if y == top - 1: s.put(x, y, z, step(inner[face] if v == 0 else face, 'top')); continue
                        if y < top - 1: continue
                    s.put(x, y, z, M + 'polished_deepslate' if y == top and v in (0, 4) else M + 'stone_bricks' if y == top else stone(x, y, z))
            x, z = at(u, 0); s.put(x, top + 1, z, stone(x, 20, z))
            if u % 4 < 2 or u == L - 1: s.put(x, top + 2, z, stone(x, 21, z)); s.put(x, top + 3, z, f'{M}deepslate_tile_slab[type=bottom,waterlogged=false]')
            x, z = at(u, 4)
            if u != climb: s.put(x, top + 1, z, M + 'stone_brick_wall[' + (f"east=none,north={'low' if u else 'none'},south={'low' if u < L - 1 else 'none'},up=true,waterlogged=false,west=none" if along
                                                                 else f"east={'low' if u < L - 1 else 'none'},north=none,south=none,up=true,waterlogged=false,west={'low' if u else 'none'}") + ']')
            if u % 18 == 9: x, z = at(u, 2); s.put(x, top + 1, z, M + 'chiseled_stone_bricks'); s.put(x, top + 2, z, M + 'lantern[hanging=false,waterlogged=false]')
            if u % 12 == 6:                                                    # the hawk on every second pier, outside and inside
                for v, f in ((0, face), (4, inner[face])):
                    x, z = at(u, v); i, k = K.DIR[f]
                    if 0 <= x + i < N and 0 <= z + k < N and (x + i, 7, z + k) not in s.b and (x + i, z + k) not in s.full:
                        s.put(x + i, 8, z + k, f'{M}white_wall_banner[facing={f}]', {'id': [8, 'minecraft:banner'], 'patterns': [9, (10, [{'color': [8, 'white'], 'pattern': [8, 'dune:maison_atreides_toile']}])]})
        x, z = at(climb, 4)
        for y in range(FEET, top + 1): s.put(x, y, z, f'{M}ladder[facing={inner[face]},waterlogged=false]')

    def fountain(s):
        x0, z0, w, d = FOUNTAIN; cx, cz = x0 + 4, z0 + 4
        for x, z in cells(FOUNTAIN):
            q = (x - cx) ** 2 + (z - cz) ** 2
            if q > 20: continue
            if q > 11: s.put(x, 2, z, M + 'polished_andesite'); continue
            s.put(x, 1, z, M + 'dark_prismarine'); s.put(x, 2, z, M + 'water[level=0]')
        for y in range(2, 7): s.put(cx, y, cz, M + ('chiseled_stone_bricks' if y in (2, 6) else 'stone_bricks'))
        for i, k in K.DIR.values(): s.put(cx + i, 2, cz + k, M + 'polished_andesite'); s.put(cx + i, 5, cz + k, f"{M}stone_brick_slab[type=top,waterlogged=true]")
        s.put(cx, 7, cz, M + 'lantern[hanging=false,waterlogged=false]')

    def stall(s, r, k):
        x0, z0, w, d = r; cloth = M + ('green_wool', 'red_wool', 'yellow_wool', 'black_wool')[k % 4]; front = z0 + (d - 1 if z0 < 116 else 0); back = z0 if z0 < 116 else z0 + d - 1
        fence = M + 'spruce_fence[east=false,north=false,south=false,waterlogged=false,west=false]'
        for x in (x0, x0 + w - 1):
            for z in (z0, z0 + d - 1): [s.put(x, y, z, fence) for y in (2, 3, 4)]
        goods = (M + 'barrel[facing=up,open=false]', M + 'composter[level=7]', M + 'hay_block[axis=y]', M + 'pumpkin', M + 'melon', M + 'barrel[facing=up,open=false]')
        for i, x in enumerate((x0 + 1, x0 + 2)): s.put(x, 2, front, goods[(k * 2 + i) % 6]); s.put(x, 2, back, goods[(k + i * 3 + 1) % 6])
        for x, z in cells(r): s.put(x, 5, z, cloth if (x - x0) % 2 else M + 'white_wool')
        s.put(x0 + 1, 4, z0 + 1, M + 'lantern[hanging=true,waterlogged=false]')

    def pad(s, r, k):
        """A landing circle with lights flush in the ground, an open hangar along its north side, crates, two masts; a scout ornithopter stands on the first one."""
        x0, z0, w, d = r; cx, cz = x0 + w / 2 - .5, z0 + 30
        for x, z in cells(r):
            q = ((x - cx) ** 2 + (z - cz) ** 2) ** .5; e = min(x - x0, x0 + w - 1 - x, z - z0, z0 + d - 1 - z); line = abs(x - cx) < 1 or abs(z - cz) < 1
            st = 'polished_deepslate' if e == 0 else 'ochre_froglight[axis=y]' if 15.5 <= q < 16.5 and (line or abs(abs(x - cx) - abs(z - cz)) < 1) else 'yellow_concrete' if 15.5 <= q < 16.5 \
                else 'polished_andesite' if q < 15.5 and line or 7.5 <= q < 8.5 or z < z0 + 14 and (x - x0) % 6 == 5 else 'stone' if noise(x // 2, z // 2, k) < .5 else 'andesite'
            s.put(x, 1, z, M + st); s.surface[x, z] = 'paved'
        for i in (0, w - 1):
            for j in (0, d - 1): s.put(x0 + i, 2, z0 + j, M + 'polished_deepslate'); s.put(x0 + i, 3, z0 + j, M + 'lantern[hanging=false,waterlogged=false]')
        s.hangar(x0 + 5, z0 + 1, 38, k)
        for i, f in ((3, 'east'), (w - 4, 'west')):                                                       # masts with a wind sleeve, clear of the circle
            x, z = x0 + i, z0 + d - 4; s.put(x, 2, z, M + 'chiseled_stone_bricks')
            for y in range(3, 13): s.put(x, y, z, M + 'stripped_spruce_log[axis=y]')
            s.put(x, 13, z, M + 'lantern[hanging=false,waterlogged=false]'); j = K.DIR[f][0]
            for n in range(1, 5): s.put(x + j * n, 12, z, M + ('orange' if n % 2 else 'white') + '_wool')
        for i, (u, v) in enumerate(((3, 17), (6, 16), (w - 7, 17), (w - 4, 21), (3, 22))):
            for (x, y, z), st in crates(i + k).items():
                if st: s.put(x0 + u + x, y, z0 + v + z, *(st if isinstance(st, tuple) else (st,)))
        if k == 0:
            for (x, y, z), st in craft('block_thopter_scout').items(): s.put(x0 + 8 + x, y + FEET, z0 + 19 + z, st)

    def hangar(s, x0, z0, w, k, d=12):
        """Three bays open to the south under one long copper vault."""
        rise = [7, 9, 10, 10, 11, 11, 11, 11, 10, 10, 9, 7]; bay = lambda u: u in (0, w - 1) or u % 12 == 0 and u < w - 4
        def stone(x, y, z): return M + ('cracked_stone_bricks' if (q := noise(x, y, z)) < .09 else 'andesite' if q < .17 else 'tuff_bricks' if q < .3 else 'stone_bricks')
        for u in range(w):
            for v in range(d):
                x, z = x0 + u, z0 + v; top = rise[v]; low = min(rise[max(v - 1, 0)], rise[min(v + 1, d - 1)], top)
                for y in range(min(low + 1, top), top + 1): s.put(x, y, z, M + ('waxed_oxidized_cut_copper' if noise(x // 3, z // 2, 7) < .35 else 'waxed_weathered_cut_copper'))
                if v == 0 or u in (0, w - 1):
                    for y in range(FEET, min(low + 1, top)): s.put(x, y, z, M + 'glass_pane[east=true,north=false,south=false,waterlogged=false,west=true]' if v == 0 and y == 5 and u % 4 == 2 and not bay(u) else stone(x, y, z))
                elif v == d - 1 and bay(u):
                    for y in range(FEET, top): s.put(x, y, z, M + 'stripped_dark_oak_log[axis=y]')
                elif bay(u): s.put(x, min(low, top - 1), z, M + 'stripped_dark_oak_log[axis=z]')
        for u in range(6, w - 2, 12):
            for v in (3, 8): s.put(x0 + u, rise[v] - 1, z0 + v, M + 'chain[axis=y,waterlogged=false]'); s.put(x0 + u, rise[v] - 2, z0 + v, M + 'lantern[hanging=true,waterlogged=false]')
        bench = ('smithing_table', 'crafting_table', 'barrel[facing=up,open=false]', 'iron_block', 'anvil[facing=east]', 'barrel[facing=south,open=false]')
        for u in range(2, w - 2):
            if u % 12 in (0, 1, 11): continue
            q = noise(u, k, 'bench')
            if q < .62: s.put(x0 + u, FEET, z0 + 1, M + bench[int(q * 1000) % 6])
            if q < .3 and int(q * 1000) % 6 in (2, 3, 5): s.put(x0 + u, FEET + 1, z0 + 1, BARREL)
        for i, u in enumerate((3, 15, 27)):
            for (x, y, z), st in crates(i + k + 1).items():
                if st: s.put(x0 + u + x + 5, y, z0 + 4 + z, *(st if isinstance(st, tuple) else (st,)))

    def crown(s, r, floor, roofed):
        """Takes the narrow gable off a guard tower and gives it a head wider than its shaft: two courses of corbels, a parapet with merlons, then a
        broad hipped roof over a guard room (the corners of the wall) or a fire under the sky (the other towers). The ladder comes up inside."""
        for p in [p for p in s.b if p[1] > floor and p[0] in range(r[0], r[0] + r[2]) and p[2] in range(r[1], r[1] + r[3])]: del s.b[p]; s.te.pop(p, None)
        lx, lz = next((x, z) for x, z in cells(r) if 'ladder' in s.b.get((x, floor, z), '')); body = [(x, z) for x, z in cells(r) if name(s.b.get((x, floor - 3, z), M + 'air')) != M + 'air' and 'banner' not in s.b[x, floor - 3, z]]
        cx, cz = ((min(q) + max(q)) // 2 for q in zip(*body)); own = {q for q in cells(r)}
        def lay(i, y, k, st, te=None):
            p = cx + i, y, cz + k
            if p in s.b and (p[0], p[2]) not in own: s.faults.append(('the head of a tower runs into something', r, p, s.b[p])); return
            s.put(*p, st, te)
        def ring(n): return [(i, k) for i in range(-n, n + 1) for k in range(-n, n + 1) if max(abs(i), abs(k)) == n]
        def slope(n, i, k, kind, half):
            f = 'south' if k == -n else 'north' if k == n else 'east' if i == -n else 'west'
            shape = 'straight' if abs(i) != abs(k) else 'outer_left' if (i < 0) == (k < 0) else 'outer_right'
            return f'{M}{kind}_stairs[facing={f},half={half},shape={shape},waterlogged=false]'
        def stone(i, y, k): return M + ('cracked_stone_bricks' if (q := noise(i, y, k, r)) < .09 else 'andesite' if q < .16 else 'tuff_bricks' if q < .26 else 'stone_bricks')
        for i, k in ring(4): lay(i, floor - 1, k, slope(4, i, k, 'stone_brick', 'top')); lay(i, floor, k, stone(i, floor, k))
        for i, k in ring(5):
            lay(i, floor, k, slope(5, i, k, 'stone_brick', 'top')); lay(i, floor + 1, k, M + 'polished_deepslate'); u = abs(i) if abs(k) == 5 else abs(k)
            if u not in (2, 3): lay(i, floor + 2, k, stone(i, floor + 2, k)); lay(i, floor + 3, k, M + 'deepslate_tile_slab[type=bottom,waterlogged=false]')
        y = floor + 1
        if roofed:
            for i, k in ring(3):
                gap = min(abs(i), abs(k)) == 0
                for h in range(5):
                    if not (gap and h < 3): lay(i, y + h, k, M + 'chiseled_stone_bricks' if h == 3 and gap else M + 'iron_bars[' + ('east=true,north=false,south=false,waterlogged=false,west=true' if abs(k) == 3 else 'east=false,north=true,south=true,waterlogged=false,west=false') + ']' if h == 2 and min(abs(i), abs(k)) == 2 and abs(i) != abs(k) else stone(i, y + h, k))
            for n in range(5, 0, -1):
                for i, k in ring(n): lay(i, y + 9 - n, k, slope(n, i, k, 'deepslate_tile', 'bottom'))
                for i, k in ring(n - 1) if n > 1 else [(0, 0)]: lay(i, y + 9 - n, k, M + 'deepslate_tiles')
            lay(0, y + 9, 0, M + 'deepslate_tile_wall[east=none,north=none,south=none,up=true,waterlogged=false,west=none]'); lay(0, y + 10, 0, M + 'lightning_rod[facing=up,powered=false,waterlogged=false]')
            lay(-1, y, -1, BARREL); lay(0, y + 3, 0, M + 'lantern[hanging=true,waterlogged=false]')
            for i in range(-2, 3): lay(i, y + 4, 0, M + 'stripped_dark_oak_log[axis=x]')
        else:
            lay(0, y, 0, M + 'chiseled_stone_bricks'); lay(0, y + 1, 0, M + 'campfire[facing=north,lit=true,signal_fire=false,waterlogged=false]')
            for i, k in ((-4, -4), (4, 4), (-4, 4), (4, -4)): lay(i, y, k, stone(i, y, k)); lay(i, y + 1, k, M + 'lantern[hanging=false,waterlogged=false]')

    def pit(s, nm, cx, cz, roof, side=None):
        """An empty well, its walls one block thick, under a lid. In a tower the ladder goes up outside, in a groove on the side of the town."""
        low = roof - PIT_HIGH + 1; s.pits[nm] = (cx, low, cz)
        def stone(*p): return M + ('cracked_stone_bricks' if (q := noise(*p)) < .09 else 'andesite' if q < .16 else 'tuff_bricks' if q < .26 else 'stone_bricks')
        if side is None: s.deep |= {(cx + i, y, cz + k) for i in range(-3, 4) for k in range(-3, 4) for y in range(low - 1, 1)}
        for i, k in itertools.product(range(-3, 4), repeat=2):
            x, z = cx + i, cz + k; s.put(x, low - 1, z, stone(x, low - 1, z)); wall = max(abs(i), abs(k)) == 3
            for y in range(low, roof + 1):
                if not wall: s.put(x, y, z, AIR if y < roof else LID)
                elif name(s.b.get((x, y, z), AIR)).endswith(('air', 'ladder', 'door', 'slab', 'stairs', 'banner', 'lantern')) or side is None: s.put(x, y, z, M + 'polished_andesite' if y == roof else stone(x, y, z))
            if side and not wall:
                for y in range(2, low - 1):
                    if 'ladder' in s.b.get((x, y, z), ''): s.put(x, y, z, AIR)
                for y in (roof + 1, roof + 2): s.b.pop((x, y, z), None)
        if side:
            i, k = K.DIR[side]; x, z = cx + 4 * i + 2 * abs(k), cz + 4 * k + 2 * abs(i)
            for y in range(2, roof + 1):
                s.put(x, y, z, f'{M}ladder[facing={side},waterlogged=false]')
                if y < low: s.put(x - i, y, z - k, stone(x, y, z))
                if y < 4 and (x + i, y, z + k) in s.b: s.put(x + i, y, z + k, AIR)                       # a narrow way in through the thick foot

    def mound(s, x0, z0, far, high):
        """A low heap of rock that leans on the foot of the north wall, with two stones fallen off it. It goes three blocks into the earth: the land falls away there."""
        out = set()
        for x, z in cells((x0 - far - 3, -7, 2 * far + 7, 7)):
            d = math.hypot((x - x0) / far, (z - z0) / 4.6) + .34 * (noise(x // 2, z // 2, x0, 'edge') - .5); top = STREET + round(high * (1 - d ** 2.2) + 1.5 * (noise(x // 2, z // 2, x0, 'top') - .5)) if d < 1 else 0
            if top > STREET: out |= {(x, y, z) for y in range(-3, top + 1)}
        for x, z, h in ((x0 - far - 2, -3, 2), (x0 - far - 2, -4, 2), (x0 - far - 1, -3, 2), (x0 + far + 2, -4, 2), (x0 + far + 2, -5, 3), (x0 + far + 1, -5, 2)): out |= {(x, y, z) for y in range(-3, h + 1)}
        return out

    def stones(s, rock, x0, put):
        """Stone, andesite and tuff by patches, moss on the flat tops, leaves and ferns on the lowest ones and round the foot."""
        def kind(x, y, z):
            q = noise(x // 3, (y + x // 3) // 2, z // 2, 'patch') * .8 + noise(x, y, z, 'grain') * .2
            return 'stone' if q < .42 else 'andesite' if q < .64 else 'tuff' if q < .78 else 'mossy_cobblestone'
        top = {}
        for x, y, z in rock: top[x, z] = max(y, top.get((x, z), y))
        green = {}
        for (x, z), y in top.items():
            q = noise(x, z, 'green')
            if y < 2 or (x, y + 1, z) in rock: continue
            if noise(x // 3, z // 2, 'moss') < .3: green[x, y, z] = 'moss_block'
            if q < .14 and y <= 4: green[x, y + 1, z] = ('azalea', 'oak')[q < .07] + '_leaves[distance=7,persistent=true,waterlogged=false]'
            elif q < .22 and (x, y, z) in green: green[x, y + 1, z] = 'fern'
            elif q < .4: green[x, y + 1, z] = 'moss_carpet'
        foot = {(x + i, z + k) for x, z in top for i, k in K.DIR.values()} - set(top)
        for x, z in foot:                                                                                 # a bush has its foot one block in the earth: the land is not quite level there
            if z > -1 or z < -7 or x0 + 2 < x < x0 + 6 or noise(x // 2, z // 2, 'bush') > .42: continue
            for y in (STREET, 2) + ((3,) if noise(x, z, 'tall') < .3 else ()): green[x, y, z] = ('spruce', 'oak', 'azalea')[int(noise(x // 2, z // 2, 'leaf') * 3)] + '_leaves[distance=7,persistent=true,waterlogged=false]'
        s.deep |= {p for p in rock | set(green) if p[1] < 0 or p[2] < 0}
        for p in sorted(rock): put(p, M + kind(*p))
        for p, st in green.items(): put(p, M + st)

    def secret(s):
        """The passage is lined with stone wherever it leaves the rock. The two leaves are blocks that server_scripts/dune_secret_door.js takes away for a moment."""
        x0, z0 = SHAFT; top = 19 + STREET + LIFT; head = top - 3                                         # three steps down, then the ladder
        hole = {(x0, y, z0) for y in range(LOW, head + 3)} | {(x0, y, z) for z in range(WAY_OUT, z0 + 1) for y in (LOW, LOW + 1)} | {(101, y, z) for z in (z0, z0 + 1) for y in (top, top + 1)}
        hole |= {(102 + i, y, z0) for i in range(3) for y in range(top - i, top + 2 - max(0, i - 1))} | {(x0, y, WAY_OUT) for y in range(LOW, 4)} | {(x0 + 1, y, WAY_OUT) for y in (2, 3)}
        leaf = {(x0 + 2, y, WAY_OUT) for y in (2, 3)}; mouth = {(x0 + 3, y, WAY_OUT) for y in (2, 3)}; books = {(101, y, z0 + 2) for y in (top, top + 1)}
        def stone(*p): return M + ('mossy_cobblestone' if (q := noise(*p)) < .25 else 'andesite' if q < .5 else 'stone')
        rock = s.mound(x0, WAY_OUT, 10, 5.2); nook = {(x0 + i, y, z) for i in (3, 4, 5) for z in range(-7, WAY_OUT + 1) for y in range(2, 9)}   # a fold of the rock hides the leaf: it opens on the fields, not along the wall
        rock |= {(x0 + i, y, WAY_OUT + k) for i in range(-1, 3) for k in (-1, 0, 1) for y in range(-3, 5)}; rock -= nook
        rock |= leaf | {(x0 + i, 1, z) for i in (3, 4, 5) for z in range(-5, WAY_OUT + 1)}
        world = lambda p: s.keep if p in s.keep else s.b
        skin = {(x + i, y + j, z + k) for x, y, z in hole for i, j, k in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))} - hole - leaf - books
        s.deep |= {p for p in hole | skin | mouth if p[1] < 0 or p[2] < 0}; s.dug = {}
        def put(p, st):
            if p in s.keep: s.keep[p] = s.dug[p] = st
            elif KEEP[0] <= p[0] < KEEP[0] + KEEP[2] and KEEP[1] <= p[2] < KEEP[1] + KEEP[3] and p[1] >= STREET + LIFT: s.faults.append(('the passage comes out of the keep', p))
            else: s.put(*p, st)
        s.stones(rock, x0, put)
        for p in sorted(skin):
            if re.search('air$' if p[1] > top else 'stairs|slab|air$|dirt|grass', name(world(p).get(p, AIR))): put(p, stone(*p) if p[2] < 0 else M + 'stone_bricks')
        for p in hole: put(p, AIR)
        for y in range(LOW, head): put((x0, y, z0), M + 'ladder[facing=north,waterlogged=false]')
        for y in range(LOW, 2): put((x0, y, WAY_OUT), M + 'ladder[facing=south,waterlogged=false]')
        for z in range(z0 - 7, 2, -8): put((x0, LOW + 2, z), M + 'sea_lantern')
        for p in books: put(p, SHELF)
        put((101, top - 1, z0 + 2), MARK)
        for p in sorted(leaf): put(p, M + 'andesite')
        put((x0 + 2, 1, WAY_OUT), MARK); put((x0 + 1, 1, WAY_OUT), SILL)
        for x, far, high in ((70, 6, 3.4), (143, 7, 3.9)): s.stones(s.mound(x, -2, far, high), x, put)          # two more like it: one rock alone gives the way out away
        s.ways = {'books': (101, top, z0 + 2), 'rock': (x0 + 2, 2, WAY_OUT), 'hole': hole}

    def parade(s, r):
        x0, z0, w, d = r
        for x, z in cells(r):
            e = min(x - x0, x0 + w - 1 - x, z - z0, z0 + d - 1 - z); s.surface[x, z] = 'paved'
            s.put(x, 1, z, M + ('stone_bricks' if e == 0 else 'gravel' if e < 3 else 'polished_andesite' if (x - x0) % 8 == 4 and (z - z0) % 8 == 3 else 'packed_mud' if noise(x // 2, z // 2) < .6 else 'coarse_dirt'))
        for i in range(5, w - 4, 10):                                                                    # a row of masts at the far side
            x, z = x0 + i, z0 + d - 3
            for y in range(2, 10): s.put(x, y, z, M + ('stripped_spruce_log[axis=y]' if y > 2 else 'polished_deepslate'))
            s.put(x, 8, z - 1, f'{M}white_wall_banner[facing=north]', {'id': [8, 'minecraft:banner'], 'patterns': [9, (10, [{'color': [8, 'white'], 'pattern': [8, 'dune:maison_atreides_toile']}])]})
        for i in range(8, w - 7, 6): s.put(x0 + i, 2, z0 + 5, M + 'hay_block[axis=y]'); s.put(x0 + i, 3, z0 + 5, M + 'target[power=0]')

    def shield(s, r):
        """Bare footing for the shield projector: the machine itself is laid by lot 3."""
        x0, z0, w, d = r
        for x, z in cells(r):
            e = min(x - x0, x0 + w - 1 - x, z - z0, z0 + d - 1 - z); s.surface[x, z] = 'paved'; s.put(x, 1, z, M + ('polished_deepslate' if e in (0, 3) else 'deepslate_tiles'))
        for i in (0, w - 1):
            for j in (0, d - 1): s.put(x0 + i, 2, z0 + j, M + 'polished_deepslate'); s.put(x0 + i, 3, z0 + j, M + 'lantern[hanging=false,waterlogged=false]')

    def field(s, r, k):
        x0, z0, w, d = r
        for x, z in cells(r):
            s.put(x, 1, z, M + 'water[level=0]' if z == z0 + 2 and (x - x0) % 8 == 3 else M + 'farmland[moisture=7]')
            if s.b[x, 1, z].endswith('7]'): s.put(x, 2, z, M + (f'wheat[age={4 + int(noise(x, z) * 4)}]' if k % 2 == 0 else f'potatoes[age={4 + int(noise(x, z) * 4)}]'))


@functools.lru_cache(None)
def craft(path):
    """A ship of ours as blocks, its lowest block at height 0."""
    with gzip.open(os.path.join(HERE, '..', 'server', 'kubejs', 'data', 'dune', 'structure', path + '.nbt')) as f: n = nbtrw.load(f.read())
    pal = [G.state(e) for e in n['palette'][1][1]]; b = {tuple(q['pos'][1][1]): pal[q['state'][1]] for q in n['blocks'][1][1]}
    b = {p: st for p, st in b.items() if not st.split('[')[0].endswith((':air', 'jigsaw', 'structure_void'))}; low = min(y for _, y, _ in b)
    return {(x, y - low, z): st for (x, y, z), st in b.items()}


def keep():
    with gzip.open(os.path.join(HERE, '..', 'server', 'kubejs', 'data', 'dune', 'structure', 'caladan_keep.nbt')) as f: n = nbtrw.load(f.read())
    pal = [G.state(e) for e in n['palette'][1][1]]
    return {tuple(b['pos'][1][1]): pal[b['state'][1]] for b in n['blocks'][1][1] if 'jigsaw' not in pal[b['state'][1]] and 'structure_void' not in pal[b['state'][1]]}


def build(armed=True, guns=False):
    c = City(); c.keep = {(x + KEEP[0], y + STREET + LIFT, z + KEEP[1]): st for (x, y, z), st in keep().items()}
    c.rock = {(x, z) for (x, y, z), st in c.keep.items() if y == STREET + LIFT}
    for path, *r in HUTS + HOMES + TOWERS + GATES: c.claim(path, r)
    for kind, rs in (('watch', WATCH), ('row', ROWS), ('wall', WALLS), ('pad', PADS), ('shield', [SHIELD]), ('parade', [PARADE]), ('field', FIELDS), ('fountain', [FOUNTAIN]), ('stall', STALLS)):
        for r in rs: c.claim(kind, r)
    c.ground(); c.crag()
    for i, r in enumerate(PADS): c.pad(r, i)
    c.parade(PARADE); c.shield(SHIELD)
    for i, r in enumerate(FIELDS): c.field(r, i)
    for w in WALLS: c.wall(w)
    for path, *r in GATES: c.stand(path, tuple(r), plan(path), 2 if r[2] == 19 else 3 if r[0] < N / 2 else 1)
    for path, *r in HUTS + HOMES + TOWERS: c.stand(path, tuple(r), plan(path))
    for r in WATCH: b, te, size, door = plan('military/guardtower3'); c.stand('watch', r, (*empty(b, te), size, door))
    for _, *r in TOWERS: c.crown(tuple(r), 23, True)
    for r in WATCH: c.crown(r, 17, False)
    for nm, r in zip(('A1', 'A2', 'A3', 'A4'), PIT_IN_TOWERS):
        r = (*r, 9, 9); xs, zs = zip(*((x, z) for x, z in cells(r) if name(c.b.get((x, 14, z), 'minecraft:none')) in (AIR, M + 'ladder')))
        x, z = next(a for k, a, q in c.doors if q == r); side = next(n for n, (i, k) in K.DIR.items() if (x - i, z - k) in set(cells(r)))
        c.pit(nm, (min(xs) + max(xs)) // 2, (min(zs) + max(zs)) // 2, 17, side)
    c.pit('A5', *PIT_IN_GROUND, STREET)
    c.looks = looks(ROWS)
    for r in ROWS:
        k, paint = c.looks[r]; to = FRONTS.get(r); w, d = (r[3], r[2]) if to else r[2:]; b, te, size, door = house(w, d, k)
        c.stand('row', r, (coat(b, paint), te, size, door), next(n for n in range(4) if turn(0, -1, n) == tuple(K.DIR[to])) if to else None)
    c.fountain()
    for i, r in enumerate(STALLS): c.stall(r, i)
    c.nlamps = c.lamps(); c.live()
    if armed: arm(c, guns)
    c.secret(); c.glow()
    return c


def arm(c, guns=False):
    """The defences on the plots the plan holds for them: shield house, watch post, emitters, and the five turrets when guns is asked for.
    The guns are laid as blocks, each one tied to the next as if a hand had set it: without these ties the mount refuses to put the gun together."""
    new, gone, c.guns = D.place(c, guns=guns)
    for p in gone: c.b.pop(p, None); c.te.pop(p, None)
    for (x, y, z), st in new.items(): c.put(x, y, z, st)
    for (x, y, z), face in c.guns:
        i, k = D.AWAY[face]; back = next(n for n, v in D.AWAY.items() if v == (-i, -k)); parts = D.gun(face)
        for (a, _, b), st in parts.items():
            ties = [to for to, q in ((face, (a + i, 0, b + k)), (back, (a - i, 0, b - k))) if q in parts]
            if (x + a, y, z + b) in c.b: c.faults.append(('a gun goes through the town', x + a, y, z + b, c.b[x + a, y, z + b]))
            kind = 'autocannon' + ('_breech' if 'breech' in st else '_recoil_spring' if 'spring' in st else '')
            c.put(x + a, y, z + b, st, {'id': [8, D.CBC + kind], 'Facing': [8, face], 'Connections': [9, (8, ties)]})


# ---------------------------------------------------------------- the checks
OPEN = re.compile(r'(air|_door|_gate|_banner|carpet|torch|button|pressure_plate|ladder|fern|grass|wheat|potatoes|rail|vine|flower|dandelion|poppy|bluet|tulip|cornflower|allium|carrots|beetroots|snow|sign|lever|string|tripwire|tripwire_hook|sapling|roots|mushroom|petals|sweet_berry_bush|glow_lichen)$')
HIGH = re.compile(r'(_fence|_wall|iron_bars|chain|_pane|lantern|leaves)$')
def name(st): return st.split('[')[0]


class Walk:
    """A person on foot: one block up at a time, three down, doors and gates opened by hand, ladders."""
    def __init__(s, c, shut=()):
        s.w = {**c.b, **c.keep}; s.shut = {q for r in shut for q in cells(r)}; s.memo = {}
    def clear(s, p):
        st = s.w.get(p)
        if st is None: return p[1] > STREET
        return bool(OPEN.search(name(st))) and not name(st).endswith('grass_block')
    def holds(s, p):
        st = s.w.get(p)
        if st is None: return p[1] <= STREET
        n = name(st); return n.endswith('ladder') or not OPEN.search(n) and not HIGH.search(n) and not n.endswith(('water', 'lava')) or n.endswith('grass_block')
    def stands(s, p):
        if p not in s.memo:
            x, y, z = p; s.memo[p] = 0 <= x < N and -5 <= z < N and (x, z) not in s.shut and s.clear(p) and s.clear((x, y + 1, z)) and (s.holds((x, y - 1, z)) or name(s.w.get(p, '')).endswith('ladder'))
        return s.memo[p]
    def reach(s, starts):
        seen = {p for p in starts if s.stands(p)}; line = collections.deque(seen)
        while line:
            x, y, z = line.popleft(); up = s.clear((x, y + 2, z)); here = name(s.w.get((x, y, z), '')).endswith('ladder')
            for i, k in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                for dy in (1, 0, -1, -2, -3):
                    q = (x + i, y + dy, z + k)
                    if dy == 1 and not up or q in seen: continue
                    if s.stands(q) and all(s.clear((q[0], h, q[2])) for h in range(y, y + 2)) | (dy >= 0): seen.add(q); line.append(q)
            for dy in (1, -1):
                q = (x, y + dy, z)
                if q not in seen and (here or name(s.w.get(q, '')).endswith('ladder')) and s.stands(q): seen.add(q); line.append(q)
        return seen


def floating(c):
    """Groups of blocks that touch nothing that stands on the ground, not even by a corner."""
    w = {k for d in (c.b, c.keep) for k, v in d.items() if not name(v).endswith(('air', 'structure_void'))}; line = [q for q in w if q[1] <= 0]; left = w - set(line); near = [q for q in itertools.product((-1, 0, 1), repeat=3) if any(q)]; out = []
    def spread(line):
        got = list(line)
        while line:
            x, y, z = line.pop()
            for i, j, k in near:
                q = (x + i, y + j, z + k)
                if q in left: left.remove(q); line.append(q); got.append(q)
        return got
    spread(line)
    while left: out.append(spread([left.pop()]))
    return out


def twins(c):
    """Two houses side by side with the same shape or the same coat; two homes of the colony side by side turned the same way."""
    def beside(a, b): return meets((a[0] - 1, a[1], a[2] + 2, a[3]), b) or meets((a[0], a[1] - 1, a[2], a[3] + 2), b)
    out = [('twins side by side', a, b) for a, b in itertools.combinations(ROWS, 2) if beside(a, b) and (c.looks[a][0] == c.looks[b][0] or c.looks[a][1] == c.looks[b][1])]
    return out + [('twin homes side by side', a, b) for a, b in itertools.combinations([tuple(h[1:]) for h in HOMES], 2) if beside(a, b)]


def lawns(c, most=11):
    """Squares of grass inside the wall with nothing on them higher than a flower."""
    bare = {(x, z) for x, z in cells((8, 5, 208, 207)) if (x, z) not in c.full and (x, z) not in c.surface and (c.b.get((x, FEET, z)) is None or re.search('grass|fern|dandelion|poppy|cornflower|daisy|bluet', c.b[x, FEET, z])) and c.b[x, STREET, z] == GROUND}
    return [(x, z) for x, z in bare if all((x + i, z + k) in bare for i in range(most) for k in range(most))]


OUTSIDE = {'south': (88, 2, 223), 'west': (0, 2, 103), 'east': (223, 2, 140)}
def check(c, tiles=None):
    """Every rule of the plan. -> list of faults, figures"""
    bad, fig = list(c.faults), {}
    for (k, a), (q, b) in itertools.combinations(c.boxes, 2):
        if meets(a, b): bad.append(('two things on one place', k, a, q, b))
    for k, r in c.boxes:
        if r[0] < 0 or r[1] < 0 or r[0] + r[2] > N or r[1] + r[3] > N: bad.append(('out of the town', k, r))
        n = sum(q in c.rock for q in cells(r))
        if n: bad.append(('on the rock of the keep', k, r, n))
        if 'gatehouse' in k: continue
        if k in ('fountain', 'stall'): continue
        for w in ROADS:
            if meets(r, w): bad.append(('on a street', k, r, w))
        if meets(r, MARKET): bad.append(('on the market', k, r))
    for w in ROADS:
        n = sum(q in c.rock for q in cells(w))
        if n: bad.append(('street under the rock', w, n))
    gates = [tuple(r) for _, *r in GATES]; reached = {}
    for g, p in OUTSIDE.items():
        i = 'south west east'.split().index(g); seen = Walk(c, [q for j, q in enumerate(gates) if j != i]).reach([p]); reached[g] = seen
        for k, a, r in c.doors:
            if (a[0], 2, a[1]) not in seen: bad.append(('no way on foot from the gate', g, k, r, 'door', a))
            x, z = a; i2, k2 = next(((i, q) for i, q in K.DIR.values() if r[0] <= x + i < r[0] + r[2] and r[1] <= z + q < r[1] + r[3]), (0, 0))
            inside = sum(r[0] < q[0] < r[0] + r[2] - 1 and r[1] < q[2] < r[1] + r[3] - 1 and q[1] == 2 for q in seen) if g == 'south' else 9
            if inside < 4: bad.append(('the door leads nowhere', k, r, inside))
        court = (KEEP[0] + 48, 9 + STREET + LIFT + 1, KEEP[1] + 46)
        if court not in seen: bad.append(('the court of the keep is out of reach from', g, court))
    for h in c.huts:
        x, y, z = h['pos']
        if not any((x + i, y + d, z + k) in seen for seen in reached.values() for i, k in K.DIR.values() for d in (-1, 0, 1)): bad.append(('nobody can reach the hut', h['hut'], h['box'], h['pos']))
    # a gun hangs one block clear of its mount: that gap is the rule of Create Big Cannons, the mount takes the gun up when it is put together
    for nm, (x, low, z) in c.pits.items():                                                               # the turrets come later: their wells are empty, whole and closed
        hole = {(x + i, y, z + k) for i in range(-2, 3) for k in range(-2, 3) for y in range(low, low + PIT_HIGH - 1)}
        n = sum(c.b.get(q) != AIR for q in hole); n += sum(c.b.get((x + i, low + PIT_HIGH - 1, z + k)) != LID for i in range(-2, 3) for k in range(-2, 3))
        n += sum(name(c.b.get((x + i, y, z + k), AIR)) == AIR for i in range(-3, 4) for k in range(-3, 4) if max(abs(i), abs(k)) == 3 for y in range(low - 1, low + PIT_HIGH))
        if n: bad.append(('the well of a turret is not free', nm, n))
        if not any((x + i, low + PIT_HIGH, z + k) in reached['south'] for i in range(-4, 5) for k in range(-4, 5)): bad.append(('nobody gets to the turret', nm))
    inside, outside = (101, c.ways['books'][1], c.ways['books'][2] + 1), (c.ways["rock"][0] + 2, 2, WAY_OUT); walk = Walk(c, gates)
    if outside in walk.reach([inside]) or any(q in walk.reach([inside]) for q in c.ways['hole']): bad.append(('the secret door stands open',))
    for p in c.ways.values():
        if isinstance(p, tuple): walk.w[p] = walk.w[p[0], p[1] + 1, p[2]] = AIR
    walk.memo = {}
    if outside not in walk.reach([inside]) or inside not in walk.reach([outside]): bad.append(('the secret passage is blocked',))
    bad += [('a hole in the secret passage', p, q) for p in c.ways['hole'] for i, j, k in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)) for q in [(p[0] + i, p[1] + j, p[2] + k)]
            if q not in c.ways['hole'] and name(walk.w.get(q, AIR)).endswith(('air', 'grass_block', 'dirt')) and q[:1] + q[2:] not in {(a[0], a[2]) for a in c.ways.values() if isinstance(a, tuple)}]
    tubes = {(x + i, y, z + k) for (x, y, z), face in getattr(c, 'guns', ()) for i, _, k in D.gun(face)}
    bad += [('floats', len(g), min(g), name({**c.b, **c.keep}[min(g)])) for g in floating(c) if not set(g) <= tubes]
    lift = [q for q in c.b if q[1] >= STREET + LIFT and KEEP[0] <= q[0] < KEEP[0] + KEEP[2] and KEEP[1] <= q[2] < KEEP[1] + KEEP[3]]
    if lift: bad.append(('the crag is higher than the keep allows', len(lift), lift[:3]))
    bad += twins(c)
    for r, to in FRONTS.items():
        i, k = K.DIR[to]; a = next((a for _, a, q in c.doors if q == r), (0, 0))
        if (a[0] - i, a[1] - k) not in set(cells(r)) or a in set(cells(r)): bad.append(('a corner house turns its back on the main street', r, a))
    bare = lawns(c); fig['bare'] = len(bare)
    if bare: bad.append(('a bare lawn', len(bare), bare[:4]))
    shut = Walk(c, gates).reach(OUTSIDE.values()); leak = [p for p in shut if p[1] == 2 and 14 < p[0] < 208 and 9 < p[2] < 208]
    if leak: bad.append(('the wall leaks with its gates shut', len(leak), sorted(leak)[:4]))
    for at, st in c.b.items():
        if st in (SUB, SOLID) or 'structurize:' in st: bad.append(('a placeholder is left', at, st)); break
    beds = {k: sum('part=head' in c.b.get((x, y, z), '') for x in range(r[0], r[0] + r[2]) for z in range(r[1], r[1] + r[3]) for y in range(2, 40)) for k, r in ((str(r), r) for _, *r in HOMES)}
    if any(n < 5 for n in beds.values()): bad.append(('a home with fewer than five beds', beds))
    for r in ROWS + WATCH:
        if any(re.search('minecolonies:|_bed', c.b.get((x, y, z), '')) for x, z in cells(r) for y in range(2, 40)): bad.append(('a colony block in a house of the rows', r))
    fig.update(things=sum(c.things.values()), huts=len(c.huts), rows=len(ROWS), beds=sum(beds.values()), doors=len(c.doors), lamps=c.nlamps, posts=c.nglow, dark=len(c.dark), blocks=len(c.b), walked=len(reached['south']))
    if tiles: bad += check_tiles(c, tiles)
    return bad, fig


# ---------------------------------------------------------------- tiles
MOST, LOOSE = 48, ('wall', 'watch')                                                                       # what a line may cut: no colony lives in it
def split(c):
    """Cuts the town with straight lines that go through no building. -> rectangles of at most 48 x 48.
    The keep is a piece of its own on top: a tile is all under it or all beside it, for the game drops a piece that enters the box of another."""
    solid = [r for k, r in c.boxes if k not in LOOSE]
    def under(t): return KEEP[0] <= t[0] and KEEP[1] <= t[1] and t[0] + t[2] <= KEEP[0] + KEEP[2] and t[1] + t[3] <= KEEP[1] + KEEP[3]
    @functools.lru_cache(None)
    def best(x, z, w, d):
        inside = [r for r in solid if meets(r, (x, z, w, d))]; castle = meets(KEEP, (x, z, w, d))
        if w <= MOST and d <= MOST and (not castle or under((x, z, w, d))): return ((x, z, w, d),)
        out = None
        for axis, lo, n in ((0, x, w), (1, z, d)):
            lines = [q for q in range(lo + 1, lo + n) if not any(r[axis] < q < r[axis] + r[axis + 2] for r in inside)]
            edges = {e for r in inside + [KEEP] * castle for e in (r[axis], r[axis] + r[axis + 2])}; mid = lo + n / 2
            good = sorted((q for q in lines if q in edges or q - lo in (16, 32, 48) or lo + n - q in (16, 32, 48)), key=lambda q: abs(q - mid))
            for q in good[:10 if max(w, d) < 130 else 14]:
                a = best(x, z, q - lo, d) if not axis else best(x, z, w, q - lo)
                if a is None or out and len(a) >= len(out): continue
                b = best(q, z, lo + n - q, d) if not axis else best(x, q, w, lo + n - q)
                if b is not None and (not out or len(a) + len(b) < len(out)): out = a + b
        return out
    return best(0, 0, N, N)


START = (110, 110, 3, 3)                                                                                # a slab of earth under the town: the middle of its box is the middle of the town
def tree(tiles):
    """Joins every tile to a neighbour, from the one over the start. -> [(parent or None, tile, cell in the parent, cell in the tile, way)]"""
    first = next(t for t in tiles if t[0] <= 111 < t[0] + t[2] and t[1] <= 111 < t[1] + t[3]); done, line, out = {first}, collections.deque([first]), [(None, first, None, (111, 111), 'down')]
    while line:
        p = line.popleft()
        for t in tiles:
            if t in done: continue
            zs = range(max(p[1], t[1]), min(p[1] + p[3], t[1] + t[3])); xs = range(max(p[0], t[0]), min(p[0] + p[2], t[0] + t[2]))
            if zs and t[0] == p[0] + p[2]: m = zs[len(zs) // 2]; e = ((t[0] - 1, m), (t[0], m), 'east')
            elif zs and p[0] == t[0] + t[2]: m = zs[len(zs) // 2]; e = ((p[0], m), (p[0] - 1, m), 'west')
            elif xs and t[1] == p[1] + p[3]: m = xs[len(xs) // 2]; e = ((m, t[1] - 1), (m, t[1]), 'south')
            elif xs and p[1] == t[1] + t[3]: m = xs[len(xs) // 2]; e = ((m, p[1]), (m, p[1] - 1), 'north')
            else: continue
            out.append((p, t, *e)); done.add(t)
            line.append(t)
    at = (KEEP[0] + 35, KEEP[1] + 35); t = next(t for t in tiles if at in set(cells(t)))
    return out + [(t, KEEP, at, at, 'up')]                                                               # the keep stands on the crag, joined from below


def check_tiles(c, tiles):
    bad, seen = [], collections.Counter(q for t in tiles for q in cells(t))
    if any(n > 1 for n in seen.values()) or set(seen) != set(cells((0, 0, N, N))): bad.append(('the tiles do not cover the town once',))
    for t in tiles:
        if max(t[2:]) > MOST: bad.append(('tile too large', t))
        for k, r in c.boxes:
            if k not in LOOSE and meets(r, t) and not (t[0] <= r[0] and t[1] <= r[1] and r[0] + r[2] <= t[0] + t[2] and r[1] + r[3] <= t[1] + t[3]): bad.append(('a tile cuts a building', t, k, r))
    links = tree(tiles)
    if len(links) != len(tiles) + 1: bad.append(('tiles without a neighbour', len(links), len(tiles) + 1))
    links = [l for l in links if l[1] != KEEP]; used = [(a, t) for p, t, a, _, _ in links if p] + [(b, t) for p, t, _, b, w in links]
    if len({a for a, _ in used}) != len(used): bad.append(('two joints on one cell',))
    if any((a[0], 0, a[1]) in c.te for a, _ in used): bad.append(('a joint on a tile entity',))
    return bad


def lay_keep(out, path, at, nm, dug):
    """The keep as it is, but for one block of its foot that becomes the joint."""
    with gzip.open(os.path.join(HERE, '..', 'server', 'kubejs', 'data', 'dune', 'structure', 'caladan_keep.nbt')) as f: n = nbtrw.load(f.read())
    pal = n['palette'][1][1]; old = {tuple(b['pos'][1][1]): b for b in n['blocks'][1][1]}
    for (x, y, z), st in sorted(dug.items()):
        b = old[x - KEEP[0], y - STREET - LIFT, z - KEEP[1]]; pal.append(G.parse(st)); b['state'] = [3, len(pal) - 1]; b.pop('nbt', None)
    b = next(b for b in n['blocks'][1][1] if tuple(b['pos'][1][1]) == at); tpl = G.Template(); tpl.jig(at, 'down', nm, 'minecraft:empty', 'minecraft:empty', G.state(pal[b['state'][1]]))
    pal.append(G.parse('minecraft:jigsaw[orientation=down_north]')); b['state'] = [3, len(pal) - 1]; b['nbt'] = [10, tpl.te[at]]
    f = f'{out}/structure/{path}.nbt'; os.makedirs(os.path.dirname(f), exist_ok=True); open(f, 'wb').write(gzip.compress(nbtrw.dump(n), 9, mtime=0))


def cut(c, tiles, out, huts=None):
    """Writes the tiles, their pools and a structure, in the layout of data/dune, under out."""
    G.DATA = out; links = tree(tiles); name_of = {t: f'caladan_capital/t{i:02d}' for i, t in enumerate(tiles)}; name_of[KEEP] = 'caladan_capital/keep'
    T = {}
    for t in tiles: T[t] = G.Template()
    owner = {q: t for t in tiles for q in cells(t)}; owner |= {(x, z): owner[x, 0] for x, y, z in c.deep if z < 0}
    low = {t: [0, 0] for t in tiles}                                                                     # how far a tile goes under the earth and out of the wall
    for x, y, z in c.deep: q = low[owner[x, z]]; q[0] = max(q[0], -y); q[1] = max(q[1], -z)
    for (x, y, z), st in c.b.items():
        t = owner.get((x, z))
        if t is None: continue
        at = (x - t[0], y + low[t][0], z - t[1] + low[t][1]); T[t].b[at] = st
        if (x, y, z) in c.te: T[t].te[at] = c.te[x, y, z]
    back = {'east': 'west', 'west': 'east', 'north': 'south', 'south': 'north'}
    start = G.Template(); [start.b.__setitem__((x, 0, z), BASE) for x in range(3) for z in range(3)]
    def joint(tpl, at, way, nm, target, pool):
        tpl.jig(at, way, nm, target, pool, tpl.b[at])
        if way in ('up', 'down'): tpl.b[at] = f'minecraft:jigsaw[orientation={way}_north]'
    joint(start, (1, 0, 1), 'up', 'dune:cap_start', 'dune:cap_0', 'dune:' + name_of[links[0][1]]); start.save('caladan_capital/start', (3, 1, 3))
    for i, (p, t, a, b, way) in enumerate(links):
        if p: joint(T[p], (a[0] - p[0], low[p][0] + (STREET + LIFT - 1 if t == KEEP else 0), a[1] - p[1] + low[p][1]), way, f'dune:cap_out{i}', f'dune:cap_{i}', 'dune:' + name_of[t])
        if t != KEEP: joint(T[t], (b[0] - t[0], low[t][0], b[1] - t[1] + low[t][1]), back.get(way, 'down'), f'dune:cap_{i}', 'minecraft:empty', 'minecraft:empty')
        else: lay_keep(out, name_of[t], (b[0] - t[0], 0, b[1] - t[1]), f'dune:cap_{i}', c.dug)
    sizes = {}
    for t, tpl in T.items():
        h = max(k[1] for k in tpl.b) + 1; d = t[3] + low[t][1]; tpl.save(name_of[t], (t[2], h, d)); sizes[name_of[t]] = (t[2], h, d, os.path.getsize(f'{out}/structure/{name_of[t]}.nbt'))
    def js(path, o):
        f = f'{out}/worldgen/{path}.json'; os.makedirs(os.path.dirname(f), exist_ok=True); open(f, 'w', encoding='utf-8', newline='\n').write(json.dumps(o, indent=2) + '\n')
    for n in ['caladan_capital/start'] + [name_of[t] for t in tiles] + [name_of[KEEP]]:
        js('template_pool/' + n, {'fallback': 'minecraft:empty', 'elements': [{'weight': 1, 'element': {'element_type': 'minecraft:single_pool_element', 'location': 'dune:' + n, 'projection': 'rigid', 'processors': 'minecraft:empty'}}]})
    json.dump({'size': N, 'layers': {'earth': 0, 'street': 1, 'feet': 2}, 'keep': {'at': [KEEP[0], STREET + LIFT, KEEP[1]]}, 'tiles': {name_of[t]: list(t) for t in tiles}, 'low': {name_of[t]: q for t, q in low.items() if any(q)}, 'wells': {k: list(p) for k, p in c.pits.items()}, 'huts': c.huts},
              open(huts, 'w', encoding='utf-8', newline='\n'), indent=1) if huts else None
    return sizes


# ---------------------------------------------------------------- pictures
def views(c, out, only=()):
    import numpy as np, render_cpu as R
    from PIL import Image
    w = {**c.b, **c.keep}; w = {k: v for k, v in w.items() if not name(v).endswith(('air', 'structure_void'))}
    full = re.compile(r'(stone|bricks|planks|dirt|grass_block|andesite|tuff|granite|cobblestone|deepslate|tiles|terracotta|wool|concrete|_log|gravel|copper)$')
    thick = {k for k, v in w.items() if full.search(name(v))}
    whole = {q: r for k, r in c.boxes if k not in LOOSE for q in cells(r)}; whole.update({q: KEEP for q in c.rock})
    def inside(x, z, r):
        h = whole.get((x, z)); x, z = (h[0] + h[2] / 2, h[1] + h[3] / 2) if h else (x, z)                    # a building is drawn whole or not at all: half a house looks as if it floated
        return r[0] <= x < r[0] + r[2] and r[1] <= z < r[1] + r[3]
    cloth = np.array(Image.open(os.path.join(HERE, '..', 'server/kubejs/assets/dune/textures/entity/banner/maison_atreides_toile.png')).convert('RGB')); u = cloth.shape[0] // 64
    R.R.COL['white_wall'] = tuple(int(q) for q in cloth[u:41 * u, u:21 * u].reshape(-1, 3).mean(0))   # the colour of the cloth of the House: the hawk itself is not drawn
    def shown(r=None):
        return {(x, y, z): v for (x, y, z), v in w.items() if (not r or inside(x, z, r)) and y > 0
                and not all(q in thick for q in ((x + 1, y, z), (x - 1, y, z), (x, y + 1, z), (x, y, z + 1), (x, y, z - 1)))}
    os.makedirs(out, exist_ok=True)
    shots = {'top': (None, ('orbit', 0, 89.9), (2000, 2000)), 'south': (None, ('orbit', 0, 35), (2400, 1400)), 'south_east': (None, ('orbit', 320, 35), (2400, 1400)), 'north_west': (None, ('orbit', 140, 35), (2400, 1400)),
             'keep': ((40, 2, 84, 84), ('orbit', 325, 30), (1900, 1300)), 'market': ((34, 102, 100, 40), ('orbit', 330, 38), (1900, 1200)), 'pads': ((156, 0, 68, 116), ('orbit', 20, 38), (1900, 1300)), 'gate': ((0, 190, 224, 34), ('orbit', 20, 28), (2400, 1100)), 'foot': ((3, 164, 60, 60), ('orbit', 215, 40), (1900, 1200)), 'rows': ((90, 138, 80, 70), ('orbit', 205, 35), (1900, 1200)), 'rock': ((92, -8, 30, 12), ('orbit', 150, 25), (1500, 1000)), 'tower': ((204, 46, 20, 20), ('orbit', 60, 30), (1100, 1400)), 'street': ((40, 0, 100, 224), ('eye', 88.5, 4, 205, 0, 0, 80), (1600, 1000)), 'castle': ((40, 0, 100, 224), ('eye', 88.5, 4, 136, 0, -12, 75), (1600, 1000))}
    for k, (r, spec, size) in shots.items():
        if only and k not in only: continue
        R.draw(shown(r), spec, size=size).save(f'{out}/{k}.png'); print('drawn', k, flush=True)


def main():
    arg = lambda k: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else None
    c = build(); tiles = split(c)
    if not tiles: sys.exit('no way to cut the town into tiles')
    bad, fig = check(c, tiles); print(fig, 'tiles', len(tiles))
    for b in bad: print('FAULT', *b)
    if arg('--out'):
        s = cut(c, tiles, arg('--out'), arg('--huts')); print('tiles written', len(s), 'bytes', sum(v[3] for v in s.values()), 'largest', max(s.values(), key=lambda v: v[3]))
    if arg('--views'): views(c, arg('--views'), (arg('--only') or '').split(',') if arg('--only') else ())
    sys.exit(bool(bad))


if __name__ == '__main__': main()
