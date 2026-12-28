# The sandsnork (dune_snork.js): the item, a thin telescopic tube out of the fremkit, and the low heap
# of sand drawn over a buried player (SandsnorkRenderer). Boxes on a small palette texture.
# python tools/snork_model.py [sheet.png]   the sheet is an offline drawing of both models
import json, math, os, random, sys
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ITEM = os.path.join(ROOT, 'server', 'kubejs', 'assets', 'dune')
MOD = os.path.join(ROOT, 'mods-src', 'dune-worms', 'src', 'main', 'resources', 'assets', 'dune_worms')

# one 4x4 tile of the texture for each material
COLORS = {
    'metal': (74, 66, 58), 'steel': (112, 102, 90), 'copper': (176, 112, 68), 'rubber': (36, 32, 30),
    'filter': (156, 140, 110), 'cord': (128, 92, 56), 'dark': (20, 18, 16),
    'sand': (218, 190, 138), 'sand2': (206, 176, 124), 'sand3': (228, 202, 152), 'sand4': (188, 158, 110),
}
NAMES = list(COLORS)


def texture():
    rnd = random.Random(7)
    im = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    for i, name in enumerate(NAMES):
        for y in range(4):
            for x in range(4):
                d = rnd.randint(-9, 9) if name.startswith('sand') or name == 'filter' else rnd.randint(-5, 5)
                c = tuple(max(0, min(255, v + d)) for v in COLORS[name])
                im.putpixel((i % 4 * 4 + x, i // 4 * 4 + y), c + (255,))
    return im


def box(x0, y0, z0, x1, y1, z1, mat):
    return (x0, y0, z0, x1, y1, z1, mat)


def tube(cx, cz, base):
    """The three nested lengths, their collars and the filter cap, from the height base."""
    out = []
    def post(w, a, b, mat):
        out.append(box(cx - w / 2, base + a, cz - w / 2, cx + w / 2, base + b, cz + w / 2, mat))
    post(2.4, 0, 4, 'metal')
    post(3.0, 4, 5, 'copper')
    post(1.8, 5, 8.5, 'steel')
    post(2.4, 8.5, 9.3, 'copper')
    post(1.3, 9.3, 12, 'metal')
    post(3.2, 12, 12.8, 'copper')
    post(2.8, 12.8, 13.3, 'dark')     # the slits of the filter
    post(2.6, 13.3, 14.1, 'filter')
    post(3.2, 14.1, 14.8, 'copper')
    return out


def item_boxes():
    out = tube(8, 7, 1.2)
    # the bent mouthpiece and its bite
    out.append(box(6.8, 0.2, 5.8, 9.2, 2.2, 10.5, 'rubber'))
    out.append(box(5.6, 0.0, 10.5, 10.4, 2.4, 11.8, 'rubber'))
    out.append(box(7.2, 0.6, 11.8, 8.8, 1.8, 12.6, 'dark'))
    # a wrist cord tied under the first collar
    out.append(box(9.2, 4.2, 6.6, 11.6, 4.8, 7.4, 'cord'))
    out.append(box(11.0, 1.4, 6.6, 11.6, 4.2, 7.4, 'cord'))
    out.append(box(9.6, 1.4, 6.6, 11.0, 2.0, 7.4, 'cord'))
    return out


def mound_boxes():
    out = []
    # three flat round steps cut in strips, never higher than the eyes of the buried (5)
    for radius, y0, y1, mat in [(14.5, 0, 0.8, 'sand'), (10.5, 0.8, 1.7, 'sand3'), (6.5, 1.7, 2.6, 'sand')]:
        rnd = random.Random(int(radius))
        z = -radius
        while z < radius - 0.01:
            step = min(1.5, radius - z)
            half = math.sqrt(max(0, radius ** 2 - (z + step / 2) ** 2)) + rnd.uniform(-0.6, 0.6)
            out.append(box(round(8 - half, 1), y0, round(8 + z, 2), round(8 + half, 1), y1, round(8 + z + step, 2), mat))
            z += step
    # ripples and clods, so that it is a heap and not a plate
    rnd = random.Random(3)
    for _ in range(34):
        a, r = rnd.random() * 6.283, 3 + rnd.random() * 10
        x, z = 8 + math.cos(a) * r, 8 + math.sin(a) * r
        high = 2.6 if r < 5 else 1.8 if r < 9 else 0.8
        w, d = 0.8 + rnd.random() * 2.2, 0.8 + rnd.random() * 1.2
        out.append(box(round(x, 1), high, round(z, 1), round(x + w, 1), round(high + 0.3 + rnd.random() * 0.5, 1), round(z + d, 1),
                       rnd.choice(['sand2', 'sand4', 'sand3'])))
    # the tube comes out behind the right shoulder, out of the buried one's sight
    out += tube(3.5, 1.5, -1.5)
    return out


def model(boxes, tex, display=None):
    elements = []
    for x0, y0, z0, x1, y1, z1, mat in boxes:
        i = NAMES.index(mat)
        u, v = i % 4 * 4, i // 4 * 4
        dx, dy, dz = x1 - x0, y1 - y0, z1 - z0
        def uv(w, h):
            return [u, v, round(u + min(4, max(0.5, w)), 2), round(v + min(4, max(0.5, h)), 2)]
        faces = {'north': uv(dx, dy), 'south': uv(dx, dy), 'east': uv(dz, dy), 'west': uv(dz, dy),
                 'up': uv(dx, dz), 'down': uv(dx, dz)}
        elements.append({'from': [round(x0, 2), round(y0, 2), round(z0, 2)], 'to': [round(x1, 2), round(y1, 2), round(z1, 2)],
                         'faces': {k: {'uv': a, 'texture': '#0'} for k, a in faces.items()}})
    out = {'textures': {'0': tex, 'particle': tex}, 'elements': elements}
    if display:
        out['display'] = display
    return out


DISPLAY = {
    'gui': {'rotation': [25, 215, 35], 'translation': [0, 0, 0], 'scale': [1.0, 1.0, 1.0]},
    'ground': {'translation': [0, 2, 0], 'scale': [0.5, 0.5, 0.5]},
    'fixed': {'rotation': [0, 90, 45], 'scale': [0.9, 0.9, 0.9]},
    'thirdperson_righthand': {'rotation': [0, 0, 0], 'translation': [0, 1, 1], 'scale': [0.65, 0.65, 0.65]},
    'firstperson_righthand': {'rotation': [0, 45, 10], 'translation': [0, 2, 0], 'scale': [0.65, 0.65, 0.65]},
}


def draw(boxes, tex, yaw, pitch, scale, size, lines=()):
    """Orthographic painting, each face cut in small squares so that the sorting holds."""
    im = Image.new('RGB', size, (52, 56, 66))
    d = ImageDraw.Draw(im)
    cy, sy = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    cp, sp = math.cos(math.radians(pitch)), math.sin(math.radians(pitch))

    middle = (min(b[1] for b in boxes) + max(b[4] for b in boxes)) / 2

    def project(p):
        x, y, z = p[0] - 8, p[1] - middle, p[2] - 8
        x, z = x * cy - z * sy, x * sy + z * cy
        y, z = y * cp - z * sp, y * sp + z * cp
        return (size[0] / 2 + x * scale, size[1] / 2 - y * scale), z

    quads = []
    for b in boxes:
        lo, hi, i = b[0:3], b[3:6], NAMES.index(b[6])
        for axis, side, shade in [(0, 0, .6), (0, 1, .6), (1, 0, .5), (1, 1, 1.0), (2, 0, .8), (2, 1, .8)]:
            a, c = [k for k in range(3) if k != axis]
            na, nc = [max(1, int(math.ceil((hi[k] - lo[k]) / 1.0))) for k in (a, c)]
            for m in range(na):
                for n in range(nc):
                    pts = []
                    for da, dc in [(0, 0), (1, 0), (1, 1), (0, 1)]:
                        p = [0, 0, 0]
                        p[axis] = hi[axis] if side else lo[axis]
                        p[a] = lo[a] + (hi[a] - lo[a]) * (m + da) / na
                        p[c] = lo[c] + (hi[c] - lo[c]) * (n + dc) / nc
                        pts.append(project(p))
                    colour = tex.getpixel((i % 4 * 4 + m % 4, i // 4 * 4 + n % 4))[:3]
                    quads.append((sum(q[1] for q in pts) / 4, [q[0] for q in pts], tuple(int(v * shade) for v in colour)))
    for _, pts, colour in sorted(quads, key=lambda q: q[0]):
        d.polygon(pts, fill=colour)
    for p, q, colour in lines:
        d.line([project(p)[0], project(q)[0]], fill=colour, width=2)
    return im


def sheet(path, tex):
    item, mound = item_boxes(), mound_boxes()
    eye = [((-10, 5.1, 8), (26, 5.1, 8), (90, 220, 255))]     # the eyes of the buried, 0.32 block up
    views = [draw(item, tex, a, p, 24, (420, 440)) for a, p in [(30, 20), (90, 0), (215, 30)]]
    views += [draw(mound, tex, 35, 35, 11, (420, 440)), draw(mound, tex, 90, 0, 11, (420, 440), eye),
              draw(mound, tex, 0, 90, 11, (420, 440))]
    out = Image.new('RGB', (1260, 880))
    for i, v in enumerate(views):
        out.paste(v, (i % 3 * 420, i // 3 * 440))
    out.save(path)


if __name__ == '__main__':
    tex = texture()
    for base, name, ns, boxes, display in [(ITEM, 'sand_snorkel', 'dune', item_boxes(), DISPLAY),
                                           (MOD, 'sand_mound', 'dune_worms', mound_boxes(), None)]:
        os.makedirs(os.path.join(base, 'textures', 'item', 'obj'), exist_ok=True)
        tex.save(os.path.join(base, 'textures', 'item', 'obj', name + '.png'))
        with open(os.path.join(base, 'models', 'item', name + '.json'), 'w', newline='\n') as f:
            json.dump(model(boxes, f'{ns}:item/obj/{name}', display), f, separators=(',', ':'))
    if len(sys.argv) > 1:
        sheet(sys.argv[1], tex)
    print('ok')
