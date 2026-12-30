"""Dress of the troops of the late eras (Leto II, then the return from the Scattering), in relief, with the generators of the Houses.
Our own designs: the books give the role, a few colours and some gear, the rest is ours. No named person.
usage: errants_dune.py <assets/dune_pillards[,other]> <assets/minecolonies[,other]> [--preview out.png [yaw...]]
Marker: "dune:errants/<job>" (PnjRenderer). A mission asks for one with "<troop>@<job>" (dune_ops.js, opsSummon)."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import habitants_dune as H, tetes_dune as T
from relief_pillards import R, MAT

MAT.update(er_marine='27385c', er_marine2='1a2540', er_ciel='5f7596', er_argent='a9adb3', er_encre='17171c', er_jais='24242b', er_or='b48a3e',
  er_argile='a2917b', er_argile2='7b6b5a', er_argile3='54483d', er_pale='dccdbb', er_ras='b7ab9c',
  er_taupe='4f4146', er_taupe2='352b30', er_os='c6b897', er_cendre='989a98', er_cendre2='7b7e7e', er_cuivre='a8683a',
  er_petrole='242c33', er_petrole2='161b20', er_safran='c2702a', er_safran2='8c4a1c', er_iris='ee8a22',
  er_acier='737a80', er_acier2='4b5258', er_toile='5d5a52',
  er_craie='d3c7ab', er_craie2='ab9a78', er_terre='94492f', er_terre2='6a3222',
  er_drap='6c6a50', er_drap2='4c4b3a', er_laine='56687a', er_piece='867d5c', er_blanchi='b9b5ab')
H.P.update(
  ef=dict(a='er_marine', b='er_marine2', c='er_argent', m='er_argent', s='er_encre', l='lueur_b', t='er_ciel', p='peau_c', n='er_argent'),
  eg=dict(a='er_jais', b='er_encre', c='er_or', m='er_or', s='er_encre', l='lueur_o', t='er_or', p='peau_c', n='er_or'),
  ed=dict(a='er_argile', b='er_argile2', c='er_argile3', m='er_argile3', s='er_argile3', l='lueur_o', t='er_pale', p='er_pale', n='er_argile3'),
  et=dict(a='er_taupe', b='er_taupe2', c='er_os', m='er_cuivre', s='er_taupe2', l='lueur_o', t='er_os', p='er_cendre', n='er_cuivre'),
  em=dict(a='er_petrole', b='er_petrole2', c='er_safran', m='er_acier', s='er_petrole2', l='lueur_o', t='er_safran2', p='peau_c', n='er_safran'),
  eh=dict(a='er_toile', b='er_petrole', c='er_safran2', m='er_acier', s='er_petrole2', l='lueur_o', t='er_toile', p='peau_c', n='er_safran'),
  er=dict(a='er_craie', b='er_craie2', c='er_terre', m='er_or', s='er_terre2', l='lueur_o', t='er_craie', p='peau_f', n='er_or'),
  ev=dict(a='er_drap', b='er_drap2', c='er_laine', m='er_acier', s='c_noir', l='lueur_o', t='er_piece', p='peau_c', n='er_laine'))

# ---------------------------------------------------------------- common pieces
def jambes(r, tissu, botte, bord=None, haut=6):
    """trousers, tall boots with a cuff, foot"""
    r.lr('right_leg', -2.4, -.2, -2.4, 4.8, 12.4-haut, 4.8, tissu); r.lr('right_leg', -2.7, 12-haut, -2.6, 5.4, haut-1, 5.3, botte)
    r.lr('right_leg', -2.9, 11.4-haut, -2.75, 5.8, 1.3, 5.6, bord or botte); r.lr('right_leg', -2.8, 10.4, -4, 5.5, 1.7, 6.9, botte)
def bras(r, tissu, revers, gant, large=5):
    e = (large-5)/2
    r.lr('right_arm', -3.5-e, -2.4, -2.5-e, large, 9.2, large, tissu); r.lr('right_arm', -3.8-e, 5.6, -2.8-e, large+.6, 1.9, large+.6, revers); r.lr('right_arm', -3.4, 7.4, -2.4, 4.8, 2.9, 4.8, gant)
def buste(r, m, bord=None): r.b('body', -4.5, -.2, -2.6, 9, 10.6, 5.2, m, bord=bord)
def col(r, m, h=2.6, bord=None):
    r.b('body', -4, -h+.6, 1.7, 8, h, 1.3, m, bord=bord); r.lr('body', -4.6, -h+.6, -2.4, 1.3, h, 5, m, bord=bord)
def robe(r, m, long=10.4, bord=None, cote=None):
    """closed skirt: front, back, sides, over the legs"""
    H.pans(r, m, m, long=long, larg=8, bord=bord); H.cotes(r, cote or m, long=long-1, bord=bord)
def epaules(r, m, bord=None, w=5.6): r.lr('right_arm', -4.2, -3.1, -w/2-.1, 5.4, 2.6, w+.2, m, (0, 0, -6), bord=bord)
def etui(r, x, m, bout, y=10.6, long=6):
    """a club or a sheathed knife on the hip"""
    r.b('body', x, y, -1.6, 1.3, long, 1.5, m, (8, 0, 0)); r.b('body', x-.2, y-1.7, -1.8, 1.7, 1.9, 1.9, bout, (8, 0, 0))

# ---------------------------------------------------------------- Leto II
def garde_bleue(r, p):
    jambes(r, p['b'], p['s'], p['c'], 6.6); bras(r, p['a'], p['b'], p['s']); buste(r, p['a'])
    robe(r, p['a'], 8.4, bord=p['c'], cote=p['b'])
    # crossed front, closed on the right side
    r.b('body', -4, .2, -3.3, 5.4, 9.2, .9, p['b'], (0, 0, -7)); r.b('body', -3.4, 4.9, -3.6, 6.8, 1.1, .9, p['a'])
    H.ceinture(r, p, sacs=False, boucle=p['m']); col(r, p['b'], 2.4, bord=p['c'])
    epaules(r, p['b'], bord=p['c'])
    # a plain bird of our own on the left breast: body and two raised wings
    r.b('body', 2, 2, -3.7, .9, 2.2, .8, p['m']); r.b('body', .7, 1.4, -3.65, 1.5, .9, .7, p['m'], (0, 0, 24)); r.b('body', 2.7, 1.4, -3.65, 1.5, .9, .7, p['m'], (0, 0, -24))
    # short cape held under the shoulders
    r.b('body', -4.7, -.4, 2.6, 9.4, 14.6, 1, p['b'], anim='cape', force=.7, piv=(0, 0, 2.8), bord=p['a']); r.b('body', -4.8, -.8, 2.2, 9.6, 1.9, 1.8, p['a'])
    etui(r, -6.1, 'cuir', p['m'], long=6); etui(r, 4.9, p['s'], p['m'], long=4.6)
def fishspeaker(r):
    p = H.P['ef']; garde_bleue(r, p)
    # soft helmet: skull, brow band, nape and cheek guards, low ridge
    r.b('head', -4.7, -9.3, -4.7, 9.4, 2.9, 9.4, p['a']); r.b('head', -4.9, -7, -5, 9.8, 1.2, 9.8, p['c']); r.b('head', -.9, -10, -4.4, 1.8, 1.4, 8.8, p['b'])
    r.b('head', -4.7, -6, 2.6, 9.4, 6.6, 2.3, p['b']); r.lr('head', -4.9, -6, -1.6, 1.1, 4.6, 4.4, p['b'])
def fishcommander(r):
    p = H.P['eg']; garde_bleue(r, p)
    # heavy plates over the same uniform, and a closed mask
    r.b('body', -4.2, .6, -4.1, 8.4, 4.8, 1.4, p['a'], bord=p['c']); r.b('body', -3.6, 5.6, -3.9, 7.2, 2.9, 1.2, p['b'], bord=p['c'])
    r.b('body', 2, 1.6, -4.7, .9, 2.2, .8, p['m']); r.b('body', .7, 1, -4.65, 1.5, .9, .7, p['m'], (0, 0, 24)); r.b('body', 2.7, 1, -4.65, 1.5, .9, .7, p['m'], (0, 0, -24))
    r.lr('right_arm', -4.9, -3.9, -3.2, 6, 3.2, 6.4, p['a'], (0, 0, -8), bord=p['c']); r.lr('right_arm', -4.5, -.6, -3, 5.4, 2, 6, p['b'], (0, 0, -8), bord=p['c'])
    r.lr('right_leg', -2.4, 5.6, -3.5, 4.8, 4.6, 1.2, p['a'], bord=p['c'])
    r.b('head', -4.8, -9.4, -4.8, 9.6, 3.4, 9.6, p['a'], bord=p['c']); r.b('head', -.9, -10.2, -5, 1.8, 1.6, 9.4, p['c'])
    r.b('head', -4.7, -6, 1.4, 9.4, 6, 3.4, p['b']); r.lr('head', -4.9, -6, -4.4, 1.2, 6, 6, p['a']); r.b('head', -4.2, -6.2, -4.9, 8.4, 1.2, 1.2, p['b'])
    r.b('head', -4.2, -3.6, -5.1, 8.4, 3.8, 1.4, p['a'], bord=p['c']); r.b('head', -.7, -5.2, -5.4, 1.4, 2.4, 1.2, p['c']); r.lr('head', -2.9, -1.9, -5.4, 1.8, .6, .7, p['s']); r.lr('head', -2.9, -.9, -5.4, 1.8, .6, .7, p['s'])

# ---------------------------------------------------------------- Bene Tleilax
def facedancer(r):
    """natural form: nobody's face, plain layers, and the hood of the last disguise thrown back"""
    p = H.P['ed']
    jambes(r, p['b'], p['c'], None, 4); bras(r, p['a'], p['b'], p['s']); buste(r, p['a'])
    r.b('body', -3.8, .4, -3.2, 5.2, 9.6, .9, p['b'], (0, 0, -9)); H.ceinture(r, p, sacs=False, boucle=p['c'])
    H.pans(r, p['a'], p['a'], long=5.6, larg=8, bord=p['b']); H.cotes(r, p['b'], 4.6)
    r.b('body', -5, 8.8, -3.3, 10, 1.1, 6.6, p['t'])
    # empty hood and its drape on one shoulder
    r.b('body', -5, -1.6, 1.2, 10, 3.4, 3, p['b'], (-8, 0, 0)); r.b('body', -3.6, -2.2, 2, 7.2, 1.6, 2.6, p['c'], (-8, 0, 0)); r.lr('body', -5, -1.1, -2.9, 1.9, 2, 5, p['b'])
    r.b('body', -5, 1, 2.6, 7, 10, 1, p['b'], (0, 0, 6), anim='cape', force=.5, piv=(0, 1, 2.8)); r.b('right_arm', -4, -2.7, -3, 5.4, 5.4, 6, p['b'], (0, 0, -4))
    # small pug nose, small ears, white hair cropped to the skull: a skin of .2, set back at the temples (painted hairline in visage_danseur)
    r.b('head', -.6, -3.8, -4.6, 1.2, 1, .8, p['p']); r.lr('head', -4.5, -4.6, -.7, .7, 1.6, 1.4, p['p'])
    r.b('head', -2.1, -8.2, -4.1, 4.2, .4, 1.3, 'er_ras'); r.b('head', -4.1, -8.2, -2.9, 8.2, .4, 7.1, 'er_ras')
    r.lr('head', -4.2, -7.9, -1.9, .4, 1.6, 6.1, 'er_ras'); r.lr('head', -4.2, -6.4, .9, .4, 1.9, 3.3, 'er_ras'); r.b('head', -4.1, -7.9, 3.8, 8.2, 4, .4, 'er_ras')
    etui(r, 4.9, p['c'], p['t'], long=4)
def tleilaxu(r):
    p = H.P['et']
    jambes(r, p['b'], p['s'], None, 4); bras(r, p['a'], p['c'], p['p'], 5.8); buste(r, p['a']); robe(r, p['a'], 11.6, bord=p['c'], cote=p['b'])
    r.b('body', -1.9, .2, -3.05, 3.8, 10, .8, p['b'], bord=p['c'])
    for y in (1.6, 4, 6.4): r.b('body', -.6, y, -3.7, 1.2, 1.2, .9, p['m'])
    H.ceinture(r, p, sacs=False, boucle=p['m'])
    # wide yoke and a stiff collar behind the head
    r.b('body', -5.4, -.9, -3.3, 10.8, 2.2, 6.8, p['b'], bord=p['c']); r.b('body', -5, -4.6, 3, 10, 5, 1, p['a'], (10, 0, 0), bord=p['c']); r.lr('body', -5.6, -3.4, -.4, 1, 3.6, 4.2, p['a'], bord=p['c'])
    # case of sealed samples on the hip
    r.b('body', 4.7, 10.4, -2.2, 2.2, 4, 4.4, 'cuir'); r.b('body', 5, 9.7, -1.7, 1.2, 1.2, 1.1, p['l']); r.b('body', 5, 9.7, .5, 1.2, 1.2, 1.1, p['m'])
    # low cap, pointed ears, thin nose
    r.b('head', -4.4, -9, -4.3, 8.8, 1.9, 8.8, p['b'], bord=p['c']); r.b('head', -4.3, -7.4, .8, 8.6, 2.6, 3.7, p['b'])
    r.b('head', -.5, -4.4, -4.8, 1, 2, 1, p['p']); r.lr('head', -4.8, -5, -.9, .9, 2.4, 1.9, p['p']); r.lr('head', -5, -6.6, -.1, .8, 2, 1.2, p['p'], (0, 0, -14))

# ---------------------------------------------------------------- back from the Scattering
def matre(r):
    """a coat that hides everything, lined with saffron; no armour, no weapon in sight"""
    p = H.P['em']
    jambes(r, p['b'], p['s'], p['a'], 6); bras(r, p['a'], p['c'], p['s'], 5.2); buste(r, p['b'])
    r.lr('body', -4.8, -.3, -3.5, 3.7, 11.2, 1.2, p['a'], bord=p['c']); r.b('body', -1.2, .6, -3.1, 2.4, 9.4, .8, p['b'])
    r.b('body', -4.9, 9.4, -3.8, 9.8, 1.5, 7, p['t']); r.b('body', -1.1, 9.1, -4.2, 2.2, 2.1, .9, p['m'])
    r.lr('body', -4.8, 10.8, -3.4, 4, 11.2, .9, p['a'], (0, 0, 3), (-3, 10.8, 0), anim='pan', force=.5, bord=p['c']); H.cotes(r, p['a'], 10.6)
    r.b('body', -4.8, 10.6, 2.3, 9.6, 11.6, .9, p['a'], anim='cape', force=.5, piv=(0, 11, 2.4), bord=p['c'])
    # pointed shoulder cape and high flared collar, saffron inside
    r.b('body', -5.3, -.7, 2.2, 10.6, 6.4, 1.2, p['a'], bord=p['c']); r.lr('right_arm', -4.4, -3, -3, 5.7, 3.8, 6, p['a'], (0, 0, -10), bord=p['c'])
    r.b('body', -4.6, -4, 2.6, 9.2, 4.6, .9, p['a'], (-12, 0, 0)); r.b('body', -4.1, -3.7, 2.1, 8.2, 4, .8, p['c'], (-12, 0, 0)); r.lr('body', -5.4, -2.9, -2.6, 1, 3.4, 5.4, p['a'], (0, 0, -14), bord=p['c'])
    r.lr('head', -2, -4, -4.62, 1, 1, .5, 'er_iris')
def matretrooper(r):
    p = H.P['eh']
    jambes(r, p['a'], p['b'], p['m'], 5.4); bras(r, p['a'], p['b'], p['s']); buste(r, p['a'])
    # slats laced on the chest and the back, one saffron slat
    for i, y in enumerate((.4, 2.9, 5.4, 7.6)): r.b('body', -4.3+.15*i, y, -3.9, 8.6-.3*i, 2.2, 1.4, p['c'] if i == 1 else p['m'], bord='er_acier2'); r.b('body', -4.3, y, 2.4, 8.6, 2.2, 1.2, p['m'], bord='er_acier2')
    r.lr('body', -3.6, -.5, -3.4, 1.4, 1.3, 6.6, p['s'])
    H.ceinture(r, p, boucle=p['m']); r.lr('body', -4.6, 10.8, -3.4, 4, 5, 1, p['m'], (0, 0, 4), (-3, 10.8, 0), anim='pan', force=.5, bord='er_acier2'); H.cotes(r, p['b'], 4.6); r.b('body', -4, 11, 2.4, 8, 5, 1, p['b'], anim='cape', force=.4, piv=(0, 11, 2.4))
    r.lr('right_arm', -4.6, -3.4, -3, 5.6, 2.2, 6, p['m'], (0, 0, -8), bord='er_acier2'); r.lr('right_arm', -4.4, -1, -2.9, 5.2, 1.8, 5.8, p['c'], (0, 0, -8)); r.lr('right_leg', -2.2, 4.6, -3.5, 4.4, 3, 1.2, p['m'], bord='er_acier2')
    # steel hat with a wide sloping brim, chin strap
    r.b('head', -3.6, -10.4, -3.6, 7.2, 1.6, 7.2, p['m']); r.b('head', -4.7, -9.2, -4.7, 9.4, 2, 9.4, p['m'], bord='er_acier2'); r.b('head', -5.9, -7.4, -5.9, 11.8, 1, 11.8, 'er_acier2'); r.b('head', -4.8, -8.2, -4.95, 9.6, .9, 9.9, p['c'])
    r.b('head', -4.6, -6.4, 2.6, 9.2, 5.4, 2.2, p['b']); r.lr('head', -4.75, -6.4, -1.9, .7, 6.6, 1.1, 'cuir'); r.b('head', -4.6, -.3, -2.3, 9.2, .7, 1.7, 'cuir')
    etui(r, 4.9, 'cuir', p['m'], long=6)

# ---------------------------------------------------------------- Rakis
def rakispriest(r):
    """chalk robe, wide terracotta stole, hem and hat in rings like the body of a worm"""
    p = H.P['er']
    jambes(r, p['b'], 'c_cuir', None, 3); bras(r, p['a'], p['c'], p['p'], 5.8); buste(r, p['a'])
    robe(r, p['a'], 11.4, cote=p['b'])
    for i, y in enumerate((14.6, 17.2, 19.8)): r.b('body', -4.2-.1*i, y, -3.5, 8.4+.2*i, 1.2, .9, p['b'], anim='pan', force=.6, piv=(0, 11, -2.8)); r.b('body', -4.2, y, 2.8, 8.4, 1.2, .9, p['b'], anim='cape', force=.5, piv=(0, 11, 2.4))
    r.lr('body', -3.9, -.2, -3.9, 2.4, 15.4, 1, p['c'], bord=p['m'], anim=None); H.ceinture(r, p, sacs=False, boucle=p['m'])
    r.b('body', -5.3, -.9, -3.3, 10.6, 2.1, 6.8, p['c'], bord=p['m']); epaules(r, p['a'], bord=p['b'], w=5.9)
    r.b('body', -3.2, .6, 2.7, 6.4, 13, .9, p['c'], anim='cape', force=.4, piv=(0, 0, 2.6), bord=p['m'])
    # hat of three rings, cloth on the nape and the cheeks
    for y, w, m in ((-8.6, 9.8, 'b'), (-10.4, 8.8, 'a'), (-12, 7.4, 'b')): r.b('head', -w/2, y, -w/2, w, 1.9, w, p[m])
    r.b('head', -4.95, -7.2, -4.95, 9.9, .9, 9.9, p['c']); r.b('head', -4.7, -6.4, 2.4, 9.4, 7, 2.4, p['a']); r.lr('head', -5, -6.4, -2.6, 1.1, 6.8, 5.2, p['a'])
    # small water flask, key ring of the temple
    r.b('body', -6, 10.4, -1.6, 1.8, 3.8, 3, 'c_cuir'); r.b('body', 4.7, 10.6, -1, .9, 3, 2, p['m'])

# ---------------------------------------------------------------- the old soldiers
def tegveteran(r):
    """an old uniform taken out of the chest: patched, washed out, kept clean"""
    p = H.P['ev']
    jambes(r, p['a'], p['s'], p['b'], 5); bras(r, p['a'], p['b'], 'cuir'); buste(r, p['a'])
    H.pans(r, p['a'], p['a'], long=6.4, larg=8.2, bord=p['b']); H.cotes(r, p['a'], 5.6, bord=p['b'])
    r.lr('body', -4.2, 1.4, -3.4, 3.2, 2.8, .9, p['b']); r.lr('body', -4.2, 1.2, -3.7, 3.2, 1, .9, p['a']); r.b('body', -.6, 0, -3.2, 1.2, 9.6, .8, p['b'])
    # row of plain service bars, one more per campaign
    for i, m in enumerate((p['c'], 'er_blanchi', p['c'])): r.b('body', 1.2+i*1.05, 4.7, -3.4, .9, 1.4, .9, m)
    # patches: right elbow, skirt of the coat
    r.b('right_arm', -3.95, 2, -1.4, .9, 3, 3, p['t']); r.b('body', .6, 13.6, -3.6, 3, 2.8, .9, p['t'], anim='pan', force=.6, piv=(0, 11, -2.8))
    H.ceinture(r, p, boucle=p['m']); r.b('body', -5.2, 4, -3.75, 10.4, 1.5, .8, 'cuir', (0, 0, 42)); r.b('body', -3.6, 3.6, 2.5, 7.2, 1.5, .8, 'cuir', (0, 0, -42))
    # blue-grey scarf, rolled blanket and flask on the back
    r.b('body', -4.6, -1.2, -3.5, 9.2, 2.1, 7, p['c']); r.b('body', 1.2, .6, -3.95, 1.8, 3.6, .9, p['c'], (0, 0, -6))
    r.b('body', -5.2, 1.4, 2.9, 10.4, 3, 3, p['t']); r.lr('body', -3.6, 1.2, 2.8, 1, 3.4, 3.3, 'cuir'); r.b('body', -3, 5, 2.8, 6, 4.6, 2, p['b']); r.b('body', -3.1, 4.9, 2.7, 6.2, 1.9, 2.4, p['a'])
    epaules(r, p['a'], bord=p['b']); r.lr('right_arm', -3.6, -3.5, -1.2, 4, .8, 2.4, p['c'])
    # flat field cap pulled to one side
    r.b('head', -4.7, -8, -4.7, 9.4, 1.5, 9.4, p['b']); r.b('head', -5.2, -9.4, -4.9, 10.2, 1.8, 10, p['a'], (0, 0, -5)); r.b('head', 2, -8.1, -5.1, 1.5, 1.5, .8, p['m'])

# ---------------------------------------------------------------- faces painted on the skin (heads without variants)
def peint(im, lignes, couleurs):
    for y, l in enumerate(lignes):
        for x, c in enumerate(l):
            if c != '.': im.putpixel((8+x, 8+y), H.rgb(couleurs[c])+(255,))
def visage_danseur(im):   # round, no chin, two black buttons, tiny mouth: the same for all
    peint(im, ('sshhhhss', 'ssssssss', 'ssssssss', 'ssssssss', 'snssssns', 'sossssos', 'ossbbsso', 'oossssoo'), dict(s='dccdbb', o='c2b09c', n='121114', b='8f6a60', h='b7ab9c'))
def visage_maitre(im):    # grey, eyes small and close together, small teeth
    peint(im, ('ssssssss', 'ssssssss', 'ssssssss', 'ssoccoss', 'csnccnsc', 'ccsssscc', 'ssbddbss', 'csccccsc'), dict(s='989a98', o='6d7071', c='848787', n='1a1718', b='4d4748', d='cfcaba'))

# job: (drawing function, palette of H.base, 1 for a woman, heads, painter). heads: (kind, sex) = set of 20 heads made by jeux_tetes, None = one head.
# Each job also needs its name dune.errant.<job> in every language.
METIERS = dict(
  fishspeaker=(fishspeaker, 'ef', 1, ('at', 'f', 'voile'), None), fishcommander=(fishcommander, 'eg', 1, None, None),
  facedancer=(facedancer, 'ed', 0, None, visage_danseur), tleilaxu=(tleilaxu, 'et', 0, None, visage_maitre),
  matre=(matre, 'em', 1, ('at', 'f', 'nue'), None), matretrooper=(matretrooper, 'eh', 0, ('at', 'm', 'chapeau'), None),
  rakispriest=(rakispriest, 'er', 0, ('fr', 'm', 'voile'), None), tegveteran=(tegveteran, 'ev', 0, ('at', 'm', 'gris'), None))

# the four speakers (late_faces_dune.py): same tools, one face each
import late_faces_dune
LFC_UN = {}
for _n, _g in late_faces_dune.metiers(globals()).items(): METIERS[_n] = _g[:5]; LFC_UN[_n] = _g[5]
import envoys_dune   # five more, on the calm steps of era 3 (dune_zz_envoys.js)
for _n, _g in envoys_dune.metiers(globals()).items(): METIERS[_n] = _g[:5]; LFC_UN[_n] = _g[5]
import suboid_dune   # the people of the Ix memory (dune_sbo.js): the worker has twenty heads
for _n, _g in suboid_dune.metiers(globals()).items():
    METIERS[_n] = _g[:5]
    if _g[5] is not None: LFC_UN[_n] = _g[5]
def visage(h, v, femme, casque=False):
    """a face of the Houses (tetes_dune.py) with other features, under our own name: the faces of the Houses stay as they are.
    Men: clean-shaven. Women: thin brows, small mouth, light jaw, no scar; under a helmet, locks of hair at its edge."""
    garde = T.VISAGES[v]; ton, sour, oeil, nez, oreille, mach, bouche, marque = garde
    if femme: neuf = (ton, 0, 0 if oeil in (1, 2, 4) else oeil, (0, 1, 0, 1)[v % 4], 0, (0, 4, 0)[v % 3], 0, 'taches' if marque == 'taches' else None)
    else: neuf = garde[:7]+(None if marque == 'mal_rase' else marque,)
    T.VISAGES[v] = neuf
    try: r = T.visage(h, v, femme)
    finally: T.VISAGES[v] = garde
    r.nom = f'er_v{h}{v:02d}{"f" if femme else "m"}{"c" if casque else ""}'
    if femme:
        c = T.m_(MAT[T.TEINTES[(v+v//10) % len(T.TEINTES)]])
        r.lr('head', -3, -5.15-.2*(v % 2), -4.32, 1.9, .28, .3, c, (0, 0, (-5, 0, 5)[v % 3]))
        if casque:
            r.b('head', -4.2, -6.1, -4.5, 8.4, .7, .5, c); r.lr('head', -4.35, -5.7, -4.45, .8, (3.6, 2.6, 4.2)[v % 3], 2.4, c)
            if v % 2: r.b('head', -3.6, -5.6, -4.5, 2.6, .5, .45, c)
    return r

from tetes_traits import RARE
def jeux_tetes(reliefs):
    """adds the heads of the wanderers to relief/_tetes.json: hair of the Houses, faces of visage() above, grey hair written here.
    The skins are all named male1: the set of a woman is stored under both sexes."""
    man = json.load(open(reliefs[0]+'/relief/_tetes.json')); t = man['tetes']; nv = man['nv']
    gris = []
    for i, (cut, c) in enumerate((('peigne', 'hr_gris'), ('court', 'er_blanchi'), ('raie', 'hr_gris'), ('court', 'hr_gris'))):
        r = R(f'er_gris{i}'); T.hair(r, cut, c, False, -6.6, False); r.b('head', -4.35, -5.6, 3.3, 8.7, 4.2, 1.1, c); r.lr('head', -4.35, -5.6, .9, 1, 3.4, 3, c); r.ecrit(reliefs); gris.append(r.nom)
    for n, (_, _, _, h, _) in METIERS.items():
        if not h: continue
        mai, sexe, mode = h
        def tete(v):
            r = visage(mai, v, sexe == 'f', sexe == 'f' and mode == 'voile'); r.ecrit(reliefs); face = [r.nom]
            if mode == 'voile': return face                                            # face alone
            if mode == 'gris': return face+[gris[(v*3+v//4) % 4]]
            w = v-4 if sexe == 'f' and v in RARE else v                                  # the hair of these two also carries a scar
            return face+t[mai+('_ha' if mode == 'chapeau' else '_ra')][sexe][w][1:]     # under a hat, bare head
        l = [tete(LFC_UN[n])]*nv if n in LFC_UN else [tete(v) for v in range(nv)]; t['er_'+n] = dict(m=l, f=l); man['jeux']['er_'+n] = 'er_'+n
    for d in reliefs: json.dump(man, open(d+'/relief/_tetes.json', 'w'), separators=(',', ':'))
    return man

def ecrire(reliefs, mc):
    """reliefs, base textures, heads; returns the entry of _regles.json"""
    jeux_tetes(reliefs)
    for n, (f, h, fem, _, peintre) in METIERS.items():
        r = R('er_'+n); f(r); r.ecrit(reliefs)
        for t in 'abdw':
            im = H.base(h, 'garde', 'a' if peintre else 'abdw'[LFC_UN[n] % 4] if n in LFC_UN else t, bool(fem))   # painted faces: one skin tone
            if peintre: peintre(im)
            for d in mc:
                q = f'{d}/textures/entity/citizen/errants'; os.makedirs(q, exist_ok=True); im.save(f'{q}/{n}male1_{t}.png')
    return dict(defaut='er_'+next(iter(METIERS)), **{n: 'er_'+n for n in METIERS})

def planche(reliefs, mc, sortie, yaws, S=9, jobs=None, tetes=None):
    """one row per job, one column per yaw, with the head variants tetes (a number, or one per column)"""
    import numpy as np, apercu_relief as A
    from PIL import Image, ImageDraw
    jobs = jobs or list(METIERS); o = lambda f: np.array(Image.open(f).convert('RGBA')); W, Ht = 30*S, 48*S
    man = json.load(open(f'{reliefs[0]}/relief/_tetes.json'))['tetes']
    s = Image.new('RGB', (W*len(yaws), (Ht+18)*len(jobs)), (24, 22, 20)); d = ImageDraw.Draw(s)
    couche = lambda n: (json.load(open(f'{reliefs[0]}/relief/{n}.json')), o(f'{reliefs[0]}/textures/relief/{n}.png'))
    for k, n in enumerate(jobs):
        y0 = k*(Ht+18); d.text((6, y0+3), n, fill=(240, 230, 210))
        for j, y in enumerate(yaws):
            v = tetes[j] if tetes else 1
            skin = o(f'{mc[0]}/textures/entity/citizen/errants/{n}male1_{"abdw"[v % 4]}.png')
            rel = [couche('er_'+n)]+[couche(c) for c in (man['er_'+n]['m'][v] if 'er_'+n in man else [])]
            s.paste(A.rendu(skin, rel, y, S, ciel=18), (j*W, y0+18))
    s.save(sortie)

if __name__ == '__main__':
    a = sys.argv[1:]; reliefs, mc = a[0].split(','), a[1].split(','); e = ecrire(reliefs, mc)
    for d in reliefs:
        f = d+'/relief/_regles.json'; g = json.load(open(f)); g['citoyens']['errants'] = e; json.dump(g, open(f, 'w'), indent=1)
    if '--preview' in a:
        i = a.index('--preview'); planche(reliefs, mc, a[i+1], [float(y) for y in a[i+2:]] or [0, 35, 90, 180])
