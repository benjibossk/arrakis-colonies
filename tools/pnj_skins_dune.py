"""Named NPCs of the modpack: 64x64 player-format skins and their Easy NPC presets. Original designs.

usage: python tools/pnj_skins_dune.py [--preview out.png]
"""
import json, random, sys
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1] / 'server' / 'kubejs'
SKINS = ROOT / 'assets' / 'dune' / 'textures' / 'entity' / 'npc'
PRESETS = ROOT / 'data' / 'dune_peuples' / 'easy_npc' / 'preset' / 'humanoid'

# name: (width, height, depth, base uv, overlay uv)
PARTS = dict(head=(8, 8, 8, (0, 0), (32, 0)), body=(8, 12, 4, (16, 16), (16, 32)),
             rarm=(4, 12, 4, (40, 16), (40, 32)), larm=(4, 12, 4, (32, 48), (48, 48)),
             rleg=(4, 12, 4, (0, 16), (0, 32)), lleg=(4, 12, 4, (16, 48), (0, 48)))
SIDES = ('right', 'front', 'left', 'back')
ARMS, LEGS = ('rarm', 'larm'), ('rleg', 'lleg')


def rgb(h): return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))
def mul(c, k): return tuple(max(0, min(255, int(v*k))) for v in c)


class Skin:
    def __init__(self, seed):
        self.im = Image.new('RGBA', (64, 64))
        self.rnd = random.Random(seed)

    def face(self, part, side, over=False):
        """(x, y, w, h) of one face in the sheet."""
        w, h, d, base, top = PARTS[part]
        u, v = top if over else base
        return {'top': (u+d, v, w, d), 'bottom': (u+d+w, v, w, d), 'right': (u, v+d, d, h),
                'front': (u+d, v+d, w, h), 'left': (u+d+w, v+d, d, h), 'back': (u+2*d+w, v+d, w, h)}[side]

    def rect(self, part, side, x, y, w, h, c, over=False, noise=.05):
        fx, fy, fw, fh = self.face(part, side, over)
        for j in range(max(0, y), min(fh, y+h)):
            for i in range(max(0, x), min(fw, x+w)):
                k = 1 + self.rnd.uniform(-noise, noise)
                self.im.putpixel((fx+i, fy+j), mul(rgb(c), k) + (255,))

    def px(self, part, side, x, y, c, over=False): self.rect(part, side, x, y, 1, 1, c, over, 0)

    def band(self, part, y, h, c, over=False):
        """Horizontal band all around a part."""
        for s in SIDES: self.rect(part, s, 0, y, 8, h, c, over)

    def wrap(self, part, c, y=0, h=12, over=False, caps=True):
        self.band(part, y, h, c, over)
        if caps:
            if y == 0: self.rect(part, 'top', 0, 0, 8, 8, c, over)
            if y + h >= PARTS[part][1]: self.rect(part, 'bottom', 0, 0, 8, 8, c, over)

    def folds(self, part, c, xs, y=2, h=10, side='front', over=False):
        for x in xs: self.rect(part, side, x, y, 1, h, c, over, .03)

    def head(self, skin, hair, eyes, blue=False, age=False):
        self.wrap('head', skin, 0, 8)
        self.rect('head', 'top', 0, 0, 8, 8, hair)
        self.rect('head', 'back', 0, 0, 8, 6, hair)
        for s in ('right', 'left'): self.rect('head', s, 0, 0, 8, 3, hair)
        self.rect('head', 'front', 0, 0, 8, 2, hair)
        shade = '%02x%02x%02x' % mul(rgb(skin), .78)
        for x in (1, 5):                                  # brows and eyes
            self.rect('head', 'front', x, 3, 2, 1, shade)
        white = '3f6fd8' if blue else 'e8e4dc'
        for x, c in ((1, white), (2, eyes), (5, eyes), (6, white)): self.px('head', 'front', x, 4, c)
        self.rect('head', 'front', 3, 5, 2, 1, shade)
        self.rect('head', 'front', 3, 6, 2, 1, '8a4a44')
        if age:
            for x, y in ((1, 5), (6, 5), (2, 6), (5, 6), (3, 2)): self.px('head', 'front', x, y, shade)

    def limbs(self, sleeve, hand, trouser, boot, cuff=None):
        for a in ARMS:
            self.wrap(a, sleeve)
            self.wrap(a, hand, 10, 2)
            self.rect(a, 'top', 0, 0, 4, 4, sleeve)
            if cuff: self.band(a, 9, 1, cuff)
        for l in LEGS:
            self.wrap(l, trouser)
            self.wrap(l, boot, 8, 4)

    def hood(self, c, trim=None, veil=None):
        """Overlay hood: top, back, sides, and a border around the face."""
        self.rect('head', 'top', 0, 0, 8, 8, c, True)
        self.rect('head', 'back', 0, 0, 8, 8, c, True)
        self.rect('head', 'right', 0, 0, 7, 8, c, True)
        self.rect('head', 'left', 1, 0, 7, 8, c, True)
        self.rect('head', 'front', 0, 0, 8, 1, c, True)
        for x in (0, 7): self.rect('head', 'front', x, 1, 1, 7, c, True)
        if trim:
            self.rect('head', 'front', 1, 0, 6, 1, trim, True, 0)
            for x in (0, 7): self.rect('head', 'front', x, 1, 1, 7, trim, True, 0)
        if veil:
            self.rect('head', 'front', 1, 5, 6, 3, veil, True)
        for x in (2, 5): self.rect('head', 'back', x, 2, 1, 6, '%02x%02x%02x' % mul(rgb(c), .75), True)

    def skirt(self, c, length=11, trim=None, split=False):
        """Long robe or coat tails on the leg overlays."""
        for n, l in enumerate(LEGS):
            self.band(l, 0, length, c, True)
            self.folds(l, '%02x%02x%02x' % mul(rgb(c), .75), [1 + n], 2, length - 2, over=True)
            self.folds(l, '%02x%02x%02x' % mul(rgb(c), .8), [2 - n], 3, length - 3, 'back', True)
            if trim: self.band(l, length - 1, 1, trim, True)
            if split: self.rect(l, 'front', 3 if n == 0 else 0, 0, 1, length, trim or c, True)


def sister(k, robe, trim, skin, hair, eyes='4a3a2a', veil=None, age=False, blue=False):
    k.head(skin, hair, eyes, blue, age)
    dark = '%02x%02x%02x' % mul(rgb(robe), .6)
    k.wrap('body', robe)
    k.limbs(robe, skin, robe, dark)
    k.folds('body', dark, (2, 5), 3, 9)
    k.rect('body', 'front', 3, 0, 2, 1, skin)
    k.rect('body', 'front', 3, 1, 2, 4, trim)
    k.band('body', 7, 1, trim)
    for a in ARMS:                                         # wide sleeves
        k.band(a, 6, 4, robe, True)
        k.band(a, 9, 1, trim, True)
    k.hood(robe, trim, veil)
    k.skirt(robe, 12, trim)


def reverend_mother(k):
    sister(k, '17151c', 'b8953f', 'c9a58c', 'b8b4b0', '3f6fd8', age=True, blue=True)
    k.rect('body', 'front', 3, 3, 2, 2, 'd9b552', noise=0)


def sister_a(k): sister(k, '221f2b', '6c4f8f', 'd9b49a', '3a2a20', veil='2e2938')


def sister_b(k): sister(k, '2a2733', 'a9adb8', '8d5f44', '17100c', '2b1d14')


def guild_agent(k):
    robe, dark, band, skin = '56657a', '333d4d', 'd2772e', 'd6cfc4'
    k.head(skin, 'cfc7bb', '3f6fd8', blue=True)
    k.wrap('body', robe)
    k.limbs(robe, skin, dark, '20252e', cuff=band)
    k.folds('body', dark, (1, 6), 2, 10)
    k.rect('body', 'front', 3, 0, 2, 12, dark)
    k.band('body', 8, 1, band)
    for x, y in ((1, 2), (2, 2), (1, 3), (2, 3), (3, 3), (2, 4), (3, 4)):   # two linked squares
        if (x, y) != (2, 3): k.px('body', 'front', x, y, 'e8c27a')
    k.band('head', 6, 2, dark, True)                       # high collar
    k.rect('head', 'front', 2, 6, 4, 2, '000000', True)
    fx, fy, _, _ = k.face('head', 'front', True)
    for i in range(2, 6):
        for j in (6, 7): k.im.putpixel((fx+i, fy+j), (0, 0, 0, 0))
    k.skirt(robe, 10, band)


def choam_factor(k):
    coat, ivory, gold, teal, skin = '6e2433', 'e4dac2', 'dcb24a', '1f6a6c', 'c68d68'
    k.head(skin, '2b1d16', '3b2a1a')
    k.rect('head', 'front', 1, 6, 6, 2, '3a281c')
    k.rect('head', 'front', 3, 6, 2, 1, '9a5a50')
    k.wrap('head', teal, 0, 2, True, False)                # flat cap
    k.rect('head', 'top', 0, 0, 8, 8, teal, True)
    k.band('head', 1, 1, gold, True)
    k.wrap('body', coat)
    k.limbs(coat, skin, '2c2630', '1c1512', cuff=gold)
    k.rect('body', 'front', 2, 0, 4, 12, ivory)
    for x in (1, 6): k.rect('body', 'front', x, 0, 1, 12, gold)
    for x, y in ((2, 1), (3, 2), (4, 2), (5, 1)): k.px('body', 'front', x, y, gold)   # chain of office
    k.rect('body', 'front', 3, 3, 2, 1, gold)
    k.band('body', 7, 2, teal)
    k.rect('body', 'front', 3, 7, 2, 2, gold)
    k.skirt(coat, 9, gold, split=True)


def smuggler_boss(k):
    coat, patch, shirt, leather, skin = '8a7658', '5f6650', '3c3a38', '4a2f1e', 'b07c56'
    k.head(skin, '453024', '5a7a4a')
    for x, y in ((0, 2), (1, 3), (2, 4), (1, 4), (3, 2)): k.px('head', 'front', x, y, '141010')   # patch and strap
    k.rect('head', 'front', 4, 2, 4, 1, '453024')
    for x, y in ((6, 2), (6, 3), (5, 5), (5, 6)): k.px('head', 'front', x, y, 'd89c86')            # scar
    for x in (0, 1, 2, 5, 6, 7): k.px('head', 'front', x, 7, '7a5a46')                             # stubble
    k.wrap('body', coat)
    k.limbs(coat, leather, '46423c', '2b1c12')
    k.rect('body', 'front', 2, 0, 4, 12, shirt)
    for y, x in enumerate(range(0, 8)):
        k.rect('body', 'front', x, y, 1, 2, leather)
        k.rect('body', 'back', 7 - x, y, 1, 2, leather)
        if y % 2: k.px('body', 'front', x, y, 'd0a84c')                                            # cartridges
    k.band('body', 9, 1, leather)
    k.px('body', 'front', 3, 9, 'c8c8c0')
    k.rect('body', 'back', 1, 8, 3, 3, patch)
    k.rect('rarm', 'front', 1, 3, 2, 2, patch)
    k.rect('lleg', 'front', 0, 5, 3, 2, patch)
    k.band('head', 6, 2, '7c3b2a', True)                   # scarf
    k.rect('head', 'front', 2, 7, 4, 1, '8d4734', True)
    k.skirt(coat, 8, split=True)
    k.rect('rleg', 'right', 0, 3, 4, 4, leather, True)     # holster


def planetologist(k):
    robe, under, sash, leather, skin = 'b9a67e', '5d6b5a', '3f6b4c', '4a3524', 'b98560'
    k.head(skin, '6e6458', '2f6fd0')                       # blue within blue
    for x in range(1, 7): k.px('head', 'front', x, 6, '7a7064')                                    # greying beard
    for x in range(2, 6): k.px('head', 'front', x, 7, '7a7064')
    k.wrap('body', robe)
    k.limbs(robe, leather, under, '3a2a1d', cuff='8f7d59')
    k.rect('body', 'front', 3, 0, 2, 9, under)             # stillsuit under the open robe
    k.px('body', 'front', 3, 2, '2b2f2b'); k.px('body', 'front', 4, 5, '2b2f2b')
    k.band('body', 8, 2, sash)
    k.rect('body', 'front', 5, 10, 2, 2, leather)          # sample pouch
    k.px('body', 'front', 1, 3, 'c9a64a')                  # imperial seal
    k.px('body', 'front', 1, 4, 'c9a64a')
    k.rect('head', 'back', 0, 0, 8, 8, robe, True)         # hood
    k.rect('head', 'top', 0, 0, 8, 8, robe, True)
    k.rect('head', 'right', 0, 0, 4, 8, robe, True)
    k.rect('head', 'left', 4, 0, 4, 8, robe, True)
    k.skirt(robe, 8, split=True)


def smuggler_contact(k):
    cloak, vest, shirt, leather, skin = '3f4a4c', '6b4a2c', 'a39a84', '33241a', 'c69370'
    k.head(skin, '2a211c', '4a3a2a')
    for x in range(1, 7): k.px('head', 'front', x, 6, '3a2d25')                                    # moustache, short beard
    for x in range(2, 6): k.px('head', 'front', x, 7, '3a2d25')
    k.wrap('body', cloak)
    k.limbs(cloak, leather, '4d4438', '231812')
    k.rect('body', 'front', 1, 0, 6, 12, vest)
    k.rect('body', 'front', 3, 0, 2, 9, shirt)
    for y in (2, 5, 8): k.px('body', 'front', 2, y, 'c49a4a')                                      # buttons
    k.band('body', 9, 1, leather)
    k.px('body', 'front', 4, 9, 'c8c8c0')
    k.rect('body', 'front', 5, 10, 2, 2, leather)                                                  # purse
    k.band('head', 0, 2, cloak, True)                      # hood
    k.rect('head', 'back', 0, 0, 8, 8, cloak, True)
    k.rect('head', 'top', 0, 0, 8, 8, cloak, True)
    k.rect('head', 'right', 0, 0, 5, 8, cloak, True)
    k.rect('head', 'left', 3, 0, 5, 8, cloak, True)
    k.rect('larm', 'front', 1, 4, 2, 1, 'c49a4a')
    k.skirt(cloak, 9, split=True)


def fremen_naib(k):
    sand, dark, red, suit, skin = 'b59a6a', '7d6746', '8c3524', '45403a', 'a9744f'
    k.head(skin, '8f8a84', '2f5fd0', blue=True, age=True)
    k.rect('head', 'front', 1, 6, 6, 2, 'a7a29a')
    k.rect('head', 'front', 3, 6, 2, 1, '8a4a44')
    for x, y in ((3, 4), (3, 5), (2, 6)): k.px('head', 'front', x, y, '1d1b19')   # nose tube
    k.wrap('body', suit)
    k.limbs(suit, skin, suit, '6a4f34')
    k.folds('body', '2e2a26', (2, 5), 1, 11)
    for y in (3, 6): k.rect('body', 'front', 2, y, 4, 1, '6b6258')
    for a in ARMS:
        k.band(a, 0, 6, sand, True)
        k.band(a, 5, 1, red, True)
        k.rect(a, 'top', 0, 0, 4, 4, sand, True)
    for x in (0, 6):                                       # open cloak
        k.rect('body', 'front', x, 0, 2, 12, sand, True)
    for x in (1, 6): k.rect('body', 'front', x, 0, 1, 12, red, True)
    for s in ('right', 'left', 'back'): k.rect('body', s, 0, 0, 8, 12, sand, True)
    k.folds('body', dark, (1, 4, 6), 1, 11, 'back', True)
    k.hood(sand, red)
    k.skirt(sand, 10, red)
    for l in LEGS:                                         # cloak open in front
        fx, fy, _, _ = k.face(l, 'front', True)
        for i in ((2, 3) if l == 'rleg' else (0, 1)):
            for j in range(12): k.im.putpixel((fx+i, fy+j), (0, 0, 0, 0))


def worm_master(k):
    rust, dark, suit, strap, steel, skin = '8a5a3a', '5c3a25', '3b3733', '2a201a', 'aab0b4', '8f5f42'
    k.head(skin, '2a211b', '2f5fd0', blue=True, age=True)
    k.rect('head', 'front', 1, 6, 6, 2, '3a2f27')          # short beard
    k.rect('head', 'front', 3, 6, 2, 1, '7a4038')
    k.rect('head', 'front', 6, 3, 1, 3, 'c08a70')          # sand scar
    for x, y in ((3, 4), (3, 5), (2, 6)): k.px('head', 'front', x, y, '1d1b19')
    k.wrap('body', suit)
    k.limbs(suit, strap, suit, dark)
    k.folds('body', '282521', (2, 5), 1, 11)
    for y in (3, 6): k.rect('body', 'front', 2, y, 4, 1, '6b6258')
    for i in range(8): k.px('body', 'front', i, 1+i, strap, True)   # harness across the chest
    k.band('body', 9, 1, strap, True)
    k.rect('body', 'front', 3, 9, 2, 1, steel, True)
    k.rect('body', 'back', 0, 0, 8, 12, rust, True)
    k.folds('body', dark, (0, 7), 2, 11, 'back', True)
    for i in range(8):                                     # two maker hooks crossed on the back
        k.px('body', 'back', i, 2+i, steel, True)
        k.px('body', 'back', 7-i, 2+i, steel, True)
    for x, y in ((0, 1), (1, 1), (7, 1), (6, 1)): k.px('body', 'back', x, y, steel, True)
    for a in ARMS:
        k.band(a, 0, 4, rust, True)
        k.band(a, 4, 1, dark, True)
        k.rect(a, 'top', 0, 0, 4, 4, rust, True)
        k.band(a, 9, 1, strap, True)
    k.hood(rust, dark)


def water_seller(k):
    cloth, shade, blue, skin, hide = 'c9b58c', '9a8661', '2f6f8f', 'a9744f', '6a4a30'
    k.head(skin, '2b1d14', '2f5fd0', blue=True)
    k.wrap('body', cloth)
    k.limbs(cloth, skin, shade, hide, cuff=blue)
    k.folds('body', shade, (1, 4, 6), 1, 11)
    k.folds('body', shade, (2, 5), 1, 11, 'back')
    for i in range(8): k.px('body', 'front', 7-i, 1+i, hide, True)  # strap of the water skins
    k.band('body', 8, 1, blue, True)
    k.rect('body', 'front', 0, 9, 2, 3, hide, True)        # water skins at the belt
    k.rect('body', 'front', 5, 9, 2, 3, hide, True)
    for x in (0, 5): k.px('body', 'front', x, 9, '9fd6e8', True)
    k.rect('body', 'back', 1, 2, 6, 6, hide, True)         # literjon on the back
    k.rect('body', 'back', 2, 3, 4, 4, blue, True)
    k.rect('body', 'back', 2, 3, 1, 2, '9fd6e8', True)
    k.hood(cloth, blue, shade)
    k.skirt(cloth, 11, blue)


def harkonnen_officer(k):
    # shaven skull, high collar, black tunic with a rust red plastron and iron clasps
    coat, dark, black, red, rust, iron, skin = '26262b', '1b1b1f', '101012', '8c1f1c', 'b5481f', '8d9096', 'd9cfc6'
    k.head(skin, 'c9beb4', '3a4348')
    k.wrap('body', coat)
    k.limbs(coat, black, dark, black, cuff=red)
    k.rect('body', 'front', 0, 0, 8, 1, black)
    k.rect('body', 'front', 2, 1, 4, 7, red)
    k.rect('body', 'front', 3, 0, 2, 1, iron)
    for y in (2, 4, 6):
        k.px('body', 'front', 2, y, iron)
        k.px('body', 'front', 5, y, iron)
    for x, y in ((3, 2), (4, 2), (3, 3), (4, 3), (3, 4), (4, 4)): k.px('body', 'front', x, y, rust)
    k.band('body', 8, 2, black)
    k.rect('body', 'front', 3, 8, 2, 2, iron)
    for a in ARMS:
        k.band(a, 0, 3, black, True)
        k.rect(a, 'top', 0, 0, 4, 4, black, True)
        k.band(a, 3, 1, red, True)
    k.skirt(coat, 5, black, split=True)


def atreides_officer(k):
    green, dark, black, gold, red, skin = '2f5540', '1f3a2c', '17191a', 'd4af46', 'a8262a', 'cc9a78'
    k.head(skin, '2a1b12', '46603a')
    k.wrap('body', green)
    k.limbs(green, black, dark, black, cuff=gold)
    k.rect('body', 'front', 0, 0, 8, 1, black)
    k.rect('body', 'front', 3, 0, 2, 1, gold)
    for y in (2, 4, 6): k.px('body', 'front', 5, y, gold)
    for x, y in ((0, 2), (4, 2), (1, 3), (2, 3), (3, 3), (2, 2), (2, 4)):   # red hawk, wings up
        k.px('body', 'front', x, y, red)
    k.band('body', 8, 2, black)
    k.rect('body', 'front', 3, 8, 2, 2, gold)
    for a in ARMS:                                         # shoulder boards
        k.band(a, 0, 2, black, True)
        k.rect(a, 'top', 0, 0, 4, 4, black, True)
        k.band(a, 2, 1, gold, True)
    k.skirt(green, 5, black, split=True)


def sardaukar_bashar(k):
    ivory, shade, grey, dark, gold, skin = 'd8d4c8', 'b3aea1', '7d7a72', '35343a', 'b08a3c', 'c79f82'
    k.head(skin, '8d8a86', '5a6b7c')
    k.rect('head', 'front', 6, 5, 1, 2, 'a3705a')          # duelling scar
    k.wrap('body', ivory)
    k.limbs(ivory, dark, grey, dark, cuff=gold)
    k.rect('body', 'front', 0, 0, 8, 1, dark)              # high collar
    k.rect('body', 'front', 3, 1, 2, 7, shade)             # breastplate ridge
    for y in (2, 4, 6): k.px('body', 'front', 2, y, gold)
    k.rect('body', 'front', 5, 2, 2, 1, gold)              # rank bars
    k.rect('body', 'front', 5, 4, 2, 1, dark)
    k.rect('body', 'back', 3, 1, 2, 7, shade)
    k.band('body', 8, 2, dark)
    k.rect('body', 'front', 3, 8, 2, 2, gold)
    for a in ARMS:                                         # ivory pauldrons edged with gold
        k.band(a, 0, 3, ivory, True)
        k.rect(a, 'top', 0, 0, 4, 4, ivory, True)
        k.band(a, 3, 1, gold, True)
    k.band('head', 0, 2, dark, True)                       # field cap
    k.rect('head', 'top', 0, 0, 8, 8, dark, True)
    k.band('head', 2, 1, gold, True)
    k.skirt(ivory, 5, dark, split=True)


# name: (painter, label, category)
PEOPLE = dict(reverend_mother=(reverend_mother, 'Bene Gesserit Reverend Mother', 'bene_gesserit'),
              sister_a=(sister_a, 'Bene Gesserit Sister (veiled)', 'bene_gesserit'),
              sister_b=(sister_b, 'Bene Gesserit Sister', 'bene_gesserit'),
              guild_agent=(guild_agent, 'Spacing Guild Agent', 'guild'),
              choam_factor=(choam_factor, 'CHOAM Factor', 'choam'),
              smuggler_boss=(smuggler_boss, 'Smuggler Boss', 'smugglers'),
              smuggler_contact=(smuggler_contact, 'Smuggler Contact', 'smugglers'),
              fremen_naib=(fremen_naib, 'Fremen Naib', 'fremen'),
              worm_master=(worm_master, 'Fremen Worm Master', 'fremen'),
              water_seller=(water_seller, 'Fremen Water Seller', 'fremen'),
              atreides_officer=(atreides_officer, 'Atreides Officer', 'atreides'),
    harkonnen_officer=(harkonnen_officer, 'Harkonnen Officer', 'harkonnen'),
              sardaukar_bashar=(sardaukar_bashar, 'Sardaukar Bashar', 'corrino'),
              planetologist=(planetologist, 'Imperial Planetologist', 'fremen'))


SOLARI, SPICE = 'dune:solari', 'dunemm:spice'
# CHOAM counter at the spaceports: (paid item, count, given item, count, uses between two restocks).
# Spice pays less here than with a caravan (4 for 10 solaris), and nothing the factor sells can be sold back to him.
CHOAM_OFFERS = [
    (SPICE, 4, SOLARI, 8, 32),
    ('minecraft:wheat', 24, SOLARI, 2, 16),
    ('minecraft:leather', 8, SOLARI, 3, 16),
    ('minecraft:glass', 32, SOLARI, 2, 16),
    (SOLARI, 12, 'minecraft:iron_ingot', 4, 32),
    (SOLARI, 10, 'minecraft:copper_ingot', 8, 32),
    (SOLARI, 10, 'create:zinc_ingot', 4, 32),
    (SOLARI, 6, 'minecraft:andesite', 16, 32),
    (SOLARI, 10, 'minecraft:stripped_oak_log', 8, 32),
    (SOLARI, 6, 'minecraft:coal', 6, 32),
    (SOLARI, 10, 'dunemm:plastic_fibers', 4, 32),
    (SOLARI, 20, 'dunemm:plasteel_ingot', 2, 16),
    (SOLARI, 6, 'minecraft:bread', 6, 16),
    (SOLARI, 8, 'legendarysurvivaloverhaul:purified_water_bottle', 2, 16),
    (SOLARI, 48, 'minecraft:diamond', 1, 8),
]
# Water seller of a sietch: water is dear, spice is what the Fremen take.
WATER_OFFERS = [
    (SPICE, 3, 'legendarysurvivaloverhaul:purified_water_bottle', 2, 32),
    (SPICE, 8, 'dune:literjon', 1, 8),
    (SOLARI, 7, 'legendarysurvivaloverhaul:purified_water_bottle', 2, 16),
    (SPICE, 4, 'dunemm:farmsand', 4, 16),
    ('minecraft:leather', 6, 'legendarysurvivaloverhaul:purified_water_bottle', 1, 16),
]
RESTOCK_MINUTES = 30


def trade(offers):
    """Click = trading screen, restocked every RESTOCK_MINUTES."""
    recipes = ','.join(
        f'{{buy:{{count:{n},id:"{a}"}},demand:0,maxUses:{uses},priceMultiplier:0.0f,rewardExp:0b,'
        f'sell:{{count:{m},id:"{b}"}},specialPrice:0,uses:0,xp:0}}' for a, n, b, m, uses in offers)
    return (
        '  ActionData:{ActionEventSet:{ON_INTERACTION:[{Type:"OPEN_TRADING_SCREEN"}]},ActionPermissionLevel:0},\n'
        f'  Offers:{{Inventory:{{}},Recipes:{{Recipes:[{recipes}]}}}},\n'
        f'  TradingData:{{TradingDataSet:{{LastReset:0L,MaxUses:64,ResetsEveryMin:{RESTOCK_MINUTES},RewardedXP:0,Type:"ADVANCED"}}}},\n')


EXTRA = {'choam_factor': trade(CHOAM_OFFERS), 'water_seller': trade(WATER_OFFERS)}


def preset(name, label, category):
    q = json.dumps
    custom = json.dumps({'translate': 'entity.dune.npc_' + name}, separators=(',', ':'))
    return (
        f'{{PresetMetadata:{{access:"INTERNAL",author:"Arrakis Colonies",category:{q(category)},created:1L,'
        f'description:{q(label)},entityTypeId:"easy_npc:humanoid",modified:1L,name:{q(label)},variantType:"STEVE",version:"1.0.0"}},\n'
        f' data:{{ArmorDropChances:[0f,0f,0f,0f],ArmorItems:[{{}},{{}},{{}},{{}}],CanPickUpLoot:0b,CustomName:\'{custom}\',CustomNameVisible:1b,\n'
        f'  EasyNPCVersion:3,HandDropChances:[0f,0f],HandItems:[{{}},{{}}],Invulnerable:1b,\n'
        f'  ObjectiveData:{{ObjectiveDataSet:[{{Type:"LOOK_AT_RESET"}},{{Type:"LOOK_AT_PLAYER"}},{{Type:"LOOK_AT_MOB"}}]}},PersistenceRequired:1b,\n'
        f'{EXTRA.get(name, "")}'
        f'  Tags:["dune_npc_{name}"],\n'
        f'  SkinData:{{Type:"RESOURCE_LOCATION",Texture:"dune:textures/entity/npc/{name}.png"}},VariantType:"STEVE",id:"easy_npc:humanoid"}}}}\n')


def flat(k, back):
    """Front (or back) view of the whole player model, 16x32, overlays included."""
    out = Image.new('RGBA', (16, 32))
    side = 'back' if back else 'front'
    places = dict(head=(4, 0), body=(4, 8), rarm=(0, 8), larm=(12, 8), rleg=(4, 20), lleg=(8, 20))
    for part, (x, y) in places.items():
        if back: x = 16 - x - PARTS[part][0]
        for over in (False, True):
            fx, fy, w, h = k.face(part, side, over)
            out.alpha_composite(k.im.crop((fx, fy, fx+w, fy+h)), (x, y))
    return out


def main():
    SKINS.mkdir(parents=True, exist_ok=True)
    PRESETS.mkdir(parents=True, exist_ok=True)
    made = {}
    for name, (paint, label, category) in PEOPLE.items():
        k = Skin(name)
        paint(k)
        k.im.save(SKINS / (name + '.png'))
        (PRESETS / (name + '.npc.snbt')).write_bytes(preset(name, label, category).encode())
        made[name] = k
    if '--preview' in sys.argv:
        S = 8
        sheet = Image.new('RGBA', (4 * 36 * S, -(-len(made) // 4) * 36 * S), (150, 160, 170, 255))
        d = ImageDraw.Draw(sheet)
        for i, (name, k) in enumerate(made.items()):
            x, y = (i % 4) * 36 * S, (i // 4) * 36 * S
            for n, back in enumerate((False, True)):
                sheet.alpha_composite(flat(k, back).resize((16 * S, 32 * S), Image.NEAREST), (x + n * 17 * S + S, y + 3 * S))
            d.text((x + S, y + S), name, fill=(0, 0, 0))
        sheet.save(sys.argv[sys.argv.index('--preview') + 1])
    print(len(made), 'skins')


if __name__ == '__main__':
    main()
