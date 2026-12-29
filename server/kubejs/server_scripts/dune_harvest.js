// Harvest patrols: a harvester settles on the spice of the deep desert with its escort. Attack it or let it be.
// The hold fills with time, so waiting pays; but the noise calls the worm, and the crew is gone before it comes.
// A thumper beating away from the machine draws the worm off once: the crew stays longer.
// A spotter in the air sees the wake minutes before the crew hears it, and warns everybody.
// A carryall can lift the whole machine and bring it to the spaceport (dune_lift.js).
// Placing, burying and claims are those of the storm wrecks (dune_storms.js); the crew is a camp (dune_camps.js).

const HARV_SLOT = 20                    // site number, away from those of the wrecks
const HARV_WORK = 14400                 // 12 minutes of harvest, then the crew leaves
const HARV_COME = WORMSIGN.harvester.s * 20   // ticks between worm sign and the worm
const HARV_SIGN = HARV_WORK - HARV_COME // worm sign: time to fetch a carryall and hook the machine (dune_lift.js)
const HARV_LOADS = 18, HARV_LOAD = 8    // 18 loads of 8 spice over the whole harvest
const HARV_STAY = 12000                 // an empty machine stays 10 minutes, then the sand takes it
const HARV_FIRST = 12000, HARV_RETRY = 6000
const HARV_REST = [36000, 72000]        // 30 to 60 minutes between two patrols
const HARV_KINDS = { harkonnen: 'harvester_harkonnen', smugglers: 'harvester_smugglers' }
const HARV_CREW = [[10.5, 8, 10.5], [20.5, 8, 21.5], [6.5, 8, 25.5], [16.5, 8, 37.5]]
const HARV_FIFTH = { harkonnen: [24.5, 7, 27.5], smugglers: [2.5, 7, 27.5] }
const HARV_CHIEF = [13.5, 8, 33.5], HARV_HOLD = [5, 8, 28]
const HARV_HEAR = 2500, HARV_WORM = 64
const HARV_DECOY = [80, 400], HARV_LURED = 4800   // blocks from the machine, ticks gained
const HARV_SPOT = 5400                  // the wake shows from the air 3 minutes before worm sign
const HARV_TRACK = [2400, 1200, 400], HARV_NEAR = 400   // reminders: ticks before the worm, blocks around the machine
const HARV_SPOT_UP = 20, HARV_SPOT_RANGE = 600
const HarvThumper = Java.loadClass('fr.dune.worms.block.ThumperBlockEntity')

let harvMem = null

function harvSite(server) {
  if (harvMem == null) {
    try { harvMem = JSON.parse(String(server.persistentData.getString('harvest_site')) || '{}') } catch (err) { harvMem = {} }
  }
  return harvMem.s == null ? null : harvMem
}

function harvSave(server, site) {
  harvMem = site || {}
  server.persistentData.putString('harvest_site', JSON.stringify(harvMem))
}

function harvNext(server, delay) {
  // after a patrol, a harvest mind (dune_ixian.js) calls the next one sooner
  if (delay >= HARV_REST[0] && typeof ixnHarvestRest == 'function') delay = ixnHarvestRest(server, delay)
  server.persistentData.putDouble('harvest_next', campNow(server) + delay)
}

function harvAt(site, r) { return `${site.x + 12 + r[0]} ${site.g + r[1]} ${site.z + 12 + r[2]}` }

function harvDist(site, p) {
  let b = deepBox(site), dx = site.x + b.w / 2 - p.x, dz = site.z + b.l / 2 - p.z
  return { dx: dx, dz: dz, d: Math.round(Math.sqrt(dx * dx + dz * dz)) }
}

function harvHeard(server, site, dist) { return stormPlayers(server).filter(p => harvDist(site, p).d < dist) }

function harvTell(site, p) {
  let b = deepBox(site), h = harvDist(site, p)
  p.tell(TR('harvest.arrive', TR('faction.' + site.f).color(DUNE_CAMPS[site.f].color), String(Math.round(site.x + b.w / 2)),
    String(Math.round(site.z + b.l / 2)), String(h.d), direction(h.dx, h.dz)).color('gold'))
}

function harvStart(server, f) {
  harvSave(server, { n: HARV_SLOT, s: 'seek', k: HARV_KINDS[f], t: 0, b: 0, near: true, f: f })
}

// The machine is there: its crew comes aboard as a camp, and its hold starts empty
function harvInstall(server, lvl, site) {
  if (!deepLoaded(server, lvl, site)) return
  site.w = (site.w || 0) + 1
  let b = deepBox(site)
  let box = 'x=' + site.x + ',y=' + (site.y - 2) + ',z=' + site.z + ',dx=' + b.w + ',dy=' + (b.h + 4) + ',dz=' + b.l
  let marks = '@e[type=minecraft:marker,tag=dune_spawn,' + box + ']'
  if (site.w < 30 && !resultat(server, 'execute in dune:arrakis if entity ' + marks)) return      // entities load after blocks
  site.phase = 'work'
  site.id = campNow(server) + '_' + Math.floor(Math.random() * 1000)
  site.t0 = campNow(server)
  site.got = 0
  harvSave(server, site)
  server.persistentData.putBoolean('harvest_nowhere', false)
  console.info('[dune] harvest patrol: site ' + site.x + ' ' + site.z + ' after ' + site.t + ' tries')
  deepRun(server, 'kill ' + marks)
  let hold = harvAt(site, HARV_HOLD), tag = `,"dune_camp_${site.id}"`
  // A chest keeps its loot table until something looks inside, whatever /data says: look first, then empty it
  deepRun(server, `item replace block ${hold} container.0 with minecraft:air`)
  deepRun(server, `data modify block ${hold} Items set value []`)
  let list = getCamps(server)
  list.push({ id: site.id, f: site.f, dim: 'dune:arrakis', x: Math.round(site.x + b.w / 2), z: Math.round(site.z + b.l / 2), g: campNow(server), rancune: [] })
  setCamps(server, list)
  HARV_CREW.concat([HARV_FIFTH[site.f]]).forEach((r, i) => deepRun(server, garde(site.f, harvAt(site, r), tag, i % 2 == 0)))
  deepRun(server, capitaine(site.f, harvAt(site, HARV_CHIEF), tag))
  deepForce(server, site, false)
  stormPlayers(server).forEach(p => harvTell(site, p))
}

// what draws the worm aside: a shield lure ('decoy'), a thumper ('thumper') or nothing (false)
function harvDecoy(lvl, site) {
  let b = deepBox(site)
  try {
    let x = site.x + b.w / 2, z = site.z + b.l / 2
    if (typeof dcyBetween == 'function' && dcyBetween(lvl, x, z, HARV_DECOY[0], HARV_DECOY[1])) return 'decoy' // dune_lure.js
    return HarvThumper.runningBetween(lvl, x, z, HARV_DECOY[0], HARV_DECOY[1]) ? 'thumper' : false
  }
  catch (err) { return false }                                              // dune_worms jar older than the pack
}

// Whoever flies over the machine: seated in something well above the sand (a ridden worm is not flying)
function harvSpotter(server, site) {
  return harvHeard(server, site, HARV_SPOT_RANGE).filter(p => !p.isSpectator() && p.y >= site.g + HARV_SPOT_UP &&
    p.vehicle != null && String(p.vehicle.type).indexOf('dune_worms:') != 0)[0]
}

function harvSpotted(server, site, p, age) {
  let b = deepBox(site), a = Math.random() * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a)
  site.spotted = true
  site.way = a                            // worm sign comes from the same side
  harvSave(server, site)
  // the wake: a line of dust running at the machine, shown to the spotter only
  for (let d = 90; d <= 270; d += 20) deepRun(server, `particle minecraft:campfire_signal_smoke ${Math.round(site.x + b.w / 2 + dx * d)} ${site.g + 2} ${Math.round(site.z + b.l / 2 + dz * d)} 2 0.5 2 0.01 6 force ${p.username}`)
  let minutes = String(Math.ceil((HARV_WORK - age) / 1200))
  harvHeard(server, site, HARV_HEAR).forEach(q => q.tell(TR('harvest.spotted', p.username, direction(dx, dz), minutes).color('yellow')))
  if (getRep(p, site.f) >= 0) addRep(p, 3, 'spotter', site.f)
}

// The worm that comes for the machine. Only a number here: after a restart it starts again, as close as the time left says
let harvWakeId = null
function harvWake(server, lvl, site, left) {
  let b = deepBox(site), x = site.x + b.w / 2, z = site.z + b.l / 2, due = campNow(server) + left
  if (duneWakes == null || left <= 0) return
  if (harvWakeId == null || !duneWakes.running(harvWakeId)) {
    harvWakeId = wakeStart(lvl, 'harvester', x, site.g, z, left / 20, site.way)
    if (site.due == null || Math.abs(site.due - due) > 100) {        // told once, not again after a restart
      site.due = due
      site.way = Math.atan2(duneWakes.z(harvWakeId) - z, duneWakes.x(harvWakeId) - x)
      harvSave(server, site)
      let far = String(Math.round(Math.hypot(duneWakes.x(harvWakeId) - x, duneWakes.z(harvWakeId) - z) / 50) * 50)
      let sign = TR('harvest.sign', direction(Math.cos(site.way), Math.sin(site.way)), far, String(Math.round(left / 120) / 10)).color('red')
      harvHeard(server, site, HARV_HEAR).forEach(p => p.tell(sign))
      if (typeof ixnWorm == 'function') ixnWorm(server, sign)
    }
  }
  if (HARV_TRACK.some(m => left <= m && left > m - 20)) harvHeard(server, site, HARV_NEAR).forEach(p => {
    let seen = wakeSeen(harvWakeId, p)
    p.setStatusMessage(TR('wake.track', seen.way, seen.d).color('gold'))
  })
}

function harvWakeStop() { wakeDrop(harvWakeId); harvWakeId = null }

function harvWorm(server, site) {
  let id = harvWakeId
  harvWakeId = null
  harvStrike(server, site, id)
}

// It is there: the one closest to the machine is hunted, whoever is off the sand or in the air is safe.
// id: the wake that came (dune_spr.js has its own)
function harvStrike(server, site, id) {
  let prey = null
  if (id == null) { harvHeard(server, site, HARV_WORM).forEach(p => callWorm(p, 'walk', null, true)); return }
  harvHeard(server, site, HARV_WORM).filter(p => noisePrey(p) && !immInBase(p) && !pranaStill(p) && (overSand(p) || noiseReach(p)))
    .forEach(p => { if (!prey || harvDist(site, p).d < harvDist(site, prey).d) prey = p })
  if (prey == null) { wakeDrop(id); return }
  let k = String(prey.uuid)
  if (wormRuns[k]) wormLost(server, k, null, null)      // one worm is enough
  if (!duneWakes.surface(id, prey)) return
  wormPending[k] = true
  wormRest(server, k)
}

function harvEnd(server, site, phase) {
  storyHarvest(server, site, phase)
  site.phase = phase
  site.end = campNow(server)
  harvSave(server, site)
  harvHeard(server, site, HARV_HEAR).forEach(p => p.tell(TR('harvest.' + phase).color(phase === 'taken' ? 'green' : 'gray')))
}

function harvLoaded(lvl, site) {
  return lvl.getChunkSource().getChunkNow((site.x + 12 + HARV_HOLD[0]) >> 4, (site.z + 12 + HARV_HOLD[2]) >> 4) != null
}

// The second path to the machine: whoever stands closest to the captured harvester finds its schematic,
// except the players of the House that has just lost it
function harvSchematic(server, site) {
  let near = null // a Java list: no JavaScript sort
  harvHeard(server, site, 64).filter(p => getFaction(p) != site.f).forEach(p => { if (!near || harvDist(site, p).d < harvDist(site, near).d) near = p })
  if (!near) return
  near.give('dune:schematic_harvester')
  near.tell(TR('harvest.schematic').color('aqua'))
}

function harvWork(server, lvl, site) {
  let age = campNow(server) - site.t0, hold = harvAt(site, HARV_HOLD)
  if (!getCamps(server).some(c => c.id === site.id)) {      // the chief is dead
    harvEnd(server, site, 'taken')
    // the worm on its way still comes; if there was none yet, the fight has called it
    site.worm = harvWakeId != null && site.due != null ? site.due : campNow(server) + HARV_COME
    harvSave(server, site)
    harvSchematic(server, site)
    return
  }
  storyBeside(server, site)
  let due = Math.min(HARV_LOADS, Math.floor(age * HARV_LOADS / HARV_WORK))
  if (site.got < due && harvLoaded(lvl, site)) {
    let from = site.got
    site.got = due
    harvSave(server, site)
    // sand inside a fed canal gives no spice (dune_waterline.js): the work goes on, the load is lost
    let dry = typeof wtlAt == 'function' && wtlAt(site.x + deepBox(site).w / 2, site.z + deepBox(site).l / 2)
    for (let i = from; !dry && i < due; i++) deepRun(server, `item replace block ${hold} container.${i} with dunemm:spice ${HARV_LOAD}`)
  }
  if (!site.spotted && !site.sign && age >= HARV_SPOT) {
    let spotter = harvSpotter(server, site)
    if (spotter) harvSpotted(server, site, spotter, age)
  }
  if (!site.sign && age >= HARV_SIGN) {
    site.sign = true
    harvSave(server, site)
    if (duneWakes == null && !site.lured) harvHeard(server, site, HARV_HEAR).forEach(p => p.tell(TR('surv.worm_near').color('red')))
    harvHeard(server, site, HARV_HEAR).filter(p => liftWelcome(p, site.f)).forEach(p => p.tell(TR('harvest.lift_call').color('gold')))
    soundAt(lvl, site.x + 25, site.g, site.z + 38, 'minecraft:entity.warden.nearby_closest', 'hostile', 6, 0.5)
  }
  const by = (site.sign || site.spotted) && !site.lured && harvDecoy(lvl, site)
  if (by) {
    site.lured = true
    harvSave(server, site)
    harvHeard(server, site, HARV_HEAR).forEach(p => p.tell(TR(by == 'decoy' ? 'harvest.lured_decoy' : 'harvest.lured').color('yellow')))
  }
  // drawn aside by a thumper, the worm turns away, then comes back
  let left = HARV_WORK + (site.lured ? HARV_LURED : 0) - age
  if (site.sign && left <= HARV_COME) harvWake(server, lvl, site, left)
  else if (harvWakeId != null) harvWakeStop()
  if (left <= 0) {
    harvEnd(server, site, 'left')
    finirCamp(server, site.id)
    harvWorm(server, site)
  }
}

// The crew leaves with what is still in the hold
function harvEmpty(server, lvl, site) {
  if (site.phase !== 'left' || site.empty || !harvLoaded(lvl, site)) return
  site.empty = true
  harvSave(server, site)
  let hold = harvAt(site, HARV_HOLD)
  for (let i = 0; i < 27; i++) deepRun(server, `execute if items block ${hold} container.${i} dunemm:spice run item replace block ${hold} container.${i} with minecraft:air`)
}

// Players who build in an empty machine own it
function harvKeep(server, site) {
  if (site.b < DEEP_KEEP || site.phase === 'work' || site.phase == null) return false
  deepForce(server, site, false)
  harvSave(server, null)
  harvNext(server, HARV_REST[1])
  return true
}

function harvTick(server) {
  let lvl = stormLevel(server), site = harvSite(server), now = campNow(server)
  if (lvl == null) return
  if (site == null) {
    let next = Number(server.persistentData.getDouble('harvest_next'))
    if (next == 0) { harvNext(server, HARV_FIRST); return }
    if (now < next || !stormPlayers(server).some(p => !p.isCreative() && !p.isSpectator())) return
    harvStart(server, Math.random() < 0.6 ? 'harkonnen' : 'smugglers')
    return
  }
  if (DEEP_STEPS[site.s] != null) {
    if (!DEEP_STEPS[site.s](server, lvl, site)) return
    if (site.s !== 'gone') { harvSave(server, site); return }
    // no site in reach: said once, until a harvest settles again or an operator asks for one
    if (site.phase == null && !server.persistentData.getBoolean('harvest_nowhere')) {
      server.persistentData.putBoolean('harvest_nowhere', true)
      stormPlayers(server).forEach(p => p.tell(TR('harvest.nowhere').color('gray')))
    }
    harvSave(server, null)
    harvNext(server, site.phase == null ? HARV_RETRY : HARV_REST[0] + Math.random() * (HARV_REST[1] - HARV_REST[0]))
    return
  }
  if (site.phase == null) { harvInstall(server, lvl, site); return }
  liftOffer(lvl, site)
  if (site.phase === 'work') { harvWork(server, lvl, site); return }
  harvEmpty(server, lvl, site)
  if (site.worm != null) {                // taken from its crew: the worm comes all the same
    if (now < site.worm) harvWake(server, lvl, site, site.worm - now)
    else { site.worm = null; harvSave(server, site); harvWorm(server, site) }
  }
  if (harvKeep(server, site)) return
  if (now - site.end >= HARV_STAY) { site.s = 'bury'; harvSave(server, site) }
}

let harvError = ''
ServerEvents.tick(e => {
  if (e.server.tickCount % 20 != 10) return
  try {
    harvTick(e.server)
    let site = harvSite(e.server)
    // lifted by its carryall, or built in: nothing left to hear
    if (harvWakeId != null && (site == null || site.s !== 'live')) {
      harvWakeStop()
      if (site != null) harvHeard(e.server, site, HARV_HEAR).forEach(p => p.tell(TR('wake.gone').color('green')))
    }
  } catch (err) {
    if (String(err) !== harvError) console.error('[dune] harvest patrol: ' + err)
    harvError = String(err)
  }
})

BlockEvents.placed(e => {
  if (e.player == null || String(e.level.dimension) !== 'dune:arrakis') return
  let site = harvSite(e.server)
  if (site == null || (site.s !== 'live' && site.s !== 'bury')) return
  let b = deepBox(site), x = e.block.x, y = e.block.y, z = e.block.z
  if (x < site.x || x >= site.x + b.w || z < site.z || z >= site.z + b.l || y < site.y || y >= site.y + b.h) return
  deepMine(site, x, y, z)   // dune_storms.js
  harvSave(e.server, site)
  if (harvKeep(e.server, site)) e.player.tell(TR('storm.kept').color('green'))
})

ServerEvents.commandRegistry(event => {
  const { commands: Commands } = event
  let start = f => Commands.literal(f).requires(s => s.hasPermission(2)).executes(c => {
    if (harvSite(c.source.server) != null) { c.source.sendFailure(Component.literal('A harvest patrol is already out: /dune_harvest end')); return 0 }
    c.source.server.persistentData.putBoolean('harvest_nowhere', false)
    harvStart(c.source.server, f)
    c.source.sendSuccess(Component.literal('Harvest patrol on its way: ' + f), false)
    return 1
  })
  event.register(Commands.literal('dune_harvest')
    .executes(c => {
      let p = c.source.player, site = harvSite(c.source.server)
      if (p == null) { c.source.sendSuccess(Component.literal(JSON.stringify(site)), false); return 1 }
      if (site == null || site.phase !== 'work') p.tell(TR('harvest.none').color('gray'))
      else harvTell(site, p)
      return 1
    })
    .then(start('harkonnen'))
    .then(start('smugglers'))
    .then(Commands.literal('end').requires(s => s.hasPermission(2)).executes(c => {
      let server = c.source.server, site = harvSite(server)
      if (site == null) { c.source.sendFailure(Component.literal('No harvest patrol')); return 0 }
      if (site.s === 'live' && site.phase === 'work') site.t0 = campNow(server) - HARV_WORK - HARV_LURED
      else if (site.s === 'live' && site.phase != null) site.end = campNow(server) - HARV_STAY
      else if (site.s === 'new' || site.s === 'seek') {      // not on the ground yet: give the place up
        if (site.x != null) deepForce(server, site, false)
        site = null
        harvNext(server, HARV_RETRY)
      } else { c.source.sendFailure(Component.literal('Busy: ' + site.s)); return 0 }
      harvSave(server, site)
      c.source.sendSuccess(Component.literal('Harvest patrol: next step'), false)
      return 1
    }))
    .then(Commands.literal('sign').requires(s => s.hasPermission(2)).executes(c => {     // straight to worm sign
      let server = c.source.server, site = harvSite(server)
      if (site == null || site.s !== 'live' || site.phase !== 'work' || site.sign) { c.source.sendFailure(Component.literal('No harvester at work before worm sign')); return 0 }
      site.t0 = campNow(server) - HARV_SIGN
      harvSave(server, site)
      c.source.sendSuccess(Component.literal('Harvest patrol: worm sign'), false)
      return 1
    })))
})
