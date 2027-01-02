"""Worldgen files of our structures: structure, template_pool, structure_set and biome tags (the .nbt come from tools/place_*.py,
gen_places.py, gen_harvesters.py, gen_fremen_village.py). NPC markers inside them are replaced by NPCs by dune_camps.js.
Usage: python tools/gen_structures.py [datapack root]"""
import json, os, sys

D = f"{sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs'}/data/dune"

def w(p, o):
    os.makedirs(os.path.dirname(f'{D}/{p}'), exist_ok=True); json.dump(o, open(f'{D}/{p}', 'w', newline='\n'), indent=1)

S = [  # name, template, biomes, adaptation
    ('sietch', 'sietch', ['shield_wall', 'erg'], 'beard_box'),
    ('sietch_tabr', 'sietch_tabr', ['shield_wall', 'erg'], 'beard_box'),   # tools/place_tabr.py
    ('sietch_jacurutu', 'sietch_jacurutu', ['shield_wall', 'erg'], 'beard_box'),   # tools/place_jacurutu.py, quest e3_jacurutu
    ('tleilax_lab', 'tleilax_lab', ['salt_flats', 'erg', 'giedi_wastes'], 'beard_box'),   # tools/place_tleilax_lab.py
    ('smugglers_hollow', 'smugglers_hollow', ['shield_wall', 'erg'], 'none'),   # tools/place_smugglers_hollow.py: its own foot of scree, no square pad
    ('ecological_station', 'ecological_station_deep', ['shield_wall', 'erg'], 'beard_box'),
    ('harkonnen_fort', 'harkonnen_fort', ['deep_desert', 'salt_flats'], 'beard_thin'),
    ('harkonnen_outpost', ('harkonnen_bunker', 'harkonnen_watchtower'), ['deep_desert', 'erg', 'salt_flats'], 'beard_thin'),
    ('arrakeen', 'arrakeen', ['shield_wall'], 'beard_box'),
    ('carthag', 'carthag', ['shield_wall'], 'beard_box'),
    ('alia_temple', 'alia_temple', ['shield_wall', 'erg', 'deep_desert', 'salt_flats'], 'beard_box'),
    ('imperial_keep', 'imperial_keep', ['shield_wall', 'erg', 'deep_desert', 'salt_flats'], 'beard_box'),
    ('veterans_district', 'veterans_district', ['shield_wall', 'erg', 'deep_desert', 'salt_flats'], 'beard_box'),
    ('oath_field', 'oath_field', ['salt_flats', 'erg', 'deep_desert', 'shield_wall'], 'beard_box'),
    ('terraformer', 'terraformer', ['erg', 'deep_desert', 'salt_flats'], 'beard_box'),
    ('guild_house', 'guild_house', ['shield_wall', 'erg', 'salt_flats'], 'beard_box'),
    ('fremen_ruins', 'fremen_ruins', ['erg', 'deep_desert'], 'none'),   # brings its own rock, dug into the sand
    ('harvester_wreck', 'spice_harvester', ['deep_desert', 'erg'], 'beard_thin'),
    # whole harvesters at work, built by gen_harvesters.py
    ('harvester_harkonnen', ('harvester_harkonnen', 'harvester_carryall'), ['deep_desert', 'erg'], 'beard_thin'),
    ('harvester_smugglers', 'harvester_smugglers', ['deep_desert', 'erg'], 'beard_thin'),
    ('thopter_landing', ('thopter_atreides', 'thopter_harkonnen', 'thopter_smugglers'), ['deep_desert', 'erg'], 'beard_thin'),
    ('caladan_hamlet', 'caladan_hamlet', ['caladan_coast'], 'beard_thin'),
    ('caladan_keep', 'caladan_keep', ['caladan_coast', 'caladan_highlands', 'caladan_forest'], 'beard_thin'),
    ('giedi_outpost', ('harkonnen_bunker', 'harkonnen_watchtower'), ['giedi_industrial', 'giedi_wastes', 'giedi_crags'], 'beard_thin'),
    ('giedi_factory', 'giedi_factory', ['giedi_industrial', 'giedi_wastes'], 'beard_thin'),
    ('giedi_arena', 'giedi_arena', ['giedi_industrial', 'giedi_wastes'], 'beard_thin'),
    ('giedi_tram', 'giedi_tram', ['giedi_industrial', 'giedi_wastes'], 'beard_thin'),
    # the black domes of Barony, in pieces joined by jigsaw blocks (tools/place_giedi_domes.py)
    ('giedi_dome_large', 'giedi_dome_large_gate', ['giedi_industrial', 'giedi_wastes'], 'none'),
    ('giedi_dome_small', 'giedi_dome_small_gate', ['giedi_industrial', 'giedi_wastes'], 'none'),
    # the seats of the chiefs, village, town and capital (tools/colony_seats.py): the living villages find their places by these tags
    *[(f'seat_atreides_caladan_{n}', f'seat_atreides_caladan_{n}', ['caladan_coast'], 'beard_thin') for n in (1, 2, 3)],
    *[(f'seat_harkonnen_giedi_prime_{n}', f'seat_harkonnen_giedi_prime_{n}', ['giedi_industrial', 'giedi_wastes'], 'beard_thin') for n in (1, 2, 3)],
    ('kaitain_pavilion', 'kaitain_pavilion', ['kaitain_gardens', 'kaitain_parks', 'kaitain_meadows'], 'beard_thin'),
    ('kaitain_theatre', 'kaitain_theatre', ['kaitain_gardens', 'kaitain_parks', 'kaitain_meadows'], 'beard_thin'),
    ('kaitain_banquet', 'kaitain_banquet', ['kaitain_gardens', 'kaitain_parks', 'kaitain_meadows'], 'beard_thin'),
    ('salusa_parade', 'salusa_parade', ['salusa_barrens', 'salusa_ridges'], 'beard_thin'),
    ('salusa_prison', 'salusa_prison', ['salusa_barrens', 'salusa_scars', 'salusa_ridges'], 'beard_thin'),
    ('wallach_school', 'wallach_school', ['wallach_moors', 'wallach_cliffs', 'wallach_flats'], 'none'),   # tools/place_wallach.py: its own footing and cutting
    ('wallach_domes', 'wallach_domes', ['wallach_flats', 'wallach_moors'], 'none'),       # its own footing and cutting
    # trenches in the middle, the tower and the landing join their two ends; no adaptation, it would dig a moat around their own ground
    ('imperial_hutment', 'imperial_hutment', ['salt_flats', 'erg', 'deep_desert', 'shield_wall'], 'beard_box'),   # tools/place_emperor.py
    ('enfeil_battlefield', 'enfeil_trenches', ['enfeil_plain', 'enfeil_shore', 'enfeil_flats'], 'none'),
]
SOUGHT = ('guild_house', 'terraformer', 'fremen_ruins', 'sietch', 'ecological_station', 'harkonnen_fort', 'harvester_wreck', 'sietch_jacurutu', 'smugglers_hollow', 'tleilax_lab', 'rsd_dar_es_balat', 'imperial_hutment')   # looked up by the scripts (the Guild does not tell of Jacurutu)
JOINED = {'enfeil_battlefield': {'tower': 'enfeil_okimora', 'landing': 'enfeil_landing'}}   # further pools, named by the jigsaw blocks of the pieces
for k, pieces in (('large', ('mid', 'back', 'west', 'west_back', 'east', 'east_back', 'way', 'way_end')), ('small', ('back',))):
    JOINED[f'giedi_dome_{k}'] = {p: f'giedi_dome_{k}_{p}' for p in pieces}
# (depth of the jigsaw chain, max_distance_from_center) where 1 and 80 or 112 are too little; 128 is the limit without adaptation
REACH = {'giedi_dome_large': (3, 128)}
PREFERRED = {'enfeil_battlefield': ['dune:enfeil_plain']}   # looked for first; the other biomes of the place are allowed
CHIEFS = [x[0] for x in S if x[0].startswith('seat_')]   # five layers up to the paving, the ground of the street
# templates with layers under the ground that the game must not dig round: name -> ground_level_delta (dune_creatures:sunk_pool_element)
SUNK = {'ecological_station': 16, 'imperial_hutment': 5, **{k: 6 for k in CHIEFS}}    # the ray dome of tools/place_ray_dome.py; place_emperor.py DEEP + 1
GROUND = {'ecological_station': 0, 'imperial_hutment': 0, 'giedi_dome_large': -4, 'giedi_dome_small': -4, 'sietch_tabr': -8, 'sietch_jacurutu': -6, 'sietch': 0, 'fremen_ruins': -17, 'veterans_district': -2, 'wallach_domes': -17, 'terraformer': -2, 'guild_house': -2, 'kaitain_banquet': -2, 'enfeil_battlefield': -7, 'wallach_school': -17, 'smugglers_hollow': -11, **{k: 0 for k in CHIEFS}}   # height of the lowest layer over the block above the ground, -1 for one layer of floor
# All rings draw the same angle from the world seed: the temple, then the Keep of Muad'Dib, further out in one direction
RING = {'alia_temple': (20, 51019), 'imperial_keep': (36, 51020), 'veterans_district': (6, 51021), 'enfeil_battlefield': (6, 51018)}   # one per world
SITE = ('alia_temple', 'imperial_keep', 'veterans_district')   # of these, one site on level ground instead of a ring
# Arrakeen and Carthag, one per world too, but behind the Shield Wall only: a ring looks around one point and would miss that
# rare biome in most worlds, so our own placement (mods-src/dune-creatures) searches around the point where the ring stood.
# name: (distance, salt, {set to stay clear of: chunks}, (radius, max_rise, min_y)). Carthag keeps its distance from Arrakeen.
SEAT_RISE = 14
SEATS = {k: (d, salt, {'alia_temple': 8, 'imperial_keep': 8, 'veterans_district': 8, **more}, (46, SEAT_RISE, -64))
         for k, d, salt, more in (('arrakeen', 12, 51004, {}), ('carthag', 28, 51011, {'arrakeen': 16}))}
# Oath Field, one per world as the seats: it stays clear of them, none of them looks back at it. 12 chunks: two 96 wide
# places turned away from each other cannot touch. Rise 10: all 24 seeds of the site probe still find level ground.
SEATS['oath_field'] = (16, 51101, {k: 12 for k in ('arrakeen', 'carthag', 'alia_temple', 'imperial_keep', 'veterans_district')}, (46, 10, -64))
# The Emperor's camp, one per world as the field: it stays clear of the seats and of the field, none of them looks back.
SEATS['imperial_hutment'] = (16, 51102, {k: 12 for k in ('arrakeen', 'carthag', 'alia_temple', 'imperial_keep', 'veterans_district', 'oath_field')}, (46, 10, -64))
# Castle Caladan and its town, one per world, about 500 blocks from the landing field at 0, 0: "around" measures all the ground at that
# distance and takes the easiest (tools/town_sites.py). No rule on the ground: the town makes its own level (TownStructure).
# The boxes are seen from the corner of the start chunk, which is TOWN_AT in the plan of tools/gen_caladan_capital.py.
# around: from, to, ground of the town, then the spot /locate and the missions answer: the middle of the castle. keep_apart.py keeps every place off the ground.
SEATS['caladan_keep'] = (8, 51007, {}, None)
TOWN_AT = 110
AROUND = {'caladan_keep': (400, 600, (-TOWN_AT, -TOWN_AT, 223 - TOWN_AT, 223 - TOWN_AT), (82 - TOWN_AT, 43 - TOWN_AT))}
# name: (depth of the tiles, blocks of slope around the town, where a road leaves by a gate: x1, z1, x2, z2 in the plan)
TOWNS = {'caladan_keep': (8, 14, ((84, 224, 92, 237), (-14, 101, -1, 104), (224, 138, 237, 142)),
    ((70, 224, 106, 250), (-27, 85, -1, 121), (224, 122, 250, 158), (88, -9, 122, -1)))}                          # before the three gates, a crown clear of the verge, and round the rock of the secret way
CITIES = {'arrakeen': 8, 'carthag': 8, 'alia_temple': 8, 'imperial_keep': 8, 'veterans_district': 8, 'oath_field': 8, 'imperial_hutment': 8}
SMALL = {**CITIES, 'terraformer': 5, 'guild_house': 5, 'arrakis_sites': 5, 'fremen_ruins': 7, 'fremen_village': 6}
# Big places of a planet share one set: a set never puts two of its structures closer than its separation.
# name: ({structure: weight}, spacing, separation, salt, {set to stay clear of: chunks}, (radius, max_rise, min_y) of flat dry ground). Never let two sets avoid each other.
SETS = {
    'arrakis_sites': ({'sietch': 5, 'ecological_station': 5, 'harkonnen_fort': 3, 'harkonnen_outpost': 6}, 17, 9, 51001, {**CITIES, 'fremen_village': 7}, (28, 14, -64)),
    # 86 x 90 blocks, 17 deep: a rise of 14 under the whole of it keeps every wall in the sand
    'fremen_ruins': ({'fremen_ruins': 1}, 22, 10, 51076, {**CITIES, 'fremen_village': 7, 'arrakis_sites': 7}, (44, 14, -64)),
    'terraformer': ({'terraformer': 1}, 40, 18, 51023, {**CITIES, 'arrakis_sites': 7, 'fremen_ruins': 7, 'fremen_village': 7}, (30, 12, -64)),
    'sietch_tabr': ({'sietch_tabr': 1}, 48, 22, 51025, {**CITIES, 'arrakis_sites': 7, 'fremen_ruins': 7, 'fremen_village': 7, 'terraformer': 7, 'guild_house': 7}, (40, 14, -64)),
    'sietch_jacurutu': ({'sietch_jacurutu': 1}, 40, 18, 51026, {**CITIES, 'arrakis_sites': 7, 'fremen_ruins': 7, 'fremen_village': 7, 'terraformer': 7, 'guild_house': 7, 'sietch_tabr': 7}, (24, 14, -64)),
    'tleilax_lab': ({'tleilax_lab': 1}, 48, 22, 51027, {**CITIES, 'arrakis_sites': 7, 'fremen_ruins': 7, 'fremen_village': 7, 'terraformer': 7, 'guild_house': 7, 'sietch_tabr': 7, 'sietch_jacurutu': 7}, (20, 8, -64)),
    'smugglers_hollow': ({'smugglers_hollow': 1}, 56, 24, 51063, {**CITIES, 'arrakis_sites': 7, 'fremen_ruins': 7, 'fremen_village': 7, 'terraformer': 7, 'guild_house': 7, 'sietch_tabr': 7, 'sietch_jacurutu': 7, 'tleilax_lab': 7}, (28, 8, -64)),
    'guild_house': ({'guild_house': 1}, 44, 20, 51024, {**CITIES, 'arrakis_sites': 7, 'fremen_ruins': 7, 'fremen_village': 7, 'terraformer': 7}, (40, 12, -64)),
    'harvester_wreck': ({'harvester_wreck': 1}, 30, 13, 51003, SMALL, (16, 10, -64)),
    'harvester_harkonnen': ({'harvester_harkonnen': 1}, 32, 15, 51013, SMALL, (24, 10, -64)),
    'harvester_smugglers': ({'harvester_smugglers': 1}, 38, 17, 51014, SMALL, (20, 10, -64)),
    'thopter_landing': ({'thopter_landing': 1}, 28, 13, 51015, SMALL, (12, 8, -64)),
    'caladan_hamlet': ({'caladan_hamlet': 1}, 16, 7, 51006, {'caladan_keep': 6}, (20, 9, 64)),
    'giedi_sites': ({'giedi_factory': 3, 'giedi_arena': 2}, 24, 11, 51009, {}, (36, 14, -64)),
    'giedi_outpost': ({'giedi_outpost': 1}, 16, 7, 51008, {'giedi_sites': 6}, (10, 7, -64)),
    'giedi_tram': ({'giedi_tram': 1}, 30, 13, 51031, {'giedi_sites': 5, 'giedi_outpost': 3}, (32, 8, -64)),
    # about one large per 900 blocks and one small per 500, never on a place already there: the boxes keep the long way clear
    'giedi_dome_large': ({'giedi_dome_large': 1}, 24, 16, 51071,
                         {'giedi_sites': (1, (0, 0, 92, 92)), 'giedi_outpost': (1, (0, 0, 20, 20)), 'giedi_tram': (1, (0, 0, 62, 62))}, (48, 4, -64)),
    'giedi_dome_small': ({'giedi_dome_small': 1}, 22, 10, 51072,
                         {'giedi_sites': (1, (0, 0, 92, 92)), 'giedi_outpost': (1, (0, 0, 20, 20)), 'giedi_tram': (1, (0, 0, 62, 62)),
                          'giedi_dome_large': (1, (-23, -71, 71, 129))}, (24, 4, -64)),
    # a chief over a village more often than over a town, a capital now and then
    'caladan_seats': ({'seat_atreides_caladan_1': 5, 'seat_atreides_caladan_2': 3, 'seat_atreides_caladan_3': 1}, 28, 12, 51180, {'caladan_keep': 7, 'caladan_hamlet': 6}, (24, 9, 64)),
    'giedi_seats': ({'seat_harkonnen_giedi_prime_1': 5, 'seat_harkonnen_giedi_prime_2': 3, 'seat_harkonnen_giedi_prime_3': 1}, 28, 12, 51181,
                    {'giedi_sites': 8, 'giedi_outpost': 5, 'giedi_tram': 6, 'giedi_dome_large': (1, (-23, -71, 71, 129)), 'giedi_dome_small': (1, (0, -23, 46, 32))}, (24, 8, -64)),
    'kaitain_sites': ({'kaitain_pavilion': 3, 'kaitain_theatre': 2, 'kaitain_banquet': 2}, 24, 11, 51010, {}, (36, 14, 32)),
    'salusa_sites': ({'salusa_parade': 2, 'salusa_prison': 3}, 24, 11, 51016, {}, (32, 14, 58)),
    'wallach_school': ({'wallach_school': 1}, 26, 12, 51017, {}, (38, 14, 64)),
    'wallach_domes': ({'wallach_domes': 1}, 30, 13, 51022, {'wallach_school': 14}, (44, 12, 64)),
}
# The places seated by their real ground (ClearOfPlacement.Footprint): (width, depth of the template, then x1, z1, x2, z2 of the
# part that stands on it, as saved). It moves the sites of chunks not generated yet: for new sets, for the five seats,
# which moved anyway with the new relief of Arrakis, and for places seen to hang past the square checked (giedi, kaitain, salusa).
FOOTPRINT = {
    'giedi_dome_large': (48, 48, -23, -71, 71, 129),
    'giedi_dome_small': (47, 33, 0, -23, 46, 32),
    'wallach_school': (91, 96, 6, 6, 84, 79),
    'wallach_domes': (90, 115, 3, 6, 84, 98),
    'smugglers_hollow': (67, 54, 13, 5, 61, 45),
    'fremen_ruins': (86, 90, 0, 0, 85, 88),
    # one footprint per set, the largest of its places in each direction: whichever is drawn then stands on checked ground
    'giedi_sites': (93, 90, 0, 0, 92, 89),       # the arena (the factory is 63 x 51)
    'kaitain_sites': (89, 90, 0, 0, 88, 89),     # the pavilion (the banquet is 41 x 55, the theatre 49 x 49)
    'salusa_sites': (65, 57, 0, 0, 64, 56),      # the parade ground (the prison is 49 x 52)
    'arrakis_sites': (73, 71, 0, 0, 72, 70),     # the ray dome east of the station, and the sietch in depth
    'caladan_seats': (45, 47, 0, 0, 44, 46),
    'giedi_seats': (45, 47, 0, 0, 44, 46),
    # the five seats: measured round the corner of their chunk before, so half of a city could hang over a cliff on its pad
    'arrakeen': (91, 91, 0, 0, 90, 90),
    'carthag': (90, 87, 0, 0, 89, 86),
    'alia_temple': (89, 93, 0, 0, 88, 92),
    'imperial_keep': (86, 96, 0, 0, 85, 95),
    'veterans_district': (67, 84, 0, 0, 66, 83),
    'oath_field': (93, 96, 0, 0, 92, 95),
    'imperial_hutment': (93, 93, 0, 0, 92, 92),
}
# The Cursed Pyramid of Cataclysm stands on the same sands. The five seats are in its own avoid tag; every other place of Arrakis
# avoids it instead: the tag may not name a set that avoids the pyramid, or the two would ask each other forever.
PYRAMID = {'cataclysm:cursed_pyramid': 10}
def level(ground, foot):
    r, rise, low = ground
    return {'radius': r, 'max_rise': rise, 'min_y': low, **({'footprint': dict(zip(('width', 'depth', 'x1', 'z1', 'x2', 'z2'), foot))} if foot else {})}
def zone(k, n):
    # (chunks, box) for a place far longer than wide: refused only where that box of the other set comes near our footprint
    n, box = n if isinstance(n, tuple) else (n, None)
    return {'set': k if ':' in k else f'dune:{k}', 'chunks': n, **({'box': list(box)} if box else {})}
def spread(sp, sep, salt, clear, ground, foot=None):
    # our own placement (mods-src/dune-creatures): the vanilla one can stay clear of a single set only, and builds on any slope
    return {'type': 'dune_creatures:clear_of', 'spacing': sp, 'separation': sep, 'salt': salt, **({'clear_of': [zone(k, n) for k, n in clear.items()]} if clear else {}),
            'ground': level(ground, foot)}
# Open ground too wide to light: no monster is born there at night.
QUIET = {'oath_field', 'imperial_hutment'}
for name, tpl, biomes, adapt in S:
    if name in TOWNS:                                                                                     # its pools and tiles come from tools/gen_caladan_capital.py --out
        depth, margin, roads, clear = TOWNS[name]
        w(f'tags/worldgen/structure/{name}.json', {'values': [f'dune:{name}']})
        w(f'tags/worldgen/biome/has_structure/{name}.json', {'values': [f'dune:{b}' for b in biomes]})
        w(f'worldgen/structure/{name}.json', {'type': 'dune_creatures:town', 'biomes': f'#dune:has_structure/{name}', 'step': 'surface_structures',
            'spawn_overrides': {'monster': {'bounding_box': 'full', 'spawns': []}}, 'terrain_adaptation': 'none', 'start_pool': 'dune:caladan_capital/start', 'size': depth,
            'max_distance_from_center': 128, 'area': list(AROUND[name][2]), 'margin': margin, 'roads': [[q - TOWN_AT for q in r] for r in roads], 'clear': [[q - TOWN_AT for q in r] for r in clear]})
        continue
    if name in RING or name in SOUGHT or name in CHIEFS or name == 'giedi_factory': w(f'tags/worldgen/structure/{name}.json', {'values': [f'dune:{name}']})  # looked up by the scripts
    w(f'tags/worldgen/biome/has_structure/{name}.json', {'values': [f'dune:{b}' for b in biomes]})
    w(f'worldgen/template_pool/{name}/start.json', {'fallback': 'minecraft:empty', 'elements': [{'weight': 1, 'element': {
        **({'element_type': 'dune_creatures:sunk_pool_element', 'ground_level_delta': SUNK[name]} if name in SUNK else {'element_type': 'minecraft:single_pool_element'}),
        'location': f'dune:{k}', 'processors': 'minecraft:empty', 'projection': 'rigid'}}
        for k in ([tpl] if isinstance(tpl, str) else tpl)]})
    for k, piece in JOINED.get(name, {}).items():
        w(f'worldgen/template_pool/{name}/{k}.json', {'fallback': 'minecraft:empty', 'elements': [{'weight': 1, 'element': {
            'element_type': 'minecraft:single_pool_element', 'location': f'dune:{piece}', 'processors': 'minecraft:empty', 'projection': 'rigid'}}]})
    # Nothing with its roof above y=200: some mesas reach the build limit, which cut buildings flat, far out of reach on foot.
    # The places of a ring are exempt: each is unique, a refused site would leave the world without it.
    low = {'dimension_padding': {'bottom': 0, 'top': 120}} if name not in RING and name not in SEATS else {}
    w(f'worldgen/structure/{name}.json', {'type': 'minecraft:jigsaw', 'biomes': f'#dune:has_structure/{name}', 'step': 'surface_structures',
        'spawn_overrides': {'monster': {'bounding_box': 'full', 'spawns': []}} if name in QUIET else {}, 'terrain_adaptation': adapt, 'start_pool': f'dune:{name}/start', 'size': REACH.get(name, (1,))[0],
        'start_height': {'absolute': GROUND.get(name, -1)}, 'project_start_to_heightmap': 'WORLD_SURFACE_WG',
        'max_distance_from_center': REACH.get(name, (0, 112 if name in JOINED else 80))[1], 'use_expansion_hack': False, **low})
    if name in SITE:
        w(f'worldgen/structure_set/{name}.json', {'structures': [{'structure': f'dune:{name}', 'weight': 1}], 'placement': {'type': 'dune_creatures:one_site',
            'distance': RING[name][0], 'salt': RING[name][1], 'ground': level((46, SEAT_RISE, -64), FOOTPRINT[name])}})
    elif name in RING:
        w(f'worldgen/structure_set/{name}.json', {'structures': [{'structure': f'dune:{name}', 'weight': 1}], 'placement': {'type': 'minecraft:concentric_rings',
            'distance': RING[name][0], 'spread': 1, 'count': 1, 'preferred_biomes': PREFERRED.get(name, f'#dune:has_structure/{name}'), 'salt': RING[name][1]}})
for name, (distance, salt, clear, ground) in SEATS.items():
    w(f'worldgen/structure_set/{name}.json', {'structures': [{'structure': f'dune:{name}', 'weight': 1}], 'placement': {'type': 'dune_creatures:one_site',
        'distance': distance, 'salt': salt, 'clear_of': [{'set': f'dune:{k}', 'chunks': n} for k, n in clear.items()], **({'ground': level(ground, FOOTPRINT[name])} if ground else {}),
        **({'around': dict(zip(('from', 'to', 'area', 'middle'), AROUND[name]))} if name in AROUND else {})}})
for name, (who, sp, sep, salt, clear, ground) in SETS.items():
    w(f'worldgen/structure_set/{name}.json', {'structures': [{'structure': f'dune:{k}', 'weight': n} for k, n in who.items()], 'placement': spread(sp, sep, salt, {**clear, **PYRAMID} if 'arrakeen' in clear else clear, ground, FOOTPRINT.get(name))})
assert sorted([k for v in SETS.values() for k in v[0]] + list(RING) + list(SEATS)) == sorted(x[0] for x in S), 'every structure needs one set'
print('ok')
