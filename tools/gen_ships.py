"""Spaceport pad and the parked ships, one silhouette per House, written as structure templates.
Atreides: a long pale slab, high blunt bow. Harkonnen: a black swollen beast on claws. Corrino: a dark hexagonal
lozenge with glowing diagonal ribs. Guild: an open ribbed tube around a tank of spice gas. Smugglers: a worn flat
freighter, patched, its cockpit off-centre. cargo_yard fills the pads that have no ship.
Original designs. x = 0 is the middle, y = 0 stands on the pad, a ship fits in 21 x 23 so that people can walk around it.
The boarding ramp faces the middle of the pad: south for the northern ships, north for the guild and the smugglers.
Footprints are repeated in DV_SHIP_SIZE (server_scripts/dune_voyages.js).
Usage: python tools/gen_ships.py [output directory]"""
import sys, structlib
from voxkit import *
structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
M = 'minecraft:'
DARK = fam(M + 'polished_deepslate'); TILE = fam(M + 'deepslate_tiles'); DBRICK = fam(M + 'deepslate_bricks')
BLACK = fam(M + 'polished_blackstone'); BBRICK = fam(M + 'polished_blackstone_bricks'); RED = fam(M + 'red_nether_bricks')
LIME = fam('create:polished_cut_limestone'); LBRICK = fam('create:cut_limestone_bricks'); SAND = fam(M + 'smooth_sandstone')
TUFF = fam(M + 'polished_tuff'); DRIP = fam('create:polished_cut_dripstone'); OCH = fam('create:polished_cut_ochrum'); SCORIA = fam('create:polished_cut_scoria'); SBRICK = fam('create:cut_scoria_bricks')
COPPER = fam(M + 'waxed_cut_copper'); XCOPPER = fam(M + 'waxed_exposed_cut_copper'); GREEN = fam(M + 'waxed_weathered_cut_copper'); MUD = fam(M + 'mud_bricks')
IRON = 'create:industrial_iron_block'; SHEET = 'createdeco:industrial_iron_sheet_metal[axis=y]'
def trap(f, half='bottom', op='false', m='createdeco:industrial_iron'): return f'{m if ":" in m else M + m}_trapdoor[facing={f},half={half},open={op}]'
def rail(*d): return 'createdeco:industrial_iron_catwalk_railing[' + ','.join(f'{k}={str(k in d).lower()}' for k in DIRS) + ']'
def lamp(f, c='yellow'): return f'createdeco:{c}_industrial_iron_lamp[facing={f},lit=true,inverted=true]'
def seat(c): return f'create:{c}_seat'


# ---------- parts shared by the ships ----------
def ramp(v, F, z0, fm, side, half=1):
    """Boarding steps from the deck block at y = F, z = z0 - 1, down to the south; opens the hull above them."""
    for i in range(F + 1):
        for x in range(-half, half + 1):
            for y in range(F - i + 1, F + 4):
                if (x, y, z0 + i) in v.b: v.set(x, y, z0 + i, AIR)
            v.set(x, F - i, z0 + i, f'{fm[1]}[facing=north,half=bottom]')
            if F - i - 1 >= 0: v.set(x, F - i - 1, z0 + i, f'{fm[1]}[facing=south,half=top]')
        for y in range(F - i, F + 5):   # lining of the opening
            for x in (half + 1, -half - 1):
                if v.get(x, y, z0 + i) == AIR: v.set(x, y, z0 + i, fm[0])
        for y in range(F - i, F - i + 1):
            if v.get(half + 1, y, z0 + i) is None: v.set(half + 1, y, z0 + i, side); v.set(-half - 1, y, z0 + i, side)


def deck(v, F, z1, z2, mat, line=None, height=3):
    """Floor laid wherever the hull is hollow, and clear air above it."""
    for (x, y, z), st in list(v.b.items()):
        if y == F and z1 <= z <= z2 and st == AIR: v.set(x, y, z, line if line and abs(x) == 1 else mat)


def leg(v, x, z, top, strut, pad, foot=None):
    """Landing leg with a wide foot; mirrored."""
    for sx in {x, -x}:
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                if a and b: continue
                v.set(sx + a, 0, z + b, pad[0] if not (a or b) else f'{pad[1]}[facing={"west" if a > 0 else "east" if a else "north" if b > 0 else "south"},half=bottom]')
        for y in range(1, top + 1):
            if v.get(sx, y, z) in (None, AIR): v.set(sx, y, z, strut)
            else: break


def turn(v):
    """Half turn: the ramp of the southern ships faces the middle of the pad."""
    sw = {'east': 'west', 'west': 'east', 'north': 'south', 'south': 'north'}; out = {}
    for (x, y, z), st in v.b.items():
        nm, _, pr = st.partition('[')
        if pr:
            kv = dict(p.split('=') for p in pr[:-1].split(','))
            if kv.get('facing') in sw: kv['facing'] = sw[kv['facing']]
            kv = {sw.get(k, k): w for k, w in kv.items()}
            if 'rotation' in kv: kv['rotation'] = str((int(kv['rotation']) + 8) % 16)
            st = nm + '[' + ','.join(f'{k}={w}' for k, w in kv.items()) + ']'
        out[(-x, y, -z)] = st
    v.b = out


# ---------- Atreides: long pale slab, high blunt bow, stepped upper edge ----------
def atreides():
    v = V(); F = 4
    def pal(x, y, z):
        a = abs(x)
        if y == 6 and a > 3: return TUFF                                     # shadow line around the hull
        if z < -6 and y in (4, 8): return SAND
        if z % 6 == 5 and a > 4: return TUFF
        return LBRICK if (z // 5 + y // 2 + a // 4) % 3 == 0 else LIME
    body = inter(box(-9, 3, -11, 10, 12, 12), plane(0, 1, .22, 9.3), plane(0, -1, -.75, 3.2), plane(0, .32, -1, 13.2),
                 mirror(plane(1, 0, .22, 10.2)), mirror(plane(1, -.9, 0, 5.8)), mirror(plane(1, 1.6, 0, 24)))
    v.sculpt(body, (-10, 2, -12, 10, 13, 12), pal, shell=1.0)
    # raised spine in two steps, open valley on both sides
    v.sculpt(inter(box(-3, 7, -7, 4, 13, 9), plane(0, 1, .24, 10.8), plane(0, .8, -1, 16)), (-4, 7, -9, 4, 13, 10), lambda x, y, z: TUFF if (z + 40) % 4 == 0 else SAND if abs(x) == 3 else LIME, keep=True)
    # armour cheeks at the bow
    v.sculpt(mirror(inter(box(6, 5, -10, 10.5, 9, 1), plane(1, 0, .25, 10.6), plane(0, .7, -1, 13.8))), (-10, 5, -11, 10, 9, 1), lambda x, y, z: TUFF if y == 5 else LIME, keep=True)
    # tail fins: low, thick, swept back
    for z in range(4, 12):
        h = 7 + (z - 3) // 2
        for y in range(6, h): v.sym(7, y, z, LIME[0]); v.sym(6, y, z, LIME[0]) if y < h - 1 else None
        v.sym(7, h, z, f'{TUFF[1]}[facing=south,half=bottom]' if z % 2 == 0 else TUFF[0])
        if z > 5: v.sym(6, h - 1, z, f'{LIME[1]}[facing=east,half=bottom]'); v.set(-6, h - 1, z, f'{LIME[1]}[facing=west,half=bottom]')
    deck(v, F, -10, 6, 'create:polished_cut_tuff', M + 'green_terracotta')
    # bow window, the eye of the ship
    for x in range(-4, 5):
        for z in range(-12, -7):
            if v.get(x, 6, z) not in (None, AIR): v.set(x, 6, z, M + 'black_stained_glass' if x % 4 else 'minecraft:polished_tuff'); v.set(x, 7, z, M + 'green_terracotta') if v.get(x, 7, z) not in (None, AIR) else None; break
    # stern: dark recessed panel with six burners between ribs
    for x in range(-8, 9):
        for y in (5, 6):
            if v.get(x, y, 11) in (None, AIR): continue
            if abs(x) in (2, 5, 8): v.set(x, y, 11, TUFF[0]); continue
            del v.b[(x, y, 11)]; v.set(x, y, 10, M + ('shroomlight' if y == 5 else 'polished_deepslate'))
            v.set(x, y, 11, trap('south', 'top' if y == 6 else 'bottom')) if y == 6 else None
    ramp(v, F, 7, TUFF, M + 'polished_tuff_wall')
    for x, z in ((6, -6), (6, 4)): leg(v, x, z, 6, TUFF[0] , TUFF)
    # green lamps, side hatches, antennas
    for z in (-6, -1, 4):
        for x in range(11, 5, -1):
            if v.get(x, 7, z) not in (None, AIR): v.sym(x, 7, z, M + 'green_terracotta'); break
    v.sym(2, 1 + max(y for (x, y, z) in v.b if x == 2 and z == -4), -4, M + 'lightning_rod[facing=up]')
    for x in (-1, 0, 1): v.put(x, 3, -5, lamp('down'))
    # cabin: pilots, benches, stores
    v.set(0, 5, -8, M + 'chiseled_bookshelf[facing=south]'); v.sym(1, 5, -8, 'create:polished_cut_tuff_stairs[facing=north,half=top]'); v.sym(2, 5, -8, M + 'sea_lantern')
    v.sym(1, 5, -6, seat('green'))
    for z in (-3, -2, 0, 1): v.sym(5, 5, z, seat('green'))
    v.sym(5, 5, -1, M + 'barrel[facing=up]'); v.sym(4, 5, 4, M + 'barrel[facing=up]'); v.sym(3, 5, 5, M + 'green_banner[rotation=8]')
    for z in (-7, -4, -1, 2, 5):
        y = next((y for y in range(F + 2, 12) if v.get(0, y, z) not in (None, AIR)), None)
        if y: v.set(0, y, z, M + 'sea_lantern'); v.sym(2, y, z, 'create:polished_cut_tuff')
    v.save('ship_atreides')


# ---------- Harkonnen: black, swollen, ribbed, on claws ----------
def harkonnen():
    v = V(); F = 4
    lobes = union(ellipsoid(.5, 7.8, 1.5, 7.6, 5.4, 9.2), ellipsoid(.5, 6.6, -6.5, 5.4, 4.1, 5.2),
                  mirror(ellipsoid(7, 6.8, 3.5, 3.4, 3.6, 5.6)), ellipsoid(.5, 11.4, 4, 4.4, 3.6, 5.4))
    def ribs(X, Y, Z): return np.maximum(lobes(X, Y, Z) - .75, np.abs((Z + 40) % 4 - .5) - .5)
    def pal(x, y, z):
        if z % 4 == 0: return DARK
        if y in (6, 10) and z % 4 == 2: return RED
        return TILE if (x + z * 2 + y) % 5 == 0 else BLACK
    v.sculpt(union(lobes, ribs), (-11, 2, -12, 11, 16, 12), pal, shell=1.0)
    deck(v, F, -10, 7, M + 'polished_blackstone_bricks', M + 'red_nether_bricks')
    # row of dorsal spines, leaning back
    for z, h in ((-4, 2), (0, 3), (4, 4), (8, 3)):
        top = max(y for (x, y, zz) in v.b if x == 0 and zz == z + 1) 
        v.set(0, top + 1, z, f'{BLACK[1]}[facing=south,half=bottom]'); v.set(0, top + 1, z + 1, BLACK[0])
        for i in range(h - 1): v.set(0, top + 2 + i, z + 1, M + 'polished_blackstone_wall')
        for y in range(top, top - 3, -1): v.put(0, y, z, BLACK[0])
        v.set(0, top + 1 + h, z + 1, M + 'lightning_rod[facing=up]')
    # red slits: narrow eyes at the front, gills on the flanks
    def skin(y, z, xs):
        for x in xs:
            if v.get(x, y, z) not in (None, AIR): return x
    for x in (1, 2, 3, 4):
        for z in range(-12, -4):
            if v.get(x, 7, z) not in (None, AIR): v.sym(x, 7, z, M + 'red_stained_glass'); v.sym(x, 7, z + 1, M + 'shroomlight') if x == 4 else None; break
    for z in (-7, -6, -5, 1, 2, 3, 5, 6, 7):
        x = skin(8 if z > 0 else 7, z, range(12, 2, -1)); y = 8 if z > 0 else 7
        if x: v.sym(x, y, z, M + 'red_stained_glass'); v.sym(x - 1, y, z, M + 'shroomlight') if z % 4 == 2 else None
    ramp(v, F, 6, DARK, M + 'polished_blackstone_wall')
    # claws: bent legs with three toes
    for x, z, d in ((6, -7, -1), (8, 5, 1)):
        for y in range(3, 7): v.sym(x - 1, y, z, BLACK[0]) if v.get(x - 1, y, z) in (None,) else None
        v.sym(x, 3, z, BBRICK[0]); v.sym(x, 2, z, BBRICK[0]); v.sym(x + 1, 2, z, f'{BLACK[1]}[facing=west,half=bottom]'); v.sym(x + 1, 3, z, f'{BLACK[1]}[facing=west,half=bottom]')
        v.sym(x, 1, z, M + 'polished_blackstone_wall'); v.sym(x, 0, z, BLACK[0])
        v.sym(x + 1, 0, z, f'{BLACK[1]}[facing=west,half=bottom]'); v.sym(x, 0, z - 1, f'{BLACK[1]}[facing=south,half=bottom]'); v.sym(x, 0, z + 1, f'{BLACK[1]}[facing=north,half=bottom]')
    # engines
    for x in (5, 6, 7):
        for z in range(12, 5, -1):
            if v.get(x, 6, z) not in (None, AIR): v.sym(x, 6, z, M + 'magma_block' if x == 6 else BBRICK[0]); break
    # hold: cages, seats, command chair
    v.set(0, 5, -8, M + 'polished_blackstone_brick_stairs[facing=north,half=top]'); v.sym(1, 5, -8, M + 'polished_blackstone_brick_stairs[facing=north,half=top]')
    v.set(0, 5, -6, seat('red'))
    for z in (-2, -1, 1, 2): v.sym(5, 5, z, seat('black'))
    for y in (5, 6): v.sym(4, y, 4, M + 'iron_bars'); v.sym(5, y, 4, M + 'iron_bars')
    v.sym(5, 5, 5, M + 'barrel[facing=up]'); v.sym(5, 5, 0, M + 'red_banner[rotation=4]')
    for z in (-6, 0): 
        top = min([y for (x, y, zz), s in v.b.items() if x == 0 and zz == z and y > F + 1 and s != AIR] or [9])
        for y in range(8, top): v.set(0, y, z, M + 'chain[axis=y]')
        v.set(0, 7, z, M + 'soul_lantern[hanging=true]')
    v.save('ship_harkonnen')


# ---------- Corrino: hexagonal lozenge, diagonal glowing ribs ----------
def corrino():
    v = V(); F = 5
    def body(X, Y, Z):
        a, h, l = np.abs(X - .5), np.abs(Y - 9.2), np.abs(Z - .5)
        cut = np.maximum(0, l - 4) * .62
        return np.maximum.reduce([(.62 * a + h - 9.2 + cut) / 1.18, a - 8.4 + cut * .9, l - 10])
    def pal(x, y, z):
        a, l = abs(x), abs(z)
        if l >= 10: return DARK if y % 2 else BLACK                       # ribbed caps
        if l == 9: return BLACK
        if (l + abs(y - 9)) % 6 == 0: return COPPER                          # ribs in V, meeting at mid-height
        return SBRICK if (l + abs(y - 9)) % 6 in (1, 5) else SCORIA if (x // 3 + y) % 4 else TILE
    v.sculpt(body, (-9, 0, -11, 9, 19, 11), pal, shell=1.0)
    deck(v, F, -10, 7, M + 'polished_blackstone', M + 'gold_block')
    deck(v, 10, -7, 3, 'create:polished_cut_scoria')
    # the red slit along each flank and across the bow, amber lamps in pairs
    for z in range(-4, 5): v.sym(8, 9, z, M + ('red_stained_glass' if z % 4 else 'shroomlight'))
    for z in (-3, 3):
        for y in (6, 12): v.sym(8, y, z, M + 'shroomlight')
    for x in range(-3, 4):
        for z in (-10, -9): v.set(x, 9, z, M + 'red_stained_glass')
    for y in (7, 11): v.sym(2, y, -10, M + 'shroomlight')
    # crown: gilded crest on the upper edge
    for z in range(-4, 5):
        top = max(y for (x, y, zz), s in v.b.items() if x == 0 and zz == z)
        v.set(0, top + 1, z, M + 'gold_block' if z % 4 == 0 else 'create:polished_cut_ochrum_slab[type=bottom]')
        if z % 4 == 0: v.set(0, top + 2, z, M + 'lightning_rod[facing=up]')
    ramp(v, F, 5, SCORIA, 'create:polished_cut_scoria_wall')
    # four blade legs
    for z in (-6, 4):
        for y in range(0, 6):
            for d in (0, 1):
                if v.get(8 - (y > 3) + d - 1, y, z) in (None,): v.sym(8 - (y > 3) + d - 1, y, z, SBRICK[0] if d == 0 else f'{SCORIA[1]}[facing=west,half=bottom]' if y in (0, 3) else SBRICK[0])
        for s, f in ((-1, 'south'), (1, 'north')): v.sym(7, 0, z + s, f'{SCORIA[1]}[facing={f},half=bottom]')
    # throne deck and guard deck
    v.set(0, 6, -8, M + 'polished_blackstone_stairs[facing=north,half=top]'); v.sym(1, 6, -8, M + 'polished_blackstone_stairs[facing=north,half=top]'); v.sym(1, 6, -6, seat('purple'))
    for z in (-4, -3, -1, 0, 2): v.sym(6, 6, z, seat('purple'))
    for z in (-2, 1): v.sym(6, 6, z, M + 'barrel[facing=up]')
    v.sym(3, 6, 4, M + 'yellow_banner[rotation=8]')
    for y in range(6, 11): v.set(6, y, 3, M + 'ladder[facing=west]'); v.set(7, y, 3, SCORIA[0]) if v.get(7, y, 3) in (None, AIR) else None
    for a in ((5, 11, 3), (6, 11, 3), (6, 10, 3)): v.set(*a, M + 'ladder[facing=west]' if a[1] == 10 else AIR)
    v.set(0, 11, -5, M + 'gilded_blackstone'); v.set(0, 12, -5, seat('yellow')); v.sym(1, 11, -5, M + 'polished_blackstone_wall'); v.sym(1, 12, -5, M + 'candle[candles=3,lit=true]')
    for z in range(-4, 3): v.set(0, 11, z, M + 'purple_carpet')
    for z in (-5, 0): v.put(0, 9, z, M + 'lantern[hanging=true]')
    v.save('ship_corrino')


# ---------- Guild: open ribbed tube, a tank of spice gas hanging in it ----------
def guild():
    v = V()
    def R(Z): return np.interp(Z, [-11, -5, 4, 12], [8.4, 7.4, 6.7, 6.3])
    def tube(X, Y, Z):
        r = np.hypot(X - .5, Y - 8.6 + (Z * .03) ** 2)
        rib = np.where((Z + 40) % 4 < 1.01, .9, 0)
        return np.maximum.reduce([r - R(Z) - rib, R(Z) - 1.1 - r, np.abs(Z - .5) - 11.5])
    def pal(x, y, z):
        if z % 4 == 0: return LIME
        return SAND if (z + 40) % 4 == 2 else COPPER if y < 5 or y > 12 else DRIP
    v.sculpt(tube, (-10, 0, -11, 10, 18, 11), pal)
    # floor of the tube, cut level
    for z in range(-10, 12):
        for x in range(-6, 7):
            for y in (2, 3):
                if y == 3 and v.get(x, y, z) and abs(x) < 5: v.rm(x, y, z)
                if y == 2 and any(v.get(s * k, 2, z) or v.get(s * k, 1, z) for s in (1, -1) for k in range(abs(x), 9)):
                    if abs(x) < 5: v.set(x, 2, z, M + 'gold_block' if abs(x) == 2 and z % 4 == 0 else M + 'polished_blackstone' if abs(x) == 2 else 'create:polished_cut_ochrum')
    # tank
    v.sculpt(inter(cyl('z', .5, 10.5, 2.6, -5, 6)), (-3, 7, -5, 3, 13, 5), lambda x, y, z: (M + 'orange_stained_glass', ) * 3 if abs(z) < 5 and z else COPPER, shell=1.0)
    for (x, y, z), st in list(v.b.items()):
        if -4 <= z <= 4 and st == AIR and 8 <= y <= 12: v.set(x, y, z, 'dunemm:spice_lamp' if (x, y) == (0, 10) and z % 2 == 0 else AIR)
    for z in (-5, 0, 5):   # hangers
        for x, y0 in ((-2, 13), (2, 13)):
            for y in range(y0, 16):
                if v.get(x, y, z) in (None, AIR): v.set(x, y, z, M + 'chain[axis=y]')
    # cradle
    for z in (-7, 1, 7):
        for x in range(2, 8):
            top = 0 if x < 5 else 1 if x < 7 else 2
            for y in range(top + 1):
                if v.get(x, y, z) is None: v.sym(x, y, z, SCORIA[0] if y < top or x < 5 else f'{SCORIA[1]}[facing=west,half=bottom]')
        for x in (-1, 0, 1): v.put(x, 0, z, SCORIA[0])
    # steps at the narrow end, benches along the walls, lights under the ribs
    for i, z in enumerate((9, 10, 11)):
        for x in (-1, 0, 1):
            for y in range(0, 6):
                v.rm(x, y, z)
            v.set(x, 2 - i, z, f'{OCH[1]}[facing=north,half=bottom]')
            for y in range(0, 2 - i): v.set(x, y, z, OCH[0])
    for z in (-7, -6, -3, -2, 2, 3, 6): v.sym(4, 3, z, seat('orange'))
    for z in (-8, -4, 0, 4, 8): v.sym(5, 3, z, M + 'sea_lantern')
    turn(v); v.save('ship_guild')


# ---------- Smugglers: worn flat freighter, patched, cockpit off-centre ----------
def smugglers():
    v = V(); F = 4
    def pal(x, y, z):
        k = ((x + 30) // 4 * 5 + (z + 30) // 4 * 7 + (y > 6) * 2) % 13
        if y == 5: return DARK
        return {0: XCOPPER, 4: GREEN, 7: MUD, 9: XCOPPER, 11: SCORIA}.get(k, LIME if (x + z * 3 + y) % 6 else LBRICK)
    body = inter(box(-7, 3, -10, 8, 9, 8), mirror(plane(1, 0, -1, 14.5)), mirror(plane(1, 0, 1, 13)), mirror(plane(1, 1.2, 0, 16.6)), mirror(plane(1, -1, 0, 3.6)), plane(0, 1, -1, 17), plane(0, -1, -1, 5.4))
    v.sculpt(body, (-8, 2, -11, 8, 9, 8), pal, shell=1.0)
    # black mechanical stern: ribs, pipes, two engines of different makes
    v.sculpt(inter(box(-6, 4, 8, 7, 8, 10)), (-7, 4, 8, 7, 8, 10), lambda x, y, z: DARK if x % 2 else TILE)
    for x in range(-6, 7, 2):
        for y in range(4, 8): v.set(x, y, 10, M + 'polished_basalt[axis=y]') if y in (4, 7) else v.set(x, y, 10, trap('south', 'bottom', 'true'))
    v.sculpt(cyl('z', -5.5, 7, 2.3, 5, 12), (-9, 4, 5, -3, 10, 11), lambda x, y, z: XCOPPER if z % 3 else DARK)
    for x, y in ((-6, 6), (-6, 7), (-5, 6), (-5, 7)): v.set(x, y, 11, M + 'magma_block')
    v.sculpt(box(4, 5, 6, 8, 9, 11), (4, 5, 6, 8, 9, 11), lambda x, y, z: GREEN if y > 6 else SCORIA)
    v.set(5, 6, 11, 'create:encased_fan[facing=south]'); v.set(6, 6, 11, 'create:encased_fan[facing=south]')
    deck(v, F, -10, 7, M + 'spruce_planks', IRON)
    # cockpit on the starboard side, glazed, with a sun visor
    v.sculpt(inter(box(2, 8, -8, 7, 11, -3), plane(0, 1, -1, 17), mirror(plane(1, .8, 0, 14.6))), (2, 8, -9, 7, 11, -3), lambda x, y, z: DARK, shell=1.0)
    for x in range(3, 6):
        for y in (9,): 
            for z in range(-9, -5):
                if v.get(x, y, z) not in (None, AIR): v.set(x, y, z, M + 'light_gray_stained_glass'); break
    for z in (-6, -5): v.set(6, 9, z, M + 'light_gray_stained_glass'); v.set(2, 9, z, M + 'light_gray_stained_glass')
    for x in range(3, 6): v.set(x, 8, -5, AIR); v.set(x, 8, -6, AIR); v.set(x, 8, -7, 'create:polished_cut_scoria')
    # torn plate on the port side: the frame shows
    for z in (-3, -2, -1):
        for y in (6, 7):
            for x in (-8, -7):
                if v.get(x, y, z) not in (None, AIR): v.set(x, y, z, AIR if x == -8 else 'createdeco:industrial_iron_bars')
    ramp(v, F, 6, SCORIA, M + 'spruce_fence')
    for y in range(5, 8):
        for z in range(6, 12):
            for x in (-1, 0, 1):
                if y > F - (z - 6): v.set(x, y, z, AIR)
    for x, z in ((6, -6), (5, 3)): leg(v, x, z, 5, M + 'polished_basalt[axis=y]', SCORIA)
    # roof clutter: nets, crates, mast, vents
    for a in ((-4, 9, 2), (-3, 9, 2), (-4, 9, 3)): v.put(*a, M + 'barrel[facing=up]')
    v.put(-4, 10, 2, M + 'brown_carpet'); v.put(-3, 9, 3, M + 'composter'); v.put(2, 9, 3, 'create:andesite_casing'); v.put(2, 10, 3, trap('north'))
    for y in range(9, 13): v.put(-5, y, -4, M + 'spruce_fence' if y < 12 else M + 'lightning_rod[facing=up]')
    v.put(-4, 11, -4, M + 'spruce_fence'); v.put(-4, 10, -4, M + 'lantern[hanging=true]')
    for z in range(-1, 3): v.put(5, 9, z, 'create:fluid_pipe[north=true,south=true,east=false,west=false,up=false,down=false]')
    # goods waiting under the hull and by the ramp
    for a, st in (((-3, 0, -2), 'barrel[facing=north]'), ((-2, 0, -2), 'barrel[facing=up]'), ((-3, 1, -2), 'barrel[facing=up]'), ((-3, 0, -1), 'hay_block[axis=y]'), ((3, 0, 8), 'barrel[facing=up]'), ((4, 0, 8), 'composter')): v.put(*a, M + st)
    v.set(2, 0, -2, 'dunemm:spice_block'); v.set(2, 1, -2, M + 'brown_carpet')
    # hold
    v.sym(1, 5, -8, M + 'spruce_stairs[facing=north,half=top]'); v.set(0, 5, -8, M + 'smoker[facing=south,lit=false]')
    v.set(4, 5, -4, 'createdeco:industrial_iron_ladder[facing=south]')
    for y in (5, 6, 7, 8): v.set(4, y, -5, 'createdeco:industrial_iron_ladder[facing=south]'); v.set(4, y, -6, IRON) if y < 8 else None
    v.set(4, 5, -4, AIR); v.set(3, 9, -5, AIR); v.set(4, 8, -7, seat('brown'))
    for z in (-3, -1, 1): v.set(-5, 5, z, seat('brown'))
    for a in ((5, 5, 0), (5, 5, 1), (5, 6, 1), (4, 5, 1), (-5, 5, 3), (-5, 6, 3)): v.put(*a, M + 'barrel[facing=up]'); 
    for a in ((5, 5, 0), (5, 5, 1), (5, 6, 1), (4, 5, 1), (-5, 5, 3), (-5, 6, 3)): v.set(*a, M + 'barrel[facing=up]')
    v.set(5, 5, -2, 'dunemm:spice_block'); v.set(5, 5, -1, 'dunemm:spice_block')
    for z in (-4, 2): v.set(0, 7, z, M + 'lantern[hanging=true]')
    turn(v); v.save('ship_smugglers')


# ---------- cargo yard: fills the landing circles nobody uses ----------
def cargo_yard():
    v = V()
    def container(x, y, z, l, mat, axis='z', door=True):
        """3 x 3 x l box with corrugated sides, corner posts and a door with bars."""
        for i in range(l):
            for a in range(3):
                for b in range(3):
                    p = (x + a, y + b, z + i) if axis == 'z' else (x + i, y + b, z + a)
                    edge = (a in (0, 2)) + (b in (0, 2)) + (i in (0, l - 1))
                    v.set(*p, DARK[0] if edge == 3 or (edge == 2 and i in (0, l - 1) and a in (0, 2)) else mat)
            if 0 < i < l - 1 and i % 2:
                for a, f in ((-1, 'west'), (3, 'east')) if axis == 'z' else ((-1, 'north'), (3, 'south')):
                    v.set(*((x + a, y + 1, z + i) if axis == 'z' else (x + i, y + 1, z + a)), trap(f, 'bottom', 'true'))
    container(-8, 0, -8, 7, M + 'orange_terracotta'); container(-4, 0, -9, 7, M + 'cyan_terracotta'); container(-7, 3, -7, 6, M + 'light_gray_terracotta')
    container(1, 0, -8, 7, M + 'brown_terracotta', 'x')
    # tank on its cradle
    v.sculpt(cyl('x', 2.5, 3.5, 2.6, 1, 9), (0, 0, 0, 10, 7, 8), lambda x, y, z: COPPER if x in (1, 8) else XCOPPER if x % 3 else GREEN, keep=True)
    for x in (2, 7):
        for z in (1, 2, 3, 4, 5): v.set(x, 0, z, DARK[0])
    for x in range(3, 7): v.set(x, 6 if v.get(x, 5, 3) not in (None, AIR) else 5, 3, rail('north', 'south'))
    v.set(9, 2, 3, 'create:fluid_pipe[north=false,south=false,east=true,west=true,up=false,down=false]'); v.set(9, 0, 3, DARK[0]); v.set(9, 1, 3, M + 'polished_deepslate_wall')
    # gantry crane across the containers
    for z in (-6, 1):
        for x in (-10, 5):
            for y in range(0, 9): v.set(x, y, z, 'create:metal_girder' if y else DARK[0])
        for x in range(-10, 6): v.set(x, 9, z, IRON if x % 5 == 0 else SHEET)
    for z in range(-5, 1):
        for x in (-3, -1): v.set(x, 9, z, IRON)
    v.set(-2, 9, -3, 'createdeco:industrial_iron_hull[facing=up]'); v.set(-2, 10, -3, M + 'yellow_terracotta'); v.set(-2, 10, -2, trap('south'))
    for z in (-3, -4, -2): v.set(-2, 9, z, SHEET)
    for y in range(5, 9): v.set(-2, y, -3, M + 'chain[axis=y]')
    v.set(-2, 4, -3, M + 'yellow_terracotta')
    v.set(5, 10, 1, lamp('up', 'red')); v.set(-10, 10, -6, lamp('up', 'red')); v.set(-10, 8, 0, lamp('north')); v.set(5, 8, -5, lamp('south'))
    # loose goods, tools, a hand cart; (-4, 0, 4) stays free for whoever does business there
    for a, st in (((-9, 0, 3), 'barrel[facing=up]'), ((-9, 0, 4), 'barrel[facing=east]'), ((-9, 1, 3), 'barrel[facing=up]'), ((-8, 0, 3), 'barrel[facing=south]'), ((-9, 0, 7), 'composter'), ((-8, 0, 8), 'hay_block[axis=y]'), ((-9, 0, 8), 'hay_block[axis=x]'), ((-9, 1, 8), 'brown_carpet'),
                  ((-1, 0, 7), 'barrel[facing=up]'), ((0, 0, 7), 'barrel[facing=up]'), ((0, 1, 7), 'lantern[hanging=false]'), ((0, 0, 8), 'smithing_table'), ((2, 0, -4), 'barrel[facing=up]'), ((3, 0, -4), 'barrel[facing=up]'), ((3, 0, -3), 'cartography_table')): v.set(*a, M + st)
    v.set(-6, 0, 8, 'create:andesite_casing'); v.set(-5, 0, 8, 'create:andesite_casing'); v.set(-6, 1, 8, trap('north')); v.set(-5, 1, 8, 'create:copper_casing')
    v.save('ship_cargo_yard')


# ---------- the port: 55 x 55, floor at y = 2, arrival spot in the middle ----------
def spaceport():
    v = V(); C = 27; ST = fam(M + 'stone_brick'); STB = M + 'stone_bricks'
    for x in range(-C, C + 1):
        for z in range(-C, C + 1):
            a, b = abs(x), abs(z); r = max(a, b)
            v.set(x, 0, z, STB); v.set(x, 1, z, STB)
            dx, dz = a - 14, b - 14; d = (dx * dx + dz * dz) ** .5; c = (x * x + z * z) ** .5
            st = 'polished_andesite' if (x // 3 + z // 3) % 2 else 'andesite'
            if r >= 25: st = 'deepslate_tiles' if (x + z) % 5 else 'cracked_deepslate_tiles'
            elif min(a, b) <= 2: st = 'smooth_stone' if min(a, b) < 2 else 'polished_deepslate'
            elif 9.5 <= d < 10.5: st = 'yellow_terracotta' if (a + b) % 4 < 2 else 'black_terracotta'
            elif 10.5 <= d < 11.2: st = 'polished_deepslate'
            elif d < 9.5:                                                  # scorched landing circle
                st = 'gray_concrete' if d < 3 else 'deepslate_tiles' if d < 5 and (x * 7 + z * 3) % 4 else 'smooth_basalt' if (x * 5 + z * 11) % 7 < 2 else 'polished_deepslate' if int(d) == 6 else 'stone'
                if (dx == 0 or dz == 0) and 7 <= d <= 9: st = 'white_terracotta'
            if min(a, b) == 2 and max(a, b) % 6 == 0 and r > 6: st = 'sea_lantern'
            if abs(dx) == 10 and abs(dz) == 10 and r < 25: st = 'sea_lantern'
            if c < 6.6 and min(a, b) <= 6:                                 # plaza: compass rose of the arrival spot
                st = 'waxed_cut_copper' if 5.5 <= c else 'polished_deepslate' if 4.5 <= c else 'waxed_exposed_cut_copper' if (a == b or min(a, b) == 0) and c > 1 else 'smooth_stone'
                if a == b == 3: st = 'sea_lantern'
                if c < 1.5: st = 'chiseled_stone_bricks'
            v.set(x, 2, z, M + st)
            for y in range(3, 16): v.set(x, y, z, AIR)
    def four(x, y, z, st, sts=None):
        """Same block on the four sides (quarter turns)."""
        rot = {'north': 'east', 'east': 'south', 'south': 'west', 'west': 'north'}
        for _ in range(4):
            v.set(x, y, z, st); x, z = -z, x
            for f in rot:
                if f'facing={f}' in st: st = st.replace(f'facing={f}', f'facing={rot[f]}'); break
            st = st.replace('axis=x', 'axis=#').replace('axis=z', 'axis=x').replace('axis=#', 'axis=z')
    # wall: sloped plinth, recessed panels, buttresses, coping with a walk of lamps
    for i in range(-24, 25):
        if abs(i) <= 4: continue
        post = abs(i) % 5 == 4
        four(i, 3, -27, DARK[0]); four(i, 4, -27, DARK[0] if post else TILE[0]); four(i, 5, -27, DARK[0] if post else TILE[0])
        four(i, 6, -27, f'{TILE[1]}[facing=north,half=bottom]' if not post else DARK[0])
        four(i, 3, -26, DARK[0] if post else f'{DARK[1]}[facing=north,half=bottom]')
        if post:
            four(i, 4, -26, DARK[0]); four(i, 5, -26, f'{DARK[1]}[facing=north,half=bottom]'); four(i, 7, -27, f'{DARK[2]}[type=bottom]')
        elif abs(i) % 5 == 1: four(i, 5, -26, lamp('south'))
        else: four(i, 6, -26, f'{TILE[1]}[facing=north,half=top]') if abs(i) % 5 == 2 else None
    # gates: two pylons and a beam, one on each side
    for s in (-1, 1):
        for x in (4, 5):
            for y in range(3, 10):
                for z in (-27, -26): four(s * x, y, z, (DARK if x == 5 or y in (3, 9) else XCOPPER)[0] if y != 6 else TILE[0])
        four(s * 5, 10, -27, f'{DARK[2]}[type=bottom]'); four(s * 5, 10, -26, f'{DARK[2]}[type=bottom]')
        four(s * 3, 8, -27, f'{DARK[1]}[facing={"east" if s > 0 else "west"},half=top]'); four(s * 3, 8, -26, f'{DARK[1]}[facing={"east" if s > 0 else "west"},half=top]')
        four(s * 4, 5, -25, lamp('south'))
    for x in range(-4, 5):
        for z in (-27, -26): four(x, 9, z, DARK[0] if abs(x) > 1 else COPPER[0]); four(x, 10, z, f'{TILE[1]}[facing={"south" if z == -27 else "north"},half=bottom]')
    four(0, 8, -26, M + 'lantern[hanging=true]')
    # corner towers: three of them carry floodlights, the north-west one is the control tower
    for sx in (-1, 1):
        for sz in (-1, 1):
            for x in (25, 26, 27):
                for z in (25, 26, 27):
                    mid = (x == 26) + (z == 26)
                    for y in range(3, 13):
                        if mid == 2: st = DARK[0]
                        elif mid == 1: st = TILE[0] if y % 4 != 3 else XCOPPER[0]
                        else: st = DARK[0] if y < 6 or y > 10 else M + 'polished_deepslate_wall'
                        v.set(sx * x, y, sz * z, st)
                    v.set(sx * x, 13, sz * z, f'{DARK[2]}[type=bottom]' if mid < 2 else IRON)
            fx, fz = ('west' if sx > 0 else 'east'), ('north' if sz > 0 else 'south')
            v.set(sx * 26, 14, sz * 26, M + 'sea_lantern'); v.set(sx * 26, 15, sz * 26, M + 'lightning_rod[facing=up]')
            for y in (9, 11): v.set(sx * 24, y, sz * 26, lamp(fx)); v.set(sx * 26, y, sz * 24, lamp(fz))
    # Guild booth: counter, amber screen, copper canopy; the terminal stands in front of it
    for x in (-2, 2):
        for y in range(3, 7): v.set(x, y, -6, COPPER[0] if y in (3, 6) else DARK[0]); v.set(x, y, -5, DARK[0] if y == 3 else M + 'polished_deepslate_wall')
    for x in (-1, 0, 1):
        v.set(x, 3, -6, DARK[0]); v.set(x, 6, -6, COPPER[0])
        for y in (4, 5): v.set(x, y, -6, M + 'orange_stained_glass')
        v.set(x, 3, -5, f'{COPPER[1]}[facing=south,half=top]' if x else COPPER[0]); v.set(x, 6, -5, M + 'shroomlight' if x == 0 else DARK[0])
    v.set(-2, 6, -5, DARK[0]); v.set(2, 6, -5, DARK[0])
    for x in range(-3, 4):
        v.set(x, 7, -7, f'{COPPER[1]}[facing=south,half=bottom]'); v.set(x, 7, -4, f'{COPPER[2]}[type=bottom]'); v.set(x, 7, -3, f'{COPPER[2]}[type=bottom]') if abs(x) < 3 else None
        for z in (-6, -5): v.set(x, 7, z, COPPER[0] if abs(x) < 3 else f'{COPPER[1]}[facing={"west" if x > 0 else "east"},half=bottom]')
        if abs(x) < 3: v.set(x, 8, -6, f'{XCOPPER[1]}[facing=south,half=bottom]'); v.set(x, 8, -5, f'{XCOPPER[1]}[facing=north,half=bottom]')
    v.set(0, 9, -6, M + 'lightning_rod[facing=up]') if 0 else None
    v.set(0, 3, -4, M + 'polished_deepslate'); v.set(0, 4, -4, M + 'lodestone')
    for x in (-2, 2): v.set(x, 6, -4, M + 'lantern[hanging=true]')
    # benches and planters around the plaza (the four axes stay clear)
    v.save('spaceport')


if __name__ == '__main__':
    for f in (spaceport, harkonnen, atreides, corrino, smugglers, guild, cargo_yard): f()
