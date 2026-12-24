# dune-testplayers

Test tool, never shipped with the pack. It adds players that have no client, so that rules for several
players can be tried on one computer.

- `/testplayer add <name>` joins, `/testplayer remove <name>` leaves (the player data is kept).
- `/testplayer run <name> <command>` types a command as that player, with the player's own rights (use it instead
  of `execute as`, which checks the rights of the console).
- What they read in chat goes to the server log: `[testplayer <name>] ...`.
- They respawn by themselves and never move. They show nothing of what a real client would do: screens,
  clicks, latency and mod handshakes still need real players.

Build: `./gradlew build`, then copy `build/libs/dune-testplayers-1.0.0.jar` to the `mods` folder of a test server.
