"""Puts into the world what was built and never placed: the cistern of a sietch and the qanat ring
(tools/place_waterworks.py) and the slice of troop carrier (tools/gen_block_hulls.py), plus one more ring with a broken
length, made of the same parts. Run it after tools/gen_structures.py, then tools/gen_arches.py.
Usage: python -X utf8 tools/gen_wikiplaces.py [datapack root]"""
import glob, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import place_waterworks as W, structlib

ROOT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'server', 'kubejs')
D = os.path.join(ROOT, 'data', 'dune')
SANDS = {'dune:erg', 'dune:deep_desert', 'dune:salt_flats', 'dune:shield_wall'}
CITIES = ('arrakeen', 'carthag', 'alia_temple', 'imperial_keep', 'veterans_district')
PYRAMID = {'set': 'cataclysm:cursed_pyramid', 'chunks': 10}


def w(p, o):
    os.makedirs(os.path.dirname(f'{D}/{p}'), exist_ok=True)
    json.dump(o, open(f'{D}/{p}', 'w', newline='\n'), indent=1)


def read(p):
    return json.load(open(f'{D}/{p}', encoding='utf8'))


def sand_sets(mine):
    """Every set of ours that can stand on Arrakis, but those written here and the arches (which avoid everything)."""
    out = []
    for f in sorted(glob.glob(f'{D}/worldgen/structure_set/*.json')):
        key = os.path.basename(f)[:-5]
        if key in mine or key == 'rock_arches': continue
        for s in json.load(open(f, encoding='utf8'))['structures']:
            tag = read(f"worldgen/structure/{s['structure'].split(':')[1]}.json")['biomes']
            name = tag.split(':')[1]   # has_structure/x
            if SANDS & set(read(f'tags/worldgen/biome/{name}.json')['values']): out.append(key); break
    return out


# name: (templates with their weights, biomes, lowest layer over the block above the ground, spacing, separation, salt,
#        (radius, max rise), (width, depth) of the templates)
PLACES = {
    # the floor round the basin is the ground: seven layers of basin under it
    'sietch_cistern': ({'sietch_cistern': 1}, ['shield_wall', 'erg'], -8, 44, 20, 51091, (20, 3), (31, 34)),
    # the canal and its bed are under the feet, the lips stand one block out of the sand
    'qanat_ring': ({'qanat_barrier_ring': 2, 'qanat_barrier_ring_dry': 1}, ['erg', 'deep_desert', 'salt_flats'], -3, 40, 18, 51092, (18, 2), (26, 26)),
    # the foot of the ramp is the first step over the sand
    'troop_carrier': ({'block_troop_carrier': 1}, ['deep_desert', 'salt_flats'], 0, 64, 28, 51093, (20, 4), (27, 29)),
}


def place(name, avoided):
    templates, biomes, start, spacing, separation, salt, (radius, rise), (width, depth) = PLACES[name]
    w(f'tags/worldgen/structure/{name}.json', {'values': [f'dune:{name}']})
    w(f'tags/worldgen/biome/has_structure/{name}.json', {'values': [f'dune:{b}' for b in biomes]})
    w(f'worldgen/template_pool/{name}/start.json', {'fallback': 'minecraft:empty', 'elements': [{'weight': n, 'element': {
        'element_type': 'minecraft:single_pool_element', 'location': f'dune:{t}', 'processors': 'minecraft:empty', 'projection': 'rigid'}}
        for t, n in templates.items()]})
    # no adaptation: a beard would dig the sand away down to the bed of the basin
    w(f'worldgen/structure/{name}.json', {'type': 'minecraft:jigsaw', 'biomes': f'#dune:has_structure/{name}', 'step': 'surface_structures',
        'spawn_overrides': {}, 'terrain_adaptation': 'none', 'start_pool': f'dune:{name}/start', 'size': 1,
        'start_height': {'absolute': start}, 'project_start_to_heightmap': 'WORLD_SURFACE_WG', 'max_distance_from_center': 80,
        'use_expansion_hack': False, 'dimension_padding': {'bottom': 0, 'top': 120}})
    w(f'worldgen/structure_set/{name}.json', {'structures': [{'structure': f'dune:{name}', 'weight': 1}], 'placement': {
        'type': 'dune_creatures:clear_of', 'spacing': spacing, 'separation': separation, 'salt': salt,
        'clear_of': [{'set': f'dune:{k}', 'chunks': 8 if k in CITIES else 7} for k in avoided] + [PYRAMID],
        'ground': {'radius': radius, 'max_rise': rise, 'min_y': -64,
                   'footprint': {'width': width, 'depth': depth, 'x1': 0, 'z1': 0, 'x2': width - 1, 'z2': depth - 1}}}})


def main():
    # the ring that was breached: the second length of its north side is dry, shut at both ends
    broken = [('dry',) + r[1:] if r == ('straight', 13, 0, 'none') else r for r in W.RING]
    assert broken != W.RING
    structlib.OUT = os.path.join(D, 'structure')
    structlib.T.save(W.ring(broken), 'qanat_barrier_ring_dry')
    # each set keeps clear of those before it, never the other way round: two sets may not ask each other
    avoided = sand_sets(set(PLACES))
    for name in PLACES:
        place(name, list(avoided))
        avoided.append(name)
    print('ok', len(avoided), 'sets on Arrakis')


if __name__ == '__main__':
    main()
