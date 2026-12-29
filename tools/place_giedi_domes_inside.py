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
def button(facing): return f'{M}polished_blackstone_button[face=wall,facing={facing},powered=false]'
def lever(facing): return f'{M}lever[face=wall,facing={facing},powered=false]'
def door(facing, half, hinge): return f'{D}industrial_iron_door[facing={facing},half={half},hinge={hinge},open=false,powered=false]'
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

    dormitory(room)
    canteen(room)
    armoury(room)
    cells(room)
    pay_office(room)

    # arms chests of the court, under the gallery
    for x in (-24, 24):
        for z in (-68, -66, -54, -52, -46, -44, -32, -30): room.fit([(x, 1, z, CRATE)])


def bunk(room, x, z):
    """Two berths one over the other, four long, a post at head and foot."""
    things = [(x + i, y, z, slab('dark_oak', 'bottom')) for i in (1, 2) for y in (1, 3)]
    things += [(x + i, y, z, M + 'dark_oak_fence') for i in (0, 3) for y in (1, 2, 3)]
    return room.fit(things)


def dormitory(room):
    """West front: bunks in ranks, a locker between two of them, two blocks of aisle between ranks."""
    for z in (-47, -44, -35, -32, -29, -26):
        for x in (-33, -40):
            if bunk(room, x, z): room.stack(x - 1, z, PLATE, PLATE)
        bunk(room, -46, z)
    for z in (-41, -38):
        for x in (-40, -46): bunk(room, x, z)
    for z in (-46, -34, -25): room.fit([(-27, 1, z, LANTERN)])


def canteen(room):
    """West back: two long tables with their benches, the counter, and the kitchen behind it."""
    for z in (-54, -61):
        for x in range(-38, -29):
            room.fit([(x, 1, z, slab('polished_blackstone', 'top'))])
            room.fit([(x, 1, z - 1, stair('blackstone', 'north'))])
            room.fit([(x, 1, z + 1, stair('blackstone', 'south'))])
        for x in (-36, -32): room.fit([(x, 2, z, LANTERN)])
    room.some(-42, -36, 1, 1, -66, -66, STONE)                      # the counter, open two wide
    room.some(-33, -27, 1, 1, -66, -66, STONE)
    for x in (-40, -37, -31, -28): room.fit([(x, 2, -66, LANTERN if x in (-37, -31) else M + 'flower_pot')])
    for x in (-37, -36, -35, -29, -28, -27):                        # ovens and water against the back
        room.stack(x, -70, SMOKER if x < -30 else CAULDRON)
    room.fit([(-39, 1, -69, FIRE), (-39, 4, -69, BARS)] + [(-39, y, -69, HULL) for y in (5, 6, 7)])
    for x, high in ((-42, 2), (-41, 3), (-26, 2), (-26, 3)):
        room.stack(x, -69 if x < -30 else -71, *[SACK] * high)
    for z in (-52, -51):
        for x in (-41, -40, -39): room.stack(x, z, HULL, HULL, HULL)     # the water tank


def rack(room, x1, x2, z):
    """Arms held upright: a plate base, two rows of bars, a plate rail on the posts."""
    for x in range(x1, x2 + 1):
        post = (x - x1) % 4 == 0
        room.stack(x, z, PLATE, IRON if post else BARS, IRON if post else BARS)


def armoury(room):
    """East front: a grille with two leaves, a lever for each on both sides; racks, benches, crates."""
    for z in (-44, -43, -42, -37, -36, -35):
        for y in (1, 2, 3): room.b[25, y, z] = BARS
    for z, hinge in ((-40, 'left'), (-39, 'right')):
        room.b[25, 1, z], room.b[25, 2, z] = door('east', 'lower', hinge), door('east', 'upper', hinge)
        room.b[25, 3, z] = TILE
    for z in (-41, -38):
        room.put(24, 2, z, lever('west')); room.put(26, 2, z, lever('east'))
    for z in (-46, -43): rack(room, 28, 40, z)
    for z in (-28, -25): rack(room, 28, 40, z)
    for x, st in ((35, ANVIL), (36, M + 'smithing_table'), (37, GRIND), (38, M + 'crafting_table'), (39, ANVIL)):
        room.stack(x, -36, st)
        room.stack(x, -33, st if x % 2 else SHEET)
    for x, z, high in ((42, -40, 3), (43, -40, 2), (42, -39, 2), (43, -37, 1), (42, -34, 2), (43, -34, 3), (42, -33, 1),
                       (27, -32, 2), (27, -31, 1), (27, -46, 2)):
        room.stack(x, z, *[CRATE] * high)
    for z in (-40, -30): room.fit([(40, 1, z, GLOW_WALL)])


def cells(room):
    """East back: two rows of cells off one passage, each shut on three sides, and the guard's post by the door."""
    for front, back, step in ((-60, -65, -1), (-54, -49, 1)):
        for x in (28, 32, 36, 40):                                  # the sides
            room.some(x, x, 1, 3, min(front, back), max(front, back), TILE)
        room.some(29, 39, 1, 3, back, back, TILE)
        for x0 in (29, 33, 37):
            room.some(x0 + 2, x0 + 2, 1, 3, front, front, BARS)     # the front: bars, two blocks of opening
            for d in (2, 3): room.fit([(x0, 1, front + step * d, slab('dark_oak', 'bottom'))])
            room.fit([(x0 + 2, 1, front + step * 4, M + 'cauldron')])
    # the post: a desk, a seat, the register, a rack
    for x in (28, 29, 30): room.fit([(x, 1, -69, slab('polished_blackstone', 'top'))])
    room.fit([(29, 2, -69, LANTERN)])
    room.stack(29, -70, stair('dark_oak', 'north'))
    room.stack(31, -69, LECTERN.format('south'))
    rack(room, 33, 37, -69)


def pay_office(room):
    """Back: the pay counter with its wickets, the clerks behind, archive stacks on both sides."""
    for side in (-1, 1):
        for i in range(3, 13):
            x = i * side
            room.fit([(x, 1, -77, STONE)])
            if i not in (5, 6, 9, 10): room.fit([(x, 2, -77, BARS), (x, 3, -77, BARS)])
            else: room.fit([(x, 3, -77, BARS)])
        for i in (5, 9):
            room.stack(i * side, -79, LECTERN.format('south'))
            room.stack(i * side, -80, stair('dark_oak', 'north'))
        for i, books in ((15, LEDGERS.format('east' if side < 0 else 'west')), (18, BOOKS), (21, LEDGERS.format('east' if side < 0 else 'west'))):
            for z in range(-82, -75):
                room.stack(i * side, z, books, BOOKS, books if z % 3 else SHEET)
        for i in (8, 9, 10, 11):
            room.stack(i * side, -83, BOOKS, LEDGERS.format('south'), BOOKS)
    for x in (-6, 6): room.fit([(x, 1, -84, GLOW_WALL)])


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
    for x in (-8, 5): bunk(room, x, -42)
    room.fit([(-3, 1, -40, LANTERN)]); room.fit([(3, 1, -40, LANTERN)])


def furnish(b, size, dome):
    room = Room(b, size, dome)
    (large if size == 'large' else small)(room)
    for at, (facing, _) in CHESTS[size].items(): room.put(*at, chest(facing))
    for at in BANNERS[size]: banner(room, *at)
    for x, y, z, tag in MARKS[size]:
        assert (x, y, z) in room.cells and b.get((x, y, z), AIR) == AIR, f'{size}: no room for {tag} at {(x, y, z)}: {b.get((x, y, z))}'


# ---- light: what Giedi needs is block light above 0 wherever something could stand
CLEAR = (M + 'air', M + 'light[', BARS, M + 'end_rod', M + 'campfire', M + 'soul_lantern', M + 'chain', M + 'ladder', M + 'lever',
         M + 'polished_blackstone_button', D + 'industrial_iron_door')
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
