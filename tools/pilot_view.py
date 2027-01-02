"""What a seated pilot sees straight ahead: a narrow fan of rays from the eyes to the north, through a grid of blocks.

Used by the ship generators (`open_view` turns what stands in the way into the glass of the cabin) and by test_pilot_view.py,
which reads the structures written by them. Standard library only."""
import math
from collections import Counter

EYE = 1.3                                               # eyes of a seated player above the bottom of the seat block
YAW, PITCH = tuple(range(-12, 13, 2)), (0, 2, 4, 6, 8)  # degrees around straight ahead, pitch > 0 looks up; under that is the dashboard


def name(state): return state.split('[')[0].split(':')[-1]


def clear(state): return name(state) in ('air', 'cave_air', 'light') or name(state).endswith(('glass', 'glass_pane'))


def first_solid(blocks, seat, yaw, pitch, reach=70):
    """First block that is neither glass nor air met by one ray, or None. A slab or a stair counts as solid."""
    a, e = math.radians(yaw), math.radians(pitch); last = None
    d = (math.sin(a) * math.cos(e), math.sin(e), -math.cos(a) * math.cos(e)); eye = (seat[0] + .5, seat[1] + EYE, seat[2] + .5)
    for i in range(1, reach * 50):
        c = tuple(math.floor(p + q * i / 50) for p, q in zip(eye, d))
        if c != last and c in blocks and not clear(blocks[c]): return c
        last = c
    return None


def in_the_way(blocks, seat):
    """{block: number of rays it stops}"""
    return Counter(c for p in PITCH for w in YAW if (c := first_solid(blocks, seat, w, p)))


def inside(blocks, c):
    """Does this block close a room? The generators keep the air of the rooms as a block."""
    return any(name(blocks.get(tuple(c[i] + s * (i == k) for i in range(3)), 'none')) == 'air' for k in range(3) for s in (-1, 1))


def open_view(blocks, seats, default, recess=False):
    """Every block in the way of a seat becomes the glass already used most around it. Returns what was replaced.
    recess: what stands right in front of a new pane is taken away instead, for the thick trims of the big hulls."""
    done = {}; panes = {}
    for x, y, z in seats:
        near = Counter(st for (a, b, c), st in blocks.items() if abs(a - x) < 7 and -1 <= b - y < 5 and -9 < c - z < 2 and name(st).endswith('glass'))
        glass = near.most_common(1)[0][0] if near else default
        while hit := in_the_way(blocks, (x, y, z)):
            for c in sorted(hit, key=lambda c: -c[2]):
                done[c] = blocks[c]
                if recess and (c[0], c[1], c[2] + 1) in done and not inside(blocks, c): del blocks[c]
                else: blocks[c] = panes[c] = glass
    for (x, y, z), glass in list(panes.items()):        # no lone post left between two new panes
        for n in (2, 3):
            if (x + n, y, z) in panes:
                for q in range(x + 1, x + n):
                    c = (q, y, z)
                    if c in blocks and not clear(blocks[c]): done[c] = blocks[c]; blocks[c] = glass
    return done
