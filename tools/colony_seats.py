"""Seats of power: the one building of each House where the chief of a village sits (naib's hall, residency, throne room).
usage : python -X utf8 tools/colony_seats.py <blueprints folder|-> <structures folder|-> [style]
Every seat has three sizes on the same ground: 1 village, 2 town, 3 capital. Each size is written twice:
 - decorations/seat/seat<n>.blueprint, an upgradable MineColonies decoration (a builder raises it, then upgrades it);
 - seat_<style>_<n>.nbt, a structure for world generation, foundations included, with markers for the people.
The markers carry seat_chief, seat_guard, seat_folk or seat_duel, never dune_spawn: the script that raises the village decides who stands there.
The drawings live in tools/seat_*.py. Same axes as colony_styles.py: north (z 0) is the street, y1 the floor, y2 the first block above."""
import collections, glob, gzip, importlib, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import colony_styles as cs
import nbtrw
from colony_styles import AIR, SUB, SOLID, DIR, OPP

THIN = re.compile(cs.THIN.pattern.replace('air$', ':air$'))    # 'dunemm:rocksand_stair' ends with air too

SX, SZ, CX = 45, 47, 22                                 # same ground for all: the site of a village can take any House
ANCHOR = (15, 2, 1)
HALF = 6                                                # the duel floor is a square of 2 * HALF + 1 clear blocks
LIT = {'lantern': 15, 'glowstone': 15, 'sea_lantern': 15, 'campfire': 15, 'iron_lamp': 15, 'shroomlight': 15, 'soul_lantern': 10, 'candle': 9, 'brazier': 15}
YAW = {'south': 0, 'west': 90, 'north': 180, 'east': -90}


class Seat(cs.Plan):
    def __init__(s, style, n, base):
        super().__init__(None, 'decorations/seat/seat', '', SX, SZ, ANCHOR)
        s.b.clear(); s.style, s.n, s.base, s.people, s.duel = style, n, base, [], None

    def get(s, x, y, z): return s.b.get((x, y, z), SUB)
    def body(s, x, y, z, facing, tag): s.people.append((x, y, z, facing, tag))      # y = where the feet are

    def ground(s, x1, z1, x2, z2, st, tall=9):
        """Paved ground in front of the building, with free air above it."""
        for x in range(x1, x2 + 1):
            for z in range(z1, z2 + 1):
                s.set(x, 1, z, st)
                for y in range(2, 2 + tall): s.b.setdefault((x, y, z), AIR)

    def sign(s, foot):
        """The post that carries the plan: same place in the three sizes."""
        x, y, z = ANCHOR; s.set(x, y, z + 1, foot); s.set(x, 1, z + 1, foot); s.b.setdefault((x, 1, z), foot)
        s.set(x, y, z, 'minecolonies:decorationcontroller[facing=north,mirror=false,waterlogged=false]')

    def finish(s):
        s.tag(ANCHOR[0], 1, ANCHOR[2], 'groundlevel'); s.sy = max(k[1] for k in s.b) + 1
        for x in range(SX):                             # fill under every floor and wall
            for z in range(SZ):
                if s.get(x, 1, z) != SUB: s.b[(x, 0, z)] = SOLID
        return s

    def tile(s, prov, path, name, pack):
        return {'id': [8, 'minecolonies:decorationcontroller'], 'Item': [8, ''], 'path': [8, path], 'pack': [8, pack], 'name': [8, name], 'level': [3, s.n], 'facing': [3, 2], 'blueprintDataProvider': [10, prov]}


# ---------------------------------------------------------------- built halls: masses, rooms dug in them, then a skin on every bare face
SIX = ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1), (0, 1, 0), (0, -1, 0))


class Shell:
    """mass[cell] = part name, room[cell] = room name. A room cell named 'open' is a hole to the outside: no wall is built round it."""
    def __init__(s, p): s.p, s.mass, s.room = p, {}, {}

    def box(s, x1, y1, z1, x2, y2, z2, part='wall'):
        for x in range(max(0, x1), min(SX - 1, x2) + 1):
            for z in range(max(0, z1), min(SZ - 1, z2) + 1):
                for y in range(y1, y2 + 1): s.mass[(x, y, z)] = part

    def batter(s, x1, z1, x2, z2, y1, y2, k=(3, 3, 3, 3), part='wall'):
        """Leaning mass: k = layers per block of setback, north, south, west, east (99 = upright)."""
        for y in range(y1, y2 + 1):
            n, so, w, e = ((y - y1) // q for q in k); s.box(x1 + w, y, z1 + n, x2 - e, y, z2 - so, part)

    def where(s, f, part='wall', top=30):
        for x in range(SX):
            for z in range(SZ):
                for y in range(1, top):
                    if f(x, y, z): s.mass[(x, y, z)] = part

    def dig(s, x1, y1, z1, x2, y2, z2, room):
        for x in range(x1, x2 + 1):
            for y in range(y1, y2 + 1):
                for z in range(z1, z2 + 1): s.room[(x, y, z)] = room

    def carve(s, f, room, y1=2, top=30):
        for x in range(SX):
            for z in range(SZ):
                for y in range(y1, top):
                    if f(x, y, z): s.room[(x, y, z)] = room

    def skin(s, outer, inner, floor, stair=None):
        """outer(part, x, y, z, free) and inner(room, x, y, z, way) give a block; way points from the wall to the room. stair: block -> stair laid on slopes."""
        p, mass, room = s.p, s.mass, s.room
        for (x, y, z), r in list(room.items()):         # two blocks of wall round every room
            if r == 'open': continue
            for a in (-1, 0, 1):
                for b in (-1, 0, 1):
                    for c in (-1, 0, 1):
                        q = (x + a, y + b, z + c)
                        if q not in room and q not in mass and q[1] > 0 and 0 <= q[0] < SX and 0 <= q[2] < SZ: mass[q] = 'wall'
        for (x, y, z), part in mass.items():
            if (x, y, z) in room or y < 1: continue
            near = [(a, b, c) for a, b, c in SIX if (x + a, y + b, z + c) in room]
            ins = [d for d in near if room[(x + d[0], y + d[1], z + d[2])] != 'open']
            if (0, 1, 0) in near: p.set(x, y, z, floor(room[(x, y + 1, z)], x, y, z)); continue
            if ins: p.set(x, y, z, inner(room[(x + ins[0][0], y + ins[0][1], z + ins[0][2])], x, y, z, ins[0])); continue
            free = [(a, b, c) for a, b, c in SIX if (q := (x + a, y + b, z + c)) not in mass or q in room]
            if y == 1: free = [d for d in free if d[1] == 0]
            if not free and y > 1: p.set(x, y, z, SOLID); continue
            st = outer(part, x, y, z, free)
            if stair and st in stair and (0, 1, 0) in free and y > 1:
                for f, (a, b) in DIR.items():
                    if (-a, 0, -b) in free and (x + a, y + 1, z + b) in mass and (x + a, y + 1, z + b) not in room and (a, 0, b) not in free:
                        st = f'{stair[st]}[facing={f},half=bottom,shape=straight,waterlogged=false]'; break
            p.set(x, y, z, st)
        for c in room: p.set(*c, AIR)


def seal(p, st):
    """No filling may show: the cells behind a slot, a pane or a stair get a real block."""
    for (x, y, z), b in list(p.b.items()):
        if b == SOLID and y > 0 and any(THIN.search((q := p.get(x + a, y + b_, z + c)).split('[')[0]) and q not in (SUB, SOLID) for a, b_, c in SIX): p.set(x, y, z, st)


def step(st, facing, top=False, shape='straight'): return f"{st}[facing={facing},half={'top' if top else 'bottom'},shape={shape},waterlogged=false]"


def grounds(p, pave, tall=12):
    """The rest of the site: a ground and free air above it."""
    for x in range(SX):
        for z in range(SZ):
            if p.get(x, 1, z) == SUB: p.set(x, 1, z, pave(x, z))
            for y in range(2, tall + 1): p.b.setdefault((x, y, z), AIR)


# ---------------------------------------------------------------- checks
def reach(p):
    """Feet positions one can walk to from the street, and the light every one of them gets from the lamps alone."""
    name = lambda c: p.b.get(c, SUB).split('[')[0]
    walk = lambda c: bool(THIN.search(name(c))) and name(c) != SOLID
    def floor(c):
        n = name(c); return not walk(c) and not re.search(r'_wall$|_fence$|_pane$|bars|^minecraft:water', n)
    low = lambda c: ('_slab' in name(c) and 'type=bottom' in p.b[c]) or ('stair' in name(c) and 'half=bottom' in p.b[c])
    def stand(c): x, y, z = c; return (walk(c) and (floor((x, y - 1, z)) or 'ladder' in name(c)) or low(c)) and walk((x, y + 1, z))
    seen = {(x, 2, 0) for x in range(CX - 2, CX + 3)}; todo = list(seen)
    while todo:
        x, y, z = todo.pop(); nxt = [(x + a, y + d, z + b) for a, b in DIR.values() for d in (0, 1, -1)]
        if 'ladder' in name((x, y, z)): nxt += [(x, y + 1, z), (x, y - 1, z)]
        nxt.append((x, y - 1, z))
        for c in nxt:
            if c in seen or not (0 <= c[0] < SX and 0 <= c[2] < SZ and c[1] > 1) or not stand(c): continue
            if c[1] > y and (c[0], c[2]) != (x, z) and not walk((x, y + 2, z)): continue
            if c[1] < y and (c[0], c[2]) != (x, z) and not walk((c[0], y + 1, c[2])): continue
            seen.add(c); todo.append(c)
    light, q = {}, collections.deque()
    for c, st in p.b.items():
        n = name(c).split(':')[1]; v = max((k for t, k in LIT.items() if t in n and (t != 'lantern' or 'soul' not in n)), default=0)
        if 'lit=false' in st: v = 0
        if v: light[c] = v; q.append(c)
    clear = re.compile(r'air$|ladder|_door|banner|carpet|lantern|_pane|_wall|_fence|bars|glass|stair|_slab|candle|water|chain|pot|head|lamp|_bed|rod|chest')
    while q:
        c = q.popleft(); v = light[c] - 1
        if v < 1: continue
        for d in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)):
            k = (c[0] + d[0], c[1] + d[1], c[2] + d[2])
            if light.get(k, 0) < v and k in p.b and p.b[k] != SOLID and clear.search(name(k)): light[k] = v; q.append(k)
    return seen, light, stand, walk


def check(p):
    p.pens, p.childs = [], set(); old, cs.THIN = cs.THIN, THIN
    try: bad = cs.check(p, p.n)
    finally: cs.THIN = old
    seen, light, stand, walk = reach(p)
    x0, y0, z0 = p.duel                                 # feet, centre of the duel floor
    for x in range(x0 - HALF, x0 + HALF + 1):
        for z in range(z0 - HALF, z0 + HALF + 1):
            if (x, y0, z) not in seen: bad.append(f'duel floor closed at {(x, y0, z)}')
            for y in range(y0, y0 + 5):
                if p.get(x, y, z) != AIR: bad.append(f'duel floor not clear {(x, y, z)} {p.get(x, y, z)}')
    kinds = collections.Counter(t for *_, t in p.people)
    if kinds['seat_chief'] != 1 or kinds['seat_guard'] < 2 * p.n or kinds['seat_folk'] < 2: bad.append(f'people {dict(kinds)}')
    for x, y, z, f, t in p.people:
        if (x, y, z) not in seen: bad.append(f'{t} not reachable {(x, y, z)} on {p.get(x, y - 1, z)}')
    sky, q = {}, collections.deque()                    # daylight: a covered place that sees the open is a porch, not a room
    for x in range(-1, SX + 1):
        for z in range(-1, SZ + 1):
            for y in range(p.sy, 0, -1):
                if p.get(x, y, z) not in (AIR, SUB): break
                sky[(x, y, z)] = 15; q.append((x, y, z))
    while q:
        c = q.popleft(); v = sky[c] - 1
        for d in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)):
            k = (c[0] + d[0], c[1] + d[1], c[2] + d[2])
            if v > 7 and sky.get(k, 0) < v and 0 <= k[0] < SX and 0 <= k[2] < SZ and k[1] > 1 and p.get(*k) in (AIR, SUB): sky[k] = v; q.append(k)
    cover = lambda c: max(sky.get(c, 0), sky.get((c[0], c[1] + 1, c[2]), 0)) < 8
    for c in seen:
        if light.get(c, 0) < 1 and cover(c): bad.append(f'dark {c}')
    for (x, y, z), st in p.b.items():                   # a closed pocket where a monster could appear
        if st == AIR and (x, y, z) not in seen and stand((x, y, z)) and light.get((x, y, z), 0) < 1 and cover((x, y, z)): bad.append(f'dark pocket {(x, y, z)}')
        if st == AIR and any(p.get(x + a, y + b, z + c) == SOLID for a, b, c in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, 0, 1), (0, 0, -1))): bad.append(f'bare filling at {(x, y, z)}')
    return bad


def count(p): return sum(1 for b in p.b.values() if not re.search('air$|substitution$', b))
def kept(a, b):
    """Share of the blocks of size a still there in size b."""
    own = [c for c, st in a.b.items() if not re.search('air$|substitution$', st)]
    return sum(b.b.get(c) == a.b[c] for c in own) / len(own)


# ---------------------------------------------------------------- world structure
def structure(p, path=None, deep=4):
    pal, idx, bl, ents = [], {}, [], []
    def put(x, y, z, st, te=None):
        if st not in idx: idx[st] = len(pal); pal.append(cs.parse(st))
        bl.append({'state': [3, idx[st]], 'pos': [9, (3, [x, y + deep, z])], **({'nbt': [10, te]} if te else {})})
    for (x, y, z), st in sorted(p.b.items()):
        if st == SUB: continue
        if st == SOLID: st = p.base
        if (x, y, z) == ANCHOR: st = AIR                # no builder's sign in a village of the world
        te = p.te.get((x, y, z)); put(x, y, z, st, te if te and te['id'][1] == 'minecraft:banner' else None)
        if y == 0:
            for d in range(1, deep + 1): put(x, -d, z, p.base)
    for x, y, z, f, t in p.people + [(*p.duel, 'north', 'seat_duel')]:
        ents.append({'pos': [9, (6, [x + .5, float(y + deep), z + .5])], 'blockPos': [9, (3, [x, y + deep, z])],
                     'nbt': [10, {'id': [8, 'minecraft:marker'], 'Tags': [9, (8, ['dune_seat', t])], 'Rotation': [9, (5, [float(YAW[f]), 0.0])]}]})
    root = {'DataVersion': [3, 3955], 'size': [9, (3, [SX, p.sy + deep, SZ])], 'palette': [9, (10, pal)], 'blocks': [9, (10, bl)], 'entities': [9, (10, ents)]}
    data = gzip.compress(nbtrw.dump(root), 9, mtime=0)
    if path: os.makedirs(os.path.dirname(path) or '.', exist_ok=True); open(path, 'wb').write(data)
    return (SX, p.sy + deep, SZ)


def seats():
    out = {}
    for f in sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'seat_*.py'))): out.update(importlib.import_module(os.path.basename(f)[:-3]).SEATS)
    return out


if __name__ == '__main__':
    sys.modules.setdefault('colony_seats', sys.modules[__name__])
    errors, H, table = 0, cs.houses(), {}
    for style, draw in seats().items():
        if len(sys.argv) > 3 and sys.argv[3] not in (style, '--points'): continue
        old = None
        for n in (1, 2, 3):
            p = draw(n); bad = check(p); errors += len(bad)
            for b in bad[:12]: print('ERROR', style, n, b)
            if len(bad) > 12: print('ERROR', style, n, len(bad), 'errors')
            if sys.argv[1] != '-': cs.write(p, n, H[style].name, f'{sys.argv[1]}/{style}')
            size = structure(p, None if sys.argv[2] == '-' else f'{sys.argv[2]}/seat_{style}_{n}.nbt')
            print(style, n, 'structure', size, count(p), 'blocks', f'{kept(old, p):.0%} of the size before kept' if old else '')
            table[f'{style}_{n}'] = {'size': size, 'duel': [p.duel[0], p.duel[1] + 4, p.duel[2]], 'people': [[x, y + 4, z, YAW[f], t] for x, y, z, f, t in p.people]}; old = p
    if '--points' in sys.argv: print(json.dumps(table))
    sys.exit(bool(errors))
