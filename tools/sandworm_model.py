"""Generate a detailed 3D sandworm (GeckoLib geo + texture) overriding sandworm_mod assets.
Segment: ringed cylinder of armour plates. Head: three-petal mouth with crystal teeth rings.
Model space: pixels, axis of the worm = Z, mouth toward -Z. Cross-section ~16 px."""
import json, math, random, os
from PIL import Image, ImageDraw

OUT = 'server/kubejs/assets/sandworm_mod'
TW = TH = 128
# texture swatches (u, v, w, h)
SW = {'skin': (0, 0, 32, 32), 'plate': (32, 0, 32, 32), 'groove': (64, 0, 32, 32),
      'tooth': (96, 0, 32, 32), 'throat': (0, 32, 32, 32), 'lip': (32, 32, 32, 32),
      'gum': (64, 32, 32, 32)}


def faces(sw):
    u, v, w, h = SW[sw]
    f = {'uv': [u + 2, v + 2], 'uv_size': [w - 4, h - 4]}
    return {k: dict(f) for k in ('north', 'south', 'east', 'west', 'up', 'down')}


def cube(origin, size, sw, rot=None, pivot=None, inflate=0):
    c = {'origin': [round(x, 3) for x in origin], 'size': [round(x, 3) for x in size], 'uv': faces(sw)}
    if rot:
        c['rotation'] = [round(x, 3) for x in rot]
        c['pivot'] = [round(x, 3) for x in (pivot or [0, 0, 0])]
    if inflate:
        c['inflate'] = inflate
    return c


def ring(z0, depth, r, thick, n, sw, phase=0.0, cz=0.0):
    """n plates arranged around the Z axis at radius r (outer face at r)."""
    out = []
    w = 2 * r * math.tan(math.pi / n) + 0.25
    for i in range(n):
        a = phase + 360.0 * i / n
        # plate on top (+Y) then rotated about Z axis through (0,cz)
        o = [-w / 2, cz + r - thick, z0]
        out.append(cube(o, [w, thick, depth], sw, rot=[0, 0, a], pivot=[0, cz, 0]))
    return out


def geo(bones, bw, bh, off):
    return {'format_version': '1.12.0', 'minecraft:geometry': [{
        'description': {'identifier': 'geometry.unknown', 'texture_width': TW, 'texture_height': TH,
                        'visible_bounds_width': bw, 'visible_bounds_height': bh, 'visible_bounds_offset': off},
        'bones': bones}]}


def segment():
    # blocky octagonal segment, dark hide with a lighter rim band
    cubes = [cube([-5.5, -5.5, -6], [11, 11, 12], 'skin')]
    cubes += ring(-6, 12, 8.0, 3.0, 8, 'skin', phase=22.5)
    cubes += ring(-6, 2.0, 8.4, 1.2, 8, 'groove', phase=22.5)       # overlapping lip of the segment
    cubes += ring(-1, 1.0, 8.2, 0.6, 8, 'groove', phase=22.5)
    return geo([{'name': 'segment', 'pivot': [0, 0, 0], 'cubes': cubes}], 2, 2.5, [0, 0.75, 0])


def head():
    bones = []
    body = [cube([-5.5, -5.5, -3], [11, 11, 9], 'skin')]
    body += ring(-3, 9, 8.0, 3.0, 8, 'skin', phase=22.5)
    body += ring(-4.5, 2.5, 8.8, 2.4, 8, 'lip', phase=22.5)          # thick mouth rim
    body.append(cube([-6.6, -6.6, -3.4], [13.2, 13.2, 0.4], 'gum'))   # pale mouth face
    body.append(cube([-1.1, -1.1, -3.6], [2.2, 2.2, 0.3], 'throat'))  # gullet in the centre
    bones.append({'name': 'body', 'pivot': [0, 0, 0], 'cubes': body})
    # dense ring of radial baleen teeth converging on the gullet
    rnd = random.Random(3)
    teeth = []
    for row, (n, r0, lmin, lmax, w) in enumerate([(56, 6.6, 4.2, 5.4, 0.45), (36, 4.4, 2.2, 3.2, 0.4)]):
        for i in range(n):
            ang = 360.0 * (i + 0.5 * row) / n + rnd.uniform(-2, 2)
            ln = rnd.uniform(lmin, lmax)
            z = -3.75 - row * 0.25 - rnd.uniform(0, 0.25)
            tilt = rnd.uniform(-2, 2)
            teeth.append(cube([-w / 2, r0 - ln, z], [w, ln, 0.3], 'tooth',
                              rot=[tilt, 0, ang], pivot=[0, 0, z]))
    bones.append({'name': 'teeth', 'parent': 'body', 'pivot': [0, 0, 0], 'cubes': teeth})
    return geo(bones, 4, 4, [0, 0.5, 0])


def texture():
    rnd = random.Random(7)
    img = Image.new('RGBA', (TW, TH), (0, 0, 0, 0))
    px = img.load()
    base = {'skin': (92, 70, 52), 'plate': (120, 92, 66), 'groove': (40, 46, 48),
            'tooth': (214, 206, 200), 'throat': (96, 56, 30), 'lip': (150, 112, 74), 'gum': (196, 186, 178)}
    for name, (u, v, w, h) in SW.items():
        r, g, b = base[name]
        cells = [(rnd.uniform(0, w), rnd.uniform(0, h)) for _ in range(22)]
        for y in range(h):
            for x in range(w):
                n = rnd.uniform(-1, 1)
                if name in ('plate', 'skin', 'lip'):
                    # overlapping scales: staggered rows, arc edge dark, crown lit
                    sw_, sh_ = (4, 3) if name != 'lip' else (5, 4)
                    row = y // sh_
                    lx = (x + (sw_ // 2) * (row % 2)) % sw_ - (sw_ - 1) / 2
                    ly = y % sh_
                    dd = math.hypot(lx / (sw_ / 2), (ly - sh_) / sh_)
                    n += 1.3 * (1 - dd) - (2.4 if dd > 0.92 else 0)
                    if name == 'skin':
                        n += -2.5 if y % 16 in (0, 1) else 0   # segment grooves
                        n += 0.8 * math.sin(x * 0.4 + y * 0.15)  # broad mottling
                if name == 'tooth':
                    n = n * 0.4 + (y / h) * -1.2  # crystal fade
                if name == 'throat':
                    n *= 0.5
                k = 14 * n
                c = (int(max(0, min(255, r + k))), int(max(0, min(255, g + k))), int(max(0, min(255, b + k))))
                if name == 'tooth':
                    c = (c[0], min(255, c[1] + 6), min(255, c[2] + 14))
                px[u + x, v + y] = c + (255,)
    return img


if __name__ == '__main__':
    os.makedirs(OUT + '/geo', exist_ok=True)
    os.makedirs(OUT + '/textures/entity', exist_ok=True)
    json.dump(segment(), open(OUT + '/geo/worm_segment.geo.json', 'w'), indent=1)
    json.dump(head(), open(OUT + '/geo/worm_segment_head.geo.json', 'w'), indent=1)
    t = texture()
    t.save(OUT + '/textures/entity/worm_segment_texture.png')
    t.save(OUT + '/textures/entity/worm_head_segment_texture.png')
    print('ok')
