"""The Harkonnen crushers (files `crusher.nbt` and `crusher_module.nbt`): small military vessels locked together and made
to fall on an enemy position. No film shows one; the heavy, ribbed Harkonnen hulls of the films give the look. One module
is a squat black hull on eight teeth with a ramp, a troop bay and a command loft; four of them, mirrored round a core and
held by claws, make the crusher. Module 15 x 15, 13 high; assembled 33 x 33, 17 high.
Usage: python -X utf8 tools/place_crushers.py [outdir]
x east, z south; the outer corner of a module is at (0, 0). Template layer 0 is the first block above the ground."""
from voxkit import V
from filmlib import *

BELLY, RIB, TIP = C + 'polished_cut_scorchia', C + 'cut_scorchia_bricks', C + 'polished_cut_scoria'
TRIM, SEAT = MC + 'red_nether_bricks', C + 'red_seat'
CLAW = C + 'piston_extension_pole[facing=south,waterlogged=false]'


def inset(y):
    """How far the outer faces stand back at height y: a bulge in the middle, a long slope to the top."""
    return {2: 1, 7: 1, 8: 2, 9: 3, 10: 4, 11: 4, 12: 5}.get(y, 0)


def solid(x, y, z):
    i = inset(y)
    return 2 <= y <= 12 and i <= x <= (13 if y == 12 else 14) and i <= z <= (13 if y == 12 else 14) and x + z >= i + 5


def skin(x, y, z):
    if y == 6 and any(not solid(x + i, y, z + k) for i, k in ((-1, 0), (0, -1))): return TRIM
    if x % 4 == 2 or z % 4 == 2: return RIB
    if y <= 5: return BELLY
    return SHEET if y < 11 else IRON


def module():
    v = V()
    for y in range(2, 13):
        for x in range(15):
            for z in range(15):
                if solid(x, y, z): v.set(x, y, z, skin(x, y, z))
    for tx in (0, 6, 12):
        for tz in (0, 6, 12):
            if tx == tz == 6: continue
            box(v, tx, tx + 2, 1, 1, tz, tz + 2, RIB)
            box(v, tx, tx + 2, 0, 0, tz, tz + 2, TIP)
    for x, z in ((3, 9), (9, 3), (9, 9)): v.put(x, 1, z, lamp('down'))       # work lights under the belly
    # the troop bay: deck y 2, air y 3..7
    box(v, 3, 12, 2, 2, 4, 12, IRON)
    box(v, 3, 12, 3, 7, 4, 12, AIR)
    for x in range(3, 13): v.set(x, 2, 8, TIP)
    # the loft: floor y 8, air y 9..10
    box(v, 3, 12, 8, 8, 4, 12, IRON)
    box(v, 5, 11, 9, 10, 5, 11, AIR)
    # the ramp in the gap between two teeth, and the double door at its head
    for x in (4, 5):
        for z in range(3):
            for y in range(z): v.set(x, y, z, BELLY)
            v.set(x, z, z, stair(RIB[:-1], 'south'))
            box(v, x, x, z + 1, z + 3, z, z, AIR)
        v.set(x, 2, 3, IRON)
        door(v, x, 3, 3, 'south', 'right' if x == 4 else 'left')
        v.set(x, 5, 3, TRIM)
    v.put(3, 1, 0, lamp('east'))
    for x in (3, 6):
        for y in (3, 4): v.set(x, y, 3, RIB)
    # ladder up to the loft, on a post
    box(v, 12, 12, 3, 7, 11, 11, IRON)
    for y in range(3, 9): v.set(11, y, 11, ladder('west'))
    # bay: benches of red seats, stores, the chest of the troop
    for z in range(5, 12):
        v.set(3, 3, z, SEAT)
    for z in (5, 6, 7): v.set(12, 3, z, SEAT)
    for x in (5, 6, 7, 8): v.set(x, 3, 12, VAULT if x % 2 else BARREL)
    v.set(7, 4, 12, BARREL)
    v.chest(9, 3, 12, 'north', 'harkonnen'); v.chest(12, 3, 9, 'west', 'harkonnen')
    for z in (6, 10):
        v.set(3, 5, z, lamp('east', 'red')); v.set(12, 5, z, lamp('west', 'red'))
    v.set(7, 7, 8, GLOBE)
    # loft: the drop controls
    for x in (6, 7, 8):
        v.set(x, 9, 5, C + 'andesite_casing')
        v.set(x, 10, 5, C + 'display_board[down=false,facing=south,up=false,waterlogged=false]')
    v.set(7, 9, 6, SEAT)
    v.chest(5, 9, 8, 'east', 'harkonnen_capitaine')
    v.set(8, 10, 8, GLOBE)
    return v


def crusher_module():
    return module()


def crusher():
    v = module()
    one = dict(v.b); nbt = dict(v.nbt)
    for fx, fz in ((True, False), (False, True), (True, True)):
        for (x, y, z), st in one.items():
            k = (32 - x if fx else x, y, 32 - z if fz else z)
            if fx and st != AIR: st = mirror(st, 'x')
            if fz and st != AIR: st = mirror(st, 'z')
            v.b[k] = st
        for (x, y, z), t in nbt.items():
            v.nbt[(32 - x if fx else x, y, 32 - z if fz else z)] = t
    # the core that holds the four, and the claws across the slots
    box(v, 15, 17, 2, 14, 15, 17, IRON)
    for y in (6, 10): box(v, 15, 17, y, y, 15, 17, TRIM)
    box(v, 16, 16, 15, 16, 16, 16, C + 'metal_girder[bottom=true,top=true,x=false,z=false]')
    for x, z in ((15, 15), (17, 15), (15, 17), (17, 17)): v.set(x, 15, z, TIP)
    for y in (6, 10):                                        # the arms of the core: without them it would hang in the air
        for x in (14, 18):
            for z in (15, 17): v.set(x, y, z, IRON)
    for y in (6, 10):
        for a in (6, 11):
            for b in (a, 32 - a):
                for g in (15, 16, 17):
                    v.set(b, y, g, CLAW)
                    v.set(g, y, b, C + 'piston_extension_pole[facing=east,waterlogged=false]')
    return v


if __name__ == '__main__':
    write({'crusher': crusher, 'crusher_module': crusher_module})
