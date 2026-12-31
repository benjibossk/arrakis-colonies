// What each land gives (docs/BALANCE.md, "Resources by land"): the veins are data
// (worldgen/placed_feature/ores, biome_modifier/dune_ores_*); here the CHOAM factor tells it, and the one use of
// the crystals of Wallach IX. Test: tools/test_resources.js.
const RES_LINES = ['dune.res.factor.arrakis', 'dune.res.factor.how', 'dune.res.factor.worlds']

// once a day of the world, at the first word with a factor; the event is left to the trading screen
ItemEvents.entityInteracted(e => {
  const p = e.player
  if (!p || !e.server || String(e.target.type) !== 'easy_npc:humanoid' || !e.target.tags.contains('dune_npc_choam_factor')) return
  if (String(e.hand) !== 'MAIN_HAND') return
  const day = Math.floor(Number(e.server.overworld().time) / 24000) + 1
  if (p.persistentData.getInt('res_told') == day) return
  p.persistentData.putInt('res_told', day)
  RES_LINES.forEach(k => p.tell(Text.translate('entity.dune.npc_choam_factor').color('gold')
    .append(Text.of(': ').color('gold')).append(Text.translate(k).color('gray'))))
})

// The crystals of Wallach IX spare the redstone of rose quartz (electron tubes, the works of the late eras).
ServerEvents.recipes(e => {
  e.shapeless('create:rose_quartz', ['2x minecraft:amethyst_shard', '2x minecraft:redstone']).id('dune:res_rose_quartz')
})
