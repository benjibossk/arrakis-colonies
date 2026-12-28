# The water gauge (dune_waterline.js): a copper-banded stake with a glass window of water.
# python tools/waterline_textures.py
import os
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), '..', 'server', 'kubejs', 'assets', 'dune', 'textures', 'item', 'water_gauge.png')
COLORS = {'k': (43, 28, 20), 'C': (214, 128, 78), 'c': (150, 82, 50), 'g': (200, 232, 240),
          'W': (92, 178, 224), 'w': (42, 112, 176), 's': (138, 104, 66), 'S': (98, 72, 46)}
ROWS = [
    '      kkkk      ',
    '     kCCCck     ',
    '      kkkk      ',
    '     kCggck     ',
    '     kCggck     ',
    '     kCggck     ',
    '     kCWWck     ',
    '     kCWwck     ',
    '     kCWwck     ',
    '     kCwwck     ',
    '    kCCCCcck    ',
    '     kkkkkk     ',
    '      ksSk      ',
    '      ksSk      ',
    '      ksSk      ',
    '       kk       ',
]

im = Image.new('RGBA', (16, 16))
for y, row in enumerate(ROWS):
    for x, ch in enumerate(row):
        if ch != ' ':
            im.putpixel((x, y), COLORS[ch] + (255,))
im.save(OUT)
print(OUT)
