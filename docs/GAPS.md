# GAPS - what exists, what is missing, per House

Audit of the repository state against the lore notes (`lore/connaissance/01..12`). Nothing here is invented: anything not covered by the lore notes is marked "not in lore notes". Items I could not confirm in the files are marked "unverified".

## Legend

Level of each axis: **0** nothing, **1** placeholder (exists, wrong or unchecked in game), **2** correct (usable, lore-consistent), **3** finished.

Skills: **2D** = 2D artist (textures, emblems, portraits); **3D** = 3D modeller (Blockbench/GeckoLib, relief JSON layers); **MAP** = mapper/builder (structures, NBT, datapack worlds); **WRI** = scriptwriter (quests, dialogue, lang); **DEV** = Java/KubeJS developer.

Lore file shorthand: L01 Houses, L02 ranks, L03 armour, L04 weapons, L05 stillsuit/Fremkit, L06 Fremen, L07 planets, L08 Guild/BG/Mentats/CHOAM/daily items, L09 spice and worms, L10 vehicles and architecture, L11 names and titles, L12 contradictions.

## Where the state comes from

| Area | Files checked |
|---|---|
| Citizen reliefs (3D layers) | `mods-src/dune-pillards/.../relief/*.json` (5 prefixes hk, at, fr, co, ct x 12 types = 60 files; 6 raider reliefs; 8 weapon reliefs), `_regles.json` |
| Banners | `mods-src/dune-pillards/.../textures/drapeau/` (5 Houses), `tools/drapeaux.py`, `tools/bannieres_*.py` |
| Generators | `tools/habitants_dune.py`, `armes_dune.py`, `pillards_dune.py`, `bene_gesserit.py`, `gen_fremen_village.py`, `gen_structures.py`, `place_*.py`, `gen_scenery.py`, `gen_planets.py`, `build_vehicles.py`, `vehicle_designs.py`, `build_quests.py` |
| Scripts | `pack/kubejs/server_scripts/dune_*.js` |
| Quests | `pack/config/ftbquests/quests/chapters/` (20 chapters, 114 quests; one `cf_*` chapter for each of the 6 Houses; 11 languages) |
| Skills | Puffish categories: bene_gesserit, ginaz, mentat, planetologue, troupier |
| World | `datapacks/arrakis` (dimensions arrakis, caladan, giedi_prime, kaitain, each with its own `dune:` biomes) and `server/kubejs/data/dune/structure/` (ships, spaceport, sietch, fort, wreck) |
| Plans | `ROADMAP.md`, `PLAN.md`, `docs/VISION.md`, `docs/JOURNAL.md` |

## Summary matrix

| House / group | NPCs and classes | Armour | Weapons | Shields | Banners | Structures, camps | Quests | World | Vehicles, ships | Voices, names |
|---|---|---|---|---|---|---|---|---|---|---|
| Harkonnen | 3 | 3 | 3 | 2 | 3 | 2 | 2 | 2 | 2 | 2 |
| Atreides | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| Fremen | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 1 | 1 |
| Corrino | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 1 | 1 |
| Smugglers | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 1 | 2 | 1 |
| Bene Gesserit | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 1 | 1 | 2 |
| Guild | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 |
| Mentats | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| CHOAM | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Sardaukar | 2 | 2 | 2 | 1 | 0 | 0 | 1 | 0 | 0 | 0 |
| Saluskans | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Reading notes:
- "NPCs and classes" = citizen reliefs for the 12 MineColonies types plus guards, not the role depth of L02.
- "World" level 2 means the dimension generates its own biomes, has a spaceport and can be reached and left with the Guild. Smugglers and the Bene Gesserit have no home world, hence level 1.
- "Vehicles, ships" counts the drivable craft (`docs/SHIPS.md`) and the House ships placed in the worlds.
- Levels were raised on 2026-12-22 after checks in a running game with one player: colonist outfits, armour on stands, camps, oaths, travel, vehicles, night spawns. Checked later the same day: crafting and wearing all 24 armour pieces, two players at once, paid and shared passages. Not checked: repeating a contract, guards of the Smugglers and Bene Gesserit receiving their weapons, camps outside Arrakis.
- "Shields" level 2 means the shared Holtzman shield works for any player (arrows stopped, slow blades and hunter-seekers pass, a lasgun beam explodes at both ends). There is no per-House look, and NPCs do not use it.
- The matrix above is current. In the per-House sections below, the "State" tables were updated the same day; the "Missing" tables come from the first audit and may list items that now exist. High and Medium lines were checked against the code on 2026-12-28 (not in a running game); Low lines were not.

---

## 1. Harkonnen

Reference: L01 (seat Giedi Prime, Carthag, griffin / ram / abstract emblem, colours), L02, L03 plates 01-07, L04, L10, L11.

### State

| Axis | Level | Evidence |
|---|---|---|
| NPCs and classes | 3 | 12 `hk_*` reliefs, 25 inhabitants in village "Giedi", guards mapped to barbarian / chiefbarbarian (`guardsoldat`, `guardcapitaine`) in `_regles.json` |
| Armour | 3 | 3D Harkonnen armour done (ROADMAP Phase 6 done list) |
| Weapons | 3 | `arme_lame_harkonnen` (black ribbed sword), dart rifle and pistol, hunter-seeker; lasgun/maula reliefs shared |
| Shields | 2 | Holtzman shield and lasgun explosion checked in game (`dune_survival.js`); no per-House look |
| Banners | 3 | Full set: banner, emblem, pennant, pole, cloth; `/dune_drapeau` commands |
| Structures, camps | 2 | Village "Giedi" 23/23 buildings; `dune_camps.js` spawns Harkonnen camps (our own soldiers and weapons). Black bunkers and watchtowers (`harkonnen_outpost`) and the fortress generate on Arrakis; outposts and foundries on Giedi Prime. Carthag (`dune:carthag`) stands on Arrakis with its garrison and officer |
| Quests | 2 | Chapter `cf_harkonnen`; faction reputation `rep_harkonnen` in `dune_factions.js` |
| World | 2 | `giedi_prime` generates its own biomes, port, night patrols with a density cap; foundries (overseer, guards, loot) and outposts generate |
| Vehicles, ships | 2 | Sandbike, buggy, ornithopter in House colours |
| Voices, names | 2 | Names in `habitants_dune.py`; spoken officer lines (`dune_npc_voice.js`), not yet heard in game |

### Missing according to the lore

| # | Missing item | Lore source | Priority | Skill |
|---|---|---|---|---|
| 1 | Done on feat/house-gaps: rank ladders and offices (`dune_ranks.js`, off by default, `/dune_ranks on`) | L02 "Attested" ranks | High | WRI, DEV |
| 2 | Partly: arena and foundry (`tools/place_giedi.py`); no city | L07 Giedi Prime; L10 architecture | High | MAP |
| 3 | Done: Carthag city (`dune:carthag`) and the Arrakis outposts (`harkonnen_outpost`) | L07 Carthag; ROADMAP Phase 3 and 4 | High | MAP |
| 4 | Done: Slip-tip item (`dune_fence.js`) | L04 weapons table | Medium | 3D, DEV |
| 5 | Done: 20 heads per outfit and sex, raiders included (`tools/tetes_dune.py`); Synoche guard, archer and officer included | ROADMAP Phase 6; user request | High | 2D |
| 7 | Partly: the harvester structure can be assembled, still to be tested (`docs/SHIPS.md`) | L10 vehicles | Medium | 3D |
| 8 | Partly: spoken lines for a few named roles, the Harkonnen officer among them (`dune_npc_voice.js`), not yet heard in game | not in lore notes | Low | WRI |
| 9 | Harkonnen colours settled (see contradictions) | L12 | High | WRI |

---

## 2. Atreides

Reference: L01 (Caladan, hawk, green/black, bull's head), L02, L03 plates 08-10 (grey-black and sage green on Arrakis), L04 (short sabre, rapier), L10, L11.

### State

| Axis | Level | Evidence |
|---|---|---|
| NPCs and classes | 2 | 12 `at_*` reliefs, seen in game |
| Armour | 2 | `dune:atreides_*` armour set with recipes, seen on stands |
| Weapons | 2 | `arme_lame_atreides` relief; rapier not separate (unverified) |
| Shields | 2 | Shared shield, checked in game; no per-House look |
| Banners | 2 | Five textures (banner, emblem, pennant, pole, cloth) |
| Structures, camps | 2 | Camp in `dune_camps.js`; city in `dune_arrakeen.js` |
| Quests | 2 | Chapter `cf_atreides`, reputation `rep_atreides` |
| World | 2 | `caladan` generates its own biomes, port, fishing hamlets (traders) and Atreides keeps; peaceful at night on purpose |
| Vehicles, ships | 2 | Sandbike, buggy, ornithopter |
| Voices, names | 2 | Names in `habitants_dune.py` |

### Missing according to the lore

| # | Missing item | Lore source | Priority | Skill |
|---|---|---|---|---|
| 1 | Done: `tools/colony_house_caladan.py` | L07 Arrakeen; L10 architecture | High | MAP |
| 2 | Partly: welcome on Caladan after the oath (`dune_homeworld.js`); players do not spawn there | VISION start worlds; L07 Caladan | High | MAP |
| 4 | Done: guard mapping in `_regles.json` | L02 deduced scale | Medium | DEV, 3D |
| 5 | Done: swordmaster school (`dune_schools.js`) and Swordmaster Rapier (`dune_fence.js`) | L02, L04 | Medium | 3D |
| 7 | Done: 20 heads per outfit and sex (`tools/tetes_dune.py`); not all seen in game | ROADMAP Phase 6 | High | 2D |
| 8 | Done (seen in game): one soldier in three carries the standard of their House (`mods-src/dune-pillards`) | ROADMAP Phase 6 | Medium | DEV |
| 9 | Hawk / bull's head emblem consistency | L12 | Low | 2D |

---

## 3. Fremen

Reference: L05 (stillsuit, Fremkit), L06 (sietch, Naib, water rings, deathstill), L02 (warrior, Fedaykin, Naib), L03 plates 11-13, L04 (krys, maula, thumper), L11.

### State

| Axis | Level | Evidence |
|---|---|---|
| NPCs and classes | 2 | 12 `fr_*` reliefs, seen in game |
| Armour | 2 | `dune:fremen_*` armour set with recipes, seen on stands |
| Weapons | 2 | `arme_lame_crys`, `arme_fusil_maula` reliefs, thumper item |
| Shields | 2 | Shared shield, checked in game. Lore: Fremen avoid shields near worms; no distinct handling (L04) |
| Banners | 2 | Five textures |
| Structures, camps | 2 | `dune:fremen_village` (vanilla desert village override), biomes erg / shield_wall / salt_flats; `dune:sietch` (hall and basin) with a naib, a worm master and a water seller; `dune:ecological_station` with its planetologist |
| Quests | 2 | Chapter `cf_fremen`; Fremen reputation (ranks 0/10/25/50), caravan, maker hook |
| World | 2 | Arrakis dimension, 5 biomes, sandworm v4, Coriolis storms (weekly great storm that uncovers and buries wrecks in the deep desert), windtrap |
| Vehicles, ships | 1 | No craft of their own |
| Voices, names | 2 | The first name "Bachir" in the Fremen list is an Arabic name, not the rank "Bashar" (L11) |

### Missing according to the lore

| # | Missing item | Lore source | Priority | Skill |
|---|---|---|---|---|
| 1 | Done: deathstill and water rings (`dune_deathstill.js`) | L06 | High | MAP |
| 2 | Done: warrior, Fedaykin and naib ranks (`dune_ranks.js`) | L02 | High | DEV, WRI |
| 3 | Done: name "Bashar" replaced by "Bachir" | L11 name check | - | - |
| 4 | Done: stillsuit fit and filters (`dune_wikidesert.js`), not yet seen in game | L05, L12 | Medium | 3D, DEV |
| 5 | Partly: paracompass done (its model seen in game with one player); a sandwalk skill in the Fremen tree; jubba item done (cloak slot over the stillsuit, hood up or down), not tried in game yet | L05 | Medium | 3D, DEV |
| 6 | Done: worm master (trial) and water seller in every sietch | ROADMAP Phase 3 | - | - |
| 7 | Fremen vocabulary and religion in dialogue and Patchouli | L06 | Medium | WRI |
| 8 | Done: 20 heads per outfit and sex (`tools/tetes_dune.py`); not all seen in game | ROADMAP Phase 6 | High | 2D |
| 9 | Spitting (greeting) marked as from memory | L12 | Low | WRI |

---

## 4. Corrino (Imperial House)

Reference: L01 (golden lion, Sardaukar from Salusa Secundus), L02 (soldier, Levenbrech, Bator, Bashar, Burseg), L03 plates 14-16 (three versions), L04 (braided-grip sword, broad dagger), L07 Kaitain, L10, L11.

### State

| Axis | Level | Evidence |
|---|---|---|
| NPCs and classes | 2 | 12 `co_*` reliefs plus `shieldmaiden`; `guardsardaukar` mapped |
| Armour | 2 | `dune:corrino_*` armour set with recipes, seen on stands |
| Weapons | 2 | `arme_lame_sardaukar` relief |
| Shields | 2 | Shared shield, checked in game; no per-House look |
| Banners | 2 | Five textures |
| Structures, camps | 2 | Sardaukar camp |
| Quests | 2 | Chapter `cf_corrino`, repeatable contract |
| World | 2 | `kaitain` generates its own biomes, port, imperial pavilions guarded by Sardaukar; peaceful at night on purpose |
| Vehicles, ships | 1 | No craft of their own |
| Voices, names | 1 | Names in generator; titles not wired |

### Missing according to the lore

| # | Missing item | Lore source | Priority | Skill |
|---|---|---|---|---|
| 1 | Done: `cf_corrino` and `dune_homeworld.js` | VISION (Kaitain start); ROADMAP Phase 6 | High | WRI |
| 2 | Done: palace in `tools/place_kaitain.py` | L07 Kaitain; L10 architecture | High | MAP |
| 3 | Done: Levenbrech, Bator, Bashar, Burseg ranks (`dune_ranks.js`) | L02 | Medium | DEV, 3D |
| 4 | Three armour versions (book / film / game) selectable | L03 plates 14-16; L12 | Medium | 3D |
| 5 | Imperial emblem (golden lion) check | L01 | Low | 2D |
| 6 | Done: 20 heads per outfit and sex (`tools/tetes_dune.py`); not all seen in game | ROADMAP Phase 6 | High | 2D |

---

## 5. Smugglers

Reference: L01 (Esmar and Staban Tuek, Kirab), L02 (labourer, raider, henchman, captain), L03 plates 17-19 (mismatched, no bright gold), L04 (knives), L08 (Guild passage).

### State

| Axis | Level | Evidence |
|---|---|---|
| NPCs and classes | 2 | 12 `ct_*` reliefs, seen on a full colony |
| Armour | 2 | `dune:smugglers_*` armour set with recipes, seen on stands |
| Weapons | 2 | `arme_lame_contrebande` relief |
| Shields | 2 | Shared shield, checked in game; no per-House look |
| Banners | 2 | Five textures (`contrebande`) |
| Structures, camps | 2 | Camp in `dune_camps.js` |
| Quests | 2 | Chapter `cf_smugglers` |
| World | 1 | No home world; they start on Arrakis |
| Vehicles, ships | 2 | Sandbike, buggy, ornithopter |
| Voices, names | 1 | Names in generator |

### Missing according to the lore

| # | Missing item | Lore source | Priority | Skill |
|---|---|---|---|---|
| 1 | Partly: `cf_smugglers` chapter; the start stays on Arrakis | VISION open questions | High | WRI |
| 2 | Done (seen in game with two players): smugglers' hidden base (`dune_smugbase.js`) | L01 Esmar Tuek; architecture not in lore notes | Medium | MAP |
| 3 | Done: smuggler camps (`dune_camps.js`) | code | Medium | DEV |
| 4 | Done: Guild passage (`dune_guild.js`, `dune_voyages.js`) | L12 | Medium | WRI, DEV |
| 5 | Done: 20 heads per outfit and sex (`tools/tetes_dune.py`); not all seen in game | ROADMAP Phase 6 | High | 2D |
| 6 | Done (seen in game with one player): the Smugglers' Freighter (`mods-src/dune-ships`) | not in lore notes | Low | 3D |

---

## 6. Bene Gesserit

Reference: L08 (acolyte, sister, Reverend Mother, Voice, Missionaria Protectiva), L03 (black robes, veils).

### State

| Axis | Level | Evidence |
|---|---|---|
| NPCs and classes | 2 | Black robes for the 12 colonist types, seen on a full colony |
| Armour | 2 | `dune:bene_gesserit_*` armour set with recipes, seen on stands |
| Weapons | 2 | Gom jabbar |
| Shields | 2 | Shared shield, checked in game; no per-House look |
| Banners | 2 | Banner, emblem and cloth |
| Structures, camps | 2 | Camp in `dune_camps.js` |
| Quests | 2 | Chapter `cf_bene_gesserit` |
| World | 2 | Wallach IX can be visited (Mother School, 2026-12-24); the start world is still Kaitain |
| Vehicles, ships | 1 | No craft of their own |
| Voices, names | 2 | The Voice implemented in `dune_voix.js`, taught order by order by a Reverend Mother and used by the sisters (`dune_voix_school.js`) |

### Missing according to the lore

| # | Missing item | Lore source | Priority | Skill |
|---|---|---|---|---|
| 1 | Done: sister and Reverend Mother variants (`dune_camps.js`) | L08 | High | 3D |
| 2 | Done: Bene Gesserit armour layers | L03 | Medium | 3D |
| 3 | Done: gom jabbar (`dune_armes.js`, `dune_agony.js`) | L04 | Medium | DEV, 3D |
| 4 | Done: Wallach IX and `cf_bene_gesserit` | VISION proposal | Medium | MAP, WRI |
| 5 | Done: Missionaria Protectiva, legends sown among the Fremen and called on days later (`dune_missionaria.js`), not yet seen in game | L08 | Low | WRI |
| 6 | Done: banner | not in lore notes | Medium | 2D |

---

## 7. Spacing Guild, Mentats, CHOAM

Reference: L08 (Navigators, Heighliners; Mentats with sapho lips; CHOAM), L10 (heighliner).

### State

| Group | NPCs | Other | Evidence |
|---|---|---|---|
| Guild | 1 | Paid passages between planets; a Guild agent at each spaceport opens the travel menu (checked in game on Giedi Prime, 2026-12-22) | Guild flag done (`/dune_mat … guild`, one standard beside the spaceport agent), not tried in game yet |
| Mentats | 2 | No tree of its own since 2027-01-01 (one common skill tree); a Mentat Master by the CHOAM factor takes pupils into the school (2026-12-25); no armour | Puffish category; tested with one client |
| CHOAM | 1 | A CHOAM factor at each spaceport buys spice and crops for solaris and sells materials (purchase checked in game, 2026-12-22) | Spice prices follow the war of the Houses (2026-12-25). Prices not balanced over a long game; restock not observed |

### Missing according to the lore

| # | Missing item | Lore source | Priority | Skill |
|---|---|---|---|---|
| 1 | Done 2026-12-22: Guild agent NPC selling travel | L08; VISION open question | High | DEV, WRI |
| 2 | Done: heighliner and Navigator station (`tools/gen_block_frigates.py`); look not judged in game | L08, L10 | Medium | 3D |
| 3 | Done: Mentat Master (`dune_schools.js`) | L08 | Medium | 3D, DEV |
| 4 | First version done 2026-12-22: CHOAM trader NPC and solari economy (balance to follow) | L08; ROADMAP Phase 3 | Medium | DEV |
| 5 | CHOAM flag (Guild flag done) | not in lore notes | Low | 2D |
| 6 | Done: Suk doctor (`dune_wikipeople_suk.js`), not yet seen in game | L08 | Low | 3D |

---

## 8. Sardaukar and Saluskans

Reference: L01, L02 (Sardaukar events: disguised as Harkonnen), L03 plates 14-16, L07 Salusa Secundus, L12 (legions, outfit).

### State

| Axis | Sardaukar | Saluskans |
|---|---|---|
| NPCs | 2: pillagers re-skinned (norse archer / chief, 3 types) in 3D with loot tables; an Easy NPC Bashar at the Kaitain spaceport; Levenbrech, Bator and Bashar in the tribute raid | 1: a freed convict, a shigawire spinner and a gardener of the exiled court, in relief; their clothes are our invention; not yet seen in game |
| Armour | 2: one of three versions (book / film / game) | 0 |
| Weapons | 2: `arme_lame_sardaukar` | 0 |
| Gameplay | 1: `dune_imperium.js` tribute, paid to the Bashar or through the quests, and Sardaukar raid; reputation counts Sardaukar kills | 0 |
| World | 2: Salusa Secundus can be visited: port, parade ground, prison (2026-12-24) | 1: one shigawire workshop with its people (`salusa_workshop`), our invention, only in chunks never visited before |

### Missing according to the lore

| # | Missing item | Lore source | Priority | Skill |
|---|---|---|---|---|
| 1 | Higher ranks (Colonel Bashar, Burseg) in the camps and at court | L02; ROADMAP Phase 3 | Low | DEV, 3D |
| 2 | Other two outfit versions | L03 plates 14-16; L12 | Medium | 3D |
| 3 | Done: Sardaukar in Harkonnen livery (`dune_livery.js`), not yet seen in game | L02 | Low | DEV, WRI |
| 4 | Done: Salusa Secundus world, and the people of a shigawire workshop (`dune_salusafolk.js`), closed by default, not yet seen in game | L07 | Low | MAP, 3D |
| 5 | Decide legion count and uniform | L12 | Medium | WRI |

---

## Cross-cutting

| Topic | State | Missing | Skill |
|---|---|---|---|
| Heads and variety | 20 head variants per House, outfit and sex, chosen by UUID, raiders and soldiers included, within the style of the House banners (`tools/tetes_dune.py`, `tools/tetes_traits.py`); Synoche heads seen in game, the others checked on renders only | Check the others in game; most differences are face details and haircuts, subtle at a distance (Fremen, veiled acolytes, Harkonnen children, same-rank Sardaukar); the Synoche guard, archer and officer outfits are included | 2D |
| Dimensions | `arrakis`, `caladan`, `giedi_prime`, `kaitain`, `salusa_secundus`, `wallach_ix` with their own biomes and ports; Guild travel paid in Solari or spice. Create ships stay inside one planet (`docs/SHIPS.md`) | Quests and larger landmarks beyond the ports and the first generated structures; Wallach IX, Salusa (proposals) | MAP, DEV |
| Ships | VISION: travel by ship, Guild sells portals and safe routes; `ornithopter`, `spice_harvester`, `carryall` NBT and voxel designs exist | Aeronautics craft for quests, per-House vehicle skins, crusher (L10) | 3D, DEV |
| Skills per player | One common tree of five branches (`tools/build_common_skills.py`, it replaced the five class trees on 2027-01-01) and one tree per House; skills are per player in VISION | No jobs; four great schools by choice, with a teacher, a fee and an ability (2026-12-25) | DEV, WRI |
| Quests per House | 6 House chapters plus the faction choice "The Oath" | Per story version (book / 1984 / 2021 / 2024) is unchecked in ROADMAP |
| Translation | Quests, messages, items and guide book in 11 languages | Proofreading by native speakers | WRI |
| Items out of universe | Audit done (`docs/MOD_AUDIT.md`), TaCZ removed, illagers redrawn, Nether and End closed | Norse raiders (#27) | DEV |
| Sandworm | `mods-src/dune-worms` 1.0.0 (GeckoLib) | Tested in game: regular walk (6 s to reach rock at the time, 40 s with a wake in sight since 2026-12-25, seen in game with one player; the worm loses you there), running zigzag, drum sand, thumper. Tested with our fork (2026-12-24): four sizes, own model, hook thrown and missed, standing ride with reins, sail, ride ended between rocks, charges and tooth. A shield planted on sand as a decoy (`dune_lure.js`) was seen to draw a worm, which swallowed it (one player). Not tested: frame rate with several giants | DEV |
| Multiplayer | Two players online at the same time (2026-12-22): camps that call for reinforcements and pay every attacker, own oath and reputation, colony rights through the FTB team, shared house quests, claims, and a safe arrival (no husks within 64 blocks, 20 s of protection on respawn) | Groups of three or more players | DEV |

---

## Lore contradictions to settle

Source: `lore/connaissance/12_contradictions_et_incertitudes.md`. Each needs a decision from the team before the matching asset is finalised.

| Topic | Why it blocks | Affects |
|---|---|---|
| Harkonnen colours | Palette in L03 plates 01-07 vs sources | Armour, banner, NPC skins |
| Harkonnen emblem (griffin / ram / abstract) | Three attested emblems | Banner, structures |
| Harkonnen appearance | Book vs film | Heads, armour |
| Kindjal | Variant disagreements | Weapon relief |
| Sardaukar legions | Number and organisation | Easy NPC, quests |
| Sardaukar outfit | Three versions (book / film / game) | Armour plates 14-16 |
| Stillsuit parts | Components differ between sources | Fremen armour, mechanic |
| Weirding module | Book vs film | Weapon, Atreides/Fremen quests |
| Awakening alternative history | Story version | Quests per version |

Items flagged as written from memory (to re-verify before shipping): spitting greeting, Kull wahad, smugglers' Guild passage, spice colour. Unconfirmed items in the same file stay "unconfirmed" until sourced.

## Suggested order

1. Heads and in-game verification of the Atreides, Fremen, Corrino, Smugglers NPC and armour (Phase 6 blockers, 2D + 3D).
2. Settle the Harkonnen and Sardaukar contradictions.
3. Sietch, Arrakeen, Carthag structures: first versions generate; larger hand-built ones are welcome (mapper).
4. Corrino, Smugglers, Bene Gesserit chapters (scriptwriter) and Guild / CHOAM NPCs (dev).
5. More Caladan, Giedi Prime, Kaitain content (first structures done in #17) (mapper + dev).
