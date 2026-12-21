# Vision: the guiding line

Working draft. It restates what the pack is for, so every task can be checked against it. Items marked **[PROPOSAL]** are not decided yet.

## One sentence

A co-op (or solo) adventure where you found a colony on Arrakis for a Great House, grow it with MineColonies, build machines and flying craft with Create and Create Aeronautics, and travel between the worlds of Dune, all in a Minecraft way, not a copy of the books or the games.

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
| Smugglers | Arrakis outskirts or a free port **[PROPOSAL]** | Trade, fast craft |
| Bene Gesserit | Wallach IX **[PROPOSAL]** | Knowledge, influence |

Arrakis is the common ground where every House ends up (spice). Salusa Secundus and orbit come later. Order of work: Arrakis fully playable first, then Caladan and Giedi Prime, then the rest.

**Travel (decided):** by ship, and the Guild can be paid to use portals and get **safe routes**. Without the Guild, the flight is free but dangerous (raids, worms, storms, no guarantee).

### How ship flight between planets can work (research, 2026-12-21)

The pack already has Create Aeronautics 1.3.3 and Sable. Two add-ons exist for space (both new, check before relying on them):

- **Create Aeronauten** (Modrinth, early alpha, All Rights Reserved): build a ship, a combustion chamber with a nozzle, Rocket Fuel; go above Y 600 to reach orbit; a navigation computer with a star map picks the destination; travel between orbits is a "warp" whose duration grows with distance; oxygen is a real gas (suit canisters, compressor, electrolyser). Only the Moon is named as a dimension. Dedicated servers and shaders are untested. Needs NeoForge 21.1.268+, Create 6.0.10, Aeronautics 1.3.3, Sable 2.0.6 and Dimensional Sable. No mention of Ad Astra and no mention of custom planets by data pack: **unverified**.
- **Dimensional Sable** (Modrinth, MIT): moves a Sable ship with its contents (blocks, Create contraptions, entities) to another dimension (`/sable dim_teleport`). Gaps: a ship touching the ground may need to be disassembled, and the world border case is unsolved.

Possible design **[PROPOSAL]**: our own dimensions (data packs) + Dimensional Sable for the jump + a Guild "portal" block (paid in spice) that does the warp safely, while free flight uses the Create Aeronauten rules (orbit, fuel, oxygen) if it works with our dimensions. To test: Ad Astra vs Create Aeronauten overlap (the pack has Ad Astra rockets), dedicated server, custom dimension as destination.

## Create and Create Aeronautics

- Spice, water and power are Create machines (refining, windtrap, distillation).
- Aeronautics craft are the player's vehicles: ornithopter (already added), cargo carrier, harvester platform, escort. Sable gives real physics, so crash, weight and wind matter.
- Flight is the gate to other dimensions: a craft that is built well enough can leave the surface. **[PROPOSAL]**
- Worms attack ground machines and vibrations, not flying craft, so air travel is the safe but costly way.

## What exists today

- Arrakis dimension (5 biomes), sandworms, spice, quests (7 chapters, 28 quests, FTB Quests), MineColonies village "Giedi" (23 buildings), Create + Aeronautics + Ad Astra installed.
- Layered 3D outfits and weapons for Harkonnen and Sardaukar; random heads; banners.
- English repository, issues and project board.

## Gaps against the vision

1. House choice at start and per-House quest chapters (only partly done).
2. Skills: tie House and citizen skills into one clear system.
3. Aeronautics craft actually designed for the quests (none yet).
4. Other dimensions (none yet beyond Arrakis).
5. Colony loop verified in multiplayer (combat, work, tribute, reputation are written, not tested).
6. Buildings for the other Houses (not started).

## Decisions made (2026-12-21)

1. Skills are per player.
2. Each House spawns in its own world. Travel is by ship. The Guild can be paid for portals and safe routes.
3. Each House has its own story (quest chapter).
4. Story base: the books come first, adapted so it plays well. Visual and event reference: the recent film trilogy and the series (to confirm which series: *Dune: Prophecy* or the books' cycle). The player chooses the version at the start only where versions really differ.

## Still open

1. Does Create Aeronauten work with Ad Astra and our dimensions? (needs a test)
2. Smugglers and Bene Gesserit start worlds.
3. Price and rules of the Guild (spice per trip, safe route duration, what a free flight risks).
