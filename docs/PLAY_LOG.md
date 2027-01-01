# The play log

One readable text file per game session, to understand what broke and how the session went without reading all of
`latest.log`.

## Where it is

`logs/arrakis/session-YYYYMMDD-HHMMSS.log`, in the game folder (on a server, the server folder). The ten newest are
kept and a file never grows beyond about 400 KB. On a dedicated server the story of the session is in the server's file;
each player's own file holds the errors of their client.

It is written from the start of the game, and again every few seconds when something happens, so a crash loses almost
nothing.

## What it does not contain

No player name (players are "player 1", "player 2"), no IP address, no identifier, no personal folder, no token, no
chat. Positions in the world are written. Nothing is sent anywhere: the file stays on your computer until you attach it
to a report yourself. The cleaning is automatic: read the file before you post it in public.

## How to read it

From top to bottom:

1. `Status`: `RUNNING` (still open, or the game was killed), `stopped cleanly`, `stopped while the world was still
   running` or `CRASHED`.
2. `Last event`, then what is known about the previous session if it ended badly, with its crash report.
3. `Game`, the scripts at the start of the world, the lots.
4. `Problems of the pack`: each kind once, with its number, the first and last time, a few stack lines and the events
   just before the first time.
5. `Errors of the game and of other mods`.
6. `Timeline`: joins, deaths, travels, Houses, operations, quests, ages, lots, a slow server.

In one page, for one or several files:

    python tools/read_play_log.py path/to/logs/arrakis

## For developers

The writer is in `mods-src/dune-pillards/src/main/java/fr/dune/pillards/journal/`. Operations, steps, lots and ages are
read from the saved state of the scripts (`server/kubejs/server_scripts/dune_playlog.js` hands it over every ten
seconds): a new front needs no call, as long as its document `dune_<name>` keeps its operation in `run`, `op`, `battle`
or `siege`. What leaves no such trace (the rally, the storyteller, the intrigue cards, the banner carried into the field, what a land given up pays back, the wait in the hold) is told with
`playNote(server, 'rally|village|spice')`: lowercase words and `|`, 40 characters at most; the log then says
`notes done: rally village spice`. Test: `node tools/test_play_log.js`.
