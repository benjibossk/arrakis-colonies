#!/usr/bin/env python3
"""Third lot of props as models in relief: the Emperor's blade, the bodkin with its wrist sheath and the
medallion of the Judge of the Change.

The blade and the crysknife follow the films (long bright dagger; one ivory curve); the films do not show the
two other objects closely, so their shapes are the pack's own. Nothing is copied from a mod or a picture.
Shapes, materials, preview and checks come from gen_props_relief.py and gen_props2_relief.py.

Usage:  python tools/gen_props3_relief.py [--preview FILE] [--refs DIR] [--check] [--dry]
"""
import argparse
import json
import sys
from pathlib import Path

from PIL import Image

from gen_props_relief import ASSETS, MAT, TILES, Prop, check, fit, sheet, shown, tile

MAT.update({
    'courtblack': ((10, 9, 9), (28, 24, 19), (62, 56, 50), 'cast'),        # ring and pommel
    'courtgold':  ((132, 100, 40), (200, 164, 70), (246, 218, 132), 'metal'),
    'courtgrip':  ((24, 20, 14), (54, 47, 36), (96, 86, 70), 'cast'),       # turned grip
    'courtsteel': ((192, 178, 168), (216, 203, 193), (238, 229, 220), 'metal'),
    'courtbevel': ((140, 128, 118), (170, 158, 148), (204, 194, 184), 'metal'),
    'courtridge': ((212, 200, 190), (236, 228, 220), (252, 248, 242), 'metal'),
    'courtink':   ((48, 39, 26), (83, 68, 46), (120, 104, 80), 'cast'),     # engraved marks
    'crysivory':  ((188, 176, 150), (228, 218, 194), (248, 242, 224), 'cast'),
    'crysshade':  ((150, 137, 112), (196, 183, 156), (222, 212, 188), 'cast'),
    'cryshole':   ((42, 34, 24), (76, 62, 44), (110, 94, 70), 'cast'),
    'needlegrey': ((88, 90, 92), (132, 134, 136), (188, 190, 192), 'metal'),
    'needleheel': ((60, 62, 66), (92, 94, 98), (134, 136, 140), 'metal'),
    'wristhide':  ((52, 30, 18), (93, 54, 32), (138, 88, 54), 'leather'),
    'wriststrap': ((34, 20, 14), (58, 36, 24), (90, 60, 40), 'leather'),
    'ivory':      ((184, 172, 148), (228, 218, 194), (250, 244, 226), 'cast'),
    'whiteband':  ((190, 190, 186), (232, 232, 226), (252, 252, 248), 'sand'),
    'sealdark':   ((40, 26, 18), (68, 46, 30), (100, 74, 50), 'cast'),
})


def _turn(p):
    """Built from behind: mirror front to back, so the worked face is the one the inventory shows (+z)."""
    p.els = [([a[0], a[1], round(16 - b[2], 3)], [b[0], b[1], round(16 - a[2], 3)], m, r) for a, b, m, r in p.els]


def emperors_blade():
    """The court dagger as the 2021-2024 films show it: a long, straight, very narrow blade of bright steel with a
    ridge, a small dark ring for a guard and a black turned grip. The marks along the ridge are the pack's own."""
    p = Prop('emperors_blade')
    p.box(7.4, -8, 7.4, 8.6, -7.2, 8.6, 'courtblack')                       # tip of the pommel
    p.box(7.1, -7.2, 7.1, 8.9, -6, 8.9, 'courtblack')                       # pommel
    p.box(6.7, -6, 6.7, 9.3, -5.4, 9.3, 'courtblack')                       # its collar
    for y0, y1, h in ((-5.4, -4.6, .7), (-4.6, -3.8, .95), (-3.8, -3.2, .65), (-3.2, -.6, 1.05),
                      (-.6, 0, .65), (0, 1, .9), (1, 1.8, .7)):              # turned grip, swelling in the middle
        p.box(8 - h, y0, 8 - h, 8 + h, y1, 8 + h, 'courtgrip' if h > .75 else 'courtblack')
    p.box(6.4, 1.8, 7, 9.6, 3.2, 9, 'courtblack')                           # ring, barely wider than the blade
    for y0, y1, h in ((3.2, 14, 1.05), (14, 17.4, .85), (17.4, 19.8, .62), (19.8, 21.6, .4), (21.6, 23, .18)):
        p.box(8 - h, y0, 7.8, 8 + h, y1, 8.2, 'courtbevel')                 # the two edges
        if h > .5:
            p.box(8 - h + .3, y0, 7.65, 8 + h - .3, y1, 8.35, 'courtsteel')  # bright flats
    p.box(7.86, 3.2, 7.52, 8.14, 18.6, 8.48, 'courtridge')                  # central ridge
    for z0, z1 in ((7.45, 7.69), (8.31, 8.55)):                             # own marks, on both faces
        for y in (4.8, 8.4):                                                # a bar between two dots
            p.box(7.3, y, z0 + .02, 8.7, y + .28, z1 - .02, 'courtink')
            for x in (7.35, 8.35):
                p.box(x, y + .65, z0 + .02, x + .3, y + .95, z1 - .02, 'courtink')
        p.box(7.62, 11.6, z0, 8.38, 12.36, z1, 'courtink', ('z', 45, (8, 11.98, 8)))
        p.box(7.78, 13.4, z0, 8.22, 13.84, z1, 'courtink', ('z', 45, (8, 13.62, 8)))
    shown(p, (20, -25, -45), ground=.45, fixed=(180, .65), third=((-10, -90, 0), (0, 2.5, .5), .66),
          first=((20, -90, 0), (1.1, 3, 1.1), .55))
    return p


def crysknife():
    """The free crysknife (dunemm:crysknife, a flat picture in that mod): one continuous ivory curve, no guard,
    a grip of the same tooth pierced with small holes, a notch at its root."""
    p = Prop('crysknife')
    p.ns = 'dunemm'
    n, base, top = 36, 3.0, 20.2
    for i in range(n):                                                      # thin slices: the curve has no steps
        t = i / n
        y0, y1 = base + (top - base) * t, base + (top - base) * (i + 1) / n
        mid = 8 - 3.6 * t * t                                               # the point sweeps back
        half = 1.2 * (1 - t ** 2.2) + .14
        e = .48 - .24 * t                                                   # thinner toward the point
        p.box(mid - half, y0, 8 - e, mid + half, y1, 8 + e, 'crysivory' if i > 2 else 'crysshade')
    p.box(6.85, 2.3, 7.45, 9.15, 3, 8.55, 'crysivory')                      # root of the blade
    p.box(7.3, 1.6, 7.45, 9.15, 2.3, 8.55, 'crysivory')                     # the notch
    p.box(6.95, -4.6, 7.35, 9.05, 1.6, 8.65, 'crysshade')                   # grip
    p.box(7.15, -6, 7.4, 9.3, -4.6, 8.6, 'crysivory')                       # butt, turned a little to the edge
    for i, y in enumerate((-4, -3, -2, -1, 0, .9)):
        for x in ((7.35, 8.3) if i % 2 == 0 else (7.85,)):
            for z in (7.25, 8.63):
                p.box(x, y, z, x + .34, y + .34, z + .12, 'cryshole')
    shown(p, (10, -15, -45), ground=.45, fixed=(180, .7), third=((-10, -90, 0), (0, 2.5, .5), .66),
          first=((20, -90, 0), (1.1, 3, 1.1), .58))
    return p


def bodkin():
    """A duel needle of three-sided section, a small ring, a flat heel held in a sprung wrist sheath."""
    p = Prop('bodkin')
    p.box(6, 0, 8.4, 10, 6, 9.4, 'wristhide')                               # back of the sheath, 4 x 6
    p.box(6, 0, 7.4, 7, 6, 8.4, 'wristhide')                                # the two lips of the channel
    p.box(9, 0, 7.4, 10, 6, 8.4, 'wristhide')
    p.box(7, 0, 7.45, 9, .8, 8.4, 'wriststrap')                             # floor
    for y in (.9, 4.3):                                                     # two straps around the arm
        p.box(5.3, y, 9.4, 10.7, y + 1, 10.1, 'wriststrap')
        p.box(5.3, y, 7.2, 6, y + 1, 9.4, 'wriststrap')
        p.box(10, y, 7.2, 10.7, y + 1, 9.4, 'wriststrap')
        p.box(10.7, y + .15, 8, 11.3, y + .85, 9, 'needlegrey')             # buckle
    p.box(7.35, 2, 7.7, 8.65, 5.6, 8.3, 'needleheel')                       # flat heel, 3 long, seen in the channel
    p.box(6.9, 4.9, 7.1, 7.5, 5.5, 7.6, 'needlegrey')                       # the spring that holds it
    p.box(7.3, 5.05, 7.2, 8.7, 5.35, 7.7, 'needlegrey')
    p.box(7.1, 5.6, 7.3, 8.9, 6.5, 8.7, 'needlegrey')                       # small ring
    for y0, y1, h in ((6.5, 12.5, .5), (12.5, 14.5, .34), (14.5, 15.9, .18)):
        p.box(8 - h, y0, 8 - h, 8 + h, y1, 8 + h, 'needlegrey', ('y', 45, (8, y0, 8)))
    _turn(p)
    shown(p, (20, -30, -45), ground=.45, fixed=(180, .8), third=((-10, -20, 0), (0, 3, .5), .6),
          first=((20, -20, 0), (1.1, 3, 1.1), .55))
    return p


def _disc(p, cx, cy, r, z0, z1, mat):
    """An upright round of three crossed slabs."""
    for a, b, d in ((1, .42, 0), (.8, .76, .02), (.42, 1, .04)):
        p.box(cx - r * a, cy - r * b, z0 + d, cx + r * a, cy + r * b, z1 - d, mat)


def arbiter_medallion():
    """Ivory disc set in gold, a slit down its middle, two scale pans on short chains, a white ribbon;
    a square seal cut on the back."""
    p = Prop('arbiter_medallion')
    _disc(p, 8, 7, 4.5, 7.5, 8.5, 'courtgold')                              # setting
    _disc(p, 8, 7, 3.5, 7.1, 8.9, 'ivory')                                  # ivory face, both sides
    p.box(7.7, 4.6, 6.9, 8.3, 9.4, 7.3, 'sealdark')                         # the slit
    p.box(6.4, 5.4, 8.8, 9.6, 8.6, 9.2, 'courtgold')                        # square seal on the back
    p.box(7, 6, 9.1, 9, 8, 9.35, 'sealdark')
    p.box(7.6, 6.6, 9.3, 8.4, 7.4, 9.5, 'courtgold')
    for x in (5.2, 10.8):                                                   # two pans on short chains
        p.box(x - .2, 1.4, 7.8, x + .2, 3.8, 8.2, 'courtgold')
        p.box(x - 1.3, .9, 7.3, x + 1.3, 1.4, 8.7, 'courtgold')
        p.box(x - .8, .4, 7.55, x + .8, .9, 8.45, 'courtgold')
    p.box(7.3, 11.3, 7.6, 8.7, 12.4, 8.4, 'courtgold')                      # loop
    p.box(5.6, 11.9, 7.75, 7.6, 17.2, 8.25, 'whiteband', ('z', 22.5, (7.6, 11.9, 8)))
    p.box(8.4, 11.9, 7.75, 10.4, 17.2, 8.25, 'whiteband', ('z', -22.5, (8.4, 11.9, 8)))
    p.box(7.2, 11.7, 7.7, 8.8, 12.6, 8.3, 'whiteband')
    _turn(p)
    # worn: the head slot, brought down on the chest (the front of the model looks ahead)
    shown(p, (10, -18, 0), ground=.4, fixed=(180, .75), third=((0, 0, 0), (0, 1.5, 1), .42),
          first=((0, -10, 0), (1.1, 3, 1.1), .45), head=((0, 180, 0), (0, -14.6, -3.9), .7))
    return p


PROPS = (emperors_blade, bodkin, arbiter_medallion, crysknife)
REFS = {'emperors_blade': 'armes/emperors_blade', 'bodkin': 'armes/bodkin', 'crysknife': 'armes/crysknife',
        'arbiter_medallion': 'objets/judge_of_change'}


def beside(out, props, refs):
    """Put the private reference board of each prop on the left of its row (preview only, never an asset)."""
    s = Image.open(out)
    W, H = 600, s.height // len(props)
    full = Image.new('RGB', (W + s.width, s.height), (30, 30, 30))
    full.paste(s, (W, 0))
    for i, p in enumerate(props):
        f = Path(refs) / REFS[p.name] / 'planche.jpg'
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
            tile(m).save(tex / f'{m}.png', optimize=True)
        for p in props:
            f = ASSETS.parent / getattr(p, 'ns', 'dune') / f'models/item/{p.name}.json'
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
