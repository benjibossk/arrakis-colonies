# The right to found a colony (House Atreides)

A group does not get its first colony for free: the town must trust it, the group holds a mission together, takes
a Harkonnen cache, and buys the title. Code: `server/kubejs/server_scripts/dune_found.js`. Test:
`node tools/test_found.js`. Only House Atreides has it; **the other Houses keep the old path** (the town hall is
crafted and set down as before). Each House will get its own mission later.

## Who is asked
Only a player who **swears to House Atreides after this came in** (`dune_found_due`) and owns no colony yet.
Worlds already running, players already sworn and players of another House change in nothing. The state belongs to
the FTB team: what one member does counts for all, and the title frees every member who is online. A member who is
offline at that moment is freed as soon as they are back online.

If somebody closes the requests (lot `errands`), trust could not be earned: nobody is then asked for the right, those\nwho were get their town hall back and stay free. A lot that is only still to open changes nothing.

`errands` is a `quiet` lot: it opens at the first look after the oath, because the first stage of the chain needs it.
Waiting for its turn would have kept it shut for about 39 minutes in a new world.\n\nThe player is guided by the officer's card, by the counsellor (the stage the team is at) and by two lines of the\nquest book (`c00h/atreides_meet`, `c025/hall`).\n\n## Stages
| Stage | What the group does | What it reuses |
| --- | --- | --- |
| 1. Trust | finish 4 small requests of people of Caladan | `dune_errands.js` (lot `errands`, open) |
| 2. Offer | accept the mission from the Atreides officer on Caladan | officer NPC of the spaceport, `dvButton` |
| 3a. Supply the guard | give 16 bread and 8 cooked cod to the officer, in as many goes as wished | `dvCount`, `clear` |
| 3b. Follow the clues | speak with 3 different people of Caladan | errand speech (`errSay`) |
| 3c. Hold the gate | 120 s within 48 blocks of the capital, a Harkonnen wave every 40 s | `garde`, `errSpot`, `opsSoldiers` |
| 4. The cache | take the Harkonnen cache 150 to 200 blocks from the capital | `opsAround`, `opsCmd` |
| 5. The title | 60 solari to the officer, who hands over the town hall | `dvGive` |

3a, 3b and 3c run at the same time, so a group can split; alone, one does them one after the other. Each friend
adds one enemy to every wave and two guards to the cache. The capital is found by the name of its structure
(`caladan_keep`, else `caladan_hamlet`), never by coordinates, so it can become a town or move.

Until the title, a town hall block held by a player who is asked for it is kept back (and handed over with the
title); setting one down is refused too.

The first steps of the power ladder (`dune_ladder_engine.js`) are not repeated here: this chain only adds a gate
before the colony.

## Not settled
All the numbers above are first guesses; none has been played. The requests needed for trust depend on how many
people of Caladan offer one in a game day: to be timed in game.
