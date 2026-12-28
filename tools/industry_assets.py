#!/usr/bin/env python3
# Textures, block models, blockstates and texts of the three industries (server_scripts/dune_industry.js).
#   python -X utf8 tools/industry_assets.py [sheet.png]     write everything (safe to run again)
import json, sys, random, zlib
from pathlib import Path
from PIL import Image, ImageDraw
from industry_text import LANGS, T

ASSETS = Path(__file__).resolve().parent.parent / 'server/kubejs/assets/dune'
INK = (38, 30, 28, 255)

# ---------- item shapes: 1 light, 2 middle, 3 dark, a mark, b second mark; '.' or space empty ----------
SHAPES = {
    'chunk': ['', '', '      1122', '    11a22223', '   112222a233', '   12a222233', '  1122222a2233', '  122a22222333', '  1222222a2333', '   22a2223333', '    3333333'],
    'grit': ['', '', '', '', '', '       1', '     12  a2', '    1a22 1223', '   122322a22 1', '  12a2231222a23', '  2232223a232233', '   3333333333'],
    'tangle': ['', '', '  1      2', '   1  3  2  1', '    1 3 2  1', '  2  13 2 1  3', '   2  312 1  3', '    2 3 21  3', '     231 2 3', '    1 3 2 31', '   1 3   2  1', '  1 3     2  1'],
    'bundle': ['', '', '', '   111111111', '  2222222222a', '  1111111111a', '  2222aaaa222', '  1111aaaa111', '  2222222222a', '  3333333333a', '   333333333'],
    'billet': ['', '', '', '', '    11111111111', '   11111111111 3', '  2222222222233', '  2222222222233', '  2222222222233', '  2222222222233', '  333333333333'],
    'shard': ['', '', '  11      3', '  122    32', '   122   2', '    12      11', '          1223', '  3     112233', '  23     2233', '  223     33   1', '   33         23'],
    'plate': ['', '', '  111111111111', '  1a22222222a3', '  122222222223', '  122222222223', '  122222222223', '  122222222223', '  122222222223', '  122222222223', '  1a22222222a3', '  333333333333'],
    'pile': ['', '', '', '', '', '', '       11', '     112221', '   11222a2221', '  1222a222222233', ' 1222222a2223333', '  333333333333'],
    'sheet': ['', '  111111111', '  1111111111a', '  12222222211a', '  11111111111', '  12222222221', '  11111111111', '  12222222221', '  11111111111', '  12222221111', '  11111111111', '  33333333333'],
    'coil': ['', '', '     111111', '   1122332211', '  12233  33221', '  123      321', '  123      321', '  12233  33221', '   2222332222', '     333333 32', '             32'],
    'cloth': ['', '', '   11111111111', '  1aaaaaaaaaa13', '  12222222222233', '  1222222222223', '  1aaaaaaaaaa23', '  1222222222223', '  1222222222223', '  1aaaaaaaaaa23', '   33333333333'],
    'stem': ['', '           aa', '          122a', '         123', '    a   123', '    aa 123', '      123', '     123  aa', '    123    a', '   123', '  123', '  33'],
    'reel': ['', '  bbbbbbbbbbbb', '  bbbbbbbbbbbb', '     111111', '     222222', '     333333', '     111111', '     222222', '     333333', '     111111', '  bbbbbbbbbbbb', '  bbbbbbbbbbbb'],
    'broken': ['', '  bbbbb  bbbb', '  bbbbbb  bbb', '     11      1', '     22  1  2', '   1 3   2 3', '    2  11111', '   3   222  2', '     3 333   3', '     11   1', '  bbbbb   bbbbb', '  bbbbbbb  bbbb'],
    'die': ['', '', '    11111111', '   1222222223', '  122222222223', '  1222    2223', '  1222    2223', '  1222    2223', '  1222    2223', '  122222222223', '   1222222223', '    33333333'],
    'spool': ['', '  bbbbbbbbbbbb', '  bbbbbbbbbbbb', '      1223', '      1223', '      1223', '      1223', '      1223', '      1223', '      1223', '  bbbbbbbbbbbb', '  bbbbbbbbbbbb'],
}
BLACK = ((110, 108, 122), (66, 62, 76), (38, 34, 46))     # stravidium
STEEL = ((216, 220, 226), (154, 162, 172), (96, 104, 116))
WIRE = ((188, 206, 204), (120, 148, 150), (68, 92, 98))
PULP = ((214, 156, 92), (180, 116, 62), (124, 76, 44))
PAPER = ((240, 222, 188), (214, 190, 150), (160, 134, 100))
GREEN = ((150, 164, 96), (108, 124, 66), (70, 82, 44))
WOOD = (150, 106, 62)
# item: (shape, three colours, mark, second mark)
ITEMS = {
    'stravidium_ore': ('chunk', ((170, 140, 108), (132, 104, 80), (92, 70, 56)), (38, 34, 46), None),
    'grit': ('grit', BLACK, (196, 160, 110), None),
    'fibre_raw': ('tangle', BLACK, None, None),
    'fibre_wip': ('tangle', ((160, 156, 172), (110, 104, 122), (70, 62, 82)), None, None),
    'fibre': ('bundle', BLACK, (196, 160, 110), None),
    'billet': ('billet', ((150, 150, 164), (104, 104, 118), (66, 64, 78)), None, None),
    'billet_q1': ('billet', ((170, 176, 188), (120, 128, 140), (78, 84, 96)), None, None),
    'billet_q2': ('billet', ((196, 202, 212), (144, 154, 166), (96, 106, 118)), None, None),
    'billet_q3': ('billet', ((230, 234, 240), (182, 194, 208), (124, 140, 158)), None, None),
    'brittle': ('shard', ((150, 122, 110), (110, 86, 80), (70, 54, 52)), None, None),
    'plate_b': ('plate', STEEL, (86, 130, 190), None),
    'plate_a': ('plate', ((242, 244, 248), (190, 200, 214), (126, 140, 160)), (240, 190, 70), None),
    'residue': ('pile', ((196, 120, 70), (150, 84, 50), (96, 54, 36)), (232, 150, 60), None),
    'plant_fibre': ('bundle', GREEN, (120, 86, 52), None),
    'wet_pulp': ('pile', ((190, 120, 70), (148, 88, 54), (100, 62, 44)), (96, 164, 214), None),
    'pulp': ('pile', PULP, (240, 208, 150), None),
    'spice_paper': ('sheet', PAPER, (214, 134, 64), None),
    'rope': ('coil', PULP, None, None),
    'spice_cloth': ('cloth', PAPER, (206, 120, 56), None),
    'board': ('plate', ((198, 146, 90), (164, 112, 66), (116, 76, 46)), (96, 62, 38), None),
    'cloth_atreides': ('cloth', ((92, 154, 108), (50, 112, 72), (30, 72, 48)), (24, 34, 30), None),
    'cloth_harkonnen': ('cloth', ((86, 78, 82), (48, 42, 46), (28, 22, 26)), (170, 36, 34), None),
    'cloth_corrino': ('cloth', ((244, 214, 122), (210, 170, 62), (146, 112, 40)), (132, 36, 40), None),
    'cloth_fremen': ('cloth', ((206, 170, 120), (168, 130, 84), (116, 86, 56)), (64, 120, 196), None),
    'cloth_smugglers': ('cloth', ((148, 158, 168), (100, 112, 124), (62, 72, 84)), (222, 196, 140), None),
    'cloth_bene_gesserit': ('cloth', ((96, 82, 120), (60, 48, 82), (36, 28, 52)), (20, 18, 24), None),
    'vine_cut': ('stem', GREEN, (172, 188, 110), None),
    'vine_soaked': ('stem', ((110, 140, 110), (74, 106, 84), (46, 70, 58)), (110, 180, 220), None),
    'vine_stripped': ('stem', ((214, 222, 190), (174, 186, 150), (120, 132, 100)), (214, 222, 190), None),
    'thread_wip': ('coil', ((200, 210, 170), (150, 166, 130), (100, 114, 90)), None, None),
    'thread': ('coil', WIRE, None, None),
    'reel_wip': ('reel', ((200, 210, 170), (150, 166, 130), (100, 114, 90)), None, WOOD),
    'reel': ('reel', WIRE, None, WOOD),
    'reel_broken': ('broken', WIRE, None, WOOD),
    'die_coarse': ('die', ((190, 186, 180), (140, 136, 130), (94, 90, 86)), None, None),
    'die_fine': ('die', ((240, 164, 112), (196, 110, 70), (132, 70, 46)), None, None),
    'die_finest': ('die', ((250, 214, 112), (214, 170, 60), (146, 112, 40)), None, None),
    'spool': ('spool', ((190, 142, 92), (150, 106, 62), (104, 72, 42)), None, WOOD),
}
# the holes of the dies get smaller; the billets count their baths
HOLES = {'die_fine': [(5, 6), (10, 6), (5, 7), (10, 7), (5, 8), (10, 8)], 'die_finest': [(x, y) for y in (5, 6, 7, 8) for x in (6, 7, 8, 9) if not (x in (7, 8) and y in (6, 7))]}
DOTS = {'billet_q1': 1, 'billet_q2': 2, 'billet_q3': 3}


def icon(name):
    shape, tones, mark, mark2 = ITEMS[name]
    img = Image.new('RGBA', (16, 16))
    colour = {'1': tones[0], '2': tones[1], '3': tones[2], 'a': mark or tones[0], 'b': mark2 or tones[2]}
    for y, row in enumerate(SHAPES[shape]):
        assert len(row) <= 16, (shape, row)
        for x, c in enumerate(row[:16]):
            if c in colour:
                img.putpixel((x, y), tuple(colour[c]) + (255,))
    for x, y in HOLES.get(name, []):
        img.putpixel((x, y), tuple(tones[1]) + (255,))
    for i in range(DOTS.get(name, 0)):
        for x, y in ((4 + 3 * i, 7), (5 + 3 * i, 7), (4 + 3 * i, 8), (5 + 3 * i, 8)):
            img.putpixel((x, y), (240, 190, 70, 255))
    out = img.copy()
    for y in range(16):
        for x in range(16):
            if img.getpixel((x, y))[3] == 0 and any(0 <= x + a < 16 and 0 <= y + b < 16 and img.getpixel((x + a, y + b))[3]
                                                    for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                out.putpixel((x, y), INK)
    return out


# ---------- the three blocks ----------
def tile(name, base, grain, streak, often):
    r = random.Random(zlib.crc32(name.encode()))
    img = Image.new('RGBA', (16, 16))
    for y in range(16):
        for x in range(16):
            d = r.randint(-grain, grain)
            c = streak if (x + 2 * y + r.randint(0, 2)) % often == 0 else base
            img.putpixel((x, y), tuple(max(0, min(255, v + d)) for v in c) + (255,))
    return img


TILES = {'rock': ((150, 116, 86), 12, (44, 38, 54), 7), 'fibre': ((48, 42, 58), 8, (110, 106, 124), 5),
         'leaf': ((110, 122, 64), 16, (150, 158, 90), 4), 'twig': ((104, 76, 48), 10, (70, 50, 32), 3),
         'vine': ((52, 80, 56), 14, (120, 148, 150), 6)}


def box(x1, y1, z1, x2, y2, z2, mat, rot=None):
    return (x1, y1, z1, x2, y2, z2, mat, rot)


def turned(x1, y1, z1, x2, y2, z2, mat, angle, axis='y'):
    return box(x1, y1, z1, x2, y2, z2, mat, {'angle': angle, 'axis': axis, 'origin': [8, 0 if axis == 'y' else y1, 8]})


BLOCKS = {
    # a low dark rock, fibres standing out of its cracks
    'ind_stravidium_rock': [box(2, 0, 3, 13, 6, 14, 'rock'), box(4, 6, 5, 11, 10, 11, 'rock'), box(10, 0, 1, 15, 4, 7, 'rock'),
                            turned(6, 8, 6, 7, 14, 7, 'fibre', 22.5, 'z'), turned(9, 6, 9, 10, 12, 10, 'fibre', -22.5, 'x'),
                            box(3, 6, 11, 4, 9, 12, 'fibre')],
    # a creosote bush: several stems from one foot, tufts at their ends
    'ind_creosote': [box(7, 0, 7, 9, 7, 9, 'twig'), turned(7.5, 3, 7.5, 8.5, 12, 8.5, 'twig', 22.5, 'x'),
                     turned(7.5, 3, 7.5, 8.5, 12, 8.5, 'twig', -22.5, 'z'), box(4, 8, 4, 8, 12, 8, 'leaf'), box(8, 10, 6, 13, 15, 11, 'leaf'),
                     box(5, 6, 9, 10, 10, 14, 'leaf'), box(1, 7, 7, 5, 10, 11, 'leaf'), box(9, 5, 2, 13, 9, 6, 'leaf')],
    # a ground vine: runners lying across each other, a few tips raised
    'ind_vine': [box(0, 0, 6, 16, 1.5, 7.5, 'vine'), box(9, 0, 0, 10.5, 1.2, 16, 'vine'), turned(0, 0, 8, 16, 1, 9.2, 'vine', 45),
                 turned(1, 0, 4, 15, 0.8, 5, 'vine', -22.5), box(3, 0, 10, 4, 5, 11, 'vine'), box(12, 0, 3, 13, 4, 4, 'vine'),
                 box(2, 4, 9, 5, 6, 12, 'leaf'), box(11, 3, 2, 14, 5, 5, 'leaf')],
}


def model(boxes):
    mats = sorted({b[6] for b in boxes})
    tex = {m: 'dune:block/obj/ind_%s' % m for m in mats}
    tex['particle'] = tex[boxes[0][6]]
    els = []
    for x1, y1, z1, x2, y2, z2, mat, rot in boxes:
        size = [x2 - x1, y2 - y1, z2 - z1]
        sides = {'north': (0, 1), 'south': (0, 1), 'east': (2, 1), 'west': (2, 1), 'up': (0, 2), 'down': (0, 2)}
        el = {'from': [x1, y1, z1], 'to': [x2, y2, z2],
              'faces': {f: {'uv': [0, 0, min(16, max(1, size[u])), min(16, max(1, size[v]))], 'texture': '#' + mat} for f, (u, v) in sides.items()}}
        if rot:
            el['rotation'] = rot
        els.append(el)
    return {'parent': 'minecraft:block/block', 'textures': tex, 'elements': els}


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding='utf-8', newline='\n')


def write_art():
    for name in ITEMS:
        p = ASSETS / 'textures/item' / ('ind_%s.png' % name)
        p.parent.mkdir(parents=True, exist_ok=True)
        icon(name).save(p)
    for name, spec in TILES.items():
        p = ASSETS / 'textures/block/obj' / ('ind_%s.png' % name)
        p.parent.mkdir(parents=True, exist_ok=True)
        tile(name, *spec).save(p)
    for name, boxes in BLOCKS.items():
        write(ASSETS / 'models/block' / (name + '.json'), json.dumps(model(boxes), separators=(',', ':')) + '\n')
        write(ASSETS / 'models/item' / (name + '.json'), '{ "parent": "dune:block/%s" }\n' % name)
        write(ASSETS / 'blockstates' / (name + '.json'), json.dumps({'variants': {'': {'model': 'dune:block/' + name}}}, indent=2) + '\n')


# our keys go as one block at the end of each language file; the rest of the file is left as it is
OWN = ('"block.dune.ind_', '"item.dune.ind_', '"dune.ind.')


def write_langs():
    for i, lang in enumerate(LANGS):
        path = ASSETS / 'lang' / (lang + '.json')
        raw = path.read_bytes().decode('utf-8')
        nl = '\r\n' if '\r\n' in raw else '\n'
        lines = raw.rstrip().split(nl)
        assert lines[-1].strip() == '}', path
        body = [l for l in lines[:-1] if not l.strip().startswith(OWN)]
        body[-1] = body[-1].rstrip().rstrip(',') + ','
        ind = body[-1][:len(body[-1]) - len(body[-1].lstrip())]
        block = ['%s%s: %s,' % (ind, json.dumps(k), json.dumps(v[i], ensure_ascii=False)) for k, v in T.items()]
        block[-1] = block[-1][:-1]
        out = nl.join(body + block + ['}']) + (nl if raw.endswith('\n') else '')
        json.loads(out)
        path.write_bytes(out.encode('utf-8'))


def sheet(path):
    names = list(ITEMS)
    img = Image.new('RGBA', (8 * 96, ((len(names) + 7) // 8) * 108), (139, 139, 139, 255))
    d = ImageDraw.Draw(img)
    for n, name in enumerate(names):
        x, y = (n % 8) * 96, (n // 8) * 108
        big = icon(name).resize((80, 80), Image.NEAREST)
        img.paste(big, (x + 8, y + 4), big)
        d.text((x + 4, y + 90), name[:15], fill=(0, 0, 0, 255))
    img.save(path)


if __name__ == '__main__':
    write_art()
    write_langs()
    if len(sys.argv) > 1:
        sheet(sys.argv[1])
    print('industries: %d icons, %d blocks, %d texts in %d languages' % (len(ITEMS), len(BLOCKS), len(T), len(LANGS)))
