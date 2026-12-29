"""The Navigator's floating tank in the lower hall of the Guild house (called by place_guild_house.py).
A ribbed, ogive-topped sarcophagus, 5x5 and 7 tall, one block clear above a ring of dark plates with orange lights.
Its window, on the side of the open hall, is set back one block and glows; the occupant is never shown."""
from voxkit import AIR, fam

M, C = 'minecraft:', 'create:'
HULL, HULL2 = fam(M + 'polished_blackstone'), fam(M + 'polished_blackstone_bricks')
RIB = M + 'polished_blackstone_wall'
GLASS, GLOW = M + 'orange_stained_glass', M + 'ochre_froglight[axis=y]'
CX, CZ, FOOT = 7, -11, 3                     # middle of the tank, its lowest layer


def toward(dx, dz):
    """Facing of a stair whose full side looks back at the middle."""
    if abs(dx) > abs(dz): return 'west' if dx > 0 else 'east'
    return 'north' if dz > 0 else 'south'


def stair(dx, dz, half): return f'{HULL[1]}[facing={toward(dx, dz)},half={half}]'


def tank(v):
    def put(dx, y, dz, b): v.set(CX + dx, y, CZ + dz, b)
    for dx in range(-3, 4):                  # the cradle: a ring on the floor, open in the middle
        for dz in range(-3, 4):
            r = max(abs(dx), abs(dz))
            if r < 2 or abs(dx) == 3 and abs(dz) == 3: continue
            if (dx, dz) in ((3, 0), (-3, 0), (0, 3), (0, -3), (2, 2), (-2, 2), (2, -2), (-2, -2)): put(dx, 0, dz, GLOW); continue
            put(dx, 1, dz, HULL2[2] + '[type=bottom]' if r == 3 else HULL[2] + '[type=bottom]')
    for y in range(1, FOOT + 8):             # nothing else in the volume: the tank stands free
        for dx in range(-2, 3):
            for dz in range(-2, 3):
                if y >= FOOT or max(abs(dx), abs(dz)) < 2: put(dx, y, dz, AIR)
    for dx in range(-2, 3):
        for dz in range(-2, 3):
            r, corner = max(abs(dx), abs(dz)), abs(dx) == 2 and abs(dz) == 2
            rib = dx % 2 == 0 and dz % 2 == 0
            if r <= 1:                       # rounded foot, waist and shoulders
                put(dx, FOOT, dz, stair(dx, dz, 'top') if r else HULL[0])
                for y in range(FOOT + 1, FOOT + 5): put(dx, y, dz, HULL2[0])
                put(dx, FOOT + 5, dz, stair(dx, dz, 'bottom') if r else HULL2[0])
            if corner: continue
            if r == 2:
                put(dx, FOOT + 1, dz, stair(dx, dz, 'top'))
                for y in (FOOT + 2, FOOT + 3): put(dx, y, dz, HULL[0] if rib else HULL2[0])
                put(dx, FOOT + 4, dz, stair(dx, dz, 'bottom'))
    for dx in (-2, 2):                       # vertical flutes standing proud at the four corners
        for dz in (-2, 2):
            for y in range(FOOT + 2, FOOT + 4): put(dx, y, dz, RIB)
    put(0, FOOT + 6, 0, RIB)                 # the point of the ogive
    for y in (FOOT + 2, FOOT + 3):           # the window: three wide, set back, orange behind the glass
        for dx in (-1, 0, 1):
            put(dx, y, 2, AIR); put(dx, y, 1, GLASS); put(dx, y, 0, GLOW)
