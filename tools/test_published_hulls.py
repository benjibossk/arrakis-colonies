"""A ship already built folds only if its hull is known block for block: each hull published so far (published_hulls.json, as of
dune-ships 1.2.0) must be the present structure of its ship or one of its "previous". Changing a published hull: save the old .nbt as
block_<name>_vN, list it in "previous". After a release, add the new hulls with --add."""
import gzip, hashlib, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHIPS = ROOT + '/mods-src/dune-ships/src/main/resources/data/dune_ships/dune_ships/ship'
LIST = ROOT + '/tools/published_hulls.json'


def hulls(ship):
    out = []
    for d in [ship] + ship.get('previous', []):
        with open(f'{ROOT}/server/kubejs/data/dune/structure/{d["structure"].split(":")[1]}.nbt', 'rb') as f:
            out.append({'sha1': hashlib.sha1(gzip.decompress(f.read())).hexdigest(), 'helm': d['helm']})
    return out


def main():
    with open(LIST, encoding='utf8') as f: known = json.load(f)
    now = {}
    for f in sorted(os.listdir(SHIPS)):
        with open(f'{SHIPS}/{f}', encoding='utf8') as h: now[f[:-5]] = hulls(json.load(h))
    if '--add' in sys.argv:
        for n, l in now.items(): known.setdefault(n, []).extend(h for h in l if h not in known.get(n, []))
        with open(LIST, 'w', encoding='utf8', newline='\n') as f:
            f.write('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in sorted(known.items())) + '\n}\n')
    lost = [(n, h) for n, l in known.items() for h in l if h not in now.get(n, [])]
    for n, h in lost: print(f'FAIL {n}: the published hull {h["sha1"][:8]} (helm {h["helm"]}) is gone, a ship built with it cannot be folded')
    print(f'published hulls: {sum(map(len, known.values())) - len(lost)} of {sum(map(len, known.values()))} still known'); sys.exit(bool(lost))


if __name__ == '__main__': main()
