"""Puts the approved spice silo models into the colony styles of dune_pillards.
Usage: python -X utf8 tools/silo_blueprints.py <folder with <house>/storage/silo1..5.blueprint>
The blocks are copied as they are: only the hut block and its tile change, from the warehouse the
models were drawn around to the silo of dune_pillards."""
import gzip, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import nbtrw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PACKS = f'{ROOT}/mods-src/dune-pillards/src/main/resources/blueprints/dune_pillards'
# style folder -> model. The three Atreides styles share the same silo.
STYLES = {'atreides_arrakis': 'atreides', 'atreides_caladan': 'atreides', 'atreides_muaddib': 'atreides',
          'bene_gesserit_wallach': 'benegesserit', 'corrino_kaitain': 'corrino', 'fremen_sietch': 'fremen',
          'harkonnen_giedi_prime': 'harkonnen', 'smugglers_canyon': 'contrebandiers'}
DRAWN, HUT, TYPE = 'minecolonies:blockhutwarehouse', 'dune_pillards:blockhutspicesilo', 'dune_pillards:spicesilo'


def convert(raw, pack, level):
    root = nbtrw.load(gzip.decompress(raw))
    name, path = f'silo{level}', f'craftsmanship/storage/silo{level}.blueprint'
    huts = [e for e in root['palette'][1][1] if e['Name'][1] == DRAWN]
    if len(huts) != 1: raise ValueError(f'{pack} {name}: {len(huts)} hut block(s)')
    huts[0]['Name'] = [8, HUT]
    at = root['optional_data'][1]['structurize'][1]['primary_offset'][1]
    here = [t for t in root['tile_entities'][1][1] if all(t[a][1] == at[a][1] for a in 'xyz')]
    if len(here) != 1: raise ValueError(f'{pack} {name}: {len(here)} tile(s) at the anchor')
    t = here[0]
    data = t['blueprintDataProvider'][1]
    data.update({'pack': [8, pack], 'path': [8, path], 'schematicName': [8, name]})
    seat = {a: t[a] for a in 'xyz'}
    t.clear()
    t.update({'id': [8, 'minecolonies:colonybuilding'], 'type': [8, TYPE], 'pack': [8, pack], 'path': [8, path],
              'mirror': [1, 0], 'rotation': [1, 0], 'colony': [3, 0], 'inventory': [9, (10, [{'empty': [1, 1]} for _ in range(27)])],
              'version': [3, 0], 'inWarehouse': [1, 0], 'blueprintDataProvider': [10, data], **seat})
    root['name'] = [8, name]
    mods = {m for m in root['required_mods'][1][1]} | {'dune_pillards', 'minecolonies'}
    root['required_mods'] = [9, (8, sorted(mods))]
    return path, gzip.compress(nbtrw.dump(root), 9, mtime=0)


def main(src):
    import json
    for style, model in STYLES.items():
        pack = json.load(open(f'{PACKS}/{style}/pack.json', encoding='utf-8'))['name']
        for level in range(1, 6):
            path, data = convert(open(f'{src}/{model}/storage/silo{level}.blueprint', 'rb').read(), pack, level)
            out = f'{PACKS}/{style}/{path}'
            os.makedirs(os.path.dirname(out), exist_ok=True)
            open(out, 'wb').write(data)
    print(f'{len(STYLES) * 5} files written')


if __name__ == '__main__':
    main(sys.argv[1])
