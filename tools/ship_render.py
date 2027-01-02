"""Shaded render of a structure .nbt with the real shape of slabs, stairs, trapdoors, seats, railings and panes.

    python -P tools/ship_render.py in.nbt out.png [view] [cut ...] [option ...]
    view : front34 rear34 low34 side front rear top | yaw,pitch in degrees   (front of a ship = north, -z)
    cut  : x<N x>N y<N y>N z<N z>N, blocks that are kept only where every condition is true
    option : px=N (pixels per block), black (silhouette), man=x,y,z (player-height figure, feet in that block; repeatable)
    python -P tools/ship_render.py sheet in.nbt out.jpg "Title" man=x,y,z ... cut:<title>:<view>:<cut> ...

Environment: DUNE_CLIENT_DIR (client folder: its textures give the colours, as in iso_nbt.py)."""
import sys, os, math, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from nbtlib import load
from PIL import Image, ImageDraw, ImageFont
N = 4   # sub-voxels per block
VIEWS = {'front34': (35, 28), 'rear34': (145, 28), 'low34': (35, -18), 'side': (90, 0), 'front': (0, 0), 'rear': (180, 0), 'top': (0, 90)}
D4 = {'north': (0, -1), 'south': (0, 1), 'west': (-1, 0), 'east': (1, 0)}
OPP = {'north': 'south', 'south': 'north', 'east': 'west', 'west': 'east'}
LEFT = {'north': 'west', 'west': 'south', 'south': 'east', 'east': 'north'}
DYE = {'white': (225, 228, 228), 'orange': (224, 110, 30), 'yellow': (240, 190, 60), 'lime': (110, 180, 40), 'cyan': (30, 130, 140), 'blue': (55, 60, 150), 'brown': (110, 72, 42),
       'green': (85, 105, 35), 'red': (160, 40, 35), 'black': (28, 28, 32), 'gray': (64, 68, 72), 'light_gray': (142, 142, 135)}


def side(m, d, t=1):
    x, z = D4[d]
    if x: m[:t] = True if x < 0 else m[:t]
    if x > 0: m[N - t:] = True
    if z < 0: m[:, :, :t] = True
    if z > 0: m[:, :, N - t:] = True


def shape(nm, p):
    """Occupancy (x, y, z) of one block on an N^3 grid."""
    k = nm.split(':')[1]; m = np.zeros((N, N, N), bool); h = N // 2
    if k.endswith('_slab'):
        t = p.get('type', 'bottom')
        if t != 'top': m[:, :h] = True
        if t != 'bottom': m[:, h:] = True
    elif k.endswith(('_stairs', '_stair')) and 'catwalk' not in k:
        low, up = (slice(0, h), slice(h, N)) if p.get('half', 'bottom') == 'bottom' else (slice(h, N), slice(0, h))
        m[:, low] = True; f = p.get('facing', 'north'); s = p.get('shape', 'straight')
        a = np.zeros((N, N), bool); b = a.copy()
        def on(d):
            q = np.zeros((N, N), bool); x, z = D4[d]
            if x: q[(slice(0, h) if x < 0 else slice(h, N))] = True
            else: q[:, (slice(0, h) if z < 0 else slice(h, N))] = True
            return q
        a = on(f)
        if s != 'straight':
            b = on(LEFT[f] if s.endswith('left') else OPP[LEFT[f]]); a = a & b if s.startswith('outer') else a | b
        for y in range(N)[up]: m[:, y] |= a
    elif k.endswith('trapdoor'):
        if p.get('open') == 'true': side(m, OPP[p.get('facing', 'north')])
        elif p.get('half', 'bottom') == 'bottom': m[:, :1] = True
        else: m[:, N - 1:] = True
    elif k.endswith('_door'): side(m, OPP[p.get('facing', 'north')])
    elif k.endswith('catwalk'): m[:, N - 1:] = True
    elif k.endswith('catwalk_stairs'):
        f = p.get('facing', 'north'); x, z = D4[f]
        for i in range(N):
            j = i if (x or z) > 0 else N - 1 - i
            if x: m[i, j] = True
            else: m[:, j, i] = True
    elif k.endswith('railing'):
        for d in D4:
            if p.get(d) == 'true': q = np.zeros_like(m); side(q, d); q[:, N - 1:] = False; q[1:N - 1:2, :h] &= False; m |= q
    elif k.endswith(('_pane', '_bars', 'mesh_fence', '_fence', '_wall')):
        w = slice(1, 3); m[w, :, w] = True
        for d in D4:
            if p.get(d) in ('true', 'low', 'tall'):
                x, z = D4[d]; m[(slice(0, 3) if x < 0 else slice(1, N) if x > 0 else w), :, (slice(0, 3) if z < 0 else slice(1, N) if z > 0 else w)] = True
    elif k.endswith('ladder'): side(m, OPP[p.get('facing', 'north')])
    elif k.endswith('_seat'): m[:, :h] = True
    elif k.endswith(('_carpet', 'pressure_plate')): m[:, :1] = True
    elif 'chain' in k or k.endswith('rod'):
        a = p.get('axis') or {'up': 'y', 'down': 'y', 'north': 'z', 'south': 'z'}.get(p.get('facing', 'up'), 'x')
        w = slice(1, 3); m[(slice(None) if a == 'x' else w), (slice(None) if a == 'y' else w), (slice(None) if a == 'z' else w)] = True
    elif k.endswith(('_lamp', 'lantern', 'button', 'lever')) and 'redstone' not in k:
        f = p.get('facing', 'up'); w = slice(1, 3)
        m[w, w, w] = True
        if f == 'up' and 'lantern' not in k: m[:] = False; m[w, :2, w] = True
        elif f == 'down' or p.get('hanging') == 'true': m[:] = False; m[w, 2:, w] = True
        elif f in D4: m[:] = False; q = np.zeros_like(m); side(q, OPP[f], 2); q[:, 0] = q[:, N - 1] = False; m |= q
    else: m[:] = True
    return m


def colour(nm):
    import iso_nbt
    k = nm.split(':')[1]
    for s in ('_seat', '_industrial_iron_lamp', '_andesite_lamp', '_envelope', '_carpet', '_symmetric_sail'):
        if k.endswith(s) and k[:-len(s)] in DYE:
            c = DYE[k[:-len(s)]]; return tuple(min(255, int(v * (1.25 if 'lamp' in s else 1))) for v in c)
    if k.endswith('_catwalk_stairs') or k.endswith('railing') or k in ('industrial_iron_ladder', 'industrial_iron_support', 'industrial_iron_support_wedge'): return (78, 78, 82)
    if k in ('industrial_iron_mesh_fence', 'metal_girder'): return (92, 90, 90)
    if k == 'brass_hull': return (190, 150, 80)
    return iso_nbt.colour(nm)[0]


class Scene:
    def __init__(s, path, men=()):
        f = load(path); s.size = tuple(int(v) for v in f['size'])
        s.pal = [(str(p['Name']), {str(k): str(v) for k, v in p.get('Properties', {}).items()}) for p in f['palette']]
        s.b = {tuple(int(v) for v in b['pos']): int(b['state']) for b in f['blocks'] if 'air' not in s.pal[int(b['state'])][0].split(':')[1].split('_')}
        s.shapes = {i: shape(*s.pal[i]) for i in set(s.b.values())}; s.cols = {i: colour(s.pal[i][0]) for i in s.shapes}
        s.men = men
        s.drawn = []     # faces drawn by the mod: (four corners in blocks, normal, colour, alpha 0..255)
        s.tilt = 0       # nose down, in degrees

    def grid(s, cut=()):
        sx, sy, sz = s.size; pad = 3
        g = np.zeros(((sx + 2 * pad) * N, (sy + 2 * pad) * N, (sz + 2 * pad) * N, 3), np.float32); occ = np.zeros(g.shape[:3], bool)
        def ok(x, y, z):
            for c in cut:
                v = {'x': x, 'y': y, 'z': z}[c[0]]; n = int(c[2:])
                if not (v < n if c[1] == '<' else v > n): return False
            return True
        for (x, y, z), i in s.b.items():
            if not ok(x, y, z): continue
            X, Y, Z = ((v + pad) * N for v in (x, y, z)); m = s.shapes[i]
            t = 1 + (((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) % 100 - 50) / 900
            occ[X:X + N, Y:Y + N, Z:Z + N] |= m; g[X:X + N, Y:Y + N, Z:Z + N][m] = np.array(s.cols[i]) * t
        for x, y, z in s.men:   # 0.5 wide, 1.8 high
            X, Y, Z = ((v + pad) * N for v in (x, y, z))
            for y1, y2, c in ((0, 3, (40, 60, 150)), (3, 6, (30, 170, 180)), (6, 7, (225, 170, 130))):
                occ[X + 1:X + 3, Y + y1:Y + y2, Z + 1:Z + 3] = True; g[X + 1:X + 3, Y + y1:Y + y2, Z + 1:Z + 3] = c
        return occ, g

    def render(s, view='front34', cut=(), px=14, black=False, bg=(226, 205, 170)):
        occ, g = s.grid(cut)
        yaw, pitch = VIEWS[view] if view in VIEWS else (float(v) for v in view.split(','))
        a, e = math.radians(yaw), math.radians(pitch)
        # camera direction (towards the viewer); yaw 0 = seen from the front (-z), 90 = from the east... mirrored so that the nose is left
        n = np.array([-math.sin(a) * math.cos(e), math.sin(e), -math.cos(a) * math.cos(e)])
        r = np.array([-math.cos(a), 0, math.sin(a)]); u = np.cross(r, n); u = u if u[1] >= 0 or abs(e) > 1.5 else -u
        if abs(pitch) == 90: r, u = np.array([1., 0, 0]), np.array([0, 0, -1.])
        if s.tilt:
            t = math.radians(s.tilt); R = np.array([[1, 0, 0], [0, math.cos(t), math.sin(t)], [0, -math.sin(t), math.cos(t)]]); r, u, n = (w @ R for w in (r, u, n))
        q = px / N * 2   # supersampled twice
        # ambient occlusion: density of the matter around, box filter
        c = occ.astype(np.float32)
        for ax in range(3):
            k = 5; cs = np.cumsum(np.pad(c, [(k // 2 + 1, k // 2) if i == ax else (0, 0) for i in range(3)]), ax)
            c = (np.take(cs, range(k, cs.shape[ax]), ax) - np.take(cs, range(0, cs.shape[ax] - k), ax)) / k
        faces = []
        light = np.array([-.35, .8, -.5]); light /= np.linalg.norm(light)
        for ax in range(3):
            for sg in (-1, 1):
                nn = np.zeros(3); nn[ax] = sg
                if nn @ n <= 1e-6: continue
                nb = np.roll(occ, -sg, ax); ex = np.argwhere(occ & ~nb)
                if not len(ex): continue
                d = c[tuple(np.clip(ex + (sg if 0 else 0) + nn.astype(int) * 1, 0, np.array(occ.shape) - 1).T)]
                sh = (.70 + .26 * max(0, nn @ light) + .20 * max(0, nn[1]) + .10 * abs(nn[2])) * (1.12 - .62 * d)
                col = g[tuple(ex.T)] * sh[:, None]
                o = [i for i in range(3) if i != ax]; ce = ex.astype(float); ce[:, ax] += (sg > 0)
                quad = []
                for da, db in ((0, 0), (1, 0), (1, 1), (0, 1)):
                    p = ce.copy(); p[:, o[0]] += da; p[:, o[1]] += db; quad.append(np.stack([p @ r * q, -(p @ u) * q], 1))
                faces.append(((ex + .5 + nn * .5) @ n, np.stack(quad, 1), col))
        A = [255] * sum(len(f[0]) for f in faces)
        for pts, nn, col, al in s.drawn:
            p = (np.array(pts) + 3) * N; nn = np.array(nn)      # 3: the margin of grid()
            if nn @ n <= 1e-6 and al == 255: continue
            sh = .70 + .26 * abs(nn @ light) + .20 * max(0, nn[1]) + .10 * abs(nn[2])
            faces.append((np.array([p.mean(0) @ n]), np.stack([p @ r * q, -(p @ u) * q], 1)[None], np.array([col]) * sh)); A.append(al)
        dep = np.concatenate([f[0] for f in faces]); Q = np.concatenate([f[1] for f in faces]); C = np.concatenate([f[2] for f in faces])
        mn, mx = Q.min((0, 1)) - 16, Q.max((0, 1)) + 16
        W, H = (int(v) for v in mx - mn); im = Image.new('RGB', (W, H), bg); dr = ImageDraw.Draw(im, 'RGBA'); Q = Q - mn
        C = np.clip(C, 0, 255).astype(int)
        for i in np.argsort(dep):
            dr.polygon([tuple(v) for v in Q[i]], fill=(20, 18, 16) if black else (*C[i].tolist(), A[i]))
        return im.resize((W // 2, H // 2), Image.LANCZOS)


def font(n):
    for f in ('C:/Windows/Fonts/segoeui.ttf', 'DejaVuSans.ttf'):
        try: return ImageFont.truetype(f, n)
        except OSError: pass
    return ImageFont.load_default()


def sheet(path, out, title, men=(), cuts=(), W=2000):
    """Contact sheet: the six outside views, the silhouettes, then the cutaways (title, view, cut)."""
    sc = Scene(path, men); rows = [[('3/4 front', 'front34', (), 0), ('3/4 rear', 'rear34', (), 0)], [('side', 'side', (), 0), ('front', 'front', (), 0)], [('top', 'top', (), 0), ('3/4 from below', 'low34', (), 0)],
        [('silhouette, side', 'side', (), 1), ('silhouette, front', 'front', (), 1), ('silhouette, top', 'top', (), 1)]]
    cuts = [(t, v, c, 0) for t, v, c in cuts]
    rows += [cuts[i:i + 2] for i in range(0, len(cuts), 2)]
    strips = []
    for row in rows:
        ims = [(t, sc.render(v, c, px=16, black=b)) for t, v, c, b in row]
        h = min(620, max(i.height for _, i in ims)); k = [min(1, h / i.height) for _, i in ims]; tot = sum(i.width * a for (_, i), a in zip(ims, k)) + 20 * (len(ims) + 1); f = min(1.35, W / tot)
        st = Image.new('RGB', (W, int(h * f) + 44), (226, 205, 170)); d = ImageDraw.Draw(st); x = (W - (tot - 40) * f) / 2 if f == 1.35 else 20
        for (t, i), a in zip(ims, k):
            j = i.resize((max(1, int(i.width * a * f * .985)), max(1, int(i.height * a * f * .985))), Image.LANCZOS); st.paste(j, (int(x), 36 + (int(h * f) - j.height) // 2)); d.text((x + 4, 4), t, fill=(60, 40, 25), font=font(22)); x += j.width + 20
        strips.append(st)
    im = Image.new('RGB', (W, 70 + sum(s.height for s in strips)), (40, 34, 30)); ImageDraw.Draw(im).text((20, 14), title, fill=(255, 235, 200), font=font(32)); y = 70
    for st in strips: im.paste(st, (0, y)); y += st.height
    im.save(out, quality=88); print(out, im.size)


if __name__ == '__main__':
    a = sys.argv[1:]; sh = a[0] == 'sheet'; a = a[sh:]
    men = [tuple(int(v) for v in q[4:].split(',')) for q in a if q.startswith('man=')]
    if sh: sheet(a[0], a[1], a[2], men, [(t, v, tuple(c.split())) for t, v, c in (q[4:].split(':') for q in a if q.startswith('cut:'))])
    else:
        px = [int(q[3:]) for q in a if q.startswith('px=')] or [14]
        view = next((q for q in a[2:] if q in VIEWS or re.fullmatch(r'-?[\d.]+,-?[\d.]+', q)), 'front34')
        im = Scene(a[0], men).render(view, [q for q in a[2:] if q[1:2] in ('<', '>')], px[0], 'black' in a); im.save(a[1]); print(a[1], im.size)
