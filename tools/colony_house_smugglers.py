"""House style of the Smugglers: a canyon town made of what fell from the sky.
Containers, tanks, cranes, canvas halls and one great freighter, all leaning on the rock behind them; every level bolts one more piece on.
Curved pieces (hulls, tanks, rock, vaults) are sampled on half blocks and turned into the nearest stair or slab: see form()."""
import math, re, zlib
import colony_styles as cs
import colony_huts as ch

AIR, SUB, SOLID, DIR, OPP = cs.AIR, cs.SUB, cs.SOLID, cs.DIR, cs.OPP
HULL, HULL2, ROCK, OLD, COP = 'create:cut_tuff', 'create:polished_cut_tuff', 'create:cut_dripstone', 'minecraft:waxed_exposed_cut_copper', 'minecraft:waxed_cut_copper'
IRON, RUST, BASALT = 'create:industrial_iron_block', 'create:weathered_iron_block', 'minecraft:polished_basalt[axis=y]'
FAN = 'create:encased_fan[facing={}]'
MUD, BROWN, OCHRE = 'minecraft:packed_mud', 'minecraft:brown_terracotta', 'minecraft:yellow_terracotta'
AMBER, RED = 'minecraft:orange_stained_glass', 'minecraft:red_stained_glass'
CLOTH = ('minecraft:brown_wool', 'minecraft:orange_wool', 'minecraft:light_gray_wool')
MESH = 'createdeco:industrial_iron_mesh_fence'
SHAPED = {HULL, HULL2, ROCK, OLD, COP}                                 # full blocks which have a stair and a slab
def sheet(m, axis='y'): return f'createdeco:{m}_sheet_metal[axis={axis}]'
def girder(axis='y'): return f'create:metal_girder[axis={axis},bottom=true,top=true,waterlogged=false,x={str(axis == "x").lower()},z={str(axis == "z").lower()}]'
def noise(*v): return zlib.crc32(repr(v).encode()) % 1000 / 1000


def shapes():
    """Every stair and slab as the set of half cells (x, y, z) it fills."""
    cube = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]; out = [('', frozenset(cube))]
    corner = {('south', 'straight'): lambda i, k: k, ('north', 'straight'): lambda i, k: not k, ('east', 'straight'): lambda i, k: i, ('west', 'straight'): lambda i, k: not i,
              ('south', 'outer_left'): lambda i, k: k and i, ('south', 'outer_right'): lambda i, k: k and not i, ('north', 'outer_left'): lambda i, k: not k and not i, ('north', 'outer_right'): lambda i, k: not k and i,
              ('south', 'inner_left'): lambda i, k: k or i, ('south', 'inner_right'): lambda i, k: k or not i, ('north', 'inner_left'): lambda i, k: not k or not i, ('north', 'inner_right'): lambda i, k: not k or i}
    for h, low in (('bottom', 0), ('top', 1)):
        out.append((f'_slab[type={h},waterlogged=false]', frozenset(c for c in cube if c[1] == low)))
        for (f, sh), test in corner.items(): out.append((f'_stairs[facing={f},half={h},shape={sh},waterlogged=false]', frozenset(c for c in cube if c[1] == low or test(c[0], c[2]))))
    return out
SHAPES, BEST = shapes(), {}


class SmugglersCanyon(ch.Town, cs.Atreides):
    """Canyon town of the smugglers."""
    id, name = 'smugglers_canyon', 'Smugglers - Canyon Town'
    desc = 'Smugglers of Arrakis: ship hulls, stacked containers, tanks, cranes and canvas leaning on the rock of a hidden canyon.'
    WALL, FOOT, STAIR, TRIM, DARK = HULL, HULL2, HULL + '_stairs', RUST, IRON
    PAVE, FLOOR, GLASS, WOOD, PLANK, WOOD_LOG = MUD, 'dunemm:mesquite_planks', 'minecraft:orange_stained_glass_pane', 'dunemm:mesquite', 'dunemm:mesquite_planks', 'dunemm:mesquite_log'
    LANTERN, FENCE, RUG, HOUSES = 'minecraft:lantern', MESH, 'minecraft:brown_carpet', ('contrebande',)

    # ------------------------------------------------------------ tools
    def put(s, p, x, y, z, b):
        """Decoration: never leaves the footprint, never lands in a room, a doorway or an existing block."""
        if 0 <= x < p.sx and 0 <= z < p.sz and y > 1 and (x, y, z) not in p.guard and p.b.get((x, y, z), SUB) in (SUB, AIR): p.set(x, y, z, b); return True

    def bar(s, p, x1, y1, z1, x2, y2, z2, b):
        for x in range(x1, x2 + 1):
            for y in range(y1, y2 + 1):
                for z in range(z1, z2 + 1): s.put(p, x, y, z, b)

    def form(s, p, box, inside, mat, soft=False):
        """Fills the implicit solid inside(u, v, w) within box; soft = only where nothing stands yet."""
        x1, y1, z1, x2, y2, z2 = box
        for x in range(max(0, x1), min(p.sx - 1, x2) + 1):
            for z in range(max(0, z1), min(p.sz - 1, z2) + 1):
                for y in range(max(2, y1), y2 + 1):
                    m = frozenset((i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1) if inside(x + .25 + i / 2, y + .25 + j / 2, z + .25 + k / 2))
                    if not m: continue
                    b = mat(x, y, z)
                    if b in SHAPED:
                        if m not in BEST: BEST[m] = min(SHAPES + [(None, frozenset())], key=lambda q: len(q[1] ^ m))[0]
                        if BEST[m] is None: continue
                        b += BEST[m]
                    elif len(m) < 4: continue
                    if soft: s.put(p, x, y, z, b)
                    else: p.set(x, y, z, b)

    def drum(s, p, axis, a, b, r, q1, q2, mat, soft=False):
        """Round tank. axis y: centre (x, z); axis z: centre (x, y); axis x: centre (z, y)."""
        if axis == 'y': box, f = (int(a - r), q1, int(b - r), int(a + r), q2, int(b + r)), lambda u, v, w: math.hypot(u - a, w - b) < r
        elif axis == 'z': box, f = (int(a - r), int(b - r), q1, int(a + r), int(b + r), q2), lambda u, v, w: math.hypot(u - a, v - b) < r
        else: box, f = (q1, int(b - r), int(a - r), q2, int(b + r), int(a + r)), lambda u, v, w: math.hypot(w - a, v - b) < r
        s.form(p, box, f, mat, soft)

    def patched(s, base, seed, rate=.22, also=(OLD, RUST, HULL2)):
        """Skin of a hull: plates of 3 x 2 x 4 blocks, some of them replaced."""
        def mat(x, y, z):
            q = noise(x // 3, y // 2, z // 4, seed)
            return also[int(q / rate * len(also))] if q < rate else base
        return mat

    def rockmat(s, x, y, z):
        q = (y + int(2 * noise(x // 4, z // 4, 5))) % 7
        return BROWN if q == 0 else MUD if q == 3 else 'minecraft:terracotta' if q == 4 else ROCK

    def box(s, p, x1, y1, z1, x2, y2, z2, col, axis='z', soft=False):
        """Container: ribbed sides, dark corners, two locking bars on each end."""
        f = s.put if soft else p.set
        for x in range(x1, x2 + 1):
            for y in range(y1, y2 + 1):
                for z in range(z1, z2 + 1):
                    ends = (x in (x1, x2)) + (z in (z1, z2)); b = col
                    if ends == 2 or (y in (y1, y2)) and (ends if axis is None else (x in (x1, x2) if axis == 'x' else z in (z1, z2))): b = IRON
                    elif axis == 'z' and z in (z1, z2) and y1 < y < y2 and x - x1 in ((x2 - x1) // 2, (x2 - x1 + 1) // 2): b = RUST
                    elif axis == 'x' and x in (x1, x2) and y1 < y < y2 and z - z1 in ((z2 - z1) // 2, (z2 - z1 + 1) // 2): b = RUST
                    if soft: s.put(p, x, y, z, b)
                    else: p.set(x, y, z, b)

    def cloth(s, p, x1, z1, x2, z2, ys, sag=1.5, stripe='x', tint=0):
        """Canvas hanging between four corners of heights ys = (north west, north east, south west, south east)."""
        last = {}
        for x in range(x1, x2 + 1):
            for z in range(z1, z2 + 1):
                u, v = (x - x1) / max(1, x2 - x1), (z - z1) / max(1, z2 - z1)
                y = round((ys[0] * (1 - u) + ys[1] * u) * (1 - v) + (ys[2] * (1 - u) + ys[3] * u) * v - sag * 4 * max(u * (1 - u), v * (1 - v)) * (.5 if u in (0, 1) or v in (0, 1) else 1))
                b = CLOTH[tint] if ((x - x1 if stripe == 'x' else z - z1) // 2) % 2 == 0 else CLOTH[2 if tint else 0 if tint == 2 else 2]
                low = min([y] + [last[c] + 1 for c in ((x - 1, z), (x, z - 1)) if c in last and last[c] < y]); last[(x, z)] = y
                for q in range(low, y + 1): s.put(p, x, q, z, b)

    def lamp(s, p, x, y, z, facing, col='yellow'):
        dx, dz = DIR[facing]
        if not cs.THIN.search(p.b.get((x - dx, y, z - dz), SUB).split('[')[0]): s.put(p, x, y, z, f'createdeco:{col}_industrial_iron_lamp[facing={facing},inverted=true,lit=true,waterlogged=false]')

    def lampup(s, p, x, y, z, col='red'): s.put(p, x, y, z, f'createdeco:{col}_industrial_iron_lamp[facing=up,inverted=true,lit=true,waterlogged=false]')

    def hanging(s, p, x, y, z): p.banner(x, y - 1, z, 'north', 'contrebande')

    def fire(s, p, x, z, y, h, r=1.3):
        """Smoking stack: round pipe, two dark collars."""
        a = x + .5
        s.drum(p, 'y', a, z + .5, r, y, y + h, lambda u, v, w: IRON if v in (y + h, y + h // 2) else OLD, True); s.put(p, x, y + h + 1, z, ch.CAMPFIRE)

    def cliff(s, p, z2, h, seed, x1=0, x2=None, side=0, reach=0, deep=0, roof=8):
        """The rock behind: ledges, a broken top, one arm running to the street, and above the roofs an overhang of deep blocks."""
        x2 = p.sx - 1 if x2 is None else x2; w = x2 - x1 + 1
        def top(x):
            t = min(1, max(0, (x - x1) / max(1, w - 1))); t = t if side >= 0 else 1 - t
            return h - 4.5 * (1 - t) ** 1.5 - 2.5 * noise(int(x) // 3, seed)
        def inside(u, v, w_):
            t = top(u)
            if v > t: return False
            ledge = .5 * ((int(v) + int(2 * noise(int(u) // 5, seed))) % 4 == 0)
            thick = (1.2 if v < roof else 2 + 1.2 * noise(int(u) // 3, int(v) // 3, seed)) + ledge
            if deep and v > roof: thick += deep * max(0, (v - roof) / max(1, h - roof)) ** 1.6 * (1 - .6 * abs(2 * (u - x1) / w - 1))
            return w_ > z2 + 1 - thick
        s.form(p, (x1, 2, z2 - 4 - int(deep), x2, int(h) + 1, z2), inside, s.rockmat)
        if side and reach:
            xs = (x2 - 1, x2) if side > 0 else (x1, x1 + 1)
            def arm(u, v, w_):
                t = max(0, (z2 + 1 - w_) / reach); e = (x2 + 1 - u) if side > 0 else u - x1
                return t < 1 and v < 2 + (min(h, roof + 3) - 2) * (1 - t) ** .8 + noise(int(w_) // 2, seed) and e < 1.1 + .6 * (int(v) % 4 == 0) + .5 * noise(int(w_) // 3, int(v) // 2, seed)
            s.form(p, (xs[0], 2, z2 - reach, xs[1], int(h), z2), arm, s.rockmat, True)

    # ------------------------------------------------------------ ground floor of each family
    def cans(s, seed):
        a = [sheet('copper'), sheet('andesite'), OCHRE, sheet('industrial_iron'), 'minecraft:orange_terracotta', sheet('zinc'), RUST]; n = len(a)
        return a[seed % n], a[(seed + 1) % n], a[(seed + 2) % n], a[(seed + 3) % n]

    def ground(s, p, g):
        """Closed block y2..y7, one block inside the footprint; what sticks out of it throws the shadows."""
        x1, z1, x2, z2, c, n = g.x1, g.z1, g.x2, g.z2, g.c, g.n; A, B, C, D = g.cans; hull = s.patched(HULL, g.seed)
        skin = {'home': lambda x, y, z: (A if g.m * (x - c) < 2 + g.seed % 3 or n < 2 else B), 'works': lambda x, y, z: sheet('industrial_iron') if y < 5 else sheet('andesite'), 'store': lambda x, y, z: HULL if y < 4 else D if D != IRON else B,
                'farm': lambda x, y, z: MUD if y < 5 else 'minecraft:mud_bricks' if y == 5 else ROCK, 'civic': hull, 'mind': lambda x, y, z: OLD if y == 5 else HULL2, 'war': lambda x, y, z: RUST if y > 5 else s.patched(IRON, g.seed, .3, (RUST, HULL2))(x, y, z)}[g.fam]
        deck = {'home': lambda x, z: sheet('andesite') if (z // 3) % 2 else sheet('industrial_iron'), 'works': lambda x, z: COP if (z // 2) % 4 == 0 else OLD, 'store': lambda x, z: sheet('industrial_iron') if (z // 2) % 3 else RUST, 'farm': lambda x, z: MUD,
                'civic': lambda x, z: s.patched(HULL2, g.seed, .4, (RUST, HULL, OLD, IRON))(x, 7, z), 'mind': lambda x, z: OLD if (x - x1) % 5 == 0 or (z - z1) % 5 == 0 else HULL2, 'war': lambda x, z: s.patched(HULL2, g.seed, .4, (IRON, RUST, HULL))(x, 7, z)}[g.fam]
        for x in range(x1 + 1, x2):
            for z in range(z1 + 1, z2):
                for y in range(2, 8): p.set(x, y, z, deck(x, z) if y == 7 else skin(x, y, z))
        rib = {'home': IRON, 'works': OLD, 'store': girder(), 'farm': s.WOOD_LOG + '[axis=y]', 'civic': HULL2, 'mind': BASALT, 'war': RUST}[g.fam]; gap = {'home': 5, 'civic': 4, 'farm': 4, 'mind': 4}.get(g.fam, 3)
        zs = list(range(z1 + 1, z2 - 1, gap)); xs = [x for x in range(x1 + 1, x2, gap) if abs(x - c) > 3] + [x2 - 1]
        cells = [(x1, z, 'east') for z in zs] + [(x2, z, 'west') for z in zs] + [(x, z1, 'south') for x in xs]
        for x, z, f in cells:
            if g.fam in ('civic', 'war'):                              # leaning feet
                p.fill(x, 2, z, x, 4 if g.fam == 'civic' else 3, z, rib); p.set(x, 5 if g.fam == 'civic' else 4, z, s.st(HULL + '_stairs', f))
            else: p.fill(x, 2, z, x, 6, z, rib)
        g.ribs = {(x, z) for x, z, _ in cells}
        for x in range(x1, x2 + 1):                                    # eaves
            for z in range(z1, z2):
                if x in (x1, x2) or z == z1: p.set(x, 7, z, (OLD if g.fam in ('works', 'mind') else HULL2 if g.fam != 'farm' else s.WOOD) + '_slab[type=top,waterlogged=false]')

    def gate(s, p, c, z, n, street, g=None):
        """Loading door: dark frame, copper lintel, a red and an amber lamp, canvas from level 2."""
        for x in range(c - 2, c + 3):
            for y in range(2, 7): p.set(x, y, z, AIR if abs(x - c) < 2 and y < 6 else COP if y == 6 else IRON); p.set(x, y, z + 1, sheet('industrial_iron') if y < 6 else IRON)
        for x in (c - 1, c + 1): p.set(x, 5, z + 1, AMBER)
        p.set(c, 4, z + 1, RUST); p.set(c, 5, z + 1, RUST); p.door(c, 2, z + 1, 'south', s.WOOD)
        if z + 2 < p.sz: p.fill(c, 2, z + 2, c, 3, z + 2, AIR)
        for x in range(c - 1, c + 2):
            for y in range(2, 5):
                for q in range(0, z + 1): p.guard.add((x, y, q))
        s.lamp(p, c, 5, z, 'north', 'red') if n > 1 else None
        if street:
            for x, col in ((c - 2, 'yellow'), (c + 2, 'red')): s.lamp(p, x, 4, z - 1, 'north', col)
            if n >= 2: s.cloth(p, c - 2, max(0, z - 2), c + 2, z - 1, (5, 5, 7, 7), 0, tint=1)

    def windows(s, p, g):
        x1, z1, x2, z2 = g.x1, g.z1, g.x2, g.z2; step = 2 if g.n > 2 else 3
        for z in range(z1 + 3, z2 - 2, step):
            for x, o in ((x1 + 1, x1), (x2 - 1, x2)):
                if p.b.get((o, 4, z), SUB) == SUB == p.b.get((o, 5, z), SUB): [p.set(x, y, z, s.GLASS) for y in (4, 5)]
        for x in range(x1 + 3, x2 - 2):
            if abs(x - g.c) > 3 and (x - x1) % 2 and p.b.get((x, 4, z1), SUB) == SUB: [p.set(x, y, z1 + 1, s.GLASS) for y in (4, 5)]

    # ------------------------------------------------------------ the hall: shell, rooms, furniture, then what is bolted on
    def geo(s, p, r, n, fam, upper):
        class G: pass
        g = G(); g.x1, g.z1, g.x2, g.z2 = r; g.n, g.fam = n, fam; g.w, g.d, g.c = g.x2 - g.x1 + 1, g.z2 - g.z1 + 1, (g.x1 + g.x2) // 2
        g.seed = zlib.crc32((p.hut or 'x').encode()) % 997; g.m = 1 if g.seed % 2 else -1; g.cans = s.cans(g.seed // 2); g.up = bool(upper and n >= 3); g.y = 14 if g.up else 8
        a, b = (2 if g.w < 17 else g.w // 5), (4 if g.d < 16 else g.d // 3); g.r2 = (g.x1 + a, g.z1 + b, g.x2 - a, g.z2 - 1); return g

    def hall(s, p, r, n, roof, upper=True, kits=(), great=False):
        great = great or p.hut == 'townhall'; g = s.geo(p, r, n, roof, upper); x1, z1, x2, z2 = r; c, w, d, r2 = g.c, g.w, g.d, g.r2; room = (x1 + 2, z1 + 2, x2 - 2, z2 - 2); p.guard = set(); lx = r2[2] - 2
        p.fill(x1, 1, z1, x2, 1, z2, s.PAVE); s.ground(p, g)
        up = (r2[0] + 1, r2[1] + 1, r2[2] - 1, z2 - 2) if g.up else None
        if up: s.upper(p, g)
        s.cliff(p, z2, {1: 8, 2: 12, 3: 13, 4: 16, 5: 19}[n] + (3 if g.up else 0) + (3 if w > 20 else 0) + (5 if roof == 'civic' and n > 3 else 0), g.seed, x1, x2, g.m, (0, 5, 7, 8, 10)[n - 1] + d // 6, deep=(0, 0, 1, 3, 6)[n - 1] if roof in ('home', 'civic', 'mind') else 0, roof=g.y + 1)
        getattr(s, 'm_' + roof)(p, g)                                  # main mass: may cut through the shell
        rooms = [(room, 2, 6)] + ([(up, 8, 12)] if up else [])
        if great and up: rooms.append(((x1 + 5, z1 + 3, x2 - 5, r2[1] - 1), 7, 11))
        inside = {(x, y, z) for q, a, b in rooms for x in range(q[0], q[2] + 1) for z in range(q[1], q[3] + 1) for y in range(a, b + 1)}
        for x, y, z in inside: p.set(x, y, z, AIR)
        for x, y, z in inside:
            for i, j, k in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, 0, 1), (0, 0, -1), (0, -1, 0)):
                q = (x + i, y + j, z + k)
                if q not in inside and q[1] > 1 and not s.full(p.b.get(q, SUB)): p.set(*q, (AMBER if (q[0] - c) % 4 and q[2] % 4 else IRON) if j and q[1] == 12 and great else IRON if j else HULL)
        p.guard |= inside; p.fill(room[0], 1, room[1], room[2], 1, room[3], s.FLOOR if roof not in ('works', 'store', 'war') and not great else 'minecraft:polished_andesite'); s.windows(p, g); s.gate(p, c, z1, n, z1, g)
        ax, _, az = p.anchor; keep = {(c, room[1]), (c, room[1] + 1), (ax, az), (ax, az - 1)}
        if upper: keep |= {(lx, room[3]), (lx, room[3] - 1)}
        ground = ch.Room(s, p, room, 2, keep)
        if great: s.machine(p, c, r2[1] - 2 if up else z1 + d // 3 - 2, n, 11 if up else 6, ground)
        elif w >= 19: ground.keep |= {(x, z) for x in (c - 1, c, c + 1) for z in range(room[1], room[3] - 2)}
        if w >= 19:
            for x in (room[0] + 4, room[2] - 4):
                for z in range(room[1] + 4, room[3] - 2, 5): p.fill(x, 2, z, x, 11 if p.b.get((x, 7, z)) == AIR else 6, z, BASALT); ground.used.add((x, z))
        for x in range(room[0] + 2, room[2], 4):
            for z in range(room[1] + 1, room[3], 4):
                if p.b.get((x, 6, z)) == AIR and s.full(p.b.get((x, 7, z), SUB)):
                    if p.hut == 'tavern' and (x + z) // 4 % 3: p.set(x, 6, z, f"createdeco:{'red' if (x + z) // 4 % 3 == 1 else 'yellow'}_industrial_iron_lamp[facing=down,inverted=true,lit=true,waterlogged=false]")
                    else: s.lantern(p, x, 6, z)
        above = None
        if up:
            p.fill(up[0], 7, up[1], up[2], 7, up[3], s.FLOOR); c2 = (r2[0] + r2[2]) // 2; F = r2[1]
            if great:
                for x in range(max(up[0], x1 + 5), min(up[2], x2 - 5) + 1): p.fill(x, 8, F, x, 10, F, AIR); p.set(x, 8, F, MESH); p.set(x, 7, F, IRON)
            else:
                p.fill(c2, 8, F, c2, 9, F, AIR); p.door(c2, 8, F, 'south', s.WOOD); p.guard |= {(x, y, z) for x in (c2, c2 - 1) for y in (8, 9) for z in range(F - 2, F)}
                for q in range(z1 + 1, F):
                    for y in (8, 9):
                        if (c2, y, q) in p.b and q > F - 3: p.set(c2, y, q, AIR)
                for x in range(r2[0] + 2, r2[2] - 1, 2):
                    if abs(x - c2) > 1 and p.b.get((x, 10, F - 1), SUB) in (SUB, AIR): p.fill(x, 9, F, x, 10, F, s.GLASS)
                for z in range(F + 2, up[3], 2):
                    for x, o in ((up[0] - 1, up[0] - 2), (up[2] + 1, up[2] + 2)):
                        if 0 <= o < p.sx and p.b.get((o, 10, z), SUB) in (SUB, AIR): p.fill(x, 9, z, x, 10, z, s.GLASS)
            p.ladder(lx, 2, z2 - 2, 8, 'north')
            for y in range(2, 10):
                if not s.full(p.b.get((lx, y, z2 - 1), SUB)): p.set(lx, y, z2 - 1, HULL)
            s.lantern(p, c2, 12, (F + z2) // 2)
            above = ch.Room(s, p, up, 8, {(lx, z2 - 2), (lx, z2 - 3), (c2, F + 1), (c2, F + 2)})
        for kit in kits[:n]:
            ground.kit(' '.join(q for q in kit.split() if q[0] != '^'))
            if above: above.kit(' '.join(q[1:] for q in kit.split() if q[0] == '^'))
        if roof in ('home', 'civic', 'mind', 'war'): s.dress(p, room, c, w, n, ground)
        getattr(s, 'd_' + roof)(p, g)                                  # loose pieces, only in the open air
        return ground

    def full(s, b): n = b.split('[')[0]; return not cs.THIN.search(n) and not re.search(r'_stairs|_slab|_fence|_pane|_wall$|girder|support', n)

    def upper(s, p, g):
        """Closed block of the upper room: a second piece laid on the first."""
        x1, z1, x2, z2 = g.r2; A, B, C, D = g.cans; f = g.fam
        mat = {'home': C, 'works': sheet('andesite'), 'store': B, 'farm': 'minecraft:mud_bricks', 'civic': None, 'mind': HULL2, 'war': RUST}[f]
        if f == 'home': x1, x2 = g.x1, g.x2; s.box(p, x1, 8, z1, x2, 13, z2, C, 'x'); return
        skin = s.patched(HULL, g.seed) if mat is None else lambda x, y, z: mat
        for x in range(x1, x2 + 1):
            for z in range(z1, z2 + 1):
                e = (x in (x1, x2)) + (z in (z1, z2))
                for y in range(8, 14): p.set(x, y, z, IRON if e == 2 or y == 13 else skin(x, y, z))

    def machine(s, p, x, z, n, top, room):
        """The great pump of the hangar: copper foot, glowing core behind bars, collar under the roof."""
        for i in range(-1, 2):
            for k in range(-1, 2):
                p.fill(x + i, 2, z + k, x + i, top, z + k, IRON if i or k else BASALT)
                if i and k: p.fill(x + i, 4, z + k, x + i, top - 1, z + k, OLD)
        for i, k in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            p.fill(x + i, 4, z + k, x + i, top - 2 if n > 1 else 4, z + k, AMBER if k else RED)
        for y in range(4, top - 1): p.set(x, y, z, 'minecraft:lantern[hanging=false,waterlogged=false]' if y == 4 else 'minecraft:magma_block' if n > 2 else IRON)
        for i in range(-2, 3):
            for k in range(-2, 3):
                if max(abs(i), abs(k)) == 2 and abs(i) + abs(k) < 4:
                    f = 'south' if k == -2 else 'north' if k == 2 else 'east' if i == -2 else 'west'
                    (k > -2 and p.set(x + i, 2, z + k, s.st(COP + '_stairs', f)))      # no step on the door side: the way in stays free
                    if p.b.get((x + i, top, z + k)) == AIR: p.set(x + i, top, z + k, s.st(OLD + '_stairs', f, 'top'))
        room.used |= {(x + i, z + k) for i in range(-2, 3) for k in range(-2, 3)}; room.keep |= {(x + i, z + k) for i in range(-3, 4) for k in range(-3, 4)}

    # ------------------------------------------------------------ main masses. m_ = part of the shell, d_ = hung on afterwards
    def rail(s, p, g):
        """Mesh along the edge of the terrace."""
        if not g.up: return
        for x in range(g.x1 + 1, g.x2):
            if x != g.c: s.put(p, x, 8, g.z1 + 1, MESH)
        for z in range(g.z1 + 2, g.r2[1]): [s.put(p, x, 8, z, MESH) for x in (g.x1 + 1, g.x2 - 1)]

    # home: containers piled up
    def m_tavern(s, p, g):
        """The den: the belly of a hull laid across the house, red portholes, a wheel for a sign."""
        n, y = g.n, g.y; zc, r = (g.r2[1] + g.z2) / 2 if g.up else g.z1 + g.d * .58, min(5.6, g.d * .36)
        if n == 1: return
        cy = (y - 1.5) if g.up else 8.6; ends = lambda u: 1 - .28 * max(0, abs(u - g.c - .5) / (g.w / 2) - .55) / .45
        def f(u, v, w):
            q = math.hypot(w - zc, v - cy) / r; return q < ends(u) and v > 8 and (n > 2 or int(u) % 4 == 0 and q > .8 or w > zc)
        s.form(p, (g.x1, 8, int(zc - r) - 1, g.x2, int(cy + r) + 1, g.z2 - 1), f, lambda x, q, z: RUST if (x - g.x1) % 7 == 0 else s.patched(HULL, 4, .25)(x, q, z))

    def d_tavern(s, p, g):
        n, y, c = g.n, g.y, g.c; s.rail(p, g); z = g.z1 + 1
        if n == 1: s.cloth(p, g.x1 + 1, g.z1 + 3, g.x2 - 1, g.z2 - 3, (12, 10, 12, 10), 1.5, tint=1); [s.bar(p, x, 8, q, x, 12, q, MESH) for x in (g.x1 + 1, g.x2 - 1) for q in (g.z1 + 3, g.z2 - 3)]
        if n >= 2:                                                     # sign: a cog in a red ring, on two posts
            for x in (c - 3, c + 3): s.bar(p, x, 8, z, x, 9 + n, z, girder())
            b = 10 + n
            for i in range(-3, 4):
                for j in range(-3, 4):
                    q = math.hypot(i, j)
                    if q < 3.4: s.put(p, c + i, b + j + 1, z, COP if q > 2.4 else RED if q > 1.2 else OCHRE)
            for i, j in ((0, 4), (4, 0), (-4, 0)): s.put(p, c + i, b + j + 1, z, COP)
            for x in (g.x1, g.x2): s.bar(p, x, 8, z, x, 8, z, IRON); s.lampup(p, x, 9, z)
        if n == 3:
            for x in range(g.x1 + 1, g.x2, 3): s.lamp(p, x, 6, g.z1 - 1, 'north', 'red')
            s.cloth(p, g.x1, g.z1 + 2, c - 4, g.r2[1] - 2, (11, 11, 12, 12), 1); s.cloth(p, c + 4, g.z1 + 2, g.x2, g.r2[1] - 2, (11, 11, 12, 12), 1)
            s.fire(p, g.x2 - 2, g.z2 - 3, 12, 8)

    def m_home(s, p, g):
        if p.hut == 'tavern': return s.m_tavern(p, g)
        n, y, m, A, B, C, D = (g.n, g.y, g.m, *g.cans); L = (g.w - 1) // 2 - 1
        left, right = (g.x1 + 1, g.x1 + L), (g.x2 - L, g.x2 - 1); a, b = (left, right) if m > 0 else (right, left)
        if n == 2 or n > 2 and not g.up: s.box(p, a[0], y, g.z1 + 2, a[1], y + 4, g.z2 - 2, C, 'z')
        if n >= 4: s.box(p, b[0], y, g.z1 + (1 if g.up else 0), b[1], y + 4, g.z2 - 3, D, 'z')
        if n == 5: s.box(p, g.x1, y + 5, g.z1 + g.d // 2 - 2, g.x2, y + 9, g.z1 + g.d // 2 + 2, B, 'x')

    def d_home(s, p, g):
        if p.hut == 'tavern': return s.d_tavern(p, g)
        n, y, m = g.n, g.y, g.m; e = g.x1 + 1 if m < 0 else g.x2 - 1; f = g.x1 + 1 if m > 0 else g.x2 - 1
        if n == 1:
            s.bar(p, g.c - 1, 8, g.z1 + 4, g.c + 1, 8, g.z1 + 6, RUST); s.cloth(p, g.x1, g.z1 + 2, g.c, g.z2 - 3, (10, 9, 10, 9), 1)
            for x, z in ((g.x1, g.z1 + 2), (g.x1, g.z2 - 3), (g.c, g.z1 + 2), (g.c, g.z2 - 3)): s.bar(p, x, 8, z, x, 9, z, MESH)
        elif n < 4 or not g.up:
            o = g.c + m; lo, hi = sorted((o, e)); s.cloth(p, lo, g.z1 + 2, hi, g.z2 - 4, (y + 3,) * 4, 1.5)
            for z in (g.z1 + 2, g.z2 - 4): s.bar(p, e, y, z, e, y + 3, z, girder())
        if g.up: s.rail(p, g)
        if n >= 4:
            t = y + (4 if n == 4 else 9) + 1; z = g.z1 + g.d // 2; s.bar(p, e, t, z, e, t + 2 + n // 5 * 2, z, girder()); s.lampup(p, e, t + 3 + n // 5 * 2, z)
            if g.up:                                                   # long posts under the overhanging end
                q = g.c + 1 if m > 0 else g.c - 1; s.bar(p, e, 8, g.z1 + 1, e, y - 1, g.z1 + 1, girder()); s.bar(p, q, 9, g.z1 + 1, q, y - 1, g.z1 + 1, girder()) if q != g.c else None
        if n == 5:
            lo, hi = sorted((f, g.c)); s.cloth(p, lo, g.z1 + 1, hi, g.z1 + g.d // 2 - 3, (y + 2, y + 2, y + 6, y + 6), 1, tint=1)
            for x in (lo, hi): s.bar(p, x, 8, g.z1 + 1, x, y + 2, g.z1 + 1, girder())

    # works: roof of sheets, tank, saw teeth, silos, then the engine of a freighter
    def shed(s, p, x1, z1, x2, z2, y, h, side, a, b):
        """Lean-to: high on side, sheets in two tones."""
        n = x2 - x1 + 1
        for x in range(x1, x2 + 1):
            t = (x - x1 + 1) / n if side > 0 else (x2 - x + 1) / n; v = max(1, round(2 * h * t)) / 2
            for z in range(z1, z2 + 1):
                m = a if ((z - z1) // 2) % 2 else b; q = int(v)
                for j in range(q): p.set(x, y + j, z, m if j == q - 1 and v == q else IRON if z in (z1, z2) else m)
                if v > q: p.set(x, y + q, z, (m if m in SHAPED else OLD) + '_slab[type=bottom,waterlogged=false]')

    def engine(s, p, cx, cy, r, z1, z2, seed):
        """Ship engine lying on its cradle, nozzle to the street."""
        ln = z2 - z1 + 1; skin = s.patched(HULL, seed, .25)
        prof = lambda w: r * (1.0 if w < z1 + 1.2 else .84 if w < z1 + 3 else .92 + .08 * math.sin(math.pi * min(1, (w - z1 - 3) / max(1, ln - 3))) if w < z2 - 1 else .75)
        s.form(p, (int(cx - r - 1), int(cy - r - 1), z1, int(cx + r + 1), int(cy + r + 1), z2), lambda u, v, w: math.hypot(u - cx, v - cy) < prof(w), lambda x, y, z: OLD if z == z1 or (z - z1) % 5 == 4 else skin(x, y, z))
        for x in range(int(cx - r), int(cx + r) + 1):
            for y in range(int(cy - r), int(cy + r) + 1):
                q = math.hypot(x + .5 - cx, y + .5 - cy)
                if q < r - 1.1:
                    p.set(x, y, z1, AIR); p.set(x, y, z1 + 1, 'minecraft:magma_block' if q < r * .3 else AMBER if q < r * .52 else COP if q < r * .75 else IRON); p.set(x, y, z1 + 2, IRON)
                    if r * .3 <= q < r * .52: p.set(x, y, z1 + 2, 'minecraft:magma_block')

    def m_works(s, p, g):
        n, y, m = g.n, g.y, g.m; x1, x2, z1, z2 = g.x1 + 1, g.x2 - 1, g.z1 + 1, g.z2 - 2; F = g.r2[1] if g.up else z1
        if n == 1: s.shed(p, x1, z1, x2, z2, y, 3, m, OLD, COP)
        elif n == 2:
            s.shed(p, x1, z1, x2, z2, y, 2, m, OLD, sheet('andesite')); r = min(3.5, g.w / 4)
            s.drum(p, 'z', (g.x1 + 1 + r) if m > 0 else g.x2 - r, y + r, r, z1 + 1, z2 - 1, lambda x, q, z: IRON if z in (z1 + 1, z2 - 1) or (z - z1) % 4 == 1 else OLD)
        elif n == 3:
            k = max(2, (x2 - x1 + 1) // 5)
            for i in range(k):
                a = x1 + (x2 - x1 + 1) * i // k; b = x1 + (x2 - x1 + 1) * (i + 1) // k - 1; s.shed(p, a, F, b, z2, y, 4, m, OLD if i % 2 else sheet('andesite'), COP if i % 2 else OLD)
                e = b if m > 0 else a
                for z in range(F + 1, z2, 1): p.set(e, y + 2, z, AMBER if z % 3 else IRON)
        elif n == 4:
            r = min(3.6, (g.w - 3) / 4); s.shed(p, x1, F, x2, z2, y, 2, m, OLD, sheet('andesite'))
            for i, cx in enumerate((x1 + r + .3, x2 + 1 - r - .3)):
                h = 9 if (i == 0) == (m > 0) else 6; cz = z2 - r + .5
                s.drum(p, 'y', cx, cz, r, y, y + h, lambda x, q, z: IRON if (q - y) % 4 == 3 else sheet('copper') if i else sheet('andesite')); s.drum(p, 'y', cx, cz, r - 1, y + h + 1, y + h + 1, lambda x, q, z: OLD)
        elif p.hut in ('kitchen', 'stonesmeltery', 'cook'):            # blast furnace: a boiler standing in a ring of fire
            r = min(5.2, (z2 - F + 1) / 2, (g.w - 3) / 2); cx, cz = g.c + .5, z2 + 1 - r
            s.form(p, (int(cx - r) - 1, y, int(cz - r) - 1, int(cx + r) + 1, y + 13, int(cz + r) + 1), lambda u, v, w: math.hypot(u - cx, w - cz) < r * (1 if v < y + 2 else .84 if v < y + 8 else .84 - .1 * (v - y - 8)), lambda x, q, z: IRON if q - y in (0, 7) else (AMBER if (x + z) % 3 else IRON) if q - y in (3, 4) else COP if q - y == 1 else OLD if q - y > 7 else s.patched(HULL, g.seed)(x, q, z))
            for q in (3, 4): s.drum(p, 'y', cx, cz, r * .84 - 1.1, y + q, y + q, lambda *k: 'minecraft:magma_block')
        elif p.hut in ('sawmill', 'crusher', 'stonemason'):             # turbine lying across the house, fan in each end
            r = min(4.6, (z2 - F) / 2); a, cy = z2 + 1 - r, y + r - .8
            s.form(p, (g.x1, int(cy - r) - 1, int(a - r) - 1, g.x2, int(cy + r) + 1, int(a + r) + 1), lambda u, v, w: math.hypot(w - a, v - cy) < r * (1 if abs(u - g.c - .5) > g.w / 2 - 2 else .86), lambda x, q, z: COP if x in (g.x1, g.x2) else RUST if (x - g.x1) % 4 == 2 else s.patched(HULL, g.seed)(x, q, z))
            for x in (g.x1, g.x2):
                for q in range(int(cy - r), int(cy + r) + 1):
                    for z in range(int(a - r), int(a + r) + 1):
                        k = math.hypot(z + .5 - a, q + .5 - cy)
                        if k < r - 1.1: p.set(x, q, z, AIR); i = x + (1 if x == g.x1 else -1); p.set(i, q, z, AMBER if k < 1.2 else IRON if k < 2.2 else FAN.format('west' if x == g.x1 else 'east')); p.set(i + (1 if x == g.x1 else -1), q, z, 'minecraft:magma_block' if k < 1.2 else IRON)
            s.shed(p, x1, F, x2, max(F, int(a - r) - 1), y, 2, m, OLD, COP)
        else:
            twin = g.w >= 17; r = (g.w - 3) / 4 if twin else min(5.4, g.w / 2 - 1.2); a = max(0, g.z1 if g.up else g.z1 + 1)
            for cx in ((x1 + r, x2 + 1 - r) if twin else (g.c + .5,)): s.engine(p, cx, y + r - .6, r, max(a, F - 3) if g.up else a, z2, g.seed)

    def d_works(s, p, g):
        n, y, m = g.n, g.y, g.m; far = g.x2 - 3 if m < 0 else g.x1 + 3; z = g.z2 - 4; s.rail(p, g)
        if n in (1, 2, 3): s.fire(p, far, z, y, 4 + 2 * n, .8 if n == 1 else 1.3)
        if n == 4:
            q = (g.x1 + 2, g.x2 - 2); [s.put(p, x, y + 5, g.z2 - 5, AMBER) for x in q]; s.bar(p, g.c, 8, g.z1 + (3 if g.up else 2), g.c, y + 9, g.z1 + (3 if g.up else 2), BASALT) if not g.up else None
            for k, x in enumerate(range(g.x1 + 4, g.x2 - 3)): s.put(p, x, y + 6, z, OLD)
        if n == 5: s.fire(p, g.c if g.w >= 17 else far - m, g.z2 - 3, y + 2, 11, 1.4)
        if n >= 3:                                                     # pipe down the front corner
            x = g.x1 if m > 0 else g.x2; zq = g.z1 + 1
            s.bar(p, x, 8, zq, x, 9, zq, COP); s.bar(p, min(x, x + 2 * m), 10, zq, max(x, x + 2 * m), 10, zq, COP)

    # store: deck, round shed, gantry, crane
    def vault(s, p, x1, x2, z1, z2, y, h, mat, taper=0):
        c, r = (x1 + x2 + 1) / 2, (x2 - x1 + 1) / 2
        def f(u, v, w):
            k = 1 - (max(0, 1 - (w - z1) / taper) ** 2 if taper else 0); q = abs(u - c) / r
            return q < k and v < y + h * k * (1 - (q / max(k, .01)) ** 2.2) ** .5
        s.form(p, (x1, y, z1, x2, y + h, z2), f, mat)

    def m_store(s, p, g):
        n, y, m, A, B, C, D = (g.n, g.y, g.m, *g.cans); x1, x2, z1, z2 = g.x1 + 1, g.x2 - 1, g.z1 + 1, g.z2 - 2; F = g.r2[1] if g.up else z1
        L = max(4, (g.w - 1) // 3)
        if n == 1: s.box(p, x1, 8, z2 - 5, x1 + L, 11, z2, B, 'x') if m > 0 else s.box(p, x2 - L, 8, z2 - 5, x2, 11, z2, B, 'x')
        elif n in (2, 3): s.vault(p, x1, x2, F, z2, y, 4 if n == 2 else 5, lambda x, q, z: HULL2 if (z - F) % 4 == 0 else OLD if n == 3 and noise(x // 3, z // 4, g.seed) < .5 else COP if n == 3 else HULL)
        elif p.hut in ('fisherman', 'sifter', 'lumberjack', 'deliveryman'):   # round shed on a round shed
            s.vault(p, x1, x2, F, z2, y, 6, lambda x, q, z: IRON if (z - F) % 4 == 0 else B if q > y + 3 or B not in (RUST, IRON) else C)
            if n == 5: s.vault(p, x1 + 3, x2 - 3, F + 2, z2, y + 5, 6, lambda x, q, z: OLD if (z - F) % 3 == 0 else HULL)
        else:
            a, b = (x1, x1 + L), (x2 - L, x2); a, b = (a, b) if m > 0 else (b, a)
            if z2 - F > 11:                                            # long halls: two rows of boxes
                k = (F + z2) // 2; s.box(p, a[0], y, k + 1, a[1], y + 4, z2, B, 'z'); s.box(p, b[0], y, k + 1, b[1], y + 3, z2, A, 'z'); s.box(p, a[0], y, F, a[1], y + 3, k - 1, C, 'z'); s.box(p, b[0], y, F + 1, b[1], y + 4, k - 1, D, 'z')
                if n == 5: s.box(p, a[0], y + 5, k + 1, a[1], y + 9, z2, A, 'z'); s.box(p, a[1] + 2, y, k, b[0] - 2, y + 4, z2, OCHRE, 'z')
                return
            s.box(p, a[0], y, F, a[1], y + 4, z2 - 2, C, 'z'); s.box(p, b[0], y, F + 1, b[1], y + 4, z2, D if D != C else A, 'z')
            if n == 5: s.box(p, a[0], y + 5, F + 2, a[1], y + 9, z2, A, 'z')

    def crane(s, p, x, z, y, h, reach, back, load, col=COP):
        """Lattice mast, orange jib to the street, counterweight, one container on the hook."""
        for i in (0, 1):
            for k in (0, 1):
                for j in range(y, y + h): s.put(p, x + i, j, z + k, girder() if (j - y) % 3 else IRON)
        t = y + h; s.bar(p, x, t, z - 1, x + 1, t + 2, z + 1, col); s.bar(p, x, t + 1, z - 1, x + 1, t + 1, z - 1, AMBER)
        s.bar(p, x, t + 3, max(0, z - reach), x, t + 3, min(p.sz - 1, z + back), col)
        for q in range(z, z - reach + 2, -1): s.put(p, x, t + 4, q, girder('z')) if (z - q) < reach // 2 else None
        s.bar(p, x, t + 2, z + back - 1, x + 1, t + 3, z + back, IRON); s.lampup(p, x, t + 5, z)
        e = max(1, z - reach + 1)
        for q in range(load + 1, t + 3): s.put(p, x, q, e, 'minecraft:chain[axis=y,waterlogged=false]')
        return e

    def d_store(s, p, g):
        n, y, m, A, B, C, D = (g.n, g.y, g.m, *g.cans); z2 = g.z2 - 2; s.rail(p, g)
        if n == 1:
            x = g.x2 - 3 if m > 0 else g.x1 + 2; s.bar(p, x, 8, g.z1 + 3, x + 1, 9, g.z1 + 4, s.PLANK); s.bar(p, x, 8, g.z1 + 6, x + 1, 8, g.z1 + 7, RUST)
        if n in (3, 4):                                                # gantry straddling the roof
            z = max(g.r2[1] - 1 if g.up else g.z1 + 4, 0); t = y + (7 if n == 3 else 9)
            for x in (g.x1, g.x2): s.bar(p, x, 8, z, x, t, z + 1, girder()); s.bar(p, x, t - 3, z, x, t - 3, z + 1, IRON)
            s.bar(p, g.x1, t + 1, z, g.x2, t + 1, z + 1, COP); s.lampup(p, g.x1, t + 2, z); s.lampup(p, g.x2, t + 2, z)
            if n == 4:
                x = g.c; s.box(p, x - 2, t - 4, z - 2, x + 2, t - 2, z + 3, A, 'z', True); s.bar(p, x, t - 1, z, x, t, z, 'minecraft:chain[axis=y,waterlogged=false]')
        if n == 5:
            x = g.x2 - 2 if m > 0 else g.x1 + 1; e = s.crane(p, x, g.z2 - 5, y, 13, g.z2 - 6, 4, y + 8)
            s.box(p, x - 1, y + 5, e - 1, x + 1, y + 7, min(e + 3, g.z2), B, 'z', True)

    # farm: canvas halls, then a hull turned over
    def m_farm(s, p, g):
        n, y, m = g.n, g.y, g.m; x1, x2, z1, z2 = g.x1 + 1, g.x2 - 1, g.z1 + 1, g.z2 - 2; F = g.r2[1] if g.up else z1; wool = lambda x, q, z: CLOTH[2] if ((z - F) // 2) % 3 else CLOTH[0]
        if n == 1:
            for i in range(4): p.fill(x1 + i, y + i, F, x2 - i, y + i, z2, CLOTH[0] if i < 3 else CLOTH[2]) if x1 + i <= x2 - i else None
        elif n == 2: s.vault(p, x1, x2, F, z2, y, 5, wool)
        elif n == 3:
            s.vault(p, x1, g.c, F, z2, y, 6, wool); s.vault(p, g.c + 1, x2, F, z2 - 1, y, 4, lambda x, q, z: CLOTH[0] if ((z - F) // 2) % 2 else CLOTH[1])
        elif n == 4: s.vault(p, x1, x2, F, z2, y, 7, lambda x, q, z: CLOTH[1] if (z - F) % 6 == 0 else CLOTH[(x // 3 + z // 4) % 2 * 2])
        else:
            a = max(0, g.z1 - 1) if g.up else g.z1; s.vault(p, g.x1, g.x2, a, z2, y - 1 if g.up else y, 8, s.patched(HULL, g.seed, .16, (OLD, RUST, HULL2)), taper=g.d * .6)
            for z in range(a, z2 + 1):                                 # keel
                t = max([q[1] for q in p.b if q[0] == g.c and q[2] == z] or [0])
                if t > y: p.fill(g.c, t, z, g.c, t + 1, z, OLD if z % 3 else IRON)

    def d_farm(s, p, g):
        n, y, m = g.n, g.y, g.m; s.rail(p, g); x = g.x2 - 4; z = g.z1 + 1             # the yard is on the other side
        if n in (2, 3):
            for q in range(g.r2[1] if g.up else g.z1 + 1, g.z2 - 1, 4): [s.put(p, k, 8 if not g.up else 14, q, s.WOOD_LOG + '[axis=y]') for k in (g.x1, g.x2)]
        if n >= 4:                                                     # water tank on legs, above the street corner
            b = 8 if g.up else y; h = 5 if n == 4 else 9; z = z if g.up else g.z2 - 6
            if not g.up: b = 8
            for i in (0, 3):
                for k in (0, 3): s.bar(p, x + i, b, z + k, x + i, y + h - 1, z + k, girder())
            s.drum(p, 'y', x + 2, z + 2, 2.6, y + h, y + h + 4, lambda a, q, c: IRON if q in (y + h, y + h + 4) else sheet('copper'), True); s.drum(p, 'y', x + 2, z + 2, 1.5, y + h + 5, y + h + 5, lambda *a: OLD, True)

    # civic: the freighter comes back together, two pods and the bridge between them
    def ship(s, p, g, stage):
        y = g.y; w = p.sx if p.hut == 'townhall' else g.w; x0 = 0 if p.hut == 'townhall' else g.x1; R = w * .215; cy = (13.5 if g.up else 9) + R * .35; cx = x0 + w / 2; za, zb = float(g.z1 - (2 if p.hut == 'townhall' else 0)), float(g.z2 - 1); zm = (za + zb) / 2; H = (zb - za) / 2
        skin = s.patched(HULL, 7, .2)
        for side in (-1, 1):
            st = stage[0] if side == g.m else stage[1]; px = cx + side * (w / 2 - R - .1)
            if not st: continue
            def f(u, v, q):
                t = (q - zm) / H
                if abs(t) >= 1: return False
                k = (1 - abs(t) ** 2.6) ** .5 * (1 if t > -.2 else .97); rr = math.hypot((u - px) / R, (v - cy) / (R * .86))
                return rr < k and (st == 3 or (st == 2 and q > zm - 1 or t > -.86 and rr > k - 1.15 / R and (int(q) % 4 == 0 or abs(v - cy) < .5 and abs(u - px) > R * .6)))
            def mat(x, q, z):
                if st < 3 and z < zm and not (st == 2 and z > zm - 1): return RUST
                if q == int(cy) and (z - int(za)) % 7 not in (0, 1) and st == 3: return IRON
                return skin(x, q, z)
            s.form(p, (int(px - R) - 1, int(cy - R), int(za), int(px + R) + 1, int(cy + R) + 1, int(zb)), f, mat)
            if st == 3:                                                # intake and landing light on the nose
                z = next((k for k in range(p.sz) if (int(px), int(cy), k) in p.b), None)
                if z is not None:
                    for i in (-1, 0, 1): p.set(int(px) + i, int(cy) - 1, z, IRON) if (int(px) + i, int(cy) - 1, z) in p.b else None
                    for i in (-1, 0, 1): p.set(int(px) + i, int(cy) - 1, z, AMBER) if i and (int(px) + i, int(cy) - 1, z) in p.b else None
        g.ship = cx, cy, R
        if stage[2]:                                                   # bridge
            c = g.c; hw = max(2, int(w / 2 - 2 * R)) if stage[2] > 1 else 2; b = g.y if g.up else 8; z0 = g.z1 + (3 if g.up else 2); h = 3 + stage[2]
            def f(u, v, q): return abs(u - c - .5) < hw + .5 - .5 * max(0, v - b - h + 2) and v < b + h and q > z0 + .9 * max(0, v - b - 1)
            s.form(p, (c - hw, b, z0, c + hw, b + h, g.z2 - 3), f, lambda x, q, z: HULL2 if q != b + h - 1 else HULL)
            for x in range(c - hw + 1, c + hw):
                for q in range(b + 1, b + h - 1):
                    z = next((k for k in range(p.sz) if (x, q, k) in p.b), 0); p.set(x, q, z, AMBER if q < b + h - 2 or stage[2] < 3 else 'minecraft:brown_stained_glass'); p.set(x, q, z + 1, IRON)
            for q in range(b, b + 1): s.bar(p, c - hw, q, z0 - 1, c + hw, q, z0 - 1, OLD + '_slab[type=bottom,waterlogged=false]')

    def m_civic(s, p, g): s.ship(p, g, {1: (0, 0, 1), 2: (1, 0, 1), 3: (2, 1, 2), 4: (3, 2, 3), 5: (3, 3, 3)}[g.n])

    def d_civic(s, p, g):
        cx, cy, R = g.ship; n = g.n; s.rail(p, g) if n < 4 else None
        if n in (2, 3, 4):                                             # scaffold and tarpaulin on the side still open
            side = g.m if n == 2 else -g.m; x = int(cx + side * (cx - (0 if p.hut == 'townhall' else g.x1) - 1)); t = int(cy + R)
            for z in range(g.z1 + 2, g.z1 + g.d // 2, 4): s.bar(p, x, 2, z, x, t, z, girder())
            s.bar(p, x, t + 1, g.z1 + 2, x, t + 1, g.z1 + g.d // 2, s.PLANK)
        if p.hut == 'townhall' and n >= 3:
            for x in ((3, 12), (p.sx - 13, p.sx - 4))[:1 if n == 3 else 2]:
                for q in x: s.bar(p, q, 8, g.z1 + 1, q, 10 + n // 5, g.z1 + 1, girder())
                s.cloth(p, x[0], g.z1 + 1, x[1], g.z1 + 5, (11, 11, 12, 12), 1, tint=n % 2)
        if n == 5:
            b = g.y + 6 if g.up else 14; s.bar(p, g.c, b, g.z2 - 5, g.c, b + 3, g.z2 - 5, girder()); s.lampup(p, g.c, b + 4, g.z2 - 5); s.dish(p, g.c + 1, b + 2, g.z2 - 9, 2.6)

    # mind: a reactor turned into a hall of books
    def dish(s, p, x, y, z, r):
        """Antenna turned to the sky over the street."""
        def f(u, v, w):
            a, b, c = u - x - .5, v - y - .5, w - z - .5; t = b * .64 - c * .77; q = max(0, a * a + b * b + c * c - t * t); return q < r * r and abs(t - q / (1.9 * r)) < .8
        s.form(p, (int(x - r) - 1, int(y - r) - 1, int(z - r) - 1, int(x + r) + 1, int(y + r) + 1, int(z + r) + 1), f, lambda *a: sheet('zinc'), True)
        s.put(p, x, y + 2, z - 2, 'minecraft:lightning_rod[facing=up,powered=false,waterlogged=false]')

    def m_mind(s, p, g):
        n, y = g.n, g.y; F = g.r2[1] if g.up else g.z1 + 1; zb = g.z2 - 2; r = min(g.w - 2, zb - F + 1) / 2; cz = zb + 1 - r; c = g.c + .5; r = min(r, 8.5)
        def body(rr, a, h, lit):
            s.drum(p, 'y', c, cz, rr, a, a + h - 1, lambda x, q, z: (AMBER if (x + z) % 4 else IRON) if (q - a) in lit else OLD if q in (a, a + h - 1) else HULL2)
            for q in lit: s.drum(p, 'y', c, cz, rr - 1, a + q, a + q, lambda *k: IRON)
        def dome(rr, a, h, m=HULL): s.form(p, (int(c - rr) - 1, a, int(cz - rr) - 1, int(c + rr) + 1, a + int(h) + 1, int(cz + rr) + 1), lambda u, v, w: ((u - c) ** 2 + (w - cz) ** 2) / rr ** 2 + ((v - a) / h) ** 2 < 1, lambda x, q, z: m)
        if n == 1: dome(r, 8, 3, OLD)
        elif n == 2: body(r, 8, 4, (2,)); dome(r - .5, 12, 2.5)
        elif n == 3: body(r, y, 4, (2,)); body(r * .7, y + 4, 2, ())
        elif n == 4: body(r, y, 6, (2, 4)); dome(r - .5, y + 6, 3.5)
        elif p.hut in ('enchanter', 'beekeeper', 'graveyard'):          # dome of amber panes on iron ribs
            body(r, y, 3, ()); rr = r - .4; h = r * 1.15
            for x in range(int(c - rr) - 1, int(c + rr) + 2):
                for z in range(int(cz - rr) - 1, int(cz + rr) + 2):
                    for q in range(y + 3, y + 4 + int(h)):
                        k = lambda d: ((x + .5 - c) ** 2 + (z + .5 - cz) ** 2) / (rr - d) ** 2 + ((q + .5 - y - 3) / (h - d)) ** 2 < 1
                        if k(0): p.set(x, q, z, (IRON if x == g.c or z == int(cz) or r > 5 and abs(x - g.c) == abs(z - int(cz)) or q == y + 5 else AMBER) if not k(1) else HULL2 if not k(2.2) else IRON)
        elif p.hut in ('school', 'alchemist', 'mechanic'): body(r, y, 5, (2,)); body(r * .66, y + 5, 3, (1,)); s.drum(p, 'y', c, cz, 1.6, y + 8, y + 9, lambda *k: IRON)
        else: body(r, y, 4, (2,)); body(r - 1, y + 4, 7, (1, 3, 5)); dome(r - .6, y + 11, r * .7, OLD); s.drum(p, 'y', c, cz, r, y + 10, y + 10, lambda *k: OLD)
        g.r, g.cz = r, cz

    def d_mind(s, p, g):
        n, y, m, r, cz = g.n, g.y, g.m, g.r, g.cz; s.rail(p, g)
        if n >= 2:                                                     # pipe climbing the drum
            x = g.c + m * int(r + 1) if m > 0 else g.c - int(r + 1); x = max(g.x1, min(g.x2, x)); z = int(cz); h = {2: 4, 3: 6, 4: 7, 5: 12}[n]
            s.bar(p, x, 8, z, x, y + h, z, COP); s.bar(p, min(x, x - 3 * m), y + h + 1, z, max(x, x - 3 * m), y + h + 1, z, COP)
        if n == 3: s.bar(p, g.c, y + 6, int(cz), g.c, y + 7, int(cz), IRON); s.dish(p, g.c, y + 9, int(cz) - 1, min(4, r * .8))
        if n == 5 and p.hut in ('school', 'alchemist', 'mechanic'): s.dish(p, g.c, y + 13, int(cz) - 1, 5.2); s.lampup(p, g.c, y + 15, int(cz) - 4)
        elif n == 5:
            t = y + 11 + int(r * .7) if p.hut not in ('enchanter', 'beekeeper', 'graveyard') else y + 3 + int(r * 1.15); s.bar(p, g.c, t, int(cz), g.c, t + 3, int(cz), girder()); s.lampup(p, g.c, t + 4, int(cz))
            if p.hut not in ('library', 'university'): return
            x = g.x1 + 2 if m > 0 else g.x2 - 2; s.bar(p, x, 8, g.z1 + 2, x, 10 if g.up else y + 5, g.z1 + 2, IRON); s.dish(p, x, 13 if g.up else y + 8, g.z1 + 2, 3.2)

    # war: the armoured bow of a ship, guns to the street
    def turret(s, p, x, z, y, r, ln):
        s.drum(p, 'y', x + .5, z + .5, r, y, y + 1, lambda a, q, b: IRON if q == y else RUST, True); s.drum(p, 'y', x + .5, z + .5, r - .8, y + 2, y + 2, lambda *a: IRON, True)
        for i in (-1, 1): s.bar(p, x + i, y + 1, max(0, int(z - r) - ln), x + i, y + 1, int(z - r), 'minecraft:polished_basalt[axis=z]')

    def m_war(s, p, g):
        n, y = g.n, g.y; x1, x2, z1, z2 = g.x1 + 1, g.x2 - 1, g.z1 + 1, g.z2 - 2; F = g.r2[1] if g.up else z1; skin = s.patched(HULL, g.seed, .35, (RUST, IRON, OLD)); a = F if g.up else z1
        if n == 1: p.ring(x1, z1, x2, z2, 8, 8, RUST); [p.set(x, 9, z1, IRON) for x in range(x1, x2 + 1) if (x - x1) % 3 != 1]
        elif n in (2, 3): h = 3; s.form(p, (x1, y, a, x2, y + h, z2), lambda u, v, w: v < y + h and w > a + .9 * (v - y) and u > x1 + .6 * (v - y) and u < x2 + 1 - .6 * (v - y), skin)
        else:
            h = 5 if n == 4 else 8; b = max(0, g.z1 - 1); c = g.c + .5; hw = (x2 - x1 + 1) / 2; ln = z2 - b + 1; lo = 10 if g.up else 8
            def f(u, v, w):                                            # bow: narrow at the front, wider and longer towards the deck
                k = (v - lo) / (y + h - lo); t = (w - b - (1 - k) * 4) / (ln * .55); return 0 < t and abs(u - c) < hw * min(1, t ** .6) * (.8 + .2 * k) and v < y + h - (0 if n == 4 or w > b + ln * .5 else .0)
            s.form(p, (x1, lo, b, x2, y + h, z2), f, lambda x, q, z: IRON if q == y + h - 3 else OLD if q == y + h - 1 else skin(x, q, z))

    def d_war(s, p, g):
        n, y, c = g.n, g.y, g.c; s.rail(p, g); mid = (g.r2[1] + g.z2) // 2 if g.up else (g.z1 + g.z2) // 2
        if n == 1: s.cloth(p, g.x1 + 2, g.z2 - 8, g.x2 - 2, g.z2 - 3, (11,) * 4, 1); [s.bar(p, x, 8, z, x, 10, z, MESH) for x in (g.x1 + 2, g.x2 - 2) for z in (g.z2 - 8, g.z2 - 3)]
        if n in (2, 3): s.turret(p, c, mid, y + 3, 2.6, 3 + n)
        if n == 4: s.turret(p, c, mid - 1, y + 5, 3, 5)
        if n == 5:
            s.turret(p, c, mid - 3, y + 8, 2.8, 5); q = min(g.z2 - 4, mid + 3); s.form(p, (c - 3, y + 8, q, c + 3, y + 13, g.z2 - 2), lambda u, v, w: v < y + 12 and w > q + .5 * (v - y - 8) and abs(u - c - .5) < 3, lambda x, k, z: AMBER if k == y + 10 and z < q + 3 else HULL2)
            s.bar(p, c, y + 12, g.z2 - 3, c, y + 16, g.z2 - 3, girder()); s.lampup(p, c, y + 17, g.z2 - 3)
        if n >= 3:
            for x in (g.x1 + 1, g.x2 - 1): s.lamp(p, x, 6, g.z1 - 1, 'north', 'red')

    # ------------------------------------------------------------ yards
    def shade(s, p, x1, z1, x2, z2, y, cloth='minecraft:brown_wool'):
        p.guard = getattr(p, 'guard', set())
        for x in (x1, x2):
            for z in (z1, z2): p.fill(x, 2, z, x, y - 1, z, s.WOOD_LOG + '[axis=y]' if z == z2 else MESH)
        if 'glass' in cloth: p.fill(x1, y, z1, x2, y, z2, cloth)
        else: s.cloth(p, x1, z1, x2, z2, (y, y, y + 1, y + 1), 0, tint=1 if (x2 - x1) % 2 else 0)

    def slope(s, p, r, y, h, side='north', skin='louvre'):
        for z in range(r[1], r[3] + 1):
            j = min(h, z - r[1] + 1); p.fill(r[0], y, z, r[2], y + j - 1, z, COP if z % 2 else OLD); p.fill(r[0], y + j - 1, z, r[2], y + j - 1, z, s.st((COP if z % 2 else OLD) + '_stairs', 'south')) if j < h else None

    def y_flanks(s, p, a, b, z1, z2, n):
        """Landing gear and stores on both sides of the great halls."""
        p.guard = getattr(p, 'guard', set())
        if n < 2: return
        for x1, x2, k in ((0, 4, 0), (p.sx - 5, p.sx - 1, 1)):
            z0 = z2 - 9
            s.box(p, x1, 2, z0, x2, 6, z2 - 3, (sheet('copper'), OCHRE)[k], 'z')
            if n >= 3: s.box(p, x1 + 1 - k, 2, z1 + 1, x2 - k, 5, z0 - 2, (sheet('industrial_iron'), sheet('andesite'))[k], 'z')

    def y_pen(s, p, a, b, z1, z2, n):
        super().y_pen(p, a, b, z1, z2, n)
        for z in range(z1, z2 + 1): p.set(b + 1, 2, z, s.FENCE)        # the wall of the hall stands one block back

    def y_stalls(s, p, a, b, z1, z2, n):
        super().y_stalls(p, a, b, z1, z2, n)
        for i in range(n):                                             # one sail over each box
            for z in range(z2 - 4 * i - 4, z2 - 4 * i + 1): p.fill(a, 5, z, a + 5, 5, z, CLOTH[2] if (z2 - z) % 4 in (0, 1) else CLOTH[i % 2])

    # ------------------------------------------------------------ huts with a drawing of their own
    def hut_kits(s, p, r, n, fam, kits, upper=True): s.hall(p, r, n, fam, upper, kits)

    def residence(s, n):
        p = s.Plan('home', 'fundamentals/residence', 'blockhutcitizen', 13, 13, (9, 2, 9)); p.fill(0, 1, 0, 12, 1, 12, s.PAVE)
        s.hall(p, (0, 1, 12, 12), n, 'home', True, ['bed craft furnace barrel', 'bed books pot', 'bed ^barrel ^plant', '^bed ^books', '^bed barrels'])
        p.finish(); return s.close(p)

    def builder(s, n):
        p = s.Plan('builder', 'fundamentals/builder', 'blockhutbuilder', 15, 15, (11, 2, 12)); p.fill(0, 1, 0, 14, 1, 14, s.PAVE)
        s.hall(p, (0, 4, 14, 14), n, 'store', True, ['rack*2 craft cutter', 'rack barrel', 'rack ^carto ^barrel', 'rack ^books', 'rack ^barrels'])
        s.bar(p, 1, 2, 1, 3, 2, 2, s.WOOD_LOG + '[axis=x]'); s.bar(p, 11, 2, 1, 13, 2, 2, RUST)
        if n > 1: s.bar(p, 1, 3, 2, 3, 3, 2, s.WOOD_LOG + '[axis=x]'); s.bar(p, 12, 3, 1, 13, 3, 2, COP)
        p.finish(); return s.close(p)

    def pod(s, p, x1, y, z1, x2, z2, h, seed):
        """Bridge of a ship used as a look-out: rounded, a band of amber glass on three sides."""
        cx, cz, a, b = (x1 + x2 + 1) / 2, (z1 + z2 + 1) / 2, (x2 - x1 + 1) / 2, (z2 - z1 + 1) / 2; m = y + h / 2
        skin = s.patched(HULL, seed, .15); s.form(p, (x1, y, z1, x2, y + h, z2), lambda u, v, w: (abs(u - cx) / a) ** 3 + (abs(w - cz) / b) ** 3 + (abs(v - m) / (h / 2)) ** 3 < 1, skin)

    def guardtower(s, n):
        p = s.Plan('guardtower', 'military/guardtower', 'blockhutguardtower', 9, 9, (5, 2, 5)); p.guard = set(); p.fill(0, 1, 0, 8, 1, 8, s.PAVE); T = 6 + 3 * n
        skin = s.patched(HULL, 11, .3); p.fill(1, 2, 1, 7, 7, 7, IRON)
        for x in range(1, 8):
            for z in range(1, 8): [p.set(x, y, z, sheet('andesite') if y < 5 else sheet('copper')) for y in range(2, 7)]
        for x in (0, 8):
            for z in (1, 4): p.fill(x, 2, z, x, 5, z, HULL2); p.set(x, 6, z, s.st(HULL + '_stairs', 'east' if x == 0 else 'west'))
        s.cliff(p, 8, T + (3 if n < 5 else 13), 3, side=1, reach=5, roof=6, deep=0 if n < 5 else 1)
        p.fill(3, 2, 7, 5, T + 1, 7, ROCK if n < 3 else RUST)
        for y in range(2, 7):
            for x in range(2, 7):
                for z in range(2, 7): p.set(x, y, z, AIR); p.guard.add((x, y, z))
                p.set(x, y, 7, p.b[(x, y, 7)] if s.full(p.b[(x, y, 7)]) else HULL)
        p.fill(2, 1, 2, 6, 1, 6, s.FLOOR); s.gate(p, 4, 0, 1, 0)
        for x in (1, 7): p.fill(x, 4, 4, x, 5, 4, s.GLASS)
        for x in (1, 7):                                               # four legs, braced
            for z in (1, 6): p.fill(x, 8, z, x, T, z, girder())
        for y in range(10, T - 1, 4):
            p.fill(1, y, 1, 7, y, 1, OLD + '_slab[type=top,waterlogged=false]'); [p.fill(x, y, 1, x, y, 6, OLD + '_slab[type=top,waterlogged=false]') for x in (1, 7)]
        if n >= 3: s.box(p, 1, 8, 2, 7, 11, 5, OCHRE if n == 3 else sheet('copper'), 'x')                    # a container caught in the scaffold
        if n >= 4: s.box(p, 2, 12, 1, 6, 15, 5, sheet('industrial_iron'), 'z')
        p.fill(0, T, 0, 8, T, 7, IRON); p.stairs(0, 0, 8, 8, T, OLD + '_stairs', top=True); y = T + 1
        if n == 1:
            for x in (0, 8): p.fill(x, y, 0, x, y, 7, MESH); p.fill(x, y + 1, 0, x, y + 2, 0, MESH); p.fill(x, y + 1, 6, x, y + 2, 6, MESH)
            p.fill(1, y, 0, 7, y, 0, MESH); s.cloth(p, 0, 0, 8, 6, (y + 3,) * 4, 1)
        elif n in (2, 3):
            s.box(p, 0, y, 0, 8, y + 5, 7, sheet('andesite') if n == 2 else sheet('copper'), 'x')
        elif n == 4: s.pod(p, 0, y - 1, 0, 8, 7, 7, 4)
        else:
            s.pod(p, 0, y - 1, 0, 8, 8, 9, 5)
        if n > 1:
            for x in range(2, 7):
                for z in range(2, 7):
                    for q in range(y, y + 4): p.set(x, q, z, AIR); p.guard.add((x, q, z))
            for x in range(1, 8):
                for z in range(1, 8):
                    for q in range(y, y + 5):
                        if (x in (1, 7) or z in (1, 7) or q == y + 4) and not s.full(p.b.get((x, q, z), SUB)): p.set(x, q, z, HULL)
            for q in (y + 1, y + 2):
                for i in range(2, 7):
                    if i % 2 or n >= 4: p.fill(i, q, 0, i, q, 0, AIR); p.set(i, q, 1, AMBER)
                    if i < 6:
                        for x, o in ((1, 0), (7, 8)): p.set(o, q, i, AIR); p.set(x, q, i, AMBER)
            s.lantern(p, 4, y + 3, 3)
        if n >= 3: s.lamp(p, 4, T - 1, 0, 'north'); s.turret(p, 4, 3, y + (6 if n == 3 else 7 if n == 4 else 9), 2, 2) if n < 5 else s.dish(p, 3, y + 11, 3, 3.2)
        if n == 5: s.bar(p, 6, y + 8, 5, 6, y + 13, 5, girder()); s.lampup(p, 6, y + 14, 5)
        for q in range(7, T + 1): p.set(4, q, 6, AIR); p.set(4, q, 5, AIR) if q == T + 1 else None
        p.ladder(4, 2, 6, T + 1, 'north')
        for q in range(2, T + 2):
            if not s.full(p.b.get((4, q, 7), SUB)): p.set(4, q, 7, HULL)
        p.bed(6, 2, 3, 'north', 'brown'); p.rack(2, 2, 6, 'east'); s.lantern(p, 4, 6, 4)
        if n >= 2: p.banner(2, 6, 0, 'north', 'contrebande')
        p.finish(); return s.close(p)

    def barrackstower(s, n):
        p = s.Plan('barrackstower', 'military/barrackstower', 'blockhutbarrackstower', 7, 7, (4, 2, 5)); p.guard = set(); p.fill(0, 1, 0, 6, 1, 6, s.FLOOR); h = 12 + n
        A, B = sheet('industrial_iron'), (sheet('copper'), RUST)[n % 2]
        s.box(p, 0, 2, 1, 6, 6, 6, A, 'z'); s.box(p, 0, 7, 0, 6, 11, 6, B, 'x')
        for x in (0, 6): p.fill(x, 2, 0, x, 6, 0, girder())
        s.cliff(p, 6, 8 + 2 * n, 9, side=-1, reach=4, roof=12)
        for y in list(range(2, 6)) + list(range(7, 11)):
            for x in range(1, 6):
                for z in range(2, 6): p.set(x, y, z, AIR); p.guard.add((x, y, z))
        for x in range(0, 7):
            for y in range(2, 12):
                if not s.full(p.b.get((x, y, 6), SUB)): p.set(x, y, 6, HULL)
        p.fill(1, 6, 2, 5, 6, 5, s.PLANK); p.fill(3, 2, 1, 3, 3, 1, AIR); p.door(3, 2, 1, 'south', s.WOOD); p.guard |= {(3, 2, 0), (3, 3, 0)}; p.ladder(3, 2, 5, 7, 'north')
        for q in [(1, 2, 4), (5, 7, 4), (1, 7, 4), (1, 7, 2), (5, 7, 2)][:n]: p.bed(*q, 'south', 'brown')
        for x in (1, 5): p.fill(x, 8, 0, x, 9, 0, AMBER)
        for z in (3,): [p.fill(x, 8, z, x, 9, z, AMBER) for x in (0, 6)]
        s.lantern(p, 2, 5, 3); s.lantern(p, 2, 10, 3); y = 12
        if n == 1: p.ring(0, 0, 6, 6, y, y, MESH)
        else:
            s.pod(p, 0, y - 1, 0, 6, 6, 3 + n, 5) if n > 2 else p.fill(1, y, 1, 5, y, 5, RUST); t = y + (n + 2 if n > 2 else 1); s.turret(p, 3, 3, t, 2.4, 3)
            if n >= 4: s.bar(p, 5, t, 5, 5, t + n, 5, girder()); s.lampup(p, 5, t + n + 1, 5)
        s.lamp(p, 3, 5, 0, 'north', 'red')
        if n >= 3: p.banner(1, 5, 0, 'north', 'contrebande')
        p.finish(); return s.close(p)

    def barracks(s, n):
        """Curtain of armour plates and containers between the four towers."""
        p = super().barracks(n); h = 2 + min(n, 4); mat = lambda q, y: (sheet('industrial_iron'), RUST, sheet('andesite'), sheet('copper'))[(q // 4 + (y > 4)) % 4]
        for x in (0, 26):
            for z in range(7, 20):
                p.set(x, h + 1, z, MESH)
                for y in range(2, h + 1): p.set(x, y, z, IRON if z % 4 == 3 or y == h else mat(z, y))
        for a, b in ((7, 10), (16, 19)):
            for x in range(a, b + 1):
                p.set(x, h + 1, 0, MESH)
                for y in range(2, h + 1): p.set(x, y, 0, IRON if x in (a, b) or y == h else mat(x, y))
        if n >= 3:                                                     # gate beam with its lights
            p.fill(10, h + 2, 0, 16, h + 2, 0, COP); [p.fill(x, h + 1, 0, x, h + 1, 0, IRON) for x in (10, 16)]; s.lampup(p, 10, h + 3, 0); s.lampup(p, 16, h + 3, 0)
        return s.close(p)

    def gatehouse(s, n):
        """Two stacks of containers in the mouth of the canyon, a ship's spine across the pass."""
        p = s.Plan('gatehouse', 'military/gatehouse', 'blockhutgatehouse', 19, 9, (15, 2, 6)); p.guard = set(); p.fill(0, 1, 0, 18, 1, 8, s.PAVE); cans = (sheet('copper'), sheet('industrial_iron'), OCHRE, sheet('andesite'))
        for i, x1 in enumerate((0, 12)):
            x2 = x1 + 6; s.box(p, x1, 2, 1, x2, 7, 7, cans[1 + i], 'z'); s.box(p, x1, 8, 0, x2, 13, 7, cans[3 * i], 'z'); m = -1 if i == 0 else 1
            s.cliff(p, 8, 10 + 4 * n, 5 + i, x1, x2, m, 7, roof=14); p.fill(x1 + 1, 2, 7, x2 - 1, 12, 7, HULL)
            for y in list(range(2, 8)) + list(range(9, 13)):
                for x in range(x1 + 2, x2 - 1):
                    for z in range(2, 7): p.set(x, y, z, AIR); p.guard.add((x, y, z))
            for x in (x1 + 1, x2 - 1): p.fill(x, 2, 2, x, 12, 6, cans[1 + i])
            p.fill(x1 + 2, 1, 2, x2 - 2, 1, 6, s.FLOOR); p.fill(x1 + 2, 8, 2, x2 - 2, 8, 6, s.PLANK)
            p.fill(x1 + 2, 4, 1, x2 - 2, 5, 1, AMBER); p.fill(x1 + 2, 10, 0, x2 - 2, 11, 0, AMBER); p.fill(x1 + 2, 10, 1, x2 - 2, 11, 1, AIR); c = x1 + 3
            if n == 1: s.cloth(p, x1, 0, x2, 6, (16, 16, 17, 17), 1); [s.bar(p, x, 14, z, x, 16, z, MESH) for x in (x1, x2) for z in (0, 6)]
            elif n == 2: s.turret(p, c, 3, 14, 3, 2)
            else: s.pod(p, x1, 13, 0, x2, 7, 7, i + 3); s.turret(p, c, 3, 20, 2.4, 2); s.bar(p, c, 14, 0, c, 16, 0, AMBER)
            if n >= 2: p.banner(x1 + 1, 7, 0, 'north', 'contrebande'); p.fill(x1 + 1, 7, 1, x1 + 1, 7, 1, IRON)
        s.form(p, (7, 6, 0, 11, 8, 8), lambda u, v, w: v > 6.4 + (.0 if 1 < w < 7.5 else 1), s.patched(HULL, 3)); p.fill(7, 7, 1, 11, 8, 7, HULL); [p.fill(7, 9, z, 11, 9, z, MESH) for z in (1, 7)]
        if n >= 2: [p.fill(x, 12, 4, x, 12, 4, IRON) for x in (7, 11)]; p.fill(7, 13, 3, 11, 13, 5, COP); s.lampup(p, 9, 14, 4)
        if n >= 3: s.crane(p, 8, 4, 14, 5, 4, 3, 30)
        for a, b, x, f in ((5, 6, 6, 'west'), (12, 13, 12, 'east')): [p.fill(a, y, 4, b, y + 1, 4, AIR) for y in (2, 9)]; p.door(x, 2, 4, f, s.WOOD)
        p.fill(3, 2, 7, 3, 10, 7, HULL); p.ladder(3, 2, 6, 9, 'north'); p.bed(2, 2, 3, 'south', 'brown'); p.bed(16, 2, 3, 'south', 'brown'); p.rack(14, 2, 2, 'south')
        for x in (4, 14): s.lantern(p, x, 7, 4); s.lantern(p, x, 12, 4)
        for z in (3, 5): p.fill(7, 2, z, 7, 6, z, IRON); p.fill(11, 2, z, 11, 6, z, IRON)
        p.fill(8, 5, 4, 10, 6, 4, MESH); p.fill(8, 2, 4, 10, 2, 4, f'{s.WOOD}_fence_gate[facing=north,in_wall=false,open=false,powered=false]'); p.fill(7, 2, 4, 7, 3, 4, AIR); p.fill(11, 2, 4, 11, 3, 4, AIR)
        p.tag(9, 1, 4, 'gate')
        for x in (8, 10): p.tag(x, 1, 2, 'knight'); p.tag(x, 8, 3, 'archer')
        p.finish(); return s.close(p)

    def warehouse(s, n): return super().warehouse(n)

    def mysticalsite(s, n):
        """A wreck fallen in a ring of rock; its core still glows, and people come to sit around it."""
        p = s.Plan('mysticalsite', 'mystic/mysticalsite', 'blockhutmysticalsite', 21, 21, (13, 2, 15)); p.guard = set(); p.fill(0, 1, 0, 20, 1, 20, s.PAVE); H = 4 + 3 * n
        def ring(u, v, w):                                             # horseshoe open to the street
            q = math.hypot(u - 10.5, w - 10.5); a = math.degrees(math.atan2(abs(u - 10.5), w - 10.5)); open_ = (90, 110, 125, 135, 145)[n - 1]
            if a > open_: return False
            t = H * (1 - .75 * (a / open_) ** 1.5) - 1.8 * noise(int(u) // 3, int(w) // 3) + 2
            return v < t and q > 9.1 + .7 * noise(int(u) // 2, int(v) // 2, int(w) // 2) - .5 * (int(v) % 4 == 0) - max(0, v - 9) * .28
        s.form(p, (0, 2, 0, 20, H + 3, 20), ring, s.rockmat)
        r = 1.7 + .72 * n; skin = s.patched(HULL, 2, .3)               # the hull, nose up, driven into the back wall
        def wreck(u, v, w):
            t = (w - 19) * -.62 + (v - 3) * .78; q = (w - 19) * .78 + (v - 3) * .62; L = 6 + 3.5 * n; k = t / L
            return -.2 < k < 1 and math.hypot(u - 10.5, q) < r * (1 - max(0, k) ** 2.4) ** .5 and w > 13.5 - (v - 5) * .8
        s.form(p, (3, 2, 0, 17, 34, 20), wreck, lambda x, y, z: IRON if (y + z) % 6 == 0 else skin(x, y, z))
        for x in range(8, 13):                                         # basin and core
            for z in range(7, 12): p.set(x, 1, z, IRON if x in (8, 12) or z in (7, 11) else 'minecraft:water[level=0]')
        h = 3 + n; p.fill(10, 1, 9, 10, 1 + h, 9, AMBER); p.set(10, 1, 9, IRON); p.set(10, 2, 9, COP); p.set(10, 2 + h, 9, COP); p.set(10, 3, 9, 'minecraft:magma_block')
        for y in range(4, 2 + h): p.set(10, y, 9, 'minecraft:magma_block' if y % 3 == 0 else AMBER)
        if n >= 2:
            for x, z in ((8, 7), (12, 7), (8, 11), (12, 11))[:4 if n > 2 else 2]: p.fill(x, 2, z, x, 2 + n, z, BASALT); s.lampup(p, x, 3 + n, z)
        for i, (x, z) in enumerate([(5, 7), (15, 7), (5, 9), (15, 9), (5, 11), (15, 11), (8, 14), (12, 14), (6, 13), (4, 5)][:2 * n]):
            p.set(x, 2, z, f"{s.CHAIR}[facing={'west' if x < 10 else 'east'},half=bottom,shape=straight,waterlogged=false]"); p.tag(x, 2, z, 'sit')
        if n >= 4: s.cloth(p, 2, 4, 6, 12, (8, 6, 9, 7), 1, 'z', 1)
        ax, ay, az = p.anchor
        for y in (2, 3):
            for x in (ax - 1, ax, ax + 1): p.set(x, y, az, AIR); p.set(x, y, az - 1, AIR); p.set(x, y, az - 2, AIR) if p.b.get((x, y, az - 2)) != None else None
        p.finish(); return s.close(p)

    # ------------------------------------------------------------ last pass
    DYE = (('minecraft:green_', 'minecraft:brown_'), ('minecraft:black_wool', 'minecraft:orange_wool'), ('minecraft:black_carpet', 'minecraft:orange_carpet'))
    def close(s, p):
        """Recolours the shared furniture, joins fences and panes, empties what nobody can see."""
        for c, b in p.b.items():
            for a, q in s.DYE:
                if b.startswith(a): p.b[c] = b.replace(a, q)
        opaque = lambda b: s.full(b) and not re.search(r'glass|leaves|blockhut|rack|_bed|cauldron|brewing|anvil|grindstone|stonecutter|lectern|hopper|composter|campfire|enchant|bell|pot|grave|magma|lightning|water|chain|barrel|grate', b) and b != SUB
        g = lambda x, y, z: p.b.get((x, y, z), SUB); out = {}; near6 = ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))
        for (x, y, z), b in p.b.items():
            n = b.split('[')[0]
            if y > 1 and opaque(b) and 'cobblestone' not in b and all(opaque(g(x + i, y + j, z + k)) for i, j, k in near6): out[(x, y, z)] = AIR
            mesh, wood, pane = n == MESH, n.endswith('_fence') and n != MESH, n.endswith('_pane')
            if not (mesh or wood or pane): continue
            near = {}
            for d, (i, k) in DIR.items():
                q = g(x + i, y, z + k); m = q.split('[')[0]; gate = '_fence_gate' in m and (re.search(r'facing=(\w+)', q)[1] in ('north', 'south')) == (i != 0)
                near[d] = opaque(q) or 'glass' in q and pane or gate and not pane or (m == MESH if mesh else m.endswith('_fence') and m != MESH if wood else False)
            out[(x, y, z)] = n + '[' + ','.join(f'{d}={str(bool(near[d])).lower()}' for d in sorted(near)) + ',waterlogged=false]'
        p.b.update(out); return p


SmugglersCanyon.HUTS = [(SmugglersCanyon.builder, 5), (SmugglersCanyon.residence, 5), (SmugglersCanyon.guardtower, 5)] + ch.huts(SmugglersCanyon)
STYLES = (SmugglersCanyon,)
