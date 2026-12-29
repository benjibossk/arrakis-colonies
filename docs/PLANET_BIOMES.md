# Planets and biomes

Terrain, biomes and air are written by `tools/gen_planets.py`. Small scenery (85 templates) is drawn by `tools/gen_scenery.py` and placed by the `dune:scenery` feature of our mod `mods-src/dune-creatures`, away from structures. Never edit the generated JSON by hand.

| Planet | Look wanted (films) | Biomes |
|---|---|---|
| Arrakis | open plains of sand, low dunes, a few seas of great dunes, banded rock, white salt, blue polar ice | `erg`, `deep_desert`, `shield_wall`, `salt_flats`, `polar_cap` |
| Caladan | wet green hills, grey cliffs, sea stacks, dark pines | `caladan_coast`, `caladan_highlands`, `caladan_forest`, `caladan_ocean`, `caladan_deep_ocean` |
| Giedi Prime | black ground, pale ash, basalt, pylons and vents, no colour | `giedi_industrial`, `giedi_wastes`, `giedi_crags` |
| Kaitain | trimmed parks, cypresses, white gardens, still water | `kaitain_gardens`, `kaitain_parks`, `kaitain_meadows`, `kaitain_waters` |
| Salusa Secundus | black slabs, brown scars, broken towers, rain under a white sky | `salusa_barrens`, `salusa_scars`, `salusa_ridges` |
| Wallach IX | wet peat moors, moss, dark cliffs, cold pools, thin stone needles | `wallach_moors`, `wallach_flats`, `wallach_cliffs` |
| Enfeil (no ship goes there yet, see `ENFEIL.md`) | endless flat black sand, sheets of water, fixed hour before sunrise, one basalt cape | `enfeil_plain`, `enfeil_shore`, `enfeil_flats`, `enfeil_sea`, `enfeil_cape` |

## Rules
- A cliff rule uses our `SlopeCondition`: `minecraft:steep` only sees two sides.
- Ores also replace dripstone, brown terracotta and light grey terracotta (tag `minecraft:stone_ore_replaceables`), so cliffs can be mined.
- Giedi Prime trees have grey acacia trunks and dark oak leaves: they drop dark oak saplings. Dead trees are basalt.
- Cacti stay on Arrakis, rare, because quests use them.
- Structures by biome: `tools/gen_structures.py`. The hamlet stands on the coast only, the keep on the coast or in the highlands.
- A world created before 2026-12-24 keeps its old chunks: expect visible seams. Use a new world.

## Ground shape (measured in a height simulator, not yet seen in game)
- Giedi Prime: industrial ground and wastes are nearly level around height 66; steep rounded crags rise from it. There is no sea: the dimension holds no water (sea level -64, fluid air).
- Salusa Secundus: barrens are wide flat mud at height 82-83, without overhang noise; ridges stay far and high, scars still cut trenches.

## Imperial gardens (not yet seen in game)
- Kaitain gardens and parks: a few very large old trees with low limbs (about one chunk in 100), and still rectangular lily pools rimmed with pale stone (about one in 100), where the lawn is level enough.

## Caladan farms (not yet seen in game)
- Coast and highlands (outside the spruce forest), rare and only on nearly level earth: small orchards of oaks (apples), three stepped flooded paddies for pundi rice (mud, water, seagrass), rows of vines with paradan melons. Nothing needs farmland or light to stay.
