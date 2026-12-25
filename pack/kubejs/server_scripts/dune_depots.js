// The depots of the front (dune_front.js) and of the great battle (dune_battle.js), once they serve no more: the barrel
// and its post leave the world as soon as their ground is loaded. A barrel that still holds something waits for a
// player, who gets it all: nothing is ever destroyed with it.

const DEPOT_KEY = 'dune_old_depots'
const DEPOT_NEAR = 32
const depotOld = s => frontJson(s, DEPOT_KEY, [])
const depotSame = (a, b) => !!a && !!b && a.x == b.x && a.y == b.y && a.z == b.z
// the depot of an operation that is open, or of a battle that is prepared or fought
const depotUsed = (s, d) => (frontLive(warGet(s)) && depotSame(frontSite(s), d)) || depotSame(battleSite(s), d) && !battleSite(s).idle
const depotLoaded = (s, x, z) => frontLevel(s).isLoaded(new FrontPos(x, 64, z))

// post: [x, y, z, fences], the lantern on top. The front of older worlds did not write it down
function depotPost(s, site) {
  if (site.post) return [site.post[0], site.post[1], site.post[2], site.post[3] || 4]
  const x = site.x - site.dz * 2, z = site.z + site.dx * 2
  if (!depotLoaded(s, x, z)) return null
  const level = frontLevel(s), high = frontHigh(level, x, z)
  for (let y = high + 4; y > high - 6; y--) if (String(level.getBlock(x, y, z).id) == 'minecraft:lantern') return [x, y - 3, z, 3]
  return [x, high, z, 3]
}
// Returns false when the barrel must wait. p: who gets what it holds, or whoever is near
function depotEmpty(s, d, p) {
  const block = frontLevel(s).getBlock(d.x, d.y, d.z)
  if (String(block.id) != 'minecraft:barrel') return true
  const box = block.entity
  let some = false
  for (let i = 0; box && i < box.getContainerSize(); i++) if (!box.getItem(i).isEmpty()) some = true
  if (some) {
    let to = p || joueurs(s).filter(q => q.isAlive() && frontFar(q, d.x, d.z) <= DEPOT_NEAR).sort((a, b) => frontFar(a, d.x, d.z) - frontFar(b, d.x, d.z))[0]
    if (!to) return false
    for (let i = 0; i < box.getContainerSize(); i++) {
      let stack = box.getItem(i)
      if (!stack.isEmpty()) to.give(box.removeItem(i, stack.getCount()))
    }
    to.tell(TR('front.depot.back').color('yellow'))
  }
  frontRun(s, `execute if block ${d.x} ${d.y} ${d.z} minecraft:barrel run setblock ${d.x} ${d.y} ${d.z} minecraft:air`)
  return true
}
// true when nothing is left of it
function depotRemove(s, d, p) {
  if (!depotLoaded(s, d.x, d.z)) return false
  const post = depotPost(s, d)
  if (!post || !depotLoaded(s, post[0], post[2]) || !depotEmpty(s, d, p)) return false
  for (let i = post[3]; i >= 0; i--) {
    let at = `${post[0]} ${post[1] + i} ${post[2]}`
    frontRun(s, `execute if block ${at} minecraft:${i == post[3] ? 'lantern' : 'dark_oak_fence'} run setblock ${at} minecraft:air`)
  }
  return true
}
// The depot serves no more: now if it can be, else when its ground is loaded or somebody comes for what it holds
function depotLeave(s, site, p) {
  if (!site || site.y === null) return
  const d = { x: site.x, y: site.y, z: site.z, dx: site.dx, dz: site.dz, post: site.post || null }
  const old = depotOld(s), left = old.filter(o => !depotSame(o, d))
  if (!depotRemove(s, d, p)) left.push(d)
  if (left.length || old.length) frontKeep(s, DEPOT_KEY, left)
}
function depotClean(s) {
  const old = depotOld(s)
  if (!old.length) return
  const left = old.filter(d => !depotUsed(s, d) && !depotRemove(s, d))
  if (left.length != old.length) frontKeep(s, DEPOT_KEY, left)
}
// The field of the great battle rests until a player asks the way to it again (battleWay)
function depotRest(s) {
  const site = battleSite(s)
  if (!site || site.idle || battleBusy()) return
  site.idle = true
  frontKeep(s, 'dune_battle_site', site)
  depotLeave(s, site)
}
// The front between two operations: also a depot left by an older version
function depotFront(s) {
  const site = frontSite(s)
  if (!site || site.y === null || site.idle || frontLive(warGet(s))) return
  site.idle = true
  frontKeep(s, 'dune_front_site', site)
  depotLeave(s, site)
}
ServerEvents.tick(e => {
  if (e.server.tickCount % 100 != 50 || e.server.players.size() == 0) return
  depotFront(e.server)
  depotClean(e.server)
})
