"""Drapeaux des Maisons : textures (tissu + embleme en surepaisseur), motifs de banniere, planche.
Usage : python -I -X utf8 drapeaux.py <assets dune_pillards> <kubejs client> <kubejs serveur> <planche.png>"""
import os, sys, json, math, glob, random
from pathlib import Path
from PIL import Image, ImageDraw

SS = 8
REF = os.environ.get('DRAPEAUX_REF', 'ref_drapeaux_*')


def masque(w, h, dessin):
    """Dessin en coordonnees texel, surechantillonne puis seuille : bords nets de pixel art."""
    i = Image.new('L', (w * SS, h * SS), 0)
    d = ImageDraw.Draw(i)
    dessin(lambda pts, v=255: d.polygon([(x * SS, y * SS) for x, y in pts], fill=v),
           lambda x, y, r, v=255: d.ellipse([(x - r) * SS, (y - r) * SS, (x + r) * SS, (y + r) * SS], fill=v))
    return i.resize((w, h), Image.BOX).point(lambda v: 255 if v > 115 else 0)


def sym(p, cx, pts, v=255):
    p([(cx + x, y) for x, y in pts], v)
    p([(cx - x, y) for x, y in pts], v)


# ------------------------------------------------------------ emblemes (cx, cy, e = echelle)
def faucon_at(cx, cy, e):
    """Faucon stylise : ailes levees en bandes de plumes separees, tete de profil, queue en eventail."""
    def f(p, c):
        s = lambda pts, v=255: sym(p, cx, [(x * e, cy + y * e) for x, y in pts], v)
        q = lambda pts, v=255: p([(cx + x * e, cy + y * e) for x, y in pts], v)
        # quatre plumes par aile, de la plus haute a la plus basse
        s([(3, -3), (9, -9), (20, -19), (23, -19), (21, -13), (10, -3), (4, 2)])
        s([(4, 3.2), (11, -2), (21.5, -11.5), (22, -8), (12, 2), (4, 7)])
        s([(4, 8.2), (12, 3.2), (21, -5.5), (20, -1), (12, 6.5), (4, 11)])
        s([(4, 12.2), (12, 7.7), (18.5, 2), (16, 7), (10, 11.5), (4, 14.5)])
        q([(-3, -4), (3, -4), (3, 13), (0, 17), (-3, 13)])          # corps
        s([(0, 16.5), (3, 14.5), (8, 22), (4.5, 21), (3, 24), (0, 21)])  # queue
        q([(-3, -5), (-3, -10), (0, -13), (3.5, -12), (8, -8.5), (4, -8), (3, -5)])  # tete
        q([(1, -10.8), (2.8, -10.2), (1, -9.4)], 0)                 # oeil
    return f


def faucon_ds(cx, cy, e, quoi):
    """Armee du desert : faucon en V, cercles concentriques derriere la tete."""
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
    """Corrino : lion d'or de face, criniere en rayons, couronne a trois pointes."""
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
        s([(1.8, -2.4), (6, -3.6), (5.4, -1), (2.4, -.4)], 0)        # yeux
        s([(0, 3), (2.6, 3), (.8, 5), (.8, 6.4), (3.4, 7.2), (0, 7.4)], 0)  # museau
        q([(-9, -11), (-11, -20), (-5.5, -15), (0, -23), (5.5, -15), (11, -20), (9, -11)])  # couronne
        q([(-8, -13.4), (8, -13.4), (8, -12.4), (-8, -12.4)], 0)
    return f


def lames(cx, cy, e):
    """Contrebandiers : deux krys croises sous le croissant de la premiere lune."""
    def f(p, c):
        c(cx, cy - 13 * e, 6.2 * e)
        c(cx, cy - 16 * e, 5.4 * e, 0)
        for sg in (1, -1):
            r = lambda pts, v=255: p([(cx + sg * x * e, cy + y * e) for x, y in pts], v)
            r([(-13, 19), (-10.5, 21), (-5, 14.5), (-7.5, 12.5)])     # manche
            r([(-10, 10), (-8.5, 9), (-2, 15.5), (-3.5, 17)])         # garde
            r([(-7, 11.5), (-4, 14.3), (13, -2), (18, -12), (9.5, -5)])  # lame courbe
    return f


# ------------------------------------------------------------ tissu
def hexa(c): return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))


def plein(w, h, c): return Image.new('RGBA', (w, h), hexa(c) + (255,))


def poser(im, m, c): im.paste(Image.new('RGBA', im.size, hexa(c) + (255,)), (0, 0), m)


def tisser(im, graine, force):
    """Trame et usure par teintes franches, sans degrade."""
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
    """Bas en V, comme la banniere Harkonnen."""
    px = im.load()
    for x in range(im.width):
        lim = im.height - abs(x + .5 - im.width / 2) / (im.width / 2) * prof
        for y in range(im.height):
            if y + .5 > lim: px[x, y] = (0, 0, 0, 0)


def ref_hk(w, h):
    """La banniere de reference, reduite et seuillee : masque du rouge."""
    i = Image.open(glob.glob(REF)[0]).convert('RGB')
    r = i.split()[0].point(lambda v: 255 if v > 100 else 0)
    b = r.getbbox()
    return r.crop(b).resize((w, h), Image.BOX).point(lambda v: 255 if v > 120 else 0)


def hk():
    w, h = 48, 120
    im = plein(w, h, '121214')
    m = Image.new('L', (w, h), 0)
    m.paste(ref_hk(w - 6, h - 9), (3, 3))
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
    def bas(p, c):                                      # trois griffures, rappel des Sardaukar
        for k in (-1, 0, 1):
            x = 24 + k * 9
            p([(x + 2.4, 66), (x + 4, 67), (x - 1, 95), (x - 4, 99)])
    poser(e, masque(w, h, bas), 'b3202a')
    px = im.load()
    for x in range(w):                                  # galon dore qui suit la pointe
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
    d.rectangle([66, 30, 84, 46], fill=hexa('6b5238'))   # piece rapportee, cousue
    for x in range(66, 85, 3): d.point([(x, 30), (x, 46)], fill=hexa('c2a878'))
    for y in range(30, 47, 3): d.point([(66, y), (84, y)], fill=hexa('c2a878'))
    e = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    poser(e, masque(w, h, lames(44, 30, 1.15)), 'd8c9a4')
    franger(im, 11, 12, 'droite')
    return im, e


MAISONS = {'harkonnen': (hk, 'v', .35), 'atreides': (at, 'h', .3), 'fremen': (fr, 'h', 1.),
           'corrino': (co, 'v', .15), 'contrebande': (ct, 'h', 1.)}


def fanion(im, e, sens):
    """Petit fanion triangulaire : couleurs de la Maison, embleme seul."""
    w, h = 48, 28
    b = e.crop((0, 0, 48, 62)) if sens == 'v' else e
    if sens == 'v' and im.getpixel((24, 60))[0] < 90 and im.getpixel((24, 60))[2] < 60:   # Harkonnen : belier noir sur rouge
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
    m = ref_hk(100, 252).crop((6, 4, 94, 78))
    m = m.point(lambda v: 255 - v)
    return m.crop(m.getbbox())


def main():
    assets, cli, srv, planche = map(Path, sys.argv[1:5])
    tex = assets / 'textures/drapeau'; tex.mkdir(parents=True, exist_ok=True)
    infos, vues = {}, []
    for n, (f, sens, usure) in MAISONS.items():
        im, e = f()
        fa, fe = fanion(im, e, sens)
        a = im.split()[3]                               # l'embleme ne depasse jamais du tissu use
        e.putalpha(Image.composite(e.split()[3], Image.new('L', e.size, 0), a))
        for nom, t, u in ((n, im, usure), (n + '_embleme', e, usure / 2), ('fanion_' + n, fa, usure), ('fanion_' + n + '_embleme', fe, 0)):
            tisser(t, nom, u).save(tex / (nom + '.png'))
        infos[n] = {'sens': sens, 'taille': im.size}
        vues.append((Image.alpha_composite(im, e), Image.alpha_composite(fa, fe)))
    (assets / 'drapeaux.json').write_text(json.dumps(infos))
    # Objets : le mod dessine lui-meme (builtin/entity)
    for k in (cli, srv):
        d = k / 'assets/dune/models/item'; d.mkdir(parents=True, exist_ok=True)
        for n in MAISONS:
            for t in ('mat', 'etendard', 'fanion'):
                (d / f'{t}_{n}.json').write_text(json.dumps({'parent': 'builtin/entity', 'gui_light': 'front'}))
    motifs(cli, srv)
    bannieres(tex, cli, srv, planche)
    hampes(tex)
    s = Image.new('RGB', (1500, 640), (222, 180, 120)); x = 20
    for v, f in vues:
        k = 4 if v.height > 100 else 3
        g = v.resize((v.width * k, v.height * k), 0); s.paste(g, (x, 20), g)
        g = f.resize((f.width * 3, f.height * 3), 0); s.paste(g, (x, 520), g)
        x += v.width * k + 30
    s.save(planche)


# Hampe : haut-gauche sombre, haut-droit clair, bas-gauche accent, bas-droit pierre du socle
HAMPES = {'harkonnen': ('1b1b20', '3a3a42', 'a01722', '2c2a2c'), 'atreides': ('2b2a24', '8a6a3a', 'd4d6d2', '6d6a5c'), 'fremen': ('5a3b22', 'a07a4c', 'd9c9a0', 'b0824e'),
          'corrino': ('4a3a6a', 'd8b04a', 'efe6d0', 'c4b490'), 'contrebande': ('33281f', '6f5338', '8d8a80', '6b5a48')}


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
    """Motifs de banniere vanilla (teintes par colorant) : tissu 20x40 en (1,1) sur 64, ici x4."""
    k = 4; w, h = 20 * k, 40 * k
    cx = w / 2
    r = ref_hk(w - 8, h - 8)
    champ = Image.new('L', (w, h), 0); champ.paste(r, (4, 4))
    liste = {
        'harkonnen': champ,
        'atreides': masque(w, h, faucon_at(cx, 70, 1.6)),
        'atreides_bande': masque(w, h, lambda p, c: (p([(0, 6), (w, 6), (w, 18), (0, 18)]), p([(0, 142), (w, 142), (w, 154), (0, 154)]))),
        'fremen': masque(w, h, faucon_ds(cx, 76, 1.5, 'faucon')),
        'fremen_cercles': masque(w, h, faucon_ds(cx, 76, 1.5, 'cercles')),
        'corrino': masque(w, h, lion(cx, 72, 1.75)),
        'contrebande': masque(w, h, lames(cx, 80, 1.9)),
    }
    for n, m in liste.items():
        t = Image.new('RGBA', (64 * k, 64 * k), (0, 0, 0, 0))
        for ox in (1, 22):                              # face et revers
            t.paste(Image.new('RGBA', (w, h), (255, 255, 255, 255)), (ox * k, k), m)
        # bouclier : face 12x22 en (1,1) sur 64
        b = Image.new('RGBA', (64 * k, 64 * k), (0, 0, 0, 0))
        mb = m.resize((10 * k, 20 * k), Image.BOX).point(lambda v: 255 if v > 110 else 0)
        b.paste(Image.new('RGBA', mb.size, (255, 255, 255, 255)), (2 * k, 2 * k), mb)
        for sous, i in (('banner', t), ('shield', b)):
            d = cli / f'assets/dune/textures/entity/{sous}'; d.mkdir(parents=True, exist_ok=True)
            i.save(d / f'maison_{n}.png')
        for q in (cli, srv):
            d = q / 'data/dune/banner_pattern'; d.mkdir(parents=True, exist_ok=True)
            (d / f'maison_{n}.json').write_text(json.dumps({'asset_id': f'dune:maison_{n}', 'translation_key': f'block.dune.banner.{n}'}))


# ------------------------------------------------------------ toiles completes au format de la banniere vanilla
def toiles():
    """Une toile verticale 80x160 par Maison, prete a poser sur la banniere du jeu."""
    w, h = 80, 160
    r = {}
    # Harkonnen : la banniere de reference telle quelle, belier noir et chevrons rouges
    i = plein(w, h, '121214')
    m = Image.new('L', (w, h), 0); m.paste(ref_hk(w - 8, h - 8), (4, 4))
    poser(i, m, 'b01d28'); r['harkonnen'] = i, .3
    # Atreides : vert, bandes noires bordees d'argent, faucon blanc
    i = plein(w, h, '1f4a40'); d = ImageDraw.Draw(i)
    d.rectangle([0, 0, 2, h], fill=hexa('16362f')); d.rectangle([w - 3, 0, w, h], fill=hexa('16362f'))
    for a, b in ((8, 23), (h - 24, h - 9)):
        d.rectangle([0, a, w, b], fill=hexa('101614'))
        d.rectangle([0, a - 3, w, a - 2], fill=hexa('c9ccc4')); d.rectangle([0, b + 2, w, b + 3], fill=hexa('c9ccc4'))
    poser(i, masque(w, h, faucon_at(40, 76, 1.55)), 'd4d8d0'); r['atreides'] = i, .25
    # Armee du desert : ocre use, cercles clairs, faucon rouille
    i = plein(w, h, '5a3f24'); d = ImageDraw.Draw(i)
    d.rectangle([4, 4, w - 5, h - 5], fill=hexa('b08a4e'))
    d.rectangle([7, 7, w - 8, h - 8], outline=hexa('9c7740'), width=2)
    poser(i, masque(w, h, faucon_ds(40, 74, 1.4, 'cercles')), 'd0ae72')
    poser(i, masque(w, h, faucon_ds(40, 74, 1.4, 'faucon')), '8a3a1c')
    for k in range(3): poser(i, masque(w, h, lambda p, c: p([(40 - 18 + k * 5, 122 + k * 9), (40, 130 + k * 9), (58 - k * 5, 122 + k * 9), (58 - k * 5, 125 + k * 9), (40, 133 + k * 9), (22 + k * 5, 125 + k * 9)])), '8a3a1c')
    r['fremen'] = i, .9
    # Corrino : pourpre imperial, galons et lion d'or, griffures des Sardaukar
    i = plein(w, h, '3a1a55'); d = ImageDraw.Draw(i)
    d.rectangle([0, 0, w - 1, h - 1], outline=hexa('c79a3a'), width=4)
    d.rectangle([7, 7, w - 8, h - 8], outline=hexa('24103a'), width=2)
    poser(i, masque(w, h, lion(40, 58, 1.5)), 'd9ad48')
    def griffes(p, c):
        for k in (-1, 0, 1):
            x = 41 + k * 15
            p([(x + 4, 96), (x + 7, 98), (x - 2, 141), (x - 7, 147)])
    poser(i, masque(w, h, griffes), 'b3202a'); r['corrino'] = i, .15
    # Contrebandiers : toile brune rapiecee, krys croises sous la lune
    i = plein(w, h, '4a3a31'); d = ImageDraw.Draw(i)
    d.rectangle([0, 0, w, 20], fill=hexa('2c2725')); d.rectangle([0, h - 21, w, h], fill=hexa('2c2725'))
    for x0, y0, x1, y1, c in ((52, 112, 74, 134, '6b5238'), (6, 26, 24, 42, '5b4a3c')):
        d.rectangle([x0, y0, x1, y1], fill=hexa(c))
        for x in range(x0, x1 + 1, 4): d.line([(x, y0 - 1), (x, y0 + 1)], fill=hexa('c2a878')); d.line([(x, y1 - 1), (x, y1 + 1)], fill=hexa('c2a878'))
        for y in range(y0, y1 + 1, 4): d.line([(x0 - 1, y), (x0 + 1, y)], fill=hexa('c2a878')); d.line([(x1 - 1, y), (x1 + 1, y)], fill=hexa('c2a878'))
    poser(i, masque(w, h, lames(40, 78, 1.75)), 'd8c9a4'); r['contrebande'] = i, .9
    return {n: tisser(im, n + '_toile', u) for n, (im, u) in r.items()}


def bannieres(tex, cli, srv, planche):
    k = 4
    s = Image.new('RGB', (5 * 270 + 30, 540), (222, 180, 120))
    for j, (n, im) in enumerate(toiles().items()):
        bord = im.getpixel((1, 80))
        t = Image.new('RGBA', (64 * k, 64 * k), (0, 0, 0, 0))
        t.paste(Image.new('RGBA', (42 * k, 41 * k), bord), (0, 0))      # tranches de la toile
        for ox in (1, 22): t.paste(im, (ox * k, k))
        t.save(tex / f'toile_{n}.png')
        b = Image.new('RGBA', (64 * k, 64 * k), (0, 0, 0, 0))
        b.paste(im.resize((10 * k, 20 * k), Image.BOX), (2 * k, 2 * k))
        for sous, i in (('banner', t), ('shield', b)):
            d = cli / f'assets/dune/textures/entity/{sous}'; d.mkdir(parents=True, exist_ok=True)
            i.save(d / f'maison_{n}_toile.png')
        for q in (cli, srv):
            d = q / 'data/dune/banner_pattern'; d.mkdir(parents=True, exist_ok=True)
            (d / f'maison_{n}_toile.json').write_text(json.dumps({'asset_id': f'dune:maison_{n}_toile', 'translation_key': f'block.dune.banner.{n}'}))
        g = im.resize((240, 480), 0); s.paste(g, (30 + j * 270, 30), g)
    s.save(planche.with_name('bannieres.png'))


main()
