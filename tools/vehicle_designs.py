"""Detailed vehicle designs (voxels). Each design returns dict (x,y,z)->blockstate.
X = forward, Y = up, Z = side (right positive)."""
import math, random

class D(dict):
    def put(s, x, y, z, b): s[(x, y, z)] = b
    def box(s, x0, x1, y0, y1, z0, z1, b):
        for x in range(min(x0,x1), max(x0,x1) + 1):
            for y in range(min(y0,y1), max(y0,y1) + 1):
                for z in range(min(z0,z1), max(z0,z1) + 1): s[(x, y, z)] = b
    def mirror(s, x, y, z, b):  # symmetric on z
        s[(x, y, z)] = b; s[(x, y, -z)] = b

GLASS = 'create:framed_glass'
HULL = 'minecraft:light_gray_concrete'
HULL2 = 'minecraft:smooth_stone'
FRAME = 'create:industrial_iron_block'
DARK = 'minecraft:gray_concrete'
SAIL = 'simulated:white_symmetric_sail[axis=y]'

# ------------------------------------------------------------------ ornithopter
def ornithopter():
    """Film (2021) style: long low angular cabin, 2 pairs of long thin dark wings on top."""
    d = D()
    BODY, BODY2, WING = 'minecraft:smooth_sandstone', 'minecraft:cut_sandstone', 'simulated:gray_symmetric_sail[axis=y]'
    L = 22                                   # cabin x 0..L
    for x in range(0, L + 1):
        nose = max(0, x - (L - 5))           # taper last 5 blocks
        top = 5 - (nose + 1) // 2
        hw = 3 - (1 if nose >= 3 else 0)
        for y in range(0, top + 1):
            w = hw - (1 if y in (0, top) else 0)   # chamfered edges
            for z in range(-w, w + 1):
                d.put(x, y, z, BODY2 if y == 0 else BODY)
    for x in range(2, L - 4, 4):             # panel seams
        for y in range(1, 5): d.mirror(x, y, 3, HULL2)
    # cockpit: big faceted front glass
    for x in range(L - 5, L + 1):
        for y in range(2, 5):
            for z in range(-3, 4):
                if d.get((x, y, z)) and (x >= L - 2 or abs(z) >= 2 or y >= 4): d.put(x, y, z, GLASS)
    d.box(L - 6, L - 1, 1, 3, -1, 1, 'minecraft:air')
    d.put(L - 2, 1, 0, 'simulated:steering_wheel[facing=east,on_floor=true]')
    d.put(L - 3, 1, 0, 'create:brown_seat'); d.put(L - 5, 1, 0, 'create:brown_seat')
    d.put(L - 3, 1, -1, 'simulated:throttle_lever[face=floor,facing=east]')
    d.put(8, 1, 0, 'simulated:physics_assembler[face=floor,facing=east]')
    for x in (4, 10, 14): d.put(x, 1, 1, 'aeronautics:levitite')
    for z in (-3, 3): d.box(6, 10, 2, 3, z, z, 'minecraft:iron_trapdoor[facing=south,half=top,open=true]')  # side door
    # dorsal wing mounts + 2 pairs of long thin dark wings, slight sweep and droop
    for root in (15, 6):
        d.box(root - 2, root + 1, 6, 6, -2, 2, FRAME)
        d.mirror(root, 6, 3, 'create:copper_casing')
        for z in range(4, 20):
            sweep = (z - 4) // 5
            y = 6 - (1 if z > 14 else 0)
            chord = 3 if z < 10 else (2 if z < 17 else 1)
            for c in range(chord): d.mirror(root - sweep - c, y, z, WING)
            d.mirror(root - sweep + 1, y, z, FRAME if z % 4 == 0 else 'minecraft:iron_bars')
    # rear engine block + exhausts + tail
    d.box(-4, -1, 1, 4, -2, 2, FRAME)
    for z in (-2, 2):
        d.box(-6, -5, 2, 3, z, z, 'create:copper_casing'); d.put(-7, 2, z, 'minecraft:chain')
    d.box(-5, -1, 5, 6, 0, 0, DARK)
    # landing legs (4) with pads
    for x in (2, 16):
        for z in (-3, 3):
            d.put(x, -1, z, 'minecraft:iron_bars'); d.put(x, -2, z, FRAME)
    # lift props under the belly
    for x in (5, 13): d.mirror(x, -1, 2, 'aeronautics:smart_propeller[axis=x,ceiling=true]')
    return d

# ------------------------------------------------------------------ harvester
def harvester():
    """Film style: massive dark sand-gray trapezoid crawler, wider at the bottom, ribbed flanks."""
    d = D(); rnd = random.Random(4)
    L, W, H = 34, 9, 16
    MAIN = ['minecraft:tuff_bricks', 'minecraft:gray_concrete', 'create:industrial_iron_block']
    # 4 track blocks (two per side)
    for z0 in (W, W - 3):
        for x in range(0, L + 1):
            for y in range(0, 4):
                if (x in (0, L)) and y in (0, 3): continue
                for z in (z0, z0 - 1):
                    d.mirror(x, y, z, 'minecraft:black_concrete' if (x + y) % 3 else 'minecraft:tuff_bricks')
    for x in range(2, L - 1, 4): d.mirror(x, 1, W + 1, 'offroad:wheel_mount[facing=south]')
    d.box(0, L, 4, 4, -W, W, FRAME)
    # trapezoid body: half-width shrinks with height
    for y in range(5, H):
        hw = W - (y - 5) * 5 // (H - 5)
        inset = (y - 5) // 3
        for x in range(inset, L + 1 - inset):
            for z in range(-hw, hw + 1):
                r = rnd.random()
                b = MAIN[0] if r < .7 else MAIN[1] if r < .96 else 'minecraft:light_gray_concrete'
                if abs(z) == hw and x % 3 == 0: b = MAIN[2]          # vertical ribs
                d.put(x, y, z, b)
    # horizontal belt + vents
    for x in range(1, L): d.mirror(x, 8, W - 1, FRAME)
    for x in range(4, L - 3, 6): d.mirror(x, 10, W - 2, 'minecraft:iron_trapdoor[facing=south,half=top,open=true]')
    # front sand intake, slanted, with cutters
    for i in range(5):
        d.box(L + 1 + i, L + 1 + i, 1 + i, 9 - i, -W + 2, W - 2, FRAME if i < 4 else DARK)
    for z in range(-W + 3, W - 2, 2):
        d.put(L + 1, 0, z, 'offroad:borehead_bearing[facing=east]')
        d.put(L + 2, 0, z, 'offroad:rockcutting_wheel[facing=east]')
    # cabin + windows near the top front
    d.box(L - 9, L - 5, H, H + 2, -3, 3, MAIN[1])
    d.box(L - 5, L - 5, H + 1, H + 1, -2, 2, GLASS)
    d.put(L - 7, H, 0, 'simulated:physics_assembler[face=floor,facing=east]')
    # spice cyclone towers + exhausts (dust)
    for x in (8, 16):
        d.box(x - 1, x + 1, H, H + 4, -1, 1, 'create:copper_casing')
        d.put(x, H + 5, 0, 'minecraft:cut_copper')
    for x, z in ((3, -3), (3, 3)):
        d.box(x, x, H - 2, H + 5, z, z, 'minecraft:polished_blackstone_wall')
        d.put(x, H + 6, z, 'minecraft:campfire[lit=true]')
    # carryall docking points on the roof corners
    for x in (4, L - 12):
        d.mirror(x, H, 3, 'simulated:docking_connector[facing=up]')
    # rear sand chute
    for i in range(5):
        d.put(-1 - i, 9 - i, 0, 'create:andesite_casing'); d.put(-1 - i, 8 - i, 0, 'minecraft:sand')
    d.box(10, 22, 6, 7, -3, 3, 'create:item_vault')
    return d

# ------------------------------------------------------------------ carryall
def carryall():
    """Film style: teardrop balloon (Aeronautics envelopes) + side sail,
    small mechanical pod, 4 rope winches lowering a cradle onto the harvester."""
    import math
    d = D(); P = 12                      # pod floor
    ENV, ENV2, RIB = 'aeronautics:white_envelope', 'aeronautics:light_gray_envelope', 'aeronautics:brown_envelope'
    # --- teardrop balloon, vertical axis at x=0,z=0, y P+8 .. P+38
    y0, Hb = P + 8, 31
    for i in range(Hb):
        t = i / (Hb - 1)                  # 0 bottom -> 1 top
        r = 9.5 * math.sin(math.pi / 2 * t / 0.62) ** 0.9 if t < 0.62 else 9.5 * math.sqrt(max(0, 1 - ((t - 0.62) / 0.40) ** 2))
        r = max(r, 1.6 if t < 0.1 else 1)
        for x in range(-10, 11):
            for z in range(-10, 11):
                dd = math.hypot(x, z)
                if r - 1.2 < dd <= r:     # hollow shell
                    ang = (math.degrees(math.atan2(z, x)) + 360) % 45
                    b = RIB if ang < 6 or i % 6 == 0 else (ENV if (x + z + i) % 7 else ENV2)
                    d.put(x, y0 + i, z, b)
    for y in range(y0 - 2, y0 + 3): d.put(0, y, 0, 'create:industrial_iron_block')   # neck
    # --- side sail (Part Two), curved sheet on +z side
    for i in range(22):
        for j in range(-9, 10):
            zc = 12 + int(3 * math.cos(j / 9 * math.pi / 2)) + (i // 8)
            if abs(j) <= 9 - abs(i - 11) // 2:
                d.put(j, y0 + 4 + i, zc, 'create:white_sail[facing=north]' if (i + j) % 5 else 'create:sail_frame[facing=north]')
    for y in range(y0 + 2, y0 + 27, 3): d.put(0, y, 10, 'minecraft:chain[axis=z]'); d.put(0, y, 11, 'minecraft:chain[axis=z]')
    # --- suspension lines balloon -> pod (8 lines)
    for k in range(8):
        a = k * math.pi / 4
        for s in range(9):
            f = s / 8
            x = round(math.cos(a) * (7 - 3 * f)); z = round(math.sin(a) * (7 - 3 * f))
            d.put(x, y0 + 3 - s, z, 'minecraft:chain')
    # --- pod: 13 long x 9 wide, tapered, dark metal
    for x in range(-6, 7):
        w = 4 - (abs(x) > 4) - (abs(x) > 5)
        for y in range(P, P + 5):
            ww = w - (y in (P, P + 4))
            for z in range(-ww, ww + 1):
                edge = abs(z) == ww or y in (P, P + 4) or abs(x) == 6
                if edge: d.put(x, y, z, 'create:industrial_iron_block' if (x + y) % 3 else 'minecraft:gray_concrete')
    d.box(-1, 1, P + 5, P + 5, -1, 1, 'aeronautics:adjustable_burner')               # heats the envelope
    d.box(5, 6, P + 1, P + 3, -2, 2, 'create:framed_glass')                             # cockpit glass
    d.put(4, P + 1, 0, 'simulated:steering_wheel[facing=east,on_floor=true]')
    d.put(3, P + 1, 0, 'create:brown_seat')
    d.put(-4, P + 1, 0, 'simulated:physics_assembler[face=floor,facing=east]')
    d.put(-3, P + 1, 0, 'simulated:throttle_lever[face=floor,facing=east]')
    for x in (-5, 5):                                                                   # thrusters
        d.mirror(x, P + 2, 5, 'create:copper_casing'); d.mirror(x, P + 2, 6, 'aeronautics:smart_propeller[axis=z,ceiling=false]')
    # --- 4 rope winches + cables down to the cradle
    C = P - 12
    for x in (-5, 5):
        d.mirror(x, P - 1, 3, 'simulated:rope_winch[facing=down]')
        for y in range(C + 1, P - 1): d.mirror(x, y, 3 + (P - 1 - y) // 4, 'minecraft:chain')
    # cradle: frame 17 x 9 with 4 hooks
    for x in range(-8, 9): d.mirror(x, C, 6, 'create:industrial_iron_block')
    for z in range(-6, 7): d.put(-8, C, z, 'create:industrial_iron_block'); d.put(8, C, z, 'create:industrial_iron_block')
    for x in (-8, 8): d.mirror(x, C - 1, 6, 'simulated:rope_connector'); d.mirror(x, C - 2, 6, 'minecraft:gray_concrete')
    return d

DESIGNS = {
    'ornithopter': (ornithopter, "Ornithoptère libellule",
        ["Style film : cabine longue, basse et anguleuse couleur sable",
         "Verrière à facettes à l'avant, 2 places + soute (porte latérale)",
         "2 paires d'ailes longues et fines (19 blocs), sombres, légère flèche",
         "Bloc moteur arrière, échappements cuivre",
         "4 jambes d'atterrissage, hélices de sustentation sous le ventre",
         "Lévitite dans le fuselage ; assembleur physique Aeronautics"]),
    'spice_harvester': (harvester, "Moissonneuse à épice",
        ["Style film : énorme trapèze gris sable, plus large en bas",
         "4 trains de chenilles, flancs nervurés, ceinture en fer",
         "Écope avant inclinée + têtes de forage (Offroad)",
         "Cheminées fumantes, cyclone/réservoir cuivre",
         "Points d'accroche aux 4 coins pour le porteur",
         "Goulotte arrière qui rejette le sable ; coffre-fort Create"]),
    'carryall': (carryall, "Porteur (Carryall)",
        ["Style film : gros ballon en goutte (enveloppes Aeronautics), nervures brunes",
         "Voile latérale incurvée (Part Two) en voiles Create",
         "8 suspentes : ballon -> nacelle mécanique compacte",
         "Brûleurs réglables sous le ballon, hélices latérales",
         "4 treuils à corde Aeronautics -> berceau 17x13 à crochets",
         "Le berceau descend sur la moissonneuse et la soulève"]),
}
