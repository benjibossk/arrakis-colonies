# House character style (reference)

This is the approved look for every character of the pack. New characters, jobs and
Houses start from these tools and are compared with these images before a merge.

![Smugglers, Corrino, Atreides](style/houses_1.jpg)
![Bene Gesserit, Harkonnen, Fremen](style/houses_2.jpg)

The House banners are the first reference: `docs/curseforge/img/house_{at,co,ct,fr,hk,bg}.jpg`.

## Rules

- **Mandatory: every NPC wears relief clothes.** No flat skin, no vanilla villager, whether it is a named NPC, a
  merchant, a guard or an extra. Its name carries the marker `"insertion":"dune:<house>/<job>"` (`dune:pnj/<name>` for
  a named NPC, drawn in `tools/pnj_dune.py`). `tools/ci_checks.py` refuses a preset or a summoned villager without one.
- Same body build for everyone: layered boxes over a plain skin, few colours, no fine detail.
- Two or three colours per House, taken from the palette `P` in `tools/habitants_dune.py`.
- One outfit, one haircut and one headgear per job. The job must be readable from afar.
- 20 heads per outfit and sex, chosen by the entity UUID, raiders included. Two people of one House differ by the face itself: complexion, brow, eyes, nose, ears, jaw, mouth, then a natural mark (scar, burn, wrinkles, moles, stubble). Hair keeps natural shades.
- Harkonnen stay bald and pale: the skull and the bony ridge vary instead of hair. Fremen keep turban, veil and blue eyes: the folds and the cloth colours of the House vary.
- Closed helmets keep their shape: only wear and small fittings vary (claw marks, replaced plate, field sign, side plate, radio, dust, one dead lens, crown stripes, neck pieces), in the colours of the uniform. Sardaukar ranks read from a few blocks: plain helmet (soldier), scope and aerial (marksman), gold crest (Bashar).
- No beards, mohawks, jewels, tattoos or headgear in a colour outside the House palette.
- Harkonnen are bald and pale. Fremen keep the turban and blue eyes. Bene Gesserit are
  veiled (sisters) or wear the gold-trimmed hood (Reverend Mother). Guards wear closed helmets.
  One exception: the Fremen war dress, worn off Arrakis only, has a round helmet (`docs/FREMEN_WAR.md`).

## Tools

| File | Role |
| --- | --- |
| `tools/relief_pillards.py` | Box and texture engine, shared materials (`MAT`) |
| `tools/habitants_dune.py` | House palettes, clothes and bodies per job |
| `tools/tenues_joueur.py` | Player armour cut out of the NPC outfits, called by `habitants_dune.py`; `--check`, `--preview` |
| `tools/tenue_distille.py` | Bare stillsuit of the player (`dunemm:stillsuit_*`), with its own preview boards |
| `tools/tenue_jubba.py` | Jubba, the cloak over the stillsuit (`dune:jubba`, `dune:jubba_linen`): one drawing for the player and for the `sand_watcher` NPC, plus the icons |
| `tools/tetes_dune.py` | Heads: cuts, headgear, variants (`NV` must equal `DunePillards.NB_TETES`). Writes the layers and `relief/_tetes.json` (outfit -> set of heads -> sex -> layers), read by `CouchesTete.java` |
| `tools/pnj_dune.py` | Named NPCs (CHOAM factor, Guild agent, officers...): one unique outfit each, own palettes |
| `tools/synoche_dune.py` | Army of Enfeil (House Synoche): foot soldier, marksman, officer, tower guard. Not summoned yet, see `docs/ENFEIL.md` |
| `tools/apercu_relief.py` | Contact sheet without starting the game |

Do not edit the generated files in `relief/` by hand: change the generator and run it again.

A named NPC gets a House look with an `insertion` in its `CustomName`, for example
`"insertion":"dune:benegesserit/noble"`. Never rely on the translated name.

## Player outfit = NPC outfit

An outfit modelled in volume for an NPC is also the armour of the player, with no difference. There is no flat player version and no second drawing.

| `dune:` set | NPC | Relief |
|---|---|---|
| `atreides` | House guard | `at_garde` |
| `harkonnen` | House guard | `hk_garde` |
| `corrino` | Sardaukar | `co_garde` |
| `<house>_recruit`, `_trooper`, `_elite`, `_champion` (Atreides, Harkonnen, Corrino, Fremen, smugglers, Bene Gesserit) | House tiers 1, 2, 4, 5 (see below) | `at_*` / `hk_*` in `tools/paliers_dune.py`; `co_*`, `fr_*`, `ct_*`, `bg_*` in `tools/paliers_autres.py` |
| `kaitain` | Imperial court guard (Kaitain) | `co_kaitain`, `tools/sardaukar_tenues.py` |
| `salusa` | Sardaukar in sealed suit (Salusa Secundus) | `co_salusa`, `tools/sardaukar_tenues.py` |
| `fremen` | Fedaykin guard | `fr_garde` |
| `fremen_war` | Fighter | `fw_garde` |
| `smugglers` | Smuggler guard | `ct_garde` |
| `bene_gesserit` | Reverend Mother | `bg_noble` |
| `fishspeaker`, `fishcommander`, `facedancer`, `tleilaxu`, `matre`, `matretrooper`, `rakispriest`, `tegveteran` | Troop of the late eras with the same name | `er_<name>`, `tools/errants_dune.py` |
| `nursery`, `signaller`, `skywatcher`, `weigher` | Person of our own with the same name (seedling keeper, flag signaller, sky watcher, load weigher) | `er_<name>`, `tools/late_faces_dune.py` |
| `ringer`, `copyist`, `drummer`, `cistern`, `usher` | Person of our own with the same name (bell caller, scroll copyist, step drummer, cistern warden, petition usher) | `er_<name>`, `tools/envoys_dune.py` |
| `dunemm:stillsuit` | none yet | `tools/tenue_distille.py` |
| `dune:jubba`, `dune:jubba_linen` | `sand_watcher` (wears it over the stillsuit, hood up) | `tools/tenue_jubba.py`, called by `tools/pnj_dune.py` |

- To change the look of a player set, change the NPC in `tools/habitants_dune.py` and regenerate: it calls `tools/tenues_joueur.py`, which writes `relief/tenue_<faction>.json` and its textures. Never edit these files by hand.
- The outfit is cut into helmet (head), chestplate (body and arms), leggings (belt, skirts, legs) and boots. Each piece must stand alone: `python tools/tenues_joueur.py --check <assets/dune_pillards>` fails if a part floats.
- The skin, nose, ears and eyes of the NPC are left out. The clothes painted on its skin become a thin shell. Slim arms have their own widths in the file.
- `TenueJoueur.java` draws the pieces on players, armour stands and every humanoid that has an armour layer. An NPC that already wears a House outfit does not show them.
- The bare stillsuit (`dunemm:stillsuit_*`) follows the same path without an NPC: `tools/tenue_distille.py` draws it with the shared engine, `tools/tenues_joueur.py` cuts it. It is the close-fitting suit alone: muted olive-khaki ribbed pads, nose tube, filter mask worn low, hood rolled on the nape, heel pumps. Bare head and no robe keep it apart from `fremen` (sand robe, turban) and `fremen_war` (helmet, pack, pale tubes). `tools/armures_dune.py` writes its four icons over those of dunemm.
- The late era sets are costumes: leather level, no recipe. A caravan sells each of them once its mission is won (`ERA_OUTFITS` in `dune_factions.js`). The bare-headed ones have a hood (Face Dancer) or a collar (Honored Matre) as head piece.
- `kaitain` and `salusa` are costumes: leather level, no recipe, not sold. Ivory (`corrino`) stays the Sardaukar combat dress. The Sardaukar guards wear the court dress on Kaitain and the sealed suit on Salusa (`dune_camps.js`, `dune_salusa.js`).
- **House armour tiers** (`tools/paliers_dune.py`; drawings of the last four Houses in `tools/paliers_autres.py`). Five sets per House, read by the silhouette first: `recruit` (cloth, light straps, bare shoulders), `trooper` (padded jacket, small shoulders), the existing guard outfit = tier 3 (id and look unchanged), `elite` (heavy plate, very wide shoulders, no cape), `champion` (finest of the House, cape, high collar). Same palette as the guard. Guards wear them through the jobs `recruitguard`, `trooperguard`, `eliteguard`, `championguard` of `_regles.json`. Only the tiers are written by `paliers_dune.py <assets/dune_pillards> <assets/minecolonies>`.
  - Atreides: 1 = exhibited House uniform and soldiers' caps (Part One); 2 = padded combat suit of Christensen's Duncan Idaho concept; 4 = Christensen's Atreides soldier concept and the stills of the armour on the wall; 5 = helmet, collar and hawk banner of the army on Caladan (still, Part One), cape and tabard derived from the House banner.
  - Harkonnen: 1 = Christensen's hooded variant and the exhibited black suit (attribution not confirmed); 2 = troops in the orange desert (still, Part Two); 4 = Feyd / Rabban type armour (set photo, Part Two), helmet crest from concept art; 5 = armoured Baron concept (Marantz), hard wing cases derived from the "insect carapace" idea of the costume designers.
  - Corrino: 1, 2, 4 = Christensen's Sardaukar concept (Part One): off-white suit, red finger marks, soft tall collar, ribbed black mask, crossed hip belts, suspensor pack; 5 = Sardaukar Bator of the games (gold human mask, black plume, cape lined with red). Derived: the liner of 1, the crest and stacked shoulders of 4, the purple outside of the cape.
  - Fremen: always over the stillsuit. 1 = head wrap, short tunic and leather apron (Part Two); 2 = peaked cap with ear flaps, veil, fremkit (Part Two, Christensen); 4 = Fedaykin segmented mask, ribbed plates and chain of discs (game); 5 = naib: knotted keffiyeh, jubba and crysknife (wiki), dark cloak (films). No helmet with pale tubes: that is `fremen_war`.
  - Smugglers: the films show almost no smuggler soldier, so most of it comes from Dune: Awakening. 1 = worker with a faded red shawl; 2 = gas mask under a hood, quilted jacket; 4 = blue and steel helmet, red goggles, white breast with a red mark; 5 = bronze mask and ragged cape. Derived: collar, hide mantle and crossed belts of 5.
  - Bene Gesserit: 1 = acolyte, cream wrap over a blue grey dress (Prophecy); 2 = sister, hard hood lined with gold, striped obi (exhibited costumes, Prophecy); 4 = helmet hood with a fan collar (game), plate armour derived; 5 = Reverend Mother, tall flared headdress and net veil (film costume, Christensen), train and skirt ornaments derived.
- The convict, the spinner and the gardener of Salusa Secundus (`tools/salusa_dune.py`) are characters, not costumes. The books do not describe such clothes: they are our invention.
- A MineColonies colony wears the outfit of its owner's House by itself (`dune_colony_dress.js`), smuggler clothes before the oath. The armour a guard asks for still protects, the outfit hides it. `/dune_tenue` has the last word. Never put a vanilla weapon in the hand of a summoned soldier: `tools/test_colony_dress.js` refuses it.
- A new wearable set needs an entry in `REFS` and in the `PIECE` pattern of `TenueJoueur.java`.

## Hearts, bars and minimap
`python tools/hud_assets.py` draws the whole HUD: hotbar, hearts, food, armour, air, experience and mount bars, the thirst and temperature sheet of Legendary Survival Overhaul, the AppleSkin outlines, the JourneyMap theme and player arrow. Colours are those of `Theme.java` in `mods-src/dune-ui`. Change the script, never the PNG files.

- No House variant: a player's House is not always known to the client, so the HUD stays sandstone and bronze for everyone.
- Each gauge has its own shape: heart, drop, drumstick, breastplate, bubble, plate for the temperature.
- The JourneyMap theme is in `pack/journeymap/icon/theme/flat` to reuse the toolbar icons that JourneyMap installs there. `default.theme.config` only sets the default: a theme already saved by a player wins.
- When Legendary Survival Overhaul or AppleSkin is updated, check that the cells of their sheets have not moved.

- Fremen cloth is drawn by `tools/drape_fremen.py` for NPCs, named characters and the player alike: a thick asymmetric scarf with its end on the chest, the hood thrown back on the nape and, on some jobs, a shoulder drape that runs into the cape. One tint per job, never the cream of the turban. A job that already has a back panel keeps it (no second cape). Its boxes carry `drape`, and `TenueJoueur.java` skips them on a player wearing a jubba.

## Slow launcher: the Fremen rocket launcher
`dune:slow_launcher` and `dune:slow_charge` are drawn after the shoulder launcher of Dune: Part Two (`tools/gen_breakers_assets.py`). References are film frames, kept outside the repository. The launcher behaviour (a slow rocket) is our rule from the shield lore, not the film's.

- Seen on the frames, rear to front: two-pronged open tail, long flat-sided tube, raised collar, short neck, boxed head with a chamfered end. A dark ribbed window in the side, an optic on the head, a sighting screen, a box under the tube, two grips.
- The rocket is long, square in section, grooved, with a bevelled point, dark blue-grey.
- Matte grey-olive metal. No bronze bands, no glowing parts, no round bazooka tube, not the launcher of the Emperor video game.
- Recognisable by the forked tail, the long flat tube and the boxed head. It rests on the right shoulder; a model cannot raise the arm.

## Check before a merge

1. Contact sheet with `apercu_relief.py`, men and women, next to the House banner.
2. In game: at least one row per House, several characters per job.
