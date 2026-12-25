# Hours of play: a recount from the code

State counted: branch `feat/more-all`, commit `fa1dd9f1`, 25 December 2026.
Target of the owner: at least 200 active hours for each kind of player, no upper limit.

## 1. The answer first

| Active hours, first game, one player alone | Builder | Explorer, trader | Fighter | Colony |
| --- | --- | --- | --- | --- |
| Built today, low | 24 | 21 | 20 | 25 |
| **Built today, probable** | **72** | **63** | **66** | **83** |
| Whole old plan at the lengths found, low | 50 | 46 | 46 | 50 |
| Whole old plan at the lengths found, probable | 130 | 119 | 122 | 137 |
| What the old plan announced | 223 | 221 | 215 | 221 |
| Built today plus the seven tracks of section 7, probable | 136 | 111 | 124 | 150 |

- No profile is at 200 hours. Today each is at about a third of it (probable reading).
- Finishing the old plan as written would not reach 200 for anyone.
- The seven tracks (about 60 days of writing) do not reach it either.
- These numbers rest on one single timed mission and on guessed rates. The low reading is a player who knows the way and has the goods. The probable reading is a first game without a guide. Read them as an order of size, not as a promise.

## 2. How it was counted

**Marks.** M: measured in the game. C: calculated from the code or the data, with the rates below. G: guessed.
Even a line marked C depends on guessed rates: the counts are sure, the seconds are not.

**Kinds.** V: varied, each time is a different thing. H: half, the same act on another place, foe or good. I: identical.

**What is not counted**

- Waiting: war days, builders at work, gates between chapters, retry delays.
- The same minutes twice: the quests about the colony, vehicles and great works are counted on their own lines.
- Skill trees: 11 categories, but the points come from fights, orders and the story. They add 0 hours.
- The second way of a mission: a House plays one way in one game.
- Another game with another House (section 8).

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
- Mission = sum of its steps: distance / speed + guards x time + goods x time + seconds to hold + talks. One way only.
- Front = (supplies + attack) x number of fronts the profile plays. Battle = supplies + phases, 45 min at most.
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
| Joint missions, 23, one way each | V | C | 3.0 / 7.1 | 3.0 / 7.1 | 3.0 / 7.1 | 3.0 / 7.1 |
| Own base, water, suit, first deaths | V | G | 1.0 / 4.0 | 1.0 / 4.0 | 1.0 / 4.0 | 1.0 / 4.0 |
| Eras: councils, hinges, last act | V | C+G | 0.4 / 1.3 | 0.4 / 1.3 | 0.4 / 1.3 | 0.4 / 1.3 |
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
| Addition: dig | H | C | 0.0 / 0.3 | 0.2 / 1.4 | 0.0 / 0.3 | 0.0 / 0.3 |
| Addition: raid | H | C | 0.0 / 0.2 | 0.0 / 0.2 | 0.1 / 0.7 | 0.0 / 0.2 |
| Addition: council of the town | V | C | 0.0 / 0.3 | 0.0 / 0.3 | 0.0 / 0.3 | 0.1 / 1.2 |
| **Total, built today** |  |  | **24 / 72** | **21 / 63** | **20 / 66** | **25 / 83** |
| of which varied / half / identical (probable) |  |  | 60 / 10 / 2 | 48 / 14 / 2 | 49 / 16 / 1 | 47 / 35 / 1 |

Notes on the lines

- **Quests.** The tasks are small: 8 to 64 items, 1 to 12 kills. House chapters differ: Harkonnen 2.0 / 5.0, Corrino 1.6 / 4.0, Smugglers 1.5 / 3.9, Fremen 1.2 / 3.2, Atreides and Bene Gesserit 1.2 / 3.0.
- **Missions.** 23 are built of 64 planned. Mean 7.9 / 18.5 min for each. The minutes written in the files add up to 18.9 h; the recount gives 3.0 / 7.1 h.
- **Fronts.** Eight lands and five foes, but always the same aim: attack. That is why it is only half varied.
- **Battles.** 45 min at most. One player needs water 120, bread 240, powder 120, sheet 32 and fuel 8.
- **Convoys.** At most 900 blocks at 2.5 blocks a second, so 6 min.
- **Factory orders.** Eight goods, one cycle in five war days. Once the line stands, delivery is identical work.
- **Additions.** One compact dry line without fire answers all 12 tender cards. The dig has one site card, the raid one bunker with four ways in, the council three matters with two cards each.
- **Colony.** One of each of the 51 building families to level 5 takes 73,000 to 95,000 blocks by style (three styles read). About 68 % of the blocks are in level 1 (Atreides style), so later levels bring little new work. The pack itself only asks for town hall 2, a barracks and a council. The rest is the free choice of the player.

**Varied or not.** Of the probable hours, the varied part is 60 of 72 for the builder, 48 of 63 for the explorer, 49 of 66 for the fighter and 47 of 83 for the colony. The colony total is the highest and the least varied.

**A group of four** shares the gathering, so each player has fewer hours. No factor is measured; 0.65 is a guess.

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

## 5. Gaps with the old plan

1. **Unbuilt eras counted at full length.** The plan carries about 118 to 122 h for "six eras and nine chapters". Only two eras exist. At the length found for the additions (28 % of the forecast), the unbuilt part is worth about 27 to 29 h.
2. **Missions.** The older chapters announce 60 to 85 min a way; the steps are worth about 4 to 23 min. The one timed escort took 3 min 11 s for 12 min announced. The newer files (`d1b`, `d2b`) already carry shorter minutes; `c1`, `c2`, `c4` and the first missions of `d1` and `d2` do not.
3. **Great battles and additions.** Battles were put at 5 to 7 h each; the code gives about 0.7 to 2.7 h with the supplies. A tender is 10 to 23 min for 55, a dig 11 to 21 for 80, a raid 6 to 12 for 80: 13 to 28 % of the forecast.

The rule of the plan says to stop under 40 %. All three additions, and most of the older missions, are under it.

**Corrections to make in the other documents**

- `MORE_CONTENT.md`: "playable today 14 / 18 / 14 / 25" was the figure of a quick group of four. Name it so, and point here for one player alone.
- `MORE_CONTENT.md` and `LIVING_STORY.md` section 6: replace the totals of 164 to 168 h and 215 to 223 h.
- Mission files `c1`, `c2`, `c4`, `d1`, `d2`: bring the announced minutes down to the measured ones once section 9 is done.

## 6. What we know least

| Source | Low to probable, widest profile | Why |
| --- | --- | --- |
| Colony | 7.5 to 27.4 h | how far a player wants to build, speed of making blocks |
| Production lines | 4 to 14 h | no line was ever timed with a person |
| Common quests | 5.8 to 14.6 h | time to find goods on a first game |
| Vehicles, ships, rocket | 1.5 to 7 h | guess only |
| Great battles | 1.4 to 5.5 h | supplies made by hand or by a factory |

The only time measured in play so far is the escort of the wounded: 3 min 11 s, by a bot that walks straight on. A person is slower. By how much is not known.

## 7. Ways to more active hours, best yield first

Days and gains are guesses built on the lengths found above. Yield is for the profile that gains most. None of these uses waiting, longer roads, more health points or the same act again.

| Track | Days | Builder | Explorer | Fighter | Colony | Best profile, h a day |
| --- | --- | --- | --- | --- | --- | --- |
| War goods that need new lines (20 goods) | 9 | +30 | +2 | +2 | +8 | 3.3 |
| Fronts: 6 aims x ground x foe | 8 | +6 | +8 | +22 | +8 | 2.8 |
| Colony feeds the war, trades of the town | 8 | +6 | +2 | +3 | +20 | 2.5 |
| Contracts drawn from the catalogue | 6 | +5 | +11 | +9 | +5 | 1.8 |
| Affairs of the town (30 matters) | 7 | +2 | +2 | +2 | +11 | 1.6 |
| Raids and digs from cards (8 plans, 8 sites) | 8 | +2 | +10 | +8 | +2 | 1.2 |
| Operations written one by one (41 left) | 14 | +13 | +13 | +13 | +13 | 0.9 |
| **Probable after all** | 60 | **136** | **111** | **124** | **150** |  |
| Still missing to 200 |  | 64 | 89 | 76 | 50 |  |
| With eras 3 to 6, nine chapters, great works | ? | 169 | 143 | 157 | 181 |  |

The last line adds the unwritten eras 3 to 6, the open chapters and the great works, cut to 28 % of their forecast. That share comes from the additions, so it is a guess here. No day count was made for them. It stays under 200 for all four.

**1. War goods that need new lines.** The front asks for goods whose making differs in kind: wet, hot, several shafts, by-products to use up. 20 goods, 1.5 h of design each.
Lore: carryalls are often short of parts, and windtraps need parts to give water (pages "Carryall", "Windtrap").
Risk: one universal line answers everything, as with the tender today. Each good must break the line before it.
Files: `dune_tender_engine.js`, `dune_orders.js`, `dune_front_engine.js`, recipes, `BALANCE.md`.
Test: time two different goods with one person. Under 45 min for the second, the gain is half.

**2. Fronts with six aims.** Attack, hold, protect the harvest, sabotage, ambush, evacuate; each changes with ground and foe. About 8 good games of each aim at 27 min.
Lore: spotters and the lift of the harvester, desert fighters striking supply lines (pages "Spice mining", "Spotter", "Fedaykin").
Risk: aims that differ only in name; server load.
Files: `dune_front.js`, `dune_front_engine.js`, `dune_convoy_engine.js`.
Test: a third front in one evening. If the player acts as in the first, the aim is not new.

**3. The colony feeds the war.** Trades of the town make what companies and fronts use, and each lack asks for another building or trade.
Lore: water of the town and calm through new windtraps (page "Windtrap").
Risk: it turns into carrying crates. The builder speed is not measured.
Files: `dune_company_engine.js`, `dune_first_colony.js`, `dune_council_cards.js`, `dune_front_engine.js`.
Test: measure 2 of section 9.

**4. Contracts drawn from the catalogue.** Good, client, road, rival and clause are drawn; the clause must change the act.
Lore: trade goods and shares, trade agreements, a smuggler paying a percentage (pages "CHOAM", "Landsraad", "Esmar Tuek").
Risk: the same delivery with new words. Best path for the explorer, still far from enough.
Files: `dune_trade.js`, `dune_trade_engine.js`, `dune_plans_engine.js`, `dune_convoy_engine.js`.
Test: ten contracts in a row, count how many needed another method.

**5. Affairs of the town.** 30 matters at 22 min, with effects that come back later.
Lore: water riots, disputes between Houses (pages "Windtrap", "Landsraad").
Risk: a choice in a window is one minute, not 22. A matter needs an act in the town.
Files: `dune_council_cards.js`, `dune_council_engine.js`.
Test: time three matters from call to end.

**6. Raids and digs from cards.** Eight plans and eight sites in place of one each.
Lore: a race for a spice blow against the worm it calls (page "Spice blow").
Risk: needs new structures, so it is slower to write than cards alone.
Files: `dune_raid_engine.js`, `dune_dig_engine.js`, structures.
Test: `/dune_raid times` over three raids with other ways in.

**7. Missions written one by one.** 41 left, 18.5 min each. The best story and the lowest yield: about 0.9 h a day of writing. Keep them for the turning points, not to fill hours.
Files: `dune_story_*.js`.
Test: measure 5 of section 9.

**Is 200 credible?** Not for a first game, for any profile, with what is planned.

- Colony: the closest, about 50 h short after all seven tracks.
- Builder: about 64 h short. New lines are the only path with a good yield.
- Fighter: about 76 h short. Beyond this, more fights would soon repeat.
- Explorer: about 89 h short, the least credible. The world has 32 kinds of places, and each is short.

Two honest choices for the owner: accept a first figure of about 110 to 150 h a profile, or count 200 h over all the profiles one player tries in the same game. The second is a change of the rule, and nobody has counted the overlap yet.

## 8. Playing again with another House (apart, never in a total above)

- New House chapter: 1.2 to 5.0 h.
- Second ways of the 23 missions: another 3 to 7 h of content, if the other House takes them.
- `LIVING_STORY.md` says 6 to 8 h of new play. The recount allows about 4 to 12 h. The rest of the second game repeats the first.

## 9. The five measures that help most

Commands for an operator. First `/dune_players 1`, at the end `/dune_players auto`. Use a person, not a bot, and the goods really gathered.

1. **First evening of a new player, 2 to 3 h, no help.** Then `python tools/evening_report.py <world folder> --csv`. Settles quests and own base.
2. **Colony, from nothing to town hall 2, and one building from level 1 to 3.** Note active minutes and waiting apart, and blocks a minute of the builder. No command; a stopwatch. Settles the widest gap.
3. **Two production lines.** `/dune_tender test iron_plate.no_water.small_plot`, then a really different good from `/dune_factory`. Read `/dune_mission times` for the tender, a stopwatch for the other. Settles builder hours and track 1.
4. **One front and one great battle.** `/dune_front open atreides imperial_basin`, `/dune_front way`, `/dune_front attack`; then `/dune_battle open`, `/dune_battle way`, `/dune_battle attack`. Do not use `fill`, `skip` or `win`. Then two more fronts, and ask if the third was still new.
5. **Three missions and one raid.** `/dune_mission start wounded force`, `/dune_mission start c1_house palace`, `/dune_mission start d1_caladan banner`, then `/dune_mission times`; `/dune_raid start`, then `/dune_raid times`. Gives the factor between the calculation and a person.

After the measures, change the rates at the top of the script and run it again. Do not write new content before measures 3 and 4: they decide tracks 1 and 2.

## 10. Running the count again

```
python hours_model.py <root of the pack>          all tables of this page
node ops_minutes.js <root of the pack> [--json]   minutes of each mission and way
python colony.py <root of the pack> <style>       blocks of each building level
```

`RATES` holds the rates, `S` the sources, `T` the tracks. The scripts only read.
