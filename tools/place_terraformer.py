"""Arrakis: the terraformer, a floating machine that rains on the desert and leaves a green spot under it.
Usage: python -X utf8 tools/place_terraformer.py [outdir]
From the production design of Dune: Part Three: a flattened pyramid of brown plates with an off-centre top, a ribbed drum under its brim,
a ring of steam, a shallow round belly and two loose wings. A mast with a stair ties it to the oasis below.
Axes: +z (south) is the entrance, y = 0 the ground, people stand at y = 1, on the machine deck at y = 28, in the garden at y = 37.
One layer of stone lies under everything (y = -1), so the ground of the site is `GROUND` -2 in gen_structures.py."""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import structlib
from voxkit import V, AIR, fam, box, cyl, inter, plane, union
from place_arrakeen import rnd

M, C = 'minecraft:', 'create:'
PLATE, PLATE2, BRICK = fam(C + 'polished_cut_scoria'), fam(C + 'cut_scoria'), fam(C + 'cut_scoria_bricks')
DARK, DARK2, TILE = fam(C + 'polished_cut_scorchia'), fam(C + 'cut_scorchia_bricks'), fam(M + 'deepslate_tiles')
COP, XCOP = fam(M + 'waxed_oxidized_cut_copper'), fam(M + 'waxed_exposed_cut_copper')
RIB, BAND = C + 'scoria_pillar[axis=y]', C + 'layered_scorchia'
STEAM, GLASS, WATER = M + 'white_stained_glass', M + 'light_gray_stained_glass', M + 'water[level=0]'
LEAF = M + 'azalea_leaves[persistent=true]'     # azalea and moss: the biomes of Arrakis tint grass, ferns and jungle leaves brown
GLOW = M + 'pearlescent_froglight[axis=y]'
BELLY, D1, D2, RIM, PEAK = 22, 27, 36, 37.5, 53     # underside, the two floors, the brim, the top
RX, RZ = 27, 23                                     # drum


def st(f, facing, half='bottom'): return f'{f[1]}[facing={facing},half={half}]'
def ell(X, Z): return np.sqrt((X / RX) ** 2 + (Z / RZ) ** 2)


# ---------- volumes ----------
def roof(up=0.):
    r = RIM + up
    return inter(plane(-.45, 1, 0, r + .45 * 31), plane(.62, 1, 0, r + .62 * 31), plane(0, 1, .58, r + .58 * 27), plane(0, 1, -.52, r + .52 * 27),
                 plane(.42, 1, .42, r + .42 * 47), plane(-.38, 1, .38, r + .38 * 44), plane(.4, 1, -.4, r + .4 * 45), plane(-.36, 1, -.36, r + .36 * 46), plane(0, 1, 0, PEAK - 2.6 + up))
BRIM = inter(plane(1, 0, 0, 31), plane(-1, 0, 0, 31), plane(0, 0, 1, 27), plane(0, 0, -1, 27), plane(1, 0, 1, 47), plane(-1, 0, 1, 44), plane(1, 0, -1, 45), plane(-1, 0, -1, 46))
def under(X, Y, Z): return (34 + 13 * (ell(X, Z) - 1) - Y) * .8
CREST = inter(roof(4), plane(-1, 0, .35, -3))      # the raised plates of the east side
HULL = inter(union(roof(), CREST), BRIM, under)
def drum(X, Y, Z): return np.maximum.reduce([(ell(X, Z) - 1) * 24, 28 - Y, Y - 37])
def belly(X, Y, Z): return np.maximum.reduce([(np.sqrt((X / 25) ** 2 + (Z / 21) ** 2 + ((Y - 29) / 7.8) ** 2) - 1) * 7.8, Y - 29, BELLY - Y])
def wing(sx, z0, z1, y0):
    """A flat faceted shell: a peak near the inner side, long slopes to a thin outer edge, cut corners."""
    m = (z0 + z1) / 2 + 2 * sx
    return inter(lambda X, Y, Z: 30 + .3 * (Y - 27) - sx * X, plane(sx, 0, 0, 47.9), plane(0, 0, 1, z1), plane(0, 0, -1, -z0), plane(sx * .55, 1, 0, y0 + 24.5), plane(-sx * 1.2, 1, 0, y0 - 37),
                 plane(0, 1, .42, y0 + 4 + .42 * m), plane(0, 1, -.5, y0 + 4 - .5 * m), plane(sx * .4, 1, .4, y0 + 20 + .4 * m), plane(sx * -.16, -1, 0, -25.6 - .16 * 33), plane(sx, 0, 1, z1 + 42), plane(sx, 0, -1, -z0 + 40))


def plates(x, y, z):
    """The skin: large plates with darker seams."""
    if y < 38: return PLATE2 if rnd(3, x // 5, z // 5) < .5 else BRICK
    q = rnd(1, (x + z) // 9, (z - x) // 11)
    return DARK if (x - round(.35 * z)) == 3 and x > 2 else PLATE if q < .55 else PLATE2 if q < .85 else BRICK
def ribs(x, y, z):
    a = math.degrees(math.atan2(z / RZ, x / RX)) % 360
    if y in (28, 32, 36): return DARK
    if int(a / 3) % 3 == 0: return (RIB, *PLATE[1:])
    return DARK2 if y % 2 else BRICK
def hoops(x, y, z): return DARK if y % 2 else BRICK if rnd(5, x // 3, z // 3) < .7 else TILE


def climb(v, y, sides, k=0):
    """Stair around a pillar in an empty 5 x 5 shaft; the corners are flat, so nobody has to jump. Returns the feet level at the top."""
    run = [((-2, -2), (1, 0), 'east'), ((2, -2), (0, 1), 'south'), ((2, 2), (-1, 0), 'west'), ((-2, 2), (0, -1), 'north')]
    for s in range(k, k + sides):
        (x, z), (dx, dz), f = run[s % 4]
        ix, iz = -dz, dx                          # towards the pillar
        if y > 1: v.set(x, y - 1, z, DARK[0])
        for i in (1, 2, 3):
            for w in (0, 1): v.set(x + dx * i + ix * w, y, z + dz * i + iz * w, st(DARK, f)) if not (w and i == 3) else None
            y += 1
    (x, z), _, _ = run[(k + sides) % 4]
    v.set(x, y - 1, z, DARK[0])
    return y


def palm(v, x, z, h, seed, y=0):
    v.set(x, y, z, M + 'rooted_dirt')
    for i in range(1, h + 1): v.set(x, y + i, z, M + 'jungle_log[axis=y]')
    t = y + h; v.set(x, t + 1, z, LEAF)
    for dx in (-1, 0, 1):
        for dz in (-1, 0, 1):
            if (dx, dz) == (0, 0): continue
            for i, j in ((1, 0),) if dx and dz else ((1, 1), (2, 0), (3, -1)) if seed % 2 else ((1, 0), (2, 0), (2, -1)): v.put(x + dx * i, t + j, z + dz * i, LEAF)


def oasis(v):
    jets = [(round(14.4 * math.cos(math.radians(a))), round(14.4 * math.sin(math.radians(a)))) for a in range(22, 382, 45)]
    for x in range(-28, 29):
        for z in range(-28, 29):
            r, a = math.hypot(x, z), math.atan2(z, x)
            edge = 22.5 + 2.2 * math.sin(3 * a + 1) + 1.6 * math.sin(5 * a) + rnd(9, x, z) * 1.6
            if r > edge: continue
            v.set(x, -1, z, M + 'stone')
            pool = min(math.hypot(x - i, z - j) for i, j in jets)
            way = abs(x) < 2 and z > 0 or abs(z) < 2 and abs(x) > 0 and r < 12
            q = rnd(11, x, z)
            if r < 6.4: v.set(x, 0, z, DARK2[0] if r > 5.4 else DARK[0])
            elif way: v.set(x, 0, z, M + ('packed_mud' if q < .5 else 'mud_bricks'))
            elif pool < 2.7 or (abs(r - 14.4) < .8 and pool < 9): v.set(x, 0, z, WATER)
            elif r > edge - 3: v.set(x, 0, z, M + ('coarse_dirt' if q < .5 else 'rooted_dirt' if q < .7 else 'sand'))
            elif 7 < r < 12 and abs(x) > 2 and abs(z) > 2: v.set(x, 0, z, M + 'farmland[moisture=7]'); v.set(x, 1, z, M + ('wheat' if (x > 0) == (z > 0) else 'carrots') + f'[age={3 + int(q * 5)}]')
            else:
                v.set(x, 0, z, M + 'moss_block')
                p = rnd(12, x, z)
                if p < .45: v.set(x, 1, z, M + ('moss_carpet' if p < .2 else 'azalea' if p < .29 else 'flowering_azalea' if p < .33 else 'big_dripleaf[facing=south,tilt=none,waterlogged=false]' if p < .37 else 'oxeye_daisy' if p < .39 else 'dandelion' if p < .42 else 'blue_orchid'))
    for i, a in enumerate(range(10, 370, 24)):
        r = 18.6 + 1.6 * rnd(13, a); x, z = round(r * math.cos(math.radians(a))), round(r * math.sin(math.radians(a)))
        if abs(x) > 3 and v.get(x, 0, z) not in (None, WATER): v.rm(x, 1, z); palm(v, x, z, 5 + int(rnd(14, a) * 4), i)
    for x, z in jets:                            # rain pipes: a spring in the belly, falling into its pool
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                if (i, j) != (0, 0): v.set(x + i, BELLY - 1, z + j, XCOP[2] + '[type=top]' if i and j else XCOP[0]); v.set(x + i, BELLY, z + j, DARK[0])
        v.set(x, BELLY + 1, z, DARK[0]); v.set(x, BELLY, z, WATER)
        for y in range(1, BELLY): v.set(x, y, z, M + 'water[level=8]')
    for i, a in enumerate(range(0, 360, 15)):    # growing lamps under the belly, and their light on the plants
        for r in (9, 18):
            x, z = round(r * math.cos(math.radians(a))), round(r * math.sin(math.radians(a)))
            for y in range(BELLY - 1, 30):
                if v.get(x, y, z) not in (None, AIR): v.set(x, y, z, GLOW); break
        if i % 2 == 0:
            for r in (9, 16, 22):
                x, z = round(r * math.cos(math.radians(a))), round(r * math.sin(math.radians(a)))
                for y in (6, 14):
                    if v.get(x, y, z) in (None, AIR): v.set(x, y, z, M + 'light[level=13,waterlogged=false]')


def build():
    v = V()
    v.sculpt(HULL, (-32, 32, -28, 32, PEAK + 2, 28), plates, shell=1.7)
    v.sculpt(drum, (-28, 28, -24, 28, 37, 24), ribs, shell=1.7, keep=True)
    v.sculpt(belly, (-26, BELLY, -22, 26, 28, 22), hoops, shell=1.7, keep=True)
    inside = set()                                # one room from the belly to the roof: skins between the volumes go away
    for x in range(-31, 32):
        for z in range(-27, 28):
            e = float(ell(x + .5, z + .5))
            for y in range(BELLY + 2, PEAK + 2):
                if v.get(x, y, z) is None: continue
                d = [float(np.asarray(f(np.array([x + .5]), np.array([y + .5]), np.array([z + .5])))[0]) for f in (HULL, drum, belly)]
                if min(d) < -1.9 or (y in (28, 29) and e < .84) or (33 < y < 38 and e < .91): v.set(x, y, z, AIR); inside.add((x, y, z))
    for sx, z0, z1, y0 in ((-1, -17, 15, 32), (1, -14, 17, 31.4)):
        v.sculpt(wing(sx, z0, z1, y0), (-48 if sx < 0 else 29, 24, -18, -29 if sx < 0 else 48, 44, 18), lambda x, y, z: hoops(x, y, z) if y < 29 else plates(x, y + 9, z), shell=1.2)
        for z in (-8, 7):
            for x in range(24, 35):
                for y in (30, 31):
                    for k in (0, 1): v.put(sx * x, y, z + k, DARK[0] if x % 3 else XCOP[0])

    # ---- the ring of steam under the brim: pipes that smoke, white puffs between them
    for x in range(-33, 34):
        for z in range(-29, 30):
            e = float(ell(x + .5, z + .5)); a = math.atan2(z / RZ, x / RX)
            if .97 < e < 1.055: v.put(x, 28, z, DARK[2] + '[type=top]')
            puff = 1.03 + .05 * math.sin(7 * a) + .04 * math.sin(17 * a + 1)
            for y in range(27, 32):
                if e > .93 and e < puff + .07 - .035 * abs(y - 29) + .05 * rnd(21, x // 2, y, z // 2) - .03: v.put(x, y, z, STEAM)
    for a in range(0, 360, 18):
        x, z = round(RX * 1.04 * math.cos(math.radians(a)) - .5), round(RZ * 1.04 * math.sin(math.radians(a)) - .5)
        v.set(x, 28, z, DARK[0]); v.set(x, 29, z, M + 'campfire[facing=north,lit=true,signal_fire=true]')
        for y in range(30, 34):
            if v.get(x, y, z) == STEAM: v.rm(x, y, z)

    # ---- the mast and its stair
    v.sculpt(union(cyl('y', .5, .5, 4.9, 1, BELLY + 1), cyl('y', .5, .5, 5.6, 1, 2), cyl('y', .5, .5, 5.8, BELLY - 2, BELLY)), (-6, 1, -6, 6, BELLY, 6),
             lambda x, y, z: DARK if y % 6 == 1 else (RIB, *PLATE[1:]) if (x + z) % 3 == 0 else BRICK, keep=True)
    for y in range(BELLY, D1 + 1):
        for x in range(-3, 4):
            for z in range(-3, 4): v.set(x, y, z, DARK2[0])
    floor = {D1: [], D2: []}
    for (x, y, z) in inside:
        if y in floor: floor[y].append((x, z))
    for y in floor:
        for x, z in floor[y]:
            r = math.hypot(x, z)
            v.set(x, y, z, GLASS if y == D1 and 7 <= r < 9.5 else C + 'polished_cut_scorchia' if (x % 6 == 0 or z % 6 == 0) else TILE[0] if y == D2 else C + 'cut_scorchia')
            if y == D1 and 7 <= r < 9.5: v.set(x, y - 1, z, WATER); v.set(x, y - 2, z, GLOW if (x + z) % 3 == 0 else DARK[0])
            elif y == D1 and 6 <= r < 11: v.set(x, y - 1, z, DARK[0]); v.set(x, y - 2, z, DARK[0])
    for x in range(-2, 3):
        for z in range(-2, 3):
            for y in range(1, D2 + 4): v.set(x, y, z, AIR)
    for y in range(1, D2 + 1): v.set(0, y, 0, GLOW if y % 6 == 4 else DARK2[0])
    y = climb(v, 1, 9); assert y == D1 + 1, y
    y = climb(v, y, 3, 1); assert y == D2 + 1, y
    v.set(0, D2 + 1, 0, C + 'cut_scorchia_brick_wall'); v.set(0, D2 + 2, 0, M + 'lantern[hanging=false]')
    for y, gate in ((D1 + 1, {(3, -2), (2, -3)}), (D2 + 1, {(-3, -2), (-2, -3)})):
        for i in range(-3, 4):
            for q in ((i, -3), (i, 3), (-3, i), (3, i)):
                for h in range(y, D2 if y < D2 else y + 1):      # a glass shaft on the machine deck: the second flight climbs above any rail, and bars catch the shoulders
                    if q not in gate or h > y + 2: v.set(q[0], h, q[1], GLASS if y < D2 else M + 'iron_bars')
    for x in (-1, 0, 1):                          # the door
        for z in (3, 4, 5, 6):
            for y in (1, 2, 3): v.set(x, y, z, AIR)
    for s in (-2, 2):
        for y in (1, 2, 3): v.set(s, y, 5, XCOP[0])
        v.set(s, 2, 6, M + f'wall_torch[facing=south]')
    for x in range(-2, 3): v.set(x, 4, 5, XCOP[0])

    # ---- machine deck: eight condensers, slit windows between them
    for i, a in enumerate(range(22, 382, 45)):
        cx, cz = round(17 * math.cos(math.radians(a))), round(14 * math.sin(math.radians(a)))
        for x in range(-2, 3):
            for z in range(-2, 3):
                r = math.hypot(x, z)
                if r > 2.5: continue
                for y in range(D1 + 1, D2):
                    if (cx + x, y, cz + z) not in inside: continue
                    k = y - D1
                    v.set(cx + x, y, cz + z, (M + 'waxed_oxidized_copper' if k in (1, 8) else GLASS if k in (4, 5) and r > 1.5 else XCOP[0] if k % 3 else COP[0]) if r > 1.5 else WATER if k in (4, 5) else GLOW if k == 3 else COP[0])
    for x in range(-28, 29):
        for z in range(-24, 25):
            a = math.degrees(math.atan2(z / RZ, x / RX)) % 360
            if 5 < (a % 45) < 13 or 32 < (a % 45) < 40:
                for y in (30, 31):
                    if .86 < float(ell(x + .5, z + .5)) < 1.0 and v.get(x, y, z) not in (None, AIR, STEAM): v.set(x, y, z, M + 'brown_stained_glass')

    # ---- garden under the roof
    for x, z in floor[D2]:
        r = math.hypot(x, z)
        bed = 6.5 < r < 13.5 and abs(x) > 1 and abs(z) > 1
        if not bed: continue
        q = rnd(31, x, z)
        if r < 7.6 or r > 12.4: v.set(x, D2 + 1, z, PLATE[2] + '[type=bottom]')
        elif 9.4 < r < 10.4: v.set(x, D2, z, WATER); v.set(x, D2 - 1, z, DARK[0])
        else:
            v.set(x, D2, z, M + 'moss_block'); v.set(x, D2 - 1, z, DARK[0])
            if q < .7: v.set(x, D2 + 1, z, M + ('big_dripleaf[facing=south,tilt=none,waterlogged=false]' if q < .1 else 'azalea' if q < .35 else 'flowering_azalea' if q < .5 else 'moss_carpet'))
    for i, (x, z) in enumerate(((-8, -5), (8, 5), (-5, 8), (5, -8))): v.rm(x, D2 + 1, z); palm(v, x, z, 5, i, D2)
    # the desk of the planetologist, north
    for x in range(-5, 6):
        if abs(x) > 1: v.set(x, D2 + 1, -16, DARK[2] + '[type=top]')
    for x in (-5, 5): v.set(x, D2 + 1, -17, DARK[2] + '[type=top]')
    v.set(-3, D2 + 2, -16, M + 'lantern[hanging=false]'); v.set(3, D2 + 2, -16, M + 'potted_azalea_bush'); v.set(4, D2 + 2, -16, M + 'brewing_stand[has_bottle_0=true,has_bottle_1=true,has_bottle_2=false]')
    v.set(-4, D2 + 1, -18, M + 'cartography_table'); v.set(-3, D2 + 1, -18, M + 'lectern[facing=south,has_book=false]'); v.set(3, D2 + 1, -18, M + 'barrel[facing=up,open=false]')
    v.chest(4, D2 + 1, -18, 'south', 'station'); v.chest(-15, D2 + 1, 0, 'east', 'station'); v.chest(0, D1 + 1, 17, 'north', 'station')

    # ---- light
    lit = 0
    for y in (D1 + 3, D1 + 7, D2 + 3, D2 + 7, D2 + 11):
        for x in range(-28, 29, 4):
            for z in range(-24, 25, 4):
                if (x, y, z) in inside and v.get(x, y, z) in (None, AIR): v.set(x, y, z, M + 'light[level=15,waterlogged=false]'); lit += 1
    print('lights', lit)
    oasis(v)
    for p in ((5, D1 + 1, 0), (-2, 1, 9), (2, 1, 9), (0, D2 + 1, 6)): v.mark(*p, 'eco_g')      # the first one is in the middle, so all are in reach of it
    v.mark(0, 1, 11, 'terraformer')
    v.mark(0, D2 + 1, -14, 'eco_station', 'terraformer_lead')
    return v


if __name__ == '__main__':
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
    build().save('terraformer')
