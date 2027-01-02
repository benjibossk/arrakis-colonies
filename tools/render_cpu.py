"""The preview of render_build.py drawn by the processor, for a machine whose graphics card must stay free.
Same block models and textures; light from the sun or from the glowglobes, no shadows.
Usage: python -X utf8 tools/render_cpu.py out.png      (the sheet of the waterworks; env DUNE_CLIENT_DIR)"""
import contextlib, io, math, os, sys, tempfile, types
import numpy as np
from PIL import Image, ImageDraw
sys.modules['moderngl'] = types.ModuleType('moderngl')   # render_build imports it; no graphics context is ever made here
import render_build as R
import place_waterworks as W
import structlib
from voxkit import connect

SUN = np.array([-.45, .72, .53]); SUN /= np.linalg.norm(SUN)


_STATE = R.state


def _state(n, pr):
    # the glowglobe is a KubeJS block: no model file, a small warm box stands for it
    if n == 'dune:glowglobe': return R.box((5.5, 7, 5.5), (10.5, 12, 10.5), (255, 214, 120))
    if n == 'create:water_wheel':   # drawn by the game, not by a block model: a flat wheel of planks stands for it
        z = pr.get('facing') in ('north', 'south')
        flip = lambda a, b: ((a[0], a[1], a[2]), (b[0], b[1], b[2])) if z else ((a[2], a[1], a[0]), (b[2], b[1], b[0]))
        parts = (((1, 7, 6), (15, 9, 10)), ((7, 1, 6), (9, 15, 10)), ((3, 3, 7), (6, 6, 9)), ((10, 3, 7), (13, 6, 9)), ((3, 10, 7), (6, 13, 9)), ((10, 10, 7), (13, 13, 9)))
        return [q for a, b in parts for q in R.box(*flip(a, b), (122, 90, 52))]
    return _STATE(n, pr)


R.state = _state


def raster(tri, M, w, h, eye):
    """G-buffer of the triangles: colour, normal, world position. Opaque first, then the see-through ones, back to front."""
    v = tri.reshape(-1, 12)
    clip = np.c_[v[:, :3], np.ones(len(v))] @ M.T
    cw = np.where(eye, np.maximum(clip[:, 3], 1e-6), 1.0)
    sx = (clip[:, 0] / cw * .5 + .5) * w; sy = (.5 - clip[:, 1] / cw * .5) * h
    depth = clip[:, 2] / cw if eye else clip[:, 2]
    n = len(v) // 3
    sx, sy, depth, cw = (a.reshape(n, 3) for a in (sx, sy, depth, cw))
    tri = v.reshape(n, 3, 12)
    col = np.zeros((h, w, 3)); nrm = np.zeros((h, w, 3)); pos = np.zeros((h, w, 3)); zb = np.full((h, w), np.inf); hit = np.zeros((h, w), bool)
    see = np.array([((R.TEX[t][:, :, 3] > 25) & (R.TEX[t][:, :, 3] < 242)).any() for t in range(len(R.TEX))])[tri[:, 0, 8].astype(int)]
    order = list(np.flatnonzero(~see)) + sorted(np.flatnonzero(see), key=lambda i: -depth[i].mean())
    for i in order:
        if eye and (clip[i * 3:i * 3 + 3, 3] < .05).any(): continue
        x, y = sx[i], sy[i]
        x0, x1 = max(int(x.min()), 0), min(int(x.max()) + 2, w); y0, y1 = max(int(y.min()), 0), min(int(y.max()) + 2, h)
        if x0 >= x1 or y0 >= y1: continue
        area = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])
        if abs(area) < 1e-9: continue
        px, py = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5)
        a = ((x[1] - px) * (y[2] - py) - (x[2] - px) * (y[1] - py)) / area
        b = ((x[2] - px) * (y[0] - py) - (x[0] - px) * (y[2] - py)) / area
        c = 1 - a - b
        inside = (a >= -1e-6) & (b >= -1e-6) & (c >= -1e-6)
        if not inside.any(): continue
        z = a * depth[i, 0] + b * depth[i, 1] + c * depth[i, 2]
        inside &= z < zb[y0:y1, x0:x1]
        if not inside.any(): continue
        bary = np.stack([a[inside], b[inside], c[inside]], 1) / cw[i]
        bary /= bary.sum(1, keepdims=True)
        at = bary @ tri[i]
        t = R.TEX[int(tri[i, 0, 8])]
        th, tw = t.shape[:2]; u = np.clip((np.clip(at[:, 6], .002, .998) * tw).astype(int), 0, tw - 1); vv = np.clip((np.clip(at[:, 7], .002, .998) * th).astype(int), 0, th - 1)
        tx = t[vv, u]
        keep = tx[:, 3] > 25
        yy, xx = np.nonzero(inside); yy, xx, at, tx = yy[keep] + y0, xx[keep] + x0, at[keep], tx[keep]
        alpha = np.where(tx[:, 3] < 242, np.maximum(tx[:, 3] / 255, .35), 1.0)[:, None] if see[i] else 1.0
        col[yy, xx] = tx[:, :3] / 255 * at[:, 9:12] * alpha + col[yy, xx] * (1 - alpha)
        nrm[yy, xx] = at[:, 3:6]; pos[yy, xx] = at[:, :3]; hit[yy, xx] = True
        if not see[i]: zb[yy, xx] = z[inside][keep]
    return col, nrm, pos, hit


def shade(col, nrm, pos, hit, lights, indoor, eye):
    n = nrm / np.maximum(np.linalg.norm(nrm, axis=2, keepdims=True), 1e-9)
    amb = .50 + .14 * n[..., 1] + .06 * np.abs(n[..., 0])
    l = amb * ((.5 if eye else .85) if indoor else .9)
    if not indoor: l = l + .55 * np.maximum(n @ SUN, 0)
    glow = np.zeros(l.shape)
    for p in lights:
        d = p - pos; r2 = (d * d).sum(2)
        glow += (.35 + .65 * np.maximum((n * d).sum(2) / np.sqrt(r2 + 1e-9), 0)) / (1 + r2 / 9)
    warm = np.minimum(glow, 1.0)[..., None] * np.array([.62, .46, .24]) * (1 if indoor else .2)
    out = col * (l[..., None] + warm)
    out[~hit] = (.05, .04, .04) if indoor else (.62, .70, .78)
    return (np.clip(out, 0, 1) * 255).astype(np.uint8)


def view(blocks, spec, size=(800, 560), indoor=False, sand=False):
    """spec: ('orbit', yaw, pitch[, zoom]) or ('eye', x, y, z, yaw, pitch[, fov]); cut=(axis, n) through blocks."""
    b = dict(blocks)
    if sand:
        xs, zs = [k[0] for k in b], [k[2] for k in b]
        for x in range(min(xs) - 3, max(xs) + 4):
            for z in range(min(zs) - 3, max(zs) + 4):
                for y in (2,):
                    if (x, y, z) not in b: b[(x, y, z)] = 'minecraft:sand'
    mn = [min(k[i] for k in b) for i in range(3)]
    t = structlib.T(); t.b = b
    with tempfile.TemporaryDirectory() as d:
        structlib.OUT = d
        with contextlib.redirect_stdout(io.StringIO()): t.save('v')
        sz, pal, P, S = R.load(d + '/v.nbt')
    return sz, pal, P, S, np.array(mn)


def draw(blocks, spec, cut=None, size=(800, 560), indoor=False, sand=False):
    sz, pal, P, S, mn = view(blocks, spec, indoor=indoor, sand=sand)
    off = -mn
    c = cut and (cut[0], cut[1] + int(off['xyz'.index(cut[0])]))
    tri = R.mesh(sz, pal, P, S, c)
    lights = [p + np.array([.5, .5, .5]) for p, s in zip(P, S) if pal[s][0] == 'dune:glowglobe' or pal[s][1].get('lit') == 'true'
              if not c or p['xyz'.index(c[0])] <= c[1]]
    w, h = size; W2, H2 = w * 2, h * 2
    pts = np.array([[x, y, z] for x in (0, sz[0]) for y in (0, sz[1] if not (cut and cut[0] == 'y') else c[1] + 1) for z in (0, sz[2])], float)
    if spec[0] == 'orbit': M, eye = R.ortho(pts, spec[1], spec[2], w, h, spec[3] if len(spec) > 3 else 1), False
    else: M, eye = R.persp(np.array(spec[1:4], float) + off, spec[4], spec[5], spec[6] if len(spec) > 6 else 75, w, h), True
    img = shade(*raster(tri, M, W2, H2, eye), lights, indoor, eye)
    return Image.fromarray(img).resize(size, Image.LANCZOS)


def sheet(out):
    rows = []
    cist = W.cistern(); connect(cist.b)
    rows.append(('sietch_cistern', [
        draw(cist.b, ('orbit', 35, 55), cut=('y', 10), indoor=True), draw(cist.b, ('orbit', 215, 55), cut=('y', 10), indoor=True),
        draw(cist.b, ('orbit', 270, 0), cut=('x', 10), indoor=True), draw(cist.b, ('eye', 2.6, 9.62, 17.4, 48, 27, 88), indoor=True)]))
    ring = W.ring().b
    rows.append(('qanat_barrier_ring', [
        draw(ring, ('orbit', 35, 40), sand=True), draw(ring, ('orbit', 215, 40), sand=True),
        draw(ring, ('orbit', 270, 0), cut=('x', 13), sand=False), draw(ring, ('eye', 8.5, 4.6, 30, 10, 14, 80), sand=True)]))
    for name, eye, cutx in (('straight', (-1.5, 4.8, 6.5, 55, 20), 4), ('corner', (6.5, 5.5, 6.5, 315, 28), 2),
                            ('pump', (6.5, 5.2, -2.5, 225, 14), 1), ('bridge', (-1, 5, 6.5, 55, 24), 3), ('dry', (-1.5, 5, 6.5, 55, 24), 4)):
        v = W.PARTS[name](); connect(v.b)
        rows.append(('qanat_barrier_' + name, [
            draw(v.b, ('orbit', 35, 32)), draw(v.b, ('orbit', 215, 32)), draw(v.b, ('orbit', 270, 0), cut=('x', cutx)),
            draw(v.b, ('eye', *eye, 75), sand=True)]))
    w, h = 800, 560
    img = Image.new('RGB', (4 * w + 12, len(rows) * (h + 22)), (20, 20, 22)); d = ImageDraw.Draw(img)
    for r, (name, ims) in enumerate(rows):
        d.text((8, r * (h + 22) + 5), name, fill=(235, 225, 200))
        for i, im in enumerate(ims): img.paste(im, (i * (w + 4), r * (h + 22) + 20))
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True); img.save(out)
    for k, v in R.BAD.items(): print('BAD STATE', k, v)
    print(out, img.size)


if __name__ == '__main__':
    sheet(sys.argv[1])
