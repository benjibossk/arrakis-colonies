"""Two places of the books that no film shows (files `osc_wood.nbt`, `osc_ginaz.nbt`): the Forbidden Forest between the wall
of the Sareer and the Idaho river, and the school of the swordmasters of Ginaz, which stands on Caladan here. The films
give the look: the woods of Caladan in Prophecy (bare close trunks, high crowns, a mossy rise), the training rooms of
Prophecy and of the 2021 film (round well of light, half-moon window at floor level, steps at the side, heavy walls).
The wall is the one of `bks_citadel` (place_booksites.py). x east, z south; the fronts look south.
Usage: python -X utf8 tools/place_oldschools.py [outdir]"""
import math
import structlib
from voxkit import V
from filmlib import *
from place_tabr import rnd, smooth
from place_booksites import rock, clear, settle, unsweep, apron, inset, LIME, LIMEB, POL, DEEP, SS, SSL, WATER, SAND

G = 4                                                            # the layer of the ground: gen_oldschools.py sinks 5 (0..G)
PAD = 6


def mark(v, x, y, z, *tags): v.mark(x, y, z, 'osc', *tags)      # dune_oldschools.js wakes them


# ---------------------------------------------------------------- the Forbidden Forest
WX, WZ = 57, 51
DARK, SPRUCE = MC + 'dark_oak_log[axis=%s]', MC + 'spruce_log[axis=%s]'
LEAF = MC + '%s_leaves[distance=1,persistent=true,waterlogged=false]'
MOSS, PODZOL, COARSE, TUFF = MC + 'moss_block', MC + 'podzol[snowy=false]', MC + 'coarse_dirt', MC + 'tuff'
TRAIL = [(27.5, 8), (23, 15), (25, 22), (32, 28), (30, 37), (26, 44), (28.5, 51)]
DEN = (46, 21)
# x, z of the bare stands along the trail, one for each companion of Siona; the player raises the stones (mission e4_wood)
STANDS = [(23, 11), (28, 13), (20, 17), (26, 18), (22, 22), (29, 23), (27, 28), (34, 26), (35, 30), (23, 45), (30, 46)]
OLD = [(9, 20, 15, 1.7), (38, 12, 16, 1.6), (14, 29, 14, 1.5), (47, 18, 12, 1.5), (13, 45, 15, 1.7), (43, 46, 14, 1.6)]   # x, z, height, girth


def away(x, z):
    """Distance to the trail."""
    best = 99
    for (a, b), (c, d) in zip(TRAIL, TRAIL[1:]):
        t = max(0, min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2)))
        best = min(best, math.hypot(x - a - t * (c - a), z - b - t * (d - b)))
    return best


def rim(x, z):
    """How far inside the edge of the wood: bays of sand bite into it, and its corners are cut."""
    side = min(x, WX - 1 - x) + 99 * (z < 11); south = WZ - 1 - z
    corner = max(0, 7 - math.hypot(max(0, 7 - side), max(0, 7 - south))) if side < 7 and south < 7 else min(side, south)
    return min(corner, side, south) - 4.5 * smooth(x, z, 5, 961) * (away(x, z) > 3)


def river(x, z):
    """Under 1 in the bed. The Idaho comes out of the rock at one end and goes back into it at the other: nothing runs out on the sand."""
    if not 2 < x < 54: return 9
    wide = 3.6 * min(1, (x - 1) / 7, (55 - x) / 7) ** .5
    return abs(z - 37 - 2.2 * math.sin(x / 7.5)) / wide


def mound(x, z):
    """Height of the rise of the den over the ground."""
    d = math.hypot((x - DEN[0]) / 8.6, (z - DEN[1]) / 8.1)
    return 0 if d >= 1 else int(8.6 * (1 - d ** 2.4) ** .6 + 1.7 * smooth(x, z, 3, 911))


def soil(x, z):
    """Height of the ground: it rolls by one or two blocks, and lies flat at the wall, on the banks and at the way out."""
    r = river(x, z)
    if z < 10 or z > 48 or r < 1.5: return G
    if x < 3 or x > 53: return G
    return G + int(2.3 * smooth(x, z, 9, 901) * min(1, (z - 9) / 5, (r - 1.2) / 1.5, (x - 2) / 4, (54 - x) / 4, (away(x, z) + 2) / 5))


def cover(x, z):
    a = smooth(x, z, 5, 921)
    if rim(x, z) < 1.2: return SAND if rnd('rim', x, z) < .7 else COARSE
    if away(x, z) < 1.4: return MC + 'dirt_path' if rnd('trail', x, z) < .72 else COARSE
    if river(x, z) < 1.7: return MC + 'gravel' if smooth(x, z, 3, 971) < .42 else MOSS
    return MOSS if a > .64 else COARSE if a < .27 else PODZOL


def wood_wall(v):
    """The wall of the Sareer, built like the one of the Citadel: seven thick at the foot, four at the head, wide joints."""
    for x in range(WX):
        lost = max(0, 6 - min(x, WX - 1 - x)) * 3 + int(2 * smooth(x, 0, 3, 381))
        top = G + 21 - lost
        for y in range(G + 1):
            for z in range(9): v.set(x, y, z, rock(x, y, z))
        for y in range(G + 1, top + 1):
            z0, z1 = inset(y + 9 - G, 7), 8 - inset(y + 9 - G, 5)
            if x % 9 in (4, 5) and y < G + 14: z1 += 2 - inset(y + 9 - G, 7)
            for z in range(z0, z1 + 1):
                v.set(x, y, z, POL if (y + 5) % 6 == 0 and z == z1 else LIMEB if x % 9 in (4, 5) else LIME if (y + 5 + x // 7) % 4 else rock(x, y + 5, z))
        if x % 9 == 0 and 6 < x < 50 and not 20 < x < 35:
            for y in range(G + 10, G + 13):
                for z in range(9):
                    if v.get(x, y, z): v.set(x, y, z, AIR)
        if top > G + 18 and x % 3 == 0: v.set(x, top + 1, 8 - inset(top + 9 - G, 5), C + 'cut_limestone_slab[type=bottom,waterlogged=false]')
    for x in range(25, 32):                                       # the gate: a dark frame that stands out of the wall
        for y in range(G + 1, G + 8):
            for z in (9, 10) if x in (25, 31) or y > G + 5 else ():
                if z == 9 or y < G + 7: v.set(x, y, z, DEEP)
    for x in range(26, 31):
        for y in range(G + 1, G + 6):
            for z in range(0, 11): v.set(x, y, z, AIR)
        for z in range(0, 11): v.set(x, G, z, DEEP if z in (0, 10) else C + 'cut_deepslate')
        for z in range(1, 9):
            if v.get(x, G + 6, z) in (None, AIR): v.set(x, G + 6, z, DEEP)
        for y in range(G + 1, G + 6):                             # the grille, forced open in the middle
            if x in (26, 30) or y == G + 5 or (x == 27 and y > G + 2): v.set(x, y, 6, CD + 'industrial_iron_bars')
    for x in (25, 31):
        for z in range(0, 9):
            for y in range(G + 1, G + 6):
                if v.get(x, y, z): v.set(x, y, z, DEEP)
    v.set(28, G + 5, 4, MC + 'chain[axis=y,waterlogged=false]')


def crown(v, cx, cy, cz, r, h, leaf, key):
    """An uneven tuft of leaves, flatter below, with holes in its rim."""
    n = int(r) + 1
    for dx in range(-n, n + 1):
        for dy in range(-1, int(h) + 1):
            for dz in range(-n, n + 1):
                d = math.hypot(dx, dz) / r
                e = d * d + (dy / h) ** 2 if dy >= 0 else d * d * 1.5 + .25
                if e < .62 + .5 * rnd(key, dx, dy, dz): v.put(cx + dx, cy + dy, cz + dz, LEAF % leaf)


def tree(v, x, z, y0):
    """A common tree: a bare trunk that may lean, stubs of dead branches, and its crown high up."""
    key = ('tree', x, z)
    log, leaf = (DARK, 'dark_oak') if rnd(key, 'kind') < .68 else (SPRUCE, 'spruce')
    tall = 11 + int(6 * rnd(key, 'tall')); bend = 4 + int(6 * rnd(key, 'bend')) if rnd(key, 'lean') < .45 else 99
    dx, dz = [(1, 0), (-1, 0), (0, 1), (0, -1)][int(4 * rnd(key, 'way'))]; tx, tz = x, z
    for i in range(tall):
        if i == bend: v.set(tx + dx, y0 + i, tz + dz, log % 'y'); v.set(tx, y0 + i, tz, log % 'y'); tx += dx; tz += dz
        v.set(tx, y0 + i, tz, log % 'y')
    for k, (a, b) in enumerate(((1, 0), (-1, 0), (0, 1), (0, -1))):
        if rnd(key, 'root', k) < .3 and v.get(x + a, y0, z + b) in (None, AIR) and v.get(x + a, y0 - 1, z + b) not in (None, AIR): v.set(x + a, y0, z + b, log % ('x' if a else 'z'))
        if rnd(key, 'stub', k) < .28: v.put(tx + a, y0 + max(bend + 1 if bend < 99 else 0, 5 + int(3 * rnd(key, 'high', k))), tz + b, log % ('x' if a else 'z'))
    r = 2.3 + 1.2 * rnd(key, 'crown')
    crown(v, tx, y0 + tall - 2, tz, r, 2.6, leaf, key)
    for k in range(1 + int(2.4 * rnd(key, 'tufts'))):
        a = 6.283 * rnd(key, 'arm', k); ax, az = round(1.9 * math.cos(a)), round(1.9 * math.sin(a)); ay = y0 + tall - 4 - k
        v.put(tx + (ax > 0) - (ax < 0), ay, tz, log % 'x'); v.put(tx + ax, ay, tz + az, log % 'x'); v.put(tx + ax, ay, tz, log % 'x')
        crown(v, tx + ax, ay, tz + az, 1.7 + .7 * rnd(key, 'tuft', k), 1.6, leaf, (key, k))


def old_tree(v, h, x, z, y0, tall, girth):
    """An old one: a thick twisted trunk on spread roots, heavy arms, a wide broken crown."""
    key = ('old', x, z); ph = 6.283 * rnd(key, 'phase')
    def at(i): return x + 1.3 * math.sin(i / 4.5 + ph) - 1.3 * math.sin(ph), z + 1.1 * math.cos(i / 5 + ph) - 1.1 * math.cos(ph)
    for i in range(-2, tall - 3):
        cx, cz = at(max(i, 0)); r = girth * (1.25 if i < 1 else 1.05 if i < 3 else 1 - .45 * i / tall)
        for a in range(-3, 4):
            for b in range(-3, 4):
                px, pz = round(cx) + a, round(cz) + b
                if math.hypot(px - cx, pz - cz) <= r and (i >= 0 or (px, pz) in h): v.set(px, y0 + i, pz, DARK % 'y')
    for k in range(6):                                            # roots
        a = ph + k * 1.047 + .5 * rnd(key, 'root', k); n = 3 + int(2 * rnd(key, 'long', k))
        for s in range(1, n + 1):
            px, pz = round(x + (girth * .6 + s) * math.cos(a)), round(z + (girth * .6 + s) * math.sin(a))
            if away(px, pz) < 1.6: break
            ax = 'x' if abs(math.cos(a)) > abs(math.sin(a)) else 'z'
            for y in range(y0 + (1 if s < 2 else 0), y0 - 4, -1):
                if (px, pz) not in h or v.get(px, y, pz) not in (None, AIR): break
                v.set(px, y, pz, DARK % ax)
    cx, cz = at(tall - 4); crown(v, round(cx), y0 + tall - 3, round(cz), 3.4, 3, 'dark_oak', key)
    for k in range(5):                                            # arms
        a = ph + k * 1.257 + .6 * rnd(key, 'arm', k); i = tall * (.45 + .1 * k) - 1; n = 4 + int(3 * rnd(key, 'reach', k))
        bx, bz = at(i); px, py, pz = round(bx), round(y0 + i), round(bz)
        for s in range(1, n + 1):
            qx, qz = round(bx + s * math.cos(a)), round(bz + s * math.sin(a)); qy = round(y0 + i + .45 * s + .06 * s * s)
            while (px, py, pz) != (qx, qy, qz):                   # one face at a time: no log hangs by an edge
                if px != qx: px += 1 if qx > px else -1; ax = 'x'
                elif pz != qz: pz += 1 if qz > pz else -1; ax = 'z'
                else: py += 1 if qy > py else -1; ax = 'y'
                v.put(px, py, pz, DARK % ax)
        crown(v, px, py, pz, 2.5 + .8 * rnd(key, 'tuft', k), 2, 'dark_oak', (key, k))


def den(v, h):
    """The lair of the D-wolves: a low gallery from the west into a room under the rise."""
    dx, dz = DEN
    for x in range(dx - 10, dx + 11):
        for z in range(dz - 10, dz + 11):
            m = mound(x, z)
            if not m or (x, z) not in h: continue
            y0 = h[(x, z)]; top = y0 + m
            for y in range(y0 - 1, top + 1):
                a = smooth(x + y, z - y, 3, 931)
                v.set(x, y, z, TUFF if a > .5 else MC + 'cobbled_deepslate' if a < .13 else MC + 'andesite')
            low = min(h.get(q, 0) + mound(*q) for q in ((x + 1, z), (x - 1, z), (x, z + 1), (x, z - 1)))
            if top - low < 3: v.set(x, top, z, MOSS)
            h[(x, z)] = top
    for x in range(dx - 10, dx + 5):                              # the gallery, then the room, both uneven
        room = x > dx - 5
        for z in range(dz - 3, dz + 4):
            half = 3 - (abs(x - dx) > 3) - int(1.4 * rnd('den', x, z)) if room else 1
            if abs(z - dz) > half: continue
            for y in range(G + 1, G + (5 if room and abs(z - dz) < 2 else 4)):
                if x > dx - 9 or v.get(x, y, z) not in (None, AIR): v.set(x, y, z, AIR)
            v.set(x, G, z, COARSE if rnd('floor', x, z) < .6 else MC + 'gravel'); h[(x, z)] = max(h.get((x, z), G), G)
    for z in (dz - 2, dz + 2):                                    # two leaning slabs of rock at the mouth
        for y in range(G + 1, G + 5): v.set(dx - 8, y, z, TUFF)
    for z in range(dz - 1, dz + 2): v.set(dx - 8, G + 4, z, MC + 'cobbled_deepslate'); v.put(dx - 8, G + 5, z, MOSS)
    for x, z, st in ((dx + 3, dz - 1, MC + 'bone_block[axis=x]'), (dx + 1, dz + 2, MC + 'bone_block[axis=z]'), (dx - 2, dz - 2, MC + 'hay_block[axis=y]'), (dx, dz - 2, MC + 'hay_block[axis=y]')): v.set(x, G + 1, z, st)
    v.chest(dx + 3, G + 1, dz, 'west', 'osc_wood')


def wood():
    v = V(); h = {}
    for x in range(WX):
        for z in range(9, WZ):
            y, r = soil(x, z), river(x, z)
            spur = min(x, WX - 1 - x) < 4 and abs(z - 37 - 2.2 * math.sin(x / 7.5)) < 4.5     # the rock the river comes out of
            if rim(x, z) < -.5 and r > 2 and not spur: continue
            h[(x, z)] = y
            for yy in range(y - 2): v.set(x, yy, z, rock(x, yy, z))
            for yy in range(max(0, y - 2), y): v.set(x, yy, z, MC + 'dirt')
            v.set(x, y, z, cover(x, z))
            if spur and r >= 1:
                for yy in range(G - 3, G + 2 + int(3 * smooth(x, z, 2, 981))): v.set(x, yy, z, rock(x, yy, z)); h[(x, z)] = yy
            if r < 1:                                             # the bed, one deep at the ford
                ford = abs(x - 30) < 3.2; deep = 2 if ford or r > .75 else 3 if r > .45 else 4
                for yy in range(1, y + 1): v.set(x, yy, z, MC + 'gravel' if yy > y - deep - 1 or rnd('bed', x, z) < .7 else MC + 'clay')
                for yy in range(max(1, y - deep + 1), y): v.set(x, yy, z, WATER)
                v.set(x, y, z, AIR); h[(x, z)] = y - 1
                if ford:
                    v.set(x, y - 2, z, C + 'cut_deepslate')
                    if rnd('ford', x, z) < .6: v.set(x, y - 1, z, C + 'cut_deepslate_slab[type=%s,waterlogged=true]' % ('top' if rnd('ford2', x, z) < .5 else 'bottom'))
    wood_wall(v); den(v, h)
    for x, z in STANDS:                                           # bare stands: no text says they come from the books
        y = h[(x, z)]; v.set(x, y, z, LIMEB); v.set(x, y + 1, z, POL)
    for x, z, tall, girth in OLD: old_tree(v, h, x, z, h[(x, z)] + 1, tall, girth)
    kept = []
    def free(x, z, gap):
        return ((x, z) in h and rim(x, z) > .8 and river(x, z) > 1.35 and away(x, z) > 2.2 and z > 12 and not mound(x, z)
                and all(math.hypot(x - a, z - b) >= gap for a, b in kept) and all(math.hypot(x - a, z - b) > 4.2 for a, b, *_ in OLD)
                and all(math.hypot(x - a, z - b) > 1.9 for a, b in STANDS))
    spots = sorted(((x, z) for x in range(1, WX - 1) for z in range(12, WZ - 1)), key=lambda p: rnd('spot', *p))
    for x, z in spots:                                            # close in places, open in others
        if free(x, z, 2.7 + 2.6 * smooth(x, z, 8, 941) ** 1.5 + .8 * rnd('gap', x, z)): kept.append((x, z))
    for x, z in kept: tree(v, x, z, h[(x, z)] + 1)
    for (x, z), y in sorted(h.items()):                           # what grows and lies on the ground
        if v.get(x, y, z) is None or river(x, z) < 1.05 or z < 11 or away(x, z) < 1.5 or v.get(x, y + 1, z) is not None: continue
        r, g = rnd('low', x, z), v.get(x, y, z)
        if g not in (MOSS, PODZOL, COARSE): continue
        if r < .10 and g != COARSE: v.set(x, y + 1, z, MC + 'fern')
        elif r < .17 and g != COARSE: v.set(x, y + 1, z, MC + 'moss_carpet')
        elif r < .185: v.set(x, y + 1, z, MC + 'dead_bush')
        elif r < .20 and g == PODZOL: v.set(x, y + 1, z, MC + 'brown_mushroom')
        elif r < .212: v.set(x, y + 1, z, MC + 'mossy_cobblestone')
        elif r < .225: v.set(x, y + 1, z, MC + 'mossy_cobblestone_slab[type=bottom,waterlogged=false]')
    for x, z, n in ((5, 25, 5), (36, 44, 6), (17, 14, 4)):       # fallen trunks
        for i in range(n):
            if v.get(x + i, h[(x + i, z)] + 1, z) in (None, AIR) or 'log' not in v.get(x + i, h[(x + i, z)] + 1, z): v.set(x + i, h[(x + i, z)] + 1, z, DARK % 'x')
            if rnd('moss', x + i) < .6: v.put(x + i, h[(x + i, z)] + 2, z, MC + 'moss_carpet')
    y = h[(16, 46)]; v.set(16, y + 1, 46, AIR); v.chest(16, y + 1, 46, 'east', 'osc_wood')
    def on(x, z, *t):
        y = h[(x, z)] + 1
        for q in (y, y + 1, y + 2):
            if v.get(x, q, z) not in (None, AIR): v.set(x, q, z, AIR)
        mark(v, x, y, z, *t)
    on(28, 27, 'osc_heart', 'osc_heart_wood')
    mark(v, DEN[0], G + 1, DEN[1], 'osc_wolf'); mark(v, DEN[0] - 3, G + 1, DEN[1] + 1, 'osc_wolf')
    for x, z in ((33, 19), (17, 24), (40, 30)): on(x, z, 'osc_wolf')
    for x, z in ((27, 46), (25, 47)): on(x, z, 'osc_friend')
    over = {k: v.b.pop(k) for k in list(v.b) if k[2] > 8 and (k[0], k[2]) not in h}   # crowns past the edge: not ground
    apron(v, PAD, G, lambda x, z: G, 951, mounds=lambda x, z: z < 9 and not 24 < x < 32)
    for (x, y, z), st in over.items():
        if -PAD <= x < WX + PAD and -PAD <= z < WZ + PAD: v.put(x + PAD, y, z + PAD, st)
    settle(v)
    return v


# ---------------------------------------------------------------- the school of Ginaz
GX, GZ = 47, 43
H = G + 1                                                        # the floor of the hall and of its terrace, one over the court
BRICK, AND, DEEPT, PDEEP, SMOOTH = MC + 'stone_bricks', MC + 'polished_andesite', MC + 'deepslate_tiles', MC + 'polished_deepslate', MC + 'smooth_stone'
SPR, OAK = MC + 'spruce_planks', MC + 'dark_oak_planks'
def st(block, facing, half='bottom'): return f'{MC}{block}_stairs[facing={facing},half={half},waterlogged=false]'
def sl(block, kind='bottom'): return f'{MC}{block}_slab[type={kind},waterlogged=false]'
BLADE = MC + 'iron_bars'                                        # alone on its post: a thin upright blade
def lantern(hang=True): return f'{MC}lantern[hanging={str(hang).lower()},waterlogged=false]'
def earth(x, y, z): return MC + 'andesite' if smooth(x, z + y, 4, 811) > .62 else MC + 'stone'


def course(x, y, z):
    """The stone of the walls, in beds: a dark foot, light bands, bricks between them with a few that have weathered."""
    k = y - G
    if k <= 2: return DEEPT
    if k in (6, 10): return AND
    r = rnd('course', x // 2, y, z // 2)
    return MC + 'cracked_stone_bricks' if r < .10 else MC + 'andesite' if r < .24 else BRICK


def buttress(v, x, z, dx, dz, along):
    """Two deep at the foot, one deep above, with sloped shoulders; dx, dz points away from the wall."""
    back = {(0, 1): 'north', (0, -1): 'south', (1, 0): 'west', (-1, 0): 'east'}[(dx, dz)]
    for w in range(2):
        a, b = x + (w if along == 'x' else 0), z + (w if along == 'z' else 0)
        for y in range(G + 1, H + 8): v.set(a, y, b, DEEPT if y < G + 3 else AND if y == G + 6 else BRICK)
        v.set(a, H + 8, b, st('stone_brick', back))
        for y in range(G + 1, H + 4): v.set(a + dx, y, b + dz, DEEPT if y < G + 3 else BRICK)
        v.set(a + dx, H + 4, b + dz, st('stone_brick', back))


def hall(v):
    """The hall of arms: heavy walls in relief, a low roof pierced by the round well of light, the half-moon in the east."""
    x1, x2, z1, z2 = 8, 38, 2, 16
    box(v, x1, x2, G, H, z1, z2, DEEPT)
    for y in range(H + 1, H + 10):
        for x in range(x1, x2 + 1):
            for z in range(z1, z2 + 1):
                out = x in (x1, x2) or z in (z1, z2); inner = not out and (x in (x1 + 1, x2 - 1) or z in (z1 + 1, z2 - 1))
                if out: v.set(x, y, z, course(x, y, z))
                elif inner: v.set(x, y, z, DEEPT if y == H + 1 else LIME if y in (H + 5, H + 9) else LIMEB)
                else: v.set(x, y, z, AIR)
    bays = [(11, 15), (18, 22), (25, 28), (31, 35)]               # recessed panels between the buttresses, a slit in each
    for a, b in bays:
        for z, inz in ((z1, z1 + 1), (z2, z2 - 1)):
            if z == z2 and 17 < a < 29: continue
            for x in range(a, b + 1):
                for y in range(H + 3, H + 8): v.set(x, y, z, AIR)
                v.set(x, H + 2, z, st('stone_brick', 'south' if z == z1 else 'north')); v.set(x, H + 8, z, st('stone_brick', 'south' if z == z1 else 'north', 'top'))
                if x in (a, b): v.set(x, H + 5, z, sl('stone_brick', 'top'))
            m = (a + b) // 2
            for y in range(H + 4, H + 8): v.set(m, y, inz, MC + 'white_stained_glass')
    for z in (4, 13):                                             # and at the west end
        for y in range(H + 3, H + 8):
            for w in range(2): v.set(x1, y, z + w - (z == 13), AIR)
    # the roof: half a block up for each block in, slabs and full blocks in turn
    for x in range(x1 - 1, x2 + 2):
        for z in range(z1 - 1, z2 + 2):
            d = 8 - abs(z - 9); y = H + 10 + d // 2
            v.set(x, y, z, sl('deepslate_tile') if d % 2 == 0 else DEEPT)
            if d % 2 == 0 and d and x1 <= x <= x2: v.set(x, y - 1, z, DEEPT)
            if x in (x1, x2):
                for yy in range(H + 10, y): v.set(x, yy, z, course(x, yy, z))
            if x in (x1 - 1, x2 + 1) and d % 2 == 0: v.set(x, y - 1, z, sl('deepslate_tile', 'top')) if d else None
    for x in range(x1, x2 + 1):                                   # the cornice that carries the eaves
        v.set(x, H + 9, z1 - 1, st('deepslate_tile', 'south', 'top')); v.set(x, H + 9, z2 + 1, st('deepslate_tile', 'north', 'top'))
    for x in range(x1 + 2, x2 - 1):
        for z in range(z1 + 2, z2 - 1): v.set(x, H + 10, z, OAK if (x - 23) % 5 else MC + 'stripped_dark_oak_log[axis=z]')
    for x in (13, 18, 28, 33):                                    # beams on corbels
        for z in range(4, 15): v.set(x, H + 9, z, MC + 'stripped_dark_oak_log[axis=z]')
        v.set(x, H + 8, 4, st('dark_oak', 'north', 'top')); v.set(x, H + 8, 14, st('dark_oak', 'south', 'top'))
    for x in range(17, 30):                                       # the well of light: a drum of pale stone through the roof
        for z in range(3, 16):
            r = math.hypot(x - 23, z - 9)
            if r < 3.4:
                for y in range(H + 9, H + 17): v.set(x, y, z, AIR)
                v.set(x, H + 15, z, MC + 'white_stained_glass')
            elif r < 4.5:
                for y in range(H + 9, H + 16): v.set(x, y, z, LIMEB if y < H + 13 else AND if y == H + 13 else BRICK)
                v.set(x, H + 16, z, sl('polished_andesite'))
    for z in range(1, 18):                                        # the half-moon, its sill on the floor
        for y in range(H + 1, H + 8):
            r = math.hypot(z - 9, y - H - .6)
            if r < 5.2 and 2 < z < 16:
                v.set(37, y, z, MC + 'white_stained_glass'); v.set(38, y, z, MC + 'iron_bars')
            elif r < 6.4 and 2 < z < 16: v.set(37, y, z, PDEEP); v.set(38, y, z, PDEEP)
    for x in range(10, 37):                                       # boards that run the length of the hall
        for z in range(4, 15): v.set(x, H, z, SPR if z % 3 else OAK)
    for x in range(18, 29):                                       # the square of combat
        for z in range(5, 14):
            d = max(abs(x - 23) - 1, abs(z - 9)); v.set(x, H, z, PDEEP if d == 4 else SMOOTH if d in (3, 1) else AND if d == 2 else PDEEP)
    for x in range(15, 34):                                       # two steps along the north wall
        v.set(x, H + 1, 4, BRICK); v.set(x, H + 2, 4, st('stone_brick', 'north'))
    for x in range(15, 34):
        if not 17 < x < 29: v.set(x, H + 1, 5, st('stone_brick', 'north'))
    for x in (17, 29): v.set(x, H + 1, 5, st('stone_brick', 'north'))
    for z in range(4, 15):                                        # the dais of the masters, at the west end
        for x in (10, 11, 12): v.set(x, H + 1, z, OAK)
        v.set(13, H + 1, z, st('dark_oak', 'west'))
    for z in (7, 8, 9, 10): v.set(11, H + 2, z, MC + 'spruce_trapdoor[facing=east,half=top,open=false,powered=false,waterlogged=false]')
    v.set(11, H + 3, 8, lantern(False))
    for z in (6, 11): v.set(11, H + 2, z, MC + 'dark_oak_fence'); v.set(11, H + 3, z, MC + 'dark_oak_pressure_plate[powered=false]')
    v.chest(10, H + 2, 5, 'east', 'osc_ginaz')
    for z in (11, 12, 13, 14): v.set(10, H + 2, z, MC + 'dark_oak_fence'); v.set(10, H + 3, z, BLADE) if z % 2 == 0 else None   # blades on their rack
    for x in range(30, 37): v.set(x, H + 1, 14, MC + 'dark_oak_fence'); v.set(x, H + 2, 14, BLADE) if x % 2 else None
    for x, z in ((33, 7), (33, 11)): v.set(x, H + 1, z, MC + 'spruce_fence'); v.set(x, H + 2, z, MC + 'hay_block[axis=y]'); v.set(x, H + 3, z, MC + 'spruce_fence')
    for x in (15, 31):
        for z in (6, 12): v.set(x, H + 9, z, MC + 'chain[axis=y,waterlogged=false]'); v.set(x, H + 8, z, MC + 'chain[axis=y,waterlogged=false]'); v.set(x, H + 7, z, lantern())
    # the great door in the south, between dark pillars, its lattice leaves drawn aside
    for x in range(18, 29):
        for z in (15, 16):
            for y in range(H + 1, H + 10):
                if 20 < x < 26 and y < H + 8: v.set(x, y, z, AIR)
                elif z == 16 or x in (20, 26): v.set(x, y, z, PDEEP if x in (20, 26) or y == H + 8 else course(x, y, z))
    for y in range(H + 1, H + 8):
        for x in (21, 25): v.set(x, y, 16, CD + 'industrial_iron_bars')
    for x in range(21, 26): v.set(x, H + 7, 16, CD + 'industrial_iron_bars')
    for x in (18, 19, 27, 28):
        for y in range(H + 1, H + 9): v.set(x, y, 17, PDEEP if y > H + 1 else DEEPT)
        v.set(x, H + 1, 18, st('polished_deepslate', 'north')); v.set(x, H + 8, 18, st('polished_deepslate', 'north', 'top'))
    for x in range(18, 29): v.set(x, H + 9, 17, PDEEP); v.set(x, H + 9, 18, st('polished_deepslate', 'north', 'top'))
    for x in range(18, 29): v.set(x, H + 10, 18, sl('polished_deepslate'))
    for x in (9, 16, 23, 29, 36): buttress(v, x, 1, 0, -1, 'x')
    for x in (9, 16, 29, 36): buttress(v, x, 17, 0, 1, 'x')
    for x, w in ((7, -1), (39, 1)):
        for z in ((2, 15) if w > 0 else (2, 8, 15)): buttress(v, x, z, w, 0, 'z')


def lodge(v, x0, side, forge):
    """A low house of 7 x 18 with a steep roof; side: the wall that looks on the court ('east' or 'west')."""
    z0, z1 = 21, 38; door = x0 + 6 if side == 'east' else x0; back = x0 + 6 - (door - x0)
    for x in range(x0, x0 + 7):
        for z in range(z0, z1 + 1):
            v.set(x, G, z, SPR if x % 2 else OAK)
            edge = x in (x0, x0 + 6) or z in (z0, z1)
            for y in range(G + 1, G + 5):
                post = edge and (x in (x0, x0 + 6)) and z in (z0, 27, 32, z1)
                v.set(x, y, z, AIR if not edge else MC + 'dark_oak_log[axis=y]' if post and y > G + 1 else DEEPT if y == G + 1 else BRICK if y < G + 4 else AND)
    for i in range(5):                                            # the roof, and the gables under it
        y = G + 4 + i
        for z in range(z0 - 1, z1 + 2):
            if i < 4:
                v.set(x0 - 1 + i, y, z, st('deepslate_tile', 'east')); v.set(x0 + 7 - i, y, z, st('deepslate_tile', 'west'))
                if z0 <= z <= z1 and i: v.set(x0 - 1 + i, y - 1, z, OAK) if i > 1 else None; v.set(x0 + 7 - i, y - 1, z, OAK) if i > 1 else None
            else: v.set(x0 + 3, y, z, sl('deepslate_tile')); v.set(x0 + 3, y - 1, z, OAK if z0 <= z <= z1 else sl('deepslate_tile', 'top'))
        for z in (z0, z1):
            for x in range(x0 + i, x0 + 7 - i): v.put(x, y, z, SPR if y > G + 4 else AND)
    for z in range(29, 31):
        for y in (G + 1, G + 2): v.set(door, y, z, AIR)
        door_ = 'left' if (z == 29) == (side == 'east') else 'right'
        for k, hf in enumerate(('lower', 'upper')): v.set(door, G + 1 + k, z, f"{MC}dark_oak_door[facing={'west' if side == 'east' else 'east'},half={hf},hinge={door_},open=false,powered=false]")
    for z in (24, 25, 34, 35):
        for x in (door, back):
            for y in (G + 2, G + 3): v.set(x, y, z, MC + 'white_stained_glass_pane')
    for z in (25, 34): v.set(x0 + 3, G + 7, z, MC + 'chain[axis=y,waterlogged=false]'); v.set(x0 + 3, G + 6, z, lantern())
    for z in (27, 32):
        for x in range(x0 + 1, x0 + 6): v.set(x, G + 4, z, MC + 'stripped_dark_oak_log[axis=x]')
    face = 'east' if back == x0 else 'west'; b = back + (1 if back == x0 else -1); d = 1 if back == x0 else -1
    if not forge:
        for z in (22, 24, 26, 33, 35, 37):
            for part, a in (('head', b), ('foot', b + d)): v.set(a, G + 1, z, f"{MC}gray_bed[facing={'west' if face == 'east' else 'east'},occupied=false,part={part}]")
        for z in (23, 36): v.set(b, G + 1, z, BARREL)
        v.chest(b, G + 1, 29, face, 'osc_ginaz')
    else:
        for z, q in ((22, 'smithing_table'), (23, f'anvil[facing=north]'), (24, f'grindstone[face=floor,facing={face}]'), (25, 'stonecutter[facing=' + face + ']')): v.set(b, G + 1, z, MC + q)
        for z in range(27, 32): v.set(b, G + 1, z, MC + 'dark_oak_fence'); v.set(b, G + 2, z, BLADE) if z % 2 == 0 else None
        for z in (34, 35, 36): v.set(x0 + 3, G + 1, z, MC + 'spruce_fence'); v.set(x0 + 3, G + 2, z, MC + 'spruce_pressure_plate[powered=false]')
        for z in (34, 36):
            for x in (x0 + 2, x0 + 4): v.set(x, G + 1, z, f"{MC}spruce_stairs[facing={'west' if x < x0 + 3 else 'east'},half=bottom,waterlogged=false]")
        for y in range(G + 1, G + 11): v.set(back, y, 23, BRICK)          # the chimney
        v.set(back, G + 11, 23, MC + 'stone_brick_wall')


def yard(v):
    """The court of duels in nested squares, three rows of seats on each side, the gate, and the wall."""
    for x in range(9, 38):
        for z in range(17, 21): v.set(x, G, z, AND); v.set(x, H, z, SMOOTH if (x + z) % 4 else AND) if z < 20 else v.set(x, H, z, st('stone_brick', 'north'))
    for x in range(9, 38):
        for z in range(21, 41): v.set(x, G, z, MC + 'cobblestone' if rnd('pave', x, z) < .2 else AND)
    for x in range(14, 33):
        for z in range(21, 40):
            d = max(abs(x - 23), abs(z - 30)); v.set(x, G, z, SPR if d < 2 else OAK if d == 2 else (PDEEP, SMOOTH, AND)[d % 3])
    for i in range(3):
        for x, f in ((13 - i, 'west'), (33 + i, 'east')):
            for z in range(22, 39):
                if 28 <= z <= 31: continue                        # the way to the lodge
                for y in range(G + 1, G + 1 + i): v.set(x, y, z, DEEPT if y == G + 1 else BRICK)
                v.set(x, G + 1 + i, z, st('stone_brick' if z not in (22, 27, 32, 38) else 'polished_andesite', f))
    for x, z in ((14, 21), (32, 21), (14, 39), (32, 39)):         # lamp posts at the corners
        for y in range(G + 1, G + 4): v.set(x, y, z, MC + 'stone_brick_wall')
        v.set(x, G + 4, z, MC + 'chiseled_stone_bricks'); v.set(x, G + 5, z, lantern(False))
    for x in range(GX):                                           # the wall in the south, with its coping
        if 16 < x < 30: continue
        for y in range(G + 1, G + 4): v.set(x, y, 41, DEEPT if y == G + 1 else BRICK)
        v.set(x, G + 4, 41, sl('polished_andesite'))
        if x % 6 == 3:
            for y in range(G + 1, G + 4): v.set(x, y, 42, BRICK if y > G + 1 else DEEPT)
            v.set(x, G + 4, 42, st('stone_brick', 'north')); v.set(x, G + 4, 41, AND); v.set(x, G + 5, 41, sl('polished_andesite'))
    for x in range(17, 30):                                       # the gate: two leaning towers and a heavy lintel
        tower = x < 20 or x > 26
        for z in range(40, 43):
            v.set(x, G, z, SMOOTH if (x + z) % 3 else AND)
            for y in range(G + 1, G + 9 if tower else G + 1): v.set(x, y, z, DEEPT if y < G + 3 else AND if y == G + 6 else PDEEP if x in (19, 27) else BRICK)
            for y in (G + 7, G + 8): v.set(x, y, z, PDEEP if y == G + 7 else BRICK)
            v.set(x, G + 9, z, DEEPT if z == 41 else st('deepslate_tile', 'south' if z == 40 else 'north'))
        v.set(x, G + 10, 41, sl('deepslate_tile'))
    for z in (40, 42):
        for y in range(G + 1, G + 7): v.set(17, y, z, st('stone_brick', 'east') if y == G + 6 else v.get(17, y, z)); v.set(29, y, z, st('stone_brick', 'west') if y == G + 6 else v.get(29, y, z))
    for x in (20, 26): v.set(x, G + 6, 41, st('polished_deepslate', 'west' if x == 20 else 'east', 'top'))
    v.set(23, G + 6, 41, lantern())


def ginaz():
    v = V()
    for x in range(GX):
        for z in range(GZ):
            for y in range(G): v.set(x, y, z, MC + 'dirt' if y == G - 1 else earth(x, y, z))
            v.set(x, G, z, MC + 'grass_block[snowy=false]')
    yard(v); lodge(v, 1, 'east', False); lodge(v, 39, 'west', True); hall(v)
    for x in range(41, 47):                                       # a gravelled strip before the half-moon
        for z in range(3, 16): v.set(x, G, z, MC + 'gravel' if smooth(x, z, 3, 821) > .3 else v.get(x, G, z))
    for x, z in ((3, 6), (3, 11), (5, 16)):                       # posts to strike, west of the hall
        v.set(x, G + 1, z, MC + 'spruce_fence'); v.set(x, G + 2, z, MC + 'hay_block[axis=y]'); v.set(x, G + 3, z, MC + 'spruce_fence')
    for x in range(GX):
        for z in range(GZ):
            if v.get(x, G, z) == MC + 'grass_block[snowy=false]' and v.get(x, G + 1, z) is None:
                r = rnd('lawn', x, z)
                if r < .2: v.set(x, G + 1, z, MC + ('short_grass' if r < .16 else 'fern'))
    mark(v, 23, G + 1, 30, 'osc_heart', 'osc_heart_ginaz')
    mark(v, 14, H + 1, 9, 'osc_master')
    for x in (18, 21, 25, 28): mark(v, x, G + 1, 25, 'osc_pupil')
    apron(v, PAD, G, lambda x, z: G, 831, stone=earth, soil=MC + 'grass_block[snowy=false]', patch=MC + 'grass_block[snowy=false]')
    settle(v)
    return v


BUILDS = {'osc_wood': wood, 'osc_ginaz': ginaz}

if __name__ == '__main__':
    write(BUILDS)
    for name in BUILDS: unsweep(name)
