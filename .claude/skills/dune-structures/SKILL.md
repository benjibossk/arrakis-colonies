---
name: dune-structures
description: Generate the world structures of Arrakis Colonies - cities, forts, sietches, villages, outposts, wrecks, landmarks from the Dune films - for Arrakis, Caladan, Giedi Prime, Kaitain and new planets. Use to add a structure to worldgen or replace an existing one.
---
# World structures

Boards first: skill `dune-reference-boards`. Same architecture as the colony style of that House on that planet (skill `dune-colony-styles`): a player must recognise the House before reading a sign.

## Files
- `tools/gen_places.py [out] [name...]`: big places (sietch, ecological_station, harkonnen_fort, caladan_keep, giedi_factory, arrakeen, kaitain_pavilion, carthag). `tools/voxkit.py` draws, `tools/structlib.py` places chests, banners and markers.
- `tools/gen_structures.py <datapack>`: small structures and worldgen files. `tools/gen_fremen_village.py`: villages. Ships and harvesters: skill `dune-vehicles`.
- `docs/STRUCTURE_SOURCES.md`: origin of each file. Every `.nbt` is committed with its script.

## Replacing one
1. List what the game expects from the old one: size, entrance side, `dune_spawn` markers, chests and loot tables, banners, quest and script references (`grep -rn <name> server/kubejs server/config tools`). Keep the same names, or change every reference.
2. Draw the new masses, render with `tools/iso_nbt.py` or `tools/render_nbt.py`, compare with the board, three rounds.
3. Ground: buried foundations of at least 4 blocks, no floating edge on dunes, no cube of air cut in a hill.
4. Life: a way in, light, people of the House (skill `dune-characters`), loot worth the trip, one reason to come back.
5. In game: `/place structure dune:<name>` on flat ground and on a slope, then `/locate structure dune:<name>` in fresh chunks. Walk through it.

## Rules
- Already generated chunks keep the old structure; say it in the release notes.
- Spacing: about one landmark per planet region, small places between them. Two large structures must not overlap (exclusion zones).
- Neutral or hostile places depend on the House of the player; do not hard-code Harkonnen as the only enemy.
