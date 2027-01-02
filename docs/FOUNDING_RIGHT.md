# The right to found a colony

No group gets its first colony for free: people must trust it, it carries out one mission of its House, and it buys
the title. The start (4 small requests), the end (60 solari, town hall, build tool) and the rules of teams are the
same for the six Houses; the mission is not.

| File | What it holds |
| --- | --- |
| `dune_found.js` | the shared part, and the mission of House Atreides |
| `dune_found_houses.js` | the missions of the five other Houses, one object each in `FND_MISSIONS` |
| `tools/test_found.js`, `tools/test_found_houses.js` | every chain played from oath to hall, alone and with five; broken rules that must be seen |
| `tools/found_guide.py` | the entry "The right to found" of the guide |

A House without an entry in `FND_MISSIONS` keeps the old path: its town hall is crafted and set down freely. Taking
an entry out gives that path back.

## Who is asked
Only a player who **swears after the mission of their House came in** (`dune_found_due`) and owns no colony yet.
Worlds already running and players already sworn change in nothing. A team with friends of several Houses has one state
a House, and the title won by one House counts for the whole team. The state belongs to the FTB team: what one member does counts for all, and the title frees every member who is online. A member who is
offline at that moment is freed as soon as they are back online.

If somebody closes the requests (lot `errands`), trust could not be earned: nobody is then asked for the right, those
who were get their town hall back and stay free. A lot that is only still to open changes nothing.

`errands` is a `quiet` lot: it opens at the first look after the oath, because the first stage of the chain needs it.
Waiting for its turn would have kept it shut for about 39 minutes in a new world.

The player is guided by the officer's card, by the counsellor (the stage the team is at) and by two lines of the
quest book (`c00h/atreides_meet`, `c025/hall`).

## The five other missions
Everything starts from the keeper of the right, in the open around that place, never at written coordinates.
Distances are in blocks.

| House | Keeper, people who ask | Mission |
| --- | --- | --- |
| Harkonnen | officer, workers of the port of Giedi Prime | **Output.** Three shifts have stopped, 70 to 120 away. Each is fed (8 bread) or broken (fight). Then the ringleader, 190 to 240 away. |
| Fremen | water-master, a camp near the landing site on Arrakis | **Water.** Three wells, 80 to 140 away, drawn from while sneaking; 10 measures at most are carried, and the sun drinks one every 12 s (24 s at night). Bring 18. A patrol comes once to each well. Then a stolen cistern. |
| Corrino | Bashar, courtiers of the port of Kaitain | **The ordeal.** Five banners, 75 to 100 apart, against time (each failure gives 10 s more). Then a ring: three duels and the captain; leaving the ring starts the duels again. |
| Bene Gesserit | Reverend Mother, acolytes of the port of Wallach IX | **The lie.** Four sisters, 45 to 80 away, each say where they were; one contradicts the others. Name her before the Reverend Mother; a wrong name means new testimonies. Then listen to a Harkonnen meeting for 20 s, sneaking. Seen: a fight instead. |
| Smugglers | boss, dockers of the port of Arrakis | **Behind their backs.** Three crates, 80 to 130 away, each between two Sardaukar who turn. Seen: a fight. A crate slows its bearer down to the boss. Then the register of the customs post, 190 to 240 away. |

Every place is marked by blocks that are taken away afterwards, and the action bar gives distance and coordinates.
No ground is levelled. Where no fair ground is found the place moves, and after a few tries the step is given.
The enemies of a mission carry the tag `dune_fnd_foe`: no bounty, no change of reputation. Their number follows the
players who are there.

While trust is still to earn, each person who asks for the keeper always has a request, and none of them asks for a
bucket of water. Fremen and smugglers have no daily duty at their start, so their people keep asking until the title.

## Stages of House Atreides
| Stage | What the group does | What it reuses |
| --- | --- | --- |
| 1. Trust | finish 4 small requests of people of Caladan | `dune_errands.js` (lot `errands`, open) |
| 2. Offer | accept the mission from the Atreides officer on Caladan | officer NPC of the spaceport, `dvButton` |
| 3a. Supply the guard | give 16 bread and 8 cooked cod to the officer, in as many goes as wished | `dvCount`, `clear` |
| 3b. Follow the clues | speak with 3 different people of Caladan | errand speech (`errSay`) |
| 3c. Hold the gate | 120 s within 56 blocks of the middle of the castle, a Harkonnen wave every 40 s | `garde`, `errSpot`, `opsSoldiers` |
| 4. The cache | take the Harkonnen cache 190 to 240 blocks from the middle of the castle, out of the town | `opsCmd` |
| 5. The title | 60 solari to the officer, who hands over the town hall and the build tool | `dvGive` |

3a, 3b and 3c run at the same time, so a group can split; alone, one does them one after the other. Each friend
adds one enemy to every wave and two guards to the cache. The capital is found by the name of its structure
(`caladan_keep`, else `caladan_hamlet`), never by coordinates, so it can become a town or move.

Until the title, a town hall block held by a player who is asked for it is kept back (and handed over with the
title); setting one down is refused too. The build tool (`structurize:sceptergold`) is given once with it, and not to
who has one already.

The cache is marked when the team first comes: a barrel on black stone, a post with the Harkonnen banner and a
signal fire (put out once taken). Leaves and bushes are cleared around it, and its guards stand 4 to 11 blocks away.

## The 60 solari
The same price for every House, and no new income. A sure one exists before the title: the daily duties of the Atreides officer (`dune_homeworld.js`), 10 solari
each, 3 a day. The 4 requests of trust pay 34 solari at least, so 3 duties on the same day make 64. Duties alone:
6 duties, 2 game days. The Arrakis passage costs 30.

The first steps of the power ladder (`dune_ladder_engine.js`) are not repeated here: this chain only adds a gate
before the colony.

## The port
Four fishers stay on the quay, south of the counter (`fndFolk`, called by `dvStaff`): they give requests and
clues at the port. While the card asks for trust, each of them has a request (even after the day's paid ones); then
the usual draw applies. They do not move, cannot be hurt, are set again only if missing, and also sell bread and string.
The Atreides starting kit holds a stone pickaxe, a stone axe, a fishing rod and 6 logs.

## Never stuck
- Gate: when no wave can be sent (up a tower, underground) the player is told to come down; after a minute the
  wave comes to the ground south of the walls. Once the time is held, soldiers still standing are brought to the
  player after 20 and 40 seconds and run away after 60.
- Cache: no ground for its guards for 10 seconds: another place, twice, then one near the port counter, then the
  cache is simply theirs. Each move is said.

## Teams and titles
- Forming, joining or leaving a team keeps the work: the two states are merged, the most advanced of each wins.
- The title is kept for good by those who were of the team when it was bought. A later comer may found while of the
  team, and keeps the right only by founding.
- A colony founded without the title, on a town hall somebody else set down, is given up while just born (no
  citizen, one building); the block stays. A living colony is left alone and its owner counts as a holder. A colony
  founded by the operator command `/dune_colonie` frees its player first, so it is never given up.
- Leaving for Arrakis without the title gives a warning, never a refusal.

## Not settled
All the numbers above are first guesses; none has been played. The requests needed for trust depend on how many
people of Caladan offer one in a game day: to be timed in game.
