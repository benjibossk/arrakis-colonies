// The swordmaster's rapier and the slip-tip in game (rules: dune_fence_engine.js)
// built here, not by the engine: KubeJS reads this file before dune_fence_engine.js
const fenceNow = { struck: {}, slip: {} }

EntityEvents.beforeHurt(e => {
  const a = e.source.actual, v = e.entity
  // only a hand-to-hand blow
  if (!a || !a.isLiving() || !v.isLiving() || !e.source.immediate || e.source.immediate.id != a.id) return
  const t = Number(a.level.time), who = String(a.uuid), foe = String(v.uuid)
  if (v.isPlayer()) fenceStruck(fenceNow, foe, who, t)
  if (!a.isPlayer()) return
  const main = String(a.mainHandItem.id), off = String(a.offHandItem.id)
  if (fenceRiposte(fenceNow, who, main, foe, t)) {
    e.damage = e.damage * FENCE.answer
    soundAt(v.level, v.x, v.y, v.z, 'minecraft:item.trident.hit', 'players', 0.7, 1.7)
  }
  const bout = typeof boutOf == 'function' && !!(boutOf(a) || (v.isPlayer() && boutOf(v))) // dune_challenge.js
  if (fenceSlip(fenceNow, who, main, off, bout, t)) {
    e.damage = e.damage + FENCE.slipHit
    v.potionEffects.add('minecraft:poison', FENCE.poison, 0)
  }
})
