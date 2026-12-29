"""The inside of the black domes of Giedi Prime: a levy barracks in the great one, a ration station in the small one.

Called by place_giedi_domes.py, in its design coordinates (x = 0 the axis, z south, y = 0 the top block of the plain).
The shell is not touched: the only hole is the postern, a 1 x 2 iron door in the dark joint of the closed gate."""
import math
from voxkit import AIR

M, D = 'minecraft:', 'createdeco:'
BLACK, TILE, STONE = M + 'black_concrete', M + 'deepslate_tiles', M + 'polished_blackstone'
FLOOR, LINE = M + 'polished_deepslate', M + 'light_gray_concrete'
IRON, BARS, HULL = 'create:industrial_iron_block', D + 'industrial_iron_bars', D + 'copper_hull'
PLATE = D + 'industrial_iron_hull'
GLOW_WALL = M + 'pearlescent_froglight[axis=y]'
LANTERN = M + 'soul_lantern[hanging=false,waterlogged=false]'
CRATE = M + 'stripped_dark_oak_wood[axis=y]'
ROD = M + 'end_rod[facing=south]'
SHEET, BOOKS = D + 'industrial_iron_sheet_metal', M + 'bookshelf'
LEDGERS = M + 'chiseled_bookshelf[facing={}]'
SACK = M + 'hay_block[axis=y]'
CAULDRON, SMOKER = M + 'water_cauldron[level=3]', M + 'smoker[facing=south,lit=false]'
LECTERN = M + 'lectern[facing={},has_book=false,powered=false]'
ANVIL, GRIND = M + 'anvil[facing=north]', M + 'grindstone[face=floor,facing=north]'
FIRE = M + 'campfire[facing=south,lit=true,signal_fire=false,waterlogged=false]'
DIM = 10                                        # level of the unseen lights: dim, but nothing spawns


def slab(base, kind): return f'{M}{base}_slab[type={kind},waterlogged=false]'
def stair(base, facing): return f'{M}{base}_stairs[facing={facing},half=bottom,waterlogged=false]'
def button(facing): return f'{M}dark_oak_button[face=wall,facing={facing},powered=false]'
def lever(facing): return f'{M}lever[face=wall,facing={facing},powered=false]'
def door(facing, half, hinge): return f'{D}locked_industrial_iron_door[facing={facing},half={half},hinge={hinge},open=false,powered=false]'
def ladder(facing): return f'{M}ladder[facing={facing},waterlogged=false]'
def chest(facing): return f'{M}chest[facing={facing},type=single,waterlogged=false]'


# what the save gives a loot table, a banner, a marker: {(x, y, z): ...}, [(x, y, z, tag)]
CHESTS = {
    'large': {(-32, 1, -69): ('south', 'harkonnen'), (32, 1, -34): ('west', 'harkonnen'), (32, 1, -31): ('west', 'harkonnen'),
              (-4, 1, -84): ('south', 'harkonnen_capitaine')},
    'small': {(0, 1, -39): ('south', 'giedi_usine')},
}
# harkonnen_g / harkonnen_chef: dune_camps.js posts them. gdm_*: dune_domes.js; no dune_spawn on those.
MARKS = {
    'large': [(x, 1, z, 'harkonnen_g') for x, z in ((-15, -21), (15, -21), (-14, -33), (14, -33), (-14, -63), (14, -63),
                                                   (-30, -38), (-28, -58), (30, -38), (28, -58))]
             + [(0, 1, -80, 'harkonnen_chef'), (-29, 1, -69, 'gdm_cook')],
    'small': [(6, 1, -22, 'gdm_cook'), (-4, 1, -17, 'gdm_builder'), (-4, 1, -34, 'gdm_smelter'), (5, 1, -35, 'gdm_concretemixer')],
}
DISPLAYS = {}                                   # size: [(x, y, z, item, yaw)], filled by furnish()
BANNERS = {
    'large': [(-11, 1, -24), (11, 1, -24), (-5, 2, -69), (5, 2, -69), (-3, 1, -84), (3, 1, -84)],
    'small': [(-7, 1, -24), (10, 1, -24)],
}


class Room:
    """The hollow of the shell: every cell reached from the middle, before anything is put in it."""
    def __init__(s, b, size, dome):
        s.b = b; start = (0, 1, -dome['r']); s.cells = {start}; todo = [start]
        while todo:
            x, y, z = todo.pop()
            for k in ((x + 1, y, z), (x - 1, y, z), (x, y + 1, z), (x, y - 1, z), (x, y, z + 1), (x, y, z - 1)):
                if k[1] >= 1 and k not in s.cells and k not in b:
                    assert k[1] <= dome['h'], f'{size}: the hollow is open at {k}'
                    s.cells.add(k); todo.append(k)
        s.columns = {(x, z) for x, y, z in s.cells if y == 1}
        s.displays = []

    def put(s, x, y, z, st):
        assert (x, y, z) in s.cells, f'outside the hollow: {(x, y, z)} {st}'
        s.b[x, y, z] = st

    def fill(s, x1, x2, y1, y2, z1, z2, st):
        for x in range(x1, x2 + 1):
            for y in range(y1, y2 + 1):
                for z in range(z1, z2 + 1): s.put(x, y, z, st)

    def fit(s, things):
        """A piece of furniture: all of it, or none where the shell is too low."""
        if all((x, y, z) in s.cells and s.b.get((x, y, z), AIR) == AIR for x, y, z, _ in things):
            for x, y, z, st in things: s.b[x, y, z] = st
            return True
        return False

    def wall(s, keep):
        """A partition up to the shell over the columns keep(x, z) chooses, with a band of blackstone at eye height."""
        for x, y, z in s.cells:
            if keep(x, z): s.b[x, y, z] = STONE if y == 3 else TILE

    def way(s, x1, x2, z1, z2, high=4):
        s.fill(x1, x2, 1, high, z1, z2, AIR)

    def some(s, x1, x2, y1, y2, z1, z2, st):
        """A long run of wall or shelving: what fits under the curve of the shell."""
        for x in range(x1, x2 + 1):
            for y in range(y1, y2 + 1):
                for z in range(z1, z2 + 1): s.fit([(x, y, z, st)])

    def stack(s, x, z, *blocks):
        """Blocks piled from the floor, all of them or none."""
        return s.fit([(x, y, z, st) for y, st in enumerate(blocks, 1)])


def banner(room, x, y, z):
    room.put(x, y, z, M + 'white_banner[rotation=0]')


def postern(room, zg):
    """Door in the dark joint of the gate and a tunnel through the sealed back, both at the level of the niche floor.
    The niche lies two blocks under the causeway: two half steps at its mouth, so one can walk to the door and back."""
    b = room.b
    b[0, 1, zg], b[0, 2, zg] = door('north', 'lower', 'left'), door('north', 'upper', 'left')
    b[1, 2, zg] = IRON                                              # carries both buttons
    b[1, 2, zg + 1], b[1, 2, zg - 1] = button('south'), button('north')
    b[-1, 2, zg + 1] = ROD                                          # the little lamp that shows the door at night
    for z in (zg - 1, zg - 2):
        for x in (0, 1):
            b[x, 0, z] = FLOOR
            for y in (1, 2):
                if (x, y, z) != (1, 2, zg - 1): b[x, y, z] = AIR
    for x in range(-2, 3):
        b[x, 1, 0], b[x, 2, 0] = BLACK, stair('polished_blackstone', 'south')
        b[x, 1, -1] = stair('polished_blackstone', 'south')


def floor(room, lines=lambda x, z: False):
    """A paved floor, and air over it where the ground may rise into the shell (max_rise 4 of the structure set)."""
    for x, z in room.columns:
        room.b[x, 0, z] = LINE if lines(x, z) else FLOOR
    for x, y, z in room.cells:
        if y <= 5: room.b.setdefault((x, y, z), AIR)


def large(room):
    floor(room, lambda x, z: -72 < z < -26 and (abs(x) == 8 and -64 < z < -34 or z in (-36, -58) and abs(x) <= 8))
    room.wall(lambda x, z: z == -25 and abs(x) <= 24)
    room.wall(lambda x, z: abs(x) == 25)
    room.wall(lambda x, z: z == -73 and abs(x) <= 24)
    room.wall(lambda x, z: z == -49 and abs(x) >= 26)
    room.way(-9, -6, -25, -25); room.way(6, 9, -25, -25)            # gate - drill court, off the axis
    room.way(-25, -25, -40, -37)                                    # drill court - dormitory
    room.way(-25, -25, -60, -57)                                    # drill court - canteen
    room.way(25, 25, -60, -57)                                      # drill court - cells
    room.way(-36, -33, -49, -49)                                    # dormitory - canteen
    room.way(-2, 1, -73, -73)                                       # drill court - pay office
    postern(room, -15)

    # the gate room: a screen of bars before the stairs, two searching desks, crates
    room.fill(-4, 5, 1, 3, -22, -22, BARS)
    for x in (-4, 5): room.fill(x, x, 1, 3, -22, -22, IRON)
    for x in (-18, 17):
        room.fill(x, x + 1, 1, 1, -22, -22, slab('polished_blackstone', 'top'))
        room.put(x, 2, -22, LANTERN)
    for x, z, high in ((-15, -24, 2), (-14, -24, 1), (-13, -24, 2), (13, -24, 2), (14, -24, 2), (15, -24, 1)):
        room.fill(x, x, 1, high, z, z, CRATE)
    for x in (-13, -3, 3, 13): room.b[x, 3, -25] = GLOW_WALL

    # the drill court: four lit pillars, posts to strike, the officers' dais, a gallery round three sides
    for x0 in (-13, 12):
        for z0 in (-36, -60):
            for x, y, z in list(room.cells):
                if x0 <= x <= x0 + 1 and z0 <= z <= z0 + 1: room.b[x, y, z] = GLOW_WALL if y in (4, 10, 16) else IRON
    for x in (-6, -3, 3, 6):
        for z in (-42, -47, -52):
            room.put(x, 1, z, M + 'deepslate_tile_wall[up=true]'); room.put(x, 2, z, M + 'hay_block[axis=y]')
    room.fill(-5, 5, 1, 1, -69, -66, STONE)
    for x in range(-2, 3): room.put(x, 1, -65, stair('polished_blackstone', 'north'))
    deck = [(x, z) for x, z in room.columns if -24 <= x <= 24 and -72 <= z <= -28 and (abs(x) >= 22 and z <= -28 or z <= -70)
            and all((x, y, z) in room.cells for y in range(1, 9))]
    for x, z in deck: room.put(x, 6, z, slab('polished_deepslate', 'top'))
    for x, z in deck:
        edge = abs(x) == 22 and z > -70 or z == -70 and abs(x) < 22
        if edge: room.put(x, 7, z, BARS)
    for side, facing in ((-1, 'east'), (1, 'west')):
        room.fill(22 * side, 22 * side, 1, 6, -31, -31, IRON)
        room.put(22 * side, 7, -31, AIR)
        for y in range(1, 7): room.put(21 * side, y, -31, ladder(facing))

    side_walls(room)
    dormitory(room)
    canteen(room)
    armoury(room)
    cells(room)
    pay_office(room)

    # arms chests of the court, under the gallery
    for x in (-24, 24):
        for z in (-68, -66, -54, -52, -46, -44, -32, -30): room.fit([(x, 1, z, CRATE)])

    ceilings(room)


# The rooms of the side aisles and of the pay office are closed boxes under the shell: straight walls where it comes
# down, a black ceiling at y = 6, girders and pipes under it, cold white slits. The drill court is left as it is.
ROOF = 6
RIB = M + 'polished_basalt[axis=y]'
WHITE = M + 'sea_lantern'
DECK = M + 'gray_concrete'
GIRDER = 'create:metal_girder[x=true]'
CONDUIT = 'create:metal_girder[z=true]'
SACKS = M + 'light_gray_wool'
FRAME = D + 'industrial_iron_trapdoor[facing=north,half=top,open=false,powered=false,waterlogged=false]'


def lamp(level): return f'{M}light[level={level},waterlogged=false]'


def aisle(x, z):
    """The columns of the closed rooms: both side aisles (beyond |x| = 25) and the pay office behind the court."""
    return 26 <= abs(x) and -72 <= z <= -25 or abs(x) <= 24 and z <= -74


def tall(room, x, z): return all((x, y, z) in room.cells for y in range(1, ROOF + 1))


def inner(room, x, z): return aisle(x, z) and tall(room, x, z)


def edge(room, side, z):
    """The outermost column of a side aisle where one can stand upright (side -1 west, 1 east)."""
    n = 26
    while inner(room, side * (n + 1), z): n += 1
    return side * n


def ribbed(x, y, z):
    if (x + z) % 3 == 0: return RIB
    return WHITE if (x + z) % 6 == 4 and y <= 3 else TILE


def side_walls(room):
    """Straight walls instead of the curve of the shell, and the two ends of the side aisles."""
    for x, y, z in room.cells:
        outside = aisle(x, z) and not tall(room, x, z)
        ends = abs(x) >= 26 and z in (-24, -73)
        if (outside or ends) and (x, 1, z) not in CHESTS['large']: room.b[x, y, z] = ribbed(x, y, z)
    for x, z in room.columns:
        if inner(room, x, z): room.b[x, 0, z] = DECK


def ceilings(room):
    """Last: ceiling, girders every four blocks, a pipe along the outer wall, white slots and unseen fill light."""
    cols = sorted(k for k in room.columns if inner(room, *k))
    for x, z in cols:
        if (x, ROOF, z) in room.cells and room.b.get((x, ROOF, z), AIR) == AIR:
            room.b[x, ROOF, z] = WHITE if z % 4 == 2 and x % 4 in (1, 2) else SHEET if x % 4 == 0 else TILE
        if room.b.get((x, ROOF - 1, z), AIR) != AIR: continue
        if z % 4 == 0: room.fit([(x, ROOF - 1, z, GIRDER)])
        elif abs(x) == 26 and z > -74 or z == -83: room.fit([(x, ROOF - 1, z, CONDUIT if z > -74 else M + 'chain[axis=x,waterlogged=false]')])
    for x, z in cols:                                               # white panels low in the walls, the court's excepted
        for nx, nz in ((x + 1, z), (x - 1, z), (x, z + 1), (x, z - 1)):
            if inner(room, nx, nz) or abs(nx) == 25 or nz in (-25, -73) or (nx + nz) % 4: continue
            for y in (2, 3):
                if room.b.get((nx, y, nz)) in (TILE, RIB) and (nx, y, nz) in room.cells: room.b[nx, y, nz] = WHITE
    for x, z in cols:
        if x % 4 == 0 and z % 4 == 1: room.fit([(x, 4, z, lamp(13))])


def bunk(room, x, z, dx):
    """Two berths one over the other, head at x, feet toward dx."""
    facing = 'west' if dx > 0 else 'east'
    things = []
    for part, at in (('head', x), ('foot', x + dx)):
        bed = f'{M}gray_bed[facing={facing},occupied=false,part={part}]'
        things += [(at, 1, z, bed), (at, 2, z, FRAME), (at, 3, z, bed)]
    return room.fit(things)


def berth(room, x, z):
    """Small dome: two berths one over the other, four long, a post at head and foot."""
    things = [(x + i, y, z, slab('dark_oak', 'bottom')) for i in (1, 2) for y in (1, 3)]
    things += [(x + i, y, z, M + 'dark_oak_fence') for i in (0, 3) for y in (1, 2, 3)]
    return room.fit(things)


def locker(room, x, z, high=3):
    return room.fit([(x, y, z, SHEET if y < high else IRON) for y in range(1, high + 1)])


def dormitory(room):
    """West front: four ranks of two-tier bunks, a wall of lockers between the middle ones, a locker at each bed head."""
    for z in range(-47, -24):
        cross = -41 <= z <= -36                                     # from the court door to the far wall
        if cross or z < -46: continue
        room.fit([(-32, y, z, SHEET if z % 2 else IRON) for y in (1, 2, 3)])
        far = edge(room, -1, z)
        if z % 2 == 0:
            if far <= -37: bunk(room, far, z, 1)
            bunk(room, -33, z, -1); bunk(room, -31, z, 1); bunk(room, -26, z, -1)
        else:
            if far <= -37: locker(room, far, z, 2)
            locker(room, -26, z, 2)


def canteen(room):
    """West back: refectory (two rows of long tables), the serving counter, the kitchen and its stores."""
    for x in (-35, -30):
        for z in range(-61, -51):
            room.fit([(x, 1, z, slab('deepslate_tile', 'top'))])
            room.fit([(x - 1, 1, z, stair('polished_blackstone', 'west'))])
            room.fit([(x + 1, 1, z, stair('polished_blackstone', 'east'))])
            if z % 4 == 1: room.fit([(x, 2, z, LANTERN)])
    for x in range(edge(room, -1, -63), -25):                       # the counter, open two wide, and the hatch over it
        if x not in (-28, -27): room.put(x, 1, -63, SHEET)
        for y in (4, 5): room.put(x, y, -63, TILE)
        if x % 4 == 0: room.put(x, 1, -63, IRON); room.put(x, 2, -63, IRON); room.put(x, 3, -63, IRON)
    for x in range(edge(room, -1, -72), -25):                       # the range along the back, one hood over it all
        room.stack(x, -72, SMOKER, SMOKER if x % 4 else IRON, IRON)
        for y in (4, 5): room.fit([(x, y, -72, IRON if x % 4 == 0 else AIR)])
        room.fit([(x, 3, -71, slab('polished_blackstone', 'bottom'))])
    for x in (-31, -30, -29, -28):                                  # the work island, pans hung over it
        room.fit([(x, 1, -67, CAULDRON if x == -31 else STONE)])
        if x != -31:
            room.fit([(x, 2, -67, {-30: M + 'flower_pot', -29: LANTERN, -28: M + 'flower_pot'}[x])])
            room.fit([(x, y, -67, M + 'chain[axis=y,waterlogged=false]') for y in (4, 5)])
    for z in (-70, -69, -68): room.fit([(-26, 1, z, CAULDRON)])      # sinks, then a worktop
    for z in (-67, -66, -65):
        room.fit([(-26, 1, z, slab('polished_blackstone', 'top'))])
        if z != -66: room.fit([(-26, 2, z, M + 'flower_pot')])
    for z in range(-70, -64):                                       # the larder: cupboards and open shelves in turn
        far = edge(room, -1, z)
        if {(far, 1, z), (far - 1, 1, z)} & set(CHESTS['large']): continue
        if z % 2: room.stack(far, z, SHEET, SHEET, SHEET)
        else: room.stack(far, z, IRON, IRON, M + 'flower_pot')
    for z in (-56, -55, -54):                                       # water against the outer wall
        room.stack(edge(room, -1, z), z, IRON, IRON, IRON)


def show(room, x, y, z, item, yaw):
    """An arm hung flat on a rack: a display entity, nothing to take."""
    room.displays.append((x, y, z, 'dune:' + item, yaw))


ARMS = ('fusil_harkonnen', 'fusil_harkonnen', 'fusil_lasgun', 'fusil_harkonnen', 'fusil_maula')


def rack_face(room, column, z, face, n):
    """Three arms one over the other on the face x = face of the panel that stands in this column."""
    for y in (1.65, 2.4, 3.15):
        show(room, face, y, z + .5, ARMS[n % len(ARMS)], 90); n += 1


def twin_door(room, along, line, first):
    """Two leaves side by side in a wall one block thick (along 'z': the wall x = line; along 'x': the wall z = line),
    the leaves at `first` and first + 1. A lever on either post, either side: it powers its post, the dust laid inside
    the wall over the posts and the leaves, and so both leaves at once. A header each side hides the dust."""
    def at(t, side, y): return (line + side, y, t) if along == 'z' else (t, y, line + side)
    facing = {'z': ('west', 'east'), 'x': ('north', 'south')}[along]
    lie = {'z': 'east=none,north=side,power=0,south=side,west=none', 'x': 'east=side,north=none,power=0,south=none,west=side'}
    for t, hinge in ((first, 'left'), (first + 1, 'right')):
        way = 'east' if along == 'z' else 'north'
        room.b[at(t, 0, 1)], room.b[at(t, 0, 2)] = door(way, 'lower', hinge), door(way, 'upper', hinge)
        room.b[at(t, 0, 3)] = TILE
    for t in (first - 1, first + 2):
        for y in (1, 2, 3): room.b[at(t, 0, y)] = IRON
        for side, face in zip((-1, 1), facing): room.put(*at(t, side, 3), lever(face))
    for t in range(first - 1, first + 3):
        room.b[at(t, 0, 4)] = f'{M}redstone_wire[{lie[along]}]'
        room.b[at(t, 0, 5)] = TILE
        for side in (-1, 1): room.b[at(t, side, 4)] = TILE


def armoury(room):
    """East front: a grille with two leaves that either lever opens together; full racks on the wall and on two islands."""
    for z in (-44, -43, -42, -37, -36, -35):
        for y in (1, 2, 3): room.b[25, y, z] = BARS
    twin_door(room, 'z', 25, -40)
    n = 0
    for z in range(-48, -25, 2):                                    # the wall racks, two blocks a panel
        for k in (z, z + 1):
            far = edge(room, 1, k)
            for y in (1, 2, 3):
                if (far + 1, y, k) in room.cells: room.put(far + 1, y, k, SHEET)
        far = min(edge(room, 1, z), edge(room, 1, z + 1))
        if (far + 1, 3, z) in room.cells: rack_face(room, far + 1, z + .5, far + .94, n); n += 1
    for x in (29, 34):
        for z1, z2 in ((-46, -43), (-34, -27)):
            for z in range(z1, z2 + 1):
                room.stack(x, z, SHEET, SHEET, SHEET)
            for z in range(z1, z2, 2):
                if (x, 3, z + 1) in room.cells and room.b.get((x, 3, z + 1)) == SHEET:
                    rack_face(room, x, z + .5, x - .06, n); rack_face(room, x, z + .5, x + 1.06, n + 2); n += 1
    for x, st in ((27, ANVIL), (28, GRIND)): room.fit([(x, 1, -48, st)])
    for x, z, high in ((31, -48, 2), (32, -48, 1), (31, -25, 1), (32, -25, 2), (33, -48, 2)):
        room.stack(x, z, *[IRON] * high)


def cell(room, x1, front, back, step):
    """Three wide: a front of bars with its barred door; inside a berth, a bench, a pail and a chain. `step` is
    toward the back."""
    for y in (1, 2, 3):
        room.fit([(x1, y, front, BARS)])
    facing = 'south' if step > 0 else 'north'
    room.fit([(x1 + 1, 1, front, door(facing, 'lower', 'left')), (x1 + 1, 2, front, door(facing, 'upper', 'left')),
              (x1 + 1, 3, front, BARS)])
    for y in (1, 2, 3): room.fit([(x1 + 2, y, front, RIB)])
    room.put(x1 + 2, 2, front + 1, button('south')); room.put(x1 + 2, 2, front - 1, button('north'))
    for y in (4, 5): room.fill(x1, x1 + 2, y, y, front, front, TILE)
    room.fit([(x1, 1, back, f'{M}gray_bed[facing=west,occupied=false,part=head]'),
              (x1 + 1, 1, back, f'{M}gray_bed[facing=west,occupied=false,part=foot]')])
    room.fit([(x1 + 2, 1, back, M + 'cauldron')])
    room.fit([(x1, 1, back - 2 * step, slab('polished_blackstone', 'bottom'))])
    room.fit([(x1, y, back - step, M + 'chain[axis=y,waterlogged=false]') for y in (3, 4, 5)])
    room.fit([(x1 + 1, ROOF - 2, back - step, lamp(12))])
    room.fit([(x1 + 1, ROOF, back - 2 * step, WHITE)])


def cells(room):
    """East back: a passage three wide between two rows of cells, the guard post behind the north row."""
    for front, rear, step in ((-56, -50, 1), (-60, -65, -1)):
        for x in (29, 33, 37):
            for z in range(min(front, rear), max(front, rear) + 1):
                for y in range(1, ROOF): room.fit([(x, y, z, TILE)])
        for x1 in (30, 34):
            cell(room, x1, front, rear, step)
        for x in range(29, 38):
            for y in range(1, ROOF): room.fit([(x, y, rear - 1 if step < 0 else -49, TILE)])
    for x in range(38, 45):                                         # the blind end of the passage and behind the rows
        for z in range(-66, -49):
            if inner(room, x, z):
                for y in range(1, ROOF): room.fit([(x, y, z, ribbed(x, y, z))])
    # the guard post: a desk, the ledger, a stool, arms at hand
    for x in (28, 29, 30): room.fit([(x, 1, -69, slab('polished_blackstone', 'top'))])
    room.fit([(29, 2, -69, LECTERN.format('north'))])
    room.fit([(29, 1, -70, stair('blackstone', 'north'))])
    for x in (27, 28, 29): room.stack(x, -72, SHEET, SHEET, SHEET)
    for x in (27, 29): show(room, x + .5, 2.4, -70.94, 'fusil_harkonnen', 0)
    room.stack(31, -71, IRON, IRON); room.stack(32, -70, IRON)


def shelf(room, x, z, facing):
    """A rank of the archives: a steel base, a shelf full of registers, a steel cap."""
    full = ','.join(f'slot_{i}_occupied=true' for i in range(6))
    books = f'{M}chiseled_bookshelf[facing={facing},{full}]'
    return room.stack(x, z, SHEET, books, SHEET, IRON)


def pay_office(room):
    """North: the public side, the barred wickets of the counter, the counting room and its strong box, the archives."""
    for x in (-13, 12):
        for z in range(-84, -73):
            for y in range(1, ROOF):
                if z not in (-76, -75) or y > 3: room.fit([(x, y, z, ribbed(x, y, z))])
    for x in range(-12, 12):                                        # a wicket every four blocks, a lamp over each
        window = x % 4 == 1
        room.fit([(x, 1, -78, SHEET)])
        room.fit([(x, 2, -78, RIB if x % 4 == 3 else AIR if window else BARS)])
        room.fit([(x, 3, -78, RIB if x % 4 == 3 else BARS)])
        room.fit([(x, 4, -78, WHITE if window else TILE)]); room.fit([(x, 5, -78, TILE)])
        if window: room.fit([(x, 1, -77, slab('polished_blackstone', 'top'))])
    for x in (6, 7, 8, 9):
        for y in range(1, 6): room.b.pop((x, y, -78), None); room.b[x, y, -78] = AIR
        room.b.pop((x, 1, -77), None); room.b[x, 1, -77] = AIR
    twin_door(room, 'x', -78, 7)
    for x1, x2 in ((-10, -5), (-1, 4)):                             # the counting tables: ledgers, ink, a lamp
        for x in range(x1, x2 + 1):
            room.fit([(x, 1, -81, slab('polished_blackstone', 'top'))])
            top = LECTERN.format('north') if (x - x1) % 3 == 0 else LANTERN if (x - x1) % 3 == 1 else M + 'flower_pot'
            room.fit([(x, 2, -81, top)])
            if (x - x1) % 2 == 0: room.fit([(x, 1, -82, stair('blackstone', 'north'))])
    for y in (1, 2): room.fit([(-6, y, -84, IRON)])                 # the strong box in its steel niche
    for x in (-6, -5, -4): room.fit([(x, 3, -84, IRON)])
    for x in range(-12, 12):                                        # registers against the back wall
        if x not in range(-6, -1) and x not in (2, 3, 4): shelf(room, x, -84, 'south')
    for x in (-10, -9, -8, -4, -3, -2, 2, 3):
        room.fit([(x, 1, -74, stair('polished_blackstone', 'south'))])
    for side in (-1, 1):                                            # the archives: full shelves in ranks, two wide between
        for n in (15, 18, 21, 24):
            x = side * n if side > 0 else side * n - 1
            for z in range(-83, -76): shelf(room, x, z, 'west' if side > 0 else 'east')


def small(room):
    floor(room, lambda x, z: x in (-3, 3) and -24 < z < -14)
    room.wall(lambda x, z: z == -25)
    room.way(-2, 0, -25, -25)
    postern(room, -9)

    # the counter of the rations and its stools, the cook's side, the benches and the table, the fire under its grate
    room.fill(3, 10, 1, 1, -20, -20, STONE)
    for x in (4, 9): room.put(x, 2, -20, LANTERN)
    for x in (6, 7): room.put(x, 2, -20, M + 'flower_pot')
    for x in (4, 6, 8, 10): room.stack(x, -18, stair('dark_oak', 'south'))
    for x, st in ((8, SMOKER), (9, CAULDRON), (10, SMOKER)): room.stack(x, -23, st)
    for x in (4, 5): room.stack(x, -23, SACK, SACK)
    for x, z, high in ((12, -22, 3), (13, -22, 2), (12, -21, 1), (11, -16, 2), (12, -16, 1)):
        room.stack(x, z, *[CRATE] * high)
    for x in range(-11, -5):
        room.fit([(x, 1, -16, stair('blackstone', 'south'))])
        room.fit([(x, 1, -17, slab('polished_blackstone', 'top'))])
        room.fit([(x, 1, -18, stair('blackstone', 'north'))])
    room.fit([(-8, 2, -17, LANTERN)])
    room.put(-10, 1, -22, FIRE)
    for x in (-11, -10, -9):
        for z in (-23, -22, -21):
            if (x, z) != (-10, -22): room.put(x, 1, z, M + 'deepslate_tile_wall[up=true]')
            room.put(x, 4, z, BARS)
    for x in (-5, 4): room.b[x, 3, -25] = GLOW_WALL

    # the store: static tanks, the mill, ration shelving in ranks, sacks, bunks
    for x0 in (-11, 9):
        room.fit([(x, y, z, HULL) for x in (x0, x0 + 1, x0 + 2) for z in (-32, -31, -30) for y in (1, 2, 3, 4)])
    for x0 in (-10, 8):
        room.fit([(x, y, z, PLATE) for x in (x0, x0 + 1) for z in (-39, -38) for y in (1, 2, 3)])
    room.fit([(x, y, z, IRON) for x in (-1, 0, 1) for z in (-33, -32) for y in (1, 2)])
    room.fit([(0, y, -32, M + 'chain[axis=y,waterlogged=false]') for y in (3, 4, 5)])
    for side in (-1, 1):
        for i in (15, 18):
            for z in range(-35, -26):
                room.stack(i * side, z, CRATE, SHEET if z % 4 == 0 else SACK, CRATE if z % 2 else SHEET)
        for i in range(4, 14):                                      # against the partition
            room.stack(i * side, -26, CRATE, slab('dark_oak', 'bottom') if i % 3 else SACK, slab('dark_oak', 'top'))
        for i, z, high in ((6, -30, 2), (7, -30, 1), (6, -29, 1), (7, -29, 1), (4, -38, 2), (5, -38, 1), (12, -36, 2), (13, -35, 1)):
            room.stack(i * side, z, *[SACK] * high)
        for i, z1, z2 in ((7, -37, -33), (10, -36, -34)):           # free-standing ranks of the reserve
            for z in range(z1, z2 + 1):
                room.stack(i * side, z, CRATE, SACK if z % 2 else SHEET, slab('dark_oak', 'bottom'))
    for x in range(-8, 9): room.fit([(x, 5, -31, BARS)])
    for x in (-8, 5): berth(room, x, -42)
    room.fit([(-3, 1, -40, LANTERN)]); room.fit([(3, 1, -40, LANTERN)])


def furnish(b, size, dome):
    room = Room(b, size, dome)
    (large if size == 'large' else small)(room)
    DISPLAYS[size] = room.displays
    for at, (facing, _) in CHESTS[size].items(): room.put(*at, chest(facing))
    for at in BANNERS[size]: banner(room, *at)
    for x, y, z, tag in MARKS[size]:
        assert (x, y, z) in room.cells and b.get((x, y, z), AIR) == AIR, f'{size}: no room for {tag} at {(x, y, z)}: {b.get((x, y, z))}'


# ---- light: what Giedi needs is block light above 0 wherever something could stand
CLEAR = (M + 'air', M + 'light[', BARS, M + 'end_rod', M + 'campfire', M + 'soul_lantern', M + 'chain', M + 'ladder', M + 'lever',
         M + 'polished_blackstone_button', D + 'industrial_iron_door', D + 'locked_industrial_iron_door')
SHINES = {M + 'sea_lantern': 15, M + 'pearlescent_froglight': 15, M + 'campfire': 15, M + 'end_rod': 14, M + 'soul_lantern': 10}


def emission(st):
    if st.startswith(M + 'light['): return int(st.split('level=')[1].split(',')[0])
    return SHINES.get(st.split('[')[0], 0)


def lights(b, dome):
    """Unseen dim lights, only where the lamps one sees do not reach."""
    xs, ys, zs = ([k[i] for k in b] for i in range(3))
    box = ((min(xs) - 1, max(xs) + 1), (1, max(ys) + 1), (min(zs) - 1, max(zs) + 1))
    roof = {}
    for (x, y, z), s in b.items():
        if not s.startswith(CLEAR): roof[x, z] = max(y, roof.get((x, z), 0))
    def open_at(k):
        s = b.get(k)
        return k[1] >= 1 if s is None else s.startswith(CLEAR)
    light = {}
    def spread(k, level):
        light[k] = level; todo = [k]
        while todo:
            nxt = []
            for x, y, z in todo:
                v = light[x, y, z] - 1
                if v < 1: continue
                for n in ((x + 1, y, z), (x - 1, y, z), (x, y + 1, z), (x, y - 1, z), (x, y, z + 1), (x, y, z - 1)):
                    if light.get(n, 0) < v and all(a <= c <= d for c, (a, d) in zip(n, box)) and open_at(n):
                        light[n] = v; nxt.append(n)
            todo = nxt
    for k, s in b.items():
        e = emission(s)
        if e > light.get(k, 0): spread(k, e)
    under = sorted((y, z, x) for (x, z), top in roof.items() for y in range(1, top))
    chests = {(x, y - 1, z) for (x, y, z), s in b.items() if s.startswith(M + 'chest')}   # a light over a chest: barrel
    for step in (7, 1):                                             # a loose grid first, then the corners left
        for y, z, x in under:
            k = (x, y, z)
            if light.get(k) or not open_at(k) or b.get(k, AIR) != AIR or (x, y - 1, z) in chests: continue
            if step > 1 and (x % step or z % step or y % 5 != 2): continue
            b[k] = f'{M}light[level={DIM},waterlogged=false]'; spread(k, DIM)
