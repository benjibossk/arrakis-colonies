"""Checks shared by test_no_ship.py, test_crushers.py, test_jacurutu.py and test_tleilax_lab.py: the .nbt is what
the generator writes, every block and state exists, nothing floats, no water leaks, every room is reached on foot from
the ground, doors are usable, no dark corner, mostly mod blocks, loot tables exist. Each test then spoils its own build
on purpose and demands that the check notices. Env: DUNE_CLIENT_DIR, to check the block states."""
import json, os, sys
import test_waterworks as T
from voxkit import connect, props, sturdy

SIX = ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1), (0, 1, 0), (0, -1, 0))
_PASS = T.passable
T.passable = lambda st: _PASS(st) or st.split('[')[0].endswith('_carpet')
MODELLESS = ('minecraft:chest[', 'minecraft:decorated_pot[')


def opaque(st):
    return st is not None and all(sturdy(st, d) for d in ('north', 'south', 'east', 'west', 'up'))


def light(b):
    lit = {}
    for k, st in b.items():
        n = st.split('[')[0]
        if n == 'dune:glowglobe' or 'froglight' in n or n.endswith('_lamp') and 'lit=true' in st or n == 'minecraft:lantern': lit[k] = 15
        elif n == 'minecraft:soul_lantern': lit[k] = 10
    todo = sorted(lit, key=lambda k: -lit[k])
    for k in todo:
        v = lit[k] - 1
        if v < 1: continue
        for d in SIX:
            q = (k[0] + d[0], k[1] + d[1], k[2] + d[2])
            if lit.get(q, 0) < v and q in b and not opaque(b[q]): lit[q] = v; todo.append(q)
    return lit


def bad_doors(b):
    out, n = [], 0
    for (x, y, z), st in b.items():
        name, p = props(st)
        if not name.endswith('_door') or p.get('half') != 'lower': continue
        n += 1
        dx, dz = (0, 1) if p['facing'] in ('north', 'south') else (1, 0)
        ok = 'half=upper' in b.get((x, y + 1, z), '') and sturdy(b.get((x, y - 1, z)), 'up')
        ok = ok and all(T.passable(b.get((x + s * dx, y + h, z + s * dz))) for s in (1, -1) for h in (0, 1))
        # on each side of the leaf: a wall, or the second leaf of a double door
        for s in (1, -1):
            o = b.get((x + s * dz, y, z + s * dx))
            ok = ok and o is not None and (not T.passable(o) or '_door' in o)
        if not ok: out.append((x, y, z))
    return out, n


def open_to_sky(b):
    """The cells a draught from outside reaches, doors shut."""
    mx = [max(k[i] for k in b) + 1 for i in range(3)]
    start = (-1, mx[1], -1)
    seen, todo = {start}, [start]
    while todo:
        k = todo.pop()
        for d in SIX:
            q = (k[0] + d[0], k[1] + d[1], k[2] + d[2])
            if q not in seen and all(-1 <= q[i] <= mx[i] for i in range(3)) and b.get(q, 'minecraft:air') == 'minecraft:air':
                seen.add(q); todo.append(q)
    return seen


def problems(b, spec, at):
    """What is wrong with the blocks b (template coordinates), as short sentences."""
    bad = []
    l = T.leaks(b)
    if l: bad.append(f'water leaks, {len(l)} places, first {l[:3]}')
    f = T.floating(b)
    if f: bad.append(f'floating: {len(f)}, first {f[:6]}')
    seen = T.walk(b, at(*spec['start']), ground=spec['ground'])
    for name, cell in spec['rooms'].items():
        if at(*cell) not in seen: bad.append(f'not reached on foot: {name} {cell}')
    if spec.get('sealed'):
        out = open_to_sky(b)
        for name, cell in spec['rooms'].items():
            if name not in spec.get('open', ()) and at(*cell) in out: bad.append(f'a hole in the walls: {name} {cell}')
    d, n = bad_doors(b)
    if d or n < spec['doors']: bad.append(f'doors: {n}, unusable {d}')
    facing = {'north': (0, -1), 'south': (0, 1), 'west': (-1, 0), 'east': (1, 0)}
    shut = []
    for (x, y, z), st in b.items():
        if st.startswith('minecraft:chest['):
            dx, dz = facing[props(st)[1]['facing']]
            if not T.passable(b.get((x + dx, y, z + dz))): shut.append((x, y, z))
    if shut: bad.append(f'chest facing a wall: {shut}')
    lit = light(b)
    inside = [k for k in seen if k in b and any(b.get((k[0], y, k[2]), 'minecraft:air') != 'minecraft:air' for y in range(k[1] + 2, k[1] + 30))]
    dark = [k for k in inside if lit.get(k, 0) < 4 and not T.water(b.get(k))]
    if dark: bad.append(f'dark (under 4): {len(dark)} cells of {len(inside)}, first {sorted(dark)[:6]}')
    share, _ = T.share(b)
    if share < spec['share']: bad.append(f'mod blocks: only {share:.0%} of what is seen')
    return bad, (len(seen), len(inside), share)


def run(v, name, spec, defects):
    """spec: start (ground cell outside), ground (template height of the outside floor), rooms {name: cell}, doors, share,
    sealed (no room may breathe the outside air with the doors shut);
    cells are in the coordinates of the generator. defects: [(label, expected word, function that spoils a copy)]."""
    mn = [min(k[i] for k in v.b) for i in range(3)]
    at = lambda x, y, z: (x - mn[0], y - mn[1], z - mn[2])
    fails = []
    fresh = T.built(v)
    b = T.read(name)
    if b != fresh: fails.append(f'{name}.nbt is not what the generator writes')
    T.FAILS.clear()
    T.states({s for s in b.values() if not s.startswith(MODELLESS) and '_wall_banner[' not in s})
    fails += T.FAILS
    for st in v.nbt.values():
        if st[0] != '#' and not os.path.exists(f'{T.KJS}/data/dune/loot_table/chests/{st}.json'): fails.append(f'no loot table {st}')
    if not v.nbt: fails.append('no chest')
    if len(v.ent) != spec.get('markers', 0): fails.append(f'markers: {len(v.ent)}, the place takes {spec.get("markers", 0)}')
    got, (reached, inside, share) = problems(b, spec, at)
    fails += got
    for label, word, spoil in defects:
        c = dict(b); spoil(c, at)
        caught = [m for m in problems(c, spec, at)[0] if word in m]
        print(f'  defect "{label}": ' + (f'caught ({caught[0][:70]})' if caught else 'NOT CAUGHT'))
        if not caught: fails.append(f'the test does not notice: {label}')
    size = [max(k[i] for k in b) + 1 for i in range(3)]
    print(f'{name}: size {size}, {len(b)} blocks, {reached} cells reached, {inside} roofed, mod share {share:.0%}')
    for m in fails: print('FAIL', m)
    print('OK' if not fails else f'{len(fails)} failure(s)')
    return not fails


def no_light(c, at):
    """Every lamp, globe and lantern is replaced by iron."""
    for k, st in list(c.items()):
        n = st.split('[')[0]
        if n == 'dune:glowglobe' or 'froglight' in n or n.endswith(('_lamp', 'lantern')): c[k] = 'create:industrial_iron_block'


def plain(c, at):
    """The mod blocks are replaced by stone."""
    for k, st in list(c.items()):
        n = st.split('[')[0]
        if n.startswith(('create:', 'createdeco:')) and not n.endswith(('_door', '_trapdoor', '_ladder', '_lamp', '_stairs')): c[k] = 'minecraft:stone'
