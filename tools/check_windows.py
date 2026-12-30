"""No window with a gap: in every structure, a glass pane has something to join on one axis (panes.loose_panes).
Usage: python tools/check_windows.py"""
import glob, gzip, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import nbtrw, panes

DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server/kubejs/data')


def check():
    bad, seen = [], 0
    for p in sorted(glob.glob(DIR + '/**/structure/**/*.nbt', recursive=True)):
        raw = open(p, 'rb').read(); raw = gzip.decompress(raw) if raw[:2] == b'\x1f\x8b' else raw
        if b'_pane' not in raw: continue   # reading the whole tree is slow
        t = nbtrw.load(raw); pal = t['palette'][1][1] if 'palette' in t else t['palettes'][1][1][0][1]
        names = [x['Name'][1] for x in pal]
        seen += 1
        # the edge of a template may touch the next piece: only what the template itself shows is judged
        size = t['size'][1][1]
        b = {tuple(k['pos'][1][1]): names[k['state'][1]] for k in t['blocks'][1][1]}
        loose = [q for q in panes.loose_panes(b) if all(0 < q[i] < size[i] - 1 for i in (0, 2))]
        if loose: bad.append(f'{os.path.basename(p)[:-4]}: {len(loose)} glass pane(s) with a gap beside them, first at {loose[0]}')
    if not seen: bad.append('no structure with a glass pane was read')
    return bad


if __name__ == '__main__':
    out = check()
    print('\n'.join(out) or 'ok: every window is closed'); sys.exit(bool(out))
