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
8. The town never makes soldiers or solari out of the war: at best two healed soldiers for three lost, and their care is paid.
9. The quota of the fourth era takes at most 300 spice net, pays less than the caravans, keeps at most a fifth of a profit, and is neutral in every other era.
10. The Exodus of the fifth era pays each work once, 500 solari at most in all; the Guild contract costs more than its plan pays, and the spice of the tanks sells for less than one plan, even at the best price of the war.
11. The New Desert of the sixth era pays each work once, 480 solari at most in all. Four worms, the most it holds, give no more spice in a day than the care of one costs, and a worm sells for no more than one plan pays, one time in ten days of the world at most.

The price of spice at a caravan follows the war (`WAR_PRICES`, `dune_war_engine.js`): 9, 10 or 11 solari paid for
4 spice, 11, 12 or 14 asked. The other goods of a caravan are priced in solari (`docs/SPICE_PAYMENTS.md`) and do not follow it. The tables use the normal price; rules 4, 5 and 7 are checked at the worst one.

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
| Harkonnen caravan iron | 5 spice for 4 | 4 spice for 5 (10 solari since 2027-01-02) | dearer than the common offer (4 for 4) |
| Loot of an unpaid tribute, 2 / 5 Sardaukar | 54 / 135 spice | 21 / 52 | five men brought more than the tribute of 64 |
| Landsraad, spice sand | placing and breaking it counted | placing takes 1 off | endless progress |
| Landsraad, reward of an absent player | goal of the current week | goal of the week played | wrong reward |

After the pass, solari per hour without selling spice go from 100 (Bene Gesserit) to 151 (smugglers), and the aim of the war takes 27 to 30 h with one sworn player, 14 to 15 h with four. The last act of a House opens at a gauge of 60, after about 15 h with one sworn player and 8 h with four, and winning it reaches the aim. Since the paths of the Houses (`HOUSE_PATHS.md`) it also asks for three acts of town, force and machines, and the aim ends with one thing more for each House: these times are the gauge alone, a floor.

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
| Skill points from kills | 15 kills per chunk and 5 minutes, level 25 at most | `tools/build_common_skills.py` |
| Common skill tree | 50 points of skills, 25 to earn for about 12,800 experience; other deeds have a limit per game day | `tools/build_common_skills.py`, `COMMON_XP` in `dune_common_skills.js` |
| Iron from a cobblestone generator, gold from red sand (Create washing) | 2 % of a nugget instead of 12.5 % | `dune_immersion.js` |
| CHOAM shares as a money pump | 10 shares at most, resale 70 of 100, one dividend per dawn and only while online, first one the dawn after buying | `dune_choam.js` |
| One route of trade sold without end | each crate lowers the price by 8 %, down to 35 %; even a won bargain then pays less than the crate cost | `TRADE_RULE`, `dune_trade_engine.js` |
| One player keeping the only champion fight | whoever was refused during a fight is first in line for one minute | `CHAMP.turn`, `dune_champions_engine.js` |
| Kanly declared again and again for the blood price | 40 solari to declare, 3 days, one blood price of 80 per player and kanly, one kanly per House | `dune_kanly.js` |

Already safe: city orders (one a day), spice sand (does not grow back), caravans (buying and selling loses), loot of
patrols (needs a kill by a player), sleeping (does not move the war, whose clock counts time played). The aim of a House
is a war won, 14 hours of play or more with four players: no farm shortens that clock.

## Side roads: plans, champions, trade, factory orders

Upper limits for one player, computed from the rules by the tests. **Estimated, not measured**: nobody has played them.
A game day is 20 minutes. For comparison, spice alone in the middle of the game is assumed to bring 300 an hour, about 750 solari.

| Source | Most it can bring | How it is known |
| --- | --- | --- |
| Trade, both fares paid for each load | 198 solari a day on the four routes, bargain won every day | `tools/test_trade.js` |
| Trade, crates stored in advance | 148 a day at one counter without moving; 279 a day on a round of the four counters, a fare for each | same test, limits 155 and 400 |
| Trade, no fare at all | 453 a day on the four routes: a ceiling only, since every traveller pays his own seat | same test, limit 460 |
| Trade contracts | 148 a day, taken back from later trade profits: with the counter, no more than the counter alone | `tools/test_contracts.js` |
| Factory orders | 392 every 5 days, so 78 a day; the materials cost more when bought at the caravans | `tools/test_orders.js` |
| War goods | half of the supply pay again at most: 38 more solari for a front alone, 192 for eight players | `tools/test_wargoods.js` |
| Champions | 120 each, six every 5 days: 144 a day; 216 when every plan is known (60 instead of the fragment) | by hand, from `dune_champions.js` |
| Front operations | the pay of an attack for hold, harvest and evacuate, 70 % for an ambush, 60 % for a sabotage; one operation at a time | `SIX_WORTH` in `dune_sixfronts_engine.js` |
| Plan fragments | cost 120 each from a leader, one every 3 days | `dune_plans_engine.js` |

A real bargain is won 30 to 80 % of the time, so trade brings less than this. The round of the four counters equals
digging spice (about 840 an hour against 750), but only with luck every day and four voyages every 20 minutes: accepted.
If trade turns out to be the best income of the evening, lower `pay` in `dune_trade_engine.js` before anything else.

## Resources by land

The point is to give a reason to trade between regions and between planets. Extraction is Create: Rock & Stone
(deposits under the ground, emptied by a Create miner); the pack only says which land gets what. Data:
`worldgen/structure/deposit_*`, `tags/worldgen/biome/has_deposit/*`, `create_rns/deposit_spec/*` (written by
`tools/resources_deposits.py`), `worldgen/placed_feature/ores/*`. Test: `tools/test_resources.js`.
**Only land nobody has visited yet changes.** Chunks already generated keep their old ores and get no deposit.

| Land | Gets |
|---|---|
| Shield Wall | iron deposits |
| Erg | copper deposits |
| Salt flats | redstone and lapis deposits |
| Deep desert | zinc deposits |
| Polar cap | coal deposits |
| Every region of Arrakis | a few ordinary veins of coal, iron, copper, gold (deep), redstone, lapis; zinc and plasteel as before |
| Caladan | rice, wine, fruit, fish (goods of Caladan, as before) |
| Giedi Prime | diamond veins (only world with them in the ground) |
| Salusa Secundus | shigawire (as before) |
| Kaitain | gold deposits (gold veins left the other House worlds) |
| Wallach IX | amethyst geodes |

From the books and the wiki: pundi rice and wine of Caladan, shigawire of Salusa Secundus, the rocky Shield Wall,
industrial Giedi Prime. Our own invention: which mineral lies under which region of Arrakis, the diamonds of Giedi
Prime, the gold of Kaitain, the crystals of Wallach IX.

Money: no new loop. Every place that pays for a metal or coal is already capped by the day (city contracts), by five
days (factory orders) or by the trade rules; none of the new goods has a new buyer.

Left to decide: the mod's deposits never empty (`infiniteDeposits`, its default, kept); its resonance catalysts can
give a few diamonds, emeralds and amethyst from any deposit (late game).

The drill reaches 24 blocks (`miningDepth`, the mod says 10): gold lies under 16 to 17 blocks at Kaitain.

Without resonators the mod gives only cobblestone on zinc, gold and redstone, and had no recipe at all for lapis (a drill
there brought nothing). `dune_resources.js` adds a small share: 10 % of a zinc nugget, a gold nugget or a small pile of
redstone, 2 % of a lapis lazuli per block dug. With two or four resonators the numbers are those of the mod.

## What to measure during the evening

The time of each quest is kept by FTB Quests: after the evening, run `python tools/evening_report.py <world folder>`
(`--csv` for a spreadsheet). Spice and solari are still written down by hand.

Write down the time, the spice and the solari of each player at the end of each chapter, then change one number at a time.

| Measure | Expected | If not | Number to change |
| --- | --- | --- | --- |
| Spice dug in one hour, chapter 4 | 150 alone, 375 for four | put the real value in `ASSUME['spice']` first | then the amounts of `c045`, `c06`, `c09`, `c10` in `tools/build_quests.py` |
| Hours spent only on digging spice | under 1 in 4 | more: lower the same amounts by a quarter | `tools/build_quests.py` |
| Tribute of a town, lot `tribute_debt`, for a House that owes 64 | 80 with 25 citizens and a hall of level 2, 128 at most: 22 % and 30 % of the time of a player alone, book included | digging feels like a job: lower `most` | `TBT`, `dune_tribute_engine.js` |
| Tributes paid on time | about 3 in 4 | fewer: lower `tribute`; all, with spice to spare: raise it | `dune_houses.js` (`tribute`), `dune_difficulty.js` (`days`) |
| Solari of a player after 2 h | 150 to 300, spent on something | more than 500 unspent: lower the city pay | `pay` in `dune_arrakeen.js` |
| War orders obeyed against sold | mostly obeyed | mostly sold: raise `WAR_PAY` for obeying only | `dune_war_engine.js`, `dune_war.js` |
| Time from 15 to 50 reputation, orders alone | 1 to 2 h | under 40 min: lower `CITY_REP` | `dune_arrakeen.js` |
| Contracts done one after the other | 2 or 3 per hour | in a loop: lower the reputation (+3) or the solari | House chapters in `tools/build_quests.py` |
| Deaths against a Sardaukar squad | under half of the fights | more: remove a man; none: add one | `squad`, `squadMore` in `dune_difficulty.js` |
| Solari from trade in one hour | under 400 | more: lower `pay` by a tenth | `TRADE`, `dune_trade_engine.js` |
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

## The quest pot

Money of the quest book is one pot for the team, not a full reward for each member (owner, 2027-01-01).

- Pot = base x (1 + 25 % for each friend more). Ten solari: 10 alone, 20 among five (4 each).
- Share = base x (team size + 3) / (4 x team size), **rounded up**. A player alone gets exactly the base; a team never gets less than the pot and at most one solari per member less one above it (ten among two: 7 each).
- A quest each member claims: each claim pays that member's share. A friend who is away finds the quest in their book and claims their share later.
- A contract (repeatable) is claimed once for the team: every share goes out at once. The share of a member who is away is kept in the world and handed over at their next login.
- Items stay as before: useful items for each member, and one per team for contracts and spice.
- The team counts as it is at the time of the claim. A player who claims alone and then invites friends has had the full base already, and the friends can still claim their shares.
- Worlds already running: rewards claimed stay claimed, nothing is paid again; rewards not yet claimed pay a share.
- Money given by scripts (missions, errands, duty of the port) is not part of the pot.

Code: `server/kubejs/server_scripts/dune_pot.js`, test `tools/test_pot.js`.

The size is not frozen when a quest is completed: KubeJS has no completion event without the FTB XMod Compat mod,
which the pack does not carry, and a second auto-claimed reward on every quest was judged not worth it.

## Caravans (Chronicle Caravans)

Wares and prices: `config/dune-caravans.json`; rules checked by `tools/test_caravans.js`; see `docs/CARAVANS.md`.
A player buys at x0.49 of the price at best and sells at x2.35 at best, with every skill and the best market. Even then,
no caravan ware can be sold at a profit to a House, and goods of Caladan stay cheaper on Caladan. The wants of one visit
bring 54 solari before bonuses at most: less than one contract of 64 spice.

## Big purchases and the ledger

`python tools/balance_model.py` ends with "hours of play to afford a big item": one player and four, and the
price that would put each item at its hour. It is calculated from the `ASSUME` values, not measured. Today
every big item is paid for in under 3 hours of income: what holds it back is reputation and quests, not
its price. Prices above 2,304 solari do not fit in one inventory, and a merchant offer takes 128 coins at
most, so a much higher price needs another way to pay first.

The shuttle is the first item above that limit, and the first one paid in several payments
(`dune_shuttle_engine.js`, `dune_shuttle.js`). Its plan, `dune:schematic_shuttle`, opens the kit of the
shuttle and no other ship. The chief of the smugglers sells it from reputation 25:

| Players in the team | 1 | 2 | 3 | 4 and more |
| --- | --- | --- | --- | --- |
| Price in solari | 700 | 1,033 | 1,367 | 1,700 |
| Hours to afford it, half of the income set aside | 5.6 | not computed | not computed | 5.4 |

- The price is fixed by the first payment (50 solari at least). Somebody who joins or leaves later does not change it.
  So a player who starts alone and then forms a team still pays 700.
- Until the last payment, each person can take back all they paid, also after leaving the team.
- The plan goes once to the person who makes the last payment. One kit and one paper make a copy of the plan.
- The Guild plan keeps its price and its use, and it still builds the shuttle.
- The ledger books `smugglers.shuttle` for a payment and `back.smugglers.shuttle` for money taken back.

The real numbers come from the ledger (`docs/ECONOMY.md`, `/dune_ledger`): active hours of each player and
the hour each big item was first bought.
