"""Block-built Fremen troop transporter of the war beyond Arrakis: dune:block_fremen_transport.

Shape taken from the film's production design (Part Three, opening battle on Enfeil): a long low box of dark weathered metal on four
feet, bevelled roof and floor edges, one ramp as wide as a room on the front face, the cockpit in a faceted glazed pod at the right-hand
corner of that face, a quilt of small pyramids on each flank between two boxed thrusters, lifting eyes on the roof, and an amber hold.
Pictures are private references, only the shape is described: docs/ships/BLOCK_FREMEN.md

Same conventions, helpers, checks and options as gen_block_flyers.py (brass = control, copper = engine mount, front = north, -z).
Usage: python tools/gen_block_fremen.py [-o output directory] [--sheets directory] [name ...]
Environment: DUNE_CLIENT_DIR (vanilla jar), DUNE_MODS_DIR (mod jars)"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gen_block_flyers as flyers
from gen_block_flyers import *

W, F, R, TOP = 10, -12, 12, 6                 # half width, front and rear faces, roof layer. Floor layer: y = 1
WALL = 5                                      # wall between the hold and the rear room
RAMP = range(-8, 4)                           # columns of the ramp and of the front opening
THRUSTERS = (-9, 7)                           # first z of the two thruster boxes of each flank (4 long)


def shell(v):
    for z in range(F, R + 1):
        w = W - (z == R)
        for x in range(-w, w + 1):
            edge = abs(x) == w or z in (F, R)
            v.set(x, 1, z, SCORCH[0] if edge else SHEET)
            v.set(x, TOP, z, DEEP[0])
            if edge:
                for y in range(2, TOP): v.set(x, y, z, TILE[0] if y in (2, 5) or abs(x) == w and z in (F, F + 1, R - 1, R) else TUFF[0])
        v.sym(w, TOP, z, stair(DEEP, 'west')); v.sym(w, 1, z, stair(SCORCH, 'west', 'top'))
    for x in range(1 - W, W): v.set(x, TOP, R, stair(DEEP, 'north')); v.set(x, 1, R, stair(SCORCH, 'north', 'top'))
    for z in range(F + 1, R - 1):                             # raised roof plate, ribs across
        for x in range(2 - W, W - 1): v.set(x, TOP + 1, z, slab(DEEP if abs(x) in (3, W - 2) or z % 6 == 0 else TUFF))
    for x, z in ((-5, -3), (4, -3), (-5, 3), (4, 3)):         # hatches
        for a in (0, 1):
            for c in (0, 1): v.set(x + a, TOP + 1, z + c, SHEET)
    for z in (-10, 0, 9): v.sym(W - 2, TOP + 1, z, IRON); v.sym(W - 2, TOP + 2, z, M + 'chain[axis=y]')   # lifting eyes
    for x0 in (-8, 5):                                        # four feet, bevelled
        for z0 in (-9, 6):
            for x in range(x0, x0 + 4):
                for z in range(z0, z0 + 4):
                    v.set(x, 0, z, stair(SCORCH, 'south', 'top') if z == z0 else stair(SCORCH, 'north', 'top') if z == z0 + 3 else SCORCH[0])
    for x in range(-6, 7):                                    # rear face: two grilles in a frame
        for y in (3, 4): v.set(x, y, R, TUFF[0] if abs(x) in (0, 1, 6) else D + 'industrial_iron_sheet_metal[axis=x]')


def flanks(v):
    for z in range(-4, 6):                                    # quilt of pyramids: studs in staggered rows on a dark sheet
        for y in range(2, 6):
            v.sym(W, y, z, DEEP[0])
            if (y + z) % 2: v.sym(W + 1, y, z, stair(TUFF, 'west', 'top' if y < 4 else 'bottom'))
            else: v.sym(W + 1, y, z, slab(DEEP, 'top' if y < 4 else 'bottom'))
    for n, a in enumerate(THRUSTERS):                         # neck, faceted box, copper heart
        for z in range(a, a + 4):
            for y in range(2, 6):
                side, cap = z in (a, a + 3), y in (2, 5)
                v.sym(W + 1, y, z, DEEP[0])
                if side and cap: continue
                v.sym(W + 2, y, z, TILE[0])
                if cap: v.sym(W + 3, y, z, stair(TILE, 'west', 'top' if y == 2 else 'bottom'))
                elif side: v.sym(W + 3, y, z, stair(TILE, 'south' if z == a else 'north'))
                else:
                    for s in (-1, 1):
                        v.set(s * (W + 3), y, z, COPPER)
                        if z == a + 1: v.mounts.append((f'{"rear" if n else "front"} thruster, {"right" if s > 0 else "left"}', s * (W + 3), y, z))
    for z in (F + 1, F + 2): v.sym(W + 1, 5, z, slab(TILE)); v.sym(W + 1, 2, z, slab(TILE, 'top'))


def front(v):
    """The wide opening, its lintel and posts, the ramp as one part on its hinge."""
    for x in range(-W, 5):
        for y in range(2, TOP): v.set(x, y, F, AIR if x in RAMP else TILE[0])
    for x in range(-W, 5):
        v.set(x, TOP, F, TUFF[0]); v.set(x, TOP, F - 1, stair(TUFF, 'south'))
        v.set(x, TOP + 1, F, D + 'industrial_iron_sheet_metal[axis=x]' if -5 <= x <= 1 else slab(TUFF))
    for x in (-W,):                                           # heavy corner post
        for y in range(1, TOP): v.set(x, y, F - 1, TUFF[0])
        v.set(x, 0, F - 1, stair(SCORCH, 'south', 'top'))
    hinge = [(x, 1, F) for x in RAMP]
    for p in hinge: v.set(*p, IRON)
    r = {}
    for x in RAMP:                                            # 1 in 2: walked up without a jump
        rail = x in (RAMP[0], RAMP[-1]); m = TILE if rail else DEEP
        r[x, 1, F - 1] = slab(m)
        r[x, 0, F - 1] = SCORCH[0]
        for z in (F - 2, F - 3): r[x, 0, z] = m[0] if rail or (x + z) % 3 else SHEET
        for z in (F - 4, F - 5): r[x, 0, z] = slab(m)
    v.part('ramp', r, hinge)


def cockpit(v):
    """Faceted pod on the right-hand corner: raked glass, a window over the ramp, open to the hold behind."""
    z0, back = F - 3, F + 4
    for z in range(z0, back + 1):
        for x in range(5, W):
            v.set(x, 1, z, SCORCH[0] if x in (5, 9) or z == z0 else SHEET)
            if z > z0: v.set(x, TOP, z, DEEP[0])
            for y in range(2, TOP):
                wall = x == 5 or z in (z0, back) or x == 9 and z <= F
                v.set(x, y, z, TUFF[0] if wall else AIR)
    for z in (F - 2, F - 1):
        for y in (3, 4): v.set(5, y, z, TINT); v.set(9, y, z, TINT)
    for x in range(5, W):                                     # raked windscreen between two solid cheeks
        for y in (3, 4): v.set(x, y, z0, TUFF[0] if x in (5, 9) else TINT)
        v.set(x, 5, z0, stair(TUFF, 'south')); v.set(x, TOP, z0 + 1, stair(DEEP, 'south'))
        v.set(x, 1, z0, stair(SCORCH, 'south', 'top'))
    for x in (6, 7, 8): v.set(x, 2, z0, TINT); v.set(x, 5, z0 + 1, TINT)
    for y in (2, 3, 4): v.set(7, y, back, AIR)
    v.station('pilot', 6, 2, F - 1, 'black'); v.station('copilot', 8, 2, F - 1, 'black')
    v.control('steering wheel', 6, 2, F - 2); v.control('throttle levers', 8, 2, F - 2)
    v.set(7, 2, F - 2, M + 'lodestone')
    v.light(7, 5, F + 1, 'down'); v.walkway('cockpit', 7, 2, F, 7, F + 3)


def hold(v):
    left, right = (-10, -8, -6, -4, -2), (-6, -4, -2, 0, 2)
    for i, z in enumerate(left): v.station(f'fighter {i + 1}', 1 - W, 2, z, 'brown')
    for i, z in enumerate(right): v.station(f'fighter {i + 6}', W - 1, 2, z, 'brown')
    for z in left: v.set(1 - W, 5, z, slab(SPRUCE, 'top'))    # kit shelf over each seat
    for z in right: v.set(W - 1, 5, z, slab(SPRUCE, 'top'))
    for z in range(F + 1, WALL):                              # rails to hold on to, as the troops do in the film
        for x in (-6, -2, 2, 6):
            if x < 5 or z > F + 4: v.set(x, 5, z, M + 'chain[axis=z]')
    for z in (-10, -7, -4, -1, 2):                            # bars of amber light
        for x in (-5, -4, -3, -1, 0, 1, 3, 4) + ((5,) if z > F + 4 else ()): v.light(x, 5, z, 'down')
    for z in range(F + 1, WALL):                              # ribs between the seats, dark lanes on the floor
        for s in (-1, 1):
            if not v.get(s * (W - 1), 2, z) or v.get(s * (W - 1), 2, z) == AIR:
                if s < 0 or z > F + 4:
                    for y in (2, 3, 4): v.set(s * (W - 1), y, z, trap('east' if s < 0 else 'west', op='true'))
                    v.set(s * (W - 1), 5, z, stair(SPRUCE, 'west' if s < 0 else 'east', 'top'))
        for x in (-7, -3, 3, 7):
            if x < 5 or z > F + 4: v.set(x, 1, z, SCORCH[0])
    for x in range(-2, 3):                                    # where a group prays before the landing
        for z in (0, 1, 2): v.set(x, 2, z, M + ('orange_carpet' if abs(x) == 2 or z != 1 else 'brown_carpet'))
    for z in (1, 2): v.set(1 - W, 2, z, M + 'barrel[facing=up]')
    v.set(1 - W, 3, 2, M + 'barrel[facing=east]'); v.set(1 - W, 2, 4, M + 'smithing_table'); v.set(W - 1, 2, 4, M + 'barrel[facing=up]')
    v.walkway('hold', -7, 2, F + 1, 3, 4); v.walkway('front of the right seats', 6, 2, F + 6, 7, 4)
    for x in range(1 - W, W):                                 # wall to the rear room
        for y in range(2, TOP): v.set(x, y, WALL, AIR if abs(x) <= 1 and y < 5 else CTUFF[0] if y in (3, 4) else TILE[0])


def rear_room(v):
    """Two cots, the water of the group, stores."""
    for x in (-9, -7):
        v.set(x, 2, 7, M + 'brown_bed[facing=north,part=head]'); v.set(x, 2, 8, M + 'brown_bed[facing=north,part=foot]')
    v.set(-8, 2, 7, M + 'spruce_planks')
    for z in (7, 8): v.set(9, 2, z, M + 'cauldron'); v.set(9, 4, z, slab(SPRUCE, 'top'))
    v.set(9, 2, 9, M + 'barrel[facing=up]'); v.set(9, 3, 9, M + 'barrel[facing=west]'); v.set(9, 2, 10, M + 'barrel[facing=west]')
    for y in (2, 3): v.set(-9, y, 10, M + 'bookshelf'); v.set(-9, y, 11, M + 'bookshelf')
    for x in range(-3, 4): v.set(x, 2, 11, SPRUCE[2].split('[')[0] + '[type=top]' if abs(x) < 3 else M + 'spruce_planks')
    for x in (-7, 0, 7):
        for z in (7, 10): v.light(x, 5, z, 'down')
    v.walkway('rear room', -5, 2, 6, 7, 10)


def transport():
    v = Ship('block_fremen_transport', 'Fremen troop transporter, crew of 12', 4500)
    shell(v); v.room(1 - W, 2, F + 1, W - 1, 5, R - 1)
    flanks(v); front(v); cockpit(v); hold(v); rear_room(v)
    v.men = [(0, 0, -18), (-1, 2, -4), (7, 2, -11), (2, 2, 9)]
    v.cuts = [('front, ramp down', '-28,10', ''), ('hold from the front', '0,8', 'z>-12'), ('cut along the middle', 'side', 'x>-1'), ('from above, roof off', '20,62', 'y<5'),
              ('cross-section at the seats, looking back', '0,0', 'z>-5'), ('rear room, roof and front half off', '20,45', 'z>4 y<5')]
    return v


flyers.SHIPS = {'block_fremen_transport': transport}
if __name__ == '__main__': flyers.main()
