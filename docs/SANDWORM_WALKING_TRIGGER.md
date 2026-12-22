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
   - The count goes back to 0 while a worm is on its way, and stays there during the rest time below.
3. **Worm Summon Thresholds**:
   - **Warning Threshold (Noise >= 12)**: Player receives a yellow warning status (`surv.steps_regular`).
   - **Attack Threshold (Noise >= 20)**: Rhythm noise resets to 6, alerts player (`surv.steps_heard`), and calls a sandworm (`callWorm(p, 45)`).
   - **Delay (`WORM_DELAY`, 6 seconds)**: The ground rumbles first, then the worm surfaces 45 blocks away. A player who has reached rock or a roof by then is safe (`surv.worm_lost`); a jump does not count as leaving the sand.
   - **Rest (`WORM_REST`, 60 seconds)**: After a worm has surfaced, no other one is called for that player for one minute, whatever the cause.
4. **Drum Sand & Soft Sand**:
   - **Drum Sand (`dune:drum_sand`)**: Un-crouched movement produces a loud bassdrum sound and triggers `callWorm(p, 45)` (with a 60-second cooldown per player). The 6-second delay applies.
   - **Soft Sand (`dune:soft_sand`)**: Applies Slowness III (including while crouching) and Mining Fatigue I unless crouching.
5. **Holtzman Shield & Thumper Interaction**:
   - **Holtzman Shield**: Carrying the shield in the inventory is enough (it does not have to be active): on sand it has a 20% chance every 20 seconds to vibrate and summon a sandworm within 45 blocks (`callWorm(p, 45)`).
   - **Thumper (`sandworm_mod:thumper`)**: Tested in game: a running thumper calls a worm. It used to be unreliable because the worm could appear outside the simulated area; fixed in #94.
6. **Worm Sign Gauge (`sandworm_mod`)**:
   - The `sandworm_mod` mod has its own worm sign gauge, separate from the `sandRhythm` tracking above, and it can also summon a worm.
