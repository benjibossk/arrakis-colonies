"""Layered 3D weapons (dune_pillards mod). The blade runs toward -y from the grip (origin), edge toward +z,
thickness along x. Rifles: barrel toward -y, stock/grip toward +z.
usage: python -X utf8 armes_dune.py <dune_pillards assets> <kubejs client> <kubejs server>"""
import sys, json, math
from pathlib import Path
import importlib.util
spec = importlib.util.spec_from_file_location('rp', Path(__file__).with_name('relief_pillards.py'))
argv, sys.argv = sys.argv, ['x']
rp = importlib.util.module_from_spec(spec); spec.loader.exec_module(rp)
sys.argv = argv
rp.MAT.update(lame_n='34343c', lame_n2='1c1c22', fil='a9adb8', fil2='d4d8e0', os_='e9e1cb', os2='c9bd9e', os3='f6f2e6',
              vert='24523f', vert2='163529', bronze='8a6a3a', or2='d8b04a', cuir2='2f2118', rouille='7a4a2c', acier2='8d909a',
              blanc='d9dadd', toile='8c7450', sang='7a1418',
              hk='2b2b31', hk2='1b1b20', hk3='4b4b55', chrome='b4b8c2', las='2a3844', las2='1a242d', las3='46596a', laiton='80663a', bois='5a3b26')
B = 'body'


def c(r, y0, y1, z0, z1, ep, mat, **k):
    """Block centred on x: from y0 to y1 (toward the tip = negative), from z0 to z1, thickness ep."""
    r.b(B, -ep / 2, min(y0, y1), z0, ep, abs(y1 - y0), z1 - z0, mat, **k)


def poignee(r, haut, bas, mat, bague, ep=1.3):
    c(r, bas, -haut, -.65, .65, ep, mat)
    y = -haut + .5
    while y < bas - .3:
        c(r, y, y + .35, -.8, .8, ep + .3, bague); y += 1.15


def lame(r, segs, ep, corps, fil, dos=None):
    """segs = [(y0, y1, z0, z1)] ; bright edge on the +z side, back on the -z side."""
    for y0, y1, z0, z1 in segs:
        c(r, y0, y1, z0, z1 - .45, ep, corps)
        c(r, y0, y1, z1 - .5, z1, ep * .45, fil)
        if dos: c(r, y0, y1, z0 - .12, z0 + .4, ep * 1.45, dos)


class Plan:
    """Lays out boxes from side-view proportions: x toward the tip, y downward; (ox, oy) = hand, k = plan units per model unit."""
    def __init__(p, r, ox, oy, k): p.r, p.ox, p.oy, p.k = r, ox, oy, k
    def bloc(p, x0, y0, x1, y1, ep, mat, x=0):
        p.r.b(B, x - ep / 2, (p.ox - x1) / p.k, (y0 - p.oy) / p.k, ep, (x1 - x0) / p.k, (y1 - y0) / p.k, mat)
    def trait(p, pts, w, ep, mat, x=0, joint=.35):
        """Broken line of width w (plan units); joint = overlap at the corners."""
        for (xa, ya), (xb, yb) in zip(pts, pts[1:]):
            y0, z0, y1, z1 = (p.ox - xa) / p.k, (ya - p.oy) / p.k, (p.ox - xb) / p.k, (yb - p.oy) / p.k
            l = math.hypot(y1 - y0, z1 - z0) + joint * w / p.k; e = w / p.k; cy, cz = (y0 + y1) / 2, (z0 + z1) / 2
            a = math.degrees(math.atan2(z1 - z0, y1 - y0)); a = (a + 90) % 180 - 90
            p.r.b(B, x - ep / 2, cy - l / 2, cz - e / 2, ep, l, e, mat, rot=(a, 0, 0))
    def disque(p, x, y, d, ep, mat, dx=0):
        """Octagon: four crossed bars of slightly different thickness (no coplanar faces)."""
        l, m = d / p.k, d * .414 / p.k; y0, z0 = (p.ox - x) / p.k, (y - p.oy) / p.k
        for i, a in enumerate((0, 45, 90, -45)): p.r.b(B, dx - ep * (1 - i * .012) / 2, y0 - l / 2, z0 - m / 2, ep * (1 - i * .012), l, m, mat, rot=(a, 0, 0))
    def lame(p, haut, bas, ep, corps, fil=None, dos=None, n=12, w=5):
        """Blade between two broken lines: stepped core, slanted edge strips that hide the steps."""
        def f(l, x):
            for (xa, ya), (xb, yb) in zip(l, l[1:]):
                if xa <= x <= xb: return ya + (yb - ya) * (x - xa) / ((xb - xa) or 1)
            return l[-1][1]
        x0, x1 = max(haut[0][0], bas[0][0]), min(haut[-1][0], bas[-1][0])
        for i in range(n):
            a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
            t, q = max(f(haut, a), f(haut, b)), min(f(bas, a), f(bas, b))
            if q - t > 1: p.bloc(a, t, b, q, ep, corps)
        for l, m, s_, e in ((haut, dos, 1, 1.12), (bas, fil, -1, .55)):
            if m: p.trait([(x, y + s_ * w / 2) for x, y in l], w, ep * e, m, joint=.15)


def harkonnen(r):
    """Dirk: closed knuckle guard, padded grip, pivot disc, needle blade, three barbs on the back only."""
    p = Plan(r, 285, 100, 61)
    p.trait([(105, 62), (285, 44), (465, 62)], 62, 1.5, 'souple'); p.trait([(115, 122), (285, 104), (455, 122)], 46, 1.35, 'hk'); p.trait([(105, 94), (285, 76), (465, 94)], 16, 1.6, 'hk3')
    p.bloc(10, 30, 62, 155, 1.5, 'hk3'); p.bloc(55, 18, 112, 148, 1.8, 'acier')
    p.trait([(68, 145), (108, 285), (180, 300), (225, 262), (360, 262), (405, 300), (460, 285), (490, 165)], 34, .95, 'acier'); p.bloc(235, 256, 350, 268, 1.15, 'hk2')
    p.lame([(600, 40), (700, 90), (800, 125), (910, 150), (1200, 160), (1480, 166)], [(600, 175), (700, 215), (720, 243), (1000, 212), (1480, 174)], .62, 'hk3', 'chrome', 'hk2', 14, 17)
    p.trait([(505, 185), (538, 262)], 46, .62, 'hk3'); p.trait([(555, 238), (590, 195), (650, 182), (700, 205), (718, 238)], 14, .4, 'chrome')
    p.disque(540, 96, 196, 2.1, 'hk2'); p.disque(540, 96, 150, 2.3, 'hk'); p.disque(527, 106, 62, 2.6, 'chrome'); p.bloc(505, 102, 549, 110, 2.8, 'hk2')
    for x, y in ((925, 152), (1030, 155), (1150, 160)): p.trait([(x + 38, y + 8), (x - 12, y - 42)], 22, .5, 'hk3', joint=0); p.trait([(x + 2, y - 28), (x - 16, y - 50)], 10, .34, 'chrome', joint=0)


def sardaukar(r):
    """Broadsword: long ribbed grip, winged guard, bright ricasso, black blade."""
    p = Plan(r, 474, 333, 12.3)
    p.bloc(427, 325, 520, 341, 1.3, 'hk2'); p.bloc(424, 323, 432, 343, 1.6, 'acier2')
    for i in range(9): p.bloc(436 + i * 9.2, 324, 441 + i * 9.2, 342, 1.45, 'hk3')
    p.bloc(516, 321, 552, 345, 1.9, 'hk'); p.bloc(522, 328, 546, 338, 2.2, 'acier2'); p.bloc(530, 330, 538, 336, 2.35, 'or_')
    for s in (-1, 1):
        q = lambda x, y: (x, 333 + s * y)
        p.trait([q(532, 10), q(529, 24), q(532, 39), q(541, 53)], 12, 1, 'hk3'); p.trait([q(538, 12), q(536, 25), q(539, 38), q(547, 52)], 4, .6, 'chrome')
    p.bloc(550, 328, 600, 338, .8, 'chrome')
    p.lame([(597, 324), (780, 325), (833, 333)], [(597, 342), (800, 341), (833, 335)], .8, 'hk', 'chrome', 'acier2', 7, 3.4)
    p.bloc(604, 331.5, 770, 334.5, .95, 'hk2')


def atreides(r):
    """Rapier: straight bright blade, tall thin quillons, brass knuckle bow ending in a hawk head."""
    p = Plan(r, 477, 74, 12.3)
    p.bloc(448, 66, 505, 82, 1.2, 'hk2'); p.bloc(434, 66, 449, 82, 1.5, 'laiton'); p.bloc(426, 63, 435, 85, 1.8, 'laiton')
    for i in range(6): p.bloc(452 + i * 9, 65, 455.5 + i * 9, 83, 1.4, 'acier2')
    p.bloc(503, 62, 516, 86, 1.7, 'laiton'); p.bloc(506, 24, 512, 132, 1, 'laiton'); p.trait([(509, 26), (506, 16)], 5, .8, 'laiton')
    p.trait([(445, 80), (450, 97), (470, 116), (512, 131)], 7, .9, 'laiton'); p.trait([(452, 84), (470, 100), (490, 101), (508, 88)], 5, .7, 'laiton')
    p.bloc(504, 125, 520, 137, 1.3, 'laiton'); p.trait([(517, 131), (522, 141)], 6, .9, 'laiton')
    p.lame([(514, 68), (700, 70), (822, 73.5)], [(514, 80), (700, 78), (822, 75)], .6, 'acier2', 'fil2', 'fil2', 5, 3.6); p.bloc(516, 72.5, 640, 75.5, .75, 'gris')


def kindjal(r):
    """Kindjal: straight blade, slanted point, triangular brace under the guard, serrations near the root."""
    p = Plan(r, 88, 45, 19.4)
    p.trait([(18, 40), (60, 44), (142, 40)], 25, 1.3, 'souple'); p.bloc(6, 20, 23, 60, 1.6, 'acier'); p.bloc(9, 26, 20, 54, 1.75, 'hk2')
    for i in range(6): p.trait([(34 + i * 17, 31), (40 + i * 17, 55)], 4, 1.42, 'hk3', joint=0)
    p.bloc(140, 27, 166, 52, 1.45, 'hk3'); p.bloc(162, 23, 184, 53, 1.8, 'acier'); p.bloc(162, 50, 170, 92, 1.1, 'acier')
    p.trait([(112, 54), (130, 68), (165, 88)], 7, .95, 'acier'); p.bloc(162, 85, 190, 92, .8, 'acier')
    p.lame([(182, 30), (412, 31)], [(182, 79), (270, 70), (388, 53), (414, 33)], .62, 'acier2', 'fil2', 'gris', 12, 6); p.bloc(184, 39, 268, 43, .8, 'fil2')
    for i in range(4): p.trait([(194 + i * 19, 82 - i * 2), (206 + i * 19, 71 - i * 2)], 6, .7, 'hk2', joint=0)


def crys(r):
    """Crysknife: one continuous ivory curve, no guard, a grip of the same tooth pierced with small holes."""
    p = Plan(r, 735, 430, 20)
    n, x0, x1 = 16, 782, 1146
    def at(t): return x0 + (x1 - x0) * t, 431 - 40 * t * t            # the point sweeps back
    for i in range(n):                                                 # overlapping turned segments: no steps
        a, b, t = i / n, (i + 1) / n, (i + .5) / n
        w = 27 * (1 - t ** 2.2) + 3
        p.trait([at(a), at(b)], w, .85 - .3 * t - .004 * (i % 2), 'os_', joint=.5)
    for i in range(n - 3):
        p.trait([at(i / n), at((i + 1) / n)], 5, 1.0 - .3 * i / n - .004 * (i % 2), 'os3', joint=.5)   # ridge
    p.bloc(762, 417, 786, 446, 1.05, 'os_')                            # root, flush with the blade
    p.bloc(752, 420, 764, 446, 1.02, 'os_')                            # the notch
    p.bloc(672, 419, 753, 443, 1.3, 'os2')                             # grip
    p.bloc(654, 420, 674, 447, 1.22, 'os_')                            # butt
    for i in range(6):
        for dy in ((-6, 6) if i % 2 == 0 else (0,)):
            x, y = 686 + i * 11.5, 431 + dy
            p.bloc(x - 2.5, y - 2.5, x + 2.5, y + 2.5, 1.45, 'cuir')


def contrebande(r):
    """Smuggler sword: heavy slab blade, wrapped ricasso, notched grip with a square ring pommel."""
    p = Plan(r, 896, 809, 14.5)
    p.bloc(864, 801, 927, 817, 1.35, 'hk'); p.bloc(845, 799, 866, 803, 1.2, 'acier'); p.bloc(845, 815, 866, 819, 1.2, 'acier'); p.bloc(845, 799, 850, 819, 1.25, 'acier')
    for i in range(5): p.bloc(869 + i * 11.5, 812, 875 + i * 11.5, 820, 1.5, 'hk3')
    p.bloc(926, 798, 933, 821, 1.7, 'rouille'); p.bloc(932, 800, 990, 817, 1.1, 'bois')
    for i in range(5): p.trait([(937 + i * 11, 799), (945 + i * 11, 818)], 4, 1.28, 'toile', joint=0)
    p.trait([(988, 812), (1012, 828), (1032, 829)], 8, .95, 'acier')
    p.lame([(986, 800), (1195, 802), (1253, 817)], [(986, 817), (1022, 829), (1195, 831), (1253, 819)], .85, 'gris', 'fil', 'acier', 10, 4.6)
    p.bloc(1040, 812, 1180, 816, 1, 'hk2'); p.bloc(1090, 827, 1096, 833, .95, 'rouille')


def maula(r):
    """Spring pistol: two rails, bare spring at the rear, front plate that drops as a foregrip, raked grip on a pivot."""
    p = Plan(r, 583, 698, 21)
    for y in (560, 604): p.bloc(440, y, 812, y + 10, 1.5, 'acier'); p.bloc(442, y + 2.5, 811, y + 7.5, 1.7, 'hk')
    p.bloc(428, 556, 447, 618, 2, 'hk3'); p.bloc(420, 572, 430, 602, 1.3, 'acier')
    p.bloc(446, 581, 570, 593, .6, 'hk2')
    for i in range(8): p.trait([(456 + i * 14, 603), (464 + i * 14, 571)], 6, 1.5, 'chrome', joint=0)
    p.bloc(566, 555, 652, 619, 2.3, 'hk'); p.bloc(578, 549, 640, 557, 1.5, 'hk3'); p.bloc(584, 574, 634, 596, 2.5, 'hk3')
    for i in range(4): p.bloc(655 + i * 11, 570, 661 + i * 11, 604, 1.7, 'chrome')
    p.bloc(650, 577, 698, 597, 1.2, 'hk2'); p.bloc(696, 568, 722, 606, 1.6, 'hk3'); p.bloc(744, 568, 806, 606, 1.6, 'hk3')
    p.bloc(804, 543, 826, 622, 2.1, 'hk'); p.bloc(826, 576, 834, 600, 1.2, 'hk2'); p.trait([(815, 618), (815, 664), (801, 692)], 17, 1.5, 'hk3')
    p.bloc(588, 617, 654, 640, 1.7, 'hk'); p.disque(617, 650, 50, 2.1, 'hk3'); p.disque(617, 650, 24, 2.4, 'chrome')
    p.trait([(612, 664), (556, 733)], 44, 1.6, 'hk')
    for i in range(5): p.trait([(613 - i * 9.5, 692 + i * 11.5 - 14), (584 - i * 9.5, 668 + i * 11.5 - 0)], 5, 1.85, 'acier', joint=0)
    p.trait([(520, 716), (546, 744), (592, 744)], 9, 1.3, 'acier'); p.trait([(646, 628), (658, 642), (654, 664)], 7, .7, 'acier')


def lasgun(r):
    """Lasgun: open loop stock, faceted blue-black body, sight on top, long nose with an upturned prong."""
    p = Plan(r, 101, 1114, 11.3)
    p.trait([(58, 1123), (24, 1123), (10, 1104), (36, 1069), (70, 1064), (93, 1078), (102, 1110)], 11, 1.6, 'las'); p.trait([(24, 1118), (14, 1104), (37, 1073), (69, 1068)], 3, 1.8, 'las3')
    p.bloc(44, 1110, 112, 1126, 1.8, 'las2'); p.bloc(50, 1114, 104, 1118, 2, 'las3')
    p.bloc(104, 1097, 196, 1128, 2.5, 'las'); p.lame([(128, 1088), (200, 1081), (330, 1093)], [(128, 1104), (240, 1116), (330, 1108)], 2.1, 'las', None, 'las3', 8, 4)
    p.trait([(140, 1086), (188, 1076), (206, 1080)], 7, 1.3, 'las2'); p.bloc(168, 1124, 238, 1136, 1.6, 'las2'); p.trait([(236, 1131), (262, 1118)], 8, 1.3, 'las2')
    p.bloc(140, 1104, 190, 1121, 2.8, 'las2')
    for i in range(5): p.bloc(145 + i * 7, 1106, 148.5 + i * 7, 1117, 3, 'chrome')
    p.bloc(181, 1105, 189, 1120, 3, 'acier2')
    p.bloc(216, 1070, 250, 1077, 1, 'las3'); p.bloc(222, 1075, 230, 1090, 1, 'las3'); p.bloc(244, 1062, 274, 1084, 2, 'las'); p.bloc(272, 1066, 276, 1080, 1.5, 'verre'); p.bloc(254, 1082, 262, 1092, 1.1, 'las3')
    p.bloc(262, 1094, 318, 1105, 2.35, 'chrome'); p.bloc(258, 1092, 266, 1108, 2.6, 'las2'); p.bloc(290, 1092, 296, 1108, 2.6, 'las2')
    p.trait([(236, 1119), (300, 1113), (330, 1109)], 5, 1, 'acier')
    p.lame([(314, 1090), (350, 1094), (404, 1101)], [(314, 1112), (350, 1112), (404, 1107)], 1.5, 'las', 'las3', 'las3', 6, 3); p.bloc(330, 1099, 372, 1104, 1.75, 'las2')
    p.trait([(400, 1104), (408, 1100), (412, 1086)], 5, .9, 'chrome')


def fusil_hk(r):
    """Harkonnen rifle: skeleton stock, riveted receiver, two split barrel rails, slanted canister under the front."""
    p = Plan(r, 425, 530, 40.5)
    p.bloc(14, 388, 34, 548, 1.7, 'hk3'); p.bloc(32, 380, 110, 560, 1.5, 'hk'); p.bloc(60, 362, 184, 444, 1.8, 'hk'); p.bloc(40, 512, 195, 572, 1.75, 'hk')
    for i in range(4): p.bloc(48, 455 + i * 14, 92, 461 + i * 14, 1.65, 'acier')
    p.bloc(180, 362, 505, 442, 1.7, 'hk'); p.bloc(182, 354, 482, 366, 1.1, 'chrome'); p.bloc(200, 386, 410, 428, 1.95, 'hk2')
    for x in (194, 392): p.bloc(x, 384, x + 24, 430, 2.05, 'hk3')
    p.trait([(185, 548), (240, 556), (412, 630)], 28, 1.2, 'hk3'); p.trait([(452, 445), (440, 500), (388, 604)], 56, 1.5, 'hk'); p.trait([(470, 470), (462, 508), (412, 606)], 14, 1.65, 'acier'); p.disque(420, 625, 44, 1.7, 'acier')
    p.trait([(496, 440), (500, 512), (552, 520), (592, 470)], 13, .8, 'acier'); p.trait([(515, 445), (508, 490)], 13, .5, 'hk3')
    p.lame([(480, 362), (560, 346), (700, 350), (764, 370)], [(480, 440), (600, 494), (680, 545), (764, 556)], 2.5, 'hk', 'hk3', 'hk3', 8, 13)
    p.disque(655, 420, 150, 2.75, 'hk2')
    for x, y in ((590, 420), (622, 394), (622, 446), (655, 420), (688, 394), (688, 446), (720, 420)): p.bloc(x - 9, y - 9, x + 9, y + 9, 3.05, 'chrome')
    p.bloc(752, 366, 772, 556, 2.7, 'hk3')
    for y in (380, 450): p.bloc(765, y, 1462, y + 32, 1.35, 'hk'); p.bloc(770, y + 4, 1380, y + 11, 1.5, 'acier'); p.bloc(1440, y + 3, 1476, y + 29, 1.1, 'acier2')
    p.bloc(765, 408, 942, 454, 1, 'hk2'); p.bloc(778, 420, 846, 440, 1.25, 'chrome')
    for i in range(4): p.bloc(858 + i * 17, 388, 866 + i * 17, 474, 1.75, 'chrome')
    p.lame([(765, 480), (1070, 480)], [(765, 530), (940, 518), (1070, 488)], 1.5, 'hk2', 'hk3', None, 6, 10); p.bloc(1436, 358, 1452, 384, .6, 'acier2')
    p.trait([(728, 545), (585, 672)], 74, 1.75, 'hk'); p.trait([(712, 559), (692, 577)], 84, 2, 'chrome', joint=0); p.trait([(606, 653), (596, 662)], 82, 1.95, 'chrome', joint=0); p.trait([(655, 610), (645, 619)], 80, 1.9, 'hk3', joint=0)
    p.trait([(612, 520), (650, 575)], 20, .9, 'acier')


def pistolet_hk(r):
    """Harkonnen snub pistol: ribbed raked grip, raised rear cylinder, studded body, big straight magazine, wire guard."""
    p = Plan(r, 125, 1035, 43)
    p.trait([(35, 752), (95, 778)], 62, 1.6, 'hk'); p.trait([(56, 761), (66, 765)], 70, 1.8, 'chrome', joint=0); p.trait([(92, 770), (205, 805)], 66, 1.5, 'hk'); p.trait([(30, 806), (80, 826), (160, 830)], 12, .8, 'acier')
    p.lame([(190, 738), (440, 742), (700, 740)], [(190, 842), (430, 880), (560, 872), (700, 868)], 2.1, 'hk', None, 'hk3', 6, 16); p.bloc(200, 728, 700, 744, 1.3, 'acier'); p.bloc(540, 714, 626, 732, 1, 'hk3')
    for i in range(5): p.bloc(328 + i * 13, 768, 334 + i * 13, 792, 2.25, 'acier')
    for x, y in ((487, 767), (590, 767), (543, 803), (650, 803)): p.disque(x, y, 34, 2.5, 'chrome')
    p.bloc(560, 866, 655, 915, 1.9, 'hk'); p.bloc(560, 912, 636, 962, 1.5, 'hk3'); p.disque(612, 882, 46, 2.3, 'chrome')
    p.bloc(696, 780, 728, 836, 1.25, 'acier'); p.bloc(724, 768, 752, 846, 1.7, 'hk3'); p.bloc(750, 790, 756, 824, .9, 'hk2')
    p.bloc(124, 830, 245, 950, 1.5, 'hk'); p.bloc(240, 840, 420, 906, 1.4, 'hk2'); p.bloc(210, 970, 408, 986, 1, 'acier'); p.bloc(390, 895, 408, 986, 1, 'acier'); p.bloc(205, 940, 222, 986, 1.1, 'acier'); p.trait([(270, 905), (252, 958)], 16, .6, 'hk3')
    p.trait([(170, 930), (66, 1130)], 88, 1.55, 'hk')
    for i in range(7): p.trait([(170 - i * 12.5, 995 + i * 22 + 12), (92 - i * 12.5, 995 + i * 22 - 26)], 8, 1.8, 'acier2', joint=0)
    p.trait([(22, 1100), (104, 1146)], 26, 1.7, 'hk3'); p.trait([(98, 1158), (225, 1160), (262, 1115), (338, 988)], 13, .6, 'acier')
    p.trait([(468, 895), (512, 1188)], 116, 1.35, 'hk2'); p.trait([(418, 905), (460, 1194)], 12, 1.5, 'acier', joint=0); p.trait([(505, 1172), (511, 1196)], 122, 1.5, 'hk3', joint=0)
    for i in range(5): p.bloc(505, 1098 + i * 15, 540, 1104 + i * 15, 1.55, 'hk3')
    for x in (-1.15, 1.15): p.trait([(215, 830), (330, 830), (375, 860), (420, 925), (470, 925), (512, 855)], 28, .7, 'hk3', x=x); p.bloc(238, 814, 322, 846, .9, 'chrome', x=x)


def gom_jabbar(r):
    """Gom jabbar: the needle of the test, set on a carved ring handle; poison groove and silver collar."""
    p = Plan(r, 100, 50, 18)
    for a, b, q, d in ((46, 50, 30, 'h_noir'),): p.disque(a, b, q, 1.1, d)
    p.disque(46, 50, 16, 1.3, 'chrome'); p.trait([(58, 50), (128, 50)], 17, 1.2, 'h_noir')
    for i in range(5): p.trait([(66 + i * 12, 41), (71 + i * 12, 59)], 3.5, 1.35, 'gris', joint=0)
    p.bloc(126, 38, 134, 62, 1.6, 'chrome'); p.bloc(134, 42, 150, 58, 1.25, 'hk2'); p.bloc(149, 40, 154, 60, 1.45, 'chrome')
    p.trait([(134, 40), (146, 30), (160, 28)], 4.5, .7, 'chrome'); p.trait([(134, 60), (146, 70), (160, 72)], 4.5, .7, 'chrome')
    p.bloc(153, 45.5, 196, 54.5, .6, 'acier2'); p.bloc(196, 46.8, 246, 53.2, .45, 'fil'); p.bloc(246, 48, 292, 52, .3, 'fil2'); p.bloc(292, 49, 318, 51, .16, 'fil2')
    p.bloc(160, 49, 236, 51, .75, 'vert')


def rapiere(r):
    """Swordmaster's rapier: very long thin blade, swept steel hilt of three loops, black grip, round pommel."""
    p = Plan(r, 120, 60, 17)
    p.disque(18, 60, 18, 1.7, 'acier'); p.bloc(26, 53, 96, 67, 1.3, 'souple')
    for i in range(6): p.bloc(32 + i * 11, 52, 35 + i * 11, 68, 1.45, 'acier2')
    p.bloc(94, 49, 108, 71, 1.6, 'acier'); p.trait([(104, 22), (104, 100)], 6, .9, 'acier'); p.disque(104, 20, 9, 1.0, 'acier2'); p.disque(104, 102, 9, 1.0, 'acier2')
    p.trait([(102, 68), (86, 96), (52, 94), (26, 68)], 5, .7, 'acier')
    p.trait([(106, 52), (124, 28), (140, 40), (138, 56)], 5, .7, 'acier', x=.5); p.trait([(106, 68), (124, 92), (140, 80), (138, 64)], 5, .7, 'acier', x=-.5)
    p.lame([(110, 53), (420, 56.5), (548, 59.5)], [(110, 67), (420, 63.5), (548, 61)], .55, 'acier2', 'fil2', 'fil2', 10, 3)
    p.bloc(112, 58.5, 250, 61.5, .7, 'gris')


def slip_tip(r):
    """Slip-tip: thin short left-hand blade, needle point, dark venom channel, small curled guard."""
    p = Plan(r, 70, 40, 13)
    p.bloc(10, 33, 22, 47, 1.4, 'hk2'); p.bloc(20, 34, 74, 46, 1.15, 'souple')
    for i in range(4): p.bloc(26 + i * 12, 33.5, 29 + i * 12, 46.5, 1.3, 'hk3')
    p.bloc(72, 30, 82, 50, 1.6, 'acier'); p.trait([(78, 32), (86, 22), (98, 22)], 5, .8, 'acier'); p.trait([(78, 48), (84, 57)], 5, .8, 'acier')
    p.lame([(82, 34), (170, 36), (226, 40)], [(82, 46), (170, 44), (226, 41.5)], .5, 'acier2', 'fil2', 'gris', 9, 2.6)
    p.bloc(84, 38.8, 176, 41.2, .65, 'hk3')


def fusil_sardaukar(r):
    """Sardaukar gun: heavy ribbed stock, short black receiver, side drum, six short barrels in a bundle under two rings."""
    p = Plan(r, 74, 100, 10)
    p.bloc(0, 38, 12, 90, 2.3, 'hk3'); p.bloc(10, 41, 36, 85, 2.1, 'hk'); p.bloc(34, 44, 62, 79, 1.9, 'hk')
    for i in range(5): p.bloc(16 + i * 9, 40 + i, 20 + i * 9, 87 - i * 2, 2.5 - i * .06, 'hk2')
    p.bloc(56, 38, 152, 74, 2.4, 'hk'); p.bloc(60, 73, 148, 77, 2.6, 'or_'); p.bloc(70, 34, 150, 39, 1.8, 'hk3')
    p.bloc(98, 22, 138, 35, 2.0, 'hk2')
    for i in range(3): p.bloc(102 + i * 12, 19, 108 + i * 12, 23, 2.2 - i * .05, 'acier')
    p.trait([(58, 40), (64, 24), (96, 24)], 4, .5, 'acier')
    p.disque(118, 64, 34, 1.6, 'hk3', dx=1.6); p.disque(118, 64, 14, 1.0, 'acier', dx=2.2)
    p.trait([(84, 74), (70, 118)], 15, 1.5, 'hk2'); p.trait([(82, 92), (102, 90), (108, 76)], 4, .5, 'acier')
    p.bloc(150, 40, 158, 72, 2.8, 'hk3'); p.bloc(146, 70, 162, 80, 1.7, 'hk'); p.bloc(149, 78, 160, 108, 1.4, 'hk2')
    for y, dx in ((43, -.45), (43, .45), (52, -.95), (52, .95), (61, -.45), (61, .45)): p.bloc(156, y, 236, y + 8, .75, 'acier', x=dx)
    for x in (178, 214): p.bloc(x, 40, x + 8, 72, 2.9, 'hk')
    p.bloc(232, 50, 240, 62, 1.0, 'acier2')


ARMES = {'lame_rapiere': (rapiere, 36, 4), 'lame_slip_tip': (slip_tip, 18, 3.5), 'lame_harkonnen': (harkonnen, 24, 5), 'lame_sardaukar': (sardaukar, 33, 4), 'lame_atreides': (atreides, 32, 4), 'lame_kindjal': (kindjal, 21, 4),
         'lame_crys': (crys, 24, 6), 'lame_contrebande': (contrebande, 28, 3.5), 'lame_gom_jabbar': (gom_jabbar, 17, 4), 'fusil_maula': (maula, 20, 7.8), 'fusil_lasgun': (lasgun, 36, 8.5),
         'fusil_harkonnen': (fusil_hk, 36, 10), 'fusil_pistolet_harkonnen': (pistolet_hk, 17, 2.5),
         'fusil_sardaukar': (fusil_sardaukar, 24, 7.4)}
if __name__ == '__main__':
    assets, cli, srv = map(Path, sys.argv[1:4])
    for n, (f, lon, bas) in ARMES.items():
        r = rp.R('arme_' + n); f(r); r.ecrit([str(assets)])
        p = assets / f'relief/arme_{n}.json'
        j = json.loads(p.read_text()); j.update(longueur=lon, bas=bas, fusil=n.startswith('fusil')); p.write_text(json.dumps(j))
        for k in (cli, srv):
            (k / f'assets/dune/models/item/{n}.json').write_text(json.dumps({'parent': 'builtin/entity', 'gui_light': 'front'}))
            if n.startswith('lame'):
                d = k / 'data/dune/weapon_attributes'; d.mkdir(parents=True, exist_ok=True)
                (d / f'{n}.json').write_text(json.dumps({'parent': 'bettercombat:' + ('dagger' if n in ('lame_crys', 'lame_kindjal', 'lame_harkonnen', 'lame_gom_jabbar', 'lame_slip_tip') else 'cutlass' if n == 'lame_contrebande' else 'rapier' if n == 'lame_rapiere' else 'sword')}))
    print(len(ARMES), 'armes')
