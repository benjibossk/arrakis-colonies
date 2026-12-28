"""The Tleilaxu laboratory: see tools/filmtest.py. Usage: python -X utf8 tools/test_tleilax_lab.py"""
import sys
import filmtest as F, place_tleilax_lab as P, test_waterworks as T

SPEC = {'start': (13, 1, 26), 'ground': 1, 'doors': 6, 'share': .9, 'sealed': True, 'rooms': {
    'the airlock': (13, 1, 19), 'the corridor': (13, 1, 14), 'the vat room': (11, 1, 6), 'the catwalk': (13, 5, 6),
    'the control post': (23, 1, 6), 'the pump room': (3, 1, 6), 'the cold store': (5, 1, 16), 'the care room': (20, 1, 16)}}


def seal(c, at):
    for y in (1, 2): c[at(13, y, 22)] = 'create:industrial_iron_block'


def hole(c, at):
    for x in (-2, -1, 0):
        for y in (1, 2): c[at(x, y, 16)] = 'minecraft:air'


def open_vats():
    """A vat is solid metal: no air and no room for anything inside."""
    v = P.tleilax_lab()
    bad = [(x + 1, y, z + 1) for x in (7, 12, 17) for z in (2, 8) for y in (1, 2, 3, 4) if 'copper' not in v.b.get((x + 1, y, z + 1), '')]
    print(f'vats: {"hollow at " + str(bad[:3]) if bad else "solid"}')
    return not bad


ok = F.run(P.tleilax_lab(), 'tleilax_lab', SPEC, [('the door walled up', 'not reached', seal), ('a hole in a wall', 'hole in the walls', hole),
                                                    ('no lamp', 'dark', F.no_light), ('plain stone', 'mod blocks', F.plain)])
sys.exit(not (open_vats() and ok))
