"""Sietch Tabr (file `sietch_tabr.nbt`): from outside only a banded cliff with a dark slit and a watch ledge.
Inside: a low entry with two turns, a lock of two doors, the great hall with its galleries, the closed cistern of
tools/place_waterworks.py, the rite hall with the prayer wall, the school, Chani's laboratory, the funeral still,
Stilgar's quarters and, hidden in a hollow of the summit, the windtrap.
Usage: python -X utf8 tools/place_tabr.py [outdir]
x east, z south (the cliff face looks south). Floor layer y 7 (feet 8): the seven layers under it are buried.
The floor layer replaces the top of the ground (tools/gen_structures.py, GROUND -8)."""
import os, sys, zlib
import structlib
import place_waterworks as W
from place_waterworks import C, CD, AIR, ROCK, CUT, BRICK, POL, LAYER, SCORIA, DRIP, PILLAR, WALL, GLOBE, CASING, TANK, stair, pipe, door
from voxkit import V

NAME = 'sietch_tabr'
F, H = 7, 8            # floor block and feet of the ground level
U, UF = 12, 13         # floor block and feet of the galleries
RAIL = CD + 'copper_catwalk_railing'
SEAT = C + 'brown_seat'
LAD = C + 'copper_ladder[facing=%s,waterlogged=false]'
CARPET = 'minecraft:%s_carpet'
# beds of the cliff, from the foot upwards, repeated: massive pale stone, a rare dressed or layered course
BEDS = [ROCK] * 6 + [CUT] + [ROCK] * 8 + [LAYER]
Z1 = 57                                     # the face of the rock around the entry
# inside: the floor, the foot of the walls and the vault are each of another stone than the walls
FLOOR, SKIRT, ROOF = C + 'polished_cut_tuff', C + 'cut_tuff_bricks', C + 'cut_deepslate_bricks'
CUSHION = 'interiors:%s_cushion'
POT = 'minecraft:decorated_pot[cracked=false,facing=%s,waterlogged=false]'
LIGHT = 'minecraft:ochre_froglight[axis=y]'
CANDLE = 'minecraft:candle[candles=3,lit=true]'
BARREL, VAULT = 'minecraft:barrel[facing=up,open=false]', C + 'item_vault[axis=%s,large=false]'
# the foot of the rock seen from above: buttresses, inlets and cut corners, nothing square
FOOT = [(-4, -12), (10, -10), (16, -13), (27, -8), (31, 2), (29, 12), (36, 20), (40, 30), (37, 38), (41, 46), (35, 53), (31, 60),
        (25, 62), (23, 57.4), (9, 57.4), (7, 52), (1, 50), (-4, 59), (-10, 57), (-12, 50), (-19, 46), (-20, 36), (-15, 27),
        (-18, 18), (-11, 11), (-12, 0)]
# the masses that rise from the base: (x, z, radius x, radius z, top)
MASSES = [(-4, 21, 12, 16, 36), (-7, 17, 6, 8, 43), (31, 43, 8, 12, 27), (17, 0, 12, 11, 29), (11, 53, 9, 8, 33), (10, 37, 14, 11, 27)]
# (x1, z1, x2, z2, half width, floor): gullies that part the masses
GULLIES = [(25, 66, 20, 41, 1.6, 17), (-22, 34, -9, 29, 1.3, 16), (38, 22, 22, 24, 1.8, 18), (-2, -18, 5, 4, 1.2, 18), (46, 14, 31, 17, 1.6, 15), (46, 33, 34, 31, 1.3, 19)]


def rnd(*k): return zlib.crc32(repr(k).encode()) / 0xffffffff


def smooth(x, z, step, seed):
    i, j = x // step, z // step; u, w = (x % step) / step, (z % step) / step
    a = rnd(seed, i, j) * (1 - u) + rnd(seed, i + 1, j) * u
    b = rnd(seed, i, j + 1) * (1 - u) + rnd(seed, i + 1, j + 1) * u
    return a * (1 - w) + b * w


# everything that is hollowed: (x1, x2, y1, y2, z1, z2), inside measures
HALL = (0, 20, H, 18 - 1, 30, 44)
RITES = (-12, -3, H, 11 - 1, 30, 44)
SCHOOL = (-12, -3, UF, 17 - 1, 30, 44)
LAB = (23, 32, H, 11 - 1, 30, 36)
STILL = (23, 32, H, 11 - 1, 38, 44)
QUARTERS = (23, 32, UF, 17 - 1, 30, 44)
TRAP = (2, 18, 20, 40, 31, 42)          # open to the sky
LOCK = (9, 11, H, H + 2, 46, 49)


def inside(x, z):
    """How far (x, z) lies inside the foot of the rock, negative outside; the outline is bent, except around the entry."""
    k = 0 if 4 <= x <= 25 and z >= 46 else 1
    px = x + k * ((smooth(x, z, 6, 21) - .5) * 5 + (smooth(x, z, 3, 22) - .5))
    pz = z + k * ((smooth(x, z, 6, 23) - .5) * 5 + (smooth(x, z, 3, 24) - .5))
    far, odd = 1e9, False
    for (ax, az), (bx, bz) in zip(FOOT, FOOT[1:] + FOOT[:1]):
        dx, dz = bx - ax, bz - az
        t = max(0, min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)))
        far = min(far, ((px - ax - t * dx) ** 2 + (pz - az - t * dz) ** 2) ** .5)
        if (az > pz) != (bz > pz) and px < ax + (pz - az) / dz * dx: odd = not odd
    return far if odd else -far


def height(x, z):
    """Top block of the rock over the column (x, z), -1 outside: sheer faces, broken by ledges."""
    d = inside(x, z)
    if d < 0: return -1
    tilt = (smooth(x, z, 9, 3) - .5) * 4
    h = 21 + tilt
    if d < 1.2 + 3 * smooth(x, z, 7, 4) and not (4 <= x <= 25 and z >= 46): h = 10 + 9 * smooth(x, z, 11, 6) + tilt / 2
    for i, (cx, cz, rx, rz, top) in enumerate(MASSES):
        r = (((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2) ** .5 + (smooth(x, z, 6, 30 + i) - .5) * .5 + (smooth(x, z, 3, 40 + i) - .5) * .25
        if r <= 1: h = max(h, top + tilt + ((x - cx) * (-.3 if i == 4 else .25) if i in (2, 3, 4) else 0))
        elif r <= 1.3 and smooth(x, z, 9, 50 + i) > .45: h = max(h, (top + 21) / 2 + tilt)          # a ledge half way up
    for ax, az, bx, bz, w, low in GULLIES:
        dx, dz = bx - ax, bz - az
        t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
        side = ((x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2) ** .5 + (smooth(x, z, 4, 90) - .5) * 1.6
        if side < w * (1 - .4 * t): h = min(h, low + 6 * t + tilt)
    # never less than two blocks of roof over a room
    for a, b, _, y2, c, e in (RITES, SCHOOL, LAB, STILL, QUARTERS, HALL, (-5, 25, 0, 15, -5, 28)):
        if a - 2 <= x <= b + 2 and c - 2 <= z <= e + 2: h = max(h, y2 + 3 + int(2 * smooth(x, z, 5, 8)))
    return int(h)


def rubble(x, z):
    """Height over the sand of the fallen stones around the foot, 0 where there are none."""
    d = inside(x, z)
    if not -5.5 < d < 0 or (6 <= x <= 21 and z > 52): return 0
    return max(0, int((4.2 + d) * .8 + (smooth(x, z, 4, 61) - .5) * 4))


def settle(v):
    """Take away the few stones the wear and the overhang leave with nothing to hold them."""
    seen = {k for k in v.b if k[1] == 0}; todo = list(seen)
    while todo:
        x, y, z = todo.pop()
        for q in ((x + 1, y, z), (x - 1, y, z), (x, y + 1, z), (x, y - 1, z), (x, y, z + 1), (x, y, z - 1)):
            if q in v.b and q not in seen: seen.add(q); todo.append(q)
    for k in [k for k in v.b if k not in seen]: v.rm(*k)


def mountain(v):
    for x in range(-28, 49):
        for z in range(-20, 69):
            h = height(x, z)
            if h < 0:
                n = rubble(x, z)
                if not n: continue
                for y in range(0, F + 1): v.set(x, y, z, ROCK)
                for y in range(F + 1, F + n + 1):
                    loose = y == F + n and smooth(x, z, 5, 62) > .38      # sand blown over whole stretches
                    v.set(x, y, z, 'dunemm:rocksand' if loose else ROCK)
                continue
            for y in range(0, h + 1):
                if y <= F: st = ROCK
                else:
                    st = BEDS[(y + int((x + .4 * z + 40) // 26)) % len(BEDS)]
                    if y == h: st = 'dunemm:rocksand' if smooth(x, z, 8, 71) + .3 * smooth(x, z, 3, 72) > .98 else ROCK
                v.set(x, y, z, st)
    settle(v)
    for (x, y, z), st in list(v.b.items()):
        if st == 'dunemm:rocksand' and (x, y - 1, z) not in v.b: v.set(x, y, z, ROCK)


def air(v, box):
    x1, x2, y1, y2, z1, z2 = box
    for x in range(x1, x2 + 1):
        for y in range(y1, y2 + 1):
            for z in range(z1, z2 + 1): v.set(x, y, z, AIR)


def room(v, box, floor=FLOOR, foot=SKIRT, wall=ROCK, ceil=ROOF):
    """A room cut in the rock: rough walls that close in towards the vault, rounded corners."""
    x1, x2, y1, y2, z1, z2 = box
    for x in range(x1 - 1, x2 + 2):
        for z in range(z1 - 1, z2 + 2):
            inside = x1 <= x <= x2 and z1 <= z <= z2
            if inside:
                v.set(x, y1 - 1, z, floor)
                v.set(x, y2 + 1, z, ceil)
                for y in range(y1, y2 + 1): v.set(x, y, z, AIR)
            else:
                for y in range(y1, y2 + 1): v.set(x, y, z, foot if y == y1 else wall)
    # the rock that the chisel has left: under the vault, and in the corners
    for x in range(x1, x2 + 1):
        for z in range(z1, z2 + 1):
            side = 'west' if x == x1 else 'east' if x == x2 else 'north' if z == z1 else 'south' if z == z2 else None
            if not side: continue
            if x in (x1, x2) and z in (z1, z2):
                for y in range(y1, y2 + 1): v.set(x, y, z, ROCK)
                continue
            if rnd('rough', x, y2, z) < .6: v.set(x, y2, z, stair(C + 'cut_ochrum', side, 'top'))
            if y2 - y1 > 5:
                if rnd('rough', x, y2 - 1, z) < .35: v.set(x, y2, z, ROCK); v.set(x, y2 - 1, z, stair(C + 'cut_ochrum', side, 'top'))
    for x in (x1, x2):
        for z in (z1, z2):
            dx, dz = 1 if x == x1 else -1, 1 if z == z1 else -1
            v.set(x + dx, y2, z, ROCK); v.set(x, y2, z + dz, ROCK)


def hang(v, x, y, z, colour, facing):
    """A hanging: a long cloth on its rod, in front of the wall."""
    v.set(x, y, z, f'minecraft:{colour}_wall_banner[facing={facing}]')


def jars(v, cells):
    for i, (x, y, z) in enumerate(cells):
        v.set(x, y, z, POT % ('north', 'east', 'south', 'west')[i % 4])


def great_hall(v):
    room(v, HALL)
    # the way into the rock: chevrons of the floor towards the cistern
    for z in range(30, 45):
        for x in range(0, 21):
            d = abs(x - 10)
            v.set(x, F, z, SKIRT if (z + d) % 5 == 0 and d < 7 else FLOOR if d < 7 else C + 'cut_dripstone')
    # galleries west, east and north; their parapet; light under them
    for z in range(30, 45):
        for x in range(0, 21):
            if not (x <= 2 or x >= 18 or z <= 32): continue
            v.set(x, U, z, C + 'cut_dripstone')
            edge = (x == 2 and z > 32) or (x == 18 and z > 32) or (z == 32 and 2 <= x <= 18)
            if edge and z != 39: v.set(x, UF, z, WALL)
    for x, z in ((1, 34), (1, 42), (19, 34), (19, 42)): v.set(x, U - 1, z, GLOBE)
    # pillars that carry the galleries, up to the vault
    for x in (3, 17):
        for z in (33, 37):
            for y in range(H, 18): v.set(x, y, z, PILLAR)
    for x in (2, 18):
        for y in range(H, U): v.set(x, y, 44, PILLAR)
    # the two stairs, rising northward to the galleries
    for x in (3, 17):
        for i in range(5):
            z = 43 - i
            for y in range(H, H + i): v.set(x, y, z, ROCK)
            v.set(x, H + i, z, stair(C + 'cut_ochrum_brick', 'north'))
    # vault: ribs across, globes on their suspensors
    for z in (33, 37, 41):
        for x in range(0, 21):
            v.set(x, 17, z, C + 'cut_ochrum_brick_slab[type=top]' if 3 < x < 17 else BRICK)
    for x, z in ((1, 31), (19, 31), (1, 43), (19, 43)): v.set(x, 16, z, GLOBE)
    # the hangings, two cloths side by side: under the vault and behind the galleries
    for z, c in ((34, 'brown'), (35, 'orange'), (36, 'brown'), (39, 'brown'), (40, 'orange'), (41, 'brown')):
        hang(v, 0, 16, z, c, 'east'); hang(v, 20, 16, z, c, 'west')
        hang(v, 0, 10, z, c, 'east'); hang(v, 20, 10, z, c, 'west')
    for x, c in ((4, 'orange'), (5, 'red'), (6, 'orange'), (8, 'brown'), (9, 'orange'), (10, 'red'), (11, 'orange'), (12, 'brown'), (14, 'orange'), (15, 'red'), (16, 'orange')):
        hang(v, x, 16, 44, c, 'north')
    # the screen of the north wall: a grid of small deep windows full of light, narrower towards the vault
    for y in range(H, 18):
        i = 3 + (y - H) // 3
        for x in range(i, 21 - i):
            if y < H + 4 and 8 <= x <= 12: continue             # the way to the cistern
            v.set(x, y, 29, LIGHT if x % 3 and (y - H) % 3 != 2 else C + 'cut_ochrum_bricks')
    # the light that falls from the top of the vault, and the pale round it makes on the floor
    for x in range(9, 12):
        for z in range(37, 40): v.set(x, 18, z, AIR); v.set(x, 19, z, LIGHT)
    for x in range(7, 14):
        for z in range(35, 42):
            if (x - 10) ** 2 + (z - 38) ** 2 <= 10: v.set(x, F, z, 'minecraft:smooth_sandstone')
    # the place of the naib, against the north wall, and the carpets of the council
    for x in range(13, 17):
        for z in (30, 31): v.set(x, H, z, C + 'cut_ochrum_brick_slab[type=bottom]' if x in (13, 16) else CUT)
    v.set(14, H + 1, 30, SEAT)
    for x in range(12, 17):
        for z in range(33, 38):
            if (x + z) % 2 == 0 and not v.get(x, H, z) != AIR: v.set(x, H, z, CARPET % ('brown' if x % 2 else 'gray'))
    for x, z in ((5, 33), (6, 33), (7, 33), (5, 36), (6, 36), (7, 36)): v.set(x, H, z, SEAT)
    v.set(6, H, 34, C + 'copper_casing'); v.set(6, H, 35, C + 'copper_casing')   # the table of the briefings
    v.set(6, H + 1, 34, CARPET % 'white'); v.set(6, H + 1, 35, CARPET % 'white')
    for x in (19, 1): v.set(x, H, 31, TANK)
    # cushions of the council, the jars and the stores along the walls
    for x, z, c in ((12, 32, 'brown'), (14, 32, 'brown'), (16, 33, 'brown'), (16, 35, 'brown'), (16, 37, 'brown'), (12, 39, 'brown'), (14, 39, 'brown'),
                    (4, 33, 'brown'), (4, 36, 'brown'), (8, 33, 'brown'), (8, 36, 'brown')):
        v.set(x, H, z, CUSHION % c)
    jars(v, [(0, H, 34), (0, H, 35), (20, H, 42), (20, H, 43), (20, H, 31), (7, H, 30), (8, H, 30)])
    for x, y, z in ((0, H, 39), (0, H, 40), (0, H + 1, 39), (20, H, 36), (20, H, 37), (20, H + 1, 37)): v.set(x, y, z, BARREL)


def low_niche(v):
    """South of the rite hall: a low recess, white cloths and one hidden light, where a few sit close."""
    for x in range(-9, -4):
        for z in (45, 46):
            v.set(x, F, z, FLOOR)
            for y in (H, H + 1): v.set(x, y, z, AIR)
            v.set(x, H + 2, z, ROCK)
            v.set(x, H, z, CARPET % 'white')
    for x, c in ((-9, 'brown'), (-5, 'brown')): v.set(x, H, 46, CUSHION % c)
    v.set(-7, H + 1, 46, 'dune:glowglobe')


def octagon(v):
    """The floor of the rite hall: an eight-sided round with its spokes."""
    cx, cz = -8, 37
    for x in range(-12, -2):
        for z in range(30, 45):
            dx, dz = abs(x - cx), abs(z - cz)
            r = max(dx, dz, (dx + dz) * .7)
            if r <= 4.6: v.set(x, F, z, C + 'cut_scoria_bricks' if r > 3.6 or dx == 0 or dz == 0 or dx == dz else CUT)


def cistern_dark(v):
    """The water of the dead as in the film: a dim vault, stone ledges one above the water, candles on the rim."""
    for y in (12, 13, 14):
        for i in range(-1, 22):
            for x, z in ((i, -1), (i, 21), (-1, i), (21, i)):
                if v.get(x, y, z) != AIR and '_door' not in v.get(x, y, z): v.set(x, y, z, ROOF)
    for i in range(1, 20):
        for x, z in ((i, 0), (i, 20), (0, i), (20, i)):
            if v.get(x, 11, z) == AIR: v.set(x, 11, z, C + 'cut_ochrum_brick_slab[type=top]')
    for x, z in ((5, 3), (8, 3), (12, 3), (15, 3), (5, 17), (8, 17), (12, 17), (15, 17), (3, 6), (3, 10), (3, 14), (17, 6), (17, 10), (17, 14)):
        if v.get(x, H, z) == AIR: v.set(x, H, z, CANDLE)


def inner(name):
    """Inside the rock the stone is dark: scoria for the walls, tuff for the dressed courses and the pillars."""
    if name == ROCK: return C + 'cut_scoria'
    stone = 'tuff' if 'brick' in name or 'pillar' in name else 'scoria'
    return name.replace('ochrum', stone).replace('dripstone', stone)


def palette(v):
    """The film's stone: outside pale walls with rosy streaks running down them, inside a dim grey-brown rock.
    A block is inside when it touches a hollow of the rooms (roofed, within their walls)."""
    top = {}
    for (x, y, z), st in v.b.items():
        if st != AIR: top[x, z] = max(y, top.get((x, z), y))
    air = {(x, y, z) for (x, y, z), st in v.b.items() if st == AIR and y < 20 and top.get((x, z), y) > y
           and ((-13 <= x <= 33 and -1 <= z <= 49) or (9 <= x <= 14 and 49 < z <= Z1 and y <= H + 1))}
    for (x, y, z), st in list(v.b.items()):
        if 'ochrum' not in st and not st.startswith(C + 'cut_dripstone'): continue
        name, sep, props = st.partition('[')
        if any((x + a, y + b, z + c) in air for a in (-1, 0, 1) for b in (-1, 0, 1) for c in (-1, 0, 1)):
            v.set(x, y, z, inner(name) + sep + props)
        elif st in (ROCK, C + 'cut_dripstone') and y > F and smooth(x, z, 4, 91) + .5 * smooth(x, z, 2, 92) > .98:
            v.set(x, y, z, 'minecraft:white_terracotta')
        else:
            v.set(x, y, z, st.replace('ochrum', 'limestone').replace('dripstone', 'limestone'))


def brow(v):
    """The long overhang of the cliff with the shadow under it, and a second shelf on the east flank."""
    for x in range(-12, 33):
        front = [z for z in range(40, 66) if v.get(x, 20, z) not in (None, AIR)]
        if not front or x == 13 or x == 14: continue
        d = int(2 + 3 * max(0, 1 - abs(x - 10) / 13) + smooth(x, 0, 7, 81))     # deepest over the mouth
        top = 22 + int(smooth(x, 0, 7, 83) * 2.4)              # the lip rises and falls, never a ruled line
        for y in (top - 1, top):                              # one ledge, not a stair of dark steps
            for z in range(max(front) + 1, max(front) + 1 + d):
                v.set(x, y, z, CUT if y == top else ROCK)
    for x in range(-1, 10):
        for y in range(F + 2, 17):
            front = [z for z in range(40, 66) if v.get(x, y, z) not in (None, AIR)]
            if not front: continue
            d = 3 if 0 < x < 8 and F + 3 < y < 15 else 2 if -1 < x < 9 and y < 16 else 1
            for z in range(max(front), max(front) - d, -1): v.rm(x, y, z)
    for z in range(2, 42):
        front = [x for x in range(20, 52) if v.get(x, 15, z) not in (None, AIR)]
        if not front: continue
        d = int(1 + smooth(z, 0, 5, 82) * 4)
        for y in (15, 16):
            for x in range(max(front) + 1, max(front) + 1 + min(d, 3)): v.set(x, y, z, ROCK)


def entry(v):
    """From the cliff: two cells wide and two high, two turns, then the lock of two doors and the hall."""
    low = [(x, z) for x in (13, 14) for z in range(54, Z1 + 1)] + [(x, z) for x in range(9, 15) for z in (52, 53)] + [(x, 51) for x in range(9, 12)]
    for x, z in low:
        v.set(x, F, z, POL)
        for y in (H, H + 1): v.set(x, y, z, AIR)
        v.set(x, H + 2, z, BRICK)
    for x, z in ((9, 53), (14, 54)): v.set(x, H + 1, z, GLOBE)
    room(v, LOCK, floor=BRICK)
    for x in (10,):
        v.set(x, H + 2, 50, BRICK)
        door(v, x, H, 50, 'south')
        v.set(x, H + 2, 45, BRICK)
        door(v, x, H, 45, 'south')
    for x in (9, 11):
        for y in (H, H + 1): v.set(x, y, 50, CUT); v.set(x, y, 45, CUT)
    v.set(9, H + 1, 48, GLOBE); v.set(11, H + 1, 47, GLOBE)
    v.set(11, H, 49, C + 'fluid_tank[bottom=true,shape=window,top=true]')   # the water of those who come in
    # the slit over the entry: a leaning cleft of changing width between two lips, closed behind
    for y in range(H + 2, 27):
        w = 1 if y > 22 or y == H + 2 else 3 if smooth(y, 0, 4, 31) > .55 else 2
        x0 = int(12.4 + (y - 10) * .2 + (smooth(y, 0, 3, 32) - .5) * 1.6 - (w - 2) / 2)
        for x in range(x0, x0 + w):
            for z in range(55, Z1 + 1): v.set(x, y, z, AIR)
            v.set(x, y, 54, DRIP)
        for side, x in enumerate((x0 - 1, x0 + w)):
            out = smooth(y, side * 9, 3, 33)
            if out > .28 and not (x >= 16 and U <= y <= UF + 2):
                for z in range(Z1 + 1, Z1 + (3 if out > .62 else 2)): v.set(x, y, z, ROCK)
    for x in range(12, 19):
        if rnd('lintel', x) > .3: v.set(x, 27, Z1 + 1, ROCK)


def watch(v):
    """From the east gallery through the rock to a ledge of the cliff."""
    for x in (18, 19):
        for z in range(45, Z1 + 1):
            v.set(x, U, z, CUT)
            for y in (UF, UF + 1): v.set(x, y, z, AIR)
            v.set(x, UF + 2, z, BRICK)
    for z in (48, 53): v.set(19, UF + 1, z, GLOBE)
    for x in range(16, 23):
        for z in (Z1 + 1, Z1 + 2):
            if z == Z1 + 2 and x in (16, 22): continue
            v.set(x, U, z, SCORIA if x % 2 else ROCK)
            if z == Z1 + 2 or x in (16, 22): v.set(x, UF, z, WALL if x % 3 else C + 'cut_ochrum_brick_slab[type=bottom]')
        for y in (UF, UF + 1):
            if 17 <= x <= 21: v.set(x, y, Z1, AIR)
    for x in range(17, 22):
        v.set(x, U, Z1, CUT)
        v.set(x, UF + 2, Z1, C + 'cut_ochrum_brick_slab[type=top]')
    for x in range(17, 22): v.set(x, U - 1, Z1 + 1, stair(C + 'cut_ochrum_brick', 'north', 'top'))


def rites(v):
    room(v, RITES)
    x1, x2, _, _, z1, z2 = RITES
    # the prayer wall: the whole west side, courses of cut stone and pillars, a low ledge for the offerings
    for z in range(z1, z2 + 1):
        for y in range(H, H + 3):
            v.set(x1 - 1, y, z, PILLAR if (z - z1) % 3 == 0 else (SCORIA if y == H + 1 else LAYER))
        if (z - z1) % 3: v.set(x1, H, z, C + 'cut_ochrum_brick_slab[type=bottom]')
    for z in (z1 + 1, z1 + 4, z1 + 10, z2 - 1): v.set(x1, H + 1, z, GLOBE)
    for z in range(z1 + 3, z2 - 2, 2):
        for x in (x1 + 3, x1 + 5): v.set(x, H, z, CARPET % 'brown')
    # the basin of the rite, dry: water is given, never shown
    for x, z in ((-6, 36), (-6, 37), (-6, 38)): v.set(x, H, z, C + 'item_drain')
    v.set(-6, H, 35, PILLAR); v.set(-6, H + 1, 35, GLOBE); v.set(-6, H, 39, PILLAR); v.set(-6, H + 1, 39, GLOBE)
    for x, z in ((-8, 31), (-4, 43), (-10, 43)): v.set(x, H + 2, z, GLOBE)
    # door from the great hall
    for z, c in ((32, 'brown'), (33, 'orange'), (34, 'brown'), (41, 'brown'), (42, 'orange'), (43, 'brown')): hang(v, x2, H + 2, z, c, 'west')
    for x, c in ((-10, 'brown'), (-9, 'red'), (-8, 'orange'), (-7, 'red'), (-6, 'brown')): hang(v, x, H + 2, z1, c, 'south')
    for z in range(z1 + 3, z2 - 2, 3):
        for x in (x1 + 3, x1 + 5): v.set(x, H, z, CUSHION % ('brown' if (z - z1) % 2 else 'orange'))
    jars(v, [(x1, H + 1, z1 + 2), (x1 + 1, H, z2), (x1 + 2, H, z2), (x1, H + 1, z2 - 4), (x2, H, z1 + 1), (x2, H, z2 - 1)])
    for z in (37, 38):
        v.set(-2, F, z, POL); v.set(-1, F, z, POL)
        for y in (H, H + 1, H + 2): v.set(-2, y, z, AIR); v.set(-1, y, z, AIR)


def school(v):
    room(v, SCHOOL, floor=SKIRT)
    x1, x2, _, _, z1, z2 = SCHOOL
    for x in range(x1 + 2, x2 - 1):   # the board on the south wall
        for y in (UF + 1, UF + 2): v.set(x, y, z2 + 1, C + 'cut_scoria')
    for z in range(z1 + 3, z2 - 4, 3):
        for x in (x1 + 2, x1 + 3, x2 - 3, x2 - 2): v.set(x, UF, z, SEAT)
        for x in (x1 + 2, x1 + 3, x2 - 3, x2 - 2): v.set(x, UF, z + 1, C + 'copper_shingle_slab[type=bottom,waterlogged=false]')
    v.set(x1 + 4, UF, z2 - 1, C + 'copper_casing'); v.set(x1 + 5, UF, z2 - 1, C + 'copper_casing')
    v.set(x1 + 4, UF + 1, z2 - 1, CARPET % 'white')
    for x, z in ((x1 + 1, z1 + 1), (x2 - 1, z1 + 1), (x1 + 1, z2 - 1), (x2 - 1, z2 - 1), (x1 + 4, z1 + 6)): v.set(x, UF + 3, z, GLOBE)
    for z, c in ((34, 'brown'), (35, 'orange'), (36, 'brown')): hang(v, SCHOOL[0], UF + 2, z, c, 'east')
    jars(v, [(SCHOOL[0], UF, 41), (SCHOOL[0] + 1, UF, 30)])
    for z in (33, 34):   # door from the west gallery
        v.set(-2, U, z, POL); v.set(-1, U, z, POL)
        for y in (UF, UF + 1, UF + 2): v.set(-2, y, z, AIR); v.set(-1, y, z, AIR)


def laboratory(v):
    room(v, LAB)
    x1, x2, _, _, z1, z2 = LAB
    for x in range(x1 + 1, x2, 2):   # the beds of the plants along the north wall
        v.set(x, H, z1, 'minecraft:coarse_dirt'); v.set(x, H + 1, z1, 'minecraft:dead_bush')
        v.set(x + 1, H, z1, C + 'copper_casing')
    for x, st in ((x1 + 2, C + 'basin[facing=down]'), (x1 + 3, C + 'depot'), (x1 + 4, C + 'item_drain')): v.set(x, H, z1 + 3, st)
    for y in (H, H + 1): v.set(x2, y, z1 + 3, C + f'fluid_tank[bottom={str(y == H).lower()},shape=window,top={str(y == H + 1).lower()}]')
    v.chest(x2, H, z2 - 1, 'west', 'station')
    v.set(x1 + 1, H, z2, C + 'brown_toolbox[facing=north,waterlogged=false]')
    for x, z in ((x1 + 2, z1 + 2), (x2 - 2, z1 + 4), (x1 + 4, z2)): v.set(x, H + 2, z, GLOBE)
    for z in (33, 34):
        v.set(21, F, z, POL); v.set(22, F, z, POL)
        for y in (H, H + 1, H + 2): v.set(21, y, z, AIR); v.set(22, y, z, AIR)


def still(v):
    """The funeral still: a slab, the press over it, the tanks that keep the water of the tribe."""
    room(v, STILL, floor=SKIRT, wall=C + 'cut_scoria')
    x1, x2, _, _, z1, z2 = STILL
    for x in (27, 28, 29): v.set(x, H, 41, C + 'copper_shingle_slab[type=bottom,waterlogged=false]')
    v.set(30, H, 41, CASING); v.set(30, H + 1, 41, pipe('down', 'east'))
    v.set(31, H + 1, 41, pipe('west', 'east'))
    for y in (H, H + 1, H + 2): v.set(x2, y, 41, C + f'fluid_tank[bottom={str(y == H).lower()},shape=window,top={str(y == H + 2).lower()}]')
    v.set(31, H, 41, CASING)
    for z in (z1, z2):
        v.set(x2, H, z, TANK); v.set(x2 - 1, H, z, TANK)
    v.set(x1 + 2, H, z2, CD + 'copper_hull')
    for x, z in ((x1 + 1, z1 + 1), (x2 - 2, z2), (x2 - 2, z1)): v.set(x, H + 2, z, GLOBE)
    for z in (40, 41):
        v.set(21, F, z, POL); v.set(22, F, z, POL)
        for y in (H, H + 1, H + 2): v.set(21, y, z, AIR); v.set(22, y, z, AIR)


def quarters(v):
    room(v, QUARTERS)
    x1, x2, _, _, z1, z2 = QUARTERS
    # a screen of stone between the room of audience and the room of sleep
    for x in range(x1, x2 + 1):
        if x in (26, 27): continue
        for y in (UF, UF + 1, UF + 2, UF + 3): v.set(x, y, 37, PILLAR if x in (25, 28) else CUT)
    for x in range(x1 + 2, x2 - 1):
        for z in range(z1 + 1, z1 + 6): v.set(x, UF, z, CARPET % ('brown' if (x + z) % 2 else 'orange'))
    v.set(27, UF, 33, C + 'copper_casing'); v.set(27, UF + 1, 33, CARPET % 'white')
    for x, z in ((27, 31), (25, 33), (29, 33), (27, 35)): v.set(x, UF, z, SEAT)
    for x in (31, 30):   # the bed
        v.set(x, UF, 43, f'minecraft:brown_bed[facing=east,occupied=false,part={"head" if x == 31 else "foot"}]')
    v.chest(x2, UF, 40, 'west', 'sietch')
    v.set(x1, UF, 43, C + 'brown_toolbox[facing=east,waterlogged=false]')
    for x, c in ((24, 'brown'), (25, 'orange'), (26, 'red'), (27, 'orange'), (28, 'red'), (29, 'orange'), (30, 'brown')): hang(v, x, UF + 3, z1, c, 'south')
    for z, c in ((31, 'brown'), (32, 'orange'), (35, 'orange'), (36, 'brown'), (39, 'brown'), (40, 'red'), (41, 'brown')): hang(v, x2, UF + 3, z, c, 'west')
    for x, c in ((24, 'red'), (25, 'orange'), (29, 'orange'), (30, 'red')): hang(v, x, UF + 2, 38, c, 'south')
    for z, c in ((39, 'brown'), (40, 'orange'), (41, 'brown')): hang(v, x1, UF + 3, z, c, 'east')
    # seats on the floor and cushions around the low table
    for x, z, f in ((26, 33, 'east'), (28, 33, 'west')): v.set(x, UF, z, f'interiors:brown_floor_chair[armrests=none,cropped_back=false,facing={f}]')
    for x, z, c in ((27, 32, 'red'), (27, 34, 'orange'), (25, 31, 'brown'), (29, 31, 'brown'), (25, 35, 'orange'), (29, 35, 'red'),
                    (28, 43, 'red'), (28, 42, 'orange'), (26, 42, 'brown')):
        v.set(x, UF, z, CUSHION % c)
    for x in range(26, 30):
        for z in range(40, 43):
            if v.get(x, UF, z) == AIR: v.set(x, UF, z, CARPET % ('red' if x in (27, 28) and z == 41 else 'brown'))
    jars(v, [(x2, UF, 30), (x2, UF, 31), (x1, UF, 30), (x2, UF, 36), (29, UF, 44), (24, UF, 44), (x1, UF, 35)])
    for x, y, z in ((x2, UF, 42), (x2, UF, 43), (x2, UF + 1, 43), (x1, UF, 39), (x1, UF, 40), (x1, UF + 1, 39)): v.set(x, y, z, BARREL)
    v.set(x1, UF, 41, VAULT % 'z')
    for x, z in ((x1 + 1, z1 + 1), (x2 - 1, z1 + 1), (x1 + 1, z2 - 1), (x2 - 1, z2 - 2), (x2 - 1, 36)): v.set(x, UF + 3, z, GLOBE)
    for z in (33, 34):   # door from the east gallery
        v.set(21, U, z, POL); v.set(22, U, z, POL)
        for y in (UF, UF + 1, UF + 2): v.set(21, y, z, AIR); v.set(22, y, z, AIR)


def crevice(x, z, y):
    """Whether the cleft of the windtrap is open at (x, y, z): a slanting irregular gash, wider towards the sky."""
    u, w = (x - 10) * .8 + (z - 37) * .6, (z - 37) * .8 - (x - 10) * .6
    r = (u / 10.5) ** 2 + (w / 5) ** 2 + (smooth(x, z, 4, 81) - .5) * .8 + (rnd('c', x, z) - .5) * .25
    tail = 1 <= x <= 7 and abs(z - (30 + (x - 1) * .9)) <= 1.3
    return tail or r <= 1 + .04 * (y - 20)


def windtrap(v):
    """A cleft of the summit, open to the sky and hidden by its lips: sails over a bearing, the water goes down."""
    y1 = TRAP[2]
    floor = [(x, z) for x in range(-1, 23) for z in range(27, 47) if crevice(x, z, y1)]
    for x in range(-1, 23):
        for z in range(27, 47):
            for y in range(y1, 46):
                if crevice(x, z, y):
                    if y <= height(x, z): v.set(x, y, z, AIR)
    for x, z in floor:
        v.set(x, y1 - 1, z, ROCK)
        for y in range(y1, y1 + 4): v.set(x, y, z, AIR)
    cx, cz = 10, 37
    v.set(cx, y1, cz, CASING)
    v.set(cx, y1 + 1, cz, C + 'windmill_bearing[facing=up]')
    v.set(cx, y1 + 2, cz, CASING); v.set(cx, y1 + 3, cz, CASING)
    for i in range(1, 5):
        for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            v.set(cx + dx * i, y1 + 3, cz + dz * i, C + 'white_sail[facing=up]')
    # condensers against the walls of the cleft and the pipe that takes the water down
    for z in (35, 37, 39):
        row = [x for x, zz in floor if zz == z]
        for x in (min(row), max(row)):
            v.set(x, y1, z, TANK); v.set(x, y1 + 1, z, CD + 'copper_hull')
    for x in range(min(x for x, z in floor if z == 34) + 1, 9): v.set(x, y1, 34, pipe('west', 'east'))
    v.set(9, y1, 34, C + 'fluid_tank[bottom=true,shape=window,top=true]')
    for x, z in ((6, 33), (14, 33), (6, 41), (14, 41), (10, 42), (10, 32), (4, 34), (16, 40)):
        if (x, z) in floor: v.set(x, y1, z, GLOBE)
    # the ladder from the north gallery
    for y in range(UF, y1):
        v.set(1, y, 30, LAD % 'south')
        if y > 17: v.set(1, y, 29, BRICK)
    for y in (y1, y1 + 1, y1 + 2):
        v.set(1, y, 30, AIR); v.set(1, y, 31, AIR); v.set(2, y, 30, AIR)
        v.set(2, y, 31, AIR)
    v.set(1, y1 - 1, 31, ROCK); v.set(2, y1 - 1, 30, ROCK)


def people(v):
    v.mark(14, H + 1, 31, 'fremen', 'fremen_chef')
    for p in ((8, H, 38), (12, H, 38), (-8, H, 40), (-7, UF, 40), (28, H, 34), (27, H, 39), (19, UF, 56), (27, UF, 40)):
        v.mark(*p, 'fremen', 'fremen_g')
    v.chest(0, H, 30, 'south', 'sietch')
    v.chest(-12, H, 44, 'east', 'sietch')


# more light than the rooms of the waterworks and the high vaults give by themselves: (x, y, z) of hanging globes
MORE = [(2, 11, 3), (2, 11, 10), (2, 11, 17), (18, 11, 3), (18, 11, 10), (18, 11, 17), (6, 11, 2), (14, 11, 2), (6, 11, 18), (14, 11, 18),
        (10, 10, 24), (7, 11, 33), (13, 11, 33), (7, 11, 38), (13, 11, 38), (7, 11, 43), (13, 11, 43), (10, 11, 36), (10, 11, 41),
        (-9, 10, 34), (-7, 10, 40), (-5, 10, 33), (-9, 16, 36), (-5, 16, 41), (-9, 16, 41), (-5, 16, 33),
        (27, 16, 33), (27, 16, 40), (30, 16, 34), (10, 22, 32), (5, 22, 37), (15, 22, 37),
        (5, 7, 10), (15, 7, 10), (23, 15, 35), (-1, 10, 37), (0, 10, 0), (2, 11, 1), (-3, 15, 36), (20, 11, 38), (23, 15, 38), (9, 10, 0), (-12, 15, 38),
        (4, 10, 36), (8, 10, 6), (8, 10, 14), (16, 10, 36), (30, 15, 38), (0, 10, 20), (2, 10, 30), (18, 10, 30), (20, 10, 0), (20, 10, 20), (28, 15, 44), (31, 16, 38), (-11, 16, 38), (-12, 16, 39), (30, 15, 39)]


def sietch_tabr():
    v = V()
    mountain(v)
    # the cistern of the waterworks, its outer lock door (z 28) opening on the hall
    c = W.cistern()
    v.b.update(c.b)
    great_hall(v)
    for x in (9, 10, 11):
        v.set(x, F, 29, POL)
        for y in (H, H + 1, H + 2): v.set(x, y, 29, AIR)
    entry(v)
    watch(v)
    rites(v)
    school(v)
    laboratory(v)
    still(v)
    quarters(v)
    windtrap(v)
    octagon(v)
    low_niche(v)
    cistern_dark(v)
    brow(v)
    settle(v)
    palette(v)
    for x, y, z in MORE:
        if v.get(x, y, z) == AIR: v.set(x, y, z, GLOBE)
    people(v)
    return v


if __name__ == '__main__':
    here = os.path.dirname(os.path.abspath(__file__))
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, '..', 'server', 'kubejs', 'data', 'dune', 'structure')
    sietch_tabr().save(NAME)
