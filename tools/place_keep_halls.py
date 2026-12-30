"""The two halls upstairs of dune:imperial_keep (place_keep.py calls halls(v)): the throne room under the sun disc and the
round council chamber, both over the rooms of the ground floor, reached on foot from the top landing of the north-west stair.
Same coordinates as place_keep.py. ZONES lists the boxes this file writes in; test_keep_halls.js walks through them."""
import numpy as np
from voxkit import AIR, fam

M = 'minecraft:'; C = 'create:'
DR = fam(C + 'cut_dripstone'); DB = fam(C + 'cut_dripstone_bricks'); OC = fam(C + 'cut_ochrum'); PO = fam(C + 'polished_cut_ochrum')
OB = fam(C + 'cut_ochrum_bricks'); PALE = fam(M + 'smooth_sandstone'); LIME = fam(M + 'cut_sandstone')[0]; RSS = fam(C + 'cut_crimsite')
AS = fam(C + 'cut_asurine'); PAS = fam(C + 'polished_cut_asurine'); ASB = fam(C + 'cut_asurine_bricks')
PRS = fam(C + 'polished_cut_crimsite'); SAND = fam(M + 'cut_sandstone', M + 'sandstone_stairs', M + 'cut_sandstone_slab')
AND = fam(M + 'polished_andesite'); COPPER = fam(M + 'waxed_cut_copper'); DARK = fam(M + 'polished_blackstone'); PRI = fam(M + 'dark_prismarine'); DS = fam(M + 'polished_deepslate')
OR = M + 'orange_terracotta'; YE = M + 'yellow_terracotta'
RIM = M + 'smooth_quartz'; SUNGOLD = M + 'yellow_concrete'
GLOW = M + 'ochre_froglight[axis=y]'; WHITE = M + 'pearlescent_froglight[axis=y]'; BLUE = M + 'light_blue_stained_glass'
MESH = 'createdeco:industrial_iron_bars'; LANT = M + 'lantern[hanging=false]'

# boxes (x1, y1, z1, x2, y2, z2) written here
ZONES = [(-18, 22, -38, 18, 37, -7),      # throne room
         (-23, 21, -46, -18, 31, -9),     # corridor from the stair
         (-18, 21, -14, -15, 27, -10),    # its last turn
         (18, 18, -21, 37, 28, -3),       # council chamber and its steps
         (-27, 5, -41, -20, 8, -37)]      # the cue at the foot of the stair

FL, TOPAIR = 22, 36                       # floor block and highest air of the throne room
SUN = (27.5, 10.5)                        # height of the centre and radius of the sun disc, centred on the throne
CC, CZ, CY = 28, -12, 18                  # council: centre and floor base
CT = CY + 8                               # its ceiling: seven rows of air over the sunk middle

def stair(f, face, half='bottom'): return f'{f[1]}[facing={face},half={half}]'
def slab(f, half='bottom'): return f'{f[2]}[type={half}]'
def light(n): return M + f'light[level={n},waterlogged=false]'
def wallpale(x, y, z): return (PALE[0], PALE[0], PALE[0], LIME)[y % 4]
def solid(v, x, y, z, st):
    """Only where nothing solid stands yet."""
    if v.get(x, y, z) in (None, AIR): v.set(x, y, z, st)

def shell(v):
    for x in range(-18, 19):
        for z in range(-38, -6):
            if not (v.get(x, FL, z) or '').startswith((AIR, M + 'light[')): v.set(x, FL, z, PALE[0])
            solid(v, x, 37, z, PALE[0])
            for y in range(FL + 1, 37):
                if abs(x) == 18 or z in (-38, -7): solid(v, x, y, z, wallpale(x, y, z))
                else: v.set(x, y, z, AIR)

def floor(v):
    for x in range(-14, 15):              # the striped floor in front of the stair
        for z in range(-15, -7):
            a = abs(x)
            v.set(x, FL, z, (OC[0], OC[0], OR, PO[0], PO[0], YE)[(a + 1) % 6])
    for i in range(10):                   # ten treads of half a block, then the dais
        z = -16 - i; top = 2 * (FL + 1) + i + 1          # surface, in half blocks
        w = int(round(9 - i * 5 / 9))
        for x in range(-14, 15):
            f = (PRS if i % 2 else RSS) if abs(x) <= w else (PALE if i % 2 else SAND)
            for y in range(FL + 1, top // 2): v.set(x, y, z, f[0])
            if top % 2: v.set(x, top // 2, z, slab(f))
    for x in range(-14, 15):
        for z in range(-32, -25):
            f = RSS if abs(x) <= 4 else PALE
            v.fill(x, FL + 1, z, x, 27, z, f[0])
    for x in range(-18, 19):              # solid under the recess of the disc
        v.fill(x, FL + 1, -37, x, 27, -33, PALE[0])

def shaped(f, x, y, r):
    """What stands in the cell (x, y) of a wall pierced by the circle of the sun, of radius r: the full block, slab or
    stair closest to what the circle leaves of the cell, or air. That rounds the edge in half blocks."""
    n = (np.arange(8) + .5) / 8
    u, w = np.meshgrid(n, n)                           # across and up inside the cell
    stone = np.hypot(x + u - .5, y + w - SUN[0]) >= r
    top, east = w >= .5, u >= .5
    shapes = [(AIR, stone & False), (f[0], stone | True), (slab(f), ~top), (slab(f, 'top'), top)]
    for face, side in (('east', east), ('west', ~east)):
        shapes += [(stair(f, face), ~top | side), (stair(f, face, 'top'), top | side)]
    return min(shapes, key=lambda s: (s[1] != stone).sum())[0]

def disc(v):
    """The upper half of a great sun rising behind the throne, its crown just cut by the ceiling: a golden face two blocks
    back, one pale ring around it lit by unseen lamps, and a dark wall pierced by a slightly wider circle in front. The
    whole circle cannot show: the dais hides what is under it and the ceiling leaves seven rows."""
    r = SUN[1]
    cells = [(x, y) for x in range(-18, 19) for y in range(28, 37)]
    front = {(x, y): shaped(DB, x, y, r) for x, y in cells}
    ringed = {(x, y): shaped(fam(RIM), x, y, r - 1) for x, y in cells}
    for x, y in cells:
        for z, layer in ((-33, front), (-34, ringed)):
            s = layer[x, y]
            if s == PALE[0]: s = wallpale(x, y, z)
            v.set(x, y, z, s)
        v.set(x, y, -35, SUNGOLD if np.hypot(x, y + .5 - SUN[0]) < r else wallpale(x, y, -35))
        for z in (-36, -37): v.set(x, y, z, PALE[0])
    for z, layer in ((-33, front), (-34, ringed)):     # unseen lamps in the open cells along both edges
        for x, y in cells:
            if layer[x, y] != AIR: continue
            if any(layer.get((x + i, y + j), AIR) != AIR for i, j in ((1, 0), (-1, 0), (0, 1))):
                v.set(x, y, z, light(15 if z == -33 else 13))

def throne(v):
    v.fill(-1, 28, -31, 1, 29, -31, DARK[0]); v.fill(0, 30, -31, 0, 33, -31, DARK[0])     # the split back: a dark slab
    for s in (-1, 1): v.set(s, 30, -31, stair(DARK, 'east' if s < 0 else 'west'))
    v.set(0, 28, -30, stair(DARK, 'north'))
    for s in (-1, 1):
        v.set(s, 28, -30, DARK[0]); v.set(s, 29, -30, slab(DARK))
        for i in range(9):                # two prisms that lean towards each other
            y = 28 + i; o = 4 - (i + 1) // 3
            v.set(s * o, y, -31, DARK[0])
            if o > 1: v.set(s * (o - 1), y, -31, DARK[0] if i % 3 < 2 else stair(DARK, 'east' if s < 0 else 'west', 'top'))
        for x in range(5, 9):             # low dark wings of the dais
            v.set(s * x, 28, -31, PRI[0] if x < 7 else slab(PRI))
            if x < 6: v.set(s * x, 29, -31, slab(PRI))

def sides(v):
    piers = (-9, -17, -24)
    pier = lambda z: any(abs(z - p) <= 1 for p in piers)
    for s in (-1, 1):
        for z in range(-32, -7):
            base = next((y for y in range(FL + 1, 34) if v.get(s * 13, y, z) == AIR), FL + 1)
            if pier(z):                   # massive pale piers, with a foot and a head
                for x in (13, 14):
                    for y in range(base, 37): v.set(s * x, y, z, wallpale(x, y, z))
                if z - 1 in piers or z + 1 in piers or z in piers:
                    v.set(s * 12, 36, z, stair(PALE, 'east' if s > 0 else 'west', 'top'))
                    if z in piers: v.set(s * 12, base, z, stair(PALE, 'east' if s > 0 else 'west'))
            for y in range(FL + 1, 37):   # the claustra: uneven dark squares, a warm glow behind
                if pier(z): v.set(s * 15, y, z, wallpale(15, y, z))
                elif y in (FL + 1, 36): v.set(s * 15, y, z, DS[0])
                else:
                    j = z + (y // 3) % 2 * 2; k = y + (z // 4) % 3
                    v.set(s * 15, y, z, DS[0] if j % 4 == 0 or k % 4 == 0 else MESH)
                v.set(s * 17, y, z, GLOW if (y % 4 == 1 and z % 3 == 0) else (OR, OR, YE)[(y + z) % 3])
    for z in piers[:2]:               # dark beams of the roof, none near the sun
        for x in range(-12, 13): v.set(x, 36, z, DB[0])

def doors(v):
    # east, to the council: through the claustra, three steps down
    for z in range(-13, -10):
        for x in range(15, 19):
            v.set(x, FL, z, PALE[0])
            for y in range(FL + 1, FL + 5): v.set(x, y, z, AIR)

def corridor(v):
    def seg(x, z, f):
        """One column of the way: floor block f, then air. Nothing above y 29: the roof of the flank is there."""
        top = min(29, f + 4)
        for y in range(f + 1, top + 1): v.set(x, y, z, AIR)
        for y in (top + 1, top + 2):
            if y <= max(top + 1, 30 if z > -44 else top + 1): solid(v, x, y, z, DB[0])
    step = {-43: 26, -42: 25, -41: 24, -40: 23}
    def floor_at(z): return 26 if z <= -44 else step.get(z, 22)
    for z in range(-46, -8):
        for x in range(-23, -18):
            f = floor_at(z)
            turn = x == -19 and -13 <= z <= -11
            if x in (-22, -21, -20) and -45 <= z <= -11 or turn:
                v.set(x, f, z, stair(PALE, 'north') if z in step else PALE[0])
                if z in step: v.set(x, f - 1, z, DB[0])
                seg(x, z, f)
            elif x != -23 or z > -40:
                for y in range(f, min(30, f + 6) + 1): solid(v, x, y, z, bandy(y))
    for z in (-45, -44):                  # the door in the wall of the stair, on its top landing
        v.set(-23, 26, z, PALE[0])
        for y in range(27, 30): v.set(-23, y, z, AIR)
        solid(v, -23, 30, z, DB[0])
    for x in range(-18, -14):             # the last turn, into the room
        for z in range(-14, -9):
            if -13 <= z <= -11:
                if x == -18 and (v.get(x, FL, z) or '').startswith((AIR, M + 'light[')): raise ValueError(f'room below at {x},{z}')
                v.set(x, FL, z, PALE[0])
                for y in range(FL + 1, FL + 5): v.set(x, y, z, AIR)
                if x == -18: solid(v, x, FL + 5, z, DB[0])
            elif x == -18:
                for y in range(FL, FL + 5): solid(v, x, y, z, bandy(y))
    for z in (-37, -29, -21):
        v.set(-23, 24, z, GLOW)
    v.set(-23, 29, -42, GLOW)

def bandy(y): return (DB, DR, OC, DR)[y % 4][0]

def council(v):
    cx, cz = CC, CZ
    def polar(x, z): return np.hypot(x - cx, z - cz), np.degrees(np.arctan2(z - cz, x - cx))
    for x in range(cx - 10, cx + 10):
        for z in range(cz - 10, cz + 10):
            r, a = polar(x, z)
            if r >= 9.2 or x > 36: continue
            solid(v, x, CY, z, DS[0])
            for y in range(CT, 29): v.set(x, y, z, PAS[0] if y == CT else DS[0])
            if r < 7.5:                   # the floor in rings, half a block down and up again
                for y in range(CY + 2, CT): v.set(x, y, z, AIR)
                col = AND if 3.2 <= r < 4.4 or r >= 6.4 else AS if r >= 4.4 else PAS
                if r >= 6.4: v.set(x, CY + 1, z, col[0])
                elif 5.4 <= r or 3.2 <= r < 4.4: v.set(x, CY + 1, z, slab(col))
                elif r >= 4.4: v.set(x, CY + 1, z, AIR); v.set(x, CY, z, DS[0])
                else: v.set(x, CY + 1, z, AIR); v.set(x, CY, z, PAS[0] if r < 2.6 else DS[0])
                if 6.4 <= r: v.set(x, CT - 1, z, slab(PAS, 'top'))
            else:                         # the curved wall, in upright ribs of asurine
                i = int((a + 180) // 7.5)
                f = (AS, PAS, ASB, PAS)[i % 4]
                for y in range(CY + 1, CT): v.set(x, y, z, f[0])
    for x in range(cx - 8, cx + 8):       # ribs that stand out above head height, and two ledges
        for z in range(cz - 8, cz + 8):
            r, a = polar(x, z)
            if 6.7 <= r < 7.5:
                before_niche = abs(x - cx) <= 3 or (x > cx and abs(z - cz) <= 3)     # no rib hangs across a niche
                if int((a + 180) // 7.5) % 4 == 0 and not before_niche:
                    for y in range(CY + 5, CT): v.set(x, y, z, AS[0])
                else:
                    v.set(x, CT - 1, z, slab(PAS, 'top'))
    def niche(at, back):
        """A tall oval of blue light: `at(t)` the glass column t, `back(t)` the lamp behind it, both (x, z)."""
        for t in range(-2, 3):
            for y in range(CY + 2, CT):
                e = (abs(t) / 2.15) ** 3 + (abs(y - CY - 4.5) / 3.1) ** 2.6
                x, z = at(t)
                if e < 1: v.set(x, y, z, BLUE); v.set(*((back(t)[0]), y, back(t)[1]), WHITE)
                elif e < 2.0: v.set(x, y, z, PAS[0])
    niche(lambda t: (cx + t, cz - 8), lambda t: (cx + t, cz - 9))
    niche(lambda t: (cx + t, cz + 8), lambda t: (cx + t, cz + 9))
    niche(lambda t: (cx + 7, cz + t), lambda t: (cx + 8, cz + t))
    for x in range(cx - 3, cx + 4):       # the round table and its four legs
        for z in range(cz - 3, cz + 4):
            if np.hypot(x - cx, z - cz) < 2.6: v.set(x, CY + 2, z, slab(DS))
    for x, z in ((-1, -1), (1, -1), (-1, 1), (1, 1)): v.set(cx + x, CY + 1, cz + z, M + 'polished_blackstone_wall')
    v.set(cx, CY + 2, cz, DS[0])
    for x in range(cx - 7, cx + 8):       # the bench along the wall, open at the door and before the niches
        for z in range(cz - 7, cz + 8):
            r = np.hypot(x - cx, z - cz)
            if 6.2 <= r < 7.3 and v.get(x, CY + 2, z) == AIR and x > cx - 4 and abs(x - cx) > 2 and abs(z - cz) > 2:
                face = ('east' if x > cx else 'west') if abs(x - cx) > abs(z - cz) else ('south' if z > cz else 'north')
                v.set(x, CY + 2, z, stair(DARK, face))
    for x, z in ((0, 0), (-1, 0), (1, 0), (0, -1), (0, 1)): v.set(cx + x, CT, cz + z, WHITE)
    for z in range(cz - 2, cz + 3):       # the steps from the throne room, between their walls
        for x in (19, 20, 21):
            f = FL - (x - 19)             # floor block of this step
            top = f + 5
            if abs(z - cz) < 2:
                v.set(x, f, z, stair(PALE, 'west'))
                for y in range(CY, f): v.set(x, y, z, DS[0])
                for y in range(f + 1, top): v.set(x, y, z, AIR)
                v.set(x, top, z, DS[0])
            else:
                for y in range(f - 1, top + 1): v.set(x, y, z, bandy(y))
        if abs(z - cz) < 2:               # the threshold in the wall
            v.set(cx - 6, CY + 1, z, AND[0])
            for y in range(CY + 2, CY + 6): v.set(cx - 6, y, z, AIR)

def cue(v):
    """At the foot of the stair: a runner of red carpet and two lanterns."""
    for x in (-25, -24):
        for z in (-39, -38, -37):
            if v.get(x, 6, z) == AIR and v.get(x, 5, z) not in (None, AIR): v.set(x, 6, z, M + 'red_carpet')
    for x, z in ((-26, -39), (-23, -37)):
        if v.get(x, 6, z) == AIR and v.get(x, 5, z) not in (None, AIR): v.set(x, 6, z, LANT)

def glows(v):
    spots = [(x, 30, z, 11) for x in (-9, 9) for z in (-11, -20)]
    spots += [(0, 26, -12, 11), (0, 28, -18, 11), (0, 30, -23, 11)]      # the middle of the nave: the sides do not reach it
    spots += [(x, 27, z, 10) for x in (-5, 5) for z in (-9, -13, -18, -22)]
    spots += [(-21, 25, z, 9) for z in (-33, -25, -17)] + [(-21, 29, -44, 9), (-17, 25, -12, 9), (16, 25, -12, 9)]
    spots += [(CC + a, 24, CZ + b, 9) for a, b in ((-4, 0), (4, 0), (0, -4), (0, 4))]
    for x, y, z, n in spots:
        if v.get(x, y, z) == AIR: v.set(x, y, z, light(n))

def halls(v):
    shell(v); floor(v); disc(v); throne(v); sides(v); doors(v); corridor(v); council(v); cue(v); glows(v)
