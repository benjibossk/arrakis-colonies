// Three court things (models: tools/gen_props3_relief.py; use: server_scripts/dune_props3.js).
// The court dagger is no better than the blades already there; the bodkin is small and weak.
StartupEvents.registry('item', e => {
  e.create('dune:emperors_blade', 'sword').displayName('Court Dagger').tier('iron')
    .attackDamageBaseline(4).speedBaseline(-2.3).maxDamage(800).rarity('epic')
  e.create('dune:bodkin', 'sword').displayName('Bodkin').tier('iron')
    .attackDamageBaseline(0).speedBaseline(-1.2).maxDamage(200)
  e.create('dune:arbiter_medallion').displayName('Arbiter\'s Medallion').maxStackSize(1)
})
