// The pioneer plants, after the order Pardot Kynes followed (wiki): grass fixes the dune, shrubs make soil on the
// fixed ground, the date palm needs that soil and water. Each step asks for the one before and changes the ground.
// The places, counts and harvests are our own rules. A palm counts as a tree of its green region (dune_green.js).
const WKD_GRASS_GROUND = ['minecraft:sand', 'minecraft:red_sand', 'dunemm:rocksand']
const WKD_NEED_GRASS = 4, WKD_NEED_BUSH = 3, WKD_AROUND = 6

function wkdCount(level, b, id) {
  let n = 0
  for (let x = -WKD_AROUND; x <= WKD_AROUND; x++) for (let z = -WKD_AROUND; z <= WKD_AROUND; z++) for (let y = -2; y <= 2; y++) {
    if (String(level.getBlock(b.x + x, b.y + y, b.z + z).id) == id) n++
  }
  return n
}
// The ground under a plant just put down changes a tick later, if the plant is still there: a claim or a colony
// that refused it has taken it back by then
function wkdSoil(e, plant, ground, key) {
  const level = e.level, x = e.block.x, y = e.block.y, z = e.block.z, p = e.player, server = level.server
  server.scheduleInTicks(2, () => {
    if (String(level.getBlock(x, y, z).id) != plant) return
    if (ground) server.runCommandSilent(`execute in ${level.dimension} run setblock ${x} ${y - 1} ${z} ${ground}`)
    if (p) p.setStatusMessage(TR(key).color('green'))
  })
}
function wkdRefuse(e, key, a, b) {
  if (e.player) e.player.tell((a === undefined ? TR(key) : TR(key, a, b)).color('gray'))
  e.cancel()
}
const wkdDesert = e => String(e.level.dimension) == 'dune:arrakis'

BlockEvents.placed('dune:wkd_grass', e => {
  if (!wkdDesert(e)) return
  const under = String(e.block.down.id)
  if (WKD_GRASS_GROUND.indexOf(under) < 0) return wkdRefuse(e, 'wkd.plant.grass_ground')
  wkdSoil(e, 'dune:wkd_grass', under == 'dunemm:rocksand' ? '' : 'dunemm:rocksand', 'wkd.plant.grass_done')
})
BlockEvents.placed('dune:wkd_creosote', e => {
  if (!wkdDesert(e)) return
  const under = String(e.block.down.id), n = wkdCount(e.level, e.block, 'dune:wkd_grass')
  if ((under != 'dunemm:rocksand' && under != 'minecraft:coarse_dirt') || n < WKD_NEED_GRASS) {
    return wkdRefuse(e, 'wkd.plant.creosote_need', String(n), String(WKD_NEED_GRASS))
  }
  wkdSoil(e, 'dune:wkd_creosote', 'minecraft:coarse_dirt', 'wkd.plant.creosote_done')
})
BlockEvents.placed('dune:wkd_shoot', e => {
  if (!wkdDesert(e)) return
  const n = wkdCount(e.level, e.block, 'dune:wkd_creosote')
  if (String(e.block.down.id) != 'minecraft:coarse_dirt' || n < WKD_NEED_BUSH) {
    return wkdRefuse(e, 'wkd.plant.palm_need', String(n), String(WKD_NEED_BUSH))
  }
  wkdSoil(e, 'dune:wkd_shoot', '', 'wkd.plant.palm_water')
})

// Every block of a grown palm, from the shoot: [dx, dy, dz, block]
function wkdPalm() {
  const out = [], leaf = 'minecraft:jungle_leaves[persistent=true]'
  for (let y = 0; y < 4; y++) out.push([0, y, 0, 'minecraft:jungle_log'])
  out.push([0, 4, 0, leaf])
  ;[[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(d => {
    out.push([d[0], 4, d[1], leaf], [2 * d[0], 4, 2 * d[1], leaf], [3 * d[0], 3, 3 * d[1], leaf])
  })
  out.push([1, 3, 0, 'dune:wkd_date_cluster'])
  return out
}
// Water at the foot of the shoot: the palm rises only into empty air
function wkdGrow(server, p, level, x, y, z) {
  const parts = wkdPalm()
  const taken = parts.some((q, i) => i > 0 && String(level.getBlock(x + q[0], y + q[1], z + q[2]).id) != 'minecraft:air')
  if (taken) { p.tell(TR('wkd.plant.no_room').color('gray')); return false }
  parts.forEach(q => server.runCommandSilent(`execute in ${level.dimension} run setblock ${x + q[0]} ${y + q[1]} ${z + q[2]} ${q[3]}`))
  soundAt(level, x, y, z, 'minecraft:item.bone_meal.use', 'block', 1, 0.8)
  p.tell(TR('wkd.plant.palm_done').color('green'))
  const cell = greenCell(server, x, z)
  if (!cell) return true
  const before = greenOf(cell)
  if (cell.p.length < GREEN_TREES && !cell.p.some(t => t[0] == x && t[1] == y && t[2] == z)) cell.p.push([x, y, z])
  cell.w = Math.min(GREEN_WATER, cell.w + 1)
  greenGrown(server, p, cell, before)
  return true
}

BlockEvents.rightClicked('dune:wkd_shoot', e => {
  const p = e.player
  if (String(e.hand) != 'MAIN_HAND' || String(e.item.id) != 'dune:literjon' || String(p.level.dimension) != 'dune:arrakis') return
  if (wkdGrow(p.server, p, p.level, e.block.x, e.block.y, e.block.z) && !p.isCreative()) e.item.count--
  e.cancel()
})

// ---------- picking ----------
// Once a game day for each plant, whoever picks it
function wkdPick(p, b) {
  const data = p.server.persistentData, day = wkdDay(p.server), key = b.x + ',' + b.y + ',' + b.z
  let all = {}
  try { all = JSON.parse(String(data.getString('wkd_picked')) || '{}') } catch (err) { all = {} }
  if (all[key] == day) { p.setStatusMessage(TR('wkd.plant.tomorrow').color('gray')); return false }
  Object.keys(all).forEach(k => { if (all[k] != day) delete all[k] })
  all[key] = day
  data.putString('wkd_picked', JSON.stringify(all))
  soundAt(p.level, b.x, b.y, b.z, 'minecraft:block.sweet_berry_bush.pick_berries', 'block', 1, 1)
  return true
}
function wkdHarvest(id, give) {
  BlockEvents.rightClicked(id, e => {
    const p = e.player
    if (String(e.hand) != 'MAIN_HAND' || !e.item.isEmpty()) return
    if (wkdPick(p, e.block)) give(p)
    e.cancel()
  })
}
wkdHarvest('dune:wkd_grass', p => p.give(Item.of('dune:wkd_grass')))
wkdHarvest('dune:wkd_creosote', p => p.give(Item.of('dune:wkd_creosote_leaf', 2)))
wkdHarvest('dune:wkd_date_cluster', p => {
  p.give(Item.of('dune:wkd_date', 3))
  if (Math.random() < 1 / 3) p.give(Item.of('dune:wkd_shoot'))
})

ItemEvents.foodEaten('dune:wkd_date', e => { hydrate(e.player, 1) })   // dune_survival.js
// The Fremen rub their bare hands with creosote leaves and work without gloves (wiki): here, a few minutes of haste
ItemEvents.rightClicked('dune:wkd_creosote_leaf', e => {
  const p = e.player
  p.potionEffects.add('minecraft:haste', 3600, 0, false, false)
  if (!p.isCreative()) e.item.count--
  p.setStatusMessage(TR('wkd.plant.hands').color('green'))
  e.cancel()
})

// ---------- no plant in the air ----------
// What each plant stands on; the cluster hangs from the leaves. Grass rides out the shifting sands.
const WKD_SOIL = ['dunemm:rocksand', 'minecraft:coarse_dirt', 'minecraft:dirt', 'minecraft:grass_block', 'minecraft:moss_block']
const WKD_STANDS = {
  'dune:wkd_grass': WKD_SOIL.concat(WKD_GRASS_GROUND, ['dune:soft_sand', 'dune:drum_sand']),
  'dune:wkd_creosote': WKD_SOIL,
  'dune:wkd_shoot': WKD_SOIL
}
function wkdHeld(level, x, y, z) {
  const id = String(level.getBlock(x, y, z).id)
  if (id == 'dune:wkd_date_cluster') return String(level.getBlock(x, y + 1, z).id) == 'minecraft:jungle_leaves'
  return !WKD_STANDS[id] || WKD_STANDS[id].indexOf(String(level.getBlock(x, y - 1, z).id)) >= 0
}
// The block at x, y, z has changed: the plant above it, or the cluster under it, falls a tick later if nothing holds it
function wkdUpdated(level, x, y, z) {
  for (let dy = -1; dy <= 1; dy += 2) {
    let py = y + dy
    if (wkdHeld(level, x, py, z)) continue
    level.server.scheduleInTicks(1, () => {
      if (!wkdHeld(level, x, py, z)) level.server.runCommandSilent(`execute in ${level.dimension} run setblock ${x} ${py} ${z} minecraft:air destroy`)
    })
  }
}
// Listening to every block update of the world would cost a script call for each one, and a Create factory makes
// thousands. A block broken by a player is seen at once; for the rest (explosion, piston, storm) the plant looks at its
// own ground on its random tick (startup script), about once a minute.
BlockEvents.broken(e => { wkdUpdated(e.level, e.block.x, e.block.y, e.block.z) })
// a server script cannot write in global, only inside an object the startup script left there
if (typeof global != 'undefined' && global.wkdHooks) global.wkdHooks.plantTick = t => {
  let b = t.block
  if (!wkdHeld(b.level, b.x, b.y, b.z)) b.level.server.runCommandSilent(`execute in ${b.level.dimension} run setblock ${b.x} ${b.y} ${b.z} minecraft:air destroy`)
}
