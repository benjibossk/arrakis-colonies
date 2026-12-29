"""Arrakeen Residency: the wet conservatory under the east wing and the roof terrace with its two wind towers.
Called by place_arrakeen.py on the city, after residency(): all coordinates are the city's own.
The conservatory is cut in the plinth behind the heir's chamber; a shaft brings it real daylight through a glass panel of the
terrace floor, the rest of its glazing is backed by light so that no stone is ever seen through it. A straight stair in the
east wall climbs from the heir's chamber to the terrace."""
from place_arrakeen import AIR, M, C, PL, LB, LIME, CS, SS, GLOW, GLASS, GRATE, LEAF, LANT, WOOD, st, sl, rnd

SOIL = M + 'moss_block'
FARM = 'dunemm:farmsand'
GREEN = M + 'azalea_leaves[persistent=true]'   # the colour of ferns and jungle leaves follows the biome: brown here
STAIR_X, STAIR_Z0, RISE = 18, -11, 12      # first step, going north one block per step


def conservatory(v):
    for x in range(9, 21):
        for z in range(-26, -17):
            inside = 10 <= x <= 19 and -25 <= z <= -19
            for y in range(7, 14):
                if inside and 8 <= y <= 12: v.set(x, y, z, AIR)
                elif y == 7: v.set(x, y, z, LB[0])
                else: v.set(x, y, z, CS[0] if y == 8 else PL[0] if y >= 12 else LIME[0])
    # glazed ceiling on a copper frame, a light box above it
    for x in range(10, 20):
        for z in range(-25, -18):
            v.set(x, 13, z, GRATE if x % 3 == 1 or z == -22 else GLASS)
            v.set(x, 14, z, GLOW)
    # the daylight shaft: open from the glazing to a panel of the terrace floor
    for x in range(12, 18):
        for z in range(-24, -19):
            if 13 <= x <= 16 and -23 <= z <= -20:
                v.fill(x, 14, z, x, 18, z, AIR); v.set(x, 19, z, GLASS)
            else: v.fill(x, 15, z, x, 18, z, LB[0])
    # walk, beds and basin
    for x in range(10, 20):
        for z in range(-25, -18): v.set(x, 7, z, PL[0] if (x + z) % 4 else LIME[0])
    for x in range(10, 20):
        for z in (-25, -24): v.set(x, 7, z, SOIL)
    for x in range(13, 19):
        for z in (-20, -19): v.set(x, 7, z, SOIL)
    for x in (17, 18):
        for z in (-22, -21): v.set(x, 7, z, M + 'water')
    for x in range(10, 20):                                    # moss spills from the beds, plants stand on it
        for z in (-25, -24, -20, -19):
            if v.get(x, 7, z) != SOIL: continue
            r = rnd(61, x, z)
            if r < .22: v.set(x, 8, z, M + 'big_dripleaf[facing=%s]' % 'north,east,south,west'.split(',')[(x + z) % 4])
            elif r < .34: v.set(x, 8, z, M + 'flowering_azalea')
            elif r < .46: v.set(x, 8, z, M + 'azalea')
            elif r < .56:
                v.set(x, 8, z, M + 'big_dripleaf_stem[facing=south]'); v.set(x, 9, z, M + 'big_dripleaf[facing=south]')
            elif r < .8: v.set(x, 8, z, M + 'moss_carpet')
    for x, z, h in ((11, -25, 3), (14, -24, 2), (18, -25, 3), (15, -19, 2), (19, -20, 3)): palm(v, x, z, h)
    for x in (12, 15):                                         # stone benches facing the green
        for i in (0, 1): v.set(x + i, 8, -23, st(LB, 'north'))
    # hanging lamps over the walk
    for x in (11, 15, 18):
        v.set(x, 12, -22, M + 'lantern[hanging=true]')
    # its only door: the round head, from the north-west corner of the heir's chamber
    for x in (10, 11):
        for z in (-18, -17):
            v.set(x, 7, z, PL[0]); v.fill(x, 8, z, x, 10, z, AIR)
    for x, f in ((10, 'west'), (11, 'east')): v.set(x, 10, -17, st(PL, f, 'top'))
    v.chest(19, 8, -23, 'west', 'wpl_cistern')
    v.mark(14, 8, -22, 'rsd_gardener')


def palm(v, x, z, h):
    v.set(x, 7, z, FARM)
    for y in range(8, 8 + h): v.set(x, y, z, M + 'jungle_log[axis=y]')
    top = 8 + h
    v.set(x, top, z, GREEN)
    for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        if 10 <= x + dx <= 19 and -25 <= z + dz <= -19:
            v.set(x + dx, top, z + dz, GREEN)
            if v.get(x + dx, top - 1, z + dz) == AIR and h > 2: v.set(x + dx, top - 1, z + dz, GREEN)


def tower(v, x1, z1):
    """Wind catcher, 3x3: solid foot, louvred head open to the four winds, stepped cap."""
    for x in range(x1, x1 + 3):
        for z in range(z1, z1 + 3):
            corner = x in (x1, x1 + 2) and z in (z1, z1 + 2)
            centre = (x, z) == (x1 + 1, z1 + 1)
            for y in range(20, 27):
                if y <= 22: b = LIME[0] if corner else CS[0]
                elif y <= 24: b = LB[0] if corner else LB[0] if centre else M + 'mangrove_trapdoor[facing=%s,half=%s,open=true]' % (
                    'north' if z == z1 else 'south' if z == z1 + 2 else 'west' if x == x1 else 'east', 'bottom')
                elif y == 25: b = PL[0]
                else:
                    b = PL[0] if centre else sl(PL)
                v.set(x, y, z, b)
    v.set(x1 + 1, 27, z1 + 1, sl(PL))


def terrace(v):
    for x in range(13, 20):
        for z in range(-23, -2):
            for y in range(16, 20):
                if 13 <= x <= 16 and -23 <= z <= -20: continue       # the daylight shaft
                v.set(x, y, z, SS[0] if y < 19 else PL[0] if x in (13, 19) or z in (-23, -3) else (LB if (x + z) % 5 else LIME)[0])
            v.fill(x, 20, z, x, 27, z, AIR)
    for x in range(13, 17):                                          # the shaft was lined by the conservatory
        v.set(x, 19, -23, PL[0]); v.set(x, 18, -23, GLOW)        # the north row is under the parapet: a lamp, not stone
    for x in range(13, 17):
        for z in range(-22, -19): v.set(x, 19, z, GLASS)
    for x in range(13, 20):
        for z in (-23, -3): v.set(x, 20, z, CS[0]); v.set(x, 21, z, sl(PL))
    for z in range(-23, -2): v.set(19, 20, z, CS[0]); v.set(19, 21, z, sl(PL))
    tower(v, 13, -16); tower(v, 13, -8)
    for z in (-12, -11): v.set(13, 20, z, st(LB, 'west'))            # a bench in the shade, against the keep
    for x, z in ((17, -5), (17, -12), (13, -19), (17, -22)):
        v.set(x, 20, z, M + 'sandstone_wall'); v.set(x, 21, z, LANT)
    for z in (-9, -4):
        v.set(18, 20, z, M + 'decorated_pot[cracked=false,facing=west,waterlogged=false]')


def stair(v):
    # door in the east wall of the heir's chamber
    v.set(17, 7, -10, PL[0]); v.fill(17, 8, -10, 17, 10, -10, AIR)
    v.set(18, 7, -10, PL[0]); v.fill(18, 8, -10, 18, 10, -10, AIR)
    for y in range(7, 20):
        for x, z in [(19, z) for z in range(-23, -9)] + [(18, -9), (17, -11)]:
            if (z > -18 or y >= 15) and v.get(x, y, z) in (None, AIR): v.set(x, y, z, SS[0])   # not into the conservatory
    for i in range(RISE):
        x, y, z = STAIR_X, 8 + i, STAIR_Z0 - i
        v.set(x, y - 1, z, LB[0]); v.set(x, y, z, st(LB, 'north'))
        v.fill(x, y + 1, z, x, y + 3, z, AIR)
        if i % 4 == 1: v.set(17 if y > 15 else 19, y + 2, z, GLOW)
    for z in range(-21, -16):                                        # a rail around the open head of the stair
        if v.get(17, 19, z) != AIR: v.set(17, 20, z, M + 'sandstone_wall')
    v.set(18, 20, -18, M + 'sandstone_wall')


def residency(v):
    conservatory(v)
    terrace(v)
    stair(v)
