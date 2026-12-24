"""Checks shared by the block-built ships that players will assemble with Create Aeronautics / Sable.

A ship is a voxkit `V` with a few declarations (stations, controls, parts, walkways). `check(ship)` returns (errors, facts):
one connected mass, no forbidden block, every id and property known by the installed jars, moving parts held by their
joints only, every station reachable on foot from the ground with room for the head, no fall of two blocks or more,
light, and the mass computed from the block tags of Sable.

The walk works on half blocks with a body one block wide and two blocks high (a real player is 0.6 x 1.8): what passes here
passes in the game. Railings, bars and panes count as full blocks, a step up is half a block at most: no jump needed."""
import os, re, io, json, glob, zipfile, functools
from collections import deque, Counter
import numpy as np
from voxkit import props, AIR
import ship_render

MODS = os.environ.get('DUNE_MODS_DIR', 'D:/Dev/dune-modpack/server/mods')
VANILLA = os.environ.get('DUNE_VANILLA_JAR', (os.environ.get('DUNE_CLIENT_DIR') or 'D:/Dev/dune-client') + '/versions/1.21.1/1.21.1.jar')
N6 = ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))
FALLING = re.compile(r'(^|_)(sand|gravel|red_sand|spice_sand|concrete_powder|anvil|dragon_egg|scaffolding|pointed_dripstone|suspicious_\w+)$')
FLUID = re.compile(r'^(water|lava|bubble_column|kelp\w*|seagrass|\w*water_cauldron|lava_cauldron)$')
ENTITY = re.compile(r'(chest|barrel|vault|tank|sign|banner|furnace|smoker|hopper|lectern|placard|nixie_tube|display_board|bell|brewing_stand|dispenser|dropper|_bed|shulker_box|campfire|'
                    r'bearing|steering_wheel|throttle_lever|winch|connector|assembler|burner|engine|skull|_head|decorated_pot|jukebox|beacon|enchanting_table|crafter|shelf)$')
LIGHT = re.compile(r'(lamp|lantern|glowstone|shroomlight|froglight|torch|end_rod|copper_bulb)$')
OPEN = re.compile(r'(_door|ladder|_carpet|_button|lever|pressure_plate|_lamp|lantern|_sign|_torch|tripwire_hook)$')


BED = {'facing': {'north', 'south', 'east', 'west'}, 'part': {'head', 'foot'}}     # drawn by an entity: nothing in the blockstate file


@functools.lru_cache(None)
def library():
    """Blockstates and block tags of the installed jars, nested ones included."""
    states, tags = {}, {}
    def scan(z):
        for n in z.namelist():
            m = re.match(r'assets/([^/]+)/blockstates/(.+)\.json$', n)
            if m: states[f'{m[1]}:{m[2]}'] = z.read(n)
            m = re.match(r'data/([^/]+)/tags/block/(.+)\.json$', n)
            if m:
                j = json.loads(z.read(n)); t = tags.setdefault(f'{m[1]}:{m[2]}', ([], []))
                t[0].extend(v if isinstance(v, str) else v['id'] for v in j.get('values', [])); t[1].extend(v if isinstance(v, str) else v['id'] for v in j.get('remove', []))
            if n.endswith('.jar'): scan(zipfile.ZipFile(io.BytesIO(z.read(n))))
    if not os.path.exists(VANILLA) or not glob.glob(MODS + '/*.jar'): return None
    for f in [VANILLA] + sorted(glob.glob(MODS + '/*.jar')): scan(zipfile.ZipFile(f))
    return states, tags


@functools.lru_cache(None)
def members(tag):
    _, tags = library(); out = set()
    for v in tags.get(tag, ((), ()))[0]: out |= members(v[1:]) if v.startswith('#') else {v}
    for v in tags.get(tag, ((), ()))[1]: out -= members(v[1:]) if v.startswith('#') else {v}
    return frozenset(out)


def mass(st):
    """Sable mass of a block, in kpg: 1 unless a tag says otherwise. The lightest tag wins, as super_light has the priority."""
    nm, p = props(st); w = 1.
    for t, v in (('super_heavy', 4), ('heavy', 2), ('light', .5), ('super_light', .25), ('weightless', 0)):
        if nm in members('sable:' + t): w = v
    return w * (2 if p.get('type') == 'double' else 1)


@functools.lru_cache(None)
def known(nm):
    j = json.loads(library()[0][nm]); out = {}
    def add(k, v): out.setdefault(k, set()).update(str(v).lower().split('|'))
    def when(w):
        for k, v in w.items():
            if k in ('OR', 'AND'): [when(q) for q in v]
            else: add(k, v)
    for k in j.get('variants', {}):
        for kv in k.split(','):
            if '=' in kv: add(*kv.split('='))
    for q in j.get('multipart', []): when(q.get('when', {}))
    return out


def state_errors(states):
    out = []
    for st in sorted(states):
        nm, p = props(st)
        if nm not in library()[0]: out.append(f'unknown block {nm}'); continue
        k = BED if nm.endswith('_bed') else known(nm)
        for a, b in p.items():
            if a not in k: out.append(f'{nm}: property {a} is not in its blockstate')
            elif b not in k[a] and not (k[a] <= {'true'} or k[a] <= {'false'}) and 'none' not in b: out.append(f'{nm}: {a}={b} not in {sorted(k[a])}')
    return out


def collision(st):
    """2x2x2 occupancy of a block for the walk."""
    nm, p = props(st); k = nm.split(':')[1]; m = np.zeros((2, 2, 2), bool)
    if nm == AIR or OPEN.search(k) or k.endswith('trapdoor') and p.get('open') == 'true': return m
    if k.endswith('_slab') or k.endswith(('_stairs', '_stair')) and 'catwalk' not in k: return ship_render.shape(nm, p)[::2, ::2, ::2]
    if k.endswith('_seat') or k.endswith('trapdoor') and p.get('half', 'bottom') == 'bottom': m[:, 0] = True; return m
    if k.endswith('catwalk') or k.endswith('trapdoor'): m[:, 1] = True; return m
    m[:] = True; return m


class Walk:
    """Flood of the places a player can stand, from the ground around the ship. Units: half blocks."""
    PAD = 3
    def __init__(s, b):
        c = np.array(list(b)); s.o = c.min(0) - s.PAD; s.o[1] = c[:, 1].min(); s.n = (c.max(0) - s.o + 1 + s.PAD) * 2
        s.occ = np.zeros(s.n, bool); s.lad = set(); cache = {}
        for (x, y, z), st in b.items():
            i, j, k = 2 * (np.array((x, y, z)) - s.o)
            if st not in cache: cache[st] = collision(st)
            s.occ[i:i + 2, j:j + 2, k:k + 2] = cache[st]
            if props(st)[0].endswith('ladder'): s.lad.add((i // 2, j // 2, k // 2))
        s.falls = []; s.seen = s.flood()
    def clear(s, i, j, k, h=4): return i >= 0 and k >= 0 and i + 2 <= s.n[0] and k + 2 <= s.n[2] and not s.occ[i:i + 2, j:j + h, k:k + 2].any()
    def stand(s, i, j, k): return j == 0 or s.occ[i:i + 2, j - 1, k:k + 2].any()
    def ladder(s, i, j, k): return i % 2 == 0 and k % 2 == 0 and ((i // 2, j // 2, k // 2) in s.lad or (i // 2, (j - 1) // 2, k // 2) in s.lad)
    def rung(s, i, y, k):
        """Letting go of a ladder is a choice, not a fall, when the same ladder also goes down to that floor."""
        return s.ladder(i, y, k)
    def flood(s):
        q = deque([(0, 0, 0)]); seen = {(0, 0, 0)}
        def go(t):
            if t not in seen: seen.add(t); q.append(t)
        while q:
            i, j, k = q.popleft(); lad = s.ladder(i, j, k)
            if lad:
                for d in (1, -1):
                    t = (i, j + d, k)
                    if t[1] >= 0 and s.clear(*t) and (s.ladder(*t) or s.stand(*t)): go(t)
            for di, dk in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                a, c = i + di, k + dk
                if a < 0 or c < 0 or a + 2 > s.n[0] or c + 2 > s.n[2]: continue
                if not s.clear(a, j, c):
                    if s.clear(a, j + 1, c) and s.stand(a, j + 1, c) and s.clear(i, j + 1, k) and (s.stand(i, j, k) or lad): go((a, j + 1, c))
                    continue
                y = j
                while not s.stand(a, y, c) and not s.ladder(a, y, c): y -= 1
                if j - y >= 4 and not (lad and j - y <= 8 and s.rung(i, y, k)): s.falls.append((s.world(i, j, k), (j - y) / 2)); continue
                go((a, y, c))
        return seen
    def world(s, i, j, k): return (float(i / 2 + s.o[0]), float(j / 2 + s.o[1]), float(k / 2 + s.o[2]))
    def near(s, x, y, z, d=1):
        """Is a standing place found on the block, or next to it?"""
        i, j, k = 2 * (np.array((x, y, z)) - s.o)
        return any((i + a, j + h, k + c) in s.seen for a in range(-2 * d, 2 * d + 1) for c in range(-2 * d, 2 * d + 1) for h in (-1, 0, 1, 2) if abs(a) + abs(c) <= 2 * d)
    def head(s, i, j, k):
        h = 0
        while j + h < s.n[1] and not s.occ[i:i + 2, j + h, k:k + 2].any(): h += 1
        return h / 2 if j + h < s.n[1] else 99


def components(cells):
    left = set(cells); out = []
    while left:
        q = [left.pop()]; c = set(q)
        while q:
            x, y, z = q.pop()
            for a, e, f in N6:
                t = (x + a, y + e, z + f)
                if t in left: left.remove(t); c.add(t); q.append(t)
        out.append(c)
    return sorted(out, key=len, reverse=True)


def check(v, max_blocks, max_entities=16):
    b = {k: st for k, st in v.b.items() if st != AIR}; err = []; cnt = Counter(props(st)[0] for st in b.values())
    comp = components(b)
    if len(comp) > 1: err.append(f'{len(comp)} separate pieces: ' + '; '.join(f'{len(c)} at {min(c)} {b[min(c)]}' for c in comp[1:9]))
    for nm in cnt:
        k = nm.split(':')[1]
        if FALLING.search(k): err.append(f'falling block {nm}')
        if FLUID.search(k): err.append(f'fluid {nm}')
        if nm.split(':')[0] in ('minecolonies', 'structurize', 'domum_ornamentum'): err.append(f'colony block {nm}')
    if any('waterlogged=true' in st for st in b.values()): err.append('waterlogged block')
    ent = sum(n for nm, n in cnt.items() if ENTITY.search(nm.split(':')[1]))
    if ent > max_entities: err.append(f'{ent} block entities, limit {max_entities}')
    if len(b) > max_blocks: err.append(f'{len(b)} blocks, limit {max_blocks}')
    lib = library()
    if lib: err += state_errors(set(b.values()))
    else: err.append('jars not found: set DUNE_CLIENT_DIR and DUNE_MODS_DIR, the block ids are not checked')
    # moving parts: held by the joints, and by nothing else
    for name, (cells, joints) in v.parts.items():
        cells = set(cells) & set(b); joints = set(joints)
        if not cells or not joints <= set(b): err.append(f'part {name}: empty, or joint missing'); continue
        hull = set(b) - cells
        touch = {(x + a, y + e, z + f) for x, y, z in cells for a, e, f in N6} & hull
        if not touch <= joints: err.append(f'part {name}: also touches the hull at {sorted(touch - joints)[:4]}')
        if not touch: err.append(f'part {name}: not held')
        if len(components(cells)) > 1: err.append(f'part {name}: in {len(components(cells))} pieces')
    w = Walk(b)
    for role, x, y, z in v.stations:
        nm = props(b.get((x, y, z), AIR))[0]
        if not nm.endswith('_seat'): err.append(f'station {role}: no seat at {(x, y, z)} but {nm}'); continue
        if not w.near(x, y, z): err.append(f'station {role} at {(x, y, z)} is not reachable from the ground')
        if (x, y + 1, z) in b and collision(b[x, y + 1, z]).any(): err.append(f'station {role}: no room for the head at {(x, y + 1, z)}')
    for what, x, y, z in v.controls:
        if b.get((x, y, z), AIR) != AIR: err.append(f'control spot {what} at {(x, y, z)} is not free')
        if 'brass_sheet_metal' not in b.get((x, y - 1, z), ''): err.append(f'control spot {what}: no brass plate under {(x, y, z)}')
        if not any(max(abs(x - a), abs(z - c)) <= 2 and abs(y - q) <= 1 for _, a, q, c in v.stations) or not w.near(x, y, z): err.append(f'control spot {what} at {(x, y, z)}: out of reach')
    low = {}
    for name, (x1, y, z1, x2, z2), need in v.walkways:
        got = []; miss = []
        for x in range(x1, x2 + 1):
            for z in range(z1, z2 + 1):
                i, j, k = 2 * (np.array((x, y, z)) - w.o)
                if (i, j, k) in w.seen: got.append(w.head(i, j, k))
                else: miss.append((x, z))
        low[name] = min(got, default=0)
        if miss: err.append(f'walkway {name}: cannot stand at y={y}, x,z = {miss[:8]}{"..." if len(miss) > 8 else ""}')
        if got and min(got) < need: err.append(f'walkway {name}: headroom {min(got)}, wanted {need}')
    if w.falls: err.append(f'{len(w.falls)} places to fall from, first: ' + ', '.join(f'{p} drop {d}' for p, d in w.falls[:5]))
    lamps = [k for k, st in b.items() if LIGHT.search(props(st)[0]) and 'lit=false' not in st]
    dark = [(x, y, z) for name, (x1, y, z1, x2, z2), _ in v.walkways for x in range(x1, x2 + 1) for z in range(z1, z2 + 1) if min((abs(x - a) + abs(y + 1 - q) + abs(z - c) for a, q, c in lamps), default=99) > 8]
    if dark: err.append(f'{len(dark)} dark floor blocks, first {dark[0]}')
    c = np.array(list(b)); m = sum(mass(st) for st in b.values()) if lib else 0
    gas = sum(v.gas.values())
    facts = {'size': tuple(int(q) for q in c.max(0) - c.min(0) + 1), 'min': tuple(int(q) for q in c.min(0)), 'blocks': len(b), 'mass': m, 'entities': ent, 'lamps': len(lamps), 'kinds': len(cnt), 'headroom': low, 'gas': gas,
             'standing': len({(i // 2, j, k // 2) for i, j, k in w.seen if j}), 'parts': {n: len(set(q[0]) & set(b)) for n, q in v.parts.items()}}
    return err, facts
