# -*- coding: utf-8 -*-
"""House style of the README pictures, the same as the in-game interface boards: basalt panels with
stepped corners and a double edge, a thin wide title face, the game's font for text.

A picture is drawn on a logical canvas and enlarged SCALE times with NEAREST, so frames and text stay
crisp. Screenshots are pasted at full resolution underneath or inside the frames.

The game's font is not redistributable: it is read from your own copy of the game. Set MINECRAFT_JAR
to the client jar of 1.21.1 (versions/1.21.1/1.21.1.jar in the game folder)."""
import glob, io, os, zipfile
from PIL import Image, ImageDraw, ImageEnhance
from lib import IMG

SCALE = 4
W = 420  # logical width of every picture: 1 logical pixel is about 2 pixels on the README page

BASALT = (24, 20, 20); SLAB = (38, 32, 31); SANDST = (201, 165, 107); BRONZE = (122, 88, 56)
BONE = (236, 224, 198); DIM = (176, 158, 132); NIGHT = (16, 12, 12)
ATREIDES = (92, 170, 128); HARKONNEN = (226, 66, 56); CORRINO = (226, 176, 64)
BENE_GESSERIT = (176, 156, 232); FREMEN = (92, 184, 236); SMUGGLERS = (222, 190, 130)

# Title face: thin, wide, A without bar, E in three strokes
G = {k: v.split('|') for k, v in {
    'A': "...#...|...#...|..#.#..|..#.#..|.#...#.|.#...#.|#.....#", 'B': "######.|#.....#|#.....#|######.|#.....#|#.....#|######.",
    'C': ".######|#......|#......|#......|#......|#......|.######", 'D': "#####..|#....#.|#.....#|#.....#|#.....#|#....#.|#####..",
    'E': "#######|.......|.......|#######|.......|.......|#######", 'F': "#######|#......|#......|######.|#......|#......|#......",
    'G': ".######|#......|#......|#...###|#.....#|#.....#|.######", 'H': "#.....#|#.....#|#.....#|#######|#.....#|#.....#|#.....#",
    'I': "#|#|#|#|#|#|#", 'J': "......#|......#|......#|......#|......#|#.....#|.#####.",
    'K': "#....#.|#...#..|#..#...|###....|#..#...|#...#..|#....#.", 'L': "#......|#......|#......|#......|#......|#......|#######",
    'M': "#.....#|##...##|#.#.#.#|#..#..#|#.....#|#.....#|#.....#", 'N': "#.....#|##....#|#.#...#|#..#..#|#...#.#|#....##|#.....#",
    'O': ".#####.|#.....#|#.....#|#.....#|#.....#|#.....#|.#####.", 'P': "######.|#.....#|#.....#|######.|#......|#......|#......",
    'Q': ".#####.|#.....#|#.....#|#.....#|#...#.#|#....#.|.####.#", 'R': "######.|#.....#|#.....#|######.|#...#..|#....#.|#.....#",
    'S': ".######|#......|#......|.#####.|......#|......#|######.", 'T': "#######|...#...|...#...|...#...|...#...|...#...|...#...",
    'U': "#.....#|#.....#|#.....#|#.....#|#.....#|#.....#|.#####.", 'V': "#.....#|.#...#.|.#...#.|..#.#..|..#.#..|...#...|...#...",
    'W': "#.....#|#.....#|#.....#|#..#..#|#.#.#.#|##...##|#.....#", 'X': "#.....#|.#...#.|..#.#..|...#...|..#.#..|.#...#.|#.....#",
    'Y': "#.....#|.#...#.|..#.#..|...#...|...#...|...#...|...#...", 'Z': "#######|.....#.|....#..|...#...|..#....|.#.....|#######",
    ' ': "...|...|...|...|...|...|...", '-': "....|....|....|####|....|....|....", ',': "..|..|..|..|.#|.#|#.", "'": "#|#|.|.|.|.|."}.items()}

_font = None
def _ascii():
    global _font
    if _font is None:
        jar = os.environ.get('MINECRAFT_JAR')
        if not jar or not os.path.isfile(jar):
            raise SystemExit('set MINECRAFT_JAR to the 1.21.1 client jar (the font is read from it)')
        with zipfile.ZipFile(jar) as z:
            _font = Image.open(io.BytesIO(z.read('assets/minecraft/textures/font/ascii.png'))).convert('RGBA')
    return _font

def _glyph(ch):
    o = ord(ch)
    g = _ascii().crop((o % 16 * 8, o // 16 * 8, o % 16 * 8 + 8, o // 16 * 8 + 8)).getchannel('A')
    if ch == ' ':
        return g, 4
    b = g.getbbox()
    return g, (b[2] + 1) if b else 4

def width(s):
    return sum(_glyph(c)[1] for c in s)

def wrap(s, w):
    out, line = [], ''
    for word in s.split():
        t = (line + ' ' + word).strip()
        if line and width(t) > w:
            out.append(line)
            t = word
        if width(t) > w:
            raise SystemExit('word too long: ' + word)
        line = t
    return out + [line]

def title_width(s, k=1, sp=3):
    return sum((len(G[c][0]) + sp) * k for c in s) - sp * k

def steps(x0, y0, x1, y1, n=3, k=3):
    """Outline with stepped corners, a ziggurat in negative."""
    def corner(cx, cy, dx, dy, forward):
        q = []
        for i in range(n):
            q += [(cx + dx * (n - i) * k, cy + dy * i * k), (cx + dx * (n - i) * k, cy + dy * (i + 1) * k)]
        q += [(cx, cy + dy * n * k)]
        return q if forward else q[::-1]
    return (corner(x1, y0, -1, 1, True) + corner(x1, y1, -1, -1, False)
            + corner(x0, y1, 1, -1, True) + corner(x0, y0, 1, 1, False))

class Canvas:
    def __init__(s, h, w=W):
        s.w, s.h = w, h
        s.layer = Image.new('RGBA', (w, h))
        s.d = ImageDraw.Draw(s.layer)
        s.under, s.over = [], []  # full resolution pictures: (image, logical x, logical y)

    def text(s, x, y, t, c=BONE, center=False, right=False):
        if center: x -= width(t) // 2
        if right: x -= width(t)
        for ch in t:
            m, w = _glyph(ch)
            s.layer.paste(tuple(v // 5 for v in c) + (255,), (x + 1, y + 1), m)
            s.layer.paste(c + (255,), (x, y), m)
            x += w

    def para(s, x, y, t, w, c=BONE, lh=11, center=False):
        for line in wrap(t, w):
            s.text(x + (w // 2 if center else 0), y, line, c, center)
            y += lh
        return y

    def title(s, x, y, t, c=BONE, k=1, center=False, sp=3):
        if center: x -= title_width(t, k, sp) // 2
        for dy, col in ((max(1, k - 1), tuple(v // 5 for v in c)), (0, c)):
            X = x
            for ch in t:
                for j, row in enumerate(G[ch]):
                    for i, p in enumerate(row):
                        if p == '#':
                            s.d.rectangle((X + i * k, y + j * k + dy, X + i * k + k - 1, y + j * k + k - 1 + dy), fill=col + (255,))
                X += (len(G[ch][0]) + sp) * k

    def panel(s, x0, y0, x1, y1, edge=SANDST, alpha=238, n=3, k=2, fill=BASALT, inner=True):
        p = steps(x0, y0, x1, y1, n, k)
        s.d.polygon(p, fill=fill + (alpha,))
        s.d.line(p + [p[0]], fill=edge + (255,))
        if inner:
            q = steps(x0 + 3, y0 + 3, x1 - 3, y1 - 3, n, k)
            s.d.line(q + [q[0]], fill=tuple((a + b * 2) // 3 for a, b in zip(edge, fill)) + (255,))

    def relief(s, x0, x1, y, c=SANDST):
        """The stepped band under a heading."""
        s.d.line((x0, y, x1, y), fill=c + (255,))
        m = (x0 + x1) // 2
        for i, w in enumerate((21, 14, 7)):
            s.d.rectangle((m - w, y + 1 + i * 2, m + w, y + 2 + i * 2), fill=c + (255,))

    def heading(s, t, sub=None, sub_colour=BONE):
        """Title, band and subtitle on the background. Returns the y below."""
        tw = title_width(t, 2)
        if tw > s.w - 16:
            raise SystemExit('title too long: ' + t)
        s.title(s.w // 2, 9, t, BONE, 2, True)
        half = max(tw // 2 + 14, 90)
        s.relief(s.w // 2 - half, s.w // 2 + half, 27)
        y = 37
        if sub:
            y = s.para(12, y, sub, s.w - 24, sub_colour, center=True)
        return y + 3

    def render(s, background):
        S = SCALE
        out = background.copy() if background else Image.new('RGB', (s.w * S, s.h * S), NIGHT)
        for im, x, y in s.under:
            out.paste(im, (x * S, y * S), im if im.mode == 'RGBA' else None)
        big = s.layer.resize((s.w * S, s.h * S), Image.NEAREST)
        out.paste(big, (0, 0), big)
        for im, x, y in s.over:
            out.paste(im, (x * S, y * S), im if im.mode == 'RGBA' else None)
        return out

def shot(folder, key):
    hits = sorted(f for f in glob.glob(os.path.join(folder, '*')) if key in os.path.basename(f))
    if len(hits) != 1:
        raise SystemExit('%s: %d files match' % (key, len(hits)))
    return Image.open(hits[0]).convert('RGB')

def cover(im, w, h):
    r = max(w / im.width, h / im.height)
    im = im.resize((max(w, round(im.width * r)), max(h, round(im.height * r))), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((x, y, x + w, y + h))

def backdrop(folder, key, h, dim=0.3, w=W):
    """A screenshot, darkened, in pixels of half the interface's size (keeps the file small)."""
    im = cover(shot(folder, key), w * 2, h * 2)
    im = ImageEnhance.Brightness(im).enhance(dim)
    return im.resize((w * SCALE, h * SCALE), Image.NEAREST)

def save_png(im, name):
    im.quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(IMG + name, optimize=True)
    print(name, im.size, os.path.getsize(IMG + name) // 1024, 'KB')

def save_jpg(im, name, limit=900_000):
    for q in range(90, 50, -3):
        b = io.BytesIO()
        im.save(b, 'JPEG', quality=q, optimize=True, subsampling=0)
        if b.tell() < limit:
            break
    with open(IMG + name, 'wb') as f:
        f.write(b.getvalue())
    print(name, im.size, q, b.tell() // 1024, 'KB')

_DRAPEAUX = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'mods-src', 'dune-pillards',
                         'src', 'main', 'resources', 'assets', 'dune_pillards', 'textures', 'drapeau')

def flag(name):
    """A House flag as the game draws it: the cloth and the emblem over it, at texture size."""
    a, b = (Image.open(os.path.join(_DRAPEAUX, name + e + '.png')).convert('RGBA') for e in ('', '_embleme'))
    return Image.alpha_composite(a, b)
