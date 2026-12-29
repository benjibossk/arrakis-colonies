"""Salusa Secundus, the workshop where the vine is made into shigawire. The place and its people are our invention.
Usage: python -X utf8 tools/place_salusa_workshop.py [outdir]
A long low house against the rock, one roof slope, two rows of frames where the wire dries, a plot where nothing grows yet.
Axes: +z (south) is the entrance, y = 0 the ground layer, people stand at y = 1. The markers are read by dune_salusafolk.js."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import nbtlib
import structlib
from place_salusa import grain, rock
from voxkit import V, AIR

M = 'minecraft:'
NAME = 'salusa_workshop'
PLOT = [(x, z) for z in (5, 7) for x in (3, 5, 7)]


def inside(x, z): return 1.05 - (x / 12.5) ** 2 - (z / 9.5) ** 2


def workshop():
    v = V()
    for x in range(-12, 13):                                         # the floor, and the hill cut back above it, less at the rim
        for z in range(-8, 10):
            q = inside(x, z)
            if q < 0: continue
            g = grain(x, 0, z)
            v.set(x, 0, z, M + ('gravel' if g < 3 else 'cobbled_deepslate' if g < 8 else 'polished_deepslate'))
            for y in range(1, 2 + min(5, int(q * 9))): v.set(x, y, z, AIR)
    for x in range(-9, 10):                                          # the long house
        for z in (-7, -6):
            for y in range(1, 7): v.set(x, y, z, rock(x, y, z)[0])
        for z in range(-5, 0): v.fill(x, 1, z, x, 5, z, AIR); v.set(x, 0, z, M + 'polished_deepslate')
        for y in range(1, 5): v.set(x, y, -1, rock(x, y, -1)[0] if x % 4 in (0, 3) or y in (1, 4) else M + 'iron_bars')
        for i, z in enumerate(range(-7, 2)): v.set(x, 7 - (i + 1) // 3, z, M + 'deepslate_tiles')
    for s in (-9, 9):
        for z in range(-5, -1):
            for y in range(1, 6): v.set(s, y, z, rock(s, y, z)[0])
    for x in (-1, 0, 1):                                             # the way in
        for y in (1, 2, 3): v.set(x, y, -1, AIR)
    for x in (-6, -2, 2, 6): v.set(x, 5, -4, M + 'soul_lantern[hanging=true]')
    for x in (-7, 7): v.set(x, 1, -5, M + 'barrel[facing=up]')
    for x in (-5, 5): v.set(x, 1, -5, M + 'loom[facing=south]')
    for s, z in ((-1, 3), (1, 3), (-1, 6)):                          # frames: posts, a beam, the wire hung to dry
        a, b = sorted((s * 3, s * 9))
        for x in (a, b):
            for y in (1, 2, 3): v.set(x, y, z, M + 'deepslate_tile_wall')
        for x in range(a, b + 1): v.set(x, 4, z, M + 'dark_oak_slab[type=bottom]')
        for x in range(a + 1, b):
            for y in ((2, 3) if (x + z) % 2 else (3,)): v.set(x, y, z, M + 'chain[axis=y]')
    for z in (5, 7):                                                 # the plot: two rows, dead stalks between the empty places
        for x in range(3, 8): v.set(x, 0, z, M + 'coarse_dirt')
        for x in (4, 6): v.set(x, 1, z, M + 'dead_bush')
    v.set(0, 1, 5, M + 'campfire[facing=north,lit=true]')
    for x, z in ((-11, 1), (-10, 1), (11, 1), (10, 0)): v.set(x, 1, z, M + 'barrel[facing=up]')
    v.mark(0, 1, 2, 'slh_workshop')
    v.mark(-1, 1, 6, 'slh_at_convict')
    v.mark(-3, 1, -4, 'slh_at_spinner')
    v.mark(5, 1, 6, 'slh_at_gardener')
    v.mark(2, 1, 1, 'slh_at_guard')
    for x, z in PLOT: v.mark(x, 1, z, 'slh_bed')
    return v


if __name__ == '__main__':
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
    workshop().save(NAME)
    path = f'{structlib.OUT}/{NAME}.nbt'                             # V.save tags every marker dune_spawn, and dune_camps.js kills those it does not know
    f = nbtlib.load(path)
    for e in f['entities']:
        e['nbt']['Tags'] = nbtlib.List[nbtlib.String]([t for t in e['nbt']['Tags'] if t != 'dune_spawn'])
    f.save()
