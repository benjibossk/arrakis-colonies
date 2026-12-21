"""Builds the ornithopter, spice harvester and carryall on dune:arrakis via RCON
and draws an isometric preview. Usage: python build_vehicles.py [--place]"""
import os, sys
from PIL import Image, ImageDraw

V = {}  # (x,y,z) -> blockstate
def put(x, y, z, b): V[(x, y, z)] = b
def box(x0, x1, y0, y1, z0, z1, b, hollow=False):
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            for z in range(z0, z1 + 1):
                edge = x in (x0, x1) or y in (y0, y1) or z in (z0, z1)
                if not hollow or edge: put(x, y, z, b)
def clear(x0, x1, y0, y1, z0, z1):
    for k in [k for k in V if x0 <= k[0] <= x1 and y0 <= k[1] <= y1 and z0 <= k[2] <= z1]: del V[k]

# --- Ornithoptère (libellule), origine x=0
O = 0
box(O+0, O+8, 0, 2, -1, 1, 'minecraft:light_gray_concrete')
box(O+9, O+10, 0, 1, -1, 1, 'minecraft:light_blue_stained_glass')
clear(O+5, O+8, 1, 1, 0, 0)
put(O+8, 1, 0, 'simulated:steering_wheel[facing=east,on_floor=true]')
put(O+7, 1, 0, 'create:brown_seat')
put(O+6, 1, 0, 'simulated:throttle_lever[face=floor,facing=east]')
put(O+5, 1, 0, 'simulated:physics_assembler[face=floor,facing=east]')
put(O+3, 1, 0, 'aeronautics:levitite')
for x in range(O-6, O): put(x, 1, 0, 'minecraft:gray_concrete')
for y in (2, 3): put(O-6, y, 0, 'minecraft:gray_concrete')
for wx in (O+1, O+2, O+5, O+6):
    for z in list(range(-9, -1)) + list(range(2, 10)):
        put(wx, 3, z, 'simulated:white_symmetric_sail[axis=y]')
for wx in (O+1, O+5):
    put(wx, 3, -1, 'minecraft:gray_concrete'); put(wx, 3, 1, 'minecraft:gray_concrete')
    put(wx, 3, 0, 'minecraft:gray_concrete')
for z in (-4, 4): put(O+4, -1, z, 'aeronautics:smart_propeller[axis=x,ceiling=true]')
for z in (-4, 4): box(O+4, O+4, 0, 2, z, z, 'minecraft:iron_bars') if False else None
for x in (O+1, O+7):
    for z in (-1, 1): put(x, -1, z, 'minecraft:iron_bars')

# --- Moissonneuse à épice, origine x=25
H = 25
box(H, H+14, 1, 7, -4, 4, 'minecraft:orange_terracotta', hollow=True)
box(H, H+14, 7, 7, -4, 4, 'create:andesite_casing')
box(H, H+14, 1, 1, -4, 4, 'create:andesite_casing')
for x in (H+2, H+6, H+10):
    put(x, 2, -5, 'offroad:wheel_mount[facing=north]'); put(x, 2, 5, 'offroad:wheel_mount[facing=south]')
for z in (-3, 0, 3):
    put(H+15, 2, z, 'offroad:borehead_bearing[facing=east]')
    put(H+16, 2, z, 'offroad:rockcutting_wheel[facing=east]')
for x, z in ((H+3, -2), (H+3, 2), (H+6, -2), (H+6, 2)):
    for y in range(8, 12): put(x, y, z, 'minecraft:polished_blackstone_wall')
box(H+11, H+14, 8, 9, -2, 2, 'minecraft:orange_terracotta')
box(H+14, H+14, 8, 9, -1, 1, 'minecraft:light_blue_stained_glass')
put(H+12, 8, 0, 'simulated:physics_assembler[face=floor,facing=east]')
put(H+8, 8, 0, 'simulated:docking_connector[facing=up]')
for x in range(H+2, H+10, 2): put(x, 2, 0, 'minecraft:chest')

# --- Porteur (carryall), origine x=55, en l'air
C, Y = 55, 6
box(C, C+16, Y, Y+1, -1, 1, 'minecraft:gray_concrete')
box(C+17, C+18, Y, Y+1, -1, 1, 'minecraft:light_blue_stained_glass')
box(C+2, C+14, Y+2, Y+3, -3, 3, 'aeronautics:gray_envelope')
for x in (C+1, C+15):
    for z in (-6, 6):
        box(x, x, Y, Y, min(z, 0) if z < 0 else 2, max(z, 0) if z > 0 else -2, 'create:andesite_casing')
        put(x, Y+1, z, 'aeronautics:smart_propeller[axis=x,ceiling=false]')
put(C+8, Y-1, 0, 'simulated:rope_winch[facing=down]')
put(C+16, Y+1, 0, 'simulated:steering_wheel[facing=east,on_floor=true]')
put(C+15, Y+1, 0, 'simulated:physics_assembler[face=floor,facing=east]')

COL = {'light_gray_concrete': (160, 160, 155), 'gray_concrete': (85, 88, 92), 'stained_glass': (120, 180, 230),
       'orange_terracotta': (160, 82, 40), 'andesite_casing': (140, 130, 110), 'wheel_mount': (40, 40, 40),
       'borehead': (110, 100, 90), 'rockcutting': (190, 190, 200), 'blackstone_wall': (45, 40, 45),
       'sail': (235, 232, 220), 'levitite': (200, 120, 230), 'propeller': (200, 170, 90), 'envelope': (120, 120, 115),
       'iron_bars': (130, 130, 135), 'chest': (150, 105, 50), 'seat': (110, 70, 40), 'steering': (120, 80, 40),
       'throttle': (200, 60, 50), 'assembler': (60, 200, 120), 'docking': (230, 200, 60), 'winch': (180, 140, 60)}
def col(b):
    for k, c in COL.items():
        if k in b: return c
    return (255, 0, 255)

def render(path):
    S = 6
    pts = [(x - z, (x + z) / 2 - y) for x, y, z in V]
    mx = min(p[0] for p in pts); my = min(p[1] for p in pts)
    W = int((max(p[0] for p in pts) - mx + 2) * S * 2); Hh = int((max(p[1] for p in pts) - my + 3) * S * 2)
    im = Image.new('RGB', (W + 40, Hh + 40), (232, 200, 150)); d = ImageDraw.Draw(im)
    for (x, y, z) in sorted(V, key=lambda k: (k[0] + k[2], k[1])):
        c = col(V[(x, y, z)]); cx = (x - z - mx) * S * 2 + 20; cy = ((x + z) / 2 - y - my) * S * 2 + 20
        top = [(cx, cy - S), (cx + 2 * S, cy), (cx, cy + S), (cx - 2 * S, cy)]
        left = [(cx - 2 * S, cy), (cx, cy + S), (cx, cy + 3 * S), (cx - 2 * S, cy + 2 * S)]
        right = [(cx, cy + S), (cx + 2 * S, cy), (cx + 2 * S, cy + 2 * S), (cx, cy + 3 * S)]
        sh = lambda f: tuple(int(v * f) for v in c)
        d.polygon(left, sh(0.7)); d.polygon(right, sh(0.85)); d.polygon(top, c)
    im.save(path)

def place():
    sys.path.insert(0, 'tools'); from mcrcon import MCRcon
    BX, BY, BZ = 0, 140, 0
    with MCRcon('127.0.0.1', (os.environ.get("DUNE_RCON_PASSWORD") or sys.exit("Variable d environnement DUNE_RCON_PASSWORD absente")), 25575) as m:
        run = lambda c: m.command('execute in dune:arrakis run ' + c)
        print(run(f'forceload add {BX-20} {BZ-20} {BX+90} {BZ+20}'))
        print(run(f'fill {BX-10} {BY-3} {BZ-12} {BX+80} {BY-3} {BZ+12} minecraft:smooth_sandstone'))
        errs = 0
        for (x, y, z), b in V.items():
            r = run(f'setblock {BX+x} {BY+y} {BZ+z} {b}')
            if 'Changed' not in r and 'Could not' not in r: errs += 1; print(b, '->', r[:120])
        print('blocks', len(V), 'errors', errs)

render('shots/vehicules-iso.png'); print('preview ok', len(V))
if '--place' in sys.argv: place()
