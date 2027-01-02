// Fleeing into a Coriolis storm aboard an ornithopter. Let go of the throttle and ride the currents: after thirty
// seconds the pursuers have lost the craft. Fight the wind and the hull suffers, then the engine chokes on sand and the
// craft glides down; the fuel comes back once it has landed. The server cannot steer a flown craft. Our own rule.
// A block-built ornithopter does the same, except that gliding at any speed rides the currents and its blocks take no harm.
const WKP_FLY = { high: 6, slow: 5, ride: 30, grace: 5, bite: 5, damage: 5, floor: 12, choke: 20, lost: 12000, far: 96 }
let wkpFly = {}    // pilot uuid -> this storm: { x, z, t, ride, fight, done, choked }

let wkpShips = null
try { wkpShips = Java.loadClass('fr.dune.ships.Aboard') } catch (err) { console.warn('[dune] dune_ships jar missing or older than the pack: no storm flight in block ships') }

// The block-built ornithopter a player stands or sits in, or null
function wkpAboard(p) {
  return wkpShips == null ? null : wkpShips.of(p)
}

// What the player flies, entity or ship, read the same way; null when somebody else has the controls
function wkpCraft(p) {
  const v = p.vehicle
  if (v != null && String(v.type) === 'dune_vehicles:ornithopter') {
    let driver = v.getControllingPassenger()
    if (driver == null || String(driver.uuid) !== String(p.uuid)) return null
    return { id: String(v.uuid), ship: false, x: v.x, y: v.y, z: v.z, fuel: Number(v.fuel()), health: Number(v.health()), glide: false }
  }
  const c = wkpAboard(p)
  if (c == null || !c.piloted(p)) return null
  return { id: String(c.id()), ship: true, x: c.x(), y: c.y(), z: c.z(), fuel: Number(c.fuel()), health: 0, glide: c.gliding() }
}

const wkpLost = p => Number(p.persistentData.getDouble('wkp_lost_until')) > wkpNow(p.server)

function wkpShake(p, v) {
  const crew = []
  p.server.players.forEach(q => {
    const c = v.ship ? wkpAboard(q) : null
    if (v.ship ? c != null && String(c.id()) === v.id : q.vehicle != null && String(q.vehicle.uuid) === v.id) crew.push(q)
  })
  crew.forEach(q => {
    q.persistentData.putDouble('wkp_lost_until', wkpNow(q.server) + WKP_FLY.lost)
    q.level.getEntities().forEach(en => {
      if (en.monster && en.target != null && String(en.target.uuid) === String(q.uuid)) en.setTarget(null)
    })
    q.tell(TR('wkp.fly.lost').color('green'))
  })
}

function wkpFlyOne(p, great) {
  if (String(p.level.dimension) !== 'dune:arrakis' || p.isCreative()) return
  const id = String(p.uuid), v = wkpCraft(p)
  if (v == null) return
  const bx = Math.floor(v.x), bz = Math.floor(v.z)
  if (!p.level.hasChunk(bx >> 4, bz >> 4) || v.y - p.level.getHeight(HM.MOTION_BLOCKING_NO_LEAVES, bx, bz) < WKP_FLY.high) return
  let st = wkpFly[id]
  if (!st) {
    wkpFly[id] = { x: v.x, z: v.z, t: 0, ride: 0, fight: 0, done: false, choked: false }
    p.tell(TR('wkp.fly.enter').color('gold'))
    return
  }
  const moved = Math.hypot(v.x - st.x, v.z - st.z)
  st.x = v.x; st.z = v.z; st.t++
  if (st.choked) return
  if (v.glide || moved <= WKP_FLY.slow) {
    st.ride++
    if (!st.done && st.ride >= WKP_FLY.ride) { st.done = true; wkpShake(p, v) }
    else if (!st.done) p.setStatusMessage(TR('wkp.fly.riding', String(st.ride), String(WKP_FLY.ride)).color('aqua'))
    return
  }
  if (st.t <= WKP_FLY.grace) return     // the time to let go and slow down
  st.fight += great ? 2 : 1
  p.setStatusMessage(TR('wkp.fly.fighting').color('red'))
  if (st.fight % WKP_FLY.bite < (great ? 2 : 1) && v.health > WKP_FLY.floor) p.server.runCommandSilent(`execute in dune:arrakis run damage ${v.id} ${WKP_FLY.damage} minecraft:generic`)
  if (st.fight < WKP_FLY.choke || v.fuel <= 0) return
  st.choked = true
  const owed = wkpJson(p.server, 'wkp_fuel')
  owed[v.id] = (owed[v.id] || 0) + v.fuel
  wkpKeep(p.server, 'wkp_fuel', owed)
  if (v.ship) wkpAboard(p).addFuel(-v.fuel)
  else p.server.runCommandSilent(`execute in dune:arrakis run data merge entity ${v.id} {Fuel:0}`)
  p.tell(TR('wkp.fly.choked').color('red'))
}

// A choked craft gets its fuel back once it is down
function wkpRefuel(s) {
  const owed = wkpJson(s, 'wkp_fuel'), ids = Object.keys(owed)
  if (!ids.length) return
  const level = s.getLevel('dune:arrakis')
  let changed = false
  level.getEntities().forEach(v => {
    const n = owed[String(v.uuid)]
    if (n === undefined || v.y - level.getHeight(HM.MOTION_BLOCKING_NO_LEAVES, Math.floor(v.x), Math.floor(v.z)) >= 1.5) return
    s.runCommandSilent(`execute in dune:arrakis run data merge entity ${v.uuid} {Fuel:${Number(v.fuel()) + n}}`)
    delete owed[String(v.uuid)]
    changed = true
  })
  ids.forEach(id => {
    const c = owed[id] === undefined || wkpShips == null ? null : wkpShips.find(level, id)
    if (c == null || !c.landed()) return
    c.addFuel(owed[id])
    delete owed[id]
    changed = true
  })
  if (changed) wkpKeep(s, 'wkp_fuel', owed)
}

ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 20 != 7) return
  wkpRefuel(s)
  if (s.persistentData.getInt('storm_left') <= 0) { wkpFly = {}; return }
  const great = s.persistentData.getBoolean('storm_great')
  s.players.forEach(p => wkpFlyOne(p, great))
})
