"""The Navigator's floating tank in the lower hall of the Guild house (called by place_guild_house.py).
An upright, slender sarcophagus, 3x3, template y 4.5 to 12.5: domed head above the corner shoulders, fluted sides,
rounded foot, a tall orange window in the upper third, two blocks of void above a low ring with small flames.
The occupant is never shown."""
from voxkit import AIR

M, C = 'minecraft:', 'create:'
PILLAR = C + 'dripstone_pillar[axis=y]'
STAIR, SLAB = (C + 'polished_cut_dripstone_' + k for k in ('stairs', 'slab'))
CHANNEL = M + 'stripped_dark_oak_log[axis=y]'
FLUTE = M + 'mud_brick_wall[east=none,north=none,south=none,west=none,up=true,waterlogged=false]'
RING = C + 'polished_cut_scorchia_slab[type=bottom]'
FLAME = M + 'orange_candle[candles=3,lit=true]'
GLASS, GLOW = M + 'orange_stained_glass', M + 'ochre_froglight[axis=y]'
CX, CZ = 7, -11                              # middle of the tank; city y 0 is the hall floor (y 1 in the template), the ceiling is y 12
ARMS = {(0, 1): 'north', (0, -1): 'south', (1, 0): 'west', (-1, 0): 'east'}     # offset -> way back to the middle


def tank(v):
    def put(dx, y, dz, b): v.set(CX + dx, y, CZ + dz, b)
    for y in range(2, 12):                   # nothing else in the volume: the tank stands free
        for dx in range(-2, 3):
            for dz in range(-2, 3):
                if y < 11 or max(abs(dx), abs(dz)) < 2: put(dx, y, dz, AIR)
    for dx in range(-2, 3):                  # the cradle: a low eight-sided ring, wider than the body, flames at the corners
        for dz in range(-2, 3):
            if max(abs(dx), abs(dz)) < 2: continue
            put(dx, 1, dz, FLAME if abs(dx) == 2 and abs(dz) == 2 else RING)
    for y in range(3, 11): put(0, y, 0, PILLAR)
    for (dx, dz), back in ARMS.items():
        put(dx, 3, dz, f'{STAIR}[facing={back},half=top]')    # the rounded foot
        for y in range(4, 10): put(dx, y, dz, PILLAR if dx else CHANNEL)   # bronze rims, a dark channel front and back
        put(dx, 10, dz, f'{STAIR}[facing={back},half=bottom]')   # the domed head, above the corner shoulders
    for dx in (-1, 1):                       # corners hollowed: thin flutes running up the body
        for dz in (-1, 1):
            for y in range(4, 9): put(dx, y, dz, FLUTE)
    put(0, 11, 0, SLAB + '[type=bottom]')    # the point
    for y in (8, 9):                        # the window, one wide and two tall, lit from behind
        put(0, y, 1, GLASS); put(0, y, 0, GLOW)
