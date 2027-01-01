// A right click on an entity is two events. MineColonies lets the types of its tag "allowinteract" through on the first only:
// on the second it says "You do not have permission to do this in this colony!" at each click on one of our people.
// That second event is of no use to Easy NPC nor to a villager (the trader of a town), so it ends here, before MineColonies hears of it.
NativeEvents.onEvent('highest', 'net.neoforged.neoforge.event.entity.player.PlayerInteractEvent$EntityInteractSpecific', e => {
  const type = String(e.getTarget().type)
  if (!type.startsWith('easy_npc:') && type != 'minecraft:villager') return
  e.setCancellationResult('pass')
  e.setCanceled(true)
})
