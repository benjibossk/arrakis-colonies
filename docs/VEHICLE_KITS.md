# Vehicle kits

Code: `mods-src/dune-vehicles`. Numbers and rules live in `KitRules.java` (tested by `tools/test_kits.js`).

## What exists

| Kit | Sandbike | Buggy | Effect |
|---|---|---|---|
| `kit_bag` | yes | yes | nine more trunk slots |
| `kit_tank` | yes | yes | tank 24 000 -> 32 000 |
| `kit_armor` | no | yes | health 40 -> 55, 15 % less damage, burns 20 % more, worm sign +1 |
| `kit_engine` | yes | no | speed x17/15, burns 30 % more, worm sign +1 |

The other vehicles have no slot yet. Fitted kits are saved as `Kits` (list of ids) on the entity and in the item's
custom data, and each shows as a bone `kit_<id>` of the model.

## Today: by hand

Right-click the vehicle with the kit. Sneak and right-click with an item of the tag `dune_vehicles:kit_tool`
(the Create wrench) to take the last one off. A loaned (invulnerable) vehicle refuses both.

## Later: the mechanic's garage (MineColonies), not written

The garage must go through `VehicleKits`, never through the entity:

- `VehicleKits.install(vehicle, Kit.of("tank"))` returns `FITTED`, `ALREADY`, `NO_SLOT` or `LOANED`. The caller
  takes the kit item only on `FITTED`.
- `VehicleKits.remove(vehicle, kit)` returns the kit item to hand back, or an empty stack if it cannot come off
  (loaned, not fitted, or more fuel than the plain tank holds). An emptied bag loses nothing: what does not fit
  stays on the ground next to the vehicle.

Neither method touches an inventory, so the garage can take the kit from its own racks.

Planned levels (decided, not coded): 1 sandbike, 2 buggy, 3 kits, 4 ornithopter, 5 tanks and armed ships. When the
garage takes over, the level check belongs to the garage; decide then whether the right-click stays.

## Fuels

`data/dune_fuel/dune_fuels/default.json` gives the worth of each fuel; a line names an `item` or a `tag`.
To add a fuel without code, put an item in `#dune_fuel:vegetable_fuel` (ground engines and the shuttle, 4 800) or
`#dune_fuel:refined_spice` (every engine and ship, 6 000), or a fluid in the fluid tag
`#dune_fuel:vegetable_fuel` so that a spout fills the seed oil can with it. A fuel worth another figure needs its own
line in a datapack. A container is given back when the item has a crafting remainder (a bucket, the can).

## Sizes

Length x width x height of the model in blocks, without kits, next to a player of 1.8 blocks. The collision box is square.

| Vehicle | Model | Collision box (width x height) |
|---|---|---|
| Sandbike | 3.67 x 2.26 x 1.70 | 1.7 x 1.2 |
| Buggy | 5.19 x 3.59 x 2.6 (2.94 with the gun mount) | 2.75 x 2.5 |
| Groundcar | 5.10 x 2.32 x 1.93 | 3.0 x 2.0 |
| Royal Cart | 4.73 x 2.98 x 3.50 | 3.0 x 3.5 |
| Suspensor sled | 5.38 x 2.53 x 2.25 | 2.4 x 1.9 |
| Suspensor scarab | 4.86 x 2.62 x 2.48 | 2.75 x 2.5 |

A garage door needs 4 blocks of width and 3 of height for the buggy, and 6 of depth: its hull runs about 1.2 blocks past the collision box at each end (1.1 for the groundcar).
