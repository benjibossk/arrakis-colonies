"""Calques de tete des habitants des Maisons. La tete de reference est celle des images de Maison (docs/curseforge/img/house_*.jpg) :
coupe et coiffe fixes selon le metier, visage nu. Les NV variantes ne changent que des details : teinte de cheveux naturelle,
coiffure des femmes, ride ou cicatrice rare. Pas de barbe, de crete, de bijou ni de coiffe d'une autre couleur.
Le relief de corps ({h}_{classe}) reste neutre ; le calque {h}_t{vv}{m|f}_{mode} s'y superpose et Java choisit vv = UUID % NV.
Modes : c = coiffe de Maison, d = noble, n = tete nue, r = raie (technicien, courrier), s = savant (chignon haut),
h = cheveux sous le chapeau de metier, cas = casque ferme (rien, sauf cheveux des femmes), r0/r1 = Bene Gesserit acolyte/Reverende Mere."""
import json, hashlib, io, contextlib, os, glob
from relief_pillards import R, MAT

NV = 20  # nombre de variantes de tete par Maison et par sexe : DOIT etre egal a DunePillards.NB_TETES (Java)
MAT.update(cheveu='2e211a', hr_noir='15110f', hr_chat='4a3322', hr_brun='5c4028', hr_auburn='47271b', hr_gris='8c8a86',
  cicat='a35f55', ride='a87c60')
TEINTES = ['cheveu', 'hr_chat', 'cheveu', 'hr_noir', 'cheveu', 'hr_brun', 'cheveu', 'hr_auburn', 'cheveu', 'hr_gris']
CUTS_F = ['long', 'chignon', 'tresse', 'queue', 'bob']
MARQUES = {4: 'rides', 9: 'rides', 13: 'cicatrice', 17: 'cicatrice2'}  # variante -> marque ; les autres ont le visage nu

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
        if top: b('head', -4.6, -9.1, -4.8, 4.2, 2.9, 8.8, col, (0, 0, -9)); b('head', -4.4, -7.3, -4.9, 3.2, 3.6, .9, col, (0, 0, -8))
        else: b('head', -4.3, y0+.2, -4.5, 3.2, 3, .8, col, (0, 0, -8))

def marque(r, kind):
    b = r.b
    if kind == 'cicatrice': b('head', 1.4, -5.6, -4.4, .5, 3, .4, 'cicat', (0, 0, 12))
    elif kind == 'cicatrice2': b('head', -3, -3.6, -4.4, 2.4, .5, .4, 'cicat', (0, 0, -20)); b('head', -2.4, -4.2, -4.4, .5, 1.6, .4, 'cicat')
    elif kind == 'rides': b('head', -3, -6.5, -4.4, 6, .3, .4, 'ride'); b('head', -2.4, -6.0, -4.4, 4.8, .3, .4, 'ride'); r.lr('head', -3.9, -4.2, -4.4, .8, 1.1, .4, 'ride')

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

def tete_var(h, v, fem, mode, p):
    r = R(f"{h}_t{v:02d}{'f' if fem else 'm'}_{mode}")
    col = TEINTES[(v + v//10) % len(TEINTES)]; cut = CUTS_F[(v + v//5) % len(CUTS_F)]
    if h in ('hk', 'bg'): pass                      # Harkonnen chauves, soeurs voilees : le corps suffit
    elif mode == 'cas' or h == 'fr':                # casque ou turban du corps : seules les meches des femmes depassent
        if fem and v % 2: hair(r, 'tresse' if v % 4 == 1 else 'queue', col, False, -4.2 if mode == 'cas' else -2.2, True)
    else:
        coiffe = mode == 'c' or mode == 'd' and h != 'at'
        if fem: hair(r, cut, col, mode != 'h', -6.7, True)
        elif mode == 'h': hair(r, 'court', col, False, -6.7, False)
        else: coupe(r, dict(d=1, r=2, s=3).get(mode, 0), col)
        if coiffe: coiffe_maison(r, h, p)
    if mode not in ('cas', 'r0') and v in MARQUES and not (h == 'hk' and MARQUES[v] == 'rides'): marque(r, MARQUES[v] if h != 'fr' and h != 'bg' else 'rides')
    return r

def signature(r): return hashlib.md5(json.dumps(r.p, sort_keys=True, default=str).encode()).hexdigest()

def ecrire_tetes(P, MAISONS, CL, reliefs):
    """genere tous les calques ; renvoie le manifeste (ecrit dans relief/_tetes.json). Les doublons exacts partagent le meme fichier."""
    man = dict(nv=NV, modes={}, tetes={})
    for d in reliefs:  # les calques d'une version precedente ne doivent pas rester
        for f in glob.glob(d+'/relief/??_t[0-9][0-9][mf]_*.json') + glob.glob(d+'/textures/relief/??_t[0-9][0-9][mf]_*.png'): os.remove(f)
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
                print(f'{h} {mode} {"f" if fem else "m"}: {len(vus)} tetes distinctes sur {NV}')
    for d in reliefs: json.dump(man, open(d+'/relief/_tetes.json', 'w'), indent=0)
    return man
