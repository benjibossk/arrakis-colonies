#!/usr/bin/env python3
"""Draw the HUD of the pack in the material of the interface mod (mods-src/dune-ui, Theme.java).

  python tools/hud_assets.py

Everything is drawn here, nothing is copied from the game or from a mod. The routes (only the colour of the level number is code, in UiClient.java):
  server/kubejs/assets/minecraft/...                   hotbar, hearts, hunger, armour, air, experience, mount
  server/kubejs/assets/legendarysurvivaloverhaul/...   thirst, temperature, wetness, wounds (one sheet, fixed cells)
  server/kubejs/assets/appleskin/...                   saturation outlines, which must follow the shape of the food icon
  server/kubejs/assets/journeymap/...                  the player on the map
  pack/journeymap/icon/theme/...                       the theme of the map, and the file that makes it the default one
The size and the position of every sprite are those of the original, so the other mods keep their places.
"""
import json
import math
import os

from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ASSETS = os.path.join(ROOT, 'server', 'kubejs', 'assets')
HUD = os.path.join(ASSETS, 'minecraft', 'textures', 'gui', 'sprites', 'hud')
JM = os.path.join(ROOT, 'pack', 'journeymap', 'icon', 'theme')


def rgb(h, a=255):
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a


# Theme.java
BASALT, SLAB, GROOVE = '181414', '26201F', '0E0B0B'
SAND, BRONZE, BONE, SPICE, DANGER = 'C9A56B', '7A5838', 'ECE0C6', 'E6802C', 'D63A28'
WELL = '2E2624'


def new(w, h):
    return Image.new('RGBA', (w, h), (0, 0, 0, 0))


def save(img, *path):
    path = os.path.join(*path)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, optimize=True)


# ------------------------------------------------------------------ icons of 9 x 9
# a light, b base, c dark, d deep, k and l bone
HEART = [".........", ".aab.bbc.", ".abbbbbc.", ".bbbbbcc.", ".bbbbccd.", "..bbccd..", "...ccd...", "....d....", "........."]
FOOD = [".........", "..aab....", ".aabbc...", ".abbbcc..", ".bbbccd..", "..bccdd..", "...cddkk.", "......kl.", "........."]
DROP = [".........", "....a....", "...aab...", "...abb...", "..aabbc..", "..abbbc..", "..bbbcc..", "...ccd...", "........."]
ARMOR = [".........", ".aa...bb.", ".aaabbbc.", ".aabbbcc.", "..abbbc..", "..abbcc..", "..bbccd..", "...bcd...", "........."]
MOUNT = [".........", ".ab...bc.", ".abb.bbc.", ".abbbbbc.", "..kbbbk..", "..abbbc..", "...bbc...", "...kkk...", "........."]
AIR = [".........", "...aab...", "..a...b..", ".a.k...b.", ".a.....c.", ".b.....c.", "..b...c..", "...bcc...", "........."]
BURST = [".........", ".a..b..b.", ".........", "..b...c..", ".a.....c.", "..b...c..", ".........", ".b..c..c.", "........."]
MINI = [".......", ".aab...", "aabbc..", "abbbc..", ".bbccd.", "..cd.kk", ".....kl"]

RED = dict(a='FF8E6C', b='DE3E2A', c='A8261C', d='74160F')
GREEN = dict(a='D2DC6A', b='93A436', c='66761F', d='455212')
BLACK = dict(a='8C7884', b='55444E', c='3B2E37', d='271D24')
ICE = dict(a='F2FFFF', b='A5E2F0', c='66B4D2', d='3C84A6')
GOLD = dict(a='FFF0AE', b='EDBC49', c='B98423', d='7E5512')
MEAT = dict(a='F2B878', b='C97B3E', c='955227', d='653316', k='F6EBD2', l='C9B791')
ROTTEN = dict(a='C6CC6C', b='8D963C', c='626B24', d='434A16', k='D6D9A4', l='9FA46C')
WATER = dict(a='D2F6FF', b='52B9E8', c='2A84BE', d='17598A')
FOUL = dict(a='E2F07A', b='8FB52E', c='5F801C', d='3F5710')
HOT = dict(a='FFE28A', b='F08C2E', c='BC5519', d='7E3410')
HOT_FOUL = dict(a='F4E86A', b='B4A02C', c='7E6C1A', d='54460F')
COLD_FOOD = dict(a='E8FBFF', b='9CC4DC', c='5F8CB0', d='3D6285', k='FFFFFF', l='B4D0E6')
COLD_ROTTEN = dict(a='DDF0C0', b='94B88C', c='5F8A78', d='3E6260', k='EAF5DC', l='A8C8A8')
STEEL = dict(a='F2E6CC', b='CDB083', c='94744A', d='5F4729')
HIDE = dict(a='E9BE82', b='B4793F', c='7E4F26', d='553215', k='F6EBD2')
BUBBLE = dict(a='C8F2FF', b='86D2F2', c='4A9CCB', k='FFFFFF')


def cells(grid):
    return {(x, y) for y, row in enumerate(grid) for x, p in enumerate(row) if p != '.'}


def around(mask, size=9):
    near = {(x + i, y + j) for x, y in mask for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))}
    return {(x, y) for x, y in near - mask if 0 <= x < size and 0 <= y < size}


def bright(pal, k=0.45):
    return {n: '%02X%02X%02X' % tuple(int(int(h[i:i + 2], 16) * (1 - k) + 255 * k) for i in (0, 2, 4)) for n, h in pal.items()}


def fill(img, grid, pal, ox=0, oy=0, cols=range(99)):
    for y, row in enumerate(grid):
        for x, p in enumerate(row):
            if p != '.' and x in cols:
                img.putpixel((ox + x, oy + y), rgb(pal[p]))


def socket(img, grid, ox=0, oy=0, line=GROOVE, inside='463A33', low='352B27'):
    """The empty place of an icon: a dark edge that holds on the sand, an inside that shows at night."""
    mask = cells(grid)
    for x, y in around(mask):
        img.putpixel((ox + x, oy + y), rgb(line))
    for x, y in mask:
        img.putpixel((ox + x, oy + y), rgb(inside if (x, y - 1) not in mask or (x - 1, y) not in mask else low))


def dots(img, points, colour, ox=0, oy=0):
    for x, y in points:
        img.putpixel((ox + x, oy + y), rgb(colour))


LEFT, RIGHT = range(0, 5), range(4, 9)
# each state of the hearts also has its own mark: the colour is never alone
MARKS = {'poisoned_': ([(2, 3), (4, 5), (6, 3), (4, 2)], '3A4710'), 'withered_': ([(4, 2), (3, 3), (4, 4), (3, 5), (4, 6)], '120C10'),
         'frozen_': ([(2, 4), (3, 3), (4, 2), (4, 5), (5, 4), (6, 3)], 'FFFFFF'), 'absorbing_': ([(4, 3), (3, 4), (4, 4), (5, 4), (4, 5)], 'FFF7D2')}
EYES = [(2, 3), (3, 3), (5, 3), (6, 3), (4, 5)]


def hearts():
    for hard in ('', 'hardcore_'):
        for blink in ('', '_blinking'):
            img = new(9, 9)
            socket(img, HEART, line=BONE if blink else GROOVE)
            if hard:
                dots(img, EYES, GROOVE)
            save(img, HUD, 'heart', 'container%s%s.png' % ('_hardcore' if hard else '', blink))
            for state, pal in (('', RED), ('poisoned_', GREEN), ('withered_', BLACK), ('frozen_', ICE), ('absorbing_', GOLD)):
                for part, cols in (('full', range(9)), ('half', LEFT)):
                    img = new(9, 9)
                    fill(img, HEART, bright(pal) if blink else pal, cols=cols)
                    if state:
                        points, colour = MARKS[state]
                        dots(img, [p for p in points if p[0] in cols], colour)
                    if hard:
                        dots(img, [p for p in EYES if p[0] in cols], '2A0A08')
                    save(img, HUD, 'heart', state + hard + part + blink + '.png')
    img = new(9, 9)
    socket(img, MOUNT)
    save(img, HUD, 'heart', 'vehicle_container.png')
    for part, cols in (('full', range(9)), ('half', RIGHT)):
        img = new(9, 9)
        fill(img, MOUNT, HIDE, cols=cols)
        save(img, HUD, 'heart', 'vehicle_%s.png' % part)


def small_icons():
    for tail, pal, inside in (('', MEAT, '463A33'), ('_hunger', ROTTEN, '3E4426')):
        img = new(9, 9)
        socket(img, FOOD, inside=inside)
        save(img, HUD, 'food_empty%s.png' % tail)
        for part, cols in (('full', range(9)), ('half', RIGHT)):
            img = new(9, 9)
            fill(img, FOOD, pal, cols=cols)
            save(img, HUD, 'food_%s%s.png' % (part, tail))
    for part, cols in (('empty', ()), ('half', LEFT), ('full', range(9))):
        img = new(9, 9)
        socket(img, ARMOR)
        fill(img, ARMOR, STEEL, cols=cols)
        save(img, HUD, 'armor_%s.png' % part)
    for name, grid in (('air', AIR), ('air_bursting', BURST)):
        img = new(9, 9)
        if name == 'air':
            socket(img, AIR)
            for y in range(2, 7):
                for x in range(2, 7):
                    if img.getpixel((x, y))[3] == 0 or AIR[y][x] == '.':
                        img.putpixel((x, y), rgb('1C4A66', 190))
        fill(img, grid, BUBBLE)
        save(img, HUD, name + '.png')


# ------------------------------------------------------------------ slabs
def slab(img, x0, y0, x1, y1, inside, top=SAND, bottom=BRONZE, steps=2, alpha=236):
    """Basalt with a line of sandstone and stepped corners, inclusive bounds, on whole pixels."""
    def cut(x, y):
        return min(x - x0, x1 - x) + min(y - y0, y1 - y) < steps

    body = {(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1) if not cut(x, y)}
    for x, y in body:
        edge = any(q not in body for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
        low = (x - x0) + (y - y0) > ((x1 - x0) + (y1 - y0)) // 2 if x in (x0, x1) else y > (y0 + y1) / 2
        img.putpixel((x, y), rgb(bottom if low else top) if edge else rgb(inside, alpha))


def frame(img, x0, y0, x1, y1):
    """A slab with a dark line around the sandstone: the sandstone alone is lost on the sand."""
    slab(img, x0, y0, x1, y1, GROOVE, GROOVE, GROOVE, 2, 255)
    inner = new(*img.size)
    slab(inner, x0 + 1, y0 + 1, x1 - 1, y1 - 1, BASALT, steps=1)
    img.paste(inner, (0, 0), inner.getchannel('A').point(lambda a: 255 if a else 0))


def well(img, x, y, n=18):
    d = ImageDraw.Draw(img)
    d.rectangle((x, y, x + n - 1, y + n - 1), fill=rgb(WELL, 214))
    d.line((x, y, x + n - 1, y), fill=rgb(GROOVE))
    d.line((x, y, x, y + n - 1), fill=rgb(GROOVE))
    d.line((x + 1, y + n - 1, x + n - 1, y + n - 1), fill=rgb('4A3D36'))
    d.line((x + n - 1, y + 1, x + n - 1, y + n - 1), fill=rgb('4A3D36'))


def bars():
    img = new(182, 22)
    frame(img, 0, 0, 181, 21)
    for i in range(9):
        well(img, 2 + 20 * i, 2)
    for i in range(1, 9):  # carved teeth between two slots
        x = 20 * i
        for y0, step in ((2, 1), (19, -1)):
            for j, w in enumerate((2, 1)):
                for dx in range(-w + 1, w + 1):
                    img.putpixel((x + dx, y0 + step * j), rgb(SAND if step > 0 else BRONZE))
        for y in range(8, 14):
            for dx in (0, 1):
                img.putpixel((x + dx, y), rgb(BRONZE))
    save(img, HUD, 'hotbar.png')

    for side, x in (('left', 0), ('right', 7)):
        img = new(29, 24)
        frame(img, x, 1, x + 21, 22)
        well(img, x + 2, 3)
        save(img, HUD, 'hotbar_offhand_%s.png' % side)

    img = new(24, 23)
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, 23, 22), outline=rgb(GROOVE))
    d.rectangle((1, 1, 22, 21), outline=rgb(BONE))
    d.rectangle((2, 2, 21, 20), outline=rgb(SPICE))
    for sx, sy in ((0, 0), (1, 0), (0, 1), (1, 1)):  # stepped corners
        def at(x, y, c):
            img.putpixel((23 - x if sx else x, 22 - y if sy else y), c)
        for p in ((0, 0), (1, 0), (0, 1)):
            at(*p, (0, 0, 0, 0))
        at(1, 1, rgb(GROOVE)), at(2, 2, rgb(BONE)), at(3, 3, rgb(SPICE))
    for y, step in ((1, 1), (21, -1)):  # a tooth of spice in the middle of the two sides
        for x in range(9, 15):
            img.putpixel((x, y), rgb(SPICE))
    save(img, HUD, 'hotbar_selection.png')

    def bar(name, tones, full):
        img = new(182, 5)
        for x in range(182):
            for y in range(5):
                if x in (0, 181) and y in (0, 4):
                    continue
                if y in (0, 4) or x in (0, 181):
                    c = rgb(GROOVE)
                elif not full:
                    c = rgb((SLAB, '3A302B', '4A3D36')[y - 1])
                    if x % 18 == 1:
                        c = rgb(BRONZE)
                else:
                    c = rgb(tones[y - 1])
                    if x % 18 == 1:
                        c = rgb(tones[2])
                img.putpixel((x, y), c)
        save(img, HUD, name + '.png')

    bar('experience_bar_background', None, False)
    bar('experience_bar_progress', ('FFC27A', SPICE, 'A9541A'), True)
    bar('jump_bar_background', None, False)
    bar('jump_bar_progress', ('D2F6FF', '52B9E8', '2A84BE'), True)
    bar('jump_bar_cooldown', ('8C7884', '55444E', '3B2E37'), True)

    # the blow that comes back, as a crysknife: it fills from the bottom
    blade = [(15 - i // 2 - k, 1 + i) for i in range(11) for k in range(0, 2 + (2 < i < 10))]
    grip = [(9 - i // 2 - k, 13 + i) for i in range(4) for k in range(2)] + [(x, 12) for x in range(6, 13)]
    for name, colours in (('background', ('5B4C44', '3A302B')), ('progress', (BONE, SPICE))):
        img = new(18, 18)
        for x, y in around(set(blade + grip), 18):
            img.putpixel((x, y), rgb(GROOVE))
        dots(img, blade, colours[0])
        dots(img, grip, colours[1])
        save(img, HUD, 'hotbar_attack_indicator_%s.png' % name)


# ------------------------------------------------------------------ the sheet of the survival mod, 256 x 256
def ring(img, grid, colour, ox, oy, cols=range(9)):
    for x, y in around(cells(grid)):
        if x in cols:
            img.putpixel((ox + x, oy + y), rgb(colour))


SYMBOLS = {  # 12 x 12
    'fire': ["......a.....", ".....aa.....", "....aab..a..", "..a.abb.ab..", "..ababb.bb..", ".aabbbbbbbc.", ".abbbkkbbbc.",
             ".abbkkkkbbc.", ".bbbkkkkbbc.", "..bbkkkkbc..", "...bbkkbc...", "....bbcc...."],
    'hot': [".....aa.....", ".....aa.....", ".aa......aa.", ".aa.kkkk.aa.", "...kkbbbk...", "aa.kbbbbk.aa", "aa.kbbbbk.aa", "...kbbbbk...",
            ".aa.kkkk.aa.", ".aa......aa.", ".....aa.....", ".....aa....."],
    'normal': ["............", "............", "...kkkkkk...", "..kkaaaabk..", ".kkaaaaabbk.", ".kaaaaaabbk.", ".kaaaaabbbk.",
               ".kkaaabbbbk.", "..kbbbbbbk..", "...kkkkkk...", "............", "............"],
    'cold': [".....ka.....", "....kaab....", "....kaab....", "...kaaabb...", "...kaaabb...", "..kaaaabbc..", "..kaaaabbc..", "...aaabbb...",
             "...aaabbc...", "....aabc....", "....abbc....", ".....bc....."],
    'frost': [".....aa.....", "...a.aa.a...", "....aaaa....", ".a...aa...a.", "..aa.aa.aa..", "aaaaakkaaaaa", "aaaaakkaaaaa", "..aa.aa.aa..",
              ".a...aa...a.", "....aaaa....", "...a.aa.a...", ".....aa....."],
    'unknown': ["............", "...aaaaaa...", "..aa....aa..", "..aa....aa..", "........aa..", "......aaa...", ".....aa.....", ".....aa.....",
                "............", ".....aa.....", ".....aa.....", "............"],
}
TONES = {'fire': dict(a='FF9A3C', b='F0521E', c='B02A12', k='FFE58A'), 'hot': dict(a=SPICE, b='FFD27A', c=SPICE, k='F2A03C'),
         'normal': dict(a=BONE, b='D2BC90', c=SAND, k=SAND), 'cold': dict(a='BDEBFF', b='5DB4E6', c='2F7DB8', k='FFFFFF'),
         'frost': dict(a='BFEFFF', b='BFEFFF', c='BFEFFF', k='FFFFFF'), 'unknown': dict(a='A8967C', b='A8967C', c='A8967C', k='A8967C')}
EDGES = {'fire': DANGER, 'hot': SPICE, 'normal': BRONZE, 'cold': '5CA8D0', 'frost': 'BFEFFF', 'unknown': '5B4C44'}


def plate(img, name, ox, oy, flash=False):
    """A weather symbol on a small stepped slab, so that it reads on the sand as well as at night."""
    p = new(16, 16)
    slab(p, 0, 0, 15, 15, BASALT, top=BONE if flash else EDGES[name], bottom=BONE if flash else EDGES[name], steps=3, alpha=242)
    fill(p, SYMBOLS[name], bright(TONES[name], .35) if flash else TONES[name], 2, 2)
    img.paste(p, (ox, oy))


def half_tone(h):
    return '%02X%02X%02X' % tuple(int(h[i:i + 2], 16) // 2 for i in (0, 2, 4))


def figure(img, ox, oy, pal, flash, dead):
    for x, y, w, h in ((4, 0, 8, 8), (12, 8, 4, 12), (0, 8, 4, 12), (4, 8, 8, 12), (8, 20, 4, 8), (4, 20, 4, 8), (8, 28, 4, 4), (4, 28, 4, 4)):
        for i in range(w):
            for j in range(h):
                edge = i in (0, w - 1) or j in (0, h - 1)
                c = (BONE if flash else half_tone(pal['c'])) if edge else pal['a' if j == 1 or i == 1 else 'c' if j == h - 2 else 'b']
                if dead and not edge and (i + j) % 3 == 0:
                    c = GROOVE
                img.putpixel((ox + x + i, oy + y + j), rgb(c))


DIGITS = {'0': "###|#.#|#.#|#.#|###", '1': ".#.|##.|.#.|.#.|###", '2': "###|..#|###|#..|###", '3': "###|..#|.##|..#|###", '4': "#.#|#.#|###|..#|..#",
          '5': "###|#..|###|..#|###", '6': "###|#..|###|#.#|###", '7': "###|..#|..#|.#.|.#.", '8': "###|#.#|###|#.#|###", '9': "###|#.#|###|..#|###"}


def survival():
    img = new(256, 256)
    # thirst: empty, full, half, on four rows of three (clean, foul, hot, hot and foul)
    for ox, oy, pal, inside, foul in ((0, 0, WATER, '2C4454', 0), (27, 0, FOUL, '3E4426', 1), (0, 9, HOT, '55331F', 0), (27, 9, HOT_FOUL, '4A421E', 1)):
        for i, cols in enumerate(((), range(9), RIGHT)):
            socket(img, DROP, ox + 9 * i, oy, inside=inside, low='2A2523')
            fill(img, DROP, pal, ox + 9 * i, oy, cols)
            if foul:  # dirt in the drop
                dots(img, [p for p in ((3, 5), (5, 4), (5, 6), (4, 3)) if p[0] in cols], '26330A', ox + 9 * i, oy)
    for ox, colour in ((54, 'BDEBFF'), (72, 'E8E36A'), (126, 'FFA23C')):
        ring(img, DROP, colour, ox, 0)
        ring(img, DROP, colour, ox + 9, 0, RIGHT)
    for oy, blink in ((0, False), (9, True)):  # the heart that a wound has broken
        socket(img, HEART, 144, oy, line=BONE if blink else GROOVE, inside='6A2A22', low='4A1C18')
        dots(img, [(4, 2), (3, 3), (4, 4), (5, 5), (4, 6), (4, 7)], BONE if blink else GROOVE, 144, oy)
        dots(img, [(5, 2), (4, 3), (5, 4)], 'B98A6E', 144, oy)
    for ox, pal in ((54, COLD_FOOD), (81, COLD_ROTTEN)):  # hunger in the cold
        for i, cols in enumerate(((), range(9), RIGHT)):
            socket(img, FOOD, ox + 9 * i, 9, inside='33424E', low='28323B')
            fill(img, FOOD, pal, ox + 9 * i, 9, cols)
    ring(img, FOOD, 'F0C552', 108, 9)
    ring(img, FOOD, 'F0C552', 117, 9, RIGHT)
    # the label of an item in a frame, then the shade of the effort behind the drops
    frame(img, 0, 18, 121, 37)
    shade(img, 122, 18)
    for i, (name, flash) in enumerate((('normal', 0), ('fire', 0), ('frost', 0), ('normal', 1), ('fire', 1), ('frost', 1), ('hot', 1), ('cold', 1),
                                       ('hot', 0), ('cold', 0), ('unknown', 0))):
        plate(img, name, 16 * (i + 3), 48, flash)
    for k in range(13):  # an arrow that crosses the symbol, upwards then downwards
        for up, oy, main, light in ((True, 64, SPICE, 'FFC27A'), (False, 80, '5DB4E6', 'D2F6FF')):
            arrow = {}
            for j in range(11):
                w = j if j < 5 else 1
                for x in range(-w, w + 1):
                    arrow[(8 + x if x else 8, j)] = light if x <= 0 else main
            shift = round((k - 6) * 2.4) + 2
            shape = {(x, y + shift) if up else (x, 15 - y - shift): c for (x, y), c in arrow.items()}
            for x, y in around(set(shape), 16):
                if 1 <= y <= 14:
                    img.putpixel((16 * k + x, oy + y), rgb(GROOVE))
            for (x, y), c in shape.items():
                if 1 <= y <= 14 and 0 <= x < 16:
                    img.putpixel((16 * k + x, oy + y), rgb(c))
    # wet clothes: one to four falling drops, never the big drop of the thirst
    bead = [(1, 0), (0, 1), (1, 1), (0, 2), (1, 2)]
    for n in range(4):
        for oy, pal in ((96, WATER), (106, bright(WATER))):
            for ox, dy in ((1, 5), (6, 5), (1, 1), (6, 1))[:n + 1] if n else ((4, 3),):
                points = {(ox + x, dy + y) for x, y in bead}
                for x, y in around(points, 10):
                    img.putpixel((10 * n + x, oy + y), rgb(GROOVE))
                for x, y in points:
                    img.putpixel((10 * n + x, oy + y), rgb(pal['a' if y == dy else 'b']))
    wounds = (dict(a='9AD0A8', b='5CAA80', c='3B7758'), dict(a='FBEBB0', b='DEBE82', c='A5854C'), HOT, RED, dict(a='6B5C54', b='4E423C', c='3A302B'))
    for i, pal in enumerate(wounds):
        figure(img, 16 * i, 136, pal, False, i == 4)
        figure(img, 16 * i, 168, bright(pal, .25), True, i == 4)
    # the thermometer worn on the body
    frame(img, 0, 211, 22, 223)
    dots(img, [(13, 219)], BONE)
    tubes = (None, '2F6FB8', '4A9CD8', '8CCFEE', 'BFDCD8', BONE, 'E8C98A', 'F0A03C', 'E6702C', DANGER)
    for i, tone in enumerate(tubes):
        ox, oy = 22 + 10 * i, 202
        body = {(x, y) for x in range(3, 7) for y in range(1, 20)} | {(x, y) for x in range(2, 8) for y in range(15, 20)} | {(x, 20) for x in range(3, 7)}
        for x, y in around(body, 22):
            if x < 10:
                img.putpixel((ox + x, oy + y), rgb(SAND if x < 5 else BRONZE))
        for x, y in body:
            core = x in (4, 5) and 2 <= y or 3 <= x <= 6 and 16 <= y <= 19
            c = GROOVE if not core else WELL if tone is None else tone
            if tone and core and x == 4 and y < 18:
                c = bright({'t': tone}, .4)['t']
            img.putpixel((ox + x, oy + y), rgb(c))
        for y in range(3, 15, 3):
            img.putpixel((ox + 6, oy + y), rgb(SAND))
    for n, (x, y) in {'0': (17, 231), '1': (1, 225), '2': (5, 225), '3': (9, 225), '4': (13, 225), '5': (17, 225), '6': (1, 231), '7': (5, 231),
                      '8': (9, 231), '9': (13, 231)}.items():
        fill(img, DIGITS[n].split('|'), {'#': BONE}, x, y)
    save(img, ASSETS, 'legendarysurvivaloverhaul', 'textures', 'gui', 'overlay.png')


def shade(img, ox, oy):
    # exhaustion: a thin line under the icons (the usual chequered strip shows between the drops)
    for x in range(81):
        img.putpixel((ox + x, oy + 8), rgb(GROOVE))


def saturation():
    img = new(256, 256)
    from_right = (range(6, 9), range(4, 9), range(3, 9), range(9))
    for oy, colour in ((0, 'F0C552'), (9, DANGER)):
        for i, cols in enumerate(from_right):
            ring(img, FOOD, colour, 9 * i, oy, cols)
    shade(img, 0, 18)
    mini = cells(MINI)
    for oy, pal in ((27, dict(a='FFE9A0', b='F0C552', c='B98423', d='B98423', k='FFE9A0', l='F0C552')), (34, RED | dict(k='FF8E6C', l='DE3E2A'))):
        for i, cols in enumerate((range(5, 7), range(3, 7), range(2, 7), range(7), ())):
            dots(img, mini, '463A33', 7 * i, oy)
            fill(img, MINI, pal, 7 * i, oy, cols)
    save(img, ASSETS, 'appleskin', 'textures', 'icons.png')
    img = new(9, 9)
    ring(img, FOOD, 'F0C552', 0, 0)
    save(img, ASSETS, 'appleskin', 'textures', 'gui', 'sprites', 'tooltip_hunger_outline.png')


# ------------------------------------------------------------------ the map
def smooth(size, paint, k=4):
    """Paint k times larger, then reduce: clean curves at the size of the file."""
    img = new(size * k, size * k)
    paint(ImageDraw.Draw(img), k)
    # reduce with premultiplied colours, or the transparent black darkens every edge
    return img.convert('RGBa').resize((size, size), Image.BOX).convert('RGBA')


def rim(size):
    u = size / 512

    def paint(d, k):
        c = size * k / 2

        def disc(r, colour):
            r *= u * k
            d.ellipse((c - r, c - r, c + r - 1, c + r - 1), fill=colour)

        def tooth(angle, r0, r1, width, colour):
            a = math.radians(angle)
            s, t, w = math.sin(a), -math.cos(a), width * u * k / 2
            r0, r1 = r0 * u * k, r1 * u * k
            d.polygon([(c + s * r + t * e, c + t * r - s * e) for r, e in ((r0, -w), (r1, -w), (r1, w), (r0, w))], fill=colour)

        for i in range(8):  # a soft shade on the land, one line only
            disc(236 - i, rgb('000000', 100 - 12 * i))
        disc(228, (0, 0, 0, 0))
        band = [(255.5, rgb(GROOVE)), (252, rgb(SAND)), (247, rgb(BASALT)), (240, rgb(BRONZE)), (236, None)]
        for (r, colour), (inner, _) in zip(band, band[1:]):
            w = (r - inner) * u * k
            d.ellipse((c - r * u * k, c - r * u * k, c + r * u * k - 1, c + r * u * k - 1), outline=colour, width=round(w))
        for i in range(64):
            if i % 16:
                tooth(i * 5.625, 239, 248, 5 if i % 8 == 0 else 2.4, rgb(SAND if i % 8 == 0 else BRONZE))
        for i in range(4):  # stepped shoulders on both sides of the compass points
            for side in (-1, 1):
                tooth(i * 90 + side * 5.2, 236, 252, 8, rgb(SAND))
                tooth(i * 90 + side * 7, 240, 252, 6, rgb(BRONZE))
    return smooth(size, paint)


def journeymap():
    out = os.path.join(JM, 'flat', 'minimap')
    for size in (256, 512):
        save(rim(size), out, 'circle', 'dune_rim_%d.png' % size)
        r = 238 * size / 512
        save(smooth(size, lambda d, k: d.ellipse(((size / 2 - r) * k, (size / 2 - r) * k, (size / 2 + r) * k - 1, (size / 2 + r) * k - 1),
                                                 fill=(255, 255, 255, 255))), out, 'circle', 'dune_mask_%d.png' % size)

    # the same slab for the four points: it is turned a quarter at a time
    point = new(48, 48)
    slab(point, 0, 0, 47, 47, SAND, SAND, SAND, 15, 255)
    inner = new(48, 48)
    slab(inner, 4, 4, 43, 43, BASALT, BASALT, BASALT, 13, 255)
    point.alpha_composite(inner)
    save(point, out, 'circle', 'dune_compass_point.png')
    save(point, out, 'square', 'dune_compass_point.png')

    line = (GROOVE, SAND, SAND, BASALT, BASALT, BASALT, BRONZE, GROOVE)
    corner = new(8, 8)
    for x in range(8):
        for y in range(8):
            corner.putpixel((x, y), rgb(line[min(x, y)]) if x + y > 1 else (0, 0, 0, 0))
    side = new(8, 1)
    for x in range(8):
        side.putpixel((x, 0), rgb(line[x]))
    for name, img in (('topleft', corner), ('topright', corner.transpose(Image.FLIP_LEFT_RIGHT)), ('bottomleft', corner.transpose(Image.FLIP_TOP_BOTTOM)),
                      ('bottomright', corner.transpose(Image.ROTATE_180)), ('left', side), ('right', side.transpose(Image.FLIP_LEFT_RIGHT)),
                      ('top', side.transpose(Image.ROTATE_270)), ('bottom', side.transpose(Image.ROTATE_90))):
        save(img, out, 'square', 'dune_%s.png' % name)

    with open(os.path.join(JM, 'flat', 'Dune.theme2.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(theme(), f, indent=2, ensure_ascii=False)
        f.write('\n')
    # JourneyMap writes this file itself when it is missing; the value is only a default, a saved choice wins
    with open(os.path.join(JM, 'default.theme.config'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump({'directory': 'flat', 'filename': 'Dune', 'name': 'Dune'}, f, indent=2)
        f.write('\n')

    # the player: an arrowhead, the tip downwards because the map turns it from the south. Drawn at a fifth of its size.
    head = [(80, 142), (34, 40), (80, 62), (126, 40)]

    def scaled(points, s, k):
        return [((80 + (x - 80) * s) * k, (82 + (y - 82) * s) * k) for x, y in points]
    back = smooth(160, lambda d, k: (d.polygon(scaled(head, 1.32, k), fill=rgb(GROOVE)), d.polygon(scaled(head, 1.08, k), fill=rgb(BONE))))
    front = smooth(160, lambda d, k: d.polygon(scaled(head, .74, k), fill=(255, 255, 255, 255)))
    save(back, ASSETS, 'journeymap', 'ui', 'img', 'marker-player-bg-160.png')
    save(front, ASSETS, 'journeymap', 'ui', 'img', 'marker-player-160.png')


def theme():
    def c(colour, alpha=1.0):
        return {'color': '#' + colour.lower(), 'alpha': alpha}

    def box(w, h, colour='ffffff', alpha=1.0):
        return {'width': w, 'height': h, **c(colour, alpha)}

    def label(back, alpha, fore=BONE):
        return {'margin': 0, 'background': c(back, alpha), 'foreground': c(fore), 'highlight': c(SPICE), 'shadow': False}

    def bar(prefix, w, h):
        return {'useThemeImages': True, 'prefix': prefix, 'margin': 4, 'padding': 0, 'begin': box(w, h, '000000', 0.0),
                'inner': box(20, 20, '000000', 0.0), 'end': box(w, h, '000000', 0.0)}

    def button(on, off):
        return {'useThemeImages': False, 'width': 20, 'height': 20, 'prefix': '', 'tooltipOnStyle': '§6', 'tooltipOffStyle': '§7',
                'tooltipDisabledStyle': '§8', 'iconOn': c(on), 'iconOff': c(off), 'iconHoverOn': c(SPICE), 'iconHoverOff': c(SPICE),
                'iconDisabled': c('5b4c44'), 'buttonOn': c(SAND), 'buttonOff': c(BRONZE), 'buttonHoverOn': c(BONE), 'buttonHoverOff': c(SAND),
                'buttonDisabled': c('5b4c44')}

    common = {'margin': 8, 'labelTop': label(BASALT, .86), 'labelTopInside': False, 'labelBottom': label(BASALT, .86), 'labelBottomInside': False,
              'compassLabel': label(BASALT, 0.0), 'compassPoint': box(18, 18), 'compassPointLabelPad': 0, 'compassPointOffset': -4.0,
              'compassShowNorth': True, 'compassShowSouth': True, 'compassShowEast': True, 'compassShowWest': True, 'waypointOffset': 0.0,
              'reticle': c(GROOVE, .22), 'reticleHeading': c(SPICE, .55), 'reticleThickness': 1.0, 'reticleHeadingThickness': 1.5,
              'reticleOffsetOuter': 30, 'reticleOffsetInner': 22, 'frame': c('ffffff'), 'prefix': 'dune_'}
    return {
        'schema': 2, 'author': 'Arrakis Colonies', 'name': 'Dune', 'directory': 'flat',
        'container': {'toolbar': {'horizontal': bar('h', 0, 20), 'vertical': bar('v', 20, 0)}},
        'control': {'button': button(BONE, BONE), 'toggle': button(BONE, 'a8967c')},
        'fullscreen': {'background': c(BASALT, .9), 'statusLabel': label(BASALT, .86)},
        'icon': box(20, 20),
        'minimap': {
            'circle': {'rim256': box(256, 256), 'mask256': box(256, 256), 'rim512': box(512, 512), 'mask512': box(512, 512), 'rotates': False, **common},
            'square': {'topLeft': box(8, 8), 'top': box(1, 8), 'topRight': box(8, 8), 'right': box(8, 1), 'bottomRight': box(8, 8), 'bottom': box(1, 8),
                       'bottomLeft': box(8, 8), 'left': box(8, 1), **common}}}


if __name__ == '__main__':
    hearts()
    small_icons()
    bars()
    survival()
    saturation()
    journeymap()
    print('HUD drawn')
