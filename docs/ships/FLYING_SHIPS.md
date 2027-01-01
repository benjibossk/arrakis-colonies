# Block-built ships that fly (mod `dune_ships`)

A kit unfolds into the ship; a helm steers it. One JSON file per ship in
`mods-src/dune-ships/src/main/resources/data/dune_ships/dune_ships/ship/`. Speeds are proposals, to be tuned in play.

| Ship | Size x, y, z | Blocks | Mass (kpg, computed) | Speed | Turn (deg/s) | In game |
|---|---|---|---|---|---|---|
| scout | 13 x 10 x 31 | 719 | 594 | 18 | 50 | flown |
| assault | 17 x 11 x 42 | 1198 | 1012 | 15 | 40 | flown |
| transport | 19 x 12 x 47 | 1720 | 1470 | 12 | 30 | flown |
| carryall | 29 x 16 x 32 | 3700 | 3156 | 9 | 20 | flown, with the harvester |
| harvester | 27 x 20 x 54 | 6759 | 6320 | 3.5 | 10 | hovered |
| crawler | 17 x 11 x 22 | 878 | 775 | 6 | 30 | hovered |
| shuttle | 15 x 12 x 26 | 1138 | 955 | 14 | 35 | flown |
| frigate_atreides | 29 x 31 x 62 | 9383 | 7635 | 11 | 18 | flown |
| frigate_harkonnen | 43 x 23 x 46 | 6173 | 5148 | 9 | 15 | flown |
| gunship_harkonnen | 23 x 31 x 19 | 3354 | 2816 | 9 | 15 | not flown yet |
| frigate_corrino | 23 x 28 x 60 | 4396 | 3891 | 12 | 16 | flown |
| frigate_smugglers | 25 x 14 x 46 | 3580 | 3339 | 14 | 24 | flown |
| troop_transport | 25 x 18 x 41 | 5665 | 5150 | 10 | 18 | flown |
| fremen_transport | 27 x 9 x 30 | 2534 | 2005 | 12 | 28 | flown |
| harkonnen_transport | 27 x 13 x 37 | 3004 | 2469 | 13 | 28 | not flown (new hull) |
| escape_pod | 9 x 5 x 21 | 316 | 244 | 10 | 45 | flown |
| worm_tractor | 35 x 20 x 17 | 2405 | 2013 | 6 | 18 | flown |
| irulan_ship | 15 x 14 x 47 | 2892 | 2335 | 16 | 30 | flown |
| sisterhood_ship | 17 x 19 x 63 | 3751 | 3158 | 15 | 26 | flown |
| manta | 41 x 11 x 52 | 2026 | 1661 | 14 | 30 | flown |

- **Size limits**: a Sable plot is 128 x 128 chunks (2048 x 2048 blocks), and nothing in `dune_ships` caps a ship. No
  ship had to be reduced. The real limit is the cost, and the harvester, already flown, is heavier than every frigate.
- **The heighliner does not fly.** It has no definition: 31030 blocks, a fixed place.
- **The Fremen ramp stays open.** Its hinge is an ordinary block, so the ramp is part of the hull. A moving ramp would be a
  second body with its own contacts and saving: not worth it before the ship has flown.

## Kits

The plan stays in the grid. Values in spice use the figures of `tools/balance_model.py` where it has one (plasteel block
27, so ingot or sheet 3) and the caravan price of the shield (24). An ornithopter counts for its 3 sheets. Iron, brass, mechanisms, dyes and wool are
counted as 0, so these are lower bounds.

| Kit | Plan | Oath | Grid | Spice, about |
|---|---|---|---|---|
| assault (for comparison) | ornithopter | - | PHP / EOE / BIB | 39 |
| carryall (for comparison) | carryall | - | HPH / OEO / BIB | 69 |
| shuttle | guild | - | PHP / EOE / PIP | 45 |
| troop_transport | guild | - | QHQ / OEO / BIB | 96 |
| fremen_transport | ornithopter | fremen | QFQ / OHO / BIB | 96 |
| escape_pod | guild | - | P P / PEP / HIP | 39 |
| manta | ornithopter | - | QHQ / OEO / BIB | 96 |
| worm_tractor | harvester | - | QHQ / UEU / BIB | 78 + 2 buggies |
| harkonnen_transport | ornithopter | harkonnen | QFQ / OHO / BIB | 96 |
| irulan_ship | guild | corrino | PFP / OHO / QIQ | 102 |
| sisterhood_ship | guild | bene_gesserit | PFP / OHO / QIQ | 102 |
| frigate_smugglers | guild | smugglers | HFH / OPO / QIQ | 123 |
| frigate_atreides, _harkonnen, _corrino | guild | own House | HFH / OQO / QIQ | 147 |

P plasteel sheet, Q plasteel block, H Holtzman shield, O ornithopter, E precision mechanism, B iron block, U buggy, F war standard of
the House, I plan. At the late rate of the model (360 spice an hour alone, 960 for five), a frigate is 25 minutes of
spice alone and 9 minutes for five. The model does not read these recipes: the table is done by hand.

**The oath.** `house` in the ship file names the House. The scripts already tell `dune-pillards` who swore what
(`dune_styles.js`); they now tell `HouseLock` too. The recipe type `dune_ships:house_kit` gives a result only to a sworn player
at a crafting table, and says why when it refuses. Automatic crafters and colonists have no oath and get nothing. Only the
crafting is reserved: a finished kit can be given, sold, stolen, and flown by anyone. The troop transport is open to all, as Sardaukar and
Harkonnen both use it.

## Carrying the harvester with the carryall (idea, no code)

- The four hooks under the carryall already match the four copper lugs on the roof of the harvester (BLOCK_FLYERS.md):
  that gives the position of the joint.
- The carryall hovers above the landed harvester, and an order at its helm joins the two bodies with a fixed Sable joint,
  the kind that already holds a landed ship. Never move one by hand to follow the other: they would push each other apart.
- While carried, the harvester gives up its own hold, hover and steering: one pilot, one set of orders.
- Height above ground must be measured under the harvester, 14 blocks lower, or the carryall lands on it.
- The joint is not saved by Sable. Each ship must remember the other and join again on load, only once both are loaded;
  until then both stay held in place.
- Refuse when the harvester is manned, when the two are not lined up, or without clearance. Release only once the harvester
  is on the ground.
- To measure first: 9800 kpg moving together, about 10900 blocks, against the cost of the carryall alone. If too dear, the
  fallback is to pack the empty harvester into the carryall as a kit and unfold it on arrival.
