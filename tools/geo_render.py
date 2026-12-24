"""Tiny software renderer for GeckoLib geo.json (painter's algorithm, flat shading).
Usage: python geo_render.py out.png geo1.json[:dz] [geo2.json:dz ...] --tex tex.png"""
import json, sys, math
import numpy as np
from PIL import Image, ImageDraw


def rot(rx, ry, rz):
    # GeckoLib convention: x,y negated, matrix Z * Y * X, so X turns the vertices first
    rx, ry, rz = math.radians(-rx), math.radians(-ry), math.radians(rz)
    X = np.array([[1, 0, 0], [0, math.cos(rx), -math.sin(rx)], [0, math.sin(rx), math.cos(rx)]])
    Y = np.array([[math.cos(ry), 0, math.sin(ry)], [0, 1, 0], [-math.sin(ry), 0, math.cos(ry)]])
    Z = np.array([[math.cos(rz), -math.sin(rz), 0], [math.sin(rz), math.cos(rz), 0], [0, 0, 1]])
    return Z @ Y @ X


def load(path, dz, tex):
    g = json.load(open(path))['minecraft:geometry'][0]
    bones = {b['name']: b for b in g['bones']}

    def chain(b):
        out = []
        while b:
            out.append(b)
            b = bones.get(b.get('parent'))
        return out  # child first

    quads = []
    for b in g['bones']:
        ch = chain(b)
        for c in b.get('cubes', []):
            o, s = np.array(c['origin'], float), np.array(c['size'], float)
            inf = c.get('inflate', 0)
            o, s = o - inf, s + 2 * inf
            corners = np.array([[o[0] + s[0] * i, o[1] + s[1] * j, o[2] + s[2] * k]
                                for i in (0, 1) for j in (0, 1) for k in (0, 1)])
            if 'rotation' in c:
                p = np.array(c.get('pivot', [0, 0, 0]), float)
                corners = (corners - p) @ rot(*c['rotation']).T + p
            for bb in ch:
                if 'rotation' in bb:
                    p = np.array(bb.get('pivot', [0, 0, 0]), float)
                    corners = (corners - p) @ rot(*bb['rotation']).T + p
            corners[:, 2] += dz
            fu = c['uv']['north']
            (u0, v0), (uw, vh) = fu['uv'], fu['uv_size']
            N = 3  # subdivide faces so the texture shows on the sheet
            for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
                a, b, cc, d = corners[list(f)]
                for i in range(N):
                    for j in range(N):
                        def P(s, t):
                            return a + (b - a) * s + (d - a) * t + (a - b + cc - d) * s * t
                        s0, s1, t0, t1 = i / N, (i + 1) / N, j / N, (j + 1) / N
                        q = np.array([P(s0, t0), P(s1, t0), P(s1, t1), P(s0, t1)])
                        px = tex.getpixel((min(tex.width - 1, int(u0 + uw * (i + .5) / N)), min(tex.height - 1, int(v0 + vh * (j + .5) / N))))
                        quads.append((q, np.array(px[:3], float)))
    return quads


def render(quads, yaw, pitch, size=520, scale=None):
    R = rot(-pitch, -yaw, 0)
    light = np.array([0.4, 0.8, -0.45]); light /= np.linalg.norm(light)
    allp = np.concatenate([q for q, _ in quads])
    ctr = (allp.max(0) + allp.min(0)) / 2
    tp = [((q - ctr) @ R.T, c) for q, c in quads]
    ext = max(np.abs(np.concatenate([q for q, _ in tp])[:, :2]).max(), 1)
    sc = scale or size * 0.45 / ext
    img = Image.new('RGB', (size, size), (225, 196, 150))
    d = ImageDraw.Draw(img)
    tp.sort(key=lambda t: -t[0][:, 2].mean())
    for q, c in tp:
        n = np.cross(q[1] - q[0], q[2] - q[0])
        if np.linalg.norm(n) < 1e-9:
            continue
        n /= np.linalg.norm(n)
        if n[2] > 0:
            continue  # backface (camera looks +z)
        sh = 0.45 + 0.55 * abs(float(n @ light))
        pts = [(size / 2 + p[0] * sc, size / 2 - p[1] * sc) for p in q]
        d.polygon(pts, fill=tuple(int(min(255, x * sh)) for x in c), outline=None)
    return img


if __name__ == '__main__':
    out = sys.argv[1]
    tex = Image.open(sys.argv[sys.argv.index('--tex') + 1]).convert('RGBA')
    quads = []
    for a in sys.argv[2:sys.argv.index('--tex')]:
        p, _, dz = a.partition(':')
        quads += load(p, float(dz or 0), tex)
    views = [(0, 0, 'face'), (35, 20, '3/4'), (90, 0, 'profil'), (150, 25, 'arriere')]
    tiles = [render(quads, y, p) for y, p, _ in views]
    sheet = Image.new('RGB', (520 * 2, 520 * 2))
    for i, t in enumerate(tiles):
        ImageDraw.Draw(t).text((10, 10), views[i][2], fill=(40, 20, 10))
        sheet.paste(t, ((i % 2) * 520, (i // 2) * 520))
    sheet.save(out)
