"""Named NPCs of the modpack: 64x64 player-format skins and their Easy NPC presets. Original designs.

usage: python tools/pnj_skins_dune.py [--preview out.png]
"""
import json, math, sys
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


def rgb(h): return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))


def ramp(h):
    """Five tones around a colour: shadows go cooler, lights go warmer."""
    c, out = rgb(h), []
    for k, warm in ((.52, -6), (.8, -3), (1, 0), (1.13, 3), (1.3, 5)):
        r, g, b = (v * k for v in c)
        out.append(tuple(max(0, min(255, int(v))) for v in (r + warm, g, b - warm)))
    return out


RAMPS = {}
PLEAT = (1, 0, -1, 0)
OPP = dict(right='left', left='right')


class Skin:
    """Cells of (colour, tone) on the faces of the player model. Every tone is placed on purpose: no noise."""

    def __init__(self):
        self.g = {}

    @staticmethod
    def face(part, side, over=False):
        """(x, y, w, h) of one face in the sheet."""
        w, h, d, base, top = PARTS[part]
        u, v = top if over else base
        return {'top': (u+d, v, w, d), 'bottom': (u+d+w, v, w, d), 'right': (u, v+d, d, h),
                'front': (u+d, v+d, w, h), 'left': (u+d+w, v+d, d, h), 'back': (u+2*d+w, v+d, w, h)}[side]

    def r(self, part, side, x, y, w, h, c, t=2, over=False, bevel=False):
        """Rectangle on one face or several. bevel: light top edge, dark bottom edge."""
        for s in (side,) if isinstance(side, str) else side:
            _, _, fw, fh = self.face(part, s)
            for j in range(max(0, y), min(y + h, fh)):
                for i in range(max(0, x), min(x + w, fw)):
                    k = ((j == y) - (j == y + h - 1)) if bevel and h > 1 else 0
                    self.g[part, s, over, i, j] = (c, t + k)

    def px(self, part, side, pts, c, t=2, over=False):
        for x, y in pts: self.r(part, side, x, y, 1, 1, c, t, over)

    def tint(self, part, side, x, y, w, h, k, over=False):
        for j in range(y, y + h):
            for i in range(x, x + w):
                v = self.g.get((part, side, over, i, j))
                if v: self.g[part, side, over, i, j] = (v[0], v[1] + k)

    def cut(self, part, side, x, y, w, h):
        for j in range(y, y + h):
            for i in range(x, x + w): self.g.pop((part, side, True, i, j), None)

    def wrap(self, part, c, y=0, h=12, t=2, over=False, bevel=False, caps=True):
        """Band around the four sides, with the top and bottom faces when it reaches them."""
        self.r(part, SIDES, 0, y, 8, h, c, t, over, bevel)
        _, fh, _ = PARTS[part][:3]
        if caps and y <= 0: self.r(part, 'top', 0, 0, 8, 8, c, t + 1, over)
        if caps and y + h >= fh: self.r(part, 'bottom', 0, 0, 8, 8, c, t - 1, over)

    def cloth(self, part, c, y=0, h=12, t=2, over=False, pleat=PLEAT, drift=12, shift=0, sides=SIDES):
        """Hanging cloth: pleats run around the box and lean slightly, light on top, dark at the hem."""
        fw, fh, d = PARTS[part][:3]
        at = dict(right=0, front=d, left=d + fw, back=2 * d + fw)
        for s in sides:
            for j in range(max(0, y), min(y + h, fh)):
                for i in range(self.face(part, s)[2]):
                    k = pleat[(at[s] + i + shift + j // drift) % len(pleat)]
                    k += (j == y) - (j >= fh - 1)
                    self.g[part, s, over, i, j] = (c, t + k)
        if y <= 0 and len(sides) == 4: self.r(part, 'top', 0, 0, 8, 8, c, t + 1, over)
        if y + h >= fh and len(sides) == 4: self.r(part, 'bottom', 0, 0, 8, 8, c, t - 2, over)

    def mirror(self):
        """Copy the right arm and leg to the left ones."""
        for a, b in (('rarm', 'larm'), ('rleg', 'lleg')):
            for key in [q for q in self.g if q[0] == b]: del self.g[key]
            for (p, s, o, x, y), v in list(self.g.items()):
                if p == a: self.g[b, OPP.get(s, s), o, self.face(a, s)[2] - 1 - x, y] = v

    # ---- heads

    def head(self, skin, hair=None, eyes='4a3424', blue=False, old=False, brow=None, lips=None, fringe=1):
        """Modelled face: forehead light, temples and jaw in shadow, sockets, nose ridge, mouth."""
        H = 'head'
        self.wrap(H, skin, 0, 8)
        f = 'front'
        self.r(H, f, 1, 1, 6, 2, skin, 3)
        self.r(H, f, 0, 0, 1, 8, skin, 1); self.r(H, f, 7, 0, 1, 8, skin, 1)
        self.r(H, f, 1, 7, 6, 1, skin, 1); self.r(H, f, 3, 7, 2, 1, skin, 2)
        self.r(H, f, 1, 3, 2, 1, brow or hair or skin, 1); self.r(H, f, 5, 3, 2, 1, brow or hair or skin, 1)
        white, iris = ('27479a', '4f86e8') if blue else ('d8d4cc', eyes)
        self.px(H, f, ((1, 4), (6, 4)), white); self.px(H, f, ((2, 4), (5, 4)), iris)
        self.r(H, f, 3, 4, 2, 1, skin, 2); self.r(H, f, 3, 5, 2, 1, skin, 3)
        self.px(H, f, ((1, 5), (6, 5)), skin, 3)
        self.r(H, f, 3, 6, 2, 1, lips or skin, 1)
        if old:
            self.px(H, f, ((1, 5), (6, 5), (2, 6), (5, 6)), skin, 1)
            self.px(H, f, ((2, 2), (5, 2), (3, 1)), skin, 2)
        for s, front in (('right', 7), ('left', 0)):       # ear, jaw
            e = 4 if s == 'right' else 3
            self.r(H, s, e, 3, 1, 2, skin, 3); self.px(H, s, ((e, 5),), skin, 1)
            self.r(H, s, 0, 7, 8, 1, skin, 1)
        self.r(H, 'back', 0, 6, 8, 2, skin, 1)
        if hair:
            self.r(H, 'top', 0, 0, 8, 8, hair, 2)
            for x in (1, 4, 6): self.r(H, 'top', x, 1, 1, 6, hair, 3)
            self.r(H, f, 0, 0, 8, fringe, hair, 3)
            self.px(H, f, ((0, fringe), (7, fringe)), hair, 1)
            self.r(H, 'back', 0, 0, 8, 6, hair, 2)
            for x in (1, 4, 6): self.r(H, 'back', x, 0, 1, 5, hair, 3)
            self.r(H, 'back', 0, 5, 8, 1, hair, 1)
            for s, x in (('right', 0), ('left', 3)):
                self.r(H, s, x, 0, 5, 5, hair, 2); self.r(H, s, 0, 0, 8, 2, hair, 3)
                self.r(H, s, x, 4, 4, 1, hair, 1)
            self.px(H, 'right', ((6, 2),), hair, 1); self.px(H, 'left', ((1, 2),), hair, 1)

    def beard(self, c, full=True):
        H = 'head'
        self.r(H, 'front', 2, 6, 4, 1, c, 2); self.r(H, 'front', 3, 6, 2, 1, '7d4538', 1)
        self.r(H, 'front', 2, 5, 1, 1, c, 2); self.r(H, 'front', 5, 5, 1, 1, c, 2)
        self.r(H, 'front', 1, 7, 6, 1, c, 1); self.r(H, 'front', 3, 7, 2, 1, c, 2)
        if full:
            self.px(H, 'front', ((0, 6), (1, 6), (6, 6), (7, 6), (0, 7), (7, 7), (0, 5), (7, 5)), c, 1)
            self.r(H, 'right', 5, 5, 3, 3, c, 1); self.r(H, 'left', 0, 5, 3, 3, c, 1)

    def hood(self, c, edge=None, depth=1):
        """Hood on the head overlay: deep opening, hem in another colour, folds behind, shadow on the brow."""
        H = 'head'
        self.r(H, 'top', 0, 0, 8, 8, c, 3, True); self.r(H, 'top', 3, 0, 2, 8, c, 4, True)
        for s in ('right', 'left', 'back'):
            for i in range(8):
                for j in range(8):
                    self.g[H, s, True, i, j] = (c, 2 + PLEAT[i % 4] + (j == 0) - (j == 7))
        self.r(H, 'front', 0, 0, 8, depth, edge or c, 3, True)
        self.r(H, 'front', 0, depth, 1, 8 - depth, edge or c, 2, True)
        self.r(H, 'front', 7, depth, 1, 8 - depth, edge or c, 2, True)
        self.r(H, 'right', 7, 0, 1, 8, edge or c, 2, True); self.r(H, 'left', 0, 0, 1, 8, edge or c, 2, True)
        self.tint(H, 'front', 1, depth, 6, 1, -1); self.tint(H, 'front', 1, 2, 1, 6, -1); self.tint(H, 'front', 6, 2, 1, 6, -1)

    def nose_tube(self):
        """Stillsuit tube from the nostril to the collar."""
        self.px('head', 'front', ((3, 5),), '23211f', 1); self.px('head', 'front', ((2, 6), (2, 7)), '23211f', 2)

    # ---- bodies

    def hands(self, c, glove=False):
        self.r('rarm', SIDES, 0, 10, 4, 2, c, 2); self.r('rarm', SIDES, 0, 11, 4, 1, c, 1)
        self.r('rarm', 'bottom', 0, 0, 4, 4, c, 1)
        if glove: self.r('rarm', SIDES, 0, 9, 4, 1, c, 3)

    def boots(self, c, top=8, cuff=True):
        self.wrap('rleg', c, top, 12 - top, 2)
        if cuff: self.r('rleg', SIDES, 0, top, 4, 1, c, 3)
        self.r('rleg', SIDES, 0, 11, 4, 1, c, 0)
        self.r('rleg', 'front', 1, top + 1, 2, 2, c, 3)

    def belt(self, c, buckle, y=9, over=True):
        self.r('body', SIDES, 0, y, 8, 1, c, 2, over)
        self.r('body', SIDES, 0, y + 1, 8, 1, c, 1, over)
        self.r('body', 'front', 3, y, 2, 2, buckle, 3, over); self.r('body', 'front', 3, y + 1, 2, 1, buckle, 1, over)

    def suit(self, c, seam='6d6457'):
        """Fremen stillsuit: ribbed panels, tubes across the chest, padded knees."""
        self.wrap('body', c); self.wrap('rarm', c); self.wrap('rleg', c)
        for y in range(1, 12, 2): self.r('body', SIDES, 0, y, 8, 1, c, 1)
        self.r('body', 'front', 0, 0, 1, 12, c, 1); self.r('body', 'front', 7, 0, 1, 12, c, 1)
        self.r('body', 'front', 3, 0, 2, 12, c, 3)
        for y in (2, 5, 8): self.r('body', 'front', 1, y, 6, 1, seam, 2); self.r('body', 'front', 1, y + 1, 6, 1, c, 0)
        for y in (3, 6, 8): self.r('rarm', SIDES, 0, y, 4, 1, c, 1); self.r('rarm', SIDES, 0, y - 1, 4, 1, c, 3)
        for y in (1, 3, 7): self.r('rleg', SIDES, 0, y, 4, 1, c, 1)
        self.r('rleg', 'front', 1, 4, 2, 2, seam, 2); self.r('rleg', 'front', 1, 6, 2, 1, c, 0)

    def robe(self, c, under=None):
        """Robe to the ground: pleats go on from the body to the hem, on both layers of the legs."""
        for p in ('body', 'rarm', 'rleg'): self.cloth(p, c)
        self.cloth('rleg', c, 0, 12, over=True)
        for s in ('front', 'back'): self.r('rleg', s, 3 if s == 'front' else 0, 0, 1, 12, c, 1, True)
        if under: self.r('rleg', SIDES, 0, 11, 4, 1, under, 1, True); self.r('rleg', SIDES, 0, 10, 4, 2, under, 1)

    def sheet(self):
        im = Image.new('RGBA', (64, 64))
        for (p, s, o, x, y), (c, t) in self.g.items():
            fx, fy, w, h = self.face(p, s, o)
            if x < w and y < h:
                im.putpixel((fx + x, fy + y), RAMPS.setdefault(c, ramp(c))[max(0, min(4, t))] + (255,))
        return im


# ------------------------------------------------------------------ people

IRON, GOLD = '8f9190', 'c79a45'


def sister(k, robe, under, skin, old=False, blue=False):
    """Pleated black gown, olive mantle over the shoulders and arms, metal collar."""
    k.head(skin, None, '4a3a2a', blue, old, brow='8d7a6c' if old else '4a3a30', lips='9c5f58')
    k.robe(robe)
    k.cloth('body', under, pleat=(0, -1), drift=99, sides=('front',))
    k.r('body', 'front', 3, 1, 2, 11, under, 2)
    for y in (4, 7, 10): k.r('body', 'front', 2, y, 4, 1, under, 3)
    for y, w in enumerate((1, 2, 2, 3, 3, 2, 2, 2, 1, 1, 1, 1)):          # mantle open on the gown
        k.r('body', 'front', 0, y, w, 1, robe, 2, True); k.r('body', 'front', 8 - w, y, w, 1, robe, 2, True)
        k.px('body', 'front', ((w - 1, y), (8 - w, y)), robe, 4 if y < 6 else 3, True)
        k.px('body', 'front', ((w, y), (7 - w, y)), under, 0)
    k.cloth('body', robe, over=True, sides=('right', 'left', 'back'))
    k.r('body', 'front', 2, 0, 4, 1, IRON, 3); k.r('body', 'front', 3, 1, 2, 1, IRON, 1)
    k.cloth('rarm', robe, 0, 10, over=True)
    k.r('rarm', SIDES, 0, 9, 4, 1, robe, 0, True)
    k.hands(skin)
    k.r('rleg', 'front', 2, 0, 2, 12, under, 1, True)
    for y in range(12): k.px('rleg', 'front', ((1 + (y > 6), y),), robe, 3, True)
    for x in (3,): k.r('rleg', 'front', x, 0, 1, 12, under, 2, True)


def crown(k, metal, tabs=((0, 2), (3, 2), (6, 2))):
    """Bene Gesserit headdress: a metal band with square tabs standing on it."""
    for s in ('front', 'back', 'right', 'left'):
        k.r('head', s, 0, 0, 8, 1, '33353a', 1, True)
        for x, w in tabs: k.r('head', s, x, 0, w, 1, metal, 4, True)
        k.r('head', s, 0, 1, 8, 1, metal, 2, True)
        k.px('head', s, ((1, 1), (6, 1)), metal, 3, True)
    for i in (0, 3, 4, 7):
        k.r('head', 'top', i, 0, 1, 8, metal, 3, True)
        k.r('head', 'top', 0, i, 8, 1, metal, 2, True)


def reverend_mother(k):
    sister(k, '55523f', '2a2b2f', 'd3b5a0', old=True, blue=True)
    k.hood('55523f', '7a765c'); crown(k, 'a39c84')
    k.r('body', 'front', 3, 2, 2, 2, GOLD, 3); k.px('body', 'front', ((4, 3),), GOLD, 1)
    k.mirror()


def sister_a(k):
    sister(k, '3d3f45', '222327', 'd3b5a0')
    k.hood('3d3f45', '54575e'); crown(k, '7f858b')
    for x in range(1, 7):                                  # woven veil, the eyes just show
        for y in range(2, 8): k.px('head', 'front', ((x, y),), '35363c', 1 + (x + y) % 2, True)
    k.px('head', 'front', ((2, 4), (5, 4)), '8d857c', 2, True)
    k.r('head', 'front', 1, 7, 6, 1, '7f858b', 1, True)
    k.mirror()


def sister_b(k):
    sister(k, '605f55', '303236', '9c6a4c')
    k.hood('605f55', '8d9196'); crown(k, '8d9196', ((1, 2), (5, 2)))
    k.r('head', 'front', 1, 7, 6, 1, '8d9196', 1, True)    # ring closed under the chin
    k.mirror()


def guild_agent(k):
    robe, under, seal, skin = 'a9a391', '67615f', '9a7f54', 'd9cfc6'
    k.head(skin, None, blue=True, old=True, brow='a79c92')
    k.robe(robe, under)
    for p, s, w, h in (('body', 'front', 8, 12), ('body', 'back', 8, 12), ('rarm', 'front', 4, 9), ('rarm', 'right', 4, 9),
                       ('rleg', 'front', 4, 10), ('rleg', 'back', 4, 10), ('rleg', 'right', 4, 10)):
        for y in range(2, h, 4):                           # woven lozenges
            for x in range(y // 4 % 2 * 2, w, 4): k.tint(p, s, x, y, 1, 1, 1, p == 'rleg')
    for y in range(12):                                    # mantle wrapped over one shoulder
        w = 7 - y * 2 // 3
        k.r('body', 'front', 0, y, w, 1, robe, 2 + PLEAT[(y + 1) % 4], True)
        k.px('body', 'front', ((w - 1, y),), robe, 4, True); k.px('body', 'front', ((w, y),), robe, 0)
    k.r('body', SIDES, 0, 0, 8, 1, robe, 3, True); k.r('body', SIDES, 0, 1, 8, 1, under, 2, True)
    k.cloth('rarm', robe, 0, 10, over=True); k.r('rarm', SIDES, 0, 9, 4, 1, under, 2, True)
    k.hands(skin)
    for x in (1, 5):                                       # round seals and their chain
        k.r('body', 'front', x, 3, 2, 2, seal, 3, True); k.px('body', 'front', ((x + 1, 4),), seal, 1, True)
        k.px('body', 'front', ((x, 3),), seal, 4, True)
    k.r('body', 'front', 3, 4, 2, 1, seal, 1, True)
    k.r('body', 'back', 2, 3, 4, 4, seal, 2, True)
    k.r('body', 'back', 3, 4, 2, 2, seal, 4, True); k.px('body', 'back', ((2, 3), (5, 3), (2, 6), (5, 6)), robe, 1, True)
    k.hood(robe, 'c4bfb0')
    k.r('head', ('right', 'left', 'back'), 0, 6, 8, 2, robe, 3, True, True)        # heavy rolled collar
    k.r('head', 'front', 1, 7, 6, 1, 'c4bfb0', 2, True)
    k.mirror()


def choam_factor(k):
    coat, ivory, teal, skin, hair = '6e2433', 'ddd2b8', '1f6a6c', 'c68d68', '3a271c'
    k.head(skin, hair, '3b2a1a'); k.beard(hair, False)
    k.wrap('body', ivory); k.cloth('rarm', coat); k.wrap('rleg', '2c2630'); k.boots('241914')
    for y in range(1, 9, 2): k.r('body', 'front', 2, y, 4, 1, ivory, 1)
    k.r('body', 'front', 2, 0, 4, 1, ivory, 4)
    k.cloth('body', coat, over=True, sides=('right', 'left', 'back'))
    for x in (0, 6): k.r('body', 'front', x, 0, 2, 12, coat, 2, True)
    k.r('body', 'front', 1, 0, 1, 12, GOLD, 2, True); k.r('body', 'front', 6, 0, 1, 12, GOLD, 2, True)
    k.px('body', 'front', ((2, 1), (3, 2), (4, 2), (5, 1)), GOLD, 3)       # chain of office and its medal
    k.r('body', 'front', 3, 3, 2, 2, GOLD, 4); k.px('body', 'front', ((4, 4),), GOLD, 1)
    k.r('body', 'front', 2, 8, 4, 2, teal, 2, False, True)                 # sash
    k.r('body', 'front', 3, 8, 2, 2, GOLD, 2, False, True)
    k.r('rarm', SIDES, 0, 0, 4, 3, coat, 3, True, True); k.r('rarm', 'top', 0, 0, 4, 4, coat, 3, True)
    k.r('rarm', SIDES, 0, 3, 4, 1, GOLD, 2, True)
    k.r('rarm', SIDES, 0, 8, 4, 2, GOLD, 2, True, True)
    k.hands(skin)
    k.cloth('rleg', coat, 0, 8, over=True); k.r('rleg', SIDES, 0, 8, 4, 1, GOLD, 1, True)
    k.cut('rleg', 'front', 2, 0, 2, 9); k.r('rleg', 'front', 1, 0, 1, 9, GOLD, 2, True)
    k.wrap('head', teal, 0, 2, 2, True); k.r('head', 'top', 0, 0, 8, 8, teal, 2, True)
    k.r('head', 'top', 2, 2, 4, 4, teal, 3, True); k.r('head', SIDES, 0, 1, 8, 1, GOLD, 2, True)
    k.r('head', 'front', 3, 0, 2, 2, GOLD, 4, True)
    k.mirror()


def coat_open(k, coat, length, x=2):
    """Long coat open in front: lapels in light, tails on the legs."""
    k.cloth('body', coat, over=True, sides=('right', 'left', 'back'))
    for a in (0, 8 - x): k.r('body', 'front', a, 0, x, 12, coat, 2, True)
    k.r('body', 'front', x - 1, 0, 1, 12, coat, 4, True); k.r('body', 'front', 8 - x, 0, 1, 12, coat, 4, True)
    k.r('body', 'front', x, 0, 1, 12, coat, 0); k.r('body', 'front', 7 - x, 0, 1, 12, coat, 0)
    k.cloth('rleg', coat, 0, length, over=True)
    k.r('rleg', SIDES, 0, length - 1, 4, 1, coat, 0, True)
    k.cut('rleg', 'front', 2, 0, 2, length); k.r('rleg', 'front', 1, 0, 1, length, coat, 3, True)


def smuggler_boss(k):
    coat, patch, shirt, leather, skin, hair = '8a7658', '5f6650', '3f3e3c', '55371f', 'b07c56', '453024'
    k.head(skin, hair, '5a7a4a', fringe=2); k.beard(hair)
    k.r('head', 'front', 0, 3, 3, 2, '17120f', 1, True); k.px('head', 'front', ((1, 3),), '17120f', 3, True)    # eye patch
    k.px('head', 'front', ((3, 2), (4, 1), (5, 0)), '17120f', 1, True)
    k.r('head', 'right', 0, 3, 8, 1, '17120f', 1, True)
    k.px('head', 'front', ((6, 3), (6, 5), (5, 6)), 'd89c86', 3)                   # scar
    k.wrap('body', shirt); k.cloth('rarm', coat); k.wrap('rleg', '4d4840'); k.boots('38251a', 7)
    for y in (2, 5): k.r('body', 'front', 2, y, 4, 1, shirt, 1)
    coat_open(k, coat, 9)
    for y in range(8):                                     # cartridge belt, strap behind
        k.r('body', 'front', y, y, 1, 2, leather, 2, True); k.px('body', 'front', ((y, y + 1),), leather, 1, True)
        k.r('body', 'back', 7 - y, y, 1, 2, leather, 2, True)
        if y % 2: k.px('body', 'front', ((y, y),), 'd0a84c', 3, True)
    k.belt(leather, IRON)
    k.r('rarm', SIDES, 0, 0, 4, 3, leather, 2, True, True); k.r('rarm', 'top', 0, 0, 4, 4, leather, 3, True)
    k.r('rarm', SIDES, 0, 7, 4, 2, leather, 2, True, True)
    k.hands(leather, True)
    k.mirror()
    k.r('body', 'back', 1, 8, 3, 3, patch, 2, True, True)
    k.r('larm', 'front', 1, 4, 2, 2, patch, 2, False, True); k.r('lleg', 'front', 0, 4, 2, 2, patch, 2, False, True)
    k.r('rleg', 'right', 0, 1, 4, 5, leather, 2, True, True); k.r('rleg', 'right', 1, 0, 2, 2, IRON, 2, True)   # holster
    k.r('head', SIDES, 0, 6, 8, 2, '8a4030', 2, True, True); k.cut('head', 'front', 2, 6, 4, 1)                 # scarf
    k.px('head', 'front', ((3, 7), (5, 7)), '8a4030', 3, True)


def smuggler_contact(k):
    cloak, vest, shirt, leather, skin, hair = '45514f', '6b4a2c', 'a39a84', '3a271b', 'c69370', '32261f'
    k.head(skin, hair, '4a3a2a'); k.beard(hair)
    k.wrap('body', vest); k.cloth('rarm', shirt); k.wrap('rleg', '4d4438'); k.boots('2a1b13', 7)
    k.r('body', 'front', 3, 0, 2, 9, shirt, 3)
    for y in (2, 4, 6): k.px('body', 'front', ((2, y),), GOLD, 3); k.r('body', 'front', 3, y + 1, 2, 1, shirt, 1)
    coat_open(k, cloak, 10)
    k.belt(leather, IRON)
    k.r('body', 'front', 5, 9, 2, 3, leather, 3, True, True)               # purse
    k.cloth('rarm', cloak, 0, 6, over=True); k.r('rarm', SIDES, 0, 5, 4, 1, cloak, 0, True)
    k.r('rarm', SIDES, 0, 7, 4, 2, leather, 2, False, True)
    k.hands(skin)
    k.hood(cloak, '5d6b68')
    k.r('body', 'front', 1, 0, 6, 1, cloak, 3, True); k.px('body', 'front', ((3, 0), (4, 0)), GOLD, 3, True)    # clasp
    k.mirror()
    k.r('larm', SIDES, 0, 8, 4, 1, GOLD, 2)


def fremen_cloak(k, c, edge, length=11):
    coat_open(k, c, length)
    k.r('body', 'front', 1, 0, 1, 12, edge, 2, True); k.r('body', 'front', 6, 0, 1, 12, edge, 2, True)
    k.r('rleg', 'front', 1, 0, 1, length, edge, 2, True); k.r('rleg', SIDES, 0, length - 1, 2, 1, edge, 1, True)
    k.r('rleg', ('right', 'back'), 0, length - 1, 4, 1, edge, 1, True)
    k.cloth('rarm', c, 0, 7, over=True); k.r('rarm', SIDES, 0, 6, 4, 1, edge, 2, True)


def fremen_naib(k):
    sand, red, suit, skin, hair = 'b59a6a', '8c3524', '4b453e', 'a9744f', 'a7a29a'
    k.head(skin, hair, blue=True, old=True); k.beard(hair); k.nose_tube()
    k.suit(suit); k.boots('6a4f34', 8); k.hands(skin)
    fremen_cloak(k, sand, red)
    k.belt('5a3d26', IRON)
    k.r('body', 'front', 5, 7, 1, 4, 'd9d2bd', 3, True); k.px('body', 'front', ((5, 7),), '5a3d26', 1, True)    # krys at the belt
    k.hood(sand, red)
    k.mirror()


def worm_master(k):
    rust, suit, strap, steel, skin, hair = '8f5d3b', '47423c', '3a2a1f', 'b4babd', '8f5f42', '352a22'
    k.head(skin, hair, blue=True, old=True); k.beard(hair); k.nose_tube()
    k.r('head', 'front', 6, 2, 1, 1, 'c08a70', 3); k.r('head', 'front', 6, 5, 1, 2, 'c08a70', 3)
    k.suit(suit); k.boots('5c3a25', 7); k.hands(strap, True)
    for y in range(9):                                     # crossed harness
        k.px('body', 'front', ((min(7, y), y), (max(0, 7 - y), y)), strap, 2, True)
    k.r('body', 'front', 3, 3, 2, 2, steel, 3, True); k.px('body', 'front', ((4, 4),), steel, 1, True)
    k.belt(strap, steel)
    k.cloth('body', rust, over=True, sides=('back',))
    for i in range(8):                                     # two maker hooks crossed on the back
        k.px('body', 'back', ((i, 3 + i), (7 - i, 3 + i)), steel, 3, True)
        k.px('body', 'back', ((i, 4 + i), (7 - i, 4 + i)), rust, 0, True)
    k.px('body', 'back', ((0, 2), (1, 1), (2, 1), (7, 2), (6, 1), (5, 1)), steel, 4, True)
    k.cloth('rarm', rust, 0, 5, over=True); k.r('rarm', SIDES, 0, 4, 4, 1, rust, 0, True)
    k.r('rarm', SIDES, 0, 7, 4, 2, strap, 2, True, True)
    k.r('rleg', SIDES, 0, 0, 4, 4, rust, 2, True, True); k.cut('rleg', 'front', 2, 0, 2, 4)
    k.r('rleg', SIDES, 0, 8, 4, 1, strap, 3, True)
    k.hood(rust, '6b4329')
    k.mirror()


def water_seller(k):
    cloth, blue, skin, hide, water = 'cbb78f', '2f6f8f', 'a9744f', '7a5637', '9fd6e8'
    k.head(skin, '2b1d14', blue=True)
    k.robe(cloth, hide)
    k.r('rarm', SIDES, 0, 8, 4, 2, blue, 2, True, True); k.hands(skin)
    k.r('body', 'front', 2, 0, 4, 1, blue, 3); k.r('body', 'front', 3, 1, 2, 1, blue, 1)
    for y in range(8): k.px('body', 'front', ((7 - y, 1 + y),), hide, 2, True); k.px('body', 'front', ((7 - y, 2 + y),), cloth, 0)
    k.r('body', SIDES, 0, 7, 8, 2, blue, 2, True, True)
    for x in (0, 5):                                       # full skins at the belt
        k.r('body', 'front', x, 8, 3, 4, hide, 2, True, True); k.r('body', 'front', x + 1, 8, 1, 1, water, 3, True)
        k.px('body', 'front', ((x, 9),), hide, 4, True)
    k.r('body', 'back', 1, 1, 6, 9, hide, 2, True, True)   # literjon on the back
    k.r('body', 'back', 2, 2, 4, 6, blue, 2, True, True); k.r('body', 'back', 2, 3, 1, 4, water, 3, True)
    k.r('body', 'back', 1, 5, 6, 1, hide, 1, True)
    k.r('rleg', SIDES, 0, 10, 4, 1, blue, 2, True)
    k.hood(cloth, blue)
    k.r('head', 'front', 1, 6, 6, 2, cloth, 2, True, True) # face cloth
    k.mirror()


def planetologist(k):
    robe, suit, sash, leather, skin, hair = 'b9a67e', '596657', '3f6b4c', '5a4029', 'b98560', '7a7064'
    k.head(skin, hair, blue=True); k.beard(hair)
    k.suit(suit, '7f8a72'); k.boots('4a3524', 8); k.hands(skin)
    k.cloth('rarm', robe, 0, 9)
    coat_open(k, robe, 10)
    k.r('body', SIDES, 0, 8, 8, 2, sash, 2, True, True)
    k.r('body', 'front', 5, 9, 3, 3, leather, 3, True, True); k.px('body', 'front', ((6, 10),), GOLD, 3, True)  # sample case
    for x in (2, 3): k.r('body', 'front', x, 9, 1, 2, '9fd6e8', 2 + x % 2, True)                                # vials
    k.r('body', 'front', 0, 2, 2, 2, GOLD, 3, True); k.px('body', 'front', ((1, 3),), GOLD, 1, True)            # imperial seal
    k.r('rarm', SIDES, 0, 7, 4, 2, leather, 2, True, True)
    k.hood(robe, sash)
    k.mirror()


def harkonnen_officer(k):
    shell, orange, copper, skin = '303034', 'b9622f', 'c98a4e', 'cdc6bf'
    k.head(skin, None, '3a4348', old=True, brow='a8a09a')
    for p in ('body', 'rarm', 'rleg'): k.wrap(p, shell, t=1)
    for y in range(1, 12, 3):
        k.r('body', SIDES, 0, y, 8, 1, shell, 3); k.r('body', SIDES, 0, y + 1, 8, 1, shell, 2); k.r('body', SIDES, 0, y + 2, 8, 1, shell, 0)
    k.r('body', 'front', 0, 0, 8, 1, shell, 3, True); k.r('body', 'front', 1, 1, 6, 2, copper, 2, True, True)   # yoke
    k.r('body', 'front', 2, 3, 4, 1, copper, 1, True); k.r('body', 'front', 3, 1, 2, 2, shell, 0, True)
    k.r('body', 'front', 2, 6, 4, 3, copper, 2, True, True); k.px('body', 'front', ((3, 7), (4, 7)), shell, 0, True)
    k.r('body', 'back', 1, 1, 6, 5, orange, 2, True, True); k.r('body', 'back', 3, 1, 2, 6, shell, 1, True)
    k.r('body', 'back', 1, 8, 2, 2, orange, 2, True, True); k.r('body', 'back', 5, 8, 2, 2, orange, 2, True, True)
    k.r('body', SIDES, 0, 10, 8, 2, shell, 1, True, True); k.r('body', 'front', 3, 10, 2, 2, IRON, 2, True, True)
    k.wrap('rarm', orange, 0, 4, 2, True, True); k.r('rarm', SIDES, 0, 3, 4, 1, shell, 0, True)
    k.r('rarm', SIDES, 0, 1, 4, 1, orange, 1, True)
    k.r('rarm', SIDES, 0, 6, 4, 3, orange, 2, True, True); k.r('rarm', 'left', 0, 6, 4, 3, shell, 2, True, True)
    k.hands('1c1c1f', True)
    k.r('rleg', SIDES, 0, 0, 4, 3, shell, 3, True, True)
    k.r('rleg', 'front', 0, 4, 4, 3, orange, 2, True, True); k.r('rleg', 'right', 2, 4, 2, 3, orange, 1, True, True)
    k.r('rleg', 'front', 1, 8, 2, 3, shell, 3, True, True)
    k.boots('1c1c1f', 8)
    k.r('head', ('right', 'left', 'back'), 0, 6, 8, 2, shell, 2, True, True)       # stiff collar
    k.r('head', 'front', 0, 6, 1, 2, shell, 3, True); k.r('head', 'front', 7, 6, 1, 2, shell, 3, True)
    k.r('head', 'top', 3, 1, 2, 6, skin, 3)
    k.mirror()


def atreides_officer(k):
    plate, under, green, skin, hair = '7a7977', '45433f', '4f9455', 'cc9a78', '33231a'
    k.head(skin, hair, '4b5a40', fringe=2); k.beard(hair, False)
    for p in ('body', 'rarm', 'rleg'): k.wrap(p, under)
    for y in range(1, 12, 2):
        k.r('body', SIDES, 0, y, 8, 1, under, 1); k.r('rarm', SIDES, 0, y, 4, 1, under, 1); k.r('rleg', SIDES, 0, y, 4, 1, under, 1)
    for x in (0, 4): k.r('body', 'front', x, 1, 4, 4, plate, 2, True, True)        # breastplates
    k.r('body', 'front', 3, 1, 1, 4, plate, 1, True); k.r('body', 'front', 1, 1, 2, 1, plate, 4, True)
    k.r('body', 'front', 1, 5, 6, 2, plate, 1, True, True); k.r('body', 'front', 2, 7, 4, 2, plate, 1, True, True)
    k.r('body', 'front', 5, 2, 2, 1, green, 3, True)
    k.r('body', ('right', 'left'), 0, 2, 4, 3, plate, 1, True, True)
    k.r('body', 'back', 0, 1, 8, 5, plate, 2, True, True); k.r('body', 'back', 1, 6, 6, 3, plate, 1, True, True)
    k.r('body', 'back', 3, 0, 2, 11, '1b1b1c', 1, True); k.r('body', 'back', 3, 0, 1, 11, '1b1b1c', 4, True)    # sheathed blade
    k.r('body', 'back', 3, 0, 2, 2, IRON, 3, True, True); k.px('body', 'back', ((2, 3), (5, 3)), green, 3, True)
    k.r('body', 'front', 2, 0, 4, 1, under, 3)
    k.belt('2a2826', IRON, 10)
    k.wrap('rarm', plate, 0, 4, 2, True, True); k.r('rarm', SIDES, 0, 2, 4, 1, plate, 1, True)
    k.r('rarm', SIDES, 0, 6, 4, 3, plate, 2, True, True)
    k.hands('2a2826', True)
    k.r('rleg', ('front', 'right'), 0, 0, 4, 3, plate, 2, True, True)
    k.r('rleg', 'front', 0, 4, 4, 2, plate, 3, True, True); k.r('rleg', 'front', 1, 7, 2, 4, plate, 2, True, True)
    k.boots('2f2c29', 8)
    k.mirror()
    k.r('rarm', 'right', 1, 1, 2, 2, green, 3, True, True); k.r('larm', 'left', 1, 1, 2, 2, green, 3, True, True)


def sardaukar_bashar(k):
    ivory, grey, dark, skin, hair = 'd2cdbf', '8b887f', '33343a', 'c79f82', '8d8a86'
    k.head(skin, hair, '5a6b7c', old=True)
    k.px('head', 'front', ((6, 5), (5, 6), (6, 3)), 'a3604c', 2)           # duelling scar
    for p in ('body', 'rarm', 'rleg'): k.wrap(p, dark)
    for y in range(1, 12, 2): k.r('rarm', SIDES, 0, y, 4, 1, dark, 1); k.r('rleg', SIDES, 0, y, 4, 1, dark, 1)
    for s in ('front', 'back'):                            # ridged breastplate
        k.r('body', s, 0, 1, 8, 5, ivory, 2, True, True); k.r('body', s, 3, 1, 2, 7, ivory, 4, True)
        k.r('body', s, 2, 2, 1, 5, grey, 2, True); k.r('body', s, 5, 2, 1, 5, grey, 2, True)
        k.r('body', s, 1, 6, 6, 2, ivory, 1, True, True)
    k.r('body', ('right', 'left'), 0, 2, 4, 5, ivory, 1, True, True)
    k.r('body', 'front', 6, 2, 1, 2, GOLD, 3, True); k.r('body', 'front', 0, 2, 2, 1, GOLD, 3, True)
    k.r('body', 'front', 2, 0, 4, 1, dark, 3, True)
    k.belt(dark, GOLD, 9)
    k.wrap('rarm', ivory, 0, 4, 2, True, True); k.r('rarm', SIDES, 0, 3, 4, 1, GOLD, 2, True); k.r('rarm', SIDES, 0, 1, 4, 1, ivory, 1, True)
    k.r('rarm', SIDES, 0, 6, 4, 3, ivory, 2, True, True)
    k.hands(dark, True)
    k.r('rleg', SIDES, 0, 0, 4, 4, ivory, 1, True, True); k.cut('rleg', 'front', 3, 0, 1, 4)   # tassets
    k.r('rleg', 'front', 0, 5, 4, 2, ivory, 2, True, True); k.r('rleg', 'front', 1, 7, 2, 4, ivory, 1, True, True)
    k.boots('232429', 8)
    k.wrap('head', dark, 0, 2, 2, True); k.r('head', SIDES, 0, 0, 8, 1, dark, 3, True); k.r('head', 'top', 1, 1, 6, 6, dark, 2, True)
    k.r('head', SIDES, 0, 1, 8, 1, GOLD, 2, True); k.r('head', 'front', 3, 0, 2, 2, GOLD, 4, True)
    k.r('head', 'front', 1, 2, 6, 1, '1b1b1f', 2, True)    # peak
    k.mirror()


def chz_luthier(k):
    tunic, apron, skin, hair = '2b3040', '8a5a32', 'bd8a68', '5a5149'
    k.head(skin, hair, '4a3a2a')
    k.wrap('body', tunic); k.cloth('rarm', tunic, 0, 6); k.hands(skin); k.wrap('rleg', '1d212c'); k.boots('5e3b20')
    k.r('body', 'front', 1, 3, 6, 9, apron, 2, True, True); k.r('body', 'front', 2, 7, 4, 2, '5e3b20', 2)
    for x in (1, 6): k.r('body', 'front', x, 0, 1, 3, '5e3b20', 2)
    k.r('head', 'top', 0, 0, 8, 8, '1d212c', 2, True); k.r('head', SIDES, 0, 0, 8, 1, '1d212c', 2, True)
    k.mirror()


def chz_envoy(k):
    robe, drape, pale, skin, hair = '6f7a62', '5f3f4e', 'c9bea4', 'b07a56', '2c2018'
    k.head(skin, hair, '2e241a')
    k.wrap('body', robe); k.cloth('rarm', robe, 0, 9); k.hands(skin); k.wrap('rleg', robe); k.boots('4a3a2a')
    for y in range(0, 9): k.r('body', 'front', max(0, 5 - y * 2 // 3), y, 3, 1, drape, 2, True)
    k.r('body', 'back', 3, 0, 4, 12, drape, 2, True)
    k.r('body', 'front', 2, 9, 4, 3, pale, 2, True, True)
    k.r('head', 'top', 0, 0, 8, 8, drape, 2, True); k.r('head', SIDES, 0, 0, 8, 1, drape, 3, True)
    k.mirror()


# name: (painter, label, category)
PEOPLE = dict(chz_luthier=(chz_luthier, 'Chusuk Luthier', 'neutral'), chz_envoy=(chz_envoy, 'Envoy of Ecaz', 'neutral'),
              reverend_mother=(reverend_mother, 'Bene Gesserit Reverend Mother', 'bene_gesserit'),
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
              planetologist=(planetologist, 'Imperial Planetologist', 'fremen'),
              # people of the last acts: drawn by tools/pnj_dune.py, the paint below is only the fallback of the bare model
              gurney=(smuggler_contact, 'Gurney Halleck', 'atreides'), jamis=(worm_master, 'Jamis', 'fremen'), farok=(water_seller, 'Farok', 'fremen'), sand_watcher=(worm_master, 'Fremen Sand Watcher', 'fremen'),
              rabban=(harkonnen_officer, 'Glossu Rabban', 'harkonnen'), baron=(harkonnen_officer, 'Baron Vladimir Harkonnen', 'harkonnen'),
              feyd=(harkonnen_officer, 'Feyd-Rautha Harkonnen', 'harkonnen'), fenring=(choam_factor, 'Count Hasimir Fenring', 'corrino'), mentat_master=(choam_factor, 'Mentat Master', 'neutral'),
              armsmaster=(atreides_officer, 'Armsmaster (Atreides)', 'atreides'), armsmaster_hk=(harkonnen_officer, 'Armsmaster (Harkonnen)', 'harkonnen'),
              # the Emperor's camp (dune_emperor.js): the reliefs are drawn by tools/pnj_dune.py, the guard wears the
              # relief of the Sardaukar camp guard
              shaddam=(choam_factor, 'Padishah Emperor Shaddam IV', 'corrino'), irulan=(sister_b, 'Princess Irulan', 'corrino'),
              sardaukar_guard=(sardaukar_bashar, 'Sardaukar Guard', 'corrino'))
INSERTION = {'sardaukar_guard': 'dune:corrino/guardsardaukar'}
HELD = {'sardaukar_guard': '{id:"dune:lame_sardaukar",count:1}'}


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
# Water seller of a sietch: water is dear. Nobody takes spice as payment (docs/SPICE_PAYMENTS.md).
WATER_OFFERS = [
    (SOLARI, 8, 'legendarysurvivaloverhaul:purified_water_bottle', 2, 32),
    (SOLARI, 20, 'dune:literjon', 1, 8),
    (SOLARI, 7, 'legendarysurvivaloverhaul:purified_water_bottle', 2, 16),
    (SOLARI, 10, 'dunemm:farmsand', 4, 16),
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
    # the insertion is the marker read by PnjRenderer (dune_pillards): it draws the relief made by tools/pnj_dune.py
    custom = json.dumps({'translate': 'entity.dune.npc_' + name, 'insertion': INSERTION.get(name, 'dune:pnj/' + name.replace('_', ''))}, separators=(',', ':'))
    return (
        f'{{PresetMetadata:{{access:"INTERNAL",author:"Arrakis Colonies",category:{q(category)},created:1L,'
        f'description:{q(label)},entityTypeId:"easy_npc:humanoid",modified:1L,name:{q(label)},variantType:"STEVE",version:"1.0.0"}},\n'
        f' data:{{ArmorDropChances:[0f,0f,0f,0f],ArmorItems:[{{}},{{}},{{}},{{}}],CanPickUpLoot:0b,CustomName:\'{custom}\',CustomNameVisible:1b,\n'
        f'  EasyNPCVersion:3,HandDropChances:[0f,0f],HandItems:[{HELD.get(name, "{}")},{{}}],Invulnerable:1b,\n'
        f'  ObjectiveData:{{ObjectiveDataSet:[{{Type:"LOOK_AT_RESET"}},{{Type:"LOOK_AT_PLAYER"}},{{Type:"LOOK_AT_MOB"}}]}},PersistenceRequired:1b,\n'
        f'{EXTRA.get(name, "")}'
        f'  Tags:["dune_npc_{name}"],\n'
        f'  SkinData:{{Type:"RESOURCE_LOCATION",Texture:"dune:textures/entity/npc/{name}.png"}},VariantType:"STEVE",id:"easy_npc:humanoid"}}}}\n')


def figure(im, yaw, S=8):
    """The skin on the player model, both layers, seen from slightly above."""
    size = (22 * S, 38 * S)
    out = Image.new('RGBA', size)
    d = ImageDraw.Draw(out)
    cy, sy, cp, sp = math.cos(yaw), math.sin(yaw), math.cos(.2), math.sin(.2)
    quads = []
    place = dict(head=(0, 24), body=(0, 12), rarm=(-6, 12), larm=(6, 12), rleg=(-2, 0), lleg=(2, 0))
    for part, (cx, y0) in place.items():
        w, h, dd = PARTS[part][:3]
        for over in (False, True):
            g = (.5 if part == 'head' else .28) if over else 0
            X, Y, Z = w / 2 + g, h + 2 * g, dd / 2 + g
            y1 = y0 + h + g
            for side, o, a, b, n in (
                    ('front', (-X, y1, Z), (2 * X, 0, 0), (0, -Y, 0), (0, 0, 1)),
                    ('back', (X, y1, -Z), (-2 * X, 0, 0), (0, -Y, 0), (0, 0, -1)),
                    ('right', (-X, y1, -Z), (0, 0, 2 * Z), (0, -Y, 0), (-1, 0, 0)),
                    ('left', (X, y1, Z), (0, 0, -2 * Z), (0, -Y, 0), (1, 0, 0)),
                    ('top', (-X, y1, -Z), (2 * X, 0, 0), (0, 0, 2 * Z), (0, 1, 0))):
                fx, fy, fw, fh = Skin.face(part, side, over)
                facing = (-n[0] * sy + n[2] * cy) * cp + n[1] * sp
                if facing <= 0 and not over: continue
                lum = 1 if n[1] else .9 if n[2] else .72
                if facing <= 0: lum *= .5
                for j in range(fh):
                    for i in range(fw):
                        c = im.getpixel((fx + i, fy + j))
                        if not c[3]: continue
                        pts, depth = [], 0
                        for s, t in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)):
                            x, y, z = (o[q] + a[q] * s / fw + b[q] * t / fh for q in range(3))
                            x += cx
                            x, z = x * cy + z * sy, -x * sy + z * cy
                            y -= 16
                            depth += y * sp + z * cp
                            pts.append((size[0] / 2 + x * S, size[1] / 2 - (y * cp - z * sp) * S))
                        quads.append((depth, pts, tuple(int(v * lum) for v in c[:3]) + (255,)))
    for _, pts, col in sorted(quads, key=lambda q: q[0]): d.polygon(pts, fill=col)
    return out


def main():
    SKINS.mkdir(parents=True, exist_ok=True)
    PRESETS.mkdir(parents=True, exist_ok=True)
    made = {}
    for name, (paint, label, category) in PEOPLE.items():
        k = Skin()
        paint(k)
        made[name] = k.sheet()
        made[name].save(SKINS / (name + '.png'))
        (PRESETS / (name + '.npc.snbt')).write_bytes(preset(name, label, category).encode())
    if '--preview' in sys.argv:
        W, H = 215, 330
        sheet = Image.new('RGBA', (7 * W, -(-len(made) // 7) * H), (150, 160, 170, 255))
        d = ImageDraw.Draw(sheet)
        for i, (name, im) in enumerate(made.items()):
            x, y = i % 7 * W, i // 7 * H
            for n, yaw in enumerate((-.5, math.pi - .5)):
                sheet.alpha_composite(figure(im, yaw), (x + n * 106 - 34 + 14, y + 20))
            d.text((x + 6, y + 4), name, fill=(0, 0, 0))
        sheet.save(sys.argv[sys.argv.index('--preview') + 1])
    print(len(made), 'skins')


if __name__ == '__main__':
    main()
