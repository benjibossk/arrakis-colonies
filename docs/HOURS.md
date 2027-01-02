# Hours of play: a recount from the code

State counted: commit `b0a01dba`, 28 December 2026, with every lot built so far, those not published yet included. It replaces the count of 26 December (commit `5cfd7e6f`) and the sums added to it.
Target of the owner: at least 200 active hours for each kind of player, no upper limit. Never by waiting, distance, health points or the same act again.

## 1. The answer first

| Active hours, first game, low / probable | Builder | Explorer, trader | Fighter | Colony |
| --- | --- | --- | --- | --- |
| Published before, one player alone | 54 / 144 | 43 / 114 | 41 / 115 | 47 / 136 |
| **Now, alone, what a server offers by default** | **53 / 143** | **43 / 115** | **40 / 114** | **46 / 134** |
| **Now, alone, once an operator has opened the closed lots** | **65 / 167** | **50 / 130** | **45 / 125** | **53 / 148** |
| Published before, each player of a group of four (guess) | 32 / 91 | 27 / 77 | 28 / 82 | 30 / 91 |
| Now, group of four, by default (guess) | 43 / 116 | 37 / 100 | 36 / 102 | 39 / 112 |
| Now, group of four, everything opened (guess) | 51 / 133 | 43 / 112 | 41 / 112 | 44 / 123 |
| Missing to 200, alone, everything opened, probable | 33 | 70 | 75 | 52 |

- **Nobody is at 200 hours.** In the probable reading, everything opened, the four profiles are at 63 to 84 % of it; in the low reading, at 23 to 33 %.
- **All of this is calculated. No real player was ever timed.** Low is a player who knows the way and has the goods. Probable is a first game without a guide. Read an order of size, not a promise.
- The default row did not grow. The new missions and small systems are in it, but the figure published before was already a sum of forecasts; the recount took back what was counted too high.
- The group of four row grew mostly because the row before was never brought up to date with the later missions, which are played together and so stay whole.
- **11 to 24 probable hours a profile are built and closed** (section 3). They cost no more writing, only a test and a command.

## 2. How it was counted

**Marks.** M: measured in the game. C: calculated from the code or the data, with the rates below. G: guessed.
Even a line marked C depends on guessed rates: the counts are sure, the minutes are not.

**Kinds.** V: varied, each time is a different thing. H: half, the same act on another place, foe or good. I: identical.

**What is measured, calculated, guessed**

- Measured in play: one step, the escort of the wounded, 3 min 11 s for 12 min announced, by a bot that walks straight on. Some battles were timed under a script (section 3); a script is not a player.
- Calculated: missions, council, colony blocks, quests, fronts, raids, battles, lands, field orders, cases, bouts of blades.
- Taken from the pages of each lot, not counted again step by step: the works of eras 5 and 6, the six aims, contracts, digs, Junction, the town behind the front. Their battle lengths come from simulations.
- Guessed: every rate marked G, own base, vehicles, schools, the time of a production line or of a drawn building, the council votes of the six eras, how many times a player plays the same aim, the whole line of the group of four.

**What is not counted**

- Waiting: war days, builders at work, gates between chapters, retry delays, nights waited for.
- What excludes itself. 128 missions exist, one campaign plays 124. One way of each mission, one plan of the exodus, one path through each council matter.
- Paid runs only: what can be done again without pay is counted nowhere.
- A new cycle or another House (section 8). War goods in each aim. Digging the spice of the era 4 counts, and skill trees: 0 hours.

**What could have been counted twice, and was not**

- Colony, vehicles and great works have their own lines, so their quests are left out. A council work that raises a building counts only the order: its blocks are in the colony line.
- The missions of the lots are in one line. The sums of each lot in `LIVING_STORY.md` are not added to it.
- The eight lands replace fronts and use the same battles: only 46 % of their time is kept.
- The Ixian machines, the industries and the homeland goods are production lines after many others. A builder would design about 26 of them in one game, so the later ones count 0.5 / 1.25 h and not 0.5 / 1.75 h, and the pages of those lots are cut.
- The drawn cases have six moves for twelve cases: the second case on the same move counts half. The same rule holds for the second field of the deep sand.
- The house shield, the sietch rooms and the other things from the wiki count their own acts only, not the building around them.

**Rates (low / probable)**

| Act | Rate | Basis |
| --- | --- | --- |
| Get the goods of an item quest | 3 / 8 min | G |
| Dig spice by hand | 360 / 150 an hour | C, `tools/balance_model.py` |
| Kill one foe | 0.2 / 0.5 min | G |
| Trip of a quest | 3 / 8 min | G |
| Make and carry blocks for the colony | 5000 / 3000 an hour | G |
| Place and follow one building order | 3 / 5 min | G |
| Design one production line | 0.5 / 1.75 h | G |
| Walk in a mission | 5 / 3.5 blocks a second | G |
| Escort somebody | 2 blocks a second | M |
| Beat one guard of a mission | 9 / 20 s | G |
| Bring 16 items | 15 / 60 s | G |
| Go to another planet | 60 / 150 s | G |
| Find a cache; use a block; talk | 10 / 25 s; 2 / 5 s; 20 / 60 s | G |
| Hold a place | its real seconds | C |

**Formulas**

- Quests = sum over the quests one player sees (about 94 to 99 of 186) of items, kills, trips, spice and reading.
- Mission = sum of its steps: distance / speed + guards x time + goods x time + seconds to hold + talks.
- Front = (supplies + attack) x number of fronts the profile plays. Battle = supplies + phases, 45 min at most.
- Council = mean of all the paths of each of the 30 matters, at the rates above, not at the minutes written in the cards. The three other profiles play a quarter of them.
- Raid = 6 / 13 min. The fighter plays the eight aims and places, the others two.
- War goods = 11 new lines at 0.5 / 1.25 h. The usual line is 0.5 / 1.75 h, but several of these need only two or three machines.
- Colony = blocks / rate + orders x time + care.
  - Low: 20 building families at level 2, 22,500 blocks, 40 orders, 1 h of care.
  - Probable: 35 families at level 3, 44,000 blocks, 105 orders, 4 h of care.
- Production = number of different lines x time of one line.
- A thing done again: whole the first time, then a half, a quarter, nothing.
- Planned minutes of a lot that no one played: 46 % in the probable reading, the best share section 5 found for a system of rules, and 36 % of that in the low one. Drawn buildings, machines and crossings keep a quarter and a half of the plan, as on their own pages.

## 3. Every source, today

Hours, low / probable, one player alone. The lines are added before rounding.

| Source | Kind | Basis | Builder | Explorer | Fighter | Colony |
| --- | --- | --- | --- | --- | --- | --- |
| **Counted before, missions counted again** |  |  |  |  |  |  |
| Quests: common book | V | C+G | 6.0 / 15.0 | 6.0 / 15.0 | 6.0 / 15.0 | 6.0 / 15.0 |
| Quests: House chapter (mean of six) | V | C+G | 1.5 / 3.7 | 1.5 / 3.7 | 1.5 / 3.7 | 1.5 / 3.7 |
| Joint missions, 124, one way each | V | C | 14.8 / 35.1 | 14.8 / 35.1 | 14.8 / 35.1 | 14.8 / 35.1 |
| Own base, water, suit, first deaths | V | G | 1.0 / 4.0 | 1.0 / 4.0 | 1.0 / 4.0 | 1.0 / 4.0 |
| Eras: councils and hinges of six eras, last act | V | C+G | 1.0 / 3.0 | 1.0 / 3.0 | 1.0 / 3.0 | 1.0 / 3.0 |
| Front operations | H | C | 0.4 / 2.1 | 0.4 / 2.1 | 0.8 / 4.2 | 0.6 / 3.3 |
| Great battles, two, with supplies | V | C | 1.4 / 4.0 | 1.4 / 4.0 | 1.4 / 5.5 | 1.4 / 4.0 |
| Enfeil | V | C | 0.2 / 0.8 | 0.2 / 0.8 | 0.2 / 1.5 | 0.2 / 0.8 |
| Convoys and outposts | H | C | 0.2 / 0.8 | 0.2 / 1.0 | 0.3 / 1.5 | 0.3 / 1.5 |
| Champions, Warden, duels, arena | V | C+G | 0.2 / 0.8 | 0.2 / 0.8 | 0.6 / 3.0 | 0.2 / 0.8 |
| Camps, harvest patrols, kanly, jihad | H | G | 0.2 / 0.8 | 0.4 / 1.5 | 0.8 / 4.0 | 0.2 / 0.8 |
| Production lines | V | C+G | 4.0 / 14.0 | 0.5 / 3.0 | 0.5 / 3.0 | 1.0 / 4.5 |
| Factory orders, delivery | I | C | 0.2 / 1.0 | 0.0 / 0.2 | 0.0 / 0.2 | 0.1 / 0.5 |
| Vehicles, ships, first rocket | V | G | 1.5 / 7.0 | 0.6 / 3.0 | 0.5 / 2.5 | 0.5 / 2.0 |
| Rare plans, 24 fragments | H | C | 0.4 / 1.2 | 1.2 / 3.2 | 0.2 / 0.8 | 0.2 / 0.8 |
| Trade and smuggling runs | I | C | 0.1 / 0.5 | 0.4 / 1.8 | 0.1 / 0.4 | 0.2 / 0.8 |
| Worlds and 32 kinds of places | V | C+G | 0.5 / 1.5 | 1.1 / 3.7 | 0.5 / 1.5 | 0.5 / 1.5 |
| Schools, agony, ghola, shares, banquet | V | G | 0.4 / 1.5 | 0.4 / 1.5 | 0.4 / 1.5 | 0.4 / 1.5 |
| Colony | H | C+G | 2.0 / 3.8 | 2.0 / 3.8 | 2.0 / 3.8 | 7.5 / 27.4 |
| Addition: factory tender | H | C | 0.2 / 1.1 | 0.0 / 0.4 | 0.0 / 0.4 | 0.0 / 0.4 |
| Six aims of a front, the five new ones | H | C+G | 1.0 / 2.4 | 0.9 / 2.2 | 1.9 / 4.6 | 0.4 / 1.2 |
| War goods, 11 new lines | V | C+G | 5.5 / 13.8 | 0.0 / 0.0 | 0.0 / 0.0 | 0.0 / 0.0 |
| Contracts under a rule, 28 jobs | H | C+G | 0.0 / 0.4 | 1.3 / 3.5 | 0.2 / 0.8 | 0.0 / 0.4 |
| Town behind the front | H | C | 0.0 / 0.1 | 0.0 / 0.1 | 0.3 / 0.6 | 0.3 / 0.6 |
| Digs | H | C+G | 0.1 / 0.4 | 0.5 / 2.0 | 0.1 / 0.4 | 0.1 / 0.4 |
| Raids, eight aims and places | H | C | 0.2 / 0.4 | 0.2 / 0.4 | 0.8 / 1.7 | 0.2 / 0.4 |
| Council of the town, 30 matters | V | C | 0.3 / 0.8 | 0.3 / 0.8 | 0.3 / 0.8 | 1.4 / 3.4 |
| Era 5: works of the exodus | V | C+G | 1.3 / 4.0 | 0.3 / 0.8 | 0.2 / 0.6 | 0.4 / 1.1 |
| Era 6: works of the new desert | V | C+G | 0.9 / 2.6 | 0.3 / 0.8 | 0.3 / 0.7 | 0.5 / 0.9 |
| Era 6: four worms, their questions | V | C+G | 0.4 / 1.0 | 0.4 / 1.0 | 0.4 / 1.0 | 0.4 / 1.0 |
| Battle of Junction, with supplies | V | C | 0.7 / 2.0 | 0.7 / 2.0 | 0.7 / 2.0 | 0.7 / 2.0 |
| Sum of this part |  |  | **46.6 / 129.5** | **38.2 / 105.2** | **37.8 / 107.8** | **42.0 / 122.8** |
| **Built since, open** |  |  |  |  |  |  |
| Quarters, five plans of the town | V | C+G | 0.2 / 0.9 | 0.2 / 0.9 | 0.2 / 0.9 | 0.9 / 3.8 |
| Commissions, 14 briefs | V | G | 2.5 / 5.0 | 0.5 / 0.9 | 0.2 / 0.5 | 1.8 / 3.7 |
| Trials of flying machines, 10 | V | G | 2.4 / 4.7 | 0.6 / 1.3 | 0.2 / 0.4 | 0.3 / 0.5 |
| Crossings with one pack, 9 | H | C+G | 0.2 / 0.4 | 0.9 / 1.7 | 0.6 / 1.2 | 0.3 / 0.6 |
| Messages of the bats, 16 | H | C+G | 0.1 / 0.3 | 0.7 / 1.4 | 0.1 / 0.3 | 0.1 / 0.3 |
| Reading the deep sand, 5 kinds twice | H | G | 0.0 / 0.1 | 0.5 / 0.9 | 0.0 / 0.1 | 0.0 / 0.1 |
| Forts drawn by players, 4 | V | G | 0.4 / 0.8 | 0.1 / 0.1 | 0.1 / 0.3 | 0.1 / 0.1 |
| Beasts tracked and trapped, 7 | V | C | 0.0 / 0.1 | 0.2 / 0.4 | 0.2 / 0.4 | 0.0 / 0.1 |
| Things from the wiki (shield, sietch rooms, kulon, tools) | V | G | 0.5 / 1.5 | 0.7 / 1.9 | 0.4 / 1.2 | 0.7 / 2.0 |
| Named company of the player | H | G | 0.0 / 0.1 | 0.0 / 0.2 | 0.1 / 0.5 | 0.1 / 0.5 |
| Guild charter, six voyages | H | C | 0.0 / 0.0 | 0.1 / 0.2 | 0.0 / 0.0 | 0.0 / 0.0 |
| Sum of this part |  |  | **6.3 / 13.9** | **4.5 / 9.9** | **2.1 / 5.8** | **4.3 / 11.7** |
| **Built since, closed until an operator opens it** |  |  |  |  |  |  |
| Eight lands, each its rule | V | C | 0.3 / 0.8 | 0.3 / 0.8 | 0.5 / 1.3 | 0.3 / 0.8 |
| Field orders, 12 complications | H | C | 0.2 / 0.5 | 0.4 / 1.1 | 0.4 / 1.1 | 0.2 / 0.6 |
| Strongpoint, six doctrines and the last siege | V | C+G | 1.2 / 2.3 | 0.3 / 0.7 | 0.8 / 1.5 | 0.3 / 0.7 |
| Drawn cases, 12 and 4 hunts | H | C+G | 0.5 / 0.9 | 1.8 / 3.5 | 0.9 / 1.9 | 1.8 / 3.5 |
| Night of betrayal | V | G | 0.1 / 0.3 | 0.1 / 0.3 | 0.1 / 0.3 | 0.1 / 0.3 |
| Ladder of blades, 15 bouts | V | C | 0.0 / 0.2 | 0.0 / 0.2 | 0.7 / 1.2 | 0.0 / 0.2 |
| Trial of Salusa, 8 paid runs | H | C | 0.1 / 0.2 | 0.3 / 0.6 | 0.7 / 1.3 | 0.1 / 0.2 |
| Network of Kynes, 8 stations | H | G | 0.3 / 0.6 | 2.0 / 3.0 | 0.3 / 0.5 | 0.5 / 1.0 |
| Ixian machines under inspection | V | C+G | 2.0 / 3.0 | 0.5 / 0.9 | 0.3 / 0.5 | 0.5 / 0.9 |
| Three new industries, 5 lines | V | C+G | 2.5 / 6.3 | 0.2 / 0.5 | 0.0 / 0.1 | 0.2 / 0.5 |
| Goods of the homeland | V | C+G | 1.1 / 2.9 | 0.2 / 0.5 | 0.0 / 0.1 | 0.3 / 0.8 |
| Giedi Prime made again, 5 districts | V | G | 3.5 / 6.0 | 1.4 / 2.4 | 0.7 / 1.2 | 2.1 / 3.6 |
| Sum of this part |  |  | **11.8 / 24.0** | **7.5 / 14.5** | **5.4 / 11.0** | **6.4 / 13.1** |
| **Total, open by default** |  |  | **53 / 143** | **43 / 115** | **40 / 114** | **46 / 134** |
| **Total, everything opened** |  |  | **65 / 167** | **50 / 130** | **45 / 125** | **53 / 148** |
| of which varied / half / identical (everything opened, probable) |  |  | 149 / 17 / 2 | 95 / 33 / 2 | 94 / 30 / 1 | 102 / 44 / 1 |

**What opens by itself, and what still waits for a trial**

One register, `dune_lots_engine.js`, says for each lot when it opens (oath, colony, first journey, missions, era). No operator is needed. An operator sees the list with `/dune_lots`, and opens or closes one lot or a whole wave with `/dune_lots open|close|auto <lot|wave|all>`; that choice is kept after a restart.

| Wave | Lots, closed until their trial in game is passed |
| --- | --- |
| 1 | Villages, sietch farm, line of the rocks, supply |
| 2 | Great works, buried rig, smugglers' base, scarab, spice run |
| 3 | Ranks, ladder of blades, lost sietch, strongpoint and last siege, trial of Salusa |
| 4 | Three new industries, goods of the homeland, network of Kynes, Ixian machines, Giedi Prime made again |
| 5 | The great desert, its last evening, the end on Rakis |

The two totals above were counted before this: "open by default" now also holds the field orders, the drawn cases, the night of betrayal and the shield breakers.

**What has been seen in the game.** By testers with commands, one or two accounts. It shows that the thing works, never how long it lasts.

- Lands: battles of Habbanya under a script, 283 to 318 s and 629 s when won, 606 to 945 s when lost; Imperial Basin won in 4 min 45. The places of Tabr, Carthag and the polar cap were built and seen on 28 December, won by command or lost. No land was won by hand from start to end.
- Field orders: one, by hand, to the end, two players, 28 December.
- Strongpoint: the first two doctrines. The others ran only outside the game.
- Guild charter: two voyages with teleports. Forts and bats: one player. Beasts: each caught once in a test. Kulon, sietch cistern, banquet: seen by two players.
- **Never seen in the game, by their own pages:** blades, Salusa, cases, network, Ixian machines, industries, homeland goods, breakers, Giedi Prime, crossings, deep sand. For the night of betrayal no result was found.

Notes on the lines

- **Missions.** 124 in one campaign, 14.8 / 35.1 h, mean 7.2 / 17.0 min each. The clocks of the newer acts (guard of a machine, gale, listening, following somebody) are counted only as talk and guards, so the line leans to the low side.
- **War goods.** They are a bonus: every front opens and is won without them. A builder who does not care loses this whole line (5.5 / 13.8 h).
- **Six aims.** Five new aims, 8 to 17 min a battle, three games of each in the low reading and five in the probable one for the fighter.
- **Contracts.** 28 jobs, each done once, 3 / 8 min a trip. Only nine are the first under their rule; the others are half new.
- **Council.** The cards announce 5.9 h for the 30 matters. At the rates of this page they are worth 1.4 / 3.4 h, 3 / 7 min each.
- **Quarters.** 53 / 225 min for the five plans, thinking, walking and 584 to 1,000 blocks where a building moves. The other profiles count a quarter. A town that already meets a plan is worth a few minutes.
- **Commissions.** 14 cards, 596 min planned, of which a quarter and a half are kept.
- **Flying machines.** 10 cards, 565 min planned, the same shares.
- **Crossings.** Nine of 23 min for the explorer, six for the fighter, three for the colony, two for the builder.
- **Bats.** 16 messages and their answers, 165 min planned. The other profiles take the first hand only.
- **Deep sand.** Five kinds of field, paid twice, 15 min each (G).
- **Forts.** Four plans, 69 min. **Beasts.** Seven, 48 min.
- **Company.** The soldiers fight in battles already counted. Only choosing, naming and equipping them is new.
- **Charter.** Six voyages, 5 / 14 min in all: signing and declaring; the road is a trade run.
- **Lands.** Eight of about 20 min, with a battle of 9 to 16 min, at 46 %. The other profiles than the fighter play five.
- **Field orders.** 12 complications of 12 min at most (`LOR_MINUTES`), three orders between two operations.
- **Strongpoint.** Six doctrines and the last siege, about 8 / 16 min each: 1,200 blocks at most, an assault of 300 s at most.
- **Cases.** 12 of 8 / 15 min, 4 hunts of 5 / 8 min, works of 15 / 45 min. Less than the 2.3 / 4.5 h of its page, because of the half rule.
- **Blades.** 15 bouts, 4 min of fighting without a fault; the rest is learning and losing.
- **Salusa.** 8 paid runs of six short legs. **Network.** 8 stations. **Ixian machines.** One line of thought, several inspections.
- **Industries.** 5 lines at 0.5 / 1.25 h, cut from the 2.5 / 9 h of the page. **Homeland goods.** 2 lines and 4 sites, cut from 1.1 / 3.7 h.
- **Giedi Prime.** Five districts of five steps for the builder; two, one and three districts for the explorer, the fighter and the colony. The largest closed line, and a guess.
- **Quests.** House chapters differ: Harkonnen 2.0 / 5.0, Corrino 1.6 / 4.0, Smugglers 1.5 / 3.9, Fremen 1.2 / 3.2, Atreides and Bene Gesserit 1.2 / 3.0.
- **Battles.** One player needs water 120, bread 240, powder 120, sheet 32 and fuel 8.
- **Colony.** One of each of the 51 building families to level 5 takes 73,000 to 95,000 blocks by style. About 68 % of them are in level 1. The pack itself only asks for town hall 2, a barracks and a council. The rest is the free choice of the player.

**A group of four.** What is done together stays whole: missions, fronts, battles, councils, raids, lands. What can be split is multiplied by 0.65: common quests, own base, lines, vehicles, plans, colony, trade, contracts, works. Nobody measured 0.65. A group that shares more goes under this line.

**One player who does everything.** Taking the best profile of each line gives 69 / 202 h by default and 86 / 234 h with everything opened. It is a ceiling: one person who builds, explores, fights and rules, and misses nothing.

## 4. Waiting, kept apart

| Waiting online | Length | Basis | Counted |
| --- | --- | --- | --- |
| One war day | 20 min | C | no |
| Supreme aim by orders alone, one player | 26 to 30 h | C | only the acts inside |
| Same, four players | 13 to 15 h | C | only the acts inside |
| Last act opens, one sworn player | 13 to 17 h | C | no |
| One builder on the colony of the probable reading | 12 to 24 h | G, 1 to 2 s a block | no |
| New try at the Enfeil | 10 min | C | no |

The active hours above can be played during this waiting. Adding the two would count the same evening twice.

## 5. Hoped and found

Probable hours, for the profile that gains most. "Found" is a calculation, not a measure.

| Track | Hoped | Found | Share |
| --- | --- | --- | --- |
| Missions, 35 more in one campaign (count of 26 December) | +13 all | +12.5 | 96 % |
| Quarters, five plans | +5 colony | +3.8 | 76 % |
| Flying machines | +8 builder | +4.7 | 59 % |
| Commissions | +10 builder | +5.0 | 50 % |
| War goods, 11 new lines | +30 builder | +13.8 | 46 % |
| Crossings | +4.5 explorer | +1.7 | 38 % |
| Reading the deep sand | +2.5 explorer | +0.9 | 36 % |
| Messages of the bats | +4 explorer | +1.4 | 35 % |
| Contracts | +11 explorer | +3.5 | 32 % |
| Ixian machines | +12.75 | +3.0 builder | 24 % |
| Six aims of a front | +22 fighter | +4.6 | 21 % |
| Affairs of the town, 30 matters | +11 colony | +2.2 | 20 % |
| Network of Kynes | +16.75 | +3.0 explorer | 18 % |
| War of Assassins, cases | +20.5 | +3.5 explorer, colony | 17 % |
| Ladder of blades | +10.25 | +1.2 fighter | 12 % |
| Forts drawn by players | +7 builder | +0.8 | 11 % |
| Trial of Salusa | +12.5 | +1.3 fighter | 10 % |
| Beasts | +4 fighter | +0.4 | 10 % |
| Raids and digs from cards | +10 explorer | +0.8 | 8 % |
| Colony feeds the war | +20 colony | +0.6 | 3 % |

Lessons

1. The named campaigns gave 10 to 24 % of their plan. A rule of 5 to 15 min stays a rule of 5 to 15 min.
2. Missions keep their promise, and they serve the four profiles at once.
3. Otherwise hours come where the player must **invent** something: a line, a building, a machine, the plan of a town.

Still open, in the game code: the minutes announced by the mission files `c1`, `c2`, `c4`, `d1` and `d2` are too long. Correct them after the measures of section 9.

## 6. What we know least

| Source | Low to probable, widest profile | Why |
| --- | --- | --- |
| Missions | 14.8 to 35.1 h | one step timed out of 124 missions; it is now the largest line of all |
| Colony | 7.5 to 27.4 h | how far a player wants to build, speed of making blocks |
| Production lines, all lots | about 13 to 37 h | no line was ever timed; about 26 lines in one game is doubtful |
| Common quests | 6.0 to 15.0 h | time to find goods on a first game |
| War goods | 0 to 13.8 h | not needed to win, so perhaps never made |
| Vehicles, ships, rocket | 1.5 to 7 h | guess only; the early shuttle below is inside this line |
| Giedi Prime | 0 to 6 h | closed, and never seen in the game |

**The early shuttle.** Its plan costs 700 solari for one player and 1,700 for a team of four (`docs/BALANCE.md`). With half
of the early income set aside (250 solari an hour alone, 625 for four) that is 5.6 and 5.4 hours; the smuggler reputation of
25 is earned by contracts during the same hours. The money comes from play already counted above, so the totals do not
change: the plan moves the first ship earlier, it does not add hours. Calculated, never timed with a person.

## 7. Is 200 credible?

Not for a first game of one profile, for anyone.

- Builder: the closest, 33 h short with everything opened. About 37 of its 167 hours are production lines nobody forces a player to design.
- Colony: 52 h short. Its total rests on how much a player likes to build.
- Explorer: 70 h short. Each place is found once, in a few minutes.
- Fighter: 75 h short. A battle lasts 5 to 45 min; more of them would soon repeat.

The eight tracks this section listed before are all built; section 5 gives what they brought. The saved pages of the wiki hold little that the pack does not already name. New systems would bring 1 to 5 probable hours each to their best profile. One more mission is worth about 0.3 h to each of the four, so closing the gap of the fighter with missions alone would take more than 250.

Three honest choices for the owner

1. Announce about 115 to 145 h for a first game alone by default, 125 to 165 h with everything opened, once section 9 confirms it. Until then, say that it is calculated.
2. Count 200 h over several games: another House, the other branches, the other works. Section 8 says how little of that is new today.
3. Count 200 h over everything one player does in all four profiles: 86 / 234 h with everything opened. Only the probable reading passes 200, and only for somebody who misses nothing.

## 8. Playing again (apart, never in a total above)

- New House chapter: 1.2 to 5.0 h, without the nine steps of its path (`HOUSE_PATHS.md`): 21 to 37 h by estimate, never played, and partly the colony time already counted here. Not added to any total.
- The four missions of the other branches: about 0.5 / 1.1 h at the mean of section 3.
- Second ways of the missions, if the other House takes them: at most about 8 to 20 h of content for the first 62 missions, much of it the same places. Not counted again for the later ones.
- The other plan of the exodus and of the new desert: part of the works lines again.
- Cases, forts, beasts and fields drawn again: they pay nothing and nobody knows if a player goes back.
- The rest of a second game repeats the first.

## 9. The six measures that help most

Commands for an operator. First `/dune_players 1`, at the end `/dune_players auto`. Use a person, not a bot, and the goods really gathered.

1. **First evening of a new player, 2 to 3 h, no help.** Then `python tools/evening_report.py <world folder> --csv`. Settles quests and own base.
2. **Colony, from nothing to town hall 2, and one building from level 1 to 3.** Note active minutes and waiting apart, and blocks a minute of the builder. No command; a stopwatch. Settles the widest gap.
3. **Two production lines.** `/dune_tender test iron_plate.no_water.small_plot`, then a really different good from `/dune_factory`. Read `/dune_mission times` for the tender, a stopwatch for the other. Settles builder hours. Then one of the war goods, timed the same way.
4. **One front and one great battle.** `/dune_front open atreides imperial_basin`, `/dune_front way`, `/dune_front attack`; then `/dune_battle open`, `/dune_battle way`, `/dune_battle attack`. Do not use `fill`, `skip` or `win`. Then two more fronts, and ask if the third was still new.
5. **Three missions and one raid.** `/dune_mission start wounded force`, `/dune_mission start c1_house palace`, `/dune_mission start d1_caladan banner`, then `/dune_mission times`; `/dune_raid start`, then `/dune_raid times`. Gives the factor between the calculation and a person.

6. **One closed lot of each kind, by hand.** One district of Giedi Prime, one case, one station of the network. They hold the most closed hours, and none was ever seen in the game.

After the measures, change the rates at the top of the script and run it again. Do not write new content before measures 3 and 4: they decide what is worth writing.

## 10. Running the count again

```
python hours_model7.py <root of the pack>            all tables of this page
node ops_minutes.js <root of the pack> [--json]      minutes of each mission and way
node council_minutes.js <folder of server_scripts>   minutes of each council matter
python colony.py <root of the pack> <style>          blocks of each building level
```

`RATES` holds the rates, `S` the sources of before, `S_OPEN` and `S_SHUT` what was built since, open and closed, `SPLIT` what a group shares. The scripts only read. They are kept outside the pack.
