# Caravans (Chronicle Caravans)

A player places a **Caravan Cairn** on Arrakis (glowglobe, solari, three smooth sandstone). A smuggler caravan stops there
from time to time: it sells, buys, carries parcels, can be ambushed, and trusts you more and more. Two cairns less than
720 blocks apart make a route, and caravans follow the road you build between them.

The mod is [Chronicle Caravans](https://www.curseforge.com/minecraft/mc-mods/chronicle-caravans) 2.1.0 by Loup0007A (MIT).
Its jar is neither changed nor redistributed: `mods-src/dune-pillards` (1.1.2 or later) patches it when the game loads.

## What the patch does (`fr/dune/pillards/caravanes`)

- The overworld becomes `dune:arrakis`, emeralds become solari, emerald blocks plasteel sheets; the region is always the
  open desert. Llamas are drawn as kulons; traders, guards and road builders as smugglers.
- The wares come from `config/dune-caravans.json` (`Marchandises.java`).
- Every rewrite has an exact count, and the mod version is limited to [2.1.0, 2.1.1). If the author changes the code, the
  game stops at startup with the name of the class. Then: read the new jar, fix `Reecriture.java`, widen the range.
- The trade master answers a click inside a colony too. MineColonies refuses the clicks of a player who has no rank there,
  and the caravans halt at the village bells: `Caravanes.java` lets the master answer first, him and nobody else.
- The guide of the author (llamas, green grass, merchant towns) never opens: its key and its buttons lead to the page
  "Smuggler caravans" of the Dune guide (`GuideClient.java`).
- Without Chronicle Caravans, the module does nothing.

## The wares: `config/dune-caravans.json`

Two copies, `server/config` and `pack/config`, always the same.

| List | What it is |
|---|---|
| `goods` | what a caravan sells; `level` is the trust level asked (0, 2, 4, 6, 9) |
| `wants` | what it buys: `count` of the item for `solari` |
| `treasures`, `TREASURES` | rare wares, for the Hidden Stock skill |
| `SUPPLIES` | always on the stall |

`with` and `with_count` add a second payment. A missing list keeps the wares of the mod; a wrong line is skipped, with an
error in the log.

The mod moves prices: at best a player buys at x0.49 and sells at x2.35 (market, skills, town). `tools/test_caravans.js`
checks that no trip makes easy solari: nothing bought by a caravan is cheaper at a House, goods of another planet stay
cheaper on their planet, wares of the resource planets are never sold, and the wants of one visit pay less than a contract.
Never add coffee, beer or bread to the wants, nor anything made by a machine without end.

## Villages as stops

`villageStops = true`: the bell on the square of every generated village of Arrakis (`tools/gen_colony_villages.py`) is a
stop, without a cairn, once a player has been within 128 blocks. The roads of `dune_villages_roads.js` join villages 44
chunks apart at most (704 blocks), under `milestoneLinkRange = 720`: caravans walk them (tag `dune:village_roads`, added to the roads of the mod). Two caravans at once in the world.
A cairn beside a bell takes the place of the bell.

## Texts

`server/kubejs/assets/chroniclecaravans/lang`: 11 languages, same keys. They replace the author's words that do not fit
(milestone, emerald, guild: the "guild" is the trust of the smugglers, not the Spacing Guild), and give the others in the
nine languages the author does not have. The words of the merchant towns, closed, are left out.

## Closed

- **Merchant towns** (`merchantTowns = false`): MineColonies makes the towns.
- **Wagon** (`wagonEnabled = false`): kulons carry the load.
- **Several planets**: the mod keeps one list of stops, without a dimension. Trade between planets goes through the Guild.
