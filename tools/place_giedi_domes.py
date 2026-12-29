"""Giedi Prime: the great black domes and the way that leads to them (Dune 2021, the wide view of Barony).

A low bell of black terraces, level as contour lines, its foot spreading into the plain; a closed gate lit as a fan at the
bottom; two smaller fires beside it; for the large one a straight causeway of three slab bands, two dark slots between
them, rounded ribs outside. The rooms inside, their chests and their people are in place_giedi_domes_inside.py.

The pieces stay within 48 blocks and are joined by jigsaw blocks in the floor (gen_structures.py writes the pools).
Design coordinates: x = 0 is the axis, the gate looks south (+z), the way runs south, y = 0 is the top block of the plain.
Usage: python -X utf8 tools/place_giedi_domes.py [outdir]        then python -X utf8 tools/test_giedi_domes.py"""
import math
import gzip, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import nbtlib, numpy as np
import structlib
import place_giedi_domes_inside as inside
from voxkit import connect, fam, AIR

M, C, D = 'minecraft:', 'create:', 'createdeco:'
BLACK, LINE = M + 'black_concrete', fam(M + 'polished_blackstone')
FOOT = M + 'smooth_basalt'
SLAB_A, SLAB_B = M + 'polished_deepslate', M + 'deepslate_tiles'
IRON, BARS = C + 'industrial_iron_block', D + 'industrial_iron_bars'
LAMP, FIRE = M + 'sea_lantern', M + 'campfire[facing=south,lit=true,signal_fire=false,waterlogged=false]'
RIB = M + 'polished_basalt[axis=x]'
DEPTH = 4                                               # foundations under the plain, for the ground it tolerates
# the bell seen from the side: (share of the radius, share of the height)
BELL = ((0, 1), (.14, 1), (.2, .97), (.34, .88), (.5, .72), (.62, .55), (.72, .39), (.8, .27), (.87, .17), (.93, .09), (1, .04))

# name: radius, height, gate radius, gate plane (z), end of the forecourt or of the way (z), side fires (|x|)
DOMES = {'large': dict(r=48, h=26, gate=11, z=-15, end=105, side=25),
         'small': dict(r=24, h=14, gate=7, z=-9, end=8, side=13)}
# piece: (x1, x2, z1, z2), both ends included; then (from, to, face of the joint, its x, z in the parent)
PIECES = {
    'large': {'gate': (-24, 23, -24, 23), 'mid': (-24, 23, -72, -25), 'back': (-24, 23, -96, -73),
              'west': (-48, -25, -48, -1), 'west_back': (-48, -25, -96, -49), 'east': (24, 47, -48, -1), 'east_back': (24, 47, -96, -49),
              'way': (-24, 23, 24, 71), 'way_end': (-24, 23, 72, 119)},
    'small': {'gate': (-24, 23, -24, 23), 'back': (-24, 23, -48, -25)},
}
JOINTS = {
    'large': (('gate', 'mid', 'north', 0, -24), ('mid', 'back', 'north', 0, -72), ('gate', 'west', 'west', -24, -12),
              ('gate', 'east', 'east', 23, -12), ('west', 'west_back', 'north', -30, -48), ('east', 'east_back', 'north', 30, -48),
              ('gate', 'way', 'south', 0, 23), ('way', 'way_end', 'south', 0, 71)),
    'small': (('gate', 'back', 'north', 0, -24),),
}
STEP = {'north': (0, -1), 'south': (0, 1), 'west': (-1, 0), 'east': (1, 0)}
BACK = {'north': 'south', 'south': 'north', 'west': 'east', 'east': 'west'}


def centre(size): return -DOMES[size]['r']


def height(size, x, z):
    """Height of the shell over the plain in the column, in half blocks; 0 outside the dome."""
    d = DOMES[size]; t = math.hypot(x, z - centre(size)) / (d['r'] - .4)
    if t > 1: return 0
    return max(2, round(2 * d['h'] * float(np.interp(t, *zip(*BELL)))))


def skin(y):
    """One band in three is the paler stone: the terraces read as level lines."""
    return LINE if y % 3 == 0 else (BLACK, BLACK + '_stairs', M + 'polished_blackstone_slab')


def shell(b, size):
    d = DOMES[size]; r, cz = d['r'], centre(size)
    for x in range(-r, r + 1):
        for z in range(cz - r, cz + r + 1):
            h = height(size, x, z)
            if not h: continue
            for y in (-1, 0): b[x, y, z] = BLACK                 # one floor, no pocket under it
            low = min(height(size, x + i, z + k) for i, k in STEP.values())
            if low == 0:                                          # the rim goes down into the plain
                for y in range(-DEPTH, 1): b[x, y, z] = BLACK
            full, half = divmod(h, 2)
            for y in range(max(1, min(full, low // 2)), full + 1):
                b[x, y, z] = FOOT if y == 1 else skin(y)[0]
            if half: b[x, full + 1, z] = M + 'polished_blackstone_slab[type=bottom,waterlogged=false]'


def gate(b, size):
    """The closed gate, lit as a fan, at the back of an arched niche cut into the bell."""
    d = DOMES[size]; rf, zg = d['gate'], d['z']
    def arch(x): return int(math.sqrt(max(rf * rf - x * x, 0)) + .5)
    for x in range(-rf - 2, rf + 3):
        top = height(size, x, zg) // 2
        for y in range(1, top + 1): b[x, y, zg - 2] = b[x, y, zg - 1] = BLACK          # the sealed back
        for z in range(zg, 1):
            h = max(height(size, x, z) // 2, 0)
            if abs(x) <= rf:
                for y in range(1, arch(x) + 1): b[x, y, z] = AIR
                for y in range(arch(x) + 1, h + 1): b[x, y, z] = skin(y)[0]             # solid above the arch
            else:
                for y in range(1, h + 1): b[x, y, z] = skin(y)[0]                       # and on its two sides
    for x in range(-rf, rf + 1):
        for y in range(1, arch(x) + 1):
            rad, ang = math.hypot(x, y - 1), math.atan2(y - 1, x)
            ray = int(ang / math.pi * 13 + .5) % 2 == 0
            if rad > rf - 1.3: b[x, y, zg] = LINE[0]                                     # the frame of the fan
            elif abs(x) <= 1 and y <= rf - 3: b[x, y, zg] = IRON                         # the two leaves, shut
            elif rad < rf * .45: b[x, y, zg] = BARS if ray else LAMP
            elif ray: b[x, y, zg] = IRON
            else: b[x, y, zg - 1], b[x, y, zg] = LAMP, BARS
    for y in range(1, rf - 2): b[0, y, zg] = BLACK                                       # the dark joint of the leaves
    for x in (-rf - 1, rf + 1):
        for y in range(1, arch(rf - 2) + 3): b[x, y, zg + 1] = LINE[0]


def fires(b, size):
    """Two lit mouths beside the gate, each with its smoke."""
    d = DOMES[size]; cz = centre(size); w = 2 if size == 'large' else 1
    for side in (-1, 1):
        x0 = side * d['side']
        # where the face of the bell is four blocks high, from the front
        z0 = next(z for z in range(1, cz, -1) if height(size, x0, z) >= 8)
        for x in range(x0 - w, x0 + w + 1):
            for z in range(z0, z0 + 8):
                h = height(size, x, z) // 2
                for y in range(1, 4): b[x, y, z] = AIR
                b[x, 0, z] = BLACK
                if h > 3: b[x, 3, z] = BARS if z > z0 + 1 else BLACK
            for y in range(1, 4): b[x, y, z0 - 1] = LAMP if y < 3 and abs(x - x0) < w else BLACK
            for y in range(4, height(size, x, z0 - 1) // 2 + 1): b[x, y, z0 - 1] = skin(y)[0]
            b[x, 3, z0] = BLACK
        for x in (x0 - w - 1, x0 + w + 1):
            for z in range(z0 - 1, z0 + 8):
                for y in range(1, min(3, height(size, x, z) // 2) + 1): b[x, y, z] = BLACK
        b[x0, 1, z0 + 1] = FIRE


def summit(b, size):
    """Lamps sunk under grates at the top, a short mast, two smoking stacks. No beacon: nothing to take."""
    d = DOMES[size]; cz = centre(size); top = height(size, 0, cz) // 2
    k = 2 if size == 'large' else 1
    for x in range(-k, k + 1):
        for z in range(cz - k, cz + k + 1):
            if (abs(x), abs(z - cz)) != (0, 0): b[x, top, z], b[x, top - 1, z], b[x, top - 2, z] = BARS, LAMP, BLACK
    for y in range(top + 1, top + 3 + k): b[0, y, cz] = IRON
    b[0, top + 3 + k, cz] = M + 'end_rod[facing=up]'
    for side in (-1, 1):
        x, z = side * round(d['r'] * .36), cz + round(d['r'] * .2)
        y = height(size, x, z) // 2
        for i in (-1, 0, 1):
            for kk in (-1, 0, 1):
                for yy in range(y - 2, y + 1): b[x + i, yy, z + kk] = BLACK
        b[x, y, z], b[x, y + 1, z] = FIRE, AIR


def paving(z, x):
    return BLACK if z % 5 == 0 else (SLAB_B if (abs(x) > 2) != (z % 10 < 5) else SLAB_A)      # dark joints only


def way(b, size):
    """The causeway: three slab bands, two dark slots, rounded ribs outside. For the small dome, a short forecourt."""
    d = DOMES[size]; z1, z2 = d['z'] + 1, d['end']
    for z in range(z1, z2 + 1):
        for x in range(-8, 9):
            a = abs(x)
            for y in range(-DEPTH, 1): b[x, y, z] = BLACK
            for y in range(1, 6 if z <= 0 else 4):
                if z > 0 or a <= d['gate']: b[x, y, z] = AIR
            if a <= 2 or 4 <= a <= 5:                      # the bands
                b[x, 1, z] = BLACK; b[x, 2, z] = paving(z, x)
                if z > z2 - 3: b[x, 2, z] = M + 'polished_deepslate_slab[type=bottom,waterlogged=false]'
            elif a == 3:                                   # the slots; a step now and then to climb out
                if z % 12 == 6: b[x, 1, z] = BLACK
            elif z % 4 < 2:                                # the ribs, rounding down to the plain
                if a < 8: b[x, 1, z] = RIB
                if a == 6: b[x, 2, z] = f'{M}polished_deepslate_slab[type=bottom,waterlogged=false]'
                if a == 8: b[x, 1, z] = M + 'deepslate_tile_slab[type=bottom,waterlogged=false]'
    for x in range(-d['gate'] - 2, d['gate'] + 3):         # the forecourt on both sides of the causeway: no hole before the gate
        for z in range(d['z'] + 1, 9):
            if abs(x) <= 8: continue
            for y in range(-DEPTH, 1): b[x, y, z] = BLACK if y < 0 else paving(z, x)


def build(size):
    """The whole place in design coordinates."""
    b = {}
    shell(b, size); way(b, size); gate(b, size); summit(b, size); fires(b, size)
    inside.furnish(b, size, DOMES[size])     # before connect(): the bars and walls of the rooms join too
    connect(b)
    inside.lights(b, DOMES[size])
    return b


def cut(size, b=None):
    """{piece: its blocks}, design coordinates."""
    b = b or build(size)
    out = {n: {} for n in PIECES[size]}
    for (x, y, z), s in b.items():
        n = next((n for n, (x1, x2, z1, z2) in PIECES[size].items() if x1 <= x <= x2 and z1 <= z <= z2), None)
        if n is None: raise ValueError(f'{size}: block outside every piece at {(x, y, z)} {s}')
        out[n][x, y, z] = s
    return out


def name(size, piece): return f'giedi_dome_{size}_{piece}'


def footprint(size):
    """Of the start piece, for ClearOfPlacement.Footprint: template size, then the whole place from its corner."""
    parts = cut(size)
    lo = [min(k[i] for k in parts['gate']) for i in range(3)]
    hi = [max(k[i] for k in parts['gate']) for i in range(3)]
    every = [k for p in parts.values() for k in p]
    return (hi[0] - lo[0] + 1, hi[2] - lo[2] + 1, min(k[0] for k in every) - lo[0], min(k[2] for k in every) - lo[2],
            max(k[0] for k in every) - lo[0], max(k[2] for k in every) - lo[2])


def racks(f, size, piece, lo):
    """The arms on the racks: fixed item displays, turned flat (the item's own fixed pose is a diagonal)."""
    x1, x2, z1, z2 = PIECES[size][piece]
    def floats(*v): return nbtlib.List[nbtlib.Float]([nbtlib.Float(q) for q in v])
    for x, y, z, item, yaw in inside.DISPLAYS.get(size, ()):
        if not (x1 <= math.floor(x) <= x2 and z1 <= math.floor(z) <= z2): continue
        at = (x - lo[0], y - lo[1], z - lo[2])
        f['entities'].append(nbtlib.Compound({
            'pos': nbtlib.List[nbtlib.Double]([nbtlib.Double(q) for q in at]),
            'blockPos': nbtlib.List[nbtlib.Int]([nbtlib.Int(math.floor(q)) for q in at]),
            'nbt': nbtlib.Compound({
                'id': nbtlib.String(M + 'item_display'), 'item_display': nbtlib.String('fixed'),
                'item': nbtlib.Compound({'id': nbtlib.String(item), 'count': nbtlib.Int(1)}),
                'Rotation': floats(yaw, 0),
                'transformation': nbtlib.Compound({'translation': floats(0, 0, 0), 'scale': floats(1, 1, 1),
                                                   'left_rotation': floats(0, 0, -0.38268, 0.92388),
                                                   'right_rotation': floats(0, 0, 0, 1)})})}))


def save(size, out):
    parts = cut(size)
    structlib.OUT = out
    for piece, blocks in parts.items():
        t = structlib.T(); t.b = dict(blocks); n = name(size, piece)
        for at, (_, loot) in inside.CHESTS[size].items():
            if at in blocks: t.nbt[at] = loot
        for at in inside.BANNERS[size]:
            if at in blocks: t.nbt[at] = '#harkonnen'
        for x, y, z, tag in inside.MARKS[size]:
            if (x, y, z) in blocks: t.mark(x, y, z, tag)
        t.save(n)
        path = f'{out}/{n}.nbt'; f = nbtlib.load(path)
        lo = [min(k[i] for k in blocks) for i in range(3)]
        racks(f, size, piece, lo)
        for e in f['entities']:                     # the workers are dune_domes.js's: the loop of the camps must not eat them
            tags = [str(v) for v in e['nbt'].get('Tags', ())]
            if any(v.startswith('gdm_') for v in tags):
                e['nbt']['Tags'] = nbtlib.List[nbtlib.String]([nbtlib.String(v) for v in tags if v != 'dune_spawn'])
        joints = [(face, x, z, other, f'dune:giedi_dome_{size}/{other}') for a, other, face, x, z in JOINTS[size] if a == piece]
        joints += [(BACK[face], x + STEP[face][0], z + STEP[face][1], piece, M + 'empty') for a, other, face, x, z in JOINTS[size] if other == piece]
        for face, x, z, other, pool in joints:
            at = [x - lo[0], -lo[1], z - lo[2]]
            i = next(q for q in f['blocks'] if [int(v) for v in q['pos']] == at)
            was = blocks[x, 0, z]
            child = other if pool != M + 'empty' else None
            f['palette'].append(nbtlib.Compound({'Name': nbtlib.String(M + 'jigsaw'), 'Properties': nbtlib.Compound({'orientation': nbtlib.String(face + '_up')})}))
            i['state'] = nbtlib.Int(len(f['palette']) - 1)
            i['nbt'] = nbtlib.Compound({k: nbtlib.String(v) for k, v in {
                'id': M + 'jigsaw', 'name': M + 'empty' if child else f'dune:giedi_dome/{piece}',
                'target': f'dune:giedi_dome/{child}' if child else M + 'empty',
                'pool': pool, 'final_state': was, 'joint': 'aligned'}.items()})
        with open(path, 'wb') as o, gzip.GzipFile('', 'wb', mtime=0, fileobj=o) as g: f.write(g)       # same input, same bytes


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'server', 'kubejs', 'data', 'dune', 'structure')
    for size in DOMES:
        save(size, out); print(size, 'footprint', footprint(size))
