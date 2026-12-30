# Caravans (Chronicle Caravans and Trade Post)

Two mods of others, used as they are. Their jars are neither changed nor redistributed.

## Chronicle Caravans on Arrakis

The mod (2.1.0) only runs in the overworld, closed in this pack. `mods-src/dune-pillards` (1.1.0) patches it when the game
loads (`fr/dune/pillards/caravanes`): overworld becomes `dune:arrakis`, emeralds become solari, emerald blocks plasteel
sheets, a few rare wares become pack items, the region is always the desert one. Llamas are drawn as kulons, traders, guards
and road builders as smugglers. The same patch keeps the solari minted by the Trade Post souk identical to ours.

- Every rewrite has an exact count, and the mod version is limited to [2.1.0, 2.1.1). If the author changes the code,
  the game stops at startup with the name of the class. Then: read the new jar, fix `Reecriture.java`, widen the range.
- Without Chronicle Caravans or the Trade Post, the module does nothing.

### Closed for now

`server_scripts/dune_commerce.js` has `DUNE_CARAVANS_OPEN = false`: no recipe. Open it once the looks are checked in game.
The pack must then ship dune-pillards 1.1.0 (`pack/mods/dune-pillards.pw.toml`).

### Villages as stops

Chronicle makes a stop of every village bell (`minecraft:bell`) found within 128 blocks of a player, without any cairn.
This needs `villageStops = true` in `config/chroniclecaravans-common.toml` and a bell in the village: the colony villages of
`feat/peuplement` have none yet. `milestoneLinkRange = 720` covers the distance between two generated villages.
The tracks between villages (packed mud, rocksand, sandstone) count as roads. Sandstone and rocksand are also natural
ground, so natural rock counts as road too.

### Several planets at once

Not possible with this patch. The mod keeps one list of stops and caravans, without a dimension. It would need one list per
dimension, so a redirect in every caller, or support from the author.

## Trade Post

Closed: pet shop, animal wishes, raid, weather and resurrection wishes (recipes in `dune_commerce.js`, rituals in
`data/mctradepost/rituals`, whose offering is an item no player can get). Recycling stays.
