# Block-built hulls from the production pictures

Six more ships made of real blocks, drawn from production pictures of *Dune: Part Three* and from two pictures read as House Harkonnen. Same rules as the [other block-built flyers](BLOCK_FLYERS.md).

- Structures: `server/kubejs/data/dune/structure/block_*.nbt`
- Generator: `python tools/gen_block_hulls.py [-o directory] [--sheets directory] [name ...]` (set `DUNE_CLIENT_DIR`; `DUNE_MODS_DIR` if the mods are elsewhere). It reuses the helpers of `tools/gen_block_flyers.py`. Same input, same bytes.
- Checks: `tools/ship_check.py`, run before each file is written: 0 errors.

The five ships fly in the game (`FLYING_SHIPS.md`). The checks read the block grid. The pictures are private and stay outside this repository.

| Ship | Size x, y, z | Blocks | Mass (kpg) | Block entities | Places | Use |
|---|---|---|---|---|---|---|
| `block_harkonnen_transport` | 41 x 18 x 45 | 6020 | 5112 | 5 | 2 crew, 12 troopers | not flown since the new hull |
| `block_escape_pod` | 9 x 5 x 21 | 316 | 243 | 2 | pilot, 4 survivors | can be tried in flight |
| `block_worm_tractor` | 35 x 20 x 17 | 2405 | 2013 | 15 | 4 crew, 4 bunks | can be tried in flight |
| `block_irulan_ship` | 15 x 14 x 47 | 2892 | 2334 | 20 | 2 crew, 4 guests, 2 attendants | can be tried in flight |
| `block_thopter_manta` | 23 x 11 x 40 | 1806 | 1555 | 3 | 2 crew, 12 troopers | can be tried in flight |
| `block_troop_carrier` | 27 x 34 x 29 | 8114 | 7397 | 4 | 4 officers, 36 troopers | **fixed place, not a flying ship** |

Conventions are those of BLOCK_FLYERS.md: the nose points to -z, coordinates are counted from the lowest corner of the structure, brass plate = control, copper plate = engine mount. All sizes, crews and colours are ours unless a table says otherwise. No official size was found.

## block_harkonnen_transport

- **Crew**: pilot (17, 3, 8), copilot (23, 3, 8), troopers at x = 16 and 24, y = 3, z = 13, 16, 19, 22, 25, 28.
- **Controls**: steering wheel (17, 3, 7), throttle levers (23, 3, 7). **Mounts**: engines (16 and 24, 4, 33).
- One deck in the middle nacelle: cockpit, hold with two facing rows, armoury at the stern, ramp at the front. The two lobes are empty shells of one block, without a way in.

| From the pictures | Ours |
|---|---|
| Two ovoid lobes side by side, a low nacelle between them, ramp at the front with two white lights, short legs | Seams, dark brow slots and belly pods, cockpit, red seats and runner, armoury, a small ram head over the door |

The pictures used are a 2021 concept view and one still of the ship in flight; the back and the inside are made up.

### The earlier hulls

The second hull (27 x 13 x 37, thin dark lobes) stays as `block_harkonnen_transport_v2.nbt` under the same rule as the first.

Ships of the first hull (15 x 11 x 38, one egg) already built in a world keep their blocks and fly as before. The old template stays as `block_harkonnen_transport_v1.nbt`, listed under `previous` in the ship definition, so such a ship still folds into its kit; the kit then unfolds the new hull. It has no generator: do not delete or rebuild it.

## block_escape_pod

- **Crew**: pilot (4, 1, 4), survivors (1 and 7, 1, 6) and (1 and 7, 1, 9).
- **Controls**: steering wheel (4, 1, 3). **Mounts**: thrusters (1 and 7, 1, 3).
- An open tub, shown after landing. The lid lies behind the stern hatch and serves as a gangplank.

| From the picture | Ours |
|---|---|
| Ribbed dark tub, round ends, oval opening with clips, lid thrown aside | Hatch, seats, controls, barrels |

Weak point: it is open to the sky. The grey launch block of the picture is not built.

## block_worm_tractor

- **Crew**: pilot (16, 9, 5), spotter (18, 9, 5), cable operators (14 and 20, 9, 8).
- **Controls**: steering wheel (16, 9, 4), signal lever (18, 9, 4), claw levers (13 and 21, 9, 8).
- **Mounts**: winch drums (14 and 20, 3, 7), lifting engines (12 and 22, 15, 11).
- Three decks: cable room with the winches, control deck, crew deck with 4 bunks.
- **Parts**: two claws of 315 blocks each, held by the cable bundles.

| From the picture | Ours |
|---|---|
| Faceted tower, narrow waist, wide crown split in two, arched underside, two hollow winged claws on bundles of dark hoses, grey plates with rust | Ramp and door, all three decks, windows, claws resting on the ground |

Weak points: the hoses are thick and stepped, the rooms are sparse. The long cables to the worm are not built, and nothing here catches a worm.

## block_irulan_ship

- **Crew**: pilot (6, 9, 5), copilot (8, 9, 5), guests (3 and 11, 9, 10) and (3 and 11, 9, 12), attendants (5 and 9, 3, 23).
- **Controls**: steering wheel (6, 9, 4), throttle lever (8, 9, 4). **Mounts**: main drives (5 and 9, 9, 38).
- Lower hall between pleated white walls, stairs, salon behind the cockpit, cabin aft.

| From the picture | Ours |
|---|---|
| Long white wedge, flat top, deep keel, thin tail, raked seams, dark underside, small copper-cornered windows at the nose, raked struts, wide ramp under the nose between white columns, pleated pale walls | Stairs, salon, desk, bookshelves, cabin, drives, blue seats |

Weak points: blocky struts, stepped flanks. The small companion craft of the picture is not built.

## block_thopter_manta

- **Crew**: pilot (10, 4, 14), copilot (12, 4, 14), troopers at x = 7 and 15, y = 2, z = 22, 24, 26, 28, 30, 32.
- **Controls**: steering wheel (10, 4, 13), throttle lever (12, 4, 13). **Mounts**: wing engines (3 and 19, 6, 26).
- Hold with two facing rows, lit rear opening with a ribbed ramp, two steps up to the cockpit.
- **Parts**: eight moving blades, four on each side, drawn by the clients (`wings` in `manta.json`): they beat, lock for the glide and fold for the dive, as on the other ornithopters. They are not blocks.
- `block_thopter_manta_v1` is the former hull (41 x 11 x 52) with fixed blades.

| From the picture | Ours |
|---|---|
| Dark angular body, tan plated hump, two open forks at the nose, round engines at the wing roots, long blades folded to the rear, six-sided rear opening, facing folding seats, ceiling lights, low skids | Cockpit and its glazing, colours, four blades per side |

Weak points: the nose is very dark, the round engines look square.

## block_troop_carrier

A fixed place at reduced scale. In the film it is a giant in which other ships dock. This one is a tower of 8114 blocks, meant as a departure point and not to be assembled.

- **Officers**: commander (13, 29, 11), watch officers (8 and 18, 29, 10), quartermaster (16, 29, 20).
- **Controls**: signal lever (13, 29, 10), gate levers (8 and 18, 29, 9), hoist lever (16, 29, 19). They move nothing.
- **Troopers**: 18 boxes of two seats, at x = 5 and 21, y = 2, 11 and 20, z = 7, 8, 14, 15, 21, 22.
- Ground hall behind the gate, two gallery levels, control room at the top, one ladder through all of them.

| From the picture | Ours |
|---|---|
| Upright blue-black block, bevelled foot and crown, fluted corner towers, pilasters, ribbed flanks, sunk niches, boxes hanging in frames inside | Gate and ramp at ground level, galleries, ladder, control room, 36 seats, all sizes |

Weak points: dark inside and out. The picture shows far more boxes, and the Fremen transport (27 x 9 x 30) does not fit inside.
