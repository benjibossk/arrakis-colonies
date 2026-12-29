"""The no-ship (file `no_ship.nbt`): a flat, lopsided black pebble on three legs, without a window. No film shows one;
the hulls of the films give its dark, smooth skin. One sunk ring around the waist, a ramp under the belly, a lock of two
doors, the room of the navigation machines (they stand for a Navigator), sleeping quarters to the west, a hold to the east.
41 x 29, 13 high. Placed on Wallach IX by tools/gen_storyplaces.py. Usage: python -X utf8 tools/place_no_ship.py [outdir]
x east, z south (the ramp goes down to the south). y 0 is the first block above the ground; the 5 layers under it are
the footing of the legs and of the ramp, buried where the ground is level."""
import numpy as np
from voxkit import V
from filmlib import *
from place_buzzell import unsweep

SKIN, SEAM, GLINT = C + 'polished_cut_scorchia', C + 'cut_scorchia_bricks', C + 'polished_cut_scoria'
DECK, TRIM = IRON, C + 'polished_cut_scoria'
SEAT = C + 'black_seat'
FOOT = 5


def body(X, Y, Z, shrink=0.0):
    """< 0 inside the hull. Blunt and broad to the west, lower and narrower to the east."""
    x, z = X - .5, Z - .5
    east = np.clip(x / 20.5, -1, 1)
    rx, rz = 20.5 - shrink, (14.4 - 1.7 * np.clip(east, 0, 1) - .5 * east ** 2) - shrink
    e = (np.abs(x / rx) ** 2.3 + np.abs(z / rz) ** 2.3) ** (1 / 2.3)
    ry = np.where(Y > 8, 5.1 - .7 * east, 4.0)
    return (np.sqrt(e ** 2 + ((Y - 8) / ry) ** 2) - 1) * 5


def skin(x, y, z):
    if y == 7: return HULL                                   # the floor of the sunk ring
    if y >= 11 and 0 <= z - x // 3 + 5 <= 1: return GLINT    # one long glint across the back
    if (x + 3 * (y > 8)) % 9 == 0: return SEAM
    return SKIN


def room(v, x1, x2, y2, z1, z2):
    """Air from the deck (feet y 6) to y2, a deck under it, walls only where the hull already is (it keeps its shape)."""
    for x in range(x1 - 1, x2 + 2):
        for z in range(z1 - 1, z2 + 2):
            inside = x1 <= x <= x2 and z1 <= z <= z2
            v.set(x, 5, z, (TRIM if x % 4 == 0 else DECK) if inside else SKIN)
            for y in range(6, y2 + 1):
                if inside: v.set(x, y, z, AIR)
                elif (x, y, z) in v.b and v.b[(x, y, z)] != AIR: v.set(x, y, z, TRIM if y == 6 else C + 'cut_scorchia' if (x + z) % 4 == 0 else SHEET)
            if inside: v.set(x, y2 + 1, z, SKIN)


def legs(v):
    for x, z in ((-13, -7), (-13, 7), (13, 0)):
        box(v, x - 1, x + 1, 0, 0, z - 1, z + 1, IRON)
        for y in range(1, 9):
            v.put(x, y, z, IRON)
            if y < 4: v.set(x, y, z, C + 'metal_girder[bottom=true,top=true,x=false,z=false]' if y > 1 else IRON)


def ramp(v):
    for i, z in enumerate(range(14, 8, -1)):                 # six steps, five wide, the last one flush with the lock floor
        for x in range(-3, 4):
            for y in range(0, i): v.set(x, y, z, IRON if abs(x) == 3 else C + 'cut_scorchia_bricks')
            if abs(x) < 3:
                v.set(x, i, z, stair(C + 'cut_scorchia_brick', 'north'))
                for y in range(i + 1, i + 4): v.set(x, y, z, AIR)
            else:
                v.set(x, i, z, IRON)                        # the rails of the ramp, with a lamp every third step
                v.set(x, i + 1, z, lamp('up') if z in (13, 10) else railing('west' if x < 0 else 'east'))


def footing(v):
    """Where the ground is a few blocks lower than at the middle, the legs and the ramp still reach it."""
    for x, z, _ in [(x, z, st) for (x, y, z), st in v.b.items() if y == 0 and st != AIR]:
        for y in range(-FOOT, 0): v.set(x, y, z, C + 'cut_scorchia_bricks')


def no_ship():
    v = V()
    v.sculpt(lambda X, Y, Z: np.maximum(body(X, Y, Z), -np.maximum(np.abs(Y - 7.5) - .5, -body(X, Y, Z, 1.1))), (-21, 4, -16, 22, 12, 16), skin)
    legs(v)
    room(v, -4, 4, 10, -4, 4)                                # navigation machines, 9 x 9 x 5
    room(v, -13, -6, 9, -5, 5)                               # quarters
    room(v, 6, 14, 9, -5, 5)                                 # hold
    room(v, -2, 2, 8, 6, 7)                                  # the lock
    ramp(v)
    # the outer and inner doors of the lock, and the two doors to the sides
    for x in range(-2, 3): box(v, x, x, 6, 8, 8, 8, IRON)
    for x, z in ((0, 8), (0, 5)):
        v.set(x, 5, z, DECK); door(v, x, 6, z, 'north')
    v.set(0, 8, 8, IRON)
    for x, f in ((-5, 'east'), (5, 'west')):
        v.set(x, 5, 0, DECK); door(v, x, 6, 0, f)
    v.set(-2, 7, 6, lamp('east')); v.set(2, 7, 6, lamp('west'))
    # the machines: a column from deck to vault, pipes on the four sides, consoles with their seats
    for y, st in ((6, C + 'gearbox[axis=y]'), (7, C + 'flywheel[axis=y]'), (8, C + 'encased_fan[facing=up]'), (9, C + 'mechanical_pump[facing=up]'), (10, C + 'gearbox[axis=y]')):
        v.set(0, y, 0, st)
    for dx, dz in ((1, 1), (-1, 1), (1, -1), (-1, -1)):
        for y in range(6, 11): v.set(dx, y, dz, C + 'fluid_tank[bottom=true,shape=plain,top=true]' if y == 6 else C + 'metal_girder[bottom=true,top=true,x=false,z=false]')
    for x in (-3, -1, 1, 3):
        v.set(x, 6, -4, C + 'andesite_casing'); v.set(x, 7, -4, C + 'nixie_tube[double_face=wall,facing=south,waterlogged=false]' if x % 2 else AIR)
        v.set(x, 6, -3, SEAT)
    for x in range(-4, 5): v.set(x, 9, -4, C + 'display_board[down=false,facing=south,up=false,waterlogged=false]')
    for x, z, f in ((-4, 2, 'east'), (4, 2, 'west'), (-4, -2, 'east'), (4, -2, 'west')): v.set(x, 8, z, lamp(f))
    for z in (-3, 3): v.set(0, 10, z, GLOBE)
    # quarters: bunks of cushions, a table, two chests
    for z in (-5, -4, 4, 5):
        for x in (-12, -11, -9, -8):
            v.set(x, 6, z, 'interiors:gray_cushion')
    v.chest(-13, 6, -2, 'east', 'no_ship'); v.chest(-13, 6, 2, 'east', 'no_ship')
    for x in (-10, -9): v.set(x, 6, 0, C + 'andesite_casing')
    v.set(-10, 6, 1, SEAT); v.set(-9, 6, -1, SEAT)
    v.set(-9, 9, 0, GLOBE); v.set(-12, 9, 0, GLOBE)
    for z in (-5, 5): v.set(-7, 8, z, lamp('south' if z < 0 else 'north'))
    # hold: vaults, barrels, crates, three chests
    for z in (-5, -4):
        for x in (8, 9, 10, 12, 13): v.set(x, 6, z, VAULT); v.set(x, 7, z, VAULT if x % 2 else BARREL)
    for x in (8, 9, 12): v.set(x, 6, 5, BARREL)
    v.chest(14, 6, -1, 'west', 'no_ship'); v.chest(14, 6, 1, 'west', 'no_ship'); v.chest(11, 6, 5, 'north', 'no_ship')
    v.set(9, 9, 0, GLOBE); v.set(13, 9, 0, GLOBE)
    for z in (-5, 5): v.set(7, 8, z, lamp('south' if z < 0 else 'north'))
    footing(v)
    v.mark(3, 6, 2, 'stp', 'stp_folk')                          # the one Sister who keeps the ship
    return v


if __name__ == '__main__':
    write({'no_ship': no_ship})
    unsweep(structlib.OUT + '/no_ship.nbt')
