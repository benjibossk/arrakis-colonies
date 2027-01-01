"""The buggy of every camp: one chassis, cabin, cage, box and seats; the nose, the tail, the running gear and the look of the
kits are those of the House. Square shapes on purpose: steps, not curves. The Atreides one is buggy() in vehicles_mod_models.
Same space for all: nose at f 40, tail at f -39, tracks or wheels at r 23, cushions at u 17 (VehicleKind.BUGGY)."""
import vehicles_mod_models as vm
from vehicles_mod_models import Model, cube, mirror, pair, track

# The order is the number kept by the entity and the item: only ever add at the end. 0 is what every older buggy is.
HOUSES = ['atreides', 'harkonnen', 'corrino', 'fremen', 'bene_gesserit', 'smugglers', 'choam']

# 11 x 11, painted on a plate: '#' the sign, 'o' its second colour.
EMBLEMS = {
    'atreides': ['...........', '#....#....#', '##..###..##', '###.###.###', '###########', '.#########.', '..#######..', '....###....',
                 '...#####...', '..##.#.##..', '...........'],
    'harkonnen': ['...........', '.###...###.', '##.##.##.##', '#...###...#', '#.#######.#', '##.#o#o#.##', '...#####...', '....###....',
                  '....###....', '.....#.....', '...........'],
    'corrino': ['.....#.....', '.#...#...#.', '..#.###.#..', '...#####...', '..##ooo##..', '##.#ooo#.##', '..##ooo##..', '...#####...',
                '..#.###.#..', '.#...#...#.', '.....#.....'],
    'fremen': ['...........', '#.........#', '##..ooo..##', '###.o.o.###', '.###ooo###.', '.#########.', '..#######..', '...#####...',
               '....###....', '.....#.....', '...........'],
    'bene_gesserit': ['.....#.....', '....###....', '...##.##...', '..##.#.##..', '..#..#..#..', '.##.###.##.', '.#...#...#.', '.#...#...#.',
                      '.#..###..#.', '##..###..##', '...........'],
    'smugglers': ['....ooo....', '...o...o...', '#..o...o..#', '##..ooo..##', '.##.....##.', '..##...##..', '...##.##...', '....###....',
                  '...##.##...', '.o#.....#o.', '.oo.....oo.'],
    'choam': ['.....#.....', '....###....', '...##.##...', '..##.o.##..', '.##.ooo.##.', '##.ooooo.##', '.##.ooo.##.', '..##.o.##..',
              '...##.##...', '....###....', '.....#.....'],
}

TIRE = {'tire': (34, 34, 35), 'lug': (47, 47, 48), 'metal': (100, 104, 104), 'eye': (206, 74, 40), 'glass': (196, 208, 206)}
# coat: the paint; band: the colour of the House; kit, kit2: the plates and the straps of its kits.
PALETTES = {
    'harkonnen': dict(TIRE, coat=(40, 42, 48), pattern='ribs', band=(112, 30, 32), trim=(62, 64, 72), iron=(24, 25, 29), plate=(33, 35, 41),
                      pale=(120, 122, 128), seat=(58, 46, 40), cloth=(70, 30, 30), kit=(30, 32, 38), kit2=(132, 34, 34), steel=(118, 121, 127), tire=(36, 36, 40),
                      metal=(122, 124, 130), glass=(150, 140, 134), ground=(112, 24, 26), sign=(20, 18, 20), sign2=(220, 80, 50)),
    'corrino': dict(TIRE, coat=(206, 200, 184), pattern='plain', band=(84, 48, 106), trim=(188, 148, 58), iron=(44, 36, 52), plate=(190, 184, 168),
                    pale=(228, 224, 212), seat=(76, 42, 94), cloth=(94, 52, 118), kit=(224, 219, 206), kit2=(196, 154, 58),
                    ground=(70, 38, 90), sign=(214, 170, 70), sign2=(70, 38, 90)),
    'fremen': dict(TIRE, coat=(160, 132, 88), pattern='dust', band=(140, 66, 38), trim=(107, 81, 56), iron=(70, 62, 52), plate=(126, 104, 74),
                   pale=(190, 166, 120), seat=(96, 70, 46), cloth=(190, 162, 116), kit=(122, 112, 88), kit2=(78, 58, 40), metal=(108, 100, 88),
                   lug=(150, 124, 84), ground=(186, 158, 106), sign=(140, 62, 36), sign2=(222, 190, 120)),
    'bene_gesserit': dict(TIRE, coat=(36, 31, 42), pattern='plain', band=(74, 54, 94), trim=(150, 150, 162), iron=(22, 19, 26), plate=(46, 40, 54),
                          pale=(176, 176, 188), seat=(64, 48, 78), cloth=(60, 44, 76), kit=(42, 36, 50), kit2=(164, 164, 176),
                          metal=(126, 126, 138), ground=(28, 24, 34), sign=(206, 204, 214), sign2=(150, 130, 180)),
    'smugglers': dict(TIRE, coat=(122, 116, 100), pattern='patch', band=(176, 104, 54), trim=(150, 96, 56), iron=(52, 48, 44), plate=(104, 100, 90),
                      pale=(150, 146, 132), seat=(106, 70, 42), cloth=(128, 114, 78), kit=(92, 104, 112), kit2=(176, 106, 58),
                      patch=(70, 90, 104), hazard=(190, 156, 62), ground=(50, 42, 36), sign=(222, 206, 160), sign2=(190, 112, 60)),
    'choam': dict(TIRE, coat=(196, 192, 180), pattern='plain', band=(198, 112, 46), trim=(184, 104, 44), iron=(50, 50, 52), plate=(186, 182, 170),
                  pale=(214, 210, 200), seat=(72, 66, 60), cloth=(150, 140, 120), kit=(206, 202, 190), kit2=(204, 116, 46),
                  ground=(54, 54, 58), sign=(206, 124, 56), sign2=(226, 222, 210)),
}


class Frame:
    """What no House changes. Every box of the body goes through box() or two()."""

    def __init__(self, arm='iron'):
        self.m = m = Model()
        self.gear = gear = m.bone('gear')
        self.steer = [m.bone('steer_right', (23, 9, 22)), m.bone('steer_left', (-23, 9, 22))]
        cube(gear, -8, 8, 13, 17, -33, 32, 'iron')
        for f in (22, -22):
            pair(gear, (8, 13), (8, 16), (f - 5, f + 5), 'metal')           # drum, then the arm to the wheel
            pair(gear, (12.6, 20), (7, 12), (f - 3, f + 3), arm)
        self.body = m.bone('body')
        box, two = self.box, self.two
        box((-15, 15), (15.2, 17), (-34, 36), 'iron')
        box((-14.5, 14.5), (16.4, 17.4), (-15, 17), 'dark')
        for r0, r1, f in ((-9.8, -1.6, 7), (1.6, 9.8, 7), (-9.8, -1.6, -8), (1.6, 9.8, -8)):
            box((r0, r1), (15.6, 17), (f - 3, f + 4.5), 'seat')
            box((r0 + 0.3, r1 - 0.3), (17, 27), (f - 4.2, f - 2.3), 'seat')
        box((-8.4, -2.6), (25, 26), (14.6, 15.6), 'iron')
        box((-6, -5), (20, 25), (15, 16), 'metal')
        box((-14, 14), (20, 26.4), (16.4, 19), 'iron')
        # open middle: sill, square posts, the cage and its ring
        two((15.6, 17.4), (17, 22), (-16, -2), 'coat')
        two((15.4, 17.8), (22, 23.2), (-16, -2), 'trim')
        two((14.4, 16), (23.2, 40), (-15.8, -14), 'metal')
        two((13.6, 15.4), (39.6, 41.2), (-30, 14), 'metal')
        for f in (-15, -2, 10):
            box((-13.8, 13.8), (39.8, 41), (f - 0.8, f + 0.8), 'metal')
        for f in (-15, -2):
            box((-5, 5), (40.6, 42.4), (f - 1, f + 1), 'trim')
        two((5, 7), (40.6, 42.4), (-13, -4), 'trim')
        two((3.4, 5.6), (40.7, 42.3), (-14.6, -12), 'trim')
        two((3.4, 5.6), (40.7, 42.3), (-5, -2.4), 'trim')
        two((6.8, 14), (40.2, 41.4), (-9.4, -7.6), 'metal')
        box((-2.4, 2.4), (42.2, 43.6), (-3.8, -1), 'iron')
        two((1.4, 2.6), (43.4, 47), (-3.4, -1.8), 'iron')
        self.bag, self.tank, self.armor = [m.bone('kit_' + k) for k in ('bag', 'tank', 'armor')]

    def box(self, r, u, f, mat, bone=None):
        cube(bone or self.body, r[0], r[1], u[0], u[1], f[0], f[1], mat)

    def two(self, r, u, f, mat, bone=None):
        pair(bone or self.body, r, u, f, mat)

    def cab(self, visor=0.0, side=(29.4, 36), post='coat', wide=17.4, lintel='coat', arch=0):
        """The cabin: one sloped windscreen of two panes between shoulders that come down in steps, a window in each flank.
        visor: the share of the windscreen closed from the top; arch: top of the wheel arches, where tall wheels turn."""
        box, two, m = self.box, self.two, self.m
        w = wide - 1.2
        low = arch or 17
        two((wide - 1.6, wide), (17, 28.6), (-2, 11.6 if arch else 19), 'coat')
        if arch:
            belly = self.body['cubes'][0]                                   # narrower between the wheels, which turn
            assert belly['min'] == [-15, 15.2, -34], belly
            belly['size'][2] = 45
            box((-11.4, 11.4), (15.2, 17), (11, 28.6), 'iron')
            box((-15, 15), (15.2, 17), (28.6, 36), 'iron')
            two((wide - 1.6, wide), (arch, 28.6), (11.6, 19), 'coat')
            two((11, 12.4), (16.8, arch + 0.6), (10.8, 27.6), 'iron')
            two((13.2, wide), (arch, arch + 1), (11.4, 27), 'iron')
        for f0, f1, u0, u1 in ((-2, 14, 28.4, side[0]), (-2, 14, side[1], 38), (-2, 4, *side), (12.4, 14, *side)):
            two((w - 1.6, w), (u0, u1), (f0, f1), 'coat')
        two((w - 1.4, w - 0.3), side, (4, 12.4), 'glass')
        box((-w, w), (37.8, 39.6), (-2.4, 15), 'coat')
        for f0, f1, top in ((13.6, 18, 38.2), (17.8, 22.4, 35), (22.2, 27.6, 31.4)):                 # shoulders
            two((w - 3, w), (low, top), (f0, f1), 'coat')
        at = lambda t: (38 - 9.4 * t, 14.6 + 11.6 * t)                      # down the windscreen, 0 to 1
        r, width = (w - 2) / 2, w - 2.6
        if visor:
            mirror(m, (r, *at(0)), (r, *at(visor)), width, 1.4, lintel)
        mirror(m, (r, *at(visor)), (r, *at(1)), width, 1, 'glass')
        vm.panel(m, (0, *at(0)), (0, *at(1)), 1.8, 1.8, post)
        box((-w + 2.6, w - 2.6), (26.4, 29), (25.4, 27.4), 'coat')

    def grille(self, mat, rs=(5, 10), us=()):
        """Armour before the windscreen: bars that follow it."""
        for r in rs:
            mirror(self.m, (r, 40, 15), (r, 30, 27.4), 1.4, 1.4, mat, (1, 0, 0), ('kit_armor', 'kit_armor'))
        for u in us:
            f = 15.6 + (39.2 - u) * 1.24
            self.box((-13.6, 13.6), (u - 0.7, u + 0.7), (f - 0.7, f + 0.7), mat, self.armor)

    def emblem(self, u, f, r=17.4, size=11, mat='emblem'):
        """The sign on both flanks: one plate, painted."""
        self.two((r, r + 1), (u, u + size), (f, f + size), mat)

    def wheels(self, r=23, width=10, radius=10, hub='metal', make=None):
        for side, steer in ((1, self.steer[0]), (-1, self.steer[1])):
            lr = 'right' if side > 0 else 'left'
            for name, f, parent in (('front', 22, steer['name']), ('rear', -22, None)):
                (make or tall_wheel)(self.m, 'wheel_%s_%s' % (name, lr), parent, side * r, radius, f, width, radius, hub)


def tall_wheel(m, name, parent, r, u, f, width, radius, hub):
    """A square sand tyre: the corners of an octagon, a few big lugs, a wide hub."""
    w = m.bone(name, (r, u, f), parent=parent)
    h, cut = width / 2, round(radius * 0.4)
    cube(w, r - h, r + h, u - radius + 0.6, u + radius - 0.6, f - radius + cut, f + radius - cut, 'tire')
    cube(w, r - h + 0.1, r + h - 0.1, u - radius + cut, u + radius - cut, f - radius + 0.6, f + radius - 0.6, 'tire')
    c = cut / 2 + 0.4
    cube(w, r - h + 0.3, r + h - 0.3, u - radius + c, u + radius - c, f - radius + c, f + radius - c, 'tire')
    for s in (-1, 1):
        a, b = sorted((s * (radius - 1), s * radius))
        cube(w, r - h + 0.6, r + h - 0.6, u + a, u + b, f - 1.5, f + 1.5, 'lug')
        cube(w, r - h + 0.6, r + h - 0.6, u - 1.5, u + 1.5, f + a, f + b, 'lug')
        k = radius - c - 0.8
        for t in (-1, 1):
            a, b = sorted((s * k, s * (k + 1.5)))
            p, q = sorted((t * k, t * (k + 1.5)))
            cube(w, r - h + 0.6, r + h - 0.6, u + a, u + b, f + p, f + q, 'lug')
    cube(w, r - h - 0.6, r + h + 0.6, u - radius * 0.5, u + radius * 0.5, f - radius * 0.5, f + radius * 0.5, hub)
    cube(w, r - h - 1.2, r + h + 1.2, u - 2, u + 2, f - 2, f + 2, 'iron')


def spiked_ball(m, name, parent, r, u, f, width, radius, hub):
    """The ball wheels of the Harkonnen: a sphere in steps, a red seam, blunt spikes."""
    w = m.bone(name, (r, u, f), parent=parent)
    R = radius - 1.2

    def block(a, b, c, mat):
        cube(w, r - a, r + a, u - b, u + b, f - c, f + c, mat)
    block(R * 0.62, R, R * 0.5, 'coat')
    block(R * 0.62, R * 0.5, R, 'coat')
    block(R * 0.62, R * 0.8, R * 0.8, 'coat')
    block(R * 0.9, R * 0.62, R * 0.62, 'coat')
    block(1.1, R + 0.4, R * 0.5 + 0.3, 'band')
    block(1.1, R * 0.5 + 0.3, R + 0.4, 'band')
    block(1.1, R * 0.8 + 0.4, R * 0.8 + 0.4, 'band')
    block(R * 0.9 + 0.8, 2.4, 2.4, hub)
    for a in (-3.6, 3.6):
        for s in (-1, 1):
            p, q = sorted((s * (R - 0.2), s * radius))
            cube(w, r + a - 0.9, r + a + 0.9, u + p, u + q, f - 0.9, f + 0.9, 'metal')
            cube(w, r + a - 0.9, r + a + 0.9, u - 0.9, u + 0.9, f + p, f + q, 'metal')
            k = R * 0.8 - 0.3
            for t in (-1, 1):
                p, q = sorted((s * k, s * (k + 1.5)))
                d, e = sorted((t * k, t * (k + 1.5)))
                cube(w, r + a - 0.9, r + a + 0.9, u + p, u + q, f + d, f + e, 'metal')


def crawlers(b, cover):
    """Square tracks: a long flat loop, its ends stepped; cover(sided, f, s) dresses the outside."""
    m = b.m
    for side, steer in ((1, b.steer[0]), (-1, b.steer[1])):
        lr = 'right' if side > 0 else 'left'
        for name, f, parent in (('front', 22, steer['name']), ('rear', -22, None)):
            t = m.bone('track_%s_%s' % (name, lr), (side * 23, 0, f), parent=parent)

            def sided(r0, r1, u0, u1, f0, f1, mat, t=t, side=side, f=f):
                a, z = sorted((side * r0, side * r1))
                cube(t, a, z, u0, u1, f + f0, f + f1, mat)
            sided(18, 28, 0.6, 11.4, -11, 11, 'tire')
            sided(18.1, 27.9, 2.6, 9.4, -14, 14, 'tire')
            for k in range(6):
                sided(17.7, 28.3, 0, 12, -10 + k * 4 - 1, -10 + k * 4 + 1, 'lug')
            for s in (-1, 1):
                a, z = sorted((s * 13, s * 14.8))
                sided(17.7, 28.3, 4.8, 7.2, a, z, 'lug')
            for k, at in (('nose', 9), ('tail', -9)):
                w = m.bone('wheel_%s_%s_%s' % (name, k, lr), (side * 23, 6, f + at), parent=parent)
                a, z = sorted((side * 27, side * 29))
                cube(w, a, z, 3.4, 8.6, f + at - 2.6, f + at + 2.6, 'metal')
            cover(sided, 1 if f > 0 else -1)


def harkonnen():
    """Black, heavy, rounded in big steps, red bands, spiked balls for wheels (Harkonnen buggy of Dune: Awakening)."""
    b = Frame('coat')
    box, two = b.box, b.two
    b.wheels(radius=10.4, make=spiked_ball)
    b.cab(visor=0.4, side=(31, 35), lintel='band', arch=21.4)
    box((-13.2, 13.2), (17, 21.8), (19, 34), 'coat')
    box((-17.6, 17.6), (17, 24.6), (33.4, 36), 'coat')
    box((-17.6, 17.6), (21.6, 24.6), (19, 33.6), 'coat')                    # nose: three steps to a blunt snout
    box((-16, 16), (24.4, 28.2), (18.8, 32), 'coat')
    box((-14, 14), (18, 23), (35.8, 39.4), 'coat')
    box((-18.2, 18.2), (21.5, 25.6), (27, 30), 'band')
    box((-9, 9), (19, 22), (39, 40), 'iron')
    for r in (-6.6, -2.2, 2.2, 6.6):
        box((r - 1, r + 1), (18.6, 22.4), (39.4, 40.6), 'band')
    two((11, 13.4), (19.4, 21.6), (39, 40), 'eye')
    box((-17.8, 17.8), (20, 33), (-36, -16), 'coat')                    # tail: a fat shell
    box((-15.6, 15.6), (32.8, 37), (-35, -16.2), 'coat')
    box((-11.6, 11.6), (36.8, 38.8), (-33.6, -16.4), 'coat')
    box((-14, 14), (17, 30), (-38.4, -35.8), 'iron')
    for u in (20, 23, 26):
        box((-10, 10), (u, u + 1.4), (-39.4, -38), 'band')
    two((17.2, 19), (18, 35), (-19.4, -15.4), 'band')                   # collar and its two flaring wings
    two((15, 17), (33, 39), (-19.2, -15.6), 'band')
    two((17.4, 19.4), (24, 36), (-39.6, -33), 'coat')
    two((18.6, 20.6), (28, 40), (-41, -36), 'coat')
    two((12, 14), (31, 33), (-37, -35.8), 'eye')
    b.emblem(20.6, -31.6, 17.8)
    k = b.armor                                                         # thick lames and spikes
    for i in range(3):
        two((17.4 + i * 0.7, 19.4 + i * 0.7), (27.6 - i * 3, 31 - i * 3), (-1, 26), 'steel', k)
    for f in (3, 11, 19):
        two((20, 23), (22.4, 24.4), (f - 1, f + 1), 'metal', k)
    box((-17, 17), (15, 20), (39.6, 42), 'steel', k)
    for r in (-12, -4, 4, 12):
        box((r - 1.2, r + 1.2), (16.2, 18.8), (41.8, 45), 'metal', k)
    b.grille('kit2', (7.4,), (31.4,))
    k = b.bag                                                           # two iron crates
    for f0, f1, h in ((-25.6, -17.6, 46), (-35, -27, 44)):
        box((-11, 11), (38.7, h), (f0, f1), 'kit', k)
        two((5, 7), (38.5, h + 0.5), (f0 - 0.5, f1 + 0.5), 'kit2', k)
    k = b.tank                                                          # a fat drum with a red belt
    two((18, 22.6), (17.6, 26.4), (-14, -4), 'kit', k)
    two((17.9, 23.4), (19.4, 24.6), (-13, -5), 'kit', k)
    two((17.8, 23.9), (17.3, 26.7), (-10.2, -7.8), 'kit2', k)
    return b.m


def corrino():
    """White and gold under purple hangings; a tall stepped prow with the lion on it, wheels with gold hubs."""
    b = Frame('trim')
    box, two = b.box, b.two
    b.wheels(hub='trim')
    b.cab(post='trim', arch=20.8)
    box((-13.2, 13.2), (17, 21.2), (19, 34), 'coat')
    box((-17, 17), (21, 24), (19, 34), 'coat')
    box((-13, 13), (17.4, 26), (18.8, 37), 'coat')
    box((-9, 9), (18, 27), (18.6, 39), 'coat')
    box((-17.4, 17.4), (23.6, 25), (19.2, 34.4), 'trim')
    box((-9.4, 9.4), (26.6, 27.4), (20, 39.4), 'trim')
    box((-5.5, 5.5), (15.4, 26.4), (38.8, 40), 'emblem')
    two((10, 12.4), (19, 22), (36.8, 37.8), 'lamp')
    box((-16.8, 16.8), (39.4, 40.6), (-1, 16.4), 'band')                # canopy
    box((-17.2, 17.2), (38.4, 39.6), (15.2, 17), 'trim')
    box((-17, 17), (19, 36), (-37, -16), 'coat')                        # tail: a square pavilion
    box((-15, 15), (35.8, 38.6), (-36, -16.2), 'coat')
    box((-17.6, 17.6), (35, 36.6), (-37.6, -15.6), 'trim')
    box((-17.6, 17.6), (18.6, 20.2), (-37.6, -15.6), 'trim')
    box((-10, 10), (21, 34), (-38.2, -36.8), 'band')
    two((16, 18.6), (18, 44), (-38.6, -36), 'trim')                     # two standards at the corners
    two((15.4, 19.2), (43.6, 46), (-39.2, -35.4), 'trim')
    two((11, 14), (22, 24), (-38, -36.8), 'eye')
    two((16.8, 17.8), (20.2, 35), (-33.6, -20), 'band')                 # hangings on the flanks
    b.emblem(22, -32.3, 17.4)
    for s, (f0, f1) in ((1, (12, 32)), (-1, (-32, -12))):               # straight mudguards
        bone = b.m.bone('guard_' + 'fr'[s < 0])
        two((17.6, 28), (21, 22.6), (f0, f1), 'coat', bone)
        two((27, 28.4), (20.4, 22), (f0 - 0.4, f1 + 0.4), 'trim', bone)
    k = b.armor                                                         # a row of tall shields
    for f in (0, 8.6, 17.2, 25.8):
        two((17.2, 19), (21.2 if f else 16.8, 28.2), (f - 1, f + 6.4), 'kit', k)
        two((18.6, 19.8), (22.4, 26), (f + 1.6, f + 3.8), 'kit2', k)
    box((-16, 16), (14.6, 17.6), (38.6, 41), 'kit2', k)
    two((7, 15.6), (17, 25), (38.6, 40.4), 'kit', k)
    b.grille('kit2', (3.4, 7.4, 11.4))
    k = b.bag                                                           # coffers
    box((-11.6, 11.6), (38.5, 44), (-34.6, -18), 'cloth', k)
    box((-10, 10), (43.8, 45.6), (-33.6, -19), 'cloth', k)
    for f in (-31, -23):
        box((-12.2, 12.2), (38.4, 46.2), (f - 0.8, f + 0.8), 'kit2', k)
    k = b.tank                                                          # two upright urns
    for f in (-12.4, -6.2):
        two((18, 22.6), (18.4, 25.4), (f - 2.5, f + 2.5), 'kit', k)
        two((18.8, 21.8), (25.2, 27.4), (f - 1.5, f + 1.5), 'kit2', k)
        two((17.9, 23), (21, 22.4), (f - 2.8, f + 2.8), 'kit2', k)
    return b.m


def fremen():
    """Sand, patched hide and canvas: a low bare nose, pipes of a stillsuit, a tent over the tail, tyres bound in cloth."""
    b = Frame('trim')
    box, two = b.box, b.two
    b.wheels(width=11, hub='cloth')
    b.cab(post='trim', arch=20.8)
    box((-13.2, 13.2), (17, 21), (19, 37), 'coat')
    box((-15, 15), (20.8, 22), (19, 37), 'coat')
    box((-12, 12), (21.8, 25), (18.8, 32), 'coat')
    box((-9, 9), (17.6, 21), (36.8, 39), 'iron')
    for u in (18, 19.8):
        box((-11, 11), (u, u + 1), (38.6, 39.8), 'metal')
    two((14.8, 17), (21, 23), (19, 40), 'trim')                       # bare rails carry the nose
    two((15, 17), (22.8, 26), (30, 32), 'trim')
    two((11, 14), (19, 21.6), (36.6, 38), 'lamp')
    two((12, 14), (22, 24), (19.2, 33), 'iron')                         # pipes of the still
    two((12, 14), (17.6, 24), (33, 35), 'iron')
    box((-15.6, 15.6), (39.4, 40.6), (-1, 17), 'cloth')                 # canvas over the roof
    box((-15, 15), (37.6, 39.6), (15.8, 17.4), 'cloth')
    box((-16.4, 16.4), (18, 24), (-36, -16), 'coat')
    two((14.6, 16.2), (24, 34), (-36, -34), 'trim')
    two((14.6, 16.2), (24, 34), (-18, -16), 'trim')
    box((-16.4, 16.4), (27, 33), (-35.6, -16.4), 'cloth')               # the tent, in steps
    box((-13.4, 13.4), (32.8, 36), (-36.2, -16.2), 'cloth')
    box((-8.6, 8.6), (35.8, 38.4), (-36.8, -16.2), 'cloth')
    box((-14, 14), (23.8, 27.2), (-35, -16.6), 'dark')
    box((-9, 9), (24, 32.6), (-37, -35.4), 'dark')
    for f in (-31, -21):
        two((16.2, 17.2), (23, 33.4), (f - 0.8, f + 0.8), 'trim')
    two((11.6, 13.6), (20, 22), (-37, -35.8), 'eye')
    b.emblem(17.4, 1.5, 17.2)
    k = b.armor                                                         # slabs of spice-hide laced on
    for i, f in enumerate((13.4, 20.6, 27.8)):
        two((17, 19), (21.2, 27.4 - i * 1.2), (f, f + 6.4), 'kit', k)
        two((18.6, 19.6), (24 - i * 1.2, 25.4 - i * 1.2), (f - 0.4, f + 6.8), 'kit2', k)
    for f in (-25, -32.6):
        two((16.2, 18.6), (21.2, 27), (f, f + 6.6), 'kit', k)
        two((18.2, 19.2), (23, 24.4), (f - 0.4, f + 7), 'kit2', k)
    box((-14, 14), (15, 23), (39.6, 41.4), 'kit', k)
    two((5, 6.6), (14.6, 23.4), (41, 42), 'kit2', k)
    b.grille('kit2', (), (35, 31.6))
    k = b.bag                                                           # rolled mats and bundles
    box((-12, 12), (38.3, 42.6), (-24.6, -18), 'cloth', k)
    box((-11, 11), (38.2, 41.6), (-35.4, -26), 'pale', k)
    box((-7, 7), (41.4, 44.6), (-33.6, -27), 'kit', k)
    for r in (-8.4, 0, 8.4):
        box((r - 0.7, r + 0.7), (38, 43.1), (-25, -17.6), 'kit2', k)
    two((4, 5.4), (38, 45), (-35.8, -25.6), 'kit2', k)
    k = b.tank                                                          # water skins
    for f in (-12.6, -6):
        two((17.9, 21.6), (17, 24), (f - 2.7, f + 2.7), 'pale', k)
        two((18.4, 21), (23.8, 26.6), (f - 1.4, f + 1.4), 'kit2', k)
    return b.m


def bene_gesserit():
    """Black and violet, thin silver lines, a pointed arch in steps; skirts hide the tracks."""
    b = Frame('iron')
    box, two = b.box, b.two

    def cover(sided, s):
        sided(28, 29.6, 2, 9, -13, 13, 'coat')
        sided(17.6, 29.4, 9, 13, -12.6, 12.6, 'coat')
        sided(18.6, 28.4, 12.8, 15.4, -8, 8, 'coat')
        sided(21, 26, 15.2, 17, -4, 4, 'coat')
        sided(29.2, 30.2, 3, 4, -12, 12, 'trim')
        sided(29.2, 30.2, 4, 12, -0.8, 0.8, 'trim')
    crawlers(b, cover)
    b.cab(visor=0.3, side=(29.4, 34.6), lintel='band')
    for i, (r, u, f) in enumerate(((16.6, 22, 30), (12.6, 24.4, 34), (8.4, 26, 37), (4.4, 27.2, 39.6))):     # prow: an arch lying down
        box((-r, r), (17 + i * 0.2, u), (18.8 - i * 0.1, f), 'coat')
        box((-r - 0.3, r + 0.3), (17.6 + i * 0.2, 18.6 + i * 0.2), (19, f + 0.4), 'trim')
    box((-1, 1), (26.8, 28), (20, 40), 'trim')
    two((9.4, 11.8), (20.6, 22.4), (33.6, 34.5), 'lamp')
    box((-11, 11), (39.4, 41), (-1, 14.6), 'coat')                      # roof and its crest
    box((-3.4, 3.4), (40.8, 43), (0, 14), 'band')
    for i, (r, u) in enumerate(((17, 32), (14, 35.4), (10.4, 38))):     # tail: a vault
        box((-r, r), (18 + i * 0.1, u), (-37 + i * 0.3, -16 - i * 0.1), 'coat')
    two((16.6, 17.6), (19, 31), (-36, -17), 'band')
    for f in (-36.4, -17.4):
        two((17, 18.2), (18, 32.4), (f - 0.6, f + 0.6), 'trim')
    box((-9, 9), (19, 30), (-38, -36.6), 'iron')
    box((-5.5, 5.5), (22, 33), (-38.8, -37.6), 'emblem')
    two((12, 14), (27, 30), (-38, -36.6), 'eye')
    b.emblem(20, -32.4, 17.2)
    k = b.armor                                                         # narrow upright slabs, a silver edge
    for f in (-1, 5, 11, 17, 23):
        h = 28.4 if f < 15 else 24.4
        two((17, 18.8), (17, h), (f, f + 5), 'kit', k)
        two((18.4, 19.4), (17.6, h - 0.8), (f + 2, f + 3), 'kit2', k)
    for r, u in ((13, 22), (8.6, 24), (4.2, 26)):
        two((r - 3.8, r), (15, u), (40 - r * 0.16, 42 - r * 0.16), 'kit', k)
    box((-0.9, 0.9), (14.6, 27), (40.4, 42.6), 'kit2', k)
    b.grille('kit2', (3, 10.4))
    k = b.bag                                                           # one long trunk
    box((-9.6, 9.6), (37.9, 42.8), (-35, -18), 'kit', k)
    box((-6.4, 6.4), (42.6, 45), (-34.4, -18.6), 'cloth', k)
    for f in (-33, -20):
        box((-10.2, 10.2), (37.7, 43.3), (f - 0.6, f + 0.6), 'kit2', k)
    k = b.tank                                                          # slim paired tubes
    for u in (17.6, 22.2):
        two((18, 21.8), (u, u + 3.8), (-15, -3.6), 'kit2', k)
        for f in (-13.4, -6.4):
            two((17.9, 22.2), (u - 0.3, u + 4.1), (f, f + 1.6), 'kit', k)
    return b.m


def smugglers():
    """Scrap: bare plates, hazard stripes, a cut-off nose, an open bed between two big hoops (contraband buggy of Dune: Awakening)."""
    b = Frame('metal')
    box, two = b.box, b.two

    def cover(sided, s):
        sided(28, 29.8, 2.6, 10.4, -12, 12, 'hazard')
        sided(18, 29, 11.6, 13, -6 * s - 7, -6 * s + 7, 'plate')
        sided(20, 27, 6, 13.6, s * 14.6 - 1, s * 14.6 + 1, 'plate')
    crawlers(b, cover)
    b.cab(post='metal')
    box((-16.4, 16.4), (17, 26), (19, 31), 'coat')                      # short flat face
    box((-13, 13), (17.4, 23.4), (30.8, 35), 'plate')
    box((-14.6, 14.6), (26, 27.2), (20, 30.4), 'patch')
    two((16, 17.4), (18, 24.6), (20, 30), 'hazard')
    box((-10, 10), (18.4, 22.4), (34.6, 35.8), 'iron')
    for r in (-7, -3.5, 0, 3.5, 7):
        box((r - 0.8, r + 0.8), (18.2, 22.6), (35.2, 36.6), 'metal')
    box((-16, 16), (14.6, 17.2), (34, 39), 'hazard')                    # bumper
    two((13.4, 16), (19, 23), (30.6, 33), 'lamp')
    two((16.8, 19.8), (30, 35), (14, 16), 'metal')                      # mirrors
    two((11, 13), (39.4, 42), (0, 15), 'metal')                         # roof rack
    for f in (1, 7.5, 14):
        box((-12.6, 12.6), (41, 42.4), (f - 0.8, f + 0.8), 'metal')
    box((-16, 16), (18, 24), (-37, -16), 'coat')                        # open bed
    box((-15, 15), (24, 36.4), (-25, -16.2), 'coat')
    box((-13, 13), (36.2, 38.4), (-25.2, -16.4), 'patch')
    box((-15.6, 15.6), (24, 25.2), (-37, -25), 'plate')
    two((15, 16.4), (25, 33), (-24, -17), 'patch')
    for f0, f1, u0, u1 in ((-39, -36.6, 25, 35), (-27, -24.6, 25, 35), (-37, -26.4, 34.8, 37.4), (-37, -26.4, 23, 25.6)):
        two((15.6, 18), (u0, u1), (f0, f1), 'metal')                    # square hoops
    box((-15, 15), (19, 22.6), (-38, -36.8), 'hazard')
    two((11, 14), (25.4, 27.4), (-38, -36.4), 'eye')
    box((11, 12), (38.4, 52), (-24.4, -23.4), 'iron')                   # aerial
    b.emblem(17.3, 2, 17.3)
    k = b.armor                                                         # nothing matches
    two((17.2, 19), (16.6, 27.6), (13.6, 21), 'kit', k)
    two((17.4, 19.6), (15.8, 24), (20.6, 31), 'kit2', k)
    two((17, 18.6), (17, 25), (-25, -17), 'kit2', k)
    two((16.2, 18.2), (16.4, 23.4), (-36, -25.6), 'kit', k)
    box((-15, 1), (17.4, 26), (36.4, 38.4), 'kit', k)
    box((1.4, 15), (17.2, 23.4), (36.6, 38.8), 'kit2', k)
    box((-4, 10), (19, 21), (38.2, 39.8), 'metal', k)
    b.grille('metal', (8,), (35, 31.4))
    k = b.bag                                                           # a stacked bed: crates, a keg, a tarpaulin
    box((-13, -2), (25, 37), (-35.6, -26.4), 'cloth', k)
    box((-1, 12), (25, 33), (-35.4, -26.6), 'seat', k)
    box((1, 10), (32.8, 41), (-34.6, -27.4), 'kit2', k)
    box((-12, -4), (36.8, 42), (-34.6, -27.6), 'kit', k)
    box((-11, 9), (38.2, 42), (-24.6, -18), 'cloth', k)
    for f in (-33, -29):
        box((-13.5, 12.5), (24.9, 33.5), (f - 0.6, f + 0.6), 'iron', k)
    k = b.tank                                                          # three cans, one not like the others
    for i, f in enumerate((-14.2, -10.4, -6.6)):
        mat = ('kit2', 'kit', 'kit2')[i]
        two((17.9, 21.8), (17.2, 25 - i % 2), (f, f + 3.2), mat, k)
        two((19, 20.8), (24, 26.2 - i % 2), (f + 0.8, f + 2.4), 'iron', k)
    two((17.7, 22.3), (20.4, 21.6), (-14.6, -3), 'iron', k)
    return b.m


def choam():
    """Clean ivory containers with orange edges, big covers over the tracks (CHOAM buggy of Dune: Awakening)."""
    b = Frame('plate')
    box, two = b.box, b.two

    def cover(sided, s):
        sided(28, 30, 2.4, 9.6, -9, 9, 'plate')
        sided(17.8, 29.8, 9.4, 13.6, -7 - s, 7 - s, 'plate')
        sided(29.6, 30.4, 4.6, 7.4, -6, 6, 'iron')
        sided(29.5, 30.5, 9.8, 11, -6, 6, 'band')
    crawlers(b, cover)
    b.cab(post='iron')
    box((-17, 17), (19, 26), (19, 33), 'coat')                          # hexagonal nose, in steps
    box((-14.6, 14.6), (17, 28), (18.8, 31), 'coat')
    box((-14, 14), (18, 24), (32.8, 38), 'coat')
    box((-17.5, 17.5), (21.6, 23), (19.2, 33.4), 'iron')
    box((-12, 12), (19.4, 22.4), (37.6, 39), 'iron')
    for s in (-1, 1):
        a, c = sorted((s * 12, s * 14.6))
        box((a, c), (17.4, 24.6), (37, 39.4), 'band')
    two((8, 11), (20, 21.8), (38.6, 39.6), 'lamp')
    box((-12, 12), (39.4, 40.8), (0, 14), 'pale')
    box((-17.4, 17.4), (22, 34), (-36.4, -16), 'coat')                  # tail: a container held in a six-sided frame
    box((-14.4, 14.4), (18, 37), (-36, -16.2), 'coat')
    box((-11, 11), (36.8, 38.6), (-34, -18), 'pale')
    for f in (-37.6, -18.4):
        two((16.6, 18.4), (21, 35), (f - 1, f + 1), 'band')
        two((13.6, 17), (34, 37.8), (f - 0.9, f + 0.9), 'band')
        two((13.6, 17), (18, 22), (f - 0.9, f + 0.9), 'band')
    box((-13, 13), (20, 35), (-37.4, -36), 'iron')
    box((-10.6, 10.6), (22, 33), (-38.6, -37), 'pale')
    box((-4, 4), (23.4, 25), (-39.4, -38.4), 'band')
    two((11, 13), (30, 33), (-38.2, -37), 'eye')
    b.emblem(22.6, -33.4, 17.2)
    k = b.armor                                                         # large clean plates, orange bolts
    for f0, f1, u1 in ((-1, 15, 28), (16, 32, 26.6)):
        two((17.2, 19.2), (18.6, u1), (f0, f1), 'kit', k)
        two((18, 20), (20.6, u1 - 2), (f0 + 2, f1 - 2), 'kit', k)
        for f in (f0 + 3.4, f1 - 5):
            two((19.6, 20.6), (22, 23.8), (f, f + 1.8), 'kit2', k)
    box((-15, 15), (15.4, 23.6), (39.6, 41.6), 'kit', k)
    two((9, 12), (17, 22), (41.2, 42.4), 'kit2', k)
    b.grille('kit', (8,), (33.4,))
    k = b.bag                                                           # four numbered containers
    for r0, r1 in ((-12, -0.5), (0.5, 12)):
        for f0, f1 in ((-34.6, -26.8), (-25.8, -18)):
            box((r0, r1), (38.5, 44.6), (f0, f1), 'kit', k)
            box((r0 - 0.3, r1 + 0.3), (40.8, 42), (f0 - 0.3, f1 + 0.3), 'kit2', k)
    k = b.tank                                                          # one square canister
    two((18, 22.4), (17.4, 26), (-15, -4), 'kit', k)
    for f in (-15.3, -5.5):
        two((17.9, 22.8), (17.1, 26.3), (f, f + 1.8), 'kit2', k)
    two((19.2, 21.2), (25.8, 27.6), (-11, -8), 'iron', k)
    return b.m


BUILD = {'atreides': vm.buggy, 'harkonnen': harkonnen, 'corrino': corrino, 'fremen': fremen, 'bene_gesserit': bene_gesserit,
         'smugglers': smugglers, 'choam': choam}
BUGGIES = {house: vm.settle(BUILD[house]) for house in HOUSES}
