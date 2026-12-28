// The sandsnork: a player buries themselves in the sand where they stand, breathes through the tube,
// lets a patrol go by or lies in wait. The burying itself (unseen, air counted, sneak to come out) is in
// the dune-worms mod (SandsnorkEntity); here are the item, the places where one may bury and the air.
const SNK = {
  item: 'dune:sand_snorkel',
  air: 1200,          // ticks of air
  suited: 3600,       // with a whole stillsuit, which gives the breath's water back
}

ItemEvents.rightClicked(SNK.item, e => {
  let p = e.player
  if (!p || String(e.hand) != 'MAIN_HAND' || p.vehicle || p.spectator) return
  // the same click may just have brought the player out
  if (p.cooldowns.isOnCooldown(e.item.item)) return
  if (!p.onGround() || p.isInWater()) { p.tell(TR('snk.stand').color('gray')); return }
  if (!SAND.includes(String(p.block.down.id))) { p.tell(TR('snk.sand_only').color('gray')); return }
  let suit = ['head', 'chest', 'legs', 'feet'].every(s => isStillsuit(p, s) == true)
  let Snork = Java.loadClass('fr.dune.worms.snork.SandsnorkEntity')
  if (Snork.bury(p, suit ? SNK.suited : SNK.air) != true) return
  p.swing(e.hand, true)
  p.tell(TR('snk.hint').color('yellow'))
})

ServerEvents.recipes(e => {
  e.shapeless(SNK.item, ['minecraft:copper_ingot', 'minecraft:copper_ingot', 'minecraft:leather', 'minecraft:string'])
})
