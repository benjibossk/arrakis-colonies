"""Writes the models and textures of mods-src/dune-defenses. Usage: python -X utf8 tools/defenses_mod_assets.py
The skins are painted here, pixel by pixel: five tones a material, light edge at the top left, dark edge at the
bottom right, no blur and no fractional pixel."""
import json, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import defenses_mod_models as dm
import signet_dune
import vehicles_mod_assets as va

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'mods-src', 'dune-defenses')
RES = os.path.join(ROOT, 'src', 'main', 'resources')
GLOW = ('amber', 'cold')
_STEEL = ((40, 44, 50), (58, 64, 70), (80, 87, 92), (106, 114, 117), (146, 154, 154))
_DARK = ((14, 16, 20), (22, 25, 30), (31, 35, 41), (43, 48, 55), (60, 66, 74))
PAL = {
    'atreides': {
        'plate': ((20, 40, 40), (31, 58, 54), (42, 76, 68), (56, 96, 84), (88, 134, 114)),
        'panel': ((26, 48, 46), (44, 76, 70), (62, 100, 90), (82, 124, 110), (122, 164, 142)),
        'trim': ((98, 58, 40), (152, 102, 54), (200, 150, 76), (232, 190, 108), (252, 228, 156)),
        'band': ((134, 120, 98), (178, 164, 136), (208, 196, 168), (228, 218, 194), (246, 240, 222)),
        'plaque': ((134, 120, 98), (178, 164, 136), (208, 196, 168), (228, 218, 194), (246, 240, 222)),
        'mark': (34, 84, 76), 'steel': _STEEL, 'dark': _DARK,
        'hatch': ((34, 36, 42), (50, 53, 60), (66, 70, 77), (84, 89, 96), (114, 119, 124)),
        'red': ((66, 14, 14), (104, 24, 20), (142, 34, 28), (178, 52, 40), (214, 92, 66))},
    'harkonnen': {
        'plate': ((12, 12, 16), (22, 22, 27), (33, 33, 39), (45, 45, 53), (70, 71, 81)),
        'panel': ((22, 22, 27), (38, 39, 46), (53, 54, 62), (70, 72, 81), (102, 104, 114)),
        'trim': ((40, 41, 48), (60, 62, 70), (82, 84, 93), (106, 109, 118), (146, 149, 156)),
        'band': ((22, 22, 27), (38, 39, 46), (53, 54, 62), (70, 72, 81), (102, 104, 114)),
        'plaque': ((12, 12, 16), (20, 20, 25), (27, 27, 33), (36, 36, 43), (62, 63, 72)),
        'mark': (172, 44, 34), 'steel': _STEEL, 'dark': _DARK,
        'hatch': ((18, 18, 22), (29, 29, 35), (41, 42, 49), (56, 57, 65), (82, 84, 93)),
        'red': ((66, 14, 14), (104, 24, 20), (142, 34, 28), (178, 52, 40), (214, 92, 66))}}
LIGHT = {'amber': ((232, 140, 52), (255, 196, 92), (255, 236, 170)), 'cold': ((150, 190, 220), (206, 228, 244), (244, 250, 255))}


def segments(n):
    """Where the plates of a long face meet: every 16 pixels, counted from the middle."""
    if n < 28: return []
    k = round(n / 16); return [round(n * i / k) for i in range(1, k)]


def tones(rng, mat, w, h):
    """The tone (0 dark to 4 light) of every pixel of a face."""
    t = np.full((h, w), 2)
    if min(w, h) <= 2:
        t[:] = 2; t[0, :] = 3
        if h > 2: t[-1, :] = 1
        if w > 2: t[:, 0] = 3; t[:, -1] = 1; t[0, 0] = 4
        return t
    if mat in ('plate', 'panel', 'hatch', 'dark', 'steel', 'plaque'):    # short brushed strokes, like a cast plate
        for _ in range(w * h // 26):
            x, y, n = rng.integers(w), rng.integers(h), rng.integers(2, 6)
            t[y, x:x + n] = 1 if rng.random() < .55 else 3
    elif mat == 'trim':                                                   # diagonal sheen
        yy, xx = np.mgrid[:h, :w]; t[(xx + yy) % 9 < 2] = 3
    elif mat == 'band':
        t[rng.random((h, w)) < .08] = 1
    cols, rows = segments(w), segments(h)
    if mat in ('plate', 'hatch'):
        for x in cols: t[:, x - 1] = 0; t[:, x] = 3
        for y in rows: t[y - 1, :] = 0; t[y, :] = 3
    t[0, :] = 3; t[:, 0] = 3; t[-1, :] = 0; t[:, -1] = 0
    if min(w, h) >= 6:
        t[0, :] = 4 if mat != 'dark' else 3
        t[-2, 1:-1] = np.minimum(t[-2, 1:-1], 1)
        t[0, -1] = 1; t[-1, 0] = 1
    if mat == 'panel' and min(w, h) >= 10:                                # a sunk field in a two pixel frame
        t[2, 2:-2] = 0; t[2:-2, 2] = 0; t[-3, 2:-2] = 3; t[2:-2, -3] = 3
    if mat == 'hatch':
        for x0, x1 in zip([0] + cols, cols + [w]):                        # slots in every square of the hatch
            for y0, y1 in zip([0] + rows, rows + [h]):
                if x1 - x0 < 12 or y1 - y0 < 12: continue
                for i in (4, 7, 10): t[y0 + i, x0 + 4:x1 - 4] = 0; t[y0 + i + 1, x0 + 4:x1 - 4] = 3
    if mat in ('plate', 'steel') and min(w, h) >= 12:                     # a rivet in every corner of every plate
        for x0, x1 in zip([0] + cols, cols + [w]):
            for y0, y1 in zip([0] + rows, rows + [h]):
                for x in (x0 + 2, x1 - 4):
                    for y in (y0 + 2, y1 - 4): t[y, x] = 4; t[y + 1, x] = 0
    return t


def paint(model, size, house, seed=7):
    tex = np.zeros((size[1], size[0], 4), np.uint8); rng = np.random.default_rng(seed)
    mask = np.asarray(signet_dune.emblem(house)) > 0
    for bone in model.bones:
        for c in bone['cubes']:
            mat = c['mat']
            for face, (u, v, w, h) in va.faces_uv(c).items():
                if w <= 0 or h <= 0: continue
                if mat in LIGHT:
                    t = np.ones((h, w), int)
                    if min(w, h) > 2: t[:] = 2; t[0, :] = t[-1, :] = 0; t[:, 0] = t[:, -1] = 0
                    rgb = np.array(LIGHT[mat])[t]
                else:
                    rgb = np.array(PAL[house][mat])[tones(rng, mat, w, h)]
                    if mat == 'plaque' and w >= 31 and h >= 31:
                        x, y = (w - 31) // 2, (h - 31) // 2; rgb[y:y + 31, x:x + 31][mask] = PAL[house]['mark']
                tex[v:v + h, u:u + w, :3] = rgb; tex[v:v + h, u:u + w, 3] = 255
    return Image.fromarray(tex, 'RGBA')


def document(model, size):
    return {'texture': list(size), 'bones': [{'name': b['name'], 'parent': b['parent'], 'pivot': list(b['pivot']),
            'cubes': [{'min': c['min'], 'size': c['size'], 'uv': c['uv'], 'mat': c['mat']} for c in b['cubes']]} for b in model.bones]}


def check(model, name):
    """Straight boxes on whole pixels, and a stowed head that stays between the guides and under the hatch."""
    bad = []
    for b in model.bones:
        if any(b['rot']): bad.append(f'{b["name"]}: turned at rest')
        for c in b['cubes']:
            (x, y, z), (w, h, l) = c['min'], c['size']
            if any(v != int(v) for v in (x, y, z, w, h, l)) or min(w, h, l) < 1: bad.append(f'{b["name"]}: {c}')
            if name in dm.HOUSES and not b['name'].startswith('door'):
                far = max(abs(x), abs(x + w)), max(abs(z), abs(z + l))
                if y < 0 or y + h > 141 or max(far) > 40 or min(far) > 24: bad.append(f'{b["name"]} leaves the well: {c}')
    if bad: sys.exit(name + '\n' + '\n'.join(bad))


# ---- the turret control: a block like Create's, a casing with a turning plate on it ----
CASE = ((46, 30, 22), (74, 50, 34), (100, 70, 46), (126, 90, 60), (152, 112, 76))


def bevel(ramp, w=16, h=16, seed=1, mat='steel'):
    return np.array(ramp)[tones(np.random.default_rng(seed), mat, w, h)]


def block_textures(house='atreides'):
    """control_side, control_top, control_bottom, control_screen (off, on)."""
    brass, steel, dark = PAL['atreides']['trim'], _STEEL, _DARK
    side = np.zeros((16, 16, 3), int); side[:] = bevel(steel)                 # a steel frame, planks sunk in it
    side[2:14, 2:14] = np.array(CASE)[1]
    for y in range(2, 14):
        k = (y - 2) % 4; side[y, 2:14] = np.array(CASE)[(3, 2, 2, 0)[k]]
    rng = np.random.default_rng(5)
    for _ in range(14): x, y = rng.integers(3, 11), rng.integers(2, 14); side[y, x:x + 3] = np.array(CASE)[1 if (y - 2) % 4 else 2]
    side[2, 2:14] = CASE[0]; side[2:14, 2] = CASE[0]
    top = bevel(steel, seed=3); top[3:13, 3:13] = bevel(dark, 10, 10, 4, 'dark'); top[6:10, 6:10] = bevel(brass, 4, 4, 2, 'trim')
    for a, b in ((7, 1), (7, 13), (1, 7), (13, 7)): top[a:a + 2, b:b + 2] = brass[3]      # four marks: the turret turns on this plate
    rim = bevel(brass, seed=6, mat='trim')
    bottom = bevel(steel, seed=8); bottom[6:10, 6:10] = dark[0]; bottom[5, 5:11] = bottom[10, 5:11] = dark[2]; bottom[5:11, 5] = bottom[5:11, 10] = dark[2]
    out = {'control_side': side, 'control_top': top, 'control_rim': rim, 'control_bottom': bottom}
    for name, ink, back in (('control_screen', (70, 96, 92), (20, 28, 32)), ('control_screen_on', (255, 196, 92), (52, 34, 18))):
        s = bevel(brass, seed=9, mat='trim'); s[:] = bevel(brass, 16, 16, 9, 'trim'); f = np.zeros((7, 10, 3), int); f[:] = back
        f[3, 1:4] = f[3, 6:9] = ink; f[0:2, 4:6] = ink; f[5:7, 4:6] = ink; f[2:5, 4:6] = back; f[3, 4:6] = ink    # a sight: cross with a dot
        s[4:13, 2:14] = bevel(brass, 12, 9, 9, 'trim'); s[5:12, 3:13] = f; out[name] = s
    return out


def block_files():
    for name, rgb in block_textures().items():
        p = os.path.join(RES, 'assets/dune_defenses/textures/block', name + '.png'); os.makedirs(os.path.dirname(p), exist_ok=True)
        Image.fromarray(rgb.astype(np.uint8), 'RGB').save(p, optimize=True)
    def box(a, b, tex, skip=()): return {'from': a, 'to': b, 'faces': {f: {'texture': '#' + (tex.get(f) or tex['side'])} for f in ('north', 'east', 'south', 'west', 'up', 'down') if f not in skip}}
    el = [box([0, 0, 0], [16, 2, 16], {'side': 'side', 'down': 'bottom', 'up': 'side'}),
          box([1, 2, 1], [15, 10, 15], {'side': 'side'}, ('up', 'down'))]
    for x in (0, 14):
        for z in (0, 14): el.append(box([x, 2, z], [x + 2, 10, z + 2], {'side': 'side'}, ('up', 'down')))
    el += [box([0, 10, 0], [16, 13, 16], {'side': 'rim', 'up': 'rim', 'down': 'rim'}), box([1, 13, 1], [15, 16, 15], {'side': 'top'}, ('down',))]
    for a, b, f in (([2, 2, 0], [14, 11, 1], 'north'), ([2, 2, 15], [14, 11, 16], 'south'), ([0, 2, 2], [1, 11, 14], 'west'), ([15, 2, 2], [16, 11, 14], 'east')):
        b = list(b); b[1] = 10
        el.append({'from': a, 'to': b, 'faces': {g: {'texture': '#screen' if g == f else '#rim', **({'uv': [2, 4, 14, 12]} if g == f else {})} for g in ('north', 'east', 'south', 'west')}})
    for name, screen in (('turret_control', 'control_screen'), ('turret_control_on', 'control_screen_on')):
        t = {k: 'dune_defenses:block/control_' + k for k in ('side', 'top', 'bottom', 'rim')}
        va.save_json(os.path.join(RES, 'assets/dune_defenses/models/block', name + '.json'), {'parent': 'block/block', 'textures': {**t, 'screen': 'dune_defenses:block/' + screen, 'particle': t['side']}, 'elements': el})
    va.save_json(os.path.join(RES, 'assets/dune_defenses/blockstates/turret_control.json'), {'variants': {
        f'assembled={on},facing={side}': {'model': 'dune_defenses:block/turret_control' + ('_on' if on == 'true' else ''), **({'y': y} if y else {})}
        for on in ('false', 'true') for side, y in (('north', 0), ('east', 90), ('south', 180), ('west', 270))}})
    va.save_json(os.path.join(RES, 'assets/dune_defenses/models/item/turret_control.json'), {'parent': 'dune_defenses:block/turret_control'})


def models():
    for house in dm.HOUSES:
        yield house, house, dm.BUILD[house](), 1024
        yield 'missile_' + house, house, dm.missile(house), 64


def main():
    block_files()
    for name, house, m, width in models():
        check(m, name); size = va.pack_uv(m, width)
        va.save_json(os.path.join(RES, 'assets/dune_defenses/defense_models', name + '.json'), document(m, size))
        p = os.path.join(RES, 'assets/dune_defenses/textures/entity', name + '.png'); os.makedirs(os.path.dirname(p), exist_ok=True)
        paint(m, size, house).save(p, optimize=True)
        print(name, size, sum(len(b['cubes']) for b in m.bones), 'boxes')


if __name__ == '__main__':
    main()
