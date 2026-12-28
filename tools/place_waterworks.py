"""The waterworks of the Fremen: the common cistern of a sietch and the qanat ring that turns the worm.
Usage: python -X utf8 tools/place_waterworks.py [outdir]
Templates (place template dune:<name>): sietch_cistern, qanat_barrier_straight, _corner, _pump, _bridge, _dry and
qanat_barrier_ring (all of them put together). Built from the blocks of Create, Create Deco, dunemm and the pack.
x east, z south. Checks: tools/test_waterworks.py. Barrier rule of the game: nothing solid may cross the canal."""
import os, sys
import structlib
from voxkit import V, connect

AIR = 'minecraft:air'
WATER, FALL = 'minecraft:water[level=0]', 'minecraft:water[level=8]'
C, CD = 'create:', 'createdeco:'
ROCK, CUT, BRICK, POL = C + 'ochrum', C + 'cut_ochrum', C + 'cut_ochrum_bricks', C + 'polished_cut_ochrum'
LAYER, SCORIA, DRIP = C + 'layered_ochrum', C + 'cut_scoria_bricks', C + 'cut_dripstone'
PILLAR = C + 'ochrum_pillar[axis=y]'
WALL = C + 'cut_ochrum_brick_wall'
GLOBE, GLASS, CASING = 'dune:glowglobe', C + 'framed_glass', C + 'copper_casing'
TANK = C + 'fluid_tank[bottom=true,shape=window,top=true]'
OFF = {'north': (0, 0, -1), 'south': (0, 0, 1), 'west': (-1, 0, 0), 'east': (1, 0, 0), 'up': (0, 1, 0), 'down': (0, -1, 0)}


def stair(block, facing, half='bottom', wet=False):
    return f'{block}_stairs[facing={facing},half={half}' + (',waterlogged=true]' if wet else ']')


def pipe(*sides):
    return C + 'fluid_pipe[' + ','.join(f'{d}={str(d in sides).lower()}' for d in sorted(OFF)) + ']'


def door(v, x, y, z, facing, kind=C + 'copper_door'):
    for i, half in enumerate(('lower', 'upper')):
        v.set(x, y + i, z, f'{kind}[facing={facing},half={half},hinge=left,open=false]')


def lamp(colour, facing, lit):
    return f'{CD}{colour}_copper_lamp[facing={facing},inverted=false,lit={str(lit).lower()},waterlogged=false]'


# ---------- the cistern ----------
# Hall 21 x 21 x 14 inside (x, z in 0..20). Basin 13 x 13 (4..16), 7 deep (y 1..7). Walkway 3 wide, feet at y 8.
# Water stands at y 4: the second of the three tiers (bands at y 2, 4, 6).
LEVEL = 4
BANDS = {2: SCORIA, 4: DRIP, 6: POL}


def cistern():
    v = V()
    inbasin = lambda x, z: 4 <= x <= 16 and 4 <= z <= 16
    ring = lambda x, z: 3 <= x <= 17 and 3 <= z <= 17 and not inbasin(x, z)
    # bed, basin walls with the tier bands, rock under the walkway
    for x in range(-1, 22):
        for z in range(-1, 22):
            v.set(x, 0, z, BRICK if inbasin(x, z) else ROCK)
            if inbasin(x, z):
                for y in range(1, 15): v.set(x, y, z, WATER if y <= LEVEL else AIR)
                continue
            for y in range(1, 7): v.set(x, y, z, BANDS.get(y, CUT) if ring(x, z) else ROCK)
            edge = x in (-1, 21) or z in (-1, 21)
            v.set(x, 7, z, POL if ring(x, z) else BRICK if x in (0, 20) or z in (0, 20) else CUT)
            if not edge:
                for y in range(8, 15): v.set(x, y, z, AIR)
    # chevron stairs on the west and east faces: they go down from both corners and meet in the middle. Dark treads:
    # the V is the scale by which the level of the water is read
    for x in (4, 16):
        for i in range(13):
            z, top = 4 + i, 7 - min(i, 12 - i)
            for y in range(1, top): v.set(x, y, z, LAYER if y in BANDS else CUT)
            if i in (0, 12): v.set(x, top, z, SCORIA)
            else: v.set(x, top, z, stair(C + 'cut_scoria_brick', 'north' if i <= 6 else 'south', wet=top <= LEVEL))
    # the gauge post in the middle of the water, banded, with its own globe
    for y in range(1, 10): v.set(10, y, 10, BANDS.get(y, PILLAR))
    v.set(10, 10, 10, GLOBE)
    # low light just above the water, in niches of the north and south faces
    for x in (6, 10, 14):
        for z in (3, 17):
            v.set(x, 5, z, GLOBE)
    # posts along the two faces that have no stairs
    for x in (6, 10, 14):
        for z in (3, 17): v.set(x, 8, z, WALL)
    # walls: brick foot, one dripstone band, pillars standing out, corbelled cornice
    for y in range(8, 15):
        course = BRICK if y == 8 else DRIP if y == 11 else LAYER if y == 13 else CUT
        for i in range(-1, 22):
            for x, z in ((i, -1), (i, 21), (-1, i), (21, i)): v.set(x, y, z, course)
    for i in (3, 7, 13, 17):
        for x, z in ((i, 0), (i, 20), (0, i), (20, i)):
            for y in range(8, 15): v.set(x, y, z, PILLAR)
    for i in range(0, 21):
        if i in (3, 7, 13, 17): continue
        for x, z, f in ((i, 0, 'north'), (i, 20, 'south'), (0, i, 'west'), (20, i, 'east')):
            v.set(x, 14, z, stair(C + 'cut_ochrum_brick', f, 'top'))
    # ceiling: ribs, dripstone panels, a sunk copper cross; globes on their suspensors
    for x in range(-1, 22):
        for z in range(-1, 22):
            rib = x in (3, 7, 13, 17) or z in (3, 7, 13, 17)
            v.set(x, 15, z, BRICK if rib else DRIP)
            if rib and 0 <= x <= 20 and 0 <= z <= 20 and (x in (3, 17) or z in (3, 17)): v.set(x, 14, z, C + 'cut_ochrum_brick_slab[type=top]')
    for x, z in ((5, 5), (15, 5), (5, 15), (15, 15), (10, 10)): v.set(x, 14, z, GLOBE)
    for i in (5, 10, 15):   # sconces between the pillars
        for x, z in ((i, 0), (i, 20), (0, i), (20, i)):
            if (x, z) not in ((5, 0), (10, 0), (10, 20), (0, 10), (20, 10)): v.set(x, 11, z, GLOBE)
    # the feed: a closed gutter from the north wall, then a glass pipe over the basin
    for z in range(0, 3): v.set(10, 7, z, WATER)
    v.set(10, 7, 3, C + 'glass_fluid_pipe[alt=false,axis=z]')
    v.set(10, 8, -1, pipe('south', 'up'))
    v.set(10, 9, -1, pipe('down', 'up'))
    v.set(10, 10, -1, CASING)
    # tanks and pump in two corners, valve handles on the wall
    for x, z in ((1, 1), (19, 19)):
        v.set(x, 8, z, C + 'fluid_tank[bottom=true,shape=window,top=false]')
        v.set(x, 9, z, C + 'fluid_tank[bottom=false,shape=window,top=true]')
    v.set(2, 8, 1, pipe('west', 'east'))
    v.set(3, 8, 1, C + 'mechanical_pump[facing=east]')
    v.set(4, 8, 1, pipe('west', 'down'))
    v.set(4, 7, 1, CASING)
    v.set(3, 9, 1, C + 'cogwheel[axis=x]')   # turned by hand: the hand crank beside it
    v.set(2, 9, 1, C + 'hand_crank[facing=west]')
    v.set(19, 8, 18, C + 'copper_valve_handle[facing=north]')
    # three tier doors, each to a small room; the lamp says whether the tier is reached
    rooms = (('west', (-1, 10), 'yellow', True), ('north', (5, -1), 'green', True), ('east', (21, 10), 'red', False))
    for side, (dx, dz), colour, lit in rooms:
        ox, _, oz = OFF[side]
        rx, rz = -oz, ox   # across the door
        at = lambda d, a: (dx + ox * d + rx * a, dz + oz * d + rz * a)
        for d in range(1, 5):
            for a in range(-2, 3):
                x, z = at(d, a)
                wall = d == 4 or abs(a) == 2
                v.set(x, 7, z, CUT)
                for y in range(8, 11): v.set(x, y, z, (BRICK if y == 8 else CUT) if wall else AIR)
                v.set(x, 11, z, BRICK)
                for y in range(0, 7): v.set(x, y, z, ROCK)
        door(v, dx, 8, dz, {'west': 'west', 'north': 'north', 'east': 'east'}[side])
        inward = {'west': 'east', 'north': 'south', 'east': 'west'}[side]
        x, z = dx - ox, dz - oz
        v.set(x, 10, z, lamp(colour, inward, lit))
        put = lambda d, a, y, st: v.set(at(d, a)[0], y, at(d, a)[1], st)
        put(2, 0, 10, GLOBE)
        if side == 'west':       # workshop
            put(3, -1, 8, C + 'item_drain'); put(3, 0, 8, CASING); put(3, 1, 8, C + 'fluid_tank[bottom=true,shape=window,top=true]')
            put(3, 0, 9, C + 'cogwheel[axis=y]')
        elif side == 'north':    # garden
            for a in (-1, 0, 1): put(3, a, 7, 'dunemm:farmsand'); put(3, a, 8, C + 'copper_scaffolding[bottom=false]' if a == 0 else C + 'brown_toolbox[facing=south,waterlogged=false]')
        else:                    # quarters
            for a in (-1, 0, 1): put(3, a, 8, C + 'brown_seat')
    # the lock of the entry: two baffles make a chicane, the door outside and the door of the hall
    for x in range(6, 15):
        for z in range(22, 29):
            edge = x in (6, 14) or z == 28
            v.set(x, 7, z, POL if not edge else CUT)
            for y in range(8, 11): v.set(x, y, z, (BRICK if y == 8 else CUT) if edge else AIR)
            v.set(x, 11, z, BRICK)
            for y in range(0, 7): v.set(x, y, z, ROCK)
    for x in range(7, 14):
        if x <= 11:
            for y in range(8, 11): v.set(x, y, 23, PILLAR if x == 11 else CUT)
        if x >= 9:
            for y in range(8, 11): v.set(x, y, 25, PILLAR if x == 9 else CUT)
    for y in (8, 9): v.set(10, y, 21, AIR)
    door(v, 10, 8, 21, 'south')
    door(v, 10, 8, 28, 'south')
    for x, z in ((8, 22), (13, 24), (7, 26), (12, 27)): v.set(x, 10, z, GLOBE)
    return v


# ---------- the qanat ----------
# Section across (z): 0 outer lip with its talus, 1..3 water, 4 inner lip. y 0 bed, y 1..2 water, y 3 lips.
# The ground of the desert is the top of y 2: the template goes three blocks under the feet.
def section(v, x, i):
    v.set(x, 0, 0, BRICK); v.set(x, 0, 4, BRICK)
    for z in (1, 2, 3):
        v.set(x, 0, z, LAYER if z == 2 else BRICK)
        v.set(x, 1, z, WATER); v.set(x, 2, z, WATER); v.set(x, 3, z, AIR)
    for z in (0, 4):
        v.set(x, 1, z, CUT); v.set(x, 2, z, SCORIA if i % 4 == 0 else BRICK)
    v.set(x, 3, 0, stair(C + 'cut_ochrum_brick', 'south'))
    v.set(x, 3, 4, CASING if i % 8 == 0 else POL)


def post(v, x, z):
    v.set(x, 3, z, WALL); v.set(x, 4, z, GLOBE)


def straight():
    v = V()
    for x in range(8): section(v, x, x)
    post(v, 0, 4)
    v.set(6, 3, 4, C + 'cut_ochrum_brick_slab[type=bottom]')
    return v


def corner():
    v = V()
    for x in range(5):
        for z in range(5):
            wet = (1 <= x <= 3 and z >= 1) or (1 <= z <= 3 and x >= 1)
            v.set(x, 0, z, BRICK)
            if wet:
                v.set(x, 1, z, WATER); v.set(x, 2, z, WATER); v.set(x, 3, z, AIR)
            else:
                v.set(x, 1, z, CUT); v.set(x, 2, z, BRICK)
    for i in range(5):
        v.set(i, 3, 0, stair(C + 'cut_ochrum_brick', 'south'))
        v.set(0, 3, i, stair(C + 'cut_ochrum_brick', 'east'))
    v.set(0, 3, 0, PILLAR); v.set(0, 4, 0, GLOBE)
    v.set(4, 3, 4, TANK)   # the level gauge, and the mouth of the inspection shaft
    return v


def bridge():
    """Two half bridges and a gap of one block: the player jumps it, the worm finds water all the way round."""
    v = straight()
    for x in (3, 4):
        v.set(x, 3, 1, C + 'cut_ochrum_brick_slab[type=top]')
        v.set(x, 3, 3, C + 'cut_ochrum_brick_slab[type=top]')
        v.set(x, 3, 0, POL); v.set(x, 3, 4, POL)
    for x in (2, 5): post(v, x, 0); post(v, x, 4)
    for y in (1, 2, 3):   # ladders out of the water, on both lips, clear of the pipes of the pump behind
        wet = 'true' if y < 3 else 'false'
        v.set(7, y, 1, f'{C}copper_ladder[facing=south,waterlogged={wet}]')
        v.set(7, y, 3, f'{C}copper_ladder[facing=north,waterlogged={wet}]')
    return v


def dry():
    """A broken length: closed at both ends, the canal empty and silted, a red lamp to see it from far."""
    v = straight()
    for x in range(8):
        for z in (1, 2, 3):
            for y in (1, 2): v.set(x, y, z, BRICK if x in (0, 7) else AIR)
    for x, z in ((1, 1), (2, 1), (2, 2), (4, 3), (5, 2), (6, 1), (6, 3)): v.set(x, 1, z, 'dunemm:rocksand_slab[type=bottom,waterlogged=false]')
    v.set(3, 1, 2, 'dunemm:rocksand'); v.set(5, 1, 3, 'dunemm:rocksand_stair[facing=west,half=bottom]')
    for y in (3, 4): v.set(3, y, 4, WALL)   # the mast of the alarm, over the height of the other posts
    v.set(3, 5, 4, lamp('red', 'up', True))
    v.set(6, 3, 4, AIR); v.set(6, 3, 0, AIR)   # fallen coping
    return v


def pump():
    """z 0 is the inner lip of the canal. A small wheel turns in a closed flume and drives the pump by a cogwheel."""
    v = V()
    for x in range(5):
        for z in range(5):
            for y in (0, 1, 2): v.set(x, y, z, BRICK if y == 0 or x in (0, 4) or z == 4 else CUT)
        v.set(x, 3, 0, POL)
    for x, z in ((0, 1), (4, 1), (0, 4), (4, 4)):
        v.set(x, 3, z, PILLAR); v.set(x, 4, z, PILLAR)
        v.set(x, 5, z, C + 'copper_shingle_slab[type=bottom]')
    for x, z in ((1, 4), (2, 4), (3, 4), (4, 2), (4, 3), (0, 2), (0, 3)): v.set(x, 5, z, C + 'copper_shingle_slab[type=bottom]')
    # suction and discharge, both in the canal
    v.set(1, 2, 0, pipe('north', 'south'))
    v.set(1, 2, 1, pipe('north', 'up'))
    v.set(1, 3, 1, pipe('down', 'south'))
    v.set(1, 3, 2, C + 'mechanical_pump[facing=north]')
    v.set(1, 3, 3, pipe('north', 'down'))
    v.set(1, 2, 3, pipe('up', 'east'))
    v.set(2, 2, 3, C + 'glass_fluid_pipe[alt=false,axis=x]')
    v.set(3, 2, 3, pipe('west', 'north'))
    v.set(3, 2, 2, C + 'glass_fluid_pipe[alt=false,axis=z]')
    v.set(3, 2, 1, C + 'glass_fluid_pipe[alt=false,axis=z]')
    v.set(3, 2, 0, pipe('north', 'south'))
    # the drive: wheel and cogwheel on one axle, the cogwheel meshing with the pump below it
    v.set(1, 4, 2, C + 'cogwheel[axis=z]')
    v.set(1, 4, 3, C + 'water_wheel[facing=south]')
    v.set(2, 3, 3, BRICK)
    v.set(2, 4, 3, FALL); v.set(2, 5, 3, WATER)
    for x, z in ((3, 3), (2, 2), (2, 4)):
        v.set(x, 3, z, CASING); v.set(x, 4, z, GLASS); v.set(x, 5, z, GLASS)
    v.set(1, 5, 3, GLASS); v.set(1, 3, 4, CASING)
    v.set(3, 3, 1, C + 'fluid_tank[bottom=true,shape=window,top=true]')
    v.set(3, 4, 1, C + 'copper_valve_handle[facing=up]')
    v.set(4, 3, 2, C + 'cut_ochrum_brick_wall'); v.set(4, 4, 2, GLOBE)
    return v


PARTS = {'straight': straight, 'corner': corner, 'bridge': bridge, 'dry': dry, 'pump': pump}

# ---------- putting the ring together, the way `place template <name> x y z <rotation>` does it ----------
TURN = {'none': 0, 'clockwise_90': 1, '180': 2, 'counterclockwise_90': 3}
NEXT = {'north': 'east', 'east': 'south', 'south': 'west', 'west': 'north'}


def turned(st, n):
    name, _, props = st.partition('[')
    if not props or not n: return st
    p = dict(kv.split('=') for kv in props[:-1].split(','))
    for _ in range(n):
        p = {NEXT.get(k, k): (NEXT.get(w, w) if k == 'facing' else {'x': 'z', 'z': 'x'}.get(w, w) if k == 'axis' else w) for k, w in p.items()}
    return name + '[' + ','.join(f'{k}={w}' for k, w in sorted(p.items())) + ']'


def turn(x, z, n):
    return ((x, z), (-z, x), (-x, -z), (z, -x))[n]


# (part, x, z, rotation) from the north-west corner of the ring, in the order to place them; 26 x 26 outside
RING = [('corner', 0, 0, 'none'), ('corner', 25, 0, 'clockwise_90'), ('corner', 25, 25, '180'), ('corner', 0, 25, 'counterclockwise_90'),
        ('straight', 5, 0, 'none'), ('straight', 13, 0, 'none'),
        ('straight', 25, 5, 'clockwise_90'), ('straight', 25, 13, 'clockwise_90'),
        ('bridge', 12, 25, '180'), ('straight', 20, 25, '180'),
        ('straight', 0, 12, 'counterclockwise_90'), ('straight', 0, 20, 'counterclockwise_90'),
        ('pump', 11, 4, 'none'), ('pump', 21, 11, 'clockwise_90'), ('pump', 14, 21, '180'), ('pump', 4, 14, 'counterclockwise_90')]


def ring(layout=RING):
    v = V()
    for name, ox, oz, rot in layout:
        n = TURN[rot]
        part = PARTS[name]()
        connect(part.b)
        for (x, y, z), st in part.b.items():
            dx, dz = turn(x, z, n)
            v.set(ox + dx, y, oz + dz, turned(st, n))
    return v


def templates():
    out = {'sietch_cistern': cistern(), 'qanat_barrier_ring': ring()}
    for name, make in PARTS.items(): out['qanat_barrier_' + name] = make()
    return out


if __name__ == '__main__':
    here = os.path.dirname(os.path.abspath(__file__))
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, '..', 'server', 'kubejs', 'data', 'dune', 'structure')
    for name, v in templates().items():
        # the ring is already connected, part by part: connecting again would join neighbouring walls
        structlib.T.save(v, name) if name == 'qanat_barrier_ring' else v.save(name)
