# Living story: armies, supply, Houses that decide, and the books

Written 2026-12-25. This page answers the owner's questions: how long the pack lasts, whether an AI can lead each House, whether a group can play through all the books, and how supply and armies of soldiers can decide the war. It adds to [GAMEPLAY_DESIGN.md](GAMEPLAY_DESIGN.md) and [HOUSE_WAR_DESIGN.md](HOUSE_WAR_DESIGN.md). The acts, locks and pace decided there stay valid, with one change: the end of the story now needs an army (section 3.6).

How sure is each figure:

- **(M)** measured: counted in the files, or printed by a test run.
- **(C)** calculated by a model of the repository (`tools/test_war.js`, `tools/balance_model.py`). Nobody has played it.
- **(E)** estimated. Issue #147, an evening of play with a watch, must replace these figures.

This is an unofficial fan project. It uses ideas, facts and names of the novels. Every text is written by us: nothing is copied from the books or the films. "Soldiers" always means NPC soldiers.

Effort: **S** one script or one table, **M** a new system on top of existing files, **L** new worlds, models or Java code.

## 1. In short

1. The pack has a story of 20 to 30 hours, then repeats small tasks. Builders and boss fighters run out first.
2. **The war is won by armies.** Players raise, equip, carry and direct soldiers. Their own skill is not enough to finish the story. A player alone can do it too, with a larger share of soldiers lent by the House.
3. **Supply comes before the leaders.** A leader with nothing to command only writes chat lines. A front gives work to the factory, the pilot and the fighter on the same evening, and later gives the leaders something to decide.
4. The leaders of the Houses should be **scripted**, free and offline. A language model must not decide anything.
5. Players command groups of soldiers with four orders, and conquer the lands of the war map. We recommend our own soldiers, which exist as patrols, and no new mod (section 3.9).
6. The books become six eras. The base, the machines and the colony are kept from one era to the next. [BOOKS_COVERAGE.md](BOOKS_COVERAGE.md) compares the plan with all the books and adds nine chapters and 64 operations. **200 hours is a minimum**, and it is not reached: 114 to 143 hours by default for one player alone with the six eras built, probable reading ([HOURS.md](HOURS.md)); then an endless game (E).
7. Difficulty follows an average number of players, is frozen for each battle, and can be fixed by the host.

## 2. Hours today

### 2.1 What is counted

| Fact | Value | Source |
| --- | --- | --- |
| Quests in the book | 185: 79 common, 106 in the six House chapters | (M) `pack/config/ftbquests` |
| Quests one player can see | 94 to 99 | (M) |
| Main story | 30 h alone, 25 h for two, 20 h for four | (E) `GAMEPLAY_DESIGN.md` |
| Last act of a House opens | after 14 to 17 h with one sworn player, 8 to 9 h with four | (C) `balance_model.py` |
| Supreme aim of a House, orders alone | 27 to 30 h with one, 13 to 15 h with four | (C) `balance_model.py` |
| War with no player orders | first winner on day 261 (median), about 87 h of play | (C) `test_war.js` |
| One war day | 20 minutes of play, stopped when nobody is online | (M) `dune_war.js` |

### 2.2 Per profile

Hours from the first minute until the profile has nothing new to do. The main story is included. Free building for its own sake is not counted. All (E).

| Profile | Alone | Four players | Where it runs out |
| --- | --- | --- | --- |
| Create builder | 30-35 | 20-25 | Nobody buys what a factory makes. A supply order asks for 8 iron ingots |
| Explorer and trader | 35-40 | 25-30 | After one visit to each world, the runs are the same and the four schematics are owned |
| Boss fighter | 30 | 20-22 | One large boss, the Warden, in chapter c10. Then duels, the arena, the Jihad and Enfeil, 5 to 7 h in all |
| Colony builder | 45-60 | 35-45 | MineColonies carries it alone. The story hardly uses the colony (`VISION.md`, gap 3) |

### 2.3 Per House

House hours are inside the main story, except the end of the war. The hours suppose 15 minutes a quest and one hour for the last act (E), rounded.

| House | Quests (M) | House hours | What is thin afterwards |
| --- | --- | --- | --- |
| Atreides | 20 | 6 | After the Jihad, only the daily order |
| Harkonnen | 18 | 5-6 | After the arena, no use for its industry |
| Corrino | 15 | 5 | Votes and shares, little action |
| Fremen | 16 | 5, plus Enfeil 1-2 | Has the longest end, if Enfeil works in play |
| Smugglers | 19 | 6 | Three prices for the same run |
| Bene Gesserit | 18 | 5-6 | No troops, so no part in battles |

A second game with another House brings about 6 to 8 new hours, not 25 (E).

## 3. Supply and armies

### 3.1 The idea

The war engine already moves eight lands between Houses, but only as figures in the chat. The front gives one of these moves a place, a depot, a list of needs and a battle.

| Profile | Its part |
| --- | --- |
| Create builder | Makes parts, ammunition, bread, fuel, guns, in quantity |
| Explorer, pilot | Carries goods and soldiers, scouts, flies during the battle |
| Fighter | Breaks assaults, plants charges, kills the captain |
| Colony builder | Trains the soldiers and feeds them |

| Kind of battle | When | Length | Batch |
| --- | --- | --- | --- |
| **Operation** | Any time, one at a time | 10-15 min | 1 |
| **Great battle** | A milestone of an era, the end of a House story | 30-40 min | 2 |

### 3.2 What an army consumes

| Need | Item | Made by | If it is missing |
| --- | --- | --- | --- |
| Water | purified water bottle | windtrap | Soldiers have half their health |
| Food | bread | colony farm, Create mill | Soldiers do not recover between waves |
| Ammunition | gunpowder | crafting, smugglers | No soldier shoots, guns are silent |
| Parts | iron sheet | Create press | No walls at the posts, broken guns stay broken |
| Fuel (batch 2) | spice fuel | `dune_recipes.js` | No vehicles, no evacuation |

Per squad of 3 and per wave: 1 water, 2 bread, 1 gunpowder. Each shortage has one visible effect. The card says before the battle what will happen.

**Transport.** The depot is a normal container. Anything that fills a container should work: a hand, a hopper, a Create funnel, a train station beside it, a ship that lands next to it. The script takes what is needed at once, so nothing can be stolen. No new cargo system is needed.

**Convoys (batch 4).** A player may declare a convoy. It pays 50 % more and the enemy knows its road: one ambush, made with the camp guards of `dune_camps.js`. An undeclared delivery is safe and pays the normal price. The risk is a choice.

**As built (batch 4, `dune_convoy_engine.js`, `dune_convoy.js`, `dune_field.js`; a convoy and a restart tried in game by one tester).** Where this differs, the code is right:

- One convoy at a time for each House (a player with no House has their own), for the front depot or an outpost. There is no other limit: with seven Houses there are few carts, one walk over the entities serves them all, and the soldiers share the limit of 120. Players load real goods (400 at most); they are taken from them at that moment.
- The cart is a buggy moved by script at 2.5 blocks a second, because an NPC cannot drive. It waits when no friend is near: an enemy player alone can neither move it nor lose it.
- The raiders are House soldiers, not the camp guards. Their number follows the players present, the difficulty and the load; each squad of escort (two at most) takes a fifth away.
- A lost convoy gives half of its goods back to those who loaded them. A convoy left on the road for 2 war days, or not sent within 10 minutes, goes home and all the goods come back, also after a restart. Left during an ambush, it counts as lost: walking away saves nothing.
- Going to an outpost it pays each player a sixth of the value in solari instead of front pay.

**Fronts that move.** A victory moves the depot to the next land and keeps half of the unused stock. A land won but not supplied for 10 war days loses its men, and the enemy may take it back. That is the only thing lost, never a player's property.

### 3.3 Why players alone cannot win

The rule must have a reason the player can see. A battlefield has **posts**, and only soldiers can hold them, three per post. While a post is empty the enemy keeps sending men through it, so the battle does not end. Players go where the line breaks.

| Where soldiers come from | Cost | Condition | Batch |
| --- | --- | --- | --- |
| House levy | Free, taken from the House's troops (`pool`) | Reputation 10 | 1 |
| Mercenaries, a squad of 3 | 24 solari | None: the path for a player alone | 1 |
| Fremen allies | 8 water bottles a squad | Fremen reputation 20, Fremen not the enemy | 3 |
| Colony barracks | Food | A barracks in the colony; its level is read from the building named `barracks` (not tried in game) | 4 |
| Officer turned to your House (`dune_officers.js`) | The one already captured | Leads one squad, which gets 25 % more health | 4 |

Colony guards never leave and never die at the front: the barracks only decides how many recruits you get.

**As built (batch 4, `dune_company_engine.js` and `dune_company.js`; not tried in game).** `/dune_company` shows the card.

- `/dune_company levy` turns 24 bread and 8 purified water into one muster order of your House (mercenaries for the Bene Gesserit). You must stand within 128 blocks of a colony you manage.
- Squads per war day and colony: 1 at barracks level 1 or 2, 2 at 3 or 4, 3 at 5.
- The officer you turned leads your first squad of each front operation of his House. If that squad is lost he is wounded for 5 war days, never dead. One officer per player, and he does not go to great battles.

**Named soldiers (`dune_veteran_engine.js`, `dune_veteran.js`; the first part was tried twice in game by a bot helped with commands, never by a player who walks and fights unaided; the camps, the brother under cover and everything added after it are only tested without the game).** `/dune_vet` shows your men. A soldier of your squad earns a name, a trait and a scar by what he really did in a front battle that you led.

- Twelve men at most **for each player**, two of a trait at most. Names come from the House of the soldier. They are our own: none is a person of the books. One named man at most in a squad, two at most walking with one player.
- A trait changes an order, never a number:

| Trait | Earned by | What he does |
| --- | --- | --- |
| steady | alone at the post, 20 s | with no leader he takes the squad back to its post |
| rescuer | beside a wounded comrade, 8 s | goes to the wounded and stays by them (outside: to you) |
| stubborn | held on badly wounded, 8 s | near an enemy he neither follows nor gives ground |
| hunter | close to riflemen, 10 s | goes for a rifleman, whatever the order but hold |
| cautious | out of a fight after a blow, 3 times | badly wounded, draws away from the enemy |
| loyal | beside his player under attack, 15 s | comes back to you when you are attacked (front only: outside he follows already) |
| bold | hand to hand, 20 s | goes for a close enemy |
| scout | first to meet the enemy, twice | announces enemies and stops you before an ambush |

- Ten stories, half in town and half outside; four of them end far from the town. Some are paid with solari, bread or water. With twelve men, two have no story and may take an ending at once.
- Down: outside, the first mortal blow of an outing puts him on the ground instead of killing him. No enemy strikes him; they turn to his player. The player has 30 seconds to stand within 3 blocks of him for 4 seconds. Raised, he goes on with half his health and rests 3 war days afterwards. A second mortal blow, or the end of the 30 seconds, kills him. The time stops while his player is offline, and a restart changes nothing. At the front he dies at once, as before.
- Health: he keeps his health from one outing to the next. A third comes back for each war day at home.
- News: what happens to him while his player is offline is told once, at the next login.
- Meeting ground: it is chosen when the player is near and the land is loaded: the flattest dry sand around, close to his level, under the open sky. If nothing is flat, the best one is taken. It stays 64 blocks away from a camp or the guards of a fortress; if they are only seen on the way, the place changes.
- A brother, or a friend, keeps under cover and cannot be struck until his rescuers are within 12 blocks. Then he fights beside them and can die.
- Badly wounded: 3 war days of rest. Dead: his name stays on the wall. Alive: you choose officer, instructor (one more squad a war day at that barracks) or civilian (8 bread and 4 water for each new operation of your House). The choice is final. No man is without an ending, and no story asks for a death.
- The wall: `/dune_vet wall` lists the names, and its button writes them as floating words where you stand, on Arrakis. No block is changed. One wall for the world: the last one asked for wins. When your twelve men all have their ending, it is said once.
- Another battle system reports to the one entry `vetBattle(s, what, f, b)`.

**Carrying soldiers.** In batch 1 a squad is an item, a **muster order**. A player on foot carries one, a pilot in a craft carries up to four. The soldiers appear when it is handed in at the depot. In a great battle one order is a company of 12. Passengers seated in the troop transport come later, after a test with Sable.

**Command.** Follow, hold, attack, escort: see section 3.8. Soldiers left alone hold their post. A follower blocked by the ground for 6 seconds, more than 14 blocks away, is brought behind his leader (`dune_follow.js`): never in sight of a player, never near an enemy, one a second at most.

### 3.4 The great battle

Three sectors side by side: left, centre, right. Each has two lines of posts for each camp.

| Phase | Minutes | Objective | Army | Players |
| --- | --- | --- | --- | --- |
| 1. Muster | before | Fill the depot, choose how many companies go to each sector | Arrives by transport | Supply, carry, scout |
| 2. Guns | 0-8 | Silence the enemy guns, or the advance costs twice as many men | Holds the first line | Fire a gun, fly over, plant charges on the guns |
| 3. Assault | 8-20 | Take two of the three enemy first lines | Advances when a flag is moved | Break the strong points, drive, repair |
| 4. Counter-attack | 20-28 | Keep the line; enemy sappers bring charges | Holds, reserves come up | Defuse, bring the reserves, resupply the guns |
| 5. Command post | 28-35 | Take the last post, defeat the commander | Holds everything else | Boss fight |

| Player role | What it does | Exists today? |
| --- | --- | --- |
| Commander | Gives orders to groups, moves reserves between sectors from a map table | No. One player, or shared |
| Pilot | Brings companies and ammunition, spots guns | Craft exist, with no weapon |
| Gunner | Fires a field gun at a marked zone | No. Turret logic of Enfeil can be reused |
| Sapper | Plants a charge in 8 s, defuses one in 5 s | Planting exists at Enfeil (piercers, stone burner) |
| Supplier | Carries ammunition from depot to guns, repairs with sheets | No |
| Fighter | Strong points, captains, commander | Yes |

One player alone gives general orders before the battle, then takes one role at a time. Sectors without a player follow their orders. The flag can wait: no phase starts while the player is running to another role, except the counter-attack, which is announced two minutes before.

| Weapon | Each camp | Rule | Reuses |
| --- | --- | --- | --- |
| Field guns | 2 to 4 | Red mark on the ground 3 s before impact. Hurt soldiers and players | Turrets of `dune_enfeil.js` |
| Buggy and sandbike | 1 or 2 | Carry a crew, enemy ones attack a post, destroyed by a charge or a gun | `dune-vehicles` (sandbike, buggy, ornithopter). **They have no weapon and no NPC driver today** |
| Ornithopter | 1 | Drops one load on a marked zone, then leaves | `dune-vehicles`; the NPC version can be a moving display |
| Placed charge | As supplied | Ours: 20 s of fuse. Theirs, on our guns: told 60 s before, one a minute. Seen and heard by both camps | Fuse of `dune_atomics.js`, 8 s planting of Enfeil |
| Worm | 0 or 1 | Comes if the guns fire too long on open sand, and spares nobody | `dune-worms`, `dune_noise.js` |

**No explosion breaks a block.** This is already the rule of the atomics and of Enfeil. Create Big Cannons shells break blocks, so the guns of the battle are ours; `ENFEIL.md` reached the same conclusion. The field stands at least 250 blocks from any colony.

**Enemies that exist:** the soldiers of `dune-creatures` (Harkonnen trooper, rifleman and overseer, Sardaukar, two Fremen, two brigands), which already fight enemy Houses; guard, marksman and captain of Harkonnen, Corrino (Sardaukar), Atreides, Fremen and smugglers (`dune_camps.js`); four soldiers of House Synoche; the Warden; Feyd-Rautha as a duellist. **To make:** a gunner, a sapper, a standard bearer (#10), a commander per House.

**Victory:** the command post taken with four of the six posts of your side held. **Defeat:** the army has no reserve left and holds fewer than two posts, or 45 minutes have passed. After a defeat the depot keeps half of its stock, the lines already taken are kept until the next war day, and the House sends one company free. A defeat is a delay, not the loss of a save.

**As built (lot 2, `dune_battle_engine.js` and `dune_battle.js`; not tried in game).** Where this differs from the rest of 3.4 to 3.8 and section 8, the code is right:

- No ornithopter and no worm yet. The vehicles are a loaned buggy and sandbike (4 spice fuel each) and an enemy buggy moved by script, without an NPC driver.
- A company is raised by handing in 4 muster orders. Followers appear 26 blocks behind their leader, because soldiers only follow within 32.
- One great battle per House triumph; the eras are counted elsewhere (`eraDeed`, `battle_arrakeen`). No great battle is fought at Enfeil.
- The Bene Gesserit have no troops and cannot open one.
- The guns are ours: two blocks each, placed only in air. A shell or a charge is particles and damage, only on the field, which is chosen at least 250 blocks from any colony. This is checked again when the battle is called and when it starts: if a colony was founded there, the depot moves, the goods already taken follow, and what is left in the barrel goes back to the player. Create Big Cannons is not used and its settings are untouched.
- The number of soldiers shown is one setting (`dune_front_soldiers`, 120 by default; `/dune_front soldiers 40` on a modest host), lowered when the server slows. It has not been measured in game.
- When the last player leaves, soldiers and guns are removed and the battle waits in figures. A soldier that comes back with its ground is refused, so none is ever there twice. A charge that never blew is given back, also after a restart.
- Loaned vehicles always go back at the end; what their trunk holds is dropped on the ground. Soldiers of the battle leave no loot.
- Effort decides, and by degrees. What the players bring in goods and companies sets how well their side fights and how many enemies it holds: `BATTLE_READY`, `BATTLE_SIZE` and `BATTLE_CROWD` in the engine. `tools/test_battle.js` keeps these rates for 1, 4 and 8 players (standard): no company raised or an empty depot, 10 % of victories at most; half of the goods and companies, 40 to 70 %; everything, 85 to 95 %. The median battle lasts 25 to 40 minutes and the rates stay within 15 points of each other. The skill of the players in that model is a guess.
- The load on a false server (`tools/test_battle_game.js --load`, 8 players, 120 soldiers): about 4 commands a second, 21 at most, and one walk through the entities a second.

### 3.5 What we ask from the technical study

The way to do it, and the cost, are studied in `BIG_BATTLES_PERF.md` (separate branch, not merged when this was written). These are the needs of the design.

| Need | Operation | Great battle | Final battle of an era |
| --- | --- | --- | --- |
| Soldiers in the whole battle, both camps | 25-60 | 240-400 | 600 |
| Soldiers **visible** at once, wanted | 24-36 | 80 | 120 |
| Smallest number that still feels right | 18 | 40 | 60 |
| Guns, both camps | 1 | 4-8 | 8 |
| Vehicles moving, both camps | 0 | 2-4 | 6 |
| Length | 10-15 min | 30-40 min | 45 min |
| Field | 100 x 60 blocks | 200 x 120 | 240 x 120 |
| Distance at which soldiers must be seen | 48 | 96 | 96 |
| Battles at once on the server | 1 | 1 | 1 |

**The battle is larger than what is shown.** Most of the army is a figure:

- A sector with no player within 96 blocks is fought by figures every 10 seconds, like `warBattle`: men, guns, supply, posts.
- A sector with players shows soldiers. Each one who falls is replaced from the reserve of the sector, so the crowd does not shrink while men remain.
- When a player changes sector, the visible soldiers are set from the figures, out of sight. The losses must be the same with or without a witness.
- Far soldiers may be cheaper copies with no mind of their own. Only those near a player need to fight for real.

If the study gives lower limits, reduce the visible number first, never the total.

### 3.6 The end of the story needs an army

| Step | Today | Proposed |
| --- | --- | --- |
| Acts 0 to 3 | No battle | Unchanged, no army needed |
| Act 4 | House story | One operation won, small: this teaches supply and squads |
| Act 5 | Warden, final battle | The Warden stays a player's boss. The final battle becomes a great battle |
| Gauge of a House with a sworn player who was online in the last 10 war days | 100 is the triumph | Stops at 95 until the House's great battle is won |
| Gauge of the other Houses | 100 is the triumph | Unchanged |
| End of each era | - | One final battle |

The rules of `GAMEPLAY_DESIGN.md` are kept. There are two paths to the army: work (produce, deliver) or people (reputation, allies, solari). The House always gives a base army, so nobody is blocked. The Bene Gesserit have no troops: a player of the Sisterhood calls the army of an allied House and pays with influence.

Until batch 2 is ready, nothing is locked.

### 3.7 Known before the battle

```
Operation: Carthag against the Harkonnen           2 days left
Enemy     about 11 men in 3 waves, 1 captain, 1 gun
Posts     2       soldiers needed 6      you have 3      MISSING 3
Bread     32 / 32    Water 8 / 8    Gunpowder 4 / 8    Iron sheet 48 / 48
If you attack now: one post stays empty, the battle cannot be won.
[Hire a squad: 24 solari]  [Show the way]  [Attack]
```

A scout who comes within 64 blocks of the enemy camp replaces "about" by the exact figure and the type of soldiers. For a great battle the card has one line per sector and a forecast: "holds", "uncertain" or "breaks".

### 3.8 Commanding groups

A **group** is 3 to 12 soldiers of the same army. A player commands up to three groups. The tool is a command baton: look at a place or a target, choose the group, choose the order. The same orders are on the card and on the war map, for players who prefer buttons.

| Order | What the group does | Link with supply and the war |
| --- | --- | --- |
| Follow | Walks behind the player, up to 32 blocks, then holds | Brings soldiers from the depot to a post |
| Hold | Keeps a post or a flag | The only order that keeps a land |
| Attack | Goes to the marked place or enemy, 48 blocks at most, then holds there | An attack costs the ammunition of one wave (section 3.2) |
| Escort | Stays with a marked player, vehicle or craft that carries goods | Convoys (batch 4). A convoy with an escort is attacked by fewer enemies |

- A group with no order holds. If its player leaves, it holds, and another player of the same side may take it.
- A group follows one point; soldiers keep their place around it. Formations come later, if at all.
- In a great battle a visible group stands for a company, and its losses are taken from the reserve.
- Colony guards are not in groups. MineColonies already has a rallying banner for them, with a limited distance; it stays the tool for defending the colony.

**Conquering land.** There is one kind of conquest: the eight lands of the war map.

| Step | Rule | Batch |
| --- | --- | --- |
| Take | Win the operation: the land changes owner on the map and in the market | 1 |
| Hold | The site stays as an outpost with a flag and a garrison (one group on Hold). At most three outposts | 4 |
| Gain | A garrison that is fed gives its House a little spice each war day, collected at the outpost | 4 |
| Lose | No food for 10 war days, or a lost defence announced one war day before, with a player online | 4 |

**As built (batch 4, `dune_outpost_engine.js` and `dune_outpost.js`; tried in game by one tester, restart included).**

- `/dune_outpost build` costs one muster order and 32 iron sheets. The sheets are free within 80 blocks of an operation just won. Three posts per House; the garrison is 9 men at most.
- A man eats 2 bread and 1 water per war day. The store holds 6 days. A warning comes after 7 days without food, the post is lost after 10.
- A fed post makes 1 spice a day, plus 1 per squad, and keeps 15 at most until a player collects it.
- A raid is announced one war day before (35 % a war day, never in the first 2 days). The enemy must hold the flag alone; the fight lasts 5 minutes at most. If nobody comes, the number of men decides.
- Nothing is counted while no player of the House is online. A raid announced before an absence waits: it comes one full war day after the return, and is dropped after 5 war days away.
- Taking a post down gives its food, spice and full squads back, except the food brought by a convoy, which was paid for.
- The Escort order exists in the soldiers (`dune-creatures`), for the baton of the front and for convoys.

FTB Chunks claims and MineColonies borders protect what players build. **They are never conquered**, and an outpost cannot be placed inside them. A House that loses all its outposts keeps its bases.

### 3.9 Use an existing mod, or our own soldiers?

Pages, public source and the MineColonies class names were read on 2026-12-25. **No mod was installed or tried**, and none gives figures for large battles.

| | A. Villager Recruits | B. Colonies at War | C. Our own soldiers |
| --- | --- | --- | --- |
| State | 1.15.2 for NeoForge 1.21.1, release of 2026-11-04. The port is recent | 0.4.5, beta, 2026-12-17 | `Soldier.java` in `mods-src/dune-creatures`, in the pack today as patrols |
| Licence | All rights reserved. No code reused, no modified jar. The page allows modpacks with a link and no money made, but **the sentence names "Small Ships Mod"**: ask the author first | GPLv3. Fine as a dependency; copying its code would put our mod under GPLv3 | Ours |
| Groups and orders | Yes: groups, follow, hold, move, protect, target modes. The most complete | Campaigns of 2 to 12 guards from a War Room, no orders on the field found | To write: groups and four orders |
| Conquest | Factions claim chunks. By default 10 units inside for 10 minutes take the claim | A beaten colony pays tribute for a week. A raze goal breaches walls. An empty town is decided by a dice roll | The war map |
| Fit with our war | A second system of factions and claims, beside FTB Teams, FTB Chunks, MineColonies and the six Houses. Claims can be turned off (`AllowClaiming`) | Between colonies only. Our NPC Houses have no colony. Goes against "a colony is never damaged" and "nothing happens to absent players" | Same Houses, same relations |
| Look | Villager bodies. The House rule wants outfits in relief, so a new renderer for a mod we may not modify | MineColonies guards | Already in House outfits |
| Orders from a House leader | No documented server API found. Public methods exist (`setFollowState`, `setHoldPos`, `setGroupUUID`); calling them from KubeJS is unverified and may break at any update | Guard patrol points are a MineColonies API; campaigns are for players | Yes, written for it |
| Size of armies | 100 recruits a player by default, asynchronous path search in its options. Not measured | 12 guards | Not measured. Subject of `BIG_BATTLES_PERF.md` |
| If the mod stops | We cannot repair it. Soldiers in saves disappear with it | We may continue it, under GPLv3 | No outside risk, but the work is ours |

Also seen: **War 'N Taxes** (all rights reserved; war, siege and vassals, no orders to soldiers described) and **Warhost** (GPLv3, beta, about 550 downloads, soldiers with orders and siege engines, many dependencies). Neither solves the points above.

**Recommendation: C, our own soldiers.** The hard part exists: `Soldier.java` has melee and ranged troops of the Harkonnen, Sardaukar, Fremen and brigands, attacks soldiers of enemy Houses, and already follows a leader. Missing: an owner side, a group, an order, a post, and Atreides, Corrino and smuggler troops. That is effort M, less than adapting the look, factions and claims of A.

- **Taken as ideas from A and B, with no code:** groups that can be split or given to another player; war aims; captives returned for a ransom.
- **When to look at A again:** if our soldiers fail the test of batch 0. Then try it in a separate copy of the pack, with claims off, after the author has answered about modpack use.
- **Protection for ourselves:** `dune_front_engine.js` speaks only of groups, orders and numbers. The soldier behind it can be replaced without touching the rules, the saves or the war.

## 4. Difficulty from the number of players

### 4.1 What already adapts (M)

| Element | Today |
| --- | --- |
| Warden | 300 health, +150 per extra attacker, counted up to 5 attackers |
| Camps | +2 guards per extra attacker, up to 6 |
| Sieges and Jihad | wave x (1 + 0.5 per extra player), counted up to 4, computed again at each wave |
| Enfeil | guns and defenders from the number of players, counted at each step (`ENFEIL.md`) |
| Landsraad goal of the week | from the average players of the week, x0.6 alone to x1.6 |
| War orders | 2 points divided by the square root of the sworn players online |
| `/dune_difficulty` | tribute, camps, noise, storms; nothing about battles |

### 4.2 The rule

- **`N`, for stocks and the army:** players online on the whole server, sampled each minute as the Landsraad already does, averaged over the last three war days, rounded, from 1 to 8. It is frozen when the battle is announced. A friend who connects for ten minutes changes nothing.
- **`B`, for enemies near players and bosses:** the players who pressed "I fight" and stand within 96 blocks when the battle starts. It is frozen until the end. A late friend helps, and nothing grows.
- Not the members of the House: friends in one group often serve different Houses, and an absent member must not make the battle harder.
- Other numbers of players are interpolated. Sieges should use the frozen `B` too.

| Operation | 1 | 2 | 4 | 8 |
| --- | --- | --- | --- | --- |
| Enemies in a wave of base 3 (x1, x1.5, x2.5, x3.5) | 3 | 5 | 8 | 11 |
| Captain or boss health, Warden rule | 300 | 450 | 750 | 900 |
| Stock factor, 0.4 + 0.6 `N` | x1 | x1.6 | x2.8 | x5.2 |
| Stock per person | 1 | 0.8 | 0.7 | 0.65 |
| Posts | 2 | 2 | 3 | 4 |
| Soldiers needed | 6 | 6 | 9 | 12 |
| Solari shared by the contributors | 100 | 160 | 280 | 520 |
| Points for the House | 3 | 3 | 3 | 3 |

| Great battle | 1 | 2 | 4 | 8 |
| --- | --- | --- | --- | --- |
| Your army | 120 | 140 | 170 | 200 |
| of which given by the House | 84 | 80 | 74 | 56 |
| of which the players raise | 36 (3 companies) | 60 (5) | 96 (8) | 144 (12) |
| Enemy army | 120 | 140 | 170 | 200 |
| Guns, each camp | 2 | 2 | 3 | 4 |
| Commander health | 300 | 450 | 750 | 900 |
| Operations needed before it opens | 2 | 2 | 3 | 3 |

A player alone sees a battle of the same kind, with about the same crowd. What changes is how much of the army they must raise. Points do not grow with the group, so a large server does not finish the war in one evening.

### 4.3 Host settings

| Command (operators) | Effect |
| --- | --- |
| `/dune_players auto` or `1` to `8` | Average, or a fixed number |
| `/dune_difficulty story, standard, harsh` | Existing command. Adds enemies x0.75, x1, x1.25 and stocks x0.75, x1, x1.25 |
| `/dune_front soldiers <n>` | Largest number of soldiers visible, for a weak machine. The total of the battle does not change |

## 5. Living Houses

### 5.1 What exists and what is missing

`dune_war_engine.js` already gives each House land, troops, a pace, foes and an aim. It has no leader, no memory, no plan, no alliance. Issue #162 asks for this.

### 5.2 Three ways compared

| | (a) Scripted leader | (b) Language model decides | (c) Script decides, model writes |
| --- | --- | --- | --- |
| Cost for the host | None | One call per war day: about 300 calls for 100 h, paid by each host | Same number of calls, shorter |
| Key | None | One per host, kept outside the repository | Optional |
| No internet | Works | Falls back to (a), which must exist anyway | Falls back to our texts |
| Delay | A few ms at most, once per war day (E) | Seconds; must never block the tick | Same, only for a text |
| Fairness | Hundreds of days tested by `test_war.js` | Cannot be tested in advance | Same as (a) |
| Mentat forecast | Stays right, the seed is known | Impossible | Stays right |
| Languages | 11, translated in advance | Any, not checked | Any, not checked |
| Content | Reviewed by us | Can write anything, and a player's text can push it | Lower risk, still needs a filter |
| Privacy | Nothing leaves | Names and acts of players may leave | Send no name |
| Platform rules | Nothing new | Must be disclosed | Must be disclosed |
| Surprise | Limited by the list of plans | High | Same plans, varied words |

Rules read on 2026-12-25:

- [Modrinth content rules](https://modrinth.com/legal/rules): data sent to a remote server the player did not choose must be clearly disclosed (1.11); a project whose function relies on generative AI must say so (6.1).
- [CurseForge moderation policies](https://support.curseforge.com/support/solutions/articles/9000197279-moderation-policies): no rule found on network calls; projects must respect the game's EULA.
- **Not checked:** the Minecraft EULA (the page did not answer), and whether KubeJS allows an HTTP call from a script.

### 5.3 Recommendation: (a)

The scripted leader is the only one that works for every host, offline and free, and that can be tested before release. A leader feels alive through memory, plans announced in advance, and consequences. None of this needs a model. If the owner wants (c) one day, it should be a separate small program run by the host, which reads the news of the day and returns one paragraph. The pack must work the same without it.

### 5.4 A leader

| Field | Meaning |
| --- | --- |
| `temper` | Four traits from 0 to 1: bold, greedy, loyal, patient. Drawn around a base value once per war (eras come with batch 6) |
| `purse` | Income from spice lands, spent on plans (the offensive is paid by the war itself) |
| `mood` | -100 to 100 toward each House, moves back to 0 by 2 a day |
| `favour` | Same toward the players of each House as a group, never toward one person |
| `plan` | One plan at a time: kind, target, day it happens |
| `memory` | Last six events, used to choose the text |

Default speakers: Gurney Halleck, the Baron, Shaddam IV, Stilgar, Staban Tuek, Mohiam.

The Baron hates the Atreides, Stilgar and Gurney the Harkonnens. Shaddam goes after whoever is closest to winning.

### 5.5 Decisions

| Plan | Effect | Limit | How players change it | Reuses |
| --- | --- | --- | --- | --- |
| Offensive | Opens an operation or a great battle | 1 on the server | Supply it, or fight it | engine, front |
| Factory order | Large order of Create goods, price announced | 1 per House | Deliver, in part or whole | front depot |
| Embargo | Dearer caravans for 3 days | 1 per 10 days | Vote, or deliver a gift | `dune_choam.js` |
| Truce | Two Houses do not attack for 5 days | 2 on the server | Carry the message | `warFoes` |
| Expedition | Sends for a plan or a relic, opens a site | 1 per 5 days | Go first | `dune_storms.js` |
| Marriage | Truce of 10 days, and one company lent in the next great battle | 1 per era | Escort, banquet, or sabotage | `dune_banquet.js` |
| Betrayal | Breaks a truce, first attack x1.25 | Needs mood under -30 | Discover it one day before | `dune_kanly.js` |
| Assassination | A leader is hurt: no new plan for 3 days | 1 per 15 days | Guard, poison snooper | `dune_poison.js` |

Choice: each possible plan gets a score from temper, mood, purse and the map, then one of the three best kinds is drawn. A kind of plan that players stopped twice in a row loses half its score, so the leader changes method.

### 5.6 What the script checks before any decision

| Check | Rule |
| --- | --- |
| Absence | No clock runs with nobody online. No plan targets a House because its players are away |
| Colony | No plan destroys, moves or takes a block, a colonist or an item of a player. A leader never starts a colony raid. MineColonies raids stay as they are; their raiders can break blocks (`raidersbreakblocks = true`), an existing setting to review separately |
| Notice | Every plan is announced at least one war day before |
| Pace | One new large plan a day on the server, two active in total |
| Balance | Plans alone never push a gauge below 15 or above 95. No House loses its last land to a plan |
| Prices | Between x0.75 and x1.25, all effects of plans together |
| Locks | No plan touches water, food, heat protection, the bed or the return to Arrakis |
| Friends | No plan asks a player to fight a member of their group |
| Forecast | Dice come from `st.seed` and the state lives inside `dune_war`, so the Mentat sees plans too |

### 5.7 Checked against the code (batch 3)

Rules in `dune_leaders_engine.js`, game link in `dune_leaders.js`, tests in `tools/test_leaders.js`. Not tried in game.

| Plan in 5.5 | What the code does | Why |
| --- | --- | --- |
| Offensive | The leader picks the land of the front operation. It does not count in the two active plans | It is the front of batch 1, one at a time already. The great battle is batch 2 |
| Factory order | Handed in by command (`/dune_leaders give`), not at the front depot. Iron sheet, copper sheet or brass ingot, paid under the caravan price | The depot only exists during an operation |
| Embargo | Lifted by a gift of spice. No vote | The Landsraad votes are bound to their own cycle |
| Truce | Carried with one sheet of paper, adds 2 days | |
| Expedition | Goes to a deep wreck that already exists. No new site | The wreck may already be looted: the first to stand there settles it |
| Betrayal | Included, although batch 3 lists five plans. Stopped with a paid informer | It gives the truce a stake |
| Marriage | Announced 2 war days before. A House never marries into the one it hates. An escort (one muster order) adds 3 days of peace; a banquet given by a player of either House adds one lent company; a player of a third House can spoil it for 24 solari, and both Houses then hold a grudge in public | Batch 4. Lent companies join the next great battle, never against the other spouse |
| Assassination | A rumour 2 war days before names the target and the means, not the author. A guard (one muster order) always stops it. A poison snooper stops poison only, and names the author. Sent by the Baron, Shaddam and Staban Tuek only | Batch 4. The wounded leader makes no new plan for 3 days; the front, run by the war itself, can still open |

- Variety: no leader spends more than half of the plans on one kind, and each shows at least three kinds (checked by the tests). Mohiam mediates, starves one of the two Houses closest to their aim, and sends searches; never an offensive.
- "Fremen squads" of batch 3 already exist since batch 1.
- The leaders are saved in `dune_war` as `st.lead`; an older save without it loads and gets new leaders. `/dune_leaders off` gives back the war as before.
- Operators: `/dune_leaders on`, `off`, `reset`, `plan <house> <kind>`. Players: `/dune_leaders`, `chronicle`, `give`, `gift`, `carry`, `watch`, `escort`, `sabotage`, `guard`, `snooper`.

### 5.8 Each land its own rule of war

**They open by themselves** once somebody has a colony, seven missions are done and the great battles of Arrakeen are open (`dune_lots_engine.js`). For an operator: `/dune_lands on` and `/dune_lands off`; an operation already begun can still be finished.

**Played twice, by one tester, with teleports and operator commands.** No real length was measured, and nobody has played either land from start to end without help.

- Seen in the game: the way in, three plank walls counted at the Imperial Basin, one assault that failed with two men left, the purse of Habbanya won without a battle with real clicks, restarts during the work and during the crossing without a soldier too many.
- Not seen: a victory by arms (the Basin was won by command), the gifts, the hunters, the answer of the leader, two players. Habbanya by force could not be finished: a post stood on a rock spire.
- Second test: ten grounds opened, all of them passable on foot by the reading of the terrain; a refusal gives the stores back; walking away for a minute stops the fight and keeps the men. **Habbanya by force is still the same fight three times**, and six soldiers against six fell in seconds: it was never won with normal gear (before the slice below). The net for dead fights and the second click without cover were not seen.

**The fight, redone.** Rules: `dune_lands_fight.js` and `dune_lands_habbanya.js` (pure: `tools/test_lands_fight.js`, `tools/test_lands_habbanya.js`), `dune_lands_retake.js` for the game. **Habbanya was played in two more trials with these rules; their results are below.**

- **Soldiers of the lands** have 2.5 times the health of their troop; a blow between soldiers does 0.6, a blow of a soldier on a player 0.25. Fronts, missions, forts and raids keep their figures.
- **The camp.** After the plan is chosen, a flag, store and walls stand about 80 blocks from the goal, on open sand. They leave with the operation. It holds no chest.
- **Before leaving** the card warns about the worm and the heat, and says so when the player wears no full stillsuit. Heat and worm are part of the game and stay on the road.
- **The worm during a battle.** While a fight is open, thumpers planted far away draw the worm elsewhere: on foot, inside the ground of the operation (90 blocks, 240 while the officer runs), steps, blows, the hum of a shield and drum sand do not call him, and no spice blow opens there. A worm his steps called before the battle is turned away too: one already out of the sand dives and leaves without wounding anybody (`WormChainEntity.turnAway`). The worm of a machine is not. The player reads it at the start, in red when he walks out, and again when he comes back. It beats 75 s more once the fight is over, and the delay is told; it covers the wait between two columns. An operation given up stops it at once; after a restart only a fight still open starts it again. The wiki export confirms that a thumper calls a worm; that a distant one keeps him away from a battle is our reading. Vehicles and harvesters are heard as everywhere.
- **Storms.** A storm already announced waits, and no other is announced, while those thumpers beat; one that already blows goes on to its end. This is one test at the head of the storm clock: nothing is cancelled, and the storm comes after the battle.
- **Nobody waits for the other.** A soldier keeps within 12 blocks of his post and sees nothing behind a crest, so two sides 25 blocks apart used to stand still. After 6 s without a blow both sides walk to the nearest opponent. From 14 s an enemy who comes no closer is set 6 to 12 blocks from an opponent, out of sight of every player; from 18 s even in sight, on the least watched side. One who is on his way is never moved.
- **Closing ranks.** Once the lines have met, when every player on his feet has stepped back 12 blocks or more for 3 s, the squad comes and stands 4 blocks in front of the nearest one and holds there. It goes back to the post when a player is within 10 blocks of an enemy. Beyond 40 blocks, or while one player still fights, the men stay where they are. The enemy looks for them 8 s later than usual: time to eat or drink.
- **The reserve (Habbanya).** 12 soldiers of the House and 3 for each muster order, 8 % more for each further player. The plan "By force" costs 2 of the 6 orders, so at most 4 can be added by `/dune_lands reinforce` or the card, by the one who paid, before the fight. 18 stand at once at most. The dead are replaced from the camp, one every 3 s. The orders come back in the share of the men still there.
- **A player brought down** by the fight (or dying within 10 s of a blow of it, within 90 blocks) does not die: back to the camp with everything, 20 s out of the fight, 2 men lost. They are taken from the reserve, then from the men standing: a fall keeps its price when the reserve is empty. Nothing of the base or the colony is ever touched. Other deaths, `/kill` and the void are ordinary deaths.
- **A captain gives in (Habbanya by force).** When half of his men are down he will talk: 24 solari, 8 seconds beside him, by the card, his barrel or the button of the message. He brings 4 men who hold his post. A talk cut short gives the coins back, and says so. If the captains hate each other, the one next to a captain already won over refuses.
- **The three columns (every plan of Habbanya).** Winning the posts, by arms, coins or gifts, is not enough: the enemy House comes back in three columns of 7, 8 and 10 men (a quarter more for each further player), posts without a captain first. 60 s before the first, 35 s before each other one. Their number and strength are told on the page of each plan and on the card of the forces, before the attack. A post falls after 45 s with no player within 20 blocks and fewer men than the enemy. Two posts lost: the land is lost.
- **The officer.** After the third column the land is won. He runs 160 blocks in 120 s with the pay chest: 40 solari more for each player if he is stopped, 20 if not. He waits a few seconds for the men of the players to leave the place he starts from, and they stand beside the post: he is for the players to stop.
- **Defeat** in Habbanya: two posts lost in the second part, no soldier standing or in reserve for 30 s, or 25 minutes. In the Basin: two or three falls with no soldier left, or 25 minutes.
- **The Basin keeps its old battle for now.** When the whole squad is dead the player is told, and chooses: fight on, fall back (the walls stay, a plan is chosen and paid again) or give up. The last soldier's death starts the count: two falls after it lose the operation. The moving shelter is not coded.
- **A restart** in a talk, a column or the flight neither adds nor loses anybody: everything is in the saved operation.

**What the trial measured (Habbanya by force, before these changes).** One scripted player in unbreakable iron armour, without heat, healed before each attack: 4 wins out of 4, with 0, 0, 3 and 4 orders added, 283 to 318 s of which 137 to 170 s of fighting, 3 or 4 falls. Six against six: 33, 24, 97, 23, 53 s. Surrounded by three: 21, 13, 15 s without striking, 12, 8, 5 s while striking. Four aided trials are a small sample.

**What the second trial measured (Habbanya by force, new rules, worm cancelled by the tester, a script that never misses a blow).** Careful player without preparation: 2 defeats out of 2 (606 and 945 s). Clumsy player: 2 wins out of 2 without preparation, 2 out of 2 with a normal one. The last enemy of a post stayed out of reach for 2 to 4 minutes, and 14 to 16 of our men stood still for 60 to 90 s. Six games decide no figure.

**What the third trial measured (Habbanya, worm and storms on, a script that plays worse than a person).** Without preparation: lost (693 s). Normal: lost (671 s). Good: won in 629 s, 9 men lost out of the reserve. No standstill over 18 s, 3.4 to 5.6 ms a tick. The squad follows a step back when no enemy comes along, not always otherwise. An iron sword does not last a whole battle: bring two. Commands helped the script to aim, to walk and to heal before the fight, so these three games decide no figure either.

**What the trial of the Basin measured (three walls, a script helped by commands, worm called off for the fight).** Won in 4 minutes 45, the player down once, all six soldiers lost: five of them in one volley, because the squad left its wall one second after the guns began to load. Since then the squad behind walls waits when the shells would catch it in the open, and says so. Played twice since, the player running ahead on purpose while the guns loaded: the squad waited 6 times out of 6, reached the third wall with its six men and won both battles. In the second one four men fell to later volleys at the third wall, left standing there for two minutes behind damaged walls: the assault should not wait. 3 to 5 ms a tick. Still a script helped by commands, not a person.

**What the simulation says (100 runs each, not the game).** On the old rules it gives the same wins, falls and total length, but 25 to 40 % too much fighting time, too many of our losses against well armed posts, never the 97 s, and a surrounded player who strikes lives longer than in the trial. Share of wins, for a player as clumsy as the trial's; none, normal, good preparation = 0, 2, 4 orders added, with no, half, all of the captains won over and the signals cut:

| Players | Before: none / normal / good | After: none / normal / good |
| --- | --- | --- |
| 1 | 69 / 80 / 97 % | 1 / 48 / 97 % |
| 2 | 67 / 71 / 80 % | 1 / 35 / 88 % |
| 4 | 76 / 72 / 76 % | 0 / 42 / 97 % |
| 8 | 99 / 97 / 98 % | 0 / 30 / 89 % |

**One figure of that model was wrong.** It healed a player who keeps away by 0.25 health a second, 0.4 while eating. The second trial measured 1 health in 10 s. Corrected (120 runs each, flat ground, wins for none / normal / good preparation):

| Players | Clumsy | Careful, healing as first written | Careful, healing as measured | Careful, and the men close ranks |
| --- | --- | --- | --- | --- |
| 1 | 0 / 52 / 95 % | 51 / 79 / 100 % | 9 / 60 / 99 % | 3 / 50 / 92 % |
| 2 | 0 / 33 / 82 % | 68 / 92 / 100 % | 12 / 58 / 91 % | 7 / 60 / 85 % |
| 4 | 0 / 32 / 87 % | 78 / 98 / 100 % | 18 / 58 / 87 % | 22 / 60 / 82 % |

The known weakness, a careful player who wins without preparing, came for the most part from that error, and the two lost games agree with the corrected line. **Closing ranks is not shown to win more battles:** the differences are near the noise of 120 runs, and with one player they lean the wrong way. It is kept because the men no longer die alone behind a player who steps back; the next trial must count our losses during a retreat.

**What the simulation cannot tell.** It gives a clumsy player without preparation no win at all, and the game gave two out of two. It knows no hill, no man out of reach, no worm, storm or spice blow, and not how well a person aims, turns and chooses the moment. It compares two settings of the same model; it does not say how hard a battle is. No figure of the battle was changed after the second trial.

Neither land has a page of its own in the wiki export: the names come from the books, these rules are ours. Rules: `dune_lands_engine.js`; game: `dune_lands.js`; worm truce: `dune_lands_calm.js`; standstill and closed ranks: `dune_lands_seek.js`; tests: `tools/test_lands.js`, `test_lands_fight.js`, `test_lands_habbanya.js`, `test_lands_calm.js`, `test_lands_seek.js`. Players enter by the button of `/dune_war` or by `/dune_lands`.

An operation belongs to a House: open a land, go there, choose one of three plans (cost, risk, effect and garrison are written before the choice), prepare, go. One fact is hidden; finding it is free but takes a moment, or a scout tells it for 12 solari. Each fact goes against one plan and favours another. Before the fight the plan can be changed, and its stores come back.

| | Imperial Basin | Habbanya |
| --- | --- | --- |
| The gesture | Build: walls seven wide and two high, on marked places, in blocks that are not natural ground | Talk: three captains, one of whom sells twice and lies |
| Plan 1 | Three walls: 2 muster orders, the men go from wall to wall | The purse: 36 solari, the posts without a battle if the two honest captains are paid first, then the three columns |
| Plan 2 | Silence the guns: 2 orders, 8 powder, one wall, but every enemy waits at the battery | The right gifts: goods, in the right order, the posts without a battle, then the three columns |
| Plan 3 | The false attack: 8 iron sheets, two false positions, no soldiers | By force: 2 orders, three posts that do not fight alike |
| Hidden fact | Heavy shells / many men in reserve / a good spotter | Rich but hungry / captains who hate each other / well armed posts |
| Best plan for it | False attack / three walls / silence the guns | Gifts / force / purse |

The last line was worked out before the three columns existed. It comes from stand-in players with a fixed skill and a fixed seed, everything counted in solari. It ranks the plans against each other; it does not say how hard they feel. In Habbanya, force beats the purse by 2 solari only when the captains hate each other: that margin is thin.

- **The ground.** A site is accepted only if every useful place, and the way between them, can be walked by a soldier: at most one block up and three down at a step. It is looked at a little each second, never all at once. Five sites are tried, further each two; then the operation is closed and everything paid is given back. No site beside a place where people live. On a copy of the test world, the first site was accepted in 85 to 90 % of the cases.
- **A dead fight (last resort).** The rule above should come first. Ninety seconds without a loss on either side: both sides are brought together near the player, once. Ninety more: the fight stops, the men are kept, and the player may attack again.
- **Habbanya by force.** The first post lights two signals, the second one: the player leaves the line to cut them, or help comes sooner. The last post attacks by itself. Captains who hate each other light no signal.
- **The riddle of the purse.** Each captain says what he lacks and what the next one lacks. Two neighbours agree; the third is the one who sells twice. The card shows the words heard side by side.
- **Launching without cover** asks for a second click. A restart does not lose the cover.

- **After a victory** the land changes hands as after a front, with the garrison of the plan. If its holder is no enemy, or the House holds no land, nobody loses it and the players are still paid, 60 solari each: no House finds a closed door.
- **The leader of the beaten House answers** one war day later, by temper: a strike to come, an offer, or trenches for the next operation. The players have two war days to act, and the price of doing nothing is written.
- **What stops it.** Nobody near for a minute: the fight is broken off and the work stays. Six war days without a visit: closed, stores returned. A land is closed 8 war days after a victory, never after a defeat. One fight at a time on the server, fronts and battles included.
- **Limits.** 40 soldiers of the lands at once, the two sides and every House together. Soldiers are a view of the saved figures, so a restart neither copies nor loses them. The flags are built and taken away by the code of the outposts.
- **Length, computed and not measured.** The second part of Habbanya adds to this: the simulated battle takes 9 to 16 minutes, the way and the preparation not counted. Before it, about 20 minutes for each land at the rates of the recount (3.5 blocks a second, 2.5 minutes a trip, 16 goods a minute, half a minute an enemy): 40 minutes for the two, about an hour with the answers and one defeat. The usual deduction of 0.46 is not applied here.
- **Not in this slice:** the lands not written yet, the final peace, and the choice of who governs a land that was won.
- **Gate.** If two players who have done both lands say that the second felt like the first, stop there.

#### The three wild lands (played by testers only)

One tester has tried all three in game, and two players the Polar Cap; not every plan has been played. Code: `dune_lands_wild.js` (what they share) and one `dune_lands_land_*.js` each; tests: `tools/test_lands_wild.js`. They open with the others. These rules are ours, not facts of the books: the wiki export has no page for the ground of the Funeral Plain or of the polar regions.

| | Funeral Plain | Southern Ergs | Polar Cap |
| --- | --- | --- | --- |
| The rule | Both sides harvest; what shakes the sand calls the worm (crawler, blows, shield, thumper) | No wheels hold; the storm keeps its hour | Staban Tuek's ice pumps must not be broken |
| Plans | The harvest / their crews / the ground | Before / inside / after the storm | Treat with Tuek / draw the guard out / shut the valves |
| Hidden fact | Drum sand under ours / a fast carryall / theirs on rock | The storm runs early / a great storm / they dig in | Debt inside the ring / a wary guard / charges |
| What prepares it | Iron sheets, water or muster orders; thumpers | Come by ornithopter or worm, or pay a rider | Solari, muster orders or iron sheets |

- The storm is that of Arrakis; its hour comes back every day of the world (20 minutes). A missed window breaks off the fight; twice and it is lost.
- The polar cap biome is too rare to be found near anybody: the pumps and the crawlers are built by the script, only into the air, and taken down after.
- A House may hold one operation; the ranking of the plans comes from stand-in players in the tests, not from the game. Length was not measured.

**The three town lands (not played in game).** `dune_lands_town.js` and one `dune_lands_land_*.js` each; pure rules and the game side with a stand-in world: `tools/test_lands_arrakeen.js`, `_carthag`, `_tabr`. Their balance comes from stand-in fighters, not from play, and no length was measured. Each builds its own quarter in the sand and never touches a town or sietch of the world.

- **Arrakeen** (snipers, cellars, informer): door by door, a few men at a time and no gun; a battery that kills from afar and costs standing with each salvo; or bread and a warning first, then the guns. Six hits and the town turns.
- **Carthag** (double guard, thick wall, a pad crew that sells twice): cut the pad and then the fort; break the wall while the garrison is small, with the pad still feeding it; or buy the crew.
- **Sietch Tabr** (dry season, a horde, stalkers): pour your water, hold the sietch against three waves, or bring their dead home. The naib then asks what you want for your water; only "nothing" is not an insult, and striking a Fremen is one too.

Not covered: the war between Houses can still take these three by force.

### 5.9 The Guild charter: merchant voyages (first slice: three cargoes, two ports)

**Played twice, by one tester, with teleports and operator commands.** No real length was measured.

- Seen in the game: signing and loading, the four incidents, the gate (declare, bribe, hide well and badly), one road of about 110 blocks, a sale by a real click, restarts at four stages with a single contact.
- Seen the second time: the price paid is the price shown (130 solari), leaving the game during the flight, a death on the road (one crate lost; the test world kept the inventory), the return voyage, and a debt paid in part.
- Not seen: a voyage without any command, the gauges over a whole road for each cargo, a death without the inventory kept, two players, an embargo with crates on board, the chapters of the contacts beyond the first ones.
- The CHOAM agent of Caladan was missing in the test world. The staff of a port now comes back by itself: seen in the game, in 40 seconds, one copy only.

The goods and worlds come from the books; the two contacts and these rules are ours. Rules: `dune_charter_engine.js`; game: `dune_charter.js`; test: `tools/test_charter.js`. Players enter by a button at the spaceport or at the CHOAM counter, or by `/dune_charter`.

A voyage: sign at the spaceport of Caladan or Giedi Prime, fill eight places (cash, or credit up to 160 solari), leave, answer one incident, pass the inspector, carry the load about 130 blocks to the person who waits, and choose a price. One charter for a captain and up to three crew; two voyages at once on the server.

| Cargo | What it fears | What the carrier does |
| --- | --- | --- |
| Pundi rice (Caladan) | It sweats while one walks, more in the rain | Stops under the open sky, in the dry |
| Whale fur (both) | The sun | Rests it in the shade, or walks at night |
| Shigawire (both) | Running; it also needs a partition, one place | Walks, and crouches to tighten it |

At 100 on its gauge a cargo loses a crate. A death on that road costs one crate.

| Incident | Choices |
| --- | --- |
| A stowaway | Hide him (a crate may stay behind), pay his passage, hand him over |
| The cold fails | Save the fur, save the rice, or give a litre of water for both |
| A sealed box | Carry it for 40 solari, or refuse; it can be opened on the way |
| A crate is short | Keep quiet, tell the buyer, report it to the Guild |

The incident is the one met the longest ago, so the first four voyages bring four different ones. At the gate: declare (duty, secrets are lost), bribe, or hide everything behind one cargo. The inspector opens one kind of goods that changes each day; friends tell which.

- **The two contacts.** Each has four chapters that ask for goods or a favour. Full price costs trust, a fair price or a gift earns it. The end depends on trust: a friend tells what the inspector opens, a mere customer is paid a little more, and a son lost at the gate closes the story of Giedi Prime.
- **Demand comes from the war, not from dice.** An embargo by the House of the port: price x 1.5, but the goods are forbidden there: declared, the ship is turned back; the bribe doubles; a hidden load that is found loses half. A factory planned by a leader and the state of the market move the other prices. The reason is shown before loading.
- **Prices fall** by 8 % for each crate sold and come back in five days, in the same book as the trade routes. The buttons show the whole sum, with this fall counted; the share of the House, of the crew and of the debt is taken afterwards and told apart.
- **Debt.** Half of what a voyage brings goes to the debt (all of it if the load was on credit). Whoever owes and has nothing carries a load of the Guild: no money asked, at least 20 solari of debt cleared.
- **What stops it.** Given up: the Guild buys the load at half its cost. Sixty minutes of server time without the captain: the same, by itself, and the money waits. The person is taken away when no voyage needs them. Nothing is built.
- **What the stand-in merchants earn,** goods and fares paid, one voyage each 25 minutes without a pause: an honest one 114 solari, then about 69, then 13. The cleverest smuggler keeps 47, under 2 solari a minute, where work elsewhere pays about 5. The kindest one loses about 75 at each of the first voyages. They are guesses, not players.
- **Length, computed and not measured.** Both stories end in six voyages at best. Counted by the rule of the recount (a situation repeated counts 1, 0.5, 0.25, then nothing; today's trade runs taken away; x 0.46): about 14 minutes probable, 5 low.
- **Not in this slice:** the other ports and cargoes, the CHOAM seat, rival merchants.
- **Gate.** If two players say after four voyages that the fourth felt like the first, stop there.

## 6. The books as six eras

### 6.1 How an era works

1. An era has **three milestones** and **two hinges**. A milestone is an act of the group: an expedition, a boss, and last a final battle. A hinge is a choice with two outcomes, by deed or by vote.
2. The leaders act during the era. If players do nothing, the era waits. It does not finish without them.
3. After the milestones, the group votes to go on. Nothing forces it.
4. The two hinges are written in the chronicle and change the next era, also when they leave the books.

| Era | Facts used | What changes in the world | Final battle | Two hinges |
| --- | --- | --- | --- | --- |
| 1. Dune, 10191 | Fall of Arrakeen, Muad'Dib, defeat of the Emperor | The present game | Plain of Arrakeen | Who takes the throne; is the spice threatened |
| 2. Messiah, after 12 years of Paul's reign, about 17 years after the landing | The Jihad, the conspiracy, the ghola, the stone burner | Fremen patrols in the cities, pilgrims, Tleilaxu sellers, fronts on the other worlds | Enfeil, enlarged (the name is in the book, the content comes from the film) | Is the conspiracy found; is the ghola trusted |
| 3. Children, 9 years after Paul leaves for the desert | Regency of Alia, the Preacher, Jacurutu, Farad'n on Salusa Secundus, tigers sent at the twins, qanats broken to slow the green land | Green regions grow or are held back, water is cheaper, fewer worms near them, spice dearer | The Fremen civil war, around the qanats. *Our branch*: the Keep, against Alia's guard | Alia falls or is saved; the desert is kept or not |
| 4. God Emperor, about 3,500 years later | Leto II, the Fish Speakers, the Ixians, the Sareer, Siona | Most regions green except the last desert. **No worms left on Arrakis except Leto.** Spice by quota, no shields, no private atomics, Houses without power, one ruler sets the orders | The ambush at the river crossing on the way to Onn, then the bridge on the way to Tuono. *Our branch*: a rebel army raised in secret, or the Fish Speakers led against it | Serve or rebel; who keeps the hidden spice |
| 5. Heretics, about 1,500 years after Leto's death | Rakis is desert again, Sheeana, Honored Matres, Miles Teg, Gammu (the former Giedi Prime), spice from the tanks | Worms are back, born from Leto's sandtrout. A second source of spice lowers prices, a new enemy with fast fighters | Rakis: hold until one worm is taken away. In the book the planet is lost on purpose | One worm leaves, or, *our branch*, Rakis is saved; join or refuse the Matres |
| 6. Chapterhouse, soon after | A green world made into desert, the last worms, two orders joined by Murbella | A region of Wallach IX, which stands in for Chapterhouse, turned into desert by the players, worms carried there | Gammu, then Junction, where victory is a trap | Merge the orders or fight; where the worms live |

These facts were checked on 2026-12-25, with three offline exports of the Dune wiki; the corrections and what stays unverified are in [BOOKS_COVERAGE.md](BOOKS_COVERAGE.md), sections 2 and 14. *Our branch* marks an outcome that is not in the books. Sources disagree on exact years, so no date is shown in game after era 1. Read the pages of a chapter with `tools/ref_wiki.py` before writing its texts, and write them in our own words.

**The base is safe.** Rakis is lost only on the war map, never in the world. New green regions (`dune_green.js`) do not start within 200 blocks of a colony unless its owner asks.

### 6.2 What each era needs

| Era | Main work | Reuses | Effort | Time gained, for two (E) |
| --- | --- | --- | --- | --- |
| 1 | Chronicle, two hinges, vote | `dune_acts.js`, `dune_war.js`, great battle | S | 2-3 h |
| 2 | Conspiracy chain, ghola, fronts off Arrakis | `dune_jihad.js`, `dune_enfeil.js`, `dune_tleilax.js`, `dune_atomics.js` | M | 10-12 h |
| 3 | Green against desert, civil war, Jacurutu site, Salusa, Alia | `dune_green.js`, `dune_sietch.js`, `dune_schools.js`, `laza_tiger` | M | Planned 10-12 h, built 1.1-2.5 h (6.5) |
| 4 | Quota economy, Fish Speakers, Leto as an event more than a fight | `dune_choam.js`, `dune_imperium.js` | L | Planned 10 h, built 1.0-2.3 h (6.6) |
| 5 | Honored Matres, Gammu, the Exodus of Rakis, last stand | factories, colony, trade, front, Giedi Prime | L | Planned 10 h, built 3.7-10 h (6.7) |
| 6 | Make a desert, carry worms, Junction | `dune_green.js` reversed, `dune_lift.js`, great battle | L | Planned 8-10 h, built 4.9-12 h (6.8) |

Eras 4 to 6 deserve new outfits, voices and bosses, so they come last; 4 to 6 were built with the people we have (6.6 to 6.8). They are part of the plan, not an option. The nine added chapters and the 64 operations are not counted here (`BOOKS_COVERAGE.md`, section 6).

### 6.3 Start again without losing the base

| Kept | Reset | Gained |
| --- | --- | --- |
| World, colony, machines, ships, items, schematics, quest book | War map, gauges, leaders and moods, operations | A chronicle page, a banner, one legacy |
| House, unless the player asks to change | Reputation moves halfway to 0 | |

One **legacy** per era, chosen by the group and small: one more free squad per operation, a caravan 10 % cheaper, one more plan fragment per site, or veterans (one company with 25 % more health).

After any era the group may also choose **a new cycle**: back to era 1 with other tempers, another first ruler, and hinges that remember the last cycle. An era played again should take 6 to 8 h (E), because the base is ready. New cycles open after era 2, so that the endless game does not wait for era 6.

### 6.4 Checked against the code (batch 6)

- Files: `dune_eras_engine.js` (rules; eras and chapters are data), `dune_eras.js` (game), `dune_story_c1.js` (chapter C1). A later chapter is one data file. Player command `/dune_era`.
- A final battle is never passed by the war alone. It needs the great battle, which must call `eraDeed(server, 'battle_arrakeen')` or `'battle_enfeil'`, or the personal last act. Operator fallback: `/dune_era deed <id>`.
- A council is settled at once when more than half of the active players (seen in the last 7 real days) agree; a player alone never waits. Otherwise it stays open for the absent, who are reminded at login, and closes after 24 real hours for an era, 72 for a new cycle, by the majority of the votes cast (none: the group stays).
- The fragment legacy is offered since batch 5: see section 7.
- The milestones of era 2 use existing deeds.
- A new cycle resets the victories of the war, so Enfeil is closed again until the Fremen win, or until the second era of the new cycle.
- Chapter C1 is three operations in a fixed order (the house, the harvester, the officer). Its length comes from the step estimates and is not measured. It is set before the fall of Arrakeen, while the personal story starts just after it.
- A council waits for any fight: mission, front (muster too), Enfeil, last act, duel. An operator cannot close it earlier.
- Chapters C2 (era 1, after C1) and C4 (era 2), and the free operations D1 (era 1) and D2 (era 2), are one data file each: `dune_story_c2.js`, `_c4`, `_d1`, `_d2`. New kinds of step: hold, carry, search, calm. Places are data too (`OPS_PLACES`). Era 2 now has operations of its own.
- In C4 the witnesses are led to an ornithopter 260 to 380 blocks from the quarter, not to the Keep: the Keep can be 2,300 blocks away, too far on foot with an escort.
- The second set, `dune_story_d1b.js` and `dune_story_d2b.js`, adds the eight scenes the first left out, in any order. Its minutes are counted from distances and numbers (12 to 31 a way), so `test_eras.js` holds these two chapters to 10 to 60 minutes a way, not 60 to 90.
- D2 needs Enfeil open for the siege: from the second era on it is open to every House, whoever won the war. Before that, only a Fremen victory opens it.
- Fremen soldiers met in a mission cost no reputation with the Fremen when they fall: the mission asked for it.
- Mission enemies share the soldier limit (`dune_front_soldiers`, 120 by default) with the front, battles, convoys and outposts. At least four come with each arrival, so a full battle never blocks a mission. They stand on the same side as front and raid enemies, and do not fight them.
- A new cycle pays what was given to an open front, keeps its numbering, and forgets the days of the old war (front, CHOAM law).

### 6.5 Era 3 as built (batch 7, first part)

One data file, `dune_story_c5.js`, and small hooks in `dune_eras_engine.js`, `dune_eras.js`, `dune_green.js` and `dune_survival.js`. Tried in the game by one test client; no person has played it from start to end yet; `test_era3.js` and `test_story.js` play every mission on a false world.

| Chapter | Missions, two ways each | When |
| --- | --- | --- |
| C5 | The two cloaks (hunt the tigers, or go to the prison that trained them); Jacurutu (guest or raid); the qanats (mend or break); Tabr (leave, or keep the peace) | In this order |
| C5, she falls | The steps of the temple (storm it, or enter with the crowd) | Tabr was left |
| C5, she is saved | The trial (a watch in the temple, or a walk in the desert). Our own branch, and its text says so | The peace of Tabr was kept |
| D3 | The pupil of Salusa; the Preacher in the square | Free, any order |

- **Two choices that last.** The qanats settle the desert: mended, a green region loses 1 water a day whatever its stage; broken, it loses 1 more, and the spice blows one stage closer. Tabr settles Alia: her answer opens one end and closes the other, and moves the war (Fremen or Atreides). The first win decides; a mission played again changes nothing.
- **Never stuck.** The end needs one of the two last chapters or the great battle of Arrakeen. A choice made by no mission is asked by the council. Each mission of the main story has a way that stays on Arrakis. A new cycle keeps the old desert until the choice is made again.
- **After era 3** the council offers era 4 (6.6), a new cycle, or to stay.
- **Changed from the plan.** `laza_tiger` takes no orders, so it is only hunted or met on the road of an escort. The civil war is told by the missions, not by a new front. No raid on the qanats runs outside the mission.

**Hours (calculated, not measured).** Same method as `d1b` and `d2b`: distances, counts and fights of each step, low for a player who knows the way and has the goods, probable for a first game.

| What | Low | Probable |
| --- | --- | --- |
| The main story alone, 5 missions, one way each | 0.8 h | 1.8 h |
| With the two free missions, 7 in all | 1.1 h | 2.5 h |
| Both ways of all 8 missions, which takes two cycles | 2.6 h | 5.7 h |

The 10 to 12 h of the table in 6.2 are **not** reached. That figure was a guess at one hour a mission; counted, a mission lasts 6 to 28 minutes. The fields to water, the great battle and the factory add time, but they were already counted elsewhere and are not added here.

**Left for later at batch 7:** D5, the last two of D7, the memories of Salusa and Selim, the timed evening (what has since been built is in 6.17). **Would deserve something new:** Ghanima, the Preacher, Farad'n, Tyekanik, Namri and Javid still speak by text only, with no model and no voice. Five other people of our own, not any of them (bell caller, scroll copyist, step drummer, cistern warden, petition usher; `tools/envoys_dune.py`, `dune_zz_envoys.js`), now stand on 12 calm steps of their missions and say three short lines of their own; not yet tried in the game. Also new: a qanat to see in a village; a fight of its own for the trainer of the tigers.

### 6.6 Era 4 as built (batch 7, second part)

Data in `dune_story_c6.js`; the quota in `dune_quota_engine.js` (rules) and `dune_quota.js` (game, `/dune_quota`); small hooks in the eras, operations, tribute, trade, CHOAM and green scripts. Tried in the game by one test client; no person has played it from start to end yet; `test_era4.js` and `test_story.js` play it on a false world.

| Chapter | Missions, two ways each | When |
| --- | --- | --- |
| C6 | The stolen journals (help Siona, or report to Moneo); the order from Ix (deliver, or build a hidden room too); the river (stand by the cart, or unmask the dancers); a roof for the rebels (hide them, or bring them to swear) | In this order |
| C6, he falls | The bridge | The rebels were hidden |
| C6, he reigns on | The road to Tuono, with the Fish Speakers. Our own branch | The rebels swore |
| D4 | The faces of the embassy; the green village (Goygoa) | Free, any order |

- **The quota.** Every mission won for the first time brings a count of 32 spice, more for a group. *Pay*: 1.5 solari a spice, less than a caravan gives, and the watch falls. *Hide*: half is handed over, half goes to a reserve of the group. *Refuse*: nothing is taken, the watch rises by 3. No clock runs, and a count left alone is a refusal when the next mission starts.
- **The watch**, 0 to 10, also moves with the way chosen in each mission. From 4 the Fish Speakers keep 10 % of trade profits and CHOAM dividends, from 7 they keep 20 %, search villages and find half of the reserve when more is hidden.
- **Choices that come back.** `turns` replaces, adds or drops a step of a later mission after an earlier way, the watch or the reserve; the group is told which. The flags are written in the run when it starts, so a restart or an answer given meanwhile changes nothing under way.
- **Two choices that last.** The roof settles Leto, the last mission settles his hidden spice. The first win decides.
- **The desert.** Green land keeps the spice one stage further away. A desert kept in era 3 makes up for it.
- **When the era ends** every effect reads the era and becomes neutral; the tribute of the present game stood still and goes on from the same day. A new cycle forgets the watch, but never the spice of the reserve, which can be taken back in any era.
- **Leto on the stage.** No model was made. A closed cart of about fifty plain blocks floats near the lantern in the steps where he is present; he speaks as "a voice from the cart", and Moneo, Hwi Noree and Nayla carry his word. The cart is placed only in the air and taken away with the mission.
- **Not done from the plan:** no worms left but Leto; no private atomics; shields are only frowned upon (`dune_shield_ban.js`: a Fish Speaker who sees one lit warns first, then the suspicion of the quota goes up by one, once a day for the group, never as far as the hunt; the shield is not taken); Houses without power and one ruler who sets the orders of the war; the walled Sareer. They would take things from players or change the war for everybody. The Citadel now stands as a place, with a stretch of the wall of the Sareer (`tools/place_booksites.py`, `dune_booksites.js`; not yet seen in game).

**Hours (calculated, not measured).** Same method as 6.5.

| What | Low | Probable |
| --- | --- | --- |
| The main story alone, 5 missions, one way each | 0.7 h | 1.7 h |
| With the two free missions, 7 in all | 1.0 h | 2.3 h |
| Both ways of all 8 missions, which takes two cycles | 2.3 h | 5.4 h |

The 10 h of 6.2 are **not** reached. The depth is in the consequences: 88 different series of steps come out of the 128 campaigns of the test. That is a reason to play again, not more hours. Digging the spice of the counts is not added.

**Drawn since:** the Fish Speakers, their commanders and the Face Dancers (`tools/errants_dune.py`), the D-wolves (`tools/creatures_dune.py`), all our own designs. **Would deserve a real model:** Leto II; the Royal Cart; then Siona, Moneo, Hwi Noree, Nayla and Anteac, who speak by text only. And places: the bridge, Onn, Goygoa.

### 6.7 Era 5 as built (batch 7, third part)

Missions in `dune_story_c7.js`; the Exodus in `dune_exodus_engine.js` (rules) and `dune_exodus.js` (game, `/dune_exodus`); small hooks in the eras and operations scripts. Tried in the game by one test client; no person has played it from start to end yet; `test_era5.js` and `test_story.js` play it on a false world.

| Chapter | Missions, two ways each | When |
| --- | --- | --- |
| C7 | The boy in the Keep (go to Gammu, or make ready his camp); twelve lives (teach the ghola, or wake him); the girl and the worms (share Sheeana with the Tleilaxu, or hide her gift); the captive (seize a ship, or receive envoys); the council of the ships (leave, or stand) | In this order |
| C7, Rakis is lost | The worm and the whirlwind (bring the worm aboard, or draw the fire with Teg) | The council left. The book's end |
| C7, Rakis is saved | The day that was not written (raise the worms, or close the doors) | The council stood. **Our own branch** |
| D9 | Sheeana's village; the drill of the Bashar; the old soldiers; the face of the High Priest | Free, any order |

- **The Exodus** is the long work of the era. Four works, one for each taste, each with two plans of three stages. The first plan gives *berths* in the ships, the second gives *walls* on Rakis. Once its first stage is done, the other plan is closed until a new cycle.

| Work | Plan for the ships | Plan for the walls |
| --- | --- | --- |
| Factory | Hull: a yard, a line for plates, a line for the engines | Shields: a hall, a line for cells, a line for screens |
| Colony | Camp: a camp, houses of families, food | Refuge: a shelter under a roof, houses of workers, seeds |
| Trade | Charter: deposits on 3 other worlds, a deed (a tender, or Enfeil), a contract with the Guild | Stores: 4 kinds of old places, a dig, a catalogue |
| Arms | Escort: a raid or Enfeil won, gear, a champion beaten | Line: a line of walls, guns, a great battle or the last act |

- **A line, not a chest.** The two factory stages take 18 beats from a barrel, one look every 10 seconds, and a full chest emptied by hand counts once. The run itself lasts 3 minutes: the work is to build the line. A chest that drips through a funnel also passes; its goods still had to be made.
- **Fewer places than cargo.** Two berths at the start, one more for each stage of a ship plan, 14 at most. Families take 4, tanks, veterans and sandtrout 3 each, the library 2: 15 in all. Something always stays behind. What left gives its thanks once, when the last mission is won.
- **Choices that come back.** The plans, the berths, the walls, the cargo and the ways of earlier missions add, change or drop steps of later ones, and the group is told which. The run keeps them when it starts. The 320 campaigns of the test give 272 different series of steps.
- **The Honored Matres** are an army come back from the Scattering, and nothing more is told of them. They are swift. The drill answers it for the rest of the era: seen before they move, or slowed to the speed of a soldier.
- **Two choices that last:** the answer to the Matres (refused, or a treaty) and the end of Rakis (lost, or saved). The first win decides.
- **Rakis is lost in the story only.** No script places fire, removes a block or closes the world. Bases, colonies and chests stay.
- **Never stuck.** No mission asks for the Exodus. Few berths or thin walls mean a harder step, not a closed door.
- **When the era ends** every effect reads the era and becomes neutral. A new cycle forgets the works, not what was built.

**Hours (calculated, not measured).** Missions: same method as 6.5. Works: the rates of `HOURS.md` (one kind of goods 3 / 8 min, one production line 0.5 / 1.75 h), mean of the two plans, for one player alone.

| What | Low | Probable |
| --- | --- | --- |
| The main story alone, 6 missions, one way each | 0.9 h | 2.1 h |
| The four free missions | 0.6 h | 1.4 h |
| Factory: one site, two lines | 1.3 h | 4.0 h |
| Colony: one site, food or seeds | 0.4 h | 1.1 h |
| Trade: worlds or old places, contract or catalogue | 0.3 h | 0.8 h |
| Arms: line or gear | 0.2 h | 0.6 h |
| **All of it, one way each** | **3.7 h** | **10 h** |

The 10 h of 6.2 are reached **only** at the probable rate, by one player who does all four works; a third of it is the design of two production lines. A factory that already makes the parts brings it to about 6.5 h at that rate, and a group that shares the works needs less again. Not added, because they are counted elsewhere: the deeds (tender, dig, raid, champion, great battle) and the three colony levels. Both ways of the missions take two cycles, 3.4 to 7.7 h.

**Left for later:** nothing of this list any more: Ysai, Taraza, the Citadel, the price of the tanks and the settlers are in 6.16.

**Drawn since:** the Honored Matres and their men, the priests of Rakis, Teg's veterans, the Face Dancers and the Tleilaxu Masters (`tools/errants_dune.py`, our own designs). **Would deserve a real model:** Sheeana, the young Duncan, Teg, Odrade and Waff. And places: the Keep, Keen, the no-ship.

### 6.8 Era 6 as built (batch 7, last part)

Missions in `dune_story_c8.js`; the New Desert in `dune_dry_engine.js` (rules) and `dune_dry.js` (game, `/dune_dry`); Junction in `dune_junction_engine.js` and `dune_junction.js` (`/dune_junction`), on the rules of the great battle. Short hooks in the eras, operations, Exodus, battle and front scripts. Not played in the game yet: `test_era6.js` and `test_story.js` play it on a false world.

| Chapter | Missions, two ways each | When |
| --- | --- | --- |
| C8 | The last orchard (sand first, or the orchard first); the stones of Buzzell (buy them, or seize them); a child gives the orders (a loud feint on Gammu, or a quiet way in); Junction (attack with Teg, or talk with Odrade); two robes (one order, or two and a border) | In this order |
| C8, the orders are joined | The first morning of sand (the worms stay, or leave with the ship) | Murbella rules both. The book's end |
| C8, the orders are split | Two banners (the worms stay under guard, or leave in secret) | **Our own branch** |
| D10 | The ring of ships; the forgotten on the shore; the cage on Junction; the last Master; what the child remembers | Free, any order |

- **The New Desert** is the long work of the era. The group picks a meadow of Wallach IX, which stands for Chapterhouse and says so. The ground turns to sand from the middle outwards, 16 blocks to 48. Four works, one for each taste, each with two plans of three stages:

| Work | One plan | The other |
| --- | --- | --- |
| Factory | Mirrors: a tower, a line for plates of glass, a launch. Wider | Canals: pumps, a line for pipes, locks. More care |
| Colony | Moving: homes, towns, carts. Wider | Orchard: a glass house, growers, grafts. More care |
| Trade | Stones: buyers on 3 other worlds, divers, a deed. Wider | Memory: 4 kinds of old places, an archive, a dig. More care |
| Arms | Catchers: gear, a chase, a worm caught. Wider | Watch: posts, arms, a trial. More care |

- **Width against care.** Width gives room for worms, 4 at most; care keeps them alive. All width and the worms starve; all care and there is room for one. A worm is drawn on Arrakis, carried by a player from port to port, and settled. A dead worm leaves sandtrout, and the sand grows. Every second day of the world, only while somebody is there, one of five questions comes: rain, a stray, a buyer, hunters, children.
- **Junction** is a great battle with an end of its own. Winning it springs the trap: the Weapon fires three times on the sector where most soldiers stand, seen 12 seconds before. One ship at a time lifts a company out, seven seconds apart. What counts is the share of the army saved. Soldiers stay within the common limit of 120. The feint of Gammu thins the enemy reserve, the quiet way silences a gun.
- **Choices of older eras change steps:** the desert of era 3, the reserve of era 4, the ghola, the Matres and Rakis of era 5, the trout, the old soldiers and the drill, and the plans, worms and missions of this era. A mission keeps the steps it started with.
- **The land of players is safe.** Only wild ground turns, 24 columns at a time, in loaded chunks, never beside a block that nature does not place, never on a colony or a claim. The work can be halted, goes on after a restart, and the ground is given back at the new cycle.
- **Never stuck.** No mission asks for the desert, a worm or the battle. An empty desert makes some steps harder and changes the last words.
- **The end of the six eras.** The council that closes era 6 reads back what the group decided, from the desert of era 3 to the worms of era 6, and then opens a new cycle. War days and the works start again; the world stays.

**Hours (calculated, not measured).** Same method and rates as 6.7, for one player alone, mean of the two ways or plans.

| What | Low | Probable |
| --- | --- | --- |
| The main story alone, 6 missions, one way each | 1.0 h | 2.4 h |
| The five free missions | 0.8 h | 1.8 h |
| Factory: one site, one line, goods | 0.9 h | 2.6 h |
| Colony: one site, goods | 0.5 h | 0.9 h |
| Trade: worlds or old places, goods | 0.3 h | 0.8 h |
| Arms: gear, or posts and arms | 0.3 h | 0.7 h |
| Four worms carried, one round of the five questions | 0.4 h | 1.0 h |
| Junction, supplies and battle, once | 0.7 h | 2.0 h |
| **All of it, one way each** | **4.9 h** | **12 h** |

The main story alone is 1.0 to 2.4 h; the rest is chosen. Without the battle, 4.2 to 10 h. Not added, because they are counted elsewhere: the deeds (tender, dig, champion, raid), the colony levels, and the days of the world that pass between questions. Both ways of the missions take two cycles.

**Left for later:** the lift of a worm by a ship (`dune_lift.js` is tied to the cargo of a harvester, so a player carries it), Buzzell and Junction as places of their own (both done since: the rock of Buzzell in the sea of Caladan, and the steps of Junction are fought in the open court of its citadel on Kaitain). The stones, and the prices and patrols of two states, are in 6.16.

**Would deserve a real model:** the Honored Matres and their men (today soldiers in their dress), the Futar (today told, never shown), Scytale; Odrade, Murbella, Sheeana, Bellonda, Dortujla, Streggi, Dama, Logno, Rebecca, Duncan, and Teg as a child. The places (the no-ship, the citadel of Junction, the rock of Buzzell) are built in real blocks; the missions find them (`dune_storyplaces.js`), and a world generated before them keeps the old points.

### 6.9 Third lot of missions: 18 more, four new acts

Free missions, three an era, in `dune_story_m1.js` (eras 1 to 3) and `dune_story_m2.js` (eras 4 to 6). Each era opens its three at once, beside the others: they are a choice, never a lock. The rules of the new acts are in `dune_story_m0.js`, the game side in `dune_ops_acts.js`. Not played in the game yet: `test_story.js` plays, cuts and loses the 36 ways on a false world.

| Era | Mission | Two ways |
| --- | --- | --- |
| 1 | `m1_windsack` Three against six (a memory of Pardot Kynes) | Fight beside the youths; or: Prove that he speaks true |
| 1 | `m1_garden` The first garden (a memory of Pardot Kynes) | Take the glass from the stations; or: Ask the tribe for its water |
| 1 | `m1_spies` Men who stand too straight | Name the spy at the table; or: Say nothing, and set a trap |
| 2 | `m2_lichna` The daughter who came home | Take off the mask; or: Protect the family first |
| 2 | `m2_kitchen` Chani's kitchen | Find the hand; or: Give her a kitchen of her own |
| 2 | `m2_trial` Korba before the naibs | A trial before everybody; or: Find the letters first |
| 3 | `m3_abduction` The Lady will not be there | Send an empty car; or: Leave by the desert |
| 3 | `m3_stilgar` The naib takes a side | Go back to the old ways; or: Hold the sietch together |
| 3 | `m3_tyekanik` An order to believe | Protect those who believe; or: Obey, and only for show |
| 4 | `m4_nunepi` Ten years without spice | Weigh it before everybody; or: Follow the last chests |
| 4 | `m4_anteac` The Truthsayer goes to Ix | Break the doors; or: Let the Mentat think |
| 4 | `m4_cult` Candles for Alia | Find out who profits; or: Let them pray |
| 5 | `m5_manifesto` A text without a name | Spread it; or: Look for the author, for the priests |
| 5 | `m5_waff` Two liars, one faith | Trust his faith; or: Believe nothing |
| 5 | `m5_schwangyu` The guardian's doubt | Bring proof to the Sisterhood; or: Stand between her and the child |
| 6 | `m6_futars` Three loose on Junction | Find them, and shelter them; or: Mislead the hunters |
| 6 | `m6_streggi` The maps of Streggi | Measure the ground again; or: Compare the maps |
| 6 | `m6_handlers` The offer of the Handlers | Refuse politely; or: Listen, and look in the hold |

**The four new acts**

| Kind | What the group does | What goes wrong |
| --- | --- | --- |
| `trail` | Two barrels at each point: right-click reads a track, sneak and right-click follows it. The card says what the hunted one leaves | The false track brings a patrol |
| `judge` | Three clues, four people who each say something. Sneak and right-click accuses one | One mistake is allowed and brings a fight; the second loses the mission |
| `guard` | Keep standing half of the blocks the group has just built, for 4 minutes. Half of the attackers go for the work, not for the players; rebuilding is allowed | Too little standing for 60 seconds |
| `drive` | A lent buggy carries 8 jars; 4 must arrive | Over 6.5 blocks a second for 2 seconds, or a fall of more than 3 blocks, breaks a jar. Too few left: a new load, from the start |

- All four go on after a restart and when a player leaves, and take back everything they placed. Everything can be finished alone. Soldiers grow with the number of players, within the common limit of 120.
- The kitchen, the forge and the crew are shared out by the roles on each step, as before: any player may do any step.
- **Balance.** 200 to 240 solari and 7 or 8 reputation, as the other free missions. The three of era 4 also open a count of the quota: 10 counts instead of 7, 128 spice net instead of 90, under the limit of 300 of `tools/balance_model.py`.
- **Hours (calculated, not measured).** 2.9 h low, 6.8 h probable for each of the four profiles, one way of each mission. 0.6 h of both figures is the clock of the `guard` and `hold` steps, where the group fights and repairs. The second ways need another cycle and are not counted.
- **Left for later:** no Futar walks (no model): the tracks and the card tell it. The cars are the common buggy.

### 6.10 Fourth lot of missions: 12 more, eras 3 to 6, seven new acts

Three free missions an era, in `dune_story_n1.js` (eras 3 and 4) and `dune_story_n2.js` (eras 5 and 6), beside the others: a choice, never a lock. The rules of the new acts are in `dune_story_n0.js`, the game side in `dune_ops_acts4.js`. In the game, one player started the 24 ways and brought each to its end, mostly with the operator command that skips a step; a man was followed, a machine and a lure were seen at work. No step was timed. `test_story.js` plays, cuts and loses the 24 ways on a false world, and tries each new act for a fair chance and for a way round it.

| Era | Mission | Two ways |
| --- | --- | --- |
| 3 | `n3_shuloch` The Village That Is Not There | Follow a seller, then talk; or: Come openly, with lanterns |
| 3 | `n3_assan` The Drum Under the Sand | Listen for the drum; or: Follow the boy |
| 3 | `n3_pilgrims` The Tired Road | Give the road light; or: Give the road bread |
| 4 | `n4_kobat` The Ambassador Packs | Follow the servant at night; or: Question the household |
| 4 | `n4_museum` A Road for a Wedding | Settle the quarrel; or: Prepare the road |
| 4 | `n4_seep` Water in the Sareer | Find the vein and close it; or: Pump the water out |
| 5 | `n5_hoard` The Tyrant's Store | Sound the ground; or: Drill through the rock |
| 5 | `n5_keen` The Price of a Cup | Share the water out; or: Build a windtrap that works |
| 5 | `n5_alive` Not One Corpse | Set a ring for them; or: Follow their courier |
| 6 | `n6_weather` The Last Rain | Start the weather station again; or: Bring the growers back |
| 6 | `n6_rabbi` A People in Winter Quarters | Build them winter houses; or: Win them a pact |
| 6 | `n6_orders` One Robe for Two Orders | Prepare the oath; or: Find the rebels |

**The seven new acts**

| Kind | What the group does | What goes wrong |
| --- | --- | --- |
| `relay` | Light a road with lanterns: each within 40 blocks of the last, and in sight of it | A hill between two lanterns, or a broken one, cuts the chain |
| `share` | Seven crates for three groups that ask for 2, 3 and 4: two of the three can be served in full. Each one served makes a later step lighter | Crates spread over all three serve nobody in full: no help later |
| `tail` | Follow a man on foot, 12 to 56 blocks behind. When he turns round, sneak | Seen four times, the mission is lost. Too far for 20 seconds: he starts again a little further back |
| `sound` | Lightning rods on the ground: each tells how far the buried thing is, not where. Three well placed ones are enough to work it out | Every six rods, a patrol |
| `lure` | Enemies wanted alive: be seen, then lead them into a ring of light | A dead one does not count. After three groups, nobody is left and the mission is lost |
| `terms` | A treaty of three clauses, four levels each. Both sides say what they want, and how many clauses they refuse, never which | The sixth refusal ends the talks |
| `power` | A Create machine turned at 16 turns a minute or more for a minute, by an engine at least 24 blocks away | Too slow, stopped, or engine too close: the count waits, and the card says why |

- All seven are written to go on after a restart, and can be finished alone. Soldiers grow with the number of players, within the common limit of 120. These acts set no block: lanterns, rods and machines belong to the players, who keep them.
- `terms` is never luck: from what the two sides say, careful counting always signs within the six offers (checked on every treaty the test draws).
- **Balance.** 230 to 240 solari and 8 reputation, as the lot before. The three of era 4 also open a count of the quota: 13 counts instead of 10, 166 spice net instead of 128, under the limit of 300 of `tools/balance_model.py`.
- **Hours (calculated, not measured).** 1.4 h low, 2.9 h probable, one way of each mission: 5 to 9 minutes low and 12 to 18 probable for one. 0.3 h of both figures is the clock of the `hold`, `guard` and `power` steps. The time of the new acts is assumed, not measured. The second ways need another cycle and are not counted.
- **Left for later:** Junction is played on Kaitain, as before. No new model and no voice: the new places are points found on the ground.

### 6.11 Fifth lot of missions: 12 more, two an era, four new acts

Two free missions an era, in `dune_story_p1.js` (eras 1 to 3) and `dune_story_p2.js` (eras 4 to 6): one mainly for the explorer, one mainly for the fighter, the two profiles with the fewest hours. Like the others, they are a choice, never a lock. The rules of the new acts are in `dune_story_p0.js`, the game side in `dune_ops_acts5.js`. Each new act was played once in the game by one player; the missions around them were only skipped through to the end. `test_story.js` plays, cuts and loses the 24 ways on a false world, tries each new act for a fair chance and for a way round it, and plays it once on hills.

| Era | For | Mission | Two ways |
| --- | --- | --- | --- |
| 1 | Fighter | `p1_guns` The Old Guns | Spoil the battery; or: Hold the last cave |
| 1 | Explorer | `p1_rhythm` Without Rhythm | Cross the sand; or: Avoid the patrol |
| 2 | Fighter | `p2_ninth` The Ninth Legion | Hold the spring; or: Bring them from the shore |
| 2 | Explorer | `p2_guild` What the Guild Cannot See | Watch the meeting; or: Carry the warning |
| 3 | Explorer | `p3_javid` The Master of Appointments | Watch his callers; or: Follow the accent |
| 3 | Fighter | `p3_well` Two Clans, One Well | Face the champion; or: Make the elders speak |
| 4 | Fighter | `p4_onn` The Festival City | Hold the gates; or: Earn a command |
| 4 | Explorer | `p4_malky` The Man Who Said No | Clear the hills; or: Send out a false Malky |
| 5 | Fighter | `p5_famine` The Famine Times | Hold the granary; or: Face the chief |
| 5 | Explorer | `p5_balat` The Hidden Room | Reach the room first; or: Take the sheets back |
| 6 | Fighter | `p6_lampadas` The Fall of Lampadas | Hold the hill; or: Buy one minute |
| 6 | Explorer | `p6_desert` The Desert That Is Made | Follow the new desert; or: Watch the strangers |

**The four new acts**

| Kind | What the group does | What goes wrong |
| --- | --- | --- |
| `posts` | Command three squads of three soldiers around a place, for three waves, each a third larger than the first. The enemy comes by two sides, one of them in force: the lookouts tell one side, the two others stay in doubt until a player goes and looks. Place the squads, then call the wave or wait two minutes | Enemies in the heart of the place for 40 seconds: lost. A squad gets one man back a wave, so one thrown away stays weak |
| `spy` | Watch a camp of five from the hills: each person is known only from the side they face. With four known, choose one thing to spoil: the guards, the road or the stores. A later step gets lighter, the two others stay as they are | Too close, or standing while the sentries look round: seen, and a patrol comes. The fourth time, lost |
| `cross` | Four stretches of open sand between shelters. Noise calls the worm: run, walk, duck, stop, or plant one of two thumpers. The straight way lies on drum sand, the way round is longer and watched | A full bar brings the worm: back to the last shelter. The third time, lost |
| `bout` | A fight of guards against a champion: duck under the high one, step back from the low one, close in on the wide one, then strike. A second blow counts but makes the next guards faster | A wrong answer costs a touch, five touches lose. Arrows and friends do not count |

- All four are written to go on after a restart and can be finished alone. They grow with the number of players: more enemies in `posts` (within the common limit of 120 soldiers), a champion who takes up to three touches more in `bout`. None sets a block or needs flat ground.
- What is spoiled in a `spy` step is told on the spot and holds for this mission only.
- Era 4 has no `cross`: most of the desert is green by then.
- **Balance.** 230 to 240 solari and 8 reputation, as the lots before. The two of era 4 also open a count of the quota: 15 counts instead of 13, 192 spice net instead of 166, under the limit of 300 of `tools/balance_model.py`.
- **Hours (calculated, not measured).** 1.4 h low, 3.5 h probable, one way of each mission: about 7 minutes low and 17 probable for one. Of the 3.5 h, 0.8 h is the time assumed for the new acts, which nobody has measured. The second ways need another cycle and are not counted.
- **Left for later:** Lampadas and the new desert of Chapterhouse are played on Wallach IX: neither world exists in the pack. No new model and no voice recording.

### 6.12 Sixth lot of missions: 12 more, two an era, four new acts

Two free missions an era again, in `dune_story_q1.js` (eras 1 to 3) and `dune_story_q2.js` (eras 4 to 6): one mainly for the explorer, one mainly for the fighter. They are a choice, never a lock. The rules of the new acts are in `dune_story_q0.js`, the game side in `dune_ops_acts6.js`. Each new act was played once in the game by one player; the missions around them were only skipped through to the end. `test_story.js` plays, cuts and loses the 24 ways on a false world.

| Era | For | Mission | Two ways |
| --- | --- | --- | --- |
| 1 | Explorer | `q1_needle` The Lying Needle | Follow the road of the patrol; or: Catch the seller of charts |
| 1 | Fighter | `q1_tube` Under the Sand | Wait under the sand; or: Break the men in livery |
| 2 | Explorer | `q2_fuel` Who Fed the Burner | Catch the courier; or: Follow the road of the fuel |
| 2 | Fighter | `q2_threes` They Walk in Threes | Break the threes; or: Cut the road in the pass |
| 3 | Explorer | `q3_marks` The Marks of the Thieves | Follow the marks; or: Catch the man who sells nothing |
| 3 | Fighter | `q3_column` The Night Column | Wait for the column; or: Open the prison |
| 4 | Explorer | `q4_wood` Ten Names | Find where they fell; or: Catch the informer |
| 4 | Fighter | `q4_levy` The Borrowed Faces | Lie in wait on the road; or: Face the false guards |
| 5 | Explorer | `q5_charts` The Blank on the Chart | Walk the blank; or: Catch the one who draws |
| 5 | Fighter | `q5_hunters` Hunters Hunted | Lie in wait for the hunters; or: Break their circle |
| 6 | Explorer | `q6_stone` A Handful of Soostones | Find the stones first; or: Catch the smuggler |
| 6 | Fighter | `q6_web` The Column to the Last Meeting | Stop the column; or: Face the three elders |

**The four new acts**

| Kind | What the group does | What goes wrong |
| --- | --- | --- |
| `course` | Find four cairns with a chart, a count of paces and a needle that lies. The sun shows by how much the needle is wrong, and the lie changes at each cairn. Correct the bearing, walk, mark the spot. Nothing on the screen shows the way | A mark in the wrong place costs one of six tries. After two misses in a row an old track gives the true bearing. No try left: lost |
| `chase` | Take a runner who is faster than anybody, on seven stations. Two ropes bar the ways between them: tie them so that no way round is left, then close in | After five minutes the runner is gone: lost |
| `ambush` | Lie beside a road while a column passes in three groups. The chief walks alone in one of them. Give the signal when the chief is on the mark | Standing up, lying too near, or a signal too early or too late: the chief calls for help, and the fight is harder. The column gets through: lost |
| `trio` | Fighters back to back turn every blow aside. Stand a little way off until one comes out, and strike while that one is alone. Two circles | Going too near, or striking the circle, does nothing but cost health |

- A clean `course`, a quick `chase` and a clean `ambush` make a later step of the same mission lighter, and the game says so. `trio` has no such reward.
- The state of each act is saved with the mission and is written to go on after a restart. All four can be done alone. None sets a block.
- **A weak point known from simulation.** Alone and without ropes, the runner is almost never caught (0 % at normal speed, about 17 % sprinting and jumping). With the ropes a player alone takes the runner in 25 to 35 seconds of running. But three players who surround the runner without any rope succeed in 39 to 63 % of the tries: a group may skip the idea of the act.
- **Balance.** 240 solari and 8 reputation. The two of era 4 also open a count of the quota: 17 counts instead of 15, 218 spice net instead of 192, under the limit of 300 of `tools/balance_model.py`.
- **Hours (calculated, not measured).** 1.4 h low, 3.2 h probable, one way of each mission: 5 to 8 minutes low and 13 to 19 probable for one. Rates of `HOURS.md`; the time of the new acts is assumed (1.5 to 2.5 min low, 3.5 to 5 min probable) and makes 0.4 and 0.8 h of these figures. The second ways need another cycle and are not counted.
- **What is ours.** The twelve stories, the names of the missions and the four acts are ours. Only characters already in the pack are met.
- **Left for later:** Gammu is played on Giedi Prime, the same world under its later name, and the last meeting is only on the way. No new model and no voice recording.

### 6.13 Seventh lot of missions: 12 more, two an era, four new acts

Two free missions an era again, in `dune_story_r1.js` (eras 1 to 3) and `dune_story_r2.js` (eras 4 to 6): one mainly for the explorer, one mainly for the fighter. They are a choice, never a lock. The rules of the new acts are in `dune_story_r0.js`, the game side in `dune_ops_acts7.js`. In the game, the 24 ways were started and skipped to the end, and the four new acts were each played by one player: the advancing line was won four times out of four on Arrakis with orders given, and lost with none. No whole mission was played without a skip. `test_story.js` also plays, cuts and loses the 24 ways on a false world.

| Era | For | Mission | Two ways |
| --- | --- | --- | --- |
| 1 | Explorer | `r1_fremkit` Twenty Fremkits | Dig in the storm; or: Read the ground |
| 1 | Fighter | `r1_shield` The Shield in the Sand | Put out the shield; or: Break the lines |
| 2 | Explorer | `r2_treaty` The Peace of Sembou | Find the landing ground; or: Light the way in the storm |
| 2 | Fighter | `r2_molitor` The Heights of Molitor | Take the ridge; or: Strike the staff |
| 3 | Explorer | `r3_cistern` The Poisoned Cistern | Find the cistern; or: Follow the poison |
| 3 | Fighter | `r3_shrine` The Toll at the Shrine | Free the relic; or: Break the toll |
| 4 | Explorer | `r4_sareer` The Edge of the Sareer | Survey the edge again; or: Hold the edge in the storm |
| 4 | Fighter | `r4_siaynoq` The Road to Siaynoq | Clear the road; or: Unmask the camp |
| 5 | Explorer | `r5_globe` The House Nobody Sees | Find the globe; or: Through the snowstorm |
| 5 | Fighter | `r5_burzmali` Burzmali's Retreat | Open the road; or: Strike the huntress |
| 6 | Explorer | `r6_watch` The Desert Watch | Save the station; or: Survey the dunes |
| 6 | Fighter | `r6_niushe` The Rebels of Niushe | Take the hills; or: Save the council |

**The four new acts**

| Kind | What the group does | What goes wrong |
| --- | --- | --- |
| `press` | Command two squads of three soldiers against three lines of guards. One squad shoots to keep the heads down, the other goes round. Give the orders in the chat, and swap the roles before a squad is out of breath | A squad that goes round without cover loses a man every six seconds. A guard whose head is not down takes one blow in three. Both squads fallen: lost |
| `dome` | Guards stand under a shield that no blow goes through, either way. Walk in slowly, stay at the projector until it stops, then fight | Too fast at the edge: pushed back. At half of the work more guards come from outside |
| `gale` | Work at five to eight spots between the gusts of a storm. Each gust is announced with its side: be behind something high enough before it comes | Caught in the open: hurt, and one more on the count. Too many: lost. Halfway, guards come too |
| `survey` | Read the ground: high, low, flat, or the edge of a drop, on the side asked for. The bar shows height and slope, never the place. Plant a stake there | Six wrong stakes: lost |

- A `press` with one man lost at most, a quick `dome`, and a `gale` or a `survey` with one mistake at most make a later step of the same mission lighter, and the game says so. In `r2_molitor` the choice of the spying step does it too.
- The size of the group counts: 12 to 24 seconds at the projector, five to eight spots, four to seven stakes, and the guards of the shared operations.
- The state of each act is saved with the mission. After a restart nothing starts alone: the squads are at rest until somebody gives an order, and the storm begins again with a lull. All four can be done alone. None sets a block.
- **Weak points to look at in the game.** The path the soldiers take on steep ground, and whether shelter is found near every spot of the storm: neither can be tested on a false world.
- **Balance.** 230 solari in eras 1 and 3, 240 in the others, and 8 reputation. The two of era 4 also open a count of the quota: 19 counts instead of 17, 243 spice net instead of 218, under the limit of 300 of `tools/balance_model.py`.
- **Hours (calculated, not measured).** 1.3 h low, 3.1 h probable, one way of each mission: 5 to 8 minutes low and 12 to 20 probable for one. Rates of `HOURS.md`; the time of the new acts is assumed from their own constants and makes 0.3 and 0.6 h of these figures. The second ways need another cycle and are not counted.
- **What is ours.** The twelve stories and the four acts are ours. The places and the names come from the books: Sembou and Molitor are battles of the Jihad, the poisoned cistern is the one of Jacurutu, the Siaynoq is held at Onn every ten years, and Niushe is one of the worlds of the war between the Sisterhoods. Leto II, Teg and Sheeana are never met.
- **Stand-ins.** Molitor is played on Salusa Secundus, Niushe on Kaitain, Chapterhouse on Wallach IX and Gammu on Giedi Prime. The first two and Chapterhouse are said in the text of the mission. The peace of Sembou is signed on Arrakis, where its envoys come.
- **Left for later:** no new model and no voice recording.

### 6.14 The strongpoint: build a real defence, then face armies that learn

**No real player has defended one yet.** On 31 December 2026 the assaults were played on a real server with a robot in the place of the player: 11 attackers, the first assault of the ladder, against 12 hired guards, on natural ground of Arrakis. The six doctrines and the mix of sappers and guns were tried on several designs. Most assaults were held in 40 to 60 seconds; the mass and the blockade each took a place once. The ground came back every time without one column changed, cactus included. **Not played in a game: the full army of the later assaults, repairs, orders, the supply column, the jammer, the traitor and the plans.** They have only run in the Node test. Whether it is fun is not known.

The player rents a plot on Arrakis for 60 solari, builds on it with his own blocks, hires guards for 8 solari each, and calls the assault himself with `/dune_siege`. There is one strongpoint on the server at a time. The army comes in three waves, 45 seconds apart at most, 1.8 times the single band of the first slice and never more than 24 men. A hired guard has the health of a trooper and half his armour (24 and 2): with more, the knives and the men on foot beat no defence of the model. Before that he had 18 and none and the waves came every 30 seconds: in two equal trials in game, two players and ten guards against 24 men behind a wall two blocks high, the place fell in 48 and 49 seconds. Tried again with these figures, two players held 93 and 118 seconds and felled 14 of the 24 men each time. So the first assault now comes with 60 % of the men, and each doctrine held adds a tenth, up to the full army after the fourth. Only that first assault has been played since, with the robot: twelve guards hold it nearly always.

The card names the doctrine that comes and its side. One fact is missing, told to whoever walks to a place about 110 blocks outside the plot (the card gives it). A player meets the doctrines in this order, one for each he has held; after the sixth comes the last siege.

| Doctrine | What it does | The missing fact | What stops it |
| --- | --- | --- | --- |
| Mass on foot | Breaks nothing. Looks for the shortest way in, and turns back to another one when the ground changes | How many men | A long, watched way in |
| Sappers | A few men carry charges and open the wall in their way | How many charges, two to four | Thickness, and the fall of the carriers |
| Guns | Two crews at range shell the wall in front of them, 24 shells, one every 5 seconds, even when a gate is open beside it | Which part of the face | Kill the crews (a sortie), or thickness |
| Night knives | Four men climb where no guard watches within 7 blocks | Which side they climb | A guard over every face |
| Blockade | Goes for the two stores (water and food), not the middle. Both burnt: the place is lost | Which store first | Put the stores deep (`/dune_siege store water` or `food`), guard them |
| Aircraft | Up to six men set down inside, 35 seconds in | Which corner | Guards kept back, inside |

- **The last siege** mixes two of the five last doctrines, those that took the player's place most often. Held, the walls are mended and stay where they are, with the banner of the house in the middle. The plot is struck from the books: no more calls, no more message, and that player has no further siege.
- **The end.** The army wins when it stands in the middle for 20 seconds in all with more men than the defenders there, or when both stores are burnt (30 seconds each). Guards who still stand within 10 blocks of the middle weigh on it: six of them count as one defender in it. The strongpoint holds if every enemy falls, those still to come included, or after five minutes. A walkable way in, two blocks high, must be left: without one the assault is refused, because a closed box beats men on foot every time.
- **The orders.** Each man gets a direct order beyond the wall, never a waypoint inside the hole: on the test bench that was the only version in which everybody came through. In one second at most one man of each squad gets a new order. A marching man does not leave his road for a guard behind a wall, and one who gains no ground for 8 seconds is sent to a nearer place on it. A road looked for again is worked out over several ticks.
- **What the army may break.** Only blocks set down on the plot during the lease, kept in a list, never a block that holds something, never outside the plot, at most four blocks a second. Sand, doors, chests, machines and anything that falls or explodes cannot be placed.
- **Where.** At least 250 blocks from any colony, claimed chunk, player base known to the server, outpost or spawn. If any of these cannot be read, the answer is no. The ground must be natural and nearly flat, and it goes back to what it was, a few blocks a second. Ore at the surface is accepted. Cactus is taken away when the plot is rented and planted again when it is given back, also after a restart. When the ground is refused, the card gives the nearest level place it can find within 128 blocks.
- **What it costs.** A strongpoint that falls gives back half of its blocks. In every other case all of them come back. The blocks go to the holder of the plot, whoever placed them. A strongpoint that holds gives the lease back, and pays 100 solari the first time against each doctrine, then 20, to those who were there for at least half of the fight.
- **Interrupted.** After a restart, or when nobody is near for 60 seconds and the holder has left the server, the assault is called off with no winner, the walls come back, and it never starts again by itself. If the holder is in the game but nobody defends for 60 seconds, the strongpoint is lost. While the holder is off the server and no player is there, the army cannot take the middle or win by the stores, so the minute always runs out; but if it already held the middle when the last of them left, it goes on counting and the strongpoint is lost. A plot whose holder stays away for two real days is given back with everything on it.
- **Size.** The number of enemies follows the players present, up to 24, with at most 12 hired guards and 1200 blocks.
- **The report.** It says by which opening they came in (door, hole, over the wall, from the sky), which blocks no enemy went near, which guards never had a target, what still stood, the shells fired and the stores left.
- **The call.** The checks and the two searches for a way in are spread over several ticks, and the soldiers are called six a tick. The log line of the assault gives the time of the first checks, the number of ticks and the worst one. The long tick measured before (up to 354 ms) is thought to come from doing all of this in one tick: the server has not measured it again.
- **Trial by an operator.** `/dune_siege robot <open|gate|winding|thick|keep> <mass|sappers|guns|knives|blockade|air|mix> [x z]` builds a reference defence, launches the assault without a player, writes the result in the server log and takes everything away. `/dune_siege check` and `/dune_siege stop` go with it, and `/dune_siege doctrine` chooses the doctrine of the plot.
- **Balance (a rough model, not a measure).** The Node test asks only that each doctrine takes at least one of the five reference designs and fails against another. The trials with the robot only cover the first assault (11 men), which is easy with twelve guards; the later ones have not been set from games. Since 1 January 2027 the enemy counts the hired guards and brings at least 1.8 men for each, up to 24 (`SGE_MATCH`), because in the model twelve guards on bare ground held up to 16 men with no wall and no player. This number was set from trials on a real server with the robot, no player and a full assault (`mass`), on bare ground and on the winding way: twelve guards held against 19 men six times out of six, against 21 and 22 men four times out of eight, and against 24 or more never in six. So the guards alone now hold about one time in two, and the player makes the difference. The trials are few, and no siege with real players has been measured. The player is told the number each time he posts a guard. An assault on a stake of spice keeps its own number.
The following five were added later. They have a Node test (`tools/test_siege_more.js`) and **none of them has been played**. Code: `dune_siege_hold.js` (repairs, orders, plans) and `dune_siege_wiles.js` (column, jammer, traitor).

- **Repairs under fire.** While building, the holder stores up to 128 blocks of the kind the walls are made of (`/dune_siege stock`). During the assault a breach is closed block by block, 8 seconds each, by a player crouching within 3 blocks or by a guard posted as mason (`/dune_siege duty mason`). No work goes on with an enemy at the hole. A block taken from the store is used up; an assault called off uses nothing; what was never used comes back with the walls.
- **Orders.** `/dune_siege order here|posts|repair|sortie` moves the guards during the assault. A mason or a guard sent out can only go where there is a way for him to walk.
- **Supply column.** Before the assault an enemy column walks towards its army, with one carrier for each thing the assault can lose: charges (two fewer), shells (twelve fewer), men (the second wave does not come). The first carrier to fall decides, and the others vanish. A column that arrives takes nothing from anybody.
- **Jammed radios.** An operator stands 46 blocks out. While he lives an order only reaches guards within 12 blocks. A sortie goes for him, or `/dune_siege messenger <order>` sends one guard from man to man.
- **The traitor.** One hired guard is not what they say. Three clues tell which: the watch (known), where they were hired (the scouting), what they carry (`/dune_siege search` at a post). `/dune_siege accuse <number>` sends a guard away: the right one gives the hire back, a wrong one is a guard lost. If nobody finds them, 45 seconds into the assault they open the nearest wall or lock the store for 90 seconds, then flee. Nothing outside the plot is ever touched.
- **Saved plans.** Three per player (`/dune_siege plan save|use|list`): posts, duties and stores, turned to face the side the next army comes from. Guards are paid again only as far as the money goes.
- **When.** The column, the jammer and the traitor are not at the first siege (mass) nor in robot trials; `/dune_siege wiles` (operator) turns them on for the current lease.
- **Left for later:** no new model and no voice recording.

### 6.15 Twelve written missions, two an era

Twelve free missions in chapters `wx1` to `wx6` (and `wx2b`), two ways each, on the steps of the other stories: `dune_story_s1.js`, `s2.js`, `s3.js`, and Bronso with its one choice in `dune_written_pages.js`. Test: `tools/test_wx.js`.

| Era | Missions | Note |
| --- | --- | --- |
| 1 | `wx_kynes`, `wx_cache`, `wx_envoy`, `wx_grumman` | |
| 2 | `wx_selim`, `wx_bronso` | Selim is told as a memory: the worm is lured away, never ridden. Bronso has its Winds of Dune part told as a memory |
| 3 | `wx_buer` | the wiki says little of Buer Agarves, so the text stays vague |
| 4 | `wx_room` | a situation made up from the novel, and said so |
| 5 | `wx_probe`, `wx_tabr` | the probe itself is never shown |
| 6 | `wx_embassy`, `wx_bandalong` | Bandalong is told as a memory, on the ground of Giedi Prime |

Written step minutes are 17 to 23 a way. With the guessed rates of the hours recount they come to about 5 minutes (low) to 12 (probable) a way, so about 1.1 to 2.4 hours for one play of the twelve. None of them has run in Minecraft.

### 6.16 The late war: what 6.7 and 6.8 had left

Not yet played in game: `tools/test_latewar.js` plays it on a false world. Our own inventions on the ground of the last two books.

**Three free missions of era 5** (`dune_story_t0.js`, chapter `wx5b`, two ways each). *The curfew of Ysai*: the Matres shut the town; watch then take the families out (the watch changes one of three later steps), or get ahead of the informer. *Mother Superior held*: Taraza's party is kept aboard a Guild ship and no fight is asked for; keep the ship grounded by a fault, or get the departure signed. It is played **from the loading field on Giedi Prime**, not on a Heighliner. *The Citadel taken apart*: search it ahead of the hoard hunters, or hold, feed and share with them; **no block of it is removed**. Gammu is played on Giedi Prime, as before.

**The tanks and the price of spice** (`dune_latewar_engine.js`). Once the tanks left on the ships (eras 5 and 6), or Scytale's mission is won (era 6), a caravan gives 2 solari less for 4 spice and asks up to 2 less, never under 11: no pair of market states lets spice be bought and sold back at a gain.

**After the split** (era 6, the orders in two states; `dune_latewar.js`):
- **Soostones** are a purse kept by the server, not an item: `/dune_stones` at the port of Wallach IX (the Sisterhood) or of Kaitain (the border state), each with its own prices; 30 stones earned a day at most; no solari, spice or war goods; no good earns by going round between the two.
- **Patrols** of each state walk round its port: 3 to 6 by the players within 96 blocks, unhurt, on our side, not saved (one read back from disk is refused).
- **Settlers:** if the families left on the ships, 3 to 6 of them live round the village of the New Desert.

A new cycle empties the purses. **Not done:** no model, drawing or voice of its own; the lift of a worm by a ship (Buzzell and Junction have their places since 2026-12-29).

### 6.17 The long road, Salusa, the worm pens, and an evening by the time one has

Seven missions, two ways each, in `dune_story_x5d.js`; what goes with them in `dune_d5x.js`. Test: `tools/test_dfive.js`. Open by itself once somebody has sworn to a House (`dune_lots_engine.js`).

| Chapter | Missions | Note |
| --- | --- | --- |
| `d5x` (era 1, in order) | `d5x_flight`, `d5x_chains`, `d5x_crossing`, `d5x_thirst`, `d5x_sietch` | the long road of the ancestors; also needs one player who has drunk the Water of Life |
| `d5xs` (era 2, free) | `d5x_salusa` | the day the machines came, told as a memory; no machine is shown |
| `d5xw` (era 3, free) | `d5x_pens` | after the village of `n3_shuloch`: open the worm pens or keep them |

The way taken in one mission is remembered and changes a step of a later one. Caladan stands in for Poritrin and Giedi Prime for Bela Tegeuse. The events inside each mission are made up. The Selim memory (`wx_selim`) and the Preacher (`e3_preacher`) existed already and were not doubled. "Caladan closes its ports" is not built.

**Evening by the time one has.** Opens by itself after three missions. The counsel gives the buttons (`/dune_evening 30|60|90`): a list of missions not yet won whose estimated minutes fit, then the next one to start; `/dune_evening stop` ends it with a summary. It is kept over a restart. The minutes are estimates of the engine, travel between worlds not counted: this does not replace the timed evening with a watch (#147).

**Minutes (calculated, not measured).** 17 to 26 a way; one way of each of the seven is about 2.3 to 2.6 h, both ways of all seven about 4.9 h.

## 7. One long loop per profile

| Profile | Loop | Needs from others |
| --- | --- | --- |
| Builder | Order seen, line built, goods shipped, a better plan received, a faster line | Pilot to deliver; explorer for plans |
| Explorer | Rumour, expedition, plan or site found, sold or shared, next rumour farther | Builder for ships and fuel; fighter for guarded sites |
| Fighter | Scout, battle, captain, clue to the boss of the era, boss | Supplies and soldiers |
| Colony | Barracks and farms, companies and bread, House rank, new buildings | Parts from the factory; protection |

| Content | Detail | Time gained (E) | Effort | Reuses |
| --- | --- | --- | --- | --- |
| Operations | Differ by land, enemy and gun | 12-15 h | M | `dune_war*.js`, `dune_camps.js`, `dune_acts.js` |
| Great battles | Preparation 4-6 h, battle under 1 h. One per House story, one per era | 5-7 h each | L | operations, `dune_enfeil.js` |
| Factory orders | Three sizes; the largest is too long to make by hand | 10-15 h for the builder | S after the front | depot, `housePrice` |
| Rare plans | In 3 fragments: found at a site, bought from a leader, or taken from a boss. Open side machines, gun and ship parts, never an essential step | 10-15 h for the explorer | M | `dune_schematics.js`, `dune_guild.js`, `deepSites` |
| Negotiated trade | A route between two worlds; its price falls when repeated and recovers in 5 days | 5-8 h | S | `dune_smugglers.js`, `dune_choam.js` |
| House champions | Six captains with one rule each: shield, poison, worm, Voice, traps, Sardaukar pair | 6-8 h | M | `dune_boss.js`, `dune_duel.js` |
| Boss of the era | One per era, two variants depending on the hinge | 1-2 h each | M each | `dune_boss.js`, `dune_enfeil.js` |

Plan fragments always have two paths, work or people. A plan is unlocked for the team.

### 7.1 Checked against the code (batch 5)

**As built.** `dune_plans*.js`, `dune_champions*.js`, `dune_trade*.js`, `dune_orders*.js`. One tester has tried in game: plan fragments and a copy, a purchase and a refused sale, a beaten Fremen champion and an order kept over a restart; the rest has not been tried. Where this differs from the tables above, the code is right. Nothing of it runs while nobody uses it, except a champion's fight.

| Content | As built | Why |
| --- | --- | --- |
| Rare plans | Eight plans. A fragment is written in the team's archive, not held as an item. Searched in a place (8 s, once a day per team, each place once), bought from a leader (120 solari, 25 reputation, every 3 days), or won | Nothing to lose, sell or duplicate |
| House champions | Called by command on their own world, one fight at a time on the server; a player refused during a fight is first in line afterwards, for one minute. 120 solari, a trophy once, a fragment per team; 5 days per player and champion. Owed rewards are paid at the next login | A fixed place could be camped or built over |
| Negotiated trade | Four crates: pundi rice and whale fur from Caladan, spice from Arrakis, shigawire from Salusa Secundus. The price belongs to the player: 8 % less per crate, whole again in 5 days. One bargain a day per route | The last price is always under the cost of the crate, even after a won bargain. The best trader, always lucky: 198 solari a day with both fares paid each time, 279 with a warehouse of crates |
| Factory orders | A CHOAM board per team for 5 days: 64, 384 and 2048 items for one player, times 1, 2, 4 or 8. Delivered at any spaceport, in several times. At most 392 solari a player, and a fragment for the large one | A depot only exists during an operation |

- No solari is made by buying: at the caravans, the materials of an order always cost more than it pays (`tools/test_orders.js`).
- The order is sized by the members of the team online when the board is first read. Changing team does not open a second board.
- Until the voyages open for a player (`dvTravelOpen`), these commands show their windows but give nothing.
- An embargo closes the trade counter of the House aimed at, and its leader sells no fragment.
- The hours of the table above are still estimates.
- Operators: `/dune_plans give <plan>`, and `again` after `/dune_plans`, `/dune_champion`, `/dune_trade` and `/dune_factory`.

### Target hours (E)

**Counted again from the code on 26 December 2026** ([HOURS.md](HOURS.md)) and again on 28 December: 143 hours for the builder, 115 for the explorer, 114 for the fighter and 134 for the colony by default, one player alone, probable reading; 53, 43, 40 and 46 in the low one. The table below is the old forecast, kept to show the plan.

First full pass, alone / four players.

| Profile | Today | After batches 1 to 3 | After batch 6 (eras 1 and 2) | With all eras | With the nine chapters, four players | **Minimum**: quick group of four, all additions |
| --- | --- | --- | --- | --- | --- | --- |
| Builder | 30-35 / 20-25 | 55 / 40 | 75 / 55 | 110 / 85 | 200 | 196 |
| Explorer | 35-40 / 25-30 | 50 / 35 | 75 / 55 | 110 / 85 | 201 | 198 |
| Fighter | 30 / 20-22 | 45 / 35 | 65 / 50 | 100 / 80 | 200 | 196 |
| Colony | 45-60 / 35-45 | 65 / 50 | 80 / 65 | 115 / 95 | 202 | 200 |

The owner wants a minimum of 200 hours and sets no maximum. A quick group would finish the plan with its nine chapters in 118 to 122 hours (today 14 to 25), so 64 operations and six great works per profile are added. The last column is that count, at one hour per operation. **That forecast is dropped**: the recount is far below it. 34 more events are listed to close the gap; they are written only after the first three operations are timed. An ordinary group would take about 310 hours (`BOOKS_COVERAGE.md`, section 9).

These hours are only worth it if battles stay different from each other. If the timed evening shows that the third operation is boring, add variety before adding eras.

## 8. Batches, in order

| Batch | Content | Effort | Why here |
| --- | --- | --- | --- |
| 0 | Timed evening (#147). Test: 20 of our soldiers against 20. Results of `BIG_BATTLES_PERF.md` | S | Replaces the guesses |
| 1 | **The front**: operation, depot, groups with follow, hold and attack, one gun, charges, card, player scaling | M | Serves the four profiles at once, and is the base of everything else |
| 2 | **The great battle**: three sectors, reserves in figures, guns, first vehicles, the end of the story needs an army | L | The owner's first wish; needs batch 1 and the study |
| 3 | **Leaders**: temper, mood, five plans (offensive, factory order, embargo, truce, expedition), Fremen squads | M | Makes batches 1 and 2 vary by themselves |
| 4 | Convoys and the escort order, outposts and their defence, colony companies, marriage, betrayal, assassination | M-L | Depth for groups |
| 5 | Plan fragments, trade routes, six champions | M | Explorers and fighters |
| 6 | Chronicle, votes, legacy, eras 1 and 2 | M | Long game |
| 6b | Chapters C1, C2 and C4, new cycle, card of the evening; operations D1, D2 and part of D7 | L | Mostly existing systems; opens the endless game early |
| 7 | Era 3 with chapter C5 (**built, see 6.5**), D5 and two memories (not built). **Then play and measure the quick group**, to correct what follows. Then eras 4, 5, 6 with C6 to C9, D3, D4 and D8 to D10, released one at a time | M, then L each | High cost per hour |
| 8 | The Scattering: expeditions drawn from lists | L | Needs the shared world built for era 4 |

**Why not the leaders first.** They were the first idea and are cheaper to code. But most plans of 5.5 need something in the world that players can answer, and the front is that thing. In batch 1 the House's speaker already announces the operation.

**Why not the great battle first.** It needs the depot, the squads, the card and the scaling, and its size depends on the performance study. Batch 1 is the same battle in small, playable alone.

If batch 1 is late, batch 3 can start in parallel: they only share `st.front`.

## 9. Batch 1: the front, ready to code

### 9.1 Scope

One operation at a time on the server, on Arrakis. This batch knew only the attack; the five other aims are in 9.12. Not included: sectors, reserves in figures, vehicles, convoys, defence, moods, fuel, colony companies, any lock on the story.

| File | Role |
| --- | --- |
| `dune_front_engine.js` (new) | Rules only, no game call, tested with Node |
| `dune_front.js` (new) | Depot, card, soldiers, battle, commands |
| `Soldier.java`, `Troop.java` in `mods-src/dune-creatures` | Side, group, order and post, saved with the soldier; three missing troops; one goal that obeys the order |
| `dune_war_engine.js` | `warTarget` ignores the land of the open operation; `frontOpen` is called at the end of `warTurn` |
| `dune_war.js` | News line at dawn |
| `dune_acts.js` | Reuse `actSpot`; `actSiegeTick` uses a frozen player count |
| `tools/test_front.js` (new), `tools/test_war.js`, `tools/balance_model.py` | Checks |
| Language files, `tools/build_quests.py` | Texts in 11 languages, one optional quest "The front" |

### 9.2 Saved data

Inside `dune_war`, so that a copy of the state gives a right forecast:

```
st.front = {
  id, day, until,             // war day opened, last day
  house, foe, land,
  n,                          // frozen player number for stocks and posts
  need: { bread, water, powder, sheet },
  have: { bread, water, powder, sheet },
  posts, squads,              // squads handed in
  levy,                       // free squad already taken
  scouted, state              // 'open', 'battle', 'won', 'lost', 'late'
}
st.front.aim, why, worth, over // the aim, its reason, its share of the pay, stock kept for the next front (9.12)
st.frontAims                  // the last six aims
st.frontNext                  // war day of the next operation
st.frontHouses                // Houses that may be chosen, refreshed by dune_war.js before each turn
st.frontN                     // average players, refreshed at the same time
```

`st.frontHouses` and `st.frontN` are inputs of the engine: it must not read players itself.

In `persistentData` of the server: `dune_front_site` (dimension, x, y, z of depot and enemy camp), `dune_front_gave` (value given, per player id), `dune_front_players` (samples and sum for each of the last three days), `dune_players` and `dune_front_soldiers` (host settings), `dune_front_off`.

A battle in progress is in memory only, like the sieges. After a restart the operation returns to `open`, with its stocks and squads as they were at the start of the battle. Soldiers carry a session tag, as in `dune_acts.js`, and those of an older session are removed.

### 9.3 Cadence

| Moment | What happens |
| --- | --- |
| Every 5 s, if the depot's chunk is loaded | The container is read, needed items are taken and counted |
| Every minute | Player sample |
| Each war day | If there is no operation and `st.day >= st.frontNext`, open one |
| Open | 4 war days, 80 minutes of play, stopped when nobody is online |
| End of an operation | Next one 1 day later after a victory, 2 days later otherwise |

### 9.4 List of decisions

1. **House:** the Houses with a sworn player online in the last three days, in turn. The Sisterhood has no troops: on a server with only Bene Gesserit players, it helps a foe of the House that leads the war.
2. **Land:** among lands held by its foes, highest `spice + aim of the owner / 20`, times a draw between 0.7 and 1.3 from the seed. The last land of a House is never chosen, nor the land of the previous operation.
3. **No land possible:** no operation, try again next day.
4. **Site:** flat sand, 250 to 500 blocks from the colony of a sworn player, or from the spaceport if there is none; at least 250 from every colony. Tests of `campPlat` and `campRelief`. The enemy camp stands 80 blocks from the depot. The land gives its name and look, not its exact place: the lands of the engine have no coordinates.
5. **Needs:** base bread 32, water 8, gunpowder 8, iron sheet 48, times the stock factor and the difficulty.
6. **Enemy:** three waves of base 3, 3, 4, then a captain. `dune-creatures` soldiers of the foe; Sardaukar if it is Corrino. One gun.
7. **Any player may deliver, hire and fight**, whatever their House. Points go to the House of the operation. A member of the attacked House is told about it and loses nothing by staying out.

### 9.5 The battle

- It starts when a player presses Attack at the depot. Others within 96 blocks have 30 s to press "I fight". Then `B` is frozen.
- Posts are 24 blocks in front of the depot, 12 blocks apart. Squads walk to them.
- A post is held while one of its soldiers lives. Each squad is one group: follow, hold, attack, by baton or by button.
- From an empty post, 2 enemies arrive every 30 s, within the limit of enemies alive (24).
- **Gun:** fires every 12 s at the post with most soldiers, red mark 3 s before. A charge planted for 8 s destroys it. Charges are made from 4 gunpowder and 1 iron sheet, or bought.
- **Won:** all waves and the captain dead, every post held. **Lost:** no post held for 30 s, no fighter within 64 blocks for 60 s, or 15 minutes.
- An attack with too few squads is allowed after a second confirmation. A new squad may be handed in during the battle, so a mistake can be repaired.
- Each wave uses 1 water, 2 bread and 1 gunpowder per squad.
- A death gives the usual consequences and the player may return.

### 9.6 Results

| Result | War | Players |
| --- | --- | --- |
| Won | Land changes hands with 12 men; House +3 in all, former owner -2; market follows | Solari of table 4.2: 80 % by value given, 20 % for fighters; reputation +3 |
| Lost | House troops -4, land unchanged | Half of the solari for goods given |
| Late or ignored | Nothing | Half of the solari for goods given |

Stocks left over stay for the next operation, up to half of its needs.

Money check: buying 48 iron from caravans costs about 48 spice, or 120 solari, and one mercenary squad 24, for a reward of 100 alone. Buying everything loses money; making it earns some. `balance_model.py` must confirm that no loop creates solari before the values are frozen.

### 9.7 Messages

Keys in `front.*`, at most three chat lines a day, everything else in the card.

| Key | English text |
| --- | --- |
| `front.open` | %1$s prepares an attack on %2$s. The depot needs supplies and soldiers. |
| `front.card` | Operation: %1$s against %2$s. %3$s days left. |
| `front.missing` | Missing: %1$s |
| `front.cannot` | One post would stay empty. This battle cannot be won yet. |
| `front.ready` | The depot is full and the posts are manned. Attack when you wish. |
| `front.post_lost` | The post to the %1$s has fallen. |
| `front.gun` | Their gun is silent. |
| `front.won` | %1$s holds %2$s. |
| `front.lost` | The attack on %1$s has failed. The land stays with %2$s. |
| `front.late` | The attack on %1$s is called off. |

### 9.8 Commands

| Command | Who |
| --- | --- |
| `/dune_front`, then `way`, `levy`, `hire`, `attack`, `join`, `order <group> follow, hold or attack` | All, through buttons |
| `/dune_front on` or `off`, `soldiers <n>`, `/dune_players auto` or `<1-8>` | Operators |
| `/dune_front open <house> <land>`, `fill`, `squads <n>`, `win`, `lose` | Operators, for tests |

`off` closes the operation, pays for the goods in full and leaves the war as it is today.

### 9.9 Server cost

Outside a battle: one container read every 5 s when its chunk is loaded, one sample a minute, one JSON write per change. The depot does not force load its chunk. In a battle: at most 12 soldiers of ours and 24 enemies, targets chosen once a second, no path longer than 48 blocks. Goal: less than 10 ms per tick added at the 95th percentile. Today a server tick is 7 to 8 ms with one player (M, `PERFORMANCE.md`); a battle and five players were never measured. The methods come from `BIG_BATTLES_PERF.md`.

### 9.10 Test with one client

1. `node tools/test_front.js`: tables for 1, 2, 4, 8 players; 500 days with operations always won, never won, always ignored. The forecast equals the next day. `test_war.js` still passes.
2. `/dune_players 1`, `/dune_front open atreides carthag`, read the card, follow the way.
3. Put 48 sheets in the depot with a hopper, the rest by hand. Check the counters.
4. Attack with no squad: the card warns, enemies come through both posts, the battle is lost.
5. Take the levy, hire one squad, silence the gun, win. Check the payment, and the land in `/dune_war`.
6. `/dune_players 8`, `fill`, `squads 4`, attack: read `spark` for the cost.
7. Restart the server during a battle: the operation is open again, no soldier is left, nothing lost.
8. Log out for ten minutes: the days left have not changed.

### 9.11 Checked against the code

| Point | Found | What was done |
| --- | --- | --- |
| Our soldiers fight by House relation (`Relations.java`) | True: they could shoot a player of another House who came to help | A soldier with a side compares the side first |
| They see 28 blocks and may leave a post to chase | True | The order limits the chase to 12 blocks from the post |
| They are monsters, and may disappear far from players | True | Persistent, tagged with the server session and the operation, removed by tag |
| A funnel, a train and a landed Sable ship can fill the depot | Not tested | The rule stays: hand or hopper in batch 1 |
| 36 soldiers in one place, 20 against 20 | Not tested in game | `/dune_front soldiers <n>` caps the count; the test decides batch 2 |

Differences between the code and 9.1 to 9.10:

- The solari are multiplied by the difficulty factor when it is under 1 (story pays less, harsh pays the table).
- The share for goods is divided by the larger of the value given and the value of the full needs.
- Mercenaries are brigand soldiers.
- A squad is raised with a muster order (one item per House, one for mercenaries) used on the depot.
- A sworn Bene Gesserit with 10 reputation may call the levy of the House of the operation.
- The enemy gun hurts soldiers and players, not blocks.
- The site is on the erg when 60 draws find one, else on any ground far from colonies.

### 9.12 The six aims

An operation is no longer always an attack. `dune_sixfronts_engine.js` holds the rules, `dune_sixfronts.js` the game side; `dune_front.js` keeps the depot, the stock, the squads and the orders. `f.aim` is saved with the operation. An operation without it, from an older save, is an attack and ends as before.

| Aim | Won | Lost | What to prepare |
| --- | --- | --- | --- |
| Attack | As in 9.5 | As in 9.5 | As in 9.5 |
| Hold | 500 s with soldiers left at the posts | The breach reaches 100 | A squad at each side, walls at the posts, squads moved to the side that is attacked |
| Harvest | The carryall takes the machine with 60 of spice or more | The hull is broken, or the worm comes first | Soldiers around the machine, a thumper 80 to 400 blocks away |
| Sabotage | 2 charges of 3 set, everybody 40 blocks away | The alarm runs out (60 s) | Powder, a scouted camp, soldiers shown at 30 to 60 blocks to draw the sentries |
| Ambush | 2 carts of 3 taken | 2 carts through | Charges on the road, or a wall across it |
| Evacuate | Two thirds of the people safe | More than a third dead, or too few safe after 480 s | Soldiers at the depot and 2 beside each group, bread and water for the walk |

All but the attack are also lost when nobody fights within reach for 60 s, or after 900 s. After a restart the operation is open again, with the stock and squads it had before the battle.

**Who does what.** Soldiers hold the posts, escort or draw the eyes of the camp; the baton orders are the same. The builder raises walls (hold, evacuate) or bars the road. The explorer scouts: going to look tells where the first assaults come from, how many sentries there are, or when the convoy leaves. The colony gives its companies and its goods, as for an attack; it has no act of its own in one aim only.

**War goods.** Each aim only asks for goods that do something there (`WG_AIMS` in `dune_wargoods_engine.js`). None of the five asks for cells or sights (no gun) or for a lens (no captain). There is no dice, and an operation saved with a useless good gets another one. A smaller operation asks for fewer of them.

| Aim | Goods it can ask for | Asked |
| --- | --- | --- |
| Hold, harvest | Belt, sandbag, fuel, flare, smoke at assaults 1, 3 and 5; dressing at 3 and 5; mortar, wire, caltrop, filter at the posts or the sides of the machine | 3 |
| Evacuate | The same; wire, caltrop and filter follow the people who leave | 3 |
| Ambush | Fuel once and flare when the convoy comes; wire, caltrop, filter along the road; mortar; smoke hides the players | 3 |
| Sabotage | Filter near the camp; flare shows the sentries, or smoke hides the players, until the alarm | 2: there are only two honest families |

Smoke that stops shots is not asked for against a House without riflemen. In the same way the colony refuses, before it takes anything, bricks outside an attack, and the kitchen in a sabotage or an ambush (`cwServes`). Test: `tools/test_sixgoods.js` fights each operation with and without each good.

**The choice.** `sixScores` gives a note to each aim from the war: soldiers and walls on the target, strength of both Houses, spice and garrison of the lands held. Aims not seen for a while gain points, and the last one is never taken again. There is no dice. Over about 12 000 simulated operations: hold 23 %, sabotage 22 %, harvest 20 %, attack 14 %, ambush 13 %, evacuate 9 %.

**In the war.** A lost hold or evacuation gives the land to the enemy, never the last land of a House. A won sabotage halves the garrison. A won ambush takes 5 from the enemy pool. A won harvest pays the House by the spice loaded. No result touches a colony or a base.

**The ground.** The harvester is the machine of the worm event. Its ground is saved, refused when it is not natural, and given back when no player is near. It is placed only when no player is within 100 blocks. If nine places are refused, or after 15 minutes, the operation becomes a defence.

**Simulation** (`tools/test_sixfronts.js`, 200 battles for 1, 2, 4 and 8 players). It is a model of players and soldiers written with the rules, not a measure in game.

| Aim | Prepared | Not prepared | Prepared, no soldiers | Mean length |
| --- | --- | --- | --- | --- |
| Hold | 79 to 100 % | 0 | 0 | 495 s |
| Harvest | 84 to 100 % | 0 | 0 | 220 s |
| Sabotage | 100 % | 0 | 79 to 100 % | 163 s |
| Ambush | 100 % | 0 | 100 % | 147 s |
| Evacuate | 97 to 100 % | 0 | 0 | 230 to 354 s |

**Hours.** Length of the battle from the simulation, preparation guessed, walking and waiting left out. The plan hoped for 27 minutes a game, 8 good games of each aim and +22 h for the fighter. The code does not give that.

| Aim | Battle | Preparation and goods | One game |
| --- | --- | --- | --- |
| Hold | 8.3 min | 9 min | 17.3 min |
| Harvest | 3.7 min | 7 min | 10.7 min |
| Sabotage | 2.7 min | 5 min | 7.7 min |
| Ambush | 2.5 min | 6 min | 8.5 min |
| Evacuate | 5 min | 6 min | 11 min |

Low: 3 games of each still feel new, with half the preparation. Probable: 5 games.

| Profile | Aims counted | Low | Probable |
| --- | --- | --- | --- |
| Fighter | all five | +1.9 h | +4.6 h |
| Builder | hold, evacuate | +1.0 h | +2.4 h |
| Explorer | harvest, sabotage, ambush | +0.9 h | +2.2 h |
| Colony | goods and companies of hold and evacuate | +0.4 h | +1.2 h |

These hours are not measured. The test: time one game of each aim, then ask after the third front of the evening whether it was still new.

### 9.13 The posts and the intrigue cards

Before the battle of an operation the friends share four posts, from the counsellor or the plan of the depot. A finished task gives one card, known to its owner only, played in the battle from the command baton.

| Post | Task | Cards |
| --- | --- | --- |
| Supply | 16 loaves and 4 bottles of pure water, brought to the depot | Rest (health given back), Courage (harder to hurt) |
| Scouts | 20 seconds on foot near the enemy camp, then back to the depot | Seen (enemies glow, our men hit harder), Lost (enemies slowed) |
| Sabotage | A charge laid near the camp in 8 seconds | Powder (enemies cannot shoot), Mines (some enemies hurt) |
| Talks | One word to the envoy: gold, honour or threat. He listens to one only | Bought (some enemies go home, never a captain), Doubt (enemies hit less hard) |

- One or two players hold two posts each, more players one each. One more place at each post for every four players.
- An officer holds the posts nobody finished: a weak card, which everybody may play.
- 20 seconds between two cards of the team. A battle started again gives the cards back. Another operation empties the hands.
- The cards touch soldiers only, never a block. They are not in the great battle.
- The rules are in `dune_intrigue_engine.js`, the game in `dune_intrigue.js`, the test in `tools/test_intrigue.js`. The secret hand comes from the board game Dune: Imperium; the cards and their numbers are the pack's own.

Operators: `/dune_intrigue on`, `off`, `state`, `reset`, `give <post>`.

### 9.14 The storyteller

A team may choose how danger comes to it. The storyteller sits in the tavern of every colony and beside the naib of a sietch, and tells three tales.

| Tale | What comes | Camps, compared with no tale |
| --- | --- | --- |
| The saga | Danger grows, breaks in a wave with a raid on the colony, then rests, again and again | about 1.2 times |
| The calm tale | Long quiet times, never a raid of its own | about half |
| The wild tale | No warning, no order; every second wave brings a raid | about the same |

- Without a tale nothing changes: camps and raids stay as they were.
- The tale is the same for the whole team. It moves on only while somebody of the team plays, and it may be changed after 20 minutes of play.
- A heavy loss gives 30 minutes of rest: a lost battle, 3 citizens lost in a raid, or several deaths in 10 minutes (3 alone, one more for each friend online). Not twice within 90 minutes.
- The rest holds back a planned raid of the colony. A wave brings one only after 7 nights without a raid.
- The tale touches the camps and the raids of the colony only. The great battle, the assaults and the operations do not follow it.
- The rules are in `dune_teller_engine.js`, the game in `dune_teller.js`, the test in `tools/test_teller.js`. The idea comes from the storytellers of RimWorld; the tales and their numbers are the pack's own.

Operators: `/dune_teller on`, `off`, `state`, `next` (turns the page), `loss` (acts as after a heavy loss).

## 10. Risks

| Risk | Answer |
| --- | --- |
| Hours are guesses | Batch 0 before batch 2 |
| Great battles are too heavy for a small server | Total in figures, visible number set by the host, floor of 40 |
| Players feel useless among soldiers | Guns, charges, flags and the commander need a player; soldiers hold, they do not win |
| Supply becomes a chore | One operation at a time, no penalty when ignored, factories can fill the depot alone |
| A player alone is crushed | Mercenaries, free levy, x1 stocks, 70 % of the great army given by the House |
| Soldiers get stuck on dunes | Short paths, posts near the depot, follow limited to 32 blocks |
| Our soldier code costs more than expected | The rules do not depend on it; Villager Recruits stays a second choice (section 3.9) |
| Factory goods create money | `balance_model.py` in the checks |
| Too many chat lines, 11 languages | Three lines a day for the front; few keys, sentences with parameters |
| Eras need many models and voices | Eras 1 to 3 first, with what exists. One shared world for all distant places |
| 200 hours become filler | Never the same place, enemy and plan twice in an era; a real ending after each era; no waiting, no larger quantities |
| The 200 hour minimum is not reached | Today it is not: 114 to 143 hours by default for one player alone, probable reading, 40 to 53 in the low one ([HOURS.md](HOURS.md)). The 34 unused events do not close the gap. Measure the quickest profile after each era, write new operations if it is short, never promise it before |
| Scripted leaders become predictable | Tempers drawn at each era, method changed after two failures |
| Platform rules on AI | No model in the pack. Separately, check the disclosure rules for content already made with AI before release (#172 to #174) |

## 11. Questions for the owner

| # | Question | Default |
| --- | --- | --- |
| 1 | Small front first, then the great battle, then the leaders? | Yes. The great battle is built on the front |
| 2 | If the great battle is lost, what is lost? | Time and half of the stock. Never the base or the save |
| 3 | Must every end of the story need an army, also for the Bene Gesserit and the smugglers? | Yes, they call an ally's army and pay for it |
| 4 | Do eras follow the books, or may players change them? | Players may change them at two hinges per era |
| 5 | A new era resets the war and halves reputation, and keeps the base. Is that right? | Yes, after a vote |
| 6 | Are the books of Brian Herbert and Kevin J. Anderson welcome? | Yes, as optional memories, never needed to finish |
| 7 | After era 3, do we build eras 4 to 6? | **Answered**: yes, 200 hours is a minimum. They come out one by one; the measure after era 3 corrects their content |
