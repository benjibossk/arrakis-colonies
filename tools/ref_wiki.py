"""Reference pictures: read the Dune wiki first to choose, then fetch the chosen subjects from a page that allows it.

  python tools/ref_wiki.py list "Thufir Hawat"                     pictures used on that wiki page (what to look for)
  python tools/ref_wiki.py page refs/mentat https://... [filter]   opens a page in a browser (Playwright, installed Chrome, empty profile)
                                                                   and saves its large pictures; filter = text in the address or the caption

Private references: never commit or publish them. A page that answers 403 or asks to prove you are human has refused:
the tool stops at once. Do not work around it, use another source.
"""
import json, pathlib, re, sys, urllib.parse, urllib.request
WIKI = 'https://dune.fandom.com'


def listing(page):
    q = urllib.parse.urlencode(dict(action='parse', page=page, prop='images', format='json', redirects=1))
    r = urllib.request.Request(f'{WIKI}/api.php?{q}', headers={'User-Agent': 'reference-board/1.0'})
    d = json.load(urllib.request.urlopen(r, timeout=15))
    return d['parse']['images'] if 'parse' in d else sys.exit(d['error']['info'])


def page(folder, url, want='', most=24):
    from playwright.sync_api import sync_playwright
    out = pathlib.Path(folder); out.mkdir(parents=True, exist_ok=True); n = 0
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome')
        try:
            t = b.new_page(viewport=dict(width=1400, height=1000)); t.set_default_timeout(8000)
            rep = t.goto(url, wait_until='domcontentloaded', timeout=20000)
            if rep and rep.status >= 400: print('REFUSED', rep.status, url); return 0
            t.wait_for_timeout(1500)
            for no in t.get_by_role('button', name=re.compile(r'^(refuser tout|tout refuser|reject all|decline all)$', re.I)).all():
                try: no.click(timeout=2000); t.wait_for_timeout(500); break  # cookie banner hides the pictures: always refuse
                except Exception: pass
            for _ in range(8): t.mouse.wheel(0, 2500); t.wait_for_timeout(250)
            seen = set()
            for i in t.locator('img').all():
                if n >= most: break
                try:
                    src, alt, w = i.evaluate('e => [e.currentSrc || e.src, e.alt || "", e.naturalWidth]')
                    if w < 300 or src in seen or want.lower() not in (src + ' ' + alt).lower(): continue
                    seen.add(src); f = out / (re.sub(r'[^\w-]+', '_', pathlib.Path(urllib.parse.urlparse(src).path).stem)[:60] + '.png')
                    i.screenshot(path=str(f)); n += 1
                    with open(out / 'sources.txt', 'a', encoding='utf8') as s: s.write(f'{f.name}\t{url}\t{src[:200]}\n')
                except Exception as e: print('skipped', str(e).splitlines()[0][:80])
        finally: b.close()
    print(n, 'pictures', url); return n


if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == 'list': print('\n'.join(listing(sys.argv[2])))
    elif len(sys.argv) > 3 and sys.argv[1] == 'page': sys.exit(0 if page(*sys.argv[2:5]) else 1)
    else: sys.exit(__doc__)
