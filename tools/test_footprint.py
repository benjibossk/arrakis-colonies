"""The ground check of the big places (ClearOfPlacement.Footprint), run on the vanilla classes without the game.

The mod is built first. Then, from mods-src/dune-creatures:
    ./gradlew -q -I ../../tools/java/classpath.gradle printCp > cp.txt
    DUNE_CP=cp.txt JAVA_HOME=<jdk 21> python -X utf8 ../../tools/test_footprint.py
OLD_JAR=<jar of the mod before the footprint> also compares the check without one with that jar's.

tools/footprint_cases.json holds what the game itself saved: the corner chunk, turn and box of jigsaw pieces of many worlds, and
the real ground of places where the check of four times nine points let a building hang in the air."""
import json, os, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools'))
MOD = ROOT / 'mods-src/dune-creatures'
CASES = json.loads((ROOT / 'tools/footprint_cases.json').read_text(encoding='utf8'))
SETS = ROOT / 'server/kubejs/data/dune/worldgen/structure_set'
SHARED = ('giedi_sites', 'salusa_sites', 'kaitain_sites')   # they also hold published places: their sites must not move


def placement(name): return json.loads((SETS / f'{name}.json').read_text(encoding='utf8'))['placement']


def foot_args(f): return ' '.join(str(f[k]) for k in ('width', 'depth', 'x1', 'z1', 'x2', 'z2'))


def geometry():
    """The footprint of each JSON is that of its generator, and of the template as built."""
    import place_wallach as W, place_wallach_domes as D, place_smugglers_hollow as H, test_waterworks as T
    bad = []
    domes, hollow = D.build(), H.smugglers_hollow()
    rect = lambda cells: (min(x for x, z in cells), max(x for x, z in cells), min(z for x, z in cells), max(z for x, z in cells))
    for name, built, part in (('wallach_school', W.school().b, W.PAVED), ('wallach_domes', domes.b, rect(domes.floor)),
                              ('smugglers_hollow', hollow.b, rect(H.FOOT))):
        low = [min(k[i] for k in built) for i in range(3)]
        saved = T.read(name)
        size = [max(k[i] for k in saved) + 1 for i in range(3)]
        x1, x2, z1, z2 = part
        want = {'width': size[0], 'depth': size[2], 'x1': x1 - low[0], 'z1': z1 - low[2], 'x2': x2 - low[0], 'z2': z2 - low[2]}
        got = placement(name)['ground'].get('footprint')
        if got != want: bad.append(f'{name}: footprint {got}, the generator says {want}')
    ruins, ground = T.read('fremen_ruins'), placement('fremen_ruins')['ground']
    size, foot = [max(k[i] for k in ruins) + 1 for i in range(3)], ground.get('footprint') or {}
    if (foot.get('width'), foot.get('depth')) != (size[0], size[2]): bad.append(f'fremen_ruins: footprint {foot}, the template is {size}')
    buried = -json.loads((SETS.parent / 'structure/fremen_ruins.json').read_text(encoding='utf8'))['start_height']['absolute']
    if ground['max_rise'] >= buried: bad.append(f"fremen_ruins: {buried} blocks deep on ground that may fall {ground['max_rise']}: it stands bare")
    for name in SHARED:
        if 'footprint' in placement(name)['ground']: bad.append(f'{name}: a set with published places got a footprint')
    return bad


class Probe:
    def __init__(self, tmp):
        jdk = Path(os.environ['JAVA_HOME']) / 'bin'
        jars = [l.strip() for l in Path(os.environ['DUNE_CP']).read_text().splitlines() if l.strip()]
        jars += [str(MOD / 'build/moddev/artifacts' / f) for f in os.listdir(MOD / 'build/moddev/artifacts') if f.endswith('-merged.jar')]
        jars += [str(MOD / 'build/libs/dune-creatures-1.0.3.jar'), tmp]
        args = Path(tmp) / 'cp.args'
        args.write_text('-cp\n"%s"\n' % os.pathsep.join(jars).replace('\\', '/'))
        self.java, self.args = str(jdk / 'java'), f'@{args}'
        subprocess.run([str(jdk / 'javac'), '-proc:none', '-nowarn', self.args, '-d', tmp, str(ROOT / 'tools/java/FootprintProbe.java')],
                       check=True, capture_output=True)

    def ask(self, lines):
        r = subprocess.run([self.java, self.args, 'fr.dune.creatures.FootprintProbe'], input='\n'.join(lines) + '\n', capture_output=True, text=True, cwd=Path(self.args[1:]).parent)   # the game writes its logs there
        out = [l[2:] for l in r.stdout.splitlines() if l.startswith('= ')]   # the game's own log goes to the same stream
        if len(out) != len(lines): raise SystemExit(f'the probe answered {len(out)} of {len(lines)}\n{r.stdout[-2000:]}{r.stderr[-2000:]}')
        return out


def box(corner, turn, w, d):
    """The x and z span of a w x d template turned round the corner of its chunk, as the game saves it: x1, z1, x2, z2."""
    x, z = corner
    return {'NONE': (x, z, x + w - 1, z + d - 1), 'CLOCKWISE_90': (x - d + 1, z, x, z + w - 1),
            'CLOCKWISE_180': (x - w + 1, z - d + 1, x, z), 'COUNTERCLOCKWISE_90': (x, z - w + 1, x + d - 1, z)}[turn]


def turns(probe, shift=0):
    """Rotation and box against what the game saved. shift=1: the defect of a wrong draw."""
    starts = CASES['starts']
    got = probe.ask([f'rot {seed + shift} {cx} {cz}' for seed, cx, cz, *_ in starts])
    wrong = [s for s, turn in zip(starts, got) if turn != s[4]]
    lines = []
    for seed, cx, cz, name, turn, (x1, z1, x2, z2) in starts:
        w, d = x2 - x1 + 1, z2 - z1 + 1
        if turn.endswith('90'): w, d = d, w
        lines.append(f'points {seed + shift} {cx} {cz} {w} {d} 0 0 {w - 1} {d - 1}')
    outside = 0
    for (seed, cx, cz, name, turn, bb), line in zip(starts, probe.ask(lines)):
        pts = [tuple(map(int, p.split(','))) for p in line.split()]
        xs, zs = [p[0] for p in pts[1:]], [p[1] for p in pts[1:]]
        middle = (int((bb[0] + bb[2]) / 2), int((bb[1] + bb[3]) / 2))     # rounded towards zero, as Java divides
        outside += [min(xs), min(zs), max(xs), max(zs)] != bb or pts[0] != middle
    return len(wrong), outside, len(starts)


def sites(probe, tmp, footprint=True):
    """The real places: the old check accepted them, the footprint must refuse them."""
    bad = []
    for site in CASES['sites']:
        heights = Path(tmp) / f"{site['name']}.heights"
        heights.write_text(''.join(f'{x} {z} {h}\n' for x, z, h in site['heights']))
        g = placement(site['set'])['ground']
        seed, (cx, cz) = site['seed'], site['chunk']
        old = f"old {seed} {cx} {cz} {g['radius']} {g['max_rise']} {g['min_y']} {heights.as_posix()}"
        new = f"suits {seed} {cx} {cz} {foot_args(g['footprint'])} {g['max_rise']} {g['min_y']} {heights.as_posix()}" if footprint else old
        was, now = probe.ask([old, new])
        if 'MISSING' in was + now: bad.append(f"{site['name']}: the case lacks ground the check reads ({was}; {now})")
        if not was.startswith('true'): bad.append(f"{site['name']}: the check without a footprint should accept it, as the game did ({was})")
        if not now.startswith('false'): bad.append(f"{site['name']}: still accepted")
    return bad


def main():
    bad = geometry()
    print('footprints:', 'as generated' if not bad else 'WRONG')
    if 'DUNE_CP' not in os.environ:
        for m in bad: print('FAIL', m)
        print('SKIPPED: the rotation and ground checks need DUNE_CP and JAVA_HOME (see the top of this file)')
        return 1
    with tempfile.TemporaryDirectory() as tmp:
        probe = Probe(tmp)
        wrong, outside, n = turns(probe)
        print(f'turn: {n - wrong}/{n} as the game saved, {n - outside}/{n} boxes and middles')
        if wrong or outside: bad.append('the turn or the box differ from the game')
        found = sites(probe, tmp)
        print(f"{len(CASES['sites'])} real sites:", 'accepted before, refused now' if not found else 'WRONG')
        bad += found
        if os.environ.get('OLD_JAR'):
            differ, accepted = map(int, probe.ask([f"same {os.environ['OLD_JAR']} 20000"])[0].split())
            print(f'without a footprint: {differ} differences with the old jar over 20000 places ({accepted} accepted)')
            if differ or not 2000 < accepted < 18000: bad.append('the check without a footprint changed')
        wrong, outside, n = turns(probe, shift=1)
        caught = wrong > n / 2
        print(f'  defect "another draw": {"caught" if caught else "NOT CAUGHT"} ({wrong}/{n} turns differ)')
        if not caught: bad.append('the test does not notice a wrong draw')
        caught = any('still accepted' in m for m in sites(probe, tmp, footprint=False))
        print(f'  defect "no footprint": {"caught" if caught else "NOT CAUGHT"}')
        if not caught: bad.append('the test does not notice a missing footprint')
    for m in bad: print('FAIL', m)
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
