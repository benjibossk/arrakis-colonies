# Balance: first pass

Status: calculated, **not measured and not tried in game**. No evening has been played with these numbers.
Section 2.2 of [GAMEPLAY_DESIGN.md](GAMEPLAY_DESIGN.md) gives the targets (issue #148).

`python tools/balance_model.py` reads the prices in the code and prints the tables. `--check` fails when a rule below is broken. `--root DIR` does the same for another checkout.

## Assumptions

Edit them in `ASSUME`, at the top of the script. All of them are estimates.

- Target length: 30 h alone, 20 h for four players.
- Spice per hour, early / mid / late: 150 / 300 / 360 alone, 375 / 750 / 810 for a group of four. An extra player adds half of the first one's yield; the harvester is shared.
- Per hour: 1 city order, 1.5 war orders, 0.5 camp, 1.5 worm rides (Fremen), 0.5 run (smugglers).
- 100 spice sell for 250 solari. A House starts at 15 reputation, 50 is the top rank.

## Rules the model checks

1. The book and the tribute take at most a quarter of the time of a player alone.
2. A quest gives its spice, in blocks or loose, once per team, since the team pays once.
3. A House story takes at most 300 spice net.
4. A contract pays less than its goods cost, and at least half of what a caravan pays (Fremen excepted).
5. Obeying a war order pays at least what the order costs.
6. The loot of the raid for an unpaid tribute is worth less than the tribute.
7. Buying and selling again never brings solari, and a House's own offer is never dearer than the common one.

The price of spice at a caravan follows the war (`WAR_PRICES`, `dune_war_engine.js`): 9, 10 or 11 solari paid for
4 spice, 11, 12 or 14 asked. The tables use the normal price; rules 4, 5 and 7 are checked at the worst one.

## Before and after

| | Before | After | Why |
| --- | --- | --- | --- |
| Spice taken by the main line | 2320 | 1192 | target of section 2.2 |
| Digging for it, alone | 5.7 h, 19 % | 2.9 h, 9 % | |
| Same, with the tribute paid on time | 29 % | 20 % | rule 1 |
| Spice blocks given by a quest | once per player | once per team | four players got back four times what the team paid |
| Loose spice given by a quest, four players, optional quests and one House | 448 (37 % of the main line) | 112 (9 %) | same reason; eight water rings, 12 copper, gave 64 to each player |
| `c07/d_boss`, a night in the open | 16 blocks, 64 solari | 4 blocks, 32 solari | large reward for a box to tick; since then the night is checked by `dune_night.js` |
| Harkonnen story, net | 344 spice | 280 | rule 3 |
| Contract of 64 spice (Atreides, Harkonnen, Corrino) | 16 solari | 96 | a caravan pays 160 |
| Contract, smugglers | 20 solari | 112 | same |
| Contract of 32 spice, Bene Gesserit | 8 solari | 48 | a caravan pays 80 |
| Contract of 8 literjons, Fremen | 24 solari | 8 | materials cost about 10: endless solari |
| War order obeyed / sold | 8 / 24 solari | 24 / 24 | treason always paid better |
| War order 'burn the hidden store' | 72 solari | 72 | rule 5: the Guild to Giedi Prime (40) and back (30) |
| Spice asked by a war order | 24 | 8 | rule 5 |
| Iron asked by a Harkonnen supply order | 16 | 8 | rule 5 |
| Harkonnen caravan iron | 5 spice for 4 | 4 spice for 5 | dearer than the common offer (4 for 4) |
| Loot of an unpaid tribute, 2 / 5 Sardaukar | 54 / 135 spice | 21 / 52 | five men brought more than the tribute of 64 |
| Landsraad, spice sand | placing and breaking it counted | placing takes 1 off | endless progress |
| Landsraad, reward of an absent player | goal of the current week | goal of the week played | wrong reward |

After the pass, solari per hour without selling spice go from 100 (Bene Gesserit) to 151 (smugglers), and the aim of the war takes 27 to 30 h with one sworn player, 14 to 15 h with four. The last act of a House opens at a gauge of 60, after about 15 h with one sworn player and 8 h with four, and winning it reaches the aim.

## Shortcuts closed

The base game rewards farms. What a determined group could have used to skip the story, and what stops it now:

| Shortcut | Limit | Where |
| --- | --- | --- |
| Dark room full of soldiers: +1 to +3 standing and 1 to 5 solari per kill | per player and game day: +10 standing for each faction, 60 solari; losses are not limited | `KILL_CAP`, `dune_factions.js` |
| Arena of Giedi Prime farmed for bets | one bet per game day (20 or 50, paid double); the purse of 40 counts in the 60 solari of fighting money | `ARENA`, `dune_arena.js` |
| Sardaukar Discs sold in bulk | three a game day per player, 30 solari each, outside the cap of fighting money; about 1 Harkonnen soldier in 12 carries one | `LIVERY`, `dune_livery.js` |
| Duel stakes farmed | champions: one bout a game day, 15 staked, 30 paid; between players the pot only moves solari from one to the other | `BOUT`, `dune_challenge.js` |
| Poison contracts repeated | one a game day, 80 solari, fails 30% of the time (-8 standing) | `POISON`, `dune_poison.js` |
| Repeatable contract and tribute delivered in a loop | once per 20 minutes | `DAY`, `tools/build_quests.py` |
| Five team mates claiming five times the solari of one delivery | items of a repeatable quest go to the team once | `reward()`, `tools/build_quests.py` |
| Breeding sietch or hamlet villagers, trading hall | no births, trades with emeralds removed | `dune_immersion.js` |
| Iron golem farm | only golems built by a player appear | `dune_immersion.js` |
| Skill points from one ore, placed and mined again with Silk Touch | ore blocks cannot be placed | `dune_immersion.js` |
| Skill points from kills | 15 kills per chunk and 5 minutes, level 50 at most | `puffish_skills/categories/*/experience.json` |
| Iron from a cobblestone generator, gold from red sand (Create washing) | 2 % of a nugget instead of 12.5 % | `dune_immersion.js` |
| CHOAM shares as a money pump | 10 shares at most, resale 70 of 100, one dividend per dawn and only while online, first one the dawn after buying | `dune_choam.js` |
| Kanly declared again and again for the blood price | 40 solari to declare, 3 days, one blood price of 80 per player and kanly, one kanly per House | `dune_kanly.js` |

Already safe: city orders (one a day), spice sand (does not grow back), caravans (buying and selling loses), loot of
patrols (needs a kill by a player), sleeping (does not move the war, whose clock counts time played). The aim of a House
is a war won, 14 hours of play or more with four players: no farm shortens that clock.

## What to measure during the evening

The time of each quest is kept by FTB Quests: after the evening, run `python tools/evening_report.py <world folder>`
(`--csv` for a spreadsheet). Spice and solari are still written down by hand.

Write down the time, the spice and the solari of each player at the end of each chapter, then change one number at a time.

| Measure | Expected | If not | Number to change |
| --- | --- | --- | --- |
| Spice dug in one hour, chapter 4 | 150 alone, 375 for four | put the real value in `ASSUME['spice']` first | then the amounts of `c045`, `c06`, `c09`, `c10` in `tools/build_quests.py` |
| Hours spent only on digging spice | under 1 in 4 | more: lower the same amounts by a quarter | `tools/build_quests.py` |
| Tributes paid on time | about 3 in 4 | fewer: lower `tribute`; all, with spice to spare: raise it | `dune_houses.js` (`tribute`), `dune_difficulty.js` (`days`) |
| Solari of a player after 2 h | 150 to 300, spent on something | more than 500 unspent: lower the city pay | `pay` in `dune_arrakeen.js` |
| War orders obeyed against sold | mostly obeyed | mostly sold: raise `WAR_PAY` for obeying only | `dune_war_engine.js`, `dune_war.js` |
| Time from 15 to 50 reputation, orders alone | 1 to 2 h | under 40 min: lower `CITY_REP` | `dune_arrakeen.js` |
| Contracts done one after the other | 2 or 3 per hour | in a loop: lower the reputation (+3) or the solari | House chapters in `tools/build_quests.py` |
| Deaths against a Sardaukar squad | under half of the fights | more: remove a man; none: add one | `squad`, `squadMore` in `dune_difficulty.js` |
| Camps met in one hour | 2 to 4 for the server | too few with four players: raise `camp` | `dune_difficulty.js` |
| Small storms in one hour | about 2, of 3 min each | too many: lower the chance `1 / 90`; too long: lower `storm` (it sets the length only) | `dune_storms.js`; `dune_difficulty.js` |
| Deaths by a worm, by thirst | 1 or 2 each per player | more by worms: raise `WORM_REST`; thirst: the first water quest comes too late | `dune_survival.js`, `tools/build_quests.py` |
| Colony raids lost | under a third | more: lower `raidDifficulty` | `server/config/minecolonies-server.toml` |

## Known and left alone

- The Atreides story takes no spice, while the target is 100 to 300 for every House.
- Camps are drawn once for the whole server, whatever the number of players.
- Harkonnen and Corrino can take city orders only in Carthag, Bene Gesserit in all three cities.
- The Fremen contract stays the cheapest reputation in the game.
- Spice sand kept from an earlier week, once placed, lowers the current Landsraad progress.
