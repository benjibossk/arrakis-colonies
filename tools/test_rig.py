"""The drawn blades against the hull they belong to: every root touches a block, no blade goes through the hull in any position.
Also runs the Java test of the flight. Needs a JDK (JAVA_HOME); without one it says so and stops.

    python -X utf8 tools/test_rig.py"""
import glob, os, shutil, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gzip, nbtrw
from rig_preview import ROOT, MOD, build, definition, faces, java


def solid(ship):
    d = nbtrw.load(gzip.decompress(open(f"{ROOT}/server/kubejs/data/dune/structure/{ship['structure'].split(':')[1]}.nbt", 'rb').read()))
    pal = [p['Name'][1] for p in d['palette'][1][1]]
    return {tuple(b['pos'][1][1]) for b in d['blocks'][1][1] if not pal[b['state'][1]].endswith(':air')}


def hits(blocks, polys, skip):
    """Share of the surface of the blades that is inside blocks, away from their roots."""
    n = bad = 0
    for _, al, c, _ in polys:
        for i in range(3):
            for j in range(3):
                u, v = (i + .5) / 3, (j + .5) / 3
                p = [(1 - u) * ((1 - v) * c[0][k] + v * c[3][k]) + u * ((1 - v) * c[1][k] + v * c[2][k]) for k in range(3)]
                if min(sum((a - b) ** 2 for a, b in zip(p, r)) for r in skip) < 1.5: continue
                n += 1; bad += tuple(int(q // 1) for q in p) in blocks
    return bad / max(1, n)


def main():
    if not shutil.which(java('javac')): return print('no JDK here: blades not checked')
    build(); err = []
    for path in sorted(glob.glob(f'{MOD}/src/main/resources/data/dune_ships/dune_ships/ship/*.json')):
        name = os.path.basename(path)[:-5]; d = definition(name)
        if 'wings' not in d: continue
        w = d['wings']; blocks = solid(d); roots = []
        for b in w['blades']:
            x, y, z = b['at']
            for s in (1, -1):
                q = x if s > 0 else 2 * w['axis'] - x; roots.append((q, y, z))
                if (int((q - .6 * s) // 1), int(y // 1), int(z // 1)) not in blocks: err.append(f'{name}: no block at the root {q, y, z}')
        worst = {}
        for before, phase, times in (('FOLDED', 'FOLDED', (0,)), ('FOLDED', 'UNFOLDING', (.2, .4, .6, .8, 1, 1.2)), ('BEATING', 'BEATING', [i * .03 for i in range(8)]), ('BEATING', 'GLIDING', (2,)),
                                     ('BEATING', 'DIVING', (.1, .2, .3, 2)), ('BEATING', 'FOLDED', (.8, 1.4, 2, 2.5))):
            for t in times:
                polys = list(faces(w, before, phase, t, 1)); worst[phase] = max(worst.get(phase, 0), hits(blocks, polys, roots))
        near, far = (sum(1 for _ in faces(w, 'BEATING', 'BEATING', 1, p)) for p in (2, 5)); still = sum(1 for _ in faces(w, 'FOLDED', 'FOLDED', 1, 2))
        print(f'{name}: inside the hull ' + ', '.join(f'{k.lower()} {v:.1%}' for k, v in worst.items()) + f'; faces {still} still, {near} beating')
        err += [f'{name}: {v:.1%} of the blades inside the hull, {k}' for k, v in worst.items() if v > .01]
    src = MOD + '/src/main/java/fr/dune/ships/'
    subprocess.run([java('javac'), '-encoding', 'utf8', '-cp', MOD + '/build/tests', '-d', MOD + '/build/tests', MOD + '/tests/WingFlightTest.java'], check=True)
    err += [] if subprocess.run([java('java'), '-cp', MOD + '/build/tests', 'fr.dune.ships.WingFlightTest']).returncode == 0 else ['WingFlightTest failed']
    for e in err: print('FAIL', e)
    sys.exit(bool(err))


if __name__ == '__main__': main()
