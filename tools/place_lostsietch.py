#!/usr/bin/env python3
"""The lost sietches: the shell of rock and the twelve rooms, as lists of blocks.

    python tools/place_lostsietch.py          write server/kubejs/server_scripts/dune_lostsietch_pieces.js
    python tools/place_lostsietch.py --check  fail if the file is not what this script makes

A rock outcrop, 3 blocks all round, hides the walls. The place inside is 17 wide and 25 deep: two cells across, three deep, each cell 7 by 7 inside walls shared with its
neighbours. Height 0 is the floor, 1 to 4 the room, 5 the roof. The walker goes through the cells in a snake:
threshold, four drawn rooms, council. Inside a room the two middle lines (x = 3 and z = 3) stay free, so that
every door meets every other whatever the draw. The quarter x 0..2, z 0..2 belongs to the trace which the draw
puts there; the lit candle at (2, 2) is the place to read it.
"""
import json
import os
import sys

OUT = os.path.join(os.path.dirname(__file__), '..', 'server', 'kubejs', 'server_scripts', 'dune_lostsietch_pieces.js')

C, CD, MC = 'create:', 'createdeco:', 'minecraft:'
ROCK, CUT, BRICK, LAYER = C + 'ochrum', C + 'cut_ochrum', C + 'cut_ochrum_bricks', C + 'layered_ochrum'
FLOOR, ROOF = C + 'polished_cut_dripstone', C + 'cut_deepslate_bricks'
GLOBE = 'dune:glowglobe'
CELLS = [(0, 0), (1, 0), (1, 1), (0, 1), (0, 2), (1, 2)]   # the way through
ROOMS = ['cistern', 'windtrap', 'bunks', 'kitchen', 'still', 'suits', 'garden', 'stores', 'lookout', 'school']
FATES = ['dry', 'raid', 'smugglers']

BARREL = MC + 'barrel[facing=up,open=false]'
SIDE_BARREL = MC + 'barrel[facing=south,open=false]'
VAULT = C + 'item_vault[axis=x,large=false]'
POT = MC + 'decorated_pot[cracked=false,facing=south,waterlogged=false]'
CANDLE = MC + 'candle[candles=1,lit=true,waterlogged=false]'
CANDLES = MC + 'candle[candles=3,lit=true,waterlogged=false]'
WET = MC + 'water_cauldron[level=3]'
DRY = MC + 'cauldron'
WEB = MC + 'cobweb'
FIRE_OUT = MC + 'campfire[facing=north,lit=false,signal_fire=false,waterlogged=false]'
PIPE = C + 'fluid_pipe[down=true,east=false,north=false,south=false,up=true,waterlogged=false,west=false]'
TANK = C + 'fluid_tank[bottom=true,shape=window,top=true]'
COPPER = C + 'copper_casing'
BARS = CD + 'industrial_iron_bars[east=true,north=false,south=false,waterlogged=false,west=true]'
LOOM = MC + 'loom[facing=south]'
LECTERN = MC + 'lectern[facing=south,has_book=false,powered=false]'
CHISEL = C + 'cut_tuff_bricks'


def stair(block, facing, half='bottom'):
    return f'{block}_stairs[facing={facing},half={half},shape=straight,waterlogged=false]'


def slab(block, half='bottom'):
    return f'{block}_slab[type={half},waterlogged=false]'


def carpet(colour):
    return MC + colour + '_carpet'


def pot(plant):
    return MC + 'potted_' + plant


SEAT = stair(C + 'polished_cut_tuff', 'south')


MARGIN = 3     # the rock around the walls


def noise(x, z, step=4):
    """0 to 1, smooth over a few blocks, the same every time."""
    def at(i, k):
        return ((i * 374761393 + k * 668265263) ^ (i * k * 1274126177 + 911)) % 1009 / 1009
    i, k, fx, fz = x // step, z // step, (x % step) / step, (z % step) / step
    a = at(i, k) * (1 - fx) + at(i + 1, k) * fx
    c = at(i, k + 1) * (1 - fx) + at(i + 1, k + 1) * fx
    return a * (1 - fz) + c * fz


def strata(x, y, z):
    return LAYER if y in (2, 5) else CUT if noise(x + 31 * y, z, 3) > .68 else ROCK


def rock(b, wide, deep):
    """The place lies inside an outcrop: a dome over the roof and talus on the four sides, with a cleft for the way
    in (north) and one for the way out (east)."""
    for x in range(-MARGIN, wide + MARGIN):
        for z in range(-MARGIN, deep + MARGIN):
            out = max(-x, x - wide + 1, -z, z - deep + 1, 0)
            cleft = (x == 4 and z < 0) or (z == 20 and x >= wide)
            if out == 0:
                edge = min(x, z, wide - 1 - x, deep - 1 - z)
                if edge == 0:                           # no slate seen from outside
                    b[(x, 5, z)] = strata(x, 5, z)
                top = max(6, 5 + int(min(edge, 6) * .45 + noise(x, z) * 3 - .9))
                for y in range(6, min(top, 8) + 1):
                    b[(x, y, z)] = strata(x, y, z)
            elif cleft:
                b[(x, 0, z)] = FLOOR
            else:
                top = int(6.4 - 1.9 * out + noise(x + 7, z + 3, 3) * 5 - 2.5)
                for y in range(0, min(top, 5) + 1):
                    b[(x, y, z)] = strata(x, y, z)
    for x, z in ((3, -1), (5, -1), (wide, 19), (wide, 21)):     # a lamp on each side of the two clefts
        b[(x, 0, z)], b[(x, 1, z)], b[(x, 2, z)] = strata(x, 0, z), strata(x, 1, z), GLOBE


def shell():
    """Floor, walls, doors and roof. The door out of the council (right wall) is listed apart."""
    b = {}
    wide, deep = 17, 25
    for x in range(wide):
        for z in range(deep):
            b[(x, 0, z)] = FLOOR
            b[(x, 5, z)] = ROOF
    for x in range(wide):
        for z in range(deep):
            if x % 8 == 0 or z % 8 == 0:
                for y in range(1, 5):
                    b[(x, y, z)] = LAYER if y == 3 else ROCK
    # the doors along the way, one wide and three high
    for a, c in zip(CELLS, CELLS[1:]):
        if a[0] != c[0]:
            x, z = 8, a[1] * 8 + 4
        else:
            x, z = a[0] * 8 + 4, max(a[1], c[1]) * 8
        for y in range(1, 4):
            del b[(x, y, z)]
    for y in range(1, 4):                      # the way in
        del b[(4, y, 0)]
    rock(b, wide, deep)
    exit_door = [(16, y, 20) for y in range(1, 4)]
    return b, exit_door


def quarter(dx, dz):
    """Blocks of a quarter given from its outer corner: dx, dz = 0 at the two outer walls of that quarter."""
    return lambda x, z: (x if dx == 0 else 6 - x, z if dz == 0 else 6 - z)


NE, SW, SE = quarter(1, 0), quarter(0, 1), quarter(1, 1)


def put(room, q, x, y, z, block):
    px, pz = q(x, z) if q else (x, z)
    room[(px, y, pz)] = block


def cells(room, q, block, *spots):
    for x, y, z in spots:
        put(room, q, x, y, z, block)


def lamp(room):
    room[(3, 4, 3)] = GLOBE


# ---------- what stands in a room whatever happened there ----------
def base_cistern(r):
    for q in (NE, SW, SE):
        cells(r, q, stair(C + 'cut_ochrum_brick', 'south'), (1, 1, 1), (2, 1, 1))
        cells(r, q, BRICK, (0, 1, 1), (0, 1, 0))
    cells(r, NE, TANK, (0, 1, 2))
    cells(r, SE, PIPE, (0, 1, 2), (0, 2, 2))


def base_windtrap(r):
    for q in (NE, SW):
        cells(r, q, PIPE, (0, 1, 0), (0, 2, 0), (0, 3, 0), (0, 4, 0))
        cells(r, q, BARS, (1, 3, 1), (2, 3, 1))
    cells(r, SE, COPPER, (0, 1, 0), (1, 1, 0), (0, 1, 1), (0, 2, 0))
    cells(r, SE, C + 'cogwheel[axis=y,waterlogged=false]', (1, 2, 0))


def base_bunks(r):
    for q, colour in ((NE, 'brown'), (SW, 'orange'), (SE, 'red')):
        cells(r, q, slab(C + 'polished_cut_tuff'), (0, 1, 0), (0, 1, 1), (1, 1, 0), (1, 1, 1))
        cells(r, q, carpet(colour), (0, 2, 0))
        cells(r, q, slab(C + 'polished_cut_tuff', 'top'), (0, 3, 0), (0, 3, 1), (1, 3, 0), (1, 3, 1))


def base_kitchen(r):
    cells(r, NE, FIRE_OUT, (1, 1, 1))
    cells(r, NE, BRICK, (0, 1, 0), (1, 1, 0), (2, 1, 0))
    cells(r, SW, BARREL, (0, 1, 0), (1, 1, 0))
    cells(r, SW, POT, (0, 1, 1))
    cells(r, SE, slab(C + 'cut_ochrum', 'top'), (1, 1, 1), (2, 1, 1))
    cells(r, SE, pot('dead_bush'), (1, 2, 1))


def base_still(r):
    cells(r, NE, COPPER, (0, 1, 0), (1, 1, 0), (0, 1, 1), (1, 1, 1), (0, 2, 0))
    cells(r, NE, PIPE, (1, 2, 0), (1, 3, 0))
    cells(r, SW, DRY, (1, 1, 1))
    cells(r, SW, BARS, (0, 2, 2), (1, 2, 2))
    cells(r, SE, slab(C + 'polished_cut_tuff'), (1, 1, 1), (2, 1, 1))
    cells(r, SE, carpet('white'), (1, 2, 1), (2, 2, 1))


def base_suits(r):
    cells(r, NE, LOOM, (0, 1, 0), (1, 1, 0))
    cells(r, SW, BARREL, (0, 1, 0))
    cells(r, SW, slab(C + 'cut_ochrum', 'top'), (1, 1, 1), (2, 1, 1))
    cells(r, SW, carpet('gray'), (1, 2, 1))
    cells(r, SE, C + 'mechanical_press[facing=south]', (0, 1, 0))
    cells(r, SE, carpet('brown'), (1, 1, 1), (2, 1, 1))


def base_garden(r):
    for q in (NE, SW, SE):
        cells(r, q, MC + 'rooted_dirt', (0, 1, 0), (1, 1, 0), (0, 1, 1), (1, 1, 1))
        cells(r, q, MC + 'dead_bush', (0, 2, 0), (1, 2, 1))


def base_stores(r):
    cells(r, NE, VAULT, (0, 1, 0), (1, 1, 0), (0, 2, 0))
    cells(r, SW, SIDE_BARREL, (0, 1, 0), (1, 1, 0), (0, 2, 0))
    cells(r, SE, BARREL, (0, 1, 0), (1, 1, 0), (0, 1, 1))
    cells(r, SE, POT, (0, 2, 0))


def base_lookout(r):
    cells(r, NE, ROCK, (0, 1, 0), (0, 2, 0), (1, 1, 0))
    cells(r, NE, stair(C + 'cut_ochrum_brick', 'north'), (0, 1, 1))
    cells(r, SW, BARS, (0, 2, 1), (1, 2, 1))
    cells(r, SW, BARREL, (0, 1, 0))
    cells(r, SE, SEAT, (1, 1, 1), (2, 1, 1))
    cells(r, SE, CANDLES, (0, 1, 0))


def base_school(r):
    cells(r, NE, CHISEL, (0, 2, 0), (0, 2, 1), (0, 2, 2), (0, 1, 0), (0, 1, 1), (0, 1, 2))
    cells(r, SW, SEAT, (1, 1, 1), (2, 1, 1), (1, 1, 0), (2, 1, 0))
    cells(r, SE, LECTERN, (1, 1, 1))
    cells(r, SE, CHISEL, (0, 1, 0), (0, 2, 0))


# ---------- the trace: what rules one fate out. 'dry': water is still there; 'raid': all stands whole and in
# its place; 'smugglers': nobody has walked here for a long time ----------
def dust(r, *spots):
    for x, y, z in spots:
        r[(x, y, z)] = carpet('light_gray') if y == 1 else WEB


def trace(room, fate):
    r = {}
    if fate == 'dry':
        r.update({
            'cistern': {(0, 1, 0): WET, (1, 1, 0): WET, (0, 1, 1): WET, (1, 1, 1): WET},
            'windtrap': {(1, 1, 1): WET, (1, 2, 1): PIPE, (1, 3, 1): PIPE, (1, 4, 1): PIPE},
            'bunks': {(0, 1, 0): WET, (0, 1, 1): SIDE_BARREL, (1, 1, 0): WET},
            'kitchen': {(0, 1, 0): WET, (1, 1, 0): POT, (0, 1, 1): WET},
            'still': {(0, 1, 0): TANK, (0, 2, 0): TANK, (1, 1, 0): WET},
            'suits': {(0, 1, 0): WET, (1, 1, 1): slab(C + 'polished_cut_tuff'), (1, 2, 1): pot('fern')},
            'garden': {(0, 1, 0): MC + 'moss_block', (1, 1, 0): MC + 'moss_block', (0, 1, 1): WET,
                       (0, 2, 0): MC + 'azalea', (1, 2, 0): MC + 'fern'},
            'stores': {(0, 1, 0): WET, (1, 1, 0): WET, (0, 1, 1): WET, (0, 2, 0): pot('cactus')},
            'lookout': {(0, 1, 0): WET, (0, 1, 1): POT},
            'school': {(0, 1, 0): WET, (0, 1, 1): pot('bamboo'), (1, 1, 0): POT},
        }[room])
    elif fate == 'raid':
        r.update({
            'cistern': {(0, 1, 0): POT, (1, 1, 0): POT, (0, 1, 1): POT, (0, 1, 2): POT},
            'windtrap': {(0, 1, 0): C + 'andesite_casing', (0, 2, 0): C + 'cogwheel[axis=y,waterlogged=false]',
                         (1, 1, 0): carpet('white'), (0, 1, 1): carpet('white')},
            'bunks': {(0, 1, 0): carpet('brown'), (1, 1, 0): carpet('orange'), (0, 1, 1): carpet('red'),
                      (1, 1, 1): pot('dead_bush')},
            'kitchen': {(0, 1, 0): POT, (1, 1, 0): POT, (0, 1, 1): slab(C + 'cut_ochrum', 'top'),
                        (0, 2, 1): MC + 'flower_pot'},
            'still': {(0, 1, 0): BARREL, (0, 2, 0): BARREL, (1, 1, 0): BARREL, (1, 2, 0): MC + 'flower_pot'},
            'suits': {(0, 1, 0): SIDE_BARREL, (0, 2, 0): SIDE_BARREL, (1, 1, 0): carpet('gray'),
                      (1, 1, 1): carpet('brown')},
            'garden': {(0, 1, 0): SIDE_BARREL, (0, 2, 0): MC + 'flower_pot', (1, 1, 0): POT, (0, 1, 1): POT},
            'stores': {(0, 1, 0): VAULT, (1, 1, 0): VAULT, (0, 2, 0): VAULT, (1, 2, 0): VAULT, (0, 1, 1): BARREL},
            'lookout': {(0, 1, 0): BARREL, (0, 2, 0): MC + 'flower_pot', (1, 2, 0): BARS, (1, 1, 0): POT},
            'school': {(0, 1, 0): LECTERN, (0, 1, 1): POT, (1, 1, 0): MC + 'bookshelf', (0, 2, 1): MC + 'flower_pot'},
        }[room])
    else:
        dust(r, (0, 1, 0), (1, 1, 0), (0, 1, 1), (1, 1, 1), (0, 2, 0), (0, 4, 0))
        r.update({
            'cistern': {(0, 1, 0): DRY, (0, 2, 1): WEB},
            'windtrap': {(0, 1, 0): BARS, (1, 2, 0): WEB},
            'bunks': {(0, 1, 0): slab(C + 'polished_cut_tuff'), (0, 2, 1): WEB},
            'kitchen': {(0, 1, 0): FIRE_OUT, (0, 3, 0): WEB},
            'still': {(0, 1, 0): DRY, (0, 2, 1): WEB},
            'suits': {(0, 1, 0): LOOM, (0, 3, 0): WEB},
            'garden': {(0, 1, 0): MC + 'coarse_dirt', (1, 2, 0): WEB},
            'stores': {(0, 1, 0): BARREL, (0, 2, 1): WEB},
            'lookout': {(0, 1, 0): SEAT, (0, 3, 1): WEB},
            'school': {(0, 1, 0): LECTERN, (0, 3, 0): WEB},
        }[room])
    r[(2, 1, 2)] = CANDLE
    return r


def threshold():
    r = {}
    for q in (quarter(0, 0), NE):
        cells(r, q, BRICK, (1, 1, 0), (1, 2, 0), (1, 3, 0))
        cells(r, q, CANDLES, (0, 1, 1))
    cells(r, SW, BARREL, (0, 1, 0))
    cells(r, SE, POT, (0, 1, 0))
    lamp(r)
    return r


def council():
    """The hall where the walker says what happened: a pierced wall with light behind it, cushions, and in the
    far corner the sealed store of water (its two walls are taken away when the raid is named)."""
    r = {}
    for x in range(7):                                  # the pierced wall, along the far side
        if x == 3:
            continue
        if x < 3:
            r[(x, 1, 6)] = CHISEL
            r[(x, 2, 6)] = GLOBE if x % 2 else CHISEL
            r[(x, 3, 6)] = CHISEL if x % 2 else GLOBE
            r[(x, 4, 6)] = GLOBE if x % 2 else CHISEL
    cells(r, None, carpet('red'), (0, 1, 1), (1, 1, 0), (2, 1, 1), (0, 1, 4), (1, 1, 4), (2, 1, 4))
    cells(r, NE, SEAT, (1, 1, 1), (2, 1, 1))
    lamp(r)
    vault, seal = {}, []
    for z in range(4, 7):
        for y in range(1, 5):
            seal.append((4, y, z))
    for x in range(5, 7):
        for y in range(1, 5):
            seal.append((x, y, 4))
    for x in (5, 6):
        for z in (5, 6):
            vault[(x, 1, z)] = WET
    vault[(6, 2, 6)] = POT
    r.update(vault)
    for p in seal:
        r[p] = BRICK
    return r, seal


LAST = ('candle', 'carpet', 'potted_', 'flower_pot', 'cobweb', 'dead_bush', 'fern', 'azalea')


def blocks(cells_):
    """[x, y, z, id] in the order of building: what needs a support last."""
    return [[x, y, z, b] for (x, y, z), b in sorted(cells_.items(), key=lambda i: (
        any(w in i[1] for w in LAST), i[0][1], i[0][2], i[0][0]))]


def data():
    rooms = {}
    for name in ROOMS:
        base = {}
        globals()['base_' + name](base)
        lamp(base)
        rooms[name] = {'base': blocks(base), 'trace': {f: blocks(trace(name, f)) for f in FATES}}
    body, exit_door = shell()
    hall, seal = council()
    return {
        'w': 17, 'd': 25, 'cells': [[x, z] for x, z in CELLS],
        'shell': blocks(body), 'exit': [list(p) for p in exit_door],
        'threshold': blocks(threshold()), 'council': blocks(hall), 'seal': [list(p) for p in seal],
        'rooms': rooms,
    }


def text():
    return ('// Written by tools/place_lostsietch.py: do not edit. Blocks: [x, y, z, id]; rooms in their own 7 by 7,\n'
            '// heights from the floor (0) to the roof.\n'
            'const LSI_PIECES = ' + json.dumps(data(), separators=(',', ':')) + '\n')


if __name__ == '__main__':
    new = text()
    if '--check' in sys.argv:
        old = open(OUT, encoding='utf-8').read().replace('\r\n', '\n') if os.path.exists(OUT) else ''
        sys.exit(0 if old == new else 'dune_lostsietch_pieces.js is stale: run tools/place_lostsietch.py')
    open(OUT, 'w', encoding='utf-8', newline='\n').write(new)
    print('written', len(new), 'bytes')
