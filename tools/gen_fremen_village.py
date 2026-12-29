"""Fremen village: vanilla desert pools (overridden) + processor 'no open-air water, Arrakis tints'."""
import json, os, sys, glob
D = sys.argv[1] + '/data'; V = sys.argv[2]  # V = data/minecraft extracted from the vanilla jar
def w(p, o):
    os.makedirs(os.path.dirname(f'{D}/{p}'), exist_ok=True); open(f'{D}/{p}', 'w', newline='\n').write(json.dumps(o, indent=1) + '\n')
def rule(a, b, p=1.0):
    t = {'predicate_type': 'minecraft:block_match', 'block': a} if p >= 1 else {'predicate_type': 'minecraft:random_block_match', 'block': a, 'probability': p}
    return {'input_predicate': t, 'location_predicate': {'predicate_type': 'minecraft:always_true'}, 'output_state': {'Name': b}}
RULES = {'processor_type': 'minecraft:rule', 'rules': [
    rule('minecraft:water', 'minecraft:cyan_stained_glass'),          # hidden cisterns, never any open water
    rule('minecraft:smooth_sandstone', 'minecraft:smooth_red_sandstone', 0.35),
    rule('minecraft:cut_sandstone', 'minecraft:cut_red_sandstone', 0.3),
    rule('minecraft:sandstone', 'minecraft:red_sandstone', 0.25),
    rule('minecraft:white_terracotta', 'minecraft:orange_terracotta', 0.6),
    rule('minecraft:wheat', 'dunemm:mesquite_bush' if False else 'minecraft:dead_bush'),
]}
w('dune/worldgen/processor_list/fremen.json', {'processors': [RULES]})
for v in ('farm_desert', 'zombie_desert'):
    base = json.load(open(f'{V}/worldgen/processor_list/{v}.json'))
    w(f'dune/worldgen/processor_list/fremen_{v}.json', {'processors': base['processors'] + [RULES]})
def fix(e):
    if e.get('element_type') == 'minecraft:list_pool_element':
        for x in e['elements']: fix(x)
    elif 'processors' in e:
        p = e['processors']
        e['processors'] = f'dune:fremen_{p.split(":")[1]}' if isinstance(p, str) and 'desert' in p else 'dune:fremen'
# our own carved houses (tools/place_fremen_homes.py) among the vanilla ones; single_pool_element: their inside replaces the sand
HOMES = [{'weight': 2, 'element': {'element_type': 'minecraft:single_pool_element', 'location': f'dune:{n}',
          'processors': 'minecraft:empty', 'projection': 'rigid'}} for n in ('fremen_home_enfilade', 'fremen_home_dome')]
n = 0
for f in glob.glob(f'{V}/worldgen/template_pool/village/desert/*.json'):
    o = json.load(open(f))
    for el in o['elements']: fix(el['element'])
    if os.path.basename(f) == 'houses.json': o['elements'] += HOMES
    w(f'minecraft/worldgen/template_pool/village/desert/{os.path.basename(f)}', o); n += 1
w('dune/tags/worldgen/biome/has_structure/fremen_village.json', {'values': ['dune:erg', 'dune:shield_wall', 'dune:salt_flats']})
w('dune/worldgen/structure/fremen_village.json', {'type': 'minecraft:jigsaw', 'biomes': '#dune:has_structure/fremen_village',
    'step': 'surface_structures', 'spawn_overrides': {}, 'terrain_adaptation': 'beard_thin', 'start_pool': 'minecraft:village/desert/town_centers',
    'size': 6, 'start_height': {'absolute': 0}, 'project_start_to_heightmap': 'WORLD_SURFACE_WG', 'max_distance_from_center': 80, 'dimension_padding': {'bottom': 0, 'top': 120}, 'use_expansion_hack': True})
w('dune/worldgen/structure_set/fremen_village.json', {'structures': [{'structure': 'dune:fremen_village', 'weight': 1}],
    'placement': {'type': 'dune_creatures:clear_of', 'spacing': 30, 'separation': 10, 'salt': 51004, 'clear_of': [{'set': 'dune:arrakeen', 'chunks': 8}, {'set': 'dune:carthag', 'chunks': 8},
        {'set': 'dune:alia_temple', 'chunks': 8}, {'set': 'dune:imperial_keep', 'chunks': 8}, {'set': 'dune:veterans_district', 'chunks': 8}, {'set': 'cataclysm:cursed_pyramid', 'chunks': 10}]}})
print('pools', n, 'ok')
