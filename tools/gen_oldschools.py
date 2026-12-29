"""Worldgen files of the Forbidden Forest and of the school of Ginaz (tools/place_oldschools.py).
Usage: python tools/gen_oldschools.py [datapack root]"""
import json, os, sys

D = f"{sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs'}/data/dune"

# width, depth: the template as saved; x1..z2: the part that stands on the ground. sunk: layers of the template under the ground
WOOD = {'size': (64, 62), 'foot': (3, 5, 59, 55), 'sunk': 5}
GINAZ = {'size': (55, 52), 'foot': (5, 5, 51, 47), 'sunk': 5}


def w(p, o):
    os.makedirs(os.path.dirname(f'{D}/{p}'), exist_ok=True)
    json.dump(o, open(f'{D}/{p}', 'w', newline='\n'), indent=1)


def place(name, biomes, distance, salt, clear, radius, rise, low, built):
    """One in the world (OneSitePlacement). The buried layers go through the mod's SunkPoolElement, or the game digs a pit round them."""
    w(f'tags/worldgen/structure/{name}.json', {'values': [f'dune:{name}']})   # looked up by the scripts
    w(f'tags/worldgen/biome/has_structure/{name}.json', {'values': [f'dune:{b}' for b in biomes]})
    w(f'worldgen/template_pool/{name}/start.json', {'fallback': 'minecraft:empty', 'elements': [{'weight': 1, 'element': {
        'element_type': 'dune_creatures:sunk_pool_element', 'ground_level_delta': built['sunk'], 'location': f'dune:{name}',
        'processors': 'minecraft:empty', 'projection': 'rigid'}}]})
    w(f'worldgen/structure/{name}.json', {
        'type': 'minecraft:jigsaw', 'biomes': f'#dune:has_structure/{name}', 'step': 'surface_structures', 'spawn_overrides': {},
        'terrain_adaptation': 'beard_box', 'start_pool': f'dune:{name}/start', 'size': 1, 'start_height': {'absolute': 0},
        'project_start_to_heightmap': 'WORLD_SURFACE_WG', 'max_distance_from_center': 80, 'use_expansion_hack': False,
        'dimension_padding': {'bottom': 0, 'top': 120}})
    w(f'worldgen/structure_set/{name}.json', {'structures': [{'structure': f'dune:{name}', 'weight': 1}], 'placement': {
        'type': 'dune_creatures:one_site', 'distance': distance, 'salt': salt,
        'clear_of': [{'set': k if ':' in k else f'dune:{k}', 'chunks': n} for k, n in clear.items()],
        'ground': {'radius': radius, 'max_rise': rise, 'min_y': low,
                   'footprint': dict(zip(('width', 'depth', 'x1', 'z1', 'x2', 'z2'), (*built['size'], *built['foot'])))}}})


CITIES = {k: 8 for k in ('arrakeen', 'carthag', 'alia_temple', 'imperial_keep', 'veterans_district')}
# The forest: aimed at the point the Citadel is aimed at, so the two end up side by side, as in the book. The other places are not
# told of it: two sets that avoid each other ask each other forever. Hence the long list.
place('osc_wood', ['shield_wall', 'erg', 'deep_desert', 'salt_flats'], 12, 51077,
      {'bks_citadel': 9, 'bks_shuloch': 8, 'bks_goygoa': 8, 'onn_square': 9, **CITIES,
       'arrakis_sites': 7, 'fremen_ruins': 9, 'fremen_village': 7, 'terraformer': 7, 'guild_house': 8, 'sietch_tabr': 9,
       'sietch_jacurutu': 7, 'smugglers_hollow': 8, 'tleilax_lab': 7, 'cataclysm:cursed_pyramid': 10}, 30, 12, -64, WOOD)
# Ginaz has no planet of its own here: its school stands on Caladan
place('osc_ginaz', ['caladan_highlands', 'caladan_coast'], 6, 51078,
      {'caladan_keep': 7, 'caladan_hamlet': 6}, 24, 8, 64, GINAZ)
print('ok')
