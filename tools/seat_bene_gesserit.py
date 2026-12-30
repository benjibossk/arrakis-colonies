"""The chapter hall of Wallach IX: a cluster of blind grey towers over a slot of a door, and inside a dim room of niches under a ceiling of light, a round of stone in the floor."""
import math
import colony_seats as S
from colony_seats import AIR, SUB, SOLID, SX, SZ, CX, DIR, step

M = 'minecraft:'
WALL, FOOT, TRIM, DARK, PAVE, NICHE = M + 'stone', M + 'deepslate_bricks', M + 'polished_andesite', M + 'deepslate_tiles', M + 'smooth_stone', M + 'polished_tuff'
STAIR, TSTAIR, CHISEL = M + 'stone_stairs', M + 'polished_andesite_stairs', M + 'chiseled_stone_bricks'
GLASS, GLOW, WOOD, WSTAIR = M + 'light_gray_stained_glass', M + 'glowstone', M + 'dark_oak_planks', M + 'dark_oak_stairs'
LAMP, HANG, BOOK = M + 'lantern[hanging=false,waterlogged=false]', M + 'lantern[hanging=true,waterlogged=false]', M + 'bookshelf'
LEAF, LOG = M + 'oak_leaves[distance=1,persistent=true,waterlogged=false]', M + 'dark_oak_log[axis=y]'
CZ = 24


def draw(n):
    p = S.Seat('bene_gesserit_wallach', n, FOOT); s = S.Shell(p)
    H = {1: 8, 2: 9, 3: 11}[n]
    # ---- towers: (x1, z1, x2, z2, height, layers per setback n s w e). Each one stands on its own foot, none is alike
    body = [(8, 13, 36, 44, H + 4, (12, 12, 12, 12)), (13, 18, 31, 39, H + 7, (99, 99, 99, 99)), (17, 22, 27, 35, H + 9, (99, 99, 99, 99))]
    towers = {1: [(5, 11, 13, 21, 17, (6, 8, 7, 9)), (31, 12, 38, 20, 12, (9, 9, 9, 6))],
              2: [(3, 10, 13, 21, 23, (7, 9, 8, 11)), (31, 11, 39, 20, 16, (9, 9, 9, 7)), (26, 36, 37, 45, 19, (9, 12, 9, 8))],
              3: [(2, 9, 13, 21, 31, (7, 10, 8, 12)), (31, 10, 40, 20, 19, (9, 9, 9, 7)), (24, 34, 38, 45, 26, (9, 14, 9, 8)), (5, 35, 14, 45, 17, (9, 9, 7, 9))]}[n]
    for x1, z1, x2, z2, h, k in body: s.batter(x1, z1, x2, z2, 1, h, k, 'body')
    for c in range(15, 45, 4): s.box(7, 1, c, 37, H + 1 - (c % 8 == 3) * 3, c, 'body')      # buttresses, long and short
    for c in range(10, 37, 4): s.box(c, 1, 43, c, H + 1 - (c % 8 == 2) * 3, 45, 'body')
    if n > 1: s.batter(1, 18, 9, 33, 1, 8, (9, 9, 7, 99), 'wing'); s.batter(35, 18, 43, 33, 1, 8, (9, 9, 99, 7), 'wing')
    for i, (x1, z1, x2, z2, h, k) in enumerate(towers): s.batter(x1, z1, x2, z2, 1, h, k, f'tower{i}')
    s.box(CX - 6, 1, 9, CX + 6, H + 3, 13, 'porch'); s.box(CX - 5, H + 4, 10, CX + 5, H + 5, 13, 'porch')
    # ---- rooms
    s.dig(11, 2, 17, 33, H, 38, 'hall')
    for x in range(12, 33):
        for z in range(18, 38):
            if x % 5 != 2 and z % 5 != 2: s.room[(x, H + 1, z)] = 'hall'
    for z in range(9, 17):                                                   # the slot: tall, narrow, set back in three frames
        w = 4 if z == 9 else 3 if z < 12 else 2
        s.dig(CX - w, 2, z, CX + w, H + (z == 9) - (z > 11), z, 'open')
    if n > 1:
        s.dig(3, 2, 20, 6, 5, 31, 'cells'); s.dig(38, 2, 20, 41, 5, 31, 'books')
        for x0, x1, r in ((7, 10, 'cells'), (34, 37, 'books')): s.dig(x0, 2, 23, x1, 4, 25, r)
    if n > 2: s.dig(14, 2, 41, 33, 6, 43, 'garden'); s.dig(32, 2, 39, 33, 4, 40, 'garden')
    mid = {f'tower{i}': ((x1 + x2) // 2, (z1 + z2) // 2) for i, (x1, z1, x2, z2, h, k) in enumerate(towers)}

    def outer(part, x, y, z, free):
        up = (0, 1, 0) in free
        side = [d for d in free if d[1] == 0]
        if y <= 2: return FOOT
        if up and side: return TRIM
        if up: return DARK if part == 'body' else PAVE
        if part.startswith('tower'):
            c = (z - mid[part][1]) if side and side[0][0] else (x - mid[part][0])
            if y > 5 and c in (-2, 0, 2) and y % 12 not in (0, 1): return DARK
            return WALL if y % 12 else TRIM
        if part == 'porch': return TRIM if abs(x - CX) in (4, 6) else WALL
        c = z if side and side[0][0] else x
        return DARK if (c % 4 == 0 and 3 < y < H + 1 or c % 3 == 0 and y in (H + 5, H + 6)) else WALL

    def inner(room, x, y, z, way):
        if way == (0, -1, 0):
            if room == 'hall': return TRIM if y == H + 1 else WALL
            return TRIM if (x + z) % 3 == 0 else WALL
        if y == 2: return FOOT
        if room == 'hall':
            c = z if way[0] else x
            return TRIM if y in (3, H) or c % 5 == 2 else NICHE
        return WALL if room != 'garden' else NICHE

    def floor(room, x, y, z):
        if room == 'hall':
            d = math.hypot(x - CX, z - CZ)
            if d <= 7.4: return (PAVE, TRIM)[int(d / 1.5) % 2] if d > 1.6 else CHISEL
            return DARK if (x % 5 == 2 or z % 5 == 2) else FOOT
        return WOOD if room == 'books' else M + 'moss_block' if room == 'garden' and z == 43 else PAVE if room != 'open' else (PAVE if abs(x - CX) <= 1 else FOOT)
    s.skin(outer, inner, floor)
    # ---- the hall: a coffered ceiling, one coffer out of two gives light; niches in three rows along the walls
    for x in range(13, 33):
        for z in range(19, 38):
            if x % 5 in (4, 0) and z % 5 in (4, 0) and (x, H + 1, z) in s.room: p.set(x, H + 2, z, M + 'white_stained_glass'); p.set(x, H + 3, z, GLOW)
    for z in range(18, 38):
        if z % 5 == 2: continue
        for x, o in ((10, -1), (34, 1)):
            for y in range(4, H):
                if (x, y, z) in s.room or p.get(x, y, z) != NICHE or n > 1 and 22 <= z <= 26: continue
                if (y - 4) % 3 == 2: continue
                p.set(x, y, z, AIR if (y - 4) % 3 == 0 or z % 5 in (3, 1) else AIR)
                p.set(x + o, y, z, DARK)
                if (y - 4) % 3 == 0 and z % 5 == 4: p.set(x, y, z, M + 'candle[candles=3,lit=true,waterlogged=false]')
                elif (y - 4) % 3 == 0 and z % 5 == 0 and y > 4: p.set(x, y, z, M + 'decorated_pot[cracked=false,facing=north,waterlogged=false]')
                elif (y - 4) % 3 == 0 and z % 5 == 3: p.set(x, y, z, BOOK)
    for i in range(1, 12, 2):                                                      # small lights set flush in the outer ring of the round
        a = math.pi / 12 + i * math.pi / 6; x, z = round(CX + 6.6 * math.cos(a)), round(CZ + 6.6 * math.sin(a)); p.set(x, 1, z, GLOW)
    for x, z in ((CX - 3, CZ), (CX + 3, CZ), (CX, CZ - 3), (CX, CZ + 3)): p.set(x, 1, z, GLOW)
    # ---- the dais: three wide steps, a plain bench under one tall slot of light, a hanging veil each side
    for x in range(CX - 9, CX + 10):
        for z in range(33, 39):
            h = min(3, (z - 32), 3 if abs(x - CX) <= 7 else 2 if abs(x - CX) == 8 else 1)
            for y in range(2, 1 + h): p.set(x, y, z, FOOT)
            p.set(x, 1 + h, z, step(TSTAIR, 'south') if z - 32 <= h and h == z - 32 else PAVE if abs(x - CX) <= 7 else TRIM)
    for x in range(CX - 1, CX + 2):
        for y in range(5, H + 1): p.set(x, y, 39, GLASS if x == CX else TRIM); p.set(x, y, 40, GLOW if x == CX else WALL)
    for x in (CX - 3, CX - 4, CX + 3, CX + 4):
        for y in range(5, H + 1): p.set(x, y, 38, M + ('gray_wool' if x % 2 else 'black_wool'))
    for x in (CX - 1, CX, CX + 1): p.set(x, 5, 38, step(WSTAIR, 'south') if x == CX else M + 'dark_oak_slab[type=bottom,waterlogged=false]')
    p.body(CX, 5, 37, 'north', 'seat_chief'); p.body(CX - 6, 5, 36, 'north', 'seat_guard'); p.body(CX + 6, 5, 36, 'north', 'seat_guard')
    for x in (CX - 6, CX + 6): p.set(x, 5, 38, CHISEL); p.set(x, 6, 38, LAMP)
    for z in (18, 20, 28, 30):                                               # the benches of the sisters face the round
        for x, f in ((12, 'west'), (32, 'east')):
            for dz in (0, 1): p.set(x, 2, z + dz, step(WSTAIR, f))
    for x, z, f in ((14, 19, 'east'), (30, 19, 'west'), (14, 29, 'east'), (30, 29, 'west'))[:n + 1]: p.body(x, 2, z, f, 'seat_folk')
    if n > 1:
        for z in (20, 30): p.bed(3, 2, z, 'south', 'light_gray')
        p.set(3, 2, 26, M + 'barrel[facing=up,open=false]'); p.set(3, 3, 26, LAMP); p.set(6, 2, 31, M + 'dark_oak_slab[type=top,waterlogged=false]'); p.set(6, 3, 31, M + 'candle[candles=1,lit=true,waterlogged=false]')
        for x in range(3, 5):
            for y in range(2, 5): p.set(x, y, 28, WALL)
        for z in list(range(20, 23)) + list(range(26, 32)):
            for y in range(2, 6): p.set(41, y, z, BOOK if z % 3 else WOOD)
        for x in (38, 39, 40):
            for y in range(2, 5): p.set(x, y, 31, BOOK)
        p.set(39, 2, 28, M + 'dark_oak_slab[type=top,waterlogged=false]'); p.set(39, 2, 27, M + 'dark_oak_slab[type=top,waterlogged=false]'); p.set(39, 3, 28, M + 'candle[candles=2,lit=true,waterlogged=false]')
        p.set(38, 2, 21, M + 'lectern[facing=south,has_book=false,powered=false]')
        for x in (5, 39):
            for z in (21, 26, 30): p.set(x, 5, z, HANG)
        p.body(5, 2, 24, 'east', 'seat_guard'); p.body(5, 2, 30, 'north', 'seat_folk'); p.body(38, 2, 29, 'north', 'seat_folk'); p.body(37, 2, 24, 'west', 'seat_guard')
        for x in (CX - 5, CX + 5): p.body(x, 2, 7, 'north', 'seat_guard')
    if n > 2:                                                                # the walk behind the veil: a pool, four trees, a strip of light
        for x in range(18, 26): p.set(x, 1, 42, M + 'water[level=0]')
        for x in (15, 20, 25):
            p.set(x, 2, 43, LOG); p.set(x, 3, 43, LOG)
            for dx in (-1, 0, 1): p.set(x + dx, 4, 43, LEAF)
            p.set(x, 5, 43, LEAF)
        for x in range(15, 30, 2): p.set(x, 7, 42, GLASS); p.set(x, 8, 42, GLOW)
        p.body(28, 2, 42, 'west', 'seat_folk')
    # ---- the porch: light at the bottom of the slot, slots of light high in the towers
    for z in (11, 14):
        for x, o in ((CX - 4 + (z > 11), -1), (CX + 4 - (z > 11), 1)):
            for y in (4, 5): p.set(x, y, z, GLASS); p.set(x + o, y, z, GLOW)
    for i, (x1, z1, x2, z2, h, k) in enumerate(towers):
        for y in range(h - 7, h - 3):
            for (a, b) in DIR.values():
                x, z = mid[f'tower{i}']
                while 0 <= x < SX and 0 <= z < SZ and p.get(x, y, z) not in (AIR, SUB): x += a; z += b
                x -= a; z -= b
                if p.get(x, y, z) == DARK and p.get(x - a, y, z - b) == SOLID: p.set(x, y, z, GLASS); p.set(x - a, y, z - b, GLOW)
    S.seal(p, DARK)
    # ---- the court: rings of paving, needles of dark green
    def pave(x, z):
        d = math.hypot(x - CX, z - 1)
        if abs(x - CX) <= 1: return PAVE
        return (PAVE, FOOT, TRIM)[int(d) % 3] if d < 9 else M + 'moss_block' if z < 9 and 0 < x < 44 and z > 0 else FOOT if (x + z) % 3 else DARK
    S.grounds(p, pave)
    for x, z, h in ((7, 4, 8), (37, 4, 8), (4, 6, 6), (40, 6, 6), (10, 7, 5), (34, 7, 5)):
        if p.get(x, 2, z) != AIR: continue
        for y in range(1, h + 1): p.set(x, y, z, LOG if y < h else LEAF)
        for y in range(3, h):
            for a, b in DIR.values():
                if p.get(x + a, y, z + b) == AIR: p.set(x + a, y, z + b, LEAF)
    for x in (CX - 3, CX + 3):
        for z in (2, 6): p.set(x, 2, z, CHISEL); p.set(x, 3, z, LAMP)
    for x in (CX - 6, CX + 6): p.banner(x, 7, 8, 'north', 'bene_gesserit')
    p.sign(FOOT); p.duel = (CX, 2, CZ)
    return p.finish()


SEATS = {'bene_gesserit_wallach': draw}
