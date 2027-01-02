"""Generates the dune_vehicles mod assets (models, textures, icons, data, lang) and previews.

Usage: python tools/vehicles_mod_assets.py [preview_dir]
"""
import copy
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vehicles_mod_models as vm
from vehicles_mod_buggies import BUGGIES, EMBLEMS, HOUSES, PALETTES
from vehicles_mod_data import write_data
from vehicles_mod_icons import write_icons

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'mods-src', 'dune-vehicles')
RES = os.path.join(ROOT, 'src', 'main', 'resources')
ASSETS = os.path.join(RES, 'assets', 'dune_vehicles')
STORY = ('royal_cart',)          # scenery of the story: no item, no icon

VARIANTS = {
    'neutral': {'hull': (158, 142, 114), 'accent': (101, 94, 82), 'membrane': (196, 190, 170)},
    'harkonnen': {'hull': (52, 50, 54), 'accent': (128, 46, 34), 'membrane': (140, 116, 112)},
    'atreides': {'hull': (58, 92, 66), 'accent': (188, 174, 128), 'membrane': (170, 196, 168)},
    'smugglers': {'hull': (170, 112, 62), 'accent': (54, 108, 112), 'membrane': (206, 178, 140)},
}
BASE = {
    'sandbike': {'hull': (160, 126, 80), 'accent': (96, 64, 44)},
    'buggy': {'pattern': 'comb', 'ground': (38, 60, 50), 'sign': (202, 198, 172), 'sign2': (150, 146, 104), 'coat': (76, 101, 88), 'gold': (150, 146, 104), 'trim': (98, 84, 66), 'iron': (44, 46, 46), 'plate': (50, 54, 52), 'kit': (146, 150, 138), 'kit2': (158, 128, 72),
              'pale': (150, 152, 140), 'tire': (34, 34, 35), 'lug': (46, 46, 47), 'metal': (100, 104, 104), 'eye': (206, 74, 40),
              'glass': (196, 208, 206), 'seat': (70, 56, 44), 'cloth': (136, 122, 92)},
    'groundcar': {'hull': (150, 128, 98), 'accent': (92, 70, 50)},
    'royal_cart': {'hull': (120, 96, 68), 'accent': (190, 152, 78)},
    'suspensor_sled': {'bronze': (72, 55, 44), 'accent': (108, 86, 62), 'seat': (90, 58, 36), 'deck': (68, 60, 54),
                       'blue': (34, 50, 92), 'gold': (188, 154, 78), 'screen': (18, 22, 30), 'glow': (250, 214, 140)},
    'suspensor_scarab': {'shell': (47, 40, 36), 'oiled': (122, 88, 52), 'sandstone': (178, 146, 98), 'wood': (60, 42, 30), 'joint': (22, 18, 16), 'vent': (14, 11, 10),
                         'leather': (166, 118, 78), 'smoke': (36, 30, 28), 'glow': (255, 196, 112)},
}
PLATES = ('coat', 'plate', 'pale', 'trim', 'iron', 'band', 'kit', 'kit2', 'steel', 'patch', 'hazard')
FIXED = {'dark': (58, 52, 46), 'metal': (112, 112, 116), 'engine': (82, 76, 72), 'tire': (44, 40, 38),
         'seat': (92, 58, 38), 'cloth': (146, 120, 84), 'lamp': (255, 224, 150), 'eye': (232, 150, 46),
         'glass': (150, 200, 214), 'smoke': (70, 54, 46), 'glow': (120, 214, 228)}


def size_px(cube):
    # the texels that are painted; the game itself lays the box UV out with the exact sizes (see bleed)
    return [int(math.floor(s)) for s in cube['size']]


def pack_uv(model, width=256):
    cubes = [c for b in model.bones for c in b['cubes']]
    x = y = row = 0
    for c in sorted(cubes, key=lambda c: -(size_px(c)[1] + size_px(c)[2])):
        dx, dy, dz = c['size']
        w, h = math.ceil(2 * dz + 2 * dx - 1e-6) + 1, math.ceil(dz + dy - 1e-6) + 1
        if x + w > width:
            x, y, row = 0, y + row, 0
        c['uv'] = [x, y]
        x, row = x + w, max(row, h)
    height = 64
    while height < y + row:
        height *= 2
    return width, height


def faces_uv(c):
    """Texture rectangles (u, v, w, h) of the six faces, named in friendly directions."""
    u, v = c['uv']
    dx, dy, dz = size_px(c)
    return {'top': (u + dz, v, dx, dz), 'bottom': (u + dz + dx, v, dx, dz),
            'right': (u, v + dz, dz, dy), 'front': (u + dz, v + dz, dx, dy),
            'left': (u + dz + dx, v + dz, dz, dy), 'back': (u + 2 * dz + dx, v + dz, dx, dy)}


def noise(rng, h, w, amp):
    return rng.integers(-amp, amp + 1, (h, w, 1))


def paint_face(rng, mat, face, w, h, pal):
    if mat not in pal and mat not in FIXED and mat != 'emblem':          # painted magenta before, in the texture of the game too
        raise KeyError('no colour for the material ' + mat)
    color = np.array(pal['ground'] if mat == 'emblem' else pal.get(mat, FIXED.get(mat)), float)
    img = np.zeros((h, w, 4))
    img[..., :3] = color
    img[..., 3] = 255
    yy, xx = np.mgrid[0:h, 0:w]
    shade = {'top': 1.12, 'bottom': 0.72, 'front': 1.0, 'back': 0.9, 'right': 0.96, 'left': 0.96}[face]
    img[..., :3] *= shade
    img[..., :3] += noise(rng, h, w, 6)
    edge = (xx == 0) | (yy == 0) | (xx == w - 1) | (yy == h - 1)
    if mat in ('hull', 'accent'):
        if min(w, h) >= 3:
            img[..., :3][edge] *= 0.78
        if w > 10:
            img[:, w // 2, :3] *= 0.82
        if h > 6 and face not in ('top', 'bottom'):
            img[h - 2, 1:w - 1, :3] *= 0.86
            img[1, 1:w - 1, :3] *= 1.1
        if w >= 6 and h >= 5:
            for px, py in ((2, 2), (w - 3, 2), (2, h - 3), (w - 3, h - 3)):
                img[py, px, :3] *= 1.28
        # sand wear along the bottom edge
        if face not in ('top', 'bottom') and h >= 4:
            m = (yy >= h - 2) & (rng.random((h, w)) < 0.25)
            img[..., :3][m] = img[..., :3][m] * 0.6 + np.array((196, 164, 108)) * 0.4
    elif mat == 'vent':                     # thin upright blades over a dark intake
        img[..., :3][:, 1::2] = np.array(pal['oiled'], float) * 0.85
    elif mat == 'emblem':                   # the sign of the House, centred on each face that has room for it
        img[..., :3] = np.array(pal['ground'], float) * shade + noise(rng, h, w, 4)
        sign = pal['bitmap']
        if min(w, h) >= len(sign):
            top, left = (h - len(sign)) // 2, (w - len(sign[0])) // 2
            for y, line in enumerate(sign):
                for x, dot in enumerate(line):
                    if dot != '.':
                        img[top + y, left + x, :3] = np.array(pal['sign' if dot == '#' else 'sign2'], float) * shade
    elif mat in PLATES:                     # weathered plates of the buggies
        if min(w, h) >= 3:
            img[..., :3][edge] *= 0.84
            img[0, 1:w - 1, :3] *= 1.3
        if mat == 'coat' and pal['pattern'] == 'comb' and min(w, h) >= 5:    # the honeycomb of fine lines of the Atreides paint
            row = yy // 6
            line = ((xx + 5 * (row % 2)) % 10 == 2) & (yy % 6 > 0) | (yy % 6 == 0) & ((xx + 5 * (row % 2)) % 10 < 5)
            line &= rng.random((h, w)) < 0.75
            img[..., :3][line] = img[..., :3][line] * 0.84 + np.array(pal['gold'], float) * 0.16
        elif mat == 'coat' and pal['pattern'] == 'ribs' and min(w, h) >= 5:     # black lacquer: upright ribs that shine
            img[..., :3][xx % 4 == 1] *= 1.35
            img[..., :3][xx % 4 == 2] *= 0.8
        elif mat == 'coat' and pal['pattern'] == 'patch' and min(w, h) >= 7:    # mended with other plates
            for _ in range(w * h // 110 + 1):
                x, y, a, b = rng.integers(1, w - 5), rng.integers(1, h - 4), rng.integers(4, 9), rng.integers(3, 6)
                box = img[y:min(y + b, h - 1), x:min(x + a, w - 1), :3]
                box[:] = box * 0.35 + np.array(pal[('patch', 'trim', 'pale')[rng.integers(3)]], float) * 0.65 * shade
                box[0] *= 1.2
        elif mat == 'coat' and pal['pattern'] == 'dust' and h >= 5:  # sand settled in lines
            img[..., :3][(yy % 5 == 3) & (rng.random((h, w)) < 0.8)] *= 0.88
        elif mat == 'hazard' and min(w, h) >= 3:
            img[..., :3][(xx + yy) // 3 % 2 == 0] *= 0.36
        rate = {'comb': 0.16, 'patch': 0.2, 'dust': 0.1}.get(pal['pattern'], 0.03) if mat == 'coat' else 0.03
        chip = edge & (rng.random((h, w)) < rate) if min(w, h) >= 3 else np.zeros((h, w), bool)
        img[..., :3][chip] = img[..., :3][chip] * 0.55 + np.array((150, 146, 132)) * 0.45
    elif mat == 'lug':
        img[..., :3][edge] *= 1.25
    elif mat == 'metal':
        img[..., :3][edge] *= 0.75
        img[..., :3][(yy == 1) & ~edge] *= 1.3
    elif mat == 'dark':
        img[..., :3][edge] *= 0.8
        img[..., :3][(xx % 4 == 2) & (yy % 4 == 2)] *= 1.35
    elif mat == 'engine':
        img[..., :3][yy % 3 == 0] *= 0.6
        img[..., :3][yy % 3 == 1] *= 1.18
    elif mat == 'tire':
        tread = (yy % 3 == 0) if face in ('front', 'back') else (xx % 3 == 0) if face in ('top', 'bottom') else edge
        img[..., :3][tread] *= 1.6
    elif mat == 'seat':
        img[..., :3][edge] *= 0.72
        img[..., :3][((xx == 1) | (xx == w - 2)) & (yy % 2 == 0)] *= 1.5
    elif mat == 'cloth':
        img[..., :3][(xx + yy) % 2 == 0] *= 0.94
        if w > 4:
            img[:, [1, w - 2], :3] *= 0.7
        if h > 3:
            img[h // 2, :, :3] *= 0.76
    elif mat == 'lamp':
        img[..., :3] = color
        if min(w, h) > 2:
            img[..., :3][edge] = (150, 110, 60)
    elif mat == 'eye':
        img[..., :3][(xx + yy) % 2 == 0] *= 0.8
        img[0, 0, :3] = (255, 236, 190)
    elif mat in ('shell', 'oiled', 'sandstone', 'joint'):
        img[..., :3] = color * shade + (img[..., :3] - color * shade) * 0.5    # half the grain of the others
        # one calm surface: no rivets or frame, only a thin catch of light where a step begins
        if face not in ('top', 'bottom') and h > 1:
            img[0, :, :3] *= 1.1
        elif mat == 'shell' and face == 'top':
            img[..., :3][edge] *= 1.08
    elif mat == 'leather':
        img[..., :3][edge] *= 0.68
    elif mat == 'smoke':
        img[..., :3] = color
        img[..., 3] = 76
        if face not in ('top', 'bottom') and h > 4:     # one reflection, high above the eyes
            img[1, :, :3] = (150, 138, 124)
    elif mat == 'glass':
        img[..., :3] = color
        img[..., 3] = 90
        img[..., 3][(xx + yy) % 9 == 3] = 150
        img[..., :3][edge] = (88, 84, 80)
        img[..., 3][edge] = 255
    return img


def paint_membrane(mat, w, h, pal):
    """Wing and tail planes, drawn with row 0 at the front and column 0 at the left."""
    img = np.zeros((h, w, 4))
    yy, xx = np.mgrid[0:h, 0:w]
    color = np.array(pal['membrane'], float)
    vein = np.array(pal['accent'], float) * 0.75
    img[..., :3] = color
    img[..., 3] = 175
    span = (xx + 0.5) / w          # 0 at the friendly left end of the plane
    chord = (yy + 0.5) / h         # 0 at the front (leading edge)
    if mat in ('wing_l', 'tip_l'):
        span = 1 - span            # span now runs from root to tip on both sides
    ribs = np.zeros((h, w), bool)
    for k, s in enumerate((0.0, 0.34, 0.67, 1.0)):
        ribs |= np.abs(span - s + 0.14 * chord) * w < 0.7
    ribs |= np.abs(chord - 0.45 - 0.2 * span) * h < 0.6
    img[..., :3][ribs] = vein
    img[..., 3][ribs] = 235
    img[0, :, :3] = vein
    img[0, :, 3] = 255
    if mat.startswith('tip'):
        limit = np.sqrt(np.clip(1 - span ** 2.6, 0, 1)) * 0.92 + 0.08
    else:
        limit = 0.80 + 0.2 * np.clip(span * 3, 0, 1)
    outside = chord > limit
    rim = ~outside & (chord > limit - 1.4 / h)
    img[..., :3][rim] = vein
    img[..., 3][rim] = 235
    img[..., 3][outside] = 0
    return img


def bleed(tex, c):
    """The game reads a box with its exact sizes, so a size with a fraction reaches past the painted texels and
    shows a see-through slit. Each of those texels takes the colour of the nearest painted one of the same box."""
    u, v = c['uv']
    dx, dy, dz = c['size']
    own = np.zeros(tex.shape[:2], bool)
    for fu, fv, w, h in faces_uv(c).values():
        own[fv:fv + h, fu:fu + w] = True
    painted = np.argwhere(own)
    if not len(painted):
        return
    for x0, x1, y0, y1 in ((dz, dz + 2 * dx, 0, dz), (0, 2 * dz + 2 * dx, dz, dz + dy)):
        for y in range(v + int(y0), v + math.ceil(y1 - 1e-6)):
            for x in range(u + int(x0), u + math.ceil(x1 - 1e-6)):
                if not own[y, x]:
                    near = painted[np.abs(painted - (y, x)).sum(axis=1).argmin()]
                    tex[y, x] = tex[near[0], near[1]]


def paint(model, size, pal, seed):
    tw, th = size
    tex = np.zeros((th, tw, 4))
    for b in model.bones:
        for c in b['cubes']:
            rng = np.random.default_rng(seed + c['uv'][0] * 977 + c['uv'][1])
            mat = c['mat']
            for face, (u, v, w, h) in faces_uv(c).items():
                if w <= 0 or h <= 0:
                    continue
                if mat in ('wing_r', 'wing_l', 'tip_r', 'tip_l', 'fin', 'fan'):
                    if mat == 'fin':
                        if face != 'right':
                            continue
                        img = paint_membrane('tip_r', w, h, pal)[::-1, ::-1]
                    elif face != 'top':
                        continue   # the two faces of a flat plane coincide: keep only one painted
                    elif mat == 'fan':
                        img = np.concatenate([paint_membrane('tip_r', w // 2, h, pal)[:, ::-1],
                                              paint_membrane('tip_r', w - w // 2, h, pal)], axis=1)[:, ::-1]
                    else:
                        img = paint_membrane(mat, w, h, pal)
                    if mat != 'fin':
                        img = img[::-1, ::-1]   # the game shows the top face with its front at the last row
                else:
                    img = paint_face(rng, mat, face, w, h, pal)
                tex[v:v + h, u:u + w] = img
            if mat not in ('wing_r', 'wing_l', 'tip_r', 'tip_l', 'fin', 'fan'):
                bleed(tex, c)
    return Image.fromarray(np.clip(tex, 0, 255).astype(np.uint8), 'RGBA')


# ---------------------------------------------------------------- preview renderer
def rot_matrix(rx, ry, rz):
    cx, sx, cy, sy, cz, sz = math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry), math.cos(rz), math.sin(rz)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Z @ Y @ X


def quads(model, rots):
    bones = {b['name']: b for b in model.bones}
    out = []
    for b in model.bones:
        chain, cur = [], b
        while cur:
            chain.append(cur)
            cur = bones.get(cur['parent'])
        for c in b['cubes']:
            (r0, u0, f0), (w, h, l) = c['min'], c['size']
            r1, u1, f1 = r0 + w, u0 + h, f0 + l
            rects = faces_uv(c)
            # corners in texture order (u0,v0) (u1,v0) (u1,v1) (u0,v1), matching the game's ModelPart box UV
            corners = {
                'top': [(r1, u1, f0), (r0, u1, f0), (r0, u1, f1), (r1, u1, f1)],
                'bottom': [(r1, u0, f0), (r0, u0, f0), (r0, u0, f1), (r1, u0, f1)],
                'front': [(r1, u1, f1), (r0, u1, f1), (r0, u0, f1), (r1, u0, f1)],
                'back': [(r0, u1, f0), (r1, u1, f0), (r1, u0, f0), (r0, u0, f0)],
                'right': [(r1, u1, f0), (r1, u1, f1), (r1, u0, f1), (r1, u0, f0)],
                'left': [(r0, u1, f1), (r0, u1, f0), (r0, u0, f0), (r0, u0, f1)],
            }
            for face, pts in corners.items():
                u, v, tw, th = rects[face]
                if tw <= 0 or th <= 0:
                    continue
                p = np.array(pts, float)
                for bb in chain:
                    piv = np.array(bb['pivot'], float)
                    rot = rots.get(bb['name'], bb['rot'])
                    p = (p - piv) @ rot_matrix(*rot).T + piv
                out.append((p, (u, v, tw, th)))
    return out


def render(qs, tex, yaw, pitch, size=600, scale=None, bg=(214, 188, 140, 255), panes_last=False):
    t = np.asarray(tex, float)
    cam = rot_matrix(math.radians(pitch), 0, 0) @ rot_matrix(0, math.radians(yaw), 0)
    pts = [(p @ cam.T, uv) for p, uv in qs]
    allp = np.concatenate([p for p, _ in pts])
    lo, hi = allp.min(0), allp.max(0)
    if scale is None:
        scale = (size - 12) / max(hi[0] - lo[0], hi[1] - lo[1])
    mid = (lo + hi) / 2
    color = np.zeros((size, size, 4))
    color[:] = bg
    depth = np.full((size, size), -1e18)
    faces = []
    for p, uv in pts:
        # camera looks along -z of camera space (larger z = closer)
        s = np.stack([(p[:, 0] - mid[0]) * scale + size / 2, size / 2 - (p[:, 1] - mid[1]) * scale, p[:, 2]], 1)
        faces.append((s, uv))
    # panes_last, like the game: what stands behind a glass is never drawn over it
    def clear(uv):
        u, v, tw, th = (int(k) for k in uv)
        return t[v + th // 2, u + tw // 2, 3] <= 200
    faces.sort(key=lambda f: (panes_last and clear(f[1]), f[0][:, 2].mean()))
    for s, (u, v, tw, th) in faces:
        st = np.array([(0, 0), (tw, 0), (tw, th), (0, th)], float)
        for tri in ((0, 1, 2), (0, 2, 3)):
            a, b, c = s[list(tri)]
            det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
            if abs(det) < 1e-6:
                continue
            x0, x1 = max(int(min(a[0], b[0], c[0])), 0), min(int(max(a[0], b[0], c[0])) + 2, size)
            y0, y1 = max(int(min(a[1], b[1], c[1])), 0), min(int(max(a[1], b[1], c[1])) + 2, size)
            if x0 >= x1 or y0 >= y1:
                continue
            ys, xs = np.mgrid[y0:y1, x0:x1] + 0.5
            w1 = ((xs - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (ys - a[1])) / det
            w2 = ((b[0] - a[0]) * (ys - a[1]) - (xs - a[0]) * (b[1] - a[1])) / det
            w0 = 1 - w1 - w2
            inside = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
            z = w0 * a[2] + w1 * b[2] + w2 * c[2]
            ta, tb, tc = st[list(tri)]
            tu = np.clip((w0 * ta[0] + w1 * tb[0] + w2 * tc[0]).astype(int), 0, tw - 1) + u
            tv = np.clip((w0 * ta[1] + w1 * tb[1] + w2 * tc[1]).astype(int), 0, th - 1) + v
            texel = t[tv, tu]
            m = inside & (z > depth[y0:y1, x0:x1] + 1e-6) & (texel[..., 3] > 8)
            al = texel[..., 3:4] / 255
            sub = color[y0:y1, x0:x1]
            blend = sub.copy()
            blend[..., :3] = texel[..., :3] * al[..., 0:1] + sub[..., :3] * (1 - al)
            blend[..., 3] = np.maximum(sub[..., 3], texel[..., 3])
            sub[m] = blend[m]
            opaque = m & (texel[..., 3] > 200)
            depth[y0:y1, x0:x1][opaque] = z[opaque]
    return Image.fromarray(np.clip(color, 0, 255).astype(np.uint8), 'RGBA')


def icon(model, name, tex):
    rots = vm.pose(name, name == 'ornithopter', 1.2)
    yaw, pitch = ICON_VIEW.get(name, (140 if name == 'ornithopter' else 125, 28))
    big = render(quads(model, rots), tex, yaw, pitch, size=256, bg=(0, 0, 0, 0), panes_last=name == 'buggy')
    small = np.array(big.resize((30, 30), Image.LANCZOS))
    out = np.zeros((32, 32, 4), np.uint8)
    out[1:31, 1:31] = small
    solid = out[..., 3] > 90
    out[..., 3] = np.where(solid, 255, 0)
    grown = solid.copy()
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        grown |= np.roll(np.roll(solid, dx, 1), dy, 0)
    out[grown & ~solid] = (40, 28, 20, 255)
    return Image.fromarray(out, 'RGBA')


# A dark body with dark glass reads as a loaf at 32 pixels: its icon alone gets clearer panes and light.
ICON_TINT = {'suspensor_scarab': {'smoke': (132, 160, 168, 255), 'glow': (255, 206, 122, 255), 'lamp': (255, 232, 170, 255)}}


def icon_texture(model, name, tex):
    tints = ICON_TINT.get(name)
    if not tints:
        return tex
    out = tex.copy()
    for bone in model.bones:
        for c in bone['cubes']:
            if c['mat'] in tints:
                for u, v, w, h in faces_uv(c).values():
                    if w > 0 and h > 0:
                        out.paste(tints[c['mat']], (u, v, u + w, v + h))
    return out


# Icons seen from another angle than the usual one: (yaw, pitch).
ICON_VIEW = {'buggy': (48, 24), 'suspensor_scarab': (32, 18)}


def icon_for(model, name, pal, size, tex):
    """The icon of a model; the scarab's is drawn with thicker headlights and intake blades, or they vanish at 32 px."""
    if name not in ICON_TINT:
        return icon(model, name, tex)
    bold = copy.deepcopy(model)
    for bone in bold.bones:
        for c in bone['cubes']:
            front = c['min'][2] > 0
            if c['mat'] == 'lamp' and front:
                c['min'][1] -= 1
                c['size'][1] += 2
                c['size'][2] += 0.6
    size = pack_uv(bold)
    return icon(bold, name, icon_texture(bold, name, paint(bold, size, pal, 7)))


def save_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(data, f, indent=1, ensure_ascii=False)
        f.write('\n')


def bare(model):
    """The vehicle as it leaves the workshop: without the bones of its kits."""
    out = copy.copy(model)
    out.bones = [b for b in model.bones if not (b['name'] + ' ' + (b.get('parent') or '')).count('kit_')]
    return out


def write_buggies():
    """The buggy of every House but the first, which is the plain 'buggy': its own model, texture and icon."""
    for house in HOUSES[1:]:
        model, name = BUGGIES[house](), 'buggy_' + house
        size = pack_uv(model)
        pal = dict(VARIANTS['neutral'], **PALETTES[house])
        pal['bitmap'] = EMBLEMS[house]
        tex = paint(model, size, pal, 7)
        save_json(os.path.join(ASSETS, 'vehicle_models', name + '.json'), {'texture': size, 'bones': model.bones})
        tex.save(os.path.join(ASSETS, 'textures', 'entity', name + '.png'))
        icon_for(bare(model), 'buggy', pal, size, tex).save(os.path.join(ASSETS, 'textures', 'item', name + '.png'))
        print(name, 'texture', size, 'cubes', sum(len(b['cubes']) for b in model.bones))


def main():
    preview = sys.argv[1] if len(sys.argv) > 1 else None
    for d in ('textures/entity', 'textures/item'):
        os.makedirs(os.path.join(ASSETS, d), exist_ok=True)
    for name, build in vm.MODELS.items():
        model = build()
        size = pack_uv(model)
        save_json(os.path.join(ASSETS, 'vehicle_models', name + '.json'),
                  {'texture': size, 'bones': model.bones})
        variants = list(VARIANTS) if name == 'ornithopter' else ['']
        for i, variant in enumerate(variants):
            pal = VARIANTS[variant] if variant else dict(VARIANTS['neutral'], **BASE[name])
            if name == 'buggy':
                pal['bitmap'] = EMBLEMS['atreides']
            tex = paint(model, size, pal, 7)
            suffix = '_' + variant if i else ''
            tex.save(os.path.join(ASSETS, 'textures', 'entity', name + suffix + '.png'))
            if name in ('suspensor_sled', 'suspensor_scarab'):   # lit texels, drawn again at full brightness by the renderer
                lit = Image.new('RGBA', tex.size)
                for bone in model.bones:
                    for c in bone['cubes']:
                        if c['mat'] in ('glow', 'lamp'):
                            for u, v, w, h in faces_uv(c).values():
                                if w > 0 and h > 0:
                                    lit.paste(tex.crop((u, v, u + w, v + h)), (u, v))
                lit.save(os.path.join(ASSETS, 'textures', 'entity', name + '_glow.png'))
            if name not in STORY:
                ic = icon_for(bare(model), name, pal, size, tex)
                ic.save(os.path.join(ASSETS, 'textures', 'item', name + suffix + '.png'))
            if preview:
                shots = []
                if name == 'ornithopter':
                    views = [(True, 140, 24), (True, 180, 90), (False, 90, 4), (False, 140, 22)]
                    if i:
                        views = views[:1]
                else:
                    views = [(False, 140, 22), (False, 90, 0), (False, 0, 5), (False, 40, 35)]
                for flying, yaw, pitch in views:
                    shots.append(render(quads(model, vm.pose(name, flying, 1.0)), tex, yaw, pitch, size=600))
                sheet = Image.new('RGBA', (600 * len(shots), 600))
                for k, s in enumerate(shots):
                    sheet.paste(s, (600 * k, 0))
                os.makedirs(preview, exist_ok=True)
                sheet.save(os.path.join(preview, name + suffix + '.png'))
                if len(bare(model).bones) < len(model.bones):   # the sheet above has every kit on
                    plain = Image.new('RGBA', sheet.size)
                    for k, (flying, yaw, pitch) in enumerate(views):
                        plain.paste(render(quads(bare(model), vm.pose(name, flying, 1.0)), tex, yaw, pitch, size=600),
                                    (600 * k, 0))
                    plain.save(os.path.join(preview, name + '_bare.png'))
        print(name, 'texture', size, 'cubes', sum(len(b['cubes']) for b in model.bones))
    write_buggies()
    write_data(RES, save_json, list(VARIANTS), HOUSES)
    write_icons(ASSETS)


if __name__ == '__main__':
    main()
