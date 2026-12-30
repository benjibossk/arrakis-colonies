#!/usr/bin/env python3
"""Story props as models in relief: death-still, family atomics, poison snooper, Water of Life flask,
paracompass and the three stages of a pre-spice mass.

Original designs after the fact sheets of the pack; nothing is copied from a mod, a film or a picture.
Each material is one 16 px tile, shared by all the models (textures/block/props); the shapes are boxes.
This script owns these model files: objets_dune.py and wikidesert_art.py no longer write them.

Usage:  python tools/gen_props_relief.py [--preview FILE] [--check] [--dry]
"""
import argparse
import json
import math
import random
import sys
import zlib
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ASSETS = Path(__file__).resolve().parents[1] / 'server/kubejs/assets/dune'
TILE = 16

# material: shadow, base, light, grain
MAT = {
    'iron':    ((34, 29, 27), (56, 49, 45), (86, 77, 70), 'cast'),        # blackened iron
    'ironl':   ((86, 80, 74), (112, 106, 99), (150, 143, 134), 'cast'),    # riveted plates
    'brass':   ((112, 86, 48), (166, 136, 82), (218, 192, 124), 'metal'),
    'gold':    ((140, 110, 50), (204, 180, 90), (244, 224, 146), 'metal'),
    'copper':  ((86, 52, 30), (134, 88, 52), (186, 134, 84), 'metal'),
    'patina':  ((52, 60, 46), (92, 102, 76), (138, 146, 106), 'cast'),     # old copper
    'dmetal':  ((24, 25, 22), (48, 48, 42), (82, 83, 72), 'metal'),
    'leather': ((44, 30, 20), (74, 54, 36), (108, 82, 54), 'leather'),
    'wax':     ((90, 28, 20), (138, 46, 32), (184, 78, 52), 'cast'),
    'steel':   ((92, 86, 80), (146, 140, 128), (204, 198, 184), 'metal'),
    'amber':   ((150, 82, 8), (228, 146, 26), (255, 214, 104), 'glass'),
    'clay':    ((50, 34, 26), (84, 56, 40), (120, 84, 58), 'cast'),        # dark terracotta
    'clayl':   ((140, 108, 76), (184, 150, 108), (220, 190, 146), 'cast'),
    'water':   ((10, 34, 110), (26, 76, 190), (100, 170, 255), 'glass'),
    'essence': ((8, 60, 176), (20, 118, 240), (130, 214, 255), 'glass'),   # the Water of Life
    'bubble':  ((110, 140, 156), (186, 212, 224), (252, 254, 255), 'clear'),
    'silver':  ((104, 108, 116), (170, 176, 184), (236, 240, 244), 'metal'),
    'dial':    ((168, 150, 112), (206, 188, 146), (232, 218, 180), 'sand'),
    'ink':     ((8, 9, 18), (26, 28, 44), (56, 60, 84), 'cast'),
    'red':     ((104, 24, 18), (172, 46, 32), (222, 92, 62), 'metal'),
    'crust':   ((140, 108, 72), (186, 153, 108), (216, 190, 146), 'sand'),
    'crustl':  ((176, 150, 110), (210, 188, 146), (232, 214, 176), 'sand'),
    'scorch':  ((92, 48, 24), (140, 80, 38), (182, 114, 56), 'sand'),
    'crustd':  ((122, 86, 52), (164, 122, 80), (196, 156, 108), 'sand'),
    'paste':   ((96, 38, 8), (172, 82, 18), (240, 146, 40), 'paste'),
}


def tile(name):
    """One 16 px tile of a material."""
    dark, base, light, grain = MAT[name]
    r = random.Random(zlib.crc32(name.encode()))
    im = Image.new('RGBA', (TILE, TILE))
    px = im.load()
    rows = [r.uniform(-1, 1) for _ in range(TILE)]
    for y in range(TILE):
        for x in range(TILE):
            if grain == 'metal':
                t = .22 * rows[y] + r.uniform(-.08, .08)
            elif grain == 'cast':
                t = .2 * math.sin(x * 1.3 + rows[y] * 2) * math.cos(y * .9) + r.uniform(-.12, .12)
            elif grain == 'leather':
                t = (.14 if (x + y) % 3 == 0 else -.04) + r.uniform(-.14, .14)
            elif grain == 'sand':
                t = r.uniform(-.3, .3) + (.3 if r.random() < .06 else 0)
            elif grain == 'glass':
                t = .7 if (x + y) % 8 in (0, 1) else .1 * rows[x]
            else:  # paste: slow swirls with bright blisters
                t = .55 * math.sin(x * .8 + 2 * math.sin(y * .7)) + r.uniform(-.1, .1)
            alpha = 255
            if grain == 'clear':  # see-through glass: a faint body and two bright reflections
                streak = (x + y) % 16 in (3, 4)
                t = .9 if streak else r.uniform(-.1, .1)
                alpha = 190 if streak else 74
            a, b = (base, light) if t >= 0 else (base, dark)
            k = min(1, abs(t))
            px[x, y] = tuple(int(round(p + (q - p) * k)) for p, q in zip(a, b)) + (alpha,)
    return im


FACES = ('north', 'south', 'east', 'west', 'up', 'down')


class Prop:
    def __init__(self, name, kind='item'):
        self.name, self.kind = name, kind
        self.els = []          # (lo, hi, material, rotation)
        self.display = {}

    def box(self, x0, y0, z0, x1, y1, z1, mat, rot=None):
        """rot: (axis, angle, origin)."""
        a, b = (x0, y0, z0), (x1, y1, z1)
        lo = [round(min(p, q), 3) for p, q in zip(a, b)]
        hi = [round(max(p, q), 3) for p, q in zip(a, b)]
        assert all(-16 <= v <= 32 for v in lo + hi), (self.name, lo, hi)
        self.els.append((lo, hi, mat, rot))

    def elements(self):
        out = []
        for lo, hi, mat, rot in self.els:
            el = {'from': lo, 'to': hi}
            if rot:
                el['rotation'] = {'angle': rot[1], 'axis': rot[0], 'origin': list(rot[2])}
            el['faces'] = {}
            for f in FACES:
                ax = {'north': (0, 1), 'south': (0, 1), 'east': (2, 1), 'west': (2, 1), 'up': (0, 2), 'down': (0, 2)}[f]
                uv = []
                for i in ax:
                    size = min(TILE, max(1, hi[i] - lo[i]))
                    start = min(TILE - size, lo[i] % TILE)
                    uv.append((round(start, 3), round(start + size, 3)))
                el['faces'][f] = {'uv': [uv[0][0], uv[1][0], uv[0][1], uv[1][1]], 'texture': '#' + mat}
            out.append(el)
        return out

    def json(self):
        mats = list(dict.fromkeys(e[2] for e in self.els))
        tex = {m: f'dune:block/props/{m}' for m in mats}
        tex['particle'] = tex[mats[0]]
        out = {'textures': tex, 'elements': self.elements(), 'display': self.display}
        if self.kind == 'block':
            out = {'parent': 'minecraft:block/block', 'ambientocclusion': False, **out}
        return out


def disc_flat(p, cx, cz, r, y0, y1, mat, steps=(.38, .72, .92, 1)):
    """A round slab lying flat, cut in strips that do not overlap."""
    z = 0
    for k in steps:
        z1 = r * k
        half = r * math.sqrt(max(0, 1 - ((z + z1) / 2 / r) ** 2))
        half = max(half, r * .38)
        for s in (-1, 1):
            if z == 0:
                continue
            p.box(cx - half, y0, cz + s * z, cx + half, y1, cz + s * z1, mat)
        if z == 0:
            p.box(cx - half, y0, cz - z1, cx + half, y1, cz + z1, mat)
        z = z1


def shown(p, gui, ground=.5, fixed=(0, 1.0), third=((0, 0, 0), (0, 3, 1), .55), first=((0, 20, 0), (1, 2.5, 0), .5),
          head=((0, 0, 0), (0, 13, 0), .6)):
    d = {'gui': {'rotation': list(gui), 'translation': [0, 0, 0], 'scale': [.8] * 3},
         'ground': {'translation': [0, 3, 0], 'scale': [ground] * 3},
         'fixed': {'rotation': [0, fixed[0], 0], 'scale': [fixed[1]] * 3},
         'head': {'rotation': list(head[0]), 'translation': list(head[1]), 'scale': [head[2]] * 3}}
    for side in ('right', 'left'):       # the game mirrors the left hand itself
        for view, (r, t, s) in (('thirdperson', third), ('firstperson', first)):
            d[f'{view}_{side}hand'] = {'rotation': list(r), 'translation': list(t), 'scale': [s] * 3}
    p.display = d


# ------------------------------------------------------------------ the props

def death_still():
    """A low sealed vat a body long, rounded lid, one short coil down to a sealed water skin."""
    p = Prop('death_still', 'block')
    for x in (-6, 16):
        for z in (3.5, 10.5):
            p.box(x, 0, z, x + 2, 2, z + 2, 'dmetal')
    p.box(-7, 2, 3, 19, 8, 13, 'dmetal')                       # the vat
    p.box(-7.4, 7.4, 2.6, 19.4, 8.4, 13.4, 'copper')           # seam of the lid
    p.box(-6.5, 8.4, 3.4, 18.5, 10, 12.6, 'patina')            # rounded back in three steps
    p.box(-5.5, 10, 4.6, 17.5, 11.4, 11.4, 'patina')
    p.box(-4.5, 11.4, 6.2, 16.5, 12.4, 9.8, 'patina')
    for x in (-3, 12):                                         # two riveted leather straps
        p.box(x, 3, 2.3, x + 2, 7.4, 3, 'leather')
        p.box(x, 3, 13, x + 2, 7.4, 13.7, 'leather')
        p.box(x, 8.4, 2.9, x + 2, 10.5, 4.6, 'leather')
        p.box(x, 8.4, 11.4, x + 2, 10.5, 13.1, 'leather')
        p.box(x, 10.5, 4.1, x + 2, 11.9, 6.2, 'leather')
        p.box(x, 10.5, 9.8, x + 2, 11.9, 11.9, 'leather')
        p.box(x, 11.9, 5.7, x + 2, 12.9, 10.3, 'leather')
        for z in (2, 13.5):
            p.box(x + .6, 5, z, x + 1.4, 5.8, z + .5, 'brass')
    p.box(3, 3.4, 13, 8, 7, 13.6, 'brass')                     # round gauge, front
    p.box(3.8, 3.9, 13.6, 7.2, 6.5, 13.9, 'dial')
    p.box(5.3, 4.95, 13.9, 7.3, 5.45, 14.1, 'red', ('z', 45, (5.5, 5.2, 14)))
    p.box(5.1, 4.8, 13.9, 5.9, 5.6, 14.2, 'ink')
    for x in (.4, 9.6):                                        # two valve handles
        p.box(x + .8, 5, 13, x + 1.4, 5.6, 14, 'dmetal')
        p.box(x, 4.4, 14, x + 2.2, 6.2, 14.7, 'copper')
    p.box(19, 6, 7.2, 24, 7, 8.8, 'copper')                    # the coil, on one end only
    p.box(19.8, 3.6, 5.6, 21, 9, 10.4, 'copper')
    p.box(22, 3.6, 5.6, 23.2, 9, 10.4, 'copper')
    p.box(22.8, 4.4, 7.2, 23.9, 6, 8.8, 'copper')
    p.box(19.6, 0, 4.8, 24, 3.4, 11.2, 'leather')              # the sealed skin on the floor
    p.box(20.3, 3.4, 5.9, 23.3, 4.4, 10.1, 'leather')
    p.box(21, 4.4, 7, 22.6, 5.6, 9, 'brass')
    shown(p, (30, 35, 0), ground=.25, fixed=(0, .5), third=((75, 45, 0), (0, 2.5, 0), .25),
          first=((0, 45, 0), (0, 2, 0), .28))
    return p


def family_atomics():
    """A long sealed coffer: chequered plates, pitched lid, three round locks, a blank crest."""
    p = Prop('family_atomics')
    p.box(-4, 0, 2, 20, 1.6, 14, 'brass')                      # plinth, one pixel proud
    p.box(-3, 1.6, 3, 19, 8.4, 13, 'iron')
    for col in range(6):                                       # chequer of raised plates
        x = -1.5 + col * 3.2
        y = 2.2 if col % 2 == 0 else 5.2
        p.box(x, y, 13, x + 3, y + 2.8, 13.5, 'ironl')
        p.box(x, y, 2.5, x + 3, y + 2.8, 3, 'ironl')
    for x0, x1 in ((-3.5, -1.8), (17.8, 19.5)):                # angle irons
        for z0, z1 in ((2.4, 4), (12, 13.6)):
            p.box(x0, 1.6, z0, x1, 8.4, z1, 'brass')
    for x0, x1 in ((-3.8, -3), (19, 19.8)):                    # carrying rings
        p.box(x0, 6, 6, x1, 7, 10, 'dmetal')
        p.box(x0 - .1, 3.4, 6.4, x1 + .1, 6, 7.4, 'ironl')
        p.box(x0 - .1, 3.4, 8.6, x1 + .1, 6, 9.6, 'ironl')
        p.box(x0, 2.8, 6, x1, 3.8, 10, 'ironl')
    p.box(-3.6, 8.4, 2.4, 19.6, 9.4, 13.6, 'brass')            # lid: rim, then a pitched roof
    p.box(-3, 9.4, 3.2, 19, 10.8, 12.8, 'iron')
    p.box(-2.4, 10.8, 4.6, 18.4, 12, 11.4, 'iron')
    p.box(-1.8, 12, 6, 17.8, 13, 10, 'iron')
    p.box(-2.2, 13, 7.2, 18.2, 13.8, 8.8, 'brass')             # ridge
    for x in (1.4, 13):                                        # bands over the roof
        p.box(x, 9.4, 12.8, x + 1.6, 11.2, 13.3, 'brass')
        p.box(x, 10.8, 11.4, x + 1.6, 12.4, 12, 'brass')
        p.box(x, 12, 10, x + 1.6, 13.3, 10.6, 'brass')
    for x in (-.4, 6.4, 13.2):                                 # three locks for three keepers
        p.box(x, 7, 13.5, x + 3.2, 10, 14.2, 'gold')
        p.box(x + .6, 6.4, 13.6, x + 2.6, 10.6, 14.1, 'gold')
        p.box(x + 1.2, 7.8, 14.2, x + 2, 9.4, 14.4, 'ink')
    p.box(6, 3.6, 13.5, 10, 6.2, 14.1, 'brass')                # the crest plate, bare of any sign
    p.box(6.8, 2.6, 13.5, 9.2, 3.6, 14.1, 'brass')
    p.box(7.2, 3.8, 14.1, 8.8, 5.4, 14.4, 'wax')
    shown(p, (28, -35, 0), ground=.4, fixed=(180, .65), third=((0, 90, 0), (0, 1, 0), .45),
          first=((0, 35, 0), (1, 2, 0), .4))
    return p


def snooper():
    """Pierced barrel, amber glass ring, and a stiff hooked probe ending in the sensor."""
    p = Prop('snooper')
    p.box(4.4, 0, 4.4, 11.6, .8, 11.6, 'brass')                # foot
    p.box(4.8, .8, 4.8, 11.2, 4, 11.2, 'dmetal')
    p.box(4.4, 4, 4.4, 11.6, 4.8, 11.6, 'brass')
    p.box(5.2, 4.8, 5.2, 10.8, 7.6, 10.8, 'amber')             # the glass that tells
    for x in (4.6, 10.6):
        for z in (4.6, 10.6):
            p.box(x, 4.8, z, x + .8, 7.6, z + .8, 'steel')
    p.box(4.4, 7.6, 4.4, 11.6, 8.4, 11.6, 'brass')
    p.box(5.4, 8.4, 5.4, 10.6, 12.2, 10.6, 'ink')              # inside of the cage
    for x in (4.7, 7.4, 10.1):                                 # slats, front and back
        p.box(x, 8.4, 10.6, x + 1.2, 12.2, 11.3, 'steel')
        p.box(x, 8.4, 4.7, x + 1.2, 12.2, 5.4, 'steel')
    for x0, x1 in ((4.7, 5.4), (10.6, 11.3)):
        p.box(x0, 8.4, 7.4, x1, 12.2, 8.6, 'steel')
    p.box(4.4, 12.2, 4.4, 11.6, 13.2, 11.6, 'brass')
    p.box(6, 13.2, 6, 10, 14, 10, 'dmetal')
    p.box(7.4, 14, 7.4, 8.6, 16.4, 8.6, 'leather')             # the hose: up, over in an arc, and down
    p.box(8.2, 16, 7.4, 11, 17.2, 8.6, 'leather')
    p.box(10.4, 16.8, 7.4, 15.2, 18, 8.6, 'leather')
    p.box(14.6, 14.6, 7.4, 16.4, 17.2, 8.6, 'leather')
    p.box(15.55, 8.4, 7.55, 16.75, 14.8, 8.45, 'copper')
    p.box(14.4, 6.6, 6.2, 18, 8.6, 9.8, 'brass')               # sensor head, held over the dish
    p.box(15, 5.8, 6.8, 17.4, 6.6, 9.2, 'ink')
    p.box(15.2, 8.6, 6.9, 17.2, 9.4, 9.1, 'gold')
    p.box(6.8, 1.6, 11.2, 9.2, 3.2, 12, 'brass')               # side button
    shown(p, (22, -30, 0), ground=.45, third=((0, 0, 0), (0, 2.5, .5), .5),
          first=((0, -25, 12), (1, 3, 0), .45))
    return p


def water_of_life():
    """A round glass flask with a long cut neck, a silver mouthpiece and an openwork silver collar; the electric
    blue liquid stands at half height (2024 film)."""
    p = Prop('water_of_life')
    p.box(6.4, 0, 6.4, 9.6, .7, 9.6, 'silver')                             # small silver foot
    def layer(y0, y1, h, mat):                                              # a round slice, without overlaps
        disc_flat(p, 8, 8, h, y0, y1, mat, steps=(.5, .83, 1))              # corners filled: a ball, not a cross
    for y0, y1, h in ((.7, 1.7, 3.3), (1.7, 3, 4.6), (3, 5.6, 5.4)):
        layer(y0, y1, h, 'essence')                                         # liquid: the lower half
    for y0, y1, h in ((5.6, 7.8, 5.4), (7.8, 9.2, 4.6), (9.2, 10.2, 3.3)):
        layer(y0, y1, h, 'bubble')                                          # clear glass above it
    p.box(6.8, 10.2, 6.8, 9.2, 15.6, 9.2, 'bubble')                         # long neck
    for x in (6.95, 8.75):                                                  # its cut edges catch the light
        for z in (6.95, 8.75):
            p.box(x, 10.2, z, x + .3, 15.6, z + .3, 'silver' if z > 8 else 'bubble')
    p.box(6.5, 10.2, 6.5, 9.5, 10.8, 9.5, 'silver')                         # collar: two rims and open tracery
    for x, z in ((4.9, 7.6), (10.3, 7.6), (7.6, 4.9), (7.6, 10.3), (5.7, 5.7), (9.5, 5.7), (5.7, 9.5), (9.5, 9.5)):
        p.box(x, 9.4, z, x + .8, 10.7, z + .8, 'silver')
    for s in (-1, 1):                                                       # the curls on the shoulder
        p.box(8 + s * 1.5, 10.5, 7.7, 8 + s * 3.6, 10.95, 8.3, 'silver')
        p.box(8 + s * 3.1, 10.95, 7.7, 8 + s * 3.6, 12.4, 8.3, 'silver')
        p.box(8 + s * 2.2, 11.9, 7.7, 8 + s * 3.1, 12.4, 8.3, 'silver')
    p.box(6.4, 15.6, 6.4, 9.6, 16.4, 9.6, 'silver')                         # metal mouthpiece
    p.box(6.8, 16.4, 6.8, 9.2, 17.6, 9.2, 'silver')
    p.box(7.4, 17.6, 7.4, 8.6, 18.4, 8.6, 'silver')
    shown(p, (18, -22, 0), ground=.45, third=((0, 0, 0), (0, 2.5, .5), .5),
          first=((0, -15, 0), (-1, 3, 0), .45))
    return p


def paracompass():
    """Thick round case lying flat, raised notched crown, two-part needle, ring at the top, lifted flap."""
    p = Prop('wkd_paracompass')
    disc_flat(p, 8, 8.5, 6.4, 0, 2, 'brass')
    disc_flat(p, 8, 8.5, 5, 2, 2.4, 'dial')
    for x0, z0, x1, z1 in ((5.2, 2.1, 10.8, 3.5), (5.2, 13.5, 10.8, 14.9), (1.6, 5.7, 3, 11.3), (13, 5.7, 14.4, 11.3)):
        p.box(x0, 2, z0, x1, 3.2, z1, 'gold')                  # the turning crown
    for x in (3, 10.8):
        for z in (3.5, 11.3):
            p.box(x, 2, z, x + 2.2, 3, z + 2.2, 'gold')
    for x0, z0, x1, z1 in ((7.6, 2.3, 8.4, 3.3), (7.6, 13.7, 8.4, 14.7), (1.8, 8.1, 2.8, 8.9), (13.2, 8.1, 14.2, 8.9)):
        p.box(x0, 3.2, z0, x1, 3.4, z1, 'ink' if z0 > 3 else 'amber')   # notches, the lit one marks north
    for x, z in ((5.4, 5.9), (10.6, 11.1), (5.4, 11.1), (10.6, 5.9)):
        p.box(x - .4, 2.4, z - .4, x + .4, 2.7, z + .4, 'ink')
    turn = ('y', -22.5, (8, 2.9, 8.5))
    p.box(7.4, 2.7, 4.4, 8.6, 3.1, 8.5, 'red', turn)           # needle
    p.box(7.4, 2.7, 8.5, 8.6, 3.1, 12.6, 'ink', turn)
    p.box(7, 2.4, 7.5, 9, 3.6, 9.5, 'steel')                   # rivet
    p.box(6.8, .4, .6, 9.2, 1.6, 2.2, 'brass')                 # stem and ring
    p.box(5.8, .5, -1.6, 10.2, 1.5, -.6, 'gold')
    p.box(5.8, .5, -.6, 6.8, 1.5, .6, 'gold')
    p.box(9.2, .5, -.6, 10.2, 1.5, .6, 'gold')
    p.box(6.4, .8, 14.9, 9.6, 2.2, 15.7, 'steel')              # hinge, then the flap held up
    lift = ('x', -45, (8, 2, 15.4))
    p.box(4.6, 1.6, 15.4, 11.4, 2.4, 19.4, 'brass', lift)
    p.box(6, 1.6, 19.4, 10, 2.4, 20.8, 'brass', lift)
    p.box(5.8, 1.2, 16.2, 10.2, 1.6, 18.8, 'ink', lift)
    shown(p, (62, 0, 0), ground=.45, fixed=(0, .9), third=((0, 180, 0), (0, 2.5, 1.5), .45),
          first=((35, 0, 0), (0, 3, 0), .45), head=((0, 0, 0), (0, 14, 0), .6))
    p.display['fixed'] = {'rotation': [-90, 180, 0], 'translation': [0, 0, -5.6], 'scale': [.8] * 3}   # in front of the back of the frame
    return p


def quadrants(p, layers, mats):
    """A split blister: four round pieces per layer (radius, half width of the crack, y0, y1)."""
    for (r, g, y0, y1), mat in zip(layers, mats):
        for sx in (-1, 1):
            for sz in (-1, 1):
                p.box(8 + sx * g, y0, 8 + sz * g, 8 + sx * r, y1, 8 + sz * r * .52, mat)
                p.box(8 + sx * g, y0, 8 + sz * r * .52, 8 + sx * r * .82, y1, 8 + sz * r * .84, mat)


def seam(p, g, r, y0, y1):
    """The paste standing in the cross of cracks."""
    p.box(8 - g, y0, 8 - r, 8 + g, y1, 8 + r, 'paste')
    p.box(8 - r, y0, 8 - g, 8 - g, y1 - .1, 8 + g, 'paste')
    p.box(8 + g, y0, 8 - g, 8 + r, y1 - .1, 8 + g, 'paste')


def spoke(p, angle, r0, r1, y0, y1, w):
    """A radiating crack on a diagonal: a thin strip turned 45 degrees about the middle."""
    p.box(8 - w, y0, 8 + r0, 8 + w, y1, 8 + r1, 'paste', ('y', angle, (8, y0, 8)))


def bubbles(p, spots):
    for x, y, z, s in spots:
        p.box(8 + x - s, y, 8 + z - s, 8 + x + s, y + s * 1.3, 8 + z + s, 'paste')


def pre_spice_1():
    p = Prop('pre_spice_1', 'block')
    disc_flat(p, 8, 8, 7.6, 0, .8, 'scorch')
    quadrants(p, ((5.8, .7, .8, 2.2), (3.9, 1, 2.2, 3.2)), ('crustd', 'crust'))
    seam(p, .9, 6.2, .6, 1.7)
    for a in (45, -45):
        spoke(p, a, -7.4, -4.8, .8, 1.15, .5)
        spoke(p, a, 4.8, 7.4, .8, 1.15, .5)
    bubbles(p, ((0, 1.7, 0, .8), (6.4, .8, .2, .5), (-.4, .8, -6.6, .5)))
    shown(p, (35, 45, 0), ground=.3, fixed=(0, .8))
    return p


def pre_spice_2():
    p = Prop('pre_spice_2', 'block')
    disc_flat(p, 8, 8, 21.5, 0, 1.6, 'scorch')
    quadrants(p, ((17, 1.3, 1.6, 4.4), (14, 1.8, 4.4, 6.8), (10, 2.3, 6.8, 8.6)), ('crustd', 'crustd', 'crust'))
    seam(p, 2, 18, 1.2, 4)
    for a in (45, -45):
        spoke(p, a, -22.5, -15, 1.6, 2.2, 1)
        spoke(p, a, 15, 22.5, 1.6, 2.2, 1)
    bubbles(p, ((0, 4, 0, 2.2), (.3, 4, 7, 1.3), (-8, 4, -.2, 1.1), (19.5, 1.6, 1, 1.1), (-1, 1.6, -19.5, 1.3)))
    shown(p, (35, 45, 0), ground=.15, fixed=(0, .35), third=((75, 45, 0), (0, 2.5, 0), .2),
          first=((0, 45, 0), (0, 2, 0), .22))
    return p


def pre_spice_3():
    """Three blocks wide, the largest a block model can be: the blister has burst open in a star."""
    p = Prop('pre_spice_3', 'block')
    disc_flat(p, 8, 8, 23.8, 0, 2, 'scorch')
    quadrants(p, ((20.5, 2.2, 2, 6.5), (17.5, 3.2, 6.5, 10.5), (13.5, 4.4, 10.5, 14), (9.5, 5.6, 14, 16.5)),
              ('crustd', 'crustd', 'crust', 'crust'))
    seam(p, 3.4, 21.5, 1.6, 6)
    disc_flat(p, 8, 8, 6, 5, 11, 'paste', (.6, 1))
    for a in (45, -45):
        spoke(p, a, -23.5, -18, 2, 2.8, 1.3)
        spoke(p, a, 18, 23.5, 2, 2.8, 1.3)
    bubbles(p, ((0, 11, 0, 3), (1.2, 5.9, 11, 2), (-12, 5.9, -.6, 1.8), (.6, 5.9, -12, 1.6), (12, 5.9, .5, 1.5)))
    shown(p, (35, 45, 0), ground=.15, fixed=(0, .33), third=((75, 45, 0), (0, 2.5, 0), .18),
          first=((0, 45, 0), (0, 2, 0), .2))
    return p


PROPS = (death_still, family_atomics, snooper, water_of_life, paracompass, pre_spice_1, pre_spice_2, pre_spice_3)


# ------------------------------------------------------------------ offline preview (CPU only)

def rot_xyz(r):
    x, y, z = (math.radians(v) for v in r)
    X = np.array([[1, 0, 0], [0, math.cos(x), -math.sin(x)], [0, math.sin(x), math.cos(x)]])
    Y = np.array([[math.cos(y), 0, math.sin(y)], [0, 1, 0], [-math.sin(y), 0, math.cos(y)]])
    Z = np.array([[math.cos(z), -math.sin(z), 0], [math.sin(z), math.cos(z), 0], [0, 0, 1]])
    return X @ Y @ Z


def turned(point, rot):
    if not rot:
        return np.array(point, float)
    axis, angle, origin = rot
    v = [0, 0, 0]
    v['xyz'.index(axis)] = angle
    return rot_xyz(v) @ (np.array(point, float) - origin) + origin


def quads(p):
    """Each face as three corners (top left, top right, bottom left), its uv and its material."""
    for (lo, hi, mat, rot), el in zip(p.els, p.elements()):
        (x0, y0, z0), (x1, y1, z1) = lo, hi
        corners = {'south': ((x0, y1, z1), (x1, y1, z1), (x0, y0, z1)), 'north': ((x1, y1, z0), (x0, y1, z0), (x1, y0, z0)),
                   'east': ((x1, y1, z1), (x1, y1, z0), (x1, y0, z1)), 'west': ((x0, y1, z0), (x0, y1, z1), (x0, y0, z0)),
                   'up': ((x0, y1, z0), (x1, y1, z0), (x0, y1, z1)), 'down': ((x0, y0, z1), (x1, y0, z1), (x0, y0, z0))}
        for f, c in corners.items():
            yield [turned(q, rot) for q in c], el['faces'][f]['uv'], mat


def view_points(p, V):
    return np.array([V @ (q - 8) for c, _, _ in quads(p) for q in (*c, c[1] + c[2] - c[0])])


def fit(p, fill=15.2):
    """Centre the inventory view in its slot and size it to `fill` of the 16 units."""
    pts = view_points(p, rot_xyz(p.display['gui']['rotation']))
    lo, hi = pts.min(0), pts.max(0)
    k = round(float(fill / max(hi[0] - lo[0], hi[1] - lo[1])), 3)
    mid = (lo + hi) / 2 * k
    p.display['gui'].update(scale=[k] * 3, translation=[round(float(-mid[0]), 2), round(float(-mid[1]), 2), 0])


TILES = {}


def render(p, rotation, S, scale=None, shift=None, bg=(122, 112, 98)):
    """Orthographic view; without a scale the model is framed to the picture."""
    V = rot_xyz(rotation)
    if scale is None:
        pts = view_points(p, V)
        lo, hi = pts.min(0), pts.max(0)
        scale = 15 / max(hi[0] - lo[0], hi[1] - lo[1])
        shift = -(lo + hi) / 2 * scale
    img = np.zeros((S, S, 3))
    img[:] = bg
    zb = np.full((S, S), -1e9)
    k = S / 16
    L = np.array([-.35, .8, .5])
    L /= np.linalg.norm(L)
    for c, uv, mat in sorted(quads(p), key=lambda f: (MAT[f[2]][3] == 'clear', sum((V @ (q - 8))[2] for q in f[0]))):
        tex = TILES.setdefault(mat, np.asarray(tile(mat)).astype(float))
        P = [(V @ (q - 8)) * scale + np.array(shift) for q in c]
        n = np.cross(P[2] - P[0], P[1] - P[0])
        if np.linalg.norm(n) < 1e-9 or n[2] <= 1e-9:
            continue
        n /= np.linalg.norm(n)
        lum = min(1.12, .52 + .6 * max(0, n @ L) + .12 * max(0, n[2]))
        q = [np.array([S / 2 + v[0] * k, S / 2 - v[1] * k]) for v in P]
        A = np.array([q[1] - q[0], q[2] - q[0]]).T
        if abs(np.linalg.det(A)) < 1e-6:
            continue
        inv = np.linalg.inv(A)
        box = np.array([q[0], q[1], q[2], q[1] + q[2] - q[0]])
        x0, y0 = np.maximum(0, np.floor(box.min(0)).astype(int))
        x1, y1 = np.minimum(S, np.ceil(box.max(0)).astype(int) + 1)
        if x0 >= x1 or y0 >= y1:
            continue
        X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5)
        u = inv[0, 0] * (X - q[0][0]) + inv[0, 1] * (Y - q[0][1])
        v = inv[1, 0] * (X - q[0][0]) + inv[1, 1] * (Y - q[0][1])
        z = P[0][2] + u * (P[1][2] - P[0][2]) + v * (P[2][2] - P[0][2])
        sl = (slice(y0, y1), slice(x0, x1))
        ok = (u >= 0) & (u < 1) & (v >= 0) & (v < 1) & (z > zb[sl])
        tx = np.clip(((uv[0] + u * (uv[2] - uv[0])) * len(tex) / TILE).astype(int), 0, len(tex) - 1)
        ty = np.clip(((uv[1] + v * (uv[3] - uv[1])) * len(tex) / TILE).astype(int), 0, len(tex) - 1)
        col = tex[ty, tx]
        al = col[..., 3:][ok] / 255
        img[sl][ok] = np.clip(col[..., :3][ok] * lum, 0, 255) * al + img[sl][ok] * (1 - al)
        if MAT[mat][3] != 'clear':
            zb[sl][ok] = z[ok]
    return Image.fromarray(img.astype('uint8'))


def sheet(props, out):
    """Per prop: three quarter front, three quarter back, side, inventory icon at 32 px (and the same enlarged)."""
    S, H = 320, 340
    s = Image.new('RGB', (4 * S + 40, len(props) * H), (52, 50, 48))
    d = ImageDraw.Draw(s)
    for i, p in enumerate(props):
        y = i * H
        ext = [aabb(e) for e in p.els]                         # the profile is taken across the long axis
        span = np.max([e[1] for e in ext], 0) - np.min([e[0] for e in ext], 0)
        side = 0 if span[0] > span[2] * 1.2 else 90
        for j, v in enumerate(((25, -35, 0), (25, 145, 0), (0, side, 0))):
            s.paste(render(p, v, S), (j * (S + 8), y + 18))
        g = p.display['gui']
        icon = render(p, g['rotation'], 128, g['scale'][0], g['translation'], bg=(139, 139, 139)).resize((32, 32), Image.BOX)
        s.paste(icon, (3 * (S + 8) + 20, y + 40))
        s.paste(icon.resize((192, 192), Image.NEAREST), (3 * (S + 8) + 90, y + 100))
        d.text((6, y + 4), f'{p.name}   {len(p.els)} boxes   |   3/4 front   -   3/4 back   -   side   -   icon 32 px', fill='white')
    Path(out).parent.mkdir(parents=True, exist_ok=True)
    s.save(out)


# ------------------------------------------------------------------ geometry checks

def aabb(el):
    lo, hi, _, rot = el
    pts = np.array([turned((x, y, z), rot) for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])])
    return pts.min(0), pts.max(0)


def exposed(p, a, b, axis, side):
    """True when some of the shared face area is not buried inside another box."""
    o = [k for k in range(3) if k != axis]
    spans = [(max(a[0][k], b[0][k]), min(a[1][k], b[1][k])) for k in o]
    for i in range(7):
        for j in range(7):
            q = [0, 0, 0]
            q[axis] = a[side][axis] + (.004 if side else -.004)
            for k, (lo, hi), t in zip(o, spans, (i, j)):
                q[k] = lo + (hi - lo) * (t + .5) / 7
            if not any(e[3] == a[3] and all(e[0][k] <= q[k] <= e[1][k] for k in range(3)) for e in p.els):
                return True
    return False


def check(p):
    """Too many boxes, a part that touches nothing, two faces fighting on the same plane."""
    out = []
    if len(p.els) >= 60:
        out.append(f'{len(p.els)} boxes')
    boxes = [aabb(e) for e in p.els]
    seen, todo = {0}, [0]
    while todo:
        a = boxes[todo.pop()]
        for j, b in enumerate(boxes):
            if j not in seen and np.all(a[0] <= b[1] + .05) and np.all(b[0] <= a[1] + .05):
                seen.add(j)
                todo.append(j)
    out += [f'floating box {j} {p.els[j][:3]}' for j in range(len(boxes)) if j not in seen]
    for i, a in enumerate(p.els):
        for j in range(i + 1, len(p.els)):
            b = p.els[j]
            if a[3] != b[3] or a[2] == b[2]:        # other frame: cannot be coplanar here; same tile: nothing to see
                continue
            for axis in range(3):
                o = [k for k in range(3) if k != axis]
                if not all(min(a[1][k], b[1][k]) - max(a[0][k], b[0][k]) > .01 for k in o):
                    continue
                for side in (0, 1):
                    if abs(a[side][axis] - b[side][axis]) < .01 and not (side == 0 and axis == 1 and a[0][1] == 0):
                        if exposed(p, a, b, axis, side):
                            out.append(f'same plane {"xyz"[axis]}{"-+"[side]}: {i} {a[:3]} / {j} {b[:3]}')
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--preview')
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
            tile(m).save(tex / f'{m}.png', optimize=True)
        for p in props:
            f = ASSETS / f'models/{p.kind}/{p.name}.json'
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text(json.dumps(p.json(), separators=(',', ':')) + '\n', encoding='utf-8', newline='\n')
    if a.preview:
        sheet(props, a.preview)
    if a.check and bad:
        sys.exit(1)


if __name__ == '__main__':
    main()
