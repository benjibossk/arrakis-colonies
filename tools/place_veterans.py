"""dune:veterans_district, the quarter of the old Fedaykin outside Arrakeen, with the house of Farok (after the production design
of the third film): a wide sand street between two rows of heavy blocks that hang over it, ribbed ochre stone, steps and a slope at
their foot, tall narrow alleys that climb to the light, black grilles lit from behind, hanging globes and small fires on the ground.
The house of Farok, west side: a narrow corridor under a square light well, a low room behind walls pierced with holes, a brick wall
with traces of turquoise under a band of light, and a dark kitchen behind a long slit.
Coordinates: the street runs along z, x = 0 is its axis; y = 0 is the ground block. Each side is drawn as if it were the east one:
a = distance from the axis, 'east' = away from the street. House floors are the block F, people stand at F + 1.
Usage: python -X utf8 tools/place_veterans.py [outdir]"""
import sys, structlib
from voxkit import *
from place_arrakeen import rnd
M = 'minecraft:'; C = 'create:'
PO = fam(C + 'polished_cut_ochrum'); OC = fam(C + 'cut_ochrum'); OB = fam(C + 'cut_ochrum_bricks'); MUD = fam(M + 'mud_bricks')
SS = fam(M + 'smooth_sandstone'); CS = fam(M + 'cut_sandstone', M + 'smooth_sandstone_stairs', M + 'cut_sandstone_slab')
DR = fam(C + 'cut_dripstone'); PD = fam(C + 'polished_cut_dripstone'); SC = fam(C + 'cut_scoria')
OR = M + 'orange_terracotta'; BR = M + 'brown_terracotta'; RUST = M + 'red_terracotta'
GLOW = M + 'ochre_froglight[axis=y]'; BARS = M + 'iron_bars'; CHAIN = M + 'chain[axis=y]'; LANT = M + 'lantern[hanging=false]'; HANG = M + 'lantern[hanging=true]'
TEAL = M + 'waxed_oxidized_cut_copper'; TEAL2 = M + 'waxed_weathered_cut_copper'; WOOD = 'dunemm:mesquite'
F = 2                        # floor block of the houses
WALL, BACK = 13, 29          # street wall of the ground floor, back wall
# side (1 east, -1 west), first and last z, overhang (distance from the axis), height at the street, rise per block to the back
BLOCKS = [(1, -38, -24, 7, 12, .16), (1, -20, -6, 5, 14, .10), (1, -2, 11, 7, 11, .22), (1, 15, 37, 6, 13, .12),
          (-1, -38, -27, 6, 13, .12), (-1, -23, -6, 7, 11, .20), (-1, -2, 20, 5, 13, .10), (-1, 24, 37, 7, 12, .18)]
FAROK = 6

def stone(x, y, z):
    """Ribbed courses, broken into long slabs; the joints are darker."""
    if y % 5 == 0: return DR
    r = rnd(y // 5, x // 11, z // 7)
    return ((PO, OC, OB, OC) if r < .6 else (OC, OB, MUD, OB))[y % 4]
def roofing(x, y, z): return SS if (z // 4) % 2 else CS
def ground(x, z):
    r = rnd(x // 3, 9, z // 3)
    if abs(x) < 10 or abs(x) > 30 or abs(z) > 36: return M + 'sand'   # drifted sand in the street and around the block
    return SS[0] if r < .55 else M + 'sandstone'

class Side:
    """One side of the street, drawn as the east one."""
    def __init__(s, v, d): s.v, s.d = v, d
    def set(s, a, y, z, st): s.v.set(s.d * a, y, z, st if s.d > 0 else flip(st))
    def get(s, a, y, z): return s.v.get(s.d * a, y, z)
    def fill(s, a1, y1, z1, a2, y2, z2, st):
        for a in range(a1, a2 + 1):
            for y in range(y1, y2 + 1):
                for z in range(z1, z2 + 1): s.set(a, y, z, st(a, y, z) if callable(st) else st)
    def mark(s, a, y, z, *t): s.v.mark(s.d * a, y, z, *t)
    def chest(s, a, y, z, face, loot): s.v.chest(s.d * a, y, z, face if s.d > 0 else {'east': 'west', 'west': 'east'}.get(face, face), loot)

def floor(v):
    for x in range(-33, 34):
        for z in range(-42, 42):
            if abs(x) + max(0, abs(z) - 38) * 2 >= 34: continue
            # a bed of rock one layer down: the sand of the street must not fall into a cave below
            edge = abs(x) > 32 or z < -40 or z > 40
            v.set(x, -1, z, M + 'sandstone')
            if edge: continue
            v.set(x, 0, z, f'{SS[1]}[facing={"south" if z < 0 else "north"},half=bottom]' if abs(z) == 40 and abs(x) < 10 else ground(x, z))
    # the slope at the foot of the houses
    def slope(X, Y, Z):
        a = np.abs(X - .5)
        return np.maximum.reduce([1 - Y, Y - 1 - (a - 9.5) * .62, Y - F - 1, a - 31.5 + (Y - 1) * 1.0, np.abs(Z) - 39.5 + (Y - 1) * .8])
    v.sculpt(slope, (-32, 1, -40, 32, F, 40), lambda x, y, z: SS if rnd(x // 4, y, z // 4) < .7 else CS)

def block(v, d, z1, z2, o, h, k):
    def f(X, Y, Z):
        a = d * (X - .5)
        side = np.maximum(z1 - Z, Z - z2 - 1)
        low = np.maximum.reduce([WALL - a, a - BACK - .5 + .05 * Y, side, F - Y, Y - 8])
        # the hanging mass: its underside climbs towards the street, its face leans out
        top = Y - h - 1 - k * (a - o)
        up = np.maximum.reduce([o + .5 + .12 * (h - Y) - a, a - BACK - .5 + .05 * Y, side, (7.4 + (WALL - a) * .16 - Y) * .98, top])
        return np.minimum(low, up)
    v.sculpt(f, (min(d * 3, d * 31), F, z1, max(d * 3, d * 31), 20, z2), stone, shell=1.5)
    s = Side(v, d)
    # long plates on the roof, with dark joints between them
    for a in range(o + 2, BACK - 1):
        t = max((y for y in range(8, 21) if s.get(a, y, (z1 + z2) // 2)), default=None)
        if t is None: continue
        for z in range(z1 + 1, z2):
            if s.get(a, t, z) and (z - z1) % 6 and a % 11: s.set(a, t, z, roofing(a, t, z)[0] if 'slab' not in s.get(a, t, z) and 'stairs' not in s.get(a, t, z) else s.get(a, t, z))

def door(s, z, wide=1):
    """An opening in the street wall, a black grille on each side lit from behind, steps in front."""
    s.fill(WALL, F + 1, z - wide - 2, WALL + 1, F + 5, z + wide + 2, SC[0])
    s.fill(WALL, F + 1, z - wide, WALL + 1, F + 4, z + wide, AIR)
    for q in (-wide - 1, wide + 1):
        s.fill(WALL, F + 1, z + q, WALL, F + 4, z + q, BARS); s.fill(WALL + 1, F + 1, z + q, WALL + 1, F + 4, z + q, GLOW)
    steps(s, z, wide)
def steps(s, z, wide):
    s.fill(9, 1, z - wide, WALL - 1, 6, z + wide, AIR)
    s.fill(WALL - 3, 1, z - wide, WALL - 1, 1, z + wide, CS[0]); s.fill(WALL - 1, F, z - wide, WALL + 1, F, z + wide, CS[0])
    s.fill(WALL - 4, 1, z - wide, WALL - 4, 1, z + wide, f'{CS[1]}[facing=east,half=bottom]')
    s.fill(WALL - 2, F, z - wide, WALL - 2, F, z + wide, f'{CS[1]}[facing=east,half=bottom]')

def room(s, a1, z1, a2, z2, h, wall):
    """A shell around the inside a1..a2, z1..z2, with h blocks of air."""
    s.fill(a1 - 1, F, z1 - 1, a2 + 1, F + h + 1, z2 + 1, lambda a, y, z: SS[0] if y == F else MUD[0] if y == F + h + 1 else wall(a, y, z))
    s.fill(a1, F + 1, z1, a2, F + h, z2, AIR)
def coat(a, y, z): return (OC, OB, PO, OB, MUD)[y % 5][0]
def rug(s, a1, z1, a2, z2, cols):
    for a in range(a1, a2 + 1):
        for z in range(z1, z2 + 1):
            edge = a in (a1, a2) or z in (z1, z2)
            s.set(a, F + 1, z, M + (cols[0] if edge else cols[1] if (a + z) % 2 else cols[2]) + '_carpet')
def bench(s, a, z, face): s.set(a, F + 1, z, f'{MUD[1]}[facing={face},half=bottom]')

def home(s, z, seed):
    """An ordinary house of the quarter: one room with a bed, a rug, jars and a hearth."""
    room(s, WALL + 2, z - 3, WALL + 9, z + 3, 4, coat); door(s, z)
    rug(s, WALL + 4, z - 1, WALL + 7, z + 1, (('red', 'white', 'brown'), ('brown', 'orange', 'red'), ('orange', 'brown', 'white'))[seed % 3])
    b = WALL + 9
    s.set(b - 1, F + 1, z - 3, M + 'brown_bed[facing=east,part=foot]'); s.set(b, F + 1, z - 3, M + 'brown_bed[facing=east,part=head]')
    s.set(b, F + 1, z + 3, M + 'smoker[facing=west,lit=false]'); s.set(b, F + 1, z + 2, M + 'barrel[facing=up]'); s.set(b, F + 2, z + 2, M + 'decorated_pot')
    s.set(b, F + 1, z, M + 'decorated_pot'); s.set(WALL + 2, F + 1, z + 3, M + 'barrel[facing=up]')
    for q in (2, 3): bench(s, WALL + 5 + q, z + 3, 'south')
    s.fill(b + 1, F + 2, z - 1, b + 1, F + 3, z + 1, GLOW); s.fill(b, F + 2, z - 1, b, F + 3, z + 1, BARS)
    s.set(WALL + 6, F + 4, z, HANG)

def alley(s, z1, z2):
    """A tall narrow way between two houses: up the steps, under the beams, out to the desert."""
    s.fill(9, 1, z1, 33, 9, z2, AIR)
    s.fill(WALL - 2, F, z1, BACK, F, z2, lambda a, y, z: SS[0] if (a // 2) % 2 else CS[0]); s.fill(WALL - 4, 1, z1, BACK + 1, 1, z2, CS[0])
    s.fill(WALL - 4, 1, z1, WALL - 4, 1, z2, f'{CS[1]}[facing=east,half=bottom]'); s.fill(WALL - 2, F, z1, WALL - 2, F, z2, f'{CS[1]}[facing=east,half=bottom]')
    s.fill(BACK, F, z1, BACK, F, z2, f'{CS[1]}[facing=west,half=bottom]'); s.fill(BACK + 2, 1, z1, BACK + 2, 1, z2, f'{CS[1]}[facing=west,half=bottom]')
    for a, y in ((WALL + 1, 8), (WALL + 6, 9), (WALL + 11, 8)):
        s.fill(a, y, z1, a + 1, y + 1, z2, OB[0])
        for q, face in ((z1, 'north'), (z2, 'south')): s.fill(a, y - 1, q, a + 1, y - 1, q, f'{OB[1]}[facing={face},half=top]')
    s.set(WALL + 6, 8, (z1 + z2) // 2, HANG)

def farok(s):
    """The house of Farok. The corridor z 0..2 from the street, the low room z 5..12, the kitchen z 14..18."""
    def ribs(a, y, z): return OB[0] if (a + z) % 3 else MUD[0]
    # corridor and light well
    room(s, WALL + 2, 0, 25, 2, 4, ribs); door(s, 1)
    top = max(y for y in range(8, 21) if s.get(20, y, 1))
    for y in range(F + 5, top + 1):
        s.fill(18, y, -1, 21, y, 3, ribs(20, y, y)); s.fill(19, y, 0, 20, y, 2, AIR)
    rug(s, WALL + 2, 0, 24, 2, ('red', 'white', 'red'))
    s.fill(26, F + 2, 0, 26, F + 3, 2, SC[0]); s.set(25, F + 1, 1, M + 'decorated_pot')
    # the low room
    def brick(a, y, z):
        r = rnd(a, y, z)
        return TEAL if r < .13 else TEAL2 if r < .24 else (OB, MUD, OB)[y % 3][0]
    room(s, WALL + 2, 5, 27, 12, 4, brick)
    s.fill(22, F, 3, 24, F, 4, SS[0]); s.fill(22, F + 1, 3, 24, F + 3, 4, AIR); s.set(22, F + 3, 3, f'{MUD[1]}[facing=west,half=top]'); s.set(24, F + 3, 3, f'{MUD[1]}[facing=east,half=top]')
    # the band of light on the street side
    s.fill(WALL, F + 4, 6, WALL, F + 4, 12, GLOW); s.fill(WALL + 1, F + 4, 6, WALL + 1, F + 4, 12, BARS)
    # the wall towards the desert, pierced with staggered holes
    s.fill(28, F + 1, 5, BACK, F + 4, 18, AIR)
    for z in range(4, 20):
        for y in range(F + 1, F + 6):
            hole = 5 <= z <= 18 and F + 2 <= y <= F + 4 and (z + y) % 2 == 0
            s.set(28, y, z, AIR if hole else PO[0])
            if s.get(29, y, z) is not None or hole: s.set(29, y, z, AIR)
    # the same on the alley side of the kitchen: the slit
    room(s, WALL + 2, 14, 27, 18, 4, brick)
    s.fill(28, F + 1, 14, 28, F + 4, 18, lambda a, y, z: AIR if y in (F + 3,) and z < 18 else PO[0])
    s.fill(17, F + 1, 13, 26, F + 1, 13, MUD[0]); s.fill(17, F + 2, 13, 26, F + 3, 13, AIR)      # the long slit between the two rooms
    s.fill(24, F + 1, 13, 26, F + 3, 13, AIR)
    for a, y in ((17, F + 3), (20, F + 3), (23, F + 3)): s.set(a, y, 19, AIR); s.set(a, y, 20, AIR)       # round openings
    # furniture of the low room
    rug(s, 18, 7, 25, 10, ('brown', 'red', 'white'))
    for z in range(6, 12): s.set(WALL + 2, F + 1, z, f'{MUD[1]}[facing=west,half=bottom]' if z in (6, 11) else M + 'smooth_sandstone_slab[type=bottom]')
    for a in range(16, 20): s.set(a, F + 1, 12, M + ('orange_wool' if a % 2 else 'brown_wool'))
    s.set(21, F + 1, 8, WOOD + '_slab[type=bottom]'); s.set(21, F + 1, 9, WOOD + '_slab[type=bottom]'); s.set(20, F + 1, 8, M + 'orange_carpet'); s.set(22, F + 1, 9, M + 'orange_carpet')
    s.set(27, F + 1, 5, M + 'decorated_pot'); s.set(27, F + 1, 12, M + 'barrel[facing=up]'); s.set(27, F + 1, 11, M + 'decorated_pot'); s.set(16, F + 1, 5, M + 'barrel[facing=up]')
    for z in (5, 9): s.fill(26, F + 4, z, 27, F + 4, z, M + 'brown_wool')                          # hanging cloth
    s.set(19, F + 4, 8, HANG)
    # the kitchen
    for i, a in enumerate((16, 18, 20)):
        s.set(a, F + 1, 18, M + 'smoker[facing=north,lit=false]'); s.set(a + 1, F + 1, 18, C + 'cut_scoria'); s.set(a + 1, F + 2, 18, M + 'flower_pot')
    s.set(16, F + 2, 18, M + 'decorated_pot'); s.set(27, F + 1, 18, M + 'barrel[facing=up]'); s.set(26, F + 1, 18, M + 'barrel[facing=up]'); s.set(26, F + 2, 18, M + 'decorated_pot')
    s.set(15, F + 1, 15, M + 'brown_bed[facing=south,part=foot]'); s.set(15, F + 1, 16, M + 'brown_bed[facing=south,part=head]')
    s.set(22, F + 4, 16, HANG)

def street(v):
    # globes on long chains under the overhangs, fires, low stones, crossed posts
    for x, z in ((8, -31), (-8, -16), (8, -13), (-7, 9), (8, 6), (7, 27), (-8, 31)):
        y = next((y for y in range(5, 14) if v.get(x, y, z)), None)
        if y is None: continue
        for q in range(5, y): v.set(x, q, z, CHAIN)
        v.set(x, 4, z, GLOW)
    for x, z in ((-3, -28), (4, -17), (-4, -1), (3, 14), (-3, 29)):
        v.set(x, 1, z, M + 'campfire[facing=north,lit=true,signal_fire=false,waterlogged=false]')
        for a, b, f in ((-2, 0, 'west'), (2, 1, 'east'), (0, 2, 'south')): v.set(x + a, 1, z + b, f'{MUD[1]}[facing={f},half=bottom]')
        v.set(x + 1, 1, z - 2, M + 'brown_carpet'); v.set(x, 1, z - 2, M + 'orange_carpet')
    for x, z in ((6, -22), (-6, 22)):
        for y in range(1, 8): v.set(x, y, z, WOOD + '_log[axis=y]')
        for q in (-2, -1, 1, 2): v.set(x, 6, z + q, WOOD + '_log[axis=z]')
        for q in (-1, 1): v.set(x, 4, z + q, WOOD + '_log[axis=z]')
        v.set(x, 5, z + 2, HANG); v.set(x, 5, z - 2, HANG)

def glows(v):
    for d, z in HOMES:
        for a in (WALL + 3, WALL + 8): lit(v, d * a, F + 3, z, 10)
    for a, z, n in ((17, 1, 7), (24, 1, 7), (17, 7, 9), (24, 7, 9), (17, 11, 9), (24, 16, 7), (17, 16, 7)): lit(v, -a, F + 3, z, n)
def lit(v, x, y, z, n):
    if v.get(x, y, z) == AIR: v.set(x, y, z, M + f'light[level={n},waterlogged=false]')
HOMES = [(1, -31), (1, -13), (1, 5), (1, 21), (1, 31), (-1, -33), (-1, -14), (-1, 30)]

def district():
    v = V(); floor(v)
    for b in BLOCKS: block(v, *b)
    e, w = Side(v, 1), Side(v, -1)
    for i, (d, z) in enumerate(HOMES): home(e if d > 0 else w, z, i)
    farok(w)
    for s, a, b in ((e, -23, -21), (e, -5, -3), (e, 12, 14), (w, -26, -24), (w, -5, -3), (w, 21, 23)): alley(s, a, b)
    street(v); glows(v)
    v.mark(0, 1, 0, 'veterans_district')
    w.mark(23, F + 1, 8, 'farok')
    for x, z in ((-2, -25), (5, -15), (-5, 2), (2, 17), (-2, 32)): v.mark(x, 1, z, 'veteran')
    e.mark(WALL + 4, F + 1, 21, 'veteran')
    w.chest(27, F + 1, 16, 'west', 'sietch'); e.chest(WALL + 9, F + 1, -11, 'west', 'sietch')
    v.save('veterans_district')

if __name__ == '__main__':
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
    district()
