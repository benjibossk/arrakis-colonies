# Our mod projects

Common to all: Minecraft 1.21.1, NeoForge, GNU GPL v3 (assets CC BY-SA 4.0), source `https://github.com/benjibossk/arrakis-colonies/tree/main/mods-src` (`datapacks/arrakis` for the world data). Avatars: `make_mod_art.py`. Page pictures: `make_pages.py`. Changelogs: `changelogs/`.

The full description of each project, ready to paste, is in `pages/<slug>.md`. The modpack uses `description.md`. Pictures load from the `main` branch of the repository, so push them before pasting a page.

## State on CurseForge

| Project | Id | State | Approved files | Sent, awaiting review |
|---|---|---|---|---|
| Arrakis Colonies (modpack) | 1893445 | New, no file | - | - |
| Arrakis Colonies - World Data | 1899760 | Approved | 10571682 (0.1.0) | - |
| Dune - Guide Book | 1899758 | Approved | 10571681 (1.0.0) | - |
| Dune - Creatures | 1899755 | Approved | 10704704 (1.0.1), 10720023 (1.0.3) | - |
| Dune - Vehicles | 1899753 | Approved | 10704705 (1.0.0), 10720028 (1.2.0) | - |
| Dune - House Outfits and Shields | 1899756 | Approved | 10704695 (1.0.0), 10735994 (1.0.10), 10753606 (1.1.0), 10762224 (1.1.2) | - |
| Dune - Sandworms | 1899762 | Approved | 10704700 (1.0.0) | - |
| Dune - Ships | 1915589 | Approved | 10704706 (1.0.0), 10720031 (1.1.0) | - |
| Dune - Defenses | - | Not created | - | - |
| Dune - Interface | 1915594 | Approved | 10704686 (1.0.0), 10720035 (1.0.2), 10755430 (1.1.0) | - |

## Summaries and relations

| Slug | Summary (one line) | Required | Optional | Incompatible |
|---|---|---|---|---|
| dune-vehicles | Six vehicles to cross the desert: sandbike, dune buggy, flapping-wing ornithopter, groundcar and suspensor craft. | - | Dune - Sandworms, DuneCraft | - |
| dune-creatures | 20 animals and 11 fighters for desert, ocean and city worlds, from sandtrout and desert hawks to Fremen warriors. | - | - | - |
| dune-pillards | Eight MineColonies building styles of the great Houses. In the Arrakis Colonies modpack, also draws their outfits and energy shields. | Curios API | MineColonies, Create, Create Deco, DuneCraft | - |
| dune-guide | Registers the Arrakis Colonies guide book for Patchouli. The pages ship with the modpack. | Patchouli | - | - |
| dune-world (online slug: arrakis-colonies-world-data) | Ad Astra planet entries and team names used by the Arrakis Colonies modpack. No terrain included. | Ad Astra | - | - |
| dune-worms | Giant sandworms that hunt by vibration, with thumpers to call them. A modified fork of Desert Behemoths: Sandworms! | GeckoLib | Sable | Desert Behemoths: Sandworms! |
| dune-ships | Walk inside flying ornithopters, a carryall, a spice harvester and House frigates. Requires Sable. | Sable | Dune - Vehicles, MineColonies, KubeJS | - |
| dune-defenses | A multiblock anti-air turret, built from Create blocks, that rises out of a roof. Requires Create, Create Deco and Sable. | Create, Create Deco, Sable | - | - |
| dune-ui | House choice screen, message cards and journal for the Arrakis Colonies modpack. Does nothing on its own. | - | - | - |
