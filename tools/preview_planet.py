"""Pictures of a planet without the game: python tools/preview_planet.py enfeil out_dir [seed]
       python tools/preview_planet.py enfeil --stats N      biomes and battlefield over N worlds

Reads the real JSON (dimension, noise settings, surface rule, biomes) and computes the noises of the game to the last bit, so
the ground, its blocks and the biomes are those of the world of that seed. Only for planets whose ground is a height map (no
three-dimensional noise): Enfeil. Not exact: scenery is spread at random with the right density, and the edge between two
biomes is straight here, ragged in the game. DUNE_CLIENT_DIR points to a client (textures and noise parameters)."""
import functools, hashlib, json, math, os, random, sys, zipfile
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))

DATA = Path(__file__).resolve().parent.parent / 'server/kubejs/data/dune'
CLIENT = Path(os.environ.get('DUNE_CLIENT_DIR', 'D:/Dev/dune-client'))
M64 = (1 << 64) - 1
load = lambda p: json.loads((DATA / p).read_text(encoding='utf8'))
short = lambda n: n.split(':')[-1]
block = lambda n: n.removeprefix('minecraft:')

# ---------- the random numbers and the noises of the game ----------
def mix(z):
    z = (z ^ z >> 30) * 0xBF58476D1CE4E5B9 & M64; z = (z ^ z >> 27) * 0x94D049BB133111EB & M64
    return z ^ z >> 31
rotl = lambda x, k: (x << k | x >> 64 - k) & M64

class Xoro:
    def __init__(s, lo, hi): s.a, s.b = (lo, hi) if lo | hi else (0x9E3779B97F4A7C15, 0x6A09E667F3BCC909)
    def next(s):
        a, b = s.a, s.b; r = (rotl(a + b & M64, 17) + a) & M64; b ^= a
        s.a, s.b = rotl(a, 49) ^ b ^ (b << 21 & M64), rotl(b, 28)
        return r
    def double(s): return (s.next() >> 11) * 2.0 ** -53
    def int(s, n):
        while True:
            m = (s.next() & 0xFFFFFFFF) * n; low = m & 0xFFFFFFFF
            if low >= n or low >= (1 << 32) % n: return m >> 32
    def positional(s): return s.next(), s.next()

def world_random(seed):
    lo = (seed & M64) ^ 0x6A09E667F3BCC909
    return Xoro(mix(lo), mix(lo + 0x9E3779B97F4A7C15 & M64)).positional()
def named(pos, name):
    h = hashlib.md5(name.encode()).digest()
    return Xoro(int.from_bytes(h[:8], 'big') ^ pos[0], int.from_bytes(h[8:], 'big') ^ pos[1])

GRAD = np.array([(1,1,0),(-1,1,0),(1,-1,0),(-1,-1,0),(1,0,1),(-1,0,1),(1,0,-1),(-1,0,-1),(0,1,1),(0,-1,1),(0,1,-1),(0,-1,-1),(1,1,0),(0,-1,1),(-1,1,0),(0,-1,-1)], float)
class Improved:
    def __init__(s, r):
        s.o = [r.double() * 256 for _ in range(3)]; p = list(range(256))
        for i in range(256): j = r.int(256 - i); p[i], p[i + j] = p[i + j], p[i]
        s.p = np.array(p)
    def __call__(s, x, z):
        x, y, z = x + s.o[0], s.o[1], z + s.o[2]; X, Y, Z = np.floor(x), math.floor(y), np.floor(z); x, y, z = x - X, y - Y, z - Z
        X, Z = X.astype(np.int64), Z.astype(np.int64); p = lambda i: s.p[i & 255]; f = lambda t: t * t * t * (t * (t * 6 - 15) + 10); u, v, w = f(x), f(y), f(z)
        def corner(i, j, k):
            g = GRAD[p(p(p(X + i) + Y + j) + Z + k) & 15]
            return g[..., 0] * (x - i) + g[..., 1] * (y - j) + g[..., 2] * (z - k)
        lerp = lambda t, a, b: a + t * (b - a)
        return lerp(w, *(lerp(v, *(lerp(u, corner(0, j, k), corner(1, j, k)) for j in (0, 1))) for k in (0, 1)))

@functools.cache
def noise_parameters(name):
    with zipfile.ZipFile(next((CLIENT / 'libraries/net/minecraft/client').rglob('*-extra.jar'))) as z: o = json.loads(z.read(f'data/minecraft/worldgen/noise/{name}.json'))
    return o['firstOctave'], o['amplitudes']

class World:
    def __init__(s, planet, seed):
        s.seed, s.random, s.noises = seed, world_random(seed), {}
        s.settings = load(f'worldgen/noise_settings/{planet}.json'); s.router = s.settings['noise_router']
        s.areas = load(f'dimension/{planet}.json')['generator']['biome_source']['biomes']; s.names = sorted({short(a['biome']) for a in s.areas})

    def noise(s, name, x, z):
        """NormalNoise at y = 0"""
        name = short(name); first, amp = noise_parameters(name)
        if name not in s.noises:
            r = named(s.random, 'minecraft:' + name); two = []
            for _ in range(2):
                pos = r.positional(); two.append([(i, a, Improved(named(pos, f'octave_{first + i}'))) for i, a in enumerate(amp) if a])
            s.noises[name] = two
        n, used = len(amp), [i for i, a in enumerate(amp) if a]; out = 0
        for octaves, k in zip(s.noises[name], (1, 1.0181268882175227)):
            for i, a, f in octaves:
                e = 2.0 ** (first + i) * k; wrap = lambda t: t - np.floor(t / 33554432 + .5) * 33554432
                out = out + a * f(wrap(x * e), wrap(z * e)) * 2.0 ** (n - 1 - i) / (2.0 ** n - 1)
        return out * (1 / 6) / (.1 * (1 + 1 / (used[-1] - used[0] + 1)))

    def density(s, f, x, y, z):
        if isinstance(f, (int, float)): return np.full(x.shape, float(f))
        t = short(f['type']); d = lambda k: s.density(f[k], x, y, z)
        if t in ('interpolated', 'flat_cache', 'cache_2d', 'cache_once'): return d('argument')
        if t == 'add': return d('argument1') + d('argument2')
        if t == 'mul': return d('argument1') * d('argument2')
        if t == 'clamp': return np.clip(d('input'), f['min'], f['max'])
        if t == 'y_clamped_gradient': return np.full(x.shape, f['from_value'] + (f['to_value'] - f['from_value']) * min(1, max(0, (y - f['from_y']) / (f['to_y'] - f['from_y']))))
        if t == 'noise':
            assert not f['y_scale'], 'not a height map'
            return s.noise(f['noise'], x * f['xz_scale'], z * f['xz_scale'])
        raise SystemExit('unknown density function ' + t)

    def biomes(s, x, z):
        """x, z on the grid of 4 blocks. Only continents and erosion may tell the biomes apart."""
        c = {'continentalness': s.density(s.router['continents'], x, 0, z), 'erosion': s.density(s.router['erosion'], x, 0, z)}; best = None
        for a in s.areas:
            d = 0
            for k, v in c.items():
                lo, hi = a['parameters'][k] if isinstance(a['parameters'][k], list) else (a['parameters'][k],) * 2
                d = d + np.maximum(0, np.maximum(lo - v, v - hi)) ** 2
            i = s.names.index(short(a['biome'])); best = (d, np.full(x.shape, i)) if best is None else (np.minimum(d, best[0]), np.where(d < best[0], i, best[1]))
        return best[1]

    def columns(s, x0, z0, w, h):
        """[x, z]: first empty block over the ground, biome"""
        gx, gz = np.meshgrid(np.arange(x0 // 4, (x0 + w) // 4 + 2) * 4., np.arange(z0 // 4, (z0 + h) // 4 + 2) * 4., indexing='ij')
        at = s.density(s.router['final_density'], gx, 60, gz); step = at - s.density(s.router['final_density'], gx, 61, gz); top = 60 + at / step
        X, Z = np.arange(x0, x0 + w), np.arange(z0, z0 + h); i, j = X // 4 - x0 // 4, Z // 4 - z0 // 4; u, v = (X % 4 / 4)[:, None], (Z % 4 / 4)[None]
        q = lambda a, b: top[i + a][:, j + b]
        height = (q(0, 0) * (1 - u) + q(1, 0) * u) * (1 - v) + (q(0, 1) * (1 - u) + q(1, 1) * u) * v
        b = s.biomes(gx, gz); near = lambda k, n: np.minimum(k + (n % 4 >= 2), 1 << 30)
        return np.ceil(height).astype(int), b[near(i, X)][:, near(j, Z)]

    def surface(s, top, biome, x0, z0, layers=10):
        """[x, z, depth]: names of the blocks from the top down"""
        w, h = top.shape; X, Z = np.meshgrid(np.arange(x0, x0 + w) * 1., np.arange(z0, z0 + h) * 1., indexing='ij'); sea = s.settings['sea_level']
        rnd = np.random.default_rng(s.seed & 0xFFFF).random(top.shape)
        depth = (s.noise('surface', X, Z) * 2.75 + 3 + rnd * .25).astype(int); second = s.noise('surface_secondary', X, Z); cache = {}
        full = np.maximum(top, sea)
        def slope(rise):
            r = np.zeros(top.shape, bool)
            for ax, c in ((0, X), (1, Z)):
                m = c.astype(int) & 15; a = np.take(full, np.maximum(np.arange(full.shape[ax]) - 1, 0), ax); b = np.take(full, np.minimum(np.arange(full.shape[ax]) + 1, full.shape[ax] - 1), ax)
                gap = np.abs(np.where(m > 0, a, full) - np.where(m < 15, b, full)); r |= gap * 2 >= rise * ((m > 0).astype(int) + (m < 15))
            return r
        def test(c, d):
            t = short(c['type']); y = top - 1 - d
            if t == 'not': return ~test(c['invert'], d)
            if t == 'biome': return np.isin(biome, [s.names.index(short(b)) for b in c['biome_is'] if short(b) in s.names])
            if t == 'slope': return slope(c['rise'])
            if t == 'noise_threshold':
                k = c['noise']; cache.setdefault(k, None)
                if cache[k] is None: cache[k] = s.noise(k, X, Z)
                return (cache[k] >= c['min_threshold']) & (cache[k] <= c['max_threshold'])
            if t == 'stone_depth': return 1 + d <= 1 + c['offset'] + (depth if c['add_surface_depth'] else 0) + ((second + 1) / 2 * c['secondary_depth_range']).astype(int)
            if t == 'water': return (top >= sea) | (y >= sea + c['offset'] + depth * c['surface_depth_multiplier'])
            if t == 'y_above': return y + (1 + d if c['add_stone_depth'] else 0) >= c['anchor']['absolute'] + depth * c['surface_depth_multiplier']
            if t == 'vertical_gradient': return np.zeros(top.shape, bool)
            if t == 'steep': return slope(4)
            raise SystemExit('unknown condition ' + t)
        out = np.empty((w, h, layers), object); out[:] = block(s.settings['default_block']['Name'])
        def run(rule, d, free):
            t = short(rule['type'])
            if not free.any(): return free
            if t == 'block': out[..., d][free] = block(rule['result_state']['Name']); return np.zeros_like(free)
            if t == 'condition': ok = free & test(rule['if_true'], d); return free & ~(ok & ~run(rule['then_run'], d, ok))
            for r in rule['sequence']: free = run(r, d, free)
            return free
        for d in range(layers): run(s.settings['surface_rule'], d, np.ones(top.shape, bool))
        return out

    def ring(s, name):
        """Chunk of a place with one copy in the world, as ChunkGeneratorStructureState finds it"""
        p = load(f'worldgen/structure_set/{name}.json')['placement']; r = JavaRandom(s.seed); a = r.double() * math.pi * 2
        n = 4 * p['distance'] + (r.double() - .5) * p['distance'] * 2.5; cx, cz = round(math.cos(a) * n), round(math.sin(a) * n); r = JavaRandom(r.long())
        want = load('tags/worldgen/biome/' + p['preferred_biomes'][1:].split(':')[1] + '.json')['values'] if isinstance(p['preferred_biomes'], str) else p['preferred_biomes']; want = [s.names.index(short(b)) for b in want]
        qx, qz = (cx * 16 + 8) // 4, (cz * 16 + 8) // 4; o = np.arange(-28, 29); X, Z = np.meshgrid(qx + o, qz + o); ok = np.isin(s.biomes(X * 4., Z * 4.), want); found = None; n = 0
        for x, z in zip(X[ok], Z[ok]):
            if found is None or r.int(n + 1) == 0: found = (int(x) * 4 >> 4, int(z) * 4 >> 4)
            n += 1
        return found or (cx, cz)

class JavaRandom:
    def __init__(s, seed): s.s = (seed ^ 0x5DEECE66D) & (1 << 48) - 1
    def bits(s, n): s.s = (s.s * 0x5DEECE66D + 11) & (1 << 48) - 1; r = s.s >> 48 - n; return r - (1 << n) if n == 32 and r >> 31 else r
    def long(s): return (s.bits(32) << 32) + s.bits(32)
    def double(s): return ((s.bits(26) << 27) + s.bits(27)) * 2.0 ** -53
    def int(s, n):
        if n & -n == n: return n * s.bits(31) >> 31
        while True:
            b = s.bits(31)
            if b - b % n + n - 1 < 1 << 31: return b % n

# ---------- pictures ----------
class Scene:
    """Box of blocks around a point, with ground, water, scenery and places"""
    LOW, HIGH = 30, 160
    def __init__(s, world, x0, z0, w, h):
        from iso_nbt import colour
        s.w, s.x0, s.z0 = world, x0, z0; s.top, s.biome = world.columns(x0, z0, w, h); s.pal = ['air', 'water']; s.colour = colour
        s.v = np.zeros((w, s.HIGH - s.LOW, h), np.uint16); skin = world.surface(s.top, s.biome, x0, z0); y = np.arange(s.LOW, s.HIGH)[None, :, None]; T = s.top[:, None, :]
        s.v[np.broadcast_to(y < world.settings['sea_level'], s.v.shape)] = 1; s.v[y < T] = s.id(block(world.settings['default_block']['Name']))
        names, inv = np.unique(skin.astype(str), return_inverse=True); ids = np.array([s.id(n) for n in names])[inv.reshape(skin.shape)]
        gx, gz = np.meshgrid(np.arange(w), np.arange(h), indexing='ij')
        for d in range(skin.shape[2]): s.v[gx, np.clip(s.top - 1 - d - s.LOW, 0, s.HIGH - s.LOW - 1), gz] = ids[..., d]
    def id(s, n):
        if n not in s.pal: s.pal.append(n)
        return s.pal.index(n)
    def place(s, piece, x, y, z, turn=0):
        """Corner of the piece at x, y, z; turn = quarter turns clockwise around that corner, as the game does"""
        import nbtlib
        f = nbtlib.load(DATA / f'structure/{piece}.nbt'); pal = [block(str(p['Name'])) for p in f['palette']]; ids = [s.id(n) for n in pal]
        for b in f['blocks']:
            n = int(b['state'])
            if pal[n] in ('structure_void', 'jigsaw'): continue
            a, h, c = (int(i) for i in b['pos']); a, c = ((a, c), (-c, a), (-a, -c), (c, -a))[turn]; a, h, c = x + a - s.x0, y + h - s.LOW, z + c - s.z0
            if 0 <= a < s.v.shape[0] and 0 <= h < s.v.shape[1] and 0 <= c < s.v.shape[2]: s.v[a, h, c] = 0 if pal[n] in ('air', 'light') else ids[n]
        return [int(i) for i in f['size']]
    def scenery(s, planet, free=lambda x, z: True):
        r = random.Random(s.w.seed); W, _, H = s.v.shape
        for p in sorted((DATA / 'worldgen/configured_feature/scenery').glob(planet + '_*.json')):
            c = json.loads(p.read_text())['config']; rare = next((q['chance'] for q in load(f'worldgen/placed_feature/scenery/{p.name}')['placement'] if 'chance' in q), 1)
            homes = [i for i, n in enumerate(s.w.names) if f'dune:scenery/{p.stem}' in json.dumps(load(f'worldgen/biome/{n}.json')['features'])]
            for cx in range(0, W - 32, 16):
                for cz in range(0, H - 32, 16):
                    x, z = cx + r.randrange(16), cz + r.randrange(16); t = short(r.choice(c['templates']))
                    if r.random() * rare > 1 or s.biome[x, z] not in homes or not free(x + s.x0, z + s.z0): continue
                    under = s.top[x:x + 12, z:z + 12]
                    if under.max() - under.min() > c.get('max_rise', 99) or 63 - under.min() > c.get('depth', 0): continue
                    s.place(t, x + s.x0, int(under.min()) - c.get('sink', 0), z + s.z0)
    def colours(s):
        water = load(f'worldgen/biome/{s.w.names[0]}.json')['effects']['water_color']; r = np.array([(0, 0, 0)] + [s.colour(n if ':' in n else 'minecraft:' + n)[0] if n != 'water' else (0, 0, 0) for n in s.pal[1:]], float)
        r[1] = [water >> 16, water >> 8 & 255, water & 255]
        for i, n in enumerate(s.pal):
            if n in ('grass_block', 'short_grass', 'grass'): r[i] = (66, 75, 50)
        return r
    def map(s, k=1):
        a = s.v[:, ::-1]; dry = (a != 0) & (a != 1); wet = a != 0; iy, iw = dry.argmax(1), wet.argmax(1); X, Z = np.indices(iy.shape); col = s.colours()
        im = col[a[X, iy, Z]]; hy = s.HIGH - 1 - iy; g = np.clip((np.roll(hy, 1, 0) - hy) * -.09 + (np.roll(hy, 1, 1) - hy) * -.09, -.45, .45); im = im * (1.15 + g)[..., None]
        d = np.clip((iy - iw) / 6, 0, 1); d = np.where(iy > iw, .45 + .5 * d, 0)[..., None]; im = im * (1 - d) + col[1] * d
        i = Image.fromarray(np.clip(im * 1.25, 0, 255).astype(np.uint8).transpose(1, 0, 2)); return i.resize((i.width * k, i.height * k), 0)
    def view(s, eye, look, size=(960, 480), fov=75, far=360, light=1.0):
        """Rays through the blocks, fog and dawn sky of the biome; no shadow, no lamp light"""
        fx = load(f'worldgen/biome/{s.w.names[-1]}.json')['effects']; rgb = lambda c: np.array([c >> 16, c >> 8 & 255, c & 255], float)
        fog, sky = rgb(fx['fog_color']) * .42, rgb(fx['sky_color']) * .22; W, H = size; e = np.array(eye, float); f = np.array(look, float) - e; f /= np.linalg.norm(f)
        right = np.cross(f, (0, 1, 0)); right /= np.linalg.norm(right); up = np.cross(right, f); t = math.tan(math.radians(fov / 2)); u, v = np.meshgrid((np.arange(W) + .5) / W * 2 - 1, 1 - (np.arange(H) + .5) / H * 2)
        D = (f + u[..., None] * t * right + v[..., None] * t * H / W * up).reshape(-1, 3); D /= np.linalg.norm(D, axis=1)[:, None]; D[np.abs(D) < 1e-9] = 1e-9
        def heaven(D, sun=1):
            h = np.clip(D[:, 1], 0, 1)[:, None]; c = fog + (sky - fog) * np.clip(h * 2.2, 0, 1) ** .7
            band = np.exp(-(h / .05) ** 2) * np.clip(D[:, :1], 0, 1) ** 3   # the sun is under the horizon, in the east (+x)
            return c + band * np.array([200, 140, 60.]) * sun
        o = e - (s.x0, s.LOW, s.z0); P = np.floor(np.tile(o, (len(D), 1))).astype(int); step = np.sign(D).astype(int); dt = 1 / np.abs(D); tm = (np.where(D > 0, P + 1 - o, o - P)) * dt
        out = heaven(D); live = np.arange(len(D)); face = np.zeros(len(D), int); T = np.zeros(len(D)); wet = np.full(len(D), -1.); col = s.colours(); shape = np.array(s.v.shape); hitc = out.copy()
        for _ in range(int(far * 1.75)):
            ax = tm[live].argmin(1); T[live] = tm[live, ax]; P[live, ax] += step[live, ax]; tm[live, ax] += dt[live, ax]; face[live] = ax
            ok = ((P[live] >= 0) | (step[live] > 0)).all(1) & ((P[live] < shape) | (step[live] < 0)).all(1) & (T[live] < far); live = live[ok]
            if not len(live): break
            inside = ((P[live] >= 0) & (P[live] < shape)).all(1); q = live[inside]; b = s.v[P[q, 0], P[q, 1], P[q, 2]]
            new = q[(b == 1) & (wet[q] < 0)]; wet[new] = T[new]
            hit = b > 1; q, b = q[hit], b[hit]
            if len(q):
                n = (np.sin(P[q, 0] * 12.9898 + P[q, 1] * 37.7 + P[q, 2] * 78.233) * 43758.5453) % 1; shade = np.array([.62, 1, .78])[face[q]] * (.92 + .16 * n) * light
                hitc[q] = col[b] * shade[:, None]; a = 1 - np.exp(-(T[q] / (far * .62)) ** 2); flat = D[q] * (1, 0, 1); hitc[q] = hitc[q] * (1 - a)[:, None] + heaven(flat, .35) * a[:, None]
                out[q] = hitc[q]; stay = np.ones(len(live), bool); stay[np.flatnonzero(inside)[hit]] = False; live = live[stay]
        w = wet >= 0; m = D[w] * (1, -1, 1); m[:, 1] = np.abs(m[:, 1]); deep = np.clip((T[w] - wet[w]) / 9, .25, .92)[:, None]; under = out[w] * (1 - deep) + col[1] * .45 * deep
        mirror = (1 - np.abs(D[w][:, 1:2])) ** 4; out[w] = under * (1 - mirror * .85) + heaven(m) * mirror * .85
        return Image.fromarray(np.clip(out.reshape(H, W, 3) ** .9 * 1.9, 0, 255).astype(np.uint8))

def statistics(planet, count):
    """Share of each biome, and the ground under the place that exists once, over many worlds"""
    share = {}; g = np.arange(-1500, 1500, 32) * 1. // 4 * 4; X, Z = np.meshgrid(g, g)
    names = [p.stem for p in sorted((DATA / 'worldgen/structure_set').glob(planet + '_*.json')) if 'concentric' in p.read_text()]; rises = []
    for seed in range(1, count + 1):
        w = World(planet, seed * 7919 - 4000000)
        for i, n in enumerate(w.names): share.setdefault(n, []).append(float((w.biomes(X, Z) == i).mean()))
        for n in names:
            cx, cz = w.ring(n); x, z = cx * 16 + 36, cz * 16 + 28; top, b = w.columns(x - 90, z - 90, 180, 180)
            rises.append((w.seed, x, z, w.names[b[90, 90]], int(np.percentile(top, 2)), int(np.median(top)), int(np.percentile(top, 98)), round(float((top < 63).mean()), 2)))
    for n, v in share.items(): print(f'{n:16} mean {np.mean(v):.2f}  least {min(v):.2f}  most {max(v):.2f}')
    allowed = [short(b) for n in names for b in load(f'tags/worldgen/biome/has_structure/{n}.json')['values']]
    print(sum(r[3] not in allowed for r in rises), 'worlds without the place'); bad = [r for r in rises if r[3] in allowed and (r[6] - r[5] > 4 or r[4] < 60 or r[7] > .25)]
    print(f'{len(bad)} of {len(rises)} places on uneven or wet ground (seed, x, z, biome, height of the lowest 2 %, median, highest 2 %, share under water)')
    for r in bad: print(*r)

def quarter(seed, cx, cz):
    """Quarter turns the game gives to the first piece of a jigsaw in that chunk"""
    r = JavaRandom(seed); a, b = r.long(), r.long(); return JavaRandom((cx * a ^ cz * b ^ seed) & M64).int(4)

def main():
    a = [i for i in sys.argv[1:] if not i.startswith('--')]; planet = a[0]
    if '--stats' in sys.argv: return statistics(planet, int(a[-1]))
    out = Path(a[1]); out.mkdir(parents=True, exist_ok=True); w = World(planet, int(a[2]) if len(a) > 2 else 20261224); n = 1536
    s = Scene(w, -n // 2, -n // 2, n, n); share = {k: round(float((s.biome == i).mean()), 3) for i, k in enumerate(w.names)}; near = lambda x, z: False
    cx, cz = w.ring(planet + '_battlefield'); x, z, turn = cx * 16, cz * 16, quarter(w.seed, cx, cz)
    at = lambda i, j: ((i, j), (-j, i), (-i, -j), (j, -i))[turn]; world = lambda i, j: (x + at(i, j)[0], z + at(i, j)[1])
    mx, mz = world(36, 28); own = w.names[s.biome[mx - s.x0, mz - s.z0]]; y = int(max(63, s.top[mx - s.x0, mz - s.z0])) - 8
    print(share, 'battlefield', (mx, mz), own, 'quarter turns', turn, 'ground', y + 7); near = lambda px, pz: max(abs(px - mx), abs(pz - mz)) < 140
    s.scenery(planet, lambda px, pz: not near(px, pz))
    for piece, dz in (('enfeil_trenches', 0), ('enfeil_okimora', -72), ('enfeil_landing', 56)): s.place(piece, *(world(0, dz)[0], y, world(0, dz)[1]), turn)
    s.map().save(out / 'terrain_carte.png')
    ground = lambda px, pz: int(max(63, s.top[int(px) - s.x0, int(pz) - s.z0]))
    def shot(name, eye, look, **k): s.view((eye[0], ground(*eye[:2]) + eye[2], eye[1]), (look[0], ground(*look[:2]) + look[2], look[1]), **k).save(out / f'terrain_{name}.png')
    shot('bataille', (*world(20, 118), 9), (*world(36, -30), 14)); shot('bataille_haut', (*world(170, 130), 75), (*world(36, 0), 0))
    shot('plaine', (*world(-90, 60), 2.6), (*world(-250, 0), 6))
    # the largest cape, flats and sea within 2000 blocks: each has its own box of ground, looked at eastwards from its edge
    g = np.arange(-2000, 2000, 16); far = w.biomes(*np.meshgrid(g, g, indexing='ij')); v = 12; k = len(g) // v
    for b, eye, look in (('cape', (-150, 40, 5), (0, 0, 8)), ('cape_dessus', (-20, 0, 5), (150, -40, -12)), ('flats', (-60, 20, 14), (60, 0, 0)), ('sea', (-90, 20, 12), (40, 0, 2))):
        q = (far == w.names.index(f'{planet}_{b.split("_")[0]}'))[:k * v, :k * v].reshape(k, v, k, v).mean((1, 3)); i, j = np.unravel_index(q.argmax(), q.shape); px, pz = (int(g[c * v + v // 2]) for c in (i, j))
        s = Scene(w, px - 300, pz - 300, 680, 600); s.scenery(planet); print(b, (px, pz), 'ground', int(s.top.min()), int(s.top.max())); s.map().save(out / f'carte_{b}.png')
        shot(b, (px + eye[0], pz + eye[1], eye[2]), (px + look[0], pz + look[1], look[2]))

if __name__ == '__main__': main()
