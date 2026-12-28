"""The Cold Hollow: see tools/filmtest.py. Usage: python -X utf8 tools/test_smugglers_hollow.py"""
import json, os, sys
import filmtest as F, place_smugglers_hollow as P

SPEC = {'start': (28, 1, 42), 'ground': P.DEEP + 1, 'doors': 5, 'share': .75, 'sealed': True, 'markers': 5, 'open': ('the cleft', 'the hangar', 'the back way'), 'rooms': {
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
    held = hangar not in F.T.walk(b, start, ground=SPEC['ground'])
    low_wall(b, at)
    opened = hangar in F.T.walk(b, start, ground=SPEC['ground'])
    print('blast wall:', 'holds' if held and opened else f'WRONG, held {held}, open without it {opened}')
    return held and opened


def back_door():
    """An iron door, and its button on the inner side only."""
    v = P.smugglers_hollow()
    buttons = [k for k, st in v.b.items() if st.startswith('minecraft:stone_button')]
    good = v.b[(32, 1, 3)].startswith('minecraft:iron_door') and len(buttons) == 1 and buttons[0][2] > 3
    print('back door:', 'opens from inside only' if good else f'WRONG, buttons {buttons}')
    return good


def seated(b, adaptation):
    """What is wrong with the foot (generator coordinates, sand up to layer 0), as short sentences."""
    bad = []
    if adaptation != 'none': bad.append(f'the worldgen shapes a square pad round it ({adaptation})')
    top = {}
    for (x, y, z), st in b.items():
        if st != 'minecraft:air' and y > top.get((x, z), -99): top[(x, z)] = y
    cols = {(x, z) for x, y, z in b}
    sheer = [(x, z) for x, z in cols if top.get((x, z), -99) >= 0
             and any(q not in cols for q in ((x + 1, z), (x - 1, z), (x, z + 1), (x, z - 1)))]
    if sheer: bad.append(f'a bare face at the rim, {len(sheer)} columns, first {sorted(sheer)[:4]}')
    clay = [k for k, st in b.items() if k[1] < 0 and 'terracotta' in st]
    if clay: bad.append(f'clay in the foot, {len(clay)} blocks')
    shown = {k for k, y in top.items() if y >= 0}                    # what stands out of flat sand
    for axis in (0, 1):
        for pick in (min, max):
            side = {}
            for k in shown: side[k[axis]] = pick(k[1 - axis], side.get(k[axis], k[1 - axis]))
            run = longest = 1
            for i in sorted(side)[1:]:
                run = run + 1 if side.get(i - 1) == side[i] else 1
                longest = max(longest, run)
            if longest > 9: bad.append(f'a straight edge of {longest} blocks')
    return bad


def at_height(b, start, rise):
    """Height in the world. The game puts the template's lowest layer at start + h - 1, h the first free block over the middle:
    the sand's own layer (0) must be the top block, h - 1, and the foot must still reach under ground max_rise lower."""
    low = min(y for x, y, z in b)
    bad = []
    if start != low: bad.append(f'the floor stands {start - low} blocks above the ground (start_height {start}, lowest layer {low})')
    if -low < rise + 2: bad.append(f'air under the foot: it reaches {-low} layers down, the ground may drop by {rise}')
    return bad


def seating():
    v = P.smugglers_hollow()
    def data(kind):
        with open(os.path.join(F.T.KJS, 'data', 'dune', 'worldgen', kind, P.NAME + '.json')) as f: return json.load(f)
    d = data('structure'); adaptation, start = d['terrain_adaptation'], d['start_height']['absolute']
    bad = seated(v.b, adaptation) + at_height(v.b, start, data('structure_set')['placement']['ground']['max_rise'])
    ridge = {(x, z) for x, y, z in v.b if y > 3}
    cut = {k: st for k, st in v.b.items() if (k[0], k[2]) in ridge}   # the ridge without its foot
    defects = (('a beard', seated(v.b, 'beard_box'), 'square pad'), ('no scree', seated(cut, adaptation), 'bare face'))
    defects += (('no start height', at_height(v.b, -1, 8), 'above the ground'), ('a shallow foot', at_height(v.b, start, 11), 'under the foot'))
    for label, got, word in defects:
        hit = [m for m in got if word in m]
        print(f'  defect "{label}": ' + (f'caught ({hit[0][:70]})' if hit else 'NOT CAUGHT'))
        if not hit: bad.append(f'the test does not notice: {label}')
    for m in bad: print('FAIL', m)
    print('seating:', 'ragged, runs under the sand' if not bad else 'WRONG')
    return not bad


def hole(c, at):
    for x in range(35, 50):
        for z in (22,):
            for y in (2, 3): c[at(x, y, z)] = 'minecraft:air' if x > 43 else c.get(at(x, y, z), 'minecraft:air')
    for x in range(23, 50): c[at(x, 3, 12)] = 'minecraft:air'


ok = F.run(P.smugglers_hollow(), P.NAME, SPEC, [('the door walled up', 'not reached', seal), ('a hole in a wall', 'hole in the walls', hole),
                                                 ('no lamp', 'dark', F.no_light), ('plain stone', 'mod blocks', F.plain)])
sys.exit(not (back_door() & wall_holds() & seating() and ok))
