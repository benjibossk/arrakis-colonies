# Mod audit

> Update 2026-12-21: TaCZ and TaCZ NPCs are removed from the pack. Weapons are now KubeJS items drawn by `dune-pillards`; every TaCZ line below is history.

Audit of the pack against `docs/VISION.md`: co-op, MineColonies, all Great Houses, one world per House, ship travel (Create Aeronautics), Dune in Minecraft rules.

Date: 2026-12-21. The audit itself changed nothing; see "Applied" below.

## Method and limits

- Mod list: `pack/mods/*.pw.toml` (66 entries). Installed jars: `D:\Dev\dune-client\mods\` (inspected with Python `zipfile`: lang files, `data/` worldgen, biome modifiers, dimensions).
- Scripts and data read: `pack/kubejs/server_scripts`, `startup_scripts`, `pack/kubejs/data`, `datapacks/arrakis`, the client `config` folder.
- Lore checked: `lore/connaissance/04_armes_et_boucliers.md`, `10_vehicules_et_architecture.md`.
- Item-level lists (every JEI entry) were not enumerated for large mods (Create, MineColonies, Ad Astra, Cataclysm). Where an exact id or config key could not be confirmed, the text says **unverified**.
- World-level settings (MineColonies raid options, game rules) live in the world `serverconfig` folder, which was not inspected: **unverified**.
- Three Dune jars are installed locally and have no `.pw.toml`: `dunemm-1.1.0.jar`, `dune-pillards-1.0.0.jar`, `dune-guide-1.0.0.jar`. They are not in the pack index, so a fresh install from `pack/` would lack them.

## Applied on 2026-12-21

The sections after this one are the original audit; where they differ, this one is current. Not yet tested in game.

| Point | Applied | Where |
|---|---|---|
| Ad Astra generic planets | Mod kept (rockets to the Dune worlds, quests); Overworld, Moon, Mars, Venus, Mercury and Glacio hidden from the planet screen; desh, ostrum and calorite have spice alloy recipes; players arriving on a closed planet are sent back to Arrakis | `config/ad_astra.jsonc`, `dune_immersion.js` |
| `dunemm:arrakis`, Nether, End, Overworld | Portals cannot be built or lit; players found there are sent back to Arrakis | `dune_immersion.js` |
| Cataclysm | Mod kept (the ancient desert quest needs it); only the cursed pyramid generates, in `dune:erg` and `dune:deep_desert`; no natural spawns; other recipes removed and items hidden | `kubejs/data`, `dune_immersion.js` |
| Waystones, Balm, Diesel Generators, Stylecolonies | Removed | `pack/mods` |
| Vanilla structures | Villages, outposts, mansions, ruined portals, trial chambers, mineshafts, strongholds, temples, ocean and Nether structures no longer generate; Ad Astra planet structures too | `kubejs/data` biome tags |
| Vanilla events | No raids, wandering trader, patrols, phantoms or wardens | `dune_immersion.js` |
| Mobs | Off-theme hostiles do not spawn; no water life on Arrakis; no vanilla monster at all (husks included): Harkonnen patrols, desert scouts and garrison troops added by biome modifiers | `dune_immersion.js`, `kubejs/data/neoforge` |
| Resources | Zinc, gravel, dirt, spice sand, plasteel, mesquite, cactus and dead bushes on Arrakis; recipes for blocked vanilla resources (blaze, ender pearl, slime, gunpowder, string, quartz and more) | `kubejs/data/neoforge`, `dune_immersion.js` |
| Sandworm | Natural worm sign in `dune:erg` and `dune:deep_desert` only; never in colonies, claimed chunks or near the crash site | `dune_worms` tag, `dune_immersion.js` |
| JEI | Unused Cataclysm and Ad Astra planet items, the dunemm portal and dead spawn eggs hidden | `client_scripts/dune_immersion.js` |

Still open: MineColonies raider and building styles, Easy NPC vanilla presets (operator menu only), custom biomes for the home worlds, packwiz entries for the local jars.

## What breaks the Dune atmosphere (summary of findings)

1. **Two Arrakis dimensions.** `dunemm` registers `dunemm:arrakis` (biomes `dunemm:dune_desert`, `dunemm:rocksand_mountain`, type `dunemm:arrakis_type`). The pack datapack registers `dune:arrakis` (5 biomes). Ad Astra planet `dune:arrakis` points at the pack one. The dunemm one is a competing dimension.
2. **Ad Astra's default planets are all active.** `config/ad_astra.jsonc` has `"disabledPlanets": ""`, so Moon, Mars, Venus, Mercury, Glacio and Earth orbit stay reachable. Their mobs: Lunarian villagers, Pygro, Mogler, Martian Raptor, Star Crawler, Sulfur Creeper, Glacian Ram.
3. **L_Ender's Cataclysm** adds about 100 entities and 15 structures (Ignis, Leviathan, Harbinger, Netherite Monstrosity, Ender Guardian, Scylla, Deepling, Coral Golem, Acropolis, Sunken City, Frosted Prison, Soul Black Smith...). Fantasy and magic. Bosses have `respawner = true` in `config/cataclysm-common.toml`.
4. **Firearms.** TaCZ with modern guns (the pack's own camp script gives NPCs `tacz:ak47`, `tacz:type_81`, `tacz:m16a1`, `tacz:glock_17`, `tacz:m1911`, `tacz:m870`). Lore file 04 lists only lasgun, maula pistol, krys, shields: no slugthrower firearms of this kind.
5. **Ore and diamond tools in Arrakis.** `dunemm` adds sandstone variants of coal, copper, iron, gold, lapis, redstone, diamond and emerald ore, plus plasteel ore, with feature injection into its own biomes only (`add_plasteel_ore.json`, `add_spice_sand.json` target `dunemm:dune_desert` / `dunemm:rocksand_mountain`). The pack's `dune:*` biomes have `features: []`, so no ore generates there yet: mining resources in `dune:arrakis` need a deliberate design.
6. **Raids and vanilla structures in the three new worlds.** `caladan`, `giedi_prime` and `kaitain` use vanilla biomes (`old_growth_spruce_taiga`, `windswept_hills`, `badlands`, `basalt_deltas`, `cherry_grove`, `flower_forest`, `meadow`) with vanilla dimension type `minecraft:overworld`. Vanilla villages, pillager outposts, mansions, ruined portals and Cataclysm structures can generate there. The pack's `dune:arrakis` type has `has_raids: false` and biomes with no spawners, so Arrakis itself is clean; the `dunemm` override of `minecraft:overworld` sets `has_raids: true`.
7. **Competing travel.** Waystones (free teleport), Ad Astra rockets (to default planets) and Create Aeronauten/Dimensional Sable (proposed) compete with the Guild travel rule.

## Per-mod table

Verdict: yes / adapt / off-topic. Action: keep, configure, remove or hide, replace.

### Content and universe

| Mod | Role | Dune | Action |
| --- | --- | --- | --- |
| dunemm (local jar, "Dune Mod") | Spice sand, spice, plasteel, crysknife, maula pistol, stillsuit and plasteel armour, mesquite wood, rocksand, spice fuel/lamp/TNT, CHOAM merchant, a sandworm entity, its own Arrakis dimension and 2 biomes, 8 sandstone ore variants | yes, but overlaps the pack | Keep items. Remove or hide the dimension `dunemm:arrakis` (datapack override of `data/dunemm/dimension/arrakis.json`, or never expose a portal). Hide the vanilla-ore sandstone variants (diamond, emerald, lapis, redstone, gold) from JEI/creative if mining is meant to be scarce. Decide the fate of `dunemm:sandworm` vs `sandworm_mod` worm (JOURNAL already lists it). Armour trim models for every vanilla trim exist, harmless. Add a `.pw.toml` or a `local/` copy rule: **unverified** how packwiz handles it. |
| Dune - Sandworms (`dune_worms`, `mods-src/dune-worms`, our fork; replaced the unofficial port on 2026-12-24) | Worm entity, wormsign, thumper block, worm tooth | yes (core) | Keep. Config `config/dune_worms-common.toml`. The biome tag `dune_worms:can_spawn_sandworms` is `#minecraft:spawns_gold_rabbits`, which does not include any `dune:*` biome: natural worms never appear on Arrakis, only through KubeJS (`dune_survival.js` summon). Add a datapack tag override with the 5 `dune:` biomes if natural spawning is wanted (**unverified** that the tag is the only gate). |
| dune-pillards (local jar) | Harkonnen/Corrino citizen textures, flags (30), relief textures (499) | yes | Keep. Needs the same packaging fix as dunemm. |
| dune-guide (local jar) | Patchouli book "Guide d'Arrakis" | yes | Keep. Same packaging fix. |
| Patchouli | In-game books | yes | Keep. |
| FTB Quests | Quest chapters | yes | Keep. Quest definitions in `pack/config/ftbquests`. |
| Pufferfish's Skills (`skills`) | Per-player skill trees; categories `bene_gesserit`, `ginaz` and others in `pack/kubejs/data/dune/puffish_skills` | yes | Keep. Add trees for the other Houses (VISION decided: skills per player). |
| Easy NPC (core, config UI, bundle) | Custom NPCs, dialogs, skins | yes | Keep. Config folder `easy_npc/preset` ships vanilla presets (allay, bogged, creeper, evoker, fairy...): hide presets that do not fit (evoker, fairy, allay) only if players can open the preset menu (**unverified**). |
| TownTalk | Citizen chat | adapt | Keep if text is customised; otherwise generic medieval wording (**unverified**). |
| Domum Ornamentum | Architects' cutter blocks for MineColonies | yes | Keep. Hide wood/flower-pot/medieval-only variants not used by the Dune styles (low priority). |
| Stylecolonies | Extra MineColonies building styles: Antique, Crimson Keep, Farthest Frontier, Functional Fantasy, High Magic, Hive, Tropical, aquatica, corrupted, fairytale, frontier, steampunk, underwaterbase | off-topic (all) | Replace. None is a Dune style. Hide from the hut style picker: remove these packs, or keep only for placeholder. Real fix: Dune styles per House (Harkonnen, Atreides, Fremen, Corrino, Smugglers, BG) as Structurize packs in `schematics/`. Config: **unverified** (no stylecolonies config file exists). |
| MineColonies | Colony, citizens, jobs, raids | yes (core) | Configure. `config/minecolonies-common.toml` has only `generatesupplyloot` and `enabledebuglogging`. Default raiders are Barbarians, Pirates, Mummies/Pharaoh, Amazons, Norsemen, Drowned Pirates (lang entities): off-theme. Retexture or replace by Harkonnen/Sardaukar/raiders through resource pack (the pack already retextures pillagers through `dune-pillards`). Disable the non-fitting raid types or set world `serverconfig` options (**unverified** key names). Set `generatesupplyloot = false` if the supply ship/camp loot gives non-Dune items (**unverified**). |
| Structurize, BlockUI | MineColonies libs and builder tools | yes | Keep. |

### Survival and world

| Mod | Role | Dune | Action |
| --- | --- | --- | --- |
| Legendary Survival Overhaul | Temperature, thirst, body damage | yes (core) | Keep. `config/legendarysurvivaloverhaul-common.toml`: `"Thirst Enabled" = true`, `"Temperature Enabled" = true`, `"Temperature Difficulty Mode" = "HARD"`, `"Natural Regeneration Enabled" = false`. Vanilla water bottles and rain must not be an easy water source; check that the pack's `dune:literjon` and windtrap (`dune_survival.js`) are the only practical sources. Biome temperature values for `dune:*` biomes: **unverified** (the mod's `legendarysurvivaloverhaul` config folder exists, contents not read). |
| Comforts | Sleeping bags, hammocks | yes (camps) | Keep. |
| AppleSkin | Food/hydration display | neutral | Keep. |
| Better Combat | Weapon swing styles | adapt | Keep. Add weapon attribute entries for crysknife and plasteel swords via datapack if desired (`bettercombat/` config exists). |
| Waystones | Free teleport network | off-topic | Remove, or keep only as Guild-priced travel: config `config/waystones-common.toml` (cooldown, XP cost keys **unverified**; the file contains `enabled` for markers only). Also removes the waystone structure generation in villages (unverified). |
| Chunky | Chunk pregeneration | neutral | Keep (server tool). |
| spark | Profiler | neutral | Keep. |
| Lithium, Dynamic FPS | Server tick and unfocused window optimisations (added 2026-12-24) | neutral | Not tested in game. See `docs/PERFORMANCE.md`. |
| Distant Horizons | Far terrain (added 2026-12-24) | neutral | Optional, off by default, not tested in game. See `docs/PERFORMANCE.md`. |
| L_Ender's Cataclysm | Bosses, structures, fantasy weapons/armour | off-topic, except the Cursed Pyramid | **Done**: its mobs and recipes are removed by `dune_immersion.js`; only the Cursed Pyramid still generates, as a desert ruin. |
| Ad Astra | Rockets, planets, oxygen, space suits, machines | adapt | Configure. `config/ad_astra.jsonc`: set `"disabledPlanets"` to `ad_astra:moon,ad_astra:mars,ad_astra:venus,ad_astra:mercury,ad_astra:glacio` (the comment in the file lists these ids); the datapack already defines `dune:arrakis`, `dune:caladan`, `dune:giedi_prime`, `dune:kaitain` planets (`datapacks/arrakis/data/ad_astra/planets/*.json`, gravity/temperature/tier). Hide Lunarian, Pygro, Mogler, Martian Raptor spawns by disabling those planets. Oxygen: `disableOxygen = false` is good; `launchAnywhere = false`; `atmosphereLeave = 600`. Decide Ad Astra rocket vs Create ship (see "Missing mods"). |

### Create family

| Mod | Role | Dune | Action |
| --- | --- | --- | --- |
| Create | Machines | yes (core) | Keep. Spice, water, power chain recipes already in `dune_recipes.js`. Check that vanilla-ore Create recipes (crushed ores, zinc) are not bypassing spice: **unverified**. |
| Create Aeronautics (bundled) + Sable | Physics ships and contraptions | yes (core) | Keep. `config/sable-common.toml` (`sub_level_splitting`, `sub_levels_with_players_cannot_unload = true`): default; test dedicated server. |
| Create: Ornithopter Glider | Wing glider item, dye colours | yes | Keep. Keep sand/brown/black colours only if hiding the other dyes; low priority. |
| Create Crafts & Additions | Electricity, rods, accumulators | adapt | Keep (power for colony). Config `config/createaddition-common.toml`: **unverified** keys. |
| Create: Diesel Generators | Oil, diesel, pumpjacks | off-topic | Remove, or hide crude oil worldgen and recipes. No oil in the lore. Config `createdieselgenerators-common.toml`: **unverified** keys. The nearest Dune equivalent is spice fuel (`dunemm:spice_fuel`). |
| Steam 'n' Rails | Trains | adapt | Keep or remove. Dune has no rail networks in lore (file 10). Low priority. |
| Create Big Cannons | Cannons, powder | adapt | Keep as optional siege/defence. Ballistic artillery is not documented in lore file 04. Hide nitropowder recipes if cannons are removed. |
| Create Deco | Metal blocks, catwalks | yes (industrial House look) | Keep. Known recipe bug: `createdeco:placard` (JOURNAL). |
| Create: Copycats+ | Decorative copies of blocks | yes | Keep. |
| Create: Interiors | Furniture | yes | Keep. |
| Multi-Piston | Piston chains | neutral | Keep. |

### Combat and NPC

| Mod | Role | Dune | Action |
| --- | --- | --- | --- |
| TaCZ (`tacz-1.21.1` + `timeless-and-classics-zero`) | Modern firearms | off-topic | Configure. Remove the default gun pack from the lootable list; the pack's own `dune_camps.js` uses AK47, Type 81, M16A1, Glock 17, M1911, M870 for Harkonnen guards. Replace with a custom Dune weapon pack (lasgun, maula, slugthrower retextured) via TaCZ gun pack format. Configs: `tacz-common.toml`, `tacz-pre.toml`, **unverified** loot keys. |
| TaCZ NPCs (`tacznpcs`) | Armed NPCs `tacznpcs:npc` | adapt | Keep as the Harkonnen/Sardaukar NPC base; retexture. |
| Ritchie's Projectile Library, Lionfish-API, Curios, Balm, Architectury, Cloth Config, Resourceful Lib/Config, Common Storage Lib, Geckolib, playerAnimator, Rhino, Lithostitched, FerriteCore, ModernFix, MezzConfig | Libraries and performance | neutral | Keep. |

### Client and tools

| Mod | Role | Dune | Action |
| --- | --- | --- | --- |
| JEI | Item browser | neutral | Keep. Use it to hide items (see "Hide list"). |
| Jade | Block/entity tooltips | neutral | Keep. Hide mod ids in config if wanted (`jade/` folder). |
| Better Advanced Tooltips | Tooltips | neutral | Keep. |
| JourneyMap | Map | adapt | Keep or restrict. A full minimap removes the desert-navigation challenge; consider disabling cave/entity radar through its config (**unverified** keys). |
| FTB Chunks, FTB Library, FTB Teams | Claims, team for co-op | yes (co-op) | Keep. |
| AAA Particles | Particles | neutral | Removed 2026-12-24 with Lodestone: only the old sandworm port needed them. |
| Simple Voice Chat | Proximity chat | yes (co-op) | Keep. |
| Sodium, Iris | Client rendering, shader menu | neutral | Keep as client mods. Started in game with the full pack on 2026-12-23. |
| Complementary Reimagined, MakeUp Ultra Fast | Optional shaders (`pack/shaderpacks`, client only, off by default) | neutral | Listed as optional CurseForge files, never embedded. Seen in game on Arrakis on 2026-12-23: Complementary and MakeUp keep the ochre sky and the blue shields. Photon was removed the same day: it forces a blue Earth sky and opaque shields. Not tested with Create Aeronautics. |
| Controlify, YACL | Gamepad support | neutral | Client only. Starts with the full pack and detects an Xbox pad; bindings not played through yet. |

## Hide and remove list

| Source | What | How |
| --- | --- | --- |
| Cataclysm | all items and entities | remove the mod, or JEI hide plus `respawner = false` |
| Ad Astra | default planets and their mobs | `disabledPlanets` |
| dunemm | `dunemm:arrakis` dimension | datapack override or never reachable |
| dunemm | `*_sandstone_diamond_ore`, `*_emerald_ore`, `*_lapis_ore` and the sandstone copper/coal/iron/gold/redstone ores | JEI hide; do not add features to `dune:*` biomes |
| Vanilla | villages, pillager outposts, woodland mansions, ruined portals, trial chambers | in the three new worlds: custom biomes (no structure tags) or empty `structure_set` datapack overrides (**unverified** file list) |
| Vanilla | evoker, vindicator, pillager, ravager (raids) | already loot-overridden in `pack/kubejs/data/minecraft/loot_table/entities/{evoker,pillager,vindicator}.json`; add `has_raids: false` to the three new dimension types |
| Vanilla | Nether and End portals | **unverified**: no override seen; the `dunemm` override of `minecraft:overworld` keeps `piglin_safe: false`. Consider disabling via `allow-nether=false` in `server.properties` and hiding the End |
| MineColonies | Barbarian, Pirate, Mummy, Pharaoh, Amazon, Norseman, Drowned Pirate raiders | retexture or disable raid types |
| Stylecolonies | all 13 styles | remove or replace |
| Waystones | free teleport | remove or Guild-priced |
| Create Diesel Generators | oil | remove |
| TaCZ | modern guns in loot and creative | replace gun pack |
| Easy NPC | vanilla mob presets | hide non-Dune presets |

## 1. Priority changes

| Priority | Change | Where |
| --- | --- | --- |
| P0 | Disable Ad Astra default planets | `config/ad_astra.jsonc` `disabledPlanets` |
| P0 | Remove or neutralise the `dunemm:arrakis` dimension | datapack override of `data/dunemm/dimension/arrakis.json` |
| P0 | Remove Cataclysm (or hide + `respawner=false`) | `pack/mods/l_enders-cataclysm.pw.toml`, `config/cataclysm-common.toml` |
| P0 | Add the 3 local jars to the pack | `dunemm`, `dune-pillards`, `dune-guide` have no `.pw.toml` |
| P1 | Replace modern guns by a Dune weapon pack | TaCZ pack + `dune_camps.js` `ARMES`, `ARME_CAPITAINE` |
| P1 | Replace MineColonies raiders and Stylecolonies styles | resource pack, `pack/mods/stylecolonies.pw.toml` |
| P1 | Natural worm spawning on `dune:*` biomes | tag override `dune_worms:can_spawn_sandworms` |
| P1 | Ore and resource generation for `dune:*` biomes (currently none) | new `neoforge:add_features` biome modifiers; keep diamonds rare |
| P1 | Waystones: remove or price | `config/waystones-common.toml`, `pack/mods/waystones.pw.toml` |
| P2 | Remove Create Diesel Generators (oil) | `pack/mods/create-diesel-generators.pw.toml` |
| Done | Custom biomes for Caladan, Giedi Prime, Kaitain | `datapacks/arrakis/data/dune/dimension/*.json` |
| P2 | Hide off-theme items in JEI | KubeJS client script (JEI hide, syntax **unverified** for the installed KubeJS) |
| P3 | JourneyMap restrictions | JourneyMap config |

## 2. Missing mods for the vision, and what already exists

| Need | Already in pack | Gap and candidate |
| --- | --- | --- |
| Vehicles (sandbike, buggy, ornithopter) | `dune-vehicles` (own mod); Create Aeronautics + Sable for player-built airships | Carryall and harvester are still scenery only. |
| Space and orbit | Ad Astra (rockets, `atmosphereLeave = 600`) | Create Aeronauten and Dimensional Sable (VISION research, 2026-12-21) not installed; compatibility with Ad Astra and custom dimensions **unverified**. |
| Ship carrying contents between dimensions | none | Dimensional Sable (`/sable dim_teleport`), unverified on dedicated server. |
| Oxygen | Ad Astra oxygen (`disableOxygen = false`; planet field `oxygen`) | Planet `dune:arrakis` has `"oxygen": true`. Create Aeronauten has its own gas model, would duplicate Ad Astra. |
| Per-player skills | Pufferfish's Skills with Dune categories (`bene_gesserit`, `ginaz`...) | Trees for each House still to author. |
| Multi-dimensions | Datapack dimensions `arrakis`, `caladan`, `giedi_prime`, `kaitain` plus Ad Astra planet entries | Worldgen of the last three uses vanilla biomes; no portal or travel block yet; Guild portal block to build (KubeJS). |
| House buildings and citizens | MineColonies, Stylecolonies (non-Dune styles), `dune-pillards` textures for Harkonnen and Corrino | Structurize style packs for each House, citizen skins for Atreides, Fremen, Smugglers, BG. |
| Water and spice economy | Windtrap (`dune:windtrap`), literjon, `dunemm:spice`, spice recipes in `dune_recipes.js`, Create | Distillation and Coriolis storms exist in scripts; water exploit check needed. |
| Lasgun and shield | `dune:holtzman_shield` item | No lasgun item installed: **unverified**; would be a TaCZ gun pack entry or KubeJS item. |
| Proper per-House quest chapters | FTB Quests (7 to 8 chapters; "The Oath" faction choice) | Chapters for Atreides and others partly done. |

## 3. Compatibility risks

- **Pack index mismatch.** `pack/mods/tacz-1.21.1.pw.toml` points at `tacz-neoforge-1.21.1-1.1.8-hotfix-r7.jar`; `timeless-and-classics-zero.pw.toml` points at `tacz-neoforge-1.21.1-1.2.0-hotfix2.jar`, the file installed in the client. The two entries describe the same family under two names: risk of the wrong version or duplicate jars after a packwiz install.
- **Local jars outside packwiz** (dunemm, dune-pillards, dune-guide, plus KubeJS assets under `kubejs/assets/dune_pillards`): server and clients can diverge.
- **Two worm implementations** (`dunemm:sandworm` with `dunemm:spawn_sandworm` biome modifier on `dunemm:dune_desert`, and `dune_worms`). Both can coexist only in dunemm's biomes; the pack scripts target `dune_worms`.
- **`dunemm` overrides `minecraft:overworld` dimension type** (`data/minecraft/dimension_type/overworld.json`: `has_raids: true`, `ambient_light: 0`). It may conflict with other datapacks overriding the same file: load order **unverified**.
- **Create Aeronautics + Sable + Ad Astra rockets** on a dedicated server: untested (VISION "Still open").
- **Create Aeronauten** (proposed): alpha, All Rights Reserved, requires Create 6.0.10, Aeronautics 1.3.3, Sable 2.0.6 (the installed versions match), needs Dimensional Sable.
- **Ad Astra planet entries** for `dune:*` use `solar_system: ad_astra:solar_system`; `gravity: 9.0` on Arrakis is a Dune value but Arrakis real gravity is near 1 g, so the number is a design choice, not lore: **unverified** unit scale.
- **MineColonies snapshot (`1.1.1451-1.21.1-snapshot`)**, **Structurize and Domum Ornamentum snapshots**: snapshot builds, version lock required, API changes between builds.
- **TaCZ firearms vs Holtzman shield.** Shield logic in `dune_survival.js` blocks projectiles; bullet handling by TaCZ is **unverified** (JOURNAL: "to test in game").
- **LSO and Ad Astra** both apply temperature and oxygen/temperature damage on `dune:arrakis`; double damage possible, since the planet has `temperature: 55` and `oxygen: true`. Test and set `disableTemperature` in one of them.
- **Sable sub-level splitting** (`sub_level_splitting = true`) with large Create contraptions: performance on a dedicated server unverified.
- **`createdeco:placard` recipe** invalid in Create Deco 2.1.3 (JOURNAL): log noise only.
- **Easy NPC and MineColonies citizen skins**: skin overrides of `dune-pillards` and Easy NPC presets use separate pipelines; mixing both for the same House may produce inconsistent faces.
