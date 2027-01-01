"""Original vehicle models of the dune_vehicles mod (single source for Java and previews).

Friendly coordinates, in pixels (16 = 1 block): r = right, u = up, f = forward, origin on the
ground under the middle of the vehicle. Rotations (radians) use Rz*Ry*Rx on (r, u, f), which is
numerically the same as the ModelPart xRot/yRot/zRot used by the game.
"""
import math

import vehicles_mod_scarab as scarab

BONES = {}


class Model:
    def __init__(self):
        self.bones = []

    def bone(self, name, pivot=(0, 0, 0), rot=(0, 0, 0), parent=None):
        b = {'name': name, 'pivot': list(pivot), 'rot': list(rot), 'parent': parent, 'cubes': []}
        self.bones.append(b)
        return b


def cube(b, r0, r1, u0, u1, f0, f1, mat):
    b['cubes'].append({'min': [r0, u0, f0], 'size': [r1 - r0, u1 - u0, f1 - f0], 'mat': mat})


def wheel(m, name, parent, r, u, f, width, radius):
    """Rounded voxel wheel spinning around its own axle."""
    w = m.bone(name, (r, u, f), parent=parent)
    h = width / 2
    # three slices give a stepped, round-looking tyre
    cube(w, r - h, r + h, u - radius, u + radius, f - radius + 4, f + radius - 4, 'tire')
    cube(w, r - h + 0.2, r + h - 0.2, u - radius + 2, u + radius - 2, f - radius + 2, f + radius - 2, 'tire')
    cube(w, r - h + 0.4, r + h - 0.4, u - radius + 4, u + radius - 4, f - radius, f + radius, 'tire')
    cube(w, r - h - 1, r - h + 1, u - 2, u + 2, f - 2, f + 2, 'metal')
    cube(w, r + h - 1, r + h + 1, u - 2, u + 2, f - 2, f + 2, 'metal')


def sandbike():
    m = Model()
    body = m.bone('body')
    cube(body, -3, 3, 6, 11, -5, 6, 'engine')
    cube(body, -2, 2, 4, 6, -8, 8, 'dark')              # keel
    cube(body, -4, 4, 11, 14, -1, 7, 'hull')            # tank
    cube(body, -2, 2, 14, 15, 0, 5, 'accent')
    cube(body, -3, 3, 11, 12, -10, -1, 'seat')
    cube(body, -3, 3, 12, 15, -12, -10, 'seat')         # backrest
    cube(body, -3, 3, 8, 11, -12, -5, 'hull')
    cube(body, -4, 4, 13, 14, -18, -12, 'accent')       # rear fender
    cube(body, -5, -3, 7, 8, -13, -6, 'metal')          # swing arms
    cube(body, 3, 5, 7, 8, -13, -6, 'metal')
    cube(body, -8, -5, 8, 13, -13, -6, 'cloth')         # panniers
    cube(body, 5, 8, 8, 13, -13, -6, 'cloth')
    cube(body, -6, -4, 5, 7, -15, -3, 'metal')          # exhausts
    cube(body, 4, 6, 5, 7, -15, -3, 'metal')
    cube(body, -7, -3, 7, 8, -2, 8, 'accent')           # foot boards
    cube(body, 3, 7, 7, 8, -2, 8, 'accent')
    wheel(m, 'wheel_rear', None, 0, 7, -15, 6, 7)
    fork = m.bone('fork', (0, 15, 8))
    cube(fork, -5, -3, 7, 16, 11, 13, 'metal')
    cube(fork, 3, 5, 7, 16, 11, 13, 'metal')
    cube(fork, -4, 4, 14, 18, 7, 12, 'hull')            # nose cowl
    cube(fork, -2, 2, 15, 17, 12, 13, 'lamp')
    cube(fork, -3, 3, 18, 21, 9, 10, 'glass')           # wind screen
    cube(fork, -9, 9, 16, 17, 6, 8, 'dark')             # handlebar
    cube(fork, -10, -8, 15, 18, 6, 8, 'seat')
    cube(fork, 8, 10, 15, 18, 6, 8, 'seat')
    wheel(m, 'wheel_front', 'fork', 0, 7, 13, 4, 7)
    # Kits: a bone each, shown only once fitted (VehicleRenderer).
    bag = m.bone('kit_bag')
    cube(bag, -5, 5, 14, 19, -19, -12, 'seat')       # travel bag strapped on the rear fender
    for side in (-1, 1):
        a, b = sorted((side * 2, side * 3))
        cube(bag, a, b, 14, 19.5, -19.5, -11.5, 'metal')
    tank = m.bone('kit_tank')
    for side in (-1, 1):
        a, b = sorted((side * 4, side * 8))
        cube(tank, a, b, 8.5, 14, 0, 8, 'metal')        # side cans along the engine
        cube(tank, a, b, 10, 11, -0.5, 8.5, 'accent')
        a, b = sorted((side * 5, side * 7))
        cube(tank, a, b, 14, 15, 5, 7, 'dark')
    engine = m.bone('kit_engine')
    cube(engine, -3, 3, 15, 18, 0, 4, 'engine')         # air intake over the tank
    cube(engine, -2, 2, 18, 19, 0, 5, 'dark')
    for side in (-1, 1):
        a, b = sorted((side * 5, side * 8))
        cube(engine, a, b, 4, 8, -23, -14, 'dark')      # big mufflers
        cube(engine, a, b, 4, 8, -24, -23, 'accent')
    return m


def buggy():
    m = Model()
    body = m.bone('body')
    cube(body, -11, 11, 6, 9, -21, 21, 'dark')          # floor pan
    for side in (-1, 1):
        a, b = sorted((side * 11, side * 13))
        cube(body, a, b, 7, 14, -7, 7, 'hull')          # side pods
        a, b = sorted((side * 9, side * 11))
        cube(body, a, b, 9, 15, -14, 11, 'hull')
    cube(body, -10, 10, 9, 15, 11, 19, 'hull')          # engine hood
    cube(body, -7, 7, 15, 16, 12, 18, 'accent')
    cube(body, -8, 8, 9, 13, 19, 23, 'hull')            # nose
    cube(body, -5, 5, 10, 12, 23, 24, 'engine')         # intake grille
    for side in (-1, 1):
        a, b = sorted((side * 5, side * 8))
        cube(body, a, b, 10, 13, 23, 24, 'lamp')
    cube(body, -11, 11, 6, 9, 23, 25, 'metal')          # bumper
    cube(body, -9, 9, 9, 17, -23, -15, 'cloth')         # cargo chest
    cube(body, -10, 10, 17, 18, -23, -15, 'accent')
    for f in (1, -11):
        for side in (-1, 1):
            a, b = sorted((side * 2, side * 8))
            cube(body, a, b, 9, 11, f - 4, f + 3, 'seat')
            cube(body, a, b, 11, 20, f - 6, f - 4, 'seat')
    cube(body, -7, -3, 15, 16, 8, 9, 'dark')            # steering wheel
    cube(body, -6, -4, 11, 15, 9, 10, 'metal')
    for side in (-1, 1):
        a, b = sorted((side * 9, side * 11))
        cube(body, a, b, 15, 32, 10, 12, 'metal')       # front posts
        cube(body, a, b, 15, 32, -15, -13, 'metal')     # rear posts
        cube(body, a, b, 30, 32, -13, 10, 'metal')      # roof rails
    cube(body, -9, 9, 30, 32, 10, 12, 'metal')
    cube(body, -9, 9, 30, 32, -15, -13, 'metal')
    cube(body, -9, 9, 31, 32, -13, 10, 'cloth')         # sun canopy
    cube(body, -9, 9, 15, 16, 10, 12, 'metal')
    cube(body, -9, 9, 16, 22, 11, 12, 'glass')
    cube(body, 8, 9, 32, 42, -15, -14, 'dark')          # antenna
    cube(body, 7, 10, 42, 44, -16, -13, 'accent')
    for name, r, f in (('wheel_fl', -15, 15), ('wheel_fr', 15, 15), ('wheel_rl', -15, -15), ('wheel_rr', 15, -15)):
        wheel(m, name, None, r, 8, f, 7, 8)
        side = 1 if r > 0 else -1
        a, b = sorted((side * 11, side * 19))
        cube(body, a, b, 17, 18, f - 7, f + 7, 'accent')   # fender
        a, b = sorted((side * 9, side * 12))
        cube(body, a, b, 7, 9, f - 1, f + 1, 'metal')      # axle
        a, b = sorted((side * 11, side * 12))
        cube(body, a, b, 9, 17, f - 7, f - 6, 'metal')
    bag = m.bone('kit_bag')                             # luggage tied on the canopy
    cube(bag, -8, -1, 32, 38, -12, -2, 'seat')
    cube(bag, 0, 8, 32, 36, -10, 2, 'cloth')
    cube(bag, -7, 7, 32, 35, 3, 9, 'seat')
    for f in (-7, 6):
        cube(bag, -9, 9, 32, 33, f - 0.5, f + 0.5, 'metal')
    tank = m.bone('kit_tank')
    for side in (-1, 1):
        a, b = sorted((side * 11, side * 16))
        cube(tank, a, b, 14, 19, -6, 6, 'metal')        # a long can on each side pod
        for f in (-4, 4):
            cube(tank, a, b, 13.8, 19.3, f - 0.5, f + 0.5, 'accent')
        a, b = sorted((side * 12.5, side * 14.5))
        cube(tank, a, b, 19, 20.5, 2, 4, 'dark')
    armor = m.bone('kit_armor')
    for side in (-1, 1):
        a, b = sorted((side * 13, side * 14.5))
        cube(armor, a, b, 5, 13, -8, 8, 'dark')         # skirts over the pods
        for f in (-6, 0, 6):
            cube(armor, a, b, 6, 12, f - 1, f + 1, 'metal')
        a, b = sorted((side * 10, side * 12))
        cube(armor, a, b, 15, 21, -8, 8, 'dark')        # door plates
        a, b = sorted((side * 8, side * 11))
        cube(armor, a, b, 13, 16, 19, 24, 'dark')       # nose cheeks
    cube(armor, -12, 12, 5, 11, 25, 27, 'dark')         # ram plate
    cube(armor, -8, 8, 16, 17, 15, 20, 'hull')          # hood plate
    for r in (-6, -2, 2, 6):
        cube(armor, r - 0.5, r + 0.5, 16, 22, 12, 13, 'metal')  # bars before the screen
    return m


# wing name, side, root (r, u, f), inner length, outer length, chord
WINGS = [('wing_fr', 1, (8, 24, -11), 26, 24, 12), ('wing_fl', -1, (-8, 24, -11), 26, 24, 12),
         ('wing_rr', 1, (8, 20, -20), 22, 20, 10), ('wing_rl', -1, (-8, 20, -20), 22, 20, 10)]


def ornithopter():
    m = Model()
    body = m.bone('body')
    cube(body, -9, 9, 8, 11, -13, 17, 'dark')           # belly
    for side in (-1, 1):
        a, b = sorted((side * 7, side * 9))
        cube(body, a, b, 11, 18, -13, 15, 'hull')       # cockpit walls
        cube(body, a, b, 18, 19, -13, 15, 'accent')
        cube(body, a, b, 19, 24, 9, 10, 'metal')        # screen posts
    cube(body, -7, 7, 11, 18, 15, 22, 'hull')
    cube(body, -5, 5, 9, 15, 22, 29, 'hull')
    cube(body, -3, 3, 10, 13, 29, 34, 'accent')         # snout
    cube(body, -4, -2, 13, 16, 24, 28, 'eye')           # insect eyes
    cube(body, 2, 4, 13, 16, 24, 28, 'eye')
    cube(body, -7, 7, 18, 25, 14, 15, 'glass')          # wind screen
    cube(body, -7, 7, 25, 26, 13, 15, 'metal')
    for f in (6, -7):
        cube(body, -4, 4, 11, 12, f - 3, f + 3, 'seat')
        cube(body, -4, 4, 12, 20, f - 5, f - 3, 'seat')
    cube(body, -8, 8, 9, 26, -23, -13, 'hull')          # wing root thorax
    cube(body, -5, 5, 26, 28, -22, -14, 'engine')
    cube(body, -9, -8, 13, 19, -22, -15, 'engine')
    cube(body, 8, 9, 13, 19, -22, -15, 'engine')
    cube(body, -6, 6, 11, 23, -33, -23, 'accent')       # segmented abdomen
    cube(body, -5, 5, 12, 22, -41, -33, 'hull')
    cube(body, -4, 4, 13, 21, -48, -41, 'accent')
    cube(body, -2, 2, 15, 19, -55, -48, 'hull')
    tail = m.bone('tail', (0, 17, -54))
    cube(tail, 0, 0, 17, 31, -66, -52, 'fin')
    cube(tail, -12, 12, 17, 17, -66, -52, 'fan')
    for name, side, f in (('leg_fr', 1, 12), ('leg_fl', -1, 12), ('leg_rr', 1, -18), ('leg_rl', -1, -18)):
        leg = m.bone(name, (side * 8, 11, f))
        a, b = sorted((side * 8, side * 14))
        cube(leg, a, b, 9, 11, f - 1, f + 1, 'metal')
        a, b = sorted((side * 12, side * 14))
        cube(leg, a, b, 1, 9, f - 1, f + 1, 'metal')
        cube(leg, a, b, 0, 1, f - 4, f + 4, 'dark')     # skid
    for name, side, (r, u, f), inner, outer, chord in WINGS:
        w = m.bone(name, (r, u, f))
        a, b = sorted((r, r + side * inner))
        cube(w, a, b, u - 1, u + 1, f - 1, f + 1, 'metal')
        mat = 'wing_r' if side > 0 else 'wing_l'
        cube(w, a, b, u, u, f - chord, f, mat)
        joint = r + side * inner
        tip = m.bone(name + '_tip', (joint, u, f), parent=name)
        cube(tip, joint - 2, joint + 2, u - 2, u + 2, f - 2, f + 2, 'engine')   # hinge
        a, b = sorted((joint, joint + side * outer))
        cube(tip, a, b, u, u + 1, f - 1, f, 'metal')
        cube(tip, a, b, u, u, f - chord + 1, f, 'tip_r' if side > 0 else 'tip_l')
    return m


def pose(name, flying, phase=0.0):
    """Wing and leg rotations, identical to VehicleRenderer.java."""
    rots = {}
    if name != 'ornithopter':
        return rots
    for wing, side, *_ in WINGS:
        rear = wing.startswith('wing_r')
        if flying:
            p = phase + (1.6 if rear else 0.0)
            rots[wing] = (0.0, side * (0.12 if not rear else 0.38), side * (0.12 + 0.42 * math.sin(p)))
            rots[wing + '_tip'] = (0.0, side * 0.08, side * 0.32 * math.sin(p - 0.9))
        else:
            rots[wing] = (0.0, side * (1.22 if not rear else 1.38), side * (0.20 if not rear else 0.06))
            rots[wing + '_tip'] = (0.0, side * 0.12, side * -0.04)
    return rots


def pair(b, r, u, f, mat):
    """The same cube on both sides; r is given for the right side."""
    cube(b, r[0], r[1], u[0], u[1], f[0], f[1], mat)
    cube(b, -r[1], -r[0], u[0], u[1], f[0], f[1], mat)


def groundcar():
    """Closed six wheel car, four seats. Seat cushions end at u 9: see VehicleKind.GROUNDCAR."""
    m = Model()
    body = m.bone('body')

    def box(r, u, f, mat):
        cube(body, r[0], r[1], u[0], u[1], f[0], f[1], mat)

    box((-11, 11), (5, 7), (-22, 17), 'dark')                       # floor pan
    pair(body, (12, 14), (10, 19), (-21, 14), 'hull')               # flanks, above the wheels
    pair(body, (14, 15), (10, 12), (-21, 14), 'accent')
    pair(body, (12, 15), (19, 21), (-21, 14), 'accent')             # belt line
    box((-12, 12), (9, 21), (14, 17), 'hull')                       # front wall
    box((-11, 11), (8, 20), (17, 21), 'hull')                       # stepped prow
    box((-8, 8), (9, 18), (21, 24), 'hull')
    box((-5, 5), (9, 15), (24, 27), 'hull')
    box((-6, 6), (18, 19), (21, 22), 'accent')
    pair(body, (8, 11), (13, 16), (21, 22), 'lamp')
    box((-12, 12), (7, 20), (-22, -19), 'hull')                     # tail and small trunk
    box((-9, 9), (20, 22), (-22, -19), 'accent')
    pair(body, (7, 10), (12, 15), (-23, -22), 'lamp')
    box((-7, 7), (9, 17), (-23, -22), 'engine')
    for f in (3, -11):                                              # two rows of two seats
        pair(body, (2, 9), (7, 9), (f - 1, f + 5), 'seat')
        pair(body, (2, 9), (9, 20), (f - 3, f - 1), 'seat')
    box((-8, -3), (18, 19), (10, 11), 'dark')                       # steering wheel
    box((-6, -5), (13, 18), (11, 12), 'metal')
    box((-10, 10), (21, 31), (15, 16), 'glass')                     # windscreen
    pair(body, (12, 13), (21, 31), (-18, 12), 'glass')              # side windows
    box((-10, 10), (22, 30), (-21, -20), 'glass')                   # rear window
    pair(body, (10, 13), (19, 31), (14, 17), 'accent')              # pillars
    pair(body, (12, 14), (21, 31), (-4, -2), 'accent')
    pair(body, (10, 13), (19, 31), (-22, -18), 'accent')
    box((-13, 13), (31, 33), (-22, 17), 'hull')                     # roof
    box((-9, 9), (33, 34), (-18, 12), 'accent')
    for f, name in ((-15, 'rear'), (1, 'mid'), (15, 'front')):
        wheel(m, 'wheel_%s_left' % name, None, -13, 5, f, 4, 5)
        wheel(m, 'wheel_%s_right' % name, None, 13, 5, f, 4, 5)
    return m


def royal_cart():
    """The Royal Cart of the story: an open bed on suspensor blocks, a ribbed screen behind it. Always empty."""
    m = Model()
    body = m.bone('body')

    def box(r, u, f, mat):
        cube(body, r[0], r[1], u[0], u[1], f[0], f[1], mat)

    for f in (-18, -1, 16):
        pair(body, (6, 13), (4, 6), (f - 5, f + 5), 'dark')
        pair(body, (7, 12), (2, 4), (f - 3, f + 3), 'glow')         # nothing touches the ground
    box((-12, 12), (6, 8), (-24, 22), 'hull')
    box((-16, 16), (8, 11), (-24, 20), 'hull')
    box((-17, 17), (9, 10), (-24, 18), 'accent')
    box((-13, 13), (7, 10), (20, 25), 'hull')                       # prow
    box((-8, 8), (8, 10), (25, 28), 'hull')
    box((-4, 4), (8, 9), (28, 30), 'accent')
    box((-8, 8), (11, 13), (-12, 14), 'seat')                       # the empty bed
    box((-8, 8), (13, 18), (-15, -12), 'seat')
    pair(body, (9, 12), (11, 16), (-14, 14), 'hull')
    pair(body, (9, 12), (16, 17), (-14, 14), 'accent')
    pair(body, (9, 12), (11, 13), (14, 19), 'hull')
    for r, f, h in ((0, -22, 38), (5, -21, 36), (9, -19, 32), (13, -16, 26)):   # fan shaped screen
        for side in ((1,) if r == 0 else (-1, 1)):
            box((side * r - 2, side * r + 2), (11, h), (f, f + 2), 'hull')
            box((side * r - 1, side * r + 1), (h, h + 2), (f, f + 2), 'accent')
    box((-7, 7), (11, 30), (-20, -19), 'dark')
    box((-2, 2), (11, 15), (17, 19), 'dark')                        # steering desk
    box((-5, 5), (15, 17), (16, 20), 'accent')
    return m


# Suspensor sled, our own shape: an open almond hull for a squad. (f, half width) from stern to prow.
SLED_OUTLINE = [(-39, 5), (-37, 10), (-32, 14), (-24, 17), (-14, 19), (-6, 19.5), (6, 19.5), (15, 17),
                (23, 14), (30, 10.5), (36, 7), (41, 4), (45, 1.5)]
# Sheer line: (f, top of the bulwark). The deck is at 20: high at the stern, low at the prow.
SLED_SHEER = [(-39, 33), (-32, 32), (-24, 30), (-14, 29), (-6, 28), (6, 28), (15, 27), (23, 25),
              (30, 24), (36, 23), (41, 22), (45, 22)]
SLED_DOOR = 6          # the way in: no bulwark between f -6 and 6


def lerp_at(table, f):
    for (f0, a), (f1, b) in zip(table, table[1:]):
        if f0 <= f <= f1:
            return a + (b - a) * (f - f0) / (f1 - f0)
    return table[0][1] if f < table[0][0] else table[-1][1]


def suspensor_sled():
    """Seven standing places, nothing touches the ground. The deck ends at u 20: see VehicleKind.SUSPSLED."""
    m = Model()
    body = m.bone('body')
    count = [0]

    def box(r, u, f, mat, bone=None):
        cube(bone or body, r[0], r[1], u[0], u[1], f[0], f[1], mat)

    def strip(p0, p1, u0, u1, thick, mat, inset=0.0, side=1, top0=None, top1=None):
        """A thin board along the outline from p0 to p1 (r, f), turned to follow it, pushed inward by inset."""
        (r0, f0), (r1, f1) = p0, p1
        length = math.hypot(r1 - r0, f1 - f0)
        yaw = math.atan2(side * (r1 - r0), f1 - f0)
        pitch = 0.0 if top0 is None else -math.atan2(top1 - top0, length)
        mid_r, mid_f = side * ((r0 + r1) / 2), (f0 + f1) / 2
        nr, nf = math.cos(yaw) * -side, math.sin(yaw) * side          # inward normal
        cr, cf = mid_r + nr * (inset + thick / 2), mid_f + nf * (inset + thick / 2)
        count[0] += 1
        b = m.bone('strip_%d' % count[0], (round(cr, 2), (u0 + u1) / 2, round(cf, 2)),
                   (round(pitch, 4), round(yaw, 4), 0.0))
        n = int(math.ceil(length)) + 1
        cube(b, round(cr - thick / 2, 2), round(cr - thick / 2, 2) + thick, u0, u1,
             round(cf - n / 2, 2), round(cf - n / 2, 2) + n, mat)

    pts = [(w, f) for f, w in SLED_OUTLINE]
    for side in (1, -1):
        for p0, p1 in zip(pts, pts[1:]):
            strip(p0, p1, 17, 20, 2, 'bronze', 0, side)                  # hull, upper strake
            strip(p0, p1, 16, 17, 1, 'glow', 0.6, side)                # line of light under the rim
            strip(p0, p1, 14, 16, 2, 'bronze', 2, side)                  # recessed joint
            strip(p0, p1, 12, 14, 2, 'dark', 4, side)                  # turn of the belly
            strip(p0, p1, 19, 21, 1, 'accent', -0.5, side)             # rim joint
        # bulwarks: full panels and a thin gold handrail, open amidships
        cuts = sorted(set([f for f, _ in SLED_OUTLINE] + [-SLED_DOOR, SLED_DOOR]))
        for f0, f1 in zip(cuts, cuts[1:]):
            if f0 >= -SLED_DOOR and f1 <= SLED_DOOR or f1 > 41:
                continue
            a, b_ = (lerp_at(SLED_OUTLINE, f0), f0), (lerp_at(SLED_OUTLINE, f1), f1)
            h0, h1 = lerp_at(SLED_SHEER, f0), lerp_at(SLED_SHEER, f1)
            low = int(math.floor(min(h0, h1)))
            strip(a, b_, 21, low, 2, 'bronze', 0.5, side)
            strip(a, b_, low - 1, low + 1, 2, 'bronze', 0.5, side, h0, h1)
            if -32 <= f0 and f1 <= 30:
                strip(a, b_, 23, 24, 1, 'blue', 0, side)               # one discreet band
            strip(a, b_, low + 1, low + 2, 1, 'gold', 0.8, side, h0, h1)
        for f in (-SLED_DOOR, SLED_DOOR):                              # rounded ends of the way in
            w = lerp_at(SLED_OUTLINE, f)
            top = int(lerp_at(SLED_SHEER, f))
            box(*(((side * w - 3, side * w) if side > 0 else (side * w, side * w + 3)),
                  (20, top), (f - 1, f + 1), 'accent'))
        for f in (-28, -15, 14, 24):                                   # joints of the panels
            w = lerp_at(SLED_OUTLINE, f) - 0.2
            box((side * w - 0.6, side * w + 0.6), (21, int(lerp_at(SLED_SHEER, f)) - 1), (f, f + 1), 'dark')
        # hawk mark: spread wings, tips raised
        w = lerp_at(SLED_OUTLINE, -20)
        for u0, u1, f0, f1 in ((22, 26, -21, -19), (26, 27, -20, -18), (24, 25, -23, -17), (25, 26, -25, -22),
                               (25, 26, -18, -15), (26, 27, -26, -24), (26, 27, -16, -14)):
            box((side * w - 0.7, side * w + 0.7), (u0, u1), (f0, f1), 'gold')

    # stern: one curved backrest, the outline carried across
    stern = [(-5, -39), (-2, -40), (2, -40), (5, -39)]
    for p0, p1 in zip(stern, stern[1:]):
        for u0, u1, mat, inset in ((12, 14, 'dark', 3), (14, 16, 'bronze', 1), (16, 17, 'glow', 0.4),
                                   (17, 21, 'bronze', 0), (21, 33, 'bronze', 0.3), (33, 35, 'accent', 0),
                                   (35, 36, 'gold', 0.3)):
            (r0, f0), (r1, f1) = p0, p1
            length, turn = math.hypot(r1 - r0, f1 - f0), math.atan2(f1 - f0, r1 - r0)
            cr, cf = (r0 + r1) / 2, (f0 + f1) / 2 + inset + 1
            count[0] += 1
            b = m.bone('strip_%d' % count[0], (cr, (u0 + u1) / 2, cf), (0.0, round(-turn, 4), 0.0))
            n = int(math.ceil(length)) + 1
            cube(b, cr - n / 2, cr + n / 2, u0, u1, cf - 1, cf + 1, mat)
    box((-4, 4), (25, 30), (-38, -37), 'blue')                         # mark at the back of the rest

    # floors: stepped slices that stay inside the boards
    cuts = [-39, -37, -32, -24, -14, -6, 6, 15, 23, 30, 36, 41]
    for f0, f1 in zip(cuts, cuts[1:]):
        w = int(min(lerp_at(SLED_OUTLINE, f0), lerp_at(SLED_OUTLINE, f1)))
        box((-w, w), (18, 20), (f0, f1), 'deck')                       # deck plates
        if w > 3:
            box((-w + 2, w - 2), (14, 18), (f0, f1), 'bronze')
        if w > 5:
            box((-w + 4, w - 4), (12, 14), (f0, f1), 'dark')
    for f in (-32, -23, -14, -5, 4, 13, 22):
        w = int(lerp_at(SLED_OUTLINE, f)) - 3
        box((-w, w), (20, 20.2), (f, f + 2), 'seat')                   # walnut tread strips
    box((-3, 3), (10, 12), (-30, 28), 'engine')                        # keel duct
    for f in (-16, 0, 16):
        box((-9, 9), (11, 12), (f - 1, f + 1), 'metal')                # ribs under the belly

    # four round suspensor discs, proud of the belly so their light shows from the sides
    for side in (1, -1):
        for f, r in ((-22, 13), (18, 11)):
            x = side * r
            for hw, hf, u0, u1, mat in ((5, 3, 10, 14, 'dark'), (4, 5, 10.2, 13.8, 'dark'), (3, 6, 10.4, 13.6, 'dark'),
                                        (6, 3, 9, 10, 'glow'), (5, 5, 9.1, 9.9, 'glow'), (3, 6, 9.2, 9.8, 'glow'),
                                        (3, 3, 8, 9, 'glow')):
                box((x - hw, x + hw), (u0, u1), (f - hf, f + hf), mat)

    # prow: a low sloped desk grown out of the hull
    box((-8, 8), (20, 25), (29, 33), 'bronze')
    box((-5, 5), (20, 23), (33, 36), 'bronze')
    desk = m.bone('desk', (0, 26, 29), (0.45, 0.0, 0.0))
    box((-8, 8), (25, 27), (26, 33), 'accent', desk)
    box((-6, 6), (27, 27.4), (27, 32), 'screen', desk)
    for r in (-4, 3):
        box((r, r + 1), (27, 30), (26, 27), 'metal', desk)
    box((-2, 2), (20, 22), (41, 45), 'accent')                         # tip of the prow
    box((-1, 1), (18, 19), (44.6, 45.4), 'lamp')
    return m


def suspensor_scarab():
    m = Model()
    scarab.build(m, cube)
    return m


MODELS = {'sandbike': sandbike, 'buggy': buggy, 'ornithopter': ornithopter,
          'groundcar': groundcar, 'royal_cart': royal_cart,
          'suspensor_sled': suspensor_sled, 'suspensor_scarab': suspensor_scarab}
