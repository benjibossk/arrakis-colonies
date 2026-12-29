"""The creature that floats in the spice tanks of the Guild (the "Navigator"). An original drawing of this pack.
To replace the drawing, only this file changes: draw the five PIECES, set their PIVOTS, run it. The tanks read the size it
writes and scale the creature to the room they have (dune_tank_creature.js), so a bigger or smaller drawing still fits.
Usage: python -X utf8 tools/gen_navigator_model.py
Writes: the five item models and their palette, the override that carries them on minecraft:structure_void
(custom_model_data FIRST_CMD..), and server_scripts/dune_navigator_model.js (pivots, size)."""
import json, os, random
import numpy as np
from PIL import Image

# ---------- the pieces: what the game moves apart. Units are model pixels (16 = 1 block at scale 1). ----------
# x: the creature's left is +x; y: up; z: the creature looks towards +z. Height 0 is the lowest point of the drawing.
PIECES = ('body', 'head', 'wing_left', 'wing_right', 'tail')
# where each piece is attached (it turns around this point); nothing of a piece may be further than 24 from it on any axis
PIVOTS = {'body': (0, 25, 0), 'head': (0, 39, 0), 'wing_left': (3, 30, 0), 'wing_right': (-3, 30, 0), 'tail': (0, 17, -1)}
# the grid the drawing is made in: x -24..24, y 0..50, z -16..16
FIRST_CMD = 7101            # custom_model_data of the first piece, one more for each following one
MAX_BOXES = 399             # for the five pieces together

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'server', 'kubejs')

SIX = ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))

# ---------- the drawing ----------
BASALT, BASALT2 = (52,46,48), (72,62,60)
BRONZE, BRONZE2, BRONZE3 = (166,112,58), (128,82,44), (204,152,82)
SAND, SAND2, SAND3 = (206,176,128), (178,146,104), (230,206,160)
SPICE, SPICE2, SPICE3 = (236,126,36), (255,178,62), (255,224,140)
EYE = (70,170,255)
X = np.arange(-24,24)+.5; Y = np.arange(0,50)+.5; Z = np.arange(-16,16)+.5
gx,gy,gz = np.meshgrid(X,Y,Z, indexing='ij')

def cap(a,b,ra,rb, flat=1.0):
    """tapered capsule a->b; flat<1 squashes it in z"""
    a=np.array(a,float); b=np.array(b,float); ab=b-a
    P=np.stack([gx,gy,gz],-1)-a
    t=np.clip((P@ab)/(ab@ab),0,1)
    d=P-t[...,None]*ab; d[...,2]/=flat
    return (np.abs(d)**3).sum(-1)**(1/3) <= (ra+(rb-ra)*t)*.95   # a little squared: fewer boxes
def ell(c,r): return ((gx-c[0])/r[0])**2+((gy-c[1])/r[1])**2+((gz-c[2])/r[2])**2 <= 1
def chain(pts, radii, flat=1.0):
    m=np.zeros(gx.shape,bool)
    for i in range(len(pts)-1): m|=cap(pts[i],pts[i+1],radii[i],radii[i+1],flat)
    return m
def poly(pts, zc, th):
    """flat membrane: polygon in the x-y plane; zc may bend with x, thickness th"""
    inside=np.zeros(gx.shape,bool); n=len(pts)
    for i in range(n):
        (x1,y1),(x2,y2)=pts[i],pts[(i+1)%n]
        if y1==y2: continue
        c=((y1>gy)!=(y2>gy)) & (gx < (x2-x1)*(gy-y1)/(y2-y1)+x1)
        inside^=c
    return inside & (np.abs(gz-zc) <= th/2)

vox={}          # (ix,iy,iz) -> (colour, part)
def put(mask, colour, part):
    for i,j,k in zip(*np.nonzero(mask)):
        x,y,z=X[i],Y[j],Z[k]
        c=colour(x,y,z) if callable(colour) else colour
        vox[(int(i)-24,int(j),int(k)-16)]=(c,part)

WING = {1: 'wing_left', -1: 'wing_right'}

def build():
    vox.clear()
    for s in (-1,1):
        # upper sails: long arms with three webbed fingers
        up=lambda y: y+s*1.8
        sh=(s*3,30,0); el=(s*9,up(34),-2); wr=(s*13,up(31),-3)
        tips=[(s*20,up(40),-6),(s*22,up(28),-6),(s*17,up(19),-5)]
        web=[(sh[0],sh[1]),(el[0],el[1]),(wr[0],wr[1]),(tips[0][0],tips[0][1]),(s*16,up(32)),(tips[1][0],tips[1][1]),(s*14,up(26)),(tips[2][0],tips[2][1]),(s*9,up(25)),(s*3,25)]
        zc=np.where(np.abs(gx)<13, -1.0, -3.0)
        put(poly(web,zc,1.6), lambda x,y,z: SAND if abs(x)<13 else SAND2, WING[s])
        put(chain([sh,el,wr],[2.2,1.7,1.4]), lambda x,y,z: BRONZE, WING[s])
        for t in tips: put(chain([wr,t],[1.2,.7]), BRONZE3, WING[s])
        # small lower paddles
        put(poly([(s*2,20),(s*7,18),(s*9,13),(s*6,15),(s*5,11),(s*2,17)], 1.0, 1.4), SAND2, 'body')
        put(chain([(s*2,20,1),(s*7,18,1),(s*9,13,1)],[1.3,.9,.6]), BRONZE, 'body')
    # torso: long and thin, dark back
    skin=lambda x,y,z: BASALT if z<0 else BRONZE2
    put(chain([(0,35,-1),(0,29,0),(0,22,0),(0,17,-1)],[3.4,4.6,3.2,3.2]), skin, 'body')
    # the spice sac: lit, held by sandstone ribs
    put(ell((0,27,2.6),(3.2,4.4,3.0)), lambda x,y,z: SPICE3 if abs(x)<1.5 and abs(y-27)<2.5 else SPICE2 if abs(y-27)<3 else SPICE, 'body')
    for y0 in (24,28,31):
        for s in (-1,1): put(chain([(s*4,y0+1,0),(s*3.4,y0,3.8),(s*1,y0-1,6)],[1,.9,.6]), SAND3, 'body')
    # back ridge plates
    for i,(y0,zb) in enumerate(((35,-4),(31,-5),(27,-5),(23,-4),(19,-4))):
        put(cap((0,y0,zb+1),(0,y0+2.5,zb-2.5),1.5,.6), BRONZE3 if i%2 else BRONZE, 'body')
    # neck
    put(chain([(0,34,-1),(0,38,0),(0,40,1)],[2.9,2.4,2.8]), skin, 'body')
    # head: a wide crescent, eyes at the two ends and a lit line across
    crest=[(-12,39,0),(-8,42.5,1),(-3,43.5,2),(0,43.5,2),(3,43.5,2),(8,42.5,1),(12,39,0)]
    put(chain(crest,[1.2,2.3,3.1,3.3,3.1,2.3,1.2],.95), lambda x,y,z: BRONZE3 if y>45 else BRONZE, 'head')
    put(chain([(0,43,1),(0,40,4),(0,36,5)],[2.6,1.7,.9]), SAND, 'head')   # long mask
    for s in (-1,1):
        put(ell((s*10.5,39.8,1.8),(2,1.8,1.6)), BASALT, 'head'); put(ell((s*10.5,39.8,2.8),(1.2,1.1,1.0)), EYE, 'head')
        put(chain([(s*1.5,42,4.6),(s*5.5,42,3.8)],[.6,.6]), EYE, 'head')
        # filaments floating up and back
        put(chain([(s*3,45,0),(s*5,47,-4),(s*3,49,-8)],[1,.8,.6]), SPICE2, 'head')
        put(chain([(s*7,43,-1),(s*11,45,-5),(s*12,43,-9)],[.9,.7,.6]), SPICE, 'head')
    # tail: one, curling forward like a hook, ending in a split fin
    T=[(0,17,-1),(1,12,-3),(3,7,-3),(3,3.5,0),(0,3,3),(-4,5,5),(-4.5,9,4)]
    put(chain(T,[3.4,2.8,2.3,1.9,1.6,1.3,1.0]), lambda x,y,z: BRONZE3 if int(y)%5==0 else BRONZE2, 'tail')
    for s in (-1,1):
        put(poly([(s*1+2,11),(s*8+2,10),(s*6+2,7),(s*9+2,2),(s*4+2,3),(s*1+2,6)], -2.5, 1.6), SAND, 'tail')
        put(chain([(2,9,-2.5),(s*9+2,2,-2.5)],[.9,.5]), BRONZE3, 'tail'); put(chain([(2,9,-2.5),(s*8+2,10,-2.5)],[.9,.5]), BRONZE3, 'tail')
    smooth(vox)
    return vox


def smooth(v):
    """Fills the one-unit notches of the curves: they cost boxes and are not seen."""
    add = {}
    for k in list(v):
        for d in SIX:
            n = (k[0] + d[0], k[1] + d[1], k[2] + d[2])
            if n in v or n in add: continue
            around = [v[m] for m in ((n[0] + a, n[1] + b, n[2] + c) for a, b, c in SIX) if m in v]
            if len(around) >= 4: add[n] = max(set(around), key=lambda x: (around.count(x), x))
    v.update(add)


# ---------- from the voxels to the files ----------

def cover(piece, seen, rng, mode, corners_first):
    """One greedy try: boxes that together hold every voxel of `seen`, each growing from a voxel not yet shown."""
    left = set(seen)
    out = []
    near = {k: sum((k[0] + a, k[1] + b, k[2] + d) in seen for a, b, d in SIX) for k in seen}
    for start in sorted(seen, key=lambda k: (near[k] if corners_first else 0, rng.random())):
        if start not in left: continue
        colour = seen[start]
        lo, hi = list(start), list(start)
        while True:
            best = None
            for axis in (0, 1, 2):
                for side in (-1, 1):
                    at = lo[axis] - 1 if side < 0 else hi[axis] + 1
                    r = [range(lo[i], hi[i] + 1) if i != axis else (at,) for i in range(3)]
                    cells = [(x, y, z) for x in r[0] for y in r[1] for z in r[2]]
                    if all(c in piece and seen.get(c, colour) == colour for c in cells):
                        gain = sum(c in left for c in cells)
                        score = ((gain / len(cells), gain), (gain, gain / len(cells)), (gain > 0, rng.random()))[mode]
                        if best is None or score > best[0]: best = (score, axis, side)
            if best is None: break
            _, axis, side = best
            if side < 0: lo[axis] -= 1
            else: hi[axis] += 1
        mine = [k for k in left if all(lo[i] <= k[i] <= hi[i] for i in range(3))]
        low = [min(k[i] for k in mine) for i in range(3)]
        out.append((tuple(low), tuple(max(k[i] for k in mine) - low[i] + 1 for i in range(3)), colour))
        left.difference_update(mine)
    return out


def boxes(piece, tries=600):
    """Few boxes that show every visible voxel of one piece in its colour. A voxel closed in on all six sides is never
    seen: a box may run through it whatever its colour. Boxes may overlap (same colour wherever it shows)."""
    seen = {k: c for k, c in piece.items() if any((k[0] + a, k[1] + b, k[2] + d) not in piece for a, b, d in SIX)}
    return min((cover(piece, seen, random.Random(i), i % 3, i // 3 % 2) for i in range(tries)), key=len)


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8', newline='\n') as f: f.write(text)


def main():
    vox = build()
    pieces = {n: {k: c for k, (c, p) in vox.items() if p == n} for n in PIECES}
    assert sum(map(len, pieces.values())) == len(vox), 'a voxel belongs to no declared piece'
    palette = sorted({c for c, _ in vox.values()})
    assert len(palette) <= 16, 'the palette holds 16 colours'
    img = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    for i, c in enumerate(palette): img.paste(c + (255,), (i % 4 * 4, i // 4 * 4, i % 4 * 4 + 4, i // 4 * 4 + 4))
    tex = os.path.join(ROOT, 'assets', 'dune', 'textures', 'item', 'navigator_palette.png')
    os.makedirs(os.path.dirname(tex), exist_ok=True)
    img.save(tex)
    total = 0
    for name in PIECES:
        pivot = PIVOTS[name]
        elements = []
        for at, size, colour in boxes(pieces[name]):
            a = [at[i] - pivot[i] + 8 for i in range(3)]
            b = [a[i] + size[i] for i in range(3)]
            assert min(a) >= -16 and max(b) <= 32, f'{name} goes further than 24 from its pivot'
            i = palette.index(colour)
            uv = [i % 4 * 4 + 1, i // 4 * 4 + 1, i % 4 * 4 + 3, i // 4 * 4 + 3]
            elements.append({'from': a, 'to': b, 'faces': {f: {'uv': uv, 'texture': '#p'} for f in ('north', 'south', 'east', 'west', 'up', 'down')}})
        total += len(elements)
        print(name, len(pieces[name]), 'voxels', len(elements), 'boxes')
        write(os.path.join(ROOT, 'assets', 'dune', 'models', 'item', f'navigator_{name}.json'),
              json.dumps({'textures': {'p': 'dune:item/navigator_palette', 'particle': 'dune:item/navigator_palette'}, 'elements': elements}, separators=(',', ':')))
    assert total <= MAX_BOXES, f'{total} boxes, {MAX_BOXES} at most'
    # the vanilla model of structure_void, plus one override per piece
    write(os.path.join(ROOT, 'assets', 'minecraft', 'models', 'item', 'structure_void.json'), json.dumps({
        'parent': 'minecraft:item/generated', 'textures': {'layer0': 'minecraft:item/structure_void'},
        'overrides': [{'predicate': {'custom_model_data': FIRST_CMD + i}, 'model': f'dune:item/navigator_{n}'} for i, n in enumerate(PIECES)]}, indent=2) + '\n')
    lo = [min(k[i] for k in vox) for i in range(3)]
    hi = [max(k[i] for k in vox) + 1 for i in range(3)]
    model = {'lo': lo, 'hi': hi, 'pieces': [{'name': n, 'cmd': FIRST_CMD + i, 'pivot': list(PIVOTS[n])} for i, n in enumerate(PIECES)]}
    write(os.path.join(ROOT, 'server_scripts', 'dune_navigator_model.js'),
          '// Written by tools/gen_navigator_model.py, do not edit: the pieces of the tank creature, in model pixels.\n'
          'const NAV_MODEL = ' + json.dumps(model) + '\n')
    print('total', total, 'boxes; from', lo, 'to', hi)


if __name__ == '__main__': main()
