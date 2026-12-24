"""Fremen war dress worn beyond Arrakis: three variants for the marker house `fremenwar`.

tenue_guerre_fremen.py <assets/dune_pillards> <assets/minecolonies> [--preview DIR]

fighter = dune:fremenwar/knight, marksman = dune:fremenwar/archer, leader = dune:fremenwar/noble.
Called by habitants_dune.py, so a full regeneration keeps them. See docs/FREMEN_WAR.md.
"""
import json, os, sys
from relief_pillards import R, MAT

MAT.update(fw_char='2d2f33', fw_char2='3f4246', fw_noir='1c1d20', fw_acier='4f5358', fw_arete='7d8288', fw_tube='918a79', fw_tube2='79735f',
           fw_cire='575033', fw_cire2='6d6440', fw_voile='26262a', fw_sac='54564f', fw_brique='7d3b27')
PAL = dict(a='fw_char', b='fw_char2', c='fw_tube2', m='fw_acier', s='fw_noir', l='lueur_b', t='fw_voile', p='peau_f', n='c_cuivre')
GENS = dict(knight='garde', archer='tireur', noble='chef')          # job of the base texture -> variant
DEFAUT = 'fw_garde'


def rond(r, y, h, w, m, c=1.3):
    """one step of the bowl: two crossed boxes, so the corners are cut and the helmet reads as round"""
    r.b('head', -w/2, y, -w/2+c, w, h, w-2*c, m); r.b('head', -w/2+c, y, -w/2, w-2*c, h, w, m)

def casque(r, bord='fw_arete'):
    rond(r, -6.6, .9, 11.4, 'fw_acier', 1.5); rond(r, -8.6, 2.2, 10.6, 'fw_acier'); rond(r, -9.9, 1.5, 9.4, 'fw_acier'); rond(r, -10.7, 1, 7, 'fw_acier')
    r.b('head', -4.1, -6.5, -6.7, 8.2, .8, 1.6, bord, (9, 0, 0))                 # short flared peak, polished edge
    r.b('head', -3.9, -6, 4.6, 7.8, 1.7, 1.2, 'fw_acier', (16, 0, 0))            # low neck guard

def cagoule(r, m='fw_voile', pan=None):
    r.lr('head', -4.9, -6, -4.6, 1.2, 6.6, 8.8, m); r.b('head', -4.7, -6, 3.7, 9.4, 7, 1.3, m)
    r.b('head', -4.5, -1.5, -5, 9, 2.2, 4, m)
    r.b('body', -4.7, -1.5, -3.5, 9.4, 2.4, 7, m, (4, 0, 0)); r.b('body', -2.7, .3, -4.8, 4.2, 3.4, .9, pan or m, (0, 0, 7))

def tubes(r):
    for z in (-1.5, .2): r.lr('right_arm', -3.9, 2.6, z, .9, 4, .9, 'fw_tube')
    for z in (-1.9, -.4, 1.1): r.lr('body', -5, 5.2, z, .9, 4.2, .9, 'fw_tube')
    for z in (-1.7, -.2, 1.3): r.lr('right_leg', -2.9, 1.2, z, .9, 4.6, .9, 'fw_tube')
    for x in (-2.9, -1.4): r.lr('right_arm', x, 1.4, -3.2, .9, 4.4, .9, 'fw_tube')          # bundles seen from the front
    for x in (-2, -.6): r.lr('right_leg', x, .6, -3.1, .9, 4.2, .9, 'fw_tube')
    for i, m in enumerate(('fw_tube', 'fw_tube2', 'fw_tube')): r.lr('body', -5+i*.5, .5+i*1.2, -3.9, 2.2, .9, .9, m, (0, 0, -28))   # shoulder gussets

def sac(r, w=9, h=8.6, d=4.4):
    r.b('body', -w/2, .6, 2.2, w, h, d, 'fw_sac'); r.b('body', -w/2+.7, -.7, 2.4, w-1.4, 1.8, d-.8, 'fw_char2')
    r.b('body', -w/2+1, 3.4, 2+d, w-2, h-4, 1.1, 'fw_char2'); r.lr('body', -2.9, .4, 1.9+d, .9, h, 1.6, 'cuir')
    r.lr('body', -w/2-1.1, 3.6, 2.8, 1.5, 4.6, 3, 'fw_char2')

def corps(r, p, plastron='fw_acier'):
    r.b('body', -4.3, .9, -3.6, 8.6, 5.2, 1.7, plastron, bord='fw_arete'); r.b('body', -3.1, 1.5, -4.1, 6.2, 3.8, .9, plastron, bord='fw_char2')   # smooth breastplate
    r.b('body', -3.7, 6.1, -3.3, 7.4, 1.4, 1.4, 'fw_char2'); r.b('body', -3.5, 7.5, -3.1, 7, 1.4, 1.2, 'fw_acier')      # belly plates
    r.lr('body', -4, -.9, -4.3, 1.2, 9, .8, 'cuir')
    r.b('body', -4.7, 9.1, -2.8, 9.4, 2.2, 5.6, 'fw_noir'); r.b('body', -1.2, 9.2, -3.4, 2.4, 1.9, .9, 'fw_arete')
    r.lr('body', -4.4, 9.5, -3.9, 2.6, 2.8, 1.6, 'cuir'); r.b('body', 4.4, 9.6, -1.4, 1.5, 3, 3, 'cuir')
    r.b('body', -5.9, 9.4, -1.3, 1.4, 2.2, 2.2, 'fw_acier')                       # cord box on the right hip
    r.lr('right_arm', -4.4, -3.1, -2.9, 5.3, 2.8, 5.8, 'fw_cire', (0, 0, -7), bord='fw_cire2')
    r.lr('right_arm', -4.5, -.2, -2, 1.1, 3, 4, 'fw_arete'); r.lr('right_arm', -3.4, 1.2, -2.5, 4.8, 4.4, 5, p['a'])
    r.lr('right_arm', -3.7, 6, -2.7, 5.2, 2.2, 5.4, 'fw_char2'); r.lr('right_arm', -3.5, 8.1, -2.6, 5, 2.1, 5.2, 'fw_noir')
    r.lr('body', -5, 11, -2.7, 1, 3.6, 5.4, 'fw_cire', (0, 0, 5), piv=(-4.5, 11, 0), bord='fw_cire2')
    r.lr('right_leg', -2.5, .4, -2.5, 4.8, 6, 5, p['a']); r.lr('right_leg', -2.3, 4.7, -3.3, 4.2, 2.3, 1.3, 'fw_acier')
    r.lr('right_leg', -2.7, 7.2, -2.7, 5.2, 3.6, 5.4, 'fw_noir'); r.lr('right_leg', -2.8, 6.9, -2.8, 5.4, .9, 5.6, 'fw_char2')
    r.lr('right_leg', -2.8, 10.6, -3.9, 5.4, 1.5, 6.8, 'fw_noir'); tubes(r)

def garde(r, p):
    casque(r); cagoule(r); corps(r, p); sac(r)

def tireur(r, p):
    casque(r); cagoule(r, 'fw_cire'); corps(r, p, 'fw_char2'); sac(r, 7.4, 6.4, 3)
    r.b('head', -3.6, -5.4, -6.5, 2.6, 2.3, 2.2, 'fw_noir'); r.b('head', -3.1, -4.9, -7, 1.6, 1.3, 1, 'lueur_b')   # eyepiece
    r.b('body', -1.4, -3.4, 5.4, 2.8, 15, 2, 'fw_noir', (0, 0, 32)); r.b('body', -1.6, -1, 5.2, 3.2, 1.2, 2.4, 'cuir', (0, 0, 32), piv=(0, 4.1, 6.4)); r.b('body', -1.6, 8, 5.2, 3.2, 1.2, 2.4, 'cuir', (0, 0, 32), piv=(0, 4.1, 6.4)); r.b('body', -5.8, 8.6, -2.6, 1.8, 4.4, 4.6, 'cuir')     # rifle case, satchel

def chef(r, p):
    casque(r, 'c_cuivre'); cagoule(r, pan='fw_brique'); corps(r, p); sac(r, 7.4, 6.4, 3)
    r.b('head', -.7, -9.2, -5.6, 1.4, 2.6, .8, 'c_cuivre')
    r.b('body', -4.9, 8.6, -3, 9.8, 1, 6, 'fw_brique'); r.b('body', 1.6, 11, -4.4, 2, 5.4, 1, 'fw_brique', anim='pan', force=.6, piv=(0, 11, -4))
    r.b('body', 4.8, 8.8, -3, 1, 5.6, 1.4, 'ivoire2', (14, 0, 0))                # crysknife


def peau(metier='garde', teinte='a'):
    """base texture; base() keys the blue eyes on 'fr', so the war palette takes its place"""
    import habitants_dune as H
    avant = H.P['fr']; H.P['fr'] = PAL
    try: return H.base('fr', 'garde', teinte, False)
    finally: H.P['fr'] = avant

def ecrire(reliefs, mc):
    """reliefs + base textures in the four skin tints; returns the entry of _regles.json"""
    for metier, nom in GENS.items():
        r = R('fw_'+nom); globals()[nom](r, PAL); r.ecrit(reliefs)
        for t in 'abdw':
            im = peau(nom, t)
            for d in mc:
                os.makedirs(f'{d}/textures/entity/citizen/fremenwar', exist_ok=True); im.save(f'{d}/textures/entity/citizen/fremenwar/{metier}male1_{t}.png')
    return dict(defaut=DEFAUT, **{j: 'fw_'+n for j, n in GENS.items()})


def planche(ar, am, sortie):
    import numpy as np, apercu_relief as A
    from PIL import Image
    o = lambda f: np.array(Image.open(f).convert('RGBA')); cit = f'{am}/textures/entity/citizen'
    def vue(maison, job, rel, yaw, S): return A.rendu(o(f'{cit}/{maison}/{job}male1_a.png'), [(json.load(open(f'{ar}/relief/{rel}.json')), o(f'{ar}/textures/relief/{rel}.png'))], yaw, S)
    os.makedirs(sortie, exist_ok=True)
    def grille(nom, lignes):
        w = max(sum(i.width for i in l) for l in lignes); s = Image.new('RGB', (w, sum(l[0].height for l in lignes))); y = 0
        for l in lignes:
            x = 0
            for i in l: s.paste(i, (x, y)); x += i.width
            y += l[0].height
        s.save(f'{sortie}/{nom}.png')
    fw = [('fremenwar', j, 'fw_'+n) for j, n in GENS.items()]
    grille('war_dress_views', [[vue(*v, y, 9) for y in (0, 28, 90, 180, 208)] for v in fw])
    grille('war_dress_heads', [[vue(*v, y, 9).crop((45, 20, 225, 185)).resize((540, 495), 0) for y in (0, 28, 90, 180)] for v in fw])
    grille('war_dress_compare', [[vue(*v, y, 9) for v in [('fremen', 'knight', 'fr_garde'), *fw, ('fremen', 'archer', 'fr_tireur'), ('corrino', 'knight', 'co_garde')]] for y in (28, 208)])


if __name__ == '__main__':
    a = sys.argv[1:]; ar, am = a[:2]; f = f'{ar}/relief/_regles.json'
    e = ecrire([ar], [am]); g = json.load(open(f)); g['citoyens']['fremenwar'] = e; json.dump(g, open(f, 'w'), indent=1)
    if '--preview' in a: planche(ar, am, a[a.index('--preview')+1])
