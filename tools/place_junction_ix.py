"""Two more places of the books, on Kaitain (files `bks_junction.nbt`, `bks_ix.nbt`). Junction: the Guild's landing
world, later the court of the Honored Matres: a landing field with a grounded lighter and an honour avenue, a round
repair bay with its arms, the memorial field of the Navigators, the seat tower (vault, hall, maps, the web, balcony).
Ix: a buried workshop: the winding stair, the assembly nave with its press and catwalks, the glazed office, the store,
the gear room and the no-chamber behind two doors. No film shows either: the films give the look (bare dark slabs,
ribbed halls, girders). x east, z south; the fronts look south. Usage: python -X utf8 tools/place_junction_ix.py [outdir]"""
import math
from voxkit import V
from filmlib import *
from place_tabr import rnd, smooth
from place_booksites import apron, mark, unsweep, settle

SC, SCP = C + 'cut_scorchia_bricks', C + 'polished_cut_scorchia'
TUFF, PTUFF = C + 'cut_tuff_bricks', C + 'polished_cut_tuff'
SHINGLE, GLASS = C + 'copper_shingles', C + 'framed_glass'
IRON, ANDE, BRASS = C + 'industrial_iron_block', C + 'andesite_casing', C + 'brass_casing'
SHEET, BARS, CATWALK = CD + 'industrial_iron_sheet_metal', CD + 'industrial_iron_bars', CD + 'industrial_iron_catwalk'
GIRDER = C + 'metal_girder[axis=%s,bottom=false,top=false,waterlogged=false,x=%s,z=%s]'
POST = GIRDER % ('y', 'false', 'false')
BEAMX, BEAMZ = GIRDER % ('x', 'true', 'false'), GIRDER % ('z', 'false', 'true')
STEP = SC[:-1] + '_stairs[facing=%s,half=%s,shape=straight,waterlogged=false]'          # cut_scorchia_brick_stairs
TSTEP = TUFF[:-1] + '_stairs[facing=%s,half=%s,shape=straight,waterlogged=false]'
HALF = SC[:-1] + '_slab[type=%s,waterlogged=false]'
LAMP = MC + 'soul_lantern[hanging=%s,waterlogged=false]'
LECTERN = MC + 'lectern[facing=%s,has_book=false,powered=false]'
WEB, CHAIN = MC + 'cobweb', MC + 'chain[axis=%s,waterlogged=false]'
DOOR = MC + 'iron_door[facing=%s,half=%s,hinge=left,open=false,powered=false]'
BUTTON = MC + 'polished_blackstone_button[face=wall,facing=%s,powered=false]'


def stone(x, y, z):
    """The bedrock of Kaitain under the paving: level beds, no speckle."""
    k = (y + int(3 * smooth(x, z, 11, 511))) % 9
    return MC + ('andesite' if k in (2, 3) else 'tuff' if k == 6 else 'stone')


def box_air(v, x1, x2, y1, y2, z1, z2): box(v, x1, x2, y1, y2, z1, z2, AIR)


# ---------------------------------------------------------------- Junction
F = 7                                                            # the paving: seven layers under it, the vault in them


def paving(v):
    """A field of slabs that breaks up at its rim, with its painted lines."""
    for x in range(56):
        for z in range(56):
            corner = 16 - (min(x, 55 - x) + min(z, 55 - z))
            d = min(x, 55 - x, z, 55 - z) + 9 * smooth(x, z, 7, 521) - 5.2 - max(0, corner) * .5
            if d < -0.4: continue
            for y in range(F): v.set(x, y, z, stone(x, y, z))
            top = TUFF
            if x % 8 == 0 or z % 8 == 0: top = SC
            if d < 1.6: top = MC + 'gravel' if rnd('edge', x, z) > .55 else MC + 'andesite'
            v.set(x, F, z, top)
            if d >= 1.6: box_air(v, x, x, F + 1, F + 4, z, z)


def field(v):
    for z in range(18, 54):                                       # the honour avenue up to the tower
        for x in (14, 15, 16, 17, 18): v.set(x, F, z, SCP if x in (14, 18) else PTUFF)
        if z % 6 == 0:
            for x in (13, 19):
                v.set(x, F + 1, z, SC); v.set(x, F + 2, z, POST); v.set(x, F + 3, z, SCP); v.set(x, F + 4, z, LAMP % 'false')
    for a in range(360):                                          # the landing ring under the lighter
        x, z = int(round(6.5 + 6.6 * math.cos(math.radians(a)))), int(round(38 + 11.5 * math.sin(math.radians(a))))
        if v.b.get((x, F, z)) is not None: v.set(x, F, z, SCP)
    for z in range(29, 48):                                       # the lighter: a ribbed spindle on four legs
        r = 3.3 * math.sqrt(max(0, 1 - ((z - 38) / 10.0) ** 2)) + .2
        for x in range(2, 12):
            for y in range(F + 3, F + 11):
                q = math.hypot(x - 6.5, y - (F + 6.5))
                if q > r: continue
                v.set(x, y, z, SCP if (z - 38) % 4 == 0 else SHINGLE if y > F + 7 else SHEET)
    for x, z in ((4, 33), (9, 33), (4, 43), (9, 43)):
        for y in range(F + 1, F + 7):
            if v.b.get((x, y, z)) in (None, AIR): v.set(x, y, z, POST)
        for dx, dz in ((0, -1), (0, 1)):
            v.set(x + dx, F + 1, z + dz, HALF % 'bottom')
    for x in (6, 7): v.set(x, F + 6, 47, GLASS)
    for i, (x, z) in enumerate(((23, 44), (26, 44), (29, 44), (23, 48), (26, 48), (29, 48), (23, 52), (26, 52))):   # cargo in rows
        for dx in (0, 1):
            for dz in (0, 1):
                v.set(x + dx, F + 1, z + dz, BARREL if (i + dx + dz) % 3 == 0 else SHEET if i % 2 else ANDE)
        if rnd('pile', i) > .45: v.set(x, F + 2, z, BARREL); v.set(x + 1, F + 2, z, ANDE)


BX, BZ = 42, 36


def bay(v):
    """The round repair bay: a stepped wall open to the sky, a catwalk at half height, four arms holding a hull."""
    for x in range(BX - 12, BX + 13):
        for z in range(BZ - 12, BZ + 13):
            r = math.hypot(x - BX, z - BZ)
            if r > 11.2: continue
            v.set(x, F, z, SCP if 5.5 < r <= 6.5 else SC if r > 9.4 else PTUFF)
            box_air(v, x, x, F + 1, F + 14, z, z)
            if r <= 9.4: continue
            ang = math.degrees(math.atan2(z - BZ, x - BX)) % 360
            if 150 < ang < 195: continue                          # the mouth, towards the avenue
            rib = int(ang) % 45 < 9
            top = F + (14 if rib else 10 if r > 10.2 else 8)
            for y in range(F + 1, top + 1):
                v.set(x, y, z, SCP if rib else SHINGLE if y in (F + 4, F + 9) else SC)
            if rib and r <= 10.2: v.set(x, top + 1, z, HALF % 'bottom')
    for x in range(BX - 10, BX + 11):                             # the catwalk, six above the floor
        for z in range(BZ - 10, BZ + 11):
            r = math.hypot(x - BX, z - BZ)
            ang = math.degrees(math.atan2(z - BZ, x - BX)) % 360
            if 7.2 < r <= 9.4 and not 150 < ang < 195:
                v.set(x, F + 6, z, CATWALK)
                if r <= 8.2 and not (z == BZ + 8 and BX - 4 <= x <= BX + 3): v.set(x, F + 7, z, BARS)
    for i in range(6):                                            # the stair up to it, along the south side
        x, z = BX - 4 + i, BZ + 7
        for y in range(F + 1, F + 1 + i): v.set(x, y, z, SC)
        v.set(x, F + 1 + i, z, STEP % ('east', 'bottom'))
        box_air(v, x, x, F + 2 + i, F + 5 + i, z, z)
    box_air(v, BX + 1, BX + 2, F + 7, F + 9, BZ + 7, BZ + 8)
    for x in (BX + 2, BX + 3): v.set(x, F + 6, BZ + 7, CATWALK); box_air(v, x, x, F + 7, F + 9, BZ + 7, BZ + 7)
    for dx, dz, beam in ((-1, 0, BEAMX), (1, 0, BEAMX), (0, -1, BEAMZ), (0, 1, BEAMZ)):   # the arms
        for n in range(3, 11):
            if (dx, n < 8) == (-1, True) or (dx != -1):
                v.set(BX + dx * n, F + 11, BZ + dz * n, beam)
        for n in range(8, 11): v.set(BX + dx * n, F + 11, BZ + dz * n, beam)
        for y in range(F + 8, F + 11): v.set(BX + dx * 3, y, BZ + dz * 3, CHAIN % 'y')
    for x in range(BX - 4, BX + 5):                               # the hull plate being mended, resting on trestles
        for z in range(BZ - 2, BZ + 3):
            if abs(x - BX) + abs(z - BZ) > 5: continue
            v.set(x, F + 3, z, SHEET if (x + z) % 4 else SHINGLE)
            if abs(x - BX) < 3 and abs(z - BZ) < 2: v.set(x, F + 4, z, SHEET)
    for x in (BX - 3, BX + 3):
        for z in (BZ - 1, BZ + 1):
            for y in (F + 1, F + 2): v.set(x, y, z, POST)
    for x, z in ((BX - 3, BZ - 5), (BX + 4, BZ - 4), (BX + 5, BZ + 3)):
        v.set(x, F + 1, z, C + 'depot'); v.set(x + 1, F + 1, z, ANDE); v.set(x + 1, F + 2, z, LAMP % 'false')


def memorial(v):
    """The field of the Navigators: rows of upright stones on bare gravel, a reading stand at the middle."""
    for x in range(30, 51):
        for z in range(1, 18):
            if v.b.get((x, F, z)) is None: continue
            v.set(x, F, z, MC + 'gravel' if rnd('mem', x, z) > .4 else MC + 'andesite')
            box_air(v, x, x, F + 1, F + 4, z, z)
    for x in range(31, 51, 3):
        for z in range(3, 16, 3):
            if 39 <= x <= 41 or v.b.get((x, F, z)) is None: continue
            h = 3 if rnd('stele', x, z) > .8 else 2
            for y in range(F + 1, F + h): v.set(x, y, z, SCP)
            v.set(x, F + h, z, HALF % 'bottom')
    for z in range(1, 18): v.set(40, F, z, PTUFF)
    for x in (39, 40, 41): v.set(x, F + 1, 3, SC)
    v.set(40, F + 2, 3, LECTERN % 'south')
    for x in (39, 41): v.set(x, F + 2, 3, LAMP % 'false')


def stair(v, cells, y0, face, solid):
    """One step a column, rising one: nothing to jump, and head room cut above."""
    for i, (x, z) in enumerate(cells):
        for y in range(y0, y0 + i): v.set(x, y, z, solid)
        v.set(x, y0 + i, z, STEP % (face, 'bottom'))
        box_air(v, x, x, y0 + i + 1, y0 + i + 4, z, z)


def tower(v):
    for x in range(9, 24):                                        # walls, floors, hollow
        for z in range(3, 18):
            wall = x in (9, 23) or z in (3, 17)
            v.set(x, F, z, SCP if wall else PTUFF)
            for y in range(F + 1, F + 21):
                band = y in (F + 7, F + 13, F + 20)
                v.set(x, y, z, (SCP if band else SC) if wall else TUFF if band else AIR)
            v.set(x, F + 21, z, SC if wall else PTUFF)
    for x in range(10, 23):                                       # a hipped roof in two steps, not battlements
        for z in range(4, 17):
            ring = min(x - 10, 22 - x, z - 4, 16 - z)
            face = 'east' if x - 10 == ring else 'west' if 22 - x == ring else 'south' if z - 4 == ring else 'north'
            if ring == 0: v.set(x, F + 22, z, STEP % (face, 'bottom'))
            elif ring < 3: v.set(x, F + 22, z, SC)
            elif ring == 3: v.set(x, F + 22, z, SC); v.set(x, F + 23, z, STEP % (face, 'bottom'))
            else: v.set(x, F + 22, z, SC); v.set(x, F + 23, z, SCP)
    for x in range(9, 24):
        v.put(x, F + 21, 2, STEP % ('south', 'top')); v.put(x, F + 21, 18, STEP % ('north', 'top'))
    for z in range(4, 17):
        v.put(8, F + 21, z, STEP % ('east', 'top')); v.put(24, F + 21, z, STEP % ('west', 'top'))
    for x, z in ((8, 3), (8, 17), (24, 3), (24, 17), (9, 2), (9, 18), (23, 2), (23, 18), (8, 10), (24, 10), (16, 2)):   # piers
        top = F + 22 if (x, z) not in ((8, 10), (24, 10), (16, 2)) else F + 16
        for y in range(F + 1, top + 1): v.set(x, y, z, SCP)
        v.set(x, top + 1, z, HALF % 'bottom')
    for y in (F + 7, F + 13, F + 20):                             # ledges between them
        for x in range(10, 23):
            v.put(x, y, 2, STEP % ('south', 'top')); v.put(x, y, 18, STEP % ('north', 'top'))
        for z in range(4, 17):
            v.put(8, y, z, STEP % ('east', 'top')); v.put(24, y, z, STEP % ('west', 'top'))
    for y1, y2 in ((F + 2, F + 5), (F + 9, F + 11)):              # tall slits
        for x, z in ((9, 7), (9, 13), (23, 7), (23, 13), (13, 3), (19, 3), (12, 17), (20, 17)):
            for y in range(y1, y2 + 1): v.set(x, y, z, GLASS)
    for x in range(12, 21):                                       # the round window of the web, to the south
        for y in range(F + 14, F + 20):
            q = math.hypot(x - 16, (y - (F + 17)) * 1.25)
            if q <= 3: v.set(x, y, 17, GLASS)
            elif q <= 4.3: v.set(x, y, 17, SCP); v.put(x, y, 18, STEP % ('north', 'bottom' if y > F + 17 else 'top'))
    for x in (15, 16, 17):                                        # the door, on the avenue
        for y in range(F + 1, F + 5): v.set(x, y, 17, AIR); v.put(x, y, 18, AIR)
        v.set(x, F, 18, PTUFF)
        v.set(x, F + 5, 18, STEP % ('north', 'top'))
    for x in (14, 18):
        for y in range(F + 1, F + 6): v.set(x, y, 18, SCP)
    # hall: two rows of columns and the dais
    for x in (12, 20):
        for z in (7, 10, 13):
            for y in range(F + 1, F + 7): v.set(x, y, z, SCP)
            v.set(x, F + 6, z - 1, STEP % ('south', 'top')); v.set(x, F + 6, z + 1, STEP % ('north', 'top'))
    for x in range(13, 20):
        v.set(x, F + 1, 4, SC); v.set(x, F + 1, 5, HALF % 'bottom')
    v.set(16, F + 2, 4, STEP % ('north', 'bottom'))
    for x, z in ((13, 4), (19, 4)): v.set(x, F + 2, z, LAMP % 'false')
    for x, z in ((14, 8), (18, 8), (14, 14), (18, 14)): v.set(x, F + 6, z, LAMP % 'true')
    for z in range(6, 17):
        v.set(16, F, z, SCP)
    # the stairs: hall to maps on the east wall, maps to web on the west, web to the balcony on the east
    stair(v, [(22, 15 - i) for i in range(7)], F + 1, 'north', SC)
    v.set(22, F + 8, 8, AIR)
    stair(v, [(10, 6 + i) for i in range(6)], F + 8, 'south', SC)
    stair(v, [(22, 15 - i) for i in range(7)], F + 14, 'north', SC)
    # the bank vault under the hall: down the west side of the hall
    for x in range(12, 21):
        for z in range(6, 15):
            for y in range(F - 5, F): v.set(x, y, z, IRON if x in (12, 20) or z in (6, 14) or y == F - 5 else AIR)
    for i in range(6):
        z, y = 15 - i, F - i
        for yy in range(F - 5, y): v.set(11, yy, z, SC)
        v.set(11, y, z, STEP % ('south', 'bottom'))
        box_air(v, 11, 11, y + 1, y + 3, z, z)
    for z in (9, 10):
        v.set(11, F - 5, z, SC)
        for y in range(F - 4, F - 1): v.set(12, y, z, AIR)
    box_air(v, 11, 11, F - 4, F - 2, 9, 10)
    for y in range(F - 4, F - 1):
        for z in (8, 12): v.set(17, y, z, BARS)
        for z in range(9, 12): v.set(17, y, z, BARS if z != 10 or y == F - 2 else AIR)
    v.chest(19, F - 4, 9, 'west', 'bks_junction'); v.chest(19, F - 4, 11, 'west', 'bks_junction')
    for z in (7, 13):
        for x in (15, 17, 19): v.set(x, F - 4, z, BARREL)
    v.set(15, F - 2, 10, LAMP % 'true')
    # maps: the table of the worlds, shelves, a reading stand
    for x in range(14, 19):
        for z in range(8, 13):
            v.set(x, F + 8, z, SCP)
            v.set(x, F + 9, z, CARPET[(x * 2 + z * 3) % 4])
    for x in (12, 13, 19, 20):
        for y in (F + 8, F + 9, F + 10): v.set(x, y, 4, MC + 'bookshelf')
    v.set(16, F + 8, 5, LECTERN % 'south')
    for x, z in ((12, 14), (20, 14), (16, 10)): v.set(x, F + 12, z, LAMP % 'true')
    # the web: threads of chain from the middle, cobweb in the corners, two cages left open and empty
    for n in range(1, 7):
        for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            v.set(16 + dx * n, F + 19, 10 + dz * n, CHAIN % ('x' if dx else 'z'))
        for dx, dz in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
            if n in (2, 4, 6): v.put(16 + dx * n, F + 19, 10 + dz * n, WEB)
    for x, z in ((10, 4), (22, 4), (10, 16), (11, 4), (22, 5), (10, 15)):
        for y in (F + 19, F + 18): v.put(x, y, z, WEB)
    for x in range(13, 20):
        v.set(x, F + 14, 4, SC)
    v.set(16, F + 15, 4, STEP % ('north', 'bottom'))
    v.set(16, F + 19, 10, SCP); v.set(16, F + 18, 10, LAMP % 'true')
    for cx in (12, 20):
        for dx in (-1, 0, 1):
            for dz in (-1, 0, 1):
                if (dx or dz) and not (dz == 1 and dx == 0):
                    for y in (F + 14, F + 15, F + 16): v.set(cx + dx, y, 7 + dz, BARS)
                v.set(cx + dx, F + 17, 7 + dz, SHEET)
    # the balcony over the field, and the crown
    for x in range(12, 21):
        for z in (18, 19, 20):
            v.set(x, F + 13, z, CATWALK if z < 20 or 12 < x < 20 else AIR)
            if z == 20 and 12 < x < 20 or x in (12, 20) and z < 20: v.set(x, F + 14, z, BARS)
    for x in (12, 20):
        for y in range(F + 7, F + 13): v.set(x, y, 18, POST)
    box_air(v, 16, 16, F + 14, F + 16, 17, 17)
    v.set(16, F + 13, 17, SCP)
    for y in range(F + 24, F + 29): v.set(16, y, 10, POST)         # the mast
    v.set(16, F + 29, 10, LAMP % 'false')


def junction():
    v = V()
    paving(v); field(v); bay(v); memorial(v); tower(v)
    mark(v, 16, F + 1, 34, 'bks_heart', 'bks_heart_junction')
    for x, z in ((13, 22), (19, 22), (24, 40)): mark(v, x, F + 1, z, 'bks_veteran')
    mark(v, 15, F + 14, 19, 'bks_signaller')
    mark(v, 15, F - 4, 10, 'bks_weigher')
    mark(v, 40, F + 1, 6, 'bks_memory', 'bks_memory_junction')
    mark(v, 16, F + 14, 12, 'bks_matre')                          # woken only in the era of the Matres
    for x, y, z in ((16, F + 1, 8), (14, F + 8, 14), (18, F + 14, 14)): mark(v, x, y, z, 'bks_matretrooper')
    apron(v, 6, F, lambda x, z: F, 441, stone=stone, soil=MC + 'gravel', patch=MC + 'andesite')
    settle(v)
    return v


CARPET = [MC + c + '_carpet' for c in ('blue', 'cyan', 'light_gray', 'blue')]


# ---------------------------------------------------------------- Ix
def room(v, x1, x2, y1, y2, z1, z2, wall=IRON, floor=PTUFF, ceil=ANDE):
    """An inside x1..x2, y1..y2, z1..z2 in its shell; pilasters of girder every four along the walls."""
    for x in range(x1 - 1, x2 + 2):
        for z in range(z1 - 1, z2 + 2):
            for y in range(y1 - 1, y2 + 2):
                side = x in (x1 - 1, x2 + 1) or z in (z1 - 1, z2 + 1)
                st = floor if y == y1 - 1 else ceil if y == y2 + 1 else (ANDE if y == y1 else wall) if side else AIR
                if side or y in (y1 - 1, y2 + 1) or v.b.get((x, y, z)) is None: v.set(x, y, z, st)
    for x in range(x1, x2 + 1):
        for z in range(z1, z2 + 1):
            along = (x in (x1, x2) and (z - z1) % 4 == 2) or (z in (z1, z2) and (x - x1) % 4 == 2)
            if not along: continue
            for y in range(y1, y2 + 1): v.set(x, y, z, POST)


def door(v, x, y, z, way):
    for yy, half in ((y, 'lower'), (y + 1, 'upper')): v.set(x, yy, z, DOOR % (way, half))
    v.set(x, y + 2, z, IRON)


# the ring of the stair shaft, from the step at the surface down
SHAFT = [(6, z) for z in range(32, 37)] + [(x, 36) for x in (5, 4, 3, 2)] + [(2, z) for z in (35, 34, 33, 32)] + [(x, 32) for x in (3, 4, 5)]
SHAFT_FACE = ['north'] * 5 + ['east'] * 4 + ['south'] * 4 + ['west'] * 3      # each step faces uphill


def shaft(v):
    for x in range(1, 8):
        for z in range(31, 38):
            wall = x in (1, 7) or z in (31, 37)
            for y in range(1, 18):
                v.set(x, y, z, (SHEET if y % 5 == 0 else IRON) if wall else AIR)
            v.set(x, 0, z, PTUFF); v.set(x, 1, z, IRON if wall else PTUFF)
    for i, ((x, z), face) in enumerate(zip(SHAFT, SHAFT_FACE)):
        v.set(x, 17 - i, z, TSTEP % (face, 'bottom'))
    for y in range(2, 18): v.set(4, y, 34, POST)
    for y in (5, 9, 13): v.set(4, y, 33, LAMP % 'false'); v.set(4, y - 1, 33, CATWALK)
    for x in range(0, 9):                                         # the collar at the surface, open where the stair starts
        for z in range(30, 39):
            if 1 < x < 7 and 31 < z < 37: continue
            d = math.hypot(x - 4, z - 34)
            if d > 5.2: continue
            v.set(x, 17, z, SHEET if x in (1, 7) or z in (31, 37) else TUFF if rnd('collar', x, z) > .3 else MC + 'stone')
    v.set(6, 17, 31, TUFF)
    for x, z, h in ((1, 31, 6), (7, 37, 6), (1, 37, 4), (7, 31, 2)):       # what is left of the head frame
        for y in range(18, 18 + h): v.set(x, y, z, POST)
    for x in range(2, 8): v.set(x, 23, 31 + (x - 1), BEAMX if x % 2 else BEAMZ)
    for z in range(32, 37): v.set(1, 22, z, BEAMZ) if z < 35 else None
    v.set(1, 23, 31, LAMP % 'false'); v.set(7, 23, 37, LAMP % 'false')
    for x, z, t in ((0, 33, IRON), (0, 34, SHEET), (8, 35, IRON), (3, 39, SHEET), (4, 30, TUFF)):
        v.set(x, 18, z, t)


def nave(v):
    room(v, 12, 35, 2, 13, 18, 35)
    for x in range(12, 36):                                       # arches: the vault steps down to the long walls
        rib = (x - 12) % 6 == 3
        for z, f, s in ((18, 'north', 1), (35, 'south', -1)):
            v.set(x, 13, z, ANDE); v.set(x, 13, z + s, STEP % (f, 'top') if not rib else IRON); v.set(x, 12, z, STEP % (f, 'top'))
        if rib:
            for z in range(20, 34): v.set(x, 13, z, BEAMZ)
    for x in (17, 30):
        for z in (22, 31):
            for y in range(2, 14): v.set(x, y, z, BRASS if y in (2, 13) else IRON)
            for dx, dz, f in ((1, 0, 'west'), (-1, 0, 'east'), (0, 1, 'north'), (0, -1, 'south')):
                v.set(x + dx, 12, z + dz, STEP % (f, 'top'))
                v.set(x + dx, 2, z + dz, HALF % 'bottom')
    for x in range(12, 36):                                       # the catwalk at six above the floor, and its rail
        for z in range(18, 36):
            edge = min(x - 12, 35 - x, z - 18, 35 - z)
            if edge < 2 and not (v.b.get((x, 7, z)) in (BRASS, IRON)):
                v.set(x, 7, z, CATWALK)
            if edge == 2 and not (15 <= x <= 22 and z >= 32) and v.b.get((x, 7, z)) == AIR:
                v.set(x, 7, z, CATWALK); v.set(x, 8, z, BARS)
    for i in range(6):                                            # the stair up to it, on the south side
        x, z = 16 + i, 33
        for y in range(2, 2 + i): v.set(x, y, z, IRON)
        v.set(x, 2 + i, z, STEP % ('east', 'bottom'))
        box_air(v, x, x, 3 + i, 6 + i, z, z)
    for x in (22, 23): v.set(x, 7, 33, CATWALK); box_air(v, x, x, 8, 10, 33, 33)
    # the great press: a stack of wheels on one shaft, over the assembly quay
    for x in range(21, 28):
        for z in range(24, 30):
            v.set(x, 1, z, SCP)
            if x in (21, 27) and z in (24, 29): v.set(x, 2, z, BRASS); v.set(x, 3, z, LAMP % 'false')
    for x in range(23, 26):
        for z in range(25, 28): v.set(x, 2, z, ANDE)
    v.set(24, 3, 26, C + 'depot')
    v.set(24, 5, 26, C + 'mechanical_press[facing=north]')
    for x in (22, 26):
        for y in range(2, 7): v.set(x, y, 26, POST)
    for x in range(22, 27): v.set(x, 6, 26, BEAMX)
    v.set(24, 6, 26, BRASS)
    for y in range(7, 14): v.set(24, y, 26, C + 'shaft[axis=y,waterlogged=false]')
    for y in (8, 10, 12): v.set(24, y, 26, C + 'large_cogwheel[axis=y,waterlogged=false]')
    for x, z in ((15, 27), (15, 29), (32, 24), (32, 26)):
        v.set(x, 2, z, ANDE); v.set(x, 3, z, C + 'depot')
    for x in range(13, 16):
        v.set(x, 2, 20, BARREL); v.set(x, 3, 20, BARREL if x != 14 else ANDE)
    for x in (32, 33):
        for z in (32, 33): v.set(x, 2, z, SHEET); v.set(x, 3, z, BRASS if x == 32 else SHEET)
    for x in (15, 23, 32):
        for z in (19, 34): v.set(x, 6, z, LAMP % 'true')
    for x, z in ((13, 23), (13, 30), (34, 23), (34, 30), (20, 19), (27, 19), (27, 34)):
        v.set(x, 6, z, LAMP % 'true')
    for x, z in ((20, 22), (27, 22), (20, 31), (27, 31)): v.set(x, 12, z, CHAIN % 'y'); v.set(x, 13, z, BEAMZ); v.set(x, 11, z, LAMP % 'true')


def ix():
    v = V()
    nave(v)
    # the glazed office over the nave, entered from the catwalk
    room(v, 19, 27, 8, 12, 10, 16, wall=IRON, floor=MC + 'polished_blackstone', ceil=BRASS)
    for x in range(22, 27):
        for y in range(9, 12): v.set(x, y, 17, GLASS)
    box_air(v, 20, 20, 8, 9, 17, 17)
    for x in range(22, 27): v.set(x, 8, 15, BRASS); v.set(x, 9, 15, C + 'nixie_tube[face=floor,facing=south,waterlogged=false]')
    v.set(20, 8, 11, LECTERN % 'south'); v.set(26, 8, 11, MC + 'bookshelf'); v.set(25, 8, 11, MC + 'bookshelf')
    v.set(23, 12, 13, LAMP % 'true')
    # the store
    room(v, 27, 37, 2, 6, 6, 14, wall=IRON)
    for x in (28, 29, 34, 35):
        for z in (8, 9, 12):
            v.set(x, 2, z, BARREL); v.set(x, 3, z, ANDE if (x + z) % 3 else BARREL)
    v.chest(36, 2, 7, 'west', 'bks_ix')
    v.set(32, 6, 10, LAMP % 'true')
    room(v, 31, 32, 2, 4, 15, 16, wall=IRON)
    box_air(v, 31, 32, 2, 4, 14, 18)
    # the gear room
    room(v, 2, 10, 2, 8, 17, 25, wall=ANDE, ceil=IRON)
    for x, y, z, a in ((2, 4, 21, 'x'), (2, 6, 19, 'x'), (2, 6, 23, 'x'), (6, 4, 25, 'z'), (4, 6, 25, 'z'), (8, 6, 25, 'z')):
        v.set(x, y, z, C + f'large_cogwheel[axis={a},waterlogged=false]')
    for y in range(2, 9): v.set(6, y, 21, C + 'shaft[axis=y,waterlogged=false]')
    for y in (3, 5, 7): v.set(6, y, 21, C + 'large_cogwheel[axis=y,waterlogged=false]')
    for z in range(18, 25): v.set(9, 8, z, C + 'shaft[axis=z,waterlogged=false]')
    v.set(3, 8, 18, LAMP % 'true'); v.set(3, 8, 24, LAMP % 'true')
    box_air(v, 11, 11, 2, 4, 20, 22)
    # the no-chamber, behind two doors
    room(v, 3, 9, 2, 6, 7, 13, wall=C + 'industrial_iron_block', floor=MC + 'polished_blackstone', ceil=CD + 'industrial_iron_sheet_metal')
    room(v, 5, 7, 2, 3, 15, 15, wall=IRON)
    door(v, 6, 2, 14, 'north'); door(v, 6, 2, 16, 'north')
    v.set(7, 3, 17, BUTTON % 'south'); v.set(7, 3, 15, BUTTON % 'north')
    v.set(7, 3, 13, BUTTON % 'north'); v.set(5, 3, 15, BUTTON % 'south')
    for x in (4, 8):
        for z in (8, 12): v.set(x, 2, z, BRASS); v.set(x, 3, z, LAMP % 'false')
    v.set(6, 2, 8, LECTERN % 'south'); v.chest(5, 2, 8, 'south', 'bks_ix')
    for x in (5, 6, 7): v.set(x, 1, 10, CD + 'industrial_iron_sheet_metal')
    # the way in
    shaft(v)
    room(v, 8, 10, 2, 4, 32, 33, wall=IRON)
    box_air(v, 7, 12, 2, 4, 32, 33)
    mark(v, 24, 2, 32, 'bks_heart', 'bks_heart_ix')
    mark(v, 23, 8, 13, 'bks_tleilaxu'); mark(v, 8, 2, 23, 'bks_tleilaxu'); mark(v, 30, 2, 10, 'bks_weigher')
    mark(v, 20, 8, 12, 'bks_memory', 'bks_memory_ix')
    return v


BUILDS = {'bks_junction': junction, 'bks_ix': ix}

if __name__ == '__main__':
    write(BUILDS)
    for name in BUILDS: unsweep(name)
