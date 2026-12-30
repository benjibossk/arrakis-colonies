// The Emperor's camp on Arrakis (dune:imperial_hutment, tools/place_emperor.py): the suspensor column.
// Right-click the lodestone at the centre of the hall to rise to the ship hanging above, and the lodestone of its lower
// deck to come down. The two stand on the axis of the template, EMP_RISE blocks apart, however the place is turned.

const EMP_RISE = 38          // gen: place_emperor.py LIFT
const EMP_STRUCTURE = 'dune:imperial_hutment'

function empInside(level, x, y, z) {
  try {
    let found = level.structureManager()['getStructureWithPieceAt(net.minecraft.core.BlockPos,net.minecraft.tags.TagKey)'](new ArkPos(x, y, z), ArkTagKey.create(ArkRegistries.STRUCTURE, ArkRL.parse(EMP_STRUCTURE)))
    return !!found && found.isValid() == true
  } catch (err) { console.error('[dune] the Emperor\'s column was not read: ' + err); return false }
}

// the floor the column would set one down on: up from the hall, down from the ship; null if it is not there or is blocked
function empLanding(level, x, y, z) {
  for (let way of [EMP_RISE, -EMP_RISE]) {
    let to = y + way
    if (String(level.getBlock(x, to, z).id) != 'minecraft:lodestone') continue
    let free = [1, 2].every(h => String(level.getBlock(x, to + h, z).id) == 'minecraft:air')
    return free ? to : null
  }
  return null
}

BlockEvents.rightClicked('minecraft:lodestone', e => {
  let p = e.player, b = e.block
  if (!p || String(e.hand) != 'MAIN_HAND' || String(e.item.id) == 'minecraft:compass') return
  if (!empInside(p.level, b.x, b.y, b.z)) return
  let to = empLanding(p.level, b.x, b.y, b.z)
  if (to === null) return
  p.fallDistance = 0
  p.teleportTo(b.x + 0.5, to + 1, b.z + 0.5)
  p.server.runCommandSilent(`execute at ${p.username} run playsound minecraft:block.beacon.power_select player ${p.username} ~ ~ ~ 0.7 1.6`)
  e.cancel()
})

// the pads are not to be carried off: without them the ship could not be reached
BlockEvents.broken('minecraft:lodestone', e => {
  if (e.player && !e.player.creative && empInside(e.player.level, e.block.x, e.block.y, e.block.z)) e.cancel()
})
// nor blown up (a lodestone withstands no more than stone): nothing explodes inside the Emperor's camp
LevelEvents.beforeExplosion(e => {
  if (e.level.getServer() && empInside(e.level, Math.floor(e.x), Math.floor(e.y), Math.floor(e.z))) e.cancel()
})
