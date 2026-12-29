#!/usr/bin/env python3
"""Draw the rolling bushes and the dry bush variants (original art, seeded, no input files).

Writes:
  mods-src/dune-pillards/.../assets/dune_pillards/virevoltant/{1,2,3}.json  twigs of the rolling bushes
  mods-src/dune-pillards/.../assets/dune_pillards/textures/misc/virevoltant.png
  server/kubejs/assets/minecraft/blockstates/dead_bush.json               look only, the block is untouched
  server/kubejs/assets/dune/models/block/dry_bush_1..4.json
  server/kubejs/assets/dune/textures/block/dry_bush.png

A rolling bush is a list of twigs [x0,y0,z0, x1,y1,z1, width, tone] inside a ball of radius 1,
thickest first, so that the client can drop the finest ones far away.
"""
import json
import math
import os
import random

from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
MOD = os.path.join(ROOT, 'mods-src', 'dune-pillards', 'src', 'main', 'resources', 'assets', 'dune_pillards')
KUBE = os.path.join(ROOT, 'server', 'kubejs', 'assets')

# 0 dark core, 1 bark, 2 straw, 3 bleached tip
TONES = [(70, 54, 39), (112, 90, 66), (154, 130, 94), (184, 164, 130)]


# ---------------------------------------------------------------- vectors
def add(a, b): return (a[0] + b[0], a[1] + b[1], a[2] + b[2])
def sub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def mul(a, k): return (a[0] * k, a[1] * k, a[2] * k)
def length(a): return math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2])
def unit(a): return mul(a, 1.0 / (length(a) or 1.0))


def anywhere(rng):
    z, t = rng.uniform(-1, 1), rng.uniform(0, 2 * math.pi)
    s = math.sqrt(1 - z * z)
    return (s * math.cos(t), z, s * math.sin(t))


def spread(n, rng, jitter):
    """n directions evenly over the ball (golden spiral), shaken a little."""
    out, turn = [], rng.uniform(0, 6.28)
    for i in range(n):
        y = 1 - 2 * (i + .5) / n
        s, t = math.sqrt(1 - y * y), turn + i * 2.39996
        out.append(unit(add((s * math.cos(t), y, s * math.sin(t)), mul(anywhere(rng), jitter))))
    return out


def inside(p, r=1.0):
    return p if length(p) <= r else mul(unit(p), r)


def chain(twigs, rng, start, end, bend, steps, width, tone):
    """A crooked stem from start to end, bowed sideways by bend. Returns its points."""
    side = unit(anywhere(rng))
    pts = [start]
    for i in range(1, steps + 1):
        t = i / steps
        p = add(add(start, mul(sub(end, start), t)), mul(side, bend * math.sin(math.pi * t)))
        if i < steps:
            p = add(p, mul(anywhere(rng), .05))
        pts.append(inside(p))
    for i in range(steps):
        twigs.append((pts[i], pts[i + 1], width * (1 - .25 * i / steps), tone))
    return pts


def fork(twigs, rng, at, out, size, width, tone):
    """A small fork leaving a stem, leaning outwards."""
    d = unit(add(mul(unit(out), .6), anywhere(rng)))
    tip = inside(add(at, mul(d, size)))
    mid = add(at, mul(sub(tip, at), .55))
    twigs.append((at, mid, width, tone))
    twigs.append((mid, tip, width * .8, min(3, tone + 1)))
    other = inside(add(mid, mul(unit(add(d, anywhere(rng))), size * .55)))
    twigs.append((mid, other, width * .7, min(3, tone + 1)))


# ---------------------------------------------------------------- the three rolling bushes
def wrap(twigs, rng, count, low, high, width, tone, steps=4, forks=2):
    """Curved dry twigs lying round the ball: they cross each other and make it a tangle."""
    for n in spread(count, rng, .6):
        a = anywhere(rng)
        u = unit(sub(a, mul(n, sum(x * y for x, y in zip(a, n)))))
        v = (n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0])
        radius, sweep, lift, prev = rng.uniform(low, high), rng.uniform(1.2, 2.3), rng.uniform(-.25, .25), None
        for i in range(steps + 1):
            ang = sweep * i / steps
            p = add(mul(u, math.cos(ang) * radius), mul(v, math.sin(ang) * radius))
            p = inside(add(p, add(mul(n, lift), mul(anywhere(rng), .09))))
            if prev:
                twigs.append((prev, p, width, tone))
                if i % max(1, steps // forks) == 0:
                    tip = inside(add(p, mul(unit(add(unit(p), mul(anywhere(rng), 1.4))), rng.uniform(.14, .28))))
                    twigs.append((p, tip, width * .65, min(3, tone + 1)))
            prev = p


def open_skeleton(rng):
    """Forking stems from one off centre knot, seen through."""
    t, knot = [], (.08, -.12, .05)
    for d in spread(10, rng, .3):
        pts = chain(t, rng, knot, mul(d, rng.uniform(.8, .97)), rng.uniform(.2, .34), 4, .062, 2)
        for p in pts[1:4]:
            fork(t, rng, p, p, rng.uniform(.26, .42), .034, 2)
        fork(t, rng, pts[4], pts[4], .2, .028, 3)
    wrap(t, rng, 9, .6, .9, .026, 2)
    return t


def dense_ball(rng):
    """Many fine twigs around a darker heart."""
    t = []
    for d in spread(15, rng, .25):
        start = mul(anywhere(rng), .16)
        pts = chain(t, rng, start, mul(d, rng.uniform(.7, .94)), rng.uniform(.1, .22), 3, .05, 1)
        fork(t, rng, pts[1], pts[1], rng.uniform(.3, .42), .03, 1)
        fork(t, rng, pts[2], pts[2], rng.uniform(.24, .34), .028, 2)
    wrap(t, rng, 17, .45, .88, .026, 2)
    wrap(t, rng, 6, .8, .95, .022, 3, 3)
    return t


def old_tangle(rng):
    """Curved old stems wrapped round each other, a few crossing sticks."""
    t = []
    wrap(t, rng, 15, .6, .92, .048, 1, 6, 3)
    wrap(t, rng, 14, .3, .75, .032, 0, 4)
    wrap(t, rng, 8, .75, .95, .024, 2, 3)
    for d in spread(5, rng, .4):
        chain(t, rng, mul(d, -.6), mul(d, .72), .22, 4, .06, 0)
    return t


def rolling():
    for n, (make, seed) in enumerate(((open_skeleton, 11), (dense_ball, 23), (old_tangle, 37)), 1):
        twigs = make(random.Random(seed))
        twigs.sort(key=lambda s: -s[2])
        yield n, [[round(v, 3) for v in (*a, *b, w)] + [tone] for a, b, w, tone in twigs]


# ---------------------------------------------------------------- textures
def bark(size_x, size_y, tones, seed):
    """One vertical strip per tone, with a grain."""
    rng = random.Random(seed)
    im = Image.new('RGBA', (size_x, size_y))
    strip = size_x // len(tones)
    for x in range(size_x):
        base = tones[min(x // strip, len(tones) - 1)]
        for y in range(size_y):
            k = rng.choice((.82, .92, 1.0, 1.0, 1.08, 1.16))
            im.putpixel((x, y), tuple(min(255, int(c * k)) for c in base) + (255,))
    return im


# ---------------------------------------------------------------- dry bushes (block models)
STEPS = (-45.0, -22.5, 22.5, 45.0)


def stick(base, length_, width, axis, angle, tone, up='y'):
    """A square stick standing on base (axis y), or lying along +x/-x/+z/-z, turned about base."""
    w = width / 2
    x, y, z = base
    if up == 'y':
        a, b, faces = (x - w, y, z - w), (x + w, y + length_, z + w), ('north', 'south', 'east', 'west')
        d = (0, 1, 0)
    elif up in ('+x', '-x'):
        s = 1 if up == '+x' else -1
        a, b = (min(x, x + s * length_), y - w, z - w), (max(x, x + s * length_), y + w, z + w)
        faces, d = ('north', 'south', 'up', 'down'), (s, 0, 0)
    else:
        s = 1 if up == '+z' else -1
        a, b = (x - w, y - w, min(z, z + s * length_)), (x + w, y + w, max(z, z + s * length_))
        faces, d = ('east', 'west', 'up', 'down'), (0, 0, s)
    c, s = math.cos(math.radians(angle)), math.sin(math.radians(angle))
    vx, vy, vz = d
    if axis == 'x':
        vy, vz = vy * c - vz * s, vy * s + vz * c
    elif axis == 'z':
        vx, vy = vx * c - vy * s, vx * s + vy * c
    else:
        vx, vz = vx * c + vz * s, -vx * s + vz * c
    end = (x + vx * length_, y + vy * length_, z + vz * length_)
    u = tone * 4
    el = {'from': [round(v, 3) for v in a], 'to': [round(v, 3) for v in b],
          'faces': {f: {'uv': [u, 0, u + 1, round(min(16, length_), 2)], 'texture': '#twig'} for f in faces}}
    if angle:
        el['rotation'] = {'origin': [round(v, 3) for v in base], 'axis': axis, 'angle': angle}
    return el, end


def part(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def dry_bush(kind):
    """Four silhouettes: round, spreading, low and tangled, leaning. About 14 sticks of 4 faces."""
    els = []

    def put(base, *a, **k):
        el, end = stick(base, *a, **k)
        els.append(el)
        return end

    foot = (8, 0, 8)
    if kind == 1:                                   # round and upright
        a = put(foot, 8, .8, 'z', 22.5, 0)
        b = put(foot, 7.5, .8, 'z', -22.5, 0)
        c = put(foot, 7, .8, 'x', 22.5, 0)
        d = put(foot, 8, .8, 'x', -45.0, 1)
        e = put(foot, 9.5, .7, 'y', 0, 1)
        put(part(foot, a, .55), 6, .55, 'x', -45.0, 1)
        put(part(foot, b, .6), 5.5, .55, 'x', 45.0, 2)
        put(part(foot, c, .5), 6, .55, 'z', 45.0, 1)
        put(part(foot, d, .55), 5.5, .55, 'z', -45.0, 2)
        put(part(foot, e, .5), 5, .5, 'z', 45.0, 2)
        put(part(foot, e, .65), 4, .5, 'x', 45.0, 3)
        put(a, 3.5, .45, 'z', -22.5, 2)
        put(b, 3.5, .45, 'z', 45.0, 3)
        put(c, 3, .45, 'x', -22.5, 3)
        put(d, 3, .45, 'z', 22.5, 2)
    elif kind == 2:                                 # spreading, flat crown
        a = put(foot, 9, .85, 'z', 45.0, 0)
        b = put(foot, 8.5, .85, 'z', -45.0, 0)
        c = put(foot, 8.5, .85, 'x', 45.0, 1)
        d = put(foot, 8, .85, 'x', -45.0, 1)
        e = put(foot, 6, .7, 'z', -22.5, 1)
        put(part(foot, a, .5), 6, .55, 'x', -22.5, 2)
        put(part(foot, b, .6), 5.5, .55, 'x', 45.0, 2)
        put(part(foot, c, .45), 6, .55, 'z', 22.5, 2)
        put(part(foot, d, .6), 5, .55, 'z', -22.5, 1)
        put(part(foot, a, .75), 4, .45, 'z', -22.5, 3)
        put(part(foot, b, .7), 4, .45, 'z', 22.5, 2)
        put(part(foot, c, .7), 4, .45, 'x', -22.5, 3)
        put(part(foot, d, .75), 3.5, .45, 'x', 22.5, 2)
        put(e, 4, .5, 'x', 45.0, 2)
    elif kind == 3:                                 # low tangle
        a = put((8, .4, 8), 7, .7, 'z', 22.5, 1, up='+x')
        b = put((8, .6, 8), 6.5, .7, 'z', -22.5, 1, up='-x')
        c = put((8, .5, 8), 6.5, .7, 'x', -22.5, 1, up='+z')
        d = put((8, .4, 8), 7, .7, 'x', 45.0, 1, up='-z')
        e = put(foot, 7, .75, 'z', 22.5, 0)
        f = put(foot, 6, .75, 'x', 45.0, 0)
        put(part((8, .4, 8), a, .7), 5, .55, 'z', 45.0, 2)
        put(part((8, .6, 8), b, .65), 5.5, .55, 'x', 22.5, 2)
        put(part((8, .5, 8), c, .75), 4.5, .55, 'z', -45.0, 2)
        put(part((8, .4, 8), d, .6), 4.5, .55, 'x', -45.0, 3)
        put((8, 2.5, 8), 6.5, .6, 'y', 45.0, 2, up='+x')
        put((8, 3, 8), 6, .5, 'y', 22.5, 2, up='-z')
        put((8, 3.5, 8), 5.5, .5, 'y', -22.5, 1, up='-x')
        put(e, 3, .45, 'x', -45.0, 3)
        put(f, 3, .45, 'z', -45.0, 2)
    else:                                           # leaning with the wind
        a = put((10, 0, 8), 9, .9, 'z', 45.0, 0)
        b = put((10, 0, 8), 9, .85, 'z', 22.5, 0)
        c = put((10, 0, 7.7), 7.5, .75, 'x', -45.0, 1)
        d = put((10, 0, 8.3), 7.5, .75, 'x', 45.0, 1)
        e = put((9, 0, 8), 6, .7, 'z', -22.5, 1)
        put(part((10, 0, 8), a, .45), 6, .55, 'x', 45.0, 2)
        put(part((10, 0, 8), a, .7), 5, .5, 'x', -22.5, 2)
        put(part((10, 0, 8), b, .5), 6, .55, 'x', -45.0, 1)
        put(part((10, 0, 8), b, .75), 4.5, .5, 'z', 45.0, 3)
        put(part((10, 0, 7.7), c, .55), 5, .5, 'z', -22.5, 2)
        put(part((10, 0, 8.3), d, .75), 4, .5, 'x', -22.5, 2)
        put(a, 3.5, .45, 'z', 22.5, 3)
        put(b, 3.5, .45, 'z', 45.0, 2)
        put(e, 4, .45, 'x', 22.5, 3)
    return {'ambientocclusion': False,
            'textures': {'twig': 'dune:block/dry_bush', 'particle': 'dune:block/dry_bush'},
            'elements': els}


# ---------------------------------------------------------------- write
def dump(path, data, compact=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(data, f, separators=(',', ':') if compact else None, indent=None if compact else 1)
        f.write('\n')


def png(path, im):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path)


def main():
    for n, twigs in rolling():
        dump(os.path.join(MOD, 'virevoltant', '%d.json' % n), {'twigs': twigs}, compact=True)
        print('rolling bush %d: %d twigs' % (n, len(twigs)))
    png(os.path.join(MOD, 'textures', 'misc', 'virevoltant.png'), bark(16, 16, TONES, 5))
    # block bushes: greyer and duller, they also stand on other planets and in built scenery
    grey = [(68, 56, 45), (104, 88, 68), (134, 117, 90), (160, 146, 118)]
    png(os.path.join(KUBE, 'dune', 'textures', 'block', 'dry_bush.png'), bark(16, 16, grey, 9))
    # half of them keep the look of the vanilla dead bush
    variants = [{'model': 'minecraft:block/dead_bush', 'weight': 16}]
    for n in range(1, 5):
        model = dry_bush(n)
        dump(os.path.join(KUBE, 'dune', 'models', 'block', 'dry_bush_%d.json' % n), model)
        print('dry bush %d: %d faces' % (n, sum(len(e['faces']) for e in model['elements'])))
        for turn in (0, 90, 180, 270):
            v = {'model': 'dune:block/dry_bush_%d' % n}
            if turn:
                v['y'] = turn
            variants.append(v)
    dump(os.path.join(KUBE, 'minecraft', 'blockstates', 'dead_bush.json'), {'variants': {'': variants}})


if __name__ == '__main__':
    main()
