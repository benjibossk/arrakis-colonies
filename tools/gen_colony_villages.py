"""Villages of the world made of our own MineColonies buildings, put together by the game like its own villages.

    python -X utf8 tools/gen_colony_villages.py             writes the templates, pools, structures, sets and tags
    python -X utf8 tools/gen_colony_villages.py --map k     draws the layouts of a people in text
then tools/keep_apart.py, as after any tool that writes a structure set.

A village is a square, one to three streets which follow the ground, and houses which each stand at their own height.
The houses are the plans of a colony style (mods-src/dune-pillards), hut block included: dune_colony_villages.js turns
the place into a colony of its House when somebody first comes near. Nothing is built twice.
Every layout is worked out here so that no house can miss its place: whatever is drawn from a pool fits its lot.
Standard library only.
"""
import gzip, json, os, struct, sys, zlib
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import nbtrw

DATA = os.path.join(HERE, '..', 'server', 'kubejs', 'data', 'dune')
STYLES = os.path.join(HERE, '..', 'mods-src', 'dune-pillards', 'src', 'main', 'resources', 'blueprints', 'dune_pillards')
SUB, SOLID, AIR = 'structurize:blocksubstitution', 'structurize:blocksolidsubstitution', 'minecraft:air'
FLOOR = 2          # layers of a plan under the feet: foundation, floor
P = 17             # side of the square
MID = P // 2
R = 75             # how far a village may reach from its first corner

# what may stand on a lot, by size of village. The hut names are those of the plans
HUT = {'townhall': 'fundamentals/townhall', 'cook': 'fundamentals/cook', 'tavern': 'fundamentals/tavern', 'home': 'fundamentals/residence', 'builder': 'fundamentals/builder',
       'guard': 'military/guardtower', 'smith': 'craftsmanship/metallurgy/blacksmith', 'mason': 'craftsmanship/masonry/stonemason', 'learn': 'education/library',
       'lumber': 'fundamentals/lumberjack', 'fisher': 'agriculture/husbandry/fisherman', 'farmer': 'agriculture/horticulture/farmer', 'heal': 'fundamentals/hospital', 'carrier': 'craftsmanship/storage/deliveryman',
       'school': 'education/school', 'store': 'craftsmanship/storage/warehouse'}
HOMES = {1: [('home1', 1), ('home2', 2)], 2: [('home2', 2), ('home3', 1)], 3: [('home3', 2), ('home4', 1)]}
# The square has the town hall on its south side. n: what faces it. e, w: the streets, their left and right lots, from the square outwards
LAYOUTS = {
    1: [{'n': 'cook', 'e': (['home'], ['home']), 'w': (['work'], ['home'])},
        {'n': 'cook', 'e': (['home', 'work'], ['home']), 'w': (['home'], [])},
        {'n': 'work', 'e': (['cook'], ['home']), 'w': (['home'], ['home'])}],
    2: [{'n': 'cook', 'e': (['home', 'home'], ['home', 'work']), 'w': (['work', 'home'], ['guard'])},
        {'n': 'work', 'e': (['cook', 'home'], ['home', 'guard']), 'w': (['home', 'home'], ['work'])},
        {'n': 'tavern', 'e': (['home', 'guard'], ['home']), 'w': (['cook', 'home'], ['work', 'home'])}],
    3: [{'n': 'tavern', 'e': (['cook', 'home', 'home'], ['home', 'home', 'guard']), 'w': (['home', 'work', 'home'], ['work', 'learn'])},
        {'n': 'cook', 'e': (['learn', 'home', 'guard'], ['home', 'work']), 'w': (['tavern', 'home', 'home'], ['home', 'work', 'home'])}]}

RIM = ['minecraft:barrel[facing=up,open=false]', 'minecraft:decorated_pot[cracked=false,facing=north,waterlogged=false]', 'minecraft:decorated_pot[cracked=false,facing=east,waterlogged=false]', 'minecraft:composter[level=0]']
LAMP = 'minecraft:lantern[hanging=false,waterlogged=false]'
GRASS = 'minecraft:grass_block[snowy=false]'
PEOPLE = {
    'fremen': {
        'style': 'fremen_sietch', 'set': 'fremen_village', 'weights': (5, 4, 2), 'work': ['builder', 'mason', 'smith'], 'jobs': {3: ['heal']},
        'base': 'minecraft:sandstone', 'ground': 'minecraft:sand', 'rise': 16, 'min_y': -64,
        'way': ('minecraft:packed_mud', 'minecraft:packed_mud', 'minecraft:smooth_sandstone'), 'square': ('minecraft:cut_sandstone', 'dunemm:rocksand', 'minecraft:packed_mud'),
        'post': 'dunemm:mesquite_fence', 'lamp': 'minecraft:lantern[hanging=false,waterlogged=false]',
        'rim': RIM},
    # the blocks of a street are not those of the ground of its world: a road, or a player, can tell them apart
    'atreides': {
        'style': 'atreides_caladan', 'set': 'caladan_village', 'weights': (5, 4, 2), 'work': ['builder', 'lumber', 'mason'], 'jobs': {3: ['heal']},
        'base': 'minecraft:dirt', 'ground': GRASS, 'rise': 16, 'min_y': 60,
        'way': ('minecraft:cobblestone', 'minecraft:stone_bricks', 'minecraft:polished_andesite'), 'square': ('minecraft:stone_bricks', 'minecraft:polished_andesite', 'minecraft:cobblestone'),
        'post': 'minecraft:spruce_fence', 'lamp': LAMP, 'rim': RIM},
    'harkonnen': {
        'style': 'harkonnen_giedi_prime', 'set': 'giedi_village', 'weights': (5, 4, 2), 'work': ['builder', 'smith', 'mason'], 'jobs': {3: ['heal']},
        'base': 'minecraft:blackstone', 'ground': 'minecraft:smooth_basalt', 'rise': 16, 'min_y': -64,
        'way': ('minecraft:polished_deepslate', 'minecraft:deepslate_tiles', 'minecraft:deepslate_bricks'), 'square': ('minecraft:deepslate_tiles', 'minecraft:polished_blackstone_bricks', 'minecraft:polished_deepslate'),
        'post': 'minecraft:nether_brick_fence', 'lamp': LAMP, 'rim': RIM},
    'corrino': {
        'style': 'corrino_kaitain', 'set': 'kaitain_village', 'weights': (5, 4, 2), 'work': ['builder', 'mason', 'smith'], 'jobs': {3: ['heal']},
        'base': 'minecraft:diorite', 'ground': GRASS, 'rise': 16, 'min_y': 31,
        'way': ('minecraft:smooth_stone', 'minecraft:stone_bricks', 'minecraft:polished_andesite'), 'square': ('minecraft:polished_diorite', 'minecraft:chiseled_quartz_block', 'minecraft:smooth_quartz'),
        'post': 'minecraft:birch_fence', 'lamp': LAMP, 'rim': RIM},
    'salusa': {
        'style': 'corrino_kaitain', 'set': 'salusa_village', 'weights': (5, 4, 1), 'work': ['builder', 'mason', 'smith'], 'jobs': {3: ['heal']},
        'base': 'minecraft:cobbled_deepslate', 'ground': 'minecraft:coarse_dirt', 'rise': 16, 'min_y': 57,
        'way': ('minecraft:cobblestone', 'minecraft:deepslate_bricks', 'minecraft:polished_deepslate'), 'square': ('minecraft:deepslate_bricks', 'minecraft:polished_deepslate', 'minecraft:cobblestone'),
        'post': 'minecraft:dark_oak_fence', 'lamp': LAMP, 'rim': RIM},
    'bene_gesserit': {
        'style': 'bene_gesserit_wallach', 'set': 'wallach_village', 'weights': (5, 4, 2), 'work': ['builder', 'lumber', 'mason'], 'jobs': {3: ['heal']},
        'base': 'minecraft:stone', 'ground': GRASS, 'rise': 16, 'min_y': 60,
        'way': ('minecraft:stone_bricks', 'minecraft:cobblestone', 'minecraft:smooth_stone'), 'square': ('minecraft:stone_bricks', 'minecraft:smooth_stone', 'minecraft:cobblestone'),
        'post': 'minecraft:spruce_fence', 'lamp': LAMP, 'rim': RIM},
    # on Arrakis, fewer than the Fremen, and no road shows the way
    'smugglers': {
        'style': 'smugglers_canyon', 'set': 'smugglers_village', 'weights': (4, 3, 1), 'work': ['builder', 'smith', 'mason'], 'jobs': {3: ['heal']},
        'base': 'minecraft:sandstone', 'ground': 'minecraft:sand', 'rise': 14, 'min_y': -64,
        'way': ('minecraft:packed_mud', 'minecraft:packed_mud', 'minecraft:smooth_sandstone'), 'square': ('minecraft:packed_mud', 'minecraft:cut_sandstone', 'minecraft:smooth_sandstone'),
        'post': 'minecraft:acacia_fence', 'lamp': LAMP, 'rim': RIM}
}

# ---------------------------------------------------------------- plans
def state(e):
    p = e.get('Properties')
    return e['Name'][1] + ('[' + ','.join(f'{k}={v[1]}' for k, v in sorted(p[1].items())) + ']' if p else '')
def parse(st):
    n, _, p = st.partition('[')
    e = {'Name': [8, n]}
    if p: e['Properties'] = [10, {k: [8, v] for k, v in (q.split('=') for q in p[:-1].split(','))}]
    return e
def blueprint(style, path):
    """{(x, y, z): state}, {(x, y, z): tile}, (sx, sy, sz)"""
    with gzip.open(os.path.join(STYLES, style, path + '.blueprint')) as f: d = nbtrw.load(f.read())
    sx, sy, sz = (d['size_' + a][1] for a in 'xyz'); pal = [state(e) for e in d['palette'][1][1]]; raw = d['blocks'][1]
    ids = struct.unpack(f'>{len(raw) // 2}H', raw)
    b = {(i % sx, i // (sx * sz), i // sx % sz): pal[ids[i]] for i in range(sx * sy * sz)}
    te = {tuple(t[a][1] for a in 'xyz'): {k: v for k, v in t.items() if k not in 'xyz'} for t in d['tile_entities'][1][1]}
    return b, te, (sx, sy, sz)
def door(b, size):
    """The column of the entrance on the front: the middle of the first gap at the height of the feet."""
    run, runs = [], []
    for x in range(size[0] + 1):
        if x < size[0] and b[x, FLOOR, 0] == AIR: run.append(x)
        elif run: runs.append(run); run = []
    return max(runs, key=len)[len(max(runs, key=len)) // 2] if runs else size[0] // 2

class Template:
    def __init__(s): s.b, s.te = {}, {}
    def jig(s, at, facing, name, target, pool, final):
        s.b[at] = f'minecraft:jigsaw[orientation={facing}_up]'
        s.te[at] = {'id': [8, 'minecraft:jigsaw'], 'name': [8, name], 'target': [8, target], 'pool': [8, pool], 'final_state': [8, final], 'joint': [8, 'aligned'],
                    'selection_priority': [3, 0], 'placement_priority': [3, 0]}
    def save(s, name, size):
        pal, idx, bl = [], {}, []
        for (x, y, z), st in sorted(s.b.items(), key=lambda i: (i[0][1], i[0][2], i[0][0])):
            if st not in idx: idx[st] = len(pal); pal.append(parse(st))
            te = s.te.get((x, y, z)); bl.append({'state': [3, idx[st]], 'pos': [9, (3, [x, y, z])], **({'nbt': [10, te]} if te else {})})
        root = {'DataVersion': [3, 3955], 'size': [9, (3, list(size))], 'palette': [9, (10, pal)], 'blocks': [9, (10, bl)], 'entities': [9, (10, [])]}
        f = os.path.join(DATA, 'structure', name + '.nbt'); os.makedirs(os.path.dirname(f), exist_ok=True)
        with open(f, 'wb') as o: o.write(gzip.compress(nbtrw.dump(root), 9, mtime=0))

def house(people, hut, name):
    """One plan as a template: its lot is cleared, what the plan leaves to the ground becomes ground. -> (w, d, column of the door)"""
    law = PEOPLE[people]; b, te, size = blueprint(law['style'], hut); t = Template(); col = door(b, size)
    for at, st in b.items():
        if st == SUB: st = AIR if at[1] >= FLOOR else law['ground'] if at[1] == FLOOR - 1 else law['base']
        elif st == SOLID: st = law['base'] if at[1] == 0 else law['ground']
        t.b[at] = st
        if at in te: t.te[at] = te[at]
    front = (col, FLOOR, 0)
    assert not front in t.te, (hut, 'something stands in its entrance')
    t.jig(front, 'north', 'dune:door', 'minecraft:empty', 'minecraft:empty', t.b[front])
    t.save(name, size)
    return size[0], size[2], col

# ---------------------------------------------------------------- layouts
TURN = {(0, 1): lambda x, z: (x, z), (0, -1): lambda x, z: (-x, -z), (1, 0): lambda x, z: (z, -x), (-1, 0): lambda x, z: (-z, x)}   # way from the street to the house -> its rotation
WAY = {(0, 1): 'south', (0, -1): 'north', (1, 0): 'east', (-1, 0): 'west'}
def lot(cell, way, houses):
    """The ground covered by any of these houses when its door stands at this cell."""
    pts = [TURN[way](x - col, z) for w, d, col in houses for x, z in ((0, 0), (w - 1, d - 1))]
    xs, zs = [cell[0] + p[0] for p in pts], [cell[1] + p[1] for p in pts]
    return min(xs), min(zs), max(xs), max(zs)
def hits(a, b, gap=0): return a[0] <= b[2] + gap and b[0] <= a[2] + gap and a[1] <= b[3] + gap and b[1] <= a[3] + gap

def arrange(plan, sizes):
    """-> square connectors [(x, z, way, lot)], streets {'e': (length, [(step, side, lot)])}, all rectangles"""
    taken = [(0, 0, P - 1, P - 1)]; square = []; streets = {}
    def put(cell, way, kind): taken.append(lot(cell, way, sizes[kind]))
    square.append((MID, P - 1, (0, 1), 'townhall')); put((MID, P), (0, 1), 'townhall')
    square.append((MID, 0, (0, -1), plan['n'])); put((MID, -1), (0, -1), plan['n'])
    ways = {'e': (P, 1), 'w': (-1, -1)}
    taken += [(P, MID - 2, R, MID + 2), (-R, MID - 2, -1, MID + 2)]      # the ground of both streets
    for k, (from_, step) in ways.items():
        got = []
        for side, kinds in zip((-1, 1), plan[k]):
            at = 2
            for kind in kinds:
                while True:
                    cell = (from_ + step * at, MID + side * 3); r = lot(cell, (0, side), sizes[kind])
                    if not any(hits(r, o, 0 if n in (3, 4) else 1) for n, o in enumerate(taken)): break
                    at += 1
                    assert at < R, (plan, kind, 'has no room')
                taken.append(r); got.append((at, side, kind)); at += 3
        if got: streets[k] = (max(g[0] for g in got) + 3, got)
    taken[3:5] = [((P, MID - 2, P + n - 1, MID + 2) if k == 'e' else (-n, MID - 2, -1, MID + 2)) for k, (n, _) in streets.items()]
    return square, streets, taken

def noise(*a): return zlib.crc32(repr(a).encode()) % 1000 / 1000
def street(law, name, k, length, lots, pool):
    """The first cell touches the square. Worn at its edges, a lamp now and then."""
    t = Template(); X = (lambda i: i) if k == 'e' else (lambda i: length - 1 - i)
    for i in range(length):
        for z in range(5):
            if z in (0, 4) and noise(name, i, z) < .35: continue
            if i > length - 3 and noise(name, i, z, 'end') < .4: continue
            t.b[X(i), 0, z] = law['way'][0 if noise(i, z, name, 1) < .6 else 1 if noise(i, z, name, 1) < .85 else 2]
    doors = {(i, 2 + 2 * side) for i, side, _ in lots}
    for i in range(5, length - 1, 9):
        z = 0 if (i // 9) % 2 else 4
        if all(abs(i - d) > 2 or z != dz for d, dz in doors):
            t.b[X(i), 0, z] = law['way'][2]; t.b[X(i), 1, z] = law['post'] + '[east=false,north=false,south=false,waterlogged=false,west=false]'; t.b[X(i), 2, z] = law['lamp']
    for i, side, kind in lots:
        t.b[X(i), 0, 2 + side] = law['way'][0]
        t.jig((X(i), 0, 2 + 2 * side), WAY[0, side], 'dune:lot', 'dune:door', pool(kind), law['way'][0])
    t.jig((X(0), 0, 2), 'west' if k == 'e' else 'east', 'dune:street', 'minecraft:empty', 'minecraft:empty', law['way'][0])
    t.save(name, (length, 3, 5))
def square(law, name, spots, streets, pool):
    t = Template()
    for x in range(P):
        for z in range(P):
            far = max(abs(x - MID), abs(z - MID))
            t.b[x, 0, z] = law['square'][1 if far in (4, 8) else 2 if (x + z) % 2 and far < 4 else 0]
    t.b[MID, 1, MID] = 'minecraft:bell[attachment=floor,facing=north,powered=false]'; t.te[MID, 1, MID] = {'id': [8, 'minecraft:bell']}   # the heart of the village, where caravans stop
    for n, (x, z) in enumerate([(1, 1), (P - 2, 1), (1, P - 2), (P - 2, P - 2)]):
        t.b[x, 1, z] = t.b[x, 2, z] = law['post'] + '[east=false,north=false,south=false,waterlogged=false,west=false]'; t.b[x, 3, z] = law['lamp']
        dx, dz = 1 if x < MID else -1, 1 if z < MID else -1
        for i, (a, c) in enumerate(((x + dx, z), (x, z + dz), (x + 2 * dx, z))):
            if noise(name, n, i) < .75:
                st = law['rim'][int(noise(name, n, i, 2) * len(law['rim']))]; t.b[a, 1, c] = st
                if 'barrel' in st: t.te[a, 1, c] = {'id': [8, 'minecraft:barrel']}
                if 'pot' in st: t.te[a, 1, c] = {'id': [8, 'minecraft:decorated_pot']}
    for x, z, way, kind in spots: t.jig((x, 0, z), WAY[way], 'dune:lot', 'dune:door', pool(kind), law['square'][0])
    for k in streets: t.jig((P - 1 if k == 'e' else 0, 0, MID), 'east' if k == 'e' else 'west', 'dune:way', 'dune:street', f'dune:{name}_{k}', law['square'][0])
    t.save(name, (P, 4, P))

# ---------------------------------------------------------------- files
def write(path, o):
    f = os.path.join(DATA, path); os.makedirs(os.path.dirname(f), exist_ok=True)
    with open(f, 'w', encoding='utf8', newline='\n') as h: h.write(json.dumps(o, indent=1) + '\n')
def pool_file(name, elements, projection, sunk=0):
    kind = {'element_type': 'dune_creatures:sunk_pool_element', 'ground_level_delta': sunk} if sunk else {'element_type': 'minecraft:single_pool_element'}
    write(f'worldgen/template_pool/{name}.json', {'fallback': 'minecraft:empty', 'elements': [{'weight': w, 'element': {**kind, 'location': f'dune:{loc}', 'processors': 'minecraft:empty', 'projection': projection}} for loc, w in elements]})

def options(law, size):
    """lot -> [(hut, plan, weight)] in a village of this size"""
    lv = lambda h: HUT[h] + str(1 if size < 3 or h in ('tavern', 'learn') else 2)
    return {'townhall': [(HUT['townhall'] + str(size), 1)], 'cook': [(lv('cook'), 1)], 'tavern': [(HUT['tavern'] + '1', 1)], 'guard': [(lv('guard'), 1)], 'learn': [(lv(h), 1) for h in ['learn'] + law['jobs'].get(size, [])],
            'home': [(HUT['home'] + h[-1], w) for h, w in HOMES[size]], 'work': [(lv(h), 1) for h in law['work']]}
def build(people, dry=False):
    law = PEOPLE[people]; made = {}; reach = [0, 0, 0, 0]; pads = {}
    def template(path):
        name = f"colony/{people}/{path.split('/')[-1]}"
        if path not in made: made[path] = (name, house(people, path, name) if not dry else (lambda b: (b[2][0], b[2][2], door(b[0], b[2])))(blueprint(law['style'], path)))
        return made[path]
    for size, plans in LAYOUTS.items():
        opts = options(law, size); sizes = {k: [template(p)[1] for p, _ in v] for k, v in opts.items()}
        pool = lambda kind: f'dune:colony/{people}/{kind}_{size}'
        starts = []; used = set()
        for i, plan in enumerate(plans):
            spots, streets, rects = arrange(plan, sizes); pads[size, i] = rects
            for a in range(len(rects)):
                for b in range(a): assert not hits(rects[a], rects[b]), (people, size, i, rects[a], rects[b])
                for j, f in enumerate((min, min, max, max)): reach[j] = f(reach[j], rects[a][j])
            used |= {s[3] for s in spots} | {l[2] for _, ls in streets.values() for l in ls}
            name = f"colony/{people}/square_{size}{'abc'[i]}"; starts.append((name, 1))
            if dry: continue
            square(law, name, spots, streets, pool)
            for k, (n, lots) in streets.items():
                street(law, f'{name}_{k}', k, n, lots, pool); pool_file(f'{name}_{k}', [(f'{name}_{k}', 1)], 'terrain_matching')
        if dry: continue
        for kind in used: pool_file(f'colony/{people}/{kind}_{size}', [(template(p)[0], w) for p, w in opts[kind]], 'rigid', FLOOR)
        pool_file(f'colony/{people}/start_{size}', starts, 'terrain_matching')
        write(f'worldgen/structure/colony_{people}_{size}.json', {'type': 'minecraft:jigsaw', 'biomes': f"#dune:has_structure/{law['set']}", 'step': 'surface_structures',
            'spawn_overrides': {'monster': {'bounding_box': 'full', 'spawns': []}}, 'terrain_adaptation': 'beard_thin', 'start_pool': f'dune:colony/{people}/start_{size}', 'size': 6,
            'start_height': {'absolute': 0}, 'project_start_to_heightmap': 'WORLD_SURFACE_WG', 'max_distance_from_center': 100, 'dimension_padding': {'bottom': 0, 'top': 120}, 'use_expansion_hack': False})
    assert max(map(abs, reach)) <= R, (people, reach)
    if dry: return pads
    f = os.path.join(DATA, 'worldgen', 'structure_set', law['set'] + '.json'); s = json.load(open(f, encoding='utf8'))
    s['structures'] = [{'structure': f'dune:colony_{people}_{n}', 'weight': w} for n, w in zip((1, 2, 3), law['weights'])]
    s['placement'].pop('apart', None)
    s['placement']['ground'] = {'radius': 40, 'max_rise': law['rise'], 'min_y': law['min_y'], 'footprint': {'width': P, 'depth': P, 'x1': reach[0], 'z1': reach[1], 'x2': reach[2], 'z2': reach[3]}}
    write(f"worldgen/structure_set/{law['set']}.json", s)
    tag = os.path.join(DATA, 'tags', 'worldgen', 'structure', law['set'] + '.json'); old = json.load(open(tag, encoding='utf8'))['values'] if os.path.exists(tag) else []
    names = [f'dune:colony_{people}_{n}' for n in (1, 2, 3)]
    write(f"tags/worldgen/structure/{law['set']}.json", {'values': [v for v in old if v not in names] + names})
    for n in (1, 2, 3): write(f'tags/worldgen/structure/colony_{people}_{n}.json', {'values': [f'dune:colony_{people}_{n}']})
    return pads

def draw(rects):
    x1, z1, x2, z2 = (f(r[i] for r in rects) for i, f in enumerate((min, min, max, max)))
    for z in range(z1, z2 + 1, 2): print(''.join(next((chr(97 + i) for i, r in enumerate(rects) if r[0] <= x <= r[2] and r[1] <= z <= r[3]), '.') for x in range(x1, x2 + 1)))

if __name__ == '__main__':
    if '--map' in sys.argv:
        for k, r in build(sys.argv[-1], dry=True).items(): print(k, len(r)); draw(r)
    else:
        for people in PEOPLE: print(people, {k: len(v) for k, v in build(people).items()})
