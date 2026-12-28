#!/usr/bin/env python3
# Small wiki gaps: writes textures, models, blockstates, the 11 language files and the books of the loot chests.
#   python -X utf8 tools/wikismall_assets.py                 write everything (safe to run again)
#   python -X utf8 tools/wikismall_assets.py --sheet F.png   also draw every model offline into F.png (no game)
import json, math, os, random, sys, zlib
from PIL import Image, ImageDraw
from wikismall_text import LANGS, T

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'server', 'kubejs')
ASSETS = os.path.join(ROOT, 'assets', 'dune')
CHESTS = os.path.join(ROOT, 'data', 'dune', 'loot_table', 'chests')

# ---------- textures: one 16x16 tile per material ----------
MATS = {  # base colour, grain, pattern
    'silo': ((188, 154, 108), 7, 'plates'), 'dark': ((62, 60, 66), 5, 'plates'), 'copper': ((168, 104, 62), 10, ''),
    'paper': ((224, 214, 190), 4, 'lines'), 'stone': ((112, 98, 86), 9, ''), 'fogwood': ((206, 188, 172), 4, 'mist'),
    'canvas': ((176, 142, 96), 8, 'weave'), 'patch': ((132, 100, 70), 8, 'weave'), 'shade': ((48, 38, 32), 3, ''),
    'pole': ((96, 70, 46), 8, 'grain'), 'white': ((228, 222, 206), 4, 'weave'), 'gold': ((206, 164, 62), 14, ''),
    'crimson': ((132, 36, 40), 6, 'weave'), 'fur': ((196, 198, 204), 16, 'fur'), 'furdark': ((132, 136, 148), 14, 'fur'),
    'rice': ((236, 226, 196), 6, 'grains'), 'sack': ((158, 128, 88), 9, 'weave'), 'bowl': ((122, 78, 48), 7, 'grain'),
    'spice': ((200, 96, 34), 18, ''),
}


def tile(name):
    base, grain, kind = MATS[name]
    r = random.Random(zlib.crc32(name.encode()))
    img = Image.new('RGBA', (16, 16))
    for y in range(16):
        for x in range(16):
            d = r.randint(-grain, grain)
            if kind == 'plates' and (y % 8 == 0 or (x + (4 if y // 8 else 0)) % 8 == 0):
                d -= 22
            elif kind == 'lines' and y % 3 == 1 and 2 <= x <= 13 and r.random() < 0.8:
                d -= 90
            elif kind == 'weave':
                d += 6 if (x + y) % 2 else -6
            elif kind == 'grain':
                d += (-16, 0, 8, -6)[x % 4]
            elif kind == 'mist':
                d += int(26 * math.sin(x * 0.55 + 2.4 * math.sin(y * 0.42)))
            elif kind == 'fur':
                d += 16 if (x * 3 + y * 7) % 5 == 0 else (-14 if (x * 5 + y) % 7 == 0 else 0)
            elif kind == 'grains':
                d += 18 if (x + 2 * y) % 5 < 2 else -12
            img.putpixel((x, y), tuple(max(0, min(255, c + d)) for c in base) + (255,))
    return img


# ---------- models: boxes, with at most one rotation of 22.5 or 45 degrees ----------
def box(x1, y1, z1, x2, y2, z2, mat, rot=None):
    return {'from': [x1, y1, z1], 'to': [x2, y2, z2], 'mat': mat, 'rot': rot}


def turn(angle, axis, ox, oy, oz):
    return {'angle': angle, 'axis': axis, 'origin': [ox, oy, oz]}


def silo():
    e = [box(2, 0, 4.5, 14, 16, 11.5, 'silo'), box(4.5, 0, 2, 11.5, 16, 14, 'silo'), box(3.2, 0, 3.2, 12.8, 16, 12.8, 'silo')]
    for y in (1, 7.5, 14):
        e += [box(1.6, y, 4.2, 14.4, y + 1, 11.8, 'dark'), box(4.2, y, 1.6, 11.8, y + 1, 14.4, 'dark'), box(2.9, y, 2.9, 13.1, y + 1, 13.1, 'dark')]
    e += [box(14.4, 0, 7, 15.6, 16, 9, 'copper'), box(13.8, 3.5, 6.6, 15.9, 4.5, 9.4, 'dark'), box(13.8, 11, 6.6, 15.9, 12, 9.4, 'dark')]
    return e


def silo_cap():
    e = []
    for (a, b, y1, y2, m) in ((1.6, 4.2, 0, 1.5, 'dark'), (2, 4.5, 1.5, 4, 'silo'), (3, 5.2, 4, 6, 'silo'), (4.4, 6.2, 6, 7.5, 'silo'), (5.8, 7, 7.5, 8.5, 'silo')):
        e += [box(a, y1, b, 16 - a, y2, 16 - b, m), box(b, y1, a, 16 - b, y2, 16 - a, m), box((a + b) / 2, y1, (a + b) / 2, 16 - (a + b) / 2, y2, 16 - (a + b) / 2, m)]
    e += [box(6.8, 8.5, 6.8, 9.2, 10.5, 9.2, 'dark'), box(6, 10.5, 6, 10, 11.3, 10, 'copper'), box(7.6, 11.3, 7.6, 8.4, 14, 8.4, 'copper')]
    return e


def dictatel():  # front = north (low z)
    e = [box(2, 0, 3, 14, 2, 13, 'dark'), box(2.5, 2, 8, 13.5, 6, 12.5, 'dark'), box(2.2, 6, 7.8, 13.8, 6.8, 12.7, 'copper'),
         box(3, 2, 3.5, 13, 2.8, 7.6, 'copper', turn(-22.5, 'x', 8, 2, 7.6))]
    for i in range(5):
        for j in range(3):
            e.append(box(3.6 + i * 1.8, 2.8, 4 + j * 1.15, 4.6 + i * 1.8, 3.4, 4.7 + j * 1.15, 'paper', turn(-22.5, 'x', 8, 2, 7.6)))
    e += [box(4, 6.8, 9.5, 12, 8.4, 11.1, 'copper'), box(4.5, 8, 10, 11.5, 13, 10.4, 'paper', turn(-22.5, 'x', 8, 8, 10.2)),
          box(3.2, 7, 9.8, 4, 8.8, 10.8, 'dark'), box(12, 7, 9.8, 12.8, 8.8, 10.8, 'dark'),
          box(12.2, 6.8, 11.2, 12.8, 10.5, 11.8, 'copper'), box(11, 10.5, 10.4, 14, 12.6, 12.4, 'copper'), box(11.6, 11, 10.1, 13.4, 12.1, 10.4, 'shade')]
    for i in range(4):
        e.append(box(3.6 + i * 1.1, 3, 7.7, 4.1 + i * 1.1, 5.2, 8, 'shade'))
    return e


def fogwood():
    e = [box(3, 0, 3, 13, 2, 13, 'stone'), box(4, 2, 4, 12, 3, 12, 'stone')]
    widths = (5, 4.4, 3.6, 3.2, 3.6, 4.6, 5.8, 6.6, 6.4, 5.6, 4.4, 3.4, 2.4, 1.6)
    for i, w in enumerate(widths):
        a = (i * 22.5) % 180
        d = 1.8 + 0.5 * math.sin(i * 0.9)
        w_, d_, a_ = (w, d, a) if a <= 45 else (d, w, a - 90) if a <= 135 else (w, d, a - 180)
        cx, cz = 8 + 1.5 * math.sin(i * 0.55), 8 + 0.9 * math.sin(i * 0.8)
        cx, cz = round(cx, 2), round(cz, 2)
        e.append(box(round(cx - w_ / 2, 2), 3 + i * 0.85, round(cz - d_ / 2, 2), round(cx + w_ / 2, 2), 3 + (i + 1) * 0.85, round(cz + d_ / 2, 2),
                     'fogwood', turn(a_, 'y', cx, 8, cz) if a_ else None))
    return e


def hiereg():  # low Fremen ridge tent, mouth to the north
    z1, z2, L = -5, 21, 13.4
    left, right = turn(45, 'z', 8, 9.5, 8), turn(-45, 'z', 8, 9.5, 8)
    e = [box(8 - L, 9, z1, 8, 9.5, z2, 'canvas', left), box(8, 9, z1, 8 + L, 9.5, z2, 'canvas', right),
         box(8 - 9, 9.5, -1, 8 - 3, 9.8, 6, 'patch', left), box(8 + 4, 9.5, 9, 8 + 11, 9.8, 17, 'patch', right),
         box(8 - 12, 9.5, 13, 8 - 6, 9.8, 18, 'patch', left),
         box(7.4, 9, z1 - 1, 8.6, 10.2, z2 + 1, 'pole'), box(7.5, 0, z1 - 0.6, 8.5, 9, z1 + 0.4, 'pole'), box(7.5, 0, z2 - 0.4, 8.5, 9, z2 + 0.6, 'pole')]
    for i in range(8):  # closed back, stepped to follow the slopes
        half = 8.6 - i * 1.05
        e.append(box(round(8 - half, 2), i * 1.05, z2 - 1.6, round(8 + half, 2), (i + 1) * 1.05, z2 - 1, 'patch'))
    e += [box(-0.5, 0, 0, 16.5, 0.3, 19, 'shade'), box(1, 0.3, 9, 6, 1.6, 16, 'crimson'), box(10, 0.3, 11, 13, 3.3, 14, 'sack')]
    for x in (-3.4, 18.4):
        for z in (z1 + 1, z2 - 2):
            e.append(box(x, 0, z, x + 1, 1.8, z + 1, 'pole'))
    return e


def imperial_tent():  # tall state pavilion, door to the north
    e = [box(-6, 0, -2, 22, 13, 18, 'white'), box(-2, 0, -6, 18, 13, 22, 'white'),
         box(4.6, 0, -6.7, 11.4, 11, -6, 'shade'),
         box(2, 0, -6.9, 4.6, 11.4, -6.2, 'crimson'), box(11.4, 0, -6.9, 14, 11.4, -6.2, 'crimson'),
         box(2, 11, -7.1, 14, 12.2, -6.1, 'gold')]
    for x, z in ((-6, -2), (21, -2), (-6, 17), (21, 17), (-2, -6), (17, -6), (-2, 21), (17, 21)):
        e += [box(x - 0.2, 0, z - 0.2, x + 1.2, 13, z + 1.2, 'gold')]
    for y1, y2 in ((13, 14.2),):
        e += [box(-7, y1, -3, 23, y2, 19, 'gold'), box(-3, y1, -7, 19, y2, 23, 'gold')]
    for (a, b, y1, y2, m) in ((-5, -1, 14.2, 17, 'crimson'), (-2.5, 1, 17, 19.5, 'white'), (0, 3, 19.5, 22, 'crimson'), (2.5, 4.5, 22, 24, 'white'), (4.5, 6, 24, 26, 'crimson')):
        e += [box(a, y1, b, 16 - a, y2, 16 - b, m), box(b, y1, a, 16 - b, y2, 16 - a, m)]
    e += [box(6.5, 26, 6.5, 9.5, 27.5, 9.5, 'gold'), box(7.6, 27.5, 7.6, 8.4, 32, 8.4, 'gold'), box(8.4, 29.5, 7.85, 14, 31.8, 8.15, 'crimson')]
    return e


def fur_rug():
    e = [box(2, 0, 3, 14, 1, 13, 'fur'), box(4, 1, 4.5, 12, 1.5, 11.5, 'furdark'), box(6, 0, 0.5, 10, 0.9, 3, 'fur'),
         box(6.5, 0, 13, 9.5, 0.7, 15.8, 'furdark')]
    for x in (0.5, 12.5):
        for z in (1.5, 11.5):
            e.append(box(x, 0, z, x + 3, 0.8, z + 3, 'fur'))
    for i in range(7):
        e += [box(2.4 + i * 1.7, 0, 2.4, 3.2 + i * 1.7, 0.6, 3, 'furdark'), box(2.4 + i * 1.7, 0, 13, 3.2 + i * 1.7, 0.6, 13.6, 'fur')]
    return e


def whale_fur():  # a folded pelt
    e = [box(2, 0, 3, 14, 3, 13, 'fur'), box(2.6, 3, 3.6, 13.4, 5.4, 12.4, 'furdark'), box(3.4, 5.4, 4.2, 12.6, 7.4, 11.8, 'fur')]
    for i in range(6):
        e += [box(2.4 + i * 2, 0, 2.2, 3.6 + i * 2, 1.8, 3, 'furdark'), box(3 + i * 1.7, 7.4, 5 + (i % 3) * 2, 4 + i * 1.7, 8.3, 6 + (i % 3) * 2, 'fur')]
    e.append(box(7, 0, 2.6, 9, 8, 13.4, 'pole'))
    return e


def pundi_rice():  # an open sack of long grain
    e = [box(3.5, 0, 4, 12.5, 7, 12, 'sack'), box(4.2, 7, 4.6, 11.8, 9, 11.4, 'sack'), box(3.8, 9, 4.2, 12.2, 10.2, 11.8, 'sack'),
         box(5, 10.2, 5.4, 11, 11.4, 10.6, 'rice'), box(6.4, 11.4, 6.6, 9.6, 12.4, 9.4, 'rice'), box(3.4, 4, 3.8, 12.6, 5, 12.2, 'pole')]
    for x, z in ((1.6, 3), (2.2, 5.4), (13.2, 4), (12.6, 12.6), (3, 13)):
        e.append(box(x, 0, z, x + 0.8, 0.6, z + 2, 'rice', turn(22.5, 'y', x, 0, z)))
    return e


def pundi_bowl():
    e = [box(5, 0, 5, 11, 1, 11, 'bowl'), box(3.5, 1, 3.5, 12.5, 2.5, 12.5, 'bowl'),
         box(2, 2.5, 2, 14, 7, 3.6, 'bowl'), box(2, 2.5, 12.4, 14, 7, 14, 'bowl'),
         box(2, 2.5, 3.6, 3.6, 7, 12.4, 'bowl'), box(12.4, 2.5, 3.6, 14, 7, 12.4, 'bowl'),
         box(3.6, 2.5, 3.6, 12.4, 6.2, 12.4, 'rice'), box(5, 6.2, 5, 11, 7.6, 11, 'rice'), box(6.4, 7.6, 6.4, 9.6, 8.6, 9.6, 'rice')]
    for x, y, z in ((5.4, 7.6, 6), (8.2, 8.6, 7), (9.6, 7.6, 9.4), (7, 8.6, 8.4), (4.4, 6.2, 10)):
        e.append(box(x, y, z, x + 1, y + 0.4, z + 1, 'spice'))
    return e


# id -> (maker, kind, cardinal)
MODELS = {
    'wks_dictatel': (dictatel, 'block', True), 'wks_fogwood': (fogwood, 'block', True), 'wks_silo': (silo, 'block', False),
    'wks_silo_cap': (silo_cap, 'block', False), 'wks_hiereg': (hiereg, 'block', True), 'wks_imperial_tent': (imperial_tent, 'block', True),
    'wks_fur_rug': (fur_rug, 'block', True), 'wks_whale_fur': (whale_fur, 'item', False), 'wks_pundi_rice': (pundi_rice, 'item', False),
    'wks_pundi_bowl': (pundi_bowl, 'item', False),
}
# the faces of a box: the axes that give their size on the texture
FACES = {'north': (0, 1), 'south': (0, 1), 'east': (2, 1), 'west': (2, 1), 'up': (0, 2), 'down': (0, 2)}


def model_json(boxes, kind):
    mats = sorted({b['mat'] for b in boxes})
    tex = {m: 'dune:%s/obj/wks_%s' % (kind, m) for m in mats}
    tex['particle'] = tex[boxes[0]['mat']]
    els = []
    for b in boxes:
        size = [round(b['to'][i] - b['from'][i], 3) for i in range(3)]
        faces = {f: {'uv': [0, 0, min(16, max(1, size[u])), min(16, max(1, size[v]))], 'texture': '#' + b['mat']} for f, (u, v) in FACES.items()}
        el = {'from': [round(c, 3) for c in b['from']], 'to': [round(c, 3) for c in b['to']], 'faces': faces}
        if b['rot']:
            el['rotation'] = b['rot']
        els.append(el)
    return {'parent': 'minecraft:block/block', 'textures': tex, 'elements': els}


def write(path, text, crlf=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8', newline='\r\n' if crlf else '\n') as f:
        f.write(text)


def write_models():
    for name, (make, kind, cardinal) in MODELS.items():
        boxes = make()
        for m in {b['mat'] for b in boxes}:
            p = os.path.join(ASSETS, 'textures', kind, 'obj', 'wks_%s.png' % m)
            os.makedirs(os.path.dirname(p), exist_ok=True)
            tile(m).save(p)
        compact = json.dumps(model_json(boxes, kind), separators=(',', ':'))
        write(os.path.join(ASSETS, 'models', kind, name + '.json'), compact + '\n')
        if kind == 'block':
            write(os.path.join(ASSETS, 'models', 'item', name + '.json'), '{ "parent": "dune:block/%s" }\n' % name)
            model = {'model': 'dune:block/' + name}
            if cardinal:
                variants = {'facing=' + d: (dict(model, y=y) if y else model) for d, y in (('north', 0), ('east', 90), ('south', 180), ('west', 270))}
            else:
                variants = {'': model}
            write(os.path.join(ASSETS, 'blockstates', name + '.json'), json.dumps({'variants': variants}, indent=2) + '\n')


def write_langs():
    for lang in LANGS:
        path = os.path.join(ASSETS, 'lang', lang + '.json')
        with open(path, 'rb') as f:
            raw = f.read().decode('utf-8')
        nl = '\r\n' if '\r\n' in raw else '\n'
        lines = raw.rstrip().split(nl)
        assert lines[-1].strip() == '}', path
        body = [l for l in lines[:-1] if not l.strip().startswith(('"block.dune.wks_', '"item.dune.wks_', '"dune.wks.'))]
        body[-1] = body[-1].rstrip().rstrip(',') + ','
        ind = body[-1][:len(body[-1]) - len(body[-1].lstrip())]
        block = ['%s%s: %s,' % (ind, json.dumps(k), json.dumps(v[lang], ensure_ascii=False)) for k, v in T.items()]
        block[-1] = block[-1][:-1]
        out = nl.join(body + block + ['}']) + (nl if raw.endswith('\n') else '')
        json.loads(out)
        with open(path, 'wb') as f:
            f.write(out.encode('utf-8'))


# ---------- the books: written books, their pages are translated by the reader's own game ----------
BOOKS = {  # id -> (number of pages, author, chests where one can be found)
    'bible': (6, 'C.E.T.', ('caladan', 'guilde', 'sietch')),
    'plants': (3, 'Arrakis', ('sietch', 'station')),
    'storms': (3, 'Arrakis', ('station', 'enfeil')),
    'chenoeh': (3, 'Chenoeh', ('wallach', 'kaitain')),
}


def components(book):
    pages, author, _ = BOOKS[book]
    name = 'dune.wks.book.' + book
    return {
        'minecraft:written_book_content': {'title': T[name]['en_us'][:32], 'author': author,
                                           'pages': [json.dumps({'translate': 'dune.wks.%s.p%d' % (book, i)}, separators=(',', ':')) for i in range(1, pages + 1)]},
        'minecraft:custom_name': json.dumps({'translate': name, 'italic': False}, separators=(',', ':')),
    }


def write_chests():
    wanted = {}
    for book, (_, _, chests) in BOOKS.items():
        for c in chests:
            wanted.setdefault(c, []).append(book)
    for chest, books in sorted(wanted.items()):
        path = os.path.join(CHESTS, chest + '.json')
        with open(path, 'rb') as f:
            raw = f.read().decode('utf-8')
        data = json.loads(raw)
        data['pools'] = [p for p in data['pools'] if 'dune.wks.' not in json.dumps(p)]
        for book in books:  # one roll per book: a chest holds it one time in five
            data['pools'].append({'rolls': 1, 'entries': [
                {'type': 'minecraft:item', 'name': 'minecraft:written_book', 'weight': 1,
                 'functions': [{'function': 'minecraft:set_components', 'components': components(book)}]},
                {'type': 'minecraft:empty', 'weight': 4}]})
        style = {'separators': (',', ':')} if '\n' not in raw.strip() else {'indent': 1}  # keep the file as it was written
        out = json.dumps(data, ensure_ascii=False, **style) + ('\n' if raw.endswith('\n') else '')
        write(path, out, '\r\n' in raw)


# ---------- the check sheet: an isometric drawing of each model, no game and no GPU ----------
def rotate(p, rot):
    if not rot:
        return p
    a = math.radians(rot['angle'])
    i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[rot['axis']]
    o = rot['origin']
    q = list(p)
    u, v = p[i] - o[i], p[j] - o[j]
    q[i] = o[i] + u * math.cos(a) - v * math.sin(a)
    q[j] = o[j] + u * math.sin(a) + v * math.cos(a)
    return q


def render(boxes, size, yaw, scale):
    cy, sy = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    cp, sp = math.cos(math.radians(30)), math.sin(math.radians(30))

    def project(p):
        x, y, z = p[0] - 8, p[1] - 8, p[2] - 8
        x, z = x * cy + z * sy, -x * sy + z * cy
        return x, y * cp - z * sp, y * sp + z * cp  # screen x, screen y (up), towards the eye

    quads = []
    tiles = {m: tile(m) for m in {b['mat'] for b in boxes}}
    for b in boxes:
        lo, hi = b['from'], b['to']
        for face in FACES:
            axis, side = {'west': (0, 0), 'east': (0, 1), 'down': (1, 0), 'up': (1, 1), 'north': (2, 0), 'south': (2, 1)}[face]
            u, v = [i for i in range(3) if i != axis]

            def at(a, c):
                p = [0, 0, 0]
                p[axis] = hi[axis] if side else lo[axis]
                p[u], p[v] = a, c
                return project(rotate(p, b['rot']))

            normal = [0, 0, 0]
            normal[axis] = 1 if side else -1
            turned = dict(b['rot'], origin=[0, 0, 0]) if b['rot'] else None
            n = rotate(normal, turned)
            nx, nz = n[0] * cy + n[2] * sy, -n[0] * sy + n[2] * cy
            if n[1] * sp + nz * cp <= 0.001:
                continue
            light = max(0.45, min(1.05, 0.72 + 0.3 * n[1] - 0.16 * nx + 0.06 * nz))
            nu, nv = max(1, int(math.ceil(hi[u] - lo[u]))), max(1, int(math.ceil(hi[v] - lo[v])))
            du, dv = (hi[u] - lo[u]) / nu, (hi[v] - lo[v]) / nv
            for i in range(nu):
                for k in range(nv):
                    pts = [at(lo[u] + du * a, lo[v] + dv * c) for a, c in ((i, k), (i + 1, k), (i + 1, k + 1), (i, k + 1))]
                    col = tiles[b['mat']].getpixel((i % 16, k % 16))
                    quads.append((sum(p[2] for p in pts) / 4, [(p[0], p[1]) for p in pts], tuple(int(min(255, c * light)) for c in col[:3])))
    img = Image.new('RGB', (size, size), (86, 112, 140))
    d = ImageDraw.Draw(img)
    for _, pts, col in sorted(quads, key=lambda q: q[0]):
        d.polygon([(size / 2 + x * scale, size / 2 - y * scale) for x, y in pts], fill=col)
    return img


def sheet(out):
    names = list(MODELS)
    cell = 300
    img = Image.new('RGB', (cell * 4, (cell + 18) * len(names) // 2 + 18), (30, 30, 30))
    d = ImageDraw.Draw(img)
    for n, name in enumerate(names):
        boxes = MODELS[name][0]()
        span = max(max(b['to'][i] for b in boxes) - min(b['from'][i] for b in boxes) for i in range(3))
        scale = cell / max(20, span * 1.55)
        x, y = (n % 2) * cell * 2, (n // 2) * (cell + 18)
        d.text((x + 4, y + 3), '%s (%d boxes)' % (name, len(boxes)), fill=(255, 255, 255))
        low = [min(b['from'][i] for b in boxes) for i in range(3)]
        high = [max(b['to'][i] for b in boxes) for i in range(3)]
        shift = [(low[i] + high[i]) / 2 - 8 for i in range(3)]  # centre the drawing on the model
        moved = [dict(b, **{'from': [b['from'][i] - shift[i] for i in range(3)], 'to': [b['to'][i] - shift[i] for i in range(3)],
                            'rot': dict(b['rot'], origin=[b['rot']['origin'][i] - shift[i] for i in range(3)]) if b['rot'] else None}) for b in boxes]
        img.paste(render(moved, cell, 215 if name != 'wks_hiereg' else 205, scale), (x, y + 18))
        img.paste(render(moved, cell, 135, scale), (x + cell, y + 18))
    img.save(out)


if __name__ == '__main__':
    write_models()
    write_langs()
    write_chests()
    if '--sheet' in sys.argv:
        sheet(sys.argv[sys.argv.index('--sheet') + 1])
    print('wikismall assets written: %d models, %d texts' % (len(MODELS), len(T)))
