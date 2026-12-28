"""Voxel sculpting for the static vehicles and ships: smooth volumes instead of stacked boxes.

    from voxkit import V, fam, box, ellipsoid, union
    v = V(); v.sculpt(sdf, bounds, palette, shell=1)      # sdf(X, Y, Z) < 0 inside, in blocks
    v.sym(3, 1, 0, 'minecraft:lever[facing=east]')        # also at x=-3, east/west flipped
    v.save('name')                                        # connects panes, bars, fences, walls

`sculpt` samples the volume on 8 octants per block and picks the nearest full block, slab or stairs (corners
included), so slopes and curves come out bevelled. `palette(x, y, z)` returns a family made by `fam`.
Templates are placed by the worldgen and by `place template` without neighbour updates: a pane or a fence without
explicit sides would stay a lone post. `connect` writes the sides."""
import numpy as np, structlib
from structlib import T

AIR = 'minecraft:air'
DIRS = {'north': (0, 0, -1), 'south': (0, 0, 1), 'west': (-1, 0, 0), 'east': (1, 0, 0)}
OPP = {'north': 'south', 'south': 'north', 'east': 'west', 'west': 'east'}
LEFT = {'north': 'west', 'west': 'south', 'south': 'east', 'east': 'north'}   # counter-clockwise
RIGHT = {v: k for k, v in LEFT.items()}


def fam(full, stairs=None, slab=None):
    """fam('minecraft:polished_tuff') -> the block, its stairs and its slab."""
    base = full
    for a, b in (('bricks', 'brick'), ('tiles', 'tile'), ('shingles', 'shingle'), ('planks', '')):
        if full.endswith(a): base = (full[:-len(a)] + b).rstrip('_')
    return full, stairs or base + '_stairs', slab or base + '_slab'


# ---------- volumes (signed distances, close enough for sampling) ----------
def box(x1, y1, z1, x2, y2, z2):
    """Bounds are block edges: box(0,0,0, 1,1,1) is exactly the block at the origin."""
    return lambda X, Y, Z: np.maximum.reduce([x1 - X, X - x2, y1 - Y, Y - y2, z1 - Z, Z - z2])
def ellipsoid(cx, cy, cz, rx, ry, rz):
    return lambda X, Y, Z: (np.sqrt(((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2 + ((Z - cz) / rz) ** 2) - 1) * min(rx, ry, rz)
def plane(a, b, c, d):
    """Keeps a*x + b*y + c*z < d."""
    n = (a * a + b * b + c * c) ** .5
    return lambda X, Y, Z: (a * X + b * Y + c * Z - d) / n
def cyl(axis, c1, c2, r, lo, hi):
    """Cylinder along an axis; c1, c2 = centre on the two other axes, in x, y, z order."""
    def f(X, Y, Z):
        p = {'x': (Y, Z, X), 'y': (X, Z, Y), 'z': (X, Y, Z)}[axis]
        return np.maximum.reduce([np.hypot(p[0] - c1, p[1] - c2) - r, lo - p[2], p[2] - hi])
    return f
def union(*f): return lambda X, Y, Z: np.minimum.reduce([g(X, Y, Z) for g in f])
def inter(*f): return lambda X, Y, Z: np.maximum.reduce([g(X, Y, Z) for g in f])
def minus(f, *g): return lambda X, Y, Z: np.maximum.reduce([f(X, Y, Z)] + [-h(X, Y, Z) for h in g])
def mirror(f): return lambda X, Y, Z: f(np.abs(X - .5) + .5, Y, Z)   # symmetry around the middle of block x=0


# ---------- shapes: octant index = x + 2*y + 4*z ----------
def _shapes():
    out = [('full', '', np.ones(8, bool)), ('slab', 'type=bottom', np.array([not i & 2 for i in range(8)])), ('slab', 'type=top', np.array([bool(i & 2) for i in range(8)]))]
    def on(i, d):
        x, z = i & 1, i >> 2 & 1
        return {'west': not x, 'east': bool(x), 'north': not z, 'south': bool(z)}[d]
    for f in DIRS:
        for half in ('bottom', 'top'):
            for shape in ('straight', 'inner_left', 'outer_left'):
                m = []
                for i in range(8):
                    q = {'straight': on(i, f), 'inner_left': on(i, f) or on(i, LEFT[f]), 'outer_left': on(i, f) and on(i, LEFT[f])}[shape]
                    m.append(bool(i & 2) == (half == 'top') or q)
                out.append(('stairs', f'facing={f},half={half},shape={shape}', np.array(m)))
    return out
SHAPES = _shapes()
_BEST = {}
def best(mask):
    k = mask.tobytes()
    if k not in _BEST:
        n = int(mask.sum())
        cand = [(int((m ^ mask).sum()), i) for i, (_, _, m) in enumerate(SHAPES)] + [(n, -1)]
        d, i = min(cand)
        _BEST[k] = None if i < 0 else SHAPES[i][:2]
    return _BEST[k]


def flip(st):
    """Mirror image of a state across x."""
    nm, _, pr = st.partition('[')
    if not pr: return st
    kv = dict(p.split('=') for p in pr[:-1].split(','))
    sw = {'east': 'west', 'west': 'east'}
    if kv.get('facing') in sw: kv['facing'] = sw[kv['facing']]
    e, w = kv.pop('east', None), kv.pop('west', None)
    if e is not None: kv['west'] = e
    if w is not None: kv['east'] = w
    for k in ('shape', 'hinge'):
        if k in kv: kv[k] = kv[k].replace('left', '#').replace('right', 'left').replace('#', 'right')
    if 'rotation' in kv: kv['rotation'] = str(-int(kv['rotation']) % 16)
    return nm + '[' + ','.join(f'{k}={v}' for k, v in kv.items()) + ']'


def props(st):
    nm, _, pr = st.partition('[')
    return nm, dict(p.split('=') for p in pr[:-1].split(',')) if pr else {}
_THIN = ('air', '_slab', '_stair', 'trapdoor', 'door', 'carpet', 'banner', 'lantern', 'torch', 'chain', 'button', 'rail', 'ladder', 'sign', 'plate', 'lever',
         'candle', 'pot', 'sapling', 'leaves', '_pane', '_bars', 'fence', '_wall', 'water', 'lava', 'rod', 'chest', 'bed', 'seat', 'head', 'skull', 'catwalk',
         'support', 'drill', 'chute', 'pipe', 'anvil', 'cauldron', 'hopper', 'campfire', 'bush', 'grass', 'fern', 'flower', 'vine', 'lichen', 'girder', 'scaffolding',
         'lectern', 'grindstone', 'stonecutter', 'bell', 'repeater', 'comparator', 'wire', 'snow', 'path', 'farmland', 'cactus', 'azalea', 'coral', 'cluster', 'bud',
         'pointed_dripstone', 'brewing', 'enchanting', 'conduit', 'pickle', 'bamboo', 'cane', 'cobweb', 'wheat', 'potatoes', 'carrots', 'beetroots', 'moss_c', 'wheel', 'web')
def sturdy(st, towards):
    """Does the block present a full face on its side `towards`?"""
    if st is None: return False
    nm, p = props(st); k = nm.split(':')[1]
    if k.endswith(('_stairs', '_stair')): return p.get('facing') == towards and p.get('shape', 'straight') != 'outer_left' and p.get('shape') != 'outer_right'
    if k.endswith('_slab'): return p.get('type') == 'double'
    return not any(t in k for t in _THIN)
def kind(nm):
    k = nm.split(':')[1]
    if k.endswith(('_pane', '_bars')): return 'pane'
    if k.endswith('_fence') and 'mesh' in k: return 'pane'
    if k.endswith('_fence'): return 'fence'
    if k.endswith('_wall'): return 'wall'
def connect(b):
    """Writes the sides of panes, bars, fences and walls of a {(x, y, z): state} dict, and the corners of the plain stairs."""
    new = {}
    for (x, y, z), st in b.items():
        nm, p = props(st); kd = kind(nm)
        if kd:
            side = {}
            for d, (dx, _, dz) in DIRS.items():
                o = b.get((x + dx, y, z + dz)); ko = kind(props(o)[0]) if o else None
                gate = o and '_fence_gate' in o and props(o)[1].get('facing') not in (d, OPP[d])
                side[d] = p.get(d) in ('true', 'low', 'tall') or ko == kd or {ko, kd} == {'pane', 'wall'} or bool(gate and kd != 'pane') or sturdy(o, OPP[d])
            if kd == 'wall':
                up = b.get((x, y + 1, z)); solid = sturdy(up, 'down') or (up and 'slab[type=bottom' in up)
                q = {}
                if up and kind(props(up)[0]) == 'wall': q = {d: side[d] and kind(props(b.get((x + v[0], y + 1, z + v[2]), AIR))[0]) == 'wall' for d, v in DIRS.items()}
                for d in DIRS: p[d] = 'none' if not side[d] else 'tall' if solid or q.get(d) else 'low'
                line = (side['north'], side['south'], side['east'], side['west']) in ((True, True, False, False), (False, False, True, True))
                p['up'] = 'false' if line and (not up or up == AIR or solid) else 'true'
            else:
                for d in DIRS: p[d] = str(side[d]).lower()
        elif nm.endswith(('_stairs', '_stair')) and 'catwalk' not in nm and 'shape' not in p and 'facing' in p:
            def at(d):
                v = DIRS[d]; o = b.get((x + v[0], y, z + v[2]))
                if not o: return None
                n2, p2 = props(o)
                return p2 if n2.endswith(('_stairs', '_stair')) and p2.get('half', 'bottom') == p.get('half', 'bottom') else None
            f = p['facing']; shape = 'straight'
            def free(d):
                o = at(d); return not o or o.get('facing') != f
            o = at(f)
            if o and o['facing'] not in (f, OPP[f]) and free(OPP[o['facing']]): shape = 'outer_left' if o['facing'] == LEFT[f] else 'outer_right'
            else:
                o = at(OPP[f])
                if o and o['facing'] not in (f, OPP[f]) and free(o['facing']): shape = 'inner_left' if o['facing'] == LEFT[f] else 'inner_right'
            p['shape'] = shape
        else: continue
        new[(x, y, z)] = nm + '[' + ','.join(f'{k}={v}' for k, v in sorted(p.items())) + ']'
    b.update(new)


class V(T):
    def sym(s, x, y, z, st): s.set(x, y, z, st); s.set(-x, y, z, flip(st))
    def get(s, x, y, z): return s.b.get((x, y, z))
    def put(s, x, y, z, st):
        """Only where nothing stands yet."""
        if s.b.get((x, y, z), AIR) == AIR: s.b[(x, y, z)] = st
    def rm(s, x, y, z): s.b.pop((x, y, z), None)
    def sculpt(s, f, bounds, palette, shell=None, inside=AIR, keep=False):
        """Fills f < 0. shell=t: only the skin, `inside` where the whole block is deeper than t (None: left empty)."""
        x1, y1, z1, x2, y2, z2 = bounds
        g = [np.arange(a, b + 1, .5) + .25 for a, b in ((x1, x2), (y1, y2), (z1, z2))]
        X, Y, Z = np.meshgrid(*g, indexing='ij'); D = f(X, Y, Z)
        for x in range(x1, x2 + 1):
            for y in range(y1, y2 + 1):
                for z in range(z1, z2 + 1):
                    i, j, k = 2 * (x - x1), 2 * (y - y1), 2 * (z - z1)
                    c = D[i:i + 2, j:j + 2, k:k + 2].transpose(2, 1, 0).ravel()
                    if c.min() >= 0 or (keep and s.b.get((x, y, z), AIR) != AIR): continue
                    if shell is not None and c.max() < -shell:
                        if inside: s.b[(x, y, z)] = inside
                        continue
                    r = best(c < 0)
                    if not r: continue
                    fm = palette(x, y, z)
                    if fm is None: continue
                    if isinstance(fm, str): s.b[(x, y, z)] = fm; continue
                    s.b[(x, y, z)] = fm[0] if r[0] == 'full' else f'{fm[1 if r[0] == "stairs" else 2]}[{r[1]}]'
    def save(s, name): connect(s.b); super().save(name)
