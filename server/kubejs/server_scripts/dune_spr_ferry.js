// The hired carryall of the spice campaign, to be seen: the real ship of dune_ships, flown with its own commands
// (/dune_ship spawn, drive, hook). It decides nothing: the harvest and the pay are those of dune_spr.js, and when the
// ship cannot be had (mod missing, no room, ground not loaded) the harvest goes on without it. State: 'spr_ferry'.

const SPR_FERRY_SHIP = 'dune_ships:carryall'
const SPR_FERRY_SOON = 22         // seconds before the arrival: the time to fly in
const SPR_FERRY_HIGH = 34         // blocks over the sand: its belly clears the roof of the harvester
const SPR_FERRY_SOUTH = [96, 48, 0]   // where it may appear, blocks south of the harvester: farther first
const SPR_FERRY_CLIMB = 10        // seconds of climb before the sand comes back under the harvester
const SPR_FERRY_GONE = 18         // seconds after the hook, or after leaving empty, before it is out of sight
const SPR_FERRY_FORGET = 600      // a ship that is never found again is forgotten

let sprSubs = null, sprSubGone = null
try {
  sprSubs = Java.loadClass('dev.ryanhcode.sable.api.sublevel.SubLevelContainer')
  sprSubGone = Java.loadClass('dev.ryanhcode.sable.sublevel.storage.SubLevelRemovalReason')
} catch (err) { console.warn('[dune] Sable not there: the hired carryall of the spice campaign is not shown') }

function sprFerry(s) {
  if (sprMem.ferry === undefined) sprMem.ferry = sprRead(s, 'spr_ferry')
  return sprMem.ferry
}
function sprFerryKeep(s, f) { sprMem.ferry = f; s.persistentData.putString('spr_ferry', JSON.stringify(f)) }

// every ship and hooked load of the planet, by id
function sprFerrySubs(lvl) {
  let all = {}
  if (sprSubs != null) sprSubs.getContainer(lvl).getAllSubLevels().forEach(c => { all[String(c.getUniqueId())] = c })
  return all
}

// a command of dune_ships that makes a ship or a load: its id, or null when nothing new has come
function sprFerryMake(s, lvl, command) {
  let before = sprFerrySubs(lvl)
  if (!resultat(s, 'execute in dune:arrakis run ' + command)) return null
  return Object.keys(sprFerrySubs(lvl)).filter(id => !(id in before))[0] || null
}

const sprFerryDrive = (s, f, forward, up) => deepRun(s, `dune_ship drive ${f.ship.substring(0, 8)} ${forward} 0 ${up} 30`)

// The worm hears a ship arrive and take off: the nearest one on the sand is hunted (dune_noise.js)
function sprFerryNoise(lvl, f, why) {
  let p = noiseNearest(lvl, f.x, f.z, NOISE_NEAR)
  if (p) noiseCall(p, why)
}

// Each second of work: once the carryall is close enough, it appears to the south and flies in
function sprFerryCall(s, lvl, run, site) {
  if (sprSubs == null || run.eta === null || run.ferried || sprFerry(s) != null) return
  let left = (run.eta - run.t) / (run.test ? 4 : 1)      // real seconds
  if (left > SPR_FERRY_SOON) return
  run.ferried = true
  sprKeep(s, run)
  let mid = sprMid(site), x = Math.floor(mid.x), y = site.g + SPR_FERRY_HIGH, id = null
  // the helm of a ship facing north stands south of its hull: 18 blocks put the hull over the point
  // with little time left (short flight of the tester's mode), only as far as it can still fly in
  let from = SPR_FERRY_SOUTH.filter(d => d <= left * 5)
  for (let i = 0; i < from.length && id == null; i++)
    id = sprFerryMake(s, lvl, `dune_ship spawn ${SPR_FERRY_SHIP} ${x} ${y} ${Math.floor(mid.z) + 18 + from[i]}`)
  if (id == null) return
  sprFerryKeep(s, { step: 'come', t: 0, run: run.id, ship: id, load: '', x: mid.x, z: mid.z, g: site.g })
  sprSay(s, run, site, TR('spr.ferry_in').color('gold'))
}

// The harvest is saved: the ship takes the harvester, the same box a player's carryall would
function sprFerryAway(s, run, site) {
  let lvl = stormLevel(s), f = sprFerry(s)
  if (lvl == null || site == null || site.x == null) return
  let mid = sprMid(site)
  sprFerryNoise(lvl, { x: mid.x, z: mid.z }, 'takeoff')
  if (f == null || f.run != run.id || f.step != 'come') return
  let ship = sprFerrySubs(lvl)[f.ship]
  f.step = 'leave'
  f.t = 0
  // too far to reach it: it flies off empty
  if (ship != null && Math.hypot(ship.logicalPose().position().x() - mid.x, ship.logicalPose().position().z() - mid.z) < 24) {
    let b = liftBox(site)    // dune_lift.js
    f.load = sprFerryMake(s, lvl, `dune_ship hook ${f.ship.substring(0, 8)} ${b[0]} ${b[1]} ${b[2]} ${b[3]} ${b[4]} ${b[5]}`) || ''
    if (f.load != '') sprSay(s, run, site, TR('spr.ferry_up').color('gold'))
  }
  sprFerryKeep(s, f)
  sprFerryDrive(s, f, 1, 1)
}

const sprFerryClimbing = s => sprFerry(s) != null && sprFerry(s).load != '' && sprFerry(s).t < SPR_FERRY_CLIMB

// Every second, after the harvest: fly in, hold, fly off, and take the ship and its load out of the world
function sprFerryTick(s) {
  let f = sprFerry(s), lvl = stormLevel(s)
  if (f == null || lvl == null) return
  let run = sprRun(s), subs = sprFerrySubs(lvl), ship = subs[f.ship]
  f.t++
  if (f.step == 'come') {
    // the harvest ended otherwise (worm, order, another carryall): away, empty
    if (run == null || run.id != f.run) { f.step = 'leave'; f.t = 0 }
    else if (ship != null) {
      let z = ship.logicalPose().position().z()
      sprFerryDrive(s, f, sprDrive(z, f.z), 0)
      if (!f.heard && Math.abs(z - f.z) < 8) { f.heard = true; sprFerryNoise(lvl, f, 'land') }
    }
  }
  if (f.step == 'leave') {
    if (ship != null) sprFerryDrive(s, f, 1, 1)
    if (f.t >= SPR_FERRY_GONE) {
      let load = f.load == '' ? null : subs[f.load]
      sprFerryRemove(s, lvl, f, [ship, load])
      if (ship != null) f.ship = ''
      if (load != null) f.load = ''
      if (f.ship == '' && f.load == '' || f.t >= SPR_FERRY_FORGET) { sprFerryKeep(s, null); return }
    }
  }
  sprFerryKeep(s, f)
}

// whoever climbed aboard is put off first, and comes down slowly
function sprFerryRemove(s, lvl, f, crafts) {
  crafts.filter(c => c != null).forEach(c => {
    let at = c.logicalPose().position()
    stormPlayers(s).filter(p => Math.abs(p.x - at.x()) < 30 && Math.abs(p.z - at.z()) < 30 && p.y > f.g + 8).forEach(p => {
      p.stopRiding()
      s.runCommandSilent(`effect give ${p.username} minecraft:slow_falling 30 0 true`)
    })
    sprSubs.getContainer(lvl).removeSubLevel(c, sprSubGone.REMOVED)
  })
}
