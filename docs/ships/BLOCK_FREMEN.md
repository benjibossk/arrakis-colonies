# Fremen troop transporter

One ship made of real blocks: the assault transport that carries the Fremen army to other worlds in *Dune: Part Three*. Same rules as the [other block-built flyers](BLOCK_FLYERS.md).

- Structure: `server/kubejs/data/dune/structure/block_fremen_transport.nbt`
- Generator: `python tools/gen_block_fremen.py [--sheets directory]` (set `DUNE_CLIENT_DIR`; `DUNE_MODS_DIR` if the mods are elsewhere). It reuses the helpers of `tools/gen_block_flyers.py`. Same input, same bytes.
- Checks: `tools/ship_check.py`, run before the file is written: 0 errors.

**It has not been assembled or flown in the game yet.** The checks read the block grid.

| Ship | Size x, y, z | Blocks | Mass (kpg) | Block entities | Crew |
|---|---|---|---|---|---|
| `block_fremen_transport` | 27 x 9 x 30 | 2534 | 2005 | 15 | 12 |

Conventions are those of BLOCK_FLYERS.md: the nose points to -z, coordinates are counted from the corner of the structure.

## What is on board

- **Crew**: pilot (19, 2, 4), copilot (21, 2, 4), ten fighters: (4, 2) at z = 7, 9, 11, 13, 15 and (22, 2) at z = 11, 13, 15, 17, 19.
- **Controls**: steering wheel (19, 2, 3), throttle levers (21, 2, 3).
- **Front**: a ramp 12 blocks wide, and the glazed cockpit in the starboard corner beside it.
- **Hold**: 3 blocks of headroom under the chain hand rails, amber light bars, seats along both walls, prayer carpet, barrels, smithing table.
- **Rear room**: two cots, two water cauldrons, stores, bookshelves, workbench. 4 blocks of headroom.
- **Outside**: four feet, bevelled edges, a quilt of studs on each flank between two boxed thrusters, lifting eyes and hatches on the roof.
- **Thruster mounts** (copper plates): (0, 3-4, 9), (0, 3-4, 25), (26, 3-4, 9), (26, 3-4, 25).
- **Ramp**: a separate part of 72 blocks held by an industrial-iron hinge, slope 1 in 2. To make it move, replace the hinge with a bearing. This is a plan, not a tested recipe.

## Lift, on paper

2005 kpg need 1337 m3 of hot air (1.5 kpg per m3), so three burners of 500 m3. The hull does not hold that volume as it is: the thrusters or real balloons must be added in the game.

## What comes from the film and what does not

| Point | Status |
|---|---|
| Low box on four feet, wide ramp, cockpit on the same face as the ramp, studded flanks, boxed thrusters, lifting eyes, amber hold, hand rails | Seen in the production pictures |
| One ship of about 52 tons was built, inside and out, with a hydraulic ramp | [IndieWire](https://uk.news.yahoo.com/dune-part-three-opening-battle-230228167.html) |
| Group prayer in the hold before the landing | [SlashFilm](https://www.slashfilm.com/2211058/dune-season-3-opening-scene-worry-explained/) |
| Proportions | Estimated from silhouettes; no official size was found |
| The ramp face is the front | Our reading; the direction of flight is not documented |
| Rows of seats | Adapted from the hold of another craft of the film, the Manta ornithopter. In the pictures of this ship most troops stand |
| Rear room | Our invention, no picture of it |
| Number of crew | Ours; no source gives one |

The film also shows a giant **Troop Carrier** in which these ships are docked. A small-scale version is built as a fixed place, [`block_troop_carrier`](BLOCK_HULLS.md#block_troop_carrier); these ships do not fit inside it. It could be the departure point of the expedition in [FREMEN_WAR.md](../FREMEN_WAR.md).
