#!/usr/bin/env python3
"""Sixth lot of props as models in relief: the weighing desk of the surplus counter and what its tokens pay for.

Every shape comes from an image of Dune (2021) and Dune: Part Two, looked at and drawn again, never copied:
the desk of the Arrakeen residency (ochre panels in dark frames, handles, an arch between two pedestals), the pierced
screen behind it, the long wall carved with a worm under a rayed sun, the bronze wall of fish and moons over a bed, the
horned bull's head over a round door, the drum lamp carried in a dark hall, the woven runner of the great stair and
the crouching stone colossus of the parade ground. The pan and the dial of the desk are the pack's own drawing.
Shapes, materials, preview and checks come from gen_props_relief.py.

Usage:  python tools/gen_props_surplus_relief.py [--preview FILE] [--check] [--dry]
"""
import argparse
import json
import math
import sys

from gen_props_relief import ASSETS, MAT, Prop, check, fit, sheet, shown, tile

MAT.update({
    'surochre': ((126, 88, 44), (170, 124, 66), (206, 162, 98), 'leather'),    # panels of the desk
    'surframe': ((22, 20, 19), (44, 40, 37), (80, 72, 64), 'cast'),
    'surbrass': ((112, 86, 44), (172, 138, 76), (226, 198, 126), 'metal'),
    'surscreen': ((26, 24, 23), (50, 47, 44), (86, 80, 74), 'cast'),
    'surwall':  ((104, 72, 38), (150, 110, 62), (192, 150, 92), 'cast'),       # the carved wall
    'surworm':  ((128, 90, 48), (180, 136, 80), (222, 184, 124), 'cast'),
    'surring':  ((84, 56, 28), (126, 90, 50), (168, 126, 76), 'cast'),
    'surbronze': ((26, 22, 16), (52, 44, 30), (92, 78, 50), 'cast'),
    'surfish':  ((96, 72, 32), (152, 118, 56), (214, 178, 96), 'metal'),
    'surhide':  ((14, 11, 10), (32, 26, 23), (62, 52, 46), 'leather'),
    'surhorn':  ((140, 112, 62), (204, 178, 118), (240, 224, 176), 'cast'),
    'surglow':  ((255, 196, 104), (255, 232, 176), (255, 250, 232), 'cast'),
    'surrug':   ((78, 34, 26), (112, 52, 40), (144, 78, 60), 'leather'),
    'surthread': ((146, 110, 84), (182, 146, 116), (212, 182, 152), 'leather'),
    'surstone': ((74, 74, 68), (112, 111, 103), (150, 148, 138), 'cast'),
    'surstoned': ((44, 44, 41), (74, 73, 68), (104, 102, 95), 'cast'),
})


def block(name, gui=(22, -35, 0)):
    p = Prop(name, 'block')
    shown(p, gui, .3, (0, .5), ((75, 45, 0), (0, 2, 0), .3), ((0, 45, 0), (0, 0, 0), .32), ((0, 0, 0), (0, 13, 0), .5))
    return p


def sur_scale():
    p = block('sur_scale', (25, 150, 0))
    for x in (0, 10.5):                                           # two pedestals, an arch between them
        p.box(x, 1.2, 2, x + 5.5, 10, 14, 'surframe')
        for z in (1.5, 14):
            p.box(x + .8, 4, z, x + 4.7, 9.4, z + .5, 'surochre')
            p.box(x + 1.9, 5, z - .3 if z < 8 else z + .5, x + 3.6, 7.6, z if z < 8 else z + .8, 'surframe')   # the ring handle
        for z in (2.4, 11.6):
            p.box(x + .4, 0, z, x + 1.9, 1.2, z + 2, 'surbrass')
            p.box(x + 3.6, 0, z, x + 5.1, 1.2, z + 2, 'surbrass')
    p.box(5.5, 6.2, 2.4, 10.5, 10, 13.6, 'surochre')
    p.box(5.5, 5, 2.6, 6.8, 6.2, 13.4, 'surframe')
    p.box(9.2, 5, 2.6, 10.5, 6.2, 13.4, 'surframe')
    p.box(-.3, 10, 1, 16.3, 11, 15, 'surframe')
    p.box(.4, 11, 1.7, 15.6, 11.3, 14.3, 'surochre')
    p.box(1.2, 11.3, 4, 9.2, 12, 12, 'surframe')                 # the pan
    p.box(1.8, 12, 4.6, 8.6, 12.5, 11.4, 'surbrass')
    p.box(4.6, 12.5, 7.4, 5.8, 12.9, 8.6, 'surframe')
    p.box(10.4, 11.3, 6.4, 14.4, 12.4, 10.4, 'surframe')          # the dial
    p.box(11.7, 12.4, 7.8, 13.1, 14, 9, 'surbrass')
    for a, b, c, d in ((10.6, 14, 14.2, 18.4), (9.9, 14.8, 14.9, 17.6), (11.4, 13.4, 13.4, 19)):
        p.box(a, b, 7.6 - (a % 1) * .1, c, d, 9 + (a % 1) * .1, 'surframe')
    p.box(11, 14.8, 7.1, 13.8, 17.6, 7.5, 'surthread')
    p.box(12.2, 16, 6.8, 12.6, 17.8, 7.1, 'surworm', ('z', -22.5, (12.4, 16, 7)))
    p.box(12, 15.7, 6.7, 12.8, 16.5, 7.1, 'surbrass')
    return p


def panel(p, back, edge):
    """A wall panel of three blocks by two against the block behind, with its frame."""
    for x in (-16, 0, 16):
        for y in (0, 16):
            p.box(x, y, 14.6, x + 16, y + 16, 16, back)
    p.box(-16, 0, 13.4, 32, 1.4, 14.6, edge)
    p.box(-16, 30.6, 13.4, 32, 32, 14.6, edge)
    p.box(-16, 1.4, 13.4, -14.6, 30.6, 14.6, edge)
    p.box(30.6, 1.4, 13.4, 32, 30.6, 14.6, edge)


def sur_worm():
    p = block('sur_worm', (8, 160, 0))
    panel(p, 'surwall', 'surring')
    path = [(-12, 5), (-9.6, 3.6), (-7, 4.4), (-6, 7), (-7.6, 9.4), (-10, 10.6), (-10.6, 13.4), (-8.4, 15.6), (-5.4, 16.6), (-2.4, 17.6),
            (.6, 18.6), (3.6, 18), (5.6, 15.8), (5.4, 12.8), (3.4, 10.8), (1, 11.6), (1.2, 14)]
    path += [(8.8, 17.4), (11.6, 16), (14.4, 15.2), (17.2, 15.6), (19.8, 17.2), (21.4, 19.8), (21.8, 22.8), (23.6, 25.2), (26.4, 25.8), (28.4, 24)]
    for i, (x, y) in enumerate(path):
        r = 2.1 - (.5 if i in (0, 15, 16) else 0) - (.35 if i > 24 else 0)
        odd = i % 2
        p.box(x - r, y - r, 13.2 + odd * .5, x + r, y + r, 14.6, 'surring' if odd else 'surworm', ('z', 22.5 if odd else -22.5, (x, y, 14)))
    p.box(-6.4, 23.4, 13.2, -2.6, 27.2, 14.6, 'surring')           # the sun and its rays
    p.box(-5.4, 24.4, 12.9, -3.6, 26.2, 13.2, 'surworm')
    for a in (-45, -22.5, 0, 22.5):
        p.box(-10, 25, 14, 1, 25.6, 14.6, 'surworm', ('z', a, (-4.5, 25.3, 14)))
        if a in (0, 22.5, -22.5):
            p.box(-4.8, 20.6, 14.1, -4.2, 30, 14.6, 'surworm', ('z', a, (-4.5, 25.3, 14)))
    for i in range(5):                                             # the scored ground under it
        p.box(9 + i * 4.4, 3 + (i % 2), 14.2, 12.2 + i * 4.4, 9.4 + (i % 3), 14.6, 'surring')
    return p


def fish(p, x, y, k, way, tilt):
    """One leaping fish: x, y its middle, k its size, way 1 when it looks right."""
    o = ('z', tilt, (x, y, 14))
    for i, (a, b, h) in enumerate(((-3.2, -1.8, 1), (-1.8, .2, 1.7), (.2, 2.2, 1.9), (2.2, 3.6, 1.3))):
        u, v = sorted((x + way * a * k, x + way * b * k))
        p.box(u, y - h * k, 13.4 - (.3 if i in (1, 2) else 0), v, y + h * k, 14.6, 'surfish', o)
    u, v = sorted((x - way * 3.2 * k, x - way * 5.6 * k))
    p.box(u, y + .2 * k, 13.8, v, y + 1.6 * k, 14.6, 'surfish', o)
    p.box(u, y - 1.6 * k, 13.8, v, y - .2 * k, 14.6, 'surfish', o)


def sur_fish():
    p = block('sur_fish', (8, 160, 0))
    panel(p, 'surbronze', 'surfish')
    fish(p, -8, 21, 1.1, 1, -22.5)
    fish(p, 17, 24, 1.5, -1, -22.5)
    fish(p, 4, 9.5, 1.2, 1, 22.5)
    fish(p, 21.5, 10, 1.3, -1, 22.5)
    fish(p, -10, 7, .8, -1, 0)
    for x, y, r in ((1, 26, 1.5), (4.6, 18.6, 1.1), (13, 6, 1.4), (-3, 14.6, .6), (10.6, 14.6, .6), (28, 17.6, .8), (-13, 14, .7), (28, 4.4, .7)):
        p.box(x - r, y - r, 14.1, x + r, y + r, 14.6, 'surfish', ('z', 45, (x, y, 14)))
    return p


def sur_claustra():
    """One block of the pierced screen; it goes on from block to block on every side."""
    p = block('sur_claustra')
    for x, w in ((0, 1.2), (5.2, 1), (10.4, 1.2)):
        p.box(x, 0, 7, x + w, 16, 9, 'surscreen')
    for x in (3.2, 14):
        p.box(x, 0, 7.4, x + .6, 16, 8.6, 'surscreen')
    for y, h in ((0, 1.2), (6, 1), (11.4, 1.2)):
        p.box(0, y, 7.1, 16, y + h, 8.9, 'surscreen')
    for x0, y0, x1, y1 in ((1.2, 1.2, 3.2, 4), (6.2, 7, 8.4, 9.2), (11.6, 12.6, 14, 14.4), (6.2, 12.6, 10.4, 13.8), (14.6, 4.2, 16, 6), (1.2, 9, 2.6, 11.4), (8, 1.2, 10.4, 2.8),
                           (11.6, 7, 12.8, 8.6)):                  # the filled corners
        p.box(x0, y0, 7.2, x1, y1, 8.8, 'surscreen')
    return p


def sur_lamp():
    p = block('sur_lamp')
    p.box(4.5, 0, 4.5, 11.5, 1, 11.5, 'surframe')
    p.box(5.5, 1, 5.5, 10.5, 1.8, 10.5, 'surbrass')
    p.box(7.3, 1.8, 7.3, 8.7, 5.6, 8.7, 'surframe')
    p.box(6.4, 5.2, 6, 9.6, 6.2, 10, 'surframe')
    c = 11
    for r, h, g in ((5, 2.1, 0), (4.6, 3, .03), (3.6, 4.2, .06), (2.4, 4.8, .09)):       # the drum: slices on the axis x
        p.box(4.4 + g, c - r, 8 - h, 11.6 - g, c + r, 8 + h, 'surglow')
    for r, h in ((4.2, 1.7), (3, 3), (1.7, 4.2)):
        for x0, x1 in ((3.7 + r / 40, 4.4), (11.6, 12.3 - r / 40)):
            p.box(x0, c - r, 8 - h, x1, c + r, 8 + h, 'surframe')
    for y, z in ((13.6, 8), (8.4, 8), (11, 10.6), (11, 5.4), (12.8, 9.8), (9.2, 6.2), (12.8, 6.2), (9.2, 9.8)):
        for x in (3.3, 12.2):
            p.box(x, y - .5, z - .5, x + .5, y + .5, z + .5, 'surglow')
    return p


def sur_bull():
    p = block('sur_bull', (10, 155, 0))
    p.box(4, 1, 14.8, 12, 15, 16, 'surochre')
    p.box(5, 0, 15.2, 11, 1, 16, 'surframe')
    p.box(5, 15, 15.2, 11, 16, 16, 'surframe')
    p.box(4.8, 6, 9.5, 11.2, 13.6, 14.8, 'surhide')                # neck and skull
    p.box(5.2, 7.6, 6, 10.8, 13.4, 9.5, 'surhide')
    p.box(5.8, 12.8, 6.4, 10.2, 14.4, 9.4, 'surhide')
    p.box(5.9, 4, 4.6, 10.1, 9.4, 7.8, 'surhide', ('x', -22.5, (8, 9, 7)))
    p.box(5.6, 1.6, 4.2, 10.4, 4.8, 7.4, 'surhide', ('x', -22.5, (8, 9, 7)))
    for x in (6.2, 8.8):
        p.box(x, 2.6, 3.9, x + 1, 3.6, 4.2, 'surframe', ('x', -22.5, (8, 9, 7)))
    for x in (4.9, 10.5):
        p.box(x, 9.6, 6.6, x + .6, 10.8, 7.8, 'surhorn')
    for s in (-1, 1):
        def side(a, b, y0, y1, z0, z1, mat, rot=None):
            u, v = sorted((8 + s * a, 8 + s * b))
            p.box(u, y0, z0, v, y1, z1, mat, rot)
        side(2.8, 5.4, 9.6, 11, 9, 10.6, 'surhide', ('z', s * -22.5, (8 + s * 2.8, 10.4, 9)))      # ears
        side(2.4, 5.4, 12, 14.2, 7.2, 9.4, 'surframe')
        side(5.4, 9, 11.8, 13.8, 7.3, 9.2, 'surhorn')
        side(8.2, 11.4, 12.4, 14, 7.1, 8.8, 'surhorn', ('z', s * 22.5, (8 + s * 8.2, 12.6, 8)))
        side(10.6, 12, 14.4, 18, 6.9, 8.3, 'surhorn')
        side(10.9, 11.8, 17.6, 21, 6.8, 7.8, 'surhorn', ('z', s * 22.5, (8 + s * 11.3, 17.8, 7)))
    return p


def sur_runner():
    """The runner of the great stair: three blocks wide, one long, the pattern goes on from piece to piece."""
    p = block('sur_runner', (60, 0, 0))
    for x in (-16, 0, 16):
        p.box(x, 0, 0, x + 16, .5, 16, 'surrug')
    top = lambda x0, z0, x1, z1, m='surthread', h=.62: p.box(x0, .5, z0, x1, h, z1, m)
    for a in (-15.4, -10.6, 25.6, 30.4):                          # the borders and their stitches
        top(a, 0, a + 1, 16)
    for a in (-13, 28):
        for z in (1, 5, 9, 13):
            top(a, z, a + 1.2, z + 1.6)
    for a in (-6, 21.4):
        top(a, 0, a + .6, 16)
    top(4.6, 4, 11.4, 12)                                         # a square in stepped frames, joined to the next
    for z0, z1 in ((1.4, 2.2), (13.8, 14.6)):
        top(0, z0, 16, z1)
    for x0 in (0, 15.2):
        top(x0, 2.2, x0 + .8, 13.8)
    for x0 in (-3, 16):
        for z in (1.4, 13.8):
            top(x0, z, x0 + 3, z + .8)
        top(x0 + (0 if x0 < 0 else 2.2), 2.2, x0 + (.8 if x0 < 0 else 3), 4.6)
        top(x0 + (0 if x0 < 0 else 2.2), 11.4, x0 + (.8 if x0 < 0 else 3), 13.8)
    for x0 in (5.4, 9.8):
        top(x0, 0, x0 + .8, 1.4)
        top(x0, 14.6, x0 + .8, 16)
    return p


def sur_colossus():
    p = block('sur_colossus', (12, 150, 0))
    p.box(-14, 0, -6, 30, 2, 24, 'surstoned')
    p.box(-12.6, 2, -4.4, 28.6, 3.4, 22.6, 'surstone')
    p.box(-4, 3.4, 6, 20, 14, 21, 'surstoned')                    # the body
    for s in (-1, 1):
        def side(a, b, y0, y1, z0, z1, mat='surstone', rot=None):
            u, v = sorted((8 + s * a, 8 + s * b))
            p.box(u, y0, z0, v, y1, z1, mat, rot)
        side(11, 17, 3.4, 11, 4, 20)                               # knees, forearms, shoulders in tiers
        side(12, 19, 3.4, 7.4, -1, 5.4)
        side(16.6, 20, 3.4, 9, 6, 18.4, 'surstoned')
        side(9.6, 14.6, 11, 15.6, 6.6, 19.4, 'surstoned')
        side(8.4, 12.8, 14.4, 18, 7.6, 18.6)
    for w, y0, y1, z0, z1, m in ((5, 14, 16, 7, 19, 'surstoned'), (7.2, 16, 18.6, 5, 19.6, 'surstone'), (7.9, 18.6, 25, 4.4, 20, 'surstoned'), (7.2, 25, 28, 5.2, 19.2, 'surstone'),
                                 (5.6, 28, 30.4, 6.8, 17.6, 'surstoned'), (3, 30.4, 31.8, 9, 15.6, 'surstone')):      # the great domed head
        p.box(8 - w, y0, z0, 8 + w, y1, z1, m)
    for i in range(5):                                            # the hands before the face: five standing fingers
        x = 8 + (i - 2) * 3.8
        high = (12.4, 14.6, 15.6, 14.6, 12.4)[i]
        p.box(x - 1.5, 3.4, .6, x + 1.5, high - 2, 4.6 if i % 4 else 5.4, 'surstone')
        p.box(x - 1.2, high - 2, 1.2, x + 1.2, high, 5, 'surstoned')
        p.box(x - 1.7, 3.4, -1.2, x + 1.7, 7, .6, 'surstoned')
    for x in (2.6, 10.6):                                         # the closed eyes, the brow, the nose, the ribs of the hood
        p.box(x, 20.4, 3.8, x + 2.8, 21.4, 4.4, 'surstone')
    p.box(1.6, 22.2, 3.4, 14.4, 23.4, 4.4, 'surstone')
    p.box(7.2, 18.2, 3, 8.8, 22.2, 4.4, 'surstone')
    for x in (1.6, 4.6, 7.4, 10.2, 13.2):
        p.box(x, 23.4, 3.9, x + 1.2, 27 if x in (1.6, 13.2) else 29.6, 6.8 if 3 < x < 13 else 5.2, 'surstone' if 3 < x < 13 else 'surstoned')
    return p


PROPS = (sur_scale, sur_claustra, sur_lamp, sur_runner, sur_bull, sur_worm, sur_fish, sur_colossus)


def blockstate(name):
    turns = {'north': 0, 'east': 90, 'south': 180, 'west': 270}
    return {'variants': {f'facing={d}': {'model': f'dune:block/{name}', **({'y': y} if y else {})} for d, y in turns.items()}}


def main(PROPS=PROPS):
    ap = argparse.ArgumentParser()
    ap.add_argument('--preview')
    ap.add_argument('--check', action='store_true')
    ap.add_argument('--dry', action='store_true', help='preview or check without writing the assets')
    a = ap.parse_args()
    props = [f() for f in PROPS]
    for p in props:
        if p.name in ('sur_worm', 'sur_fish'):                    # wall trophies: in front of the back of an item frame
            p.display['fixed'] = {'rotation': [0, 0, 0], 'translation': [0, 0, -3], 'scale': [.5] * 3}
    bad = 0
    for p in props:
        fit(p)
        problems = check(p)
        bad += len(problems)
        print(p.name, len(p.els), 'boxes')
        for line in problems[:6]:
            print('  !', line)
    if not a.dry:
        def put(path, data):
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(json.dumps(data, separators=(',', ':')) + '\n', encoding='utf-8', newline='\n')
        tex = ASSETS / 'textures/block/props'
        for m in sorted({e[2] for p in props for e in p.els}):
            tile(m).save(tex / f'{m}.png', optimize=True)
        for p in props:
            put(ASSETS / f'models/block/{p.name}.json', p.json())
            put(ASSETS / f'models/item/{p.name}.json', {'parent': f'dune:block/{p.name}'})
            put(ASSETS / f'blockstates/{p.name}.json', blockstate(p.name))
    if a.preview:
        sheet(props, a.preview)
    if a.check and bad:
        sys.exit(1)


if __name__ == '__main__':
    main()
