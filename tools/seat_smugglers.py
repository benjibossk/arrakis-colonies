"""The den of the canyon: a freighter that never took off again, run aground under a rock lip, with containers bolted to its flanks; its hold is the fighting pit."""
import math, zlib
import colony_seats as S
from colony_seats import AIR, SUB, SOLID, SX, SZ, CX, DIR, step

M, C = 'minecraft:', 'create:'
HULL, HULL2, ROCK, MUD, OLD, COP = C + 'cut_tuff', C + 'polished_cut_tuff', C + 'cut_dripstone', M + 'packed_mud', M + 'waxed_exposed_cut_copper', M + 'waxed_cut_copper'
IRON, RUST, POST, BROWN = C + 'industrial_iron_block', C + 'weathered_iron_block', M + 'polished_basalt[axis=y]', M + 'brown_terracotta'
AMBER, RED, GLOW, WHITE = M + 'orange_stained_glass', M + 'red_stained_glass', M + 'glowstone', M + 'light_gray_stained_glass'
WOOD, WSTAIR = 'dunemm:mesquite_planks', 'dunemm:mesquite_stair'
LAMP, HANG, BARREL = M + 'lantern[hanging=false,waterlogged=false]', M + 'lantern[hanging=true,waterlogged=false]', M + 'barrel[facing=up,open=false]'
CZ = 24


def sheet(m): return f'createdeco:{m}_sheet_metal[axis=y]'


def noise(*v): return zlib.crc32(repr(v).encode()) % 1000 / 1000


def draw(n):
    p = S.Seat('smugglers_canyon', n, ROCK); s = S.Shell(p)
    # ---- the freighter: ribs every five blocks, a blunt nose, a tail that rises
    def size(z): return 1 - max(0, 13 - z) ** 1.7 * .012 - max(0, z - 35) ** 2 * .006

    def ship(x, y, z, off=0.):
        if not 5 <= z <= 44: return False
        f = size(z); rib = z % 5 == 0; a, b = 14.2 * f + rib * .7 - off, 13.2 * f + rib * .7 - off
        yy = y - 1 - max(0, z - 38) * .5
        return yy >= -1 and (abs(x - CX) / a) ** 2.7 + (max(0, yy) / b) ** 2.7 <= 1
    # ---- the rock it leans on: a back wall, then a lip over the tail
    rock = {1: (12, 40, 99), 2: (20, 38, 36), 3: (27, 36, 22)}[n]
    wave = lambda x, y: 1.6 * math.sin(x * .55 + y * .2) + 1.1 * math.sin(x * .23 - y * .42 + 2)

    def cliff(x, y, z):
        top = rock[0] + 2.2 * math.sin(x * .4 + 1) + 1.2 * math.sin(x * .9) - (abs(x - CX - 6) / 9) ** 2
        top += 1.5 * math.sin(z * .6 + x * .3) + 1.1 * math.sin(z * .27 - x * .5)
        if y > top or z > 46 - (1.4 + wave(x, y * .7) * .6 + max(0, y - top + 4) * .5) or x < 1 + wave(z, y) * .5 or x > 43 - wave(z + 9, y) * .5: return False
        if z >= rock[1] + wave(x, y) + abs(x - CX) * -.12 * (y < 9): return True
        return y > top - 6 and z >= rock[2] + 1.4 * wave(x, y) + (top - y) * 1.3 + abs(x - CX) * .35
    s.where(cliff, 'rock', 30); s.where(ship, 'ship')
    s.where(lambda x, y, z: 37 <= z <= 43 and y <= 6 - (z > 41) and abs(x - CX) <= 15 and not ship(x, y, z), 'rock')
    if n > 1: s.box(8, 1, 18, 9, 7, 32, 'ship'); s.box(35, 1, 18, 36, 7, 32, 'ship')
    s.box(CX - 6, 1, 3, CX + 6, 8, 8, 'jaw')
    boxes = [(1, 1, 18, 7, 7, 32, 'west'), (37, 1, 18, 43, 7, 32, 'east')] if n > 1 else [(4, 1, 20, 8, 4, 28, 'west'), (36, 1, 19, 40, 4, 26, 'east')]
    if n > 1: boxes += [(3, 8, 20, 8, 11, 30, 'west2')]
    if n > 2: boxes += [(36, 8, 17, 41, 11, 27, 'east2'), (2, 12, 23, 7, 15, 33, 'west3')]
    for b in boxes: s.box(*b)
    if n > 1:                                                                # the bridge, a glazed cab on the back of the hull
        t = 17 if n == 2 else 19; s.box(CX - 6, 12, 22, CX + 6, t - 4, 30, 'cab'); s.box(CX - 7, t - 3, 20, CX + 7, t, 31, 'cab')
    if n > 2: s.box(36, 1, 33, 39, 7, 35, 'rock')
    for x in range(SX):                                                      # no slit between the rock and what it covers, no loose stone
        for z in range(28, SZ):
            ys = [y for y in range(1, 32) if (x, y, z) in s.mass]
            for a, b in zip(ys, ys[1:]):
                if 1 < b - a <= 10 and s.mass[(x, b, z)] == 'rock':
                    for y in range(a + 1, b): s.mass[(x, y, z)] = 'rock'
    for _ in range(4):
        for q in [(x, y, z) for x in range(SX) for y in range(1, 20) for z in range(28, SZ) if (x, y, z) not in s.mass]:
            if any((q[0], y, q[2]) in s.mass for y in range(q[1] + 1, 30)) and sum((q[0] + a, q[1] + b, q[2] + c) in s.mass or q[1] + b < 1 for a, b, c in S.SIX) >= 4: s.mass[q] = 'rock'
    seen = {q for q in s.mass if q[1] == 1}; todo = list(seen)
    while todo:
        x, y, z = todo.pop()
        for a, b, c in S.SIX:
            q = (x + a, y + b, z + c)
            if q in s.mass and q not in seen: seen.add(q); todo.append(q)
    for q in [q for q in s.mass if q not in seen]: del s.mass[q]
    # ---- rooms
    s.carve(lambda x, y, z: 17 <= z <= 38 and ship(x, y, z, 2.7 + (z % 5 == 0) * .5) and abs(x - CX) <= 11, 'hold')
    s.dig(CX - 4, 2, 0, CX + 4, 6, 16, 'open')
    if n > 1:
        s.dig(3, 2, 20, 6, 5, 30, 'crew'); s.dig(38, 2, 20, 41, 5, 30, 'bar')
        for x0, x1, name in ((7, 10, 'crew'), (34, 37, 'bar')): s.dig(x0, 2, 23, x1, 4, 25, name)
    if n > 2: s.dig(15, 5, 41, 28, 8, 43, 'cache'); s.dig(27, 5, 38, 28, 7, 40, 'cache')

    def outer(part, x, y, z, free):
        up = (0, 1, 0) in free
        if part == 'rock': return MUD if (y + int(wave(x, 0))) % 7 == 3 else BROWN if (y + int(wave(x, 0))) % 7 == 5 else ROCK
        if part == 'jaw':
            if (0, 0, -1) in free and max(abs(x - CX), y - 2) == 5: return M + 'yellow_terracotta' if (x + y) % 3 else IRON
            return IRON
        if part in ('ship', 'wall'):
            if z % 5 == 0: return IRON
            k = noise('p', (x + 40) // 4, y // 3, z // 5)
            if y in (5, 6) and abs(x - CX) > 9: return OLD if k < .75 else RUST
            return OLD if k > .9 else HULL2 if k > .5 else HULL
        if part == 'cab':
            t = 17 if n == 2 else 19
            if up or y in (t - 3, t): return IRON
            if y in (t - 2, t - 1): return IRON if x % 4 == 2 and z % 5 != 2 or z % 5 == 0 and not (0, 0, -1) in free else AMBER
            return POST if x % 3 == 1 else HULL2
        b = next(b for b in boxes if b[6] == part); edge = sum((x in (b[0], b[3]), y in (b[1], b[4]), z in (b[2], b[5]))) >= 2
        if edge or z % 5 == 0 and not up: return IRON
        return {'west': sheet('copper'), 'east': sheet('industrial_iron'), 'west2': sheet('industrial_iron'), 'east2': sheet('copper'), 'west3': M + 'yellow_terracotta'}[part]

    def inner(room, x, y, z, way):
        if room == 'hold':
            if way[2]: return IRON if (x - CX) % 4 == 0 or y == 2 else RUST if noise(x // 3, y // 3) > .7 else HULL
            return IRON if z % 5 == 0 else OLD if y in (5, 6) else HULL if (y + z // 5) % 2 else HULL2
        return IRON if y == (5 if room == 'cache' else 2) else WOOD if room == 'bar' else ROCK if room == 'cache' else HULL2

    def floor(room, x, y, z):
        if room == 'hold':
            d = max(abs(x - CX), abs(z - CZ)); c = d + min(abs(x - CX), abs(z - CZ))
            if d == 7 or c in (11, 12) and d < 7: return M + 'yellow_terracotta' if (x + z) % 2 else M + 'black_terracotta'
            return MUD if d < 7 and c < 11 else IRON if x % 4 == 2 or z % 5 == 0 else HULL
        return WOOD if room == 'bar' else IRON if room == 'open' and abs(x - CX) == 4 else MUD if room != 'crew' else HULL
    s.skin(outer, inner, floor)
    # ---- the hold: portholes of white light in the vault, amber strips low on the ribs
    for z in range(18, 38, 5):
        for dz in (0, 2):
            for x in range(CX - 8, CX + 9, 4):
                ys = [y for y in range(2, 18) if (x, y, z + dz) in s.room]
                if ys and p.get(x, ys[-1] + 1, z + dz) != AIR: p.set(x, ys[-1] + 1, z + dz, WHITE); p.set(x, ys[-1] + 2, z + dz, GLOW)
    for z in (19, 22, 27, 29, 32):
        for x, o in ((CX - 12, -1), (CX + 12, 1)):
            if (x, 3, z) not in s.room and (x - o, 3, z) in s.room: p.set(x, 3, z, AMBER); p.set(x + o, 3, z, GLOW)
    # ---- the platform of the chief: two flights of planks, the great fan behind, a pilot's seat
    for x in range(CX - 9, CX + 10):
        for z in range(34, 39):
            if (x, 2, z) not in s.room: continue
            for y in (2, 3): p.set(x, y, z, IRON if (x - CX) % 4 == 0 and z == 34 else RUST)
            p.set(x, 4, z, WOOD)
    for i, z in enumerate((31, 32, 33)):
        for x in range(CX - 3, CX + 4):
            for y in range(2, 2 + i): p.set(x, y, z, WOOD)
            p.set(x, 2 + i, z, step(WSTAIR, 'south'))
        for x in (CX - 4, CX + 4):
            for y in range(2, 3 + i): p.set(x, y, z, IRON)
    for x in range(CX - 5, CX + 6):
        for y in range(5, 13):
            d = math.hypot(x - CX, y - 8)
            if (x, y, 38) in s.room and (x, y, 39) not in s.room:
                if d < 3.2: p.set(x, y, 39, C + 'encased_fan[facing=north]' if (x + y) % 2 == 0 and d > .5 else IRON)
                elif d < 4.4: p.set(x, y, 39, AMBER if (x + y) % 2 else COP); p.set(x, y, 40, GLOW if (x + y) % 2 else IRON)
    p.set(CX, 5, 37, step(M + 'dark_oak_stairs', 'south')); p.set(CX, 5, 38, OLD); p.set(CX, 6, 38, M + 'brown_wool')
    for x in (CX - 1, CX + 1): p.set(x, 5, 37, step(WSTAIR, 'west' if x < CX else 'east')); p.set(x, 5, 38, OLD)
    for x, z, h in ((14, 37, 3), (15, 37, 2), (14, 36, 1), (31, 37, 2), (30, 37, 3), (31, 36, 1)):                      # the hoard
        for y in range(5, 5 + h):
            if (x, y, z) in s.room: p.set(x, y, z, BARREL if (x + y) % 2 else OLD if y == 5 else M + 'orange_wool')
    p.body(CX, 5, 36, 'north', 'seat_chief'); p.body(CX - 5, 5, 35, 'north', 'seat_guard'); p.body(CX + 5, 5, 35, 'north', 'seat_guard')
    for x, z, h in ((11, 18, 2), (12, 18, 3), (11, 19, 1), (33, 18, 3), (32, 18, 1), (33, 19, 2), (11, 33, 2), (33, 33, 2), (11, 31, 1), (33, 31, 1)):
        for y in range(2, 2 + h):
            if (x, y, z) in s.room: p.set(x, y, z, BARREL if (x + y + z) % 3 == 0 else RUST if (x + y) % 2 else OLD)
    for z in (21, 27):                                                       # benches of the bettors along the ribs
        for dz in range(3):
            for x, f in ((11, 'west'), (33, 'east')):
                if (x, 2, z + dz) in s.room: p.set(x, 2, z + dz, step(WSTAIR, f))
    for x, z, f in ((13, 20, 'east'), (31, 20, 'west'), (13, 29, 'east'), (31, 29, 'west'))[:n + 1]: p.body(x, 2, z, f, 'seat_folk')
    if n > 1:
        for z in (21, 29): p.bed(3, 2, z, 'south', ('brown', 'orange')[z > 25])
        for x, z, st in ((3, 25, BARREL), (6, 20, M + 'smithing_table'), (6, 29, M + 'crafting_table'), (6, 30, BARREL)): p.set(x, 2, z, st)
        for x in (5, 40):
            for z in (22, 28): p.set(x, 5, z, HANG)
        for z in range(27, 30): p.set(40, 2, z, M + 'dark_oak_slab[type=top,waterlogged=false]')
        for z in (20, 21): p.set(41, 2, z, BARREL); p.set(41, 3, z, BARREL); p.set(38, 2, z, M + 'stripped_dark_oak_log[axis=y]')
        for z in range(27, 30): p.set(42, 3, z, AMBER); p.set(43, 3, z, GLOW)
        p.set(40, 3, 28, M + 'candle[candles=2,lit=true,waterlogged=false]')
        p.body(6, 2, 24, 'east', 'seat_guard'); p.body(41, 2, 28, 'west', 'seat_folk')
        for x in (CX - 5, CX + 5): p.body(x, 2, 1, 'north', 'seat_guard')
    if n > 2:
        for x in range(16, 26):
            for y in range(5, 6 + int(noise(x) * 2.9)): p.set(x, y, 43, BARREL if noise(x, y) > .5 else OLD)
        p.bed(16, 5, 42, 'west', 'brown')
        for x in (18, 25): p.set(x, 8, 42, HANG)
        p.body(20, 5, 42, 'east', 'seat_guard'); p.body(24, 5, 42, 'west', 'seat_folk')
    # ---- the gate: a ramp mouth with red lamps, the cargo door raised above it
    for x in range(CX - 4, CX + 5): p.set(x, 7, 3, RED if x % 2 else IRON); p.set(x, 7, 4, GLOW if x % 2 else IRON)
    for z in (9, 13):
        for x in (CX - 5, CX + 5): p.set(x, 4, z, AMBER); p.set(x + (1 if x > CX else -1), 4, z, GLOW)
        p.set(CX, 7, z, AMBER); p.set(CX, 8, z, GLOW)
    for x in range(CX - 4, CX + 5):                                          # canvas awning
        for z in (0, 1, 2): p.set(x, 7 if z else 6, z, M + ('orange_wool' if x % 3 else 'light_gray_wool')) if n > 1 else None
    if n > 1:
        for x in (CX - 5, CX + 5):
            for y in range(2, 8): p.set(x, y, 0, POST)
            p.set(x, 7, 1, IRON); p.set(x, 7, 2, IRON)
    # ---- spice stains on the hull, a mast, a crane
    if n > 1:
        t = 17 if n == 2 else 19
        for y in range(t + 1, t + (5 if n == 2 else 8)): p.set(CX + 4, y, 24, M + 'lightning_rod[facing=up,powered=false,waterlogged=false]' if y > t + 2 else POST)
        for x in range(CX - 5, CX): p.set(x, t + 1, 26, sheet('industrial_iron'))
        for x in range(CX - 4, CX - 1): p.set(x, t + 2, 27, sheet('industrial_iron'))
    if n > 2:
        for y in range(1, 18): p.set(5, y, 10, IRON if y % 4 == 0 else COP)
        for z in range(2, 16): p.set(5, 18, z, IRON if z % 3 == 0 else COP)
        for y in range(19, 21): p.set(5, y, 10, IRON)
        for y in range(12, 18): p.set(5, y, 3, M + 'chain[axis=y,waterlogged=false]')
        for x in (4, 5, 6):
            for z in (2, 3, 4): p.set(x, 11, z, OLD); p.set(x, 10, z, RUST)
    S.seal(p, HULL)
    S.grounds(p, lambda x, z: IRON if abs(x - CX) == 4 and z < 20 else HULL if abs(x - CX) < 4 and z < 20 else MUD if noise(x // 2, z // 2) > .55 else ROCK)
    for x, z, h in ((9, 3, 2), (10, 3, 1), (9, 4, 1), (35, 4, 3), (36, 4, 1), (35, 5, 2), (38, 12, 1), (39, 12, 2), (6, 14, 1)):
        for y in range(2, 2 + h): p.set(x, y, z, BARREL if (x + y) % 2 else OLD)
    for x, z in ((14, 2), (30, 2), (4, 6), (40, 8), (5, 34), (39, 34)):
        if p.get(x, 2, z) not in (AIR, SUB): continue
        p.set(x, 2, z, POST); p.set(x, 3, z, LAMP)
    for x in (CX - 5, CX + 5): p.banner(x, 5, 2, 'north', 'contrebande')
    p.sign(ROCK); p.duel = (CX, 2, CZ)
    return p.finish()


SEATS = {'smugglers_canyon': draw}
