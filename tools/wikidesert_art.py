#!/usr/bin/env python3
"""Textures, models and blockstates of dune_wikidesert: original 16x16 pixel art, drawn here.

    py -3 tools/wikidesert_art.py [contact_sheet.png]
"""
import json
import os
import random
import sys

from PIL import Image, ImageDraw

ASSETS = os.path.join(os.path.dirname(__file__), '..', 'server', 'kubejs', 'assets', 'dune')
ITEMS = ('wkd_filter', 'wkd_paracompass', 'wkd_baliset', 'wkd_creosote_leaf', 'wkd_date')
BLOCKS = ('wkd_grass', 'wkd_creosote', 'wkd_shoot', 'wkd_date_cluster')


def outline(img, color):
    """One dark pixel around the shape, so that the item reads on a slot."""
    out = img.copy()
    for x in range(16):
        for y in range(16):
            if img.getpixel((x, y))[3]:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if 0 <= x + dx < 16 and 0 <= y + dy < 16 and img.getpixel((x + dx, y + dy))[3]:
                    out.putpixel((x, y), color)
                    break
    return out


def canvas():
    img = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    return img, ImageDraw.Draw(img)


def wkd_filter():
    # two round cartridges of a suit, joined by a tube
    img, d = canvas()
    for x, y in ((2, 3), (8, 7)):
        d.rectangle((x, y + 1, x + 5, y + 6), fill=(96, 104, 108, 255))
        d.rectangle((x + 1, y, x + 4, y + 7), fill=(96, 104, 108, 255))
        d.rectangle((x + 1, y + 2, x + 4, y + 5), fill=(186, 170, 134, 255))
        for i in (2, 4):
            d.line((x + 1, y + i + 1, x + 4, y + i + 1), fill=(140, 124, 94, 255))
        d.line((x + 1, y + 1, x + 4, y + 1), fill=(158, 168, 172, 255))
    d.line((8, 4, 11, 4), fill=(70, 150, 170, 255))
    d.line((11, 4, 11, 6), fill=(70, 150, 170, 255))
    return outline(img, (38, 36, 34, 255))


def wkd_paracompass():
    # a round brass case, a ring on top, a two-colored needle
    img, d = canvas()
    d.rectangle((6, 1, 9, 3), outline=(206, 160, 82, 255))
    d.ellipse((2, 3, 13, 14), fill=(168, 122, 58, 255))
    d.ellipse((4, 5, 11, 12), fill=(36, 46, 52, 255))
    d.line((3, 6, 5, 4), fill=(232, 196, 120, 255))
    d.line((8, 8, 10, 6), fill=(228, 92, 52, 255))
    d.line((7, 9, 5, 11), fill=(214, 220, 224, 255))
    for p in ((8, 5), (11, 9), (7, 12), (4, 8)):
        d.point(p, fill=(120, 190, 196, 255))
    return outline(img, (50, 34, 18, 255))


def wkd_baliset():
    # nine strings (drawn as two), a long neck, a deep round body
    img, d = canvas()
    d.ellipse((1, 7, 9, 15), fill=(142, 86, 44, 255))
    d.ellipse((2, 8, 8, 14), fill=(176, 114, 60, 255))
    d.line((7, 9, 13, 3), fill=(92, 56, 32, 255), width=2)
    d.rectangle((12, 1, 14, 3), fill=(112, 70, 38, 255))
    for p in ((11, 1), (12, 0), (15, 3), (14, 4)):
        d.point(p, fill=(208, 180, 110, 255))
    d.line((4, 12, 12, 4), fill=(230, 222, 196, 255))
    d.line((3, 11, 6, 8), fill=(230, 222, 196, 255))
    d.rectangle((4, 11, 5, 12), fill=(54, 32, 20, 255))
    d.line((2, 12, 4, 14), fill=(96, 58, 30, 255))
    return outline(img, (40, 24, 14, 255))


def leaf(d, x, y, dx, dy, dark, light):
    d.line((x, y, x + dx, y + dy), fill=dark, width=2)
    d.point((x + dx // 2, y + dy // 2), fill=light)
    d.point((x + dx, y + dy), fill=light)


def wkd_creosote_leaf():
    img, d = canvas()
    d.line((3, 14, 11, 4), fill=(110, 84, 50, 255))
    for x, y, dx, dy in ((5, 12, -3, -2), (6, 11, 4, 0), (7, 9, -4, -2), (9, 7, 4, 0), (10, 5, -2, -3), (11, 4, 2, -2)):
        leaf(d, x, y, dx, dy, (78, 112, 48, 255), (134, 164, 74, 255))
    d.point((13, 9), fill=(232, 200, 70, 255))
    return outline(img, (30, 46, 22, 255))


def wkd_date():
    img, d = canvas()
    for x, y in ((3, 6), (8, 3), (8, 9)):
        d.ellipse((x, y, x + 4, y + 6), fill=(120, 58, 26, 255))
        d.line((x + 1, y + 1, x + 1, y + 3), fill=(198, 116, 52, 255))
        d.point((x + 2, y), fill=(214, 184, 112, 255))
    d.line((6, 2, 9, 2), fill=(146, 124, 66, 255))
    return outline(img, (46, 20, 10, 255))


def wkd_grass():
    # a low, dry tuft: thin blades from one foot
    img, d = canvas()
    rnd = random.Random(14)
    for i, top in enumerate((1, 3, 4, 6, 8, 9, 11, 13, 14)):
        tip = (top, rnd.randint(5, 9) if i % 2 else rnd.randint(3, 7))
        foot = (6 + i % 4, 15)
        color = ((124, 118, 52, 255), (88, 100, 40, 255), (150, 128, 58, 255))[i % 3]
        d.line((foot[0], foot[1], (foot[0] + tip[0]) // 2, 11, tip[0], tip[1]), fill=color)
        d.point(tip, fill=(176, 150, 72, 255))
    for x in (5, 6, 7, 8, 9, 10):
        d.line((x, 15, x, 13), fill=(96, 92, 40, 255))
    return img


def wkd_creosote():
    img, d = canvas()
    rnd = random.Random(19)
    for tx, ty in ((3, 5), (7, 2), (11, 4), (13, 8), (2, 9)):
        d.line((8, 15, (8 + tx) // 2, 10, tx, ty), fill=(104, 78, 48, 255))
        for _ in range(9):
            x, y = tx + rnd.randint(-2, 2), ty + rnd.randint(-1, 3)
            if 0 <= x < 16 and 0 <= y < 16:
                d.point((x, y), fill=((82, 116, 50, 255), (118, 150, 66, 255))[rnd.randint(0, 1)])
    for p in ((7, 2), (12, 5), (3, 8)):
        d.point(p, fill=(236, 204, 72, 255))
    return img


def wkd_shoot():
    # the stone half buried and its first blade
    img, d = canvas()
    d.ellipse((5, 12, 10, 15), fill=(126, 82, 46, 255))
    d.line((6, 13, 8, 13), fill=(170, 120, 72, 255))
    d.line((8, 12, 8, 6), fill=(76, 118, 44, 255), width=2)
    d.line((8, 8, 13, 3), fill=(104, 150, 56, 255), width=2)
    d.line((8, 10, 3, 6), fill=(92, 136, 52, 255), width=2)
    return img


def wkd_date_cluster():
    img, d = canvas()
    d.line((8, 0, 8, 4), fill=(170, 140, 60, 255), width=2)
    for ex, ey in ((3, 7), (6, 8), (10, 8), (13, 7)):
        d.line((8, 4, ex, ey), fill=(190, 156, 66, 255))
    rnd = random.Random(8)
    for x, y in ((3, 8), (6, 9), (10, 9), (13, 8), (4, 11), (8, 10), (11, 11), (7, 12), (9, 13), (5, 9)):
        ripe = ((178, 96, 36, 255), (130, 62, 28, 255), (206, 138, 48, 255))[rnd.randint(0, 2)]
        d.rectangle((x - 1, y, x, y + 2), fill=ripe)
        d.point((x - 1, y), fill=(236, 180, 90, 255))
    return img


def write(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(data, f, indent=2)
        f.write('\n')


def main():
    pictures = []
    for name in ITEMS + BLOCKS:
        kind = 'item' if name in ITEMS else 'block'
        img = globals()[name]()
        os.makedirs(os.path.join(ASSETS, 'textures', kind), exist_ok=True)
        img.save(os.path.join(ASSETS, 'textures', kind, name + '.png'))
        pictures.append(img)
        if name not in ('wkd_paracompass', 'wkd_baliset'):   # models in relief: gen_props_relief.py, gen_props2_relief.py
            write(os.path.join(ASSETS, 'models', 'item', name + '.json'),
                  {'parent': 'minecraft:item/generated', 'textures': {'layer0': 'dune:%s/%s' % (kind, name)}})
        if kind == 'block':
            write(os.path.join(ASSETS, 'models', 'block', name + '.json'),
                  {'parent': 'minecraft:block/cross', 'render_type': 'minecraft:cutout',
                   'textures': {'cross': 'dune:block/' + name}})
            write(os.path.join(ASSETS, 'blockstates', name + '.json'),
                  {'variants': {'': {'model': 'dune:block/' + name}}})
    if len(sys.argv) > 1:
        sheet = Image.new('RGB', (len(pictures) * 136, 136 + 40), (139, 139, 139))
        ImageDraw.Draw(sheet).rectangle((0, 136, sheet.width, 176), fill=(206, 176, 122))
        for i, img in enumerate(pictures):
            sheet.paste(img.resize((128, 128), Image.NEAREST), (i * 136 + 4, 4), img.resize((128, 128), Image.NEAREST))
            sheet.paste(img.resize((32, 32), Image.NEAREST), (i * 136 + 52, 140), img.resize((32, 32), Image.NEAREST))
        sheet.save(sys.argv[1])


if __name__ == '__main__':
    main()
