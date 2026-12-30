"""The castle of Caladan: a keep growing out of a mossy cliff, a round door in a square frame under the bull, and a low hall of dark timber lit by a half round lattice."""
import math
import colony_seats as S
from colony_seats import AIR, SUB, SOLID, SX, SZ, CX, DIR, step

M = 'minecraft:'
WALL, MOSSY, STAIR, TRIM, TSTAIR = M + 'stone_bricks', M + 'mossy_stone_bricks', M + 'stone_brick_stairs', M + 'polished_andesite', M + 'polished_andesite_stairs'
FOOT, ROCK, TUFF, MOSS, ROOF, BLACK = M + 'polished_deepslate', M + 'andesite', M + 'tuff', M + 'moss_block', M + 'deepslate_tiles', M + 'deepslate_bricks'
SPRUCE, OAK, POST, BEAM, OSTAIR = M + 'spruce_planks', M + 'dark_oak_planks', M + 'dark_oak_log[axis=y]', M + 'stripped_dark_oak_log[axis=x]', M + 'dark_oak_stairs'
GLASS, GLOW, TOP = M + 'white_stained_glass', M + 'glowstone', M + 'dark_oak_slab[type=top,waterlogged=false]'
LAMP, HANG, BARREL, BOOK = M + 'lantern[hanging=false,waterlogged=false]', M + 'lantern[hanging=true,waterlogged=false]', M + 'barrel[facing=up,open=false]', M + 'bookshelf'
BONE = M + 'bone_block[axis=x]'
LEAF = M + 'oak_leaves[distance=1,persistent=true,waterlogged=false]'
CZ = 24


def draw(n):
    p = S.Seat('atreides_caladan', n, BLACK); s = S.Shell(p)
    H = {1: 7, 2: 8, 3: 9}[n]
    # ---- the cliff: it climbs from the door towards the sea side
    rise = {1: 7, 2: 10, 3: 14}[n]

    def cliff(x, y, z):
        edge = max(abs(x - CX) / 22.5, (z - 14) / 32) ** 1; h = rise * min(1, max(0, (z - 9) / 26)) * (1.1 - .35 * edge) + 1.5 * math.sin(x * .7 + z * .35) + 1.2 * math.sin(z * .8 - x * .3)
        out = 1.3 * math.sin(z * .5 + y * .6) + y * .22
        return y <= max(1, h) and 1 + out < x < 43 - out and 10 + out < z < 45.6 - out * .8
    s.where(cliff, 'rock', 20)
    s.batter(7, 12, 37, 44, 1, H + 4, (11, 9, 7, 7), 'keep'); s.batter(12, 16, 32, 40, H + 5, H + 7, (2, 2, 2, 2), 'keep')
    s.where(lambda x, y, z: max(abs(x - CX), abs(z - 28), (abs(x - CX) + abs(z - 28)) * .72) <= (7 if y < H + 9 else 5) and H + 7 < y <= H + 9, 'dome')
    towers = {1: [(28, 33, 37, 43, 17, (7, 9, 8, 8))], 2: [(27, 32, 38, 44, 21, (8, 12, 10, 8)), (4, 11, 13, 21, 17, (6, 99, 9, 6))],
              3: [(26, 31, 39, 45, 27, (9, 14, 12, 9)), (3, 10, 14, 23, 29, (5, 99, 9, 5)), (32, 11, 40, 20, 16, (9, 9, 9, 8)), (6, 35, 14, 44, 20, (9, 9, 9, 9))]}[n]
    for i, (x1, z1, x2, z2, h, k) in enumerate(towers): s.batter(x1, z1, x2, z2, 1, h, k, f'tower{i}')
    if n > 1: s.batter(1, 19, 9, 33, 1, 8, (9, 9, 6, 99), 'wing'); s.batter(35, 19, 43, 33, 1, 8, (9, 9, 99, 6), 'wing')
    # the portal: two square piers, a lintel on corbels, the round door in the middle
    for x1, x2 in ((13, 15), (29, 31)): s.box(x1, 1, 7, x2, 13, 13, 'pier')
    s.box(12, 12, 6, 32, 14, 14, 'lintel'); s.box(16, 1, 10, 28, 12, 16, 'door'); s.box(15, 15, 8, 29, 15, 14, 'lintel')
    # ---- rooms: timber hall with a sunken eight sided skylight
    s.dig(11, 2, 17, 33, H, 38, 'hall')
    eight = lambda x, z: max(abs(x - CX), abs(z - 26), (abs(x - CX) + abs(z - 26)) * .72)
    s.carve(lambda x, y, z: H < y <= H + 2 and eight(x, z) <= 7.4, 'hall')
    s.carve(lambda x, y, z: 9 <= z <= 16 and y >= 2 and (y <= H or z < 15) and math.hypot(x - CX, y - 6) <= (5.9 if z <= 10 else 5.1 if z == 11 else 4.3), 'open'); s.dig(CX - 3, 2, 9, CX + 3, 5, 16, 'open')
    if n > 1:
        s.dig(3, 2, 21, 6, 5, 31, 'arms'); s.dig(38, 2, 21, 41, 5, 31, 'study')
        for x0, x1, r in ((7, 10, 'arms'), (34, 37, 'study')): s.dig(x0, 2, 23, x1, 4, 25, r)
    if n > 2: s.dig(13, 2, 41, 33, 5, 42, 'chamber'); s.dig(32, 2, 39, 33, 4, 40, 'chamber')

    def outer(part, x, y, z, free):
        up = (0, 1, 0) in free; side = [d for d in free if d[1] == 0]; c = z if side and side[0][0] else x
        if part == 'rock': return MOSS if up and math.sin(x * .9 + z * .5) + math.sin(z * .8 - x * .4) > -.5 and y > 1 else (ROCK, TUFF, M + 'cobblestone')[int(2 + math.sin(x * .6 + y) + math.sin(z * .5 - y * .7)) % 3]
        if part in ('pier', 'lintel'): return TRIM if (y in (1, 12, 15) or up) else FOOT if part == 'lintel' and y == 13 and x % 3 == 0 else WALL
        if part == 'door':
            r = math.hypot(x - CX, y - 6); return TRIM if r < 5.2 or 5.9 < r <= 6.9 else FOOT if r < 7.6 else WALL
        if part == 'dome': return TRIM if up and side else ROOF if up else FOOT
        if up and not side: return ROOF
        if y <= 2: return FOOT
        if part.startswith('tower'):
            h = towers[int(part[5:])][4]
            if y == h or y % 6 == 0: return TRIM
            if c % 3 == 0 and y > h - 6: return BLACK
            return FOOT if c % 3 == 0 and y % 6 in (2, 3, 4) and y > 6 else MOSSY if (x * 7 + y * 3 + z) % 13 == 0 and y < 10 else WALL
        if up: return TRIM
        return BLACK if c % 5 == 0 and 3 < y < H + 3 else MOSSY if (x * 7 + y * 5 + z * 3) % 11 == 0 else WALL

    def inner(room, x, y, z, way):
        c = z if way[0] else x
        if room == 'hall':
            if way[1]: return (M + 'dark_oak_log[axis=x]' if z % 4 == 1 else OAK)
            return FOOT if y == 2 else POST if c % 4 == 1 else (SPRUCE if y in (H, 5) else OAK) if y <= H else SPRUCE
        return FOOT if y == 2 else (OAK if room != 'arms' else WALL) if way[1] == 0 else M + 'spruce_planks'

    def floor(room, x, y, z):
        if room == 'hall':
            d = eight(x, z - CZ + 26); return FOOT if 7.4 < d < 8.5 else OAK if int(d) % 3 == 0 or abs(x - CX) == abs(z - CZ) else SPRUCE if d < 7.4 else OAK
        return SPRUCE if room in ('study', 'chamber') else TRIM if room == 'open' and abs(x - CX) <= 1 else FOOT if room == 'open' else BLACK
    s.skin(outer, inner, floor)
    # ---- skylight: milky, ringed with a dark rim
    for x in range(CX - 7, CX + 8):
        for z in range(19, 34):
            d = eight(x, z)
            if (x, H + 2, z) in s.room and d <= 5.4: p.set(x, H + 3, z, GLASS if (x - CX) % 4 and (z - 26) % 4 else FOOT); p.set(x, H + 4, z, GLOW if (x + z) % 2 else TRIM)
    for x in (CX - 4, CX + 4): p.set(x, 1, 18, GLOW)
    # ---- the half round lattice behind the chief
    for x in range(CX - 9, CX + 10):
        for y in range(4, H + 1):
            r = math.hypot((x - CX) * (H - 3) / 8.6, y - 4)
            if r <= H - 3 + .2:
                lit = (x - CX) % 3 and (y - 4) % 3 != 2 or y == H and (x - CX) % 3
                p.set(x, y, 39, GLASS if lit and r <= H - 4 + .5 else FOOT); p.set(x, y, 40, GLOW if lit and r <= H - 4 + .5 else SOLID)
    # ---- low dais across the room, the high chair, the two ring lamps on their tables
    for x in range(CX - 7, CX + 8):
        for z in range(34, 39):
            e = max(abs(x - CX) - 5, 0)
            if z == 34 or e == 2: p.set(x, 2, z, step(OSTAIR, 'south' if z == 34 and e < 2 else 'east' if x < CX else 'west'))
            elif z == 35 or e == 1: p.set(x, 2, z, SPRUCE); p.set(x, 3, z, step(OSTAIR, 'south' if z == 35 and e < 1 else 'east' if x < CX else 'west'))
            else: p.set(x, 2, z, SPRUCE); p.set(x, 3, z, SPRUCE)
    p.set(CX, 4, 38, step(M + 'spruce_stairs', 'south'))
    for x in (CX - 1, CX + 1): p.set(x, 4, 38, POST)
    for z in (36, 37): p.set(CX, 4, z, M + 'green_carpet')
    p.set(CX, 4, 37, AIR); p.body(CX, 4, 37, 'north', 'seat_chief')
    for x in (CX - 4, CX + 4): p.body(x, 4, 37, 'north', 'seat_guard')
    for x in (12, 32):
        for z in (35, 36): p.set(x, 2, z, FOOT)
        p.set(x, 3, 36, GLOW); p.set(x, 3, 35, M + 'candle[candles=3,lit=true,waterlogged=false]')
    for z in (18, 29):                                                       # long tables pushed against the walls for the fight
        for x, f in ((12, 'west'), (32, 'east')):
            for dz in range(3): p.set(x, 2, z + dz, step(OSTAIR, f))
    for z in (21, 27):                                                       # wall lamps between the posts
        for x, o in ((10, -1), (34, 1)):
            if p.get(x, 4, z) != AIR: p.set(x, 4, z, GLASS); p.set(x + o, 4, z, GLOW)
    for x, z, f in ((14, 19, 'east'), (30, 19, 'west'), (14, 30, 'east'), (30, 30, 'west'))[:n + 1]: p.body(x, 2, z, f, 'seat_folk')
    if n > 1:
        for z in (21, 30): p.bed(3, 2, z, 'south', 'green')
        for x, z, st in ((3, 25, BARREL), (3, 26, M + 'grindstone[face=floor,facing=east]'), (3, 27, M + 'smithing_table'), (6, 31, M + 'target[power=0]'), (6, 21, BARREL)): p.set(x, 2, z, st)
        for z in list(range(21, 23)) + list(range(28, 32)):
            for y in (2, 3, 4): p.set(41, y, z, BOOK if y != 3 or z % 2 else OAK)
        for z in (27, 28, 29): p.set(39, 2, z, TOP)
        p.set(38, 2, 28, step(OSTAIR, 'west')); p.set(39, 3, 27, M + 'candle[candles=2,lit=true,waterlogged=false]'); p.set(41, 2, 26, M + 'cartography_table')
        for x in (5, 40):
            for z in (22, 29): p.set(x, 5, z, HANG)
        p.body(5, 2, 24, 'east', 'seat_guard'); p.body(38, 2, 24, 'west', 'seat_folk')
        for x in (CX - 5, CX + 5): p.body(x, 2, 5, 'north', 'seat_guard')
    if n > 2:
        p.bed(14, 2, 41, 'west', 'green'); p.set(13, 2, 42, BARREL); p.set(13, 3, 42, LAMP)
        for x in range(17, 22): p.set(x, 2, 42, BOOK); p.set(x, 3, 42, BOOK)
        p.set(24, 2, 42, TOP); p.set(25, 2, 42, TOP); p.set(24, 3, 42, M + 'candle[candles=2,lit=true,waterlogged=false]')
        for x in (18, 27): p.set(x, 5, 41, HANG)
        p.set(32, 5, 42, HANG); p.body(28, 2, 41, 'west', 'seat_folk'); p.body(8, 2, 24, 'east', 'seat_guard')
    # ---- the door: open leaves, light behind the ring, the bull over the lintel
    for x, o in ((CX - 4, -1), (CX + 4, 1)):
        p.set(x + o, 5, 13, GLASS); p.set(x + 2 * o, 5, 13, GLOW)
    for dx, y, st in [(d, y, BLACK) for d, y in ((0, 11), (0, 12), (0, 13), (-1, 12), (1, 12), (-1, 13), (1, 13), (0, 14))] + [(d * a, y, BONE) for a in (-1, 1) for d, y in ((2, 13), (3, 13), (4, 14), (4, 15))]: p.set(CX + dx, y, 5, st)
    # slots of light in the towers
    for i, (x1, z1, x2, z2, h, k) in enumerate(towers):
        for a, b in DIR.values():
            for y in range(h - 9, h - 6):
                x, z = (x1 + x2) // 2, (z1 + z2) // 2
                while 0 <= x < SX and 0 <= z < SZ and p.get(x, y, z) not in (AIR, SUB): x += a; z += b
                x -= a; z -= b
                if y > H + 5 and p.get(x - a, y, z - b) == SOLID: p.set(x, y, z, M + 'orange_stained_glass'); p.set(x - a, y, z - b, GLOW)
    S.seal(p, BLACK)
    S.grounds(p, lambda x, z: TRIM if abs(x - CX) <= 1 else WALL if abs(x - CX) <= 3 or (abs(x - CX) <= 9 and z > 4) else M + 'grass_block[snowy=false]' if (x * 3 + z * 5) % 9 else MOSS)
    for x in (CX - 5, CX + 5):
        for z in (1, 5): p.set(x, 2, z, WALL); p.set(x, 3, z, M + 'mossy_cobblestone_wall[east=none,north=none,south=none,up=true,waterlogged=false,west=none]'); p.set(x, 4, z, LAMP)
        for z in (2, 3, 4): p.set(x, 2, z, MOSSY)
    p.people = [(x + (1 if x > CX else -1) if z == 5 and t == 'seat_guard' else x, y, z, f, t) for x, y, z, f, t in p.people]
    for x, z in ((4, 3), (8, 6), (39, 4), (36, 7), (41, 7)):
        for dx, y, dz in ((0, 2, 0), (1, 2, 0), (0, 2, 1), (0, 3, 0)):
            if p.get(x + dx, y, z + dz) == AIR: p.set(x + dx, y, z + dz, LEAF)
    for x in (14, 30): p.banner(x, 9, 6, 'north', 'atreides')
    p.sign(BLACK); p.duel = (CX, 2, CZ)
    return p.finish()


SEATS = {'atreides_caladan': draw}
