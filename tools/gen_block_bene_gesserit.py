"""Block-built ship of the Sisterhood: dune:block_bene_gesserit_ship.

Shape taken from the ship that lands on Wallach IX in the series Dune: Prophecy: a short black cowl with a wide rounded mouth in the nose,
a thick tube for a lip, a broad ramp, swept fins above and below the stern, and long thin needles trailing behind.
Pictures are private references, only the shape is described: docs/ships/BLOCK_BENE_GESSERIT.md

Same conventions, helpers, checks and options as gen_block_flyers.py (brass = control, copper = engine mount, front = north, -z).
Usage: python tools/gen_block_bene_gesserit.py [-o output directory] [--sheets directory] [name ...]
Environment: DUNE_CLIENT_DIR (vanilla jar), DUNE_MODS_DIR (mod jars)"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gen_block_flyers as flyers
from gen_block_flyers import *
from gen_block_hulls import wall, lighten

F, R = -17, 13                                # nose and stern of the cowl
MW, M1, M2 = 4, 3, 6                          # mouth: half width, first and last open layer
NEEDLES = ((5, 10), (5, 6))                   # x and y of the axis of the needles, mirrored
TIP = 41                                      # last block of a needle
RINGS = (17, 24, 31)                          # paler rings along the needles
OAK = fam(M + 'dark_oak_planks')
ax = lambda X: np.abs(X - .5)


def cowl(X, Y, Z):
    """Superellipse: blunt nose, full shoulders, then a taper to the collar that holds the needles."""
    zs = [F, F + 1, F + 3, F + 7, 1, 7, R + 1]
    w = np.interp(Z, zs, [6.2, 7.2, 8.0, 8.5, 8.5, 7.6, 5.6])
    b = np.interp(Z, zs, [2.0, 1.6, 1.0, 1.0, 1.0, 1.8, 3.6]); t = np.interp(Z, zs, [12.2, 13.4, 14.8, 15.9, 15.6, 14.6, 12.6])
    m, h = (b + t) / 2, (t - b) / 2
    s = ((ax(X) / w) ** 3 + (np.abs(Y - m) / h) ** 3) ** (1 / 3)
    return np.maximum.reduce([(s - 1) * np.minimum(w, h), F - Z, Z - (R + 1)])


def skin(x, y, z):
    if z == R: return BLACK
    if z == R - 2: return CDEEP                                                   # collar
    if y >= 14 and abs(x) < 4: return CDEEP if (z + 60) % 5 == 0 else BLACK       # slatted back
    if y <= 2: return BLACK
    if y == 8: return CDEEP                                                       # long belt between the decks
    if (z + 60 + (4 if y < 8 else 0)) % 8 == 0 or y in (5, 12): return BLACK      # seams of the plates, staggered from one deck to the other
    return TILE if (z + 60 + (4 if y < 8 else 0)) // 8 % 2 else DEEP


def needles(v):
    for cx, cy in NEEDLES:
        def cone(X, Y, Z):
            r = np.interp(Z, [4, 12, 21, 29, TIP - 5], [2.0, 1.6, 1.3, .8, .5]); return np.maximum.reduce([np.hypot(ax(X) - cx, Y - cy - .5) - r, 6 - Z, Z - (TIP - 4)])
        w = V(); w.sculpt(cone, (-8, 2, 6, 9, 13, TIP - 4), lambda x, y, z: CDEEP if z in RINGS else BLACK)
        for (x, y, z), st in w.b.items():
            if st != AIR and (z >= R or v.b.get((x, y, z)) is None): v.b[x, y, z] = st
        for z in range(R - 1, TIP - 4): v.sym(cx, cy, z, CDEEP[0] if z in RINGS else BLACK[0])
        for z in range(TIP - 4, TIP + 1): v.sym(cx, cy, z, M + 'chain[axis=z]')


def fins(v):
    """Four swept fins, high at the front edge and running down to the stern, and the wire that trails from each tip."""
    free = lambda p: v.b.get(p) is None or '[type=' in v.b[p] or 'half=' in v.b[p]   # air, or a bevel of the hull to close under the fin
    for z in range(4, 17):
        top = min(18.5, 14.5 + (z - 4) * 2) if z < 7 else 18.5 - (z - 7) * .62    # raked front edge, long rear edge
        n = int(top)
        for y in range(11, n + 1):
            x, step = 3 + (y - 11) // 2, y > 11 and (y - 11) % 2 == 0             # a step outwards every second layer
            for i in ({x - 1} if step and y == n else {x - 1, x} if step else {x}):
                if free((i, y, z)) and (z <= R or y > 12): v.sym(i, y, z, slab(TUFF) if y == n and top % 1 < .5 else CDEEP[0] if z < 7 else TUFF[0])
        for y in range(max(0, (z - 8) // 2), 6):                                  # the lower pair also stands on the ground
            x = 4 + (5 - y) // 2
            for i in ({x - 1, x} if (5 - y) % 2 == 0 and y < 5 else {x}):
                if free((i, y, z)) and 4 < z <= R + 2: v.sym(i, y, z, CDEEP[0] if z < 7 else TUFF[0])


def ship():
    v = Ship('block_bene_gesserit_ship', 'Ship of the Sisterhood, 2 crew and 9 sisters', 4000, 24)
    v.sculpt(cowl, (-9, 1, F, 10, 17, R + 1), skin, shell=.95, inside=AIR)
    inner = lambda y: [(x, z) for (x, q, z), st in v.b.items() if q == y and st == AIR]
    for x, z in inner(8): v.set(x, 8, z, OAK[0] if -11 < z < 0 and abs(x) < 6 else CDEEP[0])
    for x, z in inner(2): v.set(x, 2, z, M + 'red_nether_bricks' if abs(x) < 2 and z < 0 else BLACK[0] if (x + z) % 2 else DEEP[0])
    v.fill(-3, 1, 0, 3, 1, 6, BLACK[0])
    v.fill(-3, 0, -9, 3, 0, 6, BLACK[0])                                          # keel plate on the ground
    # --- the mouth: rounded opening, tube lip standing out of the nose, ramp as wide as the opening
    v.fill(-MW, M1, F, MW, M2, F + 3, AIR); v.fill(-MW, 2, F, MW, 2, F + 3, CDEEP[0])
    P = TUFF
    for y in range(M1, M2 + 1):
        for z in (F - 1, F): v.sym(MW + 1, y, z, P[0])
    v.fill(-MW, M2 + 1, F - 1, MW, M2 + 1, F, P[0])
    v.set(MW + 1, M2 + 1, F - 1, stair(P, 'west')); v.set(-MW - 1, M2 + 1, F - 1, stair(P, 'east'))
    v.sym(MW, M2, F - 1, stair(P, 'east', 'top')); v.sym(MW, M2, F, stair(P, 'east', 'top'))   # rounded inner corners
    v.sym(MW + 1, 2, F - 1, P[0]); v.sym(MW + 1, 2, F, P[0])
    v.fill(-MW, 2, F - 1, MW, 2, F - 1, CDEEP[0])
    ramp(v, -MW, MW, 2, F - 2, TILE, BLACK, -1)
    for i in range(2): v.sym(MW + 1, 1 - i, F - 2 - i, slab(BLACK)); v.sym(MW + 1, 0, F - 2, BLACK[0])
    # grille over the mouth, as in the picture, and the narrow window of the cockpit above it
    for x in range(-3, 4):
        for z in range(F - 1, F + 3):
            if v.b.get((x, 8, z)) not in (None, AIR) and v.b.get((x, 8, z - 1)) is None: v.b[x, 8, z] = M + 'deepslate_tile_stairs[facing=south,half=top]'
    for (x, y, z), st in list(v.b.items()):
        if st == AIR or z > F + 5 or y not in (10, 11): continue
        if (abs(x) < 6 and z < F + 2) or (abs(x) >= 6 and z in (F + 3, F + 4)): v.b[x, y, z] = TINT if x and abs(x) != 4 else BLACK[0]
    # --- hall: ribs that meet under the ceiling, benches between them, a dark nave
    for z in (-13, -9, -5, -1):
        for s in (-1, 1):
            for y in range(3, 8):
                xs = [x for x in range(4, 9) if v.b.get((x * s, y, z)) == AIR]
                for x in xs:
                    if x >= (6 if y < 6 else 5 if y == 6 else 4): v.set(x * s, y, z, TILE[0])
            v.set(3 * s, 7, z, stair(TILE, 'east' if s > 0 else 'west', 'top')); v.set(4 * s, 6, z, stair(TILE, 'east' if s > 0 else 'west', 'top'))
        for x in range(-2, 3): v.set(x, 7, z, slab(TILE, 'top'))
    k = 0
    for z in (-11, -7, -3):
        for s, n in ((-1, 'left'), (1, 'right')): k += 1; v.station(f'sister {k}, {n}', 5 * s, 3, z, 'black'); v.sym(5, 3, z - 1, slab(OAK)); v.sym(5, 3, z + 1, slab(OAK))
    # --- closed stairwell to the upper deck; passages on both sides lead to the drives
    for s in (-2, 2): v.fill(s, 3, 1, s, 7, 6, TILE[0])
    v.fill(-1, 8, 2, 1, 8, 5, AIR)
    for i in range(6):
        v.fill(-1, 3 + i, 1 + i, 1, 3 + i, 1 + i, stair(DEEP, 'south'))
        if i: v.fill(-1, 2 + i, 1 + i, 1, 2 + i, 1 + i, stair(DEEP, 'north', 'top'))
    for z in range(1, 6): v.sym(2, 9, z, BARS)
    v.fill(-1, 9, 1, 1, 9, 1, BARS)
    v.mount('main drive, left', -3, 3, 10); v.mount('main drive, right', 3, 3, 10)
    for x in (-4, 4): v.set(x, 3, 7, M + 'barrel[facing=up]')
    # --- upper deck: cockpit, room of the Reverend Mother, archive along the stairwell, cells of the sisters
    wall(v, -11, 9, 15, TILE, XCOP); wall(v, 7, 9, 15, TILE, XCOP)
    v.station('pilot', -2, 9, -14, 'black'); v.control('steering wheel', -2, 9, -15)
    v.station('copilot', 2, 9, -14, 'black'); v.control('throttle lever', 2, 9, -15)
    v.station('Reverend Mother', 0, 9, -3, 'red'); v.station('the one who is tested', 0, 9, -7, 'gray')
    v.set(0, 9, -5, slab(BLACK, 'top'))
    v.sym(1, 9, -3, stair(BLACK, 'east'))
    for z in range(-10, 6):
        for s in (-1, 1):
            xs = [x for x in range(4, 9) if v.b.get((x * s, 9, z)) == AIR]
            if not xs: continue
            x = max(xs)
            if z in (1, 2, 3):
                for y in (9, 10): v.set(x * s, y, z, M + 'bookshelf') if v.b.get((x * s, y, z)) == AIR else None
            elif z == -4: v.set(x * s, 9, z, M + 'chiseled_bookshelf[facing=%s,slot_0_occupied=true,slot_1_occupied=true,slot_2_occupied=false,slot_3_occupied=true,slot_4_occupied=true,slot_5_occupied=false]' % ('west' if s > 0 else 'east'))
    v.set(-5, 9, -6, M + 'lectern[facing=east]')
    for s in (-1, 1):
        v.set(4 * s, 9, 9, M + 'black_bed[facing=south,part=foot]'); v.set(4 * s, 9, 10, M + 'black_bed[facing=south,part=head]')
        v.set(2 * s, 9, 11, M + 'barrel[facing=up]')
    v.station('sister at prayer', 0, 9, 11, 'black')
    # stern: dark drive mouths between the needles
    for x, y in [(x, y) for x in range(-2, 3) for y in (6, 7, 9, 10)]: v.set(x, y, R, SCORIA[0] if abs(x) < 2 else BLACK[0])
    needles(v); fins(v)
    for x, y, z in ((0, 7, -11), (0, 7, -7), (0, 7, -3), (-3, 7, 8), (3, 7, 8), (-3, 12, -13), (3, 12, -13), (0, 14, -5), (-3, 13, 3), (3, 13, 3), (0, 12, 9)):
        while v.b.get((x, y + 1, z), AIR) == AIR and y < 17: y += 1
        v.light(x, y, z, 'down')
    for x, z in ((3, -13), (5, -9), (5, -3)):                                     # small lights on the back, as in the picture
        y = max(q for (a, q, b), st in v.b.items() if (a, b) == (x, z) and st != AIR); v.sym(x, y, z, BLACK[0]); v.light(x, y + 1, z, 'up'); v.light(-x, y + 1, z, 'up')
    v.walkway('hall', -1, 3, -15, 1, 0); v.walkway('Reverend Mother', -2, 9, -10, 2, -9, 3); v.walkway('cells', -1, 9, 8, 1, 10, 2)
    lighten(v)
    v.men = [(-7, 0, -20), (0, 3, -9), (2, 9, -6)]
    v.cuts = [('cut along the middle', 'side', 'x>-1'), ('hall from above', '20,62', 'y<7'), ('upper deck from above', '20,62', 'y<12'), ('from below', '30,-25', ''), ('front', '-28,10', '')]
    return v


flyers.SHIPS = {'block_bene_gesserit_ship': ship}
if __name__ == '__main__': flyers.main()
