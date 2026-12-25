// Convoys: rules only, no game call (tested by tools/test_convoy.js). docs/LIVING_STORY.md, sections 3.2 and 3.8.
// A convoy carries goods the players really gave, along a straight road, to the depot of the front or to an outpost.
// It only moves while a player is with it. Losing it costs half of its goods and the time: nothing else.

const CONVOY_MIN = 120, CONVOY_MAX = 900   // length of the road, in blocks
const CONVOY_HOLD_MAX = 400                // goods in one cart
const CONVOY_SPEED = 2.5                   // blocks a second
const CONVOY_BONUS = 1.5                   // a declared delivery is worth half more
const CONVOY_SQUADS = 2                    // squads of escort
const CONVOY_COVER = 100                   // seconds of plunder by one raider before the cart is lost
const CONVOY_PLUNDER = 4                   // no more raiders than this on the cart
const CONVOY_FIGHT = 240                   // the raiders give up after this
const CONVOY_DAYS = 2                      // war days before a convoy left on the road goes home, or is lost in a fight
const CONVOY_LOAD = 600                    // seconds a cart waits for its goods
const CONVOY_FULL = 160                    // goods from which the enemy sends everybody

// state: load, road, fight. load: { player: { goods: count } }. squads: [{ owner, kind, men }]
function convoyNew(id, to, house, foe, from, dest, owner, day) {
  return { id: id, to: to, house: house, foe: foe, from: from, dest: dest, owner: owner, day: day, state: 'load',
    load: {}, squads: [], d: 0, len: Math.round(Math.hypot(dest.x - from.x, dest.z - from.z)), ambush: -1, raiders: 0, cover: CONVOY_COVER, t: 0 }
}
const convoyRoad = (from, dest) => {
  const len = Math.hypot(dest.x - from.x, dest.z - from.z)
  return len < CONVOY_MIN ? 'near' : len > CONVOY_MAX ? 'far' : ''
}
const convoyAt = (c, d) => {
  const t = c.len ? Math.max(0, Math.min(1, d / c.len)) : 1
  return { x: c.from.x + (c.dest.x - c.from.x) * t, z: c.from.z + (c.dest.z - c.from.z) * t }
}
const convoyCount = (c, key) => Object.keys(c.load).reduce((n, id) => n + (c.load[id][key] || 0), 0)
const convoyTotal = c => Object.keys(FRONT_NEEDS).reduce((n, k) => n + convoyCount(c, k), 0)
const convoyMen = c => c.squads.reduce((n, q) => n + q.men.length, 0)

// What a player puts in: never more than the place still needs, nor than the cart holds. Returns what is taken
function convoyLoad(c, room, id, key, n) {
  const take = Math.max(0, Math.min(n, (room[key] || 0) - convoyCount(c, key), CONVOY_HOLD_MAX - convoyTotal(c)))
  if (!take) return 0
  c.load[id] = c.load[id] || {}
  c.load[id][key] = (c.load[id][key] || 0) + take
  return take
}
function convoyEscort(c, owner, kind) {
  if (c.squads.length >= CONVOY_SQUADS || !FRONT_SQUADS[kind]) return false
  c.squads.push({ owner: owner, kind: kind, men: FRONT_SQUADS[kind].slice() })
  return true
}
// The raiders: more for more players and a richer cart, a fifth less for each squad of escort
function convoyRaiders(c, n, diff) {
  const rich = 0.6 + 0.4 * Math.min(1, convoyTotal(c) / CONVOY_FULL)
  const squads = c.squads.filter(q => q.men.length).length
  return Math.max(2, Math.round(5 * frontScale(n).waves * FRONT_DIFFICULTY[diff] * rich * (1 - 0.2 * squads)))
}
// clear(x, z): true far from every colony. The first clear place after a drawn point; -1 when there is none
function convoyGo(c, rnd, clear) {
  c.state = 'road'
  c.ambush = -1
  for (let d = Math.round(c.len * (0.35 + 0.3 * rnd())); d < c.len - 30; d += 20) {
    let at = convoyAt(c, d)
    if (clear(at.x, at.z)) { c.ambush = d; break }
  }
}
// One second. see: { near: players with the cart, alive: raiders alive, on: raiders on the cart }. Returns what happened
function convoyStep(c, see, n, diff) {
  if (c.state == 'road') {
    if (!see.near) return ''
    c.d = Math.min(c.len, c.d + CONVOY_SPEED)
    if (c.ambush >= 0 && c.d >= c.ambush) {
      c.ambush = -1
      c.state = 'fight'
      c.raiders = convoyRaiders(c, n, diff)
      c.t = 0
      return 'ambush'
    }
    return c.d >= c.len ? 'arrived' : ''
  }
  // a fight nobody sees does not go on
  if (c.state != 'fight' || !see.near) return ''
  c.t++
  c.cover = Math.max(0, c.cover - Math.min(CONVOY_PLUNDER, see.on))
  if (c.cover <= 0) return 'lost'
  if (c.raiders <= 0 || c.t >= CONVOY_FIGHT) {
    c.state = 'road'
    c.raiders = 0
    return 'beaten'
  }
  return ''
}
function convoyFall(c, troop) {
  for (let i = 0; i < c.squads.length; i++) {
    let k = c.squads[i].men.indexOf(troop)
    if (k >= 0) { c.squads[i].men.splice(k, 1); return true }
  }
  return false
}
// The goods at the end. room: what the place takes; keep: the part that is left of the load (1, or a half when lost).
// Returns { have: { goods: n }, value: { player: value }, back: { player: { goods: n } } }
function convoyShare(c, room, keep) {
  const out = { have: {}, value: {}, back: {} }
  Object.keys(FRONT_NEEDS).forEach(k => {
    let left = room ? room[k] || 0 : 0
    Object.keys(c.load).forEach(id => {
      let n = Math.floor((c.load[id][k] || 0) * keep), take = Math.min(n, left)
      left -= take
      if (take) {
        out.have[k] = (out.have[k] || 0) + take
        out.value[id] = (out.value[id] || 0) + frontValue(k, take) * CONVOY_BONUS
      }
      if (n > take) { out.back[id] = out.back[id] || {}; out.back[id][k] = n - take }
    })
  })
  return out
}
