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
# beds of the cliff, from the foot upwards, repeated
BEDS = [BRICK, ROCK, ROCK, CUT, LAYER, LAYER, ROCK, DRIP, ROCK, CUT, SCORIA, LAYER, ROCK, ROCK, DRIP, DRIP, CUT, LAYER]
X0, X1, Z0, Z1 = -16, 36, -9, 57          # the mountain; the cliff face is z = 57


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


def height(x, z):
    """Top block of the mountain over the column (x, z)."""
    edge = min(x - X0, X1 - x, z - Z0)
    jag = 2.6 * smooth(x, z, 7, 1) + 1.6 * smooth(x, z, 3, 2)
    h = min(10 + 2.6 * edge, 24 + 4 * smooth(x, z, 13, 3)) + jag - 1
    if z > Z1 - 3: h -= (z - (Z1 - 3)) * 1.2          # the lip of the cliff
    # never less than two blocks of roof over a room, and a rim around the windtrap
    for a, b, _, y2, c, d in (RITES, SCHOOL, LAB, STILL, QUARTERS, HALL, (-5, 25, 0, 15, -5, 28)):
        if a - 2 <= x <= b + 2 and c - 2 <= z <= d + 2: h = max(h, y2 + 4)
    if TRAP[0] - 3 <= x <= TRAP[1] + 3 and TRAP[4] - 3 <= z <= TRAP[5] + 3: h = max(h, 26 + int(2 * smooth(x, z, 4, 5)))
    return int(h)


def face(x, y):
    """Last block of the cliff to the south: some beds stand back by one or two."""
    if 6 <= x <= 22 and y <= 16: return Z1
    bed = (1 if BEDS[y % len(BEDS)] in (LAYER, DRIP) else 0) + int(2.2 * smooth(x, y * 3, 9, 7))
    return Z1 - bed - int(4.5 * smooth(x, 0, 5, 11))          # buttresses and clefts, so that it does not read as a wall


def mountain(v):
    for x in range(X0, X1 + 1):
        for z in range(Z0, Z1 + 1):
            h = height(x, z)
            for y in range(0, h + 1):
                if y > F and z > face(x, y): continue
                st = BEDS[(y + int(2 * smooth(x, z, 11, 9))) % len(BEDS)] if y > F else ROCK
                if y == h and y > F and z <= face(x, y - 1): st = 'dunemm:rocksand' if rnd('top', x, z) < .55 else st
                v.set(x, y, z, st)


def air(v, box):
    x1, x2, y1, y2, z1, z2 = box
    for x in range(x1, x2 + 1):
        for y in range(y1, y2 + 1):
            for z in range(z1, z2 + 1): v.set(x, y, z, AIR)


def room(v, box, floor=CUT, foot=BRICK, wall=CUT, ceil=BRICK):
    """A room cut in the rock: floor and ceiling one block thick, a brick foot and ochrum walls, pillars at the corners."""
    x1, x2, y1, y2, z1, z2 = box
    for x in range(x1 - 1, x2 + 2):
        for z in range(z1 - 1, z2 + 2):
            inside = x1 <= x <= x2 and z1 <= z <= z2
            if inside:
                v.set(x, y1 - 1, z, floor)
                v.set(x, y2 + 1, z, DRIP if (x - x1) % 4 == 2 else ceil)
                for y in range(y1, y2 + 1): v.set(x, y, z, AIR)
            else:
                for y in range(y1, y2 + 1): v.set(x, y, z, foot if y == y1 else wall)
    for x in (x1, x2):
        for z in (z1, z2):
            for y in range(y1, y2 + 1): v.set(x, y, z, PILLAR)


def hang(v, x, y, z, colour, down=2):
    """A hanging of dyed wool, let into the wall."""
    for i in range(down): v.set(x, y - i, z, f'minecraft:{colour}_wool')


def great_hall(v):
    room(v, HALL, floor=POL)
    # the way into the rock: chevrons of the floor towards the cistern
    for z in range(30, 45):
        for x in range(0, 21):
            d = abs(x - 10)
            v.set(x, F, z, SCORIA if (z + d) % 5 == 0 and d < 7 else POL if d < 7 else BRICK)
    # galleries west, east and north; their parapet; light under them
    for z in range(30, 45):
        for x in range(0, 21):
            if not (x <= 2 or x >= 18 or z <= 32): continue
            v.set(x, U, z, POL)
            edge = (x == 2 and z > 32) or (x == 18 and z > 32) or (z == 32 and 2 <= x <= 18)
            if edge and z != 39: v.set(x, UF, z, WALL)
    for x, z in ((1, 34), (1, 42), (19, 34), (19, 42), (6, 31), (14, 31), (10, 31)): v.set(x, U - 1, z, GLOBE)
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
    for x, z in ((6, 35), (14, 35), (6, 42), (14, 42), (10, 38), (10, 32)): v.set(x, 16, z, GLOBE)
    for x, z in ((1, 31), (19, 31), (1, 38), (19, 38), (1, 43), (19, 43)): v.set(x, 16, z, GLOBE)
    for z in (35, 40):
        for x in (-1, 21):
            hang(v, x, 16, z, 'brown', 3); hang(v, x, 10, z, 'orange' if x < 0 else 'brown')
    for x in (5, 6, 14, 15):
        hang(v, x, 16, 29, 'orange' if x in (5, 15) else 'brown', 3)
        hang(v, x, 16, 45, 'brown', 3)
    # the place of the naib, against the north wall, and the carpets of the council
    for x in range(13, 17):
        for z in (30, 31): v.set(x, H, z, C + 'cut_ochrum_brick_slab[type=bottom]' if x in (13, 16) else CUT)
    v.set(14, H + 1, 30, SEAT)
    for x in range(12, 17):
        for z in range(33, 38):
            if (x + z) % 2 == 0 and not v.get(x, H, z) != AIR: v.set(x, H, z, CARPET % ('brown' if x % 2 else 'orange'))
    for x, z in ((5, 33), (6, 33), (7, 33), (5, 36), (6, 36), (7, 36)): v.set(x, H, z, SEAT)
    v.set(6, H, 34, C + 'copper_casing'); v.set(6, H, 35, C + 'copper_casing')   # the table of the briefings
    v.set(6, H + 1, 34, CARPET % 'white'); v.set(6, H + 1, 35, CARPET % 'white')
    for x in (19, 1): v.set(x, H, 31, TANK)


def entry(v):
    """From the cliff: two cells wide and two high, two turns, then the lock of two doors and the hall."""
    low = [(x, z) for x in (13, 14) for z in range(54, Z1 + 1)] + [(x, z) for x in range(9, 15) for z in (52, 53)] + [(x, 51) for x in range(9, 12)]
    for x, z in low:
        v.set(x, F, z, POL)
        for y in (H, H + 1): v.set(x, y, z, AIR)
        v.set(x, H + 2, z, BRICK)
    for x, z in ((9, 53), (14, 54)): v.set(x, H + 1, z, GLOBE)
    v.set(10, F, 57, SCORIA)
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
    # the slit over the entry: dark, shallow, closed behind
    for y in range(H + 2, 24):
        xs = (13, 14) if 12 <= y <= 21 else (13,) if y > 21 else (14,)
        for x in xs:
            for z in range(55, Z1 + 1): v.set(x, y, z, AIR)
            v.set(x, y, 54, C + 'cut_scoria')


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
    for z in (37, 38):
        v.set(-2, F, z, POL); v.set(-1, F, z, POL)
        for y in (H, H + 1, H + 2): v.set(-2, y, z, AIR); v.set(-1, y, z, AIR)


def school(v):
    room(v, SCHOOL, floor=BRICK)
    x1, x2, _, _, z1, z2 = SCHOOL
    for x in range(x1 + 2, x2 - 1):   # the board on the south wall
        for y in (UF + 1, UF + 2): v.set(x, y, z2 + 1, C + 'cut_scoria')
    for z in range(z1 + 3, z2 - 4, 3):
        for x in (x1 + 2, x1 + 3, x2 - 3, x2 - 2): v.set(x, UF, z, SEAT)
        for x in (x1 + 2, x1 + 3, x2 - 3, x2 - 2): v.set(x, UF, z + 1, C + 'copper_shingle_slab[type=bottom,waterlogged=false]')
    v.set(x1 + 4, UF, z2 - 1, C + 'copper_casing'); v.set(x1 + 5, UF, z2 - 1, C + 'copper_casing')
    v.set(x1 + 4, UF + 1, z2 - 1, CARPET % 'white')
    for x, z in ((x1 + 1, z1 + 1), (x2 - 1, z1 + 1), (x1 + 1, z2 - 1), (x2 - 1, z2 - 1), (x1 + 4, z1 + 6)): v.set(x, UF + 3, z, GLOBE)
    for z in (33, 34):   # door from the west gallery
        v.set(-2, U, z, POL); v.set(-1, U, z, POL)
        for y in (UF, UF + 1, UF + 2): v.set(-2, y, z, AIR); v.set(-1, y, z, AIR)


def laboratory(v):
    room(v, LAB, floor=POL)
    x1, x2, _, _, z1, z2 = LAB
    for x in range(x1 + 1, x2, 2):   # the beds of the plants along the north wall
        v.set(x, H, z1, 'dunemm:farmsand'); v.set(x, H + 1, z1, 'minecraft:dead_bush')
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
    room(v, STILL, floor=BRICK, wall=SCORIA)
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
    room(v, QUARTERS, floor=POL)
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
    for x in (26, 27, 28): hang(v, x, UF + 3, z1 - 1, 'brown' if x != 27 else 'orange', 3)
    for x, z in ((x1 + 1, z1 + 1), (x2 - 1, z1 + 1), (x1 + 1, z2 - 1), (x2 - 1, z2 - 2), (x2 - 1, 36)): v.set(x, UF + 3, z, GLOBE)
    for z in (33, 34):   # door from the east gallery
        v.set(21, U, z, POL); v.set(22, U, z, POL)
        for y in (UF, UF + 1, UF + 2): v.set(21, y, z, AIR); v.set(22, y, z, AIR)


def windtrap(v):
    """A hollow of the summit, open to the sky and hidden by its rim: sails over a bearing, the water goes down."""
    x1, x2, y1, _, z1, z2 = TRAP
    for x in range(x1, x2 + 1):
        for z in range(z1, z2 + 1):
            v.set(x, y1 - 1, z, POL if (x + z) % 2 else CUT)
            for y in range(y1, height(x, z) + 1): v.rm(x, y, z)
            for y in range(y1, 34): v.set(x, y, z, AIR)
    cx, cz = 10, 37
    v.set(cx, y1, cz, CASING)
    v.set(cx, y1 + 1, cz, C + 'windmill_bearing[facing=up]')
    v.set(cx, y1 + 2, cz, CASING); v.set(cx, y1 + 3, cz, CASING)
    for i in range(1, 5):
        for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            v.set(cx + dx * i, y1 + 3, cz + dz * i, C + 'white_sail[facing=up]')
    # condensers along the rim and the pipe that takes the water down
    for x in (x1, x2):
        for z in (33, 36, 39):
            v.set(x, y1, z, TANK); v.set(x, y1 + 1, z, CD + 'copper_hull')
    for x in range(x1 + 1, 9): v.set(x, y1, z1 + 1, pipe('west', 'east'))
    v.set(9, y1, z1 + 1, C + 'fluid_tank[bottom=true,shape=window,top=true]')
    for x, z in ((x1, z1), (x2, z1), (x1, z2), (x2, z2), (10, z2), (6, z1)): v.set(x, y1, z, GLOBE)
    # the ladder from the north gallery
    for y in range(UF, y1):
        v.set(1, y, 30, LAD % 'south')
        if y > 17: v.set(1, y, 29, BRICK)
    v.set(1, y1, 30, AIR); v.set(1, y1 + 1, 30, AIR)
    for y in (y1, y1 + 1, y1 + 2):
        v.set(1, y, 31, AIR); v.set(2, y, 30, AIR)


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
        (4, 10, 36), (8, 10, 6), (8, 10, 14), (16, 10, 36), (30, 15, 38), (0, 10, 20), (2, 10, 30), (18, 10, 30), (20, 10, 0), (20, 10, 20), (28, 15, 44)]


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
    for x, y, z in MORE:
        if v.get(x, y, z) == AIR: v.set(x, y, z, GLOBE)
    people(v)
    return v


if __name__ == '__main__':
    here = os.path.dirname(os.path.abspath(__file__))
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, '..', 'server', 'kubejs', 'data', 'dune', 'structure')
    sietch_tabr().save(NAME)
