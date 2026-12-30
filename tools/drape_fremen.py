"""The cloth Fremen wear over the stillsuit in the recent films: a thick scarf rolled round the neck with its end on the
chest, the hood thrown back on the nape, and a fold of cloth over one shoulder that runs into the cape.

One function, poser(), for the NPCs (habitants_dune, pnj_dune) and for the players (tenues_joueur): same boxes, same
pixels. The boxes carry drape=True, which TenueJoueur.java hides under a jubba. See docs/HOUSE_STYLE.md.
"""
from relief_pillards import MAT

# cloth tones: none of them is the cream of the turban (f_toile)
MAT.update(f_ocre='a5743c', f_ocre2='86592c', f_brume='80603f', f_brume2='65492f', f_miel='b98a45', f_miel2='976d33')

TEINTE = dict(garde='f_ocre', tireur='f_brume', civil='f_ocre', noble='f_ocre', medic='f_miel', savant='f_brume',
              courrier='f_ocre', ouvrier='f_brume', technicien='f_miel', fermier='f_miel', cuisine='f_ocre', enfant='f_miel',
              stillsuit='f_brume')
EPAULE = ('garde', 'civil', 'noble', 'medic', 'savant', 'courrier', 'stillsuit')   # the others keep their back and arms free


def _pan_dos(r):
    """the cape already on the back (the drape joins it, never a second one), None if there is none"""
    return next((q for q in r.p if q['o'] == 'body' and q['a'] == 'cape' and q['y'] < 5), None)


def _dos_occupe(r):
    """a pack, bottles, a satchel or a rifle already sits on the back"""
    return any(q['o'] == 'body' and q['a'] != 'cape' and q['y'] < 8 and q['z']+q['d'] > 4.2 for q in r.p)


def poser(r, job):
    t = TEINTE[job]; t2 = t+'2'
    hote, occupe = _pan_dos(r), _dos_occupe(r)

    def b(x, y, z, w, h, d, mat, rot=(0, 0, 0), piv=None, **k):
        r.b('body', x, y, z, w, h, d, mat, rot, piv, drape=True, **k)

    # the roll: two thick coils standing out past the veil of the head, higher on the wearer's left
    b(-5.05, .45, -5.65, 10.1, 2.7, 2.9, t, (0, 0, -7))
    b(-4.65, -.55, -4.9, 9.5, 1.6, 2.2, t2, (0, 0, 5))
    b(-5.25, -1.05, -3.35, 1.7, 2.5, 6.7, t, (0, 0, -6))
    b(3.55, -1.65, -3.35, 1.7, 2.4, 6.7, t, (0, 0, -8))
    b(-4.3, -1.25, 2.35, 8.6, 2.3, 1.75, t2)
    # its end falling on the chest, away from the catch tube (on the wearer's left)
    b(-4.45, 2.6, -4.9, 3.8, 4.6, 1.5, t, (0, 0, 7))
    b(-3.55, 3.0, -5.4, 1.7, 6.2, 1.0, t2, (0, 0, 9))
    b(-4.75, 6.7, -4.5, 3.3, 1.3, 1.1, t, (0, 0, 12))
    # hood thrown back: a soft pocket on the nape that ends in a point; it swings with the cape it lies on
    suit = dict(anim=hote['a'], force=hote['f']) if hote else {}
    pv = hote['piv'] if hote else None
    if not occupe and job != 'stillsuit':
        z = hote['z']+.55 if hote else 2.3
        b(-3.35, .15, z, 6.7, 2.9, 1.55, t2, piv=pv, **suit)
        b(-2.25, 3.05, z+.1, 4.5, 1.7, 1.2, t, piv=pv, **suit)
        b(-1.05, 4.75, z+.15, 2.1, 1.4, .9, t2, piv=pv, **suit)
    if job not in EPAULE: return
    # over the right shoulder: a folded sheet on top, above the pauldron, and a flap with its fold in front
    b(-6.65, -2.25, -3.9, 5.1, 1.3, 7.9, t, (0, 0, -11))
    b(-6.45, -1.3, -4.7, 3.1, 5.0, 1.0, t, (0, 0, 7))
    b(-6.3, -.5, -5.15, 1.45, 6.0, .9, t2, (0, 0, 10))
    if occupe: return
    # ... and its tail on the back, overlapping the cape so that no gap shows from the side
    if hote:
        z = hote['z']+.62; rot = hote['r']
        b(-5.45, -.3, z, 4.9, 7.6, .85, t, rot, pv, **suit)
        b(-4.45, .2, z+.45, 1.6, 9.3, .85, t2, rot, pv, **suit)
    else:
        suit = dict(anim='cape', force=.4); pv = (0, 0, 2.2)
        b(-5.45, -.3, 2.15, 6.4, 8.8, .85, t, piv=pv, **suit)
        b(-4.45, .2, 2.6, 1.6, 10.3, .85, t2, piv=pv, **suit)
        b(.9, -.3, 2.2, 3.4, 5.6, .8, t2, piv=pv, **suit)


def habiller(classes):
    """CL of habitants_dune: the Fremen of each job get the drape, the other Houses are left alone"""
    def une(job, f):
        def g(r, p, h, *a):
            f(r, p, h, *a)
            if h == 'fr': poser(r, job)
        return g
    return {job: une(job, f) for job, f in classes.items()}
