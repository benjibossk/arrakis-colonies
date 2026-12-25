#!/usr/bin/env python3
"""Cheap checks run before a branch is merged into main.

Usage:  python tools/ci_checks.py [base-ref]     (default: origin/main)
The base ref limits the commit checks to the commits of the branch.
"""
import hashlib
import json
import os
import pathlib
import re
import subprocess
import sys
import tomllib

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


def check_npc_relief():
    """Owner's rule: every NPC wears relief clothes. A preset or a summoned villager needs a marker "dune:<house>/<job>" with its outfit."""
    errors = []
    relief = pathlib.Path(ROOT) / 'mods-src/dune-pillards/src/main/resources/assets/dune_pillards/relief'
    skins = pathlib.Path(ROOT) / 'server/kubejs/assets/minecolonies/textures/entity/citizen'
    for path in sorted((pathlib.Path(ROOT) / 'server/kubejs/data').glob('*/easy_npc/preset/**/*.npc.snbt')):
        found = re.search(r'"insertion":"dune:pnj/([a-z]+)"', path.read_text(encoding='utf-8'))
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


def run(*command):
    result = subprocess.run(command, cwd=ROOT)
    return [] if result.returncode == 0 else ['%s failed' % ' '.join(command[1:])]


def main():
    base = sys.argv[1] if len(sys.argv) > 1 else 'origin/main'
    errors = []
    errors += run(sys.executable, 'tools/i18n_check.py')
    errors += run('node', 'tools/test_bug_report.js')
    errors += run('node', 'tools/test_war.js')
    errors += run('node', 'tools/test_front.js')
    errors += run('node', 'tools/test_battle.js')
    errors += run('node', 'tools/test_battle_game.js')
    errors += run('node', 'tools/test_leaders.js')
    errors += run('node', 'tools/test_ops.js')
    errors += run('node', 'tools/test_raid.js')
    errors += run('node', 'tools/test_follow.js')
    errors += run('node', 'tools/test_eras.js')
    errors += run('node', 'tools/test_convoy.js')
    errors += run('node', 'tools/test_convoy_game.js')
    errors += run('node', 'tools/test_outpost.js')
    errors += run('node', 'tools/test_outpost_game.js')
    errors += run('node', 'tools/test_company.js')
    errors += run('node', 'tools/test_intrigue.js')
    errors += run('node', 'tools/test_plans.js')
    errors += run('node', 'tools/test_champions.js')
    errors += run('node', 'tools/test_trade.js')
    errors += run('node', 'tools/test_orders.js')
    errors += run('node', 'tools/test_routes_game.js')
    errors += run('node', 'tools/test_together_game.js')
    errors += run('node', 'tools/test_story.js')
    errors += run('node', 'tools/test_council.js')
    errors += run(sys.executable, 'tools/check_rhino_const.py')
    errors += run(sys.executable, 'tools/sync_pack_kubejs.py', '--check')
    errors += run(sys.executable, 'tools/build_quests.py', '--check')
    errors += run(sys.executable, 'tools/build_house_skills.py', '--check')
    errors += check_json()
    errors += check_pack_index()
    errors += check_web_server()
    errors += check_duel_damage()
    errors += check_npc_relief()
    errors += check_commits(base)
    for error in errors:
        print('FAIL: ' + error)
    print('%d problem(s)' % len(errors))
    return 1 if errors else 0


if __name__ == '__main__':
    sys.exit(main())
