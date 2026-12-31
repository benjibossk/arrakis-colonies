// A right click on an entity is two events. MineColonies lets the types of its tag "allowinteract" through on the first only:
// on the second it says "You do not have permission to do this in this colony!" at each click on one of our people.
// That second event is of no use to Easy NPC, so it ends here, before MineColonies hears of it.
NativeEvents.onEvent('highest', 'net.neoforged.neoforge.event.entity.player.PlayerInteractEvent$EntityInteractSpecific', e => {
  if (!String(e.getTarget().type).startsWith('easy_npc:')) return
  e.setCancellationResult('pass')
  e.setCanceled(true)
})
