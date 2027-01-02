#!/usr/bin/env python3
"""Static checker of the quest book and of the camp / oath scripts.

Usage: DUNE_MODS=<dedicated server folder> python tools/check_quests.py

The server folder holds mods/ and libraries/ (NeoForge install). Item and entity
ids are read from the jars and from the KubeJS startup scripts, dimensions from
the data folders, then everything the quests and scripts reference is checked.
Exit code 1 on any error. Nothing is checked in game.
"""
import glob, io, json, os, re, sys, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import snbt

KJS = os.path.join(ROOT, 'server', 'kubejs')
LOCALES = 'de_de en_us es_es fr_fr it_it ja_jp ko_kr pl_pl pt_br ru_ru zh_cn'.split()
# added by the Guild travel work, not necessarily present in this branch
EXTERNAL_DIMENSIONS = {'dune:caladan', 'dune:giedi_prime', 'dune:kaitain', 'dune:salusa_secundus', 'dune:wallach_ix'}

# ids used by the scripts that are neither items nor entities (effect, biome, attribute...)
OTHER_IDS = {'minecraft:circle', 'minecraft:cleric', 'minecraft:desert', 'minecraft:fisherman', 'minecraft:taiga',
             'minecraft:regeneration',
             'minecolonies:mc_mob_damage'}

errors = []
# worm_chain is a registered entity without a lang key
items, entities = set(), {'dune_worms:worm_chain'}
dimensions = {'minecraft:overworld', 'minecraft:the_nether', 'minecraft:the_end'} | EXTERNAL_DIMENSIONS
jar_lang = {}


def read(path):
    with io.open(path, encoding='utf-8') as f:
        return f.read()


def scan(z):
    for name in z.namelist():
        m = re.match(r'assets/([^/]+)/(?:models/item|items)/(.+)\.json$', name)
        if m:
            items.add(m[1] + ':' + m[2])
        elif re.match(r'assets/[^/]+/lang/en_us\.json$', name):
            try:
                data = json.loads(z.read(name).decode('utf-8-sig'), strict=False)
            except ValueError:
                continue
            jar_lang.update(data)
        elif re.match(r'data/[^/]+/dimension/.+\.json$', name):
            p = name.split('/')
            dimensions.add(p[1] + ':' + '/'.join(p[3:])[:-5])
        elif name.startswith('META-INF/jarjar/') and name.endswith('.jar'):
            scan(zipfile.ZipFile(io.BytesIO(z.read(name))))


def load_jars(server):
    jars = glob.glob(os.path.join(server, 'mods', '*.jar'))
    jars += glob.glob(os.path.join(server, 'libraries/net/neoforged/neoforge/*/*universal.jar'))
    vanilla = glob.glob(os.path.join(server, 'libraries/net/minecraft/server/*/server-*-extra.jar'))
    if not jars or not vanilla:
        sys.exit('check_quests: no mods/ or vanilla jar under DUNE_MODS')
    for j in jars + vanilla:
        with zipfile.ZipFile(j) as z:
            scan(z)
    for key in jar_lang:
        m = re.match(r'(item|block|entity)\.([a-z0-9_]+)\.([a-z0-9_]+)$', key)
        if m:
            (entities if m[1] == 'entity' else items).add(m[2] + ':' + m[3])


def load_scripts():
    """Ids registered by the KubeJS startup scripts, including the two loops."""
    for path in glob.glob(os.path.join(KJS, 'startup_scripts', '*.js')):
        src = read(path)
        items.update(re.findall(r"(?:create|plant)\('(dune:[a-z0-9_]+)'[,)]", src))
        for prefix, table in (('mat_', 'maisons'), ('etendard_', 'maisons'), ('fanion_', 'maisons'), ('', 'lames')):
            m = re.search(r'const %s = \{(.*?)\}' % table, src, re.S)
            if m:
                items.update('dune:' + prefix + k for k in re.findall(r'(\w+)\s*:', m[1]))
        # the outfits: DUNE_ARMURES.<family>, four pieces each
        for family in re.findall(r'^DUNE_ARMURES\.(\w+) = \{', src, re.M):
            items.update('dune:%s_%s' % (family, piece) for piece in ('helmet', 'chestplate', 'leggings', 'boots'))
    for path in glob.glob(os.path.join(KJS, 'data', '*', 'dimension', '*.json')):
        p = path.replace('\\', '/').split('/')
        dimensions.add(p[-3] + ':' + p[-1][:-5])


def check_item(item, where):
    if item not in items:
        errors.append('%s: unknown item %s' % (where, item))


def check_book(copy):
    base = os.path.join(ROOT, copy, 'config', 'ftbquests', 'quests')
    chapters = {os.path.basename(p)[:-5]: snbt.load(p) for p in sorted(glob.glob(os.path.join(base, 'chapters', '*.snbt')))}
    ids, deps, titled = {}, {}, []

    def claim(i, where):
        if i in ids:
            errors.append('%s: id %s already used by %s' % (where, i, ids[i]))
        ids[i] = where

    for name, ch in chapters.items():
        where = '%s/%s' % (copy, name)
        claim(ch['id'], where)
        titled.append('chapter.%s.title' % ch['id'])
        check_item(ch['icon']['id'], where)
        spots = {}
        for quest in ch['quests']:
            qw = '%s quest %s' % (where, quest['id'])
            claim(quest['id'], qw)
            titled.append('quest.%s.title' % quest['id'])
            deps[quest['id']] = quest.get('dependencies', [])
            spot = (quest['x'], quest['y'])
            if spot in spots:
                errors.append('%s: same position as quest %s' % (qw, spots[spot]))
            spots[spot] = quest['id']
            if not quest['tasks']:
                errors.append(qw + ': no task')
            for t in quest['tasks']:
                claim(t['id'], qw + ' task')
                if t['type'] == 'item':
                    check_item(t['item']['id'], qw + ' task')
                elif t['type'] == 'kill':
                    if t['entity'] not in entities:
                        errors.append('%s: unknown entity %s' % (qw, t['entity']))
                elif t['type'] == 'dimension':
                    if t['dimension'] not in dimensions:
                        errors.append('%s: unknown dimension %s' % (qw, t['dimension']))
                elif t['type'] == 'structure':
                    ns, name = t['structure'].lstrip('#').split(':')
                    if not os.path.exists(os.path.join(KJS, 'data', ns, 'tags', 'worldgen', 'structure', name + '.json')):
                        errors.append('%s: unknown structure tag %s' % (qw, t['structure']))
                elif t['type'] not in ('checkmark', 'custom'):
                    errors.append('%s: unchecked task type %s' % (qw, t['type']))
            for r in quest['rewards']:
                claim(r['id'], qw + ' reward')
                if r['type'] == 'item':
                    check_item(r['item']['id'], qw + ' reward')
                elif r['type'] == 'command':
                    check_command(r['command'], qw)
                else:
                    errors.append('%s: unchecked reward type %s' % (qw, r['type']))

    for quest, needed in deps.items():
        for d in needed:
            if d not in deps:
                errors.append('%s: quest %s depends on missing quest %s' % (copy, quest, d))
    done, stack = set(), set()

    def visit(q):
        if q in stack:
            errors.append('%s: dependency cycle through %s' % (copy, q))
            return
        if q in done or q not in deps:
            return
        stack.add(q)
        for d in deps[q]:
            visit(d)
        stack.discard(q)
        done.add(q)

    for q in list(deps):
        visit(q)

    reference = None
    for locale in LOCALES:
        path = os.path.join(base, 'lang', locale + '.snbt')
        if not os.path.exists(path):
            errors.append('%s: lang file %s missing' % (copy, locale))
            continue
        text = snbt.load(path)
        for key in titled:
            if not text.get(key):
                errors.append('%s %s: missing %s' % (copy, locale, key))
        for key in text:
            owner = key.split('.')[1]
            if owner not in ids:
                errors.append('%s %s: %s refers to no chapter or quest' % (copy, locale, key))
        if reference is None:
            reference = set(text)
        elif set(text) != reference:
            errors.append('%s %s: keys differ from %s: %s' % (copy, locale, LOCALES[0], sorted(set(text) ^ reference)[:4]))
    return set(ids), len(deps)


def check_command(command, where):
    factions = 'fremen|atreides|harkonnen|corrino|smugglers|bene_gesserit'
    if not (re.match(r'/dune_serment \{p\} (%s)$' % factions, command)
            or re.match(r'/dune_rep \{p\} -?\d+ (%s)$' % factions, command)
            or re.match(r'/dune_pot(_team)? \{p\} [1-9]\d*$', command)
            or command in ('/dune_decree {p}', '/dune_decree {p} export', '/dune_style {p} muaddib')):
        errors.append('%s: unexpected command %s' % (where, command))


def check_scripts(quest_ids):
    lang = {}
    for locale in LOCALES:
        keys = {}
        for folder in ('dune', 'dune_quests'):
            path = os.path.join(KJS, 'assets', folder, 'lang', locale + '.json')
            if os.path.exists(path):
                keys.update(json.loads(read(path)))
        lang[locale] = keys
    for name in ('dune_factions.js', 'dune_camps.js', 'dune_raids.js'):
        src = read(os.path.join(KJS, 'server_scripts', name))
        src = re.sub(r'(?m)^\s*//.*$', '', src)
        for q in re.findall(r"'([0-9A-F]{16})'", src):
            if q not in quest_ids:
                errors.append('%s: unknown quest id %s' % (name, q))
        for key in set(re.findall(r"'(dune\.[a-z0-9_.]+)'", src)):
            for locale in LOCALES:
                if key.endswith('.') or key.endswith('_'):
                    if not any(k.startswith(key) for k in lang[locale]):
                        errors.append('%s: no lang key starts with %s in %s' % (name, key, locale))
                elif key not in lang[locale]:
                    errors.append('%s: lang key %s missing in %s' % (name, key, locale))
        for path in glob.glob(os.path.join(KJS, 'data', '*', 'banner_pattern', '*.json')):
            p = path.replace('\\', '/').split('/')
            OTHER_IDS.add(p[-3] + ':' + p[-1][:-5])
        namespaces = {i.split(':')[0] for i in items}
        for ref in set(re.findall(r"""['" ]((?:[a-z0-9_]+):[a-z0-9_/]+)(?=['" \[{])""", re.sub(r'"insertion":"[^"]*"', "", src))):
            if ref.split(':')[0] not in namespaces:
                continue
            if ref.endswith('_') or "startsWith('%s')" % ref in src:  # prefix of a family of ids
                if any(i.startswith(ref) for i in items | entities):
                    continue
            if ref not in items | entities | dimensions | OTHER_IDS:
                errors.append('%s: unknown id %s' % (name, ref))


def main():
    server = os.environ.get('DUNE_MODS')
    if not server:
        sys.exit(__doc__)
    load_jars(server)
    load_scripts()
    ids, count = check_book('server')
    check_book('pack')
    check_scripts(ids)
    for e in errors:
        print('ERROR', e)
    print('check_quests: %d quests, %d items and %d entities known, %d errors'
          % (count, len(items), len(entities), len(errors)))
    sys.exit(1 if errors else 0)


if __name__ == '__main__':
    main()
