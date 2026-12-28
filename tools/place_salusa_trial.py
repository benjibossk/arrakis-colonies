#!/usr/bin/env python3
"""The pieces of the trial of Salusa Secundus: twelve legs and the last place, as lists of blocks.

    python tools/place_salusa_trial.py          write server/kubejs/server_scripts/dune_salusa_pieces.js
    python tools/place_salusa_trial.py --check  fail if the file is not what this script makes

A piece is 13 wide and 17 deep. The walker comes in at z = 0 and leaves at z = 16 (x = 6).
The blocks are put by the game in the air only, on the ground of each column, and taken back.
"""
import json
import os
import sys

WIDE, DEEP = 13, 17
OUT = os.path.join(os.path.dirname(__file__), '..', 'server', 'kubejs', 'server_scripts', 'dune_salusa_pieces.js')

ASH, STONE, BARS = 'minecraft:gray_concrete_powder', 'minecraft:cobbled_deepslate', 'minecraft:iron_bars'
WALL, POST, GLASS = 'minecraft:polished_blackstone_brick_wall', 'minecraft:dark_oak_fence', 'minecraft:blue_stained_glass_pane'
EXIT = 'minecraft:red_carpet'


class Piece:
    def __init__(self):
        self.blocks = {}
        self.spots = {}
        self.foes = []
        # the way in and the way out: two posts each, a red carpet where one leaves
        for x in (4, 8):
            self.column(x, 0, POST, 2)
            self.column(x, DEEP - 1, POST, 2)
            self.put(x, 2, DEEP - 1, 'minecraft:lantern')
        self.spots['exit'] = [6, DEEP - 1]
        self.put(6, 0, DEEP - 1, EXIT)

    def put(self, x, y, z, block):
        assert 0 <= x < WIDE and 0 <= z < DEEP and 0 <= y <= 5, (x, y, z, block)
        self.blocks[(x, y, z)] = block

    def column(self, x, z, block, high):
        for y in range(high):
            self.put(x, y, z, block)

    def wall(self, x0, x1, z, block=STONE, high=2):
        for x in range(x0, x1 + 1):
            self.column(x, z, block, high)

    def spot(self, name, x, z, mark='minecraft:white_carpet'):
        self.spots[name] = [x, z]
        if mark:
            self.put(x, 0, z, mark)

    def data(self):
        return {'blocks': [[x, y, z, b] for (x, y, z), b in sorted(self.blocks.items(), key=lambda i: ('ladder' in i[1], i[0][1], i[0][2], i[0][0]))],
                'spots': self.spots, 'foes': self.foes}


def ash():
    p = Piece()
    for x, z in ((1, 2), (11, 3), (2, 9), (9, 7), (4, 14), (10, 12)):
        p.put(x, 0, z, ASH)
    # three rocks, each with its shelter just behind
    for i, (x, z) in enumerate(((3, 4), (9, 8), (4, 11))):
        p.wall(x, x + 1, z, STONE, 2)
        p.spot('rock%d' % (i + 1), x, z + 1, None)
    return p


def cables():
    p = Piece()
    # a way of chains and bars one block high, railed with posts: the walker who runs falls
    for z in range(3, 14):
        p.put(6, 0, z, BARS)
        if z % 3 == 0:
            p.column(4, z, POST, 2)
            p.column(8, z, POST, 2)
            p.put(5, 1, z, 'minecraft:chain')
            p.put(7, 1, z, 'minecraft:chain')
    return p


def cells():
    p = Piece()
    for i, (x, z) in enumerate(((2, 4), (10, 4), (2, 8), (10, 8), (2, 12), (10, 12))):
        for dx, dz in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            if not (dx == (1 if x < 6 else -1)):
                p.put(x + dx, 0, z + dz, GLASS)
        p.spot('cell%d' % (i + 1), x, z)
        p.column(x, z + 2, POST, 1)
    return p


def vines():
    p = Piece()
    for z in range(3, 14, 2):
        for x in range(1, 12):
            if (x + z) % 3 == 0:
                p.put(x, 0, z, 'minecraft:cobweb')
    for i, (x, z) in enumerate(((2, 6), (10, 8), (4, 12))):
        p.spot('root%d' % (i + 1), x, z, 'minecraft:brown_carpet')
        p.column(x + 1, z, POST, 3)
    return p


def war():
    p = Piece()
    for z in (4, 12):
        p.wall(0, 2, z, STONE, 1)
        p.wall(10, 12, z, STONE, 1)
    p.spot('red', 1, 8, 'minecraft:red_carpet')
    p.spot('black', 11, 8, 'minecraft:black_carpet')
    p.foes = [[2, 7], [2, 9], [10, 7], [10, 9]]
    return p


def dark():
    p = Piece()
    for z in range(2, 15, 2):
        p.column(1, z, STONE, 3)
        p.column(11, z, STONE, 3)
    for i, (x, z) in enumerate(((3, 5), (9, 8), (4, 12))):
        p.spot('cairn%d' % (i + 1), x, z, 'minecraft:light_gray_carpet')
        p.put(x + 1, 0, z, 'minecraft:cobbled_deepslate_wall')
    return p


def cold():
    p = Piece()
    for x, z in ((1, 3), (11, 6), (1, 11), (11, 13)):
        p.put(x, 0, z, 'minecraft:snow_block')
    for i, (x, z) in enumerate(((3, 4), (9, 8), (4, 12))):
        p.wall(x - 1, x + 1, z + 1, 'minecraft:packed_ice', 2)
        p.spot('ledge%d' % (i + 1), x, z)
    return p


def tower():
    p = Piece()
    for x in (0, 2):
        for z in (8, 10):
            p.column(x, z, POST, 4)
    for x in range(0, 3):
        for z in range(8, 11):
            p.put(x, 4, z, 'minecraft:dark_oak_slab')
    p.put(1, 5, 9, 'minecraft:lightning_rod')
    p.spot('gun', 1, 9, 'minecraft:gray_carpet')
    for i, (x, z) in enumerate(((7, 4), (5, 8), (7, 12))):
        p.wall(x - 1, x - 1, z, STONE, 2)
        p.column(x - 1, z + 1, STONE, 2)
        p.spot('cover%d' % (i + 1), x, z, None)
    return p


def rival():
    p = Piece()
    p.wall(2, 4, 9, STONE, 1)
    p.put(3, 0, 7, 'minecraft:barrel')
    p.spot('rival', 3, 8, 'minecraft:red_carpet')
    return p


def hunting():
    p = Piece()
    for x, z in ((2, 4), (10, 5), (3, 10), (9, 12)):
        p.wall(x, x + 1, z, STONE, 1)
        p.put(x, 1, z, STONE)
    for x, z in ((1, 7), (11, 9), (5, 6), (8, 8)):
        p.put(x, 0, z, 'minecraft:gray_carpet')
    p.foes = [[1, 12], [11, 12]]
    return p


def well():
    p = Piece()
    for dx in (-1, 0, 1):
        for dz in (-1, 0, 1):
            if dx or dz:
                p.put(9 + dx, 0, 8 + dz, 'minecraft:cobblestone_wall')
    p.put(9, 0, 8, 'minecraft:cauldron')
    p.column(8, 6, POST, 3)
    p.spot('well', 9, 6, 'minecraft:blue_carpet')
    return p


def wall():
    p = Piece()
    p.wall(0, 4, 9, STONE, 4)
    p.wall(8, 12, 9, STONE, 4)
    p.wall(5, 7, 9, STONE, 3)
    for y in range(3):
        p.put(6, y, 8, 'minecraft:ladder[facing=north]')
        p.put(6, y, 10, 'minecraft:ladder[facing=south]')
    p.column(11, 4, POST, 4)
    p.put(11, 4, 4, 'minecraft:lantern')
    p.spots['top'] = [6, 9]          # on top of the low part, three blocks up
    return p


def last():
    p = Piece()
    for x, z in ((0, 2), (12, 2), (0, 14), (12, 14)):
        p.column(x, z, WALL, 3)
    # three screens which may hide the operator, the post of his guards, the rack that draws a Sardaukar out
    for i, x in enumerate((2, 6, 10)):
        p.wall(x - 1, x + 1, 13, 'minecraft:spruce_planks', 2)
        p.spot('screen%d' % (i + 1), x, 12, 'minecraft:yellow_carpet')
    p.spot('post', 2, 4, 'minecraft:black_carpet')
    p.spot('bait', 11, 7, 'minecraft:orange_carpet')
    p.foes = [[5, 9], [7, 9], [6, 10], [3, 9], [9, 9], [4, 11], [8, 11], [6, 7]]
    return p


PIECES = {'ash': ash, 'cables': cables, 'cells': cells, 'vines': vines, 'war': war, 'dark': dark, 'cold': cold,
          'tower': tower, 'rival': rival, 'hunting': hunting, 'well': well, 'wall': wall, 'last': last}


def text():
    out = ['// Written by tools/place_salusa_trial.py: do not edit. spots and foes: [x, z] in the piece; blocks: [x, y, z, id].',
           'const SLS_PIECES = {']
    out += ['  %s: %s,' % (name, json.dumps(make().data(), separators=(',', ':'))) for name, make in PIECES.items()]
    return '\n'.join(out + ['}', ''])


if __name__ == '__main__':
    if '--check' in sys.argv:
        with open(OUT, encoding='utf-8') as f:
            same = f.read() == text()
        print('pieces: up to date' if same else 'pieces: run python tools/place_salusa_trial.py')
        sys.exit(0 if same else 1)
    with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
        f.write(text())
    print('%d pieces written' % len(PIECES))
