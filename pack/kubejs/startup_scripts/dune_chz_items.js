// Chusuk and Ecaz: the things of the luthier (server_scripts/dune_chz*.js).
StartupEvents.registry('item', e => {
  ;[['billet', 'Luthier Billet'], ['shell', 'Instrument Shell'], ['pegstock', 'Peg Blank'], ['pegs', 'Tuning Pegs'],
    ['strings', 'String Set'], ['unfinished', 'Unfinished Instrument'], ['untuned', 'Untuned Instrument']]
    .forEach(it => e.create('dune:chz_' + it[0]).displayName(it[1]))
  e.create('dune:chz_baliset').displayName('Chusuk Baliset').maxStackSize(1)
})
// The hufuf vine of Ecaz: what it gives, and the krimskell snare. The cutting is the block itself.
StartupEvents.registry('item', e => {
  ;[['stems', 'Hufuf Vine Stems'], ['retted', 'Retted Stems'], ['fibre', 'Krimskell Fibre'], ['rope', 'Krimskell Rope']]
    .forEach(it => e.create('dune:chz_' + it[0]).displayName(it[1]))
  e.create('dune:chz_snare').displayName('Krimskell Snare').maxStackSize(16)
})
StartupEvents.registry('block', e => {
  e.create('dune:chz_trellis').displayName('Vine Trellis').soundType('wood').hardness(1).resistance(1)
    .notSolid().renderType('cutout').box(0, 12, 0, 16, 16, 16)
  // only the planter takes a vine back (dune_chz_vine.js), so the block drops nothing by itself
  ;[['vine', 'Hufuf Vine Cutting'], ['vine_grow', 'Growing Hufuf Vine'], ['vine_ripe', 'Ripe Hufuf Vine']].forEach(it => {
    e.create('dune:chz_' + it[0]).displayName(it[1]).soundType('grass').hardness(0).resistance(0)
      .notSolid().noCollision().renderType('cutout').box(2, 0, 2, 14, 16, 14).noDrops()
  })
})
// Ecaz fogwood grown in a box: it takes the shape of what its keeper does nearby (server_scripts/dune_chz_fog.js).
StartupEvents.registry('block', e => {
  const grown = (id, name) => e.create('dune:' + id).displayName(name).soundType('wood').hardness(1.5).resistance(1200).notSolid().noDrops()
  grown('chz_box', 'Boxed Fogwood Sapling').box(2, 0, 2, 14, 12, 14)
  grown('chz_box_young', 'Young Fogwood').box(2, 0, 2, 14, 14, 14)
  ;[['spiral', 'Spiral'], ['blade', 'Blade'], ['sheaf', 'Sheaf'], ['arch', 'Arch']].forEach(k => {
    grown('chz_box_' + k[0], 'Grown Fogwood (' + k[1] + ')').box(2, 0, 2, 14, 16, 14)
    e.create('dune:chz_sculpt_' + k[0]).displayName('Living Fogwood: ' + k[1]).soundType('wood').hardness(1).resistance(2)
      .notSolid().box(3, 0, 3, 13, 16, 13)
  })
})
