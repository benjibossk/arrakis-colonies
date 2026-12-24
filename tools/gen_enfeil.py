"""Enfeil, the battlefield of House Synoche: dune:enfeil_okimora, enfeil_okimora_fallen, enfeil_trenches, enfeil_landing.

No picture of the tower is public. Confirmed: a giant black oval monolith that comes out of the ground, floats, and carries
several levels of automatic guns; beach turrets that sink; black beach under rain. The rest is ours (docs/ENFEIL.md, section 1).
The worldgen puts the first three together once in the world of Enfeil (gen_structures.py); a script lays them again for each battle.
Their jigsaw blocks lie at the bottom of the foundations: `place template` leaves them there, nobody sees them.
Coordinates: x = 0 is the middle, the attack comes from the south (+z), y = 0 the top of the sand, people stand at y = 1,
foundations down to y = -7 (ground level 8 in the file). The pieces share their width and their ground, so they join edge to edge.
Markers carry `dune_enfeil`, never `dune_spawn`: dune_camps.js would fill or delete those.
Usage: python -X utf8 tools/gen_enfeil.py [output directory]        then check_place.py <name>@8"""
import gzip, random, sys, structlib
import nbtlib
from voxkit import *
M = 'minecraft:'
BLACK = fam(M + 'polished_blackstone')
STEEL = fam(M + 'polished_deepslate'); TILE = fam(M + 'deepslate_tiles'); BRICK = fam(M + 'polished_blackstone_bricks'); STRAW = fam(M + 'dark_oak_planks')
CONC, DEEP, BASALT, ROCK, SAND = M + 'black_concrete', M + 'deepslate', M + 'smooth_basalt', M + 'blackstone', M + 'black_concrete_powder'
IRON, BARS, CHAIN = 'create:industrial_iron_block', 'createdeco:industrial_iron_bars', M + 'chain[axis=y]'
SEA, GLASS, WATER, MAGMA = M + 'sea_lantern', M + 'light_blue_stained_glass', M + 'water[level=0]', M + 'magma_block'
HALF, LOW, TOP = 36, -7, 0
# piece: [(face, z in the file, its name, the piece it joins)]
JOINTS = {'enfeil_okimora': [('south', 71, 'tower', 'trenches')], 'enfeil_trenches': [('north', 0, 'trenches', 'tower'), ('south', 55, 'trenches', 'landing')],
          'enfeil_landing': [('north', 0, 'landing', 'trenches')]}


def lamp(facing, c='blue'): return f'createdeco:{c}_industrial_iron_lamp[facing={facing},inverted=true,lit=true]'
def rod(facing, end='nothing'): return f'createbigcannons:steel_autocannon_barrel[facing={facing},end={end},assembled=false]'
def noise(seed, step):
    """Smooth random field between 0 and 1."""
    r = random.Random(seed); g = {}
    def f(x, z):
        i, j = x // step, z // step; u, w = x / step - i, z / step - j; u, w = u * u * (3 - 2 * u), w * w * (3 - 2 * w)
        for a in (i, i + 1):
            for b in (j, j + 1):
                if (a, b) not in g: g[a, b] = random.Random(f'{seed}/{a}/{b}').random()
        return (g[i, j] * (1 - u) + g[i + 1, j] * u) * (1 - w) + (g[i, j + 1] * (1 - u) + g[i + 1, j + 1] * u) * w
    return f


class E(V):
    def mark(s, x, y, z, *tags): super().mark(x, y, z, *tags)
    def save(s, name):
        super().save(name); p = f'{structlib.OUT}/{name}.nbt'; f = nbtlib.load(p)
        for e in f['entities']: e['nbt']['Tags'] = nbtlib.List[nbtlib.String]([nbtlib.String('dune_enfeil' if t == 'dune_spawn' else t) for t in e['nbt']['Tags']])
        for face, z, me, other in JOINTS.get(name, []):
            i = next(b for b in f['blocks'] if [int(v) for v in b['pos']] == [HALF, 1, z]); was = f['palette'][int(i['state'])]['Name']
            f['palette'].append(nbtlib.Compound({'Name': nbtlib.String(M + 'jigsaw'), 'Properties': nbtlib.Compound({'orientation': nbtlib.String(face + '_up')})}))
            i['state'] = nbtlib.Int(len(f['palette']) - 1)
            i['nbt'] = nbtlib.Compound({k: nbtlib.String(v) for k, v in {'id': M + 'jigsaw', 'name': f'dune:enfeil/{me}', 'target': f'dune:enfeil/{other}',
                'pool': f'dune:enfeil_battlefield/{other}' if me == 'trenches' else M + 'empty', 'final_state': str(was), 'joint': 'aligned'}.items()})
        with open(p, 'wb') as o, gzip.GzipFile('', 'wb', mtime=0, fileobj=o) as g: f.write(g)       # same input, same bytes
    def ground(s, z1, z2, seed, dry=lambda x, z: False):
        """Flat black sand and sheets of rain water. Sand next to water would harden: concrete there."""
        n, m, j = noise(seed, 9), random.Random(seed), noise(seed + 'j', 5)
        wet = {(x, z) for x in range(-HALF + 2, HALF - 2) for z in range(z1 + 2, z2 - 1) if n(x, z) > .69 and not any(dry(x + int(9 * j(x + o, z)) - 4, z + int(9 * j(x, z + o)) - 4) or dry(x, z) for o in (0, 50))}
        for x in range(-HALF, HALF):
            for z in range(z1, z2 + 1):
                for y in range(LOW, TOP): s.b[x, y, z] = DEEP if y < -2 else BASALT
                near = any((x + i, z + k) in wet for i in (-1, 0, 1) for k in (-1, 0, 1))
                s.b[x, TOP, z] = WATER if (x, z) in wet else CONC if near else SAND if m.random() < .97 else BASALT
                if (x, z) in wet: s.b[x, TOP - 1, z] = CONC
    def drain(s, x, z):
        """Nothing wet beside a hole that is about to be dug."""
        for i in range(-1, 2):
            for k in range(-1, 2):
                if s.get(x + i, TOP, z + k) == WATER: s.b[x + i, TOP, z + k] = CONC
    def crater(s, cx, cz, r, hot=False):
        for x in range(cx - r - 1, cx + r + 2):
            for z in range(cz - r - 1, cz + r + 2):
                d = ((x - cx) ** 2 + (z - cz) ** 2) ** .5
                if d > r + .8: continue
                s.drain(x, z); deep = 0 if d > r - .2 else 1 if d > r - 1.6 else 2
                for y in range(TOP - deep + 1, TOP + 1): s.b[x, y, z] = AIR
                s.b[x, TOP - deep, z] = MAGMA if hot and d < 1.2 else ROCK if (x * 7 + z * 3) % 4 else BASALT


# ---------- the Okimora ----------
CY, RX, RY, RZ = 29, 14, 21, 9
HULL = ellipsoid(.5, CY, .5, RX, RY, RZ)
def depth(x, y, z): return float(HULL(np.array(x + .5), np.array(y + .5), np.array(z + .5)))
FLOORS = (14, 20, 26, 32, 38, 44)
PIT = 4
def in_pit(x, z, g=0.): return ((x) / (19 + g)) ** 2 + ((z) / (15 + g)) ** 2 < 1


def pit(v, burnt=False):
    for x in range(-22, 23):
        for z in range(-18, 19):
            if not in_pit(x, z, 2): continue
            v.drain(x, z)
            if in_pit(x, z):
                for y in range(-PIT + 1, TOP + 1): v.b[x, y, z] = AIR
                r = (x * x + z * z) ** .5
                v.b[x, -PIT, z] = (MAGMA if (x * 5 + z * 11) % 7 < 2 else ROCK) if burnt and r < 9 else STEEL[0] if int(r) % 4 else TILE[0]
            else:
                for y in range(-PIT, TOP + 1): v.b[x, y, z] = TILE[0] if y == TOP or in_pit(x, z, 1) else BASALT
    for d in (1, -1):                                          # broad steps, north and south
        for i in range(PIT):
            for x in range(-3, 4):
                z = d * (14 - i)
                for y in range(-PIT, -i): v.b[x, y, z] = BRICK[0]
                for y in range(-i, TOP + 1): v.b[x, y, z] = AIR
    if not burnt:
        for x, z in ((-10, 13), (10, 13), (-10, -13), (10, -13), (-17, 7), (17, 7), (-17, -7), (17, -7)):
            if v.get(x, TOP, z) == TILE[0]: v.b[x, TOP, z] = SEA


def lids(v, low=False):
    """The two leaves that covered the pit, thrown open."""
    a = np.radians(12 if low else 48); c, s = np.cos(a), np.sin(a)
    for d in (1, -1):
        def f(X, Y, Z, d=d):
            U = np.where(d > 0, X, 1 - X) - 21; u = U * c + Y * s; w = -U * s + Y * c
            return np.maximum.reduce([np.abs(w - .6) - .9, -u - 1, np.hypot(np.maximum(u, 0) / 15, (Z - .5) / 13) * 13 - 13])
        v.sculpt(f, (min(20 * d, 35 * d), 1, -14, max(20 * d, 35 * d), 14, 14), lambda x, y, z: BLACK if abs(z) % 5 else STEEL)


def surface(v, x, y, z, dx, dz):
    """Outermost full block of the hull seen from outside along (dx, dz)."""
    for t in range(20, 0, -1):
        s = v.get(x + dx * t, y, z + dz * t)
        if s and s != AIR and '_stairs' not in s and '_slab' not in s: return t
    raise ValueError((x, y, z))


def gun(v, floor, x0, z0, face, live=True):
    """Twin automatic gun in its port. x0, z0: a point of the axis of fire inside the hull."""
    dx, _, dz = DIRS[face]; y = floor + 2; t = surface(v, x0, y, z0, dx, dz); sx, sz = abs(dz), abs(dx)
    def at(side, h, k): return x0 + dx * (t + k) + sx * side, y + h, z0 + dz * (t + k) + sz * side
    for side in range(-2, 3):                                  # steel surround, then the port
        for h in range(-1, 3):
            for k in range(-3, 3):
                p = at(side, h, k); old = v.b.get(p, AIR)
                if abs(side) == 2 or h == 2:
                    if old != AIR and k > -2 and '_s' not in old.partition('[')[0][-7:]: v.b[p] = STEEL[0]
                elif p in v.b or k < 0: v.b[p] = AIR
    for side in (-1, 0, 1):
        for k in (-1, 0): v.b[at(side, -1, k)] = TILE[0]       # sill
        v.b[at(side, 0, -1)] = IRON
    for side in (-1, 1):
        for k in (0, 1, 2): v.b[at(side, 0, k)] = rod(face, 'flanged' if k == 2 else 'nothing')
    v.b[at(0, 0, 0)] = lamp(face)
    v.b[at(0, 1, -1)] = f'{TILE[2]}[type=bottom]'
    if live: v.mark(*at(0, -1, -2), 'turret', face)
    for side in (-1, 0, 1):                                    # the gunner has a floor
        for k in (-2, -3): v.b.setdefault(at(side, -2, k), TILE[0])


def okimora():
    v = E(); v.ground(-HALF, HALF - 1, 'okimora', lambda x, z: in_pit(x, z, 4) or abs(x) > 18 and abs(z) < 16); pit(v); lids(v)
    v.sculpt(HULL, (-15, 7, -10, 15, 51, 10), lambda x, y, z: BLACK, shell=1.5)
    for (x, y, z), b in list(v.b.items()):                     # a thin black line at each level
        if y in FLOORS and b == BLACK[0] and (abs(x) > 1 or abs(z) > 1): v.b[x, y, z] = CONC
    for y in FLOORS:
        for x in range(-14, 15):
            for z in range(-9, 10):
                if v.get(x, y, z) == AIR:
                    edge = depth(x, y, z) > -2.6
                    if y == 32 and abs(x) <= 3 and abs(z) <= 3: continue
                    v.b[x, y, z] = STEEL[0] if edge else TILE[0]
    for y in FLOORS:                                           # guns: three on each broad face, one at each end
        wide = y in (20, 26, 32, 38); step = 7 if wide else 4
        for f in ('south', 'north'):
            for x0 in ((-step, 0, step) if wide else (-step, step)): gun(v, y, x0, 0, f)
        if wide: gun(v, y, 0, 0, 'east'); gun(v, y, 0, 0, 'west')
    v.fill(-3, 45, -1, 3, 46, 1, AIR)                          # crawlway between the two top gun rooms
    for d in (1, -1):                                          # two masts with a ladder: the only way up
        top = 45 if d > 0 else 27
        for y in range(-PIT + 1, top + 1):
            v.b[6 * d, y, 0] = CONC if y < 13 else STEEL[0]
            v.b[5 * d, y, 0] = f'createdeco:industrial_iron_ladder[facing={"west" if d > 0 else "east"},waterlogged=false]'
        v.b[6 * d, top + 1, 0] = lamp('up'); v.b[5 * d, top + 1, 0] = AIR
    for x in (-9, 9):                                          # it floats: four slack moorings
        for z in (-3, 3):
            y = -PIT + 1; v.b[x, y - 1, z] = IRON
            while v.get(x, y, z) in (None, AIR): v.b[x, y, z] = CHAIN; y += 1
    for x in range(-2, 3):                                     # under the belly: where the stone burner goes
        for z in range(-2, 3): v.b[x, -PIT, z] = SEA if abs(x) == abs(z) == 2 else M + 'chiseled_polished_blackstone' if x == z == 0 else BRICK[0]
    for x in range(-3, 4):                                     # belly light, so that the spot is seen from the steps
        for z in range(-1, 2):
            if (x + z) % 2 == 0 and v.get(x, 8, z) not in (None, AIR): v.b[x, 8, z] = SEA
    # core: a column of light through two levels
    for y in range(26, 38):
        for x in range(-1, 2):
            for z in range(-1, 2):
                r = abs(x) + abs(z); mid = 28 <= y <= 35
                if r == 2: v.b[x, y, z] = STEEL[0] if not mid else BARS if y in (28, 35) else AIR
                elif r == 1: v.b[x, y, z] = GLASS if mid else IRON
                else: v.b[x, y, z] = SEA if mid else IRON
    for x in range(-4, 5):                                     # gallery rail around the well of level 32
        for z in range(-4, 5):
            if max(abs(x), abs(z)) == 4 and v.get(x, 32, z) not in (None, AIR) and v.get(x, 33, z) == AIR: v.b[x, 33, z] = BARS
    for y in FLOORS:                                           # light under every ceiling, ammunition along the shell
        for x, z in ((-3, 2), (3, -2), (-9, 0), (9, 0)):
            c = y + 5
            if v.get(x, c, z) == AIR and v.get(x, c + 1, z) not in (None, AIR): v.b[x, c, z] = lamp('down')
        for x, z in ((-10, 3), (10, -3), (-10, -3), (10, 3), (-7, -1), (7, 1)):
            if v.get(x, y, z) not in (None, AIR) and v.get(x, y + 1, z) == AIR: v.b[x, y + 1, z] = M + 'barrel[facing=up,open=false]'
    v.chest(-3, 39, -3, 'south', 'enfeil'); v.chest(0, 45, -1, 'south', 'enfeil'); v.banner(-2, 39, 3, 'synoche', 8); v.banner(2, 39, 3, 'synoche', 8)
    v.b[0, 39, 2] = M + 'cartography_table'
    v.ent.insert(0, (3, 27, 0, ('core',)))
    v.mark(0, -PIT + 1, 0, 'burner'); v.mark(0, 39, 0, 'officer')
    for p in ((-3, 15, 0), (2, 21, 1), (-4, 27, 2), (-6, 33, 2), (3, 39, -2)): v.mark(*p, 'knight')
    for x, z in ((-8, 6), (8, 6), (-8, -6), (8, -6)): v.mark(x, -PIT + 1, z, 'guard')
    for x, z in ((-16, 27), (0, 31), (16, 27)):                # where the three shield piercers are planted
        v.drain(x, z)
        for i in (-1, 0, 1):
            for k in (-1, 0, 1): v.b[x + i, TOP, z + k] = TILE[0] if i or k else M + 'chiseled_polished_blackstone'
        v.mark(x, 1, z, 'piercer')
    return v


def fallen(standing):
    """The same ground after the stone burner: the hull lies across its pit, broken in two."""
    v = E(); v.ground(-HALF, HALF - 1, 'okimora', lambda x, z: in_pit(x, z, 4) or abs(x) > 18 and abs(z) < 16); pit(v, True); lids(v, True)
    n = noise('break', 3); a = np.radians(14); c, s = np.cos(a), np.sin(a)
    def lying(cx, cy, k):
        def f(X, Y, Z):
            U, W = X - cx, Y - cy; return (np.sqrt(((U * c + k * W * s) / 21) ** 2 + ((-k * U * s + W * c) / 12) ** 2 + ((Z - .5) / 9) ** 2) - 1) * 9
        return f
    def half(k):
        body = lying(7 * k, 4.5, -k)
        def f(X, Y, Z):
            cut = 4 + 4 * np.vectorize(lambda y, z: n(int(y // 1), int(z // 1)))(Y, Z)
            return np.maximum(body(X, Y, Z), cut - k * (X - .5))
        return f
    for k in (1, -1):
        v.sculpt(half(k), (-29, -PIT + 1, -10, 29, 24, 10), lambda x, y, z: BLACK if (x * 13 + y * 7 + z * 5) % 11 else fam(M + 'blackstone'), shell=1.5)
        for x in range(4, 22, 6):                              # its floors are walls now
            for y in range(-PIT + 1, 18):
                for z in range(-8, 9):
                    if v.get(x * k, y, z) == AIR and lying(7 * k, 4.5, -k)(x * k + .5, y + .5, z + .5) < -1.5 and (abs(z) > 2 or y > 3): v.b[x * k, y, z] = TILE[0]
    for x0, y in ((-20, 2), (-13, 4), (-13, 10), (13, 3), (12, 9), (19, 3)):
        for f in ('south', 'north'): gun(v, y, x0, 0, f, False)
    for p, b in list(v.b.items()):                             # its lights are out
        if b.startswith('createdeco:blue_'): v.b[p] = b.replace('lit=true', 'lit=false').replace('inverted=true', 'inverted=false')
    r = random.Random('wreck')
    for x in range(-16, 17):                                   # debris you can walk on
        for z in range(-12, 13):
            if v.get(x, -PIT + 1, z) in (None, AIR) and in_pit(x, z, -1) and not (abs(z) <= 2 or abs(x) <= 3) and r.random() < .3:
                v.b[x, -PIT + 1, z] = r.choice((ROCK, BASALT, BRICK[0], IRON))
    for x, z, h in ((0, 3, 2), (1, -3, 3), (-1, -4, 1)):          # stumps of the core
        for y in range(-PIT + 1, -PIT + 1 + h): v.b[x, y, z] = GLASS if y % 2 else IRON
    for x, z, q in ((-24, 22, 4), (18, 24, 3), (25, -24, 4), (-15, -27, 3)): v.crater(x, z, q, True)
    v.chest(-2, -PIT + 1, 5, 'south', 'enfeil')
    v.mark(0, -PIT + 1, 0, 'burner'); v.mark(0, 1, 18, 'melee'); v.mark(-12, 1, 20, 'melee'); v.mark(12, 1, 20, 'melee'); v.mark(0, 1, -18, 'officer')
    for p in standing.b:                                       # placing this piece over the other one removes all of it
        v.b.setdefault(p, AIR)
    return v


# ---------- the beach ----------
def beach_turret(v, x, z):
    """Raised position. It closes and sinks: the shaft under it is empty."""
    for i in range(-3, 4):
        for k in range(-3, 4):
            d = (i * i + k * k) ** .5
            if d > 3.3: continue
            v.drain(x + i, z + k); v.b[x + i, TOP, z + k] = TILE[0] if d > 2.3 else STEEL[0]
            if d < 1.5:
                for y in range(-4, 0): v.b[x + i, y, z + k] = AIR if (i or k) else IRON
    v.sculpt(inter(ellipsoid(x + .5, 1, z + .5, 2.5, 3, 2.5), plane(0, -1, 0, -1)), (x - 3, 1, z - 3, x + 3, 4, z + 3), lambda *p: BLACK)
    for i in (-1, 1):
        for k in (2, 3, 4): v.b[x + i, 2, z + k] = rod('south', 'flanged' if k == 4 else 'nothing')
    v.b[x, 2, z + 2] = IRON; v.b[x, 2, z + 3] = lamp('south'); v.mark(x, 1, z - 4, 'beach_turret', 'south')


def stakes(v, x, z):
    """Black cross stakes against ships that land."""
    for i, h in ((-1, 1), (0, 2), (1, 1)):
        v.drain(x + i, z); v.b[x + i, TOP, z] = BASALT
        for y in range(1, h + 1): v.b[x + i, y, z] = M + 'polished_blackstone_wall'


def rock(v, x, z, rx, ry, rz):
    v.sculpt(ellipsoid(x + .5, 0, z + .5, rx, ry, rz), (x - rx - 1, 1, z - rz - 1, x + rx + 1, ry + 1, z + rz + 1), lambda a, y, b: fam(M + 'blackstone') if (a + 2 * y + b) % 3 else BASALT, keep=True)
    for i in range(-rx, rx + 1):
        for k in range(-rz, rz + 1):
            if (i / rx) ** 2 + (k / rz) ** 2 < 1: v.drain(x + i, z + k); v.b[x + i, TOP, z + k] = BASALT


def sentry(v, x, z):
    """A post under a wide cone: the hat of the warriors as a roof."""
    for i in (-2, 2):
        for k in (-2, 2): v.fill(x + i, 1, z + k, x + i, 4, z + k, M + 'dark_oak_fence')
    v.sculpt(lambda X, Y, Z: np.maximum.reduce([np.hypot(X - x - .5, Z - z - .5) - (9.2 - Y) * 1.35, 4.4 - Y + 0 * X, Y - 9]), (x - 6, 4, z - 6, x + 6, 9, z + 6), lambda *p: STRAW, shell=1.2)
    for i in range(-3, 4):
        for k in range(-3, 4): v.drain(x + i, z + k); v.b[x + i, TOP, z + k] = STRAW[0] if max(abs(i), abs(k)) < 3 else BASALT
    v.b[x, 5, z] = lamp('down'); v.b[x, 6, z] = STRAW[0]; v.mark(x, 1, z, 'archer')


def trenches():
    Z1, Z2 = -28, 27; v = E(); cut = set()
    def run(x1, z1, x2, z2):
        for x in range(min(x1, x2) - 1, max(x1, x2) + 2):
            for z in range(min(z1, z2) - 1, max(z1, z2) + 2): cut.add((x, z))
    zz = [(-30, 9), (-20, 9), (-20, 5), (-8, 5), (-8, 9), (8, 9), (8, 5), (20, 5), (20, 9), (30, 9)]       # front line, with traverses
    for (a, b), (c, d) in zip(zz, zz[1:]): run(a, b, c, d)
    run(-26, -10, 26, -10); run(-14, 5, -14, -10); run(14, 5, 14, -10); run(0, -10, 0, -20)
    v.ground(Z1, Z2, 'trenches', lambda x, z: any((x + i, z + k) in cut for i in (-3, 0, 3) for k in (-3, 0, 3)) or z < -10 and abs(x) < 20)
    rooms = {(x * s, z) for s in (1, -1) for x in range(5, 14) for z in range(-21, -13)}; doors = {(9 * s, z) for s in (1, -1) for z in (-13, -12)}
    for x, z in cut | rooms | doors: v.drain(x, z)
    for x, z in cut | rooms | doors:
        for y in (-2, -1, 0): v.b[x, y, z] = AIR
        v.b[x, -3, z] = STRAW[0] if (x + z) % 5 else BRICK[0]
        for i in (-1, 0, 1):
            for k in (-1, 0, 1):
                p = x + i, z + k
                if p not in cut and p not in rooms and p not in doors:
                    for y in (-3, -2, -1, 0): v.b[p[0], y, p[1]] = BRICK[0] if y == 0 or (p[0] * 3 + p[1] * 5 + y) % 4 else TILE[0]
    for x, z in sorted(cut):                                   # firing step and parapet towards the landing
        if (x, z + 1) not in cut and z > -3 and abs(abs(x) - 14) > 1:
            v.b[x, -2, z] = BRICK[0]
            if x % 9 == 4: v.b[x, 0, z + 1] = AIR; v.b[x, -1, z + 1] = BRICK[0]                    # way out
            elif x % 3: v.b[x, 1, z + 1] = f'{BRICK[2]}[type=bottom]'
    for i in range(2):                                         # ramps: rear exit, both ends of the second line
        for d in (-1, 0, 1):
            for j in range(i + 1):
                v.b[d, -2 + j, -20 - i] = BRICK[0]; v.b[-26 - i, -2 + j, -10 + d] = BRICK[0]; v.b[26 + i, -2 + j, -10 + d] = BRICK[0]
            if i:
                v.b[d, 0, -21] = v.b[-27, 0, -10 + d] = v.b[27, 0, -10 + d] = AIR
    for s in (1, -1):                                          # two half-buried blockhouses
        v.sculpt(inter(ellipsoid(9 * s + .5, 0, -17, 7, 5, 6.5), plane(0, -1, 0, -1)), (9 * s - 8, 1, -24, 9 * s + 8, 5, -10), lambda *p: BLACK, shell=1.2)
        for z in (-13, -12): v.b[9 * s, 1, z] = v.b[9 * s, 0, z] = AIR
        for x in (6, 12): v.b[x * s, 1, -20] = lamp('up') ; v.fill(x * s, -2, -20, x * s, 0, -20, STEEL[0])
        for x in (7, 9, 11): v.b[x * s, 3, -17] = lamp('down')
    v.banner(8, -2, -21, 'synoche', 0); v.banner(10, -2, -21, 'synoche', 0); v.b[9, -2, -20] = M + 'cartography_table'; v.chest(13, -2, -17, 'west', 'enfeil')
    for x, z in ((-13, -19), (-13, -18), (-13, -16), (-5, -16), (-5, -15), (-8, -21), (-9, -21)): v.b[x, -2, z] = M + 'barrel[facing=up,open=false]'
    v.b[-13, -1, -18] = M + 'barrel[facing=up,open=false]'; v.b[-10, -2, -21] = M + 'smithing_table'
    for x in range(-29, 30, 7):                                # low blue light in the front line
        for z in range(10, 3, -1):
            if (x, z) in cut and (x, z - 1) not in cut: v.b[x, -1, z] = lamp('south')
    for x, z in ((-25, 19), (-9, 21), (9, 21), (25, 19)): beach_turret(v, x, z)
    for x, z in ((-17, 25), (-1, 26), (17, 25), (-32, 24), (32, 24), (-17, 15), (17, 15)): stakes(v, x, z)
    for x, z, q in ((0, 17, 3), (-18, 20, 3), (17, 20, 3), (-30, 17, 3), (31, 17, 3), (-24, -2, 3), (3, -3, 3), (25, -2, 3)): v.crater(x, z, q)
    sentry(v, -25, -20); sentry(v, 25, -20)
    v.ent.insert(0, (9, -2, -17, ('officer',)))
    for x, z in ((-28, 9), (-16, 5), (0, 9), (16, 5), (28, 9), (-9, -17), (0, -10)): v.mark(x, -2, z, 'guard')
    for x, z in ((-23, 9), (-4, 9), (4, 9), (23, 9)): v.mark(x, -2, z, 'archer')
    return v


def landing():
    Z1, Z2 = -24, 23; v = E(); shore = noise('shore', 11)
    pad = lambda x, z: abs(x) <= 22 and -20 <= z <= 13
    v.ground(Z1, Z2, 'landing', lambda x, z: pad(x, z) or z > 11)
    # two pools left by the tide: ankle deep, then waist deep, sand between them, no straight edge
    pools = ((-24, 17, 7, 3.6), (-15, 15, 8, 3.2), (-9, 18, 5, 2.4), (12, 18, 6, 3), (20, 16, 9, 4.2), (28, 18, 4, 2.6))
    sea = {(x, z) for x in range(-HALF + 3, HALF - 3) for z in range(11, Z2 - 1) if not pad(x, z) and any(((x - a) / p) ** 2 + ((z - b) / q) ** 2 < .75 + .5 * shore(x, z) for a, b, p, q in pools)}
    sea = {(x, z) for x, z in sea if sum((x + i, z + k) in sea for i in (-1, 0, 1) for k in (-1, 0, 1)) > 3}
    for x, z in sorted(sea):
        for i in (-1, 0, 1):
            for k in (-1, 0, 1):
                if (x + i, z + k) not in sea and v.get(x + i, TOP, z + k) != WATER: v.b[x + i, TOP, z + k] = CONC
        deep = all((x + i, z + k) in sea for i in range(-2, 3) for k in range(-2, 3)); v.b[x, TOP, z] = WATER; v.b[x, TOP - 1, z] = WATER if deep else CONC
        if deep: v.b[x, TOP - 2, z] = CONC
    for a in ((-27, -4, 6, 5, 4), (-31, 3, 4, 3, 5), (27, 0, 5, 4, 6), (30, -8, 4, 6, 3), (-22, 9, 3, 2, 2), (23, 11, 3, 2, 2)): rock(v, *a)
    for x, z, q in ((-22, -15, 3), (21, -16, 3), (-31, -14, 2), (31, -18, 3)): v.crater(x, z, q)
    for x, z in ((-20, -22), (-7, -23), (7, -23), (20, -22), (-33, -9), (33, 9)): stakes(v, x, z)
    v.mark(0, 1, -2, 'landing'); v.mark(0, 1, -16, 'muster'); v.mark(-20, 1, 1, 'respawn'); v.mark(20, 1, 3, 'burner_case')
    for x in (-10, 0, 10): v.mark(x, 1, -19, 'counter_attack')
    return v


if __name__ == '__main__':
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
    t = okimora(); f = fallen(t); t.save('enfeil_okimora'); f.save('enfeil_okimora_fallen'); trenches().save('enfeil_trenches'); landing().save('enfeil_landing')
