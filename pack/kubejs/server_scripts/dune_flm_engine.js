// priority: 1
// The Cinder Rake (hand flamethrower fed by a sled of flasks): settings and rules only. Nothing here touches the world.

const FLM = {
  range: 7,           // blocks from the nozzle
  spread: 0.21,       // half-width gained per block (about 12 degrees)
  mouth: 0.35,        // half-width at the nozzle
  step: 5,            // ticks between two steps of a jet
  biteEvery: 2,       // steps between two hits: every 10 ticks
  damage: 2,
  shielded: 1,        // a body shield lets half of the slow flame through
  fire: 60,           // ticks of burning left on who is hit
  unit: 120,          // ticks of jet in one spice fuel
  tank: 8,            // units a sled holds
  hose: 12,           // blocks from the sled to the hand; beyond, the jet cuts
  held: 6,            // ticks a player's jet lasts after the last click (held button: one every 4)
  jets: 6,            // jets burning at once on the server
  burst: 40,          // bearer: ticks of fire
  pause: 100,         // bearer: ticks of rest
  men: 2,             // bearers alive on the server
  packAway: 400,      // bearer: ticks without a foe before the sled goes
  price: { flm_rake: 150, flm_sled: 80 }
}

const flmDist = (a, b) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) + (a.z - b.z) * (a.z - b.z))
function flmUnit(a, b) {
  const l = flmDist(a, b) || 1
  return { x: (b.x - a.x) / l, y: (b.y - a.y) / l, z: (b.z - a.z) / l }
}

// ---------- walls ----------
// true when nothing solid stands between the two points. blocked(point) is asked every quarter block
function flmClear(blocked, a, b) {
  const l = flmDist(a, b), u = flmUnit(a, b)
  for (let d = 0.25; d < l; d += 0.25) {
    if (blocked({ x: a.x + u.x * d, y: a.y + u.y * d, z: a.z + u.z * d })) return false
  }
  return true
}
// how far the jet goes along its aim before a wall
function flmReach(blocked, from, dir) {
  for (let d = 0.25; d <= FLM.range; d += 0.25) {
    if (blocked({ x: from.x + dir.x * d, y: from.y + dir.y * d, z: from.z + dir.z * d })) return d - 0.25
  }
  return FLM.range
}

// ---------- the cone ----------
// t: { x, y, z (middle of the body), width }
function flmInCone(from, dir, t) {
  const vx = t.x - from.x, vy = t.y - from.y, vz = t.z - from.z
  const along = vx * dir.x + vy * dir.y + vz * dir.z
  if (along <= 0 || along > FLM.range) return false
  const off = Math.sqrt(Math.max(0, vx * vx + vy * vy + vz * vz - along * along))
  return off <= FLM.mouth + along * FLM.spread + (t.width || 0.6) / 2
}

const flmDamage = shielded => shielded ? FLM.shielded : FLM.damage
// what hnaTarget (dune_handarms_engine.js) answers: a champion or a boss burns like the others
const flmBurns = why => why == 'ok' || why == 'resist'
const flmBites = steps => steps % FLM.biteEvery == 0

// ---------- the sled ----------
// sled: { fuel: whole units waiting, ticks: left in the open one }
function flmFeed(sled, ticks) {
  if (sled.ticks <= 0) {
    if (sled.fuel <= 0) return false
    sled.fuel--
    sled.ticks = FLM.unit
  }
  sled.ticks -= ticks
  return true
}
function flmLoad(sled) {
  if (sled.fuel >= FLM.tank) return false
  sled.fuel++
  return true
}
const flmGiveBack = sled => Math.max(0, Math.min(FLM.tank, sled.fuel))   // the open flask is lost
const flmHoseOk = (sled, hand) => flmDist(sled, hand) <= FLM.hose

// the points of the hose, from the outlet to the hand, sagging but never under the ground
function flmHose(a, b, parts) {
  // the outlet is 0.35 above the feet of the sled, the hand 0.9 above those of the bearer; the hose lies on the ground between the two
  const out = [], foot = a.y - 0.35, rise = b.y - 0.9 - foot, sag = Math.max(0, FLM.hose - flmDist(a, b)) / FLM.hose
  for (let i = 0; i <= parts; i++) {
    let t = i / parts
    out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: Math.max(foot + rise * t + 0.06, a.y + (b.y - a.y) * t - 4 * t * (1 - t) * sag * 1.6) })
  }
  return out
}
// yaw and pitch (degrees) that turn the +z of a model along a segment
function flmAngles(a, b) {
  const u = flmUnit(a, b)
  return { across: Math.atan2(-u.x, u.z) * 180 / Math.PI, down: -Math.asin(Math.max(-1, Math.min(1, u.y))) * 180 / Math.PI }
}

// ---------- limits ----------
const flmAdmit = (jets, id) => !!jets[id] || Object.keys(jets).length < FLM.jets
// fight: the object of the fight (one bearer per fight); alive: bearers on the server
const flmCanArm = (on, fight, alive) => on && !fight.flm && alive < FLM.men
// b: { until, next }. A bearer burns 2 s, then rests 5 s
function flmBurst(b, now, foe) {
  if (now < b.until) return 'burn'
  if (!foe || now < b.next) return 'idle'
  b.until = now + FLM.burst
  b.next = b.until + FLM.pause
  return 'start'
}
