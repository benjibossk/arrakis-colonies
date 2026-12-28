"""Sietch Jacurutu: see tools/filmtest.py. Usage: python -X utf8 tools/test_jacurutu.py"""
import sys
import filmtest as F, place_jacurutu as P, test_waterworks as T

SPEC = {'start': (19, 6, 29), 'ground': 6, 'markers': 1, 'doors': 3, 'share': .85, 'rooms': {
    'the entry': (20, 6, 20), 'the great hall': (18, 6, 12), 'the trial room': (6, 6, 12), 'the depot': (33, 6, 12),
    'the way out': (33, 6, 1)}}


def seal(c, at):
    for x in (19, 20):
        for y in (6, 7): c[at(x, y, 22)] = 'create:industrial_iron_block'
    for y in (6, 7): c[at(33, y, 4)] = 'create:industrial_iron_block'


def holes():
    """With the two doors, the slit, the breach and the way out shut, the outside air reaches no room."""
    v = P.sietch_jacurutu()
    for x, z in P.BREACH + P.SLIT:
        for y in range(16 if (x, z) in P.BREACH else 12, P.TOP + 1): v.set(x, y, z, P.ROOF)
    for y in (6, 7): v.set(33, y, 4, P.ROOF)
    b = T.built(v)
    mn = [min(k[i] for k in v.b) for i in range(3)]
    out = F.open_to_sky(b)
    bad = [n for n, c in SPEC['rooms'].items() if n != 'the way out' and tuple(c[i] - mn[i] for i in range(3)) in out]
    print(f'walls: {"a hole into " + ", ".join(bad) if bad else "no hole"}')
    return not bad




def turned(c, at):
    c[at(13, 6, 8)] = c[at(13, 6, 8)].replace('facing=east', 'facing=south')


ok = F.run(P.sietch_jacurutu(), 'sietch_jacurutu', SPEC, [('the door and the way out walled up', 'not reached', seal), ('no lamp', 'dark', F.no_light), ('plain stone', 'mod blocks', F.plain),
                                                            ('a chest against a buttress', 'chest facing', turned)])
sys.exit(not (holes() and ok))
