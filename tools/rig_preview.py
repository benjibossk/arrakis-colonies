"""The blades of the ornithopters as the mod draws them, on their hull: the positions come from the real Java of dune-ships.

    python -X utf8 tools/rig_preview.py out.png ship [px [five titles]]        (run from the root; needs javac, DUNE_CLIENT_DIR)"""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); MOD = ROOT + '/mods-src/dune-ships'
STATES = [('On the ground', 'FOLDED', 'FOLDED', 1, 0), ('Unfolding, 0.7 s', 'FOLDED', 'UNFOLDING', .7, 0), ('Beating', 'FOLDED', 'BEATING', 3.02, 0),
          ('Gliding', 'BEATING', 'GLIDING', 2, 0), ('Diving', 'BEATING', 'DIVING', 2, 14)]


def java(name): return os.path.join(os.environ['JAVA_HOME'], 'bin', name) if os.environ.get('JAVA_HOME') else name


def build():
    src = MOD + '/src/main/java/fr/dune/ships/'
    subprocess.run([java('javac'), '-encoding', 'utf8', '-d', MOD + '/build/tests', src + 'WingFlight.java', src + 'WingMotion.java', src + 'RigMesh.java', MOD + '/tests/RigDump.java'], check=True)


def definition(ship): return json.load(open(f'{MOD}/src/main/resources/data/dune_ships/dune_ships/ship/{ship}.json', encoding='utf8'))


def faces(wings, before, phase, seconds, piece):
    """[(material, alpha, four corners, normal)] in the axes of the structure."""
    a = [before, phase, seconds, piece, wings['axis'], wings['length'], wings['chord']]
    for b in wings['blades']: a += b['at'] + b['spread'] + b['folded'] + b['dive']
    t = subprocess.run([java('java'), '-cp', MOD + '/build/tests', 'fr.dune.ships.RigDump', *map(str, a)], check=True, capture_output=True, text=True).stdout
    for l in t.splitlines():
        m, al, *n = l.split(); n = list(map(float, n)); yield int(m), int(al), [n[i:i + 3] for i in (0, 3, 6, 9)], n[12:]


def main():
    import ship_render as R
    from PIL import Image, ImageDraw
    out, ship, px = sys.argv[1], sys.argv[2], float((sys.argv[3:] or [9])[0]); names = sys.argv[4:]; build(); d = definition(ship); w = d['wings']; rows = []
    path = f"{ROOT}/server/kubejs/data/dune/structure/{d['structure'].split(':')[1]}.nbt"
    for title, before, phase, sec, tilt in STATES:
        sc = R.Scene(path); sc.men = ((-3, 0, 2),) if not tilt and phase == 'FOLDED' else (); sc.tilt = tilt
        cols = [R.colour(w['vane']), R.colour(w['spar'])]
        sc.drawn = [(c, n, cols[m], al) for m, al, c, n in faces(w, before, phase, sec, .5)]
        rows.append((names[len(rows)] if names else title, [sc.render(v, px=px) for v in ('front34', 'side', 'front', 'top')]))
    cw = [max(r[1][i].width for r in rows) for i in range(4)]; H = sum(max(i.height for i in r) + 34 for _, r in rows)
    o = Image.new('RGB', (sum(cw), H), (226, 205, 170)); dr = ImageDraw.Draw(o); y = 0
    for t, r in rows:
        h = max(i.height for i in r); x = 0; dr.text((12, y + 4), t, (40, 30, 20), R.font(24))
        for k, i in enumerate(r): o.paste(i, (x + (cw[k] - i.width) // 2, y + 34 + (h - i.height) // 2)); x += cw[k]
        y += h + 34
    o.save(out); print(o.size)


if __name__ == '__main__': main()
