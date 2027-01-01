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


def wheel(m, name, parent, r, u, f, width, radius, hub='metal'):
    """Rounded voxel wheel spinning around its own axle."""
    w = m.bone(name, (r, u, f), parent=parent)
    h = width / 2
    cut = min(4, round(radius * 0.58))      # the corners of an octagon
    # three slices give a stepped, round-looking tyre
    cube(w, r - h, r + h, u - radius, u + radius, f - radius + cut, f + radius - cut, 'tire')
    cube(w, r - h + 0.2, r + h - 0.2, u - radius + cut / 2, u + radius - cut / 2, f - radius + cut / 2, f + radius - cut / 2, 'tire')
    cube(w, r - h + 0.4, r + h - 0.4, u - radius + cut, u + radius - cut, f - radius, f + radius, 'tire')
    cube(w, r - h - 1, r - h + 1, u - 2, u + 2, f - 2, f + 2, hub)
    cube(w, r + h - 1, r + h + 1, u - 2, u + 2, f - 2, f + 2, hub)


def panel(m, p0, p1, width, thick, mat, across=(1, 0, 0), parent=None):
    """A slanted plate from p0 to p1 (the middles of its two ends), `width` wide along `across`.

    The only way to a surface that is not square to the axes: a bone of its own, turned once and for
    all. It never moves, so panes may use it too. Rotation split as Rz*Ry*Rx, like ModelPart.
    """
    sub = lambda a, b: [x - y for x, y in zip(a, b)]
    dot = lambda a, b: sum(x * y for x, y in zip(a, b))
    unit = lambda a: [x / math.sqrt(dot(a, a)) for x in a]
    length = math.sqrt(dot(sub(p1, p0), sub(p1, p0)))
    f = unit(sub(p1, p0))
    r = unit([a - dot(across, f) * b for a, b in zip(across, f)])
    u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]]
    rot = (math.atan2(u[2], f[2]), -math.asin(max(-1, min(1, r[2]))), math.atan2(r[1], r[0]))
    if abs(r[2]) > 0.9999:                  # width straight along f: the split above has no single answer there
        rot = (math.atan2(-u[0] * r[2], u[1]), -math.copysign(math.pi / 2, r[2]), 0)
    c = [(a + b) / 2 for a, b in zip(p0, p1)]
    b = m.bone('slab_%d' % sum(x['name'].startswith('slab_') for x in m.bones), [round(x, 3) for x in c],
               [round(x, 4) for x in rot], parent)
    cube(b, c[0] - width / 2, c[0] + width / 2, c[1] - thick / 2, c[1] + thick / 2,
         c[2] - length / 2, c[2] + length / 2, mat)
    return b


def mirror(m, p0, p1, width, thick, mat, across=(1, 0, 0), parent=None):
    """The same slanted plate on both sides; `parent` is a pair (right, left)."""
    flip = lambda p: (-p[0], p[1], p[2])
    right, left = parent or (None, None)
    panel(m, p0, p1, width, thick, mat, across, right)
    panel(m, flip(p0), flip(p1), width, thick, mat, (across[0], -across[1], -across[2]), left)


def sandbike():
    """Three running units (two spread at the front on arms, a wide one behind), an angular hull, a smoked
    windscreen. Saddle top at u 13: see VehicleKind.SANDBIKE."""
    m = Model()
    body = m.bone('body')

    def box(r, u, f, mat):
        cube(body, r[0], r[1], u[0], u[1], f[0], f[1], mat)

    # rear unit: a track round two rollers, under side plates
    for f, name in ((-9.5, 'wheel_rear_a'), (-22.5, 'wheel_rear_b')):
        wheel(m, name, None, 0, 6, f, 8, 6)
    box((-3.7, 3.7), (0.2, 1.8), (-22, -10), 'tire')
    box((-3.7, 3.7), (10.2, 11.8), (-22, -10), 'tire')
    pair(body, (4.8, 6.3), (5, 12), (-21, -10), 'hull')
    mirror(m, (5.6, 9.6, -20.5), (5.6, 7.4, -29), 4.5, 1.4, 'hull', (0, 1, 0))
    mirror(m, (5.6, 8.6, -10.5), (5.6, 6.6, -4), 4.5, 1.4, 'hull', (0, 1, 0))
    pair(body, (6, 7), (6.5, 8), (-20, -11), 'metal')
    panel(m, (0, 13.2, -10), (0, 14.2, -25), 11, 2, 'hull')             # deck and tail
    panel(m, (0, 14, -24.5), (0, 8.5, -30), 10, 1.6, 'accent')
    mirror(m, (5, 14, -14), (4.6, 24.5, -25), 1.4, 2.4, 'hull')         # hoop behind the rider
    panel(m, (-5.3, 24.4, -25), (5.3, 24.4, -25), 2.2, 1.6, 'hull', (0, 0.72, -0.69))
    mirror(m, (2.9, 12.3, -26.9), (2.9, 11, -28.3), 2.6, 1.2, 'lamp')
    box((-4.6, 4.6), (11.9, 13.4), (-25, -9), 'dark')
    box((-3.4, 3.4), (1.8, 10.2), (-18.5, -13.5), 'dark')               # no daylight between the rollers

    # hull in one piece: spine, saddle, flanks that close into a sloping nose
    box((-3.5, 3.5), (4, 9), (-5, 14), 'engine')
    box((-5, 5), (7.5, 12), (-5, 9), 'hull')
    box((-3.5, 3.5), (11.5, 13), (-9, 4), 'seat')
    panel(m, (0, 13, -8), (0, 17.5, -13), 7, 2, 'seat')
    mirror(m, (5.6, 10.5, 2), (5.2, 13, 13), 8, 1.6, 'hull', (0, 1, 0.1))
    mirror(m, (5.1, 12.5, 12), (1.8, 8.8, 27), 7, 1.6, 'hull', (0.25, 1, 0))
    panel(m, (0, 17, 9), (0, 11, 27.5), 5, 1.6, 'accent')               # bonnet
    mirror(m, (3.6, 16, 9.5), (1.9, 10.8, 26.5), 3.6, 1.4, 'hull', (1, -0.75, 0))
    panel(m, (0, 5, 12), (0, 8.4, 26.5), 4, 2, 'dark')
    box((-3, 3), (11, 17), (6, 10), 'dark')                             # dashboard
    pair(body, (0.7, 2.7), (9.4, 11.2), (26.6, 27.9), 'lamp')
    # raked windscreen of three panes, on a thin frame
    panel(m, (0, 15.6, 15), (0, 27, 7.5), 7, 1, 'smoke')
    mirror(m, (4.9, 15.6, 13.9), (4.8, 25.6, 7.2), 3.4, 1, 'smoke', (1, 0, -0.9))
    panel(m, (-4, 15.8, 15.2), (4, 15.8, 15.2), 1.4, 1, 'metal', (0, 0.8, -0.6))
    # handlebar
    box((-8, 8), (17, 18), (6.5, 7.5), 'metal')
    mirror(m, (7, 17.5, 7.2), (10.5, 17.2, 4.8), 1.8, 1.8, 'seat')
    pair(body, (5, 9), (6, 7), (3, 6), 'metal')                         # foot pegs

    # front units: arm, then a track under its fender, all turning on the arm's end
    steer = [m.bone('steer_right', (11, 8, 17)), m.bone('steer_left', (-11, 8, 17))]
    names = [b['name'] for b in steer]
    mirror(m, (4, 8.5, 10), (11.5, 8, 17), 3.4, 3, 'metal')
    mirror(m, (4, 12, 11), (11, 11, 17), 2, 1.6, 'dark')
    for side, b in ((1, steer[0]), (-1, steer[1])):
        wheel(m, b['name'].replace('steer', 'wheel_front'), b['name'], side * 14.5, 7, 19, 5, 7)
        wheel(m, b['name'].replace('steer', 'wheel_idler'), b['name'], side * 14.5, 4, 8, 5, 4)

        def sided(r, u, f, mat):
            r0, r1 = sorted((side * r[0], side * r[1]))
            cube(b, r0, r1, u[0], u[1], f[0], f[1], mat)

        sided((10, 12.4), (6, 12), (15.5, 18.5), 'metal')               # king pin
        sided((12.3, 16.7), (0.2, 1.8), (8, 19), 'tire')
        sided((12.7, 16.3), (1.8, 9), (10.5, 14), 'dark')
        sided((17.1, 18.1), (4, 10), (9, 17), 'hull')                   # outer plate
    mirror(m, (14.5, 7.4, 6.5), (14.5, 13.2, 16), 4.4, 1.6, 'tire', parent=names)
    mirror(m, (14.7, 11.5, 7), (14.7, 15.4, 17), 6.6, 1.2, 'hull', parent=names)
    mirror(m, (14.7, 15.4, 16.8), (14.7, 12.8, 27), 6.6, 1.2, 'hull', parent=names)
    mirror(m, (17.6, 7.5, 16.5), (17.6, 9.8, 25), 4.5, 1, 'hull', (0, 1, 0), names)
    # Kits: a bone each, shown only once fitted (VehicleRenderer).
    bag, tank, engine = m.bone('kit_bag'), m.bone('kit_tank'), m.bone('kit_engine')
    # storage: an angular chest inside the hoop, over the rear unit
    cube(bag, -4, 4, 14, 21, -25, -15, 'hull')
    cube(bag, -3, 3, 21, 22.5, -24, -16, 'accent')
    for side in (-1, 1):
        a, b = sorted((side * 1.5, side * 2.5))
        cube(bag, a, b, 15, 22.8, -25.5, -14.6, 'metal')
        a, b = sorted((side * 5.9, side * 9.5))
        cube(bag, a, b, 11, 17, -24, -14, 'hull')                       # and a pannier on each side
        cube(bag, a, b + 0.3 if side > 0 else b, 17, 18, -23, -15, 'accent')
        a, b = sorted((side * 6.4, side * 10.1))
        cube(tank, a, b, 7.5, 11.5, -3.5, 8.5, 'metal')                 # long cans under the knees
        for f in (-1, 5):
            cube(tank, a, b + 0.3 if side > 0 else b, 7.3, 11.8, f, f + 1, 'accent')
        a, b = sorted((side * 7.5, side * 9))
        cube(tank, a, b, 11.5, 13, 6.5, 8, 'dark')
        a, b = sorted((side * 0.8, side * 4.6))
        cube(engine, a, b, 9.5, 13.5, -35, -26, 'engine')               # two nozzles out of the tail
        a, b = sorted((side * 0.4, side * 5))
        cube(engine, a, b, 9, 14, -36, -34.5, 'accent')
        cube(engine, a + 0.9, b - 0.9, 10, 13, -36.8, -35.8, 'eye')
    cube(engine, -5, 5, 10, 12.5, -29.5, -27, 'dark')
    return m


def track(m, name, side, r, f0, f1, apex, parent=None):
    """A running unit of the buggy: a triangle of tread round three rollers, closed outside by an armoured plate."""
    b = m.bone('track_%s_%s' % (name, 'right' if side > 0 else 'left'), (side * r, 0, apex), parent=parent)
    lr = 'right' if side > 0 else 'left'

    def sided(r0, r1, u0, u1, f2, f3, mat):
        a, z = sorted((side * r0, side * r1))
        cube(b, a, z, u0, u1, f2, f3, mat)

    def slab(p0, p1, width, thick, mat, across=(1, 0, 0)):
        panel(m, (side * p0[0], p0[1], p0[2]), (side * p1[0], p1[1], p1[2]), width, thick, mat,
              (across[0], side * across[1], side * across[2]), b['name'])

    for f, radius, u, tag in ((f0 + 4, 4, 4, 'rear'), (f1 - 4, 4, 4, 'nose'), (apex, 3, 11.4, '')):
        wheel(m, 'wheel_%s_%s' % (name, lr) if not tag else 'wheel_%s_%s_%s' % (name, tag, lr), parent or b['name'],
              side * r, u, f, 8.4, radius)
    # the tread: two long slopes, a flat crown and a flat foot
    low, high = 7, 13.7
    for a, z in ((f0 + 2, apex - 2.6), (f1 - 2, apex + 2.6)):
        slab((r, low - 0.6, a), (r, high - 0.3, z), 9, 2, 'tire')
        for k in range(5):                                          # grousers
            t = (k + 0.5) / 5
            f, u, s = a + (z - a) * t, low + (high - low) * t - 0.1, 1 if z > a else -1
            slab((r, u, f - 1), (r, u + s * 2 * (high - low) / (z - a), f + 1), 9.6, 2.6, 'lug')
    sided(r - 4.5, r + 4.5, 0.3, 2.3, f0 + 4, f1 - 4, 'tire')
    for k in range(int((f1 - f0 - 8) // 4) + 1):
        sided(r - 4.8, r + 4.8, 0, 2, f0 + 4 + k * 4 - 0.9, f0 + 4 + k * 4 + 0.9, 'lug')
    sided(r - 4.5, r + 4.5, 12.6, 14.4, apex - 3, apex + 3, 'tire')
    # no daylight inside the triangle
    sided(r - 3, r + 3, 2, 7, f0 + 4, f1 - 4, 'iron')
    sided(r - 3, r + 3, 7, 11, apex - (apex - f0) * 0.45, apex + (f1 - apex) * 0.45, 'iron')
    # armoured plate, a low triangle with a cut top, and its badge
    o = r + 5.2
    sided(o - 1.2, o, 2.4, 6.2, f0 + 5, f1 - 5, 'plate')
    for a, z in ((f0 + 4.6, apex - 3), (f1 - 4.6, apex + 3)):
        slab((o - 0.5, 5.2, a), (o - 0.5, 10.6, z), 4.6, 1.2, 'plate', (0, 1, 0))
    sided(o - 1, o + 0.2, 5.6, 12, apex - 5, apex + 5, 'plate')
    sided(o, o + 0.5, 10, 11.2, apex - 2, apex + 1, 'pale')
    # mudguard held over the slope that leads
    e = f1 if name == 'front' else f0
    s = 1 if e > apex else -1
    slab((r, 15.2, apex + s * 2), (r, 12.4, apex + s * 8.5), 6, 1.2, 'plate')
    sided(r - 2, r + 2, 13, 15, apex + s * 2, apex + s * 3.5, 'iron')
    return b


def buggy():
    """Buggy of House Atreides: a long faceted nose, a narrow glazed cabin, an open cage under a gun ring, a tail block,
    all carried above four triangular tracks. Cushions at u 17: see VehicleKind.BUGGY."""
    m = Model()
    gear = m.bone('gear')
    steer = [m.bone('steer_right', (23, 7, 23)), m.bone('steer_left', (-23, 7, 23))]
    for side, b in ((1, steer[0]), (-1, steer[1])):
        track(m, 'front', side, 23, 7, 42, 22, b['name'])
        track(m, 'rear', side, 23, -37, -7, -22)
    # spine, joint drums and the arms that come down to the tracks
    cube(gear, -8, 8, 13, 17, -33, 32, 'iron')
    for f, d in ((22, 3.5), (-22, -5)):
        for half, h in ((2, 4.4), (3.3, 3.4), (4.4, 1.9)):
            pair(gear, (8, 16.6 - half / 10), (12.6 - h, 12.6 + h), (d - half, d + half), 'metal')
        pair(gear, (16, 17.2), (11.9, 13.3), (d - 2.6, d + 2.6), 'iron')
        pair(gear, (16, 17.3), (10, 15.2), (d - 0.7, d + 0.7), 'iron')
        s = 1 if f > 0 else -1
        mirror(m, (12.5, 12.5, d + s * 2), (15.5, 7.6, f), 5, 4.4, 'coat', (0.3, 1, 0))
        mirror(m, (9, 14, f - s * 5), (15.5, 9, f), 2.4, 2.4, 'metal')
        pair(gear, (13.4, 19.4), (5, 9.4), (f - 2.4, f + 2.4), 'iron')
    body = m.bone('body')

    def box(r, u, f, mat):
        cube(body, r[0], r[1], u[0], u[1], f[0], f[1], mat)

    box((-15, 15), (15.2, 17), (-32, 36), 'iron')                       # belly
    box((-14.5, 14.5), (16.4, 17.4), (-15, 17), 'dark')                 # floor
    # nose: one slope from the roof to a blunt tip, flanks leaning in above the belt
    mirror(m, (17.6, 21.8, 0), (17.2, 20.4, 39), 7.8, 1.4, 'coat', (0, 1, 0))
    mirror(m, (17.2, 27.6, 0), (16.6, 22.6, 38.8), 4.8, 1.3, 'coat', (-0.3, 1, 0))
    mirror(m, (16.4, 30.2, 12), (16.5, 25.8, 29), 4.2, 1.3, 'coat', (-0.36, 1, 0))
    mirror(m, (15.2, 33.4, 12.6), (16.2, 24.5, 37.6), 4.6, 1.3, 'coat', (-0.42, 1, 0))
    mirror(m, (14.1, 36.1, 12.8), (15.3, 28, 29.6), 3.4, 1.2, 'coat', (-0.42, 1, 0))       # no daylight under the slope
    mirror(m, (17.8, 25.7, 0), (17.3, 23.2, 39.4), 1.3, 1.2, 'trim', (0, 1, 0))      # the crease along the belt
    panel(m, (0, 28.2, 30.9), (0, 23.9, 39.6), 31, 1.4, 'coat')
    panel(m, (0, 28.1, 32.6), (0, 25.1, 38.4), 13, 1.2, 'coat')
    box((-16.6, 16.6), (18.2, 24), (38.2, 39.6), 'coat')
    box((-8, 8), (21.4, 22.6), (39.4, 40.2), 'iron')                    # intake slit under the brow
    pair(body, (11, 14.6), (20.4, 22), (39.4, 40), 'iron')
    for r in (2.2, 6.4):
        pair(body, (r, r + 2.6), (15, 20.6), (38, 40.4), 'iron')
    box((-2, 2), (14, 18.6), (37.6, 40.2), 'trim')
    pair(body, (12.4, 15), (15, 17.4), (37.4, 39), 'iron')
    pair(body, (13, 14.4), (15.6, 16.9), (38.8, 39.4), 'lamp')
    # cabin: roof, two slanted slits of glass, a small pane in each flank
    box((-13.8, 13.8), (37.8, 39.2), (-1, 13), 'coat')
    box((-6, 6), (39, 39.9), (1, 11.6), 'coat')
    mirror(m, (6.7, 37.8, 13.6), (6.7, 28.7, 31), 9.8, 1, 'glass')
    panel(m, (0, 38.5, 12.6), (0, 28.8, 31.4), 3.4, 1.5, 'coat')
    mirror(m, (12.9, 38.4, 12.6), (14.2, 28.8, 31.4), 3.8, 1.5, 'coat')
    panel(m, (0, 38.4, 13), (0, 37.5, 14.7), 28, 1.5, 'coat')
    for u0, u1, f0, f1 in ((27.2, 33, 1, 13), (36.4, 38.4, 1, 13), (33, 36.4, 1, 3.4), (33, 36.4, 11.4, 13)):
        u = (u0 + u1) / 2
        mirror(m, (17.3 - (u - 28) * 0.34, u, f0), (17.3 - (u - 28) * 0.34, u, f1), u1 - u0 + 0.3, 1.3, 'coat', (-0.34, 1, 0))
    mirror(m, (17.3 - 6.7 * 0.34, 34.7, 3.4), (17.3 - 6.7 * 0.34, 34.7, 11.4), 3.5, 1, 'glass', (-0.34, 1, 0))
    # the pillar behind the cabin stands proud of the nose
    mirror(m, (18.1, 18, -1), (18.3, 28.4, -1), 5.6, 1.6, 'coat', (0, 0, 1))
    mirror(m, (18.2, 28, -1), (14.4, 39, -1), 5.6, 1.6, 'coat', (0, 0, 1))
    mirror(m, (17.5, 31.4, -1), (16.3, 35.2, -1), 2.2, 1.4, 'iron', (0, 0, 1))
    for r0, r1, f in ((-9.8, -1.6, 7), (1.6, 9.8, 7), (-9.8, -1.6, -8), (1.6, 9.8, -8)):
        box((r0, r1), (15.6, 17), (f - 3, f + 4.5), 'seat')
        box((r0 + 0.3, r1 - 0.3), (17, 27), (f - 4.2, f - 2.3), 'seat')
    box((-8.4, -2.6), (26, 27), (16.6, 17.6), 'iron')                   # wheel and dashboard
    box((-6, -5), (21, 26), (17, 18), 'metal')
    box((-14, 14), (22, 26.6), (18.4, 22), 'iron')
    # open middle: low sill, tubes, ring for a gun
    pair(body, (16, 17.6), (17, 21.4), (-15, -3.6), 'coat')
    pair(body, (15.8, 18), (21.2, 22.4), (-15, -3.6), 'trim')
    for f in (-14.4, -3.4):
        mirror(m, (17, 22, f), (14.6, 40.3, f), 1.4, 1.4, 'metal', (0, 0, 1))
    mirror(m, (16.8, 22.6, -12.8), (16.3, 28.4, -7), 1.2, 1.2, 'metal', (0, 1, -1))
    pair(body, (16, 17.1), (27.8, 28.9), (-8, -3.4), 'metal')
    pair(body, (13.6, 15.2), (39.6, 41.2), (-30, 8), 'metal')
    for f in (-15, -2.4, 7):
        box((-14.2, 14.2), (39.7, 41), (f - 0.7, f + 0.7), 'metal')
    for f in (-15.2, -2):
        box((-3, 3), (40.6, 42.4), (f - 0.9, f + 0.9), 'trim')
    pair(body, (5.9, 7.7), (40.6, 42.4), (-11.4, -5.8), 'trim')
    mirror(m, (6.8, 41.5, -6), (2.7, 41.5, -2), 1.8, 1.7, 'trim', (1, 0, 1))
    mirror(m, (6.8, 41.5, -11.2), (2.7, 41.5, -15.2), 1.8, 1.7, 'trim', (1, 0, -1))
    pair(body, (7.6, 14), (40.3, 41.5), (-9.4, -7.8), 'metal')
    box((-2.4, 2.4), (42.2, 43.6), (-4, -1.4), 'iron')                  # empty gun mount
    pair(body, (1.4, 2.6), (43.4, 47), (-3.6, -2), 'iron')
    # tail block: hexagonal like the nose, its underside rising to the back
    mirror(m, (17.8, 26, -15.4), (16.8, 27.6, -38), 8.6, 1.4, 'coat', (0, 1, 0))
    mirror(m, (17.7, 19.8, -15.4), (17.2, 20, -29.5), 5, 1.4, 'coat', (0, 1, 0))
    mirror(m, (17.1, 21.6, -28.4), (16.7, 26.6, -38), 4.6, 1.3, 'coat', (0, 1, 0))
    mirror(m, (16, 34, -15.4), (15.2, 34.2, -38.2), 9.4, 1.4, 'coat', (-0.36, 1, 0))
    mirror(m, (18.1, 30, -15.4), (17.2, 30.6, -38), 1.3, 1.2, 'trim', (0, 1, 0))
    mirror(m, (18.5, 27.4, -20.6), (18, 28.2, -31.6), 11, 1, 'emblem', (0, 1, 0))                 # the hawk
    box((-15.4, 15.4), (17, 37.4), (-16.6, -15), 'iron')
    box((-15, 15), (17, 37), (-29, -16), 'iron')
    box((-14.6, 14.6), (25, 37), (-37, -29), 'iron')
    panel(m, (0, 17.4, -28), (0, 25.4, -37.4), 31, 1.4, 'iron')
    box((-13.6, 13.6), (36.6, 38.4), (-37, -16), 'coat')               # lid
    box((-9, 9), (38.2, 39.1), (-34.5, -18.5), 'coat')
    panel(m, (0, 38, -36.4), (0, 31.4, -39), 24, 1.4, 'coat')          # tailgate
    panel(m, (0, 31.6, -39), (0, 25, -37.2), 26, 1.4, 'coat')
    panel(m, (0, 36.6, -37.6), (0, 32.8, -39.1), 17, 1.4, 'pale')
    box((-3.4, 3.4), (30.4, 31.8), (-40.4, -39), 'iron')
    mirror(m, (15, 35.4, -38.4), (16.4, 29.6, -38.4), 1.8, 1, 'eye', (0, 0, 1))
    mirror(m, (13.3, 40.6, -29.5), (13.3, 39.8, -41), 2.2, 2, 'iron')   # rails running past the tail
    mirror(m, (12.6, 39, -39.8), (13.6, 25, -38.4), 1.3, 1.3, 'metal', (1, 0, 0))

    # Kits: a bone each, shown only once fitted (VehicleRenderer).
    bag = m.bone('kit_bag')                             # luggage lashed on the lid, between the rails
    cube(bag, -12, -0.6, 38.9, 45, -27, -18, 'seat')
    cube(bag, 0, 11.6, 38.9, 43.4, -26.4, -17.6, 'cloth')
    cube(bag, -11, 11, 38.9, 42.6, -36, -28.4, 'cloth')
    for f, r0, r1, u in ((-24.5, -12.3, -0.3, 45.3), (-20, -12.3, -0.3, 45.3), (-32, -11.3, 11.3, 42.9)):
        cube(bag, r0, r1, 38.8, u, f - 0.6, f + 0.6, 'iron')
    cube(bag, 5, 6.2, 38.8, 43.7, -26.7, -17.3, 'iron')
    tank = m.bone('kit_tank')
    for side in (-1, 1):
        a, b = sorted((side * 18.1, side * 22.3))
        cube(tank, a, b, 17.4, 24.6, -15, -4.4, 'trim')                 # a long can under each side opening
        for f in (-13, -7.4):
            cube(tank, a - 0.3, b + 0.3, 17.1, 24.9, f, f + 1.2, 'iron')
        a, b = sorted((side * 19.2, side * 21.2))
        cube(tank, a, b, 24.6, 26, -11, -9, 'metal')
    armor = m.bone('kit_armor')
    low = len(m.bones)
    mirror(m, (19.2, 23, 4.4), (18.9, 21.6, 35), 7.4, 1.6, 'plate', (0, 1, 0), ('kit_armor', 'kit_armor'))
    mirror(m, (19.3, 25, -17), (18.4, 26.4, -35), 7.4, 1.6, 'plate', (0, 1, 0), ('kit_armor', 'kit_armor'))
    mirror(m, (20.3, 27.2, -20.6), (19.8, 28, -31.6), 11, 1, 'emblem', (0, 1, 0), ('kit_armor', 'kit_armor'))
    panel(m, (-15, 21.6, 41.4), (15, 21.6, 41.4), 8, 1.8, 'plate', (0, 1, 0.18), 'kit_armor')
    for f in (9, 19, 29):
        pair(armor, (19.4, 20.8), (20.4, 24.4), (f - 0.8, f + 0.8), 'metal')
    for f in (-21, -31):
        pair(armor, (18.8, 20.6), (23.6, 27.6), (f - 0.8, f + 0.8), 'metal')
    for r in (2.6, 10.4):                                               # bars before the glass
        mirror(m, (r, 40, 12), (r, 29.2, 32.6), 1.3, 1.3, 'metal', (1, 0, 0), ('kit_armor', 'kit_armor'))
    for u in (34.8, 30.8):
        f = 13.6 + (37.8 - u) * 1.92
        cube(armor, -14, 14, u + 1, u + 2.2, f - 0.6, f + 0.6, 'metal')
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


CAR_STEPS = ((0, 9), (3.5, 4), (8, 0))      # blunt round ends: how much narrower, how far back from the tip


def ground_hull(lift=0, wheels=True):
    """The suspensor cars of Prophecy in square steps: scaled skirt, bronze lip, one band of smoked glass, ribbed shell.
    Every face is square to the axes. Cushions at u 6.5: see VehicleKind.GROUNDCAR."""
    m = Model()
    body = m.bone('body')

    def box(r, u, f, mat):
        cube(body, r[0], r[1], u[0] + lift, u[1] + lift, f[0], f[1], mat)

    def both(r, u, f, mat):
        pair(body, r, (u[0] + lift, u[1] + lift), f, mat)

    def end(u, width, tip, inner, mat):
        """One solid end, from `inner` to `tip`, in three steps."""
        way, last = (1 if tip > 0 else -1), inner
        for narrow, back in CAR_STEPS:
            f = tip - way * back
            if way * (f - last) >= 1:
                box((narrow - width, width - narrow), u, sorted((last, f)), mat)
                last = f

    def glasshouse(u, width, tip, inner, mat, post):
        """The same three steps at the front, but hollow: upright panes with a post on every corner."""
        last = inner
        for i, (narrow, back) in enumerate(CAR_STEPS):
            w, f = width - narrow, tip - back
            both((w - 1, w), u, (last, f - 1.2), mat)
            both((w - 1.2, w + 0.2), u, (f - 1.2, f + 0.2), post)
            if i < 2:
                both((width - CAR_STEPS[i + 1][0] - 1, w - 1.2), u, (f - 1, f), mat)
            else:
                both((0.6, w - 1.2), u, (f - 1, f), mat)
                box((-0.6, 0.6), u, (f - 1.2, f + 0.2), post)
            last = f - 1 if i == 2 else f + 0.2

    # skirt: dark scales, two steps, square arches for the wheels
    arches = ((-30.5, -15.5), (12.5, 27.5)) if wheels else ()
    spans = ((-15.5, 12.5),) if wheels else ((-30.5, 27.5),)
    for f in spans:
        both((14, 17), (7, 12.5), f, 'scales')
        both((13, 16), (3, 7), f, 'scales')
    for u, w, tip in (((3, 7), 16, 37), ((7, 12.5), 17, 38)):
        end(u, w, tip, 27.5, 'scales')
        end(u, w, -tip - 1, -30.5, 'scales')
    for f in arches:
        box((-8.4, 8.4), (3.4, 12.4), f if f[0] > 0 else (f[0], -21.6), 'joint')
    if wheels:                                                          # the cabin side of the arches
        both((8.4, 12.9), (3.1, 12.5), (-15.4, -14.5), 'joint')
        both((8.4, 12.9), (3.1, 12.5), (11.5, 12.4), 'joint')
        both((8.3, 9.6), (4.8, 12.5), (-21.6, -15.5), 'joint')
    # bronze lip, all the way round
    both((15, 17.8), (12.5, 14), (-31, 27), 'oiled')
    end((12.5, 14), 17.8, 38.8, 30, 'oiled')
    end((12.5, 14), 17.8, -39.8, -31, 'oiled')
    box((-5, 5), (10, 11.4), (37.6, 38.6), 'glow')
    box((-5, 5), (10, 11.4), (-39.6, -38.6), 'glow')
    box((-15, 15), (12.5, 13.8), (14, 27), 'joint')
    box((-17.8, 17.8), (12.5, 14), (27, 30), 'oiled')
    box((-15, 15), (12.5, 13.8), (-31, -21.6), 'joint')
    # tail, window band, then the shell above it
    end((14, 21), 17, -39, -21.6, 'gloss')
    end((21, 27), 14.4, -35, -21.6, 'ribs')
    both((15.8, 17), (14, 15.2), (-21.6, 14), 'gloss')
    both((15.8, 16.8), (15.2, 20), (-18, 14), 'smoke')
    both((15.8, 17), (15.2, 20), (-21.6, -18), 'gloss')
    both((15.6, 17.2), (15.2, 20), (-4.6, -3.2), 'oiled')
    both((13, 17.2), (20, 21), (-21.6, 23), 'oiled')
    both((13.6, 17.2), (20, 21), (23, 28.2), 'oiled')
    both((13, 14.4), (21, 27), (-21.6, 12), 'ribs')
    glasshouse((14, 20), 16.9, 37, 14, 'smoke', 'oiled')
    both((9.5, 13.6), (20, 21), (23, 33.3), 'oiled')                  # the one step between the two rows of glass
    box((-9.5, 9.5), (20, 21), (28, 37.3), 'oiled')
    glasshouse((21, 27), 14.2, 33, 12, 'smoke', 'oiled')
    both((16.6, 17.5), (3, 12.5), (-9, -7.8), 'oiled')                  # door
    both((16.6, 17.5), (3, 12.5), (7.8, 9), 'oiled')
    both((16.6, 17.8), (10.4, 11.4), (3.6, 6.8), 'oiled')
    # roof in two steps, with the spine and the seams of the petals
    box((-14.5, 14.5), (27, 28.4), (-24, 12), 'ribs')
    end((27, 28.4), 14.5, 33.4, 12, 'ribs')
    end((27, 28.4), 14.5, -35, -24, 'ribs')
    box((-11, 11), (28.4, 29.6), (-28, 24), 'ribs')
    box((-7, 7), (28.4, 29.6), (24, 28), 'ribs')
    box((-7, 7), (28.4, 29.6), (-31.6, -28), 'ribs')
    box((-1, 1), (28.4, 30.6), (-33, 30), 'oiled')
    for f in (-20, -6, 8):
        both((1, 11.6), (28.4, 30.2), (f - 0.7, f + 0.7), 'oiled')
    # cabin
    box((-12.9, 12.9), (3.1, 4.8), (-14.5, 11.5), 'joint')
    box((-8.4, 8.4), (3.4, 4.8), (-21.6, -14.5), 'joint')
    for f in (3, -12):
        pair(body, (1, 8.2), (4.8 + lift, 6.5 + lift), (f - 3, f + 4.4), 'leather')
        pair(body, (1, 8.2), (6.5 + lift, 17.5 + lift), (f - 4.6, f - 2.6), 'leather')
    box((-7.4, -1.6), (14.4, 15.4), (12.4, 13.4), 'joint')
    box((-5, -4), (11, 14.6), (13, 16.4), 'oiled')
    if wheels:
        for f, r, name in ((-23, 13.6, 'rear'), (20, 13, 'front')):
            for side, lr in ((1, 'right'), (-1, 'left')):
                up = None
                if name == 'front':
                    up = 'steer_' + lr
                    m.bone(up, (side * r, 6, f))
                wheel(m, 'wheel_%s_%s' % (name, lr), up, side * r, 6, f, 5, 6, 'oiled')
    else:
        for f, r, w in ((-22, 9, 8), (0, 10, 8), (21, 9, 7)):           # suspensor plates, lit from inside
            box((-r, r), (1.4, 3), (f - w, f + w), 'joint')
            box((1.5 - r, r - 1.5), (0.4, 1.4), (f - w + 1.5, f + w - 1.5), 'glow')
    return m


def groundcar():
    """Arrakis: no suspensor in the open desert, so four wheels, almost hidden under the skirt."""
    return ground_hull()


def groundcar_suspensor():
    """Every other world: the same hull held 3 pixels up, no wheel. Drawn only, not in the game yet (see DRAFTS)."""
    return ground_hull(3.4, False)


CART_SCALE = 1.4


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
    # Leto was some seven metres long by then. The scene keeps 3 x 5 blocks of ground for the cart: fill them.
    for c in body['cubes']:
        c['min'] = [round(x * CART_SCALE, 2) for x in c['min']]
        c['size'] = [round(x * CART_SCALE, 2) for x in c['size']]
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


def settle(build):
    """Two faces in one plane flicker in game: the later cube of each pair comes out by a hair."""
    def settled():
        m = build()
        for b in m.bones:
            done = []
            for c in b['cubes']:
                ends = [sorted((a, a + s)) for a, s in zip(c['min'], c['size'])]
                lo = [a for a, _ in ends]
                hi = [max(z, a + 1) for a, z in ends]                   # under one pixel a face gets no texture in game
                for axis in range(3):
                    others = [d for d in done if all(
                        min(hi[i], d[1][i]) - max(lo[i], d[0][i]) > 0.01 for i in range(3) if i != axis)]
                    for side, out in ((lo, -0.06), (hi, 0.06)):
                        while any(abs(d[side is hi][axis] - side[axis]) < 0.03 for d in others):
                            side[axis] += out
                c['min'], c['size'] = [round(a, 4) for a in lo], [round(z - a, 4) for a, z in zip(lo, hi)]
                done.append((lo, hi))
        return m
    return settled


MODELS = {'sandbike': settle(sandbike), 'buggy': settle(buggy), 'ornithopter': ornithopter,
          'groundcar': settle(groundcar), 'royal_cart': settle(royal_cart),
          'suspensor_sled': suspensor_sled, 'suspensor_scarab': settle(suspensor_scarab)}
# Drawn and reviewed, but neither exported nor in the game yet.
DRAFTS = {'groundcar_suspensor': settle(groundcar_suspensor)}
