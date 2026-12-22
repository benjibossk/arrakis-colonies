# Sandworm Walking Trigger & Rhythm Mechanics

This note records the verified sandworm spawn trigger mechanics when walking, running, or placing thumpers on desert sand in Arrakis Colonies.

## Rhythm Noise Calculations (`server/kubejs/server_scripts/dune_survival.js`)

1. **Terrain Check (`onSand`)**: Checks if the player is standing on desert sand (`minecraft:sand`, `minecraft:red_sand`, `dunemm:spice_sand`, `dunemm:rocksand`, `dune:drum_sand`, `dune:soft_sand`) with sky visibility.
2. **Step Rhythm Tracking (`sandRhythm`)**:
   - Walking straight without turning: Adds +1 rhythm noise per second.
   - Sprinting on sand: Adds +2 rhythm noise.
   - Jumping / in air (`!p.onGround()`): Adds +2 rhythm noise.
   - Crouching / standing still / turning (zigzagging): Subtracts -1 or -2 rhythm noise.
3. **Worm Summon Thresholds**:
   - **Warning Threshold (Noise >= 12)**: Player receives a yellow warning status (`surv.steps_regular`).
   - **Attack Threshold (Noise >= 20)**: Rhythm noise resets to 6, alerts player (`surv.steps_heard`), and summons a sandworm within 30 blocks (`callWorm(p, 30)`).
4. **Drum Sand & Soft Sand**:
   - **Drum Sand (`dune:drum_sand`)**: Un-crouched movement produces a loud bassdrum sound and triggers `callWorm(p, 30)` immediately (with a 60-second cooldown per player).
   - **Soft Sand (`dune:soft_sand`)**: Applies Slowness III (including while crouching) and Mining Fatigue I unless crouching.
5. **Holtzman Shield & Thumper Interaction**:
   - **Holtzman Shield**: Carrying the shield in the inventory is enough (it does not have to be active): on sand it has a 20% chance every 20 seconds to vibrate and summon a sandworm within 45 blocks (`callWorm(p, 45)`).
   - **Thumper (`sandworm_mod:thumper`)**: Tested in game: a running thumper calls a worm. It used to be unreliable because the worm could appear outside the simulated area; fixed in #94.
6. **Worm Sign Gauge (`sandworm_mod`)**:
   - The `sandworm_mod` mod has its own worm sign gauge, separate from the `sandRhythm` tracking above, and it can also summon a worm.
