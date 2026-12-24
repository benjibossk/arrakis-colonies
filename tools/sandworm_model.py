"""Generate the sandworm of dune-worms (GeckoLib geometry and one texture), in layers of relief.

Layers, from the inside out: dark hide, cracked plates, raised scales, spikes; the head adds a
thick grooved lip, a hollow throat and two rows of curved baleen.
Three degrees of relief follow the size of the worm: smooth (small), ringed (adult, large), rocky (giant).

Usage: python tools/sandworm_model.py            (writes the assets of mods-src/dune-worms)
Preview: python tools/geo_render.py out.png <head>:0 <segment>:5.6 ... --tex <texture>
Model space: pixels, axis of the worm = Z, mouth toward -Z, radius about 8. Neighbours sit 5.6 px apart.
"""
import json, math, os, random
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'mods-src/dune-worms/src/main/resources/assets/dune_worms')
TEX, CELL, DENSITY = 512, 128, 4          # atlas size, swatch size, texels per model pixel
SW = {n: (i % 4 * CELL, i // 4 * CELL) for i, n in enumerate(
    ['hide', 'plate', 'plate2', 'scale', 'spike', 'side', 'lip', 'lipside', 'throat', 'gullet', 'bone', 'bone2'])}
# family: number of ring variants, plates, scales, spikes, relief
FAMILY = {'smooth': (2, 12, 5, 0, 0.45), 'ringed': (4, 13, 15, 2, 1.0), 'rocky': (4, 14, 24, 5, 1.35)}


FLAT = math.tan(math.radians(22.5))       # half side of an octagon of radius 1


def uv(rnd, sw, a, b):
    """A window of the swatch with the right texel density, somewhere at random."""
    u, v = SW[sw]
    w, h = min(CELL - 4, max(1, a * DENSITY)), min(CELL - 4, max(1, b * DENSITY))
    return {'uv': [round(u + 2 + rnd.uniform(0, CELL - 4 - w), 2), round(v + 2 + rnd.uniform(0, CELL - 4 - h), 2)],
            'uv_size': [round(w, 2), round(h, 2)]}


def block(rnd, r, z, ang, w, h, d, top, side='side', front=None, tilt=0.0, x=0.0):
    """Box centred at radius r and depth z, turned by ang around the axis.
    x slides it along its flat side. A positive tilt raises the rear edge, so rings overlap like shingles."""
    p = math.radians(-tilt)
    y0, z0 = r * math.cos(p) + z * math.sin(p), -r * math.sin(p) + z * math.cos(p)
    return {'origin': [round(x - w / 2, 3), round(y0 - h / 2, 3), round(z0 - d / 2, 3)],
            'size': [round(w, 3), round(h, 3), round(d, 3)], 'pivot': [0, 0, 0],
            'rotation': [round(tilt, 3), 0, round(ang, 3)],
            'uv': {'up': uv(rnd, top, w, d), 'down': uv(rnd, side, w, d),
                   'north': uv(rnd, front or side, w, h), 'south': uv(rnd, side, w, h),
                   'east': uv(rnd, side, d, h), 'west': uv(rnd, side, d, h)}}


def stick(rnd, p0, p1, ang, w, sw, v0, v1):
    """Thin rod from p0 to p1, both (radius, depth); v0-v1 is the part of the bone gradient it shows."""
    (r0, z0), (r1, z1) = p0, p1
    ln = math.hypot(r0 - r1, z0 - z1)
    tilt = -math.degrees(math.atan2(z0 - z1, r0 - r1))
    c = block(rnd, (r0 + r1) / 2, (z0 + z1) / 2, ang, w, ln, w, sw, tilt=tilt)
    u, v = SW[sw]
    x = u + rnd.randrange(4, CELL - 8)
    f = {'uv': [x, round(v + v0 * CELL, 2)], 'uv_size': [2, round((v1 - v0) * CELL, 2)]}
    c['uv'] = {k: dict(f) for k in c['uv']}
    return c


def facet(ang):
    """An angle as (flat side of the octagon, tangent of the slide along it)."""
    side = round(ang / 45) * 45
    return side % 360, math.tan(math.radians(ang - side))


def flats(rnd, n, jitter):
    """The 8 flat sides, each cut into plates (n in all): (side, tangents of both edges)."""
    cuts = [n // 8 + (i < n % 8) for i in range(8)]
    rnd.shuffle(cuts)
    for i, c in enumerate(cuts):
        ws = [1 + rnd.uniform(-jitter, jitter) for _ in range(c)]
        t, k = -FLAT, 2 * FLAT / sum(ws)
        for w in ws:
            yield 45 * i, t, t + w * k
            t += w * k


def chord(r, deg):
    return 2 * r * math.tan(math.radians(deg) / 2)


def core(rnd, r, z0, z1):
    return [block(rnd, 0, (z0 + z1) / 2, 45 * i, chord(r, 45) + .05, 2 * r, z1 - z0, 'hide', 'hide') for i in range(4)]


def back(ang):
    """1 on the back of the worm, 0 on the belly."""
    return (1 + math.cos(math.radians(ang))) / 2


def skin(rnd, fam, z0, z1):
    """Plates, scales and spikes between two depths."""
    _, plates, scales, spikes, k = FAMILY[fam]
    out, mid, ln = [], (z0 + z1) / 2, z1 - z0
    for a, t0, t1 in flats(rnd, plates, .3 * k):
        r = 7.35 + rnd.uniform(-.2, .3) * k
        gap = .25 + .25 * k * rnd.random()
        parts = [(z0 + rnd.uniform(-.5, .4) * k, z1 + rnd.uniform(-.4, .5) * k)]
        if rnd.random() < .45 * k:                                   # a crack across the plate
            cut = mid + rnd.uniform(-.22, .22) * ln
            parts = [(parts[0][0], cut - .16), (cut + .16, parts[0][1])]
        for i, (a0, a1) in enumerate(parts):
            out.append(block(rnd, r - .1 + i * .22 * k, (a0 + a1) / 2, a, (r + .7) * (t1 - t0) - gap, 1.5, a1 - a0,
                             rnd.choice(['plate', 'plate2']), tilt=2.5 + 2 * k * rnd.random(), x=-(r + .7) * (t0 + t1) / 2))
    for i in range(scales):                                          # raised scales, thinner toward the belly
        a = rnd.gauss(0, 75) if rnd.random() < .7 else rnd.uniform(0, 360)
        a, t = facet(a)
        w = rnd.uniform(2, 4.2)
        t = max(-FLAT + w / 16, min(FLAT - w / 16, t))               # it stays on its flat side
        out.append(block(rnd, 8.0 + .28 * k * rnd.random(), rnd.uniform(z0 + 1, z1 - .9), a,
                         w, .7, rnd.uniform(1.8, 3.6), rnd.choice(['scale', 'scale', 'plate']),
                         tilt=rnd.uniform(4, 9), x=-8.2 * t))
    for i in range(spikes):                                          # spikes of two steps, leaning to the rear
        a, z = rnd.gauss(0, 62), rnd.uniform(z0 + 1, z1 - 1)
        s = rnd.uniform(.75, 1.25) * (.7 + .5 * back(a))
        t = rnd.uniform(5, 12)
        a, x = facet(a)
        x *= -8.35
        out.append(block(rnd, 8.35, z, a, 1.3 * s, .9 * s, 1.5 * s, 'scale', tilt=t, x=x))
        out.append(block(rnd, 8.35 + .8 * s, z + .3 * s, a, .65 * s, .9 * s, .75 * s, 'spike', 'spike', tilt=t, x=x))
    return out


def joint(rnd, z0, z1):
    """Lower plates under the joint of two segments: what shows when the worm bends sharply."""
    return [block(rnd, 6.55, (z0 + z1) / 2, 45 * i, chord(7.1, 45) - .3, 1.1, z1 - z0, 'plate2') for i in range(8)]


def geometry(bones):
    return {'format_version': '1.12.0', 'minecraft:geometry': [{
        'description': {'identifier': 'geometry.unknown', 'texture_width': TEX, 'texture_height': TEX,
                        'visible_bounds_width': 4, 'visible_bounds_height': 4, 'visible_bounds_offset': [0, .5, 0]},
        'bones': bones}]}


def segment(fam, i):
    rnd = random.Random(f'{fam}{i}')
    return geometry([{'name': 'segment', 'pivot': [0, 0, 0],
                      'cubes': core(rnd, 6.95, -5.6, 5.2) + joint(rnd, -6.4, -2.6) + joint(rnd, 2.6, 6.4)
                      + skin(rnd, fam, -3.2, 3.3)}])


def head(fam):
    rnd = random.Random('head' + fam)
    k = FAMILY[fam][4]
    body = core(rnd, 6.95, -.6, 5.2) + joint(rnd, 2.6, 6.4) + skin(rnd, fam, -2.2, 3.3) + skin(rnd, fam, -7.2, -2.5)
    for i in range(18):                                              # wall between the hide and the throat
        body.append(block(rnd, 6.65, -4.6, 20 * i, chord(7.1, 20) + .1, .9, 8.6, 'hide', 'hide'))
        body.append(stick(rnd, (6.1, -8.2), (2.2, -.7), 20 * i, 1, 'throat', 0, 1))
        c = body[-1]                                                 # widen the rod into a slab of the funnel
        c['origin'][0], c['size'][0] = -1.15, 2.3
        for f in c['uv'].values():
            f['uv'][0], f['uv_size'][0] = SW['throat'][0] + 6 * i + 2, 9
    body.append(block(rnd, 0, -.75, 0, 6, 6, .3, 'gullet', 'gullet'))
    for side, t0, t1 in flats(rnd, 24, .3):                              # grooved lip, uneven, humped on the back
        a = side - math.degrees(math.atan((t0 + t1) / 2))
        w, mid = t1 - t0, -(t0 + t1) / 2
        lobe = .5 + .5 * math.sin(math.radians(a * 5 + 40)) * math.cos(math.radians(a * 2))
        hump = k * (.8 * back(a) ** 4 + 1.3 * lobe)
        r = 7.75 + rnd.uniform(-.1, .1) * k + hump * .35
        front = -9.2 - rnd.uniform(0, .4) * k - hump
        rear = rnd.uniform(-6.2, -3.2)                               # the lip melts into the plates
        body.append(block(rnd, r, (front + rear) / 2, side, (r + .8) * w + .1, 1.9, rear - front,
                          'lip', 'lipside', front='lip', tilt=-3.5, x=(r + .8) * mid))
        for n in range({'smooth': 1, 'ringed': 2, 'rocky': 3}[fam]):     # the broken scales run up to the edge
            d = rnd.uniform(1.6, 3.2)
            z = rnd.uniform(front + d / 2 + .5, -4 - d / 2)
            body.append(block(rnd, r + .95 - .06 * (z + 7), z, side, (r + 1) * w * rnd.uniform(.6, 1),
                              .55 + .2 * k * rnd.random(), d, rnd.choice(['plate', 'plate2', 'scale']), tilt=rnd.uniform(-3, 3), x=(r + 1) * mid))
        body.append(stick(rnd, (r - .75, front + .5), (5.7, -6.9), side, 1, 'lipside', 0, .3))
        c = body[-1]                                                 # inner slope of the lip
        c['origin'][0], c['size'][0] = 7.2 * (mid - w / 2), 7.2 * w
        for f in c['uv'].values():
            f['uv'][0], f['uv_size'][0] = SW['lipside'][0] + rnd.uniform(2, 100), 18
    teeth = []
    for n, root, bend, tip, sw, w in ((76, (6.3, -8.5), (4.1, -7.5), (2.1, -5.3), 'bone', .26),
                                      (52, (5.6, -6.9), (3.6, -5.7), (1.7, -3.2), 'bone2', .24)):
        for i in range(n):
            a = 360 * (i + rnd.uniform(-.33, .33)) / n
            j = lambda p, s: (p[0] + rnd.uniform(-s, s), p[1] + rnd.uniform(-s, s))
            p0, p1, p2 = j(root, .12), j(bend, .3), j(tip, .45)
            teeth += [stick(rnd, p0, p1, a, w, sw, 0, .5), stick(rnd, p1, p2, a, w * .8, sw, .5, .98)]
    return geometry([{'name': 'head', 'pivot': [0, 0, 0], 'cubes': body},
                     {'name': 'baleen', 'parent': 'head', 'pivot': [0, 0, 0], 'cubes': teeth}])


def noise(rng, step_x, step_y):
    """Smooth tileable noise, -1 to 1."""
    g = rng.uniform(-1, 1, (CELL // step_y, CELL // step_x))
    y, x = np.mgrid[0:CELL, 0:CELL]
    gy, gx = y / step_y, x / step_x
    iy, ix = gy.astype(int), gx.astype(int)
    fy, fx = gy - iy, gx - ix
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    h, w = g.shape
    p = lambda a, b: g[(iy + a) % h, (ix + b) % w]
    return (p(0, 0) * (1 - fx) + p(0, 1) * fx) * (1 - fy) + (p(1, 0) * (1 - fx) + p(1, 1) * fx) * fy


def cracks(rng, n):
    """Distance to the border between cells, 0 on a crack."""
    pts = rng.uniform(0, CELL, (n, 2))
    y, x = np.mgrid[0:CELL, 0:CELL]
    d = []
    for py, px in pts:
        dy, dx = np.abs(y - py), np.abs(x - px)
        d.append(np.hypot(np.minimum(dy, CELL - dy), np.minimum(dx, CELL - dx)))
    d = np.sort(np.array(d), axis=0)
    return d[1] - d[0]


def texture():
    rng = np.random.default_rng(31)
    img = np.zeros((TEX, TEX, 4), np.uint8)
    base = {'hide': (74, 60, 47), 'plate': (184, 163, 131), 'plate2': (168, 147, 117), 'scale': (205, 185, 152),
            'spike': (196, 176, 144), 'side': (112, 93, 72), 'lip': (196, 174, 143), 'lipside': (122, 99, 76),
            'throat': (62, 45, 34), 'gullet': (12, 10, 10), 'bone': (216, 198, 166), 'bone2': (158, 134, 104)}
    down = np.mgrid[0:CELL, 0:CELL][0] / CELL
    for name, (u, v) in SW.items():
        grain = rng.uniform(-1, 1, (CELL, CELL))
        n = .45 * noise(rng, 32, 32) + .35 * noise(rng, 8, 8) + .3 * noise(rng, 4, 4) + .22 * grain
        amp = 26
        if name in ('plate', 'plate2', 'scale'):
            c = cracks(rng, 15 if name != 'scale' else 9)
            n += np.where(c < 1.2, -1.7, np.where(c < 2.6, .4, 0)) + .35 * noise(rng, 4, 32)
        elif name in ('lip', 'lipside'):                             # grooves run toward the mouth
            n += .9 * noise(rng, 4, 64) + .6 * noise(rng, 8, 32)
        elif name in ('bone', 'bone2'):
            n, amp = .35 * noise(rng, 4, 64) + .15 * grain - 3.2 * down ** 1.6, 30
        elif name == 'throat':
            n = n * .5 + .5 * noise(rng, 4, 64) - 1.6 * down
        elif name == 'gullet':
            amp = 3
        rgb = np.array(base[name])[None, None] + (n * amp)[..., None] * np.array([1, .92, .8])
        img[v:v + CELL, u:u + CELL, :3] = np.clip(rgb, 4, 255)
        img[v:v + CELL, u:u + CELL, 3] = 255
    return Image.fromarray(img)


if __name__ == '__main__':
    def write(name, data):
        with open(f'{OUT}/geo/{name}.geo.json', 'w', newline='\n') as f:
            json.dump(data, f, separators=(',', ':'))
        print(name, sum(len(b['cubes']) for b in data['minecraft:geometry'][0]['bones']), 'cubes')
    for fam, spec in FAMILY.items():
        write(f'worm_head_{fam}', head(fam))
        for i in range(spec[0]):
            write(f'worm_segment_{fam}_{i}', segment(fam, i))
    texture().save(f'{OUT}/textures/entity/sandworm.png')
