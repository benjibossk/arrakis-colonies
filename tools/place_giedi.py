"""Giedi Prime, two landmarks after the film Dune: Part Two: the triangular arena and the foundry. Original proportions.
Usage: python -X utf8 tools/place_giedi.py [outdir] [giedi_arena] [giedi_factory]
Every mass is a signed distance (below 0 = inside). build() cuts the hollows out of the masses in one go, so that walls, stairs and vaults
come out bevelled, then writes real air where people walk."""
import os, sys, math
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import structlib
from voxkit import V, fam, best, AIR, OPP

M = 'minecraft:'
DEEP, STONE, BRICK = fam(M + 'polished_deepslate'), fam(M + 'polished_blackstone'), fam(M + 'polished_blackstone_bricks')
TILE, RAW = fam(M + 'deepslate_tiles'), fam(M + 'blackstone')
VOID = (M + 'black_concrete', RAW[1], RAW[2])                       # the bottom of a groove
BASALT = (M + 'smooth_basalt', DEEP[1], DEEP[2])
CUT = fam('create:polished_cut_deepslate')
LIGHT, GLASS = M + 'sea_lantern', M + 'white_stained_glass'
MAG, LAVA = M + 'magma_block', M + 'lava'
mx, mn, ab = np.maximum, np.minimum, np.abs


def allof(*a): return np.maximum.reduce(np.broadcast_arrays(*a))
def anyof(*a): return np.minimum.reduce(np.broadcast_arrays(*a))
def se(a, b, e=2.6, f=None): return (ab(a) ** e + ab(b) ** (f or e)) ** (1 / e) - 1      # rounded rectangle, a and b already divided by the half sizes


def build(v, parts, hollow, bounds):
    """parts = [(sdf, material(x, y, z))], the last one that covers a block gives its material. hollow = sdf of the air."""
    x1, y1, z1, x2, y2, z2 = bounds
    X, Y, Z = np.meshgrid(*[np.arange(a, b + 1, .5) + .25 for a, b in ((x1, x2), (y1, y2), (z1, z2))], indexing='ij', sparse=True)
    shape = np.broadcast_shapes(X.shape, Y.shape, Z.shape); H = np.broadcast_to(hollow(X, Y, Z), shape) < 0
    tot = np.zeros(shape, bool); own = np.full([n // 2 for n in shape], -1)
    cells = lambda A: A.reshape(shape[0] // 2, 2, shape[1] // 2, 2, shape[2] // 2, 2).transpose(0, 2, 4, 5, 3, 1).reshape(shape[0] // 2, shape[1] // 2, shape[2] // 2, 8)
    for i, (f, _) in enumerate(parts):
        A = (np.broadcast_to(f(X, Y, Z), shape) < 0) & ~H; tot |= A; own[cells(A).sum(-1) >= 2] = i
    S, A = cells(tot), cells(H)
    for i, j, k in np.argwhere(S.any(-1) | A.any(-1)):
        x, y, z = int(i) + x1, int(j) + y1, int(k) + z1; r = best(S[i, j, k]) if S[i, j, k].any() else None
        if not r:
            if A[i, j, k].any(): v.b[(x, y, z)] = AIR
            continue
        fm = parts[own[i, j, k]][1](x, y, z)
        v.b[(x, y, z)] = fm if isinstance(fm, str) else fm[0] if r[0] == 'full' else f'{fm[1 if r[0] == "stairs" else 2]}[{r[1]}]'


def st(m, facing, half='bottom'): return f'{m[1]}[facing={facing},half={half}]'
def slab(m, half='bottom'): return f'{m[2]}[type={half}]'
def noise(x, z, k=5.): return math.sin(x / k + 1.3 * math.sin(z / k * .8)) + math.sin(z / k * 1.1 + 1.7 * math.sin(x / k * .6 + 2))
BARS = M + 'iron_bars'


# ============================================================ the arena
L, R0 = 37., 5.                                                      # side of the triangle, radius of its corners at the edge of the floor
A_, C_ = (0., -L / 3 ** .5), (L / 2, L / 3 ** .5 / 2)                 # apex (north), south-east corner; the third is its mirror image
ZS, ZN = C_[1] + R0, A_[1] - R0                                      # southern and northern limits of the floor


def tri(x, z):
    """d = distance to the edge of the floor (below 0 on the floor), run/arc = where on the outline: s(R) = run + arc * R, from the middle of the south side."""
    X, Z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float)); pts = [(-C_[0], C_[1]), C_, A_, (-C_[0], C_[1])]
    bd = np.full(X.shape, 1e9); run = np.zeros(X.shape); arc = np.zeros(X.shape); inside = np.ones(X.shape, bool)
    for i in range(3):
        (ax, az), (bx, bz) = pts[i], pts[i + 1]; ux, uz = (bx - ax) / L, (bz - az) / L
        t = (X - ax) * ux + (Z - az) * uz; n = (X - ax) * -uz + (Z - az) * ux; tc = np.clip(t, 0, L); q = np.hypot(t - tc, n)
        inside &= n < 0; m = q < bd - 1e-9; bd = np.where(m, q, bd)
        an = np.arctan2(t - tc, np.where(ab(n) < 1e-9, 1e-9, n)); run = np.where(m, i * L + tc - L / 2, run); arc = np.where(m, i * 2 * np.pi / 3 + an, arc)
    return np.where(inside, -bd, bd) - R0, run, arc
def around(R, n):
    """Position on the outline counted in n equal bays, for things that stand at R from the triangle."""
    return lambda run, arc: ((run + arc * R) / (3 * L + 2 * np.pi * R) * n)
def spot(u, d):
    """The point at share u (0-1) of the outline, distance d from the floor, and its outward direction."""
    R = R0 + d; s = (u % 1) * (3 * L + 2 * np.pi * R); P = [(-C_[0], C_[1]), C_, A_]; s += L / 2
    for i in range(4):
        (ax, az), (bx, bz) = P[i % 3], P[(i + 1) % 3]; ux, uz = (bx - ax) / L, (bz - az) / L
        if s <= L: return ax + ux * s - uz * R, az + uz * s + ux * R, -uz, ux
        s -= L; w = 2 * np.pi / 3 * R
        if s <= w:
            a = s / R; nx, nz = -uz * math.cos(a) + ux * math.sin(a), ux * math.cos(a) + uz * math.sin(a); return bx + nx * R, bz + nz * R, nx, nz
        s -= w


NT, NR, NG = 30, 45, 66                                              # teeth of the wall, great ribs outside, ribs of the ring corridor
def seats(d):
    """Height of the stands: three flights of seats and broad smooth bands between them."""
    return np.interp(d, [2.4, 4.5, 7.5, 9.5, 12.5, 14, 17, 19], [9, 9, 12, 12, 15, 15, 18, 18])


def giedi_arena():
    v = V(); T3 = lambda X, Z: tri(X - .5, Z - .5); cache = {}
    def F(X, Z):
        k = (X.shape, Z.shape, float(X.flat[0]), float(Z.flat[0]))
        if k not in cache: cache[k] = T3(X, Z)
        return cache[k]
    tooth, bay, gal = around(R0 + 1, NT), around(R0 + 20, NR), around(R0 + 16, NG)
    frac = lambda q: q - np.floor(q)
    # ---- masses
    def ground(X, Y, Z): return allof(F(X, Z)[0] - 21.4 - .8 * (np.sin(X / 2.3) + np.sin(Z / 2.9 + X / 7)), Y - 1)
    def stands(X, Y, Z): d = F(X, Z)[0]; return allof(2.2 - d, d - 20, Y - seats(d))
    def wall(X, Y, Z):
        d, r, a = F(X, Z); p = frac(tooth(r, a) + .3); big = p < .6; c = np.where(big, ab(p - .3) / .3, ab(p - .8) / .2)
        face = np.where(big, 0, .95) + .5 * (c > .8); lo = 6 - .5 * (c > .8); top = np.where(big, 10.5, 9.6) - .9 * c ** 4
        rnd = lambda y1, y2: .9 * np.clip(1 - np.minimum(Y - y1, y2 - Y), 0, 1) ** 2
        return allof(d - 2.6, Y - top, np.where(Y < lo, face + rnd(-3, lo), np.where(Y < 7, 1.7, face - .3 + rnd(7, top))) - d)
    def shell(X, Y, Z):
        d, r, a = F(X, Z); return allof(18.8 + .06 * (Y - 14).clip(0) ** 1.5 - d, d - 19.4 - 1.1 * np.sin(np.clip(Y, 0, 24) / 24 * np.pi) + np.where((ab(X - .5) < 9) & (Z > 0), .6 * (np.floor(Y) % 2), 0), Y - 23 + 2 * ((d - 19.8) / 1.4) ** 2)
    def ribs(X, Y, Z):
        d, r, a = F(X, Z); q = ab(frac(bay(r, a)) - .5) - .5; q = -q - .5                    # 0 on the axis of a rib
        q = .5 - ab(frac(bay(r, a)) - .5); w = 1.25 - .02 * Y
        c = 20 + 1.7 * np.sin(np.clip(Y, 0, 22) / 22 * np.pi) - .042 * np.clip(Y - 16, 0, 30) ** 2; t = 1.5 - .02 * Y
        return allof(q * 6.1 - w, ab(d - c) - t, Y - 30, 7.5 - ab(X - .5) - 99 * ((Z < 24) & (Z > -30)))
    def mouth(zc, sg, a, b, z1, z2):                                                          # ribbed hood around an oval door
        def f(X, Y, Z): o = se((X - .5) / a, (Y - .5) / b, 2.8); k = o * a; return allof(k - 4.6, (Z - .5) * sg - z2 + .55 * np.clip(k, 0, 9) + .45 * (np.floor(k) % 2), z1 - (Z - .5) * sg, -Y)
        return f
    # the box of the Baron, hanging over the sand between the two pylons
    BZ, FY = 18.6, 12
    oval = lambda X, Y, a, b: se((X - .5) / a, (Y - 14.7) / b, 3, 2.4)
    def hull(X, Y, Z): g = (np.floor(Y * 1) % 2) * .35; return (((ab(X - .5) + g) / 11.6) ** 3 + (ab(Y - 14.6) / 6.6) ** 2.6 + ((ab(Z - .5 - BZ) + g) / 8.9) ** 3) - 1
    def rim(X, Y, Z): k = oval(X, Y, 7.6, 2.9) * 2.9; return allof(-k, k - 3.3, 9.0 + .5 * k + .5 * (np.floor(k * 1.25) % 2) - Z + .5, Z - 15)
    def brim(X, Y, Z): return ((X - .5) / 15.2) ** 2 + ((Y - 21.7) / 1.9) ** 2 + ((Z - 19) / 10.5) ** 2 - 1
    def pylons(X, Y, Z):
        x, z = ab(X - .5) - 9.6, Z - 30 + .12 * np.clip(Y - 14, 0, 40); r = 1 + .16 * np.clip((Y - 29) / 2, 0, 1) - .9 * (np.clip(Y - 33.5, 0, 9) / 4.6) ** 2 - .14 * ((Y > 28.4) & (Y < 29.2))
        return allof(se(x / 2.9, z / 4.2, 3) + 1 - r, Y - 37.9)
    # ---- hollows
    def hollow(X, Y, Z):
        d, r, a = F(X, Z); x, z = X - .5, Z - .5; g = ab(frac(gal(r, a)) - .5) * 2                # ring corridor: an arch at every bay
        n = .55 * (g > .62); up = 1 - Y
        ring = allof(ab(d - 16) - 2 + n, up, Y - 6.4 + n + .35 * (d - 16) ** 2)
        open_ = allof(d - 19, np.where(d < 2.4, 1, seats(d)) - Y, Y - np.where(d < 2.4, 14, seats(d) + 5), -anyof(wall(X, Y, Z), hull(X, Y, Z), rim(X, Y, Z), brim(X, Y, Z), pylons(X, Y, Z), ribs(X, Y, Z), shell(X, Y, Z)))
        def nave(a, b, z1, z2, per=3): k = .6 * (np.floor(Z) % per == 0); return allof(se(x / (a - k), (Y - .5) / (b - k), 2.8) * a, up, z1 - Z, Z - z2)
        south, north = nave(4.1, 8.6, ZS - 1, 42), nave(3.1, 6.6, -52, ZN + 1)
        rooms = allof(ab(ab(x) - 9.3) - 4, ab(Z - 24) - 4.5, up, Y - 6.2 + .1 * np.clip(ab(ab(x) - 9.3) - 2, 0, 9) ** 2 * 3)
        doors = allof(ab(x) - 6.5, ab(Z - 24) - 1.05, up, Y - 4 + .4 * (Z - 24) ** 2)
        vom = allof(ab(ab(x) - 16) - 1.5, Z - 31, 18.5 - Z, np.where(Z < 28, 29 - Z, 1).clip(None, 9) - Y, Y - np.where(Z < 28, 29 - Z, 1) - 4)
        cells = np.minimum(allof(ab(ab(x) - 6) - 2, ab(z + 36.2) - 1.55, up, Y - 4), allof(ab(ab(x) - 6) - 2, ab(z + 40.2) - 1.55, up, Y - 4))
        box = allof(np.minimum(oval(X, Y, 9.4, 3.3), 9), FY - Y, 12.4 - Z, Z - 25.6)
        view = allof(oval(X, Y, 7.6, 2.9), 12.7 - Y, 5 - Z, Z - 14)
        side = allof(ab(x) - 13.5, 7 - ab(x), ab(Z - 24) - 1.05, FY - Y, Y - 15.3 + .4 * (Z - 24) ** 2)
        return anyof(ring, open_, south, north, rooms, doors, vom, cells, box, view, side)
    # ---- materials
    def dsa(x, z): d, r, a = tri(x, z); return float(d), float(r), float(a)
    def m_ground(x, y, z):
        d, r, a = dsa(x, z)
        if d < .6: return pale(x, z)
        return M + ('blackstone' if noise(x, z, 2) > 0 else 'smooth_basalt') if d > 19.8 and abs(x) > 4 else TILE[0] if d > 13 else STONE[0]
    def pale(x, z):
        d = tri(x, z)[0]
        if d < -1.5 and (x + 15) ** 2 + (z - 27) ** 2 > 25 ** 2 and (x - 23) ** 2 + (z + 16) ** 2 > 20 ** 2 and x + 1.9 * z > -11 + .8 * noise(x, z, 3): return M + 'calcite'
        return 'create:cut_diorite' if noise(x, z, 6.5) > 1.1 else 'create:polished_cut_diorite'
    def m_wall(x, y, z):
        d, r, a = dsa(x, z); p = tooth(r, a) + .3; p -= math.floor(p); c = abs(p - .3) / .3 if p < .6 else abs(p - .8) / .2
        return VOID if y == 6 and d < 2 or d > 1.7 and y < 8 else DEEP if p < .6 else STONE if c < .8 else RAW
    def m_stands(x, y, z):
        d = dsa(x, z)[0]; t = [4.5, 7.5, 9.5, 12.5, 14, 17]; i = sum(d > k for k in t)
        return BASALT if i % 2 == 0 else (TILE, STONE)[int(y) % 2]
    def m_shell(x, y, z):
        d, r, a = dsa(x, z); u = bay(r, a) * 3; return VOID if d > 19.6 and u % 1 < .3 else STONE if y % 7 else RAW
    def m_rib(x, y, z): return CUT if y % 9 == 8 else DEEP
    def m_mouth(x, y, z): k = se((x) / 4.1, (y) / 8.6, 2.8) * 4.1; return (DEEP, STONE)[int(math.floor(k)) % 2]
    def m_hull(x, y, z): return (STONE, DEEP)[y % 2] if y < 20 else DEEP
    def m_rim(x, y, z): return (CUT, STONE)[int(math.floor((((abs(x) / 7.6) ** 3 + (abs(y + .5 - 14.7) / 2.9) ** 2.4) ** (1 / 3) - 1) * 2.9 * 1.25)) % 2]
    def m_pyl(x, y, z): return VOID if (abs(abs(x) - 9.6) < .7 and y < 28) or y == 28 else DEEP if y > 28 else STONE
    B = (-46, 0, -50, 46, 38, 39)
    build(v, [(stands, m_stands), (shell, m_shell), (ribs, m_rib), (wall, m_wall), (mouth(0, 1, 4.1, 8.6, 30, 38), m_mouth), (mouth(0, -1, 3.1, 6.6, 42, 48.4), m_mouth),
              (pylons, m_pyl), (hull, m_hull), (brim, lambda *_: BASALT), (rim, m_rim), (ground, m_ground)], hollow, B)
    furnish_arena(v)
    return v


def air(v, x, y, z): return v.get(x, y, z) in (None, AIR)
def wall_light(v, x, y, z, dx, dz, h=1, reach=9):
    """Goes from a free block in a direction until the wall, sets white glass there and a lamp behind."""
    for k in range(int(reach * 2)):
        a, b = round(x + dx * k / 2), round(z + dz * k / 2)
        if not air(v, a, y, b):
            for j in range(h):
                v.set(a, y + j, b, GLASS)
                for m in (1, 1.5, 2):
                    p = round(a + dx * m), y + j, round(b + dz * m)
                    if (p[0], p[2]) != (a, b): v.set(*p, LIGHT); break
            return
def seat(v, x, y, z, back, m=STONE): v.set(x, y, z, st(m, back))
def furnish_arena(v):
    top = lambda x, z, y=30: next((k for k in range(y, 0, -1) if not air(v, x, k, z)), 0)
    # light: in the groove of the wall, in the risers of the stands, along the ring corridor, under the sand
    for k in range(NT):
        x, z, *_ = spot((k + .5) / NT, 1.9); x, z = round(x), round(z)
        if v.get(x, 6, z) not in (None, AIR) and not (abs(x) < 5) and k % 2: v.set(x, 6, z, LIGHT)
    for d, n in ((9.9, 18), (14.5, 21)):
        for k in range(n):
            x, z, *_ = spot((k + .5) / n, d); x, z = round(x), round(z); y = top(x, z, 17)
            if abs(x) > 13 or z < 0: v.set(x, y, z, LIGHT)
    for k in range(0, NG, 2):
        x, z, nx, nz = spot((k + .5) / NG, 16)
        if abs(x) > 6: wall_light(v, x, 2, z, nx, nz, 2)
    for x, z in ((0, -14), (-7, -3), (7, -3), (-14, 8), (14, 8), (-5, 10), (5, 10), (0, 3)): v.set(x, 0, z, LIGHT); v.set(x, 1, z, M + 'white_carpet')
    # the two ways of the fighters
    for z in (21, 27, 36):
        for s in (-1, 1): wall_light(v, 0, 2, z, s, 0, 4)
    for z in (-31, -44):
        for s in (-1, 1): wall_light(v, 0, 2, z, s, 0, 2)
    for z, w, h in ((17, 3, 9), (-28, 2, 7)):                          # raised portcullis
        for x in range(-w, w + 1):
            ys = [y for y in range(3, h + 1) if air(v, x, y, z)]
            for y in ys[-2 if abs(x) % 2 else -1:]: v.set(x, y, z, BARS)
    # armoury, west of the southern corridor
    for z in (20, 22, 26): v.set(-13, 1, z, st(TILE, 'west', 'top')); v.set(-13, 2, z, M + 'lightning_rod[facing=up]'); v.set(-13, 3, z, M + 'lightning_rod[facing=up]')
    v.chest(-12, 1, 28, 'north', 'harkonnen'); v.chest(-8, 1, 28, 'north', 'harkonnen')
    v.set(-10, 1, 28, M + 'smithing_table'); v.set(-7, 1, 20, M + 'grindstone[face=floor,facing=south]'); v.set(-9, 1, 20, M + 'anvil[facing=east]'); v.set(-11, 1, 20, M + 'blast_furnace[facing=south,lit=true]')
    v.fill(-10, 1, 24, -9, 1, 24, TILE[2] + '[type=top]')
    wall_light(v, -9, 3, 24, -1, 0, 1); wall_light(v, -9, 4, 22, 0, -1); wall_light(v, -7, 4, 25, 0, 1)
    # the champion's room, east: seat before a lit oval, basin
    for z, h in ((22, (2, 3)), (23, (1, 2, 3, 4)), (24, (1, 2, 3, 4)), (25, (2, 3))):
        for y in h:
            wall_light(v, 9, y, z, 1, 0)
    seat(v, 10, 1, 23, 'west'); seat(v, 10, 1, 24, 'west'); v.fill(6, 1, 28, 9, 1, 28, st(STONE, 'south')); v.set(11, 1, 28, M + 'water_cauldron[level=3]')
    v.fill(8, 1, 20, 9, 1, 20, TILE[0]); v.set(8, 2, 20, M + 'white_candle[candles=3,lit=true]'); v.set(9, 2, 20, M + 'skeleton_skull[rotation=8]')
    # cells of the slaves, north
    for s in (-1, 1):
        for z0, opened in ((-41, s < 0), (-37, s > 0)):
            for z in range(z0 - 1, z0 + 3):
                for y in range(1, 5):
                    inn = z0 - 1 < z < z0 + 2 and y < 4 or z == z0 - 1 and y < 4 and air(v, 5 * s, 1, z)
                    if air(v, 5 * s, 1, z) and y < 4: v.set(3 * s, y, z, AIR if opened and z == z0 and y < 3 else BARS)
                    elif air(v, 3 * s, y, z): v.set(3 * s, y, z, STONE[0])
            v.set(7 * s, 1, z0, M + 'gray_carpet'); v.set(7 * s, 1, z0 + 1, M + 'gray_carpet'); v.set(5 * s, 1, z0 + 1, M + 'cauldron')
            v.set(7 * s, 3, z0, M + 'soul_lantern[hanging=true]'); v.set(7 * s, 4, z0, STONE[0])
    # the box of the Baron
    v.fill(-6, 11, 13, 6, 11, 25, STONE[0])
    for x in range(-5, 6):
        for z in range(14, 21): v.set(x, 12, z, M + 'black_carpet') if abs(x) in (1, 2, 3) and z in (13, 14) else None
    v.fill(-2, 12, 21, 2, 12, 23, TILE[0]); v.fill(-2, 12, 20, 2, 12, 20, st(TILE, 'south'))
    v.fill(-1, 13, 22, 1, 13, 22, st(STONE, 'south')); v.fill(-1, 13, 23, 1, 15, 23, DEEP[0]); v.fill(-1, 16, 23, 1, 16, 23, st(DEEP, 'south'))
    for s in (-1, 1):
        v.set(2 * s, 13, 22, st(DEEP, 'west' if s < 0 else 'east')); v.set(2 * s, 13, 23, DEEP[0]); v.set(2 * s, 14, 23, st(DEEP, 'east' if s < 0 else 'west'))
        for x in (4, 5, 6): seat(v, x * s, 12, 17, 'south')
        v.set(7 * s, 12, 17, TILE[0]); v.set(7 * s, 13, 17, M + 'white_candle[candles=2,lit=true]')
        v.banner(4 * s, 12, 24, 'harkonnen', 8)
        wall_light(v, 3 * s, 13, 24, 0, 1, 3)
    v.chest(6, 12, 21, 'north', 'harkonnen_capitaine')
    # the first marker is the middle of the fight
    v.mark(0, 1, 0, 'giedi_arene', 'harkonnen_chef')
    for p in ((-9, 1, 4), (9, 1, 4), (-4, 1, -9), (4, 1, -9), (2, 1, 19), (1, 1, -29), (-4, 12, 15), (4, 12, 15)): v.mark(*p, 'harkonnen', 'harkonnen_g')


# ============================================================ the foundry
def capsule(p, q, r):
    """Pipe between two points, round ends."""
    p, q = np.array(p, float), np.array(q, float); u = q - p; n = float(u @ u)
    def f(X, Y, Z):
        t = np.clip(((X - p[0]) * u[0] + (Y - p[1]) * u[1] + (Z - p[2]) * u[2]) / n, 0, 1)
        return np.sqrt((X - p[0] - t * u[0]) ** 2 + (Y - p[1] - t * u[1]) ** 2 + (Z - p[2] - t * u[2]) ** 2) - r
    return f
def pipe(r, *pts):
    fs = [capsule(a, b, r) for a, b in zip(pts, pts[1:])]; return lambda X, Y, Z: anyof(*[f(X, Y, Z) for f in fs])


# x, z of the foot, radius, top, lean per block of height (x, z)
STACKS = [(-9, -18, 4.6, 44, -.09, -.02), (9, -18, 4.0, 37, .08, -.03), (-23, -16, 3.7, 29, -.09, 0), (22, -18, 3.9, 33, .1, 0), (-23, 16, 3.2, 21, -.1, .05)]
TANKS = [(20, -10, 7.4, 18), (20, 1, 7.6, 22), (20, 12, 7, 16)]


def giedi_factory():
    v = V(); C = lambda X, Y, Z: (X - .5, Y, Z - .5)
    def nave(X, Y, Z):                                               # carapace with a rib every fourth block, swollen at mid height
        x, y, z = C(X, Y, Z); g = 1.0 * (np.floor(Z) % 4 == 0)
        return ((ab(x) + g) / (12.2 + .8 * np.sin(np.clip(y, 0, 14) / 14 * np.pi))) ** 2.5 + ((y + g).clip(0) / 25.5) ** 2.3 + (ab(z + .5) / 20.6) ** 7 - 1
    def spine(X, Y, Z): x, y, z = C(X, Y, Z); return allof(se(x / 1.6, (y - 24.6) / 2.6, 3), ab(z + 1) - 16.5 + .5 * (np.floor(Z) % 2))
    def west(X, Y, Z):
        x, y, z = C(X, Y, Z); g = .8 * (np.floor(Z) % 3 == 0); return ((ab(x + 20) + g) / 9.9) ** 2.6 + ((y + g).clip(0) / 14.6) ** 2.4 + (ab(z + 1) / 14.4) ** 4 - 1
    def tank(cx, cz, R, H):
        def f(X, Y, Z):
            x, y, z = C(X, Y, Z); q = np.hypot(x - cx, z - cz); top = np.clip((y - H + 6) / 6, 0, None)
            return np.where(top < 1, q - (R * np.sqrt((1 - top ** 2.2).clip(0)) + .5 * np.sin(np.clip(y, 0, 12) / 12 * np.pi) - .6 * (np.floor(Y) % 3 == 2)), 9)
        return f
    def stack(cx, cz, R, H, lx, lz):
        def f(X, Y, Z):
            x, y, z = C(X, Y, Z); a, b = x - cx - lx * y, z - cz - lz * y; q = np.hypot(a, b); an = np.arctan2(b, a) / (2 * np.pi) * 8
            k = np.clip(y / (H - 11), 0, 1); r = R * (1 - .42 * k ** .6) + 1.4 * np.clip(1 - y / 6, 0, 1) ** 2; cut = ((an - np.floor(an)) < .34) * (y > 3)
            t = (y - (H - 11)) / 11; head = (R * .58 + 1.25 * np.sin(np.clip(t, 0, .5) * np.pi)) * np.sqrt((1 - np.clip((t - .45) / .6, 0, 1) ** 2.6).clip(0)) - .5 * cut * (t < .7)
            r = r - .75 * cut
            return allof(q - np.where(t > 0, head, r), y - H)
        return f
    def mouth(X, Y, Z): x, y, z = C(X, Y, Z); k = se(x / 4.1, y / 7.6, 2.8) * 4.1; return allof(k - 4.6, 14 - z, z - 23.6 + .5 * k.clip(0, 9) + .45 * (np.floor(k) % 2))
    def fins(X, Y, Z):                                               # two curved ribs on each side of the gate, they climb the front and meet the spine
        x, y, z = C(X, Y, Z); w = np.abs(np.stack(np.broadcast_arrays(ab(x) - 7.6 * np.sqrt((1 - (y / 26) ** 2).clip(0)), ab(x) - 11 * np.sqrt((1 - (y / 23) ** 2).clip(0))))).min(0)
        return allof(w - .8, z - 21.6 + .045 * (y - 8).clip(0) ** 1.75, 13 - z, y - 25)
    def pod(X, Y, Z): x, y, z = C(X, Y, Z); return allof(ab(x) - 10, y - 14.8, 10.6 - z + .5 * (np.floor(Y) % 2) - .9 * np.sin(np.clip(y - 6, 0, 9) / 9 * np.pi), z - 18)
    def steps(X, Y, Z): return allof(ab(X - 8) - 1.6, 3 - Z, Z - 11, Y - np.clip(Z - 2, 1, 8))
    slit = lambda x, y, z: allof(ab(x) - 1.6, 9.6 - y, y - 21.5, 17 - z)
    PIPES = [pipe(1.5, (-20.5, 12, 0), (-20.5, 18.5, 0), (-6, 18.5, 0)), pipe(1.3, (-14, 1, 16.5), (-14, 14, 15), (-14, 15.5, -14), (-19, 15.5, -17)),
             pipe(1.6, (20.5, 20, 1.5), (20.5, 26, 1.5), (4, 23, 1.5)), pipe(1.4, (21, 14, -10), (21, 21, -11), (23, 21, -18)), pipe(1.3, (20, 5, 14), (20, 5, 20.5), (9, 5, 20), (9, 5, 14)),
             pipe(1.2, (27, 1, 8), (27.4, 9, 6), (27.4, 9, -13), (24, 9, -17)), pipe(1.2, (-29, 1, -6), (-29, 8, -7), (-27, 8, -14), (-24, 8, -16))]
    def ground(X, Y, Z): x, y, z = C(X, Y, Z); return allof(se(x / 30.4, z / 24.4, 3.4) + .035 * (np.sin(x / 2.1 + z / 5) + np.sin(z / 2.6)) , Y - 1)
    def hollow(X, Y, Z):
        x, y, z = C(X, Y, Z); up = 1 - Y; g = 1.0 * (np.floor(Z) % 4 == 0); zc = np.floor(Z)
        hall = allof((((ab(x) + g) / 9.6) ** 2.6 + ((y + g) / 22.) ** 2.3 + (ab(z + .5) / 18.9) ** 7 - 1) * 5, up, ab(z + 2.5) - 15.4 + .8 * (np.floor(ab(x)) % 2) * (z < -10) * (ab(x) > 1.8), -pod(X, Y, Z), -steps(X, Y, Z))
        way = allof(se(x / (4.2 - .6 * g), y / (7.2 - .6 * g), 2.8), up, 9 - z, z - 25)
        room = allof(ab(x) - 8, 8 - Y, Y - 13.4 + .05 * ab(x) ** 1.6, 12 - z, z - 17.2)
        look = allof(se(x / 5.3, (y - 11) / 1.75, 3), 9 - z, z - 13)
        stair = allof(ab(x - 7.5) - 1.05, 2 - Z, Z - 13, np.clip(Z - 2, 1, 8) - Y, Y - np.clip(Z - 2, 1, 8) - np.where(Z > 10, 3, 5))
        k = .7 * (np.floor(Z) % 3 == 0)
        cast = allof(((ab(x + 20) + k) / 8.1) ** 2.6 + ((y + k) / 11.6) ** 2.4 + (ab(z + 1) / 12.3) ** 4 - 1, up)
        door = allof(ab(ab(x + .5 * 0) - 12) - 4.5, ab(Z - 1) - 1.6, up, Y - 4.6 + .35 * (Z - 1) ** 2)
        out = allof(ab(x + 20) - 1.6, up, Y - 4.6 + .35 * (x + 20) ** 2, 9 - z, z - 24)
        pump = allof(np.hypot(x - 20, z - 1) - 5.8 + .5 * (np.floor(Y) % 3 == 2) + (Y - 11).clip(0) * .8, up, Y - 16)
        store = allof(np.hypot(x - 20, z + 10) - 5.2, up, Y - 5.5 + .06 * ((x - 20) ** 2 + (z + 10) ** 2) ** .8); sd = allof(ab(x - 20) - 1.05, ab(z + 5) - 3, up, Y - 4)
        return anyof(hall, way, room, look, allof(stair, ab(x) - 9), cast, door, out, pump, store, sd)
    # ---- materials
    def m_ground(x, y, z):
        if abs(x) < 11 and -20 < z < 24: return TILE[0] if abs(x) > 2 or z % 4 else M + 'smooth_basalt'
        if math.hypot(x - 20, z - 1) < 7 or math.hypot(x - 20, z + 10) < 6 or ((x + 20) / 9) ** 4 + ((z + 1) / 13) ** 4 < 1: return STONE[0] if (x + z) % 5 else M + 'smooth_basalt'
        return M + ('blackstone' if noise(x, z, 2.2) > .2 else 'smooth_basalt' if noise(z, x, 3) > -.4 else 'basalt[axis=y]')
    m_nave = lambda x, y, z: (VOID, STONE, DEEP)[abs(x) % 3] if z < -17 and abs(x) < 9 else VOID if z % 4 == 0 else (DEEP, STONE, DEEP)[z % 4 - 1]
    m_west = lambda x, y, z: VOID if z % 3 == 0 else STONE if z % 3 == 1 else TILE
    m_tank = lambda x, y, z: RAW if y % 3 == 2 else (STONE, DEEP)[y % 3]
    def m_stack(x, y, z):
        c = min(STACKS, key=lambda s: math.hypot(x - s[0] - s[4] * y, z - s[1] - s[5] * y)); t = c[3] - y
        return CUT if t in (11, 12) else DEEP if t < 11 else BASALT if y % 9 == 8 else STONE
    m_pipe = lambda x, y, z: CUT if (x + y + z) % 5 == 0 else TILE
    def m_mouth(x, y, z): return (DEEP, STONE)[int(math.floor(se(x / 4.1, y / 7.6, 2.8) * 4.1)) % 2]
    parts = [(west, m_west)] + [(tank(*t), m_tank) for t in TANKS] + [(stack(*t), m_stack) for t in STACKS] + [(p, m_pipe) for p in PIPES]
    parts += [(nave, m_nave), (spine, lambda x, y, z: (TILE, STONE)[z % 2]), (steps, lambda *_: TILE), (pod, lambda x, y, z: (DEEP, STONE)[y % 2]), (fins, lambda *_: CUT), (mouth, m_mouth), (ground, m_ground)]
    build(v, parts, hollow, (-31, 0, -25, 31, 45, 25))
    furnish_factory(v)
    return v


def furnish_factory(v):
    # smoke of the stacks
    for cx, cz, R, H, lx, lz in STACKS:
        x, z = round(cx + lx * H), round(cz + lz * H); y = next(k for k in range(H + 1, 0, -1) if not air(v, x, k, z))
        for a in (-1, 0, 1):
            for b in (-1, 0, 1): v.set(x + a, y, z + b, DEEP[0]); v.set(x + a, y + 1, z + b, slab(DEEP))
        v.set(x, y, z, M + 'hay_block[axis=y]'); v.set(x, y + 1, z, M + 'campfire[facing=north,lit=true,signal_fire=true]')
    # the slot of light at the end of the nave, and its twin over the gate
    for y in range(3, 20):
        for x in (-1, 0, 1):
            z = next(k for k in range(-12, -24, -1) if not air(v, x, y, k)); v.set(x, y, z, GLASS); v.set(x, y, z - 1, LIGHT)
            v.set(x, y, z - 2, GLASS)
            for k in range(z - 3, -25, -1): v.set(x, y, k, AIR) if not air(v, x, y, k) else None
    for y in range(9, 21):
        z = next((k for k in range(25, 15, -1) if not air(v, 0, y, k)), None)
        if z: v.set(0, y, z, GLASS); v.set(0, y, z - 1, LIGHT)
    # line of furnaces
    for s, zs in ((-1, (-13, -9, -5, 6)), (1, (-13, -9, -5))):
        f = 'east' if s < 0 else 'west'
        for z in zs:
            for a in range(-1, 2):
                for y in range(1, 7):
                    for x in (9, 10, 11, 12): v.set(x * s, y, z + a, STONE[0] if y < 6 else TILE[0])
                v.set(9 * s, 1, z + a, f'{M}blast_furnace[facing={f},lit=true]'); v.set(9 * s, 5, z + a, st(DEEP, f, 'top') if a == 0 else DEEP[0])
                for y in (2, 3, 4):
                    v.set(9 * s, y, z + a, AIR if y > 2 else st(TILE, 'west' if s > 0 else 'east')); v.set(10 * s, y, z + a, BARS); v.set(11 * s, y, z + a, LAVA)
            for a in (-2, 2):
                for y in range(1, 6): v.set(9 * s, y, z + a, DEEP[0]); v.set(10 * s, y, z + a, STONE[0]); v.set(11 * s, y, z + a, STONE[0]); v.set(12 * s, y, z + a, STONE[0])
    # running channel of metal down the nave, behind a high rim
    v.fill(-1, 1, -15, 1, 1, -4, TILE[0]); v.fill(0, 1, -14, 0, 1, -5, LAVA)
    for z in range(-15, -3):
        for x in (-1, 1): v.set(x, 2, z, BARS)
    v.set(0, 2, -15, BARS); v.set(0, 2, -4, BARS)
    for z in (-10, -2, 5):
        for s in (-1, 1): wall_light(v, 5 * s, 8, z, s, 0, 3)
    # casting hall: two vats under their ladles
    for cz in (-7, 6):
        for x in range(-24, -15):
            for z in range(cz - 4, cz + 5):
                q = math.hypot(x + 20, z - cz)
                if q < 2.5: v.set(x, 1, z, LAVA)
                elif q < 3.6: v.set(x, 1, z, TILE[0]); v.set(x, 2, z, BARS)
                if q < 1.2: v.set(x, 5, z, STONE[0])
                if q < 2.3: v.set(x, 6, z, MAG if q < 1.2 else STONE[0]); v.set(x, 7, z, DEEP[0]) if q >= 1.5 else None
        for y in range(7, 10):
            if air(v, -20, y, cz): v.set(-20, y, cz, M + 'chain[axis=y]')
    for z in range(-15, 14):
        if air(v, -20, 10, z): v.set(-20, 10, z, st(DEEP, 'east', 'top') if z % 3 == 0 else BASALT[0])
    for cz in (-3, 2, -11):
        for s in (-1, 1): wall_light(v, -20 + 5 * s, 3, cz, s, 0, 2)
    for z in range(-3, 3): v.set(-27, 1, z, slab(TILE)) if air(v, -27, 1, z) else None
    v.chest(-25, 1, -1, 'east', 'giedi_usine'); v.set(-25, 1, 0, M + 'anvil[facing=north]'); v.set(-25, 1, 1, M + 'cauldron')
    # round pump hall and its store
    for y in range(1, 13):
        for a in (-1, 0, 1):
            for b in (-1, 0, 1): v.set(20 + a, y, 1 + b, (LIGHT if y in (4, 8) and abs(a) + abs(b) == 1 else M + 'polished_basalt[axis=y]') if a or b else STONE[0])
    for y in (4, 8):
        for d, (a, b) in {'e': (2, 0), 'w': (-2, 0), 's': (0, 2), 'n': (0, -2)}.items(): v.set(20 + a, y, 1 + b, GLASS); v.set(20 + a, y - 1, 1 + b, STONE[0]); v.set(20 + a, y + 1, 1 + b, STONE[0])
    for x, z, f in ((24, -1, 'west'), (24, 0, 'west'), (24, 2, 'west'), (24, 3, 'west')): v.set(x, 1, z, st(BRICK, 'east', 'top')); v.set(x, 2, z, M + 'lever[face=floor,facing=west,powered=false]')
    v.set(18, 1, 5, M + 'barrel[facing=up]'); v.set(19, 1, 5, M + 'barrel[facing=up]'); v.set(18, 2, 5, M + 'soul_lantern[hanging=false]')
    for x, z in ((17, -12), (17, -11), (23, -12), (23, -8), (22, -13)): v.set(x, 1, z, M + 'barrel[facing=up]')
    v.set(23, 2, -12, M + 'barrel[facing=up]'); v.chest(20, 1, -14, 'south', 'giedi_usine'); wall_light(v, 20, 3, -11, 1, 0); wall_light(v, 20, 3, -11, -1, 0)
    # the foreman above the gate
    v.fill(-3, 8, 14, 2, 8, 14, st(TILE, 'south', 'top')); seat(v, 0, 8, 15, 'south'); seat(v, -1, 8, 15, 'south')
    v.set(-3, 9, 14, M + 'white_candle[candles=3,lit=true]'); v.set(1, 9, 14, M + 'lever[face=floor,facing=north,powered=true]'); v.set(2, 9, 14, M + 'lever[face=floor,facing=north,powered=false]')
    v.chest(-6, 8, 16, 'north', 'harkonnen_capitaine'); v.set(-7, 8, 16, M + 'bookshelf'); v.set(-7, 9, 16, M + 'bookshelf')
    v.banner(4, 8, 16, 'harkonnen', 8); wall_light(v, -6, 9, 14, -1, 0, 2); wall_light(v, 3, 10, 15, 0, 1); wall_light(v, -3, 10, 15, 0, 1)
    for s in (-1, 1): wall_light(v, 0, 2, 14, s, 0, 3); wall_light(v, 0, 2, 19, s, 0, 3)
    v.mark(0, 1, 2, 'giedi_usine', 'harkonnen_chef')
    for p in ((-5, 1, -8), (5, 1, -12), (-15, 1, 0), (17, 1, -1), (3, 1, 8), (2, 8, 13)): v.mark(*p, 'harkonnen', 'harkonnen_g')


def run(out, names):
    structlib.OUT = out
    for n in names: globals()[n]().save(n)
if __name__ == '__main__':
    a = sys.argv[1:]; out = a.pop(0) if a and not a[0].startswith('giedi_') else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../server/kubejs/data/dune/structure')
    run(out, a or ['giedi_arena', 'giedi_factory'])
