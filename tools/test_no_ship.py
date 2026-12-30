"""The no-ship: see tools/filmtest.py. Usage: python -X utf8 tools/test_no_ship.py"""
import sys
import filmtest as F, place_no_ship as P, test_waterworks as T

SPEC = {'start': (0, 0, 17), 'ground': 5, 'markers': 1, 'sealed': True, 'doors': 4, 'share': .9, 'rooms': {
    'the lock': (0, 6, 6), 'the navigation room': (0, 6, 3), 'the quarters': (-7, 6, 0), 'the hold': (7, 6, 0)}}


def seal(c, at):
    for x in range(-2, 3):
        for y in range(6, 9): c[at(x, y, 8)] = 'create:industrial_iron_block'


def hole(c, at):
    for x in range(-22, 0): c.pop(at(x, 7, 0), None) if at(x, 7, 0) in c and x < -5 else None
    c[at(-5, 7, 0)] = 'minecraft:air'




def walked_in():
    """The ramp is walked up into the lock: no step of a whole block, no jump."""
    v = P.no_ship()
    b = T.built(v)
    mn = [min(k[i] for k in v.b) for i in range(3)]
    at = lambda c: tuple(c[i] - mn[i] for i in range(3))
    seen = T.walk(b, at(SPEC['start']), ground=SPEC['ground'], jump=False)
    bad = [n for n, c in SPEC['rooms'].items() if at(c) not in seen]
    print(f'ramp: {"a jump is needed before " + ", ".join(bad) if bad else "walked up to every room"}')
    return not bad


ok = F.run(P.no_ship(), 'no_ship', SPEC, [('the lock walled up', 'not reached', seal), ('a hole in a wall', 'a hole', hole), ('no lamp', 'dark', F.no_light), ('plain stone', 'mod blocks', F.plain)])
sys.exit(not (walked_in() and ok))
