---
name: dune-vehicles
description: Generate the vehicles and ships of Arrakis Colonies - drivable entities (sandbike, buggy, ornithopter) and block-built ships, harvesters, carryalls and thopters. Use to add, redraw or fix a vehicle, or to place a wreck or a landed ship in a structure.
---
# Vehicles

Boards first: skill `dune-reference-boards` (side, front, top, cockpit, landing gear, size next to a person).

## A. Drivable entity (mod `mods-src/dune-vehicles`)
- Shape: `tools/vehicles_mod_models.py`, with `Model`, `bone`, `cube`, `wheel`. 16 px = 1 block; axes r (right), u (up), f (front). Put every moving part (wing, wheel, leg, rotor) in its own bone with its pivot on the hinge.
- Export and preview: `python tools/vehicles_mod_assets.py [preview folder]`.
- Suspensor van, shuttle, spotter: `tools/vehicles_mod_floaters.py` (shells cut from a volume, `vehicles_mod_voxel.py`). A hull longer than its box: `HullRules.java`, checked against the model by `tools/test_floaters.js`.
- Names, recipes: `tools/vehicles_mod_data.py` (all 11 languages).
- Check in game: seat height, view from the seat, collision box, wings or wheels turning the right way, look from 60 blocks.

## B. Block-built (static, or for structures)
- `tools/voxkit.py`: draw with signed distances (`V.sculpt`), choose blocks by family, use `sym` for symmetry, `save` for the `.nbt`.
- `gen_harvesters.py`, then `gen_thopters.py` (it reads the first), `gen_ships.py`. Order, sizes and markers: `docs/SHIPS.md`.
- Render before starting the game: `tools/iso_nbt.py` or `tools/render_nbt.py`.

## Rules
1. Silhouette first, in one colour. If the machine is not recognisable in black, details will not save it.
2. Real scale: a harvester is a building, a thopter carries four people, a frigate covers a village.
3. One machine per House is a variant of masses and of palette, not only a repaint.
4. Interiors where a player can enter: way in, light, a chest, nothing blocking the head.
5. Wrecks come from the same generator (cut, tilted, half buried), never a second drawing.
6. Commit the generator with what it generated.
