"""What varies on the head of a House inhabitant besides the face of tetes_dune (tickets #44, #4), within the style of
the House pictures (docs/curseforge/img/house_*.jpg): haircuts and hair shades, a rare scar, the Harkonnen skull and
bony ridge, the folds of the Fremen cloth, the sisters' hair and irises; on closed helmets, fittings and Sardaukar ranks.
No beard, tattoo, jewel, nor headgear beyond the one of the job.
Head bone: x -4..4, y -8 (top)..0 (chin), z -4 (front)..4. Eyes on y -4..-3 (-5..-4 for the sisters)."""

COUPES_H = [None, 'court', 'raie', 'peigne', 'boucle', 'meche', 'ras', 'moine', 'frange', 'queue', 'chignon', 'rase']   # None = cut of the job
COUPES_F = ['long', 'chignon', 'tresse', 'queue', 'bob', 'natte2', 'frange', 'meche', 'boucle', 'peigne']
RARE = (7, 16)      # the two variants that carry a scar

def balafre(r):
    r.b('head', 1.4, -6.9, -4.6, .5, 2.6, .28, 'cicat', (0, 0, 38), (1.6, -5.6, -4.5))

def civil(r, h, v, fem, mode, genre, p, col, hair, coupe, coiffe_maison):
    """Atreides, Corrino, smugglers: the headgear of the job does not change, the haircut does"""
    coiffe = mode == 'c' or mode == 'd' and h != 'at'
    top = not (coiffe and h != 'co')       # a full cap (not the Corrino circlet) hides the hair on top: nothing pokes through
    ring = lambda c: {'meche': 'bob' if fem else 'court'}.get(c, c) if coiffe and h == 'co' else c    # no forelock over the circlet
    if fem: hair(r, ring(COUPES_F[(v + v//10) % len(COUPES_F)]), col, top and mode != 'h', -6.7, True)
    elif mode == 'h': hair(r, COUPES_H[v % len(COUPES_H)] or 'court', col, False, -6.7, False)
    else:
        cut = ring(COUPES_H[v % len(COUPES_H)])
        if cut: hair(r, cut, col, top, -6.7, False)
        elif top: coupe(r, dict(d=1, r=2, s=3).get(mode, 0), col)
        else: hair(r, 'court', col, False, -6.7, False)
    if coiffe: coiffe_maison(r, h, p)
    if v in RARE and genre != 'e': balafre(r)

# ---------------------------------------------------------------- Harkonnen: bald; the skull and the bony ridge vary
def harkonnen(r, v, genre, os_, ombre):
    """os_ = the skin of the face, ombre = the same, darker. Five crowns by four sides: 20 skulls."""
    b = r.b; k = v % 5; m = v % 4
    if k == 1:                                                              # ridge from brow to nape
        b('head', -.8, -8.8, -4.25, 1.6, .9, 8.5, os_, bord=ombre)
    elif k == 2:                                                            # two ridges
        r.lr('head', -2.8, -8.65, -3.9, 1.3, .75, 7.8, os_, bord=ombre)
    elif k == 3:                                                            # ridge from temple to temple
        b('head', -4.35, -8.8, -1, 8.7, .9, 2, os_, bord=ombre); r.lr('head', -4.55, -8.1, -1, .6, 2.4, 2, os_, bord=ombre)
    elif k == 4:                                                            # high dome
        b('head', -3.4, -9.2, -3.2, 6.8, 1.3, 6.8, os_, bord=ombre); b('head', -2.2, -10, -1.8, 4.4, .9, 4.4, os_, bord=ombre)
    if m == 1: r.lr('head', -4.75, -6.9, -3.4, .85, 2.2, 2.6, os_, bord=ombre)    # knobs at the temples
    elif m == 2: b('head', -2.8, -8.2, 3.6, 5.6, 2.2, 1.2, os_, bord=ombre)       # swollen back of the skull
    elif m == 3:                                                            # heavy bone above the brow, split
        r.lr('head', -3.7, -7.7, -4.6, 3.2, 1, .8, os_, bord=ombre); b('head', -.25, -8, -4.35, .5, 2, .3, ombre)
    if v in RARE and genre != 'e': balafre(r)

# ---------------------------------------------------------------- Fremen: folds of the turban, in the cloth of the House
def plis(r, v, haut, c):
    """haut = top of the turban; c = accent cloth of this variant"""
    b = r.b; k = v % 4; s = 1 if (v//4) % 2 else -1
    if k == 1:                                                              # thick roll on one side
        b('head', 1.4 if s > 0 else -4.9, haut-1, -4.3, 3.5, 1.3, 8.8, 'f_toile' if v % 8 < 4 else c, (0, 0, 7*s))
    elif k == 2:                                                            # two rolls across the top
        b('head', -5, haut-.8, -3.6, 10, 1, 2.6, 'f_toile', (0, -8*s, 0)); b('head', -5, haut-1.1, .8, 10, 1.3, 2.8, c, (0, 8*s, 0))
    elif k == 3:                                                            # loose end of the cloth behind one shoulder
        x = 2 if s > 0 else -4.6
        b('head', x, -7.6, 5, 2.6, 8.6+(v//8), .8, c, (8, 0, -5*s)); b('head', x-.2, haut-.6, 2.6, 3, 1.4, 3, c)

# ---------------------------------------------------------------- Bene Gesserit, under the hood of the robe
def soeur(r, v, col):
    """the hood and veil stay those of the robe: only the hair under them varies"""
    b = r.b; k = v % 7; m = v % 3
    if k == 1:                                                              # parted hair on the brow
        b('head', -4.1, -6.8, -4.45, 3.7, 1.3, .35, col); b('head', .4, -6.8, -4.45, 3.7, 1.3, .35, col)
    elif k == 2:                                                            # swept to one side
        b('head', -4.1, -6.9, -4.45, 5.6, 1.1, .35, col); r.b('head', -4.3, -6.3, -4.5, 1.3, 2.4, .4, col)
    elif k == 3:                                                            # off-centre parting
        b('head', -4.1, -6.8, -4.45, 2.2, 1.3, .35, col); b('head', -1.3, -6.8, -4.45, 5.4, .8, .35, col)
    elif k == 4:                                                            # hair low on the temples
        r.lr('head', -4.4, -6.9, -4.55, 2, 2.6, .45, col)
    elif k == 5:                                                            # point of hair on the brow
        b('head', -4.1, -6.9, -4.45, 8.2, .7, .35, col); b('head', -.8, -6.3, -4.5, 1.6, .8, .35, col)
    elif k == 6:                                                            # fine braids across the brow
        b('head', -4.3, -6.85, -4.55, 8.6, .55, .5, col); b('head', -4.3, -6.1, -4.55, 8.6, .55, .5, col)
    if m == 1: r.lr('head', -4.35, -6.6, -4.75, .8, 6.4, .6, col)            # two locks by the cheeks
    elif m == 2: b('head', 3.2 if v % 2 else -4, -6.8, -4.75, .8, 8, .6, col, (0, 0, -5 if v % 2 else 5))

def yeux_soeur(r, iris):
    """white, iris and pupil: the lit blocks of the robe had neither"""
    r.lr('head', -3.15, -4.95, -4.42, 1.05, .9, .3, 'ivoire'); r.lr('head', -2.1, -4.95, -4.45, 1.05, .9, .33, iris)
    r.lr('head', -1.8, -4.8, -4.52, .45, .55, .1, 'sombre')

# ---------------------------------------------------------------- closed helmets: fittings, then Sardaukar ranks
BANDES = dict(hk=('bordeaux', 'h_arete'), at=('a_clair', 'a_beige'), sa=('sombre', 'or_'), sy=('sy_paille', 'sy_clair'))

def fittings(r, nom, G, v):
    """five crown stripes, four side fittings, three neck pieces: the helmet keeps its shape and its colours"""
    b = r.b; fam = nom[:2]; c, c2 = BANDES[fam]; s = 1 if v % 2 else -1
    y, w, z0, z1 = G['dessus'] or (0, 0, 0, 0); X, sy0, sy1, sz0, sz1 = G['cote']; yc, wc = G['cape']
    haut = min(y, yc) - .25
    bande = v % 5 if G['dessus'] else 0; cote = v % 4; bas = v % 3  # the wide hat hides the crown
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
