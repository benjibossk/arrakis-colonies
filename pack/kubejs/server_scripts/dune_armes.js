// Weapons with an effect of their own.

// ---------- Gom Jabbar: the needle barely wounds, meta-cyanide does the rest ----------
EntityEvents.beforeHurt(e => {
  const a = e.source.actual
  // only a hand-to-hand strike: a dart fired while holding the needle in hand is not poisoned
  if (!a || !a.isLiving() || !e.source.immediate || e.source.immediate.id != a.id) return
  if (a.mainHandItem.id != 'dune:lame_gom_jabbar' || !e.entity.isLiving()) return
  e.entity.potionEffects.add('minecraft:poison', 120, 1)
  e.entity.potionEffects.add('minecraft:weakness', 120, 0)
})

// ---------- Hunter-seeker: a poisoned needle on suspensors that only sees movement ----------
// A target that keeps still long enough is lost, and the needle falls to the ground.
const SEEKER = {
  range: 32, cooldown: 100, life: 200,
  speed: 0.6, damage: 14, still: 60,                // launched by a player at a monster
  enemySpeed: 0.3, enemyDamage: 4, enemyStill: 30,  // sent by House Harkonnen at a player
  period: 6000, chance: 0.2
}
let seekers = []

const seekerBlocked = (level, x, y, z) => level.getBlock(Math.floor(x), Math.floor(y), Math.floor(z)).blockState.blocksMotion()

// Launches one needle at the target. owner is null when it is sent by House Harkonnen.
function launchSeeker(level, x, y, z, target, owner) {
  const drone = level.createEntity('minecraft:item_display')
  drone.mergeNbt('{item:{id:"dune:hunter_seeker",count:1},item_display:"none",teleport_duration:1,transformation:{left_rotation:[0f,0f,0f,1f],right_rotation:[0f,0f,0f,1f],translation:[0f,0f,0f],scale:[0.6f,0.6f,0.6f]},brightness:{sky:9,block:9}}')
  drone.setPosition(x, y, z)
  drone.addTag('dune_seeker')
  if (!owner) drone.addTag('dune_air_foe') // what the turrets of dune_defenses fire at
  drone.spawn()
  seekers.push({ drone: drone, target: target, owner: owner, age: 0, still: 0, px: target.x, pz: target.z })
}

function dropSeeker(k) {
  const d = k.drone
  d.level.server.runCommandSilent(`execute in ${d.level.dimension} run summon item ${d.x} ${d.y} ${d.z} {Item:{id:"${k.owner ? 'dune:hunter_seeker' : 'dune:seeker_captured'}",count:1},PickupDelay:20}`)
  soundAt(d.level, d.x, d.y, d.z, 'minecraft:block.chain.fall', 'hostile', 0.6, 1.8)
}

// Moves one needle; returns false once it is spent.
function flySeeker(k) {
  const d = k.drone, t = k.target
  if (!d.alive) return false
  k.age++
  if (!t.alive || String(t.level.dimension) != String(d.level.dimension) || k.age > SEEKER.life) { dropSeeker(k); return false }
  const moved = Math.abs(t.x - k.px) + Math.abs(t.z - k.pz) > 0.02
  k.px = t.x; k.pz = t.z
  k.still = moved ? 0 : k.still + 1
  // with the detector of the War of Assassins (dune_assassins.js) a needle of the enemy is shaken off twice as fast
  if (k.still > (k.owner ? SEEKER.still : SEEKER.enemyStill / (typeof cseHolds == 'function' && cseHolds(t, 'detector') ? 2 : 1))) {
    if (!k.owner) t.setStatusMessage(TR('seeker.lost').color('green'))
    dropSeeker(k)
    return false
  }
  const vx = t.x - d.x, vy = t.y + t.eyeHeight * 0.7 - d.y, vz = t.z - d.z
  const dist = Math.sqrt(vx * vx + vy * vy + vz * vz)
  if (dist < 0.9) {
    // "by" the launcher itself: the slow needle goes through a Holtzman shield, like a slow blade
    d.level.server.runCommandSilent(`damage ${t.uuid} ${k.owner ? SEEKER.damage : SEEKER.enemyDamage} minecraft:sting${k.owner ? ' by ' + k.owner.uuid : ''}`)
    if (t.alive) t.potionEffects.add('minecraft:poison', 160, 1)
    soundAt(d.level, d.x, d.y, d.z, 'minecraft:entity.bee.sting', 'hostile', 1, 0.8)
    return false
  }
  const step = Math.min(dist, k.owner ? SEEKER.speed : SEEKER.enemySpeed) / dist
  const nx = d.x + vx * step, ny = d.y + vy * step, nz = d.z + vz * step
  if (seekerBlocked(d.level, nx, ny, nz)) { dropSeeker(k); return false }
  d.setPositionAndRotation(nx, ny, nz, -Math.atan2(vx, vz) * 180 / Math.PI, -Math.asin(vy / dist) * 180 / Math.PI)
  if (k.age % 10 == 1) soundAt(d.level, nx, ny, nz, 'minecraft:entity.bee.loop_aggressive', 'hostile', 0.5, 2)
  return true
}

// Closest monster the player is looking at, in plain sight.
function seekerTarget(p) {
  const look = p.getLookAngle()
  let best = null, bestD = SEEKER.range
  p.level.getEntitiesWithin(p.boundingBox.inflate(SEEKER.range)).forEach(t => {
    if (t == p || !t.living || !t.alive || !t.monster) return
    const vx = t.x - p.x, vy = t.y + t.eyeHeight * 0.6 - p.eyeY, vz = t.z - p.z
    const d = Math.sqrt(vx * vx + vy * vy + vz * vz)
    if (d >= bestD || d < 0.5 || (vx * look.x() + vy * look.y() + vz * look.z()) / d < 0.95) return
    if (p.hasLineOfSight(t)) { best = t; bestD = d }
  })
  return best
}

ItemEvents.rightClicked('dune:hunter_seeker', e => {
  const p = e.player
  if (p.isSpectator() || p.getCooldowns().isOnCooldown(e.item.item)) return
  const target = seekerTarget(p), look = p.getLookAngle()
  if (!target) { p.setStatusMessage(TR('seeker.no_target').color('red')); return }
  launchSeeker(e.level, p.x + look.x(), p.eyeY - 0.2 + look.y(), p.z + look.z(), target, p)
  p.getCooldowns().addCooldown(e.item.item, SEEKER.cooldown)
  p.swing(e.hand, true)
  if (!p.isCreative()) e.item.count--
})

// Sends a needle at a player from a spot with a clear path. Returns false when there is none.
function sendSeeker(p) {
  let i, k, a, x, y, z, clear
  for (i = 0; i < 24; i++) {
    a = Math.random() * 2 * Math.PI
    x = p.x + Math.cos(a) * 14; y = p.eyeY + 1 + Math.random() * 3; z = p.z + Math.sin(a) * 14
    clear = true
    for (k = 0; k <= 28 && clear; k++) clear = !seekerBlocked(p.level, x + (p.x - x) * k / 28, y + (p.eyeY - y) * k / 28, z + (p.z - z) * k / 28)
    if (!clear) continue
    launchSeeker(p.level, x, y, z, p, null)
    p.setStatusMessage(TR('seeker.hum').color('red'))
    return true
  }
  return false
}

ServerEvents.tick(e => {
  const s = e.server
  if (seekers.length) {
    seekers = seekers.filter(k => {
      let flying = false
      try { flying = flySeeker(k) } catch (err) { console.error('hunter-seeker: ' + err) }
      if (!flying) k.drone.discard()
      return flying
    })
  } else if (s.tickCount % 200 == 0) {
    // needles left behind by a restart or a script reload
    s.runCommandSilent('kill @e[type=item_display,tag=dune_seeker]')
  }
  // Harkonnen assassins: at night, against the sworn of House Atreides and the enemies of the Baron
  if (s.tickCount % SEEKER.period != 3000 || s.overworld().dayTime() % 24000 < 13000) return
  s.players.forEach(p => {
    if (p.isCreative() || p.isSpectator() || !p.alive || (typeof wkpLost == 'function' && wkpLost(p)) || Math.random() > SEEKER.chance) return
    if (String(p.persistentData.getString('faction')) == 'atreides' || p.persistentData.getInt('rep_harkonnen') < 0) sendSeeker(p)
  })
})

ServerEvents.commandRegistry(e => {
  const { commands: Commands, arguments: Arguments } = e
  e.register(Commands.literal('dune_seeker').requires(src => src.hasPermission(2))
    .then(Commands.argument('player', Arguments.PLAYER.create(e))
      .executes(c => sendSeeker(Arguments.PLAYER.getResult(c, 'player')) ? 1 : 0)))
})
