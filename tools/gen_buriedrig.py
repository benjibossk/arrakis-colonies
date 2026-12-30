"""The buried harvester: dune:buried_harvester, an old Harkonnen machine the dune has swallowed up to its deck.

It is our own harvester (tools/gen_harvesters.py, drawn after the films) aged by this script: what stands under the deck
is gone, the plates are worn and torn, the sand leans on the windward side and has come in by the windows. A breach in
the lee side shows a plug of fused sand, and the engine behind it. No crew, no chest: the engine is the only find.
y = 0 replaces the top layer of sand. North (-z) is the front of the machine.
The places of the plug and of the engine are read by server_scripts/dune_buriedrig_engine.js; --check compares them.
Usage: python tools/gen_buriedrig.py [output directory]     python tools/gen_buriedrig.py --check"""
import math, os, random, re, sys, nbtlib
import structlib

HERE = os.path.dirname(os.path.abspath(__file__))
KJS = os.path.join(HERE, '..', 'server', 'kubejs')
SRC = KJS + '/data/dune/structure/harvester_harkonnen.nbt'
RULES = KJS + '/server_scripts/dune_buriedrig_engine.js'
M = 'minecraft:'; AIR = M + 'air'; SAND = M + 'sand'
W, L = 35, 53                      # box of the wreck, sand banks included
DX, DY, DZ = 4, -8, 3              # from the machine to the wreck: what is under y 8 is under the dune
CRUST = [(x, y, z) for x in (23, 24, 25) for y in (1, 2, 3) for z in (38, 39, 40)]
ENGINE = (22, 2, 39)
BREACH = (26, 31, 36, 42)          # x and z of the hole in the lee side
GONE = ('chest', 'barrel', 'spice_block', '_bed', 'lamp', 'banner', '_door', 'lever', 'button', 'ladder', 'lantern', 'seat', 'cauldron',
        'lodestone', 'stonecutter', 'grindstone', 'lectern', 'furnace', 'pressure_plate', 'fence', 'support', 'observer', 'chain', 'sand')
TORN = [(9, 19, 3.2), (24, 27, 2.6), (15, 14, 2.4)]   # holes in the roof: x, z, radius


def source():
    f = nbtlib.load(SRC); out = {}
    pal = []
    for p in f['palette']:
        pr = p.get('Properties', {})
        pal.append(str(p['Name']) + ('[' + ','.join(f'{k}={str(v)}' for k, v in sorted(pr.items())) + ']' if pr else ''))
    for b in f['blocks']:
        x, y, z = (int(v) for v in b['pos'])
        if y + DY >= 0: out[(x + DX, y + DY, z + DZ)] = pal[int(b['state'])]
    return out


def worn(st, r, p):
    """The same plate after years of blown sand: the copper turns by whole plates, not block by block"""
    n = r.random()
    if 'waxed_exposed' in st:
        plate = random.Random(p[0] // 4 * 73 + p[2] // 5 * 131 + p[1] // 2 * 17).random()
        return st.replace('waxed_exposed', 'waxed_weathered') if plate < .3 and n < .85 else st
    if st == 'create:polished_cut_dripstone': return M + 'smooth_sandstone' if n < .16 else M + 'cut_sandstone' if n < .24 else st
    if st == 'create:polished_cut_scoria': return M + 'packed_mud' if n < .2 else st
    if 'stained_glass' in st: return AIR if n < .75 else M + 'brown_stained_glass'
    return st


def bank(x, z):
    """Height of the sand: a bank against the west side and over the front, a hollow at the breach"""
    dw = max(0, 6 - x) if x < 6 else 0
    west = 3.6 * math.exp(-(dw / 2.4) ** 2) if x < 12 else 0
    west *= .55 + .45 * math.sin(z / 7.5 + .6)
    front = 4.2 * math.exp(-((z - 9) / 5.2) ** 2) * (.75 + .25 * math.cos(x / 5.))
    inside = 1.6 + 1.1 * math.sin(x / 3.1 + z / 6.3) + .8 * math.cos(z / 4.1)
    edge = min(1, x / 4, (W - 1 - x) / 4, z / 4, (L - 1 - z) / 4)
    h = max(west, front, inside if 7 < x < 27 and 8 < z < 46 else 0) * max(0, edge)
    if x >= 21 and 33 <= z <= 45: h = 0                      # the lee side stays open
    return int(round(h))


def build():
    r = random.Random(1721); t = structlib.T(); src = source()
    for p, st in src.items():
        if any(g in st for g in GONE): st = AIR
        x, y, z = p; nm = st.split('[')[0]
        if ('trapdoor' in nm or 'railing' in nm or 'rod' in nm) and r.random() < .45: st = AIR
        if y >= 4 and any(math.hypot(x - a, z - b) < c + r.random() * .9 for a, b, c in TORN): st = AIR
        if st != AIR and y >= 1 and r.random() < .035: st = AIR
        t.b[p] = worn(st, r, p) if st != AIR else AIR
    # one mast has fallen and lies across the roof
    for p in [p for p in t.b if p[1] >= 6 and p[0] < 12]: t.b[p] = AIR
    for i in range(7): t.b[(7 + i, 5, 33 + i // 2)] = M + 'polished_basalt[axis=x]'
    # the breach, and the cell of the engine
    x0, x1, z0, z1 = BREACH
    for x in range(x0, x1 + 1):
        for z in range(z0, z1 + 1):
            for y in range(0, 5): t.b[(x, y, z)] = AIR if y else SAND
    for z in range(z0 + 1, z1):
        if r.random() < .5: t.b[(x0, 4, z)] = 'create:industrial_iron_block'
    for x in range(20, 26):
        for z in range(37, 42):
            for y in range(0, 5):
                rim = z in (37, 41) or x == 20 or y in (0, 4)
                t.b[(x, y, z)] = (M + 'polished_deepslate' if (x + y + z) % 3 else 'create:industrial_iron_block') if rim else 'create:industrial_iron_block' if x == 21 else M + 'polished_blackstone_bricks'
    for p in CRUST: t.b[p] = 'dune:fused_sand'
    t.b[ENGINE] = 'dune:harvester_engine_stuck[facing=east]'
    for y in (1, 2, 3): t.b[(26, y, 37)] = t.b[(26, y, 41)] = 'create:industrial_iron_block'
    # sand: every column is full from below, so nothing falls
    for x in range(W):
        for z in range(L):
            top = bank(x, z)
            for y in range(0, 5):
                here = t.b.get((x, y, z), AIR)
                if here != AIR: continue
                if y > top: break
                if y and t.b.get((x, y - 1, z), AIR) == AIR: break
                t.b[(x, y, z)] = SAND
    for (x, y, z), st in list(t.b.items()):        # a skin of sand on the plates of the windward side
        if y in (4, 5) and st != AIR and 'slab' not in st and 'trapdoor' not in st and x < 22 and t.b.get((x, y + 1, z), AIR) == AIR and math.sin(x / 3.3 + z / 5.7) + .35 * math.sin(z / 1.9) > .7:
            t.b[(x, y + 1, z)] = M + 'smooth_sandstone_slab[type=bottom,waterlogged=false]'
    # plates blown off, half sunk around
    for x, y, z in ((31, 0, 20), (32, 0, 21), (31, 1, 21), (30, 0, 47), (31, 0, 47), (2, 0, 46), (33, 0, 33)):
        t.b[(x, y, z)] = 'create:industrial_iron_block' if x % 2 else M + 'waxed_weathered_cut_copper'
    t.b = {p: st for p, st in t.b.items() if 0 <= p[0] < W and 0 <= p[2] < L}
    return t


def check():
    js = open(RULES, encoding='utf8').read()
    want = {'w': W, 'l': L, 'h': max(p[1] for p, s in build().b.items() if s != AIR) + 1}
    for k, v in want.items(): assert re.search(rf'\b{k}: {v}\b', js), f'{k} is not {v} in dune_buriedrig_engine.js'
    lo, hi = CRUST[0], CRUST[-1]
    assert f'crust: [{list(lo)}, {list(hi)}]' in js, 'the plug is not where the rules say'
    assert f'engine: {list(ENGINE)}' in js, 'the engine is not where the rules say'
    b = build().b
    for (x, y, z), st in b.items():
        if st == SAND and y: assert b.get((x, y - 1, z), AIR) != AIR, ('sand over a hole', x, y, z)
    print('buried harvester: OK', want)


if __name__ == '__main__':
    if '--check' in sys.argv: check(); sys.exit()
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else KJS + '/data/dune/structure'
    t = build(); top = max(p[1] for p, s in t.b.items() if s != AIR)
    t.b = {p: s for p, s in t.b.items() if p[1] <= top}
    t.save('buried_harvester')
