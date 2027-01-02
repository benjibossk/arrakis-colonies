"""Plans of the anti-air turret, one per House, read by the dune_defenses mod (data inside its jar).

x and z go from -2 to 2 around the control block, y from 0 (bottom of the well) to 11 (hatch, flush with the roof).
The front of the turret is north (-z); the mod turns the plan with the control block.
role: base (gears, frame, guides; stays), head (kept aside while assembled), door (same, the hatch).
strict: the axis or facing matters, because rotation has to go through.
Usage: python -X utf8 tools/defenses_mod_plan.py
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'mods-src', 'dune-defenses', 'src', 'main', 'resources', 'dune_defenses', 'plans')
CONTROL = 'dune_defenses:turret_control'
DOOR = 11
HOUSES = {
    'atreides': dict(plate='minecraft:dark_prismarine', stair='minecraft:dark_prismarine_stairs',
                     slab='minecraft:dark_prismarine_slab', box='minecraft:dark_prismarine',
                     mark='minecraft:smooth_quartz', line='create:brass_casing', lamp='minecraft:ochre_froglight'),
    'harkonnen': dict(plate='minecraft:polished_blackstone', stair='minecraft:polished_blackstone_stairs',
                      slab='minecraft:polished_blackstone_slab', box='minecraft:polished_basalt[axis=y]',
                      mark='minecraft:red_nether_bricks', line='create:industrial_iron_block',
                      lamp='minecraft:sea_lantern'),
}
STRICT = ('create:andesite_encased_shaft', 'create:brass_encased_shaft', 'create:gearbox',
          'create:cogwheel', 'create:large_cogwheel')


def plan(house):
    s, b, side = HOUSES[house], {}, range(-2, 3)
    edge = [(x, z) for x in side for z in side if (abs(x) == 2) != (abs(z) == 2)]
    for y in range(DOOR):
        for x in (-2, 2):
            for z in (-2, 2):
                b[x, y, z] = 'create:metal_girder[axis=y]'
    for x in side:
        for z in side:
            b.setdefault((x, 0, z), 'create:andesite_casing')
    for z in (-2, -1):
        b[0, 0, z] = 'create:andesite_encased_shaft[axis=z]'
    b[0, 0, 0] = 'create:gearbox[axis=x]'
    b[0, 1, 0] = 'create:large_cogwheel[axis=y]'
    for x in (-1, 1):
        for z in (-1, 1):
            b[x, 1, z] = 'create:cogwheel[axis=y]'
            b[x, 2, z] = 'create:brass_encased_shaft[axis=y]'
    for x, facing in ((-2, 'east'), (2, 'west')):
        b[x, 1, 0] = f'minecraft:barrel[facing={facing}]'
    for z in (-2, 2):
        b[0, 1, z] = 'create:brass_casing'
    b[0, 2, 0] = CONTROL
    # the head, stowed on its turntable
    for x in side:
        for z in side:
            if (x, z) in edge:
                b[x, 3, z] = s['line']
            elif abs(x) < 2 and abs(z) < 2:
                b[x, 3, z] = 'create:railway_casing'
    for y in (4, 5):
        for x, z in edge:
            b[x, y, z] = s['plate']
        b[0, y, 0] = 'create:shaft[axis=y]'
    for x in (-2, 2):
        b[x, 5, 0] = s['mark']
    for z in (-2, 2):
        b[0, 4, z] = s['lamp']

    def stair(facing):
        return f"{s['stair']}[facing={facing},half=bottom]"
    for x in (-2, 2):
        for z in (-1, 0, 1):
            b[x, 6, z] = s['mark'] if z == 0 else s['plate']
        b[x, 7, 0] = 'create:brass_casing'
        b[x, 8, 0] = stair('east' if x < 0 else 'west')
        b[x, 7, -1], b[x, 7, 1] = stair('south'), stair('north')
    for x in (-1, 0, 1):
        b[x, 6, -2], b[x, 6, 2] = stair('south'), stair('north')
    b[0, 6, 0] = 'create:gearbox[axis=z]'
    b[0, 7, 0] = 'create:brass_encased_shaft[axis=x]'
    for x in (-1, 1):
        for z in (-1, 0, 1):
            b[x, 7, z] = b[x, 8, z] = s['box']
            b[x, 9, z] = 'minecraft:dispenser[facing=up]'
        b[x, 7, 0] = 'create:brass_encased_shaft[axis=x]'
        b[x, 10, -1] = f"{s['slab']}[type=bottom]"
        b[x, 10, 0] = stair('south')
        b[x, 10, 1] = s['plate']
    for x in side:
        for z in side:
            b[x, DOOR, z] = 'createdeco:industrial_iron_trapdoor[facing=north,half=top,open=false]'
    return b


def role(pos, state):
    if pos[1] == DOOR:
        return 'door'
    return 'base' if pos[1] < 3 or state.startswith('create:metal_girder') else 'head'


def cells(house):
    out = []
    for pos, state in sorted(plan(house).items(), key=lambda e: (e[0][1], e[0][2], e[0][0])):
        kind = role(pos, state)
        out.append([*pos, state, kind, kind == 'base' and state.split('[')[0] in STRICT])
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    for house in HOUSES:
        rows = cells(house)
        count = {k: sum(r[4] == k for r in rows) for k in ('base', 'head', 'door')}
        assert count == {'base': 79, 'head': 93, 'door': 25}, (house, count)
        with open(os.path.join(OUT, house + '.json'), 'w', encoding='utf-8', newline='\n') as f:
            f.write('{"house": "%s", "cells": [\n' % house)
            f.write(',\n'.join(' ' + json.dumps(r) for r in rows) + '\n]}\n')
        print(house, len(rows), count)


if __name__ == '__main__':
    main()
