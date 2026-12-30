"""KubeJS runs on Rhino: a `const` inside a block (if, for, try...) throws "redeclaration of var"
the second time the block runs, and node --check sees nothing. Such a constant must be a `let`.
A counter `for (let i...)` is one variable for all the turns: a callback run later sees its last value (4, 4, 4).
Copy it in the body (`let k = i`) or walk an array with forEach.
There too, `charCodeAt` gives back a Java character: any sum with it is NaN. `codePointAt` gives the number.
`getStructureWithPieceAt(pos, tag)` has two overloads Rhino cannot choose between: it throws. Name its full signature.

Usage:  python tools/check_rhino_const.py          exit code 1 if one is found
"""
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def block_kind(before):
    """What the brace after this text opens: a function body, a block or an object."""
    if before.endswith('=>'):
        return 'function'
    if before.endswith(')'):
        depth, i = 0, len(before) - 1
        while i >= 0:
            depth += (before[i] == ')') - (before[i] == '(')
            if depth == 0:
                break
            i -= 1
        return 'block' if re.search(r'\b(if|for|while|switch|catch)$', before[:i].rstrip()) else 'function'
    return 'block' if re.search(r'\b(else|try|do|finally)$', before) else 'object'


def find(s):
    """Offsets of the constants declared straight inside a block or a for header."""
    i, prev, stack, hits = 0, '', [], []
    while i < len(s):
        c = s[i]
        if s.startswith('//', i):
            i = s.find('\n', i)
            if i < 0:
                break
            continue
        if s.startswith('/*', i):
            i = s.find('*/', i) + 2
            continue
        if c in '\'"`':
            i += 1
            while s[i] != c:
                i += 2 if s[i] == '\\' else 1
            i, prev = i + 1, 'x'
            continue
        if c == '/' and prev in '(,=:[!&|?{};\n':          # a regular expression
            i, group = i + 1, False
            while s[i] != '/' or group:
                if s[i] == '\\':
                    i += 1
                elif s[i] == '[':
                    group = True
                elif s[i] == ']':
                    group = False
                i += 1
            i, prev = i + 1, 'x'
            continue
        if c == '{':
            stack.append(block_kind(s[max(0, i - 200):i].rstrip()))
        elif c == '}':
            if stack:
                stack.pop()
        elif re.match(r'const\b', s[i:i + 6]) and not re.match(r'\w', s[i - 1:i]):
            if (stack and stack[-1] == 'block') or re.search(r'for\s*\($', s[max(0, i - 8):i]):
                hits.append(i)
        if not c.isspace():
            prev = c
        i += 1
    return hits


def closing(s, i):
    """Offset after the bracket that closes the one at i (strings are not read: good enough here)."""
    depth = 0
    for j in range(i, len(s)):
        depth += (s[j] in '([{') - (s[j] in ')]}')
        if depth == 0:
            return j + 1
    return len(s)


def shared(s):
    """Loop counters read by a callback that runs after the loop."""
    hits = []
    for m in re.finditer(r'\bfor\s*\(\s*(?:let|var)\s+(\w+)\s*=', s):
        start = closing(s, s.index('(', m.start()))
        while s[start].isspace():
            start += 1
        end = closing(s, start) if s[start] == '{' else s.find('\n', start)
        body = s[start:end]
        for c in re.finditer(r'\b(?:executes|scheduleInTicks|later)\(', body):
            call = body[c.end() - 1:closing(body, c.end() - 1)]
            if '=>' not in call:
                continue
            head, late = call.split('=>', 1)
            if not re.search(r'\b%s\b' % m.group(1), head.rsplit('(', 1)[-1]) and re.search(r'(?<![\w.])%s\b(?!\s*:)' % m.group(1), late):
                hits.append(start + c.start())
    return hits


def main():
    bad = 0
    for path in sorted(glob.glob(os.path.join(ROOT, 'server', 'kubejs', '*_scripts', '*.js'))):
        with open(path, encoding='utf-8') as f:
            s = f.read()
        for hit in find(s):
            bad += 1
            print('%s:%d: const inside a block, use let' % (os.path.relpath(path, ROOT).replace(os.sep, '/'), s.count('\n', 0, hit) + 1))
        for hit in sorted(set(shared(s))):
            bad += 1
            print('%s:%d: loop counter read by a later callback, copy it first (let k = i)' % (os.path.relpath(path, ROOT).replace(os.sep, '/'), s.count('\n', 0, hit) + 1))
        for m in re.finditer(r'\.charCodeAt\(', s):
            bad += 1
            print('%s:%d: charCodeAt gives no number in Rhino, use codePointAt' % (os.path.relpath(path, ROOT).replace(os.sep, '/'), s.count('\n', 0, m.start()) + 1))
        for m in re.finditer(r'\.getStructureWithPieceAt\b', s):
            bad += 1
            print('%s:%d: getStructureWithPieceAt is ambiguous in Rhino, name its full signature' % (os.path.relpath(path, ROOT).replace(os.sep, '/'), s.count('\n', 0, m.start()) + 1))
        for m in re.finditer(r'Array\.from\([^\[\n]*?\.(getEntities|getTags|getPlayers|getAllLevels|getPassengers|getEntitiesWithin)\(', s):
            bad += 1
            print('%s:%d: Array.from throws on a Java list in Rhino, walk it with forEach' % (os.path.relpath(path, ROOT).replace(os.sep, '/'), s.count('\n', 0, m.start()) + 1))
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
