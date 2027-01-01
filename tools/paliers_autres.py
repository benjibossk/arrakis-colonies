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
