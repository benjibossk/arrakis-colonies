"""Kaitain, seat of the Emperor: the Imperial palace and the open-air shell theatre.
Usage: python -X utf8 tools/place_kaitain.py [outdir] [kaitain_pavilion] [kaitain_theatre]
Same palette as the colony style (tools/colony_house_corrino.py): pale calcite plates over screens of thin fins, white or gilded (brass bars on a dark core).
Axes: x = 0 is the axis of symmetry, +z (south) is the entrance, y = 0 the ground layer, people stand at y = 1."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, structlib
from voxkit import V, AIR, box, inter, minus, fam

M, C = 'minecraft:', 'create:'
WALL, FOOT, TRIM, BACK = C + 'polished_cut_calcite', C + 'cut_diorite', C + 'polished_cut_diorite', C + 'polished_cut_andesite'
DARK, PAVE, FLOOR, FIN, BARS = M + 'gray_concrete', M + 'smooth_stone', M + 'polished_diorite', C + 'polished_cut_calcite_wall', 'createdeco:brass_bars'
CAL, AND, DIO = fam(WALL), fam(BACK), fam(TRIM)
GLOW, WATER, GRASS, CARPET, CHAIN = M + 'ochre_froglight[axis=y]', M + 'water[level=0]', M + 'grass_block', M + 'red_carpet', M + 'chain[axis=y]'
CYP, TRUNK, HEDGE = M + 'spruce_leaves[distance=1,persistent=true]', M + 'spruce_log[axis=y]', M + 'oak_leaves[distance=1,persistent=true]'
WOOD, PLANK, SHELF = M + 'dark_oak_stairs', M + 'dark_oak_planks', M + 'bookshelf'
SIDES = ((1, 0), (-1, 0), (0, 1), (0, -1))


def st(f, facing, half='bottom'): return f'{f if isinstance(f, str) else f[1]}[facing={facing},half={half}]'
def sl(f, t='bottom'): return f'{f[2]}[type={t}]'
def lantern(hang=False): return f'{M}lantern[hanging={"true" if hang else "false"}]'
def lamp(facing): return f'createdeco:yellow_brass_lamp[facing={facing},inverted=true,lit=true]'
def edge(c): return {p for p in c if any((p[0] + a, p[1] + b) not in c for a, b in SIDES)}
def oval(x1, z1, x2, z2, R=0):
    """Cells of a rectangle with corners rounded by R."""
    out = set()
    for x in range(x1, x2 + 1):
        for z in range(z1, z2 + 1):
            a, b = max(x1 + R - x, x - x2 + R, 0), max(z1 + R - z, z - z2 + R, 0)
            if a * a + b * b <= (R + .35) ** 2: out.add((x, z))
    return out
def grow(r, i): return r[0] - i, r[1] - i, r[2] + i, r[3] + i
def disc(cx, cz, r): return {(x, z) for x in range(int(cx - r) - 1, int(cx + r) + 2) for z in range(int(cz - r) - 1, int(cz + r) + 2) if math.hypot(x - cx, z - cz) <= r}
def circles(u, w, R=4, S=4):
    """Interlocking circles, the motif of the House: is the cell on one of them?"""
    for i in (-1, 0, 1, 2):
        for j in (-1, 0, 1, 2):
            if abs(math.hypot(u % S - i * S, w % S - j * S) - R) < .42: return True
    return False


class P(V):
    def layer(s, cells, y, b): [s.set(x, y, z, b) for x, z in cells]
    def sfill(s, x1, y1, z1, x2, y2, z2, b):
        s.fill(x1, y1, z1, x2, y2, z2, b); s.fill(-x2, y1, z1, -x1, y2, z2, b)
    def screen(s, cells, y, h, kind, glow=0):
        """One band of a mass. gold: brass bars on a dark core; fin: thin white posts; flute: pillars two wide; blade: one pillar out of three, deep shade between."""
        e = edge(cells); in1 = edge(cells - e)
        for x, z in cells:
            q = abs(x) if (x, z + 1) not in cells or (x, z - 1) not in cells else abs(z)
            for j in range(y, y + h):
                b = WALL
                if (x, z) in e and kind != 'plain':
                    b = {'gold': BARS, 'fin': FIN if q % 2 == 0 else AIR, 'flute': WALL if q % 3 else AIR, 'blade': WALL if q % 3 == 0 else AIR}[kind]
                    if j == y and kind != 'gold': b = FOOT
                elif (x, z) in in1 and kind != 'plain':
                    b = DARK if kind in ('gold', 'blade') else BACK
                    if glow and q % glow == glow // 2 and y + 1 < j < y + h - 1: b = GLOW
                s.set(x, j, z, b)
    def plate(s, r, R, y, inlay=True, edge_h=True):
        """Two courses stepped outwards: what gives the palace its long horizontal shadow lines."""
        a, b = oval(*r, R), oval(*grow(r, 1), R + 1)
        s.layer(a, y, WALL); s.layer(b, y + 1, WALL)
        for x, z in edge(a): s.set(x, y, z, BACK)
        for x, z in edge(b): s.set(x, y, z, sl(CAL, 'top')) if (x, y, z) not in s.b or s.b[x, y, z] == AIR else None
        if inlay:
            c = b - edge(b); c -= edge(c); s.layer(edge(c), y + 1, PAVE)
        return y + 2
    def stage(s, r, y, h, kind, R=0, glow=0):
        s.screen(oval(*grow(r, -1), max(0, R - 1)), y, h, kind, glow); return s.plate(r, R, y + h)
    def rail(s, cells, y):
        for x, z in edge(cells):
            if s.b.get((x, y, z), AIR) == AIR: s.set(x, y, z, FIN if (x + z) % 2 else sl(CAL))
    def cypress(s, x, z, h, y=1):
        for j in range(h):
            s.set(x, y + j, z, TRUNK if j < h - 2 else CYP)
            if 0 < j < h - 2:
                for a, b in SIDES: s.put(x + a, y + j, z + b, CYP)
            if h > 8 and 2 < j < h * .55:
                for a in (-1, 1):
                    for b in (-1, 1):
                        if (j + a + b) % 3: s.put(x + a, y + j, z + b, CYP)
    def column(s, x, z, y1, y2):
        """Fluted: a round shaft, four grooves, a plinth and a spreading head."""
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                s.fill(x + a, y1, z + b, x + a, y2, z + b, FIN if a and b else WALL)
                s.set(x + a, y1, z + b, FOOT); s.set(x + a, y2, z + b, TRIM)
    def pool(s, cells, y, rim=WALL):
        """Raised basin on a full floor: the water cannot run out."""
        e = edge(cells); s.layer(cells - e, y, WATER); s.layer(e, y, rim); s.layer(cells, y - 1, TRIM)


def ground(v, inside, seed=0.):
    """Lawn with a wavy outline; unset outside, so the terrain runs up to the walls."""
    for x in range(-45, 46):
        for z in range(-45, 46):
            if inside(abs(x) + .9 * math.sin(z * .55 + seed) + .7 * math.sin(z * 1.3), z + .9 * math.sin(abs(x) * .5 + seed) + .7 * math.sin(abs(x) * 1.4)): v.set(x, 0, z, GRASS); v.fill(x, 1, z, x, 4, z, AIR)


def horn(v, s, x0, z1, z2, top, foot, base=9):
    """Tall slab at the end of the palace, its foot sweeping down to the roof."""
    rx, ry = 9, (top - foot) * .52
    def f(X, Y, Z):
        X = np.abs(X - .5) + .5
        curve = (1 - np.sqrt(np.minimum(X - x0, 0) ** 2 / rx ** 2 + np.minimum(Y - foot - ry, 0) ** 2 / ry ** 2)) * rx   # > 0 inside the hollow
        body = np.maximum.reduce([x0 - rx - X, X - x0 - 3, 1 - Y, Y - top, z1 - Z, Z - z2 - 1])
        return np.maximum(body, np.where((X < x0) & (Y > foot), curve, -1.))
    b = (x0 - rx, base, z1, x0 + 4, top, z2) if s > 0 else (-x0 - 4, base, z1, -x0 + rx, top, z2)
    v.sculpt(f, b, lambda *_: CAL)
    v.fill(s * x0, 1, z1, s * (x0 + 2), base, z2, WALL)
    for z in range(z1 + 1, z2, 2): v.fill(s * (x0 + 2), 3, z, s * (x0 + 2), top - 4, z, AIR); v.fill(s * (x0 + 1), 3, z, s * (x0 + 1), top - 4, z, BACK)
    v.fill(s * x0, top - 3, z1, s * (x0 + 2), top - 3, z2, DARK)


def palace():
    v = P()
    ground(v, lambda x, z: x < 43.5 and -30 < z < 43.5 and not (x > 38 and z > 36 and x + z > 80))
    # ================= masses, bottom to top
    T1 = (-38, -30, 38, 12)
    v.layer(oval(*grow(T1, 0), 3), 0, TRIM); y = v.stage(T1, 1, 8, 'blade', 3, 9)
    for s in (-1, 1):                                                   # the two walls of the review court
        r = (10, 13, 26, 27) if s > 0 else (-26, 13, -10, 27)
        v.layer(oval(*r), 0, TRIM); v.stage(r, 1, 8, 'flute', 0)
    v.stage((-36, -30, 36, 9), 11, 5, 'gold', 6)                         # y 11-17
    for s in (-1, 1):                                                   # gilded drums, higher than the band behind
        r = (18, -5, 36, 13) if s > 0 else (-36, -5, -18, 13)
        v.stage(r, 11, 7, 'gold', 9); q = oval(*grow(r, -3), 6); v.layer(q, 20, GRASS); v.layer(edge(q), 20, WALL); q -= edge(q); v.layer(edge(q), 21, HEDGE); v.cypress(27 * s, 4, 9, 21)
        for x, z in edge(oval(*grow(r, -1), 8)):                      # toothed ring on the edge of the roof
            if (x + z) % 3 == 0: v.set(x, 20, z, FIN)
    v.stage((-25, -25, 25, 6), 18, 5, 'fin', 8, 0)                       # y 18-24, the hall is inside
    crown(v)
    # frontispiece: a flat wall over a portico, cut in two by the black slot
    v.fill(-9, 9, 7, 9, 25, 12, WALL); v.fill(-10, 25, 6, 10, 26, 13, WALL); v.fill(-10, 9, 13, 10, 10, 13, WALL)
    for x in range(-9, 10):
        if abs(x) % 2 and abs(x) > 1: v.fill(x, 12, 12, x, 23, 12, FIN); v.fill(x, 12, 11, x, 23, 11, BACK)
    v.fill(-1, 9, 11, 1, 26, 13, AIR); v.fill(-1, 9, 10, 1, 26, 10, DARK); v.fill(0, 13, 10, 0, 23, 10, GLOW); v.fill(0, 13, 11, 0, 23, 11, BARS)
    v.fill(-1, 11, 11, 1, 11, 11, DARK); v.fill(-1, 9, 11, 1, 10, 13, WALL)
    # ================= horns
    for s in (-1, 1): horn(v, s, 40, -15, -6, 47, 11); horn(v, s, 38, -28, -23, 34, 11)
    # ================= roofs: gardens on the walls of the court, planters, roof lights
    for s in (-1, 1):
        v.pool(oval(min(16 * s, 20 * s), 17, max(16 * s, 20 * s), 23), 11)
        for x, z, h in ((13, 25, 9), (13, 22, 7), (13, 16, 8), (23, 25, 8), (23, 16, 6)): v.set(x * s, 10, z, GRASS); v.cypress(x * s, z, h, 11)
        for x in (10, 25):                                                # fluted corner pylons, stepped back at the top
            for z in (14, 26):
                a, b = (x, x + 2) if x == 10 else (x - 1, x + 1); a, b = min(a * s, b * s), max(a * s, b * s); z1 = z if z == 26 else z - 1
                v.fill(a, 1, z1, b, 12, z1 + 2, WALL); v.fill(a + 1, 2, z1 + 2, a + 1, 10, z1 + 2, BACK if z == 26 else WALL); v.fill(a, 13, z1, b, 13, z1 + 2, sl(CAL)); v.set(a + 1, 13, z1 + 1, TRIM); v.set(a + 1, 14, z1 + 1, FIN)
                ox = (x if x == 10 else x + 1) * s; v.fill(ox, 2, z1 + 1, ox, 10, z1 + 1, BACK)
        for z in range(-24, 7, 6):
            if z < -6: v.fill(27 * s, 18, z, 33 * s, 18, z + 1, sl(CAL)); v.fill(29 * s, 18, z, 31 * s, 18, z + 1, WALL); v.set(30 * s, 19, z, FIN); v.set(30 * s, 19, z + 1, FIN)
        for x in range(28, 37, 2): v.set(x * s, 11, 11, HEDGE) if v.get(x * s, 11, 11) in (None, AIR) else None
    v.rail(oval(*grow((-25, -25, 25, 6), 1), 9), 25)
    for s in (-1, 1):
        a, b = min(16 * s, 20 * s), max(16 * s, 20 * s)
        for z1, z2 in ((-20, -14), (-10, -4), (0, 3)):                    # raised beds along the roof slots
            v.fill(a, 25, z1, b, 25, z2, WALL); v.fill(a + 1, 25, z1 + 1, b - 1, 25, z2 - 1, GRASS); v.fill(a + 1, 26, z1 + 1, b - 1, 26, z2 - 1, HEDGE)
        v.cypress(18 * s, -17, 7, 26); v.cypress(18 * s, -7, 6, 26)
        for x in (6, 12): v.layer(disc(x * s, -22, 2.3), 25, sl(CAL)); v.layer(disc(x * s, -22, 1.2), 25, WALL); v.set(x * s, 26, -22, FIN)
    court(v); hall(v); rooms(v); garden(v); front(v)
    return v


def crown(v):
    """The top of the palace is wider than what carries it: a neck, a gilded gallery, a ring of teeth leaning over it."""
    v.screen(oval(-6, -14, 6, 3, 4), 25, 2, 'fin'); v.stage((-9, -17, 9, 7), 27, 5, 'gold', 7)
    c = oval(-9, -17, 9, 7, 7); v.layer(oval(-10, -18, 10, 8, 8), 34, WALL); v.layer(edge(oval(-10, -18, 10, 8, 8)), 34, DARK)
    ring = edge(oval(-11, -19, 11, 9, 9)); v.layer(oval(-11, -19, 11, 9, 9), 35, WALL)
    for x, z in ring:
        q = abs(x) if abs(x) < 9 and (z > 0 or z < -12) else abs(z + 5)
        if q % 2 == 0: v.set(x, 33, z, FIN); v.set(x, 34, z, FIN)
        v.set(x, 36, z, WALL if q % 2 == 0 else sl(CAL))
    low = oval(-8, -16, 8, 6, 6); v.layer(low, 36, PAVE); v.layer(edge(low), 36, TRIM); v.layer(edge(c), 36, sl(CAL))
    top = oval(-4, -12, 4, 2, 4); v.layer(top, 36, WALL); v.layer(top - edge(top), 37, WALL); v.layer(edge(top), 37, sl(CAL)); v.fill(-1, 38, -9, 1, 38, -1, sl(CAL))


def court(v):
    """Review court: paved, two straight channels, the portico at the end."""
    for z in range(13, 46):
        for x in range(-9, 10):
            v.set(x, 0, z, PAVE if abs(x) > 4 else FLOOR if circles(x, z - 13) else TRIM); v.fill(x, 1, z, x, 7, z, AIR)
        for s in (-1, 1): v.set(4 * s, 0, z, BACK)
    for x in (45,):
        for s in (-1, 1): v.rm(9 * s, 0, 45), v.rm(8 * s, 0, 45)
    for s in (-1, 1):
        for a, b in ((15, 29), (37, 43)): v.pool(oval(min(5 * s, 8 * s), a, max(5 * s, 8 * s), b), 1)
        for z in (20, 29):                                               # bridges to the wings and the gardens
            v.fill(5 * s, 1, z - 1, 8 * s, 1, z + 1, WALL)
            for k in (-1, 0, 1): v.set(4 * s, 1, z + k, st(CAL, 'east' if s > 0 else 'west')); v.set(9 * s, 1, z + k, st(CAL, 'west' if s > 0 else 'east'))
        for z in (17, 24): v.set(5 * s, 2, z, lantern()); v.set(8 * s, 2, z, FIN)
        for z in (15, 26): v.banner(9 * s, 1, z, 'corrino', 4 if s > 0 else 12)
        for z in (14, 17, 23, 26): v.set(9 * s, 7, z, lamp('west' if s > 0 else 'east')) if v.get(10 * s, 7, z) == WALL else None
    # portico: a deep dark porch behind fluted columns
    v.fill(-8, 1, 11, 8, 8, 13, AIR); v.fill(-8, 0, 10, 8, 0, 13, TRIM); v.fill(-9, 1, 10, 9, 8, 10, WALL)
    for x in (-7, -3, 3, 7): v.column(x, 13, 1, 8)
    for x in (-5, 5): v.fill(x, 3, 10, x, 6, 10, GLOW); v.fill(x, 3, 11, x, 6, 11, BARS)
    v.fill(-1, 1, 10, 1, 5, 10, AIR); v.fill(-2, 6, 10, 2, 6, 10, DARK)
    for x in (-2, 2): v.fill(x, 1, 10, x, 5, 10, DARK); v.set(x, 6, 11, lamp('south'))


def hall(v):
    """Throne amphitheatre: rows in a half circle, aisles sunk between them, the throne under a slot of golden light."""
    # vestibule and side corridors
    v.fill(-20, 1, 7, 20, 7, 9, AIR); v.fill(-20, 0, 7, 20, 0, 9, FLOOR)
    for s in (-1, 1):
        v.fill(18 * s, 1, -20, 20 * s, 7, 9, AIR); v.fill(18 * s, 0, -20, 20 * s, 0, 9, FLOOR); v.fill(19 * s, 1, -13, 19 * s, 1, 8, CARPET)
        for z in range(-12, 9, 4):
            v.set(19 * s, 7, z, lantern(True)); v.set(19 * s, 8, z, WALL)
            if z not in (-8, -4, 8): v.fill(21 * s, 2, z, 21 * s, 5, z, DARK); v.set(21 * s, 1, z, TRIM)
        for x in (6, 12): v.set(x * s, 7, 8, lantern(True))
        v.fill(8 * s, 2, 6, 14 * s, 5, 6, DARK); [v.fill(x * s, 2, 7, x * s, 5, 7, FIN) for x in (8, 10, 12, 14)]
    X, Z1, Z2, TOP = 16, -20, 4, 22
    v.fill(-X, 1, Z1, X, TOP - 1, Z2, AIR); v.fill(-X - 1, 1, Z1 - 1, X + 1, TOP, Z1 - 1, WALL)
    for s in (-1, 1): v.fill(17 * s, 1, -21, 17 * s, TOP, 5, WALL); v.fill(17 * s, 8, -20, 17 * s, 19, 4, BACK); [v.fill(17 * s, 8, z, 17 * s, 19, z, WALL) for z in range(-20, 5, 2)]
    v.fill(-17, 1, 5, 17, TOP, 6, WALL); v.fill(-X, TOP, Z1, X, TOP, Z2, WALL)
    for x in range(-X, X + 1):
        for z in range(Z1, Z2 + 1):
            d = math.hypot(x, max(0, z + 10)); h = min(5, max(0, math.ceil((d - 8.2) / 1.7)))
            v.set(x, 0, z, FLOOR if circles(x, z + 10) else BACK if d > 7.6 else TRIM)
            if abs(x) <= 2 and z > -4 or -11 <= z <= -9: h = 0
            if h:
                v.fill(x, 1, z, x, h, z, TRIM); low = min(5, max(0, math.ceil((d - 1 - 8.2) / 1.7)))
                if low < h: v.set(x, h, z, WALL)                          # pale nosing on every row
                elif h < 5: v.set(x, h + 1, z, st(WOOD, 'south' if z > -8 and abs(x) < z + 12 else 'east' if x > 0 else 'west'))
    for z in range(-4, 11): v.set(0, 1, z, CARPET); v.set(-1, 1, z, CARPET); v.set(1, 1, z, CARPET)
    v.fill(-2, 1, 5, 2, 7, 6, AIR); v.fill(-2, 0, 5, 2, 0, 6, FLOOR); v.fill(-1, 1, 4, 1, 1, 9, CARPET)
    for s in (-1, 1):
        v.fill(17 * s, 1, -11, 17 * s, 4, -9, AIR); v.set(17 * s, 0, -10, FLOOR)
        for z in (2, -5, -15): v.column(15 * s, z, 1, 21); v.set(13 * s, 9, z, lamp('west' if s > 0 else 'east'))
        for z in (-11, -9): v.set(9 * s, 1, z, FIN); v.set(9 * s, 2, z, lantern())
        v.fill(12 * s, 22, -18, 13 * s, 24, 2, AIR); v.fill(12 * s, 24, -18, 13 * s, 24, 2, M + 'white_stained_glass')   # the roof slots, open to the sky
        for z in range(-18, 3, 4): v.fill(12 * s, 22, z, 13 * s, 22, z, WALL)
        v.fill(11 * s, 21, -18, 11 * s, 21, 2, st(CAL, 'west' if s > 0 else 'east', 'top')); v.fill(11 * s, 22, -18, 11 * s, 22, 2, TRIM)
    for s in (-1, 1):                                                     # slots of light behind gilded bars, all along the walls
        for z in (-18, -12, -10, -8, -2, 0): v.fill(17 * s, 9, z, 17 * s, 18, z, GLOW); v.fill(16 * s, 8, z, 16 * s, 19, z, BARS)
        v.fill(16 * s, 7, -20, 16 * s, 7, 4, sl(CAL, 'top')); v.fill(16 * s, 20, -20, 16 * s, 20, 4, WALL)
        for x in (5, 8, 11): v.fill(x * s, 9, 5, x * s, 18, 5, GLOW); v.fill(x * s, 8, 4, x * s, 19, 4, BARS)
        for x in (4, 6, 7, 9, 10, 12): v.fill(x * s, 7, 4, x * s, 20, 4, FIN)
    for x in range(-3, 4):                                                # gilded screen of linked circles over the door
        for y in range(9, 20):
            on = circles(x, y - 14, 3, 3); v.set(x, y, 4, BARS if on else AIR); v.set(x, y, 5, GLOW if on else DARK)
    v.fill(-3, 20, 4, 3, 20, 4, WALL); v.fill(-3, 8, 4, 3, 8, 4, WALL)
    for s in (-1, 1):                                                     # the bays on either side of the throne
        for x in (11, 13): v.fill(x * s, 8, -21, x * s, 18, -21, GLOW); v.fill(x * s, 7, -20, x * s, 19, -20, BARS)
        for x in (10, 12, 14): v.fill(x * s, 7, -20, x * s, 20, -20, FIN)
        v.fill(10 * s, 20, -20, 14 * s, 20, -20, WALL)
    # coffered middle of the ceiling, golden circles
    for x in range(-10, 11):
        for z in range(-18, 3):
            if circles(x, z + 10): v.set(x, 21, z, sl(DIO, 'top'))
            if x % 4 == 2 and (z + 10) % 4 == 2: v.set(x, 22, z, GLOW)
    # throne: five steps, a stone seat under the slot of light
    for x in range(-9, 10):
        for z in range(-20, -9):
            r = math.hypot(x, z + 19); h = max(0, min(5, math.floor(9.2 - r))) if r < 8.6 else 0
            if h:
                v.fill(x, 1, z, x, h, z, WALL); v.fill(x, h + 1, z, x, 8, z, AIR)
                if abs(x) <= 2 and z > -16 and math.floor(9.2 - math.hypot(x, z + 20)) != h or abs(x) <= 1 and z in (-15, -14, -13, -12, -11): v.set(x, h, z, st(CAL, 'north'))
    v.fill(-1, 6, -17, 1, 6, -16, CARPET)
    v.fill(-2, 6, -20, 2, 6, -19, TRIM); v.fill(-1, 6, -18, 1, 6, -18, st(DIO, 'north')); v.set(0, 7, -19, st(M + 'polished_blackstone_stairs', 'north'))
    for s in (-1, 1): v.set(s, 7, -19, WALL); v.set(s, 8, -19, FIN); v.fill(2 * s, 7, -20, 2 * s, 11, -20, WALL); v.set(2 * s, 12, -20, FIN); v.set(2 * s, 7, -19, st(CAL, 'north')); v.set(3 * s, 6, -18, FIN); v.set(3 * s, 7, -18, lantern())
    v.fill(-1, 7, -20, 1, 10, -20, M + 'red_concrete'); v.fill(-1, 11, -20, 1, 11, -20, sl(CAL))
    v.fill(-1, 11, -21, 1, 20, -21, M + 'yellow_stained_glass'); v.fill(-1, 11, -22, 1, 20, -22, GLOW); v.fill(-2, 10, -23, 2, 21, -23, WALL)
    for s in (-1, 1):
        for x in (4, 8): v.column(x * s, -20, 1, 21) if x == 8 else [(v.fill(q * s, 6, -20, q * s, 21 - 2 * q, -20, WALL), v.fill(q * s, 6, -19, q * s, 19 - 2 * q - q % 2, -19, BARS if q % 2 else FIN), v.fill(q * s, 22 - 2 * q, -20, q * s, 21, -20, FIN)) for q in (3, 4, 5, 6)]
        v.banner(4 * s, v_top(v, 4 * s, -17), -17, 'corrino', 0)
        for x, z in ((3, -14), (6, -14)): y = v_top(v, x * s, z); v.set(x * s, y, z, FIN); v.set(x * s, y + 1, z, lantern())
    # hanging ring of light over the arena
    ring = edge(disc(0, -9, 5.4))
    for x, z in ring:
        v.set(x, 14, z, BARS); v.set(x, 15, z, BARS)
        if (x + z) % 3 == 0: v.set(x, 13, z, lantern(True))
    for x, z in ((5, -9), (-5, -9), (0, -4), (0, -14)): v.fill(x, 16, z, x, 21, z, CHAIN) if (x, z) in ring else None
    v.mark(0, 1, -9, 'kaitain_pavillon')
    for s in (-1, 1): v.mark(4 * s, 1, -10, 'corrino_g'); v.mark(4 * s, 1, -4, 'corrino_g'); v.mark(3 * s, 1, 16, 'corrino_g'); v.mark(3 * s, 1, 22, 'corrino_g'); v.mark(3 * s, 1, 27, 'corrino_g')


def v_top(v, x, z):
    y = 1
    while v.get(x, y, z) not in (None, AIR): y += 1
    return y


def rooms(v):
    # ---- council room (west): a round pit under a scaled dome
    cx, cz, R = -28, -6, 6.9
    v.fill(-36, 1, -14, -22, 8, 2, WALL)
    for x in range(-36, -20):
        for z in range(-14, 3):
            for y in range(1, 15):
                r = math.hypot(x - cx, z - cz); a = R if y < 5 else R * math.sqrt(max(0, 1 - ((y - 5) / 9.5) ** 2))
                if r <= a: v.set(x, y, z, AIR)
                elif r <= a + 1.6 and y >= 5 and (y < 9 or x > -34):                              # scales: staggered hanging stairs, darker towards the top
                    n = round(math.atan2(z - cz, x - cx) / math.pi * (12 if y < 10 else 8)); f = AND if (n + y) % 2 else fam(M + 'polished_deepslate')
                    d = ('west' if x < cx else 'east') if abs(x - cx) > abs(z - cz) else ('north' if z < cz else 'south')
                    v.set(x, y, z, st(f, d, 'top') if r <= a + .8 and (n + y) % 2 else f[0])
            r = math.hypot(x - cx, z - cz)
            if r <= R: v.set(x, 0, z, FLOOR if circles(x - cx, z - cz, 3, 3) else BACK)
            if 5.2 < r <= R and abs(z - cz) > 1: v.set(x, 1, z, st(WOOD, 'west' if x < cx else 'east') if abs(x - cx) > abs(z - cz) else st(WOOD, 'north' if z < cz else 'south'))
    for x, z in edge(disc(cx, cz, 6.9)):
        if x < -22: v.set(x, 5, z, BARS)
    v.layer(disc(cx, cz, 1.5), 13, AIR); v.layer(disc(cx, cz, 1.5), 14, GLOW); v.layer(disc(cx, cz, 1.5), 15, WALL)
    v.layer(disc(cx, cz, 2.3), 1, DARK); v.layer(disc(cx, cz, 1.5), 1, GLOW)                                                        # lit map table
    for x, z in disc(cx, cz, 2.3): v.set(x, 2, z, M + ('brown_carpet' if (x * 3 + z * 5) % 7 < 3 else 'light_gray_carpet' if math.hypot(x - cx, z - cz) > 1.6 else 'yellow_carpet'))
    for a in range(8): x, z = round(cx + 6.4 * math.cos((a + .5) * math.pi / 4)), round(cz + 6.4 * math.sin((a + .5) * math.pi / 4)); v.set(x, 1, z, FIN); v.set(x, 2, z, lantern())
    v.fill(-22, 1, -7, -21, 4, -5, AIR); v.fill(-22, 0, -7, -21, 0, -5, FLOOR)
    # ---- Imperial salon (east): low bench round a fire, slits to the gardens, an oval of light in the ceiling
    v.fill(22, 1, -5, 35, 7, 8, AIR)
    for x in range(22, 36):
        for z in range(-5, 9): v.set(x, 0, z, FLOOR if circles(x - 28, z - 2, 3, 3) else TRIM); d = math.hypot((x - 28.5) / 6, (z - 1.5) / 6); v.set(x, 7, z, AIR if d < .95 else TRIM); v.set(x, 8, z, GLOW if .6 < d < .78 and (x + z) % 2 else WALL)
    v.fill(21, 1, -4, 21, 4, -2, AIR); v.fill(21, 0, -4, 21, 0, -2, FLOOR)
    for x, z in edge(disc(28, 2, 4.3)):
        if abs(z - 2) > 1: v.set(x, 1, z, st(M + 'red_nether_brick_stairs', ('east' if x > 28 else 'west') if abs(x - 28) > abs(z - 2) else ('south' if z > 2 else 'north')))
    v.layer(disc(28, 2, 2.9), 1, CARPET); v.layer(disc(28, 2, 1.5), 1, DARK); v.set(28, 1, 2, M + 'campfire[facing=north,lit=true]')
    for z in range(-3, 8, 3): v.fill(36, 2, z, 37, 5, z, AIR); v.fill(36, 2, z, 36, 5, z, M + 'yellow_stained_glass_pane')
    for x, z in ((22, 8), (35, 8), (35, -5)): v.set(x, 1, z, M + 'potted_fern'); v.fill(x, 1, z, x, 1, z, WALL); v.set(x, 2, z, M + 'potted_fern')
    for z in range(-5, 9, 3): v.fill(35, 1, z + 1, 35, 6, z + 1, FIN) if z < 7 else None
    for x in range(23, 35, 2):
        if x not in (27, 29): v.fill(x, 1, -5, x, 6, -5, FIN); v.fill(x + 1, 2, -6, x + 1, 5, -6, M + 'red_terracotta') if x not in (27, 29, 33) else None
        v.fill(x, 3, 9, x, 6, 9, DARK); v.fill(x, 3, 8, x, 6, 8, BARS)
    for z in (1, 4, 7): v.set(22, 4, z, lamp('east'))
    v.fill(24, 1, 8, 33, 1, 8, sl(fam(PLANK, WOOD, M + 'dark_oak_slab'), 'top')); [v.set(x, 2, 8, M + b) for x, b in ((25, 'candle[candles=3,lit=true]'), (28, 'decorated_pot'), (32, 'candle[candles=3,lit=true]'))]
    # ---- the Princess's study, behind the salon
    v.fill(22, 1, -18, 35, 6, -7, AIR); v.fill(22, 0, -18, 35, 0, -7, PLANK); v.fill(21, 1, -13, 21, 3, -12, AIR); v.fill(21, 0, -13, 21, 0, -12, PLANK)
    v.fill(28, 1, -6, 29, 3, -6, AIR); v.fill(28, 0, -6, 29, 0, -6, PLANK)
    for x in range(22, 36):
        if x % 4 != 1: v.fill(x, 1, -18, x, 4, -18, SHELF)
        else: v.fill(x, 1, -18, x, 5, -18, WALL)
    v.fill(22, 5, -18, 35, 5, -18, sl(CAL)); v.fill(26, 1, -14, 31, 1, -10, CARPET)
    v.fill(28, 1, -13, 30, 1, -13, sl(fam(PLANK, WOOD, M + 'dark_oak_slab'), 'top')); v.set(29, 1, -12, st(WOOD, 'south')); v.set(28, 2, -13, M + 'candle[candles=2,lit=true]'); v.set(24, 1, -15, M + 'lectern[facing=south]')
    v.set(34, 1, -9, M + 'red_bed[facing=east,part=foot]'); v.set(35, 1, -9, M + 'red_bed[facing=east,part=head]'); v.set(35, 1, -8, WALL); v.set(35, 2, -8, lantern())
    for x in (25, 32): v.set(x, 6, -13, lantern(True)); v.set(x, 7, -13, WALL)
    v.chest(35, 1, -11, 'west', 'kaitain')
    for z in (-15, -12): v.fill(36, 2, z, 37, 4, z, AIR); v.fill(36, 2, z, 36, 4, z, M + 'yellow_stained_glass_pane')
    # ---- gallery behind the throne, five steps up, open on the garden
    for s in (-1, 1):
        v.fill(18 * s, 1, -24, 20 * s, 11, -14, AIR)
        for k in range(5): v.fill(18 * s, 1, -15 - k, 20 * s, 1 + k, -15 - k, WALL); v.fill(18 * s, 1 + k, -15 - k, 20 * s, 1 + k, -15 - k, st(CAL, 'north'))
        v.fill(18 * s, 1, -24, 20 * s, 5, -20, WALL); v.set(19 * s, 12, -18, WALL); v.set(19 * s, 11, -18, lantern(True))
    v.fill(-32, 6, -28, 32, 15, -24, AIR)
    for x in range(-32, 33):
        for z in range(-28, -23): v.set(x, 5, z, FLOOR if circles(x, z + 26) else TRIM); v.set(x, 15, z, AIR if z in (-26,) else WALL)
        if x % 4 == 0:
            v.fill(x, 6, -28, x, 14, -28, FIN if x % 8 else WALL)
            if abs(x) not in (20, 16) : v.fill(x, 6, -24, x, 14, -24, FIN); v.set(x, 6, -24, FOOT)
            v.fill(x, 14, -27, x, 14, -25, WALL); v.set(x, 13, -26, lantern(True))
        elif abs(x) < 32 and abs(x) not in (18, 19, 17):
            v.fill(x, 11, -29, x, 14, -29, BARS); v.fill(x, 11, -28, x, 14, -28, AIR)
            v.fill(x, 7, -29, x, 8, -29, BARS)
    for x in (0, -16, 16):                                                 # three doors to the terrace
        v.fill(x - 1, 6, -31, x + 1, 8, -28, AIR); v.fill(x - 1, 5, -31, x + 1, 5, -28, FLOOR); v.fill(x - 1, 9, -28, x + 1, 9, -28, WALL) if x else None
    for x in (-28, -24, -12, -8, 8, 12, 24, 28):
        if v.get(x + 2, 6, -24) in (None, AIR): v.set(x + 2, 6, -24, st(WOOD, 'south')); v.set(x + 1, 6, -24, st(WOOD, 'south'))
    for x in (-22, -6, 6, 22): v.set(x, 6, -24, TRIM); v.set(x, 7, -24, M + 'decorated_pot'); 
    v.banner(-30, 6, -24, 'corrino', 0); v.banner(30, 6, -24, 'corrino', 0); v.chest(-31, 6, -26, 'east', 'kaitain')
    # ---- in the walls of the court: guard room (west), archive (east)
    for s in (-1, 1):
        v.fill(12 * s, 1, 16, 24 * s, 7, 25, AIR); v.fill(12 * s, 0, 16, 24 * s, 0, 25, FLOOR); v.fill(10 * s, 1, 19, 12 * s, 4, 21, AIR); v.fill(10 * s, 0, 19, 12 * s, 0, 21, FLOOR); v.fill(10 * s, 5, 19, 11 * s, 5, 21, DARK)
        for x in (15, 21): v.set(x * s, 7, 20, lantern(True)); v.set(x * s, 7, 24, lantern(True)); v.set(x * s, 7, 17, lantern(True)); v.fill(x * s, 1, 20, x * s, 1, 20, CARPET)
        v.fill(14 * s, 1, 20, 22 * s, 1, 20, CARPET)
    for z in (17, 19, 22, 24): v.set(-24, 1, z, M + 'white_bed[facing=west,part=head]'); v.set(-23, 1, z, M + 'white_bed[facing=west,part=foot]')
    v.fill(-20, 1, 25, -14, 1, 25, M + 'barrel[facing=up]'); v.fill(-20, 1, 16, -14, 1, 16, M + 'polished_andesite'); v.set(-17, 1, 16, M + 'grindstone[face=floor,facing=south]'); v.set(-15, 2, 16, lantern()); v.set(-19, 1, 16, M + 'smithing_table')
    v.chest(-22, 1, 25, 'north', 'kaitain')
    for x in range(14, 23): v.fill(x, 1, 25, x, 5, 25, SHELF if x % 4 != 2 else WALL); v.fill(x, 1, 16, x, 5, 16, SHELF if x % 4 != 2 else WALL)
    for z in (18, 22): v.fill(16, 1, z, 20, 1, z, sl(fam(PLANK, WOOD, M + 'dark_oak_slab'), 'top')); v.set(18, 2, z, M + 'candle[candles=3,lit=true]'); v.set(17, 1, z + 1, st(WOOD, 'south')); v.set(19, 1, z + 1, st(WOOD, 'south'))


def garden(v):
    """Private garden of the Princess, on a terrace five blocks above the land."""
    c = oval(-34, -44, 34, -31, 9); e = edge(c)
    v.layer(c, 0, TRIM); v.screen(c, 1, 4, 'flute')
    for x, z in c: v.set(x, 5, z, GRASS); v.fill(x, 6, z, x, 10, z, AIR) if z < -32 else None
    v.layer(e, 5, WALL); v.rail(c, 6)
    for x, z in c - e:
        if abs(x) <= 2 or z >= -33 or abs(abs(x) - 16) <= 1 and z > -36: v.set(x, 5, z, FLOOR if circles(x, z + 34) else PAVE)
    for s in (-1, 1):
        a, b = disc(10 * s, -38, 3.4), disc(15 * s, -38, 3.4); w = (a | b); v.layer(w, 4, TRIM); v.layer(w, 5, WATER); v.layer(edge(a) | edge(b), 5, WALL)   # two linked circles
        for x, z in edge(oval(min(4 * s, 21 * s), -43, max(4 * s, 21 * s), -36, 4)):
            if (x, z) in c - e and v.get(x, 5, z) == GRASS: v.set(x, 6, z, HEDGE if (x + z) % 4 else M + 'white_tulip')
        for x, z, h in ((4, -42, 8), (22, -42, 9), (22, -35, 7), (28, -38, 10), (31, -34, 7)): v.cypress(x * s, z, h, 6)
        for x in range(23, 31):
            for z in range(-41, -34):
                if (x * s, z) in c - e and v.get(x * s, 6, z) in (None, AIR) and v.get(x * s, 5, z) == GRASS and (x * 5 + z * 3) % 4 == 0: v.set(x * s, 6, z, M + ('white_tulip', 'red_tulip', 'lily_of_the_valley')[(x + z) % 3])
        v.set(3 * s, 6, -36, st(CAL, 'east' if s > 0 else 'west')); v.set(3 * s, 6, -35, FIN); v.set(3 * s, 7, -35, lantern()); v.set(18 * s, 6, -34, FIN); v.set(18 * s, 7, -34, lantern())
        for k in range(5):                                                # flight down to the land
            v.fill((35 + k) * s, 1, -36, (35 + k) * s, 5 - k, -34, WALL); v.fill((35 + k) * s, 5 - k, -36, (35 + k) * s, 5 - k, -34, st(CAL, 'west' if s > 0 else 'east')); v.fill((35 + k) * s, 0, -36, (35 + k) * s, 0, -34, TRIM); v.fill((35 + k) * s, 6 - k, -36, (35 + k) * s, 9, -34, AIR)
        v.fill(34 * s, 6, -36, 34 * s, 9, -34, AIR); v.fill(33 * s, 5, -36, 34 * s, 5, -34, PAVE)
    for x in (-3, 3):                                                      # small pavilion at the end of the axis
        for z in (-43, -40): v.fill(x, 6, z, x, 9, z, FIN)
    v.layer(oval(-4, -44, 4, -39), 10, WALL); v.layer(edge(oval(-4, -44, 4, -39)), 10, sl(CAL, 'top')); v.fill(-1, 6, -43, 1, 6, -43, st(CAL, 'north')); v.set(0, 9, -41, lantern(True))


def front(v):
    """Gate of two tall slabs, gardens with linked round pools, cypresses."""
    for s in (-1, 1):
        a, b = min(5 * s, 9 * s), max(5 * s, 9 * s)
        v.fill(a, 0, 31, b, 0, 35, TRIM); v.fill(a, 1, 31, b, 20, 35, WALL); v.fill(a, 1, 31, b, 1, 35, FOOT)
        for z in (31, 35):
            for x in (6, 8): v.fill(x * s, 2, z, x * s, 18, z, BACK if z == 0 else AIR); v.fill(x * s, 2, 32 if z == 31 else 34, x * s, 18, 32 if z == 31 else 34, BACK)
        for x in (5, 9): v.fill(x * s, 2, 33, x * s, 18, 33, AIR); v.fill((x + (1 if x == 5 else -1)) * s, 2, 33, (x + (1 if x == 5 else -1)) * s, 18, 33, BACK)
        v.fill(a, 19, 31, b, 19, 35, DARK); v.fill(6 * s, 21, 32, 9 * s, 23, 34, WALL); v.fill(8 * s, 24, 32, 9 * s, 25, 34, WALL); v.fill(6 * s, 24, 32, 7 * s, 24, 34, sl(CAL))
        v.fill(5 * s, 21, 32, 5 * s, 21, 34, sl(CAL))
        v.set(4 * s, 5, 32, lamp('west' if s > 0 else 'east')); v.set(4 * s, 5, 34, lamp('west' if s > 0 else 'east'))
        # beds, pools, trees
        cx = 24 * s; p, q = disc(20 * s, 36, 5.4), disc(28 * s, 36, 5.4); w = p | q
        v.layer(w, 0, TRIM); v.layer(w, 1, WATER); v.layer(edge(p) | edge(q), 1, WALL); v.layer(edge(w), 1, WALL)
        isle = disc(24 * s, 36, 1.2); v.layer(isle, 1, GRASS); v.cypress(24 * s, 36, 12, 2)
        for z in range(28, 31):
            for x in range(9, 40): v.set(x * s, 0, z, FLOOR if circles(x, z - 29) else PAVE); v.fill(x * s, 1, z, x * s, 5, z, AIR) if x > 9 and v.get(x * s, 1, z) in (None, AIR, GRASS) else None
        for z in range(14, 31):
            for x in range(31, 34): v.set(x * s, 0, z, FLOOR if circles(x, z) else PAVE)
        for x, z, h in ((11, 31, 13), (11, 35, 11), (11, 39, 12), (11, 43, 10), (29, 26, 10), (29, 20, 9), (36, 26, 11), (36, 20, 9), (36, 14, 10), (36, 33, 12), (34, 41, 9), (28, 43, 8), (19, 43, 9), (41, 24, 9), (42, 2, 11), (42, 8, 9)):
            if (x * s, 0, z) in v.b: v.set(x * s, 0, z, GRASS); v.cypress(x * s, z, h)
        for x in range(12, 33):
            if (x * s, 0, 42) in v.b and v.get(x * s, 0, 42) == GRASS: v.put(x * s, 1, 42, HEDGE)
        for z in range(15, 27):
            if z % 6 != 2: v.put(30 * s, 1, z, HEDGE); v.put(34 * s, 1, z, HEDGE)
        for x in range(36, 41):
            for z in range(15, 28):
                if (x * 3 + z * 5) % 7 == 0 and v.get(x * s, 0, z) == GRASS: v.put(x * s, 1, z, M + ('white_tulip', 'red_tulip', 'oxeye_daisy')[(x + z) % 3])
        for x, z in ((14, 31), (32, 31), (30, 28)): v.set(x * s, 1, z, FIN); v.set(x * s, 2, z, lantern())
    # crossbar and its gilded lattice of circles
    v.fill(-4, 16, 32, 4, 17, 34, WALL); v.fill(-4, 18, 33, 4, 18, 33, sl(CAL)); v.fill(-4, 15, 33, 4, 15, 33, DARK)
    for x in range(-4, 5):
        for y in range(9, 15):
            if circles(x, y - 15) or abs(x) == 4: v.set(x, y, 33, BARS)


def theatre():
    """The Lip: curved fins fan out round a stage like an open shell; rows of seats at their foot, a mirror of water in front."""
    v = P(); W, cz = 24, -2
    for x in range(-W, W + 1):
        for z in range(-W, W + 1):
            if math.hypot(x, z) + 1.1 * math.sin(math.atan2(z, abs(x)) * 7) < 24.6 or abs(x) < 23 and abs(z) < 19 and abs(x) + abs(z) < 38: v.set(x, 0, z, GRASS); v.fill(x, 1, z, x, 4, z, AIR)
    SPAN, N = math.radians(118), 10                                         # half opening of the fan, fins on each side
    def polar(X, Z): return np.hypot(X - .5, Z - cz - .5), np.arctan2(np.abs(X - .5), -(Z - cz - .5))   # angle 0 = north
    def height(a): return 17 + 9 * np.sin(np.clip(a, 0, SPAN) / SPAN * math.pi / 2) ** 1.5              # lower on the axis, high at the lips
    def reach(Y): return 12.4 + 9.6 * (1 - (1 - np.clip((Y - 1) / 22, 0, 1)) ** 1.7)        # flat at the foot, then rising like a hull
    step = SPAN / (N - .5)
    for x in range(-W, W + 1):                                             # the skin, set back between the fins, gilded at the rim
        for z in range(-W, 20):
            r, a = polar(np.float64(x + .5), np.float64(z + .5)); a = float(a)
            if a > SPAN: continue
            top = int(height(a) - 9)
            for y in range(1, top + 1):
                lo, hi = reach(y) + .9, max(reach(y) + 2.2, reach(y + 1) + 1.7)
                if lo <= r < hi: v.set(x, y, z, sl(CAL) if y == top else BACK)
    for s in (-1, 1):
        for k in range(N):
            a = (k + .5) * step; top = int(height(a))
            for y in range(1, top + 1):
                r1 = reach(y) - (.5 if y < top - 6 else 0); r2 = max(reach(y) + (2.8 if y < top - 9 else 1.6 if y < top - 6 else .8 if y < top - 3 else 0), reach(y + 1) + .6 if y < top else 0)
                for r in np.arange(r1, r2 + .01, .3): v.set(round(r * math.sin(a)) * s, y, cz - round(r * math.cos(a)), WALL)
            x, z = round((reach(top) + .3) * math.sin(a)) * s, cz - round((reach(top) + .3) * math.cos(a)); v.put(x, top + 1, z, FIN)
    # rows of seats, cut by three stairs
    for x in range(-14, 15):
        for z in range(-17, 12):
            r, a = math.hypot(x, z - cz), math.atan2(abs(x), -(z - cz))
            if r > 15.2 or a > SPAN: continue
            v.set(x, 0, z, TRIM)
            if r <= 8.4 or r > reach(6) or abs(x) <= 1 and z < 0: continue
            h = min(5, math.ceil((r - 8.4) / 1.25))
            if v.get(x, h, z) in (None, AIR) or r < 13.2:
                low = max(0, math.ceil((r - 1 - 8.4) / 1.25)); v.fill(x, 1, z, x, h, z, FOOT); aisle = any(abs(a - t) * r < 1.1 for t in (.95, 1.75))
                f = ('east' if x > 0 else 'west') if abs(x) > abs(z - cz) else ('south' if z > cz else 'north')
                v.set(x, h, z, st(DIO if aisle else AND if h % 2 else CAL, f) if low < h else BACK if aisle else WALL)
    # axis: a way through the shell, under a portal
    for z in range(-23, -9): v.fill(-1, 1, z, 1, 5, z, AIR); v.fill(-1, 0, z, 1, 0, z, PAVE)
    for s in (-1, 1): v.fill(2 * s, 1, -17, 2 * s, 9, -11, WALL); v.fill(2 * s, 1, -18, 2 * s, 11, -17, WALL); v.fill(3 * s, 1, -17, 3 * s, 7, -14, WALL)
    v.fill(-2, 6, -17, 2, 7, -12, WALL); v.fill(-2, 8, -17, 2, 8, -13, sl(CAL)); v.fill(-1, 9, -17, 1, 11, -17, BARS); v.fill(-2, 12, -18, 2, 12, -16, WALL); v.set(0, 5, -15, lantern(True)); v.set(0, 5, -12, lantern(True))
    # stage
    for x, z in disc(0, cz, 7.4): v.set(x, 0, z, TRIM)
    S = disc(0, 1, 5.4); v.layer(S, 0, TRIM); v.layer(S, 1, BACK)
    for x, z in S: v.set(x, 1, z, FLOOR if circles(x, z - 1, 3, 3) else BACK)
    for x, z in edge(S): v.set(x, 1, z, sl(CAL))
    for s in (-1, 1):
        v.set(4 * s, 2, -1, FIN); v.set(4 * s, 2, -1, WALL); v.set(4 * s, 3, -1, M + 'campfire[facing=north,lit=true]')
    v.fill(-1, 2, -1, 1, 2, -1, st(CAL, 'north')); v.set(0, 1, 2, FLOOR)
    # mirror of water, then the garden
    pool = oval(-9, 9, 9, 20, 3); v.pool(pool, 1)
    for x, z in edge(oval(-10, 8, 10, 21, 4)): v.set(x, 0, z, PAVE); v.set(x, 0, z, PAVE)
    for s in (-1, 1):
        for x, z in edge(disc(5 * s, 14, 2.3)): v.set(x, 1, z, WALL)
        v.set(5 * s, 1, 14, GRASS); v.cypress(5 * s, 14, 9, 2)
        for z in range(5, 24):
            for x in range(11, 14):
                if (x * s, 0, z) in v.b and v.get(x * s, 0, z) == GRASS: v.set(x * s, 0, z, FLOOR if circles(x, z) else PAVE)
        for x in range(5, 14):
            for z in (6, 7): v.set(x * s, 0, z, PAVE) if v.get(x * s, 0, z) in (None, GRASS) else None
        for x, z, h in ((16, 14, 12), (16, 18, 10), (20, 13, 9), (15, 22, 8), (5, -21, 8), (21, -11, 7)):
            if (x * s, 0, z) in v.b: v.cypress(x * s, z, h)
        for z in range(11, 21): v.put(15 * s, 1, z, HEDGE) if (15 * s, 0, z) in v.b else None
        for x, z in ((17, 16), (18, 14), (18, 17), (19, 16), (17, 12)): v.put(x * s, 1, z, M + ('white_tulip' if (x + z) % 2 else 'red_tulip')) if (x * s, 0, z) in v.b else None
        for z in (8, 21): v.set(10 * s, 1, z, FIN); v.set(10 * s, 2, z, lantern())
        for a in (.6, 1.3, 1.95):                                          # lights at the foot of the shell
            x, z = round(8 * math.sin(a)) * s, round(cz - 8 * math.cos(a)); v.set(x, 0, z, GLOW)
    v.mark(0, 2, 1, 'kaitain_theatre')
    for s in (-1, 1): v.mark(6 * s, 1, -4, 'corrino_g'); v.mark(12 * s, 1, 9, 'corrino_g')
    v.set(2, 2, -13, AIR); v.chest(2, 1, -13, 'west', 'kaitain')
    return v


MAKERS = {'kaitain_pavilion': palace, 'kaitain_theatre': theatre}
if __name__ == '__main__':
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
    for n in sys.argv[2:] or MAKERS: MAKERS[n]().save(n)
