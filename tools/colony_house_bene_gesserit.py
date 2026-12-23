"""Bene Gesserit, Wallach IX: smooth grey concrete, upright walls cut by tall dark slots, one small square niche repeated everywhere.
Volumes seen on screen: the ledged tapering tower, the straight shaft, the library under its single slope, the vaults of cells, the round cloister and the needles with a flared foot.
usage : python -X utf8 tools/colony_styles.py <output folder> bene_gesserit_wallach"""
import re
import colony_styles as cs
import colony_huts as ch

AIR, SUB, DIR, OPP = cs.AIR, cs.SUB, cs.DIR, cs.OPP
SWAP = {'minecraft:green_bed': 'minecraft:light_gray_bed', 'minecraft:green_carpet': 'minecraft:red_carpet', 'minecraft:green_wool': 'minecraft:light_gray_wool', 'minecraft:brown_wool': 'minecraft:gray_wool',
        'minecraft:brown_stained_glass': 'minecraft:light_gray_stained_glass', 'minecraft:red_sandstone': 'minecraft:coarse_dirt', 'minecraft:potted_dead_bush': 'minecraft:potted_dead_bush'}


class BeneGesserit(ch.Town, cs.Atreides):
    id, name = 'bene_gesserit_wallach', 'Bene Gesserit - Wallach IX'
    desc = 'The Sisterhood on Wallach IX: grey concrete towers, walls of square niches, tall dark slots, a round cloister and needles with a flared foot.'
    WALL, FOOT, STAIR, TRIM, DARK = 'minecraft:stone', 'minecraft:deepslate_bricks', 'minecraft:stone_stairs', 'minecraft:polished_andesite', 'minecraft:deepslate_tiles'
    PAVE, FLOOR, GLASS, WOOD, PLANK, WOOD_LOG = 'minecraft:smooth_stone', 'minecraft:polished_andesite', 'minecraft:light_gray_stained_glass_pane', 'minecraft:dark_oak', 'minecraft:dark_oak_planks', 'minecraft:dark_oak_log'
    LANTERN, NICHE, SLAB, POST, BARS = 'minecraft:lantern', 'minecraft:chiseled_stone_bricks', 'minecraft:stone_slab', 'minecraft:stone_brick_wall', 'minecraft:iron_bars'
    CHAIR, FENCE, RUG, HOUSES = 'minecraft:dark_oak_stairs', 'minecraft:stone_brick_wall', 'minecraft:red_carpet', ('bene_gesserit',)
    NEEDLE = 'minecraft:polished_tuff'
    LEAF = HEDGE = 'minecraft:oak_leaves[distance=1,persistent=true,waterlogged=false]'
    MOSS = 'minecraft:moss_block'
    HUTS_K = (99, 99, 99, 99)                                          # nothing leans but the towers

    # ------------------------------------------------------------ small tools
    def put(s, p, x, y, z, st, over=False):
        if 0 <= x < p.sx and 0 <= z < p.sz and (over or re.search('air$|substitution$', p.b.get((x, y, z), SUB))): p.set(x, y, z, st)

    def slab(s, half='bottom'): return f'{s.SLAB}[type={half},waterlogged=false]'
    def flip(s, p): return sum(map(ord, p.hut or '')) % 2

    def face(s, r, side):
        """(position, outer cell, inner cell, direction the wall looks away from) along one side of a rectangle."""
        x1, z1, x2, z2 = r
        if side == 'north': return [(x, (x, z1), (x, z1 + 1), 'south') for x in range(x1, x2 + 1)]
        if side == 'south': return [(x, (x, z2), (x, z2 - 1), 'north') for x in range(x1, x2 + 1)]
        if side == 'west': return [(z, (x1, z), (x1 + 1, z), 'east') for z in range(z1, z2 + 1)]
        return [(z, (x2, z), (x2 - 1, z), 'west') for z in range(z1, z2 + 1)]

    def niche(s, p, x, y, z, f, odd):
        """The small block of the Sisterhood: a square frame, every other one hollow."""
        p.set(x, y, z, s.st(s.STAIR, f) if odd else s.NICHE)

    def slot(s, p, o, i, y1, y2):
        for y in range(y1, y2 + 1): p.set(o[0], y, o[1], AIR); p.set(i[0], y, i[1], s.DARK)

    def pairs(s, m):
        """Dark slots two or three blocks wide, deep enough to stay black from any side, broad smooth wall between them."""
        if m < 5: return [m // 2] if m > 2 else []
        if m < 8: return list(range(m // 2 - 1, (m + 3) // 2)) if m % 2 else [m // 2 - 1, m // 2]
        k = max(2, m // 6) if m > 9 else 2; step = (m - 2) / k
        return sorted({1 + int(step * (i + .5)) - d for i in range(k) for d in (0, 1)} & set(range(1, m - 1)))

    def slots(s, p, r, y1, y2, sides=('north', 'south', 'west', 'east')):
        for side in sides:
            f = s.face(r, side); at = s.pairs(len(f))
            for j, (_, o, i, _) in enumerate(f):
                if j in at: s.slot(p, o, i, y1, y2 if callable(y2) is False else y2(o))



    def pins(s, p, r, y, h, step=0):
        """Slender rods on a crown."""
        x1, z1, x2, z2 = r; mx, mz = (x1 + x2) // 2, (z1 + z2) // 2
        for i, (x, z) in enumerate([(x1, z1), (x2, z2), (x2, z1), (x1, z2), (mx, z1), (x1, mz), (x2, mz), (mx, z2)][:8 if step else 4]):
            for j in range(h - i % 2): s.put(p, x, y + j, z, s.BARS)

    # ------------------------------------------------------------ the volumes
    def block(s, p, r, y, h): p.fill(r[0], y, r[1], r[2], y + h - 1, r[3], s.WALL)

    def flat(s, p, r, y, box=True):
        """Flat roof: a smooth fascia, a parapet of niches, a lantern box on top."""
        x1, z1, x2, z2 = r; p.fill(x1, y, z1, x2, y, z2, s.WALL); p.ring(x1, z1, x2, z2, y, y, s.TRIM)
        for side in ('north', 'south', 'west', 'east'):
            for q, o, _, f in s.face(r, side): p.set(o[0], y + 1, o[1], s.NICHE)      # unbroken: no battlements
        for x in (x1, x2):
            for z in (z1, z2): p.set(x, y + 1, z, s.WALL)
        if box and x2 - x1 > 6 and z2 - z1 > 6:
            c = x1 + 2 if s.flip(p) else x2 - 5; q = (c, z2 - 5, c + 3, z2 - 2); s.block(p, q, y + 1, 3); s.slots(p, q, y + 2, y + 2); p.fill(q[0], y + 4, q[1], q[2], y + 4, q[3], s.slab())

    def shed(s, p, r, y, lo, hi, side='west', slots=True):
        """The library: one long gentle slope over tall slots."""
        x1, z1, x2, z2 = r; ns = side in ('north', 'south'); L = (z2 - z1 if ns else x2 - x1) or 1
        def top(c):
            t = {'west': c[0] - x1, 'east': x2 - c[0], 'north': c[1] - z1, 'south': z2 - c[1]}[side]
            return 2 * lo + round(2 * (hi - lo) * t / L)
        for x in range(x1, x2 + 1):
            for z in range(z1, z2 + 1):
                h = top((x, z)); edge = x in (x1, x2) or z in (z1, z2); p.fill(x, y, z, x, y + h // 2 - 1, z, s.WALL)
                if edge: p.set(x, y + h // 2 - 1, z, s.TRIM)
                if h % 2: p.set(x, y + h // 2, z, s.slab())
        if slots and x2 - x1 > 3 and z2 - z1 > 3: s.slots(p, r, y + 1, lambda c: y + top(c) // 2 - 3)

    def slope(s, p, r, y, h, side='north', skin=''): s.shed(p, r, y, 1, h, side, False)

    def ledged(s, p, r, y, tiers, th=4, cap=1):
        """Tower of the Reverend Mothers: storeys stepping in with a black joint under each edge, then a tall truncated pyramid with a dark mouth."""
        x1, z1, x2, z2 = r; d = z2 - max(z1, z2 - max(6, x2 - x1 + 1))
        if z2 - d > z1 + 1: s.block(p, (x1, z1, x2, z2 - d - 1), y, th); p.fill(x1, y + th, z1, x2, y + th, z2 - d - 1, s.TRIM); s.slots(p, (x1, z1, x2, z2 - d - 1), y + 1, y + th - 2, ('north',)); r = (x1, z2 - d, x2, z2)
        for i in range(tiers):
            x1, z1, x2, z2 = r; s.block(p, r, y, th)
            for side in ('north', 'south', 'west', 'east'):
                f = s.face(r, side)
                for j, (_, o, q, _) in enumerate(f):
                    if 0 < j < len(f) - 1 and (len(f) < 6 or j != len(f) // 2): s.slot(p, o, q, y + th - 1, y + th - 1); p.set(o[0], y + th - 2, o[1], s.DARK)
            y += th; p.fill(x1, y, z1, x2, y, z2, s.TRIM); y += 1
            if i == (tiers - 1) // 2 and min(x2 - x1, z2 - z1) > 4 and tiers > 1:
                r = (x1 + 1, z1 + 1, x2 - 1, z2 - 1); p.stairs(x1, z1, x2, z2, y - 1, s.STAIR)
                for x in (x1, x2):
                    for z in (z1, z2): p.set(x, y - 1, z, s.WALL); p.set(x, y, z, s.BARS)
        if not cap: s.pins(p, r, y, 2); return y
        y0, r0 = y, r
        while True:
            x1, z1, x2, z2 = r; s.block(p, r, y, 3); y += 3
            if min(x2 - x1, z2 - z1) < 4: break
            p.fill(x1, y, z1, x2, y, z2, s.WALL); p.stairs(x1, z1, x2, z2, y, s.STAIR); y += 1; r = (x1 + 1, z1 + 1, x2 - 1, z2 - 1)
        s.block(p, r, y, 1); c = (r[0] + r[2]) // 2; e = c + (r[2] - r[0]) % 2
        for yy in range(y0 + 1, y):
            z = next(q for q in range(r0[1], r0[3]) if p.b.get((c, yy, q), AIR) != AIR)
            for x in range(c, e + 1): p.set(x, yy, z, AIR); p.set(x, yy, z + 1, s.DARK)
        p.fill(r[0], y + 1, r[1], r[2], y + 1, r[3], s.TRIM); s.pins(p, r, y + 2, 2); return y

    def straight(s, p, r, y, h, crown=3):
        """Straight tower: two smooth slabs held apart by slots running from top to bottom, rods on the crown."""
        x1, z1, x2, z2 = r; s.block(p, r, y, h); s.slots(p, r, y + 1, y + h - 4)
        for side in ('north', 'south', 'west', 'east'):
            for q, o, _, f in s.face(r, side): s.niche(p, o[0], y + h - 2, o[1], f, q % 2)
        for x in (x1, x2):
            for z in (z1, z2):
                p.set(x, y + h - 2, z, s.WALL)
                for yy in range(y + 4, y + h - 4, 5):                  # studs up the corners
                    s.put(p, x - 1 if x == x1 else x + 1, yy, z, s.slab('top'))
        p.fill(x1, y + h, z1, x2, y + h, z2, s.TRIM)
        if crown: s.pins(p, r, y + h + 1, crown, 1)

    def vault(s, p, r, y, h):
        """Barrel vault of small cells, ribs across, the end wall full of niches."""
        x1, z1, x2, z2 = r; c = (x1 + x2) / 2; w = (x2 - x1 + 1) / 2
        for x in range(x1, x2 + 1):
            t = max(2, round(2 * h * (1 - (abs(x - c) / w) ** 2) ** .5))
            for z in range(z1, z2 + 1):
                end = z in (z1, z2); cell = not end and (z - z1) % 3 and (x - x1) % 3 != 1 and t > 2
                u = t - 1 if cell else t; p.fill(x, y, z, x, y + max(1, u // 2) - 1, z, s.WALL)
                if u % 2: p.set(x, y + u // 2, z, s.slab())
                if end:
                    p.set(x, y + max(1, u // 2) - 1, z, s.TRIM)
                    for yy in range(y, y + t // 2 - 1): s.niche(p, x, yy, z, 'south' if z == z1 else 'north', (x + yy) % 2)

    def disk(s, cx, cz, R): return [(x, z) for x in range(int(cx - R - 1), int(cx + R + 2)) for z in range(int(cz - R - 1), int(cz + R + 2)) if (x - cx) ** 2 + (z - cz) ** 2 <= (R + .35) ** 2]

    def drum(s, p, r, y, h, part=1.0):
        """The round cloister seen from outside: columns before a wall of niches, a flat ring beam, open to the sky. Oval when the roof is wide."""
        x1, z1, x2, z2 = r; cx, cz = (x1 + x2) / 2, (z1 + z2) / 2; A, B = (x2 - x1) / 2, (z2 - z1) / 2
        inside = lambda x, z, k: ((x - cx) / (A + .35 - k)) ** 2 + ((z - cz) / (B + .35 - k)) ** 2 <= 1 if A + .35 > k and B + .35 > k else False
        p.fill(x1, y, z1, x2, y, z2, s.WALL); p.ring(x1, z1, x2, z2, y, y, s.TRIM)
        for x in range(x1, x2 + 1):
            for z in range(z1, z2 + 1):
                if not inside(x, z, 0): continue
                if inside(x, z, 2.2): p.set(x, y, z, s.PAVE if (x + z) % 4 else s.MOSS); continue
                if z < z1 + (1 - part) * (z2 - z1): continue
                a, b = (x - cx) / A, (z - cz) / B; k = ('east' if a < 0 else 'west') if abs(a) > abs(b) else ('south' if b < 0 else 'north')
                if not inside(x, z, 1):
                    if (x - x1 if abs(b) > abs(a) else z - z1) % 3 == 0: p.fill(x, y + 1, z, x, y + h - 2, z, s.WALL)
                else:
                    for i in range(1, h - 1): p.set(x, y + i, z, s.DARK) if i < h // 2 else s.niche(p, x, y + i, z, k, (x + z + i) % 2)
                p.set(x, y + h - 1, z, s.WALL); p.set(x, y + h, z, s.TRIM)

    def screen(s, p, c, cy, z, R):
        """Round pierced screen in an upright face at z."""
        for a in range(-R - 1, R + 2):
            for b in range(-R - 1, R + 2):
                d = (a * a + b * b) ** .5
                if d <= R + .4: p.set(c + a, cy + b, z, AIR); p.set(c + a, cy + b, z + 1, 'minecraft:light_gray_stained_glass' if (a + b) % 2 == 0 and d < R - .2 else s.NICHE if d < R - .2 else s.TRIM)

    def needle(s, p, cx, cz, y, top, R=6, keep=1):
        """Concrete needle on a flared foot. y = underside of the skirt; the plan is round, every step is a stair, no rib and no fin.
        Returns (floor of the disc, top)."""
        prof = [3, 4, 5, R, R - 1, R - 2, 3.2, 2.9, 2.4, 2.4, 2, 2, 2] if R > 5 else [3, 4, R, 4, 3.2, 2.4, 2.4, 2, 2]; e = prof.index(R); n = top - y; body = n - len(prof)
        if body > 0: prof += [2] * (body // 5) + [1.4] * (body * 2 // 5) + [1] * (body - body // 5 - body * 2 // 5)
        else: prof = prof[:n]
        disks = [set(s.disk(cx, cz, w - .1 if w % 1 else w)) for w in prof] + [set()]; stair = s.NEEDLE + '_stairs'
        for i, d in enumerate(disks[:-1]):
            up, down = disks[i + 1], disks[i - 1] if i else d
            for x, z in d:
                a, b = cx - x, cz - z; f = ('east' if a > 0 else 'west') if abs(a) > abs(b) else ('south' if b > 0 else 'north'); st = s.NEEDLE
                if (x, z) not in up and i > e and up: st = s.st(stair, f)
                elif i == e and (x, z) not in up and up: st = s.TRIM           # the thin lit edge of the skirt
                elif (x, z) not in down: st = s.st(stair, f, 'top')
                elif i >= keep and all((x + q, z + w) in up & down for q in (-1, 0, 1) for w in (-1, 0, 1)): st = AIR
                p.set(x, y + i, z, st)
        return y + e, y + n

    def foot(s, p, cx, cz, y1, y2):
        for x, z in s.disk(cx, cz, 3): p.fill(x, 1, z, x, 1, z, s.PAVE); p.fill(x, y1, z, x, y2, z, s.NEEDLE)
        for x, z in s.disk(cx, cz, 2): p.set(x, 1, z, s.FLOOR); p.fill(x, y1, z, x, y2, z, AIR)
        p.fill(cx, y1, cz + 1, cx, y2, cz + 1, s.NEEDLE)

    # ------------------------------------------------------------ hooks of the base class
    def joint(s, p, r, y): p.fill(r[0] + 1, y, r[1] + 1, r[2] - 1, y, r[3] - 1, s.DARK)

    def hanging(s, p, x, y, z): p.banner(x, y, z, 'north', 'bene_gesserit')

    def terrace(s, p, r, y, r2):
        x1, z1, x2, z2 = r
        for x in range(x1, x2 + 1):
            for z in range(z1, z2 + 1):
                if (x in (x1, x2) or z in (z1, z2)) and not (r2[0] <= x <= r2[2] and r2[1] <= z <= r2[3]): p.set(x, y, z, s.WALL if (x in (x1, x2)) and z in (z1, z2) else s.slab())

    BAYS = {'home': 'PwPNN', 'works': 'PRRPWWP', 'store': 'RRPRRPww', 'farm': 'NPNPw', 'civic': 'WWPNPWWPN', 'mind': 'PWWPNNPWWP', 'war': 'PPPWWPP'}
    def facade(s, p, r, room, fam, side, skip=()):
        """Bays of the ground floor: W tall slot, w small window, N column of niches, R blind recess, P smooth pier."""
        f = s.face(r, side); inner = {'north': (0, 1), 'south': (0, -1), 'west': (1, 0), 'east': (-1, 0)}[side]; m = len(f); bays = s.BAYS[fam]
        arms = 'east=true,north=false,south=false,west=true' if side in ('north', 'south') else 'east=false,north=true,south=true,west=false'
        c = (m - 1) / 2; at = lambda j: bays[int(abs(j - c)) % len(bays)]    # symmetrical from the middle outwards
        for j, (q, o, i, d) in enumerate(f):
            if j < 2 or j > m - 3 or q in skip: continue
            k = at(j); ys = (4, 5) if k == 'w' else (3, 4, 5, 6)
            for y in ys:
                if k == 'N': s.niche(p, o[0], y, o[1], d, (q + y) % 2)
                elif k in 'WwR':
                    p.set(o[0], y, o[1], AIR)
                    if k != 'R': p.set(i[0], y, i[1], f'{s.GLASS}[{arms},waterlogged=false]')
            if k in 'PNR':
                for y in (5, 6): p.set(i[0], y, i[1], s.NICHE)        # the same niches inside, under the ceiling

    def hall(s, p, r, n, roof, upper=True, kits=(), step=3):
        x1, z1, x2, z2 = r; w, d = x2 - x1 + 1, z2 - z1 + 1; c = (x1 + x2) // 2; room = (x1 + 2, z1 + 2, x2 - 2, z2 - 2); grand = roof in ('civic', 'mind') or w >= 19
        p.fill(x1, 1, z1, x2, 1, z2, s.PAVE); top = s.mass(p, r, 2, 6, room=room); p.fill(room[0], 1, room[1], room[2], 1, room[3], s.FLOOR)
        p.ring(x1, z1, x2, z2, 7, 7, s.TRIM)
        flank = range(z1 + 5, z2) if p.hut in ('townhall', 'university') and n >= 2 else ()
        for side in ('west', 'east'): s.facade(p, r, room, roof, side, flank)
        s.facade(p, r, room, roof, 'south'); s.facade(p, r, room, roof, 'north', range(c - 5, c + 6) if w >= 13 else range(c - 4, c + 5))
        s.portal(p, c, z1, n, small=w < 11)
        a, b = (1 if grand else 2), (4 if d < 16 else d // 3); r2 = (x1 + a, z1 + b, x2 - a, z2 - 1); lx = r2[2] - 2
        ax, _, az = p.anchor; keep = {(c, room[1]), (c, room[1] + 1), (ax, az), (ax, az - 1)}
        if upper: keep |= {(lx, room[3]), (lx, room[3] - 1)}
        if w >= 19: keep |= {(x, z) for x in (c - 1, c, c + 1) for z in range(room[1], room[3] - 2)}
        ground = ch.Room(s, p, room, 2, keep)
        if w >= 19:
            for x in (room[0] + 4, room[2] - 4):
                for z in range(room[1] + 4, room[3] - 2, 5): p.fill(x, 2, z, x, 6, z, s.WALL); ground.used.add((x, z))
        zm = [(room[1] + room[3]) // 2] if d < 19 else [room[1] + 3, room[3] - 4]      # one source of light, two in the long halls
        for z in zm: s.lantern(p, c, 6, z)
        above = None; y = 8
        if upper and n >= 3:
            t2 = s.mass(p, r2, 8, 6); s.terrace(p, top, 8, r2); p.ring(*r2, 13, 13, s.TRIM)
            p.fill(r2[0] + 1, 7, r2[1] + 1, r2[2] - 1, 7, r2[3] - 1, s.FLOOR); c2 = (r2[0] + r2[2]) // 2
            for side in ('north', 'west', 'east', 'south'):
                f = s.face(r2, side); at = s.pairs(len(f)); arms = 'east=true,north=false,south=false,west=true' if side in ('north', 'south') else 'east=false,north=true,south=true,west=false'
                for j, (q, o, i, dd) in enumerate(f):
                    if side == 'north' and abs(q - c2) < 2 or side == 'south' and q == lx: continue
                    if j in at: [p.set(o[0], yy, o[1], f'{s.GLASS}[{arms},waterlogged=false]') for yy in (9, 10, 11)]
                    elif 0 < j < len(f) - 1 and roof != 'war': p.set(o[0], 12, o[1], s.NICHE)
            for i in (8, 9): p.set(c2, i, r2[1], AIR)
            p.door(c2, 8, r2[1], 'south', s.WOOD)
            p.fill(lx, 2, z2 - 1, lx, 9, z2 - 1, s.WALL); p.ladder(lx, 2, z2 - 2, 8, 'north'); s.lantern(p, c2, 12, (r2[1] + r2[3]) // 2)
            above = ch.Room(s, p, (r2[0] + 1, r2[1] + 1, r2[2] - 1, z2 - 2), 8, {(lx, z2 - 2), (lx, z2 - 3), (c2, r2[1] + 1), (c2, r2[1] + 2)})
            top, y = t2, 14
        for kit in kits[:n]:
            ground.kit(' '.join(q for q in kit.split() if q[0] != '^'))
            if above: above.kit(' '.join(q[1:] for q in kit.split() if q[0] == '^'))
        if w >= 17:                                                    # the ends of the long halls would be dark enough for monsters
            for x in (x1 + 4, x2 - 4):
                for z in zm: s.lantern(p, x, 6, z) if p.b.get((x, 6, z)) == AIR else None
        if above and r2[2] - r2[0] > 11: s.chapter(p, r2, z2, lx)
        if roof in ('home', 'civic', 'mind', 'war'): s.dress(p, room, c, w, n, ground)
        s.joint(p, top, y); getattr(s, 'r_' + roof)(p, top, y + 1, n)
        if above and w >= 13 and b >= 4: s.stele(p, c, z1, n, roof)
        return ground

    def chapter(s, p, r2, z2, lx):
        """Upper room of the great houses: carpet from the door, two rows of niche piers, seats facing each other."""
        x1, z1, x2, _ = r2; c = (x1 + x2) // 2; free = lambda x, z: all(re.search('air$|substitution$', p.b.get((x, y, z), AIR)) for y in range(8, 13)) and abs(x - lx) + abs(z - z2 + 2) > 2
        for z in range(z1 + 2, z2 - 3):
            if free(c, z) or p.b.get((c, 8, z)) == AIR: p.set(c, 8, z, s.RUG)
        for x, f in ((c - 4, 'west'), (c + 4, 'east')):
            for z in range(z1 + 3, z2 - 3):
                if not free(x, z): continue
                if (z - z1) % 3 == 0: p.fill(x, 8, z, x, 12, z, s.WALL); p.fill(x, 9, z, x, 10, z, s.NICHE)
                else: p.set(x, 8, z, f'{s.CHAIR}[facing={f},half=bottom,shape=straight,waterlogged=false]')
        for x in (x1 + 3, x2 - 3):
            z = (z1 + z2) // 2
            if p.b.get((x, 12, z)) == AIR: s.lantern(p, x, 12, z)

    def portal(s, p, x, z, n, small=False):
        """Upright frame standing out of the wall, a deep dark recess, a pierced panel over the door."""
        w = 1 if small else 2; h = 4 if small else 6; f = z - 1 if z and not small else z
        for a in range(-w, w + 1):
            for q in range(f, z + 1):
                if abs(a) == w: p.fill(x + a, 2, q, x + a, h, q, s.TRIM)
                else: p.fill(x + a, 2, q, x + a, h, q, AIR)
                p.set(x + a, h + 1, q, s.WALL)
            if abs(a) < w:
                p.fill(x + a, 2, z + 1, x + a, h, z + 1, s.DARK)
                for y in range(4, h + 1): s.niche(p, x + a, y, z + 1, 'south', (a + y) % 2)
        p.door(x, 2, z + 1, 'south', s.WOOD)
        if z + 2 < p.sz: p.fill(x, 2, z + 2, x, 3, z + 2, AIR)
        if small: return
        if n >= 2 and z:
            for a in (-4, 4): s.hanging(p, x + a, 6, z - 1)
        if n >= 3:
            for a in (-w - 1, w + 1): s.lamp(p, x + a, 5, z - 1, 'north') if z else None
        if n >= 4 and z:                                               # climbing green at the foot of the frame
            for a, m in ((-5, n - 2), (5, n - 1), (-3, 1), (3, 1)):
                if 0 <= x + a < p.sx: p.fill(x + a, 2, z - 1, x + a, 1 + m, z - 1, s.LEAF); p.set(x + a, 1, z - 1, ch.SOIL)

    def stele(s, p, c, z, n, fam):
        """Pierced slab rising over the entrance, free standing at the edge of the terrace."""
        R = 2 if fam in ('home', 'works', 'store', 'farm', 'war') else 3; h = {3: 3, 4: 5, 5: 7}[n] + (R > 2) * 2 * (n > 3)
        if fam in ('works', 'farm', 'store') and n < 5: return
        w = R + 1 if fam not in ('store', 'works', 'farm', 'war') else 2; p.fill(c - w, 8, z, c + w, 7 + h, z + 1, s.WALL); p.fill(c - w, 8 + h, z, c + w, 8 + h, z + 1, s.TRIM)
        if fam in ('mind', 'civic', 'home') and h >= 2 * R + 1: s.screen(p, c, 8 + h // 2, z, R)
        else:
            for x in range(c - w + 1, c + w):
                for y in range(9, 7 + h): s.niche(p, x, y, z, 'south', (x + y) % 2)

    # ------------------------------------------------------------ roof families
    def cut(s, p, r, *weights):
        """Side by side volumes, mirrored from one hut to the next."""
        a = s.halves(r, *(weights[::-1] if s.flip(p) else weights)); return a[::-1] if s.flip(p) else a
    def low(s, p): return 'east' if s.flip(p) else 'west'

    def r_home(s, p, r, y, n):
        x1, z1, x2, z2 = r; n = {1: 1, 2: 3, 3: 5}[n] if p.hut == 'tavern' else n
        if n == 1: s.flat(p, r, y)
        elif n == 2: a, b = s.cut(p, r, 1, 1); s.flat(p, a, y, False); s.block(p, b, y, 5); s.slots(p, b, y + 1, y + 2); p.fill(b[0], y + 5, b[1], b[2], y + 5, b[3], s.TRIM)
        elif n == 3: s.shed(p, r, y, 2, 6, s.low(p))
        elif n == 4: a, b = s.cut(p, r, 1, 2); s.flat(p, a, y, False); s.ledged(p, b, y, 2, 4, 0)
        else: s.ledged(p, r, y, 4, 4, 6)

    def flue(s, p, x, z, y, h):
        q = (x, z, x + 2, z + 2); p.fill(x, y, z, x + 2, y + h, z + 2, s.WALL)
        for a, b in ((x + 1, z), (x, z + 1), (x + 2, z + 1), (x + 1, z + 2)): p.fill(a, y + h - 4, b, a, y + h - 1, b, s.DARK)
        p.fill(x, y + h, z, x + 2, y + h, z + 2, s.TRIM); p.set(x + 1, y + h + 1, z + 1, ch.CAMPFIRE)

    def r_works(s, p, r, y, n):
        x1, z1, x2, z2 = r; fx = x1 + 1 if s.flip(p) else x2 - 3
        if n == 1: s.flat(p, r, y, False)
        elif n == 2: s.shed(p, r, y, 1, 4, 'north', False)
        elif n == 3: a, b = s.cut(p, r, 3, 2); s.shed(p, a, y, 4, 2, 'west'); s.block(p, b, y, 5); s.slots(p, b, y + 1, y + 3)
        elif n == 4: s.vault(p, r, y, 5)
        else: a, b = s.cut(p, r, 1, 1); s.shed(p, a, y, 3, 6, s.low(p)); m = (b[0], max(z1, z2 - 7), b[2], z2); s.block(p, (b[0], z1, b[2], z2), y, 3); s.straight(p, m, y + 3, 11)
        if n in (2, 3, 4): s.flue(p, fx, z2 - 3, y, 4 + 2 * n)

    def r_store(s, p, r, y, n):
        x1, z1, x2, z2 = r
        if n == 1: s.flat(p, r, y)
        elif n == 2: s.shed(p, r, y, 1, 4, s.low(p), False)
        elif n == 3: m = (z1 + z2) // 2; s.flat(p, (x1, z1, x2, m), y, False); s.shed(p, (x1, m + 1, x2, z2), y, 3, 6, s.low(p))
        elif n == 4: a, b = s.cut(p, r, 1, 1); s.shed(p, a, y, 6, 3, 'west'); s.shed(p, b, y, 3, 6, 'west')
        else: a, b = s.cut(p, r, 3, 2); s.shed(p, a, y, 4, 8, s.low(p)); s.straight(p, (b[0], max(z1, z2 - 8), b[2], z2), y, 14, 2); s.flat(p, (b[0], z1, b[2], max(z1, z2 - 8) - 1), y, False) if z2 - 8 > z1 + 1 else None

    def silo(s, p, r, y, h):
        R = min(r[2] - r[0], r[3] - r[1], 6) // 2; cx, cz = (r[0] + r[2]) // 2, r[3] - R
        for x, z in s.disk(cx, cz, R):
            p.fill(x, y, z, x, y + h - 1, z, s.WALL); p.set(x, y + h, z, s.TRIM)
            if (x, z) not in s.disk(cx, cz, R - 1) and (x + z) % 2: p.fill(x, y + h - 4, z, x, y + h - 2, z, s.NICHE)
        for x, z in s.disk(cx, cz, R - 1): p.set(x, y + h + 1, z, s.slab())

    def r_farm(s, p, r, y, n):
        x1, z1, x2, z2 = r
        if n == 1: s.flat(p, r, y, False)
        elif n == 2: s.vault(p, r, y, 3)
        elif n == 3: a, b = s.cut(p, r, 1, 1); s.vault(p, a, y, 4); s.vault(p, b, y, 4)
        elif n == 4: a, b = s.cut(p, r, 3, 2); s.vault(p, a, y, 6); s.shed(p, b, y, 3, 8, 'north')
        else:
            a, b = s.cut(p, r, 3, 2); s.vault(p, a, y, 5); s.flat(p, b, y, False); s.silo(p, b, y + 1, 11)

    def r_civic(s, p, r, y, n):
        x1, z1, x2, z2 = r
        if n == 1: s.flat(p, r, y)
        elif n == 2: a, b = s.cut(p, r, 3, 2); s.shed(p, a, y, 2, 5, s.low(p)); s.block(p, b, y, 7); s.slots(p, b, y + 1, y + 5); p.fill(b[0], y + 7, b[1], b[2], y + 7, b[3], s.TRIM)
        elif n == 3: a, b = s.cut(p, r, 3, 2); s.shed(p, a, y, 3, 7, s.low(p)); s.ledged(p, b, y, 2, 5, 0)
        elif n == 4:
            a, b, c = s.cut(p, r, 2, 2, 2); s.ledged(p, a, y, 3, 4, 0); s.shed(p, b, y, 4, 7, s.low(p)); s.block(p, c, y, 4); s.straight(p, (c[0], max(z1, z2 - 6), c[2], z2), y + 4, 12, 2)
        else:
            a, b, c = s.cut(p, r, 7, 7, 6); s.ledged(p, a, y, 4, 4, 6); s.shed(p, b, y, 5, 9, s.low(p)); s.block(p, c, y, 5); s.slots(p, c, y + 1, y + 3, ('north',)); s.straight(p, (c[0], max(z1, z2 - 7), c[2], z2), y + 5, 22, 3)

    def r_mind(s, p, r, y, n):
        x1, z1, x2, z2 = r; c = (x1 + x2) // 2; R = min(x2 - x1, z2 - z1)
        if n == 1: s.flat(p, r, y)
        elif n == 2: s.block(p, r, y, 2); q = (x1 + 2, z1 + 2, x2 - 2, z2); s.shed(p, q, y + 2, 2, 4, 'north')
        elif n == 3: s.drum(p, r, y, 6, .55)
        elif p.hut in ('library', 'school', 'mechanic', 'beekeeper'):
            if n == 4: s.shed(p, r, y, 5, 8, s.low(p))
            else: m = z2 - max(5, R // 3); s.shed(p, (x1, z1, x2, m), y, 7, 11, s.low(p)); q = (c - 3, m + 1, c + 3, z2) if x2 - x1 > 8 else (x1, m + 1, x2, z2); s.block(p, (x1, m + 1, x2, z2), y, 5); s.straight(p, q, y + 5, 14, 2)
        elif n == 4: s.drum(p, r, y, 8)
        else:
            s.drum(p, r, y, 10); w = 2 if R < 14 else 3; q = (c - w, z2 - 2 * w, c + w, z2); s.straight(p, q, y + 1, 19, 3)

    def r_war(s, p, r, y, n):
        x1, z1, x2, z2 = r; big = p.hut == 'barracks'
        if n == 1: s.flat(p, r, y, False)
        elif n == 2:
            s.block(p, r, y, 1)
            for a, b in ((x1, x1 + 2), (x2 - 2, x2)): s.block(p, (a, z1, b, z2), y + 1, 4); p.fill(a, y + 5, z1, b, y + 5, z2, s.TRIM)
        elif n == 3: s.block(p, r, y, 6); s.slots(p, r, y + 1, y + 4); p.fill(x1, y + 6, z1, x2, y + 6, z2, s.TRIM); s.pins(p, r, y + 7, 2)
        elif p.hut == 'combatacademy' and n == 4: s.block(p, (x1, z1, x2, z1 + 2), y, 3); s.ledged(p, r, y, 3, 4, 0)
        elif p.hut == 'combatacademy': a, b = s.cut(p, r, 3, 2); s.ledged(p, a, y, 3, 4); s.straight(p, b, y, 20, 3)
        elif n == 4: a, b = s.cut(p, r, 1, 1); s.shed(p, a, y, 4, 6, s.low(p)); s.straight(p, b, y, 12, 2)
        else:                                                          # two shafts and the bridge between them
            a, b, c = s.cut(p, r, 2, 1, 2); s.straight(p, a, y, 13, 2); s.block(p, b, y, 3); s.straight(p, c, y, 20 if big else 17, 3)
            for x in range(b[0], b[2] + 1): p.fill(x, y + 9, z1 + 2, x, y + 9, z2 - 2, s.TRIM); p.set(x, y + 10, z1 + 2, s.BARS); p.set(x, y + 10, z2 - 2, s.BARS)

    def y_flanks(s, p, a, b, z1, z2, n):
        if n < 2: return
        for x1, x2, side in ((0, 3, 'west'), (p.sx - 4, p.sx - 1, 'east')):
            r = (x1, z1 + 6, x2, z2 - 2 if n > 3 else z2 - 6); h = (0, 0, 3, 4, 6, 8)[n]; f = s.face(r, side); s.block(p, r, 2, h)
            for j, (q, o, i, d) in enumerate(f):
                if 0 < j < len(f) - 1 and j % 5 in (1, 3): s.slot(p, o, i, 3, h)
                elif j % 5 == 2 and n > 2: [s.niche(p, o[0], y, o[1], d, y % 2) for y in range(3, h + 1)]
            p.fill(r[0], 2 + h, r[1], r[2], 2 + h, r[3], s.TRIM)
            if n > 3: q = (x1, r[1], x2, r[1] + 4); s.block(p, q, 3 + h, n - 1); p.fill(q[0], 2 + h + n, q[1], q[2], 2 + h + n, q[3], s.slab())

    # ------------------------------------------------------------ huts with a plan of their own
    def residence(s, n):
        p = s.Plan('home', 'fundamentals/residence', 'blockhutcitizen', 13, 13, (9, 2, 10)); p.fill(0, 1, 0, 12, 1, 12, s.PAVE)
        s.hall(p, (0, 1, 12, 12), n, 'home', True, ['bed craft furnace barrel', 'bed books', 'bed ^books', 'rack ^bed ^barrel', '^bed ^pot']); p.finish(); return s.close(p)

    def builder(s, n):
        p = s.Plan('builder', 'fundamentals/builder', 'blockhutbuilder', 15, 16, (11, 2, 13)); p.fill(0, 1, 0, 14, 1, 15, s.PAVE)
        s.hall(p, (0, 4, 14, 15), n, 'works', True, ['rack*2 craft cutter', 'rack', 'rack ^carto ^barrel', 'rack ^rack', 'rack ^books'])
        for i, (x, z) in enumerate([(1, 0), (13, 0), (1, 1), (13, 1), (2, 0)][:n]): p.fill(x, 2, z, x, 2 + (i < 2 and n > 2), z, (s.WOOD_LOG + '[axis=z]', s.WALL)[i % 2])
        p.finish(); return s.close(p)

    def guardtower(s, n):
        """One of the needles of the landing field."""
        p = s.Plan('guardtower', 'military/guardtower', 'blockhutguardtower', 13, 13, (8, 2, 6)); p.fill(0, 1, 0, 12, 1, 12, s.PAVE); s.foot(p, 6, 6, 2, 6)
        deck, top = s.needle(p, 6, 6, 7, (11, 16, 25, 38, 54)[n - 1], keep=99 if n == 1 else 1)
        if n == 1:                                                     # only the skirt: an open round platform
            p.fill(6, 7, 7, 6, deck, 7, s.NEEDLE); p.ladder(6, 2, 6, deck + 1, 'north'); p.set(6, deck + 1, 7, s.NEEDLE)
            for x, z in set(s.disk(6, 6, 6)) - set(s.disk(6, 6, 5)): p.set(x, deck + 1, z, s.NEEDLE + '_slab[type=bottom,waterlogged=false]')
        s.crown(p, 6, 6, top, n)
        p.fill(5, 2, 3, 7, 5, 3, s.TRIM); p.fill(6, 2, 3, 6, 4, 3, AIR); p.door(6, 2, 3, 'south', s.WOOD); p.set(6, 4, 3, s.DARK)
        for x in (3, 9): p.fill(x, 4, 6, x, 5, 6, f'{s.GLASS}[east=false,north=true,south=true,west=false,waterlogged=false]')
        p.bed(4, 2, 6, 'north', 'green'); p.rack(5, 2, 8, 'north'); p.set(7, 2, 8, 'minecraft:barrel[facing=up,open=false]'); s.lantern(p, 5, 6, 5)
        if n >= 3: s.lamp(p, 6, 5, 2, 'north')
        p.finish(); return s.close(p)

    def crown(s, p, cx, cz, top, n):
        """How far the needle has grown: blunt stump, scaffold, finished tip."""
        if n == 2:
            for x, z in s.disk(cx, cz, 2): p.set(x, top, z, s.NEEDLE + '_slab[type=bottom,waterlogged=false]')
        elif n == 3:
            for x, z in ((cx - 1, cz), (cx + 1, cz), (cx, cz - 1), (cx, cz + 1)): p.fill(x, top, z, x, top + 1, z, s.BARS)
            p.set(cx, top, cz, s.NEEDLE)
        elif n >= 4: p.fill(cx, top, cz, cx, top + n - 2, cz, s.NEEDLE); p.fill(cx, top + n - 1, cz, cx, top + 2 * n - 4, cz, s.NEEDLE + '_wall')

    def gatehouse(s, n):
        """Landing field: two needles whose skirts touch over the passage."""
        p = s.Plan('gatehouse', 'military/gatehouse', 'blockhutgatehouse', 23, 13, (18, 2, 6)); p.fill(0, 1, 0, 22, 1, 12, s.PAVE); L = s.NEEDLE
        for cx in (6, 16):
            s.foot(p, cx, 6, 2, 6); deck, top = s.needle(p, cx, 6, 7, (15, 27, 46)[n - 1], 5, 99); s.crown(p, cx, 6, top, (2, 3, 5)[n - 1])
            p.fill(cx, 7, 7, cx, deck + 2, 7, L); p.ladder(cx, 2, 6, deck + 1, 'north')
            for x, z in s.disk(cx, 6, 1): p.fill(x, deck + 1, z, x, deck + 2, z, AIR) if z != 7 and (x, z) != (cx, 6) else None
            p.set(cx, deck + 2, 6, AIR); p.fill(cx, 4, 3, cx, 5, 3, f'{s.GLASS}[east=true,north=false,south=false,west=true,waterlogged=false]'); s.lantern(p, cx - 1, 6, 5)
        p.fill(10, 7, 4, 12, 8, 8, L); p.fill(9, deck, 4, 13, deck, 8, s.TRIM)
        for x in range(8, 15): p.fill(x, deck + 1, 6, x, deck + 2, 6, AIR)
        for x in range(9, 14):
            for z in (4, 8): p.set(x, deck + 1, z, s.POST)
        if n > 1: p.fill(9, deck + 3, 5, 13, deck + 3, 7, L)
        for x, f in ((9, 'west'), (13, 'east')): p.fill(x, 2, 5, x, 4, 7, s.TRIM); p.door(x, 2, 6, f, s.WOOD)
        p.bed(4, 2, 6, 'north', 'green'); p.bed(16, 2, 4, 'west', 'green'); p.rack(15, 2, 8, 'north')
        p.fill(10, 5, 6, 12, 6, 6, s.WOOD + '_fence'); p.fill(10, 2, 6, 12, 2, 6, f'{s.WOOD}_fence_gate[facing=north,in_wall=false,open=false,powered=false]')
        p.tag(11, 1, 6, 'gate')
        for x in (10, 12): p.tag(x, 1, 4, 'knight'); p.tag(x, deck, 6, 'archer')
        p.finish(); return s.close(p)

    def barrackstower(s, n):
        """Straight shaft with full height slots."""
        p = s.Plan('barrackstower', 'military/barrackstower', 'blockhutbarrackstower', 7, 7, (4, 2, 5)); h = 9 + 3 * n; r = (0, 0, 6, 6) ; p.fill(0, 1, 0, 6, 1, 6, s.FLOOR)
        s.block(p, r, 2, h); p.fill(1, 2, 2, 5, h - 1, 5, AIR); p.fill(1, 6, 2, 5, 6, 5, s.PLANK); p.fill(1, 12, 2, 5, 12, 5, s.PLANK) if h > 14 else None
        for y in range(3, h - 1):
            if y in (6, 12): continue
            for x in (2, 3, 4):
                if y > 6: p.set(x, y, 0, AIR); p.set(x, y, 1, f'{s.GLASS}[east=true,north=false,south=false,west=true,waterlogged=false]' if x == 3 and y < 12 else s.DARK)
            for x in (0, 6): p.set(x, y, 3, f'{s.GLASS}[east=false,north=true,south=true,west=false,waterlogged=false]')
        for side in ('north', 'south', 'west', 'east'):
            for q, o, _, f in s.face(r, side):
                if 0 < q < 6: s.niche(p, o[0], h, o[1], f, q % 2)
        p.fill(0, h + 2, 0, 6, h + 2, 6, s.TRIM)
        p.fill(2, 2, 0, 4, 5, 1, s.TRIM); p.fill(3, 2, 0, 3, 4, 0, AIR); p.door(3, 2, 1, 'south', s.WOOD); p.set(3, 4, 1, s.DARK)
        p.ladder(3, 2, 5, 7, 'north')
        for x, y, z in [(1, 2, 4), (5, 7, 4), (1, 7, 4), (1, 7, 2), (5, 7, 2)][:n]: s.bunk(p, x, y, z)
        s.lantern(p, 2, 5, 3); s.lantern(p, 3, 11 if h > 14 else h - 1, 3)
        t = h + 3
        if n == 1: p.ring(0, 0, 6, 6, t, t, s.slab())
        elif n == 2: s.block(p, (1, 1, 5, 5), t, 2); p.fill(1, t + 2, 1, 5, t + 2, 5, s.slab())
        elif n == 3: s.pins(p, r, t, 3, 1)
        elif n == 4: s.shed(p, r, t, 1, 4, 'north', False)
        else: s.block(p, (1, 1, 5, 5), t, 4); s.slots(p, (1, 1, 5, 5), t, t + 3); p.fill(1, t + 4, 1, 5, t + 4, 5, s.TRIM); s.pins(p, (1, 1, 5, 5), t + 5, 3, 1)
        p.finish(); return s.close(p)

    def barracks(s, n):
        p = super().barracks(n); h = 2 + min(n, 4)                     # no battlements: a flat coping on the walls
        for (x, y, z) in [c for c in p.b if c[1] == h + 1 and (c[0] in (0, 26) and 7 <= c[2] <= 19 or c[2] == 0 and 7 <= c[0] <= 19)]: del p.b[(x, y, z)]
        for x in (0, 26):
            for z in range(7, 20):
                p.set(x, h + 1, z, s.slab())
                if n >= 2 and z % 3: s.niche(p, x, h - 1, z, 'east' if x == 0 else 'west', z % 2)
        for x in [*range(7, 11), *range(16, 20)]: p.set(x, h + 1, 0, s.slab())
        return p

    def mysticalsite(s, n):
        """The cloister garden: a round pool in the middle, tiers, then the ring of columns closing level after level."""
        p = s.Plan('mysticalsite', 'mystic/mysticalsite', 'blockhutmysticalsite', 21, 21, (13, 2, 15)); p.fill(0, 1, 0, 20, 1, 20, s.PAVE); c = 10
        dist = lambda x, z: ((x - c) ** 2 + (z - c) ** 2) ** .5; H = (0, 0, 0, 8, 10, 12)[n]; reach = (0, 14, 10, 9, 5, -1)[n]
        for x in range(21):
            for z in range(21):
                d = dist(x, z); a, b = x - c, z - c; k = ('east' if a < 0 else 'west') if abs(a) > abs(b) else ('south' if b < 0 else 'north'); door = abs(a) < 3 and z < c
                if d < 2.6: p.set(x, 1, z, 'minecraft:water[level=0]')
                elif d < 3.6: p.set(x, 1, z, s.DARK)
                elif (abs(a) == abs(b) or a == 0 and b > 0 or 6.4 < d < 7.2) and not door: p.set(x, 1, z, s.MOSS)      # green joints between the flags
                if z < reach or door: continue
                if 9.4 < d < 10.5:
                    if n < 3: p.fill(x, 2, z, x, 1 + n, z, s.WALL); p.set(x, 2 + n, z, s.slab())
                    else:
                        p.fill(x, 2, z, x, H, z, s.WALL); p.set(x, H + 1, z, s.TRIM)
                        for y in range(5, H): s.niche(p, x, y, z, k, (x + z + y) % 2)
                elif 8.4 < d <= 9.4:
                    p.fill(x, 2, z, x, 2 + (n > 1), z, s.NICHE)
                    if n >= 3: p.set(x, H, z, s.WALL); p.set(x, H + 1, z, s.TRIM)
                elif 7.4 < d <= 8.4:
                    if n >= 2: p.set(x, 2, z, s.st(s.STAIR, OPP[k]) if (x, 2, z) != p.anchor else AIR)
                    if n >= 3:
                        p.set(x, H, z, s.NICHE); p.set(x, H + 1, z, s.TRIM)
                        if a in (-8, 8) and b in (-3, 3) or abs(a) in (3, 8) and abs(b) in (3, 8) or abs(a) == 6 and abs(b) == 5: p.fill(x, 2, z, x, H - 1, z, s.TRIM)
        if n >= 3:                                                     # hanging gardens on the wall
            for x, z, m in ((2, 13, 5), (18, 13, 7), (6, 17, 6), (14, 17, 4), (2, 6, 4), (18, 7, 6)):
                if z >= reach: [s.put(p, x, y, z, s.LEAF) for y in range(3, 2 + m)]
        if n >= 4: q = (7, 17, 13, 20); s.block(p, q, 2, H + 1); p.fill(8, 2, 17, 12, H, 17, s.WALL); [s.niche(p, x, y, 17, 'south', (x + y) % 2) for x in range(8, 13) for y in range(6, H + 1)]; p.fill(9, 2, 17, 11, 4, 17, AIR); p.fill(9, 2, 18, 11, 4, 18, s.DARK); p.fill(7, H + 2, 17, 13, H + 2, 20, s.TRIM)
        if n >= 5: s.block(p, q, H + 3, 8); s.screen(p, 10, H + 7, 17, 3); p.fill(7, H + 11, 17, 13, H + 11, 20, s.TRIM); s.pins(p, q, H + 12, 2, 1)
        for i, (x, z) in enumerate([(5, 9), (15, 9), (5, 11), (15, 11), (6, 7), (14, 7), (6, 13), (14, 13), (8, 5), (12, 5)][:2 * n]):
            p.set(x, 2, z, f"{s.CHAIR}[facing={'west' if x < 10 else 'east'},half=bottom,shape=straight,waterlogged=false]"); p.tag(x, 2, z, 'sit')
        for x, z in ((7, 7), (13, 7)): p.fill(x, 2, z, x, 2 + (n > 2), z, s.POST); s.lantern(p, x, 3 + (n > 2), z, False)
        p.finish(); return s.close(p)

    # ------------------------------------------------------------ last pass
    def close(s, p):
        for c, b in p.b.items():
            name, br, rest = b.partition('[')
            if name in SWAP: p.b[c] = SWAP[name] + br + rest
        super().close(p); g = lambda *c: p.b.get(c, SUB)
        solid = lambda b: not re.search(r'air$|substitution$|lantern|carpet|ladder|_door|banner|water|_slab|lamp|leaves|chain|pot|plate|candle', b.split('[')[0])
        for (x, y, z), b in list(p.b.items()):
            name = b.split('[')[0]
            if name not in (s.POST, s.BARS, s.NEEDLE + '_wall'): continue
            near = {d: solid(g(x + i, y, z + k)) or name in g(x + i, y, z + k) for d, (i, k) in DIR.items()}
            if name == s.BARS: p.b[(x, y, z)] = name + '[' + ','.join(f'{d}={str(near[d]).lower()}' for d in sorted(near)) + ',waterlogged=false]'
            else:
                line = near['north'] and near['south'] and not near['east'] and not near['west'] or near['east'] and near['west'] and not near['north'] and not near['south']
                up = not line or not re.search('air$|substitution$', g(x, y + 1, z))
                p.b[(x, y, z)] = name + '[' + ','.join(f"{d}={'low' if near[d] else 'none'}" for d in sorted(near)) + f',up={str(bool(up)).lower()},waterlogged=false]'
        for (x, y, z), b in list(p.b.items()):                         # rain marks running down from the edges
            if b == s.WALL and y > 2 and not re.search('air$|substitution$', p.b.get((x, y + 1, z), SUB)):
                k = (x * 73 + z * 151 + (x * z) % 7 * 31 + 11) % 23
                if k < 5 and (y + x * 5 + z * 3) % 11 < 6: p.b[(x, y, z)] = 'minecraft:tuff' if k < 2 else 'minecraft:andesite'
        return p


BeneGesserit.HUTS = [(BeneGesserit.builder, 5), (BeneGesserit.residence, 5), (BeneGesserit.guardtower, 5)] + ch.huts(BeneGesserit)
STYLES = (BeneGesserit,)
