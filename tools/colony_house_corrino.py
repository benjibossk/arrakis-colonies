"""House Corrino, Kaitain: the imperial palace on its headland. Everything is symmetrical and lies flat: wide pale plates stacked over screens of thin upright fins (white, then gilded),
a black slot on the axis, fluted pylons at the door, tall slabs with a curved foot at the ends, straight water and cypresses. No leaning wall, no wedge, no pyramid."""
import re
import colony_styles as cs
import colony_huts
from colony_huts import AIR, SUB, DIR, OPP, CAMPFIRE

SWAP = {'minecraft:green_wool': 'minecraft:red_wool', 'minecraft:black_wool': 'minecraft:white_wool', 'minecraft:brown_wool': 'minecraft:white_wool', 'minecraft:green_carpet': 'minecraft:red_carpet',
        'minecraft:brown_stained_glass': 'minecraft:light_gray_stained_glass', 'minecraft:red_sandstone': 'minecraft:smooth_stone'}


class Plan(cs.Plan):
    """Same plan, with the cloth of the Emperor."""
    def set(s, x, y, z, st): super().set(x, y, z, SWAP.get(st, st))
    def bed(s, x, y, z, facing, colour='red'): super().bed(x, y, z, facing, 'red')
    def inside(s, x, z): return 0 <= x < s.sx and 0 <= z < s.sz


class Corrino(colony_huts.Town, cs.Atreides):
    id, name = 'corrino_kaitain', 'House Corrino - Kaitain'
    desc = 'House Corrino on Kaitain: long pale terraces, screens of gilded fins, fluted pylons, straight water and cypresses, everything on one axis.'
    Plan = Plan
    WALL, FOOT, STAIR, TRIM, DARK = 'create:polished_cut_calcite', 'create:cut_diorite', 'create:polished_cut_calcite_stairs', 'create:polished_cut_diorite', 'minecraft:gray_concrete'
    BACK = 'create:polished_cut_andesite'
    SLAB, FIN, BARS = 'create:polished_cut_calcite_slab', 'create:polished_cut_calcite_wall', 'createdeco:brass_bars'
    PAVE, FLOOR, GLASS = 'minecraft:smooth_stone', 'minecraft:polished_diorite', 'minecraft:gray_stained_glass_pane'
    WOOD, PLANK, WOOD_LOG, CHAIR = 'minecraft:dark_oak', 'minecraft:dark_oak_planks', 'minecraft:dark_oak_log', 'minecraft:dark_oak_stairs'
    LANTERN, FENCE, RUG, HOUSES = 'minecraft:lantern', 'create:polished_cut_calcite_wall', 'minecraft:red_carpet', ('corrino',)
    LEAF, TRUNK, WATER = 'minecraft:spruce_leaves[distance=1,persistent=true,waterlogged=false]', 'minecraft:spruce_log[axis=y]', 'minecraft:water[level=0]'
    HEDGE = 'minecraft:azalea_leaves[distance=1,persistent=true,waterlogged=false]'
    n, fam, hr, up = 1, 'home', None, False

    # ------------------------------------------------------------ primitives of the shared drawing, all upright here
    def rect(s, r, k, i): return tuple(r)
    def lamp(s, p, x, y, z, facing): p.set(x, y, z, f'createdeco:yellow_brass_lamp[facing={facing},inverted=true,lit=true,waterlogged=false]')
    def hanging(s, p, x, y, z): p.banner(x, y, z, 'north', 'corrino')
    def free(s, p, x, y, z): return p.inside(x, z) and re.search('air$|substitution$', p.b.get((x, y, z), SUB)) is not None

    def mass(s, p, r, y, h, k=None, room=None, solid=False):
        """Upright block. Where the wall is two thick, its face is set back behind a row of fins, between a plinth and a flat band."""
        x1, z1, x2, z2 = r; m = room or r
        p.fill(x1, y, z1, x2, y + h - 1, z2, s.WALL); p.ring(x1, z1, x2, z2, y, y, s.FOOT)
        a1, b1, a2, b2 = max(m[0], x1 + 1), max(m[1], z1 + 1), min(m[2], x2 - 1), min(m[3], z2 - 1)
        if not solid: p.fill(a1, y, b1, a2, y + h - 2, b2, AIR)
        if h < 3: return r
        thick = {'west': a1 - x1, 'east': x2 - a2, 'north': b1 - z1, 'south': z2 - b2}
        for side, t in thick.items():
            if t < 2 and not solid or s.n < 2: continue
            ns = side in ('north', 'south'); lo, hi = (x1, x2) if ns else (z1, z2); e, d = {'west': (x1, 1), 'east': (x2, -1), 'north': (z1, 1), 'south': (z2, -1)}[side]
            at = lambda q, c, j: (q, j, c) if ns else (c, j, q)
            for q in range(lo + 1, hi):
                for j in range(y + 1, y + h - 1):
                    p.set(*at(q, e, j), AIR if (q - lo) % 2 else s.FIN)
                    if lo + 1 < q < hi - 1: p.set(*at(q, e + d, j), s.BACK)
        return r

    def slit(s, p, side, c, ys, r, y0, k=None, room=None, pane=True):
        super().slit(p, side, c, (4, 5, 6) if tuple(ys) == s.WIN and s.n >= 4 else ys, r, y0, k, room, pane)

    def joint(s, p, r, y): p.fill(r[0] + 1, y, r[1] + 1, r[2] - 1, y, r[3] - 1, s.DARK)

    # ------------------------------------------------------------ plates and screens
    def oval(s, r, R=0):
        """Cells of a rectangle whose corners are rounded with radius R."""
        x1, z1, x2, z2 = r; R = min(R, (x2 - x1) / 2, (z2 - z1) / 2); out = set()
        for x in range(x1, x2 + 1):
            for z in range(z1, z2 + 1):
                a, b = max(x1 + R - x, x - x2 + R, 0), max(z1 + R - z, z - z2 + R, 0)
                if a * a + b * b <= (R + .35) ** 2: out.add((x, z))
        return out

    def edge(s, cells): return {c for c in cells if any((c[0] + a, c[1] + b) not in cells for a, b in DIR.values())}
    def shrink(s, r, i=1, front=None): return r[0] + i, r[1] + (i if front is None else front), r[2] - i, r[3] - i
    def grow(s, r):
        """The roof plate reaches over the screen of the upper floor."""
        h = s.hr or r; return max(h[0], r[0] - 1), max(h[1], r[1] - 1), min(h[2], r[2] + 1), min(h[3], r[3] + 1)

    def plate(s, p, cells, y, thin=True):
        e = s.edge(cells)
        for x, z in cells: p.set(x, y, z, s.SLAB + '[type=top,waterlogged=false]' if thin and (x, z) in e else s.WALL)
        a = cells - e; a -= s.edge(a)                                  # inlaid grey line round every roof
        if len(a) > 24: [p.set(x, y, z, s.PAVE) for x, z in s.edge(a)]

    def tier(s, p, cells, y, h, kind):
        """One band of the palace: a dark or grey core behind a screen. gold = brass bars, fin = thin white posts, flute = full white pillars, plain = smooth."""
        e = s.edge(cells); core = {'gold': s.DARK, 'fin': s.BACK, 'flute': s.BACK, 'plain': s.WALL}[kind]
        for x, z in cells:
            for j in range(y, y + h):
                if (x, z) not in e: b = core
                elif kind == 'gold': b = s.BARS
                elif kind == 'plain': b = s.WALL
                else: b = (s.FIN if kind == 'fin' else s.WALL) if (x + z) % 2 == s.odd else AIR
                p.set(x, j, z, b)
    odd = 0

    def stage(s, p, r, y, h, kind, R=0, over=1):
        """Screen set back by one under its plate. Returns the first free layer."""
        s.odd = (r[0] + r[1]) % 2; s.tier(p, s.oval(s.shrink(r, over), max(0, R - over)), y, h, kind); s.plate(p, s.oval(r, R), y + h); return y + h + 1

    def crown(s, p, R, y, h, rad=3, neck=2):
        """Overhanging gilded gallery on a narrow neck: the top of the palace is wider than what carries it."""
        s.tier(p, s.oval(s.shrink(R, 3)), y, neck, 'plain'); s.plate(p, s.oval(R, rad), y + neck); return s.stage(p, R, y + neck + 1, h, 'gold', rad)

    def horn(s, p, x, d, z1, z2, y, h, thick=1):
        """Tall slab at the end of the palace; its foot curves down towards the axis (d)."""
        for i, t in enumerate([h] * thick + [h * 2 // 5, h // 4, h // 7]):
            q = x + d * i
            for z in range(z1, z2 + 1):
                if s.up and s.r2[0] < q < s.r2[2] and s.r2[1] < z < s.r2[3] and y < 14: continue      # never inside the upper room
                if i < thick or t > 0:
                    top = y + t - 1; p.fill(q, y, z, q, top, z, s.WALL)
                    if i >= thick: p.set(q, top, z, s.st(s.STAIR, 'west' if d > 0 else 'east'))

    def slot(s, p, c, z, y, h, w=2):
        """The black slot on the axis, between two smooth upright slabs."""
        p.fill(c - w, y, z, c + w, y + h - 1, z + 1, s.WALL); p.fill(c, y, z, c, y + h - 1, z, AIR); p.fill(c, y, z + 1, c, y + h - 1, z + 1, s.DARK)

    def cypress(s, p, x, z, h, y=2):
        """Narrow dark tree, h blocks high."""
        if not all(s.free(p, x, j, z) for j in range(y, y + h)): return
        if y == 2: p.set(x, 1, z, colony_huts.SOIL)
        p.set(x, y, z, s.TRUNK)
        for j in range(1, h):
            p.set(x, y + j, z, s.TRUNK if j < h - 2 else s.LEAF)
            if j < h - 1 - (h > 5):
                for a, b in DIR.values():
                    if s.free(p, x + a, y + j, z + b): p.set(x + a, y + j, z + b, s.LEAF)

    def pool(s, p, x1, z1, x2, z2, y):
        """Straight basin: rim and water at the same height."""
        p.fill(x1, y, z1, x2, y, z2, s.WALL)
        if x2 - x1 > 1 and z2 - z1 > 1: p.fill(x1 + 1, y, z1 + 1, x2 - 1, y, z2 - 1, s.WATER)

    def rail(s, p, r, y):
        """Balustrade of short fins."""
        for x, z in s.edge(s.oval(r)):
            if (x + z - r[0] - r[1]) % 2 == 0: p.set(x, y, z, s.FIN)

    def hedge(s, p, x1, x2, z, y):
        for x in range(x1, x2 + 1):
            if s.free(p, x, y, z): p.set(x, y, z, s.HEDGE)

    # ------------------------------------------------------------ the hall
    def hall(s, p, r, n, roof, upper=True, kits=(), step=2):
        s.n, s.fam, s.hr, s.up = n, roof, r, upper and n >= 3; x1, z1, x2, z2 = r; c = (x1 + x2) // 2
        out = super().hall(p, r, n, roof, upper, kits, 2)
        room = (x1 + 2, z1 + 2, x2 - 2, z2 - 2)
        for x in range(room[0], room[2] + 1):                          # grey border round the marble floor
            for z in range(room[1], room[3] + 1):
                if x in (room[0], room[2]) or z in (room[1], room[3]): p.set(x, 1, z, s.TRIM)
        s.approach(p, r, n, c); return out

    def approach(s, p, r, n, c):
        """Street side: paved walk, water on both sides, cypresses."""
        x1, z1, x2, _ = r; w = x2 - x1 + 1
        if z1 < 2: return
        p.fill(x1, 1, 0, x2, 1, z1 - 1, s.PAVE)
        if n >= 2 and z1 >= 3 and w >= 13:
            for a, b in ((x1, c - 4), (c + 4, x2)):
                if n >= 3 and b - a >= 2: p.fill(a + 1, 1, 1, b - 1, 1, z1 - 2, s.WATER)
        for x in (c - 4, c + 4):
            if w >= 13 and z1 >= 3: s.cypress(p, x, 1, 3 + n)
        if n >= 4 and w >= 17 and z1 >= 3: [s.cypress(p, x, 1, 1 + n) for x in (x1, x2)]

    def goods(s, p, r, street, n, st):
        for i, (x, y) in enumerate([(r[0] + 1, 2), (r[2] - 1, 2), (r[0] + 1, 3), (r[2] - 1, 3), (r[0] + 2, 2)][:n]):
            if s.free(p, x, y, 0) and not s.free(p, x, y - 1, 0) and 'water' not in p.b.get((x, y - 1, 0), ''): p.set(x, y, 0, st)

    def portal(s, p, x, z, n, small=False):
        """Door between two fluted pylons, dark recess, gilded grille above."""
        w = s.hr[2] - s.hr[0] + 1 if s.hr else 9; k = 1 if small else 1 + (w >= 13) + (w >= 17); f = z - 1 if z >= 2 and n >= 2 else z
        H = 6 if small else min((6, 7, 9, 10, 11)[n - 1], 99 if s.up else 8)
        p.fill(x - 1 - k, 2, f, x + 1 + k, 7 if not small else 6, z + 1, s.WALL)
        p.fill(x - 1, 2, f, x + 1, 5, z, AIR); p.fill(x - 1, 2, z + 1, x + 1, 5, z + 1, s.DARK)
        for q in (x - 1, x, x + 1): p.set(q, 5, z + 1, s.BARS); p.set(q, 4, z + 1, s.BARS)
        for d in (-1, 1):
            a, b = sorted((x + 2 * d, x + (1 + k) * d)); p.fill(a, 2, f, b, H, z + 1 if H < 8 else z, s.WALL); p.fill(a, 2, f, b, 2, f, s.FOOT)
            if k == 3: p.fill(x + 3 * d, 3, f, x + 3 * d, H - 1, f, s.TRIM)
            if n >= 3 and H > 7: p.fill(a, H + 1, f, b, H + 1, z, s.SLAB + '[type=bottom,waterlogged=false]')
            if n >= 2 and f >= 1 and not small: s.hanging(p, x + (3 if k > 1 else 2) * d, 6, f - 1)
        if n >= 4 and not small:                                       # gilded grille over the lintel
            for q in (x - 1, x, x + 1): p.fill(q, 6, f, q, 7, f, s.BARS); p.fill(q, 6, f + 1, q, 7, f + 1, s.DARK)
        p.door(x, 2, z + 1, 'south', s.WOOD)
        if z + 2 < p.sz: p.fill(x, 2, z + 2, x, 3, z + 2, AIR)

    SCREEN = {'home': 'fin', 'works': 'flute', 'store': 'flute', 'farm': 'fin', 'mind': 'fin', 'civic': 'gold', 'war': 'flute'}
    def terrace(s, p, r, y, r2):
        """Screen standing in front of the upper floor, its flat band, and the garden on the terrace below."""
        s.r2 = r2; x1, z1, x2, z2 = r; n = s.n; g = s.grow(r2); c = (x1 + x2) // 2; e = s.edge(s.oval(g)); kind = s.SCREEN[s.fam]
        if n >= 4 and kind == 'fin': kind = 'gold'
        for x, z in e:
            for j in range(y, y + 5):
                if abs(x - c) < 2 and z == g[1]: continue
                post = (x - g[0] + (z - g[1])) % 2 == 0
                b = s.BARS if kind == 'gold' and j > y else s.WALL if kind == 'gold' else (s.WALL if kind == 'flute' else s.FIN) if post else None
                if b and s.free(p, x, j, z): p.set(x, j, z, b)
        for x, z in e: p.set(x, y + 5, z, s.WALL)
        for x in range(x1, x2 + 1):
            if s.free(p, x, y, z1): p.set(x, y, z1, s.SLAB + '[type=bottom,waterlogged=false]')
        if n >= 4 and x2 - x1 >= 16 and g[1] - z1 >= 5:
            for a, b in ((x1 + 2, c - 5), (c + 5, x2 - 2)): s.pool(p, a, z1 + 1, b, g[1] - 2, y)
        elif n >= 4: s.hedge(p, x1 + 2, c - 4, z1 + 1, y); s.hedge(p, c + 4, x2 - 2, z1 + 1, y)
        if n >= 4: [s.cypress(p, x, z1 + 1, n + 1, y) for x in (x1 + 1, x2 - 1)]

    # ------------------------------------------------------------ roof families
    def r_home(s, p, r, y, n):
        """Belvedere: a glazed loggia that ends as a gilded curved gallery."""
        R = s.grow(r); x1, z1, x2, z2 = R; w = x2 - x1 + 1; s.plate(p, s.oval(R), y)
        if p.hut == 'tavern' and n == 3: n = 5                          # three levels only: the last one is the finished building
        if n == 1: s.rail(p, R, y + 1)
        elif n == 2: s.stage(p, (x1 + 1, z1 + 1, x2 - 1, z2 - 1), y + 1, 3, 'fin')
        elif n == 3: s.rail(p, R, y + 1); s.pool(p, x1 + 2, z1 + 2, x2 - 2, min(z2 - 2, z1 + 5), y + 1)
        elif n == 4: s.stage(p, R, y + 1, 3, 'fin', 3)
        else:
            if p.hut == 'home': t = s.stage(p, R, y + 1, 2, 'fin'); s.crown(p, R, t, 3)
            else: t = s.crown(p, R, y + 1, 4); s.pool(p, x1 + 3, z1 + 3, x2 - 3, z1 + 6, t); [s.cypress(p, x, z2 - 3, 5, t) for x in (x1 + 3, x2 - 3)]
        if n == 5 and p.hut == 'home': [s.horn(p, x, d, z2 - 4, z2, 8, 23) for x, d in ((x1, 1), (x2, -1))]

    def chimney(s, p, x, z, y, h):
        p.fill(x, y, z, x + 2, y + h, z + 2, s.WALL); p.ring(x, z, x + 2, z + 2, y + h - 2, y + h - 2, s.DARK)
        for q in range(y, y + h - 3):
            for a, b in ((x + 1, z), (x + 1, z + 2), (x, z + 1), (x + 2, z + 1)): p.set(a, q, b, AIR)
        p.fill(x + 1, y, z + 1, x + 1, y + h - 1, z + 1, s.DARK); p.set(x + 1, y + h, z + 1, CAMPFIRE)

    def r_works(s, p, r, y, n):
        """Long clerestory on the axis between two fluted stacks."""
        R = s.grow(r); x1, z1, x2, z2 = R; w = x2 - x1 + 1; c = (x1 + x2) // 2; m = max(2, w // 5); s.plate(p, s.oval(R), y)
        if n == 1: s.stage(p, (c - m, z1 + 2, c + m, z2), y + 1, 1, 'plain')
        elif n == 2: s.stage(p, (c - m - 1, z1 + 1, c + m + 1, z2), y + 1, 2, 'fin')
        elif n == 3: s.stage(p, (x1, z1 + 2, x2, z2), y + 1, 2, 'flute')
        elif n == 4: t = s.stage(p, R, y + 1, 2, 'flute'); s.stage(p, (c - m, z1 + 1, c + m, z2), t, 3, 'fin')
        else: t = s.stage(p, R, y + 1, 3, 'gold'); s.stage(p, (c - m - 1, z1 + 1, c + m + 1, z2), t, 4, 'flute'); s.slot(p, c, z1 + 1, t, 6, 1)
        if n >= 2: [s.chimney(p, x, z2 - 2, y + 1, (0, 0, 5, 7, 9, 13)[n]) for x in (x1, x2 - 2)]

    def vault(s, p, r, y, rise):
        """Segmental barrel vault along the axis, gilded fan in its front."""
        x1, z1, x2, z2 = r; a = (x2 - x1) / 2; m = (x1 + x2) / 2; hs = {x: max(1, round(rise * max(0, 1 - ((x - m) / (a + .6)) ** 2) ** .5)) for x in range(x1, x2 + 1)}
        for x, h in hs.items():
            for z in range(z1, z2 + 1):
                p.fill(x, y, z, x, y + h - 1, z, s.TRIM if (z - z1) % 4 == 3 else s.WALL)
                f = 'east' if x < m else 'west'
                if hs.get(x + (-1 if x < m else 1), 0) < h and x != m: p.set(x, y + h - 1, z, s.st(s.STAIR if (z - z1) % 4 != 3 else 'create:polished_cut_diorite_stairs', f))
            for j in range(h - 2 if h > 2 else 0): p.set(x, y + j, z1, s.BARS); p.set(x, y + j, z1 + 1, s.DARK)

    def r_store(s, p, r, y, n):
        """Vaulted stores."""
        R = s.grow(r); x1, z1, x2, z2 = R; w = x2 - x1 + 1; s.plate(p, s.oval(R), y); q = w // 3
        if n == 1: s.vault(p, (x1 + 2, z1 + 1, x2 - 2, z2 - 1), y + 1, 2)
        elif n == 2: [s.vault(p, (a, z1 + 1, b, z2 - 1), y + 1, 3) for a, b in ((x1, x1 + w // 2 - 1), (x2 - w // 2 + 1, x2))]
        elif n == 3: s.vault(p, (x1 + 1, z1 + 1, x2 - 1, z2), y + 1, 4)
        elif n == 4:
            for a, b, h in ((x1, x1 + q - 1, 3), (x2 - q + 1, x2, 3), (x1 + q, x2 - q, 6)): s.vault(p, (a, z1 + (h < 5), b, z2), y + 1, h)
        else: t = s.stage(p, R, y + 1, 2, 'fin'); s.vault(p, (x1 + 1, z1, x2 - 1, z2), t, min(9, w // 2 + 1))

    def r_farm(s, p, r, y, n):
        """Hanging gardens: one wide flat roof planted in straight rows, a channel on the axis, then the aqueduct that feeds it."""
        R = s.grow(r); x1, z1, x2, z2 = R; c = (x1 + x2) // 2; s.plate(p, s.oval(R), y); y += 1
        if n >= 3: y = s.stage(p, R, y, 2 if n < 5 else 3, 'fin' if n < 5 else 'gold')
        back = z2 - (3 if n >= 4 else 1)
        if n >= 2: s.pool(p, c - 1, z1 + 1, c + 1, back, y)
        for x in range(x1 + 1, x2, 1 if n == 1 else 2):
            if n == 1: s.hedge(p, x, x, z1 + 1, y); s.hedge(p, x, x, z2 - 1, y)
            elif abs(x - c) > 1:
                for z in range(z1 + 1, back + 1): s.hedge(p, x, x, z, y)
        if n == 3:                                                     # pergola over the garden
            for z in (z1 + 1, back):
                for x in (x1, x2): p.fill(x, y, z, x, y + 2, z, s.FIN)
            for z in range(z1 + 1, back + 1, 2): p.fill(x1, y + 3, z, x2, y + 3, z, s.SLAB + '[type=bottom,waterlogged=false]')
        if n >= 4:                                                     # aqueduct: piers, channel, cypresses at both ends
            h = 3 if n == 4 else 6
            for x in range(x1, x2 + 1):
                for z in (z2 - 2, z2):
                    if (x - x1) % 2 == 0 or x in (x1, x2): p.fill(x, y, z, x, y + h - 1, z, s.WALL)
            p.fill(x1, y + h, z2 - 2, x2, y + h, z2, s.WALL); s.pool(p, x1, z2 - 2, x2, z2, y + h + 1)
            if n == 5: p.fill(c - 1, y, z2 - 2, c + 1, y + h, z2 - 2, s.WALL); p.fill(c, y + 1, z2 - 2, c, y + h - 1, z2 - 2, s.DARK); [s.cypress(p, x, z1 + 1, 5, y) for x in (x1 + 1, x2 - 1)]

    def dome(s, p, r, y, rise):
        """Very flat dome: discs with a half-height rim."""
        for i in range(rise):
            c = s.oval(s.shrink(r, 2 * i), 99); e = s.edge(c)
            if len(c) < 9: return
            for x, z in c: p.set(x, y + i, z, s.SLAB + '[type=bottom,waterlogged=false]' if (x, z) in e else s.WALL)

    def r_mind(s, p, r, y, n):
        """Stacked drums, like the round halls of the palace; the last one carries a shallow dome."""
        R = s.grow(r); x1, z1, x2, z2 = R; rad = min(x2 - x1, z2 - z1) // 2; s.plate(p, s.oval(R), y); y += 1; q = s.shrink(R, 1)
        if n == 1: s.plate(p, s.oval(s.shrink(R, 2), rad), y, False)
        elif n == 2: s.stage(p, q, y, 3, 'fin', rad)
        elif n == 3: t = s.stage(p, R, y, 2, 'fin', rad); s.stage(p, s.shrink(R, 2), t, 2, 'plain', rad)
        elif n == 4: s.crown(p, R, y, 3, rad)
        else:
            t = s.crown(p, R, y, 5, rad, 3); s.dome(p, s.shrink(R, 2), t, 3)
            if p.hut == 'university': [s.horn(p, x, d, z2 - 6, z2 - 1, 8, t + 1, 2) for x, d in ((x1, 1), (x2, -1))]

    def r_civic(s, p, r, y, n):
        """The palace itself: galleries over galleries, the slot in the middle, slabs at both ends."""
        R = s.grow(r); x1, z1, x2, z2 = R; w = x2 - x1 + 1; c = (x1 + x2) // 2; big = w >= 17; s.plate(p, s.oval(R), y); y += 1; m = w // 4
        if n == 1: s.stage(p, (c - m, z1, c + m, z2 - 2), y, 1, 'plain')
        elif n == 2: s.stage(p, s.shrink(R, 1), y, 3, 'fin')
        elif n == 3:
            t = s.stage(p, R, y, 3, 'fin')
            if big: s.pool(p, c - 1, z1 + 3, c + 1, z2 - 3, t); [s.cypress(p, x, z, 5, t) for x in (c - 4, c + 4) for z in (z1 + 4, z2 - 4)]
            else: s.rail(p, R, t)
        elif n == 4: s.crown(p, R, y, 3); s.slot(p, c, z1, y + 2, 7)
        else:
            t = s.stage(p, R, y, 3, 'gold'); t = s.crown(p, R, t, 4 if big else 3, 4 if big else 2)
            s.slot(p, c, z1, y, t - y + 2); d0 = 8 if big else 4
            [s.horn(p, x, d, z2 - d0, z2 - 1, 8, t + 2, 1 + big) for x, d in ((x1, 1), (x2, -1))]
            if big: s.pool(p, c - 1, z2 - 9, c + 1, z2 - 2, t); [s.cypress(p, x, z, 5, t) for x in (c - 4, c + 4) for z in (z2 - 8, z2 - 3)]

    def r_war(s, p, r, y, n):
        """Review court: two high fluted walls, the Emperor's slot at the back."""
        R = s.grow(r); x1, z1, x2, z2 = R; c = (x1 + x2) // 2; s.plate(p, s.oval(R), y); y += 1; h = (0, 2, 4, 5, 7, 8)[n]; s.n = max(2, n)
        for a, b in ((x1, x1 + 2), (x2 - 2, x2)):
            s.mass(p, (a, z1, b, z2 if n > 1 else z1 + 2), y, h, solid=True)
            if n >= 4: s.plate(p, s.oval((a, z1, b, z2)), y + h); [s.cypress(p, a + 1, z, 4, y + h + 1) for z in (z1 + 1, z1 + 5)] if n == 5 else None
        s.n = n; m = (x1 + 3, z1 + 3, x2 - 3, z2)
        if n == 3: s.stage(p, m, y, 2, 'fin', over=0)
        elif n == 4: s.stage(p, m, y, 4, 'gold', over=0); p.fill(x1 + 3, y + 7, z1, x2 - 3, y + 7, z1 + 2, s.WALL); p.fill(x1 + 3, y + 6, z1, x2 - 3, y + 6, z1, s.BARS)
        elif n == 5:
            s.stage(p, m, y, 4, 'gold', over=0); s.mass(p, (x1 + 3, z2 - 2, x2 - 3, z2), y + 5, 7, solid=True); s.slot(p, c, z2 - 2, y + 5, 9, 1); [s.horn(p, x, d, z2 - 3, z2, y + h, 9) for x, d in ((x1, 1), (x2, -1))]

    # what the shared yards and huts call for a small roof: a flat finned box
    def slope(s, p, r, y, h, side='north', skin='louvre'):
        h = max(1, min(2, h - 1)); c = s.oval(r); s.odd = (r[0] + r[1]) % 2
        if min(r[2] - r[0], r[3] - r[1]) > 1: s.tier(p, c, y, h, 'fin' if skin == 'louvre' else 'flute')
        else: h = 0
        s.plate(p, c, y + h, False)

    def palace(s, p, r, y, h): s.mass(p, r, y, h, solid=True); s.slot(p, (r[0] + r[2]) // 2, r[1], y, h + 1, 1)

    # ------------------------------------------------------------ yards
    def shade(s, p, x1, z1, x2, z2, y, cloth=None):
        """Pergola: white posts and beams."""
        for x in (x1, x2):
            for z in (z1, z2): p.fill(x, 2, z, x, y - 1, z, s.FIN)
        for x in range(x1, x2 + 1):
            for z in range(z1, z2 + 1):
                if x in (x1, x2) or (z - z1) % 2 == 0: p.set(x, y, z, s.SLAB + '[type=bottom,waterlogged=false]')

    def y_stalls(s, p, a, b, z1, z2, n):
        """The outer wall of the boxes is a row of fins on a grey foot."""
        super().y_stalls(p, a, b, z1, z2, n)
        for z in range(z2 - 4 * n, z2 + 1):
            p.set(a, 2, z, s.FOOT)
            for y in (3, 4): p.set(a, y, z, s.WALL if (z2 - z) % 4 == 0 else s.FIN if z % 2 == z2 % 2 else AIR)

    def y_flanks(s, p, a, b, z1, z2, n):
        """Two long wings with roof gardens; level after level they come forward and close the court of honour."""
        s.n = n
        if n < 2: return
        z0, h = {2: (z1 + 9, 3), 3: (z1 + 4, 4), 4: (1, 5), 5: (0, 6)}[n]
        for x1, x2 in ((0, 4), (p.sx - 5, p.sx - 1)):
            s.mass(p, (x1, z0, x2, z2), 2, h, solid=True); y = 2 + h; m = (x1 + x2) // 2
            if n == 2: s.rail(p, (x1, z0, x2, z2), y); continue
            s.pool(p, x1 + 1, z0 + 4, x2 - 1, z0 + (9 if n == 3 else 12), y)
            for z in (z0 + 2, z0 + (11 if n == 3 else 14)): s.cypress(p, m, z, n + 2, y)
            if n >= 4: s.stage(p, (x1, z0 + 17, x2, z2), y, 3, 'gold', over=0) if z2 - z0 > 20 else None

    # ------------------------------------------------------------ huts with a plan of their own
    def residence(s, n):
        p = s.Plan('home', 'fundamentals/residence', 'blockhutcitizen', 13, 13, (9, 2, 10)); p.fill(0, 1, 0, 12, 1, 12, s.PAVE)
        s.hall(p, (0, 1, 12, 12), n, 'home', True, ['bed craft barrel furnace', 'bed rack', 'bed ^barrel', '^bed ^books', '^bed pot'])
        p.finish(); return s.close(p)

    def builder(s, n):
        """Workshop at the end of a court lined with fins, under a gantry."""
        p = s.Plan('builder', 'fundamentals/builder', 'blockhutbuilder', 15, 15, (11, 2, 12)); p.fill(0, 1, 0, 14, 1, 14, s.PAVE)
        s.hall(p, (0, 5, 14, 14), n, 'works', True, ['rack*2 craft cutter', 'rack barrel', 'rack ^carto ^barrel', 'rack ^books', 'rack ^rack'])
        for x in (0, 14):
            for z in range(0, 5):
                for y in range(1, 5): p.set(x, y, z, (s.PAVE if y == 1 else s.FOOT if y == 2 else AIR))
                if n >= 2 and z % 2 == 0: p.fill(x, 3, z, x, 2 + min(n, 4), z, s.FIN)
                if n >= 3: p.set(x, 3 + min(n, 4), z, s.WALL)
        for x, d in ((1, 1), (13, -1)):                                # timber left, stone right, same pile
            for y in (2, 3)[:1 + (n > 1)]:
                for z in range(1, 4): p.fill(x, y, z, x, y, z, s.WOOD_LOG + '[axis=z]' if d > 0 else s.TRIM)
        if n >= 4:
            y = 8 if n == 4 else 10
            for x in (0, 14): p.fill(x, 2, 2, x, y, 2, s.WALL)
            p.fill(0, y + 1, 2, 14, y + 1, 2, s.WOOD_LOG + '[axis=x]')
            p.fill(7, y - 2, 2, 7, y, 2, 'minecraft:chain[axis=y,waterlogged=false]'); p.set(7, y - 3, 2, s.TRIM)
        p.finish(); return s.close(p)

    def guardtower(s, n):
        """Square keep, thin shaft with the black slot, overhanging gallery; at level 5 two slabs clasp the whole tower."""
        p = s.Plan('guardtower', 'military/guardtower', 'blockhutguardtower', 9, 9, (5, 2, 6)); s.n, s.hr, s.up = n, None, False; T = (0, 8, 12, 16, 20, 23)[n]
        p.fill(0, 1, 0, 8, 1, 8, s.PAVE); s.mass(p, (0, 0, 8, 8), 2, 6, room=(2, 2, 6, 7)); p.fill(2, 1, 2, 6, 1, 7, s.FLOOR); s.portal(p, 4, 0, n, small=True)
        for z in (4, 6): [s.slit(p, d, z, (4, 5), (0, 0, 8, 8), 2, None, (2, 2, 6, 7)) for d in ('west', 'east')]
        if n >= 2:
            s.rail(p, (0, 0, 8, 8), 8); p.fill(2, 8, 4, 6, T - 1, 8, s.WALL); p.fill(3, 8, 5, 5, T - 1, 7, AIR); p.fill(3, 7, 5, 5, 7, 7, s.WALL)
            p.fill(4, 9, 4, 4, T - 2, 4, f'{s.GLASS}[east=true,north=false,south=false,west=true,waterlogged=false]')
            for y in range(9, T - 1):                                  # fins on the flanks of the shaft
                for z in (4, 6, 8): p.set(1, y, z, s.FIN); p.set(7, y, z, s.FIN)
                for x in (2, 6): p.set(x, y, 3, s.FIN)
        top = s.oval((0, 0, 8, 8), 0 if n < 3 else 3); y = T
        if n >= 4: s.tier(p, s.oval((1, 1, 7, 8), 2) - s.oval((3, 5, 5, 7)), T - 3, 3, 'fin'); p.fill(3, T - 3, 5, 5, T - 1, 7, AIR)
        s.plate(p, top, y, n >= 3); kind = {1: 'fin', 2: 'flute', 3: 'fin', 4: 'gold', 5: 'gold'}[n]
        for x, z in s.edge(top):
            p.set(x, y + 1, z, s.WALL)
            if n >= 2:
                for j in (2, 3) if n < 4 else (2, 3, 4):
                    b = s.BARS if kind == 'gold' and j != 3 else (s.FIN if kind != 'flute' else s.WALL) if (x + z) % 2 == 0 else None
                    if b: p.set(x, y + j, z, b)
        for a in (0, 8):
            if n == 1: p.fill(a, y + 1, 0, a, y + 2, 0, s.WALL); p.fill(a, y + 1, 8, a, y + 2, 8, s.WALL)
        r = y + (4 if n < 4 else 5)
        if n >= 2: s.plate(p, top, r)
        if n >= 3: s.stage(p, (1, 1, 7, 7), r + 1, 1 if n == 3 else 2, 'plain' if n == 3 else 'fin', 3)
        if n >= 5:
            for x, d in ((0, 1), (8, -1)): p.fill(x, 2, 4, x, r + 10, 8, s.WALL); p.fill(x + d, 8, 5, x + d, 11, 8, s.WALL); p.fill(x + d, r + 1, 5, x + d, r + 3, 8, s.WALL)
        p.fill(4, 2, 7, 4, T, 7, AIR); p.fill(4, 2, 8, 4, T, 8, s.WALL); p.ladder(4, 2, 7, T, 'north')
        p.bed(6, 2, 3, 'north'); p.rack(2, 2, 6, 'east'); s.lantern(p, 5, T - 1 if n == 1 else 6, 5); p.fill(5, 7, 5, 5, 7, 5, s.WALL)
        if n >= 2: s.lantern(p, 4, r - 1, 4)
        p.finish(); return s.close(p)

    def barrackstower(s, n):
        p = s.Plan('barrackstower', 'military/barrackstower', 'blockhutbarrackstower', 7, 7, (4, 2, 5)); h = 8 + 2 * n; r = (0, 0, 6, 6); top = 1 + h; s.n, s.hr, s.up = n, None, False; k = (1, 2, 5, 5)
        p.fill(0, 1, 0, 6, 1, 6, s.FLOOR); s.mass(p, r, 2, h, None, k); p.fill(2, 2, 0, 4, 5, 1, s.WALL); p.fill(3, 2, 0, 3, 3, 0, AIR); p.door(3, 2, 1, 'south', s.WOOD); p.fill(3, 2, 2, 3, 3, 2, AIR)
        p.fill(1, 6, 2, 5, 6, 5, s.PLANK); p.ladder(3, 2, 5, 7, 'north')
        for x, y, z in [(1, 2, 4), (5, 7, 4), (1, 7, 4), (1, 7, 2), (5, 7, 2)][:n]: s.bunk(p, x, y, z)
        for z in (2, 4): [s.slit(p, q, z, range(8, top - 1), r, 2, None, k) for q in ('west', 'east')]
        p.fill(3, 7, 0, 3, top - 1, 0, AIR); p.fill(3, 7, 1, 3, top - 1, 1, s.DARK)
        s.lantern(p, 2, 5, 3); s.lantern(p, 2, top - 1, 3); y = top + 1; c = s.oval(r)
        if n == 1: s.rail(p, r, y)
        elif n == 2: s.stage(p, r, y, 1, 'plain')
        elif n == 3: s.stage(p, r, y, 3, 'fin', over=0)
        elif n == 4: s.stage(p, r, y, 3, 'gold', 2, over=0)
        else: s.stage(p, r, y, 3, 'gold', over=0); [p.fill(x, y, 3, x, y + 9, 6, s.WALL) for x in (0, 6)]
        p.finish(); return s.close(p)

    def barracks(s, n):
        p = super().barracks(n); h = 2 + min(n, 4); K = [(x, z) for x in (0, 26) for z in range(7, 20)] + [(x, 0) for x in (*range(7, 11), *range(16, 20))]
        for x, z in K:                                                 # colonnade of fins instead of a wall
            p.set(x, 2, z, s.FOOT); p.b.pop((x, h + 1, z), None); q = z if x in (0, 26) else x if x < 13 else 26 - x
            for y in range(3, h): p.set(x, y, z, s.FIN if q % 2 else AIR)
            p.set(x, h, z, s.WALL if n > 1 or q % 2 else AIR)
        for x in (10, 16):                                             # pylons of the gate
            t = 3 + n + (n > 3) * 2; p.fill(x, 2, 0, x, t, 1, s.WALL); p.set(x, 2, 0, s.FOOT)
            if n >= 3: p.fill(x + (1 if x > 13 else -1), 2, 0, x + (1 if x > 13 else -1), t, 1, s.WALL)
        if n >= 5: p.fill(9, 11, 0, 17, 11, 1, s.WALL); p.fill(11, 10, 0, 15, 10, 0, s.BARS)
        for a, b in ((8, 11), (15, 18)):
            if n >= 3: p.fill(a, 1, 3, b, 1, 5, s.WATER)
        if n >= 2: [s.cypress(p, x, z, 4 + n) for x in (7, 19) for z in (3, 6)[:n - 1]]
        p.finish(); return s.close(p)

    def gatehouse(s, n):
        s.n, s.hr, s.up = n + 1, None, False; p = super().gatehouse(n)
        y = max(k[1] for k in p.b)
        if n == 3: [p.fill(x, 2, 4, x, y + 7, 8, s.WALL) for x in (0, 18)]
        p.finish(); return s.close(p)

    def graveyard(s, n):
        p = super().graveyard(n)
        for i, z in enumerate((15, 18, 21, 23)[:n - 1]): [s.cypress(p, x, z, 5 + n - i % 2) for x in (2, 20)]
        p.finish(); return s.close(p)

    def mysticalsite(s, n):
        """The Lip: open theatre like a shell, curved ribs rising round a stage and its water."""
        p = s.Plan('mysticalsite', 'mystic/mysticalsite', 'blockhutmysticalsite', 21, 21, (10, 2, 13)); p.fill(0, 1, 0, 20, 1, 20, s.PAVE); s.n = n
        import math
        reach = (0, 6, 7, 8, 9, 10)[n]; shell = {5: 1, 6: 1, 7: 2, 8: 4, 9: 7, 10: 12}
        for x in range(21):
            for z in range(21):
                dx, dz = x - 10, z - 10; d = round(math.hypot(dx, dz)); a = abs(dx)
                if z < 5 or d < 5 or d > reach or a < 2: continue
                ang = math.atan2(a, dz); h = shell[d]; rib = (x + z) % 2 == 0
                if d >= 7: h = max(2, round(h * (.3 + .7 * math.cos(ang / 2) ** 2)))
                p.fill(x, 2, z, x, 1 + h, z, s.WALL if d >= 8 else s.TRIM)
                if d >= 8 and d == reach: p.fill(x, 2 + h, z, x, 1 + h + (2 if n < 5 else 3), z, s.FIN if rib else AIR); p.fill(x, 3, z, x, 1 + h, z, s.WALL if rib else s.BACK)
                elif d in (5, 6): p.set(x, 1 + h, z, s.st('create:polished_cut_diorite_stairs', ('east' if dx > 0 else 'west') if a > abs(dz) else 'south'))
        for i in range(max(0, reach - 5)): p.fill(9, 2, 15 + i, 11, 2 + i, 15 + i, s.WALL); [p.set(x, 2 + i, 15 + i, s.st(s.STAIR, 'south')) for x in (9, 10, 11)]     # stair on the axis
        p.fill(7, 1, 7, 13, 1, 13, s.WALL)
        if n >= 2: p.fill(5, 1, 1, 15, 1, 5, s.WALL); p.fill(6, 1, 2, 8, 1, 4, s.WATER); p.fill(12, 1, 2, 14, 1, 4, s.WATER)
        for x in (6, 14): s.cypress(p, x, 6, 3 + n) if n >= 3 else None
        if n >= 4: [s.cypress(p, x, 2, 2 + n) for x in (2, 18)]
        for i in range(2 * n): x = (8, 12)[i % 2]; z = 7 + i // 2; p.set(x, 2, z, f"{s.CHAIR}[facing={'west' if x < 10 else 'east'},half=bottom,shape=straight,waterlogged=false]"); p.tag(x, 2, z, 'sit')
        p.finish(); return s.close(p)

    # ------------------------------------------------------------ last pass
    def close(s, p):
        """Joins the white fins and the gilded bars to what stands behind them."""
        super().close(p); g = lambda *c: p.b.get(c, SUB).split('[')[0]; full = {s.WALL, s.FOOT, s.TRIM, s.BACK, s.DARK, s.PLANK, s.FLOOR}; out = {}
        for (x, y, z), b in p.b.items():
            name = b.split('[')[0]; wall = name == s.FIN
            if not wall and name != s.BARS: continue
            q = {d: g(x + i, y, z + k) for d, (i, k) in DIR.items()}
            near = {d: m in full or m == name or wall and '_fence_gate' in m or not wall and m == s.FIN for d, m in q.items()}
            if wall:
                up = g(x, y + 1, z); hi = 'tall' if up in full or up == s.FIN or up == s.SLAB else 'low'
                out[(x, y, z)] = name + '[' + ','.join(f"{d}={hi if near[d] else 'none'}" for d in sorted(near)) + ',up=true,waterlogged=false]'
            else: out[(x, y, z)] = name + '[' + ','.join(f'{d}={str(near[d]).lower()}' for d in sorted(near)) + ',waterlogged=false]'
        p.b.update(out); return p


Corrino.HUTS = [(Corrino.builder, 5), (Corrino.residence, 5), (Corrino.guardtower, 5)] + colony_huts.huts(Corrino)
STYLES = (Corrino,)
