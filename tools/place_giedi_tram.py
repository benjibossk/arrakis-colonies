"""Giedi Prime aerial tram: two stations, lattice pylon, two cables and one docked cabin, all in real blocks, a guard on each platform.
The general traits come from the 1984 film Dune (a dark iron cabin with rounded ends hung under cables); original proportions, no loot.
Usage: python -X utf8 tools/place_giedi_tram.py [outdir]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import structlib
from voxkit import V, fam, AIR

M, C, D = 'minecraft:', 'create:', 'createdeco:'
DEEP, STONE = fam(M + 'polished_deepslate'), fam(M + 'polished_blackstone')
IRON, SHEET = C + 'industrial_iron_block', D + 'industrial_iron_sheet_metal[axis=y]'
WINDOW, BARS = C + 'industrial_iron_window', D + 'industrial_iron_bars'
CABLE, CHAIN = M + 'chain[axis=z]', M + 'chain[axis=y]'
LANTERN = M + 'lantern[hanging=true]'
RED = D + 'red_industrial_iron_lamp[facing=up,inverted=true,lit=true]'
WHEEL = C + 'large_cogwheel[axis=x]'
DECK, ROOF, TRACK = 7, 14, 5          # walking deck, cable height, cable distance from the middle


def girder(axis='y'): return f'{C}metal_girder[axis={axis},bottom=true,top=true,waterlogged=false,x={str(axis == "x").lower()},z={str(axis == "z").lower()}]'
def stair(f, facing, half='bottom'): return f'{f[1]}[facing={facing},half={half}]'
def slab(f, t='bottom'): return f'{f[2]}[type={t}]'
def rail(*d): return D + 'industrial_iron_catwalk_railing[' + ','.join(f'{k}={str(k in d).lower()}' for k in ('east', 'north', 'south', 'west')) + ']'


def cables(v):
    for x in (-TRACK, TRACK):
        for z in range(-28, 29): v.set(x, ROOF, z, CABLE)


def pylon(v):
    """Lattice mast in the middle of the line, one arm under each cable."""
    v.fill(-2, 0, -2, 2, 0, 2, DEEP[0])
    for y in range(1, 17):
        for x in (-1, 1):
            for z in (-1, 1): v.set(x, y, z, girder())
        if y % 4 == 0:
            for x, z in ((0, -1), (0, 1)): v.set(x, y, z, girder('x'))
            for x in (-1, 1): v.set(x, y, 0, girder('z'))
        else:
            for x, z in ((0, -1), (0, 1), (-1, 0), (1, 0)): v.set(x, y, z, BARS)
    for x in range(-TRACK - 1, TRACK + 2): v.set(x, ROOF - 1, 0, girder('x'))
    for x in (-TRACK, TRACK):
        for d in (-1, 1): v.set(x, ROOF - 1, d, stair(STONE, 'south' if d < 0 else 'north', 'top'))
        v.set(x + (1 if x > 0 else -1), ROOF - 2, 0, stair(DEEP, 'west' if x > 0 else 'east', 'top'))
    v.fill(-1, 17, -1, 1, 17, 1, SHEET); v.set(0, 18, 0, RED)


def terminal(v, end):
    """A black buttress under each cable end, its return wheel in a yoke, and the two tied by a beam."""
    zn = 28 * end
    for x in (-TRACK, TRACK):
        for dz in range(0, 4):
            z = zn + dz * end; top = 12 - 3 * dz
            for dx in (-1, 0, 1):
                for y in range(0, top + 1): v.set(x + dx, y, z, DEEP[0] if dx == 0 else STONE[0])
                v.set(x + dx, top + 1, z, stair(DEEP, 'north' if end > 0 else 'south'))
        for y in (ROOF - 1, ROOF, ROOF + 1):
            for dx in (-1, 1): v.set(x + dx, y, zn, IRON)
        v.set(x, ROOF - 1, zn, IRON); v.set(x, ROOF, zn, WHEEL); v.set(x, ROOF + 1, zn, IRON)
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
    for z in (zc - 5, zc + 5):                                # roof on four posts, open to the cabin
        for x in (9, 13):
            for y in range(DECK + 1, DECK + 5): v.set(x, y, z, girder())
    for x in range(8, 15):
        for z in range(zc - 6, zc + 7): v.set(x, DECK + 5, z, slab(DEEP) if 8 < x < 14 else stair(DEEP, 'east' if x == 8 else 'west'))
    for z in range(zc - 6, zc + 7, 3): v.set(11, DECK + 6, z, slab(STONE))
    for z in (zc - 4, zc, zc + 4): v.set(11, DECK + 5, z, DEEP[0]); v.set(11, DECK + 4, z, LANTERN)
    v.set(13, DECK + 1, zc - 2, M + 'lectern[facing=west]'); v.set(13, DECK + 1, zc + 2, C + 'andesite_casing'); v.set(13, DECK + 2, zc + 2, M + 'lever[face=floor,facing=west]')


def cabin(v, zc):
    """5 wide, 11 long, 5 high, hung by two trolleys from the cable over x = TRACK."""
    x0, y0 = TRACK, DECK
    for dz in range(-5, 6):
        z = zc + dz; w = 1 if abs(dz) == 5 else 2; side = 'north' if dz > 0 else 'south'
        for dx in range(-w, w + 1):
            edge = abs(dx) == w or abs(dz) == 5
            v.set(x0 + dx, y0, z, IRON)
            v.set(x0 + dx, y0 + 1, z, IRON if edge else AIR)
            v.set(x0 + dx, y0 + 2, z, (WINDOW if not (abs(dz) >= 4 and abs(dx) == w) else IRON) if edge else AIR)
            v.set(x0 + dx, y0 + 3, z, (WINDOW if not (abs(dz) >= 4 and abs(dx) == w) else IRON) if edge else AIR)
            v.set(x0 + dx, y0 + 4, z, IRON)
        if abs(dz) == 5:                                      # rounded corners of the two ends
            out = 1 if dz > 0 else -1
            for dx in (-2, 2):
                face = 'east' if dx < 0 else 'west'
                v.set(x0 + dx, y0, z, stair(STONE, face, 'top')); v.set(x0 + dx, y0 + 4, z, stair(STONE, face))
                for y in (y0 + 1, y0 + 2, y0 + 3): v.set(x0 + dx, y, z, f'{D}industrial_iron_bars')
            for dx in (-1, 0, 1):
                v.set(x0 + dx, y0, z + out, stair(STONE, 'north' if out > 0 else 'south', 'top'))
                v.set(x0 + dx, y0 + 4, z + out, stair(STONE, 'north' if out > 0 else 'south'))
            v.set(x0, y0 + 3, z + out, slab(STONE, 'top')); v.set(x0, y0 + 2, z + out, LANTERN)
    for dz in range(-4, 5):                                   # second layer of the roof
        for dx in (-1, 0, 1):
            v.set(x0 + dx, y0 + 5, zc + dz, stair(DEEP, 'east' if dx < 0 else 'west') if dx else slab(DEEP))
    for half, y in (('lower', y0 + 1), ('upper', y0 + 2)):    # the middle door, on the platform side
        v.set(x0 + 2, y, zc, f'{C}train_door[facing=west,half={half},hinge=left,open=false,visible=true]')
    v.set(x0 + 2, y0 + 3, zc, IRON)
    for dz in (-3, 0, 3): v.set(x0, y0 + 3, zc + dz, LANTERN)
    for dz in (-3, -2, 2, 3): v.set(x0 - 1, y0 + 1, zc + dz, stair(DEEP, 'west'))      # benches
    for dz in (-3, 3):                                        # the two trolleys, a wheel on each side of the cable
        v.set(x0, y0 + 5, zc + dz, IRON); v.set(x0, y0 + 6, zc + dz, girder())
        for dx in (-1, 1): v.set(x0 + dx, ROOF, zc + dz, WHEEL); v.set(x0 + dx, y0 + 6, zc + dz, stair(STONE, 'east' if dx < 0 else 'west'))


def tram():
    v = V()
    cables(v); pylon(v)
    for end in (-1, 1): terminal(v, end); station(v, end)
    cabin(v, 18)
    for end in (-1, 1): v.mark(11, DECK + 1, 18 * end, 'harkonnen', 'harkonnen_g')     # one guard per platform (dune_camps.js)
    return v


if __name__ == '__main__':
    if len(sys.argv) > 1: structlib.OUT = sys.argv[1]
    else: structlib.OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'server', 'kubejs', 'data', 'dune', 'structure')
    tram().save('giedi_tram')
