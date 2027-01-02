"""Where the town of a planet falls on many seeds, and what its ground is like, without starting a single world.

    cd mods-src/dune-creatures && ./gradlew -q build && ./gradlew -q -I ../../tools/java/classpath.gradle printCp > cp.txt
    DUNE_CP=cp.txt DUNE_MODS=<server folder> JAVA_HOME=<jdk 21> python -X utf8 ../../tools/town_sites.py [set] [seed ...]

The vanilla noise classes read the noise settings of the planet with the density functions the pack really uses (dunemm replaces
some of those of the overworld), and the search is the one of the mod ("around" in OneSitePlacement): the sites are those of the game.
Only two things are left out, the biome asked by the structure and the other places. Without seeds: 24 drawn once and for all.
"""
import json, os, random, subprocess, sys, tempfile, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MOD = ROOT / 'mods-src/dune-creatures'
DATA = ROOT / 'server/kubejs/data/dune/worldgen'
PLANET = {'caladan_keep': 'caladan'}


def datapack(out, planet):
    with zipfile.ZipFile(next(Path(os.environ['DUNE_MODS'], 'mods').glob('dunemm-*.jar'))) as z:
        for n in z.namelist():
            if n.startswith(('data/minecraft/worldgen/density_function/', 'data/minecraft/worldgen/noise_settings/')) and n.endswith('.json'):
                z.extract(n, out)
    noise = json.loads((DATA / f'noise_settings/{planet}.json').read_text(encoding='utf8'))
    noise['surface_rule'] = {'type': 'minecraft:block', 'result_state': {'Name': 'minecraft:stone'}}   # colours the ground, never moves it
    f = Path(out, 'data/dune/worldgen/noise_settings', planet + '.json'); f.parent.mkdir(parents=True); f.write_text(json.dumps(noise))


def main(name='caladan_keep', *seeds):
    r = random.Random(20270101)
    seeds = seeds or [str(r.getrandbits(64) - 2 ** 63) for _ in range(24)]
    p = json.loads((DATA / f'structure_set/{name}.json').read_text(encoding='utf8'))['placement']
    around, ground = p['around'], p['ground']
    jars = [l.strip() for l in Path(os.environ['DUNE_CP']).read_text().splitlines() if l.strip()]
    jars.sort(key=lambda j: 'guava-32' not in j)       # two guavas on that path: the game wants the recent one
    jars += map(str, (MOD / 'build/moddev/artifacts').glob('*-merged.jar'))
    jars.append(str(max((MOD / 'build/libs').glob('dune-creatures-*.jar'), key=os.path.getmtime)))
    jdk = Path(os.environ['JAVA_HOME'], 'bin')
    with tempfile.TemporaryDirectory() as tmp:
        datapack(Path(tmp, 'pack'), PLANET[name])
        args = Path(tmp, 'cp.args'); args.write_text('-cp\n"%s"\n' % os.pathsep.join(jars + [tmp]).replace('\\', '/'))
        subprocess.run([jdk / 'javac', '-proc:none', '-nowarn', '-sourcepath', tmp, f'@{args}', '-d', tmp, ROOT / 'tools/java/TownSites.java'], check=True)
        f = ground['footprint']
        run = subprocess.run([jdk / 'java', '-Xmx2G', f'@{args}', 'fr.dune.creatures.TownSites', str(Path(tmp, 'pack')), PLANET[name],
                              *map(str, (around['from'], around['to'], *around['area'], f['width'], f['depth'], ground['max_rise'], ground['min_y'])), *seeds],
                             cwd=tmp, capture_output=True, text=True)
    rows = [l[2:].split() for l in run.stdout.splitlines() if l.startswith('= ')]
    if len(rows) != len(seeds): raise SystemExit(run.stdout[-3000:] + run.stderr[-3000:])
    print(f'{"seed":>21} {"corner":>12} {"turn":>20} firm  away street rise 5-95%  dig water%  ms')
    for s, x, z, turn, firm, away, street, rise, most, dig, wet, ms in rows:
        print(f'{s:>21} {x:>6}{z:>6} {turn:>20} {firm:5}{away:>5}{street:>6}{rise:>6}{most:>6}{dig:>6}{wet:>6}{ms:>6}')
    col = lambda i: sorted(float(r[i].replace(',', '.')) for r in rows)
    print(f'{sum(r[4] == "true" for r in rows)}/{len(rows)} with level ground under the place; away {col(5)[0]:.0f} to {col(5)[-1]:.0f}; rise {col(7)[0]:.0f} to {col(7)[-1]:.0f}; '
          f'dig {col(9)[0]} to {col(9)[-1]}; water up to {col(10)[-1]} %')


if __name__ == '__main__': main(*sys.argv[1:])
