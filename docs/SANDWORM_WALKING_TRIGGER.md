# Sandworm Walking Trigger & Rhythm Mechanics

This note records the verified sandworm spawn trigger mechanics when walking, running, or placing thumpers on desert sand in Arrakis Colonies.

## Rhythm Noise Calculations (`server/kubejs/server_scripts/dune_survival.js`)

1. **Terrain Check (`onSand`)**: Checks if the player is standing on desert sand (`minecraft:sand`, `minecraft:red_sand`, `dunemm:spice_sand`, `dunemm:rocksand`, `dune:drum_sand`, `dune:soft_sand`) with sky visibility.
2. **Step Rhythm Tracking (`sandRhythm`)**, once per second:
   - Standing still (less than 0.5 block in the second): -2.
   - Crouching while moving: -1.
   - Walking straight (turn under about 15 degrees): +1. Turning more than about 29 degrees (zigzag): -1. In between: 0.
   - Sprinting adds +2, being in the air (`!p.onGround()`) adds +2, on top of the line above. A sprinting zigzag still makes +1.
   - Off the sand, or under a roof: -2.
   - The count goes back to 0 while a worm is on its way, and stays there during the rest time below; but every step in rhythm tells that worm where the player is.
3. **Worm Summon Thresholds**:
   - **Warning Threshold (Noise >= 12)**: Player receives a yellow warning status (`surv.steps_regular`).
   - **Attack Threshold (Noise >= 20)**: Rhythm noise resets to 6, alerts player (`surv.steps_heard`), and calls a sandworm (`callWorm(p, 'walk')`).
   - **Delay (`WORMSIGN.walk`, 40 seconds)**: a wake is seen coming from about 500 blocks away and strikes at the end of that time. See "Worm sign" below. A player who stays 10 seconds on rock or under a roof is safe (`surv.worm_lost`); a jump does not count as leaving the sand.
   - **Rest (`WORM_REST`, 60 seconds)**: After a worm has surfaced, no other one is called for that player for one minute, whatever the cause.
4. **Drum Sand & Soft Sand**:
   - **Drum Sand (`dune:drum_sand`)**: Un-crouched movement produces a loud bassdrum sound and triggers `callWorm(p, 'walk')` (with a 60-second cooldown per player). The same 40 seconds apply.
   - **Soft Sand (`dune:soft_sand`)**: Applies Slowness III (including while crouching) and Mining Fatigue I unless crouching.
5. **Holtzman Shield & Thumper Interaction**:
   - **Holtzman Shield**: Carrying the shield in the inventory is enough (it does not have to be active): on sand it has a 20% chance every 20 seconds to vibrate and call a sandworm (`callWorm(p, 'walk')`).
   - **Thumper (`dune_worms:thumper`)**: Tested in game: a running thumper calls a worm. It used to be unreliable because the worm could appear outside the simulated area; fixed in #94.
6. **Worm Sign Gauge (`dune_worms`)**:
   - The `dune_worms` mod has its own worm sign gauge, separate from the `sandRhythm` tracking above, and it can also summon a worm.
   - The vehicles of the pack (`VehicleEntity.java`: buggy, sandbike) are heard while they roll on any block of the tag `dune_vehicles:heard_sand` (all the sands, drum sand and soft sand included), and for half a second after the last move the server received. Stopped, without a driver, or on rock, they are silent.
   - With a current jar it goes through `callWorm` like the others (`WormWakes.setCaller`): 40 seconds on foot, 60 at the wheel.
   - Crafts built with Create Aeronautics (`Crafts.java`, `SableCrafts.java`, rules in `CraftRules.java`): their seat never moves in the world, so the craft itself is asked, once per second for its height, the sand below and its engine, and on every tick for its speed. Rolling on sand adds the vehicle multiplier (4 per tick, minus 1 of decay, so about 900 in 15 seconds) to everybody aboard. In flight nothing counts, not even a run on the deck. Take-off, landing and engine go through `dune_noise_crafts.js`. Without Sable, nothing of this is loaded. Covered by `tools/test_worm_crafts.js`, and played on the dedicated server with a car and a balloon.
7. **Worm Sign (`dune_wormsign.js`, `WormWakes.java`)**:
   - All delays are in the table `WORMSIGN`: seconds between the alert and the strike, blocks covered in sight, and how far from the last noise the worm still finds its prey.

     | Trigger | Seconds | Blocks covered |
     |---|---|---|
     | On foot, drum sand, shield, spice blow | 40 | 360 |
     | Ground vehicle on the move | 60 | 500 |
     | Take-off | 45 | 400 |
     | Engines left running | 60 | 500 |
     | Landing | 90 | 700 |
     | Drill at work | 120 | 900 |
     | Patrol harvester | 270 | 1900 |

   - The wake is a point on the server: no entity, no chunk loaded. Players in range get its place twice a second and their client draws the crest, the plume of dust, the rumble and the tremor. Beyond the render distance it is drawn at the edge of it, in the right direction.
   - About 120 blocks from its prey (more for the largest) it becomes a real worm, which swims the rest of the way.
   - It heads for the last noise heard. It gives up when the player spends 10 seconds out of its reach (rock, roof, base, altitude), or is more than 40 blocks from that noise when it arrives (96 for a drill). Rhythmic steps, an active shield, engines and moving vehicles are heard; crouching and zigzag walking are not.
   - Thumpers are not concerned: the mod calls their worm as before, for those who want to ride it.
   - Operators: `/dune_wormsign walk|drive|takeoff|engine|land|drill` calls one on yourself, `/dune_wormsign stop` sends them all away, `/dune_harvest sign` brings the current patrol to worm sign.
