# Great battles of Arrakeen

Closed by default: `/dune_fall on` (op). Fought in their own world, `dune:arrakeen_war` (a server restart is needed
the first time). Every block is placed by script, noted first, and removed afterwards.

| Order | Battle | Length | Opens after | Outcome |
|---|---|---|---|---|
| 1 | The fall of Arrakeen | 25 min | a night of treason | always lost; what you save brings companies to the last battle |
| 2 | The bombing of Sietch Tabr | 18 min | the fall | evacuation |
| 3 | The retaking of Arrakeen | 30 min | the bombing | can be won, alone included |

A chapter can be played again after one hour. Players of any House may volunteer, with no loss of reputation.

## Playing
- `/dune_fall` shows the card: start, join, stores, sectors, companies and their orders.
- Carry crates from the depot to a sector's post: a dry sector fights badly and gives ground.
- Before a battle, `/dune_fall supply` gives water, bread, powder, iron sheets and levy orders to the army.
- `/dune_fall leave` sends you back where you came from. Nothing goes into or out of your bag.

## Operator
`/dune_fall test a|c|b`, `test skip` (one minute), `test reset`, `clean`, `on`, `off`.

Rules: `server/kubejs/server_scripts/dune_fall_engine.js`; game side: `dune_fall.js`;
checks: `node tools/test_fall_engine.js`, `node tools/test_fall.js`.

## The last fight for Rakis (chapter r)

A fourth great battle, apart from the three of Arrakeen: its own switch and command. It opens by itself after the fall of
Arrakeen has opened, once somebody has a colony and the fifth era has begun. Offered only
in a world where Rakis was lost (the choice of era 5); `/dune_rakis test` works anywhere. 22 minutes. The planet is
lost whatever happens, and no mission waits for this battle.

| Time | What happens |
|---|---|
| 5, 7, 9 min | the families of each quarter reach their post: more where the post was supplied or helped |
| 10 to 16 min | a sandworm is hauled in its cradle: holding the centre, a player at the front, a hand at the cradle and escort companies all count |
| 16 to 19 min | a ship lifts from each field still held |
| 20 min | the worm's ship, if the worm is aboard |

If the worm is not aboard, the story says it leaves by another way, and nothing is paid for it. Pay: 20, 60 or 150
solari by what was saved. Orders are those of the other battles (`/dune_fall order`).

- `/dune_rakis` (card), `start`, `join`, `leave`
- operator: `on`, `off`, `test`, `skip`, `clean` (skip and clean never touch a battle of Arrakeen)

Scenery, set one piece a second and taken away with the battle: behind the lines, the sand the worm is hauled from,
ringed by water, with its cradle and haul lines (the worm itself is only particles); three launch aprons to the north,
a transport on each, which is gone when its ship lifts (it stays if the field was lost); the no-ship to the east, gone
with the worm if it is aboard. The transports are our own ship models with nothing to open or take.

The same lot adds decor to the Naraj rescue (`d2_naraj`): rims of thrown earth around the point of the search and a
wounded ward beside the camp, set only in the air and removed with the mission (`dune_x6_decor.js`).

Rules: `dune_rakis_engine.js`; game side: `dune_rakis.js`, `dune_rakis_decor.js` (ships:
`tools/gen_rakis_decor_ships.py`);
checks: `node tools/test_rakis_engine.js`, `node tools/test_rakis.js`,
`node tools/test_rakis_decor.js`.
