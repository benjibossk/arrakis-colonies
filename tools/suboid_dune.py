"""The people of the Ix memory (dune_sbo.js): the Suboid vat worker, a foreman of theirs and a captain of the old House's
guard. Our own designs: grey work cloth, leather and one amber accent for the workers. Built by errants_dune.py with its
tools, like late_faces_dune.py. Marker: "dune:errants/<job>"; names: dune.errant.<job> and dune.sbo.who.<who>."""
import habitants_dune as H
from relief_pillards import MAT

MAT.update(sb_toile='6e7068', sb_toile2='4c4e48', sb_cuir='4a3628', sb_ambre='c8903a', sb_bleu='363d5c', sb_bleu2='262b42', sb_argent='a9adb3')
H.P.update(
  sb=dict(a='sb_toile', b='sb_toile2', c='sb_cuir', m='sb_ambre', s='sb_toile2', l='lueur_o', t='sb_cuir', p='peau_c', n='sb_ambre'),
  sv=dict(a='sb_bleu', b='sb_bleu2', c='sb_argent', m='sb_argent', s='sb_bleu2', l='lueur_o', t='sb_cuir', p='peau_c', n='sb_argent'))


def metiers(E):
    """the entries of errants_dune.METIERS; E: the names of that module"""
    jambes, bras, buste, col, robe, epaules = (E[k] for k in ('jambes', 'bras', 'buste', 'col', 'robe', 'epaules'))

    def work(r, p):
        """the coverall of the vat halls: cuffs, knee patches, a hauling yoke with its straps and number plate"""
        jambes(r, p['b'], p['c'], None, 5); bras(r, p['a'], p['c'], p['c']); buste(r, p['a'])
        r.lr('right_leg', -2.5, 4.6, -3, 5, 2.8, 1.2, p['c'])
        r.b('body', -6.2, -1.6, -2.6, 12.4, 2, 5.6, p['c']); r.lr('body', -3.6, .2, -3.1, 1.3, 8.4, 6.2, p['c'])
        r.b('body', -1.9, 2.4, -3.6, 3.8, 2, .8, p['m'])                              # the number plate
        r.b('body', -4.6, 8.4, -3, 9.2, 1.8, 6, p['c'])
        r.b('body', -4.6, 9.4, -3.6, 1, 6, 1, p['b'], (0, 0, 12)); r.b('body', -5.2, 14.6, -3.7, 2.2, 1.8, 1.2, p['b'], (0, 0, 12))  # wrench

    def suboid(r):
        """a soft leather hood with ear flaps and one lamp set off centre"""
        work(r, H.P['sb'])
        r.b('head', -4.8, -9.3, -4.6, 9.6, 2.4, 9.6, 'sb_cuir'); r.lr('head', -5.1, -7, -2, 1, 4.6, 6, 'sb_cuir')
        r.b('head', -4.6, -7, 3.6, 9.2, 5, 1.2, 'sb_cuir')
        r.b('head', .8, -9.4, -5.6, 2.6, 2.6, 1.2, 'sb_toile2'); r.b('head', 1.3, -8.9, -6, 1.6, 1.6, .6, 'lueur_o')

    def sboforeman(r):
        """bare head, a long leather apron and the tally board of the shift"""
        p = H.P['sb']; work(r, p)
        r.b('body', -3.2, 4.6, -3.5, 6.4, 12.4, .8, p['c'], bord=p['b'])
        r.lr('right_arm', -3.9, -2.8, -2.9, 5.8, 2.2, 5.8, p['c'])
        r.b('body', 1.6, 6, -4.4, 4, 5, .7, p['a'], bord=p['c']); r.b('body', 2.4, 6.6, -4.8, 2.4, .6, .4, p['m'])

    def sbocaptain(r):
        """the old House's guard: dark blue coat, silver shoulders and a high collar"""
        p = H.P['sv']
        jambes(r, p['b'], p['s'], p['c'], 6); bras(r, p['a'], p['c'], p['t']); buste(r, p['a']); robe(r, p['a'], 7, bord=p['c'])
        epaules(r, p['m'], bord=p['b']); col(r, p['a'], 2.4, bord=p['c'])
        r.b('body', -1, 1, -3.2, 2, 8, .6, p['c'])
        H.ceinture(r, p, sacs=False, boucle=p['m'])

    # job: the entry of METIERS, and the face of a person who is always the same (None: 20 heads)
    return dict(suboid=(suboid, 'sb', 0, ('at', 'm', 'voile'), None, None),
                sboforeman=(sboforeman, 'sb', 0, ('at', 'm', 'gris'), None, 15),
                sbocaptain=(sbocaptain, 'sv', 0, ('at', 'm', 'gris'), None, 10))
