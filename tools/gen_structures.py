"""Worldgen structures of Arrakis: Fremen sietch, Harkonnen fortress and outposts, harvester wreck, Arrakeen.
Writes the .nbt templates + structure / template_pool / structure_set / biome tags into the datapack.
NPCs are placed as minecraft:marker entities (Tags dune_spawn + faction); dune_camps.js replaces them with NPCs.
Usage : python gen_structures.py <datapack_root>"""
import json, os, sys, random
from nbtlib import File, Compound, List, Int, String, Double

root = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs'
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

# ---------- Fremen sietch: hollowed rocky butte, hidden entrance, common hall ----------
def sietch():
    t = T(); R = 13
    rocks = ['minecraft:smooth_red_sandstone', 'minecraft:red_sandstone', 'minecraft:terracotta', 'minecraft:orange_terracotta']
    for x in range(-R, R + 1):
        for z in range(-R, R + 1):
            d = (x * x + z * z) ** .5
            if d > R: continue
            h = int(14 * (1 - (d / R) ** 2) + rnd.randint(0, 2)) if d < R - .5 else 1
            for y in range(-3, h + 1): t.set(x, y, z, rnd.choice(rocks) if y > 0 else 'minecraft:red_sandstone')
    # great hall
    t.fill(-8, 0, -8, 8, 6, 8, A)
    t.fill(-8, -1, -8, 8, -1, 8, 'minecraft:smooth_sandstone')
    # winding entrance corridor (south)
    t.fill(-1, 0, 8, 1, 3, 11, A); t.fill(1, 0, 11, 6, 3, 13, A)
    t.fill(-1, 0, 9, -1, 3, 9, 'minecraft:spruce_trapdoor[facing=east,half=bottom,open=true]')  # curtain
    # closed cistern (hidden water, covered with glass)
    t.fill(-3, -3, -3, 3, -1, 3, 'minecraft:smooth_sandstone'); t.fill(-2, -2, -2, 2, -1, 2, 'minecraft:water')
    t.fill(-2, -1, -2, 2, -1, 2, 'minecraft:cyan_stained_glass')
    t.set(0, 0, 0, 'minecraft:water_cauldron[level=3]')
    # sleeping alcoves
    for x in (-7, -4, 4, 7):
        t.set(x, 0, -7, 'minecraft:brown_bed[facing=south,part=head]'); t.set(x, 0, -6, 'minecraft:brown_bed[facing=south,part=foot]')
    # lighting, rugs, supplies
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

# ---------- Harkonnen fortress: black enclosure, towers, barracks, spice silo ----------
def fort():
    t = T(); W = 14
    t.fill(-W, -1, -W, W, -1, W, 'minecraft:polished_blackstone')
    t.fill(-W, -3, -W, W, -2, W, 'minecraft:stone')
    t.fill(-W, 0, -W, W, 4, W, 'minecraft:polished_blackstone_bricks', hollow=True)
    t.fill(-W, 5, -W, W, 5, W, A)
    for x in range(-W, W + 1, 2):
        for z in (-W, W): t.set(x, 5, z, 'minecraft:polished_blackstone_brick_wall')
    for z in range(-W, W + 1, 2):
        for x in (-W, W): t.set(x, 5, z, 'minecraft:polished_blackstone_brick_wall')
    t.fill(-W + 1, 0, -W + 1, W - 1, 4, W - 1, A)
    t.fill(-2, 0, W, 2, 3, W, 'minecraft:iron_bars')  # portcullis
    t.fill(-1, 0, W, 1, 2, W, A)
    for sx in (-W, W):
        for sz in (-W, W):  # corner towers
            t.fill(sx - 2, 0, sz - 2, sx + 2, 9, sz + 2, 'minecraft:deepslate_bricks', hollow=True)
            t.fill(sx - 1, 1, sz - 1, sx + 1, 8, sz + 1, A)
            t.fill(sx - 2, 9, sz - 2, sx + 2, 9, sz + 2, 'minecraft:polished_blackstone')
            t.banner(sx, 10, sz, 'harkonnen'); t.set(sx + 2, 10, sz + 2, 'minecraft:lantern')
            t.mark(sx, 10, sz - 1, 'harkonnen', 'harkonnen_g')
    # barracks
    t.fill(-11, 0, -11, -2, 5, -4, 'minecraft:gray_concrete', hollow=True); t.fill(-11, 5, -11, -2, 5, -4, 'minecraft:red_concrete')
    t.fill(-7, 0, -4, -6, 2, -4, A)
    for x in range(-10, -2, 2):
        t.set(x, 1, -10, 'minecraft:red_bed[facing=south,part=head]'); t.set(x, 1, -9, 'minecraft:red_bed[facing=south,part=foot]')
    t.chest(-10, 1, -5, 'east', 'harkonnen'); t.set(-3, 3, -7, 'minecraft:redstone_lamp[lit=true]')
    # spice silo
    for y in range(0, 9):
        for x in range(-3, 4):
            for z in range(-3, 4):
                d = x * x + z * z
                if 6 <= d <= 10: t.set(x + 7, y, z - 7, 'minecraft:orange_terracotta' if y % 3 else 'minecraft:iron_block')
    t.fill(5, 0, -9, 9, 0, -5, 'minecraft:orange_concrete_powder'); t.chest(7, 1, -7, 'north', 'harkonnen_epice')
    # captain HQ
    t.fill(2, 0, 3, 11, 6, 11, 'minecraft:polished_blackstone_bricks', hollow=True); t.fill(6, 0, 3, 7, 2, 3, A)
    t.chest(10, 1, 10, 'west', 'harkonnen_capitaine'); t.set(4, 1, 10, 'minecraft:lectern'); t.set(6, 5, 7, 'minecraft:lantern[hanging=true]')
    t.fill(-11, 0, 3, -3, 0, 11, 'minecraft:gray_concrete')  # ornithopter landing pad
    t.fill(-7, 0, 7, -7, 0, 7, 'minecraft:red_concrete'); [t.set(x, 1, z, 'minecraft:lantern') for x, z in [(-11, 3), (-3, 3), (-11, 11), (-3, 11)]]
    for x, z in [(-6, -2), (0, -1), (3, 1), (-2, 6), (0, 12)]: t.mark(x, 0, z, 'harkonnen', 'harkonnen_g')
    t.mark(8, 1, 8, 'harkonnen', 'harkonnen_capitaine')
    t.save('harkonnen_fort'); return t

# ---------- Arrakeen: the Atreides Residency, one per world. Walled court, landing pad, stepped keep, great hall ----------
def arrakeen():
    t = T(); W = 20
    SM, CUT, BR, CH = 'minecraft:smooth_sandstone', 'minecraft:cut_sandstone', 'minecraft:sandstone', 'minecraft:chiseled_sandstone'
    G, GC = 'minecraft:green_terracotta', 'minecraft:green_carpet'
    LAMP = 'minecraft:lantern[hanging=true]'
    t.fill(-W - 1, -2, -W - 1, W + 1, -2, W + 1, BR)  # shallow on purpose: terrain adaptation levels the ground one block above the lowest layer
    t.fill(-W - 1, -1, -W - 1, W + 1, -1, W + 1, SM)
    t.fill(-W - 1, 0, -W - 1, W + 1, 20, W + 1, A)
    # curtain wall, two blocks thick, with a rampart walk
    for a in range(-W, W + 1):
        for b in (-W, -W + 1, W - 1, W):
            for x, z in ((a, b), (b, a)):
                t.fill(x, 0, z, x, 5, z, CUT if a % 5 else SM); t.set(x, 4, z, G)
        if a % 2 == 0:
            for x, z in ((a, -W), (a, W), (-W, a), (W, a)): t.set(x, 6, z, BR)
    # corner towers
    for sx in (-W + 1, W - 1):
        for sz in (-W + 1, W - 1):
            t.fill(sx - 2, 0, sz - 2, sx + 2, 10, sz + 2, CUT)
            t.fill(sx - 2, 9, sz - 2, sx + 2, 9, sz + 2, G)
            for i in (-2, 0, 2):
                for x, z in ((sx + i, sz - 2), (sx + i, sz + 2), (sx - 2, sz + i), (sx + 2, sz + i)): t.set(x, 11, z, BR)
            t.banner(sx, 11, sz, 'atreides', 0 if sz > 0 else 8)
    # gate (south): 5 wide, 5 high, between two pylons
    for x in (-5, 5):
        t.fill(x - 1, 0, W - 2, x + 1, 9, W + 1, SM); t.fill(x - 1, 7, W - 2, x + 1, 7, W + 1, G)
        t.set(x, 10, W, 'minecraft:lantern')
        t.fill(x, 3, W + 1, x, 6, W + 1, 'minecraft:green_concrete')
    t.fill(-3, 6, W - 1, 3, 7, W, CUT); t.fill(-2, 0, W - 1, 2, 4, W, A); t.fill(-1, 5, W - 1, 1, 5, W, A)
    t.set(0, 7, W, CH)
    # avenue from the gate to the keep
    t.fill(-2, -1, -3, 2, -1, W + 1, CUT)
    for z in range(-2, W - 1, 4):
        for x in (-3, 3): t.set(x, 0, z, 'minecraft:sandstone_wall[up=true]'); t.set(x, 1, z, 'minecraft:lantern')
    # keep: three receding tiers
    for x1, z1, z2, y1, y2 in ((12, -17, -3, 0, 8), (9, -16, -5, 9, 13), (5, -14, -8, 14, 18)):
        t.fill(-x1, y1, z1, x1, y2, z2, CUT)
        t.fill(-x1, y2, z1, x1, y2, z2, SM)
        t.fill(-x1, y2 - 1, z2, x1, y2 - 1, z2, G)
        for x in range(-x1, x1 + 1, 2): t.set(x, y2 + 1, z2, BR); t.set(x, y2 + 1, z1, BR)
        for z in range(z1, z2 + 1, 2): t.set(-x1, y2 + 1, z, BR); t.set(x1, y2 + 1, z, BR)
        for x in range(-x1, x1 + 1, 6 if x1 == 12 else x1): t.fill(x, y1, z2 + 1, x, y2, z2 + 1, SM)  # buttresses
    # great hall
    t.fill(-10, 0, -15, 10, 6, -5, A)
    t.fill(-10, -1, -15, 10, -1, -5, 'minecraft:polished_andesite')
    t.fill(-2, 0, -4, 2, 4, -2, A); t.fill(-1, 5, -4, 1, 5, -3, A)
    t.fill(0, 0, -11, 0, 0, -2, GC); t.fill(-1, 0, -11, -1, 0, -2, GC); t.fill(1, 0, -11, 1, 0, -2, GC)
    for x in (-7, -4, 4, 7):
        for z in (-13, -9, -6): t.fill(x, 0, z, x, 6, z, SM); t.set(x, 3, z, G)
    for x in (-9, -5, 0, 5, 9):
        for z in (-12, -7): t.set(x, 6, z, LAMP)
    for x in (-10, 10):  # slit windows, east and west
        for z in (-13, -10, -7): t.fill(x + (1 if x > 0 else -1), 2, z, x + (2 if x > 0 else -2), 4, z, 'minecraft:light_gray_stained_glass')
    # dais, council table, the old Duke's bull above it
    t.fill(-5, 0, -15, 5, 0, -12, SM); t.fill(-2, 1, -14, 2, 1, -13, A)
    t.fill(-1, 0, -11, 1, 0, -11, 'minecraft:smooth_sandstone_stairs[facing=north,half=bottom]')
    t.fill(-1, 3, -15, 1, 4, -15, 'minecraft:black_terracotta'); t.fill(-1, 3, -14, 1, 3, -14, 'minecraft:brown_terracotta')
    for x, f in ((-2, 'west'), (2, 'east')): t.set(x, 4, -15, 'minecraft:bone_block[axis=x]'); t.set(x, 5, -15, 'minecraft:bone_block[axis=y]')
    for x in (-4, 4): t.banner(x, 1, -15, 'atreides', 0); t.set(x, 1, -12, 'minecraft:lantern')
    for x in (-9, 9):
        t.fill(x, 0, -12, x, 0, -7, 'minecraft:dark_oak_slab[type=top]'); t.set(x, 1, -10, 'minecraft:lantern')
    t.set(9, 0, -14, 'minecraft:cartography_table'); t.set(-9, 0, -14, 'minecraft:lectern[facing=south]'); t.set(-10, 0, -14, 'minecraft:bookshelf')
    # hawk colours on the facade
    for x in (-9, -5, 5, 9): t.fill(x, 2, -2, x, 6, -2, 'minecraft:green_concrete'); t.set(x, 5, -2, 'minecraft:black_concrete')
    # court, west: date palms and a covered basin
    for cx, cz in ((-13, 3), (-13, 13), (-8, 8)):
        t.fill(cx - 1, -1, cz - 1, cx + 1, -1, cz + 1, 'minecraft:moss_block'); h = 6 + (cx + cz) % 2
        t.fill(cx, 0, cz, cx, h, cz, 'minecraft:jungle_log[axis=y]')
        L = 'minecraft:azalea_leaves[persistent=true]'; t.set(cx, h + 1, cz, L)
        for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            for i, dy in ((1, 1), (2, 0), (3, -1)): t.set(cx + dx * i, h + dy, cz + dz * i, L)
        for dx in (-1, 1):
            for dz in (-1, 1): t.set(cx + dx, h, cz + dz, L)
    t.fill(-16, -1, 6, -11, -1, 10, CH); t.fill(-15, -2, 7, -12, -2, 9, SM); t.fill(-15, -1, 7, -12, -1, 9, 'minecraft:water')
    # court, east: ornithopter landing pad
    for x in range(6, 17):
        for z in range(3, 14):
            d = (x - 11) ** 2 + (z - 8) ** 2
            if d <= 30: t.set(x, -1, z, 'minecraft:green_concrete' if 18 < d else 'minecraft:gray_concrete')
    t.fill(11, -1, 6, 11, -1, 10, 'minecraft:white_concrete'); t.fill(9, -1, 8, 13, -1, 8, 'minecraft:white_concrete')
    for x, z in ((6, 3), (16, 3), (6, 13), (16, 13)): t.set(x, 0, z, 'minecraft:lantern')
    # garrison: one officer on the dais, guards at the gate, the hall and the court
    t.mark(0, 1, -13, 'atreides', 'atreides_officer')
    for x, y, z in ((-4, 0, 17), (4, 0, 17), (-3, 0, -1), (3, 0, -1), (-3, 0, -8), (3, 0, -8), (8, 0, 14), (-9, 0, 12)): t.mark(x, y, z, 'atreides', 'atreides_g')
    t.save('arrakeen'); return t

# ---------- Harkonnen outposts: a low black bunker and a watchtower, garrison without a captain ----------
B, PB, DB = 'minecraft:polished_blackstone_bricks', 'minecraft:polished_blackstone', 'minecraft:deepslate_bricks'

def skirt(t, r, y, block, gap=()):  # sloped skirt: stairs rising towards the centre
    for i in range(-r, r + 1):
        for x, z, f in ((-r, i, 'east'), (r, i, 'west'), (i, -r, 'south'), (i, r, 'north')):
            if (x, z) in gap: continue
            corner = abs(x) == r and abs(z) == r
            t.set(x, y, z, B if corner else f'{block}[facing={f},half=bottom,shape=straight]')

def bunker():
    t = T(); R = 5
    t.fill(-7, -1, -7, 7, -1, 7, PB)
    t.fill(-R, 0, -R, R, 2, R, B, hollow=True); t.fill(-R + 1, 0, -R + 1, R - 1, 2, R - 1, A)
    t.fill(-R, 3, -R, R, 3, R, PB)
    skirt(t, 6, 0, 'minecraft:deepslate_brick_stairs', gap=((-1, 6), (0, 6), (1, 6)))
    for i in range(-R, R + 1):  # blood red band under the roof
        for x, z in ((-R, i), (R, i), (i, -R), (i, R)): t.set(x, 2, z, 'minecraft:red_concrete' if abs(i) < R else B)
    for i in (-3, -2, 2, 3):    # firing slits
        for x, z in ((-R, i), (R, i), (i, -R)): t.set(x, 1, z, A)
    for i in (-3, 3): t.set(i, 1, R, A)
    # gate between two buttresses
    t.fill(-1, 0, R, 1, 1, R, A); t.set(0, 2, R, 'minecraft:redstone_lamp[lit=true]')
    for x in (-2, 2):
        t.fill(x, 0, 6, x, 3, 6, DB); t.set(x, 4, 6, 'minecraft:lantern')
    # roof: parapet, hatch and ladder, mast, House banner
    for i in range(-R, R + 1, 2):
        for x, z in ((-R, i), (R, i), (i, -R), (i, R)): t.set(x, 4, z, 'minecraft:polished_blackstone_brick_wall')
    t.fill(-4, 0, -4, -4, 3, -4, 'minecraft:ladder[facing=south]')
    t.fill(3, 4, -3, 3, 7, -3, 'minecraft:polished_blackstone_wall'); t.set(3, 8, -3, 'minecraft:lightning_rod[facing=up]')
    t.fill(2, 4, -4, 4, 4, -2, DB)
    t.banner(0, 4, 4, 'harkonnen', 0)
    # inside: bunks, weapon bench, stores
    for x in (1, 3):
        t.set(x, 0, -4, 'minecraft:red_bed[facing=north,part=head]'); t.set(x, 0, -3, 'minecraft:red_bed[facing=north,part=foot]')
    t.chest(4, 0, 0, 'west', 'harkonnen'); t.chest(-4, 0, 1, 'east', 'harkonnen')
    t.set(-4, 0, 3, 'minecraft:smithing_table'); t.set(4, 0, 3, 'minecraft:barrel[facing=up]'); t.set(4, 1, 3, 'minecraft:barrel[facing=up]')
    for x in (-2, 2): t.set(x, 2, 0, 'minecraft:lantern[hanging=true]')
    t.mark(0, 0, 0, 'harkonnen', 'harkonnen_g', 'harkonnen_poste')
    for x, y, z in ((-2, 0, 7), (2, 0, 7), (0, 4, 0), (-3, 4, 3)): t.mark(x, y, z, 'harkonnen', 'harkonnen_g')
    t.save('harkonnen_bunker'); return t

def watchtower():
    t = T(); R = 3
    t.fill(-6, -1, -6, 6, -1, 6, PB)
    skirt(t, 4, 0, 'minecraft:deepslate_brick_stairs', gap=((-1, 4), (0, 4), (1, 4)))
    t.fill(-R, 0, -R, R, 11, R, B, hollow=True); t.fill(-R + 1, 0, -R + 1, R - 1, 11, R - 1, A)
    for x in (-R, R):
        for z in (-R, R): t.fill(x, 0, z, x, 11, z, DB)
    for y in (4, 8):
        t.fill(-R + 1, y, -R + 1, R - 1, y, R - 1, PB)
        for i in range(-R + 1, R):
            for x, z in ((-R, i), (R, i), (i, -R), (i, R)): t.set(x, y, z, 'minecraft:red_concrete')
    for y in (6, 10):
        for x, z in ((-R, 0), (R, 0), (0, -R), (0, R)): t.set(x, y, z, A)
    t.fill(0, 0, R, 0, 1, R, A)
    # overhanging deck, held by upside down stairs
    for i in range(-4, 5):
        for x, z, f in ((-4, i, 'east'), (4, i, 'west'), (i, -4, 'south'), (i, 4, 'north')):
            t.set(x, 11, z, B if abs(x) == abs(z) else f'minecraft:deepslate_brick_stairs[facing={f},half=top,shape=straight]')
    t.fill(-5, 12, -5, 5, 12, 5, PB)
    for i in range(-5, 6):
        for x, z in ((-5, i), (5, i), (i, -5), (i, 5)): t.set(x, 13, z, 'minecraft:polished_blackstone_brick_wall' if i % 2 else B)
    for x in (-3, 3):
        for z in (-3, 3): t.fill(x, 13, z, x, 15, z, 'minecraft:polished_blackstone_wall')
    t.fill(-4, 16, -4, 4, 16, 4, B); t.fill(-3, 17, -3, 3, 17, 3, 'minecraft:red_concrete'); t.fill(-2, 17, -2, 2, 17, 2, PB)
    t.set(0, 15, 0, 'minecraft:lantern[hanging=true]'); t.set(0, 18, 0, DB); t.set(0, 19, 0, 'minecraft:lightning_rod[facing=up]')
    t.fill(0, 0, -2, 0, 12, -2, 'minecraft:ladder[facing=south]')
    t.banner(0, 18, 2, 'harkonnen', 0)
    t.chest(2, 0, 1, 'west', 'harkonnen'); t.chest(2, 13, 0, 'west', 'harkonnen')
    t.set(-2, 0, 1, 'minecraft:barrel[facing=up]'); t.set(-2, 0, 0, 'minecraft:barrel[facing=up]')
    for y in (3, 7): t.set(-2, y, -2, 'minecraft:lantern[hanging=true]')
    t.mark(0, 0, 0, 'harkonnen', 'harkonnen_g', 'harkonnen_poste')
    for x, y, z in ((2, 0, 5), (-2, 0, 5), (2, 13, 3), (-2, 13, 3)): t.mark(x, y, z, 'harkonnen', 'harkonnen_g')
    t.save('harkonnen_watchtower'); return t

# ---- the other planets ----
def house(t, x, z, w, d, wall, door):
    """Timber cottage, gable roof along x. x, z: low corner; door: 'south' or 'north'."""
    x2, z2 = x + w - 1, z + d - 1
    t.fill(x, -1, z, x2, -1, z2, 'minecraft:spruce_planks')
    t.fill(x, 0, z, x2, 0, z2, 'minecraft:cobblestone'); t.fill(x, 1, z, x2, 2, z2, wall)
    for cx in (x, x2):
        for cz in (z, z2): t.fill(cx, 0, cz, cx, 2, cz, 'minecraft:stripped_spruce_log[axis=y]')
    t.fill(x + 1, 0, z + 1, x2 - 1, 2, z2 - 1, A)
    for i in range((d + 1) // 2 + 1):      # roof, one block of overhang
        lo, hi, y = z - 1 + i, z2 + 1 - i, 3 + i
        if lo > hi: break
        for X in range(x - 1, x2 + 2):
            if lo == hi: t.set(X, y, lo, 'minecraft:dark_oak_slab[type=bottom]'); continue
            t.set(X, y, lo, 'minecraft:dark_oak_stairs[facing=south,half=bottom,shape=straight]')
            t.set(X, y, hi, 'minecraft:dark_oak_stairs[facing=north,half=bottom,shape=straight]')
        for Z in range(lo + 1, hi):
            t.set(x, y, Z, wall); t.set(x2, y, Z, wall)
            for X in range(x + 1, x2): t.set(X, y, Z, A)
    mx = x + w // 2
    dz, out = (z2, 1) if door == 'south' else (z, -1)
    f = 'north' if door == 'south' else 'south'
    t.set(mx, 0, dz, f'minecraft:spruce_door[facing={f},half=lower,hinge=left]'); t.set(mx, 1, dz, f'minecraft:spruce_door[facing={f},half=upper,hinge=left]')
    for X in (x + 1, x2 - 1): t.set(X, 1, dz, 'minecraft:glass_pane[east=true,west=true]')
    for X in (x, x2): t.set(X, 1, z + d // 2, 'minecraft:glass_pane[north=true,south=true]')
    t.set(x + 1, 0, z + d // 2 - 1, 'minecraft:lantern')
    return mx, dz + out

def hamlet():
    t = T()
    t.fill(-12, -1, -12, 12, -1, 12, 'minecraft:grass_block')
    for x in range(-12, 13):               # rounded green, so that the pad does not read as a square
        for z in range(-12, 13):
            if abs(x) + abs(z) > 19: t.set(x, -1, z, 'minecraft:mossy_cobblestone' if abs(x) + abs(z) == 20 else 'minecraft:coarse_dirt')
    plaster = 'minecraft:white_terracotta'
    doors = [house(t, -11, -10, 7, 6, plaster, 'south'), house(t, 4, -10, 7, 6, plaster, 'south'), house(t, -3, 5, 7, 6, 'minecraft:spruce_planks', 'north')]
    for x, z in doors:                     # gravel paths to the well
        step = 1 if z < 0 else -1
        for Z in range(z, 0, step): t.set(x, -1, Z, 'minecraft:gravel')
    t.fill(-8, -1, 0, 7, -1, 0, 'minecraft:gravel')
    # well: on Caladan water is simply there
    t.fill(-1, -1, -1, 1, 0, 1, 'minecraft:cobblestone'); t.fill(0, -1, 0, 0, 0, 0, 'minecraft:water[level=0]')
    for x in (-1, 1): t.fill(x, 1, 0, x, 2, 0, 'minecraft:spruce_fence')
    for x in (-1, 0, 1): t.set(x, 3, 0, 'minecraft:dark_oak_slab[type=bottom]')
    # drying racks and stores
    for x in (-10, -8, -6):
        t.fill(x, 0, 4, x, 1, 4, 'minecraft:spruce_fence')
    for x in range(-10, -5): t.set(x, 2, 4, 'minecraft:spruce_fence[east=true,west=true]')
    for x in (-9, -7): t.set(x, 1, 4, 'minecraft:brown_wool')
    for x, y, z in ((-9, 0, 7), (-8, 0, 7), (-9, 1, 7)): t.set(x, y, z, 'minecraft:barrel[facing=up]')
    t.set(8, 0, 4, 'minecraft:hay_block[axis=y]'); t.set(9, 0, 4, 'minecraft:hay_block[axis=x]'); t.set(8, 1, 4, 'minecraft:hay_block[axis=x]')
    t.fill(7, -1, 6, 10, -1, 8, 'minecraft:farmland[moisture=7]'); t.fill(7, -1, 7, 10, -1, 7, 'minecraft:water[level=0]')
    for x in range(7, 11):
        for z in (6, 8): t.set(x, 0, z, 'minecraft:wheat[age=7]')
    for x, z in ((-4, -2), (4, -2), (-4, 2), (4, 2)):
        t.set(x, 0, z, 'minecraft:spruce_fence'); t.set(x, 1, z, 'minecraft:lantern')
    t.chest(-6, 0, -9, 'south', 'caladan'); t.chest(9, 0, -9, 'south', 'caladan'); t.chest(2, 0, 9, 'north', 'caladan')
    for x, z in ((-10, -9), (5, -9), (-2, 9)):
        t.set(x, 0, z, 'minecraft:blue_bed[facing=west,part=head]'); t.set(x + 1, 0, z, 'minecraft:blue_bed[facing=west,part=foot]')
    t.banner(3, 0, 4, 'atreides', 8)
    t.mark(0, 0, 3, 'caladan_hameau')
    for x, z in ((-3, 1), (3, 3), (-7, 2), (6, 1)): t.mark(x, 0, z, 'caladan_pecheur')
    t.mark(3, 0, -3, 'atreides', 'atreides_g')
    t.save('caladan_hamlet'); return t

def keep():
    t = T(); SB, R = 'minecraft:stone_bricks', 4
    t.fill(-10, -1, -10, 10, -1, 10, SB)
    # curtain wall with a gate to the south
    for i in range(-10, 11):
        for x, z in ((-10, i), (10, i), (i, -10), (i, 10)):
            t.fill(x, 0, z, x, 3, z, 'minecraft:mossy_stone_bricks' if rnd.random() < 0.25 else SB)
            if i % 2 == 0: t.set(x, 4, z, SB)
    t.fill(-9, 0, -9, 9, 0, 9, A); t.fill(-1, 0, 10, 1, 2, 10, A)
    for x in (-10, 10):
        for z in (-10, 10):
            t.fill(x - 1, 0, z - 1, x + 1, 5, z + 1, SB); t.fill(x - 1, 6, z - 1, x + 1, 6, z + 1, 'minecraft:stone_brick_wall'); t.set(x, 6, z, 'minecraft:lantern')
    # tower
    t.fill(-R, 0, -R, R, 13, R, SB, hollow=True); t.fill(-R + 1, 0, -R + 1, R - 1, 13, R - 1, A)
    for x in (-R, R):
        for z in (-R, R): t.fill(x, 0, z, x, 13, z, 'minecraft:polished_andesite')
    for y in (4, 9): t.fill(-R + 1, y, -R + 1, R - 1, y, R - 1, 'minecraft:spruce_planks')
    for y in (2, 6, 7, 11):
        for x, z, c in ((-R, 0, 'north=true,south=true'), (R, 0, 'north=true,south=true'), (0, -R, 'east=true,west=true'), (0, R, 'east=true,west=true')):
            t.set(x, y, z, f'minecraft:blue_stained_glass_pane[{c}]')
    t.fill(0, 0, R, 0, 1, R, A)
    t.fill(-R - 1, 14, -R - 1, R + 1, 14, R + 1, SB)
    for i in range(-R, R + 1):
        for x, z, f in ((-R - 1, i, 'east'), (R + 1, i, 'west'), (i, -R - 1, 'south'), (i, R + 1, 'north')):
            t.set(x, 13, z, f'minecraft:stone_brick_stairs[facing={f},half=top,shape=straight]')
    for i in range(-R - 1, R + 2):
        for x, z in ((-R - 1, i), (R + 1, i), (i, -R - 1), (i, R + 1)):
            t.set(x, 15, z, SB)
            if i % 2: t.set(x, 16, z, SB)
    t.fill(0, 0, -R + 1, 0, 14, -R + 1, 'minecraft:ladder[facing=south]')
    t.banner(0, 15, 0, 'atreides', 0); t.banner(-3, 0, 9, 'atreides', 8); t.banner(3, 0, 9, 'atreides', 8)
    # hall, dormitory, stores
    t.fill(2, 0, -1, 2, 0, 1, 'minecraft:spruce_slab[type=top]')
    for x, z in ((-3, -3), (3, -3)):
        for y in (0, 5, 10): t.set(x, y, z, 'minecraft:lantern')
    for x in (-3, -1, 2):
        t.set(x, 5, 2, 'minecraft:blue_bed[facing=south,part=foot]'); t.set(x, 5, 3, 'minecraft:blue_bed[facing=south,part=head]')
    t.chest(3, 5, 0, 'west', 'caladan'); t.chest(3, 10, 0, 'west', 'caladan')
    t.set(-3, 0, 1, 'minecraft:smithing_table'); t.set(-3, 0, 2, 'minecraft:barrel[facing=up]')
    # yard: training targets, hay
    t.set(-8, 0, -6, 'minecraft:target'); t.set(-8, 0, -3, 'minecraft:target')
    t.set(7, 0, -7, 'minecraft:hay_block[axis=y]'); t.set(8, 0, -7, 'minecraft:hay_block[axis=x]')
    t.mark(0, 0, 0, 'caladan_fort')
    for x, y, z in ((-2, 0, 7), (2, 0, 7), (-7, 0, 0), (7, 0, 0), (2, 15, 2), (-2, 5, 0)): t.mark(x, y, z, 'atreides', 'atreides_g')
    t.save('caladan_keep'); return t

def factory():
    t = T(); X, Z = 10, 7
    t.fill(-X - 3, -1, -Z - 3, X + 3, -1, Z + 3, PB)
    t.fill(-X, 0, -Z, X, 7, Z, B, hollow=True); t.fill(-X + 1, 0, -Z + 1, X - 1, 7, Z - 1, A)
    for x in range(-X, X + 1, 4):          # buttresses and tall slit windows between them
        for z, o in ((-Z, -1), (Z, 1)):
            t.fill(x, 0, z + o, x, 6, z + o, DB); t.set(x, 7, z + o, 'minecraft:deepslate_brick_slab[type=bottom]')
        if x < X and x + 2 != 0:
            for z in (-Z, Z): t.fill(x + 2, 2, z, x + 2, 5, z, 'minecraft:red_stained_glass')
    for x in range(-X, X + 1):
        for z in (-Z, Z): t.set(x, 7, z, 'minecraft:red_concrete')
    for z in range(-Z, Z + 1):
        for x in (-X, X): t.set(x, 7, z, 'minecraft:red_concrete')
    t.fill(-X, 8, -Z, X, 8, Z, PB); t.fill(-X + 2, 9, -Z + 2, X - 2, 9, Z - 2, DB)
    for i in range(-X, X + 1, 2):
        for z in (-Z, Z): t.set(i, 9, z, 'minecraft:polished_blackstone_brick_wall')
    # gate to the south
    t.fill(-1, 0, Z, 1, 3, Z, A)
    t.fill(-1, 4, Z, 1, 4, Z, 'minecraft:redstone_lamp[lit=true]')
    # three smoking stacks behind
    for x, h in ((-6, 19), (0, 24), (6, 17)):
        t.fill(x - 1, 0, -Z - 1, x + 1, h, -Z + 1, DB)
        t.fill(x, 9, -Z, x, h, -Z, A); t.set(x, h - 1, -Z, 'minecraft:hay_block[axis=y]')
        t.set(x, h, -Z, 'minecraft:campfire[lit=true,signal_fire=true]')
        for y in (h - 3, h): 
            for dx in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    if dx or dz: t.set(x + dx, y, -Z + dz, 'minecraft:red_concrete' if y < h else B)
    # smelting line: lava pit behind bars, blast furnaces, conveyor
    t.fill(-5, 0, -4, 5, 1, -2, B); t.fill(-4, 1, -3, 4, 1, -3, 'minecraft:lava[level=0]')
    for x in range(-5, 6): t.set(x, 2, -2, 'minecraft:iron_bars[east=true,west=true]')
    for x in (-8, -7, 7, 8): t.fill(x, 0, -5, x, 1, -5, 'minecraft:blast_furnace[facing=south,lit=true]')
    for x in range(-8, 9): t.set(x, 0, 1, 'minecraft:smooth_stone_slab[type=double]' if x % 4 else 'minecraft:iron_block')
    t.fill(-1, 0, 1, 1, 0, 1, A)
    for x in (-8, 8):
        for z in (3, 5): t.fill(x, 0, z, x, 1, z, 'minecraft:barrel[facing=up]')
    for x in (-6, 0, 6):
        for z in (0, 4): t.fill(x, 6, z, x, 7, z, 'minecraft:chain[axis=y]'); t.set(x, 5, z, 'minecraft:lantern[hanging=true]')
    t.chest(-9, 0, 0, 'east', 'giedi_usine'); t.chest(9, 0, 0, 'west', 'giedi_usine'); t.chest(9, 0, 4, 'west', 'harkonnen_capitaine')
    t.banner(-3, 0, Z + 2, 'harkonnen', 0); t.banner(3, 0, Z + 2, 'harkonnen', 0)
    t.mark(0, 0, 3, 'giedi_usine', 'harkonnen_chef')
    for x, z in ((-2, Z + 2), (2, Z + 2), (-6, 3), (6, 3), (-3, 0), (4, 0)): t.mark(x, 0, z, 'harkonnen', 'harkonnen_g')
    t.save('giedi_factory'); return t

def pavilion():
    t = T(); Q, G = 'minecraft:smooth_quartz', 'minecraft:gold_block'
    # formal garden: lawn, hedges, two pools
    t.fill(-14, -1, -14, 14, -1, 14, 'minecraft:grass_block')
    for i in range(-14, 15):
        for x, z in ((-14, i), (14, i), (i, -14), (i, 14)):
            if abs(i) > 2: t.set(x, 0, z, 'minecraft:azalea_leaves[persistent=true]')
    t.fill(-2, -1, -14, 2, -1, 14, Q); t.fill(-14, -1, -2, 14, -1, 2, Q)
    for x in (-11, 11):
        t.fill(x - 1, -1, 5, x + 1, -1, 11, 'minecraft:quartz_bricks'); t.fill(x, -1, 6, x, -1, 10, 'minecraft:water[level=0]')
        for z in (-11, -7): 
            t.set(x, 0, z, 'minecraft:azalea_leaves[persistent=true]'); t.set(x, 1, z, 'minecraft:flowering_azalea_leaves[persistent=true]')
    # round stepped base and hall
    def disc(r, y, block, inner=None):
        for x in range(-int(r) - 1, int(r) + 2):
            for z in range(-int(r) - 1, int(r) + 2):
                d = (x * x + z * z) ** .5
                if d <= r + .3 and (inner is None or d > inner + .3): t.set(x, y, z, block)
    disc(9, -1, Q); disc(8, 0, 'minecraft:quartz_bricks'); disc(5, 0, 'minecraft:chiseled_quartz_block'); disc(3, 0, Q)
    for x, z, f in ((0, 8, 'north'), (0, -8, 'south'), (8, 0, 'west'), (-8, 0, 'east')):
        for i in (-2, -1, 0, 1, 2):
            t.set(x + (i if z else 0), 0, z + (i if x else 0), f'minecraft:quartz_stairs[facing={f},half=bottom,shape=straight]')
    cols = ((7, 2), (7, -2), (-7, 2), (-7, -2), (2, 7), (-2, 7), (2, -7), (-2, -7), (5, 5), (5, -5), (-5, 5), (-5, -5))
    for x, z in cols:
        t.set(x, 1, z, G); t.fill(x, 2, z, x, 5, z, 'minecraft:quartz_pillar[axis=y]'); t.set(x, 6, z, G)
    disc(8, 7, Q); disc(8, 8, 'minecraft:quartz_bricks', 6); disc(6, 7, 'minecraft:sea_lantern', 5)
    # gilded dome
    for y, r in ((8, 6), (9, 5.6), (10, 5), (11, 4.1), (12, 2.9), (13, 1.4)): disc(r, y, G if y % 2 else 'minecraft:yellow_terracotta', r - 1.4 if y < 12 else None)
    t.fill(0, 14, 0, 0, 16, 0, 'minecraft:end_rod[facing=up]')
    disc(4, 7, A)
    # the audience: a dais with the Lion banner, runner of red carpet
    t.fill(-1, 1, -4, 1, 1, -4, Q); t.set(0, 2, -4, 'minecraft:quartz_stairs[facing=north,half=bottom,shape=straight]')
    for x in (-2, 2): t.banner(x, 1, -4, 'corrino', 0)
    for z in range(-3, 7): t.set(0, 1, z, 'minecraft:purple_carpet')
    t.chest(-4, 1, -2, 'east', 'kaitain'); t.chest(4, 1, -2, 'west', 'kaitain')
    for x in (-4, 4):
        for z in (-13, 13): t.banner(x, 0, z, 'corrino', 0 if z > 0 else 8)
    t.mark(0, 1, 0, 'kaitain_pavillon')
    for x, y, z in ((-3, 0, 11), (3, 0, 11), (-3, 1, 3), (3, 1, 3), (11, 0, 0), (-11, 0, 0)): t.mark(x, y, z, 'corrino_g')
    t.save('kaitain_pavilion'); return t

# ---------- Carthag: the Harkonnen seat, one per world. Black, low and industrial: ramparts, citadel, refinery, barracks, pad ----------
def carthag():
    t = T(); W = 22
    K, KB, BA = 'minecraft:blackstone', 'minecraft:polished_blackstone_bricks', 'minecraft:polished_basalt[axis=y]'
    DT, GR, R, IR = 'minecraft:deepslate_tiles', 'minecraft:gray_concrete', 'minecraft:red_concrete', 'minecraft:iron_block'
    GL, SH, BAR, LAMP = 'minecraft:red_stained_glass', 'minecraft:shroomlight', 'minecraft:iron_bars', 'minecraft:lantern[hanging=true]'
    # cleared terrace all around: without it a dune can bury the gate
    M = W + 9
    t.fill(-M, -2, -M, M, -2, M, 'minecraft:sandstone')
    t.fill(-M, -1, -M, M, -1, M, 'minecraft:sand')
    t.fill(-M, 0, -M, M, 26, M, A)
    t.fill(-W - 3, -1, -W - 3, W + 3, -1, W + 3, 'minecraft:gravel')
    t.fill(-W - 1, -2, -W - 1, W + 1, -2, W + 1, K)
    t.fill(-W - 1, -1, -W - 1, W + 1, -1, W + 1, DT)
    # rampart: battered foot outside, red light slits, solid parapet
    for a in range(-W, W + 1):
        for s in (-1, 1):
            for d, h in ((W + 1, 1), (W, 7), (W - 1, 6)):
                for x, z in ((a, s * d), (s * d, a)): t.fill(x, 0, z, x, h, z, BA if a % 6 == 0 else KB if d < W + 1 else K)
            if a % 6 == 3:
                for x, z in ((a, s * W), (s * W, a)): t.fill(x, 3, z, x, 4, z, GL)
                for x, z in ((a, s * (W - 1)), (s * (W - 1), a)): t.fill(x, 3, z, x, 4, z, SH)
    # corner bastions, tapering
    for sx in (-W + 2, W - 2):
        for sz in (-W + 2, W - 2):
            for y0, y1, r in ((0, 5, 4), (6, 10, 3), (11, 13, 2)): t.fill(sx - r, y0, sz - r, sx + r, y1, sz + r, DT)
            t.fill(sx - 2, 9, sz - 2, sx + 2, 9, sz + 2, R)
            for i in (-3, 3):
                for x, z in ((sx + i, sz), (sx, sz + i)): t.fill(x, 7, z, x, 8, z, GL)
            t.set(sx, 14, sz, IR); t.fill(sx, 15, sz, sx, 17, sz, BAR); t.set(sx, 18, sz, 'minecraft:red_concrete')
    # south gate: two pylons, half-raised portcullis
    for x in (-5, 5):
        t.fill(x - 2, 0, W - 3, x + 2, 11, W + 1, DT); t.fill(x - 2, 9, W - 3, x + 2, 9, W + 1, R)
        t.fill(x, 4, W + 1, x, 7, W + 1, GL); t.fill(x, 4, W, x, 7, W, SH); t.banner(x, 12, W, 'harkonnen')
    t.fill(-2, 0, W - 3, 2, 5, W + 1, A); t.fill(-2, 6, W - 3, 2, 9, W + 1, KB); t.fill(-2, 4, W, 2, 5, W, BAR)
    # avenue
    t.fill(-2, -1, -4, 2, -1, M, GR)
    for z in range(-2, W - 3, 4):
        for x in (-3, 3): t.set(x, -1, z, SH)
    # citadel: stepped block leaning back, red slits, two stacks behind
    for x1, z1, z2, y1, y2, m in ((14, -19, -5, 0, 7, KB), (11, -19, -8, 8, 12, DT), (7, -18, -11, 13, 17, KB)):
        t.fill(-x1, y1, z1, x1, y2, z2, m); t.fill(-x1, y2, z1, x1, y2, z2, R if y2 == 12 else m)
        for x in range(-x1 + 2, x1 - 1, 3):
            t.fill(x, y2 - 3, z2, x, y2 - 1, z2, GL); t.fill(x, y2 - 3, z2 - 1, x, y2 - 1, z2 - 1, SH)
    for x in (-14, -9, 9, 14): t.fill(x, 0, -4, x, 5, -4, BA); t.fill(x, 0, -3, x, 2, -3, BA)
    for x in (-10, 10):
        for y in range(8, 25):
            for i in range(-2, 3):
                for j in range(-2, 3):
                    if 3 <= i * i + j * j <= 5: t.set(x + i, y, -16 + j, R if y in (21, 22) else BA)
        t.set(x, 22, -16, 'minecraft:campfire[lit=true,signal_fire=true]'); t.set(x, 21, -16, 'minecraft:hay_block[axis=y]')
    # audience hall: heavy door, basalt piers, the governor's dais
    t.fill(-11, 0, -17, 11, 6, -7, A); t.fill(-11, -1, -17, 11, -1, -7, 'minecraft:polished_deepslate')
    t.fill(-2, -1, -16, 2, -1, -5, R); t.fill(-2, 0, -6, 2, 4, -5, A); t.fill(-2, 4, -5, 2, 4, -5, BAR)
    for x in (-7, 7):
        for z in (-15, -12, -9): t.fill(x, 0, z, x, 6, z, BA)
    for x in (-4, 4):
        for z in (-14, -10): t.set(x, 6, z, 'minecraft:chain[axis=y]'); t.set(x, 5, z, LAMP)
    t.fill(-4, 0, -17, 4, 0, -15, DT); t.fill(-3, 1, -17, 3, 5, -17, R); t.fill(-1, 1, -17, 1, 4, -17, 'minecraft:black_concrete')
    t.set(0, 1, -16, 'minecraft:polished_blackstone_brick_stairs[facing=north,half=bottom]')
    for x in (-3, 3): t.banner(x, 1, -16, 'harkonnen')
    for x in (-10, 10): t.set(x, 0, -8, SH); t.set(x, 0, -16, SH)
    t.chest(-10, 0, -12, 'east', 'harkonnen'); t.chest(10, 0, -12, 'west', 'harkonnen')
    # refinery (east): two spice tanks, pipes to the citadel, loading floor
    t.fill(8, -1, 0, 19, -1, 11, GR)
    for cz in (3, 9):
        for y in range(0, 9):
            for i in range(-3, 4):
                for j in range(-3, 4):
                    d = i * i + j * j
                    if d <= 10 and (d >= 6 or y in (0, 8)): t.set(15 + i, y, cz + j, IR if y in (0, 4, 8) else 'minecraft:orange_terracotta')
        t.fill(12, 1, cz, 12, 2, cz, A); t.fill(14, 1, cz - 1, 16, 1, cz + 1, 'minecraft:orange_concrete_powder')
        t.chest(16, 2, cz, 'west', 'harkonnen_epice' if cz == 3 else 'giedi_usine')
    t.fill(15, 9, -5, 15, 9, 9, 'minecraft:polished_basalt[axis=z]'); t.fill(15, 7, -5, 15, 9, -5, BA)
    for x, z in ((9, 1), (9, 2), (10, 1), (9, 10)): t.set(x, 0, z, 'minecraft:barrel[facing=up]')
    t.set(9, 1, 1, 'minecraft:barrel[facing=up]')
    # barracks (west)
    t.fill(-19, 0, 0, -9, 5, 7, GR, hollow=True); t.fill(-19, 5, 0, -9, 5, 7, R); t.fill(-19, 0, 0, -9, 0, 7, DT)
    t.fill(-9, 1, 3, -9, 3, 4, A); t.set(-8, 0, 3, 'minecraft:polished_blackstone_brick_slab[type=bottom]'); t.set(-8, 0, 4, 'minecraft:polished_blackstone_brick_slab[type=bottom]')
    for x in range(-18, -11, 2):
        t.set(x, 1, 1, 'minecraft:red_bed[facing=north,part=head]'); t.set(x, 1, 2, 'minecraft:red_bed[facing=north,part=foot]')
    for x in (-17, -13): t.set(x, 4, 4, LAMP); t.fill(x, 2, 7, x, 3, 7, GL)
    t.chest(-18, 1, 6, 'east', 'harkonnen'); t.set(-16, 1, 6, 'minecraft:grindstone[face=floor,facing=east]'); t.set(-14, 1, 6, 'minecraft:smithing_table')
    # landing pad (south-west)
    t.fill(-18, -1, 10, -8, -1, 18, 'minecraft:black_concrete')
    for i in range(-3, 4):
        t.set(-13 + i, -1, 14, R)
        for x in (-16, -10): t.set(x, -1, 14 + i, R)
    for x in (-18, -8):
        for z in (10, 18): t.set(x, -1, z, SH)
    # crew quarters (south-east): bare concrete cells
    for x in (8, 14):
        t.fill(x, 0, 14, x + 4, 4, 18, GR, hollow=True); t.fill(x, 0, 14, x + 4, 0, 18, DT); t.fill(x + 2, 1, 14, x + 2, 2, 14, A)
        t.set(x + 1, 1, 17, 'minecraft:gray_bed[facing=south,part=head]'); t.set(x + 1, 1, 16, 'minecraft:gray_bed[facing=south,part=foot]')
        t.set(x + 3, 1, 17, 'minecraft:crafting_table'); t.set(x + 2, 3, 16, LAMP); t.set(x + 2, 0, 13, 'minecraft:polished_blackstone_brick_slab[type=bottom]')
    # people: tags of our own, the generic harkonnen_g ones are handled by the camps script
    t.mark(0, 1, -15, 'carthag_officer')
    for x, y, z in ((-3, 0, 17), (3, 0, 17), (-4, 0, -2), (4, 0, -2), (-6, 0, 6), (6, 0, 5), (-6, 0, 13), (6, 0, 13), (-5, 0, -13), (5, 0, -13)): t.mark(x, y, z, 'carthag_g')
    t.save('carthag'); return t

# Imperial botanical testing station: a laboratory dug into an outcrop, a greenhouse in front of it, windtraps at the door
def ecological_station():
    t = T(); C, W, F, G = 'minecraft:smooth_stone', 'minecraft:light_gray_concrete', 'minecraft:waxed_exposed_cut_copper', 'minecraft:glass'
    rocks = ['minecraft:smooth_red_sandstone', 'minecraft:red_sandstone', 'minecraft:terracotta', 'minecraft:orange_terracotta']
    # terrace and outcrop
    t.fill(-11, -3, -14, 11, -1, 15, 'minecraft:smooth_sandstone')
    t.fill(-11, 0, 0, 11, 8, 15, A)
    for x in range(-13, 14):
        for z in range(-19, 1):
            d = ((x / 13) ** 2 + ((z + 8) / 11) ** 2) ** .5
            if d <= 1 and not (z > -2 and abs(x) < 8):
                for y in range(-3, int(10 * (1 - d * d) + rnd.randint(0, 2)) + 1): t.set(x, y, z, rnd.choice(rocks))
    # laboratory
    t.fill(-7, -1, -14, 7, 5, -1, W); t.fill(-6, 0, -13, 6, 4, -2, A); t.fill(-6, -1, -13, 6, -1, -2, C)
    for x in (-7, 7): t.fill(x, 0, -1, x, 5, -1, F)
    for x in (-6, 6):
        for z in (-13, -8, -2): t.fill(x, 0, z, x, 4, z, F)
    t.fill(-1, 0, -1, 1, 2, -1, A)
    for x in (-3, 3):
        for z in (-11, -5): t.set(x, 5, z, 'minecraft:sea_lantern')
    # the reservoir, under glass, with a drawing hole
    t.fill(-2, -3, -9, 2, -1, -5, C); t.fill(-1, -2, -8, 1, -2, -6, 'minecraft:water'); t.fill(-1, -1, -8, 1, -1, -6, 'minecraft:light_blue_stained_glass')
    t.set(0, -1, -7, 'minecraft:water')
    # benches: samples on the west side, bunks and stores on the east
    for z, b in ((-12, 'minecraft:brewing_stand'), (-11, 'minecraft:potted_cactus'), (-10, 'minecraft:potted_dead_bush'), (-6, 'minecraft:potted_fern'), (-5, 'minecraft:potted_azalea_bush'), (-4, 'minecraft:potted_oak_sapling')):
        t.set(-6, 0, z, 'minecraft:smooth_quartz'); t.set(-6, 1, z, b)
    t.set(-6, 0, -9, 'minecraft:composter[level=5]'); t.set(-6, 0, -3, 'minecraft:water_cauldron[level=3]'); t.set(-6, 0, -7, 'minecraft:barrel[facing=up]')
    for z in (-12, -10):
        t.set(5, 0, z, 'minecraft:green_bed[facing=east,part=foot]'); t.set(6, 0, z, 'minecraft:green_bed[facing=east,part=head]')
    t.chest(6, 0, -7, 'west', 'station'); t.chest(6, 0, -4, 'west', 'station')
    t.set(6, 0, -6, 'minecraft:barrel[facing=up]'); t.set(6, 0, -5, 'minecraft:crafting_table'); t.set(6, 0, -3, 'minecraft:cartography_table')
    for x in (-3, -2, 2, 3): t.fill(x, 0, -13, x, 2, -13, 'minecraft:bookshelf')
    t.set(0, 0, -12, 'minecraft:lectern[facing=south]')
    # greenhouse: copper ribs, glass vault
    for z in range(0, 12):
        rib = z in (0, 4, 7, 11); m = F if rib else G
        for x in (-7, 7): t.set(x, 0, z, W); t.fill(x, 1, z, x, 3, z, m)
        for x in (-6, 6): t.set(x, 4, z, m)
        for x in (-5, 5, -4, 4): t.set(x, 5, z, m)
        t.fill(-3, 6, z, 3, 6, z, m)
        if rib and z: t.set(0, 5, z, 'minecraft:lantern[hanging=true]')
    t.fill(-6, 0, 11, 6, 3, 11, G); t.fill(-5, 4, 11, 5, 4, 11, G); t.fill(-3, 5, 11, 3, 5, 11, G)
    for x in (-2, 2): t.fill(x, 0, 11, x, 5, 11, F)
    t.fill(-1, 3, 11, 1, 3, 11, F); t.fill(-1, 0, 11, 1, 2, 11, A)
    t.fill(-1, -1, 0, 1, -1, 11, C)
    # beds: irrigated crops on the left, dune grasses on the right
    for z in range(1, 11):
        t.set(-4, -1, z, 'minecraft:water')
        for x in (-6, -5, -3): t.set(x, -1, z, 'minecraft:farmland[moisture=7]'); t.set(x, 0, z, f'minecraft:{"wheat" if x < -4 else "carrots"}[age={rnd.randint(3, 7)}]')
        for x in range(3, 7):
            t.set(x, -1, z, 'minecraft:grass_block' if z < 6 else 'minecraft:sand')
            r = rnd.random()
            if z < 6: t.set(x, 0, z, 'minecraft:fern' if r < .3 else 'minecraft:short_grass' if r < .75 else 'minecraft:azalea' if r < .85 else A)
            elif r < .45: t.set(x, 0, z, 'minecraft:dead_bush')
    t.fill(5, 0, 8, 5, 1, 8, 'minecraft:cactus')
    for x, z in ((4, 8), (6, 8), (5, 7), (5, 9)): t.fill(x, 0, z, x, 1, z, A)
    for x in (-2, 2): t.fill(x, -1, 1, x, -1, 10, 'minecraft:smooth_quartz')
    # working windtraps on both sides of the door, and the mast
    for x in (-9, 9):
        for z in (4, 9):
            t.fill(x, 0, z, x, 1, z, F); t.set(x, 2, z, 'dune:windtrap'); t.set(x, 3, z, 'minecraft:lightning_rod[facing=up]')
            t.set(x, 0, z + 1, 'minecraft:water_cauldron[level=3]')
    for x in (-3, 3): t.set(x, 0, 13, W); t.set(x, 1, 13, 'minecraft:lantern')
    t.mark(0, 0, -10, 'eco_station')
    t.save('ecological_station'); return t

sietch(); fort(); arrakeen(); bunker(); watchtower()
hamlet(); keep(); factory(); pavilion(); carthag(); ecological_station()

# ---------- worldgen ----------
def w(p, o):
    os.makedirs(os.path.dirname(f'{D}/{p}'), exist_ok=True); json.dump(o, open(f'{D}/{p}', 'w', newline='\n'), indent=1)

S = [  # name, template, biomes, spacing, separation, salt, adaptation
    ('sietch', 'sietch', ['shield_wall', 'erg'], 28, 12, 51001, 'beard_box'),
    ('harkonnen_fort', 'harkonnen_fort', ['deep_desert', 'salt_flats'], 34, 14, 51002, 'beard_thin'),
    ('harvester_wreck', 'spice_harvester', ['deep_desert', 'erg'], 22, 8, 51003, 'beard_thin'),
    ('harkonnen_outpost', ('harkonnen_bunker', 'harkonnen_watchtower'), ['deep_desert', 'erg', 'salt_flats'], 24, 10, 51005, 'beard_thin'),
    # spacing None: a single one in the whole world, on a ring around the origin
    ('arrakeen', 'arrakeen', ['shield_wall', 'erg', 'deep_desert', 'salt_flats'], None, None, 51004, 'beard_box'),
    ('caladan_hamlet', 'caladan_hamlet', ['caladan_coast', 'caladan_forest', 'caladan_highlands'], 20, 8, 51006, 'beard_thin'),
    ('caladan_keep', 'caladan_keep', ['caladan_coast', 'caladan_forest', 'caladan_highlands'], 30, 12, 51007, 'beard_thin'),
    ('giedi_outpost', ('harkonnen_bunker', 'harkonnen_watchtower'), ['giedi_industrial', 'giedi_wastes', 'giedi_crags'], 18, 7, 51008, 'beard_thin'),
    ('giedi_factory', 'giedi_factory', ['giedi_industrial', 'giedi_wastes'], 26, 10, 51009, 'beard_thin'),
    ('kaitain_pavilion', 'kaitain_pavilion', ['kaitain_gardens', 'kaitain_parks', 'kaitain_meadows'], 26, 10, 51010, 'beard_thin'),
    ('carthag', 'carthag', ['shield_wall', 'erg', 'deep_desert', 'salt_flats'], None, None, 51011, 'beard_box'),
    ('ecological_station', 'ecological_station', ['shield_wall', 'erg'], 26, 10, 51012, 'beard_box'),
    # whole harvesters at work, built by gen_harvesters.py
    ('harvester_harkonnen', ('harvester_harkonnen', 'harvester_carryall'), ['deep_desert', 'erg'], 38, 16, 51013, 'beard_thin'),
    ('harvester_smugglers', 'harvester_smugglers', ['deep_desert', 'erg'], 46, 18, 51014, 'beard_thin'),
    ('thopter_landing', ('thopter_atreides', 'thopter_harkonnen', 'thopter_smugglers'), ['deep_desert', 'erg'], 34, 14, 51015, 'beard_thin'),
]
# Both rings draw the same angle from the world seed: Carthag stands beyond Arrakeen, in the same direction, over twice as far
RING = {'arrakeen': 12, 'carthag': 28}
for name, tpl, biomes, sp, sep, salt, adapt in S:
    if name in RING: w(f'tags/worldgen/structure/{name}.json', {'values': [f'dune:{name}']})  # looked up by the scripts
    w(f'tags/worldgen/biome/has_structure/{name}.json', {'values': [f'dune:{b}' for b in biomes]})
    w(f'worldgen/template_pool/{name}/start.json', {'fallback': 'minecraft:empty', 'elements': [{'weight': 1, 'element': {
        'element_type': 'minecraft:single_pool_element', 'location': f'dune:{k}', 'processors': 'minecraft:empty', 'projection': 'rigid'}}
        for k in ([tpl] if isinstance(tpl, str) else tpl)]})
    # Nothing with its roof above y=200: some mesas reach the build limit, which cut buildings flat, far out of reach on foot.
    # The two cities are exempt: each is unique, a refused site would leave the world without it.
    low = {'dimension_padding': {'bottom': 0, 'top': 120}} if name not in RING else {}
    w(f'worldgen/structure/{name}.json', {'type': 'minecraft:jigsaw', 'biomes': f'#dune:has_structure/{name}', 'step': 'surface_structures',
        'spawn_overrides': {}, 'terrain_adaptation': adapt, 'start_pool': f'dune:{name}/start', 'size': 1,
        'start_height': {'absolute': -1 if name != 'sietch' else 0}, 'project_start_to_heightmap': 'WORLD_SURFACE_WG',
        'max_distance_from_center': 80, 'use_expansion_hack': False, **low})
    # Harkonnen buildings stay clear of the Fremen villages: they used to overlap, houses through the roof
    clear = {'exclusion_zone': {'other_set': 'dune:fremen_village', 'chunk_count': 7}} if name.startswith(('harkonnen', 'harvester_harkonnen')) else {}
    w(f'worldgen/structure_set/{name}.json', {'structures': [{'structure': f'dune:{name}', 'weight': 1}],
        'placement': {'type': 'minecraft:random_spread', 'spacing': sp, 'separation': sep, 'salt': salt, **clear} if sp else
            {'type': 'minecraft:concentric_rings', 'distance': RING[name], 'spread': 1, 'count': 1, 'preferred_biomes': f'#dune:has_structure/{name}', 'salt': salt}})
print('ok')

# ---------- loot tables ----------
def it(i, w, a, b): return {'type': 'minecraft:item', 'name': i, 'weight': w, 'functions': [{'function': 'minecraft:set_count', 'count': {'type': 'minecraft:uniform', 'min': a, 'max': b}}] + ([{'function': 'minecraft:set_potion', 'id': 'minecraft:water'}] if i == 'minecraft:potion' else [])}
LOOTS = {
    'station': [it('minecraft:wheat_seeds', 4, 3, 10), it('minecraft:cactus', 3, 2, 6), it('minecraft:bone_meal', 3, 4, 12), it('minecraft:oak_sapling', 2, 1, 3), it('minecraft:potion', 3, 1, 2),
                it('minecraft:sugar_cane', 2, 2, 6), it('minecraft:melon_seeds', 2, 1, 4), it('dunemm:spice', 2, 1, 4), it('dune:solari', 2, 4, 14), it('minecraft:copper_ingot', 2, 2, 8)],
    'sietch': [it('dunemm:spice', 4, 2, 8), it('minecraft:dried_kelp', 3, 3, 10), it('dune:solari', 2, 3, 12), it('minecraft:string', 2, 2, 6),
               it('minecraft:leather', 2, 1, 4), it('minecraft:potion', 1, 1, 2), it('minecraft:iron_ingot', 1, 1, 3)],
    'harkonnen': [it('dune:solari', 4, 5, 20), it('minecraft:bread', 3, 2, 6), it('minecraft:iron_ingot', 3, 2, 6), it('minecraft:gunpowder', 2, 2, 8),
                  it('minecraft:copper_ingot', 2, 2, 8), it('minecraft:redstone', 1, 2, 6)],
    'harkonnen_epice': [it('dunemm:spice', 6, 8, 24), it('dune:solari', 2, 10, 30)],
    'harkonnen_capitaine': [it('dune:solari', 4, 20, 50), it('dunemm:spice', 3, 10, 20), it('minecraft:diamond', 1, 1, 3), it('minecraft:golden_apple', 2, 1, 2),
                            it('minecraft:iron_ingot', 2, 4, 10)],
    'caladan': [it('minecraft:cooked_cod', 4, 3, 8), it('minecraft:bread', 3, 2, 6), it('dune:solari', 3, 3, 12), it('minecraft:wheat', 2, 4, 10),
                it('minecraft:oak_sapling', 1, 1, 3), it('minecraft:iron_ingot', 1, 1, 4)],
    'giedi_usine': [it('minecraft:iron_ingot', 4, 4, 12), it('minecraft:coal', 3, 6, 16), it('minecraft:copper_ingot', 3, 4, 12), it('minecraft:redstone', 2, 4, 10),
                    it('dune:solari', 3, 5, 20)],
    'kaitain': [it('dune:solari', 5, 15, 40), it('minecraft:gold_ingot', 3, 3, 8), it('dunemm:spice', 2, 3, 8), it('minecraft:golden_apple', 1, 1, 2),
                it('minecraft:emerald', 1, 1, 4)],
}
for n, e in LOOTS.items():
    w(f'loot_table/chests/{n}.json', {'type': 'minecraft:chest', 'pools': [{'rolls': {'type': 'minecraft:uniform', 'min': 4, 'max': 7}, 'entries': e}]})
print('loot ok')
