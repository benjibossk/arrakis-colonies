// A worm ridden by several, and that tires. The ride itself is in dune_survival.js: the guide steers.
// A second hooker climbs aboard and holds the rings open (the worm tires more slowly) and can goad
// it (right-click with the hook). Running thumpers passed on the way give it breath back. Alone, a
// soldier who follows the rider holds the rings. The fatigue belongs to the worm, not to the rider.
const WCR = {
  breath: 2000,      // blocks a fresh worm carries its guide
  warn: 500,         // breath left when the riders are told
  tired: 300,        // breath left under which it slows down
  slow: 0.6,         // blocks per tick when tired
  kept: 0.6,         // breath spent per block while somebody holds the rings open
  relay: 1000,       // breath given back by a thumper relay
  near: 96,          // a running thumper this close counts
  apart: 400,        // blocks between two relays, the mounting place being the first
  goad: 150, goads: 3, rest: 200, pace: 1.25, burst: 80,
  seats: [4, 6, 8],  // segments behind the head for the crew; the third is left to the worm mod
  call: 16           // a follower this close climbs aboard with the guide
}
let wcrWorms = {}    // worm uuid -> { breath, marks, goads, ready }
let wcrCrew = {}     // player uuid -> { chain, reins, sand, t }
let wcrMen = {}      // guide uuid -> { man, chain }

function wcrWorm(chain) {
  const id = String(chain.uuid)
  const w = wcrWorms[id] || (wcrWorms[id] = { breath: WCR.breath, marks: [], goads: 0, ready: 0 })
  w.chain = chain
  return w
}
const wcrAboard = id => !!wcrCrew[id]
const wcrGuide = chain => Object.keys(wormRiders).find(id => wormRiders[id].chain == chain)
const wcrMates = chain => Object.keys(wcrCrew).filter(id => wcrCrew[id].chain == chain)
const wcrHeld = chain => wcrMates(chain).length > 0 || Object.keys(wcrMen).some(id => wcrMen[id].chain == chain)
const wcrFresh = chain => chain.tags.contains('dune_young') || wcrWorm(chain).breath > 0

function wcrSay(server, chain, text) {
  const ids = wcrMates(chain), guide = wcrGuide(chain)
  if (guide) ids.push(guide)
  ids.forEach(id => {
    const p = server.getPlayer(UUIDj.fromString(id))
    if (p) p.tell(text)
  })
}

// The free segment for one more rider, or null
function wcrSeat(chain) {
  const n = chain.segments.size()
  for (let i = 0; i < WCR.seats.length; i++) {
    let at = n - WCR.seats[i]
    if (at >= 0 && chain.segments.get(at).getPassengers().isEmpty()) return chain.segments.get(at)
  }
  return null
}

function wcrBoard(p, chain) {
  const seat = wcrSeat(chain)
  if (!seat || !p.startRiding(seat, true)) { p.tell(TR('wcr.full').color('gray')); return }
  wcrCrew[String(p.uuid)] = { chain: chain, reins: MakerHook.rein(p, seat, 1), t: 0 }
  p.potionEffects.add('minecraft:resistance', 100, 4, false, false)
  p.addItemCooldown('dune:maker_hook', 40)
  wcrSay(p.server, chain, TR('wcr.aboard', p.username).color('gold'))
  p.tell(TR('wcr.hint').color('gray'))
}

// ---------- the companion of the lone rider ----------
function wcrFollows(en, id) {
  if (!String(en.type).startsWith('dune_creatures:') || typeof en.frontOrderName != 'function') return false
  if (String(en.frontOrderName()) != 'follow') return false
  // the leader as the four ints of their uuid (Soldier.java writes it so)
  const leader = en.nbt.getIntArray('DuneLeader'), hex = id.replace(/-/g, '')
  return leader.length == 4 && [0, 1, 2, 3].every(i => leader[i] == (parseInt(hex.substring(i * 8, i * 8 + 8), 16) | 0))
}
function wcrCall(p, chain) {
  const id = String(p.uuid)
  if (wcrMen[id]) return
  let man = null
  p.level.getEntitiesWithin(p.boundingBox.inflate(WCR.call)).forEach(en => { if (!man && wcrFollows(en, id)) man = en })
  const seat = man ? wcrSeat(chain) : null
  if (!seat || !man.startRiding(seat, true)) return
  wcrMen[id] = { man: man, chain: chain }
  p.tell(TR('wcr.man').color('gold'))
}
// He gets down beside the guide and follows again
function wcrDrop(id, p) {
  const m = wcrMen[id]
  if (!m) return
  delete wcrMen[id]
  const man = m.man
  if (!man.isAlive()) return
  man.stopRiding()
  if (!p) return
  man.teleportTo(p.x, p.y, p.z)
  man.potionEffects.add('minecraft:slow_falling', 200, 0, false, false)
  man.potionEffects.add('minecraft:resistance', 200, 4, false, false)
  man.frontOrder('follow', p.x, p.y, p.z, id)
}

// ---------- getting down ----------
// A passenger leaves the worm: the hook comes back and they reach the sand unhurt
function wcrOff(server, id, msg) {
  const c = wcrCrew[id]
  if (!c) return
  delete wcrCrew[id]
  if (c.reins.isAlive()) c.reins.release()
  const p = server.getPlayer(UUIDj.fromString(id))
  if (!p) return
  p.stopRiding()
  if (p.isAlive()) { landRider(p, c); RideSail.open(p) }
  p.addItemCooldown('dune:maker_hook', 200)
  if (msg) p.tell(TR(msg).color('gold'))
}

// The guide is gone and the worm goes on: the first passenger takes the reins at the head
function wcrPromote(server, chain) {
  const mates = wcrMates(chain)
  for (let i = 0; i < mates.length; i++) {
    let p = server.getPlayer(UUIDj.fromString(mates[i]))
    if (!p || !p.isAlive() || !p.vehicle) continue
    let c = wcrCrew[mates[i]]
    delete wcrCrew[mates[i]]
    if (c.reins.isAlive()) c.reins.release()
    p.stopRiding()
    startRide(p, chain)   // dune_survival.js
    if (wormRiders[mates[i]]) { p.tell(TR('wcr.yours').color('gold')); return true }
    landRider(p, c)
  }
  return false
}

// Called by endRide: done when the ride is over for everybody (worm spent, held, dead)
function wcrOver(p, st, done) {
  const id = String(p.uuid)
  wcrDrop(id, p)
  if (!done && st.chain.isAlive() && wcrPromote(p.server, st.chain)) return true
  wcrMates(st.chain).forEach(mate => wcrOff(p.server, mate, 'surv.ride_end'))
  return false
}

// ---------- the fatigue, every 2 ticks for the guide ----------
// true when the worm is spent
function wcrRide(p, st) {
  const chain = st.chain
  if (chain.tags.contains('dune_young')) return false   // the young worm of the agony has its own rules
  const w = wcrWorm(chain), now = p.server.tickCount
  if (!w.marks.length) w.marks.push([p.x, p.z])
  if (st.at) {
    let dx = p.x - st.at[0], dz = p.z - st.at[1], d = Math.sqrt(dx * dx + dz * dz)
    if (d < 10) w.breath -= d * (wcrHeld(chain) ? WCR.kept : 1)   // more than that in 2 ticks is a teleport
  }
  st.at = [p.x, p.z]
  if ((st.n = (st.n || 0) + 1) % 10 == 0) wcrRelay(p, chain, w)
  if (w.breath <= 0) { w.breath = 0; return true }
  if (w.breath > WCR.warn) w.warned = false
  else if (!w.warned) { w.warned = true; wcrSay(p.server, chain, TR('wcr.warn').color('yellow')) }
  if (w.burst > now) st.pace = WCR.pace
  else st.pace = w.breath < WCR.tired ? WCR.slow : 0
  if (w.warned && st.n % 20 == 0) p.setStatusMessage(TR('wcr.breath', String(Math.ceil(w.breath))).color('yellow'))
  return false
}

// A running thumper far enough from the earlier relays: the worm takes heart
function wcrRelay(p, chain, w) {
  if (w.marks.some(m => Math.hypot(p.x - m[0], p.z - m[1]) < WCR.apart)) return
  let beats = false
  try { beats = HarvThumper.runningBetween(p.level, p.x, p.z, 0, WCR.near) == true } catch (err) { console.warn('wormcrew: ' + err) }
  if (!beats) return
  w.marks.push([p.x, p.z])
  w.breath = Math.min(WCR.breath, w.breath + WCR.relay)
  wcrSay(p.server, chain, TR('wcr.relay').color('green'))
}

// Right-click of a passenger with the hook: a burst of speed and some breath
function wcrGoad(p) {
  const c = wcrCrew[String(p.uuid)], w = wcrWorm(c.chain), now = p.server.tickCount
  p.addItemCooldown('dune:maker_hook', 20)
  if (w.goads >= WCR.goads) { p.setStatusMessage(TR('wcr.goad_done').color('gray')); return }
  if (w.ready > now) { p.setStatusMessage(TR('wcr.goad_rest').color('gray')); return }
  w.goads++
  w.ready = now + WCR.rest
  w.burst = now + WCR.burst
  w.breath = Math.min(WCR.breath, w.breath + WCR.goad)
  p.swing()
  wcrSay(p.server, c.chain, TR('wcr.goad', p.username).color('gold'))
}

ServerEvents.tick(e => {
  const now = e.server.tickCount
  if (now % 2) return
  Object.keys(wcrCrew).forEach(id => {
    const c = wcrCrew[id]
    const p = e.server.getPlayer(UUIDj.fromString(id))
    if (!p) { delete wcrCrew[id]; return }
    if (!c.chain.isAlive() || !p.vehicle || !String(p.vehicle.type).startsWith('dune_worms:') || !wcrGuide(c.chain)) {
      wcrOff(e.server, id, 'surv.ride_end')
      return
    }
    let ground = wormSand(p.level, p.x, p.z)
    if (typeof ground == 'number') c.sand = [p.x, ground, p.z]
    if (++c.t % 40 == 0) p.potionEffects.add('minecraft:resistance', 100, 4, false, false)
  })
  // a companion whose guide is no longer there (the agony takes its rider without an end of ride)
  Object.keys(wcrMen).forEach(id => {
    const m = wcrMen[id]
    if (!m.man.isAlive() || !m.chain.isAlive() || !wormRiders[id]) wcrDrop(id, e.server.getPlayer(UUIDj.fromString(id)))
  })
  if (now % 1200 == 0) Object.keys(wcrWorms).forEach(k => {
    if (!wcrWorms[k].chain.isAlive()) delete wcrWorms[k]   // not getEntity(uuid): Rhino takes getEntity(int)
  })
})

// A rider who leaves the game must get down first: the server would take the segment of the worm
// away with them, and save it in their player file.
PlayerEvents.loggedOut(e => {
  const p = e.player, id = String(p.uuid)
  delete wormCasts[id]
  if (wcrCrew[id]) wcrOff(e.server, id)
  const st = wormRiders[id]
  if (!st) return
  p.stopRiding()
  endRide(p, st)
})
