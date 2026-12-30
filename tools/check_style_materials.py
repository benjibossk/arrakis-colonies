"""Can every block of the colony styles be had in survival? Tickets 166 to 171.
usage : DUNE_MODS=<mods folder> python -X utf8 tools/check_style_materials.py [--full] [--why item] [--json file]
Reads the delivered blueprints, the world generation, the recipes (vanilla, mods, KubeJS), loot and merchants, then
sorts every block of every style into: home (the planet of the style), trade (the caravan of the House, rank 0), travel (another
planet, a ruin, a chest or a merchant won by reputation) or impossible.
Fails when a block is impossible, or when a level 1 hut asks for something that is neither home nor trade.
The vanilla data comes from the server libraries next to the mods folder (or DUNE_VANILLA=<server extra jar>)."""
import collections, glob, gzip, io, json, os, re, struct, subprocess, sys, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STYLES = f'{ROOT}/mods-src/dune-pillards/src/main/resources/blueprints/dune_pillards'
WANTED = re.compile(r'data/[^/]+/(recipe|tags/item|tags/worldgen/biome|loot_table|worldgen|dimension|structure|neoforge/biome_modifier)/.+\.(json|nbt)$')

# the planet a colony of each style stands on (docs: the oath sends the player to the planet of the House)
HOME = {'atreides_arrakis': 'arrakis', 'atreides_muaddib': 'arrakis', 'fremen_sietch': 'arrakis', 'smugglers_canyon': 'arrakis',
        'atreides_caladan': 'caladan', 'harkonnen_giedi_prime': 'giedi_prime', 'corrino_kaitain': 'kaitain', 'bene_gesserit_wallach': 'wallach_ix'}
# the caravan a newcomer can count on: the one of their own House
HOUSE = {'atreides_arrakis': 'atreides', 'atreides_muaddib': 'atreides', 'atreides_caladan': 'atreides', 'fremen_sietch': 'fremen',
         'smugglers_canyon': 'smugglers', 'harkonnen_giedi_prime': 'harkonnen', 'corrino_kaitain': 'corrino', 'bene_gesserit_wallach': 'bene_gesserit'}
CURRENCY = ['dunemm:spice', 'dune:solari']    # what a caravan is paid with: harvested or earned on Arrakis
M = lambda n: n if ':' in n else 'minecraft:' + n
TOOLS = ['minecraft:stone_pickaxe', 'minecraft:stone_axe', 'minecraft:stone_shovel', 'minecraft:shears']    # what the builder asks for


# ---------------------------------------------------------------- files
def sources(mods):
    """Vanilla server data, NeoForge (the c: tags), then the mods."""
    lib = f'{mods}/../libraries/net'
    vanilla = os.environ.get('DUNE_VANILLA') or next(iter(sorted(glob.glob(f'{lib}/minecraft/server/*/server-*-extra.jar'))), None)
    neoforge = sorted(glob.glob(f'{lib}/neoforged/neoforge/*/neoforge-*-universal.jar'))
    if not vanilla or not neoforge:
        print('SKIPPED: vanilla or NeoForge jar not found next to DUNE_MODS (set DUNE_VANILLA)'); sys.exit(0)
    return [vanilla, neoforge[-1]] + sorted(glob.glob(f'{mods}/*.jar'))


def data_files(mods):
    """path inside data -> function giving its bytes. Later sources override earlier ones."""
    out = {}
    def jar(z):
        for n in z.namelist():
            if WANTED.match(n): out[n] = (lambda z=z, n=n: z.read(n))
            elif n.startswith('META-INF/jarjar/') and n.endswith('.jar'): jar(zipfile.ZipFile(io.BytesIO(z.read(n))))
    for f in sources(mods): jar(zipfile.ZipFile(f))
    folders = glob.glob(f'{ROOT}/mods-src/*/src/main/resources') + sorted(glob.glob(f'{ROOT}/datapacks/*')) + [f'{ROOT}/server/kubejs']
    for base in folders:
        for f in glob.glob(f'{base}/data/**/*', recursive=True):
            n = os.path.relpath(f, base).replace('\\', '/')
            if WANTED.match(n): out[n] = (lambda f=f: open(f, 'rb').read())
    return out


def index(files):
    """kind -> {namespace:path -> reader}"""
    kinds = ('recipe', 'tags/item', 'tags/worldgen/biome', 'loot_table', 'worldgen/biome', 'worldgen/placed_feature', 'worldgen/configured_feature',
             'worldgen/noise_settings', 'dimension', 'structure', 'neoforge/biome_modifier')
    out = {k: {} for k in kinds}
    for n, read in files.items():
        _, ns, rest = n.split('/', 2)
        for k in kinds:
            if rest.startswith(k + '/'): out[k][f'{ns}:{rest[len(k) + 1:].rsplit(".", 1)[0]}'] = read
    return out


def js(read):
    return json.loads(read().decode('utf-8-sig'))


# ---------------------------------------------------------------- NBT (blueprints and structure templates)
def nbt(data):
    b = io.BytesIO(gzip.decompress(data) if data[:2] == b'\x1f\x8b' else data)
    num = lambda f, n: struct.unpack('>' + f, b.read(n))[0]
    text = lambda: b.read(num('H', 2)).decode('utf-8', 'replace')
    def value(t):
        if t <= 6: return num('bhiqfd'[t - 1], (1, 2, 4, 8, 4, 8)[t - 1])
        if t == 7: return b.read(num('i', 4))
        if t == 8: return text()
        if t == 9:
            e = num('b', 1); return [value(e) for _ in range(num('i', 4))]
        if t == 10:
            o = {}
            while True:
                k = num('b', 1)
                if not k: return o
                name = text(); o[name] = value(k)
        n = num('i', 4); w = 4 if t == 11 else 8
        return struct.unpack(f'>{n}{"i" if w == 4 else "q"}', b.read(n * w))
    b.read(1); text(); return value(10)


def needed(state):
    """The items one placed block asks of the builder."""
    n, p = state['Name'], state.get('Properties', {})
    if n.startswith('structurize:') or n in ('minecraft:air', 'minecraft:cave_air'): return []
    # MineColonies' own placement handlers ask the builder nothing for these two
    if n in ('minecolonies:blockhutbarrackstower', 'minecolonies:blockminecoloniesnamedgrave', 'minecolonies:decorationcontroller'): return []   # the builder brings the controller: MineColonies counts it as a free block
    if p.get('half') == 'upper' and re.search(r'_door$|tall_|large_fern|sunflower|lilac|rose_bush|peony', n): return []
    if p.get('part') == 'head': return []
    ns, s = n.split(':')
    if ns == 'minecraft' and s.startswith('potted_'): return ['minecraft:flower_pot', M({'azalea_bush': 'azalea', 'flowering_azalea_bush': 'flowering_azalea'}.get(s[7:], s[7:]))]
    if ns == 'minecraft' and s == 'water_cauldron': return ['minecraft:cauldron', 'minecraft:water_bucket']
    s2 = {'water': 'water_bucket', 'lava': 'lava_bucket', 'wall_torch': 'torch', 'soul_wall_torch': 'soul_torch', 'redstone_wall_torch': 'redstone_torch',
          'redstone_wire': 'redstone', 'farmland': 'dirt', 'dirt_path': 'dirt', 'sweet_berry_bush': 'sweet_berries', 'wheat': 'wheat_seeds', 'carrots': 'carrot',
          'potatoes': 'potato', 'beetroots': 'beetroot_seeds', 'tripwire': 'string', 'cave_vines': 'glow_berries', 'cave_vines_plant': 'glow_berries',
          'kelp_plant': 'kelp', 'tall_seagrass': 'seagrass', 'pumpkin_stem': 'pumpkin_seeds', 'melon_stem': 'melon_seeds', 'fire': 'flint_and_steel',
          'weeping_vines_plant': 'weeping_vines', 'twisting_vines_plant': 'twisting_vines', 'big_dripleaf_stem': 'big_dripleaf', 'bamboo_sapling': 'bamboo',
          'powder_snow': 'powder_snow_bucket'}.get(s) if ns == 'minecraft' else None
    if s2: s = s2
    elif '_wall_' in s and re.search(r'_wall_(banner|sign|hanging_sign|head|skull)$', s): s = s.replace('_wall_', '_')
    count = 2 if p.get('type') == 'double' and s.endswith('slab') else int(p.get('candles', p.get('pickles', 1)))
    return [f'{ns}:{s}'] * count


def blueprints():
    """(style, hut, level) -> Counter of items. Level 0: the mine pieces and the supply camp."""
    out = collections.defaultdict(collections.Counter)
    for f in glob.glob(f'{STYLES}/**/*.blueprint', recursive=True):
        rel = os.path.relpath(f, STYLES).replace('\\', '/')
        style, name = rel.split('/')[0], rel.rsplit('/', 1)[1][:-len('.blueprint')]
        m = re.match(r'([a-z]+?)([1-5])$', name)
        hut, level = (m.group(1), int(m.group(2))) if m and '/mineshafts/' not in rel else (name, 0)
        r = nbt(open(f, 'rb').read())
        ids = collections.Counter()
        for v in r['blocks']: ids[(v >> 16) & 0xffff] += 1; ids[v & 0xffff] += 1
        if r['size_x'] * r['size_y'] * r['size_z'] % 2: ids[r['blocks'][-1] & 0xffff] -= 1
        for i, n in ids.items():
            for item in needed(r['palette'][i]): out[(style, hut, level)][item] += n
    return out


# ---------------------------------------------------------------- the rules: inputs (all needed) -> outputs
class Rules:
    def __init__(s):
        s.rules, s.makes = [], collections.defaultdict(list)

    def add(s, out, ins, why):
        """ins: list of requirements, each a tuple of alternatives."""
        ins = [(x,) if isinstance(x, str) else tuple(x) for x in ins]
        for o in ([out] if isinstance(out, str) else out):
            s.makes[o].append(len(s.rules)); s.rules.append((o, ins, why))

    def close(s, seeds):
        """Everything obtainable from the seeds: item -> the rule that gave it first (None for a seed)."""
        have = {x: None for x in seeds}
        waiting, missing = collections.defaultdict(list), []
        todo = list(have)
        for i, (o, ins, _) in enumerate(s.rules):
            missing.append(len(ins))
            for j, alt in enumerate(ins):
                for a in alt: waiting[a].append((i, j))
            if not ins and o not in have: have[o] = i; todo.append(o)
        done = set()
        k = 0
        while k < len(todo):
            x = todo[k]; k += 1
            for i, j in waiting.get(x, ()):
                if (i, j) in done: continue
                done.add((i, j)); missing[i] -= 1
                o = s.rules[i][0]
                if not missing[i] and o not in have: have[o] = i; todo.append(o)
        return have


def tags(idx):
    raw = collections.defaultdict(list)
    for tid, read in idx['tags/item'].items():
        d = js(read)
        for v in d.get('values', []): raw[tid].append(v['id'] if isinstance(v, dict) else v)
    return raw


def merged_tags(files, kind):
    """Tags are added up across sources, not replaced."""
    out = collections.defaultdict(list)
    pat = re.compile(rf'data/([^/]+)/{kind}/(.+)\.json$')
    for name, reads in files.items():
        m = pat.match(name)
        if not m: continue
        for read in reads:
            for v in js(read).get('values', []): out[f'{m[1]}:{m[2]}'].append(v['id'] if isinstance(v, dict) else v)
    return out


def expand(tag, raw, seen=()):
    out = []
    for v in raw.get(tag, ()):
        if v.startswith('#'):
            if v[1:] not in seen: out += expand(v[1:], raw, seen + (tag,))
        else: out.append(v)
    return out


def ingredient(x, raw):
    """Alternatives of one ingredient (empty tuple: nothing known satisfies it)."""
    if isinstance(x, str):
        x = re.sub(r'^\d+x ', '', x)
        return tuple(expand(x[1:], raw)) if x.startswith('#') else (x,)
    if isinstance(x, list): return tuple(a for y in x for a in ingredient(y, raw))
    if 'fluid' in x or 'fluidTag' in x or x.get('type') in ('fluid_tag', 'fluid_stack', 'neoforge:single', 'neoforge:tag') and 'amount' in x:
        f = x.get('fluid') or x.get('fluidTag') or x.get('fluid_tag') or x.get('tag') or ''
        return ('fluid:' + f.split(':')[-1],)
    for k in ('item', 'id'):
        if k in x: return (x[k],)
    if 'tag' in x: return tuple(expand(x['tag'], raw))
    if 'items' in x: return ingredient(x['items'], raw)
    if 'children' in x: return ingredient(x['children'], raw)
    if 'base' in x: return ingredient(x['base'], raw)
    return ()


STATIONS = {'smelting': ['minecraft:furnace'], 'blasting': ['minecraft:blast_furnace'], 'smoking': ['minecraft:smoker'], 'campfire_cooking': ['minecraft:campfire'],
            'stonecutting': ['minecraft:stonecutter'], 'smithing_transform': ['minecraft:smithing_table'], 'create:crushing': ['create:crushing_wheel'],
            'create:milling': ['create:millstone'], 'create:mixing': ['create:mechanical_mixer', 'create:basin'], 'create:compacting': ['create:mechanical_press', 'create:basin'],
            'create:pressing': ['create:mechanical_press'], 'create:cutting': ['create:mechanical_saw'], 'create:splashing': ['create:encased_fan', 'fluid:water'],
            'create:haunting': ['create:encased_fan', 'minecraft:soul_campfire'], 'create:filling': ['create:spout'], 'create:emptying': ['create:item_drain'],
            'create:deploying': ['create:deployer'], 'create:sequenced_assembly': ['create:deployer'], 'create:mechanical_crafting': ['create:mechanical_crafter'],
            'createaddition:rolling': ['createaddition:rolling_mill']}


def recipe(rules, d, raw, rid):
    kind = d.get('type', '').replace('minecraft:', '')
    ins, outs = [], []
    for k in ('ingredients', 'key', 'ingredient', 'base', 'addition', 'template', 'in', 'input'):
        v = d.get(k)
        if v is None: continue
        if k == 'key': v = list(v.values())
        elif k != 'ingredients' and k != 'in': v = [v]
        ins += [ingredient(x, raw) for x in v if x not in ({}, [])]
    for step in d.get('sequence', []):
        transit = d.get('transitional_item', {}).get('id')
        ins += [a for a in (ingredient(x, raw) for x in step.get('ingredients', [])) if a != (transit,)]
    res = d.get('results') or d.get('result') or d.get('out') or []
    for r in res if isinstance(res, list) else [res]:
        if isinstance(r, str): outs.append(re.sub(r'^\d+x ', '', r))
        elif 'amount' in r: outs.append('fluid:' + r.get('id', r.get('fluid', '')).split(':')[-1])
        elif r.get('id') or r.get('item'):
            o = r.get('id') or r['item']
            outs.append(o if isinstance(o, str) else o.get('id'))
    if not ins or not outs: return
    if d.get('heat_requirement') not in (None, 'none'): ins.append(('create:blaze_burner',))
    ins += [(x,) for x in STATIONS.get(kind, [])]
    rules.add([M(o) for o in outs], ins, f'recipe {rid}')


def loaded(d, mods):
    def ok(c):
        t = c.get('type', '')
        if t.endswith('mod_loaded'): return c['modid'] in mods
        if t.endswith('item_exists'): return c['item'].split(':')[0] in mods
        if t.endswith(':not'): return not ok(c['value'])
        if t.endswith(':and'): return all(map(ok, c['values']))
        if t.endswith(':or'): return any(map(ok, c['values']))
        return not t.endswith(':false')
    return all(map(ok, d.get('neoforge:conditions', [])))


def removed(rid, d, filters):
    def hit(f):
        if isinstance(f, list): return any(map(hit, f))
        out = json.dumps([d.get('results'), d.get('result')]) if d else ''
        for k, v in f.items():
            if k == 'id' and rid != v: return False
            if k == 'mod' and not rid.startswith(v + ':'): return False
            if k == 'type' and d.get('type') != v: return False
            if k == 'output' and f'"{v}"' not in out: return False
            if k == 'input' and f'"{v}"' not in json.dumps([d.get('ingredients'), d.get('key'), d.get('ingredient')]): return False
            if k == 'not' and hit(v): return False
        return True
    return any(map(hit, filters))


def block_loot(rules, block, table):
    """block:<id> -> items, with the tool the drop asks for (shears, or the Silk Touch enchantment)."""
    def walk(e, need):
        conds = json.dumps(e.get('conditions', []))
        if 'inverted' not in conds:
            silk, shears = 'silk_touch' in conds, 'minecraft:shears' in conds
            if silk or shears: need = need | {'#shears_or_silk' if silk and shears else '#silk' if silk else 'minecraft:shears'}
        if e.get('type', '').endswith(':item'): rules.add(e['name'], [f'block:{block}'] + sorted(need), f'mined from {block}')
        for c in e.get('children', []): walk(c, need)
    for pool in table.get('pools', []):
        for e in pool.get('entries', []): walk({**e, 'conditions': e.get('conditions', []) + pool.get('conditions', [])}, set())


def growth(rules):
    """What the game does without a recipe."""
    add = lambda out, ins, why: rules.add(out, ins, why)
    dirt = ('minecraft:dirt', 'minecraft:grass_block', 'minecraft:coarse_dirt', 'minecraft:podzol', 'minecraft:moss_block')
    for w in ('oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak', 'cherry'):
        add([f'block:minecraft:{w}_log', f'block:minecraft:{w}_leaves'], [f'minecraft:{w}_sapling', dirt], f'grown from {w} sapling')
    add(['block:dunemm:mesquite_log', 'block:dunemm:mesquite_leaves'], ['dunemm:mesquite_sapling'], 'grown from mesquite sapling')
    axe = ('minecraft:wooden_axe', 'minecraft:stone_axe', 'minecraft:iron_axe')
    for w in ('oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak', 'cherry', 'mangrove'):
        for part in ('log', 'wood'): add(f'minecraft:stripped_{w}_{part}', [f'minecraft:{w}_{part}', axe], 'stripped with an axe')
    for p in ('cactus', 'sugar_cane', 'bamboo', 'kelp', 'sweet_berries', 'brown_mushroom', 'red_mushroom', 'wheat_seeds', 'carrot', 'potato'):
        add(f'minecraft:{p}', [f'minecraft:{p}'], 'farmed')
    for seed, crop in (('wheat_seeds', 'wheat'), ('pumpkin_seeds', 'pumpkin'), ('melon_seeds', 'melon_slice'), ('beetroot_seeds', 'beetroot')):
        add(f'minecraft:{crop}', [f'minecraft:{seed}', dirt], 'farmed')
    add('minecolonies:compost', ['minecolonies:barrel_block', dirt], 'composted in a barrel')
    add('minecraft:bone_meal', ['minecraft:composter', ('minecraft:wheat_seeds', 'minecraft:cactus', 'minecraft:kelp', 'minecraft:wheat')], 'composted')
    for out in ('azalea', 'flowering_azalea', 'moss_carpet', 'short_grass'):
        add(f'minecraft:{out}', ['minecraft:moss_block', 'minecraft:bone_meal'], 'bone meal on moss')
    add(['minecraft:dandelion', 'minecraft:poppy'], ['minecraft:grass_block', 'minecraft:bone_meal'], 'bone meal on grass')
    for c in ('cut_copper', 'cut_copper_stairs', 'cut_copper_slab', 'copper_block', 'copper_grate', 'copper_bulb', 'chiseled_copper'):
        chain = [c] + [f'{a}_{"copper" if c == "copper_block" else c}' for a in ('exposed', 'weathered', 'oxidized')]
        for a, b in zip(chain, chain[1:]): add(f'minecraft:{b}', [f'minecraft:{a}'], 'left to weather')
    for colour in ('white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray', 'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black'):
        add(f'minecraft:{colour}_concrete', [f'minecraft:{colour}_concrete_powder', 'fluid:water'], 'powder in water')
    add('minecraft:mud', ['minecraft:dirt', 'minecraft:potion'], 'water bottle on dirt')
    add('minecraft:potion', ['minecraft:glass_bottle', 'fluid:water'], 'bottle filled')
    add('minecraft:water_bucket', ['minecraft:bucket', 'fluid:water'], 'bucket filled')
    add('fluid:water', ['minecraft:water_bucket'], 'poured')
    add('fluid:water', ['block:minecraft:ice'], 'ice broken')
    add('minecraft:lava_bucket', ['minecraft:bucket', 'fluid:lava'], 'bucket filled')
    add('#silk', ['minecraft:enchanting_table', 'minecraft:lapis_lazuli'], 'Silk Touch enchantment')
    add('#shears_or_silk', ['minecraft:shears'], 'shears')
    add('#shears_or_silk', ['#silk'], 'Silk Touch')


# ---------------------------------------------------------------- planets
def planets(idx, files):
    """planet -> natural block ids, and planet -> mobs."""
    biome_tags = merged_tags(files, 'tags/worldgen/biome')
    def biome_set(x):
        if isinstance(x, list): return {b for y in x for b in biome_set(y)}
        return set(expand(x[1:], biome_tags)) if x.startswith('#') else {x}
    modifiers = [js(r) for r in idx['neoforge/biome_modifier'].values()]
    blocks, mobs, memo, templates = {}, {}, {}, {}

    def palette(tid):
        if tid not in templates:
            read = idx['structure'].get(tid)
            d = nbt(read()) if read else {}
            templates[tid] = {e['Name'] for p in d.get('palettes', [d.get('palette', [])]) for e in p}
        return templates[tid]

    def walk(o, out, seen):
        if isinstance(o, dict):
            if isinstance(o.get('Name'), str): out.add(o['Name'])
            for t in o.get('templates', []) if isinstance(o.get('templates'), list) else []:
                if isinstance(t, str): out |= palette(t)
            for v in o.values(): walk(v, out, seen)
        elif isinstance(o, list):
            for v in o: walk(v, out, seen)
        elif isinstance(o, str) and ':' in o:
            for k in ('worldgen/placed_feature', 'worldgen/configured_feature'):
                if o in idx[k] and (k, o) not in seen:
                    seen.add((k, o))
                    if (k, o) not in memo: memo[k, o] = js(idx[k][o])
                    walk(memo[k, o], out, seen)

    for dim, read in idx['dimension'].items():
        if not dim.startswith('dune:'): continue
        g = js(read)['generator']; src = g.get('biome_source', {})
        biomes = {b['biome'] for b in src.get('biomes', [])} or ({src['biome']} if 'biome' in src else set())
        if not biomes: continue
        planet = dim.split(':')[1]; out = set(); found = set()
        if isinstance(g.get('settings'), str) and g['settings'] in idx['worldgen/noise_settings']:
            walk(js(idx['worldgen/noise_settings'][g['settings']]), out, set())
        for b in biomes:
            d = js(idx['worldgen/biome'][b])
            feats = {f for step in d.get('features', []) for f in (step if isinstance(step, list) else [step]) if isinstance(f, str)}
            spawns = [x for group in d.get('spawners', {}).values() for x in group]
            for m in modifiers:
                if 'biomes' not in m or b not in biome_set(m['biomes']): continue
                listed = m.get('features', [])
                listed = {listed} if isinstance(listed, str) else set(listed)
                if m['type'] == 'neoforge:add_features': feats |= listed
                elif m['type'] == 'neoforge:remove_features': feats -= listed
                elif m['type'] == 'neoforge:add_spawns': s = m['spawners']; spawns += s if isinstance(s, list) else [s]
            walk(sorted(feats), out, set())
            found |= {x['type'] for x in spawns}
        blocks[planet], mobs[planet] = out, found
    return blocks, mobs


def banned_mobs():
    """The vanilla monsters the pack never lets spawn: they drop nothing on any planet."""
    text = open(f'{ROOT}/server/kubejs/server_scripts/dune_immersion.js', encoding='utf-8').read()
    names = re.search(r";\[([^\]]*)\]\s*\.forEach\(n => \{ IMM_BANNED_MOBS", text)
    return {'minecraft:' + n for n in re.findall(r"'(\w+)'", names[1])}


def drops(table):
    if isinstance(table, dict):
        if str(table.get('type', '')).endswith(':item') and 'name' in table: yield table['name']
        for v in table.values(): yield from drops(v)
    elif isinstance(table, list):
        for v in table: yield from drops(v)


# ---------------------------------------------------------------- everything together
def build(mods):
    files = data_files(mods)
    idx = index(files)
    # tags add up: keep every source of each one
    stacked = collections.defaultdict(list)
    add = lambda n, read: stacked[n].append(read) if '/tags/' in n else None
    for f in sources(mods):
        z = zipfile.ZipFile(f)
        for n in z.namelist():
            if '/tags/' in n and WANTED.match(n): add(n, lambda z=z, n=n: z.read(n))
    for n, read in files.items():
        if '/tags/' in n: add(n, read)
    raw = merged_tags(stacked, 'tags/item')
    out = subprocess.run(['node', f'{ROOT}/tools/style_recipes.js', f'{ROOT}/server/kubejs'], capture_output=True, text=True, encoding='utf-8')
    if out.returncode: print(out.stderr[-2000:]); sys.exit(1)
    kube = json.loads(out.stdout)

    rules = Rules()
    modids = {'minecraft', 'neoforge', 'c'} | {n.split(':')[0] for n in idx['recipe']} | {n.split(':')[0] for n in idx['loot_table']}
    for rid, read in idx['recipe'].items():
        d = js(read)
        if loaded(d, modids) and not removed(rid, d, kube['removed']): recipe(rules, d, raw, rid)
    for i, r in enumerate(kube['recipes']):
        d = r.get('json') or r
        recipe(rules, d, raw, f'kubejs {r.get("id", i)}')
    block_ids = set()
    for tid, read in idx['loot_table'].items():
        ns, p = tid.split(':')
        if p.startswith('blocks/'):
            b = f'{ns}:{p[7:]}'; block_ids.add(b); block_loot(rules, b, js(read))
    growth(rules)

    natural, mobs = planets(idx, stacked_or(files, stacked))
    seeds = {}
    for planet, blocks in natural.items():
        s = {f'block:{b}' for b in blocks}
        if 'minecraft:water' in blocks: s.add('fluid:water')
        if 'minecraft:lava' in blocks: s.add('fluid:lava')
        for mob in mobs[planet] - banned_mobs():
            ns, p = mob.split(':')
            t = idx['loot_table'].get(f'{ns}:entities/{p}')
            if t: s |= set(drops(js(t)))
            if mob == 'minecraft:sheep': s.add('minecraft:white_wool')
            if mob == 'minecraft:chicken': s.add('minecraft:egg')
        seeds[planet] = s

    ruins, loot = set(), set()
    for tid, read in idx['structure'].items():
        if not tid.startswith('dune'): continue
        d = nbt(read())
        ruins |= {f'block:{e["Name"]}' for p in d.get('palettes', [d.get('palette', [])]) for e in p}
    for tid, read in idx['loot_table'].items():
        if tid.startswith('dune') and ':entities/' not in tid and ':blocks/' not in tid: loot |= set(drops(js(read)))

    sold = lambda text: set(re.findall(r'sell:\{id:"([a-z0-9_.:/]+)"', text))
    newcomer = {style: sold(kube['offers'][HOUSE[style]]['0']) if HOUSE[style] not in kube['banned'].get(f'dune:{planet}', []) else set()
                for style, planet in HOME.items()}
    everyone = {x for o in kube['offers'].values() for v in o.values() for x in sold(v)}
    for f in glob.glob(f'{ROOT}/server/kubejs/data/**/*.snbt', recursive=True):
        everyone |= set(re.findall(r'sell:\{(?:count:\d+,)?id:"([a-z0-9_.:/]+)"', open(f, encoding='utf-8').read()))
    return rules, seeds, newcomer, everyone, ruins, loot


def stacked_or(files, stacked):
    """Biome tags of every source, under the same shape as merged_tags wants."""
    return {n: r for n, r in stacked.items() if '/tags/worldgen/biome/' in n}


def explain(rules, have, item, depth=0, seen=None):
    seen = set() if seen is None else seen
    pad = '  ' * depth
    if item not in have: print(pad + item + ' : NOT OBTAINABLE'); return
    i = have[item]
    if i is None: print(pad + item + ' : given (terrain, mob, merchant)'); return
    print(f'{pad}{item} : {rules.rules[i][2]}')
    if item in seen or depth > 7: return
    seen.add(item)
    for alt in rules.rules[i][1]:
        explain(rules, have, next(a for a in alt if a in have), depth + 1, seen)


def main():
    mods = os.environ.get('DUNE_MODS')
    if not mods or not glob.glob(f'{mods}/*.jar'): print('SKIPPED: set DUNE_MODS to the folder of the installed mods'); return 0
    rules, seeds, newcomer, everyone, ruins, loot = build(mods)
    plans = blueprints()
    all_seeds = set().union(*seeds.values())
    far = rules.close(all_seeds | everyone | ruins | loot | set(CURRENCY))
    full, bad, report = '--full' in sys.argv, 0, {}
    for style in sorted({k[0] for k in plans}):
        planet = HOME[style]
        home = rules.close(seeds[planet])
        trade = rules.close(seeds[planet] | newcomer[style] | set(CURRENCY))
        if '--why' in sys.argv:
            item = sys.argv[sys.argv.index('--why') + 1]
            for label, have in (('home', home), ('trade', trade), ('travel', far)):
                if item in have or label == 'travel': print(f'== {style} ({label})'); explain(rules, have, item); break
            continue
        items = {i for k, c in plans.items() if k[0] == style for i in c}
        kind = {i: 'home' if i in home else 'trade' if i in trade else 'travel' if i in far else 'IMPOSSIBLE' for i in items}
        first = {i for k, c in plans.items() if k[0] == style and k[2] == 1 for i in c}
        count = lambda s: collections.Counter(kind[i] for i in s)
        line = lambda c: ', '.join(f'{c[k]} {k}' for k in ('home', 'trade', 'travel', 'IMPOSSIBLE'))
        print(f'{style} ({planet}) all levels: {line(count(items))} | level 1: {line(count(first))}')
        huts = lambda i: sorted({f'{k[1]}{k[2] or ""}' for k, c in plans.items() if k[0] == style and i in c})
        for t in TOOLS:
            if t not in trade: bad += 1; print(f'   FAIL tool       {t}  (the builder cannot work without it)')
        for i in sorted(items):
            fails = kind[i] == 'IMPOSSIBLE' or (i in first and kind[i] == 'travel')
            if fails: bad += 1
            if fails or full and kind[i] != 'home':
                h = huts(i)
                print(f'   {"FAIL " if fails else ""}{kind[i]:10} {i}  ({len(h)} plans: {", ".join(h[:4])}{"…" if len(h) > 4 else ""})')
        report[style] = {'planet': planet, 'class': kind, 'plans': {f'{k[1]}{k[2] or ""}': dict(c) for k, c in plans.items() if k[0] == style}}
    if '--json' in sys.argv:
        json.dump(report, open(sys.argv[sys.argv.index('--json') + 1], 'w', encoding='utf-8'), indent=1, sort_keys=True)
    if '--why' not in sys.argv: print(f'{bad} problem(s)')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
