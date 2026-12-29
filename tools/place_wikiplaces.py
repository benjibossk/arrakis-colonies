"""Five places of the books that no film shows, each drawn after the nearest film set: the keep of Gammu (files wpl_gammu_keep.nbt), the square of Onn with the
bridge of the Idaho River (wpl_onn_square), the post of the Desert Watch (wpl_desert_watch), a no-chamber under a dry
cistern (wpl_no_chamber) and the tomb of the skull (wpl_skull_tomb). x east, z south, y up; every template starts at 0.
The people are markers tagged wpl_* (never dune_spawn), woken by dune_wikiplaces.js, which also reads SPOTS below.
Usage: python -X utf8 tools/place_wikiplaces.py [outdir]"""
import math, os, sys
import nbtlib

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import structlib
from voxkit import V

M, C, D = 'minecraft:', 'create:', 'createdeco:'
AIR = M + 'air'
WATER = M + 'water[level=0]'
GLOBE = 'dune:glowglobe'
OCH, CUTO, OCHB = C + 'ochrum', C + 'cut_ochrum', C + 'cut_ochrum_bricks'
POLO, PILO = C + 'polished_cut_ochrum', C + 'ochrum_pillar[axis=y]'
SCOR = C + 'cut_scoria_bricks'
BLK, PBS, BBRICK = M + 'black_concrete', M + 'polished_blackstone', M + 'polished_blackstone_bricks'
DEEP, DTILE, PDEEP = M + 'deepslate_bricks', M + 'deepslate_tiles', M + 'polished_deepslate'
TUFF = C + 'cut_tuff_bricks'
COP, CUP = M + 'waxed_oxidized_cut_copper', M + 'waxed_oxidized_copper'
IRON, GIRDER = C + 'industrial_iron_block', C + 'metal_girder'
BARS = D + 'industrial_iron_bars'
GLASS = C + 'framed_glass'
PIPE = C + 'fluid_pipe[down=true,east=false,north=false,south=false,up=true,west=false,waterlogged=false]'

# the spots the scripts use, in the template (x, z)
SPOTS = {'square': (23, 20), 'bridge': (23, 57), 'keep': (22, 36), 'watch': (13, 19)}


def stair(block, facing, half='bottom'):
    base = block[:-1] if block.endswith('bricks') or block.endswith('tiles') else block
    return f'{base}_stairs[facing={facing},half={half}]'


def slab(block, half='bottom'):
    base = block[:-1] if block.endswith('bricks') or block.endswith('tiles') else block
    return f'{base}_slab[type={half}]'


def ladder(facing): return f'{D}industrial_iron_ladder[facing={facing},waterlogged=false]'


def door(v, x, y, z, facing, kind=D + 'industrial_iron_door'):
    for dy, half in ((0, 'lower'), (1, 'upper')):
        v.set(x, y + dy, z, f'{kind}[facing={facing},half={half},hinge=left,open=false,powered=false]')


def bed(v, x, y, z, facing, colour):
    dx, dz = {'north': (0, -1), 'south': (0, 1), 'east': (1, 0), 'west': (-1, 0)}[facing]
    v.set(x, y, z, f'{M}{colour}_bed[facing={facing},part=foot,occupied=false]')
    v.set(x + dx, y, z + dz, f'{M}{colour}_bed[facing={facing},part=head,occupied=false]')


def octagon(x, z, cx, cz, r):
    """Is the block inside the eight-sided drum of radius r."""
    dx, dz = abs(x - cx), abs(z - cz)
    return dx <= r and dz <= r and dx + dz <= int(r * 1.45)


def ring(v, cx, cz, r, y, st, inside=None):
    """The outline of a drum (and `inside` within it)."""
    for x in range(cx - r, cx + r + 1):
        for z in range(cz - r, cz + r + 1):
            if not octagon(x, z, cx, cz, r): continue
            edge = not all(octagon(x + a, z + b, cx, cz, r) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)))
            if edge: v.set(x, y, z, st)
            elif inside: v.set(x, y, z, inside)


# ---------- the keep of Gammu ----------
BASALT = M + 'polished_basalt[axis=y]'
LIT = M + 'pearlescent_froglight[axis=y]'          # the white of a slit of light
YARD, H = 7, 34                                    # the floor of the yard (the pipe gallery lies under it), height of the keep
FIRST, SECOND, TOP = YARD + 13, YARD + 19, YARD + 25   # floors over the tall hall


def mass(x, z, y, grow=0.0):
    """Is (x, z) inside the keep at height y: a rounded plan that draws in along a curve, wider than deep."""
    t = (y - YARD) / H
    a = 11.3 * (1 - .9 * t ** 2.2) + (1 if y - YARD <= 2 else 0) + grow
    d = 11.3 * (1 - .72 * t ** 2.0) + (1 if y - YARD <= 2 else 0) + grow
    return a > 0 and d > 0 and abs((x - 22) / a) ** 2.6 + abs((z - 20) / d) ** 2.6 <= 1


def rim(x, z, y):
    return mass(x, z, y) and not all(mass(x + a, z + b, y) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)))


def gammu():
    v = V()
    G = YARD
    for x in range(45):
        for z in range(45):
            v.set(x, G, z, PBS if x % 4 == 2 else DTILE)
            for y in range(G + 1, G + 7): v.set(x, y, z, AIR)
    # the wall: one smooth black mass with round corners and a rounded back, never a tooth
    def inside(x, z, lo, hi):
        if not (lo <= x <= hi and lo <= z <= hi): return False
        r = 7
        ex, ez = max(lo + r - x, x - (hi - r), 0), max(lo + r - z, z - (hi - r), 0)
        return ex * ex + ez * ez <= r * r + 1
    wall = {(x, z) for x in range(45) for z in range(45) if inside(x, z, 2, 42) and not inside(x, z, 4, 40)}
    gate = lambda x, z: 20 <= x <= 24 and z >= 39
    for x, z in sorted(wall):
        outer = not all(inside(x + a, z + b, 2, 42) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        for y in range(G - 2, G + (6 if outer else 7)): v.set(x, y, z, BLK if outer else PBS)
        v.set(x, G + (6 if outer else 7), z, slab(PBS))
    # tight ribs outside, each one a curve: wide at the foot, then drawing in over the back of the wall
    for i in range(10, 36, 2):
        for x, z, ox, oz, f in ((i, 2, 0, -1, 'south'), (i, 42, 0, 1, 'north'), (2, i, -1, 0, 'east'), (42, i, 1, 0, 'west')):
            if oz == 1 and 16 <= i <= 28: continue
            for y in range(G - 2, G + 4): v.set(x + ox, y, z + oz, BASALT)
            v.set(x + ox, G + 4, z + oz, stair(PBS, f))
            for y in range(G - 2, G + 1): v.set(x + 2 * ox, y, z + 2 * oz, PBS)
            v.set(x + 2 * ox, G + 1, z + 2 * oz, stair(PBS, f))
            v.set(x, G + 6, z, BASALT)
            v.set(x - ox, G + 7, z - oz, stair(PBS, {'south': 'north', 'north': 'south', 'east': 'west', 'west': 'east'}[f]))
    # the gate: a narrow dark cut between two horns that bend over it
    for x in range(20, 25):
        for z in range(39, 45):
            for y in range(G + 1, G + 5): v.set(x, y, z, AIR)
    for x, s, f in ((19, 1, 'west'), (25, -1, 'east')):
        for z in (42, 43):
            for y in range(G, G + 10): v.set(x, y, z, BASALT)
            v.set(x, G + 10, z, PBS); v.set(x + s, G + 10, z, stair(PBS, f, 'top'))
            v.set(x + s, G + 11, z, PBS); v.set(x + 2 * s, G + 11, z, stair(PBS, f, 'top')); v.set(x + 2 * s, G + 12, z, slab(PBS))
    for x in range(20, 25): v.set(x, G + 5, 42, BARS)
    for y in range(G + 6, G + 9): v.set(22, y, 42, LIT)
    # the keep: one tapered mass, its floors inside
    for y in range(G, G + H + 1):
        for x in range(45):
            for z in range(45):
                if not mass(x, z, y): continue
                if y == G: v.set(x, y, z, BLK if x % 4 == 2 else PBS)
                elif y in (FIRST, SECOND, TOP) or y > TOP: v.set(x, y, z, BLK if rim(x, z, y) else PDEEP)
                else: v.set(x, y, z, BLK if rim(x, z, y) else AIR)
    # close ribs that follow the curve from the ground to the blade
    for y in range(G + 1, G + H - 1):
        for x in range(8, 37):
            for z in range(6, 35):
                if mass(x, z, y) or not mass(x, z, y, 1.0): continue
                north_south = mass(x, z - 1, y) or mass(x, z + 1, y)
                if (north_south and x % 2 == 0) or (not north_south and z % 2 == 0): v.set(x, y, z, BASALT)
    for y in range(G + H + 1, G + H + 6): v.set(22, y, 20, BASALT if y < G + H + 4 else M + 'end_rod[facing=up]')
    # the one slit of light, on the south face, from over the door to the blade
    for y in range(G + 1, G + H - 2):
        z = max(k for k in range(20, 36) if mass(22, k, y))
        for x in (21, 23): v.set(x, y, z + 1, BASALT)
        v.set(22, y, z + 1, AIR)
        if y >= G + 5: v.set(22, y, z, LIT)
        else:                                                    # the door, three wide, under it
            for x in (21, 22, 23):
                for k in range(z - 1, z + 2): v.set(x, y, k, AIR)
    # the hall: tall dark ribbed pillars that bend together into pointed vaults, and a slit of light at its end
    for x, s, f in ((17, 1, 'west'), (27, -1, 'east')):
        for z in (14, 18, 22, 26):
            for y in range(G + 1, FIRST):
                v.set(x, y, z, BASALT)
                if y <= G + 2: v.set(x - s, y, z, PBS)
            for dx, y in ((1, G + 9), (2, G + 10), (2, G + 11), (3, G + 11), (4, G + 12), (5, G + 12)):
                v.set(x + s * dx, y, z, BASALT if dx < 4 else PBS)
            v.set(x + s, G + 8, z, stair(PBS, f, 'top'))
            v.set(x + s, G + 1, z, GLOBE)
    for x in range(15, 30):
        z = min(k for k in range(5, 20) if mass(x, k, G + 5)) + 1
        for y in range(G + 1, FIRST):
            v.set(x, y, z, LIT if x == 22 else BASALT if x % 2 == 0 else BLK)
    # the long table of the officers
    for z in range(20, 25):
        v.set(20, G + 1, z, slab(PBS, 'top')); v.set(19, G + 1, z, C + 'black_seat')
    # first floor: the maps; second: the archive
    for x in range(20, 25): v.set(x, FIRST + 1, 24, slab(PBS, 'top'))
    v.set(27, FIRST + 1, 17, M + 'cartography_table'); v.set(17, FIRST + 1, 20, M + 'barrel[facing=up,open=false]')
    v.set(28, SECOND + 1, 20, M + 'lectern[facing=west,has_book=false,powered=false]')
    for z in range(17, 24):
        for y in range(SECOND + 1, SECOND + 4): v.set(15, y, z, M + 'bookshelf')
    v.set(20, SECOND + 1, 25, M + 'lectern[facing=north,has_book=false,powered=false]')
    v.chest(27, SECOND + 1, 22, 'west', 'wpl_gammu')
    v.chest(27, FIRST + 1, 24, 'north', 'wpl_gammu')
    v.banner(22, SECOND + 1, 14, 'atreides', 0)
    for y0 in (FIRST, SECOND):
        for x, z in ((19, 17), (25, 17), (19, 23), (25, 23)): v.set(x, y0 + 5, z, GLOBE)
    # a ladder on its own pier, from the hall to the archive
    for y in range(G + 1, SECOND + 1):
        v.set(28, y, 17, IRON); v.set(28, y, 18, ladder('south'))
    # barracks west, workshop east: low black vaults against the wall
    for x0, x1, facing in ((4, 8, 'east'), (36, 40, 'west')):
        front, back = (x1, x0) if facing == 'east' else (x0, x1)
        for z in range(13, 32):
            for y in range(G + 1, G + 4):
                if z in (13, 31) or (z % 6 == 1): v.set(front, y, z, BASALT)
                if z in (13, 31):
                    for x in range(x0, x1 + 1): v.set(x, y, z, BLK)
            for x in range(x0, x1 + 1):
                v.set(x, G + 4, z, stair(PBS, 'west' if facing == 'east' else 'east') if x == front else PBS)
                if x not in (front, back): v.set(x, G + 5, z, slab(PBS))
        for z in (17, 27): v.set((x0 + x1) // 2, G + 3, z, GLOBE)
    for z in (15, 18, 21, 24, 27):
        bed(v, 5, G + 1, z, 'west', 'black')
    v.chest(4, G + 1, 30, 'north', 'wpl_gammu')
    for z, st in ((16, M + 'anvil[facing=north]'), (18, M + 'smithing_table'), (20, M + 'blast_furnace[facing=west,lit=false]'),
                  (23, C + 'andesite_casing'), (24, C + 'shaft[axis=z,waterlogged=false]'), (25, C + 'cogwheel[axis=z,waterlogged=false]')):
        v.set(39, G + 1, z, st)
    v.chest(39, G + 1, 29, 'west', 'wpl_gammu')
    # the pipe gallery under the yard, from under the hall towards the gate
    for x in range(20, 25):
        for z in range(14, 41):
            for y in range(0, G):
                edge = x in (20, 24) or z in (14, 40) or y < 2
                if y <= 5: v.set(x, y, z, DEEP if edge or y == 5 else AIR)
    for y in range(2, G + 1): v.set(22, y, 17, ladder('south'))
    for y in range(1, G): v.set(22, y, 16, IRON)
    for z in range(15, 40):
        v.set(21, 4, z, C + 'fluid_pipe[down=false,east=false,north=true,south=true,up=false,west=false,waterlogged=false]')
        if z % 7 == 3: v.set(23, 4, z, GLOBE)
    v.chest(23, 2, 39, 'north', 'wpl_gammu')
    # lamps of the yard
    for x, z in ((9, 9), (35, 9), (9, 35), (35, 35), (17, 38), (27, 38)):
        v.set(x, G + 1, z, PBS); v.set(x, G + 2, z, BARS); v.set(x, G + 3, z, GLOBE)
    v.mark(22, G + 1, 36, 'wpl_gammu_seen')
    v.mark(22, SECOND + 1, 22, 'wpl_copyist')
    v.mark(22, SECOND + 1, 22, 'wpl_clue')
    v.mark(37, G + 1, 22, 'wpl_weigher')
    v.mark(16, G + 1, 35, 'wpl_signaller')
    for x, z in ((18, 40), (26, 40)): v.mark(x, G + 1, z, 'wpl_guard')
    return v


# ---------- the square of Onn and the bridge of the Idaho River ----------
def water_cells():
    """The reach of the river: irregular banks, a qanat head at the west end, a sluice basin at the east end."""
    cells = set()
    for x in range(4, 43):
        wob = 0 if 17 <= x <= 29 else int(round(2.2 * math.sin(x * .55) + 1.2 * math.sin(x * 1.7)))
        lo, hi = 48 + min(0, wob), 66 + max(0, -wob // 2) - max(0, wob)
        if x < 10: lo, hi = 57 - (x - 4) - 2, 57 + (x - 4) + 2      # narrowing into the head
        if x > 36: lo, hi = 51, 63                                    # the square basin of the sluice
        for z in range(lo, hi + 1): cells.add((x, z))
    return cells


def onn():
    v = V()
    G = 4                                    # the pavement; the river lies under it
    wet = water_cells()
    for x in range(47):
        for z in range(80):
            d = math.hypot(x - 23, z - 20)
            v.set(x, G, z, SCOR if d < 20 and int(d) % 6 == 0 else OCH if (x + z) % 2 else CUTO)
            for y in range(G + 1, G + 6): v.set(x, y, z, AIR)
    # the river: bed, water to one block under the pavement, stone on every side
    for x, z in wet:
        v.set(x, 0, z, SCOR); v.set(x, G, z, AIR)
        for y in range(1, G): v.set(x, y, z, WATER)
    for x, z in wet:
        for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = (x + a, z + b)
            if n not in wet:
                for y in range(0, G): v.set(n[0], y, n[1], OCHB)
                # green banks, broken stone, reeds of the river
                h = (n[0] * 7 + n[1] * 13) % 9
                if not 15 <= n[0] <= 31 and 8 <= n[0] <= 37:
                    v.set(n[0], G, n[1], M + 'moss_block')
                    if h < 3: v.set(n[0], G + 1, n[1], M + 'azalea' if h == 0 else M + 'moss_carpet')
                else:
                    v.set(n[0], G, n[1], POLO)
    for x in range(10, 38):
        for z in (45, 46, 68, 69):
            if not 15 <= x <= 31 and (x * 5 + z) % 4 == 0:
                v.set(x, G, z, M + 'moss_block'); v.set(x, G + 1, z, M + 'fern')
    # west: the head of the qanat, a vaulted house the water comes out of
    for x in range(1, 9):
        for z in range(52, 63):
            r = abs(z - 57)
            top = G + 5 - max(0, r - 2)
            for y in range(G, top + 1):
                if y == top or x == 1 or r == 5 or (x == 8 and r > 2): v.set(x, y, z, OCHB)
            if x == 8 and r <= 2: v.set(x, G + 1, z, BARS)
    v.set(4, G + 4, 57, GLOBE)
    # east: the sluice, a gate frame with its wheel over the basin, and the stone that holds the river
    for z in (50, 64):
        for x in (39, 40):
            for y in range(G, G + 6): v.set(x, y, z, IRON)
    for z in range(51, 64):
        v.set(39, G + 4, z, GIRDER + '[axis=z,bottom=false,top=false,x=false,z=true,waterlogged=false]')
        if z % 2: v.set(39, G + 3, z, BARS); v.set(39, G + 2, z, BARS)
    v.set(39, G + 5, 57, C + 'large_cogwheel[axis=x,waterlogged=false]')
    for z in range(50, 65):
        for y in range(G + 1, G + 3): v.set(44, y, z, OCHB)
        v.set(43, G, z, POLO)
    # the bridge: abutments, two piers, three arches that carry the deck
    spans = ((48, 52), (55, 59), (62, 66))
    for z in range(47, 68):
        crown = None
        for a, b in spans:
            if a <= z <= b: crown = (G + 1, G + 2, G + 2, G + 2, G + 1)[z - a]
        for x in range(19, 28):
            for y in range(1 if crown is None else crown + 1, G + 5):
                v.set(x, y, z, POLO if y == G + 4 else OCHB)
            if crown is not None:
                for y in range(G, crown + 1): v.set(x, y, z, AIR)
        for a, b in spans:
            if z in (a, b):
                for x in (19, 27): v.set(x, crown + 1, z, stair(M + 'smooth_sandstone', 'north' if z == a else 'south', 'top'))
    # the ramps up to the deck
    for i in range(4):
        for x in range(19, 28):
            for z, f in ((43 + i, 'south'), (71 - i, 'north')):
                for y in range(G + 1, G + 1 + i): v.set(x, y, z, OCHB)
                v.set(x, G + 1 + i, z, stair(M + 'smooth_sandstone', f))
    for z in range(43, 72):
        h = G + 1 + min(z - 43, 71 - z, 4)
        for x in (19, 27):
            if 47 <= z <= 67: v.set(x, h, z, OCHB)
            v.set(x, h + 1, z, M + 'sandstone_wall')
            if z in (47, 53, 60, 67):
                v.set(x, h + 1, z, OCHB); v.set(x, h + 2, z, GLOBE)
    # piers with their cutwaters
    for z in (53, 54, 60, 61):
        for x in (18, 28):
            for y in range(1, G + 2): v.set(x, y, z, SCOR)
            v.set(x, G + 2, z, slab(SCOR))
    # the square: three tiers of seats on the north, west and east
    for i in range(3):
        for k in range(4 + 2 * i, 43 - 2 * i):
            v.set(k, G + 3 - i, 1 + 2 * i, stair(M + 'smooth_sandstone', 'north'))
            v.set(k, G + 3 - i, 2 + 2 * i, AIR)
            for y in range(G + 1, G + 3 - i): v.set(k, y, 1 + 2 * i, OCHB); v.set(k, y, 2 + 2 * i, OCHB)
        for z in range(1 + 2 * i, 35):
            for x, f in ((1 + 2 * i, 'west'), (45 - 2 * i, 'east')):
                for y in range(G + 1, G + 3 - i): v.set(x, y, z, OCHB)
                v.set(x, G + 3 - i, z, stair(M + 'smooth_sandstone', f))
                x2 = x + (1 if f == 'west' else -1)
                for y in range(G + 1, G + 3 - i): v.set(x2, y, z, OCHB)
    for x in range(0, 47):
        for y in range(G + 1, G + 6): v.set(x, y, 0, OCHB if y < G + 5 else M + 'sandstone_wall')
    for z in range(0, 36):
        for x in (0, 46):
            for y in range(G + 1, G + 6): v.set(x, y, z, OCHB if y < G + 5 else M + 'sandstone_wall')
            if z % 7 == 3:
                for y in range(G + 1, G + 8): v.set(x, y, z, PILO)
                v.set(x, G + 8, z, GLOBE)
    # two battered pylons at the head of the bridge road
    for cx in (13, 33):
        for y in range(G + 1, G + 16):
            r = 3 if y <= G + 4 else 2 if y <= G + 10 else 1
            for x in range(cx - r, cx + r + 1):
                for z in range(38 - r, 38 + r + 1):
                    v.set(x, y, z, SCOR if y in (G + 4, G + 10, G + 15) else PILO if abs(x - cx) == r and abs(z - 38) == r else OCHB)
        v.set(cx, G + 16, 38, M + 'waxed_oxidized_copper'); v.set(cx, G + 17, 38, GLOBE)
        v.banner(cx, G + 1, 42, 'atreides', 0)
    # the podium of the audiences, four courses drawing in, one broad stair to the south between two cheeks
    for i in range(4):
        for x in range(16 + i, 31 - i):
            for z in range(7, 14):
                v.set(x, G + 1 + i, z, SCOR if i == 3 and (x in (19, 27) or z in (7, 13)) and not 21 <= x <= 25 else POLO)
    for i in range(4):
        z = 17 - i
        for x in range(20, 27):
            for y in range(G + 1, G + 1 + i): v.set(x, y, z, OCHB)
            v.set(x, G + 1 + i, z, OCHB if x in (20, 26) else stair(M + 'smooth_sandstone', 'north'))
    for z in range(18, 34):
        for x in (20, 26): v.set(x, G, z, SCOR)
    for x in (12, 16, 30, 34):
        for z in (16, 22, 28):
            for y in range(G + 1, G + 5): v.set(x, y, z, M + 'spruce_fence')
            v.banner(x, G + 5, z, 'atreides', 8)
    for x, z in ((10, 12), (36, 12), (10, 33), (36, 33), (16, 34), (30, 34), (16, 74), (30, 74)):
        v.set(x, G + 1, z, OCHB); v.set(x, G + 2, z, BARS); v.set(x, G + 3, z, GLOBE)
    v.mark(23, G + 1, 20, 'wpl_onn_seen')
    v.mark(23, G + 5, 10, 'wpl_usher')
    v.mark(15, G + 1, 30, 'wpl_drummer')
    v.mark(31, G + 1, 74, 'wpl_ringer')
    v.mark(35, G + 1, 46, 'wpl_cistern')
    return v


# ---------- the post of the Desert Watch ----------
def watch():
    v = V()
    G, P = 2, 9                              # ground, platform
    cx, cz = 13, 13
    for x in range(26):
        for z in range(26):
            if math.hypot(x - cx, z - cz) <= 12.5:
                v.set(x, G, z, C + 'cut_dripstone' if (x * 3 + z * 5) % 7 else C + 'cut_dripstone_bricks')
                for y in range(G + 1, G + 6): v.set(x, y, z, AIR)
    hexa = lambda x, z, r: abs(z - cz) <= r * .87 + .01 and abs(x - cx) + abs(z - cz) * .58 <= r + .01
    edge = lambda x, z, r: hexa(x, z, r) and not all(hexa(x + a, z + b, r) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))
    legs = ((-6, 0), (6, 0), (-3, -5), (3, -5), (-3, 5), (3, 5))
    for a, b in legs:
        for y in range(0, P): v.set(cx + a, y, cz + b, PILO)
        v.set(cx + a, G + 1, cz + b, C + 'andesite_casing')
    for y in (G + 4,):
        for x in range(cx - 2, cx + 3):
            for b in (-5, 5): v.set(x, y, cz + b, M + 'spruce_fence')
    for x in range(26):
        for z in range(26):
            if hexa(x, z, 8):
                v.set(x, P, z, M + 'smooth_sandstone')
                for y in range(P + 1, P + 5): v.set(x, y, z, AIR)
                if edge(x, z, 8): v.set(x, P + 1, z, M + 'spruce_fence')
            if hexa(x, z, 5):
                if edge(x, z, 5):
                    post = (abs(x - cx), abs(z - cz)) in ((5, 0), (3, 4), (2, 4))
                    for y in range(P + 1, P + 5):
                        v.set(x, y, z, PILO if post else GLASS if y in (P + 2, P + 3) else POLO if y == P + 1 else OCHB)
    # the roof overhangs the gallery round the cabin
    for x in range(26):
        for z in range(26):
            if hexa(x, z, 7.4): v.set(x, P + 5, z, slab(M + 'smooth_sandstone'))
            if hexa(x, z, 4.5): v.set(x, P + 6, z, GLASS if (x == cx or abs(abs(x - cx) - abs(z - cz)) == 0) and (x, z) != (cx, cz) else C + 'cut_dripstone')
            if hexa(x, z, 2): v.set(x, P + 7, z, slab(M + 'smooth_sandstone'))
    for x, z in ((cx, cz), (cx - 1, cz), (cx + 1, cz)): v.set(x, P + 5, z, AIR)
    v.set(cx, P + 7, cz, GLOBE)
    # a door to the south of the cabin
    for y in (P + 1, P + 2): v.set(cx, y, cz + 4, AIR); v.set(cx, y, cz + 5, AIR)
    door(v, cx, P + 1, cz + 4, 'north', D + 'industrial_iron_door')
    # the ladder, on its own post, through the floor of the gallery
    for y in range(G + 1, P + 1):
        v.set(cx, y, cz + 5, PILO)
        v.set(cx, y, cz + 6, ladder('south'))
    v.set(cx, P + 1, cz + 6, AIR)
    for x in (cx - 1, cx + 1): v.set(x, P + 1, cz + 6, M + 'spruce_fence')
    v.set(cx, P + 1, cz + 7, M + 'spruce_fence')
    # the cabin: the desk, the logs, a bunk
    v.set(cx - 3, P + 1, cz, M + 'lectern[facing=east,has_book=false,powered=false]')
    v.set(cx + 3, P + 1, cz, M + 'cartography_table')
    bed(v, cx - 2, P + 1, cz - 2, 'east', 'brown')
    v.chest(cx + 2, P + 1, cz - 2, 'south', 'wpl_watch')
    for y in (P + 1, P + 2, P + 3, P + 4, P + 5): v.set(cx, y, cz, PILO)
    for a, b in ((2, 2), (-2, 2), (2, -2), (-2, -2)): v.set(cx + a, P + 4, cz + b, GLOBE)
    v.banner(cx, P + 1, cz - 3, 'atreides', 0)
    # the mast, footed in the ground, with its cups, and its stays
    mx, mz = 4, 8
    for x in range(mx - 1, mx + 2):
        for z in range(mz - 1, mz + 2): v.set(x, G, z, PDEEP); v.set(x, 0, z, PDEEP); v.set(x, 1, z, PDEEP)
    for y in range(G + 1, 20): v.set(mx, y, mz, GIRDER + '[axis=y,bottom=false,top=false,x=false,z=false,waterlogged=false]')
    for a, b, f in ((1, 0, 'east'), (-1, 0, 'west'), (0, 1, 'south'), (0, -1, 'north')):
        v.set(mx + a, 19, mz + b, BARS)
        v.set(mx + 2 * a, 19, mz + 2 * b, M + 'cauldron')
        v.set(mx + a, G + 1, mz + b, slab(PDEEP))
    v.set(mx, 20, mz, M + 'lightning_rod[facing=up,powered=false,waterlogged=false]')
    # rain gauges and sand stakes
    for x, z in ((20, 7), (22, 12), (19, 19)):
        v.set(x, G + 1, z, M + 'spruce_fence'); v.set(x, G + 2, z, M + 'cauldron')
    for i in range(6):
        x, z = 3 + i * 3, 23 - (i % 2)
        if math.hypot(x - cx, z - cz) <= 12.5:
            v.set(x, G + 1, z, M + 'spruce_fence'); v.set(x, G + 2, z, M + 'spruce_fence'); v.set(x, G + 3, z, M + ('red_carpet' if i % 2 else 'white_carpet'))
    for x, z in ((10, 18), (16, 18)): v.set(x, G + 1, z, C + 'andesite_casing'); v.set(x, G + 2, z, GLOBE)
    v.mark(13, G + 1, 19, 'wpl_watch_seen')
    v.mark(cx - 2, P + 1, cz + 1, 'wpl_skywatcher')
    v.mark(18, G + 1, 17, 'wpl_signaller')
    return v


# ---------- the no-chamber ----------
def chamber():
    v = V()
    G = 12                                   # the ground; all of the hidden rooms lie under it
    cx = 10
    def shell(lo, hi, y0, y1, wall, inside):
        for x in range(lo, hi + 1):
            for z in range(lo, hi + 1):
                for y in range(y0, y1 + 1):
                    edge = x in (lo, hi) or z in (lo, hi) or y in (y0, y1)
                    v.set(x, y, z, wall(x, y, z) if edge else inside)
    shell(1, 19, 0, 7, lambda x, y, z: IRON if (x in (1, 19) and z % 4 == 1) or (z in (1, 19) and x % 4 == 1) else DEEP, AIR)
    shell(3, 17, 1, 6, lambda x, y, z: COP if y in (1, 6) or (x + z) % 3 == 0 else D + 'industrial_iron_mesh_fence', AIR)
    shell(5, 15, 1, 5, lambda x, y, z: PILO if (x + z) % 4 == 0 and y not in (1, 5) else POLO, AIR)
    # the shaft from the dry cistern into the outer gap, at the north
    for y in range(8, G + 1):
        for x in (cx - 1, cx, cx + 1):
            for z in (1, 2, 3): v.set(x, y, z, OCHB)
    for y in range(2, G + 1):
        v.set(cx, y, 1, DEEP if y < 8 else OCHB)
        v.set(cx, y, 2, ladder('south'))
    v.set(cx, G, 2, M + 'spruce_trapdoor[facing=south,half=top,open=false,powered=false,waterlogged=false]')
    # the lock: a door in each shell, on the way in
    for z in (3, 5):
        door(v, cx, 2, z, 'south')
        for x in (cx - 1, cx + 1): v.set(x, 2, z, IRON); v.set(x, 3, z, IRON)
        v.set(cx, 4, z, IRON)
        for x, f in ((cx - 1, 'west'), (cx + 1, 'east')): v.set(x, 4, z, stair(M + 'smooth_sandstone', f)); v.set(x, 3, z, POLO)
    # light
    for x, z in ((2, 2), (18, 2), (2, 18), (18, 18), (10, 18), (2, 10), (18, 10)): v.set(x, 5, z, GLOBE)
    for x, z in ((4, 4), (16, 4), (4, 16), (16, 16)): v.set(x, 4, z, GLOBE)
    for x, z in ((8, 8), (12, 8), (8, 12), (12, 12)): v.set(x, 5, z, GLOBE)
    # the white room: the archive, the bunks, the stores
    for z in range(8, 13):
        for y in (2, 3): v.set(6, y, z, M + 'bookshelf')
    v.set(8, 2, 10, M + 'lectern[facing=east,has_book=false,powered=false]')
    for z in (7, 10, 13): bed(v, 13, 2, z, 'east', 'white')
    for x in (8, 9, 10, 11): v.set(x, 2, 14, M + 'barrel[facing=up,open=false]')
    v.chest(12, 2, 14, 'north', 'wpl_chamber')
    v.mark(10, 2, 10, 'wpl_chamber')
    # above: the sand floor and the curb of a cistern long dry
    for x in range(cx - 3, cx + 4):
        for z in range(0, 6):
            r = max(abs(x - cx), abs(z - 2))
            if (x, z) != (cx, 2): v.set(x, G, z, C + 'cut_dripstone' if r < 3 else C + 'cut_dripstone_bricks')
            v.set(x, G + 1, z, AIR)
            if r == 2 and not (x == cx and z == 4) and (x, z) != (cx + 2, 0): v.set(x, G + 1, z, C + 'cut_ochrum_brick_wall')
    return v


# ---------- the tomb of the skull ----------
def tomb():
    v = V()
    G = 2
    c = 9
    for x in range(19):
        for z in range(19):
            if octagon(x, z, c, c, 9):
                v.set(x, 0, z, SCOR); v.set(x, 1, z, OCHB)
                v.set(x, G, z, SCOR if int(math.hypot(x - c, z - c)) % 3 == 0 else POLO)
                for y in range(G + 1, G + 5): v.set(x, y, z, AIR)
    for y in range(G + 1, G + 5):
        ring(v, c, c, 7, y, SCOR if y == G + 4 else OCHB, inside=AIR)
    for x, z in ((c - 7, c - 3), (c - 7, c + 3), (c + 7, c - 3), (c + 7, c + 3), (c - 3, c - 7), (c + 3, c - 7), (c - 3, c + 7), (c + 3, c + 7)):
        ox, oz = ((1 if x > c else -1), 0) if abs(x - c) == 7 else (0, (1 if z > c else -1))
        for y in range(G, G + 4): v.set(x + ox, y, z + oz, PILO)
        v.set(x + ox, G + 4, z + oz, slab(SCOR))
    # the dome, one regular step for each course
    for i, r in enumerate((7, 6, 5, 4, 3, 2)):
        y = G + 5 + i
        ring(v, c, c, r, y, OCHB if i % 2 == 0 else CUTO, inside=None)
        ring(v, c, c, r - 1, y, OCHB if i % 2 == 0 else CUTO, inside=None) if r > 2 else ring(v, c, c, 2, y, CUTO, inside=CUTO)
        for x in range(c - r + 2, c + r - 1):
            for z in range(c - r + 2, c + r - 1):
                if octagon(x, z, c, c, r - 2): v.b.setdefault((x, y, z), AIR)
    v.set(c, G + 11, c, M + 'waxed_oxidized_copper'); v.set(c, G + 12, c, GLOBE)
    # the entrance, south
    for x in (c - 1, c, c + 1):
        for y in range(G + 1, G + 4): v.set(x, y, c + 7, AIR)
        v.set(x, G + 4, c + 8, slab(SCOR, 'top'))
    for x, f in ((c - 1, 'west'), (c + 1, 'east')): v.set(x, G + 3, c + 7, stair(M + 'smooth_sandstone', f, 'top'))
    for x in (c - 2, c + 2):
        for y in range(G, G + 5): v.set(x, y, c + 8, PILO)
        v.set(x, G + 5, c + 8, GLOBE)
    # the channel round the reliquary: it stops on both sides of the way in
    for x in range(c - 4, c + 5):
        for z in range(c - 4, c + 5):
            d = math.hypot(x - c, z - c)
            if 2.6 <= d <= 4.0 and not (z > c and abs(x - c) <= 1): v.set(x, G, z, WATER)
    # the reliquary: a skull under glass
    for x in range(c - 2, c + 3):
        for z in range(c - 2, c + 3):
            if max(abs(x - c), abs(z - c)) == 2 and abs(x - c) + abs(z - c) < 4:
                v.set(x, G + 1, z, stair(M + 'smooth_sandstone', 'east' if x < c - 1 else 'west' if x > c + 1 else 'south' if z < c else 'north'))
    for k, y in ((-4, 1), (-4, 2), (-4, 3), (-3, 4), (-2, 5), (-1, 5), (0, 5), (1, 5), (2, 5), (3, 4), (4, 3), (4, 2), (4, 1)):
        v.set(c + k, G + y, c - 6, M + 'ochre_froglight[axis=y]')
    for k, h in ((-2, 2), (-1, 3), (0, 4), (1, 3), (2, 2)):
        for y in range(G + 1, G + 1 + h): v.set(c + k, y, c - 6, CUP)
    v.set(c, G + 1, c, PILO)
    v.set(c, G + 2, c, M + 'skeleton_skull[rotation=0,powered=false]')
    for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        v.set(c + a, G + 2, c + b, GLASS); v.set(c + a, G + 1, c + b, slab(SCOR, 'top'))
    v.set(c, G + 3, c, GLASS)
    for x, z in ((c - 5, c - 3), (c + 5, c - 3), (c - 5, c + 3), (c + 5, c + 3), (c - 3, c - 5), (c + 3, c - 5)):
        v.set(x, G + 1, z, OCHB); v.set(x, G + 2, z, M + 'lantern[hanging=false,waterlogged=false]')
    v.banner(c - 5, G + 1, c - 2, 'atreides', 0)
    v.mark(c, G + 1, c + 5, 'wpl_tomb_seen', 'wpl_clue')
    v.mark(c - 4, G + 1, c + 4, 'wpl_usher')
    return v


BUILDERS = {'wpl_gammu_keep': gammu, 'wpl_onn_square': onn, 'wpl_desert_watch': watch, 'wpl_no_chamber': chamber, 'wpl_skull_tomb': tomb}


def build(out, names=None):
    structlib.OUT = out
    for name in names or BUILDERS:
        v = BUILDERS[name]()
        v.b.setdefault((0, 0, 0), M + 'structure_void')   # so that x and z count from 0 too
        low = [min(k[i] for k in v.b) for i in range(3)]
        assert low == [0, 0, 0], (name, low)     # the spots and the worldgen count from 0
        v.save(name)
        f = nbtlib.load(f'{out}/{name}.nbt')                        # V.save tags every marker dune_spawn and
        for e in f['entities']:                                     # dune_camps.js kills the ones it does not know
            e['nbt']['Tags'] = nbtlib.List[nbtlib.String]([t for t in e['nbt']['Tags'] if t != 'dune_spawn'] + [nbtlib.String('wpl')])
        f.save()


if __name__ == '__main__':
    build(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'server', 'kubejs', 'data', 'dune', 'structure'))
