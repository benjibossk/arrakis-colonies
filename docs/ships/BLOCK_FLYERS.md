# Block-built flyers and spice machines

Six vehicles made of real blocks, meant to be assembled later with Create Aeronautics / Sable, walked in while they move, and crewed by several players. They stand next to the older ships, which are unchanged.

- Structures: `server/kubejs/data/dune/structure/block_*.nbt`
- Generator: `python tools/gen_block_flyers.py [--sheets directory] [name ...]` (set `DUNE_CLIENT_DIR`; `DUNE_MODS_DIR` if the mods are elsewhere). Same input, same bytes.
- Checks: `tools/ship_check.py`, run on every ship before it is written. Sheets: `tools/ship_render.py`.

**Nothing here has been assembled or flown in the game yet.** The checks read the block grid. Masses come from the data files of the mods, not from a flight.

| Ship | Size x, y, z | Blocks | Mass (kpg) | Block entities | Crew |
|---|---|---|---|---|---|
| `block_thopter_scout` | 31 x 8 x 17 | 344 | 239 | 1 | 2 |
| `block_thopter_assault` | 27 x 8 x 23 | 678 | 508 | 3 | 4 |
| `block_thopter_transport` | 41 x 10 x 30 | 965 | 714 | 4 | 8 |
| `block_carryall` | 41 x 13 x 35 | 4134 | 3470 | 14 | 6 |
| `block_harvester` | 27 x 20 x 54 | 6759 | 6320 | 22 | 5 |
| `block_crawler` | 17 x 11 x 22 | 878 | 775 | 4 | 4 |

## Conventions

- Front = north (-z). Coordinates below are x, y, z inside the .nbt, from its lowest corner.
- **Brass plate in the floor**: the free block above it is for a steering wheel or a lever (`simulated:steering_wheel`, `simulated:throttle_lever`). It is left empty on purpose.
- **Copper plate**: place for an engine, a propeller bearing, a winch or a burner.
- Seats are Create seats. Lamps are Create Deco lamps that are lit without redstone.
- **Separate parts**: wings, tracks, hooks, drum and scoop touch the hull only at their joint blocks (industrial iron or a copper plate). To make a part move, replace the joint with a bearing. This is a plan, not a tested recipe.

## What the checks prove

One connected mass; no falling block, fluid, waterlogged block or colony block; every id and property exists in the jars; block and block-entity limits; each part held by its joints only; a player flood-fill from the ground reaches every seat and control; headroom on each deck; no drop of two blocks or more on any reachable place; no floor block more than 8 blocks from a lamp. For the carryall and the harvester: the four hooks meet the four lugs, and no other block of one overlaps the other.

Letting go of a ladder is not counted as a fall when the same ladder goes down to that floor, up to 4 blocks.

## Lift, on paper

Aeronautics lifts 1.5 kpg per cubic metre of hot air (its default setting), and one hot air burner fills at most 500 cubic metres.

| Load | Hot air needed |
|---|---|
| Scout | 160 m3 |
| Assault | 339 m3 |
| Transport | 476 m3, just under one burner |
| Carryall, empty | 2313 m3 |
| Carryall with the empty harvester | 6527 m3 |

The folded lift cells on the carryall's roof are decoration with burner mounts under them. They do not hold this volume: the carryall needs real balloons, propellers or other lift added in the game.

## block_thopter_scout

Crew: pilot (15, 2, 4), spotter (15, 2, 8). Controls: steering wheel (15, 2, 3), spotter console (16, 2, 8). Mount: tail (15, 5, 16).

- One cabin, 2 blocks of headroom, door and boarding step on each side. Pilot in the glazed nose, spotter behind.
- Six wings (three pairs) with pale tips, held at the shoulders.
- Size: wings make it 31 wide. The hull is about 17 long instead of 15 because of the tail boom.

## block_thopter_assault

Crew: pilot (13, 2, 5), gunner (11, 2, 7), passengers (11, 2, 11) and (15, 2, 11). Controls: steering wheel (13, 2, 4), weapon trigger (11, 2, 8). Mount: tail (13, 6, 22).

- One cabin, 4 blocks of headroom, entered by steps at the rear. Barrels by the seats.
- Eight blades folded back, rocket pods under the shoulders, twin guns under the chin. The weapons are decoration.
- Size: 23 long instead of 18. The folded blades and the tail stick out behind the hull.

## block_thopter_transport

Crew: pilot (19, 3, 5), copilot (21, 3, 5), six passengers at x = 18 and 22, z = 8, 10 and 12 (y = 3). Controls: steering wheel (19, 3, 4), throttle levers (21, 3, 4). Mounts: front and rear of each side pod (15 and 25, 3, 8 and 15).

- One cabin, 3 blocks of headroom, cockpit open to the aisle, entered by a rear ramp.
- Eight wings (four pairs).
- Size: 30 long instead of 25, for the long tail of the film silhouette.

## block_carryall

Crew: pilot (19, 7, 5), copilot (21, 7, 5), hook operators (14, 7, 19) and (26, 7, 19), passengers (15, 7, 27) and (25, 7, 27). Controls: steering wheel (19, 7, 4), throttle levers (21, 7, 4), winch levers (15, 7, 19) and (25, 7, 19).

Mounts: engines at x = 1 and 39, y = 7 and 8, z = 13 and 25; well winch (20, 10, 19); hook winches (11 and 29, 5, 10 and 28); burners (16 and 24, 11, 16 and 22).

- One deck, 3 blocks of headroom: glazed cockpit, hall around the open belly well with rails, crew bay on the left (beds, table, smoker), stores on the right, ramp at the rear.
- Four hooks hang under the belly.
- Size: 35 deep instead of 30, because the cockpit sticks out in front.

## block_harvester

Crew: driver (13, 9, 6), chief (9, 9, 10), spotter (13, 14, 12), intake worker (9, 4, 8), refinery worker (17, 4, 39). Controls: steering wheel (13, 9, 5), drive and intake levers (9, 9, 9), signal lever (13, 14, 11), drum lever (9, 4, 7), refinery valves (17, 4, 38). Mounts: hoist over the hold (13, 13, 27), engines (18, 11, 43 and 45).

- **Lower deck** (4 blocks of headroom), from the front: intake hall behind the drum, spice hold with bins and barrels, refinery with copper tanks. Rear ramp to the ground.
- **Main deck** (4 blocks): bridge behind the window bays, crew quarters and workshop on both sides of the opening over the hold, engine room at the rear. A door on each side leads to a railed walk above the tracks.
- **Cupola** on the roof (3 blocks): the spotter control.
- Links: stairs from the refinery to the engine room, ladder from the intake hall to the bridge, ladder from the bridge to the cupola.
- Parts: four track units, intake drum.
- The four copper lugs on the roof match the carryall's hooks. Lowered on them, the carryall sits 14 blocks above the harvester's lowest layer.
- The spice in the bins is terracotta and ochrum, not an item. The refinery is a room, not a working machine.

## block_crawler

Crew: driver (7, 3, 9), spotter (9, 3, 9), workers (6, 3, 13) and (10, 3, 13). Controls: steering wheel (7, 3, 8), signal lever (9, 3, 8), scoop lever (6, 3, 12). Mount: engine (6, 3, 17).

- One room, 3 blocks of headroom: cabin in front, hold inside the ribbed tank, steps at the rear.
- Parts: two track pods, intake scoop.
- Size: 22 long instead of 15. The scoop takes 7 blocks in front and the steps 3 behind; cabin and tank are 12.

## What the wiki says / how it is used here

Source: the exported Dune wiki articles Ornithopter, Carryall, Spotter and Spice mining. The export has no article of its own for the harvester, and no mention of a crawler.

| Wiki | Used here |
|---|---|
| Ornithopters are the most common small transport; 6 passengers, 9 with the back seats removed | Transport: 6 passenger seats |
| Types include scout, armoured, cargo, gun, troop carrier, spotter | Scout, assault and transport are separate ships |
| Jets for thrust, wings for height and manoeuvre | Engine mounts on pods or tail, wings as their own parts |
| Ball-and-socket wing joints, detachable wings (Dune Encyclopedia) | Each wing is held by one joint |
| Weapons: usually lasguns, also small missiles and repeating maula pistols | Assault: rocket pods, twin guns, a gunner's seat |
| Carryalls have a crew of six dunemen | Carryall: 6 seats |
| Carryalls lift harvesters to and from spice blows, away from worms | Hooks and lugs at the same places, checked |
| 2021 film version: hovers on jets, square, suspensors, inflatable balloons, smaller than the harvester | Side engines, broad dish with cut corners, folded lift cells |
| Spotters are small land or air vehicles that watch for wormsign and find spice blows | Spotter seats in the scout and the crawler |
| Spotters are coordinated by "spotter control" aboard the harvester | The harvester's cupola |
| Spice mining needs many dunemen | Two worker stations, beds and stores on board |

## What we saw in films and games

| Observation | Used here |
|---|---|
| 2021 film ornithopter: insect body, glazed nose, long thin blades, long tail | Transport and scout |
| 2021 film harvester: long low slab, sloped front with dark window bays, raised spine, four track units, side walks | Harvester |
| 2021 film carryall: wide faceted dish, cables to four points | Carryall |
| Dune: Awakening assault ornithopter: angular cabin, folded blades, rocket pods, rust on dark | Assault |
| Dune: Awakening sandcrawler: faceted cabin with a round window, ribbed tank, wide flat scoop, track pods | Crawler |

## Our own choices

- Crews of 2, 4 and 8 for the ornithopters, 5 for the harvester and 4 for the crawler. The harvester of the 2021 film has about 21 people.
- All sizes. The machines are smaller than in the film; the film harvester is about 120 m long.
- The room layout of every ship, the refinery aboard, the lifting frame between the lugs, and the colours.
- In the 2021 film the carryall is smaller than the harvester. Here it is shorter (35 against 54) but wider (41 against 27).
