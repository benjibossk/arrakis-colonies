"""Sietch Jacurutu, later Fondak (file `sietch_jacurutu.nbt`): a dead sietch in a mute cliff with a dark pool at its
foot. No film shows it; the sietches of the films give the look: pale broken rock outside, dark cut rooms inside, niches
in the walls, light from slits. Entry with two turns, a great hall half fallen in, the trial room, the depot of the
smugglers with its narrow way out to the north, and outside the poisoned cistern under its old winch.
40 x 32, 18 over the ground. Usage: python -X utf8 tools/place_jacurutu.py [outdir]
x east, z south (the face looks south). Floor layer y 5 (feet 6): the five layers under it are buried, so
`/place template dune:sietch_jacurutu ~ ~-6 ~`."""
from voxkit import V
from filmlib import *
from place_tabr import rnd, smooth, settle

NAME = 'sietch_jacurutu'
F, H, TOP = 5, 6, 23
PALE, BAND = C + 'ochrum', C + 'cut_limestone'
DARK, FOOTING, ROOF = C + 'cut_dripstone', C + 'cut_dripstone_bricks', C + 'cut_deepslate'
FLOOR, SCORIA = C + 'polished_cut_deepslate', C + 'polished_cut_scorchia'
BEDS = [PALE] * 7 + [C + 'cut_ochrum'] + [PALE] * 5 + [BAND] + [PALE] * 4 + [C + 'layered_ochrum']
SOUL = MC + 'soul_lantern[hanging=%s,waterlogged=false]'
GIRDER = C + 'metal_girder[bottom=false,top=false,x=%s,z=false]'
POST = C + 'metal_girder[bottom=true,top=true,x=false,z=false]'
# the foot of the rock, seen from above
FOOT = [(1, 5), (6, 1), (15, 3), (23, 0), (31, 2), (38, 4), (40, 13), (38, 21), (31, 20), (27, 24), (22, 23), (15, 23), (12, 20), (5, 21), (0, 16)]
MASSES = [(30, 6, 7, 5, 23), (8, 8, 5, 4, 20), (19, 4, 4, 4, 22), (36, 16, 4, 5, 16)]
GULLIES = [(14, -2, 9, 9, 1.6, 10), (42, 9, 30, 8, 1.4, 12), (26, 27, 28, 17, 1.6, 7), (9, 24, 11, 17, 1.3, 9), (-2, 9, 4, 12, 1.5, 8), (22, -2, 24, 6, 1.2, 12)]
# what is cut in it: (x1, x2, y1, y2, z1, z2), inside measures
HALL = (12, 26, H, 14, 7, 17)
DEPOT = (29, 37, H, 10, 10, 16)
TRIAL = (3, 9, H, 10, 9, 15)
BREACH = [(x, z) for x in (22, 23, 24, 25) for z in (9, 10, 11) if (x, z) not in ((22, 9), (25, 11))]
SLIT = [(6, z) for z in (11, 12, 13)]


def inside(x, z):
    """How far (x, z) lies inside the foot of the rock, negative outside; the outline is bent, except around the entry."""
    k = 0 if 15 <= x <= 24 and z >= 18 else 1
    px = x + k * (smooth(x, z, 5, 121) - .5) * 5
    pz = z + k * (smooth(x, z, 5, 123) - .5) * 5
    if z >= 20: pz += {10: 2, 11: 3.5, 12: 2, 24: 3, 25: 4, 26: -1.5, 27: -2.5, 28: -1, 32: 3, 33: 2}.get(x, 0)   # clefts and ribs of the face
    far, odd = 1e9, False
    for (ax, az), (bx, bz) in zip(FOOT, FOOT[1:] + FOOT[:1]):
        dx, dz = bx - ax, bz - az
        t = max(0, min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)))
        far = min(far, ((px - ax - t * dx) ** 2 + (pz - az - t * dz) ** 2) ** .5)
        if (az > pz) != (bz > pz) and px < ax + (pz - az) / dz * dx: odd = not odd
    return far if odd else -far


def height(x, z):
    """Top block of the rock over the column (x, z), -1 outside: sheer faces, broken by ledges and gullies."""
    d = inside(x, z)
    if d < 0: return -1
    tilt = (smooth(x, z, 7, 103) - .5) * 4
    h = 9 + 10 * smooth(x, z, 9, 102) + 3 * smooth(x, z, 4, 101)
    edge = 1 + 3 * smooth(x, z, 6, 104)
    if d < edge and not (15 <= x <= 24 and z >= 18): h -= 2 + 8 * smooth(x, z, 3, 106)        # fins and clefts on the faces
    for i, (cx, cz, rx, rz, top) in enumerate(MASSES):
        r = (((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2) ** .5 + (smooth(x, z, 5, 130 + i) - .5) * .9
        if r <= 1: h = max(h, top + tilt / 2 + (x - cx) * (.3, -.25, .2, .3)[i])
    for ax, az, bx, bz, w, low in GULLIES:
        dx, dz = bx - ax, bz - az
        t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
        side = ((x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2) ** .5 + (smooth(x, z, 3, 190) - .5) * 1.6
        if side < w * (1 - .3 * t): h = min(h, low + 5 * t + tilt)
    for a, b, _, y2, c, e in (HALL, DEPOT, TRIAL, (14, 21, H, 9, 18, 21)):        # two blocks of roof over every room
        if a - 2 <= x <= b + 2 and c - 2 <= z <= e + 2: h = max(h, y2 + 3 + int(2 * smooth(x, z, 4, 108)))
    return max(0, min(TOP, int(h)))


def pool_ground(x, z):
    return 3 <= x <= 13 and 21 <= z <= 31


def mountain(v):
    for x in range(0, 40):
        for z in range(0, 32):
            h = height(x, z)
            if pool_ground(x, z) and z >= 22: continue
            if h < 0:                                            # fallen stones round the foot
                d = inside(x, z)
                if not -4 < d or 16 <= x <= 23 and z >= 20 or 31 <= x <= 35 and z < 6: continue
                n = max(0, int((3.2 + d) * .9 + (smooth(x, z, 3, 161) - .5) * 4))
                if not n: continue
                for y in range(F + 1): v.set(x, y, z, PALE)
                for y in range(F + 1, F + n + 1):
                    v.set(x, y, z, 'dunemm:rocksand' if y == F + n and smooth(x, z, 4, 162) > .42 else PALE)
                continue
            for y in range(0, h + 1):
                if y <= F: st = PALE
                else:
                    st = BEDS[(y + int((x + .5 * z + 30) // 7 + 3 * smooth(x, z, 6, 173))) % len(BEDS)]     # broken beds
                    if y == h and smooth(x, z, 6, 171) + .3 * smooth(x, z, 3, 172) > .9: st = 'dunemm:rocksand'
                v.set(x, y, z, st)
    settle(v)


# the south face, by slices of columns: (first x, last x, [(low y, high y, blocks forward (+) or back (-))])
PROFILE = [(0, 3, [(10, 14, -2), (15, TOP, -4)]), (4, 8, [(11, 12, 1), (13, 17, -3)]), (9, 13, [(6, 9, -1), (14, 15, 2), (16, TOP, -2)]),
           (14, 22, [(10, 10, 1), (11, 14, -2), (15, 16, 2), (17, TOP, -3)]), (23, 27, [(12, 13, -2), (14, TOP, -5)]),
           (28, 33, [(8, 9, -2), (11, 13, 1), (14, TOP, -2)]), (34, 39, [(6, 10, 1), (11, TOP, -3)])]
# blind openings, lived in once: (x1, x2, y1, y2, depth); none reaches a room
ALCOVES = [(16, 19, 11, 13, 3), (10, 11, 10, 12, 2), (25, 26, 9, 10, 2), (30, 31, 16, 17, 2), (36, 36, 8, 9, 2), (6, 6, 14, 15, 2)]
HEAPS = [(27, 25, 3.4, 3), (32, 23, 3, 2), (1, 21, 3, 3), (14, 25, 2.2, 2), (38, 23, 2.6, 2)]
# two spurs run out from the face, the door and the cistern lie in the bays between them: (middle x, half width, top y, last z)
SPURS = [(26.5, 2.6, 18, 29), (13.5, 1.8, 14, 27), (1.5, 2.5, 12, 26)]
BACK = 19                                                   # behind this row lie the rooms: the face never goes further in


def front(v, x, y):
    """The southmost rock of the column at this height."""
    return max((z for z in range(32) if v.b.get((x, y, z), AIR) != AIR), default=-1)


def south_face(v):
    """Breaks the face: setbacks, overhanging beds, blind openings at several heights, heaps of fallen stone."""
    base = {x: front(v, x, H) for x in range(40)}
    for x0, x1, slices in PROFILE:
        for x in range(x0, x1 + 1):
            if base[x] < BACK: continue
            wave = int(2.6 * smooth(x, 0, 4, 201)) - 1          # the beds rise and fall along the face
            for low, high, off in slices:
                off += int(3 * smooth(x, low, 3, 203)) - 1 if abs(off) > 1 else 0
                for y in range(low + wave, min(high + wave, TOP) + 1):
                    z0 = front(v, x, y)
                    if z0 < 0: continue
                    if off < 0:
                        for z in range(max(BACK, base[x] + off) + 1, z0 + 1): v.rm(x, y, z)
                    else:
                        for z in range(z0 + 1, min(31, z0 + off) + 1):
                            if not pool_ground(x, z): v.set(x, y, z, PALE if y % 5 else BAND)
    for cx, half, top, last in SPURS:
        for x in range(max(0, int(cx - half)), int(cx + half) + 1):
            z0 = base.get(x, -1)
            if z0 < BACK: continue
            tall = top - int(3 * abs(x - cx) + 3 * rnd('spur', x))
            for y in range(H, tall + 1):
                reach = z0 + (last - z0) * (1 - (max(0, y - H) / max(1, tall - H)) ** 1.6) - 1.5 * (y % 6 == 0) + rnd('knob', x, y)
                for z in range(front(v, x, y) + 1 if front(v, x, y) >= 0 else z0, int(reach) + 1):
                    if z < 32 and not pool_ground(x, z): v.set(x, y, z, BAND if y % 6 == 5 else PALE)
            for z in range(z0, last + 1):
                if not pool_ground(x, z) and v.b.get((x, H, z), AIR) != AIR:
                    for y in range(F + 1): v.put(x, y, z, PALE)
    for x1, x2, y1, y2, depth in ALCOVES:
        z0 = min(front(v, x, y) for x in range(x1, x2 + 1) for y in range(y1 - 1, y2 + 2))
        deep = max(BACK, z0 - depth + 1)
        for x in range(x1, x2 + 1):
            for z in range(deep, 32):
                for y in range(y1, y2 + 1): v.rm(x, y, z)
            for y in range(y1, y2 + 1): v.set(x, y, deep - 1, DARK)
            for z in range(deep, z0 + 1): v.set(x, y1 - 1, z, FOOTING)
            v.set(x, y2 + 1, z0, BAND)                              # its lintel
        v.set(x1, y1, deep, SOUL % 'false')
    for x in (17, 18, 19): v.set(x, 11, front(v, x, 10), railing('south'))
    for cx, cz, r, top in HEAPS:
        for x in range(max(0, int(cx - r)), min(39, int(cx + r)) + 1):
            for z in range(int(cz - r), min(31, int(cz + r)) + 1):
                n = int(top * (1 - ((x - cx) ** 2 + (z - cz) ** 2) ** .5 / r) + 2 * rnd('fall', x, z))
                if n < 1 or pool_ground(x, z) or 15 <= x <= 24 and z >= 20: continue
                for y in range(F + 1): v.put(x, y, z, PALE)
                for y in range(F + 1, F + 1 + n): v.put(x, y, z, BAND if rnd('lump', x, y, z) > .85 else PALE)
    settle(v)


def cut(v, x1, x2, y1, y2, z1, z2): box(v, x1, x2, y1, y2, z1, z2, AIR)


def room(v, b):
    """A room cut in the rock: dark walls on a dressed foot, a flat floor, corners left round."""
    x1, x2, y1, y2, z1, z2 = b
    for x in range(x1 - 1, x2 + 2):
        for z in range(z1 - 1, z2 + 2):
            ins = x1 <= x <= x2 and z1 <= z <= z2
            if ins:
                v.set(x, y1 - 1, z, FLOOR); v.set(x, y2 + 1, z, ROOF)
                for y in range(y1, y2 + 1): v.set(x, y, z, AIR)
            else:
                for y in range(y1, y2 + 1): v.set(x, y, z, FOOTING if y == y1 else DARK)
    for x, z in ((x1, z1), (x1, z2), (x2, z1), (x2, z2)):
        for y in range(y1 + 3, y2 + 1): v.set(x, y, z, DARK)


def entry(v):
    for x in (19, 20):
        cut(v, x, x, H, H + 2, 20, 23)                           # the slit behind the door
        v.set(x, F, 22, FLOOR)
        door(v, x, H, 22, 'north', 'left' if x == 19 else 'right')
        v.set(x, H + 2, 22, FOOTING)
    cut(v, 15, 20, H, H + 2, 20, 20)                             # first turn
    cut(v, 15, 16, H, H + 2, 18, 19)                             # second turn, into the hall
    for x in range(15, 21):
        for z in range(18, 23):
            if v.b.get((x, H, z)) == AIR: v.set(x, F, z, FLOOR)
    for y in range(H, H + 3):                                    # the jambs
        for x in (18, 21): v.set(x, y, 22, FOOTING)
    for x in range(17, 23): v.set(x, H + 3, 23, BAND)                  # a brow over the door
    v.set(15, H + 2, 20, SOUL % 'true'); v.set(20, H + 2, 21, SOUL % 'true')


def hall(v):
    room(v, HALL)
    # the wall of niches, most of them empty
    for x in range(13, 27, 3):
        for y in (7, 10, 13):
            for i in (0, 1):
                v.set(x + i, y, 6, AIR); v.set(x + i, y - 1, 6, FOOTING)
                if y < 13: v.set(x + i, y + 1, 6, AIR)
    for x, y in ((13, 7), (19, 10), (16, 13)): v.set(x, y, 6, SOUL % 'false')
    # leaning buttresses along the side walls
    for z in (9, 13):
        for x, s in ((12, 1), (26, -1)):
            if x == 26 and z == 9: continue
            for y in range(H, 13): v.set(x, y, z, FOOTING)
            v.set(x + s, H, z, FOOTING); v.set(x + s, H + 1, z, stair(FOOTING[:-1], 'west' if s > 0 else 'east'))
    # the fallen corner: a heap under the breach, sand poured over it
    for x in range(21, 27):
        for z in range(7, 13):
            n = int(max(0, 4.2 - ((x - 24) ** 2 + (z - 9.5) ** 2) ** .5) + rnd('heap', x, z) - .5)
            for y in range(H, H + n): v.set(x, y, z, 'dunemm:rocksand' if y == H + n - 1 and rnd('sand', x, z) > .35 else PALE)
    for x, z in BREACH: cut(v, x, x, 15, TOP, z, z)
    for x, z in ((22, 14), (23, 14)): v.set(x, H, z, FOOTING[:-1] + '_slab[type=bottom,waterlogged=false]')
    # light: a few lamps that still burn
    for z in (8, 15):
        v.set(12, 9, z, lamp('east'))
    v.set(26, 9, 15, lamp('west')); v.set(26, 9, 12, lamp('west'))
    for x in (14, 23): v.set(x, 9, 17, lamp('north'))
    v.set(18, 9, 6, lamp('south'))                             # one still burns between the niches
    for x in (15, 21):
        v.set(x, 14, 12, C + 'metal_girder[bottom=false,top=true,x=false,z=false]'); v.set(x, 13, 12, SOUL % 'true')
    v.chest(13, H, 8, 'east', 'jacurutu')            # a buttress stands to the south


def trial(v):
    room(v, TRIAL)
    cut(v, 10, 11, H, H + 2, 12, 13)
    for x in (10, 11):
        for z in (12, 13): v.set(x, F, z, FLOOR)
    for x, z in SLIT: cut(v, x, x, 11, TOP, z, z)
    v.set(5, H, 12, C + 'brown_seat')                            # where one is held and questioned
    for x, z in ((3, 9), (3, 15), (9, 9), (9, 15)):
        for y in range(H, 11): v.set(x, y, z, FOOTING)
    v.set(3, 8, 12, lamp('east', 'red'))
    v.set(8, 10, 9, SOUL % 'true'); v.set(8, 10, 15, SOUL % 'true')
    for x in (3, 4): v.set(x, H, 10, C + 'andesite_casing')
    v.set(3, H + 1, 10, MC + 'brewing_stand[has_bottle_0=false,has_bottle_1=false,has_bottle_2=false]')


def depot(v):
    room(v, DEPOT)
    cut(v, 27, 28, H, H + 1, 14, 14)
    v.set(27, F, 14, FLOOR); v.set(28, F, 14, FLOOR)
    door(v, 28, H, 14, 'east')
    for x in range(30, 37):
        if x == 33: continue
        v.set(x, H, 10, C + 'andesite_casing' if x % 3 == 0 else BARREL)
        if x % 2: v.set(x, H + 1, 10, VAULT)
    for x in (31, 32, 34, 35): v.set(x, H, 13, C + 'andesite_casing'); v.set(x, H + 1, 13, VAULT if x % 2 else BARREL)
    for x in (31, 33, 35):
        v.set(x, H, 16, VAULT); v.set(x, H + 1, 16, BARREL)
    v.chest(37, H, 11, 'west', 'jacurutu'); v.chest(37, H, 15, 'west', 'jacurutu'); v.chest(29, H, 11, 'east', 'jacurutu')
    v.set(34, 10, 13, C + 'rope_pulley[axis=x]')
    for x, z, f in ((29, 13, 'east'), (37, 13, 'west')): v.set(x, 8, z, lamp(f))
    v.set(33, 8, 16, lamp('north'))
    # the hidden way out: one wide, two high, to the north face
    cut(v, 33, 33, H, H + 1, -1, 9)
    for z in range(-1, 10): v.set(33, F, z, FLOOR)
    for z in (4, 8): v.set(33, H + 2, z, lamp('down'))


def cistern(v):
    """The poisoned pool: black stone, still water, the old winch over it."""
    for x in range(4, 13):
        for z in range(22, 31):
            rim = x in (4, 12) or z in (22, 30)
            v.set(x, 0, z, PALE)
            v.set(x, 1, z, SCORIA)
            for y in range(2, F + 1): v.set(x, y, z, SCORIA if rim else MC + 'water[level=0]')
            if rim: v.set(x, F, z, FOOTING)
            if rim and (x + z) % 3: v.set(x, H, z, FOOTING[:-1] + '_slab[type=bottom,waterlogged=false]')
    for x in (4, 12):
        for y in range(H, 10): v.set(x, y, 26, POST)
    for x in range(4, 13): v.set(x, 10, 26, GIRDER % 'true')
    v.set(8, 9, 26, C + 'rope_pulley[axis=x]')
    v.set(12, H, 29, C + 'fluid_tank[bottom=true,shape=plain,top=true]')
    for z in (27, 28): v.set(12, H, z, pipe())
    v.set(8, H, 30, C + 'metal_girder[bottom=true,top=true,x=false,z=false]')
    v.set(8, H + 1, 30, SOUL % 'false')
    for y in (H, H + 1): v.set(14, y, 24, POST)
    v.set(14, H + 2, 24, SOUL % 'false')


def pipe(a='north', b='south'):
    return C + 'fluid_pipe[' + ','.join(f'{d}={str(d in (a, b)).lower()}' for d in ('down', 'east', 'north', 'south', 'up', 'west')) + ',waterlogged=false]'


def sietch_jacurutu():
    v = V()
    mountain(v)
    south_face(v)
    hall(v); trial(v); depot(v); entry(v); cistern(v)
    v.mark(20, H, 20, 'dune_spawn', 'jacurutu')               # the word said on arrival (dune_camps.js)
    return v


if __name__ == '__main__':
    write({NAME: sietch_jacurutu})
