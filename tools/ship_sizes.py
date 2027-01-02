"""Real sizes of the assembled ships, read from their structures, and one board with every silhouette at the same scale.

    python -X utf8 tools/ship_sizes.py [--json out.json] [--board out.png] [--px pixels per block]
Columns: width x height x length of the whole structure, width of the body alone (columns of three blocks or more, so without
wings), blocks, seats, headroom at the pilot seat and the usual / highest headroom of the places a player can stand under a roof.
Environment: DUNE_CLIENT_DIR, DUNE_MODS_DIR (see ship_check.py, ship_render.py)."""
import sys, os, json, glob, argparse, statistics
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nbtlib import load
import ship_check, ship_render
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFS = ROOT + '/mods-src/dune-ships/src/main/resources/data/dune_ships/dune_ships/ship/'
NAMES = dict(assault_atreides="Ornithoptère d'assaut Atréides", assault_harkonnen="Ornithoptère d'assaut Harkonnen", escape_pod='Capsule de sauvetage', scout='Ornithoptère éclaireur', crawler='Chenille des sables', assault="Ornithoptère d'assaut", fremen_transport='Transport Fremen', shuttle='Navette',
             transport='Ornithoptère de transport', worm_tractor='Tracteur attrape-ver', carryall='Porteur', harkonnen_transport='Transport Harkonnen', manta='Ornithoptère Manta', gunship_harkonnen='Canonnière Harkonnen',
             frigate_smugglers='Frégate des contrebandiers', irulan_ship="Vaisseau d'Irulan", troop_transport='Transport Sardaukar', frigate_atreides='Frégate Atréides', frigate_harkonnen='Frégate Harkonnen',
             harvester='Moissonneuse', sisterhood_ship='Vaisseau des Sœurs', frigate_corrino='Frégate Corrino')
STRUCTURES = ROOT + '/server/kubejs/data/dune/structure/'


def blocks(path):
    f = load(path); pal = []
    for p in f['palette']:
        q = ','.join(f'{k}={v}' for k, v in sorted((str(a), str(b)) for a, b in p.get('Properties', {}).items()))
        pal.append(str(p['Name']) + (f'[{q}]' if q else ''))
    return {tuple(int(v) for v in b['pos']): pal[int(b['state'])] for b in f['blocks'] if not pal[int(b['state'])].split('[')[0].endswith('air')}


def measure(b, seat):
    lo = [min(p[i] for p in b) for i in range(3)]; hi = [max(p[i] for p in b) for i in range(3)]; col = {}
    for x, y, z in b: col[x, z] = col.get((x, z), 0) + 1
    thick = [x for (x, z), n in col.items() if n >= 3]; w = ship_check.Walk(b); rooms = []
    def head(i, j, k):
        """Free height above a standing place in blocks, None under the sky."""
        for h in range(j, w.n[1]):
            if w.occ[i:i + 2, h, k:k + 2].any(): return (h - j) / 2
    for i, j, k in w.seen:
        h = head(i, j, k)
        if j > 0 and h: rooms.append(h)
    i, j, k = (2 * (seat[a] - int(w.o[a])) for a in range(3)); s = head(i, j + 1, k)
    return dict(w=hi[0] - lo[0] + 1, h=hi[1] - lo[1] + 1, l=hi[2] - lo[2] + 1, body=max(thick) - min(thick) + 1, blocks=len(b), seats=sum('_seat' in v for v in b.values()),
                pilot=s and s + .5, usual=statistics.median(rooms) if rooms else None, high=max(rooms) if rooms else None)


def board(rows, out, px):
    """Every ship, seen from the side and from the front, at one scale, next to a player of 1.8 blocks."""
    from PIL import Image, ImageDraw
    sand, W, gap = (226, 205, 170), 250 * px, 4 * px; lines, cur, used = [], [], gap
    for name, title, m in sorted(rows, key=lambda r: r[2]['l'] * r[2]['h']):
        sc = ship_render.Scene(STRUCTURES + m['structure'] + '.nbt', ((-2, 0, -3),))
        ims = [sc.render(v, px=px, bg=sand) for v in ('side', 'front')]
        w = sum(i.width for i in ims) + 2 * px
        if used + w + gap > W and cur: lines.append(cur); cur, used = [], gap
        cur.append((title, m, ims, used, w)); used += w + gap
    lines.append(cur); f, g = ship_render.font(17), ship_render.font(26)
    H = 60 + sum(max(i.height for c in l for i in c[2]) + 62 for l in lines)
    im = Image.new('RGB', (W, H), sand); d = ImageDraw.Draw(im); y = 50
    d.text((gap, 12), f'Tous les vaisseaux à la même échelle ({px} pixels par bloc), de côté puis de face. La petite figure bleue mesure 1,8 bloc. Trait noir = 10 blocs.', font=g, fill=(30, 25, 20))
    for l in lines:
        h = max(i.height for c in l for i in c[2])
        for title, m, ims, x, w in l:
            a = x
            for i in ims: im.paste(i, (a, y + h - i.height)); a += i.width + 2 * px
            d.line((x, y + h + 2, x + 10 * px, y + h + 2), fill=(20, 18, 16), width=4)
            d.text((x, y + h + 6), title, font=f, fill=(30, 25, 20)); d.text((x, y + h + 27), f"{m['w']} x {m['h']} x {m['l']}, {m['blocks']} blocs", font=f, fill=(90, 75, 60))
        y += h + 62
    im.save(out)


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--json'); ap.add_argument('--board'); ap.add_argument('--px', type=int, default=8); a = ap.parse_args(); rows = []
    for p in sorted(glob.glob(DEFS + '*.json')):
        j = json.load(open(p, encoding='utf-8')); s = j['structure'].split(':')[1]; n = os.path.basename(p)[:-5]
        m = measure(blocks(STRUCTURES + s + '.nbt'), j['pilot_seat']); m['structure'] = s; rows.append((n, NAMES.get(n, n), m))
        print(f"{n:20} {m['w']:3}x{m['h']:2}x{m['l']:2} body {m['body']:2} blocks {m['blocks']:5} seats {m['seats']:2} headroom pilot {m['pilot']} usual {m['usual']} high {m['high']}")
    if a.json: json.dump({n: m for n, _, m in rows}, open(a.json, 'w'), indent=1)
    if a.board: board(rows, a.board, a.px)
