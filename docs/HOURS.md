# Hours of play: a recount from the code

State counted: branch `feat/era6`, commit `5cfd7e6f`, 26 December 2026. It replaces the count of 25 December (branch `feat/more-all`, commit `fa1dd9f1`).
Added since: track 3 of section 7, the quarters. Nothing else built after that commit is in these figures, the commissions included.
Target of the owner: at least 200 active hours for each kind of player, no upper limit. Never by waiting, distance, health points or the same act again.

## 1. The answer first

| Active hours, first game | Builder | Explorer, trader | Fighter | Colony |
| --- | --- | --- | --- | --- |
| Before, one player alone, low / probable | 24 / 72 | 21 / 63 | 20 / 66 | 25 / 83 |
| **Now, one player alone, low / probable** | **40 / 115** | **32 / 90** | **31 / 93** | **36 / 111** |
| **With everything built since, alone, low / probable** (below) | **48 / 131** | **37 / 101** | **35 / 102** | **41 / 123** |
| **The same, plus the fourth to seventh lots of missions and seven hunts** (below) | **54 / 144** | **43 / 114** | **41 / 115** | **47 / 136** |
| Now, each player of a group of four (guess) | 32 / 91 | 27 / 77 | 28 / 82 | 30 / 91 |
| Missing to 200, alone, probable | 85 | 110 | 107 | 89 |
| Now, plus the unbuilt additions and the eight tracks of section 7, probable | 155 | 118 | 118 | 133 |

- "Everything built since" adds to the row above the 18 later missions, the commissions, the trials of flying machines and the crossings, with the
  figures of `MORE_CONTENT.md`. It is a sum of calculations, not a new count, and the last three were not timed by anyone. The rows below and the
  sections after this one do not hold it yet.
- The row after it adds what the pages of the later lots calculate, one way of each mission, for every profile alike: fourth lot 1.4 / 2.9 h, fifth
  1.4 / 3.5 h, sixth 1.4 / 3.2 h, seventh 1.3 / 3.1 h (`LIVING_STORY.md`, 6.10 to 6.13), so 5.5 / 12.7 h.
  The seven hunts add 0.2 / 0.4 h to the explorer and the fighter, lost in the rounding. For these two profiles the sixth lot and its three hunts are
  worth **1.5 / 3.4 h**, the seventh lot, without any hunt, **1.3 / 3.1 h**. Still 86 probable hours short of 200 for the explorer, 85 for the fighter. The last row of the table does not hold these lots.
- No profile is at 200 hours. In the probable reading each is at about half of it; in the low reading, at a sixth to a fifth.
- The new work brought 24 to 42 probable hours a profile. Half of it for three profiles is the story: 35 more missions in one game.
- The eight tracks do not reach 200 for anyone.
- These numbers rest on one single timed step and on guessed rates. Low is a player who knows the way and has the goods. Probable is a first game without a guide. Read them as an order of size, not as a promise.

## 2. How it was counted

**Marks.** M: measured in the game. C: calculated from the code or the data, with the rates below. G: guessed.
Even a line marked C depends on guessed rates: the counts are sure, the minutes are not.

**Kinds.** V: varied, each time is a different thing. H: half, the same act on another place, foe or good. I: identical.

**What is measured, calculated, guessed**

- Measured in play: one thing, the escort of the wounded, 3 min 11 s for 12 min announced, by a bot that walks straight on.
- Calculated: missions, council, colony blocks, quests, fronts, raids, battles.
- Taken from the pages of each lot, not counted again step by step: the works of eras 5 and 6, the six aims, contracts, digs, Junction, the town behind the front. Their battle lengths come from simulations.
- Guessed: every rate marked G, own base, vehicles, schools, the time of a production line, the council votes of the six eras, how many times a player plays the same aim, the whole line of the group of four.

**What is not counted**

- Waiting: war days, builders at work, gates between chapters, retry delays.
- The same minutes twice: colony, vehicles and great works have their own lines, so their quests are left out. A council work that raises a building counts only the order: its blocks are in the colony line.
- What excludes itself. 62 missions exist, one campaign plays 58: `e3_stairs` or `e3_trial`, `e4_bridge` or `e4_guard`, `e5_last` or `e5_saved`, `e6_joined` or `e6_war`. One way of each mission, one plan of the exodus, one path through each council matter.
- A new cycle or another House (section 8).
- War goods in each aim: the same goods act in another way. No new hours.
- Digging the spice of the era 4 counts, and skill trees: 0 hours.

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

## 3. Every source, today

Hours, low / probable. The lines are added before rounding.

| Source | Kind | Basis | Builder | Explorer | Fighter | Colony |
| --- | --- | --- | --- | --- | --- | --- |
| Quests: common book | V | C+G | 5.8 / 14.6 | 5.8 / 14.6 | 5.8 / 14.6 | 5.8 / 14.6 |
| Quests: House chapter (mean of six) | V | C+G | 1.5 / 3.7 | 1.5 / 3.7 | 1.5 / 3.7 | 1.5 / 3.7 |
| Joint missions, 58, one way each | V | C | 8.4 / 19.6 | 8.4 / 19.6 | 8.4 / 19.6 | 8.4 / 19.6 |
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
| Quarters, five plans of the town | V | C+G | 0.2 / 0.9 | 0.2 / 0.9 | 0.2 / 0.9 | 0.9 / 3.8 |
| Era 5: works of the exodus | V | C+G | 1.3 / 4.0 | 0.3 / 0.8 | 0.2 / 0.6 | 0.4 / 1.1 |
| Era 6: works of the new desert | V | C+G | 0.9 / 2.6 | 0.3 / 0.8 | 0.3 / 0.7 | 0.5 / 0.9 |
| Era 6: four worms, their questions | V | C+G | 0.4 / 1.0 | 0.4 / 1.0 | 0.4 / 1.0 | 0.4 / 1.0 |
| Battle of Junction, with supplies | V | C | 0.7 / 2.0 | 0.7 / 2.0 | 0.7 / 2.0 | 0.7 / 2.0 |
| **Total, built today** |  |  | **40 / 115** | **32 / 90** | **31 / 93** | **36 / 111** |
| of which varied / half / identical (probable) |  |  | 100 / 13 / 2 | 68 / 20 / 2 | 69 / 23 / 1 | 72 / 37 / 1 |

Notes on the lines

- **Missions.** Mean 8.7 / 20.3 min each. The 62 files announce 28.8 h for one way each; the count gives 9.2 / 21.1 h, and 8.4 / 19.6 h for the 58 of one campaign. Eras 3 to 6 are inside this line, not added again.
- **War goods.** They are a bonus: every front opens and is won without them. A builder who does not care loses this whole line (5.5 / 13.8 h). It is the largest new line and the least sure.
- **Six aims.** Five new aims, 8 to 17 min a battle, three games of each in the low reading and five in the probable one for the fighter.
- **Contracts.** 28 jobs, each done once, 3 / 8 min a trip. Only nine are the first under their rule; the others are half new.
- **Council.** The cards announce 5.9 h for the 30 matters. At the rates of this page they are worth 1.4 / 3.4 h, 3 / 7 min each. The page of that lot says 1.7 / 6.4 h.
- **Quarters.** Low / probable minutes: short ways 10 / 51, water 9 / 23, guards 18 / 54, smoke 9 / 48, ranks 8 / 50; in all 53 / 225 min. For each plan:
  - read and choose 5 / 10 min; 3 / 5 readings, each with four faults 40 blocks apart to go and see; 10 / 25 s to give a person another home or job (all G);
  - 0 to 300 blocks of street or roof; at most one building raised in the place of another (two towers for the guards), 584 to 1,000 blocks for a level 1, read from the blueprints.
  - The other profiles count a quarter, as for the council. A town that already meets a plan is worth a few minutes. The time the builder takes is waiting, not counted. Nobody has timed a plan yet.
- **Digs and raids.** They replace the lines "dig" and "raid" of the count before.
- **Quests.** House chapters differ: Harkonnen 2.0 / 5.0, Corrino 1.6 / 4.0, Smugglers 1.5 / 3.9, Fremen 1.2 / 3.2, Atreides and Bene Gesserit 1.2 / 3.0.
- **Battles.** One player needs water 120, bread 240, powder 120, sheet 32 and fuel 8.
- **Tender.** One compact dry line without fire answers all 12 cards.
- **Colony.** One of each of the 51 building families to level 5 takes 73,000 to 95,000 blocks by style. About 68 % of them are in level 1, so later levels bring little new work. The pack itself only asks for town hall 2, a barracks and a council. The rest is the free choice of the player.

**A group of four.** What is done together stays whole: missions, fronts, battles, councils, raids. What can be split is multiplied by 0.65: common quests, own base, lines, vehicles, plans, colony, trade, contracts, works. Nobody measured 0.65. A group that shares more goes under this line.

**One player who does everything.** Taking the best profile of each line gives 54 / 168 h. It is a ceiling, and still under 200.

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

The seven tracks of the count before are built, at least in part. Probable hours, for the profile that gains most.

| Track | Hoped | Found | Share |
| --- | --- | --- | --- |
| War goods (13 of 20 goods, 11 new lines) | +30 builder | +13.8 | 46 % |
| Six aims of a front | +22 fighter | +4.6 | 21 % |
| Colony feeds the war | +20 colony | +0.6 | 3 % |
| Contracts | +11 explorer | +3.5 | 32 % |
| Affairs of the town, 30 matters | +11 colony | +2.2 | 20 % |
| Raids and digs from cards | +10 explorer | +0.8 | 8 % |
| Quarters, five plans (calculated, never timed) | +5 colony | +3.8 | 76 % |
| Missions, 35 more in one campaign | +13 all | +12.5 | 96 % |

Lessons

1. Cards and rules give a quarter of the hours hoped. An act of 5 to 15 min stays an act of 5 to 15 min.
2. Missions are the only track that kept its promise, and they serve the four profiles at once.
3. Hours come in number where the player must **invent** something: a line, a building, a machine. Section 7 starts from there.

**Corrected in the other documents with this page**

- `MORE_CONTENT.md`: "playable today 14 / 18 / 14 / 25" was the figure of a quick group of four, and is now named so.
- `MORE_CONTENT.md` and `LIVING_STORY.md`: the totals of 164 to 168 h, 215 to 223 h and 196 to 200 h were forecasts. They now point here.

Still open, in the game code: the minutes announced by the mission files `c1`, `c2`, `c4`, `d1` and `d2` are too long. Correct them after the measures of section 9.

## 6. What we know least

| Source | Low to probable, widest profile | Why |
| --- | --- | --- |
| Colony | 7.5 to 27.4 h | how far a player wants to build, speed of making blocks |
| Missions | 8.4 to 19.6 h | one step timed out of 62 missions |
| Production lines | 4 to 14 h | no line was ever timed with a person |
| Common quests | 5.8 to 14.6 h | time to find goods on a first game |
| War goods | 0 to 13.8 h | not needed to win, so perhaps never made |
| Vehicles, ships, rocket | 1.5 to 7 h | guess only |

## 7. Eight new tracks, best yield first

All days and gains are guesses. Each gain is a number of games times the length of one, written under the track. Section 5 says that such hopes came out at 3 to 46 %, missions apart: **half of these gains would already be a good result.** Track 3 is built since, and its line gives the hours found. When this page was written none of the acts below existed in the pack. A search of the scripts, `MORE_CONTENT.md` and `LIVING_STORY.md` found the nearest idea each time, and it is named.

| Track | Days | Builder | Explorer | Fighter | Colony | Best profile, h a day | All four, h a day |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1. Commissions: buildings judged by what they do | 8 | +10 | +1.5 | +0.5 | +6 | 1.3 | 2.3 |
| 2. Trials of flying machines | 7 | +8 | +2 | +0.5 | +0.5 | 1.1 | 1.6 |
| 3. Quarters: the plan of the town (**built**) | 6 | +0.9 | +0.9 | +0.9 | +3.8 | 0.6 | 1.1 |
| 4. Forts drawn by players | 10 | +7 | +1 | +6 | +2 | 0.7 | 1.6 |
| 5. Messages of the bats | 6 | +1 | +4 | +1 | +1 | 0.7 | 1.2 |
| 6. Crossings with one pack | 8 | +1 | +4.5 | +3 | +1 | 0.6 | 1.2 |
| 7. Reading the deep sand | 5 | +1 | +2.5 | +0.5 | +0.5 | 0.5 | 0.9 |
| 8. Beasts of Salusa: track and trap | 8 | +0.5 | +2 | +4 | +0.5 | 0.5 | 0.9 |
| **All eight** | 58 | **+29** | **+18** | **+16** | **+15** |  |  |
| Unbuilt additions of `MORE_CONTENT.md`, at 28 % of their forecast | ? | +12 | +11 | +10 | +10 |  |  |
| **Probable after all** |  | **155** | **118** | **118** | **133** |  |  |
| Same, with half of the eight tracks |  | 141 | 109 | 110 | 126 |  |  |

For comparison, one more mission written by hand is worth about 0.9 h a day of work to each of the four profiles, so 3.6 for all four. No track beats that sum. Missions are also the only kind that kept its promise.

**1. Commissions.** A client gives a plot, a need and a small list of blocks; the player draws the building by hand. The game judges what it does: closed volume, light, a view on three points, two ways out, water kept out of the sun. 12 briefs at 50 min for the builder, 8 at 45 min for the colony.
New act: architecture. Nearest: the tender, which judges a machine and not a place.
Lore pages: "Sietch", "Windtrap", "Dew collector", "Castle Caladan".
Files: new `dune_commission_engine.js`, `dune_commission.js`, `tools/test_commission.js`; pattern of `dune_tender_engine.js`.
Risk: an ugly box passes every test. Each brief must break the box of the brief before. Scans must be cut in slices.

**2. Flying machines.** The pack has Create Aeronautics, but asks nothing of what a player draws. Ten briefs for a machine, never for a pilot: lift a load, stay level when it is dropped, land on a narrow rock, fly with one engine lost. 8 briefs at 1 h.
New act: design of a craft. Nearest: the carryall that lifts the harvester, which is given ready; pilot licences were rejected and stay so.
Lore pages: "Carryall", "Ornithopter", "Spice mining".
Files: new `dune_trials_engine.js`, `dune_trials.js`; `dune_schematics.js` for the parts.
Risk: the highest technical one. This count did not check if a script can read the mass and the height of such a craft, nor its cost on the server. Half a day of trial first; stop if it fails.
Built, not flown in the game yet: ten trials, 9.4 h planned, 2.4 to 4.7 h probable for the builder. See "Trials of flying machines (built)" in `MORE_CONTENT.md`. Mass, height, tilt, ropes and thrust can be read by a script; the cost is nothing while no trial is taken.

**3. Quarters (built).** The council asks for a plan of the town: short ways from home to work, guards who see each other, water near each home, a quarter for each rank. The player moves streets and buildings and compares two plans. Hoped: 5 plans at 1 h. Found: 53 / 225 min in all (section 3). What was built: "Quarters" in `MORE_CONTENT.md`.
New act: town planning. Nearest: council matters, which ask for one building at a time.
Lore pages: "Arrakeen", "Carthag", "Faufreluches".
Files: new `dune_quarters_engine.js`, `dune_quarters.js`; `dune_council_engine.js`, `dune_first_colony.js`.
Risk: moving a finished building costs waiting for the builder. Judge roads, walls and new buildings first.

**4. Forts drawn by players.** A builder draws a small fort with a limit of pieces and must first cross it alone, so a way always exists. Others attack it, then the roles change. Alone, squads of soldiers try six methods against it. Builder 4 forts at 1.5 h and repairs, fighter 12 attacks at 30 min.
New act: defence design, and content that players make for each other. Nearest: addition 8, garrisons that learn, where the game draws the fort.
Lore pages: "Shield Wall", "Siege of Arrakeen", "Salusa Secundus".
Files: new `dune_fort_engine.js`, `dune_fort.js`; `dune_ops.js` for the helpers. The raid files were not needed.
Risk: path finding of soldiers in free shapes; much weaker for one player alone. Copy the fort to a closed place, never fight in the real base.
**Built, and far shorter than hoped.** Four forts of 81 or 121 cells, not of 1.5 h each. A guess, not a measure: 12, 15, 19 and 23 min to draw, cross, meet the squads and repair, so **69 min planned** and not 6 h. A fort of the garrison and a fort of another player for each plan, 4 min each, add 32 min and not 6 h. In all 1.7 h with other players, 1.4 h alone. With the habit of section 5 (a quarter to a half of a plan is really played), the builder gains **0.4 to 0.8 h**, the fighter 0.1 to 0.3 h by attacks alone and as much as the builder if they draw too, the explorer and the colony about 0.1 h with one fort. Drawing again what another player has beaten is what the track is for; it pays nothing and is not counted. **Tried in the game by one player; the minutes are not measured.** The table above keeps the first hope, for comparison. See "Forts drawn by players (built)" in `MORE_CONTENT.md`.

**5. Messages of the bats.** At night a bat carries a message in hums. The player catches it, writes down the sounds, finds the key from what is known of the sender, then may send a false answer. 16 messages at 15 min.
New act: listening and breaking a code. Nearest: the inquiry of the council, four witnesses and one liar.
Lore pages: "Distrans", "Cielago".
Files: new `dune_distrans_engine.js`, `dune_distrans.js`, a small bat in `mods-src/dune-creatures`.
Risk: solved by a tool outside the game, or too hard in some of the 11 languages. Use signs, not letters. Node can prove that each message has one answer only.
**Built, and shorter than hoped.** From the script, not from play: 2 min to find and take the bat, 24 s for each hum heard and written, a minute for each habit to try, half a minute for each fact of the file. A message is 5 to 11 min and not 15; the sixteen are 117 min, their false answers 48 min, together **165 min planned (2.75 h)**, not 4 h. The nights waited for and the readings done again are not counted. With the habit of section 5 (a quarter to a half of a plan is really played), the explorer gains **0.7 to 1.4 h**; each of the others, with the first hand only, about 0.1 to 0.3 h. The table above keeps the first hope, for comparison.
Two corrections to this track: a small bat, the cielago, was already in `mods-src/dune-creatures`, so the bat of the messages is a second animal, `cielago_messenger`, led by the script; and the proof of one answer only runs in `tools/test_distrans.js`. **Tried in the game by one player; the minutes are not measured.** See "Messages of the bats (built)" in `MORE_CONTENT.md`.

**6. Crossings with one pack.** Before leaving, choose what fits in one pack. Then five short legs, each with a problem drawn from nine: a cliff, a storm, a drum sand, a lost water store, a hurt companion. A good pack opens other answers. 9 crossings at 30 min for the explorer, 6 for the fighter.
New act: planning with little, then improvising. Nearest: contracts under a rule, and the network of Kynes, which repairs stations.
Lore pages: "Fremkit", "Stilltent", "Paracompass", "Zensunni Wanderers".
Files: new `dune_crossing_engine.js`, `dune_crossing.js`; `dune_survival.js`, `dune_storms.js`.
Risk: it becomes a long walk. Legs stay under 150 blocks and count for nothing without a problem.
**Built, and shorter than hoped.** From the script, not from play: 6 min to choose the pack, then five legs of 1.5 min of walking and about 1.9 min of problem, so 23 min for a crossing and not 30. The nine are **3.5 h planned**, not 4.5 h. No waiting is counted. With the habit of section 5 (a quarter to a half of a plan is really played), the explorer gains **0.9 to 1.7 h**, the fighter with six 0.6 to 1.2 h, the colony with three 0.3 to 0.6 h, the builder with two 0.2 to 0.4 h. The table above keeps the first hope, for comparison. See "Crossings (built)" in `MORE_CONTENT.md`.

**7. Reading the deep sand.** Before a spice blow, a mass swells under the sand. The player sets three sounding rods, compares the answers, finds the centre and the hour, and decides whom to send or to warn. 10 fields at 15 min.
New act: measuring and deducing. Nearest: the puzzle of a dig, on a fixed site.
Lore pages: "Pre-spice mass", "Spice blow", "Sandtrout".
Files: new `dune_presage_engine.js`, `dune_presage.js`; `dune_survival.js`.
Risk: one method solves all. Change what lies between the rods: rock, a worm, a second mass.
Written, not played: five kinds of field (open sand, rock ridge, passing worm, two masses, sandtrout), each paid twice, 150 minutes planned (10 x 15, still a guess). The rules are checked by `tools/test_presage.js` only; a player who works fast may need far less than 15 minutes. Fields after the paid ones give nothing and are counted nowhere.

**8. Beasts of Salusa.** Eight beasts, each with habits: read tracks, wind and meals, choose a bait and a place, then build the trap. A fight in the open is lost. 8 hunts at 30 min.
New act: tracking and trapping. Nearest: the tigers of era 3 and the trial of Salusa, which are fights. Trained animals were rejected and stay so.
Lore pages: "Salusa Secundus", "Laza tiger". The wiki names few beasts, so most would be ours and must say so.
Files: new `dune_hunt_engine.js`, `dune_hunt.js`, `mods-src/dune-creatures`.
Risk: eight models are the real cost. Start with two beasts that exist.
**Built, and far shorter than hoped.** Four beasts and not eight: only those whose model existed. From the script, not from play: 2 to 3 min to track, 2 to think and set, 2 to 3 to act, so 6 to 8 min for a hunt and not 30. The four are **29 min planned**, not 4 h. The false hunter of `tools/test_hunt.js`, who never errs, needs a minute and a half for each. Neither the journey to Salusa, nor buying the bait, nor a spoiled trap is counted. With the habit of section 5 (a quarter to a half of a plan is really played), the fighter and the explorer gain **0.1 to 0.2 h** each, the others less than 0.1 h. A hunt can be done again with other habits, unpaid; that is not counted either. **Written, not played.** The table above keeps the first hope, for comparison. See "Hunts on Salusa (built)" in `MORE_CONTENT.md`.

**Three more beasts since**, again with models that exist: a war hound on Giedi Prime (it follows yours to a cage), a lion on Kaitain (stalk it), sandtrout on Arrakis (draw them to a pot by hand). 19 min planned, so **48 min for the seven**. A quarter to a half of that is 0.2 to 0.4 h for all seven, 0.1 to 0.2 h for the three new ones. Not played either.

**Is 200 credible?** Not for a first game of one profile, for anyone.

- Builder: the closest, about 45 h short after everything. Half of its new hours depend on lines and buildings nobody forces a player to make.
- Colony: about 67 h short. Its total rests on how much a player likes to build.
- Fighter: about 82 h short. A battle lasts 8 to 45 min; more of them would soon repeat.
- Explorer: about 82 h short. Each place is found once, in a few minutes.

At 0.5 to 1.3 h a day of work, closing the last gap would take months more for each profile, and the ideas get weaker as they go. The low reading, a player in a hurry, will not come near 200 with any plan of this size.

Three honest choices for the owner

1. Announce about 90 to 115 h for a first game alone today, once section 9 confirms it.
2. Count 200 h over several games: another House, the other branches, the other works. Section 8 says how little of that is new today.
3. Count 200 h over everything one player does in all four profiles. The ceiling is 54 / 168 h today.

## 8. Playing again (apart, never in a total above)

- New House chapter: 1.2 to 5.0 h.
- The four missions of the other branches: 0.7 / 1.5 h.
- Second ways of the missions, if the other House takes them: at most about 8 to 20 h of content, much of it the same places.
- The other plan of the exodus and of the new desert: part of the works lines again.
- The rest of a second game repeats the first.

## 9. The five measures that help most

Commands for an operator. First `/dune_players 1`, at the end `/dune_players auto`. Use a person, not a bot, and the goods really gathered.

1. **First evening of a new player, 2 to 3 h, no help.** Then `python tools/evening_report.py <world folder> --csv`. Settles quests and own base.
2. **Colony, from nothing to town hall 2, and one building from level 1 to 3.** Note active minutes and waiting apart, and blocks a minute of the builder. No command; a stopwatch. Settles the widest gap.
3. **Two production lines.** `/dune_tender test iron_plate.no_water.small_plot`, then a really different good from `/dune_factory`. Read `/dune_mission times` for the tender, a stopwatch for the other. Settles builder hours. Then one of the war goods, timed the same way.
4. **One front and one great battle.** `/dune_front open atreides imperial_basin`, `/dune_front way`, `/dune_front attack`; then `/dune_battle open`, `/dune_battle way`, `/dune_battle attack`. Do not use `fill`, `skip` or `win`. Then two more fronts, and ask if the third was still new.
5. **Three missions and one raid.** `/dune_mission start wounded force`, `/dune_mission start c1_house palace`, `/dune_mission start d1_caladan banner`, then `/dune_mission times`; `/dune_raid start`, then `/dune_raid times`. Gives the factor between the calculation and a person.

After the measures, change the rates at the top of the script and run it again. Do not write new content before measures 3 and 4: they decide what is worth writing.

## 10. Running the count again

```
python hours_model6.py <root of the pack>            all tables of this page
node ops_minutes.js <root of the pack> [--json]      minutes of each mission and way
node council_minutes.js <folder of server_scripts>   minutes of each council matter
python colony.py <root of the pack> <style>          blocks of each building level
```

`RATES` holds the rates, `S` the sources, `SPLIT` what a group shares, `T` the tracks. The scripts only read. They are kept outside the pack.
