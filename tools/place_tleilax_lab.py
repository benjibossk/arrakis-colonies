"""The Tleilaxu laboratory (file `tleilax_lab.nbt`): a low, pale, mute block with pipes on its roof, without a window.
No film shows one; its cold single-colour panels, hanging machines and repeated frames come from the medical and
industrial rooms of the films. One door, an airlock, a framed corridor, six closed opaque vats under a catwalk, a control
post, a pump room, a cold store and a care room. Nothing is seen inside a vat: they are solid metal.
27 x 21, 11 high. Usage: python -X utf8 tools/place_tleilax_lab.py [outdir]
x east, z south (the door is on the south side). Template layer 0 is the floor, one under the feet."""
from voxkit import V
from filmlib import *

FACE, PILASTER, BASE = C + 'cut_limestone', C + 'polished_cut_limestone', C + 'cut_limestone_bricks'
WALL, WALL2 = C + 'polished_cut_veridium', C + 'cut_veridium_bricks'
COPPER, SHINGLE = C + 'copper_casing', C + 'copper_shingles'
FLOOR = C + 'polished_cut_limestone'
FROG = MC + 'ochre_froglight[axis=y]'
SEAT = C + 'green_seat'
CASING = C + 'andesite_casing'


def pipe(*sides):
    return C + 'fluid_pipe[' + ','.join(f'{d}={str(d in sides).lower()}' for d in ('down', 'east', 'north', 'south', 'up', 'west')) + ',waterlogged=false]'


def nixie(facing):
    return C + f'nixie_tube[double_face=wall,facing={facing},waterlogged=false]'


def board(facing):
    return C + f'display_board[down=false,facing={facing},up=false,waterlogged=false]'


def shell(v):
    box(v, 0, 26, 0, 0, 0, 20, FLOOR)
    box(v, 0, 26, 1, 8, 0, 20, WALL)                           # solid, then the rooms are cut out of it
    for x in range(27):
        for z in range(21):
            if x in (0, 26) or z in (0, 20):
                corner = x in (0, 26) and z in (0, 20)
                st = PILASTER if corner or (x % 5 == 3 and z in (0, 20)) or (z % 5 == 0 and x in (0, 26)) else FACE
                for y in range(1, 9): v.set(x, y, z, BASE if y in (1, 8) else st)
                v.set(x, 9, z, C + 'cut_limestone_slab[type=bottom,waterlogged=false]')
            else:
                v.set(x, 8, z, FACE)


def room(v, x1, x2, y2, z1, z2, floor=FLOOR, lights=()):
    box(v, x1, x2, 1, y2, z1, z2, AIR)
    box(v, x1, x2, 0, 0, z1, z2, floor)
    box(v, x1, x2, y2 + 1, y2 + 1, z1, z2, WALL2 if y2 < 7 else FACE)
    for x, z in lights: v.set(x, y2 + 1, z, FROG)


def vat(v, x, z):
    """3 x 3 x 4, closed on every side."""
    for y in range(1, 5):
        box(v, x, x + 2, y, y, z, z + 2, COPPER if y in (1, 4) else SHINGLE)
    v.set(x + 1, 5, z + 1, C + 'mechanical_pump[facing=up]')
    v.set(x + 1, 6, z + 1, pipe('up', 'down'))


def vats(v):
    room(v, 6, 20, 6, 1, 11, floor=WALL2, lights=[(x, z) for x in (6, 11, 15, 20) for z in (1, 6, 11)])
    for x in (7, 12, 17):
        vat(v, x, 2); vat(v, x, 8)
        for z, f in ((5, 'south'), (7, 'north')): v.set(x + 1, 2, z, nixie(f))
    for x, z in ((10, 1), (16, 1), (10, 11), (16, 11)):
        v.set(x, 1, z, C + 'fluid_tank[bottom=true,shape=plain,top=false]')
        v.set(x, 2, z, C + 'fluid_tank[bottom=false,shape=plain,top=true]')
    for x, z in ((6, 1), (20, 1), (6, 11), (20, 11)):
        for y in (5, 6): v.set(x, y, z, lamp('east' if x == 6 else 'west', 'green') if y == 5 else pipe('up', 'down'))
    # the catwalk over the aisle, its rails, its ladder against the west wall
    for x in range(6, 21):
        for z in (5, 6, 7): v.set(x, 4, z, trapdoor('north'))
        if x > 6:
            v.set(x, 5, 5, railing('north')); v.set(x, 5, 7, railing('south'))
    for y in range(1, 5): v.set(6, y, 6, ladder('east'))


def control(v):
    room(v, 22, 25, 4, 1, 11, lights=[(23, 3), (23, 9)])
    for z in (1, 2, 3, 9, 10, 11):
        v.set(25, 1, z, CASING); v.set(25, 2, z, nixie('west'))
        v.set(25, 3, z, board('west'))
    for z in (2, 10): v.set(24, 1, z, SEAT)
    for x in (22, 23, 24): v.set(x, 1, 1, CASING); v.set(x, 2, 1, nixie('south'))
    v.chest(25, 1, 6, 'west', 'tleilax')
    door(v, 21, 1, 6, 'east')


def pumps(v):
    room(v, 1, 4, 4, 1, 11, floor=WALL2, lights=[(2, 3), (2, 9)])
    for z in (1, 5, 7, 11):
        v.set(1, 1, z, C + 'mechanical_pump[facing=up]')
        for y in (2, 3, 4): v.set(1, y, z, pipe('up', 'down'))
    for z in (9, 10):
        v.set(1, 1, z, C + 'fluid_tank[bottom=true,shape=plain,top=false]')
        v.set(1, 2, z, C + 'fluid_tank[bottom=false,shape=plain,top=true]')
    v.chest(2, 1, 1, 'south', 'tleilax')
    door(v, 5, 1, 3, 'east')


def corridor(v):
    room(v, 12, 14, 4, 13, 19, lights=[(13, 13), (13, 15), (13, 19)])
    for z in (14, 16, 18):                                     # the repeated frames
        for x in (12, 14): v.set(x, 4, z, COPPER)
        v.set(13, 4, z, C + 'metal_girder[bottom=false,top=false,x=true,z=false]')
        for x in (11, 15): box(v, x, x, 1, 4, z, z, IRON)
    for x in (12, 14): box(v, x, x, 1, 4, 17, 17, SHINGLE)
    box(v, 13, 13, 3, 4, 17, 17, SHINGLE)
    door(v, 13, 1, 20, 'north'); door(v, 13, 1, 17, 'north'); door(v, 13, 1, 12, 'north')
    for x in (12, 14):                                         # the frame of the only door outside
        box(v, x, x, 1, 3, 20, 20, BASE)
    box(v, 12, 14, 3, 3, 20, 20, BASE)
    v.set(13, 4, 21, lamp('south'))


def cold(v):
    room(v, 1, 10, 4, 13, 19, floor=WALL2, lights=[(3, 16), (8, 16)])
    for z in (13, 19):
        for x in (1, 2, 4, 5, 7, 8):
            v.set(x, 1, z, VAULT); v.set(x, 2, z, VAULT if x % 3 == 1 else BARREL)
    for x, z in ((1, 14), (1, 18), (2, 18), (1, 17)): v.set(x, 1, z, MC + 'packed_ice')
    v.chest(1, 1, 16, 'east', 'tleilax'); v.chest(10, 1, 19, 'north', 'tleilax')
    door(v, 11, 1, 15, 'east')


def care(v):
    room(v, 16, 25, 5, 13, 19, lights=[(18, 16), (23, 16), (20, 13), (20, 19)])
    for x in (18, 21, 24):                                     # three empty couches under their hanging apparatus
        v.set(x, 1, 18, SEAT); v.set(x, 1, 19, CASING)
        v.set(x, 5, 18, pipe('up', 'down')); v.set(x, 4, 18, lamp('down', 'red'))
        v.set(x, 1, 13, CASING); v.set(x, 2, 13, nixie('south'))
    v.chest(25, 1, 14, 'west', 'tleilax')
    door(v, 15, 1, 15, 'east')


def roof(v):
    for z in (3, 9):
        for x in range(4, 23): v.set(x, 9, z, pipe('east', 'west'))
    for x in (3, 23):
        box(v, x, x, 9, 10, 3, 3, COPPER); box(v, x, x, 9, 10, 9, 9, COPPER)
    for z in range(4, 9): v.set(13, 9, z, pipe('north', 'south'))
    for x, z in ((6, 15), (7, 15), (6, 16), (7, 16)):
        v.set(x, 9, z, C + 'fluid_tank[bottom=true,shape=plain,top=false]')
        v.set(x, 10, z, C + 'fluid_tank[bottom=false,shape=plain,top=true]')
    for x in (19, 22):
        v.set(x, 9, 16, C + 'encased_fan[facing=up]')


def tleilax_lab():
    v = V()
    shell(v)
    vats(v); control(v); pumps(v); corridor(v); cold(v); care(v)
    roof(v)
    return v


if __name__ == '__main__':
    write({'tleilax_lab': tleilax_lab})
