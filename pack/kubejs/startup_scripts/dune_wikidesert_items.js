// Stillsuit filters, paracompass, baliset and the pioneer plants (server_scripts/dune_wikidesert*.js).
global.wkdHooks = { plantTick: null }   // filled by dune_wikidesert_plants.js
StartupEvents.registry('item', e => {
  e.create('dune:wkd_filter').displayName('Stillsuit Filters').maxStackSize(16)
  e.create('dune:wkd_paracompass').displayName('Paracompass').maxStackSize(1)
  e.create('dune:wkd_baliset').displayName('Baliset').maxStackSize(1)
  e.create('dune:wkd_creosote_leaf').displayName('Creosote Leaves')
  e.create('dune:wkd_date').displayName('Dates').food(f => f.nutrition(3).saturation(0.4))
})

// The plants are blocks, so that putting one down goes through the protection of colonies and claims like any block.
StartupEvents.registry('block', e => {
  const plant = (id, name) => e.create(id).displayName(name).soundType('grass').hardness(0).resistance(0)
    .notSolid().noCollision().renderType('cutout').box(2, 0, 2, 14, 13, 14)
    .randomTick(t => { if (global.wkdHooks.plantTick) global.wkdHooks.plantTick(t) })   // falls when its ground is gone
  // these two change their soil when planted: once down they are rooted and give nothing back, or breaking and
  // planting one again would fix sand without end
  plant('dune:wkd_grass', 'Poverty Grass Tuft').noDrops()
  plant('dune:wkd_creosote', 'Creosote Cutting').noDrops()
  plant('dune:wkd_shoot', 'Date Stone')
  // the cluster of a grown palm: picked, never carried away
  plant('dune:wkd_date_cluster', 'Date Cluster').noDrops()
})
