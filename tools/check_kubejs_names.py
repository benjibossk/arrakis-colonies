"""KubeJS renames some Minecraft methods, and Rhino has no Array.from with a map function: node --check and the node
tests see neither, the script only fails in the game. This finds them before.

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


def main():
    assert find('en.getStringUUID()') and find('Array.from({ length: 3 }, f)') and not find('// en.getYRot()\nen.yaw')
    bad = 0
    for path in sorted(glob.glob(os.path.join(ROOT, 'server', 'kubejs', '*_scripts', '*.js'))):
        with open(path, encoding='utf8') as f:
            for n, why in find(f.read()):
                print('%s:%d: %s' % (os.path.relpath(path, ROOT), n, why))
                bad += 1
    print('%d name(s) KubeJS does not know' % bad)
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
