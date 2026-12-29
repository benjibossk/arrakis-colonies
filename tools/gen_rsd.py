"""Dar-es-Balat: the buried chamber that held what Leto II left, under the sands of Arrakis. Writes the template, its
worldgen and the small loot of its chest; the mission p5_balat looks for it (dune_rsd.js).
The template is centred on x = z = 0, y = 0 is the floor of the room, the first layer over the ground is y = GROUND.
The jigsaw block under the lectern is the start of the structure: the point the game gives for it is the room itself.
Run it after tools/gen_structures.py and tools/gen_wikiplaces.py, then tools/gen_arches.py.
Usage: python -X utf8 tools/gen_rsd.py [datapack root]"""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import nbtlib
import gen_wikiplaces as G, structlib

NAME = 'rsd_dar_es_balat'
GROUND = 13
BIOMES = ['erg', 'salt_flats']
AIR, M = 'minecraft:air', 'minecraft:'
TILE, SCORCH, DRIP, STONE = M + 'deepslate_tiles', 'create:cut_scorchia', 'create:cut_dripstone', M + 'smooth_sandstone'
COPPER = M + 'waxed_oxidized_cut_copper'
STRATA = {0: TILE, 1: TILE, 2: SCORCH, 3: TILE, 4: DRIP, 5: STONE, 6: STONE}
NICHES = [(x, z) for x in (-6, 6) for z in (-3, -1, 1, 3)]
# the wall of writings, five signs high and seven wide, read from the room: no language, only shapes
# (r: a stair on its foot, v: the same upside down, s: a low stroke, t: a high stroke, o: a dot, i: a post, .: bare)
WRITING = {4: 'rtovsio', 3: 'sivr.tv', 2: 'ovtsori'}
SIGNS = {'r': M + 'sandstone_stairs[facing=north,half=bottom,shape=straight,waterlogged=false]',
         'v': M + 'sandstone_stairs[facing=north,half=top,shape=straight,waterlogged=false]',
         's': M + 'cut_sandstone_slab[type=bottom,waterlogged=false]',
         't': M + 'cut_sandstone_slab[type=top,waterlogged=false]',
         'o': M + 'polished_blackstone_button[face=wall,facing=south,powered=false]',
         'i': M + 'sandstone_wall[east=none,north=none,south=none,up=true,waterlogged=false,west=none]'}


def inside(x, z):
    return abs(x) <= 5 and abs(z) <= 5 and abs(x) + abs(z) <= 8


def chamber(t):
    # floor, walls two thick and ceiling in one mass; the sand above rests on it
    t.fill(-7, 0, -7, 7, 6, 7, STONE)
    for y in range(0, 7):
        t.fill(-7, y, -7, 7, y, 7, STRATA[y])
    for x in range(-5, 6):
        for z in range(-5, 6):
            if not inside(x, z): continue
            r = max(abs(x), abs(z))
            t.set(x, 0, z, SCORCH if r in (2, 4) else TILE)
            t.fill(x, 1, z, x, 5, z, AIR)
    for x in (-3, 3):
        for z in (-3, 3):
            t.set(x, 1, z, COPPER)
            t.fill(x, 2, z, x, 4, z, 'create:dripstone_pillar[axis=y]')
            t.set(x, 5, z, COPPER)
    # the writings on the north wall: the plate is in the wall, the signs stand out of it
    t.fill(-4, 1, -6, 4, 5, -6, COPPER)
    t.fill(-3, 2, -6, 3, 4, -6, STONE)
    for y, row in WRITING.items():
        for x, c in zip(range(-3, 4), row):
            if c != '.' and inside(x, -5): t.set(x, y, -5, SIGNS[c])
    for x, z in NICHES:
        t.set(x, 2, z, M + f"chiseled_bookshelf[facing={'west' if x > 0 else 'east'},slot_0_occupied=false,slot_1_occupied=false,"
              'slot_2_occupied=false,slot_3_occupied=false,slot_4_occupied=false,slot_5_occupied=false]')
    t.set(0, 1, 0, M + 'lectern[facing=south,has_book=false,powered=false]')
    # a false skylight: white glass in the ceiling, a lamp behind it
    for x in range(-1, 2):
        for z in range(-1, 2):
            t.set(x, 6, z, M + 'white_stained_glass')
            t.set(x, 7, z, M + 'pearlescent_froglight[axis=y]')
    for x, z in ((0, 3), (0, -3), (3, 0), (-3, 0)):
        t.set(x, 5, z, M + 'soul_lantern[hanging=true,waterlogged=false]')
    # no dark corner, no monster: light blocks, which are not seen
    for x in (-4, -2, 0, 2, 4):
        for z in (-4, -2, 0, 2, 4):
            if inside(x, z) and t.b.get((x, 3, z)) == AIR: t.set(x, 3, z, M + 'light[level=12,waterlogged=false]')
    t.chest(-3, 1, -5, 'south', 'wpl_chamber')
    t.set(0, 0, 0, M + 'jigsaw[orientation=up_north]')


def shaft(t):
    # the ladder starts in the room, goes through the ceiling and up to the sand, its back on masonry all the way
    for y in range(1, GROUND + 1):
        t.set(0, y, 7, STONE if y > 6 else STRATA[y])
        t.set(0, y, 6, M + 'ladder[facing=north,waterlogged=false]')
    # over the ceiling the sand lies against it: masonry round the three other sides
    for y in range(7, GROUND):
        for x, z in ((-1, 6), (1, 6), (0, 5), (-1, 7), (1, 7), (-1, 5), (1, 5)):
            t.set(x, y, z, STONE if y % 3 else SCORCH)
    # the curb on the surface, open to the north: three rods on it show the way from far
    top = GROUND - 1
    for x in range(-2, 3):
        for z in range(4, 9):
            if (x, z) != (0, 6): t.set(x, top, z, M + 'cut_sandstone' if max(abs(x), abs(z - 6)) == 2 else STONE)
            for y in (GROUND, GROUND + 1, GROUND + 2):
                if (x, z) != (0, 6) and (x, y, z) not in t.b: t.set(x, y, z, AIR)
    t.set(0, GROUND, 7, M + 'sandstone_wall[east=none,north=none,south=none,up=true,waterlogged=false,west=none]')
    for x, z in ((-2, 4), (2, 4), (-2, 8), (2, 8), (-2, 6), (2, 6), (0, 8)):
        t.set(x, GROUND, z, M + 'sandstone_wall[east=none,north=none,south=none,up=true,waterlogged=false,west=none]')
    for x, z in ((-2, 8), (2, 8), (-2, 4)):
        t.set(x, GROUND + 1, z, M + 'lightning_rod[facing=up,powered=false,waterlogged=false]')


def build():
    t = structlib.T()
    chamber(t)
    shaft(t)
    t.mark(0, 1, 2, 'rsd_leto')
    return t


def jigsaw(path):
    """structlib writes no block entity of a jigsaw: it is added to the saved file."""
    f = nbtlib.load(path)
    pal = [str(p['Name']) for p in f['palette']]
    found = [b for b in f['blocks'] if pal[int(b['state'])] == M + 'jigsaw']
    assert len(found) == 1
    found[0]['nbt'] = nbtlib.Compound({k: nbtlib.String(v) for k, v in {'id': M + 'jigsaw', 'name': 'dune:rsd_heart', 'target': M + 'empty',
                                       'pool': M + 'empty', 'final_state': TILE, 'joint': 'rollable'}.items()})
    f.save(path)


def worldgen():
    mine = {f'dune:{b}' for b in BIOMES}
    w = G.w
    w(f'tags/worldgen/structure/{NAME}.json', {'values': [f'dune:{NAME}']})   # the mission looks it up
    w(f'tags/worldgen/biome/has_structure/{NAME}.json', {'values': sorted(mine)})
    w(f'worldgen/template_pool/{NAME}/start.json', {'fallback': M + 'empty', 'elements': [{'weight': 1, 'element': {
        'element_type': 'dune_creatures:sunk_pool_element', 'ground_level_delta': GROUND, 'location': f'dune:{NAME}',
        'processors': M + 'empty', 'projection': 'rigid'}}]})
    w(f'worldgen/structure/{NAME}.json', {'type': M + 'jigsaw', 'biomes': f'#dune:has_structure/{NAME}', 'step': 'surface_structures',
        'spawn_overrides': {}, 'terrain_adaptation': 'beard_thin', 'start_pool': f'dune:{NAME}/start', 'size': 1,
        'start_jigsaw_name': 'dune:rsd_heart', 'start_height': {'absolute': 0}, 'project_start_to_heightmap': 'WORLD_SURFACE_WG',
        'max_distance_from_center': 80, 'use_expansion_hack': False, 'dimension_padding': {'bottom': 0, 'top': 120}})
    avoided = G.sets_in(mine, {NAME})
    w(f'worldgen/structure_set/{NAME}.json', {'structures': [{'structure': f'dune:{NAME}', 'weight': 1}], 'placement': {
        'type': 'dune_creatures:clear_of', 'spacing': 32, 'separation': 12, 'salt': 51130,
        'clear_of': [{'set': f'dune:{k}', 'chunks': 8 if k in G.CITIES else 4} for k in avoided] + [G.PYRAMID],
        # the point of the set is the room itself (start jigsaw): the template goes 7 blocks round it, 8 on the side of the shaft
        'ground': {'radius': 8, 'max_rise': 4, 'min_y': -64, 'footprint': {'width': 1, 'depth': 1, 'x1': -7, 'z1': -7, 'x2': 8, 'z2': 8}}}})


def main():
    structlib.OUT = os.path.join(G.D, 'structure')
    build().save(NAME)
    jigsaw(f'{structlib.OUT}/{NAME}.nbt')
    worldgen()


if __name__ == '__main__':
    main()
