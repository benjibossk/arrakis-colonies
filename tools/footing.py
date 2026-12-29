"""A seat for a building that must not ask the worldgen to shape the ground (the same idea as the Mother School, for any
floor plan): a ragged footing of rock under the rim of the floor for the low side, and for the high side the hill cut
back above it, in steps. The floor is whatever columns the caller names; only cells still empty are cut."""
import math
import numpy as np
from voxkit import AIR
from place_wallach import noise, bedrock, st, M

SIDE4 = ((1, 0), (-1, 0), (0, 1), (0, -1))


def footing(v, floor, top=-1, deep=16, spread=7, cut=18, rock=bedrock, seed=0):
    """floor = set of (x, z); top = the lowest y the floor itself is built at; the footing goes down to top+1-deep.
    The cutting starts above top+2 (the floor plus the first step) and ends at top+1+cut."""
    low = top + 1 - deep
    rim = {k for k in floor if any((k[0] + i, k[1] + j) not in floor for i, j in SIDE4)}
    shell = {k for k in floor if k in rim or any((k[0] + i, k[1] + j) in rim for i, j in SIDE4)}
    for x, z in shell:                                            # a shell: what it closes in is never seen
        for y in range(low, top + 1):
            if v.get(x, y, z) is None: v.set(x, y, z, rock(x, y, z))
    ex, ez = np.array([k[0] for k in rim]), np.array([k[1] for k in rim])
    for x in range(int(ex.min()) - spread, int(ex.max()) + spread + 1):
        for z in range(int(ez.min()) - spread, int(ez.max()) + spread + 1):
            out = 0 if (x, z) in floor else float(np.sqrt(((ex - x) ** 2 + (ez - z) ** 2).min()))
            if out:
                if out > 1.5 + (spread - 1.5) * noise(x, z, 5, 73 + seed): continue
                y2 = top + 1 - int(out * (1 + 1.6 * noise(x, z, 4, 79 + seed)) + 2 * noise(x, z, 3, 83 + seed))
                for y in range(low, max(low, min(top, y2)) + 1):
                    if v.get(x, y, z) is None: v.set(x, y, z, rock(x, y, z))
            for y in range(top + 2 + int(out * 2), top + 2 + cut):
                if v.get(x, y, z) is None: v.set(x, y, z, AIR)


def flight(v, xs, z, step, floor_y=0, deep=16, rock=bedrock, stair=M + 'stone_brick_stairs', cut=18):
    """A flight from the floor edge (last floor row z, outer side towards step = +1 south / -1 north) down to the low side,
    over the columns xs. Its first tread is level with the floor blocks at floor_y.
    Nothing is cut below the floor: where the ground is higher than a step, the step stays buried and one walks out on the
    ground. A higher hill is cut one block a step."""
    facing = 'north' if step > 0 else 'south'
    for n in range(1, deep + 1):
        for x in xs:
            zz = z + n * step
            for y in range(floor_y - deep, floor_y + 1 - n): v.set(x, y, zz, rock(x, y, zz))
            v.set(x, floor_y + 1 - n, zz, st(stair, facing))
            for y in range(floor_y + n, floor_y + cut + 1): v.set(x, y, zz, AIR)


def trench(b, front):
    """Cells cut below the paving before the door (floor at 0, door to the south): on level ground, a pit and a blind tunnel."""
    return [k for k, s in b.items() if k[2] > front and abs(k[0]) <= 2 and k[1] < 1 and s == AIR]


def seated(b, floor, door, foot, conf, T, top=-1, head=14):
    """What is wrong with the seat (generator coordinates), as short sentences. door/foot = cells a person must walk
    between, from the low side."""
    bad = []
    rim = [k for k in floor if any((k[0] + i, k[1] + j) not in floor for i, j in SIDE4)]
    hang = [k for k in rim if any(b.get((k[0], y, k[1]), AIR) == AIR for y in range(top - 11, top + 1))]
    if hang: bad.append(f'it floats over lower ground: {len(hang)} rim columns with no rock 12 blocks down')
    void = sum(1 for x, z in floor for y in range(top + 2, top + 2 + head) if (x, y, z) not in b)
    if void: bad.append(f'the hill would stay inside: {void} cells left to the terrain')
    mn = [min(k[i] for k in b) for i in range(3)]
    t = {(x - mn[0], y - mn[1], z - mn[2]): s for (x, y, z), s in b.items()}
    if tuple(door[i] - mn[i] for i in range(3)) not in T.walk(t, tuple(foot[i] - mn[i] for i in range(3)), jump=False):
        bad.append('no way up to the door from the low side')
    apron = {}
    for (x, y, z), s in b.items():
        if y <= top and s != AIR and (x, z) not in floor: apron[(x, z)] = max(y, apron.get((x, z), -999))
    xs, zs = [k[0] for k in floor], [k[1] for k in floor]
    box = (max(x for x, z in apron) - min(x for x, z in apron) + 1) * (max(z for x, z in apron) - min(z for x, z in apron) + 1) if apron else 0
    if len(set(apron.values())) < 5 or len(apron) + len(floor) > box * .93: bad.append('the footing is a box, not broken rock')
    if conf['terrain_adaptation'] != 'none': bad.append('the worldgen shapes the ground round it')
    low = min(y for x, y, z in b)
    want = low - 1          # y = 0 lands one under the surface block: people walk where the top block was
    if conf['start_height']['absolute'] != want: bad.append(f"ground level: start_height {conf['start_height']['absolute']}, lowest layer {low}")
    return bad
