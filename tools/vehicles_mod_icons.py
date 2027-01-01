"""Flat 16x16 icons of the dune_vehicles items that have no 3D model (fuel cans)."""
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


ICONS = {'fuel_can': lambda: can(), 'seed_oil_can': lambda: can((108, 134, 52, 255))}


def write_icons(assets):
    for name, draw in ICONS.items():
        draw().save(os.path.join(assets, 'textures', 'item', name + '.png'))
