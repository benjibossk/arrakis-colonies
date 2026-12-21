"""Moissonneuse d'épice (style Dune 2021) : remplace dune:spice_harvester.
Usage : python gen_harvester.py <datapack_root>"""
import sys, os
from nbtlib import File, Compound, List, Int, String, Double

root = sys.argv[1]; D = f'{root}/data/dune'
b = {}; nbt = {}; ent = []
def S(x, y, z, st): b[(x, y, z)] = st
def F(x1, y1, z1, x2, y2, z2, st):
    for x in range(min(x1, x2), max(x1, x2) + 1):
        for y in range(min(y1, y2), max(y1, y2) + 1):
            for z in range(min(z1, z2), max(z1, z2) + 1): b[(x, y, z)] = st
A = 'minecraft:air'
HULL = ['minecraft:gray_concrete', 'minecraft:light_gray_terracotta', 'minecraft:gray_concrete', 'minecraft:weathered_copper', 'minecraft:gray_terracotta']
def hull(x, y, z): return HULL[(x * 7 + y * 3 + z * 5) % len(HULL)]
L, W = 42, 20  # x longueur (avant = x élevé), z largeur

# chenilles : 4 bogies
for x0 in (1, 28):
    for z0 in (0, W - 5):
        F(x0, 0, z0, x0 + 12, 4, z0 + 4, 'minecraft:polished_blackstone')
        F(x0 + 1, 1, z0, x0 + 11, 3, z0, 'minecraft:iron_bars'); F(x0 + 1, 1, z0 + 4, x0 + 11, 3, z0 + 4, 'minecraft:iron_bars')
        for xx in range(x0 + 1, x0 + 12, 3):
            for zz in (z0, z0 + 4): S(xx, 2, zz, 'minecraft:polished_basalt[axis=z]')
        F(x0 + 4, 5, z0 + 1, x0 + 8, 6, z0 + 3, 'minecraft:anvil')  # suspension
# châssis
F(2, 5, 2, L - 3, 6, W - 3, 'minecraft:smooth_stone')
# coque
for x in range(3, L - 5):
    for y in range(7, 17):
        for z in range(1, W - 1):
            edge = z in (1, W - 2) or y in (7, 16) or x in (3, L - 6)
            S(x, y, z, hull(x, y, z) if edge else A)
# toit bombé
for x in range(5, L - 7):
    F(x, 17, 3, x, 17, W - 4, hull(x, 17, 0)); F(x, 18, 6, x, 18, W - 7, 'minecraft:light_gray_concrete')
# avant incliné + rampe d'aspiration
for i in range(8):
    x = L - 5 + i // 2; y = 16 - i
    F(x, y, 1, x, y, W - 2, 'minecraft:polished_andesite_stairs[facing=west]')
    F(x, 7, 1, x, y - 1, W - 2, hull(x, y, 1))
F(L - 1, 3, 1, L + 2, 4, W - 2, 'minecraft:smooth_stone_slab')
for z in range(2, W - 2, 2): F(L, 5, z, L + 2, 5, z, 'minecraft:iron_bars')
F(L - 1, 5, 2, L - 1, 6, W - 3, 'minecraft:hopper[facing=west]')
# cabine vitrée (haut avant)
F(L - 8, 15, 5, L - 6, 17, W - 6, 'minecraft:gray_stained_glass')
F(L - 10, 14, 6, L - 7, 14, W - 7, 'minecraft:polished_blackstone_slab')
S(L - 9, 15, W // 2, 'minecraft:lectern[facing=east]')
# hublots latéraux
for x in range(7, L - 8, 5):
    for z in (1, W - 2): F(x, 12, z, x + 1, 13, z, 'minecraft:gray_stained_glass')
# réservoir d'épice (intérieur)
F(10, 8, 5, 22, 13, W - 6, 'minecraft:orange_stained_glass'); F(11, 8, 6, 21, 11, W - 7, 'minecraft:orange_concrete_powder')
# couloir + sol
F(4, 8, 2, L - 7, 8, 3, 'minecraft:smooth_stone_slab'); F(4, 8, W - 4, L - 7, 8, W - 3, 'minecraft:smooth_stone_slab')
# portes latérales
for z in (1, W - 2): F(26, 8, z, 27, 10, z, A)
F(25, 7, 0, 28, 7, 0, 'minecraft:iron_trapdoor[half=top]'); F(25, 7, W - 1, 28, 7, W - 1, 'minecraft:iron_trapdoor[half=top]')
# points d'accroche du carryall
for x in (8, L - 12):
    for z in (3, W - 4):
        F(x, 18, z, x + 1, 19, z, 'minecraft:iron_block'); S(x, 20, z, 'minecraft:chain')
# cheminées / tuyères arrière
for z in (5, W - 6):
    F(2, 9, z, 2, 15, z + 1, 'minecraft:polished_deepslate'); S(2, 16, z, 'minecraft:campfire[lit=false]')
# machinerie interne
for x in range(24, 32, 2): S(x, 9, W // 2, 'minecraft:blast_furnace[facing=north]')
for pos, lt in (((30, 9, 3), 'harkonnen_epice'), ((6, 9, W - 4), 'harkonnen'), ((L - 9, 15, 6), 'harkonnen_capitaine')):
    S(*pos, 'minecraft:chest[facing=south]'); nbt[pos] = lt
for p in ((14, 9, 3), (32, 9, W - 4), (L - 10, 15, W - 8)): ent.append((p, ('harkonnen',)))

mn = [min(k[i] for k in b) for i in range(3)]; mx = [max(k[i] for k in b) for i in range(3)]
pal, idx, blocks = [], {}, []
for (x, y, z), st in sorted(b.items()):
    if st not in idx:
        nm, _, pr = st.partition('[')
        c = {'Name': String(nm)}
        if pr: c['Properties'] = Compound({k: String(v) for k, v in (kv.split('=') for kv in pr[:-1].split(','))})
        idx[st] = len(pal); pal.append(Compound(c))
    e = {'pos': List[Int]([Int(x - mn[0]), Int(y - mn[1]), Int(z - mn[2])]), 'state': Int(idx[st])}
    if (x, y, z) in nbt: e['nbt'] = Compound({'LootTable': String('dune:chests/' + nbt[(x, y, z)])})
    blocks.append(Compound(e))
ents = [Compound({'pos': List[Double]([Double(p[0] - mn[0] + .5), Double(p[1] - mn[1]), Double(p[2] - mn[2] + .5)]),
                  'blockPos': List[Int]([Int(p[i] - mn[i]) for i in range(3)]),
                  'nbt': Compound({'id': String('minecraft:marker'), 'Tags': List[String]([String('dune_spawn')] + [String(t) for t in tg])})}) for p, tg in ent]
File({'DataVersion': Int(3955), 'size': List[Int]([Int(mx[i] - mn[i] + 1) for i in range(3)]), 'palette': List[Compound](pal),
      'blocks': List[Compound](blocks), 'entities': List[Compound](ents)}, gzipped=True).save(f'{D}/structure/spice_harvester.nbt')
print('spice_harvester', len(blocks), [mx[i] - mn[i] + 1 for i in range(3)])
