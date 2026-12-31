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
  // one card each: said at once they would be one card, and only its first lines are shown (mods-src/dune-ui, Messages)
  RES_LINES.forEach((k, i) => e.server.scheduleInTicks(1 + i * 20, () => p.tell(Text.translate('entity.dune.npc_choam_factor').color('gold')
    .append(Text.of(': ').color('gold')).append(Text.translate(k).color('gray')))))
})

// The crystals of Wallach IX spare the redstone of rose quartz (electron tubes, the works of the late eras).
ServerEvents.recipes(e => {
  e.shapeless('create:rose_quartz', ['2x minecraft:amethyst_shard', '2x minecraft:redstone']).id('dune:res_rose_quartz')
})

// What a drill brings out of a deposit. Create: Rock & Stone gives the goods of coal, iron and copper at once, but zinc,
// gold and redstone only with resonators, and nothing at all for lapis: whoever put a drill on one of these got cobblestone,
// or nothing. A small share comes without resonators; with them the numbers are those of the mod.
const RES_BARE = { zinc: ['create:zinc_nugget', 0.1], gold: ['minecraft:gold_nugget', 0.1], redstone: ['create_rns:redstone_small_dust', 0.1] }
const RES_LAPIS = { bare: 0.02, two: 0.1, four: 0.1 }
ServerEvents.recipes(e => {
  const rns = k => 'create_rns:' + k
  const gives = (item, chance, resonance) => ({ chance: chance, items: [{ item: item }], catalysts: (resonance ? [rns(resonance)] : []).concat([rns('overclock')]) })
  Object.keys(RES_BARE).forEach(k => {
    let found = 0
    e.forEachRecipe({ id: rns(k + '_deposit_block') }, r => {
      let own = JSON.parse(String(r.json))
      own.yields.splice(1, 0, gives(RES_BARE[k][0], RES_BARE[k][1]))
      found++
      e.remove({ id: rns(k + '_deposit_block') })
      e.custom(own).id('dune:res_' + k + '_deposit')
    })
    if (!found) console.warn('[dune] no drill recipe of Create: Rock & Stone for ' + k)
  })
  e.custom({
    type: rns('mining'), deposit_block: rns('lapis_deposit_block'), replace_when_depleted: rns('depleted_deposit_block'),
    durability: { core: 200000, edge: 75000, random_spread: 0.2 },
    yields: [{ items: [{ item: 'minecraft:cobblestone' }] }, gives('minecraft:lapis_lazuli', RES_LAPIS.bare), gives(rns('resonant_amethyst'), 0.0005),
      gives('minecraft:lapis_lazuli', RES_LAPIS.two, 'faint_resonance'), gives(rns('resonant_amethyst'), 0.0005, 'resonance'), gives('minecraft:lapis_lazuli', RES_LAPIS.four, 'resonance')]
  }).id('dune:res_lapis_deposit')
})
