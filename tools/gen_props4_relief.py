#!/usr/bin/env python3
"""Fourth lot of props as models in relief: the pain box of the gom jabbar, the Suk doctor's case and the wall
water-measuring apparatus.

Shapes follow the films (the low dark coffer of 2021 with a green edge for the 1984 one; the 1984 doctor's
tools; the 1984 wall apparatus) and are the pack's own drawing. Nothing is copied from a mod or a picture.
Shapes, materials, preview and checks come from gen_props_relief.py.

Usage:  python tools/gen_props4_relief.py [--preview FILE] [--refs DIR] [--check] [--dry]
"""
import argparse
import json
import sys

from gen_props_relief import ASSETS, MAT, Prop, check, disc_flat, fit, sheet, shown, tile
from gen_props3_relief import beside, REFS as REFS3

MAT.update({
    'boxiron':   ((14, 17, 16), (33, 39, 36), (66, 76, 68), 'cast'),        # black gone green with age
    'boxworn':   ((60, 66, 58), (104, 112, 96), (156, 144, 110), 'cast'),
    'verdigris': ((46, 88, 74), (78, 132, 108), (138, 184, 156), 'cast'),
    'boxvoid':   ((2, 2, 3), (6, 6, 8), (12, 12, 14), 'cast'),
    'kithide':   ((28, 22, 20), (50, 42, 40), (84, 72, 66), 'leather'),     # anthracite leather
    'kitlining': ((50, 30, 26), (68, 44, 40), (96, 70, 60), 'leather'),
    'kitsilver': ((120, 124, 128), (176, 182, 186), (232, 236, 240), 'metal'),
    'kitbrass':  ((96, 72, 36), (150, 118, 62), (206, 176, 108), 'metal'),
    'kitblue':   ((16, 70, 150), (36, 122, 214), (150, 210, 255), 'glass'),
    'kithose':   ((110, 92, 64), (168, 148, 108), (214, 198, 160), 'cast'),
    'gaugeplate': ((86, 96, 112), (131, 141, 157), (176, 184, 198), 'cast'),
    'gaugedark':  ((10, 12, 18), (24, 28, 38), (52, 58, 72), 'cast'),
    'gaugerubber': ((8, 7, 7), (24, 21, 21), (58, 52, 50), 'leather'),
    'gaugefluid': ((76, 26, 16), (128, 50, 30), (196, 104, 66), 'glass'),
    'gaugeglass': ((150, 160, 170), (196, 200, 206), (250, 252, 254), 'glass'),
})


def pain_box():
    """Low dark coffer, ten wide and five high: a hand-sized black mouth in front, the lid set back in a
    double frame, green at the edges, the corners worn."""
    p = Prop('pain_box')
    p.box(3, 0, 4, 13, 1, 12, 'boxiron')                                    # floor, sides, back and roof
    p.box(3, 1, 4, 5, 4, 12, 'boxiron')
    p.box(11, 1, 4, 13, 4, 12, 'boxiron')
    p.box(5, 1, 9, 11, 4, 12, 'boxiron')
    p.box(3, 4, 4, 13, 4.5, 12, 'boxiron')
    p.box(5, 1, 8.7, 11, 4, 9, 'boxvoid')                                   # the dark inside: 6 x 3
    p.box(5, 1, 4.2, 11, 1.05, 8.7, 'boxvoid')
    p.box(5, 1.05, 4.2, 5.05, 4, 8.7, 'boxvoid')
    p.box(10.95, 1.05, 4.2, 11, 4, 8.7, 'boxvoid')
    for y in (.6, 4):                                                       # verdigris round the mouth
        p.box(4.6, y, 3.8, 11.4, y + .4, 4, 'verdigris')
    for x in (4.6, 11):
        p.box(x, 1, 3.8, x + .4, 4, 4, 'verdigris')
    for x0, x1 in ((3, 13),):                                               # outer frame of the lid
        p.box(x0, 4.5, 4, x1, 5, 5, 'boxiron')
        p.box(x0, 4.5, 11, x1, 5, 12, 'boxiron')
    p.box(3, 4.5, 5, 4, 5, 11, 'boxiron')
    p.box(12, 4.5, 5, 13, 5, 11, 'boxiron')
    p.box(4.8, 4.5, 5.8, 11.2, 4.75, 6.2, 'verdigris')                      # inner frame, set back
    p.box(4.8, 4.5, 9.8, 11.2, 4.75, 10.2, 'verdigris')
    p.box(4.8, 4.5, 6.2, 5.2, 4.75, 9.8, 'verdigris')
    p.box(10.8, 4.5, 6.2, 11.2, 4.75, 9.8, 'verdigris')
    for x in (2.9, 12.3):                                                   # corners rubbed bright
        for z in (3.9, 11.3):
            p.box(x, 4.6, z, x + .8, 5.1, z + .8, 'boxworn')
            p.box(x, -.05, z, x + .8, .7, z + .8, 'boxworn')
    shown(p, (28, 202, 0), ground=.55, third=((0, 180, 0), (0, 2.5, .5), .55),
          first=((0, 190, 0), (0, 3, 0), .55))
    return p


def suk_medical_kit():
    """Flat leather case open in two leaves: a ringed syringe and three silver tubes; a blue vial, a coiled
    hose and a round box; a silver diamond on the raised flap."""
    p = Prop('suk_medical_kit')
    for x0, x1 in ((0, 7.8), (8.2, 16)):
        p.box(x0, 0, 3.5, x1, .8, 12.5, 'kithide')
        p.box(x0 + .5, .8, 4, x1 - .5, 1, 12, 'kitlining')
        for z0, z1 in ((3.5, 4), (12, 12.5)):
            p.box(x0, .8, z0, x1, 1.4, z1, 'kithide')
    p.box(7.8, 0, 3.5, 8.2, .5, 12.5, 'kithide')                            # spine
    p.box(1.2, 1, 6, 2.2, 2, 10.4, 'kitsilver')                             # syringe: barrel, needle, rings
    p.box(1.55, 1.35, 4.4, 1.85, 1.65, 6, 'kitsilver')
    p.box(1.45, 1.25, 10.4, 1.95, 1.75, 11.2, 'kitbrass')
    for x in (.6, 2.2):
        p.box(x, 1.2, 9.8, x + .6, 1.8, 10.4, 'kitbrass')
        p.box(x, 1.2, 10.4, x + .6, 1.8, 11.6, 'kitsilver')
    for x in (3.5, 4.9, 6.3):                                               # three silver tubes, capped
        p.box(x, 1, 5, x + .8, 1.7, 11, 'kitsilver')
        p.box(x - .1, 1, 4.85, x + .9, 1.8, 5.8, 'kitbrass')
    p.box(3.2, 1.7, 8, 7.4, 1.9, 8.8, 'kithide')                            # the strap that holds them
    p.box(9, 1, 5, 10.8, 2.4, 9, 'kitblue')                                 # the blue vial
    p.box(9.4, 1.2, 9, 10.4, 2.2, 10, 'kitsilver')
    p.box(9.6, 1.4, 10, 10.2, 2, 10.8, 'kitbrass')
    for x0, z0, x1, z1 in ((11.4, 4.4, 15.2, 5), (11.4, 8, 15.2, 8.6), (11.4, 5, 12, 8), (14.6, 5, 15.2, 8),
                           (12.4, 5.6, 14.2, 6.1), (12.4, 7, 14.2, 7.5), (13.7, 6.1, 14.2, 7)):
        p.box(x0, 1, z0, x1, 1.6, z1, 'kithose')                            # coiled hose
    disc_flat(p, 13.2, 10.4, 1.5, 1, 2, 'kitsilver', steps=(.5, .83, 1))    # round box
    p.box(12.7, 2, 9.9, 13.7, 2.3, 10.9, 'kitbrass')
    lift = ('x', -45, (8, .8, 12.5))                                        # the flap, raised, with its diamond
    p.box(4.5, .4, 12.5, 11.5, 1, 16, 'kithide', lift)
    for z, w in ((12.9, .35), (13.5, 1), (14.1, 1.6), (14.7, 1), (15.3, .35)):
        p.box(8 - w, 1, z, 8 + w, 1.3, z + .6, 'kitsilver', lift)          # the silver diamond, in steps
    shown(p, (52, 180, 0), ground=.45, third=((0, 180, 0), (0, 2.5, .5), .45),
          first=((25, 180, 0), (0, 3, 0), .45))
    return p


def water_measure_wall():
    """Wall plate one block wide and one and a half high: two graduated glass columns of red-brown liquid, a
    dial box, a loop of black hose and a finned saucer. The front is north, the plate lies against the wall."""
    p = Prop('water_measure_wall', kind='block')
    p.box(.5, 0, 14, 15.5, 24, 16, 'gaugeplate')
    for y in (.4, 22.9):                                                    # bands and rivets
        p.box(.5, y, 13.6, 15.5, y + .7, 14, 'gaugedark')
    for x in (1.2, 14.1):
        for y in (1.8, 21.4):
            p.box(x, y, 13.6, x + .7, y + .7, 14, 'kitsilver')
    for x, level in ((12.4, 17.5), (9, 14.5)):                              # the two columns, on the reader's left
        p.box(x, 8, 12.2, x + 2, level, 14, 'gaugefluid')
        p.box(x, level, 12.2, x + 2, 20, 14, 'gaugeglass')
        for y0, y1 in ((7, 8), (20, 21)):
            p.box(x - .3, y0, 11.9, x + 2.3, y1, 14, 'kitsilver')
        p.box(x + .7, 21, 12.8, x + 1.3, 22.4, 13.4, 'gaugeglass')
        for i in range(1, 6):                                               # marks, without figures
            y = 8 + i * 2
            p.box(x - .4, y, 12, x + (.9 if i % 2 else .5), y + .25, 12.2, 'gaugedark')
    p.box(1.6, 13, 12.4, 7.4, 20, 14, 'gaugedark')                          # box: a round dial and two knobs
    p.box(2.2, 13.6, 12.1, 6.8, 19.4, 12.4, 'gaugeplate')
    for x0, y0, x1, y1 in ((3.5, 15.4, 5.5, 18.8), (2.8, 16.1, 6.2, 18.1)):
        p.box(x0, y0, 11.8 + (x0 == 2.8) * .05, x1, y1, 12.1, 'gaugeglass')
    p.box(4.35, 17, 11.6, 4.65, 18.5, 11.8, 'gaugefluid', ('z', -45, (4.5, 17.1, 11.7)))
    for x in (2.8, 5):
        p.box(x, 14.1, 11.4, x + 1.2, 15.2, 12.1, 'gaugerubber')
    for x0, y0, x1, y1 in ((2.4, 6, 3.4, 13), (3.4, 5.2, 7.4, 6.2), (7.4, 5.2, 8.4, 22.4), (8.4, 21.6, 9.7, 22.4),
                           (9.9, 5.8, 10.6, 7), (13.3, 5.8, 14, 7), (10.6, 5.8, 13.3, 6.5)):
        p.box(x0, y0, 12.6, x1, y1, 13.6, 'gaugerubber')                    # the black hose and its loop
    disc_flat(p, 8, 13, 2.8, 3.6, 4.6, 'kitsilver', steps=(.5, .83, 1))       # the saucer, its stem and fins
    p.box(7.2, 4.6, 12.2, 8.8, 5.2, 13.6, 'kitbrass')
    p.box(6.8, 2.6, 11.4, 9.2, 3.6, 14, 'gaugedark')
    for i in range(7):
        x = 3.6 + i * 1.35
        p.box(x, 1.1, 11.4, x + .6, 2.6, 14, 'kitbrass')
    p.display = {'gui': {'rotation': [20, 200, 0], 'translation': [0, -2, 0], 'scale': [.55] * 3},
                 'ground': {'translation': [0, 3, 0], 'scale': [.3] * 3},
                 'fixed': {'rotation': [0, 0, 0], 'translation': [0, -2, -4], 'scale': [.6] * 3},
                 'thirdperson_righthand': {'rotation': [75, 45, 0], 'translation': [0, 2.5, 0], 'scale': [.3] * 3},
                 'firstperson_righthand': {'rotation': [0, 225, 0], 'scale': [.35] * 3}}
    return p


PROPS = (pain_box, suk_medical_kit, water_measure_wall)
REFS = {'pain_box': 'objets/pain_box', 'suk_medical_kit': 'objets/suk_medical_kit',
        'water_measure_wall': 'objets/water_measure_wall'}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--preview')
    ap.add_argument('--refs', help='folder of the reference boards, shown beside the preview')
    ap.add_argument('--check', action='store_true')
    ap.add_argument('--dry', action='store_true', help='preview or check without writing the assets')
    a = ap.parse_args()
    props = [f() for f in PROPS]
    bad = 0
    for p in props:
        if p.kind == 'item':
            fit(p)
        problems = check(p)
        bad += len(problems)
        print(p.name, len(p.els), 'boxes')
        for line in problems:
            print('  !', line)
    if not a.dry:
        tex = ASSETS / 'textures/block/props'
        tex.mkdir(parents=True, exist_ok=True)
        for m in sorted({e[2] for p in props for e in p.els}):
            tile(m).save(tex / f'{m}.png', optimize=True)
        for p in props:
            f = ASSETS / f'models/{p.kind}/{p.name}.json'
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text(json.dumps(p.json(), separators=(',', ':')) + '\n', encoding='utf-8', newline='\n')
    if a.preview:
        sheet(props, a.preview)
        if a.refs:
            REFS3.update(REFS)
            beside(a.preview, props, a.refs)
    if a.check and bad:
        sys.exit(1)


if __name__ == '__main__':
    main()
