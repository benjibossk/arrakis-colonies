# The shield lure (dune_lure.js): a squat metal case around a blue shield cell.
# python tools/lure_textures.py
import os
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), '..', 'server', 'kubejs', 'assets', 'dune', 'textures', 'block', 'shield_decoy.png')
COLORS = {'k': (38, 32, 28), 'm': (128, 116, 100), 'M': (168, 156, 136), 'C': (184, 112, 70),
          'b': (44, 92, 168), 'B': (92, 164, 232), 'W': (210, 240, 255)}
ROWS = [
    'kkkkkkkkkkkkkkkk',
    'kMMMMMMMMMMMMMmk',
    'kMCmmmmmmmmmmCmk',
    'kMmmmmkkkkmmmmmk',
    'kMmmmkbbbbkmmmmk',
    'kMmmkbbBBbbkmmmk',
    'kMmkbbBWWBbbkmmk',
    'kMmkbBWWWWBbkmmk',
    'kMmkbBWWWWBbkmmk',
    'kMmkbbBWWBbbkmmk',
    'kMmmkbbBBbbkmmmk',
    'kMmmmkbbbbkmmmmk',
    'kMmmmmkkkkmmmmmk',
    'kMCmmmmmmmmmmCmk',
    'kmmmmmmmmmmmmmmk',
    'kkkkkkkkkkkkkkkk',
]

im = Image.new('RGBA', (16, 16))
for y, row in enumerate(ROWS):
    for x, ch in enumerate(row):
        im.putpixel((x, y), COLORS[ch] + (255,))
im.save(OUT)
print(OUT)
