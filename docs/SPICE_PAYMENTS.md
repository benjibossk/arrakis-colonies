# Nobody pays in spice

Solari are the only money. Spice is what Arrakis gives: a tribute to the Emperor, a good to sell, an offering, a cargo or a
material. Every place that takes spice from a player is in this page and in `tools/test_spice_payments.js`, which fails when a
new one appears. What takes solari is in [ECONOMY.md](ECONOMY.md).

Base rate: 4 spice for 10 solari, the price of a caravan in a calm market. A price that was in spice is now
`round(spice x 2.5)` solari. A price that already had a solari form keeps that form.

## Spice that stays

| use | where | amount | class |
|---|---|---|---|
| tribute to the Emperor | `dune_imperium.js` | by House and team | tribute |
| the tribute that grows, its debt, the peace of a rebel House (lot `tribute_debt`, open) | `dune_tribute.js` | price of the House times 1 to 3, see docs/GAMEPLAY_DESIGN.md | tribute |
| imperial quota | `dune_quota.js` | by stage | tribute |
| last step of the imperial ladder | `dune_ladder.js` | 256 | tribute |
| gift to a leader | `dune_leaders.js` | 16 | tribute |
| quests of chapter c045 (ornithopter plan, harvester plan) | `tools/build_quests.py` | 64, 128 | tribute |
| the Navigator | `dune_guild.js` | 8 | offering |
| the Navigator on board a heighliner | `dune_heighliner.js` | 8 | offering |
| a shrine | `dune_temple.js` | 4 | offering |
| feast of the Spice Agony | `dune_agony.js` | 16 | offering |
| care of a worm in the dry era | `dune_dry.js` | 12 | material |
| a step of the prophecy of the Missionaria | `dune_missionaria.js` | 2 | material |
| a smuggled shipment | `dune_line.js` | 32 | cargo |
| the bait of a provoked battle | `dune_siege_stake.js` | by size, what is not lost comes back | cargo |
| orders of a city, contracts, orders of the day, village needs, House quests | their own lists | as written | delivery |
| recipes and spice fuel | recipes | as written | material |
| sale to a caravan | `dune_factions.js` | 4 spice for 9, 10 or 11 solari | sale |
| sale to the CHOAM factor | `choam_factor.npc.snbt` | 4 spice for 8 solari | sale |

Waiting for a decision: the plan of the Guild ship (`dune:schematic_guild`) still asks 64 solari and 11 spice blocks. At the
base rate this is about 311 solari, more than the two cells of a trade can hold (128). Its price is part of the work on the
first ship. The shuttle no longer depends on it: its own plan is paid in solari only, in several payments (`docs/BALANCE.md`).

## What was paid in spice and is paid in solari

| what | before (spice) | now (solari) |
|---|---|---|
| passages | solari or spice | solari, same price as before |
| votes of the acts | solari or spice | 96, 144, 192, 240, 288: same price as before |
| goods of the caravans, 65 lines | 2 to 48 | 5 to 120, never more than 128 with an embargo |
| contract of the Guild in the exodus | 120 solari, and 32 spice that grew with the group | 200 solari for any group |
| talent of the negotiator | 1 spice less from 4 | 2.5 solari less from 10 |
| worm tooth | 48 | 120 |

The other lines (camps, schools, sietch, Tleilaxu, water seller, crysknife, desert clothes) follow the same rule.
The script of each one holds its price.

## Worlds already begun

- An old button that paid in spice still answers, with one line: nobody takes spice any more.
- A merchant who was already there turns its old offers into solari when its window opens (`offersToSolari`).
- The contract of the exodus counts the spice already handed in at the base rate (`exodusCoin`).
- A player without a coin is never stuck off Arrakis: the emergency return is free as soon as the passage cannot be paid.
