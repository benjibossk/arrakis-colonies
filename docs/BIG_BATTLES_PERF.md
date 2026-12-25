# Big battles: performance study

Written 2026-12-25 for Minecraft 1.21.1, NeoForge 21.1.268. This is a study. No game code was written, and no server or client was started: the test bench was in use.

**No soldier benchmark exists yet.** Every figure has a label:

- **M**: measured, by us or by a published source.
- **C**: calculated from code or data we read.
- **A**: assumed. To be replaced by the bench in section 8.

## 1. Answer in short

| Question | Answer |
| --- | --- |
| Route | Our own light soldier with a squad brain, plus a two-level battle: near troops are real, the rest are numbers |
| Real soldiers at once, good PC | Start at 120 (both sides). Aim for 200 if the bench allows it (A) |
| Real soldiers at once, modest host | Start at 40, for 1 to 4 players (A) |
| Soldiers in the whole battle | 400 to 1,000. Only the real ones cost tick time; the others are counters (C) |
| Extra figures seen far away | Up to 80 silhouettes, drawn by the client only (A) |
| Vehicles | 6 of ours driven by soldiers, 1 enemy Sable ship in flight (A) |
| Explosions | Damage and effects only. A few small craters in the battle zone, repaired afterwards |

What limits the count is different on each side. With today's soldiers, it is first the server (target search and paths). With the light soldier, it is first the client (relief models).

## 2. Where the time goes

### What we have to spend

Measured in our pack on the Ryzen 3800X with one player ([PERFORMANCE.md](PERFORMANCE.md)): 7.4 ms per tick on average, P95 14.4, P99 16.1 (M). A tick must stay under 50 ms to hold 20 TPS. We plan for 40 ms at P95, so about 25 ms is free for a battle on that machine with one player (C).

### Server

Read in the vanilla 1.21.1 source and in our `Soldier.java`.

| Cost | What the code does | Size with 200 soldiers |
| --- | --- | --- |
| Target search | Each soldier tests every soldier within 28 blocks, with a line-of-sight ray for each candidate that passes the cheaper tests | Up to 40,000 tests per scan round, about one round per second (C, worst case, all in range) |
| Paths | `MeleeAttackGoal` asks for a new path every 4 to 10 ticks, more when far or when it fails | About 200 to 600 path searches per second (C) |
| Collisions between soldiers | Every living entity looks for its neighbours each tick and pushes them | 4,000 area queries per second (C). Dense crowds cost most |
| Leader search | `FollowLeader` scans a 24-block box about once per second | About 200 scans per second (C) |
| Shots | Each shot is a real arrow entity that lives up to 40 ticks | 100 riflemen at one shot per 1.5 to 2 s: 50 to 65 new entities per second (C) |
| Tracking | Up to about 3 packets every 3 ticks, per soldier, per player | Up to 4,000 packets per second per player, 32,000 for 8 players (C, upper bound) |
| EasyNPC logic | Full mob plus its own objectives and data | Not measured, no published figure |

Published figures that help to set the scale:

| Source | Figure | What it tells us |
| --- | --- | --- |
| [Async](https://modrinth.com/mod/async) | 9,000 villagers, Ryzen 9 7950X3D, 1.21.4, with Lithium: 225 ms per tick (M, by its author) | About 0.025 ms per villager out of combat, on a much faster CPU (C) |
| [Sepals](https://modrinth.com/mod/sepals) | 800 frogs in a 7x7 pen, 1.21: 53.6 ms vanilla, 54.4 with Lithium, 10.2 with Sepals (M, by its author) | About 0.067 ms per crowded mob (C). Crowding is expensive, and Lithium did not help in that case |

No published tick time was found for fighting soldiers, Villager Recruits, Warhost, Colonies at War, or a number of Sable ships.

### Client

| Item | Boxes | Source |
| --- | --- | --- |
| Vanilla zombie | About 7 | C |
| Harkonnen trooper relief outfit | 87 | M, counted in the JSON |
| Other relief outfits | 47 to 109 | M |
| Held weapons | 20 to 83 | M |
| Complete Harkonnen soldier | 160 to 175, so about 4,000 vertices | C |

200 full soldiers are about 800,000 vertices prepared by the CPU each frame (C). This is over 20 times the same crowd of zombies. Shaders draw entities again for shadows, so the cost can nearly double (A).

Other points:

- `PnjRenderer` runs a regular expression for each soldier on each frame. Caching the result per entity is an easy gain.
- Particles must have a cap per second for the whole battle, not per shot.

## 3. How many soldiers

### Method

Free time = 40 ms - P95 of the pack - cost of the other players. A modest host is taken as half the speed of ours.

| Input (A, except the pack P95) | Good PC | Modest host |
| --- | --- | --- |
| P95 of the pack, one player | 14.4 ms (M) | 28.8 ms |
| Each extra player | 1 ms | 2 ms |
| Existing soldier or tuned mob, in combat | 0.10 to 0.25 ms | Double |
| EasyNPC or MineColonies raider, in combat | 0.15 to 0.35 ms | Double |
| Light soldier | 0.03 to 0.07 ms, plus 2 ms fixed | Double |

### Server limit (C, from the assumptions above)

| Host | Players | EasyNPC or raiders | Existing entities, throttled | Light soldier |
| --- | --- | --- | --- | --- |
| Good PC | 1 | 73 to 170 | 100 to 255 | 335 to 785 |
| Good PC | 4 | 64 to 150 | 90 to 225 | 295 to 685 |
| Good PC | 8 | 53 to 124 | 74 to 185 | 235 to 550 |
| Modest | 1 | 16 to 37 | 22 to 55 | 50 to 120 |
| Modest | 4 | 7 to 17 | 10 to 25 | 8 to 19 |
| Modest | 8 | 0 | 0 | 0 |

How to read it:

- The figures suppose a cost per soldier that does not grow. With today's target search it does grow, so the high ends of the two middle columns are optimistic.
- The modest host has almost nothing left with 4 players and nothing with 8. There, a battle needs a lower simulation distance or a separate server machine. Otherwise it stays in numbers.
- The client sets a lower limit than the light soldier column. This is why the start caps below are lower.

### Start caps to put in the config

| Profile | Real soldiers per battle | Per server | Real battles at once |
| --- | --- | --- | --- |
| Weak | 40 | 40 | 1 |
| Medium | 80 | 80 | 1 |
| Strong | 120, then 200 if the bench passes | 160, then 240 | 2 |

More players must not simply mean more real soldiers. They can raise the number in reserve, the number of waves or the number of squads to lead.

## 4. Options compared

| Option | Gain | Problem | Verdict |
| --- | --- | --- | --- |
| (a) Existing entities, throttled | Little work. Good for camps of 10 to 30 | Costs of section 2 remain | Keep for camps and small raids |
| (b) Light soldier, squad brain | Removes most searches and paths | Java work, simple behaviour | **Chosen** for battles |
| (c) Two-level battle | Large armies at a fixed cost | Must hide arrivals and departures | **Chosen**, with (b) |
| (d) Another mod | Ready features | Look, licence or no figures | Recruits as a benchmark only |

### Soldier and war mods

| Mod | NeoForge 1.21.1 | Licence | Notes |
| --- | --- | --- | --- |
| [Villager Recruits](https://modrinth.com/mod/villager-recruits) | Yes, 1.15.2, 2026-11-04 | All rights reserved | Groups, orders, claims, sieges. Uses its own villagers and emeralds, not our relief outfits. No code reuse, no modified jar |
| [Colonies at War](https://www.curseforge.com/minecraft/mc-mods/colonies-at-war-walls-and-warfare-for-minecolonies) | Yes, 0.4.5 beta, 2026-12-17 | GPLv3, confirmed on its page and its [repository](https://github.com/Lovkar-Squid/colonies-at-war) | Player present: real raid. Town empty: strength roll with luck. War Room hires 2, 4, 6, 9 or 12 guards |
| [Warhost](https://www.curseforge.com/minecraft/mc-mods/warhost) | Yes | GPLv3 on its page. We did not find its source repository | Orders: patrol, guard, follow, move, attack, stay. Catapults, ballistas, cannons, trebuchets |
| [War 'N Taxes](https://www.curseforge.com/minecraft/mc-mods/minecolonies-war-n-taxes) | Yes | Not checked | Sieges between colonies |
| [Easy NPC](https://modrinth.com/mod/easy-npc) | In the pack | MIT | Good for named characters and dialogue, not for crowds |

GPL code copied into one of our mods would put that mod under the GPL when we distribute it. We only take ideas. The most useful one is from Colonies at War: a real fight if players are there, a calculation if not. Its number of guards is small, so it proves nothing about large battles.

### Optimisation mods

| Mod | Licence | Verdict |
| --- | --- | --- |
| Lithium, Sodium, ModernFix, FerriteCore | Already in the pack | Keep. They do not solve soldier logic |
| [Accelerated Rendering](https://www.curseforge.com/minecraft/mc-mods/accelerated-rendering) | MIT | **Test on the client.** Moves vertex work to the GPU. 1.0.18 for 1.21.1 is an alpha, needs OpenGL 4.6, gives no figures in text |
| [Sable: Optimized Entities](https://modrinth.com/mod/sable-optimized-entities) | MIT | **Test on the server.** Targets the cost of tracking many entities for many players with Sable |
| Async, Sepals | GPLv3 | No. Only alphas for 1.21.1 |
| EntityCulling, ImmediatelyFast, ServerCore, C2ME | - | Already refused in [PERFORMANCE.md](PERFORMANCE.md) |

## 5. Recommended design

### Squad brain

One brain leads 8 to 12 soldiers. A soldier has no goals of its own: it walks to its place, faces its target, fires or strikes when told.

| Task | Today | With squads (200 soldiers, 20 squads) |
| --- | --- | --- |
| Thinking | 200 mobs, every other tick | 20 squads every 10 ticks, so 2 per tick |
| Paths | 200 to 600 searches per second | 1 flow field per objective, rebuilt only on change. 20 leader paths at most for custom orders |
| Targets | Up to 40,000 tests per round | Squad against squad: 10 x 10 pairs, then 10 x 10 soldiers for each engaged pair |
| Sight | One ray per candidate | One ray per squad pair, plus one per aimed shot at a player. Cap: 40 per tick |
| Shots | Arrow entities | Hit chance calculated, one small packet, the client draws the beam |
| Collisions | Push between all neighbours | None between soldiers. Places in the formation keep them apart |
| Movement packets | One set per soldier | One packet per squad every 4 ticks |

A **flow field** is a map of the battle zone where each cell gives the direction to the objective. One calculation serves every soldier, in contrast to one path each. For a zone of 128 x 128 blocks this is 16,384 cells. Its calculation must be spread over about 10 ticks.

The network gain: a squad packet is about 100 bytes (12 of header, 9 per soldier). At 5 per second, 20 squads need about 10 kB/s per player, so 80 kB/s for 8 players and 800 packets per second in total, before protocol overhead (C).

### Orders from players

A player orders a squad, not a soldier.

| | One order per squad | Full AI per soldier |
| --- | --- | --- |
| Cost of a move order for 10 soldiers | 1 path, 10 place calculations | 10 paths, repeated in combat |
| Narrow passages | Formation changes to a column | Each soldier finds its way, often in a jam |
| Behaviour | Uniform, readable | More varied |
| Verdict | **Chosen** | Only for companions and heroes |

Orders for the first version: `FOLLOW`, `MOVE`, `HOLD`, `ATTACK`, `RETREAT`. Formations: line, column, loose. A place that falls in a wall moves to the nearest free cell. A soldier more than 24 blocks from its squad walks back along the flow field; if it is stuck for 10 s and no player sees it, it is moved.

Limit orders to 4 per second per player. The server checks that the player owns the squad, is in the battle and is within range.

### Two-level battle

| Level | Where | What exists |
| --- | --- | --- |
| Real | Within about 64 blocks of a player | Light soldiers, vehicles, cannons |
| In numbers | The rest of the zone and the reserves | Counters per squad: men, morale, ammunition, position |
| Backdrop | Beyond the real troops, client only | Smoke, flashes, sound, silhouettes. No server entity, no damage |

Rules:

- A squad becomes real as one unit, at an entry point: transport ship, trench, gate, dune crest. Never in view of a player at less than 48 blocks.
- A squad returns to numbers when no player is within 96 blocks for 10 s. The gap between 64 and 96 prevents constant switching.
- The losses of a real squad go back to its counter. Nobody is counted twice.

### Battle without players

When no player is present, no entity is created and no chunk is kept loaded. `dune_war_engine.js` already has pure rules, a fixed random seed and a test (`node tools/test_war.js`). Add one function there: forces, supplies, terrain and seed as input; losses and winner as output. The same input must always give the same result.

If players arrive during such a battle, real squads are created from the current counters. If all players leave, the real squads go back to numbers after 30 s.

### Models by distance

House style requires volume near the player. The merged models below keep it.

| Distance | Model | Boxes | Max soldiers |
| --- | --- | --- | --- |
| 0 to 16 blocks | Full relief outfit and weapon | 160 to 175 | 40 |
| 16 to 40 blocks | Merged, still in relief | About 30 | 60 |
| Over 40 blocks | Merged simple volume, no layers | About 8 | The rest |

For 200 soldiers this gives about 225,000 vertices in place of 800,000 (C). The nearest soldiers get the best models when the cap is reached. The simple models must come from the existing generators (`tools/relief_pillards.py`, `tools/pillards_dune.py`), never by hand. Held shields and glow layers are drawn only on the first level.

### Constraints for story and balance

- One real battle at a time on most hosts. Plan the others in numbers.
- A battle takes place in a prepared zone of at most 128 x 128 blocks, on land, outside colonies or at their edge.
- Waves of 2 to 4 squads, at least 20 s apart, never the whole army at once.
- Count victory in objectives and in total losses, not in visible bodies.
- Supplies and hired soldiers can be counters in the battle record. They cost nothing.
- Difficulty by number of players must change counters and waves, not the cap on real soldiers.
- Our soldier list has no Atreides or smuggler troops yet.
- First version: soldiers do not fight on moving Sable ships.

## 6. Vehicles, cannons, bombs

| Item | What exists | How soldiers use it | Limit |
| --- | --- | --- | --- |
| Sandbike, buggy, ornithopter | `VehicleEntity` in `dune-vehicles`. Only a player can drive. No weapons | Add a server input (forward, left, right) set by the squad brain. The driver and gunner are drawn as passengers | 6 (A) |
| Soldiers' cannon | Nothing | New light entity: turns, waits 2 s, calculates the impact point, warns with a sound and a mark on the ground, then deals damage | 6, one shot per 5 s each (A) |
| Players' cannon | Create Big Cannons 5.11.7 | Players only. A cannon mount can be aimed by code, but it is a contraption with real shells | Needs a config change, see below |
| Planted bomb | The family atomics script: fuse, saved state, no broken blocks. The Enfeil battle: a bomb carried to a tower | One soldier of a squad gets the order `PLANT`; the others cover. The bomb is a saved record and one entity | 4 (A) |
| Sable ship | Frigates and balloons. Not measured in combat | Transport or scenery. Its movement is a script, without a soldier as pilot | 1 in flight. 2 only after a test (A) |

Sable simulates each ship every tick ([guide](https://space-node.net/blog/create-aeronautics-server-guide-2026)). A small balloon flight gave a server average of 6 ms in our test (M, [SHIPS.md](SHIPS.md)), but the cost of one more frigate is unknown. Assembling a ship also happens in one go, so do it before the battle. For more aircraft, use ornithopter entities.

### Explosions

A vanilla explosion of strength 4 sends 1,352 rays through the blocks, then checks the exposure of each entity (C, from the source). Broken blocks add light, drops and network traffic.

1. **Our explosions break nothing.** They take the entities in a radius from the squad grid, do one sight test per squad, then apply damage. The client draws the rest.
2. **Craters are optional and small.** Only natural blocks without stored data, only in the battle zone, never in a colony or a claim. At most 64 blocks each and 10 at once.
3. **Each crater is written to disk before the blocks change.** It is repaired after the battle, or at the next start after a crash.
4. **All block changes go through one queue**: 32 per tick at most, and none while the tick is over 45 ms.
5. **Create Big Cannons is set to `ALL_DAMAGE` today**, so its shells destroy blocks. `NO_DAMAGE` keeps only entity damage. This is a decision for the team, because it also removes sieges by players on enemy walls. The setting is for the whole server.

The add-on [CBC Safe Artillery](https://www.curseforge.com/minecraft/mc-mods/cbc-safe-artillery) offers shells without terrain damage. We have not tested it.

## 7. Safeguards

### Budget that follows the server

Every second, read the tick times (`getTickTimesNanos`) and take the P95 of the last 100.

| P95 | Action |
| --- | --- |
| Under 35 ms for 10 s | Allow one more squad, up to the cap |
| 35 to 42 ms | No new squad |
| Over 42 ms for 3 s | Squads think half as often, no craters, waves wait |
| Over 48 ms for 3 s | Return the farthest squad to numbers, one every 2 s |
| Over 60 ms for 10 s | End the real battle and finish it in numbers. Tell the players |

A squad within 24 blocks of a player is returned last. Soldiers never vanish in front of a player: they retreat first.

### Cleanup and chunks

- The soldier type uses `noSave()`. Soldiers are never written to disk, so a crash leaves none behind.
- The battle record is saved every 10 s and at shutdown. After a restart, the battle starts again from its counters or ends in numbers.
- When a battle ends: remove soldiers, vehicles, cannons and bombs by battle id, then repair craters.
- A battle never forces chunks to load. It uses the chunks that players already load. Simulation distance is 10 chunks, which covers the zone if a player is inside.
- Check the zone before the start: mostly flat, no colony, no claim, chunks loaded.

### Settings

| Side | Setting | Weak | Medium | Strong |
| --- | --- | --- | --- | --- |
| Host | Real soldiers per battle | 40 | 80 | 120 |
| Host | Squad thinking interval | 20 ticks | 10 | 10 |
| Host | Vehicles and cannons | 2 + 2 | 4 + 4 | 6 + 6 |
| Host | Enemy Sable ships | 0 | 1 | 1 |
| Host | Craters | Off | Off | On |
| Client | Full models | 12 | 24 | 40 |
| Client | Middle models | 20 | 40 | 60 |
| Client | Silhouettes | 0 | 40 | 80 |
| Client | Battle particles per second | 100 | 300 | 600 |

The host and each player choose their own profile.

## 8. Test protocol

Do this when the bench is free. Use a copy of the pack, never the live one: Recruits must not enter the pack for a test. Do not run other heavy work on the machine.

### Setup

- Flat sand arena of 128 x 128, generated beforehand, daytime, no weather, no colony.
- One server and one client on the same machine, as our players do. Client 1600x900, view distance 10, vsync off, no shaders. `dune-bench-client` keeps the mouse free.
- Same place and same camera path each time. Two sides at equal strength, 40 blocks apart, half melee and half ranged. Give soldiers a very large health so that the number stays constant.
- 60 s warm-up, 120 s of measurement, 3 runs. Keep the median run.

### Runs

| Series | Subject | Counts |
| --- | --- | --- |
| R0 | Empty arena | 0 |
| R1 | Current `dune-creatures` soldiers with the `dune-pillards` renderer | 50, 100, 200, 400 |
| R2 | Villager Recruits, unmodified, two hostile groups | 50, 100, 200, 400 |
| R3 | Prototype | 50, 100, 200, 400 |
| R4 | EasyNPC, then MineColonies raiders | 50, 100 |
| R5 | Best of R1 to R3, with 4 then 8 players (`dune-testplayers`) | 100, 200 |
| R6 | Best of R1 to R3, plus 6 vehicles, 6 cannons, then 1 Sable ship | 100 |
| R7 | Client only: with and without Accelerated Rendering, then with shaders | 200 |

Stop a series when the average tick passes 100 ms. The test players do not move and have no client, so R5 measures the server only.

For a fair comparison, also run R1, R2 and R3 with an invisible model, or with the camera turned away. This separates the server from the drawing cost. Recruits has simpler models than ours, so its FPS alone proves nothing.

### Measurements

| Figure | How |
| --- | --- |
| Tick average and P95 | Test script writes every tick time to a CSV. Cross-check with `/spark tps` |
| Where time goes | `/spark profiler start --timeout 60` |
| FPS average and 1% low | Frame times written by the bench client |
| Traffic per player | Bytes and packets counted at the server connection |
| Memory | `/spark health --memory` |

```
/testplayer add ...
/dunebattle bench <vanilla|squad> <count> <seconds>
/spark tps
/spark profiler start --timeout 60
/dunebattle stop
```

`/dunebattle` is part of the prototype and does not exist yet. R1 can use `/summon` in a function before that. Recruits are placed with their spawn eggs or commands; check which ones exist first.

### Pass marks

| Run | Tick P95 | Tick average | Client | Traffic per player |
| --- | --- | --- | --- | --- |
| 100 light soldiers, 1 player | Under 30 ms | Under 18 ms | 60 FPS average, 1% low over 40 | Under 30 kB/s |
| 200 light soldiers, 1 player | Under 40 ms | Under 25 ms | 60 FPS average, 1% low over 30 | Under 50 kB/s |
| 200 light soldiers, 8 players | Under 45 ms | Under 30 ms | Not measured | Under 50 kB/s |

### Choice after the figures

- R3 costs at most half of R1 at 200 soldiers: continue with the light soldier.
- R1 already passes at 100 and 100 is enough for the team: stop, keep the current soldier with throttled goals, and work on the models only.
- R2 beats R3 on the server by more than 30%: look again at Recruits as a dependency, and ask its author about the look and the use in a modpack.

## 9. Prototype

Scope: 2 to 3 days. Two sides, one arena, infantry only. No vehicles, bombs, craters, numbers level or final models. New mod `mods-src/dune-battles`.

### Classes

| Class | Role |
| --- | --- |
| `BattleManager` | One per server level. Starts, ticks and ends battles. Holds the budget |
| `Battle` | Id, zone, sides, squads, state |
| `Squad` | Brain: order, formation, target squad, morale, members |
| `BattleSoldier extends Mob` | Health, troop type, squad id. No goals, no push, no path. Must stay a `LivingEntity` so that players' weapons work |
| `ZoneGrid` | For each column: floor height, passable or not. Built once, spread over ticks |
| `FlowField` | Distance and direction to one objective. Calculated in slices |
| `CombatResolver` | Hit chance, damage, one sight ray per squad pair |
| `Governor` | Tick P95 and table of section 7 |
| `BattleNet` | Packets below |
| `ClientSquads` | Smooth movement between two packets, shot effects |
| `BattleSoldierRenderer` | Reuses `PnjRenderer`, with 2 levels: full, and a simple volume |

Register the entity with `noSave()`, `clientTrackingRange(8)` and a very large `updateInterval`, so that `BattleNet` sends the positions. **Warning from the source:** `ServerEntity` still sends an update when the entity data changes or when `hasImpulse` is set. Do not store changing values such as the target in synced data.

### States

| Object | States |
| --- | --- |
| Battle | `PREPARE` > `RUN` > `CLEANUP` > `DONE`, with `PAUSED` if no player is near |
| Squad | `IDLE`, `MOVE`, `ENGAGE`, `REGROUP`, `RETREAT`, `DEAD` |
| Soldier | `FORM`, `AIM`, `FIRE`, `STRIKE`, `DOWN` |

### Order of work in a tick

1. Governor: read tick time.
2. Flow field: one slice, 1 ms at most.
3. Squads whose turn it is (`tick % 10 == squadId % 10`): choose target, state and places.
4. All soldiers: one step towards their place, using the floor height of the grid. Do not call the full block collision.
5. Fights: apply the shots planned for this tick.
6. Network: squads whose turn it is (`tick % 4 == squadId % 4`).

### Packets

| Packet | Direction | Content |
| --- | --- | --- |
| `SquadInfo` | To client, on start of tracking | Squad id, side, troop type, list of entity ids |
| `SquadMove` | To client, every 4 ticks | Squad id, tick, origin, then per soldier: index, dx, dy, dz as shorts, yaw, state |
| `SquadShots` | To client, one per squad and tick at most | Squad id, then per shot: shooter index, target entity id or point, hit or miss |
| `SquadOrder` | To server | Squad id, order, position or target id, formation |

Send only to players who track the squad. Send a full position every 5 s to correct errors.

### Data

Arena and forces, in `data/dune/battles/<name>.json`:

```json
{
  "zone": { "center": [0, 70, 0], "size": 128 },
  "seed": 42,
  "sides": [
    { "house": "HARKONNEN", "entry": [-40, 0], "objective": [40, 0],
      "squads": [ { "troop": "HARKONNEN_RIFLEMAN", "size": 10, "count": 5 } ] },
    { "house": "FREMEN", "entry": [40, 0], "objective": [-40, 0],
      "squads": [ { "troop": "FREMEN_WARRIOR", "size": 10, "count": 5 } ] }
  ]
}
```

### Steps

| Day | Work | Check |
| --- | --- | --- |
| 1 | Bench command, CSV output, runs R0 and R1. Entity and grid | We have our first real figures |
| 2 | Flow field, squads, combat, squad packets | 100 soldiers fight without error, no soldier left after `/dunebattle stop` or a restart |
| 3 | Two model levels, orders `MOVE`, `HOLD`, `ATTACK`, runs R2 and R3 | Table of figures, then decision |

Two parts can be tested without the game: `FlowField` and `CombatResolver` must not use Minecraft classes.

### When to abandon

| Fact | Then |
| --- | --- |
| Light soldier over 0.10 ms each on the 3800X, after one round of profiling | The base cost of a living entity is too high. Use at most 80, or draw squads as one entity |
| Movement looks jerky or soldiers cross walls after day 3 | Return to vanilla movement with one path per squad |
| 200 soldiers under 40 FPS with the model levels | Lower the real cap to 100 and use more silhouettes |
| Sable or Create conflict that needs a change in their code | Use vanilla movement packets and compare again |
| R1 is good enough at 100 | Do not build the new mod. Improve the current soldier |

## 10. What we do not know

- The real cost per soldier, for every option. This is the largest doubt, and section 3 depends on it.
- The speed of a typical modest host. Half of ours is a guess.
- The cost of extra players, of shaders, and of one more Sable ship.
- Whether squad packets work well with the network path of Sable. To check on day 2.
- Whether Accelerated Rendering accepts our relief layers.
- Whether the terms of Recruits allow our use in a modpack. The text on its page is not clear to us.
- How far a uniform squad feels alive to players. Only a played test can say it.

## First results (2026-12-25)

R1, current soldiers, measured (M) with `/dunebattle bench vanilla`. Flat sand world, no colony, one server and one client on the same PC, fixed camera, 1600x900, view distance 10, no frame limit. 60 s of warm-up, 120 s measured, median of three runs.

| Soldiers | Tick average | Tick P95 | Tick P99 | FPS average | 1% low |
| --- | --- | --- | --- | --- | --- |
| 0 | 2.9 ms | 3.4 ms | 3.8 ms | 1659 | 475 |
| 40 | 4.5 ms | 5.7 ms | 6.6 ms | 262 | 125 |
| 100 | 6.8 ms | 8.5 ms | 9.6 ms | 118 | 61 |
| 200 | 10.2 ms | 12.6 ms | 14.3 ms | 73 | 38 |

- The tick and FPS targets for 100 and 200 soldiers hold with the current soldiers, so the light soldier per squad is not needed yet.
- Another program was using about two cores during part of the runs with 100 and 200 soldiers, so these figures are more likely too high than too low.
- Not measured: a real world with colonies and factories, shaders, network traffic, several players, 400 soldiers.
- The cap stays at 120 until a full battle has been measured in a real world.

## The six aims of the front

Not measured. What the code allows (`dune_sixfronts.js`):

| Point | Limit |
| --- | --- |
| Entities of one operation, ours, theirs, carts and people | 32 at most in the simulation, inside the shared cap of 120 |
| Rules and searches | Once a second; walls counted every 10 s |
| Carts and people | Moved every 2 ticks, no path search |
| Sentries | No AI; they turn their head every 6 s |
| Chunks | Tickets renewed every 20 s, no forced chunk |
| Outside a battle | One look a second at saved data; the harvester is built in small steps |

To measure: `/spark profiler` during a hold with `/dune_players 8`.
