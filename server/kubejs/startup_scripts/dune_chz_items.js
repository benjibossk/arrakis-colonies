// Chusuk and Ecaz: the things of the luthier (server_scripts/dune_chz*.js).
StartupEvents.registry('item', e => {
  ;[['billet', 'Luthier Billet'], ['shell', 'Instrument Shell'], ['pegstock', 'Peg Blank'], ['pegs', 'Tuning Pegs'],
    ['strings', 'String Set'], ['unfinished', 'Unfinished Instrument'], ['untuned', 'Untuned Instrument']]
    .forEach(it => e.create('dune:chz_' + it[0]).displayName(it[1]))
  e.create('dune:chz_baliset').displayName('Chusuk Baliset').maxStackSize(1)
})
