"""The Chapterhouse Keep of Wallach IX (template dune:chk_keep), original design: dark stone masses on a rock plinth,
two chamfered towers of 44 and 34 blocks joined by a gallery, stepped buttresses going down to orchards that the
sand is taking from the east. x = east, z = south, G = ground level of the template. Footprint 96 x 112.
Usage: python -X utf8 tools/place_chk.py [out_dir]"""
import math, os, sys
import nbtlib
import structlib
from voxkit import V, AIR

G = 5                                   # blocks of foundation under the ground
F = G + 6                               # floor of the keep, on the plinth
W, D = 96, 112
M, C = 'minecraft:', 'create:'
BRICK, TILE, POLISH, COBBLE = M + 'deepslate_bricks', M + 'deepslate_tiles', M + 'polished_deepslate', M + 'cobbled_deepslate'
CRACK, CUTD = M + 'cracked_deepslate_bricks', C + 'cut_deepslate'
ABRICK, ACUT, ALAYER = C + 'cut_andesite_bricks', C + 'polished_cut_andesite', C + 'layered_andesite'
LIME = C + 'polished_cut_limestone'     # door and window frames only
GLASS = M + 'gray_stained_glass_pane'
GLOW = 'dune:glowglobe'
LOG, LEAF = M + 'oak_log', M + 'oak_leaves[distance=1,persistent=true,waterlogged=false]'
BSTAIR, TSTAIR, TSLAB, BWALL = M + 'deepslate_brick_stairs', M + 'deepslate_tile_stairs', M + 'deepslate_tile_slab', M + 'deepslate_brick_wall'
ASTAIR, ASLAB, AWALL = C + 'polished_cut_andesite_stairs', C + 'polished_cut_andesite_slab', C + 'polished_cut_andesite_wall'
LSTAIR, LSLAB = LIME + '_stairs', LIME + '_slab'
OPP = {'north': 'south', 'south': 'north', 'east': 'west', 'west': 'east'}
STEP = {'north': (0, -1), 'south': (0, 1), 'east': (1, 0), 'west': (-1, 0)}


def h(x, y, z, n=100):                  # fixed noise: the same template every run
    return ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) % 1000003 % n


def stair(b, facing, half='bottom'): return f'{b}[facing={facing},half={half}]'
def slab(b, top=False): return f'{b}[type={"top" if top else "bottom"}]'


def wall_block(x, y, z):
    band = (y - G) % 7
    r = h(x // 3, y // 3, z // 3)
    if band == 0: return ABRICK             # the courses
    if band in (1, 2): return TILE if r < 75 else CUTD
    return BRICK if r < 80 else CRACK if r < 90 else ABRICK


def rock(x, y, z):
    r = h(x // 2, y // 2, z // 2)
    return M + 'deepslate[axis=y]' if r < 40 else COBBLE if r < 62 else M + 'tuff' if r < 78 else M + 'andesite' if r < 90 else M + 'stone'


# ---------- masses ----------
def room(v, x1, z1, x2, z2, y1, y2, floor=POLISH, ceil=TILE):
    """A hall: the bounds are its walls; floor at y1, ceiling at y2."""
    for x in range(x1, x2 + 1):
        for z in range(z1, z2 + 1):
            edge = x in (x1, x2) or z in (z1, z2)
            for y in range(y1, y2 + 1):
                v.set(x, y, z, wall_block(x, y, z) if edge else floor if y == y1 else ceil if y == y2 else AIR)


def ribs(v, x1, z1, x2, z2, y1, y2, every=4, faces='nsew'):
    """Pilasters one block out of the wall, of uneven height, each ended by a stair."""
    spots = []
    if 'n' in faces: spots += [(x, z1 - 1, 'south') for x in range(x1, x2 + 1, every)]
    if 's' in faces: spots += [(x, z2 + 1, 'north') for x in range(x1, x2 + 1, every)]
    if 'w' in faces: spots += [(x1 - 1, z, 'east') for z in range(z1, z2 + 1, every)]
    if 'e' in faces: spots += [(x2 + 1, z, 'west') for z in range(z1, z2 + 1, every)]
    for x, z, f in spots:
        top = y2 - 1 - h(x, 1, z, 3)
        for y in range(y1, top): v.put(x, y, z, ALAYER if (y - G) % 7 == 0 else wall_block(x, y, z))
        v.put(x, top, z, stair(BSTAIR, f))


def course(v, x1, z1, x2, z2, y, block=ASLAB):
    """A ledge one block out, all round."""
    for x in range(x1 - 1, x2 + 2):
        for z in (z1 - 1, z2 + 1): v.put(x, y, z, slab(block, True))
    for z in range(z1, z2 + 1):
        for x in (x1 - 1, x2 + 1): v.put(x, y, z, slab(block, True))


def stepped_roof(v, x1, z1, x2, z2, y, steps=3):
    """A low stepped roof inside a parapet of uneven teeth: no flat top seen from below."""
    for x in range(x1, x2 + 1):
        for z in (z1, z2):
            v.set(x, y + 1, z, wall_block(x, y + 1, z))
            if (x - x1) % 3 == 0: v.set(x, y + 2, z, BWALL if h(x, y, z, 2) else wall_block(x, y + 2, z))
    for z in range(z1, z2 + 1):
        for x in (x1, x2):
            v.set(x, y + 1, z, wall_block(x, y + 1, z))
            if (z - z1) % 3 == 0: v.set(x, y + 2, z, BWALL if h(x, y, z, 2) else wall_block(x, y + 2, z))
    for i in range(1, steps + 1):
        a, b, c, d, yy = x1 + 2 * i, z1 + 2 * i, x2 - 2 * i, z2 - 2 * i, y + i
        if a >= c or b >= d: break
        for x in range(a, c + 1):
            v.set(x, yy, b, stair(TSTAIR, 'south')); v.set(x, yy, d, stair(TSTAIR, 'north'))
            for z in range(b + 1, d): v.set(x, yy, z, TILE)
        for z in range(b + 1, d):
            v.set(a, yy, z, stair(TSTAIR, 'east')); v.set(c, yy, z, stair(TSTAIR, 'west'))


def buttress(v, x, z, side, height, depth, wide=2, base=None):
    """Stepped spur going out of a wall (side = the way it goes), lower at each tread, down to the plinth or ground."""
    base = F if base is None else base
    dx, dz = STEP[side]; px, pz = abs(dz), abs(dx)
    for d in range(depth):
        top = base + round(height * (1 - d / depth) ** 1.25)
        top = base + max(1, (top - base) // 2 * 2)
        for w in range(wide):
            cx, cz = x + dx * d + px * w, z + dz * d + pz * w
            for y in range(G + 1, top):
                v.put(cx, y, cz, ACUT if (y - G) % 7 == 0 else wall_block(cx, y, cz))
            v.put(cx, top, cz, stair(BSTAIR if d % 2 else ASTAIR, OPP[side]))


# ---------- openings: (axis along the wall, fixed coordinate) ----------
def _put_w(v, side, fixed, u, y, st):
    if side in ('north', 'south'): v.set(u, y, fixed, st)
    else: v.set(fixed, y, u, st)


def slit(v, side, fixed, u, y, tall=3):
    for i in range(tall): _put_w(v, side, fixed, u, y + i, GLASS)
    _put_w(v, side, fixed, u, y - 1, slab(LSLAB, True))
    _put_w(v, side, fixed, u, y + tall, slab(LSLAB))


def bay(v, side, fixed, u, y, wide=6, tall=2):
    """Long horizontal bay with rounded corners: stairs turned into the four corners."""
    a, b = ('east', 'west') if side in ('north', 'south') else ('south', 'north')
    for i in range(wide):
        for j in range(tall):
            _put_w(v, side, fixed, u + i, y + j, GLASS)
        _put_w(v, side, fixed, u + i, y - 1, slab(LSLAB, True))
        _put_w(v, side, fixed, u + i, y + tall, slab(LSLAB))
    _put_w(v, side, fixed, u, y, stair(LSTAIR, OPP[a])); _put_w(v, side, fixed, u + wide - 1, y, stair(LSTAIR, OPP[b]))
    _put_w(v, side, fixed, u, y + tall - 1, stair(LSTAIR, OPP[a], 'top')); _put_w(v, side, fixed, u + wide - 1, y + tall - 1, stair(LSTAIR, OPP[b], 'top'))


def door(v, side, fixed, u, y, wide=2, tall=3):
    """An open arch with a limestone frame; y is the floor block."""
    a, b = ('east', 'west') if side in ('north', 'south') else ('south', 'north')
    for i in range(wide):
        for j in range(1, tall + 1): _put_w(v, side, fixed, u + i, y + j, AIR)
        _put_w(v, side, fixed, u + i, y + tall + 1, LIME)
        _put_w(v, side, fixed, u + i, y, POLISH)
    for j in range(1, tall + 1): _put_w(v, side, fixed, u - 1, y + j, LIME); _put_w(v, side, fixed, u + wide, y + j, LIME)
    _put_w(v, side, fixed, u, y + tall, stair(LSTAIR, OPP[a], 'top')); _put_w(v, side, fixed, u + wide - 1, y + tall, stair(LSTAIR, OPP[b], 'top'))


# ---------- towers ----------
def octa(cx, cz, hx, hz, ch):
    """Cells of a chamfered rectangle (cx, cz may sit between two blocks)."""
    return {(x, z) for x in range(int(cx - hx), int(cx + hx) + 2) for z in range(int(cz - hz), int(cz + hz) + 2)
            if abs(x - cx) <= hx - .5 and abs(z - cz) <= hz - .5 and abs(x - cx) + abs(z - cz) <= hx + hz - 1 - ch}


def rim(cells):
    return {(x, z) for x, z in cells if any((x + i, z + j) not in cells for i in (-1, 0, 1) for j in (-1, 0, 1))}


def shaft_cells(sx, sz): return {(sx + i, sz + j) for i in range(-2, 3) for j in range(-2, 3)}


def spiral(v, sx, sz, y1, y2):
    """Square stair two wide round a pillar, from the floor block y1 to the floor block y2 (the shaft is 5 x 5)."""
    ring = [(x, -2) for x in range(-2, 2)] + [(2, z) for z in range(-2, 2)] + [(x, 2) for x in range(2, -2, -1)] + [(-2, z) for z in range(2, -2, -1)]
    for x, z in shaft_cells(sx, sz):
        for y in range(y1 + 1, y2 + 3): v.set(x, y, z, AIR)
    for i in range(y2 - y1):
        x, z = ring[i % 16]; nx, nz = ring[(i + 1) % 16]
        f = 'east' if nx > x else 'west' if nx < x else 'south' if nz > z else 'north'
        corner = abs(x) == 2 and abs(z) == 2
        v.set(sx + x, y1 + 1 + i, sz + z, POLISH if corner else stair(ASTAIR, f))
        if not corner:
            ix, iz = (0, 1 if z < 0 else -1) if abs(z) == 2 else (1 if x < 0 else -1, 0)
            v.set(sx + x + ix, y1 + 1 + i, sz + z + iz, stair(ASTAIR, f))
    for y in range(y1 + 1, y2 + 1): v.set(sx, y, sz, C + 'andesite_pillar[axis=y]')


def tower(v, cx, cz, stages, floors, shaft, seed):
    """stages = [(y_from, y_to, half_x, half_z, chamfer)]; each step back leaves a ledge of stairs."""
    prev = None
    for y1, y2, hx, hz, ch in stages:
        cells = octa(cx, cz, hx, hz, ch); edge = rim(cells)
        for x, z in cells:
            for y in range(y1, y2 + 1):
                v.set(x, y, z, (ALAYER if (y - G) % 7 == 6 else wall_block(x, y, z)) if (x, z) in edge else AIR)
        if prev:
            for x, z in prev - cells:        # the ledge where the tower steps back
                f = 'east' if x < cx - hx + 1 else 'west' if x > cx + hx - 1 else 'south' if z < cz else 'north'
                v.set(x, y1, z, stair(TSTAIR, f))
            for x, z in edge: v.set(x, y1, z, wall_block(x, y1, z))
        prev = cells
    sx, sz = shaft
    for y in floors:
        cells = next(octa(cx, cz, hx, hz, ch) for y1, y2, hx, hz, ch in stages if y1 <= y <= y2)
        for x, z in cells - rim(cells): v.set(x, y, z, POLISH if h(x, y, z) < 70 else TILE)
    spiral(v, sx, sz, floors[0], floors[-1])
    for y in floors:
        v.set(sx + 4, y + 4, sz, GLOW)
        v.set(sx + 4, y + 5, sz, M + 'chain[axis=y]')


def spurs(v, cx, cz, stages, sides, heights, base):
    """Two ribs on each face of a tower: two blocks out at the foot, one higher up, ending at uneven heights."""
    for k, side in enumerate(sides):
        dx, dz = STEP[side]
        for j, off in enumerate((-4, 4)):
            top = heights[(2 * k + j) % len(heights)]
            u = int(cx + off + (.5 if off > 0 else 0)) if dz else int(cz + off + (.5 if off > 0 else 0))
            for y in range(base, top + 1):
                hx, hz = next((a, b) for y1, y2, a, b, c in stages if y1 <= max(stages[0][0], min(y, stages[-1][1])) <= y2)
                wall = int((cx if dx else cz) + (hx if dx else hz) * (dx + dz) - (.5 if dx + dz > 0 else -.5))
                for o in (1, 2) if y < base + (top - base) * .45 else (1,):
                    a = wall + (dx + dz) * o
                    x, z = (a, u) if dx else (u, a)
                    cap = y == top or (o == 2 and y + 1 >= base + (top - base) * .45)
                    v.set(x, y, z, stair(ASTAIR, OPP[side]) if cap else ACUT if (y - G) % 7 == 0 else ABRICK)


def fins(v, cx, cz, hx, hz, y):
    """Crown of the lesser tower: thin fins of uneven height on two faces, teeth on the others."""
    heights = (2, 1, 4, 2, 6, 3, 5)
    for i, x in enumerate(range(int(cx - hx) + 2, int(cx + hx), 2)):
        for z in (int(cz - hz + 1), int(cz + hz)):
            n = heights[(i + (3 if z > cz else 0)) % len(heights)]
            for j in range(1, n + 1): v.set(x, y + j, z, wall_block(x, y + j, z))
            v.set(x, y + n + 1, z, stair(TSTAIR, 'south' if z < cz else 'north'))
    for z in range(int(cz - hz) + 3, int(cz + hz) - 1, 3):
        for x in (int(cx - hx + 1), int(cx + hx)): v.set(x, y + 1, z, wall_block(x, y + 1, z)); v.set(x, y + 2, z, BWALL)


def crown(v, cx, cz, hx, hz, ch, y):
    """Crown of the weather tower: broken teeth rising to the north-east, two masts, a copper dish."""
    for x, z in sorted(rim(octa(cx, cz, hx, hz, ch))):
        t = max(0, min(3, int((x - cx) + (cz - z) + 2) // 2)) if h(x, 7, z, 5) else 0
        for j in range(1, t + 1): v.set(x, y + j, z, wall_block(x, y + j, z))
        v.set(x, y + t + 1, z, BWALL if h(x, 9, z, 3) == 0 else slab(TSLAB))
    for mx, mz, n in ((int(cx - 2), int(cz - 2), 4), (int(cx + 3), int(cz + 2), 3)):
        for j in range(1, n): v.set(mx, y + j, mz, AWALL)
        v.set(mx, y + n, mz, M + 'lightning_rod[facing=up]')
    dx, dz = int(cx - 2), int(cz + 2)
    v.set(dx, y + 1, dz, AWALL)
    for i in (-1, 0, 1):
        for k in (-1, 0, 1):
            v.set(dx + i, y + 2, dz + k, M + 'cut_copper_slab[type=top]' if not i or not k else M + 'cut_copper')
    v.set(dx, y + 3, dz, M + 'lightning_rod[facing=up]')


def gallery(v, x1, x2, z1, z2, y):
    """The bridge: a closed walk between the towers, long bays, a stone arch under it."""
    for x in range(x1, x2 + 1):
        for z in range(z1, z2 + 1):
            side = z in (z1, z2)
            v.set(x, y, z, POLISH)
            for j in range(1, 4): v.set(x, y + j, z, wall_block(x, y + j, z) if side else AIR)
            v.set(x, y + 4, z, TILE)
        v.set(x, y + 5, z1, stair(TSTAIR, 'south')); v.set(x, y + 5, z2, stair(TSTAIR, 'north'))
        k = min(x - x1, x2 - x)              # the arch, deeper at the two ends
        for z in (z1, z2):
            drop = max(0, 5 - k)
            for j in range(1, drop + 1): v.set(x, y - j, z, wall_block(x, y - j, z))
            v.set(x, y - drop - 1, z, stair(BSTAIR, 'west' if x - x1 < x2 - x else 'east', 'top'))
    for u in range(x1 + 3, x2 - 6, 8):
        bay(v, 'north', z1, u, y + 2, 6, 2); bay(v, 'south', z2, u, y + 2, 6, 2)
    for u in range(x1 + 4, x2, 7): v.set(u, y + 3, z1 + 1, GLOW)


# ---------- rooms ----------
def table(v, x1, x2, z, y):
    for x in range(x1, x2 + 1):
        v.set(x, y, z, M + 'dark_oak_fence'); v.set(x, y + 1, z, M + 'dark_oak_slab[type=bottom]')
        v.set(x, y, z - 1, stair(M + 'spruce_stairs', 'north')); v.set(x, y, z + 1, stair(M + 'spruce_stairs', 'south'))


def lamp(v, x, y, z, drop=1):
    for i in range(1, drop + 1): v.set(x, y + i, z, M + 'chain[axis=y]')
    v.set(x, y, z, GLOW)


def shelves(v, side, fixed, u1, u2, y, tall):
    for u in range(u1, u2 + 1):
        for j in range(tall):
            _put_w(v, side, fixed, u, y + j, M + 'bookshelf' if (u - u1) % 5 else M + 'stripped_dark_oak_log[axis=y]')


def great_hall(v):
    room(v, 19, 9, 44, 26, F, F + 11)
    for z in range(10, 26):
        for x in (31, 32): v.set(x, F, z, M + 'red_nether_bricks')
    for x in range(30, 34):
        for z in range(11, 25): v.set(x, F + 1, z, M + 'red_carpet')
    for z in (13, 17, 21): table(v, 23, 28, z, F + 1); table(v, 35, 40, z, F + 1)
    for x in (24, 29, 34, 39):
        for z in (11, 24):
            for y in range(F + 1, F + 11): v.set(x, y, z, C + 'deepslate_pillar[axis=y]' if y % 5 else ACUT)
    for x in (26, 37):
        for z in (13, 19): lamp(v, x, F + 8, z, 2)
    # north wall: two tall blue lights round a carved tree, the Sisterhood's long memory
    for x0 in (25, 36):
        for x in (x0, x0 + 1):
            for y in range(F + 2, F + 10): v.set(x, y, 9, M + 'light_blue_stained_glass_pane')
        for y in range(F + 2, F + 10): v.set(x0 - 1, y, 9, LIME); v.set(x0 + 2, y, 9, LIME)
    for y in range(F + 1, F + 8): v.set(31, y, 10, M + 'stripped_oak_log[axis=y]')
    for dx, dy in ((-1, 4), (-2, 5), (-3, 6), (1, 5), (2, 6), (3, 7), (-1, 7), (1, 8), (0, 8), (-2, 8), (2, 9)):
        v.set(31 + dx, F + dy, 10, M + 'stripped_oak_log[axis=x]' if dy < 7 else M + 'oak_leaves[distance=1,persistent=true,waterlogged=false]')
    door(v, 'south', 26, 30, F, 4, 4)


def archives(v):
    room(v, 4, 8, 19, 35, F, F + 15)
    for side, fixed in (('west', 5), ('east', 18)):
        for z0 in ((17, 23, 29) if side == 'west' else (17, 23)):
            shelves(v, side, fixed, z0, z0 + 3, F + 1, 5); shelves(v, side, fixed, z0, z0 + 3, F + 8, 5)
    shelves(v, 'south', 34, 6, 17, F + 1, 5)
    # upper gallery round an open middle
    for x in range(5, 19):
        for z in range(16, 35):
            if x <= 8 or x >= 15 or z >= 31 or z <= 17:
                v.set(x, F + 7, z, M + 'dark_oak_planks')
    for x in range(9, 15):
        v.set(x, F + 8, 17, M + 'dark_oak_fence'); v.set(x, F + 8, 31, M + 'dark_oak_fence')
    for z in range(17, 32): v.set(8, F + 8, z, M + 'dark_oak_fence'); v.set(15, F + 8, z, M + 'dark_oak_fence')
    for z in (20, 24, 28):
        for x in (10, 13):
            v.set(x, F + 1, z, M + 'lectern[facing=south]'); v.set(x, F + 1, z + 1, stair(M + 'spruce_stairs', 'south'))
    for z in (21, 27): lamp(v, 11, F + 11, z, 3); lamp(v, 12, F + 11, z, 3)
    v.chest(6, F + 1, 33, 'north', 'wallach'); v.chest(17, F + 8, 33, 'north', 'wallach')
    door(v, 'east', 19, 29, F, 2, 3)


def council(v):
    room(v, 43, 26, 58, 41, F, F + 8)
    for x in range(48, 54):
        for z in range(31, 37):
            if abs(x - 50.5) + abs(z - 33.5) <= 4: v.set(x, F + 1, z, M + 'dark_oak_slab[type=top]')
    for x, z, f in [(x, 29, 'north') for x in range(48, 54)] + [(x, 38, 'south') for x in range(48, 54)] + [(46, z, 'west') for z in range(31, 37)] + [(55, z, 'east') for z in range(31, 37)]:
        v.set(x, F + 1, z, stair(M + 'spruce_stairs', f))
    for x in (45, 56):
        for z in (28, 39):
            for y in range(F + 1, F + 8): v.set(x, y, z, C + 'deepslate_pillar[axis=y]')
    lamp(v, 50, F + 5, 33, 2); lamp(v, 51, F + 5, 34, 2)
    door(v, 'west', 43, 32, F, 3, 4)


def cells(v):
    room(v, 4, 35, 19, 51, F, F + 6)
    for z in (40, 45):                       # six cells on the two sides of a passage
        for x in list(range(5, 10)) + list(range(14, 19)):
            for y in range(F + 1, F + 6): v.set(x, y, z, wall_block(x, y, z))
    for x in (9, 14):
        for z in range(36, 51):
            for y in range(F + 1, F + 6): v.set(x, y, z, wall_block(x, y, z))
        for z in (37, 42, 47):
            for y in (F + 1, F + 2): v.set(x, y, z, AIR)
    for z in (38, 43, 48):
        for x, f, hx in ((5, 'west', 6), (18, 'east', 17)):
            v.set(x, F + 1, z, M + f'gray_bed[facing={f},part=head,occupied=false]')
            v.set(hx, F + 1, z, M + f'gray_bed[facing={f},part=foot,occupied=false]')
            v.set(x, F + 1, z + 1, M + 'barrel[facing=up,open=false]')
            lamp(v, x + (2 if x == 5 else -2), F + 5, z, 0)
    for z in (38, 44, 49): lamp(v, 11, F + 5, z, 0)
    door(v, 'east', 19, 42, F, 2, 3)


def kitchen(v):
    room(v, 43, 41, 58, 55, F, F + 6, floor=ACUT)
    for x in (45, 46): v.set(x, F + 1, 54, M + 'smoker[facing=north,lit=false]')
    for x in (48, 49): v.set(x, F + 1, 54, M + 'furnace[facing=north,lit=false]')
    v.set(51, F + 1, 54, M + 'water_cauldron[level=3]'); v.set(52, F + 1, 54, M + 'crafting_table')
    for x in range(54, 58):
        for z in (52, 53, 54):
            v.set(x, F + 1, z, M + 'barrel[facing=up,open=false]')
            if h(x, 3, z, 2): v.set(x, F + 2, z, M + 'barrel[facing=north,open=false]')
    table(v, 47, 52, 47, F + 1)
    v.chest(57, F + 1, 43, 'west', 'wallach')
    lamp(v, 48, F + 5, 46, 0); lamp(v, 53, F + 5, 50, 0)
    door(v, 'west', 43, 46, F, 2, 3)


def court(v):
    for x in range(20, 43):
        for z in range(27, 56):
            v.set(x, F, z, ACUT if (x % 5 == 0 or z % 5 == 0) else POLISH)
    for x in range(29, 35):                  # the basin, the Keep's water
        for z in range(36, 45):
            edge = x in (29, 34) or z in (36, 44)
            v.set(x, F, z, TILE if edge else M + 'water[level=0]')
            v.set(x, F - 1, z, TILE)
            if edge: v.set(x, F + 1, z, slab(TSLAB))
    for z in range(29, 52, 4):               # cloister posts and their lintel roof
        for x in (23, 40):
            for y in range(F + 1, F + 4): v.set(x, y, z, BWALL)
    for z in range(27, 52):
        for x in (20, 21, 22, 41, 42): v.put(x, F + 4, z, slab(TSLAB, True))
        for x in (23, 40): v.set(x, F + 4, z, TILE)
    for z in (31, 47): lamp(v, 23, F + 3, z, 0); lamp(v, 40, F + 3, z, 0)
    # the south wall and its gate
    for x in range(19, 44):
        for y in range(F, F + 7):
            for z in (52, 53): v.set(x, y, z, ACUT if y == F + 5 else wall_block(x, y, z))
        if x % 3 == 0: v.set(x, F + 7, 52, BWALL); v.set(x, F + 7, 53, wall_block(x, F + 7, 53))
    for z in (52, 53):
        door(v, 'south', z, 30, F, 4, 4)
    for x in (26, 27, 36, 37):               # gate piers, taller than the wall
        top = F + (10 if x in (27, 36) else 8)
        for y in range(G + 1, top): v.put(x, y, 54, wall_block(x, y, 54))
        v.put(x, top, 54, stair(BSTAIR, 'north'))


def plinth(v):
    """The rock the Keep stands on, ragged at its foot."""
    for x in range(0, 64):
        for z in range(1, 62):
            out = max(2 - x, x - 60, 5 - z, z - 56, 0)
            top = F - out * 2 - (h(x, 2, z, 3) if out else 0)
            for y in range(G + 1, min(F, top) + 1):
                v.set(x, y, z, rock(x, y, z))


def stairs_south(v):
    for i in range(12):                      # 6 blocks of height, one tread every second block
        y, z = F - i // 2, 57 + i
        for x in range(28, 36):
            for yy in range(G + 1, y): v.set(x, yy, z, rock(x, yy, z))
            v.set(x, y, z, stair(BSTAIR, 'north') if i % 2 == 0 else slab(M + 'deepslate_brick_slab', True))
            for yy in range(y + 1, y + 4): v.set(x, yy, z, AIR)
        for x in (27, 36):
            for yy in range(G + 1, y + 1): v.set(x, yy, z, wall_block(x, yy, z))
            v.set(x, y + 1, z, BWALL)
    for x in range(28, 36):
        for z in (54, 55, 56):
            v.set(x, F, z, POLISH)
            for y in range(F + 1, F + 5): v.set(x, y, z, AIR)


# ---------- the land ----------
def sand_front(x, z): return 62 + 7 * math.sin(z / 9) - (z - 56) * .16 + h(x // 3, 0, z // 3, 7) - 3


def land(v):
    for x in range(W):
        for z in range(D):
            e = x - sand_front(x, z)         # > 8: sand; 0..8: dry earth; < 0: still green
            top = M + 'sand' if e > 8 else M + 'coarse_dirt' if e > 0 or h(x, 4, z) < 4 else M + 'grass_block[snowy=false]'
            if e > 8 and h(x, 5, z) < 3: top = M + 'sandstone'
            for y in range(0, G):
                v.set(x, y, z, M + 'sandstone' if e > 8 else M + 'dirt' if y > 1 else M + 'stone')
            v.set(x, G, z, top)
            for y in range(G + 1, G + 7): v.set(x, y, z, AIR)
    for z in range(69, D):                   # the path from the stair to the southern edge
        for x in range(30, 34): v.set(x, G, z, M + 'gravel' if h(x, 6, z, 3) else M + 'coarse_dirt')


def tree(v, x, z, dead):
    n = 3 + h(x, 1, z, 2)
    for y in range(G + 1, G + 1 + n): v.set(x, y, z, M + 'oak_wood[axis=y]' if dead else LOG + '[axis=y]')
    if dead:
        for dx, dz, ax in ((1, 0, 'x'), (-1, 0, 'x'), (0, 1, 'z'), (0, -1, 'z')):
            y = G + n - h(x + dx, 3, z + dz, 2)
            if h(x + dx, 2, z + dz, 3):
                v.set(x + dx, y, z + dz, M + 'oak_fence')
                if h(x + dx, 4, z + dz, 2): v.set(x + dx, y + 1, z + dz, M + 'oak_fence')
        return
    for dx in range(-2, 3):
        for dz in range(-2, 3):
            for dy in (0, 1, 2):
                r = abs(dx) + abs(dz) + dy
                if r <= (3 if dy < 2 else 3) and not (abs(dx) == 2 and abs(dz) == 2):
                    v.put(x + dx, G + n + dy, z + dz, LEAF) if v.get(x + dx, G + n + dy, z + dz) != AIR else v.set(x + dx, G + n + dy, z + dz, LEAF)


# no tree there: the forecourt and the dry plot, where missions set their things down (dune_chk.js)
OPEN = ((19, 68, 48, 87), (49, 79, 67, 95))


def orchards(v):
    for z in range(65, 108, 7):
        for x in (5, 12, 19, 40, 47, 54, 61, 68, 75, 82):
            if x > 40 and z < 62: continue
            e = x - sand_front(x, z)
            if e > 20 and h(x, 8, z, 3): continue
            if any(a <= x <= c and b <= z <= d for a, b, c, d in OPEN): continue
            tree(v, x + h(x, 9, z, 2), z, e > 0)
    for x in range(22, 46):                  # the forecourt at the foot of the stair, paved
        for z in range(70, 85): v.set(x, G, z, POLISH if x in (22, 45) or z in (70, 84) else TILE if h(x, 14, z, 5) == 0 else M + 'gravel' if h(x, 15, z, 7) == 0 else M + 'polished_andesite')
    for x in range(2, 27):                   # an irrigation channel across the western orchard
        v.set(x, G, 86, M + 'water[level=0]'); v.set(x, G - 1, 86, TILE)
    for x in range(72, 94):                  # half buried wall of an older plot
        for z in (68, 96):
            if h(x, 10, z, 4): v.set(x, G + 1, z, COBBLE if h(x, 11, z, 2) else M + 'mossy_cobblestone_wall')
    for x in range(58, 92, 5):
        for z in range(60, 108, 9):
            if x - sand_front(x, z) > 8 and h(x, 12, z, 2): v.set(x, G + 1, z, M + 'dead_bush')


# ---------- the whole ----------
def marks(v):
    for x, y, z, tag in ((11, F + 1, 22, 'chk_archivist'), (16, G + 1, 82, 'chk_gardener'), (28, F + 1, 50, 'chk_guard'),
                         (38, G + 28, 14, 'chk_guard'), (32, F + 1, 32, 'chk_keep')):
        v.set(x, y, z, AIR); v.set(x, y + 1, z, AIR)
        v.mark(x, y, z, 'chk', tag)


def keep():
    v = V()
    land(v); plinth(v)
    great_hall(v); archives(v); council(v); cells(v); kitchen(v); court(v)
    # roofs over the low masses
    stepped_roof(v, 19, 9, 44, 26, F + 11, 3)
    stepped_roof(v, 43, 26, 58, 41, F + 8, 3)
    stepped_roof(v, 4, 35, 19, 51, F + 6, 2)
    stepped_roof(v, 43, 42, 58, 55, F + 6, 2)
    stepped_roof(v, 4, 23, 19, 35, F + 15, 3)
    # ribs and ledges
    ribs(v, 4, 24, 19, 35, G + 1, F + 16, 4, 'w')
    ribs(v, 4, 36, 19, 51, G + 1, F + 7, 5, 'ws')
    ribs(v, 43, 27, 58, 55, G + 1, F + 8, 5, 'e')
    ribs(v, 43, 42, 58, 55, G + 1, F + 7, 5, 's')
    ribs(v, 23, 9, 40, 9, G + 1, F + 11, 6, 'n')
    course(v, 4, 24, 19, 35, F + 7); course(v, 43, 26, 58, 41, F + 8); course(v, 4, 36, 19, 51, F + 6)
    # towers: weather (44 above the ground), archive (34)
    weather = [(F, G + 26, 7, 7, 3), (G + 27, G + 40, 6, 6, 2)]
    tower(v, 50.5, 14.5, weather, [F, G + 13, G + 20, G + 27, G + 34], (51, 16), 1)
    for x, z in octa(50.5, 14.5, 6, 6, 2): v.set(x, G + 40, z, TILE if (x, z) not in rim(octa(50.5, 14.5, 6, 6, 2)) else wall_block(x, G + 40, z))
    crown(v, 50.5, 14.5, 6, 6, 2, G + 40)
    archive = [(F, G + 20, 8, 7.5, 3), (G + 21, G + 31, 7, 6.5, 3)]
    tower(v, 11.5, 15, archive, [F, G + 13, G + 21, G + 27], (9, 13), 2)
    door(v, 'south', 22, 7, G + 13, 2, 3)        # the upper gallery opens into the tower
    for x, z in octa(11.5, 15, 7, 6.5, 3): v.set(x, G + 31, z, TILE if (x, z) not in rim(octa(11.5, 15, 7, 6.5, 3)) else wall_block(x, G + 31, z))
    fins(v, 11.5, 15, 7, 6.5, G + 31)
    # the reading room opens on the foot of its tower
    for x in range(5, 19):
        for y in range(F + 1, F + 7):
            for z in (22, 23):
                if 8 <= x <= 15: v.set(x, y, z, AIR if y < F + 5 + (10 <= x <= 13) else wall_block(x, y, z))
        if 8 <= x <= 15: v.set(x, F, 22, POLISH); v.set(x, F, 23, POLISH)
    gallery(v, 18, 45, 12, 17, G + 27)
    door(v, 'east', 18, 14, G + 27, 2, 3); door(v, 'west', 45, 14, G + 27, 2, 3)
    door(v, 'west', 44, 15, F, 2, 3)
    # the weather room: long bays on its four faces, and the instruments
    for side, fixed, u in (('north', 9, 48), ('south', 20, 48), ('west', 45, 12), ('east', 56, 12)):
        bay(v, side, fixed, u, G + 36, 6, 2)
    v.set(47, G + 35, 11, M + 'cartography_table'); v.set(48, G + 35, 11, M + 'lectern[facing=south]')
    v.set(54, G + 35, 11, M + 'daylight_detector[inverted=false,power=0]'); v.set(47, G + 35, 18, M + 'composter[level=0]')
    v.chest(46, G + 28, 11, 'east', 'wallach')
    # windows: slits and long bays, never the same row twice
    for u, y in ((48, G + 15), (52, G + 15), (50, G + 21), (47, G + 29), (54, G + 29)): slit(v, 'north', 8 if y < G + 27 else 9, u, y, 4)
    bay(v, 'south', 20, 48, G + 22, 6, 2); bay(v, 'east', 57, 11, G + 9, 6, 2)
    for u, y in ((12, G + 14), (16, G + 29)): slit(v, 'east', 57 if y < G + 27 else 56, u, y, 4)
    for u, y in ((9, G + 14), (13, G + 15)): slit(v, 'north', 8, u, y, 4)
    for u, y in ((9, G + 23), (14, G + 28)): slit(v, 'north', 9, u, y, 3)
    bay(v, 'south', 21, 8, G + 28, 7, 2); bay(v, 'west', 5, 12, G + 23, 6, 2)
    spurs(v, 50.5, 14.5, weather, ('north', 'east'), (G + 33, G + 24, G + 30, G + 38), G + 1)
    spurs(v, 50.5, 14.5, weather, ('south',), (G + 25, G + 34), G + 19)
    spurs(v, 11.5, 15, archive, ('north', 'west'), (G + 18, G + 26, G + 23, G + 15), G + 1)
    for z in (27, 31): slit(v, 'west', 4, z, F + 9, 4)
    bay(v, 'west', 4, 26, F + 3, 7, 2)
    for z in (38, 43, 48): slit(v, 'west', 4, z, F + 2, 2)
    bay(v, 'east', 58, 30, F + 4, 8, 2); bay(v, 'east', 58, 46, F + 3, 6, 2)
    for u in (46, 50, 54): slit(v, 'south', 55, u, F + 2, 2)
    bay(v, 'south', 51, 8, F + 3, 7, 2)
    for u in (22, 41): slit(v, 'north', 9, u, F + 3, 5)
    # stepped buttresses going down to the orchards, and along the west face
    for x, height, depth in ((4, 13, 7), (17, 9, 6)): buttress(v, x, 52, 'south', height, depth, 2, F - 4)
    for x, height, depth in ((43, 11, 7), (57, 14, 8)): buttress(v, x, 56, 'south', height, depth, 2, F - 4)
    for z, height in ((8, 24), (20, 20), (34, 14)): buttress(v, 3, z, 'west', height, 4, 2)
    for x, height in ((44, 25), (55, 30)): buttress(v, x, 7, 'north', height, 5, 3)
    for z, height in ((9, 30), (19, 22)): buttress(v, 58, z, 'east', height, 5, 2)
    for x in (5, 17): buttress(v, x, 7, 'north', 19, 4, 2)
    stairs_south(v)
    orchards(v)
    marks(v)
    return v


def untag(path):
    """structlib tags every marker 'dune_spawn'; dune_camps.js would sweep ours away, dune_chk.js wakes them."""
    f = nbtlib.load(path)
    for e in f['entities']:
        e['nbt']['Tags'] = nbtlib.List[nbtlib.String]([t for t in e['nbt']['Tags'] if str(t) != 'dune_spawn'])
    f.save(path)


MAKERS = {'chk_keep': keep}
if __name__ == '__main__':
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
    for n, make in MAKERS.items():
        make().save(n); untag(os.path.join(structlib.OUT, n + '.nbt'))
