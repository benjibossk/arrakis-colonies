"""Block-built Harkonnen gunship, drawn from the pictures of the bombing of Sietch Tabr, for Create Aeronautics / Sable.

    dune:block_harkonnen_gunship   upright armoured pod, overlapping plates, two gun nacelles, recessed firing face

Pictures are private references, only the shapes are described: docs/ships/BLOCK_GUNSHIP.md says what comes from them and what is made up.
Same conventions, helpers, checks and options as gen_block_flyers.py (brass = control, copper = engine mount, front = north, -z).
Usage: python tools/gen_block_gunship.py [-o output directory] [--sheets directory]
Environment: DUNE_CLIENT_DIR (vanilla jar), DUNE_MODS_DIR (mod jars)"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gen_block_flyers as flyers
from gen_block_flyers import *
from gen_block_hulls import lighten

# the ram head of the banner of the pack, drawn small: black (K) on red (R)
SMALL_RAM = ('RKKKRKKKR', 'KKRKKKRKK', 'KRKKKKKRK', 'KRKRKRKRK', 'KKRKKKRKK', 'RRRKKKRRR', 'RRRRKRRRR')

# half width and half depth of the body by height: narrow keel, the dome wider than the base
YS = [0, 2, 6, 10, 14, 18, 22, 25, 27, 29, 31]
WID = [4.6, 5.4, 6.0, 6.4, 7.1, 8.0, 8.4, 7.8, 6.6, 4.8, 2.0]
DEP = [5.0, 6.0, 7.0, 7.6, 8.2, 9.0, 9.2, 8.5, 7.2, 5.2, 2.2]
SECTORS = 9                                     # plates around one tier: odd, so no seam has a mirror image
TIERS = (6, 11, 16, 21, 26)                     # lower edges of the upper tiers, shifted plate by plate
PLATE = (SCORCH, TILE, DEEP, SCORCH, BLACK, TILE, CDEEP, SCORCH)


def plates(X, Y, Z):
    """Sector round the axis, tier, and where in its tier a point lies (0 lower edge .. 1 upper edge)."""
    a = (np.arctan2(X - .5, Z - .5) / (2 * np.pi) + .5) % 1 * SECTORS
    k = np.floor(a).astype(int) % SECTORS
    shift = np.array([0, 2, -1, 1, -2, 1, 0, 2, -1])[k]
    edges = np.array((0,) + TIERS + (32,), float)
    y = np.clip(Y - np.where(Y > 3, shift, 0), 0, 31.9)
    t = np.clip(np.searchsorted(edges, y, 'right') - 1, 0, len(edges) - 2)
    u = (y - edges[t]) / (edges[t + 1] - edges[t])
    return k, t, u, a - np.floor(a)


def body(X, Y, Z):
    k, t, u, s = plates(X, Y, Z)
    relief = np.array([.25, -.2, .3, -.15, .2, -.25, .15, -.1, .05])[(k + 2 * t) % SECTORS]
    grow = np.where(Y > 3, 1.25 * (1 - u) - .55 + relief, 0)       # each plate flares at its lower edge, over the one below
    grow = grow - np.where((np.minimum(s, 1 - s) < .09) & (Y > 3) & (Y < 27), 1, 0)     # the joint between two plates
    w, d = np.interp(Y, YS, WID) + grow, np.interp(Y, YS, DEP) + grow
    r = ((np.abs(X - .5) / np.maximum(w, .5)) ** 2.4 + (np.abs(Z - .5) / np.maximum(d, .5)) ** 2.4) ** (1 / 2.4)
    return np.maximum.reduce([(r - 1) * np.minimum(w, d), -Y, Y - 31])


def skin(x, y, z):
    k, t, u, s = (np.asarray(v).item() for v in plates(np.array(x + .5), np.array(y + .5), np.array(z + .5)))
    if y < 2: return DEEP
    if min(s, 1 - s) < .09 and 3 < y < 27: return DEEP
    if y >= 29: return BLACK
    if u > .78 and 4 < y: return BLACK                                  # shadow under the plate above
    if u < .22 and (k + t) % 3 == 0 and y > 4: return SCORIA                # a few rusty lips
    return PLATE[(3 * k + 5 * t) % len(PLATE)]


def harkonnen_gunship():
    v = Ship('block_harkonnen_gunship', 'Harkonnen gunship, crew of 5', 3500, 24)
    v.sculpt(body, (-10, 0, -10, 10, 30, 10), skin, shell=.95, inside=AIR)
    solid = lambda p: v.b.get(p, AIR) != AIR
    front = lambda x, y: min((z for z in range(-11, 12) if solid((x, y, z))), default=None)
    back = lambda x, y: max((z for z in range(-11, 12) if solid((x, y, z))), default=None)

    N = ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))        # the plates leave no hole into the hull
    for x, y, z in [k for k, st in v.b.items() if st == AIR and any((k[0] + a, k[1] + b, k[2] + c) not in v.b for a, b, c in N)]:
        v.set(x, y, z, DEEP[0])

    # --- decks: hold y=2, gun deck y=8, magazine y=13, control room y=17
    inner = lambda y: [(x, z) for (x, q, z), st in list(v.b.items()) if q == y and st == AIR]
    for f in (2, 8, 13, 17):
        for x, z in inner(f): v.set(x, f, z, SHEET if abs(x) < 5 else SCORCH[0])

    # --- firing face, north: an irregular hollow lined with gun tubes, not the same left and right
    hollow = {4: (-2, 4), 5: (-3, 5), 6: (-4, 5), 7: (-5, 5), 8: (-5, 4), 9: (-5, 4), 10: (-5, 3), 11: (-5, 3), 12: (-5, 2), 13: (-4, 1), 14: (-3, 0)}
    for y, (x1, x2) in hollow.items():
        for x in range(x1, x2 + 1):
            for z in range(-11, -5):
                if (x, y, z) in v.b: v.b[x, y, z] = AIR
            v.set(x, y, -5, BLACK[0] if (x * 3 + y) % 5 else DEEP[0])
    for y, (x1, x2) in hollow.items():                             # side walls, down to the back plate
        for x, d in ((x1 - 1, x1), (x2 + 1, x2)):
            f = front(x, y)
            if f is None: f = -5
            for z in range(f, -4): v.set(x, y, z, TILE[0])
    for x in range(-3, 3): v.set(x, 14, -5, BLACK[0])              # no gap above the back plate
    for x in range(-3, 3):
        for z in range(front(x, 3) or -5, -4): v.set(x, 3, z, DEEP[0])
    for x in range(-2, 2):
        for z in range(front(x, 15) or -5, -4): v.set(x, 15, z, DEEP[0])
    tube, mouth = D + 'industrial_iron_sheet_metal[axis=z]', D + 'industrial_iron_bars'
    for x, y, n in ((-4, 12, 3), (-2, 13, 1), (-4, 10, 2), (-2, 11, 3), (0, 11, 1), (2, 10, 2), (1, 5, 2), (3, 5, 3), (3, 7, 1), (-4, 7, 1)):
        for i in range(n): v.set(x, y, -6 - i, tube)
    for dx in (-1, 0, 1):                                          # the great mortar, low and off centre
        for dy in (-1, 0, 1):
            if dx or dy: v.set(-2 + dx, 7 + dy, -6, IRON); v.set(-2 + dx, 7 + dy, -7, tube)
    v.set(-2, 7, -5, TINT)
    for p in ((-4, 12, -9), (-2, 11, -9), (3, 5, -9)): v.set(*p, mouth)
    for x, y in ((-6, 9), (-6, 8), (-6, 7), (4, 12), (5, 12), (4, 13)):      # one shoulder juts over the face
        f = front(x, y)
        if f is not None: v.set(x, y, f - 1, SCORCH[0])

    # --- nacelles, hung low on both flanks and long
    def pod(X, Y, Z):
        ax = np.abs(X - .5) - 8.6
        return (np.sqrt((ax / 2.5) ** 2 + (np.abs(Y - 8.2) / 6.3) ** 2.6 + (np.abs(Z - .3) / 4.6) ** 2.6) - 1) * 2.4
    def pskin(x, y, z):
        if y in (5, 12): return DEEP
        if z in (-2, 2): return TILE
        return (SCORCH if y > 9 else BLACK) if y != 13 else TILE
    v.sculpt(pod, (-12, 1, -6, 12, 15, 6), pskin, shell=.95, inside=None, keep=True)
    for side in (-1, 1):
        for x in (7, 8, 9):                                        # gunner's cabin, open to the gun deck
            for y in (9, 10, 11):
                for z in range(-2, 2): v.set(side * x, y, z, AIR)
        for x in (5, 6):
            for y in (9, 10, 11):
                for z in (-1, 0, 1): v.set(side * x, y, z, AIR)
        for x in (5, 6, 7, 8, 9):
            for z in range(-2, 2): v.set(side * x, 8, z, SCORCH[0])
        for x in (7, 8, 9):
            for z in range(-2, 2):
                if v.b.get((side * x, 12, z), AIR) == AIR: v.set(side * x, 12, z, BLACK[0])
            for y in (9, 10, 11):
                if v.b.get((side * x, y, 2), AIR) == AIR: v.set(side * x, y, 2, BLACK[0])
        for y in (9, 10, 11):
            for z in range(-2, 2):
                if v.b.get((side * 10, y, z), AIR) == AIR: v.set(side * 10, y, z, SCORCH[0])
            for x in (7, 8, 9):
                if v.b.get((side * x, y, -3), AIR) == AIR: v.set(side * x, y, -3, SCORCH[0])
        v.set(side * 9, 10, -3, TINT)                              # sight slit of the gunner
        for x, y, n in ((8, 6, 3), (9, 7, 2), (8, 12, 1)) if side < 0 else ((8, 7, 3), (9, 6, 2), (8, 5, 1)):
            f = front(side * x, y)
            if f is None: continue
            for i in range(1, n + 1): v.set(side * x, y, f - i, tube)
        name = 'left' if side < 0 else 'right'
        v.station(f'gunner, {name} nacelle', side * 8, 9, -1, 'red'); v.control(f'gun lever, {name}', side * 8, 9, -2)
        v.light(side * 9, 9, 1, 'up', 'red')
        v.walkway(f'way to the {name} nacelle', min(side * 5, side * 7), 9, 0, max(side * 5, side * 7), 1)

    # --- control room behind one long slit of dark glass, off centre
    for y in (19, 20):
        for x in range(-6 + (y == 20), 1 + (y == 20)):
            f = front(x, y)
            if f is not None and f < -5: v.set(x, y, f, TINT)
    v.station('pilot', -2, 18, -5, 'black'); v.control('steering wheel', -2, 18, -6)
    v.station('copilot', 1, 18, -5, 'black'); v.control('throttle levers', 1, 18, -6)
    for x in (-5, 4): v.set(x, 18, -2, M + 'barrel[facing=up]'); v.set(x, 18, -1, IRON)
    v.walkway('control room', -3, 18, -4, 3, 2)

    # --- bombardier, low behind the guns
    v.station('bombardier', 0, 3, -2, 'orange'); v.control('release lever', 0, 3, -3)
    v.walkway('hold', -2, 3, -1, 2, 2)
    for x in (-3, 3):
        for z in (-2, 0, 2): v.set(x, 3, z, M + 'barrel[facing=up]' if z else IRON)
    for x in (-4, 4):
        for z in (-3, -2, 3): v.set(x, 9, z, M + 'barrel[facing=up]')

    for x in (-3, 3):                                              # magazine of the guns
        for z in (-3, -2, 1, 2): v.set(x, 14, z, M + 'barrel[facing=up]' if z % 2 else IRON)
    for x, z in ((-2, 3), (2, -3)): v.light(x, 14, z, 'up', 'red')

    # --- one ladder at the back, from the hold to the control room
    for y in range(3, 18): v.set(0, y, 4, ladder('north')); v.set(0, y, 5, SCORCH[0])
    for y in range(18, 21): v.set(0, y, 4, AIR)
    v.walkway('gun deck', -3, 9, -1, 3, 2)

    # --- stern door and ramp
    for y in (3, 4, 5):
        for x in (-1, 0, 1):
            for z in range(3, 11): v.b[x, y, z] = AIR
    for y in (3, 4, 5): v.set(0, y, 4, ladder('north')); v.set(0, y, 3, AIR)
    for x in (-1, 0, 1): v.set(x, 6, back(x, 6) or 6, BLACK[0])
    zb = max(z for x, y, z in v.b if y == 2 and abs(x) <= 1 and v.b[x, y, z] != AIR)
    for x in (-1, 1):
        for y in range(3, 8): v.set(x * 2, y, zb, BLACK[0])
    for i, y in enumerate((2, 1, 0)):
        for x in (-1, 0, 1):
            v.set(x, y, zb + 1 + i, stair(SCORCH, 'north'))
            for z in range(zb + 2 + i, 12):
                if (x, y, z) in v.b: v.b[x, y, z] = AIR
    for x in (-1, 0, 1): v.set(x, 1, zb + 1, SCORCH[0]); v.set(x, 0, zb + 1, SCORCH[0]); v.set(x, 0, zb + 2, SCORCH[0])
    for i in range(4):                                             # cheeks of the ramp, nobody falls off the side
        for x in (-2, 2):
            for y in range(0, max(1, 6 - i)): v.set(x, y, zb + i, SCORCH[0])
            v.set(x, max(1, 6 - i), zb + i, stair(SCORCH, 'north'))
    v.set(0, 5, 5, SCORCH[0])
    # the ram of the House over the door
    for i, row in enumerate(SMALL_RAM):
        for j, c in enumerate(row):
            z = back(j - 4, 20 - i)
            if z is not None: v.set(j - 4, 20 - i, z, M + ('black_concrete' if c == 'K' else 'red_concrete'))

    # --- lights: inside, then a few warm ones under the lips of the plates
    for x in (-2, 2): v.light(x, 7, 1, 'down', 'red'); v.light(x, 7, -2, 'down', 'red')
    for x, z in ((-4, 1), (4, 1), (-2, -3), (2, 4)): v.light(x, 9, z, 'up')
    for x, z in ((-4, 1), (4, 1), (-4, -4), (3, -4), (-2, 4), (2, 4)): v.light(x, 18, z, 'up', 'red')
    v.mount('lifting engine, left', -3, 3, 4); v.mount('lifting engine, right', 3, 3, 4)
    v.mount('thruster, left', -4, 9, 4); v.mount('thruster, right', 4, 9, 4)
    floors = {k: st for k, st in v.b.items() if k[1] in (2, 8, 13, 17) and st != AIR}; lighten(v); v.b.update(floors)
    v.men = [(3, 0, 13), (0, 3, 1), (-2, 9, 1), (1, 18, 0)]
    v.cuts = [('cut along the middle', 'side', 'x>-1'), ('cut across, at the nacelles', 'front', 'z>-1'), ('gun deck from above', '20,62', 'y<12'), ('magazine from above', '20,62', 'y<16'), ('control room from above', '20,62', 'y<21')]
    return v


flyers.SHIPS = SHIPS = {'block_harkonnen_gunship': harkonnen_gunship}
if __name__ == '__main__': flyers.main()
