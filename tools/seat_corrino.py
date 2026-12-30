"""The audience hall of Kaitain: pale terraces ringed with fins, two horns over a fluted gate, and inside a bowl of fluted walls, benches and a half round dais."""
import math
import colony_seats as S
from colony_seats import AIR, SUB, SOLID, SX, SZ, CX, DIR, step

M, C = 'minecraft:', 'create:'
WALL, WSTAIR, SLAB = C + 'polished_cut_calcite', C + 'polished_cut_calcite_stairs', C + 'polished_cut_calcite_slab[type=bottom,waterlogged=false]'
FOOT, TRIM, BACK, DARK = C + 'cut_diorite', C + 'polished_cut_diorite', C + 'polished_cut_andesite', M + 'gray_concrete'
OCHRE, OSTAIR, PAVE, FLOOR, RED = C + 'polished_cut_ochrum', C + 'polished_cut_ochrum_stairs', M + 'smooth_stone', M + 'polished_diorite', M + 'red_terracotta'
GLASS, GLOW, LAMP, HANG = M + 'white_stained_glass', M + 'glowstone', M + 'lantern[hanging=false,waterlogged=false]', M + 'lantern[hanging=true,waterlogged=false]'
LEAF, TRUNK = M + 'spruce_leaves[distance=1,persistent=true,waterlogged=false]', M + 'spruce_log[axis=y]'
HEDGE = M + 'oak_leaves[distance=1,persistent=true,waterlogged=false]'
CZ, HZ = 24, 28                                                              # duel centre, hall centre


def oval(x, z, cz, rx, rz, e=2.7): return (abs(x - CX) / rx) ** e + (abs(z - cz) / rz) ** e


def draw(n):
    p = S.Seat('corrino_kaitain', n, FOOT); s = S.Shell(p)
    H = {1: 8, 2: 10, 3: 12}[n]
    # ---- terraces: (centre z, half width, half depth, top layer)
    tiers = {1: ((27.5, 17.5, 17, 7), (28, 15, 14.6, 11), (28, 10.5, 10.5, 14)),
             2: ((27.5, 21.4, 17.4, 7), (28, 17, 15, 12), (29, 13, 12.5, 16), (31, 8, 8, 20)),
             3: ((26.5, 22, 19.4, 7), (28, 19, 17, 13), (30, 15.5, 14, 18), (32, 11.5, 11.5, 23), (34, 7, 8, 28))}[n]

    def tier(x, y, z):
        """1 fin, 2 recess, 3 edge, 0 nothing"""
        lo = 1
        for cz, rx, rz, hi in tiers:
            if lo <= y <= hi:
                if y >= hi - 1 or y == lo: return 3 if oval(x, z, cz, rx, rz) <= 1 else 0
                fin = int((math.atan2((z - cz) / rz, (x - CX) / rx) + math.pi) * rx / 1.15) % 3 == 0
                return 0 if oval(x, z, cz, rx - (0 if fin else 1.5), rz - (0 if fin else 1.5)) > 1 else 1 if fin else 2
            lo = hi + 1
        return 0
    s.where(tier, 'drum')
    s.box(14, 1, 6, 30, {1: 12, 2: 13, 3: 14}[n], 18, 'gate')
    top = {1: 16, 2: 19, 3: 23}[n]
    for y in range(1, top + 1):                                              # two horns, upright then thrown outwards
        o = round(3.4 * (y / top) ** 4); w = 3 if y < top - 4 else 2 if y < top - 1 else 1
        s.box(14 - o - w, y, 7, 14 - o - 1 + (o > 0), y, 10 - (y > top - 5) - (y > top - 2), 'horn'); s.box(30 + o + 1 - (o > 0), y, 7, 30 + o + w, y, 10 - (y > top - 5) - (y > top - 2), 'horn')
    # ---- rooms: the hall is an oval bowl, one flute out of two is cut deeper
    def flute(x, z): return int((math.atan2(z - HZ, x - CX) + math.pi) * 11 / 1.5) % 2
    s.carve(lambda x, y, z: 2 <= y <= H + (oval(x, z, HZ, 9, 9) < 1) + (oval(x, z, HZ, 6, 6) < 1) and oval(x, z, HZ, 11.4 + flute(x, z) * .9, 11.4 + flute(x, z) * .9, 3.4) <= 1, 'hall')
    for z in range(4, 18):                                                   # the gate: arches one in the other
        r = 3.6 + max(0, 9 - z) * .9
        for x in range(CX - 9, CX + 10):
            for y in range(2, 14):
                if abs(x - CX) <= r and (y <= 5 or math.hypot(x - CX, y - 5) <= r): s.room[(x, y, z)] = 'open'
    if n >= 2:
        for x0, x1, d0, d1, name in ((3, 7, 8, 11, 'guards'), (37, 41, 33, 36, 'court')):
            s.carve(lambda x, y, z: x0 <= x <= x1 and 20 <= z <= 32 and 2 <= y <= 5, name); s.dig(d0, 2, 23, d1, 4, 25, name)
    if n >= 3: s.dig(14, 2, 42, 33, 5, 43, 'chamber'); s.dig(32, 2, 33, 33, 4, 43, 'chamber')

    def outer(part, x, y, z, free):
        up = (0, 1, 0) in free
        if y == 1: return BACK
        if part == 'horn': return WALL if (z % 2 or y > top - 4) else TRIM
        if part == 'gate':
            r = math.hypot(x - CX, max(0, y - 5))
            if up: return TRIM
            return OCHRE if (0, 0, -1) in free and 9.4 > r >= 8.6 else WALL if x % 2 else TRIM
        k = tier(x, y, z)
        if k == 3: return FOOT if up and not any(d[1] == 0 for d in free) else WALL if y % 2 else TRIM
        return WALL if k == 1 else DARK

    def inner(room, x, y, z, way):
        if room == 'hall':
            if way[1]: return WALL if math.hypot(x - CX, z - HZ) % 3 < 2 else OCHRE
            return FOOT if y == 2 else OCHRE if y == 6 and flute(x, z) else WALL if flute(x, z) else TRIM
        return TRIM if y == 2 or way[1] and (x + z) % 3 == 0 else WALL

    def floor(room, x, y, z):
        if room == 'hall':
            d = max(abs(x - CX), abs(z - CZ))
            if abs(x - CX) in (4, 7) and z - CZ in (-7, -4, 0, 4, 7) and d in (4, 7): return GLOW
            if abs(x - CX) <= 1: return RED
            if d == 7 and abs(x - CX) <= 7: return OCHRE
            return FLOOR if (x + z) % 2 else BACK if d < 7 else FOOT
        if room == 'open': return RED if abs(x - CX) <= 1 else PAVE
        return FLOOR if (x + z) % 2 else FOOT
    s.skin(outer, inner, floor)

    # ---- the hall: lit flutes, two rows of benches, a crown of light
    for (x, y, z), r in list(s.room.items()):
        if r != 'hall' or not flute(x, z) or not 5 <= y <= 8: continue
        for a, b in DIR.values():
            q, w = (x + a, y, z + b), (x + 2 * a, y, z + 2 * b)
            if q not in s.room and w not in s.room and (x * 5 + z * 3) % 4 == 0 and z < 37 and p.get(*q) != AIR and p.get(*w) in (SOLID, WALL, TRIM): p.set(*q, GLASS); p.set(*w, GLOW)
    for x in range(CX - 6, CX + 7):
        for z in range(HZ - 6, HZ + 7):
            if 4.4 < math.hypot(x - CX, z - HZ) < 5.4: p.set(x, H + 3, z, GLASS); p.set(x, H + 4, z, GLOW)
    for z in range(19, 32):
        if 22 <= z <= 26: continue
        for x, f in ((CX - 9, 'west'), (CX + 9, 'east')):
            if (x, 2, z) in s.room: p.set(x, 2, z, step(WSTAIR, f))
        for x, f in ((CX - 10, 'west'), (CX + 10, 'east')):
            if (x, 2, z) in s.room: p.set(x, 2, z, TRIM); p.set(x, 3, z, step(WSTAIR, f))
        for x in (CX - 11, CX + 11, CX - 12, CX + 12):
            if (x, 2, z) in s.room: p.set(x, 2, z, TRIM); p.set(x, 3, z, TRIM)
    # ---- half round dais, the seat under a fan of light
    for (x, y, z), r in list(s.room.items()):
        if r != 'hall' or y != 2 or z < 31: continue
        d = math.hypot((x - CX) * .92, z - 39.5); h = sum(d <= k for k in (8.3, 7.2, 6.1))
        for i in range(h): p.set(x, 2 + i, z, WALL if i else FOOT)
        if 0 < h < 4 and d > (7.2, 6.1, 5.0)[h - 1]:
            f = 'south' if abs(x - CX) <= 39 - z + 1 else 'east' if x < CX else 'west'; p.set(x, 1 + h, z, step(WSTAIR, f))
    for z in range(34, 39):
        for x in (CX - 1, CX, CX + 1):
            if p.get(x, 4, z) == WALL and p.get(x, 5, z) == AIR: p.set(x, 5, z, M + 'red_carpet')
    back = max(z for z in range(36, 42) if (CX, 6, z) in s.room)
    for x in range(CX - 1, CX + 2): p.set(x, 5, back, OCHRE)
    p.set(CX, 5, back, step(OSTAIR, 'south'))
    for x, h in ((CX - 1, 8), (CX, 10), (CX + 1, 8)):
        for y in range(6, h + 1): p.set(x, y, back + 1, OCHRE if x != CX else M + 'red_wool')
    for x in range(CX - 6, CX + 7):                                          # rays behind the seat
        for y in range(5, H + 1):
            a = math.degrees(math.atan2(y - 4, x - CX)); d = math.hypot(x - CX, y - 4)
            zz = next((z for z in range(36, 43) if (x, y, z) not in s.room), None)
            if abs(x - CX) > 1 and zz and int(a / 14) % 2 == 0 and d > 2.5 and p.get(x, y, zz) != AIR: p.set(x, y, zz, GLASS); p.set(x, y, zz + 1, GLOW)
    p.set(CX, 5, back - 1, AIR); p.body(CX, 5, back - 1, 'north', 'seat_chief')
    for x in (CX - 4, CX + 4): p.set(x, 5, 37, AIR); p.body(x, 5, 37, 'north', 'seat_guard')
    for x, z, f in ((14, 20, 'east'), (30, 20, 'west'), (14, 29, 'east'), (30, 29, 'west'))[:n + 1]: p.body(x, 2, z, f, 'seat_folk')
    if n >= 2:
        for z in (21, 24): p.bed(3, 2, z, 'south', 'red')
        for x, z, st in ((3, 28, 'barrel[facing=up,open=false]'), (3, 29, 'barrel[facing=up,open=false]'), (7, 32, 'smithing_table'), (3, 32, 'target[power=0]'), (41, 20, 'bookshelf'), (40, 20, 'bookshelf'), (39, 20, 'bookshelf')): p.set(x, 2, z, M + st)
        for x in (5, 39):
            for z in (21, 27, 31): p.set(x, 5, z, HANG)
        for z in range(27, 31): p.set(39, 2, z, M + 'dark_oak_slab[type=top,waterlogged=false]'); p.set(40, 2, z, step(M + 'dark_oak_stairs', 'east'))
        p.set(39, 3, 28, M + 'candle[candles=3,lit=true,waterlogged=false]')
        p.body(6, 2, 24, 'east', 'seat_guard'); p.body(5, 2, 29, 'north', 'seat_guard'); p.body(38, 2, 24, 'west', 'seat_folk')
        for x in (CX - 5, CX + 5): p.body(x, 2, 3, 'north', 'seat_guard')
    if n >= 3:
        p.bed(15, 2, 43, 'west', 'red'); p.set(14, 2, 42, M + 'barrel[facing=up,open=false]'); p.set(14, 3, 42, LAMP)
        for x in range(17, 24): p.set(x, 2, 42, M + 'red_carpet')
        for x in range(18, 24): p.set(x, 2, 43, M + 'bookshelf'); p.set(x, 3, 43, M + 'bookshelf')
        p.set(27, 2, 43, step(M + 'dark_oak_stairs', 'south')); p.set(29, 2, 43, M + 'lectern[facing=north,has_book=false,powered=false]')
        for x in (20, 28): p.set(x, 5, 42, HANG)
        p.set(32, 4, 38, HANG); p.body(25, 2, 42, 'west', 'seat_folk')
    cz, rx, rz, hi = tiers[-1]                                               # the crown: a ring of fins round a basin
    for x in range(SX):
        for z in range(SZ):
            q, d = oval(x, z, cz, rx, rz), oval(x, z, cz, rx - 1.1, rz - 1.1)
            if q <= 1 < d:
                fin = int((math.atan2((z - cz) / rz, (x - CX) / rx) + math.pi) * rx / 1.15) % 3 == 0
                for y in range(1, 3 if n < 3 else 4): fin and p.set(x, hi + y, z, WALL)
                p.set(x, hi + (3 if n < 3 else 4), z, TRIM)
            elif q <= 1:
                k = math.hypot(x - CX, z - cz)
                p.set(x, hi, z, TRIM if k > 4.6 else OCHRE if k > 3.4 else WALL)
                if k <= 3.4 and n > 1: p.set(x, hi, z, M + 'water[level=0]')
    for z in range(10, 16, 4):                                               # light along the gate vault
        for x in (CX - 1, CX, CX + 1):
            y = next(y for y in range(5, 14) if (x, y, z) not in s.room); p.set(x, y, z, GLASS); p.set(x, y + 1, z, GLOW)
        for x in (CX - 5, CX + 5): p.set(x, 5, z, GLOW)
    # ---- gardens: hedges on the terraces, cypresses and two basins on the forecourt
    for cz, rx, rz, hi in tiers[:-1]:
        for x in range(SX):
            for z in range(SZ):
                if oval(x, z, cz, rx - 1, rz - 1) <= 1 < oval(x, z, cz, rx - 2.1, rz - 2.1) and (x, hi + 1, z) not in s.mass and p.get(x, hi, z) not in (AIR, SUB) and (x + z) % 5 and z > 18: p.set(x, hi + 1, z, HEDGE)
    S.seal(p, BACK)
    S.grounds(p, lambda x, z: RED if abs(x - CX) <= 1 else PAVE if abs(x - CX) <= 5 or z < 2 else M + 'moss_block' if z < 9 else FOOT if (x + z) % 2 else PAVE)
    def cypress(x, z, h):
        for y in range(1, h + 1):
            if y < h: p.set(x, y, z, TRUNK)
            else: p.set(x, y, z, LEAF)
            if 3 <= y < h:
                for a, b in DIR.values():
                    if p.get(x + a, y, z + b) == AIR: p.set(x + a, y, z + b, LEAF)
    for x, z, h in ((8, 4, 9), (36, 4, 9), (3, 5, 11), (41, 5, 11)) if n < 3 else ((9, 3, 10), (35, 3, 10), (4, 3, 13), (40, 3, 13)): cypress(x, z, h)
    for x in (CX - 5, CX + 5):
        for z in (1, 4): p.set(x, 2, z, FOOT); p.set(x, 3, z, LAMP)
    for x in (CX - 10, CX + 10): p.banner(x, 9, 6, 'north', 'corrino')
    p.sign(FOOT); p.duel = (CX, 2, CZ)
    return p.finish()


SEATS = {'corrino_kaitain': draw}
