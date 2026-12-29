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
