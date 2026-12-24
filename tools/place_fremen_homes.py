"""Two carved houses for the Fremen villages: `fremen_home_enfilade` and `fremen_home_dome`, pieces of the desert house pool.
Usage: python -X utf8 tools/place_fremen_homes.py [outdir]
Same joints as the vanilla desert houses: `building_entrance` on the street side (x = 0, y = 1), `villagers` in the floor.
x east (away from the street), z south, y = 0 floor layer, flush with the street."""
import sys, math, nbtlib, structlib
from nbtlib import Compound, String, Int
from voxkit import V, AIR
from place_sietch import M, MUD, OCH, TERRA, LAY, GLYPH, GRATE, LAN, stair, ring, rug

def coat(x, y, z): return TERRA[0] if y == 1 else GLYPH if y == 4 else LAY if y == 3 else OCH[0]
class Home(V):
    def shell(s, x2, z2, h):
        """Solid block of earth with its four corners cut off, on a mud floor."""
        for x in range(1, x2 + 1):
            for z in range(0, z2 + 1):
                if x in (1, x2) and z in (0, z2): continue
                for y in range(0, h + 1): s.set(x, y, z, coat(x, y, z) if y else MUD[0])
    def entrance(s, zc):
        """Wide rounded mouth, a narrower one behind it with the door; one flat step on the street side."""
        s.set(0, 0, zc, MUD[0]); s.set(0, 1, zc, 'jigsaw:street')
        ring(s, 'x', 1, zc - 1, zc + 1, 1, 3)
        for y, p in ((1, 'lower'), (2, 'upper')): s.set(2, y, zc, M + f'jungle_door[facing=east,half={p},hinge=left]')
    def hollow(s, x1, y1, z1, x2, y2, z2): s.fill(x1, y1, z1, x2, y2, z2, AIR)
    def save(s, name):
        J = {'jigsaw:street': ('west_up', 'building_entrance', 'minecraft:empty', 'minecraft:air', 'aligned'),
             'jigsaw:people': ('up_north', 'bottom', 'minecraft:village/desert/villagers', MUD[0], 'rollable')}
        at = {k: J[v] for k, v in s.b.items() if v in J}
        for k, j in at.items(): s.b[k] = M + f'jigsaw[orientation={j[0]}]'
        o = [min(k[i] for k in s.b) for i in range(3)]; super().save(name)
        p = f'{structlib.OUT}/{name}.nbt'; f = nbtlib.load(p)
        for b in f['blocks']:
            j = at.get(tuple(int(b['pos'][i]) + o[i] for i in range(3)))
            if j: b['nbt'] = Compound({'id': String('minecraft:jigsaw'), 'name': String(M + j[1]), 'target': String(M + j[1]), 'pool': String(j[2]), 'final_state': String(j[3]),
                                       'joint': String(j[4]), 'placement_priority': Int(0), 'selection_priority': Int(0)})
        f.save(p)

def bed(v, x, z): v.set(x, 1, z, M + 'orange_bed[facing=east,part=foot]'); v.set(x + 1, 1, z, M + 'orange_bed[facing=east,part=head]')

def enfilade():
    """Door, first room, second room under a square light well: the openings line up and grow smaller."""
    v = Home(); v.shell(12, 8, 4); v.entrance(4)
    v.hollow(3, 1, 2, 5, 3, 6); v.hollow(7, 1, 2, 10, 3, 6); ring(v, 'x', 6, 3, 5, 1, 3)
    for x in (3, 4, 5):                                                    # bench hollowed in the north wall, shelf in front of it
        v.set(x, 1, 1, stair(MUD, 'north'))
        for y in (2, 3): v.set(x, y, 1, AIR)
    for x, d in ((3, 'west'), (5, 'east')): v.set(x, 3, 1, stair(OCH, d, 'top'))
    v.set(4, 2, 0, LAN); v.set(4, 1, 0, MUD[0])
    v.set(4, 2, 7, AIR); v.set(4, 2, 7, M + 'candle[candles=3,lit=true]'); v.set(3, 1, 6, M + 'decorated_pot'); v.set(5, 1, 6, M + 'barrel[facing=up]')
    for y in (1, 2): v.fill(8, y, 7, 9, y, 7, AIR)                         # bed in its own hollow
    bed(v, 8, 7); v.set(10, 1, 6, M + 'barrel[facing=up]'); v.set(10, 2, 6, LAN)
    for x in range(7, 11): v.set(x, 1, 2, stair(MUD, 'north'))
    for z in (3, 5): v.set(11, 2, z, GRATE); v.set(12, 2, z, AIR)          # pierced wall to the east
    v.set(11, 3, 4, GRATE); v.set(12, 3, 4, AIR)
    for x in range(7, 11):                                                 # light well: a wide step, then the shaft
        for z in range(2, 7): v.set(x, 4, z, AIR if 8 <= x <= 9 and 3 <= z <= 5 else OCH[0])
    for x in range(7, 11):
        for z in range(2, 7): v.set(x, 5, z, GRATE if 8 <= x <= 9 and 3 <= z <= 5 else OCH[0])
    for x in range(1, 13):                                                 # low parapet, open at the corners
        for z in (0, 8):
            if 2 < x < 11: v.set(x, 5, z, OCH[2] + '[type=bottom]')
    for z in range(2, 7): v.set(1, 5, z, OCH[2] + '[type=bottom]')
    v.set(8, 0, 4, 'jigsaw:people'); v.set(4, 0, 4, 'jigsaw:people'); rug(v, 3, 3, 5, 5, 1); rug(v, 8, 3, 9, 5, 1)
    v.save('fremen_home_enfilade')

def dome():
    """One round room under a mud dome with an eye at the top, sleeping hollows on both sides."""
    v = Home(); v.shell(9, 8, 3); v.entrance(4); cx, cz = 6., 4.5
    v.sculpt(lambda X, Y, Z: ((((X - cx) / 4.1) ** 2 + ((Z - cz) / 4.1) ** 2 + ((Y - 4) / 3.6) ** 2) ** .5 - 1) * 3.6, (2, 4, 0, 9, 7, 8), lambda x, y, z: OCH if y < 6 else MUD)
    for x in range(3, 9):
        for z in range(2, 7):
            for y in range(1, 7):
                d = math.hypot((x + .5 - cx) / 3, (z + .5 - cz) / 3)
                if y < 4 or d ** 2 + ((y - 3.2) / 3.) ** 2 < 1: v.set(x, y, z, AIR)
    for x in (5, 6): v.set(x, 7, 4, GRATE)                                 # eye of the dome
    for y in (1, 2): v.fill(5, y, 7, 6, y, 7, AIR)
    bed(v, 5, 7)
    for x in (4, 5, 6, 7):
        v.set(x, 1, 1, stair(MUD, 'north')); v.set(x, 2, 1, AIR); v.set(x, 3, 1, stair(OCH, 'west' if x == 4 else 'east', 'top') if x in (4, 7) else AIR)
    v.set(8, 1, 6, M + 'barrel[facing=up]'); v.set(8, 2, 6, LAN); v.set(8, 1, 2, M + 'decorated_pot'); v.set(3, 1, 6, M + 'crafting_table')
    for y, z in ((2, 3), (2, 5), (3, 4)): v.set(9, y, z, GRATE)
    v.set(6, 0, 4, 'jigsaw:people'); rug(v, 4, 3, 7, 5, 1); v.save('fremen_home_dome')

if __name__ == '__main__':
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
    enfilade(); dome()
