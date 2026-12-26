"""Four people of our own who speak in four missions of the late eras (dune_late_faces.js): original names, shapes and colours.
None of them stands for a person of the books. Built by errants_dune.py with its tools; each has one face, always the same.
Marker: "dune:errants/<job>"; names: dune.errant.<job>, lines: dune.lfc.<job>.<n>, in every language."""
import habitants_dune as H
from relief_pillards import MAT

MAT.update(lf_sauge='7f9a86', lf_sauge2='4c6656', lf_argile='c98f77', lf_terre='5a3d30', lf_feuille='5f8f3f', lf_feuille2='86b052', lf_verre='b9d6d2',
  lf_ivoire='dcd3bd', lf_ivoire2='a99f88', lf_vermillon='c4432b', lf_noir='26241f',
  lf_ardoise='4a4d55', lf_ardoise2='303239', lf_lilas='b7a5c9', lf_cuivre='b8713f', lf_cuivre2='7d4a28',
  lf_lie='6d2a38', lf_lie2='451a25', lf_creme='e0d3b2', lf_etain='a7a9a4', lf_bois='7a5636')
def pal(a, b, c, m, s, l='lueur_o'): return dict(a=a, b=b, c=c, m=m, s=s, l=l, t=c, p='peau_c', n=m)
H.P.update(la=pal('lf_sauge', 'lf_sauge2', 'lf_argile', 'lf_verre', 'lf_terre'), lb=pal('lf_ivoire', 'lf_ivoire2', 'lf_vermillon', 'lf_noir', 'lf_noir'),
  lc=pal('lf_ardoise', 'lf_ardoise2', 'lf_lilas', 'lf_cuivre', 'lf_ardoise2'), ld=pal('lf_lie', 'lf_lie2', 'lf_creme', 'lf_etain', 'lf_lie2'))

def metiers(E):
    """the entries of errants_dune.METIERS; E: the names of that module"""
    jambes, bras, buste, col, robe, epaules = (E[k] for k in ('jambes', 'bras', 'buste', 'col', 'robe', 'epaules'))
    def nursery(r):
        """a gardener: a small glass house with its seedlings on the back, a clay apron, a round brimmed cap"""
        p = H.P['la']; jambes(r, p['b'], p['s'], p['c'], 5); bras(r, p['a'], p['c'], 'cuir'); buste(r, p['a']); robe(r, p['a'], 9, bord=p['b'], cote=p['b'])
        H.ceinture(r, p, sacs=False, boucle=p['c']); col(r, p['b'], 2)
        # apron with two pockets, a trowel in one of them
        r.b('body', -3.2, 1.4, -3.5, 6.4, 8.4, .9, p['c'], bord=p['s']); r.b('body', -3.6, 11.2, -4.1, 7.2, 6, .9, p['c'], anim='pan', force=.6, piv=(0, 11, -3.4), bord=p['s'])
        r.lr('body', -3.4, -.4, -3.3, 1.1, 2.4, .8, p['c']); r.lr('body', -2.9, 5.2, -4.1, 2.5, 2.9, .9, p['s']); r.b('body', 1.2, 3.2, -4.2, .8, 2.4, .7, p['m'])
        # the case: tray of earth, four posts, roof, panes set back, plants inside
        r.b('body', -5, 7.2, 2.8, 10, 2.6, 5.8, p['s']); r.b('body', -5.4, -4, 2.5, 10.8, 1.2, 6.4, p['s']); r.b('body', -3.8, -5.1, 3.9, 7.6, 1.2, 3.8, p['b'])
        for z in (2.8, 7.6): r.lr('body', -5, -3, z, 1, 10.4, 1, p['s'])
        r.b('body', -4, -.2, 3, 8, 7.6, .7, p['m'])
        for x, h, m in ((-3.5, 4.4, 'lf_feuille'), (-.9, 7.4, 'lf_feuille2'), (1.6, 5.6, 'lf_feuille')):
            r.b('body', x+.5, 7.2-h, 5.3, .8, h, .8, 'lf_feuille'); r.b('body', x-.4, 7.2-h-1.2, 4.4, 2.6, 2, 2.6, m); r.b('body', x-.1, 7.2-h*.5, 4.6, 2, 1.1, 2.2, m)
        r.b('head', -5.6, -7.4, -5.6, 11.2, .9, 11.2, p['c'], bord=p['s']); r.b('head', -4.5, -9.6, -4.5, 9, 2.4, 9, p['c'])
    def signaller(r):
        """a runner of signals: two rolled flags crossed on the back, a chequered band across an ivory coat"""
        p = H.P['lb']; jambes(r, p['b'], p['s'], p['c'], 7); bras(r, p['a'], p['c'], p['s']); buste(r, p['a'])
        H.pans(r, p['a'], p['a'], long=5, larg=8.2, bord=p['c']); H.cotes(r, p['b'], 4.4); H.ceinture(r, p, boucle=p['c'])
        col(r, p['c'], 2.4); epaules(r, p['b'], bord=p['c'])
        for i in range(5): r.b('body', -4.2+i*1.7, 1+i*1.5, -3.5, 1.8, 1.8, .9, p['c'] if i % 2 else p['s'])
        for sx, m in ((-1, p['c']), (1, p['s'])):
            a = (0, 0, sx*30); piv = (0, 4, 5.4)
            r.b('body', -.6, -17, 5.2+(sx+1)*.7, 1.2, 28, 1.1, 'lf_bois', a, piv); r.b('body', -1.5, -16, 4.8+(sx+1)*.7, 3, 11, 1.9, m, a, piv)
            r.b('body', -1.7, -12.4, 4.6+(sx+1)*.7, 3.4, 1.1, 2.3, p['a'], a, piv)
        r.b('body', -3, 2.4, 1.8, 6, 4, 3.8, 'cuir'); r.b('body', -.8, 3.2, 5, 1.6, 1.6, 2, 'cuir')
        # flat round cap with a short visor
        r.b('head', -4.6, -8.8, -4.6, 9.2, 2, 9.2, p['c']); r.b('head', -5, -10, -5, 10, 1.4, 10, p['a'], bord=p['b']); r.b('head', -3.8, -7.2, -6.4, 7.6, .8, 2.2, p['s'])
    def skywatcher(r):
        """an observer of the sky: a copper ring with its needle stands behind the shoulders, a mantle to the knees"""
        p = H.P['lc']; jambes(r, p['b'], p['s'], p['m'], 5); bras(r, p['a'], p['m'], p['s'], 5.4); buste(r, p['b']); robe(r, p['a'], 10.6, bord=p['m'], cote=p['b'])
        H.ceinture(r, p, sacs=False, boucle=p['m']); col(r, p['c'], 2.6)
        r.b('body', -5.2, -.9, -3.5, 10.4, 4, 7, p['a'], bord=p['m']); r.b('body', -1.5, 3, -3.6, 3, 7.4, .9, p['c'])
        r.b('body', -4.9, 2.6, 2.6, 9.8, 15.4, 1, p['b'], anim='cape', force=.6, piv=(0, 2.6, 2.8), bord=p['m'])
        # ring of twelve pieces around (0, -6), its post and its needle
        r.b('body', -.8, 1, 5.8, 1.6, 7, 1.4, 'lf_cuivre2'); r.b('body', -2.4, 2.6, 3.2, 4.8, 3, 3, 'cuir')
        for i in range(12): r.b('body', -2.35, -15.6, 5.9, 4.7, 1.3, 1.2, p['m'] if i % 3 else 'lf_cuivre2', (0, 0, i*30), (0, -7, 6.5))
        r.b('body', -.45, -15, 6.2, .9, 16, .7, p['c'], (0, 0, 38), (0, -7, 6.5))
        # close hood pushed back from the brow, one round lens above the eye
        r.b('head', -4.6, -8.8, -4.3, 9.2, 2, 8.9, p['a']); r.b('head', -4.6, -7, 1.6, 9.2, 7, 3, p['a']); r.lr('head', -4.8, -7, -1.8, 1, 6.6, 4, p['a'])
        r.b('head', -4.8, -7.4, -4.9, 9.6, 1, 1.2, p['m']); r.b('head', 1, -8.8, -5.6, 2.6, 2.6, 1.2, p['m']); r.b('head', 1.6, -8.2, -5.9, 1.4, 1.4, .6, p['l'])
    def weigher(r):
        """a weigher of goods: a balance beam across the shoulders with its two pans, a counting frame on the chest"""
        p = H.P['ld']; jambes(r, p['b'], p['s'], p['c'], 4); bras(r, p['a'], p['c'], p['s'], 5.4); buste(r, p['a']); robe(r, p['a'], 11, bord=p['c'], cote=p['b'])
        H.ceinture(r, p, boucle=p['m']); col(r, p['c'], 2)
        r.b('body', -5.2, -.9, -3.3, 10.4, 2.4, 6.7, p['b'], bord=p['c'])
        r.b('body', -3.8, 2.4, -4.2, 7.6, 6.4, 1, 'lf_bois')
        r.b('body', -2.4, 3.2, -3.6, 4.8, 4.6, 1.8, 'cuir')   # holds the frame when the coat is worn alone
        for y in (3.2, 5, 6.8):
            r.b('body', -3.2, y+.3, -4.5, 6.4, .5, .5, p['m'])
            for x, m in ((-2.8, p['c']), (-1.5, p['c']), (1.4 if y == 5 else .2, p['a']), (2, p['a'])): r.b('body', x, y, -4.8, 1, 1.1, .8, m)
        r.b('body', -10.5, -2.6, 4.9, 21, 1.2, 1.2, p['m']); r.b('body', -.8, -3.8, 4.7, 1.6, 9, 1.6, 'lf_bois'); r.b('body', -3, 3.4, 2.6, 6, 4.6, 2.4, 'cuir')
        r.lr('body', -10.2, -1.6, 5.2, .5, 7, .5, 'cuir'); r.lr('body', -11.9, 5.4, 3.5, 4, .9, 4, p['m'], bord=p['b']); r.b('body', -10.9, 3.4, 4.4, 2, 2, 2, p['c']); r.b('body', 8.9, 4, 4.4, 2, 1.4, 2, p['a'])
        # square cap with a flat board
        r.b('head', -4.5, -9, -4.5, 9, 2.6, 9, p['b'], bord=p['c']); r.b('head', -5.6, -10, -5.6, 11.2, 1.1, 11.2, p['a'], bord=p['c'])
    # job: (drawing, palette, woman, heads, painter, the one face)
    return dict(nursery=(nursery, 'la', 1, ('at', 'f', 'nue'), None, 5), signaller=(signaller, 'lb', 0, ('at', 'm', 'chapeau'), None, 8),
      skywatcher=(skywatcher, 'lc', 1, ('at', 'f', 'voile'), None, 11), weigher=(weigher, 'ld', 0, ('at', 'm', 'gris'), None, 14))
