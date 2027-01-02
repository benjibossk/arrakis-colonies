// The secret door of a castle (tools/gen_caladan_capital.py). A leaf is two blocks standing on a lodestone: a click takes
// them away for three seconds, then they come back. The books open from both sides. The rock opens only from the side of
// its blackstone sill, so nobody comes in that way unless somebody inside lets them in. Nothing tells a visitor it is there.
// Only the clicks on these two blocks cost anything, and the leaves that are away, kept in the save until they are back.
const SDR = { open: 60, again: 20, mark: 'minecraft:lodestone', sill: 'minecraft:polished_blackstone' }
const SDR_LEAF = { 'minecraft:chiseled_bookshelf': 'minecraft:block.chiseled_bookshelf.pickup', 'minecraft:andesite': 'minecraft:block.deepslate.step' }
const SDR_SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]]
let sdrAway = null

function sdrLoad(s) {
  if (sdrAway) return sdrAway
  try { sdrAway = JSON.parse(String(s.persistentData.getString('dune_secret_doors')) || '[]') } catch (err) { sdrAway = []; console.error('[dune] the secret doors could not be read: ' + err) }
  return sdrAway
}
const sdrSave = s => s.persistentData.putString('dune_secret_doors', JSON.stringify(sdrAway))

// 'Block{minecraft:andesite}[a=b]' as a command writes it
const sdrWords = state => String(state).replace(/^Block\{(.+?)\}/, '$1')

// A shelf that truly holds books belongs to a player: taking it away would lose them.
const sdrHolds = b => !!b.entityData && /\bid:/.test(String(b.entityData))

// The foot of the leaf that holds this block, or null
function sdrFoot(level, x, y, z) {
  const id = String(level.getBlock(x, y, z).id)
  for (let d = 0; d < 2; d++) {
    if (String(level.getBlock(x, y - d - 1, z).id) != SDR.mark) continue
    let low = level.getBlock(x, y - d, z), high = level.getBlock(x, y - d + 1, z)
    if (String(low.id) != id || String(high.id) != id) return null
    if (id == 'minecraft:chiseled_bookshelf' && (String(low.blockState).indexOf('=false') >= 0 || String(high.blockState).indexOf('=false') >= 0 || sdrHolds(low) || sdrHolds(high))) return null
    return { y: y - d, low: sdrWords(low.blockState), high: sdrWords(high.blockState) }
  }
  return null
}

// The rock: the sill lies beside the lodestone, on the inner side. No sill: not a door.
function sdrInside(level, x, y, z, p) {
  for (let i = 0; i < 4; i++) {
    let dx = SDR_SIDES[i][0], dz = SDR_SIDES[i][1]
    if (String(level.getBlock(x + dx, y - 1, z + dz).id) == SDR.sill) return (p.x - x - 0.5) * dx + (p.z - z - 0.5) * dz > 0
  }
  return null
}

function sdrClick(e) {
  const p = e.player, b = e.block
  if (!p || String(e.hand) != 'MAIN_HAND') return
  const id = String(b.id), level = p.level, foot = sdrFoot(level, b.x, b.y, b.z)
  if (!foot) return
  if (id == 'minecraft:andesite' && sdrInside(level, b.x, foot.y, b.z, p) !== true) return
  const s = p.server, dim = String(level.dimension), away = sdrLoad(s)
  away.push({ d: dim, x: b.x, y: foot.y, z: b.z, low: foot.low, high: foot.high, t: SDR.open })
  sdrSave(s)
  s.runCommandSilent(`execute in ${dim} run setblock ${b.x} ${foot.y + 1} ${b.z} minecraft:air`)
  s.runCommandSilent(`execute in ${dim} run setblock ${b.x} ${foot.y} ${b.z} minecraft:air`)
  soundAt(level, b.x + 0.5, foot.y + 1, b.z + 0.5, SDR_LEAF[id], 'block', 0.6, 0.6)
  e.cancel()
}
Object.keys(SDR_LEAF).forEach(id => BlockEvents.rightClicked(id, e => sdrClick(e)))

// True once the leaf is whole again: its ground is loaded, nothing stands in it, and nobody built there.
function sdrShut(s, a) {
  // .0: the game moves a whole number to the middle of its block, and the box would then reach over the neighbour
  const at = `execute in ${a.d} positioned ${a.x}.0 ${a.y}.0 ${a.z}.0 if loaded ~ ~ ~ `
  if (!resultat(s, at + 'if block ~ ~ ~ minecraft:air if block ~ ~1 ~ minecraft:air')) return false
  if (resultat(s, at + 'if entity @e[type=!minecraft:item,dx=0,dy=1,dz=0]')) return false
  s.runCommandSilent(at + 'run setblock ~ ~ ~ ' + a.low)
  s.runCommandSilent(at + 'run setblock ~ ~1 ~ ' + a.high)
  s.runCommandSilent(at + `run playsound ${SDR_LEAF[a.low.replace(/\[.*/, '')]} block @a[distance=..16] ~ ~ ~ 0.6 0.5`)
  return true
}
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % SDR.again != 0) return
  const away = sdrLoad(s)
  if (!away.length) return
  const left = away.filter(a => { a.t -= SDR.again; return a.t > 0 || !sdrShut(s, a) })
  if (left.length == away.length) return
  sdrAway = left
  sdrSave(s)
})
ServerEvents.loaded(e => { sdrAway = null })
