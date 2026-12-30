"""The temple of the Emperor Paul: a round door in deep rings under a vertical slot, water and palms before it, and a throne up a broad dark stair against a golden sun."""
import math
import colony_seats as S
from colony_seats import AIR, SUB, SOLID, SX, SZ, CX, step

M = 'minecraft:'
WALL, FOOT, STAIR, STAIR2, TRIM, DARK = M + 'smooth_sandstone', M + 'cut_sandstone', M + 'smooth_sandstone_stairs', M + 'sandstone_stairs', M + 'chiseled_sandstone', M + 'brown_terracotta'
PAVE, MID, BAND, FLOOR = 'create:polished_cut_limestone', 'create:cut_limestone', 'create:cut_ochrum', M + 'terracotta'
WOOD, WSTAIR, WTOP, BEAM = M + 'dark_oak_planks', M + 'dark_oak_stairs', M + 'dark_oak_slab[type=top,waterlogged=false]', M + 'dark_oak_log[axis=y]'
GLASS, EYE, SUN, GLOW, WATER = M + 'orange_stained_glass', M + 'light_blue_stained_glass', M + 'yellow_stained_glass', M + 'glowstone', M + 'water[level=0]'
LAMP, HANG, BARREL, BOOK = M + 'lantern[hanging=false,waterlogged=false]', M + 'lantern[hanging=true,waterlogged=false]', M + 'barrel[facing=up,open=false]', M + 'bookshelf'
CANDLE = M + 'candle[candles=3,lit=true,waterlogged=false]'
LEAF, TRUNK = 'dunemm:mesquite_leaves[distance=1,persistent=true,waterlogged=false]', 'dunemm:mesquite_log[axis=y]'
CZ = 24


def draw(n):
    p = S.Seat('atreides_muaddib', n, FOOT); s = S.Shell(p)
    H = {1: 9, 2: 10, 3: 11}[n]; top = {1: 15, 2: 17, 3: 19}[n]
    door = lambda x, y: math.hypot(x - CX, y - 6)
    # ---- masses: the hall in level steps, the thick front that carries the rings
    s.batter(5, 14, 39, 45, 1, H + 4, (99, 3, 4, 4), 'hall'); s.batter(8, 10, 36, 14, 1, top, (99, 5, 6, 6), 'front')
    s.where(lambda x, y, z: door(x, y) <= 9.6 and 9 <= z <= 14 and y >= 1, 'front', top)
    dh = {1: 2, 2: 4, 3: 5}[n]; s.where(lambda x, y, z: H + 4 < y <= H + 4 + dh and math.hypot(x - CX, z - 27) <= 7.4 + n - (y - H - 5) // 2 * (2 if n < 3 else 1), 'drum', H + 9)      # the council chamber, a stepped drum
    if n > 1:
        s.batter(1, 18, 9, 34, 1, 8, (4, 4, 5, 99), 'wing'); s.batter(35, 18, 43, 34, 1, 8, (4, 4, 99, 5), 'wing')
    if n > 2:
        s.where(lambda x, y, z: 38 <= z <= 42 and y >= 1 and (math.hypot(x - CX, y - 18) <= 11.4 or y < 18 and abs(x - CX) <= 11 + (18 - y) // 5), 'sun', 30)   # the great disc
        for a, b in ((3, 9), (35, 41)): s.batter(a, 10, b, 17, 1, 13, (4, 99, 4, 4), 'pylon')
    # ---- rooms
    s.dig(10, 2, 17, 34, H, 38, 'hall')
    s.carve(lambda x, y, z: H < y <= H + 2 and math.hypot(x - CX, z - CZ) <= 6.4, 'hall')
    s.carve(lambda x, y, z: 8 <= z <= 16 and y >= 2 and (y <= H or z < 15) and door(x, y) <= {8: 9.4, 9: 8.4, 10: 7.4, 11: 6.4, 12: 5.4}.get(z, 4.4), 'open')
    s.carve(lambda x, y, z: 8 <= z <= 12 and abs(x - CX) <= 1 and 6 <= y <= top, 'open'); s.dig(CX - 4, 2, 8, CX + 4, 5, 16, 'open')
    if n > 1:
        s.dig(3, 2, 20, 6, 5, 31, 'legion'); s.dig(38, 2, 20, 41, 5, 31, 'archive')
        for x0, x1, r in ((7, 9, 'legion'), (35, 37, 'archive')): s.dig(x0, 2, 23, x1, 4, 25, r)
    if n > 2: s.dig(12, 2, 41, 32, 5, 43, 'chamber'); s.dig(33, 2, 37, 34, 4, 43, 'chamber')

    def ring(d): return (WALL, BAND, MID)[int(d) % 3]

    def outer(part, x, y, z, free):
        up = (0, 1, 0) in free; side = [d for d in free if d[1] == 0]; c = z if side and side[0][0] else x
        if part == 'sun':
            d = math.hypot(x - CX, y - 18); return DARK if abs(x - CX) <= 1 and y > 18 else ring(d + .4) if d <= 11.6 else FOOT if y % 5 == 0 else WALL
        if part == 'drum': return PAVE if up and not side else (BAND if y % 4 == 1 else WALL)
        if part == 'front':
            d = door(x, y); lo = y - abs(x - CX)
            if d <= 11: return ring(d)
            return PAVE if up and not side else FOOT if y <= 2 else BAND if lo % 6 == 0 else MID if lo % 6 == 3 else WALL
        if up and not side: return PAVE
        if y <= 2: return FOOT
        if part == 'pylon' and (y + c) % 5 == 0: return BAND
        return TRIM if y % 6 == 0 else MID if y % 3 == 1 else WALL

    def inner(room, x, y, z, way):
        c = z if way[0] else x
        if room == 'hall':
            if way[1]: return WOOD if max(abs(x - CX), abs(z - CZ)) % 4 == 3 else WALL
            return DARK if y == 2 else FOOT if c % 6 == 4 else BAND if y in (3, H) else WALL
        return FOOT if y == 2 else MID if way[1] else BAND if y == 5 else WALL

    def floor(room, x, y, z):
        if room == 'hall':
            d = math.hypot(x - CX, z - CZ); return (DARK if d >= 6.5 else (MID, WALL)[int(d) % 2]) if d < 7.5 else WOOD
        return PAVE if room == 'open' else WOOD if room in ('archive', 'chamber') else FLOOR
    s.skin(outer, inner, floor)
    # ---- the eye above the ringed floor
    for x in range(CX - 7, CX + 8):
        for z in range(CZ - 7, CZ + 8):
            d = math.hypot(x - CX, z - CZ)
            if d <= 6.4 and (x, H + 2, z) in s.room:
                if d < 1.6 or 3 <= d < 4.4: p.set(x, H + 3, z, EYE if d < 1.6 else M + 'white_stained_glass'); p.set(x, H + 4, z, GLOW)
                else: p.set(x, H + 3, z, BAND if d >= 5 else WALL)
    for a, b in ((-5, -5), (5, -5), (-5, 5), (5, 5)): p.set(CX + a, 1, CZ + b, GLOW)
    # ---- the golden sun behind the throne, cut by two dark beams, with lattice on each side
    cy, rad = H + 1, H - 3.6
    for x in range(11, 34):
        for y in range(5, H + 1):
            d = math.hypot(x - CX, y - cy); a = abs(x - CX); beam = a == 1 + (y - 5) // 2
            if d <= rad:
                if beam: p.set(x, y, 39, DARK)
                elif d > rad - 1: p.set(x, y, 39, BAND)
                else: p.set(x, y, 39, SUN); p.set(x, y, 40, GLOW if (x + y) % 2 else BAND)
            elif a > 7 and y < H:
                if (a - 8) % 3 and y % 3 != 1: p.set(x, y, 39, GLASS); p.set(x, y, 40, GLOW if y % 2 else MID)
                else: p.set(x, y, 39, WOOD)
    # ---- the broad dark stair: three steps from wall to wall, a narrower flight on top
    for x in range(11, 34):
        for z in range(32, 39):
            h = min(z - 32, 2) if abs(x - CX) <= 9 else min(z - 32, 1)
            for y in range(2, 2 + h): p.set(x, y, z, DARK)
            if abs(x - CX) <= 9: p.set(x, 2 + h, z, step(WSTAIR, 'south') if z - 32 <= 2 else WOOD)
            else: p.set(x, 2 + h, z, step(WSTAIR, 'south') if z - 32 <= 1 else WOOD)
    for x in (CX - 9, CX + 9): p.set(x, 5, 38, FOOT); p.set(x, 6, 38, CANDLE)
    p.set(CX, 5, 38, step(M + 'smooth_red_sandstone_stairs', 'south'))
    for x in (CX - 1, CX + 1): p.set(x, 5, 38, BAND)
    for z in (35, 36): p.set(CX, 5, z, M + 'red_carpet')
    p.body(CX, 5, 37, 'north', 'seat_chief')
    for x in (CX - 4, CX + 4): p.body(x, 5, 37, 'north', 'seat_guard')
    for z in (19, 29):                                                       # stone benches out of the ring, lamps set in the wall
        for x, f in ((11, 'west'), (33, 'east')):
            for dz in (0, 1): p.set(x, 2, z + dz, step(STAIR, f))
    for z in (20, 28):
        for x, o in ((9, -1), (35, 1)): p.set(x, 5, z, GLASS); p.set(x + o, 5, z, GLOW)
    for x, z, f in ((13, 19, 'east'), (31, 19, 'west'), (13, 30, 'east'), (31, 30, 'west'))[:n + 1]: p.body(x, 2, z, f, 'seat_folk')
    if n > 1:
        for z in (20, 30): p.bed(3, 2, z, 'south', 'orange')
        for x, z, st in ((3, 25, BARREL), (3, 26, M + 'grindstone[face=floor,facing=east]'), (3, 27, M + 'smithing_table'), (6, 31, M + 'target[power=0]'), (6, 20, BARREL)): p.set(x, 2, z, st)
        for z in (20, 21, 22, 28, 29, 30, 31):
            for y in (2, 3, 4): p.set(41, y, z, BOOK if y != 3 or z % 2 else WOOD)
        for z in (27, 28, 29): p.set(39, 2, z, WTOP)
        p.set(38, 2, 28, step(WSTAIR, 'west')); p.set(39, 3, 27, CANDLE); p.set(41, 2, 26, M + 'cartography_table')
        for x in (5, 40):
            for z in (21, 29): p.set(x, 5, z, HANG)
        p.body(5, 2, 24, 'east', 'seat_guard'); p.body(38, 2, 24, 'west', 'seat_folk')
        for x in (CX - 6, CX + 6): p.body(x, 2, 7, 'north', 'seat_guard')
    if n > 2:
        p.bed(13, 2, 42, 'west', 'red'); p.set(12, 2, 43, BARREL); p.set(12, 3, 43, LAMP)
        for x in range(16, 21): p.set(x, 2, 43, BOOK); p.set(x, 3, 43, BOOK)
        for x in (23, 24): p.set(x, 2, 43, WTOP)
        p.set(23, 3, 43, CANDLE)
        for x in (18, 27): p.set(x, 5, 42, HANG)
        p.set(33, 4, 40, HANG); p.body(28, 2, 42, 'west', 'seat_folk'); p.body(8, 2, 24, 'east', 'seat_guard')
    S.seal(p, FOOT)
    # ---- the water court: a long pool each side of the way, palms and planters
    S.grounds(p, lambda x, z: PAVE if abs(x - CX) <= 4 else FOOT if z < 9 else MID if (x + z) % 5 == 0 else M + 'sand')
    for x1, x2 in ((5, 15), (29, 39)):
        for x in range(x1, x2 + 1):
            for z in range(1, 6):
                if x in (x1, x2) or z in (1, 5): p.set(x, 1, z, TRIM if (x + z) % 4 == 0 else FOOT); p.set(x, 2, z, STAIR.replace('_stairs', '_slab') + '[type=bottom,waterlogged=false]')
                else: p.set(x, 0, z, SOLID); p.set(x, 1, z, WATER); (x * 5 + z * 3) % 7 == 0 and p.set(x, 2, z, M + 'lily_pad')
    for x, z, h in ((3, 3, 6), (41, 3, 6), (17, 3, 5), (27, 3, 5)):
        if abs(x - CX) == 5: p.set(x, 2, z, FOOT); p.set(x, 3, z, LAMP); continue
        for y in range(2, 2 + h): p.set(x, y, z, TRUNK)
        for a, b in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1), (2, 0), (-2, 0), (0, 2), (0, -2), (3, 0), (-3, 0), (0, 3), (0, -3), (2, 2), (-2, -2), (2, -2), (-2, 2)):
            u, v, k = x + a, z + b, max(abs(a), abs(b))                      # palm fronds: they rise, spread and droop
            for y in ((h + 2,) if k < 2 else (h + 2, h + 1) if k == 2 else (h + 1, h)):
                if 0 <= u < SX and 0 <= v < SZ and p.get(u, y, v) == AIR: p.set(u, y, v, LEAF)
    for x in (8, 11, 33, 36):
        if p.get(x, 2, 6) == AIR: p.set(x, 2, 6, FOOT); p.set(x, 3, 6, LEAF)
    for x, h in ((11, 'atreides'), (33, 'fremen')): p.banner(x, 9, 7 if n > 9 else 9, 'north', h) if p.get(x, 9, 10) not in (AIR, SUB) and p.get(x, 9, 9) == AIR else None
    p.sign(FOOT); p.duel = (CX, 2, CZ)
    return p.finish()


SEATS = {'atreides_muaddib': draw}
