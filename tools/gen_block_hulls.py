"""Block-built hulls drawn from the production pictures of Part Three and of Giedi Prime, for Create Aeronautics / Sable.

    dune:block_harkonnen_transport   troop transport of House Harkonnen, two egg lobes and a nacelle between them
    dune:block_escape_pod             escape pod of five seats, open on the sand
    dune:block_worm_tractor           worm-catcher tractor, a winch tower between two claws
    dune:block_irulan_ship            Princess Irulan's ship
    dune:block_thopter_manta          Manta ornithopter, folded wings, twelve troopers
    dune:block_troop_carrier          fixed place: a slice of the giant troop carrier

Pictures are private references, only the shapes are described: docs/ships/BLOCK_HULLS.md says what comes from them and what is made up.
Same conventions, helpers, checks and options as gen_block_flyers.py (brass = control, copper = engine mount, front = north, -z).
Usage: python tools/gen_block_hulls.py [-o output directory] [--sheets directory] [name ...]
Environment: DUNE_CLIENT_DIR (vanilla jar), DUNE_MODS_DIR (mod jars)"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gen_block_flyers as flyers
from gen_block_flyers import *

# emblem of House Harkonnen as on the banner of the pack: black ram head (K) on a red field (R)
RAM = ('RRKKKRRRKKKRR',
       'RKKKKKRKKKKKR',
       'KKKRRKKKRRKKK',
       'KKRRKKKKKRRKK',
       'KKRKRKKKRKRKK',
       'KKKKKKKKKKKKK',
       'RKKRRKKKRRKKR',
       'RRRRRKKKRRRRR',
       'RRRRRRKRRRRRR')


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


def worn(x, y, z, seed=0):
    """Plates of worn sand grey, four blocks long and three high, each of one stone."""
    n = ((z + 2 * (y // 3)) // 4 * 73856093 ^ y // 3 * 19349663 ^ (x > 0) * 83492791 ^ seed) >> 3
    return (CTUFF, OLV, CTUFF, LIME, OLV, CTUFF, OLV)[n % 7]


def harkonnen_transport():
    v = Ship('block_harkonnen_transport', 'Harkonnen troop transport, 2 crew and 12 troopers', 9000, 24)
    ax = lambda X: np.abs(X - .5)
    def lobe(X, Y, Z):                                                             # egg: blunt and swollen at the nose, which looks up and outward
        t = (Z - 1) / 21.5; r = 1 - np.where(t < 0, .02, .2) * np.abs(np.clip(t, -1, 1))
        cx, cy = 12.4 - .045 * Z, 11.2 - .06 * Z
        return ((np.abs(ax(X) - cx) / (7.5 * r)) ** 2.2 + (np.abs(Y - cy) / (6.5 * r)) ** 2.2 + np.abs(t) ** np.where(t < 0, 3.2, 2.5) - 1) * 4
    def nacelle(X, Y, Z):
        low = np.maximum.reduce([ax(X) - 5.45, 2.0 - Y, Y - 10.0, -17.0 - Z, Z - 17.0, (ax(X) - 5.45) + (Y - 10.0) + 1.6, (-17.0 - Z) + (2.0 - Y) + .9, (Z - 17.0) + (2.0 - Y) + 3.5])
        return np.minimum(low, np.maximum.reduce([ax(X) - 3.45, 9.0 - Y, Y - 12.9, -14.5 - Z, Z + 5.0, (-14.5 - Z) + (Y - 12.9) + 1.5]))
    def skin(x, y, z):
        if z in (-13, -5, 4, 13) or (y == 10 and abs(x) > 7): return SCORCH        # joints between the shells
        if y <= 5: return DEEP if (x + z) % 5 else CDEEP
        return CDEEP if abs(x) < 6 else worn(x, y, z)
    # one skin around the two lobes and the nacelle between them: no wall inside another, the lobes stay empty
    v.sculpt(lambda X, Y, Z: np.minimum(lobe(X, Y, Z), nacelle(X, Y, Z)), (-23, 2, -23, 23, 20, 25), skin, shell=.95, inside=None)
    room = {(x, y, z) for x in range(-4, 5) for y in range(3, 8) for z in range(-16, 16)}
    for k in room: v.b[k] = AIR
    for x, y, z in room:
        for a, b, c in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)):
            k = (x + a, y + b, z + c)
            if k not in room and v.b.get(k, AIR) == AIR: v.b[k] = SHEET if b < 0 else CDEEP[0]
    for x in range(-4, 5):
        for z in range(-16, 16): v.b[x, 2, z] = SHEET
    # blunt nose of the nacelle: door over the ramp, windows before both pilots, a small ram head over the door
    for x in range(-5, 6):
        for y in range(2, 10):
            v.b.pop((x, y, -18), None); v.b[x, y, -17] = SCORCH[0] if abs(x) == 5 or y in (2, 9) else DEEP[0]
    for x in (-4, -3, 3, 4):
        for y in (4, 5): v.b[x, y, -17] = TINT
    for x in (-1, 0, 1):
        for y in (3, 4, 5, 6): v.b[x, y, -17] = AIR
    for i, row in enumerate(('KRRRK', 'RKKKR')):                                    # House emblem, small
        for j, c in enumerate(row): v.set(j - 2, 8 - i, -17, M + ('black_concrete' if c == 'K' else 'red_concrete'))
    for x in (-2, -1, 0, 1, 2): v.b[x, 11, min(q for q in range(-16, 0) if v.b.get((x, 11, q), AIR) != AIR)] = TINT      # slit of the bridge
    # front ramp, half a block down per block, and two pairs of white lights beside it
    for i in range(5):
        yy, up = divmod(4 - i, 2)
        for x in range(-1, 2):
            v.set(x, yy, -18 - i, slab(SCORCH if i % 2 else DEEP, 'top' if up else 'bottom'))
            if not up and yy: v.set(x, yy - 1, -18 - i, slab(BLACK, 'top'))
    for i, h in enumerate((4, 3, 2, 2, 1)):                                        # cheeks of the ramp, too high to step over
        for y in range(0, h + 1): v.sym(2, y, -18 - i, BLACK[0] if y < h else SCORCH[0])
    for y in (2, 3): v.sym(3, y, -18, M + 'sea_lantern'); v.sym(4, y, -18, SCORCH[0])
    # cockpit
    v.station('pilot', -3, 3, -14, 'black'); v.control('steering wheel', -3, 3, -15)
    v.station('copilot', 3, 3, -14, 'black'); v.control('throttle levers', 3, 3, -15)
    wall(v, -11, 3, 7, SCORCH, DEEP, high=4); wall(v, 8, 3, 7, SCORCH, DEEP, high=4)
    # hold: six seats a side facing each other, a locker between two seats, a red runner
    for i, z in enumerate((-9, -6, -3, 0, 3, 6)):
        v.station(f'trooper {i + 1}', -4, 3, z, 'red'); v.station(f'trooper {i + 7}', 4, 3, z, 'red')
    for z in range(-10, 8):
        if z % 3:
            for s in (-1, 1): v.set(4 * s, 3, z, IRON if z in (-1, 1) else slab(BLACK))
        v.set(0, 3, z, M + 'red_carpet')
    for z in (-10, -4, 2):                                                          # ribs along the hold
        for s in (-1, 1): v.set(4 * s, 7, z + 1, SCORCH[0]); v.set(3 * s, 7, z + 1, stair(SCORCH, 'east' if s > 0 else 'west', 'top'))
    # armoury and engine room at the stern
    for z in (9, 10, 12, 13):
        v.set(-4, 3, z, M + 'barrel[facing=east]'); v.set(4, 3, z, IRON if z in (10, 13) else M + 'barrel[facing=west]')
    v.set(-4, 3, 15, M + 'smithing_table')
    for z in (-14, -9, -5, -1, 3, 7, 12): v.light(0, 7, z, 'down', 'red' if -11 < z < 8 else 'yellow')
    v.mount('engine, left', -4, 4, 11); v.mount('engine, right', 4, 4, 11)
    v.walkway('cockpit', 0, 3, -16, 0, -12); v.walkway('hold', -3, 3, -10, 3, 7); v.walkway('armoury', -2, 3, 9, 2, 15)
    # dark nozzles at the stern of each lobe, a low spine on the roof of the nacelle
    for x in range(10, 16):
        for y in range(8, 13):
            if abs(x - 12.5) + abs(y - 10) > 4: continue
            z = max((q for q in range(26) if v.b.get((x, y, q), AIR) != AIR), default=None)
            if z is not None:
                for q in (z, z - 1): v.b[x, y, q] = v.b[-x, y, q] = IRON if abs(x - 12.5) < 2 and abs(y - 10) < 2 else BLACK[0]
    for z in range(-5, 15): v.set(0, 10, z, slab(SCORCH) if z % 4 else SCORCH[0])
    # a dark slot across the brow of each lobe, gills on its flank, hatches on its back
    for x in range(10, 19):
        for y in (13, 14):
            if y == 14 and x in (10, 18): continue
            z = min((q for q in range(-23, 0) if v.b.get((x, y, q), AIR) != AIR), default=None)
            if z is not None: v.b[x, y, z] = v.b[-x, y, z] = BLACK[0]
    for z0, y0 in ((-11, 9), (7, 12)):
        for i in range(4):
            for k in range(3):
                x = max((q for q in range(8, 24) if v.b.get((q, y0 - k, z0 + 2 * i), AIR) != AIR), default=None)
                if x is not None: v.b[x, y0 - k, z0 + 2 * i] = v.b[-x, y0 - k, z0 + 2 * i] = BLACK[0]
    for x0, z0 in ((12, -9), (15, 1), (11, 7)):
        for x in range(x0, x0 + 3):
            for z in range(z0, z0 + 3):
                y = max(q for q in range(8, 21) if v.b.get((x, q, z), AIR) != AIR)
                v.b[x, y, z] = v.b[-x, y, z] = SCORCH[0] if (x - x0, z - z0) != (1, 1) else IRON
    # two belly pods under the after half of each lobe
    for z in range(4, 10):
        for x in range(12, 15):
            low = min(y for y in range(2, 16) if v.b.get((x, y, z), AIR) != AIR)
            v.sym(x, low - 1, z, stair(BLACK, 'north' if z == 4 else 'south', 'top') if z in (4, 9) else BLACK[0])
    # four short legs under the inner side of the lobes, spread outward
    for z in (-11, -10, 12, 13):
        for x in (9, 10):
            top = min(y for y in range(2, 16) if v.b.get((x, y, z), AIR) != AIR)
            for y in range(1, top + 2): v.sym(x + (1 if y < 3 else 0), y, z, IRON)
            v.sym(x + 1, 0, z, SCORCH[0])
    for z in (-12, -9, 11, 14):
        for x in (10, 11): v.sym(x, 0, z, slab(SCORCH))
    for z in (-11, -10, 12, 13): v.sym(12, 0, z, slab(SCORCH)); v.sym(9, 0, z, slab(SCORCH))
    lighten(v)
    for x in (11, 12):                                                             # backing of the nozzle plates, hollowed out with the rest
        for y in (9, 10): v.sym(x, y, 21, BLACK[0])
    v.men = [(-2, 0, -25), (0, 3, 0), (2, 3, 12)]
    v.cuts = [('cut along the middle', 'side', 'x>-1'), ('inside from above, roof off', '20,62', 'y<7'), ('cross-section at the hold', 'front', 'z>-1'), ('front', '25,12', '')]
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


def worm_tractor():
    v = Ship('block_worm_tractor', 'Worm-catcher tractor, crew of 4', 3400, 24)
    ax = lambda X: np.abs(X - .5)
    # tower: narrow waist between two arched feet, wide crown; faceted all the way
    ys = [1, 6, 9, 14, 18, 20]
    def tower(X, Y, Z):
        w = np.interp(Y, ys, [5.2, 4.7, 5.6, 8.6, 9.2, 8.2]); d = np.interp(Y, ys, [5.0, 4.7, 5.4, 7.6, 8.0, 7.2]); a, b = ax(X), np.abs(Z - .5)
        k = np.interp(Y, ys, [.72, .74, .72, .74, .76, .74])
        return np.maximum.reduce([a - w, b - d, (a + b - k * (w + d)) / 1.414, 1 - Y, Y - 20])
    PLATE = (OLV, CTUFF, OLV, TUFF, OLV, DRIP, CTUFF)
    def skin(x, y, z):
        if y in (3, 8, 13, 18): return TUFF if (x + z) % 4 else SCORCH
        u = x if abs(z) * 9 > abs(x) * 8 else z
        if u % 4 == 0 and y < 18: return CTUFF
        return PLATE[((u + 40) // 4 * 3 + y // 5 * 2 + (x > 0)) % 7]
    v.sculpt(tower, (-11, 1, -10, 11, 20, 10), skin, shell=.95, inside=AIR)
    # the split between the two halves of the crown, front and rear
    for z0, s in ((-10, 1), (10, -1)):
        for y in range(10, 20):
            z = next((z for z in range(z0, 0, s) if v.b.get((0, y, z), AIR) != AIR), None)
            if z is None: continue
            del v.b[0, y, z]; v.set(0, y, z + s, BLACK[0])
    # flat roof set down in a rim, with the winch housing and a hatch
    for (x, y, z), st in list(v.b.items()):
        if y == 19 and st != AIR and (x, 20, z) not in v.b and ax(x + .5) + abs(z) < 11 and max(abs(x), abs(z)) < 7: v.b[x, y, z] = SCORCH[0] if x % 3 == 0 or z % 3 == 0 else TUFF[0]
    # feet: the underside is an arch along x, open in the middle
    for x in range(-5, 6):
        for z in range(-5, 6):
            if (x, 1, z) not in v.b: continue
            if abs(x) >= 4 and abs(z) <= 3: v.set(x, 0, z, SCORCH[0])
    for z in range(-3, 4): v.sym(3, 0, z, stair(SCORCH, 'east', 'top'))
    v.fill(-4, 1, -3, 4, 1, 3, SCORCH[0])
    # --- lower deck, floor y=2: cable room, doorway and ramp at the bow
    inner = lambda y: [(x, z) for (x, q, z), st in v.b.items() if q == y and st == AIR]
    for x, z in inner(3): v.set(x, 2, z, SHEET)
    for z in (-6, -5, -4): v.fill(-1, 3, z, 1, 5, z, AIR); v.fill(-1, 2, z, 1, 2, z, SHEET) if z > -6 else None
    for y in range(2, 6): v.sym(2, y, -5, BLACK[0])
    v.fill(-2, 6, -5, 2, 6, -5, BLACK[0])
    ramp(v, -1, 1, 2, -6, CDEEP, SCORCH, -1)
    for i in range(3): v.fill(-2, 0, -6 - i, -2, 2 - i, -6 - i, SCORCH[0]); v.fill(2, 0, -6 - i, 2, 2 - i, -6 - i, SCORCH[0]); v.sym(2, 3 - i, -6 - i, stair(SCORCH, 'south'))
    # --- control deck, floor y=8, and crew deck, floor y=13
    for f in (8, 13):
        for x, z in inner(f): v.set(x, f, z, SHEET)
    for y in range(3, 14): v.set(0, y, 4, ladder('north')); v.set(0, y, 5, SCORCH[0])
    v.room(0, 14, 4, 0, 16, 4)
    # bridge windows: a dark band in the front facets, small slits on the flanks and on the crew deck
    for (x, y, z), st in list(v.b.items()):
        if st == AIR or '[' in st and y not in (10, 11): continue
        if y in (10, 11) and z < -4 and 0 < abs(x) < 5: v.b[x, y, z] = TINT
        if y in (15, 16) and (abs(z) in (-1, 2, 3) and abs(x) > 6 or z < -6 and abs(x) in (2, 3)): v.b[x, y, z] = TINT
    v.station('pilot', -1, 9, -3, 'black'); v.control('steering wheel', -1, 9, -4)
    v.station('spotter', 1, 9, -3, 'yellow'); v.control('signal lever', 1, 9, -4)
    for s, n in ((-1, 'left'), (1, 'right')):
        v.station(f'cable operator, {n}', 3 * s, 9, 0, 'orange'); v.control(f'claw lever, {n}', 4 * s, 9, 0)
    # --- winch drums of the cable room, stores
    for s in (-1, 1):
        for z in (-2, -1, 0, 1): v.set(3 * s, 3, z, IRON if z in (-2, 1) else D + 'industrial_iron_sheet_metal[axis=x]'); v.set(3 * s, 4, z, slab(BLACK) if z in (-2, 1) else M + 'chain[axis=z]')
        v.set(3 * s, 3, 3, M + 'barrel[facing=up]'); v.set(2 * s, 3, 3, M + 'barrel[facing=up]')
    v.mount('winch drum, left', -3, 3, -1); v.mount('winch drum, right', 3, 3, -1)
    # crew deck: four bunks, table, stores, two lifting engines
    for x, f in ((-5, 'west'), (5, 'east')):
        for z in (-4, -2): v.set(x, 14, z, M + f'brown_bed[facing={f},part=head]'); v.set(x - (1 if x > 0 else -1), 14, z, M + f'brown_bed[facing={f},part=foot]')
        v.set(x, 14, -3, M + 'barrel[facing=up]'); v.set(x, 14, 3, IRON); v.set(x, 14, 4, IRON)
    v.mount('lifting engine, left', -5, 15, 3); v.mount('lifting engine, right', 5, 15, 3)
    v.set(0, 14, -3, SPRUCE[0]); v.set(0, 14, -4, SPRUCE[0]); v.set(-4, 14, 5, M + 'smoker[facing=north,lit=false]'); v.set(4, 14, 5, M + 'crafting_table')
    # --- claws: two winged plates on the sand, each hung from the waist by a bundle of hoses
    def claw(X, Y, Z):
        t = 4.6 - .22 * np.abs(Y - 6)
        body = np.maximum.reduce([plane(-1, .12, 0, -9.6)(X, Y, Z), plane(.75, 1, 0, 21.2)(X, Y, Z), plane(1, -.52, 0, 14.2)(X, Y, Z), -Y, np.abs(Z - .5) - t, (np.abs(Z - .5) + X - 18.4) / 1.414])
        return np.maximum(body, 4.7 - np.hypot(X - 7.6, Y - .6))
    def cskin(x, y, z):
        if y % 4 == 3 or abs(z) >= 4: return TUFF
        return PLATE[((z + 8) // 3 * 2 + y // 4 * 3) % 7]
    t = V(); t.sculpt(claw, (7, 0, -6, 19, 16, 6), cskin, shell=.95)
    cells = {k: st for k, st in t.b.items() if st != AIR}; joints = []
    for z in (-3, -1, 1, 3):
        path = [(5, 7), (6, 7), (6, 6), (6, 5), (7, 5), (7, 6)] if z % 4 == 3 else [(5, 8), (6, 8), (6, 7), (7, 7), (7, 6)]
        x, y = path[-1]
        while (x + 1, y, z) not in cells and x < 14: x += 1; path.append((x, y))
        for p in path:
            if (p[0], p[1], z) not in v.b or v.b[p[0], p[1], z] == AIR or p[0] > 5: v.sym(p[0], p[1], z, BLACK[0])
        joints.append((x, y, z))
    v.pair('claw', cells, joints)
    # lamps
    for x, y, z, f in ((-2, 7, -2, 'down'), (2, 7, -2, 'down'), (0, 7, 1, 'down'), (-3, 12, -2, 'down'), (3, 12, -2, 'down'), (0, 12, 1, 'down'), (-3, 18, -2, 'down'), (3, 18, -2, 'down'), (-2, 18, 3, 'down'), (2, 18, 3, 'down')): v.light(x, y, z, f)
    v.walkway('cable room', -1, 3, -3, 1, 2); v.walkway('control deck', -2, 9, -2, 2, 3); v.walkway('crew deck', -2, 14, -2, 2, 3)
    lighten(v)
    v.men = [(-8, 0, -9), (0, 3, 0), (1, 9, 2)]
    v.cuts = [('cut along the middle', 'side', 'x>-1'), ('control deck from above', '20,62', 'y<11'), ('crew deck from above', '20,62', 'y<17'), ('cross-section', 'front', 'z>-1'), ('from below', '30,-25', '')]
    return v


def irulan_ship():
    v = Ship('block_irulan_ship', "Princess Irulan's ship, 2 crew and 6 guests", 3900, 24)
    ax = lambda X: np.abs(X - .5)
    zs = [-20, -13, -6, 8, 16, 27]
    W = lambda Z: np.interp(Z, zs, [3.0, 6.2, 7.7, 7.7, 6.0, 2.8]); B = lambda Z: np.interp(Z, zs, [9.4, 6.0, 1.0, 1.0, 5.2, 9.2]); T = lambda Z: np.interp(Z, zs, [12.2, 13.2, 13.6, 13.6, 12.9, 11.8])
    def wedge(X, Y, Z):
        a, w, b, t = ax(X), W(Z), B(Z), T(Z)
        return np.maximum.reduce([a - w, b - Y, Y - t, (a + Y - (w + t - 2.4)) / 1.414, (a - .56 * w - .5 * (Y - b)) / 1.12, -20 - Z, Z - 27, (a - Z - 22.6) / 1.414])
    def skin(x, y, z):
        u = (z + y + 40) % 11; low = B(z + .5) + 1.2
        if y >= 12: return CTUFF if abs(x) in (3,) or (z + 40) % 9 == 0 and abs(x) < 4 else LIME
        if y in (9,): return TUFF if (z + 40) % 9 < 6 else SCORCH                 # belt under the roof
        if y < low and z < -5: return SCORCH if (x + z) % 3 else TUFF             # dark mouth under the nose
        if y < 2: return SCORCH
        if y < 9 and u in (0, 2): return SCORCH if u == 0 else CTUFF              # raked double seams
        if y < 9 and y == int(low) + 1: return CTUFF
        return LIME if (z + y) // 11 % 3 != 1 or y > 9 else ANDE
    v.sculpt(wedge, (-9, 1, -20, 9, 14, 27), skin, shell=.95, inside=AIR)
    inner = lambda y: [(x, z) for (x, q, z), st in v.b.items() if q == y and st == AIR]
    v.fill(-2, 0, -4, 2, 0, 7, SCORCH[0])                                         # keel plate on the ground
    # upper deck floor y=8, hall floor y=2
    for x, z in inner(8): v.set(x, 8, z, SPRUCE[0] if abs(x) < 3 and z > -13 else SHEET)
    for x, z in inner(2): v.set(x, 2, z, ANDE[0] if x % 2 else CTUFF[0])
    # --- the mouth: a tall opening under the nose, white columns, pleated walls, wide ramp
    v.fill(-2, 3, -11, 2, 6, -5, AIR); v.fill(-2, 2, -11, 2, 2, -6, AIR); v.fill(-2, 2, -5, 2, 2, -5, CTUFF[0])
    ramp(v, -2, 2, 2, -6, ANDE, CTUFF, -1)
    for i in range(3): v.fill(-3, 0, -6 - i, -3, 2 - i, -6 - i, LIME[0]); v.fill(3, 0, -6 - i, 3, 2 - i, -6 - i, LIME[0]); v.sym(3, 3 - i, -6 - i, stair(LIME, 'south'))
    for y in range(2, 7): v.sym(3, y, -5, M + 'quartz_pillar[axis=y]')
    v.fill(-3, 7, -5, 3, 7, -5, LIME[0])
    # raked struts from the flanks of the keel to the ground, ahead of the ramp
    for i in range(6): v.fill(5 + i // 4, 5 - i, -8 - i // 2, 6 + i // 4, 5 - i, -7 - i // 2, LIME[0] if i < 5 else SCORCH[0]); v.fill(-6 - i // 4, 5 - i, -8 - i // 2, -5 - i // 4, 5 - i, -7 - i // 2, LIME[0] if i < 5 else SCORCH[0])
    for z in range(-4, 4):
        for y in range(3, 8):
            for s in (-1, 1):
                x = next((x for x in range(1, 8) if v.b.get((x * s, y, z), AIR) != AIR), None)
                if x and y < 7: v.set((x - 1) * s, y, z, (stair(('', M + 'quartz_stairs', M + 'quartz_slab'), 'east' if s > 0 else 'west') if y % 2 else M + 'white_wool') if z % 4 else M + 'quartz_pillar[axis=y]')
    # closed stairwell to the upper deck
    v.fill(-2, 3, 4, -2, 7, 9, LIME[0]); v.fill(2, 3, 4, 2, 7, 9, LIME[0])
    v.fill(-1, 8, 5, 1, 8, 8, AIR)
    for i in range(6):
        v.fill(-1, 3 + i, 4 + i, 1, 3 + i, 4 + i, stair(ANDE, 'south')); v.fill(-1, 2, 4 + i, 1, 2 + i, 4 + i, CTUFF[0]) if i < 5 else None
    for z in range(4, 9): v.sym(2, 9, z, BARS)
    v.fill(-1, 9, 4, 1, 9, 4, BARS)
    # --- cockpit, bulkheads, windows
    wall(v, -13, 9, 12, LIME, CCOP); wall(v, 11, 9, 12, LIME, CCOP)
    for (x, y, z), st in list(v.b.items()):
        if st == AIR or y not in (10, 11): continue
        if z < -17 and x: v.b[x, y, z] = TINT
        elif z == -17 and abs(x) > 2 and y == 10: v.b[x, y, z] = CCOP[0]
        elif abs(x) > 3 and z in (-15, -14, -10, -9, -8, -4, -3, -2) and v.b.get((x - (1 if x > 0 else -1), y, z)) == AIR: v.b[x, y, z] = SMOKE
    v.station('pilot', -1, 9, -15, 'white'); v.control('steering wheel', -1, 9, -16)
    v.station('copilot', 1, 9, -15, 'white'); v.control('throttle lever', 1, 9, -16)
    # salon: four guests round two low tables, the writing desk and the books
    for s, n in ((-1, 'left'), (1, 'right')):
        v.station(f'guest, front {n}', 4 * s, 9, -10, 'blue'); v.station(f'guest, rear {n}', 4 * s, 9, -8, 'blue'); v.set(4 * s, 9, -9, slab(LIME, 'top'))
        v.station(f'attendant, {n}', 2 * s, 3, 3, 'gray')
        for z in (-1, 0, 1): v.set(5 * s, 9, z, M + 'bookshelf'); v.set(5 * s, 10, z, M + 'bookshelf')
        v.set(5 * s, 9, 3, M + 'barrel[facing=up]')
    v.set(-4, 9, -4, SPRUCE[0]); v.set(-4, 9, -3, M + 'lectern[facing=east]'); v.set(4, 9, -4, SPRUCE[0]); v.set(4, 9, -3, M + 'cartography_table')
    # Irulan's cabin: bed, chest, screens; the two drives are behind it
    v.set(-3, 9, 14, M + 'light_blue_bed[facing=south,part=foot]'); v.set(-3, 9, 15, M + 'light_blue_bed[facing=south,part=head]')
    v.set(3, 9, 15, M + 'barrel[facing=up]'); v.set(3, 9, 14, M + 'bookshelf'); v.set(3, 9, 13, M + 'bookshelf')
    v.mount('main drive, left', -2, 9, 18); v.mount('main drive, right', 2, 9, 18)
    # tail: two dark drive mouths
    for (x, y, z), st in list(v.b.items()):
        if st != AIR and z == 26 and y in (10, 11): v.b[x, y, z] = BLACK[0]
    for x, y, z, f in ((-2, 11, -14, 'down'), (2, 11, -14, 'down'), (-2, 12, -9, 'down'), (2, 12, -9, 'down'), (-3, 12, -1, 'down'), (3, 12, -1, 'down'), (0, 12, 7, 'down'), (0, 11, 14, 'down'), (0, 7, -3, 'down'), (0, 7, 1, 'down')): v.light(x, y, z, f)
    v.walkway('hall', -1, 3, -4, 1, 2); v.walkway('salon', -2, 9, -11, 2, 2, 3); v.walkway('cabin', -1, 9, 12, 1, 15, 2)
    lighten(v)
    v.men = [(-4, 0, -12), (0, 3, -2), (1, 9, -5)]
    v.cuts = [('cut along the middle', 'side', 'x>-1'), ('hall from above', '20,62', 'y<7'), ('upper deck from above', '20,62', 'y<12'), ('from below', '30,-25', '')]
    return v


def thopter_manta():
    v = Ship('block_thopter_manta', 'Manta ornithopter, crew of 2 and 12 troopers', 2600, 28)
    body = hull([(-14, 4.2, 3.9, 7.8, 1.6), (-8, 6, 2.0, 8.4, 1.55), (-4, 6.7, 1, 8.7, 1.55), (9, 7.2, 1, 8.8, 1.55), (13, 5.4, 1, 8.2, 1.5)])
    hump = hull([(-6, 1.8, 7, 9.2, 1.6), (-2, 4.8, 7, 10.4, 1.5), (5, 4.8, 7, 10.4, 1.5), (9, 2.6, 7, 9.2, 1.6)])
    def skin(x, y, z):
        if y >= 9: return SCORCH if x == 0 or z == 2 else DRIP
        if y <= 1: return SCORCH
        if (z + 14) % 7 == 0 or y == 5 and abs(x) > 4 and z % 2: return BLACK
        return (DEEP, CDEEP, DEEP, TUFF, DEEP)[((z + 14) // 7 * 2 + (y > 5) + (y > 7)) % 5]
    v.sculpt(union(body, hump), (-8, 1, -15, 8, 11, 13), skin, shell=.95, inside=AIR)
    inner = lambda y: [(x, z) for (x, q, z), st in v.b.items() if q == y and st == AIR]
    # hold floor y=1, cockpit floor y=3 one step up
    for x in range(-4, 5):
        for z in range(-4, 13):
            if (x, 1, z) in v.b: v.b[x, 1, z] = SHEET if abs(x) < 2 else SCORCH[0]
    for x, z in inner(3):
        if z < -4: v.set(x, 3, z, SHEET)
    for x, z in inner(2):
        if z < -4: v.set(x, 2, z, SCORCH[0])
    v.fill(-3, 2, -4, 3, 2, -4, SCORCH[0]); v.fill(-1, 3, -4, 1, 3, -4, stair(CDEEP, 'north')); v.fill(-1, 2, -3, 1, 2, -3, stair(CDEEP, 'north')); v.sym(2, 3, -4, BLACK[0]); v.sym(2, 4, -4, BARS); v.sym(3, 4, -4, BARS); v.fill(-1, 3, -5, 1, 3, -5, SHEET)
    for y in range(2, 9): v.sym(2, y, -5, DEEP[0]) if y > 3 else None
    # --- nose: windscreen between two open forks
    for (x, y, z), st in list(v.b.items()):
        if st == AIR or z > -8: continue
        if y >= 6 and z < -10 and abs(x) < 4: v.b[x, y, z] = BLACK[0] if x == 0 and y > 6 else TINT
        elif y in (6, 7) and z in (-10, -9) and abs(x) > 4: v.b[x, y, z] = TINT
    for i in range(12):
        z = -12 - i
        for x in (4, 5):
            v.sym(x, 7 if i < 5 else 6, z, DEEP[0] if i % 4 else CDEEP[0]); v.sym(x, 5, z, BLACK[0]) if i < 9 else None
            if i in (4, 5, 8): v.sym(x, 6, z, DEEP[0])
    for x in (4, 5): v.sym(x, 5, -21, stair(BLACK, 'south', 'top')); v.sym(x, 6, -24, slab(DEEP))
    # --- rear: six-sided opening with a lit frame, long ribbed ramp
    for y, w in ((2, 2), (3, 2), (4, 2), (5, 2), (6, 2)): v.fill(-w, y, 12, w, y, 12, AIR)
    for (x, y, z), st in list(v.b.items()):
        if z == 12 and st != AIR and 1 < y < 8 and abs(x) < 5: v.b[x, y, z] = OCH[0] if abs(x) == 3 and y in (3, 5) else SCORCH[0]
    tailramp(v, 1, 1, 13, DEEP, CDEEP, BLACK)
    v.sym(2, 1, 13, BLACK[0]); v.sym(2, 0, 13, BLACK[0]); v.sym(2, 0, 14, stair(BLACK, 'north')); v.sym(2, 2, 13, AMBER)
    # --- round engines on the flanks, the wing roots behind them
    for cx, cy, r, z1, z2 in ((8, 6, 2.3, 2, 9), (7, 3, 1.6, 4, 8)):
        for x in range(cx - 3, cx + 4):
            for y in range(cy - 3, cy + 4):
                if np.hypot(x - cx, y - cy) > r: continue
                for z in range(z1, z2 + 1):
                    if v.b.get((x, y, z)) is not None: continue
                    edge = np.hypot(x - cx, y - cy) > r - 1
                    v.sym(x, y, z, (BLACK if z in (z1, z2) else SCORCH if z % 2 else CDEEP)[0] if edge or z in (z1, z2) else AIR)
    for z in range(3, 9):
        for y in range(2, 8):
            if (7, y, z) not in v.b: v.sym(7, y, z, BLACK[0])
    v.sym(8, 6, 9, IRON); v.sym(7, 3, 8, IRON)
    v.mount('wing engine, left', -8, 6, 2); v.mount('wing engine, right', 8, 6, 2)
    # four long blades on each engine: only the stubs are blocks, the mod draws and moves the blades (`wings` of the ship)
    v.wings = [(11, 7, 3, 'front up'), (11, 5, 3, 'front low'), (11, 7, 8, 'rear up'), (11, 5, 8, 'rear low')]; v.blade = 30
    v.vane, v.spar, v.hub = DEEP[0], BLACK[0], (11, 6)
    for z in (3, 8):
        for y in (5, 6, 7): v.sym(10, y, z, SCORCH[0])
    for x, y, z, _ in v.wings: v.sym(x, y, z, IRON)
    # --- crew and hold
    v.station('pilot', -1, 4, -10, 'black'); v.control('steering wheel', -1, 4, -11)
    v.station('copilot', 1, 4, -10, 'black'); v.control('throttle lever', 1, 4, -11)
    v.set(3, 4, -8, M + 'barrel[facing=up]'); v.set(-3, 4, -8, IRON); v.set(-3, 5, -8, M + 'lever[face=floor,facing=north]')
    for i, z in enumerate(range(-2, 9, 2)):
        for s, n in ((-1, 'left'), (1, 'right')):
            v.station(f'trooper {i + 1}, {n}', 4 * s, 2, z, 'brown'); v.set(4 * s, 2, z + 1, OCH[0] if z < 8 else M + 'barrel[facing=up]')
    for x, y, z, f in ((-1, 8, -1, 'down'), (1, 8, -1, 'down'), (-1, 8, 4, 'down'), (1, 8, 4, 'down'), (0, 7, 10, 'down'), (0, 7, -8, 'down')): v.light(x, y, z, f)
    v.walkway('hold', -1, 2, -2, 1, 11); v.walkway('cockpit', 0, 4, -9, 0, -5, 2)
    # belly: turret box behind the chin, low skids
    v.fill(-1, 1, -7, 1, 1, -5, BLACK[0]); v.fill(-1, 2, -8, 1, 2, -8, stair(BLACK, 'south', 'top')); v.set(0, 1, -8, M + 'lightning_rod[facing=north]')
    for z in (-1, 7): skid(v, 3, 1, z, 3, BLACK)
    v.fill(-1, 2, -12, 1, 2, -9, SCORCH[0])
    lighten(v)
    v.men = [(-7, 0, -14), (0, 2, 0), (3, 0, 19)]
    v.cuts = [('cut along the middle', 'side', 'x>-1'), ('hold and cockpit from above', '20,62', 'y<6'), ('rear ramp', '165,12', ''), ('from below', '30,-25', '')]
    return v


def troop_carrier():
    """Not a ship to assemble: a fixed place, a reduced slice of the huge carrier of the picture."""
    v = Ship('block_troop_carrier', 'Troop carrier, fixed place, 36 troopers and 4 officers', 8500, 60)
    a, c = (lambda X: np.abs(X - .5)), (lambda Z: np.abs(Z - .5))
    ys = [0, 2, 6, 27, 30, 34]; W = lambda Y: np.interp(Y, ys, [10.2, 11.2, 12.4, 12.4, 11.9, 10.2])
    def tower(X, Y, Z):
        w = W(Y); return np.maximum.reduce([a(X) - w, c(Z) - w, (a(X) + c(Z) - 1.76 * w) / 1.414, -Y, Y - 34])
    def corner(X, Y, Z):
        p, q, r = np.abs(a(X) - 9.6), np.abs(c(Z) - 9.6), np.interp(Y, [4, 7, 26, 29], [1.8, 3.4, 3.4, 1.8]); return np.maximum.reduce([p - r, q - r, (p + q - 1.45 * r) / 1.414, 4 - Y, Y - 29])
    def skin(x, y, z):
        u = z if abs(x) >= abs(z) else x
        if y >= 33: return BLACK if x % 4 == 0 or z % 4 == 0 else SCORCH if (x // 4 + z // 4) % 2 else DEEP
        if y in (6, 27): return BLACK
        if y < 6: return SCORCH if y % 2 else DEEP
        if abs(x) > 7 and abs(z) > 7: return (BLACK, DEEP, DEEP)[(x + z) % 3]                       # fluted corner towers
        if y > 27: return BLACK if u % 3 == 0 else DUSK
        if abs(x) >= abs(z): return BLACK if z % 2 else DEEP                                        # ribbed flanks
        return SCORCH if y in (13, 20) else DEEP if (y * 5 + (u + 20) // 4 * 3) % 7 else TUFF      # large plates in front and at the stern
    v.sculpt(union(tower, corner), (-14, 0, -14, 14, 34, 14), skin, shell=.95, inside=AIR)
    # pilasters on all four faces, deep niches in the front and rear faces
    for y in range(6, 28):
        end = y in (6, 27); half = 'top' if y == 6 else 'bottom'
        for p in (-6, -3, 0, 3, 6):
            v.sym(13, y, p, stair(BLACK, 'west', half) if end else BLACK[0] if p % 2 == 0 else DEEP[0])
        for p in (0, 6):
            for z, f in ((-13, 'south'), (13, 'north')): v.sym(p, y, z, stair(BLACK, f, half) if end else BLACK[0])
    for y1, y2 in ((9, 13), (18, 24)):
        for s in (-1, 1):
            for x in (3, 4):
                for y in range(y1, y2 + 1):
                    v.sym(x, y, 12 * s, AIR); v.sym(x, y, 11 * s, TINT if y == y2 - 1 else BLACK[0])
                v.sym(x, y2, 12 * s, stair(SCORCH, 'south' if s > 0 else 'north', 'top')); v.sym(x, y1, 12 * s, stair(SCORCH, 'south' if s > 0 else 'north'))
    # --- ground gate with its ramp
    v.fill(-4, 0, -14, 4, 8, -9, SCORCH[0]); v.fill(-4, 9, -14, 4, 9, -13, stair(SCORCH, 'south')); v.fill(-2, 1, -14, 2, 7, -9, AIR); v.fill(-3, 8, -14, 3, 8, -14, CCOP[0])
    for y in range(1, 8): v.sym(3, y, -14, BLACK[0])
    v.fill(-2, 1, -14, 2, 1, -9, SHEET); v.fill(-2, 1, -14, 2, 1, -14, stair(CDEEP, 'south')); v.fill(-2, 0, -14, 2, 0, -14, SCORCH[0]); v.fill(-2, 0, -15, 2, 0, -15, stair(CDEEP, 'south'));
    inner = lambda y: [(x, z) for (x, q, z), st in v.b.items() if q == y and st == AIR]
    for x, z in inner(1): v.set(x, 1, z, SHEET if abs(x) < 3 else SCORCH[0])
    # --- three levels of troop boxes on both sides of a shaft, the upper ones hung on chains
    door = lambda s: 'west' if s > 0 else 'east'
    for n, f in enumerate((1, 10, 19)):
        if n:
            v.fill(-4, f, -10, 4, f, -9, SHEET); v.fill(-4, f, 8, 4, f, 10, SHEET)
            for z in range(-8, 8): v.sym(3, f, z, SHEET); v.sym(4, f, z, SHEET); v.sym(2, f, z, BLACK[0]); v.sym(2, f + 1, z, BARS)
            for x in (2, 3, 4): v.sym(x, f + 1, 10, BARS)
            v.fill(-1, f + 1, -9, 1, f + 1, -9, BARS); v.fill(-1, f + 1, 8, 1, f + 1, 8, BARS)
            for z in range(-10, 11): v.sym(5, f, z, BLACK[0]); v.sym(5, f + 1, z, BARS)
            v.fill(-4, f + 1, -11, 4, f + 1, -11, BARS) if (0, f + 1, -11) not in v.b or v.b[0, f + 1, -11] == AIR else None
        for z0 in (-9, -2, 5):
            for s in (-1, 1):
                for x in range(6, 10):
                    for z in range(z0, z0 + 4):
                        rim = x in (6, 9) or z in (z0, z0 + 3); corner_ = x in (6, 9) and z in (z0, z0 + 3)
                        v.set(x * s, f, z, OLV[0]); v.set(x * s, f + 4, z, OLV[0] if rim else SCORCH[0])
                        for y in range(f + 1, f + 4): v.set(x * s, y, z, SCORCH[0] if corner_ else (OLV[0] if y != f + 2 else CTUFF[0]) if rim else AIR)
                        if corner_ and x == 6 and n: [v.set(x * s, y, z, M + 'chain[axis=y]') for y in range(f + 5, f + 9)]
                for z in (z0 + 1, z0 + 2):
                    for y in (f + 1, f + 2, f + 3): v.set(6 * s, y, z, AIR)
                    v.set(5 * s, f + 1, z, AIR) if n else None
                    v.set(8 * s, f + 1, z, C + 'gray_seat')
        # frame posts between the boxes, a lamp on each
        for z in (-4, 3):
            for y in range(f + 1, f + 9): v.sym(5, y, z, IRON)
            v.light(4, f + 3, z, 'west'); v.light(-4, f + 3, z, 'east')
    # two boxes on their way down the shaft
    for y, z in ((14, -5), (22, 2)):
        v.fill(-1, y, z, 1, y + 2, z + 3, OLV[0]); v.fill(-1, y + 1, z, 1, y + 1, z + 3, CTUFF[0]); v.fill(0, y + 1, z + 1, 0, y + 1, z + 2, AIR)
        for q in range(y + 3, 28): v.set(0, q, z + 1, M + 'chain[axis=y]')
    # ladder at the stern, from the ground to the control room
    for x, z in inner(28): v.set(x, 28, z, SHEET if abs(x) < 6 else SCORCH[0])
    for y in range(2, 29): v.set(0, y, 10, ladder('north')); v.set(0, y, 11, SCORCH[0]) if v.b.get((0, y, 11), AIR) == AIR else None
    for y in range(2, 28):
        v.sym(1, y, 10, BLACK[0])
        if (y - 1) % 9 > 3 : v.set(0, y, 9, BARS)
    # --- control room, floor y=28: windows in the bevel of the crown
    for (x, y, z), st in list(v.b.items()):
        if st != AIR and y in (30, 31) and min(abs(x), abs(z)) < 6 and max(abs(x), abs(z)) > 8 and min(abs(x), abs(z)) % 3 and (x, y, z) in v.b: v.b[x, y, z] = TINT
    v.station('commander', 0, 29, -4, 'red'); v.control('signal lever', 0, 29, -5)
    for s, n in ((-1, 'left'), (1, 'right')):
        v.station(f'watch officer, {n}', 5 * s, 29, -5, 'black'); v.control(f'gate lever, {n}', 5 * s, 29, -6)
        for z in (-1, 0, 1): v.set(7 * s, 29, z, IRON); v.set(7 * s, 30, z, slab(BLACK))
        v.set(6 * s, 29, 5, M + 'barrel[facing=up]'); v.set(6 * s, 29, 4, M + 'barrel[facing=up]')
    v.station('quartermaster', 3, 29, 5, 'yellow'); v.control('hoist lever', 3, 29, 4)
    v.fill(-1, 29, 0, 1, 29, 1, SPRUCE[0]); v.set(0, 30, 0, M + 'lantern')
    for x, y, z in ((-5, 32, -2), (5, 32, -2), (-5, 32, 5), (5, 32, 5)): v.light(x, y, z, 'down', 'red')
    v.light(-1, 9, 8, 'down'); v.light(1, 9, 8, 'down')
    v.light(0, 9, -9, 'down')
    v.light(-2, 7, -11, 'down'); v.light(2, 7, -11, 'down')
    v.walkway('ground hall', -1, 2, -9, 1, 9, 3); v.walkway('control room', -4, 29, -3, 4, -2, 3)
    floor = {k: st for k, st in v.b.items() if k[1] == 1 and st != AIR}; lighten(v); v.b.update(floor)      # the box walls stand on this floor
    v.men = [(-7, 0, -17), (0, 2, 0), (2, 29, -2)]
    v.cuts = [('cut along the middle', 'side', 'x>-1'), ('cross-section', 'front', 'z>-1'), ('second level from above', '20,62', 'y<13'), ('control room from above', '20,62', 'y<31')]
    return v


flyers.SHIPS = SHIPS = {'block_harkonnen_transport': harkonnen_transport, 'block_escape_pod': escape_pod, 'block_worm_tractor': worm_tractor, 'block_irulan_ship': irulan_ship, 'block_thopter_manta': thopter_manta, 'block_troop_carrier': troop_carrier}
if __name__ == '__main__': flyers.main()
