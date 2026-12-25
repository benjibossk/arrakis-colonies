---
name: dune-characters
description: Generate people of Arrakis Colonies in the approved House style - citizens, pillagers, soldiers, named NPCs, quest characters, with their relief clothes, heads, weapons and names. Use for any new or changed character, job outfit, raider or NPC.
---
# Characters

The owner approved this style ("this is the style we aim for"). Every character comes from the same generators; no hand-painted skin, no vanilla look. Rules and palettes: `docs/HOUSE_STYLE.md`. Boards first: skill `dune-reference-boards`.

## Mandatory: relief, never flat
Every NPC wears relief clothes, no exception: named NPC, merchant, guard, extra, player. No flat skin, no vanilla villager body. The name must carry `"insertion":"dune:<house>/<job>"` (or `dune:pnj/<name>`, drawn in `tools/pnj_dune.py`); without it the game shows the flat fallback. `tools/ci_checks.py` (`check_npc_relief`) blocks the merge. Compare a new NPC side by side with the ones already done: two NPCs must never share an outfit.

## Pieces
| Tool | Draws |
|---|---|
| `tools/relief_pillards.py` | engine: boxes, textures, shared materials `MAT`; the raiders |
| `tools/habitants_dune.py` | citizens: one outfit per House and job, palettes `P`, names |
| `tools/tenues_joueur.py` | player armour, cut out of the NPC outfits (called by the script above): a player set is never drawn separately; `--check`, `--preview` |
| `tools/tetes_dune.py` | heads; `NV` must equal `DunePillards.NB_TETES` in Java |
| `tools/pnj_dune.py` | named NPCs, one unique outfit each |
| `tools/tenue_guerre_fremen.py` | Fremen war dress worn off Arrakis, three variants (marker house `fremenwar`) |
| `tools/armes_dune.py` | weapons |
| `tools/apercu_relief.py` | contact sheet without the game |

Output: `mods-src/dune-pillards/src/main/resources/assets/dune_pillards/relief/*.json` and textures. Never edit them by hand, change the generator.

## Method
1. Board of the House and of the role (costume from front, back, side; headgear; weapon).
2. Two or three colours from the House palette. One strong shape per role that reads at 20 blocks: cape, collar, pack, helmet, apron.
3. Add the outfit to the generator, reusing the parts of the same House. Real volume (boxes standing off the body), not paint on the skin.
4. Heads: same cut and headgear for a given job; the 20 variants change the face (complexion, brow, eyes, nose, ears, jaw, mouth, natural mark) and the traits of `tools/tetes_traits.py` (haircuts and shades, a rare scar, the Harkonnen skull and ridge, the Fremen folds, the sisters' hair, helmet fittings and Sardaukar ranks). An outfit never draws nose, ears or brow itself: they come from the layers. No beard, crest, jewel, tattoo, nor headgear in another colour.
5. Generate, then a sheet of men and women next to the House banner:
   `python -X utf8 tools/apercu_relief.py out.png <assets/dune_pillards> <assets/minecolonies> <house>=<prefix>,... <class>=<job>,... 28`
   Named NPCs: `python tools/pnj_dune.py <assets/dune_pillards> <assets/minecolonies> --preview out.png`.
6. Look, compare, fix. Then see it in game, by day and in a dark room, holding its weapon.

## In game
- An entity gets a model through the insertion `dune:<house>/<job>` in its CustomName; `PnjRenderer.marque()` gives a default to unmarked pillagers (Harkonnen).
- Raider camps pick their House in `server_scripts/dune_pillards.js` (`PILLARDS_MAISONS`).
- Shooters must be known to `PnjRenderer.tireur()` and `Tirs.java`, else they hold a vanilla crossbow.

## Refused before
Vanilla illager bodies repainted, all Houses sharing one outfit, random coloured hats, SS-like insignia for the Harkonnen.
