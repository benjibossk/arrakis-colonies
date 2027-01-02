"""The three floating craft of dune_vehicles, without a single wheel: models, palettes, seats.

groundcar is the suspensor van: it took the place of the old wheeled car and kept its id, so the cars of a saved
world stay valid.

Friendly pixels as in vehicles_mod_models (r = right, u = up, f = forward, 16 = 1 block, u 0 = ground).
Each build returns a vm.Model, the same object as the other vehicles. SPECS holds what VehicleKind needs.
"""
import math

import numpy as np

import vehicles_mod_models as vm
from vehicles_mod_voxel import cloud, shell, table

cube, pair = vm.cube, vm.pair


def seat(b, r, u, f, both=True, wide=5.5, back=17):
    """Cushion top at u, hips of the rider at f. The riding height of VehicleKind is u / 16."""
    put = (lambda *a: pair(b, *a)) if both else (lambda rr, uu, ff, m: cube(b, *rr, *uu, *ff, m))
    put((r - wide, r + wide), (u - 2, u), (f - 3, f + 6), 'seat')
    put((r - wide, r + wide), (u - 2, u + back), (f - 6, f - 4), 'seat')   # clear of the head
    put((r - 2.5, r + 2.5), (u + back, u + back + 3), (f - 5.6, f - 4.2), 'seat')


# ------------------------------------------------------------------ D: the van, a floating egg of grey metal
# One unbroken curve from tail to nose. The windscreen lies in it, so nothing stands out in profile.
VAN_TOP = table([(-50, 23), (-47, 27.5), (-43, 31), (-37, 34.6), (-30, 37.6), (-21, 40.2), (-10, 42), (4, 42), (12, 40.8), (18, 38.4),
                 (23, 35), (28, 30.2), (32, 27.6), (36, 25.2), (40, 22.4), (43, 19.6), (46, 16)])
VAN_LOW = table([(-50, 18), (-47, 15.5), (-43, 13.4), (-37, 11.4), (-28, 9.4), (-14, 8), (16, 8), (28, 8.4), (36, 9.4), (42, 11), (46, 12.6)])
VAN_HALF = table([(-50, 6), (-47, 10), (-43, 13.2), (-37, 16.4), (-30, 19), (-20, 21.6), (-8, 23), (10, 23), (20, 21.8), (28, 19.8),
                  (34, 17.6), (39, 15), (43, 12), (46, 8.5)])


def egg(top, low, half, power, thin=0.0):
    def inside(r, u, f):
        t, l, h = top(f) - thin, low(f) + thin, half(f) - thin
        v = (u - (t + l) / 2) / np.maximum((t - l) / 2, 0.1)
        return (np.abs(r) / np.maximum(h, 0.1)) ** power + np.abs(v) ** power < 1
    return inside


def van():
    m = vm.Model()
    b = m.bone('body')
    room = egg(VAN_TOP, VAN_LOW, VAN_HALF, 2.5, 2.2)

    def mat(r, u, f):
        if u > 26 and 15 < f < 27 and (u < 39 or f > 18):
            return 'smoke'                      # the great slit opens into the windscreen, lying in the curve
        if 27 < f < 32:
            return 'joint'                      # and goes on down both flanks, as a black band
        if 31 < u < 33 and -12 < f < 12 and r > 15:
            return 'smoke'                      # a thin side window at eye height
        return 'hull'

    shell(b, [0, 5, 9, 12, 14, 16, 18, 20, 21.5, 23],
          [8, 10, 12, 14, 17, 20, 23, 26, 28, 31, 33, 35, 37, 39, 41, 42],
          [-50, -47, -44, -41, -37, -33, -28, -22, -12, 12, 15, 18, 21, 24, 27, 32, 35, 38, 41, 43.5, 46],
          egg(VAN_TOP, VAN_LOW, VAN_HALF, 2.4),
          lambda r, u, f: room(r, u, f) & (u > 13) & (f > -38) & (f < 34), mat)
    # belly: three square suspensor plates in dark frames, a thread of light round each
    for f0, f1, w in ((-31, -15, 11), (-11, 9, 13), (13, 27, 11)):
        cube(b, -w, w, 7.2, 9, f0, f1, 'hull')
        cube(b, -w + 2, w - 2, 6.8, 8, f0 + 2, f1 - 2, 'glow')
        cube(b, -w + 3, w - 3, 6.4, 7.6, f0 + 3, f1 - 3, 'plate')
    cube(b, -4, 4, 19, 22, -51, -47, 'joint')                     # the small round mouth at the pointed end
    cube(b, -2, 2, 19.6, 21.4, -51.6, -48, 'glow')
    pair(b, (3, 7), (14.4, 15.8), (42, 46.5), 'lamp')               # two thin lights, low on the nose
    # cabin
    for f in (8, -7):
        seat(b, 8, 16, f)
    cube(b, -15, 15, 16, 22, 24.5, 28, 'joint')                     # dashboard, under the slit
    cube(b, -12, -4, 22, 24, 24.5, 27, 'screen')
    cube(b, -10.5, -5.5, 21, 22, 21.5, 24.5, 'metal')
    cube(b, -15, 15, 13, 30, -14, -12.6, 'joint')                   # bulkhead, then the boot
    cube(b, -12, -1, 13, 23, -26, -16, 'crate')
    cube(b, 1, 11, 13, 20, -25, -16, 'crate')
    cube(b, -8, 6, 13, 20, -35, -27, 'crate')
    return m


# ------------------------------------------------------------------ B: the shuttle of Wallach IX
SHIP_TOP = table([(-60, 32), (-52, 38), (-42, 44), (-28, 49), (-10, 53), (12, 54), (12.1, 53), (28, 51), (38, 48), (44, 45)])
SHIP_LOW = table([(-60, 26), (-52, 21), (-42, 17), (-28, 13), (-8, 11), (24, 11), (36, 13), (44, 15)])
SHIP_HALF = table([(-60, 7), (-52, 12), (-42, 16.5), (-28, 21.5), (-10, 25), (12, 26.5), (12.1, 25.5), (28, 25), (38, 22), (44, 19)])


def shuttle():
    m = vm.Model()
    b = m.bone('body')
    room = egg(SHIP_TOP, SHIP_LOW, SHIP_HALF, 3.6, 2.4)

    def mat(r, u, f):
        if 37 < u < 40 and r > 20 and -8 < f < 34:
            return 'smoke'
        if r < 13 and 30 < u < 42 and f > 41:       # the windscreen: a cell of glass, the cabin reaches right up to it
            return 'smoke'
        return 'hull'

    def outer(r, u, f):                         # the nose is squared inside its frame, or the cabin stops at a wall
        return egg(SHIP_TOP, SHIP_LOW, SHIP_HALF, 3.6)(r, u, f) | ((f > 38) & (r < 16) & (u > 17) & (u < 45))

    shell(b, [0, 5, 9, 13, 16, 19, 22, 24, 26],
          [11, 12, 14, 17, 21, 27, 30, 33, 37, 40, 42, 45, 48, 51, 54],
          [-60, -55, -50, -45, -39, -33, -26, -18, -8, 12, 24, 34, 38, 41, 44],
          outer, lambda r, u, f: (room(r, u, f) | ((r < 13) & (u > 17) & (u < 42) & (f > 30) & (f < 41.5))) & (u > 14) & (f > -50), mat)
    # the box of the nose: a thick square frame, a pane above, a door below
    pair(b, (13, 18), (15, 45), (40, 51), 'frame')
    cube(b, -13, 13, 42, 45, 40, 51, 'frame')
    cube(b, -13, 13, 15, 18, 40, 51, 'frame')
    cube(b, -13, 13, 18, 30, 42, 45, 'joint')
    pair(b, (0.5, 12), (19, 29), (44, 46), 'door')                  # two leaves
    pair(b, (1.5, 2.8), (22, 26), (45.5, 46.6), 'metal')
    cube(b, -13, 13, 29.4, 30.8, 42.6, 45.6, 'metal')
    pair(b, (14.5, 16.5), (18, 21), (50.4, 51.4), 'lamp')
    # the two long points, one box inside the next
    for r0, r1, u0, u1, f0, f1 in ((21, 30, 35, 46, -18, 4), (22, 30, 36, 45, -32, -16), (23, 30, 37, 44, -46, -30),
                                   (23.5, 29.5, 38, 43.4, -58, -44), (24, 29, 38.5, 43, -70, -56), (24.6, 28.4, 39, 42.4, -82, -68),
                                   (25.2, 27.8, 39.6, 42, -92, -80), (25.8, 27.2, 40, 41.4, -101, -90)):
        pair(b, (r0, r1), (u0, u1), (f0, f1), 'spike')
    pair(b, (23, 28.6), (36.5, 44.5), (2, 9), 'spike')
    pair(b, (23, 27.4), (38, 43), (8, 14), 'spike')
    # small swept fin, and the low tail
    for k, (f0, f1, u1) in enumerate(((-26, -14, 53), (-30, -18, 56), (-34, -23, 59), (-37, -28, 62), (-39, -33, 65))):
        cube(b, -1.5 + 0.1 * k, 1.5 - 0.1 * k, 47 if k < 3 else u1 - 4, u1, f0, f1, 'spike')
    for r1, u0, u1, f0, f1 in ((6.4, 20.6, 29.4, -62, -48), (5, 22, 29, -67, -58), (4, 22.5, 28, -75, -66), (3, 23, 27, -82, -74), (2, 23.4, 26, -88, -81)):
        cube(b, -r1, r1, u0, u1, f0, f1, 'spike')
    cube(b, -5, 5, 29.6, 32, -60.6, -52, 'joint')
    cube(b, -4, 4, 30.2, 31.5, -61.2, -53, 'glow')
    # belly
    for f0, f1, w in ((-36, -18, 12), (-14, 10, 16), (14, 34, 14)):
        cube(b, -w, w, 10.2, 12, f0, f1, 'frame')
        cube(b, -w + 2, w - 2, 9.8, 11, f0 + 2, f1 - 2, 'glow')
        cube(b, -w + 3, w - 3, 9.4, 10.6, f0 + 3, f1 - 3, 'plate')
    # cabin: the pilot alone in front, an aisle between the other rows
    seat(b, 0, 20, 25, both=False, wide=5)                          # the pilot, in the middle: eyes level with the pane
    for f in (9, -6, -22):
        seat(b, 12.25, 20, f, wide=5)
    seat(b, 0, 20, -22, both=False, wide=5)
    cube(b, -10, 10, 18, 26, 37, 39.5, 'joint')
    cube(b, -9, 9, 26, 28, 37, 39, 'screen')
    cube(b, -14, 14, 14, 40, -33, -31.5, 'joint')
    cube(b, -11, 0, 19, 29, -42, -34, 'crate')
    cube(b, 1, 11, 19, 27, -41, -34, 'crate')
    return m


# ------------------------------------------------------------------ C: the spotter, one seat in a ball
BALL = (33.0, 19.0)                            # height of the middle, radius
GAZE = (0.0, 0.2, 0.98)                        # where the great window looks
TILT = -0.26                                   # the turbine shows its face to the front, as in the picture
DISC = (14.0, 1.0)                             # u, f of its middle


def ball(r, u, f, less=0.0):
    return np.sqrt(r * r + (u - BALL[0]) ** 2 + f * f) < BALL[1] - less


def spotter():
    m = vm.Model()
    b = m.bone('body')

    def mat(r, u, f):
        d = math.sqrt(r * r + (u - BALL[0]) ** 2 + f * f)
        c = (r * GAZE[0] + (u - BALL[0]) * GAZE[1] + f * GAZE[2]) / d
        if c > 0.74:
            return 'glass'
        if c > 0.62:
            return 'rim'
        back = (-f * 0.95 + (u - BALL[0]) * 0.3) / d
        if back > 0.88:
            return 'glass'
        if back > 0.79:
            return 'rim'
        return 'hull'

    cr = [0, 4, 7, 9, 11, 13, 15, 17, 19]
    line = [-19, -17, -15, -12, -9, -6, -3, 3, 6, 9, 12, 15, 17, 19]
    high = [-19, -17, -15, -13, -11, -9, -7, -4, 4, 7, 9, 11, 13, 15, 17, 19]
    shell(b, cr, [33 + x for x in high], line, lambda r, u, f: ball(r, u, f) & (u > 16),
          lambda r, u, f: ball(r, u, f, 2.0) & (u > 19), mat)
    cube(b, -4, 4, 17, 21, -6, 4, 'joint')                          # foot of the seat
    seat(b, 0, 23, -5, both=False, wide=5.5)
    pair(b, (6, 7.6), (26, 28), (-5, 5), 'metal')                   # arms of the seat, with two grips
    pair(b, (6, 7.6), (28, 31), (3, 5), 'joint')

    # the turbine, lying flat under the ball: a ring, blades set back in it, a hub
    t = m.bone('turbine', (0, DISC[0], DISC[1]), (TILT, 0, 0))
    grid = [0, 4, 7, 10, 12, 14, 16]
    both = [-x for x in grid[:0:-1]] + grid
    far = lambda r, f: np.hypot(r, f - DISC[1])
    u = DISC[0]
    shell(t, grid, [u - 3, u - 1, u + 1, u + 4], [DISC[1] + x for x in both],
          lambda r, uu, f: (far(r, f) < 16.2 - (uu > u + 1) * 1.5) & ((far(r, f) > 12.4) | (uu > u - 1)) | (far(r, f) < 4.2),
          lambda r, uu, f: np.zeros_like(r, bool),
          lambda r, uu, f: 'ring' if math.hypot(r, f - DISC[1]) > 12.4 else 'blades' if math.hypot(r, f - DISC[1]) > 4.2 else 'ring')
    cube(t, -2, 2, u - 3.5, u - 2, DISC[1] - 2, DISC[1] + 2, 'glow')
    # the blades and the hub turn inside the ring, which holds still: one bone tilts, its child only spins
    spin = m.bone('spin', (0, DISC[0], DISC[1]), parent='turbine')
    near = lambda c: c['mat'] != 'ring' or math.hypot(c['min'][0] + c['size'][0] / 2, c['min'][2] + c['size'][2] / 2 - DISC[1]) < 6
    spin['cubes'] = [c for c in t['cubes'] if near(c)]
    t['cubes'] = [c for c in t['cubes'] if not near(c)]
    # the brow over the front of the ring
    for r0, r1, f0, f1 in ((0, 7, 15, 19), (7, 11, 13, 17), (11, 14, 9, 14)):
        if r0 == 0:
            cube(t, -r1, r1, u + 1.5, u + 5, f0, f1, 'mech')
        else:
            pair(t, (r0, r1), (u + 1.5, u + 5), (f0, f1), 'mech')
    pair(t, (13, 18), (u - 2, u + 4), (-10, -3), 'mech')            # shoes that hold the ring

    # flanks: torn plates, one over the other
    for r, uu, f, mt in (((16, 20), (24, 40), (-9, 5), 'mech'), ((15, 19), (38, 45), (-8, 0), 'mech'), ((19, 21.6), (26, 31), (-7, 2), 'mech'),
                         ((18, 21), (34, 42), (-5, 1), 'mech'), ((20.6, 22.4), (30, 37), (-7, -4), 'ring'), ((15, 19), (17, 26), (-11, -2), 'mech'),
                         ((19.6, 20.6), (37, 39), (-4, 0), 'joint'), ((17, 20.6), (25, 28), (2, 7), 'mech')):
        pair(b, r, uu, f, mt)
    # legs, folded as in flight. LANDED turns them down.
    for side, s in (('right', 1), ('left', -1)):
        leg = m.bone('leg_' + side, (s * 21.5, 22, -7))
        put = lambda bn, r0, r1, *k: cube(bn, *((r0, r1) if s > 0 else (-r1, -r0)), *k)
        put(leg, 19.5, 23.5, 19.5, 24.5, -10, -4, 'ring')           # hinge block, square
        put(leg, 20, 21.2, 20.5, 23.5, -4, 13, 'mech')              # two rails
        put(leg, 22, 23.2, 20.5, 23.5, -4, 13, 'mech')
        put(leg, 20.8, 22.4, 21.2, 22.8, -4, 9, 'metal')
        foot = m.bone('foot_' + side, (s * 21.5, 21, 12), parent='leg_' + side)
        put(foot, 19.8, 23.4, 18, 22.8, 10, 14, 'ring')
        put(foot, 20.2, 21.4, 16, 19, -7, 11, 'mech')               # two prongs, folded back under the rails
        put(foot, 21.8, 23, 16, 19, -7, 11, 'mech')
        put(foot, 20.5, 22.7, 16.6, 18.4, -2, 11, 'metal')
    tail = m.bone('leg_rear', (0, 22, -18))
    cube(tail, -5, 5, 18, 27, -21, -16, 'mech')
    cube(tail, -3.5, 3.5, 20, 24, -23, -20, 'ring')
    claw = m.bone('foot_rear', (0, 20, -20), (0.85, 0, 0), parent='leg_rear')
    for r0 in (-4, 1.4):
        cube(claw, r0, r0 + 2.6, 9, 20, -22, -18.6, 'mech')
        cube(claw, r0 + 0.4, r0 + 2.2, 0, 9, -21.4, -19.2, 'mech')
    return m


LANDED = {'leg_right': (0.08, 0, 0), 'foot_right': (-1.53, 0, 0), 'leg_left': (0.08, 0, 0), 'foot_left': (-1.53, 0, 0),
          'foot_rear': (0, 0, 0)}


# ------------------------------------------------------------------ paint
def dot(rgb, where, k):
    rgb[where] *= k


def van_marks(p, face, rgb, out):
    r, u, f = np.abs(p[..., 0]), p[..., 1], p[..., 2]
    if face == 'top':                           # four fine lines of holes, on the back only
        hole = (np.floor(f) % 4 == 0) & (f > -32) & (f < 11) & (u > 35)
        for row in (3.5, 10.5):
            dot(rgb, hole & (np.abs(r - row) < 0.5), 0.42)
    if face in ('right', 'left'):
        frame = ((np.abs(f - 11.5) < 0.5) | (np.abs(f + 11.5) < 0.5)) & (u > 14) & (u < 31) | (np.abs(u - 14.5) < 0.5) & (f > -12) & (f < 12)
        dot(rgb, frame & (r > 15), 0.68)        # the door, one fine joint


def ribs(p, face, rgb, out):
    f, u, r = p[..., 2], p[..., 1], np.abs(p[..., 0])
    if face != 'bottom':
        dot(rgb, (np.floor(f) % 4 == 0) & (f < 12), 0.86)
        dot(rgb, (np.floor(f) % 4 == 1) & (f < 12), 1.07)
    dot(rgb, np.abs(f - 12.5) < 0.6, 0.5)                          # where the back shell covers the front one
    dot(rgb, np.abs(f - 30.5) < 0.5, 0.78)
    if face in ('right', 'left'):
        dot(rgb, (np.abs(u - 20.5) < 0.5), 0.72)


def slats(p, face, rgb, out):
    if face in ('right', 'left'):
        bar = np.floor(p[..., 2]) % 8 == 7
        out[..., 3][bar] = 255
        rgb[bar] = (86, 74, 78)
    elif face in ('front', 'back'):
        out[..., 3][np.abs(np.abs(p[..., 0]) - 7.5) < 0.5] = 255                  # two uprights in the windscreen, none before the pilot
        rgb[np.abs(np.abs(p[..., 0]) - 7.5) < 0.5] = (58, 50, 54)
        rgb[((np.floor(p[..., 0] + p[..., 1]) % 17) < 2)] *= 1.6


def long_lines(p, face, rgb, out):
    if face in ('right', 'left', 'top', 'bottom'):
        v = p[..., 1] if face in ('right', 'left') else np.abs(p[..., 0])
        dot(rgb, np.floor(v) % 3 == 0, 0.88)


def planks(p, face, rgb, out):
    """Weathered bark-like skin with a few fine joints, like the picture."""
    r, u, f = np.abs(p[..., 0]), p[..., 1], p[..., 2]
    fibre = cloud(np.stack([r * 1.6 + f * 1.6, u * 0.28, r - f], -1), 2.2, 21)
    rgb *= (1 + 0.13 * fibre)[..., None]
    dot(rgb, np.abs(u - 41.5) < 0.5, 0.62)
    dot(rgb, (np.abs(f + 1.5) < 0.5) & (u > 41), 0.66)


def blades(p, face, rgb, out):
    if face == 'bottom':
        r, f = p[..., 0], p[..., 2] - DISC[1]
        a = (np.arctan2(f, r) / (2 * np.pi) * 24) % 1
        d = np.hypot(r, f)
        lit = a < 0.5
        rgb[lit] = np.array((158, 122, 84.)) * (0.75 + 0.45 * (d[lit] / 12))[:, None]
        rgb[~lit] = (40, 29, 23)
        rgb[d < 5] = (30, 22, 18)


def crates(p, face, rgb, out):
    dot(rgb, np.floor(p[..., 1]) % 4 == 0, 0.7)
    dot(rgb, np.floor(p[..., 2] + p[..., 0]) % 9 == 0, 0.85)


def sheen(p, face, rgb, out):
    """Two slanted reflections across the bubble."""
    k = np.floor(p[..., 0] * 0.7 + p[..., 1]) % 26
    hit = ((k < 4) | (np.abs(k - 7) < 1)) & (face in ('front', 'back'))
    rgb[hit] = (232, 228, 212)
    out[..., 3][hit] = 62


def weave(p, face, rgb, out):
    dot(rgb, (np.floor(p[..., 0]) % 3 == 0) | (np.floor(p[..., 2]) % 3 == 0), 0.7)


COMMON = {'joint': {'color': (38, 35, 34), 'wear': 0.15}, 'seat': {'color': (112, 72, 46), 'edge': 0.22},
          'metal': {'color': (128, 126, 122)}, 'crate': {'color': (134, 108, 70), 'marks': crates},
          'plate': {'color': (74, 72, 74), 'marks': weave, 'edge': 0.3}, 'screen': {'color': (120, 196, 190), 'flat': True},
          'glow': {'color': (255, 206, 128), 'flat': True}, 'lamp': {'color': (255, 232, 176), 'flat': True}}
PALETTES = {
    'groundcar': dict(COMMON, hull={'color': (143, 148, 150), 'wear': 0.26, 'grain': 0.03, 'edge': 0.09, 'stain': ((92, 88, 82), 0.35), 'marks': van_marks},
                          smoke={'color': (34, 38, 42), 'alpha': 74, 'flat': True}),
    'suspensor_shuttle': dict(COMMON, hull={'color': (122, 105, 110), 'wear': 0.2, 'edge': 0.17, 'stain': ((84, 72, 80), 0.45), 'marks': ribs},
                              spike={'color': (104, 88, 94), 'wear': 0.16, 'edge': 0.2, 'marks': long_lines},
                              frame={'color': (88, 75, 81), 'edge': 0.26}, door={'color': (134, 110, 98), 'edge': 0.24, 'marks': long_lines},
                              smoke={'color': (44, 44, 54), 'alpha': 74, 'flat': True, 'marks': slats}),
    'suspensor_spotter': dict(COMMON, hull={'color': (134, 105, 76), 'wear': 0.26, 'grain': 0.05, 'edge': 0.14, 'stain': ((84, 74, 58), 0.6), 'marks': planks},
                              rim={'color': (58, 40, 30), 'edge': 0.3}, mech={'color': (102, 95, 78), 'wear': 0.3, 'edge': 0.26, 'stain': ((62, 58, 50), 0.6)},
                              ring={'color': (72, 58, 46), 'wear': 0.25, 'edge': 0.3}, blades={'color': (52, 38, 30), 'marks': blades},
                              glass={'color': (130, 116, 90), 'alpha': 30, 'flat': True, 'marks': sheen}),
}

# The craft are drawn low, then raised: the gap with the ground must be seen from afar.
LIFT = {'groundcar': 5, 'suspensor_shuttle': 4, 'suspensor_spotter': 0}


def lifted(build, n):
    def make():
        m = build()
        for b in m.bones:
            b['pivot'] = [b['pivot'][0], b['pivot'][1] + n, b['pivot'][2]]
            for c in b['cubes']:
                c['min'] = [c['min'][0], c['min'][1] + n, c['min'][2]]
        return m
    return make


def lowered(marks, n):
    return lambda p, *rest: marks(p - np.array((0, n, 0)), *rest)


for _name, _n in LIFT.items():
    PALETTES[_name] = {k: dict(v, marks=lowered(v['marks'], _n)) if 'marks' in v else v for k, v in PALETTES[_name].items()}

BUILD = {'groundcar': van, 'suspensor_shuttle': shuttle, 'suspensor_spotter': spotter}
MODELS = {name: vm.settle(lifted(build, LIFT[name])) for name, build in BUILD.items()}

# seats in pixels (right, up, forward): divide by 16 for VehicleKind. width, height: collision box in blocks.
SPECS = {
    'groundcar': {'seats': [(-8, 16, 8), (8, 16, 8), (-8, 16, -7), (8, 16, -7)], 'width': 2.75, 'height': 2.9},
    'suspensor_shuttle': {'seats': [(0, 20, 25), (-12.25, 20, 9), (12.25, 20, 9), (-12.25, 20, -6), (12.25, 20, -6),
                                    (-12.25, 20, -22), (0, 20, -22), (12.25, 20, -22)], 'width': 3.25, 'height': 3.65},
    'suspensor_spotter': {'seats': [(0, 23, -5)], 'width': 2.5, 'height': 3.2},
}
for _name, _spec in SPECS.items():
    _spec['seats'] = [(r, u + LIFT[_name], f) for r, u, f in _spec['seats']]
