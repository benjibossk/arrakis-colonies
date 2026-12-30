"""House Atreides on Caladan, two families under one roof table.
Castle (civic, mind, war huts): battered grey stone on mossy rock, a wedge rising to the street like a ship's bow, half-round lattice windows,
round doors inside stepped rings, steep slate roofs on TWO slopes only.
Village (home, works, store, farm huts): triangular timber huts whose roof runs down to the ground, ribs of rust, verdigris and lichen, under ochre trees."""
import re, zlib
import colony_styles as cs
import colony_huts as ch
import panes
from colony_huts import AIR, SUB, SOLID, DIR, OPP, Room

M = 'minecraft:'
LEAF = '_leaves[distance=1,persistent=true,waterlogged=false]'
VILLAGE = ('home', 'works', 'store', 'farm')


def rnd(*a): return zlib.crc32(repr(a).encode()) / 2 ** 32             # same draw on every machine and at every level


class CPlan(cs.Plan):
    """Plan that remembers its hall, and plants the ground just before it is closed."""
    hall = None; roof = ''; style = None

    def finish(s):
        if s.hall and s.style: s.style.green(s)
        super().finish()


class Caladan(ch.Town, cs.Atreides):
    id, name = 'atreides_caladan', 'House Atreides - Caladan'
    desc = 'House Atreides on Caladan: a grey castle rising like a bow above the sea cliff, round doors in stepped rings, slate roofs, and a village of triangular timber huts under the trees.'
    Plan = CPlan
    WALL, FOOT, STAIR, TRIM, DARK = M + 'stone_bricks', M + 'mossy_stone_bricks', M + 'stone_brick_stairs', M + 'polished_andesite', M + 'polished_deepslate'
    PAVE, FLOOR, PLANK = M + 'andesite', M + 'spruce_planks', M + 'dark_oak_planks'
    HEDGE = 'minecraft:oak_leaves[distance=1,persistent=true,waterlogged=false]'
    GLASS, WOOD, WOOD_LOG, LANTERN = 'create:ornate_iron_window_pane', M + 'spruce', M + 'spruce_log', M + 'lantern'
    CHAIR, FENCE, RUG, HOUSES = M + 'dark_oak_stairs', M + 'mossy_cobblestone_wall', M + 'green_carpet', ('atreides',)
    TILE, TILES = M + 'deepslate_tiles', M + 'deepslate_tile_stairs'
    TSTAIR = M + 'polished_andesite_stairs'
    MUD, CINDER = (M + 'mud_bricks', M + 'mud_brick_stairs'), (M + 'cobbled_deepslate', M + 'cobbled_deepslate_stairs')
    RUST, VERD = (M + 'acacia_planks', M + 'acacia_stairs'), (M + 'waxed_weathered_cut_copper', M + 'waxed_weathered_cut_copper_stairs')
    SPRUCE, OAK = (M + 'spruce_planks', M + 'spruce_stairs'), (M + 'dark_oak_planks', M + 'dark_oak_stairs')
    TUFF = (M + 'tuff_bricks', M + 'tuff_brick_stairs')
    MOSS, SLATE, BRICK = (M + 'mossy_cobblestone', M + 'mossy_cobblestone_stairs'), (TILE, TILES), (M + 'granite', M + 'granite_stairs')

    # ------------------------------------------------------------ small tools
    def pane(s, ns): return f"{s.GLASS}[{'east=true,north=false,south=false,west=true' if ns else 'east=false,north=true,south=true,west=false'},waterlogged=false]"
    def slab(s, name, top=False): return f"{name}[type={'top' if top else 'bottom'},waterlogged=false]"
    def free(s, p, x, y, z): return 0 <= x < p.sx and 0 <= z < p.sz and p.b.get((x, y, z), SUB) in (AIR, SUB)
    def lay(s, p, x, y, z, b):
        if s.free(p, x, y, z): p.set(x, y, z, b)

    def banded(s, p, r, y, h, k): return s.mass(p, r, y, h, k, solid=True)

    # ------------------------------------------------------------ roofs: two slopes and two upright gables, never four slopes
    def gable(s, p, r, y, L, R, mat, field, axis='z', recess=False, frame=None, clip=99):
        """L and R give the setback of each slope at every layer; the ridge runs along the axis. Returns the layer above the ridge."""
        x1, z1, x2, z2 = r; (u1, u2), (v1, v2) = ((x1, x2), (z1, z2)) if axis == 'z' else ((z1, z2), (x1, x2))
        lo, hi = ('east', 'west') if axis == 'z' else ('south', 'north')
        def put(u, yy, v, b): p.set(u, yy, v, b) if axis == 'z' else p.set(v, yy, u, b)
        for i in range(clip):
            a, b, na, nb = u1 + L(i), u2 - R(i), u1 + L(i + 1), u2 - R(i + 1)
            if a > b: return y + i
            for v in range(v1, v2 + 1):
                end = v in (v1, v2); block, stair = frame if frame and end else mat(v - v1, v2 - v1, i)
                for u in range(a, b + 1):
                    if a == b: st = block
                    elif u < na: st = s.st(stair, lo) if u == a and 1 <= na - a <= 2 else block
                    elif u > nb: st = s.st(stair, hi) if u == b and 1 <= b - nb <= 2 else block
                    elif u in (a, b): st = block
                    elif end: st = field(u - u1, y + i, v == v1)
                    else: st = s.DARK
                    if recess and end and v == v1 and u not in (a, b) and not (u < na or u > nb):
                        put(u, y + i, v, AIR); put(u, y + i, v + 1, st)
                    elif recess and v == v1 + 1 and a < u < b and v2 - v1 > 2 and na <= u <= nb: continue
                    else: put(u, y + i, v, st)
        return y + clip

    def halfround(s, p, x, y, z, R, room=3, out=0):
        """Half-round window with a small square grid, set in stepped rings; the lit timber room behind it is real."""
        for a in range(-R - 1, R + 2):
            for b in range(0, R + 2):
                d = (a * a + b * b) ** .5
                if d > R + 1.45 or not 0 <= x + a < p.sx: continue
                if d > R + .45: p.set(x + a, y + b, z - out, s.TRIM)
                elif d > R - .6: p.set(x + a, y + b, z - out, AIR); p.set(x + a, y + b, z, AIR); p.set(x + a, y + b, z + 1, s.DARK)
                else:
                    for q in range(z - out, z + 1): p.set(x + a, y + b, q, AIR)
                    p.set(x + a, y + b, z + 1, s.pane(True))
                    for k in range(2, 2 + room): p.set(x + a, y + b, z + k, AIR)
                    p.set(x + a, y + b, z + 2 + room, s.FLOOR); p.set(x + a, y - 1, z + 2, s.FLOOR)
        for a in range(-R - 1, R + 2): p.set(x + a, y - 1, z - out, s.TRIM); p.set(x + a, y - 1, z + 1, s.WALL)
        for a in range(-R + 2, R - 1, 2): s.lantern(p, x + a, y, z + 3, False)

    # ------------------------------------------------------------ the hall: same rooms as the other styles, own shells
    def hall(s, p, r, n, roof, upper=True, kits=(), step=3):
        roof = {'agriculture/husbandry/beekeeper': 'farm', 'craftsmanship/metallurgy/mechanic': 'works'}.get(p.path, roof)   # trades live in the village
        x1, z1, x2, z2 = r; w, d = x2 - x1 + 1, z2 - z1 + 1; c = (x1 + x2) // 2; room = (x1 + 2, z1 + 2, x2 - 2, z2 - 2); up = upper and n >= 3
        a, b = (2 if w < 17 else w // 5), (4 if d < 16 else d // 3); r2 = (x1 + a, z1 + b, x2 - a, z2 - 1); lx = r2[2] - 2; c2 = (r2[0] + r2[2]) // 2
        p.hall, p.roof, p.style, p.n, p.rooms = r, roof, s, n, [(room, 2, 6)]; vil = roof in VILLAGE
        p.fill(x1, 1, z1, x2, 1, z2, s.PAVE)
        (s.hut_shell if vil else s.castle)(p, r, r2, n, up)
        p.fill(room[0], 2, room[1], room[2], 6, room[3], AIR); p.fill(room[0], 1, room[1], room[2], 1, room[3], s.FLOOR); p.fill(room[0], 7, room[1], room[2], 7, room[3], s.PLANK if vil or n < 3 else s.TRIM)
        if up:
            q = (r2[0] + 1, r2[1] + 1, r2[2] - 1, z2 - 2); p.rooms.append((q, 8, 12))
            for x in range(q[0], q[2] + 1):
                for z in range(q[1], q[3] + 1):
                    p.set(x, 7, z, s.FLOOR)
                    for y in range(8, 13):
                        if y < 10 or not (s.skin(p, x, y) if y > 10 else 0) and not (vil and p.b.get((x, y + 1, z), SUB) in (AIR, SUB)): p.set(x, y, z, AIR)
        s.lights(p, r, r2, n, up, vil)
        if up and vil and n == 3:                                      # the terrace front of the upper room is a real wall round its door and windows
            for y in range(8, 13):
                row = [x for x in range(x1, x2 + 1) if p.b.get((x, y, r2[1] + 1), SUB) not in (AIR, SUB)]
                if row and roof != 'store':
                    for x in range(min(row), max(row) + 1):
                        if p.b.get((x, y, r2[1]), SUB) in (AIR, SUB): p.set(x, y, r2[1], s.PLANK if y < 12 else s.DARK)
        if up and not vil:                                             # no side window without its lattice
            for x in (r2[0], r2[2]):
                for z in range(q[1], q[3] + 1):
                    for y in range(8, 13):
                        if p.b.get((x, y, z), SUB) in (AIR, SUB): p.set(x, y, z, s.pane(False))
        s.portal(p, c, z1, n, small=w < 11)
        ax, _, az = p.anchor; keep = {(c, room[1]), (c, room[1] + 1), (ax, az), (ax, az - 1)}
        if upper: keep |= {(lx, room[3]), (lx, room[3] - 1)}
        if w >= 19: keep |= {(x, z) for x in (c - 1, c, c + 1) for z in range(room[1], room[3] - 2)}
        ground = Room(s, p, room, 2, keep)
        if w >= 19:
            for x in (room[0] + 4, room[2] - 4):
                for z in range(room[1] + 4, room[3] - 2, 5): p.fill(x, 2, z, x, 6, z, s.WOOD_LOG + '[axis=y]' if vil else s.TRIM); ground.used.add((x, z))
        for x in range(room[0] + 2, room[2], 4):
            for z in range(room[1] + 1, room[3], 4):
                if p.b.get((x, 6, z)) == AIR: s.lantern(p, x, 6, z)
        above = None
        if up:
            for y in (8, 9): p.fill(c2, y, r2[1] - 1, c2, y, r2[1], AIR)
            p.set(c2, 7, r2[1], s.FLOOR); p.door(c2, 8, r2[1], 'south', s.WOOD)
            p.fill(lx, 2, z2 - 1, lx, 9, z2 - 1, s.WALL); p.ladder(lx, 2, z2 - 2, 8, 'north')
            p.set(c2, 13, (r2[1] + r2[3]) // 2, s.PLANK); s.lantern(p, c2, 12, (r2[1] + r2[3]) // 2)
            above = Room(s, p, (r2[0] + 1, r2[1] + 1, r2[2] - 1, z2 - 2), 8, {(lx, z2 - 2), (lx, z2 - 3), (c2, r2[1] + 1), (c2, r2[1] + 2)})
        for kit in kits[:n]:
            ground.kit(' '.join(q for q in kit.split() if q[0] != '^'))
            if above: above.kit(' '.join(q[1:] for q in kit.split() if q[0] == '^'))
        if roof in ('home', 'civic', 'mind', 'war'): s.dress(p, room, c, w, n, ground)
        return ground

    def skin(s, p, x, y):
        """True on the slope itself, so that a sloping ceiling is never pierced."""
        f = getattr(p, 'slope', None); return bool(f) and (x <= p.hall[0] + f(y - 2) or x >= p.hall[2] - f(y - 2))

    def lights(s, p, r, r2, n, up, vil):
        x1, z1, x2, z2 = r; c = (x1 + x2) // 2
        if vil:
            for z in range(z1 + 3, z2 - 1, 3):
                for x, d in ((x1, 1), (x2, -1)):
                    if p.b.get((x, 4, z), SUB) in (SUB, AIR): x += d
                    for y in (3, 4): p.set(x, y, z, s.pane(False)); p.set(x + d, y, z, AIR) if x in (x1, x2) else None
            for x in range(x1 + 3, x2 - 2, 3):
                for y in (4, 5): p.set(x, y, z2, AIR); p.set(x, y, z2 - 1, s.pane(True))
        else:
            zs = range(z1 + 4, z2 - 2, 6)
            for z in zs:                                               # low half-round windows between sloped buttresses
                for x, f in ((x1 + 1, 'west'), (x2 - 1, 'east')):
                    for q in (-1, 0, 1): p.set(x, 4, z + q, s.pane(False)); p.set(x, 5, z + q, s.pane(False))
                    p.set(x, 6, z, s.pane(False)); p.set(x, 6, z - 1, s.st(s.TSTAIR, 'north', 'top')); p.set(x, 6, z + 1, s.st(s.TSTAIR, 'south', 'top'))
            for z in [z1 + 1] + [z + 3 for z in zs if z + 3 < z2]:
                for x, f in ((x1, 'east'), (x2, 'west')): p.fill(x, 2, z, x, 6, z, s.WALL); p.set(x, 7, z, s.st(s.STAIR, f))
            for x in range(x1 + 4, x2 - 3, 4): [p.set(x, y, z2 - 1, s.pane(True)) for y in (4, 5, 6)]
        if up:
            for z in range(r2[1] + 2, r2[3] - 1, 3):
                for lo, hi in ((x1, r2[0]), (r2[2], x2)):
                    cells = [x for x in range(lo, hi + 1) if p.b.get((x, 10, z), SUB) not in (AIR, SUB)]
                    if not cells or len(cells) > 3: continue
                    for y in (9, 10):
                        for x in cells: p.set(x, y, z, AIR)
                        p.set(cells[0] if lo == x1 else cells[-1], y, z, s.pane(False))
            for x in range(r2[0] + 2, r2[2] - 1, 2):
                if abs(x - (r2[0] + r2[2]) // 2) > 1:
                    for y in (9, 10): p.set(x, y, r2[1], s.pane(True))

    # ------------------------------------------------------------ the village
    def steep(s, w, top, a=99):
        """Slope of the triangular hut: nearly upright at the ground, straight to the ridge above the ceiling."""
        half = (w - 1) // 2
        def f(i):
            if i < 6: return i // 3
            q = 2 + (i - 6) * (half - 1) // max(1, top - 6)
            return min(q, a) if i < 9 else min(q, a + 1) if i < 11 else q
        return f

    def skinmat(s, p):
        """Ribs of the roof: a dark batten every third course, patches of rust, verdigris or lichen between them."""
        if p.n == 1: return lambda v, m, i: s.OAK if v % 3 == 0 else s.MOSS if rnd(p.path, v, i // 3) < (.6 if p.roof == 'farm' else .15) else s.SPRUCE   # plain boards; the paint comes later
        k = s.kind(p); base, spots, rib = {'home': ((s.TUFF, s.SPRUCE, s.TUFF)[k], (s.RUST, (s.VERD, s.TUFF, s.MUD)[k]), s.OAK), 'works': ((s.MUD, s.MUD, s.CINDER)[k], (s.RUST, (s.CINDER, s.VERD, s.MUD)[k]), s.OAK),
                            'store': (s.SPRUCE, (s.OAK, s.VERD), s.OAK), 'farm': (s.MOSS, (s.SPRUCE, s.MOSS), s.OAK)}[p.roof]
        def f(v, m, i):
            if rnd(v, i // 2, 11) < .42 - i * .07: return s.MOSS                        # lichen climbs from the ground
            q = rnd(p.path, v // 2, i // 3)
            if v % 4 == 0 and q > .12: return rib
            return spots[0] if q < .26 else spots[1] if q < .42 or rnd(v, i, 5) < .06 else base
        return f

    def field(s, p, w):
        """Gable wall: dark posts, timber boards, a crown of lichen-grown stone."""
        c = (w - 1) / 2; stone = {'home': s.WALL, 'works': M + 'granite', 'store': M + 'spruce_planks', 'farm': M + 'mossy_cobblestone'}[p.roof]
        def f(u, y, front):
            if y in (7, 13): return s.WOOD_LOG + '[axis=x]'
            if abs(u - c) in (3, 6, 9): return M + 'stripped_spruce_log[axis=y]' if p.roof == 'works' else s.WOOD_LOG + '[axis=y]'
            return stone if y > 13 or y < 4 else s.FLOOR if p.roof != 'home' else s.PLANK
        return f

    def kind(s, p): return int(rnd(p.path, 'kind') * 3)               # three builds per family, so that a street never repeats itself

    def frame(s, p): return s.OAK if p.n == 1 else {'home': s.RUST, 'works': s.OAK, 'store': s.VERD, 'farm': s.SPRUCE}[p.roof]

    def hut_shell(s, p, r, r2, n, up):
        x1, z1, x2, z2 = r; w, d = x2 - x1 + 1, z2 - z1 + 1; half = (w - 1) // 2; a = r2[0] - x1; c = (x1 + x2) // 2
        mat, field, fr = s.skinmat(p), s.field(p, w), s.frame(p); roof = p.roof
        tall = max(half + 9, half * 2 + 3 if w < 19 else half + 11); one = lambda i: i // 3 if i < 6 else i - 4
        A = lambda q, f, g=None, **k: s.gable(p, q, 2, f, g or f, mat, field, recess=True, frame=fr, **k)
        if roof == 'store': return s.barn(p, r, r2, n, up, mat, field, fr)
        if roof == 'farm':                                             # one long slope down to the pasture, one upright side
            f = {1: lambda i: i // 3 if i < 6 else 2 * (i - 5) + 1, 2: one, 3: s.steep(w, half + 9, a), 4: s.steep(w, half + 10, a), 5: s.steep(w, half + 12, a)}[n]
            g = (lambda i: i // 6 + max(0, i - 9) // 3) if n in (1, 3) else (lambda i: i // 6) if n == 2 else f
            p.slope = f
            if n == 3: A((x1, z1, x2, r2[1] - 1), one, clip=6); p.fill(x1 + 1, 7, z1, x2 - 1, 7, r2[1] - 1, s.PLANK); t = A((x1, r2[1], x2, z2), f, g)
            else: t = A(r, f, g)
            if n >= 4: s.loggia(p, r, r2, f, t)
            if n in (2, 4): s.stack(p, x2 - 4 if n == 2 else x1 + 1, z2 - 3, 4, 8, t - 1, cap='slab')
            if n == 5:
                k = s.kind(p)
                if k: s.silo(p, x2 - 4 if k == 1 else x1 + 1, z2 - 5, t + 1)
                else: s.stack(p, x2 - 3, z2 - 4, 3, 9, t - 2)
                s.nest(p, c, z1, t, 2)
            return
        if n == 1: t = A(r, one)
        elif n == 2:                                                   # tall front, low tail
            m = z1 + d // 2; A((x1, m, x2, z2), one); t = A((x1, z1, x2, m), s.steep(w, tall)) if roof == 'home' else None
            if roof == 'works': A((x1, z1, x2, m), one, clip=6); p.fill(x1 + 1, 7, z1, x2 - 1, 7, m, s.PLANK); s.eave(p, x1 + 1, x2 - 1, z1, m)
        elif n == 3:                                                   # low front with a terrace, tall triangle behind
            f = s.steep(w, tall, a); p.slope = f; A((x1, z1, x2, r2[1] - 1), one, clip=6); p.fill(x1 + 1, 7, z1, x2 - 1, 7, r2[1] - 1, s.PLANK) if up else None
            t = A((x1, r2[1] if up else z1 + 4, x2, z2), f)
            if not up: p.fill(x1 + 1, 7, z1, x2 - 1, 7, z1 + 3, s.PLANK)
            s.eave(p, x1 + 1, x2 - 1, z1, r2[1] - 1, rail=True)
        else:
            f = s.steep(w, tall + 4 * (n > 4), a); p.slope = f; k = s.kind(p)
            if k == 1:                                                 # the back half rises above the front
                g = s.steep(w, tall + (4 if n < 5 else 9), a); A((x1, r2[3] - 3 if d > 11 else r2[3] - 2, x2, z2), g); t = A((x1, z1, x2, r2[3] - 3 if d > 11 else r2[3] - 2), f)
            elif k == 2 and up: t = A(r, f, lambda i: i // 7 if i < 11 else 1 + (i - 10) // 2)    # one long slope, one upright side
            else: t = A(r, f)
            if up: s.loggia(p, r, r2, f, t)
            if k == 0 or n > 4 and k == 1: s.nest(p, c, z1, t, n - 3)
            if n > 4 and roof == 'home' and k != 2: s.dormers(p, r, r2, f)
            if n > 4 and roof == 'home': s.stack(p, x1 + 1, z2 - 2, 2, 9, t - 4)
        t = t or 12
        if roof == 'works':
            s.stack(p, x2 - 3, z2 - 4, 3, 7 if n < 3 else 9, {1: 11, 2: 15, 3: t + 1, 4: t, 5: t + 3}[n])
            if n == 5 and s.kind(p) != 1: s.stack(p, x1 + 1, z2 - 4, 3 - (s.kind(p) == 2), 9, t - 4)
            if n == 5: s.gantry(p, r)

    def eave(s, p, x1, x2, z1, z2, rail=False):
        """Flat boarded roof of the low part; a parapet when people walk on it."""
        for z in range(z1, z2 + 1):
            for x in (x1, x2): s.lay(p, x, 8, z, s.WOOD + '_fence' if rail else s.slab(M + 'dark_oak_slab'))
        for x in range(x1, x2 + 1): s.lay(p, x, 8, z1, s.WOOD + '_fence' if rail else s.slab(M + 'dark_oak_slab'))

    def loggia(s, p, r, r2, f, t):
        """The roof runs on to the street over an open balcony, a dark triangle above the door."""
        x1, z1, x2, z2 = r; c = (x1 + x2) // 2; top = 11 if x2 - x1 < 16 else 12
        for y in range(8, top + 1):
            q = f(y - 2) + 1
            for x in range(x1 + q, x2 - q + 1): p.fill(x, y, z1, x, y, r2[1] - 1, AIR)
        for z in range(z1 + 1, r2[1]): p.fill(x1 + 3, 7, z, x2 - 3, 7, z, s.FLOOR)
        for x in range(x1 + f(6) + 1, x2 - f(6)): p.set(x, 7, z1 + 1, s.WOOD_LOG + '[axis=x]'); p.set(x, 8, z1 + 1, s.WOOD + '_fence')
        for x in range(r2[0] + 1, r2[2]):                              # the upper front wall, set back
            for y in range(8, top + 2):
                if x1 + f(y - 2) < x < x2 - f(y - 2): p.set(x, y, r2[1], s.FLOOR if (x - c) % 3 else s.WOOD_LOG + '[axis=y]')
        s.lantern(p, c, top, z1 + 2) if r2[1] - z1 > 3 else None

    def nest(s, p, c, z, t, k):
        """Palisade crate riding the ridge, with its mast: the signature of the hunting camp."""
        L = 1 + 2 * k; y = t - 1
        for q in range(z, min(z + L, p.sz)):
            for x in (c - 1, c, c + 1): p.set(x, y, q, s.WOOD_LOG + '[axis=x]')
            for x in (c - 1, c + 1): p.set(x, y + 1, q, s.WOOD + '_fence')
            p.set(c, y + 1, q, s.PLANK if q % 2 else s.WOOD_LOG + '[axis=y]')
            if k > 1: p.set(c, y + 2, q, s.slab(M + 'dark_oak_slab') if q % 2 else s.WOOD + '_fence')
        p.set(c, y + 2, z + 1, s.WOOD + '_fence')
        if k > 1: p.set(c, y + 3, z + 1, M + 'lightning_rod[facing=up,powered=false,waterlogged=false]')

    def dormers(s, p, r, r2, f):
        """Two small triangles leaning out of the slopes."""
        x1, z1, x2, z2 = r; m = (r2[1] + r2[3]) // 2 + 1
        for side, lo, hi in (('w', x1, r2[0]), ('e', r2[2], x2)):
            for i in range(3):
                for z in range(m - 2 + i, m + 3 - i):
                    for x in range(lo + 1, hi) if i < 3 else (): p.set(x, 9 + i, z, s.PLANK if abs(z - m) < 2 - i else s.st(s.RUST[1], 'south' if z < m else 'north') if z != m else s.RUST[0])
            x = lo + 1 if side == 'w' else hi - 1
            for i in range(9, 11): p.set(x, i, m, s.pane(False))
            q = lo if side == 'w' else hi
            for z in range(m - 2, m + 3): s.lay(p, q, 8, z, s.st(M + 'dark_oak_stairs', 'east' if side == 'w' else 'west', 'top'))

    def stack(s, p, x, z, w, y, top, cap='fire'):
        """Square chimney of field stone."""
        x2, z2 = x + min(w, 3) - 1, z + min(w, 3) - 1; top = max(top, y + 2)
        p.fill(x, y, z, x2, top, z2, M + 'cobblestone'); p.ring(x, z, x2, z2, top - 1, top - 1, s.DARK)
        for i in range(y, top - 1, 3): p.set(x, i, z, M + 'mossy_cobblestone'); p.set(x2, i + 1, z, M + 'mossy_cobblestone')
        if cap == 'fire': p.set(x + 1, top, z + 1, ch.CAMPFIRE)
        else: p.fill(x, top + 1, z, x2, top + 1, z2, s.slab(M + 'cobblestone_slab'))

    def silo(s, p, x, z, t):
        """Grain tower, boarded, under its own little triangle."""
        for y in range(8, t):
            p.ring(x, z, x + 3, z + 4, y, y, s.FLOOR if y % 4 else s.WOOD_LOG + '[axis=x]')
            for a in (x, x + 3):
                for b in (z, z + 4): p.set(a, y, b, s.WOOD_LOG + '[axis=y]')
            p.fill(x + 1, y, z + 1, x + 2, y, z + 3, s.DARK)
        s.gable(p, (x, z, x + 3, z + 4), t, lambda i: i // 2, lambda i: i // 2, lambda *a: s.OAK, lambda u, y, f: s.PLANK, frame=s.SPRUCE)

    def gantry(s, p, r):
        """Lifting beam run out over the street."""
        x1, z1, x2, z2 = r; c = (x1 + x2) // 2; z0 = max(0, z1 - 2)
        for z in range(z0, z1 + 3): p.set(c, 12, z, s.WOOD_LOG + '[axis=z]')
        p.set(c, 11, z0, M + 'chain[axis=y,waterlogged=false]'); p.set(c, 10, z0, s.LANTERN + '[hanging=true,waterlogged=false]')

    def barn(s, p, r, r2, n, up, mat, field, fr):
        """Store: the ridge runs along the street, the long roof comes down to the passers-by."""
        x1, z1, x2, z2 = r; w, d = x2 - x1 + 1, z2 - z1 + 1; c = (x1 + x2) // 2; b = r2[1] - z1
        A = lambda q, f, g, **k: s.gable(p, q, 2, f, g, mat, lambda u, y, front: s.PLANK if (u % 3 or y in (7, 13)) else s.WOOD_LOG + '[axis=y]', axis='x', frame=fr, **k)
        back = lambda i: 0 if i < (12 if up else 6) else (i - (11 if up else 5)); low = lambda i: 0 if i < 5 else 1 + (i - 5)
        lean = lambda i: 0 if i < 5 else min(b, 1 + (i - 5)) if i < 11 and up else max(b if up else 0, 1 + (i - 5))
        if n == 1: t = A(r, *(lambda i, q=max(1, d // 11): 0 if i < 5 else q * (i - 5) + 1,) * 2)
        elif n == 2: m = z1 + d // 2; t = A((x1, z1, x2, m), low, low); A((x1, m, x2, z2), low, low)
        elif n == 3: t = A(r, lean, back)
        else:
            t = A(r, lean, back)
        if n >= 3:
            e = min(b + 3, d - 4)
            for x, h in {3: ((c, 3),), 4: ((x1 + 3, 3), (x2 - 3, 3)), 5: ((x1 + 3, 3), (c, 5), (x2 - 3, 3)) if w > 14 else ((c, 5),)}[n]:
                s.gable(p, (x - h // 2 - 1, z1, x + h // 2 + 1, z1 + e), 8, lambda i: i // 2, lambda i: i // 2, lambda v, m, i: s.VERD if v % 3 else s.OAK, lambda u, y, f: s.PLANK, frame=fr)
                p.fill(x, 9, z1, x, 10, z1, AIR); p.fill(x, 9, z1 + 1, x, 10, z1 + 1, s.pane(True))
            if up:
                for x in range(r2[0], r2[2] + 1):
                    for y in range(12, 7, -1):
                        if p.b.get((x, y + 1, r2[1]), SUB) not in (AIR, SUB): p.set(x, y, r2[1], s.PLANK)
                p.fill(c, 8, z1 + 2, c, 9, r2[1] - 1, AIR); p.set(c, 7, r2[1] - 1, s.FLOOR)
        if n >= 4: s.stack(p, x2 - 3, z2 - 3, 3, 8, t + 1, cap='slab')
        if n >= 5 and d > 12:                                          # clerestory riding the ridge
            q = self_ridge(p, x1 + 1, t); t = s.gable(p, (x1 + 3, q - 2, x2 - 3, q + 2), t - 2, lambda i: i // 2, lambda i: i // 2, mat, lambda u, y, front: s.pane(False) if u == 2 else s.PLANK, axis='x', frame=fr)
        if n >= 5:
            for x in range(x1 + 3, x2 - 2, 2): s.lay(p, x, t, self_ridge(p, x, t), s.WOOD + '_fence')

    # ------------------------------------------------------------ the castle
    def castle(s, p, r, r2, n, up):
        x1, z1, x2, z2 = r; s.mass(p, r, 2, 2, (2, 2, 2, 2), solid=True); q = (x1 + 1, z1 + 1, x2 - 1, z2 - 1); K = (s.KEEP,) * 4
        s.mass(p, q, 4, 4, K, solid=True)
        if n >= 3 or p.roof == 'war': p.fill(x1 + 1, 7, z1 + 1, x2 - 1, 7, z2 - 1, s.TRIM)
        if up: s.mass(p, r2, 8, 6, (s.KEEP, s.KEEP, 5, 5), solid=True)
        getattr(s, 'c_' + p.roof)(p, r, r2, n, up)

    def crenel(s, p, r, y, corbel=True):
        """Heavy parapet on corbels, wide merlons."""
        x1, z1, x2, z2 = r
        p.ring(x1, z1, x2, z2, y, y, s.TRIM)
        for x in range(x1, x2 + 1):
            for z in range(z1, z2 + 1):
                if (x in (x1, x2) or z in (z1, z2)) and ((x - x1) % 4 < 2 or x in (x1, x2)) and ((z - z1) % 4 < 2 or z in (z1, z2)): p.set(x, y + 1, z, s.WALL)

    def cornice(s, p, r, y):
        """Overhanging slab, a hard shadow line under it."""
        x1, z1, x2, z2 = r; p.stairs(x1, z1, x2, z2, y, s.STAIR, top=True); p.fill(x1 + 1, y, z1 + 1, x2 - 1, y, z2 - 1, s.WALL)

    def slates(s, p, r, y, L, axis='z', stone=None):
        return s.gable(p, r, y, L, L, lambda v, m, i: s.SLATE, lambda u, yy, f: stone or s.WALL, axis=axis, frame=s.SLATE)

    def shed(s, p, r, y, h):
        """One slate slope falling to the back, the upright face to the street."""
        x1, z1, x2, z2 = r; d = z2 - z1
        for z in range(z1, z2 + 1):
            t = h - 1 - (z - z1) * (h - 1) // max(1, d); nx = h - 1 - (z + 1 - z1) * (h - 1) // max(1, d) if z < z2 else -1
            for x in range(x1, x2 + 1):
                p.fill(x, y, z, x, y + t, z, s.WALL); p.set(x, y + t, z, s.st(s.TILES, 'north') if nx < t else s.TILE)

    def prow(s, p, x1, x2, zf, zk, zb, y0, y1, h, R):
        """The bow: a hull leaning out over the terrace, then an upright face with the half-round window, the roof running down behind it.
        zf front face, zk wall of the keep below, zb back; hull from y0, solid block from y1."""
        o = zk - zf; top = y1 + h - 1; c = (x1 + x2) // 2
        for y in range(y0, y1 + h):
            f = max(zf, zk - (y - y0) - 1); g = max(zf, f - 1)
            for z in range(f, zb + 1 if y >= y1 else zk):
                t = top - max(0, z - zf - 2) * (h - 2) // max(1, zb - zf - 2)
                if y > t: continue
                edge = z == zf                                        # bevelled corners of the bow
                for x in range(x1 + edge, x2 + 1 - edge):
                    st = s.TRIM if z == f and (x - x1) % 4 == 0 or x in (x1, x2) and (y - y1) % 5 == 4 else s.WALL      # ribs on the bow, board marks on its flanks
                    if y == t: tn = top - max(0, z + 1 - zf - 2) * (h - 2) // max(1, zb - zf - 2); st = s.TILE if z > zf + 1 and x1 < x < x2 else s.TRIM; st = s.st(s.TILES if x1 < x < x2 else s.TSTAIR, 'north') if tn < t and z < zb else st
                    elif z == f and f > zf: st = s.st(s.STAIR, 'south', 'top')
                    p.set(x, y, z, st)
        if R:
            cy = max(y0 + o + 1, top - R - 3); s.halfround(p, c, cy, zf, R, room=2)
            for y in range(cy + R + 3, top): p.fill(x1 + 1, y, zf, x2 - 1, y, zf, s.DARK if (top - y) % 2 else s.WALL)
            for x in (x1 + 1, x2 - 1): p.fill(x, y0 + o, zf, x, top, zf, s.TRIM)
        return top

    def tower(s, p, r, y, h, cap, k=6):
        """Battered tower; cap = 'gable' (steep slate, two slopes), 'crenel' or 'shed'."""
        t = s.mass(p, r, y, h, (k,) * 4, solid=True); y += h; x1, z1, x2, z2 = t
        for i in range(3, h - 2, 5): p.fill((r[0] + r[2]) // 2, y - h + i, r[1], (r[0] + r[2]) // 2, y - h + i + 1, r[1] + 1, AIR); p.fill((r[0] + r[2]) // 2, y - h + i, r[1] + 1, (r[0] + r[2]) // 2, y - h + i + 1, r[1] + 1, s.pane(True))
        o = (max(0, x1 - 1), max(0, z1 - 1), min(p.sx - 1, x2 + 1), min(p.sz - 1, z2 + 1)); s.cornice(p, o, y)
        if cap == 'crenel': s.crenel(p, o, y + 1)
        elif cap == 'shed': s.shed(p, o, y + 1, 5)
        else: s.slates(p, o, y + 1, lambda i: i // 2)

    def c_civic(s, p, r, r2, n, up):
        x1, z1, x2, z2 = r; w = x2 - x1 + 1; q = (x1, z1 + 1, x2, z2); c = (x1 + x2) // 2; k = (r2[0] - 1, r2[1] - 1, r2[2] + 1, z2)
        if n < 3 or not up: s.cornice(p, q, 8)
        if n == 1: s.shed(p, (x1 + 3, r2[1], x2 - 3, z2 - 1), 9, 3)
        elif n == 2: s.crenel(p, (x1, z1 + 1, x2, r2[1] - 1), 9); s.slates(p, (x1, r2[1] - 1, x2, z2), 9, lambda i: i, axis='x')
        elif n == 3: s.crenel(p, (x1 + 1, z1 + 1, x2 - 1, r2[1]), 8); s.cornice(p, k, 14); s.shed(p, (k[0] + 1, k[1] + 1, k[2] - 1, k[3]), 15, 5)
        elif n == 4:
            s.crenel(p, (x1 + 1, z1 + 1, x2 - 1, r2[1]), 8); R = 3 if w > 19 else 2; s.prow(p, k[0], k[2], r2[1] - 2, r2[1], z2 - 1, 12, 14, 8 if w > 19 else 7, R)
        else:
            s.crenel(p, (x1 + 1, z1 + 1, x2 - 1, r2[1]), 8); o = 6 if w > 19 else 3; R = 6 if w > 19 else 3
            s.prow(p, k[0], k[2], r2[1] - o, r2[1], z2 - 5 if w > 19 else z2 - 1, 11, 14, 17 if w > 19 else 11, R)
            if w > 19: s.tower(p, (c - 4, z2 - 8, c + 4, z2 - 1), 14, 15, 'gable', 8)
            for a, b in ((x1 + 1, k[0] - 1), (k[2] + 1, x2 - 1)):      # shoulders holding the hull
                if b - a >= 1: p.fill(a, 8, r2[1] + 1, b, 13, z2 - 1, s.WALL); s.shed(p, (a, r2[1] + 1, b, z2 - 1), 14, 5)
        for x in (x1 + 1, x2 - 1): p.fill(x, 8, z2 - 1, x, 8, z2 - 1, s.WALL)

    def c_mind(s, p, r, r2, n, up):
        x1, z1, x2, z2 = r; w = x2 - x1 + 1; q = (x1, z1 + 1, x2, z2); c = (x1 + x2) // 2; k = (r2[0] - 1, r2[1] - 1, r2[2] + 1, z2); st = lambda i: i * 2 // 3
        if n < 3 or not up: s.cornice(p, q, 8)
        base = 14 if up else 9; g = k if up else (x1 + 1, z1 + 1, x2 - 1, z2 - 1)
        if n == 1: s.shed(p, (x1 + 1, z1 + 3, x2 - 1, z2 - 1), 9, 4)
        elif n == 2: s.slates(p, (x1 + 1, z1 + 2, x2 - 1, z2 - 1), 9, lambda i: i); s.halfround(p, c, 10, z1 + 2, 2 if w > 12 else 1, room=1)
        elif n == 3:
            if up: s.crenel(p, (x1 + 1, z1 + 1, x2 - 1, r2[1]), 8); s.cornice(p, k, 14); s.slates(p, k, 15, lambda i: i, axis='x')
            else: s.slates(p, (x1, z1 + 3, x2, z2), 9, st, axis='x'); s.crenel(p, (x1, z1 + 1, x2, z1 + 4), 9)
        else:
            zf = r2[1] - (3 if n == 5 else 1) if up else z1 + 2; R = min((g[2] - g[0]) // 2 - 2, 5 if w > 20 else 3)
            if up:
                s.crenel(p, (x1 + 1, z1 + 1, x2 - 1, r2[1]), 8)
                for i, z in enumerate(range(r2[1] - 1, zf - 1, -1)): p.fill(k[0], 11 + i, z, k[2], 13, z, s.WALL); p.fill(k[0], 11 + i, z, k[2], 11 + i, z, s.st(s.STAIR, 'south', 'top'))
                s.cornice(p, (k[0], zf, k[2], z2), 14); base = 15
            wall = 2 if n == 4 else 4; p.fill(g[0], base, zf, g[2], base + wall - 1, z2 - 1, s.WALL)
            t = s.slates(p, (g[0], zf, g[2], z2 - 1), base + wall, (lambda i: i) if n == 4 else st); s.halfround(p, c, base + 1, zf, max(2, R), room=2)
            for x in (g[0], g[2]):                                     # stone piers clasping the gable
                p.fill(x, base, zf, x, base + wall + 1, zf + 1, s.TRIM)
            if n == 5:
                m = 3 if w > 16 else 2; k = 0 if w > 22 else s.kind(p)
                if k == 0: s.tower(p, (c - m, z2 - 2 * m - 1, c + m, z2 - 1), base + wall, t - base - wall + 1, 'gable', 99)
                elif k == 1: [s.stack(p, x, z2 - 4, 3, base + wall, t + 2) for x in (g[0], g[2] - 2)]
                else: s.tower(p, (g[2] - 4, zf + 3, g[2], zf + 7), base, t - base + 2, 'gable', 99)

    def c_war(s, p, r, r2, n, up):
        x1, z1, x2, z2 = r; w = x2 - x1 + 1; q = (x1, z1 + 1, x2, z2); c = (x1 + x2) // 2; k = (r2[0] - 1, r2[1] - 1, r2[2] + 1, z2); f = min(3, r2[1] - z1 - 1)
        A, B = (x1, z1, x1 + 3, z1 + f), (x2 - 3, z1, x2, z1 + f); base = 14 if up else 9
        if not up: s.cornice(p, q, 8)
        if n == 1: s.crenel(p, q, 9)
        elif n == 2: s.crenel(p, q, 9); [s.tower(p, t, 8, 5, 'crenel', 99) for t in (A, B)]
        elif n == 3:                                                   # timber hoarding round the head of the keep
            m = k if up else (x1, z1 + 3, x2, z2)
            if up: s.crenel(p, (x1 + 1, z1 + 1, x2 - 1, r2[1]), 8)
            p.fill(m[0], base, m[1], m[2], base + 2, m[3], s.FLOOR); p.ring(*m, base, base, s.WOOD_LOG + '[axis=x]')
            for x in range(m[0], m[2] + 1, 2): p.set(x, base + 1, m[1], AIR); p.set(x, base + 1, m[1] + 1, s.DARK)
            s.slates(p, m, base + 3, lambda i: i, axis='x', stone=s.PLANK)
        elif n == 4:
            if up: s.crenel(p, (x1 + 1, z1 + 1, x2 - 1, r2[1]), 8); s.cornice(p, k, 14); s.crenel(p, k, 15)
            else: s.crenel(p, q, 9)
            s.tower(p, A, 8, 6, 'crenel', 99); s.tower(p, B, 8, 14, 'gable', 99)
        else:
            if up: s.crenel(p, (x1 + 1, z1 + 1, x2 - 1, r2[1]), 8)
            s.prow(p, k[0] + 1, k[2] - 1, r2[1] - 1 if up else z1 + 3, r2[1] if up else z1 + 4, z2 - 1, 13 if up else 9, base, 8, 2)
            k = 0 if p.path == 'military/barracks' else s.kind(p)
            s.tower(p, A, 8, 12 if k != 1 else 7, 'gable' if k != 1 else 'crenel', 99); s.tower(p, B, 8, (12, 17, 9)[k], 'gable' if k != 2 else 'crenel', 99)

    # ------------------------------------------------------------ doors
    def portal(s, p, x, z, n, small=False):
        s.door_hut(p, x, z, n) if p.roof in VILLAGE else s.door_ring(p, x, z, n, small)

    def door_ring(s, p, x, z, n, small):
        """Wooden door in a round recess of stepped rings, between two piers that carry a corbelled lintel."""
        R = 2 if small else 3; w = R + 1 if small else R + 2; h = 4 + R; cy = 2 + (R > 2); f = z - 1 if z else z
        p.fill(x - w, 2, z, x + w, h + 1, z + 1, s.WALL)
        for a in range(-R, R + 1):
            for y in range(2, h + 1):
                d = (a * a + (y - cy) ** 2) ** .5
                if d > R + .5: continue
                if d > R - .55: p.set(x + a, y, z, s.TRIM)
                elif d > R - 1.5 and R > 2: p.set(x + a, y, z, AIR); p.set(x + a, y, z + 1, s.DARK)
                else: p.set(x + a, y, z, AIR); p.set(x + a, y, z + 1, M + 'stripped_dark_oak_log[axis=y]' if a else s.PLANK)
        for a in (-1, 1): p.set(x + a, 2, z, AIR) if R < 3 else None
        p.fill(x, 2, z, x, 3, z, AIR); p.door(x, 2, z + 1, 'south', s.WOOD); p.fill(x, 2, z + 2, x, 3, z + 2, AIR)
        if f < z:
            for a, g in ((-w, 'east'), (w, 'west')):
                p.fill(x + a, 2, f, x + a, 3, f, s.TRIM); p.set(x + a, 4, f, s.st(s.TSTAIR, 'south')); b = a + (1 if a < 0 else -1)
                p.fill(x + a, h, f, x + a, h + 1, f, s.WALL); p.set(x + a, h - 1, f, s.st(s.STAIR, 'south', 'top')); p.set(x + b, h, f, s.st(s.STAIR, 'west' if a < 0 else 'east', 'top'))
            p.fill(x - w, h + 1, f, x + w, h + 1, f, s.TRIM)
            if n >= 2 and not small: [s.hang(p, x + a, 6, f) for a in (-w, w)]
            if n >= 3: s.lantern(p, x, h, f)
        if n >= 3 and not small and p.sx > 24:                         # tall hangings on the walls of the great halls
            for a in (-w - 3, w + 3): p.fill(x + a - 1, 2, z, x + a + 1, 7, z + 1, s.WALL); s.hanging(p, x + a, 6, z - 1)

    def hang(s, p, x, y, z):
        """One hawk banner on a pier."""
        p.fill(x, 4, z, x, y - 1, z, AIR); p.set(x, 4, z, s.st(s.TSTAIR, 'south')); p.banner(x, y - 1, z, 'north', 'atreides') if s.free(p, x, y - 1, z) else None

    def door_hut(s, p, x, z, n):
        """Painted door panel of the hero hut: two splayed posts, a slot of amber glass over the leaf."""
        post = (M + 'waxed_oxidized_cut_copper', M + 'yellow_terracotta', M + 'red_terracotta')[int(rnd(p.path) * 3)] if n > 1 else s.WOOD_LOG + '[axis=y]'
        p.fill(x - 2, 2, z, x + 2, 6, z, AIR)
        p.fill(x - 2, 2, z + 1, x + 2, 6, z + 1, s.PLANK); p.fill(x, 4, z + 1, x, 5, z + 1, M + 'orange_stained_glass')
        for a in (-1, 1): p.fill(x + a, 2, z, x + a, 4, z, post); p.set(x + 2 * a, 5, z, post); p.set(x + a, 5, z, s.st(M + 'dark_oak_stairs', 'east' if a < 0 else 'west', 'top')); p.set(x + a, 6, z, s.WOOD_LOG + '[axis=x]')
        p.set(x, 6, z, s.WOOD_LOG + '[axis=x]'); s.lantern(p, x, 5, z)
        p.door(x, 2, z + 1, 'south', s.WOOD); p.fill(x, 2, z + 2, x, 3, z + 2, AIR)
        if n >= 4 and p.roof == 'home' and z: s.lay(p, x, 1, z - 1, s.PAVE)

    # ------------------------------------------------------------ the three huts of the first draft, on the same hall
    def residence(s, n):
        p = CPlan('home', 'fundamentals/residence', 'blockhutcitizen', 13, 13, (9, 2, 9)); p.fill(0, 1, 0, 12, 1, 0, s.PAVE)
        s.hall(p, (0, 1, 12, 12), n, 'home', True, ['bed craft furnace barrel', 'bed #dine', 'bed ^barrel', '^bed rack', '^bed pot']); p.finish(); return s.close(p)

    def builder(s, n):
        p = CPlan('builder', 'fundamentals/builder', 'blockhutbuilder', 15, 15, (11, 2, 12)); p.fill(4, 1, 0, 10, 1, 4, s.PAVE)
        s.hall(p, (0, 5, 14, 14), n, 'works', True, ['rack*2 craft cutter', 'rack', 'rack ^barrel ^carto', 'rack', 'rack ^rack'])
        p.fill(1, 2, 1, 2, 2, 3, s.WOOD_LOG + '[axis=z]'); p.fill(12, 2, 1, 13, 2, 2, M + 'cobblestone')
        if n >= 2: p.fill(1, 3, 1, 1, 3, 3, s.WOOD_LOG + '[axis=z]'); p.set(12, 3, 1, s.TRIM)
        if n >= 3: p.fill(12, 2, 3, 13, 1 + min(n, 4) - 1, 3, s.TILE)
        p.finish(); return s.close(p)

    def lookout(s, p, r, y, n):
        """Head of the guard tower: fire platform, timber hoarding, slate gable, crenels and gable, bow with the round window."""
        x1, z1, x2, z2 = r; o = (max(0, x1 - 1), max(0, z1 - 1), min(8, x2 + 1), 8)
        if n == 1: s.crenel(p, r, y); p.set((x1 + x2) // 2, y, (z1 + z2) // 2, s.TRIM); p.set((x1 + x2) // 2, y + 1, (z1 + z2) // 2, ch.CAMPFIRE); return
        s.cornice(p, o, y); y += 1; c = (o[0] + o[2]) // 2
        if n == 2:
            for x in range(o[0], o[2] + 1, 2):
                for z in (o[1], o[3]): p.fill(x, y, z, x, y + 2, z, s.WOOD_LOG + '[axis=y]')
            for z in range(o[1] + 1, o[3]): [p.set(x, y, z, s.WOOD + '_fence') for x in (o[0], o[2])]
            for x in range(o[0] + 1, o[2], 2): [p.set(x, y, z, s.WOOD + '_fence') for z in (o[1], o[3])]
            s.gable(p, o, y + 3, lambda i: i, lambda i: i, lambda *a: s.OAK, lambda u, q, f: s.PLANK, frame=s.SPRUCE)
        elif n == 3: p.fill(o[0], y, o[1], o[2], y + 2, o[3], s.WALL); [p.set(x, y + 1, o[1], s.pane(True)) for x in (c - 2, c, c + 2)]; s.slates(p, o, y + 3, lambda i: i * 2 // 3)
        elif n == 4: s.crenel(p, o, y); s.tower(p, (o[0] + 1, o[1] + 3, o[2] - 1, o[3]), y, 5, 'gable', 99)
        else: s.prow(p, o[0], o[2], 0, o[1] + 1, 8, y - 1, y, 10, 2)

    def guardtower(s, n):
        s_ = s.portal; p = None
        class G(CPlan): roof = 'war'
        keep, cs.Plan = cs.Plan, G
        try: p = super().guardtower(n)
        finally: cs.Plan = keep
        return s.close(p)

    # ------------------------------------------------------------ hooks used by the shared huts
    def slope(s, p, r, y, h, side='north', skin='louvre'):
        w = r[2] - r[0] + 1
        if p.path == 'military/gatehouse':                              # 2: watch platform under a board roof; 3: crenels and a steep slate cap
            o = (max(0, r[0] - 1), max(0, r[1] - 1), min(p.sx - 1, r[2] + 1), min(p.sz - 1, r[3] + 1)); s.cornice(p, o, y); x1, z1, x2, z2 = o
            if skin == 'slab':
                p.ring(x1, z1, x2, z2, y + 1, y + 1, s.WOOD + '_fence')
                for x in (x1, x2):
                    for z in (z1, z2): p.fill(x, y + 1, z, x, y + 3, z, s.WOOD_LOG + '[axis=y]')
                return s.gable(p, o, y + 4, lambda i: i, lambda i: i, lambda *a: s.OAK, lambda u, yy, f: s.PLANK, frame=s.SPRUCE)
            s.crenel(p, o, y + 1); q = (x1 + 1, z1 + 1, x2 - 1, z2 - 1); p.fill(q[0], y + 1, q[1], q[2], y + 4, q[3], s.WALL); c = (x1 + x2) // 2
            p.fill(c, y + 2, q[1], c, y + 3, q[1], s.pane(True)); return s.slates(p, q, y + 5, lambda i: i // 3)
        if p.path != 'military/barrackstower': return s.slates(p, r, y, lambda i: i // 2 if w < 9 else i)
        n = 2 * (h - 2) + (skin == 'slab'); q = (0, 0, 6, 6); s.cornice(p, q, y - 1)
        if n == 1: s.crenel(p, q, y)
        elif n == 2: s.gable(p, q, y, lambda i: i, lambda i: i, lambda *a: s.OAK, lambda u, yy, f: s.PLANK, frame=s.SPRUCE)
        elif n == 3: s.slates(p, q, y, lambda i: i * 2 // 3)
        elif n == 4: s.crenel(p, q, y); s.tower(p, (1, 2, 5, 5), y, 4, 'crenel', 99)
        else: s.crenel(p, q, y); p.fill(1, y, 2, 5, y + 3, 6, s.WALL); p.fill(3, y + 1, 2, 3, y + 2, 2, s.pane(True)); s.slates(p, (1, 1, 5, 6), y + 4, lambda i: i // 2)
    def palace(s, p, r, y, h): s.prow(p, r[0], r[2], r[1], r[1], r[3], y, y, h, 0)
    def shade(s, p, x1, z1, x2, z2, y, cloth=None):
        """Lean-to: boards on posts, moss in the joints."""
        for x in (x1, x2):
            for z in (z1, z2): p.fill(x, 2, z, x, y - 1, z, s.WOOD + '_fence')
        for x in range(x1, x2 + 1):
            for z in range(z1, z2 + 1): p.set(x, y, z, s.slab(M + ('mossy_cobblestone_slab' if rnd(p.path, x, z) < .3 else 'spruce_slab' if z % 2 else 'dark_oak_slab')))

    def y_stalls(s, p, a, b, z1, z2, n):
        super().y_stalls(p, a, b, z1, z2, n)
        for (x, y, z), q in list(p.b.items()):
            if a <= x <= a + 5 and z2 - 4 * n <= z <= z2 and y in (4, 5) and q == s.WALL:
                p.set(x, y, z, s.WOOD_LOG + '[axis=y]' if y == 4 else s.slab(M + ('mossy_cobblestone_slab' if rnd(p.path, x, z) < .3 else 'dark_oak_slab' if z % 4 == 0 else 'spruce_slab')))

    def y_flanks(s, p, a, b, z1, z2, n):
        """The sea cliff: rock climbing the sides of the great halls, moss on every ledge."""
        for side in (0, 1):
            for i in range(4):
                x = i if not side else p.sx - 1 - i
                for z in range(3, p.sz):
                    q = (z - 3) / (p.sz - 4); h = int((.6 + n * .75) * (.35 + q) * (.55 + .25 * i) * (.7 + .8 * rnd(p.path, side, i // 2, z // 3)) + rnd(x, z) * .9)
                    p.set(x, 1, z, M + 'moss_block')
                    for y in range(2, 2 + h): p.set(x, y, z, M + ('stone', 'andesite', 'cobblestone', 'mossy_cobblestone', 'tuff')[int(rnd(x // 2, y, z // 2) * 5)])
                    if h and rnd(z, x, 7) < .7: p.set(x, 1 + h, z, M + 'moss_block')
                    if rnd(x, z, 3) < .25: p.set(x, 2 + h, z, M + ('fern', 'moss_carpet', 'short_grass')[int(rnd(x, z, 4) * 3)] if rnd(z, x, 7) < .7 or not h else M + 'moss_carpet')
        if n >= 3:                                                     # still water on both sides of the walk
            for lo, hi in ((5, p.sx // 2 - 5), (p.sx // 2 + 5, p.sx - 6)): p.fill(lo, 1, 0, hi, 1, 2, s.TRIM); p.fill(lo + 1, 1, 1, hi - 1, 1, 1, M + 'water[level=0]')
        if n >= 2:
            for x, z in ((1, 5), (p.sx - 2, 4), (0, 12), (p.sx - 1, 14))[:n]: s.tree(p, x, z, 6 + n // 2, 'spruce')

    def tree(s, p, x, z, h, kind='oak'):
        y = next((y for y in range(2, 9) if s.free(p, x, y, z) or p.b.get((x, y, z), '').endswith(('fern', 'grass', 'carpet'))), None)
        if not y: return
        p.fill(x, y, z, x, y + h - 1, z, f'{M}{kind}_log[axis=y]')
        for i in range(-4 if kind == 'spruce' else -2, 2):
            q = ((1 if i % 2 else 2) if i < -1 else 1 if i < 1 else 0) if kind == 'spruce' else (2 if i < 0 else 1)
            for a in range(-q, q + 1):
                for b in range(-q, q + 1):
                    if abs(a) + abs(b) > q + (kind != 'spruce') or kind != 'spruce' and rnd(x + a, i, z + b) < .12: continue
                    if s.free(p, x + a, y + h - 1 + i, z + b): p.set(x + a, y + h - 1 + i, z + b, M + kind + LEAF)

    def green(s, p):
        """Moss, ferns and a tree in the corners of the street; more with every level."""
        x1, z1, x2, z2 = p.hall; c = (x1 + x2) // 2; vil = p.roof in VILLAGE; n = p.n
        for x in range(p.sx) if p.path == 'mystic/graveyard' else ():
            for z in range(p.sz):
                if p.b.get((x, 1, z)) == ch.SOIL and (x, 2, z) not in p.b: p.set(x, 1, z, M + ('moss_block' if rnd(x, z) < .8 else 'podzol[snowy=false]'))
        if p.path == 'mystic/graveyard': s.heath(p, .3); s.tree(p, 1, 2, 8, 'spruce') if n > 1 else None; s.tree(p, 21, 11, 9, 'spruce') if n > 3 else None
        for x in range(p.sx):
            for z in range(z1):
                if abs(x - c) < 3 or (x, 1, z) in p.b and p.b[(x, 1, z)] != s.PAVE or not s.free(p, x, 2, z): continue
                p.set(x, 1, z, M + ('moss_block' if rnd(p.path, x, z) < .75 else 'podzol[snowy=false]'))
                if rnd(p.path, z, x) < .1 + .06 * n and not re.search('_log|copper|iron|hay', p.b.get((x, 1, z), '')): p.set(x, 2, z, M + ('fern', 'short_grass', 'moss_carpet', 'fern')[int(rnd(x, z, p.path) * 4)])
        spots = [(x2, 0), (x1, 0)]
        for x, z in spots[:(n >= 2) + (n >= 4)]:
            if s.free(p, x, 2, z) or p.b.get((x, 2, z), '').endswith(('fern', 'grass', 'carpet')): s.tree(p, x, z, 6 + n // 2 + (x == x1), 'oak' if vil else 'spruce')

    # ------------------------------------------------------------ the moor: standing stones, pool, great stone ring
    def moor(s, p, path):
        for x in range(p.sx):
            for z in range(p.sz):
                q = rnd(p.path, x // 2, z // 2) * .6 + rnd(x, z) * .4
                if abs(x - path) <= 1 + (rnd(z, 2) < .3): p.set(x, 1, z, s.PAVE); continue
                p.set(x, 1, z, M + ('moss_block' if q < .55 else 'podzol[snowy=false]' if q < .7 else 'mossy_cobblestone' if q < .76 else 'moss_block'))

    def heath(s, p, k):
        for x in range(p.sx):
            for z in range(p.sz):
                if re.search('moss_block|podzol', p.b.get((x, 1, z), '')) and (x, 2, z) not in p.b and rnd(z, x, p.path) < k: p.set(x, 2, z, M + ('fern', 'short_grass', 'moss_carpet', 'fern')[int(rnd(x, z, p.path) * 4)])

    def menhir(s, p, x, z, h):
        """Rough standing stone, two blocks thick at the foot, its head cut on the slant."""
        d = 1 if x < p.sx // 2 else -1
        p.fill(x, 2, z, x, 1 + h, z, s.WALL); p.fill(x, 2, z + 1, x, h, z + 1, s.WALL); p.fill(x + d, 2, z, x + d, 1 + h // 2, z + 1, M + 'andesite')
        p.set(x, 1 + h, z + 1, s.st(s.STAIR, 'north')); p.set(x + d, 2 + h // 2, z, s.st(M + 'andesite_stairs', 'west' if d > 0 else 'east')); p.set(x, 2 + h, z, M + 'moss_carpet')

    def mysticalsite(s, n):
        """Sanctuary on the moor: a still pool, standing stones, and behind them the ring of the first landing, whole again at the last level."""
        p = CPlan('mysticalsite', 'mystic/mysticalsite', 'blockhutmysticalsite', 21, 21, (13, 2, 15)); s.moor(p, 10)
        p.fill(7, 1, 6, 13, 1, 12, s.TRIM); p.fill(8, 1, 7, 12, 1, 11, M + 'water[level=0]')
        for x in (5, 6, 14, 15): p.fill(x, 1, 5, x, 1, 15, s.PAVE)
        R = (4, 5, 5, 6, 7)[n - 1]; cy = 2 + (0, 0, 2, 4, 6)[n - 1]; cut = (.4, .75, 1, 1, 1)[n - 1]
        for i in range((0, 0, 1, 2, 2)[n - 1]): p.fill(10 - R - 1 + i, 2 + i, 16 + i, 10 + R + 1 - i, 2 + i, 20 - i, s.FOOT); p.stairs(10 - R - 1 + i, 16 + i, 10 + R + 1 - i, 20 - i, 2 + i, s.STAIR)
        for a in range(-R - 1, R + 2):
            for y in range(2, cy + R + 2):
                d = (a * a + (y - cy) ** 2) ** .5
                if d > R + .5 or d < R - 1.6 or not 0 <= 10 + a < 21: continue
                if a > R * (2 * cut - 1) and y > cy + 1 and cut < 1: continue
                for z in (18, 19): p.set(10 + a, y, z, s.TRIM if d < R - .5 and z == 18 else s.DARK if d < R - .5 else s.WALL)
        if n >= 4:
            for lo in (10 - R - 2, 10 + R + 1):
                p.fill(lo, 2, 17, lo + 1, 6 + n, 20, s.WALL); p.fill(lo, 7 + n, 17, lo + 1, 7 + n, 20, s.TRIM)
                if n > 4: p.banner(lo + (lo < 10), 6 + n, 16, 'north', 'atreides')
        if n >= 3: s.lantern(p, 10, 4 if n > 3 else 3, 18, False)
        posts = [(1, 13), (19, 12), (3, 7), (17, 6), (1, 1), (19, 1), (6, 2), (14, 3), (0, 9), (20, 16)]
        for i, (x, z) in enumerate(posts[:2 * n]): s.menhir(p, x, z, 3 + (n + 3 * i) % 3 + n // 2)
        for i, (x, z) in enumerate([(5, 7), (15, 7), (5, 9), (15, 9), (5, 11), (15, 11), (8, 14), (10, 14), (6, 14), (5, 5)][:2 * n]):
            p.set(x, 2, z, f"{s.CHAIR}[facing={'west' if x < 8 else 'east'},half=bottom,shape=straight,waterlogged=false]"); p.tag(x, 2, z, 'sit')
        for x in (7, 13): p.set(x, 2, 5, s.TRIM); s.lantern(p, x, 3, 5, False)
        s.heath(p, .08 + .04 * n); p.finish(); return s.close(p)

    # ------------------------------------------------------------ last pass
    SWAP = {M + 'potted_dead_bush': M + 'potted_fern', M + 'potted_cactus': M + 'potted_spruce_sapling', M + 'red_sandstone': M + 'gravel', M + 'orange_glazed_terracotta': M + 'cyan_glazed_terracotta'}

    def close(s, p):
        p = super().close(p); out = {}; g = lambda x, y, z: p.b.get((x, y, z), SUB); name = lambda b: b.split('[')[0]
        soft = lambda b: b in (AIR, SUB) or bool(cs.THIN.search(name(b)))
        rooms = getattr(p, 'rooms', [])
        inside = lambda x, y, z: any(q[0] <= x <= q[2] and q[1] <= z <= q[3] and lo <= y <= hi for q, lo, hi in rooms)
        for (x, y, z), b in p.b.items():
            m = name(b)
            if m in s.SWAP: out[(x, y, z)] = s.SWAP[m] + b[len(m):]
            if b == M + 'red_sandstone' or p.te.get((x, y, z)): continue
            if m.endswith('_wall') and 'banner' not in m:
                near = {d: (lambda q: not soft(q) and not re.search('pane|leaves|fence$|fern|grass', name(q)) or '_fence_gate' in q or name(q).endswith('_wall') and 'banner' not in q)(g(x + i, y, z + k)) for d, (i, k) in DIR.items()}
                line = near['north'] and near['south'] and not near['east'] and not near['west'] or near['east'] and near['west'] and not near['north'] and not near['south']
                up = not line or g(x, y + 1, z) not in (AIR, SUB)
                out[(x, y, z)] = m + '[' + ','.join(f"{d}={'low' if near[d] else 'none'}" for d in sorted(near)) + f',up={str(bool(up)).lower()},waterlogged=false]'
            q = rnd(x, y, z); damp = rnd(x // 2, z // 2, 9) * 3
            if b == s.WALL:
                sides = [(x + i, y, z + k) for i, k in DIR.values()]; room = [k for k in sides if inside(*k)]
                if room and all(g(*k) not in (SUB,) and not (g(*k) == AIR and not inside(*k)) for k in sides): out[(x, y, z)] = s.FLOOR if y % 2 else s.PLANK      # boards in two tones on the inner walls
                elif y <= 3 + damp: out[(x, y, z)] = M + 'mossy_stone_bricks' if q < .55 else M + 'mossy_cobblestone' if q < .68 else b
                elif rnd(x, z, y // 5) < .2: out[(x, y, z)] = M + ('cracked_stone_bricks' if q < .5 else 'tuff_bricks')       # long stains of rain
                elif q < .1: out[(x, y, z)] = M + 'andesite'
            elif b == s.DARK:
                sides = [(x + i, y, z + k) for i, k in DIR.values()]
                if any(inside(*k) for k in sides) and all(inside(*k) or g(*k) not in (AIR, SUB) for k in sides): out[(x, y, z)] = s.FLOOR if y % 2 else s.PLANK
            elif b == s.FOOT and q < .4: out[(x, y, z)] = M + 'mossy_cobblestone'
            elif m == s.STAIR and y <= 3 and q < .6: out[(x, y, z)] = M + 'mossy_stone_brick_stairs' + b[len(m):]
            elif b == s.TILE and q < .15: out[(x, y, z)] = M + 'cracked_deepslate_tiles'
            elif b == s.PAVE and y == 1: out[(x, y, z)] = b if q < .5 else M + ('cobblestone' if q < .68 else 'mossy_cobblestone' if q < .86 else 'gravel')
        p.b.update({k: v for k, v in out.items()})
        panes.tight_windows(p.b, {s.GLASS: 'create:ornate_iron_window'})                 # no pane with a gap beside it
        return p


def self_ridge(p, x, t): return next((z for z in range(p.sz) if p.b.get((x, t - 1, z), SUB) not in (AIR, SUB)), 0)


Caladan.HUTS = [(Caladan.builder, 5), (Caladan.residence, 5), (Caladan.guardtower, 5)] + ch.huts(Caladan)
STYLES = (Caladan,)
