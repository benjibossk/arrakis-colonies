"""The great rock arches of Arrakis, landmarks seen from far away: three jigsaw structures in pieces of 48 blocks at most,
and their one set, dune:rock_arches. No air is stored (an arch never digs) and the piers go on 12 blocks under the sand.
Run it again after adding a place to Arrakis: the set stays clear of every one of them (tools/test_rock_arches.js).
Usage: python -X utf8 tools/gen_arches.py [datapack root]"""
import ast, glob, gzip, json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import nbtlib
import structlib
from gen_scenery import Noise

SOURCE = os.path.join(HERE, '..', 'server', 'kubejs', 'data')     # the other places are always read from the pack
ROOT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'server', 'kubejs')
DATA = os.path.join(ROOT, 'data', 'dune')
M = 'minecraft:'
SINK = 12                                       # how far the piers go under the sand
SURFACE = 95                                    # the height of the open sand: the beds of rock line up with the massifs
MAX_RISE = 10                                   # of the ground under the whole arch: less than the roots, so no pier hangs
SPACING, SEPARATION, SALT = 64, 28, 51090
WEIGHTS = {'rock_arch_gate': 7, 'rock_arch_window': 7, 'rock_arch_span': 2}      # the thin span: one arch in eight
SANDS = {'dune:erg', 'dune:deep_desert', 'dune:salt_flats', 'dune:shield_wall'}

def strata():
    """The bands of rock of the Arrakis massifs, read from their generator so they stay the same."""
    for node in ast.parse(open(os.path.join(HERE, 'gen_planets.py'), encoding='utf8').read()).body:
        if isinstance(node, ast.Assign) and getattr(node.targets[0], 'id', '') == 'ROCK':
            return [b for b, h in ast.literal_eval(node.value) for _ in range(h)]
    raise SystemExit('gen_planets.py has no ROCK any more')

FLAT = strata()
n = Noise(7)
def paint(x, y, z): return M + FLAT[int(y + SURFACE - 60 + 1.5 * n(x, y, z, 9)) % len(FLAT)]
def ledge(y, x): return (1.3, .2, -.3, -1.0, .5)[int((y + 2 * n(x, 0, 0, 14) + 100) / 3) % 5]   # hard and soft beds

def lerp(points, x):
    if x <= points[0][0]: return points[0][1]
    for (a, va), (b, vb) in zip(points, points[1:]):
        if x <= b: return va + (vb - va) * (x - a) / (b - a)
    return points[-1][1]

# top: the skyline; hole: centre, half width, height, roundness of the opening; thick: half thickness along the arch
SHAPES = {
    'rock_arch_gate': dict(half=28, h=50, hole=(3, 18, 31, 3.0), flute=1.0,
        top=[(-28, 0), (-26, 24), (-20, 40), (-10, 45), (0, 42), (10, 41), (18, 36), (22, 24), (25, 14), (28, 0)],
        thick=[(-28, 10), (-17, 8), (0, 3.4), (17, 5), (28, 7)]),
    # one rock with a hole through it: the skyline stays high above the window
    'rock_arch_window': dict(half=46, h=52, hole=(4, 12.5, 21, 3.0), flute=2.4,
        top=[(-46, 0), (-44, 22), (-36, 27), (-33, 40), (-20, 46), (-8, 43), (2, 39), (14, 42), (24, 44), (34, 38), (41, 22), (46, 0)],
        thick=[(-46, 9), (-28, 15), (-8, 10), (16, 10), (30, 14), (46, 7)]),
    'rock_arch_span': dict(half=55, h=50, hole=(3, 37, 31, 2.8), flute=1.0,
        top=[(-55, 0), (-52, 24), (-44, 41), (-30, 45), (-8, 39), (12, 38), (28, 36), (40, 29), (50, 16), (55, 0)],
        thick=[(-55, 13), (-38, 10), (-12, 4.5), (22, 3.8), (38, 6), (55, 8)]),
}

def build(name):
    """{(x, y, z): state}, y = 0 the first block above the sand, the roots below."""
    s = SHAPES[name]; cx, hw, hh, e = s['hole']; b = {}
    for x in range(-s['half'] - 4, s['half'] + 5):
        thick = lerp(s['thick'], x)
        for y in range(0, s['h'] + 4):
            top = lerp(s['top'], x) + 2.2 * n(x, 0, 5, 6) + 1.2 * n(x, y, 3, 3)
            if y > top or top < 2.5: continue
            u = abs(x - cx - 2.0 * n(0, y, 0, 8)) / (hw + 1.3 * n(x, y, 1, 4) - .6 * ledge(y, x))
            if u < 1 and y < (hh + 1.5 * n(x, 0, 2, 5)) * (1 - u ** e) ** (1 / e): continue
            t = thick * (1 + .55 * max(0, 1 - y / 9) ** 2) + ledge(y, x) - s['flute'] * max(0, n(x, y * .12, 9, 3.5)) * 2
            for z in range(-22, 23):
                if abs(z - 2.5 * math.sin(x / 17)) <= t + 1.6 * n(x, y, z, 5) - .5 * max(0, y - top + 3): b[x, y, z] = paint(x, y, z)
    for x, y, z in [p for p in b if p[1] == 0]:
        for d in range(1, SINK + 1): b[x, -d, z] = paint(x, -d, z)
    seen = set(p for p in b if p[1] == -SINK); todo = list(seen)     # only what holds to the roots
    while todo:
        x, y, z = todo.pop()
        for q in ((x+1, y, z), (x-1, y, z), (x, y+1, z), (x, y-1, z), (x, y, z+1), (x, y, z-1)):
            if q in b and q not in seen: seen.add(q); todo.append(q)
    return {p: b[p] for p in seen}

def slices(b):
    """Cut along x into pieces of 48 at most, chained from west to east: every arch then starts from its west end, so one
    footprint fits the three of them. Returns (pieces, [(rock in one piece, rock facing it in the next)])."""
    x1, x2 = min(p[0] for p in b), max(p[0] for p in b)
    count = -(-(x2 - x1 + 1) // 48)
    cuts = [x1 + i * (x2 - x1 + 1) // count for i in range(count + 1)]
    pieces = [{p: s for p, s in b.items() if lo <= p[0] < hi} for lo, hi in zip(cuts, cuts[1:])]
    def joint(cut):                            # two blocks of rock face to face across the cut, low in the rock
        y, _, z = min((y, abs(z), z) for x, y, z in b if x == cut - 1 and y >= 0 and (cut, y, z) in b)
        return (cut - 1, y, z), (cut, y, z)
    return pieces, [joint(c) for c in cuts[1:-1]]

def low(b): return [min(p[i] for p in b) for i in range(3)]
def span(b): return [max(p[i] for p in b) - min(p[i] for p in b) + 1 for i in range(3)]

def save(piece, name, joints):
    """joints: [(position, facing, own name, target, pool)]"""
    t = structlib.T(); t.b = piece
    out = os.path.join(DATA, 'structure', 'arches'); structlib.OUT = out
    t.save(name)
    path = os.path.join(out, name + '.nbt')
    with gzip.open(path) as f: nbt = nbtlib.File.parse(f)
    at = low(piece)
    for pos, face, own, target, pool in joints:
        rel = [pos[i] - at[i] for i in range(3)]
        block = next(q for q in nbt['blocks'] if [int(v) for v in q['pos']] == rel)
        was = str(nbt['palette'][int(block['state'])]['Name'])
        nbt['palette'].append(nbtlib.Compound({'Name': nbtlib.String(M + 'jigsaw'), 'Properties': nbtlib.Compound({'orientation': nbtlib.String(face + '_up')})}))
        block['state'] = nbtlib.Int(len(nbt['palette']) - 1)
        block['nbt'] = nbtlib.Compound({k: nbtlib.String(v) for k, v in {'id': M + 'jigsaw', 'name': own, 'target': target, 'pool': pool, 'final_state': was, 'joint': 'aligned'}.items()})
    with open(path, 'wb') as o, gzip.GzipFile('', 'wb', mtime=0, fileobj=o) as g: nbt.write(g)      # same input, same bytes

def write(path, o):
    p = os.path.join(DATA, path); os.makedirs(os.path.dirname(p), exist_ok=True)
    json.dump(o, open(p, 'w', newline='\n'), indent=1)

def pool(path, location):
    write(path, {'fallback': M + 'empty', 'elements': [{'weight': 1, 'element': {
        'element_type': M + 'single_pool_element', 'location': location, 'processors': M + 'empty', 'projection': 'rigid'}}]})

# ---------- the places of Arrakis the arches stay clear of ----------
def data(ident, *path):
    ns, name = ident.lstrip('#').split(':')
    f = os.path.join(SOURCE, ns, *path, name + '.json')
    return json.load(open(f, encoding='utf8')) if os.path.exists(f) else None

def biomes(structure):
    found = data(structure, 'worldgen', 'structure')
    if not found: return set()
    b = found['biomes']
    if isinstance(b, str): b = data(b, 'tags', 'worldgen', 'biome')['values'] if b.startswith('#') else [b]
    return {v if isinstance(v, str) else v['id'] for v in b}

def reach(structure):
    """The box a start of this structure may cover, from the corner of its chunk, before it is turned."""
    s = data(structure, 'worldgen', 'structure')
    m = s.get('max_distance_from_center', 80); far = (-m, -m, m, m)       # as far as the game allows
    if 'start_pool' not in s: return far
    boxes = []
    for el in data(s['start_pool'], 'worldgen', 'template_pool')['elements']:
        where = el['element'].get('location')
        ns, name = (where or 'x:x').split(':')
        f = os.path.join(SOURCE, ns, 'structure', name + '.nbt')
        if not os.path.exists(f): return far                              # a vanilla template, a list, a feature
        with gzip.open(f) as g: nbt = nbtlib.File.parse(g)
        if any(str(p['Name']) == M + 'jigsaw' for p in nbt['palette']): return far      # it grows from its jigsaws
        boxes.append((0, 0, int(nbt['size'][0]) - 1, int(nbt['size'][2]) - 1))
    return tuple(f(b[i] for b in boxes) for i, f in enumerate((min, min, max, max)))

def buried(structure):
    """An ore deposit of Create: Rock & Stone lies under the ground: an arch takes nothing from it."""
    s = data(structure, 'worldgen', 'structure')
    return bool(s) and s.get('type') == 'create_rns:deposit'

def clear_of():
    zones = []
    for f in sorted(glob.glob(os.path.join(SOURCE, '*', 'worldgen', 'structure_set', '*.json'))):
        ns, name = f.replace('\\', '/').split('/')[-4], os.path.basename(f)[:-5]
        if name == 'rock_arches': continue
        who = [s['structure'] for s in json.load(open(f, encoding='utf8'))['structures'] if biomes(s['structure']) & SANDS and not buried(s['structure'])]
        if not who: continue
        boxes = [reach(s) for s in who]
        zones.append({'set': f'{ns}:{name}', 'chunks': 2, 'box': [g(b[i] for b in boxes) for i, g in enumerate((min, min, max, max))]})
    return zones + [{'set': 'cataclysm:cursed_pyramid', 'chunks': 12}]

def main():
    footprint = None
    for name in SHAPES:
        whole = build(name)
        pieces, cuts = slices(whole)
        names = [f'{name}_start'] + [f'{name}_{i}' for i in range(1, len(pieces))]
        for i, piece in enumerate(pieces):
            joints = []
            if i: joints.append((cuts[i - 1][1], 'west', f'dune:{names[i]}', M + 'empty', M + 'empty'))
            if i < len(cuts): joints.append((cuts[i][0], 'east', M + 'empty', f'dune:{names[i + 1]}', f'dune:{name}/{i + 1}'))
            save(piece, names[i], joints)
            pool(f'worldgen/template_pool/{name}/{i or "start"}.json', f'dune:arches/{names[i]}')
        write(f'tags/worldgen/biome/has_structure/{name}.json', {'values': ['dune:erg', 'dune:deep_desert']})
        write(f'worldgen/structure/{name}.json', {'type': M + 'jigsaw', 'biomes': f'#dune:has_structure/{name}', 'step': 'surface_structures',
            'spawn_overrides': {}, 'terrain_adaptation': 'none', 'start_pool': f'dune:{name}/start', 'size': len(cuts),
            'start_height': {'absolute': 1 - SINK}, 'project_start_to_heightmap': 'WORLD_SURFACE_WG',
            'max_distance_from_center': 116, 'use_expansion_hack': False})
        # the part of the ground to read, from the corner of the start piece: one check for the set, holding the three arches
        s, size = span(pieces[0]), span(whole)
        a, lo = low(pieces[0]), low(whole)
        part = (s[0], s[2], lo[0] - a[0], lo[2] - a[2], lo[0] - a[0] + size[0] - 1, lo[2] - a[2] + size[2] - 1)
        print(name, 'blocks', len(whole), 'size', size, 'pieces', len(pieces), 'footprint', part)
        footprint = part if footprint is None else merge(footprint, part)
    write('worldgen/structure_set/rock_arches.json', {
        'structures': [{'structure': f'dune:{k}', 'weight': w} for k, w in WEIGHTS.items()],
        'placement': {'type': 'dune_creatures:clear_of', 'spacing': SPACING, 'separation': SEPARATION, 'salt': SALT, 'clear_of': clear_of(),
                      'ground': {'radius': 48, 'max_rise': MAX_RISE, 'min_y': -64,
                                 'footprint': dict(zip(('width', 'depth', 'x1', 'z1', 'x2', 'z2'), footprint))}}})

def merge(a, b):
    """One footprint holding both: the start piece of the narrower one (its middle gives the height), the union of the parts."""
    w, d = min(a[0], b[0]), min(a[1], b[1])
    return (w, d, min(a[2], b[2]), min(a[3], b[3]), max(a[4], b[4]), max(a[5], b[5]))

if __name__ == '__main__':
    main()
