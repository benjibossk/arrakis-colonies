---
name: dune-creatures
description: Add or change an animal, monster or patrol of a planet in Arrakis Colonies (dune-creatures mod) - research, model, behaviour, spawns, loot, names, tests. Use for any new mob, any spawn balance change, or when a vanilla monster has to be replaced.
---
# Creatures and patrols

No vanilla monster in the pack. Research first (`docs/PLANET_MOBS.md`, skill `dune-reference-boards`): say what is canon and what is invented.

## Animal
1. Model and texture: a function in `tools/creatures_dune.py`. Run `python -X utf8 tools/creatures_dune.py mods-src/dune-creatures/src/main/resources/assets/dune_creatures <sheet.png>` and look at the sheet, front and back.
   Real proportions from photos, 3 to 5 tones per material, one feature that reads from afar (ears, tail, horns, mane).
2. `Species.java`: size, health, speed, damage, nature (SHY, NEUTRAL, HOSTILE, PLACID, FLYING, FISH), category, sounds.
3. Resources of the mod: names in the 11 languages, `models/item/<id>_spawn_egg.json`, `loot_table/entities/<id>.json`.
4. Spawn: `server/kubejs/data/neoforge/neoforge/biome_modifier/dune_mobs_<place>.json`.

## Soldier
`Troop.java` (House, weapon, health) + the House outfit in `PnjRenderer.PATROUILLES` (dune-pillards). Never a new body: outfits come from skill `dune-characters`. Then add the id to `HARKONNEN`, `SARDAUKAR`, `FREMEN_PATROL` or `BRIGANDS` in `dune_factions.js`: reputation, coins, the war and the Landsraad read these lists.
Who attacks whom: `Relations.java` only.

## Sandworm
Reference board first, then `tools/sandworm_model.py` (never edit its `.geo.json` or `sandworm.png`): an octagonal core of dark skin (eight flat sides, it has to belong to a world of blocks), large plates, broken scales, spikes. Small worms are smooth, giants are cracked (`FAMILY`).
1. Sheet out of the game: `tools/geo_render.py <out.png> <head>:0 <segment>:5.6 ... --tex <sandworm.png>`.
2. In game: `/dune_worms pose small|adult|large|giant` puts a still worm, `/dune_worms unpose` removes them. Compare each size with the board. Still worms do not survive a restart.
3. A model that comes out flat and dark in game is a lighting fault, not a texture fault: an uneven `poseStack.scale` shrinks the normals. Restore the normal matrix after the scale.

4. Ride: the maker hook (`maker_hook`, slim, two curved teeth) is thrown on a cable, then becomes the two reins of a standing rider; `ride_sail` is the fremkite. The ride itself is in `dune_survival.js` (`glideWorm`, `wormStuck`, `endRide`). A rider needs a real throw on a moving worm: a still worm has no chain.

## Traps
- The oath and the reputations live in the KubeJS data of the player (`kjs$getPersistentData`), not in the NeoForge data.
- A soldier spawns alone (`minCount` = `maxCount` = 1): it brings its own comrades.
- Density is held by `add_spawn_costs`: raise `charge` to spread them out. One category that fills up (rats, hounds) hides the others.
- Biome modifiers and the jar need a server restart; names need a client restart.

## Checks in game
Line up every model without AI and take a picture of each group; one fight between two Houses; a player in survival with a good, then a bad reputation; count the natural spawns of each biome after `tick sprint 2400`.
