# Block-built flyers and spice machines

Six vehicles made of real blocks, meant to be assembled later with Create Aeronautics / Sable, walked in while they move, and crewed by several players. They stand next to the older ships, which are unchanged.

- Structures: `server/kubejs/data/dune/structure/block_*.nbt`
- Generator: `python tools/gen_block_flyers.py [--sheets directory] [name ...]` (set `DUNE_CLIENT_DIR`; `DUNE_MODS_DIR` if the mods are elsewhere). Same input, same bytes.
- Checks: `tools/ship_check.py`, run on every ship before it is written. Sheets: `tools/ship_render.py`.

The ships are unfolded, flown, landed and folded with the `dune-ships` mod. The checks below read the block grid only. Masses come from the data files of the mods.

| Ship | Size x, y, z | Blocks | Mass (kpg) | Block entities | Crew |
|---|---|---|---|---|---|
| `block_thopter_scout` | 13 x 10 x 31, 53 across the blades | 719 | 594 | 1 | 2 |
| `block_thopter_assault` | 17 x 11 x 42, 67 across the blades | 1198 | 1012 | 3 | 4 |
| `block_thopter_transport` | 19 x 12 x 48, 77 across the blades | 2286 | 2004 | 4 | 8 |
| `block_carryall` | 29 x 16 x 32, 86 high with full balloons | 3700 | 3156 | 14 | 6 |
| `block_harvester` | 27 x 18 x 54 | 7627 | 7124 | 22 | 5 |
| `block_crawler` | 19 x 15 x 30 | 2008 | 1782 | 4 | 4 |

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
| Scout | 269 m3 |
| Assault | 423 m3 |
| Transport | 639 m3, more than one burner |
| Carryall, empty | 2313 m3 |
| Carryall with the empty harvester | 6515 m3 |

The folded lift cells on the carryall's roof are decoration with burner mounts under them. They do not hold this volume: the carryall needs real balloons, propellers or other lift added in the game.

## Blades of the ornithopters

The blades are not blocks. The hull carries iron stubs, and the client of `dune-ships` draws eight blades on them from the `wings` part of the ship definition. They have no collision. `tools/rig_preview.py` draws them outside the game with the real Java, `tools/test_rig.py` checks that every root is on a block and that no blade goes through the hull.

| State | When | Blades |
|---|---|---|
| Folded | on the ground | along the tail |
| Unfolding | asked to climb from the ground, before the lift-off | open like a fan |
| Beating | flying | out of step, wider and faster with the effort |
| Gliding | no key held in fast flight, or a dry tank | still, spread |
| Diving | forward and down held, high enough | swept back, nose down |

`block_thopter_assault_atreides` and `block_thopter_assault_harkonnen` are the assault hull in the colours of a House. An ornithopter unfolded before the blades moved keeps its blocks and its old way of flying.

## block_thopter_scout

Crew: pilot (6, 3, 5), spotter (5, 3, 9). Controls: steering wheel (6, 3, 4), spotter console (5, 3, 8).

- One cabin, 3 blocks of headroom. Pilot in the faceted glazed nose, spotter behind.
- One long tail with a bulge at its end, jointed legs on flat pads.
- Blades 22 long.

## block_thopter_assault

Crew: pilot (8, 4, 7), gunner (6, 4, 10), passengers (6, 4, 15) and (10, 4, 15). Controls: steering wheel (8, 4, 6), weapon trigger (6, 4, 9). Mounts: front and rear of each side pod (2 and 14, 4, 11 and 18).

- One cabin, 3 blocks of headroom. Twin guns under the chin; the structure's weapons are decoration.
- Blades 28 long.

## block_thopter_transport

Crew: pilot (8, 4, 7), copilot (10, 4, 7), six passengers at x = 6 and 12, z = 11, 14 and 17 (y = 4). Controls: steering wheel (8, 4, 6), throttle levers (10, 4, 6). Mounts: front and rear of each side pod (2 and 16, 5, 9 and 19).

- One cabin, 4 blocks of headroom, cockpit open to the aisle.
- Blades 32 long. A long beam on each side of the cabin, a claw with four arms under the belly.
- `block_thopter_transport_v1` and `_v2` are the former hulls, kept so that ships already built are still known.

## block_carryall

Crew: pilot (13, 7, 5), copilot (15, 7, 5), hook operators (8, 7, 16) and (20, 7, 16), passengers (9, 7, 24) and (19, 7, 24). Controls: steering wheel (13, 7, 4), throttle levers (15, 7, 4), winch levers (9, 7, 16) and (19, 7, 16).

Mounts: engines at x = 1 and 27, y = 8 and 9, z = 9 and 23; well winch (14, 10, 16); burners (9 and 19, 10, 11 and 21). Four hooks under the belly (5 and 23, 5, 7 and 25), over the lugs of the harvester.

- Squat faceted bowl under a wide jagged rim, as in the films. One deck, 3 blocks of headroom, around the open belly well; ramp at the rear.
- Four cells in the roof hold the folded balloons. These are drawn by the clients (`Balloons.java`, `balloons` in `carryall.json`), not blocks: no collision, no mass. They fill in 4 s when a load is hooked, stay full while it hangs, and empty in 6 s once it is down. Full, they stand 74 blocks over the roof.
- **Setting a load down**: hover over the place and hold the descend key. Under 3 blocks of clearance the load comes down at 0.8 blocks/s, and the hooks open by themselves when it touches the ground. It stays whole and can be hooked again from above with the hook key; after 20 minutes alone it becomes a wreck.
- `cable` in the same file: 6 blocks of cable stay between the hull and the load.
- `block_carryall_v1` is the former hull (41 x 13 x 35), kept so that ships already built are still known.
- Preview and checks: `tools/rig_preview.py` (functions `balloons`, `cloth`), `tools/test_rig.py`. Canvas: `tools/gen_rig_canvas.py`.

## block_harvester

Crew: driver (13, 9, 6), chief (9, 9, 10), spotter (13, 14, 12), intake worker (9, 4, 8), refinery worker (17, 4, 39). Controls: steering wheel (13, 9, 5), drive and intake levers (9, 9, 9), signal lever (13, 14, 11), drum lever (9, 4, 7), refinery valves (17, 4, 38). Mounts: hoist over the hold (13, 13, 27), engines (18, 11, 43 and 45).

- **Lower deck** (4 blocks of headroom), from the front: intake hall behind the drum, spice hold with bins and barrels, refinery with copper tanks. Rear ramp to the ground.
- **Main deck** (4 blocks): bridge behind the grille window under the brow, crew quarters and workshop on both sides of the opening over the hold, engine room at the rear. The side doors and the walks above the tracks are gone. The carapace skirt stops above the tracks at the front so that they show; the back is crowned with a second shell and a row of orange lights runs along the brow.
- **Cupola** on the roof (3 blocks): the spotter control.
- Links: stairs from the refinery to the engine room, ladder from the intake hall to the bridge, ladder from the bridge to the cupola.
- Parts: four track units, intake drum. The tracks are 3 wide instead of 5; there are still four contacts with the ground.
- The four copper lugs on the roof match the carryall's hooks. Lowered on them, the carryall sits 14 blocks above the harvester's lowest layer.
- The spice in the bins is terracotta and ochrum, not an item. The refinery is a room, not a working machine.

## block_crawler

Crew: driver (8, 3, 10), spotter (10, 3, 10), workers (7, 3, 15) and (11, 3, 15). Controls: steering wheel (8, 3, 9), signal lever (10, 3, 9), scoop lever (7, 3, 14). Mount: engine (7, 3, 23).

- One room, 3 blocks of headroom: small glazed cabin in front, hold in the low frame under the tank, steps at the rear between the tracks.
- Hull: one long smooth drum on a low frame, dark ribs at its neck, copper on its back; two long bevelled track casings with a copper band.
- Parts: two track pods, intake scoop.
- Size: 30 long. The scoop takes 7 blocks in front and the steps 3 behind; cabin and tank are 20.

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
| 2021 film harvester: long low slab, raised spine, four track units | Harvester |
| 2021 film carryall: wide faceted dish, cables to four points | Carryall |
| Dune: Awakening assault ornithopter: angular cabin, folded blades, rocket pods, rust on dark | Assault |
| Dune: Awakening sandcrawler: faceted cabin with a round window, ribbed tank, wide flat scoop, track pods | Crawler |

| Dune: Part Three harvester (private picture): plated shell over the tracks with a jagged lower edge, sunken face under a brow with two bulging pods, hoses, petals round the rear arch | Harvester, retouched |
| Film ornithopter (three private pictures): faceted nose with a sharp vertical edge, raked framed glazing, twin blocks under the chin, two round hubs per flank, thin arm then wide blade, bulge at the tail end, ribbed ramp, jointed legs on pads | Scout, assault and transport, retouched |

| *Dune: Part Three* ornithopter (official concept art): short faceted body, two long flat beams from the upper rear corners with a slanted cut-out near the tip, dark sloping panel between them, wide blades on thin arms | Scout, assault and transport: twin beams instead of one tail boom, wider blades |

The film pictures are private and stay outside this repository.

## Retouch of the hulls: what moved

This was the first retouch; the twin beams came later and changed the sizes and tail mounts given above. Seats, controls, engine mounts, size, file name and orientation are **unchanged** on the scout, assault, transport and harvester. The carryall and the crawler were compared with the others and left as they were. These did move (template coordinates, right-hand side; the left side mirrors it):

| Ship | Item | Before | Now |
|---|---|---|---|
| Scout | way in | a door and a step on each side, (12 and 18, 2, 6) | rear ramp under the tail |
| Scout | barrel | (14, 2, 9) | (14, 2, 6) |
| Scout | mast, tail fins | present | removed |
| Scout | wing joints | (18, 5, 5), (18, 5, 8), (18, 5, 10) | (18, 5, 6), (18, 3, 8), (18, 5, 10) |
| Transport | wing joints | (24, 6, 8), (24, 6, 10), (24, 6, 12), (24, 6, 14) | (24, 7, 8), (24, 5, 10), (24, 7, 12), (24, 5, 14) |
| Assault | wing joints | (17, 6, 9), (19, 5, 9), (18, 3, 9), (20, 3, 9) | (20, 6, 9), (20, 4, 9), (17, 6, 14), (18, 4, 14) |
| Harvester | side doors and walks | present | removed |
| Harvester | tracks | 5 wide | 3 wide, outer 2 columns removed |

The legs of the three ornithopters are wider and stand on flat pads. The gear under the belly uses top slabs, so only the pads and the ramp touch the ground.

## Our own choices

- On the retouched ornithopters: rocket pods, engine nacelles, copper marks and the whole interior.
- On the harvester: stacks, lifting arms, cupola, ramp and the whole interior. The hoses barely show, and the plates read as stripes.

- Crews of 2, 4 and 8 for the ornithopters, 5 for the harvester and 4 for the crawler. The harvester of the 2021 film has about 21 people.
- All sizes. The machines are smaller than in the film; the film harvester is about 120 m long.
- The room layout of every ship, the refinery aboard, the lifting frame between the lugs, and the colours.
- In the 2021 film the carryall is smaller than the harvester. Here it is shorter (35 against 54) but wider (41 against 27).

## What the pilot sees

`tools/pilot_view.py` looks out of each pilot's seat, 12 degrees to each side and up to 8 degrees up, and turns the blocks in the way into the glass of that cockpit. The flyer and frigate generators call it last. `tools/test_pilot_view.py` checks every ship.

A published hull that changes, even by one block, needs its old `.nbt` kept as `_vN` and listed in `previous`: the mod compares block for block when it folds a ship. `tools/test_published_hulls.py` checks this.
