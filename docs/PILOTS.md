# Paid flights on Arrakis

Lot `pilots` (wave 2, closed until `/dune_hop on`). A pilot stands at the spaceport, in Arrakeen, Carthag and the
ecological station, and beside the chief of the larger villages. Right click: a window lists the halts you can fly to.

* **Only places you know.** A halt is discovered by walking within 32 blocks of its pilot.
* **Fare** 20 solari + 1 per 40 blocks, at most 150. Nothing under 300 blocks. A Guild passage costs 30 to 80, an hour of
  play earns about 100 to 150 (docs/BALANCE.md): walking, riding a worm or flying your own ornithopter stays worthwhile.
* **Rest** 10 minutes between two flights.
* **Refused** in combat, a duel, a siege, a battle or a convoy, within 300 blocks of a live operation (leaving or
  arriving), with a prisoner behind you, during a storm or its warning, to a city or village that bars you.
* **Cargo goes overland:** more than 32 spice (a block counts 9, about the price of a passage), contract goods, a loaded
  kulon (its own literjon is not freight) or a loaded suspensor sled nearby.
* **Friends** within 12 blocks who know the destination get a button; each pays their own fare.
* **The flight** is a clean transition, not a moving ship: 10 to 30 seconds in the dark, then you stand beside the other
  pilot. No chunk is loaded along the way. A passenger cannot be hurt.
* **Interruptions.** The fare and the flight are saved in the same tick in the player's data. Logout or server stop: the
  flight resumes at the next login. Lot closed: flights already paid are flown. Death: you arrive alive. Spot built over:
  the spaceport. Cargo or combat found at landing, or the planet left: the fare comes back.

Limits: spice inside shulker boxes or bundles is not counted; raids on the player are only covered by the combat rule.

Operator: `/dune_hop on|off|status`. Rules: `dune_hop_engine.js`, game: `dune_hop.js`, test: `node tools/test_hop.js`.
