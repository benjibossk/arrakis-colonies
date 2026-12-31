# Small requests and titles

Lot `errands` (open, `oath: 1`); lot `titles` (open, `oath: 1`, needs `errands`). Code: `dune_errands_engine.js`, `dune_errands.js`,
`dune_titles_engine.js`, `dune_titles.js`. Test: `node tools/test_errands.js`. Guide: the last two pages of `equipe.json`, `python tools/titles_guide.py`.

## Small requests
About one ordinary inhabitant in four has something to ask on a given game day (orange mark). Click, read, accept
or refuse in the dialogue window. No command for the player.

35 requests in 5 families: fetch 9, find 6 (object or person), escort 6, carry a word 7, small band 7.
Who asks: Fremen, peopled villages, Caladan fishers, Giedi Prime workers, the water seller and the smugglers'
contact of the towns. An enemy House is asked nothing; two requests are for sworn players only.

Three held at once. Nothing expires or decreases, giving up costs nothing, a request whose giver or target is gone
closes by itself. Teammates can help; the reward goes to the holder. A new inhabitant offers on a new game day
(20 minutes of play, sleeping does not shorten it).

## Pay
| | Per request | Cap per game day | Best case per hour |
| --- | --- | --- | --- |
| Solari | 6 to 18 | 40 (and 4 paid requests) | 120 |
| Reputation | 1 or 2 | 2 | 6 |

A request takes about 3 to 10 minutes (estimate, not timed in game), so a usual hour is below the cap.
Compare: the missions pay about 140 to 160 solari each, solo, for about 30 minutes (about 300 per hour);
[BALANCE.md](BALANCE.md) gives 100 to 151 solari per hour without selling spice for the quest line, 2 or 3
contracts per hour at +3 reputation each, and trade under 400 per hour. Spice targets of section 2.2 of
[GAMEPLAY_DESIGN.md](GAMEPLAY_DESIGN.md) are untouched: no request gives spice. The cap of 40 does not depend on
the number of requests done, so it cannot be farmed. Every third request done adds a useful item.

## Titles
Twelve names, no bonus: requests done (5, 25), missions (1, 3), duels (1, 8), worms ridden (1, 8, once a game day),
first and aim of the war, a siege held, the last chapter. Chosen at the Guild agent (a button under their words) or at
the colony counsellor (page "yourself"), within 8 blocks of them, once a title is earned.
Others read it next to the name through a vanilla scoreboard team suffix; a player already in another scoreboard
team keeps that team and the title is not shown. Some inhabitants greet the bearer by it.
Deeds are recorded even while the lot `titles` is closed (duels, missions, worms, sieges); a mission counts for the team
members who are online when it ends.

## Operator
`/dune_errands open | close | status | reset <player>`, `/dune_titles open | close | status`, or the lots register.
