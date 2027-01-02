"""The drawn blades, and the balloons of the carryall, against the hull they belong to: every root touches a block, no blade goes through the hull in any position.
Also runs the Java tests of the flight and of the load set down. Needs a JDK (JAVA_HOME); without one it says so and stops.

    python -X utf8 tools/test_rig.py"""
import glob, os, shutil, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gzip, nbtrw
from rig_preview import ROOT, MOD, balloons, build, definition, faces, java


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


def gas(name, lift, blocks):
    """The balloons: over their cells, out of the hull, higher than it, closed faces turned outwards, a pace that can be seen."""
    err = []; tall = max(y for _, y, _ in blocks) + 1; top = {}
    for r in lift['roots']:
        if not any((int(r[0]), int(r[1]) - k, int(r[2])) in blocks for k in (0, 1, 2)): err.append(f'{name}: no cell under the balloon at {r}')
    for sec in (0, 1, 2, 3, lift['inflate'] + 1):
        polys = list(balloons(lift, sec)); top[sec] = max(p[1] for c, _, _ in polys for p in c)
        bad = hits(blocks, [(0, 255, c, n[0]) for c, n, _ in polys], lift['roots'])
        if bad > .01: err.append(f'{name}: {bad:.1%} of the balloons inside the hull after {sec} s')
        for c, n, _ in polys:
            a, b = ([c[i][k] - c[j][k] for k in range(3)] for i, j in ((2, 0), (3, 1))); g = (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
            if sum(q * q for q in g) > 1e-4 and sum(q * w for q, w in zip(g, n[0])) < 0: err.append(f'{name}: a face of a balloon is turned inwards after {sec} s'); break
    full = top[lift['inflate'] + 1]; empty = max(p[1] for c, _, _ in balloons(lift, 9, lift['deflate'] + 1) for p in c)
    near, far = (sum(1 for _ in balloons(lift, 9, 0, f)) for f in (False, True))
    print(f'{name}: balloons up to {full:.0f} blocks over a hull of {tall}, {empty:.0f} when empty; faces {near} near, {far} far')
    if full < 2 * tall: err.append(f'{name}: the full balloons are not much higher than the ship')
    if empty > tall + 4: err.append(f'{name}: the empty balloons do not go back in the hull')
    if not 3 <= lift['inflate'] <= 5: err.append(f'{name}: the balloons must fill in 3 to 5 s')
    if near > 3000: err.append(f'{name}: {near} faces is too much')
    return err


def main():
    if not shutil.which(java('javac')): return print('no JDK here: blades not checked')
    build(); err = []
    for path in sorted(glob.glob(f'{MOD}/src/main/resources/data/dune_ships/dune_ships/ship/*.json')):
        name = os.path.basename(path)[:-5]; d = definition(name)
        if 'balloons' in d: err += gas(name, d['balloons'], solid(d))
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
    for name in ('WingFlightTest', 'SetDownTest'):
        subprocess.run([java('javac'), '-encoding', 'utf8', '-cp', MOD + '/build/tests', '-sourcepath', src[:-len('fr/dune/ships/')], '-d', MOD + '/build/tests', f'{MOD}/tests/{name}.java'], check=True)
        if subprocess.run([java('java'), '-cp', MOD + '/build/tests', 'fr.dune.ships.' + name]).returncode: err.append(name + ' failed')
    for e in err: print('FAIL', e)
    sys.exit(bool(err))


if __name__ == '__main__': main()
