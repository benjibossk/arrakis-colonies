// priority: 1
// House shield of a colony: the rules, without the game. In the game: dune_houseshield.js. Test: tools/test_houseshield.js.
// A dome over a chosen centre, in four sides (north, east, south, west). Each side holds a charge: a shot that crosses
// it costs one. A side that is emptied is overloaded and stays down for a moment. Blades and bodies go through.

const HSH = {
  block: 'dune:house_shield',
  radius: [10, 18, 28],        // blocks, by size
  rpm: [32, 64, 128],          // Create speed needed, by size
  scale: [1, 0.75, 0.5],       // a wider dome is thinner
  cap: 12,                     // shots one side holds, at equal share, smallest size
  rate: 0.5,                   // charge a side gets back each second, at equal share and the speed needed
  overload: 12,                // seconds a side stays down once emptied
  cut: 15,                     // seconds every side stays down after a lasgun beam
  hp: 100,                     // the projector itself
  lasgun: 60,                  // what a lasgun beam on the field costs the projector
  raider: 2,                   // what an enemy beside the projector costs it each second
  repair: 50,                  // one plasteel sheet
  under: 6,                    // the dome goes this far under the projector
  move: 32                     // the centre may be set this far from the projector
}
const HSH_SIDES = ['north', 'east', 'south', 'west']
const HSH_SHARE = {
  balanced: [1, 1, 1, 1],
  north: [2.5, 0.5, 0.5, 0.5], east: [0.5, 2.5, 0.5, 0.5], south: [0.5, 0.5, 2.5, 0.5], west: [0.5, 0.5, 0.5, 2.5]
}

function hshNew(dim, x, y, z, owner) {
  return { dim: dim, x: x, y: y, z: z, owner: owner, cx: x, cz: z, r: 0, share: 'balanced', on: false, hp: HSH.hp,
    pw: 0, speed: 0, ch: [0, 0, 0, 0], off: [0, 0, 0, 0], wt: 0 }
}
// 0 when the shaft turns too slowly for the size, else 1 to 2
function hshPower(speed, size) {
  let s = Math.abs(speed)
  return s < HSH.rpm[size] ? 0 : Math.min(2, s / HSH.rpm[size])
}
function hshCap(st, side) { return Math.round(HSH.cap * HSH_SHARE[st.share][side] * HSH.scale[st.r]) }
function hshLive(st) { return st.on && st.hp > 0 && st.pw > 0 }
function hshUp(st, side) { return hshLive(st) && st.off[side] == 0 && st.ch[side] >= 1 }

// The side of the dome a point is on, from its centre
function hshSide(st, x, z) {
  let dx = x - st.cx - 0.5, dz = z - st.cz - 0.5
  if (Math.abs(dx) > Math.abs(dz)) return dx > 0 ? 1 : 3
  return dz > 0 ? 2 : 0
}
function hshInside(st, p) {
  let dx = p.x - st.cx - 0.5, dy = p.y - st.y, dz = p.z - st.cz - 0.5, r = HSH.radius[st.r]
  return dy >= -HSH.under && dx * dx + dy * dy + dz * dz <= r * r
}
// Where the straight line from a to b meets the dome, or null. Both inside: null, nothing is crossed
function hshEntry(st, a, b) {
  let ina = hshInside(st, a), inb = hshInside(st, b)
  if (ina && inb) return null
  let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z
  let fx = a.x - st.cx - 0.5, fy = a.y - st.y, fz = a.z - st.cz - 0.5, r = HSH.radius[st.r]
  let A = dx * dx + dy * dy + dz * dz, B = 2 * (fx * dx + fy * dy + fz * dz), C = fx * fx + fy * fy + fz * fz - r * r
  let D = B * B - 4 * A * C
  if (A == 0 || D < 0) return null
  let t = (-B + (ina ? 1 : -1) * Math.sqrt(D)) / (2 * A)
  if (t < 0 || t > 1) return null
  let at = { x: a.x + dx * t, y: a.y + dy * t, z: a.z + dz * t }
  return at.y - st.y < -HSH.under ? null : at
}
// One second of a projector whose shaft turns at that speed
function hshSecond(st, speed) {
  st.speed = Math.round(Math.abs(speed))
  st.pw = hshPower(speed, st.r)
  for (let i = 0; i < 4; i++) {
    if (st.off[i] > 0) st.off[i]--
    if (!hshLive(st)) st.ch[i] = 0      // the field falls: it has to be built up again
    else if (st.off[i] == 0) st.ch[i] = Math.min(hshCap(st, i), st.ch[i] + HSH.rate * HSH_SHARE[st.share][i] * st.pw)
  }
}
// A shot stopped by a side that is up: 'stopped', or 'overload' when it was the last one the side could take
function hshTake(st, side) {
  st.ch[side] -= 1
  if (st.ch[side] >= 1) return 'stopped'
  st.ch[side] = 0
  st.off[side] = HSH.overload
  return 'overload'
}
function hshHurt(st, amount) {
  st.hp = Math.max(0, st.hp - amount)
  if (st.hp == 0) st.ch = [0, 0, 0, 0]
}
// A lasgun beam on the field: the blast is drawn by the game, the projector is cut here
function hshBeam(st) {
  hshHurt(st, HSH.lasgun)
  st.ch = [0, 0, 0, 0]
  st.off = [HSH.cut, HSH.cut, HSH.cut, HSH.cut]
}
function hshRepair(st) { st.hp = Math.min(HSH.hp, st.hp + HSH.repair) }
function hshShare(st, share) {
  st.share = share
  for (let i = 0; i < 4; i++) st.ch[i] = Math.min(st.ch[i], hshCap(st, i))
}
