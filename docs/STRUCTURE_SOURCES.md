# Where our structures come from

Checked on 2026-12-22, for issue #28. Question: does anything we publish come from a film image or from a downloaded building plan?

## Result

- `lore/` holds text sheets only. No film image is in the repository or in its git history.
- No `.schem`, `.schematic`, `.litematic` or `.blueprint` file is in the repository or in its git history. The "363 Space Wars/Fortress plans" named in the roadmap were never committed.
- The 23 structures in `server/kubejs/data/dune/structure/` come from our own Python scripts, block by block. We ran the scripts again and compared every block with the shipped file: 22 are identical, 1 is a close variant of what the script makes today.

| Structures | Script | Compared with the shipped file |
|---|---|---|
| `sietch` | `tools/place_sietch.py` | redrawn 2026-12-24 from the films; inside retouched the same day (nested round openings, light wells, pierced walls, carved benches, rugs) |
| `fremen_home_enfilade`, `fremen_home_dome` | `tools/place_fremen_homes.py` | new 2026-12-24: house pieces of the Fremen village pool (`tools/gen_fremen_village.py`) |
| `arrakeen` | `tools/place_arrakeen.py` | redrawn 2026-12-24 from the films; same day: round arches, throne bay, glazed garden basins, jettied upper storeys; 2026-12-28 film gaps: far fewer openings, the Residency as three interlocking smooth sandstone blocks, one carved relief on each long wall of the hall |
| `alia_temple` | `tools/place_alia_temple.py` | new 2026-12-24, drawn from the production design of the third film: temple, tower, praying plaza, meditation room, shrine |
| `imperial_keep` | `tools/place_keep.py` | new 2026-12-24, drawn from the production design of the third film: landing pad, ringed door, greenroom, sanctum, apartment of Irulan, equipment room, cell; 2026-12-30 (`tools/place_keep_halls.py`): upstairs, the sun throne room and the blue round council chamber, after frames of the third film (internal reference only, not in the repository) |
| `imperial_flagship` | `tools/gen_flagship.py` | new 2026-12-28: the Emperor's ship at rest, a mirror sphere after the second film; the decks, throne room, plinth and ramp are our own. Placed by command only, not part of the world generation |
| `imperial_hutment` | `tools/place_emperor.py` | new 2026-12-30, the Emperor's camp: a wide low hutment of metal plates with four broken wings, a hall with a cross of light, and the sphere of `tools/gen_flagship.py` hanging above it, reached by the suspensor column (`dune_emperor.js`); after frames of the second film (internal reference only, not in the repository); one site per world |
| `veterans_district` | `tools/place_veterans.py` | new 2026-12-24, drawn from the production design of the third film: street of leaning blocks, eight homes, house of Farok |
| `oath_field` | `tools/place_oathfield.py` | new 2026-12-30, the Oath Field: parvis, dais, seated colossus holding a cup, banners; after frames of the recent films (internal reference only, not in the repository); the colossus is an original figure, no actor's face |
| `fremen_ruins` | `tools/place_fremen_ruins.py` | new 2026-12-24, drawn from the production design of the third film: fan of buried slabs, towers, crevice, dark hall, tilted frame, lit chamber |
| `sbo_halt` | `tools/place_sbo.py` | new 2026-12-30: crust rail halt of Ix, two diamond columns, and a narrow gauge ore train (mine engine and two tubs, assembled by `/dune_trains`); original design, no film shows it. Look taken from photos of real mine railways, not in the repository: Wikimedia Commons, Treadwell Mine ore train (Alaska, 1899-1909) and Sargans, Gonzen ore mine |
| `carthag`, `harkonnen_fort`, `harkonnen_bunker`, `harkonnen_watchtower` | `tools/place_harkonnen.py` | redrawn 2026-12-24 from the films |
| `giedi_factory`, `giedi_arena` | `tools/place_giedi.py` | redrawn / new 2026-12-24 |
| `giedi_tram` | `tools/place_giedi_tram.py` | hanging monorail after the tram of the 1984 film: rounded ends, two ribbed bands, screened glazing, middle door, two bogies on the beam (assembled by `/dune_trains`), two stations, no loot; reference pages duneinfo.com/arrakis/costumes and film-grab.com/2013/10/16/dune (no image in the repository) |
| `caladan_keep`, `caladan_hamlet` | `tools/place_caladan.py` | redrawn 2026-12-24 from the films; same day: vaulted hearth, square piers and stone walls in the great hall of the keep; 2026-12-28 hamlet: grey stone gables with round claustra windows, stone smokehouse, slate roofs on smokehouse and well (triangular huts and their colours kept, see COLONY_REFERENCES) |
| `kaitain_pavilion`, `kaitain_theatre` | `tools/place_kaitain.py` | redrawn / new 2026-12-24 |
| `salusa_parade`, `salusa_prison` | `tools/place_salusa.py` | new 2026-12-24 |
| `salusa_workshop` | `tools/place_salusa_workshop.py` | new 2026-12-29; our invention: the wire and its vine are in the books, this workshop is not |
| `wallach_school` | `tools/place_wallach.py` | new 2026-12-24; same day: ribbed domes on the roofs, round hall of the Reverend Mother, tube-shaped wings |
| `terraformer` | `tools/place_terraformer.py` | new 2026-12-24: a floating pyramid of brown plates that rains on an oasis; stair in the mast, deck of condensers, garden and planetologist under the roof |
| `kaitain_banquet` | `tools/place_banquet.py` | new 2026-12-24: two leaning walls with moulded ribs meet at a slot of light, a round window behind an uneven stone screen, one long table on a round carpet; the great bowl serves a shared meal |
| `guild_house` | `tools/place_guild_house.py` | new 2026-12-24: a slab on slanted sides over an open hall; above it the audience hall, where floor and ceiling channels run to one disc and a scaled arm holds the hull of a Navigator |
| `wallach_domes` | `tools/place_wallach_domes.py` | new 2026-12-24: cluster of ribbed domes, office of the Reverend Mother, ringed corridor, landing disc with an egg-shaped ship |
| `enfeil_okimora`, `enfeil_okimora_fallen`, `enfeil_trenches`, `enfeil_landing` | `tools/gen_enfeil.py` | new 2026-12-24, one battlefield on Enfeil (the fallen tower is only placed by a script); shape from written descriptions, detail invented ([ENFEIL.md](ENFEIL.md)) |
| `sietch_cistern`, `qanat_barrier_straight`, `_corner`, `_pump`, `_bridge`, `_dry`, `_ring` | `tools/place_waterworks.py` | new 2026-12-28, the waterworks of the Fremen in blocks of Create and of the pack: cistern hall with chevron stairs as a level scale; water ring against the worm (check: `tools/test_waterworks.py`, preview without a graphics card: `tools/render_cpu.py`) |
| `qanat_barrier_ring_dry`; worldgen of `sietch_cistern`, `qanat_ring`, `troop_carrier` | `tools/gen_wikiplaces.py` | new 2026-12-29: what was built and placed nowhere now stands on Arrakis (cistern hall with its floor level with the sand, water rings whole or breached, the slice of troop carrier in the deep desert); check: `tools/test_wikiplaces.js`. Run after `gen_structures.py`, then `gen_arches.py` |
| `rsd_dar_es_balat`; worldgen of the same name | `tools/gen_rsd.py` | new 2026-12-29: the buried chamber of Leto II writings, our own design after the description in the books; no text is copied, the signs on the wall are shapes; check: `tools/test_rsd.js` |
| additions to `arrakeen` and `guild_house` | `tools/place_rsd.py`, `tools/place_rsd_tank.py` | new 2026-12-29: humid conservatory, roof terrace and wind towers of the Residency; the floating tank of the Navigator, shape taken from the look of the films, built block by block |
| `wpl_gammu_keep` | `tools/place_wikiplaces.py` | new 2026-12-29: black fort of Gammu: smooth wall with curved ribs, horned gate, tapered ribbed keep with one slit of light, tall vaulted pillar hall; drawn after the Giedi Prime exteriors and pillared hall of Dune Part Two |
| `wpl_onn_square` | `tools/place_wikiplaces.py` | new: square of the audiences, podium and pylons after the plaza of Part Three; the three-arched bridge is in no film (real medieval bridge photo), the river ends at a qanat head and a sluice |
| `wpl_desert_watch` | `tools/place_wikiplaces.py` | new: weather station on stilts, after the testing station of Part One (stilts from real stations) |
| `wpl_no_chamber` | `tools/place_wikiplaces.py` | new: buried room, in no film; door after the testing station of Part One |
| `wpl_skull_tomb` | `tools/place_wikiplaces.py` | new: stepped dome over a single skull, shrine halls of Part Three; the dome from a real mausoleum |
| `sietch_tabr` | `tools/place_tabr.py` | Sietch Tabr in a banded cliff: chicane entry, two-door lock, great hall with galleries, closed basin, school, laboratory, rite hall, quarters, still, windtrap |
| `no_ship` | `tools/place_no_ship.py` | The no-ship: a dark lopsided pebble on three legs, ramp and two-door lock, navigation machine room, quarters, hold; 2026-12-29: footing under legs and ramp, landed on Wallach IX (`tools/gen_storyplaces.py`) |
| `buzzell_rock` | `tools/place_buzzell.py` | new 2026-12-29: the soostone post on a rock in the cold sea of Caladan (jetties, pad, sorting shed, strand); the rock and the buildings are our own design |
| `crusher`, `crusher_module` | `tools/place_crushers.py` | Harkonnen crushers: squat ribbed hull on eight teeth with a ramp, troop bay and command loft; four mirrored modules locked round a core |
| `sietch_jacurutu` | `tools/place_jacurutu.py` | Sietch Jacurutu: an irregular fissured rock with a hidden two-turn entry, great hall, trial chamber, water depot, roof breach and a poisoned cistern; broken south face; grows rarely on the Shield Wall and the erg (`gen_structures.py`), the quest `e3_jacurutu` leads there and takes `fremen_ruins` in a world with none within 2500 blocks |
| `tleilax_lab` | `tools/place_tleilax_lab.py` | The Tleilaxu laboratory: stepped windowless building with buttresses, tall portal, cooling plant and ducts; airlock and framed corridor, six closed opaque vats under a catwalk, control post, pump room, cold store, care room; grows rarely on the salt flats and the erg, no quest tied to it (the ghola quest of `dune_tleilax.js` waits at a spaceport and uses no place) |
| `ecological_station` | `tools/gen_places.py` | identical |
| `ecological_station_deep` | `tools/place_ray_dome.py` | new 2026-12-30: the station as it is, with a low ringed hall under it (open oculus split by eight rays on a fluted pillar), after frames of the first film (internal reference only, not in the repository); the ecological station site now places this template |
| `scenery/*` (71 rocks, trees, gardens, pylons) | `tools/gen_scenery.py` | new 2026-12-24 |
| `ship_atreides`, `ship_corrino`, `ship_guild`, `ship_harkonnen`, `ship_smugglers`, `ship_cargo_yard`, `spaceport` | `tools/gen_ships.py` | redrawn 2026-12-22, generated by this script |
| `ornithopter_atreides`, `ornithopter_harkonnen` | `tools/gen_custom.py` | identical |
| `carryall`, `ornithopter`, `spice_harvester` | `tools/build_vehicles.py`, `tools/export_nbt.py` | identical |
| `harvester_harkonnen`, `harvester_smugglers` | `tools/gen_harvesters.py` | added later, with the script |
| `thopter_atreides`, `thopter_harkonnen`, `thopter_smugglers`, `harvester_carryall` | `tools/gen_thopters.py` | added later, with the script (`harvester_carryall` is built on `harvester_harkonnen.nbt`: run it after `gen_harvesters.py`) |
| `seat_<style>_1` to `seat_<style>_3` (8 colony styles) | `tools/colony_seats.py` with one `tools/seat_*.py` per House | new 2026-12-30, the hall where the chief of a village sits: written block by block after private stills of the films, not in the repository |
| `carryall_wreck` | `tools/gen_custom.py` | same wreck, 5605 of 6336 blocks equal; probably made by an earlier version of the script |

`tools/gen_harvester.py` also writes a `spice_harvester.nbt`, a much larger one (10118 blocks). It is not the one we ship.

## What this does not cover

- Plans or images kept on someone's computer. Their licence has not been checked.
- Textures. The ones first derived from MineColonies or Minecraft have been redrawn.
- Buildings that come with other mods, which keep their own licence.

## Adding a structure

- Made by a script: commit the script with the `.nbt`.
- Built by hand: say in the pull request who built it, and that it may be shared under CC BY-SA 4.0.
- Taken from a downloaded map or plan (`tools/extract_build.py` can do that): only if its licence allows redistribution. Give the link, the author and the licence in the pull request.
| `buried_harvester` | `tools/gen_buriedrig.py` | new 2026-12-30, the hull of our own harvester, half buried and broken open; the engine room is invented, no film shows one |
| `rbr_bridge`, `rbr_span`, `rbr_span_broken` | `tools/place_rbr.py` | new 2026-12-30, the bridge of the Royal Road over the Idaho River: gorge, one great arch, the span that falls; after photographs of the Shaharah bridge (Yemen), internal reference only, not in the repository |
