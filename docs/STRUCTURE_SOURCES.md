# Where our structures come from

Checked on 2026-12-22, for issue #28. Question: does anything we publish come from a film image or from a downloaded building plan?

## Result

- `lore/` holds text sheets only. No film image is in the repository or in its git history.
- No `.schem`, `.schematic`, `.litematic` or `.blueprint` file is in the repository or in its git history. The "363 Space Wars/Fortress plans" named in the roadmap were never committed.
- The 23 structures in `server/kubejs/data/dune/structure/` come from our own Python scripts, block by block. We ran the scripts again and compared every block with the shipped file: 22 are identical, 1 is a close variant of what the script makes today.

| Structures | Script | Compared with the shipped file |
|---|---|---|
| `arrakeen`, `caladan_hamlet`, `caladan_keep`, `carthag`, `ecological_station`, `giedi_factory`, `harkonnen_bunker`, `harkonnen_fort`, `harkonnen_watchtower`, `kaitain_pavilion`, `sietch` | `tools/gen_structures.py` | identical |
| `ship_atreides`, `ship_corrino`, `ship_guild`, `ship_harkonnen`, `ship_smugglers`, `spaceport` | `tools/gen_ships.py` | identical |
| `ornithopter_atreides`, `ornithopter_harkonnen` | `tools/gen_custom.py` | identical |
| `carryall`, `ornithopter`, `spice_harvester` | `tools/build_vehicles.py`, `tools/export_nbt.py` | identical |
| `harvester_harkonnen`, `harvester_smugglers` | `tools/gen_harvesters.py` | added later, with the script |
| `carryall_wreck` | `tools/gen_custom.py` | same wreck, 5605 of 6336 blocks equal; probably made by an earlier version of the script |

`tools/gen_harvester.py` also writes a `spice_harvester.nbt`, a much larger one (10118 blocks). It is not the one we ship.

## What this does not cover

- Plans or images kept on someone's computer. Their licence has not been checked.
- Textures. The ones derived from MineColonies or Minecraft are a separate roadmap item.
- Buildings that come with other mods, which keep their own licence.

## Adding a structure

- Made by a script: commit the script with the `.nbt`.
- Built by hand: say in the pull request who built it, and that it may be shared under CC BY-SA 4.0.
- Taken from a downloaded map or plan (`tools/extract_build.py` can do that): only if its licence allows redistribution. Give the link, the author and the licence in the pull request.
