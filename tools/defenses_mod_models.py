"""The anti-air turret head, its missile and the hatch of mods-src/dune-defenses: straight boxes only.
Rules of the drawing (Create's own blocks were the guide, nothing was copied): whole pixels, 16 pixels a block,
one texture pixel a model pixel, frames and bands one or two pixels proud, square tubes, no turned box at rest.
Axes: right, up, forward; pixels; the origin is the middle of the bottom of the stowed head (layer 4 of the plan)."""
from vehicles_mod_models import Model, cube

HOUSES = ('atreides', 'harkonnen')
LIFT = 144                    # nine blocks, from the well to the roof
PIVOT = 72                    # height of the axle of the two boxes
HINGE = (40, 144)             # the hatch leaves turn on the edge of the well, at roof level
TUBES = {'atreides': ((-5, 5), (5, 5), (-5, -6), (5, -6)), 'harkonnen': ((-5, -6), (5, -6), (0, 5), (0, -6))}


def both(s, a, b):
    return sorted((s * a, s * b))


def cross(bone, r, w, u0, u1, mat):
    """A square foot with its four corners left out: the guides of the well stand there."""
    cube(bone, -r, r, u0, u1, -w, w, mat)
    cube(bone, -w, w, u0, u1, w, r, mat)
    cube(bone, -w, w, u0, u1, -r, -w, mat)


def frame(bone, x0, x1, u0, u1, z0, z1, t, mat):
    """Four bars round a hole seen from above."""
    cube(bone, x0, x1, u0, u1, z0, z0 + t, mat)
    cube(bone, x0, x1, u0, u1, z1 - t, z1, mat)
    cube(bone, x0, x0 + t, u0, u1, z0 + t, z1 - t, mat)
    cube(bone, x1 - t, x1, u0, u1, z0 + t, z1 - t, mat)


def common(house):
    m = Model()
    for s, n in ((-1, 'l'), (1, 'r')):
        d = m.bone('door' + n, (s * HINGE[0], HINGE[1], 0))
        cube(d, *both(s, 0, 40), 141, 144, -40, 40, 'hatch')
        if house == 'atreides':
            cube(d, *both(s, 0, 2), 144, 145, -40, 40, 'trim')
        else:
            for z in range(-32, 33, 16): cube(d, *both(s, 2, 38), 144, 146, z - 2, z + 2, 'panel')
            cube(d, *both(s, 0, 2), 144, 146, -40, 40, 'steel')
    for i, w in enumerate((20, 16, 12)):                # three square tubes, one in the other, hidden in the body at rest
        b = m.bone(f'mast{i}')
        cube(b, -w, w, 0, 50, -w, w, 'dark' if i % 2 else 'steel')
        cube(b, -w - 1, w + 1, 46, 49, -w - 1, w + 1, 'trim')
    m.bone('lift')
    m.bone('yaw', parent='lift')
    return m


def muzzle(m, q, house, c, n, u):
    """Square tubes in a raised square frame; one missile tip a tube, hidden once it is fired."""
    frame(q, c - 13, c + 13, u, u + 6, -15, 15, 3, 'panel')
    cube(q, c - 8, c + 8, 117, 122, -18, -15, 'steel')       # the hinge of the hat
    cube(q, c - 10, c + 10, u, u + 1, -12, 12, 'dark')
    for i, (x, z) in enumerate(TUBES[house][:4 if house == 'atreides' else 3]):
        frame(q, c + x - 4, c + x + 4, u + 1, u + 4, z - 4, z + 4, 2, 'steel')
        t = m.bone(f'tip{n}{i}', parent='head')
        cube(t, c + x - 1, c + x + 1, u + 1, u + 3, z - 1, z + 1, 'red' if house == 'harkonnen' else 'band')


def atreides():
    m = common('atreides'); B = {b['name']: b for b in m.bones}
    L = B['lift']
    cross(L, 39, 23, 0, 8, 'plate'); cross(L, 40, 24, 3, 6, 'trim')
    y = B['yaw']
    cube(y, -30, 30, 8, 12, -22, 22, 'dark'); cube(y, -22, 22, 8, 12, -30, 30, 'dark')
    # the body: two stepped walls with the boxes free to swing between them
    for s in (-1, 1):
        cube(y, -24, 24, 12, 44, *both(s, 22, 30), 'plate')
        cube(y, -23, 23, 12, 34, *both(s, 30, 34), 'plate')
        cube(y, -22, 22, 12, 24, *both(s, 34, 38), 'panel')
        cube(y, -24, 24, 42, 45, *both(s, 29, 31), 'trim')
        cube(y, -3, 3, 24, 42, *both(s, 34, 35), 'band')
        for x in (-16, 16): cube(y, x - 4, x + 4, 27, 31, *both(s, 34, 35), 'amber')
    cube(y, -24, 24, 12, 36, -22, 22, 'dark')
    for s, n in ((-1, 'l'), (1, 'r')):
        b = m.bone('cheek' + n, parent='yaw')
        cube(b, *both(s, 28, 38), 12, 62, -21, 21, 'plate')
        cube(b, *both(s, 29, 37), 62, 86, -17, 17, 'plate')
        cube(b, *both(s, 30, 36), 86, 94, -11, 11, 'plate')
        cube(b, *both(s, 28, 39), 60, 63, -22, 22, 'trim')
        cube(b, *both(s, 29, 38), 84, 87, -18, 18, 'trim')
        cube(b, *both(s, 38, 39), 18, 56, -17, 17, 'plaque')
        cube(b, *both(s, 38, 40), 15, 18, -18, 18, 'trim')
        cube(b, *both(s, 37, 39), 66, 80, -7, 7, 'steel'); cube(b, *both(s, 39, 40), 69, 77, -4, 4, 'trim')
    k = m.bone('pack', parent='yaw')
    cube(k, -20, 2, 24, 42, -36, -30, 'panel'); cube(k, -19, 1, 42, 50, -34, -30, 'dark')
    for x in (6, 12, 18): cube(k, x, x + 4, 12, 50, -37, -33, 'steel')
    cube(k, 5, 23, 30, 33, -38, -33, 'trim')
    h = m.bone('head', (0, PIVOT, 0), parent='yaw')
    cube(h, -29, 29, 66, 78, -6, 6, 'steel')
    for s, n in ((-1, 'l'), (1, 'r')):
        c = s * 14; q = m.bone('box' + n, parent='head')
        cube(q, c - 12, c + 12, 44, 114, -14, 14, 'plate')
        cube(q, c - 9, c + 9, 41, 44, -10, 10, 'dark')
        for a, b in ((46, 50), (80, 84), (110, 114)): cube(q, c - 13, c + 13, a, b, -15, 15, 'panel')
        for z in (-1, 1): cube(q, c - 2, c + 2, 50, 110, *both(z, 14, 16), 'band')
        for a in (54, 90):
            cube(q, *(both(s, 26, 27)), a, a + 16, -9, 9, 'panel')
        for z in (-1, 1): cube(q, c + 5, c + 8, 92, 102, *both(z, 14, 15), 'amber')
        muzzle(m, q, 'atreides', c, n, 114)
        w = m.bone('hat' + n, (c, 120, -16), parent='head')
        cube(w, c - 14, c + 14, 120, 124, -16, 20, 'plate'); cube(w, c - 14, c + 14, 117, 120, 17, 20, 'plate')
        cube(w, c - 12, c + 12, 124, 128, -14, 15, 'panel'); cube(w, c - 9, c + 9, 128, 131, -11, 9, 'plate')
        cube(w, c - 14, c + 14, 121, 123, 20, 21, 'trim'); cube(w, c - 2, c + 2, 131, 132, -9, 7, 'dark')
    return m


def harkonnen():
    """The same bones and the same outline; stacked black slabs, ribs and hoops, cold slits, no brass."""
    m = common('harkonnen'); B = {b['name']: b for b in m.bones}
    L = B['lift']
    cross(L, 40, 24, 0, 5, 'plate'); cross(L, 38, 22, 5, 8, 'panel')
    y = B['yaw']
    cube(y, -30, 30, 8, 11, -22, 22, 'dark'); cube(y, -22, 22, 8, 11, -30, 30, 'dark')
    for s in (-1, 1):
        cube(y, -24, 24, 11, 46, *both(s, 22, 28), 'plate')
        cube(y, -24, 24, 11, 38, *both(s, 28, 32), 'plate')
        cube(y, -22, 22, 11, 26, *both(s, 32, 36), 'plate')
        for x in (-20, -10, 0, 10, 20):
            cube(y, x - 2, x + 2, 11, 28, *both(s, 36, 38), 'panel'); cube(y, x - 2, x + 2, 28, 40, *both(s, 32, 34), 'panel')
            cube(y, x - 2, x + 2, 40, 48, *both(s, 27, 30), 'panel')
        for x in (-15, 15): cube(y, x - 1, x + 1, 29, 36, *both(s, 32, 33), 'cold')
    cube(y, -24, 24, 11, 36, -22, 22, 'dark')
    for s, n in ((-1, 'l'), (1, 'r')):                   # two stepped horns hold the boxes
        b = m.bone('cheek' + n, parent='yaw')
        for a, c, u0, u1, w in ((28, 36, 11, 28, 18), (28, 38, 28, 62, 21), (29, 38, 62, 80, 17), (30, 37, 80, 94, 12), (31, 36, 94, 106, 7), (32, 35, 106, 114, 3)):
            cube(b, *both(s, a, c), u0, u1, -w, w, 'plate')
        for z in (-20, 20): cube(b, *both(s, 29, 40), 24, 66, z - 2, z + 2, 'panel')
        cube(b, *both(s, 38, 39), 27, 61, -17, 17, 'plaque')
        for u in (70, 86): cube(b, *both(s, 30, 39), u, u + 3, -13 if u == 86 else -18, 13 if u == 86 else 18, 'panel')
    k = m.bone('pack', parent='yaw')
    for x, t in ((-19, 56), (-9, 62), (3, 62), (13, 56)):
        cube(k, x, x + 6, 11, t, -38, -32, 'dark'); cube(k, x - 1, x + 7, 30, 34, -39, -32, 'steel'); cube(k, x, x + 6, t - 6, t, -32, -20, 'dark')
    h = m.bone('head', (0, PIVOT, 0), parent='yaw')
    cube(h, -30, 30, 65, 79, -7, 7, 'dark')
    for s, n in ((-1, 'l'), (1, 'r')):
        c = s * 14; q = m.bone('box' + n, parent='head')
        cube(q, c - 12, c + 12, 46, 114, -14, 14, 'plate')
        cube(q, c - 9, c + 9, 42, 46, -11, 11, 'dark')
        for a in range(48, 109, 10): cube(q, c - 13, c + 13, a, a + 4, -15, 15, 'panel')
        for z in (-1, 1):
            for a in (64, 84): cube(q, c - 1, c + 1, a - 1, a + 3, *both(z, 15, 16), 'cold')
            cube(q, c - 13, c - 9, 92, 104, *both(z, 14, 16), 'red') if s < 0 else cube(q, c + 9, c + 13, 92, 104, *both(z, 14, 16), 'red')
        muzzle(m, q, 'harkonnen', c, n, 114)
        w = m.bone('hat' + n, (c, 120, -16), parent='head')   # a beetle shell in steps, the front edge low
        cube(w, c - 14, c + 14, 120, 124, -16, 21, 'plate'); cube(w, c - 14, c + 14, 116, 120, 17, 21, 'plate')
        cube(w, c - 11, c + 11, 124, 128, -16, 13, 'plate'); cube(w, c - 7, c + 7, 128, 132, -16, 5, 'plate')
        for z in (-12, -3, 6):
            cube(w, c - 12, c + 12, 124, 129 if z < 6 else 128, z, z + 3, 'panel')
        cube(w, c - 2, c + 2, 128, 135, -16, 3, 'panel')
    return m


def missile(house):
    """A square dart, a block and a half long, its nose forward."""
    m = Model(); b = m.bone('body')
    cube(b, -2, 2, -2, 2, -10, 8, 'panel' if house == 'harkonnen' else 'band')
    cube(b, -1, 1, -1, 1, 8, 12, 'red' if house == 'harkonnen' else 'trim')
    cube(b, -3, 3, -3, 3, 2, 4, 'steel' if house == 'harkonnen' else 'plate')
    for s in (-1, 1):
        cube(b, *both(s, 2, 5), -1, 1, -10, -5, 'dark'); cube(b, -1, 1, *both(s, 2, 5), -10, -5, 'dark')
    cube(b, -1, 1, -1, 1, -12, -10, 'amber')
    return m


BUILD = {'atreides': atreides, 'harkonnen': harkonnen}
