"""The Navigator's floating tank in the lower hall of the Guild house (called by place_guild_house.py).
An upright tank, 7x5 outside, 5x6x3 of gas: clear glass to the hall and on the sides, a dark back, a glow under the floor.
The occupant is not made of blocks: the template only holds a marker, dune_tank_creature.js shows the creature there
(its room, 5 wide x 6 high x 3 deep, is declared in that script as nav_lower)."""
from voxkit import AIR

M, C = 'minecraft:', 'create:'
PILLAR = C + 'dripstone_pillar[axis=y]'
STAIR, SLAB = (C + 'polished_cut_dripstone_' + k for k in ('stairs', 'slab'))
BACK = M + 'polished_blackstone'
RIB = M + 'stripped_dark_oak_log[axis=y]'
FLAME = M + 'orange_candle[candles=3,lit=true]'
GLASS, GLOW = 'create:framed_glass', M + 'ochre_froglight[axis=y]'
CX, CZ = 7, -11                              # middle of the tank; city y 0 is the hall floor (y 1 in the template), the ceiling is y 12


def tank(v):
    def put(dx, y, dz, b): v.set(CX + dx, y, CZ + dz, b)
    for dx in range(-3, 4):
        for dz in range(-2, 3):
            for y in range(1, 11): put(dx, y, dz, AIR)
            edge = abs(dx) == 3 or abs(dz) == 2
            put(dx, 1, dz, PILLAR if edge else GLOW if abs(dx) < 2 and dz == 0 else BACK)          # the foot, lit from below
            put(dx, 8, dz, PILLAR if edge else BACK)                                              # the lid
            for y in range(2, 8):
                if abs(dx) == 3 and abs(dz) == 2: put(dx, y, dz, PILLAR)                          # four bronze posts
                elif dz == -2: put(dx, y, dz, RIB if dx == 0 else BACK)                           # a dark back: the creature stands out
                elif edge: put(dx, y, dz, GLASS)
    for dx in range(-2, 3):                                                                       # the domed head
        for dz in range(-1, 2): put(dx, 9, dz, SLAB + '[type=bottom]')
    for dx in (-2, 2): put(dx, 7, -1, M + 'light[level=7,waterlogged=false]')                     # no lamp in front of the creature
    for dx in (-3, 3): put(dx, 1, 3, FLAME)
    v.mark(CX, 2, CZ, 'nav_tank', 'nav_lower', 'yaw:0')                                           # looks south, to the open hall
