"""The bridge of the Royal Road over the gorge of the Idaho River (dune:rbr_bridge), where Leto II's cart goes down in
God Emperor of Dune. Writes the template of the gorge with its bridge (no water: dune_rbr.js pours it in the fourth age
only), the two small templates of its middle span (standing and fallen), the worldgen and the lang-free tags.
Run after tools/gen_structures.py and tools/gen_wikiplaces.py, then tools/gen_arches.py.
Usage: python -X utf8 tools/place_rbr.py [datapack root]"""
import json, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gen_wikiplaces as G
import structlib

NAME = 'rbr_bridge'
W, D = 49, 71                 # x: along the river; z: along the Royal Road
CX, CZ = 24, 35               # the middle of the bridge
G_Y = 24                      # the layer that lies on the desert: the start height is -G_Y
TOP = 34                      # air up to here, so that no dune stands in the gorge
HALF = ((5, 6), (11, 8), (17, 11), (24, 15))   # half width of the gorge up to each layer: three ledges and the rim
DECK_X = (21, 27)
SPAN_Z = (30, 40)             # the middle span: it falls
RUBBLE_X = (19, 29)
ARCH_Y, ARCH_A, ARCH_B = 8, 12.0, 13.0
# flights of steps: (distance from the middle of the gorge, first x, first layer, steps, way of climbing)
FLIGHTS = ((8, 8, 6, 6, 1), (11, 13, 12, 6, -1), (15, 8, 18, 7, 1))
LADDER_X = 4
AIR, BED = 'minecraft:air', 'minecraft:blackstone'
BRICK, OCHRUM, WEAR = 'create:cut_ochrum_bricks', 'create:ochrum', 'minecraft:tuff'
STRATA = ('minecraft:sandstone', 'minecraft:sandstone', 'minecraft:red_sandstone', 'minecraft:terracotta',
          'minecraft:sandstone', 'minecraft:yellow_terracotta', 'minecraft:red_sandstone', 'minecraft:brown_terracotta')
PAVE = 'minecraft:smooth_sandstone'
# what a player may not break inside (dune_rbr_engine.js holds the same list: tools/test_rbr.js compares them)
STONE = sorted(set(STRATA) | {BED, BRICK, OCHRUM, WEAR, PAVE, 'minecraft:red_sandstone_stairs', 'create:cut_ochrum_brick_wall',
                              'create:cut_ochrum_brick_slab'})


def noise(*v):
    h = 2166136261
    for n in v: h = ((h ^ (n & 0xffffffff)) * 16777619) & 0xffffffff
    return (h >> 7) % 1000


def half(x, y):
    """Half width of the gorge at this layer; it closes towards both ends of the template."""
    w = next(h for top, h in HALF if y <= top)
    end = min(x, W - 1 - x)
    return w if end >= 6 else (-1 if end == 0 else w - (6 - end) * 2)


def rock(x, y, z):
    s = STRATA[((y + (noise(x // 5, z // 5) % 3)) // 2) % len(STRATA)]
    return WEAR if noise(x, y, z) < 30 else s


def intrados(z):
    k = 1 - ((z - CZ) / ARCH_A) ** 2
    return ARCH_Y + ARCH_B * math.sqrt(k) if k > 0 else -1


def bridge_cell(x, y, z):
    """The block of the bridge at this cell, or None."""
    dz = abs(z - CZ)
    if not DECK_X[0] <= x <= DECK_X[1] or dz > 20 or y > G_Y + 2: return None
    side = x in DECK_X
    if y == G_Y + 1: return 'create:cut_ochrum_brick_wall' if side else None
    if y == G_Y + 2: return 'create:cut_ochrum_brick_slab[type=bottom]' if side and dz % 4 == 0 else None
    if y == G_Y: return BRICK if side or noise(x, z) < 750 else PAVE
    if y < ARCH_Y - 2 or y > G_Y or dz > HALF[3][1]: return None
    low = intrados(z)
    if y < low - 0.5: return None
    if y <= low + 1.6: return OCHRUM if dz % 3 else BRICK             # the ring of the great arch
    if dz > ARCH_A - 1 and y < ARCH_Y: return None
    # two small arched openings in each shoulder, as on the walls of Shaharah
    for ox, oy in ((11, 19), (7, 21)):
        if abs(dz - ox) <= 1 and y <= oy and y >= oy - 3 and (y < oy or dz == ox) and y > low + 2.5: return None
    return WEAR if noise(x, y, z) < 90 else BRICK


def bump(x, y, dz, side):
    """A rock standing out of a cliff face, away from the stairs, the ladders and the bridge."""
    xx = x if side < 0 else W - 1 - x
    if 3 <= xx <= 17 or DECK_X[0] - 1 <= x <= DECK_X[1] + 1 or y > G_Y - 2: return False
    return noise(x // 3, y // 3, side, 21) < 260 and noise(x, y, side, 22) < 800


def gorge():
    s = structlib.T()
    put = s.set
    for x in range(W):
        for z in range(D):
            dz = abs(z - CZ)
            road = DECK_X[0] - 1 <= x <= DECK_X[1] + 1
            for y in range(0, G_Y + 1):
                h = half(x, y)
                if y >= 2 and dz <= h and not (dz == h and bump(x, y, dz, 1 if z > CZ else -1)): put(x, y, z, AIR)
                elif dz <= max(h, 0) + 4 or (x in (0, W - 1) and dz <= HALF[3][1] + 2):
                    put(x, y, z, BED if y <= 1 else rock(x, y, z))
            if road and dz > HALF[3][1]:
                # the Royal Road on its footing
                for y in range(G_Y - 3, G_Y): put(x, y, z, rock(x, y, z))
                put(x, G_Y, z, BRICK if x in (DECK_X[0] - 1, DECK_X[1] + 1) or noise(x, z) < 120 else PAVE)
            elif dz > HALF[3][1] and dz <= HALF[3][1] + 4:
                put(x, G_Y, z, rock(x, G_Y, z) if noise(x, z) % 4 else 'minecraft:sandstone')
            # nothing hangs over the gorge nor over the road
            reach = HALF[3][1] + 4 - (noise(x // 3, z) % 3) - max(0, 6 - min(x, W - 1 - x))
            if dz <= reach: top = TOP
            elif road: top = G_Y + 7
            else: top = G_Y
            for y in range(G_Y + 1, top + 1): put(x, y, z, AIR)
    # the four corners keep the template its size whatever the ragged edge
    for x in (0, W - 1):
        for z in (0, D - 1):
            if (x, G_Y, z) not in s.b: put(x, G_Y, z, 'minecraft:sandstone')
    for x in range(DECK_X[0], DECK_X[1] + 1):
        for y in range(ARCH_Y - 2, G_Y + 3):
            for z in range(CZ - 20, CZ + 21):
                c = bridge_cell(x, y, z)
                if c: put(x, y, z, c)
    steps(s)
    return s


def steps(s):
    for side in (-1, 1):                 # north wall west of the bridge, south wall east of it
        xx = (lambda x: x) if side < 0 else (lambda x: W - 1 - x)
        # ladders out of the water, whatever its height, and a landing from their top to the first flight
        lx, facing = xx(LADDER_X), 'south' if side < 0 else 'north'
        for y in range(2, 6):
            for x in (lx - 1, lx, lx + 1):                     # walls around, so the river does not run off
                for d in (4, 5, 6, 7):
                    if (x, y, CZ + side * d) not in s.b: s.set(x, y, CZ + side * d, rock(x, y, CZ + side * d))
            for d in (4, 5): s.set(lx, y, CZ + side * d, AIR)  # the ragged cliff is cut back in front of them
        for i in range(LADDER_X, FLIGHTS[0][1] + 1):
            x = xx(i)
            for d in (6, 7, 8, 9):
                z = CZ + side * d
                if s.b.get((x, 5, z), AIR) == AIR: s.set(x, 5, z, rock(x, 5, z))
                for y in (6, 7): s.set(x, y, z, AIR)
        for y in range(2, 6):
            s.set(lx, y, CZ + side * 6, f'minecraft:ladder[facing={facing}]')
            s.set(lx, y, CZ + side * 7, rock(lx, y, CZ + side * 7))
        s.set(lx, 6, CZ + side * 6, AIR)
        for dist, x0, y0, n, way in FLIGHTS:
            z = CZ + side * dist
            facing = 'east' if (way > 0) == (side < 0) else 'west'
            for i in range(n):
                x, y = xx(x0 + way * i), y0 + i
                for below in range(y0, y): s.set(x, below, z, rock(x, below, z))
                s.set(x, y, z, f'minecraft:red_sandstone_stairs[facing={facing}]')


def span_cells():
    for x in range(RUBBLE_X[0], RUBBLE_X[1] + 1):
        for z in range(SPAN_Z[0], SPAN_Z[1] + 1):
            for y in range(2, G_Y + 3):
                yield x, y, z


def rubble(x, y, z):
    """Whether the fallen span left a block here."""
    d = math.hypot((x - CX) / 6.0, (z - CZ) / 5.5)
    high = 2 + (6.8 * (1 - d) + (noise(x, z, 5) % 3) - 1)
    return y < high


def jag(x, y, z):
    """Teeth left on the two broken ends."""
    edge = min(z - SPAN_Z[0], SPAN_Z[1] - z)
    return DECK_X[0] <= x <= DECK_X[1] and ((edge == 0 and noise(x, y, z, 9) < 420) or (edge == 1 and noise(x, y, z, 9) < 90))


def span(full):
    """The same box twice: the middle span standing, and fallen. A cell left out is left as it is in the world."""
    standing, fallen = structlib.T(), structlib.T()
    for p in span_cells():
        x, y, z = p
        was = full.b.get(p)
        heap = y <= 7 and rubble(x, y, z)
        if y < 6:
            if heap:
                fallen.set(x, y, z, BRICK if noise(x, y, z, 2) < 550 else (OCHRUM if noise(x, y, z, 3) < 600 else WEAR))
                standing.set(x, y, z, AIR)
            continue
        if was is None: continue
        standing.set(x, y, z, was)
        if heap: fallen.set(x, y, z, WEAR)
        else: fallen.set(x, y, z, was if jag(x, y, z) and was != AIR else AIR)
    # both boxes start at the same corner: dune_rbr.js places them on one point
    for t in (standing, fallen):
        for corner in ((RUBBLE_X[0], 2, SPAN_Z[0]), (RUBBLE_X[1], G_Y + 2, SPAN_Z[1])):
            if corner not in t.b: t.set(*corner, full.b.get(corner, AIR))
    return standing, fallen


def worldgen():
    biomes = ['shield_wall', 'erg']
    G.PLACES[NAME] = ({NAME: 1}, biomes, -G_Y, ('one', 14, 51099), (24, 10), (W, D), 'none')
    G.place(NAME, G.sets_in({f'dune:{b}' for b in biomes}, {NAME}))
    o = G.read(f'worldgen/structure/{NAME}.json')
    # no monster is born in the gorge
    o['spawn_overrides'] = {'monster': {'bounding_box': 'full', 'spawns': []}}
    G.w(f'worldgen/structure/{NAME}.json', o)


def main():
    structlib.OUT = os.path.join(G.D, 'structure')
    full = gorge()
    standing, fallen = span(full)
    full.save(NAME)
    standing.save('rbr_span')
    fallen.save('rbr_span_broken')
    worldgen()


if __name__ == '__main__':
    main()
