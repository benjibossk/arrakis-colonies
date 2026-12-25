# Ship of the Sisterhood

One ship made of real blocks: the black ship that lands on Wallach IX in the series *Dune: Prophecy*. Same rules as the [other block-built flyers](BLOCK_FLYERS.md).

- Structure: `server/kubejs/data/dune/structure/block_bene_gesserit_ship.nbt`, flown as `dune_ships:sisterhood_ship`
- Generator: `python tools/gen_block_bene_gesserit.py [--sheets directory]` (set `DUNE_CLIENT_DIR`; `DUNE_MODS_DIR` if the mods are elsewhere). It reuses the helpers of `tools/gen_block_flyers.py`. Same input, same bytes.
- Checks: `tools/ship_check.py`, run before the file is written: 0 errors.

Assembled, flown from the keyboard, landed and folded in the game (one player). Beds and seats have not been tried one by one.

| Ship | Size x, y, z | Blocks | Mass (kpg) | Block entities | Crew |
|---|---|---|---|---|---|
| `block_bene_gesserit_ship` | 17 x 19 x 63 | 3751 | 3158 | 23 as counted, 12 of them plain bookshelves that are not real ones | 2 crew, 9 sisters |

The nose points to -z, coordinates are counted from the corner of the structure.

## What is on board

- **Front**: a ramp 9 blocks wide and the rounded mouth in its thick lip. The narrow band above it is the window of the cockpit.
- **Hall** (lower deck): ribs that meet under the ceiling, a dark red path, six seats: (3, 3) and (13, 3) at z = 10, 14, 18. 4.5 blocks of headroom.
- **Stairs** in the middle, with a passage on each side to the stores and the two drives, copper plates at (5, 3, 31) and (11, 3, 31).
- **Cockpit** (upper deck): steering wheel (6, 9, 6), pilot (6, 9, 7), throttle lever (10, 9, 6), copilot (10, 9, 7).
- **Room of the Reverend Mother**: her seat (8, 9, 18) faces the seat of the one who is tested (8, 9, 14), with the table of the box between them. Books along the walls, a lectern.
- **Cells** at the stern: two beds, stores, a seat for prayer (8, 9, 32).

## What comes from the series and what does not

| Point | Status |
|---|---|
| Short black cowl, rounded mouth in the nose with a thick lip, broad ramp, swept fins above and below the stern, long thin needles in pairs, small lights on the back, dark ribbed hall | Seen in the published design work: [Art Directors Guild](https://assets.adg.org/media/submissions/2024-11-20_17-28-33/Concept_to_Production_DuneProphecy_201124.pdf) and [The Art of VFX](https://www.artofvfx.com/) |
| Four needles | Two are visible on the side that is shown; the other side is mirrored |
| Proportions | Estimated from silhouettes; no official size was found |
| Grey lip and fins | Ours: lighter than in the pictures, so that the shape reads against a black hull |
| Upper deck, cockpit, test room, cells, crew | Our invention, no picture of them |
| Used in the time of Paul | Ours: the series takes place some ten thousand years earlier |
