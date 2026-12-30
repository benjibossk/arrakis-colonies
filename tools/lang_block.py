"""Writes one group of texts into the 11 language files: every key of the group, and nothing else, is replaced.

A text module fills a table with t(key, en, fr, de, es, it, pt, pl, ru, ja, ko, zh) and calls write(T, prefixes).
"""
import json
import pathlib

LANGS = ['en_us', 'fr_fr', 'de_de', 'es_es', 'it_it', 'pt_br', 'pl_pl', 'ru_ru', 'ja_jp', 'ko_kr', 'zh_cn']
FOLDER = pathlib.Path(__file__).resolve().parents[1] / 'server/kubejs/assets/dune/lang'


def table():
    T = {}

    def t(key, *values):
        assert len(values) == len(LANGS) and key not in T, (key, len(values))
        assert len({v.count('%') for v in values}) == 1, ('arguments', key)
        T[key] = dict(zip(LANGS, values))
    return T, t


def write(T, prefixes):
    assert all(k.startswith(tuple(prefixes)) for k in T), 'a key out of the group'
    marks = tuple('"' + p for p in prefixes)
    for lang in LANGS:
        path = FOLDER / f'{lang}.json'
        raw = path.read_bytes().decode('utf-8')
        nl = '\r\n' if '\r\n' in raw else '\n'
        lines = raw.rstrip().split(nl)
        assert lines[-1].strip() == '}', path
        body = [x for x in lines[:-1] if not x.strip().startswith(marks)]
        body[-1] = body[-1].rstrip().rstrip(',') + ','
        ind = body[-1][:len(body[-1]) - len(body[-1].lstrip())]
        block = [f'{ind}{json.dumps(k)}: {json.dumps(v[lang], ensure_ascii=False)},' for k, v in T.items()]
        block[-1] = block[-1][:-1]
        out = nl.join(body + block + ['}']) + (nl if raw.endswith('\n') else '')
        json.loads(out)
        path.write_bytes(out.encode('utf-8'))
    print(len(T), 'texts in', len(LANGS), 'languages')
