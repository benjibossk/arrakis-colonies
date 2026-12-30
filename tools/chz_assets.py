#!/usr/bin/env python3
# Chusuk and Ecaz: writes the item textures and models and the 11 language files. Safe to run again.
#   python -X utf8 tools/chz_assets.py
import json, os
from PIL import Image, ImageDraw
from chz_text import LANGS, T

ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'server', 'kubejs', 'assets', 'dune')

LEAF, LEAF2, POD = (86, 118, 58), (58, 84, 40), (168, 150, 70)
WOOD, WOOD2, PALE, DARK, METAL, COPPER, CORD = (139, 92, 52), (96, 60, 34), (196, 156, 108), (52, 36, 26), (176, 180, 188), (184, 112, 70), (226, 214, 180)


def icon(shapes):
    """16x16 icon: ('r'|'e'|'l'|'p', coordinates, colour); a dark outline is added around what is drawn."""
    im = Image.new('RGBA', (16, 16))
    d = ImageDraw.Draw(im)
    for kind, xy, colour in shapes:
        {'r': d.rectangle, 'e': d.ellipse, 'l': d.line, 'p': d.polygon}[kind](xy, fill=colour + (255,))
    out = im.copy()
    for x in range(16):
        for y in range(16):
            near = [(x + a, y + b) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))]
            if not im.getpixel((x, y))[3] and any(0 <= i < 16 and 0 <= j < 16 and im.getpixel((i, j))[3] for i, j in near):
                out.putpixel((x, y), DARK + (255,))
    return out


def shell(extra=()):
    return [('e', [2, 6, 10, 14], WOOD), ('l', [8, 8, 13, 3], WOOD2), ('e', [5, 9, 7, 11], DARK)] + list(extra)


ITEMS = {
    'chz_billet': [('p', [(2, 11), (10, 3), (13, 6), (5, 14)], WOOD), ('l', [3, 11, 10, 4], PALE), ('p', [(10, 3), (13, 6), (13, 4), (12, 2)], PALE)],
    'chz_shell': shell(),
    'chz_pegstock': [('l', [3, 12, 11, 4], WOOD), ('l', [5, 14, 13, 6], WOOD), ('e', [2, 2, 5, 5], COPPER)],
    'chz_pegs': [('l', [3, 12, 9, 6], PALE), ('e', [9, 3, 12, 6], WOOD2), ('l', [7, 14, 11, 10], PALE), ('e', [11, 8, 13, 10], WOOD2)],
    'chz_strings': [('e', [2, 3, 12, 13], CORD), ('e', [4, 5, 10, 11], DARK), ('l', [10, 11, 14, 14], CORD), ('e', [6, 1, 8, 3], COPPER)],
    'chz_unfinished': shell([('l', [12, 2, 14, 4], PALE), ('l', [11, 1, 12, 2], PALE)]),
    'chz_untuned': shell([('l', [3, 13, 13, 3], CORD), ('e', [12, 1, 14, 3], METAL), ('e', [13, 5, 15, 7], METAL)]),
    'chz_stems': [('l', [3, 13, 9, 2], LEAF), ('l', [6, 14, 12, 3], LEAF2), ('l', [9, 14, 14, 5], LEAF), ('e', [2, 7, 4, 9], LEAF2)],
    'chz_retted': [('l', [3, 13, 9, 2], POD), ('l', [6, 14, 12, 3], WOOD), ('l', [9, 14, 14, 5], POD)],
    'chz_fibre': [('l', [2, 12, 12, 2], CORD), ('l', [4, 13, 13, 4], PALE), ('l', [6, 14, 14, 6], CORD), ('l', [5, 7, 9, 11], COPPER)],
    'chz_rope': [('e', [2, 2, 13, 13], PALE), ('e', [5, 5, 10, 10], WOOD2), ('e', [6, 6, 9, 9], PALE), ('l', [11, 11, 14, 14], CORD)],
    'chz_snare': [('e', [1, 1, 10, 10], PALE), ('e', [3, 3, 8, 8], DARK), ('l', [8, 8, 14, 14], PALE), ('e', [7, 7, 10, 10], METAL)],
}


def vine(stage):
    """16x16 cross texture of the hufuf vine hanging from its trellis: longer, leafier, then in pod."""
    im = Image.new('RGBA', (16, 16))
    d = ImageDraw.Draw(im)
    low = (6, 11, 15)[stage]
    for x0, shift, end in ((4, 1, low), (8, -1, low - 1), (11, 1, low - 3)):
        for y in range(0, max(end, 2) + 1):
            d.point((x0 + (shift if (y // 3) % 2 else 0), y), fill=LEAF2 + (255,))
            if y % 3 == 1:
                side = 1 if (y // 3) % 2 else -1
                d.rectangle([x0 + side, y, x0 + side + (1 if stage else 0), y], fill=LEAF + (255,))
        if stage == 2:
            d.rectangle([x0 - 1, max(end - 2, 0), x0, max(end - 1, 1)], fill=POD + (255,))
    return im


def trellis():
    im = Image.new('RGBA', (16, 16))
    d = ImageDraw.Draw(im)
    for a in (1, 7, 13):
        d.rectangle([a, 0, a + 1, 15], fill=WOOD + (255,))
        d.rectangle([0, a, 15, a + 1], fill=WOOD2 + (255,))
    return im


def write_blocks():
    block = os.path.join(ASSETS, 'textures', 'block')
    os.makedirs(block, exist_ok=True)

    def one(name, model, item):
        write(os.path.join(ASSETS, 'blockstates', name + '.json'), json.dumps({'variants': {'': {'model': 'dune:block/' + name}}}) + '\n')
        write(os.path.join(ASSETS, 'models', 'block', name + '.json'), json.dumps(model) + '\n')
        write(os.path.join(ASSETS, 'models', 'item', name + '.json'), json.dumps(item) + '\n')

    for stage, name in enumerate(('chz_vine', 'chz_vine_grow', 'chz_vine_ripe')):
        vine(stage).save(os.path.join(block, name + '.png'))
        tex = 'dune:block/' + name
        one(name, {'parent': 'minecraft:block/cross', 'render_type': 'minecraft:cutout', 'textures': {'cross': tex}},
            {'parent': 'minecraft:item/generated', 'textures': {'layer0': tex}})
    trellis().save(os.path.join(block, 'chz_trellis.png'))
    faces = {f: {'texture': '#t'} for f in ('up', 'down', 'north', 'south', 'east', 'west')}
    one('chz_trellis', {'parent': 'minecraft:block/block', 'render_type': 'minecraft:cutout',
                        'textures': {'t': 'dune:block/chz_trellis', 'particle': 'dune:block/chz_trellis'},
                        'elements': [{'from': [0, 14, 0], 'to': [16, 15, 16], 'faces': faces}]},
        {'parent': 'dune:block/chz_trellis'})


# ---------- fogwood: boxes of [x1, y1, z1, x2, y2, z2, texture]; our own four shapes ----------
def shape(kind):
    """One block high sculpture standing on y = 0, 16 units tall."""
    if kind == 'spiral':
        turns = [(9, 7), (8.5, 9), (7, 9.5), (5.5, 9), (5, 7), (5.5, 5.5), (7, 5), (8.5, 5.5), (9, 7), (8.5, 8.5), (7, 9), (6, 8), (6.5, 6.5), (7, 7)]
        return [[x, i, z, x + 2, i + 2.0 if i < 13 else 16, z + 2, 'wood'] for i, (x, z) in enumerate(turns)]
    if kind == 'blade':
        return [[7, 0, 7, 9, 3, 9, 'dark'], [4, 3, 7, 12, 4.5, 9, 'dark'], [6, 4.5, 7.5, 10, 12, 8.5, 'wood'], [6.5, 12, 7.5, 9.5, 14, 8.5, 'wood'],
                [7.25, 14, 7.5, 8.75, 16, 8.5, 'wood']]
    if kind == 'sheaf':
        out = [[5.5, 5, 5.5, 10.5, 6.5, 10.5, 'dark']]
        for dx, dz, top in ((-1, -1, 13), (0, -1, 15), (1, -1, 12), (-1, 0, 16), (0, 0, 14), (1, 0, 15), (-1, 1, 12), (0, 1, 16), (1, 1, 13)):
            out.append([7.25 + dx * 1.5, 0, 7.25 + dz * 1.5, 8.75 + dx * 1.5, 7, 8.75 + dz * 1.5, 'wood'])
            out.append([7.25 + dx * 2.6, 7, 7.25 + dz * 2.6, 8.75 + dx * 2.6, top - 1.5, 8.75 + dz * 2.6, 'wood'])
            out.append([7 + dx * 3.2, top - 1.5, 7 + dz * 3.2, 9 + dx * 3.2, top, 9 + dz * 3.2, 'bud'])
        return out
    return [[1, 0, 6.5, 4, 8, 9.5, 'wood'], [12, 0, 6.5, 15, 8, 9.5, 'wood'], [2, 8, 6.75, 5, 12, 9.25, 'wood'], [11, 8, 6.75, 14, 12, 9.25, 'wood'],
            [4, 11, 7, 7, 14, 9, 'wood'], [9, 11, 7, 12, 14, 9, 'wood'], [6, 13, 7, 10, 15.5, 9, 'wood'], [7, 15.5, 7.5, 9, 16, 8.5, 'bud']]


PLANTER = [[2, 0, 2, 14, 5, 14, 'planter'], [3, 5, 3, 13, 5.5, 13, 'soil'], [2, 5, 2, 14, 6, 3, 'planter'], [2, 5, 13, 14, 6, 14, 'planter'],
           [2, 5, 3, 3, 6, 13, 'planter'], [13, 5, 3, 14, 6, 13, 'planter']]


def potted(boxes, k):
    """The same shape, shrunk by k and set in the planter."""
    return PLANTER + [[8 + (a - 8) * k, 5.5 + b * k, 8 + (c - 8) * k, 8 + (d - 8) * k, 5.5 + e * k, 8 + (f - 8) * k, t] for a, b, c, d, e, f, t in boxes]


def fog_blocks():
    out = {'chz_box': PLANTER + [[7.25, 5.5, 7.25, 8.75, 10, 8.75, 'wood'], [6, 9, 7.5, 7.5, 10.5, 8.5, 'bud'], [8.5, 10, 7.5, 10, 11.5, 8.5, 'bud']],
           'chz_box_young': PLANTER + [[7, 5.5, 7, 9, 13, 9, 'wood'], [5, 9, 7.5, 7, 10.5, 8.5, 'wood'], [9, 10.5, 7.5, 11, 12, 8.5, 'wood'],
                                       [4.5, 10, 7, 6.5, 12, 9, 'bud'], [9.5, 11.5, 7, 11.5, 13.5, 9, 'bud'], [6.5, 12.5, 6.5, 9.5, 14, 9.5, 'bud']]}
    for kind in ('spiral', 'blade', 'sheaf', 'arch'):
        out['chz_box_' + kind] = potted(shape(kind), 0.66)
        out['chz_sculpt_' + kind] = [[3, 0, 3, 13, 2, 13, 'base']] + [[a, 2 + b * 0.875, c, d, 2 + e * 0.875, f, t] for a, b, c, d, e, f, t in shape(kind)]
    return out


TEXTURES = {'wood': ((182, 186, 180), (150, 156, 154), (208, 212, 204)), 'dark': ((122, 126, 124), (98, 102, 104), (146, 150, 146)),
            'bud': ((214, 222, 208), (184, 200, 186), (236, 240, 230)), 'planter': ((96, 60, 34), (74, 46, 28), (120, 80, 48)),
            'soil': ((72, 54, 40), (58, 42, 32), (90, 70, 52)), 'base': ((150, 134, 108), (128, 112, 90), (170, 156, 130))}


def grain(name):
    base, low, high = TEXTURES[name]
    im = Image.new('RGBA', (16, 16), base + (255,))
    for x in range(16):
        for y in range(16):
            v = (x * 7 + (y + (x * 5) % 11) // 3 * 13) % 11
            if v < 3:
                im.putpixel((x, y), low + (255,))
            elif v == 7:
                im.putpixel((x, y), high + (255,))
    return im


def element(b):
    a, c = b[0:3], b[3:6]
    faces = {f: {'texture': '#' + b[6]} for f in ('up', 'down', 'north', 'south', 'east', 'west')}
    return {'from': [round(v, 2) for v in a], 'to': [round(v, 2) for v in c], 'faces': faces}


def write_fog():
    for name in TEXTURES:
        grain(name).save(os.path.join(ASSETS, 'textures', 'block', 'chz_fog_' + name + '.png'))
    for name, boxes in fog_blocks().items():
        used = sorted({b[6] for b in boxes})
        textures = {t: 'dune:block/chz_fog_' + t for t in used}
        textures['particle'] = 'dune:block/chz_fog_' + used[-1]
        write(os.path.join(ASSETS, 'blockstates', name + '.json'), json.dumps({'variants': {'': {'model': 'dune:block/' + name}}}) + '\n')
        write(os.path.join(ASSETS, 'models', 'block', name + '.json'),
              json.dumps({'parent': 'minecraft:block/block', 'textures': textures, 'elements': [element(b) for b in boxes]}) + '\n')
        write(os.path.join(ASSETS, 'models', 'item', name + '.json'), json.dumps({'parent': 'dune:block/' + name}) + '\n')


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)


def write_items():
    for name, shapes in ITEMS.items():
        path = os.path.join(ASSETS, 'textures', 'item', name + '.png')
        os.makedirs(os.path.dirname(path), exist_ok=True)
        icon(shapes).save(path)
    # the instrument itself is the baliset we already have: no new one is drawn
    write(os.path.join(ASSETS, 'models', 'item', 'chz_baliset.json'), '{ "parent": "dune:item/wkd_baliset" }\n')


def write_langs():
    for lang in LANGS:
        path = os.path.join(ASSETS, 'lang', lang + '.json')
        with open(path, 'rb') as f:
            raw = f.read().decode('utf-8')
        nl = '\r\n' if '\r\n' in raw else '\n'
        lines = raw.rstrip().split(nl)
        assert lines[-1].strip() == '}', path
        body = [l for l in lines[:-1] if l.strip().split('"')[1:2] != [] and l.strip().split('"')[1] not in T or l.strip() == '{']
        body[-1] = body[-1].rstrip().rstrip(',') + ','
        ind = body[-1][:len(body[-1]) - len(body[-1].lstrip())]
        block = ['%s%s: %s,' % (ind, json.dumps(k), json.dumps(v[lang], ensure_ascii=False)) for k, v in T.items()]
        block[-1] = block[-1][:-1]
        out = nl.join(body + block + ['}']) + (nl if raw.endswith('\n') else '')
        json.loads(out)
        with open(path, 'wb') as f:
            f.write(out.encode('utf-8'))


if __name__ == '__main__':
    write_items()
    write_blocks()
    write_fog()
    write_langs()
    print('chz assets written: %d item icons, %d texts' % (len(ITEMS), len(T)))
