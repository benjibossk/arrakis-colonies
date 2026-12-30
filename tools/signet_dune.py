#!/usr/bin/env python3
"""Signet rings of the six camps: a relief model for the hand and the ground, a flat 16 px icon for the inventory.

Atreides follows the signet seen in the recent film (round face, raised rim, spread hawk). The five others have no
film ring known: they carry the emblem of the pack's own flag (tools/drapeaux.py). The Fremen wear a plain metal
band without any emblem. Nothing is copied from a mod or a picture.

Usage:  python tools/signet_dune.py [--preview FILE] [--check] [--dry]
"""
import argparse
import json
import math
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.dont_write_bytecode = True
import drapeaux
from gen_props_relief import ASSETS, MAT, TILES, Prop, check, render, shown, tile

G, CELL = 31, 1 / 3                     # cells across the face of the ring
R = 5.2                                 # radius of the face
HOUSES = ('atreides', 'harkonnen', 'corrino', 'smugglers', 'bene_gesserit', 'fremen')

# house: metal, engraving, field of the face, emblem, raised parts of the emblem
PAL = {
    'atreides':      ((158, 138, 100), (92, 78, 56), (22, 34, 38), (178, 164, 130), (222, 208, 170)),
    'harkonnen':     ((98, 100, 108), (52, 53, 60), (16, 14, 17), (128, 30, 32), (178, 46, 44)),
    'corrino':       ((190, 152, 70), (112, 84, 36), (52, 24, 76), (214, 172, 72), (246, 218, 132)),
    'smugglers':     ((132, 112, 88), (78, 62, 46), (58, 45, 36), (188, 170, 134), (224, 210, 170)),
    'bene_gesserit': ((142, 138, 154), (80, 76, 92), (20, 20, 26), (196, 190, 204), (234, 230, 238)),
    'fremen':        ((126, 116, 102), (78, 70, 60), (126, 116, 102), (126, 116, 102), (160, 150, 134)),
}


def shade(c, k):
    return tuple(max(0, min(255, int(v * k))) for v in c)


for _h, _cols in PAL.items():
    for _n, _c in zip(('m', 'd', 'f', 'e', 't'), _cols):
        MAT[f'sg_{_h}_{_n}'] = (shade(_c, .72), _c, shade(_c, 1.28), 'metal')

# the Atreides hawk, whole face (the head is in profile, so nothing is mirrored): # relief, * higher relief
HAWK = """
...............................
...............................
...............................
...............................
........#.............#........
........##...........##........
.......###.*****.....###.......
......###*********....###......
.....###***********....###.....
.....###***..********..###.....
...####.***..*********..####...
...####.********..*****.####...
....###.*********...***.###....
.....##.*****.......***.##.....
...####.********.....**.####...
...####.***********..*..####...
...####...#######.......####...
....###..#######........###....
.....###..######.......###.....
...#####..#######......#####...
...#####.#########.....#####...
....#####.#########...#####....
.....###############.#####.....
......###################......
.......#################.......
........###############........
..........#####.#####..........
.............##.##.............
...............................
...............................
...............................
"""

# 16 px icons: one common frame (face with its rim over the band) and the emblem of each house inside the face.
# Emblem rows cover columns 2..13 and rows 2..11; only what falls on the field of the face is drawn.
FRAME = ['................', '.....mmmmmm.....', '...mmffffffmm...', '..mffffffffffm..', '..mffffffffffm..',
         '.mffffffffffffm.', '.mffffffffffffm.', '.mffffffffffffm.', '.mffffffffffffm.', '..mffffffffffm..',
         '..mffffffffffm..', '...mmffffffmm...', '....dmmmmmmd....', '....md....dm....', '....dmmmmmmd....',
         '................']
ICONS = {
    'atreides': ['ffffffffffff', 'fefttttfffef', 'eefteftttfee', 'effttttttffe', 'effttteeetfe',
                 'effeefffftfe', 'effeeeffffee', 'eefeeeefffee', 'feeeeeeeeeef', 'fffeeeeeefff'],
    'harkonnen': ['ffffffffffff', 'fffeeeeeefff', 'ffeeeeeeeeff', 'feefttttfeef', 'fefffttfffef',
                  'fefettttefef', 'feefttttfeef', 'fffffttfffff', 'fffffttfffff', 'ffffffffffff'],
    'corrino': ['fffffttfffff', 'ffefttttfeff', 'ffeettttteff', 'ffeeeeeeeeff', 'feeteeeeteef', 'eeeefeefeeee',
                'feeeettteeef', 'ffeetfftefff', 'fffeeeeeefff', 'ffffffffffff'],
    'smugglers': ['fffefefeffff', 'ffffeeeeffff', 'ftffffffffTf', 'fftffffffftf', 'ffftffffftff', 'fffffttfffff',
                  'ffefftttffef', 'ffeeeffeeeff', 'ffeeffffeeff', 'ffffffffffff'],
    'bene_gesserit': ['fffffeefffff', 'ffffeeeeffff', 'fffeeffeefff', 'ffeefttfeeff', 'ffeefttfeeff',
                      'ffeettttefff', 'ffeeettteeff', 'ffeefettefee', 'ffeefettefee', 'ffffffffffff'],
}
BAND = ['................', '................', '.....tttttt.....', '...tttmmmmmtm...', '..ttmm....mmmm..',
        '..tm........mm..', '.tm..........mm.', '.tm..........md.', '.tm..........md.', '.mm..........dd.',
        '..mm........dd..', '..mmmm....mddd..', '...mmmmmmmddd...', '.....dddddd.....', '................',
        '................']


def icon_rows(house):
    if house == 'fremen':
        return BAND
    rows = [list(r) for r in FRAME]
    for j, line in enumerate(ICONS[house]):
        for i, ch in enumerate(line if house == 'atreides' else line[:6] + line[:6][::-1]):  # mirrored, but the hawk
            if rows[j + 2][i + 2] == 'f':
                rows[j + 2][i + 2] = ch.lower()
    return [''.join(r) for r in rows]


def icon(house):
    cols = dict(zip('mdfet', PAL[house]))
    im = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    for y, row in enumerate(icon_rows(house)):
        assert len(row) == 16, (house, y, row)
        for x, ch in enumerate(row):
            if ch in cols:
                im.putpixel((x, y), cols[ch] + (255,))
    return im


def _raster(draw):
    """A flag emblem brought down to the face of the ring: 0 field, 1 relief, 2 higher relief."""
    big = drapeaux.masque(G * 8, G * 8, draw(G * 4, G * 4, G * 8 / 64))
    big = big.crop(big.getbbox())
    k = (G * .80) / max(big.size)
    a = np.array(big.resize((round(big.width * k), round(big.height * k)), Image.BOX)) > 105
    out = np.zeros((G, G), int)
    oy, ox = (G - a.shape[0]) // 2, (G - a.shape[1]) // 2
    out[oy:oy + a.shape[0], ox:ox + a.shape[1]] = a
    inner = out.copy()
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        inner &= np.roll(out, (dy, dx), (0, 1))
    out[inner == 1] = 2
    return out


def emblem(house):
    if house == 'atreides':
        rows = HAWK.split()
        return np.array([['.#*'.index(ch) for ch in row] for row in rows])
    return _raster({'harkonnen': drapeaux.belier, 'corrino': drapeaux.lion, 'smugglers': drapeaux.lames,
                    'bene_gesserit': drapeaux.voile}[house])


def rects(mask):
    """Cover a mask with few rectangles (column, row, width, height) that do not overlap."""
    left, out = mask.copy(), []
    for j in range(G):
        for i in range(G):
            if not left[j, i]:
                continue
            w = 1
            while i + w < G and left[j, i + w]:
                w += 1
            h = 1
            while j + h < G and left[j + h, i:i + w].all():
                h += 1
            left[j:j + h, i:i + w] = False
            out.append((i, j, w, h))
    return out


def plate(p, mask, z0, z1, mat):
    lo = 8 - G * CELL / 2
    top = 8 + G * CELL / 2
    for i, j, w, h in rects(mask):
        p.box(lo + i * CELL, top - (j + h) * CELL, z0, lo + (i + w) * CELL, top - j * CELL, z1, mat)


CZ = 6.6                                # middle of the band, behind the face
SIDES = ('front', 'right', 'back', 'left')
ANGLES = (-22.5, 0, 22.5, 45)


def segment(p, side, angle, r0, r1, half, width, mat):
    """One of the 16 straight pieces of a band lying round the finger (axis y)."""
    w = width / 2
    box = {'front': (8 - w, CZ + r0, 8 + w, CZ + r1), 'back': (8 - w, CZ - r1, 8 + w, CZ - r0),
           'right': (8 + r0, CZ - w, 8 + r1, CZ + w), 'left': (8 - r1, CZ - w, 8 - r0, CZ + w)}[side]
    p.box(box[0], 8 - half, box[1], box[2], 8 + half, box[3], mat, ('y', angle, (8, 8, CZ)) if angle else None)


def signet(house):
    if house == 'fremen':
        return plain_band()
    p = Prop(f'signet_{house}')
    m = {n: f'sg_{house}_{n}' for n in 'mdfet'}
    # the band: heavy under the face, thin behind the finger
    heights = {('front', -22.5): 2.6, ('front', 0): 2.7, ('front', 22.5): 2.6, ('front', 45): 2.3,
               ('right', -22.5): 1.85, ('right', 0): 1.55, ('right', 22.5): 1.3, ('right', 45): 1.15,
               ('back', -22.5): 1.15, ('back', 0): 1.1, ('back', 22.5): 1.15, ('back', 45): 1.3,
               ('left', -22.5): 1.55, ('left', 0): 1.85, ('left', 22.5): 2.15, ('left', 45): 2.3}
    for n, (key, half) in enumerate(heights.items()):
        segment(p, *key, 3.45, 4.7, half - n * .004, 1.95, m['m'])
    # engraved shoulders: three cuts on each side of the face
    for side, angle in (('right', -22.5), ('left', 22.5)):
        for k, y in enumerate((-1.0, 0, 1.0)):
            x0, x1 = (12.6, 12.85) if side == 'right' else (3.15, 3.4)
            p.box(x0, 8 + y - .28, CZ - .7 + k * .05, x1, 8 + y + .28, CZ + .7 - k * .05, m['d'], ('y', angle, (8, 8, CZ)))
    # the face
    yy, xx = np.mgrid[0:G, 0:G]
    rr = np.hypot((xx - G // 2) * CELL, (yy - G // 2) * CELL)
    face = rr <= R - .1
    rim = face & (rr > R - .65)
    plate(p, face, 10.5, 11.9, m['m'])
    plate(p, face & ~rim, 11.9, 12.1, m['f'])
    plate(p, rim, 11.9, 12.75, m['m'])
    lv = emblem(house) * (rr <= R - .75)
    plate(p, lv == 1, 12.1, 12.45, m['e'])
    plate(p, lv == 2, 12.1, 12.75, m['t'])
    return p


def plain_band():
    """Fremen: a plain metal band, seen face on, without any emblem."""
    p = Prop('signet_fremen')
    for k, side in enumerate(('top', 'right', 'bottom', 'left')):
        for n, angle in enumerate(ANGLES):
            box = {'top': (6.9, 11.7, 9.1, 13.3), 'bottom': (6.9, 2.7, 9.1, 4.3),
                   'right': (11.7, 6.9, 13.3, 9.1), 'left': (2.7, 6.9, 4.3, 9.1)}[side]
            d = (k * 4 + n) * .004
            p.box(box[0], box[1], 6.8 + d, box[2], box[3], 9.2 - d, 'sg_fremen_m', ('z', angle, (8, 8, 8)) if angle else None)
    return p


def model(house):
    """Flat icon in the inventory, relief everywhere else."""
    p = signet(house)
    shown(p, (0, 0, 0), ground=.3, fixed=(0, .7), third=((0, 0, 0), (0, 2.5, 1), .3),
          first=((0, -35, 0), (1.1, 3, 1), .35), head=((0, 0, 0), (0, 13, 0), .5))
    return p


def document(p):
    base = p.json()
    base['display'] = {k: v for k, v in base['display'].items() if k != 'gui'}
    return {'loader': 'neoforge:separate_transforms', 'parent': 'minecraft:item/generated', 'gui_light': 'front',
            'base': base,
            'perspectives': {'gui': {'parent': 'minecraft:item/generated',
                                     'textures': {'layer0': f'dune:item/{p.name}'}}}}


def preview(out, props):
    """One row per ring: face, three quarters, icon (32 px, then enlarged)."""
    S = 360
    img = Image.new('RGB', (S * 3 + 60, S * len(props)), (44, 40, 36))
    d = ImageDraw.Draw(img)
    for n, p in enumerate(props):
        house = p.name[len('signet_'):]
        img.paste(render(p, (0, 0, 0), S, bg=(64, 58, 52)), (0, n * S))
        img.paste(render(p, (24, -36, 0), S, bg=(64, 58, 52)), (S, n * S))
        ic = icon(house)
        big = ic.resize((S - 40, S - 40), Image.NEAREST)
        img.paste(big, (S * 2 + 20, n * S + 20), big)
        small = ic.resize((32, 32), Image.NEAREST)
        img.paste(small, (S * 3 + 14, n * S + 20), small)
        d.text((8, n * S + 6), f'{house}: {len(p.els)} elements', fill=(255, 255, 255))
    img.save(out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--preview')
    ap.add_argument('--check', action='store_true')
    ap.add_argument('--dry', action='store_true', help='preview or check without writing the assets')
    a = ap.parse_args()
    props = [model(h) for h in HOUSES]
    bad = 0
    for p in props:
        problems = [x for x in check(p) if not x.endswith(' boxes')]
        if len(p.els) >= 400:
            problems.append(f'{len(p.els)} elements')
        bad += len(problems)
        print(p.name, len(p.els), 'elements')
        for line in problems[:6]:
            print('  !', line)
        if len(problems) > 6:
            print('  ! and', len(problems) - 6, 'more')
    if not a.dry:
        tex = ASSETS / 'textures/block/props'
        tex.mkdir(parents=True, exist_ok=True)
        for m in sorted({e[2] for p in props for e in p.els}):
            tile(m).save(tex / f'{m}.png', optimize=True)
        (ASSETS / 'textures/item').mkdir(parents=True, exist_ok=True)
        for p in props:
            icon(p.name[len('signet_'):]).save(ASSETS / f'textures/item/{p.name}.png', optimize=True)
            f = ASSETS / f'models/item/{p.name}.json'
            f.write_text(json.dumps(document(p), separators=(',', ':')) + '\n', encoding='utf-8', newline='\n')
    if a.preview:
        preview(a.preview, props)
    return 1 if a.check and bad else 0


if __name__ == '__main__':
    sys.exit(main())
