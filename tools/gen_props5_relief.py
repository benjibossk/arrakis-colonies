#!/usr/bin/env python3
"""Fifth lot of props as models in relief: the machines and tools of the Create expeditions.

The old harvester engine of the buried wreck. No film or book page shows an engine: its shapes are those of the
thumper of Dune: Part Two (ribbed dark barrel, notched collar, steel shaft, threaded end), lying in a cradle, and
the whole is the pack's own drawing. Nothing is copied from a mod or a picture.
Shapes, materials, preview and checks come from gen_props_relief.py.

Usage:  python tools/gen_props5_relief.py [--preview FILE] [--refs DIR] [--check] [--dry]
"""
import argparse
import json
import math
import random
import sys

from PIL import Image

from gen_props_relief import ASSETS, MAT, Prop, check, fit, sheet, tile
from gen_props3_relief import beside, REFS as REFS3

MAT.update({
    'engdark':  ((22, 25, 25), (46, 51, 51), (84, 92, 90), 'cast'),       # matt green-black of the thumper
    'engworn':  ((52, 56, 54), (84, 89, 85), (128, 132, 122), 'cast'),    # the same, worn on the edges
    'engshaft': ((70, 80, 86), (122, 134, 142), (186, 198, 204), 'metal'),
    'engvoid':  ((5, 6, 6), (12, 13, 13), (22, 24, 24), 'cast'),
    'engsand':  ((122, 94, 60), (162, 130, 88), (196, 166, 122), 'sand'),
    'engrust':  ((62, 38, 26), (104, 66, 42), (148, 100, 64), 'cast'),
})


def drum(p, cx, cy, r, z0, z1, mat, steps=(.42, .78, 1)):
    """A round drum lying along z, cut in strips that do not overlap."""
    y = 0
    for k in steps:
        y1 = r * k
        half = max(r * .42, r * math.sqrt(max(0, 1 - ((y + y1) / 2 / r) ** 2)))
        if y == 0:
            p.box(cx - half, cy - y1, z0, cx + half, cy + y1, z1, mat)
        else:
            for s in (-1, 1):
                p.box(cx - half, cy + s * y, z0, cx + half, cy + s * y1, z1, mat)
        y = y1


def harvester_engine():
    """One block: the barrel lies along z on a cradle, its shaft toward the front (north)."""
    p = Prop('harvester_engine', kind='block')
    cx, cy = 8, 8.6
    p.box(1.6, 0, 4, 14.4, 1.4, 6, 'engrust')                               # the cradle: two sleepers, four cheeks
    p.box(1.6, 0, 11, 14.4, 1.4, 13, 'engrust')
    for z in (4.3, 11.3):
        for x in (2, 12):
            p.box(x, 1.4, z, x + 2, 6.2, z + 1.4, 'engworn')
        p.box(4, 1.4, z, 12, 2.6, z + 1.4, 'engworn')
    drum(p, cx, cy, 5.6, 3.6, 14, 'engdark')                                # the barrel
    for x0, y0, x1, y1 in ((6.9, 14.2, 9.1, 14.8), (2.1, 7.5, 2.6, 9.7), (13.4, 7.5, 13.9, 9.7)):
        p.box(x0, y0, 4.8, x1, y1, 12.8, 'engworn')                         # raised ribs, with their dark slots
    for x0, x1 in ((4.9, 5.7), (10.3, 11.1)):
        p.box(x0, 13, 5.4, x1, 13.3, 12.2, 'engvoid')
    drum(p, cx, cy, 6.6, 2.4, 3.6, 'engworn')                               # the notched collar
    for dx, dy in ((-5.6, 0), (5.6, 0), (0, 5.6), (0, -5.6), (-4, 4), (4, 4), (-4, -4), (4, -4)):
        p.box(cx + dx - .7, cy + dy - .7, 2.1, cx + dx + .7, cy + dy + .7, 2.4, 'engvoid')
    drum(p, cx, cy, 3.4, 1.4, 2.4, 'engdark')                               # the shaft and its ring
    p.box(6.4, 7, .2, 9.6, 10.2, 1.4, 'engshaft')
    p.box(7.2, 7.8, 0, 8.8, 9.4, .2, 'engvoid')
    for i, z in enumerate((14, 14.7, 15.4)):                                # the threaded end
        p.box(4.4 + i * .3, 5 + i * .3, z, 11.6 - i * .3, 12.2 - i * .3, z + (.7 if i < 2 else .6),
              'engshaft' if i % 2 else 'engdark')
    p.box(3, 13, 9.4, 4.6, 14.2, 11, 'engrust')                             # a cut pipe
    p.box(3.4, 14.2, 9.8, 4.2, 15.6, 10.6, 'engshaft')
    p.box(10, 14, 8.4, 12, 14.35, 11.4, 'engsand')                          # sand still lying on it
    p.box(2.2, 1.4, 6.4, 6, 2, 10.8, 'engsand')
    p.box(10, 0, 6, 14, .8, 11, 'engsand')
    p.box(2.2, 0, 6, 6, 1.4, 11, 'engsand')
    p.display = {'gui': {'rotation': [28, 215, 0], 'translation': [0, 0, 0], 'scale': [.62] * 3},
                 'ground': {'translation': [0, 3, 0], 'scale': [.3] * 3},
                 'fixed': {'rotation': [0, 180, 0], 'scale': [.6] * 3},
                 'thirdperson_righthand': {'rotation': [75, 45, 0], 'translation': [0, 2.5, 0], 'scale': [.38] * 3},
                 'firstperson_righthand': {'rotation': [0, 45, 0], 'scale': [.4] * 3}}
    return p


def fused_sand():
    """16 px: sand melted by the engine into brown glass, cracked, with grains caught in it."""
    r = random.Random(1965)
    im = Image.new('RGBA', (16, 16))
    px = im.load()
    a, b = [r.uniform(0, 6.3) for _ in range(2)]
    for y in range(16):
        for x in range(16):
            t = math.sin((x + y) * math.pi / 8 + a) * .5 + math.sin((x - 2 * y) * math.pi / 8 + b) * .35
            t += r.uniform(-.22, .22)
            c = (122 + 30 * t, 86 + 24 * t, 52 + 16 * t)
            if r.random() < .07:
                c = (206, 172, 122)
            px[x, y] = tuple(int(max(0, min(255, v))) for v in c) + (255,)
    for x, y, steps in ((2, 2, 'rrdrrdrd'), (12, 6, 'dlddld'), (5, 11, 'rdrdr')):  # short cracks: no line from block to block
        for way in steps:
            px[x % 16, y % 16] = (52, 34, 22, 255)
            x, y = x + (way == 'r') - (way == 'l'), y + (way == 'd')
    return im


PROPS = (harvester_engine,)
REFS = {'harvester_engine': 'objets/harvester_engine'}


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
        fused_sand().save(ASSETS / 'textures/block/fused_sand.png', optimize=True)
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
