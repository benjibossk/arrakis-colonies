"""Pictures of the silo screen (dune-pillards, gui/silo.xml), in the Dune colours: basalt, bronze, sandstone, spice.
Usage: python -X utf8 tools/silo_ui.py [preview.png]   (needs Pillow)"""
import os, random, sys
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(__file__), '../mods-src/dune-pillards/src/main/resources/assets/dune_pillards/textures/gui/silo')
BASALT, SLAB, GROOVE, BRONZE, SANDSTONE, SPICE, DIM = (24, 20, 20), (38, 32, 31), (14, 11, 11), (122, 88, 56), (201, 165, 107), (230, 128, 44), (168, 150, 124)
DARK_BRONZE = (74, 54, 36)


def grain(img, seed, amount):
    rng, px = random.Random(seed), img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            k = rng.randint(-amount, amount)
            px[x, y] = (max(0, r + k), max(0, g + k), max(0, b + k), a)


def back():
    img = Image.new('RGBA', (190, 244), BASALT + (255,)); grain(img, 1, 3); d = ImageDraw.Draw(img)
    d.rectangle((0, 0, 189, 243), outline=GROOVE); d.rectangle((1, 1, 188, 242), outline=BRONZE); d.rectangle((2, 2, 187, 241), outline=DARK_BRONZE)
    for x, y in ((1, 1), (184, 1), (1, 238), (184, 238)): d.rectangle((x, y, x + 4, y + 4), fill=BRONZE, outline=SANDSTONE)
    d.rectangle((8, 8, 181, 27), fill=SLAB, outline=DARK_BRONZE); d.line((9, 26, 180, 26), fill=BRONZE)
    d.rectangle((8, 32, 181, 104), fill=SLAB, outline=DARK_BRONZE)         # the stock
    d.rectangle((16, 58, 173, 69), fill=GROOVE, outline=BRONZE)            # the gauge, filled by the screen: 156 x 10 at 17, 59
    d.rectangle((8, 108, 181, 176), fill=SLAB, outline=DARK_BRONZE); d.line((16, 142, 173, 142), fill=DARK_BRONZE)
    return img


def button(w, h, state):
    fill, edge, top = {'on': (SLAB, BRONZE, DARK_BRONZE), 'hover': ((58, 44, 34), SPICE, SANDSTONE), 'off': (BASALT, (52, 44, 40), (34, 29, 28))}[state]
    img = Image.new('RGBA', (w, h), fill + (255,)); grain(img, w, 2); d = ImageDraw.Draw(img)
    d.rectangle((0, 0, w - 1, h - 1), outline=edge); d.line((1, 1, w - 2, 1), fill=top)
    return img


def main():
    os.makedirs(OUT, exist_ok=True)
    back().save(f'{OUT}/back.png')
    for name, w in (('small', 50), ('wide', 158), ('half', 86)):
        for state in ('on', 'hover', 'off'): button(w, 17, state).save(f'{OUT}/{name}_{state}.png')


main()
