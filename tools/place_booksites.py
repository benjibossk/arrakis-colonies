"""Three places of the books that no film shows (files `bks_shuloch.nbt`, `bks_goygoa.nbt`, `bks_citadel.nbt`): Shuloch,
the hidden village of the outcasts in a ring of rock; Goygoa, the same people's village of black stone and terraces in a
later age; the Citadel of Leto II against the wall of the Sareer. The films give the look: pale broken rock and low dark
rooms, battered walls, a hall that narrows towards its dais. x east, z south; the fronts look south.
Usage: python -X utf8 tools/place_booksites.py [outdir]"""
import math, random
import nbtlib, structlib
from voxkit import V
from filmlib import *
from place_tabr import rnd, smooth

SS = 'dunemm:arrakis_sandstone'
SST = 'dunemm:sandstone_stair[facing=%s,half=%s,waterlogged=false]'
SSL = 'dunemm:sandstone_slab[type=%s,waterlogged=false]'
SWALL = 'dunemm:sandstone_wall'
SAND, FARM = 'dunemm:rocksand', 'dunemm:farmsand'
OCH, CUTO, DRIP = C + 'ochrum', C + 'cut_ochrum', C + 'cut_dripstone_bricks'
LIME, LIMEB, POL = C + 'cut_limestone', C + 'cut_limestone_bricks', C + 'polished_cut_limestone'
DEEP = C + 'cut_deepslate_bricks'
BLACK, BSLAB = MC + 'polished_blackstone_bricks', MC + 'polished_blackstone_brick_slab[type=%s,waterlogged=false]'
BSTAIR = MC + 'polished_blackstone_brick_stairs[facing=%s,half=%s,waterlogged=false]'
LOG, LEAF, PLANK = 'dunemm:mesquite_log[axis=y]', 'dunemm:mesquite_leaves[distance=1,persistent=true,waterlogged=false]', 'dunemm:mesquite_planks'
FENCE = 'dunemm:mesquite_fence'
WATER = MC + 'water[level=0]'
SEAT = C + 'brown_seat'
SOUL = MC + 'soul_lantern[hanging=%s,waterlogged=false]'
CARPET = MC + '%s_carpet'


def rock(x, y, z):
    """Beds of pale stone that run level for a long stretch and step where the mass has slipped: no speckle."""
    k = y + int(3 * smooth(x, z, 17, 311))
    return {3: DRIP, 7: OCH, 8: OCH, 14: CUTO, 19: OCH}.get(k % 21, SS)


def clear(v, x1, x2, y1, y2, z1, z2): box(v, x1, x2, y1, y2, z1, z2, AIR)


def ground(v, x, z, floor, top=None):
    for y in range(floor): v.set(x, y, z, rock(x, y, z))
    v.set(x, floor, z, top or (SAND if smooth(x, z, 4, 331) > .46 else SS))


def chamfer(v, xs, zs, levels):
    """A step or a half block on the top of a column that stands one above its neighbour: broken rock, not stairs of cubes."""
    top = {}
    for (x, y, z), st in v.b.items():
        if st != AIR and y > top.get((x, z), -1): top[(x, z)] = y
    for (x, z), y in sorted(top.items()):
        if y not in levels or x not in xs or z not in zs or v.b[(x, y, z)] not in (SS, OCH, DRIP, CUTO): continue
        low = [f for f, (dx, dz) in (('west', (1, 0)), ('east', (-1, 0)), ('north', (0, 1)), ('south', (0, -1))) if top.get((x + dx, z + dz), 99) < y]
        if not low: continue
        r = rnd('cham', x, z)
        if r < .34: v.set(x, y, z, SST % (low[0], 'bottom'))
        elif r < .56: v.set(x, y, z, SSL % 'bottom')


def settle(v):
    """Nothing hangs: what no chain of blocks ties to the bottom layer goes (air and water count as nothing)."""
    solid = {k for k, st in v.b.items() if st != AIR}
    seen = {k for k in solid if k[1] == 0}; todo = list(seen)
    while todo:
        x, y, z = todo.pop()
        for q in ((x + 1, y, z), (x - 1, y, z), (x, y + 1, z), (x, y - 1, z), (x, y, z + 1), (x, y, z - 1)):
            if q in solid and q not in seen: seen.add(q); todo.append(q)
    for k in solid - seen: v.rm(*k)


def mark(v, x, y, z, *tags): v.mark(x, y, z, 'bks', *tags)   # not dune_spawn: dune_booksites.js wakes them


def unsweep(name):
    """V.save tags every marker dune_spawn, and dune_camps.js kills those it does not know: take the tag off."""
    path = f'{structlib.OUT}/{name}.nbt'
    f = nbtlib.load(path)
    for e in f['entities']:
        e['nbt']['Tags'] = nbtlib.List[nbtlib.String]([t for t in e['nbt']['Tags'] if t != 'dune_spawn'])
    f.save()


def mesquite(v, x, y, z, tall, key):
    """A leaning desert tree: a bent trunk and two flat uneven crowns."""
    bx = x
    for i in range(tall):
        if i == tall - 2: bx = x + (1 if rnd(key, 'lean') > .5 else -1); v.set(x, y + i - 1, z, LOG); v.set(bx, y + i - 1, z, LOG)
        v.set(bx, y + i, z, LOG)
    for dy, r in ((-1, 2.3), (0, 2.7), (1, 1.6)):
        for dx in range(-3, 4):
            for dz in range(-3, 4):
                if (dx * dx + dz * dz) ** .5 <= r - rnd(key, dx, dy, dz): v.put(bx + dx, y + tall - 1 + dy, z + dz, LEAF)


def table(v, x, y, z):
    v.set(x, y, z, FENCE); v.set(x, y + 1, z, CARPET % 'brown')


def pot(v, x, y, z): v.set(x, y, z, MC + 'decorated_pot[cracked=false,facing=south,waterlogged=false]')


PAD = 8                                                          # the margin the foot of a site runs out into


def apron(v, pad, floor, level, seed, mounds=lambda x, z: False, stone=rock, soil=SAND, patch=SS):
    """The foot of a site built on the flat: its ground runs out into the sand in broken rock, with an outline that
    never follows the rectangle, and goes on down under the sand where the dunes lie lower. level(x, z): the height
    of the ground of the column it starts from (old coordinates). Moves the whole site pad blocks in x and z."""
    cols = {(x, z) for x, y, z in v.b}
    edge = [(x, z) for x, z in cols if any(q not in cols for q in ((x + 1, z), (x - 1, z), (x, z + 1), (x, z - 1)))]
    new = {}
    for x in range(min(c[0] for c in cols) - pad, max(c[0] for c in cols) + pad + 1):
        for z in range(min(c[1] for c in cols) - pad, max(c[1] for c in cols) + pad + 1):
            if (x, z) in cols: continue
            dist, sx, sz = min((math.hypot(x - a, z - b), a, b) for a, b in edge)
            reach = 2.5 + (pad - 2.5) * smooth(x + 40, z + 40, 6, seed)     # tongues of rock and bays of sand
            if dist > reach: continue
            steep = .45 + 1.3 * smooth(x + 40, z + 40, 4, seed + 2)
            y = level(sx, sz) - int(dist * steep + 1.6 * smooth(x + 40, z + 40, 3, seed + 4))
            if dist < reach - 1.5 and mounds(x, z):                          # fallen blocks heaped against the foot
                heap = smooth(x + 40, z + 40, 3, seed + 6)
                if heap > .5: y = max(y, floor + int((heap - .5) * 11))
            if y >= 0: new[(x, z)] = y
    for (x, z), y in new.items():
        for yy in range(y): v.set(x, yy, z, stone(x, yy, z))
        v.set(x, y, z, soil if y <= floor else patch if rnd(seed, x, z) > .3 else stone(x, y, z))
        if y == floor and rnd(seed, 'scree', x, z) > .93:                    # a loose stone on the sand
            v.set(x, y + 1, z, SSL % 'bottom' if patch == SS and rnd(seed, 'half', x, z) > .4 else patch)
    chamfer(v, range(-pad, 80), range(-pad, 80), range(floor + 1, floor + 24))
    v.b = {(x + pad, y, z + pad): st for (x, y, z), st in v.b.items()}
    v.nbt = {(x + pad, y, z + pad): n for (x, y, z), n in v.nbt.items()}
    v.ent = [(x + pad, y, z + pad, t) for x, y, z, t in v.ent]


# ---------------------------------------------------------------- Shuloch
F = 5
SH_ROOMS = [(4, 8, 10, 14, 'east'), (4, 8, 20, 24, 'east'), (12, 16, 3, 7, 'south'), (23, 27, 3, 7, 'south'),
            (31, 35, 9, 13, 'west'), (31, 35, 19, 23, 'west')]
SH_PATH = [(x, z) for a, b, c, d in ((17, 19, 30, 36), (17, 24, 28, 30), (22, 24, 23, 28)) for x in range(a, b + 1) for z in range(c, d + 1)]


def ring(x, z):
    """(how far in from the outer foot, how far out from the basin) of a column of the ring."""
    ang = math.atan2(z - 17, x - 20)
    j = smooth(int(ang * 20) + 100, 0, 5, 341) - .5
    k = smooth(x, z, 4, 343) - .5
    out = math.hypot((x - 20) / 19.5, (z - 17) / 17.5)
    inn = math.hypot((x - 20) / 12.8, (z - 17) / 11.2)
    return (1 + .14 * j + .10 * k - out) * 17, (inn - 1 + .16 * k - .10 * j) * 12


def crests():
    """Height of the ring above the floor: a few broad masses with gaps between them, then spikes taken off."""
    peaks = ((3, 9, 13, 6), (15, 2, 12, 7), (31, 4, 10, 6), (38, 18, 11, 7), (32, 31, 7, 5), (8, 30, 8, 5), (2, 21, 9, 5))
    raw = {}
    for x in range(40):
        for z in range(36):
            out, inn = ring(x, z)
            if out < 0 and out > -1.6 and smooth(x, z, 5, 349) > .45: raw[(x, z)] = 1 + (out > -.8); continue   # the scree
            if out < 0 or inn <= 0: continue
            h = 4 + max(t * math.exp(-((x - a) ** 2 + (z - b) ** 2) / r ** 2) for a, b, t, r in peaks) + 2 * smooth(x, z, 9, 345) - 1
            raw[(x, z)] = max(2, int(min(h, 2.5 + out * 2.6, 4 + inn * 3.4)))
    flat = {}
    for (x, z), h in raw.items():
        near = sorted(raw[q] for q in ((x + i, z + j) for i in (-1, 0, 1) for j in (-1, 0, 1)) if q in raw)
        flat[(x, z)] = near[len(near) // 2]
    return flat


def shuloch():
    v = V()
    height = crests()
    for x in range(40):
        for z in range(36):
            if (x, z) not in height:
                if ring(x, z)[1] <= 0:                            # the floor of the basin
                    ground(v, x, z, F)
                    clear(v, x, x, F + 1, F + 11, z, z)
                continue
            for y in range(F + height[(x, z)] + 1): v.set(x, y, z, rock(x, y, z))
    for x, z in SH_PATH:                                          # the one way in, bent twice
        if z > 35: continue
        ground(v, x, z, F, SAND)
        clear(v, x, x, F + 1, F + 9, z, z)
    for i, (x1, x2, z1, z2, way) in enumerate(SH_ROOMS):          # low rooms under the rock, open to the basin
        for x in range(x1 - 1, x2 + 2):
            for z in range(z1 - 1, z2 + 2):
                inside = x1 <= x <= x2 and z1 <= z <= z2
                ground(v, x, z, F, C + 'polished_cut_dripstone' if inside else SS)
                top = F + 5 + int(2 * rnd('roof', i, x // 2, z // 2))
                for y in range(F + 1, top + 1): v.set(x, y, z, AIR if inside and y <= F + 3 else rock(x, y, z))
        dx, dz = {'east': (1, 0), 'west': (-1, 0), 'south': (0, 1)}[way]
        cx, cz = (x1 + x2) // 2, (z1 + z2) // 2
        ex, ez = {'east': (x2 + 1, cz), 'west': (x1 - 1, cz), 'south': (cx, z2 + 1)}[way]
        for n in range(4):                                        # the doorway and what stands before it
            for s in (-1, 0, 1):
                px, pz = ex + dx * n + (s if dz else 0), ez + dz * n + (s if dx else 0)
                if n == 0 and s: continue
                for y in range(F + 1, F + 4): v.set(px, y, pz, AIR)
        back = {'east': (x1, z1), 'west': (x2, z1), 'south': (x1, z1)}[way]
        other = {'east': (x1, z2), 'west': (x2, z2), 'south': (x2, z1)}[way]
        bx, bz = back
        for m in range(3): v.set(bx + (0 if dx else m), F + 1, bz + (m if dx else 0), CARPET % ('brown', 'light_gray', 'brown')[m])
        v.set(*((other[0], F + 1, other[1])), BARREL)
        pot(v, other[0] + (1 if other[0] == x1 else -1), F + 1, other[1])
        v.set(cx, F + 1, cz, SEAT)
        v.set(cx, F + 3, cz, GLOBE) if i % 2 == 0 else v.set(cx, F + 3, cz, SOUL % 'true')
        for s in (-1, 1):                                         # an uneven lintel over the door
            v.set(ex + (s if dz else 0), F + 4, ez + (s if dx else 0), SST % (way if way != 'south' else 'north', 'top'))
    v.chest(4, F + 1, 12, 'east', 'bks_shuloch')
    # the arifa's tent: four poles, a cloth that sags to the north
    for x in (16, 24):
        for z, h in ((9, 3), (14, 4)):
            for y in range(F + 1, F + h + 1): v.set(x, y, z, FENCE)
    for x in range(16, 25):
        for z in range(9, 15):
            y = F + (4 if z < 11 else 5) - (1 if x in (16, 24) and 10 < z < 13 else 0)
            v.set(x, y, z, MC + ('brown_wool' if (x + z // 2) % 4 else 'terracotta'))
            if z >= 10 and 16 < x < 24: v.set(x, F, z, MC + 'brown_wool' if (x + z) % 5 == 0 else SS)
    for x in range(17, 24, 2): v.set(x, F + 1, 9, CARPET % 'orange')
    table(v, 20, F + 1, 11); v.set(18, F + 1, 11, SEAT); v.set(22, F + 1, 11, SEAT)
    v.set(20, F + 4, 12, SOUL % 'true'); v.set(20, F + 5, 12, MC + 'brown_wool')
    pot(v, 17, F + 1, 9); pot(v, 23, F + 1, 9)
    v.chest(16, F + 1, 10, 'east', 'bks_shuloch')
    # the hidden cistern: a sunk tank under a low lid of stone
    for x in range(10, 16):
        for z in range(18, 24):
            rim = x in (10, 15) or z in (18, 23)
            for y in range(2, F + 1): v.set(x, y, z, DRIP if rim or y == 2 else WATER)
            if rim: v.set(x, F, z, C + 'polished_cut_dripstone')
    for x in (10, 15):
        for z in (18, 23):
            for y in (F + 1, F + 2): v.set(x, y, z, SWALL)
    for x in range(10, 16):
        for z in range(18, 24): v.set(x, F + 3, z, SSL % ('bottom' if x in (10, 15) or z in (18, 23) else 'top'))
    v.set(9, F + 1, 20, C + 'fluid_tank[bottom=true,shape=plain,top=true]')
    # the pen of the sandtrout: a ring of stone in fine sand
    for x in range(24, 31):
        for z in range(16, 23):
            edge = x in (24, 30) or z in (16, 22)
            v.set(x, F, z, MC + 'sandstone' if edge else SAND)
            if edge and not (x == 27 and z == 22) and (x, z) not in ((24, 16), (30, 22)): v.set(x, F + 1, z, SWALL if (x + z) % 2 else SSL % 'bottom')
    mark(v, 26, F + 1, 19, 'bks_trout'); mark(v, 28, F + 1, 18, 'bks_trout')
    # the water wall: a stranger buys the way out here
    for x in (25, 26, 27):
        for y in range(F + 1, F + 4): v.set(x, y, 26, rock(x, y, 26))
    v.set(26, F + 2, 25, 'dune:water_measure_wall[facing=north]'); v.set(26, F + 1, 25, C + 'polished_cut_dripstone')
    v.set(25, F + 1, 25, SST % ('east', 'bottom')); v.set(27, F + 1, 25, SST % ('west', 'bottom'))
    # the watch: steps along the east wall up to a ledge with a parapet
    for i in range(7):
        z, y = 25 - i, F + 1 + i
        for x in (29, 30):
            for yy in range(F, y): v.set(x, yy, z, rock(x, yy, z))
            v.set(x, y, z, SST % ('north', 'bottom'))
            clear(v, x, x, y + 1, y + 4, z, z)
    for x in range(29, 33):
        for z in range(15, 19):
            for yy in range(F, F + 8): v.set(x, yy, z, rock(x, yy, z))
            clear(v, x, x, F + 8, F + 11, z, z)
    for z in range(15, 19): v.set(32, F + 8, z, SWALL)
    v.set(31, F + 8, 15, SWALL); v.set(31, F + 8, 18, SEAT)
    # outside, the pseudo-shield that calls a worm
    for x in range(4, 9):
        for z in range(31, 36):
            if ring(x, z)[0] < 0 and abs(x - 6) + abs(z - 33) < 4: ground(v, x, z, F, SAND)
    v.set(6, F + 1, 33, C + 'andesite_casing'); v.set(6, F + 2, 33, C + 'metal_girder[bottom=true,top=true,x=false,z=false]')
    v.set(6, F + 3, 33, C + 'cogwheel[axis=y,waterlogged=false]')
    v.set(20, F + 1, 16, AIR)
    mark(v, 20, F + 1, 16, 'bks_heart', 'bks_heart_shuloch')
    for x, z in ((18, 27), (23, 24), (19, 15), (31, 17)): mark(v, x, F + (8 if x == 31 else 1), z, 'bks_guard')
    for x, z in ((13, 12), (27, 12), (14, 26)): mark(v, x, F + 1, z, 'bks_folk')
    for x, z in ((12, 9), (28, 26), (10, 15)): v.set(x, F + 1, z, SOUL % 'false')
    chamfer(v, range(40), range(36), range(F + 1, F + 18))
    settle(v)
    return v


# ---------------------------------------------------------------- Goygoa
def terrace(z, x):
    bend = int(2.4 * smooth(x, 0, 6, 361))
    return F + 6 if z < 9 + bend else F + 3 if z < 19 + bend else F


GG_HOUSES = [(3, 2, 8, 6, 9), (21, 2, 7, 5, 6), (3, 13, 7, 5, 3), (22, 12, 7, 6, 3), (4, 23, 7, 6, 0), (21, 22, 8, 6, 0)]
TREES = [(13, 3), (18, 5), (29, 8), (12, 15), (18, 13), (2, 19), (30, 18), (13, 26), (19, 28), (29, 29), (2, 8)]


def house(v, i, x0, z0, w, d, lift):
    y = F + lift
    x1, z1 = x0 + w - 1, z0 + d - 1
    for x in range(x0, x1 + 1):
        for z in range(z0, z1 + 1):
            ex, ez = x in (x0, x1), z in (z0, z1)
            ground(v, x, z, y, PLANK if not (ex or ez) else BLACK)
            for yy in range(y + 1, y + 4):
                v.set(x, yy, z, MC + 'blackstone' if ex and ez else BLACK if ex or ez else AIR)
            v.set(x, y + 4, z, BLACK if ex or ez else BSLAB % 'top')
            v.set(x, y + 5, z, BSLAB % 'bottom' if not (ex or ez) else AIR)
    for x in range(x0 - 1, x1 + 2):                               # the roof runs over the walls
        for z, f in ((z0 - 1, 'south'), (z1 + 1, 'north')): v.put(x, y + 4, z, BSTAIR % (f, 'top'))
    for z in range(z0, z1 + 1):
        for x, f in ((x0 - 1, 'east'), (x1 + 1, 'west')): v.put(x, y + 4, z, BSTAIR % (f, 'top'))
    dx = x0 + w // 2
    for yy, half in ((y + 1, 'lower'), (y + 2, 'upper')):
        v.set(dx, yy, z1, f'dunemm:mesquite_door[facing=north,half={half},hinge=left,open=false,powered=false]')
    for x in (x0 + 1, x1 - 1):
        if x != dx: v.set(x, y + 2, z1, CD + 'industrial_iron_bars')
    for z in (z0 + 2,):
        v.set(x0, y + 2, z, CD + 'industrial_iron_bars'); v.set(x1, y + 2, z, CD + 'industrial_iron_bars')
    for x in (x0 + 1, x0 + 2): v.set(x, y + 1, z0 + 1, CARPET % ('orange' if i % 2 else 'light_gray'))
    v.set(x1 - 1, y + 1, z0 + 1, BARREL)
    pot(v, x1 - 1, y + 1, z0 + 2)
    table(v, x0 + 2, y + 1, z1 - 2); v.set(x0 + 1, y + 1, z1 - 2, SEAT)
    v.set(dx, y + 3, z0 + 2, SOUL % 'true')
    for yy in range(y + 1, y + 3): v.set(dx, yy, z1 + 1, AIR)
    if i in (1, 4): v.chest(x1 - 2, y + 1, z0 + 1, 'south', 'bks_goygoa')


def goygoa():
    v = V()
    for x in range(32):
        for z in range(32):
            d = min(x, 31 - x, z, 31 - z) + 2.6 * smooth(x, z, 4, 363) - 1.3
            if d < -0.2: continue
            y = terrace(z, x)
            path = 14 <= x <= 16
            garden = d >= 2.4 and not path and smooth(x, z, 5, 365) > .36
            ground(v, x, z, y, SS if d < 2.4 else FARM if garden else SS)
            if d >= 2.4: clear(v, x, x, y + 1, y + 7, z, z)
    for x in range(32):                                           # the retaining walls of black stone and their coping
        for z in range(1, 32):
            a, b = v.b.get((x, terrace(z - 1, x), z - 1)), terrace(z, x)
            high = terrace(z - 1, x)
            if a is None or high == b or min(x, 31 - x) < 2: continue
            for y in range(b + 1, high + 1): v.set(x, y, z - 1, BLACK)
            if x % 5 == 2:
                for y in range(b + 1, high): v.set(x, y, z, BLACK)
                v.set(x, high, z, BSTAIR % ('north', 'bottom'))
            if not 13 <= x <= 17: v.set(x, high + 1, z - 1, BSLAB % 'bottom')
    for z in range(3, 28):                                        # the steps up the middle
        for x in (14, 15, 16):
            here, up = terrace(z, x), terrace(z - 3, x)
            for k in range(3):
                if terrace(z - k - 1, x) > here:
                    for y in range(here, here + 3 - k): v.set(x, y, z, BLACK)
                    v.set(x, here + 3 - k, z, BSTAIR % ('north', 'bottom'))
                    clear(v, x, x, here + 4 - k, here + 7, z, z)
                    break
    for i, h in enumerate(GG_HOUSES): house(v, i, *h)
    for x, z in ((10, 4), (11, 4), (19, 15), (20, 15), (10, 27), (11, 27), (12, 27)):    # the water, held in stone
        y = terrace(z, x)
        v.set(x, y, z, WATER); v.set(x, y - 1, z, BLACK)
        for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            if v.b.get((x + dx, y, z + dz)) != WATER: v.set(x + dx, y, z + dz, BLACK)
    for i, (x, z) in enumerate(TREES):
        y = terrace(z, x)
        v.set(x, y, z, FARM)
        mesquite(v, x, y + 1, z, 4 + i % 2, ("gg", i))
    for x in range(3, 29):
        for z in range(3, 29):
            y = terrace(z, x)
            if v.b.get((x, y, z)) == FARM and v.b.get((x, y + 1, z), AIR) == AIR and rnd('herb', x, z) > .82:
                v.set(x, y + 1, z, MC + 'dead_bush' if rnd('dry', x, z) > .6 else 'dunemm:mesquite_leaves[distance=1,persistent=true,waterlogged=false]')
    mark(v, 15, F + 1, 27, 'bks_heart', 'bks_heart_goygoa')
    for x, z in ((12, 24), (19, 24), (12, 12), (20, 9), (12, 7)): mark(v, x, terrace(z, x) + 1, z, 'bks_folk')
    for x, z in ((13, 29), (17, 29), (13, 17), (17, 8)):
        y = terrace(z, x)
        v.set(x, y + 1, z, BLACK); v.set(x, y + 2, z, SOUL % 'false')
    apron(v, PAD, F, lambda x, z: terrace(z, x), 401, mounds=lambda x, z: not (11 <= x <= 19 and z > 24))
    settle(v)
    return v


# ---------------------------------------------------------------- the Citadel
G = 9                                                            # the ground: nine layers buried, the maze in them
MX, MZ, MW, MD = 13, 11, 15, 11                                  # the maze: corner and size in cells


def maze():
    """(open cells of the block grid (x, z), block of the entry, of the exit, of the deepest dead end)."""
    r = random.Random(13728)
    under = {(10, cz) for cz in (4, 5, 6)}                        # the stair from the hall comes down through these
    seen, stack, open_ = {(0, 0)} | under, [(0, 0)], {(1, 1)}
    while stack:
        cx, cz = stack[-1]
        nxt = [(cx + a, cz + b) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)) if 0 <= cx + a < MW and 0 <= cz + b < MD and (cx + a, cz + b) not in seen]
        if not nxt: stack.pop(); continue
        n = r.choice(nxt); seen.add(n); stack.append(n)
        open_ |= {(2 * n[0] + 1, 2 * n[1] + 1), (cx + n[0] + 1, cz + n[1] + 1)}
    cells = {(MX + x, MZ + z) for x, z in open_}
    entry, way_out = (MX + 2 * 10 + 1, MZ + 2 * 3 + 1), (MX + 2 * 13 + 1, MZ + 2 * (MD - 1) + 1)
    far = {entry: 0}; todo = [entry]
    for x, z in todo:
        for q in ((x + 1, z), (x - 1, z), (x, z + 1), (x, z - 1)):
            if q in cells and q not in far: far[q] = far[(x, z)] + 1; todo.append(q)
    ends = [c for c in far if MX + 3 <= c[0] <= MX + 13 and c[1] <= MZ + 2 * MD - 4 and (c[0] - MX) % 2 and (c[1] - MZ) % 2]
    return cells, entry, way_out, max(ends, key=lambda c: (far[c], c))


def inset(y, step=5): return max(0, (y - G) // step)


def wall(v):
    """The wall of the Sareer: thick at the foot, with buttresses, slits and ends that have lost their top."""
    for x in range(56):
        lost = max(0, 6 - min(x, 55 - x)) * 3 + int(2 * smooth(x, 0, 3, 381))
        top = G + 19 - lost
        for y in range(G + 1, top + 1):
            z0, z1 = inset(y, 7), 8 - inset(y, 5)
            if x % 9 in (4, 5) and y < G + 13: z1 += 2 - inset(y, 7)
            for z in range(z0, z1 + 1):
                st = POL if y % 6 == 0 and z == z1 else LIMEB if x % 9 in (4, 5) else LIME if (y + x // 7) % 4 else rock(x, y, z)
                v.set(x, y, z, st)
        for z in range(9):
            for y in range(G + 1): v.set(x, y, z, rock(x, y, z))
        if x % 9 == 0 and 6 < x < 50:
            for y in range(G + 10, G + 13): v.set(x, y, 8 - inset(y, 5), AIR)
        if top > G + 16 and x % 3 == 0: v.set(x, top + 1, 8 - inset(top, 5), SSL % 'bottom')


def keep(v):
    for x in range(11, 45):
        for z in range(7, 36):
            for y in range(G + 1): v.set(x, y, z, rock(x, y, z) if y < G else LIME)
    for y in range(G + 1, G + 21):
        k = inset(y) + (1 if y > G + 13 else 0)
        for x in range(11 + k, 45 - k):
            for z in range(8, 35 - k):
                face = x in (11 + k, 44 - k) or z == 34 - k
                st = POL if y in (G + 13, G + 20) else (LIMEB if face and (x // 3 + z // 3) % 2 == 0 else LIME)
                if face and y % 5 == 4 and y < G + 20: st = C + 'cut_scorchia_bricks' if y > G + 13 else LIME
                v.set(x, y, z, st)
                if face and y in (G + 16, G + 17) and (x + z) % 5 == 0: v.set(x, y, z, AIR if y == G + 16 else SSL % 'top')
    for y in range(G + 21, G + 27):                               # the crown, set back
        k = (y - G - 21) // 3
        for x in range(20 + k, 36 - k):
            for z in range(11 + k, 23 - k):
                st = POL if y == G + 26 else LIMEB
                if y in (G + 23, G + 24) and (z in (22 - k,) and x % 3 == 0): st = AIR
                v.set(x, y, z, st)
    for x in range(11, 45):                                       # a broken parapet
        if x % 4 in (0, 1): v.put(x, G + 21, 34 - inset(G + 20) - 1, LIMEB)
    for x0 in (20, 32):                                           # the two pylons of the door
        for y in range(G + 1, G + 17):
            k = (y - G) // 6
            for x in range(x0 + (k if x0 == 20 else 0), x0 + 4 - (k if x0 == 32 else 0)):
                for z in range(33, 38 - k): v.set(x, y, z, POL if y in (G + 16, G + 8) else LIMEB)
        for z in range(33, 38):
            for y in range(G + 1): v.set(x0 + (0 if x0 == 20 else 3), y, z, LIME)
            for x in range(x0, x0 + 4):
                for y in range(G + 1): v.set(x, y, z, rock(x, y, z) if y < G else LIME)


def half(z): return 6 + (z - 12) * 4 // 19                         # half width of the hall: it narrows to the dais


def hall(v):
    for z in range(12, 32):
        w = half(z)
        for x in range(28 - w, 28 + w):
            v.set(x, G + 1, z, POL if (x + z) % 2 and abs(2 * x - 55) > 5 else DEEP if abs(2 * x - 55) <= 5 else LIMEB)
            for y in range(G + 2, G + 12): v.set(x, y, z, AIR)
        for x in (28 - w, 27 + w):
            if z % 4 == 0:
                for y in range(G + 2, G + 10): v.set(x, y, z, POL)
                v.set(x, G + 10, z, SST % ('west' if x < 28 else 'east', 'top')); v.set(x, G + 9, z, POL)
                v.set(x, G + 11, z, POL)
            elif z % 4 == 2:
                v.set(x, G + 4, z, SOUL % 'false'); v.set(x, G + 2, z, LIME)
                v.set(x, G + 3, z, SWALL)
        if z % 4 == 0:
            for x in range(28 - w, 28 + w): v.set(x, G + 11, z, DEEP)
            v.set(27, G + 10, z, SOUL % 'true'); v.set(28, G + 10, z, SOUL % 'true')
    for n, (z1, w) in enumerate(((17, 5), (15, 4))):               # the dais of two steps
        y = G + 2 + n
        for z in range(12, z1 + 1):
            for x in range(28 - w, 28 + w): v.set(x, y, z, POL)
        for x in range(28 - w, 28 + w): v.set(x, y, z1, POL[:POL.index(':') + 1] + 'polished_cut_limestone_stairs[facing=north,half=bottom,waterlogged=false]')
    for x in (26, 29): v.set(x, G + 4, 12, LIMEB); v.set(x, G + 5, 12, SSL % 'bottom')
    v.set(27, G + 4, 13, SEAT); v.set(28, G + 4, 13, SEAT)
    for x in (24, 31): v.banner(x, G + 4, 13, 'atreides', 0)
    for y in range(G + 4, G + 11):                               # the shaft of light behind the throne
        for x in (27, 28): v.set(x, y, 11, GLOBE if (x + y) % 2 else AIR)
        for x in (26, 29): v.set(x, y, 11, POL)
    # the portal and the steps before it
    for x in range(25, 31):
        for z in range(32, 36):
            v.set(x, G + 1, z, DEEP)
            for y in range(G + 2, G + (9 if x in (26, 27, 28, 29) else 8)): v.set(x, y, z, AIR)
        v.set(x, G + 1, 36, C + 'polished_cut_limestone_stairs[facing=north,half=bottom,waterlogged=false]')
        v.set(x, G, 36, LIME)
    for x in (24, 31):
        for y in range(G + 2, G + 11): v.set(x, y, 35, POL)
        v.set(x, G + 11, 35, SOUL % 'false')
    for x in range(24, 32): v.set(x, G + 10, 34, POL)


def upstairs(v):
    """The gallery of the Fish Speakers, over the hall, reached by the east stair."""
    for x in range(18, 38):
        for z in range(14, 29):
            v.set(x, G + 13, z, PLANK)
            for y in range(G + 14, G + 18): v.set(x, y, z, AIR)
    for x in range(20, 37, 3):
        v.set(x, G + 14, 14, CARPET % 'green'); v.set(x, G + 14, 15, CARPET % 'green'); v.set(x + 1, G + 14, 14, BARREL)
    for x in (22, 28, 34):
        table(v, x, G + 14, 22); v.set(x - 1, G + 14, 22, SEAT); v.set(x + 1, G + 14, 22, SEAT)
        v.set(x, G + 17, 22, SOUL % 'true')
    for x in range(19, 37, 2): v.set(x, G + 14, 28, FENCE)
    for z in (17, 21, 25): v.set(18, G + 14, z, C + 'andesite_casing'); v.set(18, G + 15, z, GLOBE)
    v.chest(18, G + 14, 27, 'east', 'bks_citadel')
    # the stair: a passage east of the hall, climbing north
    for z in range(29, 31):
        for x in range(34, 40):
            v.set(x, G + 1, z, DEEP)
            for y in range(G + 2, G + 5): v.set(x, y, z, AIR)
    for i in range(12):
        z, y = 28 - i, G + 2 + i
        for x in (38, 39):
            v.set(x, G + 1, z, DEEP)
            for yy in range(G + 2, y): v.set(x, yy, z, LIME)
            v.set(x, y, z, C + 'polished_cut_limestone_stairs[facing=north,half=bottom,waterlogged=false]')
            for yy in range(y + 1, min(y + 5, G + 19)): v.set(x, yy, z, AIR)
        if i % 4 == 2: v.set(39, y + 3, z, GLOBE)
    for z in (15, 16):
        for x in range(38, 40):
            v.set(x, G + 13, z, PLANK)
            for y in range(G + 14, G + 18): v.set(x, y, z, AIR)


def underground(v):
    cells, (ex, ez), (ox, oz), (ax, az) = maze()
    for x in range(MX, MX + 2 * MW + 1):
        for z in range(MZ, MZ + 2 * MD + 1):
            v.set(x, 3, z, (LIMEB if (x * 3 + z) % 8 else LIME) if (x, z) in cells else rock(x, 3, z))
            for y in range(4, 7):
                v.set(x, y, z, AIR if (x, z) in cells else (C + 'cut_dripstone' if (x + z + y) % 7 == 0 else DEEP))
            v.set(x, 7, z, DEEP)
    for x, z in sorted(cells):
        if rnd('lamp', x, z) > .93: v.set(x, 6, z, SOUL % 'true')
    # the archive: the journals and the plans, at the end of the longest way
    for x in range(ax - 1, ax + 2):
        for z in range(az - 1, az + 2):
            v.set(x, 3, z, PLANK)
            for y in range(4, 7): v.set(x, y, z, AIR)
    v.chest(ax - 1, 4, az - 1, 'south', 'bks_citadel_archive')
    v.set(ax + 1, 4, az - 1, MC + 'bookshelf'); v.set(ax + 1, 5, az - 1, MC + 'bookshelf')
    v.set(ax, 4, az - 1, MC + 'lectern[facing=south,has_book=false,powered=false]')
    v.set(ax, 6, az, SOUL % 'true')
    # the way down, behind the dais: seven steps going north from the floor of the hall to the maze
    for i in range(7):
        z, y = ez + 6 - i, G + 1 - i                             # top step at the hall floor, the last one on the maze floor
        for yy in range(3, y): v.set(ex, yy, z, DEEP)
        v.set(ex, y, z, C + 'cut_deepslate_brick_stairs[facing=south,half=bottom,waterlogged=false]')
        for yy in range(y + 1, y + 4):
            v.set(ex, yy, z, AIR)
        for x in (ex - 1, ex + 1):
            for yy in range(y, min(y + 3, G + 1)): v.put(x, yy, z, DEEP)
    for yy in range(4, 7): v.set(ex, yy, ez, AIR)
    # the one way out: up into the forest, far from the door
    for y in range(4, 7): v.set(ox, y, oz, AIR)
    for i in range(1, 7):
        z, y = oz + i + 1, 3 + i
        v.set(ox, 3, oz + 1, DEEP)
        for yy in range(3, y): v.set(ox, yy, z, DEEP)
        v.set(ox, y, z, C + 'cut_deepslate_brick_stairs[facing=south,half=bottom,waterlogged=false]')
        for yy in range(y + 1, y + 4): v.set(ox, yy, z, AIR)
        for x in (ox - 1, ox + 1):
            for yy in range(3, max(y + 1, G + 1)): v.set(x, yy, z, DEEP)
    for y in range(4, 7): v.set(ox, y, oz + 1, AIR); v.set(ox - 1, y, oz + 1, DEEP); v.set(ox + 1, y, oz + 1, DEEP)
    v.set(ox, 6, oz + 1, AIR)


CIT_TREES = [(2, 39), (11, 43), (14, 38), (17, 45), (21, 40), (34, 41), (36, 45), (44, 39), (46, 44), (50, 40), (52, 46), (9, 37), (49, 34), (5, 30), (3, 17), (52, 20)]


def forest(v):
    for x in range(56):
        for z in range(9, 48):
            d = min(x, 55 - x, 47 - z) + 3 * smooth(x, z, 4, 383) - 1.5
            if d < 0 or (11 <= x <= 44 and z <= 35) or v.b.get((x, G, z)) is not None: continue
            y = G if d >= 2 else G - 1
            ground(v, x, z, y, FARM if d >= 2 and z > 33 and smooth(x, z, 5, 385) > .4 else SAND)
            clear(v, x, x, y + 1, y + 3, z, z) if d >= 2 and v.b.get((x, y + 1, z)) is None else None
    for z in range(36, 48):                                       # the road from the door
        for x in range(26, 30):
            if v.b.get((x, G, z)) in (FARM, SAND): v.set(x, G, z, LIMEB if (x + z * 3) % 7 else SS)
    for x in range(5, 9):                                         # the river and the head of the bridge to Onn
        for z in range(34, 46):
            v.set(x, G - 3, z, rock(x, G - 3, z))
            for y in (G - 2, G - 1): v.set(x, y, z, WATER)
            v.set(x, G, z, AIR)
    for x in range(4, 10):
        for z in (33, 46):
            for y in range(G - 2, G + 1): v.set(x, y, z, LIME)
    for z in range(33, 47):
        for x in (4, 9):
            for y in range(G - 3, G + 1): v.set(x, y, z, LIME)
    for x in range(3, 11):
        for z in (40, 41, 42): v.set(x, G + 1, z, DEEP if 4 <= x <= 9 else C + 'polished_cut_limestone_stairs[facing=%s,half=bottom,waterlogged=false]' % ('east' if x < 5 else 'west'))
        for z in (39, 43):
            if 4 <= x <= 9: v.set(x, G + 1, z, LIMEB); v.set(x, G + 2, z, SWALL)
    for i, (x, z) in enumerate(CIT_TREES):
        if v.b.get((x, G, z)) is None: continue
        v.set(x, G, z, FARM)
        mesquite(v, x, G + 1, z, 4 + i % 3, ('cit', i))
    for x in range(56):
        for z in range(34, 48):
            if v.b.get((x, G, z)) in (FARM, SAND) and v.b.get((x, G + 1, z), AIR) == AIR and rnd('brush', x, z) > .9: v.set(x, G + 1, z, MC + 'dead_bush')


def citadel():
    v = V()
    keep(v); wall(v); forest(v)
    hall(v); upstairs(v); underground(v)
    ox, oz = maze()[2]
    for x in (ox - 1, ox, ox + 1):                                # the mouth of the way out stays open
        for y in range(G + 1, G + 4):
            if v.b.get((x, y, oz + 8)) not in (None, AIR): v.set(x, y, oz + 8, AIR)
    mark(v, 27, G + 2, 24, 'bks_heart', 'bks_heart_citadel')
    mark(v, 30, G + 2, 20, 'bks_commander')
    for x, y, z in ((23, G + 1, 39), (32, G + 1, 39), (24, G + 2, 26), (31, G + 2, 26), (23, G + 2, 18), (32, G + 2, 22)): mark(v, x, y, z, 'bks_speaker')
    for x, y, z in ((24, G + 14, 19), (32, G + 14, 24)): mark(v, x, y, z, 'bks_speaker')
    mark(v, 15, G + 1, 41, 'bks_wolf'); mark(v, 47, G + 1, 42, 'bks_wolf')
    apron(v, PAD, G, lambda x, z: G, 421, mounds=lambda x, z: not (23 <= x <= 33 and z > 36))    # the road stays open
    settle(v)
    return v


BUILDS = {'bks_shuloch': shuloch, 'bks_goygoa': goygoa, 'bks_citadel': citadel}

if __name__ == '__main__':
    write(BUILDS)
    for name in BUILDS: unsweep(name)
