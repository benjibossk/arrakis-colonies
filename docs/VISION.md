# Vision: the guiding line

Reviewed on 2026-12-24 against the wiki, the design and the state of the code. It restates what the pack is for, so every task can be checked against it. Items marked **[PROPOSAL]** are not decided yet.

## One sentence

A co-op (or solo) adventure where you found a colony on Arrakis for a Great House, grow it with MineColonies, build machines and flying craft with Create and Create Aeronautics, travel between the worlds of Dune and fight the other Houses until yours reaches its own aim, all in a Minecraft way, not a copy of the books or the games.

## Pillars

1. **Co-op first.** Several players share a colony and a team (FTB Teams). Solo must also work. PvE only.
2. **Colony as the core loop.** MineColonies is the spine: citizens, buildings, guards, tribute. Everything else feeds it or protects it.
3. **House identity.** Each Great House changes what you play: look, buildings, citizens' skills, quests, allies and enemies.
4. **Machines and flight.** Create builds the economy (spice, water, power). Create Aeronautics (Sable physics) builds the vehicles: ornithopters, carriers, harvesters, sky craft. Machines are how you cross the desert and reach other worlds.
5. **Several worlds.** Arrakis is home. Other dimensions are reached by craft and by the Guild (paid travel). Each has its own biomes, enemies and quest chapter.
6. **A Minecraft reading of Dune.** Same themes (water, spice, houses, the worm) but built from Minecraft rules: blocks, crafting, redstone-like logic. Not a port of the novels or of any Dune game.
7. **Made by people, sped up by AI.** AI saves time because there is no budget; it does not replace artists, designers and mappers, and we look for real ones.

## The loop

Arrive and survive (water, shelter) -> found the colony -> gather spice -> pay tribute and trade -> unlock buildings, craft and skills -> defend against raids and worms -> build craft -> reach a new world -> House quest chapter advances.

## Great Houses

| House | Role in play **[PROPOSAL]** | Colony specialty | Look |
| --- | --- | --- | --- |
| Harkonnen | Industry and force | Guards, mines, heavy machines | done in layers |
| Atreides | Honour and logistics | Trade, healers, loyal citizens | in progress |
| Fremen | Desert survival | Water, stillsuits, worm riding | in progress |
| Corrino | Court and tax | Taxes, Sardaukar elite | in progress |
| Smugglers | Neutral trade | Black market, fast craft | in progress |
| Bene Gesserit | Influence | Knowledge, advisers, rare buffs | to redo |

The player picks a House at the start. It decides the starting world, the building style, the quest chapter and the **skill tree**. **Decided: skills are per player** (the `skills` mod is already in the pack). Citizens keep their normal MineColonies job levels.

## Worlds (dimensions)

**Decided: the chosen House decides the world where you spawn.** Each House starts at home, then travels by ship.

| House | Start world | Idea |
| --- | --- | --- |
| Atreides | Caladan | Sea, green, calm start, then exile to Arrakis |
| Harkonnen | Giedi Prime | Industrial, dark, hard |
| Corrino | Kaitain | Palace, politics, Sardaukar |
| Fremen | Arrakis (sietch) | Deep desert survival |
| Smugglers | Arrakis, their own site | Trade, fast craft |
| Bene Gesserit | Wallach IX | Knowledge, influence |

Arrakis is the common ground where every House ends up (spice). The six worlds exist; Enfeil is in work.

**Travel (decided):** by ship, and the Guild can be paid to use portals and get **safe routes**. Without the Guild, the flight is free but dangerous (raids, worms, storms, no guarantee).

See point 5 of the review below: this rule is the one that contradicts the source most.

## Create and Create Aeronautics

- Spice, water and power are Create machines (refining, windtrap, distillation).
- Aeronautics craft are the player's vehicles: ornithopter (already added), cargo carrier, harvester platform, escort. Sable gives real physics, so crash, weight and wind matter.
- Flight is the gate to other dimensions: a craft that is built well enough can leave the surface. **[PROPOSAL]**
- Worms attack ground machines and vibrations, not flying craft, so air travel is the safe but costly way.

## What exists today

- Six worlds: Arrakis, Caladan, Giedi Prime, Kaitain, Salusa Secundus, Wallach IX. Each House starts on a planet, then lands at its own site on Arrakis.
- 165 quests. The six House stories can be followed from the first quest to the last (checked on a new server; the steps won by a place or an event were validated by command, not played).
- A war between the Houses run by the server: orders, planets and spice held, treason, and one aim per House.
- Eighteen flying ships and machines with a helm and seats, worms of four sizes that can be ridden, patrols, camps, raids, storms, contracts, caravans.
- Outfits in relief, the same for characters and players; a skill tree per House.

## Gaps against the vision

1. No character of the books is met in the game, and few story steps have a scene.
2. The six Houses end the same way: the same three war quests and the same gauge.
3. The colony hardly takes part in the stories.
4. Colony buildings: only part of the levels and styles have been built in game.
5. Not played yet by a real group of five over a whole evening.

## Review of 2026-12-24: what we challenge

The novels come first, then the films; the wiki is used to check both. "Keep" and "Fix" need no decision. **[PROPOSAL]** waits for the owner.

| # | What the vision says | What is wrong with it | Verdict |
| --- | --- | --- | --- |
| 1 | "Found a colony, grow it, build, travel" | It says what you do, never why, nor when you have won | **Fix.** Add the end: "until your House reaches its own aim" |
| 2 | Co-op first, solo works | Nothing against it. A House has several trades (pilot, spotter, miner, guard), which suits a group | **Keep.** Give the group real roles: the spotter in the air is the first |
| 3 | PvE only | Right for the world, but the ritual duel (the Amtal rule, kanly) is at the heart of the books | **Keep, with one exception [PROPOSAL]:** a duel both sides accept, blades only, in a circle, nothing lost on death |
| 4 | The colony is the spine | A player can finish a House story and almost ignore the colony | **Fix.** From act 2, each story asks its own thing of the colony: Atreides healers, Harkonnen a quota of workers, Fremen a water reserve, Corrino a tax, smugglers a hidden store, Bene Gesserit a school |
| 5 | Without the Guild, flight between worlds is free but dangerous | In the source nobody leaves a system without the Guild: this is what makes the Guild powerful | **[PROPOSAL]** Our ships fly over a world. Between worlds, a Guild heighliner carries them. The choice is not "Guild or no Guild" but the declared passage (dear, safe) or the hidden one (cheap, searched, bribes) |
| 6 | Bene Gesserit start on Kaitain | Their seat at that time is Wallach IX, and this world now exists in the pack | **Done 2026-12-24.** They start on Wallach IX with Reverend Mother Mohiam; the report at Kaitain stays a step of the story |
| 7 | Fremen are "very hard", 4 of 5 | They are the masters of the desert. What is hard for them is metal and machines | **Fix the card.** Two notes instead of one: *desert* and *workshop*. Fremen: desert easy, workshop very hard. Harkonnen: the reverse |
| 8 | Every House has its story | All six end with first order, five orders, aim reached | **Fix, the most important.** One last act per House, below |
| 9 | 25 hours in a pair, 30 alone | The war aim alone asks 27 to 30 hours alone, so the end comes after the story and feels like waiting | **Done 2026-12-24.** The last act opens when the story is finished and the gauge is at 60; winning it reaches the aim |
| 10 | Exile of the Atreides | The fall of Arrakeen is told, never lived. It is the strongest scene of the first book | **Done 2026-12-24.** The night Arrakeen fell is played at the wreck: the fremkit left by Yueh, his letter and the ducal signet, then the hunters who follow it |
| 11 | Six landing sites within 410 blocks | Not believable for enemies, but friends of different Houses must find each other | **Keep.** Playing together matters more |
| 12 | No date | The texts mix a living Duke Leto and a lost fief | **Fix.** The game starts in 10191, just after the fall of Arrakeen: the Duke is dead, Rabban governs, Esmar Tuek died in the attack and his son Staban leads the smugglers |

### One last act per House

| House | Who you meet early | Last act |
| --- | --- | --- |
| Atreides | Gurney Halleck, with the smugglers after the fall | Kanly: a duel against Feyd-Rautha in the hall of Arrakeen |
| Harkonnen | Rabban on Arrakis, the Baron and Feyd-Rautha on Giedi Prime | The arena of Giedi Prime, against an Atreides soldier nobody drugged |
| Fremen | Stilgar, as naib; Jamis, for the Amtal | The first green ground of Arrakis, held against five waves |
| Corrino | Count Fenring, on Kaitain | Five votes of the Landsraad, bought in spice or solari |
| Smugglers | Staban Tuek | One cargo for a Navigator, past the patrols, before the heighliner leaves |
| Bene Gesserit | Reverend Mother Mohiam | The Water of Life: five questions of the poison |

The duel is one mechanic used three times (`dune_duel.js`: Jamis, the arena, Feyd-Rautha); the characters and the last acts are in `dune_acts.js`. Players of the same House who stand within 48 blocks share the victory.

## Decisions made (2026-12-21)

1. Skills are per player.
2. Each House spawns in its own world. The Guild can be paid for safe routes.
3. Each House has its own story (quest chapter).
4. The books come first, adapted so it plays well. The films are the reference for the look.

## Still open

The **[PROPOSAL]** lines of the review: 3 (a duel between two players who accept it) and 5 (no flight between worlds without the Guild).
