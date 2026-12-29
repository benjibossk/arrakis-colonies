"""Worldgen files of the Chapterhouse Keep (tools/place_chk.py).
Usage: python tools/gen_chk.py [datapack root]"""
import json, os, sys

D = f"{sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs'}/data/dune"
NAME = 'chk_keep'
SIZE, FOOT, SUNK = (96, 112), (0, 1, 95, 95), 5   # template as saved; the part that stands on the ground; buried layers


def w(p, o):
    os.makedirs(os.path.dirname(f'{D}/{p}'), exist_ok=True)
    json.dump(o, open(f'{D}/{p}', 'w', newline='\n'), indent=1)


w(f'tags/worldgen/structure/{NAME}.json', {'values': [f'dune:{NAME}']})   # looked up by the scripts
w(f'tags/worldgen/biome/has_structure/{NAME}.json', {'values': [f'dune:wallach_{b}' for b in ('moors', 'cliffs', 'flats')]})
w(f'worldgen/template_pool/{NAME}/start.json', {'fallback': 'minecraft:empty', 'elements': [{'weight': 1, 'element': {
    'element_type': 'dune_creatures:sunk_pool_element', 'ground_level_delta': SUNK, 'location': f'dune:{NAME}',
    'processors': 'minecraft:empty', 'projection': 'rigid'}}]})
w(f'worldgen/structure/{NAME}.json', {
    'type': 'minecraft:jigsaw', 'biomes': f'#dune:has_structure/{NAME}', 'step': 'surface_structures', 'spawn_overrides': {},
    'terrain_adaptation': 'beard_box', 'start_pool': f'dune:{NAME}/start', 'size': 1, 'start_height': {'absolute': 0},
    'project_start_to_heightmap': 'WORLD_SURFACE_WG', 'max_distance_from_center': 80, 'use_expansion_hack': False,
    'dimension_padding': {'bottom': 0, 'top': 120}})
# the other sets of Wallach IX are not told of it: two sets that avoid each other ask each other forever
w(f'worldgen/structure_set/{NAME}.json', {'structures': [{'structure': f'dune:{NAME}', 'weight': 1}], 'placement': {
    'type': 'dune_creatures:clear_of', 'spacing': 32, 'separation': 14, 'salt': 51143,
    'clear_of': [{'set': k if ':' in k else f'dune:{k}', 'chunks': n} for k, n in
                 (('wallach_school', 14), ('wallach_domes', 14), ('no_ship', 12), ('desert_watch', 9), ('cataclysm:cursed_pyramid', 10))],
    'ground': {'radius': 52, 'max_rise': 14, 'min_y': 64,
               'footprint': dict(zip(('width', 'depth', 'x1', 'z1', 'x2', 'z2'), (*SIZE, *FOOT)))}}})
print('ok')
