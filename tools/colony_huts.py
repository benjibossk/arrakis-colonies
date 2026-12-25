"""Every other hut of a MineColonies style, drawn from one table: a leaning hall, an optional yard on the west side, a roof family and the furniture added at each level.
Used by colony_styles.py: Town is mixed into the class of a House, which gives the materials and the shapes."""
import re

DIR = {'north': (0, -1), 'south': (0, 1), 'west': (-1, 0), 'east': (1, 0)}
OPP = {'north': 'south', 'south': 'north', 'west': 'east', 'east': 'west'}
AIR, SUB, SOLID = 'minecraft:air', 'structurize:blocksubstitution', 'structurize:blocksolidsubstitution'
STAIR = '[facing={o},half=bottom,shape=straight,waterlogged=false]'
# furniture: blocks from the floor up. {f} looks into the room, {o} to the wall
ITEMS = {
    'furnace': ['minecraft:furnace[facing={f},lit=false]'], 'smoker': ['minecraft:smoker[facing={f},lit=false]'], 'blast': ['minecraft:blast_furnace[facing={f},lit=false]'],
    'craft': ['minecraft:crafting_table'], 'barrel': ['minecraft:barrel[facing={f},open=false]'], 'barrels': ['minecraft:barrel[facing={f},open=false]'] * 2,
    'books': ['minecraft:bookshelf'] * 3, 'lectern': ['minecraft:lectern[facing={f},has_book=false,powered=false]'], 'anvil': ['minecraft:anvil[facing={f}]'],
    'grind': ['minecraft:grindstone[face=floor,facing={f}]'], 'smith': ['minecraft:smithing_table'], 'carto': ['minecraft:cartography_table'], 'loom': ['minecraft:loom[facing={f}]'],
    'cutter': ['minecraft:stonecutter[facing={f}]'], 'fletch': ['minecraft:fletching_table'], 'compost': ['minecraft:composter[level=0]'], 'water': ['minecraft:water_cauldron[level=3]'],
    'brew': ['TRIM', 'minecraft:brewing_stand[has_bottle_0=false,has_bottle_1=false,has_bottle_2=false]'], 'soul': ['minecraft:soul_sand'], 'hay': ['minecraft:hay_block[axis=y]'],
    'logs': ['LOG[axis=y]'] * 2, 'stone': ['TRIM', 'FOOT'], 'bricks': ['WALL', 'WALL'], 'pot': ['minecraft:decorated_pot[cracked=false,facing={f},waterlogged=false]'],
    'plant': ['TRIM', 'minecraft:potted_dead_bush'], 'cactus': ['TRIM', 'minecraft:potted_cactus'], 'leaves': ['HEDGE'] * 2,
    'glass': ['minecraft:glass', 'minecraft:brown_stained_glass'], 'wool': ['minecraft:green_wool', 'minecraft:black_wool'], 'copper': ['minecraft:cut_copper', 'minecraft:copper_block'],
    'iron': ['minecraft:iron_block'], 'gear': ['create:andesite_casing', 'create:brass_casing'], 'hopper': ['minecraft:hopper[enabled=true,facing=down]'],
    'barrelc': ['minecolonies:barrel_block[facing={f},variant=0perc]'], 'enchant': ['minecraft:enchanting_table'], 'dummy': ['minecraft:hay_block[axis=y]', 'minecraft:carved_pumpkin[facing={f}]'],
    'target': ['TRIM', 'minecraft:target[power=0]'], 'bell': ['minecraft:bell[attachment=floor,facing={f},powered=false]'], 'sandbox': ['minecraft:suspicious_sand[dusted=0]'],
    'melange': ['minecraft:orange_glazed_terracotta[facing={f}]'],
}


class Room:
    """Places furniture along the walls and in the middle. The order never changes, so level N+1 always contains level N."""
    def __init__(s, st, p, r, y, keep):
        s.st, s.p, s.r, s.y, s.used, s.keep = st, p, r, y, set(), set(keep)
        x1, z1, x2, z2 = r
        back = [(x, z2, 'north') for x in range(x1, x2 + 1)]
        west, east = ([(x, z, f) for z in range(z2 - 1, z1, -1)] for x, f in ((x1, 'east'), (x2, 'west')))
        s.slots = back + [c for q in zip(west, east) for c in q] + [(x, z1, 'south') for x in range(x1, x2 + 1)]

    def inside(s, x, z): return s.r[0] <= x <= s.r[2] and s.r[1] <= z <= s.r[3]
    def free(s, *cells): return all(s.inside(*c) and c not in s.used and c not in s.keep for c in cells)

    def stack(s, x, z, f, name):
        if name in ('rack', 'racks'):
            for i in range(1 + (name == 'racks')): s.p.rack(x, s.y + i, z, f)
            return
        for i, b in enumerate(ITEMS[name]): s.p.set(x, s.y + i, z, s.st.mat(b).format(f=f, o=OPP[f]))

    def wall(s, name):
        for x, z, f in s.slots:
            dx, dz = DIR[f]
            if name == 'bed':
                foot, front = (x + dx, z + dz), (x + 2 * dx, z + 2 * dz)
                if not s.free((x, z), foot) or not s.inside(*front) or front in s.used: continue
                s.p.bed(foot[0], s.y, foot[1], OPP[f], 'green'); s.used |= {(x, z), foot}; s.keep.add(front); return
            front = (x + dx, z + dz)
            if not s.free((x, z)) or not s.inside(*front) or front in s.used: continue
            s.stack(x, z, f, name); s.used.add((x, z)); s.keep.add(front); return
        raise AssertionError((s.p.path, 'no wall left for', name))

    def island(s, name):
        """Free-standing group with a walkway all round."""
        w, d = {'dine': (2, 3), 'pupil': (1, 2), 'long': (3, 1), 'racks2': (2, 1), 'enchant': (1, 1), 'pit': (3, 3)}[name]
        x1, z1, x2, z2 = s.r; mid = (x1 + x2 - w + 1) / 2
        spots = [(x, z) for z in range(z1 + 1, z2 - d + 1) for x in range(x1 + 1, x2 - w + 1)]
        if name in ('enchant', 'pit'): spots.sort(key=lambda c: abs(c[0] - mid) + abs(c[1] - (z1 + z2 - d + 1) / 2))
        for x, z in spots:
            cells = {(x + a, z + b) for a in range(w) for b in range(d)}; around = {(x + a, z + b) for a in range(-1, w + 1) for b in range(-1, d + 1)}
            if cells & s.keep or around & s.used: continue
            getattr(s, 'i_' + name)(x, z); s.used |= cells; return
        raise AssertionError((s.p.path, 'no room left for', name))

    def seat(s, x, z, o): s.p.set(x, s.y, z, f'{s.st.CHAIR}[facing={o},half=bottom,shape=straight,waterlogged=false]'); s.p.tag(x, s.y, z, 'sit')
    def i_dine(s, x, z):
        for a in (0, 1):
            s.p.set(x + a, s.y, z + 1, s.st.WOOD + '_fence'); s.p.set(x + a, s.y + 1, z + 1, s.st.WOOD + '_pressure_plate[powered=false]')
            s.seat(x + a, z, 'north'); s.seat(x + a, z + 2, 'south')
    def i_pupil(s, x, z):
        s.p.set(x, s.y, z, s.st.WOOD + '_slab[type=top,waterlogged=false]'); s.p.set(x, s.y, z + 1, 'minecraft:green_carpet'); s.p.tag(x, s.y, z + 1, 'sit')
    def i_long(s, x, z):
        for a in range(3): s.p.set(x + a, s.y, z, s.st.WOOD + '_slab[type=top,waterlogged=false]')
        s.p.set(x + 1, s.y + 1, z, 'minecraft:potted_dead_bush')
    def i_racks2(s, x, z): [s.stack(x + a, z, 'north', 'racks') for a in (0, 1)]
    def i_enchant(s, x, z): s.stack(x, z, 'north', 'enchant')
    def i_pit(s, x, z):
        s.p.fill(x, s.y, z, x + 2, s.y, z + 2, s.st.TRIM); s.p.set(x + 1, s.y, z + 1, 'minecraft:campfire[facing=north,lit=true,signal_fire=false,waterlogged=false]')

    def kit(s, words):
        for w in words.split():
            name, _, n = w.partition('*')
            for _ in range(int(n or 1)): s.island(name[1:]) if name[0] == '#' else s.wall(name)


# id: (path, hall width, depth, street, yard width, roof, upper floor, goods in the street, yard, furniture by level [^ = upper floor, # = middle of the room])
T = {
    'townhall': ('fundamentals', 23, 27, 5, 0, 'civic', 1, None, 'flanks', ['lectern carto barrel rack books*2 #long', 'books*2 rack #long', 'books*2 #dine ^bed ^books*2 ^barrel', 'rack books #dine ^bed ^books*2', 'books ^books*2 ^enchant']),
    'farmer': ('agriculture/horticulture', 13, 17, 4, 5, 'farm', 1, 'hay', 'shed', ['craft barrel compost rack', 'rack hay', 'rack barrel ^bed ^barrel', 'rack compost ^rack', 'rack water ^hay']),
    'cook': ('fundamentals', 17, 18, 2, 0, 'works', 0, 'barrel', None, ['furnace smoker rack*2 barrel #dine*2', 'furnace rack #dine', 'furnace rack water #dine', 'furnace rack barrels #dine', 'furnace rack pot #dine']),
    'lumberjack': ('fundamentals', 13, 15, 4, 0, 'store', 1, 'log', None, ['craft barrel logs rack', 'rack logs', 'rack barrel ^bed ^barrel', 'rack logs ^rack', 'rack logs ^logs']),
    'deliveryman': ('craftsmanship/storage', 13, 11, 1, 0, 'store', 0, None, None, ['barrel*2 carto', 'barrels bed', 'barrels lectern', 'books barrels', 'books rack']),
    'tavern': ('fundamentals', 15, 16, 2, 0, 'home', 1, 'barrel', None, ['bed*4 barrels barrel #dine*2', 'barrels smoker pot #dine', 'barrels books ^barrel ^plant ^bed']),
    'university': ('education', 25, 25, 4, 0, 'mind', 1, None, 'flanks', ['lectern books*2 rack #long', 'books*3 brew #pupil', 'books*3 carto #pupil*2 ^books ^lectern', 'books*2 brew #dine ^books*2', 'books #pupil*2 ^books*2 ^brew']),
    'fisherman': ('agriculture/husbandry', 11, 16, 3, 9, 'store', 1, 'barrel', 'pond', ['barrel*2 craft', 'rack barrel', 'rack barrels ^bed', 'rack ^barrel', 'rack pot ^rack']),
    'hospital': ('fundamentals', 17, 17, 2, 0, 'civic', 1, None, None, ['bed brew barrel lectern', 'bed rack plant', 'bed brew ^books ^barrel', 'bed rack ^books ^plant', 'bed brew ^books']),
    'sawmill': ('craftsmanship/carpentry', 17, 16, 4, 0, 'works', 1, 'log', None, ['craft cutter logs rack', 'rack logs #long', 'rack logs ^bed ^barrel', 'rack craft ^logs', 'rack logs ^rack']),
    'fletcher': ('craftsmanship/carpentry', 13, 14, 2, 0, 'home', 1, 'wool', None, ['fletch loom craft rack', 'rack wool', 'rack fletch ^target ^wool', 'rack loom ^wool', 'rack wool ^bed']),
    'stonemason': ('craftsmanship/masonry', 15, 16, 4, 0, 'works', 1, 'stone', None, ['rack cutter stone craft', 'rack bricks', 'rack stone ^barrel ^stone', 'rack cutter ^bed', 'rack bricks ^rack']),
    'crusher': ('craftsmanship/masonry', 15, 15, 3, 0, 'works', 0, 'stone', None, ['rack gear craft stone', 'rack stone #pit', 'rack gear bricks', 'rack stone barrel', 'rack gear*2']),
    'sifter': ('craftsmanship/masonry', 13, 15, 3, 0, 'store', 0, 'stone', None, ['rack craft hopper barrel', 'rack soul*2', 'rack hopper stone', 'rack soul*2', 'rack hopper gear']),
    'stonesmeltery': ('craftsmanship/masonry', 15, 14, 2, 0, 'works', 0, 'stone', None, ['furnace rack craft stone', 'furnace rack', 'furnace rack bricks', 'furnace rack', 'furnace blast stone']),
    'blacksmith': ('craftsmanship/metallurgy', 17, 15, 3, 0, 'works', 0, 'iron', None, ['anvil smith craft rack blast', 'rack grind water', 'rack iron #pit', 'rack anvil barrel', 'rack blast iron']),
    'smeltery': ('craftsmanship/metallurgy', 15, 15, 2, 0, 'works', 0, 'iron', None, ['furnace rack craft barrel', 'furnace rack', 'furnace rack blast', 'furnace rack copper', 'furnace rack blast']),
    'mechanic': ('craftsmanship/metallurgy', 13, 15, 2, 0, 'mind', 1, 'copper', None, ['craft smith gear rack', 'rack hopper copper', 'rack gear ^barrel ^gear', 'rack anvil ^copper', 'rack gear ^rack']),
    'baker': ('craftsmanship/luxury', 13, 14, 2, 0, 'home', 0, 'hay', None, ['furnace craft barrel rack', 'furnace rack hay', 'furnace rack barrels', 'furnace rack water', 'furnace smoker pot']),
    'kitchen': ('craftsmanship/luxury', 15, 13, 1, 0, 'works', 0, None, None, ['furnace craft barrel rack', 'furnace rack smoker', 'furnace barrels water', 'furnace rack pot', 'furnace barrels rack']),
    'glassblower': ('craftsmanship/luxury', 15, 15, 2, 0, 'works', 1, 'glass', None, ['furnace craft glass', 'furnace rack', 'furnace glass ^glass ^barrel', 'furnace rack ^plant', 'furnace glass ^glass']),
    'dyer': ('craftsmanship/luxury', 13, 17, 5, 3, 'home', 1, 'wool', 'vats', ['furnace craft water rack', 'rack wool water', 'rack pot ^wool ^loom', 'rack water ^pot', 'rack wool ^rack']),
    'concretemixer': ('craftsmanship/luxury', 13, 14, 2, 5, 'store', 0, 'stone', 'stream', ['craft barrel stone rack', 'rack bricks', 'rack gear', 'rack stone', 'barrels gear']),
    'composter': ('agriculture/horticulture', 11, 16, 3, 7, 'farm', 0, 'hay', 'compost', ['barrelc craft hay', 'barrelc rack', 'barrelc compost', 'barrelc rack', 'barrelc barrels']),
    'chickenherder': ('agriculture/husbandry', 11, 15, 2, 7, 'farm', 0, None, 'pen', ['craft barrel hay', 'rack hay', 'rack barrel', 'rack water', 'rack hay']),
    'cowboy': ('agriculture/husbandry', 11, 19, 3, 9, 'farm', 1, 'hay', 'pen', ['craft barrel water', 'rack hay', 'rack barrels ^bed', 'rack water ^barrel', 'rack hay ^rack']),
    'shepherd': ('agriculture/husbandry', 11, 17, 2, 8, 'farm', 1, 'wool', 'pen', ['craft loom barrel', 'rack wool', 'rack hay ^wool ^bed', 'rack loom ^barrel', 'rack wool ^wool']),
    'rabbithutch': ('agriculture/husbandry', 11, 13, 1, 7, 'home', 0, None, 'pen', ['craft barrel hay', 'rack plant', 'rack hay', 'rack barrel', 'rack plant']),
    'swineherder': ('agriculture/husbandry', 11, 15, 2, 8, 'store', 0, None, 'pen', ['craft barrel compost', 'rack hay', 'rack barrels', 'rack water', 'rack hay']),
    'beekeeper': ('agriculture/husbandry', 11, 14, 2, 7, 'mind', 0, None, 'hives', ['craft barrel plant', 'rack pot', 'rack plant', 'rack barrels', 'rack pot']),
    'florist': ('agriculture/horticulture', 11, 16, 2, 7, 'home', 0, None, 'flowers', ['craft barrel compost plant', 'rack plant', 'rack pot', 'rack plant leaves', 'rack pot']),
    'plantation': ('agriculture/horticulture', 11, 20, 3, 12, 'farm', 1, 'hay', 'crops', ['craft barrel cactus', 'rack cactus', 'rack barrels ^bed', 'rack cactus ^barrel', 'rack pot ^rack']),
    'school': ('education', 15, 17, 2, 0, 'mind', 0, None, None, ['lectern books #pupil*4', 'books #pupil*3', 'books carto #pupil*3', 'books plant #pupil*2', 'books*2 #pupil*2']),
    'library': ('education', 21, 22, 2, 0, 'mind', 1, None, None, ['lectern books*4 #dine', 'books*6 lectern', 'books*7 #dine ^books ^lectern', 'books*6 #dine ^books', 'books*6 ^books*2']),
    'archery': ('military', 13, 20, 3, 9, 'war', 1, None, 'range', ['bed target fletch', 'bed barrel', 'bed ^fletch ^barrel', 'bed rack ^wool', 'bed ^target']),
    'combatacademy': ('military', 13, 20, 3, 8, 'war', 1, None, 'dummies', ['bed barrel grind', 'bed dummy', 'bed ^smith ^barrel', 'bed rack ^dummy', 'bed ^anvil']),
    'enchanter': ('mystic', 15, 21, 4, 0, 'mind', 1, None, None, ['books*4 lectern #enchant', 'books*2 rack brew', 'books*2 ^books ^melange', 'books*2 rack ^books*2', 'books ^books*2 ^brew']),
    'alchemist': ('craftsmanship/luxury', 13, 18, 3, 5, 'mind', 1, None, 'garden', ['brew craft leaves water', 'brew soul*4 rack', 'brew soul*2 ^books ^pot', 'brew soul*2 rack ^plant', 'brew soul*2 ^books ^leaves']),
    'netherworker': ('mystic', 13, 18, 3, 8, 'war', 0, None, 'portal', ['craft barrel rack smith', 'rack soul*2', 'rack water', 'rack anvil', 'rack barrels']),
    'stable': ('military', 13, 25, 4, 9, 'farm', 0, 'hay', 'stalls', ['bed craft barrel hay', 'bed rack', 'bed hay water', 'bed barrels', 'bed anvil']),
}
LEVELS = {'tavern': 3, 'gatehouse': 3}
GOODS = {'hay': 'minecraft:hay_block[axis=x]', 'log': 'LOG[axis=z]', 'stone': 'TRIM', 'barrel': 'minecraft:barrel[facing=up,open=false]', 'wool': 'minecraft:green_wool', 'iron': 'minecraft:raw_iron_block',
         'copper': 'minecraft:raw_copper_block', 'glass': 'minecraft:brown_stained_glass'}
SOIL = 'minecraft:coarse_dirt'
CAMPFIRE = 'minecraft:campfire[facing=north,lit=true,signal_fire=false,waterlogged=false]'


# What the supply camp brings: without the town hall and the build tool no colony can start
SUPPLIES = [('minecolonies:blockhuttownhall', 1), ('structurize:sceptergold', 1), ('minecraft:stone_axe', 1), ('minecraft:stone_pickaxe', 1), ('minecraft:stone_shovel', 1),
            ('minecraft:stone_hoe', 1), ('minecraft:bread', 16), ('dune:literjon', 1), ('dunemm:mesquite_planks', 32), ('minecraft:sandstone', 32), ('minecraft:torch', 16)]


class Town:
    CHAIR = 'dunemm:mesquite_stair'
    ARENA = 'minecraft:red_sandstone'
    FENCE = 'create:cut_limestone_wall'
    HEDGE = 'dunemm:mesquite_leaves[distance=1,persistent=true,waterlogged=false]'
    RUG, HOUSES = 'minecraft:black_carpet', ('atreides',)

    def mat(s, b):
        for k, v in (('TRIM', s.TRIM), ('LOG', s.WOOD_LOG), ('WALL', s.WALL), ('FOOT', s.FOOT), ('HEDGE', s.HEDGE)):
            if b.startswith(k): return v + b[len(k):]
        return b

    # ------------------------------------------------------------ the hall
    def hall(s, p, r, n, roof, upper=True, kits=(), step=3):
        """Leaning ground floor, portal in the middle of the street side, upper room from level 3, roof of the family."""
        x1, z1, x2, z2 = r; w, d = x2 - x1 + 1, z2 - z1 + 1; c = (x1 + x2) // 2; room = (x1 + 2, z1 + 2, x2 - 2, z2 - 2)
        p.fill(x1, 1, z1, x2, 1, z2, s.PAVE); top = s.mass(p, r, 2, 6, room=room); p.fill(room[0], 1, room[1], room[2], 1, room[3], s.FLOOR)
        step = step if n < 3 else 2
        for z in range(room[1] + 1, room[3], step): [s.slit(p, q, z, s.WIN, r, 2, room=room) for q in ('west', 'east')]
        for x in range(room[0] + 1, room[2], step): s.slit(p, 'south', x, s.WIN, r, 2, room=room)
        s.portal(p, c, z1, n, small=w < 11)
        a, b = (2 if w < 17 else w // 5), (4 if d < 16 else d // 3); r2 = (x1 + a, z1 + b, x2 - a, z2 - 1); lx = r2[2] - 2
        ax, _, az = p.anchor; keep = {(c, room[1]), (c, room[1] + 1), (ax, az), (ax, az - 1)}
        if upper: keep |= {(lx, room[3]), (lx, room[3] - 1)}
        if w >= 19: keep |= {(x, z) for x in (c - 1, c, c + 1) for z in range(room[1], room[3] - 2)}    # a clear aisle in the great halls
        ground = Room(s, p, room, 2, keep)
        if w >= 19:                                                    # pillars of the great halls
            for x in (room[0] + 4, room[2] - 4):
                for z in range(room[1] + 4, room[3] - 2, 5): p.fill(x, 2, z, x, 6, z, s.WALL); ground.used.add((x, z))
        for x in range(room[0] + 2, room[2], 4):
            for z in range(room[1] + 1, room[3], 4):
                if p.b.get((x, 6, z)) == AIR: s.lantern(p, x, 6, z)
        above = None; y = 8
        if upper and n >= 3:
            k2 = (4, s.KEEP, 5, 5); t2 = s.mass(p, r2, 8, 6, k2); s.terrace(p, top, 8, r2)
            p.fill(r2[0] + 1, 7, r2[1] + 1, r2[2] - 1, 7, r2[3] - 1, s.FLOOR); c2 = (r2[0] + r2[2]) // 2
            for i in (8, 9): p.set(c2, i, r2[1], AIR)
            p.door(c2, 8, r2[1], 'south', s.WOOD)
            for x in range(r2[0] + 2, r2[2] - 1, 2):
                if abs(x - c2) > 1: s.slit(p, 'north', x, (9, 10), r2, 8, k2)
            for z in range(r2[1] + 2, r2[3] - 1, 3): [s.slit(p, q, z, (9, 10), r2, 8, k2) for q in ('west', 'east')]
            p.fill(lx, 2, z2 - 1, lx, 9, z2 - 1, s.WALL); p.ladder(lx, 2, z2 - 2, 8, 'north')
            s.lantern(p, c2, 12, (r2[1] + r2[3]) // 2)
            above = Room(s, p, (r2[0] + 1, r2[1] + 1, r2[2] - 1, z2 - 2), 8, {(lx, z2 - 2), (lx, z2 - 3), (c2, r2[1] + 1), (c2, r2[1] + 2)})
            top, y = t2, 14
        for kit in kits[:n]:
            ground.kit(' '.join(q for q in kit.split() if q[0] != '^'))
            if above: above.kit(' '.join(q[1:] for q in kit.split() if q[0] == '^'))
        if roof in ('home', 'civic', 'mind', 'war'): s.dress(p, room, c, w, n, ground)
        s.joint(p, top, y); getattr(s, 'r_' + roof)(p, top, y + 1, n)
        return ground

    def dress(s, p, room, c, w, n, ground):
        """House cloth in the halls where people live, learn and rule: carpet from the door, hangings, braziers."""
        x1, z1, x2, z2 = room; free = lambda x, y, z: p.b.get((x, y, z)) == AIR
        if n >= 2:
            for z in range(z1, z2 - 1):
                if not free(c, 2, z): break
                p.set(c, 2, z, s.RUG)
                if w >= 15: [p.set(x, 2, z, s.RUG) for x in (c - 1, c + 1) if free(x, 2, z)]
        if n >= 3:
            for x, dx, f in ((x1, -1, 'east'), (x2, 1, 'west')):
                last = -9
                for z in range(z1 + 1, z2):
                    b = p.b.get((x + dx, 5, z), AIR)
                    if z - last < 4 or 'pane' in b or b == AIR or not (free(x, 5, z) and free(x, 4, z)): continue
                    p.banner(x, 5, z, f, s.HOUSES[(z - z1) // 4 % len(s.HOUSES)]); last = z
        if n >= 4 and w >= 19:
            for z in (z1 + 3, z1 + 8, z1 + 13):
                for x in (c - 3, c + 3):
                    if z < z2 - 2 and all(free(x + a, 2, z + b) for a in (-1, 0, 1) for b in (-1, 0, 1)):
                        p.set(x, 2, z, s.TRIM); p.set(x, 3, z, 'minecraft:campfire[facing=north,lit=true,signal_fire=false,waterlogged=false]'); ground.used.add((x, z))

    # ------------------------------------------------------------ roof families; the film is level 5, never the same outline twice in a family
    def halves(s, r, *weights):
        x1, z1, x2, z2 = r; tot, w, out, at = sum(weights), x2 - x1 + 1, [], x1
        for i, q in enumerate(weights): e = x2 if i == len(weights) - 1 else at + max(1, round(w * q / tot)) - 1; out.append((at, z1, e, z2)); at = e + 1
        return out

    def steps(s, p, r, y, m, h=2):
        """Stepped blocks set back towards the south wall."""
        for i in range(m):
            t = s.mass(p, r, y, h, (s.KEEP, s.KEEP, h, h), solid=True); y += h
            if i < m - 1 and t[2] - t[0] > 6 and t[3] - t[1] > 5: r = (t[0] + 1, t[1] + 2, t[2] - 1, t[3])
            else: return t, y
        return t, y

    def teeth(s, p, r, y, m, h):
        """Row of louvred wedges, one behind the other."""
        d = (r[3] - r[1] + 1) // m
        for i in range(m): s.slope(p, (r[0], r[1] + i * d, r[2], r[3] if i == m - 1 else r[1] + i * d + d - 1), y, h)

    def chimney(s, p, x, z, y, h):
        p.fill(x, y, z, x + 2, y + h, z + 2, s.WALL); p.ring(x, z, x + 2, z + 2, y + h - 1, y + h - 1, s.DARK); p.set(x + 1, y + h + 1, z + 1, CAMPFIRE)

    def tall(s, r, cap): return max(4, min(cap, (min(r[2] - r[0], r[3] - r[1]) + 1) * 2 // 3))

    def r_home(s, p, r, y, n):
        a, b = s.halves(r, 3, 2)
        if n == 1: s.bunker(p, r, y)
        elif n == 2: s.slope(p, a, y, 5); s.slope(p, b, y, 3, skin='slab')
        elif n == 3: s.slope(p, r, y, 5)
        elif n == 4: s.wing(p, r, y, 5)
        else: s.palace(p, r, y, s.tall(r, 9))

    def r_works(s, p, r, y, n):
        x1, z1, x2, z2 = r
        if n == 1: s.bunker(p, r, y)
        elif n == 2: a, b = s.halves(r, 2, 3); s.slope(p, a, y, 4); s.bunker(p, b, y)
        elif n == 3:
            a, b = s.halves(r, 1, 1)
            s.slope(p, a, y, 5, 'west', 'slab'); s.slope(p, b, y, 5, 'east', 'slab')
        elif n == 4:
            for q, h in zip(s.halves(r, 1, 1, 1), (3, 5, 7)): s.slope(p, (q[0], z1, q[2] - (q[2] < x2), z2), y, h)
        else:
            a, b = s.halves(r, 3, 2); s.slope(p, (a[0], z1, a[2] - 1, z2), y, 8, skin='slab'); s.slope(p, b, y, 5)
        if n >= 2: s.chimney(p, x2 - 3, z2 - 2, y, 4 + n)
        if n >= 4: s.chimney(p, x1 + 1, z2 - 2, y, 6 + n)

    def r_store(s, p, r, y, n):
        if n == 1: s.bunker(p, r, y)
        elif n == 2: s.teeth(p, r, y, 2, 3)
        elif n == 3: s.slope(p, r, y, 5, 'east', 'slab')
        elif r[2] - r[0] < 9: s.slope(p, r, y, 7) if n == 4 else s.palace(p, r, y, s.tall(r, 8))   # too narrow for a wing
        elif n == 4: s.wing(p, r, y, 5)
        else:
            a, b = s.halves(r, 1, 3); s.wing(p, b, y, 7); s.slope(p, a, y, 9)

    def r_farm(s, p, r, y, n):
        if n == 1: s.bunker(p, r, y)
        elif n == 2: s.slope(p, r, y, 3, 'west', 'slab')
        elif n == 3: s.slope(p, r, y, 5, 'west')
        elif n == 4: s.teeth(p, r, y, 2, 4)
        else:
            a, b = s.halves(r, 2, 1); s.slope(p, a, y, 6, 'west'); s.slope(p, b, y, s.tall(r, 9), skin='slab')

    def r_civic(s, p, r, y, n):
        a, b, c = s.halves(r, 2, 3, 2)
        if n == 1: s.bunker(p, r, y)
        elif n == 2: s.slope(p, a, y, 3); s.slope(p, b, y, 5, skin='slab'); s.slope(p, c, y, 3)
        elif n == 3: t, y = s.steps(p, r, y, 2); s.slope(p, t, y, 4)
        elif n == 4: s.slope(p, a, y, 4); s.palace(p, (b[0] - 1, b[1], b[2] + 1, b[3]), y, s.tall(r, 8)); s.slope(p, c, y, 4)
        else: t, y = s.steps(p, r, y, 1); s.palace(p, t, y, s.tall(r, 11))

    def r_mind(s, p, r, y, n):
        if n == 1: s.bunker(p, r, y)
        elif n == 2: s.steps(p, r, y, 2)
        elif n == 3: t, y = s.steps(p, r, y, 2); s.bunker(p, t, y)
        elif n == 4: a, b = s.halves(r, 1, 1); s.slope(p, (a[0], a[1], a[2] - 1, a[3]), y, 7, skin='slab'); s.steps(p, b, y, 2)
        else:
            t, y = s.steps(p, r, y, 2); a, b, c = s.halves(t, 1, 2, 1); h = s.tall(t, 8)
            s.slope(p, a, y, h, skin='slab'); s.slope(p, b, y, h - 2); s.slope(p, c, y, h, skin='slab')

    def r_war(s, p, r, y, n):
        x1, z1, x2, z2 = r; a, b = (x1, z1, x1 + 1, z2), (x2 - 1, z1, x2, z2); m = (x1 + 2, z1, x2 - 2, z2)
        if n == 1: s.bunker(p, r, y)
        elif n == 2:
            p.fill(x1, y, z1, x2, y, z2, s.WALL)
            for q in (a, b): s.slope(p, q, y, 4, skin='slab')
        elif n == 3: s.slope(p, m, y, 3); [s.slope(p, q, y, 6, skin='slab') for q in (a, b)]
        elif n == 4: s.slope(p, m, y, 5); s.slope(p, a, y, 5, 'north', 'slab'); s.slope(p, b, y, 8, skin='slab')
        else:
            s.palace(p, m, y, s.tall(r, 9))
            for q in (a, b): s.slope(p, q, y, 7, skin='slab')

    # ------------------------------------------------------------ yards, west of the hall
    def fence(s, p, x1, z1, x2, z2, gate=None):
        p.ring(x1, z1, x2, z2, 2, 2, s.FENCE)
        if gate: p.set(gate[0], 2, gate[1], f'{s.WOOD}_fence_gate[facing={gate[2]},in_wall=true,open=false,powered=false]')

    def shade(s, p, x1, z1, x2, z2, y, cloth='minecraft:brown_wool'):
        """Cloth on four posts."""
        for x in (x1, x2):
            for z in (z1, z2): p.fill(x, 2, z, x, y - 1, z, s.WOOD + '_fence')
        p.fill(x1, y, z1, x2, y, z2, cloth)

    def y_pen(s, p, a, b, z1, z2, n):
        p.fill(a, 1, z1, b, 1, z2, SOIL); c = (a + b) // 2; p.ring(a, z1, b + 1, z2, 1, 1, s.PAVE)
        for x in range(a, b + 1): p.set(x, 2, z1, s.FENCE); p.set(x, 2, z2, s.FENCE)
        for z in range(z1, z2 + 1): p.set(a, 2, z, s.FENCE)
        p.set(c, 2, z1, f'{s.WOOD}_fence_gate[facing=north,in_wall=true,open=false,powered=false]')
        p.set(b, 2, z2 - 1, 'minecraft:water_cauldron[level=3]'); p.set(b, 2, z2 - 2, 'minecraft:hay_block[axis=y]')
        if n >= 2: p.set(b, 2, z2 - 3, 'minecraft:hay_block[axis=x]')
        if n >= 3: s.shade(p, a + 1, z2 - 2 - n, b - 1, z2 - 1, 5)
        if n >= 5:
            for z in (z1, z2): p.fill(a, 2, z, a, 4, z, s.WALL); s.lantern(p, a, 5, z, False)
        p.pens.append((c, z1 + 1))

    def y_shed(s, p, a, b, z1, z2, n):
        p.fill(a, 1, z1, b - 1, 1, z2, SOIL)
        for i in range(n): p.set(a + 1 + i % 2, 2 + (i > 3), z2 - 1 - (i % 4), 'minecraft:hay_block[axis=x]')
        if n >= 2: s.shade(p, a, z2 - 2 - n, b - 1, z2, 5)
        if n >= 4: p.set(a + 2, 2, z1 + 1, 'minecraft:water_cauldron[level=3]'); p.set(a + 1, 2, z1 + 1, 'minecraft:composter[level=0]')

    def y_pond(s, p, a, b, z1, z2, n):
        """Seven by seven, two deep: the rule of the fisherman is five by five."""
        z1 = z2 - 8; p.fill(a, 0, z1, b, 1, z2, s.PAVE); p.fill(a + 1, 0, z1 + 1, b - 1, 1, z2 - 1, 'minecraft:water[level=0]')
        p.set(a, 2, z2, s.TRIM); p.set(b, 2, z1, 'minecraft:barrel[facing=up,open=false]')
        if n >= 2: s.lantern(p, a, 3, z2, False)
        if n >= 3: p.fill(a + 4, 2, z1, a + 4, 2, z1 + 3, s.WOOD + '_slab[type=bottom,waterlogged=false]')
        if n >= 4:
            for z in (z1, z2): p.fill(a, 2, z, a, 4, z, s.WALL); s.lantern(p, a, 5, z, False)
        if n >= 5: p.fill(a, 5, z1, a, 5, z2, s.WALL); p.fill(a + 1, 5, z1, a + 2, 5, z2, 'minecraft:brown_wool')

    def y_vats(s, p, a, b, z1, z2, n):
        for i in range(min(n + 1, 5)): p.set(a + 1, 2, z1 + 1 + 2 * i, 'minecraft:water_cauldron[level=3]')
        if n >= 3: s.shade(p, a, z2 - 5, b - 1, z2, 5, 'minecraft:green_wool')

    def y_stream(s, p, a, b, z1, z2, n):
        """A source and the stream it feeds, in a stone channel."""
        p.fill(a, 1, z1, b, 1, z2, s.PAVE)
        for i in range(8): p.set(a + 2, 1, z2 - 1 - i, f'minecraft:water[level={i}]')
        p.fill(a + 1, 2, z2, a + 3, 1 + n, z2, s.WALL); p.set(a + 1, 2, z1, s.TRIM)
        for i in range(n): p.set(a, 2, z2 - 1 - 2 * i, ('minecraft:gray_concrete', s.TRIM)[i % 2])
        if n >= 3: p.fill(a, 5, z2 - 6, b - 1, 5, z2, s.WALL); [p.fill(x, 2, z2 - 6, x, 4, z2 - 6, s.WALL) for x in (a, b - 1)]

    def y_compost(s, p, a, b, z1, z2, n):
        p.fill(a, 1, z1, b - 1, 1, z2, s.PAVE); p.fill(a + 1, 1, z1 + 1, b - 2, 1, z1 + 2 + n, 'minecolonies:composted_dirt')
        for i in range(n): p.set(a, 2, z2 - i, 'minecraft:composter[level=0]')
        if n >= 3: s.shade(p, a, z2 - 4, b - 1, z2, 5)

    def y_hives(s, p, a, b, z1, z2, n):
        p.fill(a, 1, z1, b - 1, 1, z2, SOIL)
        for i in range(n):
            x, z = a + 1 + 3 * (i % 2), z2 - 1 - 3 * (i // 2); p.set(x, 2, z, s.TRIM); p.set(x, 3, z, 'minecraft:beehive[facing=north,honey_level=0]'); p.te[(x, 3, z)] = {'id': [8, 'minecraft:beehive'], 'bees': [9, (0, [])]}
        for i in range(2 * n): p.set(a + i % 5, 2, z1 + 2 * (i // 5), 'minecraft:' + ('potted_cactus', 'potted_dead_bush', 'potted_dandelion')[i % 3])
        if n >= 3: s.shade(p, a, z2 - 4, b - 1, z2, 6)

    def y_flowers(s, p, a, b, z1, z2, n):
        p.fill(a, 1, z1, b - 1, 1, z2, s.PAVE); spots = [(a + x, z2 - 1 - z) for z in (0, 1, 3, 4) for x in range(1, 6)]
        for x, z in spots[:4 * n]: p.set(x, 1, z, 'minecolonies:composted_dirt')
        if n >= 2: s.lantern(p, a, 2, z2, False)
        if n >= 3: s.shade(p, a, z2 - 6, b - 1, z2, 6, 'minecraft:brown_stained_glass')

    def y_crops(s, p, a, b, z1, z2, n):
        """Cane on both sides of a channel, cactus on every other block, bamboo at the back."""
        p.fill(a, 1, z1, b - 1, 1, z2, s.PAVE); q = range(a + 1, a + 11); m = 4 * n
        for x in q: p.set(x, 1, z1 + 2, 'minecraft:water[level=0]')
        rows = {'sugar': ([(x, z1 + k) for k in (1, 3) for x in q], 'minecraft:sand'), 'cactus': ([(a + 1 + 2 * i + k % 2, z1 + 5 + k) for k in range(4) for i in range(5)], 'minecraft:sand'),
                'bamboo': ([(x, z1 + k) for k in (11, 12) for x in q], 'minecraft:dirt')}
        for name, (cells, soil) in rows.items():
            for x, z in cells[:m]: p.set(x, 1, z, soil); p.tag(x, 1, z, name)
        if n >= 3: s.shade(p, a, z2 - 2, b - 1, z2, 5)

    def y_range(s, p, a, b, z1, z2, n):
        """Shooting stands on glowstone near the street, targets against the back wall."""
        p.fill(a, 1, z1, b - 1, 1, z2, SOIL); p.fill(a, 2, z2, b - 1, 4 + (n > 2), z2, s.WALL)
        for i in range(n):
            x = a + 4 + (0, -2, 2, -4, 3)[i]; p.set(x, 1, z1 + 1, 'minecraft:glowstone'); p.tag(x, 1, z1 + 1, 'work'); p.set(x, 2, z1 + 1, 'minecraft:green_carpet')
            p.set(x, 2, z2 - 1, 'minecraft:hay_block[axis=z]'); p.set(x, 3, z2 - 1, 'minecraft:target[power=0]')
        if n >= 3: s.shade(p, a, z1, b - 1, z1 + 2, 5)
        for z in range(z1 + 4, z2 - 1): p.set(a, 2, z, s.FENCE)

    def y_dummies(s, p, a, b, z1, z2, n):
        p.fill(a, 1, z1, b - 1, 1, z2, s.ARENA); p.ring(a, z1, b - 1, z2, 1, 1, s.PAVE)
        for i in range(n):
            x, z = a + 2 + 3 * (i % 2), z2 - 2 - 4 * (i // 2); p.set(x, 2, z, 'minecraft:hay_block[axis=y]'); p.set(x, 3, z, 'minecraft:carved_pumpkin[facing=north]')
        for z in range(z1 + 2, z2 + 1): p.set(a, 2, z, s.FENCE)
        if n >= 3:
            for z in (z1 + 2, z2): p.fill(a, 2, z, a, 6, z, s.WALL); s.lantern(p, a, 7, z, False)

    def y_garden(s, p, a, b, z1, z2, n):
        for i in range(n):
            z = z2 - 1 - 2 * i; p.fill(a + 1, 1, z, a + 2, 1, z, SOIL); p.fill(a + 1, 2, z, a + 2, 2, z, s.HEDGE)
        if n >= 3: p.fill(a, 2, z1, a, 3, z1, s.WALL); s.lantern(p, a, 4, z1, False)

    def y_portal(s, p, a, b, z1, z2, n):
        """The gate itself, unlit, under a heavy frame that closes level after level."""
        p.fill(a, 1, z1, b - 1, 1, z2, s.PAVE); z = z2 - 3; c = a + 1; O = 'minecraft:obsidian'
        p.fill(c, 2, z, c + 3, 6, z, O); p.fill(c + 1, 3, z, c + 2, 5, z, AIR); p.tag(c + 1, 2, z, 'portal')
        p.set(c + 1, 2, z - 1, s.st(s.STAIR, 'south')); p.set(c + 2, 2, z - 1, s.st(s.STAIR, 'south'))
        p.set(c + 4, 1, z - 3, s.DARK); p.tag(c + 4, 1, z - 3, 'vault')
        for x in (a, c + 4): p.fill(x, 2, z, x, 3 + n, z, s.WALL)
        if n >= 3: p.fill(a, 7, z, c + 4, 6 + n - 2, z, s.WALL); p.fill(a, 4 + n, z, c + 4, 4 + n, z, s.WALL)
        if n >= 5: s.slope(p, (a, z, c + 4, z2), 10, 3, skin='slab')

    def y_stalls(s, p, a, b, z1, z2, n):
        """One box per level along the west wall, two tagged places in each."""
        p.fill(a, 1, z1, b - 1, 1, z2, SOIL)
        for i in range(n):
            z = z2 - 4 * i; e = a + 5; p.fill(a, 2, z - 4, a, 3, z, s.WALL)
            for q in (z - 4, z): p.fill(a, 2, q, e, 2, q, s.FENCE)
            p.fill(e, 2, z - 3, e, 2, z - 1, s.FENCE); p.set(e, 2, z - 2, f'{s.WOOD}_fence_gate[facing=east,in_wall=true,open=false,powered=false]')
            for x in (a + 2, a + 3): p.tag(x, 1, z - 2, 'stall')
            p.set(a + 1, 2, z - 1, 'minecraft:hay_block[axis=y]'); p.set(a + 1, 2, z - 3, 'minecraft:water_cauldron[level=3]')
            p.fill(e, 2, z, e, 4, z, s.WALL); p.fill(e, 2, z - 4, e, 4, z - 4, s.WALL); p.fill(a, 4, z - 4, a, 4, z, s.WALL); p.fill(a, 5, z - 4, e, 5, z, s.WALL)

    def y_flanks(s, p, a, b, z1, z2, n):
        """Lower blocks clasping the great halls on both sides."""
        if n < 2: return
        for x1, x2, side in ((0, 4, 'west'), (p.sx - 5, p.sx - 1, 'east')):
            r = (x1, z1 + 6, x2, z2 - 2 if n > 3 else z2 - 6); h = 1 + n
            t = s.mass(p, r, 2, h, (3, s.KEEP, 3 if side == 'west' else s.KEEP, 3 if side == 'east' else s.KEEP), solid=True)
            s.slope(p, t, 2 + h, 3, 'north', 'louvre' if n % 2 else 'slab')

    # ------------------------------------------------------------ a hut of the table
    def hut(s, name):
        def draw(s, n):
            path, w, d, street, yard, roof, upper, goods, extra, kits = T[name]; side = 4 if extra == 'flanks' else 0
            x1 = yard or side; sx = x1 + w + side; r = (x1, street, x1 + w - 1, d - 1)
            p = s.Plan(name, f'{path}/{name}', f'blockhut{name}', sx, d, (r[2] - 3, 2, d - 3)); c = (r[0] + r[2]) // 2
            if extra == 'flanks': p.fill(0, 1, 0, sx - 1, 1, d - 1, s.PAVE); s.y_flanks(p, 0, 0, street, d - 1, n)
            s.hall(p, r, n, roof, upper, kits)
            p.fill(c - 2, 1, 0, c + 2, 1, street - 1, s.PAVE)
            if extra and extra != 'flanks': getattr(s, 'y_' + extra)(p, 0, yard - 1 + (extra != 'pen'), street, d - 1, n)
            if goods and street >= 2: s.goods(p, r, street, n, s.mat(GOODS[goods]))
            p.finish(); return s.close(p)
        draw.__name__ = name; return draw

    def goods(s, p, r, street, n, st):
        """What the workshop makes, piled up on both sides of the entrance."""
        m = street - 1
        for i, (x, y, z) in enumerate([(r[0] + 1, 2, 0), (r[0] + 2, 2, 0), (r[2] - 1, 2, 0), (r[0] + 1, 3, 0), (r[2] - 2, 2, 0)][:n]):
            p.set(x, y, z, st)
            if m > 1 and y == 2 and i < 3: p.set(x, 2, 1, st)

    # ------------------------------------------------------------ huts with a plan of their own
    def warehouse(s, n):
        p = s.Plan('warehouse', 'craftsmanship/storage/warehouse', 'blockhutwarehouse', 23, 24, (19, 2, 21)); p.fill(0, 1, 0, 22, 1, 2, s.PAVE)
        s.hall(p, (0, 2, 22, 23), n, 'store', False)
        cells = [(x, z, f) for z0 in (17, 13, 9, 6) for z, f in ((z0, 'north'), (z0 + 1, 'south')) for x in range(4, 19) if x not in (6, 11, 16)]
        for x, z, f in cells[:12 * n]:
            for y in (2, 3): p.rack(x, y, z, f)
        p.finish(); return s.close(p)

    def miner(s, n):
        p = s.Plan('miner', 'fundamentals/miner', 'blockhutminer', 21, 17, (17, 2, 14)); p.fill(0, 1, 0, 9, 1, 8, s.PAVE); p.fill(10, 1, 0, 20, 1, 3, s.PAVE)
        s.hall(p, (10, 3, 20, 16), n, 'works', True, ['craft barrel furnace rack', 'rack stone', 'rack iron ^bed ^barrel', 'rack logs ^rack', 'rack anvil ^stone'])
        p.fill(2, 0, 1, 8, 0, 7, AIR); p.fill(2, 1, 1, 8, 1, 7, s.PLANK); p.fill(4, 1, 3, 6, 1, 5, AIR); p.ring(3, 2, 7, 6, 2, 2, s.WOOD + '_fence')
        p.fill(1, 0, 4, 1, 2, 4, 'minecraft:cobblestone'); p.ladder(2, 0, 4, 2, 'east'); p.tag(1, 2, 4, 'cobble'); p.tag(2, 2, 4, 'ladder')
        h = 5 + min(n, 4)                                              # headframe over the shaft
        for x in (3, 7):
            for z in (2, 6): p.fill(x, 2, z, x, h, z, s.WOOD_LOG + '[axis=y]')
        for z in (2, 6): p.fill(3, h + 1, z, 7, h + 1, z, s.WOOD_LOG + '[axis=x]')
        p.fill(5, h + 1, 2, 5, h + 1, 6, s.WOOD_LOG + '[axis=z]'); p.fill(5, h - 2, 4, 5, h, 4, 'minecraft:chain[axis=y,waterlogged=false]'); p.set(5, h - 3, 4, s.TRIM)
        if n >= 2: p.fill(1, 1, 10, 7, 1, 15, s.PAVE); p.fill(1, 2, 11, 1 + n, 2, 14, s.TRIM); p.fill(2, 3, 12, n, 3, 13, s.TRIM)
        if n >= 4: s.slope(p, (3, 2, 7, 6), h + 2, 3)
        p.finish(); return s.close(p)

    def barrackstower(s, n):
        p = s.Plan('barrackstower', 'military/barrackstower', 'blockhutbarrackstower', 7, 7, (4, 2, 5)); h = 8 + 2 * n; r = (0, 0, 6, 6); K = s.KEEP; k = (h // 2 + 1, K, K, K)
        p.fill(0, 1, 0, 6, 1, 6, s.FLOOR); s.mass(p, r, 2, h, k, (1, 2, 5, 5)); top = 1 + h
        p.fill(2, 2, 0, 4, 5, 1, s.WALL); p.fill(3, 2, 0, 3, 3, 0, AIR); p.door(3, 2, 1, 'south', s.WOOD); p.fill(3, 2, 2, 3, 3, 2, AIR)
        p.fill(1, 6, 2, 5, 6, 5, s.PLANK); p.ladder(3, 2, 5, 7, 'north')
        for x, y, z in [(1, 2, 4), (5, 7, 4), (1, 7, 4), (1, 7, 2), (5, 7, 2)][:n]: s.bunk(p, x, y, z)
        for y in range(8, top - 1, 4): [s.slit(p, q, 3, (y, y + 1), r, 2, k, (1, 2, 5, 5)) for q in ('north', 'west', 'east')]
        s.lantern(p, 2, 5, 3); s.lantern(p, 2, top - 1, 3)
        p.fill(0, top + 1, 2, 6, top + 1, 6, s.DARK); s.slope(p, (0, 1, 6, 6), top + 1, 2 + n // 2, skin='slab' if n % 2 else 'louvre')
        if n >= 3: s.hanging(p, 1, top - 1, 0)
        p.finish(); return s.close(p)

    def bunk(s, p, x, y, z): p.bed(x, y, z, 'south', 'green')

    def barracks(s, n):
        """Keep in the middle; the four corners stay free for the towers, which are huts of their own."""
        p = s.Plan('barracks', 'military/barracks', 'blockhutbarracks', 27, 27, (16, 2, 24)); p.fill(7, 1, 0, 19, 1, 26, s.PAVE); p.fill(0, 1, 7, 26, 1, 19, s.PAVE)
        s.hall(p, (7, 8, 19, 26), n, 'war', True, ['lectern barrel rack grind', 'rack target', 'books ^carto ^barrel', 'smith rack ^books', 'anvil ^rack'])
        corners = [(0, 0), (20, 0), (0, 20), (20, 20)]
        for x, z in corners:
            for q in [c for c in p.b if x <= c[0] < x + 7 and z <= c[2] < z + 7]: del p.b[q]
        for x, z in corners[:min(n, 4)]:
            c = (x + 4, 2, z + 5); p.childs.add(c); p.set(*c, 'minecolonies:blockhutbarrackstower[facing=north]')
            p.te[c] = {'id': [8, 'minecolonies:colonybuilding'], 'type': [8, 'minecolonies:barrackstower'], 'path': [8, 'military/barrackstower1.blueprint'], 'pack': [8, s.name], 'mirror': [1, 0], 'rotation': [1, 0], 'colony': [3, 0], 'version': [3, 0], 'inWarehouse': [1, 0]}
        h = 2 + min(n, 4)                                              # curtain walls between the towers
        for x in (0, 26): p.fill(x, 2, 7, x, h, 19, s.WALL); [p.set(x, h + 1, z, s.WALL) for z in range(7, 20, 2)]
        for a, b in ((7, 10), (16, 19)): p.fill(a, 2, 0, b, h, 0, s.WALL); p.set(a if a > 9 else b, h + 1, 0, s.WALL)
        for i in range(n): p.set(2 + (i % 2) * 2, 2, 9 + 3 * (i // 2), 'minecraft:hay_block[axis=y]'); p.set(2 + (i % 2) * 2, 3, 9 + 3 * (i // 2), 'minecraft:carved_pumpkin[facing=north]')
        if n >= 3: [(p.set(24, 2, z, s.TRIM), p.set(24, 3, z, 'minecraft:target[power=0]')) for z in (9, 13, 17)]
        p.finish(); return s.close(p)

    def gatehouse(s, n):
        """Two leaning towers, a rampart walk over the passage."""
        p = s.Plan('gatehouse', 'military/gatehouse', 'blockhutgatehouse', 19, 9, (15, 2, 6)); p.fill(0, 1, 0, 18, 1, 8, s.PAVE); K = s.KEEP; h = 9 + 2 * n; g = 'minecraft:chain[axis=y,waterlogged=false]'
        for x1, x2, k in ((0, 6, (5, 5, 5, K)), (12, 18, (5, 5, K, 5))):
            r = (x1, 0, x2, 8); s.mass(p, r, 2, h, k, (x1 + 2, 2, x2 - 2, 6)); p.fill(x1 + 2, 1, 2, x2 - 2, 1, 6, s.FLOOR)
            t = s.rect(r, k, h - 1); y = 2 + h
            if n == 1: p.ring(*t, y, y, s.WALL)
            else: s.slope(p, t, y, 2 + n, skin='slab' if n == 2 else 'louvre')
            for q in ((4, 5), (h - 3, h - 2)): s.slit(p, 'north', (x1 + x2) // 2, q, r, 2, k, (x1 + 2, 2, x2 - 2, 6))
            s.hanging(p, (x1 + x2) // 2, 9, 0) if n >= 2 else None
        p.fill(7, 7, 1, 11, 8, 7, s.WALL); [p.fill(7, 9, z, 11, 9, z, s.FENCE) for z in (1, 7)]          # walk at y9, over the passage
        for x, i, f, z in ((6, 5, 'west', 4), (12, 13, 'east', 4)): [p.fill(min(x, i), y, z, max(x, i), y + 1, z, AIR) for y in (2, 9)]; p.door(x, 2, z, f, s.WOOD)
        for x in (4, 14): p.fill(x - 2, 8, 2, x + 2, 8, 6, s.PLANK)
        p.fill(3, 2, 7, 3, 9, 7, s.WALL); p.ladder(3, 2, 6, 9, 'north'); p.bed(2, 2, 3, 'south', 'green'); p.bed(16, 2, 3, 'south', 'green'); p.rack(14, 2, 2, 'south')
        for x in (4, 14): s.lantern(p, x, 7, 4); s.lantern(p, x, h, 4)
        for z in (3, 5): p.fill(7, 2, z, 7, 6, z, s.WALL); p.fill(11, 2, z, 11, 6, z, s.WALL)
        p.fill(8, 5, 4, 10, 6, 4, s.WOOD + '_fence'); p.fill(8, 2, 4, 10, 2, 4, f'{s.WOOD}_fence_gate[facing=north,in_wall=false,open=false,powered=false]')
        p.fill(7, 2, 4, 7, 3, 4, AIR); p.fill(11, 2, 4, 11, 3, 4, AIR)
        p.tag(9, 1, 4, 'gate')
        for x in (8, 10): p.tag(x, 1, 2, 'knight'); p.tag(x, 8, 3, 'archer')
        p.finish(); return s.close(p)

    def graveyard(s, n):
        p = s.Plan('graveyard', 'mystic/graveyard', 'blockhutgraveyard', 23, 25, (14, 2, 22)); p.fill(0, 1, 0, 22, 1, 24, SOIL); p.fill(10, 1, 0, 12, 1, 24, s.PAVE)
        s.hall(p, (5, 14, 17, 24), n, 'mind', False, ['lectern barrel pot', 'rack plant', 'rack pot', 'books plant', 'books rack'])
        spots = [(x, z) for z in range(12, 0, -2) for x in (9, 13, 7, 15, 5, 17, 3, 19, 1, 21)]
        for x, z in spots[:(9, 19, 29, 39, 49)[n - 1]]:
            p.set(x, 2, z, 'minecolonies:blockminecoloniesnamedgrave[facing=north]'); p.te[(x, 2, z)] = {'id': [8, 'minecolonies:namedgrave'], 'content': [9, (8, ['Unknown Citizen'])]}
        for x1, x2 in ((0, 9), (13, 22)):
            p.fill(x1, 2, 0, x2, 2, 0, s.FENCE)
        for x in (0, 22): p.fill(x, 2, 0, x, 2, 24, s.FENCE)
        if n >= 2:
            for x in (9, 13): p.fill(x, 2, 0, x, 3 + n, 0, s.WALL); s.lantern(p, x, 4 + n, 0, False)
        if n >= 4: p.fill(9, 4 + n, 0, 13, 4 + n, 0, s.WALL)
        p.finish(); return s.close(p)

    def mysticalsite(s, n):
        """Open sanctuary: standing blades around a black basin, a monolith at the end of the walk."""
        p = s.Plan('mysticalsite', 'mystic/mysticalsite', 'blockhutmysticalsite', 21, 21, (13, 2, 15)); p.fill(0, 1, 0, 20, 1, 20, s.PAVE)
        p.fill(7, 1, 6, 13, 1, 12, s.DARK); p.fill(8, 1, 7, 12, 1, 11, 'minecraft:water[level=0]'); s.palace(p, (6, 17, 14, 20), 2, 3 + n)
        posts = [(2, 14), (18, 14), (2, 8), (18, 8), (2, 2), (18, 2), (6, 1), (14, 1)]
        for x, z in posts[:2 * min(n, 4)]:
            h = 3 + n; p.fill(x, 2, z, x, 1 + h, z + 2, s.WALL); p.set(x, 2 + h, z, s.st(s.STAIR, 'south')); p.fill(x, 2 + h, z + 1, x, 2 + h, z + 2, s.WALL); p.set(x, 3 + h, z + 1, s.st(s.STAIR, 'south')); p.set(x, 3 + h, z + 2, s.WALL)
        for i, (x, z) in enumerate([(5, 7), (15, 7), (5, 9), (15, 9), (5, 11), (15, 11), (8, 14), (10, 14), (6, 14), (4, 5)][:2 * n]):
            p.set(x, 2, z, f"{s.CHAIR}[facing={'west' if x < 8 else 'east'},half=bottom,shape=straight,waterlogged=false]"); p.tag(x, 2, z, 'sit')
        for x in (7, 13): p.set(x, 2, 5, s.TRIM); s.lantern(p, x, 3, 5, False)
        p.finish(); return s.close(p)

    # ------------------------------------------------------------ mine galleries and supply camp: anchor only, no hut block
    def shaft(s, n):
        p = s.Plan(None, 'infrastructure/mineshafts/minermainshaft', None, 9, 9, (4, 0, 4)); p.b.clear(); corner = [(x, z) for x in (0, 8) for z in (0, 1, 7, 8)] + [(x, z) for x in (1, 7) for z in (0, 8)]
        p.fill(1, 0, 1, 7, 0, 7, s.PLANK); p.fill(3, 0, 3, 5, 0, 5, AIR); p.fill(1, 1, 1, 7, 3, 7, AIR)
        for x, z in [(x, 0) for x in range(2, 7)] + [(q, z) for q in (0, 8) for z in range(2, 7)]:
            p.set(x, 0, z, s.WALL); p.fill(x, 1, z, x, 2, z, AIR if 3 <= (z if x in (0, 8) else x) <= 5 else s.WALL); p.set(x, 3, z, s.WALL)
        for x in range(1, 8): p.fill(x, 0, 8, x, 3, 8, SOLID)
        p.ring(2, 2, 6, 6, 1, 1, s.WOOD + '_fence')
        for x in (2, 6):
            for z in (2, 6): p.fill(x, 1, z, x, 3, z, s.WOOD_LOG + '[axis=y]')
        for x, z in ((1, 1), (7, 1)): s.lantern(p, x, 1, z, False)
        p.fill(4, 0, 8, 4, 3, 8, 'minecraft:cobblestone'); p.ladder(4, 0, 7, 3, 'north')
        return s.node(p)

    def gallery(s, name, open):
        def draw(s, n):
            p = s.Plan(None, f'infrastructure/mineshafts/{name}', None, 7, 7, (3, 0, 3))
            p.fill(0, 0, 0, 6, 0, 6, SOLID); p.fill(0, 4, 0, 6, 4, 6, SOLID); p.fill(0, 1, 0, 6, 3, 6, SOLID); p.fill(1, 1, 1, 5, 3, 5, AIR); p.fill(1, 0, 1, 5, 0, 5, s.PLANK)
            for x in (1, 5):
                for z in (1, 5): p.fill(x, 1, z, x, 3, z, s.WOOD_LOG + '[axis=y]')
            for d in open:
                x, z = {'n': (3, 0), 's': (3, 6), 'w': (0, 3), 'e': (6, 3)}[d]; a, b = (1, 0) if d in 'ns' else (0, 1)
                p.fill(x - a, 0, z - b, x + a, 0, z + b, s.PLANK); p.fill(x - a, 1, z - b, x + a, 3, z + b, AIR)
            for x, z, axis in ((2, 1, 'x'), (2, 5, 'x')): p.fill(x, 3, z, x + 2, 3, z, s.WOOD_LOG + '[axis=x]')
            s.lantern(p, 3, 3, 3)
            return s.node(p)
        draw.__name__ = name; return draw

    def node(s, p): p.set(*p.anchor, 'structurize:blocktagsubstitution'); p.tag(*p.anchor, 'invisible'); p.sy = max(k[1] for k in p.b) + 1; return s.close(p)

    def supplycamp(s, n):
        """First night in the desert: two tents, a fire, one rack."""
        p = s.Plan(None, 'decorations/supplies/supplycamp', None, 13, 12, (6, 2, 6)); p.fill(0, 1, 0, 12, 1, 11, SOLID); p.fill(5, 1, 5, 7, 1, 7, SOIL); G, B = 'minecraft:green_wool', 'minecraft:black_wool'
        for x, col in ((0, G), (8, B)):
            for z in range(5, 11):
                for i in (0, 1): p.set(x + i, 2 + i, z, col); p.set(x + 4 - i, 2 + i, z, col)
                p.set(x + 2, 4, z, s.WOOD_LOG + '[axis=z]')
                p.fill(x + 1, 2, z, x + 3, 2, z, AIR); p.set(x + 2, 3, z, AIR)
            p.fill(x + 1, 2, 11, x + 3, 2, 11, col); p.set(x + 2, 3, 11, col); s.lantern(p, x + 2, 3, 9)
            p.bed(x + 1, 2, 9, 'south', 'green'); p.set(x + 3, 2, 10, 'minecraft:barrel[facing=up,open=false]')
        p.rack(3, 2, 8, 'west'); p.set(6, 2, 3, CAMPFIRE); p.fill(4, 2, 3, 4, 2, 3, s.WOOD_LOG + '[axis=z]'); p.fill(8, 2, 3, 8, 2, 3, s.WOOD_LOG + '[axis=z]')
        p.fill(1, 2, 1, 1, 6, 1, s.WOOD + '_fence')
        p.set(10, 2, 1, GOODS['hay']); p.set(11, 2, 1, 'minecraft:barrel[facing=up,open=false]')
        p.te[(11, 2, 1)] = {'id': [8, 'minecraft:barrel'], 'Items': [9, (10, [{'Slot': [1, i], 'id': [8, item], 'count': [3, n]} for i, (item, n) in enumerate(SUPPLIES)])]}
        s_ = p.anchor; p.tag(s_[0], 1, s_[2], 'groundlevel'); return s.node(p)

    # ------------------------------------------------------------ last pass
    def close(s, p):
        """Joins walls, fences and panes, then empties what nobody can see."""
        full = {s.WALL, s.FOOT, s.TRIM, s.DARK, s.PAVE, s.FLOOR, s.PLANK, SOLID}; g = lambda x, y, z: p.b.get((x, y, z), SUB)
        hard = lambda b: b in full or b.startswith((s.WOOD_LOG, 'minecraft:cobblestone')) or b.endswith('_wool')
        hide = lambda b: b in full or b.startswith(s.STAIR) and 'outer' not in b
        out = {}
        for (x, y, z), b in p.b.items():
            name = b.split('[')[0]
            if b in (s.WALL, s.FOOT, s.TRIM, s.DARK) and y > 1 and all(hide(g(x + i, y + j, z + k)) for i, j, k in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))): out[(x, y, z)] = AIR
            wall, fence = re.search(r'(lime|sand)stone_wall$', name), name.endswith('_fence')
            if not wall and not fence: continue
            near = {}
            for d, (i, k) in DIR.items():
                q = g(x + i, y, z + k); m = q.split('[')[0]
                gate = '_fence_gate' in m and (re.search(r'facing=(\w+)', q)[1] in ('north', 'south')) == (i != 0)
                near[d] = hard(q) or gate or (m.endswith(('limestone_wall', 'sandstone_wall')) if wall else m.endswith('_fence'))
            if fence: out[(x, y, z)] = name + '[' + ','.join(f'{d}={str(near[d]).lower()}' for d in sorted(near)) + ',waterlogged=false]'
            else:
                line = near['north'] and near['south'] and not near['east'] and not near['west'] or near['east'] and near['west'] and not near['north'] and not near['south']
                up = not line or not re.search('air$|substitution$', g(x, y + 1, z))
                out[(x, y, z)] = name + '[' + ','.join(f"{d}={'low' if near[d] else 'none'}" for d in sorted(near)) + f',up={str(bool(up)).lower()},waterlogged=false]'
        p.b.update(out); return p


NODES = {'minerx4': 'nswe', 'minerx2top': 'we', 'minerx2left': 'ws', 'minerx2right': 'wn', 'minerx3leftright': 'nsw', 'minerx3topleft': 'nwe', 'minerx3topright': 'wes'}
def huts(C):
    """List of (drawing, levels) for a House class that mixes in Town."""
    own = [(C.warehouse, 5), (C.miner, 5), (C.barrackstower, 5), (C.barracks, 5), (C.gatehouse, 3), (C.graveyard, 5), (C.mysticalsite, 5)]
    return [(C.hut(C, k), LEVELS.get(k, 5)) for k in T] + own + [(C.shaft, 0), (C.supplycamp, 0)] + [(C.gallery(C, k, v), 0) for k, v in NODES.items()]


# ---------------------------------------------------------------- what MineColonies looks for in each hut
def needs(hut, n):
    f = 'minecraft:furnace'; steps = lambda *v: v[n - 1]
    return {'cook': {f: n, '#sit': 8}, 'miner': {'#cobble': 1, '#ladder': 1}, 'warehouse': {'colonies:.*rack': 24 * n}, 'tavern': {'#bed': 4, '#sit': 8, 'minecraft:barrel': 1}, 'university': {'bookshelf': 4 * n}, 'hospital': {'#bed': n},
            'stonemason': {'colonies:.*rack': 1}, 'stonesmeltery': {f: n}, 'smeltery': {f: n}, 'baker': {f: n}, 'kitchen': {f: n}, 'glassblower': {f: n}, 'dyer': {f: 1}, 'concretemixer': {r'water\[level=[1-7]': 1},
            'composter': {'barrel_block': n}, 'school': {'#sit': 3 * n - 1}, 'library': {'bookshelf': steps(*(10, 30, 50, 70, 90))}, 'barracks': {'hutbarrackstower': min(n, 4)}, 'barrackstower': {'#bed': n},
            'gatehouse': {'#knight': 2, '#archer': 2, '#gate': 1}, 'archery': {'#bed': n, '#work': n, 'minecraft:target': n}, 'combatacademy': {'#bed': n, 'carved_pumpkin': n}, 'graveyard': {'namedgrave': steps(9, 19, 29, 39, 49)},
            'alchemist': {'brewing_stand': n, 'soul_sand': steps(0, 4, 6, 8, 10), 'leaves': 1}, 'netherworker': {'#portal': 1, '#vault': 1}, 'florist': {'composted_dirt': 4 * n},
            'plantation': {'#sugar': 4 * n, '#cactus': 4 * n, '#bamboo': 4 * n}, 'stable': {'#bed': n, '#stall': 2 * n}, 'enchanter': {'enchanting_table': 1, 'bookshelf': 12}, 'beekeeper': {'beehive': n}}.get(hut, {})


def rules(p, n, thin):
    bad = []; tags = [t for v in p.tags.values() for t in v]
    for k, m in needs(p.hut, n).items():
        have = p.beds if k == '#bed' else tags.count(k[1:]) if k[0] == '#' else sum(bool(re.search(k, b)) for b in p.b.values())
        if have < m or k in ('#cobble', '#ladder', '#portal', '#vault', '#gate') and have != m: bad.append(f'{k}: {have} instead of {m}')
    g = lambda *c: p.b.get(c, SUB)
    for (x, y, z), b in p.b.items():
        if b.startswith('minecraft:water['):
            for i, k in DIR.values():
                q = g(x + i, y, z + k)
                if thin(q) or not (0 <= x + i < p.sx and 0 <= z + k < p.sz): bad.append(f'water runs out {(x, y, z)}')
    for x, z in p.pens:                                                # an animal must not be able to walk out
        seen, todo = {(x, z)}, [(x, z)]
        while todo:
            x, z = todo.pop()
            for i, k in DIR.values():
                c = (x + i, z + k)
                if not (0 <= c[0] < p.sx and 0 <= c[1] < p.sz): bad.append(f'open pen {(x, z)}'); todo = []; break
                q = g(c[0], 2, c[1])
                if c not in seen and thin(q) and '_gate' not in q and '_door' not in q: seen.add(c); todo.append(c)
    return bad
