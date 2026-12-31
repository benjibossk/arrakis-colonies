// The people who stand still (villagers with no AI: chiefs, factors, officers, guards) look at the player who comes
// close, and look ahead again once left alone. Only the head is turned: the game brings the body round by itself. The
// way they stood is their own yaw, which is never touched, so nothing has to be kept.
// Rules: tools/test_look.js. Reading of the yaw: dune_facing.js.

const LOK_NEAR = 6, LOK_HIGH = 3, LOK_EVERY = 10
// figures of a scene, whose pose means something, and the photographs
const LOK_STILL = ['dune_blade_show', 'dune_blade_body', 'lfc_face']
let lokHeads = {}   // id -> entity whose head is turned

// the yaw that looks from one point to another, in degrees (0 is south, 90 is west)
function lokYaw(from, to) { return Math.atan2(from.x - to.x, to.z - from.z) * 180 / Math.PI }
// the nearest player for each person: [{ who, at }]
function lokPairs(seen) {
  const best = {}
  seen.forEach(a => { if (a.d <= LOK_NEAR && (!best[a.id] || a.d < best[a.id].d)) best[a.id] = a })
  return best
}
function lokMay(en) {
  return String(en.type) == 'minecraft:villager' && en.isAlive() == true && en.isNoAi() == true && !LOK_STILL.some(t => en.getTags().contains(t) == true)
}
function lokStep(s) {
  const seen = []
  joueurs(s).forEach(p => {
    if (p.isSpectator() == true || p.isInvisible() == true) return
    p.level.getEntitiesWithin(AABB.of(p.x - LOK_NEAR, p.y - LOK_HIGH, p.z - LOK_NEAR, p.x + LOK_NEAR, p.y + LOK_HIGH, p.z + LOK_NEAR)).forEach(en => {
      if (lokMay(en)) seen.push({ id: String(en.uuid), en: en, p: p, d: Math.hypot(en.x - p.x, en.z - p.z) })
    })
  })
  const best = lokPairs(seen), now = {}
  Object.keys(best).forEach(id => {
    best[id].en.setYHeadRot(lokYaw(best[id].en, best[id].p))
    now[id] = best[id].en
  })
  Object.keys(lokHeads).forEach(id => {
    if (!now[id] && lokHeads[id].isRemoved() != true) lokHeads[id].setYHeadRot(yawOf(lokHeads[id]))
  })
  lokHeads = now
}
ServerEvents.tick(e => { if (e.server.tickCount % LOK_EVERY == 7) lokStep(e.server) })
