"""House armour tiers of Corrino, the Fremen, the smugglers and the Bene Gesserit: the drawings only.
Same rules as paliers_dune.py, which registers these sets, cuts them and writes every file. Names: <prefix>_<tier>."""
from relief_pillards import MAT
import habitants_dune as H
import tetes_dune as T
import tetes_traits as T_

FERMES, TETES = [], {}                                       # closed helmets; open faces -> heads of the House's people

# ------------------------------------------------------------------ Corrino: Sardaukar
MAT.update(cp_suit='c3bda9', cp_ombre='8f8a7b', cp_tan='84694a', cp_olive='4f4733', cp_noir='232228', cp_gris='4e4d54', cp_rouge='9a2420', cp_doublure='6a1a1e', cp_bronze='7a5f2c')
H.P['cor'] = dict(H.P['co'], a='cp_suit', b='cp_suit', c='cp_ombre', s='cp_noir')
H.P['cot'] = dict(H.P['co'], a='cp_ombre', b='cp_ombre', c='cp_noir', s='cp_noir')
H.P['coe'] = H.P['coc'] = dict(H.P['co'], a='cp_gris', b='cp_gris', c='cp_noir', s='cp_noir')
TETES.update(co_recruit='co_ca', co_trooper='co_ca')
FERMES += ['corrino_elite', 'corrino_champion']; T_.BANDES['co'] = ('cp_tan', 'k_or')
_co = dict(griffe='cp_rouge', plaque=('ivoire2', 'cp_tan', 'k_or'), poudre='9a8a6e')
T.CASQUES['co_elite'] = dict(haut=(-4.4, 4.4, -8.6, -7, -6.1), bas=(-3.4, 3.4, -3.6, -.6, -6.3), cote=(5.7, -5, -.8, -2.4, 1.6), dessus=None, cape=(-10.2, 4), lampes=((-3.4, -5.6, -5.5, 1.9, .6, .5),), **_co)
T.CASQUES['co_champion'] = dict(haut=(-3.9, 3.9, -8.1, -6.6, -5.9), bas=(-3.2, 3.2, -1.9, -.2, -5.8), cote=(5.2, -5, -.8, -3, 3), dessus=None, cape=(-10.2, 4), lampes=(), **_co)


def co_recruit(r):
    """levy of Salusa Secundus: soft off-white suit, tall standing collar, tight dark liner on the skull, belts crossed on the hips"""
    i, o, k, n, t, v = 'cp_suit', 'cp_ombre', 'cp_olive', 'cp_noir', 'cp_tan', 'cp_rouge'
    b, lr = r.b, r.lr
    # skull liner: covers the ears and the nape, one seam, ear cups
    b('head', -4.6, -8.7, -4.7, 9.2, 2.3, 9.4, n); b('head', -3.9, -9.3, -3.9, 7.8, .9, 7.8, n); b('head', -4.7, -6.6, -.6, 9.4, 7, 5.4, n)
    b('head', -.4, -9.6, -4.2, .8, .8, 8.6, 'cp_gris'); b('head', -4.8, -7, -4.9, 9.6, .7, 1, 'cp_gris'); lr('head', -5.3, -5.2, 0, .9, 2.6, 2.6, 'cp_gris')
    # tall soft collar, open in front
    b('body', -5, -2.9, 2.3, 10, 4, 1.5, i, (-6, 0, 0), piv=(0, 1, 3), bord=o); lr('body', -5.3, -2.5, -3.1, 1.3, 3.4, 6, i, (0, 0, -6), bord=o); lr('body', -4.5, -1.3, -3.7, 3.2, 2.2, 1.2, i, (0, 0, 16), bord=o)
    # suit: two soft folds, side seams, marks of blood drawn with the fingers
    b('body', -4.5, .5, -2.6, 9, 8.8, 5.2, i); b('body', -.5, .9, -3, 1, 8, .6, o)
    for y in (4.4, 6.4): lr('body', -4.3, y, -3, 3.4, .8, .7, i, (0, 0, 9), bord=o)
    for j, h in enumerate((3.2, 3.9, 3.1)): b('body', 1+j*1.05, 1.2+.2*j, -3.05, .55, h, .6, v, (0, 0, 7))
    b('body', -3.4, 1.6, 2.4, 6.8, 5, .7, i, bord=o)
    # two belts that cross on the hips, one pouch, knife sheath
    b('body', -4.9, 9.2, -3, 9.8, 1.2, 6, k); b('body', -5, 10.2, -3.15, 10, 1, 6.3, t, (0, 0, 6)); b('body', -1, 9, -3.6, 2, 1.7, .8, 'acier')
    b('body', -4.7, 10.4, -2.7, 9.4, 3, 5.4, i, bord=o); b('body', 3.7, 9.8, -3.9, 2.2, 2.9, 2.4, k, bord=t)
    lr('right_arm', -3.5, -2.5, -2.55, 4.9, 8.4, 5.1, i); lr('right_arm', -3.65, 1.6, -2.7, 5.1, .7, 5.4, o); lr('right_arm', -3.65, 4, -2.7, 5.1, .7, 5.4, o)
    lr('right_arm', -3.7, 5.9, -2.75, 5.2, 2.5, 5.5, t, bord=k); lr('right_arm', -3.4, 8.4, -2.5, 4.8, 1.8, 5, n)
    lr('right_leg', -2.6, 1, -2.6, 4.9, 5.2, 5.2, i); lr('right_leg', -2.75, 2.4, -2.8, 5.2, .9, 5.6, k); lr('right_leg', -3.4, 1.6, -1.4, 1, 4, 2.6, k, bord=t)
    lr('right_leg', -2.6, 6.3, -2.65, 5, 4, 5.3, o); lr('right_leg', -2.75, 6.1, -2.8, 5.3, .7, 5.6, n); lr('right_leg', -2.75, 8.4, -2.8, 5.3, .7, 5.6, n); lr('right_leg', -2.6, 10.1, -3.7, 5, 1.95, 6.2, n)


def co_trooper(r):
    """line Sardaukar of the landing on Arrakis: hard dark helmet, ribbed breathing mask, wide breast panel, tan pads, drop pack"""
    i, o, k, n, g, t, v = 'k_ivoire', 'cp_ombre', 'cp_olive', 'cp_noir', 'cp_gris', 'cp_tan', 'cp_rouge'
    b, lr = r.b, r.lr
    # helmet: dark shell with an ivory brow, cheek plates, mask with its ribs and hose
    b('head', -4.9, -9.2, -4.8, 9.8, 3.1, 9.8, g); b('head', -4, -10, -3.9, 8, 1, 8, g); b('head', -5.2, -7.6, -5.6, 10.4, 1.3, 2.4, i, bord=o)
    b('head', -4.8, -6.2, 3.8, 9.6, 6, 1.3, g, bord=n); lr('head', -5.2, -6.3, -2.4, 1.1, 5.6, 6.6, g, bord=n); lr('head', -5.9, -5.4, -.8, 1, 3.2, 3.2, i, bord=o)
    b('head', -4.4, -3.6, -5.2, 8.8, 3.7, 1.4, n); b('head', -2.3, -3.9, -6.4, 4.6, 4, 1.7, n, bord=g)
    for y in (-3.3, -2.2, -1.1): b('head', -2.5, y, -6.65, 5, .6, .7, g)
    lr('head', -3.9, -1.9, -6, 1.5, 1.7, 1.3, g)
    b('body', 1.5, -1.2, -4.9, 1.3, 4.8, 1.9, n, (-12, 0, -24), piv=(2.2, -1.2, -4.4))
    # padded collar, trapeze panel that narrows to the belt
    b('body', -5, -1.9, 1.6, 10, 3.2, 2.2, i, bord=o); lr('body', -5.3, -1.7, -3.2, 1.9, 2.9, 5.6, i, (0, 0, -6), bord=o); b('body', -4.4, -.5, -3.5, 8.8, 1.6, 2, o)
    for j, (x, h) in enumerate(((4.9, 2), (4.4, 1.9), (3.7, 1.9), (3, 1.9))): b('body', -x, 1+1.95*j, -3.9+.1*j, 2*x, h, 1.7, i, bord=o)
    for j, h in enumerate((3.4, 4.2, 3.3)): b('body', -3.5+j*1.1, 1.5+.25*j, -4.1, .55, h, .6, v, (0, 0, -6))
    lr('body', -4.7, 1.4, -2.5, .8, 7.8, 5, o)
    # hips: crossed straps, buckle, thigh flaps
    b('body', -5, 9.1, -3.2, 10, 1.4, 6.4, k); b('body', -5.1, 10.2, -3.3, 10.2, 1, 6.6, t, (0, 0, -7)); b('body', -1.5, 8.9, -4, 3, 2.2, 1.1, g, bord='acier')
    lr('body', -5.3, 10.9, -2.8, 1, 3.6, 5.6, i, (0, 0, 7), piv=(-5, 10.9, 0), bord=o); b('body', -2, 11, -3.5, 4, 3.6, .8, i, anim='pan', force=.4, piv=(0, 11, -3.2), bord=o)
    b('body', -4.4, 10.8, 2.5, 8.8, 3.2, .9, i, bord=o); lr('body', -6, 9.7, -2.4, 1.4, 2.7, 2.2, k, bord=t)
    # drop pack: two suspensor drums on a dark frame
    b('body', -3.8, 1.2, 2, 7.6, 6.6, 1.6, g, bord=n); lr('body', -3.5, 1.9, 3.3, 3, 5, 2, i, bord=o); lr('body', -2.6, 3, 5, 1.2, 1.2, .6, 'k_or'); b('body', -.6, 1, 3.3, 1.2, 7, 1, n)
    # shoulders: soft roll, tan pad on both sides; ribbed upper sleeve
    lr('right_arm', -4.3, -3.1, -3, 5.6, 2.9, 6, i, (0, 0, -6), bord=o); lr('right_arm', -5, -2.8, -2.4, 3, 3.6, 4.8, t, (0, 0, -12), bord=k)
    for y in (.6, 1.8, 3): lr('right_arm', -3.7, y, -2.7, 5, 1, 5.4, i, bord=o)
    lr('right_arm', -3.9, 4.2, -2.8, 5.2, 1, 5.6, n); lr('right_arm', -3.8, 5.2, -2.8, 5.3, 3.3, 5.6, i, bord=o); lr('right_arm', -4.6, 5, -1.8, 1.2, 3.6, 3.6, t, bord=k); lr('right_arm', -3.5, 8.5, -2.6, 4.9, 1.8, 5.2, n)
    # legs: two thigh straps, knee pad, rail plate on the shin
    lr('right_leg', -2.7, .8, -2.7, 5, 4, 5.4, i, bord=o); lr('right_leg', -2.9, 2, -2.9, 5.4, .8, 5.8, k); lr('right_leg', -3.6, 1, -1.5, 1, 4.2, 2.8, k, bord=t)
    lr('right_leg', -2.2, 4.3, -3.6, 4.3, 2.2, 1.6, t, bord=k); lr('right_leg', -2.6, 6.6, -2.6, 5.1, 3.9, 5.2, o); lr('right_leg', -1.7, 6.8, -3.4, 3.4, 3.4, 1, i, bord=o)
    for y in (7.3, 8.4, 9.5): lr('right_leg', -1.4, y, -3.65, 2.8, .5, .6, g)
    lr('right_leg', -2.7, 10.3, -3.9, 5.2, 1.75, 6.6, n)


def co_elite(r):
    """assault Sardaukar: full face plate under a tall ridge, three stacked shoulder lames with gold edges, rail plates, mail skirt"""
    i, o, n, g, a, v = 'k_ivoire', 'cp_ombre', 'cp_noir', 'cp_gris', 'k_or', 'cp_rouge'
    b, lr = r.b, r.lr
    b('head', -4.9, -9.1, -4.9, 9.8, 4, 10, i, bord=o); b('head', -4, -10.2, -3.8, 8, 1.3, 8.2, i); lr('head', -3.2, -10.9, -3.4, 1, 1.4, 7.8, g); b('head', -.9, -12.2, -5.4, 1.8, 3.6, 10.6, i, bord=a)
    b('head', -4.6, -8.8, -6, 9.2, 2, 1.7, i, bord=o); b('head', -4.5, -6.9, -5.2, 9, 2.5, 1, 'verre'); lr('head', -3.4, -5.6, -5.5, 1.9, .6, .5, 'lueur_b'); b('head', -.8, -7.2, -6.3, 1.6, 4.4, 1.6, i, bord=a)
    b('head', -4.6, -4.4, -5.1, 9.2, 4.6, 1.2, g); b('head', -3.7, -3.9, -6.1, 7.4, 4.1, 1.6, i, bord=o)
    for y in (-3, -1.9, -.8): b('head', -2.7, y, -6.35, 5.4, .55, .5, n)
    lr('head', -5.3, -6.2, -4, 1.1, 6, 8.8, i, bord=o); b('head', -4.9, -6, 4, 9.8, 6, 1.4, i, bord=o); lr('head', -6, -5, -1.8, 1, 3.6, 3.4, g, bord=a)
    # gorget as high as the chin
    b('body', -6, -3, 2.4, 12, 4.2, 1.7, i, (-5, 0, 0), piv=(0, 1, 3), bord=a); lr('body', -6.2, -2.6, -3.4, 1.6, 3.8, 6.6, i, (0, 0, -8), bord=a); b('body', -4.8, -.8, -4.4, 9.6, 2.1, 2, g, bord=n)
    # breast: two deep plates that leave a dark ribbed belly
    lr('body', -5, .8, -4.3, 4.7, 4.1, 2.3, i, (0, 5, 0), bord=o); b('body', -.8, .9, -4.9, 1.6, 4.8, 1.6, g, bord=a); b('body', -4.4, 4.9, -3.8, 8.8, 1.1, 1.8, a)
    for j, y in enumerate((6, 7.1, 8.2)): b('body', -4+.25*j, y, -3.5, 8-.5*j, 1, 1.6, g if j % 2 else n, bord=n)
    lr('body', -4.9, 1.4, -2.6, 1, 7.8, 5.2, g)
    for j, h in enumerate((2.8, 3.3, 2.6)): b('body', 1.3+j*1.05, 1.2+.2*j, -4.75, .55, h, .6, v, (0, 0, 7))
    # belt, mail skirt with a stiff plate on each hip
    b('body', -5.1, 9.2, -3.4, 10.2, 1.7, 6.8, n, bord=a); b('body', -1.9, 8.9, -4.2, 3.8, 2.4, 1.3, i, bord=a)
    for j, y in enumerate((10.9, 12.5, 14.1)): b('body', -3+.1*j, y, -3.6-.05*j, 6-.2*j, 1.8, .8, g if j % 2 == 0 else 'acier', anim='pan', force=.35, piv=(0, 10.9, -3.3), bord=n)
    for j, y in enumerate((10.9, 12.5)): b('body', -4.4, y, 2.6+.05*j, 8.8, 1.8, .8, g if j % 2 == 0 else 'acier', bord=n)
    lr('body', -6.2, 10.2, -3.2, 1.7, 3.2, 6.4, i, (0, 0, 11), piv=(-5, 10.2, 0), bord=o); lr('body', -6.1, 13, -2.8, 1.4, 2.8, 5.6, i, (0, 0, 11), piv=(-5, 10.2, 0), bord=a)
    # back: armoured pack with two exhausts
    b('body', -4.7, .9, 2, 9.4, 7.4, 2.1, i, bord=o); b('body', -3, 2, 3.8, 6, 4.8, 1.5, g, bord=n); lr('body', -2.6, .2, 4, 1.7, 7.4, 1.9, 'acier', bord=n); b('body', -.6, 3.4, 5, 1.2, 1.6, .6, 'lueur_b')
    # shoulders: three lames, the top one overhangs
    lr('right_arm', -7.2, -4.7, -4.2, 8.4, 2.3, 8.4, i, (0, 0, -3), bord=a); lr('right_arm', -5.6, -5.6, -3.1, 5.6, 1.1, 6.2, g, (0, 0, -3)); lr('right_arm', -7.1, -2.5, -3.9, 6.4, 2.2, 7.8, i, (0, 0, -7), bord=a); lr('right_arm', -6.7, -.4, -3.5, 5, 2.2, 7, i, (0, 0, -10), bord=a)
    lr('right_arm', -3.7, 1.9, -2.7, 5, 2.4, 5.4, n); lr('right_arm', -4.3, 3.8, -3, 5.7, 1.5, 6, g, bord=n); lr('right_arm', -4.2, 5.3, -3.1, 5.8, 3.6, 6.2, i, bord=o)
    for y in (5.7, 6.8, 7.9): lr('right_arm', -4.9, y, -2, 1.1, .7, 4, g)
    lr('right_arm', -3.7, 8.9, -2.8, 5.1, 1.5, 5.6, n)
    # legs: thigh shell, knee with a spike, rail plates
    lr('right_leg', -2.9, .6, -3.5, 5.1, 3.7, 1.9, i, bord=o); lr('right_leg', -3.4, .8, -2.4, 1.2, 4, 4.8, g, bord=n); lr('right_leg', -2.4, .9, 2, 4.6, 3.6, .9, g)
    lr('right_leg', -2.4, 4.3, -4.1, 4.7, 2.3, 2.2, i, bord=a); lr('right_leg', -.6, 4.9, -5.2, 1.2, 1.1, 1.5, a)
    lr('right_leg', -3.1, 6.6, -3.3, 5.7, 3.8, 6.5, i, bord=o)
    for y in (7, 8.1, 9.2): lr('right_leg', -2, y, -3.8, 3.9, .7, .9, g)
    lr('right_leg', -3.1, 10.1, -4.5, 5.8, 1.95, 7.7, n)


def co_champion(r):
    """Bator of the Emperor: human face of old gold, black horsehair crest, muscle cuirass, pteruges, cape lined with dark red"""
    i, o, n, g, a, d, p, v = 'k_ivoire', 'cp_ombre', 'cp_noir', 'cp_gris', 'or_', 'cp_bronze', 'k_pourpre', 'cp_doublure'
    b, lr = r.b, r.lr
    # helmet: black skull, ivory temples, gold face with brow, nose, lips; crest that falls on the nape
    b('head', -4.8, -9.1, -4.7, 9.6, 4, 9.8, n, bord=a); b('head', -3.9, -10.1, -3.7, 7.8, 1.2, 8, n); lr('head', -5.2, -6.2, -3.8, 1.1, 6, 8.6, i, bord=a); b('head', -4.8, -5.8, 4, 9.6, 5.9, 1.4, i, bord=a)
    b('head', -4.45, -5, -4.5, 8.9, 5.1, 3, n); b('head', -4.1, -8.2, -5.8, 8.2, 2.1, 1.7, a, bord=d); lr('head', -3.9, -6.2, -5.9, 3, .8, 1.3, d, (0, 0, -7)); b('head', -4.3, -5.9, -5, 8.6, 1.7, .9, 'sombre'); lr('head', -4.2, -4.6, -5.6, 3.3, 2.5, 1.4, a, (0, 0, 7))
    b('head', -.8, -6.4, -6.5, 1.6, 3.8, 1.8, a); b('head', -1.1, -3.1, -6.6, 2.2, .8, 1, d); b('head', -3.4, -2.6, -5.7, 6.8, 2.8, 1.5, a, bord=d); b('head', -1.5, -1.9, -5.95, 3, .5, .6, 'cp_doublure')
    b('head', -1.1, -11.2, -5.3, 2.2, 1.7, 10.6, a, bord=d)
    for j, (y, z, h, q) in enumerate(((-14, -5.9, 3.4, 8), (-14.6, -3.2, 4, 0), (-14.2, -.4, 3.8, -8), (-13.2, 2.2, 4, -18), (-11.4, 4.4, 5.4, -6), (-7.4, 5.4, 6, 4))): b('head', -.8-.05*(j % 2), y, z, 1.6+.1*(j % 2), h, 3, n, (q, 0, 0), bord=g)
    # collar standing behind the head, gorget
    b('body', -6.2, -4.2, 3.4, 12.4, 5.4, 1, p, (-12, 0, 0), piv=(0, 1, 3.6), bord=a); b('body', -5.2, -3.5, 2.9, 10.4, 4.4, .7, v, (-12, 0, 0), piv=(0, 1, 3.6)); lr('body', -6.3, -2.9, -2, 1, 4.2, 5.8, p, (0, 0, -12), bord=a)
    b('body', -4.9, -1, -3.8, 9.8, 2, 7.2, i, bord=a)
    # muscle cuirass: breast, ribs, belly in six
    lr('body', -4.9, .9, -4.3, 4.8, 3.3, 2.3, i, (0, 6, 0), bord=o); b('body', -.35, 1, -4.2, .7, 7.8, 1.4, o); lr('body', -4.6, 4, -3.5, 1.9, 5, 1.6, i, bord=o)
    for j, y in enumerate((4.3, 5.9, 7.5)): lr('body', -2.8+.1*j, y, -4, 2.4-.1*j, 1.4, 1.9, i, bord=o)
    b('body', -1.5, -.3, -4.8, 3, 2.4, 1.2, a, bord=d); b('body', -.6, .4, -5, 1.2, 1.1, .5, p); lr('body', -4.8, 1.5, -2.6, .9, 7.7, 5.2, o)
    # belt, strips of leather tipped with gold, purple tabard
    b('body', -5, 9.1, -3.4, 10, 1.7, 6.8, a, bord=d); b('body', -1.4, 8.8, -4.2, 2.8, 2.4, 1.2, d, bord=a)
    b('body', -1.5, 11, -3.9, 3, 5.3, .8, p, anim='pan', force=.5, piv=(0, 11, -3.5), bord=a)
    for x in (-4.7, -3.1): lr('body', x, 10.7, -3.7, 1.5, 4.8, .8, i, anim='pan', force=.35, piv=(x+.7, 10.7, -3.4), bord=o); lr('body', x, 15.2, -3.75, 1.5, .9, .9, a, anim='pan', force=.35, piv=(x+.7, 10.7, -3.4))
    for z in (-2.9, -.9, 1.1): lr('body', -5.6, 10.6, z, .9, 5, 1.8, i, (0, 0, 7), piv=(-5, 10.6, 0), bord=o); lr('body', -5.65, 15.5, z, 1, .9, 1.8, a, (0, 0, 7), piv=(-5, 10.6, 0))
    b('body', -4.4, 10.7, 2.5, 8.8, 4, .8, i, bord=o)
    # cape: purple outside, dark red inside, a gold bar at the shoulders
    b('body', -4.3, .7, 2, 8.6, 7, 1.5, i, bord=o); k = dict(anim='cape', force=.8, piv=(0, -.2, 4.4)); q = (4, 0, 0)
    b('body', -6.7, -.2, 4.1, 13.4, 21.2, .9, p, q, bord=a, **k); b('body', -6.3, 0, 3.5, 12.6, 20.6, .7, v, q, **k); b('body', -7, -.7, 3.4, 14, 1.8, 2.1, a, bord=d)
    for x in (-3.9, -.45, 3): b('body', x, 1, 4.6, .9, 19.6, .65, 'k_nuit', q, **k)
    # shoulders: gold dome shaped like a lion's brow over two ivory lames
    lr('right_arm', -5.9, -4, -3.8, 7.1, 2.6, 7.6, a, (0, 0, -7), bord=d); lr('right_arm', -4.3, -4.9, -2.8, 4.6, 1.2, 5.6, a, (0, 0, -7)); lr('right_arm', -6.5, -3.4, -1.4, 1, 2, 2.8, d, (0, 0, -7)); lr('right_arm', -6.1, -1.6, -3.5, 5, 2.1, 7, i, (0, 0, -11), bord=a); lr('right_arm', -5.5, .4, -3.1, 3.8, 2.2, 6.2, p, (0, 0, -13), bord=a)
    lr('right_arm', -3.7, 2.4, -2.7, 5, 2.6, 5.4, n); lr('right_arm', -4.1, 4.9, -3, 5.6, 3.9, 6, i, bord=a); lr('right_arm', -4.7, 5.5, -1.5, 1, 2.6, 3, a, bord=d); lr('right_arm', -3.6, 8.8, -2.7, 5, 1.6, 5.4, n)
    # legs: greaves with a moulded knee
    lr('right_leg', -2.8, .7, -3.1, 5, 3.6, 1.5, n); lr('right_leg', -2.3, 4, -3.9, 4.5, 2.5, 2, a, bord=d); lr('right_leg', -3, 6.4, -3.2, 5.6, 4.1, 6.4, i, bord=a); lr('right_leg', -.9, 6.6, -3.9, 1.8, 3.8, 1, i, bord=o); lr('right_leg', -2.9, 10.1, -4.3, 5.6, 1.95, 7.3, n)
    lr('right_leg', -3, 11, -4.4, 5.8, .5, 1.6, a)


# ------------------------------------------------------------------ Fremen: everything stands on the stillsuit of tenue_distille.py
import tenue_distille as D
MAT.update(fp_lin='b9ab8c', fp_lin2='8f8267', fp_cuir='57402c', fp_cuir2='3a2b1f', fp_nuit='3b3833', fp_nuit2='2a2825', fp_os='ab9a70', fp_os2='75663f', fp_iris='2f5fa6', fp_lame='d8cfb4', fp_ocre='8f5a33')
for g_ in 'rtec': H.P['fr'+g_] = dict(H.P['fr'], a='d_base', b='d_base', c='d_pad', s='d_noir')
TETES.update(fr_recruit='fr_ca', fr_trooper='fr_ca', fr_champion='fr_ca')
FERMES += ['fremen_elite']; T_.BANDES['fr'] = ('fp_ocre', 'fp_os2')
T.CASQUES['fr_elite'] = dict(haut=(-3.9, 3.9, -8.8, -7.2, -6), bas=(-2.9, 2.9, -2.6, -.4, -6.9), cote=(5.4, -5, -.8, -2.4, 2.4), dessus=None, cape=(-9.6, 4), lampes=(), griffe='fp_cuir2', plaque=('fp_cuir', 'fp_os2', 'd_pad'), poudre='b0925f')


def _tube(r):
    """nose plug and its tube down to the neck"""
    r.b('head', -.7, -3.1, -4.9, 1.4, .8, .9, 'd_noir'); r.b('head', .5, -2.9, -4.75, 4, .55, .6, 'd_tube', (0, 0, 10), (.5, -2.9, -4.5)); r.b('head', 4.1, -2.3, -4.6, .7, 2.7, .8, 'd_tube')


def fr_recruit(r):
    """young Fremen of the sietch: stillsuit, brown cloth tied low on the skull, short pale tunic without sleeves, leather apron"""
    l, l2, c, c2 = 'fp_lin', 'fp_lin2', 'fp_cuir', 'fp_cuir2'; b, lr = r.b, r.lr
    D.torse(r); D.bras(r); D.bassin(r); D.jambes(r); D.bottes(r)
    # cloth: two turns, a knot on the side, a tail on the back
    b('head', -4.6, -8.9, -4.6, 9.2, 2, 9.3, 'f_brun'); b('head', -4, -9.5, -3.9, 8, .9, 7.8, 'f_brun'); b('head', -4.9, -7.7, -5, 9.8, 1.2, 9.9, 'f_toile', (0, 0, 3)); b('head', -4.7, -6.8, .4, 9.4, 7.3, 4.5, 'f_brun')
    b('head', 4.3, -8.4, .4, 1.5, 2, 2.2, 'f_toile'); b('head', -2.6, -5.4, 4.5, 3.2, 7, .8, 'f_toile', (5, 0, 6), (0, -5, 4.5)); _tube(r)
    b('body', -4.9, -1.3, -3.9, 9.8, 2.2, 7.8, 'f_toile', (0, 0, 4)); b('body', -4.6, .5, -4.3, 5.4, 1.9, 1.6, 'f_toile', (0, 0, 12))
    # tunic open on the suit, edges darker
    lr('body', -4.8, .6, -3.9, 3.3, 8.6, 1.5, l, bord=l2); b('body', -4.8, .6, 2.6, 9.6, 8.6, 1.4, l, bord=l2); lr('body', -4.95, 2.6, -3, .9, 6.6, 6, l); lr('right_arm', -3.7, -2.7, -2.9, 2.6, 1.6, 5.8, l, (0, 0, -8), bord=l2)
    # belt of rope, leather apron in front and behind, pouch
    b('body', -5, 8.9, -4.2, 10, 1, 8.4, c2); b('body', -5.1, 9.7, -4.1, 10.2, .8, 8.2, 'f_toile', (0, 0, -5)); b('body', 2.4, 9.6, -4.9, 2.2, 2.3, 1.4, c, bord=c2)
    b('body', -3.1, 10.3, -4.2, 6.2, 7, .9, c, anim='pan', force=.5, piv=(0, 10.3, -3.8), bord=c2); b('body', -4.4, 10.3, 3, 8.8, 5.4, .9, l, anim='pan', force=.4, piv=(0, 10.3, 3.4), bord=l2)
    lr('body', -5, 10.2, -2.9, .9, 4, 5.8, l, (0, 0, 5), (-4.6, 10.2, 0), bord=l2)


def fr_trooper(r):
    """scout of the deep desert: leather cap with a peak and ear flaps, veil on the mouth, thick scarf, fremkit, thigh straps"""
    c, c2, v, n = 'fp_cuir', 'fp_cuir2', 'f_gris', 'd_noir'; b, lr = r.b, r.lr
    D.torse(r); D.bras(r); D.bassin(r); D.jambes(r); D.bottes(r)
    b('head', -4.7, -9.4, -4.6, 9.4, 3, 9.4, c, bord=c2); b('head', -3.8, -10, -3.7, 7.6, .9, 7.6, c); b('head', -4.3, -7.6, -7.5, 8.6, .8, 3.6, c2, (8, 0, 0), (0, -7.6, -4.6))
    lr('head', -5.2, -7, -2.6, 1, 5.8, 4.2, c, bord=c2); b('head', -4.7, -6.6, 3.8, 9.4, 7.4, 1.2, c, bord=c2); b('head', -4.6, -6.6, .6, 9.2, 5.8, 3.6, c2)
    b('head', -4.6, -8.3, -5, 9.2, .8, .8, 'fp_os2'); b('head', -4.5, -3.7, -5.2, 9, 4.4, 1.4, v, bord='f_noir'); b('head', -2.2, -3.3, -5.8, 4.4, 2.6, 1, v); _tube(r)
    # scarf: two coils and one end on the chest
    b('body', -5.3, -1.7, -4.5, 10.6, 2.6, 9, v, (0, 0, -4)); b('body', -4.9, .4, -4.9, 9.8, 1.7, 8.6, 'f_sable', (0, 0, 5)); b('body', -4.1, 1.7, -4.9, 2.8, 6, 1.1, v, (0, 0, 6), bord='f_noir')
    # leather harness, water rings, belt with pouches and a knife
    b('body', 1.5, 1.2, -4, 1.6, 8.6, 1.1, c, (0, 0, 16), (2.3, 1.2, -3.5)); lr('body', -4.9, 2, -2.8, .8, 7, 5.6, c2)
    b('body', -5, 8.9, -3.7, 10, 1.5, 7.4, c2); lr('body', -4.9, 9.2, -4.6, 2.3, 2.5, 1.5, c, bord=c2); b('body', -1.4, 8.7, -4.5, 2.8, 2, 1.1, 'fp_os2', bord=c2); b('body', 4.5, 9.6, -2.6, 1.3, 6, 1.9, 'fp_os', (-10, 0, -4), (5, 9.6, -1.6), bord=c2)
    b('body', -4.5, 10.2, 2.4, 9, 4.6, .9, v, anim='pan', force=.4, piv=(0, 10.2, 2.8), bord='f_noir'); lr('body', -5.2, 10.2, -2.8, .9, 4.4, 5.6, v, (0, 0, 6), (-4.8, 10.2, 0), bord='f_noir')
    # fremkit: bag, rolled stilltent, paracompass, folded thumper
    b('body', -3.9, 1.6, 2.5, 7.8, 6.8, 2.8, c, bord=c2); b('body', -4.7, -.5, 2.7, 9.4, 2.4, 2.5, 'f_sable', bord='f_brun'); lr('body', -3.2, -.6, 2.6, .8, 2.6, 2.7, c2); b('body', -2.4, 3.8, 5, 4.8, 3.2, 1, 'd_pad', bord=c2); b('body', 4, 0, 3.2, 1.1, 8.6, 1.1, 'acier')
    # one padded leather shoulder on each side, bracers, knee and shin wraps
    lr('right_arm', -4.7, -3.3, -3.1, 5.8, 2.6, 6.2, c, (0, 0, -7), bord=c2); lr('right_arm', -4.5, -1, -2.9, 2.4, 1.8, 5.8, c, (0, 0, -9), bord=c2); lr('right_arm', -4.3, 4.9, -2.9, 2.6, 3.4, 5.8, c, bord=c2)
    lr('right_leg', -2.9, 2, -3, 4.75, .9, 6, c2); lr('right_leg', -2.2, 4.2, -3.9, 4, 2.3, 1.6, c, bord=c2)
    for y in (7.2, 8.5): lr('right_leg', -2.85, y, -3.2, 4.7, .8, 6.1, 'f_sable')


def fr_elite(r):
    """Fedaykin: mask of curved segments, breast and shoulders of bone coloured ribbed plates, chain of discs on the belly"""
    o, o2, c, c2, n = 'fp_os', 'fp_os2', 'fp_cuir', 'fp_cuir2', 'd_noir'; b, lr = r.b, r.lr
    D.torse(r); D.bras(r); D.bassin(r); D.jambes(r); D.bottes(r)
    # hood of leather, then the mask: a pointed brow and four segments that step forward down to the filter
    b('head', -4.9, -9.5, -4.4, 9.8, 9.8, 9.4, c, bord=c2); b('head', -4, -10.3, -3.4, 8, 1, 7.6, c); b('head', -1, -11, -4.6, 2, 1.8, 9.2, o2, bord=c2)
    b('head', -4.7, -9.3, -5.7, 9.4, 2.4, 2, o, bord=o2); b('head', -1.5, -10.6, -6, 3, 3.6, 1.9, o, bord=o2); b('head', -4.4, -7, -5, 8.8, 1.9, .9, 'sombre'); lr('head', -3.6, -6.4, -5.3, 2.3, .8, .5, 'fp_iris')
    for y, w, z, h in ((-5.2, 4.7, -5.7, 1.5), (-3.8, 4.2, -6.1, 1.4), (-2.5, 3.5, -6.5, 1.4), (-1.2, 2.7, -6.8, 1.5)): b('head', -w, y, z, 2*w, h, 2.4, o, bord=o2)
    b('head', -.5, -6.9, -6.3, 1, 6, 1.6, o2); lr('head', -5.6, -5.8, -2.8, 1.1, 5, 5, o, bord=o2); lr('head', -4.6, -1.6, -5.2, 1.6, 1.8, 3, 'd_tube')
    b('body', -5.2, -1.9, -4, 10.4, 2.9, 8, c, bord=c2)
    # breast: three pairs of ribs that close like a cage, back the same
    for j, (w, y) in enumerate(((4.9, .9), (4.7, 2.7), (4.3, 4.5))): lr('body', -w, y, -4.3+.1*j, w-.5, 1.6, 2, o, (0, 0, 7), bord=o2)
    b('body', -.9, .6, -4.9, 1.8, 6.4, 1.8, c, bord=c2)
    for y in (1, 2.8, 4.6): b('body', -4.6, y, 2.4, 9.2, 1.5, 1.5, o, bord=o2)
    b('body', -1.1, .5, 3.4, 2.2, 8, 1.3, c2); lr('body', -5, 1.2, -2.6, .9, 7.6, 5.2, c)
    # chain of discs, belt, thigh plates in scales, hide at the back
    b('body', -5, 9, -3.8, 10, 1.6, 7.6, c2)
    for x, y in ((-4.2, 7.2), (-2.6, 8), (-.9, 8.4), (.8, 8), (2.4, 7.2)): b('body', x, y, -4.5, 1.8, 1.8, 1.4, o2, bord=c2)
    for j in range(3): lr('body', -5.9-.1*j, 10.3+1.7*j, -3.2, 1.5, 1.9, 6.4, o, (0, 0, 9), (-5, 10.3, 0), bord=o2)
    b('body', -2.3, 10.5, -4, 4.6, 5.6, .9, c, anim='pan', force=.4, piv=(0, 10.5, -3.6), bord=c2); b('body', -4.3, 10.5, 2.6, 8.6, 5.4, .9, c, anim='pan', force=.4, piv=(0, 10.5, 3), bord=c2)
    # shoulders: fan of four ribs, very wide
    for j, (x, y, w) in enumerate(((-6.9, -4.6, 7.9), (-7.3, -3, 6), (-7.2, -1.4, 5.2), (-6.7, .2, 4.2))): lr('right_arm', x, y, -3.9+.2*j, w, 1.5, 7.8-.4*j, o, (0, 0, -6-3*j), bord=o2)
    lr('right_arm', -5.3, -5.2, -2.6, 5.2, 1, 5.2, c, (0, 0, -5))
    lr('right_arm', -4.2, 4.6, -3.1, 5.6, 4, 6.2, c, bord=c2)
    for y in (4.9, 6.2, 7.5): lr('right_arm', -4.8, y, -2.4, 1.4, .9, 4.8, o, bord=o2)
    lr('right_leg', -2.5, 1, -3.6, 4.3, 1.3, 1.6, o, bord=o2); lr('right_leg', -2.5, 2.6, -3.6, 4.3, 1.3, 1.6, o, bord=o2); lr('right_leg', -2.4, 4.1, -4.2, 4.2, 2.3, 2.1, o, bord=o2)
    lr('right_leg', -2.9, 6.6, -3.1, 4.75, 3.7, 6.2, c, bord=c2)
    for y in (6.9, 8.1, 9.3): lr('right_leg', -2.1, y, -3.9, 3.7, .9, 1.4, o, bord=o2)


def fr_champion(r):
    """naib: deep hood held by a knotted cord, veil, wide mantle, long night coloured jubba, crysknife on the breast"""
    n, n2, l, c, c2, o = 'fp_nuit', 'fp_nuit2', 'f_toile', 'fp_cuir', 'fp_cuir2', 'fp_os'; b, lr = r.b, r.lr
    D.torse(r); D.bras(r); D.bassin(r); D.jambes(r); D.bottes(r)
    # hood: a deep frame around the face, a point thrown back, cord with its knot, sand veil
    b('head', -5.4, -10.2, -5.9, 10.8, 2.7, 10.8, n, bord=n2); b('head', -4.3, -11.2, -4.4, 8.6, 1.2, 9.4, n); b('head', -2.9, -11.3, 3, 5.8, 3.4, 4, n, (-24, 0, 0), (0, -9.6, 4), bord=n2)
    lr('head', -5.7, -8, -5.8, 1.5, 9, 10.4, n, (0, 0, 2), bord=n2); b('head', -5, -8, 3.7, 10, 9, 1.4, n); b('head', -4.3, -7.7, -5.1, 8.6, 1.1, 1, n2)
    b('head', -5.65, -9.3, -6.1, 11.3, 1, 11.2, l); lr('head', -3.2, -9.7, -6.4, 2, 1.7, 1, l, (0, 0, 20)); b('head', -.9, -9.6, -6.6, 1.8, 1.6, 1.2, 'fp_ocre')
    b('head', -4.4, -3.8, -5.4, 8.8, 4.6, 1.5, l, bord='f_sable'); b('head', -2.3, -3.5, -6, 4.6, 2.6, 1.1, l); _tube(r)
    # mantle on the shoulders, knotted keffiyeh
    b('body', -5.45, -2, -4.6, 10.9, 2.6, 9.4, l, (0, 0, 3), bord='f_sable'); b('body', -5, .2, -5, 10, 1.9, 9, 'f_sable', (0, 0, -4)); b('body', -1.9, .3, -5.8, 3.4, 2.5, 1.6, l, (0, 0, 10), bord='f_sable')
    lr('body', -5.2, .8, -4, 2.6, 8.4, 1.7, n, bord=n2); lr('body', -5.3, 1.2, -3, 1.1, 8, 6, n)
    # crysknife in its sheath across the breast: bone handle, pale blade edge
    b('body', -3.9, 3.9, -4.8, 6.6, 1.9, 1.3, c, (0, 0, 32), (-.5, 4.8, -4.2), bord=c2); b('body', -6.6, 4.2, -4.7, 2.9, 1.2, 1.1, 'fp_lame', (0, 0, 32), (-.5, 4.8, -4.2), bord='fp_os2')
    b('body', -5, 9, -4.1, 10, 1.7, 8.2, 'fp_ocre', bord=c2); b('body', -1.5, 8.95, -4.8, 3, 2.1, 1.2, o, bord='fp_os2')
    for x in (-3.7, -2.5): b('body', x, 10.2, -4.6, .9, 2.6, .9, o, bord='fp_os2')
    # jubba: front panels open on the suit, sides, cloak to the heels
    lr('body', -5.2, 10.5, -4, 2.7, 9.3, .9, n, anim='pan', force=.5, piv=(-3.8, 10.5, -3.6), bord='fp_ocre'); lr('body', -5.8, 10.4, -3, 1, 8, 6, n, (0, 0, 6), (-5.2, 10.4, 0), bord=n2)
    k = dict(anim='cape', force=.8, piv=(0, -.2, 4.4)); q = (4, 0, 0)
    b('body', -7.2, -.2, 4.1, 14.4, 21.6, .9, n, q, bord='fp_ocre', **k); b('body', -6.7, 0, 3.5, 13.4, 21, .7, n2, q, **k)
    for x in (-5, -1.9, .9, 3.9): b('body', x, .6, 4.7, 1.1, 20.2, .6, n2, q, **k)
    # wide sleeves of the cloak over the arm
    lr('right_arm', -5, -3.4, -3.5, 6.2, 3, 7, n, (0, 0, -7), bord=n2); lr('right_arm', -4.6, -1, -3.3, 5.6, 4.9, 6.6, n, (0, 0, -3), bord='fp_ocre')
    lr('right_leg', -2.2, 4.2, -3.9, 4, 2.3, 1.6, c, bord=c2); lr('right_leg', -2.9, 6.9, -3.1, 4.75, 3, 6.1, c, bord=c2); lr('right_leg', -3, 7.9, -3.3, 4.85, .8, 6.4, l)


# ------------------------------------------------------------------ smugglers: gear of every origin, nothing symmetrical
MAT.update(cq_brun='5b3f28', cq_brun2='38271a', cq_toile='857753', cq_toile2='5d5339', cq_chale='7c3a30', cq_chale2='552620', cq_bleu='3d566c', cq_bleu2='283a4a', cq_acier='7b7f86', cq_acier2='53565c',
           cq_bronze='8a6a3e', cq_bronze2='5c4527', cq_poil='8b7a62', cq_noir='26211d', cq_blanc='b9b2a0', cq_verre='c8401f', cq_ambre='8a5f26')
H.P['ctr'] = dict(H.P['ct'], a='cq_toile', b='cq_brun', c='cq_brun2', s='cq_noir')
H.P['ctt'] = dict(H.P['ct'], a='cq_brun', b='cq_toile2', c='cq_brun2', s='cq_noir')
H.P['cte'] = dict(H.P['ct'], a='cq_bleu2', b='cq_bleu2', c='cq_acier2', s='cq_noir')
H.P['ctc'] = dict(H.P['ct'], a='cq_brun', b='cq_noir', c='cq_bronze', s='cq_noir')
TETES.update(ct_recruit='ct_ca')
FERMES += ['smugglers_trooper', 'smugglers_elite', 'smugglers_champion']; T_.BANDES['ct'] = ('cq_chale', 'cq_bronze')
_ct = dict(griffe='cq_noir', plaque=('cq_bronze', 'cq_acier2', 'cq_chale'), poudre='a58a62')
T.CASQUES['ct_trooper'] = dict(haut=(-3.9, 3.9, -8.9, -7.4, -5.9), bas=(-3.6, 3.6, -2.9, -.6, -5.7), cote=(5.4, -5, -.8, -2.4, 2.4), dessus=None, cape=(-10.3, 4.4), lampes=(), **_ct)
T.CASQUES['ct_elite'] = dict(haut=(-4, 4, -9.4, -8, -5.6), bas=(-3.4, 3.4, -2.8, -.4, -6), cote=(5.4, -5, -.8, -2.4, 2.4), dessus=None, cape=(-10.4, 4), lampes=(), **_ct)
T.CASQUES['ct_champion'] = dict(haut=(-3.9, 3.9, -8.8, -7.2, -5.8), bas=(-3.2, 3.2, -2.6, -.3, -6), cote=(5.3, -5, -.8, -2.4, 2.4), dessus=None, cape=(-10, 4), lampes=(), **_ct)


def _lacets(r, c, c2, y0=6.8):
    """laced boots of the smugglers"""
    lr = r.lr
    lr('right_leg', -2.7, y0, -2.8, 5.1, 3.6, 5.5, c, bord=c2); lr('right_leg', -2.8, 10.2, -3.9, 5.2, 1.75, 6.7, c2)
    for y in (y0+.5, y0+1.6, y0+2.7): lr('right_leg', -1.5, y, -3.15, 3, .5, .6, 'cq_toile')


def ct_recruit(r):
    """hired hand of the spice lighters: knotted head cloth, faded red shawl on one side, big chest pocket, rolled sleeves, laced boots"""
    t, t2, c, c2, q, q2, n = 'cq_toile', 'cq_toile2', 'cq_brun', 'cq_brun2', 'cq_chale', 'cq_chale2', 'cq_noir'; b, lr = r.b, r.lr
    b('head', -4.6, -8.9, -4.6, 9.2, 2.3, 9.3, q); b('head', -3.9, -9.5, -3.9, 7.8, .9, 7.8, q); b('head', -4.75, -7.1, -4.85, 9.5, .8, 9.7, q2, (0, 0, -3)); b('head', -4.65, -6.8, 1.2, 9.3, 7.2, 3.7, q)
    b('head', -1.2, -6.4, 4.6, 2.4, 1.8, 1.5, q2); b('head', -2.6, -5.1, 4.7, 2, 5.4, .8, q, (6, 0, 12), (-1.4, -5, 5)); b('head', .6, -5.1, 4.8, 1.8, 4.2, .8, q, (6, 0, -14), (1.4, -5, 5))
    # waistcoat on a shirt, one large pocket
    b('body', -4.5, .2, -2.7, 9, 8.9, 5.4, t); lr('body', -4.7, .5, -3.2, 3, 9, 6.4, c, bord=c2); b('body', -.5, .8, -3.05, 1, 8, .6, t2); b('body', -4.3, 3.8, -4, 3.4, 3.4, 1.2, t, bord=t2); b('body', -4.45, 3.5, -4.15, 3.7, 1.2, 1.4, t2)
    # shawl: thrown over the left shoulder, patched, one end in front
    b('body', -5, -1.5, -3.9, 10, 2.3, 7.8, q, (0, 0, 6), bord=q2); b('body', .5, .3, -4.3, 4.7, 3.4, 1.5, q, (0, 0, 8), bord=q2); b('body', 1.7, 3.2, -4.2, 2.7, 4.4, 1.1, q, (0, 0, -5), bord=q2); b('body', 2.2, 4.3, -4.45, 1.5, 1.5, .5, t, (0, 0, -5)); b('body', -3.9, .2, 2.6, 8.2, 3.8, 1.2, q, (0, 0, -7), bord=q2)
    b('left_arm', -1.9, -3.1, -2.9, 5.8, 3.6, 5.8, q, (0, 0, 7), bord=q2)
    lr('right_arm', -3.4, -2.4, -2.5, 4.7, 5.4, 5, t); lr('right_arm', -3.65, 2.6, -2.75, 5.2, 1.5, 5.5, t2); lr('right_arm', -3.5, 7.8, -2.6, 4.9, 2.4, 5.2, c, bord=c2)
    b('body', -4.9, 9, -3.5, 9.8, 1.5, 7, c2); b('body', -1.1, 8.95, -4.1, 2.2, 1.8, .9, 'cq_bronze'); b('body', -5.5, 9.4, -3.2, 2, 3.6, 2.8, c, bord=c2); b('body', 2.8, 9.7, -4.4, 1.9, 2.2, 1.3, t, bord=t2); b('body', 4.5, 9.6, -1, 1, 4.6, 1.4, 'cq_acier2', (-6, 0, -5), (4.9, 9.6, 0))
    lr('right_leg', -2.5, .8, -2.6, 4.8, 6.4, 5.2, c); lr('right_leg', -2.9, 2.6, -1.8, 1, 3, 3.4, t2, bord=c2); b('right_leg', -2.1, 3.6, -3, 3.4, 2.4, .8, t2, bord=t)
    _lacets(r, c2, n)


def ct_trooper(r):
    """desert runner: loose hood over a gas mask with two round glasses and a drum filter, quilted jacket, one plate on the left shoulder"""
    t, t2, c, c2, n, z = 'cq_toile', 'cq_toile2', 'cq_brun', 'cq_brun2', 'cq_noir', 'cq_bronze'; b, lr = r.b, r.lr
    b('head', -5, -9.8, -5.1, 10, 2.6, 10.2, t2, bord=c2); b('head', -4, -10.6, -3.8, 8, 1, 8.4, t2); b('head', -2.6, -10.2, 3.6, 5.2, 4.6, 3, t2, (-20, 0, 0), (0, -9, 4)); lr('head', -5.3, -7.6, -5, 1.4, 8, 9.8, t2, (0, 0, 3), bord=c2); b('head', -4.8, -7.4, 3.9, 9.6, 8, 1.4, t2)
    b('head', -4.3, -7.5, -4.8, 8.6, 7.6, 1.6, n); lr('head', -3.9, -6.9, -5.7, 3.3, 3.1, 1.4, z, bord='cq_bronze2'); lr('head', -3.3, -6.3, -6, 2.1, 1.9, .6, 'cq_ambre'); b('head', -3, -3.7, -5.5, 6, 3.4, 1.4, c, bord=c2); b('head', -1.5, -3.3, -7.1, 3, 2.8, 2, 'cq_acier2', bord=n); b('head', -1, -2.8, -7.4, 2, 1.8, .5, n); lr('head', -4.4, -3, -5, 1.4, 1, 1.3, c2)
    b('body', -5, -1.5, -3.8, 10, 2.6, 7.6, t2, (0, 0, 3), bord=c2)
    # quilted jacket: rows of padding, slanted closing
    for j in range(4): b('body', -4.6, .9+2.05*j, -3.5+.05*(j % 2), 9.2, 1.9, 6.9-.1*(j % 2), c, bord=c2)
    b('body', .3, .8, -3.95, 1.5, 8.4, .8, t2, (0, 0, 7), (1, .8, -3.5)); b('body', -3.9, 2.2, -4.2, 3, 2.9, 1.2, t, bord=t2); b('body', -3.5, 5.9, -4, 2.6, .9, .8, z)
    # filter hose to the bottle on the back, bedroll
    b('body', -4.9, 1, -4, 1, 7.6, 1, n, (0, 0, -6), (-4.4, 1, -3.5)); b('body', -3.8, 1.2, 3, 3.5, 7, 2.7, 'cq_acier2', bord=n); b('body', .3, 1.6, 3, 3.6, 5.6, 2.4, t, bord=t2); b('body', -4.3, 3.3, 3.2, 8.6, 1, 2.9, c2)
    b('body', -5, 9, -3.9, 10, 1.6, 7.8, c2); b('body', -1.2, 8.8, -4.5, 2.4, 2, .9, z); b('body', -4.8, 9.4, -4.9, 2.8, 2.8, 1.6, t, bord=t2); b('body', 2.1, 9.4, -4.8, 2.3, 2.4, 1.5, c, bord=c2); b('body', 4.4, 9.4, -2.6, 1.7, 5, 2.8, c, (0, 0, -5), (5, 9.4, 0), bord=c2)
    lr('body', -5.2, 10.4, -3.1, 1, 4, 6.2, c, (0, 0, 6), (-4.8, 10.4, 0), bord=c2); b('body', -4.5, 10.4, 2.7, 9, 4.4, .9, c, anim='pan', force=.4, piv=(0, 10.4, 3.1), bord=c2)
    # arms: quilted; the left shoulder only carries a dented plate with a worn red mark
    lr('right_arm', -3.9, -2.8, -2.9, 5.2, 2.5, 5.8, c, (0, 0, -5), bord=c2); lr('right_arm', -3.6, -.3, -2.65, 5, 2.2, 5.3, c, bord=c2); lr('right_arm', -3.6, 2, -2.65, 5, 2.2, 5.3, c, bord=c2)
    b('left_arm', -1.9, -4, -3.5, 7.2, 2.6, 7, 'cq_acier2', (0, 0, 7), bord=n); b('left_arm', 1.1, -1.6, -3.3, 4.2, 2.6, 6.6, 'cq_acier2', (0, 0, 11), bord=n); b('left_arm', 2, -4.25, -2, 1.1, .6, 4, 'cq_chale', (0, 0, 7))
    lr('right_arm', -3.9, 4.5, -2.9, 5.4, 3.8, 5.8, t2, bord=c2); lr('right_arm', -3.5, 8.3, -2.6, 4.9, 1.9, 5.2, n)
    lr('right_leg', -2.6, .7, -2.7, 4.9, 5.4, 5.4, t2); lr('right_leg', -2.9, 1.8, -2.9, 5.2, .9, 5.8, c2); lr('right_leg', -2.2, 4.1, -3.7, 4.2, 2.4, 1.5, c, bord=c2)
    _lacets(r, c, n)


def ct_elite(r):
    """breaker of blockades: steel and blue helmet with a hide brow and red goggles, breathing drum and hoses, white breast, coat skirts"""
    u, u2, a, a2, n, z, w = 'cq_bleu', 'cq_bleu2', 'cq_acier', 'cq_acier2', 'cq_noir', 'cq_bronze', 'cq_blanc'; b, lr = r.b, r.lr
    b('head', -4.9, -9.8, -4.7, 9.8, 4, 9.8, u, bord=u2); b('head', -4, -10.6, -3.8, 8, 1, 8, u); b('head', -1.3, -11.2, -4.9, 2.6, 2, 10, a, bord=a2); b('head', -4.9, -6.4, 3.7, 9.8, 6.6, 1.5, u, bord=u2); lr('head', -5.3, -6.4, -3.4, 1.2, 6.4, 7.4, u, bord=u2)
    b('head', -5.1, -8.2, -5.9, 10.2, 1.6, 2.2, 'cq_poil')
    for x in (-4.6, -2.4, .2, 2.7): b('head', x, -7.1, -5.9, 1.6, .9, .9, 'cq_poil')
    b('head', -4.5, -6.9, -5, 9, 2.9, 1.2, n); lr('head', -4, -6.3, -5.8, 3.5, 2.5, 1.3, a2, bord=n); lr('head', -3.5, -5.8, -6.05, 2.5, 1.5, .6, 'cq_verre')
    b('head', -4.5, -3.9, -5.3, 9, 4.1, 1.5, a2, bord=n); b('head', -2.2, -3.6, -6.8, 4.4, 3.7, 2, z, bord='cq_bronze2')
    for y in (-3, -2, -1): b('head', -1.6, y, -7, 3.2, .5, .5, n)
    lr('head', -4.6, -2.6, -6.2, 2.5, 1.4, 1.5, n); lr('head', -6.1, -4.9, -1.6, 1.1, 3.4, 3.4, a, bord=a2)
    # collar, hoses that run to the pack, white breast with a red band
    b('body', -5.6, -2.3, -4, 11.2, 3.4, 8.2, a2, bord=n); lr('body', -5.4, -.6, -4.9, 1.3, 7, 1.3, n, (0, 0, -7), (-4.7, -.6, -4.3))
    b('body', -4.9, .9, -4.3, 9.8, 4.4, 2.6, w, bord='cq_toile2'); b('body', -4.4, 5.2, -4, 8.8, 2.3, 2.2, w, bord='cq_toile2'); b('body', 1.3, .85, -4.45, 1.7, 4.5, .6, 'cq_chale'); b('body', -3.9, 2.1, -4.7, 2.6, 1.7, .7, a2, bord=n); b('body', -4.1, 7.5, -3.6, 8.2, 1.7, 1.8, a2, bord=n); lr('body', -5, 1.3, -2.8, 1, 7.9, 5.6, u2)
    b('body', -4.9, .7, 2.2, 9.8, 8, 2, a2, bord=n); lr('body', -4.3, -.4, 3.6, 3.6, 8.4, 3, a, bord=a2); lr('body', -4.5, 2, 3.5, 4, .9, 3.3, z); lr('body', -4.5, 5.6, 3.5, 4, .9, 3.3, z); b('body', -.7, 1.4, 3.8, 1.4, 5.6, 1.6, n)
    # belt, heavy skirts of a blue coat
    b('body', -5.2, 9, -4, 10.4, 1.8, 8, 'cq_brun2'); b('body', -2, 8.8, -4.8, 4, 2.4, 1.3, z, bord='cq_bronze2'); b('body', 2.5, 9.4, -5, 2.4, 2.8, 1.5, 'cq_brun', bord='cq_brun2')
    lr('body', -5.2, 10.6, -3.9, 3.3, 7.8, 1, u, anim='pan', force=.35, piv=(-3.6, 10.6, -3.4), bord=a2); lr('body', -6.2, 10.5, -3.4, 1.3, 7, 6.8, u, (0, 0, 8), (-5.2, 10.5, 0), bord=a2); b('body', -5, 10.6, 2.8, 10, 7.8, 1, u, anim='pan', force=.35, piv=(0, 10.6, 3.2), bord=a2)
    # shoulders: blue steel domes, riveted, a hide roll beneath
    lr('right_arm', -7, -4.9, -4.1, 8.2, 3, 8.2, u, (0, 0, -6), bord=a2); lr('right_arm', -5.3, -5.9, -3, 5.4, 1.2, 6, u, (0, 0, -6), bord=u2); lr('right_arm', -7.1, -2, -3.8, 5.6, 2.4, 7.6, a, (0, 0, -10), bord=a2); lr('right_arm', -6.4, .2, -3.4, 4.6, 1.6, 6.8, 'cq_poil', (0, 0, -12)); lr('right_arm', -7.5, -3.9, -1.2, .9, 1.1, 2.4, z, (0, 0, -6))
    lr('right_arm', -3.6, 1.6, -2.65, 5, 3, 5.3, u2); lr('right_arm', -4.3, 4.5, -3.2, 5.9, 4.2, 6.4, a, bord=a2); lr('right_arm', -4.9, 5.4, -1.8, 1.1, 2.4, 3.6, u, bord=u2); lr('right_arm', -3.7, 8.7, -2.8, 5.1, 1.7, 5.6, n)
    lr('right_leg', -2.7, .7, -2.9, 5, 3.5, 5.7, u2); lr('right_leg', -2.4, 4.1, -4, 4.6, 2.5, 2.1, a, bord=a2); lr('right_leg', -3, 6.6, -3.3, 5.5, 3.6, 6.4, a2, bord=n); lr('right_leg', -3.15, 7.3, -3.6, 5.8, .8, 6.9, 'cq_brun'); lr('right_leg', -3.15, 8.9, -3.6, 5.8, .8, 6.9, 'cq_brun'); lr('right_leg', -3, 10.2, -4.4, 5.6, 1.75, 7.5, n)


def ct_champion(r):
    """captain of a smuggler crew: old bronze mask, hide mantle, collar behind the head, crossed cartridge belts, long ragged cape"""
    c, c2, n, z, z2, q, q2, p = 'cq_brun', 'cq_brun2', 'cq_noir', 'cq_bronze', 'cq_bronze2', 'cq_chale', 'cq_chale2', 'cq_poil'; b, lr = r.b, r.lr
    # leather skullcap with straps, bronze face: brow, two slits, beak with a grille, hose on one side only
    b('head', -4.8, -9.2, -4.6, 9.6, 9.4, 9.5, c2, bord=n); b('head', -3.9, -10, -3.7, 7.8, 1, 7.8, c2); b('head', -1, -10.5, -4.9, 2, 1.6, 10.2, c); b('head', -5.05, -6.9, -3.6, 10.1, 1.1, 8.9, c)
    b('head', -4.5, -9, -5.6, 9, 2.7, 1.8, z, bord=z2); b('head', -4.3, -6.5, -4.9, 8.6, 1.9, .9, n); lr('head', -3.5, -5.9, -5.2, 2.3, .6, .5, 'lueur_o'); lr('head', -4.5, -4.8, -5.5, 3.6, 2.4, 1.6, z, (0, 0, 8), bord=z2); b('head', -1.1, -7.2, -6.5, 2.2, 4.6, 2.3, z, bord=z2); b('head', -3.3, -2.8, -5.9, 6.6, 3, 1.9, z, bord=z2)
    for x in (-2.2, -.9, .4, 1.7): b('head', x, -2.3, -6.15, .6, 2, .5, n)
    b('head', 2.9, -2.4, -6.6, 2.3, 2.2, 2.3, 'cq_acier2', bord=n); b('head', 4.6, -2, -5.2, 1.3, 1.3, 6.6, n); b('head', -6, -6.2, -1.3, 1.2, 4.4, 3, 'cq_acier2', bord=n)
    # collar and hide mantle
    b('body', -6.2, -4.3, 3.6, 12.4, 5.6, 1, c, (-12, 0, 0), (0, 1, 4), bord=z); b('body', -5.3, -3.6, 3.1, 10.6, 4.6, .7, q2, (-12, 0, 0), (0, 1, 4)); lr('body', -6.4, -3, -2.2, 1, 4.4, 6, c, (0, 0, -12), bord=z)
    b('body', -5.8, -1, -4.7, 11.6, 2.6, 9, p, (0, 0, 3)); b('body', -4.9, 1.2, -4.7, 4.4, 1.7, 1.6, p, (0, 0, 9)); b('body', .8, 1, -4.7, 4.2, 1.5, 1.6, p, (0, 0, -8))
    # long waistcoat, bronze breast piece, two belts of cartridges
    lr('body', -4.9, .9, -3.7, 4.2, 8.4, 7.4, c, bord=c2); b('body', -.8, 1.4, -3.5, 1.6, 7.8, .8, q)
    for s in (1, -1):
        b('body', -.9, .4, -4.5-.15*(s > 0), 1.8, 10.2, .9, c2, (0, 0, 38*s), (0, 5.3, -4))
        for y in (1.2, 2.9, 6.6, 8.3): b('body', -.6, y, -5-.15*(s > 0), 1.2, 1.1, .7, z, (0, 0, 38*s), (0, 5.3, -4))
    b('body', -1.5, 4, -5.3, 3, 2.7, 1.1, z, bord=z2)
    b('body', -5.1, 9, -4.2, 10.2, 1.9, 8.4, q, bord=q2); b('body', -3.7, 9.2, -4.9, 2, 5.6, .9, q, (0, 0, 5), (-2.7, 9.2, -4.4), bord=q2); b('body', -.2, 8.95, -4.9, 2.8, 2.2, 1.1, z, bord=z2); b('body', 4.5, 9.6, -3.2, 1.8, 5.2, 3, c, (0, 0, -6), (5, 9.6, 0), bord=c2); b('body', 4.8, 8.95, -2.3, 1.3, 2, 1.5, z2)
    lr('body', -5.1, 10.7, -4, 2.9, 8.2, .9, c, anim='pan', force=.45, piv=(-3.6, 10.7, -3.6), bord=z2); lr('body', -5.9, 10.6, -3.1, 1.1, 7.4, 6.2, c, (0, 0, 6), (-5.2, 10.6, 0), bord=c2)
    # cape: four strips of unequal length, patched
    k = dict(anim='cape', force=.8, piv=(0, -.2, 4.6)); g = (4, 0, 0)
    for j, (x, w, h) in enumerate(((-7.1, 3.8, 18.6), (-3.4, 3.5, 21.6), (0, 3.6, 19.8), (3.5, 3.6, 21))): b('body', x, -.2, 4.3+.12*(j % 2), w, h, .9, q, g, bord=q2, **k)
    b('body', -6.7, 0, 3.7, 13.4, 17.6, .8, q2, g, **k); b('body', -5.9, 8.2, 5.2, 3, 3.4, .5, 'cq_toile2', g, bord=c2, **k); b('body', 1, 12.4, 5.3, 3.2, 2.8, .5, c, g, bord=c2, **k); b('body', -7.2, -.9, 3.2, 14.4, 2.2, 2.6, p)
    # shoulders: hide over bronze; the right one is a single big plate
    lr('right_arm', -5.7, -4, -3.7, 6.8, 2.5, 7.4, p, (0, 0, -7)); b('right_arm', -6.3, -1.9, -3.6, 5, 4.2, 7.2, z, (0, 0, -10), bord=z2); b('right_arm', -6.6, -1, -1.3, .8, 2.2, 2.6, z2, (0, 0, -10)); b('left_arm', 1.4, -1.7, -3.3, 4.2, 2, 6.6, c, (0, 0, 10), bord=c2); b('left_arm', 1.3, .2, -3.1, 3.6, 2, 6.2, c, (0, 0, 12), bord=c2)
    lr('right_arm', -3.6, 1.8, -2.65, 5, 3, 5.3, n); lr('right_arm', -4.2, 4.6, -3.1, 5.7, 4, 6.2, c, bord=z2); lr('right_arm', -4.7, 5.5, -1.6, 1, 2.2, 3.2, z, bord=z2); lr('right_arm', -3.6, 8.6, -2.7, 5, 1.8, 5.4, n)
    lr('right_leg', -2.6, .7, -2.7, 4.9, 3.6, 5.4, n); lr('right_leg', -2.3, 4.1, -3.8, 4.4, 2.4, 1.7, z, bord=z2); _lacets(r, c, n, 6.5); lr('right_leg', -2.95, 6.1, -3.05, 5.35, 1.1, 6, p)


# ------------------------------------------------------------------ Bene Gesserit: long robes, the headdress tells the rank
MAT.update(bq_bleu='75808f', bq_bleu2='4f5866', bq_creme='cdc4ae', bq_creme2='9c937d', bq_noir='211d27', bq_noir2='15121a', bq_gris='3a3642', bq_ocre='9a6a30', bq_ocre2='6b481f', bq_or='a98b4a', bq_or2='6f5a2e',
           bq_violet='4d3566', bq_violet2='33234a', bq_argent='a3a3ae', bq_argent2='6b6b77', bq_voile='5a5563')
H.P['bgr'] = dict(H.P['bg'], a='bq_bleu', b='bq_bleu2', c='bq_creme2', s='bq_bleu2')
H.P['bgt'] = dict(H.P['bg'], a='bq_ocre', b='bq_noir', c='bq_or2', s='bq_noir2')
H.P['bge'] = H.P['bgc'] = dict(H.P['bg'], a='bq_noir', b='bq_noir', c='bq_gris', s='bq_noir2')
TETES.update(bg_recruit='bg_r0a', bg_trooper='bg_r0a', bg_champion='bg_r1a')
FERMES += ['bene_gesserit_elite']; T_.BANDES['bg'] = ('bq_violet', 'bq_or')
T.CASQUES['bg_elite'] = dict(haut=(-3.9, 3.9, -8.9, -7.4, -6.3), bas=(-3.3, 3.3, -3.6, -.5, -6), cote=(5.6, -5, -.8, -2.4, 2.4), dessus=None, cape=(-10.2, 4.4), lampes=(), griffe='bq_argent2', plaque=('bq_or2', 'bq_gris', 'bq_violet'), poudre='8f7f66')


def _jupe(r, c, c2, w=0, bas=10.6):
    """long skirt in two halves that follow the legs, a panel in front and behind closes the slit"""
    r.lr('right_leg', -2.85-w, -.2, -3-w, 4.8+w, bas, 6+2*w, c, bord=c2)
    r.b('body', -2.6, 10.6, -3.65-w, 5.2, bas+.6, .9, c, anim='pan', force=.5, piv=(0, 10.6, -3.2-w), bord=c2); r.b('body', -3.4, 10.6, 2.75+w, 6.8, bas+.6, .9, c, anim='pan', force=.5, piv=(0, 10.6, 3.2+w), bord=c2)


def bg_recruit(r):
    """acolyte of Wallach IX: cream quilted wrap jacket over a long blue grey dress, cap sleeves, plain band and short veil"""
    u, u2, k, k2 = 'bq_bleu', 'bq_bleu2', 'bq_creme', 'bq_creme2'; b, lr = r.b, r.lr
    b('head', -4.4, -7.9, -4.45, 8.8, 1.1, 8.9, u2); b('head', -4.35, -8.5, -4.3, 8.7, .9, 5.2, u); b('head', -.8, -8.1, -4.8, 1.6, 1.5, .6, 'bq_argent'); b('head', -4.7, -8.7, .2, 9.4, 2.4, 4.7, u, bord=u2); b('head', -4.7, -6.5, 3.6, 9.4, 7.6, 1.4, u, bord=u2); lr('head', -4.9, -6.8, .9, .9, 6.9, 3.4, u, bord=u2)
    # jacket: crossed front, padded in three rows, high soft collar
    b('body', -4.5, .2, -2.7, 9, 9, 5.4, k); lr('body', -4.7, .8, -3.4, 4.6, 2, 1.2, k, (0, 0, 14), bord=k2)
    for y in (3.3, 5.2, 7.1): b('body', -4.65, y, -3.2, 9.3, 1.8, 6.3, k, bord=k2)
    b('body', -.2, .6, -3.95, 1.3, 9, .7, k2, (0, 0, 14), (.4, 5, -3.6)); b('body', -4.4, -1.6, -3.2, 8.8, 2.3, 6.6, u, bord=u2); b('body', -1.1, -.3, -3.7, 2.2, 1.5, .8, 'bq_argent')
    b('body', -4.9, 8.9, -3.5, 9.8, 2, 7, u2); b('body', .9, 9.1, -4.1, 1.6, 5.4, .8, u2, (0, 0, -6), (1.7, 9.1, -3.7)); b('body', .6, 8.95, -4.3, 2.2, 1.8, 1, u2, bord=u)
    _jupe(r, u, u2)
    # cap sleeve, tight grey sleeve, cream cuff
    lr('right_arm', -3.9, -2.9, -2.9, 5.2, 3, 5.8, k, (0, 0, -6), bord=k2); lr('right_arm', -3.45, 0, -2.5, 4.8, 6.8, 5, u); lr('right_arm', -3.65, 6.6, -2.7, 5.1, 1.8, 5.4, k, bord=k2)
    lr('right_leg', -2.5, 9.3, -3.3, 4.35, 2.65, 5.8, u2)


def bg_trooper(r):
    """sworn sister: hard edged black hood lined with gold, short cape on the shoulders, wide belt striped with gold, ochre sleeves"""
    n, n2, g, o, o2, e, e2 = 'bq_noir', 'bq_noir2', 'bq_gris', 'bq_or', 'bq_or2', 'bq_ocre', 'bq_ocre2'; b, lr = r.b, r.lr
    b('head', -5.3, -9.8, -5.9, 10.6, 2.4, 10.9, n, bord=n2); b('head', -4.3, -10.7, -4.2, 8.6, 1.1, 9, n); lr('head', -5.6, -7.8, -5.7, 1.3, 9.2, 10.4, n, bord=n2); b('head', -4.9, -7.6, 4, 9.8, 9, 1.3, n); b('head', -4.3, -7.5, -5, 8.6, .9, 1.2, n2)
    b('head', -5.45, -9.1, -6.15, 10.9, .7, .6, o); lr('head', -5.45, -8.4, -6, .7, 9.4, .6, o); b('head', -.35, -10.95, -5.9, .7, .9, 10.6, o); lr('head', -5.85, -5.4, -4.6, .7, .7, 9, o2)
    b('body', -4.6, -1.8, -3.5, 9.2, 2.7, 7, g, bord=n2); b('body', -.6, -1.5, -3.9, 1.2, 2.2, .8, o)
    # bodice, capelet cut straight at the elbow line
    b('body', -4.6, .8, -3.2, 9.2, 5.6, 6.2, n); b('body', -.35, .9, -3.6, .7, 5.3, .8, o); lr('body', -3.7, 1.9, -3.5, 2.2, .5, .6, o2, (0, 0, 20)); lr('body', -3.7, 3.4, -3.5, 2.2, .5, .6, o2, (0, 0, 20))
    b('body', -5.6, -.3, 2.7, 11.2, 7.2, 1, n, (5, 0, 0), (0, -.3, 3), bord=o2); lr('body', -5.4, .1, -4.1, 2.9, 3.6, 1.3, n, (0, 0, 5), bord=o2)
    lr('right_arm', -4.4, -3.1, -3.3, 5.6, 4.6, 6.6, n, (0, 0, -6), bord=o2)
    # obi: five rows of black and gold, knot on the back
    for j, y in enumerate((6.2, 7.2, 8.2, 9.2, 10.2)): b('body', -4.95, y, -3.9+.1*(j % 2), 9.9, 1, 7.6-.2*(j % 2), (n2, o)[j % 2])
    b('body', -1.9, 6.6, -4.4, 3.8, 3.9, 1, n, bord=o); b('body', -2.6, 6.4, 3.3, 5.2, 4.2, 1.7, n, bord=o2)
    _jupe(r, n, n2); lr('body', -3.4, 11, -4, 1.1, 8.6, .7, o2, anim='pan', force=.5, piv=(-2.8, 11, -3.5))
    lr('right_arm', -3.6, 1.2, -2.7, 5, 5.6, 5.4, e, bord=e2); lr('right_arm', -3.9, 6.2, -3.1, 5.4, 2.6, 6.2, e, bord=e2); lr('right_arm', -3.4, 8.7, -2.5, 4.8, 1.5, 5, n2)
    lr('right_leg', -2.5, 9.3, -3.4, 4.35, 2.65, 6, n2)


def bg_elite(r):
    """guardian of the Mother House: faceless visor under a hood of plates, fan behind the head, lacquered armour with gold lines, violet gloves"""
    n, n2, g, o, o2, v, v2 = 'bq_noir', 'bq_noir2', 'bq_gris', 'bq_or', 'bq_or2', 'bq_violet', 'bq_violet2'; b, lr = r.b, r.lr
    b('head', -5, -9.9, -5.1, 10, 3.4, 10.2, g, bord=n2); b('head', -4, -10.9, -3.9, 8, 1.2, 8.2, g); b('head', -2.6, -11.8, -2.7, 5.2, 1.1, 6, n); lr('head', -5.5, -7.4, -4.9, 1.3, 7.6, 9.6, g, bord=n2); b('head', -4.9, -7, 3.9, 9.8, 7.3, 1.5, g, bord=n2)
    b('head', -4.5, -9.3, -6, 9, 2.1, 1.6, g, bord=o); b('head', -4.3, -7.3, -5.3, 8.6, 7.6, 1.3, n2); b('head', -3.7, -6.8, -5.75, 7.4, 2.5, .8, 'verre'); lr('head', -3.9, -4.2, -5.8, 3.5, 4.4, 1.1, n, (0, 0, 5), bord=g)
    b('head', -.5, -9.9, -6.5, 1, 10, 1.1, o); lr('head', -3.1, -7.1, -6, .55, 6.9, .6, o2)
    # fan: five blades that stand behind the head
    for x, h, q in ((-6.9, 6.2, -26), (-4.5, 7.6, -13), (-1.5, 8.2, 0), (1.5, 7.6, 13), (3.9, 6.2, 26)): b('body', x, -h+1.2, 3.9+.1*(abs(q) == 13), 3, h, .9, n, (-9, 0, q), (x+1.5, 1.2, 4.3), bord=o)
    b('body', -5.5, -1.7, -4, 11, 3, 8.6, g, bord=o2)
    # cuirass of overlapping lacquer plates with the sign of the order
    lr('body', -5, .9, -4.2, 4.8, 3.7, 2.4, g, (0, 5, 0), bord=n2); b('body', -1.5, 1.3, -4.9, 3, 3.1, 1.2, n2, bord=o); b('body', -.5, 1.9, -5.15, 1, 1.9, .6, o)
    for j, y in enumerate((4.5, 5.9, 7.3)): b('body', -4.6+.25*j, y, -4+.1*j, 9.2-.5*j, 1.5, 7.9-.2*j, g, bord=o2 if j == 1 else n2)
    b('body', -4.7, .8, 2.3, 9.4, 4, 1.8, g, bord=n2); b('body', -.6, 1, 3.7, 1.2, 7.4, .9, o2)
    b('body', -5.1, 8.9, -4.1, 10.2, 2, 8.2, v, bord=o2); b('body', -1.6, 8.9, -4.8, 3.2, 2.2, 1.2, o, bord=o2)
    # skirt of violet cloth under long tassets
    _jupe(r, v2, n2, 0, 8.6)
    for x, h in ((-5, 6.4), (-2.9, 7.6)): lr('body', x, 10.7, -4.4, 2, h, .9, g, anim='pan', force=.35, piv=(x+1, 10.7, -4), bord=o2)
    lr('body', -6, 10.5, -3.4, 1.3, 6.4, 6.8, g, (0, 0, 9), (-5.2, 10.5, 0), bord=o2); b('body', -4.6, 10.7, 3.7, 9.2, 6.6, .9, g, anim='pan', force=.35, piv=(0, 10.7, 4), bord=o2)
    # shoulders: flat winged plates, turned up at the end
    lr('right_arm', -7.2, -4.3, -4, 8.4, 2.2, 8, g, (0, 0, -3), bord=o); lr('right_arm', -7.9, -6.2, -3.4, 1.3, 4.2, 6.8, g, (0, 0, -12), bord=o); lr('right_arm', -5.7, -5.2, -2.9, 5.4, 1.1, 5.8, n, (0, 0, -3)); lr('right_arm', -6.3, -2.2, -3.6, 5, 2.3, 7.2, g, (0, 0, -8), bord=n2); lr('right_arm', -5.7, 0, -3.3, 4, 2.2, 6.6, g, (0, 0, -10), bord=n2)
    lr('right_arm', -3.6, 1.8, -2.65, 5, 2.6, 5.3, v2); lr('right_arm', -4.2, 4.2, -3.1, 5.7, 3.9, 6.2, g, bord=o2); lr('right_arm', -4.8, 4.8, -1.5, 1, 2.8, 3, o2); lr('right_arm', -3.7, 8, -2.8, 5.1, 2.3, 5.6, v, bord=v2)
    lr('right_leg', -2.4, 7.2, -4, 4.25, 3, 1.5, g, bord=o2); lr('right_leg', -2.8, 8, -3.3, 4.65, 2.4, 6.4, n); lr('right_leg', -2.9, 10.1, -4.3, 4.78, 1.85, 7.3, n2)


def bg_champion(r):
    """Reverend Mother of the Emperor's court: tall headdress that flares at the top, net veil to the breast, fan collar, figured robe with a train, silver cuffs"""
    n, n2, g, a, a2, k = 'bq_noir', 'bq_noir2', 'bq_gris', 'bq_argent', 'bq_argent2', 'bq_voile'; b, lr = r.b, r.lr
    # headdress: five storeys, each wider and further back
    b('head', -4.8, -8.9, -4.9, 9.6, 2, 9.9, n, bord=a2)
    for j, (w, y, z) in enumerate(((4.5, -10.1, -3.9), (4.8, -11.3, -3.4), (5.3, -12.5, -2.9), (5.9, -13.6, -2.5))): b('head', -w, y, z, 2*w, 1.3, 8.3+.3*j, n if j % 2 else g, bord=n2)
    b('head', -6.2, -14.2, -2.8, 12.4, .8, 9.9, a2); b('head', -5.3, -14.4, -1.9, 10.6, .7, 8.1, n2); b('head', -.45, -13.6, -4.6, .9, 5, 1.6, a, (-9, 0, 0), (0, -8.8, -4.4)); b('head', -1.1, -8.7, -5.4, 2.2, 1.7, .8, a, bord=a2)
    b('head', -4.9, -7, 3.5, 9.8, 8, 1.6, n, bord=n2); lr('head', -5.2, -7.1, -1.6, 1, 8.2, 6.4, n, bord=n2)
    # net: thin cords with gaps in front of the face, weights of silver at the hem
    for x, y in ((-4.5, -7.1), (-2.4, -2.9), (-.2, -2.9), (2, -2.9), (4.1, -7.1)): b('head', x, y, -5.4, .4, .3-y, .4, k)
    for y in (-2.9, -1.2): b('head', -4.5, y, -5.35, 9, .4, .4, k)
    for x in (-4.6, -2.7, -.5, 2, 3.9): b('head', x, .1, -5.55, .8, .9, .8, a)
    # fan collar edged with silver, necklace in four rows
    b('body', -6.6, -5.2, 3.9, 13.2, 6.6, .9, n, (-16, 0, 0), (0, 1.2, 4.3), bord=a); lr('body', -6.5, -3.6, -1.8, .9, 5, 6, n, (0, 0, -20), (-5.6, 1, 0), bord=a); b('body', -5, -1, -3.9, 10, 2.1, 7.8, g, bord=a2)
    for j, w in enumerate((4, 3.3, 2.5, 1.6)): b('body', -w, 1.1+1.2*j, -3.9, 2*w, .7, .9, a if j % 2 == 0 else a2)
    b('body', -.9, 5.6, -4.1, 1.8, 2, 1, a, bord=a2)
    # robe: figured cloth, raised lozenges
    b('body', -4.6, .7, -3.3, 9.2, 8.5, 6.5, n); lr('body', -4.8, 1.2, -3, .8, 7.8, 6, g)
    for y in (2.2, 4.4, 6.6): lr('body', -4, y, -3.6, 1.2, 1.2, .7, g, (0, 0, 45))
    b('body', -4.9, 8.9, -3.8, 9.8, 1.7, 7.6, g, bord=a2); b('body', -1.4, 8.95, -4.4, 2.8, 1.7, 1, a, bord=a2)
    _jupe(r, n, a2, .25)
    for x, h in ((-4.9, 9.2), ): lr('body', x, 10.6, -4, 2.3, h, .9, g, anim='pan', force=.45, piv=(x+1.1, 10.6, -3.6), bord=a2)
    for y in (12.6, 15.2, 17.8): b('body', -.7, y, -4.3, 1.4, 1.4, .7, a2, anim='pan', force=.5, piv=(0, 10.6, -3.4))
    lr('body', -5.9, 10.4, -3.2, 1.1, 8.6, 6.4, n, (0, 0, 5), (-5.3, 10.4, 0), bord=a2)
    # train: black, violet inside
    q = dict(anim='cape', force=.8, piv=(0, -.2, 4.5)); t = (5, 0, 0)
    b('body', -6.8, -.2, 4.2, 13.6, 22.2, .9, n, t, bord=a2, **q); b('body', -6.3, 0, 3.6, 12.6, 21.6, .7, 'bq_violet', t, **q)
    for x in (-4.3, -.6, 3.1): b('body', x, 1, 4.85, 1.2, 20.4, .6, g, t, **q)
    for y in (6, 11, 16): lr('body', -2.9, y, 4.9, 1.4, 1.4, .55, a2, t, **q)
    # sleeves: narrow shoulder, bell below the elbow, silver cuff and claws
    lr('right_arm', -4.3, -3.3, -3.1, 5.5, 2.5, 6.2, n, (0, 0, -8), bord=a2); lr('right_arm', -3.7, -1.1, -2.75, 5.1, 4.6, 5.5, n); lr('right_arm', -4.3, 3.3, -3.3, 5.7, 3.3, 6.6, g, bord=n2); lr('right_arm', -4.8, 6, -3.8, 6.1, 1.6, 7.6, g, bord=a2); lr('right_arm', -3.75, 7.2, -2.8, 5.2, 2, 5.6, a, bord=a2); lr('right_arm', -3.4, 9.2, -2.5, 4.8, 1.1, 5, n2)
    lr('right_leg', -2.5, 9.3, -3.4, 4.35, 2.65, 6, n2)
