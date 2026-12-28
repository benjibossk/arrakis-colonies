"""The sietch cistern and the qanat ring: known blocks, water that cannot leak, every part walkable, nothing floating,
the ring closed by the rule of the water barrier, the pumps fed, and most of what is seen made of mod blocks.
Usage: python -X utf8 tools/test_waterworks.py
Env: DUNE_CLIENT_DIR (client folder with versions/1.21.1/1.21.1.jar and mods/) to check the block states."""
import glob, json, os, sys, zipfile
import nbtlib
import place_waterworks as W
from voxkit import connect, props, sturdy

HERE = os.path.dirname(os.path.abspath(__file__))
KJS = os.path.join(HERE, '..', 'server', 'kubejs')
SIDES = ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1))
FAILS = []


def check(ok, msg):
    if not ok: FAILS.append(msg)


def read(name):
    f = nbtlib.load(f'{KJS}/data/dune/structure/{name}.nbt')
    pal = [str(p['Name']) + ('[' + ','.join(f'{k}={v}' for k, v in sorted(p['Properties'].items())) + ']' if 'Properties' in p else '') for p in f['palette']]
    return {tuple(int(c) for c in b['pos']): pal[int(b['state'])] for b in f['blocks']}


def built(v, joined=False):
    from chest_lids import lids
    lids(v.b)  # as save() does
    if not joined: connect(v.b)
    mn = [min(k[i] for k in v.b) for i in range(3)]
    return {(x - mn[0], y - mn[1], z - mn[2]): norm(st) for (x, y, z), st in v.b.items()}


def norm(st):
    n, p = props(st)
    return n + ('[' + ','.join(f'{k}={w}' for k, w in sorted(p.items())) + ']' if p else '')


def name(st): return st.split('[')[0]
def water(st): return st is not None and (name(st) == 'minecraft:water' or 'waterlogged=true' in st)


# ---------- 1. every block and every state exists ----------
def states(all_blocks):
    root = os.environ.get('DUNE_CLIENT_DIR')
    if not root: return print('  (states not checked: DUNE_CLIENT_DIR is not set)')
    src = {}
    for jar in [root + '/versions/1.21.1/1.21.1.jar'] + sorted(glob.glob(root + '/mods/*.jar')):
        z = zipfile.ZipFile(jar)
        for n in z.namelist():
            if n.startswith('assets/') and '/blockstates/' in n: src[n] = z
    scripts = ''.join(open(p, encoding='utf-8').read() for p in glob.glob(KJS + '/startup_scripts/*.js'))
    for st in sorted(all_blocks):
        n, p = props(st); ns, path = n.split(':')
        if ns == 'dune':
            check(f"'{n}'" in scripts and not p, f'unknown KubeJS block or state: {st}'); continue
        key = f'assets/{ns}/blockstates/{path}.json'
        if key not in src: check(False, f'unknown block: {st}'); continue
        j = json.loads(src[key].read(key)); known = {}
        def when(w):
            for k, val in w.items():
                if k in ('OR', 'AND'):
                    for x in val: when(x)
                else: known.setdefault(k, set()).update(str(val).lower().split('|'))
        for k in j.get('variants', {}):
            when(dict(kv.split('=') for kv in k.split(',') if '=' in kv))
        for part in j.get('multipart', []): when(part.get('when', {}))
        for k, val in p.items():
            # properties that change nothing to the model are absent from the blockstate file
            if k not in known:
                check(k == 'waterlogged' or (path == 'water' and k == 'level') or (path.endswith('door') and k in ('open', 'hinge'))
                      or (path.endswith('trapdoor') and k == 'powered'), f'{st}: no property {k}')
                continue
            boolean = known[k] <= {'true', 'false'} and val in ('true', 'false')
            check(val in known[k] or boolean or (path.endswith('_wall') and val == 'none'), f'{st}: {k}={val} is not one of {sorted(known[k])}')


# ---------- 2. water stays where it is ----------
def leaks(b, open_ends=False):
    """Water flows down and sideways: each of those cells must hold something that water cannot replace."""
    out, xmax = [], max(k[0] for k in b)
    for (x, y, z), st in b.items():
        if not water(st): continue
        for dx, dy, dz in SIDES + ((0, -1, 0),):
            q = (x + dx, y + dy, z + dz)
            o = b.get(q)
            if o is None and open_ends and dy == 0 and canal_end(b, x, y, z, dx, dz): continue
            if o is None or name(o) in ('minecraft:air', 'dune:glowglobe'): out.append(((x, y, z), q, o))
    return out


def canal_end(b, x, y, z, dx, dz):
    xs, zs = [k[0] for k in b], [k[2] for k in b]
    return (dx and x + dx in (min(xs) - 1, max(xs) + 1)) or (dz and z + dz in (min(zs) - 1, max(zs) + 1))


# ---------- 3. nothing floats ----------
def floating(b):
    solid = {k for k, st in b.items() if name(st) != 'minecraft:air'}
    seen = {k for k in solid if k[1] == 0}
    todo = list(seen)
    while todo:
        x, y, z = todo.pop()
        for dx, dy, dz in SIDES + ((0, 1, 0), (0, -1, 0)):
            q = (x + dx, y + dy, z + dz)
            if q in solid and q not in seen: seen.add(q); todo.append(q)
    bad = [(k, b[k]) for k in solid - seen if b[k] != 'dune:glowglobe']   # a glowglobe hangs on its suspensor
    for (x, y, z), st in b.items():
        if any(s in name(st) for s in ('sand', 'gravel', 'concrete_powder')) and not name(st).endswith(('_slab', '_stair', 'sandstone')):
            if name(b.get((x, y - 1, z), 'minecraft:air')) == 'minecraft:air': bad.append(((x, y, z), st))
    return bad


# ---------- 4. the player can walk it ----------
def passable(st):
    return st is None or name(st) in ('minecraft:air', 'dune:glowglobe') or name(st).endswith(('_door', 'ladder', 'hand_crank')) or name(st) == 'minecraft:water'


def walk(b, start, ground=None, jump=True):
    """Cells reached on foot: one block up, three down, one block jumped over, swimming, ladders.
    ground: everything under this height and outside the template is sand.
    jump=False: walking only, one goes up by a stair (from its low side) or a bottom slab."""
    mn = [min(k[i] for k in b) - 3 for i in range(3)]; mx = [max(k[i] for k in b) + 3 for i in range(3)]
    def at(x, y, z):
        st = b.get((x, y, z))
        if st is None and ground is not None and y < ground: return 'minecraft:sand'
        return st
    def stand(x, y, z):
        if not (passable(at(x, y, z)) and passable(at(x, y + 1, z))): return False
        here = at(x, y, z)
        if here and (water(here) or here.split('[')[0].endswith('ladder')): return True
        below = at(x, y - 1, z)
        return below is not None and (not passable(below) or water(below) or 'ladder' in below or (ground is not None and y == ground))
    def step(q, dx, dz):
        st = at(q[0], q[1] - 1, q[2]) or ''
        high = {(1, 0): 'east', (-1, 0): 'west', (0, 1): 'south', (0, -1): 'north'}[(dx, dz)]
        return ('_stairs' in st and f'facing={high}' in st and 'half=bottom' in st) or ('_slab' in st and 'type=bottom' in st)
    seen, todo = {start}, [start]
    while todo:
        x, y, z = todo.pop()
        climbing = water(at(x, y, z)) or 'ladder' in (at(x, y, z) or '')
        moves = []
        if climbing: moves += [(x, y + 1, z), (x, y - 1, z)]
        for dx, _, dz in SIDES:
            for dy in (1, 0, -1, -2, -3):
                if dy == 1 and not passable(at(x, y + 2, z)): continue
                if dy == 1 and not jump and not step((x + dx, y + 1, z + dz), dx, dz): continue
                if dy < 0 and not all(passable(at(x + dx, h, z + dz)) for h in range(y + dy + 2, y + 2)): continue   # no drop through a floor
                moves.append((x + dx, y + dy, z + dz))
            if jump and passable(at(x + dx, y, z + dz)) and passable(at(x + dx, y + 1, z + dz)) and passable(at(x + dx, y + 2, z + dz)):
                moves.append((x + 2 * dx, y, z + 2 * dz))
        for q in moves:
            if q not in seen and all(mn[i] <= q[i] <= mx[i] for i in range(3)) and stand(*q): seen.add(q); todo.append(q)
    return seen


# ---------- 5. the rule of the water barrier: from inside, on dry columns only, one must not get out ----------
def held(b, start):
    """A column is wet when its highest block that stops movement is water (not a roof, a bridge or a waterlogged block)."""
    top = {}
    for (x, y, z), st in b.items():
        n = name(st)
        if n == 'minecraft:air' or n == 'dune:glowglobe' or n.endswith('ladder') and not water(st): continue
        if y > top.get((x, z), (-1, ''))[0]: top[(x, z)] = (y, n)
    xs, zs = [k[0] for k in b], [k[2] for k in b]
    seen, todo = {start}, [start]
    while todo:
        x, z = todo.pop()
        for dx, _, dz in SIDES:
            q = (x + dx, z + dz)
            if q in seen or top.get(q, (0, ''))[1] == 'minecraft:water': continue
            if not (min(xs) - 1 <= q[0] <= max(xs) + 1 and min(zs) - 1 <= q[1] <= max(zs) + 1): return False
            seen.add(q); todo.append(q)
    return len(seen) >= 25


def pumps_fed(b):
    """(pumps turning by a water wheel and piped at both ends near the canal, all pumps)."""
    good = []
    pumps = [(k, props(st)[1]['facing']) for k, st in b.items() if name(st) == 'create:mechanical_pump']
    canal = [k for k, st in b.items() if name(st) == 'minecraft:water']
    for (x, y, z), f in pumps:
        dx, dy, dz = W.OFF[f]
        piped = all('pipe' in b.get((x + s * dx, y + s * dy, z + s * dz), '') for s in (1, -1))
        cog = b.get((x, y + 1, z), '')
        axis = 'x' if f in ('east', 'west') else 'z'
        wheel = any('water_wheel' in b.get((x + s * (axis == 'x'), y + 1, z + s * (axis == 'z')), '') for s in (1, -1))
        near = any(abs(cx - x) <= 3 and abs(cz - z) <= 3 and abs(cy - y) <= 4 and cy <= 2 for cx, cy, cz in canal)
        if piped and 'cogwheel' in cog and f'axis={axis}' in cog and wheel and near: good.append((x, y, z))
    return good, pumps


# ---------- 6. share of mod blocks among what is seen ----------
def share(b):
    seen = mod = 0
    for (x, y, z), st in b.items():
        n = name(st)
        if n in ('minecraft:air', 'minecraft:water'): continue
        for dx, dy, dz in SIDES + ((0, 1, 0), (0, -1, 0)):
            o = b.get((x + dx, y + dy, z + dz))
            if o is not None and not sturdy(o, 'up'):
                seen += 1; mod += not n.startswith('minecraft:'); break
    return mod / seen, seen


def main():
    fresh = {k: built(v, k == 'qanat_barrier_ring') for k, v in W.templates().items()}
    T = {}
    for k, b in fresh.items():
        path = f'{KJS}/data/dune/structure/{k}.nbt'
        if not os.path.exists(path): check(False, f'{k}: no .nbt, run tools/place_waterworks.py'); T[k] = b; continue
        T[k] = read(k)
        check(T[k] == b, f'{k}.nbt is not what tools/place_waterworks.py writes')
    states({s for b in T.values() for s in b.values()})
    ends = {'qanat_barrier_straight', 'qanat_barrier_corner', 'qanat_barrier_bridge'}
    for k, b in T.items():
        if k != 'qanat_barrier_pump':   # it stands on the lip of a full canal
            l = leaks(b, open_ends=k in ends)
            check(not l, f'{k}: water leaks, {len(l)} places, first {l[:3]}')
        f = floating(b)
        check(not f, f'{k}: floating {f[:4]}')
        by_water = [(p, s) for p, s in b.items() if s == 'dune:glowglobe' and any(water(b.get((p[0] + d[0], p[1] + d[1], p[2] + d[2]))) for d in SIDES + ((0, 1, 0),))]
        check(not by_water, f'{k}: glowglobe washed away {by_water[:3]}')
        ratio, n = share(b)
        print(f'  {k}: {ratio:.0%} of {n} visible blocks come from mods')
        check(ratio >= .6, f'{k}: mod blocks {ratio:.0%} < 60%')

    # the cistern: from the lock to the three rooms, around the basin, down to the water and back
    c = T['sietch_cistern']
    o = tuple(-min(k[i] for k in W.cistern().b) for i in range(3))
    def p(x, y, z): return (x + o[0], y + o[1], z + o[2])
    got = walk(c, p(10, 8, 27))
    goals = {'workshop': p(-3, 8, 10), 'garden': p(5, 9, -3), 'quarters': p(23, 8, 10), 'north walk': p(10, 8, 1), 'south walk': p(10, 8, 19),
             'west walk': p(1, 8, 10), 'east walk': p(19, 8, 10), 'west water': p(4, 4, 8), 'east water': p(16, 4, 12)}
    goals['garden'] = p(5, 8, -3)
    for n, q in goals.items(): check(q in got, f'cistern: {n} cannot be reached')
    check(p(10, 8, 27) in walk(c, p(10, 4, 6)), 'cistern: who falls in the water cannot get back')

    # a ladder needs a full face behind it: a pipe or a wall there and the game drops the ladder as it places the template
    for k, b in T.items():
        for (x, y, z), st in b.items():
            if not name(st).endswith('ladder'): continue
            dx, dz = {'south': (0, -1), 'north': (0, 1), 'east': (-1, 0), 'west': (1, 0)}[props(st)[1]['facing']]
            back = name(b.get((x + dx, y, z + dz), 'minecraft:air'))
            check(back != 'minecraft:air' and not any(w in back for w in ('pipe', 'pump', '_wall', 'slab', 'water', 'glass_pane', 'cogwheel', 'lantern', 'ladder', 'bars')),
                  f'{k}: the ladder at {(x, y, z)} hangs on {back}')

    # the ring: closed, one can get in by jumping the gap of the bridge, and a dry length opens it
    ring = T['qanat_barrier_ring']
    check(held(ring, (12, 12)), 'ring: the barrier does not hold')
    broken = W.ring([('dry', x, z, r) if (x, z) == (5, 0) else (n, x, z, r) for n, x, z, r in W.RING])
    check(not held(built(broken, True), (12, 12)), 'ring: a dry length should open the barrier')
    got = walk(ring, (8, 3, 28), ground=3)
    check((12, 3, 12) in got, 'ring: the inside cannot be reached')
    good, pumps = pumps_fed(ring)
    check(len(good) == 4 == len(pumps), f'ring: pumps fed {len(good)} of {len(pumps)}')

    for f in FAILS: print('FAIL', f)
    print('OK' if not FAILS else f'{len(FAILS)} failure(s)')
    return 1 if FAILS else 0


if __name__ == '__main__':
    sys.exit(main())
