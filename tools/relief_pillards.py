"""Pieces 3D posees sur les pillards MineColonies (mod dune_pillards).
usage: relief_pillards.py <dossier assets/dune_pillards> [autre dossier...]"""
import math, sys, os, json, random
from PIL import Image

MAT = dict(noir='26262b', gris='3d3d45', acier='6a6a74', rouge='8e1b1b', vif='c62a22', sombre='141417',
           peau='d9cfc6', ivoire='d8d4c8', ivoire2='b3aea1', beton='7d7a72', souple='35343a', or_='b08a3c',
           verre='15161c', lueur_r='ff3a28', lueur_b='9fd8ff', lueur_o='ffb347', cuir='4a3526', violet='3b1d5c')
LUEUR = {'lueur_r', 'lueur_b', 'lueur_o'}
def rgb(h): return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))
def mul(c, k): return tuple(max(0, min(255, int(x*k))) for x in c)

class R:
    def __init__(s, nom): s.nom, s.p = nom, []
    def b(s, os_, x, y, z, w, h, d, mat, rot=(0, 0, 0), piv=None, anim=None, force=1.0, bord=None, **extra):
        # extra: n=(w, h, d) texture pixels when they differ from the size, art={face index: rows of hex colours or None}
        s.p.append(dict(o=os_, x=x, y=y, z=z, w=w, h=h, d=d, m=mat, r=rot, piv=piv, a=anim, f=force, bord=bord, **extra))
    def lr(s, os_, x, y, z, w, h, d, mat, rot=(0, 0, 0), piv=None, **k):
        """piece decrite cote droit (x<0) + son miroir"""
        s.b(os_, x, y, z, w, h, d, mat, rot, piv, **k)
        g = os_.replace('right', 'left')
        k = dict(k)
        s.b(g, -(x+w), y, z, w, h, d, mat, (rot[0], -rot[1], -rot[2]), piv and (-piv[0], piv[1], piv[2]), **k)
    def ecrit(s, dossiers):
        rnd = random.Random(s.nom)
        L = 128; items = []
        for q in s.p:
            n = q.get('n') or [max(1, math.ceil(q[k]-1e-6)) for k in 'whd']
            items.append((q, n, 2*(n[0]+n[2])+1, n[1]+n[2]+1))
        cx = cy = lig = 0; pos = {}
        for q, n, w, h in sorted(items, key=lambda i: -i[3]):
            if cx+w > L: cx, cy, lig = 0, cy+lig, 0
            pos[id(q)] = (cx, cy); cx += w; lig = max(lig, h)
        H = 32
        while H < cy+lig: H *= 2
        im = Image.new('RGBA', (L, H)); gl = Image.new('RGBA', (L, H)); a_lueur = False
        parts = []
        for q, (w, h, d), _, _ in items:
            u, v = pos[id(q)]; c = rgb(MAT[q['m']]); lum = q['m'] in LUEUR
            a_lueur |= lum
            faces = [(u+d, v, w, d, 1.22), (u+d+w, v, w, d, .55), (u, v+d, d, h, .86), (u+d, v+d, w, h, 1.0),
                     (u+d+w, v+d, d, h, .86), (u+2*d+w, v+d, w, h, .92)]
            for i, (fx, fy, fw, fh, k) in enumerate(faces):
                if q.get('art'):   # painted box (faces of tetes_dune)
                    for yy, rang in enumerate(q['art'].get(i, ())):
                        for xx, t in enumerate(rang):
                            if t: im.putpixel((fx+xx, fy+yy), mul(rgb(t), max(k, .84)*(1+rnd.uniform(-.03, .03)))+(255,))
                    continue
                for yy in range(fh):
                    for xx in range(fw):
                        kk = k*(1+rnd.uniform(-.05, .05)); cc = c
                        if lum: kk = 1
                        elif i >= 2:
                            if fh >= 3:
                                if yy == 0 and not q.get('sans_haut'): kk *= 1.22      # sans_*: a box cut in two shows no seam
                                elif yy == fh-1 and not q.get('sans_bas'): kk *= .72
                                else: kk *= 1.05-.14*yy/fh
                            if fw >= 4 and xx in (0, fw-1): kk *= .88
                            if q['bord'] and yy == fh-1: cc, kk = rgb(MAT[q['bord']]), k
                        elif i == 0 and fw >= 4 and fh >= 4 and (xx in (0, fw-1) or yy in (0, fh-1)): kk *= .88
                        px = mul(cc, kk)+(255,)
                        im.putpixel((fx+xx, fy+yy), px)
                        if lum: gl.putpixel((fx+xx, fy+yy), px)
            g = [(q['w']-w)/2, (q['h']-h)/2, (q['d']-d)/2]
            pv = q['piv'] or ((q['x']+q['w']/2, q['y']+q['h']/2, q['z']+q['d']/2) if any(q['r']) else (0, 0, 0))
            fr = [q['x']+g[0]-pv[0], q['y']+g[1]-pv[1], q['z']+g[2]-pv[2]]
            r3 = lambda t: [round(float(x), 3) for x in t]
            e = dict(bone=q['o'], pos=r3(pv), rot=r3(q['r']),
                     boxes=[dict(uv=[u, v], **{'from': r3(fr)}, size=[w, h, d], grow=r3(g))])
            if q['a']: e.update(anim=q['a'], force=q['f'])
            if 'pli' in q: e['pli'] = r3(q['pli'])     # CoucheRelief.java: this part hangs from a hinge when the body bends
            if q.get('drape'): e['drape'] = True           # drape_fremen.py: hidden under a jubba
            parts.append(e)
        for D in dossiers:
            os.makedirs(D+'/relief', exist_ok=True); os.makedirs(D+'/textures/relief', exist_ok=True)
            json.dump(dict(texture=[L, H], parts=parts), open(f'{D}/relief/{s.nom}.json', 'w'))
            im.save(f'{D}/textures/relief/{s.nom}.png')
            if a_lueur: gl.save(f'{D}/textures/relief/{s.nom}_lueur.png')
        print(s.nom, len(parts), 'pieces', L, H)

# ---------------------------------------------------------------- Harkonnen
# Regles (lore/planches 01 a 06) : coque noire, ni or, ni fer clair, ni rouge hors petits capteurs d'elite ;
# signe distinctif = trois lames d'epaule ; le grade se lit au manteau, au col et au crane nu.
MAT.update(h_noir='1b1d21', h_coque='292c33', h_laque='394054', h_arete='565b66', h_sous='0e1013', h_cuir='3a302a',
           h_cape='201f1b', bordeaux='4e1518')
def jambes_h(r, lourd=False):
    r.lr('right_leg', -2.7, .4, -2.7, 5.2, 4, 5.4, 'h_noir')                       # cuissard
    r.lr('right_leg', -2.9, .9, -3.3, 4.6, 3, 1, 'h_coque', bord='h_arete')
    if lourd: r.lr('right_leg', -3.7, .3, -2.9, 1.2, 4.6, 5.8, 'h_laque', (0, 0, 4), bord='h_arete')
    r.lr('right_leg', -2.2, 4, -3.7, 4.4, 2.4, 1.4, 'h_arete')                     # genouillere
    r.lr('right_leg', -1.5, 4.5, -4.2, 3, 1.3, .8, 'h_noir')
    r.lr('right_leg', -2.6, 6, -2.6, 5.2, 5, 5.2, 'h_cuir')                        # tige
    r.lr('right_leg', -1.9, 6.7, -3.5, 3.8, 4, 1.1, 'h_coque', bord='h_arete')     # tibia
    for y in (7.5, 9.6): r.lr('right_leg', -2.9, y, -2.9, 5.8, .8, 5.8, 'h_sous')
    r.lr('right_leg', -2.7, 10.2, -4, 5.4, 1.3, 6.7, 'h_noir'); r.lr('right_leg', -2.9, 11.3, -4.3, 5.8, .8, 7.2, 'h_sous')
def torse_h(r, laque=False):
    c = 'h_laque' if laque else 'h_coque'
    r.b('body', -4.5, -1.5, -3, 9, 2, 6, 'h_noir', bord='h_arete')                 # col
    r.lr('body', -4.7, .5, -3.6, 4.5, 4.6, 1.6, c, (0, 6, 0), bord='h_arete')      # plastron en deux moities
    r.b('body', -.4, .4, -3.5, .8, 5, 1, 'h_sous')
    r.b('body', -4.6, 5.1, -3.1, 9.2, 1, 1.2, 'h_arete')
    for y, w in ((6, 7.6), (7.3, 7), (8.6, 6.4)): r.b('body', -w/2, y, -3, w, 1.1, 1, 'h_noir', bord='h_sous')
    r.b('body', -4.8, 9.8, -2.9, 9.6, 1.6, 5.8, 'h_cuir')                          # ceinture
    r.b('body', -1.6, 9.5, -3.6, 3.2, 2.1, 1, 'h_arete'); r.b('body', -.9, 10.1, -3.9, 1.8, .9, .6, 'h_sous')
    r.lr('body', -5.1, 9.6, -3.4, 2.4, 3.1, 1.4, 'h_cuir', bord='h_sous')
def dos_h(r):
    for a in (42, -42): r.b('body', -.8, -.6, 2.2, 1.6, 12, .8, 'h_cuir', (0, 0, a), (0, 5, 0))
    r.b('body', -2.8, 2, 2.4, 5.6, 5.4, 2.2, 'h_noir', bord='h_arete')
    for y in (3, 4.5): r.b('body', -1.8, y, 4.2, 3.6, .8, .8, 'h_sous')
    r.lr('body', -3.7, 2.6, 2.6, 1, 4, 1.6, 'h_coque')
def bras_h(r, os_=('right_arm', 'left_arm'), grand=0, ailette=False, pointes=False):
    for o in os_:
        def a(x, y, z, w, h, d, m, rz=0, **k):
            if 'left' in o: x, rz = -(x+w), -rz
            r.b(o, x, y, z, w, h, d, m, (0, 0, rz), **k)
        g = grand
        a(-4.3-g, -3.6-g*.4, -3.3-g*.5, 5.8+g, 2.6, 6.6+g, 'h_coque', -8, bord='h_arete')   # calotte
        a(-3.3-g, -4.3-g*.4, -2.4-g*.5, 4+g, 1.2, 4.8+g, 'h_coque', -8)
        for i, (y, e) in enumerate(((-1.2, .9), (.4, .6), (2, .3))):                         # trois lames
            a(-4.6-e*.6-g*.6, y, -2.6-e*.6-g*.4, 3.6+e*.4+g*.5, 1.8, 5.2+e*1.2+g*.8, 'h_noir' if i % 2 == 0 else 'h_coque', -13+i*2, bord='h_arete')
        if ailette: a(-5.4-g, -6.6, -2.2, 1.1, 4.2, 4.4, 'h_laque', -24, bord='h_arete')
        a(-3.5, 4.9, -2.6, 5, 3.6, 5.2, 'h_coque', bord='h_arete')                           # brassard
        for y in (5.5, 7.1): a(-3.7, y, -2.8, 5.4, .7, 5.6, 'h_cuir')
        a(-3.4, 8.3, -2.5, 4.8, 2, 5, 'h_noir')                                              # gant
        if pointes:
            for y in (4.6, 6.2, 7.8): a(-5, y, -.6, 1.8, .9, 1.2, 'h_arete', 20)
def casque_h(r, fin=False, grade='ligne'):
    r.b('head', -5.1, -8.8, -5.1, 10.2, 8.4, 10.2, 'h_coque')                      # dome ferme
    r.b('head', -4.4, -10, -4.4, 8.8, 1.6, 8.8, 'h_coque'); r.b('head', -3.2, -10.9, -3.2, 6.4, 1.3, 6.4, 'h_coque')
    r.b('head', -4.6, -1.8, 4.4, 9.2, 2.6, 1.4, 'h_noir', (12, 0, 0))              # couvre-nuque
    r.b('head', -2.1, -6.8, 4.8, 4.2, 4.2, 1.2, 'h_noir'); r.b('head', -1.1, -5.8, 5.3, 2.2, 2.2, 1.1, 'h_arete')
    r.lr('head', -5.8, -5.4, -1.6, 1.1, 3.4, 3.4, 'h_noir')
    if grade == 'assaut':                                                         # heaume grillage, trois capteurs
        r.b('head', -4.3, -7.2, -5.9, 8.6, 6.8, 1.2, 'h_noir')
        for x in (-3.5, -1.7, .1, 1.9): r.b('head', x+.2, -5.2, -6.4, .9, 4.6, .8, 'h_arete')
        r.b('head', -4.7, -7.9, -6.3, 9.4, 1.3, 1.6, 'h_coque', bord='h_arete')
        for x in (-2.4, -.45, 1.5): r.b('head', x, -6.4, -6.35, .9, .8, .6, 'lueur_r')
        return
    r.b('head', -4.3, -8, -5.8, 8.6, 4.4, 1.1, 'h_laque'); r.b('head', -3.2, -7.4, -6.4, 6.4, 3.2, 1, 'h_laque')  # visiere bombee
    r.b('head', -4.8, -3.9, -5.8, 9.6, .9, 1.4, 'h_arete')
    if fin:
        r.b('head', -4.2, -3.1, -5.8, 8.4, 3.2, 1.2, 'h_cape')                     # voile
        r.b('head', 1, -7.4, -8.6, 2.6, 2.6, 3.4, 'h_noir'); r.b('head', 1.7, -6.7, -9, 1.2, 1.2, .8, 'lueur_r')
        r.b('head', -5.7, -9.4, 1.4, 11.4, 9.8, 4.8, 'h_cape'); r.b('head', -5, -10.8, .4, 10, 1.8, 5.2, 'h_cape')    # capuche
        r.b('body', -5.2, -1.2, -3.3, 10.4, 2.4, 6.8, 'h_cape')
        return
    r.b('head', -2.3, -3.3, -7, 4.6, 3.5, 2.4, 'h_noir', bord='h_arete')           # respirateur a valve
    r.b('head', -1.3, -2.6, -7.6, 2.6, 2.2, 1, 'h_arete'); r.b('head', -.6, -1.9, -7.9, 1.2, .9, .6, 'h_sous')
    r.b('head', -5.6, -2.2, -6, 3.6, 1.3, 1.4, 'h_sous', (0, 22, 0)); r.b('head', -6.1, -2.4, -5, 1.3, 1.4, 6, 'h_sous')
    if grade == 'lourd':
        r.lr('head', -3.4, -11.4, -4.2, 1.1, 2.6, 8.4, 'h_arete')
        for x in (-2.1, -.95, .2, 1.35): r.b('head', x, .1, -7.1, .7, 1, 1, 'h_arete')
        r.lr('head', -3.2, -6.2, -6.7, .8, .8, .6, 'lueur_r'); r.lr('head', -1.7, -6.2, -6.7, .8, .8, .6, 'lueur_r')

def tabard(r, z=-3.4, m='h_noir'):
    r.b('body', -2.5, 11, z, 5, 7, .9, m, anim='pan', force=.6, piv=(0, 11, z), bord='h_arete')
def flancs(r, m='h_coque', b='h_arete'):
    r.lr('body', -5.2, 11, -2.5, 1.1, 3, 5, m, (0, 0, 6), bord=b)
def cape_h(r, w=10, long=18, m='h_cape', doublure=None, z=3.4):
    r.b('body', -w/2, 0, z, w, long, .9, m, (4, 0, 0), (0, 0, z), 'cape', bord='h_sous')
    if doublure: r.lr('body', -w/2-.1, .2, z-.5, 1.4, long-.6, .8, doublure, (4, 0, 0), (0, 0, z), anim='cape')
    r.b('body', -w/2-.3, -.7, z-1.2, w+.6, 1.6, 2, 'h_noir')
def manteau_h(r):
    """manteau long d'officier : col haut, revers et doublure bordeaux"""
    r.b('body', -5, -3.4, 1.8, 10, 4, 1.2, 'h_noir', (-10, 0, 0), bord='h_arete')
    r.lr('body', -5.3, -2.8, -2.4, 1.1, 3.4, 5, 'h_noir', (0, 0, -8), bord='h_arete')
    r.lr('body', -2.3, .3, -4.2, 1.2, 9.4, .7, 'bordeaux', (0, 0, -7))
    r.lr('body', -4.9, 11, -3.4, 3.7, 9.6, .9, 'h_noir', anim='pan', force=.5, piv=(-2.6, 11, -3.2), bord='h_arete')
    r.lr('body', -1.4, 11, -3.1, .8, 9.2, .7, 'bordeaux', anim='pan', force=.5, piv=(-2.6, 11, -3.2))
    r.lr('body', -5.2, 11, -2.5, 1, 9, 5.2, 'h_noir', (0, 0, 4), piv=(-4.6, 11, 0), bord='h_arete')
    cape_h(r, 10.4, 20.5, 'h_noir', 'bordeaux')

def soldat():
    r = R('barbarian'); casque_h(r, grade='assaut'); torse_h(r); dos_h(r); bras_h(r, pointes=True); tabard(r); flancs(r); jambes_h(r, True)
    r.b('body', -.8, -.8, -4.1, 1.6, 12.6, .7, 'h_cuir', (0, 0, -40), (0, 5, 0)); return r
def carquois_h(r):
    r.b('body', -2, -2, 3.2, 4, 10.5, 2.8, 'h_cuir', (0, 0, 24)); r.b('body', -2.3, -.4, 3, 4.6, 1.1, 3.2, 'h_sous', (0, 0, 24))
    for i in (-1.3, 0, 1.3): r.b('body', i+2, -4.6+i*.4, 4.1, .7, 3.6, .7, 'h_arete', (0, 0, 24))
def tireur():
    r = R('archerbarbarian'); casque_h(r, True); torse_h(r); jambes_h(r); flancs(r); tabard(r)
    bras_h(r); carquois_h(r); return r
def officier():
    r = R('chiefbarbarian')
    # bald head: one of the 20 of tetes_dune (set hk_chef)
    torse_h(r, True); jambes_h(r, True); bras_h(r, grand=.8, ailette=True); manteau_h(r); return r

# ---------------------------------------------------------------- Sardaukar
def casque_s(r, m, chef=False):
    r.b('head', -5.2, -9.6, -4.9, 10.4, 3, 10.2, m)
    r.b('head', -3.9, -10.6, -3.8, 7.8, 1.4, 8.2, m)
    r.b('head', -5.3, -7, -2.8, 1.2, 6.8, 8, m); r.b('head', 4.1, -7, -2.8, 1.2, 6.8, 8, m)
    r.b('head', -4.8, -8, 4, 9.6, 7.4, 2.2, m); r.b('head', -3.2, -7, 5.6, 6.4, 5, 1.6, 'beton')
    r.b('head', -4.7, -7.8, -6.1, 9.4, 1.3, 1.8, m)                 # rebord de visiere
    r.lr('head', -5, -6.8, -5.8, 1.3, 5, 3.4, m); r.b('head', -4.4, -2.2, -6, 8.8, 2, 2, m)
    r.b('head', -3.8, -6.6, -5.4, 7.6, 4.6, 1, 'verre')
    r.b('head', -3, -6, -5.65, 2.6, .8, .5, 'lueur_b')
    r.lr('head', -6.3, -5.8, -1, 1.4, 3.6, 3.6, 'beton'); r.lr('head', -6.7, -4.8, 0, 1, 1.6, 1.6, 'or_' if chef else 'souple')
    r.b('head', -1.6, -1.4, -7, 3.2, 1.8, 1.6, 'beton')
def torse_s(r, m, chef=False):
    t = 'or_' if chef else 'beton'
    r.b('body', -4.6, -1.3, -3.4, 9.2, 1.9, 7, 'beton')
    r.b('body', -4.2, .7, -3.8, 8.4, 5, 2.2, m); r.b('body', -2.6, 1.5, -4.5, 5.2, 3.2, 1.2, 'souple')
    r.b('body', -2, 2, -4.8, 1.1, 1.1, .8, 'lueur_o'); r.b('body', -.4, 2, -4.8, 2.4, 1.1, .8, 'lueur_b'); r.b('body', -2, 3.5, -4.8, 4, .8, .8, t)
    r.lr('body', -4.1, -.6, -3.3, 1.4, 10.4, 6.6, 'cuir' if chef else 'souple')
    r.b('body', -3.4, 6, -3, 6.8, 1.5, 1.4, 'souple'); r.b('body', -3.2, 7.8, -2.9, 6.4, 1.5, 1.2, 'souple')
    r.b('body', -4.9, 9.7, -3.2, 9.8, 1.8, 6.4, 'cuir'); r.b('body', -1.3, 9.4, -3.9, 2.6, 2.3, 1.2, t)
    r.lr('body', -4.8, 9.9, -4.2, 2.2, 2.8, 1.6, 'beton')
def dos_s(r, m):
    r.b('body', -3.6, .4, 2, 7.2, 8, 2.6, m); r.b('body', -2.6, 1.6, 4.2, 5.2, 5, 1, 'souple')
    r.lr('body', -4.9, -.4, 2.8, 2.2, 8.4, 2.4, 'beton'); r.lr('body', -4.6, -1.2, 3.1, 1.6, 1.2, 1.8, 'souple')
    r.b('body', -1.8, 2.4, 4.8, 3.6, 1, .8, 'lueur_b')
def bras_s(r, m, chef=False):
    e = 'or_' if chef else 'beton'
    r.lr('right_arm', -5, -3.4, -3.3, 5.4, 2.4, 6.6, m, (0, 0, -8), bord=e)
    r.lr('right_arm', -5.4, -1.3, -3.1, 3.4, 2.2, 6.2, m, (0, 0, -12), bord=e)
    r.lr('right_arm', -4.9, .8, -2.8, 2.4, 1.9, 5.6, m, (0, 0, -14), bord=e)
    r.lr('right_arm', -3.7, 3.4, -2.6, 5, 1.4, 5.2, 'souple')
    r.lr('right_arm', -3.9, 5.2, -2.8, 5.4, 3.6, 5.6, m); r.lr('right_arm', -4.4, 5.8, -1.3, 1, 2.4, 2.6, e)
    r.lr('right_arm', -3.6, 9, -2.6, 5, 1.2, 5.2, 'souple')
def jambes_s(r, m):
    r.lr('right_leg', -2.7, 1.4, -2.8, 5, 3.4, 1.4, m); r.lr('right_leg', -3, 1, -2, 1.1, 4.4, 4, m)
    r.lr('right_leg', -2.2, 5, -3.4, 4.4, 2, 1.8, 'beton'); r.lr('right_leg', -2.5, 7, -2.9, 5, 3, 5.6, m)
    r.lr('right_leg', -2.7, 10, -3.6, 5.2, 2.1, 6.4, 'souple')
def pans_s(r, m, e):
    r.lr('body', -5.6, 11, -2.7, 1.3, 5.4, 5.4, m, (0, 0, 9), piv=(-4.6, 11, 0), bord=e)

def garde():
    r = R('shieldmaiden'); casque_s(r, 'ivoire'); torse_s(r, 'ivoire'); dos_s(r, 'ivoire2'); bras_s(r, 'ivoire'); pans_s(r, 'ivoire2', 'beton'); jambes_s(r, 'ivoire')
    r.b('head', -.8, -11.4, -3.4, 1.6, 1.6, 8.6, 'beton'); return r
def tireur_s():
    r = R('norsemenarcher'); casque_s(r, 'ivoire2'); torse_s(r, 'ivoire2'); jambes_s(r, 'ivoire2')
    r.lr('right_arm', -3.9, 5.2, -2.8, 5.4, 3.6, 5.6, 'ivoire2'); r.lr('right_arm', -3.6, 9, -2.6, 5, 1.2, 5.2, 'souple')
    r.b('head', 2, -6.9, -8.4, 2.4, 2.4, 3.2, 'souple'); r.b('head', 2.5, -6.4, -8.8, 1.4, 1.4, .8, 'lueur_o'); return r
def bashar():
    r = R('norsemenchief'); casque_s(r, 'ivoire', True); torse_s(r, 'ivoire', True); bras_s(r, 'ivoire', True); pans_s(r, 'ivoire', 'or_'); jambes_s(r, 'ivoire')
    r.b('head', -.8, -12.4, -4.6, 1.6, 2.6, 10.4, 'or_'); r.b('head', -4.9, -8.2, -6.3, 9.8, .8, 1, 'or_')
    r.b('body', -5.4, .2, 3.8, 10.8, 20, 1, 'violet', anim='cape', piv=(0, .2, 3.8), bord='or_')
    r.b('body', -5.9, -.6, 2.8, 11.8, 2, 2.4, 'or_'); return r

if __name__ == '__main__':
    for f in (soldat, tireur, officier, garde, tireur_s, bashar): f().ecrit(sys.argv[1:])
