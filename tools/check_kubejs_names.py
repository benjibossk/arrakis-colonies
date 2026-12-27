"""KubeJS renames some Minecraft methods, and Rhino has no Array.from with a map function: node --check and the node
tests see neither, the script only fails in the game. This finds them before.
Scripts load in the order of their names (dune_x.js before dune_x_engine.js): a top-level constant worked out from one of
a later file stops the whole script. This finds those too.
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
    'getStringUUID': 'String(en.uuid)', 'getUUID': 'uuid', 'getYRot': 'yaw', 'setYRot': 'setYaw', 'getXRot': 'pitch',
    'setXRot': 'setPitch', 'setYBodyRot': 'setBodyYaw', 'getVisualRotationYInDegrees': 'getBodyYaw',
    'setGlowingTag': 'setGlowing', 'isCurrentlyGlowing': 'isGlowing', 'isAlliedTo': 'isOnSameTeam',
    'extinguishFire': 'extinguish', 'getGameTime': 'getTime', 'toYRot': 'getYaw', 'getMsgId': 'getType',
    'getDirectEntity': 'getImmediate', 'isDedicatedServer': 'isDedicated', 'closeContainer': 'closeMenu',
}
CALL = re.compile(r'\.(%s)\(' % '|'.join(RENAMED))
FROM = re.compile(r'Array\.from\(\s*\{')


def find(text):
    hits = []
    for n, line in enumerate(text.split('\n'), 1):
        code = re.sub(r'(^|\s)//.*', '', line)
        hits += [(n, '.%s( is %s in KubeJS' % (m.group(1), RENAMED[m.group(1)])) for m in CALL.finditer(code)]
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
    assert find('en.getStringUUID()') and find('Array.from({ length: 3 }, f)') and not find('// en.getYRot()\nen.yaw')
    bad = 0
    for path in sorted(glob.glob(os.path.join(ROOT, 'server', 'kubejs', '*_scripts', '*.js'))):
        with open(path, encoding='utf8') as f:
            for n, why in find(f.read()):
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
