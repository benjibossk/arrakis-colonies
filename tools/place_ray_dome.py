"""The ray dome under the ecological testing station (dune:ecological_station_deep): the station of gen_places.py, unchanged,
plus a buried moisture hall to the east, reached by a stair from the north wall of the laboratory. A low concrete cupola in
rings, a great open-looking oculus (glazed flush with the ground, nothing falls in) split by eight rays that rest on one
fluted pillar. The template keeps the minimum corner of the old one, so /locate and the missions still point at the station.
Usage: python tools/place_ray_dome.py [output directory]"""
import math, random
import numpy as np
import gen_places as G
from voxkit import AIR, fam, cyl, minus

M = 'minecraft:'; C = 'create:'
CX, CZ, R, OC, WALL = 37, 3, 20, 9, 3       # centre, inner radius, oculus radius, height of the foot wall
FEET, GY = -15, -2                          # first air of the hall floor, top ground block of the template
TOP = GY - 2                                # highest air row, under the glass and its rays
DELTA = -1 - (FEET - 2)                     # template layers under the first free layer above ground (pool element)
CONC = G.CONC
# the film's concrete is a warm khaki (lit: 100, 90, 69): smooth sandstone has that hue, and the dim hall darkens it to it.
# The striations are the rough sandstone beside the smooth one: same colour, only the grain changes.
RING = fam(M + 'sandstone'); MAIN = fam(M + 'smooth_sandstone'); SEAM = fam(M + 'packed_mud', M + 'mud_brick_stairs', M + 'mud_brick_slab')
RAY = fam(M + 'smooth_sandstone'); PALE = fam(C + 'cut_limestone'); DARK = fam(M + 'brown_terracotta')
SHAFT = M + 'cut_sandstone'; SHAFT_WALL = M + 'sandstone_wall'
TANK = C + 'fluid_tank[bottom={},shape=window,top={}]'
GLASS = C + 'framed_glass'
DOORS = (35, 68, 112, 145, 248, 292, 325)   # dark niches round the foot; the real door is at 180 (west)
TANKS = (50, 90, 130, 270, 310)             # moisture stills between the niches


def _p(x, z, a, d):
    return CX + round(d * math.cos(math.radians(a))), CZ + round(d * math.sin(math.radians(a)))


def _ceil(r):
    """Height of the ceiling over the floor feet: low foot wall, then one long curve flattening towards the oculus."""
    H = TOP + 1 - FEET
    t = np.clip((r - OC) / (R - OC), 0, 1)
    return WALL + (H - WALL) * (1 - t ** 1.5)


def shell(v):
    def inner(X, Y, Z):
        r = np.hypot(X - CX - .5, Z - CZ - .5)
        return np.maximum.reduce([r - R, FEET - Y, Y - FEET - np.where(r <= OC, 99, _ceil(r)), Y - (TOP + 1)])

    def outer(X, Y, Z):
        return np.maximum.reduce([np.hypot(X - CX - .5, Z - CZ - .5) - R - 1.8, FEET - 2 - Y, Y - (GY + .99)])

    def pal(x, y, z):
        r = math.hypot(x - CX, z - CZ)
        if y < FEET: return CONC
        if y - FEET < WALL: return SEAM if y - FEET == 1 else RING
        return (MAIN, MAIN, RING)[int(r + (y - FEET) * .5) % 3]      # the striations: close rings, little contrast
    v.sculpt(minus(outer, inner), (CX - R - 2, FEET - 2, CZ - R - 2, CX + R + 2, GY, CZ + R + 2), pal)
    X, Y, Z = np.meshgrid(*(np.arange(a, b + 1) + .5 for a, b in ((CX - R, CX + R), (FEET, GY), (CZ - R, CZ + R))), indexing='ij')
    for i, j, k in np.argwhere(inner(X, Y, Z) < 0): v.put(int(i) + CX - R, int(j) + FEET, int(k) + CZ - R, AIR)


def floor(v):
    rnd = random.Random(7)
    for x in range(CX - R, CX + R + 1):
        for z in range(CZ - R, CZ + R + 1):
            d = math.hypot(x - CX, z - CZ)
            if d > R + .4: continue
            st = M + 'packed_mud' if 5.5 < d <= 6.5 else C + 'cut_dripstone'      # worn, darker than the walls
            for dx, dz, ra, rb in ((8, -9, 5.5, 3.5), (2, -13, 6, 2.6), (13, -2, 2.6, 4.5), (3, 9, 5, 3)):   # drifts of sand
                q = math.hypot((x - CX - dx) / ra, (z - CZ - dz) / rb)
                if q < 1 and (q < .7 or rnd.random() < .5): st = CONC[0] if q < .45 or rnd.random() < .5 else M + 'sand'
            v.set(x, FEET - 1, z, st); v.set(x, FEET - 2, z, CONC[0])


def foot(v):
    """Ribbed foot wall, dark niches, moisture stills and the chest."""
    for a in range(0, 360, 6):
        x, z = _p(CX, CZ, a, R - .2)
        for y in range(FEET, FEET + 2):
            if v.get(x, y, z) == AIR: v.set(x, y, z, SHAFT_WALL)
    for a in DOORS:
        for d in (R - 1, R, R + .6):
            x, z = _p(CX, CZ, a, d)
            for y in (FEET, FEET + 1):
                v.set(x, y, z, AIR if d < R + .5 else DARK[0])
    for a in TANKS:
        for off, h in ((-4, 2), (0, 3), (4, 2)):
            x, z = _p(CX, CZ, a + off, R - 2.2)
            v.set(x, FEET - 1, z, PALE[0])
            for i in range(h):
                v.set(x, FEET + i, z, TANK.format('true' if i == 0 else 'false', 'true' if i == h - 1 else 'false'))
    x, z = _p(CX, CZ, 160, R - 2)
    v.chest(x, FEET, z, 'east', 'station')


def oculus(v):
    for x in range(CX - R, CX + R + 1):
        for z in range(CZ - R, CZ + R + 1):
            d = math.hypot(x - CX, z - CZ)
            if d <= OC:
                v.set(x, GY, z, GLASS); v.set(x, TOP, z, AIR); v.set(x, TOP + 1, z, AIR)
            elif d <= OC + 1.5:                      # the collar round the opening, a low kerb above ground
                v.set(x, GY, z, PALE[0]); v.set(x, TOP, z, MAIN[0])
                v.set(x, GY + 1, z, f'{PALE[2]}[type=bottom]')


def rays(v):
    def f(X, Y, Z):
        x, z = X - CX - .5, Z - CZ - .5
        d = []
        for k in range(8):
            a = math.radians(45 * k)
            al = x * math.cos(a) + z * math.sin(a)
            ac = np.abs(-x * math.sin(a) + z * math.cos(a))
            d.append(np.maximum.reduce([ac - (.6 if k % 2 == 0 else .75), -al, al - OC - .7]))
        return np.maximum.reduce([np.minimum.reduce(d), TOP + .5 - Y, Y - (TOP + 2)])
    v.sculpt(f, (CX - OC - 1, TOP, CZ - OC - 1, CX + OC + 1, TOP + 2, CZ + OC + 1), lambda x, y, z: RAY)


def pillar(v):
    def disc(rad, y, pal):
        v.sculpt(cyl('y', CX + .5, CZ + .5, rad, y, y + 1), (CX - 5, y, CZ - 5, CX + 5, y, CZ + 5), lambda *a: pal)
    for i, rad in enumerate((3.6, 2.8, 2.0)): disc(rad, FEET + i, RAY)           # wide stepped base
    for y in range(FEET + 3, TOP - 3):                                            # slender fluted shaft
        for dx in (-1, 0, 1):
            for dz in (-1, 0, 1):
                v.set(CX + dx, y, CZ + dz, SHAFT_WALL if dx and dz else SHAFT)
    for i, rad in enumerate((1.6, 2.2, 2.8)):                                     # flaring capital
        y = TOP - 3 + i
        disc(rad, y, RAY)
        q = round(rad)
        for dx, dz, face in ((1, 0, 'west'), (-1, 0, 'east'), (0, 1, 'north'), (0, -1, 'south')):
            for t in (-1, 0, 1):
                v.set(CX + dx * q + abs(dz) * t, y, CZ + dz * q + abs(dx) * t, f'{RAY[1]}[facing={face},half=top]')
    disc(2.9, TOP, RAY)


def lights(v):
    """Hidden light blocks: bright under the oculus, dim at the edge, no floor cell left dark."""
    def lamp(x, y, z, level):
        if v.get(x, y, z) == AIR: v.set(x, y, z, f'{M}light[level={level},waterlogged=false]')
    for dx in range(-18, 19, 4):
        for dz in range(-18, 19, 4):
            r = math.hypot(dx, dz)
            if 3 < r < R - 1: lamp(CX + dx, FEET + 3, CZ + dz, 14 if r <= OC else 11 if r <= 14 else 9)
    for a in range(0, 360, 15): lamp(*(lambda x, z: (x, FEET, z))(*_p(CX, CZ, a, R - 2.5)), 8)


def access(v):
    """Stair from the north wall of the laboratory going east, then a gallery south and east to the low door of the hall."""
    def cell(x, y, z, st): v.set(x, y, z, st)

    def column(x, z, feet, height=4):
        cell(x, feet - 1, z, MAIN[0])
        for y in range(feet, feet + height): cell(x, y, z, AIR)
        cell(x, feet + height, z, MAIN[0])

    def wall(x, z, y1, y2):
        for y in range(y1, y2 + 1):
            if v.get(x, y, z) != AIR: v.set(x, y, z, MAIN[0])
    feet = lambda x: -min(max(x + 4, 0), -FEET)          # x -5..-4 landing, then one step down per block
    path = {}
    for x in range(-5, 14):
        for z in (-16, -15): path[x, z] = feet(x)
    for z in range(-16, CZ + 2):
        for x in (12, 13): path[x, z] = FEET
    for x in range(14, CX - R + 2):
        for z in (CZ - 1, CZ, CZ + 1): path[x, z] = FEET
    for x in (-5, -4): path[x, -14] = 0                 # the doorway cut through the laboratory wall
    for (x, z), y in path.items():
        if z == -14 and x in (-5, -4): continue
        column(x, z, y)
        if -4 < x <= -FEET - 4 and z <= -15: cell(x, y, z, f'{MAIN[1]}[facing=west,half=bottom]')
    for (x, z), y in path.items():                      # walls wherever the gallery meets rock
        if z == -14 and x in (-5, -4): continue                           # the doorway itself: the laboratory keeps its walls and shelves
        for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, 1), (1, -1), (-1, -1)):
            n = (x + dx, z + dz)
            if n in path or n[0] >= CX - R + 1: continue
            lab = n[1] == -14 and -7 <= n[0] <= 7      # the laboratory keeps its own wall, the stair needs one under it
            for yy in range(y - 1, y + 5):
                if lab and yy >= GY - 1: continue
                if v.get(n[0], yy, n[1]) != AIR: v.set(n[0], yy, n[1], SEAM[0] if yy == y + 1 else RING[0])
    for x in (-5, -4):
        for y in (0, 1, 2): v.set(x, y, -14, AIR)
    for z in (CZ - 2, CZ - 1, CZ, CZ + 1, CZ + 2):       # pale frame of the low door
        for y in range(FEET, FEET + 4):
            if abs(z - CZ) == 2 or y == FEET + 3: v.set(CX - R - 1, y, z, PALE[0])
    for x, y, z in ((-5, 3, -16), (2, -3, -16), (8, -9, -16), (12, FEET + 3, -12), (12, FEET + 3, -4), (15, FEET + 3, CZ)):
        v.set(x, y, z, M + 'lantern[hanging=true]')


def build():
    v = G.ecological_station()
    shell(v); floor(v); foot(v); oculus(v); rays(v); pillar(v); access(v); lights(v)
    return v


if __name__ == '__main__': build().save('ecological_station_deep')
