"""The Cold Hollow: see tools/filmtest.py. Usage: python -X utf8 tools/test_smugglers_hollow.py"""
import sys
import filmtest as F, place_smugglers_hollow as P

SPEC = {'start': (28, 1, 42), 'ground': 1, 'doors': 5, 'share': .75, 'sealed': True, 'markers': 5, 'open': ('the cleft', 'the hangar', 'the back way'), 'rooms': {
    'the cleft': (32, 1, 30), 'the common room': (31, 1, 23), 'the passage': (21, 1, 19), 'the hangar': (16, 1, 19), 'the spice store': (39, 1, 20),
    'the workshop': (27, 1, 7), 'the office': (23, 8, 16), 'the back way': (32, 1, 1)}}


def seal(c, at):
    """The front door and the back door: nobody walks in by the mouth of the hangar."""
    for y in (1, 2): c[at(32, y, 28)] = c[at(32, y, 3)] = 'create:industrial_iron_block'


def low_wall(c, at):
    for z in range(8, 23):
        for y in (1, 2, 3): c[at(-3, y, z)] = 'minecraft:air'


def wall_holds():
    """With both doors walled up, the blast wall alone keeps a walker out of the hangar."""
    v = P.smugglers_hollow(); b = F.T.built(v)
    mn = [min(k[i] for k in v.b) for i in range(3)]
    at = lambda x, y, z: (x - mn[0], y - mn[1], z - mn[2])
    start, hangar = at(*SPEC['start']), at(*SPEC['rooms']['the hangar'])
    seal(b, at)
    held = hangar not in F.T.walk(b, start, ground=1)
    low_wall(b, at)
    opened = hangar in F.T.walk(b, start, ground=1)
    print('blast wall:', 'holds' if held and opened else f'WRONG, held {held}, open without it {opened}')
    return held and opened


def back_door():
    """An iron door, and its button on the inner side only."""
    v = P.smugglers_hollow()
    buttons = [k for k, st in v.b.items() if st.startswith('minecraft:stone_button')]
    good = v.b[(32, 1, 3)].startswith('minecraft:iron_door') and len(buttons) == 1 and buttons[0][2] > 3
    print('back door:', 'opens from inside only' if good else f'WRONG, buttons {buttons}')
    return good


def hole(c, at):
    for x in range(35, 50):
        for z in (22,):
            for y in (2, 3): c[at(x, y, z)] = 'minecraft:air' if x > 43 else c.get(at(x, y, z), 'minecraft:air')
    for x in range(23, 50): c[at(x, 3, 12)] = 'minecraft:air'


ok = F.run(P.smugglers_hollow(), P.NAME, SPEC, [('the door walled up', 'not reached', seal), ('a hole in a wall', 'hole in the walls', hole),
                                                 ('no lamp', 'dark', F.no_light), ('plain stone', 'mod blocks', F.plain)])
sys.exit(not (back_door() & wall_holds() and ok))
