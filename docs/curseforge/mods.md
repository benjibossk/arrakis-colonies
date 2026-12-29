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
| Dune - House Outfits and Shields | 1899756 | Approved | 10704695 (1.0.0) | - |
| Dune - Sandworms | 1899762 | Approved | 10704700 (1.0.0) | - |
| Dune - Ships | 1915589 | Approved | 10704706 (1.0.0), 10720031 (1.1.0) | - |
| Dune - Interface | 1915594 | Approved | 10704686 (1.0.0), 10720035 (1.0.2) | - |

## Summaries and relations

| Slug | Summary (one line) | Required | Optional | Incompatible |
|---|---|---|---|---|
| dune-vehicles | Cross the desert by sandbike, four-seat dune buggy or flapping-wing ornithopter. | - | Dune - Sandworms, DuneCraft | - |
| dune-creatures | 20 animals and 11 fighters for desert, ocean and city worlds, from sandtrout and desert hawks to Fremen warriors. | - | Dune - House Outfits and Shields | - |
| dune-pillards | House outfits, weapons, banners, a wearable energy shield and eight MineColonies building styles. | Curios API | MineColonies, DuneCraft | - |
| dune-guide | Registers the Arrakis Colonies guide book for Patchouli. The pages ship with the modpack. | Patchouli | - | - |
| dune-world (online slug: arrakis-colonies-world-data) | Ad Astra planet entries and team names used by the Arrakis Colonies modpack. No terrain included. | Ad Astra | - | - |
| dune-worms | Giant sandworms that hunt by vibration, with thumpers to call them. A modified fork of Desert Behemoths: Sandworms! | GeckoLib | Sable | Desert Behemoths: Sandworms! |
| dune-ships | Walk inside flying ornithopters, a carryall, a spice harvester and House frigates. Requires Sable. | Sable | Dune - Vehicles, MineColonies, KubeJS | - |
| dune-ui | House choice screen, message cards and journal for the Arrakis Colonies modpack. Does nothing on its own. | - | - | - |
