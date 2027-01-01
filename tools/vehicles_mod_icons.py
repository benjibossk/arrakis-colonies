"""Flat 16x16 icons of the dune_vehicles items that have no 3D model (fuel cans, kits)."""
import os

from PIL import Image, ImageDraw

STEEL, LIGHT, DARK = (150, 152, 156, 255), (196, 198, 200, 255), (70, 72, 78, 255)


def can(label=None):
    img = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rectangle((3, 4, 12, 14), fill=STEEL, outline=DARK)
    d.line((4, 5, 4, 13), fill=LIGHT)
    d.rectangle((4, 1, 8, 3), outline=DARK)
    d.rectangle((10, 2, 11, 4), fill=DARK)
    if label:
        d.rectangle((5, 7, 11, 11), fill=label, outline=DARK)
        d.point([(8, 8), (7, 9), (8, 9), (9, 9), (8, 10)], fill=(245, 226, 150, 255))
    else:
        d.line((5, 6, 11, 13), fill=DARK)
        d.line((11, 6, 5, 13), fill=DARK)
    return img


LEATHER, STRAP, BRASS = (132, 84, 48, 255), (84, 52, 30, 255), (198, 156, 74, 255)


def canvas():
    img = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    return img, ImageDraw.Draw(img)


def bag():
    img, d = canvas()
    d.arc((5, 1, 10, 7), 180, 360, fill=STRAP)
    d.rectangle((2, 5, 13, 14), fill=LEATHER, outline=STRAP)
    d.rectangle((2, 5, 13, 8), fill=STRAP)
    for x in (4, 11):
        d.line((x, 6, x, 11), fill=BRASS)
    return img


def tank():
    img = can()
    d = ImageDraw.Draw(img)
    d.rectangle((3, 4, 12, 14), fill=STEEL, outline=DARK)
    d.line((4, 5, 4, 13), fill=LIGHT)
    for y in (7, 11):
        d.line((3, y, 12, y), fill=STRAP)
    return img


def armor():
    img, d = canvas()
    d.polygon([(2, 2), (13, 2), (13, 10), (8, 14), (7, 14), (2, 10)], fill=DARK, outline=(40, 40, 46, 255))
    d.line((3, 3, 12, 3), fill=STEEL)
    for x, y in ((4, 5), (11, 5), (4, 9), (11, 9), (7, 12)):
        d.point((x, y), fill=LIGHT)
    return img


def engine():
    img, d = canvas()
    for x in (2, 7):
        d.rectangle((x, 2, x + 3, 6), fill=STEEL, outline=DARK)
    d.rectangle((1, 7, 12, 13), fill=DARK)
    for x in range(3, 12, 2):
        d.line((x, 8, x, 12), fill=STEEL)
    d.rectangle((13, 9, 15, 11), fill=BRASS)
    return img


ICONS = {'fuel_can': lambda: can(), 'seed_oil_can': lambda: can((108, 134, 52, 255)),
         'kit_bag': bag, 'kit_tank': tank, 'kit_armor': armor, 'kit_engine': engine}


def write_icons(assets):
    for name, draw in ICONS.items():
        draw().save(os.path.join(assets, 'textures', 'item', name + '.png'))
