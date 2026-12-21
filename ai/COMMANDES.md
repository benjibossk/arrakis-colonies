# Commands

English summary: in-game admin commands (permission level 2) defined in `server/kubejs/server_scripts/dune_colonies.js`; RCON through `tools/rcon.py` with the password read from the `DUNE_RCON_PASSWORD` environment variable; commands to build, run server and client. Adapt the example paths.

## In-game commands (operator, level 2)

Defined in `server/kubejs/server_scripts/dune_colonies.js`. `<x y z>` = a position in the colony; `<house>` = `harkonnen`, `atreides`, `fremen`, `corrino`, `contrebande` (values of `DUNE_DRAPEAUX`: [TO VERIFY] if the list differs).

| Command | Effect |
| --- | --- |
| `/dune_drapeau <x y z> <house>` | places the House's flag on the colony |
| `/dune_mat <x y z> <mat\|fanion\|etendard> <house> <angle>` | plants a pole, a pennant or a standard |
| `/dune_reprend <x y z>` | picks up an existing flag at this position (failure: "Aucun drapeau ici", i.e. "No flag here", a message string in the code) |
| `/dune_armer <x y z> <house>` | feeds the guards and gives the House's blade to those who have none |
| `/dune_tenue <x y z> <house>` | outfits, names and flag of the House for the whole colony |
| `/dune_hutte <x y z>` | repairs the extension forgotten by `structurize paste` |

A test raid, one at a time, player already nearby, wait about 12 s:
`execute in dune:arrakis run minecolonies colony raid 1 now barbarian_raid false 8 <x> <y> <z>` (or `norsemen_raid`).

## RCON

Enable RCON in `server.properties` with **your own** password, kept out of the repository. Never put it in a versioned file.

```
export DUNE_RCON_PASSWORD='...'      # bash; in PowerShell: $env:DUNE_RCON_PASSWORD='...'
cd tools; PYTHONPATH=. python -X utf8 rcon.py "list" "save-all flush"
```

`rcon.py` uses the `mcrcon` library and must read `DUNE_RCON_PASSWORD` [TO VERIFY: the source copy of `rcon.py` still hard-coded a password; check that the public version really reads the variable, and that `save_vehicles.py` does too]. Clean shutdown: `save-all flush` then `stop`.

## Building the client mod

```
cd mods-src/dune-pillards
export JAVA_HOME=<path to the JDK 21>
./gradlew build --console=plain 2>&1 | grep -E "error|BUILD"
```

Output: `build/libs/dune-pillards-1.0.0.jar` [TO VERIFY: version number]. Stop the client before copying the jar into its `mods/` folder.

## Regenerating the assets

```
python -I -X utf8 tools/relief_pillards.py <assets/dune_pillards> [other folder]
python -I -X utf8 tools/armes_dune.py <assets/dune_pillards> <kubejs client> <kubejs server>
python -I -X utf8 tools/habitants_dune.py <original citizen textures> <assets/dune_pillards> <assets/minecolonies> [citizennames folder]
```

The original texture folder (`citizen/default`) comes from your own MineColonies installation; do not commit it.

## Running the server

First check that port 25565 is free. In `server/`, in the background, output to a log:

```
java @user_jvm_args.txt @libraries/net/neoforged/neoforge/21.1.268/win_args.txt nogui > srv.log 2>&1
```

(on Linux, replace `win_args.txt` with `unix_args.txt`). Note the PID so you can stop it.

## Running the client

`tools/client_launch.py` is an offline launcher: it downloads missing libraries and assets, then starts NeoForge. It contains the author's local paths at the top of the file (`G`, `JAVA`): adapt them [TO VERIFY: made configurable in the public version]. Example:

```
cd tools; QP=127.0.0.1:25565 python -X utf8 client_launch.py <username>
```

Allow 45 to 60 s to join. For normal use, prefer a regular launcher with the packwiz pack (README).
