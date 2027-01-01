# Block-built ships: shuttle, frigates, troop transport, heighliner

Seven ships made only of real blocks, with an interior that can be walked, so that they can later be glued and
assembled with Create Aeronautics / Sable. They are new structures. The parked scenery ships already in the pack are
unchanged.

- Generator: `tools/gen_block_frigates.py` (one script, same output on every run).
- Files: `server/kubejs/data/dune/structure/block_*.nbt`, ids `dune:block_*`.
- How assembly and flight work: see `docs/SHIPS.md`.

**Status: built and checked by script and by render only.** None of these ships has been placed, glued, assembled or
flown in the game yet. Everything said here about weight is a judgement from the block count, not a measurement.

## Summary

| Ship | Size x, y, z | Blocks | Block entities | Walkable cells | Crew stations | Other places | Suggested use |
|---|---|---|---|---|---|---|---|
| `block_shuttle` | 15 x 12 x 26 | 1243 | 4 | 136 | 6 | 4 of the 6 are passenger seats | first one to try in flight |
| `block_frigate_atreides` | 29 x 31 x 62 | 9383 | 29 | 2165 | 6 | 6 beds, 24 hold seats, 6 mess seats, 6 council seats | the heaviest ship of the pack |
| `block_frigate_harkonnen` | 43 x 23 x 46 | 6815 | 28 | 1439 | 5 | 6 beds, 4 seats | landed base until weight is measured |
| `block_frigate_corrino` | 23 x 28 x 60 | 4396 | 23 | 636 | 5 | 6 beds, 2 seats, throne | second group to try |
| `block_frigate_smugglers` | 25 x 14 x 46 | 3592 | 23 | 460 | 5 | 5 beds | second group to try |
| `block_troop_transport` | 35 x 22 x 51 | 8873 | 36 | 2704 | 33 | 12 bunks; 28 of the 33 are trooper seats | 7381 kpg: as slow to answer as the Atreides frigate |
| `block_heighliner` | 53 x 41 x 91 | 31030 | 4 | 2888 | 3 | gallery seats | fixed place, never assembled |

## How to read the coordinates

- All coordinates are **template coordinates**: x, y, z counted from the lowest corner of the structure, as placed
  without rotation. World position = placement corner + template coordinate.
- The bow points north (-z). The heighliner's mouth also faces north.
- y = 0 is the lowest layer (landing feet, foot of the ramp). A "deck 4" has its floor blocks at y = 4; people stand at y = 5.
- **Seat** is a Create seat. **Controls** is a free cell in front of it, over a `create:brass_casing` floor block: the
  Aeronautics control goes there by hand. The controls are not in the files.

## What the script checks

The script ends with an error, and does not write the faulty ship, if one of these fails (`--force`, for drafts only, writes it anyway). All seven pass with 0 errors.

- One single mass joined by faces, no floating piece; lowest block at y = 0.
- No falling block, no water or lava, no waterlogged block, no MineColonies block, 40 block entities at most, a block limit per ship.
- Every block id exists in the 1.21.1 jar or the pack's mods (needs `DUNE_CLIENT_DIR`; skipped without it).
- Walking simulation from the ground: every station and room can be reached on foot, and no walkable edge drops dangerously.
- Headroom of 3 on the decks (2 only in declared low zones), no dark cell inside, no hole to the sky except declared doors.
- Heighliner only: the smugglers' frigate fits in the docking hall.
- No ship flies into the heighliner: a passage moves the players alone, so nothing in the game needs the Atreides frigate (larger than the hall) to fit. Should ships be carried one day, those wider than the hall moor outside, before the open mouth.

## Sources and labels

"Wiki" is the exported Dune wiki the project keeps outside this repository. "Film" is what we observe in the films and
reference boards. "Ours" is a choice made for this pack, with no source behind it.

The wiki export has **no page** for "Frigate", "Shuttle", "Smugglers" or "Suspensor", and we found **no crew figure for a
frigate** in any source. All crew sizes and room lists below are therefore ours.

## Shuttle (Guild lighter): `block_shuttle`

15 x 12 x 26 blocks (x, y, z), 1243 blocks, 4 block entities.

An off-white faceted wedge with a stepped belt, an undercut belly, a raked grey windscreen and trapezoid side windows.

- **Deck 3**: the only deck. Rear ramp and porch at the stern, hold with barrels, four passenger seats along the
  walls, then the cockpit with two seats behind the visor.

| Station | Seat | Controls | Faces |
|---|---|---|---|
| Pilot | 6, 4, 5 | 6, 4, 4 | north |
| Copilot | 8, 4, 5 | 8, 4, 4 | north |
| Passenger | 3, 4, 11 | - | - |
| Passenger | 11, 4, 11 | - | - |
| Passenger | 3, 4, 13 | - | - |
| Passenger | 11, 4, 13 | - | - |

| Room | Standing point |
|---|---|
| Cabin and hold | 7, 4, 16 |

| Source | What it says | How it is used here |
|---|---|---|
| Wiki | `Shield_Wall`: Shaddam IV came down "in a Starship Lighter with a Hutment full of Sardaukar". | The ship is a lighter: it links the ground and the big Guild ship. |
| Wiki | No "Shuttle" page, no size or crew. | Nothing to follow for the plan. |
| Film | Dune: Part Three concept art (private picture): faceted off-white shuttle, stepped belt, undercut belly, grey raked windscreen, roof light strips, pale benches. | Hull, windows, roof lights, light grey seats. |
| Film | A second picture shows a far larger ship, a split double cone. | Not built: it does not fit in 15 x 12 x 26. |
| Ours | - | 2 crew and 4 passengers, one deck, legs, mast, stern ramp (the film ship opens on its side). |

## Atreides frigate: `block_frigate_atreides`

29 x 31 x 62 blocks (x, y, z), 9383 blocks, 29 block entities, 7635 kpg computed.

A tall concrete-grey slab on skids, after the landing ships of the film. The roof climbs by steps to the bow, where two
flared shoulders lean out over the field with the bridge windows at their top. Between them a pale sloping face comes down
to the ramp. Casting joints, water marks and the white hawk on both flanks break up the concrete.

- **Deck 4**: a hold seven blocks high with 24 green seats, engine room aft. The entrance is the ramp under the chin.
- **Deck 12**: mess and a gun post in each shoulder, crew quarters with 6 beds, armoury aft.
- **Deck 18**: council room with its table.
- **Deck 24**: bridge across both shoulders: commander, pilot, copilot, navigator.

The hull of before (25 x 19 x 52) is kept as `block_frigate_atreides_v1`: the mod still recognises ships built with it.

| Station | Seat | Controls | Faces |
|---|---|---|---|
| Commander | 14, 25, 14 | 14, 25, 13 | north |
| Pilot | 14, 25, 10 | 14, 25, 9 | north |
| Copilot | 21, 25, 6 | 21, 25, 5 | north |
| Navigator | 7, 25, 6 | 7, 25, 5 | north |
| Gunner port | 6, 13, 12 | 5, 13, 12 | west |
| Gunner starboard | 22, 13, 12 | 23, 13, 12 | east |

| Room | Standing point |
|---|---|
| Hold | 14, 5, 32 |
| Engine room | 14, 5, 51 |
| Mess | 19, 13, 22 |
| Quarters | 20, 13, 39 |
| Armoury | 14, 13, 50 |
| Council room | 18, 19, 27 |
| Bridge | 17, 25, 17 |

| Source | What it says | How it is used here |
|---|---|---|
| Wiki | `Hawk`: the red (sometimes green) hawk is worn on uniforms and ships. | The banner of the pack, and the films, show a pale eagle on green: that one is used, on both flanks. |
| Wiki | House colours green, black and red. | White hawk on a green field on both flanks, green seats and beds inside. |
| Wiki | `Shield`: ships can carry Holtzman shields. | Not built: there is no matching block. |
| Film | Heavy, sober, concrete-like Atreides ships, taller at the bow, a pale sloping face over the ramp. | Tuff hull in steps, flared shoulders, few openings. |
| Ours | - | Gun posts, all rooms and the crew of 6, casting joints and water marks. |

## Harkonnen frigate: `block_frigate_harkonnen`

43 x 23 x 46 blocks (x, y, z), 6815 blocks, 28 block entities.

A plated egg lying on its side: overlapping dark plates, grey bridge windows, rows of pale spheres under the belly, a ribbed
roller on each side that holds a gunner. No emblem on the hull: none is seen on the ship of the reference.
`block_frigate_harkonnen_v1` is the former hull, same size, with red glass and the ram's head.

The egg of the reference stands **upright**. Inside this footprint (23 blocks high, stations kept in place) it cannot, so the
ship keeps its lying orientation.

- **Deck 4**: hold, entered by a five-wide ramp under the bow.
- **Deck 8**: war room with a table and 4 red seats, a corridor through each roller to its gunner, weapon racks, quarters with 6 beds, tail room free to furnish.
- **Deck 16**: bridge in a closed box behind the grey windows, reached by a ladder from deck 8.

| Station | Seat | Controls | Faces |
|---|---|---|---|
| Commander | 21, 17, 13 | 21, 17, 12 | north |
| Pilot | 19, 17, 11 | 19, 17, 10 | north |
| Copilot | 23, 17, 11 | 23, 17, 10 | north |
| Gunner port | 3, 9, 12 | 2, 9, 12 | west |
| Gunner starboard | 39, 9, 12 | 40, 9, 12 | east |

| Room | Standing point |
|---|---|
| Hold | 21, 5, 16 |
| Great cabin | 21, 9, 9 |
| Quarters | 21, 9, 30 |
| Tail room | 21, 9, 38 |

| Source | What it says | How it is used here |
|---|---|---|
| Wiki | `Crushers`: Harkonnen military ships that join into a larger vessel, among the 2,000 ships used against the Atreides in 10,191. | Reads as an assembly of heavy modules. It does not really join with others. |
| Wiki | House colours blue and orange; the film crest is a black sun. | Orange is kept for the interior lights only. Blue is not used. |
| Film | Two private pictures of a parade. The user and we read them as House Harkonnen (bald crowd, Giedi Prime architecture); **no written source confirms it**. Upright egg, open belly with rows of spheres, two side rollers. | Egg, plates, spheres, rollers, two sunk recesses at the stern. |
| Ours | - | Drives, legs, ramp, all rooms, the gun posts, the crew of 5, and the emblem: ours, not the one of the pictures. |

## Corrino frigate: `block_frigate_corrino`

23 x 28 x 60 blocks (x, y, z), 4396 blocks, 23 block entities.

A pale lance pointed at both ends, with a gold waterline and a stepped tower crowned by gold blades.

- **Deck 4**: small hold, entered by the ramp under the bow.
- **Deck 8**: audience room with a throne and 2 seats, quarters with 6 beds.
- **Deck 12**: guard room with a gunner on each side.
- **Deck 16**: bridge.

| Station | Seat | Controls | Faces |
|---|---|---|---|
| Commander | 11, 17, 28 | 11, 17, 27 | north |
| Pilot | 9, 17, 26 | 9, 17, 25 | north |
| Copilot | 13, 17, 26 | 13, 17, 25 | north |
| Gunner port | 6, 13, 30 | 5, 13, 30 | west |
| Gunner starboard | 16, 13, 30 | 17, 13, 30 | east |

| Room | Standing point |
|---|---|
| Hold | 14, 5, 30 |
| Audience room | 11, 9, 18 |
| Quarters | 11, 9, 41 |
| Guard room | 11, 13, 37 |

| Source | What it says | How it is used here |
|---|---|---|
| Wiki | House colours yellow, black, grey, bronze and gold. | Gold blades and waterline, grey belly, dark floors. |
| Wiki | `Shield_Wall`, `Battle_of_Arrakeen`: the Emperor travels with his Sardaukar. | Guard room between the audience room and the bridge. |
| Film | Smooth, pale, ceremonial Imperial ships. | Quartz decks, symmetrical plan. |
| Ours | - | Lance shape, tower, mane of blades, throne room, crew of 5. |

## Smugglers' freighter: `block_frigate_smugglers`

25 x 14 x 46 blocks (x, y, z), 3592 blocks, 23 block entities.

Unequal modules bolted to a corridor: cockpit off-centre on one side, gun prong on the other, an open cargo deck with a
crane, two different engines, an orange gun blister on the roof.

- **Deck 4**: ramp (three wide) into the corridor; cockpit with 3 seats, bow gun, quarters with 5 beds, hold, engine
  room, open cargo deck with railings.
- **Deck 8**: roof gun in the blister, reached by a ladder.

Five beds for five stations.

| Station | Seat | Controls | Faces |
|---|---|---|---|
| Pilot | 7, 5, 4 | 7, 5, 3 | north |
| Copilot | 4, 5, 4 | 4, 5, 3 | north |
| Captain | 6, 5, 8 | 6, 5, 7 | north |
| Gunner bow | 17, 5, 7 | 17, 5, 6 | north |
| Gunner roof | 12, 9, 24 | 12, 9, 23 | north |

| Room | Standing point |
|---|---|
| Quarters | 6, 5, 21 |
| Hold | 19, 5, 24 |
| Open deck | 6, 5, 33 |
| Engine corridor | 12, 5, 39 |
| Engine room | 20, 5, 36 |

| Source | What it says | How it is used here |
|---|---|---|
| Wiki | No "Smugglers" page and no description of a smuggler ship. | The whole ship is our invention. |
| Film | Worn, mismatched desert machinery. | Dripstone, copper, patches and visible joints. |
| Ours | - | Asymmetry, open deck, crane, crew of 5. |

## Troop transport (Sardaukar or Harkonnen): `block_troop_transport`

35 x 22 x 51 blocks (x, y, z), 8873 blocks, 36 block entities. The first version, 25 x 18 x 41, is kept as `block_troop_transport_v1`: a transport
already built from it still folds into its kit, and the decor of the battle of Rakis is copied from it.

A wide, low gem after the troopship: roof and keel each rise to a ridge, both ends are cut in triangles, dark beams run along every edge.
A red slot and two pairs of lamps on the flat bow, thin copper veins on the plates, two ribbed drums on each flank, three drives across the stern.

- **Deck 4**: troop deck, 18 seats facing each other, bow ramp, yellow and black lane to the stairs, stores aft.
- **Deck 8**: gun deck with a gunner on each side, 10 more trooper seats, 12 bunks on two levels, mess.
- **Deck 12**: bridge behind the red slot, staff room with a table. Stairs are three wide.

| Station | Seat | Controls | Faces |
|---|---|---|---|
| Commander | 17, 13, 14 | 17, 13, 13 | north |
| Pilot | 15, 13, 10 | 15, 13, 9 | north |
| Copilot | 19, 13, 10 | 19, 13, 9 | north |
| Gunner port | 5, 9, 17 | 4, 9, 17 | west |
| Gunner starboard | 29, 9, 17 | 30, 9, 17 | east |
| Trooper | 11, 5, 16 | - | - |
| Trooper | 11, 5, 18 | - | - |
| Trooper | 11, 5, 20 | - | - |
| Trooper | 11, 5, 22 | - | - |
| Trooper | 11, 5, 24 | - | - |
| Trooper | 11, 5, 26 | - | - |
| Trooper | 11, 5, 28 | - | - |
| Trooper | 11, 5, 30 | - | - |
| Trooper | 11, 5, 32 | - | - |
| Trooper | 23, 5, 16 | - | - |
| Trooper | 23, 5, 18 | - | - |
| Trooper | 23, 5, 20 | - | - |
| Trooper | 23, 5, 22 | - | - |
| Trooper | 23, 5, 24 | - | - |
| Trooper | 23, 5, 26 | - | - |
| Trooper | 23, 5, 28 | - | - |
| Trooper | 23, 5, 30 | - | - |
| Trooper | 23, 5, 32 | - | - |
| Trooper | 12, 9, 8 | - | - |
| Trooper | 12, 9, 10 | - | - |
| Trooper | 12, 9, 12 | - | - |
| Trooper | 12, 9, 14 | - | - |
| Trooper | 12, 9, 16 | - | - |
| Trooper | 22, 9, 8 | - | - |
| Trooper | 22, 9, 10 | - | - |
| Trooper | 22, 9, 12 | - | - |
| Trooper | 22, 9, 14 | - | - |
| Trooper | 22, 9, 16 | - | - |

| Room | Standing point |
|---|---|
| Troop deck | 17, 5, 26 |
| Gun deck | 26, 9, 17 |
| Dormitory | 24, 9, 26 |
| Mess | 21, 9, 40 |
| Staff room | 20, 13, 34 |

| Source | What it says | How it is used here |
|---|---|---|
| Wiki | `Desert_War`, `Thufir_Hawat`: a troop carrier with about 300 Sardaukar was destroyed by a Fremen ornithopter. | Function of the ship. Reduced to 28 seats and 12 bunks at our scale. |
| Wiki | `Battle_of_Arrakeen`: Fremen boarded captured Sardaukar ships under Atreides banners. | No fixed crest on the hull, so it can change hands. |
| Film | The Sardaukar troopship: a faceted hull wider than it is high, triangular cuts at both ends, beams along the edges, drums on the flanks. | Shape and proportions of the hull. |
| Ours | - | Capacity, side guns, dormitory, mess, staff room, tuff and deepslate faces, red slot, lane on the troop deck. |

## Guild heighliner (docking hall section): `block_heighliner`

53 x 41 x 91 blocks (x, y, z), 31030 blocks, 4 block entities.

**Only a section is built**: the docking hall and what lies around it. A whole heighliner is far too large. It is a fixed
place and must not be assembled. It is an oval tunnel with ring ribs, open to the north, closed at the south end.

- **Ground**: nine-wide stairs up to the mouth.
- **Deck 8**: docking hall, about 27 wide, 62 long and 25 high, with lights along the pad. The smugglers' frigate
  fits inside by calculation; this is the only frigate checked. The Atreides frigate is now too tall for it.
- **Deck 16**: balcony at the end of the hall (two flights of stairs), a passenger gallery along each side with bays
  over the hall and orange portholes, and the Navigator's chamber behind the balcony: an orange tank with a pale figure
  in it, one attendant seat and two Steersman seats, barrels.

The file also holds the air of the hall (about 130,000 entries, 359 KB) so that placing it clears the terrain inside.

| Station | Seat | Controls | Faces |
|---|---|---|---|
| Navigator (attendant seat) | 26, 17, 76 | 26, 17, 77 | south |
| Steersman | 22, 17, 76 | 22, 17, 77 | south |
| Steersman 2 | 30, 17, 76 | 30, 17, 77 | south |

| Room | Standing point |
|---|---|
| Docking hall | 31, 9, 45 |
| Gallery port | 5, 17, 45 |
| Gallery starboard | 47, 17, 45 |
| Balcony | 31, 17, 71 |
| Chamber | 36, 17, 81 |

| Source | What it says | How it is used here |
|---|---|---|
| Wiki | `Heighliner`: immense Guild ship carrying many thousands of passengers, whole fleets and cargo. | Hall large enough for a frigate, passenger galleries. |
| Wiki | `Heighliner`: cylindrical in the 1984, 2000 and 2021 versions; in 2021 an ovoid cylinder that acts as a tunnel between two points. The Encyclopedia has it globular. | 2021 version: an oval tunnel. |
| Wiki | `Heighliner`: piloted by Navigators and Steersmen. | One Navigator chamber, two Steersman stations. |
| Wiki | `Spacing_Guild`: Navigators are deformed and depend on spice; the Guild holds the monopoly on space travel. | Orange spice-gas tank, pale figure. Only the Guild crosses space. |
| Film | Plain, worn, huge tube; the black mouth is the main feature. | Dark bevelled lip, plain hull with rings. |
| Ours | - | Closed south end, balcony, seats, all dimensions. |

## Fremen and Bene Gesserit: no frigate, another ship

- **Fremen**: the wiki gives them no frigate. In `Battle_of_Arrakeen` they use captured Sardaukar ships. Their own ship is
  the assault transport of the film *Part Three*: [BLOCK_FREMEN.md](BLOCK_FREMEN.md).
- **Bene Gesserit**: the wiki gives them no ship class of their own. The Reverend Mother Mohiam travels by heighliner, and
  the no-ship of the late books is stolen Ixian technology. Their own ship is the one seen on Wallach IX in the series
  *Dune: Prophecy*: [BLOCK_BENE_GESSERIT.md](BLOCK_BENE_GESSERIT.md).

## Known limits

- Not tested in the game: placement, glue, assembly, lift, balance, Create seats on a moving ship, several players aboard.
- No engine, propeller, balloon or levitite is included. The glowing drives are decoration.
- The guns are decoration too: a gunner has a seat and a free cell, not a weapon.
- The Harkonnen ram is distorted by the curve of the flank.

## Retouch of the hulls: what moved

No station (seat or control), size, file name or orientation changed on any of these ships, and the heighliner file is the
same byte for byte. On the shuttle the stern ring is gone; the ramp is still at the stern.

## Rebuild

```
python tools/gen_block_frigates.py                        # all ships
python tools/gen_block_frigates.py --only shuttle         # one ship
python tools/gen_block_frigates.py --only shuttle --plan 3   # text map of a deck
```
