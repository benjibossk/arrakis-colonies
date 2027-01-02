# Living villages: towns that know you, and how each House lets you rule one

Status: the part marked **built** in section 9 is in the game and open since 31 December 2026. The rest is design.
Facts come from the local wiki export. **[INV]** marks what we invent because the books say nothing.

## 1. The idea

Every world has a capital, a few towns and some villages, held by the right House for the era.
Each of them remembers each player. Help it and it opens its doors. Help it for long and you may rule it.
How you come to rule is never the same: a Fremen sietch, a Harkonnen district and a Bene Gesserit school do not hand over power the same way.

Three rules that nothing below may break:

1. **What players build is never taken.** Only places made by the world can change hands. A colony founded by a player is never one of them (`LIVING_STORY.md`, section 5).
2. **Nothing is lost while you are away.** No timer, rent or raid takes a village from a chief who is offline.
3. **Capitals are not for sale: they fall only by war.** Service, coin and marriage never give one. A great battle does (`dune_greatbattle.js`), fought on a field outside the city. The city, its merchants and its quests stay as they are; only who holds it changes. Who holds a capital may become the head of their House.

## 2. The places

A planet is a fief given by the Emperor. Outside the Fremen, the wiki never describes a village head: every steward, overseer or bailiff here is **[INV]**, shown as someone appointed by the ruler.

| World | Capital (taken only by war) | Towns that can be taken | Villages and hamlets | Held by |
|---|---|---|---|---|
| Arrakis, era 1 | Carthag, then Arrakeen | the Harkonnen outpost, the smugglers' hollow | sietches, Fremen villages, Windsack | Harkonnen, Atreides, Harkonnen again; the deep desert is Fremen |
| Arrakis, eras 2 and 3 | Arrakeen; Sietch Tabr stays its own place | one new town at the edge of the green [INV] | sietches; Jacurutu and Shuloch in era 3 | Paul, then Alia |
| Arrakis, era 4 | Onn | none | Goygoa, Tuono, Tabur; Museum Fremen | the God Emperor |
| Rakis, era 5 | Keen | none | the poor quarter at the edge of Keen | the priests |
| Arrakis, era 6 | none, the planet is dead | none | none | nobody |
| Caladan | Castle Caladan | one river town [INV] | the fishing hamlet, two more [INV] | Atreides, then Gurney Halleck; Dan from era 5, no ruler named |
| Giedi Prime | Barony | two factory districts [INV] | tram halts, slave quarters [INV] | Harkonnen in era 1 **only**, then Gurney Halleck; Gammu in eras 5 and 6 |
| Kaitain | the Imperial Court | one garden town [INV] | service villages [INV] | Corrino in era 1; the wiki names nobody afterwards |
| Salusa Secundus | none: no town is named | the Corrino workshop [INV] | camps of exiles [INV] | prison world, then Corrino exile |
| Wallach IX | the Mother School | none: the Sisters do not rule in the open | two farms under the domes [INV] | Bene Gesserit |
| Others (Junction, Ix, Tleilax, Buzzell) | their own site | none | none | places to visit, not to rule |

Target: two or three places that can be taken per world, not more. Fewer places with real people are better than many empty ones.

**Names of sietches and naibs.** The wiki gives both lists but rarely says who led which sietch.

| Sietch | Naib | How sure |
|---|---|---|
| Sietch Tabr | Stilgar | stated |
| Jacurutu (Fondak), era 3 | Namri | stated |
| Umbu Sietch, Hobars Gap, Tasmin Sink | Umbu, Hobars, Tasmin | same name, a fair guess |
| Sietch Abbir, Sietch Makab, Coanua Sietch, Sietch of Alhen, Gara Rulen | Bikouros, Rajifiri, Takim, Saajid, Djedida | both names are real, the pairing is ours [INV] |

### Villages of colonists, on every world

Like the villages of the base game, but each one is a real MineColonies colony owned by its House. Three sizes on each world: hamlet, village, town. All names of these villages and of their heads are **[INV]**.

| World | People | Head | How it is taken |
|---|---|---|---|
| Arrakis | Fremen | naib | the challenge or the oath |
| Arrakis | free traders | captain | the shares are bought |
| Caladan | Atreides | steward | the affair |
| Giedi Prime | Harkonnen | overseer | the ledger and the knife |
| Kaitain | Corrino | bailiff | the patent, era 1 only |
| Salusa Secundus | Corrino | warden | the patent, eras 1 to 3 |
| Wallach IX | Bene Gesserit | proctor | never |

- `tools/gen_colony_villages.py` turns our own MineColonies styles into the houses of these villages. The world lays them down with their hut blocks.
- `dune_villages_colonies.js` founds the colony the first time a player comes near, one hut at a time. Far from players nothing is loaded.
- `dune_villages_roads.js` links some close villages (44 chunks at most) by a road made for the world. It is laid near players only, on natural ground, and stops rather than cut a building, water or a cliff. No road between the caves of the free traders. On Caladan, Wallach IX and Kaitain, where villages are rarer, two squares of the grid that touch only by a corner are joined too. A strongpoint (`dune_siege.js`) is never rented where a road runs or will run, and no road is laid over one while it stands.

## 3. MineColonies everywhere? First a mix, then yes for new villages

The table below was the first plan. Orsa and the measures on Arrakis showed that a founding spread over time is cheap, so new villages are now colonies too (section 2). Sietches, camps and the older villages stay as the table says.


What we read in the code of MineColonies 1.1.1451:

- a colony can have no player owner (`setOwnerAbandoned`), and the mod supports that state;
- far from everybody, such a colony is **inactive**: one cheap check every 100 ticks;
- when a player is near, it is **active**: every citizen thinks and walks, and requests are read every 11 ticks;
- our server lets an owner or officer keep the chunks loaded for 20 minutes after a visit;
- raids need an owner or officer online. A colony with nobody in charge is never raided;
- making one needs a real player on the spot, a town hall, and 8 chunks between two colonies.

So the cost is not the number of colonies, it is the number of citizens near players.

| Kind of place | How it is made | Why |
|---|---|---|
| Sietch, hamlet, camp | world structure, a few named NPCs, one line in the village register | many copies exist in an endless desert; one colony each could not be kept |
| Town that can be taken | real MineColonies colony, no owner, 8 to 12 citizens | few of them; people work, sleep and eat by themselves |
| Capital | the city we already have, with its crowd scripts; the name of its holder is kept apart, no block changes | the story needs it still, whoever holds it |

When a player takes a real colony, they become an **officer**, not the owner. MineColonies looks for "the" colony of a player and returns the first it finds: a second owned colony could hide the player's own base. The team's other members become officers too.

## 4. A name in one village

House reputation says what a House thinks of you. **Standing** says what one village thinks of you.
Each player has 0 to 100 points in each village. The **team** total is the sum of its members, up to 100.

| What you do | Points | Limit |
|---|---|---|
| Bring the village's need of the day (water, spice, parts made with Create) | +8 | one a day for each player, by hand or by parcel |
| The same need, twice the goods, in a Create parcel addressed to the village | +12 | it uses the gift of the day |
| Kill an enemy near the village | +1 | 4 a day |
| Later: a contract, a guided convoy, a repaired machine | +3 to +10 | one a day |
| Later: kill one of its people | back to 0 | |

Today a player earns at most 16 a day. No reset, no slow loss.

| Tier | Team standing | What opens |
|---|---|---|
| Stranger | 0 | the need of the day |
| Guest | 15 | rumours |
| Friend | 40 | the trader of the day asks about a third less; a bed: who dies comes back in the village; a guide to the last rumour heard |
| Kin | 70 | the right to claim the village, in its own way |

*Built for the friend* (`dune_villages_friends.js`): two buttons on the card of the chief. The bed holds until the player sleeps elsewhere. The guide gives the way above the hotbar until the place is reached or the next day is over, and the same button sends them away. The price is the discount of the game itself (hero of the village, one second, when the stall opens). Nothing of this for a day after a raid lost. Even with the discount, eight goods cost at least what a crate of them pays.

The need changes each day and is the same for everybody. Many needs are Create goods, so a workshop at home feeds a village: pipes, shafts, iron sheets, andesite alloy. Later, a taken town may receive them by train or by a depot, with nobody present.

## 5. A village that is alive

- **Routines.** Night inside, work by day, market at dawn. Real colonies already do it. NPC villages only need two spots each, day and night, moved when a player is near.
- **Needs.** Said by the chief, then repeated by a passer-by, so that the need is met before the menu. *Built* (`dune_villages_rumours.js`): a passer-by of a colony village speaks once a day to a player who is known there and stays a few seconds.
- **Rumours.** One line a day: a wreck seen, a convoy coming, a neighbour's quarrel. *Built:* the line names a real structure of the world 160 to 900 blocks away, with its direction and distance, found from the seed without making any ground. Going there earns 4 of standing in the village which spoke of it, once for each place. The great places of the story are never told. A village with nothing around it keeps the old sayings. Events are not built.
- **Visits.** A trader, a Sister or a tax officer stays a day. One visitor at a time in each village. *Built for the seven towns:* each day a trader from another world stands in the street of the steward and sells a few goods for solaris (`TOWN_GUESTS`). Small stock, new tomorrow, always dearer than what the freight pays.
- **Attacks.** Only when a player is there, never more than one a day, and the village never dies. Losing costs a day of trade. *Built for every people* (`dune_villages_raids.js`): one village in three each day, when a player who is known there has stood near the chief for half a minute. Twenty seconds of alarm, then four minutes at most against a rival House or brigands; two guards of the village fight with the players. Held: standing, a few goods, and the people speak of it for ten days. Lost: no gifts, no share and no trader for a day. Who falls is carried back beside the leader once in an attack, with ten seconds of protection; a second death is not forgiven. Around a cave the enemies wait outside. Never in peaceful, during a war or a duel, and nothing is broken.
- **Memory.** After a takeover the people say so: they greet the chief, and speak of the one before. *Built:* the last change is kept (beaten, sworn, dead or gone) and a passer-by speaks of it, in turn with the need.

Limit: at most 12 living NPCs of ours around one player, no scan every tick.

## 6. The ways to power

### Fremen: the challenge (built)
A sietch is led by a **naib**. The usual way to become naib is to call out the one in place and kill them. Stilgar took Tabr that way.

1. Be known: 40 points of your own, 70 with the team. The Fremen do not let a stranger ask.
2. Speak to the naib and call them out. No shield, no stillsuit: the fighters of the books wear no stillsuit, because the loser's water goes to the winner. The ban on shields is our reading.
3. A ring, a crysknife, the tribe told of it. Nobody else may strike.
4. You win: you are naib. You lose: you live and keep every item. It costs 10 points in this village, and 3 game days before the next challenge.

**The rule changes with the era.** Paul later refused to call out Stilgar: one does not break one's own knife before a battle. Stilgar kept his sietch and became his vassal.

| Era | The challenge | The oath |
|---|---|---|
| 1 | to the death | not yet known |
| 2 and 3 | until one yields; the old naib lives and serves beside you | 90 points with the team, no fight at all |
| 4 to 6 | none: the Fremen are a museum, then gone | none |

**The household.** After a duel to the death the rooms of the dead pass to the winner, and with them their family, as Harah and her children came to Paul. We treat this with respect: they are people in mourning. They keep their home. The winner owes them food, water and protection. They are never a reward, never a possession, never a romance. The dead naib gets a funeral, not mockery.

Sietch Tabr is never taken: it is Stilgar's.

A sietch taken by a player can be taken in turn: see section 7.

Today every sietch of the pack is placed with Stilgar as its naib. Once villages are open, only Tabr keeps him: each other sietch gets a naib with a name and clothes of their own. Closed again, it shows Stilgar as before.

### Atreides: the Duke's trust (built, eras 1 to 3)
A **steward** [INV] answers for a fishing hamlet of Caladan, or for the hall of a chief. Nobody fights for a village here.

1. Be known: 40 points of your own, 70 with the team.
2. Ask what troubles the village: fish vanish from the stores, and three people hold a key.
3. Ask two fishers. Each saw one thing. The two clues together leave a single name. The answer changes with the player and the day.
4. A wrong name costs 10 points and 3 days. The right one earns a letter, to carry to the Atreides officer near the spaceport. The Duke answers; after the betrayal, Gurney Halleck.
5. Come back: the steward gives you the keys and stays beside you. No blood.

Another team takes the village the same way, with an affair of its own.

### Harkonnen: the quota and the knife (built, era 1 only)
An **overseer** [INV] runs a works of Giedi Prime and lives by numbers. The need of the day is called a quota. Only brigands killed nearby count: nobody is praised for killing the soldiers of the House.

1. Be known: 40 and 70, as elsewhere.
2. Ask to see the ledger: four shifts, what each made, sent and scrapped. One line does not add up. A wrong shift costs 10 points and 3 days.
3. With the proof in hand, choose:
   - **the knife, now.** The overseer fights well, yields and lives, and keeps the books for you;
   - **a word to the Baron.** Carry the ledger to the Harkonnen officer near the spaceport. The overseer is drugged before the fight, which is easier and to the death. A clerk speaks for the works afterwards.

After era 1 no Harkonnen rules anywhere: these villages wait, and count for nobody.

### Corrino: the patent (built, not seen in game yet)
A **bailiff** on Kaitain, a **warden** on Salusa Secundus. The usual standing is asked, plus 10 of reputation with House Corrino. Then a Sardaukar tries you, and yields in the end. Against a player who holds the patent, a Sardaukar answers for them. On Kaitain only in era 1. The tax and the couriers are not built.

### Smugglers: the shares (built, not seen in game yet)
Nobody fights for a cave. The usual standing, then 200 solari paid at once, or 350 when a player holds the shares. The captain stays and works for you. Crew votes and rival captains are not built.

### Bene Gesserit: the lesson (built, not seen in game yet)
A village of the Sisterhood is never taken, in any era. The need of the day earns four bottles of experience, once a day. The hand behind the chair (an adviser placed near another chief) stays an idea: it needs the consent of players.

### An enemy village: siege or betrayal
A village of an enemy House cannot learn to love you in the open. Two ways, only for villages made by the world and held by no player:

- **Siege.** Cut its supply, break its guard post, then face the head of the village. Nobody unarmed is a target.
- **Betrayal.** Wear its colours, serve in secret, open a gate at night. Quieter and longer, and your own House may learn of it.

Afterwards the village starts from "stranger". A conquered place must still be won.

## 7. Several players, one player

- **A village belongs to a chief, and the chief's team shares it.** Any member may do the duty and take the day's share.
- **Each one's part is kept.** Points belong to the player. Leave a team and you take yours with you.
- **Only one fights.** The others watch. They cannot strike and nobody can strike them.
- **Several claimants.** First to win, first served. One fight at a time in a village. Others keep all their points.
- **A village that has a chief can be taken.** The same standing is asked. The claimant fights a champion of the village, never the absent player: a player is not made to fight. On Caladan it is an affair, not a fight. At most one attempt a week in each village, and none in the 7 game days after a taking. The former chief is told, even at their next visit, and keeps their standing and gifts.
- **Three villages** at most for one team, of any kind.
- **Alone,** everything is possible: 70 points are nine deliveries, fewer days with some defence.
- **Defeat** costs 10 points in that village and 3 game days of waiting. Never an item. Only the duels of a village spare the loser this way.
- **Paid once.** The reward for a takeover is given a single time for each village, whoever takes it, so two friends cannot pass it back and forth.
- **Stepping down** is free. The village chooses a new head and keeps its memory of you.

## 8. What a chief gains and owes

| | Gains | Owes |
|---|---|---|
| Sietch | a title, one small share of spice and water a day | the day's need first |
| Atreides hamlet | fish and wood | the day's need first |
| Harkonnen works | iron and andesite alloy | the quota of the day |
| Corrino village | gold and bread on Kaitain, iron and bread on Salusa | the day's need first |
| Free traders' cave | spice and a literjon of water | the day's need first |
| Bene Gesserit | no chief: experience for each need brought | nothing |

No duty done, no share that day. That is the whole punishment. The share is small on purpose: never a farm. A town gives it twice, a capital three times.

## 9. What exists, and the order of work

**Built, open by default** (`tools/test_villages.js`):

| File | What it holds |
|---|---|
| `dune_villages_engine.js` | the register, standing, needs, refusals, numbers |
| `dune_villages_houses.js` | what changes from one House to another |
| `dune_villages_mercy.js` | the loser of a village duel lives |
| `dune_villages.js` | the card, gifts by hand or parcel, duels, the chief |
| `dune_villages_people.js` | placing the steward and the overseer, the affair of Caladan |
| `dune_villages_harkonnen.js` | the ledger, the knife, the word to the Baron |
| `dune_villages_colonies.js` | villages of the world which become colonies |
| `dune_villages_roads.js` | the roads between them |
| `dune_villages_escort.js` | the caravan of the day: a walk on a road with three loaded animals, one or two ambushes, and pay by what is left of the load (`tools/test_village_escort.js`) |
| `dune_villages_others.js` | the patent, the shares, the lesson of the Sisters |
| `dune_villages_town.js` | the real MineColonies towns: one of House Atreides on Caladan, one of House Harkonnen on Giedi Prime, one of House Corrino on Kaitain, one of the Bene Gesserit on Wallach IX, one garrison of House Corrino on Salusa Secundus, one great sietch of the Fremen and one port of the smugglers on Arrakis |
| `dune_rally_engine.js`, `dune_rally.js` | the great rally: the role of each village (section 10) |

**Seats.** Halls of three sizes (village, town, capital) stand on Caladan and Giedi Prime. Our script puts the chief, the guards and the folk there when a player comes near, and brings back a chief who is missing. They appear only in chunks made after this version. The fishing hamlets of Caladan and the factories of Giedi Prime are villages too.

**The towns.** Each is born alone, once in a world: a fishing town on Caladan, a works on Giedi Prime, a garden town on Kaitain (one axis: two slabs at the gate, water between cypresses, the hall), a school town on Wallach IX (a round cloister with still water between two stone needles, the hall, the library, the school), a garrison on Salusa Secundus (a review court between two high walls, a school of arms on each side, no water and no inn), a great sietch on Arrakis (a bowl of sand between hollow rocks, and in the middle the ring where the naib is challenged), a port of the smugglers on Arrakis too (a ship on its pad, the hall behind it, stacked boxes, a warehouse with its courier). The two towns of Arrakis are looked for one after the other, and stand at least 256 blocks apart. When somebody is on the planet, the script looks at three places every ten seconds, 350 to 900 blocks away. It reads the shape of the land without making any chunk. On a dry, level place it makes the chunks one by one. It goes elsewhere if the ground was lived in, built on or claimed, or if a player is within 200 blocks. After 600 places it gives up. Once in a session, players on that planet who have never seen its town are told its name and where it is. A town deleted by an operator does not come back alone. An operator can also stand on open, flat ground and type `/dune_villages town`, with the same refusals for water, slopes and land near another colony. The script founds a colony owned by House Atreides (a name, not a player), with 14 citizens who come by themselves. The town of the Atreides has 10 huts and a pond for the fisher. The works of the Harkonnens have 13 huts (among them a warehouse, a courier, a mine, a smeltery and two guard towers), black ground, three smoking stacks and no water at all. The chief of the town is an officer: they build, open huts and give work, but cannot take down a hut. Officers normally may type `/minecolonies colony setowner`, which skips every setting; in this town that right is removed, so nobody can take the colony with a command. When the gate closes or the chief leaves, the rank goes back to neutral. There are no raids in the town.

**Names [INV].** Every steward, overseer, heir, village of Caladan and works of Giedi Prime in `dune_villages_houses.js` is ours.

Players use the buttons of the chief, or `/dune_village`. Operators: `/dune_villages on`, `off`, `state`, `set <points>`, `free`, `rule <name> <number>`, `town`.

Next, in this order:

1. See the Fremen, Atreides and Harkonnen ways in game, then open them.
2. See Corrino, the free traders and the Sisterhood in game.
3. See the towns of Giedi Prime, Kaitain and Wallach IX in game, then make one for the other Houses, each on its planet.
4. The hand behind the chair for the Bene Gesserit: it needs villages held by others.

**Proved on a throwaway dedicated server, with one test player and no game window:** a colony owned by a House is made without a player owner, our buildings are registered as its huts, citizens come, take jobs and work (fish caught, wood cut), and a restart keeps it all. A town works only while a player is close: loaded chunks alone are not enough. Average server tick: 2.6 ms with nothing, 5.7 with one player and an inactive town, 5.9 to 6.5 with one player and 14 citizens.

**Measured with four test players in the Atreides town (14 citizens):** 1.5 ms a tick with nobody, 4.3 with one player, 4.6 with four, and no stop longer than 250 ms.

**Not proved:** several real clients in a town at once.

## 10. The great rally

A village where a team stands at 40 or more, or which it leads, takes one role. The team asks the chief in person, on the card of the village. The counsellor shows the whole rally: which villages, which role, where goods wait.

| Role | Gives each day | Costs |
|---|---|---|
| Spice (Arrakis) | 10 spice | 4 soldiers fewer in its company |
| War | 4 soldiers more, rested a war day sooner | no goods |
| Green desert (Arrakis) | 2 literjons of water, 1 mesquite sapling, the desert one stage greener within 160 blocks | 2 soldiers fewer, and a quarter less spice for each spice village within 1500 blocks |
| Fields (other worlds) | 12 bread | 2 soldiers fewer |

- **A village keeps three days of goods.** A team that is away longer loses nothing else, and is never punished for it.
- **A role lasts three days at least.** After that the team may choose again.
- **Several teams:** those who chose keep the choice while the village likes them as much as the others. Each team that is trusted takes its own goods.
- **Steps** at 3, 6 and 9 villages: 10% more goods and one more soldier for each company at every step, and the server hears of it once.
- The numbers are in `dune_rally_engine.js`, compared with the guide by `tools/test_rally.js`.

Operators: `/dune_rally on`, `off`, `state`, `reset`, `day <n>`.
