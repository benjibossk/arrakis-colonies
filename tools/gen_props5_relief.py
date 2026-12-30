#!/usr/bin/env python3
"""Fifth lot of props as models in relief: the machines and tools of the Create expeditions.

The old harvester engine of the buried wreck. No film or book page shows an engine: its shapes are those of the
thumper of Dune: Part Two (ribbed dark barrel, notched collar, steel shaft, threaded end), lying in a cradle, and
the whole is the pack's own drawing. Nothing is copied from a mod or a picture.
The parcel crate: the dark ribbed case with metal corners two soldiers carry in a trailer, and the roofed coffers of
Dune (2021); on its front and lid, the mark of a House from the pack's own banners. The survey beacon: the thumper again,
standing, with a lamp and vanes of our own. The breaching tool: the loop grip, ribbed black barrel and barbs of the
Harkonnen weapons in pictures of the game Dune: Awakening. The seed box: the racks of flasks of Dune: Prophecy in a
leather box; no picture of a Fremen seed box exists, so the box itself is ours.
Shapes, materials, preview and checks come from gen_props_relief.py.

Usage:  python tools/gen_props5_relief.py [--preview FILE] [--refs DIR] [--check] [--dry]
"""
import argparse
import json
import math
import random
import sys

from PIL import Image

import gen_props_relief as G
from gen_props_relief import ASSETS, MAT, Prop, check, fit, sheet, shown
from gen_props3_relief import beside, REFS as REFS3

MAT.update({
    'engdark':  ((22, 25, 25), (46, 51, 51), (84, 92, 90), 'cast'),       # matt green-black of the thumper
    'engworn':  ((52, 56, 54), (84, 89, 85), (128, 132, 122), 'cast'),    # the same, worn on the edges
    'engshaft': ((70, 80, 86), (122, 134, 142), (186, 198, 204), 'metal'),
    'engvoid':  ((5, 6, 6), (12, 13, 13), (22, 24, 24), 'cast'),
    'engsand':  ((122, 94, 60), (162, 130, 88), (196, 166, 122), 'sand'),
    'engrust':  ((62, 38, 26), (104, 66, 42), (148, 100, 64), 'cast'),
    'casedark': ((20, 17, 16), (40, 34, 31), (66, 56, 50), 'leather'),
    'caseworn': ((34, 29, 26), (60, 52, 46), (96, 84, 72), 'cast'),
    'casesteel': ((66, 62, 58), (110, 104, 96), (164, 156, 142), 'metal'),
    'beamber':  ((176, 92, 20), (238, 158, 46), (255, 222, 132), 'glass'),
    'bevane':   ((150, 84, 40), (196, 118, 58), (226, 158, 92), 'metal'),
    'hkgloss':  ((8, 9, 11), (22, 24, 28), (78, 86, 96), 'metal'),
    'hkgrip':   ((34, 24, 20), (62, 44, 36), (92, 68, 54), 'leather'),
    'hkedge':   ((86, 92, 98), (140, 148, 154), (208, 214, 218), 'metal'),
    'fremhide': ((78, 54, 34), (122, 88, 56), (164, 126, 84), 'leather'),
    'fremstrap': ((50, 34, 22), (80, 56, 36), (112, 82, 54), 'leather'),
    'fremcloth': ((150, 126, 92), (186, 162, 124), (214, 194, 158), 'leather'),
    'seedglass': ((128, 156, 150), (170, 196, 188), (222, 236, 230), 'glass'),
    'seedgreen': ((66, 82, 34), (104, 122, 52), (150, 164, 84), 'sand'),
    'seedbrown': ((84, 52, 28), (132, 86, 46), (184, 132, 78), 'sand'),
    'seedgold': ((146, 104, 34), (196, 150, 62), (230, 194, 112), 'sand'),
    'seedcork': ((108, 78, 48), (150, 114, 74), (186, 150, 106), 'sand'),
})
# The mark of each House: a square of its banner (textures/entity/banner, drawn by the pack), in pixels of 256
MARKS = {'atreides': (6, 46, 74), 'harkonnen': (8, 8, 72), 'corrino': (14, 24, 63), 'fremen': (8, 42, 71), 'bene_gesserit': (6, 29, 74),
         'contrebande': (10, 51, 70), 'guild': (12, 12, 68), 'synoche': (12, 28, 62)}
MAT.update({f'mark_{h}': ((0, 0, 0), (90, 90, 90), (255, 255, 255), 'cast') for h in MARKS})
plain = G.tile


def tile(name):
    if not name.startswith('mark_'):
        return plain(name)
    x, y, n = MARKS[name[5:]]
    return Image.open(ASSETS / f'textures/entity/banner/maison_{name[5:]}_toile.png').convert('RGBA').crop((x, y, x + n, y + n)).resize((32, 32), Image.LANCZOS)


G.tile = tile


class Marked(Prop):
    """A prop whose mark fills its face, and reads from the front on the lid too."""
    def elements(self):
        out = super().elements()
        for el, e in zip(out, self.els):
            if e[2].startswith('mark_'):
                for f, face in el['faces'].items():
                    face['uv'] = [16, 16, 0, 0] if f == 'up' else [0, 0, 16, 16]
        return out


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


def post(p, r, y0, y1, mat, steps=(.42, .78, 1)):
    """A round drum standing at the middle of the block."""
    d = 0
    for k in steps:
        d1 = r * k
        half = max(r * .42, r * math.sqrt(max(0, 1 - ((d + d1) / 2 / r) ** 2)))
        if d == 0:
            p.box(8 - half, y0, 8 - d1, 8 + half, y1, 8 + d1, mat)
        else:
            for s in (-1, 1):
                p.box(8 - half, y0, 8 + s * d, 8 + half, y1, 8 + s * d1, mat)
        d = d1


def held(p, gui=(28, 215, 0)):
    p.display = {'gui': {'rotation': list(gui), 'translation': [0, 0, 0], 'scale': [.62] * 3},
                 'ground': {'translation': [0, 3, 0], 'scale': [.3] * 3},
                 'fixed': {'rotation': [0, 180, 0], 'scale': [.6] * 3},
                 'thirdperson_righthand': {'rotation': [75, 45, 0], 'translation': [0, 2.5, 0], 'scale': [.38] * 3},
                 'firstperson_righthand': {'rotation': [0, 45, 0], 'scale': [.4] * 3}}
    fit(p, 14.6)
    return p


def parcel_crate(house):
    """A dark ribbed case with a stepped lid; its front looks north."""
    p, mark = Marked(f'parcel_crate_{house}', kind='block'), f'mark_{house}'
    for x in (2, 12):
        for z in (4.2, 10):
            p.box(x, 0, z, x + 2, 1, z + 1.8, 'casesteel')
    p.box(1.5, 1, 3.5, 14.5, 8, 12.5, 'casedark')                           # the case, the seam, the lid like a low roof
    p.box(1.8, 8, 3.8, 14.2, 8.5, 12.2, 'engvoid')
    p.box(1.2, 8.5, 3.2, 14.8, 10.3, 12.8, 'caseworn')
    p.box(2.2, 10.3, 4.2, 13.8, 11.4, 11.8, 'casedark')
    for x in (1.9, 13):                                                     # ribs all around
        p.box(x, 1.2, 3.1, x + 1.1, 7.8, 3.5, 'caseworn')
    for x in (1.9, 4.6, 7.45, 10.3, 13):
        p.box(x, 1.2, 12.5, x + 1.1, 7.8, 12.9, 'caseworn')
    for z in (4.2, 10.7):
        p.box(1.1, 1.2, z, 1.5, 7.8, z + 1.1, 'caseworn')
        p.box(14.5, 1.2, z, 14.9, 7.8, z + 1.1, 'caseworn')
    for x in (1, 13.6):                                                     # steel corners of the lid
        for z in (3, 11.6):
            p.box(x, 9, z, x + 1.4, 10.6, z + 1.4, 'casesteel')
    p.box(4.7, 1.3, 3.1, 11.3, 7.9, 3.5, 'casesteel')                       # the plate and the mark
    p.box(5.1, 1.7, 2.8, 10.9, 7.5, 3.1, mark)
    p.box(4.9, 11.4, 4.9, 11.1, 11.6, 11.1, mark)
    for x in (3.4, 11.7):                                                   # two latches
        p.box(x, 7, 2.7, x + .9, 9.6, 3.2, 'casesteel')
    for x0, x1, h0, h1 in ((.8, 1.5, .3, .8), (14.5, 15.2, 15.2, 15.7)):    # a handle at each end
        for z in (6, 9.2):
            p.box(x0, 5, z, x1, 5.9, z + .8, 'casesteel')
        p.box(h0, 5, 6, h1, 5.9, 10, 'fremstrap')
    return held(p)


def survey_beacon():
    """A thumper that stays still: planted in the sand, a lamp on its head, vanes that catch the sun."""
    p = Prop('survey_beacon', kind='block')
    p.box(3.4, 0, 4, 12.6, .7, 12, 'engsand')
    p.box(4.6, .7, 5.2, 11, 1.3, 10.8, 'engsand')
    post(p, 1.5, 1.3, 2.2, 'engshaft', (.6, 1))
    post(p, 1.9, 2.2, 3.1, 'engworn', (.6, 1))
    post(p, 2.6, 3.1, 5.2, 'engdark')
    post(p, 3.3, 5.2, 6.8, 'engdark')
    post(p, 3.8, 6.8, 8, 'engworn')                                         # the notched collar
    for x, z in ((4.2, 8), (11.8, 8), (8, 4.2), (8, 11.8)):
        p.box(x - (.6 if z == 8 else .5), 7.1, z - (.5 if z == 8 else .6), x + (.6 if z == 8 else .5), 8.3, z + (.5 if z == 8 else .6), 'engvoid')
    post(p, 1.2, 8, 11, 'engshaft', (.6, 1))
    post(p, 2.2, 11, 11.8, 'engworn', (.6, 1))
    post(p, 3.1, 11.8, 18.6, 'engdark')                                     # the head
    for x0, z0, x1, z1 in ((7.5, 1.6, 8.5, 5), (7.5, 11, 8.5, 14.4), (1.6, 7.5, 5, 8.5), (11, 7.5, 14.4, 8.5)):
        p.box(x0, 13, z0, x1, 17.6, z1, 'bevane')
    post(p, 2.4, 18.6, 19.4, 'engworn', (.6, 1))
    post(p, 1.5, 19.4, 22.2, 'beamber', (.6, 1))                            # the lamp in its cage
    for x, z in ((7.7, 5.7), (7.7, 9.7), (5.7, 7.7), (9.7, 7.7)):
        p.box(x, 19.4, z, x + .6, 22.2, z + .6, 'engshaft')
    post(p, 2.4, 22.2, 23, 'engworn', (.6, 1))
    p.box(7.6, 23, 7.6, 8.4, 25, 8.4, 'engshaft')
    return held(p, (20, 215, 0))


def breaching_tool():
    """Held along y: a loop grip, a ribbed black barrel, two hooked jaws that open a wall."""
    p = Prop('breaching_tool')
    p.box(7.2, 0, 5.4, 8.8, 1.2, 10.8, 'hkgloss')                           # the loop grip
    p.box(7.2, 5.6, 5.4, 8.8, 6.8, 10.8, 'hkgloss')
    p.box(7.1, 1.2, 5.6, 8.9, 5.6, 7.2, 'hkgrip')
    p.box(7.4, 1.2, 9.8, 8.6, 5.6, 10.6, 'hkgloss')
    p.box(6, 6.8, 5.8, 10, 9.4, 10.2, 'hkgloss')                            # the pump and its two flasks
    for z in (4.6, 10.2):
        p.box(7, 7.1, z, 9, 11.6, z + 1.2, 'hkedge')
    p.box(6.6, 9.4, 6.4, 9.4, 18, 9.6, 'hkgloss')                           # the ribbed barrel
    for i in range(5):
        p.box(6.1, 11.9 + i * 1.2, 5.9, 9.9, 12.5 + i * 1.2, 10.1, 'hkgloss')
    p.box(5.6, 18, 5.2, 10.4, 19.8, 10.8, 'hkgloss')                        # the head, its bolt
    p.box(5.2, 18.4, 7.4, 10.8, 19.4, 8.6, 'hkedge')
    for s in (-1, 1):                                                       # the jaws bend out, then in, with barbs
        z = lambda a, b: sorted((8 + s * a, 8 + s * b))
        for y0, y1, a, b, m in ((19.8, 22.4, 1.4, 3.2, 'hkgloss'), (22.4, 25.6, 2.2, 3.8, 'hkgloss'), (25.6, 27.8, 1.4, 3.2, 'hkedge'), (27.8, 29.4, .4, 2, 'hkedge')):
            z0, z1 = z(a, b)
            p.box(7.2, y0, z0, 8.8, y1, z1, m)
        for y in (22.9, 24.4):
            z0, z1 = z(1.4, 2.2)
            p.box(7.5, y, z0, 8.5, y + .7, z1, 'hkedge')
        z0, z1 = z(3.8, 4.6)
        p.box(7.5, 23.4, z0, 8.5, 24.8, z1, 'hkedge')
    shown(p, (0, 90, 45), third=((0, 90, 0), (0, 5, 1), .7), first=((0, 95, 12), (1, 4, 0), .6))
    return p


def seed_box():
    """An open leather box, two rows of stoppered tubes, the lid leaning back; its front looks north."""
    p = Prop('seed_box', kind='block')
    p.box(1.5, 0, 3, 14.5, 1.2, 12, 'fremhide')                             # bottom and four sides
    p.box(1.5, 1.2, 3, 14.5, 5, 4, 'fremhide')
    p.box(1.5, 1.2, 11, 14.5, 5, 12, 'fremhide')
    p.box(1.5, 1.2, 4, 2.5, 5, 11, 'fremhide')
    p.box(13.5, 1.2, 4, 14.5, 5, 11, 'fremhide')
    p.box(2.5, 1.2, 4, 13.5, 3.4, 11, 'fremcloth')                          # the cloth that holds the tubes
    for i, x in enumerate((3.2, 5.8, 8.4, 11)):
        for j, z in enumerate((4.7, 8.2)):
            seed = ('seedgreen', 'seedbrown', 'seedgold')[(i + 2 * j) % 3]
            p.box(x, 3.4, z, x + 1.8, 5.6, z + 1.8, seed)
            p.box(x, 5.6, z, x + 1.8, 7, z + 1.8, 'seedglass')
            p.box(x + .3, 7, z + .3, x + 1.5, 7.8, z + 1.5, 'seedcork')
    for x in (3.4, 11):                                                     # two straps, a bone toggle
        p.box(x, .4, 2.6, x + 1.6, 4.6, 3, 'fremstrap')
        p.box(x + .4, 3, 2.2, x + 1.2, 3.8, 2.6, 'seedcork')
    p.box(6.6, 1.4, 2.7, 9.4, 3.6, 3, 'fremcloth')                          # the patch
    lid = ('x', -22.5, (8, 5, 12))
    p.box(1.5, 5, 12, 14.5, 12.6, 12.8, 'fremhide', lid)
    p.box(2.5, 6, 11.7, 13.5, 11.8, 12, 'fremcloth', lid)
    for x in (3.4, 11):
        p.box(x, 5, 12.8, x + 1.6, 12.4, 13.2, 'fremstrap', lid)
    return held(p, (32, 215, 0))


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


CRATES = [(lambda h=h: parcel_crate(h)) for h in MARKS]
PROPS = (harvester_engine, *CRATES, survey_beacon, breaching_tool, seed_box)
REFS = {n: 'objets/' + n for n in ('harvester_engine', 'survey_beacon', 'breaching_tool', 'seed_box')}
REFS.update({f'parcel_crate_{h}': 'objets/parcel_crate' for h in MARKS})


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
