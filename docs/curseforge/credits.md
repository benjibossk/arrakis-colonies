# Credits, licences and origin

## Ours

| Part | Licence | Origin of textures, models, sounds |
| --- | --- | --- |
| Code, scripts | GPL-3.0 (`LICENSE`) | written for this project with an AI assistant |
| `dune-creatures` | GPL-3.0, assets CC BY-SA 4.0 | drawn by `tools/creatures_dune.py`; no own sounds |
| `dune-vehicles` | GPL-3.0, assets CC BY-SA 4.0 | drawn by `tools/build_vehicles.py`; no own sounds |
| `dune-pillards` | GPL-3.0, assets CC BY-SA 4.0 | drawn by our scripts (`armes_dune`, `armures_dune`, `habitants_dune`, `drapeaux`); building styles by `colony_styles.py`; shield sounds synthesised by `build_shield_sounds.py`. The Harkonnen ram is our own drawing |
| `dune-worms` | GPL-3.0, assets included | modified fork of Desert Behemoths: Sandworms!, see below; its models, textures and sounds are those of the original |
| `dune-ships` | GPL-3.0, plans CC BY-SA 4.0 | ships built from blocks by our scripts; needs Sable |
| `dune-ui` | GPL-3.0, assets CC BY-SA 4.0 | choice of the House, messages, journal, atomic cloud; title letters drawn by `tools/ui_mod_assets.py`, backgrounds are our own in-game screenshots |
| `dune-guide`, `dune-world` | GPL-3.0, CC BY-SA 4.0 | text and data only |
| Pack textures replacing MineColonies, DuneCraft and illager files | CC BY-SA 4.0 | drawn from scratch; only file names and layouts follow the originals |
| MineColonies language overrides | GPL-3.0 | renamed from MineColonies texts (GPL-3.0) |
| Music (62 tracks) | not under CC BY-SA | generated with Suno on a paid plan (confirmed by the author, 2026-12-24) |
| NPC voices (30 lines, English and French) | not under CC BY-SA | AI-generated with ElevenLabs, voices from its library, pay-as-you-go account; the author chose to ship them (2026-12-24) |
| Logo, banner, page pictures | CC BY-SA 4.0 | `make_art.py` and in-game screenshots |

No licence change is proposed: keep GPL-3.0 for code and CC BY-SA 4.0 for our assets, as the README already states. The *Dune* names are not covered by either.

## Third parties

- Desert Behemoths: Sandworms! by frozenhamburgers and JellyCarbonara (GPL-3.0), base of our fork `mods-src/dune-worms`: see its `NOTICE` and `pack/licenses/THIRD-PARTY.txt`.
- [Trade Post for MineColonies](https://www.curseforge.com/minecraft/mc-mods/mc-trade-post) by Ayar and Alysar (GPL-3.0), unmodified, referenced.
- [Chronicle Caravans](https://github.com/Loup0007A/chronicle-caravans) by Loup0007A (MIT), referenced; its jar is not changed or redistributed, our Dune Pillards mod patches it in memory when the game loads so that it runs on Arrakis.
- [Create: Rock & Stone](https://modrinth.com/mod/wy2arhik) (LGPL-3.0), unmodified, referenced.
- All other mods and the two optional shaders are referenced, not redistributed. Authors are named on their own CurseForge pages, linked from the pack's dependencies.
