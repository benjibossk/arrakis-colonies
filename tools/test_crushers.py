"""The crushers, one module and the four together: see tools/filmtest.py. Usage: python -X utf8 tools/test_crushers.py"""
import sys
import filmtest as F, place_crushers as P

ONE = {'start': (4, 0, -1), 'ground': 0, 'sealed': True, 'doors': 2, 'share': .85, 'rooms': {'the troop bay': (7, 3, 8), 'the loft': (8, 9, 9)}}
FOUR = {'start': (4, 0, -1), 'ground': 0, 'sealed': True, 'doors': 8, 'share': .85, 'rooms': {
    f'{n} {i}{j}': (32 - x if i else x, y, 32 - z if j else z)
    for n, (x, y, z) in ONE['rooms'].items() for i in (0, 1) for j in (0, 1)}}


def seal(c, at):
    for x in (4, 5):
        for y in (3, 4): c[at(x, y, 3)] = 'create:industrial_iron_block'


def hole(c, at):
    for x in range(0, 3): c.pop(at(x, 5, 7), None)


DEFECTS = [('a door walled up', 'not reached', seal), ('a hole in a wall', 'a hole', hole), ('no lamp', 'dark', F.no_light), ('plain stone', 'mod blocks', F.plain)]
ok = [F.run(P.crusher_module(), 'crusher_module', ONE, DEFECTS), F.run(P.crusher(), 'crusher', FOUR, DEFECTS)]
sys.exit(not all(ok))
