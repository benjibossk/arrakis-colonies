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
