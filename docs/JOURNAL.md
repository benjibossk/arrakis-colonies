# Dune modpack journal (status as of 2026-12-19)

Research is in `research/` (01 to 05), the plan in `PLAN.md`, the roadmap in `ROADMAP.md` and the 3D pipeline in `docs/3d-mobs-pipeline.md`.

## Done and tested
- Stack: MC 1.21.1, NeoForge 21.1.268, packwiz (`pack/`), KubeJS 7 (`server/kubejs`), FTB Quests, sandworm_mod 1.2.0 (GeckoLib), dunemm, Easy NPC, Ad Astra, Create Aeronautics.
- Quests: `tools/build_quests.py` generates 8 chapters and 35 quests.
- Spice economy: tribute to the Emperor, Guild blueprints, intergalactic export.
- `server/kubejs/server_scripts/dune_imperium.js`: tribute, and a Sardaukar raid if the tribute is unpaid.
- Pillagers retextured as Harkonnen (originally derived from the vanilla sheets; since 2026-12-22 painted from scratch by `tools/illagers_dune.py`), with pillager, vindicator, evoker and sardaukar loot tables, and language files.
- Sandworm v4 in 3D (`tools/sandworm_model.py`): octagonal head, 92 radial teeth, scaled skin. Override in `kubejs/assets/sandworm_mod`. Sheet rendering with `tools/geo_render.py`.
- Vehicle design sheets (harvester, carrier, ornithopter): `tools/vehicle_designs.py`, `tools/boards.py`, references in `refs/`, screenshots in `shots/`.

## 3D tools
- bbmodel MCP (jasonjgardner/blockbench-mcp-plugin) declared in `.mcp.json`. `.bbmodel` sources in `models/`.
- Blockbench skills in `.claude/skills`. Session launch: `start-claude-3d.cmd`.

## Commands
- Start the server: `cd server && java @libraries/net/neoforged/neoforge/21.1.268/win_args.txt nogui` (JDK 21).
- RCON commands: `python tools/rcon.py "<cmd>"`, stop with `python tools/rcon.py stop`.
- Sync the client pack: `rm -rf pack/kubejs && cp -r server/kubejs pack/kubejs && cd pack && packwiz refresh`

## Still to do
- Worm: in-game test, remodel in Blockbench, decide the fate of the dunemm worm.
- Harkonnen, Sardaukar, Fremen, muad'dib and sand trout models.
- Vehicles: validate the sheets, Create build, clean up test builds, NBT export.
- Phases 2 to 5 of `ROADMAP.md`: windtrap, distill, shield, thumper, Coriolis, factions and reputation, structures, deep desert, Landsraad, lasgun.
- Fix the createdeco:placard recipe (JSON parsing error). Run a full multiplayer playtest.

## 2026-12-19 — Phase 2 survival (dune_survival.js)
Before coding, I checked what the mods already do. The thumper comes from sandworm_mod (`sandworm_mod:thumper`, and the quest now asks for it; the `dune:thumper` recipe is removed). The stillsuits come from dunemm (`stillsuit_*`). Thirst, canteens and the purifier come from LSO. Spice sand comes from dunemm.
Additions: `dune:windtrap` block (windtrap quest); complete stillsuit +1 hydration every 20 s; literjon +6 hydration; literjon dropped by killed humanoids; Holtzman shield that blocks projectiles and attracts the worm (`sandworm_mod:worm_chain`) on sand; spice eruption every 5 min followed by a worm; hooks to ride the worm (startRiding, to be tested).
To test in game with a player: LSO hydration via AttachmentUtil, shield against TACZ bullets, riding the worm. Not done yet: Coriolis storm.
- dune:windtrap texture (block); quest checker reads textures/block → 0 missing ids.
- Coriolis storm (dune_survival.js): ~1 per 30 min, 3 min, slowness+blindness outside on sand, 1 heart/20 s without a stillsuit mask, thunderstorm weather.
- createdeco:placard: internal bug in mod 2.1.3 (invalid recipe), no impact, ignored.
- Arrival (dune_welcome.js): 1st login → "Arrakis" title, 9-line guide (water, sand, shield, spice, storm, co-op), kit (quest book, LSO canteen, 4 purified waters, 8 breads, torch), announcement. `/dune` command to reread it. Not tested with a real player.
- Patchouli guide "Guide d'Arrakis" (dune:guide, 7 pages: water, worm, shield, spice, storm, team, quests) given on arrival; `/dune` removed.
- dune_factions.js: Fremen reputation (persistentData rep_fremen, ranks 0/10/25/50), gains Harkonnen +1 / Sardaukar +3 / worm +5 / Fremen killed -50, Fremen caravan (wandering_trader tag fremen, offers by rank, ≈ every 10 min at night, from 5 rep). Reputation: sneak + right click with the guide. "The Fremen" page in the guide.
- 2026-12-19: faction choice in the quest book ("The Oath" chapter, exclusive via internal /dune_serment) + 3 quest lines drawn from the novels: Fremen (Sietch Tabr, krys, Kynes, Muad'Dib), Atreides (Arrakeen, Gurney, Hawat, Yueh, Litany), Harkonnen (Carthag, Rabban, Piter, Feyd, Giedi Prime). 12 chapters, 60 quests, loads OK.
- 2026-12-19: rideable worm (maker hooks → worm head, invisible lure guided by gaze, sneak = jump off, resistance during the ride).

## 2026-12-22 — Orange spice
- Spice was purple (the textures of the tech mod, and vanilla dragon breath for its dust). `tools/epice_dune.py` paints nine original 16x16 textures (sand, block, spiced farmland, lamps, spice, spice fuel) as a resource override in `kubejs/assets/dunemm`; `dune-pillards` tints the dust cinnamon (`PoussiereEpice`).
- Seen in game on a fresh install with Sodium and Iris: sand and dust. The block, lamps and items were only checked on a rendered sheet. Still purple: spice TNT, spiced carrots, spice potion, spiced ration.
- Known: a grain that spawns inside a solid block is drawn black for a moment (vanilla lighting).

## 2026-12-22 — Carthag
- `dune:carthag`: a black walled Harkonnen city, one per world, on a wider ring than Arrakeen (about 1200 to 2350 blocks from the origin). Both cities now sit on a terrace so that a dune cannot bury the gate.
- The Harkonnen officer gives one order a day (coal, spice, an Atreides or Fremen captain, plasteel), 60 to 120 solari each, and a Harkonnen rifle after four. Quest "Orders from Carthag" in the Harkonnen chapter. The Guild agent on Arrakis gives the coordinates of both cities.
- City guards ignore neutral visitors. MineColonies raiders keep shooting with `NoAI`, so their own state machine is paused too (`getAI().setTickRate(0)`).
- Tested in survival with real clicks: the four orders, the reward, the quest, the wait, dropping an order, the refusal of an Atreides, guards against an Atreides, bad reputation and a player who hits them. Not tested: a Fremen player, two players at once.
- Existing worlds: the cities only appear in chunks that are not generated yet.

## 2026-12-22 — Ecological stations
- `dune:ecological_station`: a buried Imperial botanical testing station, scattered over Arrakis (about one per 26 chunks). A glass house with crops, cactus and a water channel, a laboratory with a covered tank, two windtraps on the terrace.
- The planetologist gives one errand a day (soil, copper, plants, glass), 60 to 90 solari each, and a windtrap after four. No work for the Harkonnen. Quest "The Planetologist's Work" in the Fremen chapter.
- The water bottles of the sietch chests had no content ("Uncraftable Potion"); they now hold water.
- Tested in survival with real clicks: the dialogue, the four errands, the wait of a day, the reward, the quest, the chest loot, a bottle filled at a windtrap of the station. Not tested: the refusal of a Harkonnen (same code as Carthag), two players at once.
- Existing worlds: stations only appear in chunks that are not generated yet.

## 2026-12-22 — Coriolis storms and the deep desert
- `dune_storms.js` replaces the old storm of `dune_survival.js`. A small storm can hit at any time after a one minute warning. The great storm comes once a week (7 days).
- On open sand a storm slows, blinds and hurts, more in the deep desert or during the great storm. A roof or rock is a shelter, and a stillsuit mask stops the damage.
- The great storm changes the deep desert: up to three wrecks (carryall, ornithopters) are uncovered on flattened sand, with their guards and loot. The next great storm buries them and puts the original terrain back. `/dune_wrecks` lists them.
- A wreck in which players have placed 8 blocks is left alone for good.
- The `dune:deep_desert` biome never generated before (0 of 600 samples); it now covers about 10% of Arrakis.
- Wreck sites load through chunk tickets and are shaped one chunk per tick, so the server does not freeze.
- Operators: `/dune_storm start|great|end`.
- Tested in game: warnings, both storms, shelter on rock, slowness, blindness and damage on sand, uncovering, burying and restored terrain, the wreck kept after 8 blocks. Not tested: a server restart while wrecks are out, the stillsuit mask during a storm, several players.
- Existing worlds: the deep desert only appears in chunks that are not generated yet.

## 2026-12-22 — Whole spice harvesters
- `dune:harvester_harkonnen` and `dune:harvester_smugglers` (27 x 21 x 53): complete machines on four track groups, on the open sand of Arrakis, rarer than the old wreck, which stays. Mouth with a toothed drum, control cabin, spice hold, machine room with bunks, bridge, rear ramp. The smugglers' one is patched with copper, planks and mud, under a sail.
- Crew: four guards and a chief on each, plus one on the flank; a message on arrival (11 languages).
- New tools: `tools/voxkit.py` (volumes, stairs on slopes, explicit fence and pane connections), `tools/gen_harvesters.py`, `tools/render_build.py` (textured render of any template, outside the game).
- Checked: rendered from six sides and inside, block states against the pack. Not tested in game: placement on dunes, the crew, the chests.

## 2026-12-22 — Spaceports and House ships redrawn
- `tools/gen_ships.py` rewritten: Atreides (low pale wedge, swept fins), Harkonnen (black, swollen, ribbed, on claws), Corrino (gold), smugglers (patched, uneven), Guild. One silhouette per House, a ramp you can walk up, a furnished and lit cabin.
- The spaceport keeps its size, floor height, lodestone and arrival point. New `dune:ship_cargo_yard` fills the empty quarters on Caladan, Giedi Prime and Kaitain.
- `dune_voyages.js`: ship sizes follow the new templates.
- Checked: rendered outside and inside, block states against the pack, solid floor and free air at the staff, garrison and arrival spots. Not tested in game. Ports already built in a world keep their old look.

## 2026-12-22 — Ornithopters on the sand, and a harvester under its carryall
- `dune:thopter_atreides`, `dune:thopter_harkonnen`, `dune:thopter_smugglers`: whole ornithopters with an open cabin, one silhouette per House (long dragonfly with spread blades; black, spined, heavy; patched, wings folded back). They are the pool of a new structure, `dune:thopter_landing` (deep desert and erg). The wrecks of the great storm do not change.
- `dune:harvester_carryall`: the Harkonnen harvester hooked to a carryall, a disc under four ribbed balloons. A ladder climbs to its corridor, cabin and hold. It shares the pool of `dune:harvester_harkonnen`, one time out of two.
- Crews: three Atreides, four Harkonnen, three smugglers and a chief; a message on arrival (11 languages). New guard marker `atreides_patrol` in `dune_camps.js`.
- New tool: `tools/gen_thopters.py`.
- Checked: rendered from several sides and inside, block states against the pack, no hole in the hull of the carryall. Not tested in game: placement on dunes, the crews (the Atreides guards above all), the ladder climb, the chests.

## 2026-12-22 — Sietch and ecological station carved in rock
- `dune:sietch`: a butte in tilted strata with vertical cracks, a hidden cleft with steps; inside, a round hall under a shaft of light, a covered cistern, a gallery with a stair, sleeping alcoves, a workshop, rugs and hangings.
- `dune:ecological_station`: the laboratory is cut in the rock behind a sloping concrete front and a deep overhanging slab; the greenhouse has copper ribs and framed glass, on a fluted terrace with steps. The four windtraps still work.
- Same sizes, floor heights, guards, chests, banner and useful blocks as before, so no script changes. New tool: `tools/gen_places.py` (it replaces the two functions of `gen_structures.py`).
- Checked: rendered from several sides and inside, block states against the pack, every guard, chest and bed can be reached on foot from outside. Not tested in game. Places already generated in a world keep their old look.

## 2026-12-22 — Harkonnen fort, Caladan keep and Giedi factory rebuilt
- `dune:harkonnen_fort`: black ribbed walls that lean inwards, four crowned towers with red slits, a gate with a portcullis; in the court, a drum-shaped command tower, a spice silo, barracks with bunks and lockers.
- `dune:caladan_keep`: layered blue-grey stone, stepped bastions with slate-blue caps, a round keep with tall panes, a hall, a bedroom floor and a study.
- `dune:giedi_factory`: a long hall between two drums, three ribbed furnace towers that burn at the top, a round machine in the middle, work bays, gantries and lava mouths behind bars.
- Same sizes, floor heights, guards, chests and banners as before (compared one by one), so no script changes. The three functions moved from `gen_structures.py` to `gen_places.py`.
- Checked: rendered from several sides and inside, block states against the pack, every guard and chest can be reached on foot. Not tested in game. Places already generated in a world keep their old look.

## 2026-12-22 — Desert gear in 3D

- New `tools/objets_dune.py`: sixteen flat 16x16 icons become real 3D models with their own painted atlas (thumper, literjon, maker hook, plasteel, shield belt, water ring, sealed crate, solari, four schematics, spice pouch, spice fuel, hunter-seeker, windtrap). It also renders the contact sheet offline (`--preview`).
- The windtrap block has recessed louvres on four sides, a water gauge and a vented roof; it is now `.notSolid()` so the inner faces are lit. The hunter-seeker keeps its flight axis.
- Atlases live in `textures/item/obj/` and `textures/block/obj/`; the old flat icons are kept.
- Checked: offline renders (icon at full size and 32 px, three views), CI and translation checks. Not tested in game.

## 2026-12-22 — Armour sets redrawn, one silhouette per faction

- `tools/armures_dune.py` rewritten: 24 icons at 32x32, each faction with its own helmet, torso, legs and boots (they were one 16x16 shape recoloured six times), and worn layers at 128x64.
- Colours follow the factions: grey Atreides plates with a little green, black Harkonnen with copper, white and brass Sardaukar with red marks, sand robe over a stillsuit for the Fremen, patched leather and red scarf for the smugglers, black robe and ochre sash for the Bene Gesserit.
- The helmets use the outer head layer (visor brows, hood, headcloth, veil). Names, materials and stats are unchanged.
- `--preview FILE` draws the worn sets on a 3D player, `--icons FILE` the icons at 4x and at slot size.
- Checked: preview sheets, `ci_checks.py`, `i18n_check.py`. Not tested in game.

## 2026-12-22 — Stilltent, fremkit and a new crysknife

- `dune:stilltent`: a ribbed shell you pitch in the sand, broad at the back and tapering to its mouth. Right-click empty-handed to rest: 6 water and ten seconds of regeneration, once every five minutes. It does not set a respawn point.
- `dune:fremkit`: right-click to unpack a stilltent, two literjons, a thumper and a compass. Craftable, and sold by Fremen traders from rank 10.
- The crysknife is redrawn: long milky blade in a shallow curve, dark root, grip framed in bone.
- Checked: models rendered out of the game, scripts parsed, ci_checks and i18n_check. Not tested in game. The crysknife needs a rebuilt dune-pillards jar to show.

## 2026-12-22 — Arrakeen and the Kaitain pavilion

- Arrakeen: battered sandstone masses in steps instead of a grey castle, a palm avenue to the gate, terraces, a wall walk that can be reached, a furnished hall with side rooms and an upper floor.
- Kaitain pavilion: a white rotunda under a gold-ribbed dome between four stepped pylons, clipped parterres and pools, a dais with a gilt throne back, light set into the cornice.
- Same sizes, floor heights, spawn markers and tags, chests as before. Some banners of Arrakeen and the pavilion moved by a block or two. The two functions moved from `gen_structures.py` to `gen_places.py`; because they used its shared random generator, a rerun of `gen_structures.py` now draws other random details in the structures after them (committed files kept).
- Checked: multi-view and interior renders, a flood-fill walk test (every marker reachable). Not tested in game.

## 2026-12-22 — NPC skins and Harkonnen armour redrawn

- `tools/pnj_skins_dune.py`: the 14 skins are drawn again with five-tone shading, pleats that run to the hem, modelled faces and relief on the outer layer (crowns, seals, pauldrons, belts, hooks, blade on the back). Names, ids, trades and presets are unchanged.
- `--preview` now shows each NPC on the player model, front and back.
- Harkonnen armour: black shell with orange plates, copper yoke, perforated mask with a green visor.
- Checked: previews of every skin and of the armour. Not tested in game.

## 2026-12-22 — Carthag rebuilt

- `dune:carthag` now comes from `tools/gen_places.py`, in the same language as the Harkonnen fort: battered black walls with ribs and slits of red light, a wall walk joining four eight-sided towers (rooms, ladders, roofs), a gate between two leaning pylons with a guard room above.
- The citadel steps back in three stages under a ribbed vault, with a blade of steel and red light over the door and two smoking stacks behind. Inside: a nave with aisles, a dais, a throne against two columns of light, a war table, shelves.
- Refinery with two spice silos you can enter and a duct to the citadel, vaulted barracks, iron landing pad, crew quarters.
- Unchanged: size, gate side, every marker and tag (officer and guards), chests and their loot, banners, beds.
- Checked: renders outside and inside, walk simulation from the road to every marker, room, silo, tower roof and the gate room, comparison of markers and chests with the old file. Not tested in game.

## 2026-12-23 — Harvest patrols

- New event (`dune_harvest.js`, issue #108): every 30 to 60 minutes of play, a Harkonnen (60 %) or smuggler harvester settles in the deep desert, usually 250 to 900 blocks from a player, with five guards and a chief. Everyone on Arrakis is told where; `/dune_harvest` repeats it.
- The hold fills over 12 minutes, 8 spice at a time, up to 144. Killing the chief takes the machine; the worm comes 45 seconds later.
- Left alone, the crew hears worm sign after 9 minutes, leaves with its spice after 12, and the worm comes at once. Ten minutes later the sand covers the machine, unless players have built in it.
- The crew is an ordinary camp (`dune_camps.js`): same reward, same reputation, and players of that side are not targeted.
- The machine is placed and buried by the code of the storm wrecks (`dune_storms.js`), and storms never draw it.
- Operators: `/dune_harvest harkonnen|smugglers|end` (`end` moves to the next step).
- Checked: syntax, translations in 11 languages. Not tested in game.

## 2026-12-24: places and planets from the films
- Twelve places redrawn or added from film references: Arrakeen, Carthag, sietch, Harkonnen fort, bunker and watchtower, Giedi foundry and arena, Caladan keep and hamlet, Kaitain palace and shell theatre.
- New terrain and scenery on the four planets (`docs/PLANET_BIOMES.md`).
- The people of a sietch now appear up to 64 blocks from the Naib (24 before: two were missing in the larger sietch).
- Checked in game with one player: the places generate in fresh chunks, guards and messages appear, animals spawn on each planet. Not checked: light in every room, walking every staircase, several players.

## 2026-12-24: House kits, tribute per team, difficulty
- With the oath each House gives its kit and its traits: hearts, heat, thirst on Arrakis, noise on the sand, price of the tribute, caravan prices, attention of the camps (`dune_houses.js`, `docs/GAMEPLAY_DESIGN.md` sections 5.4 and 6.2).
- The tribute is owed once per team, at the price of its cheapest House, and its clock counts played time only. The Guild refunds or claims the difference with the 64 spice of the book. Corrino pays a fine and never sees the Sardaukar.
- With several players: spice eruptions, caravans, camps, the squad and the weekly Landsraad goal follow the number of players, and events go to whoever has waited longest.
- `/dune_difficulty story|standard|harsh` for operators. Standard asks for the tribute every 5 days instead of 3. Heat mode of the server: NORMAL instead of HARD.
- Fixed: the order of the day was never shown at login, and the Landsraad rewards could stop on an error (a player was looked up by name where a UUID is required).
- Checked in game with one player: six kits, attributes after login and death, temperature, prices of a smuggler caravan, refund, debt, fine, squad of each difficulty. Not checked: several players or a mixed team, noise and thirst by House, the Landsraad payment, a full tribute delay at normal speed.

## 2026-12-25: worms seen coming from afar
- A worm used to appear 45 blocks from its prey, already under the sand, and struck a few seconds later. It now comes as a wake (crest, dust, rumble, tremor) seen from hundreds of blocks away: 40 s on foot, 90 s after a landing, 4.5 minutes for a patrol harvester. Table and rules: `docs/SANDWORM_WALKING_TRIGGER.md`.
- Harvest patrols: worm sign after 7.5 minutes instead of 9, the crew still leaves after 12. A machine taken from its crew has the same 4.5 minutes instead of 45 seconds. One worm comes for the machine and hunts whoever is closest, instead of one worm per player.
- Thumpers and the ride are unchanged. Needs the new `dune-worms` jar on the server and the clients; with the old one worms strike without a wake.
- Checked: build, syntax, translations in 11 languages. Not tested in game.
