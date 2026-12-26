"""The wanderers of the late eras: original groups of the pack, drawn for its missions (not taken from the books or the films).
usage: errants_dune.py <assets/dune_pillards[,other]> <assets/minecolonies[,other]> [--preview out.png [yaw...]]
Marker: "dune:errants/<job>" (PnjRenderer). A mission asks for one with "<troop>@<job>" (dune_ops.js, opsSummon).
lampwarden: guards of a road of lamps   mummer: masked infiltrators    consul, levy: the Cinder Court and its men
cantor: keepers of the wells            pennon: old soldiers of the Grey Pennon"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import habitants_dune as H, tetes_dune as T
from relief_pillards import R, MAT
P = H.P
MAT.update(er_sarc='2f5456', er_sarc2='1f393c', er_os='cdc2a2', er_bronze='94703c', er_nuit='1c2226',
  er_cendre='74706a', er_cendre2='4d4b49', er_prune='55394a', er_masque='ddd6c6', er_suie='232224',
  er_braise='7d3a22', er_braise2='54261a', er_charbon='252224', er_cuivre='b5865c', er_lin='c8b496',
  er_ocre='b0853c', er_ocre2='7c5b28', er_craie='dad1bb', er_soir='3b4863', er_soir2='28324a',
  er_ard='5d6670', er_ard2='3d454e', er_vin='5c2c30', er_selle='6b4a30', er_gris='8f8c86')
P.update(
  el=dict(a='er_sarc', b='er_sarc2', c='er_bronze', m='er_bronze', s='er_nuit', l='lueur_o', t='er_os', p='peau_c', n='er_os'),
  em=dict(a='er_cendre2', b='er_suie', c='er_prune', m='acier', s='er_suie', l='lueur_b', t='er_cendre', p='peau_h', n='er_prune'),
  ec=dict(a='er_braise', b='er_charbon', c='er_cuivre', m='er_cuivre', s='er_charbon', l='lueur_o', t='er_lin', p='peau_c', n='er_cuivre'),
  eo=dict(a='er_ocre', b='er_soir', c='er_soir2', m='er_ocre2', s='er_selle', l='lueur_o', t='er_craie', p='peau_f', n='er_ocre2'),
  ep=dict(a='er_ard', b='er_ard2', c='er_vin', m='acier', s='er_nuit', l='lueur_b', t='er_gris', p='peau_c', n='er_vin'))


def visage(r, p): H.nez(r, p); H.oreilles(r, p); r.lr('head', -3.3, -5.6, -4.3, 2.4, .5, .6, 'cheveu')

def jambes(r, tissu, botte, bord):
    r.lr('right_leg', -2.5, -.2, -2.5, 5, 7, 5, tissu); r.lr('right_leg', -2.7, 6.2, -2.8, 5.4, 4.6, 5.6, botte, bord=bord); r.lr('right_leg', -2.8, 10.4, -3.9, 5.5, 1.7, 6.8, botte)

def lampwarden(r):
    p = P['el']; H.nez(r, p)
    # lantern helm: open cage over the brow, a lit core, a wide cap; the face shows between two cheek bars
    r.b('head', -4.8, -8.6, -4.8, 9.6, 2.4, 9.6, p['a'], bord=p['c']); r.b('head', -4.7, -6.4, -1.4, 9.4, 6.6, 6.2, p['b']); r.lr('head', -4.9, -6.4, -5, 1.6, 6.2, 3.8, p['a'], bord=p['c'])
    r.b('head', -3, -12, -3, 6, 3.6, 6, p['l']); r.lr('head', -3.9, -12.2, -3.9, 1.1, 3.9, 1.1, p['c']); r.lr('head', -3.9, -12.2, 2.8, 1.1, 3.9, 1.1, p['c'])
    r.b('head', -4.7, -13.3, -4.7, 9.4, 1.4, 9.4, p['c']); r.b('head', -3, -14.4, -3, 6, 1.3, 6, p['a']); r.b('head', -.8, -15.8, -.8, 1.6, 1.6, 1.6, p['c'])
    # bone breastplate in three steps over a quilted coat
    r.b('body', -5, -1.4, -3.4, 10, 2.4, 6.8, p['b'], bord=p['c']); r.b('body', -4.7, .8, -2.9, 9.4, 9, 5.8, p['a'])
    for i in range(3): r.b('body', -4+.5*i, 1.2+2.5*i, -3.8+.12*i, 8-i, 2.7, 1.2, p['t'], bord=p['c'])
    r.b('body', -4.9, 9, -3.1, 9.8, 2, 6.2, p['s']); r.b('body', -1.2, 8.7, -3.8, 2.4, 2.6, 1, p['c'])
    H.pans(r, p['a'], p['a'], 9.4, 5.2, p['t']); H.cotes(r, p['b'], 7.6, p['c']); jambes(r, p['b'], p['s'], p['c'])
    # ring shoulders
    r.lr('right_arm', -4.6, -3.3, -3.3, 5.8, 1.7, 6.6, p['t'], (0, 0, -7), bord=p['c']); r.lr('right_arm', -4.2, -1.8, -3, 5.4, 2.4, 6, p['a'], (0, 0, -4), bord=p['c']); r.lr('right_arm', -3.5, .4, -2.5, 4.8, 5.8, 5, p['b'])
    r.lr('right_arm', -3.9, 5.8, -2.9, 5.4, 3.4, 5.8, p['t'], bord=p['c']); r.lr('right_arm', -3.5, 9, -2.5, 4.8, 1.3, 5, p['s'])
    # spare lamp at the hip, oil flask on the back
    r.b('body', 4.8, 10.6, -1.5, 2.6, 3.2, 2.8, p['l'], (0, 0, -4)); r.b('body', 4.5, 9.8, -1.9, 3.2, 1, 3.6, p['c'], (0, 0, -4)); r.b('body', 4.5, 13.6, -1.9, 3.2, .9, 3.6, p['c'], (0, 0, -4))
    r.b('body', -2.6, 1.4, 2.7, 5.2, 6.8, 2.8, p['c']); r.b('body', -2.9, 2.6, 2.6, 5.8, .9, 3.2, p['s']); r.b('body', -2.9, 6.2, 2.6, 5.8, .9, 3.2, p['s'])

def mummer(r):
    p = P['em']
    # smooth mask cut in two tones, two slits, under a hood with hanging flaps
    r.b('head', -4.3, -7.2, -5.1, 4.4, 7.4, 1.5, 'er_masque'); r.b('head', .1, -7.2, -5.1, 4.2, 7.4, 1.5, p['c']); r.b('head', -.4, -7.4, -5.5, .8, 7.8, .9, p['s'])
    r.lr('head', -3.4, -4.8, -5.4, 2.2, .8, .7, p['s']); r.b('head', -1.4, -1.8, -5.4, 2.8, .6, .7, p['s'])
    r.b('head', -5, -9.4, -4.4, 10, 2.5, 10, p['b']); r.lr('head', -5.2, -7.4, -4.2, 1.3, 7.8, 9.4, p['b']); r.b('head', -4.9, -7.4, 3.9, 9.8, 9.4, 1.7, p['b']); r.b('head', -4.8, -8.3, -5.2, 9.6, 1.1, 1.3, p['t'])
    r.b('head', -3.4, -10.4, -2.4, 6.8, 1.3, 7, p['b'], (8, 0, 0)); r.lr('head', -5.6, -1.4, -3.4, 1.1, 5.4, 4.2, p['t'], (0, 0, 7), (-5, -1.4, 0), bord=p['c'])
    # wrapped chest, cloak of torn strips of uneven length
    r.b('body', -4.6, .2, -2.8, 9.2, 9.6, 5.6, p['a'])
    for i in range(4): r.b('body', -4.8, 1+2.3*i, -3.2, 9.6, 1.1, 6.4, p['t'] if i % 2 else p['b'], (0, 0, 5 if i % 2 else -5), (0, 1.5+2.3*i, 0))
    r.b('body', -5.4, -1.6, -3.5, 10.8, 2.6, 7, p['t'], bord=p['b'])
    for i, l in enumerate((13, 17, 11.5, 16, 12.5)): r.b('body', -5.4+2.2*i, .6, 3+.12*(i % 2), 2.1, l, .9, (p['b'], p['t'], p['c'], p['a'], p['t'])[i], (4, 0, 0), (0, .6, 3), 'cape', bord=p['s'])
    for i, l in enumerate((6, 8.4, 5)): r.b('body', -4.4+3*i, 10.6, -3.2-.1*(i % 2), 2.8, l, .9, (p['a'], p['c'], p['t'])[i], anim='pan', force=.6, piv=(0, 10.8, -3), bord=p['s'])
    H.cotes(r, p['a'], 5.4, p['s']); r.b('body', -4.8, 9.4, -3, 9.6, 1.6, 6, 'cuir'); jambes(r, p['a'], p['s'], p['t'])
    r.lr('right_arm', -4, -3, -2.9, 5.3, 2.8, 5.8, p['t'], (0, 0, -7), bord=p['b']); r.lr('right_arm', -3.4, -.2, -2.4, 4.7, 6.2, 4.8, p['a'])
    for i in range(3): r.lr('right_arm', -3.7, 5+1.7*i, -2.7, 5.1, 1, 5.4, p['t'] if i % 2 == 0 else p['b'], (0, 0, 6*(-1)**i), (-1, 5.5+1.7*i, 0))
    r.b('body', -6, 8.6, -2.8, 1, 6.4, 1.6, p['m'], (24, 0, 5)); r.b('body', -6.2, 7.2, -2.9, 1.4, 1.8, 1.9, 'cuir', (24, 0, 5), (-5.5, 11.8, -2))

def consul(r):
    p = P['ec']; H.nez(r, p)  # no heavy brows: a woman's face
    r.lr('head', -4.7, -7.4, -4.6, 1.5, 5.2, 2.6, 'cheveu')
    # hair drawn back in a tied coil; stiff collar in five steps standing behind the head
    r.b('head', -4.6, -8.9, -4.4, 9.2, 2, 9, 'cheveu'); r.lr('head', -4.8, -7.4, -2.2, 1, 5.4, 6.8, 'cheveu'); r.b('head', -4.4, -7.4, 3.8, 8.8, 7, 1.2, 'cheveu'); r.b('head', -2, -8.2, 4.6, 4, 4, 2.6, 'cheveu'); r.b('head', -2.3, -6.8, 4.5, 4.6, 1, 3, p['n'])
    for x, w, h in ((-7.4, 3, 5.4), (-4.6, 3, 8.2), (-1.8, 3.6, 10.4), (1.6, 3, 8.2), (4.4, 3, 5.4)):
        r.b('body', x, -h, 7.4-.5*(abs(x+w/2) > 2)-1.1*(abs(x+w/2) > 5), w, h+1.6, 1, p['b'] if w == 3.6 or abs(x+w/2) > 5 else p['a'], (-6, 0, 0), (0, 1, 7)); r.b('body', x, -h-.8, 7.3-.5*(abs(x+w/2) > 2)-1.1*(abs(x+w/2) > 5), w, 1, 1.2, p['n'], (-6, 0, 0), (0, 1, 7))
    r.b('body', -7, -.8, 2.6, 14, 2.4, 4.8, p['b'], bord=p['n'])
    r.b('body', -3.9, -1.7, -3, 7.8, 2.2, 6.4, p['b'], bord=p['n'])
    # closed coat, three overlapping tiers down to the boots
    r.b('body', -4.7, .3, -2.9, 9.4, 9.6, 5.8, p['a']); r.b('body', -5.2, -.4, -3.3, 10.4, 3.2, 6.6, p['b'], bord=p['n'])
    r.b('body', -1, 2.6, -3.6, 5, 7.2, .9, p['b'], bord=p['n'])
    for i in range(3): r.b('body', -.4, 3.4+2*i, -4, 1.1, 1.1, .7, p['n'])
    r.b('body', -4.9, 9.2, -3.2, 9.8, 1.8, 6.4, p['s'], bord=p['n'])
    for i, (y, l) in enumerate(((10.6, 4.4), (14.4, 4), (17.8, 3.6))):
        m, e = (p['a'], p['b'])[i % 2], .3*i
        r.b('body', -4.9-e, y, -3.4-e, 9.8+2*e, l, 1, m, anim='pan', force=.4, piv=(0, 10.8, -3), bord=p['n']); r.b('body', -4.9-e, y, 2.5+e, 9.8+2*e, l, 1, m, anim='cape', force=.4, piv=(0, 10.8, 2.6), bord=p['n'])
        r.lr('body', -5.5-e, y, -2.8-e, 1, l, 5.6+2*e, m, (0, 0, 3), (-5, 10.6, 0), bord=p['n'])
    r.lr('right_leg', -2.6, 0, -2.6, 5.2, 9.4, 5.2, p['b']); r.lr('right_leg', -2.7, 9.4, -3.7, 5.3, 2.7, 6.4, p['s'])
    r.lr('right_arm', -4.4, -3.4, -3.2, 5.8, 2.4, 6.4, p['b'], (0, 0, -9), bord=p['n']); r.lr('right_arm', -3.6, -1.2, -2.6, 4.9, 7, 5.2, p['a']); r.lr('right_arm', -4.3, 5.4, -3.2, 5.9, 3, 6.4, p['b'], bord=p['n']); r.lr('right_arm', -3.4, 8.2, -2.4, 4.7, 2, 4.8, p['s'])

def levy(r):
    p = P['ec']; H.nez(r, p)
    # squat pot helm with a neck roll and square cheek guards
    r.b('head', -4.9, -9.2, -4.9, 9.8, 3.2, 9.8, p['s'], bord=p['c']); r.b('head', -3.8, -10.2, -3.8, 7.6, 1.2, 7.6, p['s']); r.b('head', -5.4, -6.5, -5.5, 10.8, 1.1, 10.9, p['s']); r.b('head', -.7, -10.6, -5.7, 1.4, 5.2, 11, p['c']); r.lr('head', -5.1, -5.6, -3.8, 1.3, 5.2, 4.4, p['s'], bord=p['c']); r.b('head', -4.9, -5.6, .6, 9.8, 5, 4.4, p['b']); r.b('head', -5, -1.4, 3.2, 10, 2, 2.4, p['a'])
    # quilted jacket: raised squares
    r.b('body', -4.7, .2, -2.9, 9.4, 9.6, 5.8, p['a'])
    for y in range(3):
        for x in range(3): r.b('body', -4.3+2.95*x, .8+2.8*y, -3.5, 2.6, 2.4, .9, p['a'] if (x+y) % 2 else 'er_braise2')
    r.b('body', -5, -1.4, -3.3, 10, 2, 6.6, p['b']); H.ceinture(r, p); H.pans(r, p['a'], p['a'], 5.4, 8.4, p['b']); H.cotes(r, p['a'], 4.6, p['b']); jambes(r, p['b'], p['s'], p['c'])
    r.lr('right_arm', -4.2, -3.1, -3, 5.4, 3.6, 6, p['s'], (0, 0, -6), bord=p['c']); r.lr('right_arm', -3.6, .4, -2.6, 4.9, 5.6, 5.2, p['a']); r.lr('right_arm', -3.7, 6, -2.7, 5.1, 3.4, 5.4, p['s'], bord=p['c'])
    # square shield slung on the back
    r.b('body', -4.6, .4, 3, 9.2, 10.4, 1.3, p['b'], bord=p['c']); r.b('body', -3.4, 1.8, 4.1, 6.8, 7.4, .8, p['a']); r.b('body', -1.1, 4, 4.7, 2.2, 2.8, .8, p['c'])

def cantor(r):
    p = P['eo']; visage(r, p)
    # wide shallow basin worn as a hat, water blue inside, with a cloth down the neck
    r.b('head', -4.8, -8.8, -4.8, 9.6, 2.2, 9.6, p['b'], bord=p['a']); r.b('head', -5.8, -10, -5.8, 11.6, 1.3, 11.6, p['t'], bord=p['a'])
    r.lr('head', -7.2, -11.8, -7.2, 1.5, 2, 14.4, p['t'], bord=p['a']); r.b('head', -5.8, -11.8, -7.2, 11.6, 2, 1.5, p['t'], bord=p['a']); r.b('head', -5.8, -11.8, 5.7, 11.6, 2, 1.5, p['t'], bord=p['a']); r.b('head', -5.8, -10.8, -5.8, 11.6, .8, 11.6, p['b'])
    r.b('head', -4.6, -6.8, 3.9, 9.2, 8.6, 1.3, p['t'], bord=p['b']); r.lr('head', -5, -6.8, -.8, 1, 6.6, 5.6, p['t'], bord=p['b'])
    # chalk robe, dusk blue stole, sand glass on the chest
    r.b('body', -4.7, 0, -2.9, 9.4, 10, 5.8, p['t']); r.b('body', -5.4, -1.8, -3.5, 10.8, 3, 7, p['b'], bord=p['a'])
    r.lr('body', -4.4, 1, -3.6, 2.6, 18.6, .9, p['b'], anim=None, bord=p['a'])
    r.b('body', -1.5, 2.6, -4, 3, .8, 2, p['m']); r.b('body', -1.1, 3.4, -3.8, 2.2, 1.6, 1.5, p['a']); r.b('body', -.5, 4.9, -3.6, 1, .8, 1, p['l']); r.b('body', -1.1, 5.6, -3.8, 2.2, 1.6, 1.5, p['a']); r.b('body', -1.5, 7.2, -4, 3, .8, 2, p['m'])
    r.b('body', -4.9, 9.4, -3.1, 9.8, 1.4, 6.2, p['a'])
    r.b('body', -4.8, 10.6, -2.9, 9.6, 10.4, 1, p['t'], anim='pan', force=.35, piv=(0, 10.8, -2.8), bord=p['a']); r.b('body', -4.8, 10.6, 2.2, 9.6, 10.4, 1, p['t'], anim='cape', force=.4, piv=(0, 10.8, 2.4), bord=p['a']); H.cotes(r, p['t'], 9.6, p['a'])
    r.lr('right_leg', -2.5, 0, -2.4, 4.9, 9.8, 4.8, p['t']); r.lr('right_leg', -2.6, 10.4, -3.5, 5, 1.6, 6, p['s'])
    r.lr('right_arm', -4, -3, -2.9, 5.4, 3, 5.8, p['b'], (0, 0, -6), bord=p['a']); r.lr('right_arm', -3.7, 0, -2.7, 5, 5, 5.4, p['t']); r.lr('right_arm', -4.4, 4.8, -3.3, 6, 3.8, 6.6, p['t'], bord=p['a']); r.lr('right_arm', -3.2, 8.4, -2.2, 4.4, 1.4, 4.4, p['p'])
    # rolled scores in a case on the back
    r.b('body', -4.4, 3, 3, 8.8, 2.6, 2.6, p['s'], (0, 0, -24), (0, 4, 4)); r.b('body', -5.2, 3.2, 3.2, 1.2, 2.2, 2.2, p['t'], (0, 0, -24), (0, 4, 4)); r.b('body', 4, 3.2, 3.2, 1.2, 2.2, 2.2, p['t'], (0, 0, -24), (0, 4, 4))

def pennon(r):
    p = P['ep']; visage(r, p); r.lr('head', -3.3, -5.7, -4.4, 2.4, .6, .7, 'er_gris')
    # felt hat with the brim pinned up on one side, grey hair
    r.b('head', -4.8, -10.6, -4.6, 9.6, 3.6, 9.4, p['b'], (0, 0, 3)); r.b('head', -5, -8.2, -4.9, 10, 1, 10, p['c']); r.b('head', -7.4, -7.3, -6.6, 12.4, .9, 13.4, p['b']); r.b('head', 4.9, -11.6, -5.6, .9, 5, 11.4, p['b']); r.b('head', 5.5, -10, -1, .8, 1.8, 1.8, p['m'])
    r.lr('head', -4.7, -6.8, -1.6, .9, 3, 5.8, 'er_gris'); r.b('head', -4.4, -6.8, 3.8, 8.8, 5.2, 1.1, 'er_gris')
    # long weathered coat, wide strap, one heavy shoulder plate
    r.b('body', -4.7, .2, -2.9, 9.4, 9.8, 5.8, p['a']); r.b('body', -4.8, -1.6, -3.2, 9.6, 2.2, 6.4, p['b']); r.lr('body', -4.5, .4, -3.5, 3.4, 3.4, .9, p['b'], (0, 0, 10)); r.b('body', -.8, 0, -3.8, 1.7, 12, .8, p['c'], (0, 0, -40), (0, 5.4, 0)); r.b('body', -.8, 0, 2.9, 1.7, 12, .8, p['c'], (0, 0, 40), (0, 5.4, 0))
    H.ceinture(r, p, True, p['m']); r.lr('body', -4.8, 10.8, -3, 4.4, 9, .9, p['a'], anim='pan', force=.5, piv=(-2.6, 11, -2.7), bord=p['b']); r.b('body', -4.7, 10.8, 2.3, 9.4, 9, .9, p['a'], anim='cape', force=.5, piv=(0, 11, 2.4), bord=p['b']); H.cotes(r, p['a'], 8, p['b']); jambes(r, p['b'], p['s'], p['a'])
    r.b('right_arm', -5, -3.9, -3.6, 6.4, 3, 7.2, p['m'], (0, 0, -8)); r.b('right_arm', -5.1, -1.2, -3.4, 5.8, 2.6, 6.8, p['m'], (0, 0, -4), bord=p['s']); r.b('right_arm', -4.6, -4.5, -1, 5.4, .9, 2, p['c'], (0, 0, -8))
    r.b('left_arm', -1.4, -2.8, -2.8, 5, 3.4, 5.6, p['a'], (0, 0, 5)); r.lr('right_arm', -3.5, .6, -2.5, 4.8, 5.8, 5, p['a']); r.lr('right_arm', -3.8, 6, -2.8, 5.3, 1.7, 5.6, p['b']); r.lr('right_arm', -3.4, 7.6, -2.4, 4.7, 2.6, 4.8, 'cuir')
    # bedroll and pack; the short pennon of the company on its staff
    r.b('body', -4.9, -.8, 3, 9.8, 2.8, 2.9, 'er_selle'); r.lr('body', -3.4, -1, 2.9, 1, 3.2, 3.2, p['s']); r.b('body', -3.7, 2.2, 2.8, 7.4, 6.6, 2.6, p['b'], bord=p['s'])
    r.b('body', 3.9, -13, 4.2, .9, 21, .9, 'er_selle'); r.b('body', 4.7, -12.6, 4.4, 5.6, 2.2, .6, p['t'], bord=p['c']); r.b('body', 4.7, -10.4, 4.4, 3.4, 1.8, .6, p['c'])

METIERS = dict(lampwarden=(lampwarden, 'el', 0), mummer=(mummer, 'em', 0), consul=(consul, 'ec', 1), levy=(levy, 'ec', 0), cantor=(cantor, 'eo', 0), pennon=(pennon, 'ep', 0))

def ecrire(reliefs, mc):
    """reliefs, base textures; returns the entry of _regles.json"""
    for n, (f, h, fem) in METIERS.items():
        r = R('er_'+n); f(r); r.ecrit(reliefs)
        for t in 'abdw':
            im = H.base(h, 'garde', t, bool(fem))
            for d in mc:
                q = f'{d}/textures/entity/citizen/errants'; os.makedirs(q, exist_ok=True); im.save(f'{q}/{n}male1_{t}.png')
    return dict(defaut='er_levy', **{n: 'er_'+n for n in METIERS})

if __name__ == '__main__':
    a = sys.argv[1:]; reliefs, mc = a[0].split(','), a[1].split(','); e = ecrire(reliefs, mc)
    for d in reliefs:
        f = d+'/relief/_regles.json'; g = json.load(open(f)); g['citoyens']['errants'] = e; json.dump(g, open(f, 'w'), indent=1)
    if '--preview' in a:
        import numpy as np, apercu_relief as A
        from PIL import Image, ImageDraw
        i = a.index('--preview'); yaws = [float(y) for y in a[i+2:]] or [0, 35, 90, 180]
        o = lambda f: np.array(Image.open(f).convert('RGBA')); S = 9; W, Ht = 30*S, 48*S
        s = Image.new('RGB', (W*(len(yaws)+1), (Ht+18)*len(METIERS)), (24, 22, 20)); d = ImageDraw.Draw(s)
        for k, n in enumerate(METIERS):
            skin = o(f'{mc[0]}/textures/entity/citizen/errants/{n}male1_a.png'); rel = [(json.load(open(f'{reliefs[0]}/relief/er_{n}.json')), o(f'{reliefs[0]}/textures/relief/er_{n}.png'))]
            y0 = k*(Ht+18); d.text((6, y0+3), n, fill=(240, 230, 210))
            for j, y in enumerate(yaws): s.paste(A.rendu(skin, rel, y, S, ciel=18), (j*W, y0+18))
            g = A.rendu(skin, rel, 25, 9, ciel=18); s.paste(g.crop((45, 0, 225, 288)).resize((W, Ht), Image.LANCZOS), (len(yaws)*W, y0+18))
        s.save(a[i+1])
