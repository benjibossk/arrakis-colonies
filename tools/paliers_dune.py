"""House armour tiers: recruit, trooper, (the existing guard outfit = tier 3), elite, champion. Same set for the player and the guards.
One draw function per outfit, same palette and heraldry as the guard of the House; the silhouette alone tells the tier:
  recruit  cloth, light straps, nothing on the shoulders      trooper   padded jacket, a few plates
  elite    heavy plate, wide shoulders, no cape               champion  the finest of the House, cape and high collar
Sources (film images stay private, see docs/HOUSE_STYLE.md for the list).
usage: paliers_dune.py <assets/dune_pillards[,other]> <assets/minecolonies[,other]>
       writes only the tiers: NPC reliefs, skins, rules, player outfits (habitants_dune.py calls ecrire() for a full run)"""
import json
import os
import sys

from relief_pillards import MAT, R
import habitants_dune as H
import tetes_dune as T
import paliers_autres as X                                  # drawings, colours and heads of the other Houses

MAT.update(ap_pale='878c84', ap_toile='5f5a48', ap_cuir='3b3128', ap_botte='1d1e1d',
           hp_vernis='1a1b21', hp_reflet='393c49', hp_lame='2d303d', hp_fil='6f7585', hp_toile='2a2724', hp_bande='45392f', hp_os='a39d8e')
# cloth painted on the skin under the relief (habitants_dune.base)
H.P['atr'] = dict(H.P['at'], b='a_nuit', c='a_vert', s='ap_botte')
H.P['att'] = dict(H.P['at'], a='ap_toile', b='ap_toile', c='ap_cuir', s='ap_botte')
H.P['ate'] = dict(H.P['at'], a='a_grisf', b='a_grisf', c='a_nuit', s='ap_botte')
H.P['atc'] = dict(H.P['at'], a='a_nuit', b='a_nuit', c='a_laiton', s='ap_botte')
H.P['hkr'] = dict(H.P['hk'], a='hp_toile', b='hp_toile', c='hp_bande')
H.P['hkt'] = H.P['hke'] = H.P['hkc'] = dict(H.P['hk'], a='h_noir', b='h_noir', c='h_sous')

RANGS = ('recruit', 'trooper', 'elite', 'champion')
MAISONS = dict(atreides=('at', 'atreides'), harkonnen=('hk', 'harkonnen'), corrino=('co', 'corrino'), fremen=('fr', 'fremen'), smugglers=('ct', 'contrebande'), bene_gesserit=('bg', 'benegesserit'))   # set -> prefix, MineColonies folder
PALIERS = {f'{m}_{g}': (f'{h}_{g}', d, h+g[0]) for m, (h, d) in MAISONS.items() for g in RANGS}   # set -> relief, House, palette of the skin
FERMES = ('atreides_elite', 'atreides_champion', 'harkonnen_trooper', 'harkonnen_elite', 'harkonnen_champion') + tuple(X.FERMES)   # closed helmets
TETES = dict(at_recruit='at_ca', at_trooper='at_ca', hk_recruit='hk_ca', **X.TETES)   # open faces: heads of the House's people

# wear of the closed helmets (planes as in tetes_dune.CASQUES): the shape never changes
_at = dict(griffe='a_nuit', plaque=('a_grisf', 'a_vert', 'a_beige'), poudre='8f7f63')
_hk = dict(griffe='h_arete', plaque=('h_cuir', 'h_arete', 'h_laque'), poudre='6b645a')
T.CASQUES['at_elite'] = dict(haut=(-4.8, 4.8, -7.5, -6.1, -6), bas=(-4.1, 4.1, -3.9, -.9, -5.7), cote=(5.9, -4.8, -.6, -3.4, .6), dessus=(-10.3, 4.1, -4, 4.8), cape=(-10.3, 4.1), lampes=((-3.5, -5.3, -5.3, 2.1, .6, .5),), **_at)
T.CASQUES['at_champion'] = dict(haut=(-4.8, 4.8, -7, -6.3, -5.9), bas=(-3.8, 3.8, -4.1, -.8, -5.6), cote=(5.1, -2.6, -.6, -3.6, 3.5), dessus=None, cape=(-10.2, 4), lampes=((-3.5, -5.5, -5.2, 2.2, .6, .5),), **_at)
T.CASQUES['hk_trooper'] = dict(haut=(-3.8, 3.8, -7.7, -6, -6.2), bas=(-2.8, 2.8, -2.9, -.5, -6), cote=(5.6, -6, -.6, -2.2, 2.6), dessus=(-10.8, 3, -3.6, 2.6), cape=(-10, 4.1), lampes=((1, -5.6, -6.55, 1.9, 1.5, .6),), **_hk)
T.CASQUES['hk_elite'] = dict(haut=(-5, 5, -7.1, -5.9, -5.9), bas=(-3.6, 3.6, -4.2, -.2, -6.2), cote=(6, -4.8, -1.7, -1.5, 1.7), dessus=None, cape=(-9.9, 4), lampes=((-3.3, -5.5, -5.45, 1.3, .7, .5),), **_hk)
T.CASQUES['hk_champion'] = dict(haut=(-4.5, 4.5, -8.7, -7.3, -5), bas=(-3.6, 3.6, -3, -.5, -6), cote=(5.1, -5.5, -.5, -3.6, 4.8), dessus=None, cape=(-10.2, 4), lampes=((-3.1, -4.95, -5.45, 1.3, .5, .5),), **_hk)


# ------------------------------------------------------------------ Atreides
def at_recruit(r):
    """green House uniform: peaked field cap, standing collar, belt with two buckles, skirted tunic, high boots"""
    v, c, n, o, k, bo = 'a_vert', 'a_clair', 'a_nuit', 'a_laiton', 'ap_cuir', 'ap_botte'
    b, lr = r.b, r.lr
    b('head', -4.7, -8.5, -4.7, 9.4, 1.9, 9.4, n); b('head', -5, -10.1, -4.9, 10, 1.8, 10.2, v, (-4, 0, 0), bord=c)
    b('head', -4, -10.8, -3.6, 8, 1.1, 8, v, (-4, 0, 0))
    b('head', -4, -7.3, -7, 8, .7, 2.6, n, (9, 0, 0)); b('head', -.8, -9.6, -5.5, 1.6, 1.4, .6, o)
    lr('head', -5.1, -8, -1.5, .6, 1.2, 4, c)
    # tunic
    b('body', -4.5, .1, -2.6, 9, 9.3, 5.2, v)
    b('body', -3.7, -1.6, -2.9, 7.4, 2, 5.8, n, bord=v); lr('body', -2.3, -1.2, -3.2, 1.4, .9, .5, o)
    b('body', -.6, .6, -3, 1.2, 8.6, .6, c)
    for y in (1.6, 3.6, 5.6): b('body', -.35, y, -3.25, .7, .7, .4, o)
    lr('body', -3.8, 2.2, -3, 2.6, 2.6, .7, v, bord=n); lr('body', -3.9, 2, -3.15, 2.8, .9, .7, c)
    b('body', -.8, -.9, -3.5, 1.6, 12, .6, k, (0, 0, 38), (0, 4.6, 0)); b('body', -.8, -.9, 2.8, 1.6, 12, .6, k, (0, 0, -38), (0, 4.6, 0))
    b('body', -3.3, 4, 2.5, 6.6, .9, .6, n)
    # belt, two buckles, skirt of the tunic, one pouch
    b('body', -4.8, 9.1, -3, 9.6, 1.7, 6, k); lr('body', -2, 8.9, -3.5, 1.2, 2.1, .7, o)
    lr('body', -4.7, 10.7, -3.1, 4.6, 4, .7, v, anim='pan', force=.5, piv=(-2.4, 10.7, -2.9), bord=c)
    b('body', -4.6, 10.7, 2.4, 9.2, 4, .7, v, anim='pan', force=.5, piv=(0, 10.7, 2.7), bord=c)
    lr('body', -5, 10.6, -2.5, .8, 4, 5, v, (0, 0, 5), piv=(-4.6, 10.6, 0), bord=c)
    b('body', 3.9, 9.8, -1.6, 2, 2.9, 3.2, k, bord=bo); b('body', 3.8, 9.6, -1.75, 2.2, 1, 3.5, bo)
    # sleeves, flat shoulder straps, turned cuffs, gloves
    lr('right_arm', -3.5, -2.5, -2.55, 4.9, 7.4, 5.1, v); lr('right_arm', -3.3, -2.9, -1, 4, .6, 2, c); lr('right_arm', -3.3, -3.1, -.5, 1, .5, 1, o)
    lr('right_arm', -3.7, 6.2, -2.7, 5.2, 2.3, 5.4, n, bord=c)
    lr('right_arm', -3.4, 8.5, -2.5, 4.8, 1.7, 5, bo)
    # breeches, high boots
    lr('right_leg', -2.9, .9, -2.5, 1, 4.6, 5, v, (0, 0, 2)); lr('right_leg', -2.5, 1, -2.7, 4.6, 3.6, .7, v)
    lr('right_leg', -2.6, 6, -2.6, 5.1, 5, 5.2, bo); lr('right_leg', -2.8, 5.9, -2.8, 5.4, 1.1, 5.6, k)
    lr('right_leg', -2.6, 10.1, -3.7, 5, 1.95, 6.2, bo); lr('right_leg', -2.75, 9.4, -2.75, 5.3, .7, 5.5, k)


def at_trooper(r):
    """padded combat suit of the armsmen: open helmet with its visor up, thick collar, quilted jacket, harness, pouches"""
    t, v, c, k, g, gf, n = 'ap_toile', 'a_vert', 'a_clair', 'ap_cuir', 'a_gris', 'a_grisf', 'a_nuit'
    b, lr = r.b, r.lr
    b('head', -4.9, -9.5, -4.7, 9.8, 3.5, 9.7, v); b('head', -3.9, -10.3, -3.8, 7.8, 1.1, 7.9, v); b('head', -.8, -10.7, -4.4, 1.6, 1.1, 9, gf)
    lr('head', -5.1, -6.2, -2.2, 1, 5, 6.6, v, bord=gf); b('head', -4.7, -6.2, 3.9, 9.4, 5, 1.2, v, bord=gf)
    lr('head', -5.6, -5.4, -.6, .8, 3, 3, g)
    b('head', -4.5, -9.3, -6.1, 9, 2.5, 1.5, 'verre', (-16, 0, 0), bord=g); lr('head', -5.4, -8, -5.4, .9, 1.6, 3.4, gf)   # visor pushed up
    lr('head', -4.7, -2.2, -4.2, .7, 2, 2.4, k); b('head', -2.2, -.6, -4.9, 4.4, 1, 1.1, k); lr('head', -4.5, -.7, -4.8, 2.5, .8, 4, k)   # chin strap
    # thick collar and quilted jacket
    b('body', -5, -1.5, 1.5, 10, 2.9, 2.2, t, bord=k); lr('body', -5.1, -1.5, -3, 2, 2.6, 5.2, t, bord=k); lr('body', -3.6, -.7, -3.5, 2.6, 2, 1.3, t, (0, 0, 14), bord=k)
    b('body', -4.4, -2.2, -2, 8.8, 2.4, 6.5, k); lr('body', -4.5, 1.4, -3.5, 4, 3.9, 1.5, v, bord=gf)
    for y in (5.5, 6.8, 8.1): b('body', -4.3, y, -3.1, 8.6, 1.1, 1.3, t, bord=k)
    lr('body', -4.7, 1.2, -2.3, .7, 8, 4.6, t)
    # harness, chest buckle, hanging strap
    lr('body', -3.6, -.9, -3.9, 1.1, 8.4, .6, k, (0, 0, -12), piv=(-3.1, -.9, -3.6)); b('body', -1.4, 4.1, -4.3, 2.8, 1.5, 1, g); b('body', -.6, 4.5, -4.5, 1.2, .7, .4, n)
    b('body', 1.7, 2, -4.1, 1.6, .7, .7, 'a_blanc')
    b('body', .9, 9.6, -3.9, 1, 7, .5, k, (0, 0, -6), anim='pan', force=.5, piv=(1.4, 9.6, -3.6))
    # belt and pouches
    b('body', -4.8, 9.2, -3, 9.6, 1.6, 6, k); b('body', -1.1, 9, -3.6, 2.2, 2, .8, g)
    lr('body', -4.9, 9.4, -4.3, 2.3, 2.9, 1.6, t, bord=k); lr('body', -5, 9.2, -4.5, 2.5, 1, 1.9, k); b('body', -6.3, 9.8, -1.6, 1.9, 4.2, 3.2, k, bord=gf); b('body', -6.4, 9.6, -1.75, 2.1, 1, 3.5, t)
    # back pack and its roll
    b('body', -3.4, 1.8, 2, 6.8, 6, 2.5, t, bord=k); lr('body', -2.5, 1.6, 4.1, .9, 6.3, .7, k); b('body', -4.8, 7.4, 2.5, 9.6, 2, 2.2, c); lr('body', -3.6, 7.2, 2.3, 1, 2.4, 2.6, k)
    # round padded shoulders with one plate each, quilted sleeves
    lr('right_arm', -4.2, -3.1, -3, 5.4, 3, 6, t, (0, 0, -6), bord=k); lr('right_arm', -4.9, -2.9, -2.2, 3.4, 2.9, 4.4, v, (0, 0, -13), bord=gf)
    for y in (.5, 1.9): lr('right_arm', -3.7, y, -2.65, 5, 1.2, 5.3, t, bord=k)
    lr('right_arm', -3.9, 3.4, -2.7, 4.8, 1.8, 5.4, gf); lr('right_arm', -3.7, 5.3, -2.7, 5.1, 3.2, 5.4, t, bord=k); lr('right_arm', -4.1, 5.7, -1.8, 1, 2.5, 3.6, v, bord=gf)
    lr('right_arm', -3.5, 8.5, -2.6, 4.9, 1.8, 5.2, k)
    # baggy trousers, knee pads, laced boots
    lr('right_leg', -2.7, .8, -2.7, 5, 4.4, 5.4, t); lr('right_leg', -3.2, 1.6, -1.6, 1, 2.8, 3.2, t, bord=k)
    lr('right_leg', -2.2, 4.3, -3.5, 4.3, 2.3, 1.5, v, bord=gf); lr('right_leg', -2.5, 4.8, -2.8, 4.8, .8, 5.6, k)
    lr('right_leg', -2.6, 7.1, -2.6, 5.1, 3.4, 5.2, k); lr('right_leg', -2.8, 6.8, -2.8, 5.5, .9, 5.6, t)
    lr('right_leg', -2.7, 10.2, -3.8, 5.2, 1.9, 6.5, 'ap_botte')
    for y in (8, 9.2): lr('right_leg', -1.3, y, -3, 2.6, .5, .6, gf)


def at_elite(r):
    """heavy plate of the Arrakis garrison: pale mantle around the neck, huge round shoulders, laddered belly, no cape"""
    p, g, gf, v, n, c = 'ap_pale', 'a_gris', 'a_grisf', 'a_vert', 'a_nuit', 'a_clair'
    b, lr = r.b, r.lr
    # helmet: long skull, heavy brow, mask with two vents
    b('head', -5, -9.3, -4.8, 10, 4, 10.2, p); b('head', -4.1, -10.3, -4, 8.2, 1.2, 8.8, p); lr('head', -3.1, -10.8, -3.6, 1.3, 1, 8.2, v)
    b('head', -5.3, -7.6, -6, 10.6, 1.7, 3.2, p, bord=gf); lr('head', -5.2, -6, -4.2, 1.2, 4.2, 9.2, g); b('head', -4.8, -6, 4.2, 9.6, 5.6, 1.3, g, bord=gf)
    b('head', -4.5, -6, -5.1, 9, 2, 1, 'noir'); lr('head', -3.5, -5.3, -5.3, 2.1, .6, .5, 'lueur_b')
    b('head', -4.3, -4.1, -5.7, 8.6, 3.4, 1.8, g); b('head', -2, -4.5, -6.6, 4, 4.6, 1.6, p, bord=gf); lr('head', -1.4, -2.6, -6.8, .8, 2, .5, n)
    lr('head', -5.9, -5, -3.6, 1.3, 4.6, 4.4, v, (0, 0, 4), bord=gf); lr('head', -6.1, -4.2, .8, 1, 2.6, 2.6, gf)
    # mantle: a ring of plate that stands clear of the neck
    b('body', -6, -2.3, 2, 12, 3.4, 2.7, p, bord=gf); lr('body', -6.3, -2, -3.6, 2.9, 2.8, 6.4, p, (0, 0, -6), bord=gf)
    b('body', -4.9, -.6, -4.6, 9.8, 2.3, 2, p, bord=gf); b('body', -1.5, -.9, -5, 3, 1.7, 1, v)
    # breast and laddered belly in a frame
    b('body', -4.7, 1.6, -4.1, 9.4, 2.7, 2.2, p, bord=gf); b('body', 1.7, 2.2, -4.35, 1.8, .7, .5, 'a_blanc')
    lr('body', -4.5, 4.2, -3.8, 1.7, 5, 1.9, g)
    for y in (4.4, 6, 7.6): b('body', -2.7, y, -3.9, 5.4, 1.3, 1.9, p if y != 6 else g, bord=n)
    lr('body', -4.9, 2, -2.6, 1, 7.2, 5.2, gf)
    # belt, lower belly plate, three wide tassets
    b('body', -5, 9.2, -3.3, 10, 1.7, 6.6, gf); b('body', -2, 9, -4.1, 4, 2.2, 1.2, p, bord=gf)
    b('body', -2.1, 11, -3.8, 4.2, 4, 1, g, anim='pan', force=.3, piv=(0, 11, -3.3), bord=gf)
    lr('body', -6, 10.2, -3.2, 1.7, 5.4, 6.4, p, (0, 0, 10), piv=(-5, 10.2, 0), bord=gf); lr('body', -6.3, 11.4, -1.6, 1.4, 2.8, 3.2, v, (0, 0, 10), piv=(-5, 10.2, 0))
    b('body', -3.8, 10.6, 2.6, 7.6, 3.6, 1.1, g, (4, 0, 0), bord=gf)
    # back: shell, power block
    b('body', -4.6, 1, 2, 9.2, 5.4, 2.6, p, bord=gf); b('body', -3.4, 6.3, 2, 6.8, 2.6, 1.9, g, bord=gf); b('body', -1.5, 1.8, 4.2, 3, 5.6, 1.2, gf); b('body', -.6, 3, 5.1, 1.2, 2, .5, 'lueur_b')
    b('body', -1, -4.4, 4.9, 2, 15.4, 1.3, n, (0, 0, 42), (0, 4.6, 5), bord=gf); b('body', -1.5, -5.2, 4.7, 3, 1, 1.7, 'a_laiton', (0, 0, 42), (0, 4.6, 5)); b('body', -.6, -8.4, 5, 1.2, 3.4, 1.1, 'ap_cuir', (0, 0, 42), (0, 4.6, 5))   # blade across the back
    # shoulders: one big dome and two lames under it
    lr('right_arm', -6.3, -4.2, -4, 7.3, 3.4, 8, p, (0, 0, -9), bord=gf); lr('right_arm', -4.6, -5, -3, 4.8, 1.2, 6, p, (0, 0, -9))
    lr('right_arm', -6.3, -1.3, -3.7, 4.6, 2.5, 7.4, p, (0, 0, -12), bord=gf); lr('right_arm', -5.6, .9, -3.3, 3.4, 2, 6.6, v, (0, 0, -14), bord=gf)
    lr('right_arm', -6.7, -2.9, -1.6, 1, 1.7, 3.2, v, (0, 0, -9))
    # arms: dark sleeve, elbow cop, big vambrace
    lr('right_arm', -3.7, 2.9, -2.7, 5, 1.7, 5.4, n); lr('right_arm', -4.2, 3.9, -3, 5.6, 1.5, 6, g)
    lr('right_arm', -4.2, 5.4, -3.1, 5.8, 3.6, 6.2, p, bord=gf); lr('right_arm', -4.9, 5.8, -1.9, 1.1, 2.9, 3.8, g, bord=gf); lr('right_arm', -3.6, 9, -2.7, 5, 1.4, 5.4, n)
    # legs
    lr('right_leg', -2.9, .7, -3.4, 5.1, 3.7, 1.8, p, bord=gf); lr('right_leg', -3.3, .8, -2.2, 1.1, 4, 4.6, g); lr('right_leg', -2.4, 1, 2, 4.5, 3.4, .9, g)
    lr('right_leg', -2.4, 4.4, -4, 4.7, 2.3, 2.2, g, bord=gf); lr('right_leg', -1.1, 4.8, -4.4, 2.2, 1.4, .8, v)
    lr('right_leg', -3.1, 6.6, -3.3, 5.7, 3.9, 6.5, p, bord=gf); lr('right_leg', -1.5, 7, -4, 2.8, 3.2, 1, g); lr('right_leg', -3.6, 7.2, -1.6, .9, 2.6, 3.2, v)
    lr('right_leg', -3, 10.1, -4.4, 5.7, 1.95, 7.6, gf)


def at_champion(r):
    """battle dress of the Duke's own: slatted helmet with swept wings, high collar, winged shoulders, hawk on chest and cape"""
    v, c, n, p, g, gf, o, w = 'a_vert', 'a_clair', 'a_nuit', 'ap_pale', 'a_gris', 'a_grisf', 'a_laiton', 'a_blanc'
    b, lr = r.b, r.lr
    # helmet: smooth skull, three slats over the brow, black slit, pointed mask
    b('head', -4.9, -9.2, -4.6, 9.8, 3.6, 9.9, v); b('head', -4, -10.2, -3.6, 8, 1.2, 8.6, v); b('head', -2.6, -10.9, -2.4, 5.2, .9, 6.8, v); b('head', -.5, -11.5, -3, 1, 1.5, 8.6, o)
    for i, y in enumerate((-9.2, -8.1, -7)): b('head', -4.6-.3*i, y, -5.3-.3*i, 9.2+.6*i, .8, 1.6+.3*i, p, bord=gf)
    b('head', -4.5, -6.1, -5, 9, 1.8, .9, 'noir'); lr('head', -3.5, -5.5, -5.2, 2.2, .6, .5, 'lueur_b')
    lr('head', -5.1, -5.8, -4.2, 1.1, 5.4, 9, v, bord=o); b('head', -4.8, -5.8, 4, 9.6, 5.9, 1.2, v, bord=o)
    lr('head', -4.5, -4.3, -5.5, 3.6, 3.7, 1.3, p, (0, 14, 0), bord=gf); b('head', -1, -5.9, -6.5, 2, 6.3, 1.7, p, bord=o); lr('head', -3.3, -2.5, -5.95, 1.5, .5, .5, n); lr('head', -3.3, -1.5, -5.95, 1.5, .5, .5, n)
    for i, (y, z, d) in enumerate(((-7.2, -2.6, 9.6), (-5.7, -2.2, 8), (-4.2, -1.8, 6.2))): lr('head', -6-.1*i, y, z, 1.2+.15*i, 1.3, d, w if i == 0 else p, (9, -7, 0), piv=(-5.4, y, z), bord=gf)   # hawk wing
    # collar standing behind the head
    b('body', -6, -3.9, 3.8, 12, 5, 1, v, (-12, 0, 0), piv=(0, 1, 4), bord=o); b('body', -6.2, -4.5, 3.7, 12.4, .7, 1.2, o, (-12, 0, 0), piv=(0, 1, 4))
    lr('body', -6.1, -2.6, -1.8, 1, 3.8, 6, v, (0, 0, -10), bord=o)
    b('body', -5, -1, -3.9, 10, 2, 7.6, gf, bord=o); b('body', -1.3, -1.2, -4.5, 2.6, 1.7, 1, n); b('body', -.6, -.8, -4.75, 1.2, 1, .5, o)
    # breastplate with the hawk in relief, narrow belly lames
    b('body', -4.8, .9, -3.9, 9.6, 5, 2.1, v, bord=o); b('body', -.6, 1.2, -4.7, 1.2, 4, 1.1, w); b('body', -.9, 1, -4.85, 1.8, 1, .8, w)
    for i, (x, y, h) in enumerate(((-2, 1.5, 2), (-3.1, 1.2, 2.2), (-4.2, .9, 2.4))): lr('body', x, y, -4.45, 1.1, h, .8, w, (0, 0, -12))
    b('body', -1.4, 4.9, -4.5, 2.8, .8, .8, w)
    for i, y in enumerate((6, 7.1, 8.2)): b('body', -4.1+.2*i, y, -3.5, 8.2-.4*i, 1, 1.5, g if i % 2 else gf, bord=n)
    lr('body', -4.8, 1.6, -2.5, .9, 7.6, 5, gf)
    # belt, long tabard with the white band of the House, tassets
    b('body', -5, 9.2, -3.4, 10, 1.8, 6.8, 'ap_cuir', bord=o); b('body', -1.5, 8.9, -4.2, 3, 2.3, 1.1, o); b('body', -.7, 9.5, -4.45, 1.4, 1.1, .5, v)
    b('body', -2.8, 11, -3.9, 5.6, 9.2, .8, v, anim='pan', force=.5, piv=(0, 11, -3.5), bord=o); b('body', -.7, 11.6, -4.15, 1.4, 7.6, .5, w, anim='pan', force=.5, piv=(0, 11, -3.5))
    lr('body', -5.9, 10.3, -3, 1.4, 4.2, 6, p, (0, 0, 9), piv=(-5, 10.3, 0), bord=gf); lr('body', -5.4, 13.6, -2.7, 1.2, 4, 5.4, v, (0, 0, 9), piv=(-5, 10.3, 0), bord=c)
    # back plate and the long cape with the white hawk
    b('body', -4.2, .6, 2, 8.4, 7, 1.7, gf, bord=o)
    k = dict(anim='cape', force=.8, piv=(0, -.2, 4.4)); r7 = (4, 0, 0)
    b('body', -6.6, -.2, 4, 13.2, 21, .9, v, r7, bord=o, **k); b('body', -6.9, -.6, 3.5, 13.8, 2, 1.9, c, bord=o)
    lr('body', -6.8, 1.2, 4.6, 1.3, 19.6, .6, c, r7, anim='cape', force=.8, piv=(0, -.2, 4.4)); b('body', -.8, 3.6, 4.7, 1.6, 7, .6, w, r7, **k); b('body', -1.1, 3, 4.75, 2.2, 1.6, .7, w, r7, **k); b('body', -2, 10.2, 4.7, 4, 1.2, .6, w, r7, **k)
    for i, (x, y, h) in enumerate(((-2.2, 4.6, 4.2), (-3.6, 3.9, 4), (-5, 3.2, 3.6))): lr('body', x, y, 4.7, 1.3, h, .6, w, r7, anim='cape', force=.8, piv=(0, -.2, 4.4))
    # shoulders: three feathers of plate that rise outwards
    lr('right_arm', -5.3, -3.6, -3.6, 6.5, 2.6, 7.2, v, (0, 0, -6), bord=o)
    lr('right_arm', -7.2, -5.5, -3.3, 6.2, 1.2, 6.6, p, (0, 0, 15), bord=gf); lr('right_arm', -6.9, -3.5, -3.2, 4.8, 1.2, 6.4, p, (0, 0, 9), bord=gf); lr('right_arm', -6.2, -1.6, -3, 4, 1.2, 6, p, (0, 0, 2), bord=gf)
    lr('right_arm', -4.6, -.4, -3, 3.2, 2.6, 6, v, (0, 0, -8), bord=c)
    # arms and legs: plated, green and pale, thin brass rims
    lr('right_arm', -3.7, 2.6, -2.7, 5, 2, 5.4, n); lr('right_arm', -4.1, 3.9, -2.9, 5.4, 1.3, 5.8, g)
    lr('right_arm', -4, 5.2, -2.9, 5.6, 3.7, 5.8, v, bord=o); lr('right_arm', -4.7, 4.6, -1.7, 1.1, 4.2, 3.4, p, (0, 0, 4), bord=gf); lr('right_arm', -3.6, 8.9, -2.7, 5, 1.5, 5.4, n)
    lr('right_leg', -2.8, .7, -3.3, 5, 3.7, 1.7, v, bord=c); lr('right_leg', -3.1, .8, -2.1, 1, 4, 4.4, gf); lr('right_leg', -2.3, 1, 2, 4.4, 3.4, .8, gf)
    lr('right_leg', -2.3, 4.3, -3.9, 4.5, 2.3, 2, p, bord=gf); lr('right_leg', -.7, 3.9, -4.3, 1.4, 2.4, 1, gf)
    lr('right_leg', -2.9, 6.5, -3.1, 5.5, 4, 6.2, v, bord=c); lr('right_leg', -1.3, 6.9, -3.8, 2.5, 3.4, 1, p, bord=gf); lr('right_leg', -3.5, 6.1, -1.4, .9, 3.8, 2.8, p, (0, 0, 4), bord=gf)
    lr('right_leg', -2.8, 10.1, -4.2, 5.4, 1.95, 7.1, 'ap_botte')


# ------------------------------------------------------------------ Harkonnen
def hk_recruit(r):
    """levy of Giedi Prime: cowl, cloth over the mouth, crossed straps, wrapped forearms and shins, torn hem"""
    t, ba, k, n, s, a = 'hp_toile', 'hp_bande', 'h_cuir', 'h_noir', 'h_sous', 'h_arete'
    b, lr = r.b, r.lr
    b('head', -5, -9.3, -4.6, 10, 2, 9.8, t); b('head', -3.9, -10.1, -3.2, 7.8, 1.2, 8.2, t); lr('head', -5.2, -7.6, -4.4, 1, 7.4, 9.4, t); b('head', -4.9, -7.6, 4, 9.8, 7.6, 1.5, t)
    b('head', -5.3, -9.1, -6, 10.6, 1.7, 2, t, (10, 0, 0), bord=s); lr('head', -5.5, -8, -5.5, 1.2, 7.4, 1.8, t, (0, 0, -3), bord=s); b('head', -2.6, -8.8, 5, 5.2, 4, 1.2, t, (-14, 0, 0))
    b('head', -4.3, -2.9, -4.9, 8.6, 3, 1, ba); b('head', -4.4, -1.9, -5.1, 8.8, .6, .9, s)
    # loose cowl on the shoulders
    b('body', -5.2, -1.3, -3.4, 10.4, 2.1, 6.9, t, bord=s); b('body', -3, .5, -3.7, 6, 1.5, 1.6, t, bord=s); b('body', -3.6, .4, 2.3, 7.2, 2.4, 1.4, t, bord=s)
    b('body', -4.5, .6, -2.6, 9, 8.6, 5.2, t)
    # crossed straps, one leather plate, ring
    for q in (40, -40): b('body', -.75, -.9, -3.2, 1.5, 12, .6, k, (0, 0, q), (0, 5, 0)); b('body', -.75, -.9, 2.6, 1.5, 12, .6, k, (0, 0, q), (0, 5, 0))
    b('body', -2, 3.3, -3.7, 4, 3.4, .9, n, bord=a); b('body', -.7, 4.3, -4, 1.4, 1.4, .5, a)
    b('body', -4.7, 8, -2.8, 9.4, .8, 5.6, s)
    # belt of cloth, torn strips front and back, a bag
    b('body', -4.8, 9.2, -3, 9.6, 1.7, 6, k); b('body', -1.2, 9, -3.5, 2.4, 2.1, .8, a); b('body', 3.6, 9.5, -3.6, 2.3, 3.2, 3.4, ba, bord=s)
    for x, l in ((-4.4, 4.2), (-2.5, 6.4), (-.5, 5), (1.5, 7)): b('body', x, 10.8, -3, 1.9, l, .6, t if l > 5 else ba, anim='pan', force=.6, piv=(0, 10.8, -2.8), bord=s)
    for x, l in ((-4.4, 6), (-1.9, 4.6), (.5, 6.8), (2.7, 5)): b('body', x, 10.8, 2.3, 2.2, l, .6, t, anim='pan', force=.5, piv=(0, 10.8, 2.6), bord=s)
    # three thin leather lames flat on the shoulder, wrapped forearms
    for i, (y, x, w) in enumerate(((-2.9, -3.6, 4.6), (-1.5, -3.9, 3.2), (-.1, -3.8, 2.6))): lr('right_arm', x, y, -2.8+.1*i, w, 1.3, 5.6-.2*i, k if i % 2 else n, (0, 0, -5), bord=a)
    lr('right_arm', -3.5, 1.2, -2.5, 4.8, 2.6, 5, t)
    for i, y in enumerate((3.9, 5, 6.1, 7.2, 8.3)): lr('right_arm', -3.7+.12*(i % 2), y, -2.7+.1*(i % 2), 5-.2*(i % 2), .9, 5.4-.2*(i % 2), ba if i % 2 == 0 else k, (0, 0, (-3, 3)[i % 2]))
    lr('right_arm', -4.3, 6.9, -.6, .8, 3, .9, ba, (0, 0, 9))
    # trousers, one knee patch, wrapped shins, soft boots with two straps
    lr('right_leg', -2.6, .8, -2.6, 4.9, 4.6, 5.2, t); lr('right_leg', -2, 4.1, -3.1, 4, 2, 1, k, bord=s)
    for i, y in enumerate((6.2, 7.3, 8.4)): lr('right_leg', -2.6, y, -2.65, 5, .9, 5.3, ba if i % 2 == 0 else k, (0, 0, (3, -3)[i % 2]))
    lr('right_leg', -2.5, 9.3, -2.6, 4.9, 1.4, 5.2, n); lr('right_leg', -2.6, 10.3, -3.5, 5, 1.75, 6.1, n); lr('right_leg', -2.75, 9.7, -2.8, 5.3, .5, 5.6, a)


def hk_trooper(r):
    """line trooper: smooth egg helmet with a pale blaze, leather drape from skull to shoulders, upturned flaps, ribbed sleeves"""
    n, c, a, s, k, t, os_ = 'h_noir', 'h_coque', 'h_arete', 'h_sous', 'h_cuir', 'hp_toile', 'hp_os'
    b, lr = r.b, r.lr
    # helmet: rounded shell leaning forward, blaze on the brow
    b('head', -4.8, -8.7, -5.4, 9.6, 7.4, 9.6, c); b('head', -4.1, -10, -4.6, 8.2, 1.5, 8.2, c); b('head', -3, -10.8, -3.6, 6, 1, 6.2, c); b('head', -4, -7.9, -6.2, 8, 6, 1.1, c); b('head', -3, -3, -6, 6, 2.7, 1.4, c)
    b('head', -1.2, -10.3, -5.1, 2.4, .8, 3.6, os_, (14, 0, 0)); b('head', -1.2, -9.3, -6.5, 2.4, 2.9, 1.2, os_)
    b('head', -3.7, -5.6, -6.55, 7.4, 1.5, .6, 'verre'); b('head', -4.6, -1.6, -4.7, 9.2, 1.7, 7.4, s)
    # leather drape: falls from the skull, widens to the shoulders
    b('head', -5.3, -7.6, 2.2, 10.6, 7.8, 3.2, k, bord=s); lr('head', -5.6, -6.6, -2.6, 1.1, 6.8, 5.6, k, (0, 0, 5), bord=s)
    b('head', -4.3, -9, 2, 8.6, 1.8, 3, k)
    b('body', -4.3, -2.1, -3.4, 8.6, 2, 6, s); b('body', -6.2, -1.8, -3.2, 12.4, 2.6, 7.4, k, bord=s); b('body', -5.8, .7, 2.2, 11.6, 3.2, 1.8, k, (6, 0, 0), bord=s); b('body', -3.6, .5, -3.8, 7.2, 1.6, 1.5, k, bord=s)
    b('body', -5.3, -2.6, -4.1, 3.4, 2, 1.6, n, (0, 0, -24), bord=a)                         # valve of the breathing hose
    # moulded leather vest in panels
    lr('body', -4.4, 1.9, -3.3, 4.2, 3.6, 1.4, n, bord=a); b('body', -.45, 2, -3.5, .9, 7, .6, s)
    for y in (5.7, 7, 8.2): lr('body', -4.2, y, -3.05, 3.7, 1.1, 1.2, t, bord=s)
    lr('body', -4.7, 1.6, -2.3, .7, 7.6, 4.6, n)
    b('body', -2.6, 3.9, 2.1, 5.2, 4.6, 1.9, n, bord=a); lr('body', -1.9, 4.5, 3.7, 1.3, 3.2, .7, s)
    b('body', -4.9, 9.2, -3, 9.8, 1.7, 6, k); b('body', -1.5, 9, -3.6, 3, 2.1, .9, a); b('body', -.8, 9.6, -3.8, 1.6, .9, .4, s); lr('body', -5.3, 9.5, -2.9, 1.9, 3.4, 3.4, n, bord=a)
    b('body', -2.2, 10.9, -3.3, 4.4, 4.6, .7, k, anim='pan', force=.5, piv=(0, 10.9, -3), bord=s)
    # three lames: the upper one turned up like a flap
    lr('right_arm', -5.6, -4.1, -3.4, 5.4, 1.3, 6.8, c, (0, 0, 17), bord=a); lr('right_arm', -4.5, -2.9, -3, 5.2, 2.2, 6, n, (0, 0, -7), bord=a); lr('right_arm', -4.9, -1, -2.9, 3.4, 1.9, 5.8, c, (0, 0, -12), bord=a)
    for i, y in enumerate((1, 2.1, 3.2, 4.3)): lr('right_arm', -3.75, y, -2.7, 5.1, .85, 5.4, t if i % 2 else n)
    lr('right_arm', -3.8, 5.4, -2.8, 5.3, 3, 5.6, k, bord=s); lr('right_arm', -4.2, 5.7, -1.7, .9, 2.4, 3.4, c, bord=a); lr('right_arm', -3.5, 8.4, -2.6, 4.9, 1.9, 5.2, n)
    # padded trousers, knee pads, strapped boots
    for i, y in enumerate((.8, 2.1, 3.4)): lr('right_leg', -2.6, y, -2.65, 4.9, 1.2, 5.3, t, bord=s)
    lr('right_leg', -2.1, 4.4, -3.5, 4.2, 2.2, 1.5, c, bord=a)
    lr('right_leg', -2.7, 6.7, -2.7, 5.2, 3.8, 5.4, n); lr('right_leg', -1.6, 7, -3.2, 3.2, 3, .9, k, bord=s)
    for y in (7.3, 9.3): lr('right_leg', -2.9, y, -2.9, 5.5, .7, 5.8, k)
    lr('right_leg', -2.7, 10.3, -3.9, 5.2, 1.75, 6.6, n)


def hk_elite(r):
    """assault plate: crest from brow to nape, drilled snout, flared nape guard, huge stacked shoulders, beam on the breast"""
    n, c, l, a, s, k, t = 'h_noir', 'h_coque', 'h_laque', 'h_arete', 'h_sous', 'h_cuir', 'hp_toile'
    b, lr = r.b, r.lr
    b('head', -5, -8.9, -4.8, 10, 4.2, 9.8, c); b('head', -4, -9.9, -4, 8, 1.2, 8.4, c); b('head', -1, -11.8, -5.2, 2, 3.2, 11, n, bord=a); b('head', -.6, -12.4, -3.6, 1.2, .9, 8.6, a)
    lr('head', -3.2, -10.5, -4.2, .9, 1.4, 8.6, a); b('head', -5.3, -7.2, -5.9, 10.6, 1.4, 2.6, n, bord=a)
    lr('head', -5.2, -5.2, -4, 1.1, 5, 8, n); b('head', -4.7, -5, 4, 9.4, 4.6, 1.3, n)
    b('head', -4.5, -5.9, -5.2, 9, 1.6, 1, 'verre'); lr('head', -3.3, -5.5, -5.45, 1.3, .7, .5, 'lueur_r')
    b('head', -4.7, -4.5, -4.9, 9.4, 4.5, 1, n); b('head', -3.8, -4.3, -6.2, 7.6, 4.4, 2, c, bord=a); b('head', -2.4, -3.9, -7.6, 4.8, 3.9, 2, l, bord=a)                            # drilled snout
    for y in (-3.2, -2, -.8): lr('head', -1.8, y, -7.8, .7, .6, .5, s); b('head', -.35, y, -7.8, .7, .6, .5, s)
    lr('head', -6, -4.9, -1.6, 1.2, 3.4, 3.4, c, bord=a)
    b('head', -6, -2.4, 4.2, 12, 1.3, 3.2, c, (-22, 0, 0), bord=a); b('head', -5.4, -4, 4.4, 10.8, 1.2, 2.2, n, (-22, 0, 0), bord=a)        # nape guard
    # collar open in front, high on both sides
    lr('body', -5.9, -2.3, -3.2, 1.2, 3.5, 6.8, n, (0, 0, -14), bord=a); b('body', -4.9, -2.3, 3, 9.8, 3.3, 1.2, n, bord=a); b('body', -4.7, -.9, -3.5, 9.4, 1.8, 6.8, s)
    # two angled breast plates, chevron and beam
    lr('body', -5, .9, -4.1, 4.8, 4.3, 2.1, c, (0, 7, 0), bord=a); lr('body', -4.4, 1.5, -4.7, 3, 2.4, 1, l, (0, 7, 0), bord=a); lr('body', -4.3, 4.7, -4, 4.4, 1.4, 1.6, a, (0, 0, -14))
    b('body', -.7, .7, -5, 1.4, 5.8, 1.6, n, bord=a); b('body', -.35, 1.5, -5.3, .7, 3.8, .6, a)
    for i, y in enumerate((6.2, 7.3, 8.3)): b('body', -4.2+.3*i, y, -3.4, 8.4-.6*i, 1, 1.5, n, bord=a if i == 2 else s)
    lr('body', -4.9, 1.4, -2.6, 1, 7.8, 5.2, n)
    b('body', -5.1, 9.2, -3.3, 10.2, 1.9, 6.6, n, bord=a); b('body', -2, 9, -4.1, 4, 2.4, 1.3, c, bord=a)
    for x in (-1.4, -.3, .8): b('body', x, 9.6, -4.35, .6, 1.2, .4, a)
    lr('body', -6, 10.2, -3.1, 1.6, 5.4, 6.2, c, (0, 0, 11), piv=(-5, 10.2, 0), bord=a); lr('body', -4.9, 10.9, -4.1, 2.5, 3.3, 1.3, k, bord=s)
    b('body', -1.9, 11.1, -3.7, 3.8, 5.4, .8, c, anim='pan', force=.4, piv=(0, 11.1, -3.3), bord=a)
    b('body', -4, 10.8, 2.6, 3.4, 8, .7, t, anim='pan', force=.6, piv=(0, 10.8, 3), bord=s); b('body', -.9, 10.8, 2.7, 3, 6.4, .7, t, anim='pan', force=.6, piv=(0, 10.8, 3), bord=s)
    # back: turbine of the House
    b('body', -4.6, .8, 2, 9.2, 7.6, 2, n, bord=a); b('body', -2.8, 1.8, 3.8, 5.6, 5.4, 1.6, c, bord=a); b('body', -1.6, 3, 5.1, 3.2, 3, .8, s); b('body', -.6, 4, 5.6, 1.2, 1, .5, a)
    # shoulders: three wide lames with a turned-up corner
    lr('right_arm', -6.9, -4, -4, 8, 2.5, 8, c, (0, 0, -7), bord=a); lr('right_arm', -5, -4.9, -3, 5.4, 1.2, 6, l, (0, 0, -7)); lr('right_arm', -7.2, -6.2, -3, 1.3, 3.6, 6, c, (0, 0, -18), bord=a)
    lr('right_arm', -7, -1.6, -3.7, 5.6, 2.1, 7.4, n, (0, 0, -11), bord=a); lr('right_arm', -6.3, .4, -3.3, 4.4, 2, 6.6, c, (0, 0, -14), bord=a)
    # arms and legs
    lr('right_arm', -3.7, 2.4, -2.7, 5, 2.4, 5.4, t); lr('right_arm', -4.2, 4.1, -3, 5.6, 1.3, 6, n, bord=a)
    lr('right_arm', -4.1, 5.4, -3, 5.7, 3.3, 6, c, bord=a)
    for y in (5.7, 6.8, 7.9): lr('right_arm', -4.8, y, -2, 1.1, .7, 4, a)
    lr('right_arm', -3.7, 8.7, -2.8, 5.1, 1.7, 5.6, n)
    lr('right_leg', -2.9, .6, -3.5, 5.1, 3.7, 1.9, c, bord=a); lr('right_leg', -3.4, .8, -2.4, 1.2, 4, 4.8, n, bord=a); lr('right_leg', -2.4, .9, 2, 4.6, 3.6, .9, n)
    lr('right_leg', -2.4, 4.3, -4.1, 4.7, 2.3, 2.2, a); lr('right_leg', -1.5, 4.8, -4.5, 3, 1.2, .8, n)
    lr('right_leg', -3.1, 6.6, -3.3, 5.7, 3.8, 6.5, n, bord=a); lr('right_leg', -2.1, 6.8, -4, 4, 3.4, 1.2, c, bord=a)
    lr('right_leg', -3.3, 8.2, -3.5, 6.1, .7, 6.9, s); lr('right_leg', -3.1, 10.1, -4.5, 5.8, 1.95, 7.7, n)


def hk_champion(r):
    """armour of the Baron's heirs: black lacquer like a beetle, long swept skull, fan collar, stacked shoulders, two hard wing cases"""
    v, l, f, g, n, s, bx, os_ = 'hp_vernis', 'hp_lame', 'hp_reflet', 'hp_fil', 'h_noir', 'h_sous', 'bordeaux', 'hp_os'
    b, lr = r.b, r.lr
    # helmet: three shells sliding backwards, slit eyes, mandibles
    b('head', -4.8, -8.9, -5, 9.6, 4.6, 7, v, bord=f); b('head', -4.9, -10.2, -2.8, 9.8, 5.4, 6.8, v, (-10, 0, 0), bord=f); b('head', -4.2, -11.5, .8, 8.4, 5.2, 6.4, v, (-16, 0, 0), bord=f); b('head', -3, -11.9, 5.2, 6, 4, 4, v, (-22, 0, 0), bord=f)
    b('head', -.5, -9.9, -5.4, 1, 1.4, 4.6, g, (-10, 0, 0)); b('head', -4.7, -5.6, 3.3, 9.4, 5.9, 2.2, n); lr('head', -5.1, -5.8, -3.8, 1.1, 5.9, 8.9, v, bord=f)
    b('head', -4.4, -4.6, -5, 8.8, 4.4, 1, n); lr('head', -4.5, -6.9, -6, 4.2, 1.7, 1.6, v, (0, 10, 9), bord=g); b('head', -4.3, -5.4, -5.2, 8.6, 1.3, .7, s); lr('head', -3.1, -4.95, -5.45, 1.3, .5, .5, 'lueur_r', (0, 0, 9))
    b('head', -.8, -5.6, -6.3, 1.6, 4, 1.7, v, bord=f)
    lr('head', -4.4, -3.8, -6, 1.6, 4, 1.6, v, (0, 0, -16), bord=f); lr('head', -2.8, -3, -6.3, 1.4, 3.6, 1.5, v, (0, 0, -16), bord=f); lr('head', -.9, -1.6, -6, .7, 1.7, .7, f)
    # fan collar
    b('body', -6, -4.6, 3.2, 12, 5.6, 1.1, v, (-14, 0, 0), piv=(0, 1, 3.6), bord=g); b('body', -4.9, -3.8, 2.7, 9.8, 4.6, .7, bx, (-14, 0, 0), piv=(0, 1, 3.6))
    lr('body', -6.4, -3.4, -2.2, 1.1, 4.6, 5.8, v, (0, 0, -16), bord=f); b('body', -4.9, -1, -3.6, 9.8, 2, 7, n, bord=f)
    # breast: two shells on a central keel, pale ports, ribbed belly
    lr('body', -5.2, .8, -4.2, 5, 3, 2.2, v, (0, 9, 0), bord=g); lr('body', -4.8, 3.6, -4, 4.5, 2.2, 2, v, (0, 9, 0), bord=f); b('body', -1, -.4, -5.2, 2, 4.2, 1.9, l, bord=f); b('body', -.7, 3.6, -5, 1.4, 5.6, 1.7, l, bord=f)
    for i, y in enumerate((5.9, 7, 8.1)): lr('body', -4.5+.2*i, y, -3.5, 3.9-.2*i, .9, 1.5, n, (0, 0, -7), bord=f)
    lr('body', -5, 1.4, -2.7, 1, 7.8, 5.4, v)
    b('body', -5.1, 9.2, -3.3, 10.2, 1.8, 6.6, n, bord=f); b('body', -1.7, 8.9, -4.3, 3.4, 2.5, 1.5, v, bord=f); b('body', -.6, 9.6, -4.6, 1.2, 1.1, .6, os_)
    # segmented tabard with a dark red edge, overlapping hip shells
    for i, (y, w) in enumerate(((11, 4.8), (13.6, 4.2), (16.2, 3.4))):
        b('body', -w/2, y, -4+.15*i, w, 2.9, .9, v, anim='pan', force=.5, piv=(0, 11, -3.5), bord=f)
    lr('body', -2.9, 11, -3.5, .8, 7.6, .6, bx, anim='pan', force=.5, piv=(0, 11, -3.5))
    for i, (y, x) in enumerate(((10.2, -6), (12.4, -6.1), (14.6, -6))): lr('body', x, y, -3.1+.2*i, 1.4, 2.5, 6.2-.4*i, v, (0, 0, 10), piv=(-5, 10.2, 0), bord=f)
    lr('body', -6.7, 11.2, -.7, .7, 1.3, 1.3, os_, (0, 0, 10), piv=(-5, 10.2, 0))
    # two hard wing cases over a dark red lining
    b('body', -4.8, .6, 2, 9.6, 7.4, 1.6, n, bord=f)
    for i, (x, y, w, h) in enumerate(((-6.7, .2, 6.5, 7.4), (-6.9, 7.2, 6.7, 7), (-6.4, 13.8, 5.6, 5.4), (-5.4, 18.8, 3.4, 2.6))):
        lr('body', x, y, 4.3-.15*i, w, h, 1.1, v, (5, 0, 3), piv=(0, 0, 4.4), anim='cape', force=.6, bord=f)
    lr('body', -4, .8, 5.1, .8, 18, .6, l, (5, 0, 3), piv=(0, 0, 4.4), anim='cape', force=.6)
    b('body', -5.4, .6, 3.5, 10.8, 19, .7, bx, (5, 0, 0), piv=(0, 0, 4.4), anim='cape', force=.6); b('body', -6.4, -.8, 3, 12.8, 2, 2.4, v, bord=f)
    # shoulders: four stacked shells, each with a light edge
    lr('right_arm', -7.2, -5.6, -3.7, 7.6, 1.9, 7.4, v, (0, 0, 9), bord=g); lr('right_arm', -7.4, -3.8, -4.1, 8.4, 2.2, 8.2, v, (0, 0, -4), bord=f); lr('right_arm', -7.3, -1.7, -3.8, 6, 2.1, 7.6, v, (0, 0, -10), bord=f); lr('right_arm', -6.5, .4, -3.4, 4.6, 2, 6.8, v, (0, 0, -14), bord=f)
    lr('right_arm', -5.2, -6, -.9, 4.4, .8, 1.8, l, (0, 0, 9)); lr('right_arm', -7.8, -2.9, -.8, .9, 1.4, 1.6, os_, (0, 0, -4))
    # arms: lacquered gauntlet with a back fin; legs: shells and heavy boots
    lr('right_arm', -3.7, 2.4, -2.7, 5, 2.3, 5.4, n); lr('right_arm', -4.2, 4, -3, 5.6, 1.4, 6, v, bord=f); lr('right_arm', -4.1, 5.4, -3, 5.7, 3.4, 6, v, bord=f); lr('right_arm', -5, 4.4, -1.5, 1.2, 4.6, 3, l, (0, 0, 7), bord=f); lr('right_arm', -3.7, 8.8, -2.8, 5.1, 1.6, 5.6, n)
    lr('right_leg', -2.9, .6, -3.5, 5.1, 2, 1.9, v, bord=f); lr('right_leg', -2.8, 2.5, -3.3, 4.9, 1.9, 1.7, v, bord=f); lr('right_leg', -3.4, .8, -2.4, 1.2, 4, 4.8, n); lr('right_leg', -2.4, .9, 2, 4.6, 3.6, .9, n)
    lr('right_leg', -2.4, 4.3, -4.2, 4.7, 2.3, 2.3, v, bord=g); lr('right_leg', -.5, 3.9, -4.7, 1, 2.6, 1, g); lr('right_leg', -3.3, 4.8, -.6, .9, 1.2, 1.2, os_)
    lr('right_leg', -3.1, 6.6, -3.3, 5.7, 3.9, 6.5, v, bord=f); lr('right_leg', -.9, 6.7, -4.2, 1.8, 3.6, 1.3, l, bord=f); lr('right_leg', -3.3, 8.4, -3.5, 6.1, .6, 6.9, f)
    lr('right_leg', -3.1, 10.1, -4.6, 5.8, 1.95, 7.8, v)


def modele(nom):
    """(generator object, NPC skin) of the relief 'at_recruit'..., the form tenues_joueur.modeles() expects"""
    r = R(nom); (globals().get(nom) or getattr(X, nom))(r)
    r.b('body', -4.42, 10.5, -2.44, 8.84, 1.55, 4.88, H.P[nom[:2]+nom[3]]['b'])   # hips under the belt: no skin shows when the leggings are worn alone
    return r, H.base(nom[:2]+nom[3], 'garde', 'a', False)


def ecrire(reliefs, mc):
    """NPC reliefs, skins and heads; returns House -> jobs to add to _regles.json under citoyens (marker dune:<House>/<tier>guard)"""
    man = json.load(open(reliefs[0]+'/relief/_tetes.json')); jobs = {}
    for nom, maison, pal in PALIERS.values():
        modele(nom)[0].ecrit(reliefs); job = nom[3:]+'guard'
        if nom in TETES: man['jeux'][nom] = TETES[nom]
        else:
            layers = []
            for v in range(man['nv']):
                w = T.usure(nom, v); w.ecrit(reliefs); layers.append([w.nom])
            man['tetes'][nom] = dict(m=layers, f=layers); man['jeux'][nom] = nom
        for d in mc:
            os.makedirs(f'{d}/textures/entity/citizen/{maison}', exist_ok=True)
            for s in ('male', 'female'):
                for t in 'abdw': H.base(pal, 'garde', t, s == 'female').save(f'{d}/textures/entity/citizen/{maison}/{job}{s}1_{t}.png')
        jobs.setdefault(maison, {})[job] = nom
    for d in reliefs: json.dump(man, open(d+'/relief/_tetes.json', 'w'), separators=(',', ':'))
    return jobs


if __name__ == '__main__':
    reliefs, mc = sys.argv[1].split(','), sys.argv[2].split(',')
    jobs = ecrire(reliefs, mc)
    for d in reliefs:
        path = d+'/relief/_regles.json'; rules = json.load(open(path))
        for m, j in jobs.items(): rules['citoyens'][m].update(j)
        json.dump(rules, open(path, 'w'), indent=1)
    import tenues_joueur
    tenues_joueur.ecrire(reliefs, PALIERS)
    import armures_dune
    armures_dune.flat(PALIERS)
    print('House tiers', ', '.join(PALIERS))
