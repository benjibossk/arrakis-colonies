"""House Harkonnen on Giedi Prime: black, swollen, windowless. Walls made of rounded ribs standing side by side like teeth, a black groove between two ribs,
cold white light in slots, never a bare wall. Every solid comes from two tools: body() = ribbed wall with a bulging profile, swell() = ribbed shell given by a height."""
import re
import colony_styles as cs
from colony_huts import AIR, SUB, SOLID, SOIL, DIR, OPP, Room, T, huts

SWAP = {'minecraft:green_wool': 'minecraft:gray_wool', 'minecraft:brown_wool': 'minecraft:black_wool', 'minecraft:green_carpet': 'minecraft:gray_carpet',
        'minecraft:brown_stained_glass': 'minecraft:gray_stained_glass', 'minecraft:red_sandstone': 'minecraft:white_concrete'}
BEAT = {'pipe': lambda t: t % 2 == 0, 'duo': lambda t: t % 3 != 2, 'tooth': lambda t: t % 4 != 2, 'band': lambda t: True}
PILL, BAND = (1, 0, 0, 0, 0, 1), (0, 1, 0, 0, 1, 0)                    # insets of a wall, layer by layer: standing teeth / lying ribs
# family of the hut: (rhythm of the ribs, profile of the walls, lights: 'groove' = between the ribs, 'gill' = one long slit)
SKIN = {'home': ('duo', PILL, 'groove'), 'works': ('pipe', PILL, 'groove'), 'store': ('tooth', PILL, 'gill'), 'farm': ('duo', PILL, 'gill'),
        'civic': ('pipe', PILL, 'gill'), 'mind': ('band', BAND, 'gill'), 'war': ('tooth', PILL, 'gill')}


class Plan(cs.Plan):
    """Same plan, the cloth and the beds in the colours of the House."""
    def set(s, x, y, z, st): super().set(x, y, z, SWAP.get(st, st))
    def bed(s, x, y, z, facing, colour='black'): super().bed(x, y, z, facing, 'black')
    quiet = False                                                      # red stays rare: no banner on the inner walls of the common huts
    def banner(s, *a): s.quiet or super().banner(*a)


class Harkonnen(cs.AtreidesArrakis):
    id, name = 'harkonnen_giedi_prime', 'House Harkonnen - Giedi Prime'
    desc = 'House Harkonnen on Giedi Prime: black swollen masses without windows, walls of rounded ribs, gills of cold white light, a triangular arena and a ribbed nave.'
    Plan = Plan
    WALL, RIB, DARK = 'minecraft:polished_blackstone', 'minecraft:polished_deepslate', 'minecraft:black_concrete'
    FOOT, TRIM, STAIR, STAIR2 = 'minecraft:polished_blackstone_bricks', 'minecraft:smooth_basalt', 'minecraft:polished_blackstone_stairs', 'minecraft:polished_deepslate_stairs'
    PAVE, FLOOR, PLANK = 'minecraft:deepslate_tiles', 'minecraft:polished_blackstone', 'minecraft:dark_oak_planks'
    HEDGE = 'minecraft:oak_leaves[distance=1,persistent=true,waterlogged=false]'
    WOOD, WOOD_LOG, CHAIR, LANTERN = 'minecraft:dark_oak', 'minecraft:dark_oak_log', 'minecraft:polished_blackstone_stairs', 'minecraft:soul_lantern'
    FENCE, RUG, HOUSES = 'minecraft:polished_blackstone_wall', 'minecraft:gray_carpet', ('harkonnen',)
    GROOVE, RIM, RIM_STAIR = 'minecraft:blackstone', 'create:polished_cut_deepslate', 'create:polished_cut_deepslate_stairs'
    GLASS, GLOW, SAND = 'minecraft:white_stained_glass', 'minecraft:glowstone', 'minecraft:white_concrete'

    # ------------------------------------------------------------ the two tools
    def stair(s, mat, flags, half='bottom'):
        """Step of a rounded edge. flags = sides (n, s, w, e) where the mass stops."""
        n, so, w, e = flags; f = 'south' if n else 'north' if so else 'east' if w else 'west'
        sh = 'outer_left' if n and w or so and e else 'outer_right' if n and e or so and w else 'straight'
        return s.st(mat + '_stairs', f, half, sh)

    @staticmethod
    def depth(r, x, z, rad):
        """Distance to the edge of a rectangle with cut corners; below zero = outside."""
        u, w = min(x - r[0], r[2] - x), min(z - r[1], r[3] - z); return min(u, w, u + w - rad)

    def rib(s, r, x, z, rad, beat):
        u, w = min(x - r[0], r[2] - x), min(z - r[1], r[3] - z)
        if abs(u - w) < 2 and u + w <= rad + 2: return True             # a corner is always a rib
        return BEAT[beat](abs(2 * z - r[1] - r[3]) // 2 if u < w else abs(2 * x - r[0] - r[2]) // 2)

    def body(s, p, r, y, prof, beat='duo', rad=2, room=None, mats=None):
        """Ribbed wall: one inset per layer, stairs where it swells or draws in. The groove shows the black wall behind. Last layer closed."""
        rib, wall = mats or (s.RIB, s.WALL); h = len(prof)
        for i, v in enumerate(prof):
            up, down = prof[i + 1] if i + 1 < h else v + 1, prof[i - 1] if i else v
            for x in range(r[0], r[2] + 1):
                for z in range(r[1], r[3] + 1):
                    d = s.depth(r, x, z, rad)
                    if room and room[0] <= x <= room[2] and room[1] <= z <= room[3]:
                        p.set(x, y + i, z, (s.RIB if z % 3 else s.GROOVE) if i == h - 1 else AIR); continue
                    k = s.rib(r, x, z, rad, beat)
                    if d < v or not k and d == v == 0: continue
                    if d > v or not k: p.set(x, y + i, z, (rib if z % 3 else s.GROOVE) if i == h - 1 and d >= 2 else (rib if k else s.DARK) if d < 2 else wall); continue
                    if v: p.set(x, y + i, z, s.DARK if up < v or down < v and up <= v else rib); continue
                    fl = [s.depth(r, x + a, z + b, rad) < v for a, b in ((0, -1), (0, 1), (-1, 0), (1, 0))]
                    p.set(x, y + i, z, s.stair(rib, fl) if up > v else s.stair(rib, fl, 'top') if down > v else rib)
        return r[0] + 1, r[1] + 1, r[2] - 1, r[3] - 1

    def swell(s, p, r, y, H, rib=None, mats=None, cut=1, floor=0):
        """Shell given by its height above y. Grooves (rib false) sit lower and darker."""
        a, b = mats or (s.RIB, s.GROOVE); hs = {}; ks = {}
        for x in range(r[0], r[2] + 1):
            for z in range(r[1], r[3] + 1):
                h = H(x, z)
                if h is None or h < .5: continue
                k = rib(x, z) if rib else True; ks[x, z] = k; hs[x, z] = max(.5, round(2 * (h if k else h - cut)) / 2)
        for (x, z), h in hs.items():
            m = a if ks[x, z] else b; f = int(h); g = lambda i, j: hs.get((x + i, z + j), 0)
            for j in range(min(floor, f), f): p.set(x, y + j, z, m)
            up = max(DIR, key=lambda d: g(*DIR[d]) - g(*DIR[OPP[d]])); hi, lo = g(*DIR[up]), g(*DIR[OPP[up]])
            fl = [g(*DIR[d]) < h - .4 for d in ('north', 'south', 'west', 'east')]
            step = s.stair(m, fl) if sum(fl) == 2 and (fl[0] or fl[1]) and (fl[2] or fl[3]) else s.st(m + '_stairs', up)
            if h > f: p.set(x, y + f, z, step if hi >= f + 1 and lo <= f else f'{m}_slab[type=bottom,waterlogged=false]')
            elif hi >= h and lo <= h - 1 and f: p.set(x, y + f - 1, z, step)

    # ------------------------------------------------------------ shapes of the roofs
    def dome(s, p, r, y, h, beat='duo', along='x', e=2.4, **k):
        """Swollen cap. along = axis on which the ribs are counted."""
        cx, cz, a, b = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2, (r[2] - r[0] + 1) / 2, (r[3] - r[1] + 1) / 2
        def H(x, z): q = 1 - abs((x - cx) / a) ** e - abs((z - cz) / b) ** e; return h * q ** (1 / e) if q > 0 else 0
        def rib(x, z):
            u, w = abs(x - cx), abs(z - cz)
            if along != 'x': u, w, m = w, u, b
            else: m = a
            return BEAT[beat](int(w if u > m - 1.1 else u))              # the ribs turn down on the flanks
        s.swell(p, r, y, H, rib, **k)

    def vault(s, p, r, y, h, beat='duo', e=2.4, lean=0, tail=0., **k):
        """Carapace running to the back, a rib across every other block. tail = share of the height lost at the back, lean = summit moved sideways."""
        cx, a = (r[0] + r[2]) / 2 + lean, (r[2] - r[0] + 1) / 2; d = max(1, r[3] - r[1])
        def H(x, z):
            u = (x - cx) / (a + (lean if x < cx else -lean)); q = 1 - abs(u) ** e
            return h * q ** (1 / e) * (1 - tail * ((z - r[1]) / d) ** 1.5) if q > 0 else 0
        s.swell(p, r, y, H, lambda x, z: BEAT[beat](z - r[1]), **k)

    def barrels(s, p, r, y, m, h, grow=0):
        """Pipes lying side by side across the hall, each a little higher towards the back."""
        d = (r[3] - r[1] + 1) / m
        def H(x, z):
            i = min(m - 1, int((z - r[1]) / d)); q = 1 - abs((z - r[1] + .5 - (i + .5) * d) / (d / 2)) ** 2.2; end = min(x - r[0], r[2] - x)
            return (h + grow * i) * max(0, q) ** .45 - (1 if end == 0 else 0)
        s.swell(p, r, y, H, lambda x, z: (x - r[0]) % 4 != 2)

    def crown(s, p, r, y, h, back=0, thick=2, step=1):
        """Row of rounded blocks along the edge, every other one higher, like the wall of the arena. back = height won towards the back."""
        cx, cz = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2; L = max(1, r[3] - r[1])
        def t(x, z): u, w = min(x - r[0], r[2] - x), min(z - r[1], r[3] - z); return int(abs(z - cz) if u < w else abs(x - cx))
        def H(x, z):
            if not 0 <= s.depth(r, x, z, 1) < thick: return 0
            return h + step * ((t(x, z) + 1) // 4 % 2) + back * (z - r[1]) / L
        s.swell(p, r, y, H, lambda x, z: t(x, z) % 4 != 2 or s.depth(r, x, z, 1) < 0, cut=1.5)

    def drum(s, p, r, y, m, rad=3, lit=(0,)):
        """Lying ribs piled up without tapering, a black or a lit slit between two of them."""
        for i in range(m):
            s.body(p, r, y, (0, 0), 'band', rad); s.body(p, r, y + 2, (1,), 'band', rad)
            x1, z1, x2, z2 = r
            for x in range(x1 + rad + 1, x2 - rad): p.set(x, y + 2, z1 + 1, s.GLASS if i in lit else s.DARK); i in lit and p.set(x, y + 2, z1 + 2, s.GLOW)
            for z in range(z1 + rad + 1, z2 - rad): [p.set(x, y + 2, z, s.DARK) for x in (x1 + 1, x2 - 1)]
            y += 3
        return y

    def stack(s, p, x, z, y, h, hot=False):
        """Round pipe with a swollen lip."""
        for i in range(h):
            for a in range(3):
                for b in range(3):
                    if a == b == 1: p.set(x + 1, y + i, z + 1, s.DARK)
                    elif a != 1 and b != 1: i in (0, h - 2) and p.set(x + a, y + i, z + b, s.stair(s.RIB, (b == 0, b == 2, a == 0, a == 2), 'top' if i else 'bottom'))
                    else: p.set(x + a, y + i, z + b, s.RIB if i % 4 else s.WALL)
        p.set(x + 1, y + h - 1, z + 1, 'minecraft:campfire[facing=north,lit=true,signal_fire=false,waterlogged=false]')
        if hot: p.set(x + 1, y + h - 4, z, 'minecraft:red_stained_glass'); p.set(x + 1, y + h - 4, z + 1, s.GLOW)

    def slot(s, p, x, y1, y2, z, deep=1, glow=True):
        """Upright slot of cold light."""
        p.fill(x, y1, z, x, y2, z + deep - 1, AIR); p.fill(x, y1, z + deep, x, y2, z + deep, s.GLASS)
        if glow: p.fill(x, y1, z + deep + 1, x, y2, z + deep + 1, s.GLOW)

    def eye(s, p, cx, cy, z, a, b, out=1, lit='bars', ribs=3):
        """Oval box with a swollen rim, the box of the Baron. bars = pale wall behind black ribs, moon = crescent of light, dark = only the lower lip is lit."""
        q = lambda x, y, m: (abs(x - cx) / (a + m)) ** 2.4 + abs((y - cy) / (b + m)) ** 2.4
        for x in range(int(cx - a - 2), int(cx + a + 3)):
            for y in range(int(cy - b - 2), int(cy + b + 3)):
                if q(x, y, .5) <= 1:
                    p.fill(x, y, z - out, x, y, z, AIR)
                    light = {'bars': (y > cy - b or b < 2) and (x - cx) % ribs != ribs - 1, 'moon': q(x - a * .7, y, .5) > 1, 'dark': y == int(cy - b + .5)}[lit]
                    p.set(x, y, z + 1, s.GLASS if light else s.DARK); p.set(x, y, z + 2, s.GLOW if light else s.WALL)
                elif q(x, y, 1.6) <= 1:
                    p.fill(x, y, z - out, x, y, z + 1, s.RIM)

    # ------------------------------------------------------------ openings
    def gills(s, p, r, y, mode, room, beat, prof, skip=()):
        """Lights of a wall seen from outside: between the ribs, or one long slit that cuts them."""
        cx, cz = (r[0] + r[2]) // 2, (r[1] + r[3]) // 2; x1, z1, x2, z2 = r
        cells = [('n', x) for x in range(room[0] + 1, room[2])] + [('s', x) for x in range(room[0] + 1, room[2])] + [(q, z) for q in 'we' for z in range(room[1] + 1, room[3])]
        for q, t in cells:
            if (q, t) in skip: continue
            (ax, az), (bx, bz) = {'n': ((t, z1), (t, z1 + 1)), 's': ((t, z2), (t, z2 - 1)), 'w': ((x1, t), (x1 + 1, t)), 'e': ((x2, t), (x2 - 1, t))}[q]
            if mode == 'groove':
                if not s.rib(r, ax, az, 2, beat): p.fill(bx, y + 2, bz, bx, y + 3, bz, s.GLASS)
            elif prof is BAND: p.set(bx, y + 4, bz, s.GLASS)
            elif (abs(t - (cz if q in 'we' else cx)) + 1) % 6: p.set(ax, y + 3, az, AIR); p.set(bx, y + 3, bz, s.GLASS)

    def portal(s, p, x, z, n, small=False):
        """Mouth with a swollen rim; one more rim at level 3, a slot of light above the door from level 2."""
        w = 1 if small else 2; h = 4 if small else 5; rims = 1 if small or n < 3 else 2; f = z - 1 if z else z
        for j in range(rims, 0, -1):
            q = w + j - 1; t = h + j; front = f if j == rims else z
            for a in range(-q, q + 1):
                for y in range(2, t + 1):
                    if abs(a) < q and y < t: continue
                    for k in range(front, z + 2): p.set(x + a, y, k, s.RIM if j % 2 else s.WALL)
                    if y == t and abs(a) == q: [p.set(x + a, y, k, s.st(s.RIM_STAIR if j % 2 else s.STAIR, 'east' if a < 0 else 'west')) for k in range(front, z + 1)]
        for a in range(1 - w, w): p.fill(x + a, 2, f, x + a, h, z, AIR); p.fill(x + a, 2, z + 1, x + a, h, z + 1, s.DARK)
        if n >= 2: p.fill(x, 4, z + 1, x, h, z + 1, s.GLASS)
        p.door(x, 2, z + 1, 'south', s.WOOD); p.fill(x, 2, z + 2, x, 3, z + 2, AIR)

    def flag(s, p, x, y, z):
        """Banner on a smooth block set in the ribs."""
        p.fill(x - 1, 2, z, x + 1, y, z + 1, s.WALL); p.fill(x, 2, z, x, y, z, AIR); p.banner(x, y, z, 'north', 'harkonnen')
        for a in (-1, 1): p.set(x + a, y, z, s.st(s.STAIR, 'south'))

    # ------------------------------------------------------------ the hall
    def hall(s, p, r, n, roof, upper=True, kits=(), step=3):
        x1, z1, x2, z2 = r; w, d = x2 - x1 + 1, z2 - z1 + 1; c = (x1 + x2) // 2; room = (x1 + 2, z1 + 2, x2 - 2, z2 - 2); beat, prof, mode = SKIN[roof]; p.rect = r
        p.fill(x1, 1, z1, x2, 1, z2, s.PAVE); top = s.body(p, r, 2, prof, beat, room=room); p.fill(room[0], 1, room[1], room[2], 1, room[3], s.FLOOR)
        s.gills(p, r, 2, mode, room, beat, prof, {('n', x) for x in range(c - 4, c + 5)})
        s.portal(p, c, z1, n, small=w < 11)
        if n >= 2 and w >= 17: [s.flag(p, c + a, 6, z1) for a in (-6, 6)]
        a, b = (2 if w < 17 else w // 5), (4 if d < 16 else d // 3); r2 = (x1 + a, z1 + b, x2 - a, z2 - 1); lx = r2[2] - 2; ax, _, az = p.anchor
        keep = {(c, room[1]), (c, room[1] + 1), (ax, az), (ax, az - 1)}
        if upper: keep |= {(lx, room[3]), (lx, room[3] - 1)}
        if w >= 19: keep |= {(x, z) for x in (c - 1, c, c + 1) for z in range(room[1], room[3] - 2)}
        ground = Room(s, p, room, 2, keep)
        if w >= 19:
            for x in (room[0] + 4, room[2] - 4):
                for z in range(room[1] + 4, room[3] - 2, 5): s.pillar(p, x, z, 2, 6); ground.used.add((x, z))
        for x in range(room[0] + 2, room[2], 4):
            for z in range(room[1] + 1, room[3], 4):
                if p.b.get((x, 6, z)) == AIR: s.lantern(p, x, 6, z)
        above, y, big = None, 8, r
        if upper and n >= 3:
            big = (r2[0] - 1, r2[1] - 1, r2[2] + 1, r2[3] + 1); in2 = (r2[0] + 1, r2[1] + 1, r2[2] - 1, r2[3] - 1); c2 = (r2[0] + r2[2]) // 2
            s.body(p, big, 8, prof, beat, room=in2); p.fill(in2[0], 7, in2[1], in2[2], 7, in2[3], s.FLOOR); s.terrace(p, top, 8, big)
            s.gills(p, big, 8, 'gill', in2, beat, prof, {('n', x) for x in (c2 - 1, c2, c2 + 1)})
            p.fill(c2, 8, big[1], c2, 9, r2[1], AIR); p.door(c2, 8, r2[1], 'south', s.WOOD); p.set(c2, 10, r2[1], s.GLASS)
            p.fill(lx, 2, z2 - 1, lx, 9, z2 - 1, s.WALL); p.ladder(lx, 2, z2 - 2, 8, 'north'); s.lantern(p, c2, 12, (r2[1] + r2[3]) // 2)
            keep2 = {(lx, z2 - 2), (lx, z2 - 3), (c2, r2[1] + 1), (c2, r2[1] + 2)}
            if p.hut == 'townhall' and n == 5: keep2 |= {(x, z) for x in range(c2 - 2, c2 + 3) for z in range(in2[1], in2[3] + 1)}
            above = Room(s, p, in2, 8, keep2); top, y = r2, 14
        for kit in kits[:n]:
            ground.kit(' '.join(q for q in kit.split() if q[0] != '^'))
            if above: above.kit(' '.join(q[1:] for q in kit.split() if q[0] == '^'))
        s.inner(p, room, 6, r, beat); above and s.inner(p, above.r, 12, big, beat)
        if roof in ('home', 'civic', 'mind', 'war'): s.dress(p, room, c, w, n, ground)
        if above and n >= 4: s.fins(p, r, big, n, roof)
        getattr(s, 'r_' + roof)(p, top, y, 5 if p.hut == 'tavern' and n == 3 else n, big)
        return ground

    def pillar(s, p, x, z, y1, y2): p.fill(x, y1, z, x, y2, z, s.RIB)

    def inner(s, p, room, y, r, beat):
        """The ribs come back inside and bend under the ceiling."""
        x1, z1, x2, z2 = room
        for x in range(x1, x2 + 1):
            for z in range(z1, z2 + 1):
                f = 'west' if x == x1 else 'east' if x == x2 else 'north' if z == z1 else 'south' if z == z2 else None
                if not f or p.b.get((x, y, z)) != AIR or p.b.get((x, y - 1, z)) != AIR: continue
                q = (x - 2, z) if x == x1 else (x + 2, z) if x == x2 else (x, z - 2) if z == z1 else (x, z + 2)
                if beat == 'band' or s.rib(r, q[0], q[1], 2, 'pipe'): p.set(x, y, z, s.st(s.STAIR2, f, 'top'))

    def terrace(s, p, r, y, r2):
        """Low rounded lip on the edge of the terrace."""
        for x in range(r[0] + 2, r[2] - 1):
            if abs(2 * x - r[0] - r[2]) > 3 and r[1] < r2[1]: p.set(x, y, r[1], s.st(s.STAIR, 'south'))

    def fins(s, p, r, big, n, roof):
        """Ribs climbing from the lower wall to the upper one: the two boxes become one swollen body."""
        a = big[0] - r[0]; h = 6 if n == 5 else 4; gap = {'works': 2, 'civic': 2, 'mind': 4}.get(roof, 3)
        for z in range(big[1] + 2, big[3] - 1, gap):
            for i in range(max(1, a)):
                t = max(1, round(h * ((i + 1) / (a + 1)) ** .6)) if a > 1 else h - 1
                for x, f in ((r[0] + i + (a == 1) * 0, 'east'), (r[2] - i, 'west')):
                    p.fill(x, 8 if i or a == 1 else 7, z, x, 7 + t, z, s.RIB); p.set(x, 7 + t, z, s.st(s.STAIR2, f))

    def dress(s, p, room, c, w, n, ground):
        s.RUG = 'minecraft:red_carpet' if p.hut in ('townhall', 'barracks') else 'minecraft:gray_carpet'
        s.GLASS, g = 'pane', s.GLASS; p.quiet = p.hut not in ('townhall', 'barracks', 'university', 'tavern'); super().dress(p, room, c, w, n, ground); s.GLASS = g; p.quiet = False

    # ------------------------------------------------------------ roof families. r = top of the wall, big = the wall itself
    def halves(s, r, *weights): return super().halves(r, *weights)

    def r_home(s, p, r, y, n, big):
        """Swollen heads."""
        x1, z1, x2, z2 = r; c = (x1 + x2) // 2
        if n == 1: s.dome(p, r, y, 2.5)
        elif n == 2: a, b = s.halves(r, 3, 2); s.dome(p, a, y, 5, 'duo'); s.dome(p, b, y, 3, 'pipe')
        elif n == 3: s.dome(p, r, y, 4)
        elif n == 4: s.dome(p, r, y, 7, e=2.8); w = (x2 - x1) // 2 - 2; s.eye(p, c, y + 2, z1 + 1, max(2, w), 1, 2, 'bars', 9)
        else:
            h = max(5, min(8, (x2 - x1) * 2 // 3)); s.body(p, big, y, (0,) + (0,) * (h - 4) + (0,), 'duo', 3); s.dome(p, big, y + h - 2, 5, e=2.6)
            s.eye(p, c, y + h // 2, big[1], max(2, (big[2] - big[0]) // 2 - 3), max(1, h // 2 - 2) + (h > 6), 1 if big[1] else 0, 'bars', 9)

    def r_works(s, p, r, y, n, big):
        """Pipes and stacks."""
        x1, z1, x2, z2 = r; m = max(2, (z2 - z1 + 1) // 4)
        if n == 1: s.barrels(p, r, y, m, 1.5)
        elif n == 2: s.barrels(p, r, y, m, 2, 1)
        elif n == 3: s.vault(p, r, y, 5, 'pipe')
        elif n == 4: a, b = s.halves(r, 1, 1); s.vault(p, a, y, 6, 'pipe'); s.vault(p, b, y, 4, 'pipe')
        else: s.barrels(p, r, y, max(2, (z2 - z1 + 1) // 5), 5, 3)
        if n >= 2: s.stack(p, x2 - 3, z2 - 3, y, 4 + 2 * n, n >= 3)
        if n >= 4: s.stack(p, x1 + 1, z2 - 3, y, 7 + 2 * n)
        if n >= 5: s.stack(p, x1 + 1, z2 - 7, y, 11)

    def r_store(s, p, r, y, n, big):
        """Long carapaces."""
        x1, z1, x2, z2 = r; c = (x1 + x2) // 2; w = x2 - x1 + 1
        if n == 1: s.body(p, big, y, (0, 1), 'tooth', 2)
        elif n == 2: s.vault(p, (x1 + 2, z1 + 2, x2 - 2, z2 - 2), y, 2, 'duo', e=4); s.crown(p, r, y, 2)
        elif n == 3: s.vault(p, r, y, 5, 'duo')
        elif n == 4: a, b = s.halves(r, 3, 2); h = min(10, w // 3 + 2); s.vault(p, a, y, h, 'duo'); s.vault(p, b, y, h * 3 // 5, 'duo', tail=.3)
        else:
            h = min(10, w * 2 // 3 + 1); s.vault(p, big, y, h, 'duo', tail=.45); s.vault(p, (c - 1, z1 + 2, c + 1, z2), y, h + 2, 'pipe', tail=.45, e=4)
            s.eye(p, c, y + 2, big[1], max(2, w // 2 - 3), max(1, h // 3 - 1), 1 if big[1] else 0, 'bars', 4)

    def r_farm(s, p, r, y, n, big):
        """Plates overlapping like the back of a woodlouse."""
        x1, z1, x2, z2 = r; m = (1, 2, 3, 3, 4)[n - 1]; h = (1.5, 2, 2, 3.5, 3)[n - 1]; d = (z2 - z1 + 1) / m; cx, a = (x1 + x2) / 2, (x2 - x1 + 1) / 2
        def H(x, z):
            i = min(m - 1, int((z - z1) / d)); q = (z - z1 - i * d) / d; side = max(0, 1 - abs((x - cx) / a) ** 3) ** .4
            g = i if n < 5 else (0, 2, 5, 8)[i]
            return (h + g + (1.6 if n < 5 else 2.5) * (1 - q)) * side if n != 4 else (h + 2 * (m - 1 - i) + 1.5 * q) * side
        s.swell(p, r, y, H, lambda x, z: BEAT['duo'](z - z1 if x in (x1, x2) else int(abs(x - cx))))

    def r_civic(s, p, r, y, n, big):
        """The nave: ribs rising on both sides of one slot of light."""
        x1, z1, x2, z2 = r; c = (x1 + x2) // 2
        if n == 1: s.vault(p, r, y, 3, 'pipe', e=3)
        elif n == 2: a, b, e = s.halves(r, 2, 3, 2); s.vault(p, a, y, 3, 'pipe'); s.vault(p, e, y, 3, 'pipe'); s.vault(p, b, y, 6, 'pipe'); s.slot(p, c, y, y + 3, z1)
        elif n == 3: s.vault(p, r, y, 5, 'pipe'); s.nave(p, (c - 3, z1, c + 3, z1 + 5), y, 7)
        elif n == 4: s.nave(p, r, y, 10)
        else:
            s.nave(p, big, y, 19 if p.hut == 'townhall' else 13); z0 = p.rect[1]
            for k in range(3, (big[2] - big[0]) // 2 + 1, 2):           # great ribs springing from the lower front to the nave
                for x in (c - k, c + k):
                    for z in range(z0 + 1, big[1] + 1):
                        t = (z - z0) / max(1, big[1] - z0); h = round((12 - k * .5) * (1 - (1 - t) ** 2.2) ** .5); p.fill(x, 8, z, x, 7 + max(1, h), z, s.RIB); p.set(x, 8 + h, z, s.st(s.STAIR2, 'south')) if t < .8 else None

    def nave(s, p, r, y, h, horns=False):
        """Fluted front with a pointed outline, the slot from top to bottom, the back falling in three telescoping shells."""
        x1, z1, x2, z2 = r; cx, a = (x1 + x2) / 2, (x2 - x1 + 1) / 2; c = (x1 + x2) // 2; d = z2 - z1 + 1
        def H(x, z):
            i = min(2, 3 * (z - z1) // d); q = max(0, 1 - (abs(x - cx) / (a - .7 * i)) ** 1.9); return (h * (1 - .2 * i)) * q ** .62
        front = lambda x, z: BEAT['pipe'](int(abs(x - cx))) if z - z1 < 2 else (z - z1) % 2 == 0
        s.swell(p, r, y, H, front, cut=1.5)
        for x in range(x1, x2 + 1):                                     # deep flutes
            if not front(x, z1) or x == c: top = [k for k in range(y, y + h + 2) if (x, k, z1) in p.b and p.b[x, k, z1] != AIR]; [p.set(x, k, z1, AIR) for k in top]
        s.slot(p, c, y, y + int(h) - 2, z1)

    def r_mind(s, p, r, y, n, big):
        """Lying ribs, slits of light."""
        x1, z1, x2, z2 = r; c = (x1 + x2) // 2
        if n == 1: s.body(p, r, y, (0, 0), 'band', 3)
        elif n == 2: t = s.drum(p, r, y, 1); s.body(p, (x1 + 3, z1 + 4, x2, z2), t, (0, 0), 'band', 3)
        elif n == 3: s.drum(p, r, y, 1); s.dome(p, r, y + 3, 3, 'band')
        elif n == 4: a, b = s.halves(r, 2, 3); t = s.drum(p, a, y, 3, 2, (2,)); s.dome(p, a, t, 2, 'band'); t = s.drum(p, b, y, 1, 2); s.dome(p, b, t, 3, 'band')
        else:
            t = s.drum(p, big, y, 3, 3, (0, 2)); s.dome(p, big, t, 5, 'duo', 'z', e=2.6)
            if x2 - x1 >= 8: s.eye(p, c, y + 4, big[1], min(5, (x2 - x1) // 2 - 3), 3 if x2 - x1 > 11 else 2, 1 if big[1] else 0)

    def r_war(s, p, r, y, n, big):
        """The wall of the arena as a crown."""
        x1, z1, x2, z2 = r; c = (x1 + x2) // 2
        if n == 1: s.crown(p, r, y, 1.5, step=0)
        elif n == 2: s.crown(p, r, y, 2, 2)
        elif n == 3: s.crown(p, r, y, 3, 1, step=2); s.dome(p, (x1 + 1, z1 + 1, x2 - 1, z2 - 1), y, 2)
        elif n == 4: s.crown(p, r, y, 3, 5); s.dome(p, (x1 + 1, z1 + 1, x2 - 1, z2 - 1), y, 4)
        else:
            s.dome(p, (x1 + 1, z1 + 1, x2 - 1, z2 - 1), y, 9, 'tooth'); s.crown(p, big, y, 6, 5, 2, 2)
            if x2 - x1 > 5: s.eye(p, c, y + 3, big[1], 2, 1, 1 if big[1] else 0)

    # ------------------------------------------------------------ shared pieces called by Town
    def slope(s, p, r, y, h, side='north', skin='louvre'): s.dome(p, r, y, h + 1, 'pipe' if skin == 'slab' else 'duo')
    def shade(s, p, x1, z1, x2, z2, y, cloth=None):
        """Ribbed canopy: slabs and gaps on four posts."""
        for x in (x1, x2):
            for z in (z1, z2): p.fill(x, 2, z, x, y - 1, z, s.WOOD + '_fence')
        for z in range(z1, z2 + 1): p.fill(x1, y, z, x2, y, z, f'{s.RIB}_slab[type={"top" if (z - z1) % 2 else "bottom"},waterlogged=false]')
    def y_stalls(s, p, a, b, z1, z2, n):
        super().y_stalls(p, a, b, z1, z2, n)
        for (x, y, z), q in list(p.b.items()):                          # the long shed takes the ribs of the hall
            if q == s.WALL and a <= x <= a + 5 and z1 <= z <= z2 and y in (2, 3, 4, 5) and (x == a or y == 5) and (z2 - z) % 2 == 0: p.b[x, y, z] = s.RIB; y == 5 and p.set(x, 6, z, s.st(s.STAIR2, 'east' if x == a else 'west') if x in (a, a + 5) else s.RIB)
    def y_flanks(s, p, a, b, z1, z2, n):
        """Swollen side pods clasping the great halls."""
        if n < 2: return
        for x1, x2 in ((0, 4), (p.sx - 5, p.sx - 1)):
            r = (x1, z1 + 6, x2, z2 - 2 if n > 3 else z2 - 6); s.body(p, r, 2, (0,) * (n - 1), 'duo', 1); s.vault(p, r, 1 + n, 2 + n // 2, 'duo')

    # ------------------------------------------------------------ dwellings and builder
    def residence(s, n):
        p = s.Plan('home', 'fundamentals/residence', 'blockhutcitizen', 13, 13, (9, 2, 9)); p.fill(0, 1, 0, 12, 1, 12, s.PAVE)
        s.hall(p, (0, 1, 12, 12), n, 'home', True, ['bed craft furnace barrel', 'bed', 'bed', '^bed', '^bed']); p.finish(); return s.close(p)

    def builder(s, n):
        p = s.Plan('builder', 'fundamentals/builder', 'blockhutbuilder', 15, 17, (11, 2, 14)); p.fill(0, 1, 0, 14, 1, 16, s.PAVE)
        s.hall(p, (0, 4, 14, 16), n, 'works', True, ['rack*2 craft cutter barrel', 'rack', 'rack ^barrel ^carto', 'rack', 'rack'])
        p.fill(1, 2, 0, 2, 2, 2, s.WOOD_LOG + '[axis=z]'); p.fill(12, 2, 0, 13, 2, 1, s.TRIM)
        if n >= 2: p.set(1, 3, 1, s.WOOD_LOG + '[axis=z]'); p.set(13, 3, 0, s.TRIM)
        p.finish(); return s.close(p)

    # ------------------------------------------------------------ war
    def shell(s, p, r, y, prof, beat, rad, room):
        """body() for thin walls: the grooves are painted black, never open."""
        s.body(p, r, y, prof, beat, rad, room)
        for i, v in enumerate(prof):
            for x in range(r[0], r[2] + 1):
                for z in range(r[1], r[3] + 1):
                    d = s.depth(r, x, z, rad)
                    if d >= v and (x, y + i, z) not in p.b: p.set(x, y + i, z, s.DARK)

    def knuckles(s, p, r, y, n, room, beat='pipe', rad=2, h=5):
        """Column of n swollen rings, a tight neck between two of them. Returns the first free layer."""
        for i in range(n):
            s.shell(p, r, y, (1,) + (0,) * (h - 2) + (1,), beat, rad, room); y += h
        return y

    def guardtower(s, n):
        """Column of knuckles: one more ring per level, the head swells and at last opens its eye."""
        p = s.Plan('guardtower', 'military/guardtower', 'blockhutguardtower', 9, 9, (5, 2, 5)); r = (0, 0, 8, 8); room = (2, 2, 6, 6); p.fill(0, 1, 0, 8, 1, 8, s.PAVE)
        if n < 3: top = s.knuckles(p, r, 2, 1 + n, room)
        else:
            y = s.knuckles(p, r, 2, 1, room, h=6); m = (0, 0, 0, 5, 9, 13)[n]
            s.shell(p, r, y, (1,) * m, 'pipe', 2, room); top = s.knuckles(p, r, y + m, 1 if n < 5 else 2, room, h=6)
        p.fill(2, 1, 2, 6, 1, 6, s.FLOOR); last = top - 1
        for y in range(7, last - 2, 5): p.fill(2, y, 2, 6, y, 6, s.PLANK); s.lantern(p, 3, y - 1, 4)
        p.fill(2, last, 2, 6, last, 6, s.WALL); s.lantern(p, 3, last - 1, 4)
        for y in range(9, last - 2, 5):
            for x in (3, 5): p.fill(x, y, 0, x, y + 1, 0, AIR); p.fill(x, y, 1, x, y + 1, 1, s.GLASS)
            for x, i in ((0, 1), (8, 7)): p.fill(x, y, 3, x, y + 1, 3, AIR); p.fill(i, y, 3, i, y + 1, 3, s.GLASS)
        s.portal(p, 4, 0, n, small=True); p.fill(4, 2, 1, 4, 3, 1, AIR); p.door(4, 2, 1, 'south', s.WOOD); p.fill(4, 2, 2, 4, 3, 2, AIR)
        if n == 1: s.dome(p, r, top, 2, 'pipe')
        elif n == 2: s.crown(p, r, top, 2, 1); s.dome(p, (1, 1, 7, 7), top, 2, 'pipe')
        elif n == 3: s.dome(p, r, top, 5, 'pipe')
        elif n == 4: s.vault(p, (0, 0, 8, 8), top, 4, 'pipe'); s.vault(p, (2, 2, 6, 8), top, 8, 'pipe')
        else: s.dome(p, r, top, 7, 'pipe', e=2.2)
        if n >= 4: s.eye(p, 4, top - 3 if n == 4 else top - 4, 0, 2, 1, 0, 'bars', 5); [p.set(x, y, 2, s.WALL) for x in range(2, 7) for y in range(top - 6, top - 1) if p.b.get((x, y, 2)) == s.GLOW]
        if n >= 3: p.fill(4, 11, 0, 4, 13, 1, s.WALL); p.fill(4, 11, 0, 4, 13, 0, AIR); p.banner(4, 13, 0, 'north', 'harkonnen')
        end = max(y for y in range(7, last - 2, 5)); p.fill(4, 2, 7, 4, end + 1, 7, s.WALL); p.ladder(4, 2, 6, end, 'north'); p.bed(6, 2, 3, 'north'); p.rack(2, 2, 5, 'east')
        p.finish(); return s.close(p)

    def barrackstower(s, n):
        p = s.Plan('barrackstower', 'military/barrackstower', 'blockhutbarrackstower', 7, 7, (4, 2, 5)); r = (0, 0, 6, 6); room = (1, 2, 5, 5); p.fill(0, 1, 0, 6, 1, 6, s.PAVE); h = 8 + 2 * n
        s.shell(p, r, 2, tuple(0 for i in range(h)), 'duo', 2, room); top = 1 + h; p.fill(1, 1, 2, 5, 1, 5, s.FLOOR)
        for y in range(6, top, 5):                                      # black joints between the rings
            for x in range(7):
                for z in range(7):
                    if s.depth(r, x, z, 2) == 0: p.set(x, y, z, s.DARK)
        p.fill(2, 2, 0, 4, 5, 1, s.RIM); p.fill(3, 2, 0, 3, 3, 0, AIR); p.door(3, 2, 1, 'south', s.WOOD); p.fill(3, 2, 2, 3, 3, 2, AIR)
        p.fill(1, 6, 2, 5, 6, 5, s.PLANK); p.ladder(3, 2, 5, 7, 'north')
        for x, y, z in [(1, 2, 4), (5, 7, 4), (1, 7, 4), (1, 7, 2), (5, 7, 2)][:n]: p.bed(x, y, z, 'south')
        for y in range(8, top - 1, 5): p.set(3, y, 0, AIR); p.set(3, y, 1, s.GLASS); p.set(0, y, 3, s.GLASS); p.set(6, y, 3, s.GLASS)
        s.lantern(p, 2, 5, 3); s.lantern(p, 2, top - 1, 3)
        if n == 1: s.dome(p, r, top + 1, 2, 'pipe')
        elif n == 2: s.crown(p, r, top + 1, 2); s.dome(p, (1, 1, 5, 5), top + 1, 2)
        elif n == 3: s.dome(p, r, top + 1, 4, 'duo')
        elif n == 4: s.vault(p, r, top + 1, 6, 'pipe', tail=.4)
        else: s.shell(p, r, top + 1, (1, 0, 0, 1), 'duo', 2, None); s.dome(p, r, top + 5, 5, 'duo')
        if n >= 3: s.set_flag(p, 3, 11, 0)
        p.finish(); return s.close(p)

    def set_flag(s, p, x, y, z): p.fill(x, y - 1, z + 1, x, y, z + 1, s.WALL); p.fill(x, y - 1, z, x, y, z, AIR); p.banner(x, y, z, 'north', 'harkonnen')

    def teeth(s, p, x1, z1, x2, z2, h, step=1):
        """Free-standing wall of rounded blocks, two thick; the black wall shows between them. The first of x or z is the outer face."""
        ns = abs(x2 - x1) > abs(z2 - z1); L = abs(x2 - x1 if ns else z2 - z1) + 1
        for i in range(L):
            q = i % 4; t = h + step * (i // 4 % 2)
            for k in (0, 1):
                x, z = (min(x1, x2) + i, (z1, z2)[k]) if ns else ((x1, x2)[k], min(z1, z2) + i)
                if q == 3: k and p.fill(x, 2, z, x, h, z, s.DARK); continue
                p.fill(x, 2, z, x, 1 + t, z, s.RIB); f = ('east' if ns else 'south') if q == 0 else ('west' if ns else 'north') if q == 2 else None
                p.set(x, 2 + t, z, s.st(s.STAIR2, f) if f else s.RIB)

    def barracks(s, n):
        """Parade ground inside a wall of teeth; the four corners stay free for the towers, which are huts of their own."""
        p = s.Plan('barracks', 'military/barracks', 'blockhutbarracks', 27, 27, (16, 2, 24)); p.fill(7, 1, 0, 19, 1, 26, s.PAVE); p.fill(0, 1, 7, 26, 1, 19, s.PAVE)
        s.hall(p, (7, 9, 19, 26), n, 'war', True, ['lectern barrel rack grind', 'rack target', 'books ^carto ^barrel', 'smith rack ^books', 'anvil ^rack'])
        corners = [(0, 0), (20, 0), (0, 20), (20, 20)]
        for x, z in corners:
            for q in [c for c in p.b if x <= c[0] < x + 7 and z <= c[2] < z + 7]: del p.b[q]
        for x, z in corners[:min(n, 4)]:
            c = (x + 4, 2, z + 5); p.childs.add(c); p.set(*c, 'minecolonies:blockhutbarrackstower[facing=north]')
            p.te[c] = {'id': [8, 'minecolonies:colonybuilding'], 'type': [8, 'minecolonies:barrackstower'], 'path': [8, 'military/barrackstower1.blueprint'], 'pack': [8, s.name], 'mirror': [1, 0], 'rotation': [1, 0], 'colony': [3, 0], 'version': [3, 0], 'inWarehouse': [1, 0]}
        h = 1 + min(n, 4)
        s.teeth(p, 0, 7, 1, 19, h); s.teeth(p, 26, 7, 25, 19, h); s.teeth(p, 7, 0, 10, 1, h, 0); s.teeth(p, 16, 0, 19, 1, h, 0)
        for x in range(8, 19): x % 2 and p.fill(x, 1, 2, x, 1, 7, s.SAND)      # lines of the parade ground
        if n >= 4: p.fill(10, 7, 0, 16, 8, 1, s.RIB); p.fill(11, 6, 0, 15, 6, 1, s.DARK); [p.set(x, 9, z, s.st(s.STAIR2, 'south' if z == 0 else 'north')) for x in range(10, 17) for z in (0, 1)]; p.fill(10, 2, 0, 10, 6, 1, s.RIB); p.fill(16, 2, 0, 16, 6, 1, s.RIB)
        for i in range(n): p.set(3 + (i % 2) * 2, 2, 9 + 3 * (i // 2), 'minecraft:hay_block[axis=y]'); p.set(3 + (i % 2) * 2, 3, 9 + 3 * (i // 2), 'minecraft:carved_pumpkin[facing=north]')
        if n >= 3: [(p.set(23, 2, z, s.TRIM), p.set(23, 3, z, 'minecraft:target[power=0]')) for z in (9, 13, 17)]
        p.finish(); return s.close(p)

    def combatacademy(s, n):
        """The triangular arena with rounded corners: pale sand, a wall of teeth, stands swelling towards the back, the box of the Baron on the hall."""
        p = s.Plan('combatacademy', 'military/combatacademy', 'blockhutcombatacademy', 35, 33, (20, 2, 30)); p.fill(0, 1, 0, 34, 1, 32, s.PAVE); r = (10, 20, 24, 32); m = 17
        A = ((m, 6), (m - 8, 15.5), (m + 8, 15.5)); R = 3.4
        def dist(x, z):
            """Signed distance to the edge of the sand."""
            best, inside = 99, True
            for (a, b), (c, d) in zip(A, A[1:] + A[:1]):
                ex, ez = c - a, d - b; t = max(0, min(1, ((x - a) * ex + (z - b) * ez) / (ex * ex + ez * ez))); best = min(best, ((x - a - t * ex) ** 2 + (z - b - t * ez) ** 2) ** .5)
                if ex * (z - b) - ez * (x - a) > 0: inside = False
            return (-best if inside else best) - R
        import math
        wall = (2, 2.5, 3, 3, 3)[n - 1]; rows = (1.2, 1.2, 2.6, 4, 5.6)[n - 1]; H = {}
        for x in range(35):
            for z in range(20):
                d = dist(x, z)
                if d < 0: p.set(x, 1, z, s.SAND); continue
                if d >= rows: continue
                i = int(math.atan2(z - 12.5, x - m) * 15 / math.pi + 60); tooth = i % 2 or d >= 1.2; back = .35 + .65 * min(1, z / 14)
                outer = d > rows - 1.1 and d >= 1.2; tooth = i % 2 if outer else tooth
                H[x, z] = ((wall + (n >= 2 and i % 4 == 1) if d < 1.2 else wall + (d - .4) * (1.1, 1.1, 1.1, 1.5, 1.7)[n - 1] * back), tooth, d)
        for (x, z), (h, tooth, d) in H.items():
            h = max(1, round(2 * h) / 2); f = int(h); b = (s.RIB if tooth else s.DARK) if d < 1.2 else s.GROOVE if not tooth or int(d) % 2 == 0 and d < rows - 1.1 else s.RIB; p.fill(x, 2, z, x, 1 + f, z, b)
            if d >= 1.2 and d > rows - 1.1: p.set(x, 1 + f, z, s.RIB); b = s.RIB
            if h > f and b != s.DARK: p.set(x, 2 + f, z, f'{b}_slab[type=bottom,waterlogged=false]')
        s.hall(p, r, n, 'war', True, ['bed barrel grind', 'bed dummy', 'bed ^smith ^barrel', 'bed rack ^dummy', 'bed ^anvil'])
        for z in range(0, 19):                                          # ways in: from the street and from the hall
            if dist(m, z) < 0: continue
            p.fill(m - 1, 2, z, m + 1, 4, z, AIR); front = z < 9
            if (m, z) in H and front:
                for x in (m - 2, m + 2): p.fill(x, 2, z, x, 5, z, s.RIM)
                p.fill(m - 2, 5, z, m + 2, 5, z, s.RIM); p.set(m - 2, 6, z, s.st(s.RIM_STAIR, 'east')); p.set(m + 2, 6, z, s.st(s.RIM_STAIR, 'west')); p.fill(m - 1, 6, z, m + 1, 6, z, s.RIM)
            p.fill(m - 1, 1, z, m + 1, 1, z, s.SAND)
        for x, z in [(m - 3, 15), (m + 3, 15), (m - 7, 16), (m + 7, 16), (m, 11)][:n]: p.set(x, 2, z, 'minecraft:hay_block[axis=y]'); p.set(x, 3, z, 'minecraft:carved_pumpkin[facing=north]')
        p.finish(); return s.close(p)

    def gatehouse(s, n):
        """Two columns of knuckles, a swollen bridge over the passage."""
        p = s.Plan('gatehouse', 'military/gatehouse', 'blockhutgatehouse', 19, 9, (15, 2, 6)); p.fill(0, 1, 0, 18, 1, 8, s.PAVE); m = 1 + n
        for x1, x2 in ((0, 6), (12, 18)):
            r = (x1, 0, x2, 8); room = (x1 + 2, 2, x2 - 2, 6); s.shell(p, r, 2, (0,) * 6 + (1,), 'duo', 2, room); y = s.knuckles(p, r, 9, m - 1, room, 'duo', 2, 6); p.fill(x1 + 2, 1, 2, x2 - 2, 1, 6, s.FLOOR); c = (x1 + x2) // 2
            p.fill(x1 + 2, y - 1, 2, x2 - 2, y - 1, 6, s.WALL)
            if n == 1: s.dome(p, r, y, 3, 'pipe')
            elif n == 2: s.crown(p, r, y, 3); s.dome(p, (x1 + 1, 1, x2 - 1, 7), y, 4)
            else: s.dome(p, r, y, 9, 'duo', e=2.2); s.eye(p, c, y - 3, 0, 1, 1, 0, 'bars', 9); p.fill(x1 + 2, y - 6, 2, x2 - 2, y - 2, 2, s.WALL)
            for q in (4, 11): p.set(c, q, 0, AIR); p.fill(c, q, 1, c, q + 1, 1, s.GLASS); p.set(c, q + 1, 0, AIR)
            if n >= 2: s.set_flag(p, c, 8, 0)
            s.lantern(p, c, 7, 4); s.lantern(p, c, y - 2, 4)
        p.fill(7, 7, 1, 11, 8, 7, s.RIB); p.fill(7, 7, 1, 11, 7, 1, s.DARK); p.fill(7, 9, 2, 11, 10, 6, AIR)
        for z in (1, 7): p.fill(7, 9, z, 11, 9, z, s.FENCE)
        for x, i, f, z in ((6, 5, 'west', 4), (12, 13, 'east', 4)): [p.fill(min(x, i), y, z, max(x, i), y + 1, z, AIR) for y in (2, 9)]; p.set(x, 8, z, s.WALL); p.set(i, 8, z, s.WALL); p.door(x, 2, z, f, s.WOOD)
        for x in (4, 14): p.fill(x - 2, 8, 2, x + 2, 8, 6, s.PLANK)
        p.fill(3, 2, 7, 3, 9, 7, s.WALL); p.ladder(3, 2, 6, 9, 'north'); p.bed(2, 2, 3, 'south'); p.bed(16, 2, 3, 'south'); p.rack(14, 2, 2, 'south')
        if n == 3:                                                      # ribs over the walk
            for z in (1, 7): [p.fill(x, 9, z, x, 12, z, s.RIB) for x in (7, 9, 11)]
            for x in (7, 9, 11): p.fill(x, 13, 2, x, 13, 6, s.RIB); p.set(x, 13, 1, s.st(s.STAIR2, 'south')); p.set(x, 13, 7, s.st(s.STAIR2, 'north'))
        for z in (3, 5): p.fill(7, 2, z, 7, 6, z, s.WALL); p.fill(11, 2, z, 11, 6, z, s.WALL)
        p.fill(8, 5, 4, 10, 6, 4, s.WOOD + '_fence'); p.fill(8, 2, 4, 10, 2, 4, f'{s.WOOD}_fence_gate[facing=north,in_wall=false,open=false,powered=false]')
        p.fill(7, 2, 4, 7, 3, 4, AIR); p.fill(11, 2, 4, 11, 3, 4, AIR); p.tag(9, 1, 4, 'gate')
        for x in (8, 10): p.tag(x, 1, 2, 'knight'); p.tag(x, 8, 3, 'archer')
        p.finish(); return s.close(p)

    def mysticalsite(s, n):
        """Ribcage over a black basin: one more pair of ribs per level, they close overhead at level 3, then the slot of light grows at the end of the nave."""
        p = s.Plan('mysticalsite', 'mystic/mysticalsite', 'blockhutmysticalsite', 21, 21, (13, 2, 15)); p.fill(0, 1, 0, 20, 1, 20, s.PAVE)
        p.fill(7, 1, 6, 13, 1, 12, s.DARK); p.fill(8, 1, 7, 12, 1, 11, 'minecraft:water[level=0]'); top = 6 + 2 * n; gap = (6, 4, 0, 0, 0)[n - 1]
        for i in range(n):
            z = 14 - 3 * i if i < 5 else 0; h = top - i * (n > 3); out = {}
            for x in range(1, 20):
                u = abs(x - 10) / 9.3
                if abs(x - 10) < gap: continue
                hi = h * (1 - u ** 2.6) ** (1 / 2.6); v = abs(x - 10) / 7.4; lo = (h - 2) * (1 - v ** 2.6) ** (1 / 2.6) if v < 1 else 0
                for y in range(int(lo), max(int(lo) + 1, round(hi))): p.set(x, 2 + y, z, s.RIB); p.set(x, 2 + y, z + 1, s.GROOVE) if y > lo + .5 or lo == 0 else None
                p.set(x, 2 + max(int(lo) + 1, round(hi)), z, s.st(s.STAIR2, 'east' if x < 10 else 'west') if x != 10 else s.RIB)
        r = (5, 17, 15, 20); H = lambda x, z: (top + 1) * max(0, 1 - (abs(x - 10) / 5.6) ** 2.2) ** .6
        s.swell(p, r, 2, H, lambda x, z: (x - 10) % 2 == 0, cut=1.5); s.slot(p, 10, 3, top - 1, 17)
        if n >= 5: [s.slot(p, x, 3, top - 5, 17) for x in (8, 12)]
        for i, (x, z) in enumerate([(5, 7), (15, 7), (5, 9), (15, 9), (5, 11), (15, 11), (8, 13), (10, 13), (6, 13), (4, 5)][:2 * n]):
            p.set(x, 2, z, f"{s.CHAIR}[facing={'west' if x < 8 else 'east'},half=bottom,shape=straight,waterlogged=false]"); p.tag(x, 2, z, 'sit')
        for x in (7, 13): p.set(x, 2, 5, s.TRIM); s.lantern(p, x, 3, 5, False)
        p.finish(); return s.close(p)

    # ------------------------------------------------------------ last pass
    def close(s, p):
        """Same work as Town.close with the blocks of the House: joins the low walls, fences and hollow masses."""
        full = {s.GROOVE, s.RIM, s.WALL, s.FOOT, s.RIB, s.TRIM, s.DARK, s.PAVE, s.FLOOR, s.PLANK, SOLID}; g = lambda x, y, z: p.b.get((x, y, z), SUB); out = {}; void = (AIR, SUB)
        if p.pens:                                                      # the swollen foot leaves a gap where the fence meets the wall
            for z in range(p.rect[1], p.rect[3] + 1):
                if g(p.rect[0], 2, z) in void: p.b[p.rect[0], 2, z] = s.DARK
        for c in [c for c, b in p.b.items() if b == s.GLOW and c[1] > 1 and any(g(c[0] + i, c[1] + j, c[2] + k) in void for i, j, k in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, 0, 1), (0, 0, -1)))]: p.b[c] = s.DARK
        hard = lambda b: b in full or b.startswith((s.WOOD_LOG, 'minecraft:cobblestone')) or b.endswith('_wool')
        for (x, y, z), b in p.b.items():
            name = b.split('[')[0]
            if b in (s.WALL, s.FOOT, s.TRIM, s.DARK, s.RIB, s.RIM, s.GROOVE) and y > 1 and all(g(x + i, y + j, z + k) in full for i, j, k in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))): out[x, y, z] = AIR
            wall, fence = name == s.FENCE, name.endswith('_fence')
            if not wall and not fence: continue
            near = {}
            for d, (i, k) in DIR.items():
                q = g(x + i, y, z + k); m = q.split('[')[0]; gate = '_fence_gate' in m and (re.search(r'facing=(\w+)', q)[1] in ('north', 'south')) == (i != 0)
                near[d] = hard(q) or gate or (m == s.FENCE if wall else m.endswith('_fence'))
            if fence: out[x, y, z] = name + '[' + ','.join(f'{d}={str(near[d]).lower()}' for d in sorted(near)) + ',waterlogged=false]'
            else:
                line = near['north'] == near['south'] != near['east'] == near['west']; up = not line or not re.search('air$|substitution$', g(x, y + 1, z))
                out[x, y, z] = name + '[' + ','.join(f"{d}={'low' if near[d] else 'none'}" for d in sorted(near)) + f',up={str(bool(up)).lower()},waterlogged=false]'
        p.b.update(out); return p


Harkonnen.HUTS = [(Harkonnen.builder, 5), (Harkonnen.residence, 5), (Harkonnen.guardtower, 5)] + [(getattr(Harkonnen, f.__name__), n) if f.__name__ == 'combatacademy' else (f, n) for f, n in huts(Harkonnen)]
STYLES = (Harkonnen,)
