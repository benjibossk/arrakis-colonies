// The repair yard: a Create deployer set to "use" and filled with iron ingots or plasteel sheets mends the vehicle that
// stands two blocks in front of it, a quarter of its health a stroke. The vehicle itself takes the sheets (dune-vehicles,
// VehicleEntity.interact). Without this file the deployer would climb into a vehicle that is whole, and keep its seat.
const ryMends = (health, max, repairItem) => repairItem === true && health < max
ItemEvents.entityInteracted(e => {
  let v = e.target
  if (!String(v.type).startsWith('dune_vehicles:') || e.player.isFake() != true) return
  if (!ryMends(Number(v.health()), Number(v.kind().maxHealth), e.item.hasTag('dune_vehicles:repair') == true)) e.cancel()
})
