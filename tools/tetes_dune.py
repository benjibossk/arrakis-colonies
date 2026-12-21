"""Calques de tete des habitants des Maisons : NV variantes par Maison et par sexe (coupe x barbe x marque x teinte x coiffe propre a la Maison).
Le relief de corps ({h}_{classe}) reste neutre ; le calque {h}_t{vv}{m|f}_{mode} s'y superpose et Java choisit vv = UUID % NV.
Modes : c = coiffe de Maison (bonnet, diademe, turban, bandeaux), n = tete nue, h = chapeau/casque de classe (cheveux sous le chapeau),
cas = casque ferme (accents seulement), r0/r1 = Benedictine acolyte/Reverende Mere."""
import json, hashlib, io, contextlib, os
from relief_pillards import R, MAT

NV = 20  # nombre de variantes de tete par Maison et par sexe : DOIT etre egal a DunePillards.NV (Java)
MAT.update(hr_noir='15110f', hr_chat='4a3322', hr_brun='6b4a2c', hr_auburn='5a2a1e', hr_roux='9a4a22', hr_miel='c8a468', hr_blond='b89a5e',
  hr_platine='e0dcc8', hr_cendre='7a766c', hr_gris='8c8a86', hr_blanc='d8d4cc', hr_encre='1d2230',
  cicat='a35f55', tatou='27384a', tatou_r='6a2424', ride='6e5040', brul='8a4a40', kohl='1a1612', gemme_r='b01e2a', gemme_b='2a5fb0', gemme_v='2c8a5a',
  bd_rouge='8a2a24', bd_bleu='2c4a78', bd_vert='3a5a3a', bd_ocre='b08a3c', bd_noir='1e1b18', bd_blanc='d0cbb8', bd_pourpre='5a2a6a', bd_sable='a89060',
  f_indigo='2a3a6a', f_ocre='a8793a', f_blanc='d6cfb8', f_gris2='7d786a', f_brun2='5a4430', k_arg='a8aab4')
PAL = dict(
  hk=['hr_noir', 'hr_cendre', 'hr_blanc', 'hr_chat', 'hr_gris', 'hr_auburn', 'hr_noir', 'hr_roux'],
  at=['hr_noir', 'hr_chat', 'hr_brun', 'hr_auburn', 'hr_miel', 'hr_gris', 'hr_noir', 'hr_blond'],
  fr=['hr_noir', 'hr_chat', 'hr_brun', 'hr_gris', 'hr_blanc', 'hr_noir', 'hr_encre', 'hr_auburn'],
  co=['hr_platine', 'hr_miel', 'hr_blond', 'hr_chat', 'hr_noir', 'hr_roux', 'hr_blanc', 'hr_auburn'],
  ct=['hr_noir', 'hr_roux', 'hr_blond', 'hr_chat', 'hr_gris', 'hr_auburn', 'hr_brun', 'hr_miel'],
  bg=['hr_auburn', 'hr_noir', 'hr_miel', 'hr_chat', 'hr_gris', 'hr_roux', 'hr_blanc', 'hr_blond'])
CUTS_M = dict(
  hk=['rase', 'ras', 'court', 'rase', 'peigne', 'moine', 'rase', 'raie', 'crete', 'ras'],
  at=['court', 'peigne', 'raie', 'boucle', 'frange', 'meche', 'queue', 'court', 'chignon', 'tresse'],
  fr=['court', 'peigne', 'queue', 'boucle', 'tresse', 'raie', 'frange', 'chignon', 'meche', 'moine'],
  co=['peigne', 'raie', 'meche', 'long', 'court', 'queue', 'frange', 'boucle', 'chignon', 'peigne'],
  ct=['crete', 'queue', 'boucle', 'tresse', 'court', 'rase', 'meche', 'frange', 'moine', 'long'],
  bg=['court', 'raie', 'peigne', 'frange', 'boucle', 'meche', 'court', 'queue', 'raie', 'frange'])
CUTS_F = ['long', 'chignon', 'tresse', 'natte2', 'bob', 'queue', 'frange', 'boucle', 'raie', 'meche']
BEARDS = [None, 'ombre', None, 'moustache', 'bouc', None, 'courte', 'pointe', None, 'favoris', 'longue', None, 'fourche', 'ombre', None]
BEARDS_BG = [None]
MARKS = [None, 'cicatrice', None, 'tatou', None, 'rides', 'patch', None, 'boucle', 'brulure', None, 'peinture', 'cicatrice2', None]
MARKS_BY = dict(hk=[None, 'tatou', 'cicatrice', None, 'tatou_r', 'cicatrice2', 'rides', None, 'brulure', 'cicatrice'],
  at=[None, 'rides', None, 'cicatrice', None, 'boucle', None, 'rides', 'cicatrice2', None],
  fr=[None, 'peinture', 'rides', None, 'cicatrice', 'rides', None, 'brulure', 'tatou', None],
  co=[None, None, 'cicatrice', None, 'rides', 'boucle', None, 'cicatrice2', None, 'rides'],
  ct=[None, 'patch', 'cicatrice', 'boucle', None, 'tatou', 'cicatrice2', 'brulure', 'peinture', None],
  bg=[None, 'rides', None, None, 'rides', None, None, 'rides', None, None])

def hair(r, cut, col, top, bas, fem):
    """top = cheveux visibles sur le crane ; bas = pieces sous le chapeau (nuque, tempes). bas=y de depart des pieces basses"""
    b = r.b; y0 = bas
    if cut in ('rase', 'ras'):
        if cut == 'ras' and top: b('head', -4.2, -8.4, -4.1, 8.4, .6, 8.4, col)
        return
    if top and cut != 'moine': b('head', -4.4, -8.7, -4.3, 8.8, 2.1, 8.8, col)
    if cut == 'moine':
        b('head', -4.4, -7, .6, 8.8, 2.6, 3.8, col); r.lr('head', -4.5, -7, -3.6, .7, 2.6, 7, col); b('head', -4.3, -7.2, -4.6, 8.6, .8, .8, col)
    elif cut == 'crete':
        b('head', -1, -10.6, -4.2, 2, 2.6, 8.6, col)
    else:
        b('head', -4.4, y0, .6, 8.8, 3, 3.8, col); r.lr('head', -4.5, y0, -3.6, .7, 2.4, 4.4, col)
    if cut == 'peigne':
        b('head', -4.7, y0, 1.4, 9.4, 7-(y0+6.7), 3.5, col)
        if top: b('head', -4, -9.4, -4.7, 8, 1.4, 8, col, (-4, 0, 0))
    elif cut == 'raie':
        if top: b('head', -4.7, -9.3, -4.8, 6.2, 2.3, 8.6, col, (0, 0, -5))
        b('head', -4.7, y0, -4.6, 1.6, 2, 5, col)
    elif cut == 'chignon':
        b('head', -2, y0-.1, 3.6, 4, 4, 3, col)
    elif cut == 'long':
        b('head', -4.6, y0, 3.4, 9.2, 9.8, 1.6, col); r.lr('head', -4.8, y0, -3, 1, 5, 6.6, col)
    elif cut == 'bob':
        b('head', -4.7, y0, 3.2, 9.4, 5.6, 1.8, col); r.lr('head', -4.9, y0, -3.4, 1.1, 5.6, 7.4, col)
    elif cut == 'queue':
        b('head', -1, y0, 3.8, 2, 3, 1.6, col); b('head', -.9, y0+2.6, 4.3, 1.8, 6, 1.5, col, (-8, 0, 0))
    elif cut == 'tresse':
        b('head', -1, y0, 3.6, 2, 12.4, 1.7, col); b('head', -1.3, y0+11.6, 3.6, 2.6, .8, 2, 'cuir')
    elif cut == 'natte2':
        r.lr('head', -4.4, y0, 2.2, 1.7, 11.6, 1.7, col); r.lr('head', -4.5, y0+10.8, 2.1, 1.9, .8, 1.9, 'cuir')
    elif cut == 'boucle':
        for x, z in ((-4.6, -3), (3.6, -3), (-4.6, 1.6), (3.6, 1.6)): b('head', x, y0-.8, z, 1, 2.2, 2.2, col)
        if top:
            for x, z in ((-3.4, -4.4), (-.9, -4.7), (1.7, -4.4), (-2.2, 3.4)): b('head', x, -9.5, z, 2.2, 1.5, 2.2, col)
    elif cut == 'frange':
        if top: b('head', -4.5, -7.3, -4.9, 9, 1.6, .9, col)
        else: b('head', -4.3, y0+.2, -4.5, 8.6, 1.1, .6, col)
    elif cut == 'meche':
        if top: b('head', -4.6, -9.1, -4.8, 4.2, 2.9, 8.8, col, (0, 0, -9)); b('head', -4.4, -7.3, -4.9, 3.2, 3.6, .9, col, (0, 0, -8))
        else: b('head', -4.3, y0+.2, -4.5, 3.2, 3, .8, col, (0, 0, -8))

def barbe(r, kind, col):
    b = r.b
    if kind == 'ombre': b('head', -3.5, -2.8, -4.3, 7, 2.8, .5, col)
    elif kind == 'moustache': b('head', -2.6, -2.9, -4.7, 5.2, 1, .9, col)
    elif kind == 'bouc': b('head', -2.4, -2.9, -4.7, 4.8, .9, .9, col); b('head', -1.2, -1.9, -4.6, 2.4, 2.6, .9, col)
    elif kind == 'courte':
        b('head', -3.6, -3.1, -4.5, 7.2, 3.3, 1, col); r.lr('head', -4.4, -5, -3.2, .7, 3.6, 4, col)
    elif kind == 'longue':
        b('head', -3.6, -3.1, -4.5, 7.2, 3.3, 1, col); r.lr('head', -4.4, -5, -3.2, .7, 3.6, 4, col); b('head', -3, .1, -4.4, 6, 3.6, 1.2, col)
    elif kind == 'pointe': b('head', -2.6, -2.9, -4.7, 5.2, 1, .9, col); b('head', -1.4, -1.9, -4.6, 2.8, 2.2, .9, col); b('head', -.7, .2, -4.5, 1.4, 2.2, .9, col)
    elif kind == 'favoris': r.lr('head', -4.5, -5.6, -3.4, .7, 4.4, 3.4, col); b('head', -2.8, -2.9, -4.7, 5.6, .9, .9, col)
    elif kind == 'fourche': b('head', -2.6, -2.9, -4.7, 5.2, .9, .9, col); r.lr('head', -2.4, -1.9, -4.6, 1.4, 3.6, .9, col)

def marque(r, kind, h):
    b = r.b
    if kind == 'cicatrice': b('head', 1.4, -5.6, -4.4, .5, 3, .4, 'cicat', (0, 0, 12))
    elif kind == 'cicatrice2': b('head', -3, -3.6, -4.4, 2.4, .5, .4, 'cicat', (0, 0, -20)); b('head', -2.4, -4.2, -4.4, .5, 1.6, .4, 'cicat')
    elif kind == 'tatou': b('head', -2.6, -7.3, -4.4, 5.2, .6, .4, 'tatou'); b('head', -.3, -7.3, -4.4, .6, 1.8, .4, 'tatou'); r.lr('head', -3.8, -3.6, -4.4, 1.8, .5, .4, 'tatou')
    elif kind == 'tatou_r': r.lr('head', -3.9, -6.6, -4.4, .6, 3.6, .4, 'tatou_r'); b('head', -.3, -7.4, -4.4, .6, 2.4, .4, 'tatou_r')
    elif kind == 'patch':
        b('head', 1, -5.2, -4.4, 2.6, 2, .4, 'c_noir'); b('head', -4.1, -5.6, -4.3, 8.2, .5, .35, 'c_noir'); b('head', 3.9, -5.7, -3.6, .35, .5, 7.2, 'c_noir')
    elif kind == 'boucle': b('head', -5.4, -2.9, -.3, .5, 1.4, .5, 'or_'); b('head', -5.2, -4, -.3, .5, .7, .5, 'or_')
    elif kind == 'rides': b('head', -3, -6.5, -4.4, 6, .3, .4, 'ride'); b('head', -2.4, -6.0, -4.4, 4.8, .3, .4, 'ride'); r.lr('head', -3.9, -4.2, -4.4, .8, 1.1, .4, 'ride')
    elif kind == 'brulure': b('head', 1.2, -3.8, -4.4, 2.6, 2.6, .4, 'brul'); b('head', 2.4, -5.2, -4.4, 1.4, 1.6, .4, 'brul')
    elif kind == 'peinture': b('head', -4.1, -4.9, -4.4, 8.2, .8, .4, 'kohl'); r.lr('head', -2.8, -3.8, -4.4, .5, 2.4, .4, 'kohl')

# ---------------------------------------------------------------- accents de casque des gardes, calque 'cas'
MAT.update(cr_rouge='a8242a', cr_noir='1a1715', cr_or='c9a13c', cr_vert='2f6a3c', cr_blanc='e2ddd0', cr_bleu='2a4f94', cr_pourpre='5a2a6a', cr_acier='7d828c', cr_ocre='b5833a', cr_orange='d07a2a')
CR = dict(hk=['cr_rouge', 'cr_noir', 'cr_acier', 'cr_ocre', 'cr_rouge', 'cr_noir', 'cr_or', 'cr_acier'],
  at=['cr_vert', 'cr_blanc', 'cr_or', 'cr_rouge', 'cr_vert', 'cr_bleu', 'cr_blanc', 'cr_or'],
  co=['cr_rouge', 'cr_or', 'cr_noir', 'cr_pourpre', 'cr_blanc', 'cr_rouge', 'cr_or', 'cr_acier'],
  ct=['cr_rouge', 'cr_bleu', 'cr_vert', 'cr_orange', 'cr_noir', 'cr_or', 'cr_blanc', 'cr_ocre'],
  fr=['bd_rouge', 'bd_bleu', 'bd_ocre', 'bd_noir', 'bd_blanc', 'bd_vert', 'bd_sable', 'bd_pourpre'])
def accents_casque(r, h, v, fem):
    """Variantes visibles sur un casque ferme : cimier, plumet, bandeau, ornements d'oreille, selon la Maison. Posees par-dessus le casque du corps."""
    b = r.b; pal = CR[h]; c1 = pal[(v*3+v//8) % 8]; c2 = pal[(v*5+3) % 8]
    if c2 == c1: c2 = pal[(v*5+4) % 8]
    if h == 'fr':  # turban : bandes de tissu, pan qui retombe, pas de cimier
        st = v % 5
        if st in (0, 1, 2): b('head', -5.2, -8.9+(st*.5), -5.2, 10.4, .9, 10.4, c1, (0, 0, 0))
        if st in (1, 3): b('head', -5.3, -7.3, -5.3, 10.6, .7, 10.6, c2)
        if st in (2, 4, 3): b('head', 3.2, -8.4, 3.6, 1.8, 7+(v % 3)*1.5, 1.2, c1); b('head', 3.4, -1.4+(v % 3)*1.5, 3.7, 1.4, 2.2, .9, c2)
        if v % 4 == 1: r.lr('head', -5.6, -6.0, -1.4, .7, 1.6, 2.2, 'c_cuivre')
        return
    cr = v % 7
    if cr == 1: b('head', -.7, -11.0, -4.2, 1.4, 1.8, 8.6, c1)                                   # cimier bas
    elif cr == 2: b('head', -.7, -12.4, -3.2, 1.4, 3.2, 6.6, c1); b('head', -.4, -12.8, -2.4, .8, .8, 5, c2)   # cimier haut
    elif cr == 3: b('head', -.9, -11.0, 1, 1.8, 2.2, 4.4, c1); b('head', -.9, -9.2, 4.4, 1.8, 6.6, 1.4, c1)  # plumet arriere
    elif cr == 4: r.lr('head', -5.9, -11.2, -.8, 1.2, 3.2, 1.6, c1); r.lr('head', -6.4, -8.6, -.4, 1.2, 4.2, 1.2, c1)  # plumets lateraux
    elif cr == 5: b('head', -1.2, -10.7, -4.8, 2.4, 1.0, 9.6, c1); b('head', -.5, -11.7, -4.0, 1, 1, 8, c2)  # bande de cimier
    elif cr == 6: b('head', -4.9, -10.6, -4.8, 9.8, .8, 1.4, c1); b('head', -4.3, -11.4, -4.5, 8.6, .8, 1, c2)  # frontal orne
    if v % 3 == 1: r.lr('head', -5.8, -5.4, -1.4, .9, 2.4, 2.4, c2)                               # ornement d'oreille
    if v % 4 == 2: b('head', -4.8, -9.0, -5.7, 9.6, .9, .9, c2)                                   # filet de front
    if v % 5 == 3: r.lr('head', -5.8, -9.4, -3, .8, .7, 6, c1)                                    # liseré lateral

# ---------------------------------------------------------------- coiffes de Maison, calque 'c'

BONNETS_AT = ['a_vert', 'a_nuit', 'a_beige', 'a_vert', 'a_blanc', 'a_gris', 'a_clair', 'a_vert']
def coiffe_maison(r, h, v, p, hc):
    b = r.b
    if h == 'at':
        m = BONNETS_AT[v % len(BONNETS_AT)]
        if v % 7 == 6: return  # tete nue (officier en civil) : voir cheveux
        b('head', -4.8, -9.6, -4.7, 9.6, 2, 9.4, m); b('head', -4.4, -8, -6.4, 8.8, .8, 2.4, p['s'])
        b('head', -1, -9.4, -5.2, 2, 1.8, 1, ('a_laiton', 'a_gris', 'k_or')[v % 3])
    elif h == 'co':
        m = ('k_or', 'k_arg', 'k_pourpre', 'k_or', 'or_', 'k_arg')[v % 6]
        b('head', -4.7, -7.8, -4.7, 9.4, 1.1, 9.4, m); b('head', -1, -9.2, -5, 2, 2.4, 1, ('gemme_r', 'gemme_b', 'gemme_v', 'k_or')[v % 4] if v % 3 == 0 else m)
        if v % 4 == 1: r.lr('head', -3.4, -9, -4.7, 1, 1.2, 1, m)
    elif h == 'ct':
        m = BANDS_CT[v % len(BANDS_CT)]
        b('head', -4.7, -8, -4.7, 9.4, 1.8, 9.4, m)
        if v % 3 != 2: b('head', -4.6, -9.2, -4.4, 9.2, 1.6, 9, BANDS_CT[(v+3) % len(BANDS_CT)])
        b('head', 1.2, -6.6, 4.2, 2, 4.4, .8, m, (14, 0, -10))
BANDS_CT = ['c_cuivre', 'bd_rouge', 'c_toile', 'bd_bleu', 'c_cuir', 'bd_ocre', 'bd_vert', 'c_noir', 'bd_sable']
def enrobage_fr(r, v, p):
    """turban fremen : teinte propre a la variante (coque legerement plus grande que le turban de base)"""
    t = ('f_toile', 'f_indigo', 'f_blanc', 'f_brun2', 'f_ocre', 'f_gris2', 'f_sable', 'f_toile')[v % 8]
    if t == 'f_toile': return
    g = .22; b = r.b
    b('head', -4.9-g, -9-g/2, -4.4-g, 9.8+2*g, 2+g, 9.6+2*g, t); b('head', -4.9-g, -7.4, -4-g, 1.2+g, 7.2, 9+2*g, t); b('head', 3.7, -7.4, -4-g, 1.2+g, 7.2, 9+2*g, t)
    b('head', -4.6-g, -7.4, 4+g, 9.2+2*g, 7.8, 1.3, t)

def mode_de(h, c):
    if h == 'bg': return 'r1' if c in ('noble', 'savant') else 'r0'
    if c in ('garde', 'tireur'): return 'cas'
    if h == 'fr': return 'c'
    if c in ('civil',): return 'c'
    if c in ('ouvrier', 'fermier', 'cuisine'): return 'h'
    if c == 'noble': return 'n' if h == 'at' else 'c'
    return 'n'

def tete_var(h, v, fem, mode, p):
    sx = 'f' if fem else 'm'; r = R(f'{h}_t{v:02d}{sx}_{mode}')
    pal = PAL[h]; col = pal[(v*3+v//len(pal)) % len(pal)] if not fem else pal[(v*5+2+v//len(pal)) % len(pal)]
    cuts = CUTS_F if fem else CUTS_M[h]
    cut = cuts[(v+(2 if fem else 0)) % len(cuts)]
    beard = None if (fem or h == 'bg') else BEARDS[(v*4+1) % len(BEARDS)]
    mk = MARKS_BY[h][(v*3+(1 if fem else 0)+v//10) % len(MARKS_BY[h])]
    if h == 'hk' and fem and mk in ('tatou_r',): mk = 'cicatrice'
    if mode in ('c', 'h', 'r0', 'r1'): bas = -6.7
    else: bas = -6.7
    if mode == 'n': hair(r, cut, col, True, bas, fem)
    elif mode == 'c':
        if h == 'hk': hair(r, cut, col, True, bas, fem)
        elif h == 'fr':
            enrobage_fr(r, v, p)
            # sous le turban : meches, natte et barbe visibles
            if fem: hair(r, ('tresse', 'natte2', 'long', 'queue', 'bob')[v % 5], col, False, -2.2, fem)
            elif cut in ('tresse', 'queue', 'long', 'natte2'): hair(r, cut, col, False, -2.2, fem)
            r.b('head', -4.9, -4.7, -4.9, 9.8, 1, 1, col) if (v % 3 == 0 and not fem) else None
        else:
            with_cap = not (h == 'at' and v % 7 == 6)
            hair(r, cut, col, not with_cap, bas, fem)
            coiffe_maison(r, h, v, p, col)
    elif mode == 'h': hair(r, cut, col, False, bas, fem)
    elif mode == 'cas':
        accents_casque(r, h, v, fem)
        if cut in ('tresse', 'queue', 'long', 'natte2', 'chignon') or fem: hair(r, cut if cut in ('tresse', 'queue', 'natte2', 'chignon') else 'queue', col, False, -4.2, fem)
    elif mode in ('r0', 'r1'):
        frange = ('frange', 'raie', 'meche', 'court', 'boucle')[v % 5]
        r.b('head', -4.1, -7.2, -4.9, 8.2, 1 if v % 3 else 1.6, .7, col) if (mode == 'r0' and v % 4 != 3) else None
        if mode == 'r1': r.b('head', -4.1, -8.1, -4.9, 8.2, 1.2, .7, col) if v % 3 else None
        r.b('head', -.6, -8.9 if mode == 'r1' else -8.4, -5.5, 1.2, 1.2, .5, ('gemme_r', 'gemme_b', 'gemme_v', 'bg_argent', 'bg_or')[v % 5]) if v % 2 == 0 else None
        if v % 5 == 1: r.b('head', -4.7, -8.6, -5.95, 9.4, 1.0, 1.5, ('bg_violet', 'bg_or', 'bg_argent', 'bg_gris')[v % 4])
        if mode == 'r0' and v % 3 == 1: r.b('head', -4.7, -3.7, -5.3, 9.4, .5, 1.1, ('bg_or', 'bg_argent', 'gemme_b')[v % 3])
    if beard and mode in ('n', 'c', 'h') and not (mode == 'c' and h == 'fr' and beard in ('ombre', 'moustache', 'bouc', 'courte', 'favoris', 'fourche', 'longue', 'pointe') and False):
        if mode == 'c' and h == 'fr':
            if beard in ('bouc', 'pointe', 'longue', 'fourche'): r.b('head', -1.6, -.1, -4.4, 3.2, 2.6+(v % 3), 1.2, col)
        else: barbe(r, beard, col)
    if mk and mode in ('n', 'c', 'h', 'r0', 'r1') and not (mode == 'c' and h == 'fr' and mk in ('patch', 'brulure')):
        if mode == 'c' and h == 'fr' and mk in ('cicatrice', 'cicatrice2', 'tatou', 'tatou_r'): mk = 'rides' if mk != 'tatou' else 'peinture'
        marque(r, mk, h)
    if mode == 'cas' and mk == 'boucle': marque(r, mk, h)
    return r

def signature(r): return hashlib.md5(json.dumps(r.p, sort_keys=True, default=str).encode()).hexdigest()

def ecrire_tetes(P, MAISONS, CL, reliefs, assertion=True):
    """genere tous les calques ; renvoie le manifeste (ecrit dans relief/_tetes.json). Les doublons exacts partagent le meme fichier."""
    man = dict(nv=NV, modes={}, tetes={})
    ecrits = {}
    for h in MAISONS:
        for c in CL: man['modes'][f'{h}_{c}'] = mode_de(h, c)
        for mode in sorted({mode_de(h, c) for c in CL}):
            for fem in (False, True):
                vus = {}
                for v in range(NV):
                    r = tete_var(h, v, fem, mode, P[h])
                    s = signature(r) if r.p else 'vide'
                    if s in vus: man['tetes'][r.nom] = vus[s]; continue
                    vus[s] = r.nom
                    if not r.p: man['tetes'][r.nom] = ''; vus[s] = ''; continue
                    with contextlib.redirect_stdout(io.StringIO()): r.ecrit(reliefs)
                    man['tetes'][r.nom] = r.nom
                dist = len({x for k, x in man['tetes'].items() if k.startswith(f'{h}_t') and k.endswith(('m' if not fem else 'f')+'_'+mode)})
                print(f'{h} {mode} {"f" if fem else "m"}: {len(vus)} tetes distinctes sur {NV}')
                if assertion and mode in ('n', 'c') and len(vus) < NV-2: raise SystemExit(f'trop de doublons {h} {mode} {fem}')
    for d in reliefs: json.dump(man, open(d+'/relief/_tetes.json', 'w'), indent=0)
    return man
