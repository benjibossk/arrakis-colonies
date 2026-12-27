// Machines and the worm. On open sand, a ship or an ornithopter calls the worm when it lands, when it takes off, and
// when somebody keeps its engines running close to the ground; so do drills at work in the spice.
// Ships and drills are heard by the dune_ships mod (Noise.java); the vehicles of dune_vehicles are watched here,
// and the crafts built by players in dune_noise_crafts.js.
// Ground vehicles on the move already raise the worm sign of their driver (dune_vehicles); here, only standing ones count.

const NOISE_WARN = 15, NOISE_CALL = 30          // seconds at the controls, close to the sand
const NOISE_DIG_CALL = 60                       // seconds of drilling before the worm comes
// Time between the noise and the worm: WORMSIGN in dune_wormsign.js
const NOISE_HIGH = 24                           // blocks above the sand where the worm cannot reach anybody
const NOISE_NEAR = 64, NOISE_DIG_NEAR = 96      // who is hunted when nobody holds the controls
const NOISE_LOW = 12                            // an ornithopter lower than this is heard

let duneNoise = null
try { duneNoise = Java.loadClass('fr.dune.ships.Noise') } catch (err) { console.warn('[dune] dune_ships jar missing or older than the pack: the worm does not hear the ships') }

let noiseRun = {}    // player uuid -> seconds with the engines on
let noiseFly = {}    // player uuid -> { id: vehicle, up: in the air }
let noiseDigs = []   // { dim, x, z, n: seconds of work, last: tick, told }

// Mostly sand under a machine: its middle and four points around it
function noiseSand(level, x, z, r) {
  let n = 0
  ;[[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].forEach(d => { if (wormSand(level, x + d[0], z + d[1]) != null) n++ })
  return n >= 3
}

function noisePrey(p) { return p != null && p.isAlive() && !p.isCreative() && !p.isSpectator() && wormWorld(p) && !awaitingOath(p) && !wormSpares(p) }

function noiseNearest(level, x, z, range) {
  let best = null, dist = range * range
  level.players.forEach(p => {
    let d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z)
    if (d < dist && noisePrey(p)) { best = p; dist = d }
  })
  return best
}

// Aboard a machine nobody stands on the sand itself: the worm reaches whoever is above it and not too high
function noiseReach(p) {
  const y = wormSand(p.level, p.x, p.z)
  return y != null && p.y >= y - 1 && p.y <= y + NOISE_HIGH
}

// why: also the kind of worm sign
function noiseCall(p, why) {
  if (!noisePrey(p) || wormPending[String(p.uuid)] || immInBase(p)) return
  p.tell(TR('noise.' + why).color('red'))
  callWorm(p, why, noiseReach)
  noiseRun[String(p.uuid)] = 0
}

function noiseEngine(p) {
  const k = String(p.uuid)
  if (!noisePrey(p) || wormPending[k]) { noiseRun[k] = 0; wormHear(p); return }
  noiseRun[k] = (noiseRun[k] || 0) + 1
  if (noiseRun[k] == NOISE_WARN) p.tell(TR('noise.engine_warn').color('yellow'))
  if (noiseRun[k] >= NOISE_CALL) noiseCall(p, 'engine')
}

function noiseDrill(level, x, z, t) {
  const dim = String(level.dimension)
  let dig = noiseDigs.find(d => d.dim == dim && Math.abs(d.x - x) < 48 && Math.abs(d.z - z) < 48)
  if (!dig) { dig = { dim: dim, x: x, z: z, n: 0, last: 0, told: false }; noiseDigs.push(dig) }
  dig.x = x; dig.z = z
  if (t == dig.last) return
  if (dig.last) dig.n += Math.min(t - dig.last, 100) / 20      // slow drills work without a break too
  dig.last = t
  if (!dig.told) {
    level.players.forEach(p => { if (noisePrey(p) && Math.abs(p.x - x) < NOISE_DIG_NEAR && Math.abs(p.z - z) < NOISE_DIG_NEAR) { dig.told = true; p.tell(TR('noise.drill_warn').color('yellow')) } })
  }
  if (dig.n < NOISE_DIG_CALL) return
  let p = noiseNearest(level, x, z, NOISE_DIG_NEAR)
  if (!p || wormPending[String(p.uuid)]) return
  dig.n = 0
  noiseCall(p, 'drill')
}

function noiseVehicle(p, heard) {
  const k = String(p.uuid), v = p.vehicle, driver = v == null ? null : v.getControllingPassenger()
  if (v == null || String(v.type).indexOf('dune_vehicles:') != 0 || driver == null || String(driver.uuid) != k || !wormWorld(p)) { delete noiseFly[k]; return }
  const flies = v.kind().flies(), ground = v.level.getHeight(HM.MOTION_BLOCKING_NO_LEAVES, Math.floor(v.x), Math.floor(v.z)), high = v.y - ground
  const was = noiseFly[k], id = String(v.uuid)
  let now = { id: id, up: was && was.id == id ? was.up : high > 3, x: v.x, z: v.z }
  if (flies && now.up && high < 0.6) now.up = false
  else if (flies && !now.up && high > 3) now.up = true
  noiseFly[k] = now
  if (v.fuel() <= 0 || wormSand(p.level, v.x, v.z) == null) return
  if (was && was.id == id && was.up != now.up) noiseCall(p, now.up ? 'takeoff' : 'land')
  const still = was && Math.abs(was.x - v.x) + Math.abs(was.z - v.z) < 1
  if (flies ? high <= NOISE_LOW : still) { heard[k] = true; noiseEngine(p) }
  else if (!flies) wormHear(p)      // on the move: its driver is heard too
}

ServerEvents.tick(e => {
  const t = e.server.tickCount
  if (t % 20 != 11) return
  let heard = {}
  if (duneNoise != null) duneNoise.drain().forEach(h => {
    let kind = String(h.kind()), level = h.level(), x = h.x(), z = h.z(), pilot = h.pilot()
    if (String(level.dimension) != 'dune:arrakis') return
    if (kind == 'drill') { noiseDrill(level, x, z, t); return }
    if (!noiseSand(level, x, z, 6)) return
    if (kind == 'engine') { if (pilot != null && !heard[String(pilot.uuid)]) { heard[String(pilot.uuid)] = true; noiseEngine(pilot) } return }
    noiseCall(noisePrey(pilot) ? pilot : noiseNearest(level, x, z, NOISE_NEAR), kind)
  })
  noiseCrafts(heard)
  e.server.players.forEach(p => {
    let k = String(p.uuid)
    noiseVehicle(p, heard)
    if (!heard[k] && noiseRun[k]) noiseRun[k] = Math.max(0, noiseRun[k] - 2)
  })
  noiseDigs = noiseDigs.filter(d => t - d.last < 1200)      // a minute of silence and the sand forgets
})
