"""Stillsuit worn bare: player outfit of dunemm:stillsuit_* (helmet, chestplate, leggings, boots).

tenue_distille.py <assets/dune_pillards> <player skins dir> <output dir>      boards only

Close-fitting grey-brown suit: no robe (dune:fremen_*), no helmet nor pack (dune:fremen_war_*). The head stays bare,
with the nose tube, the filter mask pulled down to the neck and the hood rolled on the nape.
There is no NPC in it yet: tenues_joueur.py calls corps() and peau(), then cuts it like the other outfits.
"""
import os, sys
from relief_pillards import MAT

MAT.update(d_base='5e594e', d_pad='736d5f', d_arete='7f7868', d_cote='766e5f', d_masque='35322c', d_creux='3b3831', d_noir='262420', d_tube='1b1a19', d_tissu='4d4639', d_tissu2='5b5344')
PAL = dict(a='d_base', b='d_base', c='d_creux', m='d_arete', s='d_noir', l='lueur_b', t='d_tissu', p='peau_f', n='d_arete')


def tete(r):
    # catch tube: two plugs under the nose, along the left cheek, down into the hood
    r.b('head', -.3, -2.75, -4.95, 5.2, .5, .6, 'd_tube'); r.b('head', -.7, -3.05, -5, 1.4, .6, .8, 'd_tube')
    r.b('head', 4.4, -2.75, -4.7, .6, .55, 9.2, 'd_tube', (-9, 0, 0), piv=(4.7, -2.5, -4.7))
    # filter mask worn low, a raised gill on each side of the ridge
    r.b('head', -2.8, -.85, -6.1, 5.6, 2.2, 1.9, 'd_masque', (-8, 0, 0)); r.b('head', -1.8, 1.2, -5.8, 3.6, 1.1, 1.6, 'd_masque', (-8, 0, 0))
    r.lr('head', -2.2, -.5, -6.4, .7, 1.6, .8, 'd_cote', (0, 0, -24)); r.b('head', -.45, -.7, -6.55, .9, 2.7, .9, 'd_creux', (-8, 0, 0))
    # hood pushed back: a roll round the neck, thick on the nape
    r.lr('head', -5.2, -.9, -4.5, 1.7, 2, 8.6, 'd_tissu', (4, 0, 0)); r.b('head', -4.6, -.6, -4.9, 9.2, 1.4, 1.5, 'd_tissu')
    r.b('head', -4.9, -2.5, 3.9, 9.8, 3.3, 2.2, 'd_tissu2', (-10, 0, 0)); r.b('head', -4.1, -.9, 4.9, 8.2, 3.2, 2, 'd_tissu', (-16, 0, 0))
    r.b('head', -2.7, 1.6, 5, 5.4, 2.2, 1.2, 'd_tissu2', (-10, 0, 0))

def torse(r):
    r.b('body', -4.25, -.2, -3, 8.5, 1.5, 6, 'd_tissu')
    r.lr('body', -4.35, 1.1, -3.25, 3.9, 1.3, 1.5, 'd_pad', (0, 0, 7), bord='d_creux')               # yoke
    for i in range(3): r.lr('body', -4.1+i*.25, 2.75+i*.85, -3+i*.03, 3.4-i*.25, .55, 1, 'd_cote', (0, 0, 13))   # chest ribs
    r.b('body', -.55, 1.5, -3.35, 1.1, 3.7, 1.2, 'd_creux')
    r.b('body', -4.4, 5.35, -2.95, 8.8, 2.7, 5.9, 'd_base', bord='d_creux')                           # girdle
    r.b('body', -1.7, 4.9, -3.65, 3.4, 1.2, 1, 'd_pad'); r.b('body', -1.5, 6.2, -3.6, 3, 1, 1, 'd_pad'); r.b('body', -1.3, 7.3, -3.55, 2.6, 1, 1, 'd_pad')
    for i in range(2): r.lr('body', -3.9+i*.35, 5.9+i*.95, -3.2, 1.7, .5, .6, 'd_creux', (0, 0, 24))    # gills
    r.b('body', 2.6, .9, -3.75, .75, 4.6, .75, 'd_tube', (0, 0, 9))                                    # drinking tube
    # back: spine, fan of ribs
    r.b('body', -.8, 1.4, 2.3, 1.6, 7.3, 1, 'd_pad', bord='d_creux')
    for i in range(3): r.lr('body', -4+i*.2, 1.9+i*1.15, 2.15+i*.03, 3.3, .6, .9, 'd_cote', (0, 0, -20))
    r.lr('body', -3.7, 5.7, 2.6, 2.5, 2.2, .9, 'd_pad', bord='d_creux')                                # catch pockets

def bras(r):
    a = 'right_arm'
    r.lr(a, -3.95, -2.55, -2.65, 5.1, 2.7, 5.3, 'd_pad', (0, 0, -5), bord='d_creux'); r.lr(a, -3.3, -3.1, -2.05, 3.9, .9, 4.1, 'd_pad', (0, 0, -5))
    for i in range(3): r.lr(a, -3.9, .75+i*1.05, -1.9, 1, .6, 3.8, 'd_cote')                          # gills on the biceps
    r.lr(a, -3.45, 4, -2.45, 4.9, .8, 4.9, 'd_noir')
    r.lr(a, -3.55, 4.9, -2.55, 5.1, 3.5, 5.1, 'd_base', bord='d_creux'); r.lr(a, -4.1, 5.2, -1.6, 1, 2.8, 3.2, 'd_pad')
    r.lr(a, -2.4, 5.2, -3, 2.8, 2.6, .9, 'd_pad'); r.lr(a, -3.4, 8.5, -2.4, 4.8, .8, 4.8, 'd_noir')

def bassin(r):
    r.b('body', -4.5, 9.05, -2.75, 9, 1.1, 5.5, 'd_noir'); r.b('body', -4.42, 10.1, -2.47, 8.84, 1.95, 4.94, 'd_base')
    r.b('body', -2.5, 8.95, -3.7, 5, 1.9, 1.3, 'd_pad', bord='d_creux'); r.b('body', -1.6, 10.8, -3.5, 3.2, 1.3, 1.15, 'd_pad', bord='d_creux')  # hip shield
    r.lr('body', -4.3, 9.3, -3.25, 1.4, .7, .8, 'd_arete', (0, 0, 14))
    r.b('body', -2.6, 8.95, 2.35, 5.2, 1.8, 1.5, 'd_pad', bord='d_creux'); r.b('body', -.8, 9.3, 3.5, 1.6, 1, .7, 'd_tube')                     # kidney box

def jambes(r):
    a = 'right_leg'
    for i in range(4): r.lr(a, -2.25, .75+i*.95, -2.75-.02*i, 3.5, .5, .9, 'd_cote', (0, 0, 18))      # slanted thigh ribs
    r.lr(a, -2.9, 1, -1.5, .9, 3.6, 3, 'd_pad', bord='d_creux'); r.lr(a, -2.75, .2, 1.45, .75, 7.2, .75, 'd_tube')
    r.lr(a, -1.9, 4.3, -3.15, 3.75, 1.5, 1.2, 'd_pad'); r.lr(a, -1.65, 5.85, -3, 3.3, 1.2, 1.1, 'd_pad')
    r.lr(a, -1.7, 1.2, 1.75, 3.2, 3.8, .9, 'd_base', bord='d_creux')

def bottes(r):
    # nothing on a leg goes past x = 1.88, or both legs would share a plane in the middle
    a = 'right_leg'
    r.lr(a, -2.6, 7.75, -2.6, 4.45, .9, 5.2, 'd_noir'); r.lr(a, -2.5, 8.6, -2.5, 4.3, 2.3, 5, 'd_base')
    r.lr(a, -1.6, 7.95, -3.1, 3.2, 2.3, .9, 'd_pad', bord='d_creux')
    r.lr(a, -2.55, 10.2, -3.55, 4.4, 1, 6.1, 'd_base'); r.lr(a, -2.7, 11.1, -3.75, 4.59, .95, 6.6, 'd_noir')
    r.lr(a, -1.7, 9.6, 2.2, 3.4, 1.8, 1.5, 'd_pad', bord='d_creux'); r.lr(a, -.45, 7.8, 2.45, .9, 2, .9, 'd_tube')                              # heel pump and its hose

def corps(r):
    for f in (tete, torse, bras, bassin, jambes, bottes): f(r)


def ecarte(j):
    """thin shells of the two legs and of the arms meet the torso at rest: each gets its own plane, so nothing flickers"""
    for p in j['parts']:
        d = {'left_leg': -.02, 'right_arm': .02, 'left_arm': .02}.get(p['bone'], 0) if p.get('shell') else 0
        for g in [p['boxes'][0]['grow']]+([p['slim']['grow']] if d and 'slim' in p else []): g[:] = [round(x+d, 3) if x else x for x in g]


def peau():
    """clothes painted under the volumes"""
    import habitants_dune as H
    H.P['distille'] = PAL
    try: return H.base('distille', 'garde', 'a', False)
    finally: del H.P['distille']


def planches(ar, peaux, sortie):
    import json, numpy as np, apercu_relief as A, tenues_joueur as T
    from PIL import Image, ImageDraw
    o = lambda f: np.array(Image.open(f).convert('RGBA')); os.makedirs(sortie, exist_ok=True); S = 9; m = 22
    sk = {False: o(f'{peaux}/wide/steve.png'), True: o(f'{peaux}/slim/alex.png')}; ten = {}
    def vue(fac, yaw, slots=T.SLOTS, slim=False):
        if fac not in ten: ten[fac] = json.load(open(f'{ar}/relief/tenue_{fac}.json')), o(f'{ar}/textures/relief/tenue_{fac}.png')
        return A.rendu(sk[slim], [(T.porte(ten[fac][0], slots, slim), ten[fac][1])], yaw, S, dict(A.OS, **T.OS_MINCE) if slim else A.OS)
    def grille(nom, lignes, titres):
        w, h = lignes[0][0].size; s = Image.new('RGB', (w*max(map(len, lignes)), (h+m)*len(lignes)), (40, 36, 32)); d = ImageDraw.Draw(s)
        for y, l in enumerate(lignes):
            for x, i in enumerate(l): s.paste(i, (x*w, y*(h+m)+m)); d.text((x*w+8, y*(h+m)+5), titres[y][x], fill=(240, 230, 210))
        s.save(f'{sortie}/{nom}.png')
    V = (('front', 0), ('three quarters', 35), ('side', 90), ('back', 180), ('back three quarters', 215))
    grille('stillsuit_views', [[vue('stillsuit', y, slim=s) for _, y in V] for s in (False, True)], [[f'{t}, {v}' for v, _ in V] for t in ('wide', 'slim')])
    grille('stillsuit_pieces', [[vue('stillsuit', y, (p,), s) for p in T.SLOTS for y in (30, 210)] for s in (False, True)], [[f'{p} {t}' for p in T.SLOTS for _ in 'ab'] for t in ('wide', 'slim')])
    grille('stillsuit_compare', [[vue(f, y) for f in ('fremen', 'stillsuit', 'fremen_war')+(('smugglers', 'atreides') if y == 28 else ('smugglers', 'atreides'))] for y in (28, 208)], [['fremen', 'stillsuit', 'fremen_war', 'smugglers', 'atreides']]*2)


if __name__ == '__main__': planches(*sys.argv[1:4])
