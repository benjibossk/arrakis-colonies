# The war of the Houses

Each House is played by the game itself. It holds lands, raises troops, attacks, and walks towards a supreme aim taken
from the books. Players obey the House they have sworn to, or sell its orders to another one.

- Rules: `server/kubejs/server_scripts/dune_war_engine.js` (no game call, tested by `node tools/test_war.js`).
- In the game: `dune_war.js`; raids `dune_raids.js`; camps `dune_camps.js`.
- Cards: #160 (design), #161 lands and spice, #162 the Houses, #163 obey or betray, #164 Bene Gesserit, #165 aims.

## A day of war
One turn every 20 minutes of play. The clock stops when nobody is online: no land is lost while everybody sleeps.
1. Each House receives troops from its home world, which is never cut off, plus those its spice pays for.
2. At most two Houses attack. Each prefers a rich land, badly held, owned by a rival close to its aim.
3. The Sisterhood places a sister, loses one, or ruins the plan of the House that leads.
4. Every gauge moves, the news are told in the chat, each House gives its order of the day.

## Supreme aims
| House | Aim | What moves the gauge | Source |
|---|---|---|---|
| Atreides | Unite the desert behind the Duke | Lands held by them and by the Fremen, Arrakeen | Leto's "desert power" |
| Harkonnen | Buy the throne with spice | Spice of the lands held | The Baron's plan for Feyd-Rautha |
| Corrino | No House outgrows the throne | Faster while no rival holds more than three lands | Shaddam's fear of Leto |
| Fremen | Make Arrakis green | Lands held; the greener, the less spice for everybody | Liet-Kynes |
| Smugglers | Own the trade the Guild does not see | Lands held, and every day of battle | Staban Tuek, Gurney |
| Bene Gesserit | A sister beside every ruler | Sisters in place; they never hold land nor fight | The breeding program |

## The last act of a House
When a player has finished the story of the House and its gauge reaches 60, the last act opens (`dune_acts.js`). Winning it
reaches the aim at once. A House that plays no last act still wins at 100, by its orders.

## Three sisters hold a court

- A House with three sisters that reaches its aim (by the war, its last act or its great battle) wins for the
  Sisterhood: the Bene Gesserit rule, the chat says which House reached its aim and why the victory is theirs.
  One sister stays at that court, its gauge falls back to 40. The Sisterhood can still win by its own gauge.
- From two sisters on, the players of the House are warned (login, every dawn, `/dune_war`) and their order of the
  day is to send one away: the 16 solari the Sisterhood pays to place one, against the 24 of any order.
- No sister is placed with a House that has three; a Sisterhood order naming it is moved to another court, unpaid.
- Balance, 1000 simulated wars of 500 days with nobody playing (before > after): first triumph by the Sisterhood
  8 % > 9 % (11 % with the leaders), all its triumphs 24 % > 13 %. To get there: a sister placed 20 % of the days
  (22 % before), 10 % more chance of unmasking when three share a court, pace 0.76 (0.53 before).

## A triumph does not end the game
At 100 the House dominates: titles, a reward for the players who served it (kept for those who were away). Its gauge falls
back to 40, the others lose 15, and for 10 days every House may attack the winner. Then the war goes on.

## Obey or betray
- The order: slay six soldiers of a rival, deliver spice, supply the troops, or for the Sisterhood pay for a new sister.
- Obeying moves the gauge by 2 points, shared by square root between the players of that House online, so that
  two friends weigh more than one but not twice as much.
- A House whose foes include Harkonnen may instead be told to burn the Baron's hidden spice store on Giedi Prime
  (`dune_war_burn.js`): flint and steel, 72 solari for the two Guild fares, and Harkonnen has 6 troops fewer. The store
  does not officially exist, so its soldiers cost no reputation.
- A dose of sapho (`dune:sapho`) has the House Mentat tell the next day's battles. The day is drawn from a seed kept
  with the war, so the forecast is exact unless orders obeyed or sold in the meantime change the figures.
- Selling the order moves another House instead, pays better, and has a 35 % risk of being found out (reputation, public
  shame). One order a day, obeyed or sold.

## Balance (test_war.js, 200 wars)
- Without players, each of the six Houses wins about one time in six, first around day 250.
- A House served every day wins around day 45, so 15 h at best; about 25 h with a normal pace.
- `node tools/test_war.js 200 400 --tune` prints new `pace` values after a change of rules.

## Consequences in the world
- The House that raids a colony is a foe in the war, chosen by its strength. Harkonnen and Corrino colonies are raided by
  Atreides, Fremen or smugglers, never by each other.
- On Arrakis, the more lands a House holds, the more of its camps appear.

## Defaults taken, open to change
- A home planet cannot be lost.
- A player keeps one oath, and may break it once: after five orders sold to the same House (`war_leaks_<house>`), that House
  offers a new oath (`dune_defection.js`). The old House falls to -60 of reputation, its story closes, and 3 points of the
  war aim change hands. Nobody can defect twice.
- Friends of different Houses play together: each one has their own order.

## The price of spice (#161)
Spice follows the war. The measures of the eight lands of Arrakis add up to 26; the caravans read who holds them.

| State | When | Caravan pays for 4 spice | Caravan sells 4 spice for |
| --- | --- | --- | --- |
| cheap | no power holds more than 10 measures | 9 solari | 11 solari |
| normal | in between | 10 solari | 12 solari |
| dear | one power holds 13 measures or more | 11 solari | 14 solari |

Over simulated wars the state is normal about half of the time, dear and cheap about a quarter each. Buying is never
cheaper than the best selling price. The CHOAM factor keeps its fixed rate (4 spice for 8 solari). The price and its
reason are told when a caravan comes, at the CHOAM counter, on the board and at dawn when they change.

## The board of who holds what (#161)
`/dune_war worlds`, also a button under `/dune_war`, at login and at the CHOAM counter: the eight lands of Arrakis with
their holder and what was taken or held today, the price of spice, and the five other worlds, which cannot be taken.
