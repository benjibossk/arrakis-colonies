"""Design boards: side / top / front orthographic + iso + legend + notes."""
import sys, collections
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, 'tools')
from vehicle_designs import DESIGNS

COL = [('light_gray_symmetric_sail', (150, 150, 145)), ('gray_symmetric_sail', (78, 78, 82)), ('white_envelope', (232, 226, 212)), ('light_gray_envelope', (184, 178, 166)), ('brown_envelope', (122, 90, 58)),
       ('envelope', (200, 195, 185)), ('burner', (150, 80, 45)), ('rope_connector', (120, 120, 125)), ('framed_glass', (150, 200, 230)), ('light_gray_concrete', (178, 178, 170)), ('smooth_stone', (150, 150, 150)),
       ('industrial_iron', (95, 98, 102)), ('gray_concrete', (70, 72, 76)), ('black_concrete', (25, 25, 28)),
       ('tuff_bricks', (100, 102, 92)), ('sail', (236, 230, 214)), ('iron_bars', (130, 130, 136)),
       ('copper_casing', (190, 110, 70)), ('cut_copper', (200, 120, 85)), ('chain', (60, 62, 70)),
       ('levitite', (200, 120, 230)), ('propeller', (210, 180, 90)), ('steering', (130, 85, 45)), ('seat', (120, 70, 40)),
       ('throttle', (200, 60, 50)), ('assembler', (60, 200, 120)), ('docking', (230, 200, 60)), ('winch', (180, 140, 60)),
       ('cut_sandstone', (205, 185, 130)), ('smooth_sandstone', (222, 205, 150)), ('brown_terracotta', (90, 60, 42)),
       ('minecraft:terracotta', (150, 92, 66)), ('andesite_casing', (140, 130, 110)), ('trapdoor', (180, 180, 180)),
       ('wheel_mount', (40, 40, 40)), ('borehead', (110, 100, 90)), ('rockcutting', (200, 200, 210)),
       ('blackstone_wall', (45, 40, 45)), ('campfire', (240, 140, 40)), ('item_vault', (120, 100, 70)),
       ('sand', (219, 207, 163)), ('fin', (0, 0, 0))]
def col(b):
    for k, c in COL:
        if k in b: return c
    return (255, 0, 255)
def shade(c, f): return tuple(min(255, int(v * f)) for v in c)

F = lambda s: ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf', s)
FB = lambda s: ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf', s)
BG, INK, PAPER = (34, 28, 22), (240, 220, 180), (226, 200, 150)

def ortho(V, a, b, depth, flipa=False, flipb=True, S=14):
    """project onto axes a,b (indices) taking nearest along depth (index, sign)."""
    di, ds = depth; best = {}
    for k, v in V.items():
        key = (k[a], k[b]); dv = k[di] * ds
        if key not in best or dv > best[key][0]: best[key] = (dv, v)
    A = [k[0] for k in best]; B = [k[1] for k in best]
    w, h = max(A) - min(A) + 1, max(B) - min(B) + 1
    im = Image.new('RGB', (w * S + 1, h * S + 1), PAPER); d = ImageDraw.Draw(im)
    dmin = min(v[0] for v in best.values()); dmax = max(v[0] for v in best.values())
    for (pa, pb), (dv, v) in best.items():
        x = (max(A) - pa) if flipa else (pa - min(A)); y = (max(B) - pb) if flipb else (pb - min(B))
        f = 0.75 + 0.35 * ((dv - dmin) / max(1, dmax - dmin))
        d.rectangle([x * S, y * S, x * S + S, y * S + S], fill=shade(col(v), f), outline=shade(col(v), .55))
    return im, (w, h)

def iso(V, S=7):
    pts = [(x - z, (x + z) / 2 - y) for x, y, z in V]
    mx = min(p[0] for p in pts); my = min(p[1] for p in pts)
    W = int((max(p[0] for p in pts) - mx + 2) * S * 2); H = int((max(p[1] for p in pts) - my + 3) * S * 2)
    im = Image.new('RGB', (W + 20, H + 20), PAPER); d = ImageDraw.Draw(im)
    for (x, y, z) in sorted(V, key=lambda k: (k[0] + k[2], k[1])):
        c = col(V[(x, y, z)]); cx = (x - z - mx) * S * 2 + 10; cy = ((x + z) / 2 - y - my) * S * 2 + 10
        top = [(cx, cy - S), (cx + 2 * S, cy), (cx, cy + S), (cx - 2 * S, cy)]
        left = [(cx - 2 * S, cy), (cx, cy + S), (cx, cy + 3 * S), (cx - 2 * S, cy + 2 * S)]
        right = [(cx, cy + S), (cx + 2 * S, cy), (cx + 2 * S, cy + 2 * S), (cx, cy + 3 * S)]
        o = shade(c, .45)
        d.polygon(left, shade(c, .68), o); d.polygon(right, shade(c, .85), o); d.polygon(top, c, o)
    return im

def board(key):
    fn, title, notes = DESIGNS[key]
    V = {k: v for k, v in fn().items() if v and 'air' not in v}
    side, (sw, sh) = ortho(V, 0, 1, (2, -1))           # look from -z: x right, y up
    top, (tw, th) = ortho(V, 0, 2, (1, 1), flipb=False)   # from above
    front, (fw, fh) = ortho(V, 2, 1, (0, 1), flipa=True)  # from front (+x)
    isoim = iso(V)
    M = 30
    colw = max(side.width, top.width)
    W = M * 3 + colw + max(front.width, 420, isoim.width if isoim.width < 900 else 0)
    W = max(W, M * 2 + isoim.width, 1500)
    H = 110 + side.height + top.height + 90 + max(isoim.height, 0) + M
    img = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(img)
    d.text((M, 22), title.upper(), font=FB(40), fill=INK)
    d.text((M, 72), f"Planche de conception  ·  {len(V)} blocs  ·  {max(sw,tw)} × {max(sh,fh)} × {max(th,fw)} (L×H×l)", font=F(18), fill=(200, 180, 140))
    y = 110
    def lab(t, x, yy): d.text((x, yy - 24), t, font=FB(16), fill=INK)
    lab('VUE DE CÔTÉ', M, y + 20); img.paste(side, (M, y + 20)); y2 = y + 20 + side.height + 40
    lab('VUE DE DESSUS', M, y2); img.paste(top, (M, y2))
    fx = M * 2 + colw
    lab('VUE DE FACE', fx, y + 20); img.paste(front, (fx, y + 20))
    # notes + legend to the right of front view
    ny = y + 40 + front.height
    d.text((fx, ny), 'NOTES', font=FB(16), fill=INK); ny += 26
    for n in notes: d.text((fx, ny), '– ' + n, font=F(15), fill=INK); ny += 22
    ny += 14; d.text((fx, ny), 'BLOCS PRINCIPAUX', font=FB(16), fill=INK); ny += 26
    cnt = collections.Counter(v.split('[')[0] for v in V.values())
    for b, n in cnt.most_common(14):
        d.rectangle([fx, ny + 3, fx + 14, ny + 17], fill=col(b), outline=(0, 0, 0))
        d.text((fx + 22, ny), f'{b}  ×{n}', font=F(14), fill=INK); ny += 20
    iy = max(y2 + top.height, ny) + 50
    lab('VUE 3/4', M, iy); n = Image.new('RGB', (W, iy + isoim.height + M), BG); n.paste(img.crop((0, 0, W, min(H, iy + isoim.height + M))), (0, 0)); img = n
    img.paste(isoim, (M, iy))
    out = f'shots/board-{key}.png'; img.save(out); print(out, img.size, len(V))

for k in (sys.argv[1:] or DESIGNS): board(k)
