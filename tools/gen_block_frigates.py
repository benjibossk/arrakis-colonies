"""Block-built ships with real interiors, made to be assembled later with Create Aeronautics / Sable:
block_shuttle, block_frigate_{atreides,harkonnen,corrino,smugglers}, block_troop_transport, block_heighliner.
The parked scenery ships of gen_ships.py are another set and stay as they are.
Axes: x = 0 is the middle, the bow points to -z (north), the ground is under y = 0. Decks are named by the height F of
their floor block; two main decks are 4 apart, which leaves 3 blocks of headroom.
A station is a seat with a free cell in front of it and a brass casing under that cell: the controls go there.
Every ship is checked before it is written (see `check`); any fault stops the script with an error.
Block ids are compared with the jars when DUNE_CLIENT_DIR is set (client folder, only read).
Usage: python tools/gen_block_frigates.py [output directory] [--only name,name] [--plan F] [--json file]"""
import sys, os, re, io, json, glob, gzip, zipfile, zlib, collections, structlib, pilot_view
import numpy as np
from voxkit import *
M = 'minecraft:'; C = 'create:'; D = 'createdeco:'
SPOT = 'create:brass_casing'          # floor under a free cell kept for the Aeronautics controls
TUFF = fam(M + 'polished_tuff'); LIME = fam(C + 'polished_cut_limestone'); LBRICK = fam(C + 'cut_limestone_bricks'); CTUFF = fam(C + 'polished_cut_tuff'); TBRICK = fam(C + 'cut_tuff_bricks')
DARK = fam(M + 'polished_deepslate'); TILE = fam(M + 'deepslate_tiles'); DBRICK = fam(M + 'deepslate_bricks'); BLACK = fam(M + 'polished_blackstone'); BBRICK = fam(M + 'polished_blackstone_bricks')
RED = fam(M + 'red_nether_bricks'); AND = fam(M + 'polished_andesite'); STONE = fam(M + 'smooth_stone', M + 'stone_stairs', M + 'smooth_stone_slab'); SCORIA = fam(C + 'polished_cut_scoria')
QUARTZ = fam(M + 'smooth_quartz'); COPPER = fam(M + 'waxed_cut_copper'); XCOPPER = fam(M + 'waxed_exposed_cut_copper'); GREEN = fam(M + 'waxed_weathered_cut_copper')
OLV = fam(C + 'cut_tuff'); OCH = fam(C + 'polished_cut_ochrum'); DRIP = fam(C + 'polished_cut_dripstone'); SAND = fam(M + 'smooth_sandstone'); MUD = fam(M + 'mud_bricks')
OLIVE = (M + 'green_terracotta',) * 3
IRON = C + 'industrial_iron_block'
FAMS = {k: i for fm in list(globals().values()) if isinstance(fm, tuple) and len(fm) == 3 and all(isinstance(k, str) for k in fm) for i, k in reversed(list(enumerate(fm)))}
def seat(c): return f'create:{c}_seat'
def st(f, d, half='bottom'): return f'{f[1]}[facing={d},half={half}]'
def slab(f, t='bottom'): return f'{f[2]}[type={t}]'


# ---------- volumes ----------
def ell(cx, cy, cz, rx, ry, rz):
    """Ellipsoid with a distance that stays right on long shapes (keeps the shell thin at the tips)."""
    def f(X, Y, Z):
        x, y, z = X - cx, Y - cy, Z - cz
        a = np.sqrt((x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2) + 1e-6; b = np.sqrt((x / rx ** 2) ** 2 + (y / ry ** 2) ** 2 + (z / rz ** 2) ** 2) + 1e-6
        return a * (a - 1) / b
    return f
def tube(axis, c1, c2, r1, r2, lo, hi):
    """Elliptic cylinder; same axes as `cyl`."""
    def f(X, Y, Z):
        p = {'x': (Y, Z, X), 'y': (X, Z, Y), 'z': (X, Y, Z)}[axis]; u, v = p[0] - c1, p[1] - c2
        a = np.sqrt((u / r1) ** 2 + (v / r2) ** 2) + 1e-6; b = np.sqrt((u / r1 ** 2) ** 2 + (v / r2 ** 2) ** 2) + 1e-6
        return np.maximum.reduce([a * (a - 1) / b, lo - p[2], p[2] - hi])
    return f
def capsule(axis, c1, c2, r, lo, hi):
    def f(X, Y, Z):
        p = {'x': (Y, Z, X), 'y': (X, Z, Y), 'z': (X, Y, Z)}[axis]; t = p[2] - np.clip(p[2], lo, hi)
        return np.sqrt((p[0] - c1) ** 2 + (p[1] - c2) ** 2 + t ** 2) - r
    return f
def grow(f, d): return lambda X, Y, Z: f(X, Y, Z) - d
def every(axis, step, phase, half):
    """Slices of thickness 2 * half every `step` blocks: raised ribs with inter(grow(hull, d), every(...))."""
    return lambda X, Y, Z: np.abs(({'x': X, 'y': Y, 'z': Z}[axis] - phase + step / 2) % step - step / 2) - half


DIRS6 = ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))
class Ship(V):
    def __init__(s, name, decks, maxblocks=9000):
        super().__init__(); s.name, s.decks, s.maxblocks = name, decks, maxblocks; s.stations = []; s.low = []; s.open = []; s.panes = []; s.rooms = []; s.lamps = []; s.showy = False
    # ---- hull and decks ----
    def isair(s, x, y, z): return s.b.get((x, y, z)) == AIR
    def air(s, x1, x2, y1, y2, z1, z2):
        return [(x, y, z) for x in range(x1, x2 + 1) for y in range(y1, y2 + 1) for z in range(z1, z2 + 1) if s.b.get((x, y, z)) == AIR]
    def deck(s, F, mat, lining, zone=(-99, 99, -99, 99), h=3):
        """Floor where the hull leaves h clear blocks; the low edges are closed by a straight inner wall."""
        x1, x2, z1, z2 = zone; col = {(x, z) for (x, y, z), t in s.b.items() if y == F + 1 and t == AIR and x1 <= x <= x2 and z1 <= z <= z2}
        ok = {(x, z) for x, z in col if all(s.isair(x, F + i, z) for i in range(1, h + 1))}
        near = {(x + a, z + b) for x, z in ok for a in (-1, 0, 1) for b in (-1, 0, 1)}
        for x, z in ok | (near & col):
            if s.b.get((x, F, z), AIR) == AIR: s.set(x, F, z, mat(x, z) if callable(mat) else mat)
        for x, z in (near & col) - ok:
            for i in range(1, h + 1):
                if s.isair(x, F + i, z): s.set(x, F + i, z, lining)
        for x, z in near - col:                                          # the skin itself is the wall; no pocket under it
            if s.b.get((x, F, z)) == AIR: s.set(x, F, z, lining)
    def wallz(s, z, F, mat, doors=((0, 1),), h=3, x1=-99, x2=99):
        for (x, y, zz), t in list(s.b.items()):
            if zz == z and F < y <= F + h and t == AIR and x1 <= x <= x2 and not any(abs(x - c) <= w for c, w in doors): s.set(x, y, z, mat)
    def wallx(s, x, F, mat, z1, z2, doors=(), h=3):
        for z in range(z1, z2 + 1):
            for y in range(F + 1, F + h + 1):
                if s.isair(x, y, z) and not any(abs(z - c) <= w for c, w in doors): s.set(x, y, z, mat)
    # ---- openings ----
    def bore(s, x, y, z, d, glass, depth=4, back=AIR):
        """From outside, goes in direction d to the skin and replaces it by glass; opens what is behind up to the room."""
        v = DIRS[d]
        for _ in range(60):
            if s.b.get((x, y, z)) is not None: break
            x, y, z = x + v[0], y + v[1], z + v[2]
        else: return False
        run = []
        while s.b.get((x, y, z)) not in (None, AIR): run.append((x, y, z)); x, y, z = x + v[0], y + v[1], z + v[2]
        if s.b.get((x, y, z)) is None or not run or len(run) > depth: return False
        for i, c in enumerate(run): s.set(*c, glass if i == 0 else back)
        s.panes += [(c, glass) for c in run]; return True
    def glaze(s):
        """Cells opened behind a window that still touch the sky take a pane too."""
        for (x, y, z), glass in s.panes:
            if s.b.get((x, y, z)) == AIR and any((x + a, y + b, z + c) not in s.b for a, b, c in DIRS6): s.set(x, y, z, glass)
    def side_windows(s, y, zs, glass, depth=4):
        for z in zs: s.bore(60, y, z, 'west', glass, depth); s.bore(-60, y, z, 'east', glass, depth)
    # ---- ways up and down ----
    def flight(s, x, F, z, d, w, fm, rail=None, rise=4):
        """Inner stairs of half-width w from deck F to deck F + rise, first step at (x, z), climbing towards d."""
        v = DIRS[d]; p = (abs(v[2]), abs(v[0]))
        at = lambda i, k: (x + v[0] * i + p[0] * k, z + v[2] * i + p[1] * k)
        for i in range(rise):
            for k in range(-w, w + 1):
                a, c = at(i, k)
                for y in range(F + 2 + i, F + rise + 4):
                    if (y <= F + rise or s.b.get((a, y, c)) != AIR) and (y <= F + rise): s.set(a, y, c, AIR)
                s.set(a, F + 1 + i, c, st(fm, d))
                if i: s.set(a, F + i, c, st(fm, OPP[d], 'top'))
        if rail:
            for i in range(1, rise - 1):                                  # long flights: a screen down each side, hand high
                for k in (-w - 1, w + 1):
                    a, c = at(i, k)
                    for y in range(F + 1, F + min(i + 3, rise)):
                        if rise > 4 and s.isair(a, y, c): s.set(a, y, c, rail)
            for i in range(-1, rise):
                for k in ((-w - 1, w + 1) if i >= 0 else range(-w - 1, w + 2)):
                    a, c = at(i, k)
                    if s.isair(a, F + rise + 1, c): s.set(a, F + rise + 1, c, rail)
    def ramp(s, x, F, z, d, w, fm, cheek, rail, clear=3):
        """Way in from the ground: the first step is level with deck F at (x, z), going down towards d."""
        v = DIRS[d]; p = (abs(v[2]), abs(v[0]))
        at = lambda i, k: (x + v[0] * i + p[0] * k, z + v[2] * i + p[1] * k)
        for i in range(F + 1):
            for k in range(-w, w + 1):
                a, c = at(i, k)
                for y in range(F - i + 1, F + clear + 1):
                    if (a, y, c) in s.b: s.set(a, y, c, AIR)
                s.set(a, F - i, c, st(fm, OPP[d]))
                if F - i - 1 >= 0: s.set(a, F - i - 1, c, st(fm, d, 'top'))
            for k in (-w - 1, w + 1):
                a, c = at(i, k)
                if s.b.get((a, F - i, c), AIR) == AIR: s.set(a, F - i, c, cheek)
                if i < F and s.b.get((a, F - i - 1, c), AIR) == AIR: s.set(a, F - i - 1, c, cheek)
                if i < F - 0 and s.b.get((a, F - i + 1, c), AIR) == AIR: s.set(a, F - i + 1, c, rail)
    def ladder(s, x, y1, y2, z, facing, back=None):
        v = DIRS[OPP[facing]]
        for y in range(y1, y2 + 1):
            s.set(x, y, z, f'{M}ladder[facing={facing}]')
            if back and s.b.get((x + v[0], y, z + v[2]), AIR) == AIR: s.set(x + v[0], y, z + v[2], back)
    def leg(s, x, z, fm, core, r=1, top=30, sym=True):
        """Straight landing leg: wide foot, shin up to the first hull block."""
        for sx in ({x, -x} if sym else {x}):
            for a in range(-r, r + 1):
                for b in range(-r, r + 1):
                    if abs(a) == r and abs(b) == r and r: continue
                    if s.b.get((sx + a, 0, z + b)) is None:
                        s.set(sx + a, 0, z + b, fm[0] if abs(a) < r and abs(b) < r else st(fm, 'west' if a == r else 'east' if a == -r else 'north' if b == r else 'south'))
            for y in range(1, top):
                if s.b.get((sx, y, z)) is not None: break
                s.set(sx, y, z, core)
    # ---- fittings ----
    def station(s, role, x, y, z, d, colour, console=None):
        """Seat facing d at (x, y, z), controls cell in front, console behind that cell."""
        v = DIRS[d]; c = (x + v[0], y, z + v[2]); s.set(x, y, z, seat(colour)); s.set(*c, AIR); s.set(c[0], y - 1, c[2], SPOT); s.stations.append((role, (x, y, z), c, d))
        if console:
            q = (c[0] + v[0], y, c[2] + v[2])
            if s.isair(*q): s.set(*q, console)
    def seats(s, colour, cells, role=None):
        for c in cells:
            s.set(*c, seat(colour))
            if role: s.stations.append((role, c, None, None))
    def bed(s, x, y, z, d, colour):
        v = DIRS[d]; s.set(x, y, z, f'{M}{colour}_bed[facing={d},part=foot,occupied=false]'); s.set(x + v[0], y, z + v[2], f'{M}{colour}_bed[facing={d},part=head,occupied=false]')
    def store(s, *cells):
        for c in cells: s.set(*c, M + 'barrel[facing=up,open=false]')
    def hidden(s, x, y, z):
        """No side of the cell shows on the outside, not even past the open corner of a stair or a slab of the skin."""
        n = [(x + a, y + b, z + c) for a, b, c in DIRS6]; sky = lambda k: any((k[0] + a, k[1] + b, k[2] + c) not in s.b for a, b, c in DIRS6)
        return all(k in s.b for k in n) and not any(re.search('stairs|slab', s.b[k]) and sky(k) for k in n)
    def lights(s, F, block, xs, zs, h=3):
        """Flush light in the ceiling, or in the floor, where neither side shows on the hull; else a lamp hung under the skin."""
        for x in xs:
            for z in zs:
                if not s.isair(x, F + 1, z) or s.b.get((x, F, z), AIR) == AIR: continue
                y = next((y for y in range(F + 2, F + 12) if s.b.get((x, y, z)) != AIR), None); top = y and s.b.get((x, y, z)); full = top and top != SPOT and not re.search('stairs|slab|seat|bed|bars', top)
                if full and s.b.get((x, y + 1, z)) is not None and (s.showy or s.hidden(x, y, z)): c, t = (x, y, z), block
                elif s.b[(x, F, z)] != SPOT and (s.showy or s.hidden(x, F, z)): c, t = (x, F, z), block
                elif full and y >= F + 4: c, t = (x, y - 1, z), D + 'yellow_industrial_iron_lamp[facing=down,lit=true,inverted=true]'
                else: continue
                s.set(*c, t); s.lamps.append(c)
    def skin(s, x, y, z, d):
        """First block met from (x, y, z) towards d."""
        v = DIRS[d]
        for _ in range(80):
            if s.b.get((x, y, z)) not in (None, AIR): return x, y, z
            x, y, z = x + v[0], y + v[1], z + v[2]
    def paint(s, f, only=None):
        """Recolours the hull: f(x, y, z, on the surface) gives a family or None; the shape of each block is kept."""
        for (x, y, z), t in list(s.b.items()):
            i = FAMS.get(t.split('[')[0])
            if i is None: continue
            fm = f(x, y, z, any((x + a, y + b, z + c) not in s.b for a, b, c in DIRS6))
            if fm: s.b[(x, y, z)] = fm[i] + t[len(t.split('[')[0]):]
    def pipe(s, x, y, z1, z2, blk=M + 'polished_basalt[axis=z]'):
        """Thin barrel or antenna along z, on both sides."""
        for z in range(z1, z2 + 1):
            for X in {x, -x}:
                if s.b.get((X, y, z)) in (None,): s.set(X, y, z, blk)
    def topof(s, x, z): return max((y for y in range(0, 60) if s.b.get((x, y, z)) not in (None, AIR)), default=None)
    def seal(s):
        """Drops what hangs on nothing after the cuts, and the air cells left outside the hull."""
        comps = components(s.b)
        for c in comps[1:]:
            if len(c) > 12: continue                       # big pieces are a drawing mistake: the check will report them
            for k in c: s.b.pop(k)


# ---------- checks ----------
def components(b):
    todo = {k for k, t in b.items() if t != AIR}; out = []
    while todo:
        k = todo.pop(); c = [k]; q = [k]
        while q:
            x, y, z = q.pop()
            for n in ((x + 1, y, z), (x - 1, y, z), (x, y + 1, z), (x, y - 1, z), (x, y, z + 1), (x, y, z - 1)):
                if n in todo: todo.discard(n); c.append(n); q.append(n)
        out.append(c)
    return sorted(out, key=len, reverse=True)

FALLING = re.compile(r'^(sand|red_sand|gravel|suspicious_.*|.*_concrete_powder|(chipped_|damaged_)?anvil|dragon_egg|scaffolding|pointed_dripstone|casting_sand)$')
ENTITY = re.compile(r'(_bed|barrel|chest|banner|furnace|smoker|hopper|lectern|shulker_box|dispenser|dropper|_sign|steering_wheel|throttle_lever|navigation_table|physics_assembler|enchanting_table|beacon|brewing_stand|cannon_mount|_pot)$')
LIGHT = {'sea_lantern': 15, 'shroomlight': 15, 'pearlescent_froglight': 15, 'ochre_froglight': 15, 'verdant_froglight': 15, 'glowstone': 15, 'lantern': 15, 'soul_lantern': 10, 'end_rod': 14, 'magma_block': 3, 'crying_obsidian': 10}
CLEAR = re.compile(r'glass|_bars|_wall$|_fence|_slab|_stairs|_pane|ladder|carpet|_bed|_seat|rod|chain|lantern|lamp|girder|catwalk|support|banner|trapdoor|button|mesh')
def solidity(t):
    """Occupied part of the cell in half blocks (bottom, top), or None when a player walks through."""
    if t is None or t == AIR: return None
    nm, p = props(t); k = nm.split(':')[1]
    if k == 'ladder' or k.endswith(('_carpet', '_button', 'banner', 'lever', '_lamp')) and k != 'redstone_lamp': return None
    if k.endswith('_slab') and p.get('type') != 'double': return (0, 1) if p.get('type', 'bottom') == 'bottom' else (1, 2)
    if k.endswith(('_seat', '_bed')): return (0, 1)
    return (0, 2)

def walk(b):
    """Every place a walking player reaches from the ground, without a jump. Returns {(x, z, height in half blocks)}, ladder cells and falls."""
    xs, ys, zs = zip(*[k for k, t in b.items() if t != AIR]); lo = (min(xs) - 3, min(zs) - 3); hi = (max(xs) + 3, max(zs) + 3); top = max(ys) + 4
    memo = {}
    def sol(c):
        if c not in memo: memo[c] = solidity(b.get(c))
        return memo[c]
    def lad(c): return 'ladder[' in (b.get(c) or '')
    def free(x, z, h1, h2):
        for y in range(h1 // 2, (h2 + 1) // 2):
            o = sol((x, y, z))
            if o and y * 2 + o[0] < h2 and y * 2 + o[1] > h1: return False
        return True
    def support(x, z, h):
        """Top of the first thing under height h."""
        for y in range((h - 1) // 2, -1, -1):
            o = sol((x, y, z))
            if o and y * 2 + o[1] <= h: return y * 2 + o[1], b.get((x, y, z))
        return 0, None
    start = (lo[0], lo[1], 0); seen = {start}; q = collections.deque([start]); climbed = set(); falls = {}
    def add(n):
        if n not in seen: seen.add(n); q.append(n)
    def climb(x, y, z):
        todo = [(x, y, z)]
        while todo:
            c = todo.pop()
            if c in climbed: continue
            climbed.add(c); x, y, z = c
            for dy in (1, -1):
                if lad((x, y + dy, z)): todo.append((x, y + dy, z))
            for yy in (y, y + 1):
                h = yy * 2
                if yy == y + 1 and (lad((x, yy, z)) or sol((x, yy, z))): continue
                for dx, _, dz in DIRS.values():
                    if free(x + dx, z + dz, h, h + 4) and free(x, z, h, h + 4) and support(x + dx, z + dz, h)[0] == h: add((x + dx, z + dz, h))
            if y == 0 or sol((x, y - 1, z)): add((x, z, y * 2))
    while q:
        x, z, h = q.popleft()
        for y in (h // 2, h // 2 - 1):
            if lad((x, y, z)): climb(x, y, z)
        for d, (dx, _, dz) in DIRS.items():
            a, c = x + dx, z + dz
            if not (lo[0] <= a <= hi[0] and lo[1] <= c <= hi[1]): continue
            if lad((a, h // 2, c)): climb(a, h // 2, c); continue
            if lad((a, h // 2 - 1, c)): climb(a, h // 2 - 1, c); continue
            done = False
            for t in (h, h + 1, h - 1, h + 2, h - 2):
                if t < 0 or not free(a, c, t, t + 4): continue
                g, what = support(a, c, t)
                if g != t: continue
                if t > h and not free(x, z, h, t + 4) or t < h and not free(a, c, t, h + 4): continue
                if t == h + 2 and not ('_stairs' in (what or '') and f'facing={d}' in what): continue
                if t == h - 2:
                    under = support(x, z, h)[1] or ''
                    if not ('_stairs' in under and f'facing={OPP[d]}' in under): continue
                add((a, c, t)); done = True; break
            if not done and free(a, c, h, h + 4):
                g = support(a, c, h)[0]
                if h - g >= 4: falls[(x, h / 2, z)] = (d, (h - g) / 2)
    return seen, climbed, falls

def lightmap(b, cells):
    lv = {}; q = collections.deque()
    for k, t in b.items():
        n = props(t)[0].split(':')[1]; l = LIGHT.get(n, 15 if n.endswith('_lamp') and 'lit=true' in t else 0)
        if l: lv[k] = l; q.append(k)
    while q:
        x, y, z = k = q.popleft()
        if lv[k] <= 1: continue
        for v in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)):
            n = (x + v[0], y + v[1], z + v[2]); t = b.get(n)
            if t is None or (t != AIR and not CLEAR.search(props(t)[0])): continue
            if lv.get(n, 0) < lv[k] - 1: lv[n] = lv[k] - 1; q.append(n)
    return lv

_IDS = None
def known_ids():
    global _IDS
    g = os.environ.get('DUNE_CLIENT_DIR')
    if _IDS is None and g:
        _IDS = set()
        def scan(z, deep):
            for n in z.namelist():
                m = re.fullmatch(r'assets/([^/]+)/blockstates/(.+)\.json', n)
                if m: _IDS.add(m[1] + ':' + m[2])
                elif deep and n.endswith('.jar'): scan(zipfile.ZipFile(io.BytesIO(z.read(n))), False)
        for j in [g + '/versions/1.21.1/1.21.1.jar'] + glob.glob(g + '/mods/*.jar'): scan(zipfile.ZipFile(j), True)
    return _IDS

def check(s):
    b = s.b; err = []; solid = {k: t for k, t in b.items() if t != AIR}
    comp = components(b)
    if len(comp) > 1: err.append(f'{len(comp)} separate pieces, the second has {len(comp[1])} blocks near {comp[1][0]}')
    names = {props(t)[0] for t in solid.values()}
    for n in sorted(names):
        k = n.split(':')[1]
        if FALLING.match(k) or k in ('water', 'lava') or n.startswith('minecolonies:'): err.append('forbidden block ' + n)
    if any('waterlogged=true' in t for t in solid.values()): err.append('waterlogged block')
    ids = known_ids()
    if ids:
        for n in sorted(names - ids): err.append('unknown block ' + n)
    ent = sum(bool(ENTITY.search(props(t)[0])) for t in solid.values())
    if ent > 40: err.append(f'{ent} block entities')
    if len(solid) > s.maxblocks: err.append(f'{len(solid)} blocks, limit {s.maxblocks}')
    if min(y for _, y, _ in solid) != 0: err.append('the lowest block is not at y = 0')
    seen, climbed, falls = walk(b)
    for (x, y, z), (d, n) in sorted(falls.items()): err.append(f'open edge at {x, y, z} towards {d}: {n} blocks down')
    for role, (x, y, z), ctl, d in s.stations:
        if '_seat' not in b.get((x, y, z), ''): err.append(f'{role}: no seat at {x, y, z}')
        if not any((x + v[0], z + v[2], y * 2) in seen for v in DIRS.values()): err.append(f'{role}: seat {x, y, z} not reachable on foot')
        if solidity(b.get((x, y + 1, z))): err.append(f'{role}: seat {x, y, z} has no room for the head')
        if ctl and (b.get(ctl) != AIR or b.get((ctl[0], ctl[1] - 1, ctl[2])) != SPOT): err.append(f'{role}: controls cell {ctl} is not free or not marked')
    for nm, x, y, z in s.rooms:
        if (x, z, y * 2) not in seen: err.append(f'room {nm} at {x, y, z} not reachable on foot')
    inside = [(x, z, h) for x, z, h in seen if b.get((x, h // 2, z)) is not None and any(h == 2 * (F + 1) for F in s.decks)]
    for F in s.decks:
        if not any(h == 2 * (F + 1) for _, _, h in inside): err.append(f'deck {F} not reachable')
    def clear(x, z, h):
        n = 0
        while n < 4 and not solidity(b.get((x, h // 2 + n, z))): n += 1
        return n
    for x, z, h in sorted(inside):
        if clear(x, z, h) < 3 and not any(x1 <= x <= x2 and z1 <= z <= z2 for x1, x2, z1, z2 in s.low): err.append(f'headroom {clear(x, z, h)} at {x, h // 2, z}')
    holes = sorted(k for k, t in b.items() if t == AIR and any((k[0] + a, k[1] + c, k[2] + e) not in b for a, c, e in DIRS6) and not any(o[0] <= k[0] <= o[1] and o[2] <= k[1] <= o[3] and o[4] <= k[2] <= o[5] for o in s.open))
    if holes: err.append(f'{len(holes)} cells open to the sky that are not a declared door, e.g. {holes[:6]}')
    out = [c for c in s.lamps if not s.showy and any((c[0] + a, c[1] + d, c[2] + e) not in b for a, d, e in DIRS6)]
    if out: err.append(f'{len(out)} cabin lamps show on the outside, e.g. {out[:4]}')
    lv = lightmap(b, None); dark = [(x, h // 2, z) for x, z, h in inside if not lv.get((x, h // 2, z))]
    if dark: err.append(f'{len(dark)} dark cells, e.g. {dark[:4]}')
    mn = [min(k[i] for k in b) for i in range(3)]; mx = [max(k[i] for k in b) for i in range(3)]; rel = lambda c: c and [c[i] - mn[i] for i in range(3)]
    rep = {'name': s.name, 'size': [mx[i] - mn[i] + 1 for i in range(3)], 'blocks': len(solid), 'block_entities': ent, 'walkable': len(inside), 'ladders': len(climbed), 'origin': mn,
           'stations': [{'role': r, 'seat': rel(a), 'controls': rel(c), 'facing': d} for r, a, c, d in s.stations], 'rooms': [{'name': n, 'at': rel((x, y, z))} for n, x, y, z in s.rooms], 'errors': err}
    return rep

def plan(s, F):
    """Text map of a deck, for drawing: . free, ~ hollow, # block, blank outside."""
    zs = [k[2] for k in s.b]; xs = [k[0] for k in s.b]
    print(f'{s.name} deck {F}, x {min(xs)}..{max(xs)}')
    for z in range(min(zs), max(zs) + 1):
        r = ''
        for x in range(min(xs), max(xs) + 1):
            t = s.b.get((x, F + 1, z)); f = s.b.get((x, F, z))
            r += ' ' if t is None else ('.' if f not in (None, AIR) else '~') if t == AIR else 's' if '_seat' in t else 'b' if '_bed' in t else 'H' if 'ladder' in t else 'o' if 'barrel' in t else '^' if '_stairs' in t else '|' if '_wall' in t or 'bars' in t else 'g' if 'glass' in t else '#'
        print(f'{z:4d} {r}')


# ================================================================ shuttle ================================================================
def shuttle():
    """Spaceport shuttle: a low faceted wedge in off-white, stepped trims along a wide belt, a big raked windscreen."""
    F = 3; v = Ship('block_shuttle', [F], 2000)
    def wedge(d, belt=7.3):
        return inter(mirror(plane(1, .75, 0, belt + .75 * 5.2 + d)), mirror(plane(1, -1, 0, belt - 5.2 + d)), mirror(plane(1, 0, -.62, 10.4 + d)), mirror(plane(1, 0, .45, 10.6 + d)),
                     plane(0, 1, -.72, 13.7 + d), plane(0, 1, .06, 9.9 + d), plane(0, -1, 0, -1.6 + d), plane(0, -1, -.45, 2.2 + d), plane(0, 1, .9, 16.6 + d), plane(0, 0, 1, 9.9), plane(0, 0, -1, 12))
    trims = inter(wedge(.75, 7.3), box(-7, 4.1, -20, 8, 5.9, 20))
    def pal(x, y, z):
        a = abs(x)
        if y in (4, 5): return AND if y == 4 or z % 5 == 2 else QUARTZ
        if y < 4: return TUFF if (z + a) % 6 == 0 else CTUFF
        if (z - y) % 7 == 0 or a == 3 and y >= 8: return AND
        return QUARTZ
    v.sculpt(union(wedge(0), trims), (-9, 1, -14, 9, 12, 11), pal, shell=1.0)
    v.deck(F, C + 'polished_cut_tuff', AND[0])
    for x in (-1, 0, 1):                                               # stern door, framed
        for z in (7, 8, 9):
            for y in range(F + 1, F + 4): v.set(x, y, z, AIR)
    for y in range(F + 1, F + 5):
        for x in (-2, 2): v.set(x, y, 9, DARK[0])
    for x in (-1, 0, 1): v.set(x, F + 4, 9, DARK[0])
    v.ramp(0, F, 10, 'south', 1, TUFF, DARK[0], M + 'polished_deepslate_wall')
    g = M + 'gray_stained_glass'                                       # windscreen, trapezoid side windows, roof strips
    for y, w in ((6, 3), (7, 3), (8, 2)):
        for x in range(-w, w + 1): v.bore(x, y, -20, 'south', g, 5)
    v.side_windows(6, (-3, -2, -1, 0, 2, 3, 4, 5), g); v.side_windows(7, (-2, -1, 0, 3, 4), g)
    for z in (0, 1, 2, 4, 5, 6):
        for x in (-2, 2): v.set(x, v.topof(x, z), z, g)
    for z in (-7, -6): v.leg(0, z, DARK, DARK[0], 1, sym=False)
    for z in (3, 4): v.leg(4, z, DARK, DARK[0], 1)
    for z in range(-4, 3): v.sym(2, 1, z, M + 'pearlescent_froglight') if v.get(2, 1, z) else None     # suspensor strips
    v.station('Pilot', -1, F + 1, -7, 'north', 'orange', st(DARK, 'south', 'top')); v.station('Copilot', 1, F + 1, -7, 'north', 'orange', st(DARK, 'south', 'top'))
    v.seats('light_gray', [(x, F + 1, z) for z in (-1, 1) for x in (-4, 4)], 'Passenger')
    for z in (-2, 0, 2, 3):                                            # the pale bench goes on between the seats
        for x, d in ((-4, 'west'), (4, 'east')):
            if v.isair(x, F + 1, z): v.set(x, F + 1, z, st(QUARTZ, d))
    v.store((-4, F + 1, 5), (-4, F + 1, 6), (4, F + 1, 6), (4, F + 1, 5))
    v.lights(F, M + 'ochre_froglight', (0,), (-4, 0, 4)); v.rooms = [('cabin and hold', 0, F + 1, 4)]
    v.open = [(-9, 9, 0, 12, 7, 20)]
    t = v.topof(0, 2)                                                  # mast
    for y in range(t + 1, 11): v.set(0, y, 2, D + 'industrial_iron_bars')
    v.set(0, 11, 2, M + 'lightning_rod[facing=up]')
    return v


# ================================================================ atreides ================================================================
# Emblems drawn after the banners of the pack: white hawk on green (Atreides), black ram head on red (Harkonnen)
HAWK = ('GGGGGGGGGGGGG',
        'GWGGGGGGGGGWG',
        'GWWGGGWWGGWWG',
        'GWWWGWWGGWWWG',
        'GGWWWGWGWWWGG',
        'GWWWWWWWWWWWG',
        'GGGWWWWWWWGGG',
        'GGGGGWWWGGGGG',
        'GGGGWWWWWGGGG',
        'GGGGWGWGWGGGG',
        'GGGGGGGGGGGGG')
HAWK_PAINT = {'G': M + 'green_concrete', 'W': M + 'white_concrete'}
def emblem(v, z, y, rows, blk):
    """Flat drawing on both flanks, top row at height y, centred on z."""
    for r, row in enumerate(rows):
        for i, c in enumerate(row):
            if c == '.': continue
            paint = blk[c] if isinstance(blk, dict) else blk
            for X, d in ((40, 'west'), (-40, 'east')):
                k = v.skin(X, y - r, z - len(row) // 2 + i, d)
                if k: v.set(*k, paint)
def atreides():
    """Atreides frigate, after the landing ships of the film: a tall concrete-grey slab whose roof climbs by steps to the bow.
    Two flared shoulders lean out over the field there, with the bridge windows at their top; between them a pale sloping face comes down to the ramp."""
    F = 4; v = Ship('block_frigate_atreides', [4, 12, 18, 24], 10500)
    flare = lambda d: mirror(plane(1, -.27, 0, 6.6 + d)); floor = plane(0, -1, 0, -1)
    def roof(y, a, b): return inter(plane(0, 1, .05, y), plane(0, 0, -1, -a), plane(0, 0, 1, b))
    keel = inter(flare(0), mirror(plane(1, .62, 0, 24.4)), floor, plane(0, .25, 1, 27.5), plane(0, 1.1, 1, 42))
    hull = inter(keel, union(roof(25, -20, 2), roof(22.6, -20, 13), roof(20.4, -20, 32)))
    plate = inter(flare(1), floor, plane(0, -1, 0, -4.5), plane(0, -.55, 1, -9.5), plane(0, .9, 1, 20.5), plane(0, 1, .05, 28), mirror(plane(1, .9, 0, 37)), plane(0, 0, -1, 17))
    head = inter(flare(1), plane(0, -.52, -1, 17), plane(0, 1, .06, 28.6), plane(0, .8, 1, 15.5), floor, mirror(plane(1, .8, 0, 35.3)))
    notch = inter(mirror(plane(1, -.06, 0, 2.4)), plane(0, .1, 1, -22.4), box(-9, 1, -40, 9, 40, -16))
    chin = inter(mirror(plane(1, .05, 0, 4.6)), plane(0, -.1, -1, 22), plane(0, 1, 0, 27), floor, plane(0, 0, 1, -14))
    spur = inter(mirror(plane(1, 0, .55, 20)), plane(0, 1, .55, 21.3), plane(0, -1, .28, 4.5), plane(0, -1, 0, -2.6), plane(0, 0, -1, -18), plane(0, 0, 1, 30.5))
    v.sculpt(union(minus(union(hull, head, plate), notch), chin, spur), (-17, 1, -35, 17, 33, 34), lambda x, y, z: CTUFF, shell=.55)
    def coat(x, y, z, out):
        a = abs(x); front = v.get(x, y, z - 1) is None
        if a <= 4 and z < -17 and out and front and y > 3: return LBRICK if y % 6 == 2 else LIME        # the pale face
        if y <= 3: return DARK
        if z >= 23: return DARK if y % 3 == 0 else TILE
        if not out: return None
        if v.get(x, y + 1, z) is None and y > 14: return DARK if z % 8 == 0 or a == 5 and z > -10 else TUFF if (z // 8 + a // 3) % 3 else CTUFF
        if y in (9, 17) and z > -12: return DARK                                     # long casting joints
        if (z + y // 2) % 15 == 4 and y < 24: return TBRICK
        h = zlib.crc32(b'%d,%d' % (z // 2, a // 6)) % 11                            # water marks running down the concrete
        if h < 2 and y > 6: return MUD if h == 0 and y % 9 > 2 else TBRICK
        return TUFF if zlib.crc32(b'%d,%d' % (z // 5, y // 4)) % 5 < 2 else AND if y > 21 and h == 5 else None
    v.paint(coat)
    v.deck(4, C + 'cut_tuff_bricks', TBRICK[0]); v.deck(12, C + 'polished_cut_tuff', LIME[0]); v.deck(18, M + 'dark_oak_planks', LIME[0], (-20, 20, -40, 1)); v.deck(24, M + 'dark_oak_planks', LIME[0], (-20, 20, -40, -11))
    # the keel rests on three pairs of skids
    for x in (-1, 1):
        for z1, z2 in ((-16, -8), (-3, 5), (10, 18)):
            for z in range(z1, z2 + 1):
                for X in (4, 5, 6): v.set(x * X, 0, z, DARK[0] if z1 < z < z2 else st(DARK, 'south' if z == z1 else 'north'))
                for X, y in ((4, 1), (5, 1), (6, 1), (4, 2), (5, 2), (6, 2)):
                    if z1 < z < z2: v.b.setdefault((x * X, y, z), DARK[0])
    bars = D + 'industrial_iron_bars'
    v.ramp(0, 4, -22, 'north', 2, TUFF, DARK[0], M + 'polished_deepslate_wall', 4); v.open = [(-4, 4, 0, 9, -30, -20)]; v.low = [(-1, 1, 5, 7), (-6, -4, -10, -9), (5, 7, -16, -15)]
    v.flight(0, 4, 3, 'south', 1, TUFF, bars, 8); v.flight(-5, 12, -6, 'north', 1, TUFF, bars, 6); v.flight(6, 18, -12, 'north', 1, TUFF, bars, 6)
    # deck 4: a hold seven blocks high, then the engine room
    v.wallz(14, 4, TBRICK[0], h=8)
    # deck 12: mess and two gun posts, quarters, armoury
    v.wallz(1, 12, LIME[0], ((-5, 1), (5, 1)), 5); v.wallz(14, 12, LIME[0], h=5)
    # deck 18: council room under the bridge; deck 24: the bridge, across both shoulders
    v.wallz(2, 18, LIME[0], (), 5); v.wallz(-11, 24, LIME[0], (), 6)
    glass = M + 'black_stained_glass'
    for y in (26, 27):
        for x in range(-11, 12):
            if abs(x) != 4: v.bore(x, y, -40, 'south', glass, 4)
        v.side_windows(y, (-28, -27, -25, -24, -22, -21), glass)
    v.side_windows(20, (-22, -21, -19), glass); v.side_windows(14, (-20, -19, 4, 7, 10, 17, 18), glass)
    v.station('Commander', 0, 25, -18, 'north', 'green'); v.station('Pilot', 0, 25, -22, 'north', 'green', st(DARK, 'south', 'top'))
    v.station('Copilot', 7, 25, -26, 'north', 'green', st(DARK, 'south', 'top')); v.station('Navigator', -7, 25, -26, 'north', 'green', st(DARK, 'south', 'top'))
    v.station('Gunner port', -8, 13, -20, 'west', 'red'); v.station('Gunner starboard', 8, 13, -20, 'east', 'red')
    for x in (-1, 1):
        for z in range(-17, 1, 3): v.set(x * 7, 5, z, seat('green')); v.set(x * 7, 5, z + 1, seat('green'))
        for z in (3, 6, 9): v.bed(x * 8, 13, z, 'south', 'green')
        v.store((x * 7, 5, 10), (x * 7, 5, 11), (x * 6, 5, 13), (x * 8, 13, 16), (x * 8, 13, 17), (x * 8, 14, 16))
        for z in range(-20, -15): v.set(x * 2, 13, z, st(DARK, 'west' if x > 0 else 'east', 'top'))
        for z in (-20, -18, -16): v.set(x * 3, 13, z, seat('green')); v.set(x * 3, 19, z - 1, seat('green'))
        for z in range(-22, -15): v.set(x, 19, z, st(DARK, 'west' if x > 0 else 'east', 'top'))
        for z in (17, 21):
            for y in range(5, 10): v.set(x * 5, y, z, IRON if y % 2 else M + 'ochre_froglight')
        for z in (18, 19, 20): v.set(x * 5, 5, z, COPPER[0]); v.set(x * 5, 9, z, COPPER[0])
    for z in range(-20, -15): v.set(0, 13, z, slab(DARK, 'top'))
    for z in range(-22, -15): v.set(0, 19, z, slab(DARK, 'top'))
    v.store((-2, 13, 21), (0, 13, 21), (2, 13, 21), (-9, 19, -1), (9, 19, -1))
    # drives: glowing slots each side of the spur
    for x in (-1, 1):
        for X in (5, 6, 7):
            for y in (9, 11):
                k = v.skin(x * X, y, 50, 'north'); v.set(*k, M + 'ochre_froglight')
    v.lights(4, M + 'pearlescent_froglight', (-5, 0, 5), (-18, -12, -6, 0, 6, 11, 17, 22), 7); v.lights(12, M + 'ochre_froglight', (-6, 0, 6), (-21, -15, -9, -3, 4, 9, 17, 21)); v.lights(18, M + 'ochre_froglight', (-7, 0, 7), (-23, -17, -11, -5, 0)); v.lights(24, M + 'ochre_froglight', (-8, 0, 8), (-27, -21, -15))
    for x in (-3, 3):
        k = v.skin(x, 11, -40, 'south'); v.set(*k, M + 'pearlescent_froglight')
    emblem(v, -11, 22, HAWK, HAWK_PAINT)
    v.rooms = [('hold', 0, 5, 0), ('engine room', 0, 5, 19), ('mess', 5, 13, -10), ('quarters', 6, 13, 7), ('armoury', 0, 13, 18), ('council room', 4, 19, -5), ('bridge', 3, 25, -15)]
    return v


# ================================================================ harkonnen ================================================================
RAM = ('.RRRRRRRRRRRRR.',
       'RRRKKKRRRKKKRRR',
       'RRKKKKKRKKKKKRR',
       'RKKKRRKKKRRKKKR',
       'RKKRRKKKKKRRKKR',
       'RKKRKKKKKKKRKKR',
       'RKKRKRKKKRKRKKR',
       'RKKKKRKKKRKKKKR',
       'RRKKRKKKKKRKKRR',
       'RRRRRRKKKRRRRRR',
       'RRRRRRKKKRRRRRR',
       'RRRRRRRKRRRRRRR',
       '.RRRRRRRRRRRRR.')
RAM_PAINT = {'R': M + 'red_concrete', 'K': M + 'black_concrete'}
def harkonnen():
    """Harkonnen frigate: a plated egg lying on its belly, a dark field of spheres on the breast, two ribbed rollers on the flanks."""
    F = 4; v = Ship('block_frigate_harkonnen', [4, 8, 16], 7000)
    egg = lambda X, Y, Z: ell(.5, 11.4, 0, 12.6, 10.6, np.where(Z < 0, 17.2, 27.2))(X, Y, Z)
    flat = plane(0, -1, 0, -2.6)
    def field(x, y, z):
        """The breast: a wide triangle under the bridge, a waist at the door, a long diamond along the belly."""
        a = abs(x)
        if y >= 7: return z < -6 and y <= 15 and a <= 2.5 + (y - 7) * .8
        return a <= 3.5 + min(max(z + 13, 0) * .5, 5.5, max(0, 16 - z) * .45)
    def breast(X, Y, Z): return np.where(np.vectorize(field)(np.floor(X - .5) + 0, np.floor(Y), np.floor(Z)), -1.0, 1.0)
    plates = minus(inter(grow(egg, .95), flat), breast)
    roll = mirror(inter(ell(13.5, 10.6, -5.5, 9.8, 4.9, 5.2), plane(1, 0, 0, 21.4)))
    v.sculpt(union(inter(egg, flat), plates, roll), (-24, 1, -20, 24, 25, 32), lambda x, y, z: CTUFF, shell=.9)
    for k in v.air(-9, 9, 0, 7, 21, 30): v.set(*k, TILE[0])                         # solid under the tail room
    def coat(x, y, z, out):
        a = abs(x)
        if a >= 14 and abs(z + 5.5) < 6: return DARK if a >= 20 or y in (8, 10, 12) else TUFF
        if out and (field(x, y, z) and (z < -5 or y <= 3) or a <= 6 and y < 9 and z < -14): return BLACK
        if a >= 14 and abs(z + 5.5) < 6: return TUFF
        # curved plates as on the drawings of 2021: rings round the egg, each ring cut into shields of uneven length, dark joints
        ring = int((z + 40 - abs(y - 11) * .35) // 6); inring = int(z + 40 - abs(y - 11) * .35) % 6
        row = int((y + (ring % 2) * 2) // 4); inrow = int(y + (ring % 2) * 2) % 4
        if y in (9, 14) and a > 6 and out and ring % 3 != 1 and -4 < z < 24: return BLACK            # long dark slits
        if inring == 0: return DARK if (row + ring) % 3 else TILE
        if inrow == 0 and y < 18: return TUFF
        if y <= 5: return TILE if (ring + row) % 2 else DARK
        return (OLV, CTUFF, OLV, CTUFF, TUFF, OLV, CTUFF)[(ring * 3 + row * 5 + (a > 8)) % 7]
    v.paint(coat)
    for x in range(-9, 10):                                                          # the spheres, in staggered rows
        for y in range(8, 16):
            if y % 2 or (x + y // 2) % 2 or not field(x, y, -10): continue
            k = v.skin(x, y, -40, 'south')
            if k and k[2] < -8 and k[2] > -19: v.set(*((x, y, k[2] - 1) if k[2] > -18 else k), CTUFF[0])
        for z in range(-8, 16):
            if z % 2 == 0 and (x + z // 2) % 2 == 0 and field(x, 2, z) and v.get(x, 2, z) not in (None, AIR) and v.get(x, 1, z) is None: v.set(x, 2, z, CTUFF[0])
    v.deck(4, M + 'polished_deepslate', DBRICK[0], (-9, 9, -20, 18)); v.deck(8, M + 'deepslate_tiles', TBRICK[0]); v.deck(16, M + 'polished_deepslate', TBRICK[0], (-7, 7, -14, 3))
    v.wallz(3, 16, TBRICK[0], (), 6, -7, 7); v.wallx(-7, 16, TBRICK[0], -14, 3, (), 6); v.wallx(7, 16, TBRICK[0], -14, 3, (), 6)   # the bridge is a closed box
    # the mouth: the ramp comes down through the waist of the field
    v.ramp(0, 4, -13, 'north', 2, DARK, DARK[0], M + 'polished_blackstone_wall'); v.open = [(-5, 5, 0, 8, -26, -12)]
    v.flight(-4, 4, -3, 'north', 1, DARK, D + 'industrial_iron_bars')
    v.ladder(0, 9, 16, -3, 'north', TBRICK[0])
    v.wallz(8, 8, TBRICK[0]); v.wallz(17, 8, TBRICK[0]); v.wallz(6, 4, TBRICK[0])
    for x in (-5, -4, -3, -2, 2, 3, 4, 5):                                           # two eyes over the breast
        for y in (18, 19): v.bore(x, y, -40, 'south', M + 'gray_stained_glass', 5)
    v.station('Commander', 0, 17, -5, 'north', 'red'); v.station('Pilot', -2, 17, -7, 'north', 'red', st(DARK, 'south', 'top')); v.station('Copilot', 2, 17, -7, 'north', 'red', st(DARK, 'south', 'top'))
    v.station('Gunner port', -18, 9, -6, 'west', 'red'); v.station('Gunner starboard', 18, 9, -6, 'east', 'red')
    for y in (10, 11): v.bore(-40, y, -6, 'east', M + 'gray_stained_glass', 4); v.bore(40, y, -6, 'west', M + 'gray_stained_glass', 4)
    v.lights(4, M + 'shroomlight', (-5, 0, 5), (-9, -4, 2, 8, 13)); v.lights(8, M + 'shroomlight', (-17, -13, -8, -4, 0, 4, 8, 13, 17), (-10, -6, -2, 4, 12, 20)); v.lights(16, M + 'shroomlight', (0,), (-10, -5))
    for x, z in ((8, -9), (7, 13)): v.leg(x, z, TILE, DARK[0], 1)
    v.store((-5, 5, -6), (-4, 5, -6), (-3, 5, -6), (6, 5, -5), (6, 5, -4), (4, 5, 4), (4, 5, 5), (-4, 5, 5), (-6, 5, 9), (-6, 5, 10), (-6, 6, 9), (6, 5, 9), (6, 5, 12), (5, 5, 12), (5, 9, 15), (-5, 9, 15))
    for x in (-7, 7):
        for z in (9, 11, 13): v.bed(x, 9, z, 'south', 'black')
    for x in range(-3, 4): v.set(x, 9, -13, st(DARK, 'north', 'top'))
    v.seats('black', [(x, 9, -12) for x in (-3, -1, 1, 3)]); v.side_windows(10, (12, 14, 19, 20), M + 'gray_stained_glass')
    for x in (-7, -6, -5, 5, 6, 7):                                                  # drives sunk in the stern
        for y in (7, 8, 9):
            k = v.skin(x, y, 40, 'north')
            if k: v.set(*k, M + 'shroomlight' if y < 9 else BLACK[0])
    for z in range(-10, 23):                                                         # red runner through the main deck
        for x in (-1, 0, 1):
            if v.get(x, 8, z) == M + 'deepslate_tiles': v.set(x, 8, z, M + ('red_terracotta' if x == 0 else 'black_terracotta'))
    for x in (6, 7, 8, 9): v.set(x, 9, -5, M + 'dark_oak_slab[type=top]')            # war table, racks
    v.seats('red', [(x, 9, z) for x in (6, 8) for z in (-7, -3)])
    for x in (-10, -9, 9, 10): v.set(x, 9, 7, IRON); v.set(x, 10, 7, M + 'polished_blackstone_wall')
    for x in (-3, 3): v.set(x, 9, 22, M + 'dark_oak_slab[type=top]'); v.seats('black', [(x, 9, 20)])
    # red only where one goes in: the jambs of the mouth, and the port and stern lights
    for x in (-5, 5):
        for y in range(5, 9):
            k = v.skin(x, y, -40, 'south')
            if k and k[2] < -8: v.set(*k, RED[0])
    v.rooms = [('hold', 0, 5, -2), ('great cabin', 0, 9, -9), ('quarters', 0, 9, 12), ('tail room', 0, 9, 20)]
    return v


# ================================================================ corrino ================================================================
def corrino():
    """Corrino frigate: a pale lance pointed at both ends, a stepped crown tower in the middle ringed with gold blades."""
    F = 4; v = Ship('block_frigate_corrino', [4, 8, 12, 16], 9000)
    PALE = fam(M + 'smooth_quartz'); SILVER = fam(C + 'polished_cut_diorite'); GOLD = (D + 'brass_sheet_metal',) * 3; BASE = fam(C + 'polished_cut_andesite')
    # diamond section cut flat above and below, plan of a lozenge
    lance = inter(mirror(plane(1, 1.05, .36, 21.9)), mirror(plane(1, 1.05, -.36, 21.9)), mirror(plane(1, -1.0, .36, 3.4)), mirror(plane(1, -1.0, -.36, 3.4)),
                  mirror(plane(1, 0, .36, 11.6)), mirror(plane(1, 0, -.36, 11.6)), plane(0, -1, 0, -2.6), plane(0, 1, 0, 13), plane(0, 1, .27, 17.4), plane(0, 1, -.27, 17.4), plane(0, -1, .19, 1), plane(0, -1, -.19, 1))
    keel = box(-3, 2.6, -12, 4, 9, 12)
    t1 = inter(mirror(plane(1, 0, 0, 7.5)), mirror(plane(1, 0, .55, 9.6)), mirror(plane(1, 0, -.55, 9.6)), box(-20, 11, -9.5, 20, 17, 10.5))
    t2 = inter(mirror(plane(1, 0, .55, 7.4)), mirror(plane(1, 0, -.55, 7.4)), box(-20, 15, -7.5, 20, 21.5, 8.5), mirror(plane(1, 0, 0, 6)))
    t3 = inter(mirror(plane(1, .6, .5, 16.4)), mirror(plane(1, .6, -.5, 16.4)), box(-20, 20, -5, 20, 25, 6))
    v.sculpt(union(lance, keel, t1, t2, t3), (-15, 1, -40, 15, 27, 40), lambda x, y, z: PALE, shell=1.0)
    def coat(x, y, z, out):
        a = abs(x)
        if y == 8 and out: return GOLD
        if y <= 4: return BASE
        if y > 11 and y in (15, 21): return GOLD
        if y < 12: return BASE if z % 6 == 0 and out else SILVER
        if y >= 22: return GOLD if a <= 2 or y % 2 else PALE
    v.paint(coat)
    # the mane: gold blades standing round the crown, taller towards the stern
    ring = sorted((x, z) for x in range(-12, 13) for z in range(-12, 13) if (x, 18, z) not in v.b and any((x + a, 18, z + b) in v.b for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))))
    for x, z in ring:
        if (abs(x) + (z if abs(x) > 5 else 0)) % 2 or z < -5: continue
        for y in range(v.topof(x, z) + 1 if v.topof(x, z) else 16, 21 + (z + 6) // 2): v.set(x, y, z, GOLD[0])
    v.deck(4, M + 'smooth_stone', M + 'smooth_stone', (-9, 9, -14, 14)); v.deck(8, M + 'polished_blackstone', PALE[0]); v.deck(12, M + 'polished_blackstone', PALE[0], (-8, 8, -10, 11)); v.deck(16, M + 'polished_blackstone', PALE[0], (-8, 8, -8, 9))
    v.ramp(0, 4, -11, 'north', 2, PALE, BASE[0], C + 'polished_cut_andesite_wall'); v.open = [(-4, 4, 0, 8, -20, -11)]
    BAR = D + 'brass_bars'
    v.flight(0, 4, 3, 'south', 1, BASE, BAR); v.flight(0, 8, -3, 'north', 1, PALE, BAR); v.flight(0, 12, 1, 'south', 0, PALE, BAR)
    G = M + 'black_stained_glass'
    for x in range(-3, 4):
        for y in (18, 19): v.bore(x, y, -40, 'south', G, 4)
        v.bore(x, 14, -40, 'south', G, 4)
    for y in (18, 19): v.side_windows(y, (-3, -2, 0, 1), G)
    for y in (14,): v.side_windows(y, (-3, -1, 0, 1, 3), G)
    v.station('Commander', 0, 17, -2, 'north', 'yellow'); v.station('Pilot', -2, 17, -4, 'north', 'black', st(BASE, 'south', 'top')); v.station('Copilot', 2, 17, -4, 'north', 'black', st(BASE, 'south', 'top'))
    v.station('Gunner port', -5, 13, 0, 'west', 'red'); v.station('Gunner starboard', 5, 13, 0, 'east', 'red')
    v.lights(4, M + 'pearlescent_froglight', (-3, 0, 3), (-7, -2, 9)); v.lights(8, M + 'ochre_froglight', (-4, 0, 4), (-14, -8, 0, 9, 14)); v.lights(12, M + 'ochre_froglight', (-4, 0, 4), (-7, -1, 6)); v.lights(16, M + 'ochre_froglight', (0, -3, 3), (0, 5))
    for x, z in ((4, -7), (4, 8)): v.leg(x, z, BASE, BASE[0], 1)
    v.store(*[(x, y, z) for x in (-1, 0, 1) for y, z in ((5, 6), (9, -6))], (0, 13, 4), (5, 5, 5), (-5, 5, 5), (5, 5, 6), (-5, 5, 6))
    for x in (-1, 1):
        for z in (8, 11): v.bed(x * 3, 9, z, 'south', 'yellow')
        v.bed(x * 4, 9, 5, 'south', 'yellow'); v.set(x * 3, 9, -9, BASE[0]); v.set(x * 3, 10, -9, D + 'yellow_industrial_iron_lamp[facing=up,lit=true,inverted=true]')
        for i, z in enumerate((-3, 3)): v.pipe(8, 14, z, z, M + 'polished_basalt[axis=x]'); v.pipe(9, 14, z, z, M + 'polished_basalt[axis=x]')
    v.set(0, 9, -15, st(PALE, 'north')); v.set(0, 10, -16, GOLD[0]); v.set(0, 9, -16, GOLD[0]); v.set(0, 11, -16, GOLD[0]); v.seats('red', [(x, 9, -10) for x in (-2, 2)])
    v.rooms = [('hold', 3, 5, 0), ('audience room', 0, 9, -12), ('quarters', 0, 9, 11), ('guard room', 0, 13, 7)]
    return v


# ================================================================ smugglers ================================================================
def cbox(x1, y1, z1, x2, y2, z2, c=1.6):
    """Box with its four long edges cut off (corners given as for `box`)."""
    X0, Y0, hx, hy = (x1 + x2) / 2, (y1 + y2) / 2, (x2 - x1) / 2, (y2 - y1) / 2; b = box(x1, y1, z1, x2, y2, z2)
    return lambda X, Y, Z: np.maximum(b(X, Y, Z), (np.abs(X - X0) + np.abs(Y - Y0) - (hx + hy - c)) / 1.4)
def smugglers():
    """Smugglers' freighter: unequal modules bolted on a corridor, off-centre cockpit, two engines that do not match."""
    F = 4; v = Ship('block_frigate_smugglers', [4, 8], 7000)
    RUST = fam(C + 'polished_cut_scoria'); B = (-16, 0, -30, 18, 20, 30)
    def module(f, fm, patch=None):
        def pal(x, y, z):
            h = zlib.crc32(f'{x // 3},{y // 3},{z // 4}'.encode()) % 9
            return patch if patch and h == 0 else fm
        v.sculpt(f, B, pal, shell=1.0)
    module(cyl('z', 8.5, 8.2, 4.6, 5, 21), DARK, TILE); v.paint(lambda x, y, z, out: XCOPPER if z in (9, 10, 14, 15, 19, 20) else None)                                            # main engine
    module(cyl('z', -7, 7.5, 3.1, 14, 22), COPPER, DRIP)                                               # salvaged engine
    module(cbox(2, 3, -7, 13, 12, 7, 2), DRIP, OCH)                                                    # hold
    module(cbox(-11, 3, -9, -1, 9, 3, 1.4), XCOPPER, RUST)                                           # quarters
    module(inter(cbox(-11, 3, -24, -2, 9.4, -10, 1.6), plane(0, 1.2, -1, 32), plane(0, -1, -1.2, 24.6)), DRIP, RUST)  # cockpit
    module(inter(cbox(3, 3, -21, 8, 9, -6, 1.2), plane(0, 1, -1, 28)), RUST, XCOPPER)                  # gun prong
    module(cbox(-2, 3, -14, 3, 9, 18, .8), TUFF, RUST)                                                 # corridor
    v.sculpt(inter(ell(.5, 10, .5, 3.6, 3.9, 3.6), plane(0, -1, 0, -8)), B, lambda x, y, z: (M + 'orange_stained_glass',) * 3 if y > 8 else RUST, shell=1.0)
    for x in range(-11, -2):                                                                          # open cargo deck
        for z in range(3, 15):
            if v.get(x, F, z) is None or z > 3: v.set(x, F, z, D + 'industrial_iron_sheet_metal'); v.set(x, F - 1, z, RUST[0]) if x in (-11, -7, -3) or z in (4, 14) else None
    v.deck(F, TBRICK[0], RUST[0], h=3)
    for x in range(-11, -2):
        for z in range(3, 15):
            for y in range(5, 9): v.set(x, y, z, AIR)
            if x == -11 or z == 14: v.set(x, 5, z, D + 'industrial_iron_bars')
    def door(x1, x2, z1, z2):
        for x in range(x1, x2 + 1):
            for z in range(z1, z2 + 1):
                for y in (5, 6, 7): v.set(x, y, z, AIR)
                v.set(x, F, z, TBRICK[0])
    door(-4, -2, -14, -12); door(-3, -2, -4, -2); door(2, 3, -1, 1); door(-3, -2, 8, 10); door(5, 5, -8, -6); door(7, 9, 6, 7)
    for z in range(-15, -10):                                                                         # collar over the cockpit door
        for x in (-4, -3, -2):
            if v.get(x, 8, z) in (None, AIR): v.set(x, 8, z, RUST[0])
    v.ramp(0, F, -14, 'north', 1, TUFF, RUST[0], M + 'mud_brick_wall')
    v.open = [(-3, 3, 0, 8, -22, -14), (-12, -2, 4, 9, 3, 15)]
    for a, c in ((-2, 0), (2, 0), (0, -2), (0, 2)): v.set(a, 11, c, AIR)                              # head room round the roof gun
    # stations
    G = M + 'orange_stained_glass'
    for x in range(-9, -3):
        for y in (6, 7): v.bore(x, y, -40, 'south', G, 4)
    for y in (6, 7): v.bore(5, y, -40, 'south', G, 4)
    v.station('Pilot', -5, 5, -20, 'north', 'orange', st(RUST, 'south', 'top')); v.station('Copilot', -8, 5, -20, 'north', 'orange', st(RUST, 'south', 'top')); v.station('Captain', -6, 5, -16, 'north', 'brown')
    v.station('Gunner bow', 5, 5, -17, 'north', 'red')
    v.ladder(1, 5, 8, 1, 'north', RUST[0]); v.station('Gunner roof', 0, 9, 0, 'north', 'red')
    v.lights(F, M + 'ochre_froglight', (-8, -5, 0, 5, 8), (-18, -13, -5, 0, 4, 10, 15)); v.lights(8, M + 'ochre_froglight', (0,), (1,))
    for x, z in ((-8, -14), (6, -12), (-8, 11), (8, 12)): v.leg(x, z, DARK, DARK[0], 1, sym=False)
    v.store((-9, 5, -7), (-9, 5, -6), *[(x, y, z) for x in (9, 10) for z in (-5, -4) for y in (5, 6)], (11, 5, 4), (11, 5, 3), (10, 5, 4))
    for z in (-7, -4, -1): v.bed(-7, 5, z, 'east', 'brown')
    for z in (-7, -4):                                                                                # two upper bunks: five beds for five posts
        v.bed(-7, 7, z, 'east', 'brown')
        for x in (-7, -6): v.set(x, 6, z, M + 'dark_oak_slab[type=top]')
    # crates and crane on the open deck
    for x, z, h in ((-9, 12, 2), (-8, 12, 1), (-9, 11, 1), (-9, 5, 1)):
        for y in range(5, 5 + h): v.set(x, y, z, OCH[0] if h == 2 else MUD[0])
    for y in range(5, 13): v.set(-4, y, 13, IRON)
    for x in range(-12, -4): v.set(x, 12, 13, IRON if x in (-5, -12) else C + 'metal_girder[axis=x,x=true,z=false,top=false,bottom=false]')
    for y in range(9, 12): v.set(-12, y, 13, M + 'chain[axis=y]')
    # exhausts
    for (cx, cy, r, zz) in ((8.5, 8.2, 3.2, 20), (-7, 7.5, 1.8, 21)):
        for x in range(-12, 14):
            for y in range(3, 14):
                if (x + .5 - cx) ** 2 + (y + .5 - cy) ** 2 < r * r and v.get(x, y, zz) not in (None, AIR): v.set(x, y, zz, M + 'shroomlight')
    for z in range(-26, -20): v.set(4, 8, z, M + 'polished_basalt[axis=z]') if v.get(4, 8, z) is None else None; v.set(6, 8, z, M + 'polished_basalt[axis=z]') if v.get(6, 8, z) is None else None
    v.set(-9, 9, -14, DRIP[0]); v.set(-9, 10, -14, D + 'industrial_iron_bars'); v.set(-9, 11, -14, D + 'industrial_iron_bars'); v.set(-9, 12, -14, M + 'lightning_rod[facing=up]')
    v.rooms = [('quarters', -6, 5, -3), ('hold', 7, 5, 0), ('open deck', -6, 5, 9), ('engine corridor', 0, 5, 15), ('engine room', 8, 5, 12)]
    return v


# ================================================================ troop ================================================================
def troop():
    """Sardaukar troop transport, after the troopship: a wide, low gem. Roof and keel each rise to a ridge, the ends are cut in triangles,
    beams run along every edge, and a red slot looks out of the flat bow."""
    F = 4; v = Ship('block_troop_transport', [4, 8, 12], 11000)
    facets = [mirror(plane(1, 0, 0, 15.6)), mirror(plane(.37, .93, 0, 19.3)), mirror(plane(.35, -.94, 0, -.9)),            # sides, roof, keel
              plane(0, 0, -1, 24.5), mirror(plane(.8, 0, -.6, 21.3)), plane(0, .87, -.5, 25.9), plane(0, -.62, -.785, 14.9),   # bow
              plane(0, 0, 1, 23.5), mirror(plane(.78, 0, .62, 22.4)), plane(0, .8, .6, 25.6), plane(0, -.5, .866, 15)]       # stern
    hull = inter(*facets)
    def edge(X, Y, Z):
        q = np.sort(np.stack([np.broadcast_to(f(X, Y, Z), np.broadcast(X, Y, Z).shape) for f in facets]), axis=0); return -.7 - q[-2]
    frames = every('z', 9, 4, .5)
    beams = inter(grow(hull, .8), union(edge, inter(frames, plane(0, 0, -1, 11), plane(0, 0, 1, 11))), plane(0, -1, 0, -1.5))
    v.sculpt(union(hull, beams), (-18, 0, -27, 19, 23, 27), lambda x, y, z: TBRICK, shell=.6)
    def coat(x, y, z, out):
        p = np.array([float(x) + .5, y + .5, z + .5]); d = sorted((float(f(*p)) for f in facets), reverse=True); a = abs(x + .5)
        if d[0] > .4 or d[1] > -.25: return DARK
        if z < -22: return DARK if y == 12 or y > 12 and abs(a - (y - 12) * 1.6) < .9 or y < 12 and abs(a - (12 - y) * 1.3) < .8 else COPPER if y == 9 and a > 2 else CTUFF if y > 12 else TUFF
        if out and y == 10 and a > 14: return COPPER if z % 6 == 1 else DARK
        if out and -20 < z < 20 and int(abs(z * 1.0 - a * .7) + 40) % 17 == 0 and zlib.crc32(b'%d,%d' % (z // 7, y // 6)) % 3: return COPPER    # thin veins
        h = zlib.crc32(b'%d,%d,%d' % (z // 4, int(a) // 3, y > 10)) % 7
        return TUFF if h < 2 else CTUFF if h == 2 else DBRICK if h in (3, 4) else None
    v.paint(coat)
    v.deck(4, D + 'industrial_iron_sheet_metal', TBRICK[0]); v.deck(8, M + 'deepslate_tiles', TBRICK[0]); v.deck(12, M + 'polished_deepslate', TBRICK[0])
    v.ramp(0, 4, -21, 'north', 3, DARK, DARK[0], M + 'polished_blackstone_wall'); v.open = [(-6, 6, 0, 9, -34, -18)]
    for x in (-3, 3):                                                  # lane from the ramp to the stairs
        for z in range(-18, 12):
            if v.get(x, 4, z) == D + 'industrial_iron_sheet_metal': v.set(x, 4, z, M + 'yellow_terracotta' if z % 3 else M + 'black_terracotta')
    v.flight(0, 4, 12, 'south', 1, DARK, D + 'industrial_iron_bars'); v.flight(0, 8, 9, 'north', 1, DARK, D + 'industrial_iron_bars')
    v.wallz(-7, 8, TBRICK[0], ((-7, 1), (7, 1))); v.wallz(3, 12, TBRICK[0], ((0, 1),))
    for x in range(-4, 5): v.bore(x, 14, -40, 'south', M + 'red_stained_glass', 5)
    v.station('Commander', 0, 13, -12, 'north', 'red'); v.station('Pilot', -2, 13, -16, 'north', 'black', st(DARK, 'south', 'top')); v.station('Copilot', 2, 13, -16, 'north', 'black', st(DARK, 'south', 'top'))
    v.station('Gunner port', -12, 9, -9, 'west', 'red'); v.station('Gunner starboard', 12, 9, -9, 'east', 'red')
    v.side_windows(10, (-10, -9, -8), M + 'red_stained_glass')
    v.seats('black', [(x, 5, z) for x in (-6, 6) for z in (-10, -8, -6, -4, -2, 0, 2, 4, 6)] + [(x, 9, z) for x in (-5, 5) for z in (-18, -16, -14, -12, -10)], 'Trooper')
    for x in (-1, 1):
        for z in (-3, 1, 5):
            v.bed(x * 11, 9, z, 'east' if x > 0 else 'west', 'gray'); v.bed(x * 11, 11, z, 'east' if x > 0 else 'west', 'gray')
            for X in (11, 12): v.set(x * X, 10, z, M + 'dark_oak_slab[type=top]')
        for z in (13, 14, 15, 16): v.set(x * 7, 9, z, M + 'dark_oak_slab[type=top]')                # mess tables
        for z in (13, 15): v.set(x * 6, 9, z, seat('gray')); v.set(x * 8, 9, z, seat('gray'))
    for z in (9, 10, 11): v.set(5, 13, z, M + 'dark_oak_slab[type=top]')
    for z in (9, 11): v.set(6, 13, z, seat('red')); v.set(4, 13, z, seat('red'))
    v.store(*[(x, 5, 15) for x in (-1, 0, 1)], *[(x, 9, 6) for x in (-1, 0, 1)], (-6, 5, 10), (-6, 5, 11), (6, 5, 10), (6, 5, 11), (-5, 13, 9), (-5, 13, 10))
    for F, xs, zs in ((4, (-7, 0, 7), (-18, -12, -6, 0, 6, 11, 15)), (8, (-11, -4, 4, 11), (-16, -10, -5, 0, 5, 10, 15)), (12, (-6, 0, 6), (-15, -9, -3, 2, 6, 11, 15))): v.lights(F, M + 'shroomlight', xs, zs)
    for x, z in ((6, -9), (6, 12)): v.leg(x, z, TILE, DARK[0], 1)
    # side pods: two ribbed drums on each flank
    for x in (-1, 1):
        for z1 in (-5, 3):
            for z in range(z1, z1 + 5):
                for y in range(6, 15):
                    if (z in (z1, z1 + 4)) and y in (6, 14): continue
                    for X in (16, 17): v.set(x * X, y, z, M + 'ochre_froglight' if X == 17 and z == z1 + 2 and 8 < y < 12 else BLACK[0] if y % 2 or X == 16 else DBRICK[0])
    # drives: three slots across the stern
    for x0, x1 in ((-9, -5), (-2, 2), (5, 9)):
        for x in range(x0, x1 + 1):
            for y in range(8, 13):
                rim = x in (x0, x1) or y in (8, 12); v.set(x, y, 23, BLACK[0] if rim else M + 'shroomlight')
                if rim: v.set(x, y, 24, BLACK[0])
    for x in (-5, -4, 4, 5):                                           # lamps of the bow, two by two
        k = v.skin(x, 11, -40, 'south'); v.set(*k, M + 'pearlescent_froglight')
    v.rooms = [('troop deck', 0, 5, 0), ('gun deck', 9, 9, -9), ('dormitory', 7, 9, 0), ('mess', 4, 9, 14), ('staff room', 3, 13, 8)]
    return v


# ================================================================ heighliner ================================================================
def heighliner():
    """Heighliner: a cut of the Guild's great cylinder around one docking hall. A place, not a craft: it never flies."""
    F, G = 8, 16; v = Ship('block_heighliner', [F, G], 34000); v.showy = True; cy = 19
    def oval(a, b, y0=cy):
        """Oval tunnel along z; a and b may depend on z."""
        def f(X, Y, Z):
            p, q = (a(Z) if callable(a) else a), (b(Z) if callable(b) else b); u, w = (X - .5) / p, (Y - y0) / q; r = np.sqrt(u * u + w * w) + 1e-9
            return (r - 1) * r / np.sqrt((u / p) ** 2 + (w / q) ** 2 + 1e-12)
        return f
    lip = lambda Z: np.maximum(0, -Z - 31); end = lambda Z: np.maximum(0, Z - 37)
    hull = inter(oval(lambda Z: 25 - lip(Z) * .55 - end(Z) * .9, lambda Z: 21 - lip(Z) * .55 - end(Z) * .9), plane(0, -1, 0, 0), plane(0, 0, -1, 36), plane(0, 0, 1, 46))
    hall = lambda d: oval(lambda Z: 18 - d + lip(Z) * .5, lambda Z: 16 - d + lip(Z) * .5)
    B = (-29, 0, -37, 30, 43, 48)
    MAIN, BAND, SEAM = TUFF, fam(C + 'polished_cut_andesite'), TBRICK
    v.sculpt(hull, B, lambda x, y, z: MAIN, shell=.8)
    ring = inter(grow(hull, 1), every('z', 12, 2, 1), plane(0, 0, -1, 28), plane(0, 0, 1, 40), plane(0, -1, 0, 0))
    v.sculpt(minus(ring, grow(hull, -.3)), B, lambda x, y, z: BAND, shell=None)
    v.sculpt(inter(hall(0), plane(0, 0, 1, 29)), (-29, 0, -36, 30, 43, 30), lambda x, y, z: (DBRICK if (z + 34) % 8 < 2 else BAND)[0], shell=.8)
    def coat(x, y, z, out):
        if not out: return None
        if z >= 44: return DARK if (x / 17) ** 2 + ((y - cy) / 13) ** 2 > .8 else CTUFF if zlib.crc32(f'{x // 6},{y // 4}'.encode()) % 3 == 0 else MAIN
        a = np.degrees(np.arctan2(y + .5 - cy, abs(x)))
        if z <= -33: return DARK
        if (z - 1) % 12 in (0, 1, 2): return None
        if -4 < a < 4 or 40 < a < 44: return SEAM
        if a > 82: return DARK
        if zlib.crc32(f'{int(a // 12)},{x > 0},{z // 6}'.encode()) % 5 == 0: return CTUFF
    v.paint(coat)
    # everything over the hall floor is cleared, whatever the ground looks like where it is placed
    inside = hall(.2)
    for x in range(-20, 21):
        for y in range(2, 38):
            for z in range(-36, 28):
                if v.get(x, y, z) is None and float(inside(np.float64(x + .5), np.float64(y + .5), np.float64(z + .5))) < 0: v.set(x, y, z, AIR)
    # ---- docking hall ----
    for x in range(-18, 19):                                             # the hollow under the floor is closed at the mouth
        for y in range(1, F):
            if v.isair(x, y, -36): v.set(x, y, -36, DARK[0])
    pad = lambda x, z: M + 'yellow_terracotta' if abs(x) == 10 and z % 6 < 4 and -33 < z < 19 else M + 'polished_deepslate' if x == 0 or z % 9 == 0 else D + 'industrial_iron_sheet_metal'
    v.deck(F, pad, DBRICK[0], (-17, 17, -36, 27))
    v.ramp(0, F, -37, 'north', 4, DARK, DARK[0], M + 'polished_blackstone_wall'); v.open = [(-26, 26, 0, 42, -50, -36)]
    for z in range(-32, 20, 6):
        for s in (-1, 1): v.set(s * 11, F, z, M + 'pearlescent_froglight')
    for z in range(-30, 27, 4):                                          # lamp lines along the vault
        for s in (-1, 1):
            for x in (6, 15):
                y = next(y for y in range(20, 40) if v.get(s * x, y, z) != AIR); v.set(s * x, y, z, M + 'pearlescent_froglight')
    # ---- upper level: galleries, balcony, Navigator's chamber ----
    CARP = lambda x, z: M + 'polished_deepslate' if (x + z) % 2 else M + 'deepslate_tiles'
    for s in (-1, 1): v.deck(G, CARP, TBRICK[0], (17, 24, -31, 27) if s > 0 else (-24, -17, -31, 27))
    v.deck(G, CARP, TBRICK[0], (-24, 24, 29, 43))
    BARS = D + 'industrial_iron_bars'
    for x in range(-17, 18):
        for z in range(20, 28):
            if v.get(x, G, z) == AIR and (z >= 24 or abs(x) >= 12): v.set(x, G, z, DBRICK[0] if z in (20, 24) else CARP(x, z))
    for x in range(-17, 18):
        z = 20 if abs(x) >= 12 else 24
        if v.isair(x, G + 1, z): v.set(x, G + 1, z, BARS)
    for s in (-1, 1):                                                    # two flights along the end wall
        d = 'east' if s > 0 else 'west'
        for i in range(8):
            x = s * (4 + i)
            for z in (21, 22, 23):
                v.set(x, F + 1 + i, z, st(DARK, d))
                if i: v.set(x, F + i, z, st(DARK, OPP[d], 'top'))
            for z in (20, 24):
                for y in (F + 1 + i, F + 2 + i):
                    if v.isair(x, y, z): v.set(x, y, z, BARS if y == F + 2 + i else DBRICK[0])
        for z in range(20, 25):                                          # closed under the steps
            for x in range(6, 12):
                for y in range(F + 1, x + 4):
                    if v.isair(s * x, y, z): v.set(s * x, y, z, DBRICK[0])
        for x in range(15, 20):                                          # balcony to gallery
            for z in (24, 25, 26):
                for y in (G + 1, G + 2, G + 3):
                    if v.get(s * x, y, z) is not None: v.set(s * x, y, z, AIR)
                v.set(s * x, G, z, CARP(x, z))
    for x in (-1, 0, 1):                                                 # balcony to the chamber
        for z in (27, 28, 29):
            for y in (G + 1, G + 2, G + 3): v.set(x, y, z, AIR)
            v.set(x, G, z, DBRICK[0])
    for x in range(-18, 19):
        if abs(x) > 5 and v.isair(x, F + 1, -36): v.set(x, F + 1, -36, BARS)
    for z in (-32, -31): v.wallz(z, G, TBRICK[0], (), h=9, x1=-25, x2=-18); v.wallz(z, G, TBRICK[0], (), h=9, x1=18, x2=25)
    v.wallz(28, G, TBRICK[0], (), h=9, x1=-25, x2=-17); v.wallz(28, G, TBRICK[0], (), h=9, x1=17, x2=25)
    for z in range(-29, 23):                                             # bay windows over the hall, portholes to space
        if (z + 34) % 8 < 2: continue
        for s in (-1, 1):
            for y in (G + 1, G + 2, G + 3):
                for x in range(16, 20):
                    if v.get(s * x, y, z) not in (None, AIR) and v.get(s * (x - 1), y, z) == AIR:
                        v.set(s * x, y, z, M + 'light_gray_stained_glass')
                        for q in range(x + 1, 20):
                            if v.get(s * q, y, z) == BAND[0]: v.set(s * q, y, z, AIR)
                        break
            if (z + 34) % 8 in (4, 5): v.side_windows(G + 2, (z,), M + 'orange_stained_glass')
    for z in range(-28, 24, 8):
        for s in (-1, 1):
            for k in (0, 1, 2):
                x = next((x for x in range(24, 18, -1) if v.isair(s * x, G + 1, z + k)), None)
                if x: v.set(s * x, G + 1, z + k, seat('orange'))
    # the Navigator: a tank of spice gas on a plinth. Clear glass to the passengers (north), dark behind; the creature
    # is not made of blocks: a marker only, dune_tank_creature.js (room nav_hold)
    cz = 37
    def pane(x, y, z):
        if z > cz: return DARK
        return (M + 'orange_stained_glass' if abs(x) == 4 else 'create:framed_glass',) * 3
    v.sculpt(ell(.5, 23.5, cz + .5, 5.6, 6.2, 5.6), B, pane, shell=.8)
    v.sculpt(inter(cyl('y', .5, cz + .5, 5, G + 1, G + 4)), B, lambda x, y, z: DARK, shell=None)
    for y in range(G + 1, G + 3): v.set(0, y, cz, M + 'shroomlight')
    for x in range(-5, 6):                  # the gas is explicit air: the bays already built lose their statue
        for z in range(cz - 5, cz + 6):
            for y in range(G + 4, 31):
                if v.get(x, y, z) is None and (x / 5.6) ** 2 + ((y + .5 - 23.5) / 6.2) ** 2 + ((z - cz) / 5.6) ** 2 < 1: v.set(x, y, z, AIR)
    for x in (-1, 0, 1):
        for z in (cz - 1, cz, cz + 1): v.set(x, G + 3, z, M + 'ochre_froglight')
    v.mark(0, G + 4, cz, 'nav_tank', 'nav_hold', 'yaw:180')
    for s in (-1, 1):
        for z in (33, 41):
            for y in range(G + 1, 40):
                if v.isair(s * 8, y, z): v.set(s * 8, y, z, IRON)
                else: break
    v.station('Navigator', 0, G + 1, 31, 'south', 'orange'); v.station('Steersman', -4, G + 1, 31, 'south', 'black', st(DARK, 'north', 'top')); v.station('Steersman 2', 4, G + 1, 31, 'south', 'black', st(DARK, 'north', 'top'))
    v.store(*[(s * 13, G + 1, z) for s in (-1, 1) for z in (33, 34)])
    v.lights(G, M + 'pearlescent_froglight', (-21, 21), range(-27, 27, 6)); v.lights(G, M + 'ochre_froglight', (-14, -7, 7, 14), (31, 35, 39)); v.lights(G, M + 'pearlescent_froglight', (-9, 0, 9), (25,))
    for z in (-33, -21, -9, 3, 15): v.set(0, F, z, M + 'pearlescent_froglight')
    v.rooms = [('docking hall', 5, F + 1, 0), ('gallery port', -21, G + 1, 0), ('gallery starboard', 21, G + 1, 0), ('balcony', 5, G + 1, 26), ('chamber', 10, G + 1, 36)]
    # the hall must really take a frigate
    ship = smugglers().b; miss = [k for k, t in ship.items() if t != AIR and v.get(k[0], k[1] + F + 1, k[2] - 8) not in (None, AIR)]
    if miss: raise SystemExit(f'the smugglers\' frigate does not fit in the hall: {len(miss)} cells, e.g. {miss[:4]}')
    zs = [k[2] for k, t in ship.items() if t != AIR]; print('frigate in the hall from z', min(zs) - 8, 'to', max(zs) - 8)
    return v


SHIPS = collections.OrderedDict(shuttle=shuttle, atreides=atreides, harkonnen=harkonnen, corrino=corrino, smugglers=smugglers, troop=troop, heighliner=heighliner)
def steady(p):
    """Same input, same file: the gzip header must not carry the time of the run."""
    raw = gzip.decompress(open(p, 'rb').read()); open(p, 'wb').write(gzip.compress(raw, mtime=0))

def main(a):
    only = plans = js = None; out = 'server/kubejs/data/dune/structure'; reps = []
    while a:
        k = a.pop(0)
        if k == '--only': only = a.pop(0).split(',')
        elif k == '--plan': plans = [int(i) for i in a.pop(0).split(',')]
        elif k == '--json': js = a.pop(0)
        else: out = k
    structlib.OUT = out; bad = 0
    if not os.environ.get('DUNE_CLIENT_DIR'): print('DUNE_CLIENT_DIR is not set: block ids are NOT compared with the jars')
    for n, f in SHIPS.items():
        if only and n not in only: continue
        v = f()
        if plans:
            for F in plans: plan(v, F)
        v.seal(); v.glaze(); v.seal()
        opened = pilot_view.open_view(v.b, [c for role, c, *_ in v.stations if role in ('Pilot', 'Copilot')], M + 'tinted_glass', recess=True); connect(v.b); r = check(v); reps.append(r)
        print(n, r['size'], r['blocks'], 'blocks,', r['block_entities'], 'block entities,', r['walkable'], 'walkable cells,', len(r['stations']), 'stations,', len(opened), 'blocks in front of the pilot turned into glass')
        for e in r['errors'][:25]: print('  ERROR', e)
        if len(r['errors']) > 25: print('  ...', len(r['errors']), 'errors')
        bad += len(r['errors'])
        if not r['errors'] or '--force' in sys.argv: structlib.T.save(v, v.name); steady(f'{out}/{v.name}.nbt')
    if js: json.dump(reps, open(js, 'w', newline='\n'), indent=1)
    if bad: sys.exit(f'{bad} errors: the faulty ships were not written')

if __name__ == '__main__': main([i for i in sys.argv[1:] if i != '--force'])
