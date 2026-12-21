# Pitfalls

English summary: real traps met while building the pack. Items marked [TO VERIFY] come from the author's hand-over notes and could not be re-confirmed in code.

## Confirmed in the code

- **`EntityEvents.spawned` does not fire for MineColonies raiders.** `server/kubejs/server_scripts/dune_pillards.js` therefore sweeps the entities once per second (`ServerEvents.tick`). Do not rely on a spawn event.
- **The sweep script only reacts about 11 s after `/reload`** [author's note, delay not rechecked]: wait before concluding that a fix does not work.
- **`structurize paste` forgets the blueprint's extension** in the path: `/dune_hutte <x y z>` puts it back.
- **KubeJS's Rhino does not always have the APIs you expect**: `dune_colonies.js` goes through `Java.loadClass('com.minecolonies.api.colony.IColonyManager')`. Wrap calls in `try/catch` and print the error (see `duneArmer`).
- **JSON item models** only accept elements between -16 and 32 and rotations in steps of 22.5 degrees on a single axis.
- **Reliefs target a `HumanoidModel`.** Villagers and illagers do not have one: the bones must be found another way (see `PnjRenderer.java`).
- **Vanilla armour is drawn on top of the outfits** (visitors' gold boots): hiding it is the job of `CoucheArmure.java`; if it reappears, check that layer.
- **Python scripts**: run with `-I` (no module loading from the current folder) and `-X utf8` (Windows).

## Author's data [TO VERIFY]

- Long scripts on Windows: write the file with an editor rather than with a heredoc of several hundred lines (command length limit).
- Pasting buildings: `y = G + anchor_y - gl` (anchors in `tools/style_sol.json`). Do not rerun the pasting step on a village already placed, it would overwrite the buildings.
- Downloaded archives: always in a new, dedicated folder.
- After changing a KubeJS item or startup script, client and server must carry the same startup scripts, then be restarted.
- `kubejs/server_scripts` in the `pack/` folder may be older than the server's: resync before `packwiz refresh`.
- Known log errors unrelated to our changes [TO VERIFY]: `createdeco:placard` recipe, `copycats:copycat_catwalk` tag, `railways track_twilightforest`, `sandworm_mod:sonic_boom` shader.
- Not verified in game: combat against the colony, colonists' work, spice eruption, reputation, server load.

## Hygiene

- Do not open more servers or clients than necessary; stop the ones you started, by PID, after checking the command line.
- Mods that forbid third-party downloads must be fetched by hand: never add them to the repository.
