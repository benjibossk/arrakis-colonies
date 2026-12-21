"""Bene Gesserit prototype mob: GeckoLib geo.json + texture + 4-view render sheet.
python -P bene_gesserit.py <outdir>"""
import json, sys, math, os, random
import numpy as np
from PIL import Image, ImageDraw

PPU = 2          # texture pixels per model unit
TW = TH = 256
random.seed(7)

# name, parent, origin, size, material, rotation(optional), pivot
CUBES = [
    ("robe", None, [-4, 0, -3], [8, 22, 6], "robe"),
    ("hem", None, [-5, 0, -4], [10, 6, 8], "robe"),
    ("hem2", None, [-6, 0, -5], [12, 2, 10], "robe"),
    ("cape", None, [-5, 12, -3.5], [10, 11, 7], "robe"),
    ("shoulders", None, [-5.5, 21, -3.8], [11, 3, 7.6], "robe"),
    ("hands", None, [-2, 13, -4.5], [4, 3, 2], "skin"),
    ("sleeves", None, [-3, 12, -4.2], [6, 5, 1.5], "robe"),
    ("head", None, [-3, 24, -3], [6, 7, 6], "skin"),
    ("veil", None, [-4, 22, -4], [8, 10, 8], "mesh"),
    ("veil2", None, [-3.3, 32, -3.3], [6.6, 3, 6.6], "mesh"),
    ("veil3", None, [-2.4, 35, -2.4], [4.8, 2, 4.8], "mesh"),
    ("veil4", None, [-1.4, 37, -1.4], [2.8, 1.5, 2.8], "mesh"),
]

# ---------- materials (pixel painters) ----------
DARK = (34, 30, 42); CYAN = (60, 200, 210); GOLD = (214, 170, 70); COPPER = (176, 104, 56)
GREEN = (80, 220, 110)


def noise(c, a=8):
    k = random.randint(-a, a)
    return tuple(max(0, min(255, x + k)) for x in c)


def sculk(x, y, w, h, dens):
    r = random.random()
    cx = abs(x - w / 2) / (w / 2)
    if r < dens * (1.2 - cx):
        return random.choice([(50, 190, 210), (30, 120, 150), (90, 220, 230), (20, 80, 110)])
    if r < dens * 1.3:
        return random.choice([(110, 60, 70), (150, 130, 60), (60, 40, 70)])
    return noise((22, 25, 36), 5)


def paint(img, mat, face, x0, y0, w, h):
    d = img.load()
    for y in range(h):
        for x in range(w):
            u = x / max(1, w - 1)
            if mat == "robe":
                c = noise((14, 13, 16), 4)
                if y % 6 == 0 and x % 4 == 1: c = (32, 30, 36)
                if False:
                    c = (60, 200, 220)
            elif mat == "hood":
                c = sculk(x, y, w, h, 0.18)
            elif mat == "hat":
                c = sculk(x, y, w, h, 0.35)
            elif mat == "teeth":
                c = (225, 225, 215) if x % 3 != 2 else (30, 30, 40)
            elif mat == "leather":
                c = noise((95, 66, 52), 6)
                if y in (0, h - 1): c = (70, 48, 38)
            elif mat == "skin":
                c = noise((150, 108, 82), 4)
            elif mat == "mask":
                c = noise([(40, 50, 70), (60, 110, 130), (110, 150, 150), (150, 120, 90)][min(3, y * 4 // h)], 10)
            elif mat == "eyes":
                c = (20, 20, 25)
                if 0.1 < u < 0.35 or 0.65 < u < 0.9: c = (250, 250, 240)
            elif mat == "mesh":
                c = (8, 8, 12)
                if (x + y) % 2 == 0: c = noise((70, 55, 30), 12)
                if (x * 3 + y) % 7 == 0: c = (200, 165, 80)
                if face == "north" and 0.2 < u < 0.8 and 0.35 < y / h < 0.75 and (x + y) % 2:
                    c = noise((150, 120, 100), 8)
            elif mat == "chains":
                c = (12, 12, 18)
                if x % 3 == 1:
                    c = noise((150, 90, 50) if y % 2 else (110, 65, 40), 10)
                    if y % 5 == 3: c = (225, 190, 90)
            else:
                c = (255, 0, 255)
            d[x0 + x, y0 + y] = c
    if False:
        dr = ImageDraw.Draw(img)
        cx, cy, r = x0 + w / 2, y0 + h * 0.62, w * 0.16
        dr.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(120, 150, 80), outline=(60, 200, 220))
        dr.ellipse([cx - r * .45, cy - r * .45, cx + r * .45, cy + r * .45], fill=(20, 30, 15))


# ---------- atlas + geo ----------
FACES = {"north": (0, 1), "south": (0, 1), "east": (2, 1), "west": (2, 1), "up": (0, 2), "down": (0, 2)}


def build():
    tex = Image.new("RGB", (TW, TH), (255, 0, 255))
    cx = cy = row = 0
    bones = [{"name": "root", "pivot": [0, 0, 0]}]
    uvmap = {}
    for spec in CUBES:
        name, parent, o, s, mat = spec[:5]
        faces = {}
        for f, (a, b) in FACES.items():
            w, h = max(1, round(s[a] * PPU)), max(1, round(s[b] * PPU))
            if cx + w > TW:
                cx, cy, row = 0, cy + row, 0
            paint(tex, mat, f, cx, cy, w, h)
            faces[f] = {"uv": [cx, cy], "uv_size": [w, h]}
            cx += w; row = max(row, h)
        cube = {"origin": o, "size": s, "uv": faces}
        if len(spec) > 5:
            cube["rotation"], cube["pivot"] = spec[5], spec[6]
        bones.append({"name": name, "parent": "root", "pivot": [0, 0, 0], "cubes": [cube]})
        uvmap[name] = faces
    geo = {"format_version": "1.12.0", "minecraft:geometry": [{
        "description": {"identifier": "geometry.bene_gesserit", "texture_width": TW, "texture_height": TH,
                        "visible_bounds_width": 3, "visible_bounds_height": 3.5, "visible_bounds_offset": [0, 1.5, 0]},
        "bones": bones}]}
    return geo, tex


# ---------- renderer (per-face UV, fine subdivision) ----------
def rot(rx, ry, rz):
    rx, ry, rz = math.radians(-rx), math.radians(-ry), math.radians(rz)
    X = np.array([[1, 0, 0], [0, math.cos(rx), -math.sin(rx)], [0, math.sin(rx), math.cos(rx)]])
    Y = np.array([[math.cos(ry), 0, math.sin(ry)], [0, 1, 0], [-math.sin(ry), 0, math.cos(ry)]])
    Z = np.array([[math.cos(rz), -math.sin(rz), 0], [math.sin(rz), math.cos(rz), 0], [0, 0, 1]])
    return X @ Y @ Z


# face -> corner indices (a, b along u, d along v-down) ; corner idx = i*4+j*2+k (x,y,z bits)
FQ = {"north": (6, 2, 0, 4), "south": (3, 7, 5, 1), "west": (2, 3, 1, 0), "east": (7, 6, 4, 5),
      "up": (2, 6, 7, 3), "down": (0, 4, 5, 1)}


def quads_of(geo, tex):
    out = []
    for b in geo["minecraft:geometry"][0]["bones"]:
        for c in b.get("cubes", []):
            o, s = np.array(c["origin"], float), np.array(c["size"], float)
            P = np.array([[o[0] + s[0] * i, o[1] + s[1] * j, o[2] + s[2] * k]
                          for i in (0, 1) for j in (0, 1) for k in (0, 1)])
            if "rotation" in c:
                p = np.array(c["pivot"], float)
                P = (P - p) @ rot(*c["rotation"]).T + p
            for f, (ia, ib, ic, idd) in FQ.items():
                # a=top-left, b=top-right, c=bottom-right, d=bottom-left
                a, bb, cc, d = P[ia], P[ib], P[ic], P[idd]
                (u0, v0), (uw, vh) = c["uv"][f]["uv"], c["uv"][f]["uv_size"]
                N, M = max(1, uw), max(1, vh)
                for i in range(N):
                    for j in range(M):
                        def Q(sx, ty):
                            top = a + (bb - a) * sx; bot = d + (cc - d) * sx
                            return top + (bot - top) * ty
                        q = np.array([Q(i / N, j / M), Q((i + 1) / N, j / M), Q((i + 1) / N, (j + 1) / M), Q(i / N, (j + 1) / M)])
                        px = tex.getpixel((u0 + i, v0 + j))
                        out.append((q, np.array(px[:3], float)))
    return out


def render(quads, yaw, pitch, size=600):
    R = rot(-pitch, -yaw, 0)
    light = np.array([0.4, 0.8, -0.45]); light /= np.linalg.norm(light)
    allp = np.concatenate([q for q, _ in quads])
    ctr = (allp.max(0) + allp.min(0)) / 2
    tp = [((q - ctr) @ R.T, c) for q, c in quads]
    sc = size * 0.45 / 23
    img = Image.new("RGB", (size, size), (150, 150, 150))
    dr = ImageDraw.Draw(img)
    tp.sort(key=lambda t: -t[0][:, 2].mean())
    for q, c in tp:
        n = np.cross(q[1] - q[0], q[2] - q[0])
        if np.linalg.norm(n) < 1e-9:
            continue
        n /= np.linalg.norm(n)
        sh = 0.5 + 0.5 * abs(float(n @ light))
        pts = [(size / 2 + p[0] * sc, size / 2 - p[1] * sc) for p in q]
        dr.polygon(pts, fill=tuple(int(min(255, x * sh)) for x in c))
    return img


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "."
    os.makedirs(out, exist_ok=True)
    geo, tex = build()
    json.dump(geo, open(os.path.join(out, "bene_gesserit.geo.json"), "w"), indent=1)
    tex.save(os.path.join(out, "bene_gesserit.png"))
    qs = quads_of(geo, tex)
    views = [(0, 0, "face"), (35, 15, "3/4"), (90, 0, "profil"), (180, 10, "dos")]
    sheet = Image.new("RGB", (1200, 1200))
    for i, (y, p, lab) in enumerate(views):
        t = render(qs, y, p)
        ImageDraw.Draw(t).text((10, 10), lab, fill=(40, 20, 10))
        sheet.paste(t, ((i % 2) * 600, (i // 2) * 600))
    sheet.save(os.path.join(out, "bene_gesserit_sheet.png"))
    print("ok", len(qs), "quads")
