# House colony styles for MineColonies: research and specification

Scope: what a MineColonies style pack must contain so that each of the six Houses (Atreides, Harkonnen, Corrino, Fremen, Smugglers, Bene Gesserit) can have its own colony architecture. No building has been made for this document.

Evidence labels, used everywhere below and in `buildings.json`:

| Label | Meaning |
|---|---|
| code | read in the decompiled jars: MineColonies 1.1.1451-1.21.1-snapshot, and the Structurize and Domum Ornamentum jars of the pack |
| shipped | measured on the 23 styles inside the MineColonies jar (9454 blueprints, all parsed). A habit of the authors, not proof that the game requires it |
| wiki | minecolonies.com/wiki, tutorials "schematics", "schematic-design" (first 100k of 543k characters only), "style-packs", "advanced" |
| repo | files of this repository |
| unverified | inferred or not tested; nothing in this document was tested in a running game |

When the wiki and the jar disagree, the jar wins. The disagreements are in section 9.

## 1. Summary

| Item | Value |
|---|---|
| Hut ids in the mod | 55 |
| Huts that need their own blueprints | 50 (excluded: postbox and stash, placed inside other huts; largequarry, no shipped blueprint) |
| Hut blueprints for a complete style | 246 (48 huts x 5 levels, tavern x 3, gatehouse x 3) |
| Mandatory companions | 8 mineshaft nodes + 1 supply camp |
| Minimum viable style | 12 huts, 58 hut files + 9 companions = 67 files |
| First playable slice | the same 12 huts at level 1 + 9 companions = 21 files |
| Full proposal per House | 281 files (67 minimum, 146 progress, 68 optional) |
| Six Houses | 402 minimum, 1278 with progress, 1686 complete |
| Largest risk | volume and visual quality, then materials on Arrakis (wood, water), not the file format |

## 2. Buildings

Priority 1 = minimum viable, 2 = needed to progress, 3 = optional. The priority is a recommendation of this document. "Unlock" is the building the default research asks for; the repository does not override MineColonies research [repo]. Block counts exclude air and substitution blocks; footprints and counts are medians and only a sizing guide.

### 2.1 Priority 1

| Building (hut id) | Path without level | Levels | Job | Unlock | Median footprint x,y,z | Blocks L1 / last | Functional content per level N | Shipped in |
|---|---|---|---|---|---|---|---|---|
| townhall | `fundamentals/townhall` | 1-5 | none (colony founding) | none found | 31x28x26 | 950 / 4023 | anchor only, nothing else found | 23/23 |
| builder | `fundamentals/builder` | 1-5 | builder | none found | 14x16x14 | 306 / 910 | racks: >=1 per level [wiki]. builder level caps the level of everything else it builds | 23/23 |
| residence | `fundamentals/residence` | 1-5 | none (housing) | none found | 14x16x15 | 399 / 1246 | beds: N [code]. anchor block is blockhutcitizen | 23/23 |
| farmer | `agriculture/horticulture/farmer` | 1-5 | farmer | none found | 16x16x18 | 282 / 898 | anchor only, nothing else found. fields are separate scarecrow blocks placed by the player, not in the blueprint | 23/23 |
| cook | `fundamentals/cook` | 1-5 | cook | none found | 17x16x18 | 497 / 1532 | furnaces: N [shipped]; tag sit: one per diner seat, 8 to 25 [shipped] | 23/23 |
| lumberjack | `fundamentals/lumberjack` | 1-5 | lumberjack | none found | 14x13x14 | 200 / 649 | anchor only, nothing else found | 23/23 |
| miner | `fundamentals/miner` | 1-5 | miner | none found | 17x20x18 | 314 / 1158 | tag cobble: exactly 1 [code]; tag ladder: exactly 1 [code]. without both tags the miner reports an invalid mineshaft; the 8 mineshaft nodes must be in the same pack | 23/23 |
| guardtower | `military/guardtower` | 1-5 | knight or ranger or druid | none found | 9x20x9 | 272 / 554 | beds: 1 per guard [code]. claims chunks, radius 2/3/3/4/5 | 23/23 |
| warehouse | `craftsmanship/storage/warehouse` | 1-5 | none (storage) | none found | 22x18x23 | 746 / 2231 | racks: median 24 to 120 [shipped] | 23/23 |
| deliveryman | `craftsmanship/storage/deliveryman` | 1-5 | courier | none found | 12x11x9 | 212 / 474 | anchor only, nothing else found | 23/23 |
| tavern | `fundamentals/tavern` | 1-3 | none (visitors, recruiting) | none found | 15x18x15 | 632 / 1648 | beds: 4 at every level [shipped]; tag sit: 8 to 12 [shipped]; barrel: >=1, not found in code [wiki] | 23/23 |
| university | `education/university` | 1-5 | researcher (N workers) | none found | 32x24x25 | 1174 / 4312 | bookshelves: some [shipped]. all research runs here, and research unlocks most of priority 2 | 23/23 |

### 2.2 Priority 2

| Building (hut id) | Path without level | Levels | Job | Unlock | Median footprint x,y,z | Blocks L1 / last | Functional content per level N | Shipped in |
|---|---|---|---|---|---|---|---|---|
| fisherman | `agriculture/husbandry/fisherman` | 1-5 | fisherman | none found | 17x15x16 | 369 / 841 | water: reachable pond inside or next to the hut [wiki]. needs water, scarce on Arrakis; prerequisite of the sifter | 23/23 |
| hospital | `fundamentals/hospital` | 1-5 | healer | research, no building prerequisite | 16x17x17 | 435 / 1174 | beds: N [code] | 23/23 |
| sawmill | `craftsmanship/carpentry/sawmill` | 1-5 | sawmill | lumberjack 3 | 17x16x16 | 365 / 730 | anchor only, nothing else found | 23/23 |
| fletcher | `craftsmanship/carpentry/fletcher` | 1-5 | fletcher | sawmill 1 | 14x15x14 | 322 / 767 | anchor only, nothing else found | 23/23 |
| stonemason | `craftsmanship/masonry/stonemason` | 1-5 | stonemason | miner 3 | 16x16x16 | 414 / 966 | anchor only, nothing else found | 23/23 |
| crusher | `craftsmanship/masonry/crusher` | 1-5 | crusher | stonemason 1 | 16x16x14 | 322 / 898 | anchor only, nothing else found | 23/23 |
| sifter | `craftsmanship/masonry/sifter` | 1-5 | sifter | fisherman 3 | 13x14x15 | 290 / 805 | anchor only, nothing else found | 23/23 |
| stonesmeltery | `craftsmanship/masonry/stonesmeltery` | 1-5 | stone smelter | stonemason 1 | 16x16x13 | 393 / 908 | furnaces: 1/-/3/-/5 [shipped] | 23/23 |
| blacksmith | `craftsmanship/metallurgy/blacksmith` | 1-5 | blacksmith | miner 3 | 18x15x14 | 373 / 805 | anchor only, nothing else found | 23/23 |
| smeltery | `craftsmanship/metallurgy/smeltery` | 1-5 | smelter | miner 2 | 15x15x15 | 324 / 727 | furnaces: N [shipped] | 23/23 |
| mechanic | `craftsmanship/metallurgy/mechanic` | 1-5 | mechanic | blacksmith 3 | 13x16x15 | 425 / 1184 | anchor only, nothing else found | 23/23 |
| baker | `craftsmanship/luxury/baker` | 1-5 | baker | none found | 13x17x13 | 414 / 838 | furnaces: >=1 [shipped] | 23/23 |
| kitchen | `craftsmanship/luxury/kitchen` | 1-5 | chef | none found | 13x13x13 | 396 / 640 | furnaces: 1/-/3/-/5 [shipped]. shipped packs most often name the file cookery | 21/23 |
| glassblower | `craftsmanship/luxury/glassblower` | 1-5 | glassblower | smeltery 3 | 16x15x15 | 378 / 969 | furnaces: >=1 [shipped] | 23/23 |
| dyer | `craftsmanship/luxury/dyer` | 1-5 | dyer | composter 3 | 16x14x18 | 453 / 955 | furnaces: >=1 [shipped] | 23/23 |
| concretemixer | `craftsmanship/luxury/concretemixer` | 1-5 | concrete mixer | crusher 1 | 14x15x13 | 369 / 776 | flowing water: at least one stream [code] | 23/23 |
| composter | `agriculture/horticulture/composter` | 1-5 | composter | farmer 3 | 17x13x16 | 346 / 678 | barrel_block: N [shipped] | 23/23 |
| chickenherder | `agriculture/husbandry/chickenherder` | 1-5 | chicken herder | none found | 16x14x15 | 316 / 832 | pen: closed, on the ground [wiki] | 23/23 |
| cowboy | `agriculture/husbandry/cowboy` | 1-5 | cowhand | none found | 18x15x20 | 300 / 996 | pen: closed, on the ground [wiki] | 23/23 |
| shepherd | `agriculture/husbandry/shepherd` | 1-5 | shepherd | none found | 17x14x17 | 269 / 773 | pen: closed, on the ground [wiki] | 23/23 |
| school | `education/school` | 1-5 | teacher + pupils | residence 3 | 14x17x16 | 483 / 903 | carpets or tag sit: one per pupil [code] | 23/23 |
| library | `education/library` | 1-5 | students (2 x N) | residence 3 | 21x21x22 | 893 / 2842 | bookshelves: 10 to 95 [shipped] | 23/23 |
| barracks | `military/barracks` | 1-5 | none (holds towers) | guardtower 3 | 27x21x27 | 1022 / 3057 | child blockhutbarrackstower: >=1 [shipped] | 23/23 |
| barrackstower | `military/barrackstower` | 1-5 | guards (N) | built inside barracks | 7x9x7 | 66 / 226 | beds: N [code]. child of barracks: same folder, never placed alone | 23/23 |
| gatehouse | `military/gatehouse` | 1-3 | 2 knights + 2 rangers | none found | 19x20x9 | 652 / 998 | tag knight: >=2 [shipped]; tag archer: >=2 [shipped]; tag gate: 1 [shipped]. claims chunks 1/1/2 | 20/23 |
| archery | `military/archery` | 1-5 | rangers in training (N) | barracks 3 | 22x17x19 | 370 / 1502 | beds: N [shipped]; tag work, or glowstone + target: stands and targets [code] | 23/23 |
| combatacademy | `military/combatacademy` | 1-5 | knights in training (N) | barracks 3 | 18x17x22 | 371 / 1758 | beds: N [shipped]; carved pumpkin on hay block: training dummies [code] | 23/23 |

### 2.3 Priority 3

| Building (hut id) | Path without level | Levels | Job | Unlock | Median footprint x,y,z | Blocks L1 / last | Functional content per level N | Shipped in |
|---|---|---|---|---|---|---|---|---|
| enchanter | `mystic/enchanter` | 1-5 | enchanter | none found | 16x20x22 | 800 / 1251 | anchor only, nothing else found | 23/23 |
| graveyard | `mystic/graveyard` | 1-5 | undertaker | townhall 2 | 21x17x21 | 337 / 1454 | named_graves: 9 to 49 [shipped] | 22/23 |
| mysticalsite | `mystic/mysticalsite` | 1-5 | none (happiness) | research, no building prerequisite | 21x18x20 | 410 / 1390 | anchor only, nothing else found | 22/23 |
| alchemist | `craftsmanship/luxury/alchemist` | 1-5 | alchemist | research opennether | 18x20x19 | 548 / 1453 | brewing_stands: 1/-/3/-/5 [shipped]; soul_sand: from level 2, 4 to 10 [shipped]; leaves: some [shipped] | 22/23 |
| netherworker | `mystic/netherworker` | 1-5 | nether worker | research morescrolls | 17x17x19 | 594 / 1301 | tag portal: 1 [shipped]; tag vault: 1, use in code not found [shipped] | 22/23 |
| florist | `agriculture/horticulture/florist` | 1-5 | florist | composter 3 | 16x16x16 | 456 / 795 | composted_dirt: 4/-/12/-/20 [shipped] | 23/23 |
| plantation | `agriculture/horticulture/plantation` | 1-5 | planter | farmer 3 | 22x17x20 | 491 / 1024 | tags sugar, cactus, bamboo: 4/-/12/-/20 [shipped] | 23/23 |
| beekeeper | `agriculture/husbandry/beekeeper` | 1-5 | beekeeper | none found | 16x15x14 | 350 / 642 | anchor only, nothing else found | 23/23 |
| rabbithutch | `agriculture/husbandry/rabbithutch` | 1-5 | rabbit herder | none found | 16x14x14 | 374 / 776 | pen: closed, on the ground [wiki] | 23/23 |
| swineherder | `agriculture/husbandry/swineherder` | 1-5 | swineherd | none found | 16x14x16 | 282 / 740 | pen: closed, on the ground [wiki] | 23/23 |
| stable | `military/stable` | 1-5 | stable worker | research tactictraining | 19x14x23 | 702 / 1306 | beds: 1/-/3/-/5 [shipped]; tag stall: 2 per level [shipped]. only 11 of 23 shipped packs have it | 11/23 |

### 2.4 Files that are not huts

| Files | Priority | Constraint | Source |
|---|---|---|---|
| `infrastructure/mineshafts/minermainshaft` | 1 | 9x4x9, anchor offset (4,0,4), no level digit | path: code; size: shipped, identical in all 21 packs that have it |
| `infrastructure/mineshafts/` `minerx4`, `minerx2top`, `minerx2left`, `minerx2right`, `minerx3leftright`, `minerx3topleft`, `minerx3topright` | 1 | 7x5x7, anchor offset (3,0,3) | same |
| `decorations/supplies/supplycamp` | 1 | A pack without it is not offered for the first placement. Contains one rack. Refused in game if more than one third of the footprint is blocked | code; rack: shipped 23/23 |
| `decorations/supplies/supplyship` | 3 | Needs open water, so of no use on Arrakis | code; Arrakis: unverified |
| `infrastructure/mineshafts/simplequarry1`, `simplequarryshaft1`, `mediumquarry1`, `mediumquarryshaft1` | 3 | Shaft path fixed. Shipped shafts: 16-18 x 24-32 x 23-25 and 32-34 x 64 x 39-44 | code; sizes: shipped, 10 of 23 packs |
| `agriculture/fields/*` | 3 | Anchor `blockhutplantationfield`, paired tags such as `sugar_field` and `sugar` | shipped, 11 of 23 packs |
| `walls/*`, `infrastructure/roads/*`, lighting | 2 | Free name and size. Anchor `minecolonies:decorationcontroller` if it can be upgraded, else `structurize:blocktagsubstitution` | code, shipped |
| `decorations/*` | 3 | Same | code, shipped |

Shipped styles contain 21 to 214 non-hut files (median about 88), but no code requires any beyond the first three rows. The proposal is 18: 5 wall parts, 6 road parts, 2 lamps, 5 decorations.

### 2.5 What happens when a building is missing

- The building simply does not appear in the build tool for that style. There is no automatic fallback [code].
- The player can choose another registered style building by building, so a colony can mix styles. An incomplete House pack is therefore playable, but the missing huts look like another style [code].
- A child hut inherits the style of its parent [code].
- If the next level file is missing, the upgrade button is hidden and the hut stays at its level [code]. A pack can therefore ship level 1 first and gain levels later, provided footprint and anchor do not move.
- The miner loads its nodes from its own pack without fallback. A pack with a miner and without the 8 nodes breaks the mine [code; the exact in-game failure is unverified].
- Do not remove the shipped styles: waypoints and patrol points always use the pack "Minecolonies Original" [code].

## 3. File constraints

### 3.1 Imposed by code

| Rule | Detail |
|---|---|
| Location | Inside a jar: `blueprints/<modid>/<pack>/`. On disk: `<game folder>/blueprints/<pack>/`, with `pack.json` directly inside |
| `pack.json` | `name`, `icon` (may be empty), `authors` (array), `desc`, `mods` (array), `version` (number), `pack-format` = 1. The key of the pack is `name` |
| Mods | If a mod in `mods` is absent, the pack is refused. List every mod whose blocks are used |
| Level name | base name + one digit + `.blueprint`. The next level is found by replacing the last character, so all levels sit in one folder and the base name has no digit at its end |
| Anchor | The block at `optional_data.structurize.primary_offset` is the hut block. The block decides the building type, not the file name or the `type` text of the tile entity |
| Children | A child hut path is resolved in the folder of the parent |
| Claim | The whole footprint must be inside the claimed chunks of the colony |
| Builder level | At least the target level, or level 5, or the builder's own hut. The builder must be within 100 blocks |
| Tags | Stored in `blueprintDataProvider.posTagMap` of the anchor tile entity, position relative to the anchor |
| `groundlevel` tag | Marks the height that is placed on the ground. Most shipped files use y = -1 relative to the anchor |
| Job restriction | A tag `job=<id>` on the anchor itself (0,0,0) limits which jobs the hut accepts. No shipped file uses it |

### 3.2 Advice, not found in the code

| Rule | Source | Recommendation |
|---|---|---|
| Same footprint at every level | wiki; nearly all shipped families, with exceptions such as barrackstower (26 of 34) and guardtower (39 of 44) | Enforce it: the neighbours of a hut would otherwise be overwritten |
| Same anchor offset and rotation at every level | wiki; nearly all shipped families | Enforce it |
| Lower case names, never renamed after scanning | wiki | Enforce it; Linux servers are case sensitive |
| A folder holds only files or only subfolders | wiki | Follow it; it drives the build tool menu |
| `icon.png` and `icon_disabled.png` in category folders | wiki | One pair per category and House |
| Child level not above parent level, at most two nesting layers, parent holds the child at each level, child-only files tagged `invisible` | wiki | Applies to barracks, postbox and stash |
| Supply camp at most 32x32 | wiki | Aim for the shipped 11x10x12 |

### 3.3 Substitution blocks

| Block | Effect when built | Use |
|---|---|---|
| `structurize:blocksubstitution` | leaves the world as it is | everything outside the building volume |
| `structurize:blocksolidsubstitution` | keeps a solid world block, else places the worldgen block of that spot; the builder asks for that material | foundations under the ground level |
| `structurize:blockfluidsubstitution` | places the default fluid of the dimension | avoid: the default fluid of Arrakis is air in `noise_settings/arrakis.json` [repo] |
| `structurize:blocktagsubstitution` | carries tags, otherwise like nothing | anchor of nodes, camp and simple decorations |

Air in a blueprint means "dig this out". A generator must fill the interior with air and the outside with `blocksubstitution`.

### 3.4 Distribution

- At login the server sends packs of its own `blueprints` folder whose version differs from the client. A pack found only on a client is disabled unless `allowPlayerSchematics` is on; that option is off by default [code].
- Raise `version` at each change [code].
- Recommendation: ship the six packs in both the client and the server archives, so that nothing has to be transferred. The size limit of the transfer is unverified; a shipped style weighs 1.5 to 3.8 MB.

## 4. Generating blueprints with Python

### 4.1 Format, verified on real files

A gzip NBT compound with an empty root name. A small reader and writer in Python reproduced the NBT of all 9454 shipped blueprints byte for byte.

| Field | Type | Value |
|---|---|---|
| `version` | byte | 1 |
| `mcversion` | int | 3955 (data version of 1.21.1; 9104 of 9454 shipped files) |
| `size_x`, `size_y`, `size_z` | short | |
| `name` | string | file name without extension, for example `builder1` |
| `required_mods` | list of string | |
| `palette` | list of compound | `Name` and `Properties`, as in vanilla structures |
| `blocks` | int array | two palette indices per int, first in the high 16 bits. Order: x fastest, then z, then y. The index is `(y * size_z + z) * size_x + x`; checked on the anchors of 150 files |
| `tile_entities` | list of compound | vanilla tile entity data with x, y, z as shorts inside the blueprint |
| `entities` | list of compound | empty is accepted by shipped files; avoid entities |
| `optional_data.structurize.primary_offset` | compound | `x`, `y`, `z` of the anchor |

Anchor tile entity: `id` = `minecolonies:colonybuilding`, `type` = `minecolonies:<hut>`, `pack`, `path` = `<path><level>.blueprint`, `mirror`, `colony` = 0, `inventory`, and `blueprintDataProvider` with `corner1`, `corner2` (relative to the anchor), `path`, `pack`, `schematicName` and `posTagMap` (list of `tagPos` + `tagNameList` of `tagName`).

Domum Ornamentum blocks keep their materials in a tile entity; without it they show their default texture. The retexturing code already in `tools/style_harkonnen.py` is a working reference for that data [repo].

### 4.2 Recommended generator

1. One functional skeleton per hut: footprint, anchor position, ground level, positions of beds, racks, workstations, tags and doors for levels 1 to N. The skeleton is shared by the six Houses.
2. One House kit: walls, roofs, openings, floors, lights and emblems, with the palette of each level.
3. Each House adds its own massing for the landmark huts: townhall, guardtower, university, tavern, barracks, warehouse. Without this, six recolours would come out instead of six architectures.
4. Level N + 1 contains level N where possible, so that upgrades add rather than demolish.

`structlib.py`, `voxkit.py`, `nbtrw.py`, `iso_nbt.py` and `render_nbt.py` in `tools/` already cover drawing, NBT and previews [repo]. What is missing is a `.blueprint` writer, the anchor and tag data, and a validator.

### 4.3 Validation without a person

| Check | Blocking |
|---|---|
| File reads back identically; sizes match the block array; every palette index exists | yes |
| Exactly one main anchor, of the right hut, at `primary_offset`; `path`, `pack` and `schematicName` match the file | yes |
| Footprint, anchor offset and facing equal over all levels | yes |
| All levels present, or a planned gap | yes |
| Functional counts of `buildings.json` met at each level | yes |
| Mandatory tags present, for example `cobble` and `ladder` in the miner | yes |
| 8 mine nodes and the supply camp present, with the exact sizes | yes |
| Beds, doors and tall plants complete; door reachable from outside; each bed and workstation reachable on foot with two blocks of headroom | yes |
| Blocks in the list allowed for that House and level; only blocks obtainable in survival | yes |
| Sand, gravel and other falling blocks supported; lights leave no dark floor | yes |
| Block count against the shipped median | warning only |
| Contact sheet: four sides, top and one cut per level, reviewed next to the House banner | review |

### 4.4 Validation in game, in this order

1. Server log free of pack errors, and the pack visible in the build tool.
2. `/dune_colonie` founds a colony with the pack [repo]; paste the 12 huts at level 1 in creative on a test world.
3. The setting `blueprintbuildmode` (off by default) is meant for blueprint work and may speed this up [code; unverified in use].
4. Let a real builder construct builder, residence and miner from level 1 to 2 in survival: this proves materials, upgrade path and mine nodes.
5. Let one in-game day pass: citizens sleep, eat and work.

## 5. Linking a style to the House of the player

There is no MineColonies setting that ties a style to a group of players [code]. Without Java, KubeJS offers the following. None of it has been tested.

| Goal | Means | Status |
|---|---|---|
| Right style by default | When the town hall is founded, read `persistentData` `faction` of the player and call `colony.setStructurePack(<House pack>)`. The client then selects the colony style by itself | feasible: `dune_colonies.js` already founds colonies with a chosen pack [code, repo] |
| Right supply camp before the colony exists | The first screen uses the style selected on the client. A client script can call `StructurePacks.switchSelectedPack` after the oath | feasible, client side |
| Other Houses greyed out | Client script calling `setDisabled(true)` on the other House packs; the style screen then disables their button | feasible, but only an interface lock and its tooltip talks about `allowPlayerSchematics` |
| Strict refusal | Server check on `BlockEvents.placed` for hut blocks: compare the pack of the hut with the House, then remove and refund | possible but fragile: the event is fired after the hut is placed [code] |

Recommendation: automatic default plus free choice. It keeps the 23 shipped styles usable while House packs are incomplete. A strict lock would need complete packs, and a decision about colonies shared by several Houses.

## 6. Direction per House

Sources: `docs/HOUSE_STYLE.md`, the House banners and the six starting sites in `docs/GAMEPLAY_DESIGN.md` [repo]. Shapes are proposals of this document. Rule from the style guide: simple volumes, two or three colours per House, one accent.

| House | Starting site | Shapes | Base (levels 1-2) | Upgrade (levels 3-5) | Accent and light |
|---|---|---|---|---|---|
| Atreides | crashed ornithopter | Sober fortified manor: low rectangular blocks, buttresses, shallow roofs, wing-like cornices, inner courtyard | smooth and cut sandstone, `dunemm:arrakis_sandstone`, stone bricks, mesquite | grey stone, green terracotta or concrete bands, copper | hawk banner, cold blue light |
| Harkonnen | bunker | Heavy industrial blocks: inclined walls, few openings, chimneys, pipes | cobbled and polished deepslate, `dunemm:rocksand` | polished blackstone, smooth basalt, iron | burgundy, red light |
| Corrino | intact imperial ship | Symmetry, axial stairs, colonnades, domes, tall narrow openings | smooth sandstone, calcite | white terracotta or quartz, purple panels | gold, warm light |
| Fremen | small sietch | **Cave dwelling (user decision, 2026-12-23).** Outside: a natural rock outcrop with one narrow hidden entrance, a few slits and a wind trap; no visible house. Inside: rooms carved in the rock, rough pillars, oval openings, water basin at the deepest point. Levels dig deeper and wider, they do not rise. Tents only for small desert posts | `dunemm:rocksand`, sandstone, terracotta | stripped mesquite, rugs and hanging cloth, copper | copper, dim warm light |
| Smugglers | small ship and crates | Camp turned village: containers, canvas awnings, walkways, asymmetry, reused hull parts | mesquite, barrels, brown terracotta, wool | copper, iron, steel sheets | orange light |
| Bene Gesserit | old testing station | Cloister: closed walls, arcades, one tall tower, water basin and garden at the centre | deepslate tiles, sandstone | blackstone, violet terracotta or glass, silver grey | thin gold lines, soft violet light |

Styles are per House **and per planet** (user decision, 2026-12-23): e.g. Atreides Arrakeen and Atreides Caladan are two packs.

### 6.1 Materials

| Fact | Source | Consequence |
|---|---|---|
| Arrakis ground: sand, sandstone, smooth sandstone, smooth red sandstone, terracotta, calcite, stone, deepslate | repo, `noise_settings/arrakis.json` | Safe level 1 materials for all Houses |
| Giedi Prime ground: blackstone, polished blackstone bricks, smooth basalt, tuff, deepslate | repo, `giedi_prime.json` | Harkonnen upgrades do not need the Nether |
| Caladan and Kaitain ground: white and orange terracotta, gravel, mud, calcite, water | repo | Atreides and Corrino upgrades |
| Nearly every hut recipe uses `minecraft:planks` (the exceptions are the graveyard and the field scarecrow) and one or two build tools; `dunemm:mesquite_planks` has that item tag | code | Each hut costs wood before any wall. Keep wood out of the level 1 walls, except for the Smugglers |
| Some hut recipes need imported goods: apple (cook), poppy (florist), rabbit, cactus, diamond (mysticalsite), obsidian (netherworker) | code | Check each one in survival; a hut nobody can craft makes its blueprints useless |
| Arrakis has no default fluid | repo | Concrete mixer and fisherman need carried water; put them after the minimum style, or change the recipes and give the water |
| MineColonies ranks blocks by prestige: tier 1 sandstone and stone bricks, tier 2 bricks and Domum blocks, tier 4 prismarine and diamond, tier 5 netherite and purpur | code | Level 1 uses tier 1 only; never tiers 5 and 6 |
| Domum Ornamentum accepts the usual blocks as frame, shingle, door and pillar material, and needs the Architect's Cutter | code | Good for roofs and bands from level 2 |
| Create and Create Deco have suitable metal and stone blocks | repo | Allowed from level 3; add the mod to `mods` in `pack.json` |

Netherite blocks and creative-only blocks are excluded. The existing Harkonnen conversion maps some materials to such blocks.

## 7. Licence and originality

- MineColonies, Structurize and Domum Ornamentum declare GPL-3.0 in their jars. The jar gives no separate licence for the styles; `pack.json` only names authors, and the wiki states no terms [code, wiki].
- Therefore the shipped blueprints are treated as GPL-3.0 works of their authors. None is copied here; only measurements were taken. This is a reading, not legal advice.
- `tools/style_harkonnen.py` builds a pack "Harkonnen" by recolouring the shipped style "Space Wars" (JohnReiher and Raycoms), 323 files [repo]. It credits them, but it is an adaptation of someone else's blueprints. Before distribution, either replace it with original plans, or ship it under GPL-3.0 with credits. Its colour mapping can be kept.

## 8. Production

### 8.1 Order for one House

| Batch | Content | Files | Exit test |
|---|---|---|---|
| 0 | Blueprint writer, validator, `pack.json`, builder level 1 | 1 | Pack loads and the hut can be placed |
| 1 | 12 huts of priority 1 at level 1, 8 mine nodes, supply camp | 20 more | A colony starts and runs with this style only |
| 2 | The same 12 huts, levels 2 to 5 | 46 | Upgrade 1 to 2 by a real builder |
| 3 | Food, workshops, animals, school, library, hospital | 110 | Research chain playable |
| 4 | Military: barracks, barrackstower, gatehouse, archery, combatacademy; walls, roads, lamps | 36 | Guards man their posts |
| 5 | Priority 3 | 68 | Complete style |

Batches 0 to 2 make the 67 files of the minimum style, batches 3 and 4 the 146 files of priority 2.

Then repeat batches 1 to 5 for the next House with the same skeletons. Do not start the second House before batch 1 of the pilot has been accepted in game.

### 8.2 Pilot House: Atreides

- Its base materials are the ground of Arrakis, so the material rules can be tested in survival at once.
- Its plain volumes test the generator without hiding faults behind curves (Fremen, Corrino) or clutter (Smugglers).
- Harkonnen already has a provisional pack, so it is the least urgent.

First delivery: batches 0 and 1. Start with three huts, builder, residence and guardtower, at level 1 for approval of the look, before the nine others.

### 8.3 Risks

| Risk | Answer |
|---|---|
| Six recolours instead of six architectures | Own massing for the landmark huts; approval on three huts first |
| Generated interiors that look right but do not work | Reachability and count checks, then one real builder run |
| Wood and water shortage | Allowed block list per level; material totals printed for each hut |
| A later change of footprint breaks built colonies | Freeze footprint and anchor of all levels before level 1 is delivered |
| MineColonies version is a snapshot | Rerun the measurements after each update of the mod |
| Colony ground on open sand | Test foundations: result of solid substitution on Arrakis is unverified |

## 9. Differences between wiki and jar

| Subject | Wiki | Jar |
|---|---|---|
| `ignoreSchematicsFromJar` | hides the built-in styles | the option exists, but nothing reads it in the decompiled code |
| Tavern | needs at least one barrel | no such check found |
| Beds | white bed | any bed block is accepted |
| Fisherman | tag `water` | no such tag found in the code; shipped fishermen partly carry a tag `fishing`, use unverified |
| Equal footprint at every level | rule | no check found |

## 10. Unverified

- Everything in a running game: loading a generated pack, placement, building, upgrade, mine nodes.
- The KubeJS methods of section 5.
- What `blocksolidsubstitution` gives on Arrakis, and which block the builder asks for.
- Size limit of the pack transfer at login.
- Whether research counts one building of level N or the sum of levels.
- Use of the tags `fishing` and `vault`; the true minimum of every requirement marked "shipped".
- The part of the wiki page "schematic-design" beyond the first 100k characters.
- That each hut block and each upgrade material can be obtained in survival in this modpack.

## 11. Data file

`buildings.json` has one entry per building or companion file: `id`, `category`, `anchor_block`, `priority`, `path`, `files`, `levels`, `job`, `unlock`, `requirements` (with source), and `per_level` (median size, median blocks, shipped counts and tags). `requirements` is what a validator should check; `per_level` is a sizing guide.
