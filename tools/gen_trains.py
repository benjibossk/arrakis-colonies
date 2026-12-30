# The two train lines, read back from the place generators, in the coordinates of the saved templates:
# server/kubejs/server_scripts/dune_trains_data.js, which dune_trains.js lays and assembles.
# Run after place_giedi_tram.py or place_sbo.py changed: python tools/gen_trains.py
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import place_giedi_tram as G
import place_sbo as S
from voxkit import connect

OUT = os.path.join(HERE, '..', 'server', 'kubejs', 'server_scripts', 'dune_trains_data.js')


def line(name, v, cars, track, station, target, way):
    """track: cells of the rail used; station: where its block goes, target: the rail cell it watches, way: assembly."""
    connect(v.b)                                         # as V.save does: the stairs take their corners
    mn = [min(k[i] for k in v.b) for i in range(3)]
    def at(p): return [p[i] - mn[i] for i in range(3)]
    return {'name': name,
            'track': [at(p) + [v.b[p]] for p in sorted(track)],
            'station': {'at': at(station), 'target': [target[i] - station[i] for i in range(3)], 'way': way},
            'cars': [{'blocks': [at(p) + [st] for p, st in sorted((p, v.b[p]) for p in b)],
                      'box': at(box[:3]) + at(box[3:])} for b, box in cars]}


def lines():
    tram = G.tram()
    car = G.cabin()
    box = tuple(min(k[i] for k in car) for i in range(3)) + tuple(max(k[i] for k in car) for i in range(3))
    beam = [p for p, st in tram.b.items() if st == G.BEAM and p[0] == G.TRACK]
    giedi = line('giedi_tram', tram, [(car, box)], beam, (9, G.ROOF - 1, G.FRONT + 1), (G.TRACK, G.ROOF - 1, G.FRONT + 1), [0, 0, -1])
    halt = S.halt()
    rail = [p for p, st in halt.b.items() if st == S.RAIL]
    ore = line('sbo_halt', halt, S.cars(), rail, (S.HEAD - 1, S.BED + 1, S.LINE - 4), (S.HEAD - 1, S.BED + 1, S.LINE), [1, 0, 0])
    return [giedi, ore]


def text():
    return ('// Written by tools/gen_trains.py, do not edit: the rail, the station block and the cars of each line, as saved\n'
            '// (x east, y up, z south). Read by dune_trains.js.\n'
            'const TRN_LINES = ' + json.dumps(lines(), separators=(',', ':')) + '\n')


if __name__ == '__main__':
    with open(OUT, 'w', encoding='utf-8', newline='\r\n') as f: f.write(text())
    for l in lines(): print(l['name'], len(l['track']), 'rails', [len(c['blocks']) for c in l['cars']], 'station', l['station'])
