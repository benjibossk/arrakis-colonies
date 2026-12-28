// The water gauge of the water barrier (server_scripts/dune_waterline.js)
StartupEvents.registry('item', e => {
  e.create('dune:water_gauge').displayName('Water Gauge').maxStackSize(1)
})
