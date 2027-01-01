// Prana-bindu as actions (#241), given by two skills of the common tree (K):
//   Reflexes    -> the sidestep: tap sneak twice. A short burst the way one is moving (to the right when standing),
//                  and no blade finds the body during it.
//   Silent Step -> the stillness: sneak without moving for 3 s. A worm on its way finds nothing to strike.
// A humming shield breaks the stillness, and a worm already out of the sand hunts by its own senses.
const PranaVec = Java.loadClass('net.minecraft.world.phys.Vec3')
const PRANA = { tap: 8, rest: 80, speed: 0.9, guard: 10, still: 3 }
let pranaStep = {} // uuid -> { x, z, mx, mz, down, tap, ready }
let pranaCalm = {} // uuid -> { x, z, n }

function pranaStill(p) { return p.tags.contains('dune_still') && p.isCrouching() && (pranaCalm[String(p.uuid)] || { n: 0 }).n >= PRANA.still }

function sidestep(p, st) {
  let dx = st.mx, dz = st.mz, d = Math.sqrt(dx * dx + dz * dz)
  if (d < 0.02) {
    let yaw = yawOf(p) * Math.PI / 180
    dx = -Math.cos(yaw); dz = -Math.sin(yaw); d = 1
  }
  p.setDeltaMovement(new PranaVec(dx / d * PRANA.speed, 0.2, dz / d * PRANA.speed))
  p.hurtMarked = true
  p.potionEffects.add('minecraft:resistance', PRANA.guard, 4, false, false)
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:entity.player.attack.sweep', 'player', 0.8, 1.6)
}

ServerEvents.tick(e => {
  const t = e.server.tickCount
  e.server.players.forEach(p => {
    if (p.isSpectator() || !p.tags.contains('dune_sidestep')) return
    const k = String(p.uuid), down = p.isCrouching()
    const st = pranaStep[k] || (pranaStep[k] = { x: p.x, z: p.z, mx: 0, mz: 0, down: down, tap: -99, ready: 0 })
    const dx = p.x - st.x, dz = p.z - st.z
    st.x = p.x; st.z = p.z
    // the way one was going before the taps: sneaking slows the feet at once
    // (averaged: the moves of a client come in bunches, and a single tick may well show none)
    if (!down && t - st.tap > PRANA.tap) { st.mx = st.mx * 0.7 + dx * 0.3; st.mz = st.mz * 0.7 + dz * 0.3 }
    if (down && !st.down) {
      if (t - st.tap <= PRANA.tap && t >= st.ready && p.onGround() && !p.vehicle) {
        sidestep(p, st)
        st.ready = t + PRANA.rest
        st.tap = -99
      } else st.tap = t
    }
    st.down = down
  })
  if (t % 20 != 0) return
  e.server.players.forEach(p => {
    if (!p.tags.contains('dune_still')) return
    const k = String(p.uuid), st = pranaCalm[k] || (pranaCalm[k] = { x: p.x, z: p.z, n: 0 })
    const moved = Math.abs(p.x - st.x) + Math.abs(p.z - st.z)
    st.x = p.x; st.z = p.z
    if (!p.isCrouching() || moved > 0.2 || BOUCLIER.isOn(p)) { st.n = 0; return }
    st.n++
    if (st.n == PRANA.still && wormWorld(p)) p.setStatusMessage(TR('prana.still').color('light_purple'))
  })
})
