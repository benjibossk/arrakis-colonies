#!/usr/bin/env python3
"""Deposits of Create: Rock & Stone: which land gets which one. Writes pure data files (the mod does the rest).
Run: python -X utf8 tools/resources_deposits.py ; checked by tools/test_resources.js"""
import json, os

DATA = os.path.join(os.path.dirname(__file__), '..', 'server', 'kubejs', 'data')

# presets of the mod: (depth under the surface, templates small/medium/large). The mod adds `height` to the ground
# height, so it is written negative (a positive one hangs the deposit in the air)
COMMON = (8, {'small': 70, 'medium': 30})
UNCOMMON = (10, {'small': 30, 'medium': 60, 'large': 10})

# resource: (preset, dimension, biomes, scanner icon)
DEPOSITS = {
    'iron':     (COMMON,   'arrakis', ['shield_wall'], 'minecraft:raw_iron'),
    'copper':   (COMMON,   'arrakis', ['erg'], 'minecraft:raw_copper'),
    'coal':     (COMMON,   'arrakis', ['polar_cap'], 'minecraft:coal'),
    'redstone': (UNCOMMON, 'arrakis', ['salt_flats'], 'minecraft:redstone'),
    'lapis':    (UNCOMMON, 'arrakis', ['salt_flats'], 'minecraft:lapis_lazuli'),
    'zinc':     (UNCOMMON, 'arrakis', ['deep_desert'], 'create:raw_zinc'),
    'gold':     (UNCOMMON, 'kaitain', ['kaitain_gardens', 'kaitain_meadows', 'kaitain_parks'], 'minecraft:raw_gold'),
}


def write(path, data):
    p = os.path.join(DATA, path)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8', newline='\n') as f:
        f.write(json.dumps(data, indent=2) + '\n')


for res, ((depth, sizes), dim, biomes, icon) in DEPOSITS.items():
    block = f'create_rns:{res}_deposit_block'
    write(f'dune/tags/worldgen/biome/has_deposit/{res}.json', {'values': [f'dune:{b}' for b in biomes]})
    write(f'dune/worldgen/processor_list/deposit_{res}.json', {'processors': [{'processor_type': 'minecraft:rule', 'rules': [{
        'input_predicate': {'predicate_type': 'minecraft:block_match', 'block': 'minecraft:end_stone'},
        'location_predicate': {'predicate_type': 'minecraft:always_true'},
        'output_state': {'Name': block}}]}]})
    write(f'dune/worldgen/structure/deposit_{res}.json', {
        'type': 'create_rns:deposit', 'biomes': f'#dune:has_deposit/{res}', 'placement_strategy': 'overworld',
        'height': {'min': -depth, 'max': -depth},
        'structures': [{'id': f'create_rns:ore_deposit_{s}', 'weight': w, 'processor': f'dune:deposit_{res}'} for s, w in sizes.items()]})
    # without a spec of its own dimension the scanner of the mod lists nothing there
    write(f'dune/create_rns/deposit_spec/{res}.json', {
        'scanner_icon_item': icon, 'map_icon_item': icon, 'structure': f'dune:deposit_{res}',
        'dimension': f'dune:{dim}', 'scannable': True})

# one set for every land: a structure only starts in its own biomes, spacing is the mod's (4 / 24 chunks)
write('dune/worldgen/structure_set/deposits.json', {
    'structures': [{'structure': f'dune:deposit_{r}', 'weight': 1} for r in DEPOSITS],
    'placement': {'type': 'minecraft:random_spread', 'separation': 4, 'spacing': 24, 'salt': 1029384756,
                  'exclusion_zone': {'other_set': 'cataclysm:cursed_pyramid', 'chunk_count': 6}}})
write('create_rns/tags/worldgen/structure/deposits.json', {'values': [f'dune:deposit_{r}' for r in DEPOSITS]})
print('ok', len(DEPOSITS))
