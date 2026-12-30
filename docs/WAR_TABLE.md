# The war table

A view of the war as it is: no rule of the war changes.

**In game.** The player asks the officer or chief of their side (empty hand, not crouching) and clicks "Open the map".
Keepers: Atreides officer, Harkonnen officer, Sardaukar bashar, Fremen naib, Reverend Mother, smuggler boss.
No command to type. Lot `warmap` (wave 1), closed until its trial.

**What it shows.** The eight lands of Arrakis and the home worlds, coloured, patterned and bannered by the House that
holds them. For a land: holder, since when (if known), spice a day, garrison, the running operation, and buttons that
open the cards that already exist. What changed since the last visit, and the active front.

**What it hides.** Sisters inside the Houses, reserves, dice, the leaders' plans, other Houses' orders.

**Files.** Rules `server_scripts/dune_warmap_engine.js`, game `server_scripts/dune_warmap.js`, screen
`mods-src/dune-ui` (`WarMap`, `WarMapClient`, `WarMapScreen`, `WarMapView`). Needs dune-ui 1.1.0 on both sides;
a player with an older jar gets the same news in words.

**Tools.** `node tools/test_warmap.js`; `python tools/warmap_text.py` (texts, 11 languages);
`python tools/warmap_render.py <folder>` renders the screen outside the game (same view code, Java fonts for CJK).

The map shapes are a drawing of how the lands lie, not a survey of the world.
