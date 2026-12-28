#!/usr/bin/env python3
"""Second lot of props as models in relief: chaumurky, baliset, baradye pistol, cutteray, sapho juice,
filmbook and dew collector (day and night).

Original designs after the fact sheets of the pack; nothing is copied from a mod, a film or a picture.
Shapes, materials, preview and checks come from gen_props_relief.py; this script owns these model files:
wikidesert_art.py no longer writes wkd_baliset.json.

Usage:  python tools/gen_props2_relief.py [--preview FILE] [--refs DIR] [--check] [--dry]
"""
import argparse
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

from gen_props_relief import ASSETS, MAT, TILES, Prop, check, fit, sheet, shown, tile

MAT.update({
    # chaumurky
    'vialglass': ((120, 122, 118), (150, 154, 148), (180, 184, 176), 'glass'),
    'glassrim':  ((176, 182, 172), (206, 212, 200), (232, 236, 224), 'glass'),
    'toxin':     ((24, 20, 24), (40, 34, 40), (56, 48, 56), 'glass'),
    'toxintop':  ((70, 66, 62), (92, 88, 80), (114, 108, 98), 'glass'),
    'glint':     ((110, 150, 90), (142, 188, 112), (180, 220, 150), 'glass'),
    'blackwax':  ((8, 8, 9), (30, 28, 30), (70, 66, 68), 'cast'),
    'vialbase':  ((60, 40, 26), (123, 86, 55), (176, 125, 88), 'metal'),
    # baliset
    'balwood':   ((56, 30, 24), (104, 62, 44), (147, 114, 89), 'leather'),
    'balface':   ((110, 80, 56), (160, 126, 94), (204, 180, 148), 'leather'),
    'balneck':   ((30, 22, 20), (60, 42, 34), (96, 70, 54), 'cast'),
    'gut':       ((150, 138, 120), (215, 203, 180), (248, 240, 222), 'metal'),
    'braid':     ((80, 26, 24), (137, 50, 45), (178, 92, 70), 'leather'),
    # baradye pistol
    'dustmetal': ((66, 72, 60), (117, 125, 102), (160, 168, 142), 'cast'),
    'bone':      ((180, 170, 154), (215, 205, 189), (240, 234, 222), 'cast'),
    'dyepowder': ((150, 30, 16), (222, 66, 30), (255, 140, 70), 'sand'),
    'jarglass':  ((150, 160, 160), (200, 214, 212), (240, 248, 246), 'glass'),
    # cutteray
    'rayblack':  ((8, 10, 10), (30, 27, 26), (62, 58, 56), 'cast'),
    'raygrey':   ((60, 66, 66), (103, 112, 112), (150, 158, 156), 'metal'),
    'raylens':   ((60, 130, 170), (130, 214, 232), (230, 255, 255), 'glass'),
    'smoke':     ((26, 32, 34), (52, 66, 68), (100, 122, 122), 'glass'),
    'raygrip':   ((50, 30, 22), (86, 56, 46), (144, 103, 81), 'leather'),
    # sapho
    'ruby':      ((58, 4, 14), (122, 14, 30), (196, 48, 58), 'glass'),
    'sglass':    ((120, 130, 118), (174, 182, 164), (225, 215, 194), 'glass'),
    'rootwood':  ((40, 34, 26), (143, 118, 91), (203, 183, 155), 'leather'),
    'fibre':     ((110, 90, 60), (174, 158, 132), (214, 200, 174), 'sand'),
    # filmbook
    'fbcase':    ((39, 36, 36), (68, 66, 64), (105, 104, 102), 'cast'),
    'fbtrim':    ((119, 98, 82), (181, 157, 142), (212, 196, 176), 'metal'),
    'fbscreen':  ((12, 20, 22), (30, 50, 54), (74, 112, 112), 'glass'),
    'fbcover':   ((150, 92, 14), (214, 150, 48), (248, 206, 110), 'glass'),
    'fbwire':    ((150, 140, 130), (208, 195, 176), (244, 238, 224), 'metal'),
    'fbring':    ((30, 84, 52), (58, 140, 82), (120, 196, 128), 'metal'),
    # dew collector
    'chromo':    ((186, 184, 170), (228, 226, 212), (253, 252, 244), 'cast'),
    'dewclear':  ((96, 122, 138), (150, 178, 190), (214, 236, 242), 'glass'),
    'dewdrop':   ((120, 176, 214), (190, 228, 248), (255, 255, 255), 'glass'),
    'packsand':  ((112, 100, 66), (160, 142, 98), (196, 180, 134), 'sand'),
    'packwet':   ((70, 60, 40), (105, 90, 60), (138, 122, 86), 'sand'),
    'sprout':    ((51, 84, 5), (120, 156, 60), (169, 201, 114), 'leather'),
})
ALPHA = {'dewclear': 150}
# glass and liquids: one even tone, the grain of the other materials reads as blotches on them
FLAT = ('vialglass', 'glassrim', 'toxin', 'toxintop', 'glint', 'ruby', 'sglass')


def even(name):
    base = MAT[name][1]
    im = Image.new('RGBA', (16, 16), base + (255,))
    for x in range(16):
        for y in range(16):
            k = (x * 7 + y * 3) % 5 - 2                                   # barely there
            im.putpixel((x, y), tuple(c + k for c in base) + (255,))
    return im


def texture(name):
    return even(name) if name in FLAT else tile(name)


TILES.update({m: np.asarray(even(m)).astype(float) for m in FLAT})       # the preview uses them too


def rounded(p, cx, cz, r, y0, y1, mat, depth=None):
    """A slab with cut corners (two crossed boxes); depth: half size along z, for a flattened shape."""
    d = r if depth is None else depth
    p.box(cx - r, y0, cz - d * .62, cx + r, y1, cz + d * .62, mat)
    p.box(cx - r * .62, y0, cz - d, cx + r * .62, y1, cz + d, mat)


def poison_vial():
    """Chaumurky: a flat three-cornered ampoule of smoked glass, the dark dose level inside, one pointed stopper."""
    p = Prop('poison_vial')
    slope = math.tan(math.radians(22.5))                                  # the lean of the flanks
    p.box(3.4, 0, 6.4, 12.6, 1, 9.6, 'glassrim')                          # thick glass foot
    for y0, y1, mat in ((1, 2, 'toxin'), (2, 3, 'toxin'), (3, 4, 'toxin'), (4, 5, 'toxin'), (5, 5.35, 'toxintop'),
                        (5.35, 6, 'vialglass'), (6, 7, 'vialglass'), (7, 8, 'vialglass'), (8, 9, 'vialglass')):
        h = round(4.6 - ((y0 + y1) / 2 - 1) * slope - .45, 3)              # edges buried in the walls
        p.box(8 - h, y0, 6.9, 8 + h, y1, 9.1, mat)
    p.box(3.4, 1, 6.4, 4.2, 9.66, 9.6, 'glassrim', ('z', -22.5, (3.4, 1, 8)))    # the two walls, seen in section
    p.box(11.8, 1, 6.4, 12.6, 9.66, 9.6, 'glassrim', ('z', 22.5, (12.6, 1, 8)))
    p.box(6.6, 8.9, 6.6, 9.4, 9.6, 9.4, 'glassrim')                       # shoulder
    p.box(7.1, 9.6, 7.1, 8.9, 10.8, 8.9, 'vialglass')                     # short neck
    p.box(6.8, 10.8, 6.8, 9.2, 11.6, 9.2, 'blackwax')                     # seal
    p.box(7.35, 11.55, 7.35, 8.65, 12.85, 8.65, 'blackwax', ('z', 45, (8, 12.2, 8)))   # the one point
    p.box(5, 2, 9.1, 5.5, 6.6, 9.3, 'glint', ('z', -22.5, (5, 2, 9.2)))    # a greenish light on the face
    shown(p, (8, -22, 0), ground=.3, fixed=(0, .6), third=((0, 0, 0), (0, 3, 1), .4),
          first=((0, -30, 0), (1, 2.5, 0), .4))
    return p


def wkd_baliset():
    """Nine strings in three threes, an almond body with a notch for the forearm, a bent head."""
    p = Prop('wkd_baliset')
    for y0, y1, x0, x1, mat in ((-4, -2.6, 5, 11, 'balwood'), (-2.6, -1, 3.4, 12.8, 'balwood'),
                                (-1, 1.4, 2.4, 13.8, 'balwood'), (1.4, 4, 2.2, 13.8, 'balwood'),
                                (4, 6, 3, 13.2, 'balwood'), (6, 7.6, 4.6, 11.8, 'balwood'),   # the notch
                                (7.6, 9, 4, 11, 'balwood'), (9, 10.4, 5.2, 10.4, 'balwood')):
        p.box(x0, y0, 6, x1, y1, 9.6, mat)
    for y0, y1, x0, x1 in ((-3, -1, 5, 11), (-1, 4, 3.4, 12.6), (4, 6, 4, 12), (6, 9.2, 5.2, 10.8)):
        p.box(x0, y0, 9.6, x1, y1, 10, 'balface')                        # sound board
    p.box(6, 9.2, 8, 10, 19, 10.1, 'balneck')
    for i, x in enumerate((6.35, 6.7, 7.05, 7.65, 8, 8.35, 8.95, 9.3, 9.65)):
        p.box(x - .09, .6, 10.4, x + .09, 19.2, 10.6, 'gut')
    p.box(5.8, -.4, 10, 10.2, .8, 10.45, 'balneck')                      # bridge
    p.box(5.9, 19, 8, 10.1, 19.6, 10.7, 'bone')                          # nut
    p.box(6.3, 19.6, 7.4, 9.7, 22.4, 9.6, 'balwood')                     # the head, short and bent back
    p.box(6.8, 21.6, 5.8, 9.2, 23.4, 7.8, 'balwood')
    for i in range(5):
        p.box(5, 19.7 + i * .62, 8, 6.3, 20.15 + i * .62, 8.8, 'bone')
    for i in range(4):
        p.box(9.7, 19.9 + i * .65, 8, 11, 20.35 + i * .65, 8.8, 'bone')
    for x, y in ((3.9, 2.2), (4.5, 3.1), (5.3, 3.8)):                    # three curved slits
        p.box(x, y - 1.6, 10, x + .45, y - .5, 10.15, 'rayblack')
    for x, y in ((11.6, 2.2), (11, 3.1), (10.3, 3.8)):
        p.box(x, y - 1.6, 10, x + .45, y - .5, 10.15, 'rayblack')
    p.box(7.2, -4.8, 7.2, 8.8, -4, 8.8, 'bone')                          # strap pin
    p.box(7.2, -4.8, 5.3, 8.8, -4.2, 7.2, 'braid')                       # braided strap, behind
    p.box(7.2, -4.2, 5.3, 8.8, 4, 6, 'braid')
    p.box(7.2, 4, 4.6, 8.8, 14, 5.3, 'braid')
    p.box(7.2, 14, 4.6, 8.8, 15.4, 8, 'braid')
    p.box(7, 3.4, 5.1, 9, 4.6, 6.1, 'fibre')
    shown(p, (10, -15, -45), ground=.3, fixed=(0, .5), third=((0, 180, -55), (0, 2, -1), .5),
          first=((0, 170, -40), (0, 1, 0), .4))
    return p


def baradye_pistol():
    """A dust gun: wide flared muzzle, dye jar under it, static coil on top, wrapped grip."""
    p = Prop('baradye_pistol')
    p.box(6, 8, 3.5, 10, 11, 14, 'dustmetal')                            # body
    p.box(6.6, 8.4, 1.5, 9.4, 10.8, 3.5, 'dustmetal')                    # barrel, widening
    p.box(5.8, 7.6, .2, 10.2, 11.6, 1.5, 'dustmetal')
    for x0, y0, x1, y1 in ((6.4, 11.4, 9.6, 12.4), (6.4, 6.8, 9.6, 7.8), (5, 8.2, 6, 11), (10, 8.2, 11, 11),
                           (5.5, 11, 6.4, 11.9), (9.6, 11, 10.5, 11.9), (5.5, 7.3, 6.4, 8.2), (9.6, 7.3, 10.5, 8.2)):
        p.box(x0, y0, -1.6, x1, y1, .2, 'bone')                          # round flared muzzle
    p.box(6, 7.8, -.4, 10, 11.4, .2, 'dyepowder')                        # dust in the mouth
    p.box(6.4, 7.4, 3.8, 9.6, 8, 8.2, 'raygrey')                         # jar collar
    p.box(6.2, 3.6, 4, 9.8, 6, 8, 'dyepowder')                           # the dye, seen
    p.box(6.2, 6, 4, 9.8, 7.4, 8, 'jarglass')
    p.box(6.4, 2.8, 4.2, 9.6, 3.6, 7.8, 'raygrey')
    p.box(7.3, 11, 4.6, 8.7, 11.7, 12, 'rayblack')                       # coil core
    for z in (5, 6.6, 8.2, 9.8):
        p.box(6.6, 11, z, 9.4, 12.6, z + .8, 'vialbase')
    p.box(7.7, 12.6, 5, 8.3, 13, 10.6, 'bone')
    p.box(10, 10, 11, 10.5, 10.6, 13.4, 'vialbase')                      # charge wire
    p.box(9.4, 11, 11, 10.5, 11.5, 11.6, 'vialbase')
    p.box(10, 10.6, 11, 10.5, 11, 11.6, 'vialbase')
    p.box(6.4, 8.4, 14, 9.6, 10.6, 15, 'raygrey')                        # rear cap
    grip = ('x', -22.5, (8, 8, 12.4))
    p.box(6.5, .8, 11, 9.5, 8.2, 13.8, 'raygrip', grip)
    for y in (1.8, 3.6, 5.4):
        p.box(6.3, y, 10.8, 9.7, y + .8, 14, 'fibre', grip)
    p.box(6.2, 0, 10.8, 9.8, .8, 14, 'raygrey', grip)
    p.box(7.2, 5.6, 9.4, 8.8, 8, 10.4, 'bone')                           # wide trigger
    p.box(7.3, 4.6, 8.4, 8.7, 5.4, 11.4, 'dustmetal')                    # guard
    p.box(7.3, 5.4, 8.4, 8.7, 8, 9, 'dustmetal')
    shown(p, (20, 115, -20), ground=.35, fixed=(90, .7), third=((0, 0, 0), (0, 1.5, -1), .5),
          first=((0, 5, 0), (1.5, 2.5, 0), .45))
    return p


def cutteray():
    """A short stocky lasgun used as a tool: ribbed body, fork around the lens, smoked guard, belt cell."""
    p = Prop('cutteray')
    p.box(6, 8, 2, 10, 12, 13, 'raygrey')
    for z in (4.4, 6.4, 8.4):
        p.box(5.5, 7.5, z, 10.5, 12.5, z + 1, 'rayblack')
    p.box(6.4, 8.4, 13, 9.6, 11.6, 14.4, 'rayblack')
    p.box(6.6, 8.6, 1, 9.4, 11.4, 2, 'rayblack')
    p.box(7, 9, .4, 9, 11, 1, 'raylens')
    for x in (4.8, 9.9):                                                  # fork head
        p.box(x, 9, -2.4, x + 1.3, 11, 3, 'rayblack')
        p.box(x + .15, 9.4, -3.2, x + 1.15, 10.6, -2.4, 'bone')
    hinge = ('x', 22.5, (8, 12, 2.6))
    p.box(5, 12, 2, 11, 12.6, 3.2, 'rayblack')                            # flip-down screen
    p.box(5, 12.6, 2.1, 5.8, 16, 2.9, 'raygrey', hinge)
    p.box(10.2, 12.6, 2.1, 11, 16, 2.9, 'raygrey', hinge)
    p.box(5.8, 13, 2.3, 10.2, 15.6, 2.7, 'smoke', hinge)
    p.box(5.8, 15.6, 2.1, 10.2, 16, 2.9, 'raygrey', hinge)
    for z in (9.8, 11, 12.2):                                             # cooling fins
        p.box(6.4, 12, z, 9.6, 13.6, z + .5, 'bone')
    p.box(10, 9, 10.2, 10.6, 11, 12.2, 'fbtrim')                          # power dial
    p.box(10.6, 9.6, 10.9, 10.9, 10.4, 11.5, 'dyepowder')
    grip = ('x', -22.5, (8, 8, 11))
    p.box(6.6, 1.6, 9.6, 9.4, 8.2, 12.4, 'raygrip', grip)
    p.box(6.4, .8, 9.4, 9.6, 1.6, 12.6, 'rayblack', grip)
    p.box(7.3, 6, 8.2, 8.7, 8, 9, 'bone')                                 # trigger
    p.box(7.5, .4, 12.2, 8.5, 1.4, 16, 'rayblack')                        # cable to the cell
    for z in (13, 14.2, 15.4):
        p.box(7.2, .1, z, 8.8, 1.7, z + .5, 'raygrey')
    p.box(6, -2.6, 16, 10, 3.4, 19, 'rayblack')                           # belt cell
    p.box(6.4, 3.4, 16.4, 9.6, 4, 18.6, 'raygrey')
    p.box(6.6, -.8, 19, 9.4, 1.6, 19.4, 'raylens')
    p.box(5.6, -1.6, 16.6, 6, 2.4, 18.4, 'raygrip')
    shown(p, (20, 115, -20), ground=.3, fixed=(90, .6), third=((0, 0, 0), (0, 1.5, -1), .45),
          first=((0, 5, 0), (1.5, 2.5, 0), .4))
    return p


def sapho():
    """A small low-bellied flask with a twisted neck, its dark ruby level in sight, and its cup."""
    p = Prop('sapho')
    rounded(p, 7, 8, 2.8, 0, .8, 'sglass')
    rounded(p, 7, 8, 4, .8, 2.4, 'ruby')
    rounded(p, 7, 8, 4.4, 2.4, 4.4, 'ruby')
    rounded(p, 7, 8, 4, 4.4, 5.8, 'sglass')
    rounded(p, 7, 8, 2.6, 5.8, 7, 'sglass')
    for i, a in enumerate((0, 22.5, 45, -22.5, 0)):                        # twisted neck
        p.box(6.2, 7 + i * .9, 7.2, 7.8, 7.9 + i * .9, 8.8, 'sglass', ('y', a, (7, 8, 8)))
        p.box(5.9, 7.15 + i * .9, 7.7, 8.1, 7.6 + i * .9, 8.3, 'fbtrim', ('y', a, (7, 8, 8)))   # the thread of the twist
    p.box(5.7, 11.5, 6.7, 8.3, 12.2, 9.3, 'fibre')                         # tie
    p.box(8.2, 9.6, 7.6, 8.6, 12, 8.4, 'fibre') 
    p.box(5.8, 12.2, 6.8, 8.2, 13.4, 9.2, 'rootwood')                      # knotted root stopper
    p.box(6.4, 13.4, 7.4, 8.8, 14.6, 8.6, 'rootwood', ('z', 22.5, (7, 13.4, 8)))
    p.box(5.4, 13.6, 7.5, 6.8, 14.4, 8.5, 'rootwood')
    p.box(6.5, 2, 12.4, 7.5, 3.6, 12.8, 'fbcover')                         # a light on the belly
    p.box(9.8, .1, 7.7, 12.4, .5, 8.3, 'fibre')                            # cord to the cup
    p.box(12.2, 0, 6.4, 15.4, .8, 9.6, 'rootwood')
    for x0, z0, x1, z1 in ((12.2, 6.4, 15.4, 7.1), (12.2, 8.9, 15.4, 9.6), (12.2, 7.1, 12.9, 8.9), (14.7, 7.1, 15.4, 8.9)):
        p.box(x0, .8, z0, x1, 3.8, z1, 'rootwood')
    p.box(12.9, .8, 7.1, 14.7, 3, 8.9, 'ruby')
    shown(p, (20, -25, 0), ground=.3, fixed=(0, .6), third=((0, 0, 0), (0, 3, 1), .4),
          first=((0, -20, 0), (1, 2.5, 0), .42))
    return p


def filmbook():
    """An open study case: reading window in the lid, the wire reel under its amber cover, two knobs."""
    p = Prop('filmbook')
    p.box(1, 0, 4, 15, 2.6, 13, 'fbcase')
    for x in (1.6, 12.4):
        p.box(x, .6, 13, x + 2, 2, 13.4, 'fbtrim')                        # latches
    p.box(2, 1.6, 3.2, 14, 3, 4, 'fbtrim')                                # hinge
    lid = ('x', -22.5, (8, 2.8, 4))
    p.box(1, 2.8, 3.2, 15, 12.8, 4.4, 'fbcase', lid)
    for x0, y0, x1, y1 in ((3.6, 4.4, 8.4, 11.6), (2.4, 5.6, 9.6, 10.4)):   # round reading window
        p.box(x0, y0, 4.4, x1, y1, 4.7, 'fbtrim', lid)
    for x0, y0, x1, y1 in ((4, 5, 8, 11), (3, 6, 9, 10)):
        p.box(x0, y0, 4.7, x1, y1, 4.95, 'fbscreen', lid)
    for y, x1 in ((9.4, 7.8), (8.2, 7), (7, 8), (5.9, 6.2)):
        p.box(4.2, y, 4.95, x1, y + .45, 5.1, 'fbcover', lid)              # lines of the lesson
    for y in (5, 7, 9):
        p.box(11, y, 4.4, 13.6, y + .9, 4.8, 'fbtrim', lid)               # shelf marks
    p.box(12, 10.6, 4.4, 13.2, 11.8, 4.8, 'fbring', lid)
    p.box(9, 2.6, 5, 14, 3.2, 10, 'fbring')                               # the colour of the subject
    p.box(9.4, 3.2, 5.4, 13.6, 3.8, 9.6, 'fbtrim')                        # reel of wire
    p.box(10, 3.8, 6, 13, 4.6, 9, 'fbwire')
    p.box(11, 4.6, 7, 12, 5.6, 8, 'fbcase')
    for x0, z0, x1, z1 in ((9.3, 5.3, 13.7, 5.7), (9.3, 9.3, 13.7, 9.7), (9.3, 5.7, 9.7, 9.3), (13.3, 5.7, 13.7, 9.3)):
        p.box(x0, 3.8, z0, x1, 5.4, z1, 'fbcover')                        # amber guard round the reel
    for x in (3, 6.4):                                                    # two pulleys and the wire
        p.box(x, 2.6, 6.6, x + 1.4, 4, 8, 'fbtrim')
    p.box(4.4, 3.4, 7.1, 6.4, 3.6, 7.4, 'fbwire')
    p.box(7.8, 3.4, 7.1, 10, 3.6, 7.4, 'fbwire')
    for x in (3, 6):
        p.box(x, 2.6, 10.4, x + 1.8, 3.6, 12.2, 'vialbase')               # knobs
        p.box(x + .7, 3.6, 10.8, x + 1.1, 3.9, 11.8, 'bone')
    p.box(9.4, 2.6, 11, 13.6, 2.9, 12, 'fbtrim')
    shown(p, (30, -30, 0), ground=.35, fixed=(0, .7), third=((45, 0, 0), (0, 3, 0), .42),
          first=((10, -10, 0), (0, 3, 0), .45))
    return p


def _dew(name, egg):
    p = Prop(name, 'block')
    p.box(3, 0, 3, 13, 1.4, 13, 'packsand')                               # the cup of packed sand
    for x0, z0, x1, z1 in ((3, 3, 13, 4.6), (3, 11.4, 13, 13), (3, 4.6, 4.6, 11.4), (11.4, 4.6, 13, 11.4)):
        p.box(x0, 1.4, z0, x1, 3, z1, 'packsand')
    for x0, z0, x1, z1 in ((4.6, 7.5, 6.4, 8.5), (9.6, 7.5, 11.4, 8.5), (7.5, 4.6, 8.5, 6.4), (7.5, 9.6, 8.5, 11.4)):
        p.box(x0, 1.4, z0, x1, 1.7, z1, 'packwet')                        # channels to the middle
    rounded(p, 8, 8, 1.6, 1.4, 2.4, egg)
    rounded(p, 8, 8, 2.3, 2.4, 3.4, egg)
    rounded(p, 8, 8, 2.6, 3.4, 5, egg)
    rounded(p, 8, 8, 2.2, 5, 6.2, egg)
    rounded(p, 8, 8, 1.7, 6.2, 7.2, egg)
    rounded(p, 8, 8, 1, 7.2, 8, egg)
    p.box(3.6, 3, 3.6, 4, 5.2, 4, 'sprout')
    p.box(4, 4.4, 3.6, 5, 4.9, 4, 'sprout')
    p.box(2.8, 3.8, 3.6, 3.6, 4.3, 4, 'sprout')
    shown(p, (30, 45, 0), ground=.4, fixed=(0, .9), third=((75, 45, 0), (0, 2.5, 0), .4),
          first=((0, 45, 0), (0, 3, 0), .45))
    return p


def dew_collector():
    """By day a white egg that throws the sun back."""
    return _dew('dew_collector', 'chromo')


def dew_collector_night():
    """By night clear and cold, beaded with water."""
    p = _dew('dew_collector_night', 'dewclear')
    for x, y, z in ((5.4, 4.4, 8.4), (10.6, 3.6, 7), (7, 5.6, 10.2), (8.8, 4, 5.1), (9.7, 5.4, 9), (7.6, 8, 7.8),
                    (6, 3, 9.6)):
        p.box(x - .35, y, z - .35, x + .35, y + .7, z + .35, 'dewdrop')
    return p


PROPS = (poison_vial, wkd_baliset, baradye_pistol, cutteray, sapho, filmbook, dew_collector, dew_collector_night)
REFS = {'poison_vial': 'objets/chaumurky', 'wkd_baliset': 'objets/baliset', 'baradye_pistol': 'armes/baradye_pistol',
        'cutteray': 'outils/cutteray', 'sapho': 'objets/sapho', 'filmbook': 'objets/filmbook',
        'dew_collector': 'objets/dew_collector'}


def beside(out, props, refs):
    """Put the private reference board of each prop on the left of its row (preview only, never an asset)."""
    s = Image.open(out)
    W, H = 440, s.height // len(props)
    full = Image.new('RGB', (W + s.width, s.height), (30, 30, 30))
    full.paste(s, (W, 0))
    for i, p in enumerate(props):
        f = Path(refs) / REFS.get(p.name, '-') / 'planche.jpg'
        if f.exists():
            im = Image.open(f).convert('RGB')
            im.thumbnail((W - 10, H - 10))
            full.paste(im, (5, i * H + 5))
    full.save(out)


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
            im = texture(m)
            if m in ALPHA:
                im.putalpha(ALPHA[m])
            im.save(tex / f'{m}.png', optimize=True)
        for p in props:
            f = ASSETS / f'models/{p.kind}/{p.name}.json'
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text(json.dumps(p.json(), separators=(',', ':')) + '\n', encoding='utf-8', newline='\n')
    if a.preview:
        sheet(props, a.preview)
        if a.refs:
            beside(a.preview, props, a.refs)
    if a.check and bad:
        sys.exit(1)


if __name__ == '__main__':
    main()
