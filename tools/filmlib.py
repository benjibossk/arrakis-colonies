"""Shared by the builds that no film shows (tools/place_no_ship.py, place_crushers.py, place_jacurutu.py,
place_tleilax_lab.py): doors, lamps, rooms, mirroring, and writing the .nbt where the game reads it."""
import os, sys
import structlib
from voxkit import props

C, CD, MC, AIR = 'create:', 'createdeco:', 'minecraft:', 'minecraft:air'
GLOBE = 'dune:glowglobe'
IRON, HULL, SHEET = C + 'industrial_iron_block', CD + 'industrial_iron_hull[facing=north]', CD + 'industrial_iron_sheet_metal[axis=y]'
VAULT, BARREL = C + 'item_vault[axis=x,large=false]', MC + 'barrel[facing=up,open=false]'


def door(v, x, y, z, facing, hinge='left', kind=C + 'andesite_door'):
    for i, half in enumerate(('lower', 'upper')):
        v.set(x, y + i, z, f'{kind}[facing={facing},half={half},hinge={hinge},open=false,visible=true]')


def lamp(facing, colour='yellow'):
    """A lamp that stays lit; `facing` points away from what holds it."""
    return f'{CD}{colour}_industrial_iron_lamp[facing={facing},inverted=true,lit=true,waterlogged=false]'


def trapdoor(facing, half='top'):
    return f'{CD}industrial_iron_trapdoor[facing={facing},half={half},open=false]'


def ladder(facing):
    return f'{CD}industrial_iron_ladder[facing={facing},waterlogged=false]'


def railing(*sides):
    return CD + 'industrial_iron_catwalk_railing[' + ','.join(f'{d}={str(d in sides).lower()}' for d in ('east', 'north', 'south', 'west')) + ']'


def stair(block, facing, half='bottom'):
    return f'{block}_stairs[facing={facing},half={half},shape=straight,waterlogged=false]'


def box(v, x1, x2, y1, y2, z1, z2, st):
    for x in range(x1, x2 + 1):
        for y in range(y1, y2 + 1):
            for z in range(z1, z2 + 1): v.set(x, y, z, st)


def mirror(st, axis):
    """The same block seen in a mirror that reverses x (axis 'x') or z."""
    a, b = ('east', 'west') if axis == 'x' else ('north', 'south')
    swap = {a: b, b: a}
    name, p = props(st)
    if not p: return name
    q = {swap.get(k, k): w for k, w in p.items()}
    if 'facing' in q: q['facing'] = swap.get(q['facing'], q['facing'])
    if 'hinge' in q: q['hinge'] = {'left': 'right', 'right': 'left'}[q['hinge']]
    if q.get('shape', '').endswith(('_left', '_right')):
        s, side = q['shape'].rsplit('_', 1); q['shape'] = s + ('_right' if side == 'left' else '_left')
    return name + '[' + ','.join(f'{k}={w}' for k, w in sorted(q.items())) + ']'


def write(builds):
    """builds: {file name: function that returns the V}. The folder can be given on the command line."""
    here = os.path.dirname(os.path.abspath(__file__))
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, '..', 'server', 'kubejs', 'data', 'dune', 'structure')
    for name, build in builds.items(): build().save(name)
