"""Voxel shell -> few boxes, and a painter that works in model space (patterns run on across boxes).

Same conventions as vehicles_mod_models: pixels, r = right, u = up, f = forward, 16 = 1 block.
"""
import itertools
import math

import numpy as np

from vehicles_mod_uv import bleed, faces_uv
import vehicles_mod_models as vm

CLEAR = ('glass', 'smoke')


def table(points):
    xs, ys = zip(*sorted(points))
    return lambda f: np.interp(f, xs, ys)


def shell(bone, cr, cu, cf, outer, hollow, mat):
    """Boxes of a body symmetric in r. cr: cuts of the right half, from 0. outer, hollow: (r, u, f) -> bool arrays.

    The hollow never touches the outside, not even by an edge: no hole can appear. Cells nobody sees may join any box.
    """
    mids = [(np.array(c[:-1], float) + np.array(c[1:], float)) / 2 for c in (cr, cu, cf)]
    r, u, f = np.meshgrid(*mids, indexing='ij')
    full = outer(r, u, f)
    n = full.shape

    def grown(a, diagonal):
        p = np.zeros([k + 2 for k in n], bool)
        p[1:-1, 1:-1, 1:-1] = a
        p[0] = p[1]                                            # the mirror plane
        out = np.zeros(n, bool)
        for d in itertools.product((-1, 0, 1), repeat=3):
            if sum(map(abs, d)) <= (3 if diagonal else 1):
                out |= p[1 + d[0]:n[0] + 1 + d[0], 1 + d[1]:n[1] + 1 + d[1], 1 + d[2]:n[2] + 1 + d[2]]
        return out

    void = np.zeros(n, bool)
    edge = np.zeros(n, bool)
    edge[-1] = edge[:, 0] = edge[:, -1] = edge[:, :, 0] = edge[:, :, -1] = True
    cave = full & hollow(r, u, f) & ~grown(~full, True) & ~edge
    solid = full & ~cave
    names = np.empty(n, object)
    for i in itertools.product(*map(range, n)):
        names[i] = mat(r[i], u[i], f[i]) if solid[i] else None
    clear = np.isin(names.astype(str), CLEAR)
    seen = solid & (grown(~solid | clear, False) | edge)
    left = solid.copy()
    for i in sorted(zip(*np.nonzero(seen)), key=lambda i: (i[1], i[2], i[0])):
        if not left[i]:
            continue
        m = names[i]
        ok = left & ((names == m) | (~seen & ~clear & (m not in CLEAR)))
        best = None
        for order in itertools.permutations(range(3)):
            lo, hi = list(i), [k + 1 for k in i]
            for ax in order:
                for side in (-1, 1):
                    while True:
                        a, b = list(lo), list(hi)
                        if side < 0:
                            a[ax], b[ax] = lo[ax] - 1, lo[ax]
                        else:
                            a[ax], b[ax] = hi[ax], hi[ax] + 1
                        if a[ax] < 0 or b[ax] > n[ax]:
                            break
                        s = tuple(slice(x, y) for x, y in zip(a, b))
                        if not ok[s].all() or not seen[s].any():
                            break
                        if side < 0:
                            lo[ax] -= 1
                        else:
                            hi[ax] += 1
            s = tuple(slice(x, y) for x, y in zip(lo, hi))
            score = (seen[s] & left[s]).sum()
            if best is None or score > best[0]:
                best = (score, lo, hi, s)
        _, lo, hi, s = best
        left[s] = False
        r0, r1, u0, u1, f0, f1 = cr[lo[0]], cr[hi[0]], cu[lo[1]], cu[hi[1]], cf[lo[2]], cf[hi[2]]
        if r0 == 0:
            vm.cube(bone, -r1, r1, u0, u1, f0, f1, m)
        else:
            vm.pair(bone, (r0, r1), (u0, u1), (f0, f1), m)


# ---------------------------------------------------------------- painter
def grain(p, seed):
    """One random value in -1..1 for each whole cell of p."""
    i = np.floor(p).astype(np.int64)
    h = (i[..., 0] * 73856093) ^ (i[..., 1] * 19349663) ^ (i[..., 2] * 83492791) ^ (seed * 2654435)
    h = (h ^ (h >> 13)) * 1274126177 & 0xffffffff
    return ((h ^ (h >> 16)) & 0xffff) / 32767.5 - 1


def cloud(p, size, seed):
    """Smooth noise in -1..1."""
    q = np.asarray(p, float) / size
    i = np.floor(q)
    t = q - i
    t = t * t * (3 - 2 * t)
    out = 0
    for d in itertools.product((0, 1), repeat=3):
        w = np.prod([t[..., k] if d[k] else 1 - t[..., k] for k in range(3)], axis=0)
        out = out + w * grain(i + np.array(d), seed)
    return out


class Solid:
    """Half pixel occupancy of the opaque boxes of a bone, to find real edges and corners."""

    def __init__(self, cubes):
        cubes = [c for c in cubes if c['mat'] not in CLEAR]
        if not cubes:
            cubes = [{'min': [999, 999, 999], 'size': [1, 1, 1]}]
        lo = np.min([c['min'] for c in cubes], 0) - 6
        hi = np.max([np.add(c['min'], c['size']) for c in cubes], 0) + 6
        self.lo = np.floor(lo)
        self.g = np.zeros(np.ceil((hi - self.lo) * 2).astype(int) + 1, bool)
        for c in cubes:
            a = np.round((np.array(c['min']) - self.lo) * 2).astype(int)
            b = np.round((np.add(c['min'], c['size']) - self.lo) * 2).astype(int)
            self.g[a[0]:b[0], a[1]:b[1], a[2]:b[2]] = True

    def __call__(self, p):
        i = np.floor((p - self.lo) * 2).astype(int)
        good = ((i >= 0) & (i < self.g.shape)).all(-1)
        i = np.clip(i, 0, np.array(self.g.shape) - 1)
        return self.g[i[..., 0], i[..., 1], i[..., 2]] & good


NORMAL = {'top': (0, 1, 0), 'bottom': (0, -1, 0), 'right': (1, 0, 0), 'left': (-1, 0, 0), 'front': (0, 0, 1), 'back': (0, 0, -1)}
SHADE = {'top': 1.12, 'bottom': 0.74, 'front': 1.0, 'back': 0.88, 'right': 0.94, 'left': 0.94}


def face_corners(c):
    (r0, u0, f0), (w, h, l) = c['min'], c['size']
    r1, u1, f1 = r0 + w, u0 + h, f0 + l
    return {'top': [(r1, u1, f0), (r0, u1, f0), (r0, u1, f1), (r1, u1, f1)],
            'bottom': [(r1, u0, f0), (r0, u0, f0), (r0, u0, f1), (r1, u0, f1)],
            'front': [(r1, u1, f1), (r0, u1, f1), (r0, u0, f1), (r1, u0, f1)],
            'back': [(r0, u1, f0), (r1, u1, f0), (r1, u0, f0), (r0, u0, f0)],
            'right': [(r1, u1, f0), (r1, u1, f1), (r1, u0, f1), (r1, u0, f0)],
            'left': [(r0, u1, f1), (r0, u1, f0), (r0, u0, f0), (r0, u0, f1)]}


def paint(model, size, pal, seed=7):
    """Texture of a model. pal[mat] = {'color', 'wear', 'grain', 'edge', 'marks'}; marks(p, face, rgb) draws the lines."""
    tw, th = size
    tex = np.zeros((th, tw, 4))
    for b in model.bones:
        solid = Solid(b['cubes'])
        for c in b['cubes']:
            spec = pal[c['mat']]
            for face, (u, v, w, h) in faces_uv(c).items():
                if w <= 0 or h <= 0:
                    continue
                q = np.array(face_corners(c)[face], float)
                i, j = (np.arange(w) + 0.5) / w, (np.arange(h) + 0.5) / h
                p = q[0] + i[None, :, None] * (q[1] - q[0]) + j[:, None, None] * (q[3] - q[0])
                n = np.array(NORMAL[face], float)
                ti, tj = [(a / np.linalg.norm(a)) for a in (q[1] - q[0], q[3] - q[0])]
                out = np.zeros((h, w, 4))
                rgb = np.ones((h, w, 3)) * np.array(spec['color'], float)
                out[..., 3] = spec.get('alpha', 255)
                inside = p - n * 0.5
                if not spec.get('flat'):
                    wear = spec.get('wear', 0.1)
                    rgb *= (1 + wear * (0.6 * cloud(inside, 11, seed) + 0.5 * cloud(inside, 4, seed + 1)))[..., None]
                    rgb *= (1 + spec.get('grain', 0.035) * grain(inside, seed + 2))[..., None]
                    stain = spec.get('stain')
                    if stain:
                        k = np.clip(cloud(inside * (1, 0.45, 1), 6, seed + 3) * 1.6 - 0.35, 0, 1)[..., None] * stain[1]
                        rgb = rgb * (1 - k) + np.array(stain[0], float) * k
                if 'marks' in spec:
                    got = spec['marks'](p, face, rgb, out)
                    rgb = got if got is not None else rgb
                if not spec.get('flat'):
                    rgb *= SHADE[face]
                if not spec.get('flat') and c['mat'] not in CLEAR:
                    lip = np.zeros((h, w))
                    dim = np.zeros((h, w))
                    for d in (ti, -ti, tj, -tj):
                        lip = np.maximum(lip, ~solid(p - n * 0.6 + d * 1.0) & ~solid(p + n * 0.6 + d * 1.0))
                        for reach, k in ((1.0, 0.16), (2.0, 0.08), (3.0, 0.05)):
                            dim += k * solid(p + n * 0.6 + d * reach)
                    rgb *= (1 + spec.get('edge', 0.16) * lip)[..., None]
                    rgb *= (1 - np.minimum(dim, 0.42))[..., None]
                out[..., :3] = rgb
                tex[v:v + h, u:u + w] = out
            bleed(tex, c)
    from PIL import Image
    return Image.fromarray(np.clip(tex, 0, 255).astype(np.uint8), 'RGBA')
