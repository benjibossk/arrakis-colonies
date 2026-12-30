#!/usr/bin/env python3
# Chusuk and Ecaz: writes the item textures and models and the 11 language files. Safe to run again.
#   python -X utf8 tools/chz_assets.py
import json, os
from PIL import Image, ImageDraw
from chz_text import LANGS, T

ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'server', 'kubejs', 'assets', 'dune')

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
}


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
    write_langs()
    print('chz assets written: %d item icons, %d texts' % (len(ITEMS), len(T)))
