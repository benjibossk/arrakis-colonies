"""The Cold Hollow (file `smugglers_hollow.nbt`): the smugglers' hideout, a brown rock ridge split by a narrow cleft.
No film shows it: the shape is ours, after real slot canyons, rock-cut villages and caverns. Seen from the south there
is only the cleft; its door hides behind a bend. The hangar opens to the west, under a brow of rock and behind a fin
that stands free in front of it. Inside: the common room, the spice store, the workshop, the chief's office over the
passage with a slit that watches the hangar, and a narrow back way out to the north.
The ridge stands on a foot of broken rock and fallen blocks, ragged in outline, that runs out under the sand and goes
down DEEP layers where the ground lies lower: the worldgen shapes no terrain round it (a beard would raise a square).
Usage: python -X utf8 tools/place_smugglers_hollow.py [outdir]
x east, z south. Generator layer 0 is the floor, one under the feet (template layer DEEP)."""
import math
from voxkit import V
from filmlib import *
from place_tabr import rnd, smooth, settle

NAME = 'smugglers_hollow'
ROCK, CUT_ROCK, BRICK = C + 'ochrum', C + 'cut_ochrum', C + 'cut_dripstone_bricks'
BEDS = [C + 'cut_dripstone'] * 4 + [C + 'layered_ochrum'] + [ROCK] * 3 + [MC + 'brown_terracotta'] + [C + 'cut_dripstone'] * 3 + [CUT_ROCK] + [ROCK] * 3
WALL, FOOTING, FLOOR, CEIL = C + 'cut_limestone_bricks', BRICK, C + 'polished_cut_dripstone', C + 'cut_dripstone'
PLATE, RUST = C + 'industrial_iron_block', MC + 'waxed_exposed_cut_copper'
SEAT = C + 'brown_seat'
CASING = C + 'andesite_casing'
DEEP, PAD = 11, 8                                                 # layers under the sand (the ground check lets it drop by 8), and how far the foot runs out
SCREE = [C + 'cut_dripstone'] * 3 + [ROCK] * 2 + [C + 'layered_ochrum', CUT_ROCK]   # the foot: no bare clay
# the foot of the ridge, seen from above
FOOT = [(1, 6), (9, 1), (20, 3), (30, -1), (40, 2), (47, 9), (46, 22), (48, 31), (42, 39), (33, 38), (25, 39), (18, 33), (6, 31), (0, 26), (2, 17)]
MASSES = [(40, 30, 7, 9, 21), (21, 31, 6, 6, 18), (10, 6, 9, 5, 16), (38, 8, 8, 6, 17)]
# inside measures: (x1, x2, y1, y2, z1, z2)
HANGAR = (3, 18, 1, 9, 8, 22)
PASSAGE = (19, 22, 1, 4, 17, 20)
HALL = (23, 34, 1, 6, 16, 26)
STORE = (37, 43, 1, 5, 15, 26)
SHOP = (23, 34, 1, 6, 4, 13)
OFFICE = (20, 28, 8, 11, 14, 22)


def pipe(*sides):
    return C + 'fluid_pipe[' + ','.join(f'{d}={str(d in sides).lower()}' for d in ('down', 'east', 'north', 'south', 'up', 'west')) + ',waterlogged=false]'


def shaft(axis): return C + f'shaft[axis={axis},waterlogged=false]'
def cog(axis, big=False): return C + ('large_cogwheel' if big else 'cogwheel') + f'[axis={axis},waterlogged=false]'
def tank(bottom, top): return C + f'fluid_tank[bottom={str(bottom).lower()},shape=plain,top={str(top).lower()}]'
def slab(block, half='bottom'): return block + f'_slab[type={half},waterlogged=false]'


def inside(x, z):
    """How far (x, z) lies inside the foot of the ridge, negative outside."""
    px, pz = x + (smooth(x, z, 5, 221) - .5) * 4, z + (smooth(x, z, 5, 223) - .5) * 4
    far, odd = 1e9, False
    for (ax, az), (bx, bz) in zip(FOOT, FOOT[1:] + FOOT[:1]):
        dx, dz = bx - ax, bz - az
        t = max(0, min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)))
        far = min(far, ((px - ax - t * dx) ** 2 + (pz - az - t * dz) ** 2) ** .5)
        if (az > pz) != (bz > pz) and px < ax + (pz - az) / dz * dx: odd = not odd
    return far if odd else -far


def height(x, z):
    """Top block of the rock over the column (x, z), -1 outside."""
    d = inside(x, z)
    h = -1
    if d >= 0:
        h = 8 + 7 * smooth(x, z, 11, 202) + 2 * smooth(x, z, 4, 201)
        if d < 1 + 3 * smooth(x, z, 6, 204): h -= 2 + 6 * smooth(x, z, 3, 206)          # ledges and clefts of the faces
        for i, (cx, cz, rx, rz, top) in enumerate(MASSES):
            r = (((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2) ** .5 + (smooth(x, z, 4, 230 + i) - .5) * 1.1 + (rnd(231 + i, x // 2, z // 2) - .5) * .18
            if r <= 1: h = max(h, top - 4 * r * r + 3 * smooth(x, z, 3, 240) - 2 * (rnd(241, x // 2, z // 2) < .25))
    for a, b, _, y2, c, e in (HANGAR, PASSAGE, HALL, STORE, SHOP, OFFICE):             # two blocks of roof over every room
        if a - 2 <= x <= b + 2 and c - 2 <= z <= e + 2: h = max(h, y2 + 2 + int(2.5 * smooth(x, z, 4, 208)))
    return max(-1, min(20, int(h)))


def mountain(v):
    for x in range(0, 49):
        for z in range(-1, 41):
            h = height(x, z)
            if h < 0:                                            # fallen stones round the foot
                if inside(x, z) > -2.5 and rnd(250, x, z) < .16 and not (x < 12 and 6 <= z <= 24):
                    v.set(x, 0, z, BEDS[2]); v.set(x, 1, z, BEDS[int(rnd(251, x, z) * 16)])
                continue
            lean = int(2 * smooth(x, z, 8, 209))
            for y in range(0, h + 1): v.set(x, y, z, BEDS[(y + lean) % len(BEDS)])


def room(v, b, floor=FLOOR, wall=WALL, ceil=CEIL):
    """A room cut in the rock and dressed: a footing, plain walls, a flat floor and roof."""
    x1, x2, y1, y2, z1, z2 = b
    for x in range(x1 - 1, x2 + 2):
        for z in range(z1 - 1, z2 + 2):
            if x1 <= x <= x2 and z1 <= z <= z2:
                v.set(x, y1 - 1, z, floor); v.set(x, y2 + 1, z, ceil)
                for y in range(y1, y2 + 1): v.set(x, y, z, AIR)
            else:
                for y in range(y1, y2 + 1):
                    if v.b.get((x, y, z)) != AIR: v.set(x, y, z, FOOTING if y == y1 else wall)


def beams(v, b, every=4):
    """Iron ribs under the roof, a lamp between two of them."""
    x1, x2, _, y2, z1, z2 = b
    for x in range(x1 + 1, x2 + 1, every):
        for z in range(z1, z2 + 1): v.set(x, y2, z, C + 'metal_girder[bottom=false,top=false,x=false,z=true]')
    for x in range(x1 + 3, x2 + 1, every):
        for z in range(z1 + 2, z2, 4): v.set(x, y2 + 1, z, GLOBE)


def flyer(v):
    """The band's cargo flyer, our own shape: a narrow hull high on four legs, a glazed nose tapering to the west
    (the mouth), an engine pod on each shoulder, two swept blades a side, a tail with a fin. It never leaves the floor."""
    for x in (8, 12):                                             # legs
        for z in (14, 16):
            v.set(x, 1, z, C + 'metal_girder[bottom=true,top=true,x=false,z=false]')
    for x in range(7, 14):                                        # belly and flanks
        for z in range(14, 17):
            v.set(x, 2, z, PLATE)
            v.set(x, 3, z, C + 'copper_casing' if x in (9, 12) else RUST)
    v.set(6, 2, 15, PLATE); v.set(5, 3, 15, slab(C + 'cut_andesite', 'top'))   # the point of the nose
    for z in (14, 15, 16): v.set(6, 3, z, PLATE); v.set(7, 4, z, MC + 'gray_stained_glass')
    v.set(6, 4, 15, MC + 'gray_stained_glass')
    for x in range(8, 13):
        for z in range(14, 17): v.set(x, 4, z, RUST)
    for x in range(9, 12): v.set(x, 5, 15, slab(C + 'cut_dripstone'))   # the spine
    for z, out in ((13, -1), (17, 1)):                            # engine pods, then the blades swept back
        v.set(10, 3, z, C + 'encased_fan[facing=west]')
        v.set(11, 3, z, C + 'copper_casing'); v.set(12, 3, z, PLATE)
        v.set(13, 3, z, C + 'fluid_pipe[down=false,east=true,north=false,south=false,up=false,waterlogged=false,west=true]')
        for step, (a, b) in enumerate(((10, 13), (12, 15), (14, 16))):
            for x in range(a, b + 1): v.set(x, 4, z + out * step, slab(C + 'cut_andesite', 'bottom'))
    for x in (14, 15, 16): v.set(x, 3, 15, PLATE)                 # tail boom, fin and tail planes
    for x, y in ((15, 4), (16, 4), (16, 5)): v.set(x, y, 15, RUST)
    v.set(17, 6, 15, slab(C + 'cut_andesite', 'bottom')); v.set(16, 6, 15, slab(C + 'cut_andesite', 'bottom'))
    for z in (14, 16): v.set(16, 3, z, slab(C + 'cut_andesite', 'top'))


def hangar(v):
    room(v, HANGAR, floor=C + 'polished_cut_andesite')
    for x in range(-3, 3):                                        # the mouth, open to the west
        for z in range(9, 22):
            for y in range(1, 9):
                if not (y == 8 and z in (9, 21)): v.set(x, y, z, AIR)
            v.set(x, 0, z, C + 'polished_cut_andesite')
    for x in (0, 1, 2):                                           # the brow over the mouth
        for z in range(7, 24):
            for y in (10, 11): v.set(x, y, z, BEDS[y])
    for z in range(8, 23):                                        # the blast wall: a flyer goes over it, a walker does not
        for y in (0, 1, 2, 3): v.set(-3, y, z, PLATE if z % 4 else C + 'copper_casing')
    for x in range(-3, 2):                                        # and its two returns into the rock, taller
        for z in (8, 22):
            for y in range(0, 10): v.set(x, y, z, BEDS[y])
    for z in (8, 22):                                             # the iron jambs
        for y in range(1, 10): v.set(2, y, z, PLATE)
        v.set(2, 5, z, lamp('west'))
    for z in range(8, 23): v.set(2, 9, z, C + 'metal_girder[bottom=false,top=false,x=false,z=true]')
    for x in range(5, 18, 4):                                     # marks of the landing bay
        for z in (10, 20): v.set(x, 0, z, C + 'cut_limestone')
    flyer(v)
    for z in (8, 9, 10):                                          # cargo against the east end
        v.set(18, 1, z, VAULT); v.set(17, 1, z, BARREL)
    v.set(18, 2, 8, VAULT); v.set(18, 2, 9, BARREL)
    for x in (4, 5, 6): v.set(x, 1, 22, tank(True, True))
    v.set(4, 2, 22, pipe('up', 'down'))
    v.chest(18, 1, 22, 'north', 'smugglers_hollow')
    for x, z in ((6, 8), (12, 8), (16, 8), (8, 22), (12, 22), (16, 22)):
        v.set(x, 4, z, lamp('south' if z == 8 else 'north'))
    for x in (5, 11, 16):
        for z in (11, 19): v.set(x, 10, z, GLOBE)
    for x, z in ((8, 17), (12, 17), (9, 13)): v.set(x, 0, z, MC + 'ochre_froglight[axis=y]')   # under the flyer


def screen(v):
    """The fin of rock that stands before the mouth: from the west the hangar is not seen head on."""
    for x in range(-8, -4):
        for z in range(4, 18):
            h = int(9 - abs(x + 6) * 1.5 - max(0, z - 12) * 1.3 - max(0, 7 - z) + 3 * smooth(x, z, 2, 260) - 2 * (rnd(261, x, z // 2) < .3))
            for y in range(0, h + 1): v.set(x, y, z, BEDS[y % len(BEDS)])


def cleft(v):
    """The one way in on foot: a slot open to the sky that bends before the door."""
    cells = [(x, z) for x in (27, 28, 29) for z in range(34, 43)]
    cells += [(x, z) for x in range(27, 34) for z in (32, 33, 34)]
    cells += [(x, z) for x in (31, 32, 33) for z in range(29, 32)]
    for x, z in cells:
        v.set(x, 0, z, MC + 'sandstone' if z > 38 else C + 'cut_dripstone')
        for y in range(1, 25): v.set(x, y, z, AIR)          # air, not void: higher ground must not fill it
    for x in (24, 25, 26):                                        # its two lips stand high
        for z in range(33, 40):
            if inside(x, z) > -3:
                for y in range(0, 17 - (z - 33) + (x == 25)): v.set(x, y, z, BEDS[y % len(BEDS)])
    for x in (30, 31, 32):
        for z in range(35, 40):
            for y in range(0, 16 - (z - 35) * 2 + (x == 31)): v.set(x, y, z, BEDS[(y + 1) % len(BEDS)])
    for y in range(1, 7):                                         # walls of the last elbow
        for x in (30, 34): v.set(x, y, 29, BEDS[y]); v.set(x, y, 30, BEDS[y])
    for x, z in ((28, 33), (32, 31)): v.set(x, 0, z, MC + 'ochre_froglight[axis=y]')
    # the door, at the far end of the bend
    for x in (31, 32, 33):
        for y in range(1, 6): v.set(x, y, 28, BRICK)
    cut_cells = [(32, y, z) for z in (27, 28) for y in (1, 2)]
    for k in cut_cells: v.set(*k, AIR)
    v.set(32, 0, 28, FLOOR); v.set(32, 0, 27, FLOOR)
    door(v, 32, 1, 28, 'north')
    v.set(32, 3, 29, lamp('south'))


def hall(v):
    room(v, HALL)
    beams(v, HALL)
    for x in range(26, 31):                                       # the long table and its benches
        v.set(x, 1, 21, C + 'andesite_scaffolding[bottom=false,waterlogged=false]')
        v.set(x, 1, 20, SEAT); v.set(x, 1, 22, SEAT)
    v.set(28, 2, 21, MC + 'lantern[hanging=false,waterlogged=false]')
    for z in (17, 19):                                            # bunks against the east wall
        for x in (33, 34):
            v.set(x, 1, z, slab(C + 'cut_dripstone', 'top')); v.set(x, 3, z, slab(C + 'cut_dripstone', 'top'))
    for x in (23, 24, 25): v.set(x, 1, 26, BARREL)
    v.set(23, 2, 26, BARREL)
    v.set(26, 1, 26, C + 'basin[facing=down]'); v.set(27, 1, 26, MC + 'smoker[facing=north,lit=false]')
    v.set(34, 1, 26, tank(True, False)); v.set(34, 2, 26, tank(False, True))
    v.chest(34, 1, 24, 'west', 'smugglers_hollow')
    v.set(23, 4, 24, lamp('east')); v.set(34, 4, 23, lamp('west'))


def stairs_up(v):
    """From the common room to the office: a flight along the west wall, rising to the north."""
    for i in range(7):
        z, y = 25 - i, 1 + i
        for x in (23, 24):
            for k in range(1, y): v.set(x, k, z, BRICK)
            v.set(x, y, z, stair(C + 'cut_dripstone_brick', 'north'))
            for k in range(y + 1, min(y + 5, 12)): v.set(x, k, z, AIR)
    for x in (23, 24):
        v.set(x, 7, 18, FLOOR)


def office(v):
    x1, x2, y1, y2, z1, z2 = OFFICE
    room(v, OFFICE, floor=MC + 'spruce_planks')
    stairs_up(v)
    for z in range(20, 23):                                       # the rail over the stairwell
        v.set(25, 8, z, railing('west'))
    for x in (26, 27):                                            # the desk, the chief's seat, the map on the wall
        v.set(x, 8, 16, C + 'andesite_scaffolding[bottom=false,waterlogged=false]')
    v.set(26, 8, 15, SEAT)
    v.set(27, 9, 16, MC + 'lantern[hanging=false,waterlogged=false]')
    for x in (25, 26, 27): v.set(x, 10, 14, C + 'display_board[down=false,facing=south,up=false,waterlogged=false]')
    v.set(28, 8, 14, MC + 'cartography_table')
    v.chest(28, 8, 18, 'west', 'tuek_desk')
    v.set(28, 8, 20, VAULT); v.set(28, 8, 21, VAULT)
    v.set(21, 12, 16, GLOBE); v.set(26, 12, 20, GLOBE)
    v.set(20, 10, 14, lamp('east'))
    # the slit over the hangar: glass in the wall between the two
    for z in range(15, 19):
        for y in (8, 9):
            v.set(19, y, z, C + 'framed_glass' if y == 9 else C + 'andesite_bars')
    v.mark(26, 8, 15, 'smb_tuek')                                 # dune_smugbase.js seats the chief here


def passage(v):
    room(v, PASSAGE)
    for z in (17, 18, 19, 20):
        v.set(20, 1, z, BRICK); v.set(20, 2, z, BRICK); v.set(20, 3, z, BRICK); v.set(20, 4, z, BRICK)
    for y in (1, 2): v.set(20, y, 19, AIR)
    door(v, 20, 1, 19, 'east')
    v.set(19, 3, 18, lamp('west'))
    for y in (1, 2): v.set(22, y, 19, AIR)
    v.set(21, 5, 19, GLOBE)


def store(v):
    room(v, STORE)
    beams(v, STORE, 3)
    for z in (15, 16, 18, 19, 21, 22):
        for x in (42, 43):
            v.set(x, 1, z, VAULT); v.set(x, 2, z, VAULT if z % 3 else BARREL)
    for z in (15, 16): v.set(37, 1, z, VAULT); v.set(37, 2, z, VAULT)
    for x in (39, 40):
        v.set(x, 1, 15, MC + 'orange_terracotta'); v.set(x, 1, 26, BARREL)
    v.set(39, 2, 15, MC + 'orange_terracotta')
    v.set(43, 1, 25, C + 'mechanical_pump[facing=up]')
    v.chest(43, 1, 24, 'west', 'smugglers_hollow'); v.chest(37, 1, 26, 'north', 'smugglers_hollow')
    for x in (35, 36):                                            # the way from the common room
        for y in (1, 2, 3): v.set(x, y, 20, AIR)
        v.set(x, 0, 20, FLOOR); v.set(x, 4, 20, BRICK)
    for y in (1, 2): v.set(35, y, 19, BRICK); v.set(35, y, 21, BRICK)
    v.set(36, 3, 20, BRICK)
    door(v, 36, 1, 20, 'east')


def workshop(v):
    room(v, SHOP, floor=C + 'polished_cut_andesite')
    beams(v, SHOP)
    for x in (24, 25, 26):                                        # the bench line
        v.set(x, 1, 4, CASING)
    v.set(24, 2, 4, C + 'mechanical_saw[axis_along_first=false,facing=up,flipped=false]')
    v.set(28, 1, 4, C + 'depot'); v.set(28, 3, 4, C + 'mechanical_press[facing=south]'); v.set(28, 4, 4, shaft('y'))
    for x in (30, 31):
        v.set(x, 1, 4, MC + 'anvil[facing=east]' if x == 30 else MC + 'blast_furnace[facing=south,lit=false]')
    for y in (1, 3): v.set(34, y, 6, cog('x', big=True))
    v.set(34, 2, 6, shaft('y'))
    for z in (7, 8, 9): v.set(34, 1, z, shaft('z'))
    v.set(34, 1, 10, cog('z'))
    v.set(23, 1, 6, tank(True, False)); v.set(23, 2, 6, tank(False, True)); v.set(23, 3, 6, pipe('up', 'down'))
    for x, z in ((27, 9), (28, 9), (29, 9)): v.set(x, 1, z, slab(C + 'cut_andesite', 'top'))
    v.chest(23, 1, 11, 'east', 'smugglers_hollow')
    for y in (1, 2): v.set(29, y, 14, AIR); v.set(29, y, 15, AIR)
    v.set(29, 0, 14, FLOOR); v.set(29, 0, 15, FLOOR)
    door(v, 29, 1, 14, 'north')
    v.set(34, 4, 12, lamp('west')); v.set(23, 4, 9, lamp('east'))


def back_way(v):
    """One wide, two high, from the workshop to the north face."""
    for z in range(-3, 4):
        for y in (1, 2): v.set(32, y, z, AIR)
        v.set(32, 0, z, FLOOR)
        if z >= 0:
            v.set(32, 3, z, CEIL)
            for y in (1, 2):
                for x in (31, 33): v.set(x, y, z, WALL)
    for y, half in ((1, 'lower'), (2, 'upper')):                  # no hand opens it from outside
        v.set(32, y, 3, MC + f'iron_door[facing=south,half={half},hinge=left,open=false]')
    v.set(33, 2, 4, MC + 'stone_button[face=wall,facing=south,powered=false]')
    v.set(32, 3, 1, lamp('down', 'red'))
    for y in range(3, 7):
        for z in (-2, -1): v.set(32, y, z, AIR)


def scree(x, y, z): return SCREE[(y + int(3 * smooth(x + 40, z + 40, 5, 289))) % len(SCREE)]


def way_in(x, z):
    """Before the mouth, before the cleft and behind the back way: no fallen block stands there."""
    return x < 3 and 5 <= z <= 24 or 23 <= x <= 36 and z >= 36 or 29 <= x <= 35 and z <= 3


def foot(v):
    """What the place stands on, and the broken rock round it."""
    cols = {(x, z) for x, y, z in v.b}
    edge = [(x, z) for x, z in cols if any(q not in cols for q in ((x + 1, z), (x - 1, z), (x, z + 1), (x, z - 1)))]
    for x, z in cols:
        for y in range(-DEEP, 0): v.set(x, y, z, scree(x, y, z))
    for x in range(min(c[0] for c in cols) - PAD, max(c[0] for c in cols) + PAD + 1):
        for z in range(min(c[1] for c in cols) - PAD, max(c[1] for c in cols) + PAD + 1):
            if (x, z) in cols: continue
            dist = min(math.hypot(x - a, z - b) for a, b in edge)
            reach = 2 + (PAD - 2) * smooth(x + 40, z + 40, 6, 281)    # tongues of rock and bays of sand
            if dist > reach: continue
            y = 1 - int(dist * (.45 + 1.3 * smooth(x + 40, z + 40, 4, 283)) + 1.6 * smooth(x + 40, z + 40, 3, 285))
            heap = smooth(x + 40, z + 40, 3, 287)
            if way_in(x, z): y = min(y, 0)
            elif dist < reach - 1.5 and heap > .5: y = max(y, int((heap - .45) * 9))   # fallen blocks against the foot
            if dist > reach - 1.5: y = min(y, -1)                     # the rim goes under the sand
            y = max(y, 1 - DEEP)                      # sand lies on rock, never on nothing
            for k in range(-DEEP, y): v.set(x, k, z, scree(x, k, z))
            top = scree(x, y, z)
            if y <= 0 and rnd(291, x, z) > .3: top = MC + 'sand'
            elif y > 0 and rnd(292, x, z) < .3: top = slab(C + 'cut_dripstone')
            v.set(x, y, z, top)


def smugglers_hollow():
    v = V()
    mountain(v)
    screen(v)
    hangar(v); hall(v); passage(v); store(v); workshop(v); office(v)
    cleft(v); back_way(v)
    foot(v)
    settle(v)
    v.mark(29, 1, 24, 'dune_spawn', 'smugglers_hollow')           # the word said on arrival (dune_camps.js)
    for k in ((12, 1, 10), (26, 1, 18), (31, 1, 11)): v.mark(*k, 'dune_spawn', 'smuggler_g')
    return v


if __name__ == '__main__':
    write({NAME: smugglers_hollow})
