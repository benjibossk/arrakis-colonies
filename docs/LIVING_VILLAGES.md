# Living villages: towns that know you, and how each House lets you rule one

Status: design. Only the part marked **built** in section 9 exists, and it is closed until it has been seen in game.
Facts come from the local wiki export. **[INV]** marks what we invent because the books say nothing.

## 1. The idea

Every world has a capital, a few towns and some villages, held by the right House for the era.
Each of them remembers each player. Help it and it opens its doors. Help it for long and you may rule it.
How you come to rule is never the same: a Fremen sietch, a Harkonnen district and a Bene Gesserit school do not hand over power the same way.

Three rules that nothing below may break:

1. **What players build is never taken.** Only places made by the world can change hands. A colony founded by a player is never one of them (`LIVING_STORY.md`, section 5).
2. **Nothing is lost while you are away.** No timer, rent or raid takes a village from a chief who is offline.
3. **Capitals are not for sale.** They belong to the story. You gain a name there, not the throne.

## 2. The places

A planet is a fief given by the Emperor. Outside the Fremen, the wiki never describes a village head: every steward, overseer or bailiff here is **[INV]**, shown as someone appointed by the ruler.

| World | Capital (never taken) | Towns that can be taken | Villages and hamlets | Held by |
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

## 3. MineColonies everywhere? No: a mix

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
| Capital | the city we already have, with its crowd scripts | the story needs it still |

When a player takes a real colony, they become an **officer**, not the owner. MineColonies looks for "the" colony of a player and returns the first it finds: a second owned colony could hide the player's own base. The team's other members become officers too.

## 4. A name in one village

House reputation says what a House thinks of you. **Standing** says what one village thinks of you.
Each player has 0 to 100 points in each village. The **team** total is the sum of its members, up to 100.

| What you do | Points | Limit |
|---|---|---|
| Bring the village's need of the day (water, spice, parts made with Create) | +8 | one a day for each player |
| Kill an enemy near the village | +1 | 4 a day |
| Later: a contract, a guided convoy, a repaired machine | +3 to +10 | one a day |
| Later: kill one of its people | back to 0 | |

Today a player earns at most 12 a day. No reset, no slow loss.

| Tier | Team standing | What opens |
|---|---|---|
| Stranger | 0 | the need of the day |
| Guest | 15 | rumours |
| Friend | 40 | later: better prices, a bed, a guide |
| Kin | 70 | the right to claim the village, in its own way |

The need changes each day and is the same for everybody. Many needs are Create goods, so a workshop at home feeds a village: pipes, shafts, iron sheets, andesite alloy. Later, a taken town may receive them by train or by a depot, with nobody present.

## 5. A village that is alive

- **Routines.** Night inside, work by day, market at dawn. Real colonies already do it. NPC villages only need two spots each, day and night, moved when a player is near.
- **Needs.** Said by the chief, then repeated by a passer-by, so that the need is met before the menu.
- **Rumours.** One line a day: a wreck seen, a convoy coming, a neighbour's quarrel. Later each one leads to a real place or event.
- **Visits.** A trader, a Sister or a tax officer stays a day. One visitor at a time in each village.
- **Attacks.** Only when a player is there, never more than one a day, and the village never dies. Losing costs a day of trade.
- **Memory.** After a takeover the people say so: they greet the chief, and speak of the one before.

Limit: at most 12 living NPCs of ours around one player, no scan every tick.

## 6. The ways to power

### Fremen: the challenge (built)
A sietch is led by a **naib**. The usual way to become naib is to call out the one in place and kill them. Stilgar took Tabr that way.

1. Be known: 40 points of your own, 70 with the team. The Fremen do not let a stranger ask.
2. Speak to the naib and call them out. No shield, no stillsuit: the fighters of the books wear no stillsuit, because the loser's water goes to the winner. The ban on shields is our reading.
3. A ring, a crysknife, the tribe told of it. Nobody else may strike.
4. You win: you are naib. You lose: you live, you keep everything, and may ask again the next day.

**The rule changes with the era.** Paul later refused to call out Stilgar: one does not break one's own knife before a battle. Stilgar kept his sietch and became his vassal.

| Era | The challenge | The oath |
|---|---|---|
| 1 | to the death | not yet known |
| 2 and 3 | until one yields; the old naib lives and serves beside you | 90 points with the team, no fight at all |
| 4 to 6 | none: the Fremen are a museum, then gone | none |

**The household.** After a duel to the death the rooms of the dead pass to the winner, and with them their family, as Harah and her children came to Paul. We treat this with respect: they are people in mourning. They keep their home. The winner owes them food, water and protection. They are never a reward, never a possession, never a romance. The dead naib gets a funeral, not mockery.

Sietch Tabr is never taken: it is Stilgar's.

Today every sietch of the pack is placed with Stilgar as its naib. Once villages are open, only Tabr keeps him: each other sietch gets a naib with a name and clothes of their own. Closed again, it shows Stilgar as before.

### Atreides: the Duke's trust
Never a murder: killing a steward closes this path for good in that village.
Serve until the village speaks for you, clear up one crime there (find who sells the fish stores), then see the Duke, or after him Gurney Halleck. You are named **steward**. You owe an open table: food for the hamlet, and to come when it calls.

### Harkonnen: the quota and the knife (era 1 only)
An **overseer** lives by numbers. Beat the quota of the district for several days, find the false figures of the overseer, then choose: sell them to the Baron, or keep them and make the overseer yours. If they resist, it ends in the arena. You owe a quota. Miss it and nothing is lost, but the Baron's man comes to talk. After era 1 no Harkonnen rules anywhere.

### Corrino: the patent
A **bailiff** holds a sealed patent from the Emperor. Win the Court's favour, pass a trial against a Sardaukar who yields, receive the patent. Rank counts more than love here: House reputation weighs more than standing. You owe a tax and a clean road for the couriers.

### Smugglers: the shares
A hollow belongs to those who hold its **debts**. Buy shares with contracts and solari, then the crews vote. The rival captain may be bought, scared or fought. If they lose they leave with their ship and may come back as a client. You owe a share to every crew.

### Bene Gesserit: the hand behind the chair
You never rule. You choose who does. Pass the test of self-control, place an adviser near a chief of another House, and share what that village hears. If the chief is another player, nothing changes hands without their consent. If you are found out, you lose the place, not your standing elsewhere.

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
- **A village that has a chief** cannot be taken by another team. Later: only if the chief is online and accepts a challenge.
- **Alone,** everything is possible: 70 points are nine deliveries, fewer days with some defence.
- **Defeat** costs one day of waiting. No item, no point, no reputation.
- **Paid once.** The reward for a takeover is given a single time for each village, whoever takes it, so two friends cannot pass it back and forth.
- **Stepping down** is free. The village chooses a new head and keeps its memory of you.

## 8. What a chief gains and owes

| | Gains | Owes |
|---|---|---|
| Sietch | a title, one small share of spice and water a day | the day's need first |
| Atreides hamlet | fish, wood, a harbour | an open table |
| Harkonnen district | metal, parts | the quota |
| Corrino town | silk, glass, a pass at Court | the tax |
| Smugglers' hollow | cheap contraband | a share for the crews |
| Bene Gesserit | secrets, one warning a day | silence |

No duty done, no share that day. That is the whole punishment. The share is small on purpose: never a farm.

## 9. What exists, and the order of work

**Built, closed by default** (`dune_villages_engine.js`, `dune_villages.js`, `tools/test_villages.js`): the register, standing by village, the need of the day, defence points, tiers, a rumour a day, the naib's challenge by era, the oath, the chief's share, stepping down.

Players use the buttons of the naib, or `/dune_village`. Operators: `/dune_villages on`, `off`, `state`, `set <points>`, `free`.

Next, in this order:

1. See the Fremen slice in game, then open it.
2. A steward NPC in the Caladan hamlet and the Atreides path.
3. One real MineColonies town as a trial, measured with 1 and 4 players, before making others.
4. Smugglers, Harkonnen, Corrino.
5. Bene Gesserit last: it needs villages held by others.

**Assumed, not proved:** what a real colony without an owner costs next to players, and whether our buildings can be registered as MineColonies huts without a player placing them.
