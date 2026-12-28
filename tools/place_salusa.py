"""Salusa Secundus, the prison planet where the Sardaukar are made: the parade ground of a legion and a round prison held by its convicts.
Usage: python -X utf8 tools/place_salusa.py [outdir] [salusa_parade] [salusa_prison]
From the 2021 film: a dark plateau under the rain, bare black rock, a parade floor with rank on rank, a faceted stand over the troops, a cold light in slits.
Axes: x = 0 is the axis of symmetry, +z (south) is the entrance, y = 0 the ground layer, people stand at y = 1."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import structlib
from voxkit import V, AIR, box, inter, plane, union, fam

M = 'minecraft:'
TILE, BRICK, POL = fam(M + 'deepslate_tiles'), fam(M + 'deepslate_bricks'), fam(M + 'polished_deepslate')
RAW, TUFF, DARK, LINE = fam(M + 'cobbled_deepslate'), fam(M + 'polished_tuff'), M + 'polished_blackstone', M + 'polished_andesite'
BASALT, BLACK = fam(M + 'smooth_basalt'), fam(M + 'blackstone')
WALL, BARS, GLOW, PLANK = M + 'deepslate_tile_wall', M + 'iron_bars', M + 'sea_lantern', M + 'dark_oak_planks'
STAIR = M + 'deepslate_tile_stairs'


def st(b, facing, half='bottom'): return f'{b}[facing={facing},half={half}]'
def lamp(hang=True): return f'{M}soul_lantern[hanging={"true" if hang else "false"}]'
def grain(x, y, z): return (x * 7 + y * 13 + z * 5 + (x * z + y) % 7) % 11
def rock(x, y, z):
    """Horizontal courses, one lighter band every nine blocks, rough at the foot."""
    if y % 9 == 8: return TUFF
    return BRICK if y % 9 in (0, 7) else RAW if y < 4 and grain(x, y, z) < 3 else TILE
def leaning(x1, z1, x2, z2, h, front=.15, side=.1, back=.05):
    """A mass whose faces lean inwards; z2 is the front."""
    return inter(box(x1, 1, z1, x2, h, z2), plane(0, front, 1, z2 + front), plane(1, side, 0, x2 + side), plane(-1, side, 0, -x1 + side), plane(0, back, -1, -z1 + back))
def flight(v, xs, z, y, n, dz, solid=True):
    """n steps from the floor y (feet), going up towards dz."""
    for i in range(n):
        for x in xs:
            v.set(x, y + i, z + i * dz, st(STAIR, 'north' if dz < 0 else 'south'))
            if solid and i: v.fill(x, y, z + i * dz, x, y + i - 1, z + i * dz, TILE[0])
            for j in (1, 2, 3): v.set(x, y + i + j, z + i * dz, AIR)


def wave(x, z, k=1.0):
    """Smooth value in -1..1, the same on every run."""
    return (math.sin(x * .37 * k + z * .21 * k) + math.sin(x * .13 * k - z * .43 * k + 1.7) + math.sin((x + z) * .71 * k + 4.0)) / 3
def crag(x, y, z):
    """Bare wet rock: tilted beds of dark stone, no courses of a mason."""
    bed = (y + int(2.5 * wave(x, z)) + x // 11) % 8
    patch = wave(x + y, z - 2 * y, 1.4)
    if bed == 5: return TUFF if patch < .2 else RAW
    if bed in (1, 2): return RAW
    return BASALT if bed > 5 and patch > .25 else BLACK if patch < -.35 else TILE if patch < .1 else RAW
def outcrop(v, cx, cz, rx, rz, h):
    """A bare knuckle of rock coming out of the plateau."""
    for x in range(cx - rx - 1, cx + rx + 2):
        for z in range(cz - rz - 1, cz + rz + 2):
            if abs(x) > 32 or abs(z) > 28: continue
            q = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2 - .35 * wave(x, z, 2.3)
            if q >= 1: continue
            for y in range(1, int(h * (1 - q) ** .6 + 1.5 * wave(z, x, 3.1)) + 1): v.set(x, y, z, crag(x, y, z)[0])
def pedestal(v, cz, h):
    """The faceted stand in the middle of the ranks: eight faces that close as they rise, one man sees the whole legion from it."""
    for y in range(1, h + 1):
        r = 3.4 - 1.7 * min(1, y / (h - 2)) if y < h else 2.2
        for x in range(-4, 5):
            for z in range(-4, 5):
                if max(abs(x), abs(z), (abs(x) + abs(z)) / 1.45) > r: continue
                rib = x == 0 or z == 0
                v.set(x, y, cz + z, M + 'polished_blackstone_bricks' if y == h else M + 'polished_basalt[axis=y]' if rib else POL[0])

def parade():
    v = V()
    for x in range(-32, 33):
        for z in range(-28, 29):
            wet = wave(x, z, .8)
            b = BLACK[0] if wet > .34 else M + 'smooth_basalt' if wet < -.42 else TILE[0] if x % 6 and z % 6 else BRICK[0]
            squad = z > -2 and z < 22 and 3 <= abs(x) <= 25 and abs(x) not in (13, 14, 15) and z not in (9, 10, 11)
            if abs(x) <= 1: b = DARK if x == 0 else POL[0]                            # the way to the tribune
            elif squad and x % 2 == 0 and z % 3 == 0: b = LINE                        # one mark for each soldier, rank on rank
            elif wet > .55 and abs(x) < 31 and abs(z) < 27 and (z > 22 or abs(x) > 26): b = M + 'water'   # the rain stays on the edges
            v.set(x, 0, z, b)
    # the rock the barracks are cut into: a broken black ridge over the plateau, no windows but two long slits
    for x in range(-29, 30):
        edge = 1 if abs(x) < 24 else 1 - (abs(x) - 23) / 8
        top = (21 + 5 * wave(x, 3, .55) + 2.5 * wave(x, 9, 1.9) + 4 * min(1, abs(x) / 20)) * edge
        for z in range(-28, -10):
            for y in range(1, int(top + 3 * wave(x, z, 1.6)) + 1):
                front = -12.6 - .17 * y + 1.3 * wave(x, y, 1.3)
                if z > front or z < -28 + .08 * y: continue
                v.set(x, y, z, crag(x, y, z)[0])
    for y in (18, 19):                                                               # the cold light of the command, deep in the rock
        for x in range(-9, 10):
            front = next((z for z in range(-10, -28, -1) if v.get(x, y, z) not in (None, AIR)), None)
            if front is None: continue
            for z in range(front, front - 3, -1): v.set(x, y, z, AIR if y == 19 else TILE[0])
            if y == 19: v.set(x, y, front - 3, GLOW if x % 3 else DARK)
    # tribune: two piers, the slab at y=8, stairs up both sides, the pulpit of the chanter ahead
    for x in range(-8, 9):
        for z in range(-14, -5):
            if abs(x) > 3: v.set(x, 1, z, BRICK[0]); v.fill(x, 2, z, x, 7, z, TILE[0] if abs(x) < 8 else BRICK[0])
            v.set(x, 7, z, BRICK[0]); v.set(x, 8, z, POL[0])
    for x in (-1, 0, 1):
        for z in (-5, -4, -3): v.set(x, 8, z, POL[0]); v.set(x, 7, z, st(M + 'deepslate_brick_stairs', 'north', 'top') if z == -3 else BRICK[0])
    for i in range(8):
        for z in range(-12, -8):
            for s in (1, -1):
                x = s * (16 - i); v.set(x, 1 + i, z, st(STAIR, 'west' if s > 0 else 'east'))
                if i: v.fill(x, 1, z, x, i, z, TILE[0])
                v.fill(x, 2 + i, z, x, 5 + i, z, AIR)
    for x in range(-8, 9):
        if abs(x) > 1: v.set(x, 9, -6, WALL)
    for s in (1, -1):
        for z in (-5, -4, -3): v.set(s, 9, z, WALL)
        for z in (-13, -8, -7): v.set(8 * s, 9, z, WALL)
        v.set(8 * s, 10, -6, lamp(False)); v.set(4 * s, 6, -10, AIR)
        v.banner(4 * s, 9, -12, 'corrino', 0)
    v.set(0, 9, -3, WALL)
    # inside: a hall on two storeys. Barracks below, the officers' room and the way to the tribune above
    v.fill(-19, 1, -26, 19, 7, -17, AIR); v.fill(-19, 8, -26, 19, 8, -17, POL[0]); v.fill(-14, 9, -26, 14, 14, -18, AIR)
    for x in range(-20, 21):
        for z in range(-27, -15): v.set(x, 0, z, DARK if (x + z) % 4 else POL[0])
    v.fill(-2, 1, -16, 2, 5, -12, AIR); v.fill(-1, 9, -17, 1, 12, -12, AIR)
    for s in (1, -1): v.fill(3 * s, 1, -14, 3 * s, 6, -12, BRICK[0])
    for x in range(-18, 19, 6):
        for z in (-24, -19):
            if abs(x) > 1: v.fill(x, 1, z, x, 7, z, BRICK[0])
        v.set(x, 7, -21, lamp())
    for s in (1, -1):                                                                  # bunks, two high, against the ends
        for z in (-25, -23, -21, -19):
            for y in (1, 3):
                v.set(18 * s, y, z, f'{M}gray_bed[facing={"east" if s > 0 else "west"},part=foot]'); v.set(19 * s, y, z, f'{M}gray_bed[facing={"east" if s > 0 else "west"},part=head]')
                if y == 3: v.fill(18 * s, 2, z, 19 * s, 2, z, M + 'dark_oak_slab[type=top]')
        for x in (8, 9, 10, 14, 15): v.set(x * s, 1, -26, M + 'barrel[facing=up]')
        v.set(9 * s, 2, -26, M + 'barrel[facing=up]')
        v.fill(8 * s, 1, -22, 10 * s, 1, -22, PLANK); v.set(9 * s, 2, -22, lamp(False))
    v.set(5, 1, -26, M + 'anvil[facing=north]'); v.set(4, 1, -26, M + 'smithing_table'); v.set(3, 1, -26, M + 'grindstone[face=floor,facing=south]')
    v.chest(11, 1, -26, 'south', 'salusa'); v.chest(-11, 1, -26, 'south', 'salusa')
    for i in range(8):                                                                 # up along the back wall, west to east
        for z in (-24, -23):
            x = -11 + i; v.set(x, 1 + i, z, st(STAIR, 'east'))
            for y in range(1, 1 + i): v.set(x, y, z, TILE[0])
            v.fill(x, 2 + i, z, x, 4 + i, z, AIR)
    for x in range(-12, -3): v.set(x, 9, -22, BARS)
    v.fill(-12, 9, -24, -12, 9, -23, BARS)
    v.fill(4, 9, -24, 8, 9, -24, PLANK); v.set(6, 10, -24, lamp(False)); v.set(6, 9, -25, st(M + 'dark_oak_stairs', 'north'))
    for x in (11, 12, 13): v.fill(x, 9, -26, x, 11, -26, M + 'bookshelf')
    v.chest(14, 9, -22, 'west', 'salusa'); v.set(14, 9, -21, M + 'barrel[facing=up]')
    for x in (-9, 0, 9): v.set(x, 14, -21, lamp())
    v.banner(6, 11, -26, 'corrino', 0); v.set(6, 9, -26, PLANK); v.set(6, 10, -26, PLANK)
    # the stand is one faceted block: sloped faces under the tribune, and the tall one among the ranks
    for x1, x2 in ((4, 9), (-9, -4)):
        v.sculpt(leaning(x1, -7, x2, -3, 6, .4, .3, 0), (x1 - 1, 1, -8, x2 + 1, 6, -2), lambda x, y, z: POL)
    pedestal(v, 13, 11)
    # bare rock around the plateau, lower towards the way in
    for s in (1, -1):
        outcrop(v, 31 * s, -10, 4, 9, 17 if s > 0 else 14)
        outcrop(v, 30 * s, 4, 3, 6, 8)
        outcrop(v, 31 * s, 16, 4, 5, 11 if s < 0 else 7)
        outcrop(v, 21 * s, 26, 6, 3, 6)
    for s in (1, -1):
        for z in (4, 19):
            v.set(5 * s, 1, z, BRICK[0]); v.set(5 * s, 2, z, WALL); v.set(5 * s, 3, z, lamp(False))
    v.mark(0, 1, 0, 'salusa_parade')
    for p in ((-10, 1, 0), (-5, 1, 0), (5, 1, 0), (10, 1, 0), (-10, 1, 8), (10, 1, 8), (-6, 9, -9), (6, 9, -9), (0, 1, -20), (12, 1, -20)): v.mark(*p, 'corrino_g')
    v.mark(0, 9, -8, 'corrino_g')
    return v


def prison():
    """A ring of cells on two storeys around a yard and its watchtower. The convicts broke out: they hold it now."""
    v = V(); R, r = 24, 16
    d = lambda x, z: math.hypot(x, z)
    def ang(x, z): return math.degrees(math.atan2(x, z)) % 360          # 0 = south
    N = 20; step = 360 / N
    top = 12
    for x in range(-R - 1, R + 2):
        for z in range(-R - 1, R + 2):
            q = d(x, z)
            if q > R + .5: continue
            v.set(x, 0, z, (RAW[0] if grain(x, 0, z) < 3 else M + 'gravel' if grain(x, 1, z) == 5 else POL[0]) if q < r else DARK)
            if q > R - 1.5:
                for y in range(1, top + 3):
                    if q <= R + .5 - .12 * y: v.set(x, y, z, rock(x, y, z)[0])
            a = ang(x, z); off = (a + step / 2) % step - step / 2            # distance to the middle of the cell
            wall = min(abs((a - step / 2) % step), step - abs((a - step / 2) % step)) * math.pi / 180 * q < .62
            if r + 1.5 <= q <= R - 1.5:
                v.set(x, 6, z, POL[0]); v.set(x, top, z, TILE[0])
                if wall: v.fill(x, 1, z, x, 5, z, BRICK[0]); v.fill(x, 7, z, x, top - 1, z, BRICK[0])
            elif r + .5 <= q < r + 1.5:                                       # the bars, a door in the middle of each cell
                gap = abs(off) * math.pi / 180 * q < .75
                for y0 in (1, 7):
                    for y in range(y0, y0 + 5): v.set(x, y, z, BRICK[0] if wall or y == y0 + 4 else AIR if gap and y < y0 + 3 else BARS)
                v.set(x, 6, z, POL[0]); v.set(x, top, z, TILE[0])
            elif r - 1.8 <= q < r + .5:                                       # the gallery
                v.set(x, 6, z, TILE[0])
                if q < r - .8: v.set(x, 7, z, BARS)
    # the crown of the wall: teeth leaning over the plain
    for x in range(-R - 1, R + 2):
        for z in range(-R - 1, R + 2):
            if R - 2.5 < d(x, z) <= R - 1.2 and int(ang(x, z) // 9) % 2 == 0: v.fill(x, top + 1, z, x, top + 4, z, BRICK[0])
    # pillars under the gallery, a lamp in one cell out of two
    for k in range(N):
        t = math.radians((k + .5) * step); x, z = round(math.sin(t) * (r - 1.4)), round(math.cos(t) * (r - 1.4)); v.fill(x, 1, z, x, 5, z, WALL)
        t = math.radians(k * step); x, z = round(math.sin(t) * 20), round(math.cos(t) * 20)
        if k and k % 2 == 0: v.set(x, 5, z, lamp()); v.set(x, 11, z, lamp())
        x, z = round(math.sin(t) * 21), round(math.cos(t) * 21)
        if k in (3, 8, 13, 17): v.set(x, 1, z, M + 'hay_block[axis=y]')
        if k in (5, 15): v.set(x, 7, z, M + 'hay_block[axis=y]')
    # the gate, south, right through the ring, between two leaning pylons
    for x in range(-3, 4):
        for z in range(14, R + 2):
            q = d(x, z)
            if abs(x) == 3:
                if q > r - .5: v.fill(x, 1, z, x, 5, z, BRICK[0])
            else: v.fill(x, 1, z, x, 5, z, AIR); v.set(x, 0, z, LINE if x == 0 else DARK)
    for x in (-2, -1, 1, 2): v.set(x, 5, 22, BARS); v.set(x, 4, 22, BARS)          # the raised portcullis
    v.set(0, 5, 22, BARS); v.set(0, 5, 19, lamp())
    for s in (1, -1):
        x1, x2 = (4, 9) if s > 0 else (-8, -3)
        v.sculpt(inter(box(x1, 1, 21, x2, 20, 28), plane(0, .2, 1, 28.2), plane(s, .08, 0, s * (x2 if s > 0 else x1) + .08)), (-10, 1, 20, 10, 20, 28), rock, keep=False)
    # stairs to the gallery, on both sides of the yard, along x
    for s in (1, -1):
        for i in range(6):
            for z in (-1, 0, 1):
                x = s * (8 + i); v.set(x, 1 + i, z, st(STAIR, 'east' if s > 0 else 'west'))
                if i: v.fill(x, 1, z, x, i, z, TILE[0])
                v.fill(x, 2 + i, z, x, 5 + i, z, AIR)
        for z in (-1, 0, 1): v.set(14 * s, 6, z, TILE[0]); v.fill(14 * s, 7, z, 14 * s, 10, z, AIR)
    # the watchtower: a flared round shaft, a ladder inside, a lit room on top
    H = 22
    for y in range(1, H + 6):
        rad = 3.4 if y < H - 4 else 3.4 + (y - H + 4) * .55 if y < H else 5.6 if y < H + 5 else 6.4
        for x in range(-7, 8):
            for z in range(-7, 8):
                q = d(x, z)
                if q > rad: continue
                if q > rad - 1.1 or y in (H - 1, H + 5): b = rock(x, y, z)[0] if y < H else TILE[0]
                else: b = AIR
                if y in (H + 1, H + 2, H + 3) and q > rad - 1.1: b = BARS if int(ang(x, z) // 15) % 3 else BRICK[0]
                v.set(x, y, z, b)
    v.fill(0, 1, 2, 0, 2, 4, AIR)
    v.fill(0, 1, -3, 0, H, -3, TILE[0])
    for y in range(1, H): v.set(0, y, -2, M + 'ladder[facing=south]')
    v.set(0, H, -2, AIR); v.set(0, H, -3, AIR)
    for y in (7, 14): v.set(2, y, 0, GLOW)
    v.set(0, H + 4, 0, lamp()); v.chest(3, H, 0, 'west', 'salusa'); v.set(3, H, 1, M + 'barrel[facing=up]'); v.set(-3, H, 0, M + 'dark_oak_planks'); v.set(-3, H + 1, 0, lamp(False))
    for t in (72, 252):
        x, z = round(math.sin(math.radians(t)) * 21), round(math.cos(math.radians(t)) * 21); v.chest(x, 1, z, 'west' if x > 0 else 'east', 'salusa')
    # what the yard holds: a fire, crates, a cage
    v.set(6, 1, 8, M + 'campfire[facing=north,lit=true]')
    for x, z in ((4, 9), (8, 8), (6, 10)): v.set(x, 1, z, M + 'dark_oak_slab[type=bottom]')
    for x, y, z in ((-7, 1, 8), (-8, 1, 8), (-7, 1, 9), (-7, 2, 8)): v.set(x, y, z, M + 'barrel[facing=up]')
    v.mark(0, 1, 7, 'salusa_prison')
    for p in ((5, 1, 6), (8, 1, 6), (-6, 1, 6), (-9, 1, -6), (9, 1, -7), (0, 1, -9), (15, 7, 3), (-15, 7, -3)): v.mark(*p, 'scavenger')
    for p in ((-4, 1, -11), (4, 1, -11)): v.mark(*p, 'laza_tiger')
    return v


MAKERS = {'salusa_parade': parade, 'salusa_prison': prison}
if __name__ == '__main__':
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
    for n in sys.argv[2:] or MAKERS: MAKERS[n]().save(n)
