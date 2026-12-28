"""The Tleilaxu laboratory (file `tleilax_lab.nbt`): a pale, mute, stepped building without a window: a high vat hall with its
cooling plant, two low wings, deep slots and buttresses, copper ducts down the walls, one tall portal.
No film shows one; its cold single-colour panels, hanging machines and repeated frames come from the medical and
industrial rooms of the films. One door, an airlock, a framed corridor, six closed opaque vats under a catwalk, a control
post, a pump room, a cold store and a care room. Nothing is seen inside a vat: they are solid metal.
33 x 28, 18 high. Usage: python -X utf8 tools/place_tleilax_lab.py [outdir]
x east, z south (the door is on the south side). Template layer 0 is the floor, one under the feet."""
from voxkit import V
from filmlib import *

FACE, PILASTER, BASE = C + 'cut_limestone', C + 'polished_cut_limestone', C + 'cut_limestone_bricks'
WALL, WALL2 = C + 'polished_cut_veridium', C + 'cut_veridium_bricks'
COPPER, SHINGLE = C + 'copper_casing', C + 'copper_shingles'
FLOOR = C + 'polished_cut_limestone'
SHADE = C + 'cut_andesite_bricks'
FROG = MC + 'ochre_froglight[axis=y]'
SEAT = C + 'green_seat'
CASING = C + 'andesite_casing'


def pipe(*sides):
    return C + 'fluid_pipe[' + ','.join(f'{d}={str(d in sides).lower()}' for d in ('down', 'east', 'north', 'south', 'up', 'west')) + ',waterlogged=false]'


def nixie(facing):
    return C + f'nixie_tube[double_face=wall,facing={facing},waterlogged=false]'


def board(facing):
    return C + f'display_board[down=false,facing={facing},up=false,waterlogged=false]'


def top_of(x, z):
    """The roof height over a column: the vat hall stands high, the two wings are low, the south block between."""
    x, z = min(max(x, 0), 26), min(max(z, 0), 20)
    if z > 12: return 8
    return 11 if 5 <= x <= 21 else 6


def shell(v):
    """Solid, then the rooms are cut out of it. Outwards from the lining: a backing wall, a skin with deep slots, and
    buttresses, so the face has three planes."""
    box(v, -2, 28, 0, 0, -2, 22, FLOOR)
    for x in range(-2, 29):
        for z in range(-2, 23):
            box(v, x, x, 1, top_of(x, z), z, z, FACE)
    # the four faces: (cell at distance d outside the lining, for a position p along the face)
    faces = ((range(-1, 28), lambda p, d: (p, -d)), (range(-1, 28), lambda p, d: (p, 20 + d)),
             (range(-1, 22), lambda p, d: (-d, p)), (range(-1, 22), lambda p, d: (26 + d, p)))
    for n, (run, cell) in enumerate(faces):
        for p in run:
            x, z = cell(p, 2)
            top = top_of(x, z)
            v.set(x, 1, z, BASE)
            v.set(x, top - 1, z, BASE)
            v.set(x, top + 1, z, C + 'cut_limestone_slab[type=bottom,waterlogged=false]')
            if top == 11: v.set(x, 6, z, BASE)
            entry = n == 1 and 8 <= p <= 18
            if p % 4 in (3, 0) and not entry and top > 6:                     # the deep slots, down to the backing wall
                for y in range(3, top - 1):
                    if top == 11 and y == 6: continue
                    v.rm(x, y, z)
                    v.set(*cell(p, 1)[:1], y, cell(p, 1)[1], SHADE)
                v.set(*cell(p, 1)[:1], 2, cell(p, 1)[1], SHADE)
            if p % 4 == 1 and not entry:                          # the buttresses, stepped at the head
                bx, bz = cell(p, 3)
                for y in range(0, top - 1): v.set(bx, y, bz, BASE if y < 2 else PILASTER)
                v.set(bx, top - 1, bz, C + 'cut_limestone_slab[type=bottom,waterlogged=false]')
    for x, z in ((-2, -2), (28, -2), (-2, 22), (28, 22), (5, -2), (21, -2)):   # corner piers, a head taller
        top = top_of(x, z)
        box(v, x, x, 1, top + 1, z, z, PILASTER)
        v.set(x, top + 2, z, COPPER)


def portal(v):
    """The one door: two tall pylons standing forward, a heavy lintel, veridium bands, lamps."""
    for x1 in (10, 15):
        box(v, x1, x1 + 1, 0, 12, 23, 24, PILASTER)
        for y in (1, 9, 12): box(v, x1, x1 + 1, y, y, 23, 24, WALL2)
        box(v, x1, x1 + 1, 13, 13, 23, 23, C + 'cut_limestone_slab[type=bottom,waterlogged=false]')
    box(v, 12, 14, 0, 0, 23, 24, FLOOR)
    box(v, 12, 14, 4, 6, 23, 23, BASE)
    box(v, 12, 14, 5, 5, 23, 23, WALL2)
    box(v, 12, 14, 7, 7, 23, 23, COPPER)
    for x in (12, 14): v.set(x, 3, 23, lamp('south'))
    v.set(13, 6, 24, lamp('south', 'green'))


def room(v, x1, x2, y2, z1, z2, floor=FLOOR, lights=()):
    box(v, x1, x2, 1, y2, z1, z2, AIR)
    box(v, x1, x2, 0, 0, z1, z2, floor)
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
    room(v, 12, 14, 4, 13, 21, lights=[(13, 13), (13, 15), (13, 19), (13, 21)])
    for z in (14, 16, 18, 20):                                 # the repeated frames
        for x in (12, 14): v.set(x, 4, z, COPPER)
        v.set(13, 4, z, C + 'metal_girder[bottom=false,top=false,x=true,z=false]')
        for x in (11, 15): box(v, x, x, 1, 4, z, z, IRON)
    for x in (12, 14): box(v, x, x, 1, 4, 17, 17, SHINGLE)
    box(v, 13, 13, 3, 4, 17, 17, SHINGLE)
    door(v, 13, 1, 22, 'north'); door(v, 13, 1, 17, 'north'); door(v, 13, 1, 12, 'north')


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
    """The cooling plant of the vats: a louvred house on the hall, fans and two stacks above it, and copper ducts that come
    down over the wings and the outer walls to the ground."""
    box(v, 7, 19, 12, 13, 2, 10, SHINGLE)
    for x in (7, 10, 13, 16, 19): box(v, x, x, 12, 13, 2, 10, COPPER)
    box(v, 6, 20, 14, 14, 1, 11, FACE)
    for x in (9, 11, 15, 17):
        for z in (4, 8): v.set(x, 15, z, C + 'encased_fan[facing=up]')
    for x in (13,):
        for z in (3, 9):
            box(v, x, x, 15, 16, z, z, COPPER)
            v.set(x, 17, z, C + 'fluid_tank[bottom=true,shape=plain,top=true]')
        for z in range(4, 9): v.set(x, 15, z, pipe('north', 'south'))
    for x0, x1, out, step in ((6, 3, -3, -1), (20, 23, 29, 1)):
        for z in (4, 8):
            for x in range(x0, x1 + step, step): v.set(x, 13, z, COPPER)      # out of the cooling house
            box(v, x1, x1, 7, 12, z, z, COPPER)                               # down onto the wing
            for x in range(x1 + step, out + step, step): v.set(x, 7, z, pipe('east', 'west'))
            for y in range(1, 7): v.set(out, y, z, pipe('up', 'down'))        # down the outer wall
            v.set(out, 0, z, COPPER)
            v.set(out, 7, z, COPPER)
    for x, z in ((6, 15), (7, 15), (6, 16), (7, 16)):                         # the water drums of the cold store
        v.set(x, 9, z, C + 'fluid_tank[bottom=true,shape=plain,top=false]')
        v.set(x, 10, z, C + 'fluid_tank[bottom=false,shape=plain,top=true]')
    for x in (19, 22):
        for z in (15, 17): v.set(x, 9, z, C + 'encased_fan[facing=up]')


def line(v):
    """Every wall that a room sees is the same cold green."""
    air = {k for k, st in v.b.items() if st == AIR}
    for x, y, z in air:
        for d in ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1), (0, 1, 0), (0, -1, 0)):
            q = (x + d[0], y + d[1], z + d[2])
            if v.b.get(q) in (FACE, BASE): v.b[q] = WALL


def tleilax_lab():
    v = V()
    shell(v)
    vats(v); control(v); pumps(v); corridor(v); cold(v); care(v)
    line(v)
    portal(v); roof(v)
    return v


if __name__ == '__main__':
    write({'tleilax_lab': tleilax_lab})
