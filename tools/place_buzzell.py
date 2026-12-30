"""The sorting post of Buzzell (file `buzzell_rock.nbt`): a grey-black rock in the cold sea of Caladan, where the Sisters the
order has exiled sort soostones. An original design: no film shows the place. A sorting hall and a yard to the north-west,
the dormitory, the store, the weighing office the Matres left, a strand to the south-east with a slipway, two boats and
drying racks, a watch fire on the north hump, a landing pad, and four low landings for boats and swimmers.
Template about 92 x 93, y 0 is at world y 30 (the sea's top water block is template y 32), so the rock stands on any floor from y 30
up and never floats: every column goes down to the bottom layer. Also writes the spots the missions use
(server_scripts/dune_storyplaces_data.js). Usage: python -X utf8 tools/place_buzzell.py
x east, z south."""
import json, math, random
import nbtlib
import structlib
from voxkit import V
from filmlib import C, MC, AIR, stair

N = 88
BASE_Y = 30                    # world y of template y 0 (structure start_height is one above: jigsaw lowers by one)
SEA = 62 - BASE_Y              # template y of the top water block
G = SEA + 3                    # the ground people walk on; they stand at G + 1
POST, STRAND = (25, 31), (64, 66)          # where the missions happen (dune_storyplaces.js)
HUMP = (38, 8)
PAD = (16, 50, 30, 64)         # x1, z1, x2, z2

TUFF, BRICK, POLISH, SCORIA = MC + 'tuff', C + 'cut_tuff_bricks', C + 'polished_cut_tuff', C + 'cut_scorchia_bricks'
BASALT, SLATE, MOSSY, COBBLE = MC + 'smooth_basalt', MC + 'deepslate', MC + 'mossy_cobblestone', MC + 'cobbled_deepslate'
ROOF = C + 'oxidized_copper_shingle'
WOOD, LOG = MC + 'dark_oak_planks', MC + 'dark_oak_log'
COLD = MC + 'soul_lantern[hanging=false,waterlogged=false]'
COLD_H = MC + 'soul_lantern[hanging=true,waterlogged=false]'
WARM_H = MC + 'lantern[hanging=true,waterlogged=false]'
PANE = MC + 'glass_pane'


def noise(seed, scale):
    r = random.Random(seed)
    g = {}

    def at(x, z):
        fx, fz = x / scale, z / scale
        ix, iz = math.floor(fx), math.floor(fz)
        tx, tz = fx - ix, fz - iz
        tx, tz = tx * tx * (3 - 2 * tx), tz * tz * (3 - 2 * tz)
        val = lambda i, j: g.setdefault((i, j), r.random() * 2 - 1)
        a = val(ix, iz) * (1 - tx) + val(ix + 1, iz) * tx
        b = val(ix, iz + 1) * (1 - tx) + val(ix + 1, iz + 1) * tx
        return a * (1 - tz) + b * tz
    return at


WARP, ROUGH, STRATA = noise(7, 9.0), noise(11, 3.5), noise(13, 14.0)


def out(x, z):
    """Blocks outside the edge of the plateau (negative: inside). The union of four lobes: a kidney, hollow to the north-east."""
    lobes = ((26, 28, 23, 24), (62, 62, 21, 21), (44, 47, 21, 17), (24, 56, 13, 12), (38, 12, 13, 8))
    d = min((math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * min(rx, rz) for cx, cz, rx, rz in lobes)
    return d + 2.2 * WARP(x, z) + .8 * ROUGH(x, z)


def ground(x, z):
    """Top block of the rock in a column, None where there is only sea."""
    d = out(x, z)
    if d <= 0:
        y = G
        h = math.hypot(x - HUMP[0], (z - HUMP[1]) * 1.25)
        if h < 12: y += max(0, round(13 * min(1.0, (12 - h) / 8) + 1.6 * ROUGH(x, z) * (h > 3)))
        return y
    if d <= 2.6: return SEA                                   # the wet ledge a swimmer climbs on
    if d <= 8.5:
        y = round(SEA - 4 - (d - 2.6) * 4.2 + 2.5 * ROUGH(x, z))
        return y if y >= 0 else None
    return None


def rock(x, y, z, top):
    """The stone of a column: bands of deepslate, tuff and basalt, mossy at the waterline."""
    if y in (SEA, SEA - 1) and ROUGH(x * 1.7, z * 1.7) > -.1: return MOSSY
    k = y + 3 * STRATA(x, z) + 1.4 * ROUGH(x, z)
    if y < 14: return SLATE if k % 7 < 5 else COBBLE
    if y == top and y > SEA: return (BASALT, TUFF, TUFF, COBBLE)[int(abs(ROUGH(x * 2.3, z * 2.3)) * 9) % 4]
    return (SLATE, TUFF, BASALT, TUFF, SLATE, BASALT, BASALT)[int(k // 3) % 7]


def land(v):
    top = {}
    for x in range(N):
        for z in range(N):
            t = ground(x, z)
            if t is None: continue
            top[(x, z)] = t
            for y in range(t + 1): v.set(x, y, z, rock(x, y, z, t))
    return top


def clear(v, x1, x2, y1, y2, z1, z2):
    for x in range(x1, x2 + 1):
        for y in range(y1, y2 + 1):
            for z in range(z1, z2 + 1): v.set(x, y, z, AIR)


def house(v, x1, z1, x2, z2, wall=4, floor=POLISH, windows=True):
    """Low walls of tuff bricks on a floor at G, dark posts at the corners, a heavy gabled roof of green copper.
    The ridge runs along the long side. Rooms are cleared first: the hump may reach into them."""
    y0 = G + 1
    clear(v, x1 - 1, x2 + 1, y0, y0 + wall + 9, z1 - 1, z2 + 1)
    for x in range(x1, x2 + 1):
        for z in range(z1, z2 + 1):
            edge = x in (x1, x2) or z in (z1, z2)
            v.set(x, G, z, SCORIA if edge else floor)
            if not edge: continue
            corner = x in (x1, x2) and z in (z1, z2)
            for y in range(y0, y0 + wall):
                v.set(x, y, z, LOG + '[axis=y]' if corner else SCORIA if y == y0 else BRICK)
    if windows:
        for x in range(x1 + 3, x2 - 2, 4):
            for z in (z1, z2): v.set(x, y0 + 1, z, PANE)
        for z in range(z1 + 3, z2 - 2, 4):
            for x in (x1, x2): v.set(x, y0 + 1, z, PANE)
    along = (x2 - x1) >= (z2 - z1)
    a1, a2, b1, b2 = (x1, x2, z1, z2) if along else (z1, z2, x1, x2)
    put = (lambda a, y, b, st: v.set(a, y, b, st)) if along else (lambda a, y, b, st: v.set(b, y, a, st))
    low, high = ('south', 'north') if along else ('east', 'west')
    y, lo, hi = y0 + wall - 1, b1 - 1, b2 + 1
    while lo <= hi:
        for a in range(a1 - 1, a2 + 2):
            if lo == hi: put(a, y, lo, ROOF + '_slab[type=bottom,waterlogged=false]')
            else:
                put(a, y, lo, stair(ROOF, low)); put(a, y, hi, stair(ROOF, high))
                # under each step, so that no course hangs by its corner
                if lo > b1: put(a, y - 1, lo, ROOF + 's')
                if hi < b2: put(a, y - 1, hi, ROOF + 's')
        for a in (a1, a2):
            for b in range(lo + 1, hi): put(a, y, b, BRICK)
        lo, hi, y = lo + 1, hi - 1, y + 1


def doorway(v, x, z, facing):
    for i, half in enumerate(('lower', 'upper')):
        v.set(x, G + 1 + i, z, f'{MC}spruce_door[facing={facing},half={half},hinge=left,open=false,powered=false]')
    v.set(x, G + 3, z, LOG + '[axis=y]')


def trough(v, x, z, length):
    """A row of sorting tubs between two casings."""
    for i in range(length):
        v.set(x + i, G + 1, z, C + 'andesite_casing' if i in (0, length - 1) else MC + 'composter[level=0]')


def hall(v):
    house(v, 14, 13, 36, 22, wall=5)
    doorway(v, 20, 22, 'south'); doorway(v, 30, 22, 'south')
    for x in (20, 30):
        v.set(x, G + 3, 22, LOG + '[axis=x]')
    trough(v, 17, 16, 7); trough(v, 27, 16, 7)
    for x in (18, 22, 28, 32): v.set(x, G + 1, 18, stair(MC + 'spruce', 'north'))          # sorting stools
    # the weighing table: a beam scale of chains between two posts
    for x in (24, 26): v.set(x, G + 1, 19, C + 'andesite_casing')
    v.set(25, G + 1, 19, MC + 'spruce_slab[type=top,waterlogged=false]')
    for x in (19, 25, 31):
        for z in (14, 21): v.set(x, G + 4, z, COLD)
        v.set(x, G + 3, 14, SCORIA); v.set(x, G + 3, 21, SCORIA)
    for x in (15, 16): v.set(x, G + 1, 15, MC + 'barrel[facing=up,open=false]')

    for x in range(17, 34, 4):                                                             # brine tubs and baskets on the north wall
        v.set(x, G + 1, 14, MC + 'water_cauldron[level=2]'); v.set(x + 1, G + 1, 14, MC + 'barrel[facing=south,open=false]')
    for x in (34, 35):
        for z in (19, 20, 21): v.set(x, G + 1, z, MC + 'barrel[facing=west,open=false]' if z != 20 else MC + 'composter[level=3]')

def yard(v):
    """The open court south of the hall: paved, a drain, lamp posts. Nothing within seven blocks of the post."""
    for x in range(14, 37):
        for z in range(23, 41):
            v.set(x, G, z, BASALT if (x * 3 + z) % 11 == 0 else POLISH if (x + z) % 5 else BRICK)
    clear(v, 15, 35, G + 1, G + 7, 24, 39)
    for x, z in ((15, 24), (35, 24), (15, 39), (35, 39)):
        for y in range(G + 1, G + 4): v.set(x, y, z, MC + 'deepslate_brick_wall')
        v.set(x, G + 4, z, COLD)


def dorm(v):
    house(v, 39, 25, 49, 41, floor=WOOD)
    doorway(v, 39, 31, 'west')
    for z in (27, 30, 33, 36):
        for x, f in ((45, 'east'), (42, 'east')) if z != 30 else ((45, 'east'),):
            v.set(x, G + 1, z, f'{MC}gray_bed[facing={f},occupied=false,part=foot]')
            v.set(x + 1, G + 1, z, f'{MC}gray_bed[facing={f},occupied=false,part=head]')
    v.set(48, G + 1, 39, MC + 'campfire[facing=west,lit=true,signal_fire=false,waterlogged=false]')   # the stove, in a stone nook
    for x, z in ((48, 38), (47, 39), (48, 40)): v.set(x, G + 1, z, MC + 'deepslate_brick_wall')
    v.chest(48, G + 1, 27, 'west', 'buzzell'); v.chest(48, G + 1, 33, 'west', 'buzzell')
    for z in (28, 37):
        v.set(44, G + 4, z, WARM_H)
        v.set(44, G + 5, z, LOG + '[axis=x]')
        for x in range(40, 49): v.set(x, G + 5, z, LOG + '[axis=x]')

    for x in (43, 44):                                                                     # one long table with its two benches
        for z in (38, 39): v.set(x, G + 1, z, MC + 'spruce_slab[type=top,waterlogged=false]')
    for z in (38, 39):
        v.set(42, G + 1, z, stair(MC + 'spruce', 'west')); v.set(45, G + 1, z, stair(MC + 'spruce', 'east'))
    for z in (26, 39, 40): v.set(40, G + 1, z, MC + 'barrel[facing=east,open=false]')

def store(v):
    house(v, 13, 41, 23, 48, wall=4, windows=False)
    doorway(v, 18, 41, 'north')
    for x in (15, 16, 20, 21):
        v.set(x, G + 1, 46, MC + 'barrel[facing=up,open=false]')
        if x % 5: v.set(x, G + 2, 46, MC + 'barrel[facing=north,open=false]')
    v.chest(14, G + 1, 44, 'east', 'buzzell'); v.chest(22, G + 1, 44, 'west', 'buzzell')
    v.set(18, G + 3, 44, COLD)
    v.set(18, G + 4, 44, LOG + '[axis=x]')
    for x in range(14, 23): v.set(x, G + 4, 44, LOG + '[axis=x]')

    for z in (43, 44, 45, 46):                                                             # sacks and crates along the side walls
        v.set(14 if z != 44 else 15, G + 1, z if z != 44 else 46, MC + 'gray_wool')
        v.set(22, G + 1, z if z != 44 else 46, MC + 'barrel[facing=west,open=false]')

def office(v):
    """The weighing office the Honored Matres left: taller than the rest, red hangings, a desk and their great scale."""
    house(v, 45, 49, 53, 57, wall=5, floor=SCORIA)
    doorway(v, 49, 57, 'south')
    for x in (46, 47, 51, 52): v.set(x, G + 3, 50, MC + 'red_wool')
    for x in (46, 47, 51, 52): v.set(x, G + 2, 50, MC + 'red_wool')
    for x in (48, 49, 50): v.set(x, G + 1, 52, MC + 'spruce_slab[type=top,waterlogged=false]')
    v.set(49, G + 1, 51, stair(MC + 'spruce', 'north'))
    v.chest(46, G + 1, 55, 'east', 'buzzell')
    v.set(52, G + 1, 55, C + 'andesite_casing'); v.set(52, G + 2, 55, C + 'depot[waterlogged=false]')
    v.set(49, G + 4, 53, COLD)
    for x in range(46, 53): v.set(x, G + 5, 53, LOG + '[axis=x]')

    for z in (53, 54, 55): v.set(46, G + 1, z, MC + 'bookshelf'); v.set(46, G + 2, z, MC + 'bookshelf') if z != 55 else None
    for x in (50, 51): v.set(x, G + 1, 50, MC + 'barrel[facing=south,open=false]')

def strand(v):
    """The working strand to the south-east: gravel, drying racks, a winch at the head of the slipway, two boats."""
    for x in range(54, 76):
        for z in range(56, 79):
            if out(x, z) <= 0:
                v.set(x, G, z, MC + 'gravel' if ROUGH(x * 2, z * 2) > -.25 else TUFF)
                for y in range(G + 1, G + 7): v.rm(x, y, z)
    for x0 in (55, 60):                                      # drying racks: nets and weed on poles
        z = 74
        for x in (x0, x0 + 3):
            for y in range(G + 1, G + 4): v.set(x, y, z, MC + 'spruce_fence')
        for x in range(x0 + 1, x0 + 3):
            v.set(x, G + 3, z, MC + 'spruce_fence')
            v.set(x, G + 2, z, MC + 'cobweb')
    # the winch: a drum on two casings, a wheel on the side
    for z in (60, 64): v.set(68, G + 1, z, C + 'andesite_casing')
    for z in (61, 62, 63): v.set(68, G + 1, z, C + 'shaft[axis=z,waterlogged=false]')
    v.set(68, G + 1, 59, C + 'large_cogwheel[axis=z,waterlogged=false]')
    # a lean-to by the racks: the net chest
    for x in (55, 58):
        for z in (55, 58):
            for y in range(G + 1, G + 3): v.set(x, y, z, MC + 'spruce_fence')
    for x in range(55, 59):
        for z in range(55, 59): v.set(x, G + 3, z, ROOF + '_slab[type=bottom,waterlogged=false]')
    v.chest(56, G + 1, 55, 'south', 'buzzell')
    for x, z in ((57, 55),): v.set(x, G + 1, z, MC + 'barrel[facing=up,open=false]')
    for x, z in ((55, 62), (72, 72), (60, 78)):
        if out(x, z) <= 0:
            v.set(x, G + 1, z, MC + 'deepslate_brick_wall'); v.set(x, G + 2, z, COLD)


def boat(v, x, y, z):
    """A block boat drawn up, bow to the east: seven long, three wide."""
    for i in range(7):
        w = 0 if i in (0, 6) else 1
        for dz in range(-w, w + 1):
            v.set(x + i, y, z + dz, stair(MC + 'spruce', 'east' if i == 0 else 'west' if i == 6 else 'north' if dz < 0 else 'south', 'top') if (dz or i in (0, 6)) else WOOD)
        if 0 < i < 6:
            v.set(x + i, y + 1, z - 1, MC + 'spruce_trapdoor[facing=south,half=bottom,open=false,powered=false,waterlogged=false]')
            v.set(x + i, y + 1, z + 1, MC + 'spruce_trapdoor[facing=north,half=bottom,open=false,powered=false,waterlogged=false]')
    v.set(x + 3, y + 1, z, MC + 'spruce_slab[type=bottom,waterlogged=false]')


def landing(v, sx, sz, dx, dz, deck=6):
    """From a point of the plateau out to the sea: three steps down, then a low plank deck at water level, three wide."""
    x, z = sx, sz
    while out(x + dx, z + dz) <= 0: x, z = x + dx, z + dz
    back = {(1, 0): 'west', (-1, 0): 'east', (0, 1): 'north', (0, -1): 'south'}[(dx, dz)]
    for i in range(1, 4):
        for k in (-1, 0, 1):
            cx, cz = x + dx * i + (k if dz else 0), z + dz * i + (k if dx else 0)
            y = G + 1 - i
            for yy in range(SEA, y): v.set(cx, yy, cz, COBBLE)
            v.set(cx, y, cz, stair(MC + 'cobbled_deepslate', back))
            for yy in range(y + 1, G + 5): v.rm(cx, yy, cz)
    for i in range(4, 4 + deck):
        for k in (-1, 0, 1):
            cx, cz = x + dx * i + (k if dz else 0), z + dz * i + (k if dx else 0)
            v.set(cx, SEA, cz, WOOD)
            for yy in range(SEA + 1, G + 5): v.rm(cx, yy, cz)
            if i == 3 + deck and k:                          # the piles, down to the floor
                for yy in range(0, SEA): v.set(cx, yy, cz, LOG + '[axis=y]')
    ex, ez = x + dx * (3 + deck) + (1 if dz else 0), z + dz * (3 + deck) + (1 if dx else 0)
    v.set(ex, SEA + 1, ez, MC + 'spruce_fence'); v.set(ex, SEA + 2, ez, COLD)
    v.decks.append((x + dx * (3 + deck), SEA + 1, z + dz * (3 + deck)))           # where one climbs out of the boat


def pad(v):
    """A flat, open floor for an ornithopter, west of the store."""
    x1, z1, x2, z2 = PAD
    for x in range(x1, x2 + 1):
        for z in range(z1, z2 + 1):
            rim = x in (x1, x2) or z in (z1, z2)
            mid = abs(x - (x1 + x2) // 2) + abs(z - (z1 + z2) // 2)
            v.set(x, G, z, SCORIA if rim or mid == 4 else POLISH)
            for y in range(0, G):
                if not v.get(x, y, z): v.set(x, y, z, rock(x, y, z, G))
            for y in range(G + 1, G + 16): v.rm(x, y, z)
    for x in (x1, x2):
        for z in (z1, z2): v.set(x, G, z, MC + 'sea_lantern')


def watch(v):
    """The watch fire on the hump, and the stair cut up to it from the west end of the hall."""
    hx, hz = HUMP
    top = G + 10
    for x in range(hx - 3, hx + 4):
        for z in range(hz - 3, hz + 4):
            v.set(x, top, z, BRICK)
            for y in range(G, top):
                if not v.get(x, y, z): v.set(x, y, z, rock(x, y, z, top))
            for y in range(top + 1, top + 8): v.rm(x, y, z)
            if max(abs(x - hx), abs(z - hz)) == 3 and not (x == hx - 3 and abs(z - hz) < 2):
                v.set(x, top + 1, z, MC + 'deepslate_brick_wall')
    v.set(hx, top + 1, hz, MC + 'campfire[facing=north,lit=true,signal_fire=true,waterlogged=false]')
    v.set(hx + 2, top + 1, hz - 2, COLD)
    for i in range(10):                                      # ten steps, up to the east
        x, y = hx - 13 + i, G + 1 + i
        for z in (hz - 1, hz, hz + 1):
            for yy in range(G, y):
                v.set(x, yy, z, rock(x, yy, z, y))
            v.set(x, y, z, stair(MC + 'cobbled_deepslate', 'east'))
            for yy in range(y + 1, y + 6): v.rm(x, yy, z)


def people(v):
    for x, z, tag in ((19, 17, 'stp_folk'), (30, 19, 'stp_folk'), (44, 30, 'stp_folk'), (58, 68, 'stp_folk'), (49, 55, 'stp_weigher')):
        v.mark(x, G + 1, z, 'stp', tag)


def open_sky(v, x, z):
    return v.get(x, G, z) not in (None, AIR) and all(v.get(x, y, z) in (None, AIR) for y in range(G + 1, G + 12))


def spots(v):
    """Where the missions may put people and barrels: open ground of the plateau, never the sea, never a roof."""
    out_ = []
    x1, z1, x2, z2 = PAD
    for x in range(2, N - 2, 2):
        for z in range(2, N - 2, 2):
            if not all(open_sky(v, x + i, z + j) for i in (-1, 0, 1) for j in (-1, 0, 1)): continue
            if x1 <= x <= x2 and z1 <= z <= z2: continue     # the pad stays free for the ornithopter
            out_.append((x, z))
    return out_


def build():
    v = V()
    v.decks = []
    land(v)
    yard(v)
    hall(v); dorm(v); store(v); office(v)
    strand(v)
    pad(v)
    watch(v)
    landing(v, 30, 20, -1, 0)                                # west
    landing(v, 46, 40, 1, 0)                                 # north-east, under the dormitory
    landing(v, 62, 66, 0, 1)                                 # south, off the strand
    landing(v, 24, 56, 0, 1)                                 # south-west, under the pad
    x = 62
    while out(x + 1, 67) <= 0: x += 1
    for i in range(1, 7):                                    # the slipway east of the strand: planks down into the sea
        y = max(SEA - 2, G - i)
        for z in range(65, 70):
            for yy in range(SEA - 3, y): v.set(x + i, yy, z, COBBLE)
            v.set(x + i, y, z, stair(MC + 'spruce', 'west') if z in (66, 67, 68) else WOOD)
            for yy in range(y + 1, G + 5): v.rm(x + i, yy, z)
    boat(v, 60, G + 1, 60)
    boat(v, 58, G + 1, 71)
    people(v)
    return v


def walk(v, start):
    """Every place reachable on foot from start (feet position): one block up at a time, three down, no swimming."""
    free = lambda x, y, z: v.get(x, y, z) in (None, AIR)
    def stand(x, y, z):
        under = v.get(x, y - 1, z)
        return free(x, y, z) and free(x, y + 1, z) and under not in (None, AIR) and not under.split('[')[0].endswith(('_wall', '_fence'))
    seen, todo = {start}, [start]
    while todo:
        x, y, z = todo.pop()
        for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            for ny in (y + 1, y, y - 1, y - 2, y - 3):
                n = (x + dx, ny, z + dz)
                if n in seen or not stand(*n) or (ny > y and not free(x, y + 2, z)): continue
                if ny < y and not all(free(x + dx, yy, z + dz) for yy in range(ny + 2, y + 2)): continue
                seen.add(n); todo.append(n)
    return seen


def reachable(v):
    """From every landing one walks to the post, to the strand and to the pad, and back to the sea."""
    goals = {'post': (POST[0], G + 1, POST[1]), 'strand': (STRAND[0], G + 1, STRAND[1]),
             'pad': ((PAD[0] + PAD[2]) // 2, G + 1, (PAD[1] + PAD[3]) // 2)}
    for d in v.decks:
        got = walk(v, d)
        for name, g in goals.items():
            assert g in got, f'no way from the landing {d} to the {name}'
        assert d in walk(v, goals['post']), f'no way down from the post to the landing {d}'


def unsweep(path):
    """V.save tags every marker dune_spawn, and dune_camps.js kills those it does not know: take the tag off."""
    f = nbtlib.load(path)
    for e in f['entities']:
        e['nbt']['Tags'] = nbtlib.List[nbtlib.String]([t for t in e['nbt']['Tags'] if t != 'dune_spawn'])
    f.save()


def data_js(v, dry):
    # the template is the box of the blocks: its corner is (0, 0), whatever sticks out west or north of the design
    mx, mz = min(k[0] for k in v.b), min(k[2] for k in v.b)
    size = (max(k[0] for k in v.b) - mx + 1, max(k[2] for k in v.b) - mz + 1)
    post, strand_ = (POST[0] - mx, POST[1] - mz), (STRAND[0] - mx, STRAND[1] - mz)
    flat = ','.join(f'[{x - mx},{z - mz}]' for x, z in dry)
    return ('// Written by tools/place_buzzell.py: do not edit. Spots of the rock of Buzzell, in the coordinates of its template\n'
            '// (x east, z south, before the structure is turned). ground: template y where people stand.\n'
            f'const STP_ROCK = {{\n  size: [{size[0]}, {size[1]}], ground: {G + 1}, sea: {SEA},\n'
            f'  post: [{post[0]}, {post[1]}], strand: [{strand_[0]}, {strand_[1]}],\n  dry: [{flat}]\n}}\n')


if __name__ == '__main__':
    random.seed(1)
    v = build()
    structlib.tight_windows(v.b, {PANE: MC + 'glass'})
    reachable(v)
    dry = spots(v)
    structlib.OUT = 'server/kubejs/data/dune/structure'
    v.save('buzzell_rock')
    unsweep(structlib.OUT + '/buzzell_rock.nbt')
    open('server/kubejs/server_scripts/dune_storyplaces_data.js', 'w', newline='\n').write(data_js(v, dry))
    print(len(dry), 'dry spots')
