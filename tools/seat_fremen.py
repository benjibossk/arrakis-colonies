"""The naib's hall: a rock of the desert, a crack, then one round cave with a ringed floor where a challenge is fought.
The hall never moves; the rock swells round it from size to size (rooms west and east, then the naib's own cave)."""
import math
import colony_seats as S
import colony_styles as cs
from colony_seats import AIR, SUB, SOLID, SX, SZ, CX, DIR
from colony_house_fremen import noise, rnd, PROF, SAND, PALE, LIGHT, MID, BROWN, RED, STAIRS, LAMP, CANDLE, LOUVRE

CZ, R = 24, 11
STRATA = [LIGHT, MID, LIGHT, LIGHT, PALE, LIGHT, BROWN, LIGHT, LIGHT, MID, LIGHT, PALE, LIGHT, LIGHT, RED, LIGHT, LIGHT, MID, LIGHT, LIGHT, PALE, LIGHT, BROWN, LIGHT, LIGHT, LIGHT, MID, LIGHT]
RIBS = [LIGHT, PALE, LIGHT, LIGHT, MID]                                   # scraped rings of the vault
# lobes: centre, radii, height, outline (see PROF)
LOBES = {
    1: [(22, 25, 14.5, 14.5, 14, 'dome'), (13, 30, 7, 8, 11, 'cap'), (33, 22, 6, 8, 9, 'mesa'), (15, 13, 5, 6, 13, 'horn'), (29, 12, 5, 5, 8, 'cone'), (28, 35, 8, 5, 12, 'fin')],
    2: [(22, 25, 15, 15, 17, 'dome'), (12, 31, 8, 9, 15, 'cap'), (35, 22, 8, 9, 12, 'mesa'), (15, 12, 5.5, 6.5, 19, 'horn'), (30, 11, 6, 5.5, 11, 'cone'), (29, 36, 9, 6, 16, 'fin'), (6, 21, 5, 7, 9, 'mesa'), (39, 29, 5, 6, 9, 'cone')],
    3: [(22, 25, 15.5, 15.5, 21, 'dome'), (11, 32, 9, 10, 20, 'cap'), (35, 21, 8.5, 9, 16, 'mesa'), (14, 12, 6.5, 7, 27, 'horn'), (31, 11, 7, 6, 15, 'cone'), (31, 37, 9.5, 7, 25, 'fin'), (5, 20, 5, 8, 12, 'mesa'), (39, 29, 6, 8, 12, 'cone'), (19, 41, 10, 5, 14, 'mesa'), (40, 12, 3.5, 4, 12, 'hoodoo')],
}


def rock(n, x, y, z):
    gully = .2 * noise(x / 3.1, .5, z / 3.1, 9) - .16 * max(0, 1 - 5 * abs(noise(x / 6, .5, z / 6, 23)))      # cracks run from the top to the foot
    for cx, cz, rx, rz, h, prof in LOBES[n]:
        t = (y - 1 + 1.6 * noise(x / 4, .5, z / 4, 31)) / h
        if t <= 1 and math.hypot((x - cx) / rx, (z - cz) / rz) <= PROF[prof](max(t, 0)) * (1 + gully + .06 * noise(x / 4, y / 2.5, z / 4, 7) + (.07 if y % 6 in (1, 2) else 0)): return True
    return False


def draw(n):
    p = S.Seat('fremen_sietch', n, 'minecraft:sandstone'); cave = {}          # cell -> name of the room
    high = {1: 7.4, 2: 9.2, 3: 11.4}[n]
    ledge = lambda x, z: math.hypot(x - CX, z - CZ) > 9.4 and max(abs(x - CX), abs(z - CZ)) > S.HALF + 1
    def dais(x, z): return 0 if z < CZ + 7 else 1 if z == CZ + 7 else 2
    lane = lambda x, z: abs(x - CX) <= 1 and z < CZ
    for x in range(CX - R, CX + R + 1):                                      # the great hall
        for z in range(CZ - R, CZ + R + 1):
            d = math.hypot(x - CX, z - CZ)
            if d > R + .35: continue
            low = 2 + (0 if lane(x, z) else max(1 if ledge(x, z) else 0, dais(x, z)))
            apse = .72 if z > CZ + 6 and abs(x - CX) < 9 else .12          # the back wall stands high, for the wall of light
            for y in range(low, int(2 + high * math.sqrt(max(apse, 1 - (d / 12.4) ** 2))) + 1): cave[(x, y, z)] = 'hall'
    top = max(y for x, y, z in cave)
    def dig(cx, cz, rx, rz, feet, h, name):
        for x in range(math.floor(cx - rx), math.ceil(cx + rx) + 1):
            for z in range(math.floor(cz - rz), math.ceil(cz + rz) + 1):
                q = math.hypot((x - cx) / rx, (z - cz) / rz)
                if q <= 1:
                    for y in range(feet, feet + max(3, round(h * math.sqrt(1 - q * q * .8)))): cave.setdefault((x, y, z), name)
    def tunnel(cells, h, name):
        for x, y, z in cells:
            for k in range(h): cave.setdefault((x, y + k, z), name)
    front = {1: 7, 2: 5, 3: 4}[n]
    for z in range(0, CZ - R + 1):                                           # the crack: wide at the foot, a slit above
        for x in (CX - 1, CX, CX + 1): tunnel([(x, 2, z)], 3 if x != CX else 6 if z > 8 else 9, 'crack')
    if n >= 2:
        dig(6.5, CZ, 3.9, 4.9, 3, 5, 'guards'); tunnel([(x, 3, z) for x in range(9, CX - R + 1) for z in (CZ - 1, CZ, CZ + 1)], 3, 'guards')
        dig(38, CZ, 3.9, 4.9, 3, 5, 'water'); tunnel([(x, 3, z) for x in range(CX + R, 36) for z in (CZ - 1, CZ, CZ + 1)], 3, 'water')
    if n >= 3:
        dig(21, 41, 6.4, 3.6, 4, 5, 'naib'); tunnel([(x, 4, z) for z in range(33, 40) for x in (27 - (z - 33) // 2, 28 - (z - 33) // 2)], 3, 'naib')
    rad = {1: 1.5, 2: 2.3, 3: 2.9}[n]
    shaft = {(x, z) for x in range(CX - 3, CX + 4) for z in range(CZ - 3, CZ + 4) if math.hypot(x - CX, z - CZ) <= rad}
    spokes = {(x, z) for x, z in shaft if n > 1 and (x == CX or z == CZ)}

    # ---- the mass: lobes, and never less than two blocks of rock round a cave
    mass = {(x, y, z) for x in range(SX) for z in range(SZ) for y in range(1, 29) if rock(n, x, y, z) and not (abs(x - CX) <= 3 - (z > front) - (y > 7) and z < front + 2 + round(1.6 * noise(x / 1.7, y / 2.3, 1, 77)))}
    for x, y, z in list(cave):
        if cave[(x, y, z)] == 'crack' and z < front + 3 + round(1.8 * noise(x / 1.7, y / 2.1, 5, 78)): continue
        for a in range(-2, 3):
            for b in range(-1, 3):
                for c in range(-2, 3):
                    q = (x + a, y + b, z + c)
                    if abs(a) + abs(b) + abs(c) <= 3 and 0 <= q[0] < SX and 0 <= q[2] < SZ and q[1] >= 1: mass.add(q)
    for x, z in shaft:
        for y in range(top - 1, 30):
            if (x, y, z) not in cave and not ((x, z) in spokes and y == top + 1): mass.discard((x, y, z))
    six = ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, 0, 1), (0, 0, -1), (0, -1, 0))
    mass -= set(cave); todo = [c for c in mass if c[1] == 1]; held = set(todo)
    while todo:                                                              # no stone left hanging in the air
        x, y, z = todo.pop()
        for a, b, c in six:
            q = (x + a, y + b, z + c)
            if q in mass and q not in held: held.add(q); todo.append(q)
    mass = held
    for x, y, z in mass:
        if y == 1:
            p.set(x, 1, z, LIGHT); continue
        bare = any((x + a, y + b, z + c) not in mass for a, b, c in six)
        if not bare: p.set(x, y, z, SOLID); continue
        near = next((cave[q] for a, b, c in six if (q := (x + a, y + b, z + c)) in cave), None)
        if near == 'hall': st = RIBS[int(math.hypot(x - CX, z - CZ) + y * .6) % 5] if y > 5 else (PALE, LIGHT, LIGHT, MID)[y % 4]
        elif near: st = RIBS[y % 5]
        elif (x, y + 1, z) not in mass: st = PALE if noise(x / 5, y / 5, z / 5, 3) > .35 else LIGHT
        else: st = STRATA[min(len(STRATA) - 1, max(0, round(y - 1 + 1.4 * noise(x / 7, 3, z / 7, 11))))]
        p.set(x, y, z, st)
    for c in cave: p.set(*c, AIR)
    crest = max(y for x, y, z in mass)
    for x, z in shaft:
        for y in range(top - 1, crest + 1):
            if (x, y, z) not in mass and p.get(x, y, z) == SUB: p.set(x, y, z, AIR)

    # ---- floors
    for (x, y, z), room in cave.items():
        if (x, y - 1, z) in cave: continue
        d = math.hypot(x - CX, z - CZ)
        if room == 'hall': st = RED if 6.9 <= d < 7.6 else PALE if 3.6 <= d < 4.4 else MID if d < 9 else 'minecraft:cut_sandstone'
        else: st = MID if room != 'crack' else 'minecraft:sandstone'
        p.set(x, y - 1, z, st)
    for (x, y, z), room in cave.items():
        if room == 'hall' and (x, y - 1, z) not in cave and y > 2:
            for f, (a, b) in DIR.items():
                if (x + a, y - 1, z + b) in cave and (x + a, y - 2, z + b) not in cave and dais(x, z) and f == 'north': p.set(x, y - 1, z, f'{STAIRS[LIGHT]}[facing=south,half=bottom,shape=straight]')
    # ---- the wall of light behind the dais: a lattice of dark clay, a pane and a lamp in every other cell
    for x, y, z in mass:
        side = next(((a, b) for a, b in ((0, 1), (1, 0), (-1, 0)) if cave.get((x - a, y, z - b)) == 'hall'), None)
        if not side or z < CZ + 7 or not 5 <= y <= {1: 7, 2: 9, 3: 11}[n] or abs(x - CX) > 8: continue
        back = (x + side[0], y, z + side[1])
        if back not in mass or (x, y + 1, z) not in mass: continue
        if (x + z + y) % 2 or cave.get(back): p.set(x, y, z, 'minecraft:brown_terracotta'); continue
        p.set(x, y, z, 'minecraft:orange_stained_glass' if rnd(x, y, z, 4) < .3 else 'minecraft:white_stained_glass'); p.set(*back, 'minecraft:glowstone')
    # ---- lamps along the ledge and in the crack
    def niche(x, y, z, room):
        if (x, y, z) not in mass or (x, y - 1, z) not in mass: return
        p.set(x, y, z, LAMP)
        for a, b, c in six:
            if p.get(x + a, y + b, z + c) == SOLID: p.set(x + a, y + b, z + c, BROWN)
    for deg in (35, 62, 118, 145, 215, 242, 298, 325):
        a = math.radians(deg)
        for r in range(18, 29):
            x, z = round(CX + r / 2 * math.cos(a)), round(CZ + r / 2 * math.sin(a))
            if (x, 5, z) in mass: niche(x, 5, z, 'hall'); break
    for x, z in ((CX - 2, 9), (CX + 2, 11)): niche(x, 4, z, 'crack')

    # ---- oval holes in the face of the rock, lit from behind
    for x0, y0 in {1: ((14, 6),), 2: ((14, 7), (30, 6), (13, 12)), 3: ((13, 7), (31, 7), (14, 13), (35, 6), (12, 19), (31, 11))}[n]:
        z0 = next((z for z in range(0, 20) if (x0, y0, z) in mass and (x0, y0 + 1, z) in mass), None)
        if z0 is None or any((x0 + a, y0 + b, z0 + c) in cave for a in range(-2, 3) for b in range(-2, 4) for c in range(5)): continue
        for a, b in ((0, 0), (0, 1), (1, 0), (1, 1), (0, 2), (1, -1)):
            for c in range(3):
                q = (x0 + a, y0 + b, z0 + c)
                if c < 2: mass.discard(q); p.set(*q, AIR)
                else: p.set(*q, 'minecraft:brown_terracotta')
        for q in [(x0 + a, y0 + b, z0 + c) for a in range(-1, 3) for b in range(-2, 4) for c in range(2)]:
            if p.get(*q) == SOLID: p.set(*q, BROWN)
        p.set(x0 + 1, y0 - 1, z0 + 1, LAMP)
    # ---- furniture
    free = lambda x, y, z: p.get(x, y, z) == AIR and (x, y, z) in cave and p.get(x, y - 1, z) not in (AIR, SUB)
    def put(x, y, z, st):
        if free(x, y, z): p.set(x, y, z, st); return True
    y = 4
    for x in range(CX - 4, CX + 5):
        for z in (CZ + 9, CZ + 10): put(x, y, z, 'minecraft:red_carpet' if abs(x - CX) < 4 and z == CZ + 9 else 'minecraft:orange_carpet')
    for i, x in enumerate((CX - 1, CX, CX + 1)): p.set(x, y, CZ + 10, f'{STAIRS[PALE]}[facing=south,half=bottom,shape=straight,waterlogged=false]')
    for x in (CX - 2, CX + 2): p.set(x, y, CZ + 10, 'minecraft:orange_wool')
    for x in (CX - 6, CX + 6): put(x, 4, CZ + 9, 'minecraft:decorated_pot[cracked=false,facing=north,waterlogged=false]')
    p.set(CX, 4, CZ + 9, AIR); p.body(CX, 4, CZ + 9, 'north', 'seat_chief')
    for x, z in ((CX - 5, CZ + 9), (CX + 5, CZ + 9)): p.set(x, 4, z, AIR); p.body(x, 4, z, 'north', 'seat_guard')
    n_mat = 0
    for (x, yy, z), room in sorted(cave.items()):                          # mats on the ledge, for those who watch
        if room == 'hall' and yy == 3 and ledge(x, z) and z < CZ + 7 and free(x, yy, z) and abs(z - CZ) > 1 and abs(x - CX) > 2 and rnd(x, z, 5) < .42:
            p.set(x, yy, z, ('minecraft:orange_carpet', 'minecraft:brown_carpet', 'minecraft:red_carpet')[n_mat % 3]); n_mat += 1
    for x, z, f in ((CX - 10, CZ - 3, 'east'), (CX + 10, CZ - 3, 'west'), (CX - 10, CZ + 4, 'east'), (CX + 10, CZ + 4, 'west'))[:2 + n]:
        p.set(x, 3, z, AIR); p.body(x, 3, z, f, 'seat_folk')
    if n >= 2:
        for x, z in ((4, CZ - 3), (4, CZ + 2)): p.bed(x, 3, z, 'south', 'orange')
        put(6, 3, CZ - 4, 'minecraft:barrel[facing=up,open=false]'); put(7, 3, CZ - 4, 'minecraft:barrel[facing=up,open=false]'); put(7, 4, CZ - 4, LAMP)
        put(8, 3, CZ + 4, 'minecraft:barrel[facing=up,open=false]'); put(8, 4, CZ + 4, CANDLE); put(6, 3, CZ + 4, 'minecraft:target[power=0]')
        for x in range(5, 9):
            for z in range(CZ - 1, CZ + 2): put(x, 3, z, 'minecraft:brown_carpet')
        for x in (37, 38, 39):                                              # the shared water: a round basin, a drop falling from the rock
            for z in (CZ - 1, CZ, CZ + 1): p.set(x, 2, z, 'minecraft:water[level=0]')
        for x in range(36, 41):
            for z in range(CZ - 2, CZ + 3):
                if max(abs(x - 38), abs(z - CZ)) == 2 and abs(x - 38) + abs(z - CZ) < 4: p.set(x, 2, z, PALE)
        for x, z in ((36, CZ - 4), (40, CZ - 3), (40, CZ + 3), (36, CZ + 4)): put(x, 3, z, 'minecraft:decorated_pot[cracked=false,facing=north,waterlogged=false]')
        put(38, 3, CZ - 4, LAMP); put(38, 3, CZ + 4, LAMP)
        for x, z, f in ((7, CZ, 'east'), (37, CZ + 3, 'north')): p.set(x, 3, z, AIR); p.body(x, 3, z, f, 'seat_guard' if x < 20 else 'seat_folk')
    if n >= 3:
        p.bed(18, 4, 42, 'west', 'red'); put(16, 4, 40, 'minecraft:barrel[facing=up,open=false]'); put(16, 5, 40, LAMP)
        for x in range(18, 24):
            for z in (40, 41): put(x, 4, z, 'minecraft:red_carpet')
        put(21, 4, 44, 'minecraft:barrel[facing=up,open=false]'); put(22, 4, 44, CANDLE); put(20, 4, 44, 'minecraft:decorated_pot[cracked=false,facing=north,waterlogged=false]'); put(25, 4, 43, LAMP)
        p.body(24, 4, 41, 'west', 'seat_folk'); p.body(24, 4, 40, 'west', 'seat_guard')
        for deg in (45, 135, 225, 315):                                     # turned pillars, wider at the foot and under the vault
            a = math.radians(deg); x, z = round(CX + 9.9 * math.cos(a)), round(CZ + 9.9 * math.sin(a))
            for yy in range(3, 14):
                if (x, yy, z) in cave: p.set(x, yy, z, 'minecraft:cut_sandstone' if yy in (3, 6) else PALE)

    for x in (CX - 4, CX + 4)[:n] if n > 1 else ():                          # men at the crack
        p.body(x, 2, 2, 'north', 'seat_guard')

    # ---- outside: sand at the foot, a lit path, a wind trap on the ridge
    for x in range(0, SX):
        for z in range(0, SZ):
            if p.get(x, 1, z) == SUB: p.set(x, 1, z, LIGHT if abs(x - CX) <= 1 else SAND)
            for yy in range(2, 12):
                if (x, yy, z) not in p.b and z < front + 6: p.set(x, yy, z, AIR)
    p.sign('minecraft:cut_sandstone')
    for z in (1, 4) if n > 1 else (3,):
        for x in (CX - 3, CX + 3):
            if p.get(x, 2, z) == AIR: p.set(x, 2, z, 'minecraft:cut_sandstone'); p.set(x, 3, z, LAMP)
    if n >= 2:
        tx, tz = (34, 24) if n == 3 else (34, 23); ty = max(y for x, y, z in mass if abs(x - tx) <= 2 and abs(z - tz) <= 2)
        base = min(max([y for y in range(1, 29) if (x, y, z) in mass] or [1]) for x in (tx - 2, tx + 2) for z in (tz - 2, tz + 2))
        for x in range(tx - 2, tx + 3):
            for z in range(tz - 2, tz + 3):
                e = max(abs(x - tx), abs(z - tz)) == 2
                for yy in range(base, ty + 6):
                    lim = ty + 2 + (tz + 2 - z)                              # the mouth leans to the north wind
                    if yy > lim or (x, yy, z) in cave: continue
                    p.set(x, yy, z, LOUVRE if yy == lim and not e or z == tz - 2 and abs(x - tx) < 2 and yy > base + 1 and (lim - yy) % 2 == 0 else 'minecraft:brown_terracotta' if z == tz - 2 and abs(x - tx) < 2 else MID if e else SOLID if yy < lim - 1 else 'minecraft:brown_terracotta')
    p.duel = (CX, 2, CZ)
    return p.finish()


SEATS = {'fremen_sietch': draw}
