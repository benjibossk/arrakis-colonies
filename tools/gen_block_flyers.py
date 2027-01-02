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
import ship_check, pilot_view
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


def skid(v, x, y, z, reach, mat, n=1):
    """Jointed leg: thigh out from the hull at (x, y, z), knee, flat pad on the ground `reach` blocks further out."""
    for i in range(1, reach + 1): v.sym(x + i, y, z, slab(mat, 'top') if i < reach else mat[0])
    for q in range(1, y): v.sym(x + reach, q, z, mat[0])
    for c in range(-n - 1, n + 1): v.sym(x + reach, 0, z + c, stair(mat, 'south') if c == -n - 1 else mat[0] if not c else slab(mat))
    v.sym(x + reach + 1, 0, z, slab(mat)); v.sym(x + reach - 1, 0, z, slab(mat))


# ---------------------------------------------------------------- ornithopters: one faceted hull, three sizes
LGLASS = M + 'light_gray_stained_glass'
RAIL = M + 'iron_bars[north=true,south=true]'
# body, roof, frame, dark
LIVERY = {'scout': (DRIP, MUD, ANDE, SCORIA), 'assault': (CDEEP, DUSK, ANDE, BLACK), 'transport': (CTUFF, DRIP, ANDE, SCORIA),
          'atreides': (OLV, CTUFF, ANDE, CDEEP), 'harkonnen': (BLACK, BLACK, DUSK, BLACK)}


def canopy(v, z1, y0, y1, zd, frame, dark, step=3):
    """Faceted glazing of a prow as in the film: pale panes from y0 up to y1 in front of z1, a middle bar, crossing frames every
    `step` blocks, a small window under it on the front edge, one dark slanted panel on each cheek (from zd back)."""
    for (x, y, z), st in list(v.b.items()):
        if z > z1 or st == AIR: continue
        edge = x == 0 and (0, y, z - 1) not in v.b
        if y0 <= y <= y1:
            bar = z == z1 or x == 0 or y == y1 and z >= z1 - 1 or (z1 - z) % step == 0
            v.b[x, y, z] = dark[0] if bar else LGLASS
        elif y == y0 - 1: v.b[x, y, z] = AMBER if edge else frame[0]
        elif y < y0 - 1 and (edge or zd <= z + (y0 - y) < zd + 3 and abs(x) > 1): v.b[x, y, z] = dark[0]


def boom(z0, z1, w, b, t, rise):
    """The long tail: one tapering beam behind the hump, a faceted club at its end."""
    L = z1 - z0; k = L - 4
    return hull([(z0, w, b, t, 1.55), (z0 + 3.5, w - .5, b - .9, t - .1 + rise * .1, 1.6), (z0 + L * .45, w * .5 + .5, b - .2 + rise * .4, t - .3 + rise * .4, 1.6), (z0 + k, 1.3, t - 2.1 + rise * .85, t - .4 + rise * .85, 1.6),
                 (z0 + k + .6, 1.75, t - 2.5 + rise * .85, t - .1 + rise * .85, 1.6), (z1 - 1, 1.75, t - 2.5 + rise, t - .1 + rise, 1.5), (z1, 1, t - 1.9 + rise, t - .6 + rise, 1.5)])


def leg(v, x, y, z, reach, front, mat, dark, shoe):
    """Thick folded leg of the film: a heavy thigh out of the hull at (x, y, z), an iron knee, a shin of two blocks, a long flat shoe."""
    for i in range(1, reach + 1):
        for c in (0, 1): v.sym(x + i, y, z + c, mat[0] if i < reach else IRON if not c else mat[0])
        if i < reach: v.sym(x + i, y + 1, z, stair(mat, 'west')) if i == 1 else None
    for q in range(1, y):
        for c in (0, 1): v.sym(x + reach, q, z + c, dark[0])
    for c in range(-front, shoe - front + 1):
        v.sym(x + reach, 0, z + c, stair(dark, 'south') if c == -front else dark[0] if c < shoe - front else stair(dark, 'north'))
        if -front < c < shoe - front: v.sym(x + reach + 1, 0, z + c, slab(mat))


def nacelle(v, x, y, z1, z2, mat, dark):
    """Round engine beside the hull: open intake in front, nozzle behind."""
    v.sculpt(mirror(cyl('z', x + .5, y + .5, 1.45, z1, z2 + 1)), (-x - 2, y - 2, z1, x + 2, y + 2, z2), lambda a, b, c: dark if c in (z1, z2) else mat, keep=True)
    for s in (-1, 1):
        for z, t in ((z1, 'front'), (z2, 'rear')): v.set(x * s, y, z, COPPER); v.mounts.append((f'engine or propeller, {t} of the pod', x * s, y, z))


def thopter(name, title, limit, f, w, h, zn, zc, zb, zt, hubs, L, reach, rise=1, house=None):
    """f: floor block, w and h: half width and height of the inside, zn: nose, zc: end of the canopy, zb: rear wall, zt: end of the tail,
    hubs: z of the two wing hubs, L: length of a blade. Seats and freight are added by the caller."""
    v = Ship(name, title, limit); body_m, roof_m, frame, dark = LIVERY[house or name.split('_')[-1]]
    W, T = w + 1.9, f + h + 2; hump = T + 1.9
    shell = union(prow(zn, f + 1.3, 1.05, .8, 1.0, W, f - .9, T, zc + 2.0),
                  hull([(zc - .5, W, f - .9, T, 1.72), (zb - 2, W, f - .9, T, 1.72), (zb + 1, W - .6, f - .6, T, 1.7)]),
                  hull([(zc - 1, W - 1.3, T - 1.5, T + .1, 1.5), (zc + 2, W - .5, T - 1.5, hump, 1.5), (zb - .5, W - .3, T - 1.5, hump, 1.5), (zb + 1, W - .6, T - 1, hump - .2, 1.55)]),
                  boom(zb + 1, zt, W - .6, T - 1.0, hump - .2, rise))
    def skin(x, y, z):
        if y < f: return dark
        if z > zb + 2: return dark if z >= zt - 4 or (z - zb) % 6 == 0 else roof_m if y >= T else body_m
        if z in (zc + 1, zb - 1): return frame
        return roof_m if y >= T else body_m
    v.sculpt(shell, (-w - 3, 0, zn - 1, w + 3, T + 5, zt + 1), skin, shell=.8, inside=AIR)
    canopy(v, zc, f + 2, T - 1, zn + 3, frame, dark)
    # inside: floor, room, and the ceiling under the hump
    v.fill(-w, f, zc - 1, w, f, zb, SHEET); v.room(-w, f + 1, zc - 1, w, f + h, zb - 1)
    for x in range(-w, w + 1):
        for z in range(zn, zc):       # the cockpit: floor and air wherever the prow is wide enough
            if all(v.b.get((x, q, z)) == AIR for q in (f + 1, f + 2)): v.set(x, f, z, SHEET)
    for z in range(zc + 1, zb): v.fill(-w, f + h + 1, z, w, f + h + 1, z, roof_m[0] if z % 3 else frame[0])
    # rear door and the long ribbed ramp under the tail
    d = min(w, 1); v.room(-d, f + 1, zb, d, f + 3, zb + 1); v.fill(-w, f + 4, zb, w, f + 4, zb, frame[0])
    tailramp(v, d, f, zb + 1, CDEEP, DEEP, dark)
    for i in range(2 * f - 2): v.sym(d + 1, (2 * f - i) // 2 + 1, zb + 1 + i, RAIL); v.sym(d + 1, (2 * f - i) // 2, zb + 1 + i, dark[0])
    for q in range(f - 1, f + 4): v.sym(d + 1, q, zb, dark[0])
    for q in range(0, f): v.sym(d + 1, q, zb + 1, dark[0])
    v.sym(d + 1, 0, zb + 2, dark[0]); v.sym(d + 1, 0, zb + 3, stair(dark, 'north')); v.sym(d + 1, 1, zb + 2, stair(dark, 'north'))
    # two round hubs on each flank at the height of the hump
    hx = w + 2; v.hub = (hx + 2, T)
    for z in hubs: hub(v, hx, hx + 1, T, z, dark); v.sym(hx, T - 1, z, dark[0])
    z1, z2 = hubs
    for z in range(z1 + 2, z2 - 1): v.sym(hx, T, z, frame[0])
    # four thin blades on each side; `wings` is what the mod draws, in the same order
    v.wings = [(hx + 1, T + 1, z1, 'front up'), (hx + 1, T - 1, z1, 'front low'), (hx + 1, T + 1, z2, 'rear up'), (hx + 1, T - 1, z2, 'rear low')]; v.blade = L
    for x, y, z, _ in v.wings: v.sym(x, y, z, IRON)      # the stubs; the blades themselves are drawn by the mod, from the numbers printed below
    v.vane, v.spar = roof_m[0], dark[0]
    # thick legs under the nose, jaws of sensors under the chin, pipes under the belly
    leg(v, w + 1, f, zc - 1, reach, 3, body_m, dark, 6)
    for z in range(zn + 2, zn + 5):
        for x in (1, 2): v.sym(x, f - 1, z, SMOKE if z == zn + 2 else dark[0])
    v.fill(0, f - 1, zn + 3, 0, f - 1, zn + 4, IRON)
    if f > 1:
        for z in range(zn + 5, zb): v.sym(1, f - 2, z, slab(dark if z % 3 else DEEP, 'top')); v.fill(-1, f - 1, z, 1, f - 1, z, dark[0])
    v.walkway('cabin', 1 - d, f + 1, zc + 1, d - 1, zb - 1, need=2)
    v.men = [(-w - reach - 4, 0, zn), (0, f + 1, zb - 2)]
    v.cuts = [('cut along the middle', 'side', 'x>-1'), ('cabin from above, roof off', '20,62', f'y<{f + 3}'), ('cross-section at the seats', 'front', f'z>{zc + 1}'), ('rear ramp', '160,12', '')]
    return v


def scout():
    v = thopter('block_thopter_scout', 'Scout ornithopter, crew of 2', 1000, 2, 1, 3, -10, -4, 3, 21, (-2, 1), 22, 3)
    v.station('pilot', 0, 3, -5, 'black'); v.control('steering wheel', 0, 3, -6)
    v.station('spotter', -1, 3, -1, 'orange'); v.control('spotter console', -1, 3, -2)
    v.set(1, 3, -2, M + 'barrel[facing=up]'); v.light(1, 5, 1, 'west'); v.light(-1, 5, 1, 'east')
    return v


def assault(house=None):
    """The plain one and the two House liveries share every block position."""
    v = thopter('block_thopter_assault' + ('_' + house if house else ''), 'Assault ornithopter' + (f' of House {house.title()}' if house else '') + ', crew of 4', 1700, 3, 2, 3, -13, -6, 4, 27, (-3, 1), 28, 4, house=house)
    v.station('pilot', 0, 4, -8, 'black'); v.control('steering wheel', 0, 4, -9)
    v.station('gunner', -2, 4, -5, 'red'); v.control('weapon trigger', -2, 4, -6)
    v.station('passenger 1', -2, 4, 0, 'gray'); v.station('passenger 2', 2, 4, 0, 'gray')
    for p in ((2, 4, -5), (2, 5, -5), (2, 4, 2)): v.set(*p, M + 'barrel[facing=up]')
    c = 'green' if house == 'atreides' else 'red'
    for z in (-3, 2): v.light(-2, 6, z, 'east', c); v.light(2, 6, z, 'west', c)
    nacelle(v, 6, 4, -4, 3, BLACK if house != 'harkonnen' else DUSK, CDEEP)
    for z in (-15, -14): v.sym(1, 2, z, M + 'lightning_rod[facing=north]')
    for z in (-13, -12): v.sym(1, 2, z, IRON)
    return v


def transport():
    v = thopter('block_thopter_transport', 'Transport ornithopter, crew of 8', 2600, 3, 3, 4, -14, -6, 7, 33, (-3, 2), 32, 4)
    v.station('pilot', -1, 4, -8, 'black'); v.station('copilot', 1, 4, -8, 'black')
    v.control('steering wheel', -1, 4, -9); v.control('throttle levers', 1, 4, -9)
    for i, z in enumerate((-4, -1, 2)):
        for s in (-1, 1): v.station(f'passenger {2 * i + (s > 0) + 1}', 3 * s, 4, z, 'green')
    for s in (-1, 1):
        for q in (4, 5): v.set(3 * s, q, 5, M + 'barrel[facing=up]')
        for z in (-3, 1, 4): v.light(3 * s, 7, z, 'west' if s > 0 else 'east')
    # the two lifting beams of a carrier: long flat casings on the flanks, blunt prongs ahead of the cabin, copper at both ends
    for s in (-1, 1):
        for z in range(-15, 13):
            y0, y1 = (3, 4) if z < -13 else (3, 5) if z < -10 or z > 10 else (3, 6)     # the prongs taper under the line of sight
            for x in range(6, 10):
                for y in range(y0, y1 + 1):
                    edge = x in (6, 9) or y in (y0, y1) or z in (-15, -14, -13, -11, -10, 11, 12)
                    m = CCOP if z in (-13, -12) and y == y1 else SCORCH if y == 3 or z in (-7, 0, 7) or z == 12 else TUFF if y < y1 else CDEEP if x in (6, 9) else DRIP
                    if not edge: v.set(s * x, y, z, AIR)
                    elif y == y1 and x == 9: v.set(s * x, y, z, stair(m, 'west' if s > 0 else 'east'))
                    elif z == -15 and y == y1: v.set(s * x, y, z, slab(m))
                    else: v.set(s * x, y, z, m[0])
        for x in (7, 8): v.set(s * x, 4, 12, BLACK[0])                                # blunt dark tail of the beam
        for z in (-4, 2, 6):                                                      # roots that tie the beam to the hull
            for y in (5, 6): v.set(5 * s, y, z, SCORCH[0])
    # claw under the belly: four jointed arms on the beams, tips turned inwards, and the winch plate between them
    for s in (-1, 1):
        for z, d in ((-3, -1), (5, 1)):
            v.set(7 * s, 2, z, IRON); v.set(7 * s, 2, z + d, SCORCH[0]); v.set(6 * s, 2, z + d, SCORCH[0]); v.set(7 * s, 1, z + d, CCOP[0])
            v.set(6 * s, 1, z + d, stair(SCORCH, 'west' if s < 0 else 'east', 'top')); v.set(5 * s, 1, z + d, slab(SCORCH))
    return v


# ---------------------------------------------------------------- carryall: two pilots, two hook operators, two passengers
HOOKS = [(x, z) for x in (-9, 9) for z in (-9, 9)]      # the harvester has its lifting lugs at the same places


CELLS = [(x, z) for x in (-5, 5) for z in (-5, 5)]      # middle of the pits in the roof where the lift balloons are folded


def carryall():
    """The squat body of the films: a square bowl with cut corners, widest at a jagged rim, a flat roof full of gear, four pits with
    the folded canvas of the lift balloons. The balloons themselves are drawn by the mod (`balloons` in the definition of the ship)."""
    v = Ship('block_carryall', 'Carryall, crew of 6', 6000, 24)
    ax, az = (lambda X: np.abs(X - .5)), (lambda Z: np.abs(Z - .5))
    reach = lambda x, z: np.maximum.reduce([x / 13.4, z / 13.4, (x + z) / 22.6])
    wide = lambda y: np.interp(y, [5, 7, 9, 10.6, 11, 12.6, 13, 14], [.77, .85, .90, .94, 1.08, 1.10, .97, .93])
    def bowl(X, Y, Z): return np.maximum.reduce([(reach(ax(X), az(Z)) - wide(Y)) * 13.4, 5 - Y, Y - 14])
    def skin(x, y, z):
        r, far = float(reach(abs(x), abs(z))), max(abs(x), abs(z)); lo = min(abs(x), abs(z))
        if y in (11, 12) and r > .85: return SCORCH if (x + z) % 5 else BLACK                     # rim
        if y <= 5: return SCORCH
        if y >= 13: return DEEP if r > .78 else TILE
        if lo in (3, 8) or abs(abs(x) - abs(z)) <= 1 and far > 8: return SCORCH                    # ribs of the facets
        return CDEEP if y <= 7 else TUFF if (x // 4 + z // 4) % 3 == 0 else CDEEP
    v.sculpt(bowl, (-16, 5, -16, 16, 13, 16), skin, shell=.95, inside=AIR)
    # cockpit: a low faceted brow in the front edge
    v.sculpt(hull([(-16, 2.6, 6.6, 9.4, 1.5), (-14, 4.4, 6.0, 10.6, 1.6), (-9, 5.4, 5.6, 11.4, 1.7)]), (-6, 5, -16, 6, 11, -9), lambda x, y, z: SCORCH if y <= 6 or z == -9 or y >= 10 else CDEEP, shell=.8, inside=AIR)
    nose(v, -12, 7, 5)
    inside = lambda x, z: abs(x) <= 10 and abs(z) <= 10 and abs(x) + abs(z) <= 16
    for x in range(-10, 11):
        for z in range(-10, 11):
            if inside(x, z): v.set(x, 6, z, SHEET); v.room(x, 7, z, x, 9, z); v.set(x, 10, z, CDEEP[0])
    v.fill(-2, 6, -13, 2, 6, -9, SHEET); v.room(-2, 7, -13, 2, 8, -10); v.room(-1, 9, -12, 1, 9, -10)
    # belly well with its rails and the hoist beam
    v.fill(-4, 5, -4, 4, 6, 4, SCORCH[0]); v.room(-3, 4, -3, 3, 6, 3)
    for i in range(-4, 5):
        for x, z in ((i, -4), (i, 4), (-4, i), (4, i)): v.set(x, 7, z, MESH)
    for i in range(-4, 5): v.set(i, 10, 0, IRON)
    v.mount('winch over the well', 0, 10, 0)
    for x in (-4, 4): v.fill(x, 7, 0, x, 9, 0, IRON)
    # stations
    v.station('pilot', -1, 7, -11, 'black'); v.station('copilot', 1, 7, -11, 'black'); v.control('steering wheel', -1, 7, -12); v.control('throttle levers', 1, 7, -12)
    v.station('hook operator, left', -6, 7, 0, 'orange'); v.station('hook operator, right', 6, 7, 0, 'orange'); v.control('winch levers, left', -5, 7, 0); v.control('winch levers, right', 5, 7, 0)
    v.station('passenger 1', -5, 7, 8, 'brown'); v.station('passenger 2', 5, 7, 8, 'brown')
    # along the left wall: crew quarters, along the right wall: stores
    for z in (-5, 5): v.set(-10, 7, z, M + 'brown_bed[facing=west,part=head]'); v.set(-9, 7, z, M + 'brown_bed[facing=west,part=foot]')
    v.set(-10, 7, 0, M + 'crafting_table'); v.set(-10, 7, 1, M + 'barrel[facing=up]'); v.set(-10, 7, -1, M + 'smoker[facing=east,lit=false]')
    for z in (-5, -4, 4, 5): v.set(10, 7, z, M + 'barrel[facing=west]'); v.set(10, 8, z, M + 'barrel[facing=west]')
    for x, z, f in ((-10, -3, 'east'), (-10, 3, 'east'), (10, -2, 'west'), (10, 2, 'west'), (-8, -8, 'east'), (8, -8, 'west'), (-8, 8, 'east'), (8, 8, 'west'), (-3, -10, 'east'), (3, -10, 'west'), (-3, 9, 'north'), (3, 9, 'north')): v.light(x, 9, z, f)
    # rear ramp through the belly, between cheeks
    for i in range(7):
        z, y = 9 + i, 7 - i
        v.room(-1, y, z, 1, y + 2, z)
        for x in (-2, 2): v.fill(x, max(0, y - 2), z, x, min(9, y + 2) if i < 6 else 0, z, SCORCH[0])
    ramp(v, -1, 1, 6, 9, CDEEP, SCORCH)
    v.walkway('cockpit', -1, 7, -10, 1, -6); v.walkway('hall, left', -8, 7, -6, -7, 6); v.walkway('hall, right', 7, 7, -6, 8, 6); v.walkway('head of the ramp', -1, 7, 5, 1, 8)
    # engine pods in the sides of the rim
    v.sculpt(mirror(cyl('z', 12.9, 9.2, 2.0, -7, 8)), (-16, 7, -7, 16, 12, 7), lambda x, y, z: BLACK if z in (-7, -3, 3, 7) else CTUFF, keep=True)
    for s in (-1, 1):
        for z, w in ((-7, 'front'), (7, 'rear')): v.mount(f'engine or propeller, {w}', 13 * s, 8, z); v.mount(f'engine or propeller, {w}', 13 * s, 9, z)
    # jagged rim: blunt prongs that stick out, short spikes that hang below
    for x, z, f in [(s * x, t * z, 'north' if t < 0 else 'south') for s in (-1, 1) for t in (-1, 1) for x, z in ((6, 15), (8, 15), (13, 11))]:
        v.set(x, 12, z, stair(BLACK, 'south' if f == 'north' else 'north')); v.set(x, 11, z, BLACK[0]); v.set(x, 10, z, M + 'polished_blackstone_wall'); v.set(x, 9, z, M + 'polished_blackstone_wall' if abs(x) != 8 else BARS)
    # four hooks under the belly, on winch plates
    for x, z in HOOKS:
        for a, b in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)): v.set(x + a, 5, z + b, SCORCH[0])
        v.mount('hook winch', x, 5, z); v.set(x, 6, z, SHEET)
        claw = {(x, 4, z): IRON, (x, 3, z): C + 'metal_girder[x=false,z=false,top=true,bottom=true]', (x, 2, z): IRON, (x - 1, 2, z): stair(BLACK, 'east'), (x + 1, 2, z): stair(BLACK, 'west'), (x, 1, z): slab(BLACK, 'top')}
        v.part(f"hook_{'front' if z < 0 else 'rear'}_{'left' if x < 0 else 'right'}", claw, [(x, 5, z)])
    # legs: oblique struts, flat feet
    for x, z in ((10, 5), (10, -5)):
        for y in range(6, 0, -1):
            xx = x + (6 - y) // 2; v.sym(xx, y, z, SCORCH[0]); v.sym(xx + 1, y, z, stair(SCORCH, 'west', 'top') if y % 2 else stair(SCORCH, 'west'))
        for a in range(-1, 3):
            for b in range(-1, 2): v.sym(x + 2 + a, 0, z + b, SCORCH[0] if (a in (0, 1) and b == 0) else slab(SCORCH))
    # roof: four pits with the folded canvas, dark frames, pipes and vents between them
    for cx, cz in CELLS:
        v.fill(cx - 3, 11, cz - 3, cx + 3, 13, cz + 3, SCORCH[0]); v.room(cx - 2, 11, cz - 2, cx + 2, 13, cz + 2)
        for a in range(-2, 3):
            for b in range(-2, 3):
                v.set(cx + a, 11, cz + b, 'aeronautics:brown_envelope')
                if max(abs(a), abs(b)) <= 1: v.set(cx + a, 12, cz + b, 'aeronautics:light_gray_envelope' if a == 0 else 'aeronautics:brown_envelope')
        for a in (-3, 3):
            for b in (-3, 3): v.set(cx + a, 14, cz + b, slab(BLACK))
        v.mount('burner under a folded lift balloon', cx, 10, cz)
    for i in range(-9, 10):
        if abs(i) > 1: v.set(0, 14, i, M + 'polished_blackstone_wall' if i % 4 == 0 else slab(SCORCH)); v.set(i, 14, 0, slab(DEEP) if i % 3 else IRON)
    v.fill(-1, 14, -1, 1, 14, 1, IRON); v.set(0, 15, 0, BARS)
    for x, z, w, d, h in ((-12, -5, 1, 2, 2), (-12, 3, 1, 1, 1), (11, -8, 1, 1, 1), (11, 1, 1, 3, 2), (-8, -11, 2, 1, 1), (3, -12, 2, 1, 2), (-4, 11, 1, 1, 2), (6, 11, 3, 1, 1)):    # casings on the edge of the roof
        v.fill(x, 13, z, x + w, 13 + h, z + d, DEEP[0]); v.fill(x, 13 + h, z, x + w, 13 + h, z + d, slab(BLACK))
    for x, z in ((-10, 0), (10, 0), (0, -11), (0, 11)): v.set(x, 14, z, trap('north')); v.set(x, 13, z, DEEP[0])
    v.men = [(-6, 0, -18), (0, 7, -7), (8, 7, 0)]
    v.cuts = [('cut along the middle', 'side', 'x>-1'), ('deck from above, roof off', '20,62', 'y<9'), ('cross-section at the well', 'front', 'z>-1'), ('from the rear, low', '155,-12', '')]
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


def sand_plate(x, y, z, seed=0):
    """Plates of worn sand grey, five blocks long and three high, each of one stone."""
    n = (((z + 2 * (y // 3)) // 5 * 73856093) ^ (y // 3 * 19349663) ^ ((x > 0) * 83492791) ^ ((x // 6) * 2654435) ^ seed) >> 3
    return (CTUFF, LIME, OLV, CTUFF, LIME, CTUFF)[n % 6]


def harvester():
    v = Ship('block_harvester', 'Spice harvester, crew of 5', 9000, 40)
    ax = lambda X: np.abs(X - .5)
    # lower hull between the tracks, wide slab on top of it with a sloped front
    low = lambda X, Y, Z: np.maximum.reduce([ax(X) - 7.5, 3 - Y, Y - 8, -22 - Z, Z - 23])
    v.sculpt(low, (-8, 3, -23, 8, 8, 23), lambda x, y, z: SCORCH if y <= 3 or z % 6 == 0 else CDEEP, shell=.9, inside=AIR)
    # one flat slab over the tracks: straight sides, bevelled edges, a wide straight bow cut back at its corners and below
    def dome(X, Y, Z):
        x = ax(X)
        return np.maximum.reduce([x - 13.5, Y - 14.0, 4.5 - Y, Z - 26.0, -27.0 - Z, x + Y - 26.3, (x - 13.5) + (8.0 - Y) * .5, (x - 13.5) * .7 + (-27.0 - Z) * .7 + 3.2,
                                  (-27.0 - Z) + (11.5 - Y) * .8, (-27.0 - Z) + (Y - 14.0) + 1.3, (Z - 26.0) + (Y - 14.0) + 1.3, (x - 13.5) * .7 + (Z - 26.0) * .7 + 2.0])
    def skin(x, y, z):
        if y == 8: return SCORCH
        if z in (-21, -11, 0, 11, 21) and abs(x) > 9: return SCORCH                       # frames down the flank
        if y == 13 and abs(x) > 12: return SCORCH if z % 5 == 0 else LIME
        return sand_plate(x, y, z)
    v.sculpt(lambda X, Y, Z: np.maximum(dome(X, Y, Z), 8 - Y), (-14, 8, -28, 14, 15, 27), skin, shell=.95, inside=AIR)
    v.sculpt(lambda X, Y, Z: np.maximum.reduce([dome(X, Y, Z), -(dome(X, Y, Z) + 1.1), 4 - Y, Y - 8, 21 - Z]), (-14, 4, 20, 14, 7, 27), skin)
    for (x, y, z) in [k for k in v.b if k[1] < 8 and k[2] > 21 and abs(k[0]) <= 4 and k[2] > 23]: del v.b[x, y, z]       # the way to the ramp
    # flank: long recessed bays between the frames, half of them barred
    for s in (-1, 1):
        for z0 in (-19, -9, 2, 13):
            for z in range(z0, z0 + 7):
                for y in (10, 11): v.set(13 * s, y, z, SCORIA[0] if (z + y) % 3 else BLACK[0])
                v.set(13 * s, 12, z, CTUFF[0])
    # bow: the glazed bridge in the middle, a barred bay to each side, ribs at the corners
    for x in range(-10, 11):
        for y in (10, 11, 12):
            z = min((q for q in range(-28, -20) if v.b.get((x, y, q), AIR) != AIR), default=None)
            if z is None: continue
            rib = abs(x) in (5, 10)
            v.set(x, y, z, SCORCH[0] if rib else TINT if abs(x) < 5 and y < 12 else CTUFF[0] if y == 12 else SCORIA[0] if (x + y) % 2 else BLACK[0])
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
    # flat back: plates half a block proud of the deck with seams between them, hatches, and conduits along the spine
    for x in range(-11, 12):
        for z in range(-24, 24):
            if (x, 14, z) in v.b or v.b.get((x, 13, z), AIR) == AIR or abs(x) in (4, 8) or z % 6 == 0 or ((abs(x) // 4) * 5 + (z // 6) * 3 + (x > 0)) % 4 == 0: continue
            v.set(x, 14, z, slab(sand_plate(x, 20 + abs(x) // 4 * 3, z)))
    for x, z in ((-6, -21), (6, -8), (-10, -3), (6, 9), (-6, 15), (2, 20), (10, 16)):
        for a in (-1, 0, 1):
            for c in (-1, 0, 1): v.set(x + a, 14, z + c, IRON if not a and not c else slab(SCORCH))
    for x, z0, z1 in ((-9, -22, -12), (9, -19, -11), (-3, 10, 22), (10, 2, 11), (-10, 4, 20)):
        for z in range(z0, z1 + 1): v.set(x, 14, z, M + 'polished_basalt[axis=z]' if z not in (z0, z1) else IRON)
    for x, y, z in [k for k in v.b if k[1] == 14 and (abs(k[0]) >= 11 and 3 <= abs(k[2]) <= 6 or abs(k[0]) <= 2 and 13 <= k[2] <= 16)]: del v.b[x, y, z]      # the arms of the carryall rest there
    for x in (-9, -5, 5, 9):                                                            # working lights under the edge of the bow
        z = min((q for q in range(-29, -15) if v.b.get((x, 13, q), AIR) != AIR), default=None)
        if z is not None: v.set(x, 13, z, M + 'shroomlight')
    for x, z in HOOKS:
        v.set(x, 14, z, IRON); v.set(x, 15, z, slab(SCORCH))
        for a, f in ((1, 'west'), (-1, 'east')): v.set(x + a, 14, z, stair(SCORCH, f))
        v.lugs = getattr(v, 'lugs', []) + [(x, 15, z)]
    # tracks
    prof = [7, 8, 8, 7, 6, 5, 4]
    for n, zc in (('front', -13), ('rear', 13)):
        for dz in (-3, 3): v.sym(8, 3, zc + dz, IRON)
        unit = {k: st for k, st in track(zc, prof, 9, 13, ((-4, 3, 2), (0, 3, 0), (4, 3, 2))).items() if k[0] > 9 or st != CDEEP[0]} | {(9, 3, zc + d): IRON for d in (-3, -2, -1, 1, 2, 3)}
        # links that read from afar: every other one of the belt is bare iron with a cleat standing out, pale road wheels
        for (x, y, z), st in list(unit.items()):
            if x != 13: continue
            if st == CDEEP[0]: unit[x, y, z] = CTUFF[0]
            elif st in (BLACK[0], SCORCH[0]) and (z + y) % 2 == 0:
                unit[x, y, z] = IRON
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
    v.sculpt(hull([(-18.4, 2.0, 11, 17.0, 1.6), (-17, 3.4, 11, 18, 1.6), (-12.5, 3.4, 11, 18, 1.6), (-10.6, 2.6, 11, 17.4, 1.6)]), (-5, 14, -19, 5, 18, -10), lambda x, y, z: SCORCH if y >= 17 else CTUFF, shell=.8, inside=AIR)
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
    v.sculpt(mirror(cyl('y', 8.5, 20.0, 1.6, 11, 16)), (-11, 11, 17, 11, 16, 22), lambda x, y, z: BLACK if y == 15 else SCORIA)
    for y in range(14, 17): v.set(-7, y, -18, M + 'lightning_rod[facing=up]')
    for x, y, z, f in ((-5, 7, -21, 'south'), (5, 7, -21, 'south'), (-4, 6, -9, 'north'), (4, 6, -9, 'north'), (-4, 6, -7, 'south'), (4, 6, -7, 'south'), (-4, 6, 7, 'north'), (4, 6, 7, 'north'), (-4, 6, 9, 'south'), (4, 6, 9, 'south'), (-4, 6, 21, 'north'), (4, 6, 21, 'north'), (-6, 6, -15, 'east'), (6, 6, -15, 'west'), (-4, 6, -3, 'east'), (4, 6, -3, 'west'), (-4, 6, 3, 'east'), (4, 6, 3, 'west'),
                       (-6, 11, -12, 'north'), (6, 11, -12, 'north'), (-11, 10, -10, 'south'), (11, 10, -10, 'south'), (-12, 10, -1, 'east'), (12, 10, -1, 'west'), (-12, 10, 5, 'east'), (12, 10, 5, 'west'), (-3, 11, 11, 'south'), (3, 11, 11, 'south'), (-9, 10, 11, 'south'), (9, 10, 11, 'south'), (-10, 10, -12, 'north'), (10, 10, -12, 'north')): v.light(x, y, z, f)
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
    v = Ship('block_crawler', 'Spice crawler, crew of 4', 2400)
    ax = lambda X: np.abs(X - .5)
    # low frame that carries the cabin, the tank and the crew's hold
    v.sculpt(lambda X, Y, Z: np.maximum.reduce([ax(X) - 3.5, 1 - Y, Y - 6.5, -3.5 - Z, Z - 14]), (-4, 1, -4, 4, 6, 14), lambda x, y, z: SCORCH if y <= 2 or z % 5 == 0 else CDEEP, shell=.9, inside=AIR)
    # the tank: one long smooth drum lying over the frame, tilted up to the rear, collar of ribs at its neck, copper on its back
    cy = lambda Z: 9.3 + .09 * (Z - 2)
    def tank(X, Y, Z):
        r = 4.55 + .35 * ((Z > 1) & (Z < 5) & (np.floor(Z) % 2 == 0)) - 1.6 * np.clip((1.5 - Z) / 2, 0, 1)
        return np.maximum.reduce([np.hypot(X - .5, Y - cy(Z)) - r, -.5 - Z, Z - 17, (np.hypot(X - .5, Y - cy(Z)) - r + Z - 17) * .7 + .8])
    def coat(x, y, z):
        if z <= 0: return SCORCH
        if z < 5: return SCORIA if z % 2 == 0 else SCORCH
        if z in (9, 15): return OLV
        if y > 11 and abs(x) <= 2 and 6 <= z <= 13: return SCORCH if abs(x) <= 1 and z in (8, 10, 11) else CCOP
        return LIME if (z // 3 + (y > 9)) % 3 else CTUFF
    v.sculpt(tank, (-6, 4, -1, 6, 16, 17), coat, shell=.85, inside=AIR)
    for s in (-1, 1):
        for z in (11, 12): v.set(5 * s, 9, z, CCOP[0])                                       # valve plates on the flank
    # small cabin in front of the tank, one glazed front raked back
    v.sculpt(hull([(-5.4, 2.4, 2, 5.6, 2.6), (-4.0, 3.3, 2, 7.2, 2.6), (-2, 3.5, 2, 8.4, 2.6), (1, 3.5, 2, 8.6, 2.6)]), (-4, 2, -6, 4, 9, 0), lambda x, y, z: SCORCH if y <= 2 or z == 0 else LIME if y > 6 or z > -2 else CTUFF, shell=.85, inside=AIR)
    for (x, y, z), st in list(v.b.items()):
        if z <= -4 and 4 <= y <= 6 and abs(x) <= 2 and st != AIR: v.b[x, y, z] = TINT
    v.fill(-2, 1, -4, 2, 1, 13, SCORCH[0]); v.fill(-3, 2, -4, 3, 2, 13, SHEET)
    v.room(-2, 3, -3, 2, 6, -1); v.room(-2, 3, 0, 2, 5, 13)
    for x in (-3, 3):
        for y in (3, 4, 5):
            for z in range(-3, 14): v.b[x, y, z] = SCORCH[0] if z % 5 == 0 else TINT if z in (-3, -2) and y > 3 else CDEEP[0] if z > 0 else CTUFF[0]
    for x in range(-2, 3):
        for z in range(0, 14): v.b[x, 6, z] = CDEEP[0]
    for x in range(-4, 5): v.set(x, 2, -6, AIR); v.set(x, 2, -5, AIR)    # clear of the scoop
    # rear end: doorway in the frame and steps between the tracks
    for x in (-2, 2): v.fill(x, 3, 13, x, 5, 13, SCORCH[0])
    v.fill(-2, 6, 13, 2, 6, 13, SCORCH[0]); v.room(-1, 3, 13, 1, 5, 14)
    for x in (-2, 2):
        for i in range(3): v.fill(x, max(0, 1 - i), 14 + i, x, 4 - i, 14 + i, SCORCH[0])
    for y in (3, 4, 5): v.sym(3, y, 14, AIR)
    ramp(v, -1, 1, 2, 14, CDEEP, SCORCH)
    # two long casings, bevelled at both ends, over a belt that shows at the foot; a band of copper plates at the front
    unit = {}
    for y, (z0, z1) in enumerate(((0, 15), (-1, 16), (-2, 17), (-2, 17), (-1, 15), (1, 12))):
        for z in range(z0, z1 + 1):
            for x in range(5, 10):
                if y == 5 and x == 9: continue
                if y == 5: unit[x, y, z] = slab(CTUFF if x in (5, 8) else OLV); continue
                edge = x in (5, 9) or y in (0, 4) or z in (z0, z1) or y == 3 and z > 14
                if not edge: continue
                if y == 0: unit[x, y, z] = BLACK[0] if z % 2 else IRON
                elif y == 1: unit[x, y, z] = BLACK[0] if z % 2 else SCORCH[0]
                else: unit[x, y, z] = CCOP[0] if 2 <= z <= 5 and z != 4 else SCORCH[0] if z == 11 or x == 9 and y == 3 and z in (7, 8, 9) else CTUFF[0] if y == 2 else LIME[0]
    v.sym(4, 2, 3, IRON); v.sym(4, 2, 11, IRON)
    v.pair('track', unit, [(4, 2, 3), (4, 2, 11)])
    # intake scoop, wide and flat, teeth in front, long side arms
    sc = {}
    for x in range(-6, 7):
        if x % 2 == 0: sc[x, 0, -12] = slab(BLACK)
        sc[x, 0, -11] = stair(BLACK, 'south')
        for z in range(-10, -5): sc[x, 0, z] = (SCORCH if x % 4 == 0 else CDEEP)[0]
        for z in (-8, -7, -6): sc[x, 1, z] = slab(SCORCH if x % 4 == 0 or z == -6 else CTUFF)
        sc[x, 1, -9] = slab(CCOP) if abs(x) in (2, 3) else slab(CDEEP)
    for s in (-1, 1):
        for x in (7, 8):
            for z in range(-11, -4): sc[x * s, 0, z] = CTUFF[0] if x == 7 else BLACK[0]
            for z in range(-10, -5): sc[x * s, 1, z] = slab(CTUFF if x == 7 else BLACK)
    for x in (-2, 2): sc[x, 0, -5] = IRON; v.set(x, 1, -5, IRON)
    for x in (-1, 0, 1): v.set(x, 1, -4, AIR)
    v.part('intake_scoop', sc, [(-2, 1, -5), (2, 1, -5)])
    # inside
    v.station('driver', -1, 3, -2, 'black'); v.control('steering wheel', -1, 3, -3)
    v.station('spotter', 1, 3, -2, 'yellow'); v.control('signal lever', 1, 3, -3)
    v.station('worker 1', -2, 3, 3, 'orange'); v.station('worker 2', 2, 3, 3, 'orange'); v.control('scoop lever', -2, 3, 2)
    for x in (-2, 2):
        for z in (7, 8, 9): v.set(x, 3, z, M + 'barrel[facing=up]')
    v.set(2, 3, 11, CCOP[0]); v.mount('engine', -2, 3, 11)
    for z in (1, 6, 11): v.light(-2, 5, z, 'east'); v.light(2, 5, z, 'west')
    # mast and searchlight on the cabin
    top = max(y for x, y, z in v.b if (x, z) == (2, -2) and v.b[x, y, z] != AIR)
    for i in range(1, 4): v.set(2, top + i, -2, M + 'lightning_rod[facing=up]')
    v.set(-1, top + 1, -2, slab(SCORCH)); v.set(0, top + 1, -2, slab(SCORCH))
    v.walkway('cabin and hold', -1, 3, -1, 1, 12)
    v.men = [(-12, 0, -6), (0, 3, 1)]
    v.cuts = [('cut along the middle', 'side', 'x>-1'), ('inside from above, roof off', '20,62', 'y<5'), ('cross-section at the workers', 'front', 'z>2'), ('rear steps', '160,12', '')]
    return v


SHIPS = {'block_thopter_transport': transport, 'block_carryall': carryall, 'block_thopter_scout': scout, 'block_thopter_assault': assault,
         'block_thopter_assault_atreides': lambda: assault('atreides'), 'block_thopter_assault_harkonnen': lambda: assault('harkonnen'),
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
        v = SHIPS[name](); v.b = {k: st for k, st in v.b.items() if st != AIR}
        opened = pilot_view.open_view(v.b, [p for w, *p in v.stations if w in ('pilot', 'copilot', 'driver')], TINT); connect(v.b)
        err, f = ship_check.check(v, v.limit, v.entities)
        for what, x, y, z in v.mounts:
            if 'copper_sheet_metal' not in v.b.get((x, y, z), ''): err.append(f'mount {what}: no copper plate at {(x, y, z)}')
        if name in ('block_harvester', 'block_carryall'): err += fit()
        o = f['min']; nbt = lambda p: tuple(int(q - w) for q, w in zip(p, o))
        print(f"{name}: {'x'.join(map(str, f['size']))} (x, y, z), {f['blocks']} blocks, {f['kinds']} kinds, mass {f['mass']:.0f} kpg, {f['entities']} block entities, {f['lamps']} lamps, headroom {f['headroom']}")
        print('  parts ' + ', '.join(f'{n} {q}' for n, q in f['parts'].items()))
        if opened: print(f'  {len(opened)} blocks in front of the pilot turned into glass')
        for title, l in (('seats', v.stations), ('controls', v.controls), ('mounts', v.mounts)): print(f'  {title} (nbt) ' + ', '.join(f'{w} {nbt(p)}' for w, *p in l))
        if hasattr(v, 'wings'):      # what goes in the definition of the ship, in the axes of the structure
            print(f"  wings axis {.5 - o[0]}, length {v.blade}, vane {v.vane}, spar {v.spar}, roots " + ', '.join(f'{w} [{x + 1.1 - o[0]:.1f}, {y + .5 - o[1]}, {z + .5 - o[2]}]' for x, y, z, w in v.wings))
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
