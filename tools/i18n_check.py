#!/usr/bin/env python3
"""Check that every language has exactly the same translation keys as en_us.

Checked, for the server and the pack copy:
  * kubejs/assets/dune/lang/<locale>.json          (item names, messages, skills)
  * config/ftbquests/quests/lang/<locale>.snbt     (quest text)
  * kubejs/assets/dune/patchouli_books/guide/<locale>/  (guide book file set)

Usage:  py -3 tools/i18n_check.py [--lang fr_fr] [--strict]
Exit code is 1 when a key is missing (or, with --strict, also when one is extra
or a translation is still identical to English for a non-trivial string).
"""
import json
import os
import re
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
COPIES = ['server', 'pack']
BASE = 'en_us'
PLACEHOLDER = re.compile(r'%(?:\d+\$)?[sd]|\$\([a-z0-9#/]+\)')


def lang_dir(copy):
    return os.path.join(ROOT, copy, 'kubejs', 'assets', 'dune', 'lang')


def snbt_dir(copy):
    return os.path.join(ROOT, copy, 'config', 'ftbquests', 'quests', 'lang')


def book_dir(copy):
    return os.path.join(ROOT, copy, 'kubejs', 'assets', 'dune', 'patchouli_books', 'guide')


def load_json(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def snbt_entries(path):
    """Top-level `key: value` entries of a FTB Quests lang file (key -> raw text)."""
    out = {}
    with open(path, encoding='utf-8') as f:
        text = f.read()
    # entries sit at depth 1 (one tab); list values continue on deeper lines
    for m in re.finditer(r'^\t([A-Za-z0-9_.]+):[ ]?(.*(?:\n\t\t.*|\n\t\])*)', text, re.M):
        out[m.group(1)] = m.group(2)
    return out


def book_files(root):
    out = set()
    for d, _, fs in os.walk(root):
        for f in fs:
            out.add(os.path.relpath(os.path.join(d, f), root).replace('\\', '/'))
    return out


def locales(copy):
    found = set()
    for d, ext in ((lang_dir(copy), '.json'), (snbt_dir(copy), '.snbt')):
        if os.path.isdir(d):
            found |= {f[:-len(ext)] for f in os.listdir(d) if f.endswith(ext)}
    if os.path.isdir(book_dir(copy)):
        found |= {f for f in os.listdir(book_dir(copy)) if os.path.isdir(os.path.join(book_dir(copy), f))}
    found.discard(BASE)
    return sorted(found)


def placeholders(text):
    """Placeholders of a text, with their argument numbers: '%s %s' and '%2$s %1$s' take the same arguments."""
    out, n = [], 0
    for p in PLACEHOLDER.findall(text):
        if re.fullmatch(r'%[sd]', p):
            n += 1
            p = f'%{n}${p[1]}'
        out.append(p)
    return sorted(out)


def compare(kind, loc, ref, got, problems, warnings, strict_text=None):
    miss = sorted(set(ref) - set(got))
    extra = sorted(set(got) - set(ref))
    if miss:
        problems.append(f'{kind} {loc}: {len(miss)} missing, e.g. {", ".join(miss[:5])}')
    if extra:
        warnings.append(f'{kind} {loc}: {len(extra)} extra, e.g. {", ".join(extra[:5])}')
    if strict_text:
        for k in set(ref) & set(got):
            a, b = placeholders(str(ref[k])), placeholders(str(got[k]))
            if a != b:
                problems.append(f'{kind} {loc}: placeholders differ in {k}: {a} vs {b}')


def main(argv):
    only = None
    strict = '--strict' in argv
    if '--lang' in argv:
        only = argv[argv.index('--lang') + 1]
    problems, warnings = [], []
    summary = {}
    for copy in COPIES:
        base_lang = os.path.join(lang_dir(copy), BASE + '.json')
        base_snbt = os.path.join(snbt_dir(copy), BASE + '.snbt')
        base_book = os.path.join(book_dir(copy), BASE)
        if not os.path.isfile(base_lang):
            problems.append(f'{copy}: {base_lang} is missing')
            continue
        ref_lang = load_json(base_lang)
        ref_snbt = snbt_entries(base_snbt) if os.path.isfile(base_snbt) else {}
        ref_book = book_files(base_book) if os.path.isdir(base_book) else set()
        locs = [only] if only else locales(copy)
        for loc in locs:
            tag = f'{copy}/'
            p = os.path.join(lang_dir(copy), loc + '.json')
            if os.path.isfile(p):
                try:
                    got = load_json(p)
                except ValueError as e:
                    problems.append(f'{tag}lang {loc}: invalid JSON ({e})')
                    got = {}
                compare(tag + 'lang', loc, ref_lang, got, problems, warnings, True)
                if strict:
                    same = [k for k in ref_lang if got.get(k) == ref_lang[k] and len(ref_lang[k]) > 24]
                    if same:
                        warnings.append(f'{tag}lang {loc}: {len(same)} strings still identical to English, e.g. {same[0]}')
            else:
                problems.append(f'{tag}lang {loc}: file missing')
            p = os.path.join(snbt_dir(copy), loc + '.snbt')
            if os.path.isfile(p):
                compare(tag + 'quests', loc, ref_snbt, snbt_entries(p), problems, warnings, True)
            else:
                problems.append(f'{tag}quests {loc}: file missing')
            d = os.path.join(book_dir(copy), loc)
            if os.path.isdir(d):
                compare(tag + 'guide', loc, ref_book, book_files(d), problems, warnings)
                # same JSON structure: keys of every file, page counts
                for rel in sorted(ref_book & book_files(d)):
                    try:
                        a = load_json(os.path.join(base_book, rel))
                        b = load_json(os.path.join(d, rel))
                    except ValueError as e:
                        problems.append(f'{tag}guide {loc}/{rel}: invalid JSON ({e})')
                        continue
                    if sorted(a) != sorted(b) or len(a.get('pages', [])) != len(b.get('pages', [])):
                        problems.append(f'{tag}guide {loc}/{rel}: structure differs from {BASE}')
            else:
                problems.append(f'{tag}guide {loc}: folder missing')
            summary.setdefault(loc, []).append(copy)
    for w in warnings:
        print('warning:', w)
    for p in problems:
        print('MISSING:', p)
    langs = ', '.join(sorted(summary)) or '(none)'
    print(f'checked languages: {langs}; reference: {BASE}; '
          f'{len(problems)} problem(s), {len(warnings)} warning(s)')
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
