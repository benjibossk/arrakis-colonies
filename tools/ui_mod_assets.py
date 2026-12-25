#!/usr/bin/env python3
"""Draw the title font of the interface mod (mods-src/dune-ui) and, with --shots, its backgrounds.

  python tools/ui_mod_assets.py [--shots DIR]

DIR holds one of our own screenshots per House: atreides.png, harkonnen.png, corrino.png, bene_gesserit.png,
fremen.png, smugglers.png.
"""
import json
import os
import sys

from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), '..', 'mods-src', 'dune-ui', 'src', 'main', 'resources', 'assets', 'dune_ui')
CELL_W, CELL_H, TOP = 8, 12, 3

# Thin and wide, A without its bar, E in three strokes
G = {
    'A': "...#...|...#...|..#.#..|..#.#..|.#...#.|.#...#.|#.....#", 'B': "######.|#.....#|#.....#|######.|#.....#|#.....#|######.",
    'C': ".######|#......|#......|#......|#......|#......|.######", 'D': "#####..|#....#.|#.....#|#.....#|#.....#|#....#.|#####..",
    'E': "#######|.......|.......|#######|.......|.......|#######", 'F': "#######|#......|#......|######.|#......|#......|#......",
    'G': ".######|#......|#......|#...###|#.....#|#.....#|.######", 'H': "#.....#|#.....#|#.....#|#######|#.....#|#.....#|#.....#",
    'I': "#|#|#|#|#|#|#", 'J': "......#|......#|......#|......#|......#|#.....#|.#####.", 'K': "#....#.|#...#..|#..#...|###....|#..#...|#...#..|#....#.",
    'L': "#......|#......|#......|#......|#......|#......|#######", 'M': "#.....#|##...##|#.#.#.#|#..#..#|#.....#|#.....#|#.....#",
    'N': "#.....#|##....#|#.#...#|#..#..#|#...#.#|#....##|#.....#", 'O': ".#####.|#.....#|#.....#|#.....#|#.....#|#.....#|.#####.",
    'P': "######.|#.....#|#.....#|######.|#......|#......|#......", 'Q': ".#####.|#.....#|#.....#|#.....#|#...#.#|#....#.|.####.#",
    'R': "######.|#.....#|#.....#|######.|#...#..|#....#.|#.....#", 'S': ".######|#......|#......|.#####.|......#|......#|######.",
    'T': "#######|...#...|...#...|...#...|...#...|...#...|...#...", 'U': "#.....#|#.....#|#.....#|#.....#|#.....#|#.....#|.#####.",
    'V': "#.....#|.#...#.|.#...#.|..#.#..|..#.#..|...#...|...#...", 'W': "#.....#|#.....#|#.....#|#..#..#|#.#.#.#|##...##|#.....#",
    'X': "#.....#|.#...#.|..#.#..|...#...|..#.#..|.#...#.|#.....#", 'Y': "#.....#|.#...#.|..#.#..|...#...|...#...|...#...|...#...",
    'Z': "#######|.....#.|....#..|...#...|..#....|.#.....|#######",
    '0': ".####.|#....#|#....#|#....#|#....#|#....#|.####.", '1': ".#|##|.#|.#|.#|.#|.#", '2': "#####.|.....#|.....#|.####.|#.....|#.....|######",
    '3': "#####.|.....#|.....#|.####.|.....#|.....#|#####.", '4': "#....#|#....#|#....#|######|.....#|.....#|.....#",
    '5': "######|#.....|#.....|#####.|.....#|.....#|#####.", '6': ".#####|#.....|#.....|#####.|#....#|#....#|.####.",
    '7': "######|.....#|....#.|...#..|..#...|..#...|..#...", '8': ".####.|#....#|#....#|.####.|#....#|#....#|.####.",
    '9': ".####.|#....#|#....#|.#####|.....#|.....#|#####.",
    "'": "#|#|.|.|.|.|.", '’': "#|#|.|.|.|.|.", '-': "....|....|....|####|....|....|....", '.': ".|.|.|.|.|.|#", ',': "..|..|..|..|..|.#|#.",
    ':': ".|.|#|.|.|#|.", '!': "#|#|#|#|#|.|#", '?': "#####.|.....#|.....#|..###.|..#...|......|..#...",
    '¿': "...#..|......|...#..|.###..|#.....|#.....|.#####", '¡': "#|.|#|#|#|#|#", '+': ".....|..#..|..#..|#####|..#..|..#..|.....",
    '/': "...#|...#|..#.|..#.|.#..|.#..|#...", '(': ".#|#.|#.|#.|#.|#.|.#", ')': "#.|.#|.#|.#|.#|.#|#.",
    '%': "##...#|##..#.|...#..|...#..|..#...|.#..##|#...##",
}
# marks over the letter (rows 0 and 1 of the cell) and under it (rows 10 and 11), centred
ABOVE = {'acute': ("..#", ".#."), 'grave': ("#..", ".#."), 'hat': (".#.", "#.#"), 'dots': ("...", "#.#"), 'tilde': (".#.#", "#.#."),
         'ring': (".#.", "#.#"), 'dot': (".", "#")}
BELOW = {'cedilla': (".#", "#."), 'ogonek': ("#.", ".#")}
ACCENTS = {'acute': {'Á': 'A', 'É': 'E', 'Í': 'I', 'Ó': 'O', 'Ú': 'U', 'Ć': 'C', 'Ń': 'N', 'Ś': 'S', 'Ź': 'Z'},
           'grave': {'À': 'A', 'È': 'E', 'Ì': 'I', 'Ò': 'O', 'Ù': 'U'}, 'hat': {'Â': 'A', 'Ê': 'E', 'Î': 'I', 'Ô': 'O', 'Û': 'U'},
           'dots': {'Ä': 'A', 'Ë': 'E', 'Ï': 'I', 'Ö': 'O', 'Ü': 'U'}, 'tilde': {'Ã': 'A', 'Õ': 'O', 'Ñ': 'N'}, 'dot': {'Ż': 'Z'},
           'cedilla': {'Ç': 'C'}, 'ogonek': {'Ą': 'A', 'Ę': 'E'}}


def cells():
    out = {}
    for ch, g in G.items():
        out[ch] = {(x, TOP + y) for y, row in enumerate(g.split('|')) for x, p in enumerate(row) if p == '#'}
    out['Ł'] = out['L'] | {(1, TOP + 3), (2, TOP + 2)}
    for mark, letters in ACCENTS.items():
        rows, y0 = (ABOVE[mark], 0) if mark in ABOVE else (BELOW[mark], TOP + 7)
        for ch, base in letters.items():
            wide = max(x for x, _ in out[base]) + 1
            x0 = max(0, (wide - len(rows[0])) // 2) if mark != 'ogonek' else wide - 2
            out[ch] = out[base] | {(x0 + x, y0 + y) for y, row in enumerate(rows) for x, p in enumerate(row) if p == '#'}
    return out


def font():
    glyphs = cells()
    chars = sorted(glyphs)
    rows = [chars[i:i + 16] for i in range(0, len(chars), 16)]
    rows[-1] += ['\0'] * (16 - len(rows[-1]))
    sheet = Image.new('RGBA', (16 * CELL_W, len(rows) * CELL_H))
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            for x, y in glyphs.get(ch, ()):
                sheet.putpixel((i * CELL_W + x, j * CELL_H + y), (255, 255, 255, 255))
    os.makedirs(f'{OUT}/textures/font', exist_ok=True)
    sheet.save(f'{OUT}/textures/font/title.png')
    os.makedirs(f'{OUT}/font', exist_ok=True)
    with open(f'{OUT}/font/title.json', 'w', encoding='utf-8', newline='\n') as f:
        json.dump({'providers': [
            {'type': 'space', 'advances': {' ': 4, '\u200a': 1}},
            {'type': 'bitmap', 'file': 'dune_ui:font/title.png', 'height': CELL_H, 'ascent': TOP + 7, 'chars': [''.join(r) for r in rows]},
        ]}, f, indent=2)
        f.write('\n')
    print(len(chars), 'glyphs')


def backgrounds(folder):
    os.makedirs(f'{OUT}/textures/gui', exist_ok=True)
    for house in ('atreides', 'harkonnen', 'corrino', 'bene_gesserit', 'fremen', 'smugglers'):
        im = Image.open(f'{folder}/{house}.png').convert('RGB')
        w, h = im.size
        cw, ch = min(w, h * 16 // 9), min(h, w * 9 // 16)
        im = im.crop(((w - cw) // 2, (h - ch) // 2, (w + cw) // 2, (h + ch) // 2)).resize((960, 540), Image.LANCZOS)
        im.quantize(256, dither=Image.FLOYDSTEINBERG).save(f'{OUT}/textures/gui/{house}.png', optimize=True)
        with open(f'{OUT}/textures/gui/{house}.png.mcmeta', 'w', newline='\n') as f:
            f.write('{"texture": {"blur": true, "clamp": true}}\n')


if __name__ == '__main__':
    font()
    if '--shots' in sys.argv:
        backgrounds(sys.argv[sys.argv.index('--shots') + 1])
