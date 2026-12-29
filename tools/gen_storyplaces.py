"""Worldgen files of the two places of the story (tools/place_buzzell.py, tools/place_no_ship.py).
Usage: python tools/gen_storyplaces.py [datapack root]"""
import json, os, sys

D = f"{sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs'}/data/dune"


def w(p, o):
    os.makedirs(os.path.dirname(f'{D}/{p}'), exist_ok=True)
    json.dump(o, open(f'{D}/{p}', 'w', newline='\n'), indent=1)


def place(name, biomes, start, placement, heightmap=True, extra=None, sunk=0):
    # sunk: the first layer of the template over the ground, when layers of it are buried (the mod's SunkPoolElement):
    # without it the game digs a pit round the buried layers
    kind = {'element_type': 'dune_creatures:sunk_pool_element', 'ground_level_delta': sunk} if sunk else {'element_type': 'minecraft:single_pool_element'}
    w(f'tags/worldgen/structure/{name}.json', {'values': [f'dune:{name}']})
    w(f'tags/worldgen/biome/has_structure/{name}.json', {'values': [f'dune:{b}' for b in biomes]})
    w(f'worldgen/template_pool/{name}/start.json', {'fallback': 'minecraft:empty', 'elements': [{'weight': 1, 'element': {
        **kind, 'location': f'dune:{name}', 'processors': 'minecraft:empty', 'projection': 'rigid'}}]})
    w(f'worldgen/structure/{name}.json', {
        'type': 'minecraft:jigsaw', 'biomes': f'#dune:has_structure/{name}', 'step': 'surface_structures', 'spawn_overrides': {},
        'terrain_adaptation': 'none' if not heightmap else 'beard_thin', 'start_pool': f'dune:{name}/start', 'size': 1,
        'start_height': {'absolute': start}, **({'project_start_to_heightmap': 'WORLD_SURFACE_WG'} if heightmap else {}),
        'max_distance_from_center': 80, 'use_expansion_hack': False, 'dimension_padding': {'bottom': 0, 'top': 120}, **(extra or {})})
    w(f'worldgen/structure_set/{name}.json', {'structures': [{'structure': f'dune:{name}', 'weight': 1}],
                                             'placement': {'type': 'dune_creatures:one_site', **placement}})


# The rock stands at sea level whatever the floor under it: no heightmap, an absolute height (bottom of the template at y 30,
# its sea level layer 32 on the water at y 62). Its foot goes down 30 blocks, so the floor may not be lower than y 34.
# It keeps the water it stands in (ignore_waterlogging).
place('buzzell_rock', ['caladan_ocean'], 31,
      {'distance': 6, 'salt': 51081, 'ground': {'radius': 40, 'max_rise': 14, 'min_y': 34}},
      heightmap=False, extra={'liquid_settings': 'ignore_waterlogging'})
# The landed no-ship of Wallach IX: one in the world, away from the school and the domes (they are never told of it: the two
# would ask each other forever). The first 5 layers of its template are under the ground (the footing of its legs and ramp).
place('no_ship', ['wallach_moors', 'wallach_cliffs', 'wallach_flats'], 0,
      {'distance': 12, 'salt': 51082, 'clear_of': [{'set': 'dune:wallach_school', 'chunks': 16}, {'set': 'dune:wallach_domes', 'chunks': 12}],
       'ground': {'radius': 24, 'max_rise': 4, 'min_y': 64, 'footprint': {'width': 41, 'depth': 29, 'x1': 0, 'z1': 0, 'x2': 40, 'z2': 28}}}, sunk=5)
print('ok')
