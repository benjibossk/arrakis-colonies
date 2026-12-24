"""dune:alia_temple, the temple of Alia and its praying plaza, on Arrakis (after the production design of the third film):
a leaning wall of ochre stone cut by fine courses, a great ringed bowl sunk in it with one small dark door at its bottom,
a stair and a narrow causeway up to that door, a stele wider at the top than at the foot, a plaza of prayer mats.
Behind the door: the meditation room (mirror pool, ringed wall with a slit of light), and under it the red shrine of Leto.
Coordinates: x = 0 is the axis of the stair, south (+z) the plaza; y = 0 is the ground block, people stand at y = 1.
The causeway and the meditation room have their floor block at y = 17. Usage: python -X utf8 tools/place_alia_temple.py [outdir]"""
import sys, structlib
from voxkit import *
from place_arrakeen import rnd
M = 'minecraft:'; C = 'create:'
DR = fam(C + 'cut_dripstone'); PD = fam(C + 'polished_cut_dripstone'); DB = fam(C + 'cut_dripstone_bricks'); SB = fam(C + 'small_dripstone_bricks')
MUD = fam(M + 'mud_bricks'); OC = fam(C + 'cut_ochrum'); PO = fam(C + 'polished_cut_ochrum'); OB = fam(C + 'cut_ochrum_bricks'); PALE = fam(C + 'polished_cut_limestone'); LIME = fam(C + 'cut_limestone')
DARK = M + 'brown_terracotta'; BLACK = M + 'black_terracotta'; GLOW = M + 'ochre_froglight[axis=y]'; WHITE = M + 'pearlescent_froglight[axis=y]'
RB = fam(M + 'red_nether_bricks'); RS = fam(M + 'smooth_red_sandstone'); RED = M + 'red_terracotta'; RCON = M + 'red_concrete'; WINE = M + 'crimson_hyphae[axis=y]'
LANT = M + 'soul_lantern[hanging=false]'
W, FRONT, BACK, TOP = 41, 8, -46, 56      # half width at the ground, foot of the wall, back, last course
FLOOR = 17                                # floor block of the causeway and of the meditation room
DEEP = 14                                 # depth of the bowl
STELE = (-23, 19)                         # x, z of the stele

def stone(x, y, z):
    """Fine horizontal courses, broken into long slabs."""
    if y % 7 == 0: return DB
    r = rnd(y // 7, (x + 3 * (y // 7)) // 11, z // 11)
    if y < 15 and z > -9: return (PD, MUD, DR, OB)[y % 4] if r < .6 else (MUD, OC, MUD, DR)[y % 4]     # the foot is darker
    return (PO, OC, OB, PO)[y % 4] if r < .8 else (OC, MUD, OC, OB)[y % 4]
def face(Y):
    """z of the wall: a sloping base, a ledge, then the great wall that barely leans."""
    return np.where(Y < FLOOR + 1, FRONT - .68 * Y, -8 - .11 * (Y - FLOOR))
def bowl(X, Y, Z, grow=0.):
    """Oblique cone in rings: its lower edge climbs from y = 14 to the door while it narrows."""
    d = np.clip(-8 - Z, -4, DEEP); q = np.floor(d / 2) * 2
    r = 15 - 11 * np.clip(q, 0, DEEP) / DEEP + grow; low = 14 + 4 * np.clip(q, 0, DEEP) / DEEP
    return np.maximum(np.hypot(X - .5, Y - (low + r - grow)) - r, -8 - DEEP - Z)

def mass(v):
    def f(X, Y, Z):
        a = np.abs(X - .5)
        base = np.maximum.reduce([a - (W + .5) + .12 * Y, Z - face(Y), BACK - Z + .05 * np.maximum(Y - 24, 0), -Y, Y - TOP - 1])
        # shoulders: the wall steps down on both sides, the top is cut in long slanted slabs
        base = np.maximum(base, np.where(a > 31, Y - 47, np.where(a > 22, Y - 52, -9)))
        # leaning buttresses against the base, with dark gaps between them
        k = np.floor(a / 9); w = np.abs(a - k * 9 - 4.5)
        but = np.maximum.reduce([w - 3.6, Z - (FRONT + 3.5 - .8 * Y - (k % 2)), Y - 14 - (k % 2) * 2, -Y, 5 - a, a - 40, -12 - Z])
        # raised lip of the bowl
        lip = np.maximum.reduce([bowl(X, Y, Z, 2.4), Z - face(np.maximum(Y, FLOOR + 1)) - 1.6, -14 - Z])
        out = np.minimum.reduce([base, but, lip])
        seam = np.maximum.reduce([a - 1.5, 43 - Y, face(Y) - 2.5 - Z])            # the joint that runs up from the bowl
        slot = np.maximum.reduce([np.abs(Y - 49.5) - .6, np.abs(a - 24) - 9, face(Y) - 1.5 - Z])
        # louvres on the flanks and on the back
        rib = np.maximum.reduce([np.abs((Y - 20) % 9 - 4.5) - .6, 18 - Y, Y - 46, a * 0 + .9 - (a - (W + .5) + .12 * Y + 2.4), np.abs(Z + 29) - 11])
        back = np.maximum.reduce([np.abs(Y - 40) - 7, np.abs(a % 6 - 3) - .6, a - 27, Z - BACK - 2.4 - .05 * (Y - 24)])
        return np.maximum.reduce([out, -bowl(X, Y, Z), -seam, -slot, -rib, -back])
    v.sculpt(f, (-W - 1, 0, BACK, W + 1, TOP, FRONT + 5), stone, shell=1.6, inside=None)
    # the depths of the joints are in shadow
    for y in range(44, TOP + 1):
        z = int(np.floor(face(np.float64(y + .5)) - 2.5)) - 1
        for x in (-1, 0, 1): v.set(x, y, z, DARK); v.set(x, y, z - 1, DARK)
    # the roof: long blades that rise towards the wall, a sunken court between them
    for x0, x1, h in ((-21, -13, 2), (-11, -4, 3), (4, 11, 3), (13, 21, 2)):
        for z in range(-42, -14):
            t = h if z > -30 else h - 1
            for x in range(x0, x1 + 1):
                for y in range(TOP + 1, TOP + t): v.set(x, y, z, stone(x, y, z)[0])
                v.set(x, TOP + t, z, f'{DB[2]}[type=bottom]' if z not in (-42, -15) and x not in (x0, x1) else stone(x, 1, z)[0])
    # shadow line under the ledge, relief bands on the great wall
    for x in range(-34, 35):
        for y in (22, 38, 46):
            if abs(x) < 18: continue
            z = 0
            while v.get(x, y, z) in (None, AIR) and z > -30: z -= 1
            if (x // 5 + y) % 3: v.set(x, y, z, DARK)

def stair(v):
    """Stair from the plaza, then the causeway over the lower lip of the bowl."""
    for i in range(FLOOR + 1):
        z = 13 - i
        for x in range(-6, 7):
            for y in range(0, i): v.set(x, y, z, stone(x, y, z)[0])
            if abs(x) <= 3: 
                if i: v.set(x, i, z, f'{PALE[1]}[facing=north,half=bottom]' if i <= FLOOR else PALE[0])
                for y in range(i + 1, i + 7): v.set(x, y, z, AIR)
            elif i:
                for y in range(i, i + 2 + (abs(x) > 4)): v.set(x, y, z, stone(x, y, z)[0])
    for z in range(-8 - DEEP - 3, 13 - FLOOR):
        for x in range(-4, 5):
            if z >= -8 - DEEP or abs(x) < 2:
                for y in range(FLOOR - 3, FLOOR + 1): v.set(x, y, z, PALE[0] if y == FLOOR and abs(x) < 4 else stone(x, y, z)[0])
            if abs(x) == 4 and z >= -8 - DEEP + 2: v.set(x, FLOOR + 1, z, DR[0]); v.set(x, FLOOR + 2, z, DR[2] + '[type=bottom]')
            if abs(x) < 4 and z >= -8 - DEEP: v.fill(x, FLOOR + 1, z, x, FLOOR + 5, z, AIR)
    for z in (-6, -12): v.sym(4, FLOOR + 2, z, DR[0]); v.sym(4, FLOOR + 3, z, LANT)

def room(v, f, bounds, pal, wall=1.6):
    """A cavity f < 0 with its walls, inside the hollow mass."""
    v.sculpt(lambda X, Y, Z: np.maximum(f(X, Y, Z) - wall, -f(X, Y, Z)), bounds, pal)
    v.sculpt(f, bounds, lambda *_: AIR)

def meditation(v):
    z0, z1, F = -42, -25, FLOOR
    f = lambda X, Y, Z: np.maximum.reduce([np.abs(X - .5) - 13.5 + .32 * (Y - F - 1), F + 1 - Y, Y - F - 18, z0 - Z, Z - z1])
    inner = lambda x, y, z: (PD, DR, PD, DB)[y % 4]
    room(v, f, (-17, F - 1, z0 - 3, 17, F + 20, z1 + 2), inner)
    v.fill(-13, F, z0, 13, F, z1 - 1, PALE[0])
    v.fill(-1, F + 1, z1, 1, F + 4, -8 - DEEP, AIR); v.fill(-2, F + 5, z1, 2, F + 5, z1 + 1, DARK)
    for y in range(F + 1, F + 6): v.fill(-2, y, z1 + 1, -2, y, z1 + 2, DARK); v.fill(2, y, z1 + 1, 2, y, z1 + 2, DARK)
    # mirror pool
    v.fill(-6, F - 1, -36, 6, F - 1, -28, BLACK); v.fill(-6, F, -36, 6, F, -28, DARK); v.fill(-5, F, -35, 5, F, -29, M + 'water[level=0]')
    # dais and the seat of Alia
    for i, (hw, za) in enumerate(((8, -37), (6, -38), (4, -39))):
        v.fill(-hw, F + 1 + i, z0, hw, F + 1 + i, za, PALE[0]); v.fill(-hw, F + 1 + i, za, hw, F + 1 + i, za, f'{PALE[1]}[facing=north,half=bottom]')
    v.fill(-1, F + 4, -41, 1, F + 4, -41, DARK); v.sym(2, F + 4, -41, DARK); v.sym(2, F + 5, -41, LANT)
    # rings on the end wall around the slit of light
    for x in range(-13, 14):
        for y in range(F + 1, F + 18):
            r = np.hypot(x, y - F - 8)
            if abs(x) <= 13 - .32 * (y - F) and 3 < r < 10 and int(r) % 2 == 0: v.set(x, y, z0, PD[0])
    for y in range(F + 4, F + 18):
        v.set(0, y, z0 - 1, WHITE); v.set(0, y, z0, M + 'white_stained_glass'); v.sym(1, y, z0, DARK)
    # leaning fins and floor lights along the side walls
    for z in range(-38, -25, 4):
        for y in range(F + 1, F + 15): v.sym(int(13 - .32 * (y - F)), y, z, DB[0])
        v.sym(12, F, z + 2, GLOW)
def way_down(v):
    """From the north-west corner of the meditation room to the vestibule of the shrine."""
    X, F = -18, FLOOR
    v.fill(X - 3, F - 1, -43, -13, F + 5, -39, DR[0]); v.fill(X - 1, F + 1, -42, -11, F + 3, -40, AIR); v.fill(X - 1, F, -42, -12, F, -40, PALE[0])
    for i in range(1, FLOOR + 1):
        z, y = -40 + i, F + 1 - i
        v.fill(X - 2, y - 1, z, X + 2, y + 5, z, DB[0]); v.fill(X - 1, y + 1 - 1, z, X + 1, y + 4, z, AIR)
        for x in range(X - 1, X + 2): v.set(x, y, z, f'{PALE[1]}[facing=north,half=bottom]')
        if i % 5 == 0: v.set(X - 2, y + 3, z, GLOW); v.set(X + 2, y + 3, z, GLOW)

def shrine(v):
    zc, z0, z1 = -36, -44, -25
    red = lambda x, y, z: RB if (y + abs(x)) % 5 == 0 else RED if (y + abs(x)) % 5 < 3 else RCON
    # vestibule under the bowl
    room(v, box(-20, 1, -22, 7, 7, -14), (-23, 0, -25, 9, 9, -12), lambda x, y, z: (DR, PD, DB)[y % 3])
    v.fill(-20, 0, -22, 6, 0, -15, DB[0])
    for x in (-14, -7, 5): v.set(x, 0, -15, GLOW)
    # the red hall: straight walls, an inverted pyramid hangs from the ceiling down to the relic
    def hall(X, Y, Z):
        a = np.maximum(np.abs(X - .5), np.abs(Z - zc - .5) * .9)
        return np.maximum.reduce([np.abs(X - .5) - 11.5, 1 - Y, Y - 14, z0 - Z, Z - z1, Y - 7.6 - .75 * a])
    v.sculpt(box(-13, 0, z0 - 1, 14, 15.9, z1 + 1), (-13, 0, z0 - 1, 13, 15, z1), red)
    v.sculpt(hall, (-13, 1, z0, 13, 14, z1), lambda *_: AIR)
    for x in range(-11, 12):
        for z in range(z0, z1):
            y = 7
            while y < 15 and v.get(x, y, z) == AIR: y += 1
            if y < 14: v.set(x, y, z, RB[0] if (x + z) % 2 else M + 'red_nether_bricks')
            v.set(x, 0, z, M + 'polished_blackstone' if max(abs(x), abs(z - zc)) % 4 == 3 else RED)
    # round entrance, ring after ring
    for z in range(z1, -22 + 1):
        r0 = 4.6 + .7 * (z - z1)
        for x in range(-10, 11):
            for y in range(1, 12):
                r = np.hypot(x, y - 4.5)
                if z == -22 and y > 6: continue
                if r < r0: v.set(x, y, z, AIR)
                elif z < -22 and r < r0 + 3: v.set(x, y, z, M + ('polished_blackstone' if z % 2 else 'red_nether_bricks'))
        for x in range(-4, 5): v.set(x, 0, z, M + 'polished_blackstone')
    # rings and chevrons in relief on the end wall and the sides
    for x in range(-11, 12):
        for y in range(1, 14):
            r = np.hypot(x, y - 4)
            if v.get(x, y, z0) == AIR and 3 < r < 11 and int(r) % 3: v.set(x, y, z0, RED if int(r) % 3 == 1 else RCON)
    for z in range(z0 + 2, z1 - 1):
        for y in range(1, 12):
            if (abs(z - zc) + y) % 6 < 2 and v.get(11, y, z) == AIR: v.sym(11, y, z, RB[0])
    # the relic: two steps, a pillar, the lit case
    v.fill(-3, 1, zc - 3, 3, 1, zc + 3, RB[2] + '[type=bottom]'); v.fill(-2, 1, zc - 2, 2, 1, zc + 2, M + 'polished_blackstone')
    v.fill(0, 2, zc, 0, 3, zc, M + 'polished_blackstone_bricks'); v.set(0, 3, zc, M + 'chiseled_polished_blackstone')
    v.fill(-1, 4, zc - 1, 1, 4, zc + 1, M + 'polished_blackstone_slab[type=top]'); v.set(0, 4, zc, M + 'shroomlight')
    v.fill(-1, 5, zc - 1, 1, 6, zc + 1, M + 'red_stained_glass'); v.set(0, 5, zc, M + 'skeleton_skull[rotation=0]'); v.set(0, 6, zc, AIR)
    v.fill(-1, 7, zc - 1, 1, 7, zc + 1, M + 'shroomlight')
    for x, z in ((8, -42), (8, -28)): v.sym(x, 0, z, M + 'shroomlight')
    v.sym(6, 1, z0 + 1, M + 'red_candle[candles=4,lit=true]')

def stele(v):
    cx, cz = STELE
    def f(X, Y, Z):
        a, b = np.abs(X - cx - .5), Z - cz - .5
        return np.maximum.reduce([a - 3.4 - .075 * Y, b - 3 - .03 * Y, -b - 3 - .09 * Y, -Y, Y - 45 + .35 * b])
    hole = lambda X, Y, Z: np.maximum(np.hypot(X - cx - .5, Y - 36.5) - 3.4, cz - Z)
    v.sculpt(minus(f, hole), (cx - 8, 0, cz - 9, cx + 8, 47, cz + 6), stone)
    # the shaft: a ladder up to the round window
    v.fill(cx, 1, cz - 1, cx, 37, cz - 1, AIR)
    for y in range(1, 35): v.set(cx, y, cz - 1, M + 'ladder[facing=south]')
    v.fill(cx, 1, cz, cx, 32, cz, AIR)
    for y in range(4, 32):                       # the slit
        for z in range(cz + 1, cz + 7):
            if v.get(cx, y, z) not in (None,): v.set(cx, y, z, AIR if z > cz + 1 else M + 'iron_bars')
    v.fill(cx - 2, 34, cz - 2, cx + 2, 34, cz + 2, PALE[0]); v.set(cx, 34, cz - 1, M + 'ladder[facing=south]')
    v.fill(cx - 2, 35, cz - 2, cx + 2, 38, cz, AIR); v.set(cx, 39, cz - 1, GLOW)
    for z in range(cz - 6, cz - 1): v.fill(cx, 1, z, cx, 2, z, AIR)
    v.fill(cx, 0, cz - 1, cx, 0, cz, PALE[0]); v.set(cx, 33, cz, PALE[0])
    for y in range(1, 35): v.set(cx, y, cz - 2, v.get(cx, y, cz - 2) if y > 2 else AIR)
    # the ladder starts above the doorway: it hangs on the wall over it
    v.set(cx, 1, cz - 1, AIR); v.set(cx, 2, cz - 1, AIR)
    for y in (1, 2): v.set(cx + 1, y, cz, stone(cx, y, cz)[0]); v.set(cx, y, cz, M + 'ladder[facing=west]')
    v.chest(cx - 2, 35, cz - 2, 'south', 'sietch')

def plaza(v):
    for x in range(-44, 45):
        for z in range(5, 47):
            if v.get(x, 0, z) not in (None, AIR): continue
            a = abs(x) - 4; i, j = a % 10, (z - 15) % 10
            aisle = a < 0 or i < 2 or j < 2 or z < 15
            v.set(x, 0, z, (LIME if (x + z) % 9 else PALE)[0] if aisle else stone(x, 1, z)[0])
            if not aisle and a < 40 and (i % 2 == 1) and (j % 2 == 1) and abs(x - STELE[0]) + abs(z - STELE[1]) > 1 and v.get(x, 1, z) is None and rnd(x, z, 7) < .93:
                v.set(x, 1, z, M + ('brown_carpet' if rnd(x, z) < .7 else 'orange_carpet' if rnd(x, z) < .8 else 'light_gray_carpet'))
    # low walls on both sides, with braziers at the crossings
    for z in range(8, 47):
        for x in (43, 44):
            for y in range(1, 3 + (z % 10 < 3)): v.sym(x, y, z, stone(x, y, z)[0])
    for z in (16, 26, 36, 46):
        for x in (5, 25):
            if v.get(-x, 1, z) in (None, AIR) and v.get(x, 1, z) in (None, AIR): v.sym(x, 1, z, DB[0]); v.sym(x, 2, z, LANT)

def alia_temple():
    v = V(); mass(v); meditation(v); shrine(v); way_down(v); stair(v); stele(v); plaza(v)
    g = lambda x, y, z: v.mark(x, y, z, 'alia_g')
    v.mark(0, FLOOR + 1, -10, 'alia_temple')
    for x in (-8, 8): g(x, 1, 14)
    g(-3, FLOOR + 1, -5); g(3, FLOOR + 1, -5); g(-8, FLOOR + 1, -27); g(8, FLOOR + 1, -27); g(4, 1, -18)
    v.mark(0, 1, -31, 'alia_shrine')
    v.chest(10, FLOOR + 1, -41, 'south', 'sietch'); v.chest(-9, 1, -43, 'south', 'sietch')
    v.save('alia_temple')

if __name__ == '__main__':
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
    alia_temple()
