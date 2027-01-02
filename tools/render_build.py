"""Textured preview of a structure .nbt: real block models, sun shadows, any camera. No game needed.
Several views go on one sheet. Reads block models from the local client jar and the mods; nothing of it is written
to the repository, and the images stay on your disk.
Needs: pip install moderngl numpy pillow nbtlib
Env: DUNE_CLIENT_DIR (client folder holding versions/1.21.1/1.21.1.jar and mods/)
Usage : python render_build.py in.nbt out.png view [view ...] [--size 740x520] [--cols 2] [--ground] [--cut AXIS=N]
 view = orbit:yaw,pitch[,zoom]            (orthographic, yaw 0 looks north, 90 looks east, pitch 90 = from above)
      | eye:x,y,z,yaw,pitch[,fov]         (perspective, template coordinates, for interiors)
 --cut y=8   hides everything above y 8 (or x=, z= : hides what is beyond), for the next views; --cut none resets it
Blocks whose state matches no model variant are listed: they are misspelt or do not exist."""
import sys, os, io, json, zipfile, glob, math
import numpy as np, nbtlib, moderngl
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
G = os.environ.get('DUNE_CLIENT_DIR') or sys.exit('DUNE_CLIENT_DIR is not set')
SRC = {}
for jar in [G + '/versions/1.21.1/1.21.1.jar'] + sorted(glob.glob(G + '/mods/*.jar')):
    z = zipfile.ZipFile(jar)
    for n in z.namelist():
        if n.startswith('assets/') and ('/blockstates/' in n or '/models/' in n or '/textures/' in n): SRC[n] = z
KJS = os.path.join(HERE, '..', 'server', 'kubejs')
for r, _, fs in os.walk(KJS + '/assets'):
    for f in fs:
        p = os.path.join(r, f); SRC[os.path.relpath(p, KJS).replace('\\', '/')] = p


def raw(n):
    s = SRC.get(n)
    return None if s is None else s.read(n) if isinstance(s, zipfile.ZipFile) else open(s, 'rb').read()


def ns(i): return i.split(':', 1) if ':' in i else ('minecraft', i)


TEX, TEXI = [], {}
SHARP = ('create_radar', 'createbigcannons')


def tex(i):
    if i not in TEXI:
        a, b = ns(i); d = raw(f'assets/{a}/textures/{b}.png')
        if d is None: im = Image.new('RGBA', (16, 16), (255, 0, 255, 255))
        else:
            im = Image.open(io.BytesIO(d)).convert('RGBA'); w = im.width
            im = im.crop((0, 0, w, min(w, im.height)))
            if w > 16 and w <= 128 and a in SHARP and im.height >= w:  # cut-out atlases: averaging them would leave half-clear edges, drawn as glass
                im.putalpha(im.getchannel('A').point(lambda v: 255 if v > 127 else 0))
            else: im = im.resize((16, 16), Image.BOX if w > 16 else Image.NEAREST)
        TEXI[i] = len(TEX); TEX.append(np.array(im))
    return TEXI[i]


def flat(rgb):
    k = 'flat' + str(rgb)
    if k not in TEXI: TEXI[k] = len(TEX); TEX.append(np.full((16, 16, 4), (*rgb, 255), np.uint8))
    return TEXI[k]


MOD = {}


def model(i):
    if i in MOD: return MOD[i]
    a, b = ns(i); d = raw(f'assets/{a}/models/{b}.json'); j = json.loads(d) if d else {}
    t, el = {}, None
    if j.get('parent') and not j['parent'].startswith('builtin'):
        t, el = model(j['parent']); t = dict(t)
    t.update(j.get('textures', {})); el = j.get('elements', el)
    MOD[i] = (t, el); return MOD[i]


NRM = {'down': (0, -1, 0), 'up': (0, 1, 0), 'north': (0, 0, -1), 'south': (0, 0, 1), 'west': (-1, 0, 0), 'east': (1, 0, 0)}


def corners(f, a, b):
    x, y, z = a; X, Y, Z = b
    return {'up': [(x, Y, z), (x, Y, Z), (X, Y, Z), (X, Y, z)], 'down': [(x, y, Z), (x, y, z), (X, y, z), (X, y, Z)],
            'north': [(X, Y, z), (X, y, z), (x, y, z), (x, Y, z)], 'south': [(x, Y, Z), (x, y, Z), (X, y, Z), (X, Y, Z)],
            'west': [(x, Y, z), (x, y, z), (x, y, Z), (x, Y, Z)], 'east': [(X, Y, Z), (X, y, Z), (X, y, z), (X, Y, z)]}[f]


def defuv(f, a, b):
    x, y, z = a; X, Y, Z = b
    return {'up': (x, z, X, Z), 'down': (x, 16 - Z, X, 16 - z), 'north': (16 - X, 16 - Y, 16 - x, 16 - y), 'south': (x, 16 - Y, X, 16 - y),
            'west': (z, 16 - Y, Z, 16 - y), 'east': (16 - Z, 16 - Y, 16 - z, 16 - y)}[f]


def rot(p, ax, deg, o=(8, 8, 8)):
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg)); p = np.array(p, float) - o; x, y, z = p.T
    q = {'x': (x, c * y - s * z, s * y + c * z), 'y': (c * x + s * z, y, -s * x + c * z), 'z': (c * x - s * y, s * x + c * y, z)}[ax]
    return np.array(q).T + o


TINT = {'grass': (124, 189, 80), 'leaves': (90, 150, 50), 'vine': (90, 150, 50), 'fern': (124, 189, 80), 'lily': (32, 128, 48), 'water': (63, 118, 228), 'redstone': (190, 20, 10)}
FAKE = {'chest': ((1, 0, 1), (15, 14, 15), (150, 100, 40)), 'banner': ((2, 0, 7), (14, 30, 9), (225, 225, 225)), 'bed': ((0, 3, 0), (16, 9, 16), (150, 40, 40)),
        'sign': ((1, 7, 7), (15, 14, 9), (160, 130, 80)), 'head': ((4, 0, 4), (12, 8, 12), (200, 200, 190)), 'skull': ((4, 0, 4), (12, 8, 12), (200, 200, 190)),
        'shulker': ((0, 0, 0), (16, 16, 16), (140, 100, 140)), 'decorated_pot': ((1, 0, 1), (15, 16, 15), (140, 80, 60)), 'conduit': ((5, 5, 5), (11, 11, 11), (160, 140, 110))}
COL = {'white': (225, 225, 225), 'black': (30, 30, 34), 'red': (160, 40, 35), 'green': (85, 110, 30), 'blue': (55, 60, 160), 'gray': (65, 70, 75), 'orange': (230, 120, 30), 'brown': (115, 75, 45), 'yellow': (240, 190, 50), 'cyan': (22, 140, 145), 'light_blue': (60, 175, 215), 'lime': (115, 185, 30), 'purple': (120, 45, 170), 'magenta': (190, 70, 180), 'pink': (235, 140, 170), 'light_gray': (145, 145, 135)}
BAD = {}


def quads(mid, rx=0, ry=0, name=''):
    t, el = model(mid); out = []
    def res(k):
        n = 0
        while k and k.startswith('#') and n < 9: k = t.get(k[1:]); n += 1; k = k.get('sprite') if isinstance(k, dict) else k
        return k
    for e in el or []:
        a, b = e['from'], e['to']; r = e.get('rotation')
        for f, d in e.get('faces', {}).items():
            tx = res(d['texture'] if d['texture'].startswith('#') else '#' + d['texture'] if d['texture'] in t else d['texture'])
            P = np.array(corners(f, a, b), float); N = np.array([NRM[f]], float)
            if r:
                P = rot(P, r['axis'], r['angle'], np.array(r['origin'], float)); N = rot(N, r['axis'], r['angle'], (0, 0, 0))
                if r.get('rescale'):
                    k = 1 / math.cos(math.radians(r['angle'])); o = np.array(r['origin'], float); s = np.array([k] * 3); s['xyz'.index(r['axis'])] = 1; P = (P - o) * s + o
            u0, v0, u1, v1 = d.get('uv') or defuv(f, a, b)
            uv = [(u0, v0), (u0, v1), (u1, v1), (u1, v0)]; k = d.get('rotation', 0) // 90; uv = uv[k:] + uv[:k]
            P = rot(rot(P, 'x', -rx), 'y', -ry); N = rot(rot(N, 'x', -rx, (0, 0, 0)), 'y', -ry, (0, 0, 0))[0]
            full = d.get('cullface') and np.ptp(P, axis=0).round(3).tolist().count(16) == 2
            tint = (255, 255, 255)
            if 'tintindex' in d: tint = next((c for q, c in TINT.items() if q in name), tint)
            out.append((P / 16, N, np.array(uv) / 16, tex(tx) if tx else tex('missing'), tint, bool(full)))
    return out


def box(a, b, rgb): return [(np.array(corners(f, a, b), float) / 16, np.array(NRM[f], float), np.zeros((4, 2)) + .5, flat(rgb), (255, 255, 255), False) for f in NRM]


def state(n, pr):
    a, b = ns(n); d = raw(f'assets/{a}/blockstates/{b}.json')
    if d is None: BAD[n] = 'no such block'; return box((0, 0, 0), (16, 16, 16), (255, 0, 255))
    if b in ('water', 'lava'): return [(q[0], q[1], np.array([(0, 0), (0, 1), (1, 1), (1, 0)], float), tex('block/water_still' if b == 'water' else 'block/lava_still'), TINT['water'] if b == 'water' else (255, 255, 255), False) for q in box((0, 0, 0), (16, 14, 16), (0, 0, 0))]
    for k, (p, q, c) in FAKE.items():
        if k in b.split('_') or k == b or (k == 'bed' and b.endswith('_bed')) or (k == 'shulker' and 'shulker_box' in b):
            if a == 'minecraft' and b != 'chiseled_bookshelf':
                c = next((v for w, v in sorted(COL.items(), key=lambda i: -len(i[0])) if b.startswith(w + '_')), c); o = box(p, q, c)
                if 'wall' in b:
                    ry = {'south': 0, 'west': 90, 'north': 180, 'east': 270}[pr.get('facing', 'north')]; lo = -14 if 'banner' in b else 0
                    o = [(rot(P * 16 + np.array([0, lo, -6.5]), 'y', -ry) / 16, rot([N], 'y', -ry, (0, 0, 0))[0], *r) for P, N, *r in o]
                return o
    j = json.loads(d); out = []
    def add(v):
        v = v[0] if isinstance(v, list) else v; out.extend(quads(v['model'], v.get('x', 0), v.get('y', 0), b))
    def ok(w):
        if 'OR' in w: return any(ok(i) for i in w['OR'])
        if 'AND' in w: return all(ok(i) for i in w['AND'])
        return all(str(pr.get(k, 'false' if 'true' in str(v) or 'false' in str(v) else 'none')).lower() in str(v).lower().split('|') for k, v in w.items())
    if 'variants' in j:
        best = None
        for k, v in j['variants'].items():
            kv = dict(i.split('=') for i in k.split(',') if '=' in i)
            if all(pr.get(x, y) == y for x, y in kv.items()): best = best or v
        for x, y in pr.items():
            vals = {dict(i.split('=') for i in k.split(',') if '=' in i).get(x) for k in j['variants']} - {None}
            if vals and y not in vals: BAD[f'{n} {x}={y}'] = 'allowed: ' + ', '.join(sorted(vals))
        if best is None: BAD[f'{n} {dict(pr)}'] = 'no variant'
        else: add(best)
    else:
        for p in j['multipart']:
            if 'when' not in p or ok(p['when']): add(p['apply'])
    return out or ([] if b in ('air', 'cave_air', 'barrier', 'light', 'structure_void') else box((2, 2, 2), (14, 14, 14), (150, 130, 110)))


def load(path):
    f = nbtlib.load(path); pal = [(str(p['Name']), {k: str(v) for k, v in p.get('Properties', {}).items()}) for p in f['palette']]
    P = np.array([[int(v) for v in b['pos']] for b in f['blocks']]); S = np.array([int(b['state']) for b in f['blocks']])
    return [int(v) for v in f['size']], pal, P, S


def mesh(size, pal, P, S, cut=None):
    if cut:
        ax, n = cut; keep = P[:, 'xyz'.index(ax)] <= n; P, S = P[keep], S[keep]
    Q = [state(*p) for p in pal]; full = np.array([sum(q[5] for q in qs) >= 6 and 'glass' not in p[0] and 'leaves' not in p[0] and not p[0].endswith('_block_ice') and 'grate' not in p[0] for qs, p in zip(Q, pal)])
    occ = np.zeros([s + 2 for s in size], bool); fl = full[S]; occ[tuple((P[fl] + 1).T)] = True
    gl = {i for i, p in enumerate(pal) if 'glass' in p[0]}; V = []
    for i, qs in enumerate(Q):
        p = P[S == i]
        if not len(p): continue
        idg = np.zeros_like(occ) if i in gl else None
        if i in gl: idg[tuple((p + 1).T)] = True
        for q, n, uv, t, tint, fc in qs:
            pp = p
            if fc: k = tuple((p + 1 + n.round().astype(int)).T); pp = p[~(occ[k] | (idg[k] if i in gl else False))]
            if not len(pp): continue
            v = np.zeros((len(pp), 6, 12), 'f4'); o = [0, 1, 2, 0, 2, 3]
            v[:, :, :3] = pp[:, None, :] + q[o]; v[:, :, 3:6] = n; v[:, :, 6:8] = uv[o]; v[:, :, 8] = t; v[:, :, 9:12] = np.array(tint) / 255; V.append(v.reshape(-1, 12))
    return np.concatenate(V)


VS = '''#version 330
in vec3 p; in vec3 n; in vec2 uv; in float t; in vec3 c; uniform mat4 M, L; out vec3 N, C; out vec3 U; out vec4 S; out vec3 W;
void main(){ gl_Position = M*vec4(p,1); N=n; C=c; U=vec3(uv,t); S=L*vec4(p+n*.06,1); W=p; }'''
FS = '''#version 330
in vec3 N, C; in vec3 U; in vec4 S; in vec3 W; uniform sampler2DArray T; uniform sampler2D D; uniform vec3 sun; uniform int inside; uniform vec3 eye; out vec4 o;
void main(){ vec4 a=texture(T,vec3(clamp(U.xy,.002,.998),U.z)); if(a.a<.1) discard; float s=0; vec3 q=S.xyz*.5+.5;
 for(int i=-1;i<2;i++)for(int j=-1;j<2;j++) s+= texture(D,q.xy+vec2(i,j)/4096.).r+.0006<q.z ? 0.:1.; s/=9;
 vec3 n=normalize(N); float d=max(dot(n,sun),0.)*s; float amb=.50+.14*n.y+.06*abs(n.x); float l=amb+.62*d;
 if(inside==1){ float r=length(W-eye); l=max(l,.42+.62*abs(dot(n,normalize(eye-W)))/(1.+r*r*.004)); }
 o=vec4(a.rgb*C*l, a.a<.95?max(a.a,.35):1.); }'''


def look(yaw, pitch):
    y, p = math.radians(yaw), math.radians(pitch); f = np.array([math.sin(y) * math.cos(p), -math.sin(p), -math.cos(y) * math.cos(p)])
    r = np.array([math.cos(y), 0, math.sin(y)]); return r, np.cross(r, f), f


def ortho(pts, yaw, pitch, w, h, zoom=1):
    r, u, f = look(yaw, pitch); a = np.array([r, u, f]) @ pts.T; lo, hi = a.min(1), a.max(1); c = (lo + hi) / 2
    s = max((hi[0] - lo[0]) / w, (hi[1] - lo[1]) / h) * 1.05 / zoom; M = np.eye(4)
    M[0, :3] = r * 2 / (s * w); M[1, :3] = u * 2 / (s * h); M[2, :3] = f * 2 / (hi[2] - lo[2] + 2); k = [2 / (s * w), 2 / (s * h), 2 / (hi[2] - lo[2] + 2)]
    M[:3, 3] = [-c[i] * k[i] for i in range(3)]; return M


def persp(eye, yaw, pitch, fov, w, h):
    r, u, f = look(yaw, pitch); V = np.eye(4); V[0, :3], V[1, :3], V[2, :3] = r, u, -f; V[:3, 3] = -V[:3, :3] @ eye
    k = 1 / math.tan(math.radians(fov) / 2); n, F = .05, 400; P = np.zeros((4, 4)); P[0, 0] = k * h / w; P[1, 1] = k; P[2, 2] = (F + n) / (n - F); P[2, 3] = 2 * F * n / (n - F); P[3, 2] = -1
    return P @ V


def render(path, out, views, size=(740, 520), cols=2, ground=False):
    sz, pal, P, S = load(path); ctx = moderngl.create_standalone_context(); w, h = size; W, H = w * 2, h * 2
    if ground:
        pal = pal + [('minecraft:sand', {})]; m = 6; has = {(int(a), int(c)) for a, b, c in P if b == 0}
        g = np.array([(x, 0, z) for x in range(sz[0] + 2 * m) for z in range(sz[2] + 2 * m)]); P = np.concatenate([P + [m, 1, m], g]); S = np.concatenate([S, np.full(len(g), len(pal) - 1)])
        off = np.array([m, 1, m]); sz = [sz[0] + 2 * m, sz[1] + 1, sz[2] + 2 * m]
    else: off = np.zeros(3)
    pr = ctx.program(vertex_shader=VS, fragment_shader=FS); ds = ctx.program(vertex_shader='#version 330\nin vec3 p; uniform mat4 M; void main(){gl_Position=M*vec4(p,1);}', fragment_shader='#version 330\nvoid main(){}')
    dt = ctx.depth_texture((4096, 4096)); df = ctx.framebuffer(depth_attachment=dt); fb = ctx.framebuffer([ctx.renderbuffer((W, H))], ctx.depth_renderbuffer((W, H)))
    ims, cut, cache = [], None, {}; sun = np.array([-.45, .72, .53]); sun /= np.linalg.norm(sun)
    pts = np.array([[x, y, z] for x in (0, sz[0]) for y in (0, sz[1]) for z in (0, sz[2])], float)
    for v in views:
        if v.startswith('cut:'): cut = None if v[4:] == 'none' else (v[4], int(v[6:])); continue
        if cut not in cache:
            c2 = cut and (cut[0], cut[1] + int(off['xyz'.index(cut[0])])); m = mesh(sz, pal, P, S, c2); cache[cut] = (m, ctx.buffer(m.tobytes()))
        m, vb = cache[cut]
        tr = np.array([TEX[int(t)][:, :, 3].min() < 250 for t in range(len(TEX))])[m[::3, 8].astype(int)]
        ta = ctx.texture_array((16, 16, len(TEX)), 4, np.stack([t if len(t) == 16 else np.array(Image.fromarray(t).resize((16, 16), Image.NEAREST)) for t in TEX]).tobytes()); ta.filter = (moderngl.LINEAR_MIPMAP_LINEAR, moderngl.NEAREST); ta.build_mipmaps(); ta.use(0); dt.use(1)
        pr['T'] = 0; pr['D'] = 1; pr['sun'] = tuple(sun)
        yaw = math.degrees(math.atan2(-sun[0], sun[2])); L = ortho(pts, yaw, math.degrees(math.asin(sun[1])), 1, 1)
        kind, a = v.split(':'); a = [float(i) for i in a.split(',')]
        if kind == 'orbit': M = ortho(pts, a[0], a[1], w, h, a[2] if len(a) > 2 else 1); pr['inside'] = 0
        else: e = np.array(a[:3]) + off; M = persp(e, a[3], a[4], a[5] if len(a) > 5 else 75, w, h); pr['inside'] = 1; pr['eye'] = tuple(e)
        ctx.enable(moderngl.DEPTH_TEST); df.use(); df.clear(); ds['M'].write(L.T.astype('f4').tobytes()); ctx.vertex_array(ds, [(vb, '3f 36x', 'p')]).render()
        fb.use(); fb.clear(.62, .70, .78, 1); pr['M'].write(M.T.astype('f4').tobytes()); pr['L'].write(L.T.astype('f4').tobytes())
        tri = m.reshape(-1, 36); op, ts = tri[~tr], tri[tr]; ctx.disable(moderngl.BLEND)
        F = '3f 3f 2f 1f 3f'
        if len(op): ctx.vertex_array(pr, [(ctx.buffer(op.tobytes()), F, 'p', 'n', 'uv', 't', 'c')]).render()
        if len(ts):
            ce = ts.reshape(-1, 3, 12)[:, :, :3].mean(1); d = (ce @ M[3, :3]) if kind == 'eye' else ce @ M[2, :3]; ts = ts[np.argsort(-d)]
            ctx.enable(moderngl.BLEND); ctx.vertex_array(pr, [(ctx.buffer(ts.tobytes()), F, 'p', 'n', 'uv', 't', 'c')]).render()
        ims.append(Image.frombytes('RGB', (W, H), fb.read()).transpose(Image.FLIP_TOP_BOTTOM).resize((w, h), Image.LANCZOS))
    rows = -(-len(ims) // cols); sheet = Image.new('RGB', (cols * w + (cols - 1) * 4, rows * h + (rows - 1) * 4), (20, 20, 22))
    for i, im in enumerate(ims): sheet.paste(im, (i % cols * (w + 4), i // cols * (h + 4)))
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True); sheet.save(out)
    for k, v in BAD.items(): print('BAD STATE', k, v)
    print(out, sheet.size, 'size', sz, len(P), 'blocks'); ctx.release()


if __name__ == '__main__':
    a = sys.argv[1:]; kw = {}; pos = []
    while a:
        x = a.pop(0)
        if x == '--size': kw['size'] = tuple(int(i) for i in a.pop(0).split('x'))
        elif x == '--cols': kw['cols'] = int(a.pop(0))
        elif x == '--ground': kw['ground'] = True
        elif x == '--cut': pos.append('cut:' + a.pop(0))
        else: pos.append(x)
    render(pos[0], pos[1], pos[2:] or ['orbit:35,28', 'orbit:215,28', 'orbit:90,0', 'orbit:0,89.9'], **kw)
