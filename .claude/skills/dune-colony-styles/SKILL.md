---
name: dune-colony-styles
description: Generate or fix a MineColonies building style (51 huts, 5 levels, 255 blueprints) for a House and a planet in Arrakis Colonies. Use for any colony building, new House style, new level design, category icon, or a hut that looks wrong or cannot be built.
---
# Colony styles

Eight styles exist, each a House on a planet: `atreides_arrakis`, `atreides_caladan`, `atreides_muaddib`, `bene_gesserit_wallach`, `corrino_kaitain`, `fremen_sietch`, `harkonnen_giedi_prime`, `smugglers_canyon`. File format, hut list and engine limits: [SPEC.md](SPEC.md). Boards first: skill `dune-reference-boards`, notes in `docs/COLONY_REFERENCES.md`.

## Files
- `tools/colony_huts.py`: `Town`, the rooms, kits, yards and hut table. `r_*` methods draw the families: home, works, store, farm, civic, mind, war.
- `tools/colony_styles.py`: base plan, checks, the Arrakeen and Muad'Dib styles.
- `tools/colony_house_<house>.py`: one file per House, `STYLES = (Class,)`. Subclass and override. If a shared file must change, `atreides_arrakis` must come out byte-identical.
- Output copied to `mods-src/dune-pillards/src/main/resources/blueprints/dune_pillards/<style>/`.

## Design rules (from the owner)
1. Per House and per planet, after the films.
2. The film is the final form: level 5 is the building seen on screen. Levels 1 to 4 lead there, and each has its own silhouette, not the same box one block higher.
3. Huts differ from each other; town hall, barracks, guard tower, tavern, university and mystical site are the landmarks.
4. Never another style recoloured: own masses, roof, door, tower, windows, yard, light, interior.
5. Materials a survival player can get on the planet of that House. No gold, diamond, netherite or beacon blocks.
6. After the oath a player builds only in the style of their House. Neutral roads, walls and decorations stay allowed.

Refused before: bladed roofs on four slopes (pagoda), finned spires (gothic ruin), levels too alike, one flat colour without shadow lines.

## Loop
1. `python -X utf8 tools/colony_styles.py <out> <style>` must end with `255 files 0 errors`.
2. Sheet, one row per hut and one column per level (angle 90 = street front, 0 = back):
   `DUNE_CLIENT_DIR=<client> DUNE_MODS=<server> python -X utf8 tools/blueprint_sheet.py <out> <style> sheet.png 90 fundamentals/townhall military/barracks`
3. Compare with the board, list the gaps, fix. Three rounds minimum, all 51 huts looked at.
4. `tools/blueprint_count.py`: materials per level; look for something no one can get.
5. In game: pick the style in the build tool, place one hut, let a builder finish a level.

For several Houses at once: one agent and one worktree per House, no game started by them.

## Seat of the chief
Each style has one hall in three sizes where the chief of a village sits, with a clear duel floor of 13 x 13: `tools/colony_seats.py` (masses, rooms, checks) and one `tools/seat_*.py` per House.
`python -X utf8 tools/colony_seats.py <blueprints folder> server/kubejs/data/dune/structure <style>` writes the plans and the world structures; `- - --points` prints the places of the chief, the guards and the folk.
