"""Block-built vehicles that players assemble (Create Aeronautics / Sable), walk in and crew together:
dune:block_thopter_transport, block_carryall, block_thopter_scout, block_thopter_assault, block_harvester, block_crawler.
They stand next to the older static ships (gen_thopters.py, gen_harvesters.py), which they do not replace.

Every hull has a real inside: a way in from the ground, decks with room for the head, one seat per crew member. Wings, rotors and
tracks are named parts that hold on by their joints only, so they can become moving contraptions later. Two floor plates have a meaning:
brass = the free block above it is for a steering wheel or a lever, copper = place for a bearing, an engine or a burner.
`ship_check.check` runs on each ship before it is written; one error and nothing is written for that ship, exit code 1.
Front = north (-z), x = 0 is the middle, y = 0 is the ground layer. Details: docs/ships/BLOCK_FLYERS.md
Usage: python tools/gen_block_flyers.py [-o output directory] [--sheets directory] [name ...]
Environment: DUNE_CLIENT_DIR (vanilla jar), DUNE_MODS_DIR (mod jars)"""
import sys, os, gzip, argparse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, structlib
from voxkit import *
import ship_check
M, D, C = 'minecraft:', 'createdeco:', 'create:'
TUFF = fam(M + 'polished_tuff'); DEEP = fam(M + 'polished_deepslate'); TILE = fam(M + 'deepslate_tiles'); BLACK = fam(M + 'polished_blackstone')
CTUFF = fam(C + 'polished_cut_tuff'); OLV = fam(C + 'cut_tuff'); DRIP = fam(C + 'polished_cut_dripstone'); OCH = fam(C + 'polished_cut_ochrum')
SCORIA = fam(C + 'polished_cut_scoria'); SCORCH = fam(C + 'polished_cut_scorchia'); CDEEP = fam(C + 'polished_cut_deepslate'); LIME = fam(C + 'polished_cut_limestone')
XCOP = fam(M + 'waxed_exposed_cut_copper'); CCOP = fam(M + 'waxed_cut_copper'); SPRUCE = fam(M + 'spruce_planks'); SAND = fam(M + 'smooth_sandstone'); MUD = fam(M + 'mud_bricks')
IRON = C + 'industrial_iron_block'; WIRON = C + 'weathered_iron_block'; SHEET = D + 'industrial_iron_sheet_metal[axis=y]'
BRASS = D + 'brass_sheet_metal[axis=y]'; COPPER = D + 'copper_sheet_metal[axis=y]'; BARS = D + 'industrial_iron_bars'; MESH = D + 'industrial_iron_mesh_fence'
VTILE = fam(D + 'tiled_verdant_bricks'); VERD = fam(D + 'verdant_bricks'); DUSK = fam(D + 'dusk_bricks'); ANDE = fam(M + 'polished_andesite')
SMOKE, AMBER, TINT = M + 'gray_stained_glass', M + 'brown_stained_glass', M + 'tinted_glass'


def seat(c): return f'{C}{c}_seat'
def trap(f, half='bottom', op='false'): return f'{D}industrial_iron_trapdoor[facing={f},half={half},open={op}]'
def lamp(f, c='yellow'): return f'{D}{c}_industrial_iron_lamp[facing={f},lit=true,inverted=true]'
def ladder(f): return f'{D}industrial_iron_ladder[facing={f}]'
def stair(m, f, half='bottom'): return f'{m[1]}[facing={f},half={half}]'
def slab(m, t='bottom'): return f'{m[2]}[type={t}]'


class Ship(V):
    def __init__(s, name, title, limit, entities=16):
        super().__init__(); s.name, s.title, s.limit, s.entities = name, title, limit, entities
        s.parts, s.stations, s.controls, s.mounts, s.walkways, s.gas = {}, [], [], [], [], {}
        s.cuts, s.men = [], []
    def station(s, role, x, y, z, colour): s.set(x, y, z, seat(colour)); s.stations.append((role, x, y, z))
    def control(s, what, x, y, z):
        """Free block for a steering wheel or a lever, over a brass plate."""
        s.set(x, y - 1, z, BRASS); s.set(x, y, z, AIR); s.controls.append((what, x, y, z))
    def mount(s, what, x, y, z): s.set(x, y, z, COPPER); s.mounts.append((what, x, y, z))
    def walkway(s, name, x1, y, z1, x2, z2, need=3): s.walkways.append((name, (x1, y, z1, x2, z2), need))
    def room(s, x1, y1, z1, x2, y2, z2): s.fill(x1, y1, z1, x2, y2, z2, AIR)
    def light(s, x, y, z, f, c='yellow'): s.set(x, y, z, lamp(f, c))
    def part(s, name, cells, joints):
        """cells: {(x, y, z): state}, held by the joint blocks, which belong to the hull."""
        s.b.update(cells); s.parts[name] = (set(cells), list(joints))
    def pair(s, name, cells, joints):
        """A part on the right side (x > 0) and its mirror image."""
        s.part(name + '_right', cells, joints)
        s.part(name + '_left', {(-x, y, z): flip(st) for (x, y, z), st in cells.items()}, [(-x, y, z) for x, y, z in joints])


def hull(st):
    """Faceted body from stations (z, half width, bottom, top, chamfer 1..2: 2 = square section, 1 = diamond)."""
    st = np.array(sorted(st), float)
    def f(X, Y, Z):
        w, b, t, c = (np.interp(Z, st[:, 0], st[:, i]) for i in (1, 2, 3, 4))
        ax = np.abs(X - .5); mid, h = (b + t) / 2, (t - b) / 2; ay = np.abs(Y - mid)
        return np.maximum.reduce([ax - w, ay - h, (ax / w + ay / h - c) * np.minimum(w, h) / 1.414, st[0, 0] - Z, Z - st[-1, 0]])
    return f


def blade(x0, y0, z0, L, sweep, rise, mat, spar, wide=2.4, arm=5, along='x', tip=None):
    """One long thin wing blade made of slabs, every block touching the next by a face. Dark leading edge, tapered tip.
    along='z': folded, it runs to the back and `sweep` spreads it sideways."""
    out = {}; prev = None
    for i in range(L):
        c = sweep * i; q = int(np.floor((y0 + rise * i) * 2 + 1e-6)); y, up = q // 2, q % 2
        u = (i - arm) / max(1, L - arm - 1); w = 1 if u < 0 else wide * min(1, .5 + u * 1.6) * (1 if u < .75 else max(.35, (1 - u) / .25))
        n = max(1, int(round(w))); lo = int(np.floor(c + .5)) + (sweep > 0 and n == 1 and u > .5); hi = lo + n - 1
        if prev:
            if lo > prev[1]: lo = prev[1]
            if hi < prev[0]: hi = prev[0]
        def put(k, yy, half, m):
            p = (x0 + i, yy, z0 + k) if along == 'x' else (x0 + k, yy, z0 + i)
            out[p] = slab(m, 'top' if half else 'bottom')
        for k in range(lo, hi + 1): put(k, y, up, spar if u < 0 or k == lo and u < .9 else tip if tip and u > .8 else mat)
        if prev and y != prev[2]: put(max(lo, prev[0]), prev[2], y > prev[2], spar)
        prev = (lo, hi, y)
    return out


def ramp(v, x1, x2, y, z, mat, under, step=1):
    """Stairs from the floor whose top block is at height y, first step at z, going down along +z (step=1) or -z to the ground."""
    f = 'north' if step > 0 else 'south'; b = 'south' if step > 0 else 'north'
    for i in range(y + 1):
        for x in range(x1, x2 + 1):
            v.set(x, y - i, z + step * i, stair(mat, f))
            if y - i > 0: v.set(x, y - i - 1, z + step * i, stair(under, b, 'top'))


def nose(v, z1, y1, half=9):
    """Faceted glazing of everything in front of z1 and from y1 up: dark panes between a middle bar, a ring and a chin."""
    for (x, y, z), st in list(v.b.items()):
        if z > z1 or y < y1 or abs(x) > half or st == AIR: continue
        edge = z == z1 or x == 0 and y > y1 or any((x + a, y, z) not in v.b and (x + a, y - 1, z) not in v.b for a in (-1, 1)) and y == y1
        if not edge: v.b[x, y, z] = TINT


def prow(z0, y0, up, down, side, w, b, t, z1):
    """Faceted cabin seen in the film pictures: a vertical edge at z0, the windscreen raked back above y0 (`up` blocks per block of height),
    the chin cut back below it (`down`), the flanks opening from the edge (`side`), closed at z1."""
    ax = lambda X: np.abs(X - .5)
    return lambda X, Y, Z: np.maximum.reduce([ax(X) - w, b - Y, Y - t, Z - z1, (z0 + up * (Y - y0) - Z) / np.hypot(1, up), (z0 + down * (y0 - Y) - Z) / np.hypot(1, down),
                                              (z0 + side * ax(X) - Z) / np.hypot(1, side), (ax(X) + Y - w - t + 1.1) / 1.414])


def screen(v, z1, y0, y1, frame, dark, post=(), bar=False):
    """Windscreen of a prow: panes from y0 to y1 up to z1, a lighter frame around them, one small window under it on the front edge, then dark panels."""
    for (x, y, z), st in list(v.b.items()):
        if z > z1 or st == AIR: continue
        front = x == 0 and (0, y, z - 1) not in v.b
        if y0 <= y <= y1: v.b[x, y, z] = frame[0] if z == z1 or bar and x == 0 or z in post and abs(x) > 1 else TINT
        elif y == y0 - 1: v.b[x, y, z] = AMBER if front else frame[0]
        elif y > y1 and z > z1 - 3: v.b[x, y, z] = frame[0]
        elif front and y < y0 - 1: v.b[x, y, z] = dark[0]


def tailramp(v, half, y, z, mat, rib, dark):
    """Long thin ribbed ramp under the tail, half a block down per block, from the floor whose top block is at height y, between two jacks."""
    for i in range(2 * y + 1):
        q = 2 * y - i; yy, up = q // 2, q % 2
        for x in range(-half, half + 1):
            v.set(x, yy, z + i, slab(rib if i % 2 else mat, 'top' if up else 'bottom'))
            if not up and yy: v.set(x, yy - 1, z + i, slab(dark, 'top'))


def hub(v, x1, x2, y, z, ring, r=1):
    """Round wing hub on the right and on the left flank: a dark ring, an iron axle at its end."""
    for x in range(x1, x2 + 1):
        for a in range(-r, r + 1):
            for c in range(-r, r + 1):
                if a and c and abs(a) + abs(c) == 2 * r and x == x2: st = stair(ring, 'south' if c < 0 else 'north', 'bottom' if a > 0 else 'top')
                else: st = ring[0]
                v.sym(x, y + a, z + c, IRON if x == x2 and not a and not c else st)


def beams(v, x0, y, z0, L, spread, tall, mat, edge, holes):
    """The two long tail beams of the concept picture: upright plates from the rear corners of the roof (top at height y), tall at the hull,
    thin at the raked tip, opening outwards by `spread`, with slanted cut-outs. holes: [(first, last)] counted from z0."""
    prev, low = None, 0
    for i in range(L):
        x = x0 + int(spread * i + .5); h = max(2, int(round(tall - (tall - 2) * i / (L - 1) * 1.15))); z = z0 + i
        if i == L - 1: h = 1
        for k in range(h):
            if any(a + (k > 0 and h > 3 and k == h - 2) <= i <= b for a, b in holes) and 0 < k < h - 1 and not (prev is not None and k >= low - 1): continue
            v.sym(x, y - k, z, edge[0] if k == h - 1 and h > 1 or i >= L - 2 else mat[0])
        if prev is not None:
            for k in range(h, low): v.sym(x, y - k, z, edge[0])      # the lower rail steps up without a gap
            if x != prev: v.sym(prev, y, z, mat[0]); v.sym(prev, y - low + 1, z, edge[0])
        prev, low = x, h
    v.sym(x, y, z0 + L, slab(edge, 'top')); v.sym(x0, y + 1, z0, slab(mat))


def dorsal(v, half, y, z, n, dark, frame):
    """Dark panel sloping down between the beams behind the hump, half a block per block, closed by a lighter lip."""
    for i in range(n):
        q = 2 * y + 1 - i; yy, up = q // 2, q % 2
        for x in range(-half, half + 1):
            v.set(x, yy, z + i, slab(frame if i == n - 1 else dark, 'top' if up else 'bottom'))
            v.set(x, yy - 1, z + i, slab(dark, 'top') if up else dark[0])


def skid(v, x, y, z, reach, mat, n=1):
    """Jointed leg: thigh out from the hull at (x, y, z), knee, flat pad on the ground `reach` blocks further out."""
    for i in range(1, reach + 1): v.sym(x + i, y, z, slab(mat, 'top') if i < reach else mat[0])
    for q in range(1, y): v.sym(x + reach, q, z, mat[0])
    for c in range(-n - 1, n + 1): v.sym(x + reach, 0, z + c, stair(mat, 'south') if c == -n - 1 else mat[0] if not c else slab(mat))
    v.sym(x + reach + 1, 0, z, slab(mat)); v.sym(x + reach - 1, 0, z, slab(mat))


# ---------------------------------------------------------------- transport thopter: pilot, copilot, six passengers
def transport():
    v = Ship('block_thopter_transport', 'Transport ornithopter, crew of 8', 1500)
    body = union(prow(-13.4, 4.4, 1.35, 1.0, 1.5, 3.6, 1, 8, 2.0),
                 hull([(2.0, 3.0, 5.6, 8.0, 1.6), (4.6, 2.6, 6.0, 8.0, 1.7)]))
    def skin(x, y, z):
        if y <= 1: return SCORIA
        if z in (-6, 2) or y == 2: return TUFF
        return DRIP if y >= 7 and abs(x) <= 1 or z in (-4, -3) and y in (3, 4) else CTUFF
    v.sculpt(body, (-5, 0, -14, 5, 9, 17), skin, shell=.8, inside=AIR)
    screen(v, -7, 4, 6, OLV, SCORIA, bar=True)
    # inside
    v.fill(-3, 2, -7, 3, 2, 1, SHEET); v.fill(-2, 2, -10, 2, 2, -8, SHEET)
    v.room(-2, 3, -7, 2, 5, 1); v.room(-1, 3, -10, 1, 5, -8)
    v.room(-1, 3, 2, 1, 5, 6)
    # long ribbed ramp in the middle under the tail, between a door frame and two jacks
    tailramp(v, 1, 2, 2, CDEEP, DEEP, SCORIA)
    v.fill(-2, 6, 2, 2, 6, 2, TUFF[0]); v.sym(2, 5, 3, stair(TUFF, 'north', 'top')); v.sym(2, 6, 3, stair(TUFF, 'north'))
    for y in range(1, 6): v.sym(2, y, 2, TUFF[0])
    for y, z, st in ((1, 3, slab(SCORIA)), (0, 3, SCORIA[0]), (0, 4, stair(SCORIA, 'north')), (0, 2, stair(SCORIA, 'south', 'top')), (0, 5, slab(SCORIA))): v.sym(2, y, z, st)
    v.station('pilot', -1, 3, -8, 'black'); v.station('copilot', 1, 3, -8, 'black')
    v.control('steering wheel', -1, 3, -9); v.control('throttle levers', 1, 3, -9)
    for i, z in enumerate((-5, -3, -1)):
        for s in (-1, 1): v.station(f'passenger {2 * i + (s > 0) + 1}', 2 * s, 3, z, 'green')
    for s in (-1, 1):
        v.set(2 * s, 3, 1, M + 'barrel[facing=up]'); v.set(2 * s, 4, 1, M + 'barrel[facing=up]')
        for z in (-4, 0): v.light(2 * s, 5, z, 'west' if s > 0 else 'east')
    v.set(0, 6, -7, OLV[0]); v.light(0, 5, -7, 'down')
    v.walkway('cabin', -1, 3, -7, 1, 1)
    for z in range(-7, 2): v.sym(3, 7, z, stair(OLV if z == -7 else CTUFF, 'west'))
    # two round hubs on each flank, one behind the other, right behind the cabin: two blades each
    for z in (-4, 0): hub(v, 4, 4, 6, z, SCORIA); v.sym(4, 6, z, IRON)
    for i, (y, z, sw, ri) in enumerate(((7, -5, -.36, .05), (5, -3, -.10, .0), (7, -1, .10, .03), (5, 1, .36, .0))):
        v.sym(4, y, z, IRON); v.pair(f'wing_{i + 1}', blade(5, y + .5 * (y > 6), z, 16, sw, ri, CTUFF, SCORIA, wide=4.6, arm=5, tip=DRIP), [(4, y, z)])
    v.sym(4, 6, -2, SCORIA[0])
    # machinery and engine nacelles under the hubs: open intake in front, nozzle behind
    v.sculpt(mirror(cyl('z', 5.1, 3.1, 1.45, -5, 3)), (-7, 1, -6, 7, 4, 4), lambda x, y, z: SCORIA if z in (-5, 2) else TUFF if z in (-2, -1) else DEEP, keep=True)
    for s in (-1, 1):
        v.set(5 * s, 3, -5, COPPER); v.mounts.append(('engine or propeller, front of the pod', 5 * s, 3, -5)); v.set(5 * s, 3, 2, COPPER); v.mounts.append(('engine or propeller, rear of the pod', 5 * s, 3, 2))
    for z in (-3, 1): v.sym(5, 4, z, AIR)            # clear of the lower blades
    # hump over the hubs with its air intake
    v.fill(-2, 8, -5, 2, 8, 1, DRIP[0]); v.fill(-2, 8, -6, 2, 8, -6, stair(DRIP, 'south')); v.fill(-2, 8, 2, 2, 8, 2, stair(DRIP, 'north'))
    v.fill(-1, 9, -4, 1, 9, -1, slab(SCORIA))
    # two long pierced beams from the rear corners of the roof, a dark panel between them (concept picture)
    dorsal(v, 2, 7, 3, 5, SCORIA, DRIP); beams(v, 3, 8, 1, 17, .14, 5, CTUFF, SCORIA, [(8, 13)])
    # twin guns or sensors under the chin, pipes under the belly (nothing of it touches the ground)
    for x in (1, 2): v.sym(x, 1, -10, SMOKE); v.sym(x, 1, -9, SCORIA[0]); v.sym(x, 1, -8, SCORIA[0])
    v.sym(1, 0, -9, slab(SCORIA, 'top')); v.sym(1, 0, -8, slab(SCORIA, 'top'))
    for z in range(-6, 1): v.sym(2, 0, z, slab(DEEP if z % 3 else SCORIA, 'top'))
    for z in (-5, -2): v.fill(-1, 0, z, 1, 0, z, slab(CDEEP, 'top'))
    # jointed legs on flat pads
    for z in (-6, 1): skid(v, 3, 1, z, 3, SCORIA, 1)
    v.men = [(-3, 0, -13), (0, 3, -4)]
    v.cuts = [('cut along the middle', 'side', 'x>-1'), ('cabin from above, roof off', '20,62', 'y<5'), ('cross-section at the seats', 'front', 'z>-4'), ('rear ramp', '160,12', '')]
    return v


# ---------------------------------------------------------------- carryall: two pilots, two hook operators, two passengers
HOOKS = [(x, z) for x in (-9, 9) for z in (-9, 9)]      # the harvester has its lifting lugs at the same places


def carryall():
    v = Ship('block_carryall', 'Carryall, crew of 6', 6000, 24)
    # wide flat dish with cut corners, thin edge, belly in a tapered cone
    ax, az = (lambda X: np.abs(X - .5)), (lambda Z: np.abs(Z - .5))
    plan = lambda e: lambda X, Y, Z: np.maximum.reduce([ax(X) - 20.4 + e, az(Z) - 15.4 + e, (ax(X) + az(Z) - 28.5 + e * 1.4) / 1.414])
    def dish(X, Y, Z):
        r = np.maximum.reduce([ax(X) / 20.4, az(Z) / 15.4, (ax(X) + az(Z)) / 28.5])
        top = np.interp(r, [0, .32, .42, .62, .9, 1], [12, 12, 11, 11, 9, 8.5]); bot = np.interp(r, [0, .55, .92, 1], [5, 5, 7, 7.5])
        return np.maximum.reduce([plan(0)(X, Y, Z), (Y - top) * .8, (bot - Y) * .8])
    def skin(x, y, z):
        r = max(abs(x) / 20.4, abs(z) / 15.4, (abs(x) + abs(z)) / 28.5)
        if r > .94: return SCORIA if y >= 8 else SCORCH
        if y <= 6: return SCORCH
        if .60 < r < .66: return SCORCH                                            # ring where the slope starts
        if r > .66 and (x == 0 or abs(x) % 7 == 0 and abs(z) > abs(x) * .75 or abs(z) % 6 == 0 and abs(z) <= abs(x) * .75): return SCORCH   # ribs
        return SCORIA if r > .66 else CDEEP
    v.sculpt(dish, (-21, 4, -16, 21, 12, 16), skin, shell=.9, inside=AIR)
    # cockpit: a faceted glass nose that comes out of the front edge
    v.sculpt(hull([(-19, 2.2, 6.2, 8.6, 1.5), (-17, 3.8, 5.6, 10.2, 1.5), (-14, 5.0, 5.2, 11.3, 1.6), (-9, 5.4, 5.2, 11.6, 1.7)]), (-6, 5, -19, 6, 12, -9), lambda x, y, z: SCORCH if y <= 6 or z in (-13, -9) else SCORIA, shell=.8, inside=AIR)
    nose(v, -14, 7, 5)
    # side engines on the edge
    v.sculpt(mirror(cyl('z', 19.0, 8.0, 2.1, -6, 7)), (-22, 5, -7, 22, 10, 7), lambda x, y, z: SCORCH if z in (-6, 0, 6) else CDEEP)
    for s in (-1, 1):
        for z, w in ((-6, 'front'), (6, 'rear')): v.mount(f'engine or propeller, {w}', 19 * s, 8, z); v.mount(f'engine or propeller, {w}', 19 * s, 7, z)
    # main deck: hall around the open well, side bays, cockpit
    inside = lambda x, z: abs(x) <= 12 and abs(z) <= 9 and abs(x) + abs(z) <= 17
    for x in range(-12, 13):
        for z in range(-9, 10):
            if inside(x, z): v.set(x, 6, z, SHEET); v.room(x, 7, z, x, 9, z)
    v.fill(-3, 6, -14, 3, 6, -10, SHEET); v.room(-3, 7, -13, 3, 9, -10); v.room(-2, 7, -15, 2, 9, -14); v.fill(-2, 6, -15, 2, 6, -15, SHEET)
    v.fill(-4, 5, -4, 4, 6, 4, SCORCH[0]); v.room(-3, 4, -3, 3, 6, 3)
    for i in range(-4, 5):
        for x, z in ((i, -4), (i, 4), (-4, i), (4, i)): v.set(x, 7, z, MESH)
    # hoist beam over the well
    for i in range(-4, 5): v.set(i, 10, 0, IRON)
    v.mount('winch over the well', 0, 10, 0)
    for x in (-4, 4): v.set(x, 7, 0, IRON); v.set(x, 8, 0, IRON); v.set(x, 9, 0, IRON)
    # partitions with a wide doorway
    for x in (-8, 8):
        for z in range(-9, 10):
            if inside(x, z) and abs(z) > 1: v.fill(x, 7, z, x, 9, z, CDEEP[0])
        for z in (-2, 2): v.fill(x, 7, z, x, 9, z, SCORCH[0])
    # stations
    v.station('pilot', -1, 7, -14, 'black'); v.station('copilot', 1, 7, -14, 'black'); v.control('steering wheel', -1, 7, -15); v.control('throttle levers', 1, 7, -15)
    v.station('hook operator, left', -6, 7, 0, 'orange'); v.station('hook operator, right', 6, 7, 0, 'orange'); v.control('winch levers, left', -5, 7, 0); v.control('winch levers, right', 5, 7, 0)
    v.station('passenger 1', -5, 7, 8, 'brown'); v.station('passenger 2', 5, 7, 8, 'brown')
    # left bay: crew quarters, right bay: stores
    for z in (-5, 4): v.set(-12, 7, z, M + 'brown_bed[facing=west,part=head]'); v.set(-11, 7, z, M + 'brown_bed[facing=west,part=foot]')
    v.set(-12, 7, 0, M + 'crafting_table'); v.set(-12, 7, 1, M + 'barrel[facing=up]'); v.set(-12, 7, -1, M + 'smoker[facing=east,lit=false]')
    for z in (-4, -3, 3, 4): v.set(12, 7, z, M + 'barrel[facing=west]'); v.set(12, 8, z, M + 'barrel[facing=west]')
    for x, z, f in ((-12, -2, 'east'), (-12, 2, 'east'), (12, -1, 'west'), (12, 1, 'west'), (-7, -6, 'east'), (7, -6, 'west'), (-7, 6, 'east'), (7, 6, 'west'), (-3, -11, 'east'), (3, -11, 'west'), (-3, 9, 'north'), (3, 9, 'north')): v.light(x, 9, z, f)
    # rear ramp through the belly, between cheeks
    for i in range(7):
        z, y = 9 + i, 7 - i
        v.room(-1, y, z, 1, y + 2, z)
        for x in (-2, 2): v.fill(x, max(0, y - 2), z, x, min(9, y + 2) if i < 6 else 0, z, SCORCH[0])
    ramp(v, -1, 1, 6, 9, CDEEP, SCORCH)
    v.walkway('cockpit', -1, 7, -12, 1, -6); v.walkway('hall, left', -7, 7, -5, -6, -1); v.walkway('hall, right', 6, 7, 1, 7, 5); v.walkway('left bay', -11, 7, -3, -9, 3); v.walkway('right bay', 9, 7, -5, 11, 5); v.walkway('head of the ramp', -2, 7, 5, 2, 8)
    # four hooks under the belly, on winch plates
    for x, z in HOOKS:
        v.mount('hook winch', x, 5, z); v.set(x, 6, z, SHEET)
        claw = {(x, 4, z): IRON, (x, 3, z): C + 'metal_girder[x=false,z=false,top=true,bottom=true]', (x, 2, z): IRON, (x - 1, 2, z): stair(BLACK, 'east'), (x + 1, 2, z): stair(BLACK, 'west'), (x, 1, z): slab(BLACK, 'top')}
        v.part(f"hook_{'front' if z < 0 else 'rear'}_{'left' if x < 0 else 'right'}", claw, [(x, 5, z)])
    # legs: oblique struts, flat feet
    for x, z in ((14, 6), (14, -6)):
        d = 1 if z > 0 else -1
        for y in range(6, 0, -1):
            xx = x + (6 - y) // 2; v.sym(xx, y, z, SCORCH[0]); v.sym(xx + 1, y, z, stair(SCORCH, 'west', 'top') if y % 2 else stair(SCORCH, 'west'))
        for a in range(-1, 3):
            for b in range(-1, 2): v.sym(x + 2 + a, 0, z + b, SCORCH[0] if (a in (0, 1) and b == 0) else slab(SCORCH))
    # lift cells folded flat on the roof, in dark frames
    for sx in (-1, 1):
        for sz in (-1, 1):
            for x in range(1, 8):
                for z in range(1, 7):
                    if x + z > 11: continue
                    X, Z = sx * (x + 1), sz * (z + 0)
                    v.set(X, 12, Z, 'aeronautics:light_gray_envelope' if x not in (4,) else slab(SCORCH))
            v.mount('burner under a folded lift cell', 4 * sx, 11, 3 * sz)
    v.men = [(-6, 0, -18), (0, 7, -8), (10, 7, 0)]
    v.cuts = [('cut along the middle', 'side', 'x>-1'), ('deck from above, roof off', '20,62', 'y<9'), ('cross-section at the well', 'front', 'z>-1'), ('from the rear, low', '155,-12', '')]
    return v


# ---------------------------------------------------------------- scout thopter: pilot and spotter
def scout():
    v = Ship('block_thopter_scout', 'Scout ornithopter, crew of 2', 700)
    body = union(prow(-9.4, 2.9, 1.15, 1.2, 1.45, 2.5, 1, 6, 1.0),
                 hull([(1.0, 2.0, 4.0, 6.0, 1.7), (2.6, 1.8, 4.3, 6.0, 1.7)]))
    def skin(x, y, z):
        if y <= 1: return SCORIA
        return MUD if y >= 5 and abs(x) <= 1 or z in (-3, 0) or z > 2 else DRIP
    v.sculpt(body, (-4, 0, -10, 4, 7, 9), skin, shell=.7, inside=AIR)
    screen(v, -4, 3, 4, ANDE, SCORIA)
    v.fill(-1, 1, -6, 1, 1, 0, SHEET); v.room(-1, 2, -6, 1, 4, 0); v.room(0, 2, -7, 0, 3, -7)
    v.station('pilot', 0, 2, -5, 'black'); v.control('steering wheel', 0, 2, -6)
    v.station('spotter', 0, 2, -1, 'orange'); v.control('spotter console', 1, 2, -1)
    v.set(-1, 2, -3, M + 'barrel[facing=up]'); v.light(0, 4, 0, 'north')
    v.walkway('cabin', -1, 2, -2, 1, -2, need=2)
    # ramp under the tail, two jacks beside it
    v.room(-1, 2, 1, 1, 4, 1); v.fill(-1, 5, 1, 1, 5, 1, MUD[0]); tailramp(v, 1, 1, 1, CDEEP, SCORIA, SCORIA)
    v.sym(2, 2, 1, SCORIA[0]); v.sym(2, 3, 1, SCORIA[0]); v.sym(2, 1, 1, SCORIA[0]); v.sym(2, 1, 2, stair(SCORIA, 'north')); v.sym(2, 0, 2, slab(SCORIA, 'top'))
    for z in range(-5, 2): v.sym(2, 5, z, stair(ANDE if z < -3 else DRIP, 'west'))
    # two round hubs on each flank, one behind the other, right behind the cabin; three blades
    for z in (-2, 1): hub(v, 3, 3, 4, z, SCORIA)
    for i, (x, y, z, sw, ri) in enumerate(((4, 5, -3, -.24, .04), (4, 3, -1, .0, .0), (4, 5, 1, .26, .02))):
        v.sym(3, y, z, IRON); v.pair(f'wing_{i + 1}', blade(x, y + .5 * (y > 4), z, 12, sw, ri, DRIP, SCORIA, wide=4, arm=4, tip=MUD), [(3, y, z)])
    # hump over the hubs with its air intake
    v.fill(-1, 6, -3, 1, 6, 1, MUD[0]); v.fill(-1, 6, -4, 1, 6, -4, stair(SCORIA, 'south')); v.fill(-1, 6, 2, 1, 6, 2, stair(MUD, 'north')); v.fill(0, 7, -2, 0, 7, 0, slab(SCORIA))
    # twin sensor blocks under the chin, machinery under the belly, jointed legs on flat pads
    for z, st in ((-7, SMOKE), (-6, SCORIA[0]), (-5, SCORIA[0])): v.sym(1, 0, z, slab(SCORIA, 'top') if z == -5 else st); v.sym(1, 1, z, SCORIA[0])
    for z in (-3, -2, -1): v.set(0, 0, z, slab(CDEEP, 'top')); v.sym(1, 0, z, slab(SCORIA, 'top')) if z == -2 else None
    for z in (-4, 0): skid(v, 2, 1, z, 2, SCORIA)
    dorsal(v, 1, 5, 2, 3, SCORIA, MUD); beams(v, 2, 6, 1, 12, .1, 4, DRIP, SCORIA, [(5, 8)])
    v.fill(-1, 5, 5, 1, 5, 5, SCORIA[0]); v.mount('tail propeller or engine', 0, 5, 6)
    v.men = [(-4, 0, -8), (1, 2, -3)]
    v.cuts = [('cut along the middle', 'side', 'x>-1'), ('cabin from above, roof off', '20,62', 'y<4'), ('cross-section at the hubs', 'front', 'z>-3'), ('rear ramp', '160,12', '')]
    return v


# ---------------------------------------------------------------- assault thopter: pilot, gunner, two passengers
def assault():
    v = Ship('block_thopter_assault', 'Assault ornithopter, crew of 4', 1200)
    body = union(prow(-10.4, 3.4, 1.15, .9, 1.3, 3.6, 1, 7, 4.0),
                 hull([(4.0, 2.6, 4.9, 7.0, 1.6), (5.6, 2.2, 5.1, 7.0, 1.7)]))
    def skin(x, y, z):
        if y <= 1: return BLACK
        if y >= 6 and z in (4, 5): return CCOP
        return DUSK if z in (-5, 2, 3) or y >= 6 and abs(x) <= 1 else CDEEP
    v.sculpt(body, (-5, 0, -11, 5, 8, 10), skin, shell=.8, inside=AIR)
    screen(v, -5, 3, 5, TUFF, BLACK)
    v.fill(-2, 1, -6, 2, 1, 3, SHEET); v.fill(-1, 1, -8, 1, 1, -7, SHEET); v.room(-2, 2, -6, 2, 4, 3); v.room(-1, 2, -8, 1, 4, -7)
    v.room(-1, 2, 4, 1, 4, 6)
    for x in (-3, 3): v.fill(x, 2, 3, x, 4, 3, DUSK[0])
    # long ribbed ramp in the middle under the tail, a door frame and a jack on each side
    tailramp(v, 1, 1, 4, DEEP, CDEEP, BLACK)
    for x in (-2, 2): v.fill(x, 1, 4, x, 4, 4, CDEEP[0]); v.set(x, 0, 4, BLACK[0]); v.set(x, 0, 5, stair(BLACK, 'north')); v.set(x, 0, 6, slab(BLACK))
    v.station('pilot', 0, 2, -7, 'black'); v.control('steering wheel', 0, 2, -8)
    v.station('gunner', -2, 2, -5, 'red'); v.control('weapon trigger', -2, 2, -4)
    v.station('passenger 1', -2, 2, -1, 'gray'); v.station('passenger 2', 2, 2, -1, 'gray')
    v.set(2, 2, -5, M + 'barrel[facing=up]'); v.set(2, 3, -5, M + 'barrel[facing=up]'); v.set(2, 2, 2, M + 'barrel[facing=up]')
    v.light(-2, 4, -3, 'east', 'red'); v.light(2, 4, -3, 'west', 'red'); v.light(-2, 4, 2, 'east', 'red'); v.light(2, 4, 2, 'west', 'red')
    v.walkway('cabin', -1, 2, -5, 1, 3)
    # two round hubs on each flank, one behind the other; the four blades are folded back beside the tail, as on the set
    for z in (-3, 1): hub(v, 4, 5, 5, z, BLACK)
    v.sym(4, 6, -1, BLACK[0]); v.sym(4, 5, -1, BLACK[0])
    for i, (x, y, z, sw, ri) in enumerate(((7, 6, -2, .34, .03), (7, 4, -2, .44, .0), (4, 6, 3, .10, .02), (5, 4, 3, .22, .0))):
        if x == 7: v.sym(6, y, -3, stair(BLACK, 'west', 'bottom' if y > 5 else 'top')); v.sym(7, y, -3, IRON)
        else: v.sym(x, y, 2, IRON)
        v.pair(f'wing_{i + 1}', blade(x, y + (.5 if y > 5 else 0), z, 13 if x == 7 else 8, sw, ri, DUSK, BLACK, wide=2.6, arm=3 if x == 7 else 2, along='z', tip=CCOP if y > 5 else CDEEP), [(x, y, z - 1)])
    # rocket pods under the hubs, twin guns under the chin
    for x in (5, 6):
        for y in (1, 2):
            v.sym(x, y, -7, M + 'polished_blackstone'); v.sym(x, y, -6, CCOP[0]); v.sym(x, y, -5, CDEEP[0]); v.sym(x, y, -4, CDEEP[0]); v.sym(x, y, -3, stair(BLACK, 'north', 'bottom' if y > 1 else 'top'))
    v.sym(4, 2, -5, BLACK[0]); v.sym(4, 2, -4, BLACK[0]); v.sym(5, 3, -3, BLACK[0])
    for z in (-10, -11, -12): v.sym(1, 1, z, M + 'lightning_rod[facing=north]')
    for z in (-9, -8, -7): v.sym(1, 1, z, IRON if z < -7 else BLACK[0]); v.sym(2, 1, z, BLACK[0]) if z > -9 else None
    # hump over the hubs, machinery under the belly (off the ground), jointed legs on flat pads
    v.fill(-2, 7, -3, 2, 7, 1, DUSK[0]); v.fill(-2, 7, -4, 2, 7, -4, stair(DUSK, 'south')); v.fill(-2, 7, 2, 2, 7, 2, stair(DUSK, 'north')); v.fill(-1, 7, -2, 1, 7, 0, BLACK[0])
    for z in range(-5, 3): v.sym(1, 0, z, slab(BLACK if z % 3 else DEEP, 'top'))
    for z in (-6, 2): skid(v, 3, 1, z, 2, BLACK)
    dorsal(v, 1, 6, 4, 4, BLACK, CCOP); beams(v, 2, 7, 3, 12, 0, 5, CDEEP, BLACK, [(5, 8)])
    v.fill(-1, 5, 8, 1, 5, 8, BLACK[0]); v.mount('tail propeller or engine', 0, 5, 9)
    v.men = [(-6, 0, -11), (0, 2, 0)]
    v.cuts = [('cut along the middle', 'side', 'x>-1'), ('cabin from above, roof off', '20,62', 'y<4'), ('cross-section at the seats', 'front', 'z>-2'), ('rear ramp', '160,12', '')]
    return v


# ---------------------------------------------------------------- harvester: chief, driver, spotter, two workers
def track(zc, profile, x1, x2, wheels):
    """Track unit on the right side: side profile = half length of each layer; dark belt all around, plates set back, wheels on the outside."""
    out = {}; ins = lambda y, z: 0 <= y < len(profile) and abs(z - zc) <= profile[y]
    for y, h in enumerate(profile):
        for z in range(zc - h, zc + h + 1):
            belt = not all(ins(y + a, z + c) for a, c in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            for x in range(x1, x2 + 1):
                if belt: out[x, y, z] = (BLACK if (z + y) % 2 else SCORCH)[0]
                elif x in (x1 + 1, x2 - 1): out[x, y, z] = SCORIA[0]
    for dz, y, r in wheels:
        for a in range(-r, r + 1):
            for c in range(-r, r + 1):
                if r > 1 and abs(a) == abs(c) == r: continue
                for x in (x1, x2): out[x, y + a, zc + dz + c] = IRON if a == c == 0 else CDEEP[0]
    return out


def harvester():
    v = Ship('block_harvester', 'Spice harvester, crew of 5', 9000, 40)
    ax = lambda X: np.abs(X - .5)
    # lower hull between the tracks, wide slab on top of it with a sloped front
    low = lambda X, Y, Z: np.maximum.reduce([ax(X) - 7.5, 3 - Y, Y - 8, -22 - Z, Z - 23])
    v.sculpt(low, (-8, 3, -23, 8, 8, 23), lambda x, y, z: SCORCH if y <= 3 or z % 6 == 0 else CDEEP, shell=.9, inside=AIR)
    # one domed carapace from the tracks up, closing in at the rear; its front edge is a brow over the recessed face
    def dome(X, Y, Z):
        k = 1 - .27 * np.clip((Z - 12) / 14, 0, 1) ** 2.2 - .03 * (Z > 9) - .10 * np.clip((-21 - Z) / 6, 0, 1) ** 2
        r = (np.clip(ax(X) / (13.7 * np.minimum(1, k + .02)), 0, 9) ** 2.7 + np.clip((Y - 4.5) / (9.6 * k), 0, 9) ** 2.7) ** (1 / 2.7)
        return np.maximum.reduce([(r - 1) * 9.5, Z - 26, -26 - Z])
    face = lambda X, Y, Z: np.maximum.reduce([ax(X) - 11.4, Y - 12.6 - .5 * np.cos(X * .55), -99 - Y, Z + 23])
    shellf = minus(dome, face)
    TAN, SLIT = (DRIP, DRIP, DRIP, CTUFF, DRIP, DRIP, DRIP), (9, 13)
    def skin(x, y, z):
        if y == 8 and abs(x) < 11 and -22 < z < 22: return SCORCH
        if z in SLIT or z == 17 and y > 6: return SCORCH
        if z >= 22:                                              # petals around the rear arch
            a = int(np.degrees(np.arctan2(y - 6, abs(x) + .01)) // 13); return (CTUFF, DRIP)[a % 2]
        if z < -20 and y > 10: return CTUFF
        if -3 <= z <= 3 and z % 2 and (y in (7, 8, 10, 11) or y == 13 and 4 < abs(x) < 9): return SCORCH      # grilles on the flank
        if z % 5 == 0: return CTUFF                              # seams between the plates
        band = y if y < 13 else 13 + abs(x) // 3
        return TAN[(z // 5 * 3 + band * 5) % 7]
    v.sculpt(lambda X, Y, Z: np.maximum(shellf(X, Y, Z), 8 - Y), (-14, 8, -28, 14, 15, 27), skin, shell=.9, inside=AIR)
    v.sculpt(lambda X, Y, Z: np.maximum.reduce([dome(X, Y, Z), -(dome(X, Y, Z) + 1.1), 4 - Y, Y - 8, -21 - Z]), (-14, 4, -22, 14, 7, 27), skin)
    for (x, y, z) in [k for k in v.b if k[1] < 8 and (abs(k[0]) > 8 or k[2] > 23)]:      # saw-toothed lower edge, arch over the ramp
        if y < (7, 6, 6, 5, 5, 4)[z % 6] or z > 23 and abs(x) <= 4 or abs(x) >= 9 and z < 22: del v.b[x, y, z]
    # recessed face: two bulging pods, a glazed grille between them, hoses under and over
    v.fill(-11, 8, -23, 11, 8, -23, SCORCH[0])
    for x in range(-11, 12):
        for y in range(9, 13 if abs(x) < 10 else 11):
            if abs(x) < 4 or v.b.get((x, y, -23)) in (None, AIR): v.set(x, y, -23, TINT if abs(x) < 3 and y < 12 and x else SCORCH[0])
    pod = mirror(ellipsoid(7.5, 9.8, -22.5, 4.4, 3.7, 3.9))
    v.sculpt(lambda X, Y, Z: np.maximum(pod(X, Y, Z), Z + 22), (-13, 8, -28, 13, 14, -23), lambda x, y, z: CTUFF if abs(x) in (4, 7, 10) or y == 9 else OLV, shell=.9, inside=AIR)
    for x in (-8, -7, 7, 8): v.set(x, 10, -26, TINT)
    for x, y in ((3, 8), (2, 9), (1, 9), (3, 9), (3, 12), (2, 12), (1, 12)): v.sym(x, y, -24, BLACK[0])
    v.set(0, 9, -24, BLACK[0]); v.set(0, 12, -24, CDEEP[0])
    # raised spine and the lifting frame: arms run from the middle to the four lugs
    v.fill(-2, 14, -10, 2, 14, 8, CDEEP[0])
    for z in range(-10, 9): v.sym(3, 14, z, stair(SCORCH, 'west'))
    for s in (-1, 1):
        for i in range(3, 10):
            v.sym(i, 14, s * i, SCORCH[0]); v.sym(i, 14, s * (i - 1), SCORCH[0]); v.sym(i, 14, s * (i + 1), slab(SCORCH))
    for (x, y, z) in [k for k in v.b if k[1] == 14 and abs(k[0]) > 2 and -11 <= k[2] <= 11]:
        for d in (13, 12):
            if (x, d, z) in v.b and v.b[x, d, z] != AIR: break
            v.set(x, d, z, SCORCH[0])
    # crowned back: a second shell over the roof, highest over the hold, falling to the deck before the carryall's tail
    def crown(x, z): return 3.7 * max(0.0, 1 - (abs(x) / 8.6) ** 2.4 - (abs(z - 1) / 11.2) ** 2.4) ** .5
    for x in range(-9, 10):
        for z in range(-10, 13):
            h = int(crown(x, z) * 2 + .5)                                 # in half blocks above y = 14
            if not h: continue
            low = min(int(crown(x + a, z + c) * 2 + .5) for a, c in ((1, 0), (-1, 0), (0, 1), (0, -1))) // 2
            fm = SCORCH if abs(x) <= 1 or (z - 1) % 5 == 0 else (DRIP if (abs(x) // 3 + (z - 1) // 5) % 2 else CTUFF)
            top = 15 + h // 2
            for y in range(max(15, min(15 + low, top - 1)), top): v.set(x, y, z, fm[0])
            if h % 2: v.set(x, top, z, slab(fm))
    # ramp of orange lights across the brow
    for x in range(-10, 11):
        z = min((q[2] for q, t in v.b.items() if q[0] == x and q[1] == 13 and t != AIR and q[2] < -15), default=None)
        if z is not None: v.set(x, 13, z - 1, M + 'shroomlight' if x % 4 else SCORCH[0])
    for x, z in HOOKS:
        v.set(x, 14, z, IRON); v.set(x, 15, z, slab(CCOP))
        for a, f in ((1, 'west'), (-1, 'east')): v.set(x + a, 14, z, stair(CCOP, f))
        v.lugs = getattr(v, 'lugs', []) + [(x, 15, z)]
    # tracks
    prof = [7, 8, 8, 7, 6, 5, 4]
    for n, zc in (('front', -13), ('rear', 13)):
        for dz in (-3, 3): v.sym(8, 3, zc + dz, IRON)
        unit = {k: st for k, st in track(zc, prof, 9, 11, ((-4, 3, 2), (0, 3, 0), (4, 3, 2))).items() if k[0] > 9 or st != CDEEP[0]} | {(9, 3, zc + d): IRON for d in (-3, -2, -1, 1, 2, 3)}
        # links that read from afar: every other one of the belt is bare iron with a cleat standing out, pale road wheels
        for (x, y, z), st in list(unit.items()):
            if x != 11: continue
            if st == CDEEP[0]: unit[x, y, z] = CTUFF[0]
            elif st in (BLACK[0], SCORCH[0]) and (z + y) % 2 == 0:
                unit[x, y, z] = IRON; unit[12, y, z] = IRON
        v.pair(f'track_{n}', unit, [(8, 3, zc - 3), (8, 3, zc + 3)])
    # intake: scoop with cheeks, toothed drum, grid in the mouth
    for i in range(4):
        for x in range(-7, 8):
            v.set(x, i, -26 + i, stair(BLACK, 'south'))
            if i: v.set(x, i - 1, -26 + i, stair(BLACK, 'north', 'top'))
    for x in range(-8, 9, 2): v.set(x, 0, -27, slab(SCORCH))
    for x in (-8, 8):
        for z in range(-26, -21): v.fill(x, max(0, z + 23), z, x, 6 if z > -26 else 5, z, SCORIA[0] if z % 2 else SCORCH[0])
        v.fill(x, 4, -27, x, 5, -27, SCORIA[0])
    v.fill(-6, 4, -22, 6, 6, -22, BARS)
    drum = {}
    for x in range(-7, 8):
        for y, z in ((4, -26), (5, -26), (4, -25), (5, -25)): drum[x, y, z] = SCORCH[0] if x % 2 else IRON
        if x % 2 and abs(x) < 7:
            for y, z, st in ((6, -25, slab(BLACK)), (5, -27, stair(BLACK, 'south')), (4, -27, stair(BLACK, 'south', 'top')), (6, -26, slab(BLACK))): drum[x, y, z] = st
    v.part('intake_drum', drum, [(s * 8, y, z) for s in (-1, 1) for y in (4, 5) for z in (-27, -26, -25)])
    # --- lower deck, floor y=3: intake hall | spice hold | refinery | rear ramp
    v.fill(-6, 3, -21, 6, 3, 22, SHEET); v.room(-6, 4, -21, 6, 7, 21)
    for z in (-8, 8):
        v.fill(-6, 4, z, 6, 7, z, SCORIA[0]); v.room(-1, 4, z, 1, 6, z)
        for x in (-2, 2): v.fill(x, 4, z, x, 7, z, SCORCH[0])
    v.room(-2, 4, 22, 2, 6, 23); v.fill(-2, 3, 22, 2, 3, 22, SHEET)
    for x in (-3, 3):
        for i in range(4): v.fill(x, max(0, 2 - i), 23 + i, x, 5 - i, 23 + i, SCORCH[0])
    ramp(v, -2, 2, 3, 23, CDEEP, SCORCH)
    # hold: bins on both sides with spice behind low walls
    spice = (M + 'orange_terracotta', C + 'cut_ochrum_stairs', C + 'cut_ochrum_slab')
    for s in (-1, 1):
        for z in range(-7, 8):
            if z in (-7, -3, 3, 7): v.fill(5 * s, 4, z, 6 * s, 6, z, SCORIA[0]); continue
            if abs(z) < 3: v.set(5 * s, 4, z, MESH); v.set(6 * s, 4, z, M + 'barrel[facing=up]') if z in (-1, 1) else None; v.set(5 * s, 4, z, M + 'barrel[facing=up]') if z in (-1, 1) else v.set(5 * s, 4, z, AIR); continue
            v.set(6 * s, 4, z, spice[0]); v.set(5 * s, 4, z, MESH); v.set(6 * s, 5, z, slab(spice))
    # --- main deck, floor y=8
    v.fill(-10, 8, -22, 10, 8, 22, SHEET)
    for (x, y, z), st in list(v.b.items()):
        if y == 8 and st == SHEET and (x, 9, z) in v.b and v.b[x, 9, z] != AIR: v.b[x, y, z] = SCORCH[0]
    inside = lambda x, z: v.b.get((x, 9, z)) == AIR
    for z in (-11, 10):
        for x in range(-13, 14):
            for y in range(9, 14):
                if v.b.get((x, y, z)) == AIR and not (abs(x) <= 1 and y < 12): v.set(x, y, z, SCORCH[0] if abs(x) == 2 else SCORIA[0])
    # opening over the hold with rails
    v.room(-3, 8, -4, 3, 8, 4)
    for i in range(-4, 5):
        for z in (-5, 5): v.set(i, 9, z, MESH)
    for z in range(-5, 6): v.sym(4, 9, z, MESH)
    for x in range(-3, 4): v.set(x, 13, 0, IRON)
    v.mount('hoist over the hold', 0, 13, 0)
    # stairs refinery -> main deck, along the left wall
    for i in range(5):
        for x in (-6, -5):
            v.set(x, 4 + i, 18 - i, stair(CDEEP, 'north'))
            if i: v.fill(x, 4, 18 - i, x, 3 + i, 18 - i, SCORIA[0])
    v.room(-6, 8, 15, -5, 8, 18)
    for z in range(14, 20): v.set(-4, 9, z, MESH); v.set(-7, 9, z, MESH)
    for x in (-6, -5): v.set(x, 9, 19, MESH)
    v.fill(-4, 4, 14, -4, 7, 16, SCORIA[0]); v.fill(-4, 4, 17, -4, 6, 17, SCORCH[0])
    # ladder intake hall -> bridge
    for y in range(4, 9): v.set(6, y, -13, ladder('west'))
    # --- bridge
    v.station('driver', 0, 9, -21, 'black'); v.control('steering wheel', 0, 9, -22)
    v.station('chief', -4, 9, -17, 'red'); v.control('drive and intake levers', -4, 9, -18)
    # spotter's cupola on the roof, reached by the ladder on the bulkhead
    v.sculpt(hull([(-18.4, 2.0, 11, 17.0, 1.6), (-17, 3.4, 11, 18, 1.6), (-12.5, 3.4, 11, 18, 1.6), (-10.6, 2.6, 11, 17.4, 1.6)]), (-5, 14, -19, 5, 18, -10), lambda x, y, z: SCORCH if y >= 17 else SCORIA, shell=.8, inside=AIR)
    for (x, y, z), st in list(v.b.items()):
        if y in (15, 16) and -19 <= z <= -11 and abs(x) <= 5 and st != AIR and (x, y) != (0, 16): v.b[x, y, z] = TINT if x != 0 and (abs(z + 14.5) > 1 or abs(x) < 3) else SCORCH[0]
    v.room(-2, 14, -16, 2, 16, -12)
    for y in range(9, 14): v.set(2, y, -12, ladder('north'))
    v.station('spotter', 0, 14, -15, 'yellow'); v.control('signal lever, spotter control', 0, 14, -16)
    # --- lower stations
    v.station('worker, intake', -4, 4, -19, 'orange'); v.control('drum lever', -4, 4, -20)
    v.station('worker, refinery', 4, 4, 12, 'orange'); v.control('refinery valves', 4, 4, 11)
    for z in (15, 16, 18, 19): v.fill(5, 4, z, 6, 6, z, CCOP[0])
    for z in (15, 18): v.set(4, 5, z, IRON); v.set(4, 4, z, C + 'metal_girder[x=false,z=false,top=true,bottom=true]')
    v.fill(5, 4, 17, 6, 7, 17, SCORCH[0]); v.fill(5, 7, 15, 6, 7, 19, IRON)
    for z in (-19, -16): v.fill(5, 4, z, 6, 5, z + 1, IRON)
    # --- main deck furniture: crew left, workshop right, engine room at the rear
    for z in (-8, -5): v.set(-10, 9, z, M + 'brown_bed[facing=west,part=head]'); v.set(-9, 9, z, M + 'brown_bed[facing=west,part=foot]')
    v.set(-10, 9, 4, M + 'crafting_table'); v.set(-10, 9, 6, M + 'smoker[facing=east,lit=false]'); v.set(-10, 9, 7, M + 'barrel[facing=up]')
    for z in (-8, -7, 6, 7): v.set(10, 9, z, M + 'barrel[facing=west]'); v.set(10, 10, z, M + 'barrel[facing=west]')
    v.fill(3, 9, 14, 8, 10, 19, SCORIA[0]); v.fill(4, 11, 15, 7, 11, 18, CDEEP[0]); v.mount('engine', 5, 11, 16); v.mount('engine', 5, 11, 18)
    # exhaust stacks and mast
    v.sculpt(mirror(cyl('y', 8.5, 20.0, 1.6, 11, 20)), (-11, 11, 17, 11, 20, 22), lambda x, y, z: BLACK if y in (16, 19) else SCORIA)
    for y in range(14, 19): v.set(-7, y, -18, M + 'lightning_rod[facing=up]')
    for x, y, z, f in ((-5, 7, -21, 'south'), (5, 7, -21, 'south'), (-4, 6, -9, 'north'), (4, 6, -9, 'north'), (-4, 6, -7, 'south'), (4, 6, -7, 'south'), (-4, 6, 7, 'north'), (4, 6, 7, 'north'), (-4, 6, 9, 'south'), (4, 6, 9, 'south'), (-4, 6, 21, 'north'), (4, 6, 21, 'north'), (-6, 6, -15, 'east'), (6, 6, -15, 'west'), (-4, 6, -3, 'east'), (4, 6, -3, 'west'), (-4, 6, 3, 'east'), (4, 6, 3, 'west'),
                       (-6, 11, -12, 'north'), (6, 11, -12, 'north'), (-11, 10, -10, 'south'), (11, 10, -10, 'south'), (-11, 10, -1, 'east'), (11, 10, -1, 'west'), (-11, 10, 5, 'east'), (11, 10, 5, 'west'), (-3, 11, 11, 'south'), (3, 11, 11, 'south'), (-9, 10, 11, 'south'), (9, 10, 11, 'south'), (-10, 10, -12, 'north'), (10, 10, -12, 'north')): v.light(x, y, z, f)
    for x, y, z in ((0, 7, -16), (0, 7, 15), (0, 12, -18), (0, 12, -8), (0, 12, 7), (0, 12, 16), (-7, 12, 0), (7, 12, 0)): v.light(x, y, z, 'down')
    v.light(-2, 16, -12, 'north', 'red')
    # blocks closed in on all six sides are never seen and only weigh
    solid = {k for k, st in v.b.items() if st != AIR and '[' not in st and not (abs(k[0]) > 8 and k[1] < 8)}
    for x, y, z in [k for k in solid if all((k[0] + a, k[1] + b, k[2] + c) in solid for a, b, c in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)))]: v.b[x, y, z] = AIR
    v.walkway('intake hall', -3, 4, -18, 3, -10, 4); v.walkway('hold', -3, 4, -6, 3, 6, 4); v.walkway('refinery', -3, 4, 10, 2, 21, 4); v.walkway('bridge', -7, 9, -16, 1, -13); v.walkway('crew quarters', -8, 9, -3, -6, 8)
    v.walkway('workshop', 6, 9, -8, 8, 8); v.walkway('engine room', -3, 9, 12, 1, 20); v.walkway('cupola', -1, 14, -14, 1, -13)
    v.men = [(-16, 0, -20), (0, 4, 0), (-3, 9, 13)]
    v.cuts = [('cut along the middle', 'side', 'x>-1'), ('main deck from above, roof off', '20,62', 'y<12'), ('lower deck from above', '20,62', 'y<7'), ('cross-section at the hold', 'front', 'z>-1'), ('from the rear, low', '155,-12', '')]
    return v


# ---------------------------------------------------------------- sandcrawler: driver, spotter, two workers
def crawler():
    v = Ship('block_crawler', 'Spice crawler, crew of 4', 1400)
    # ribbed tank behind, rising to the rear
    cy, ra = (lambda Z: 5.4 + .12 * Z), (lambda Z: 3.6 + .25 * (np.floor(Z) % 3 == 1))
    tank = lambda X, Y, Z: np.maximum.reduce([np.hypot(X - .5, Y - cy(Z)) - ra(Z), 1 - Z, Z - 8, 2 - Y])
    v.sculpt(tank, (-5, 2, 1, 5, 11, 8), lambda x, y, z: SCORCH if z % 3 == 1 else CCOP if z in (5, 6) and y >= 6 else DRIP, shell=.8, inside=AIR)
    # faceted cabin
    v.sculpt(hull([(-4.6, 2.2, 2, 5.0, 1.6), (-3.2, 3.2, 2, 7.0, 1.6), (-1, 4.0, 2, 8.0, 1.55), (1, 4.0, 2, 8.2, 1.55)]), (-5, 2, -5, 5, 9, 0), lambda x, y, z: SCORCH if y <= 2 or z == 0 else DRIP, shell=.8, inside=AIR)
    nose(v, -3, 4, 2)
    v.fill(-2, 1, -4, 2, 1, 7, SCORCH[0]); v.fill(-3, 2, -4, 3, 2, 7, SHEET); v.sym(3, 2, -4, slab(SCORCH, 'top'))
    v.room(-2, 3, -3, 2, 5, 7); v.fill(-3, 3, -3, -3, 5, 7, DRIP[0]); v.fill(3, 3, -3, 3, 5, 7, DRIP[0])
    for z in (1, 4, 7): v.sym(3, 3, z, SCORCH[0]); v.sym(3, 4, z, SCORCH[0]); v.sym(3, 5, z, SCORCH[0])
    # round window on each side of the cabin
    for x in (3, 4):
        for y in (3, 4, 5):
            for z in (-3, -2, -1):
                if v.b.get((x, y, z), AIR) != AIR: v.sym(x, y, z, TINT if y == 4 or z == -2 else CCOP[0])
    v.sym(4, 3, 0, AIR)                            # clear of the track
    for x in range(-4, 5): v.set(x, 2, -5, AIR)    # clear of the scoop
    # rear end: doorway in the tank and steps between the tracks
    for x in (-2, 2): v.fill(x, 3, 7, x, 5, 7, SCORCH[0])
    v.room(-1, 3, 7, 1, 5, 8)
    for x in (-2, 2):
        for i in range(3): v.fill(x, max(0, 1 - i), 8 + i, x, 4 - i, 8 + i, SCORCH[0])
    ramp(v, -1, 1, 2, 8, CDEEP, SCORCH)
    # tracks
    v.sym(4, 2, 2, IRON); v.sym(4, 2, 6, IRON)
    v.pair('track', track(4, [4, 5, 5, 4], 5, 7, ((-2, 2, 1), (2, 2, 1))), [(4, 2, 2), (4, 2, 6)])
    # intake scoop, wide and flat, teeth in front, long side arms
    sc = {}
    for x in range(-6, 7):
        if x % 2 == 0: sc[x, 0, -11] = slab(BLACK)
        sc[x, 0, -10] = stair(BLACK, 'south')
        for z in (-9, -8, -7, -6, -5): sc[x, 0, z] = (SCORCH if x % 4 == 0 else CDEEP)[0]
        for z in (-7, -6, -5): sc[x, 1, z] = slab(SCORCH if x % 4 == 0 or z == -5 else DRIP)
        sc[x, 1, -8] = slab(CCOP) if abs(x) in (2, 3) else slab(CDEEP)
    for s in (-1, 1):
        for x in (7, 8):
            for z in range(-10, -2): sc[x * s, 0, z] = SCORIA[0] if x == 7 else BLACK[0]
            for z in range(-9, -3): sc[x * s, 1, z] = slab(SCORIA if x == 7 else BLACK)
    for x in (-2, 2): v.set(x, 1, -4, IRON)
    for x in (-1, 0, 1): v.set(x, 1, -4, AIR)
    v.part('intake_scoop', sc, [(-2, 1, -4), (2, 1, -4)])
    # inside
    v.station('driver', -1, 3, -2, 'black'); v.control('steering wheel', -1, 3, -3)
    v.station('spotter', 1, 3, -2, 'yellow'); v.control('signal lever', 1, 3, -3)
    v.station('worker 1', -2, 3, 2, 'orange'); v.station('worker 2', 2, 3, 2, 'orange'); v.control('scoop lever', -2, 3, 1)
    for x in (-2, 2):
        for z in (4, 5): v.set(x, 3, z, M + 'barrel[facing=up]')
    v.set(2, 3, 6, CCOP[0]); v.mount('engine', -2, 3, 6)
    v.light(-2, 5, 0, 'east'); v.light(2, 5, 0, 'west'); v.light(-2, 5, 5, 'east'); v.light(2, 5, 5, 'west')
    # mast and exhaust on the roof
    top = max(y for x, y, z in v.b if (x, z) == (2, -1) and v.b[x, y, z] != AIR)
    for i in range(1, 4): v.set(2, top + i, -1, M + 'lightning_rod[facing=up]')
    v.walkway('cabin and hold', -1, 3, -1, 1, 6)
    v.men = [(-11, 0, -6), (0, 3, 1)]
    v.cuts = [('cut along the middle', 'side', 'x>-1'), ('inside from above, roof off', '20,62', 'y<5'), ('cross-section at the workers', 'front', 'z>1'), ('rear steps', '160,12', '')]
    return v


SHIPS = {'block_thopter_transport': transport, 'block_carryall': carryall, 'block_thopter_scout': scout, 'block_thopter_assault': assault,
         'block_harvester': harvester, 'block_crawler': crawler}


def fit():
    """The carryall lowered on the harvester: every hook on its lug, no block in the place of another. Returns the errors."""
    a, h = carryall(), harvester(); err = []; full = lambda v: {k for k, st in v.b.items() if st != AIR}
    hooks = {(x, z): min(y for x2, y, z2 in full(a) if (x2, z2) == (x, z)) for x, z in HOOKS}; lugs = {(x, z): y for x, y, z in h.lugs}
    if set(hooks) != set(lugs): return [f'hooks at {sorted(hooks)}, lugs at {sorted(lugs)}']
    lift = {lugs[k] - hooks[k] for k in hooks}        # a hook ends in an upper slab, a lug in a lower one: they share one block layer
    if len(lift) > 1: return [f'hooks and lugs at different heights {lift}']
    up = lift.pop(); hit = {(x, y + up, z) for x, y, z in full(a)} & full(h) - set(h.lugs)
    if hit: err.append(f'the carryall runs into the harvester at {sorted(hit)[:6]} ({len(hit)} blocks)')
    return err


def main():
    a = argparse.ArgumentParser(); a.add_argument('-o', default='server/kubejs/data/dune/structure'); a.add_argument('--sheets'); a.add_argument('names', nargs='*'); a = a.parse_args()
    structlib.OUT = a.o; bad = 0
    for name in a.names or SHIPS:
        v = SHIPS[name](); v.b = {k: st for k, st in v.b.items() if st != AIR}; connect(v.b)
        err, f = ship_check.check(v, v.limit, v.entities)
        for what, x, y, z in v.mounts:
            if 'copper_sheet_metal' not in v.b.get((x, y, z), ''): err.append(f'mount {what}: no copper plate at {(x, y, z)}')
        if name in ('block_harvester', 'block_carryall'): err += fit()
        o = f['min']; nbt = lambda p: tuple(int(q - w) for q, w in zip(p, o))
        print(f"{name}: {'x'.join(map(str, f['size']))} (x, y, z), {f['blocks']} blocks, {f['kinds']} kinds, mass {f['mass']:.0f} kpg, {f['entities']} block entities, {f['lamps']} lamps, headroom {f['headroom']}")
        print('  parts ' + ', '.join(f'{n} {q}' for n, q in f['parts'].items()))
        for title, l in (('seats', v.stations), ('controls', v.controls), ('mounts', v.mounts)): print(f'  {title} (nbt) ' + ', '.join(f'{w} {nbt(p)}' for w, *p in l))
        for e in err: print('  ERROR', e)
        bad += bool(err)
        if err and not a.sheets: continue
        if err: structlib.OUT = a.sheets        # a ship with errors is only written next to its sheet, to look at it
        v.save(name); path = f'{structlib.OUT}/{name}.nbt'; structlib.OUT = a.o
        raw = gzip.decompress(open(path, 'rb').read()); open(path, 'wb').write(gzip.compress(raw, 9, mtime=0))   # no time stamp: same input, same file
        if a.sheets:
            import ship_render
            def cut(s): return tuple(f'{c[:2]}{int(c[2:]) - o["xyz".index(c[0])]}' for c in s.split())
            ship_render.sheet(path, f'{a.sheets}/{name}.jpg', v.title + f"   {f['size'][0]} x {f['size'][1]} x {f['size'][2]}, {f['blocks']} blocks", [nbt(m) for m in v.men], [(t, w, cut(c)) for t, w, c in v.cuts])
    sys.exit(bad > 0)


if __name__ == '__main__': main()
