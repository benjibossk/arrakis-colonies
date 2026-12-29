"""Five more people of our own, on the calm steps of era 3 missions (dune_zz_envoys.js): original names, shapes and colours.
None of them stands for a person of the books. Built by errants_dune.py with its tools, like late_faces_dune.py.
Marker: "dune:errants/<job>"; names: dune.errant.<job>, lines: dune.lfc.<job>.<n>, in every language."""
import habitants_dune as H
from relief_pillards import MAT

MAT.update(ev_bois='7a5636', ev_bois2='4f3723', ev_cloche='c8893f', ev_cloche2='8a5a2a', ev_chiffon='a8452f', ev_papier='e6dcc0', ev_papier2='c9bc98',
  ev_peau='d8c9a4', ev_eau='5d8a94', ev_eau2='3c5f69', ev_cire='9b3328')

def metiers(E):
    """the entries of errants_dune.METIERS; E: the names of that module"""
    jambes, bras, buste, col, robe, epaules = (E[k] for k in ('jambes', 'bras', 'buste', 'col', 'robe', 'epaules'))
    def ringer(r):
        """calls people with three bells that hang from an arch over the head"""
        p = H.P['fr']; jambes(r, p['b'], p['s'], p['c'], 5); bras(r, p['a'], p['c'], 'cuir'); buste(r, p['a']); robe(r, p['a'], 11, bord=p['c'], cote=p['b'])
        H.ceinture(r, p, sacs=False, boucle='ev_cloche'); col(r, p['c'], 2.2)
        r.b('body', -5.2, -.9, -3.4, 10.4, 3.4, 6.8, p['c'], bord=p['s']); r.b('body', -1.1, 2.4, -3.5, 2.2, 8.2, .9, 'ev_chiffon')
        # arch: two posts behind the shoulders, one bar well above the head, braces
        r.lr('body', -7.4, -15, 3.1, 1.4, 22, 1.4, 'ev_bois'); r.b('body', -8.4, -16.4, 2.8, 16.8, 1.6, 2, 'ev_bois2')
        r.b('body', -6, 3.4, 2.7, 12, 1.4, 1.4, 'ev_bois2'); r.lr('body', -8.6, -17.2, 2.6, 1.8, 2.4, 2.4, 'ev_cloche2')
        for x in (-4.4, 0, 4.4):
            r.b('body', x-.3, -15, 3.5, .6, 1.4, .6, 'cuir'); r.b('body', x-1, -13.8, 2.6, 2, 1.2, 2.4, 'ev_cloche')
            r.b('body', x-1.5, -12.6, 2.2, 3, 2, 3.2, 'ev_cloche'); r.b('body', x-1.9, -10.8, 1.9, 3.8, .9, 3.8, 'ev_cloche2'); r.b('body', x-.45, -9.9, 3.3, .9, 1, .9, 'ev_chiffon')
        # mallet on the hip, its head wrapped in cloth
        r.b('body', -6.2, 9.6, -1.4, 1.1, 6.4, 1.1, 'ev_bois', (6, 0, 0)); r.b('body', -6.8, 15.2, -1.4, 2.4, 2.2, 2.4, 'ev_chiffon', (6, 0, 0))
        r.b('head', -4.5, -9.2, -4.5, 9, 2.4, 9, p['c'], bord=p['s'])
    def copyist(r):
        """carries a fan of five scroll cases on the back and a writing board in front"""
        p = H.P['co']; jambes(r, p['b'], p['s'], p['c'], 5); bras(r, p['a'], p['b'], 'cuir', 5.6); buste(r, p['a']); robe(r, p['a'], 10.4, bord=p['b'], cote=p['b'])
        H.ceinture(r, p, sacs=False, boucle=p['c']); col(r, p['b'], 2.2)
        r.b('body', -5.2, -.9, -3.3, 10.4, 2.6, 6.6, p['b'], bord=p['c'])
        r.b('body', -4.4, 3.4, 2.6, 8.8, 8, 5.6, p['b'], bord=p['c'])
        for i, a in enumerate((-48, -24, 0, 24, 48)):
            z = 5.6+(i % 2)*.5; piv = (0, 8, z)
            r.b('body', -1.2, -11, z, 2.4, 17, 2.4, p['b'] if i % 2 else 'ev_bois', (0, 0, a), piv)
            r.b('body', -1.5, -12.2, z-.3, 3, 1.4, 3, p['c'], (0, 0, a), piv); r.b('body', -.8, -15, z+.4, 1.6, 2.8, 1.6, 'ev_papier', (0, 0, a), piv)
        # tilted board with a sheet, lines and a reed
        r.b('body', -4.6, 6.4, -6.4, 9.2, .9, 4, 'ev_bois', (24, 0, 0), (0, 7, -3)); r.b('body', -3.6, 5.9, -6, 6.2, .6, 3.2, 'ev_papier', (24, 0, 0), (0, 7, -3))
        r.b('body', 3.2, 5.4, -6, .7, .7, 3.6, p['s'], (24, 0, 0), (0, 7, -3)); r.lr('body', -4.2, 1, -3.4, .9, 6.4, .5, 'cuir')
        r.b('head', -5.2, -9, -5.2, 10.4, 1.6, 10.4, p['b'], bord=p['c']); r.b('head', -3.8, -10.4, -3.8, 7.6, 1.5, 7.6, p['b'])
    def drummer(r):
        """beats the step of a camp: a long barrel drum lies across the back, its two skins beyond the shoulders"""
        p = H.P['co']; jambes(r, p['s'], p['s'], p['c'], 7); bras(r, p['s'], p['c'], 'cuir'); buste(r, p['s'])
        H.pans(r, p['s'], p['s'], long=5, larg=8.2, bord=p['c']); H.cotes(r, p['b'], 4.4); H.ceinture(r, p, boucle=p['c']); col(r, p['b'], 2.2)
        for y in (1.4, 3.6, 5.8): r.b('body', -3.6, y, -3.5, 7.2, .9, .9, p['c'])
        for rot, c in ((0, 7.2), (45, 6.2)): r.b('body', -9, 5-c/2, 7-c/2, 18, c, c, p['b'], (rot, 0, 0), (0, 5, 7))
        for sx in (-1, 1):
            x = -10.6 if sx < 0 else 9
            for rot, c in ((0, 8.2), (45, 7)): r.b('body', x, 5-c/2, 7-c/2, 1.6, c, c, p['c'], (rot, 0, 0), (0, 5, 7))
            r.b('body', x-.5 if sx < 0 else x+1.1, 2.2, 4.2, 1, 5.6, 5.6, 'ev_peau')
        for i in range(6): r.b('body', -8.2+i*2.8, 1.6, 10.3, .7, 7, .7, p['a'], (0, 0, 24 if i % 2 else -24), (-7.8+i*2.8, 5, 10.6))
        r.lr('body', -3.8, -.7, -3.2, 1.1, 8, .6, 'cuir')
        # two sticks stuck in the belt, heads up
        for sx in (-1, 1):
            a = (0, 0, sx*32); piv = (sx*1.6, 10, -4.2)
            r.b('body', sx*1.6-.35, 4.4, -4.4-(sx+1)*.2, .7, 8.6, .7, 'ev_bois', a, piv); r.b('body', sx*1.6-.8, 3, -4.8-(sx+1)*.2, 1.6, 1.6, 1.5, p['a'], a, piv)
        r.b('head', -4.5, -9.6, -4.5, 9, 3, 9, p['s'], bord=p['c']); r.b('head', -1, -12, -1, 2, 2.6, 2, p['c'])
    def cistern(r):
        """keeps a cistern: two tall water vessels on the back that show beside the head, a notched gauge rod, small flasks at the belt"""
        p = H.P['fr']; jambes(r, p['b'], p['s'], p['c'], 8); bras(r, p['b'], p['a'], 'cuir'); buste(r, p['b']); robe(r, p['b'], 8.6, bord=p['a'], cote=p['c'])
        H.ceinture(r, p, sacs=False, boucle=p['n']); col(r, p['a'], 3, bord=p['c'])
        for sx in (-1, 1):
            x = -9.6 if sx < 0 else 4.8
            r.b('body', x, -8, 3, 4.8, 17, 4.8, 'ev_eau'); r.b('body', x-.3, -9, 2.7, 5.4, 1.4, 5.4, p['n']); r.b('body', x+1.2, -11, 4.2, 2.4, 2.2, 2.4, 'ev_eau2')
            for y in (-3, 3.4, 8.6): r.b('body', x-.35, y, 2.65, 5.5, 1, 5.5, 'cuir')
        r.b('body', -4.8, 1, 2.6, 9.6, 1.2, 1.4, 'ev_bois'); r.b('body', -4.8, 7, 2.6, 9.6, 1.2, 1.4, 'ev_bois')
        r.b('body', -.5, -14, 5, 1, 28, 1, 'ev_papier')
        for i in range(9): r.b('body', -1.6 if i % 2 else -.5, -13+i*2.6, 5.2, 2.1, .7, .9, 'ev_chiffon')
        for x in (-4.4, -1.1, 2.2): r.b('body', x, 10.6, -4.3, 2.2, 3.4, 1.6, 'ev_eau'); r.b('body', x+.6, 9.8, -4.1, 1, .9, 1.1, p['n'])
        # turban and face veil of the desert
        r.b('head', -4.7, -9.6, -4.7, 9.4, 3, 9.4, p['a'], bord=p['c']); r.b('head', -4.5, -10.6, -4.2, 9, 1.2, 8.4, p['c']); r.b('head', -4.5, -6.8, 1.4, 9, 7, 3.2, p['a'])
        r.b('head', -4.4, -2.8, -4.6, 8.8, 3, 1, p['c'])
    def usher(r):
        """takes petitions: a tall notice board behind the shoulders, covered with slips on both sides"""
        p = H.P['at']; jambes(r, p['c'], p['s'], p['a'], 5); bras(r, p['a'], p['b'], 'cuir'); buste(r, p['a']); robe(r, p['a'], 11.4, bord=p['b'], cote=p['c'])
        H.ceinture(r, p, sacs=False, boucle=p['n']); col(r, p['b'], 3)
        r.b('body', -.9, 1.6, -3.5, 1.8, 9.2, .9, p['b'])
        for y in (2.4, 4.6, 6.8): r.b('body', -.4, y, -3.8, .8, .8, .5, p['n'])
        r.b('body', -7.4, -14, 5.4, 14.8, 16.6, 1.2, 'ev_bois'); r.b('body', -8, -15, 5.1, 16, 1.4, 1.8, 'ev_bois2'); r.b('body', -7.8, 2.4, 5.2, 15.6, 1.2, 1.6, 'ev_bois2')
        r.lr('body', -8, -14, 5.2, 1, 18.4, 1.6, 'ev_bois2'); r.b('body', -1, 3.4, 2.6, 2, 6, 3.6, 'ev_bois2')
        for k, (x, y, w, h) in enumerate(((-6.6, -12.8, 3.6, 4.6), (-2.2, -13.2, 4, 3.6), (2.8, -12.4, 3.6, 5), (-6.4, -7, 3, 4), (3.6, -6.4, 3, 4.2), (-5.6, -2, 4, 3.6), (1.4, -1.4, 4.2, 3.2), (-1.6, -7.8, 3.2, 4.6))):
            for z, zs in ((5, 5.15), (6.6, 6.75)):
                r.b('body', x, y, z, w, h, .4, 'ev_papier' if k % 3 else 'ev_papier2'); r.b('body', x+w/2-.45, y-.3, zs-.25, .9, .9, .45, 'ev_cire')
        # a wooden key at the belt
        r.b('body', 3.4, 10.8, -4.2, 1, 5.4, 1, 'ev_bois'); r.b('body', 2.6, 9.6, -4.3, 2.6, 1.6, 1.2, p['n']); r.b('body', 4.4, 14, -4.2, 1.4, 1, 1, 'ev_bois'); r.b('body', 4.4, 15.4, -4.2, 1.4, .9, 1, 'ev_bois')
        r.b('head', -4.5, -9.4, -4.5, 9, 3, 9, p['a'], bord=p['b']); r.b('head', -5, -10.2, -5, 10, 1, 10, p['c'])
    # job: (drawing, palette, woman, heads, painter, the one face)
    return dict(ringer=(ringer, 'fr', 0, ('at', 'm', 'chapeau'), None, 2), copyist=(copyist, 'co', 1, ('at', 'f', 'chapeau'), None, 7),
      drummer=(drummer, 'co', 0, ('at', 'm', 'chapeau'), None, 17), cistern=(cistern, 'fr', 1, ('fr', 'f', 'voile'), None, 3),
      usher=(usher, 'at', 0, ('at', 'm', 'gris'), None, 12))
