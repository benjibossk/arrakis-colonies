"""The no-ship: see tools/filmtest.py. Usage: python -X utf8 tools/test_no_ship.py"""
import sys
import filmtest as F, place_no_ship as P

SPEC = {'start': (0, 0, 17), 'ground': 0, 'doors': 4, 'share': .9, 'rooms': {
    'the lock': (0, 6, 6), 'the navigation room': (0, 6, 3), 'the quarters': (-7, 6, 0), 'the hold': (7, 6, 0)}}


def seal(c, at):
    for x in range(-2, 3):
        for y in range(6, 9): c[at(x, y, 8)] = 'create:industrial_iron_block'


sys.exit(not F.run(P.no_ship(), 'no_ship', SPEC, [('the lock walled up', 'not reached', seal), ('no lamp', 'dark', F.no_light), ('plain stone', 'mod blocks', F.plain)]))
