# The path of each House

Decided by the owner: nobody wins alone. Every House needs a colony, a force and machines, and has an ending of its own.
Numbers live in `server/kubejs/server_scripts/dune_paths_engine.js`, the quests in `tools/build_quests.py` (`path`), the test in `tools/test_house_paths.js`.

## 1. The rule

- Three acts a House, three steps an act: a **town**, a **force**, **machines**. An act opens when the three steps of the one before are done.
- The game reads everything; there is no box to tick. Town, guards and happiness come from MineColonies, squads from the barracks, operations from the front, runs and sisters from their own systems, machines from the blocks that turn.
- One colony must meet a step by itself: two half towns are not added together. Every colony of the FTB team counts, and so do the squads, operations, runs and sisters of each member.
- Machines turn at 8 rpm or more, all at once, inside the colony, with a player within two chunks, for three looks (about half a minute). The step is then kept for the whole team, friends who join later included.
- The three acts open the **last act** of the House. After it and the triumph of the House in the war, the ending asks for one more thing, different for each House.
- The House officer says what is missing when a player talks to them, and so does the counsellor (Z key) when nothing more urgent waits. No command.

Town, everywhere: act I town hall 2 and 8 citizens; act II 3 and 16; act III 4 and 24. The third building changes with the House.

Before act I, a player who swears now also earns the right to found the first colony, by a mission of their House:
see `docs/FOUNDING_RIGHT.md`.

## 2. The Houses

| House | Act | Town | Force | Machines (Create) |
| --- | --- | --- | --- | --- |
| **Fremen**, the green dream | I | Farm 1 | 2 guards | 2 mechanical pumps: water rises |
| | II | Farm 3 | 5 guards, barracks 1, 1 squad | 2 fans, 1 mechanical bearing: wind in the caves |
| | III | Plantation 1 | 9 guards, 3 squads, 2 operations | hose pulley, 4 pumps: the basins fill |
| **Atreides**, a just rule | I | Restaurant 2 | 2 guards | millstone, fan: bread |
| | II | Hospital 1 | 5 guards, barracks 1, 1 squad | 2 saws, 1 press: workshops |
| | III | School 1 | 9 guards, 3 squads, 2 operations | 9 crafters, 1 arm: the ornithopter line |
| **Harkonnen**, output and fear | I | Mine 1 | 2 guards | 2 presses |
| | II | Smeltery 1 | 6 guards, barracks 1, 1 squad | 2 crushing wheels, 2 drills |
| | III | Blacksmith 2 | 10 guards, 3 squads, 2 operations | 4 crushing wheels, 2 cannon mounts: old artillery |
| **Corrino**, the throne | I | Residence 2 | 2 guards | press, deployer: the mint |
| | II | University 1 | 5 guards, barracks 1, 2 squads | 2 presses, 2 mixers |
| | III | Residence 4 | 9 guards, barracks 2, 4 squads, 2 operations | 9 crafters, 3 deployers |
| **Smugglers**, a hideout and a crew | I | Warehouse 1 | 2 guards or couriers | mixer: cut spice |
| | II | Tavern 2 | crew of 5, 2 contraband runs | 2 weighted ejectors, 1 fan: launching ramps |
| | III | Warehouse 3 | crew of 9, barracks 1, 2 squads, 1 operation, 4 runs | elevator pulley, a train at a station |
| **Bene Gesserit**, a school and sisters | I | University 1 | 2 guards, teachers or students | millstone, mixer |
| | II | Library 1 | 5 of them, 1 sister order carried out | 2 deployers, 1 fan |
| | III | School 2 | 9 of them, barracks 1, 2 squads, 3 sister orders | cuckoo clock, 2 mixers, 4 deployers |

Smugglers count couriers in their force, the Sisterhood its teachers and students: neither needs an army in act II.

## 3. The endings

| House | Its ending, after the last act and the triumph |
| --- | --- |
| Fremen | *Water for Arrakis*: 4 citizens who work the land |
| Atreides | *The Name Restored*: happiness 6 and reputation 25 with the Fremen |
| Harkonnen | *A Harkonnen on the Throne*: 12 guards and barracks 2 |
| Corrino | *The Throne Unchallenged*: 2 Houses that trust you |
| Smugglers | *Everyone Buys From Us*: 3 couriers, and two enemy Houses that both trust you |
| Bene Gesserit | *The Hand Behind Every Throne*: a sister at 3 courts |

The last page of the pack (`c10/chronicle`) asks for one House ending, whichever it is.

## 4. Alone or with friends

A lone player can do all of it: the citizens, guards and squads are the force. Without a colony the last act stays shut. If an operator closes the front (`dune_front_off`), operations are not asked for.

## 5. Games already begun

- No quest, task or id was removed. The three quests every House shared keep their ids: `war_first` and `war_trusted` keep their conditions and get a title for each House; `war_aim` becomes the ending.
- What is won stays won. A player already called to the last act, or who won it, or who triumphed, keeps the way open and does not need the path.
- Any other player meets the new steps; what their colony already has is recognised by itself, about one act every ten seconds, machines apart.

## 6. Against the speedrun

Real conditions, no waiting and no pile to collect: a town that grows, soldiers to house, operations to win, and the reputation and war gauge that were already asked. The nine steps give no point in the House skill tree and do not move the war gauge.

**Time, an estimate that nobody has played:** act I 4 to 7 hours, act II 7 to 12, act III 10 to 18, so 21 to 37 active hours for a lone player, and perhaps 10 to 18 each for four friends. Part of it is colony time already counted in `HOURS.md`: do not add the two.
