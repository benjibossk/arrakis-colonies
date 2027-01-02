#!/usr/bin/env python3
"""Desert gear as real 3D item models: thumper, literjon, maker hook, shield belt, coins, data slates...

Every model is a vanilla JSON element model with its own small atlas. Shapes and
textures are drawn by this script (nothing copied from any mod or picture).
Output: server/kubejs/assets/{dune,dunemm}/{models,textures}/...

Usage:  python tools/objets_dune.py [--preview FILE] [--only a,b]
"""
import argparse
import json
import math
import random
import zlib
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'server/kubejs/assets'
MOD_ASSETS = ROOT / 'mods-src/dune-worms/src/main/resources/assets'   # drawn by the worm mod itself
DENS = 2          # texels per model unit
FACES = ('north', 'south', 'east', 'west', 'up', 'down')

# material: shadow, base, light, grain ('metal' brushed, 'cast' mottled, 'rib' rings, 'cloth', 'wood', 'glow')
MAT = {
    'black':  ((24, 24, 27), (42, 42, 45), (74, 74, 78), 'cast'),
    'rib':    ((20, 20, 22), (48, 47, 48), (80, 79, 80), 'rib'),
    'gun':    ((44, 45, 50), (74, 76, 82), (118, 120, 126), 'metal'),
    'steel':  ((92, 95, 102), (142, 146, 152), (198, 201, 204), 'metal'),
    'pale':   ((138, 138, 134), (184, 184, 178), (222, 222, 214), 'metal'),
    'plast':  ((74, 86, 102), (122, 138, 156), (188, 202, 214), 'metal'),
    'bronze': ((86, 52, 28), (148, 94, 50), (208, 150, 88), 'metal'),
    'gold':   ((122, 80, 22), (196, 142, 44), (246, 208, 104), 'metal'),
    'bone':   ((150, 134, 106), (204, 190, 160), (238, 228, 204), 'cast'),
    'hide':   ((52, 38, 28), (92, 68, 48), (132, 102, 74), 'cloth'),
    'sail':   ((96, 70, 46), (158, 118, 78), (200, 160, 112), 'cloth'),
    'canvas': ((92, 74, 52), (146, 120, 86), (188, 162, 122), 'cloth'),
    'orange': ((130, 56, 18), (196, 98, 34), (238, 152, 72), 'cast'),
    'red':    ((86, 18, 18), (148, 32, 28), (202, 66, 50), 'cast'),
    'spice':  ((150, 58, 14), (226, 112, 26), (255, 188, 86), 'glow'),
    'blue':   ((34, 88, 170), (84, 164, 240), (206, 238, 255), 'glow'),
    'water':  ((28, 74, 108), (58, 128, 164), (142, 206, 224), 'glow'),
    'shell':  ((34, 32, 32), (74, 70, 68), (150, 134, 120), 'shell'),
    'shelld': ((22, 21, 21), (46, 44, 43), (84, 78, 74), 'shell'),
    'pack':   ((38, 38, 39), (70, 71, 73), (122, 123, 126), 'cloth'),
    'packd':  ((22, 22, 23), (44, 44, 46), (84, 85, 88), 'cloth'),
    'ruby':   ((140, 14, 10), (232, 44, 28), (255, 164, 120), 'glow'),
}


def lerp(a, b, t):
    return tuple(int(round(x + (y - x) * t)) for x, y in zip(a, b))


def swatch(mat, w, h, face, seed):
    """One face, lit from the top left, with a bright upper edge and a dark lower one."""
    dark, base, light, grain = MAT[mat]
    r = random.Random(seed)
    im = Image.new('RGBA', (w, h))
    px = im.load()
    streak = [r.uniform(-1, 1) for _ in range(max(w, h))]
    for y in range(h):
        for x in range(w):
            t = 0.12 * (1 - 2 * (y + .5) / h) + 0.05 * (1 - 2 * (x + .5) / w)
            if grain == 'metal':
                t += 0.09 * streak[x if h >= w else y]
            elif grain == 'cast':
                t += 0.10 * math.sin(x * 1.7 + streak[y % len(streak)] * 2) * math.cos(y * 1.3)
            elif grain == 'rib':
                t += 0.34 if y % 3 == 0 else (-0.42 if y % 3 == 2 else 0)
            elif grain == 'cloth':
                t += 0.10 if (x + y) % 2 else -0.08
            elif grain == 'shell':      # ribbed skin: grooves along the plate, dust on the crest
                t += 0.16 * streak[y if w >= h else x] + (.12 if (y if w >= h else x) % 2 else -.12)
            elif grain == 'glow':
                t += 0.75 * (1 - math.hypot((x + .5) / w * 2 - 1, (y + .5) / h * 2 - 1)) - .15
            if grain != 'glow' and min(w, h) >= 3:
                if y == 0 or (x == 0 and face not in ('up', 'down')):
                    t += .30
                if y == h - 1 or x == w - 1:
                    t -= .34
            t = max(-1, min(1, t))
            px[x, y] = (lerp(base, light, t) if t > 0 else lerp(base, dark, -t)) + (255,)
    return im


class Model:
    """Boxes in model units (16 = one block), each face painted into a private atlas."""

    def __init__(self, name, ns='dune', kind='item', size=64):
        self.name, self.ns, self.kind, self.size = name, ns, kind, size
        self.atlas = Image.new('RGBA', (size, size))
        self.x = self.y = self.row = 0
        self.known = {}
        self.elements = []
        self.display = {}

    def slot(self, im):
        key = (im.size, zlib.crc32(im.tobytes()))
        if key not in self.known:
            w, h = im.size
            if self.x + w > self.size:
                self.x, self.y, self.row = 0, self.y + self.row, 0
            assert self.y + h <= self.size, f'{self.name}: atlas full'
            self.atlas.paste(im, (self.x, self.y))
            self.known[key] = (self.x, self.y)
            self.x += w
            self.row = max(self.row, h)
        x, y = self.known[key]
        k = 16 / self.size
        return [round(v * k, 4) for v in (x, y, x + im.width, y + im.height)]

    def box(self, a, b, mat, rot=None, paint=None, skip=(), dens=None):
        """paint: {face: function(ImageDraw, w, h)}; rot: (axis, angle, origin)."""
        lo = [min(p, q) for p, q in zip(a, b)]
        hi = [max(p, q) for p, q in zip(a, b)]
        w, h, d = (q - p for p, q in zip(lo, hi))
        dim = dict(north=(w, h), south=(w, h), east=(d, h), west=(d, h), up=(w, d), down=(w, d))
        k = dens or DENS
        el = {'from': [round(v, 3) for v in lo], 'to': [round(v, 3) for v in hi]}
        if rot:
            el['rotation'] = {'angle': rot[1], 'axis': rot[0], 'origin': [round(v, 3) for v in rot[2]]}
        el['faces'] = {}
        for f in FACES:
            if f in skip:
                continue
            fw, fh = (max(1, min(48, int(round(v * k)))) for v in dim[f])
            im = swatch(mat, fw, fh, f, zlib.crc32(f'{mat}{fw}{fh}'.encode()))
            if paint and f in paint:
                paint[f](ImageDraw.Draw(im), fw, fh)
            el['faces'][f] = {'uv': self.slot(im), 'texture': '#0'}
            if self.kind == 'block' and not rot:
                i, v = dict(north=(2, 0), south=(2, 16), east=(0, 16), west=(0, 0), up=(1, 16), down=(1, 0))[f]
                if (hi if v else lo)[i] == v:
                    el['faces'][f]['cullface'] = f
        self.elements.append(el)
        return el

    def drum(self, c, r, y0, y1, mat, axis='y', sides=8, paint=None):
        """Round body: overlapping boxes turned by 45 (8 sides) or 22.5 degrees (16 sides)."""
        n = sides // 4
        s = r * math.tan(math.pi / sides)
        turns = [(0, 0), (0, 1), (45, 0), (45, 1)] if n == 2 else \
            [(a, q) for a in (0, 22.5, 45, -22.5) for q in (0, 1)]
        for i, (ang, q) in enumerate(turns):
            e = i * .012            # caps never share a plane
            u, v = (r, s) if q else (s, r)
            lo, hi = [-u, y0 - e, -v], [u, y1 + e, v]
            if axis == 'x':
                lo, hi = [y0 - e, -u, -v], [y1 + e, u, v]
            elif axis == 'z':
                lo, hi = [-u, -v, y0 - e], [u, v, y1 + e]
            org = [c[0], c[1], c[2]]
            org['xyz'.index(axis)] = 0 if len(c) == 3 else c['xyz'.index(axis)]
            lo = [p + o for p, o in zip(lo, org)]
            hi = [p + o for p, o in zip(hi, org)]
            self.box(lo, hi, mat, (axis, ang, org) if ang else None, paint)

    def rod(self, p, q, t, mat, plane='x', w=None):
        """Square bar from p to q in the plane normal to `plane`, on a multiple of 22.5 degrees."""
        w = t if w is None else w
        i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[plane]
        k = 'xyz'.index(plane)
        L = math.hypot(q[i] - p[i], q[j] - p[j])
        ang = math.degrees(math.atan2(q[j] - p[j], q[i] - p[i])) % 180
        ang = round(ang / 22.5) * 22.5
        ang = ang - 180 if ang > 135 else ang
        along = i
        if ang > 45:
            along, ang = j, ang - 90
        m = [(a + b) / 2 for a, b in zip(p, q)]
        lo, hi = m[:], m[:]
        for ax, half in ((along, L / 2), (i + j - along, t / 2), (k, w / 2)):
            lo[ax] -= half
            hi[ax] += half
        self.box(lo, hi, mat, (plane, ang, m) if ang else None)

    def ring(self, c, r, t, w, mat, plane='z', n=16):
        """Hoop of n bars around c."""
        i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[plane]
        half = r * math.tan(math.pi / n) + t * .18
        for k in range(n):
            a = 2 * math.pi * k / n
            m = list(c)
            m[i] += r * math.cos(a)
            m[j] += r * math.sin(a)
            p, q = m[:], m[:]
            p[i] += half * math.sin(a)
            p[j] -= half * math.cos(a)
            q[i] -= half * math.sin(a)
            q[j] += half * math.cos(a)
            self.rod(p, q, t, mat, plane, w - (k % 2) * .03)

    def save(self):
        for el in self.elements:
            assert all(-16 <= v <= 32 for v in el['from'] + el['to']), (self.name, el)
        base = (MOD_ASSETS if self.ns == 'dune_worms' else ASSETS) / self.ns
        tex = base / f'textures/{self.kind}/obj/{self.name}.png'      # the flat icons stay available
        tex.parent.mkdir(parents=True, exist_ok=True)
        self.atlas.save(tex, optimize=True)
        ref = f'{self.ns}:{self.kind}/obj/{self.name}'
        out = {'textures': {'0': ref, 'particle': ref}, 'elements': self.elements}
        if self.kind == 'block':
            out = {'parent': 'minecraft:block/block', **out}
            if self.display:
                out['display'] = self.display
                out['ambientocclusion'] = False  # wider than its block: no smooth shading from the ground around
        else:
            out['display'] = self.display
        f = base / f'models/{self.kind}/{self.name}.json'
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(json.dumps(out, separators=(',', ':')) + '\n', encoding='utf-8', newline='\n')


# ------------------------------------------------------------------ how the item is held

def show(m, gui, scale, shift=(0, 0, 0), hand='object', size=.5):
    d = {'gui': {'rotation': list(gui), 'translation': list(shift), 'scale': [scale] * 3},
         'ground': {'translation': [0, 3, 0], 'scale': [size] * 3},
         'fixed': {'rotation': [0, 180, 0], 'scale': [min(1, scale)] * 3},
         'head': {'translation': [0, 13, 0], 'scale': [.6] * 3}}
    if hand == 'staff':        # long axis along +Y, carried forward like a blade
        for side in ('right', 'left'):
            d[f'thirdperson_{side}hand'] = {'rotation': [0, -90 if side == 'right' else 90, 10 if side == 'right' else -10],
                                            'translation': [0, 5, .5], 'scale': [size * 1.7] * 3}
            d[f'firstperson_{side}hand'] = {'rotation': [0, -90 if side == 'right' else 90, 18 if side == 'right' else -18],
                                            'translation': [1.1, 3.6, 1.1], 'scale': [size * 1.25] * 3}
    else:
        for side in ('right', 'left'):
            d[f'thirdperson_{side}hand'] = {'rotation': [75, 45, 0], 'translation': [0, 2.5, 0], 'scale': [size * .8] * 3}
            d[f'firstperson_{side}hand'] = {'rotation': [0, 45 if side == 'right' else 225, 0], 'translation': [0, 1.5, 0],
                                            'scale': [size * .9] * 3}
    m.display = d


# ------------------------------------------------------------------ objects

def thumper():
    m = Model('thumper', size=128)
    c = (8, 0, 8)
    m.drum(c, .45, -9, 3, 'gun')                         # spike
    m.drum(c, .75, -4.6, -3.8, 'black')
    m.drum(c, .28, -11, -9, 'steel')
    m.drum(c, 1.5, 2, 5.2, 'rib')                        # ribbed foot
    m.drum(c, 2.1, 5, 6.2, 'black')
    m.drum(c, 2.75, 6.2, 14.2, 'black', sides=16, paint={
        'north': lambda d, w, h: d.line((0, h * 2 // 3, w, h * 2 // 3), (22, 22, 24, 255))})
    m.drum(c, 2.4, 14.2, 15.2, 'gun')
    m.drum(c, 2.6, 15.2, 16.1, 'pale', sides=16)         # light ring
    m.drum(c, 2.1, 16.1, 17.2, 'black')
    m.drum(c, 1.1, 17.2, 19.6, 'gun')                    # striker
    m.drum(c, 2.3, 19.6, 21.6, 'rib')
    m.drum(c, 1.7, 21.6, 22.2, 'black')
    for s in (-1, 1):                                    # folded legs
        m.box((8 + s * 2.6, 7.4, 7.4), (8 + s * 3.5, 9.4, 8.6), 'gun')
        m.rod((8 + s * 3.1, 8.6, 8), (8 + s * 5.6, 2.6, 8), .45, 'gun', 'z')
        m.box((7.4, 8.4, 8 + s * 2.5), (8.6, 12.4, 8 + s * 3.05), 'gun')
    m.box((7.6, 11.2, 4.85), (8.4, 11.9, 5.05), 'ruby')
    show(m, (18, 200, -40), .60, (1.5, 1.7, 0), 'staff', .5)
    return m


def literjon():
    m = Model('literjon', size=128)
    c = (8, 0, 8)
    m.drum(c, 3.3, 1, 2.4, 'gun', sides=16)
    m.drum(c, 3.1, 2.4, 11.6, 'pale', sides=16)
    m.drum(c, 3.35, 3.0, 3.6, 'steel', sides=16)
    m.drum(c, 3.3, 11.6, 13, 'gun', sides=16)
    m.drum(c, 2.3, 13, 13.8, 'black')
    m.drum(c, 1.5, 13.8, 15.4, 'rib')
    m.box((6.1, 4.2, 4.55), (9.9, 11, 5.2), 'gun')       # gauge plate
    m.box((7.2, 4.9, 4.4), (8.8, 10.3, 4.7), 'water', paint={
        'north': lambda d, w, h: [d.point((0, y), (222, 240, 244, 255)) for y in range(1, h, 3)]})
    for y in (5.2, 9.8):                                 # carrying loop
        m.box((11, y - .4, 7.4), (12.6, y + .5, 8.6), 'gun')
    m.box((12.2, 4.8, 7.3), (12.9, 10.3, 8.7), 'hide')
    show(m, (16, 205, -28), .98, (0, 0, 0), 'object', .55)
    return m


def hook_head(m, y):
    """Round ringed head at height y with two thin claws, one long and one short, curling back to the grip."""
    for steps, t0 in (((67.5, 1.8), (90, 2.0), (112.5, 2.0), (135, 1.8), (157.5, 1.5)), .8), \
                     (((-67.5, 1.4), (-90, 1.4), (-112.5, 1.4), (-135, 1.2)), .7):
        p, n = [8, y, 8], len(steps)
        for i, (ang, L) in enumerate(steps):
            a, t = math.radians(ang), t0 * (1 - .72 * i / (n - 1))
            q = [8, p[1] + L * math.cos(a), p[2] + L * math.sin(a)]
            m.rod(p, [8, q[1] + .12 * math.cos(a), q[2] + .12 * math.sin(a)], t, 'black' if i < n - 1 else 'steel', 'x', w=t * .8)
            p = q
    for r, out, mat in ((1.15, .62, 'black'), (.95, .78, 'pale'), (.72, .9, 'gun'), (.5, 1.05, 'pale'), (.26, 1.3, 'steel')):
        m.drum((8, y, 8), r, 8 - out, 8 + out, mat, 'x', 8)


def maker_hook():
    """Slim telescopic staff, ringed head with two curved claws, wrist strap at the butt."""
    m = Model('maker_hook', size=128)
    c = (8, 0, 8)
    m.drum(c, .34, 5, 15.6, 'gun')                       # inner tube
    m.drum(c, .5, -1.5, 8.5, 'black')                    # outer tube
    m.drum(c, .62, 8, 8.7, 'steel')                      # sliding collar
    m.drum(c, .66, -7.5, -1.2, 'rib')                    # grip
    m.drum(c, .78, -1.5, -.9, 'pale')
    m.drum(c, .85, -8.6, -7.4, 'steel')                  # butt
    m.drum(c, .5, -9.1, -8.5, 'gun')
    p = [8, -8.2, 8.7]                                   # wrist strap
    for ang, L in ((112.5, 1.2), (157.5, 2.2), (180, 2), (-135, 1.4), (-22.5, 2.2), (0, 2.2)):
        a = math.radians(ang)
        q = [8, p[1] + L * math.cos(a), p[2] + L * math.sin(a)]
        m.rod(p, q, .22, 'black', 'x', w=.6)
        p = q
    hook_head(m, 16.2)
    show(m, (0, 62, 38), .47, (0, 0, 0), 'staff', .5)
    return m


def hook_head_item():
    """What flies at the end of the cable and stays planted in the worm (drawn by the worm mod)."""
    m = Model('hook_head', ns='dune_worms', size=64)
    m.drum((8, 0, 8), .4, 3.2, 8, 'gun')
    m.drum((8, 0, 8), .55, 2.6, 3.4, 'steel')
    hook_head(m, 8)
    show(m, (0, 62, 0), .9)
    return m


def ride_sail():
    """Fremen ejection sail: a cloth canopy in square panels over ribs, its lines meeting at the harness."""
    m = Model('ride_sail', ns='dune_worms', size=256)
    for x0, x1, y in ((-15, -8.6, 24.2), (-8.8, -1.2, 26.6), (-1.4, 8, 27.6)):
        for a, b in ((x0, x1), (16 - x1, 16 - x0)):
            for z0, z1, dy in ((-4, 1.2, -1.2), (1, 8, 0), (7.8, 15, 0), (14.8, 20, -1.2)):
                m.box((a, y + dy, z0), (b, y + dy + .5, z1), 'sail')
            for z in (-4, 7.7, 19.4):                    # ribs under the cloth
                m.box((a, y - (.5 if z == 7.7 else 1.7), z), (b, y + (0 if z == 7.7 else -1.2), z + .6), 'black')
    for s in (-1, 1):                                    # steps between the panels
        for x, y in ((8.7, 24.2), (16.6, 0)):
            if y:
                m.box((8 + s * 16.7, y + .5, -2), (8 + s * 17.1, y + 2.5, 18), 'sail')
        m.box((8 + s * 9.3, 26.8, -2), (8 + s * 9.7, 27.8, 18), 'sail')
    for sx in (-1, 1):                                   # lines
        for x, y in ((20, 24), (13, 26)):
            n = 3                                        # in pieces: a model box cannot be longer than 48
            for i in range(n):
                u, v = (1.5 + (x - 1.5) * k / n for k in (i, i + 1))
                m.rod([8 + sx * u, y + u - x, 8], [8 + sx * v, y + v - x, 8], .25, 'black', 'z')
    show(m, (20, 35, 0), .35)
    return m


def plasteel_sheet():
    m = Model('plasteel_sheet', size=128)

    def top(d, w, h):
        dk, lt = (84, 98, 116, 255), (214, 226, 234, 255)
        d.rectangle((3, 3, w - 4, h - 4), outline=dk)
        for y in range(7, h - 7, 4):
            d.line((6, y, w - 7, y), dk)
            d.line((6, y + 1, w - 7, y + 1), lt)
        for x in (1, w - 2):
            for y in (1, h - 2):
                d.point((x, y), (54, 64, 78, 255))
    for i, (dx, dz) in enumerate(((0, 0), (.8, -.5), (-.4, .4))):
        y = 4.6 + i * 2.1
        m.box((2 + dx, y, 3 + dz), (14 + dx, y + 1.3, 13 + dz), 'plast', paint={'up': top})
        m.box((3.2 + dx, y + .15, 2.2 + dz), (12.8 + dx, y + 1.15, 13.8 + dz), 'plast')
        m.box((1.2 + dx, y + .15, 4.4 + dz), (14.8 + dx, y + 1.15, 11.6 + dz), 'plast')
        if i < 2:
            m.box((4 + dx, y + 1.3, 5 + dz), (12 + dx, y + 2.1, 11 + dz), 'black')
    show(m, (32, 215, 0), .92, (0, .6, 0), 'object', .5)
    return m


def holtzman_shield():
    m = Model('holtzman_shield', size=128)
    c = (8, 8, 0)
    m.drum(c, 4.4, 6.4, 8.2, 'black', 'z', 16)
    m.drum(c, 3.7, 5.7, 6.5, 'gun', 'z', 16)
    m.ring((8, 8, 5.6), 3.2, .7, .9, 'steel')
    m.drum(c, 2.3, 5.2, 5.9, 'black', 'z')
    m.drum(c, 1.65, 4.7, 5.4, 'blue', 'z')
    for k in range(4):                                   # emitters
        a = math.radians(45 + 90 * k)
        x, y = 8 + 3.95 * math.cos(a), 8 + 3.95 * math.sin(a)
        m.box((x - .75, y - .75, 5.3), (x + .75, y + .75, 6.9), 'steel')
        m.box((x - .4, y - .4, 5.1), (x + .4, y + .4, 5.4), 'blue')
    for s in (-1, 1):                                    # belt running back around the waist
        m.box((8 + s * 3.6, 5.9, 6.7), (8 + s * 6.2, 10.1, 7.9), 'gun')
        m.box((8 + s * 6, 6.3, 6.9), (8 + s * 8.4, 9.7, 7.9), 'hide', ('y', s * 22.5, (8 + s * 6, 8, 7.4)))
        m.box((8 + s * 7.6, 6.3, 8), (8 + s * 8.5, 9.7, 12), 'hide')
        m.box((8 + s * 7.4, 6, 9.2), (8 + s * 8.8, 10, 10.8), 'gun')
    m.box((.3, 6.3, 12), (15.7, 9.7, 12.9), 'hide')
    show(m, (14, 158, 0), .80, (0, 0, 0), 'object', .55)
    m.display['fixed']['rotation'] = [0, 0, 0]
    return m


def water_ring():
    m = Model('water_ring', size=64)
    m.ring((8, 8.6, 8), 5.2, 1.15, 1.7, 'bronze')
    m.ring((8, 8.6, 8), 4.55, .3, 2.0, 'gold')
    for k in range(8):                                   # measure marks
        a = math.radians(45 * k)
        x, y = 8 + 5.55 * math.cos(a), 8.6 + 5.55 * math.sin(a)
        m.box((x - .35, y - .35, 6.95), (x + .35, y + .35, 9.05), 'water' if k % 2 else 'gold')
    m.box((7, 2.1, 7), (9, 3.6, 9), 'gold')              # sealed drop
    m.drum((8, 0, 8), .8, .8, 2.2, 'water')
    show(m, (12, 150, 12), 1.08, (0, 0, 0), 'object', .45)
    return m


def contraband_crate():
    m = Model('contraband_crate', size=128)

    def plank(d, w, h):
        for y in (h // 3, 2 * h // 3):
            d.line((0, y, w, y), (62, 48, 34, 255))
            d.line((0, y + 1, w, y + 1), (176, 150, 112, 255))
    sides = {f: plank for f in ('north', 'south', 'east', 'west')}
    m.box((2, 1.6, 3), (14, 9.4, 13), 'canvas', paint=sides)
    m.box((1.5, .8, 2.5), (14.5, 2, 13.5), 'gun')
    m.box((1.6, 9.4, 2.6), (14.4, 11.4, 13.4), 'gun')
    m.box((2.6, 11.4, 3.6), (13.4, 12, 12.4), 'black')
    for x in (1.4, 12.6):
        for z in (2.4, 11.6):
            m.box((x, 1.2, z), (x + 2, 10.4, z + 2), 'steel')
    for x in (4.4, 10):                                  # straps
        m.box((x, .7, 2.2), (x + 1.6, 12.2, 13.8), 'hide')
        m.box((x - .2, 8, 1.8), (x + 1.8, 9.6, 2.6), 'bronze')
    m.box((6.6, 7.2, 2), (9.4, 10.6, 2.9), 'gun')        # lock and wax seal
    m.drum((8, 6.4, 0), 1.35, 2.2, 3, 'red', 'z')
    m.box((7.6, 6, 2), (8.4, 6.8, 2.3), 'ruby')
    for z, s in ((6, 1), (10, 1)):
        m.box((14, 5.4, z - .4), (15.3, 6.2, z + .4), 'gun')
        m.box((.7, 5.4, z - .4), (2, 6.2, z + .4), 'gun')
    m.box((14.9, 4.8, 5.6), (15.5, 5.6, 10.4), 'gun')
    m.box((.5, 4.8, 5.6), (1.1, 5.6, 10.4), 'gun')
    show(m, (28, 212, 0), .86, (0, .8, 0), 'object', .55)
    return m


def solari():
    m = Model('solari', size=128)

    def coin(c, axis='y'):
        i = 'xyz'.index(axis)
        a = [c[0], c[1], c[2]]
        a[i] = 0
        y = c[i]
        m.drum(a, 3.3, y, y + .9, 'gold', axis, 16)
        m.drum(a, 2.5, y - .12, y + 1.02, 'bronze', axis, 16)
        m.drum(a, 2.1, y - .2, y + 1.1, 'gold', axis, 8)
    for k, (dx, dz) in enumerate(((0, 0), (.35, -.2), (-.2, .3), (.15, .1))):
        coin((10.2 + dx, 2 + k * 1.12, 9 + dz))
    coin((4.6, 2, 10.6))
    coin((5.4, 3.12, 10.2))
    a = [6.4, 6.6, 0]
    m.drum(a, 4.3, 3.6, 4.7, 'gold', 'z', 16)            # one coin standing in front
    m.ring((6.4, 6.6, 3.6), 3.75, .6, .5, 'gold')
    m.drum(a, 3.2, 3.45, 3.62, 'bronze', 'z', 16)
    for ang in (0, 45, 90, 135):                         # sun of the Imperium
        t = math.radians(ang)
        m.rod((6.4 - 2.3 * math.cos(t), 6.6 - 2.3 * math.sin(t), 3.3),
              (6.4 + 2.3 * math.cos(t), 6.6 + 2.3 * math.sin(t), 3.3), .62, 'gold', 'z', w=.4)
    m.drum(a, 1.15, 2.95, 3.4, 'gold', 'z')
    show(m, (24, 202, 0), 1.02, (0, .4, 0), 'object', .45)
    return m


BLUEPRINTS = {
    # drawn as lines and polygons on a 40 x 28 screen
    'ornithopter': ((98, 176, 236), lambda d, c: (
        d.polygon([(20, 3), (22, 7), (22, 17), (21, 25), (19, 25), (18, 17), (18, 7)], fill=c),
        [d.line([(20 + s * 2, 9 + k), (20 + s * 17, 5 + k * 5)], fill=c, width=1) for s in (-1, 1) for k in (0, 1, 2)],
        [d.line([(20 + s * 1, 23), (20 + s * 4, 26)], fill=c) for s in (-1, 1)])),
    'harvester': ((240, 158, 74), lambda d, c: (
        d.polygon([(5, 17), (8, 9), (14, 7), (28, 7), (33, 10), (36, 17)], outline=c),
        d.rectangle((14, 10, 26, 14), fill=c), d.line((28, 7, 28, 3), fill=c), d.line((24, 7, 24, 4), fill=c),
        [d.rectangle((x, 19, x + 7, 23), outline=c) for x in (5, 16, 27)], d.line((2, 21, 5, 17), fill=c))),
    'carryall': ((176, 196, 206), lambda d, c: (
        d.polygon([(14, 10), (26, 10), (29, 14), (26, 18), (14, 18), (11, 14)], fill=c),
        [d.ellipse((x - 4, y - 4, x + 4, y + 4), outline=c) for x in (6, 34) for y in (7, 21)],
        [d.line((x, y, 20 + (-6 if x < 20 else 6), 14), fill=c) for x in (6, 34) for y in (7, 21)])),
    'guild': ((190, 132, 240), lambda d, c: (
        d.rounded_rectangle((3, 8, 36, 20), 5, outline=c), d.ellipse((29, 8, 37, 20), outline=c),
        d.ellipse((31, 11, 35, 17), fill=c), [d.line((x, 8, x, 20), fill=c) for x in (10, 17, 24)])),
    # the shuttle, seen from the side: round nose, tail fin, two lifts below
    'shuttle': ((120, 214, 255), lambda d, c: (
        d.polygon([(3, 17), (6, 11), (13, 8), (31, 8), (36, 12), (36, 17)], outline=c), d.polygon([(28, 8), (34, 2), (36, 2), (35, 9)], fill=c),
        d.rectangle((8, 11, 13, 13), fill=c), [d.rectangle((x, 11, x + 2, 13), fill=c) for x in (18, 23, 28)],
        d.rectangle((9, 18, 15, 20), outline=c), d.rectangle((25, 18, 31, 20), outline=c),
        d.line((10, 23, 14, 23), fill=c), d.line((26, 23, 30, 23), fill=c))),
    # the rare plans in three fragments (dune_plans.js)
    'accumulator': ((236, 212, 84), lambda d, c: (
        [d.rectangle((x, 8, x + 7, 23), outline=c) for x in (5, 16, 27)], [d.rectangle((x + 2, 5, x + 5, 8), fill=c) for x in (5, 16, 27)],
        d.line((8, 3, 31, 3), fill=c), [d.line((x + 3, 3, x + 3, 5), fill=c) for x in (5, 16, 27)],
        [d.rectangle((x + 2, y, x + 5, y + 1), fill=c) for x in (5, 16, 27) for y in (12, 16, 20)])),
    'interface': ((98, 230, 208), lambda d, c: (
        d.rectangle((3, 7, 14, 21), outline=c), d.rectangle((26, 7, 37, 21), outline=c), d.rectangle((14, 11, 17, 17), fill=c),
        d.rectangle((23, 11, 26, 17), fill=c), d.line([(21, 9), (19, 14), (21, 14), (19, 19)], fill=c), d.ellipse((6, 11, 11, 16), outline=c))),
    'quickfiring': ((240, 120, 96), lambda d, c: (
        d.rectangle((3, 10, 24, 18), outline=c), d.rectangle((24, 7, 31, 21), fill=c), d.line((31, 9, 37, 5), fill=c, width=2),
        d.line((3, 14, 22, 14), fill=c), d.ellipse((12, 19, 20, 27), outline=c), d.ellipse((15, 22, 17, 24), fill=c))),
    'loader': ((228, 172, 96), lambda d, c: (
        d.rectangle((25, 8, 37, 20), outline=c), d.line((3, 14, 20, 14), fill=c, width=2), d.rectangle((14, 10, 20, 18), fill=c),
        d.line([(28, 11), (34, 14), (28, 17)], fill=c), d.rectangle((3, 22, 24, 24), outline=c), [d.point((x, 23), c) for x in (6, 11, 16, 21)])),
    'fuze': ((232, 96, 140), lambda d, c: (
        d.polygon([(20, 3), (25, 13), (25, 23), (15, 23), (15, 13)], outline=c), d.line((15, 13, 25, 13), fill=c), d.rectangle((18, 16, 22, 20), fill=c),
        [d.arc((20 - r, 6 - r + 4, 20 + r, 6 + r + 4), 200, 340, fill=c) for r in (12, 16)])),
    'manta': ((120, 150, 240), lambda d, c: (
        d.polygon([(20, 5), (25, 10), (38, 17), (27, 17), (20, 21), (13, 17), (2, 17), (15, 10)], fill=c), d.line((20, 21, 20, 27), fill=c),
        d.line((20, 7, 20, 14), fill=(16, 26, 38, 255)))),
    'worm_tractor': ((214, 180, 110), lambda d, c: (
        d.rectangle((3, 12, 17, 19), outline=c), [d.ellipse((x, 18, x + 5, 23), outline=c) for x in (3, 8, 13)], d.line((17, 15, 25, 15), fill=c),
        d.arc((22, 5, 38, 23), 90, 270, fill=c, width=2), d.ellipse((29, 9, 38, 19), outline=c), d.ellipse((32, 12, 35, 16), fill=c))),
    'troop_transport': ((150, 214, 130), lambda d, c: (
        d.polygon([(3, 9), (31, 9), (37, 14), (31, 19), (3, 19)], outline=c), d.rectangle((3, 5, 8, 9), fill=c), d.rectangle((3, 19, 8, 23), fill=c),
        [(d.ellipse((x, 11, x + 2, 13), fill=c), d.line((x + 1, 13, x + 1, 17), fill=c)) for x in (8, 13, 18, 23)])),
    'suspsled': ((150, 214, 130), lambda d, c: (
        d.polygon([(2, 13), (10, 9), (28, 9), (38, 14), (28, 18), (10, 18), (2, 13)], outline=c),
        [(d.ellipse((x, 6, x + 2, 8), fill=c), d.line((x + 1, 8, x + 1, 13), fill=c)) for x in (12, 18, 24)],
        [d.ellipse((x, 21, x + 6, 24), outline=c) for x in (7, 17, 27)])),
    'suspscarab': ((214, 176, 110), lambda d, c: (
        d.polygon([(3, 17), (4, 14), (9, 12), (13, 7), (27, 7), (32, 12), (37, 14), (37, 17), (33, 19), (7, 19), (3, 17)], outline=c),
        d.line((14, 9, 26, 9, 29, 12, 12, 12, 14, 9), fill=c), d.line((19, 4, 19, 6), fill=c),
        [d.ellipse((x, 21, x + 9, 24), outline=c) for x in (7, 24)])),
    'groundcar': ((214, 196, 150), lambda d, c: (
        d.polygon([(2, 15), (4, 7), (25, 7), (31, 11), (38, 15), (36, 18), (4, 18), (2, 15)], outline=c),
        d.polygon([(25, 9), (30, 12), (25, 12)], fill=c), d.rectangle((7, 10, 14, 12), fill=c),
        [d.ellipse((x, 21, x + 8, 24), outline=c) for x in (6, 24)])),
    'suspshuttle': ((150, 196, 226), lambda d, c: (
        d.polygon([(2, 8), (8, 9), (27, 7), (34, 11), (38, 15), (33, 18), (12, 18), (2, 12), (2, 8)], outline=c),
        d.polygon([(28, 9), (33, 12), (28, 12)], fill=c), [d.rectangle((x, 11, x + 2, 13), fill=c) for x in (11, 15, 19, 23)],
        [d.ellipse((x, 21, x + 9, 24), outline=c) for x in (11, 23)])),
    'suspspotter': ((236, 168, 104), lambda d, c: (
        d.ellipse((4, 4, 18, 18), outline=c), d.line((11, 5, 11, 17), fill=c), d.line((5, 11, 17, 11), fill=c),
        d.polygon([(18, 9), (28, 7), (36, 13), (30, 17), (18, 15)], outline=c), d.polygon([(28, 9), (33, 13), (28, 13)], fill=c),
        d.line([(22, 16), (19, 24)], fill=c), d.line([(28, 17), (31, 24)], fill=c))),
}


def schematic(kind):
    m = Model('schematic_' + kind, size=128)
    col, art = BLUEPRINTS[kind]

    def screen(d, w, h):
        d.rectangle((0, 0, w, h), fill=(16, 26, 38, 255))
        for x in range(0, w, 5):
            d.line((x, 0, x, h), (26, 42, 58, 255))
        for y in range(0, h, 5):
            d.line((0, y, w, y), (26, 42, 58, 255))
        art(d, col + (255,))
        d.point((1, 1), col + (255,))
        d.line((2, h - 2, 9, h - 2), tuple(v * 2 // 3 for v in col) + (255,))
    m.box((1.5, 3.2, 7.2), (14.5, 13.2, 8.8), 'gun')
    m.box((3, 4.7, 7.0), (13, 11.7, 7.4), 'black', paint={'north': screen}, dens=4)
    m.box((1, 2.6, 6.8), (15, 4.5, 9.2), 'black')
    m.box((1.2, 11.9, 6.9), (14.8, 13.6, 9.1), 'black')
    for x in (1, 13.2):
        m.box((x, 4.2, 6.9), (x + 1.8, 12.2, 9.1), 'hide')
        m.box((x + .2, 12, 6.7), (x + 1.6, 13.4, 9.3), 'bronze')
        m.box((x + .2, 2.8, 6.6), (x + 1.6, 4.2, 9.4), 'bronze')
    tint = {'ornithopter': 'blue', 'harvester': 'spice', 'carryall': 'pale', 'guild': 'blue'}.get(kind, 'spice')
    for i in range(3):
        m.box((6 + i * 1.6, 3.2, 6.6), (6.9 + i * 1.6, 3.9, 7), tint if i == 0 else 'gun')
    m.drum((0, 14.1, 8), .8, 4, 12, 'gun', 'x')          # rolled film above
    show(m, (10, 196, 0), 1.0, (0, -.3, 0), 'object', .55)
    m.display['fixed']['rotation'] = [0, 0, 0]
    return m


def spice_fuel():
    m = Model('spice_fuel', 'dunemm', size=128)
    c = (8, 0, 8)
    m.drum(c, 3.5, .8, 3, 'black', sides=16)
    m.drum(c, 2.7, 3, 11, 'spice', sides=8)
    m.drum(c, 3.5, 11, 13, 'black', sides=16)
    m.drum(c, 3.6, 6.6, 7.4, 'gun', sides=16)
    for k in range(4):                                   # cage bars
        x, z = [(8, 4.8), (8, 11.2), (4.8, 8), (11.2, 8)][k]
        m.box((x - .5, 2.6, z - .5), (x + .5, 11.4, z + .5), 'gun')
    m.drum(c, 1.8, 13, 14, 'gun')
    m.box((6.2, 14, 7.4), (9.8, 14.9, 8.6), 'steel')
    m.drum(c, .7, 14, 15.4, 'ruby')
    show(m, (18, 212, -14), .98, (0, 0, 0), 'object', .5)
    return m


def spice():
    """Open pouch heaped with melange."""
    m = Model('spice', 'dunemm', size=128)
    r = random.Random(5)
    m.drum((8, 0, 8), 5.2, 1, 2.6, 'hide', sides=16)
    m.drum((8, 0, 8), 5.7, 2.2, 5, 'canvas', sides=16)
    m.drum((8, 0, 8), 5.2, 5, 5.6, 'hide', sides=16)
    for R, y in ((4.9, 6.3), (4.0, 7.4), (3.0, 8.5), (2.0, 9.4), (1.0, 10.2)):
        m.drum((8 + (5 - R) * .1, 0, 8), R, 5, y, 'orange' if R in (4.9, 3.0) else 'spice', sides=8)
    for _ in range(16):
        a, d = r.uniform(0, 6.283), r.uniform(1.2, 4.6)
        x, z, y, s = 8 + d * math.cos(a), 8 + d * math.sin(a), 11 - d * 1.0, r.uniform(.3, .55)
        m.box((x - s, y - s, z - s), (x + s, y + s * .8, z + s), r.choice(('spice', 'orange', 'gold')))
    for k in range(10):                                  # gathered rim
        a = 2 * math.pi * k / 10
        x, z = 8 + 5.4 * math.cos(a), 8 + 5.4 * math.sin(a)
        m.box((x - .7, 4.6, z - .7), (x + .7, 6.3 + (k % 2) * .4, z + .7), 'canvas')
    m.box((2.2, 3.1, 7.2), (2.9, 4, 8.8), 'bronze')
    show(m, (30, 215, 0), 1.0, (0, 1.3, 0), 'object', .5)
    return m


def hunter_seeker():
    """A very slim dark drone with no fins: spindle body, a needle of a nose and three fine stems laid back."""
    m = Model('hunter_seeker', size=64)                  # nose towards +Z, as the flight script expects
    m.box((7.3, 7.4, 4.2), (8.7, 8.6, 8.4), 'black')                        # the thickest part
    m.box((7.5, 7.6, 8.4), (8.5, 8.45, 10.2), 'black')
    m.box((7.55, 7.6, 2.4), (8.45, 8.4, 4.2), 'black')
    m.box((7.75, 7.8, .6), (8.25, 8.2, 2.4), 'gun')                         # thin tail
    m.box((7.7, 7.75, 10.2), (8.3, 8.3, 11.4), 'gun')
    m.box((7.86, 7.88, 11.4), (8.14, 8.16, 14), 'steel')                    # needle
    m.box((7.93, 7.95, 14), (8.07, 8.09, 16.6), 'pale')
    for z in (4.6, 7.7):
        m.box((7.22, 7.32, z), (8.78, 8.68, z + .3), 'gun')                 # two rings
    m.box((7.8, 8.55, 8.9), (8.2, 8.85, 9.4), 'ruby')                       # one small eye
    for z, ln in ((8.6, 2.2), (6.4, 2.0), (4.2, 1.7)):                       # three short hairs, laid back
        m.box((7.94, 7.6 - ln, z), (8.06, 7.6, z + .12), 'gun', ('x', 45, (8, 7.55, z + .06)))
    show(m, (28, 130, 0), 1.12, (-1.4, -1, 0), 'object', .5)
    m.display['thirdperson_righthand'] = {'translation': [0, 2, 1], 'rotation': [0, 180, 0], 'scale': [.45] * 3}
    m.display['firstperson_righthand'] = {'translation': [0, 3.5, 0], 'rotation': [0, 180, 0], 'scale': [.42] * 3}
    m.display['fixed'] = {'rotation': [0, 90, 0], 'scale': [1] * 3}
    return m


def fallen_body():
    """A body wrapped in its shroud and tied with three straps, lying on its side."""
    m = Model('fallen_body', size=64)
    m.drum((8, 8, 8), 2.6, 2.5, 11.5, 'canvas', axis='x')
    m.drum((12.9, 8, 8), 1.9, -1.4, 1.6, 'canvas', axis='x')        # the head
    m.drum((2, 8, 8), 1.7, -1.0, .8, 'canvas', axis='x')            # the feet
    for x in (4, 7.6, 11):
        m.drum((x, 8, 8), 2.85, -.45, .45, 'hide', axis='x')
    show(m, (20, 30, 25), 1.0, (0, 0, 0), 'object', .5)
    return m


def windtrap():
    """Condenser block: intake louvres on four sides, catch basin glass, vent on top."""
    m = Model('windtrap', kind='block', size=128)
    m.box((0, 0, 0), (16, 3, 16), 'gun')
    m.box((0, 13.5, 0), (16, 16, 16), 'gun', paint={'up': lambda d, w, h: (
        d.rectangle((6, 6, w - 7, h - 7), fill=(26, 27, 30, 255), outline=(120, 122, 128, 255)),
        [d.line((8, y, w - 9, y), (82, 84, 90, 255)) for y in range(9, h - 8, 3)],
        [d.rectangle((x, y, x + 1, y + 1), fill=(36, 37, 41, 255)) for x in (2, w - 4) for y in (2, h - 4)])})
    m.box((1.8, 3, 1.8), (14.2, 13.5, 14.2), 'black', skip=('up', 'down'))
    for x in (0, 13.4):
        for z in (0, 13.4):
            m.box((x, 3, z), (x + 2.6, 13.5, z + 2.6), 'bone', skip=('up', 'down'))
    for i in range(4):                                   # louvres
        y = 5.6 + i * 2
        for s in (0, 1):
            z = 14.6 if s else 1.4
            m.box((2.6, y - .3, z - 1.1), (13.4, y + .3, z + 1.1), 'steel', ('x', 22.5 if s else -22.5, (8, y, z)))
            m.box((z - 1.1, y - .3, 2.6), (z + 1.1, y + .3, 13.4), 'steel', ('z', -22.5 if s else 22.5, (z, y, 8)))
    for z in (.5, 15):                                   # water gauge
        m.box((4, 3.1, z), (12, 4.4, z + .5), 'water')
        m.box((z, 3.1, 4), (z + .5, 4.4, 12), 'water')
    return m


def stilltent():
    """Fremen stilltent: low ribbed shell, broad round back, plates lapping down to a thin nose (north)."""
    m = Model('stilltent', kind='block', size=256)
    steps = ((67.5, .52), (45, .42), (22.5, .37), (0, .17))      # half outline of a rib: slope, length

    def rib(z0, z1, s, t, mat, flat=.86, lift=0.):
        x, y = s, lift
        for i, (a, length) in enumerate(steps):
            r = math.radians(a)
            nx, ny = x - length * s * math.cos(r), y + length * s * math.sin(r) * flat
            mx, my, half = (x + nx) / 2, (y + ny) / 2, length * s / 2 + t * .4
            e = t / 2 + (i % 2) * .06
            if a == 0:
                m.box((8 - x - .2, y - e, z0), (8 + x + .2, y + e, z1), mat, dens=1.5)
                break
            for q in (1, -1):
                c = (8 + q * mx, my, 8)
                u, v = (e, half) if a > 45 else (half, e)
                m.box((c[0] - u, my - v, z0), (c[0] + u, my + v, z1), mat,
                      ('z', q * 22.5 if a > 45 else -q * a, c), dens=1.5)
            x, y = nx, ny

    # each plate slides under the next one towards the back: raised dark lip, then the skin
    plates = [(-15.6, 3.2), (-12.6, 5.6), (-9.2, 8.2), (-5.4, 11), (-1.2, 13.8), (3.4, 16.4), (8.2, 18.6), (13, 20),
              (17.6, 20.4), (21.8, 19.4), (25.2, 17), (28, 13.4), (30.2, 8.8)]
    for i, (z, s) in enumerate(plates):
        z1 = plates[i + 1][0] if i + 1 < len(plates) else 31.6
        lip = min(1.5, (z1 - z) * .42)
        front = i < 9
        rib(z - .3 if i else z, z1 + .4 if i + 1 < len(plates) else z1, s - .5, 1, 'shell' if i % 2 else 'shelld')
        # the lip is as thick as the step to its smaller neighbour, so the shell has no slit
        low = (plates[i - 1][1] if i else s - 1) if front else (plates[i + 1][1] if i + 1 < len(plates) else 5)
        rib(*((z, z + lip) if front else (z1 - lip, z1)), (s + .7 + low - .9) / 2, s - low + 1.6, 'shell')
    m.box((2.5, 0, 31), (13.5, 5.2, 31.9), 'shelld')             # closed back
    m.box((5.4, 0, -15.9), (10.6, 1.6, -15), 'shelld')           # nose seal
    for z0, z1, w in ((-13, -6, 5), (-6, 2, 11), (2, 29, 15.5)):  # ground sheet
        m.box((8 - w, .05, z0), (8 + w, .5, z1), 'packd')
    m.box((2, .5, 2), (14, 1.5, 24), 'canvas')                   # bedroll, seen from inside
    m.box((4, 1.5, 19.5), (12, 3, 23), 'hide')
    for q in (-1, 1):                                            # catch pockets and their pegs
        for z, w in ((1, 16.2), (11, 20.4), (20, 20.2)):
            m.box((8 + q * w - 1.1, 0, z), (8 + q * w + 1.1, 1.8, z + 3.4), 'pack')
            m.box((8 + q * (w + 1.7) - .35, 0, z + 1.3), (8 + q * (w + 1.7) + .35, 2.4, z + 2), 'steel')
    m.display = {'gui': {'rotation': [24, 212, 0], 'translation': [.4, -.4, 0], 'scale': [.3] * 3},
                 'ground': {'translation': [0, 2, 0], 'scale': [.2] * 3},
                 'fixed': {'rotation': [0, 90, 0], 'translation': [0, -1, 0], 'scale': [.34] * 3}}
    for side in ('right', 'left'):
        m.display[f'thirdperson_{side}hand'] = {'rotation': [75, 45, 0], 'translation': [0, 2.5, 0], 'scale': [.2] * 3}
        m.display[f'firstperson_{side}hand'] = {'rotation': [0, 45, 0], 'translation': [0, 1.5, 0], 'scale': [.2] * 3}
    return m


def fremkit():
    """Fremkit: tall tight pack, rolled lid, crossed side straps, ribbed panels, water tube."""
    m = Model('fremkit', size=128)
    m.box((3.2, 1.2, 5.6), (12.8, 14.6, 10.8), 'pack')           # main sack
    m.box((3.9, .3, 6.2), (12.1, 1.4, 10.4), 'packd')
    m.box((4.2, 2.2, 4.2), (11.8, 9.6, 5.7), 'pack')             # front pocket
    m.box((4.7, 2.9, 3.7), (11.3, 6.2, 4.3), 'packd')
    m.box((4, 9.2, 4), (12, 10.2, 5.8), 'packd')                 # its flap
    m.box((4.4, 10.8, 5), (11.6, 14, 5.7), 'rib')                # ribbed panel
    m.box((2.8, 14.2, 5.2), (13.2, 16.2, 11), 'packd')           # lid
    m.drum((0, 17.3, 8.2), 1.9, 2.2, 13.8, 'pack', 'x', 16)      # roll on top
    for x in (4.2, 11):
        m.drum((0, 17.3, 8.2), 2.12, x, x + .9, 'hide', 'x', 16)
        m.box((x, 1, 3.45), (x + .9, 14.4, 3.75), 'hide')        # front straps with buckles
        m.box((x - .2, 10.2, 3.2), (x + 1.1, 11.3, 3.6), 'steel')
        m.box((x, 14.2, 3.4), (x + .9, 16.6, 5.3), 'hide')
    for q in (-1, 1):
        x = 8 + q * 5.5
        m.box((x - .9, 2, 6.2), (x + .9, 8, 10.2), 'packd')      # side pockets
        m.box((x - 1.05, 7.4, 6), (x + 1.05, 8.4, 10.4), 'pack')
        m.box((8 + q * 4.75, 10.4, 5.7), (8 + q * 5.05, 11.2, 10.9), 'hide')
        m.rod((8 + q * 3, 13.6, 11), (8 + q * 3, 9.6, 12.6), .7, 'packd', 'x', 1.6)     # shoulder straps
        m.rod((8 + q * 3, 9.8, 12.6), (8 + q * 3, 4.6, 12.6), .7, 'packd', 'x', 1.6)
        m.rod((8 + q * 3, 4.8, 12.6), (8 + q * 3, 2.4, 10.8), .55, 'hide', 'x', 1)
    m.drum((13.5, 0, 8.2), 1.05, 7.6, 11.6, 'steel')             # literjon in the pocket
    m.drum((13.5, 0, 8.2), .55, 11.6, 12.6, 'black')
    m.rod((2.6, 8.4, 5.6), (2.6, 14, 5.6), .5, 'black', 'x')     # water tube
    m.box((2.2, 13.6, 5.2), (3.1, 14.6, 6.1), 'water')
    show(m, (14, 206, 0), .8, hand='object', size=.55)
    return m


def cargo(kind):
    """Trade crate (dune_trade.js): an open crate whose goods show, one shape and colour per route."""
    m = Model('cargo_' + kind, size=128)
    m.box((1.5, .8, 2.5), (14.5, 2, 13.5), 'gun')
    for z in (2.6, 12.6):                                # low open sides
        m.box((2, 2.6, z), (14, 4.2, z + .8), 'hide')
        m.box((2, 5, z), (14, 6.6, z + .8), 'hide')
    for x in (2, 13.2):
        m.box((x, 2.6, 3.4), (x + .8, 4.2, 12.6), 'hide')
        m.box((x, 5, 3.4), (x + .8, 6.6, 12.6), 'hide')
    for x in (1.4, 13):
        for z in (2.2, 12.2):
            m.box((x, 1.2, z), (x + 1.6, 8, z + 1.6), 'steel')
    if kind == 'rice':                                   # three tied sacks
        for x, z, h in ((5.3, 8, 9.4), (10.7, 6.2, 10.4), (10.5, 10, 8.4)):
            m.box((x - 2.2, 2, z - 2.2), (x + 2.2, h, z + 2.2), 'canvas')
            m.box((x - 1.6, h, z - 1.6), (x + 1.6, h + .8, z + 1.6), 'canvas')
            m.box((x - .7, h + .8, z - .7), (x + .7, h + 1.5, z + .7), 'red')
            m.box((x - 1.1, h + 1.5, z - 1.1), (x + 1.1, h + 2.3, z + 1.1), 'canvas')
    elif kind == 'fur':                                  # rolled furs, strapped
        for x, y in ((5.2, 4.6), (10.8, 4.6), (8, 9.2)):
            m.drum((x, y, 0), 2.6, 3.6, 12.4, 'bone', 'z', 12)
            m.drum((x, y, 0), 1.3, 3.3, 12.7, 'hide', 'z')
        for z in (5.4, 9.6):
            m.box((7.2, 11.6, z), (8.8, 12.2, z + 1), 'bronze')
    elif kind == 'spice':                                # two sealed drums of spice
        for x in (5.1, 10.9):
            m.drum((x, 0, 8), 2.6, 2, 10, 'gun', 'y', 12)
            m.drum((x, 0, 8), 2.75, 5.4, 7.6, 'spice', 'y', 12)
            m.drum((x, 0, 8), 2.8, 9.4, 10.2, 'bronze', 'y', 12)
            m.drum((x, 0, 8), 1.7, 10.2, 11, 'spice', 'y')
    else:                                                # two reels of shigawire
        for x in (4.9, 11.1):
            m.drum((x, 7.2, 8), 1.9, x - 1.6, x + 1.6, 'ruby', 'x', 12)
            for q in (-2, 1.6):
                m.drum((x, 7.2, 8), 3.9, x + q, x + q + .4, 'steel', 'x', 16)
        m.drum((0, 7.2, 8), .6, 2.2, 13.8, 'bronze', 'x')
    show(m, (28, 212, 0), .86, (0, .8, 0), 'object', .55)
    return m


def trophy(kind):
    """Trophy of a champion of a House (dune_champions.js): his weapon or his trick on a plinth."""
    m = Model('trophy_' + kind, size=128)
    m.box((3.5, 0, 3.5), (12.5, 1.4, 12.5), 'gun')
    m.box((4.3, 1.4, 4.3), (11.7, 3.2, 11.7), 'black')
    m.box((4, 3.2, 4), (12, 3.9, 12), 'gold')
    m.box((6, 1.8, 3.9), (10, 2.8, 4.3), 'bronze')

    def blade(x, z, mat, top=14.4, w=.55, guard='bronze'):
        m.box((x - .5, 3.9, z - .5), (x + .5, 5.8, z + .5), 'hide')
        m.box((x - 1.5, 5.8, z - .5), (x + 1.5, 6.5, z + .5), guard)
        m.box((x - w, 6.5, z - .25), (x + w, top - 1.4, z + .25), mat)
        m.box((x - w * .5, top - 1.4, z - .25), (x + w * .5, top, z + .25), mat)
    if kind == 'atreides':                               # the slow blade in the ring of the shield
        blade(8, 8, 'pale', guard='gold')
        m.ring((8, 9.4, 8), 4.6, .5, .5, 'blue')
    elif kind == 'harkonnen':                            # the short blade and the vial of poison
        blade(6.4, 8, 'steel', 12.6, .7, 'black')
        m.drum((10.2, 0, 8), 1.1, 3.9, 8.4, 'red', 'y')
        m.drum((10.2, 0, 8), .6, 8.4, 9.5, 'pale', 'y')
        m.drum((10.2, 0, 8), .8, 9.5, 10.2, 'black', 'y')
    elif kind == 'fremen':                               # the crysknife over the mouth of the worm
        m.drum((8, 0, 8), 3.4, 3.9, 5, 'spice', 'y', 16)
        m.drum((8, 0, 8), 2.3, 5, 5.2, 'black', 'y', 16)
        for i in range(8):
            a = i * math.pi / 4
            x, z = 8 + 2.8 * math.cos(a), 8 + 2.8 * math.sin(a)
            m.box((x - .25, 5, z - .25), (x + .25, 6.4, z + .25), 'pale')
        blade(8, 8, 'pale', 15, .6, 'hide')
    elif kind == 'bene_gesserit':                        # the veiled head, the ring of the Voice in front
        m.box((5.2, 3.9, 6), (10.8, 6.2, 10.4), 'black')
        m.box((6, 6.2, 6.2), (10, 12.4, 10.2), 'black')
        m.box((6.6, 12.4, 6.8), (9.4, 13.2, 9.6), 'black')
        m.box((6.9, 7.4, 5.9), (9.1, 11.2, 6.3), 'pale')
        m.box((6.9, 9.6, 5.7), (9.1, 10, 6), 'gun')
        m.ring((8, 8.2, 5.2), 1.7, .3, .3, 'gold')
    elif kind == 'smugglers':                            # one of his mines
        m.drum((8, 0, 8), 3.4, 3.9, 6.6, 'gun', 'y', 16)
        m.drum((8, 0, 8), 2.5, 6.6, 7.6, 'steel', 'y', 16)
        m.drum((8, 0, 8), 1, 7.6, 8.8, 'red', 'y')
        for i in range(4):
            a = i * math.pi / 2 + math.pi / 4
            x, z = 8 + 2.6 * math.cos(a), 8 + 2.6 * math.sin(a)
            m.box((x - .35, 6.6, z - .35), (x + .35, 9.4, z + .35), 'bronze')
    else:                                                # the two blades of the pair
        blade(6, 7.4, 'steel', guard='gold')
        blade(10, 8.6, 'steel', guard='gold')
        m.box((5.6, 8.1, 7.2), (10.4, 8.7, 8.8), 'bronze')   # bound together
        m.box((7.2, 7.6, 7), (8.8, 9.2, 9), 'gold')
    show(m, (14, 202, 0), 1.0, (0, 0, 0), 'object', .55)
    return m


OBJECTS = {f.__name__: f for f in (thumper, literjon, maker_hook, hook_head_item, ride_sail, plasteel_sheet, holtzman_shield, water_ring,
                                   contraband_crate, solari, spice_fuel, spice, hunter_seeker, windtrap,
                                   stilltent, fremkit, fallen_body)}
OBJECTS.update({'schematic_' + k: (lambda k=k: schematic(k)) for k in BLUEPRINTS})
OBJECTS.update({'cargo_' + k: (lambda k=k: cargo(k)) for k in ('rice', 'fur', 'spice', 'shigawire')})
OBJECTS.update({'trophy_' + k: (lambda k=k: trophy(k)) for k in ('atreides', 'harkonnen', 'fremen', 'bene_gesserit', 'smugglers', 'corrino')})


# ------------------------------------------------------------------ offline preview

def rot_xyz(r):
    x, y, z = (math.radians(a) for a in r)
    c, s = math.cos, math.sin
    X = np.array([[1, 0, 0], [0, c(x), -s(x)], [0, s(x), c(x)]])
    Y = np.array([[c(y), 0, s(y)], [0, 1, 0], [-s(y), 0, c(y)]])
    Z = np.array([[c(z), -s(z), 0], [s(z), c(z), 0], [0, 0, 1]])
    return X @ Y @ Z


def quads(m):
    """Corner order of each face: top-left, top-right, bottom-left, as the texture is read."""
    for el in m.elements:
        (x0, y0, z0), (x1, y1, z1) = el['from'], el['to']
        F = dict(north=((x1, y1, z0), (x0, y1, z0), (x1, y0, z0)), south=((x0, y1, z1), (x1, y1, z1), (x0, y0, z1)),
                 east=((x1, y1, z1), (x1, y1, z0), (x1, y0, z1)), west=((x0, y1, z0), (x0, y1, z1), (x0, y0, z0)),
                 up=((x0, y1, z0), (x1, y1, z0), (x0, y1, z1)), down=((x0, y0, z1), (x1, y0, z1), (x0, y0, z0)))
        R, o = np.eye(3), np.zeros(3)
        if 'rotation' in el:
            q = el['rotation']
            o = np.array(q['origin'], float)
            R = rot_xyz([q['angle'] if a == q['axis'] else 0 for a in 'xyz'])
        for f, d in el['faces'].items():
            yield [R @ (np.array(p, float) - o) + o for p in F[f]], d['uv']


def render(m, rotation, scale=1, shift=(0, 0, 0), S=160, bg=(139, 139, 139)):
    """Orthographic view of the model as an inventory slot of S pixels."""
    img = np.zeros((S, S, 3))
    img[:] = bg
    zb = np.full((S, S), -1e9)
    V, k = rot_xyz(rotation), S / 16
    tex = np.asarray(m.atlas).astype(float)
    L = np.array([-.35, .8, .5])
    L /= np.linalg.norm(L)
    for (a, b, c), uv in quads(m):
        P = [(V @ (p - 8)) * scale + np.array(shift) for p in (a, b, c)]
        n = np.cross(P[2] - P[0], P[1] - P[0])
        if np.linalg.norm(n) < 1e-9 or n[2] <= 0:
            continue
        n /= np.linalg.norm(n)
        lum = min(1.12, .52 + .6 * max(0, n @ L) + .12 * max(0, n[2]))
        q = [np.array([S / 2 + p[0] * k, S / 2 - p[1] * k]) for p in P]
        A = np.array([q[1] - q[0], q[2] - q[0]]).T
        if abs(np.linalg.det(A)) < 1e-6:
            continue
        inv = np.linalg.inv(A)
        pts = np.array([q[0], q[1], q[2], q[1] + q[2] - q[0]])
        x0, y0 = np.maximum(0, np.floor(pts.min(0)).astype(int))
        x1, y1 = np.minimum(S, np.ceil(pts.max(0)).astype(int) + 1)
        if x0 >= x1 or y0 >= y1:
            continue
        X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5)
        u = inv[0, 0] * (X - q[0][0]) + inv[0, 1] * (Y - q[0][1])
        v = inv[1, 0] * (X - q[0][0]) + inv[1, 1] * (Y - q[0][1])
        z = P[0][2] + u * (P[1][2] - P[0][2]) + v * (P[2][2] - P[0][2])
        sl = (slice(y0, y1), slice(x0, x1))
        ok = (u >= 0) & (u < 1) & (v >= 0) & (v < 1) & (z > zb[sl])
        T = m.size / 16
        tx = np.clip(((uv[0] + u * (uv[2] - uv[0])) * T).astype(int), 0, m.size - 1)
        ty = np.clip(((uv[1] + v * (uv[3] - uv[1])) * T).astype(int), 0, m.size - 1)
        col = tex[ty, tx]
        ok &= col[..., 3] > 25
        img[sl][ok] = np.clip(col[..., :3][ok] * lum, 0, 255)
        zb[sl][ok] = z[ok]
    return Image.fromarray(img.astype('uint8'))


def sheet(models, out):
    """Per object: inventory icon large, the same at 32 px, then a three quarter, side and top view."""
    W, H, cols = 160 + 48 + 3 * 100 + 8, 178, 2 if len(models) > 1 else 1
    s = Image.new('RGB', (cols * W, -(-len(models) // cols) * H), (60, 60, 64))
    d = ImageDraw.Draw(s)
    for i, m in enumerate(models):
        x, y = i % cols * W, i // cols * H
        g = m.display.get('gui', {'rotation': [30, 225, 0], 'scale': [.625] * 3})
        a = (g['rotation'], g['scale'][0], g.get('translation', (0, 0, 0)))
        s.paste(render(m, *a), (x, y))
        s.paste(render(m, *a, S=96).resize((32, 32), Image.LANCZOS), (x + 168, y + 60))
        k = min(1, 15 / max(1, max(abs(v - 8) for e in m.elements for v in e['from'] + e['to']) * 2)) * .9
        for j, v in enumerate(((25, 145, 0), (0, 180, 0), (90, 180, 0))):
            s.paste(render(m, v, k, S=100, bg=(112, 104, 92)), (x + 208 + j * 100, y + 30))
        d.text((x + 4, y + 162), f'{m.name}  {len(m.elements)} boxes', fill='white')
    s.save(out)


def fit(m, fill=15.2):
    """Centre the inventory view in its slot and size it to `fill` of the 16 units."""
    V = rot_xyz(m.display['gui']['rotation'])
    pts = np.array([V @ (p - 8) for q, _ in quads(m) for p in (*q, q[1] + q[2] - q[0])])
    lo, hi = pts.min(0), pts.max(0)
    k = round(fill / max(hi[0] - lo[0], hi[1] - lo[1]), 3)
    mid = (lo + hi) / 2 * k
    m.display['gui'].update(scale=[k] * 3, translation=[round(-mid[0], 2), round(-mid[1], 2), 0])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--preview')
    ap.add_argument('--only', default='')
    ap.add_argument('--dry', action='store_true', help='preview without writing the assets')
    a = ap.parse_args()
    names = [n for n in a.only.split(',') if n] or list(OBJECTS)
    models = [OBJECTS[n]() for n in names]
    for m in models:
        if m.kind == 'item':
            fit(m)
        if not a.dry:
            m.save()
        print(m.name, len(m.elements), 'boxes, atlas filled to', m.y + m.row, '/', m.size)
    if a.preview:
        sheet(models, a.preview)


if __name__ == '__main__':
    main()
