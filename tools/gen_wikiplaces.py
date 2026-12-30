"""Puts into the world what was built and never placed: the cistern of a sietch and the qanat ring
(tools/place_waterworks.py) and the slice of troop carrier (tools/gen_block_hulls.py), plus one more ring with a broken
length, made of the same parts, and the five places of the books (tools/place_wikiplaces.py). Writes their worldgen and
the small loot of their chests. Run it after tools/gen_structures.py and tools/place_wikiplaces.py, then tools/gen_arches.py.
Usage: python -X utf8 tools/gen_wikiplaces.py [datapack root]"""
import glob, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import nbtlib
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


def sets_in(biomes, mine):
    """Every set of ours that can stand in one of these biomes, but those not written yet and the arches (which avoid everything)."""
    out = []
    for f in sorted(glob.glob(f'{D}/worldgen/structure_set/*.json')):
        key = os.path.basename(f)[:-5]
        if key in mine or key in ('rock_arches', 'rsd_dar_es_balat', 'rbr_bridge'): continue   # they avoid them (gen_rsd.py, place_rbr.py)
        for s in json.load(open(f, encoding='utf8'))['structures']:
            tag = read(f"worldgen/structure/{s['structure'].split(':')[1]}.json")['biomes']
            name = tag.split(':')[1]   # has_structure/x
            if biomes & set(read(f'tags/worldgen/biome/{name}.json')['values']): out.append(key); break
    return out


# name: (templates with their weights, biomes, how far under the ground it goes, placement, (radius, max rise),
#        (width, depth) of the templates, terrain adaptation). Placement: ('one', distance, salt) is one place per world,
#        ('many', spacing, separation, salt) a rare place. In the order written: each keeps clear of those before it.
#        How far under: with 'none', the start height, the first layer over the ground being 1 - start. With a beard, the
#        first layer over the ground itself (SunkPoolElement of the mod: without it the game digs a pit round the rest).
PLACES = {
    # the two audiences and the bridge: the same aim as the temple of Alia, but the nearest clear ground beside it
    'onn_square': ({'wpl_onn_square': 1}, ['shield_wall', 'erg'], 5, ('one', 20, 51094), (40, 8), (47, 80), 'beard_thin'),
    'skull_tomb': ({'wpl_skull_tomb': 1}, ['shield_wall'], 3, ('one', 24, 51095), (10, 4), (19, 19), 'beard_thin'),
    'gammu_keep': ({'wpl_gammu_keep': 1}, ['giedi_industrial', 'giedi_wastes'], 8, ('one', 16, 51096), (24, 8), (45, 45), 'beard_thin'),
    'desert_watch': ({'wpl_desert_watch': 1}, ['wallach_moors', 'wallach_cliffs', 'wallach_flats'], 3, ('many', 48, 24, 51097), (13, 4), (26, 26), 'beard_thin'),
    # the floor round the basin is the ground: seven layers of basin under it. No adaptation: a beard would dig the sand
    # away down to the bed of the basin
    'sietch_cistern': ({'wpl_cistern': 1}, ['shield_wall', 'erg'], -7, ('many', 44, 20, 51091), (20, 3), (31, 34), 'none'),
    # the canal and its bed are under the feet, the lips stand one block out of the sand
    'qanat_ring': ({'qanat_barrier_ring': 2, 'qanat_barrier_ring_dry': 1}, ['erg', 'deep_desert', 'salt_flats'], -2, ('many', 40, 18, 51092), (18, 2), (26, 26), 'none'),
    # the foot of the ramp is the first step over the sand
    'troop_carrier': ({'wpl_troop_carrier': 1}, ['deep_desert', 'salt_flats'], 1, ('many', 64, 28, 51093), (20, 4), (27, 29), 'none'),
    # hidden: only the curb of its dry cistern shows
    'no_chamber': ({'wpl_no_chamber': 1}, ['erg', 'shield_wall'], -12, ('many', 48, 22, 51098), (10, 2), (20, 20), 'none'),
}

SPICE, SOLARI = 'dunemm:spice', 'dune:solari'
# chest loot: (rolls low, high), then (item, weight, count low, high)
LOOT = {
    'wpl_gammu': ((2, 4), ((SOLARI, 4, 2, 6), (SPICE, 2, 1, 2), ('minecraft:iron_ingot', 3, 1, 4), ('minecraft:paper', 3, 2, 5), ('minecraft:bread', 3, 2, 4))),
    'wpl_watch': ((2, 4), ((SOLARI, 2, 1, 4), ('minecraft:dried_kelp', 3, 2, 6), ('minecraft:paper', 3, 2, 5), ('minecraft:string', 2, 2, 5), ('minecraft:glass_bottle', 2, 1, 3))),
    'wpl_chamber': ((3, 5), ((SOLARI, 3, 4, 10), (SPICE, 3, 2, 4), ('minecraft:book', 2, 1, 3), ('minecraft:dried_kelp', 2, 3, 8))),
    'wpl_cistern': ((2, 3), (('minecraft:glass_bottle', 3, 2, 4), ('minecraft:bucket', 2, 1, 1), ('minecraft:dried_kelp', 3, 2, 6), (SPICE, 1, 1, 2))),
    'wpl_carrier': ((2, 4), (('create:andesite_alloy', 3, 2, 6), ('minecraft:iron_ingot', 3, 1, 4), (SOLARI, 2, 1, 4), ('minecraft:string', 2, 2, 4), ('minecraft:bread', 2, 1, 3))),
}


def loot():
    for name, ((lo, hi), entries) in LOOT.items():
        w(f'loot_table/chests/{name}.json', {'type': 'minecraft:chest', 'pools': [{
            'rolls': {'type': 'minecraft:uniform', 'min': lo, 'max': hi}, 'entries': [{
                'type': 'minecraft:item', 'name': item, 'weight': weight, 'functions': [{'function': 'minecraft:set_count',
                'count': {'type': 'minecraft:uniform', 'min': a, 'max': b}}]} for item, weight, a, b in entries]}]})


OPEN = (None, 'minecraft:air', 'minecraft:structure_void')


def carrier_chest():
    """The slice of troop carrier with one chest on its lowest deck, inside the hull and against a wall."""
    f = nbtlib.load(f'{D}/structure/block_troop_carrier.nbt')
    pal = [str(p['Name']) for p in f['palette']]
    at = {tuple(int(v) for v in b['pos']): pal[int(b['state'])] for b in f['blocks']}
    size = [int(v) for v in f['size']]
    solid = lambda p: at.get(p) not in OPEN
    def spot(x, y, z):
        if solid((x, y, z)) or solid((x, y + 1, z)) or not solid((x, y - 1, z)): return None
        if not any(solid((x, h, z)) for h in range(y + 2, y + 12)): return None           # a roof
        ways = (('west', -1, 0), ('east', 1, 0), ('north', 0, -1), ('south', 0, 1))
        if not all(any(solid((x + a * k, y, z + b * k)) for k in range(1, 14)) for _, a, b in ways): return None
        for f_, a, b in ways:     # back to a wall, the face to a free cell
            if solid((x + a, y, z + b)) and not solid((x - a, y, z - b)):
                return {'west': 'east', 'east': 'west', 'north': 'south', 'south': 'north'}[f_]
    for p in ((x, y, z) for y in range(1, size[1]) for x in range(size[0]) for z in range(size[2])):
        facing = spot(*p)
        if facing: break
    else: raise SystemExit('no place for a chest in the carrier')
    C = nbtlib.Compound
    state = len(f['palette'])
    f['palette'].append(C({'Name': nbtlib.String('minecraft:chest'), 'Properties': C({'facing': nbtlib.String(facing)})}))
    for b in [b for b in f['blocks'] if tuple(int(v) for v in b['pos']) == p]: f['blocks'].remove(b)
    f['blocks'].append(C({'nbt': C({'LootTable': nbtlib.String('dune:chests/wpl_carrier')}),
                          'pos': nbtlib.List[nbtlib.Int]([nbtlib.Int(v) for v in p]), 'state': nbtlib.Int(state)}))
    f.save(f'{D}/structure/wpl_troop_carrier.nbt')
    return p


def place(name, avoided):
    templates, biomes, start, kind, (radius, rise), (width, depth), adapt = PLACES[name]
    sunk = adapt != 'none'
    kind_of = {'element_type': 'dune_creatures:sunk_pool_element', 'ground_level_delta': start} if sunk else {'element_type': 'minecraft:single_pool_element'}
    w(f'tags/worldgen/structure/{name}.json', {'values': [f'dune:{name}']})
    w(f'tags/worldgen/biome/has_structure/{name}.json', {'values': [f'dune:{b}' for b in biomes]})
    w(f'worldgen/template_pool/{name}/start.json', {'fallback': 'minecraft:empty', 'elements': [{'weight': n, 'element': {
        **kind_of, 'location': f'dune:{t}', 'processors': 'minecraft:empty', 'projection': 'rigid'}}
        for t, n in templates.items()]})
    w(f'worldgen/structure/{name}.json', {'type': 'minecraft:jigsaw', 'biomes': f'#dune:has_structure/{name}', 'step': 'surface_structures',
        'spawn_overrides': {}, 'terrain_adaptation': adapt, 'start_pool': f'dune:{name}/start', 'size': 1,
        'start_height': {'absolute': 0 if sunk else start}, 'project_start_to_heightmap': 'WORLD_SURFACE_WG', 'max_distance_from_center': 80,
        'use_expansion_hack': False, 'dimension_padding': {'bottom': 0, 'top': 120}})
    head = ({'type': 'dune_creatures:one_site', 'distance': kind[1], 'salt': kind[2]} if kind[0] == 'one' else
            {'type': 'dune_creatures:clear_of', 'spacing': kind[1], 'separation': kind[2], 'salt': kind[3]})
    w(f'worldgen/structure_set/{name}.json', {'structures': [{'structure': f'dune:{name}', 'weight': 1}], 'placement': {
        **head,
        'clear_of': [{'set': f'dune:{k}', 'chunks': 8 if k in CITIES else 7} for k in avoided] + [PYRAMID],
        'ground': {'radius': radius, 'max_rise': rise, 'min_y': -64,
                   'footprint': {'width': width, 'depth': depth, 'x1': 0, 'z1': 0, 'x2': width - 1, 'z2': depth - 1}}}})


def main():
    # the ring that was breached: the second length of its north side is dry, shut at both ends
    broken = [('dry',) + r[1:] if r == ('straight', 13, 0, 'none') else r for r in W.RING]
    assert broken != W.RING
    structlib.OUT = os.path.join(D, 'structure')
    structlib.T.save(W.ring(broken), 'qanat_barrier_ring_dry')
    # the cistern and the carrier each get a small chest (copies: the parts they are made of are left as they are)
    cistern = W.cistern()
    cistern.chest(1, 8, 7, 'east', 'wpl_cistern')
    cistern.save('wpl_cistern')
    carrier_chest()
    loot()
    # each set keeps clear of those before it, never the other way round: two sets may not ask each other
    done = set()
    for name in PLACES:
        mine = {f'dune:{b}' for b in PLACES[name][1]}
        place(name, sets_in(mine, set(PLACES) - done))
        done.add(name)
    print('ok', len(PLACES), 'places')


if __name__ == '__main__':
    main()
