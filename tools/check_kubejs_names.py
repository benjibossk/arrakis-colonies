"""KubeJS renames some Minecraft methods, and Rhino has no Array.from with a map function: node --check and the node
tests see neither, the script only fails in the game. This finds them before.
Scripts load in the order of their names (dune_x.js before dune_x_engine.js): a top-level constant worked out from one of
a later file stops the whole script. This finds those too.
The yaw and the pitch have two names, one per side: see FACING below.
All the scripts of one kind share their names: a function written twice silently replaces the first. Found as well.

Usage:  python tools/check_kubejs_names.py          exit code 1 if one is found
"""
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# @RemapForJS of KubeJS 2101 (core/mixin): the old name does not exist for a script
RENAMED = {
    'getStringUUID': 'String(en.uuid)', 'getUUID': 'uuid', 'getYRot': 'yawOf(en)', 'setYRot': 'yawTo(en, yaw)',
    'getXRot': 'pitch (see FACING)', 'setXRot': 'setPitch (see FACING)', 'setYBodyRot': 'setBodyYaw', 'getVisualRotationYInDegrees': 'getBodyYaw',
    'setGlowingTag': 'setGlowing', 'isCurrentlyGlowing': 'isGlowing', 'isAlliedTo': 'isOnSameTeam',
    'extinguishFire': 'extinguish', 'getGameTime': 'getTime', 'toYRot': 'getYaw', 'getMsgId': 'getType',
    'getDirectEntity': 'getImmediate', 'isDedicatedServer': 'isDedicated', 'closeContainer': 'closeMenu',
}
CALL = re.compile(r'\.(%s)\(' % '|'.join(RENAMED))
# In single player these names do not exist: the client half of Steam 'n' Rails writes the four methods again, without
# the KubeJS name. On a dedicated server the game names do not exist. Only the helper may use both.
FACING = re.compile(r'(\w+)\??\.(yaw|pitch|[gs]et(?:Yaw|Pitch))\b')
HELPER = 'dune_facing.js'
IN_HELPER = re.compile(r'^function (yawOf|yawTo)\(.*?^}', re.M | re.S)
# plain objects of ours, not entities: (script, variable)
OURS = {('dune_heighliner.js', 'w'), ('dune_raid_engine.js', 'eye'), ('dune_sixfronts.js', 'm')}
FROM = re.compile(r'Array\.from\(\s*\{')


def find(text, name=''):
    hits = []
    if name == HELPER:   # the inside of the two functions, and nothing else of the file
        text = IN_HELPER.sub(lambda m: '\n' * m.group(0).count('\n'), text)
    for n, line in enumerate(text.split('\n'), 1):
        code = re.sub(r'(^|\s)//.*', '', line)
        hits += [(n, '.%s( is %s in KubeJS' % (m.group(1), RENAMED[m.group(1)])) for m in CALL.finditer(code)]
        hits += [(n, '%s.%s: use yawOf / yawTo (%s), this name is missing in single player' % (m.group(1), m.group(2), HELPER))
                 for m in FACING.finditer(code) if (name, m.group(1)) not in OURS]
        hits += [(n, 'Array.from({ length }) gives empty places under Rhino: write the loop')] * bool(FROM.search(code))
    return hits


def load_order(files):
    """files: (name, text) in load order. Top-level one-line constants which read a constant of a later file."""
    where, hits = {}, []
    for i, (_, text) in enumerate(files):
        for m in re.finditer(r'^(?:const|let|var) (\w+)', text, re.M):
            where.setdefault(m.group(1), i)
    for i, (name, text) in enumerate(files):
        for n, line in enumerate(text.split('\n'), 1):
            if not re.match(r'(const|let|var) \w+ *=', line) or '=>' in line or 'function' in line:
                continue
            code = re.sub(r"'(?:[^'\\\\]|\\\\.)*'", "''", line.split('=', 1)[1])
            code = re.sub(r'(^|\s)//.*', '', code)
            for word in sorted(set(re.findall(r'(?<![.\w])[A-Za-z_]\w*(?!\w*\s*:)', code))):
                if where.get(word, i) > i:
                    hits.append((name, n, '%s is only defined in %s, loaded later' % (word, files[where[word]][0])))
    return hits


def twice(files):
    """files: (name, text). Top-level names already taken by an earlier script, or earlier in the same one."""
    where, hits = {}, []
    for name, text in files:
        for n, line in enumerate(text.split('\n'), 1):
            m = re.match(r'(?:function|const|let|var) (\w+)', line)
            if m and m.group(1) in where:
                hits.append((name, n, '%s is already defined in %s' % (m.group(1), where[m.group(1)])))
            elif m:
                where[m.group(1)] = name
    return hits


def main():
    assert twice([('a.js', 'function f(a) {'), ('b.js', 'const f = 1')]) and not twice(
        [('a.js', 'function f(a) {\n  const g = 1'), ('b.js', 'const g = 1')])
    assert load_order([('a.js', 'const A = B * 2'), ('b.js', 'const B = 1')]) and not load_order(
        [('a.js', "const A = 'B'   // B\nconst F = () => B"), ('b.js', 'const B = 1\nconst C = A')])
    assert find('en.getStringUUID()') and find('Array.from({ length: 3 }, f)') and not find('// en.getYRot()\nyawOf(en)')
    # the two names of the yaw: only inside the helper, and nowhere else in its file
    good = 'function yawOf(en) {\n  return en.yaw || en.getYRot()\n}\nfunction yawTo(en, v) {\n  en.setYaw(v)\n  en.setYRot(v)\n}\n'
    assert not find(good, HELPER) and len(find(good, 'dune_raid.js')) == 4 and find(good + 'f(p.yaw)', HELPER)[0][0] == 8
    assert find('function yawTo2(en) {\n  en.setYRot(1)\n}', HELPER) and find('en.getStringUUID()', HELPER)
    assert all(find(x) for x in ('p.yaw * 2', 'e.player.yaw', 'en.setYaw(1)', 'en.getPitch()', 'p.pitch', 'en.getXRot()'))
    assert not find('eye.yaw', 'dune_raid_engine.js') and find('eye.yaw', 'dune_raid.js') and find('en.yaw', 'dune_raid_engine.js')
    assert not find('en.setYHeadRot(1); en.setBodyYaw(1); const yaw = 3')
    bad = 0
    for path in sorted(glob.glob(os.path.join(ROOT, 'server', 'kubejs', '*_scripts', '*.js'))):
        with open(path, encoding='utf8') as f:
            for n, why in find(f.read(), os.path.basename(path)):
                print('%s:%d: %s' % (os.path.relpath(path, ROOT), n, why))
                bad += 1
    for kind in ('startup', 'server', 'client'):
        files = []
        for path in sorted(glob.glob(os.path.join(ROOT, 'server', 'kubejs', kind + '_scripts', '*.js'))):
            with open(path, encoding='utf8') as f:
                files.append((os.path.basename(path), f.read()))
        # "// priority: N" at the head of a script: the highest first, then by name
        files.sort(key=lambda f: -int((re.match(r'// *priority: *(-?\d+)', f[1]) or [0, 0])[1]))
        for name, n, why in load_order(files) + twice(files):
            print('%s_scripts/%s:%d: %s' % (kind, name, n, why))
            bad += 1
    print('%d name(s) KubeJS does not know' % bad)
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
