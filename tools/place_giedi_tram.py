"""Giedi Prime aerial tram: two stations, lattice pylon, two monorail beams (Steam 'n' Rails) and one car hung under the
east one, all in real blocks, a guard on each platform. The car is built here as scenery; /dune_trains on (dune_trains.js)
makes a real Create train of it, from the data tools/gen_trains.py takes from this file.
The general traits come from the 1984 film Dune (a dark iron cabin with rounded ends hung under cables); original proportions, no loot.
Usage: python -X utf8 tools/place_giedi_tram.py [outdir]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import structlib
from voxkit import V, fam, AIR

M, C, D = 'minecraft:', 'create:', 'createdeco:'
DEEP, STONE = fam(M + 'polished_deepslate'), fam(M + 'polished_blackstone')
IRON, SHEET = C + 'industrial_iron_block', D + 'industrial_iron_sheet_metal[axis=y]'
BARS = D + 'industrial_iron_bars'
AMBER = M + 'waxed_copper_grate[waterlogged=false]'   # a full block: the amber mesh of the windows
BEAM = 'railways:track_monorail[shape=zo,turn=false,waterlogged=false]'
BOGEY = 'railways:mono_bogey[axis=z,upside_down=true,waterlogged=false]'
LANTERN = M + 'lantern[hanging=true]'
RED = D + 'red_industrial_iron_lamp[facing=up,inverted=true,lit=true]'
DECK, ROOF, TRACK = 7, 14, 5          # walking deck, top of the line, beam distance from the middle
FRONT = 22                            # z of the front bogie: the car runs towards -z


def girder(axis='y'): return f'{C}metal_girder[axis={axis},bottom=true,top=true,waterlogged=false,x={str(axis == "x").lower()},z={str(axis == "z").lower()}]'
def stair(f, facing, half='bottom'): return f'{f[1]}[facing={facing},half={half}]'
def slab(f, t='bottom'): return f'{f[2]}[type={t}]'
def rail(*d): return D + 'industrial_iron_catwalk_railing[' + ','.join(f'{k}={str(k in d).lower()}' for k in ('east', 'north', 'south', 'west')) + ']'


def beams(v):
    for x in (-TRACK, TRACK):
        for z in range(-27, 28): v.set(x, ROOF - 1, z, BEAM)


def pylon(v):
    """Lattice mast in the middle of the line, one arm over the two beams."""
    v.fill(-2, 0, -2, 2, 0, 2, DEEP[0])
    for y in range(1, 17):
        for x in (-1, 1):
            for z in (-1, 1): v.set(x, y, z, girder())
        if y % 4 == 0:
            for x, z in ((0, -1), (0, 1)): v.set(x, y, z, girder('x'))
            for x in (-1, 1): v.set(x, y, 0, girder('z'))
        else:
            for x, z in ((0, -1), (0, 1), (-1, 0), (1, 0)): v.set(x, y, z, BARS)
    for x in range(-TRACK - 1, TRACK + 2): v.set(x, ROOF, 0, girder('x'))
    v.fill(-1, 17, -1, 1, 17, 1, SHEET); v.set(0, 18, 0, RED)


def terminal(v, end):
    """A black buttress under each end of a beam, an iron stop on it, and the two tied together above."""
    zn = 28 * end
    for x in (-TRACK, TRACK):
        for dz in range(0, 4):
            z = zn + dz * end; top = 12 - 3 * dz
            for dx in (-1, 0, 1):
                for y in range(0, top + 1): v.set(x + dx, y, z, DEEP[0] if dx == 0 else STONE[0])
                v.set(x + dx, top + 1, z, stair(DEEP, 'north' if end > 0 else 'south'))
        for y in (ROOF - 1, ROOF, ROOF + 1):
            for dx in (-1, 1): v.set(x + dx, y, zn, IRON)
        for y in (ROOF - 1, ROOF, ROOF + 1): v.set(x, y, zn, IRON)
        for dx in (-1, 1): v.set(x + dx, 6, zn - end, stair(STONE, 'west' if dx > 0 else 'east', 'top'))
        v.set(x, 9, zn - end, stair(DEEP, 'south' if end > 0 else 'north', 'top'))
    for x in range(-TRACK - 1, TRACK + 2):
        v.set(x, ROOF + 2, zn, IRON if abs(abs(x) - TRACK) <= 1 else girder('x'))
    for x in (-TRACK, TRACK): v.set(x, ROOF + 3, zn, RED)


def station(v, end):
    """Deck 7x13 beside the track, iron stairs from the ground on the side of the pylon, a low roof. end = +1 or -1 along z."""
    zc = 18 * end; inner = 'north' if end > 0 else 'south'; outer = 'south' if end > 0 else 'north'
    for x in range(8, 15):
        for z in range(zc - 6, zc + 7): v.set(x, DECK, z, SHEET if 8 < x < 14 and abs(z - zc) < 6 else IRON)
    for x in (8, 14):
        for z in (zc - 6, zc, zc + 6):
            v.set(x, 0, z, DEEP[0])
            for y in range(1, DECK): v.set(x, y, z, girder())
            for dz in (-1, 1):
                if abs(z + dz - zc) <= 6: v.set(x, DECK - 1, z + dz, stair(STONE, 'south' if dz < 0 else 'north', 'top'))
    for i in range(DECK):                                     # seven steps up to the deck
        z = zc - (13 - i) * end; y = 1 + i
        for x in (11, 12, 13):
            v.set(x, y, z, f'{D}industrial_iron_catwalk_stairs[facing={inner}]')                   # createdeco: the reverse of a vanilla stair
            if i: v.set(x, y - 1, z, stair(STONE, inner, 'top'))
            for up in range(1, 4): v.set(x, y + up, z, AIR)
        if i % 3 == 0:
            for yy in range(0, y): v.set(12, yy, z, girder() if yy else DEEP[0])
    for z in range(zc - 6, zc + 7):
        d = [] if z not in (zc - 6 * end, zc + 6 * end) else [inner if z == zc - 6 * end else outer]
        v.set(14, DECK + 1, z, rail('east', *d))
        if abs(z - zc) > 1: v.set(8, DECK + 1, z, rail('west', *d))
    for x in range(9, 14):
        v.set(x, DECK + 1, zc + 6 * end, rail(outer))
        if x < 11: v.set(x, DECK + 1, zc - 6 * end, rail(inner))
    for z in (zc - 5, zc + 5):                                # roof on four posts, open to the car
        for x in (9, 13):
            for y in range(DECK + 1, DECK + 5): v.set(x, y, z, girder())
    for x in range(8, 15):
        for z in range(zc - 6, zc + 7): v.set(x, DECK + 5, z, slab(DEEP) if 8 < x < 14 else stair(DEEP, 'east' if x == 8 else 'west'))
    for z in range(zc - 6, zc + 7, 3): v.set(11, DECK + 6, z, slab(STONE))
    for z in (zc - 4, zc, zc + 4): v.set(11, DECK + 5, z, DEEP[0]); v.set(11, DECK + 4, z, LANTERN)
    v.set(13, DECK + 1, zc - 2, M + 'lectern[facing=west]'); v.set(13, DECK + 1, zc + 2, C + 'andesite_casing'); v.set(13, DECK + 2, zc + 2, M + 'lever[face=floor,facing=west]')


def cabin():
    """The car of the hanging line, docked at the south platform (z 12 to 24, x 3 to 7): rounded ends, two thick ribbed
    bands, mesh glazing, a middle door, two bogies on the roof. u counts from the front bogie, towards -z."""
    b, x0 = {}, TRACK
    def put(dx, y, u, st): b[(x0 + dx, y, FRONT - u)] = st
    for u in range(-2, 11):
        end = u in (-2, 10); w = 1 if end else 2; out = 'south' if u == -2 else 'north'   # towards the outside of that end
        back = 'north' if u == -2 else 'south'                                              # towards the middle of the car
        for dx in range(-w, w + 1):
            edge = abs(dx) == w or end
            put(dx, DECK - 1, u, stair(DEEP, back, 'top') if end else
                stair(DEEP, 'east' if dx < 0 else 'west', 'top') if abs(dx) == 2 else DEEP[0])   # rounded belly
            put(dx, DECK, u, STONE[0] if edge else DEEP[0])
            put(dx, DECK + 1, u, SHEET if edge else None)                                  # the lower ribbed band
            put(dx, DECK + 2, u, AMBER if edge else None)                                  # the screened glazing
            put(dx, DECK + 3, u, SHEET if edge else None)                                  # the upper ribbed band
            put(dx, DECK + 4, u, stair(STONE, back) if end else
                stair(STONE, 'east' if dx < 0 else 'west') if abs(dx) == 2 else STONE[0])
        if end:                                                                             # the corners, one step in
            for dx in (-2, 2):
                face = 'east' if dx < 0 else 'west'
                put(dx, DECK - 1, u, None); put(dx, DECK, u, stair(STONE, face, 'top'))
                for y in (DECK + 1, DECK + 2, DECK + 3): put(dx, y, u, None)
                put(dx, DECK + 4, u, stair(STONE, face))
    for half, y in (('lower', DECK + 1), ('upper', DECK + 2)):                              # the middle door, platform side
        put(2, y, 4, f'{C}train_door[facing=west,half={half},hinge=left,open=false,powered=false,visible=true]')
    for u in range(3, 6):                                                                   # the frame of the door
        put(2, DECK + 3, u, SHEET)
    for u in (3, 5):
        for y in (DECK + 1, DECK + 2): put(2, y, u, IRON)
    # One desk per end, each facing the middle of the car: a desk faces its driver, who looks past it at the near end, and
    # Create pushes the car that way. The one at the front is also the one Create asks for before it assembles a train
    # (facing == assembly direction, else train_assembly.no_controls): turning the rear desk alone would not do.
    for u, face in ((0, 'north'), (8, 'south')): put(0, DECK + 1, u, f'{C}controls[facing={face},open=false,virtual=false,waterlogged=false]')
    for u in (2, 3, 5, 6): put(-1, DECK + 1, u, C + 'black_seat')                           # seats along the far side
    for u in (2, 6): put(0, DECK + 3, u, LANTERN)
    for u in range(2, 7):                                                                   # the hump of the roof
        for dx in (-1, 0, 1): put(dx, ROOF - 2, u, slab(STONE))
    for u in (0, 8): put(0, ROOF - 2, u, BOGEY)
    return {k: st for k, st in b.items() if st}


def tram():
    v = V()
    beams(v); pylon(v)
    for end in (-1, 1): terminal(v, end); station(v, end)
    v.b.update(cabin())
    for end in (-1, 1): v.mark(11, DECK + 1, 18 * end, 'harkonnen', 'harkonnen_g')     # one guard per platform (dune_camps.js)
    return v


if __name__ == '__main__':
    if len(sys.argv) > 1: structlib.OUT = sys.argv[1]
    else: structlib.OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'server', 'kubejs', 'data', 'dune', 'structure')
    tram().save('giedi_tram')
