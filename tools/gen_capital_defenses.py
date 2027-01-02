"""The defences of a capital: the anti-aircraft turret, the watch post with its aerials, the guarded house of the shield generator, and the
small emitters on the rampart. Drawn for Caladan, on the plots its plan already holds.

Each builder answers {(x, y, z): state} around its own middle, y 0 being the block people walk on, so that gen_caladan_capital.py can lay it
where it likes. HOUSE gives plates, joints, bronze and stones: another House changes the table, or hands over its own head or foot.

What works and what does not:
  guns      real Create Big Cannons autocannons on their mounts, in the head of the turret. They do not aim by themselves: the lever puts the
            gun together, a player holds it, flak rounds go in. The bundles of tubes at the corners and the whips are decoration.
  aerials   decoration. Each one stands on a Create bearing and is one piece, so that a working radar can take its place one day.
  shield    the machine is our dune:house_shield in the inner room. Coils are decoration; flywheel, clutch and shafts are real: the lever on
            the clutch cuts the machine off.
  emitters  decoration, and our own choice: no film we have seen shows any.

Usage: python -X utf8 tools/gen_capital_defenses.py                 checks only
       python -X utf8 tools/gen_capital_defenses.py --views DIR      also draws them (DUNE_CLIENT_DIR, see render_build.py)
gen_caladan_capital.py lays the shield house, the watch post and the emitters in the town (arm). The turrets are a draft: the towers keep their
fires and the parade ground stays clear until their look is settled (place(town, guns=True) lays them)."""
import json, math, os, re, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
M, CBC = 'minecraft:', 'createbigcannons:'
HOUSE = {'atreides': dict(wall='stone_bricks', worn=('cracked_stone_bricks', 'andesite', 'tuff_bricks'), dark='polished_deepslate', stair='stone_brick', roof='deepslate_tile',
                          plate='polished_tuff', plate_stair='polished_tuff', leg='polished_deepslate', leg_stair='polished_deepslate',
                          bronze='waxed_exposed_cut_copper', bronze_stair='waxed_exposed_cut_copper', grate='waxed_exposed_copper_grate', aerial='waxed_exposed_copper_trapdoor', coil='waxed_copper_block')}
AWAY = {'north': (0, -1), 'south': (0, 1), 'west': (-1, 0), 'east': (1, 0)}
BACK = {'north': 'south', 'south': 'north', 'east': 'west', 'west': 'east'}
LEFT = {'north': 'west', 'west': 'south', 'south': 'east', 'east': 'north'}                             # a quarter turn to the left
BULB = 'waxed_exposed_copper_bulb[lit=true,powered=false]'
ROD = 'lightning_rod[facing=up,powered=false,waterlogged=false]'


class Kit:
    def __init__(s, house): s.b = {}; s.h = HOUSE[house]
    def put(s, x, y, z, st): s.b[x, y, z] = st if ':' in st else M + st
    def wall(s, x, y, z):
        import zlib
        q = zlib.crc32(repr((x, y, z, 'defence')).encode()) % 1000 / 1000; w = s.h['worn']
        s.put(x, y, z, w[0] if q < .09 else w[1] if q < .16 else w[2] if q < .26 else s.h['wall'])
    def stair(s, x, y, z, kind, face, half='bottom', shape='straight'): s.put(x, y, z, f'{kind}_stairs[facing={face},half={half},shape={shape},waterlogged=false]')
    def slab(s, x, y, z, kind, half='bottom'): s.put(x, y, z, f'{kind}_slab[type={half},waterlogged=false]')


def octagon(n, cut):
    return [(x, z) for x in range(-n, n + 1) for z in range(-n, n + 1) if abs(x) + abs(z) <= 2 * n - cut]


def rim(cells):
    c = set(cells); return [(x, z) for x, z in cells if any((x + i, z + k) not in c for i, k in AWAY.values())]


def turned(b, face):
    """Blocks drawn looking north, turned to look another way."""
    while face != 'north':
        face = next(f for f, to in LEFT.items() if to == face); out = {}
        for (x, y, z), st in b.items():
            st = re.sub(r'(?<=facing=)(north|south|east|west)', lambda m: LEFT[m[0]], st)
            out[z, y, -x] = re.sub(r'(?<=axis=)[xz]', lambda m: 'z' if m[0] == 'x' else 'x', st)
        b = out
    return b


# ---------------------------------------------------------------- the turret
BARRELS = 3                                                                                              # the fewest that keep the whole speed of the shot: see gun()
ON_TOWER, ON_GROUND = ((4, 2), (3, 3)), ((5, 3), (4, 4), (3, 3))                                         # the legs from the ground up: how far out, how many blocks high


def gun(face, auto=False):
    """One autocannon as it stands before it is put together, around the block that turns: breech, spring, barrels.
    Steel (CBCAutocannonMaterials, MountedAutocannonContraption.fireShot): speed 3, +1.5 for each block past the breech, four at most, the spring
    being one of them; 60 ticks of flight; spread 3 less 1.5 a block. Three barrels give 9 blocks a tick, all there is to have; two give 7.5, one 6."""
    i, k = AWAY[face]; p = CBC + 'steel_autocannon_'
    return {(-i, 0, -k): f'{p}breech[facing={face},handle={str(not auto).lower()}]', (0, 0, 0): f'{p}recoil_spring[facing={face}]',
            **{(i * n, 0, k * n): f'{p}barrel[assembled=false,end={"flanged" if n == BARRELS else "nothing"},facing={face}]' for n in range(1, BARRELS + 1)}}


def legs(s, steps):
    """Four legs that lean in from the corners, in steps with a slope above and below each; open ground in between."""
    h = s.h; y = 0
    for n, (c, high) in enumerate(steps):
        last = n == len(steps) - 1
        for sx in (-1, 1):
            for sz in (-1, 1):
                xin, zin, xout, zout = 'west' if sx > 0 else 'east', 'north' if sz > 0 else 'south', 'east' if sx > 0 else 'west', 'south' if sz > 0 else 'north'
                for d in range(high):
                    top = d == high - 1 and not last
                    if top:
                        s.slab(sx * c, y + d, sz * c, h['leg_stair']); s.stair(sx * (c - 1), y + d, sz * c, h['plate_stair'], zin); s.stair(sx * c, y + d, sz * (c - 1), h['plate_stair'], xin)
                        s.put(sx * (c - 1), y + d, sz * (c - 1), h['leg'])
                        s.stair(sx * (c - 2), y + d, sz * (c - 1), h['leg_stair'], xout, 'top'); s.stair(sx * (c - 1), y + d, sz * (c - 2), h['leg_stair'], zout, 'top')
                    else:
                        s.put(sx * c, y + d, sz * c, h['leg']); s.put(sx * (c - 1), y + d, sz * c, h['plate']); s.put(sx * c, y + d, sz * (c - 1), h['plate'])
        y += high
    return y


def head(s, H):
    """The armoured drum, seven wide, with four shoulders where the legs come in. Answers the level of its deck. H: its underside."""
    h = s.h; disc = octagon(3, 2); edge = set(rim(disc)); F = H + 2
    for x, z in disc:
        if (x, z) in edge:
            for y in (H, F + 2): s.put(x, y, z, h['plate'] if y > H else h['leg'])
            for y in (H + 1, F, F + 1): s.put(x, y, z, h['grate'] if 0 in (x, z) and y == F else h['bronze'])
        else:
            for y in (H, H + 1, F): s.put(x, y, z, h['leg'])
    for x, z in octagon(2, 1):
        if max(abs(x), abs(z)) == 2: s.stair(x, H - 1, z, h['leg_stair'], 'east' if x == 2 else 'west' if x == -2 else 'south' if z == 2 else 'north', 'top')
        elif (x, z) != (0, 1): s.put(x, H - 1, z, h['leg'])
    for sx in (-1, 1):
        for sz in (-1, 1):
            xin, zin, xout, zout = 'west' if sx > 0 else 'east', 'north' if sz > 0 else 'south', 'east' if sx > 0 else 'west', 'south' if sz > 0 else 'north'
            for x, z in ((3, 3), (2, 3), (3, 2)):
                for y in range(H, F + 3): s.put(sx * x, y, sz * z, h['leg'] if y == F and (x, z) == (3, 3) else h['plate'])
            for x, z, a in ((4, 3, xin), (3, 4, zin)):
                s.stair(sx * x, H, sz * z, h['leg_stair'], a, 'top'); s.put(sx * x, H + 1, sz * z, h['leg']); s.put(sx * x, F, sz * z, h['plate']); s.stair(sx * x, F + 1, sz * z, h['plate_stair'], a)
    return F


def crest(s, F):
    """What stands on the drum behind the guns: whips, and a lamp to search the sky with."""
    h = s.h
    for x, z, n in ((-3, 3, 4), (-3, 2, 2), (-2, 3, 3)):
        for y in range(n): s.put(x, F + 3 + y, z, ROD)
    s.put(3, F + 3, 3, BULB); s.slab(3, F + 4, 3, h['plate_stair'])


def drive(s, H, F, auto):
    """The gear that turns the guns: a crank at the foot, a shaft up between the legs, seven small wheels in a row under the drum (every other one
    turns the same way, and those are the four under the guns), a shaft up to each mount. auto: the last block of each shaft is a yaw controller."""
    s.put(-1, 0, -1, 'create:hand_crank[facing=west]'); s.put(0, 0, -1, 'create:gearbox[axis=z]')
    for y in range(1, H - 1): s.put(0, y, -1, 'create:shaft[axis=y,waterlogged=false]')
    for x in (-1, 0, 1): s.b.pop((x, H - 1, -2), None)                                                    # open in front: the wheels are seen from the ground
    for x in range(-3, 4): s.put(x, H - 1, -1, 'create:cogwheel[axis=y,waterlogged=false]')
    for x, top in ((-3, F + 2), (-1, F), (1, F), (3, F + 2)):
        for y in range(H, top + 1): s.put(x, y, -1, 'create:brass_encased_shaft[axis=y,bottom=true,top=true]' if abs(x) == 3 else 'create:shaft[axis=y,waterlogged=false]')
        if auto: s.put(x, top, -1, 'create_radar:auto_yaw_controller[facing=down,swivel_mode=false]')


def turret(house='atreides', face='north', steps=ON_TOWER, auto=False, top=head, foot=legs, crown=crest):
    """A turret on legs with four guns on its head, after the turrets of Dune: Awakening. The ladder goes up the middle post into the head.
    Answers the blocks, the four places the guns turn on, and the face. A mount is put together by a signal on the face BEHIND it
    (CannonMountBlock.hasNeighborSignal): a lever behind each. auto: the controllers of Create: Radars under the mounts, for pictures and for later."""
    s = Kit(house); h = s.h; H = foot(s, steps); F = top(s, H); crown(s, F)
    for y in range(F): s.put(0, y, 0, h['leg'] if y % 3 else h['bronze'])
    for y in range(F + 1): s.put(0, y, 1, 'ladder[facing=south,waterlogged=false]')
    if s.b.get((0, F, 0)) is None: s.put(0, F, 0, h['dark'])
    drive(s, H, F, auto)
    pins = [(-1, F + 3, -1), (1, F + 3, -1), (-3, F + 5, -1), (3, F + 5, -1)]                            # two in the drum, two on its shoulders, all four fire
    for x, y, z in pins:
        m, w = y - 2, 1 if x > 0 else -1                                                                  # the mount stands two under the block that turns
        s.put(x, m, z, f'{CBC}cannon_mount[assembly_powered=false,facing=north,fire_powered=false,vertical_direction=down]')
        s.put(x, m, z + 1, 'lever[face=floor,facing=north,powered=false]')
        if auto:                                                                                          # as in the help scenes of the mod: pitch beside the mount with its link on top, yaw under it with its link on the side
            s.put(x + w, m, z, f'create_radar:auto_pitch_controller[facing={"west" if w > 0 else "east"},swivel_mode=false]'); s.put(x + w, m + 1, z, 'create_radar:data_link[facing=up,link_style=radar]')
            s.put(x, m, z - 1, 'create_radar:fire_controller[powered=false]')
            if abs(x) == 3: s.put(x + w, m - 1, z, f'create_radar:data_link[facing={"east" if w > 0 else "west"},link_style=controller]')
            else: s.put(x, m - 1, z - 1, 'create_radar:data_link[facing=north,link_style=controller]')
    for v in (-2, 2): s.put(v, F + 1, 1, CBC + 'autocannon_ammo_container')
    b = turned(s.b, face); spin = lambda p: next(iter(turned({p: 'x'}, face)))
    return b, [spin(p) for p in pins], face


def pad(house='atreides'):
    """The ground under the turret of the parade ground: four footings, a worn stone floor."""
    s = Kit(house)
    for x in range(-5, 6):
        for z in range(-5, 6): s.put(x, -1, z, s.h['dark'] if min(abs(x), abs(z)) >= 3 else 'stone_bricks' if (x + z) % 3 else 'polished_andesite')
    return s.b


# ---------------------------------------------------------------- the watch post
R = 'create_radar:'


def aerial(s, x, y, z, real=False):
    """A small square net on a bearing that turns it. real: a radar of Create: Radars, put together as in its own help scenes: bearing, receiver in the
    bottom row, plates around it, a data link on the side of the bearing. Without the mod: a bearing of Create and a net of copper, which sees nothing."""
    h = s.h
    if real:
        s.put(x, y, z, R + 'radar_bearing[facing=up]'); s.put(x, y, z + 1, R + 'data_link[facing=south,link_style=radar]')
        for a in (-1, 0, 1):
            for n in (1, 2, 3): s.put(x + a, y + n, z, R + ('radar_plate_block' if a or n > 1 else 'radar_receiver_block') + '[facing=south]')        # the horn comes out on the side away from 'facing'
        return
    s.put(x, y, z, 'create:mechanical_bearing[facing=up]')
    for n in range(1, 4):
        s.put(x, y + n, z, h['dark'] if n < 3 else h['bronze_stair'] + '_slab[type=bottom,waterlogged=false]')
        for a in (-1, 0, 1): s.put(x + a, y + n, z - 1, f"{h['aerial']}[facing=north,half=bottom,open=true,powered=false,waterlogged=false]")


def outpost(house='atreides', real=False):
    """The watch post of a tower: a low bunker in steps with a slit to look out of, three small aerials, thin masts, two lamps for the night.
    After the Atreides outpost of the game Emperor. It fills the front of the tower's head; the back stays open, with the ladder."""
    s = Kit(house); h = s.h
    for x in range(-4, 5):
        for z in range(-4, 0):
            side, front, back = abs(x) == 4, z == -4, z == -1
            if side or front or back:
                s.wall(x, 0, z); s.wall(x, 1, z)
            if front and abs(x) < 4 and x: s.slab(x, 1, z, h['stair'], 'top')                             # the slit: half a block under a lintel
            if front: s.stair(x, 2, z, h['stair'], 'south')
            elif side: s.stair(x, 2, z, h['stair'], 'west' if x > 0 else 'east')
            else: s.put(x, 2, z, h['roof'] + 's')
    for y in (0, 1): s.b.pop((0, y, -1))
    for x in (-1, 0, 1):                                                                                  # the higher block in the middle
        for z in (-3, -2, -1):
            s.wall(x, 3, z); s.put(x, 4, z, h['bronze'])
            if x == 0 and z == -3: s.put(x, 3, z, BULB)
    for v in (-1, 1): s.slab(v, 5, -3, h['bronze_stair']); s.slab(v, 5, -1, h['bronze_stair'])
    s.slab(0, 5, -3, h['bronze_stair'])
    aerial(s, 0, 5, -2, real)
    for v in (-1, 1): aerial(s, 3 * v, 3, -2, real)
    for x in range(-3, 4): s.put(x, 2, -2, 'create:gearbox[axis=z]' if x % 3 == 0 else 'create:shaft[axis=x,waterlogged=false]')   # one line of shafts under the roof turns all three
    for y in (3, 4): s.put(0, y, -2, 'create:shaft[axis=y,waterlogged=false]')
    s.put(4, 2, -2, 'create:shaft[axis=x,waterlogged=false]'); s.put(5, 2, -2, 'create:cogwheel[axis=x,waterlogged=false]')        # where the power comes in
    for x, n in ((-4, 5), (4, 3)):                                                                        # masts, and the lamps at their feet
        s.put(x, 0, 0, h['dark']); s.put(x, 1, 0, h['dark']); s.put(x, 2, 0, h['dark'])
        for y in range(n): s.put(x, 3 + y, 0, ROD)
    for v in (-1, 1):
        s.put(4 * v, 0, 4, h['dark']); s.put(4 * v, 1, 4, f'{h["stair"]}_wall[east=none,north=none,south=none,up=true,waterlogged=false,west=none]'); s.put(4 * v, 2, 4, BULB)
        s.put(4 * v, 3, 4, h['bronze_stair'] + '_slab[type=bottom,waterlogged=false]')
    if real:                                                                                              # the screen on the west wall with its link behind, the network box on the table
        for y, k in ((0, 'lower'), (1, 'upper')):
            for z, v in ((-3, 'right'), (-2, 'left')): s.put(-3, y, z, f'{R}monitor[facing=east,shape={k}_{v}]')
        s.put(-3, 1, -1, R + 'data_link[facing=south,link_style=radar]'); s.put(1, 0, -3, h['dark']); s.put(1, 1, -3, R + 'network_filterer[facing=up]')
    else: s.put(-3, 0, -3, 'barrel[facing=up,open=false]')
    s.put(3, 0, -3, 'cartography_table'); s.put(2, 0, -3, 'lectern[facing=south,has_book=false,powered=false]')
    return s.b


# ---------------------------------------------------------------- the shield
def shieldhouse(house='atreides'):
    """Nine wide and low, on the ten by ten plot. A guard room in front, a wall, and behind a second door the room of the generator.
    The shaft comes in from the north; the lever on its clutch stops the machine. Nothing blue: the shield is not seen until it is struck."""
    s = Kit(house); h = s.h
    for x in range(-4, 5):
        for z in range(-4, 5):
            m = max(abs(x), abs(z)); corner = min(abs(x), abs(z)) >= 3
            s.put(x, -1, z, h['dark'] if m == 4 or z == 1 else 'deepslate_tiles' if z < 1 else 'polished_andesite')
            if m == 4:
                for y in range(4): s.put(x, y, z, h['dark']) if y == 0 or corner else s.wall(x, y, z)
                if corner: s.put(x, 4, z, h['dark'])
                else: s.stair(x, 4, z, h['stair'], 'west' if x == 4 else 'east' if x == -4 else 'north' if z == 4 else 'south')
            else:
                s.put(x, 4, z, h['roof'] + 's')
                if z == 1:
                    for y in range(4): s.put(x, y, z, h['dark'] if y in (0, 3) else 'deepslate_tiles')
                if m == 3: s.stair(x, 5, z, h['roof'], 'west' if x == 3 and abs(z) < 3 else 'east' if x == -3 and abs(z) < 3 else 'north' if z == 3 else 'south', 'bottom', 'straight' if abs(x) != abs(z) else 'outer_left' if (x > 0) == (z > 0) else 'outer_right')
                elif m < 3: s.put(x, 5, z, h['dark'] if m == 2 else h['grate'])
    for sx in (-1, 1):
        for sz in (-1, 1): s.slab(4 * sx, 5, 4 * sz, h['bronze_stair'])
    def door(x, z, hinge):
        for y, half in ((0, 'lower'), (1, 'upper')): s.put(x, y, z, f'waxed_exposed_copper_door[facing=north,half={half},hinge={hinge},open=false,powered=false]')
        s.put(x, 2, z, 'chiseled_stone_bricks')
    door(-2, 4, 'left'); door(2, 1, 'right')
    for x in (1, 2): s.slab(x, 1, 4, h['stair'], 'top')                                                   # the slit of the guard room
    s.put(3, 0, 3, 'barrel[facing=up,open=false]'); s.put(3, 1, 3, 'lantern[hanging=false,waterlogged=false]'); s.stair(-3, 0, 2, h['stair'], 'west'); s.put(0, 3, 2, 'lantern[hanging=true,waterlogged=false]')
    s.put(0, 0, -1, h['bronze']); s.put(0, 1, -1, 'dune:house_shield')                                    # the machine, its flywheel, the clutch with the lever, the shaft to the outside
    s.put(0, 1, -2, 'create:flywheel[axis=z]'); s.put(0, 1, -3, 'create:clutch[axis=z,powered=false]'); s.put(0, 1, -4, 'create:shaft[axis=z,waterlogged=false]')
    s.put(0, 2, -3, 'lever[face=floor,facing=north,powered=false]')
    for x in (-3, 3):
        for z in (-3, -1):
            s.put(x, 0, z, h['dark']); s.put(x, 3, z, h['dark'])
            for y in (1, 2): s.put(x, y, z, h['coil'])
    for x in (-2, 2): s.put(x, 3, -2, BULB)
    return s.b


def emitter(house='atreides'):
    """One small emitter for the top of a merlon."""
    s = Kit(house); s.put(0, 0, 0, s.h['bronze']); s.put(0, 1, 0, ROD); return s.b


# ---------------------------------------------------------------- where they stand in Caladan: nothing of the plan moves
SHIELD_AT = (149, 2, 60)
GUNS = [(3, 52), (210, 52), (36, 2), (3, 150)]                                                           # four of the five open towers; the one of the east wall stands between the two pads
BASTION_AT = (177, 2, 187)                                                                               # the west side of the parade ground, inside it
RADAR_ON = (140, 2)
DOME = (112, 112, 160)                                                                                   # middle and radius of the one dome that would take in the town
EVERY = 24                                                                                               # blocks between two emitters along the rampart


def merlons(town):
    """Tops of merlons along the outer face of the rampart, about EVERY blocks apart."""
    out = []
    for fixed, v in (('x', 3), ('x', 220), ('z', 0), ('z', 216)):
        tops = sorted({(p[2] if fixed == 'x' else p[0]): p for p, st in town.b.items() if (p[0] if fixed == 'x' else p[2]) == v and p[1] == 13 and 'deepslate_tile_slab' in st}.items()); last = -99
        for at, p in tops:
            if at - last >= EVERY: out.append(p); last = at
    return out


def place(town, auto=False, guns=False):
    """The defences as blocks of the town, the guns apart. town: gen_caladan_capital's Town. Answers blocks, blocks to take away, guns."""
    spots = (GUNS if guns else []) + [RADAR_ON]
    fires = {(x, z): p for p, st in town.b.items() if 'campfire' in st for x, z in spots if x <= p[0] < x + 9 and z <= p[2] < z + 9 and p[1] > 10}
    new, gone, laid = {}, set(), []
    def lay(b, at): new.update({(x + at[0], y + at[1], z + at[2]): st for (x, y, z), st in b.items()})
    def arms(t, at): lay(t[0], at); laid.extend((tuple(p[i] + at[i] for i in range(3)), t[2]) for p in t[1])
    lay(shieldhouse(), SHIELD_AT)
    gone |= {p for p in town.b if 145 <= p[0] < 155 and 56 <= p[2] < 66 and p[1] >= 2}
    for spot in spots:
        x, y, z = fires[spot]; at = (x, y - 1, z); gone |= {(x, y, z), (x, y - 1, z)}
        lad = next((p for p, st in town.b.items() if 'ladder' in st and p[1] == y - 2 and spot[0] <= p[0] < spot[0] + 9 and spot[1] <= p[2] < spot[1] + 9)); hole = lad[0] - x, lad[2] - z
        if spot == RADAR_ON: lay(turned(outpost(real=auto), 'south' if hole[1] < 0 else 'north'), at)
        else: arms(turret(face='north' if hole[0] else 'west', auto=auto), at)
    if guns: lay(pad(), BASTION_AT); arms(turret(face='south', steps=ON_GROUND, auto=auto), BASTION_AT)
    for p in merlons(town): lay(emitter(), p)
    return new, gone, laid


def check():
    bad = []; p = shieldhouse()
    if max(abs(c) for q in p for c in (q[0], q[2])) > 4: bad.append('the shield house leaves its plot')
    if sum(st == 'dune:house_shield' for st in p.values()) != 1: bad.append('one machine, no more, no less')
    if not all(k in p.get((0, 1, z), '') for z, k in ((-2, 'flywheel'), (-3, 'clutch'), (-4, 'shaft'))): bad.append('the shaft does not reach the machine')
    if any('blue' in st or 'sea_lantern' in st for st in p.values()): bad.append('a shield at rest is not seen')
    for real in (False, True):
        q = outpost(real=real)
        for hole in ((-2, 0), (2, 0), (0, 2)):
            if any((hole[0], y, hole[1]) in q for y in (0, 1)): bad.append(f'the post shuts the ladder {hole}')
    for steps in (ON_TOWER, ON_GROUND):
        for face in AWAY:
            for auto in (False, True):
                q, pins, f = turret(face=face, steps=steps, auto=auto); i, k = AWAY[f]; deck = pins[0][1] - 3; back = -i, -k
                if any('ladder' not in q.get((back[0], y, back[1]), '') for y in range(deck + 1)): bad.append(f'the ladder of the turret is broken {face}')
                if any((back[0] * n, y, back[1] * n) in q for n in (1, 2) for y in (deck + 1, deck + 2)): bad.append('no room for the gunner')
                if any((x, y, z) in q for x in (-2, 0, 2) for z in (-2, 0, 2) for y in (0, 1) if (x, z) != (0, 0)): bad.append('the legs shut the way or the ladder of the tower')
                for x, y, z in pins:
                    if 'cannon_mount' not in q.get((x, y - 2, z), ''): bad.append('a gun without a mount')
                    if 'lever' not in q.get((x - i, y - 2, z - k), ''): bad.append('no lever on the face that puts the gun together')
                    if (x, y - 1, z) in q or any((x + a, y, z + c) in q for a, _, c in gun(f)): bad.append(f'the gun cannot turn {auto}')
    return bad


# ---------------------------------------------------------------- pictures
def wheels(n, pr):
    """The flywheel has no block model: the game draws flywheel.obj. Read that file, so that the picture shows the real thing."""
    import numpy as np, render_cpu as R
    if n != 'create:flywheel': return wheels.old(n, pr)
    d = 'assets/create/models/block/flywheel/flywheel.'; v, t, m, out = [], [], None, []; names = json.loads(R.R.raw(d + 'json'))['textures']; mtl, k = {}, None
    for l in R.R.raw(d + 'mtl').decode().splitlines():
        w = l.split()
        if w[:1] == ['newmtl']: k = w[1]
        if w[:1] == ['map_Kd']: mtl[k] = names[w[1].lstrip('#')]
    turn = {'x': ('z', 90), 'z': ('x', 90)}.get(pr.get('axis'))
    for l in R.R.raw(d + 'obj').decode().splitlines():
        w = l.split()
        if not w: continue
        if w[0] == 'v': v.append([float(c) * 16 for c in w[1:4]])
        elif w[0] == 'vt': t.append((float(w[1]), 1 - float(w[2])))
        elif w[0] == 'usemtl': m = mtl[w[1]]
        elif w[0] == 'f':
            q = [[int(c) - 1 for c in p.split('/')[:2]] for p in w[1:]]
            for i in range(1, len(q) - 1, 2):
                c = [q[0], q[i], q[i + 1], q[min(i + 2, len(q) - 1)]]; P = np.array([v[a] for a, _ in c], float)
                if turn: P = R.R.rot(P, *turn)
                N = np.cross(P[1] - P[0], P[2] - P[0]); out.append((P / 16, N / (np.linalg.norm(N) or 1), np.array([t[b] for _, b in c]), R.R.tex(m), (255, 255, 255), False))
    return out


def picture(out, blocks, guns, spec, size, pitch, auto=False, tags=None):
    """Like render_cpu.draw, with the guns tilted as the game shows them once they are put together (pitch 0: as they are laid)."""
    import numpy as np, render_cpu as R
    own = os.path.join(tempfile.gettempdir(), 'dune_house_shield.json'); json.dump({'variants': {'': {'model': 'dune:block/house_shield'}}}, open(own, 'w'))
    R.R.SRC['assets/dune/blockstates/house_shield.json'] = own                                           # KubeJS makes this file when the game starts
    extra = os.environ.get('DUNE_EXTRA_JAR')                                                             # Create: Radars, read as pictures only
    if extra and not any('create_radar' in n for n in R.R.SRC):
        import zipfile; z = zipfile.ZipFile(extra); R.R.SRC.update({n: z for n in z.namelist() if n.startswith('assets/') and any(k in n for k in ('/blockstates/', '/models/', '/textures/'))})
    yoke = os.path.join(tempfile.gettempdir(), 'dune_yoke.json')                                         # the fork of the mount, which the game draws by itself one block up
    json.dump({'variants': {f'facing={f}': {'model': CBC + 'block/cannon_mount/rotating_mount', 'y': 90 * (f in ('east', 'west'))} for f in AWAY}}, open(yoke, 'w'))
    R.R.SRC['assets/createbigcannons/blockstates/yoke.json'] = yoke
    blocks = {**blocks, **{(x, y - 1, z): f'{CBC}yoke[facing={f}]' for (x, y, z), f in guns}}
    if R.R.state is not wheels: wheels.old, R.R.state = R.R.state, wheels
    meshes = []; sz, pal, P, S, mn = R.view(blocks, spec); meshes.append(R.R.mesh(sz, pal, P, S))
    hi = np.array(sz, float); hi[1] += 5 * bool(guns)
    for (x, y, z), f in guns:
        s2, p2, P2, S2, m2 = R.view(gun(f, auto), spec); t = R.R.mesh(s2, p2, P2, S2).copy(); t[:, :3] += m2 - .5                                                   # around the middle of the block that turns
        i, k = AWAY[f]; a = math.radians(pitch); u = np.array([i, 0, k], float); up = np.array([0., 1, 0]); side = np.cross(u, up)
        for c in (slice(0, 3), slice(3, 6)):
            v = t[:, c]; fw, h, l = v @ u, v @ up, v @ side; t[:, c] = np.outer(fw * math.cos(a) - h * math.sin(a), u) + np.outer(fw * math.sin(a) + h * math.cos(a), up) + np.outer(l, side)
        t[:, :3] += np.array([x, y, z]) - mn + .5; meshes.append(t)
    tri = np.concatenate(meshes); w, h = size
    pts = np.array([[x, y, z] for x in (0, hi[0]) for y in (0, hi[1]) for z in (0, hi[2])], float)
    if spec[0] == 'orbit': Mx, eye = R.R.ortho(pts, spec[1], spec[2], w, h, spec[3] if len(spec) > 3 else 1), False
    else: Mx, eye = R.R.persp(np.array(spec[1:4], float) - mn, spec[4], spec[5], spec[6], w, h), True
    if tags:                                                                                              # where a block falls in the picture, for the labels of a sheet
        at = {n: Mx @ np.array([*(np.array(p, float) - mn + .5), 1]) for n, p in tags.items()}; json.dump({n: [float((q[0] + 1) / 2 * w), float((1 - q[1]) / 2 * h)] for n, q in at.items()}, open(out[:-4] + '.json', 'w'))
    lights = [p + .5 for p, q in zip(P, S) if pal[q][1].get('lit') == 'true']
    img = R.shade(*R.raster(tri, Mx, w * 2, h * 2, eye), lights, False, eye)
    R.Image.fromarray(img).resize(size, R.Image.LANCZOS).save(out); print('drawn', out, flush=True)


if __name__ == '__main__':
    bad = check()
    for b in bad: print('FAULT', b)
    low, high, post, home = turret(), turret(face='south', steps=ON_GROUND), outpost(), shieldhouse()
    print('turret', len(low[0]), 'on the ground', len(high[0]), 'watch post', len(post), 'shield house', len(home), 'blocks')
    if '--views' in sys.argv:
        d = sys.argv[sys.argv.index('--views') + 1]; os.makedirs(d, exist_ok=True)
        only = sys.argv[sys.argv.index('--only') + 1].split(',') if '--only' in sys.argv else None
        def shot(n, *a, **k):
            if not only or n in only: picture(f'{d}/{n}.png', *a, **k)
        def guns(t): return [(p, t[2]) for p in t[1]]
        shot('turret', low[0], guns(low), ('orbit', 205, 12), (1000, 1200), 50)
        shot('turret_ground', {**pad(), **high[0]}, guns(high), ('orbit', 25, 8), (1000, 1400), 50)
        shot('turret_head', {p: st for p, st in high[0].items() if p[1] > 8}, guns(high), ('orbit', 205, 40), (1100, 1000), 0)
        shot('post', post, [], ('orbit', 205, 15), (1100, 1000), 0); shot('post_back', post, [], ('orbit', 25, 25), (1100, 1000), 0)
        shot('shield', home, [], ('orbit', 25, 25), (1200, 1000), 0)
        shot('shield_cut', {p: st for p, st in home.items() if p[0] <= 0}, [], ('orbit', 270, 12), (1300, 900), 0)
        shot('shield_plan', {p: st for p, st in home.items() if p[1] < 3}, [], ('orbit', 20, 55), (1200, 1000), 0)
        if os.environ.get('DUNE_EXTRA_JAR'):
            radar, aa = outpost(real=True), turret(face='south', steps=ON_GROUND, auto=True)
            shot('radar', radar, [], ('orbit', 205, 15), (1100, 1000), 0); shot('radar_back', radar, [], ('orbit', 25, 25), (1100, 1000), 0)
            shot('turret_auto', aa[0], guns(aa), ('orbit', 25, 8), (1000, 1400), 50, auto=True)
            shot('turret_auto_head', {p: st for p, st in aa[0].items() if p[1] > 8}, guns(aa), ('orbit', 205, 40), (1100, 1000), 40, auto=True)
            post = {p: st for p, st in radar.items() if p[2] != -1 and p[2] < 0 or 'data_link' in st}                          # the back wall taken away, to see the screen and the box
            scene = {**{(x, -1, z): M + HOUSE['atreides']['roof'] + 's' for x in range(-5, 6) for z in range(-5, 3)}, **post, **{(x + 17, y, z): st for (x, y, z), st in {**pad(), **aa[0]}.items()}}
            f = aa[1][0][1] - 3
            shot('chain', scene, [((x + 17, y, z), k) for (x, y, z), k in guns(aa)], ('orbit', 332, 14), (2400, 1500), 50, auto=True, tags={
                'radar': (0, 7, -2), 'lien': (3, 3, -1), 'ecran': (-3, 1, -2), 'boitier': (1, 1, -3), 'site': (21, f + 3, 1), 'azimut': (20, f + 2, 1), 'tir': (20, f + 3, 2), 'canon': (20, f + 5, 1), 'roues': (18, f - 3, 1), 'manivelle': (18, 0, 1)})
        if only and not any(n.startswith('town') for n in only): sys.exit(bool(bad))
        import gen_caladan_capital as C
        town = C.build(armed=False)
        new, gone, gs = place(town, guns=True); w = {p: st for p, st in {**town.b, **town.keep}.items() if p not in gone}; w.update(new)
        w = {p: st for p, st in w.items() if p[1] > 0 and not st.split('[')[0].endswith((':air', 'structure_void'))}
        for n, box, spec, size in (('town_a2', (206, 48, 224, 66), ('orbit', 325, 15), (1000, 1300)), ('town_radar', (130, 0, 158, 14), ('orbit', 205, 15), (1200, 1200)),
                                   ('town_pads', (136, 0, 224, 110), ('orbit', 30, 32), (2000, 1400)), ('town_parade', (160, 160, 224, 224), ('orbit', 330, 25), (1700, 1200)),
                                   ('town', (0, 0, 224, 224), ('orbit', 330, 32), (2600, 1600))):
            x0, z0, x1, z1 = box
            shot(n, {p: st for p, st in w.items() if x0 <= p[0] < x1 and z0 <= p[2] < z1}, [g for g in gs if x0 <= g[0][0] < x1 and z0 <= g[0][2] < z1], spec, size, 50)
    sys.exit(bool(bad))
