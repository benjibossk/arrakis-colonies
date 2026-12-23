"""Fremen, sietch on Arrakis: nobody builds, everybody digs. A hut is a rock of the desert (lobes of eroded stone, strata, sand at the foot) with a
cave inside: narrow crack, vaulted hall, shaft of light over a basin, lit niches, oval holes. The rock is drawn last, around what the cave needs."""
import math, re, zlib
import colony_styles as cs
import colony_huts as ch
from colony_huts import AIR, SUB, SOLID, DIR, OPP, Room

SIX = ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))
SAND, PALE, LIGHT, MID, BROWN, RED = 'minecraft:sand', 'minecraft:smooth_sandstone', 'dunemm:rocksand', 'minecraft:packed_mud', 'minecraft:dripstone_block', 'minecraft:terracotta'
# strata, from the ground up: the same heights everywhere, so that the rocks of a sietch read as one ridge
BANDS = [LIGHT, MID, LIGHT, LIGHT, LIGHT, BROWN, LIGHT, LIGHT, LIGHT, MID, LIGHT, LIGHT, LIGHT, LIGHT, RED, LIGHT, LIGHT, LIGHT, MID, LIGHT, LIGHT, BROWN, LIGHT, LIGHT]
STAIRS = {LIGHT: 'dunemm:rocksand_stair', PALE: 'minecraft:smooth_sandstone_stairs', 'minecraft:cut_sandstone': 'minecraft:sandstone_stairs'}
CARVED = [LIGHT, PALE, LIGHT, LIGHT, MID, PALE]      # scraped walls, row by row
ROCK = {LIGHT, MID, BROWN, RED, PALE, 'minecraft:cut_sandstone', 'minecraft:brown_terracotta'}
LAMP, CANDLE = 'minecraft:lantern[hanging=false,waterlogged=false]', 'minecraft:candle[candles=3,lit=true,waterlogged=false]'
LOUVRE = 'minecraft:waxed_exposed_cut_copper_slab[type=bottom,waterlogged=false]'
CLOTH = {'minecraft:green_wool': 'minecraft:orange_wool', 'minecraft:black_wool': 'minecraft:brown_wool', 'minecraft:green_carpet': 'minecraft:orange_carpet'}


_h = {}
def rnd(*k):
    """Repeatable number in 0..1 for a tuple of integers."""
    v = _h.get(k)
    if v is None:
        q = 2166136261
        for i in k: q = ((q ^ (i & 0xffffffff)) * 16777619) & 0xffffffff; q ^= q >> 13
        v = _h[k] = ((q * 2654435761 & 0xffffffff) >> 8) / 16777215
    return v


def noise(x, y, z, seed):
    """Smooth value noise, -1..1."""
    i, j, k = math.floor(x), math.floor(y), math.floor(z); f = [t * t * (3 - 2 * t) for t in (x - i, y - j, z - k)]; out = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): out += rnd(i + a, j + b, k + c, seed) * (f[0] if a else 1 - f[0]) * (f[1] if b else 1 - f[1]) * (f[2] if c else 1 - f[2])
    return out * 2 - 1


# outline of a lobe: share of its radius left at the height t (0 foot, 1 top)
PROF = {
    'dome': lambda t: math.sqrt(max(0, 1 - t * t)), 'cone': lambda t: 1.02 - .84 * t, 'mesa': lambda t: 1 - .1 * t - (.25 if t > .93 else 0), 'horn': lambda t: 1 - .72 * t ** .8,
    'fin': lambda t: 1 - .3 * t * t - (.3 if t > .92 else 0), 'cap': lambda t: .95 - .42 * t if t < .62 else (1.04 if t < .9 else .82), 'hoodoo': lambda t: .98 - .75 * t if t < .7 else (.62 if t < .88 else .42),
}


class Fremen(ch.Town, cs.Atreides):
    """Sietch: outside a rock, inside a carved hall."""
    id, name = 'fremen_sietch', 'Fremen - Sietch'
    desc = 'Fremen sietch on Arrakis: caves dug in natural rocks. A crack for a door, oval holes, a wind trap; inside, carved halls, shafts of light, lit niches and water.'
    WALL, FOOT, TRIM, DARK, STAIR = LIGHT, MID, 'minecraft:cut_sandstone', 'minecraft:brown_terracotta', 'dunemm:rocksand_stair'
    PAVE, FLOOR, GLASS, WOOD, PLANK, WOOD_LOG = 'minecraft:sandstone', 'minecraft:packed_mud', 'minecraft:brown_stained_glass_pane', 'dunemm:mesquite', 'dunemm:mesquite_planks', 'dunemm:mesquite_log'
    LANTERN, FENCE, RUG, HOUSES = 'minecraft:lantern', 'minecraft:sandstone_wall', 'minecraft:red_carpet', ('fremen',)
    fits = {}

    # ------------------------------------------------------------ the cave
    def cave(s, p):
        if not hasattr(p, 'inn'): p.inn, p.hole, p.lobes, p.cuts, p.niches, p.wins, p.keepout, p.trap = set(), set(), [], [], [], [], set(), None; p.seed = zlib.crc32(p.path.encode()) & 0xffff
        return p

    def hall(s, p, r, n, roof, upper=True, kits=(), step=3):
        s.cave(p); p.plot = r; key = (p.path, r); w0 = r[2] - r[0] + 1
        if key not in s.fits:                                          # the tightest cave that takes the furniture of level 5: thick walls, basin, short gallery
            top = max(len(kits), 1); d = r[3] - r[1] + 1; w = r[2] - r[0] + 1
            for o in [(sw, sf, u, b) for b in ((2, 1, 0) if w >= 19 else (1, 0) if w >= 15 else (0,)) for sw in (1, 0) for sf in (1, 0) for u in ((.52, .42, .3) if upper else (0,))]:
                q = s.cave(cs.Plan(p.hut, p.path, p.block, p.sx, p.sz, p.anchor)); s.fits[key] = o
                try: s.dig(q, r, top, upper, kits, o, 0); break
                except AssertionError: continue
            else: raise AssertionError((p.path, 'no cave takes this furniture'))
        o = s.fits[key]; keep = dict(p.b), dict(p.te), {k: list(v) for k, v in p.tags.items()}, p.beds, p.racks
        gap = max(0, 4 - n); wide = 0 if w0 < 13 or p.hut == 'warehouse' else 1 if w0 < 19 else 2; west = p.anchor[0] > (r[0] + r[2]) / 2
        for ex, sd in sorted({(e, min(gap * wide, g)) for e in range(gap + 1) for g in range(0, gap * wide + 1)}, key=lambda q: -q[0] - q[1]):
            q = (r[0] + sd * west, r[1], r[2] - sd * (not west), r[3])         # young caves are small: they grow forwards and sideways over the plot
            try: s.dig(p, q, n, upper, kits, o, ex); break
            except AssertionError:
                if not ex + sd: raise
                p.b, p.te, p.tags, p.beds, p.racks = dict(keep[0]), dict(keep[1]), {k: list(v) for k, v in keep[2].items()}, keep[3], keep[4]
        s.shape(p, (q[0], q[1] + ex, q[2], q[3]), n, roof, upper)

    def dig(s, p, r, n, upper, kits, o, ex):
        sw, sf, u, pool = o; x1, z1, x2, z2 = r; w, d = x2 - x1 + 1, z2 - z1 + 1; c = (x1 + x2) // 2; p.inn, p.hole, p.niches, p.wins = set(), set(), [], []
        a1, b1, a2, b2 = room = (x1 + 2 + sw, z1 + 2 + sf + ex, x2 - 2 - sw, z2 - 2); assert b2 - b1 >= 5 and a2 - a1 >= 5
        ax, _, az = p.anchor; keep = {(c, b1), (c, b1 + 1), (ax, az), (ax, az - 1)}; q = 2 + (w // 5 if w >= 17 else 1); ux1, ux2 = x1 + q, x2 - q; lx = ux2 - 1; uz = z1 + max(4, round(d * u))
        if upper: keep |= {(lx, b2), (lx, b2 - 1)}
        if w >= 19: keep |= {(x, z) for x in (c - 1, c, c + 1) for z in range(b1, b2 - 1)}
        front = uz - 2 if upper else b2; zc = (z1 + 2 + sf + front + 1) // 2; rad = 0 if w < 11 else 1 if w < 17 else 2 if w < 23 else 3
        if upper: rad = min(rad, max(0, (front - z1 - 2 - sf) // 2))
        p.fill(a1, 2, b1, a2, 6, b2, AIR); ground = Room(s, p, room, 2, keep)
        if pool:                                                       # the basin stays free from level 1, the water comes with level 3
            wet = {(c + i, zc + k) for i in range(-pool, pool + 1) for k in range(-pool, pool + 1) if abs(i) + abs(k) <= (pool if pool == 1 else 3)}; assert min(z for _, z in wet) > b1 or ex
            ground.used |= wet; ground.keep |= {(x + i, z + k) for x, z in wet for i, k in DIR.values()}
        pillars = [(x, z) for x in (a1 + 4, a2 - 4) for z in range(b2 - 4, b1 + 2, -5)] if w >= 19 else []
        ground.used |= set(pillars); above = None
        if upper and n >= 3:
            above = Room(s, p, (ux1, uz, ux2, b2), 8, {(lx, b2), (lx, b2 - 1)}); assert b2 - uz >= 3
            p.fill(ux1, 8, uz, ux2, 12, b2, AIR)
        for kit in kits[:n]:
            ground.kit(' '.join(k for k in kit.split() if k[0] != '^'))
            if above: above.kit(' '.join(k[1:] for k in kit.split() if k[0] == '^'))
        # vaults: low along the walls, higher in stepped squares towards the middle
        edge = lambda x, z, q: min(x - q[0], q[2] - x, z - q[1], q[3] - z); dome = (0, 5, 6, 8, 9, 10)[n]
        def top(x, z):
            e = edge(x, z, room)
            if above and z >= uz - 1: return min(6, 4 + e)
            t = min(dome, 4 + 2 * ((e + 1) // 2)); return t - (e > 1 and t > 6 and (x - c) % 4 == 2)
        for x in range(a1, a2 + 1):
            for z in range(b1, b2 + 1):
                e = (x in (a1, a2)) + (z in (b1, b2)); lone = (x, z) not in ground.used and (x, z) not in ground.keep
                if lone and (e == 2 or e == 1 and rnd(x, z, p.seed) < .3 and min(abs(x - a1), abs(x - a2)) < 3 and min(abs(z - b1), abs(z - b2)) < 3):
                    for y in range(2, 7): p.b.pop((x, y, z), None)
                    continue
                t = top(x, z)
                for y in range(2, 13):
                    if y <= t: p.b.setdefault((x, y, z), AIR); p.inn.add((x, y, z))
                    elif y < 7 and p.b.get((x, y, z)) == AIR: del p.b[(x, y, z)]
                p.set(x, 1, z, s.TRIM if n >= 2 and w >= 13 and round(math.hypot(x - c, z - zc)) % 4 == 3 else s.FLOOR)      # rings scraped round the water
        for x, z in pillars:                                           # thick turned pillars: they widen under the vault
            t = top(x, z)
            for y in range(2, t + 1): p.set(x, y, z, s.TRIM if y in (2, 4) else PALE)
            for i, k in DIR.values():
                if (x + i, t, z + k) in p.inn: p.b[(x + i, t, z + k)] = f"{STAIRS[PALE]}[facing={next(f for f, v in DIR.items() if v == (-i, -k))},half=top,shape=straight,waterlogged=false]"
        if above:
            q2 = above.r
            for x in range(ux1, ux2 + 1):
                for z in range(uz, b2 + 1):
                    t = min(12, 10 + edge(x, z, q2)); p.set(x, 7, z, s.FLOOR)
                    for y in range(8, 13):
                        if y <= t: p.inn.add((x, y, z))
                        else: p.b.pop((x, y, z), None)
            p.ladder(lx, 2, b2, 8, 'north')
            for y in range(2, 9): p.inn.add((lx, y, b2))
            for x in range(ux1 + 1, ux2, 3): p.wins.append((x, 9, uz, 'north', 2))
            for z in range(uz + 1, b2, 3): p.wins += [(ux1, 9, z, 'west', 2), (ux2, 9, z, 'east', 2)]
            s.lantern(p, (ux1 + ux2) // 2, min(12, 10 + edge((ux1 + ux2) // 2, (uz + b2) // 2, q2)), (uz + b2) // 2)
        # shaft of light, basin under it
        sh = 0 if n < 2 else min(rad, n - 2)
        p.shaft = [(c + i, zc + k) for i in range(-sh, sh + 1) for k in range(-sh, sh + 1) if i * i + k * k <= sh * sh + 1] if n >= 2 and rad else []
        for x, z in p.shaft: p.hole |= {(x, y, z) for y in range(top(x, z) if edge(x, z, room) >= 0 else 5, 60)}
        if pool and n >= 3:
            for x, z in wet: p.set(x, 0, z, SOLID); p.set(x, 1, z, 'minecraft:water[level=0]')
            for x, z in {(x + i, z + k) for x, z in wet for i in (-1, 0, 1) for k in (-1, 0, 1)} - wet: p.set(x, 1, z, s.TRIM)
        # lamps, niches, hangings, rugs
        free = lambda x, y, z: p.b.get((x, y, z)) == AIR
        for x in range(a1 + 2, a2 - 1, 4):
            for z in range(b1 + 2, b2 - 1, 4):
                if (x, z) not in p.shaft and free(x, top(x, z), z): s.lantern(p, x, top(x, z), z)
        for f, line in (('west', [(a1, z) for z in range(b1 + 1, b2)]), ('east', [(a2, z) for z in range(b1 + 1, b2)]), ('south', [(x, b2) for x in range(a1 + 1, a2)])):
            for i, (x, z) in enumerate(line):
                if not free(x, 4, z): continue
                m = i % 6
                if m == 1: p.wins.append((x, 4, z, f, 1))
                elif m == 4 and n >= 3 and roof_cloth(p) and free(x, 3, z): p.banner(x, 4, z, OPP[f], 'fremen')
                elif m in (0, 3) or n >= 4 and m in (2, 5): p.niches.append((x, 4, z, f))
        for z in range(b1, b2):
            if n < 2 or not free(c, 2, z) or pool and (c, z) in wet: continue
            p.set(c, 2, z, s.RUG)
            if w >= 15: [p.set(x, 2, z, ('minecraft:orange_carpet', 'minecraft:brown_carpet')[z % 2]) for x in (c - 1, c + 1) if free(x, 2, z) and not (pool and (x, z) in wet)]
        # the crack: one block wide at the door, leaning, opening towards the street
        zd = b1 - 1; p.door(c, 2, zd, 'south', s.WOOD); p.set(c, 1, zd, s.FLOOR); p.inn |= {(c, 2, zd), (c, 3, zd)}; lean = 1 if p.seed & 1 else -1
        for z in range(0, zd):
            out = zd - z; h = 4 + min(4, out)
            for y in range(2, h + 1): p.hole.add((c + (lean if y > 5 else 0), y, z))
            if out > 2: p.hole |= {(c + lean, y, z) for y in (3, 4, 5)}
            if z < z1 + ex or out > 3: p.hole |= {(c + i, y, z) for i in (-1, 1) for y in range(2, 5)}
            for i in (-1, 0, 1): p.set(c + i, 1, z, s.PAVE)
        p.front = (c, zd)

    # ------------------------------------------------------------ the rock
    def lobe(s, p, x, z, rx, rz, h, prof='dome', ang=0., tilt=(0, 0)): p.lobes.append((x, z, rx, rz, h, PROF[prof], math.cos(ang), math.sin(ang), tilt))

    def shape(s, p, r, n, roof, upper):
        """Rocks of a family. The base covers the cave; the lobes on top give each level its own outline."""
        x1, z1, x2, z2 = r; w, d = x2 - x1 + 1, z2 - z1 + 1; m = -1 if p.seed & 2 else 1; big = 3 if w >= 19 else 0
        X = lambda u: (x1 + x2) / 2 + m * (u - .5) * w; Z = lambda v: z1 + v * d; L = lambda u, v, a, b, h, prof='dome', ang=0., tilt=(0, 0): s.lobe(p, X(u), Z(v), a * w, b * d, h, prof, ang * m, (tilt[0] * m, tilt[1]))
        H = ((7, 9, 13, 14.5, 16) if upper else (7, 9, 11, 12.5, 14))[n - 1] + big * (n > 2); p.base = (r, (7, 7, 9, 10, 11)[n - 1])
        getattr(s, 'r_' + roof)(p, L, H, n); p.trap = (m, H) if n >= 2 else None

    def spurs(s, p, L, H, n):
        """Feet of the rock running down to the street on both sides of the crack."""
        if n >= 2: L(.1, .02, .2, .34, H * .45, 'dome', .2)
        if n >= 3: L(.92, .0, .22, .3, H * .6, 'cone', -.2)
        if n >= 5: L(.08, -.05, .2, .3, H * .75, 'horn')

    def r_home(s, p, L, H, n):                                         # hoodoos crowded together
        L(.5, .6, .56, .5, H * (1 if n == 1 else .72))
        if n >= 2: L(.28, .62, .3, .36, H, 'cone')
        if n >= 3: L(.74, .7, .3, .34, H * .86, 'cone')
        if n >= 4: L(.5, .84, .26, .24, H * 1.12, 'hoodoo')
        if n >= 5: L(.24, .3, .24, .3, H * .84, 'hoodoo'); L(.8, .38, .22, .28, H * .7, 'cone')
        s.spurs(p, L, H * .9, n)

    def r_works(s, p, L, H, n):                                        # upright fins, smoke in the clefts
        L(.5, .6, .56, .5, H * (.95 if n == 1 else .72), 'mesa' if n == 1 else 'dome')
        if n >= 2: L(.26, .55, .19, .6, H, 'fin', .16)
        if n >= 3: L(.76, .6, .17, .56, H * .84, 'fin', -.1)
        if n >= 4: L(.52, .74, .15, .4, H * 1.16, 'fin', .05)
        if n >= 5: L(.95, .4, .14, .6, H * .66, 'fin', -.06); L(.04, .35, .13, .62, H * .74, 'fin', .1)
        s.spurs(p, L, H * .7, min(n, 4)); p.smoke = [(.4, .8), (.62, .86)][:n // 2]

    def r_store(s, p, L, H, n):                                        # table mountains under a hard cap
        L(.5, .55, .58, .54, H * (.8, .8, .66, .6, .62)[n - 1], 'mesa')
        if n == 2: L(.36, .66, .36, .36, H * 1.1, 'mesa')
        if n == 3: L(.6, .66, .42, .38, H, 'mesa')
        if n >= 4: L(.55, .64, .46, .42, H * 1.08, 'cap')
        if n >= 5: L(.2, .42, .3, .4, H * .84, 'cap')
        s.spurs(p, L, H * .7, n - 1)

    def r_farm(s, p, L, H, n):                                         # tilted beds
        t = (0, .3, .45, .5, .55)[n - 1]; L(.5, .56, .58, .54, H * (.95 if n < 2 else .98), 'dome' if n < 2 else 'mesa', 0, (t, 0))
        if n >= 4: L(.8, .7, .22, .34, H * 1.14, 'fin', -.2)
        if n >= 5: L(.12, .7, .24, .3, H * .8, 'hoodoo')
        s.spurs(p, L, H * .8, n)

    def r_civic(s, p, L, H, n):                                        # the great rock: crown of peaks round the shaft
        L(.5, .56, .58, .54, H * (.95, .8, .74, .7, .72)[n - 1], 'mesa')
        if n >= 2: L(.24, .72, .3, .36, H * 1.05, 'dome')
        if n >= 3: L(.72, .76, .34, .32, H * 1.12, 'mesa')
        if n >= 4: L(.5, .92, .24, .2, H * 1.3, 'horn'); L(.1, .5, .2, .3, H, 'cone')
        if n >= 5: L(.9, .44, .18, .3, H * 1.05, 'cone'); L(.27, .82, .22, .26, H * 1.42, 'horn'); L(.76, .86, .2, .24, H * 1.24, 'hoodoo')
        s.spurs(p, L, H * .8, n)

    def r_mind(s, p, L, H, n):                                         # fallen-in crater, its rim climbing round the hole
        L(.5, .56, .57, .54, H * (.95, .85, .64, .62, .6)[n - 1], 'dome' if n < 2 else 'mesa')
        rim = [(.16, .5), (.2, .84), (.5, .95), (.82, .84), (.9, .5), (.8, .2)][:(0, 2, 3, 4, 6)[n - 1]]
        for i, (u, v) in enumerate(rim): L(u, v, .25, .25, H * (1.25 - .11 * i), 'horn' if i % 2 else 'cone')
        if n >= 3: p.cuts.append((*p.lobes[0][:2], H * 1.02, .26, H * .32))
        s.spurs(p, L, H * .7, n - 1)

    def r_war(s, p, L, H, n):                                          # two horns, then a bridge between them
        L(.5, .58, .57, .52, H * (.95 if n == 1 else .7), 'dome')
        if n >= 2: L(.16, .6, .26, .44, H * 1.1, 'horn', .1)
        if n >= 3: L(.86, .62, .26, .42, H * (1 if n < 5 else 1.25), 'horn', -.1)
        if n >= 4: L(.5, .92, .5, .13, H * .95, 'fin')
        if n >= 5: L(.5, .6, .52, .12, H * 1.02, 'mesa'); p.cuts.append((*p.lobes[0][:2], H * .74, .2, H * .17))
        s.spurs(p, L, H * .9, n)

    # the yards of the table call these for their masonry: here it stays raw rock
    def slope(s, p, r, y, h, side='north', skin='louvre'): p.fill(*r[:1], y, r[1], r[2], y, r[3], s.WALL)
    def palace(s, p, r, y, h): pass
    def y_flanks(s, p, *a): pass

    def shade(s, p, x1, z1, x2, z2, y, cloth=''):
        """A leaning slab of rock on four stumps, open in the middle where plants want the sky."""
        for x in (x1, x2):
            for z in (z1, z2): p.fill(x, 2, z, x, y - 1, z, s.WALL)
        for x in range(x1, x2 + 1):
            for z in range(z1, z2 + 1):
                if 'glass' in cloth and x1 < x < x2 and z1 < z < z2 and (x + z) % 3: continue
                p.set(x, y, z, s.WALL)

    def gatehouse(s, n):
        """Two rocks and the natural arch between them; the watch walks inside the arch."""
        p = s.cave(s.Plan('gatehouse', 'military/gatehouse', 'blockhutgatehouse', 19, 9, (15, 2, 6))); p.shaft = []; p.front = (9, 0); p.plot = (0, 0, 18, 8)
        def dig(a, y, c, d, h, e):
            for x in range(a, d + 1):
                for z in range(c, e + 1):
                    for q in range(y, h + 1): p.b.setdefault((x, q, z), AIR); p.inn.add((x, q, z))
        for x in (2, 14): dig(x, 2, 2, x + 2, 6, 6); p.fill(x, 1, 2, x + 2, 1, 6, s.FLOOR); dig(x, 9, 2, x + 2, 12, 6); p.fill(x, 8, 2, x + 2, 8, 6, s.PLANK)
        dig(5, 9, 3, 13, 10, 5); p.fill(5, 8, 3, 13, 8, 5, s.FLOOR)
        for x, f in ((6, 'west'), (12, 'east')):
            i = x - 1 if x < 9 else x + 1; dig(min(x, i), 2, 4, max(x, i), 3, 4); p.fill(min(x, i), 1, 4, max(x, i), 1, 4, s.FLOOR); p.door(x, 2, 4, f, s.WOOD)
        p.ladder(3, 2, 6, 9, 'north'); [p.inn.add((3, y, 6)) for y in range(2, 10)]; p.bed(2, 2, 3, 'south', 'orange'); p.bed(16, 2, 3, 'south', 'orange'); p.rack(14, 2, 2, 'south')
        for x in (4, 14): s.lantern(p, x, 6, 4); s.lantern(p, x, 12, 4)
        p.fill(7, 1, 0, 11, 1, 8, s.PAVE)
        for z in range(9):                                             # the passage: a leaning gap, five wide at the foot
            for y in range(2, 8): p.hole |= {(x, y, z) for x in range(7 + (y > 5), 12 - (y > 6))}
        p.fill(7, 5, 4, 11, 7, 4, s.WOOD + '_fence'); p.fill(7, 2, 4, 11, 2, 4, f'{s.WOOD}_fence_gate[facing=north,in_wall=false,open=false,powered=false]'); p.set(7, 2, 4, AIR); p.set(11, 2, 4, AIR)
        for x in (7, 11):
            for z in (3, 5): p.fill(x, 2, z, x, 4, z, s.WALL)
        p.tag(9, 1, 4, 'gate')
        for x in (8, 10): p.tag(x, 1, 2, 'knight'); p.tag(x, 8, 3, 'archer')
        for x in (6, 9, 12): p.wins += [(x, 10, 3, 'north', 1), (x, 10, 5, 'south', 1)]
        for x in (3, 15): p.wins += [(x, 4, 2, 'north', 1), (x, 10, 2, 'north', 2), (x, 10, 6, 'south', 2)]
        p.niches += [(4, 10, 2, 'north'), (14, 10, 6, 'south'), (2, 4, 5, 'west'), (16, 4, 5, 'east')]
        L = lambda *a: s.lobe(p, *a); p.base = ((0, 0, 18, 8), 7); p.walk2 = {(x, z) for x in range(7, 12) for z in range(9)}
        L(3, 4.2, 4.2, 5, 14 + n, 'cone'); L(15.2, 4.2, 4.2, 5, 14 + n, 'dome'); L(8.4, 3.6, 7, 3.4, 11.5 + n * .5, 'dome'); L(6, 1.4, 1.8, 1.7, 9.5, 'horn'); L(12.4, 7, 2, 1.8, 10.5, 'horn'); L(12.6, 1.2, 1.5, 1.6, 6 + n, 'cone')
        if n >= 2: L(2.6, 5, 2.6, 3, 19, 'horn'); L(15.6, 3.6, 3.4, 3.8, 17.5, 'cap')
        if n >= 3: L(15.4, 4.4, 3.6, 3.8, 22, 'cap'); L(5.6, 4.6, 2, 2.6, 17.5, 'hoodoo')
        p.finish(); return s.close(p)

    def mysticalsite(s, n):
        """The southern temple: a dome of rock fallen in, the water of the dead under the open sky, lights in the wall all round. The wall closes level after level."""
        p = s.cave(s.Plan('mysticalsite', 'mystic/mysticalsite', 'blockhutmysticalsite', 21, 21, (13, 2, 15))); p.shaft = []; p.front = (10, 5); p.plot = (0, 0, 20, 20)
        R = lambda x, z: math.hypot(x - 10, z - 10); H = (5, 7, 9, 11, 13)[n - 1]; a0 = (.45, .62, .78, .9, .93)[n - 1] * math.pi
        for x in range(21):
            for z in range(21):
                q = R(x, z)
                if q < 8.4: p.set(x, 1, z, s.TRIM if 4.2 < q < 5.1 or 6.6 < q < 7.4 else s.PAVE)
        for x in range(6, 15):
            for z in range(6, 15):
                if R(x, z) < 4.2: p.set(x, 1, z, s.DARK)
                if R(x, z) < 3.3: p.set(x, 1, z, 'minecraft:water[level=0]'); p.set(x, 0, z, SOLID)
        p.fill(9, 1, 0, 11, 1, 2, s.PAVE); p.inn = {(10, 3, 15)}; p.walk2 = {(x, z) for x in range(21) for z in range(21) if R(x, z) < 8.4}
        p.hole = {(x, y, z) for x in range(21) for z in range(21) for y in range(2, 30) if R(x, z) < 8.3 - max(0, y - 3) * .36 + .5 * noise(x * .4, y * .4, z * .4, 41) or abs(x - 10) < 2 - (y > 6) and z < 6 and y < 8}
        def bowl(x, y, z):
            q = R(x, z); a = abs(math.atan2(x - 10, z - 10)) / a0; h = H * (1.05 - .5 * a * a) * (1 + .22 * noise(x * .3, 0, z * .3, 42)) if a < 1 else 0
            out = 10.8 + .9 * noise(x * .3, y * .2, z * .3, 43) - .12 * max(0, y - 4) + (y < 4) * .4
            return y - 1 < h and q < out and (q > 5.5 or y > 9)
        p.solid = bowl; p.base = ((0, 0, 20, 20), 0)
        for i, (x, z) in enumerate([(5, 7), (15, 7), (4, 9), (16, 9), (4, 11), (16, 11), (8, 15), (11, 15), (6, 14), (5, 13)][:2 * n]):
            p.set(x, 2, z, f"{s.CHAIR}[facing={'west' if x < 8 else 'east' if x > 14 else 'south'},half=bottom,shape=straight,waterlogged=false]"); p.tag(x, 2, z, 'sit')
        for x, z in [(7, 5), (13, 5), (5, 15), (15, 15)][:2 + n // 2]: p.set(x, 2, z, s.TRIM); s.lantern(p, x, 3, z, False)
        p.finish(); p = s.close(p)
        for x, y, z in sorted(p.rock):                                 # hundreds of small lights
            q = R(x, z); i, k = (round((10 - x) / q), round((10 - z) / q)) if q else (0, 0)
            if y in (4, 6, 8) and n > 1 and (x + z + y) % 2 == 0 and (x + i, y, z + k) in p.hole and (x + i, y, z + k) not in p.rock and (x, y + 1, z) in p.rock and (x, y - 1, z) in p.rock: p.b[(x, y, z)] = CANDLE; p.b[(x, y - 1, z)] = LIGHT
        return p

    def solid(s, p, x, y, z):
        seed = 7; wob = noise(x * .33, y * .16, z * .33, p.seed) * .2 + noise(x * .8, y * .45, z * .8, seed) * .09; led = (rnd(y // 2, 91) - .5) * .16
        h = p.base[1]
        if y <= h + wob * 8:                                           # the foot: a crust round the cave, swelling and shrinking, with clefts down to the shell
            d = p.far[y > 7].get((x, z), 9); crust = 1.5 + 2.6 * noise(x * .27, y * .1, z * .27, p.seed + 1) + led * 3 - .14 * max(0, y - 3) + (y == 2) * .7
            if d < max(1.05, crust): return True
        x1, z1, x2, z2 = p.base[0]; q = ((abs(x - (x1 + x2) / 2) / ((x2 - x1) / 2 + .8)) ** 4 + (abs(z - (z1 + z2) / 2) / ((z2 - z1) / 2 + .8)) ** 4) ** .25
        if q + .22 * max(0, noise(x * .3, y * .12, z * .3, 31)) + .006 * y > 1.03: return False      # no lobe is sliced by the edge of the plot
        for cx, cz, rx, rz, h, prof, co, si, tilt in p.lobes:
            i, k = x - cx, z - cz; i, k = i * co + k * si, k * co - i * si; hh = h * (1 + tilt[0] * i / rx * .5); t = (y - 1.5) / hh
            if t < 1 and math.hypot(i / rx, k / rz) + wob + led < prof(max(0, t)): return True
        return False

    def rock(s, p):
        T = max([int(l[4] * 1.35) + 3 for l in p.lobes] + [18]); own = p.b; core = p.inn | {c for c in p.inner if c in own}
        must = {(x + i, y + j, z + k) for x, y, z in core for i, j, k in SIX if y + j > 1} - p.inn - p.hole
        if p.pens: must |= {(p.plot[0], y, z) for z in range(p.plot[1], p.plot[3] + 1) for y in (2, 3)} - set(own) - p.inn   # the rock closes the pen
        bad = [c for c in must if not (0 <= c[0] < p.sx and 0 <= c[2] < p.sz)]; assert not bad, (p.path, 'cave open to the outside', bad[:3])
        near = {(x + i, y + j, z + k) for x, y, z in must for i in (-1, 0, 1) for j in (0, 1) for k in (-1, 0, 1)}
        cut = lambda x, y, z: any(math.hypot((x - a) / (f * p.sx), (z - b) / (f * p.sz)) ** 2 + ((y - c) / g) ** 2 < 1 for a, b, c, f, g in p.cuts)
        p.far = []
        for lo in (2, 8):
            cols = {(x, z) for x, y, z in p.inn if y >= lo and y < lo + 5}; p.far.append({(x, z): min((math.hypot(x - a, z - b) for a, b in cols if abs(x - a) < 6 and abs(z - b) < 6), default=9) for x in range(p.sx) for z in range(p.sz)})
        rock = set()
        for x in range(p.sx):
            for z in range(p.sz):
                for y in range(2, T):
                    q = (x, y, z)
                    if q in own or q in p.inn or q in p.hole and q not in must: continue
                    if q in must: rock.add(q)
                    elif (x, z) in p.keepout: continue
                    elif (p.solid(x, y, z) if hasattr(p, 'solid') else s.solid(p, x, y, z)) and not cut(x, y, z): rock.add(q)
        todo = [c for c in rock if c[1] == 2 or c in must]; seen = set(todo)      # nothing floats
        while todo:
            x, y, z = todo.pop()
            for i, j, k in SIX:
                q = (x + i, y + j, z + k)
                if q in rock and q not in seen: seen.add(q); todo.append(q)
        p.rock = seen; return must

    def hollow_line(s, p, x, y, z, f, h):
        """Oval hole from the cave to the open air."""
        i, k = DIR[f]; line = []
        for q in range(1, 9):
            c = (x + i * q, y, z + k * q)
            if c in p.inn or not (0 <= c[0] < p.sx and 0 <= c[2] < p.sz): break
            if c not in p.rock: break
            line.append(c)
        else: return
        if any((c[0], y + j, c[2]) in p.b for c in line for j in range(-1, h + 1)): return
        for q, c in enumerate(line):
            for j in range(h): p.rock.discard((c[0], y + j, c[2])); p.b[(c[0], y + j, c[2])] = AIR

    def paint(s, p, must):
        """Strata outside, scraped courses inside, softened edges, sand at the foot."""
        rock = p.rock; air = lambda x, y, z: (x, y, z) not in rock and p.b.get((x, y, z), SUB) in (AIR, SUB)
        for x, y, z in rock:
            v = y + noise(x * .09, 0, z * .09, 5) * 2.2 + noise(x * .5, y * .3, z * .5, 6) * .35; st = BANDS[int(v) % len(BANDS)]; open_ = [d for d, (i, k) in DIR.items() if air(x + i, y, z + k)]
            wild = any(air(x + i, y + j, z + k) and (x + i, y + j, z + k) not in p.inn and (x + i, y + j, z + k) not in p.hole for i, j, k in SIX)
            if not wild and any((x + i, y + j, z + k) in p.inn for i, j, k in SIX): p.b[(x, y, z)] = CARVED[y % 6]; continue
            if st in (BROWN, MID, RED) and air(x, y + 1, z): st = LIGHT                         # bleached by the sun, only the edge of a dark bed shows
            if st in (BROWN, RED) and noise(x * .16, y * .5, z * .16, 8) > .1: st = MID if st is BROWN else LIGHT
            if (x, y, z) not in must and st in STAIRS and rnd(x, y, z, 3) < .75:
                up, dn = air(x, y + 1, z), air(x, y - 1, z)
                if up != dn and len(open_) == 1 and not air(*(a + b for a, b in zip((x, y, z), (DIR[OPP[open_[0]]][0], 0, DIR[OPP[open_[0]]][1])))): st = f"{STAIRS[st]}[facing={OPP[open_[0]]},half={'bottom' if up else 'top'},shape=straight,waterlogged=false]"
                elif up and not dn and len(open_) >= 3: st = 'dunemm:rocksand_slab[type=bottom,waterlogged=false]'
            p.b[(x, y, z)] = st
        full = lambda c: c in rock and p.b[c] in ROCK or c in p.b and p.b[c] in (SOLID, s.FLOOR)
        gone = [c for c in rock if c not in must and all(full((c[0] + i, c[1] + j, c[2] + k)) for i, j, k in SIX)]
        for c in gone: p.b[c] = AIR
        for x, y, z in p.hole:                                         # what the rock would have filled is dug out
            if (x, y, z) not in p.b and y < p.top: p.b[(x, y, z)] = AIR
        for x in range(p.sx):
            for z in range(p.sz):
                if (x, 2, z) in rock:
                    if p.b.get((x, 1, z), SOLID) in (SOLID, s.PAVE): p.b[(x, 1, z)] = MID
                elif (x, z) not in p.keepout and p.b.get((x, 2, z), SUB) == SUB:
                    if p.b.get((x, 1, z)) == s.PAVE and (x, z) not in p.walk: del p.b[(x, 1, z)]
                    k = sum((x + i, 2, z + j) in rock for i in (-1, 0, 1) for j in (-1, 0, 1))
                    if k >= 2 and (x, z) not in p.walk and (x, 1, z) not in p.b: p.b[(x, 1, z)] = SOLID; p.b[(x, 2, z)] = SAND if k > 4 else 'minecraft:sandstone_slab[type=bottom,waterlogged=false]'

    def windtrap(s, p, n):
        """Copper louvres in a notch high in the face of the rock: the wind goes in, the water stays."""
        m, H = p.trap; wide = 1 if n < 4 else 2; best = None
        for y in range(int(H * .9), 6, -1):
            for x in range(wide, p.sx - wide):
                for z in range(0, p.sz - 3):
                    if (x, y, z) not in p.rock: continue
                    cells = [(x + a, y - b, z) for a in range(-wide + (wide > 1), wide + 1) for b in range(2 + n // 3)]
                    if all(c in p.rock and c not in p.must and (c[0], c[1], z + 1) in p.rock and (c[0], c[1], z + 2) in p.rock for c in cells) and sum((c[0], c[1], z - 1) not in p.rock for c in cells) > len(cells) - 2: best = cells
                    break
                if best: break
            if best: break
        for x, y, z in best or ():
            p.b[(x, y, z)] = LOUVRE; p.rock.discard((x, y, z)); p.b[(x, y, z + 1)] = s.DARK; p.rock.discard((x, y, z + 1))
            for q in range(1, 4):
                if (x, y, z - q) in p.rock: p.rock.discard((x, y, z - q)); p.b[(x, y, z - q)] = AIR

    def yard(s, p):
        if p.hut == 'barracks':                                        # its curtain walls
            for c in [c for c, b in p.b.items() if b == s.WALL and c[1] > 1 and (c[0] in (0, 26) or c[2] == 0)]: del p.b[c]
            h = 2.5 + s.level; p.ridges = [({(x, z) for x in q for z in range(7, 20)}, h) for q in ((0, 1), (25, 26))] + [({(x, z) for x in q for z in (0, 1)}, h) for q in (range(7, 11), range(16, 20))]
        """Fences at the edge of a yard become low rocks; cloth and wool take the colours of the desert."""
        for c, b in list(p.b.items()):
            if b in CLOTH: p.b[c] = CLOTH[b]
            elif 'green_bed' in b: p.b[c] = b.replace('green', 'orange')
        if p.hut == 'graveyard':                                       # boulders instead of a fence, sand blown over the soil
            for c in [c for c, b in p.b.items() if b == s.FENCE]: del p.b[c]
            for x, z in [(x, z) for x in (0, 22) for z in range(25)] + [(x, 0) for x in range(23) if abs(x - 11) > 2]:
                for y in range(2, 2 + int(3.6 * noise(x * .5, 0, z * .5, 26) + 1.3)): p.b[(x, y, z)] = BANDS[(y + 1) % 6] if y < 4 else LIGHT
            for (x, y, z), b in list(p.b.items()):
                if b == ch.SOIL and noise(x * .3, 0, z * .3, 27) > -.05: p.b[(x, y, z)] = s.PAVE
        own = getattr(p, 'inn', set()); cols = {(x, z) for x, _, z in own}; n = s.level; x1, z1, x2, z2 = getattr(p, 'plot', (0, 0, -1, -1))
        put = lambda c: p.b.setdefault(c, BANDS[(c[1] + 1) % len(BANDS)]) if 0 <= c[0] < p.sx and 0 <= c[2] < p.sz and (c[0], c[2]) not in cols and not (x1 <= c[0] <= x2 and z1 <= c[2] <= z2) else None
        for c in [c for c, b in p.b.items() if b == s.WALL and c[1] >= 2 and not (x1 <= c[0] <= x2 and z1 <= c[2] <= z2)]:      # masonry of the yards: eroded into ledges and boulders
            x, y, z = c; p.b[c] = BANDS[(y + 1) % len(BANDS)]
            if (x, y + 1, z) not in p.b:
                p.b[c] = LIGHT
                for i in range(int(2.6 * (noise(x * .37, 0, z * .37, 22) + .7))): put((x, y + 1 + i, z)); p.b[(x, y + i, z)] = BANDS[(y + i + 1) % len(BANDS)]
            if y >= 5:
                for i, k in DIR.values():
                    if noise((x + i) * .5, y * .5, (z + k) * .5, 23) > .05: put((x + i, y, z + k))
        for cells, h in getattr(p, 'ridges', ()):                      # low spines of rock instead of ramparts
            m = {c: min(math.hypot(c[0] - a, c[1] - b) for a in range(c[0] - 3, c[0] + 4) for b in range(c[1] - 3, c[1] + 4) if (a, b) not in cells and 0 <= a < p.sx and 0 <= b < p.sz) for c in cells}
            for (x, z), e in m.items():
                for y in range(2, 2 + round(min(h, e * h * .45) * (.7 + 1.1 * noise(x * .45, 0, z * .45, 24)))): put((x, y, z))
        for (x, y, z), b in list(p.b.items()):
            if y > 1 and b in (MID, BROWN, RED) and (x, y + 1, z) not in p.b: p.b[(x, y, z)] = LIGHT
        for (x, y, z), b in list(p.b.items()):
            if b == s.FENCE and y == 2 and (x in (0, p.sx - 1) or z == p.sz - 1):
                h = 1 + int(2.6 * (noise(x * .4, 0, z * .4, 21) + .75)); q = [(x, y + i, z) for i in range(max(1, h))]
                if all(c == (x, 2, z) or c not in p.b for c in q):
                    for c in q: p.b[c] = BANDS[(c[1] + 1) % 6]

    def close(s, p):
        s.yard(p)
        if getattr(p, 'inn', None):
            n = s.level; c, zd = p.front; p.inner = set()
            y1 = {(x, z) for (x, y, z), b in p.b.items() if y == 1}; inn2 = {(x, z) for x, _, z in p.inn}; p.walk = {(c + i, z) for i in (-1, 0, 1) for z in range(zd)} | getattr(p, 'walk2', set())
            (x1, z1, x2, z2), _ = p.base
            p.walk |= {(x, z) for x, z in y1 - inn2 if p.hut == 'graveyard' and not (x1 <= x <= x2 and z1 <= z)}; p.keepout |= {(x, z) for x, z in y1 - inn2 - p.walk if not (x1 <= x <= x2 and z1 <= z <= z2)} | {(x, z) for (x, y, z), b in p.b.items() if y >= 2 and (x, z) not in inn2 and (x, z) not in p.walk}
            for x, y, z, f in p.niches: p.inn.add((x + DIR[f][0], y, z + DIR[f][1]))
            p.must = must = s.rock(p); p.top = max(y for _, y, _ in p.rock) + 1
            for i, (x, y, z, f) in enumerate(p.niches): p.b[(x + DIR[f][0], y, z + DIR[f][1])] = (CANDLE, LAMP, 'minecraft:decorated_pot[cracked=false,facing=north,waterlogged=false]', CANDLE)[i % 4]
            for q in p.wins: s.hollow_line(p, *q)
            if p.trap: s.windtrap(p, n)
            s.paint(p, must); s.well(p, n); s.fires(p, n)
        p.sy = max(k[1] for k in p.b) + 1; return super().close(p)

    def well(s, p, n):
        """Rows of lit cells all the way up the shaft."""
        ring = {(x + i, z + k) for x, z in p.shaft for i, k in DIR.values()} - set(p.shaft); lo = max((y for x, y, z in p.inn if (x, z) in p.shaft), default=6) + 1
        for y in range(lo + 1, p.top - 1, 2):
            for j, (x, z) in enumerate(sorted(ring)):
                if (j + y // 2) % 2 or (x, y, z) not in p.rock: continue
                if all((x + a, y + b, z + c) in p.rock or (x + a, z + c) in p.shaft for a, b, c in SIX): p.b[(x, y, z)] = CANDLE if y % 4 else LAMP; [p.b.__setitem__((x + a, y + b, z + c), BROWN) for a, b, c in SIX if (x + a, z + c) not in p.shaft and re.search('air$|_stair', p.b.get((x + a, y + b, z + c), '').split('[')[0])]

    def fires(s, p, n):
        """Smoke of the workshops, in a cleft on the top."""
        for u, v in getattr(p, 'smoke', ()):
            (x1, z1, x2, z2), _ = p.base; x, z = round(x1 + u * (x2 - x1)), round(z1 + v * (z2 - z1)); y = max((y for a, y, b in p.rock if (a, b) == (x, z)), default=0)
            if y > 8: p.b[(x, y, z)] = ch.CAMPFIRE; p.b[(x, y - 1, z)] = BROWN

    # ------------------------------------------------------------ huts of their own
    def residence(s, n):
        p = s.Plan('home', 'fundamentals/residence', 'blockhutcitizen', 13, 13, (9, 2, 10))
        s.hall(p, (0, 0, 12, 12), n, 'home', True, ['bed craft furnace barrel', 'bed pot', 'bed', '^bed', '^bed rack']); p.finish(); return s.close(p)

    def builder(s, n):
        p = s.Plan('builder', 'fundamentals/builder', 'blockhutbuilder', 15, 15, (11, 2, 12))
        s.hall(p, (0, 3, 14, 14), n, 'works', True, ['rack*2 craft', 'rack cutter', 'rack ^carto ^barrel', 'rack ^books', 'rack ^rack'])
        for x, y, z in [(2, 2, 0), (3, 2, 0), (2, 3, 0), (3, 3, 0)][:n]: p.set(x, y, z, s.WOOD_LOG + '[axis=z]')
        for x, y, z in [(11, 2, 0), (12, 2, 0), (12, 3, 0)][:n]: p.set(x, y, z, s.TRIM)
        p.finish(); return s.close(p)

    def spire(s, p, n, room, h, ladder):
        """Hollow needle: guard room below, ladder in the rock, look-out under the cap."""
        s.cave(p); x1, z1, x2, z2 = room; lx, lz = ladder; c = (x1 + x2) // 2; p.shaft = []; p.trap = None
        for x in range(x1, x2 + 1):
            for z in range(z1, z2 + 1):
                p.set(x, 1, z, s.FLOOR)
                for y in range(2, 6 if x in (x1, x2) or z in (z1, z2) else 7): p.b.setdefault((x, y, z), AIR); p.inn.add((x, y, z))
        for x in range(c - 1, c + 2):
            for z in range(lz - 2, lz + 1):
                p.set(x, h - 1, z, s.PLANK)
                for y in range(h, h + 3): p.set(x, y, z, AIR); p.inn.add((x, y, z))
        for y in range(6, h): p.set(lx, y, lz - 1, AIR); p.inn.add((lx, y, lz - 1)); p.inn.add((lx, y, lz))
        p.set(lx, h - 1, lz - 1, s.PLANK); p.ladder(lx, 2, lz, h, 'north'); p.inn.add((lx, h, lz))
        for q in range(8, h - 2, 4): p.wins.append((lx, q, lz - 1, ('west', 'east', 'north')[q // 4 % 3], 1))
        p.wins += [(c, h + 1, lz - 2, 'north', 1), (c - 1, h + 1, lz - 2, 'north', 1), (c + 1, h + 1, lz - 2, 'north', 1), (c - 1, h + 1, lz - 1, 'west', 1), (c + 1, h + 1, lz - 1, 'east', 1)]
        zd = z1 - 1; p.door(c, 2, zd, 'south', s.WOOD); p.set(c, 1, zd, s.FLOOR); p.inn |= {(c, 2, zd), (c, 3, zd)}; p.front = (c, zd)
        for z in range(zd): p.hole |= {(c, y, z) for y in range(2, 6)}; p.set(c, 1, z, s.PAVE)
        s.lantern(p, c, 6, (z1 + z2) // 2)

    def guardtower(s, n):
        p = s.Plan('guardtower', 'military/guardtower', 'blockhutguardtower', 9, 9, (5, 2, 5)); h = 7 + 3 * n; s.spire(p, n, (2, 2, 6, 6), h, (4, 6)); p.base = ((0, 0, 8, 8), 7)
        p.bed(6, 2, 3, 'north', 'green'); p.rack(2, 2, 5, 'east'); s.lobe(p, 4, 4.4, 4.6, 4.6, h + 5, 'hoodoo' if n % 2 == 0 else 'cap'); s.lobe(p, 4, 5, 3.1, 3.1, h + 4.5, 'mesa')
        if n >= 3: s.lobe(p, 1, 2, 2.6, 2.8, h * .7, 'horn')
        if n >= 4: s.lobe(p, 7.4, 2.4, 2.2, 3, h * .5, 'cone')
        if n >= 5: s.lobe(p, 7, 7, 2.6, 2.4, h * .85, 'horn')
        p.finish(); return s.close(p)

    def barrackstower(s, n):
        p = s.Plan('barrackstower', 'military/barrackstower', 'blockhutbarrackstower', 7, 7, (4, 2, 5)); h = 9 + 2 * n; s.spire(p, n, (1, 2, 5, 5), h, (3, 5)); p.base = ((0, 0, 6, 6), 11)
        for x in range(1, 6):                                          # two sleeping floors
            for z in range(2, 6):
                if (x, z) == (3, 5): continue
                p.set(x, 6, z, s.PLANK)
                for y in (7, 8): p.set(x, y, z, AIR); p.inn.add((x, y, z))
        for x, y, z in [(1, 2, 4), (5, 7, 4), (1, 7, 4), (1, 7, 2), (5, 7, 2)][:n]: p.bed(x, y, z, 'south', 'green')
        s.lantern(p, 2, 5, 3); s.lobe(p, 3, 3.4, 3.7, 3.7, h + 5, 'cap' if n % 2 else 'hoodoo'); s.lobe(p, 3, 4, 2.7, 2.7, h + 4, 'mesa')
        if n >= 3: s.lobe(p, 1, 1.5, 1.8, 2, h * .8, 'horn')
        p.finish(); return s.close(p)


def roof_cloth(p): return p.hut in ('home', 'townhall', 'tavern', 'hospital', 'university', 'school', 'library', 'enchanter', 'alchemist', 'barracks', 'combatacademy', 'archery', 'graveyard', 'mysticalsite', 'cook')


def leveled(f):
    """The last pass has to know the level."""
    def draw(s, n):
        s.level = n; return f(s, n)
    draw.__name__ = getattr(f, '__name__', 'hut'); return draw


Fremen.HUTS = [(leveled(f), lv) for f, lv in [(Fremen.builder, 5), (Fremen.residence, 5), (Fremen.guardtower, 5)] + ch.huts(Fremen)]
STYLES = (Fremen,)
