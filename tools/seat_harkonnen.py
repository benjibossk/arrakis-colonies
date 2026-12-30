"""The hall of the Baron: a black ribbed hill with a ring of light over the gate, and inside a nave of ribs, a high bench and a white moon behind it."""
import math
import colony_seats as S
from colony_seats import AIR, SUB, SOLID, SX, SZ, CX, DIR, step

M = 'minecraft:'
WALL, RIB, DARK, FOOT, TRIM, GROOVE = M + 'polished_blackstone', M + 'polished_deepslate', M + 'black_concrete', M + 'polished_blackstone_bricks', M + 'smooth_basalt', M + 'blackstone'
RIM, RIMS, STAIR, STAIR2, PAVE = 'create:polished_cut_deepslate', 'create:polished_cut_deepslate_stairs', M + 'polished_blackstone_stairs', M + 'polished_deepslate_stairs', M + 'deepslate_tiles'
GLASS, GLOW, WHITE = M + 'white_stained_glass', M + 'glowstone', M + 'white_concrete'
LAMP, HANG = M + 'soul_lantern[hanging=false,waterlogged=false]', M + 'soul_lantern[hanging=true,waterlogged=false]'
BARS = M + 'iron_bars[east=true,north=false,south=false,waterlogged=false,west=true]'
CZ, AX = 24, 10                                                              # duel centre, half width of the nave


def draw(n):
    p = S.Seat('harkonnen_giedi_prime', n, FOOT); s = S.Shell(p)
    top = {1: 13, 2: 13, 3: 15}[n]                                           # free height of the nave on its axis
    tiers = {1: ((19.6, 5), (17.4, 9), (14.6, 13), (9.5, 15)), 2: ((21.6, 6), (19.4, 11), (16, 16), (11, 19), (6.5, 21)),
             3: ((22, 8), (20, 14), (16.6, 19), (12.4, 23), (8.4, 26), (4.6, 29))}[n]
    # ---- the hill: drums set one on the other, each one ringed with standing ribs
    def drum(x, y, z):
        d = math.hypot(x - CX, z - 25); a = math.atan2(z - 25, x - CX) + math.pi; lo = 1
        for r, hi in tiers:
            if lo <= y <= hi:
                rib = int(a * r / 1.6) % 2; return (d <= r - (0 if rib and y < hi else 1.1)), rib, y == hi or y == lo
            lo = hi + 1
        return False, 0, False
    s.where(lambda x, y, z: drum(x, y, z)[0], 'hill')
    s.where(lambda x, y, z: 5 <= z <= 16 and math.hypot(x - CX, y - 4) <= 8.3 - (z % 3 == 1) * .9, 'gate')      # the gate: a ribbed pipe lying in the hill
    s.where(lambda x, y, z: 38 <= z <= 43 and abs(x - CX) <= 8 - (z == 43) - (x % 2 and z > 41) and y <= 14 - max(0, abs(x - CX) - 3), 'gate')   # the back of the bench
    # ---- rooms: a nave whose section is an arch, one rib out of two stands in the room
    def nave(x, y, z):
        if not 17 <= z <= 38 or y < 2: return False
        a = AX + (1 if z % 2 == 0 else 0); h = top - 1 + (1 if z % 2 == 0 else 0); u = abs(x - CX)
        if u > a: return False
        t = (y - 3) / max(1, h - 3)
        return t <= 0 or t < 1 and u <= a * math.sqrt(max(0, 1 - max(0, t) ** 2.6)) + .3
    s.carve(nave, 'nave')
    s.carve(lambda x, y, z: z < 17 and (x - CX) ** 2 + (y - 4) ** 2 <= 13 and y >= 2 and z >= 5, 'open'); s.dig(CX - 3, 2, 0, CX + 3, 6, 4, 'open')
    if n >= 2:
        for x0, x1, name, door in ((3, 8, 'guards', (9, 11)), (36, 41, 'cells', (33, 35))):
            s.carve(lambda x, y, z: x0 <= x <= x1 and 19 <= z <= 30 and 2 <= y <= 5 and not (y == 5 and x in (x0, x1)), name)
            s.dig(door[0], 2, 23, door[1], 4, 25, name)
    if n >= 3:
        s.carve(lambda x, y, z: 41 <= z <= 44 and 2 <= y <= 5 and 15 <= x <= 29 and math.hypot(x - CX, z - 25) < 20, 'chamber')
        s.dig(30, 2, 37, 31, 4, 42, 'chamber')

    def outer(part, x, y, z, free):
        up = (0, 1, 0) in free
        if y == 1: return GROOVE
        if part == 'gate':
            d = math.hypot(x - CX, y - 4)
            if (0, 0, -1) in free and z <= 5: return (RIM, WALL)[int(d) % 2]
            return RIM if z % 3 == 1 else GROOVE if z % 3 == 0 else WALL
        _, rib, edge = drum(x, y, z)
        if edge: return TRIM if not up else DARK if int(math.hypot(x - CX, z - 25)) % 4 == 1 else RIM
        return RIB if rib else GROOVE

    def inner(room, x, y, z, way):
        if room == 'nave':
            if way[2]: return (WALL, RIM)[int(math.hypot(x - CX, y - 7)) % 2]
            return RIM if z % 2 else GROOVE if y < 4 else WALL
        if way == (0, -1, 0): return RIM if (x + z) % 2 else WALL
        return TRIM if y == 2 else (RIB, WALL)[(z if way[0] else x) % 2]

    def floor(room, x, y, z):
        if room == 'nave':
            d = math.hypot(x - CX, z - CZ)
            if 8.4 <= d < 9.4 and abs(x - CX) < 9: return RIM
            if 5.6 <= d < 6.5: return M + 'gray_concrete'
            if abs(x - CX) >= 9: return GROOVE
            return FOOT if (x + z) % 7 == 0 else WALL
        return PAVE
    s.skin(outer, inner, floor)

    # ---- the gate: a ring of white light round the hole
    for x in range(CX - 7, CX + 8):
        for y in range(2, 12):
            d = math.hypot(x - CX, y - 4)
            if 4.4 < d < 5.6: p.set(x, y, 5, GLASS); p.set(x, y, 6, GLOW)
    # ---- the nave: light comes from the foot of the ribs and from the moon behind the bench
    for z in range(18, 38, 4):
        for x, o in ((CX - AX - 1, -1), (CX + AX + 1, 1)):
            for y in (2, 3):
                if (x, y, z) in s.room and (x + o, y, z) not in s.room: p.set(x, y, z, GLASS); p.set(x + o, y, z, GLOW)
    for x in range(CX - 5, CX + 6):
        for y in range(3, 14):
            d = math.hypot(x - CX, y - 9)
            if (x, y, 38) not in s.room: continue
            if d < 2.3: p.set(x, y, 39, WHITE)
            elif d < 3.4: p.set(x, y, 39, GLASS); p.set(x, y, 40, GLOW)
            elif d < 4.5: p.set(x, y, 39, DARK)
    # ---- the dais: a black block of five courses, a flight each side of the axis, a bench as wide as the room
    for i in range(4):
        z = 32 + i
        for x in range(CX - 7, CX + 8):
            for y in range(2, 2 + i): p.set(x, y, z, WALL)
            p.set(x, 2 + i, z, step(RIMS if x % 2 else STAIR, 'south'))
        for x in (CX - 8, CX + 8):
            for y in range(2, 4 + i): p.set(x, y, z, RIM)
    for x in range(CX - 8, CX + 9):
        for z in (36, 37, 38):
            if (x, 2, z) not in s.room: continue
            for y in (2, 3, 4): p.set(x, y, z, WALL)
            p.set(x, 5, z, RIM if x % 2 else WALL)
    for x in range(CX - 3, CX + 4): p.set(x, 6, 38, step(STAIR, 'south'))
    for x in (CX - 4, CX + 4): p.set(x, 6, 38, FOOT); p.set(x, 7, 38, step(RIMS, 'east' if x < CX else 'west'))
    p.set(CX, 6, 38, M + 'red_wool'); p.set(CX, 6, 37, M + 'red_carpet')
    for x in (CX - 6, CX + 6): p.set(x, 6, 38, FOOT); p.set(x, 7, 38, LAMP)
    p.set(CX, 6, 37, AIR); p.body(CX, 6, 37, 'north', 'seat_chief'); p.body(CX - 5, 6, 37, 'north', 'seat_guard'); p.body(CX + 5, 6, 37, 'north', 'seat_guard')
    for x, z, f in ((13, 21, 'east'), (31, 21, 'west'), (13, 29, 'east'), (31, 29, 'west'))[:n + 1]: p.body(x, 2, z, f, 'seat_folk')
    if n >= 2:
        for x, z in ((4, 28), (7, 28)): p.bed(x, 2, z, 'south', 'black')
        for x, z, st in ((3, 20, 'barrel[facing=up,open=false]'), (4, 19, 'smithing_table'), (8, 19, 'grindstone[face=floor,facing=south]'), (3, 25, 'barrel[facing=up,open=false]')): p.set(x, 2, z, M + st)
        for x, z in ((5, 21), (5, 27), (38, 21), (38, 27)): p.set(x, 5, z, HANG)
        for z in (22, 27):                                                   # barred cells along the east wall
            for x in range(36, 42): p.set(x, 2, z, BARS); p.set(x, 3, z, BARS); p.set(x, 4, z, BARS); p.set(x, 5, z, DARK)
        p.body(6, 2, 24, 'east', 'seat_guard'); p.body(38, 2, 24, 'west', 'seat_guard'); p.body(40, 2, 25, 'west', 'seat_folk')
        for x in (CX - 5, CX + 5): p.body(x, 2, 2, 'north', 'seat_guard')
    if n >= 3:                                                               # the baths of the Baron, behind the moon
        for x in range(18, 24):
            for z in (42, 43): p.set(x, 1, z, 'minecraft:water[level=0]')
        for x, z in ((17, 41), (25, 41)): p.set(x, 2, z, LAMP)
        p.bed(28, 2, 43, 'west', 'black') if (28, 2, 43) in s.room and (27, 2, 43) in s.room else None
        p.set(31, 4, 40, HANG); p.body(26, 2, 41, 'west', 'seat_folk')
    for (x, y, z), part in s.mass.items():                                   # slits of white light in the grooves of the drums
        if part != 'hill' or p.get(x, y, z) != GROOVE or y < 4: continue
        _, rib, edge = drum(x, y, z); a = math.atan2(z - 25, x - CX) + math.pi; r0 = next(r for r, hi in tiers if y <= hi)
        if int(a * r0 / 1.6) % 10 != 2 or edge or drum(x, y + 1, z)[2] and y % 2: continue
        way = max(DIR.values(), key=lambda d: d[0] * (x - CX) + d[1] * (z - 25)); q = (x - way[0], y, z - way[1])
        if p.get(x + way[0], y, z + way[1]) in (AIR, SUB) and p.get(*q) == SOLID: p.set(x, y, z, GLASS); p.set(*q, GLOW)
    S.seal(p, GROOVE)
    # ---- the causeway: two rails, a sunk road between them
    S.grounds(p, lambda x, z: PAVE if abs(x - CX) <= 3 else RIM if abs(x - CX) == 4 and z < 8 else GROOVE if (x * 3 + z) % 5 else TRIM)
    for z in range(0, 5):
        for x in (CX - 4, CX + 4): p.set(x, 2, z, RIM); z % 2 or p.set(x, 3, z, step(RIMS, 'south'))
    for x in (CX - 4, CX + 4): p.set(x, 3, 4, FOOT); p.set(x, 4, 4, LAMP); p.set(x, 3, 0, FOOT); p.set(x, 4, 0, LAMP)
    for x in (CX - 6, CX + 6): p.banner(x + (1 if x > CX else -1), 6, 4, 'north', 'harkonnen')
    p.sign(FOOT); p.duel = (CX, 2, CZ)
    return p.finish()


SEATS = {'harkonnen_giedi_prime': draw}
