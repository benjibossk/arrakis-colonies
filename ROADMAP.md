# Roadmap — Dune co-op modpack (MC 1.21.1 NeoForge)

**Live tracking: [Arrakis Colonies roadmap project](https://github.com/users/benjibossk/projects/1)** and the [open issues](https://github.com/benjibossk/arrakis-colonies/issues). Pick anything labelled `help wanted` or `good first issue`. The checklist below is the historical overview; the issues are the source of truth for what remains.

Sources: research/01 (mods), 02 (universe), 03 (stack), 04 (lore gaps), 05 (Dune: Awakening).
Principle: reuse existing mods and improve them with KubeJS; Create for all the tech; PvE co-op.

## Phase 1 — Foundation (DONE)
- [x] packwiz pack + NeoForge server, Create 6 + Aeronautics, Ad Astra, dunemm, Sandworms, survival (LSO)
- [x] Arrakis dimension with 5 biomes, no free-standing water
- [x] KubeJS items: plastanium sheet, shield, water rings, literjon, hooks, thumper
- [x] Team FTB quests: 8 chapters (crash -> water -> camp -> plastanium -> spice -> tribute -> machines -> beyond)
- [x] Spice = progression currency: imperial tribute, Guild blueprints bought with spice, repeatable export
- [x] Harkonnen: retextured/renamed pillagers, spice/plastanium loot
- [x] Imperial tax: 3 days without tribute -> Sardaukar raid
- [~] Vehicle boards (ornithopter, harvester): awaiting validation, then rebuild

## Phase 2 — Surviving Arrakis (next)
- [x] Working windtrap (block that produces water at night / depending on wind)
- [~] Death distill (literjon on enemies) (corpse -> water)
- [x] Active Holtzman shield (blocks fast projectiles, attracts the worm)
- [x] Thumper that calls the worm; hooks to ride it and steer it by gaze (thumper tested in game; hooks still to be tested)
- [x] Spice bloom (event: explosion that makes a spice field appear)
- [x] Coriolis storm (damage + visibility)

## Phase 3 — Factions and NPCs (Easy NPC)
- [ ] Fremen: sietch, water merchants, worm master (reputation quests)
- [ ] Sardaukar as Easy NPC NPCs (dedicated skin) instead of husks
- [ ] Atreides (Arrakeen), Guild/CHOAM (blueprint counter as an NPC), smugglers
- [ ] Harkonnen outposts (black bunkers) instead of pillager towers
- [x] Faction choice at the start (chapter "The Oath") + 3 stories drawn from the novels (Fremen, Atreides, Harkonnen)
- [x] Reputation for the 3 factions (Fremen, Atreides, Harkonnen) + merchant caravans per faction

## Phase 4 — World and places
- [ ] Structures: sietch, Arrakeen, Carthag, ecological stations, wrecks
- [x] Drum sand, soft sand, rhythm-free walking (bled: later)
- [ ] Caladan / Giedi Prime / Kaitain planets dressed up (structures, NPCs)

## Phase 5 — Co-op endgame (inspired by Dune: Awakening)
- [ ] Deep desert regenerated every week
- [x] Weekly Landsraad board (team objectives)
- [ ] Roles / schools (Bene Gesserit, Mentat, Swordmaster, Planetologist)
- [x] Solari currency (loot + merchant change)
- [x] Lasgun (+ shield explosion), hunter-seeker

## Inspired by Dune: Awakening (research 2026-12-19)
- [ ] Heat/sun: overheating outside shade in the desert (check legendary-survival-overhaul first)
- [ ] Classes: 5 trees (Bene Gesserit, Mentat, Ginaz, Planetologist, Trooper) via Pufferfish's Skills
- [ ] Repeatable contracts paid in Solari at faction merchants
- [ ] Weekly base tax (Solari), otherwise a Sardaukar raid
- [ ] Temporary spice fields (spice blow) that attract the worm
- [ ] Armed enemy camps ([TACZ] NPCs) + desert boss (L_Ender's Cataclysm / EntityJS)
- [ ] Ecological stations: key/puzzle dungeons
- [ ] Sandstorms (Advanced Weather), regenerated Deep Desert
- [ ] Vehicles: sandbike/buggy (Immersive Vehicles or Create: Automotives)

## Phase 6 — NPC dressing, banners, sharing (status as of 2026-12-21)
Legend: [x] done and verified in game, [~] done but to be verified or incomplete, [ ] to do.

### Inhabitants and guards (client mod dune_pillards, layered 3D reliefs)
- [x] Harkonnen village "Giedi": 23/23 buildings, 25 inhabitants, roleplay names, 3D Harkonnen outfit
- [x] 3D Harkonnen armour: soldier, shooter, captain, two female inhabitants (verified)
- [x] Vanilla boots hidden (no more golden boots), Christmas hat gone
- [~] Harkonnen guard (knight): off-centre pale plate and red stains to fix (agent in progress)
- [ ] Deterministic random heads (seed = identity) for ALL Houses and ALL types: male/female/child inhabitants, guards, soldiers, shooters, captains, nobles, trades, visitors, pillagers
- [ ] Slight per-individual size variation (except children), if compatible with hitbox and layers
- [ ] Fremen first name Bashar -> Bachir (agent in progress)
- [ ] Inhabitants and armour of the other Houses: Atreides, Fremen, Corrino, Smugglers (ap_*.png sheets done, in-game rendering to do)
- [ ] NEEDS_ITEM guards, blades in hand, tacznpcs soldier/captain seen up close, women, trades, nobles

### Pillagers and weapons
- [x] Harkonnen and Sardaukar pillagers in 3D armour (6 types verified)
- [~] Layered 3D weapons: relief/arme_*.json done, weapon-by-weapon in-game check to do
- [ ] Other Houses: weapons and armour

### Banners
- [x] Patterns dune:maison_X_toile, pole/standard/pennant items, commands /dune_drapeau /dune_mat /dune_reprend /dune_armer /dune_tenue
- [x] Banners on structures, crouch pick-up and wall placement coded
- [ ] Test with a real player click and wall placement
- [ ] Standard bearers with soldiers and raids; flags of the other Houses

### Lore and references
- [x] Agent expert-lore-dune, 12 knowledge sheets, 23 reference sheets (weapons, armour, buildings)
- [ ] Answer on the 4 CurseForge mods studied (nothing to copy: ARR; ideas: quests per House and per version of the Dune story)
- [ ] FTB quests per House and per version of the story (book, 1984/2021/2024 films)

### Sharing (GitHub / CurseForge)
- [~] Preparation repository D:\Dev\dune-modpack-github: cleaned copy, README (EN/FR), CONTRIBUTING, AI guide (ai/ folder), visuals in progress
- [x] RCON password in an environment variable (DUNE_RCON_PASSWORD) in tools/
- [ ] Replace the 5 pillager textures derived from MineColonies (ARR) and 4 Minecraft villager textures
- [x] Film images in lore/: none in the repository or its history, only text sheets. Keep it that way
- [x] 363 Space Wars/Fortress plans: none in the repository or its history, and no structure we ship comes from them ([docs/STRUCTURE_SOURCES.md](docs/STRUCTURE_SOURCES.md)). Their licence was not checked: do not import one before it is
- [ ] User decisions: neutral project name, licences (GPL-3.0 code, CC BY-SA 4.0 assets), contact, online-mode/whitelist, sandworm (LGPL-3.0)
- [ ] Explicit user agreement BEFORE creating the GitHub repository and pushing
- [ ] CurseForge: not as it stands (licences, name), to revisit after cleanup

### Miscellaneous
- [ ] Server load not measured; colony combat, spice, reputation written but not verified in game
- [ ] Rewrite PASSATION.md (outdated: says "never launched" and "nothing coded for flags or weapons")

- [x] Public repository published: https://github.com/benjibossk/arrakis-colonies (GPL-3.0 code, CC BY-SA 4.0 resources, neutral name Arrakis Colonies). Explicit call to real artists, designers and mappers: AI only saves time.
- [ ] To do: change the real server's RCON password, redo the textures derived from MineColonies/Minecraft as originals, public URL for pack.toml, test on a clean machine, Blockbench skills (licence to check).

### Sandworm (note of 2026-12-21)
- [ ] Replace the sandworm 3D model. "Desert Behemoths: Sandworms!" (jellycarbonara) is not an alternative: `sandworm_mod` 1.2.0, the jar in the pack, is its unofficial NeoForge port (Modrinth `sandworms-unofficial`, LGPL-3.0-or-later). The real choice is a new model of ours over that mod (same bone names, see [docs/3d-mobs-pipeline.md](docs/3d-mobs-pipeline.md)) or another mod. Such an override adds no mod: Lodestone, AAA Particles, GeckoLib and Architectury are already in the pack because the port needs them. Compare in game (side-by-side screenshots) before deciding.
- [x] Test the trigger, on Arrakis, with and without a thumper. A regular walk calls a worm: a warning first, then about 6 s to reach rock before it surfaces 45 blocks away. A lit thumper draws a worm in about 45 s, which comes and swallows it.
