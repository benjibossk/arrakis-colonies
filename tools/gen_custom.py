"""Custom wrecks for Arrakis: crashed ornithopter, downed carryall.
Usage : python -P gen_custom.py <datapack structure folder>"""
import sys, math, random
sys.path.insert(0, __import__('os').path.dirname(__file__)); import structlib
from structlib import T

structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else '.'
A = 'minecraft:air'

def pick(r, *opts):  # weighted choice: ('block', weight), ...
    t = r.random() * sum(w for _, w in opts)
    for b, w in opts:
        t -= w
        if t <= 0: return b
    return opts[-1][0]

def dune(t, r, cx, cz, rx, rz, h, mat='minecraft:sand'):
    """Elliptical sand drift (does not replace what already exists)."""
    for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
        for z in range(int(cz - rz) - 1, int(cz + rz) + 2):
            d = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2
            if d >= 1: continue
            top = int(round(h * (1 - d) ** 0.8 + r.uniform(-.4, .4)))
            for y in range(1, top + 1):
                if (x, y, z) not in t.b: t.set(x, y, z, mat)

def ground(t, x0, z0, x1, z1):
    for x in range(x0, x1 + 1):
        for z in range(z0, z1 + 1):
            if (x, 0, z) not in t.b: t.set(x, 0, z, 'minecraft:sand')

# ======================= CRASHED ORNITHOPTER =======================
def ornithopter(seed, name, livery):
    r = random.Random(seed); t = T()
    HULL = livery['hull']; DARK = livery['dark']; ACC = livery['accent']
    L = 22  # length, nose toward +z
    def hull_block(): return pick(r, (HULL, 6), (livery['hull2'], 3), ('minecraft:coal_block', .4))
    def tilt(z): return -max(0, z - 13) // 3  # the nose digs into the sand
    body = set()
    for z in range(L):
        # half-width / height along the fuselage
        if z < 6: hw, hh = .9, 1.6           # thin tail
        elif z < 15: hw, hh = 2.4, 3.2       # passenger cabin
        else: hw, hh = 2.4 - (z - 15) * .32, 3.2 - (z - 15) * .3  # tapered cockpit
        for x in range(-3, 4):
            for y in range(0, 5):
                ex = (x / (hw + .4)) ** 2 + ((y - hh / 2) / (hh / 2 + .3)) ** 2
                if ex <= 1: body.add((x, y, z))
    for (x, y, z) in body:
        shell = any((x + dx, y + dy, z + dz) not in body for dx, dy, dz in ((1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)))
        yy = y + 2 + tilt(z)
        if not shell: t.set(x, yy, z, A); continue
        if z >= 16 and y >= 1: st = livery['glass']                      # canopy
        elif y == 0: st = DARK                                            # belly
        elif x == 0 and y >= 2: st = ACC                                  # dorsal ridge
        else: st = hull_block()
        t.set(x, yy, z, st)
    # side breach (torn off) + interior
    for z in range(8, 12):
        for y in range(3, 6): t.set(3 if (3, y, z) in t.b else 2, y, z, A)
    t.set(0, 2, 15, 'minecraft:spruce_stairs[facing=south]'); t.set(-1, 2, 13, 'minecraft:spruce_stairs[facing=south]')
    t.set(1, 2, 13, 'minecraft:spruce_stairs[facing=south]')
    t.chest(-1, 2, 9, 'east', livery['loot']); t.set(1, 2, 7, 'minecraft:barrel[facing=up]')
    t.set(-1, 2, 11, 'minecraft:redstone_lamp')
    # smoking rear nozzles
    for sx in (-2, 2):
        for z in range(3, 8):
            for dx, dy in ((0, 0), (0, 1), (sx // 2, 0), (sx // 2, 1)):
                t.set(sx + dx, 2 + dy, z, 'minecraft:polished_blackstone' if z > 3 else 'minecraft:magma_block')
    t.set(2, 4, 4, 'minecraft:campfire[lit=true]'); t.set(-2, 4, 5, 'minecraft:campfire[lit=true]')
    # dragonfly wings: 2 pairs, veins + membrane
    def wing(side, z0, length, droop=0, broken=False):
        for i in range(length):
            x = side * (3 + i)
            y = 5 + (droop * i) // length
            if broken and i > length * .55:
                y = 5 - (i - int(length * .55))  # broken wing planted in the sand
                if y < 1: break
            w = 3 if i < length - 3 else 2 if i < length - 1 else 1
            for k in range(w):
                z = z0 + k
                rib = k == 0 or i % 4 == 0
                t.set(x, y, z, livery['rib'] if rib else livery['membrane'])
    wing(1, 10, 15, droop=-1); wing(-1, 10, 13, broken=True)
    wing(1, 6, 13, droop=1);
    # rear left wing torn off, lying alongside
    for i in range(10):
        for k in range(2):
            t.set(-7 - i, 1, -3 + k + i // 4, livery['rib'] if k == 0 else livery['membrane'])
    # twisted landing skids
    for sx in (-2, 2):
        for z in range(7, 14): t.set(sx, 1, z, 'minecraft:iron_bars')
    # crater / impact furrow behind, debris, burn marks
    for z in range(-14, 0):
        for x in range(-2, 3):
            if r.random() < .7: t.set(x, 0, z, pick(r, ('minecraft:red_sand', 3), ('minecraft:gravel', 1), ('minecraft:sandstone', 1)))
    for _ in range(26):
        x, z = r.randint(-10, 10), r.randint(-16, 28)
        if (x, 1, z) in t.b or abs(x) < 4 and 0 <= z < L: continue
        t.set(x, 1, z, pick(r, ('minecraft:iron_bars', 2), (HULL, 2), ('minecraft:chain', 1), ('minecraft:polished_blackstone_slab', 2),
                         ('minecraft:light_gray_concrete_powder', 1), ('minecraft:coal_block', 1)))
    for _ in range(40):
        x, z = r.randint(-7, 7), r.randint(8, 26)
        if (x, 0, z) not in t.b: t.set(x, 0, z, pick(r, ('minecraft:black_concrete_powder', 1), ('minecraft:coal_block', 1), ('minecraft:red_sand', 2)))
    dune(t, r, 0, 23, 6, 4, 4)                 # sand piled up against the nose
    dune(t, r, 4, 9, 3, 6, 2)                  # side drift
    t.mark(-5, 1, 12, 'scavenger'); t.mark(6, 1, 3, 'scavenger')
    ground(t, -17, -16, 17, 28)
    t.save(name)

LIVERIES = {
    'ornithopter_atreides': dict(hull='minecraft:smooth_sandstone', hull2='minecraft:cut_sandstone', dark='minecraft:terracotta',
                                 accent='minecraft:waxed_cut_copper', glass='minecraft:brown_stained_glass', rib='minecraft:waxed_weathered_cut_copper_slab[type=bottom]',
                                 membrane='minecraft:smooth_sandstone_slab[type=bottom]', loot='sietch'),
    'ornithopter_harkonnen': dict(hull='minecraft:gray_concrete', hull2='minecraft:polished_deepslate', dark='minecraft:black_concrete',
                                  accent='minecraft:red_concrete', glass='minecraft:tinted_glass', rib='minecraft:polished_blackstone_slab[type=bottom]',
                                  membrane='minecraft:smooth_stone_slab[type=bottom]', loot='harkonnen'),
}

# ======================= DOWNED CARRYALL =======================
def carryall(seed, name):
    r = random.Random(seed); t = T()
    W, Lc = 13, 40  # half-span, length
    FR = 'minecraft:gray_concrete'; PL = 'minecraft:light_gray_concrete'
    def tilt(x): return (x + W) // 9  # lying on its left flank
    # frame: longitudinal beams + bays
    for z in range(Lc):
        if 17 <= z <= 19: continue                       # broken in two
        dz = 1 if z > 19 else 0                          # front part shifted
        for x in (-W, -W // 2, 0, W // 2, W):
            y = 4 + tilt(x) - (z > 19) * (z - 19) // 6
            t.set(x + dz * 2, y, z, FR); t.set(x + dz * 2, y + 1, z, PL if x in (-W, W) else FR)
        if z % 6 == 0:
            for x in range(-W, W + 1):
                y = 4 + tilt(x) - (z > 19) * (z - 19) // 6
                t.set(x + dz * 2, y, z, FR)
                if x % 3 == 0: t.set(x + dz * 2, y + 1, z, 'minecraft:iron_bars')
    # partial upper planking (plates torn off)
    panels = {}
    for z in range(Lc):
        if 16 <= z <= 20: continue
        for x in range(-W, W + 1):
            pk = (x // 4, z // 4)
            if pk not in panels: panels[pk] = r.random() < .6
            if panels[pk] and not (r.random() < .08):
                dz = 2 if z > 19 else 0
                y = 6 + tilt(x) - (z > 19) * (z - 19) // 6
                t.set(x + dz, y, z, (FR if (x + W) % 8 == 0 or z % 8 == 0 else pick(r, (PL, 12), ('minecraft:light_gray_concrete_powder', 1))))
    # front cockpit
    for x in range(-4, 5):
        for y in range(3, 8):
            for z in range(Lc, Lc + 5):
                if abs(x) == 4 or y in (3, 7) or z == Lc + 4:
                    t.set(x + 2, y - (Lc - 19) // 6, z, 'minecraft:gray_stained_glass' if y >= 5 and z == Lc + 4 else FR)
    # 4 thrusters (2 still in place, 1 torn off, 1 collapsed)
    def nacelle(cx, cy, cz, ln=9):
        for z in range(cz, cz + ln):
            for x in range(cx - 2, cx + 3):
                for y in range(cy - 2, cy + 3):
                    d = (x - cx) ** 2 + (y - cy) ** 2
                    if d <= 5: t.set(x, y, z, 'minecraft:magma_block' if z == cz and d <= 1 else
                                      'minecraft:polished_blackstone' if d >= 4 else 'minecraft:waxed_oxidized_copper' if z % 3 == 0 else 'minecraft:blackstone')
    nacelle(W + 3, 6, 2); nacelle(-W - 3, 3, 4); nacelle(W + 6, 2, 26)
    nacelle(-W - 8, 2, 30, 7)   # torn off, rolled away
    t.set(W + 3, 9, 3, 'minecraft:campfire[lit=true]'); t.set(-W - 8, 5, 31, 'minecraft:campfire[lit=true]')
    # dangling lifting clamps, crushed spice container below
    for x in range(-5, 6):
        for z in range(8, 15):
            for y in range(1, 4):
                if abs(x) == 5 or z in (8, 14) or y == 3:
                    t.set(x, y, z, pick(r, ('minecraft:orange_terracotta', 4), ('minecraft:waxed_exposed_copper', 2), ('minecraft:rust', 0) if False else ('minecraft:brown_terracotta', 2)))
    t.chest(0, 1, 11, 'south', 'harkonnen_epice'); t.chest(2, 1, 12, 'south', 'harkonnen')
    t.set(-2, 1, 10, 'minecraft:barrel[facing=up]')
    for x in (-5, 5):
        for y in range(4, 7): t.set(x, y, 11, 'minecraft:chain')
    # debris and burn marks
    for _ in range(70):
        x, z = r.randint(-W - 12, W + 12), r.randint(-8, Lc + 10)
        if (x, 1, z) not in t.b and r.random() < .6:
            t.set(x, 1, z, pick(r, (PL, 2), ('minecraft:iron_bars', 2), ('minecraft:polished_blackstone_slab', 2), ('minecraft:chain', 1)))
        if (x, 0, z) not in t.b: t.set(x, 0, z, pick(r, ('minecraft:black_concrete_powder', 1), ('minecraft:red_sand', 2), ('minecraft:coal_block', 1)))
    dune(t, r, -W - 2, 18, 5, 14, 5); dune(t, r, 4, Lc + 3, 9, 5, 5); dune(t, r, W + 1, 12, 3, 8, 3)
    t.mark(0, 1, 5, 'harkonnen', 'harkonnen_g'); t.mark(6, 1, 16, 'harkonnen', 'harkonnen_g')
    t.mark(-6, 1, 24, 'harkonnen', 'harkonnen_chef')  # an officer: 'harkonnen_capitaine' is the Warden of the forts
    ground(t, -W - 14, -9, W + 14, Lc + 11)
    t.save(name)

for n, lv in LIVERIES.items(): ornithopter(sum(map(ord, n)), n, lv)
carryall(4242, 'carryall_wreck')
