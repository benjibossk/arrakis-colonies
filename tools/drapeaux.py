"""Flags of the Houses and of the Spacing Guild: textures (cloth + raised emblem), banner patterns, sheet.
Usage : python -I -X utf8 drapeaux.py <dune_pillards assets> <kubejs client> <kubejs server> <sheet.png>"""
import sys, json, math, random
from pathlib import Path
from PIL import Image, ImageDraw

SS = 8
SEULES = sys.argv[5:]                                  # optional list of Houses to redraw


def voulue(n): return not SEULES or n in SEULES


def masque(w, h, dessin):
    """Drawing in texel coordinates, supersampled then thresholded: crisp pixel-art edges."""
    i = Image.new('L', (w * SS, h * SS), 0)
    d = ImageDraw.Draw(i)
    dessin(lambda pts, v=255: d.polygon([(x * SS, y * SS) for x, y in pts], fill=v),
           lambda x, y, r, v=255: d.ellipse([(x - r) * SS, (y - r) * SS, (x + r) * SS, (y + r) * SS], fill=v))
    return i.resize((w, h), Image.BOX).point(lambda v: 255 if v > 115 else 0)


def sym(p, cx, pts, v=255):
    p([(cx + x, y) for x, y in pts], v)
    p([(cx - x, y) for x, y in pts], v)


# ------------------------------------------------------------ emblems (cx, cy, e = scale)
def faucon_at(cx, cy, e):
    """Stylised falcon: raised wings in separate feather bands, head in profile, fanned tail."""
    def f(p, c):
        s = lambda pts, v=255: sym(p, cx, [(x * e, cy + y * e) for x, y in pts], v)
        q = lambda pts, v=255: p([(cx + x * e, cy + y * e) for x, y in pts], v)
        # four feathers per wing, from the highest to the lowest
        s([(3, -3), (9, -9), (20, -19), (23, -19), (21, -13), (10, -3), (4, 2)])
        s([(4, 3.2), (11, -2), (21.5, -11.5), (22, -8), (12, 2), (4, 7)])
        s([(4, 8.2), (12, 3.2), (21, -5.5), (20, -1), (12, 6.5), (4, 11)])
        s([(4, 12.2), (12, 7.7), (18.5, 2), (16, 7), (10, 11.5), (4, 14.5)])
        q([(-3, -4), (3, -4), (3, 13), (0, 17), (-3, 13)])          # body
        s([(0, 16.5), (3, 14.5), (8, 22), (4.5, 21), (3, 24), (0, 21)])  # tail
        q([(-3, -5), (-3, -10), (0, -13), (3.5, -12), (8, -8.5), (4, -8), (3, -5)])  # head
        q([(1, -10.8), (2.8, -10.2), (1, -9.4)], 0)                 # eye
    return f


def faucon_ds(cx, cy, e, quoi):
    """Desert army: V-shaped falcon, concentric circles behind the head."""
    def f(p, c):
        s = lambda pts, v=255: sym(p, cx, [(x * e, cy + y * e) for x, y in pts], v)
        q = lambda pts, v=255: p([(cx + x * e, cy + y * e) for x, y in pts], v)
        if quoi == 'cercles':
            for r, v in ((17, 255), (15, 0), (12.5, 255), (10.5, 0), (8, 255), (6, 0)):
                c(cx, cy - 7 * e, r * e, v)
            return
        s([(0, 6), (8, -4), (19, -19), (25, -21), (23, -13), (12, 3), (3, 14), (0, 17)])
        s([(4, 15), (13, 4.5), (22, -8), (20.5, -1), (12, 9), (5, 17)])
        q([(-2.5, 5), (-3, -6), (0, -11), (3, -6), (2.5, 5)])
        s([(0, 12), (3.5, 14), (6, 23), (2.5, 20.5), (0, 24)])
    return f


def lion(cx, cy, e):
    """Corrino: golden lion seen from the front, radiating mane, three-pointed crown."""
    def f(p, c):
        s = lambda pts, v=255: sym(p, cx, [(x * e, cy + y * e) for x, y in pts], v)
        q = lambda pts, v=255: p([(cx + x * e, cy + y * e) for x, y in pts], v)
        for k in range(16):
            a = math.pi * 2 * (k + .5) / 16
            if math.sin(a) < -.75: continue
            r, l = (19 if k % 2 else 16.5), .17
            q([(9 * math.cos(a - l * 1.6), 9 * math.sin(a - l * 1.6)), (r * math.cos(a), r * math.sin(a) + 1),
               (9 * math.cos(a + l * 1.6), 9 * math.sin(a + l * 1.6))])
        c(cx, cy, 10.6 * e)
        c(cx, cy, 9.4 * e, 0)
        q([(-7.5, -6), (7.5, -6), (7, 2), (4, 8), (0, 10), (-4, 8), (-7, 2)])
        s([(1.8, -2.4), (6, -3.6), (5.4, -1), (2.4, -.4)], 0)        # eyes
        s([(0, 3), (2.6, 3), (.8, 5), (.8, 6.4), (3.4, 7.2), (0, 7.4)], 0)  # muzzle
        q([(-9, -11), (-11, -20), (-5.5, -15), (0, -23), (5.5, -15), (11, -20), (9, -11)])  # crown
        q([(-8, -13.4), (8, -13.4), (8, -12.4), (-8, -12.4)], 0)
    return f


def lames(cx, cy, e):
    """Smugglers: two crossed krys under the crescent of the first moon."""
    def f(p, c):
        c(cx, cy - 13 * e, 6.2 * e)
        c(cx, cy - 16 * e, 5.4 * e, 0)
        for sg in (1, -1):
            r = lambda pts, v=255: p([(cx + sg * x * e, cy + y * e) for x, y in pts], v)
            r([(-13, 19), (-10.5, 21), (-5, 14.5), (-7.5, 12.5)])     # handle
            r([(-10, 10), (-8.5, 9), (-2, 15.5), (-3.5, 17)])         # guard
            r([(-7, 11.5), (-4, 14.3), (13, -2), (18, -12), (9.5, -5)])  # curved blade
    return f


# ------------------------------------------------------------ cloth
def voile(cx, cy, e):
    """Bene Gesserit: hooded veil, empty face, needle of the gom jabbar held upright."""
    def f(p, c):
        s = lambda pts, v=255: sym(p, cx, [(x * e, cy + y * e) for x, y in pts], v)
        s([(0, -25), (6, -21), (12, -13), (15, -3), (16, 8), (20, 20), (20, 24), (0, 24)])      # hood and shoulders
        s([(0, -17), (5, -12), (8.5, -4), (8.5, 5), (5, 13), (0, 17)], 0)                       # face, left empty
        s([(11, 6), (12.6, 7), (15, 24), (12.4, 24)], 0)                                        # folds
        s([(0, -11), (.9, -4), (1.5, 9), (1.5, 24), (0, 24)])                                   # needle
        s([(0, 2), (4.6, 4.2), (4.6, 5.6), (0, 7)])                                             # its guard
        s([(1.5, 18), (2.9, 18), (4.6, 24), (1.5, 24)], 0)
    return f


def mante(cx, cy, e):
    """Synoche of Enfeil: a mantis at prayer under a wide conical hat, over the swell (about 46 x 46 units)."""
    def f(p, c):
        s = lambda pts, v=255: sym(p, cx, [(x * e, cy + y * e) for x, y in pts], v)
        s([(0, -23), (2, -22), (23, -10), (22, -7.5), (0, -11)])                                 # hat
        s([(1.2, -19), (2.2, -18.4), (6.6, -11.4), (5.2, -11.6)], 0); s([(5, -17.4), (6.6, -16.5), (16, -10), (14, -10.2)], 0)   # its ribs
        s([(0, -9), (7.5, -8), (8, -4.8), (3, 1.2), (0, 3)])                                     # triangular head
        s([(3.2, -5.6), (6.4, -6.4), (6.2, -4.2), (4, -2.4)], 0)                                 # eyes
        s([(0, 4.6), (2, 3.6), (2.8, 7), (2, 17), (0, 19)])                                      # thorax
        s([(3.6, 14), (4.6, 11.4), (17, 3.4), (19.5, 4.6), (18.6, 7.4), (6, 15.6)])              # forelegs: up and out
        s([(16.6, 3), (19.8, 4), (13, -5.4), (10.4, -6), (11.4, -3.6)])                          # folded back towards the head
        for k in range(3): s([(13.2 - k * 2.6, 6.6 + k * 1.7), (11.4 - k * 2.6, 7.8 + k * 1.7), (10.6 - k * 2.2, 4.2 + k * 1.7)])   # spines
    return f


def houle(cx, cy, l, e, n=3):
    """Swell: rows of broken waves, shorter and shorter."""
    def f(p, c):
        for k in range(n):
            m, y = l - k, cy + k * 6 * e
            for i in range(-m, m + 1):
                x = cx + i * 8 * e
                p([(x - 4 * e, y + 2 * e), (x, y - 1.4 * e), (x + 4 * e, y + 2 * e), (x + 4 * e, y + 4.2 * e), (x, y + .9 * e), (x - 4 * e, y + 4.2 * e)])
    return f


def hexa(c): return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))


def plein(w, h, c): return Image.new('RGBA', (w, h), hexa(c) + (255,))


def poser(im, m, c): im.paste(Image.new('RGBA', im.size, hexa(c) + (255,)), (0, 0), m)


def tisser(im, graine, force):
    """Weave and wear in flat tints, no gradient."""
    r = random.Random(graine)
    px = im.load()
    taches = [(r.uniform(0, im.width), r.uniform(0, im.height), r.uniform(3, 9)) for _ in range(int(force * 14))]
    for y in range(im.height):
        for x in range(im.width):
            a = px[x, y]
            if not a[3]: continue
            k = 1 + (.035 if (x + y) % 2 else -.02) + r.choice((-.04, 0, 0, .04)) * force
            if any((x - u) ** 2 + (y - v) ** 2 * 2 < t * t for u, v, t in taches): k -= .09
            px[x, y] = tuple(max(0, min(255, int(c * k))) for c in a[:3]) + (a[3],)
    return im


def franger(im, graine, prof, cote):
    r = random.Random(graine)
    px = im.load()
    n = im.height if cote == 'droite' else im.width
    d = 0
    for i in range(n):
        if i % 2 == 0: d = max(0, min(prof, d + r.choice((-2, -1, 0, 1, 2))))
        for k in range(d):
            px[(im.width - 1 - k, i) if cote == 'droite' else (i, im.height - 1 - k)] = (0, 0, 0, 0)


def pointe(im, prof):
    """V-shaped bottom, like the Harkonnen banner."""
    px = im.load()
    for x in range(im.width):
        lim = im.height - abs(x + .5 - im.width / 2) / (im.width / 2) * prof
        for y in range(im.height):
            if y + .5 > lim: px[x, y] = (0, 0, 0, 0)


def belier(cx, cy, e, v=255, vide=0):
    """Our own ram: two coiled horns, a wedge-shaped skull, slanted eyes (about 44 x 30 units)."""
    def f(p, c):
        P = lambda pts, k=v: sym(p, cx, [(x * e, cy + y * e) for x, y in pts], k)
        # horn: heavy at the brow, sweeping up and out, hanging low, the tip hooked outwards
        axe = [(3.5, -6.5, 3.4), (8, -11, 4), (14, -12, 4), (19, -8.5, 3.7), (21, -2.5, 3.2), (20, 4, 2.6),
               (16.5, 8.5, 2), (12.5, 9, 1.4), (10.8, 6, .9), (12.2, 3.4, .5), (14.6, 3.6, .3)]
        bords = []
        for i in range(len(axe) - 1):                                                            # smoothed (Catmull-Rom)
            a, b, c2, d = axe[max(0, i - 1)], axe[i], axe[i + 1], axe[min(len(axe) - 1, i + 2)]
            for u in (0, .2, .4, .6, .8):
                bords.append([.5 * (2 * b[q] + (c2[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c2[q] - d[q]) * u * u
                                    + (3 * b[q] - a[q] - 3 * c2[q] + d[q]) * u ** 3) for q in range(3)])
        bords.append(list(axe[-1]))
        ext, inn = [], []
        for i, (x, y, r) in enumerate(bords):
            a, b = bords[max(0, i - 1)], bords[min(len(bords) - 1, i + 1)]
            dx, dy = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dy) or 1
            ext.append((x + dy / l * r, y - dx / l * r)); inn.append((x - dy / l * r, y + dx / l * r))
        for i in range(len(bords) - 1): P([ext[i], ext[i + 1], inn[i + 1], inn[i]])
        P([(0, -7), (3, -9), (6.5, -4), (7.4, .5), (5.2, 4.5), (3.4, 9), (4, 13), (2.4, 16), (0, 17.5)])   # skull and muzzle
        P([(1.9, 3.6), (6, .4), (4.9, 4)], vide)                                                 # eyes
    return f


def champ_hk(w, h):
    """Red field of the Harkonnen cloth: pointed panel, three chevrons, the ram left in black."""
    def f(p, c):
        cx, k = w / 2, min(w * .40, h * .16)                                                                  # k = drop of the points
        p([(0, 0), (w, 0), (w, h * .43), (cx, h * .43 + k), (0, h * .43)])
        for y, ep in ((.50, .055), (.62, .055), (.74, .10)):
            p([(0, h * y), (cx, h * y + k), (w, h * y), (w, h * (y + ep)), (cx, h * (y + ep) + k), (0, h * (y + ep))])
        belier(cx, h * .185, w / 52, 0, 255)(p, c)
    return masque(w, h, f)


def hk():
    w, h = 48, 120
    im = plein(w, h, '121214')
    m = Image.new('L', (w, h), 0)
    m.paste(champ_hk(w - 6, h - 9), (3, 3))
    e = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    poser(e, m, 'b01d28')
    pointe(im, 18)
    return im, e


def at():
    w, h = 96, 60
    im = plein(w, h, '1f4a40')
    ImageDraw.Draw(im).rectangle([0, 0, w, 1], fill=hexa('16362f'))
    ImageDraw.Draw(im).rectangle([0, h - 2, w, h], fill=hexa('16362f'))
    ImageDraw.Draw(im).rectangle([5, 0, 14, h], fill=hexa('101614'))
    ImageDraw.Draw(im).rectangle([16, 0, 17, h], fill=hexa('c9ccc4'))
    e = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    poser(e, masque(w, h, faucon_at(56, 28, 1.18)), 'd4d8d0')
    return im, e


def fr():
    w, h = 96, 60
    im = plein(w, h, '5a3f24')
    ImageDraw.Draw(im).rectangle([4, 4, w - 7, h - 5], fill=hexa('b08a4e'))
    ImageDraw.Draw(im).rectangle([6, 6, w - 9, h - 7], fill=hexa('9c7740'))
    ImageDraw.Draw(im).rectangle([7, 7, w - 10, h - 8], fill=hexa('b08a4e'))
    poser(im, masque(w, h, faucon_ds(48, 28, 1.12, 'cercles')), 'd0ae72')
    e = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    poser(e, masque(w, h, faucon_ds(48, 28, 1.12, 'faucon')), '8a3a1c')
    franger(im, 5, 5, 'droite')
    return im, e


def co():
    w, h = 48, 120
    im = plein(w, h, '3a1a55')
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 2, h], fill=hexa('c79a3a')); d.rectangle([w - 3, 0, w, h], fill=hexa('c79a3a'))
    d.rectangle([5, 0, 5, h], fill=hexa('24103a')); d.rectangle([w - 6, 0, w - 6, h], fill=hexa('24103a'))
    e = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    poser(e, masque(w, h, lion(24, 38, .98)), 'd9ad48')
    def bas(p, c):                                      # three claw marks, a nod to the Sardaukar
        for k in (-1, 0, 1):
            x = 24 + k * 9
            p([(x + 2.4, 66), (x + 4, 67), (x - 1, 95), (x - 4, 99)])
    poser(e, masque(w, h, bas), 'b3202a')
    px = im.load()
    for x in range(w):                                  # golden braid following the point
        lim = h - abs(x + .5 - w / 2) / (w / 2) * 14
        for y in range(h):
            if lim - 4 < y: px[x, y] = hexa('c79a3a') + (255,)
    pointe(im, 14)
    return im, e


def ct():
    w, h = 96, 60
    im = plein(w, h, '4a3a31')
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, w, 13], fill=hexa('2c2725')); d.rectangle([0, h - 14, w, h], fill=hexa('2c2725'))
    d.rectangle([66, 30, 84, 46], fill=hexa('6b5238'))   # sewn-on patch
    for x in range(66, 85, 3): d.point([(x, 30), (x, 46)], fill=hexa('c2a878'))
    for y in range(30, 47, 3): d.point([(66, y), (84, y)], fill=hexa('c2a878'))
    e = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    poser(e, masque(w, h, lames(44, 30, 1.15)), 'd8c9a4')
    franger(im, 11, 12, 'droite')
    return im, e


def bg():
    w, h = 48, 120
    im = plein(w, h, '14141a'); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 2, h], fill=hexa('8f8a9c')); d.rectangle([w - 3, 0, w, h], fill=hexa('8f8a9c'))
    d.rectangle([5, 0, 5, h], fill=hexa('3b3548')); d.rectangle([w - 6, 0, w - 6, h], fill=hexa('3b3548'))
    e = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    poser(e, masque(w, h, voile(24, 38, .92)), 'ddd8e2')
    def litanie(p, c):                                  # three bars of the litany, shorter and shorter
        for k, l in enumerate((13, 9, 5)): p([(24 - l, 74 + k * 7), (24 + l, 74 + k * 7), (24 + l, 76.5 + k * 7), (24 - l, 76.5 + k * 7)])
    poser(e, masque(w, h, litanie), '8a7aa8')
    pointe(im, 14)
    return im, e


def sy():
    w, h = 48, 120
    im = plein(w, h, '1a1a1d'); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 4, h], fill=hexa('6a573e')); d.rectangle([w - 5, 0, w, h], fill=hexa('6a573e'))
    d.rectangle([6, 0, 6, h], fill=hexa('3c3126')); d.rectangle([w - 7, 0, w - 7, h], fill=hexa('3c3126'))
    e = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    poser(e, masque(w, h, mante(24, 34, .72)), 'd8c9a4'); poser(e, masque(w, h, houle(24, 72, 1, 1, 2)), '9fc3cf')
    return im, e


def guilde(cx, cy, r):
    """Spacing Guild: ring, worm mouth, raised wings, three planets on their rods."""
    def f(p, c):
        k = r / 22
        s = lambda pts, v=255: sym(p, cx, [(x * k, cy + y * k) for x, y in pts], v)
        c(cx, cy, 22 * k); c(cx, cy, 19.6 * k, 0)
        s([(0, -15.6), (5.4, -15.6), (6.8, -13.4), (5.6, -9.4), (2.6, -5.2), (1.2, -2), (0, -2)])
        s([(0, -13.2), (4, -13.2), (3.4, -10.6), (0, -7.2)], 0)      # mouth, hollow
        for i in range(3):                                          # three feathers a side
            a = 8.4 + i * 3
            s([(a, -13.6 + i * 2.6), (a + 1.9, -14.4 + i * 2.8), (a + 1.5, -4.5 + i * 1.9), (a - 3.4 - i, 3 + i * 1.7), (a - 5 - i, 2.2 + i * 1.6), (a - .2, -5 + i * 1.7)])
        s([(0, 0), (1, 0), (1, 8), (0, 8)]); s([(2.2, .4), (3.4, -.4), (10.5, 8.2), (9.3, 9.2)])  # rods
        c(cx, cy + 11.6 * k, 4.2 * k); c(cx, cy + 11.6 * k, 1.7 * k, 0)
        for g in (1, -1): c(cx + g * 11.2 * k, cy + 9.8 * k, 3.6 * k); c(cx + g * 11.2 * k, cy + 9.8 * k, 1.3 * k, 0)
    return f


def gu(w=48, h=120):
    """Spacing Guild: stone grey brocade, dark tabard edged in gold. Also drawn at 80x160 for the vanilla banner."""
    kx, ky = w / 48, h / 120
    X, Y = lambda v: round(v * kx), lambda v: round(v * ky)
    im = plein(w, h, '8d8574'); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, X(4) - 1, h], fill=hexa('4a4640')); d.rectangle([w - X(4), 0, w, h], fill=hexa('4a4640'))
    for y in range(-4, h, 8):                           # brocade: rows of broken waves
        for x in range(X(4) + 1, w - X(4) - 1):
            if (x + y // 8 * 3) % 7:
                im.putpixel((x, max(0, min(h - 1, y + round(1.5 * math.sin((x + y) * .9))))), hexa('9c9483') + (255,))
    a, b, o = X(17), w - 1 - X(17), max(1, int(kx))
    d.rectangle([a, Y(58), b, h], fill=hexa('5b554b'))
    d.rectangle([a + 1, Y(58), a + o, h], fill=hexa('c39a4c')); d.rectangle([b - o, Y(58), b - 1, h], fill=hexa('c39a4c'))
    e = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    poser(e, masque(w, h, guilde(w / 2, 31 * ky, 18.8 * kx)), 'e0b860')

    def anneaux(p, c):
        for k in range(4): c(w / 2, (68 + k * 11) * ky, (3.6 - .5 * k) * kx); c(w / 2, (68 + k * 11) * ky, (1.7 - .3 * k) * kx, 0)
    poser(e, masque(w, h, anneaux), 'c39a4c')
    return im, e


def gu_etendard():
    im, e = gu()
    pointe(im, 10)
    return im, e


def gu_fanion():
    """The emblem is too fine for the default crop: ring, mouth and three planets, redrawn for 48x28."""
    w, h = 48, 28
    im = plein(w, h, '8d8574')
    m = Image.new('L', (w * 4, h * 4), 0)
    ImageDraw.Draw(m).polygon([(0, 0), (64, 0), (191, 56), (64, 111), (0, 111)], fill=255)
    m = m.resize((w, h)).point(lambda v: 255 if v > 115 else 0)
    ImageDraw.Draw(im).line([(0, 1), (16, 1), (46, 14), (16, 26), (0, 26)], fill=hexa('4a4640'), width=2)
    e = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    poser(e, masque(w, h, lambda p, c: (c(15, 14, 11), c(15, 14, 9.2, 0), p([(9, 7), (21, 7), (15, 14)]), p([(12.5, 8.6), (17.5, 8.6), (15, 11.4)], 0),
                                        c(15, 18.8, 2.1), c(9.9, 16.2, 1.7), c(20.1, 16.2, 1.7))), 'e0b860')
    im.putalpha(m)
    return im, e


MAISONS = {'harkonnen': (hk, 'v', .35), 'atreides': (at, 'h', .3), 'fremen': (fr, 'h', 1.),
           'corrino': (co, 'v', .15), 'contrebande': (ct, 'h', 1.), 'bene_gesserit': (bg, 'v', .15),
           'synoche': (sy, 'v', .4), 'guild': (gu_etendard, 'v', .25)}


def fanion(im, e, sens, hk=False):
    """Small triangular pennant: House colours, emblem only."""
    w, h = 48, 28
    b = e.crop((0, 0, 48, 62)) if sens == 'v' else e
    if hk:   # Harkonnen: black ram on red
        fond, trait = 'b01d28', '121214'
        m = masque_belier()
    else:
        c = im.getpixel((im.width // 2, 5 if sens == 'v' else im.height // 2))
        fond = '%02x%02x%02x' % c[:3]
        trait = '%02x%02x%02x' % im.getpixel((1, 30))[:3]
        a = b.split()[3]; m = a.crop(a.getbbox())
        c = next(p for p in b.get_flattened_data() if p[3]); trait2 = '%02x%02x%02x' % c[:3]
    im2 = plein(w, h, fond)
    m = m.resize((max(1, int(m.width * 18 / m.height)), 18), Image.BOX).point(lambda v: 255 if v > 110 else 0)
    e2 = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    coul = trait if fond == 'b01d28' else trait2
    e2.paste(Image.new('RGBA', m.size, hexa(coul) + (255,)), (4, 5), m)
    px, ex = im2.load(), e2.load()
    for x in range(w):
        demi = h / 2 * (1 - max(0, x - 14) / (w - 14))
        for y in range(h):
            r = abs(y + .5 - h / 2)
            if r > demi: px[x, y] = ex[x, y] = (0, 0, 0, 0)
            elif r > demi - 1.6 and fond == 'b01d28': px[x, y] = hexa(trait) + (255,)
    return im2, e2


def masque_belier():
    m = masque(100, 80, belier(50, 36, 2))
    return m.crop(m.getbbox())


def main():
    assets, cli, srv, planche = map(Path, sys.argv[1:5])
    for d in (MAISONS, HAMPES):                         # optional list of Houses: the others stay untouched
        for n in [n for n in d if SEULES and n not in SEULES]: del d[n]
    tex = assets / 'textures/drapeau'; tex.mkdir(parents=True, exist_ok=True)
    infos, vues = {}, []
    for n, (f, sens, usure) in MAISONS.items():
        im, e = f()
        fa, fe = gu_fanion() if n == 'guild' else fanion(im, e, sens, n == 'harkonnen')
        a = im.split()[3]                               # the emblem never extends past the worn cloth
        e.putalpha(Image.composite(e.split()[3], Image.new('L', e.size, 0), a))
        for nom, t, u in ((n, im, usure), (n + '_embleme', e, usure / 2), ('fanion_' + n, fa, usure), ('fanion_' + n + '_embleme', fe, 0)):
            tisser(t, nom, u).save(tex / (nom + '.png'))
        infos[n] = {'sens': sens, 'taille': im.size}
        vues.append((Image.alpha_composite(im, e), Image.alpha_composite(fa, fe)))
    j = assets / 'drapeaux.json'
    if SEULES and j.exists(): infos = {**json.loads(j.read_text()), **infos}
    j.write_text(json.dumps(infos))
    # Items: the mod draws them itself (builtin/entity)
    for k in (cli, srv):
        d = k / 'assets/dune/models/item'; d.mkdir(parents=True, exist_ok=True)
        for n in MAISONS:
            for t in ('mat', 'etendard', 'fanion'):
                (d / f'{t}_{n}.json').write_text(json.dumps({'parent': 'builtin/entity', 'gui_light': 'front'}))
    motifs(cli, srv)
    bannieres(tex, cli, srv, planche)
    hampes(tex)
    s = Image.new('RGB', (1740, 640), (222, 180, 120)); x = 20
    for v, f in vues:
        k = 4 if v.height > 100 else 3
        g = v.resize((v.width * k, v.height * k), 0); s.paste(g, (x, 20), g)
        g = f.resize((f.width * 3, f.height * 3), 0); s.paste(g, (x, 520), g)
        x += v.width * k + 30
    s.save(planche)


# Pole: top-left dark, top-right light, bottom-left accent, bottom-right base stone
HAMPES = {'harkonnen': ('1b1b20', '3a3a42', 'a01722', '2c2a2c'), 'atreides': ('2b2a24', '8a6a3a', 'd4d6d2', '6d6a5c'), 'fremen': ('5a3b22', 'a07a4c', 'd9c9a0', 'b0824e'),
          'corrino': ('4a3a6a', 'd8b04a', 'efe6d0', 'c4b490'), 'contrebande': ('33281f', '6f5338', '8d8a80', '6b5a48'), 'bene_gesserit': ('17161c', '4a4656', 'b9b2c6', '55525c'),
          'guild': ('3a362f', '6b6455', 'c39a4c', '5b554b')}


def hampes(tex):
    import random
    for n, cs in HAMPES.items():
        rnd = random.Random(n); im = Image.new('RGBA', (32, 32))
        for i, c in enumerate(cs):
            for x in range(16):
                for y in range(16):
                    k = 1 + rnd.uniform(-.09, .09) + (.10 if y < 2 else -.12 if y > 13 else 0) + (.05 if (x // 4) % 2 else 0)
                    im.putpixel((x + 16 * (i % 2), y + 16 * (i // 2)), tuple(max(0, min(255, int(v * k))) for v in hexa(c)) + (255,))
        im.save(tex / f'hampe_{n}.png')


def motifs(cli, srv):
    """Vanilla banner patterns (tints per dye): 20x40 cloth at (1,1) on 64, here x4."""
    k = 4; w, h = 20 * k, 40 * k
    cx = w / 2
    champ = Image.new('L', (w, h), 0)
    champ.paste(champ_hk(w - 8, h - 8), (4, 4))
    liste = {
        'harkonnen': champ,
        'atreides': masque(w, h, faucon_at(cx, 70, 1.6)),
        'atreides_bande': masque(w, h, lambda p, c: (p([(0, 6), (w, 6), (w, 18), (0, 18)]), p([(0, 142), (w, 142), (w, 154), (0, 154)]))),
        'fremen': masque(w, h, faucon_ds(cx, 76, 1.5, 'faucon')),
        'fremen_cercles': masque(w, h, faucon_ds(cx, 76, 1.5, 'cercles')),
        'corrino': masque(w, h, lion(cx, 72, 1.75)),
        'contrebande': masque(w, h, lames(cx, 80, 1.9)),
        'bene_gesserit': masque(w, h, voile(cx, 78, 1.6)),
    }
    for n, m in liste.items():
        if not voulue(n): continue
        t = Image.new('RGBA', (64 * k, 64 * k), (0, 0, 0, 0))
        for ox in (1, 22):                              # front and back
            t.paste(Image.new('RGBA', (w, h), (255, 255, 255, 255)), (ox * k, k), m)
        # shield: 12x22 face at (1,1) on 64
        b = Image.new('RGBA', (64 * k, 64 * k), (0, 0, 0, 0))
        mb = m.resize((10 * k, 20 * k), Image.BOX).point(lambda v: 255 if v > 110 else 0)
        b.paste(Image.new('RGBA', mb.size, (255, 255, 255, 255)), (2 * k, 2 * k), mb)
        for sous, i, q in ((s0, i0, q0) for s0, i0 in (('banner', t), ('shield', b)) for q0 in (cli, srv)):
            d = q / f'assets/dune/textures/entity/{sous}'; d.mkdir(parents=True, exist_ok=True)
            i.save(d / f'maison_{n}.png')
        for q in (cli, srv):
            d = q / 'data/dune/banner_pattern'; d.mkdir(parents=True, exist_ok=True)
            (d / f'maison_{n}.json').write_text(json.dumps({'asset_id': f'dune:maison_{n}', 'translation_key': f'block.dune.banner.{n}'}))


# ------------------------------------------------------------ complete cloths in the vanilla banner format
def toiles():
    """One vertical 80x160 cloth per House, ready to be placed on the vanilla banner."""
    w, h = 80, 160
    r = {}
    # Harkonnen: black ram and red chevrons
    i = plein(w, h, '121214')
    m = Image.new('L', (w, h), 0)
    m.paste(champ_hk(w - 8, h - 8), (4, 4))
    poser(i, m, 'b01d28'); r['harkonnen'] = i, .3
    # Atreides: green, black bands edged in silver, white falcon
    i = plein(w, h, '1f4a40'); d = ImageDraw.Draw(i)
    d.rectangle([0, 0, 2, h], fill=hexa('16362f')); d.rectangle([w - 3, 0, w, h], fill=hexa('16362f'))
    for a, b in ((8, 23), (h - 24, h - 9)):
        d.rectangle([0, a, w, b], fill=hexa('101614'))
        d.rectangle([0, a - 3, w, a - 2], fill=hexa('c9ccc4')); d.rectangle([0, b + 2, w, b + 3], fill=hexa('c9ccc4'))
    poser(i, masque(w, h, faucon_at(40, 76, 1.55)), 'd4d8d0'); r['atreides'] = i, .25
    # Desert army: worn ochre, light circles, rust falcon
    i = plein(w, h, '5a3f24'); d = ImageDraw.Draw(i)
    d.rectangle([4, 4, w - 5, h - 5], fill=hexa('b08a4e'))
    d.rectangle([7, 7, w - 8, h - 8], outline=hexa('9c7740'), width=2)
    poser(i, masque(w, h, faucon_ds(40, 74, 1.4, 'cercles')), 'd0ae72')
    poser(i, masque(w, h, faucon_ds(40, 74, 1.4, 'faucon')), '8a3a1c')
    for k in range(3): poser(i, masque(w, h, lambda p, c: p([(40 - 18 + k * 5, 122 + k * 9), (40, 130 + k * 9), (58 - k * 5, 122 + k * 9), (58 - k * 5, 125 + k * 9), (40, 133 + k * 9), (22 + k * 5, 125 + k * 9)])), '8a3a1c')
    r['fremen'] = i, .9
    # Corrino: imperial purple, braids and golden lion, Sardaukar claw marks
    i = plein(w, h, '3a1a55'); d = ImageDraw.Draw(i)
    d.rectangle([0, 0, w - 1, h - 1], outline=hexa('c79a3a'), width=4)
    d.rectangle([7, 7, w - 8, h - 8], outline=hexa('24103a'), width=2)
    poser(i, masque(w, h, lion(40, 58, 1.5)), 'd9ad48')
    def griffes(p, c):
        for k in (-1, 0, 1):
            x = 41 + k * 15
            p([(x + 4, 96), (x + 7, 98), (x - 2, 141), (x - 7, 147)])
    poser(i, masque(w, h, griffes), 'b3202a'); r['corrino'] = i, .15
    # Smugglers: patched brown cloth, crossed krys under the moon
    i = plein(w, h, '4a3a31'); d = ImageDraw.Draw(i)
    d.rectangle([0, 0, w, 20], fill=hexa('2c2725')); d.rectangle([0, h - 21, w, h], fill=hexa('2c2725'))
    for x0, y0, x1, y1, c in ((52, 112, 74, 134, '6b5238'), (6, 26, 24, 42, '5b4a3c')):
        d.rectangle([x0, y0, x1, y1], fill=hexa(c))
        for x in range(x0, x1 + 1, 4): d.line([(x, y0 - 1), (x, y0 + 1)], fill=hexa('c2a878')); d.line([(x, y1 - 1), (x, y1 + 1)], fill=hexa('c2a878'))
        for y in range(y0, y1 + 1, 4): d.line([(x0 - 1, y), (x0 + 1, y)], fill=hexa('c2a878')); d.line([(x1 - 1, y), (x1 + 1, y)], fill=hexa('c2a878'))
    poser(i, masque(w, h, lames(40, 78, 1.75)), 'd8c9a4'); r['contrebande'] = i, .9
    # Bene Gesserit: black cloth, silver veil, bars of the litany
    i = plein(w, h, '14141a'); d = ImageDraw.Draw(i)
    d.rectangle([0, 0, w - 1, h - 1], outline=hexa('8f8a9c'), width=3)
    d.rectangle([6, 6, w - 7, h - 7], outline=hexa('3b3548'), width=2)
    poser(i, masque(w, h, voile(40, 62, 1.4)), 'ddd8e2')
    for k, l in enumerate((22, 15, 8)): d.rectangle([40 - l, 114 + k * 11, 39 + l, 117 + k * 11], fill=hexa('8a7aa8'))
    r['bene_gesserit'] = i, .15
    # Synoche: black cloth, two bars of burnt straw, bone mantis, pale swell
    i = plein(w, h, '1a1a1d'); d = ImageDraw.Draw(i)
    d.rectangle([0, 0, 7, h - 1], fill=hexa('6a573e')); d.rectangle([w - 8, 0, w - 1, h - 1], fill=hexa('6a573e'))
    d.rectangle([10, 0, 11, h - 1], fill=hexa('3c3126')); d.rectangle([w - 12, 0, w - 11, h - 1], fill=hexa('3c3126'))
    poser(i, masque(w, h, mante(40, 58, 1.22)), 'd8c9a4'); poser(i, masque(w, h, houle(40, 116, 2, 1.25)), '9fc3cf')
    r['synoche'] = i, .4
    # Spacing Guild: the standard at the size of the vanilla cloth
    i, e = gu(w, h); i.paste(e, (0, 0), e); r['guild'] = i, .25
    return {n: tisser(im, n + '_toile', u) for n, (im, u) in r.items() if voulue(n)}


def bannieres(tex, cli, srv, planche):
    k = 4
    s = Image.new('RGB', (7 * 270 + 30, 540), (222, 180, 120))
    for j, (n, im) in enumerate(toiles().items()):
        bord = im.getpixel((1, 80))
        t = Image.new('RGBA', (64 * k, 64 * k), (0, 0, 0, 0))
        t.paste(Image.new('RGBA', (42 * k, 41 * k), bord), (0, 0))      # edges of the cloth
        for ox in (1, 22): t.paste(im, (ox * k, k))
        t.save(tex / f'toile_{n}.png')
        b = Image.new('RGBA', (64 * k, 64 * k), (0, 0, 0, 0))
        b.paste(im.resize((10 * k, 20 * k), Image.BOX), (2 * k, 2 * k))
        for sous, i, q in ((s0, i0, q0) for s0, i0 in (('banner', t), ('shield', b)) for q0 in (cli, srv)):
            d = q / f'assets/dune/textures/entity/{sous}'; d.mkdir(parents=True, exist_ok=True)
            i.save(d / f'maison_{n}_toile.png')
        for q in (cli, srv):
            d = q / 'data/dune/banner_pattern'; d.mkdir(parents=True, exist_ok=True)
            (d / f'maison_{n}_toile.json').write_text(json.dumps({'asset_id': f'dune:maison_{n}_toile', 'translation_key': f'block.dune.banner.{n}'}))
        g = im.resize((240, 480), 0); s.paste(g, (30 + j * 270, 30), g)
    s.save(planche.with_name('bannieres.png'))


if __name__ == '__main__':
    main()
