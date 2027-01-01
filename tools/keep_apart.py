"""Writes "apart" in every structure set of ours: two places that can stand in the same biome never run into each other.

Run it LAST, after any tool that writes worldgen/structure_set (gen_structures, gen_arches, gen_chk, gen_fremen_village, gen_oldschools,
gen_rsd, gen_sbo, gen_storyplaces, gen_wikiplaces, place_rbr) and after any place changes its size:

    python -X utf8 tools/keep_apart.py            writes
    python -X utf8 tools/keep_apart.py --check    only says what is not up to date (ci_checks: tools/test_structure_sets.js)

Buried deposits (create_rns:deposit) are left out: they lie under the places and take no ground from them.
The distances written by hand ("clear_of") stay as they are. Here, of each pair, one set asks the other: never both, never in a circle
(the game would ask forever), hence one single order for all the sets, which also follows the rules that exist.
Standard library only.
"""
import glob, gzip, heapq, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import nbtrw

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'server', 'kubejs', 'data')
PYRAMID = 'cataclysm:cursed_pyramid'
BURIED = 'create_rns:deposit'   # the ore deposits of Create: Rock & Stone, under the ground
MARGIN = 1                      # chunks left between two places: their ground is shaped about 12 blocks around them
# Small finds of the desert: they give way to everything else
FINDS = ['rock_arches', 'harvester_harkonnen', 'harvester_smugglers', 'harvester_wreck', 'thopter_landing', 'troop_carrier', 'carryall_drop', 'crashed_ornithopter']

def read(ident, *kind):
    ns, name = ident.lstrip('#').split(':')
    path = os.path.join(DATA, ns, *kind, name + '.json')
    return json.load(open(path, encoding='utf8')) if os.path.exists(path) else None

def flat(value, *kind):
    """The names behind a tag, a name or a list of both."""
    out = set()
    for v in [value] if isinstance(value, str) else value:
        v = v if isinstance(v, str) else v['id']
        if v.startswith('#'): out |= flat((read(v, 'tags', *kind) or {'values': []})['values'], *kind)
        else: out.add(v)
    return out

# The game's own pieces are not in this repository: the sizes read in its jar
VANILLA = {'desert_meeting_point_1': (17, 9), 'desert_meeting_point_2': (12, 12), 'desert_meeting_point_3': (15, 15)}

def template(location):
    ns, name = location.split(':')
    with gzip.open(os.path.join(DATA, ns, 'structure', name + '.nbt')) as f: nbt = nbtrw.load(f.read())
    return nbt

def covers(structure, foot):
    """x1, z1, x2, z2 of all that this structure may cover, from the corner of its chunk, before it is turned."""
    s = read(structure, 'worldgen', 'structure'); boxes = []
    if s['size'] > 1 and foot: return foot['x1'], foot['z1'], foot['x2'], foot['z2']        # measured on the joined pieces
    if s['start_pool'] == 'minecraft:village/desert/town_centers': starts = [(size, None) for size in VANILLA.values()]
    else:
        starts = []
        for el in read(s['start_pool'], 'worldgen', 'template_pool')['elements']:
            nbt = template(el['element']['location']); size = nbt['size'][1][1]
            starts.append(((size[0], size[2]), nbt))
    for (w, d), nbt in starts:
        x = z = 0
        if 'start_jigsaw_name' in s:                                    # that block stands on the corner, not the template
            at = [b['pos'][1][1] for b in nbt['blocks'][1][1] if b.get('nbt', [0, {}])[1].get('name', [0, ''])[1] == s['start_jigsaw_name']]
            assert len(at) == 1, (structure, 'needs one start block', len(at))
            x, _, z = at[0]
        box = (-x, -z, w - 1 - x, d - 1 - z)
        if s['size'] > 1:                                               # it grows: as far from its middle as the game allows
            far = s['max_distance_from_center'] + 1; cx, cz = (box[0] + box[2]) // 2, (box[1] + box[3]) // 2
            box = (cx - far, cz - far, cx + far + 1, cz + far + 1)
        boxes.append(box)
    return tuple(f(b[i] for b in boxes) for i, f in enumerate((min, min, max, max)))

def plan():
    files = {'dune:' + os.path.basename(f)[:-5]: f for f in sorted(glob.glob(os.path.join(DATA, 'dune', 'worldgen', 'structure_set', '*.json')))}
    sets = {k: json.load(open(f, encoding='utf8')) for k, f in files.items()}
    sets = {k: s for k, s in sets.items() if any(read(e['structure'], 'worldgen', 'structure')['type'] != BURIED for e in s['structures'])}
    where, box = {}, {}
    for k, s in sets.items():
        names = [e['structure'] for e in s['structures']]
        where[k] = set().union(*[flat(read(n, 'worldgen', 'structure')['biomes'], 'worldgen', 'biome') for n in names])
        foot = s['placement'].get('ground', {}).get('footprint')
        each = [covers(n, foot) for n in names]
        box[k] = [int(f(b[i] for b in each)) for i, f in enumerate((min, min, max, max))]
        if 'around' in s['placement']: box[k] = s['placement']['around']['area']     # the ground of a town, kept free from the start
    asks = {k: {z['set'] for z in s['placement'].get('clear_of', [])} for k, s in sets.items()}
    for k, s in sets.items(): asks[k] |= {s['placement'].get('exclusion_zone', {}).get('other_set')} - {None}
    asks[PYRAMID] = flat(read(PYRAMID + '_avoid', 'tags', 'worldgen', 'structure_set')['values'], 'worldgen', 'structure_set')
    # one order: what a set asks comes before it; then the single places, the villages (by far the widest), the rare ones, the finds
    def rank(k):
        p = sets[k]['placement'] if k in sets else {}
        name = k.split(':')[1]; b = box.get(k, [0] * 4)
        if name in FINDS: return 4, FINDS.index(name), k
        if not p.get('type', '').startswith('dune_creatures:clear_of'): return 0, -(b[2] - b[0]) * (b[3] - b[1]), k
        return (1, 0, k) if name == 'fremen_village' else (2, -p['spacing'], k)
    left = {k: {o for o in v if o in asks} for k, v in asks.items()}; heap = [rank(k) for k, v in left.items() if not v]; heapq.heapify(heap); order = []
    while heap:
        k = heapq.heappop(heap)[2]; order.append(k)
        for o, v in left.items():
            if k in v:
                v.discard(k)
                if not v: heapq.heappush(heap, rank(o))
    assert len(order) == len(asks), ('these sets ask each other in a circle', sorted(set(asks) - set(order)))
    order = [k for k in order if k in sets]
    out = {}
    for i, k in enumerate(order):
        near = [o for o in order[:i] if where[o] & where[k]]
        ours = sets[k]['placement']['type'].startswith('dune_creatures:')
        assert ours or not near, (k, 'is placed by the game itself: put it first in the order')
        s = json.loads(json.dumps(sets[k])); s['placement'].pop('apart', None)
        if near: s['placement']['apart'] = {'area': box[k], 'from': [{'set': o, 'chunks': MARGIN, 'box': box[o]} for o in near]}
        out[k] = s
    return files, sets, out, order

def text(s):
    """One line for each neighbour: these lists are long."""
    t = re.sub(r'\[\s*(-?\d+),\s*(-?\d+),\s*(-?\d+),\s*(-?\d+)\s*\]', r'[\1, \2, \3, \4]', json.dumps(s, indent=1, ensure_ascii=False))
    return re.sub(r'\{\s*("set": "[^"]+"),\s*("chunks": \d+),\s*("box": \[[^]]+\])\s*\}', r'{ \1, \2, \3 }', t) + '\n'

def main():
    files, sets, out, order = plan(); late = [k for k in order if out[k] != sets[k]]
    if '--order' in sys.argv: print(*[f"{k} {len(out[k]['placement'].get('apart', {}).get('from', []))}" for k in order], sep='\n')
    if '--check' in sys.argv:
        for k in late: print('FAIL', k, 'is not up to date: python -X utf8 tools/keep_apart.py')
        return print(f'{len(order)} sets, {len(late)} to write') or (1 if late else 0)
    for k in late:
        with open(files[k], 'w', encoding='utf8', newline='\n') as f: f.write(text(out[k]))
    print(f'{len(order)} sets, {len(late)} written, {sum(len(s["placement"].get("apart", {}).get("from", [])) for s in out.values())} pairs')
    return 0

if __name__ == '__main__': sys.exit(main())
