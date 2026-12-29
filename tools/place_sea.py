#!/usr/bin/env python3
"""The sea of Caladan: pontoon, diving bell, five grounds, four heaps, three clues, a rival's skiff, as lists of blocks.

    python tools/place_sea.py          write server/kubejs/server_scripts/dune_sea_pieces.js
    python tools/place_sea.py --check  fail if the file is not what this script makes

Three heights, told apart by the list a block is in:
    deck, skiff   y counts from the first layer of air over the sea (world 63); -1 is the water it floats in
    bell          y counts from the mouth of the bell, 2 over the ground
    the rest      y counts from the ground: of the wreck as a whole ('wrecks'), of its own column ('floor' lists)
x and z count from the middle of the bell; a wreck, a heap, a clue from its own middle.
"""
import json
import os
import sys

OUT = os.path.join(os.path.dirname(__file__), '..', 'server', 'kubejs', 'server_scripts', 'dune_sea_pieces.js')
C, MC = 'create:', 'minecraft:'
IRON, RUST, PANE = C + 'industrial_iron_block', C + 'weathered_iron_block', C + 'industrial_iron_window'
SPRUCE, DARK = MC + 'spruce_planks', MC + 'dark_oak_planks'
BARREL, SIDE_BARREL = MC + 'barrel[facing=up,open=false]', MC + 'barrel[facing=south,open=false]'
MUD, MOSS = MC + 'mud', MC + 'mossy_cobblestone'


def log(axis='y'):
    return MC + 'stripped_spruce_log[axis=%s]' % axis


def slab(name, half='bottom', wet=True):
    return '%s_slab[type=%s,waterlogged=%s]' % (name, half, str(wet).lower())


def stair(name, facing, half='bottom', wet=True):
    return '%s_stairs[facing=%s,half=%s,shape=straight,waterlogged=%s]' % (name, facing, half, str(wet).lower())


def chain(axis='y', wet=True):
    return MC + 'chain[axis=%s,waterlogged=%s]' % (axis, str(wet).lower())


def shaft(axis, wet):
    return C + 'shaft[axis=%s,waterlogged=%s]' % (axis, str(wet).lower())


def out(cells):
    """from the ground up: a block never waits for the one that holds it"""
    return [[x, y, z, b] for (x, y, z), b in sorted(cells.items(), key=lambda c: ('hanging=true' in c[1], c[0][1], c[0][2], c[0][0]))]   # a hanging lantern after what holds it


# ---------- the pontoon: 9 by 9, low edges so that a swimmer climbs aboard ----------
def deck():
    d = {}
    for x in range(-4, 5):
        for z in range(-4, 5):
            edge = max(abs(x), abs(z)) == 4
            if edge and abs(x) == abs(z):
                continue
            d[(x, 0, z)] = slab(MC + 'spruce', wet=False) if edge else (DARK if (x + z) % 5 == 0 else SPRUCE)
    for x, z in ((-3, -3), (3, -3), (-3, 3), (3, 3), (-3, 0), (3, 0), (0, -3), (0, 3)):
        d[(x, -1, z)] = BARREL
    # the winch: a gantry over the shaft, its crank, and an end of shaft on the edge for a machine of the crew
    d[(0, 0, 0)] = C + 'gearbox[axis=z]'
    d[(0, 1, 0)] = C + 'hand_crank[facing=up,waterlogged=false]'
    for x in range(1, 5):
        d[(x, 0, 0)] = shaft('x', False)
    for z in (-2, 2):
        for y in (1, 2, 3):
            d[(0, y, z)] = log()
        d[(0, 4, z)] = log('z')
    for z in (-1, 0, 1):
        d[(0, 4, z)] = log('z')
    for z in (-1, 1):
        d[(0, 3, z)] = chain(wet=False)
        d[(0, 2, z)] = MC + 'lantern[hanging=true,waterlogged=false]'
    # life aboard: a fire for those who come up cold, the catch, a bench
    d[(-3, 1, -3)] = MC + 'campfire[facing=south,lit=true,signal_fire=false,waterlogged=false]'
    d[(-3, 0, -3)] = MC + 'polished_deepslate'
    d[(-3, 1, 2)] = BARREL
    d[(-3, 1, 3)] = SIDE_BARREL
    d[(-3, 2, 3)] = BARREL
    d[(3, 1, 3)] = stair(MC + 'spruce', 'south', wet=False)
    d[(2, 1, 3)] = stair(MC + 'spruce', 'south', wet=False)
    return d


# ---------- the bell: dark metal, open below. Every cell round the 3 by 3 by 3 of air is a full block ----------
def bell():
    b = {}
    for y in range(3):
        for a in (-1, 0, 1):
            glass = PANE if y == 1 and a == 0 else IRON
            for x, z in ((a, -2), (a, 2), (-2, a), (2, a)):
                b[(x, y, z)] = glass
    for x in (-1, 0, 1):
        for z in (-1, 0, 1):
            b[(x, 3, z)] = IRON
        # the ledge where two may stand
        b[(x, 0, -1)] = slab(MC + 'polished_deepslate', wet=False)
    b[(0, 3, 0)] = C + 'gearbox[axis=z]'
    b[(-1, 2, 0)] = MC + 'lantern[hanging=true,waterlogged=false]'
    # the cone: shoulders over the walls
    for a in (-1, 0, 1):
        b[(a, 3, -2)] = stair(MC + 'polished_deepslate', 'south')
        b[(a, 3, 2)] = stair(MC + 'polished_deepslate', 'north')
        b[(-2, 3, a)] = stair(MC + 'polished_deepslate', 'east')
        b[(2, 3, a)] = stair(MC + 'polished_deepslate', 'west')
    return b


# ---------- the five grounds: 15 by 9 at most, 6 high at most ----------
def barge():
    """a rice barge: flat bottom, one side open, sacks and barrels still stowed"""
    w = {}
    for x in range(-7, 8):
        for z in range(-2, 3):
            w[(x, 0, z)] = DARK if (x * 2 + z) % 7 else SPRUCE
        for y in (1, 2):
            if not 1 <= x <= 4:
                w[(x, y, 3)] = DARK if y == 1 else SPRUCE
            if not (y == 2 and -5 <= x <= -3):
                w[(x, y, -3)] = DARK if y == 1 else SPRUCE
    for z in range(-2, 3):
        for x in (-7, 7):
            w[(x, 1, z)] = DARK
            w[(x, 2, z)] = SPRUCE
        for x in (-6, -5, 6):
            w[(x, 3, z)] = slab(MC + 'spruce')
    for x, z in ((-2, -2), (-1, -2), (0, -2), (-2, -1), (5, 1), (5, 2)):
        w[(x, 1, z)] = MC + 'hay_block[axis=y]'
    for x, z in ((2, -2), (3, -2), (3, -1), (-4, 2)):
        w[(x, 1, z)] = BARREL
    w[(-1, 2, -2)] = MC + 'hay_block[axis=x]'
    w[(3, 2, -2)] = SIDE_BARREL
    for y in (1, 2, 3, 4):
        w[(-3, y, 0)] = log()
    for z in (1, 2, 3, 4):
        w[(-3, 4, z)] = log('z')
    w[(-3, 3, 4)] = chain()
    w[(1, 1, 2)] = MC + 'moss_block'
    w[(6, 1, -2)] = MC + 'moss_block'
    return w


def cutter():
    """a smugglers' cutter: narrow, black, a wheelhouse, plates torn at the bow"""
    w = {}
    half = lambda x: 0 if x == 7 else 1 if x >= 5 or x == -7 else 2
    for x in range(-7, 8):
        h = half(x)
        for z in range(-h, h + 1):
            w[(x, 0, z)] = RUST if (x + 2 * z) % 6 == 0 else IRON
        for y in (1, 2):
            for z in {-h, h}:
                if not (z > 0 and 2 <= x <= 4 and y == 2) and not (z < 0 and x == 4):
                    w[(x, y, z)] = RUST if (x + y) % 4 == 0 else IRON
    for z in (-1, 0, 1):
        w[(-7, 1, z)] = w[(-7, 2, z)] = IRON
    for x in range(-5, -1):
        for z in (-2, 2):
            w[(x, 3, z)] = PANE if x in (-4, -3) else IRON
        for z in range(-2, 3):
            w[(x, 4, z)] = slab(MC + 'polished_blackstone')
    for z in (-1, 0, 1):
        w[(-5, 3, z)] = IRON
    for x, z in ((0, -1), (1, -1), (0, 1), (3, 0), (3, 1)):
        w[(x, 1, z)] = SIDE_BARREL
    w[(1, 2, -1)] = BARREL
    for y in (5,):
        w[(-4, y, 0)] = chain()
    return w


def battery():
    """an old coastal battery slid into the sea: a broken ring of casemates and two guns"""
    w = {}
    brick = lambda i: MC + ('cracked_deepslate_bricks' if i % 3 == 0 else 'deepslate_bricks')
    for x in range(-6, 7):
        for z in range(-3, 4):
            if abs(x) + abs(z) <= 8:
                w[(x, 0, z)] = MC + ('cobbled_deepslate' if (x * 3 + z) % 4 == 0 else 'polished_deepslate')
        for y in (1, 2, 3):
            if y < 3 or x not in (-1, 0, 1, 4, 5):
                w[(x, y, -4)] = brick(x + y)
    for z in range(-3, 3):
        for y in (1, 2, 3):
            w[(-6, y, z)] = brick(z + y)
            if y < 3 - (z > 0):
                w[(6, y, z)] = brick(z + y)
    for x in (-5, -4, -3):
        for z in (-3, -2, -1):
            w[(x, 4, z)] = slab(MC + 'deepslate_tile')
    for x in (-3, 3):
        w[(x, 1, -1)] = MC + 'polished_basalt[axis=y]'
        for z in (-1, 0, 1, 2):
            w[(x, 2, z)] = MC + 'polished_basalt[axis=z]'
        w[(x, 1, -2)] = RUST
    for x, z in ((-1, -3), (0, -3), (5, -2)):
        w[(x, 1, z)] = BARREL
    w[(0, 2, -3)] = SIDE_BARREL
    return w


def scree():
    """the foot of a fallen cliff: boulders, and the front of a small house they took down with them"""
    w = {}
    stones = [MC + 'tuff', MC + 'andesite', MOSS, MC + 'stone']
    for cx, cz, r, h in ((-5, -2, 2, 3), (-3, 2, 2, 2), (4, 2, 2, 3), (6, -2, 1, 2), (1, 3, 1, 1), (-6, 2, 1, 1)):
        for x in range(cx - r, cx + r + 1):
            for z in range(cz - r, cz + r + 1):
                far = abs(x - cx) + abs(z - cz)
                for y in range(h + 1):
                    if far <= r + 1 - y * (r + 1) / (h + 1.0) and abs(x) <= 7 and abs(z) <= 4:
                        w[(x, y, z)] = stones[(x * 5 + y * 3 + z * 7) % 4]
    for x in range(-1, 5):
        for y in (0, 1, 2, 3):
            if not (x in (1, 2) and y in (1, 2)) and not (y == 3 and x > 2):
                w[(x, y, -3)] = MC + ('mossy_stone_bricks' if (x + y) % 3 == 0 else 'stone_bricks')
    for z in (-2, -1, 0):
        w[(-1, 0, z)] = MC + 'stone_bricks'
        w[(-1, 1, z)] = MC + 'mossy_stone_bricks'
    w[(1, 0, -1)] = BARREL
    w[(2, 0, -1)] = SIDE_BARREL
    w[(3, 0, -2)] = MC + 'decorated_pot[cracked=false,facing=south,waterlogged=true]'
    return w


def kelp():
    """a kelp field: a small fishing boat caught in it, stakes and lines. The kelp itself is in 'plants'"""
    w = {}
    half = lambda x: 0 if abs(x) == 4 else 1
    for x in range(-4, 5):
        for z in range(-half(x), half(x) + 1):
            w[(x, 0, z)] = SPRUCE
        for z in {-half(x) - 1, half(x) + 1}:
            if not (z > 0 and x in (1, 2)):
                w[(x, 1, z)] = SPRUCE if x % 3 else DARK
        if x not in (0, 1):
            w[(x, 0, half(x) + 1)] = w[(x, 0, -half(x) - 1)] = DARK
    w[(4, 1, 0)] = w[(-4, 1, 0)] = DARK
    w[(-2, 1, 0)] = BARREL
    w[(-3, 1, 0)] = SIDE_BARREL
    for y in (1, 2, 3):
        w[(1, y, 0)] = log()
    for x, z in ((-6, -3), (-6, 3), (6, -3), (6, 3)):
        for y in (0, 1, 2):
            w[(x, y, z)] = MC + 'spruce_fence[east=false,north=false,south=false,waterlogged=true,west=false]'
    for x in (-6, 6):
        for z in range(-2, 3):
            w[(x, 2, z)] = chain('z')
    return w


# kelp planted column by column on the ground itself: x, z, height
PLANTS = {'kelp': [(x, z, 4 + (x * x + 3 * z) % 4) for x in range(-7, 8) for z in range(-4, 5)
                   if (x * 3 + z * 5) % 4 == 0 and not (abs(x) <= 5 and abs(z) <= 2) and (abs(x), abs(z)) != (6, 3) and not (abs(x) == 6 and abs(z) < 3)]}

# ---------- on the ground, each column at its own height ----------
HEAP = [[x, 0, z, MUD] for x, z in ((-1, 0), (0, -1), (0, 0), (0, 1), (1, 0))] + \
       [[0, 1, 0, MUD], [0, 2, 0, MC + 'sea_pickle[pickles=2,waterlogged=true]']]
# what tells one heap from another; it stands two blocks from the middle
MARKS = {
    'chain': [[2, y, 0, chain()] for y in range(4)],
    'post': [[2, y, 0, log()] for y in range(4)],
    'barrel': [[2, 0, 0, BARREL], [2, 1, 0, SIDE_BARREL], [2, 0, 1, SIDE_BARREL]],
    'stone': [[2, 0, 0, MOSS], [2, 1, 0, MOSS], [2, 0, 1, MOSS], [2, 0, -1, MOSS]],
}
CLUES = {
    'debris': [[0, 0, 0, SPRUCE], [1, 0, 0, slab(MC + 'spruce')], [0, 0, 1, slab(MC + 'dark_oak')], [-1, 0, -1, SIDE_BARREL]],
    'current': [[0, 0, 0, MC + 'spruce_fence[east=false,north=false,south=false,waterlogged=true,west=false]'],
                [0, 1, 0, MC + 'spruce_fence[east=false,north=false,south=false,waterlogged=true,west=false]'],
                [0, 2, 0, MC + 'light_gray_wool']],
    'weeds': [[x, 0, z, MC + 'dried_kelp_block'] for x, z in ((0, 0),)] +
             [[x, 0, z, MC + 'seagrass'] for x, z in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1))],
}


def skiff():
    """the rival's boat, alongside to the east"""
    d = {}
    for z in range(-4, 5):
        h = 0 if abs(z) == 4 else 1
        for x in range(7 - h, 7 + h + 1):
            d[(x, -1, z)] = RUST if (x + z) % 4 == 0 else IRON
        for x in {7 - h, 7 + h}:
            if not (x == 6 and z in (-1, 0, 1)):
                d[(x, 0, z)] = slab(MC + 'polished_blackstone', wet=False)
    d[(7, 0, -3)] = SIDE_BARREL
    d[(7, 0, 3)] = BARREL
    for y in (0, 1, 2):
        d[(7, y, 1)] = MC + 'dark_oak_fence[east=false,north=false,south=false,waterlogged=false,west=false]'
    d[(7, 3, 1)] = MC + 'black_wool'
    return d


def pieces():
    return {
        'deck': out(deck()), 'bell': out(bell()), 'skiff': out(skiff()),
        'wrecks': {'barge': out(barge()), 'cutter': out(cutter()), 'battery': out(battery()), 'scree': out(scree()), 'kelp': out(kelp())},
        'plants': PLANTS, 'heap': HEAP, 'marks': MARKS, 'clues': CLUES,
        'shaft': shaft('y', True), 'chain': chain(),
        # the middle of the wreck, of the four heaps and of the three clues, from the bell
        'wreck': [0, 13], 'heaps': [[0, 6], [10, 13], [0, 20], [-10, 13]],
        'spots': {'debris': [7, 7], 'current': [-7, 7], 'weeds': [7, 19]},
        # feet: the fisherman, a diver hauled up, the rival's men
        'fisher': [-2, 1, -1], 'aboard': [2, 1, -2], 'foes': [[3, 1, -1], [3, 1, 1], [3, 1, -3], [2, 1, 1], [2, 1, 2]],
        # x from, x to, z from, z to: all a site may touch
        'box': [-13, 13, -5, 23],
    }


def text():
    p, lines = pieces(), []
    dump = lambda v: json.dumps(v, separators=(',', ':'))
    for k, v in p.items():
        if isinstance(v, dict):
            lines.append('  %s: {\n%s\n  }' % (k, ',\n'.join('    %s: %s' % (n, dump(c)) for n, c in v.items())))
        else:
            lines.append('  %s: %s' % (k, dump(v)))
    return ('// priority: 2\n// Written by tools/place_sea.py, not by hand. The blocks of the sea of Caladan.\n'
            'const SEA_PIECES = {\n%s\n}\n' % ',\n'.join(lines))


if __name__ == '__main__':
    made = text()
    if '--check' in sys.argv:
        with open(OUT, encoding='utf-8', newline='') as f:
            if f.read().replace('\r\n', '\n') != made:
                sys.exit('dune_sea_pieces.js is not what tools/place_sea.py makes')
        print('dune_sea_pieces.js is up to date')
    else:
        with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
            f.write(made)
        print('written: %d characters' % len(made))
