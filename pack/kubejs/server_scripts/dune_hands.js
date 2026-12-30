// A place that refuses a click (fort, hunt, bridge, stage...) cancels it on the server only: the client already took one
// item from the hand, or emptied the bucket, and shows a false count until the inventory moves. Heard before every other
// script, looked at one tick later: a click refused by anyone sends the inventory again.
const HANDS_CLICKS = ['RightClickBlock', 'RightClickItem'].map(k => 'net.neoforged.neoforge.event.entity.player.PlayerInteractEvent$' + k)
function handsClick(e) {
  let p = e.getEntity(), s = p.server
  if (!s || !p.inventoryMenu || e.getItemStack().isEmpty()) return
  s.scheduleInTicks(1, () => { if (e.isCanceled()) p.inventoryMenu.sendAllDataToRemote() })
}
HANDS_CLICKS.forEach(type => NativeEvents.onEvent('highest', type, e => handsClick(e)))
