"""Worldgen files of the crust halt of Ix (tools/place_sbo.py).
Usage: python tools/gen_sbo.py [datapack root]"""
import json, os, sys

D = f"{sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs'}/data/dune"
NAME = 'sbo_halt'
SIZE, FOOT, SUNK = (40, 30), (0, 0, 39, 29), 8   # template as saved; the part that stands on the ground; buried layers


def w(p, o):
    os.makedirs(os.path.dirname(f'{D}/{p}'), exist_ok=True)
    json.dump(o, open(f'{D}/{p}', 'w', newline='\n'), indent=1)


w(f'tags/worldgen/structure/{NAME}.json', {'values': [f'dune:{NAME}']})   # looked up by the scripts
w(f'tags/worldgen/biome/has_structure/{NAME}.json', {'values': ['#dune:kaitain_land']})
w(f'worldgen/template_pool/{NAME}/start.json', {'fallback': 'minecraft:empty', 'elements': [{'weight': 1, 'element': {
    'element_type': 'dune_creatures:sunk_pool_element', 'ground_level_delta': SUNK, 'location': f'dune:{NAME}',
    'processors': 'minecraft:empty', 'projection': 'rigid'}}]})
w(f'worldgen/structure/{NAME}.json', {
    'type': 'minecraft:jigsaw', 'biomes': f'#dune:has_structure/{NAME}', 'step': 'surface_structures', 'spawn_overrides': {},
    'terrain_adaptation': 'beard_box', 'start_pool': f'dune:{NAME}/start', 'size': 1, 'start_height': {'absolute': 0},
    'project_start_to_heightmap': 'WORLD_SURFACE_WG', 'max_distance_from_center': 80, 'use_expansion_hack': False,
    'dimension_padding': {'bottom': 0, 'top': 120}})
# the other sets of Kaitain are not told of it: two sets that avoid each other ask each other forever
w(f'worldgen/structure_set/{NAME}.json', {'structures': [{'structure': f'dune:{NAME}', 'weight': 1}], 'placement': {
    'type': 'dune_creatures:clear_of', 'spacing': 28, 'separation': 12, 'salt': 51144,
    'clear_of': [{'set': f'dune:{k}', 'chunks': n} for k, n in (('kaitain_sites', 6), ('bks_junction', 5), ('bks_ix', 5))],
    'ground': {'radius': 26, 'max_rise': 5, 'min_y': 40,
               'footprint': dict(zip(('width', 'depth', 'x1', 'z1', 'x2', 'z2'), (*SIZE, *FOOT)))}}})
print('ok')
