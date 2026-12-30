"""The residency of Arrakeen: a walk sunk between leaning louvred masses, then a wide dark hall with one shaft of light on a stepped dais."""
import colony_seats as S
from colony_seats import AIR, SUB, SOLID, SX, SZ, CX, DIR, step
from colony_house_fremen import noise

M = 'minecraft:'
WALL, FOOT, STAIR, STAIR2 = 'create:polished_cut_limestone', 'create:cut_limestone', 'create:polished_cut_limestone_stairs', 'create:cut_limestone_stairs'
TRIM, DARK, PAVE = M + 'polished_andesite', M + 'brown_terracotta', M + 'smooth_stone'
WSTAIR, WOOD, PLANK, LOG = 'dunemm:mesquite_stair', 'dunemm:mesquite', 'dunemm:mesquite_planks', 'dunemm:mesquite_log[axis=y]'
BEAM, LAMP, GLOW, PANE = 'create:polished_cut_calcite', M + 'lantern[hanging=false,waterlogged=false]', M + 'glowstone', M + 'white_stained_glass'
HANG = M + 'lantern[hanging=true,waterlogged=false]'
CZ = 24
# the worm of the long wall, one letter per block: # deep line, o raised scale
RELIEF = ['.....................',
          '...######......###...',
          '..##oooo##....##o##..',
          '..#oo##oo#....#ooo#..',
          '..#o#..#o##..##o#.#..',
          '..#oo#..#oo##oo#.....',
          '...##....##oo##......']


def draw(n):
    p = S.Seat('atreides_arrakis', n, FOOT); s = S.Shell(p)
    H = {1: 8, 2: 9, 3: 11}[n]                                               # last free layer of the hall
    # ---- masses: every one leans, the north faces are louvred slopes
    s.batter(8, 11, 36, 43, 1, H + 2, (4, 3, 4, 4))
    s.batter(5, 5, 16, 20, 1, {1: 6, 2: 8, 3: 9}[n], (1, 9, 4, 9), 'louvre'); s.batter(28, 5, 39, 20, 1, {1: 5, 2: 7, 3: 8}[n], (1, 9, 9, 4), 'louvre')
    s.box(16, 6, 11, 28, H + 2, 16)                                          # lintel over the walk
    s.batter(13, 20, 31, 41, H + 3, H + (5 if n == 1 else 6), (1, 2, 2, 2), 'louvre'); s.box(17, H + 3, 13, 27, H + 3, 21)
    if n >= 2:
        s.batter(1, 15, 13, 36, 1, 8, (2, 3, 3, 9)); s.batter(31, 15, 43, 34, 1, 7, (2, 3, 9, 3))
        s.batter(15, 26, 29, 40, H + 7, H + 10, (1, 2, 2, 2), 'louvre')
    if n >= 3:
        s.batter(10, 35, 34, 46, 1, 21, (9, 7, 5, 5)); s.batter(13, 31, 31, 45, 14, 24, (1, 6, 5, 5), 'louvre'); s.batter(17, 38, 27, 45, 22, 28, (3, 6, 5, 5))
        s.batter(2, 26, 12, 42, 1, 14, (1, 4, 4, 9), 'louvre'); s.batter(33, 24, 42, 41, 1, 12, (1, 4, 9, 4), 'louvre')
    # ---- rooms
    s.dig(12, 2, 17, 32, H, 38, 'hall')
    s.dig(19, 2, 0, 25, 5, 16, 'open'); s.dig(20, 2, 17, 24, 5, 17, 'hall')
    if n >= 2:
        s.dig(4, 2, 20, 9, 5, 31, 'guards'); s.dig(10, 2, 23, 11, 4, 25, 'guards'); s.dig(35, 2, 20, 40, 5, 30, 'council'); s.dig(33, 2, 23, 34, 4, 25, 'council')
    if n >= 3:
        s.dig(14, 6, 40, 26, 9, 43, 'chamber'); s.dig(31, 2, 39, 32, 5, 41, 'chamber')
        for i in range(4): s.dig(30 - i, 2 + i, 40, 30 - i, 6 + min(i, 3), 41, 'chamber')

    def outer(part, x, y, z, free):
        up, face = (0, 1, 0) in free, next((d for d in free if d[1] == 0), None)
        if y == 1: return TRIM
        side = z if face and face[0] else x
        if part == 'louvre' and y > 2 and face: return DARK if side % 3 == 1 else WALL if up else FOOT
        if up: return FOOT if face else (WALL, WALL, FOOT, WALL)[(x // 4 + z // 5) % 4]
        if y == 2: return TRIM
        if y % 5 == 0 and side % 9 not in (0, 1): return DARK if y % 10 == 5 else TRIM
        return FOOT if (side + (y // 4) * 3) % 7 == 0 else WALL

    def inner(room, x, y, z, way):
        if way == (0, -1, 0): return PLANK if room == 'hall' and x % 4 else LOG.replace('=y', '=z') if room == 'hall' else WALL
        if y in (2,) : return TRIM
        side = z if way[0] else x
        if y == 6 or y == H: return FOOT
        return FOOT if (side + (y // 3) * 2) % 5 == 0 else WALL

    def floor(room, x, y, z):
        if room == 'hall':
            if x == CX and z < 33: return BEAM
            if max(abs(x - CX), abs(z - CZ)) == 7: return TRIM
            return FOOT if (x // 3 + z // 3) % 2 else WALL
        if room == 'open': return M + 'polished_andesite' if abs(x - CX) == 3 else PAVE
        return PLANK if room == 'council' else PAVE
    s.skin(outer, inner, floor, {WALL: STAIR, FOOT: STAIR2})
    for (x, y, z), part in s.mass.items():                                   # every third rib of a louvre is a slot
        if part == 'louvre' and p.get(x, y, z) == DARK and (x, y + 1, z) not in s.mass and (x, y + 1, z) not in s.room: p.set(x, y, z, AIR)
    for (x, y, z), part in s.mass.items():
        if part == 'louvre' and p.get(x, y, z) == SOLID and any(p.get(x + a, y + b, z + c) == AIR and (x + a, y + b, z + c) in s.mass for a, b, c in S.SIX): p.set(x, y, z, DARK)

    # ---- the walk: benches of stone, a woven carpet, lamps low in the walls
    for z in range(6, 17):
        for x, f in ((19, 'west'), (25, 'east')): p.set(x, 2, z, step(STAIR, f))
        p.set(CX, 2, z, M + 'brown_carpet'); p.set(CX - 1, 2, z, M + 'red_carpet' if z % 4 else M + 'brown_carpet'); p.set(CX + 1, 2, z, M + 'red_carpet' if z % 4 else M + 'brown_carpet')
    for z in (8, 14):
        for x in (18, 26): (p.set(x, 4, z, LAMP), p.set(x, 3, z, FOOT))
    # ---- the hall: raised walks under the walls, posts, niches, the slot of light
    for z in range(18, 32):
        for x in (12, 32): p.set(x, 2, z, step(STAIR2, 'west' if x == 12 else 'east'))
    for z in (18, 22, 26, 30):
        for x in (13, 31):
            for y in range(2, H + 1): p.set(x, y, z, LOG if y > 2 else TRIM)
            p.set(x + (1 if x < CX else -1), H, z, step(WSTAIR, 'west' if x < CX else 'east', True))
    for z in (20, 24, 28):
        for x, o in ((11, 1), (33, -1)):
            if n >= 2 and z == 24: continue
            p.set(x, 5 if x == 11 else 4, z, GLOW); p.set(x + o, 5 if x == 11 else 4, z, step(STAIR, 'west' if x == 11 else 'east', True))
    for i, row in enumerate(RELIEF):                                         # long bas-relief, west wall
        for j, c in enumerate(row):
            y, z = H - i, 18 + j
            if y < 4 or not 18 <= z <= 38 or (12, y, z) not in s.room or p.get(12, y, z) != AIR: continue
            if c == '#': p.set(11, y, z, DARK)
            elif c == 'o': p.set(11, y, z, M + 'cut_sandstone' if (i + j) % 2 else 'create:polished_cut_ochrum')
    top = H + 1
    for z in range(18, 36):                                                  # the slot: open lamps hidden behind white glass
        for x in (CX - 1, CX, CX + 1) if z > 32 else (CX,):
            p.set(x, top, z, PANE); p.set(x, top + 1, z, GLOW)
            for a, b in DIR.values():
                if p.get(x + a, top + 1, z + b) == SOLID: p.set(x + a, top + 1, z + b, FOOT)
    # ---- the dais: three wide steps, a tall chair
    for i, (z, w) in enumerate(((32, 7), (33, 6), (34, 5))):
        for x in range(CX - w, CX + w + 1):
            for y in range(2, 2 + i): p.set(x, y, z, WALL)
            p.set(x, 2 + i, z, step(STAIR, 'south'))
        for zz in range(z + 1, 39):
            for x in (CX - w, CX + w):
                for y in range(2, 2 + i): p.set(x, y, zz, WALL)
                p.set(x, 2 + i, zz, step(STAIR, 'east' if x < CX else 'west'))
    for x in range(CX - 4, CX + 5):
        for z in range(35, 39):
            for y in (2, 3): p.set(x, y, z, SOLID)
            p.set(x, 4, z, BEAM if x == CX else WALL)
    for x in range(CX - 1, CX + 2): p.set(x, 5, 37, step(WSTAIR, 'south')) if x == CX else p.set(x, 5, 37, LOG)
    for y in range(5, 10 if n > 1 else 9): p.set(CX, y, 38, LOG)
    for x in (CX - 1, CX + 1):
        for y in range(5, 8): p.set(x, y, 38, PLANK)
    for x, z in ((CX - 4, 38), (CX + 4, 38)): p.set(x, 5, z, TRIM); p.set(x, 6, z, LAMP)
    for x in (CX - 3, CX + 3): p.banner(x, 8, 38, 'north', 'atreides')
    for x in range(12, 33):                                                  # tall dark niches behind the dais
        if (x - CX) % 3 == 0 and abs(x - CX) > 1 or (x, 3, 39) in s.room: continue
        for y in range(3, H): p.set(x, y, 39, DARK)
    for x in range(17, 28):                                                  # the brow over the walk: deep slots, two banners between
        if x in (19, 25): p.banner(x, 9, 10, 'north', 'atreides')
        elif x % 2 == 0:
            for y in range(7, H + 1): p.set(x, y, 11, AIR); p.set(x, y, 12, DARK)
    p.body(CX, 5, 36, 'north', 'seat_chief'); p.body(CX - 3, 5, 36, 'north', 'seat_guard'); p.body(CX + 3, 5, 36, 'north', 'seat_guard')
    for x, z, f in ((14, 20, 'east'), (30, 21, 'west'), (14, 28, 'east'), (30, 28, 'west'))[:n + 1]: p.body(x, 2, z, f, 'seat_folk')
    if n >= 2:
        for z in (27, 30): p.bed(4, 2, z, 'south', 'green') if z == 27 else p.bed(6, 2, 29, 'south', 'green')
        for x, z, st in ((4, 20, 'barrel[facing=up,open=false]'), (5, 20, 'barrel[facing=up,open=false]'), (9, 20, 'target[power=0]'), (9, 31, 'smithing_table'), (4, 22, 'crafting_table')): p.set(x, 2, z, M + st)
        p.set(5, 3, 20, LAMP); p.set(9, 3, 31, LAMP)
        for z in (22, 27): p.set(7, 5, z, HANG)
        for z in range(23, 29):                                              # council table
            for x in (37, 38): p.set(x, 2, z, f'{WOOD}_slab[type=top,waterlogged=false]')
            if z % 2: p.set(39, 2, z, step(WSTAIR, 'east')); p.set(36, 2, z, step(WSTAIR, 'west')) if z > 25 else None
        p.set(37, 3, 25, M + 'candle[candles=3,lit=true,waterlogged=false]')
        for z in (21, 29): p.set(38, 5, z, HANG)
        for x in range(36, 40): p.set(x, 2, 30, M + 'bookshelf'); p.set(x, 3, 30, M + 'bookshelf')
        p.body(7, 2, 24, 'east', 'seat_guard'); p.body(8, 2, 28, 'north', 'seat_guard'); p.body(38, 2, 21, 'south', 'seat_folk')
        for x in (18, 26): p.body(CX + (-4 if x < CX else 4), 2, 3, 'north', 'seat_guard')
    if n >= 3:
        for i in range(4):                                                   # stair to the governor's chamber, behind the dais
            for z in (40, 41): p.set(30 - i, 2 + i, z, step(STAIR, 'west'))
        p.set(32, 4, 41, LAMP); p.set(32, 3, 41, FOOT); p.set(32, 2, 41, FOOT)
        p.bed(15, 6, 43, 'west', 'green'); p.set(14, 6, 42, M + 'barrel[facing=up,open=false]'); p.set(14, 7, 42, LAMP)
        for x in range(17, 22):
            for z in (41, 42): p.set(x, 6, z, M + ('green_carpet' if x % 4 and z == 41 or x in (18, 19, 20) else 'black_carpet'))
        for x in (23, 24, 25): p.set(x, 6, 43, f'{WOOD}_slab[type=top,waterlogged=false]')
        p.set(24, 6, 42, step(WSTAIR, 'north')); p.set(25, 7, 43, M + 'candle[candles=2,lit=true,waterlogged=false]')
        for x in (17, 18, 19, 20): p.set(x, 6, 43, M + 'bookshelf'); p.set(x, 7, 43, M + 'bookshelf')
        for x in (18, 23): p.set(x, 9, 41, HANG)
        p.set(26, 6, 43, M + 'lectern[facing=west,has_book=false,powered=false]'); p.body(22, 6, 41, 'east', 'seat_folk'); p.body(26, 6, 42, 'west', 'seat_guard')
    # ---- outside
    S.grounds(p, lambda x, z: PAVE if abs(x - CX) <= 3 or z < 3 else TRIM if abs(x - CX) == 4 else WALL if noise(x / 5, 1, z / 5, 4) > 0 else FOOT)
    for z in (1, 5):
        for x in (CX - 4, CX + 4):
            if p.get(x, 2, z) == AIR and (x, 2, z) not in [b[:3] for b in p.people]: p.set(x, 2, z, FOOT); p.set(x, 3, z, FOOT); (p.set(x, 4, z, LAMP), p.set(x, 3, z, FOOT))
    S.seal(p, FOOT); p.sign(FOOT); p.duel = (CX, 2, CZ)
    return p.finish()


SEATS = {'atreides_arrakis': draw}
