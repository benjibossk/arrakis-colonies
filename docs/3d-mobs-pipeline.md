# Stylised 3D mob pipeline (Dune modpack, MC 1.21.1 NeoForge)

Written on 2026-12-19 from web research. Nothing is installed and no version has been checked against the jars: verify before installing. Everything is done on D: (C: is full).

## 1. Recommended tools (in priority order)

1. **blockbench-mcp-plugin, headless server** (jasonjgardner, GPL-3.0). It works without Blockbench and accepts several agents in parallel.
   - Repo: https://github.com/jasonjgardner/blockbench-mcp-plugin
   - Prerequisites: Node 23.6 or newer, plus a GPU for rendering (WebGPU/Dawn).
   - `mkdir models <cache folder>`
   - `setx BB_RENDER_HOME <cache folder>`: the cache is about 130 MB and would otherwise go to %LOCALAPPDATA%, on C:.
   - `claude mcp add bbmodel --transport stdio -- cmd /c npx -y github:jasonjgardner/blockbench-mcp-plugin --root models`
   - Tools provided:
     - `bbmodel_create` and `bbmodel_edit` to build;
     - `bbmodel_add_texture` to add a texture;
     - `bbmodel_validate` checks the GeckoLib rules and symmetry;
     - `bbmodel_contact_sheet` and `bbmodel_render` produce a PNG sheet;
     - `bbmodel_export_bedrock_geometry` and `bbmodel_export_bedrock_animation` export for GeckoLib 4.
   - Subagents without MCP: go through `headless/call.ts`.
2. **Skills from the same team**: https://github.com/jasonjgardner/blockbench-mcp-project (also on skills.sh). These are modelling, texture and animation prompts. Read them, then copy them into `<repository root>/.claude/skills/` (at project level, not on C:).
3. **Blockbench desktop**, optional, for visual control or the HTTP plugin.
   - Download from https://www.blockbench.net/downloads and install (`<Blockbench folder>`).
   - Add the GeckoLib Animation Utils plugin (File > Plugins).
   - For the MCP plugin: File > Plugins > Load from URL `https://jasonjgardner.github.io/blockbench-mcp-plugin/mcp.js`, then `claude mcp add blockbench --transport http http://localhost:3000/bb-mcp`. One agent at a time.
   - Alternative that natively handles the `geckolib_model` format: https://github.com/sosadly/blockbench-mcp (git clone on D:, `npm install`, `npm run build`, `claude mcp add`).
4. **In-house Python/PIL texture generator** (to be written: `tools/tex_paint.py`).
   - It follows the fixed matrices and palettes model of the `game-assets` skill from opusgamelabs/game-creator (skills.sh).
   - No paid API and no Aseprite needed.
5. **Keep the existing tools**: `tools/geo_render.py` as a second check, and add the QA checks of §4 to it. `tools/sandworm_model.py` will eventually be replaced by bbmodel.
6. **References to read**:
   - https://github.com/shrimpwagon/ai-minecraft-mobs-creator: AI-generated mob for NeoForge 1.21.1;
   - https://github.com/chouzz/minecraft-mod-dev.

## 2. Getting it in game, mob by mob

| Mob | Recommended route | Fallback |
|---|---|---|
| Sandworm | Override sandworm_mod's assets via a resource pack in `pack/`: replace geo, animation and texture while **keeping the bone names** of its animation controller (extract them from the jar first) | New EntityJS mob |
| Muad'dib (mouse) | **EntityJS** (https://modrinth.com/mod/entityjs, 1.21.1 NeoForge build): script in `kubejs/startup_scripts/`, assets in `kubejs/assets/dune/{geo,animations,textures}` | Easy Model Entities (.bbmodel) |
| Harkonnen | Easy NPC 6.22, player model + 64x64 skin + armour layers (dialogues and trading) | Remodel the pillagers with EMF 3.0.12 and ETF (client pack) |
| Sardaukar | Same as Harkonnen. Taller silhouette via `inflate` overlay | Vindicator via EMF/ETF |
| Fremen | Easy NPC + skin. Cape and hood as overlay cubes | Husk via EMF/ETF, or EntityJS if we want a real GeckoLib model |

To check before installing:

- Does EntityJS 1.21.1 depend on LioLib (a GeckoLib fork) or on GeckoLib 4.9.6? If LioLib, test coexistence in a dev instance.
- Easy NPC requires Easy Model Entities 2.4.0 or newer: check that this version exists for 1.21.1.
- Which ETF build matches EMF 3.0.12.
- Easy NPC does not load GeckoLib geo.json: a custom model must be an existing entity that extends PathfinderMob.

## 3. Art rules

### Geometry

- 1 px = 1/16 of a block. Integer sizes and pivots (0.5 only for centring).
- Cube count:
  - humanoid: 12 to 30;
  - mouse: 8 to 15;
  - worm: 60 to 150, in repeated segments.
- Humanoids keep the player skeleton (head 8x8x8, body 8x12x4, limbs 4x12x4). Style comes from `inflate` overlays of 0.25 to 0.5, not from distorted proportions.
- Silhouette first: each faction must be recognisable in black at 32 px tall.
  - Harkonnen: massive, +2 px shoulder pads, shaved skull or visor.
  - Sardaukar: tall (legs +1 to 2 px), robe panels, crested or slit helmet.
  - Fremen: slim, hood, nose tube, cape bone on the back, krys at the hip.
  - Muad'dib: big ears, head about 40% of the volume, 3 to 4 bone tail.
- Worm:
  - 10 to 20 chained segments, from radius 1.0 at the head down to 0.4 at the tail;
  - rings 1 to 2 px wider than the body;
  - 3 to 4 petal jaws;
  - 1x1x3 teeth turned inward;
  - rotations of 22.5° or 45° only.
- Bones: root > body > (head > jaw/ears), arms, legs, tail_1..n, cloak. The root is at 0,0,0 at the feet.

### Texture

- 16 px per block everywhere.
  - 64x64 for humanoids and the mouse;
  - 128x128 for large mobs;
  - 256x256 for the worm.
- Palettes of 4 to 6 ramps of 3 to 5 tones. Shadows lean cool, highlights lean warm yellow.
  - Sand: #E8C27A #D4A55A #B07D3E #7A5228 #4A3018
  - Stillsuit: #6B5A48 #4E4236 #34291F, emissive eyes #3A7BFF
  - Harkonnen: #2A2A2E #1A1A1C #555560, accent #8B1A1A
  - Sardaukar: #4A4038 #6E6255, armour #5C6670
  - Worm:
    - skin #8A7560 to #5E4C3A;
    - mouth #C46A4A to #6B2A20;
    - teeth #EDE4D0.
- Top lighting. Each face has:
  - a one-tone gradient at top and bottom;
  - a darker 1 px outline;
  - a lighter 1 px edge on the top ridges.
- 5 to 15% dithering with neighbouring ramp tones only. No random noise or smooth gradient. Alpha at 0 or 255 only.
- The strongest contrast goes on the face and eyes.
- For emissive, add `<name>_glowmask.png` (AutoGlowingGeoLayer).

### Animation

- Animation set:
  - idle looping 2 to 4 s;
  - walk;
  - attack 0.4 to 0.8 s;
  - hurt;
  - death.
  - For the worm in addition: burrow, emerge, swim.
- Idle: breathing (scale y at 1.02), head sway of ±3°, blink every 3 to 5 s, slow sine on the tail and cape.
- Chains: a phase shift of 0.08 to 0.15 s per segment and an amplitude that grows toward the end. In Molang: `math.sin((query.anim_time - i*0.1)*360*f)*A*(1+i*0.1)`.
- Attacks: anticipation over 30%, strike over 10% (ease-out), return over 60% with a slight overshoot.
- Walking: arms opposite the legs at ±25-35°, two bounces per cycle.
- Molang for loops, keyframes for attacks and death. At least 5° for a rotation to be visible.
- Reference mods (local study of their jars, never redistributed):
  - Mowzie's Mobs: animation;
  - Alex's Mobs: palettes;
  - Cataclysm: emissive;
  - Ice and Fire: segmented bodies;
  - Fresh Animations: idle life.

## 4. Automatic QA checks (to add to geo_render.py and bbmodel_validate)

1. Origins and sizes integer or half-integer, UVs within the texture bounds.
2. No UV overlap, except deliberate mirroring.
3. At most 24 colours per texture, ramps monotonic in luminance.
4. Black silhouettes from front, side and 3/4 at 64 px.
5. View sheet (front, side, back, 3/4, top) and GIF of the idle and walk.
6. Bone names match the animation, no orphan bone.
7. Uniform texel density.

## 5. Step-by-step plan for Claude

1. Install the headless MCP server and set BB_RENDER_HOME, with the user's agreement. Read the blockbench-mcp-project skills.
2. Extract the geo, animations and bone names from the sandworm_mod jar, then store them in `refs/`.
3. Write a parts table per mob (bones, cubes, sizes, palette) in `research/`.
4. Worm first:
   - `bbmodel_create` (bedrock/GeckoLib format);
   - `tex_paint.py` for the texture, then `bbmodel_add_texture`;
   - `bbmodel_validate`, then `bbmodel_contact_sheet`;
   - fix and repeat until the QA list passes;
   - have the user validate the sheet.
5. Export the geometry and animation to the override resource pack, then test in game with a screenshot.
6. Muad'dib: check EntityJS's dependencies, then do the startup script and the KubeJS assets, with the same cycle.
7. Factions:
   - 64x64 skins generated with PIL from the palettes, then Easy NPC;
   - if too flat, bbmodel overlays via Easy Model Entities, or EMF/ETF remodelling.
8. Each mob ships with its sheet, its GIF and an in-game screenshot. One commit per mob.
