"""What tells two heads of one House apart at a few blocks (tickets #44, #4), on top of the face of tetes_dune:
headgear, haircut, beard, gear, tattoo, helmet fittings and Sardaukar ranks. Every colour belongs to the House.
Head bone: x -4..4, y -8 (top)..0 (chin), z -4 (front)..4. Eyes on y -4..-3 (-5..-4 for the sisters).
The moduli of the choices below are picked so that the 20 variants never repeat a combination."""

# ---------------------------------------------------------------- beards (House men only, never Harkonnen)
def barbe(r, n, col):
    """0 none, 1 moustache, 2 short beard, 3 goatee, 4 full beard"""
    b = r.b
    if n in (1, 3, 4):
        b('head', -1.8, -2.05, -4.6, 3.6, .65, .6, col); r.lr('head', -2.2, -1.8, -4.5, .6, 1.2, .4, col)
    if n == 2:
        b('head', -2.4, -.95, -4.65, 4.8, 1.3, .7, col); r.lr('head', -4.35, -1.7, -4.35, .9, 1.9, 3, col); r.lr('head', -3.6, -.8, -4.4, 1.3, 1, .4, col)
    elif n == 3:
        b('head', -1, -1, -4.75, 2, 1.8, .8, col)
    elif n == 4:
        b('head', -3, -1.05, -4.8, 6, 1.9, 1, col); b('head', -2, .7, -4.6, 4, 1, .9, col)
        r.lr('head', -4.5, -3.4, -4.4, 1.1, 3.6, 3.6, col); r.lr('head', -3.8, -1.2, -4.6, 1.2, 1.7, .6, col)

# ---------------------------------------------------------------- Atreides, Corrino, smugglers
TISSUS = dict(at=('a_vert', 'a_nuit', 'a_beige'), co=('k_pourpre', 'k_nuit', 'k_ivoire'), ct=('c_toile', 'c_cuir', 'c_noir'))
COIFFES = ['droite', 'nu', 'arriere', 'nuque', 'droite', 'lunettes', 'capuche', 'travers', 'bandeau']
BARBES = [0, 4, 1, 0, 2, 3, 2]
COUPES_H = ['court', 'raie', 'peigne', 'meche', 'boucle', 'ras', 'moine', 'frange', 'queue', 'rase', 'chignon']
COUPES_F = ['long', 'chignon', 'tresse', 'queue', 'bob', 'natte2', 'frange', 'meche', 'boucle', 'peigne']

def casquette(r, h, p, style, coiffe_maison):
    """the House cap, worn straight, pushed back, askew, with a neck cloth or goggles; or a hood, a band, nothing"""
    b = r.b; c1, c2 = TISSUS[h][0], TISSUS[h][1]
    n = len(r.p)
    if style in ('droite', 'nuque', 'lunettes', 'arriere', 'travers'): coiffe_maison(r, h, p)
    if style in ('arriere', 'travers'):
        rot = (-16, 0, 0) if style == 'arriere' else (0, 0, 11)
        for q in r.p[n:]:
            if q['r'] == (0, 0, 0): q['r'], q['piv'] = rot, (0, -7.6, 0)
    elif style == 'nuque':
        b('head', -4.6, -7.6, 4.3, 9.2, 8.4, .7, c1, (7, 0, 0), (0, -7.6, 4.3)); r.lr('head', -5, -7.4, 1.4, .8, 6.6, 3.4, c1)
    elif style == 'lunettes':
        r.lr('head', -3.9, -10.1, -5.7, 3, 2.1, 1, 'acier'); r.lr('head', -3.3, -9.7, -6, 1.8, 1.3, .5, 'lueur_o' if h == 'ct' else 'lueur_b')
        b('head', -5, -9.2, -4.9, 10, .7, 9.9, 'sombre')
    elif style == 'capuche':
        b('head', -5.1, -9.9, -4.6, 10.2, 2.6, 10.2, c1); r.lr('head', -5.3, -7.4, -4.2, 1.3, 8.2, 9.4, c1); b('head', -5, -7.4, 4.1, 10, 8.6, 1.4, c1)
        b('head', -4.7, -8.9, -5.3, 9.4, 1.4, 1, c2); r.lr('head', -5.4, -7.5, -4.7, 1.1, 7.6, .8, c2)
    elif style == 'bandeau':
        b('head', -4.75, -7.5, -4.75, 9.5, 1.2, 9.5, c1 if h != 'co' else 'k_or'); b('head', 2.4, -7.6, 4.5, 1.4, 4.4, .7, c1, (10, 0, -12))

def extra(r, h, p, n):
    """1 earpiece, 2 scarf around the neck, 3 spectacles, 4 eye patch, 5 scar across the brow"""
    b = r.b; c1, c2 = TISSUS[h][0], TISSUS[h][2]
    if n == 1:
        b('head', -5.4, -5.1, -1, 1.2, 2.6, 2.4, 'sombre'); b('head', -5.3, -3, -4.6, .6, .6, 3.8, 'acier'); b('head', -4.6, -2.8, -5.1, 1.3, .9, .7, 'sombre')
    elif n == 2:
        b('head', -4.8, -.55, -4.9, 9.6, 1.5, 9.7, c2 if h != 'ct' else 'c_cuivre'); b('head', 1, .3, -5.2, 2.2, 2.8, .7, c2 if h != 'ct' else 'c_cuivre')
    elif n == 3:
        for x in (-3.4, .9):
            b('head', x, -4.55, -4.75, 2.5, .35, .3, 'acier'); b('head', x, -2.85, -4.75, 2.5, .35, .3, 'acier')
            b('head', x, -4.3, -4.75, .35, 1.5, .3, 'acier'); b('head', x+2.15, -4.3, -4.75, .35, 1.5, .3, 'acier')
        b('head', -.9, -4.1, -4.9, 1.8, .35, .3, 'acier'); r.lr('head', -4.5, -4.3, -4.6, .5, .35, 3.6, 'acier')
    elif n == 4:
        b('head', .8, -4.5, -4.6, 2.5, 2, .5, 'noir'); b('head', -4.35, -5.3, -4.4, 8.7, .45, .25, 'noir', (0, 0, 7), (0, -5.1, -4.3))
    elif n == 5:
        b('head', -2.7, -6.3, -4.4, .55, 4.4, .3, 'cicat', (0, 0, -28), (-2.4, -4.1, -4.3))

def civil(r, h, v, fem, mode, genre, p, col, hair, coiffe_maison):
    """House heads of the colony: at, co, ct. mode: c cap, d noble, h job hat on the body, n/r/s bare head"""
    enfant = genre == 'e'
    style = COIFFES[v % 9]
    if mode == 'h': style = None                                         # the job hat is part of the body
    elif mode in ('n', 'r', 's') or mode == 'd' and h == 'at':           # bare headed jobs
        style = dict(droite='nu', nuque='nu', lunettes='bandeau', capuche='nu', arriere='nu', travers='nu').get(style, style)
    elif mode == 'd':
        style = dict(nuque='droite', lunettes='travers', capuche='arriere').get(style, style)
    cut = (COUPES_F if fem else COUPES_H)[(v + 3*(v//9)) % (10 if fem else 11)]
    if style == 'capuche' and cut in ('queue', 'chignon'): cut = 'court'
    if mode == 'h' and not fem: cut = ['court', 'ras', 'moine', 'peigne', 'rase'][v % 5]
    hair(r, cut, col, mode != 'h', -6.7, fem)
    if not fem and cut in ('court', 'peigne', 'raie', 'boucle', 'frange', 'meche', 'queue') and v % 3 == 0:
        r.lr('head', -4.55, -5.4, -3.4, .5, 2.6, 1.3, col)                 # side whiskers
    if style: casquette(r, h, p, style, coiffe_maison)
    if not fem and not enfant and genre != 'm': barbe(r, BARBES[(v + v//9) % 7], col)
    e = [0, 0, 1, 2, 0, 3, 5, 0, 4, 2, 1][(v + v//5) % 11]
    if enfant: e = 2 if e == 2 else 0
    elif genre == 'm' and e == 2: e = 1
    extra(r, h, p, e)

# ---------------------------------------------------------------- Harkonnen: bald, no beard; black gear and tattoos
# (gear, second piece, tattoo): written out, so that no two of the 20 look alike
HK = [('', '', 0), ('capuche', '', 1), ('plaque', '', 0), ('lunettes', '', 0), ('filtre', '', 3), ('serre', '', 0), ('oeil', '', 0),
      ('collier', '', 0), ('casque', '', 0), ('calotte', '', 0), ('sutures', '', 0), ('', '', 2), ('capuche', 'filtre', 0),
      ('plaque', 'oeil', 0), ('lunettes', 'calotte', 0), ('filtre', 'plaque', 0), ('serre', 'collier', 4), ('oeil', 'collier', 2),
      ('collier', '', 4), ('casque', 'filtre', 1)]

def tatouage(r, n):
    """1 bar across the brow, 2 lines down the chin, 3 mark under the left eye, 4 stripe over the skull"""
    b = r.b
    if n == 1: b('head', -3.6, -6.6, -4.35, 7.2, .7, .22, 'h_noir')
    elif n == 2:
        b('head', -.35, -1.15, -4.35, .7, 1.25, .22, 'h_noir'); r.lr('head', -1.7, -1.15, -4.35, .5, 1.25, .22, 'h_noir')
    elif n == 3:
        for i in range(3): b('head', 1.2+i*.8, -2.9, -4.35, .4, 1.7-i*.3, .22, 'bordeaux')
    elif n == 4:
        b('head', -.7, -8.4, -4.4, 1.4, .3, 8.6, 'h_noir'); b('head', -.7, -8.2, -4.4, 1.4, 1.8, .22, 'h_noir'); b('head', -.7, -8.2, 4.15, 1.4, 5, .25, 'h_noir')

def greffe(r, g, s):
    """black hardware and hoods of the Harkonnen; s = side, -1 or 1"""
    b = r.b
    def d(x, w): return x if s < 0 else -x-w
    if g == 'capuche':
        b('head', -4.8, -8.9, -4.4, 9.6, 1.6, 9.4, 'h_noir'); r.lr('head', -4.9, -7.4, -3.4, .8, 8.2, 8.2, 'h_noir'); b('head', -4.7, -7.4, 4.1, 9.4, 8.4, .8, 'h_noir')
        b('head', -4.7, -8.9, -4.8, 9.4, 1, .6, 'bordeaux')
    elif g == 'plaque':
        b('head', d(-4.4, 4), -8.6, -4.4, 4, .8, 6, 'h_laque'); b('head', d(-4.6, .8), -8.2, -3.8, .8, 3.2, 4.4, 'h_laque')
        for z in (-3.4, -.8): b('head', d(-3.2, 1), -9.1, z, 1, .7, 1, 'acier')
    elif g == 'lunettes':
        b('head', -4.55, -4.6, -4.5, 9.1, 1.4, 9, 'h_cuir'); r.lr('head', -3.6, -4.9, -5.2, 2.8, 2.2, 1, 'h_noir'); r.lr('head', -3, -4.4, -5.5, 1.6, 1.1, .5, 'lueur_o')
    elif g == 'filtre':
        b('head', -1.6, -2.9, -5.4, 3.2, 1.6, 1.4, 'h_noir'); b('head', d(-4.6, 3), -2.3, -4.9, 3, .6, .6, 'souple'); b('head', d(-4.9, .7), -2.4, -4.6, .7, .8, 6, 'souple')
        b('head', -.5, -2.6, -5.7, 1, .9, .4, 'acier')
    elif g == 'serre':
        b('head', -4.55, -7.3, -4.55, 9.1, 1, 9.1, 'h_laque'); b('head', -1, -7.7, -4.95, 2, 1.8, .6, 'bordeaux')
    elif g == 'oeil':
        b('head', d(-3.5, 2.6), -5, -5.1, 2.6, 2.6, 1, 'h_laque'); b('head', d(-2.9, 1.3), -4.4, -5.45, 1.3, 1.3, .5, 'lueur_r')
        b('head', d(-4.6, 1.3), -4.3, -4.6, 1.3, .9, 3.4, 'h_noir'); b('head', d(-5, .9), -6, -1.6, .9, 3.4, 2.6, 'h_laque')
    elif g == 'collier':
        b('head', -4.7, -.4, -4.7, 9.4, 1.4, 9.4, 'h_coque'); b('head', -4.3, -2.6, 3.4, 8.6, 2.4, 1.6, 'h_coque'); b('head', -1.2, -.2, -5.1, 2.4, 1, .5, 'bordeaux')
    elif g == 'casque':
        b('head', -5.1, -9, -1, 10.2, 1, 2, 'h_noir'); r.lr('head', -5.6, -6.2, -1.6, 1.5, 3.4, 3.2, 'h_noir'); r.lr('head', -5.1, -8.4, -.7, 1, 2.4, 1.4, 'h_noir')
        b('head', d(-5.5, .6), -3.4, -4.8, .6, .6, 3.4, 'acier')
    elif g == 'calotte':
        b('head', -4.45, -8.9, -4.45, 8.9, 2, 8.9, 'h_noir'); b('head', -3, -9.5, -3, 6, .7, 6, 'h_noir')
    elif g == 'sutures':
        b('head', d(-2.6, .5), -8.45, -4.4, .5, .4, 8.4, 'cicat'); b('head', d(-2.6, .5), -8.2, -4.4, .5, 2.6, .22, 'cicat')
        for z in (-3, -1, 1, 3): b('head', d(-3.4, 2.1), -8.55, z, 2.1, .45, .4, 'acier')

def harkonnen(r, v, genre):
    g, g2, t = HK[v % 20]; pieces = [g, g2]
    if genre == 'e': pieces = [('', 'capuche', 'calotte', 'serre', '', 'capuche', '')[v % 7]]; t = 0    # a child wears cloth and a band, no hardware
    if genre == 'm': pieces = ['serre' if x == 'filtre' else x for x in pieces]    # the medic already wears a mask
    if genre == 'g': pieces = ['plaque' if x == 'capuche' else x for x in pieces]  # the big officer stays bare headed
    for i, x in enumerate(pieces): greffe(r, x, (1 if v % 2 else -1) * (-1 if i else 1))
    tatouage(r, t)

# ---------------------------------------------------------------- Fremen of the sietch: the cloth is a layer, so it varies
ENROULES = ['turban', 'capuche', 'foulard', 'calot']
VOILES = ['haut', 'bas', 'croise']

def fremen(r, v, fem, genre, col, hair, p):
    b = r.b; a = p['a']
    t = [p['t'], 'f_brun', 'f_gris', p['t'], 'f_toile', 'f_pierre', 'f_brun'][v % 7]    # the outer cloth is not always the pale one
    forme = ENROULES[v % 4]; voile = VOILES[(v + v//4) % 3]; det = v % 5
    if genre == 'e': voile = 'bas' if v % 2 else 'haut'
    c2 = ['f_gris', 'f_brun', 'f_pierre', 'f_noir', a][(v//4 + v) % 5]
    if forme == 'turban':
        b('head', -4.8, -9.6, -4.7, 9.6, 1.8, 9.8, t, (3, 0, 3)); b('head', -5.1, -8.3, -5, 10.2, 1.5, 10.2, c2, (0, 0, -3))
        r.lr('head', -4.9, -7.4, -4, 1.2, 7.2, 9, t); b('head', -4.6, -7.4, 4, 9.2, 7.8, 1.3, t); b('head', -4.7, -7.6, -5.2, 9.4, 1.1, 1.2, a)
    elif forme == 'capuche':
        b('head', -5.3, -10.2, -5, 10.6, 3, 10.8, t); r.lr('head', -5.5, -7.4, -4.6, 1.4, 9, 9.8, t); b('head', -5.2, -7.4, 4, 10.4, 9.6, 1.8, t)
        b('head', -4.9, -8.6, -5.9, 9.8, 1.4, 1.2, c2); r.lr('head', -5.6, -7.6, -5.4, 1.2, 8.8, 1, c2)
    elif forme == 'foulard':
        b('head', -4.6, -8.8, -4.6, 9.2, 1.4, 9.4, t); b('head', -4.8, -7.7, -4.8, 9.6, .9, 9.6, 'f_noir')
        r.lr('head', -5.2, -6.8, -2.4, .9, 9.4, 6.8, t); b('head', -4.8, -6.8, 4.1, 9.6, 9, .9, t, (4, 0, 0))
        b('head', 1.2, -6.4, 5.1, 2.4, 11, .7, c2, (8, 0, -6))
    else:                                                                   # skull wrap, the hair shows
        hair(r, ['tresse', 'natte2', 'queue', 'long'][(v//4) % 4] if fem else ['peigne', 'boucle', 'court', 'long'][(v//4) % 4], col, False, -6.6, fem)
        b('head', -4.55, -9, -4.5, 9.1, 2.2, 9.2, c2); b('head', -4.75, -7.6, -4.75, 9.5, .9, 9.5, a)
        b('head', -1, -7.4, 4.6, 2, 3.4, .8, c2, (10, 0, 14))
    if voile == 'haut':
        b('head', -4.7, -2.3, -4.8, 9.4, 2.4, 4.6, a); b('head', 2.2, -3.1, -5.2, 2.6, .7, .8, p['m'], (0, 0, 20))
    elif voile == 'croise':
        b('head', -4.75, -2.35, -4.85, 9.5, 2.45, 4.6, c2); b('head', -4.9, -1.9, -5.05, 9.8, .9, 1, t, (0, 0, -9)); b('head', -4.9, -1.3, -5.15, 9.8, .9, 1, a, (0, 0, 9))
    else:                                                                   # veil pulled down around the neck
        b('head', -4.9, -.1, -4.95, 9.8, 1.4, 9.9, a); b('head', -3.4, .8, -5.2, 6.8, 1.4, .8, c2)
        if not fem and genre == 'a': barbe(r, [4, 2, 3, 1, 4, 0, 2][(v//2) % 7], col)
    if genre == 'e': return
    if det == 1:                                                            # catch tube of the stillsuit
        b('head', -.4, -2.9, -5.5, .8, 1.2, .8, 'f_tuyau'); b('head', .2, -2.3, -5.4, 3.6, .55, .55, 'f_tuyau'); b('head', 3.6, -2.3, -5.3, .6, 3.6, .6, 'f_tuyau')
    elif det == 2:                                                          # water marks on the brow
        for x in (-1.3, -.2, .9): b('head', x, -6.5, -4.35, .45, 1.2, .22, 'f_noir')
    elif det == 3:                                                          # copper cord and water rings
        b('head', -4.9, -6.9, -5.3, 9.8, .4, .4, 'c_cuivre'); r.lr('head', -5.4, -6.9, -5, .7, 2.2, .7, 'c_cuivre')
    elif det == 4:
        b('head', 1.4, -3.2, -4.4, .5, 2.6, .28, 'cicat', (0, 0, 38), (1.6, -1.9, -4.3))

def couvre_chef(r, v, teintes):
    """on top of the body cloth of the Fremen and smuggler guards"""
    b = r.b; k = v % 4; c = teintes[v % len(teintes)]
    if k == 0:                                                              # band knotted on one side
        x = -5.9 if v % 8 else 4.7
        b('head', -5.2, -8.4 - .4*(v//4 % 2), -5.2, 10.4, .9, 10.4, teintes[(v//4+2) % len(teintes)]); b('head', x, -8.6, -1, 1.2, 3+v//4, 1.6, teintes[(v//4+2) % len(teintes)])
    elif k == 1:                                                            # hood thrown over the turban
        b('head', -5.5, -10.4, -4.4, 11, 2.8, 10.6, c); r.lr('head', -5.6, -7.8, -3, 1, 8.6, 8.6, c); b('head', -5.2, -7.8, 4.8, 10.4, 9.4, 1.1, c)
    elif k == 2:                                                            # high crest of folded cloth
        b('head', -2.2, -11.4, -4.2, 4.4, 2, 8.8, c); b('head', -1.6, -9.8, 4.6, 3.2, 8, 1, c, (6, 0, 0))
    elif k == 3:                                                            # long ends over the shoulders
        r.lr('head', -5.8, -7, -1.6, 1, 9.6, 3, c); b('head', -5.3, -8.6, -5.3, 10.6, .9, 10.6, c, (0, 0, 7))

# ---------------------------------------------------------------- Bene Gesserit, under the hood of the robe
def soeur(r, v, col):
    b = r.b; k = v % 7; m = v % 3
    if k == 1:                                                              # parted hair on the brow
        b('head', -4.1, -6.8, -4.45, 3.7, 1.3, .35, col); b('head', .4, -6.8, -4.45, 3.7, 1.3, .35, col)
    elif k == 2:                                                            # swept to one side
        b('head', -4.1, -6.9, -4.45, 5.6, 1.1, .35, col); r.b('head', -4.3, -6.3, -4.5, 1.3, 2.4, .4, col)
    elif k == 3:                                                            # violet headband
        b('head', -4.4, -6.4, -4.55, 8.8, 1, .5, 'bg_violet'); b('head', -.55, -6.6, -4.75, 1.1, 1.4, .35, 'bg_argent')
    elif k == 4:                                                            # wimple framing the face
        b('head', -4.3, -6.8, -4.6, 8.6, 1, .5, 'bg_gris'); r.lr('head', -4.6, -7.4, -4.8, 1.2, 7.4, .9, 'bg_gris')
    elif k == 5:                                                            # veil point on the brow
        b('head', -4.3, -6.9, -4.6, 8.6, .9, .5, 'bg_noir'); b('head', -1.6, -6.2, -4.65, 3.2, .8, .45, 'bg_noir'); b('head', -.7, -5.6, -4.7, 1.4, .8, .4, 'bg_noir')
    elif k == 6:                                                            # fine braids across the brow
        b('head', -4.3, -6.85, -4.55, 8.6, .55, .5, col); b('head', -4.3, -6.1, -4.55, 8.6, .55, .5, col)
    if m == 1: r.lr('head', -4.35, -6.6, -4.75, .8, 6.4, .6, col)            # two locks by the cheeks
    elif m == 2: b('head', 3.2 if v % 2 else -4, -6.8, -4.75, .8, 8, .6, col, (0, 0, -5 if v % 2 else 5))
    if v % 5 == 2:                                                          # veil over the lower face
        c = 'bg_violet' if v % 2 else 'bg_noir'
        b('head', -4.4, -2.5, -5.1, 8.8, 3.1, .5, c); b('head', -4.5, -2.8, -5.2, 9, .45, .4, 'bg_argent' if v % 4 == 3 else c)

def yeux_soeur(r, iris):
    """white, iris and pupil: the lit blocks of the robe had neither"""
    r.lr('head', -3.15, -4.95, -4.42, 1.05, .9, .3, 'ivoire'); r.lr('head', -2.1, -4.95, -4.45, 1.05, .9, .33, iris)
    r.lr('head', -1.8, -4.8, -4.52, .45, .55, .1, 'sombre')

# ---------------------------------------------------------------- closed helmets: fittings, then Sardaukar ranks
BANDES = dict(hk=('bordeaux', 'h_arete'), at=('a_clair', 'a_beige'), sa=('sombre', 'or_'), sy=('sy_paille', 'sy_clair'))

def fittings(r, nom, G, v):
    """five crown stripes, four side fittings, three neck pieces: the helmet keeps its shape and its colours"""
    b = r.b; fam = nom[:2]; c, c2 = BANDES[fam]; s = 1 if v % 2 else -1
    y, w, z0, z1 = G['dessus']; X, sy0, sy1, sz0, sz1 = G['cote']; yc, wc = G['cape']
    haut = min(y, yc) - .25
    bande = v % 5; cote = v % 4; bas = v % 3
    if nom == 'sa_bashar' and bande == 1: bande = 2                          # the crest takes the middle
    if bande == 1: b('head', -1.2, haut, -w, 2.4, .9, 2*w, c); b('head', -1.2, haut, w-.3, 2.4, 6.4, .7, c)
    elif bande == 2:
        for x in (-3.3, 1.8): b('head', x, haut, -w, 1.5, .9, 2*w, c); b('head', x, haut, w-.3, 1.5, 4.6, .7, c)
    elif bande == 3: b('head', -w-.45, haut+.1, -1.3, 2*w+.9, .9, 2.6, c); r.lr('head', -w-.45, haut+.8, -1.3, .7, 3.4, 2.6, c)
    elif bande == 4: b('head', 0 if s > 0 else -w-.3, haut, -w-.3, w+.3, .9, 2*w+.6, c)
    if nom in ('sa_tireur', 'sa_bashar'): cote = 0                            # their rank marks sit there
    if cote == 1: r.lr('head', -X-1.5, -5.4, .2, 1.6, 4.6, 2.2, c2 if fam != 'sa' else 'beton'); r.lr('head', -X-1.3, -6, .6, 1.2, .7, 1.4, 'souple')
    elif cote == 2: r.lr('head', -X-1.2, -7.2, -2.4, 1.3, 4.8, 4.8, c)
    elif cote == 3:
        x = X+.1 if s > 0 else -X-1.1
        b('head', x, -8.2, .6, 1, 3, 2, 'souple'); b('head', x+.25, -13, 1.3, .5, 5, .5, 'acier'); b('head', x+.05, -13.6, 1.1, .9, .7, .9, c2)
    if bas == 1: b('head', -wc, -3, wc-.1, 2*wc, 6.4, .8, c, (9, 0, 0), (0, -3, wc)); r.lr('head', -wc-.6, -2.6, 1, .8, 4.2, wc-.6, c)
    elif bas == 2: b('head', -wc-.6, -.6, -wc-.2, 2*wc+1.2, 1.6, 2*wc+1, c2 if fam != 'sa' else 'beton')

def rang(r, nom):
    """Sardaukar ranks readable from a few blocks: trooper (bare), marksman (long sight and aerial), Bashar (gold crest)"""
    b = r.b
    if nom == 'sa_tireur':
        b('head', -4.8, -7.3, -9, 3.4, 3.2, 3.6, 'sombre'); b('head', -4.2, -6.7, -9.5, 2.2, 2, .6, 'lueur_o'); b('head', -5.9, -6.8, -6, 1.2, 2.2, 4.4, 'sombre')
        b('head', 5.1, -9, 1, 1.4, 3.4, 2.4, 'sombre'); b('head', 5.5, -16, 1.8, .6, 7.2, .6, 'acier'); b('head', 5.3, -16.6, 1.6, 1, .8, 1, 'lueur_b')
    elif nom == 'sa_bashar':
        b('head', -.9, -14.2, -4.8, 1.8, 3.8, 9.6, 'or_'); b('head', -.9, -10.8, 4.4, 1.8, 6, 1.6, 'or_')
        b('head', -5, -8.1, -6.4, 10, .9, .6, 'or_'); r.lr('head', -6.6, -12, -.2, 1, 5.4, 3, 'or_'); r.lr('head', -5.8, -7.4, -.2, 1.2, 1.2, 3, 'or_')
