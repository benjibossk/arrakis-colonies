"""Structures de worldgen d'Arrakis : sietch Fremen, forteresse Harkonnen, épave de moissonneuse.
Écrit les templates .nbt + structure / template_pool / structure_set / tags de biomes dans le datapack.
Les PNJ sont posés en entités minecraft:marker (Tags dune_spawn + faction) ; dune_camps.js les remplace par des PNJ.
Usage : python gen_structures.py <datapack_root>"""
import json, os, sys, random
from nbtlib import File, Compound, List, Int, String, Double

root = sys.argv[1] if len(sys.argv) > 1 else 'datapacks/arrakis'
D = f'{root}/data/dune'
rnd = random.Random(7)

class T:
    def __init__(s): s.b = {}; s.ent = []; s.nbt = {}
    def chest(s, x, y, z, facing, loot): s.b[(x, y, z)] = f'minecraft:chest[facing={facing}]'; s.nbt[(x, y, z)] = loot
    def banner(s, x, y, z, maison, rot=0): s.b[(x, y, z)] = f'minecraft:white_banner[rotation={rot}]'; s.nbt[(x, y, z)] = '#' + maison
    def set(s, x, y, z, st): s.b[(x, y, z)] = st
    def fill(s, x1, y1, z1, x2, y2, z2, st, hollow=False):
        for x in range(min(x1, x2), max(x1, x2) + 1):
            for y in range(min(y1, y2), max(y1, y2) + 1):
                for z in range(min(z1, z2), max(z1, z2) + 1):
                    edge = x in (x1, x2) or y in (y1, y2) or z in (z1, z2)
                    s.b[(x, y, z)] = st if (edge or not hollow) else 'minecraft:air'
    def mark(s, x, y, z, *tags): s.ent.append((x, y, z, tags))
    def save(s, name):
        mn = [min(k[i] for k in s.b) for i in range(3)]; mx = [max(k[i] for k in s.b) for i in range(3)]
        pal, idx, blocks = [], {}, []
        for (x, y, z), st in sorted(s.b.items()):
            if st not in idx:
                nm, _, pr = st.partition('[')
                c = {'Name': String(nm)}
                if pr: c['Properties'] = Compound({k: String(v) for k, v in (kv.split('=') for kv in pr[:-1].split(','))})
                idx[st] = len(pal); pal.append(Compound(c))
            v = s.nbt.get((x, y, z))
            bc = None if not v else {'LootTable': String('dune:chests/' + v)} if v[0] != '#' else {'id': String('minecraft:banner'), 'patterns': List[Compound]([Compound({'color': String('white'), 'pattern': String(f'dune:maison_{v[1:]}_toile')})])}
            blocks.append(Compound({**({'nbt': Compound(bc)} if bc else {}), 'pos': List[Int]([Int(x - mn[0]), Int(y - mn[1]), Int(z - mn[2])]), 'state': Int(idx[st])}))
        ents = []
        for x, y, z, tags in s.ent:
            p = [x - mn[0], y - mn[1], z - mn[2]]
            ents.append(Compound({'pos': List[Double]([Double(p[0] + .5), Double(p[1]), Double(p[2] + .5)]),
                                  'blockPos': List[Int]([Int(v) for v in p]),
                                  'nbt': Compound({'id': String('minecraft:marker'), 'Tags': List[String]([String('dune_spawn')] + [String(t) for t in tags])})}))
        os.makedirs(f'{D}/structure', exist_ok=True)
        File({'DataVersion': Int(3955), 'size': List[Int]([Int(mx[i] - mn[i] + 1) for i in range(3)]), 'palette': List[Compound](pal),
              'blocks': List[Compound](blocks), 'entities': List[Compound](ents)}, gzipped=True).save(f'{D}/structure/{name}.nbt')
        print(name, len(blocks), 'blocs', len(ents), 'PNJ', [mx[i] - mn[i] + 1 for i in range(3)])

A = 'minecraft:air'

# ---------- Sietch Fremen : butte rocheuse creusée, entrée cachée, salle commune ----------
def sietch():
    t = T(); R = 13
    rocks = ['minecraft:smooth_red_sandstone', 'minecraft:red_sandstone', 'minecraft:terracotta', 'minecraft:orange_terracotta']
    for x in range(-R, R + 1):
        for z in range(-R, R + 1):
            d = (x * x + z * z) ** .5
            if d > R: continue
            h = int(14 * (1 - (d / R) ** 2) + rnd.randint(0, 2)) if d < R - .5 else 1
            for y in range(-3, h + 1): t.set(x, y, z, rnd.choice(rocks) if y > 0 else 'minecraft:red_sandstone')
    # grande salle
    t.fill(-8, 0, -8, 8, 6, 8, A)
    t.fill(-8, -1, -8, 8, -1, 8, 'minecraft:smooth_sandstone')
    # couloir d'entrée en chicane (sud)
    t.fill(-1, 0, 8, 1, 3, 11, A); t.fill(1, 0, 11, 6, 3, 13, A)
    t.fill(-1, 0, 9, -1, 3, 9, 'minecraft:spruce_trapdoor[facing=east,half=bottom,open=true]')  # rideau
    # citerne fermée (eau cachée, couverte de vitre)
    t.fill(-3, -3, -3, 3, -1, 3, 'minecraft:smooth_sandstone'); t.fill(-2, -2, -2, 2, -1, 2, 'minecraft:water')
    t.fill(-2, -1, -2, 2, -1, 2, 'minecraft:cyan_stained_glass')
    t.set(0, 0, 0, 'minecraft:water_cauldron[level=3]')
    # alcôves de couchage
    for x in (-7, -4, 4, 7):
        t.set(x, 0, -7, 'minecraft:brown_bed[facing=south,part=head]'); t.set(x, 0, -6, 'minecraft:brown_bed[facing=south,part=foot]')
    # éclairage, tapis, stocks
    for x, z in [(-7, 0), (7, 0), (0, 7), (0, -7), (-6, -6), (6, 6), (-6, 6), (6, -6)]: t.set(x, 5, z, 'minecraft:lantern[hanging=true]')
    t.fill(-5, 6, -5, 5, 6, 5, 'minecraft:red_sandstone')
    for x in range(-5, 6):
        for z in range(-5, 6):
            if (x, z) != (0, 0) and abs(x) + abs(z) < 7: t.set(x, -1, z, rnd.choice(['minecraft:orange_wool', 'minecraft:brown_wool', 'minecraft:smooth_sandstone']))
    for x, z in [(-7, 4), (-7, 5), (7, 4)]: t.set(x, 0, z, 'minecraft:barrel[facing=up]')
    t.chest(7, 0, 5, 'west', 'sietch'); t.chest(-7, 0, -3, 'east', 'sietch')
    t.set(-7, 0, 2, 'minecraft:crafting_table'); t.set(7, 0, -3, 'minecraft:smithing_table'); t.set(7, 0, -2, 'minecraft:loom')
    t.banner(0, 0, -7, 'fremen')
    for i, (x, z) in enumerate([(-4, 2), (4, 2), (-3, -4), (3, -4), (0, 4)]): t.mark(x, 0, z, 'fremen', 'fremen_chef' if i == 0 else 'fremen_g')
    t.save('sietch'); return t

# ---------- Forteresse Harkonnen : enceinte noire, tours, caserne, silo d'épice ----------
def fort():
    t = T(); W = 14
    t.fill(-W, -1, -W, W, -1, W, 'minecraft:polished_blackstone')
    t.fill(-W, -3, -W, W, -2, W, 'minecraft:stone')
    t.fill(-W, 0, -W, W, 4, W, 'minecraft:blackstone_bricks', hollow=True)
    t.fill(-W, 5, -W, W, 5, W, A)
    for x in range(-W, W + 1, 2):
        for z in (-W, W): t.set(x, 5, z, 'minecraft:polished_blackstone_brick_wall')
    for z in range(-W, W + 1, 2):
        for x in (-W, W): t.set(x, 5, z, 'minecraft:polished_blackstone_brick_wall')
    t.fill(-W + 1, 0, -W + 1, W - 1, 4, W - 1, A)
    t.fill(-2, 0, W, 2, 3, W, 'minecraft:iron_bars')  # herse
    t.fill(-1, 0, W, 1, 2, W, A)
    for sx in (-W, W):
        for sz in (-W, W):  # tours d'angle
            t.fill(sx - 2, 0, sz - 2, sx + 2, 9, sz + 2, 'minecraft:deepslate_bricks', hollow=True)
            t.fill(sx - 1, 1, sz - 1, sx + 1, 8, sz + 1, A)
            t.fill(sx - 2, 9, sz - 2, sx + 2, 9, sz + 2, 'minecraft:polished_blackstone')
            t.banner(sx, 10, sz, 'harkonnen'); t.set(sx + 2, 10, sz + 2, 'minecraft:lantern')
            t.mark(sx, 10, sz - 1, 'harkonnen', 'harkonnen_g')
    # caserne
    t.fill(-11, 0, -11, -2, 5, -4, 'minecraft:gray_concrete', hollow=True); t.fill(-11, 5, -11, -2, 5, -4, 'minecraft:red_concrete')
    t.fill(-7, 0, -4, -6, 2, -4, A)
    for x in range(-10, -2, 2):
        t.set(x, 1, -10, 'minecraft:red_bed[facing=south,part=head]'); t.set(x, 1, -9, 'minecraft:red_bed[facing=south,part=foot]')
    t.chest(-10, 1, -5, 'east', 'harkonnen'); t.set(-3, 3, -7, 'minecraft:redstone_lamp[lit=true]')
    # silo d'épice
    for y in range(0, 9):
        for x in range(-3, 4):
            for z in range(-3, 4):
                d = x * x + z * z
                if 6 <= d <= 10: t.set(x + 7, y, z - 7, 'minecraft:orange_terracotta' if y % 3 else 'minecraft:iron_block')
    t.fill(5, 0, -9, 9, 0, -5, 'minecraft:orange_concrete_powder'); t.chest(7, 1, -7, 'north', 'harkonnen_epice')
    # QG du capitaine
    t.fill(2, 0, 3, 11, 6, 11, 'minecraft:blackstone_bricks', hollow=True); t.fill(6, 0, 3, 7, 2, 3, A)
    t.chest(10, 1, 10, 'west', 'harkonnen_capitaine'); t.set(4, 1, 10, 'minecraft:lectern'); t.set(6, 5, 7, 'minecraft:lantern[hanging=true]')
    t.fill(-11, 0, 3, -3, 0, 11, 'minecraft:gray_concrete')  # aire de pose ornithoptère
    t.fill(-7, 0, 7, -7, 0, 7, 'minecraft:red_concrete'); [t.set(x, 1, z, 'minecraft:lantern') for x, z in [(-11, 3), (-3, 3), (-11, 11), (-3, 11)]]
    for x, z in [(-6, -2), (0, -1), (3, 1), (-2, 6), (0, 12)]: t.mark(x, 0, z, 'harkonnen', 'harkonnen_g')
    t.mark(8, 1, 8, 'harkonnen', 'harkonnen_capitaine')
    t.save('harkonnen_fort'); return t

sietch(); fort()

# ---------- worldgen ----------
def w(p, o):
    os.makedirs(os.path.dirname(f'{D}/{p}'), exist_ok=True); json.dump(o, open(f'{D}/{p}', 'w'), indent=1)

S = [  # nom, template, biomes, espacement, séparation, sel, adaptation
    ('sietch', 'sietch', ['shield_wall', 'erg'], 28, 12, 51001, 'beard_box'),
    ('harkonnen_fort', 'harkonnen_fort', ['deep_desert', 'salt_flats'], 34, 14, 51002, 'beard_thin'),
    ('harvester_wreck', 'spice_harvester', ['deep_desert', 'erg'], 22, 8, 51003, 'beard_thin'),
]
for name, tpl, biomes, sp, sep, salt, adapt in S:
    w(f'tags/worldgen/biome/has_structure/{name}.json', {'values': [f'dune:{b}' for b in biomes]})
    w(f'worldgen/template_pool/{name}/start.json', {'fallback': 'minecraft:empty', 'elements': [{'weight': 1, 'element': {
        'element_type': 'minecraft:single_pool_element', 'location': f'dune:{tpl}', 'processors': 'minecraft:empty', 'projection': 'rigid'}}]})
    w(f'worldgen/structure/{name}.json', {'type': 'minecraft:jigsaw', 'biomes': f'#dune:has_structure/{name}', 'step': 'surface_structures',
        'spawn_overrides': {}, 'terrain_adaptation': adapt, 'start_pool': f'dune:{name}/start', 'size': 1,
        'start_height': {'absolute': -1 if name != 'sietch' else 0}, 'project_start_to_heightmap': 'WORLD_SURFACE_WG',
        'max_distance_from_center': 80, 'use_expansion_hack': False})
    w(f'worldgen/structure_set/{name}.json', {'structures': [{'structure': f'dune:{name}', 'weight': 1}],
        'placement': {'type': 'minecraft:random_spread', 'spacing': sp, 'separation': sep, 'salt': salt}})
print('ok')

# ---------- tables de butin ----------
def it(i, w, a, b): return {'type': 'minecraft:item', 'name': i, 'weight': w, 'functions': [{'function': 'minecraft:set_count', 'count': {'type': 'minecraft:uniform', 'min': a, 'max': b}}]}
LOOTS = {
    'sietch': [it('dunemm:spice', 4, 2, 8), it('minecraft:dried_kelp', 3, 3, 10), it('dune:solari', 2, 3, 12), it('minecraft:string', 2, 2, 6),
               it('minecraft:leather', 2, 1, 4), it('minecraft:potion', 1, 1, 2), it('minecraft:iron_ingot', 1, 1, 3)],
    'harkonnen': [it('dune:solari', 4, 5, 20), it('minecraft:bread', 3, 2, 6), it('minecraft:iron_ingot', 3, 2, 6), it('minecraft:gunpowder', 2, 2, 8),
                  it('minecraft:copper_ingot', 2, 2, 8), it('minecraft:redstone', 1, 2, 6)],
    'harkonnen_epice': [it('dunemm:spice', 6, 8, 24), it('dune:solari', 2, 10, 30)],
    'harkonnen_capitaine': [it('dune:solari', 4, 20, 50), it('dunemm:spice', 3, 10, 20), it('minecraft:diamond', 1, 1, 3), it('minecraft:golden_apple', 2, 1, 2),
                            it('minecraft:iron_ingot', 2, 4, 10)],
}
for n, e in LOOTS.items():
    w(f'loot_table/chests/{n}.json', {'type': 'minecraft:chest', 'pools': [{'rolls': {'type': 'minecraft:uniform', 'min': 4, 'max': 7}, 'entries': e}]})
print('loot ok')
