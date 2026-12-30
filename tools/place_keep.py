"""dune:imperial_keep, the Keep of Muad'Dib on Arrakis (after the production design of the third film):
a leaning wall of ochre courses, half rings that sink into it round a bronze door, a dark joint that climbs from the door to the roof,
wide red-brown steps, and a court with a round landing pad between two wedges.
Inside, on one floor (floor block y = 5): the guest greenroom behind the door, the sanctum to the north, the apartment of Irulan
to the west, the ringed tunnel and the equipment room to the east, the cell above them, a stair to the roof in the north-west.
Coordinates: x = 0 is the axis of the door, south (+z) the landing pad; y = 0 is the ground block, people stand at y = 1.
Usage: python -X utf8 tools/place_keep.py [outdir]"""
import sys, structlib
from voxkit import *
from place_arrakeen import rnd
from place_keep_halls import halls
M = 'minecraft:'; C = 'create:'
DR = fam(C + 'cut_dripstone'); PD = fam(C + 'polished_cut_dripstone'); DB = fam(C + 'cut_dripstone_bricks')
MUD = fam(M + 'mud_bricks'); OC = fam(C + 'cut_ochrum'); PO = fam(C + 'polished_cut_ochrum'); OB = fam(C + 'cut_ochrum_bricks')
PALE = fam(M + 'smooth_sandstone'); LIME = fam(M + 'cut_sandstone'); SC = fam(C + 'cut_scoria'); PS = fam(C + 'polished_cut_scoria')
RSS = fam(C + 'cut_crimsite'); RUST = M + 'red_terracotta'; OR = M + 'orange_terracotta'; YE = M + 'yellow_terracotta'; BR = M + 'brown_terracotta'
BRONZE = M + 'waxed_exposed_cut_copper'; BRONZE2 = M + 'waxed_exposed_chiseled_copper'; BLUE = M + 'waxed_oxidized_copper_grate'
GLOW = M + 'ochre_froglight[axis=y]'; WHITE = M + 'pearlescent_froglight[axis=y]'; BARS = M + 'iron_bars'; LANT = M + 'lantern[hanging=false]'
WOOD = 'dunemm:mesquite'
F = 5                                     # floor block of the rooms
W, BACK, TOP, SHOULDER = 40, -57, 38, 29  # half width at the ground, back of the mass, roofs of the middle and of the flanks
CY = F + 6                                # height of the centre of the rings
DEEP = 8                                  # depth of the rings
ST = (-27, -42)                           # x, z of the stair to the roof

def stone(x, y, z):
    """Fine horizontal courses, broken into long slabs."""
    if y % 9 == 0: return DB
    r = rnd(y // 6, (x + 5 * (y // 6)) // 13, z // 13)
    return (PO, OC, OB, PO)[y % 4] if r < .75 else (OC, MUD, OC, OB)[y % 4]
def bands(x, y, z): return (PD, DR, PD, DB)[y % 4]
def grain(x, y, z): return (OC, PO, MUD, OC, OB)[(y * 3 + rnd(y, x // 5, z // 5).__trunc__()) % 5]
def st(f, face, half='bottom'): return f'{f[1]}[facing={face},half={half}]'
def sl(f, half='bottom'): return f'{f[2]}[type={half}]'

def mass(v):
    def f(X, Y, Z):
        a = np.abs(X - .5)
        front, back_ = Z - 1 + .06 * Y, BACK - Z + .08 * Y
        body = np.minimum(np.maximum.reduce([a - (W + .5) + .12 * Y, front, back_, -Y, Y - SHOULDER - 1]),
                          np.maximum.reduce([a - 22 + .06 * (Y - SHOULDER), front, back_, SHOULDER - 2 - Y, Y - TOP - 1]))
        # the two wedges of the court: a leaning inner face, a back that falls towards the desert
        wing = np.maximum.reduce([a - (W + .5) + .12 * Y, (21 + .42 * Y) - a, Y - 25 + .8 * Z, Z - 30, -3 - Z, -Y])
        # louvres on the flanks and on the back
        rib = np.maximum.reduce([np.abs((Z + 1.5) % 4 - 2) - .6, 12 - Y, Y - 26, (W + .5) - .12 * Y - 1.4 - a, np.abs(Z + 43) - 10])
        back = np.maximum.reduce([np.abs(a % 6 - 3) - .6, a - 21, 26 - Y, Y - 35, Z - (BACK + .08 * Y) - 1.4])
        ledge = np.maximum.reduce([np.abs(Y - 33.5) - .6, np.abs(a - 13) - 7, .06 * Y * 0 + (1 - .06 * Y) - 1.5 - Z])
        return np.maximum.reduce([np.minimum(body, wing), -rib, -back, -ledge])
    v.sculpt(f, (-W - 1, 0, BACK - 1, W + 1, TOP, 31), stone, shell=1.7, inside=None)
    # roofs: a parapet, long blades over the middle
    for x0, x1, h in ((-18, -11, 2), (-8, -3, 3), (3, 8, 3), (11, 18, 2)):
        for z in range(-48, -9):
            t = h - (z < -34)
            for x in range(x0, x1 + 1):
                for y in range(TOP + 1, TOP + t): v.set(x, y, z, stone(x, y, z)[0])
                v.set(x, TOP + t, z, sl(DB) if z not in (-48, -10) and x not in (x0, x1) else stone(x, 1, z)[0])

def rings(v):
    """Half rings that sink into the wall: each one is a block deeper and smaller, light and shade by turns."""
    for d in range(DEEP):
        r = 17 - 11.2 * d / (DEEP - 1); z = 1 - d
        tube = lambda X, Y, Z, r=r: np.maximum(np.abs(np.hypot(X - .5, Y - CY - .5) - r - 1.3) - 1.3, F + 1 - Y)
        v.sculpt(tube, (-21, F + 1, z, 21, CY + 21, z), lambda *_: (PALE if d % 2 else PO), keep=False)
        for x in range(-18, 19):
            for y in range(F + 1, CY + 19):
                if np.hypot(x, y - CY) < r - .35: v.set(x, y, z, AIR)
        v.fill(-18, F, z, 18, F, z, PALE[0])
    # the joint above the door
    for y in range(CY + 5, TOP + 1):
        for x in (-1, 0, 1):
            for z in range(-5, 3): v.set(x, y, z, AIR)
            v.set(x, y, -6, BR); v.set(x, y, -7, BR)
        for s in (-2, 2):
            for z in range(-6, 1):
                if v.get(s, y, z) not in (None, AIR): v.set(s, y, z, DR[0])
    # the bronze door: a disc in low relief, open in the middle
    for x in range(-7, 8):
        for y in range(F + 1, CY + 8):
            r = np.hypot(x, y - CY)
            for z in (-7, -8):
                if r < 6.3: v.set(x, y, z, BRONZE2 if (abs(x) + y) % 3 == 0 or int(r) == 5 else BRONZE)
                else: v.set(x, y, z, DR[0])

def steps(v):
    """The wide stair: red-brown flights, a pale one in the middle, pale cheeks."""
    for i in range(F + 1):
        z = 8 - i
        for x in range(-18, 19):
            for y in range(0, i): v.set(x, y, z, stone(x, y, z)[0])
            a = abs(x)
            if a > 15:
                for y in range(1, F + 1): v.set(x, y, z, PALE[0] if y == F else stone(x, y, z)[0])
                v.set(x, F + 1, z, AIR)
            elif i: v.set(x, i, z, st(PALE if a < 5 and a != 4 else RSS, 'north'))
    for z in range(2, 4): v.fill(-18, 1, z, 18, F - 1, z, C + 'cut_dripstone'); v.fill(-18, F, z, 18, F, z, PALE[0]) if z == 2 else None
    for z in (4, 8): v.sym(17, F + 1, z, DB[0]); v.sym(17, F + 2, z, LANT)

def court(v):
    cx, cz, R = 0, 22, 11
    for x in range(-W, W + 1):
        for z in range(1, 37):
            if v.get(x, 0, z) not in (None, AIR) and abs(x) > 20: continue
            if abs(x) > 34 - max(0, z - 30): continue
            r = np.hypot(x - cx, z - cz)
            b = (LIME if (x // 4 + z // 4) % 3 else PALE)[0]
            if r < R + .5: b = SC[0] if int(r) in (R, 7) else PS[0] if int(r) == 3 or (abs(x) < 1 and r > 7) else DR[0]
            elif r < R + 2: b = PALE[0]
            elif abs(x) < 4 and z < cz: b = RUST if abs(x) < 3 else BR
            v.set(x, 0, z, b)
            if v.get(x, 1, z) is None: v.fill(x, 1, z, x, 9, z, AIR)
    for i in range(12):                   # lamps set flush round the pad
        a = i * np.pi / 6 + .26; v.set(round(np.cos(a) * 12), 0, cz + round(np.sin(a) * 12), GLOW)
    for z in (13, 31): v.sym(16, 1, z, DB[0]); v.sym(16, 2, z, DB[0]); v.sym(16, 3, z, LANT)

# ---------- the rooms: volumes first, so that every wall is there before any is opened ----------
def green(X, Y, Z): return np.maximum.reduce([Y - F - 15 + 1.12 * np.abs(X - .5), np.abs(X - .5) - 11, F + 1 - Y, -23 - Z, Z + 9])
def sanctum(X, Y, Z): return np.maximum.reduce([np.abs(X - .5) - 15.5, F + 1 - Y, Y - F - 9 - .27 * (X + 15), -52 - Z, Z + 30])
def irulan(X, Y, Z): return np.maximum.reduce([-34 - X, X + 14, F + 1 - Y, Y - F - 17, np.abs(Z + 16.5) - 9.5 + .12 * (Y - F)])
AX, AZ = 27.5, -16.5                      # centre of the equipment room
def armoury(X, Y, Z):
    r = np.hypot(X - AX, Z - AZ); return np.maximum.reduce([r - 9 + .55 * (Y - F - 1), F + 1 - Y, Y - F - 12])
J = F + 4                                 # floor of the cell
def cell(X, Y, Z): return np.maximum.reduce([np.abs(X - 27.5) - 6.5, J + 1 - Y, Y - J - 12, np.abs(Z + 44) - 6.5])
def post(X, Y, Z): return np.maximum.reduce([np.abs(X + 27) - 7, F + 1 - Y, Y - F - 6, -51 - Z, Z + 30])

def rooms(v):
    R = [(green, (-14, F, -25, 14, F + 17, -8), bands), (sanctum, (-19, F, -55, 19, F + 20, -28), grain), (irulan, (-37, F, -28, -12, F + 19, -5), bands),
         (armoury, (16, F, -28, 39, F + 14, -5), bands), (cell, (19, J, -53, 36, J + 14, -35), bands), (post, (-36, F, -53, -18, F + 8, -28), stone)]
    for f, b, pal in R: v.sculpt(lambda X, Y, Z: np.maximum(f(X, Y, Z) - 1.7, -f(X, Y, Z)), b, pal)
    for f, b, pal in R: v.sculpt(f, b, lambda *_: AIR)

def tunnel(v, axis, c, y0, lo, hi, r, pals, step=None):
    """Ringed tunnel along x or z, `c` = its middle on the other axis: two radii by turns, two colours, a flat floor (y0) that climbs one block a step."""
    for i, q in enumerate(range(lo, hi + 1)):
        up = 0 if step is None else max(0, min(4, step(q))); cy = y0 + up + r - .4; R = r + (.8 if i % 2 else 0); p = pals[i % len(pals)][0]
        for a in range(-int(R) - 3, int(R) + 4):
            for y in range(y0 + up - 1, int(cy + R) + 4):
                d = np.hypot(a, y - cy); x, z = (q, c + a) if axis == 'x' else (c + a, q)
                if y <= y0 + up: v.set(x, y, z, PALE[0] if abs(a) <= R and y == y0 + up else p) if abs(a) <= R + 1 else None
                elif d < R: v.set(x, y, z, AIR)
                elif d < R + 2 and v.get(x, y, z) != AIR: v.set(x, y, z, p)

def lattice(v, axis, q, c, cy, r, mat, open_=(9, 9), y0=0):
    """Round lattice door of rounded cells; the columns between open_ stay free."""
    for a in range(-int(r) - 1, int(r) + 2):
        for y in range(y0, int(cy + r) + 2):
            if np.hypot(a, y - cy) >= r or open_[0] <= a <= open_[1]: continue
            x, z = (q, c + a) if axis == 'x' else (c + a, q)
            v.set(x, y, z, mat)

def coffin(v, x, y, z, h=9):
    """The dark ribbed case that hangs upright, without touching the ground."""
    f = lambda X, Y, Z: (np.sqrt(((X - x - .5) / 1.7) ** 2 + ((Z - z - .5) / 1.5) ** 2 + (np.abs((Y - y - h / 2) / (h / 2)) ** 2.6)) - 1) * 1.6
    v.sculpt(f, (x - 2, y, z - 2, x + 2, y + h, z + 2), lambda X, Y, Z: PS if Y % 2 else SC)
    top = y + h
    while v.get(x, top, z) == AIR and top < y + h + 14: v.set(x, top, z, M + 'chain[axis=y]'); top += 1

def greenroom(v):
    v.fill(-11, F, -23, 11, F, -10, LIME[0])
    for z in range(-23, -9):              # inlaid floor: a great circle, and the path of light from the door
        for x in range(-11, 12):
            r = np.hypot(x, z + 16.5)
            if int(r) in (6,): v.set(x, F, z, OC[0])
            elif abs(x) < 2: v.set(x, F, z, PALE[0])
    for z in (-12, -13, -17, -18, -22):      # triangular ribs that carry the vault
        g = lambda X, Y, Z: np.maximum(green(X, Y, Z), -(Y - F - 13.6 + 1.12 * np.abs(X - .5)))
        v.sculpt(lambda X, Y, Z: np.maximum(g(X, Y, Z), 7.4 - np.abs(X - .5) - 9 * (Y > F + 5)), (-12, F + 1, z, 12, F + 15, z), lambda *_: PALE if z % 5 else DR)
    for z in range(-22, -9):              # the skylight in the ridge
        if z in (-12, -13, -17, -18, -22): continue
        for x in (-1, 0, 1):
            y = F + 10
            while v.get(x, y, z) == AIR and y < F + 17: y += 1
            v.set(x, y, z, WHITE if x == 0 else PALE[0])
    coffin(v, 0, F + 3, -17, 8)
    for s in (-5, 5):                     # troughs and bowls of pale stone
        v.set(s, F + 1, -15, st(PALE, 'north', 'top')); v.set(s, F + 1, -14, sl(PALE, 'top')); v.set(s, F + 1, -13, st(PALE, 'south', 'top'))
        v.set(s, F + 1, -20, M + 'sandstone_wall'); v.set(s, F + 2, -20, M + 'decorated_pot[facing=north,cracked=false,waterlogged=false]')
    for s in (-1, 1):
        for z in (-11, -15, -20): v.set(s * 11, F, z, GLOW)
        for z in (-13, -14, -15): v.set(s * 5, F, z, WHITE)
        for z in (-11, -15, -20): v.set(s * 6, F + 9, z, GLOW)
    for x in range(-2, 3):
        for z in (-12, -13): v.set(x, F, z, BR if abs(x) == 2 or z == -12 else RUST)

def sanctum_in(v):
    for x in range(-15, 16):
        for z in range(-52, -30): v.set(x, F, z, (PO if (x // 3 + z // 5) % 4 else OC)[0])
    # west: deep niches between pillars, for the veiled guards
    for z in range(-51, -30):
        if (z + 51) % 4 != 3:
            v.fill(-18, F + 1, z, -16, F + 6, z, AIR); v.fill(-19, F + 1, z, -19, F + 6, z, DB[0]); v.fill(-18, F, z, -16, F, z, DR[0]); v.fill(-18, F + 7, z, -16, F + 7, z, DB[0])
            if (z + 51) % 4 == 1: v.set(-18, F + 7, z, GLOW)
        else:
            v.fill(-17, F + 1, z, -15, F + 8, z, PD[0]); v.set(-14, F + 1, z, st(PD, 'west')); v.set(-14, F + 7, z, st(PD, 'west', 'top'))
    # east: the wall of long grain, washed by the light at its foot
    for z in range(-51, -30): v.set(16, F + 1, z, GLOW); v.set(15, F + 1, z, sl(PALE))
    for z in range(-52, -30):
        for y in range(F + 3, F + 17, 2):
            if v.get(15, y, z) == AIR and rnd(y, z // 4, 5) < .6: v.set(15, y, z, st(MUD if y % 4 else OC, 'east', 'top'))
    # north: the cross of light
    for y in range(F + 3, F + 16):
        if v.get(0, y, -52) == AIR: v.set(0, y, -53, M + 'white_stained_glass'); v.set(0, y, -54, WHITE)
    for x in range(-15, 16): v.set(x, F + 8, -53, M + 'white_stained_glass'); v.set(x, F + 8, -54, WHITE)
    # the altar on its square steps, under a shaft that goes up to the sky
    cz = -42
    for i, r in enumerate((6, 5, 4, 3, 2)):
        for x in range(-r, r + 1):
            for z in range(cz - r, cz + r + 1): v.set(x, F + 1 + i // 2, z, sl(PALE) if i % 2 == 0 else PALE[0])
    v.fill(-1, F + 3, cz - 1, 1, F + 5, cz + 1, PD[0])
    v.set(0, F + 6, cz, M + 'brown_carpet')
    v.fill(-4, F + 12, cz - 3, 4, TOP + 3, cz + 3, PD[0]); v.fill(-3, F + 10, cz - 2, 3, TOP + 5, cz + 2, AIR)

def irulan_in(v):
    zc, xw = -17, -34
    for x in range(-34, -14):             # the golden floor: rugs of circles and borders
        for z in range(-26, -7):
            r = np.hypot(x + 21, z - zc)
            v.set(x, F, z, BR if int(r) in (6,) else YE if int(r) in (2, 4) and (x + z) % 2 else OR if r < 6.5 else (OC if (x + z) % 5 else PO)[0])
    # the keyhole: a round bay over a straight one, stepped out to the open air
    def key(z, y, g=0.): return min(np.hypot(z - zc, y - F - 10) - 5.6 - g, max(abs(z - zc) - 3.2 - g, y - F - 9))
    for x in range(xw - 9, xw + 1):
        g = .55 * (xw - x) if x > xw - 4 else 1.8
        for z in range(-27, -6):
            for y in range(F + 1, F + 19):
                k = key(z, y, g)
                if k < 0: v.set(x, y, z, AIR)
                elif k < 2.2 and v.get(x, y, z) is not None and x > xw - 7: v.set(x, y, z, (PALE if (xw - x) % 2 else OC)[0])
        if x > xw - 7: v.fill(x, F, zc - 4, x, F, zc + 4, PALE[0])
    for z in range(-27, -6):              # its lattice of uneven cells
        for y in range(F + 1, F + 19):
            if key(z, y, .55) < 0:
                jz = z + (y // 4) % 3; jy = y + (jz // 3) % 2 * 2
                v.set(xw - 1, y, z, M + 'polished_blackstone' if jz % 3 == 0 or jy % 4 == 0 else M + 'yellow_stained_glass_pane')
    for x in range(xw, -27):              # two round steps before the bay, the desk on them
        for z in range(-26, -7):
            r = np.hypot(x - xw, (z - zc) * .8)
            if r < 6.5 and v.get(x, F + 1, z) == AIR: v.set(x, F + 1, z, PALE[0] if r < 5.6 else sl(PALE))
    for z in (-19, -18, -17, -16, -15): v.set(-31, F + 2, z, WOOD + '_planks' if abs(z - zc) == 2 else WOOD + '_slab[type=top]')
    v.set(-31, F + 3, -18, M + 'candle[candles=3,lit=true]'); v.set(-31, F + 3, -16, M + 'flower_pot'); v.set(-32, F + 2, zc, WOOD + '_stair[facing=west,half=bottom]')
    for s in (-1, 1):                     # two long curved benches, cushions, vases on pillars
        for x in range(-27, -15):
            z = zc + s * int(round(np.sqrt(max(0, 64 - (x + 21) ** 2 * .75))))
            if v.get(x, F + 1, z) == AIR:
                v.set(x, F + 1, z, WOOD + f"_stair[facing={'south' if s > 0 else 'north'},half=bottom]")
        for x in (-28, -16):
            z = zc + s * 8
            for y in range(F + 1, F + 4):
                if v.get(x, y, z) in (AIR,) or y > F + 1: v.set(x, y, z, PALE[0] if y == F + 1 else M + 'sandstone_wall')
            v.set(x, F + 4, z, M + 'decorated_pot[facing=east,cracked=false,waterlogged=false]')
        for x in (-31, -23, -18):         # tall frames, one inside the other
            for y in range(F + 1, F + 11):
                z = zc + s * 11
                while v.get(x, y, z) != AIR: z -= s
                if y > F + 1 or x != -23: v.set(x, y, z + s, OB[0] if y < F + 10 else DB[0])
    for z in (-21, -12): v.set(-24, F + 17, z, GLOW); v.set(-18, F + 17, z, GLOW)
    v.fill(-17, F + 1, -25, -16, F + 1, -25, M + 'bookshelf'); v.set(-15, F + 1, -25, M + 'lectern[facing=south]')

def armoury_in(v):
    for x in range(17, 39):
        for z in range(-27, -5):
            r = np.hypot(x - 27, z + 17)
            if r < 9.6: v.set(x, F, z, SC[0] if int(r) == 7 else MUD[0] if int(r) == 5 else DR[0])
    # rifles in rows along the leaning wall, on two shelves
    for k in range(44):
        a = k * np.pi / 22; ca, sa = np.cos(a), np.sin(a)
        if abs(sa) < .42 and ca < 0 or abs(ca) < .42 and sa < 0: continue          # the two ways in
        for y, r in ((F + 1, 8.2), (F + 3, 7.2)):
            x, z = 27 + round(ca * r), -17 + round(sa * r)
            if y == F + 1 and v.get(x, y, z) == AIR: v.set(x, y, z, sl(PS, 'top'))
            if v.get(x, y + 1, z) == AIR and v.get(x, y, z) != AIR: v.set(x, y + 1, z, M + ('lightning_rod[facing=up,powered=false]' if k % 3 else 'chain[axis=y]'))
    v.set(27, F + 11, -17, GLOW)
    for x, z in ((23, -12), (32, -12)): v.set(x, F + 1, z, PALE[0]); v.set(x, F + 2, z, M + 'sandstone_wall'); v.set(x, F + 3, z, GLOW)
    v.set(31, F + 1, -17, M + 'smithing_table'); v.set(31, F + 1, -16, M + 'grindstone[face=floor,facing=north]')

def cell_in(v):
    v.fill(21, J, -50, 33, J, -38, MUD[0])
    # plates of triangles with a round port in each: open to the sky on the outer walls, lit from behind on the others
    for y in range(J + 1, J + 13):
        for q in range(-7, 8):
            for wall in 'wens':
                x, z = {'w': (20, -44 + q), 'e': (34, -44 + q), 'n': (27 + q, -51), 's': (27 + q, -37)}[wall]
                dx, dz = {'w': (-1, 0), 'e': (1, 0), 'n': (0, -1), 's': (0, 1)}[wall]
                i, j = (q + 7) % 5, (y - J + 2) % 5
                hole = i in (2, 3) and j in (2, 3) and abs(q) < 6
                if hole and not (wall == 's' and abs(q) < 4 and y < J + 7):
                    if wall in 'en':
                        for n in range(0, 9): v.set(x + dx * n, y, z + dz * n, AIR)
                        v.set(x + dx * 2, y, z + dz * 2, BARS)
                    else: v.set(x, y, z, AIR); v.set(x + dx, y, z + dz, OR + '' if (q + y) % 4 else GLOW)
                elif abs(q) < 7: v.set(x, y, z, (OB if i == j or i + j == 5 else PO if i in (0,) or j == 0 else OC)[0])
    for x in range(21, 34):               # a stone bench all round, and the ports of the ceiling
        for z in range(-50, -37):
            if max(abs(x - 27), abs(z + 44)) == 6 and not (z == -38 and abs(x - 27) < 4): v.set(x, J + 1, z, DR[0])
    for x in (23, 27, 31):
        for z in (-48, -44, -40): 
            if (x, z) != (27, -44): v.set(x, J + 12, z, AIR); v.set(x, J + 13, z, GLOW if (x + z) % 3 == 0 else OR)
    coffin(v, 27, J + 2, -46, 9)

def post_in(v):
    v.fill(-34, F, -51, -20, F, -30, OC[0]); X, Z = ST
    # square spiral round a core of 3 by 3, two turns up to the roof of the flank
    v.fill(X - 4, F + 1, Z - 4, X + 4, SHOULDER, Z + 4, DB[0]); v.fill(X - 3, F + 1, Z - 3, X + 3, SHOULDER + 4, Z + 3, AIR); v.fill(X - 1, F + 1, Z - 1, X + 1, SHOULDER, Z + 1, PD[0])
    y = F
    for turn in range(2):
        for face, (ux, uz), (ox, oz) in (('west', (-1, 0), (0, 1)), ('north', (0, -1), (-1, 0)), ('east', (1, 0), (0, -1)), ('south', (0, 1), (1, 0))):
            for i in (-1, 0, 1):          # from one corner to the next, three steps
                y += 1
                for w in (2, 3):
                    x, z = X + ux * i + ox * w, Z + uz * i + oz * w
                    v.set(x, y, z, st(PALE, face)); v.set(x, y - 1, z, DB[0]) if y > F + 1 else None
            for a in (2, 3):              # the landing in the corner
                for b in (2, 3): v.set(X + ux * a + ox * b, y, Z + uz * a + oz * b, PALE[0])
        v.set(X - 1, y - 4, Z, GLOW); v.set(X + 1, y - 7, Z, GLOW); v.set(X, y - 9, Z + 1, GLOW); v.set(X, y - 2, Z - 1, GLOW)
    v.fill(X + 2, F + 1, Z + 2, X + 3, F + 3, Z + 4, AIR); v.fill(X + 4, F + 1, Z + 2, X + 4, F + 3, Z + 3, AIR)
    # roof: a rail round the well, open where the last flight ends
    for q in range(-4, 5):
        for x, z in ((X - 4, Z + q), (X + q, Z - 4), (X + q, Z + 4)): v.set(x, SHOULDER + 1, z, sl(DB))
    for z in (-34, -33, -32):             # mats and water jars of the guard
        v.set(-32, F + 1, z, M + 'brown_carpet'); v.set(-31, F + 1, z, M + 'orange_carpet')
    v.set(-33, F + 1, -31, M + 'barrel[facing=up,open=false]'); v.set(-22, F + 1, -31, LANT); v.set(-33, F + 1, -36, LANT)

def ways(v):
    v.fill(-2, F + 1, -10, 2, F + 5, -6, AIR); v.fill(-1, F + 6, -8, 1, F + 6, -7, AIR); v.fill(-3, F, -10, 3, F, -6, PALE[0])
    striped = (PALE, SC); orange = ((RUST,), (OR,), (BR,))
    tunnel(v, 'z', 0, F, -31, -23, 3.6, striped)                                                       # greenroom to sanctum
    tunnel(v, 'x', -17, F, 9, 19, 3.2, orange)                                                         # greenroom to equipment room
    for x in (11, 15):
        for a, y in ((-5, F + 4), (5, F + 4), (-4, F + 7), (4, F + 7)): v.set(x, y, -17 + a, GLOW)
    lattice(v, 'x', 13, -17, F + 2.8, 3.2, BLUE, (-1, 1), F + 1)
    tunnel(v, 'z', 27, F, -37, -25, 3.0, (DR, OC), lambda z: -z - 27)                                  # up to the cell
    for i in range(4): v.fill(25, F + 1 + i, -28 - i, 29, F + 1 + i, -28 - i, st(PALE, 'north'))
    lattice(v, 'z', -36, 27, J + 2.6, 3.0, M + 'waxed_weathered_copper_grate', (-1, 1), J + 1)
    # greenroom to the apartment, apartment to the guard post: tall narrow doors in stepped frames
    v.fill(-14, F, -20, -8, F + 7, -14, DR[0]); v.fill(-14, F + 1, -18, -8, F + 5, -16, AIR); v.fill(-15, F + 1, -19, -14, F + 6, -15, AIR); v.fill(-8, F + 1, -19, -8, F + 6, -15, AIR)
    for x in range(-13, -7):
        for z in (-20, -14):
            if v.get(x, F + 3, z) == DR[0] and green(x + .5, F + 3.5, z + .5) < -1.5: v.fill(x, F + 1, z, x, F + 7, z, AIR)
    v.fill(-25, F, -31, -21, F + 6, -25, DB[0]); v.fill(-24, F + 1, -31, -22, F + 5, -25, AIR); v.fill(-24, F, -31, -22, F, -25, PALE[0])

def glows(v):
    """Unseen light where the lamps do not reach: the halls are too high for them."""
    spots = [(x, F + y, z, 14) for x in (-29, -21) for y in (4, 12) for z in (-21, -13)]              # apartment
    spots += [(27 + a, F + y, -17 + b, 12) for a, b in ((-5, 0), (5, 0), (0, -5), (0, 5)) for y in (4, 9)]
    spots += [(x, J + 5, z, 9) for x in (23, 31) for z in (-48, -40)]                                 # cell
    spots += [(x, F + 5, z, 9) for x in (-10, 10) for z in (-35, -42, -49)]                           # sanctum
    spots += [(x, F + 6, z, 12) for x in (-6, 6) for z in (-12, -17, -21)]                            # greenroom
    spots += [(x, F + 4, z, 9) for x in (-31, -23) for z in (-47, -34)]
    for x, y, z, n in spots:
        if v.get(x, y, z) == AIR: v.set(x, y, z, M + f'light[level={n},waterlogged=false]')

def keep():
    v = V(); mass(v); court(v); rings(v); steps(v); rooms(v)
    greenroom(v); sanctum_in(v); irulan_in(v); armoury_in(v); cell_in(v); post_in(v); ways(v); halls(v); glows(v)
    g = lambda x, y, z: v.mark(x, y, z, 'keep_g')
    v.mark(0, F + 1, -11, 'imperial_keep')
    for x in (-13, 13): g(x, 1, 11)
    g(-7, F + 1, 0); g(7, F + 1, 0); g(-7, F + 1, -36); g(24, F + 1, -14); g(-24, F + 1, -33)
    g(24, J + 1, -41)
    v.mark(0, 1, 22, 'keep_pad')
    v.chest(33, F + 1, -20, 'west', 'sietch'); v.chest(-18, F + 1, -9, 'north', 'sietch'); v.chest(-34, F + 1, -50, 'south', 'sietch')
    v.save('imperial_keep')

if __name__ == '__main__':
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
    keep()
