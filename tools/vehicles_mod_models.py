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
    cut = min(4, round(radius * 0.58))      # the corners of an octagon
    # three slices give a stepped, round-looking tyre
    cube(w, r - h, r + h, u - radius, u + radius, f - radius + cut, f + radius - cut, 'tire')
    cube(w, r - h + 0.2, r + h - 0.2, u - radius + cut / 2, u + radius - cut / 2, f - radius + cut / 2, f + radius - cut / 2, 'tire')
    cube(w, r - h + 0.4, r + h - 0.4, u - radius + cut, u + radius - cut, f - radius, f + radius, 'tire')
    cube(w, r - h - 1, r - h + 1, u - 2, u + 2, f - 2, f + 2, 'metal')
    cube(w, r + h - 1, r + h + 1, u - 2, u + 2, f - 2, f + 2, 'metal')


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


BUGGY_LIFT = 4
BUGGY_WIDER = 1.14         # elbows of two players side by side stay inside


def buggy():
    """Open four-seater: a tall boxy cabin carried above four fat wheels, each out on its own arm.
    Written around a cushion at u 15, then raised and widened by the two numbers above: see VehicleKind.BUGGY."""
    m = Model()
    gear = m.bone('gear')

    def box(r, u, f, mat):
        cube(body, r[0], r[1], u[0], u[1], f[0], f[1], mat)

    # chassis and arms
    cube(gear, -7, 7, 7.5, 14, -25, 25, 'dark')
    steer = [m.bone('steer_right', (17, 10, 20)), m.bone('steer_left', (-17, 10, 20))]
    names = [b['name'] for b in steer]
    for f, parts in ((20, names), (-20, None)):
        s = 1 if f > 0 else -1
        mirror(m, (6, 11, f - 5), (16, 10, f - 0.5), 4, 3.4, 'metal')
        mirror(m, (6, 11, f + 5), (16, 10, f + 0.5), 4, 3, 'metal')
        pair(gear, (14.2, 17.4), (7, 14), (f - 3, f + 3), 'dark')       # hub carrier
        # the big joint drum between the body and the wheel, its round face outward
        d = f - s * 9
        pair(gear, (7, 16), (8, 17), (d - 2, d + 2), 'metal')
        pair(gear, (7, 15.8), (9.2, 15.8), (d - 3.3, d + 3.3), 'metal')
        pair(gear, (7, 15.6), (10.5, 14.5), (d - 4.5, d + 4.5), 'metal')
        pair(gear, (15, 17), (11.5, 13.5), (d - 3, d + 3), 'dark')
        for side, name in ((1, 'right'), (-1, 'left')):
            steered = 'steer_' + name if parts else None
            wheel(m, 'wheel_%s_%s' % ('front' if parts else 'rear', name), steered, side * 23, 10, f, 9, 10)
            hub = m.bone('wheel_hub_%s_%s' % ('front' if parts else 'rear', name), (side * 23, 10, f), parent=steered)
            r0, r1 = sorted((side * 27, side * 28.4))
            cube(hub, r0, r1, 6, 14, f - 4, f + 4, 'hull')
        # a short guard behind the tyre, on a stay: the tread stays bare as on the real one
        mirror(m, (22.5, 21.6, f - s * 1), (22.5, 18.6, f - s * 9), 8, 1.2, 'accent', parent=parts)
        mirror(m, (17, 12, f - s * 2), (17.4, 20.6, f - s * 4), 3, 1.4, 'metal', (0, 0, 1), parts)

    # tub
    low = len(m.bones)
    body = m.bone('body')
    box((-11, 11), (10, 13), (-25, 19), 'dark')                         # floor
    pair(body, (11, 12.6), (12, 20), (-25, 17), 'hull')
    pair(body, (10.6, 13), (20, 21), (-24, 16.5), 'accent')
    pair(body, (12.6, 13.4), (16, 17), (4, 7), 'metal')
    for f in (4, -13):
        pair(body, (2, 9), (13, 15), (f - 1, f + 5), 'seat')
        pair(body, (2, 9), (15, 25), (f - 3, f - 1), 'seat')
    box((-8, -3), (22, 23), (12, 13), 'dark')                           # steering wheel
    box((-6, -5), (17, 22), (13, 14), 'metal')
    # nose: closed by plates that meet in a slanted prow
    box((-10.5, 10.5), (12, 21), (16, 18), 'hull')
    panel(m, (0, 21, 17), (0, 17, 32.5), 20, 1.6, 'hull')
    panel(m, (0, 21.9, 20), (0, 18.9, 31), 9, 1, 'accent')
    panel(m, (0, 17, 32), (0, 9.5, 28), 18, 1.6, 'hull')
    mirror(m, (10.8, 15.5, 16.5), (9.4, 13.8, 31), 7.5, 1.4, 'hull', (0, 1, 0))
    panel(m, (0, 10, 18), (0, 10, 28.5), 17, 1.4, 'dark')
    panel(m, (0, 15.4, 32.5), (0, 12, 30.7), 8, 1.2, 'engine')
    mirror(m, (6.8, 15.8, 32.7), (6.8, 13, 31.2), 3, 1.4, 'lamp')
    box((-9, 9), (8.5, 10.5), (29.5, 31.5), 'metal')                    # bumper
    pair(body, (5, 7), (8.8, 10.2), (26, 31), 'metal')
    # cargo bin with a slanted tail
    box((-10.5, 10.5), (12, 23), (-31, -24), 'hull')
    box((-9, 9), (23, 24), (-30, -24), 'accent')
    panel(m, (0, 22.6, -30.6), (0, 15, -35), 19, 1.4, 'hull')
    panel(m, (0, 15, -34.6), (0, 11, -29), 19, 1.4, 'dark')
    mirror(m, (7.6, 20, -33), (7.6, 17.6, -34.4), 2, 1, 'eye')
    # cage
    pair(body, (10.2, 12.2), (21, 37), (14, 16), 'metal')
    pair(body, (10.2, 12.2), (21, 37), (-24, -22), 'metal')
    pair(body, (10.4, 12), (35.5, 37.1), (-22, 14), 'metal')
    box((-10.2, 10.2), (35.3, 37.2), (14.2, 15.8), 'metal')
    box((-10.2, 10.2), (35.3, 37.2), (-23.8, -22.2), 'metal')
    box((-10.4, 10.4), (36.2, 37.6), (-22, 14), 'cloth')                # canopy
    mirror(m, (11.9, 36.4, -4), (13.4, 32.6, -4), 34, 1, 'cloth', (0, 0, 1))
    mirror(m, (11.2, 22, -21), (11.2, 35.5, -12), 1.4, 1.4, 'metal')
    box((-10.2, 10.2), (21, 35.3), (14.5, 15.5), 'glass')
    # gun ring on the roof, empty
    for f in (-10.8, 3.8):
        box((-3.2, 3.2), (37.4, 39.4), (f - 0.9, f + 0.9), 'metal')
    pair(body, (6.4, 8.2), (37.4, 39.4), (-6.7, -0.3), 'metal')
    mirror(m, (7.3, 38.4, -0.6), (2.9, 38.4, 3.8), 1.7, 1.9, 'metal', (1, 0, 1))
    mirror(m, (7.3, 38.4, -6.4), (2.9, 38.4, -10.8), 1.7, 1.9, 'metal', (1, 0, -1))
    # mirrors and antenna
    pair(body, (12.2, 15), (30, 31), (14.4, 15.4), 'dark')
    pair(body, (14.5, 17.5), (26.5, 32.5), (14, 15.6), 'metal')
    box((9, 10), (37.2, 46), (-23.5, -22.5), 'dark')
    box((8.5, 10.5), (46, 48), (-24, -22), 'accent')

    # Kits: a bone each, shown only once fitted (VehicleRenderer).
    bag = m.bone('kit_bag')                             # luggage tied on the canopy, fore and aft of the ring
    cube(bag, -9, -0.5, 37.6, 43, -21.5, -12.5, 'seat')
    cube(bag, 0, 8, 37.6, 41.5, -21, -12.6, 'cloth')
    cube(bag, -8.5, 8.5, 37.6, 41, 6, 12.5, 'seat')
    for f in (-19, -15, 9):
        cube(bag, -9.6, 9.6, 37.5, 38.6, f - 0.6, f + 0.6, 'metal')
    for f, r0, r1, u in ((-19, -9.4, -0.1, 43.3), (-15, -9.4, -0.1, 43.3), (9, -8.8, 8.8, 41.3)):
        cube(bag, r0, r1, 38.6, u, f - 0.5, f + 0.5, 'metal')
    tank = m.bone('kit_tank')
    for side in (-1, 1):
        a, b = sorted((side * 12.8, side * 17.6))
        cube(tank, a, b, 13.6, 19.4, -7.5, 7.5, 'metal')                # a long can on each flank
        for f in (-5, 4):
            cube(tank, a, b + 0.3 if side > 0 else b, 13.3, 19.7, f, f + 1, 'accent')
        a, b = sorted((side * 14.2, side * 16.2))
        cube(tank, a, b, 19.4, 21, 1, 3, 'dark')
    armor = m.bone('kit_armor')
    for side in (-1, 1):
        a, b = sorted((side * 12.8, side * 14.3))
        cube(armor, a, b, 6, 13.2, -8, 8, 'dark')                       # skirts under the flanks
        for f in (-6, 0, 6):
            cube(armor, a - 0.3 if side < 0 else a, b + 0.3 if side > 0 else b, 7, 12, f - 1, f + 1, 'metal')
        a, b = sorted((side * 12.3, side * 13.7))
        cube(armor, a, b, 21, 27.5, -21.5, 13.5, 'dark')                # doors
        cube(armor, a - 0.3 if side < 0 else a, b + 0.3 if side > 0 else b, 23, 24.2, -20, 12, 'metal')
        a, b = sorted((side * 1, side * 2.2))
        cube(armor, a, b, 20.5, 36, 16, 17.2, 'metal')                  # bars before the windscreen
        a, b = sorted((side * 8.6, side * 9.8))
        cube(armor, a, b, 20.5, 36, 16, 17.2, 'metal')
        a, b = sorted((side * 4, side * 6))
        cube(armor, a, b, 8, 14, 32.5, 34.2, 'metal')
    cube(armor, -13.5, 13.5, 6.5, 14.5, 34, 36, 'dark')                 # ram plate
    cube(armor, -14, 14, 9.5, 11.5, 35.6, 36.6, 'metal')
    for b in m.bones[low:]:
        b['pivot'] = [b['pivot'][0] * BUGGY_WIDER, b['pivot'][1] + BUGGY_LIFT, b['pivot'][2]]
        for c in b['cubes']:
            c['min'] = [round(c['min'][0] * BUGGY_WIDER, 3), c['min'][1] + BUGGY_LIFT, c['min'][2]]
            c['size'][0] = round(c['size'][0] * BUGGY_WIDER, 3)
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

    box((-11, 11), (5, 7), (-27, 22), 'dark')                       # floor pan
    # flanks, cut over the wheels
    pair(body, (12, 14), (14.6, 19), (-28, 20), 'hull')
    pair(body, (12, 14.2), (6, 14.6), (2, 12), 'hull')
    pair(body, (12, 14), (12.1, 14.6), (-0.6, 2), 'hull')
    pair(body, (11, 12), (6, 15), (-28, 20), 'dark')                # wheel wells
    pair(body, (12, 15), (19, 21), (-28, 20), 'accent')             # belt line
    pair(body, (12.2, 17.6), (14.5, 16), (-20, -6), 'accent')       # fenders
    mirror(m, (14.9, 15.2, -19.5), (14.9, 11, -27.5), 5.4, 1.4, 'accent')
    mirror(m, (14.9, 15.2, -6.5), (14.9, 10, 2.5), 5.4, 1.4, 'accent')
    pair(body, (12.2, 17.6), (14.5, 16), (16, 25), 'accent')
    mirror(m, (14.9, 15.2, 16.5), (14.9, 10, 10.5), 5.4, 1.4, 'accent')
    mirror(m, (14.9, 15.2, 24.5), (14.9, 11, 30.5), 5.4, 1.4, 'accent')
    pair(body, (12.2, 16.6), (5.5, 7.5), (3, 11), 'metal')          # step
    pair(body, (13.8, 14.8), (16.4, 17.4), (1.5, 4.5), 'metal')     # door handles
    pair(body, (13.8, 14.8), (16.4, 17.4), (-15, -12), 'metal')
    # slanted bonnet over a closed prow
    box((-12, 12), (8, 20.6), (19, 21), 'hull')                     # front wall
    panel(m, (0, 20, 20.5), (0, 15.4, 33), 20, 1.6, 'hull')
    panel(m, (0, 20.6, 22), (0, 17.1, 31.6), 8, 1.2, 'accent')
    panel(m, (0, 15.6, 32.6), (0, 7, 31), 19, 1.6, 'hull')
    mirror(m, (10.4, 14.2, 20.5), (9.4, 11.4, 31.6), 10, 1.4, 'hull', (0, 1, 0))
    panel(m, (0, 7.5, 21), (0, 7.5, 31), 18, 1.2, 'dark')
    panel(m, (0, 13.6, 33), (0, 9, 32.2), 9, 1.2, 'engine')
    mirror(m, (7, 13.8, 33), (7, 11, 32.5), 3, 1.4, 'lamp')
    box((-10, 10), (5.4, 7), (31, 33), 'metal')                     # bumper
    # tail
    box((-12, 12), (7, 20.8), (-28, -25), 'hull')
    panel(m, (0, 31.4, -23.6), (0, 20.6, -28), 20, 1, 'glass')
    box((-7, 7), (9, 16), (-29, -28), 'engine')
    pair(body, (8, 11), (13, 16), (-28.8, -27.8), 'eye')
    for f in (7, -9):                                               # two rows of two seats
        pair(body, (2, 9), (7, 9), (f - 1, f + 5), 'seat')
        pair(body, (2, 9), (9, 20), (f - 3, f - 1), 'seat')
    box((-8, -3), (18, 19), (14, 15), 'dark')                       # steering wheel
    box((-6, -5), (13, 18), (15, 16), 'metal')
    panel(m, (0, 20.8, 21.6), (0, 31.2, 17.4), 21, 1, 'glass')      # raked windscreen
    pair(body, (12, 13), (21, 31), (-23, 16), 'glass')              # side windows
    pair(body, (12, 13), (21, 28), (16, 18), 'glass')
    pair(body, (12, 13), (21, 28), (-25, -23), 'glass')
    mirror(m, (11.8, 20, 21.4), (11.8, 31.6, 16.8), 2.8, 4.2, 'accent')   # pillars
    mirror(m, (11.8, 20, -27.6), (11.8, 31.6, -23.2), 2.8, 4.2, 'accent')
    pair(body, (12, 14), (21, 31), (-2, 0), 'accent')
    box((-13, 13), (31, 33), (-25, 18), 'hull')                     # roof
    box((-9, 9), (33, 34), (-21, 13), 'accent')
    for f, name in ((-20.5, 'rear'), (-5.5, 'mid')):
        wheel(m, 'wheel_%s_left' % name, None, -14.8, 7, f, 5, 7)
        wheel(m, 'wheel_%s_right' % name, None, 14.8, 7, f, 5, 7)
    for side, name in ((1, 'right'), (-1, 'left')):
        m.bone('steer_' + name, (side * 14.8, 7, 20.5))
        wheel(m, 'wheel_front_' + name, 'steer_' + name, side * 14.8, 7, 20.5, 5, 7)
    return m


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
                lo, hi = list(c['min']), [a + s for a, s in zip(c['min'], c['size'])]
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
