"""Block-built hulls drawn from the production pictures of Part Three and of Giedi Prime, for Create Aeronautics / Sable.

    dune:block_harkonnen_transport   troop transport of House Harkonnen, a dark egg split along its back
    dune:block_escape_pod             escape pod of five seats, open on the sand

Pictures are private references, only the shapes are described: docs/ships/BLOCK_HULLS.md says what comes from them and what is made up.
Same conventions, helpers, checks and options as gen_block_flyers.py (brass = control, copper = engine mount, front = north, -z).
Usage: python tools/gen_block_hulls.py [-o output directory] [--sheets directory] [name ...]
Environment: DUNE_CLIENT_DIR (vanilla jar), DUNE_MODS_DIR (mod jars)"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gen_block_flyers as flyers
from gen_block_flyers import *

RAM = ('.RR...RR.', 'R..R.R..R', 'R.RRRRR.R', '.R.RRR.R.', '...RRR...', '....R....')      # our emblem of House Harkonnen


def wall(v, z, y1, y2, mat, trim, door=1, high=3):
    """Bulkhead across the hull at z, from skin to skin, with a framed doorway `door` blocks to each side of the middle."""
    for (x, y, q), st in list(v.b.items()):
        if q != z or st != AIR or not y1 <= y <= y2: continue
        if abs(x) <= door and y < y1 + high: continue
        v.b[x, y, z] = trim[0] if abs(x) == door + 1 or abs(x) <= door else mat[0]


def lighten(v):
    """Blocks closed in on all six sides are never seen and only weigh."""
    parts = {k for p in getattr(v, 'parts', {}).values() for k in (p[0] if isinstance(p, tuple) else p)}
    solid = {k for k, st in v.b.items() if st != AIR and '[' not in st and k not in parts}
    for x, y, z in [k for k in solid if all((k[0] + a, k[1] + b, k[2] + c) in solid for a, b, c in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)))]: v.b[x, y, z] = AIR


def harkonnen_transport():
    v = Ship('block_harkonnen_transport', 'Harkonnen troop transport, 2 crew and 12 troopers', 2600, 24)
    ax = lambda X: np.abs(X - .5)
    def egg(X, Y, Z):
        l = np.where(Z < 3, 20.5, 14.5); u = np.abs(Z - 3) / l
        return ((ax(X) / 7.7) ** 2.3 + (np.abs(Y - 5.6) / np.where(Y < 5.6, 4.6, 4.9)) ** 2.3 + u ** 2.6 - 1) * 3.2
    def skin(x, y, z):
        if y <= 2: return DEEP
        if z in (-11, -4, 3, 10): return SCORCH                                  # joints between the shells
        if y in (3, 4) and abs(x) > 5: return SCORCH
        return TUFF if y >= 8 else CDEEP
    v.sculpt(lambda X, Y, Z: np.maximum(egg(X, Y, Z), 1 - Y), (-9, 1, -19, 9, 11, 18), skin, shell=.95, inside=AIR)
    top = lambda x, z: max((y for y in range(12) if v.b.get((x, y, z), AIR) != AIR), default=None)
    # the split along the back: a dark groove one block deep, wider and deeper towards the stern, down to the door
    for z in range(-8, 18):
        for x in range(-1, 2):
            if x and z < 11: continue
            y = top(x, z)
            if y is None or y < 7: continue
            del v.b[x, y, z]
            v.set(x, y - 1, z, BLACK[0])
    # rows of small portholes, along the groove and on the flanks
    for z in range(-10, 13, 2):
        y = top(3, z)
        if '[' not in v.b.get((3, y, z), '['): v.sym(3, y, z, TINT)
        for x in range(9, 4, -1):
            if v.b.get((x, 6, z), AIR) != AIR:
                if z < -4 or z > 10: v.sym(x, 6, z, TINT)
                break
    # floor, stern door in the split, ramp
    for (x, y, z), st in list(v.b.items()):
        if y == 2 and -17 < z < 16 and (st == AIR or (x, 3, z) in v.b and v.b[x, 3, z] == AIR): v.b[x, 2, z] = SHEET if abs(x) < 5 else SCORCH[0]
        if y == 1 and st == AIR: v.b[x, y, z] = AIR
    for (x, y, z) in [k for k in v.b if k[2] >= 13 and abs(k[0]) <= 1 and 3 <= k[1] <= 5]: v.b[x, y, z] = AIR
    for (x, y, z) in [k for k in v.b if k[2] >= 16 and abs(k[0]) <= 1 and k[1] <= 2]: del v.b[x, y, z]
    v.fill(-1, 2, 14, 1, 2, 15, SHEET)
    tailramp(v, 1, 2, 16, CDEEP, SCORCH, BLACK)
    for z in (15, 16, 17, 18):
        for y in range(0 if z in (16, 17) else 1, 7 if z < 17 else 5 if z == 17 else 3): v.sym(2, y, z, BLACK[0])
    v.sym(2, 5, 17, stair(BLACK, 'north')); v.sym(2, 3, 18, stair(BLACK, 'north')); v.sym(2, 1, 18, stair(BLACK, 'north', 'top')); v.fill(-1, 6, 14, 1, 6, 16, BLACK[0])
    # four blunt feet
    for x, z in ((3, -7), (3, 9)):
        for a in (0, 1):
            for c in (0, 1, 2): v.sym(x + a, 0, z + c, stair(SCORCH, 'south', 'top') if c == 0 else stair(SCORCH, 'north', 'top') if c == 2 else SCORCH[0])
    # nose: a round dark port, the cockpit behind it
    for k in [k for k in v.b if k[2] < -17]: del v.b[k]
    for x in range(-3, 4):
        for y in range(3, 8):
            z = next(z for z in range(-17, -10) if v.b.get((x, y, z), AIR) != AIR); ring = abs(x) == 3 or y in (3, 7)
            if ring and abs(x) == 3 and y in (3, 7): continue
            v.set(x, y, z, SCORCH[0] if ring else TINT)
            if (x, y, z + 1) in v.b and v.b[x, y, z + 1] != AIR and not ring: v.b[x, y, z + 1] = AIR
    for x in (-1, 1): v.set(x, 1, -14, slab(DEEP, 'top')); v.set(x, 2, -15, DEEP[0]); v.set(2 * x, 2, -14, DEEP[0])
    v.station('pilot', -1, 3, -13, 'black'); v.control('steering wheel', -1, 3, -14)
    v.station('copilot', 1, 3, -13, 'black'); v.control('throttle levers', 1, 3, -14)
    wall(v, -9, 3, 9, SCORCH, DEEP); wall(v, 7, 3, 9, SCORCH, DEEP)
    for s in (-1, 1): v.set(3 * s, 3, -11, M + 'barrel[facing=up]')
    # hold: six seats a side facing each other, racks over them, a red runner
    for i, z in enumerate((-7, -5, -3, 0, 2, 4)):
        v.station(f'trooper {i + 1}', -5, 3, z, 'red'); v.station(f'trooper {i + 7}', 5, 3, z, 'red')
    for z in (-6, -4, -1, 1, 3, 5):
        for s in (-1, 1): v.set(5 * s, 3, z, IRON if z == -1 else slab(BLACK))
    for z in range(-8, 7): v.set(0, 3, z, M + 'red_carpet')
    for z in range(-8, 7):
        for x in (-3, 3): v.set(x, 8, z, M + 'chain[axis=z]')
    # armoury at the stern
    for z in (9, 10, 11):
        v.set(-4, 3, z, M + 'barrel[facing=east]'); v.set(4, 3, z, IRON if z == 10 else M + 'barrel[facing=west]')
        v.set(4, 4, z, trap('west', op='true'))
    v.set(-4, 4, 9, M + 'smithing_table'); v.set(-4, 4, 10, slab(BLACK))
    for z in (-6, -2, 2, 5): v.light(0, top(0, z) - 1, z, 'down', 'red')
    for z in (-7, 0, 4): v.light(-3, 7, z, 'down'); v.light(3, 7, z, 'down')
    v.light(0, 7, -11, 'down'); v.light(0, 7, 10, 'down'); v.light(0, 5, 14, 'down')
    v.mount('engine, left', -5, 4, 9); v.mount('engine, right', 5, 4, 9)
    v.walkway('cockpit', 0, 3, -12, 0, -10); v.walkway('hold', -3, 3, -8, 3, 6); v.walkway('armoury', -1, 3, 8, 1, 14)
    for i, row in enumerate(RAM):                                                 # emblem, painted on the curve of both flanks
        for j, c in enumerate(row):
            if c == 'R': v.sym(max(x for x in range(9) if v.b.get((x, 8 - i, j - 1), AIR) != AIR), 8 - i, j - 1, M + 'red_concrete')
    lighten(v)
    v.men = [(-9, 0, -14), (0, 3, 0), (1, 3, 10)]
    v.cuts = [('cut along the middle', 'side', 'x>-1'), ('inside from above, roof off', '20,62', 'y<6'), ('cross-section at the hold', 'front', 'z>-1'), ('stern', '155,12', '')]
    return v


def escape_pod():
    v = Ship('block_escape_pod', 'Escape pod, 5 seats, open on the sand', 420, 8)
    # ribbed tub: round ends, bulging flanks, a rim that curls back in around the oval opening
    prof = ([0, 1, 2, 3, 4, 5], [3.1, 4.0, 4.5, 4.5, 4.3, 3.7])
    def tub(X, Y, Z):
        r = np.interp(Y, *prof); return np.hypot(X - .5, np.maximum(np.abs(Z - .5) - 3, 0)) - r
    skin = lambda x, y, z: CDEEP if y == 4 else SCORCH if y % 2 else DEEP
    v.sculpt(lambda X, Y, Z: np.maximum(tub(X, Y, Z), np.maximum(-Y, Y - 5)), (-6, 0, -9, 6, 5, 9), skin)
    for (x, y, z) in list(v.b):
        if y and np.hypot(x, max(abs(z) - 3, 0)) < (3.3 if y < 4 else 2.4): v.b[x, y, z] = AIR
        elif not y and np.hypot(x, max(abs(z) - 3, 0)) < 2.6: v.b[x, y, z] = SHEET
    # clips that held the lid, all around the opening
    for x, z, f in ((2, -3, 'west'), (2, 0, 'west'), (2, 3, 'west')): v.sym(x, 4, z, trap(f, 'top', 'true'))
    # stern hatch and the lid, thrown down behind it: ribbed, it serves as a gangplank
    v.room(0, 1, 4, 0, 4, 8)
    for y in range(1, 5): v.sym(1, y, 7, IRON if y == 2 else CDEEP[0])
    for z in range(8, 14):
        w = 2 if 9 <= z <= 12 else 1
        for x in range(-w, w + 1): v.set(x, 0, z, slab(SCORCH if z % 2 else CDEEP))
    for x in (-1, 0, 1): v.set(x, 0, 7, SCORCH[0])
    for x in (-2, 2): v.set(x, 2, -7, IRON)                    # round ports of the thrusters, at the bow
    v.station('pilot', 0, 1, -3, 'black'); v.control('steering wheel', 0, 1, -4)
    for n, (x, z) in enumerate(((-3, -1), (3, -1), (-3, 2), (3, 2))): v.station(f'survivor {n + 1}', x, 1, z, 'orange')
    v.mount('thruster, left', -3, 1, -4); v.mount('thruster, right', 3, 1, -4)
    v.set(-3, 1, 1, M + 'barrel[facing=up]'); v.set(3, 1, 1, M + 'barrel[facing=up]')
    v.set(-3, 1, -3, SCORCH[0]); v.set(3, 1, -3, SCORCH[0])
    for x in (-3, 3): v.light(x, 2, -3, 'east' if x < 0 else 'west', 'red'); v.light(x, 2, 1, 'up')
    v.walkway('tub', -1, 1, -2, 1, 3)
    v.men = [(3, 0, 10), (0, 1, 2)]
    v.cuts = [('cut along the middle', 'side', 'x>-1'), ('from above', '20,70', ''), ('stern', '150,20', '')]
    return v


flyers.SHIPS = SHIPS = {'block_harkonnen_transport': harkonnen_transport, 'block_escape_pod': escape_pod}
if __name__ == '__main__': flyers.main()
