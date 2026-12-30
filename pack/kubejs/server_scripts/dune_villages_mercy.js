// priority: 1
// A duel marked mercy (DUELS, dune_duel.js) never kills the player: who falls has lost, and keeps their life and their
// items. Read before the other death handlers, so that nothing else counts a death. Every other duel kills as before.
EntityEvents.death('minecraft:player', e => {
  const p = e.entity, d = duelOf(p)
  if (!d || !DUELS[d.key].mercy || landsForced(e.source)) return
  const s = p.server, name = String(p.username)
  p.setHealth(p.getMaxHealth())
  duelEnd(s, String(p.uuid), 'dead')
  // after the tick of the blow, or what struck goes on hurting the one who was spared
  s.scheduleInTicks(1, () => {
    if (!playerNamed(s, name)) return
    Array.from(['minecraft:poison', 'minecraft:wither']).forEach(k => s.runCommandSilent(`effect clear ${name} ${k}`))
    s.runCommandSilent(`effect give ${name} minecraft:fire_resistance 5 0 true`)
  })
  e.cancel()
})
