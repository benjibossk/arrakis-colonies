// Cutteray, solido projector, Ixian damper and spice kitchen (server_scripts/dune_wikitools.js). Textures: tools/wikitools_textures.py
StartupEvents.registry('item', e => {
  const tip = k => Text.translate('dune.wkt.tip.' + k).gray()
  e.create('dune:cutteray').displayName('Cutteray').maxStackSize(1).tooltip(tip('cutteray'))
  e.create('dune:solido').displayName('Solido Projector').maxStackSize(1).tooltip(tip('solido'))
  e.create('dune:ix_damper').displayName('Ixian Damper').maxStackSize(1).tooltip(tip('damper'))
  e.create('dune:akarso').displayName('Akarso Berries').tooltip(tip('akarso'))
  e.create('dune:rachag').displayName('Rachag').maxStackSize(16).tooltip(tip('rachag'))
    .food(f => f.nutrition(1).saturation(0.2).alwaysEdible())
  e.create('dune:spice_coffee').displayName('Spice Coffee').maxStackSize(16).tooltip(tip('coffee'))
    .food(f => f.nutrition(2).saturation(0.4).alwaysEdible())
  e.create('dune:spice_beer').displayName('Spice Beer').maxStackSize(16).tooltip(tip('beer'))
    .food(f => f.nutrition(4).saturation(0.6).alwaysEdible())
})
