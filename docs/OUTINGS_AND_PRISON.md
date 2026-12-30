# Outings and the cells of Carthag

Two ideas from the players' complaints list (fiches 7 and 10). Both are **closed by default** and **not yet tried in game**.

## Outings (`/dune_sortie on`)
The smugglers' crew chief at the spaceport of Arrakis offers three outings, one per danger level (spice patch, survey beacons, salvage), each with one or two conditions (loaded sand, nervous worm, spice fog, double field). Do the job, then get under the carryall before it leaves.

- The draw changes after an outing is gone on, not every day. Several crews can be out at once; no ground of the spice run and no block is touched.
- Pay per member: 30 / 50 / 80 solari by danger, +10 per extra condition, double field x1.5. Failure pays a quarter of the share of work done. Pay falls within a game day (1, 1/2, 1/4).
- Needs are scaled to the members present; nothing drops while someone is away.
- Operator: `on`, `off` (calls running outings off), `test` (short outings), `reset`.
- Rules `dune_sortie_engine.js`, game `dune_sortie.js`, test `node tools/test_sortie.js`, texts `tools/sorties_text.py`. Key `srt_on`.

## Prisoner, not dead (`/dune_prisoner on`)
A blow of the Harkonnen or the Sardaukar that would kill is held back for 20 seconds: **[Surrender]** or **[Die and respawn]**. No answer is the normal death, with the same damage source.

- Surrender: a small cell block built 115 blocks from the start of Carthag, a jailer, a Fremen prisoner next door. The inventory is never read or written. Game mode is adventure while held, then given back.
- Way out alone: speak with the Fremen, crouch at the cracked stone, stand while the jailer is at the bars. About 5 minutes if careful; the guards throw you out after 10.
- Friends: speak to the jailer from outside; beat the guards (2 per rescuer, 8 at most). If they leave for 30 s the guards go back in.
- Leaving the server, a restart or closing the idea frees the prisoner.
- Not offered inside scenes with their own fall (piercer case, Heighliner, flight, arena, duel, land operations), with a totem in hand, in creative, or for other attackers.
- Operator: `on`, `off` (frees everyone, takes the walls down, the floor stays), `test` (a tenth of the digging, 2 minutes at most), `status`.
- Rules `dune_prisoner_engine.js`, game `dune_prisoner.js`, test `node tools/test_prisoner.js`, texts `tools/prisoner_text.py`. Key `pri_on`.

Known limits: someone who leaves during the 20 seconds comes back alive; the spot outside Carthag is not checked for water or cliffs; the block is rebuilt on each first imprisonment.
