#!/usr/bin/env python3
"""Cheap checks run before a branch is merged into main.

Usage:  python tools/ci_checks.py [base-ref]     (default: origin/main)
The base ref limits the commit checks to the commits of the branch.
"""
import concurrent.futures
import hashlib
import json
import os
import pathlib
import re
import struct
import subprocess
import sys
import tomllib
import zlib

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
# Built from two parts so that this file does not match its own check.
SESSION_LINK = 'claude.ai/code/' + 'session'
ALLOWED_EMAILS = ('noreply@github.com', 'noreply@anthropic.com')


def git(*args):
    return subprocess.run(['git', *args], cwd=ROOT, check=True, capture_output=True,
                          text=True, encoding='utf-8', errors='replace').stdout


def tracked(pattern):
    return [p for p in git('ls-files', '-z', pattern).split('\0') if p]


def check_json():
    errors = []
    for path in tracked('*.json'):
        if '/config/' in path:
            continue  # mod configuration files may be JSON5
        try:
            with open(os.path.join(ROOT, path), encoding='utf-8-sig') as f:
                json.load(f)
        except ValueError as e:
            errors.append('%s: %s' % (path, e))
    return errors


def check_duel_damage():
    """MineColonies looks for a damage type named after the fighter: without it his blow throws and never lands."""
    base = os.path.join(ROOT, 'server', 'kubejs')
    with open(os.path.join(base, 'server_scripts', 'dune_duel.js'), encoding='utf-8') as f:
        names = re.findall(r"^  \w+: \{ name: '([^']+)'", f.read(), re.M)
    # the opponents that dune_tleilax.js adds while the game runs
    with open(os.path.join(base, 'server_scripts', 'dune_tleilax.js'), encoding='utf-8') as f:
        for line in re.findall(r"DUELS\[[^\n]*name: ([^\n]*?), color", f.read()):
            names += re.findall(r"'([^']+)'", line)
    if not names:
        return ['dune_duel.js: no opponent found, check_duel_damage must be updated']
    return ['%s: no damage type in data/minecolonies/damage_type' % n for n in names
            if not os.path.exists(os.path.join(base, 'data', 'minecolonies', 'damage_type', n + '.json'))]


def check_web_server():
    return ['%s must not be committed (it holds an auth token)' % p
            for p in tracked('*web_server.json')]


def sha256(path):
    with open(os.path.join(ROOT, 'pack', path), 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def check_pack_index():
    """A stale index.toml makes the installation fail on the player's side."""
    def load(name):
        with open(os.path.join(ROOT, 'pack', name), 'rb') as f:
            return tomllib.load(f)

    errors = ['pack/%s does not match index.toml, run "packwiz refresh"' % entry['file']
              for entry in load('index.toml')['files']
              if sha256(entry['file']) != entry['hash']]
    if sha256('index.toml') != load('pack.toml')['index']['hash']:
        errors.append('pack/pack.toml does not match index.toml, run "packwiz refresh"')
    return errors


def check_commits(base):
    errors = []
    added = [line for line in git('diff', base + '...HEAD').splitlines()
             if line.startswith('+')]
    if any(SESSION_LINK in line for line in added):
        errors.append('the diff adds a Claude session link')
    for sha in git('rev-list', base + '..HEAD').split():
        author, committer, message = git('show', '-s', '--format=%ae%x00%ce%x00%B', sha).split('\0', 2)
        if SESSION_LINK in message or 'Claude-Session:' in message:
            errors.append('%s: Claude session link in the commit message' % sha[:8])
        for email in (author, committer):
            if not (email.endswith('@users.noreply.github.com') or email in ALLOWED_EMAILS):
                errors.append('%s: author or committer is not a noreply address' % sha[:8])
    return errors


def check_mod_versions():
    """The game shows the version of neoforge.mods.toml, the jar is named after build.gradle: both must agree."""
    errors = []
    for gradle in sorted((pathlib.Path(ROOT) / 'mods-src').glob('*/build.gradle')):
        toml = gradle.parent / 'src/main/resources/META-INF/neoforge.mods.toml'
        built = re.search(r"^version\s*=\s*['\"]([^'\"]+)", gradle.read_text(encoding='utf-8'), re.M)
        shown = toml.exists() and re.search(r'^version\s*=\s*"([^"]+)"', toml.read_text(encoding='utf-8'), re.M)
        if built and shown and '$' not in shown[1] and built[1] != shown[1]:
            errors.append('%s: build.gradle says %s, neoforge.mods.toml says %s' % (gradle.parent.name, built[1], shown[1]))
    return errors


def check_npc_relief():
    """Owner's rule: every NPC wears relief clothes. A preset or a summoned villager needs a marker "dune:<house>/<job>" with its outfit."""
    errors = []
    relief = pathlib.Path(ROOT) / 'mods-src/dune-pillards/src/main/resources/assets/dune_pillards/relief'
    skins = pathlib.Path(ROOT) / 'server/kubejs/assets/minecolonies/textures/entity/citizen'
    dressed = (relief / '_regles.json').read_text(encoding='utf-8')
    for path in sorted((pathlib.Path(ROOT) / 'server/kubejs/data').glob('*/easy_npc/preset/**/*.npc.snbt')):
        text = path.read_text(encoding='utf-8')
        # a preset may also wear the outfit of a House's own people, if that job has relief clothes and a skin
        shared = re.search(r'"insertion":"dune:(?!pnj/)([a-z]+)/([a-z]+)"', text)
        if shared and '"%s"' % shared[2] in dressed and list((skins / shared[1]).glob(shared[2] + 'male1*.png')):
            continue
        found = re.search(r'"insertion":"dune:pnj/([a-z]+)"', text)
        if not found:
            errors.append('%s: flat NPC, no "insertion":"dune:pnj/<job>" in its name' % path.name)
        elif not (relief / ('pn_%s.json' % found[1])).exists() or not (skins / 'pnj' / (found[1] + 'male1.png')).exists():
            errors.append('%s: no relief outfit "%s", draw it in tools/pnj_dune.py' % (path.name, found[1]))
    for path in sorted((pathlib.Path(ROOT) / 'server/kubejs/server_scripts').glob('**/*.js')):
        text = path.read_text(encoding='utf-8')
        for found in re.finditer(r'summon (?:minecraft:)?(?:villager|wandering_trader)\b', text):
            # the command only, up to the next one: a marker in its name, or a name object that receives one
            command = text[found.end():found.end() + 600].split('summon ')[0]
            name = re.search(r'JSON\.stringify\((\w+)\)', command)
            if not re.search(r'"insertion":"dune:', command) and not (name and re.search(name[1] + r'\.insertion = [`\'"]dune:', text)):
                errors.append('%s:%d: villager without a "dune:<house>/<job>" insertion, it would look flat'
                              % (path.name, text.count('\n', 0, found.start()) + 1))
        for house, job in re.findall(r'"insertion":"dune:([a-z]+)/([a-z]+)"', text):
            if not list((skins / house).glob(job + 'male1*.png')):
                errors.append('%s: unknown outfit dune:%s/%s' % (path.name, house, job))
    return errors


def png_alpha(data):
    """(width, height, alpha rows) of an 8 bit RGBA PNG without interlace, as Pillow writes them (CI has no Pillow)"""
    width, height, depth, colour, _, _, interlace = struct.unpack('>IIBBBBB', data[16:29])
    if (depth, colour, interlace) != (8, 6, 0):
        raise ValueError('not an 8 bit RGBA PNG')
    packed, at = b'', 8
    while at < len(data):
        size = struct.unpack('>I', data[at:at + 4])[0]
        if data[at + 4:at + 8] == b'IDAT':
            packed += data[at + 8:at + 8 + size]
        at += 12 + size
    raw, stride, rows, prev = zlib.decompress(packed), width * 4, [], bytearray(width * 4)
    for y in range(height):
        kind, line = raw[y * (stride + 1)], bytearray(raw[y * (stride + 1) + 1:(y + 1) * (stride + 1)])
        for i in range(3, stride, 4):  # the filters never mix channels: the alpha bytes are enough
            a, b, c = line[i - 4] if i >= 4 else 0, prev[i], prev[i - 4] if i >= 4 else 0
            if kind == 4:
                p, q, r = abs(b - c), abs(a - c), abs(a + b - 2 * c)
                line[i] = (line[i] + (a if p <= q and p <= r else b if q <= r else c)) & 255
            elif kind:
                line[i] = (line[i] + (a, b, (a + b) // 2)[kind - 1]) & 255
        rows.append(bytes(line[3::4]))
        prev = line
    return width, height, rows


def check_citizen_skins():
    """A job cube of a MineColonies model (beard, apron, bag...) shows whatever our skin painted under its texture
    zone, such as a pale plate under the chin: these zones must stay fully transparent."""
    errors, seen = [], {}
    cubes = json.loads((pathlib.Path(ROOT) / 'tools/citizen_cubes.json').read_text())
    # the side edge of the female healer's glasses falls on the back of the right arm: sleeve cloth, 1 pixel wide
    edge = (53, 25, 7, 7, 1)
    for side in ('pack', 'server'):
        skins = pathlib.Path(ROOT) / side / 'kubejs/assets/minecolonies/textures/entity/citizen'
        for path in sorted(skins.glob('*/*.png')):
            sex = re.search(r'(female|male)\d+', path.name)
            if not sex or path.name.startswith('guardsardaukar'):  # husk soldier, not a citizen model
                continue
            data = path.read_bytes()
            key = (hashlib.sha256(data).digest(), sex[1])
            if key not in seen:
                width, height, rows = png_alpha(data)
                seen[key] = None
                for u, v, w, h, d, tw, th in cubes[sex[1]]:
                    if width * th != height * tw or (u, v, w, h, d) == edge:  # skin of another model
                        continue
                    k = width // tw
                    for x, y, fw, fh in ((u + d, v, w, d), (u + d + w, v, w, d), (u, v + d, 2 * d + 2 * w, h)):
                        if any(any(row[x * k:(x + fw) * k]) for row in rows[y * k:(y + fh) * k]):
                            seen[key] = (u, v)
            if seen[key]:
                errors.append('%s/%s/%s: paint under the job cube at %d,%d (tools/habitants_dune.py base())'
                              % (side, path.parent.name, path.name, *seen[key]))
    return errors[:20]


# A test that hangs is stopped and named: without a limit the whole check waits for it, and says nothing
TIME_LIMIT = 900  # seconds


def run(command):
    try:
        result = subprocess.run(command, cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=TIME_LIMIT)
    except subprocess.TimeoutExpired as late:
        said = (late.stdout or b'').decode('utf8', 'replace')
        return command, 1, '%s%s: stopped after %d seconds' % (said, ' '.join(command[1:]), TIME_LIMIT)
    return command, result.returncode, result.stdout.decode('utf8', 'replace')


def run_all(commands):
    """Runs independent checks side by side. Every output is printed, in the order given."""
    errors = []
    with concurrent.futures.ThreadPoolExecutor(min(6, os.cpu_count() or 2)) as pool:
        for command, code, out in pool.map(run, commands):
            print(out.rstrip().encode(sys.stdout.encoding or 'utf8', 'replace').decode(sys.stdout.encoding or 'utf8'))
            if code:
                errors.append('%s failed' % ' '.join(command[1:]))
    return errors


# The slow tests start first, so that none is left alone at the end. The stories are cut in parts, together the whole test
STORY_PARTS = 4
SLOW = ['test_story.js', 'test_siege.js']


def node_tests():
    names = sorted(t.name for t in pathlib.Path(ROOT, 'tools').glob('test_*.js'))
    out = []
    for name in sorted(names, key=lambda n: SLOW.index(n) if n in SLOW else len(SLOW)):
        parts = ['%d/%d' % (i + 1, STORY_PARTS) for i in range(STORY_PARTS)] if name == 'test_story.js' else [None]
        out += [['node', 'tools/' + name] + ([part] if part else []) for part in parts]
    return out


def main():
    base = sys.argv[1] if len(sys.argv) > 1 else 'origin/main'
    errors = []
    errors += run_all([
        [sys.executable, 'tools/i18n_check.py'],
        [sys.executable, 'tools/check_rhino_const.py'],
        [sys.executable, 'tools/check_kubejs_names.py'],
        [sys.executable, 'tools/check_weapon_relief.py'],
        [sys.executable, 'tools/check_windows.py'],
        [sys.executable, 'tools/sync_pack_kubejs.py', '--check'],
        [sys.executable, 'tools/build_quests.py', '--check'],
        [sys.executable, 'tools/build_house_skills.py', '--check'],
        [sys.executable, 'tools/build_common_skills.py', '--check'],
    ] + node_tests())
    errors += check_json()
    errors += check_pack_index()
    errors += check_web_server()
    errors += check_duel_damage()
    errors += check_mod_versions()
    errors += check_npc_relief()
    errors += check_citizen_skins()
    errors += check_commits(base)
    for error in errors:
        print('FAIL: ' + error)
    print('%d problem(s)' % len(errors))
    return 1 if errors else 0


if __name__ == '__main__':
    sys.exit(main())
