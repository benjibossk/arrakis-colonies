"""Head layers of the House inhabitants and raiders. The reference head is the one of the House pictures (docs/curseforge/img/house_*.jpg):
one haircut and one headgear per job, House colours only. The traits that tell 20 people apart (beards, tattoos, gear, wraps, helmet
fittings) are in tools/tetes_traits.py.
Bodies ({h}_{class}, barbarian...) are neutral. Java draws the layers of variant v = UUID % NV on top, listed in relief/_tetes.json:
  face    {h}_v{kind}{vv}{m|f}  complexion, brows, eyes, nose, ears, jaw, wrinkles, scars (kinds: a adult, m medic with a mask, e child, g big Harkonnen officer)
  hair    {h}_t{vv}{m|f}_{mode} hair and House cap. Modes: c = House cap, d = noble, n = bare head, r = parting, s = scholar, h = hair under a job hat,
                                cas = helmet (women's strands only), r0/r1 = Bene Gesserit acolyte / Reverend Mother
  wear    {helmet}_u{vv}        closed helmets and turbans: scratches, plates, dead lenses, dust, notches, folds"""
import json, hashlib, io, contextlib, os, glob, re, math
from relief_pillards import R, MAT
import tetes_traits as T_

NV = 20  # nombre de variantes de tete par Maison et par sexe : DOIT etre egal a DunePillards.NB_TETES (Java)
MAT.update(cheveu='2e211a', hr_noir='15110f', hr_chat='4a3322', hr_brun='5c4028', hr_auburn='47271b', hr_gris='8c8a86',
  cicat='a35f55')
TEINTES = ['cheveu', 'hr_chat', 'cheveu', 'hr_noir', 'cheveu', 'hr_brun', 'cheveu', 'hr_auburn', 'cheveu', 'hr_gris']
CUTS_F = ['long', 'chignon', 'tresse', 'queue', 'bob']

def coupe(r, n, col):
    """coupes d'origine des hommes : 0 courte, 1 noble, 2 raie, 3 savant"""
    b = r.b
    b('head', -4.4, -8.7, -4.3, 8.8, 2.1, 8.8, col); b('head', -4.4, -6.7, .6, 8.8, 4, 3.8, col)
    if n == 1: b('head', -4.7, -7, 1.4, 9.4, 7, 3.5, col); b('head', -4, -9.4, -4.7, 8, 1.4, 8, col, (-4, 0, 0))
    elif n == 2: b('head', -4.7, -9.3, -4.8, 6.2, 2.3, 8.6, col, (0, 0, -5)); b('head', -4.7, -7.4, -4.6, 1.6, 2, 5, col)
    elif n == 3: b('head', -2, -9.4, 3.6, 4, 4, 3, col); r.lr('head', -4.8, -7.6, -3.4, 1, 3.6, 5, col)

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
        if top: b('head', -4.6, -9.1, -4.8, 4.2, 2.9, 8.8, col, (0, 0, -9)); b('head', -4.4, -7.3, -4.9, 3.2, 2.1, .9, col, (0, 0, -8))
        else: b('head', -4.3, y0+.2, -4.5, 3.2, 1.9, .8, col, (0, 0, -8))

def coiffe_maison(r, h, p):
    b = r.b
    if h == 'at':
        b('head', -4.8, -9.6, -4.7, 9.6, 2, 9.4, p['a']); b('head', -4.4, -8, -6.4, 8.8, .8, 2.4, p['s']); b('head', -1, -9.4, -5.2, 2, 1.8, 1, p['c'])
    elif h == 'co': b('head', -4.7, -7.8, -4.7, 9.4, 1.1, 9.4, p['c']); b('head', -1, -9.2, -5, 2, 2.4, 1, p['c'])
    elif h == 'ct':
        b('head', -4.7, -8, -4.7, 9.4, 1.8, 9.4, p['c']); b('head', -4.6, -9.2, -4.4, 9.2, 1.6, 9, p['b']); b('head', 1.2, -6.6, 4.2, 2, 4.4, .8, p['c'], (14, 0, -10))

def mode_de(h, c):
    if h == 'bg': return 'r1' if c in ('noble', 'savant') else 'r0'
    if c in ('garde', 'tireur'): return 'cas'
    if h in ('fr', 'hk') or c == 'civil': return 'c'
    if c in ('ouvrier', 'fermier', 'cuisine'): return 'h'
    return dict(noble='d', savant='s', technicien='r', courrier='r').get(c, 'n')

def tete_var(h, v, fem, mode, p, genre='a'):
    """hair, House cap and skull of variant v (tools/tetes_traits.py)"""
    r = R(f"{h}_t{v:02d}{'f' if fem else 'm'}_{mode}{genre}")
    col = TEINTES[(v + v//10) % len(TEINTES)]
    if h == 'hk':
        if mode != 'cas':                           # same skin as the face of the variant
            peau = PEAUX[h][(VISAGES[v][0] + bool(fem)) % 6]
            T_.harkonnen(r, v, genre, m_(peau), m_(teinte_(peau, .84)))
    elif h == 'bg': T_.soeur(r, v, col)
    elif mode == 'cas' or h == 'fr':                # casque ou turban du corps : seules les meches des femmes depassent
        if fem and v % 2: hair(r, ['tresse', 'queue', 'natte2', 'long'][v//2 % 4] if mode != 'cas' else 'tresse' if v % 4 == 1 else 'queue', col, False, -4.2 if mode == 'cas' else -2.2, True)
        if v in T_.RARE and genre != 'e' and mode != 'cas': T_.balafre(r)
    else: T_.civil(r, h, v, fem, mode, genre, p, col, hair, coupe, coiffe_maison)
    return r

# ---------------------------------------------------------------- faces
def m_(h):
    """a colour used as a material"""
    MAT.setdefault(h, h); return h
def teinte_(c, k, vers=None, a=0):
    """darker or lighter hex colour, optionally mixed with another one"""
    t = [int(c[i:i+2], 16) for i in (0, 2, 4)]
    if vers: t = [x*(1-a)+int(vers[i:i+2], 16)*a for x, i in zip(t, (0, 2, 4))]
    return ''.join(f'{max(0, min(255, int(x*k))):02x}' for x in t)

PEAUX = dict(hk=['d9cfc6', 'bdb9b8', 'dcc9ae', 'cbb0a6', 'b2bac0', 'e2dbd3'], fr=['a87a50', '7c5538', 'c39a70', '5e3f2b', '94643f', 'b58456'],
  at=['d6ab8a', 'b98a63', 'e6c8ac', '8a5e40', 'cf9c7c', '6b472f'], bg=['e2c8b2', 'c79c7a', 'efdccc', '946a4c', 'd8b09a', '6c4731'])
PEAUX['co'] = PEAUX['ct'] = PEAUX['at']
IRIS = dict(hk=['28222a', '6d7f8c', '3b2f2a', '8c8f86'], fr=['1e58c8', '2f74dc', '1a48a8', '3b86e6'], at=['3e2c1e', '5b6f4a', '4a6480', '5c4630'])
# 20 faces: tone, brow, eyes, nose, ears, jaw, mouth, mark. Two neighbours never share more than two features.
#   brow  0 none 1 thin 2 thick 3 joined 4 slanted in 5 slanted out 6 one broken
#   eyes  0 plain 1 bags 2 hollow 3 half closed 4 pale blind eye 5 wide
#   nose  0 small 1 straight 2 broad 3 long 4 aquiline 5 crooked 6 flat
#   ears  0 small 1 plain 2 sticking out 3 torn left
#   jaw   0 none 1 chin 2 jowls 3 pointed 4 cheekbones 5 square
#   mouth 0 short 1 wide 2 turned down 3 lips 4 crooked
VISAGES = [
  (0, 2, 0, 1, 1, 5, 1, None),       (1, 1, 2, 4, 2, 3, 0, 'joue'),    (2, 4, 1, 2, 3, 2, 2, None),      (3, 5, 3, 6, 0, 4, 3, 'mal_rase'),
  (4, 6, 4, 5, 1, 5, 4, 'oeil'),     (5, 0, 0, 3, 2, 1, 0, 'taches'),  (3, 3, 2, 2, 1, 2, 1, 'front'),   (1, 2, 5, 0, 0, 0, 3, None),
  (0, 1, 1, 5, 3, 3, 4, 'levre'),    (2, 5, 3, 4, 2, 4, 2, 'rides'),   (4, 2, 0, 6, 1, 1, 1, 'mal_rase'), (5, 4, 2, 1, 0, 5, 2, 'brulure'),
  (1, 3, 1, 3, 2, 0, 0, 'mal_rase'), (0, 5, 5, 2, 0, 3, 3, 'taches'),  (3, 1, 0, 4, 3, 5, 4, 'balafre'), (2, 2, 2, 0, 1, 2, 0, 'front'),
  (5, 6, 3, 5, 2, 1, 1, 'joue'),     (4, 4, 5, 3, 0, 3, 2, None),      (1, 0, 1, 2, 1, 2, 2, 'rides'),   (0, 4, 4, 6, 3, 1, 3, 'brulure')]
# bald skulls of the Harkonnen: 0 smooth 1 crown 2 ridge 3 back of the head 4 scar on the scalp 5 neck folds 6 stitched
CRANES = [0, 2, 5, 4, 1, 3, 6, 0, 2, 5, 1, 4, 3, 0, 6, 5, 2, 1, 5, 3]

def visage(h, v, fem, genre='a'):
    """face of variant v: a painted skin shell on the 8x8x8 head, then the relief of the features"""
    r = R(f"{h}_v{genre}{v:02d}{'f' if fem else 'm'}")
    tone, sour, oeil, nez, oreille, mach, bouche, marque = VISAGES[v]
    enfant = genre == 'e'; masque = genre == 'm'; chauve = h == 'hk'; voile = h == 'fr'
    if enfant: marque = 'taches' if marque in ('taches', 'mal_rase', 'brulure') else None; oeil = oeil if oeil in (0, 5) else 0; mach = 4 if mach == 4 else 0; sour = min(sour, 1); nez = 0 if nez in (4, 5) else nez
    if fem: marque = None if marque == 'mal_rase' else marque; sour = {2: 5, 3: 1}.get(sour, sour) if not chauve else sour; mach = {2: 4, 5: 1}.get(mach, mach); nez = {2: 6}.get(nez, nez); tone = (tone+1) % 6
    peau = PEAUX[h][tone]; ombre = teinte_(peau, .8); creux = teinte_(peau, .62, '3a2830', .18); clair = teinte_(peau, 1.1); rouge = teinte_(peau, .92, 'b0483a', .28)
    col = MAT[TEINTES[(v + v//10) % len(TEINTES)]]
    poil = teinte_(peau, .7) if chauve else col
    iris = IRIS.get(h, IRIS['at'])[(v*3+v//4) % 4]; blanc = '6f9fe6' if h == 'fr' else 'e6e0d8'
    f = [[peau]*8 for _ in range(8)]
    # base shading: temples, sides of the nose, under the lip
    for y in (3, 4, 5): f[y][0] = f[y][7] = teinte_(peau, .92)
    f[5][2] = f[5][5] = teinte_(peau, .96); f[7] = [teinte_(peau, .9)]*8
    if chauve and not fem:   # sunken Harkonnen cheeks, more or less deep
        if v % 3 != 1: f[5][0] = f[5][7] = f[6][0] = f[6][7] = f[6][1] = f[6][6] = ombre
    # eyes
    rang = {2: creux, 1: teinte_(peau, .86)}.get(oeil, teinte_(peau, .94))
    for x in (1, 2, 5, 6): f[3][x] = rang
    if oeil in (1, 2):
        for x in (1, 2, 5, 6): f[5][x] = creux if oeil == 2 else ombre
    if oeil == 2: f[4][0] = f[4][7] = creux
    acolyte = h == 'bg'
    if acolyte:                                  # the sisters' eyes sit one row higher, above the veil
        for x in (1, 2, 5, 6): f[4][x] = creux; f[3][x] = peau
        f[3][1] = f[3][6] = blanc; f[3][2] = f[3][5] = iris
        for x in (1, 2, 5, 6): f[2][x] = rang
    else:
        f[4][1] = f[4][6] = blanc; f[4][2] = f[4][5] = iris
        if oeil == 4: f[4][5] = 'c9cdd0'; f[4][6] = 'dad6d0'
        if oeil == 5: f[3][2] = f[3][5] = blanc
    # painted brows (the relief comes later)
    if not chauve and sour:
        for x in {1: (1, 2, 5, 6), 2: (1, 2, 5, 6), 3: (1, 2, 3, 4, 5, 6), 4: (2, 5), 5: (1, 6), 6: (1, 2, 6)}[sour]: f[3 if oeil != 5 else 2][x] = col
    # mouth
    levre = teinte_(peau, .7, '7a3236', .3 if not chauve else .12)
    if not (masque or voile):
        for x, y in {0: ((3, 6), (4, 6)), 1: ((2, 6), (3, 6), (4, 6), (5, 6)), 2: ((3, 6), (4, 6), (2, 7), (5, 7)), 3: ((3, 6), (4, 6)), 4: ((2, 6), (3, 6), (4, 6), (5, 5))}[bouche]: f[y][x] = levre
    if marque == 'mal_rase':
        barbe = teinte_(peau, .74 if not chauve else .82, col if not chauve else '6a6a70', .22)
        for y in (6, 7):
            for x in range(8):
                if f[y][x] != levre and (y == 7 or x in (0, 1, 2, 5, 6, 7)): f[y][x] = barbe
        if f[5][0] != creux: f[5][0] = f[5][7] = barbe
        if voile:
            for x in (0, 1, 6, 7): f[5][x] = barbe
    elif marque == 'taches':
        for x, y in ((1, 5), (3, 5), (6, 5), (5, 6), (0, 4), (6, 1), (2, 2)): f[y][x] = teinte_(peau, .72)
    elif marque == 'brulure':
        for x, y in ((5, 5), (6, 5), (7, 5), (6, 6), (7, 6), (7, 4), (7, 3), (6, 7), (7, 7), (7, 2), (6, 2)): f[y][x] = rouge if (x+y) % 3 else teinte_(rouge, 1.12)
    elif marque == 'rides':
        for x in (1, 2, 3, 4, 5, 6): f[1][x] = ombre
        for x in (2, 3, 4, 5): f[2][x] = teinte_(peau, .88)
        f[4][0] = f[4][7] = ombre; f[5][1] = f[5][6] = ombre
        if not (masque or voile): f[6][1] = f[6][6] = ombre
    # sides, back, top: skin, with the hair painted under the relief hair
    def cote(avant):
        g = [[peau]*8 for _ in range(8)]
        for y in range(8):
            for i in range(8):   # i = 0 at the back
                if not (chauve or voile or acolyte) and (y < 2 or y < 5 and i < 4 or y < 6 and i < 2): c = col
                elif y == 7: c = teinte_(peau, .88)
                elif y in (4, 5) and i == 7: c = teinte_(peau, .94)
                else: c = peau
                if marque == 'mal_rase' and y >= 6 and i >= 3: c = teinte_(peau, .74 if not chauve else .82, col if not chauve else '6a6a70', .22)
                if marque == 'brulure' and avant and 3 <= y <= 6 and i >= 5 - y % 2: c = rouge
                g[y][i if not avant else 7-i] = c
        return g
    nu = chauve or voile or acolyte
    dos = [[peau if nu or y > 5 else col]*8 for y in range(8)]; haut = [[peau if nu else col]*8 for _ in range(8)]
    if chauve and CRANES[v] == 5:
        for y in (5, 7): dos[y] = [ombre]*8
    b = r.b; P_ = m_(peau); O_ = m_(ombre)
    b('head', -4.12, -8.12, -4.12, 8.24, 8.24, 8.24, P_, n=(8, 8, 8), art={0: haut, 1: [[ombre]*8]*8, 2: cote(False), 3: f, 4: cote(True), 5: dos})
    # nose. Nothing deeper than z = -5 (goggles, masks); the medic's one stops above the mask
    bas = -3.25 if masque else -2.35 if voile else -1.9
    def n_(x, y, z, w, y2, d, rot=(0, 0, 0), t=P_): b('head', x, y, z, w, min(y2, bas)-y, d, t, rot)
    if nez == 0: n_(-.55, -3.5, -4.6, 1.1, -2.3, .7)
    elif nez == 1: n_(-.65, -4.2, -4.8, 1.3, -2.1, .9)
    elif nez == 2: n_(-.7, -4.1, -4.75, 1.4, -2.9, .9); n_(-1.25, -3.3, -4.9, 2.5, -2, 1)
    elif nez == 3: n_(-.55, -4.7, -4.95, 1.1, -1.9, 1, t=m_(clair))
    elif nez == 4: n_(-.6, -4.9, -4.9, 1.2, -3.2, 1); n_(-.7, -3.5, -5, 1.4, -2.3, 1, t=m_(clair))
    elif nez == 5: n_(-.75, -4.4, -4.75, 1.3, -2.9, .9, (0, 0, 12 if not masque else 0)); n_(-.15, -3.2, -4.95, 1.4, -2, 1)
    elif nez == 6: n_(-1.1, -3.1, -4.55, 2.2, -2.1, .7)
    # ears (hidden under a turban, a hood or long hair)
    cache = h in ('fr', 'bg') or fem and not chauve and CUTS_F[(v + v//5) % len(CUTS_F)] in ('long', 'bob')
    if not cache:
        for s, os_x in ((-1, 0), (1, 1)):
            w, y, hh, d, a = {0: (.6, -4.6, 1.6, 1.4, 0), 1: (.8, -4.9, 2.3, 1.8, 0), 2: (.7, -5.3, 2.9, 2.2, 24), 3: (.8, -4.9, 2.3 if s < 0 else 1.1, 1.8, 0)}[oreille]
            x = 4.05 if s > 0 else -4.05-w
            b('head', x, y, -.9, w, hh, d, P_, (0, a*s, 0), (4.05*s, y, -.9) if a else None, bord=O_)
    if acolyte: T_.yeux_soeur(r, m_(iris))
    # brows
    zb = -4.45
    if chauve:   # a bare bony ridge
        if sour in (0, 1): b('head', -3, -5.45, zb, 6, .5+.3*sour, .6, P_, bord=O_)
        elif sour == 2: b('head', -3.4, -5.9, -4.75, 6.8, 1.2, 1, P_, bord=m_(creux))
        elif sour == 3: b('head', -3.3, -5.5, -4.6, 6.6, .9, .8, P_, bord=m_(creux)); b('head', -.8, -5.8, -4.8, 1.6, 1.5, .9, O_)
        elif sour in (4, 5): r.lr('head', -3.4, -5.7, -4.7, 2.9, .9, .9, P_, (0, 0, 14 if sour == 4 else -14), bord=m_(creux))
        else: b('head', -3.4, -5.8, -4.7, 3, 1.1, .9, P_, bord=m_(creux)); b('head', .7, -5.4, -4.5, 2.3, .5, .6, O_)
    elif sour:
        c = m_(teinte_(col, 1.1)); yb = -5.05 if oeil != 5 else -5.7
        if sour == 1: r.lr('head', -3.1, yb, -4.35, 2.2, .35, .4, c)
        elif sour == 2: r.lr('head', -3.4, yb-.35, -4.5, 2.6, .8, .6, c)
        elif sour == 3: b('head', -3.2, yb-.2, -4.45, 6.4, .6, .55, c)
        elif sour in (4, 5): r.lr('head', -3.3, yb-.25, -4.45, 2.5, .6, .5, c, (0, 0, 14 if sour == 4 else -14))
        else: r.lr('head', -3.3, yb-.2, -4.45, 1.1, .6, .5, c); b('head', -1.9, yb-.2, -4.45, 1.1, .6, .5, c)
    # eyelids and bags
    if oeil == 3 and not acolyte: r.lr('head', -3.1, -4.2, -4.3, 2.2, .55, .35, m_(teinte_(peau, .9)))
    if oeil == 1: r.lr('head', -3.1, -2.95, -4.3, 2, .4, .35, m_(teinte_(peau, .9)))
    # jaw and cheeks
    if mach == 4: r.lr('head', -3.9, -3.1, -4.3, 1.5, .6 if not masque else .4, .4, P_, bord=O_)
    if not (masque or voile):
        if mach == 1: b('head', -1.4, -1, -4.7, 2.8, 1, .8, P_, bord=O_)
        elif mach == 2: r.lr('head', -4.55, -2.3, -3.9, .9, 2.1, 3.4, P_, bord=O_); r.lr('head', -4.1, -1.5, -4.32, 1.6, 1.35, .6, P_, bord=O_)
        elif mach == 3: b('head', -1, -.9, -4.9, 2, 1.1, 1, P_, bord=O_)
        elif mach == 5: b('head', -2.7, -.95, -4.65, 5.4, 1, .8, P_, bord=O_); r.lr('head', -4.45, -2, -2.6, .6, 2, 2.4, P_, bord=O_)
        if bouche == 3: b('head', -1.2, -1.95, -4.4, 2.4, .75, .5, m_(levre))
    # scars in relief
    cic = m_(teinte_(peau, .8, 'a03a34', .24 if chauve else .34))
    if marque == 'joue': b('head', 1.1, -2.9, -4.32, 2.5, .3, .4, cic, (0, 0, 28)); b('head', 1.4, -2.5, -4.3, .3, 1, .35, cic)
    elif marque == 'oeil': b('head', 1.5, -6.9, -4.4 if chauve else -4.55, .35, 4.6 if not voile else 4, .5, cic, (0, 0, 8))
    elif marque == 'front': b('head', -2.6, -7.2 if chauve else -6.35, -4.3, 3.2, .3, .4, cic, (0, 0, 16 if chauve else 9))
    elif marque == 'levre' and not (masque or voile): b('head', .9, -2.6, -4.35, .3, 2.2, .45, cic, (0, 0, -10))
    elif marque == 'balafre' or marque == 'levre': b('head', -3.4, -6.4 if marque == 'balafre' else -4.9, -4.35, .35, 4.7 if marque == 'balafre' and not (masque or voile) else 2.6, .5, cic, (0, 0, -14), (-3.2, -4.5, -4.3))
    if chauve:
        k = CRANES[v]
        if k == 1: b('head', -3, -8.65, -3, 6, .8, 6.4, P_); b('head', -1.8, -7.9, -4.4, 3.6, 1.2, .6, P_)
        elif k == 2: b('head', -.6, -8.65, -4.2, 1.2, .7, 7.8, m_(clair)); b('head', -.5, -8.2, -4.45, 1, 1.9, .6, m_(clair))
        elif k == 3: b('head', -3.2, -7.7, 3.8, 6.4, 1.2, .9, P_, bord=O_); r.lr('head', -4.4, -7.4, -.6, .6, 2, 3.6, P_, bord=O_)
        elif k == 4 and not enfant: b('head', -2.7, -8.27, -4.27, .35, .4, 4.6, cic); b('head', -2.7, -8.27, -4.27, .35, 1.8, .4, cic)
        elif k == 5 and not enfant:
            for y in (-3.4, -2.2, -1): b('head', -2.9, y, 3.9, 5.8, .7, .6, P_, bord=O_)
        elif k == 6 and not enfant:
            b('head', .9, -7.9, -4.35, .4, 2.3, .35, cic, (0, 0, 30))
            for i in range(3): b('head', .55-.4*i, -7.5+.7*i, -4.5, 1.1, .3, .4, m_('5a4846'), (0, 0, 30))
    if enfant: r.lr('right_arm', -3.12, 9.4, -2.12, 4.24, 2.75, 4.24, P_)   # bare hands of the same complexion
    if genre == 'g':   # officer: bigger head, as wide as the closed helmets of the troop
        for q in r.p:
            q.setdefault('n', None)
            q['n'] = q['n'] or [max(1, math.ceil(q[c]-1e-6)) for c in 'whd']
            for c in 'xyzwhd': q[c] *= 1.24
            if q['piv']: q['piv'] = tuple(c*1.24 for c in q['piv'])
    return r

# ---------------------------------------------------------------- wear of the closed helmets
# planes measured on the relief of each helmet: front of the brow, front of the mask, sides, crown. Nothing leaves the silhouette by more than 1.2 px.
#   haut/bas = (x0, x1, y0, y1, z) flat front areas; cote = (x, y0, y1, z0, z1); dessus = (y, half width, z0, z1); lampes = (x, y, z, w, h, d) lenses
CASQUES = dict(
  hk_ligne=dict(haut=(-3.1, 3.1, -7.3, -4.4, -6.4), bas=(-4.2, 4.2, -9.9, -8.85, -4.4), cote=(5.1, -7.8, -5.8, -2.6, 3), dessus=(-10, 4.3, -4.2, 4.2), cape=(-10.9, 3.2),
    griffe='h_arete', plaque=('h_cuir', 'h_arete', 'h_laque'), poudre='6b645a', lampes=((1, -7.1, -6.4, 1.9, 1.9, .5),)),   # a broken corner of the visor
  hk_assaut=dict(haut=(-4.4, 4.4, -7.8, -6.8, -6.3), bas=(-3.4, 3.2, -5, -1, -6.4), cote=(5.1, -7.8, -5.8, -2.6, 3), dessus=(-10, 4.3, -4.2, 4.2), cape=(-10.9, 3.2),
    griffe='h_arete', plaque=('h_cuir', 'h_laque', 'h_arete'), poudre='6b645a', lampes=((-2.4, -6.4, -6.35, .9, .8, .6), (-.45, -6.4, -6.35, .9, .8, .6), (1.5, -6.4, -6.35, .9, .8, .6))),
  hk_capuche=dict(haut=(-3.1, .7, -7.3, -4.4, -6.4), bas=(-4, 4, -2.9, -.3, -5.8), cote=(5.1, -7.8, -5.8, -3.6, 1), dessus=(-10.8, 4.6, .8, 5.2), cape=(-10.9, 3.2),
    griffe='h_arete', plaque=('h_cuir', 'h_arete', 'h_laque'), poudre='6b645a', lampes=((1.7, -6.7, -9, 1.2, 1.2, .8),)),
  sa_ferme=dict(haut=(-.2, 4.4, -7.7, -6.7, -6.1), bas=(-4.2, 4.2, -2.1, -.4, -6), cote=(5.3, -6.8, -1, -2.6, 5), dessus=(-9.6, 5, -4.6, 5), cape=(-10.6, 3.8),
    griffe='beton', plaque=('beton', 'souple', 'ivoire2'), poudre='a8936c', lampes=((-3, -6, -5.65, 2.6, .8, .5),)),
  at_ferme=dict(haut=(-4.6, 4.6, -6.9, -5.8, -5.8), bas=(-4.4, 4.4, -3.9, -.2, -5.4), cote=(5.1, -6.5, -.4, -4.2, 4.6), dessus=(-9.6, 4.9, -4.7, 4.9), cape=(-10.4, 3.7),
    griffe='a_blanc', plaque=('a_beige', 'a_grisf', 'a_clair'), poudre='a8936c', lampes=((-3.4, -5.2, -5.2, 2, .6, .5), (1.4, -5.2, -5.2, 2, .6, .5))),
  sy_ferme=dict(haut=(1, 4, -8.7, -5.6, -5.9), bas=(-4, 4, -3.9, -.2, -5.9), cote=(5.8, -6.8, -1.4, -2.4, 2.4), dessus=(-9.4, 4.9, -4.8, 4.8), cape=(-11, 4),
    griffe='sy_acier', plaque=('sy_brun', 'sy_acier2', 'sy_paille'), poudre='8d8266', lampes=((-3.7, -5.2, -6.2, 2.7, .8, .7), (1, -5.2, -6.2, 2.7, .8, .7))))
# guard and archer wear their marks on the half mask; the wide hat hides the crown, so no crown mark
CASQUES['sy_masque'] = dict(haut=(.8, 4, -3.4, -1.7, -4.95), bas=(-3.6, 3.6, -1.5, -.1, -4.95), cote=(4.45, -3.4, -.2, -3.2, .5), dessus=None, cape=(0, 4.5),
    griffe='sy_acier', plaque=('sy_brun', 'sy_acier2', 'sy_paille'), poudre='8d8266', lampes=())
CASQUES['sy_officier'] = dict(haut=(-4, 4, -6.7, -6, -5.85), bas=(-3.2, 3.2, -2.5, .2, -5.35), cote=(4.95, -4.5, -.5, -3.5, 1.5), dessus=(-8.2, 4.2, -4.2, 4.2), cape=(-8.7, 4.2),
    griffe='sy_acier', plaque=('sy_brun', 'sy_acier2', 'sy_paille'), poudre='8d8266', lampes=())
CASQUES['sa_tireur'] = CASQUES['sa_bashar'] = CASQUES['sa_ferme']     # same helmet, the ranks add to it
# 20 combinations: brow mark, mask mark, side piece, crown, dead lens. Two variants share at most three of them.
USURES = [(0, 0, 2, 1, 0), (1, 0, 1, 2, 0), (2, 1, 0, 3, 0), (3, 2, 2, 2, 0), (0, 3, 3, 2, 1), (4, 0, 4, 3, 0), (1, 4, 0, 2, 0), (5, 1, 1, 4, 0), (2, 2, 3, 1, 1), (0, 5, 2, 3, 0),
  (3, 4, 1, 0, 1), (4, 3, 0, 4, 0), (5, 0, 4, 1, 1), (1, 2, 4, 4, 0), (3, 5, 1, 4, 0), (3, 3, 4, 1, 0), (4, 1, 2, 2, 1), (5, 4, 3, 3, 0), (0, 2, 1, 2, 1), (1, 5, 3, 4, 1)]

def usure(nom, v):
    r = R(f'{nom}_u{v:02d}'); G = CASQUES[nom]; b = r.b
    sourcil, masque, cote, dessus, lampe = USURES[v]; g = G['griffe']; pl = G['plaque'][v % 3]; pl2 = G['plaque'][(v+1) % 3]; pou = m_(G['poudre']); s = 1 if v % 2 else -1
    x0, x1, y0, y1, z = G['haut']; w, hh, cx, cy = x1-x0, y1-y0, (x0+x1)/2, (y0+y1)/2
    plv = pl2 if nom == 'hk_ligne' and pl == 'h_laque' else pl            # the visor is lacquered too: that mark would not show
    if sourcil == 1:                                                     # long claw marks
        for i in (-1, 0, 1): b('head', cx-.2+i*w*.17, y0+.05, z-.14, .4, min(hh, 2.6), .4, g, (0, 0, 14*s))
    elif sourcil == 2: b('head', x0, cy-.35, z-.35, w, .7, .7, plv)       # brow bar
    elif sourcil == 3:                                                   # kill notches
        for i in range(2+v % 3): b('head', x0+.3+i*.95, cy-.5, z-.18, .45, 1, .4, g)
    elif sourcil == 4: b('head', cx if s > 0 else x0, y0, z-.3, w/2, hh, .6, pl2, bord=g)   # replaced half
    elif sourcil == 5: b('head', cx-.6, y0-.2, z-.3, 1.2, hh+.4, .6, plv)  # field sign, a vertical band
    x0, x1, y0, y1, z = G['bas']; w, hh, cx = x1-x0, y1-y0, (x0+x1)/2
    if masque == 1: b('head', x0+.2, y0+hh*.2, z-.13, w-.4, .55, .4, g, (0, 0, min(13, hh*5)*s)); b('head', cx-w*.2, y0+hh*.65, z-.13, w*.5, .45, .4, g, (0, 0, min(13, hh*5)*s))
    elif masque == 2: b('head', x0 if s > 0 else cx, y0, z-.25, w/2, hh, .6, pl, bord=g)
    elif masque == 3: b('head', x0-.1, y1-hh*.45, z-.12, w+.2, hh*.45, .5, pou)
    elif masque == 4: b('head', x0, y0+.1, z-.25, w, .6, .6, pl2); b('head', x0, y1-.6, z-.25, w, .6, .6, pl2)
    elif masque == 5:
        for i in (0, 1, 2): b('head', x0+w*(.2+.25*i), y0+hh*(.15+.2*(i % 2)), z-.13, .6, .6, .4, 'sombre' if g != 'h_arete' else g)
    X, y0, y1, z0, z1 = G['cote']; cz = (z0+z1)/2; d = lambda e: X if s > 0 else -X-e
    if cote == 1: b('head', d(.5), y0, z0, .5, y1-y0, (z1-z0)*.75, pl, bord=g)                                            # side plate
    elif cote == 2: b('head', d(1), -7.9, 1.2, 1, 1.8, 1.8, pl2); b('head', (X+.3)*s-.25, -11, 1.8, .5, 3.2, .5, g)        # radio and short antenna
    elif cote == 3: b('head', d(.8), -1.7, -4.4, .8, .9, 8.6, 'souple'); b('head', d(1), -2, -4.9, 1, 1.5, 1.3, pl)         # breathing hose
    elif cote == 4:                                                                                                    # scratches on both cheeks
        for i in (0, 1, 2): r.lr('head', -X-.12, y0+.1, z0+.6+i*1.5, .4, 1.9, .4, g, (24, 0, 0))
    if not G['dessus']: dessus = 0  # the wide hat hides the crown
    y, w, z0, z1 = G['dessus'] or (0, 0, 0, 0); yc, wc = G['cape']
    if dessus == 1: b('head', -wc-.05, yc-.1, -wc-.05, 2*wc+.1, .5, wc+.6, pou)                                           # dust on the crown
    elif dessus == 2: b('head', s*w*.5-.7, y-.25, z0+.2, 1.4, 1.2, 2.6, pl, bord=g); b('head', s*w*.5-.25, y-.35, z0+.8, .5, 1, 1.4, g)
    elif dessus == 3: b('head', -w-.4, y+.35, z0-.4, 2*w+.8, .7, z1-z0+.8, pl2)                                           # strap around the crown
    elif dessus == 4: b('head', -.5, yc-.3, -wc+.3, 1, .8, 2*wc-.6, pl); b('head', -wc+.3, yc-.25, -.5, 2*wc-.6, .7, 1, pl)  # welded cross
    if lampe and G['lampes']:
        L = G['lampes'][v//4 % len(G['lampes'])]; b('head', L[0]-.12, L[1]-.12, L[2]-.1, L[3]+.24, L[4]+.24, L[5]+.1, 'h_sous')
    T_.fittings(r, nom, G, v); T_.rang(r, nom)
    return r

# ---------------------------------------------------------------- folds of the turbans, scarves and caps (cloth of the House only)
def etoffe(nom, v):
    """cloth marks of the open headgear: fr_turban (every Fremen), fr_garde (Fremen guards), ct_garde (smuggler guards)"""
    r = R(f'{nom}_u{v:02d}'); b = r.b; s = 1 if v % 2 else -1; k = v % 5; t = v//5; fr = nom[:2] == 'fr'; garde = nom == 'fr_garde'
    T = ['f_brun', 'f_gris', 'f_toile', 'f_noir'] if fr else ['c_toile', 'c_noir', 'c_cuivre', 'ivoire2']
    c, c2 = T[(k+t) % 4], T[(k+t+1+t % 2) % 4]
    yb, zb, ht = (-8.25, -5.15, -9.75) if garde else (-7.75, -5.3, -9.15) if fr else (-7.05, -6.1, -10.35)
    lx = 5.2 if garde else 5
    # front: a band, a slanted fold, a double cord, a patch or nothing
    if k == 0: b('head', -4.75, yb+.25, zb-.1, 9.5, .8, .5, c)
    elif k == 1: b('head', -3.2*s-1.6, yb-.05, zb-.15, 3.2, 1.3, .5, c, bord=c2)
    elif k == 2: b('head', -4.75, yb+.1, zb-.12, 9.5, .3, .45, c); b('head', -4.75, yb+.75, zb-.12, 9.5, .3, .45, c)
    elif k == 3: b('head', -.8, yb-.15, zb-.25, 1.6, 1.5, .6, c)
    # side and back: knot, hanging end, wrap over the crown
    if t == 0: b('head', lx-.1 if s > 0 else -lx-1, -7.3, -.6, 1.1, 1.6, 1.8, c2); b('head', lx if s > 0 else -lx-.7, -5.9, -.2, .7, 5.2, 1.3, c2)
    elif t == 1: b('head', -1.2, -7, 5.1, 2.4, 1.5, 1.1, c2); r.lr('head', -1.3, -5.7, 5.3, 1.1, 5.4, .6, c2, (0, 0, 7))
    elif t == 2: b('head', -1.5+1.4*s, ht-.15, -4.3, 3, .6, 8.6, 'f_brun' if c2 == 'f_noir' else c2); b('head', -1.5+1.4*s, ht-.1, 4.8, 3, 7.4, .9, 'f_brun' if c2 == 'f_noir' else c2)
    elif t == 3: b('head', -4.6, ht-.25, -4.2, 9.2, .6, 4.6, c2)
    # scarf under the eyes
    y, z = (-1.1, -5.55) if garde else (-2.25, -4.85) if fr else (-2.6, -5.25)
    if (k+t) % 3 == 1: b('head', -4.75, y+.2, z-.12, 9.5, .6, .5, c2)
    elif (k+t) % 3 == 2: b('head', 0 if s > 0 else -4.6, y+.1, z-.15, 4.6, 1.7, .5, c)
    if fr: T_.plis(r, v, ht+.6, c)
    return r

# ---------------------------------------------------------------- sets
# relief that is not a House class -> set of heads
FIXES = dict(barbarian='hk_assaut', archerbarbarian='hk_capuche', chiefbarbarian='hk_chef', shieldmaiden='sa_ferme', norsemenarcher='sa_tireur', norsemenchief='sa_bashar', sy_knight='sy_ferme', sy_guard='sy_masque', sy_archer='sy_masque', sy_officer='sy_officier')
FERMES = {('hk', 'garde'): 'hk_ligne', ('hk', 'tireur'): 'hk_capuche', ('co', 'garde'): 'sa_ferme', ('co', 'tireur'): 'sa_tireur', ('at', 'garde'): 'at_ferme', ('at', 'tireur'): 'at_ferme'}

def signature(r): return hashlib.md5(json.dumps(r.p, sort_keys=True, default=str).encode()).hexdigest()

def ecrire_tetes(P, MAISONS, CL, reliefs):
    """writes every layer and returns the manifest relief/_tetes.json: jeux = relief name -> set, tetes = set -> sex -> NV lists of layers.
    Exact duplicates share one file."""
    import synoche_dune  # registers the sy_ materials used by the wear marks of the knight
    man = dict(nv=NV, jeux={}, tetes={}); vus = {}
    for d in reliefs:  # the layers of an earlier version must not stay
        for f in glob.glob(d+'/relief/*.json') + glob.glob(d+'/textures/relief/*.png'):
            if re.fullmatch(r'\w\w_(t\d\d[mf]_\w+|v[amge]\d\d[mf]|\w+_u\d\d)', os.path.splitext(os.path.basename(f))[0]): os.remove(f)
    def pose(r):
        if not r.p: return []
        s = r.nom[:3]+signature(r)
        if s not in vus:
            vus[s] = r.nom
            with contextlib.redirect_stdout(io.StringIO()): r.ecrit(reliefs)
        return [vus[s]]
    def jeu(nom, f):
        if nom not in man['tetes']: man['tetes'][nom] = {x: [f(v, x == 'f') for v in range(NV)] for x in 'mf'}
        return nom
    for h in MAISONS:
        for c in CL:
            mode = mode_de(h, c); ferme = FERMES.get((h, c))
            genre = 'a' if h == 'bg' else {'medic': 'm', 'enfant': 'e'}.get(c, 'a')
            def calques(v, fem):
                l = [] if ferme else pose(visage(h, v, fem, genre))
                l += pose(tete_var(h, v, fem, mode, P[h], genre))
                if ferme: l += pose(usure(ferme, v))
                elif mode == 'cas': l += pose(etoffe(h+'_garde', v))
                elif h == 'fr': l += pose(etoffe('fr_turban', v))
                return l
            man['jeux'][f'{h}_{c}'] = jeu(ferme and f'{h}_{ferme}' or f'{h}_{mode}{genre}', calques)
    for n, j in FIXES.items():
        man['jeux'][n] = jeu(j, (lambda v, fem: pose(visage('hk', v, False, 'g')) + pose(tete_var('hk', v, False, 'c', P['hk'], 'g'))) if j == 'hk_chef' else (lambda v, fem, j=j: pose(usure(j, v))))
    for n, j in man['tetes'].items(): print(n, *(f"{x}: {len({tuple(l) for l in j[x]})}/{NV}" for x in 'mf'))
    for d in reliefs: json.dump(man, open(d+'/relief/_tetes.json', 'w'), separators=(',', ':'))
    return man
