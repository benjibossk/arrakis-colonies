// Small gaps of the wiki: desk dictatel, Ecaz fogwood, spice silo, two camp tents, whale fur and pundi rice
// (server_scripts/dune_wikismall.js). Models, textures and texts: tools/wikismall_assets.py
StartupEvents.registry('block', e => {
  const tip = k => Text.translate('dune.wks.tip.' + k).gray()
  const deco = (id, name, sound, tipKey, facing) => {
    let b = facing ? e.create('dune:' + id, 'cardinal') : e.create('dune:' + id)
    b.displayName(name).soundType(sound).hardness(1).resistance(3).notSolid()
    if (tipKey) b.item(i => i.tooltip(tip(tipKey)))
    return b
  }
  deco('wks_dictatel', 'Dictatel', 'metal', 'dictatel', true).box(2, 0, 3, 14, 12, 13)
  deco('wks_fogwood', 'Ecaz Fogwood Sculpture', 'wood', 'fogwood', true).box(3, 0, 3, 13, 15, 13)
  deco('wks_silo', 'Spice Silo', 'metal', 'silo', false).box(2, 0, 2, 14, 16, 14)
  deco('wks_silo_cap', 'Spice Silo Cap', 'metal', 'silo', false).box(2, 0, 2, 14, 11, 14)
  // the tents are wider than their block, like the stilltent: nothing to bump into
  deco('wks_hiereg', 'Hiereg Camp Tent', 'wool', 'tent', true).noCollision().box(0, 0, 0, 16, 10, 16)
  deco('wks_imperial_tent', 'Imperial Tent', 'wool', 'tent', true).noCollision().box(0, 0, 0, 16, 16, 16)
  deco('wks_fur_rug', 'Whale Fur Rug', 'wool', null, true).noCollision().box(1, 0, 1, 15, 2, 15)
})

StartupEvents.registry('item', e => {
  const tip = k => Text.translate('dune.wks.tip.' + k).gray()
  e.create('dune:wks_whale_fur').displayName('Whale Fur').tooltip(tip('fur'))
  e.create('dune:wks_pundi_rice').displayName('Pundi Rice').tooltip(tip('rice'))
  e.create('dune:wks_pundi_bowl').displayName('Bowl of Pundi Rice').maxStackSize(16)
    .food(f => f.nutrition(8).saturation(0.7))
})
