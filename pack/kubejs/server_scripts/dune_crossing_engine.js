// Crossings with one pack: the rules, without the game (tested by tools/test_crossing.js).
// A crossing is a loop of five short legs that comes back to where it began. At the start of each leg stands a problem
// drawn from nine. Every problem has several ways out, one of them without the item that would suit it best.
// The game side is dune_crossing.js: it says what the players do (the "facts"), this file says what it means.

const CRS = {
  rate: 5,          // solari for a planned minute, as the commissions
  prep: 6,          // planned minutes to choose and gather a pack
  walk: 1.5,        // planned minutes of plain walking in a leg
  legs: 5,
  finish: 20,       // solari for coming back
  fresh: 5,         // solari for a way never used before
  free: 4,          // stacks carried on the belt (weapons, food) that weigh nothing
  tries: 3,         // failures after which the problem lets the group through, for nothing
  blow: 12,         // seconds of the gust
  open: 3,          // seconds in the gust without cover before it counts as caught
  present: 3,       // legs a player must have been on to be paid
  shown: 3          // crossings offered at once
}

// What a pack is made of. per: how many make one load of the weight w. name: the text of the game itself
const CRS_ITEMS = {
  water: { id: 'dune:literjon', per: 1, w: 1, name: 'item.dune.literjon' },
  rope: { id: 'minecraft:lead', per: 1, w: 1, name: 'item.minecraft.lead' },
  glass: { id: 'minecraft:spyglass', per: 1, w: 1, name: 'item.minecraft.spyglass' },
  compass: { id: 'minecraft:compass', per: 1, w: 1, name: 'item.minecraft.compass' },
  tent: { id: 'dune:stilltent', per: 1, w: 3, name: 'block.dune.stilltent' },
  thumper: { id: 'dune_worms:thumper', per: 1, w: 3, name: 'block.dune_worms.thumper' },
  bandage: { id: 'legendarysurvivaloverhaul:bandage', per: 1, w: 1, name: 'item.legendarysurvivaloverhaul.bandage' },
  leather: { id: 'minecraft:leather', per: 2, w: 1, name: 'item.minecraft.leather' },
  spice: { id: 'dunemm:spice', per: 4, w: 1, name: 'item.dunemm.spice' },
  coin: { id: 'dune:solari', per: 40, w: 1, name: 'item.dune.solari' }
}
// A fremkit is packed by people who know how: lighter than what it holds
const CRS_KIT = { id: 'dune:fremkit', w: 6, holds: { tent: 1, water: 2, thumper: 1, compass: 1 } }

// sure: announced by the scouts before leaving; the other problems are drawn. ban: what does not serve on that road
const CRS_ROUTES = {
  pan: { era: 1, tier: 1, cap: 12, side: 95, sure: ['cache', 'drum'] },
  teeth: { era: 1, tier: 1, cap: 11, side: 95, sure: ['cliff', 'leak'] },
  gate: { era: 1, tier: 1, cap: 11, side: 100, sure: ['storm', 'bearing'] },
  trail: { era: 2, tier: 2, cap: 10, side: 100, sure: ['patrol', 'leak'] },
  wells: { era: 2, tier: 2, cap: 10, side: 105, sure: ['cache', 'watchers'], ban: 'compass' },
  haze: { era: 2, tier: 2, cap: 10, side: 105, sure: ['bearing', 'storm'], ban: 'glass' },
  litter: { era: 3, tier: 3, cap: 9, side: 110, sure: ['wounded', 'patrol'], ban: 'coin' },
  drums: { era: 3, tier: 3, cap: 9, side: 110, sure: ['drum', 'cliff'], ban: 'thumper' },
  wander: { era: 4, tier: 3, cap: 8, side: 115, sure: ['watchers', 'wounded'] }
}

// need: [item, how many, 'use' or 'keep']. water: what the way costs in thirst. pay: solari for the leg.
// acts, one after the other: see crsAct. f: part of the way to the next stake, side: blocks beside the way
const CRS_PROBLEMS = {
  cliff: { hide: true, ways: {
    rope: { need: ['rope', 1, 'use'], pay: 18, min: 1.5, acts: [{ do: 'top' }] },
    glass: { need: ['glass', 1, 'keep'], pay: 16, min: 2, acts: [{ do: 'go', f: 0.1, side: -26 }, { do: 'go', f: 0.1, side: 26 }] },
    ledges: { water: 2, pay: 20, min: 3, acts: [{ do: 'top' }] }
  } },
  storm: { ways: {
    tent: { need: ['tent', 1, 'keep'], pay: 18, min: 1.5, acts: [{ do: 'gust', cover: 'tent' }] },
    dig: { water: 2, pay: 20, min: 2, acts: [{ do: 'gust', cover: 'roof' }] },
    outrun: { water: 1, pay: 10, min: 1, acts: [{ do: 'race', pace: 5.2 }] }
  } },
  drum: { ways: {
    thumper: { need: ['thumper', 1, 'use'], pay: 18, min: 2, acts: [{ do: 'go', f: 0.2, side: 35 }, { do: 'dash', f: 0.65, sec: [30, 26, 22] }] },
    step: { water: 2, pay: 20, min: 2.5, acts: [{ do: 'quiet', f: 0.65, max: [12, 10, 8] }] },
    round: { water: 4, pay: 10, min: 1.5, acts: [{ do: 'go', f: 0.15, side: 40 }, { do: 'go', f: 0.7, side: 40 }] }
  } },
  cache: { ways: {
    compass: { need: ['compass', 1, 'keep'], pay: 16, min: 2, drink: 6, acts: [{ do: 'find', sec: 3 }] },
    stones: { water: 1, pay: 20, min: 3.5, drink: 6, acts: [{ do: 'pick', of: 'heap' }] },
    leave: { water: 4, pay: 8, min: 0.5, acts: [] }
  } },
  wounded: { ways: {
    bandage: { need: ['bandage', 1, 'use'], pay: 20, min: 2.5, acts: [{ do: 'escort' }] },
    leave: { need: ['water', 2, 'use'], pay: 12, min: 1, acts: [] },
    slow: { water: 2, pay: 20, min: 4, acts: [{ do: 'escort', slow: true }] }
  } },
  bearing: { hide: true, ways: {
    glass: { need: ['glass', 1, 'keep'], pay: 16, min: 2, acts: [{ do: 'aim', sec: 2 }, { do: 'pick', of: 'stake' }] },
    spice: { need: ['spice', 4, 'use'], pay: 14, min: 1, acts: [{ do: 'pick', of: 'stake', seen: true }] },
    reason: { water: 1, pay: 20, min: 3, acts: [{ do: 'pick', of: 'stake', clues: true }] }
  } },
  patrol: { ways: {
    toll: { need: ['coin', 40, 'use'], pay: 10, min: 1, acts: [] },
    sneak: { water: 1, pay: 20, min: 3, acts: [{ do: 'unseen', f: 0.85 }] },
    fight: { water: 1, pay: 20, min: 3, acts: [{ do: 'kill' }] }
  } },
  leak: { ways: {
    patch: { need: ['leather', 2, 'use'], pay: 14, min: 1, acts: [{ do: 'stay', sec: 5 }] },
    salvage: { pay: 18, min: 2, acts: [{ do: 'pick', of: 'wreck' }] },
    race: { pay: 10, min: 1, acts: [{ do: 'race', pace: 5.2 }] }
  } },
  watchers: { ways: {
    gift: { need: ['water', 1, 'use'], pay: 14, min: 0.5, acts: [] },
    answer: { water: 1, pay: 20, min: 2, acts: [{ do: 'quiz', of: [2, 2, 3] }] },
    round: { water: 4, pay: 10, min: 1.5, acts: [{ do: 'go', f: 0.15, side: 40 }, { do: 'go', f: 0.7, side: 40 }] }
  } }
}
// Problems that put nothing on the ground: one of them takes the place of a problem the ground refuses
const CRS_PLAIN = ['storm', 'drum']
// what the gust, the thirst or a worm leaves no second try for: the leg goes on, for half of its pay
const CRS_ONCE = ['gust', 'race', 'dash']

function crsRandom(seed) {
  let r = (Math.abs(Math.floor(seed)) % 2147483646) + 1
  return () => { r = (r * 48271) % 2147483647; return r / 2147483647 }
}
function crsShuffle(list, random) {
  let out = list.slice()
  for (let i = out.length - 1; i > 0; i--) {
    let j = Math.floor(random() * (i + 1)), x = out[i]
    out[i] = out[j]
    out[j] = x
  }
  return out
}

// ---------- the pack ----------
// slots: [{ id, n }] of everything carried but not worn. Gives the weight and what serves on the way
// A kit that was opened holds what its owner put in it (it.holds, "id=count,..."): the same third lighter.
// The paracompass is a compass to the road. A kit never opened still holds the standard set above
function crsPacked(text) {
  let have = {}
  String(text).split(',').forEach(part => {
    let at = part.lastIndexOf('='), id = part.slice(0, at)
    if (id == 'dune:wkd_paracompass') id = 'minecraft:compass'
    let key = Object.keys(CRS_ITEMS).find(k => CRS_ITEMS[k].id == id)
    if (at > 0 && key) have[key] = (have[key] || 0) + Number(part.slice(at + 1))
  })
  let plain = 0
  Object.keys(have).forEach(k => { plain += Math.ceil(have[k] / CRS_ITEMS[k].per) * CRS_ITEMS[k].w })
  return { have: have, weight: Math.max(1, Math.ceil(plain * 2 / 3)) }
}
function crsWeigh(slots) {
  let have = {}, kits = 0, others = 0, packed = []
  slots.forEach(it => {
    if (it.id == CRS_KIT.id) {
      if (it.holds == null) kits += it.n
      else packed.push(crsPacked(it.holds))
      return
    }
    let key = Object.keys(CRS_ITEMS).find(k => CRS_ITEMS[k].id == it.id)
    if (key) have[key] = (have[key] || 0) + it.n
    else others++
  })
  let weight = kits * CRS_KIT.w + Math.max(0, others - CRS.free)
  Object.keys(have).forEach(k => { weight += Math.ceil(have[k] / CRS_ITEMS[k].per) * CRS_ITEMS[k].w })
  if (kits) Object.keys(CRS_KIT.holds).forEach(k => { have[k] = (have[k] || 0) + kits * CRS_KIT.holds[k] })
  packed.forEach(kit => {
    weight += kit.weight
    Object.keys(kit.have).forEach(k => { have[k] = (have[k] || 0) + kit.have[k] })
  })
  return { weight: weight, have: have, others: others, kits: kits + packed.length }
}
const crsCap = (id, players) => Math.max(5, CRS_ROUTES[id].cap - Math.min(3, players - 1))   // several packs carry more than one
function crsAdd(a, b) {
  let out = Object.assign({}, a)
  Object.keys(b).forEach(k => { out[k] = (out[k] || 0) + b[k] })
  return out
}

// ---------- the draw ----------
const crsOpen = (era, done) => Object.keys(CRS_ROUTES).filter(id => CRS_ROUTES[id].era <= era && !done[id]).slice(0, CRS.shown)
function crsDraw(id, seed) {
  let random = crsRandom(seed), sure = CRS_ROUTES[id].sure
  let rest = crsShuffle(Object.keys(CRS_PROBLEMS).filter(k => sure.indexOf(k) < 0), random).slice(0, CRS.legs - sure.length)
  return crsShuffle(sure.concat(rest), random)
}
// the ground refuses the problem of this leg: another takes its place, one the road does not hold yet if possible
function crsSwap(list, i) {
  let out = list.slice()
  out[i] = CRS_PLAIN.find(k => list.indexOf(k) < 0) || CRS_PLAIN.find(k => k != list[i - 1]) || CRS_PLAIN[0]
  return out
}
// The six points of the loop: five sides of a regular figure, the last point is the first
function crsLoop(x, z, side, turn, spin) {
  let out = [[Math.floor(x), Math.floor(z)]], px = x, pz = z
  for (let i = 0; i < CRS.legs - 1; i++) {
    let a = turn + spin * i * Math.PI * 2 / CRS.legs
    px += Math.cos(a) * side
    pz += Math.sin(a) * side
    out.push([Math.floor(px), Math.floor(pz)])
  }
  out.push(out[0].slice())
  return out
}
// a point of the leg from a to b: a part f of the way, then so many blocks beside it
function crsSpot(a, b, f, side) {
  let dx = b[0] - a[0], dz = b[1] - a[1], len = Math.max(1, Math.hypot(dx, dz))
  return [Math.floor(a[0] + dx * f - dz / len * side), Math.floor(a[1] + dz * f + dx / len * side)]
}
// how far along the leg somebody is: 0 at its start, 1 at its end
function crsAlong(a, b, x, z) {
  let dx = b[0] - a[0], dz = b[1] - a[1]
  return ((x - a[0]) * dx + (z - a[1]) * dz) / Math.max(1, dx * dx + dz * dz)
}

// ---------- puzzles ----------
const CRS_CLOTHS = ['white', 'red', 'black', 'yellow']
const crsClueTrue = (clue, cloths, lit, i) => {
  let at = cloths.indexOf(clue[1])
  return clue[0] == 'left' ? i < at : clue[0] == 'right' ? i > at : clue[0] == 'beside' ? Math.abs(i - at) == 1 :
    clue[0] == 'not' ? i != at : lit[i] == (clue[0] == 'lit')
}
// Four stakes in a row, one true. Clues are true, leave one stake only, and none of them is idle
function crsStakes(seed) {
  let random = crsRandom(seed), cloths = crsShuffle(CRS_CLOTHS, random), lit = crsShuffle([true, true, false, false], random), right = Math.floor(random() * 4)
  let pool = []
  ;['left', 'right', 'beside'].forEach(k => cloths.forEach(c => pool.push([k, c])))
  pool = crsShuffle(pool.concat([['lit'], ['dark']]), random).concat(crsShuffle(cloths.map(c => ['not', c]), random))
  pool = pool.filter(c => crsClueTrue(c, cloths, lit, right))
  const fits = clues => [0, 1, 2, 3].filter(i => clues.every(c => crsClueTrue(c, cloths, lit, i)))
  let clues = []
  // one clue may not give the answer alone
  pool.filter(c => fits([c]).length > 1).forEach(c => {
    if (fits(clues.concat([c])).length < fits(clues).length) clues.push(c)
  })
  for (let i = clues.length - 1; i >= 0; i--) {
    let less = clues.filter((c, k) => k != i)
    if (less.length > 1 && fits(less).length == 1) clues = less
  }
  return { cloths: cloths, lit: lit, right: right, clues: clues }
}
// Five heaps and three standing stones; each stone says one thing of the true heap. dx, dz: blocks from the middle
const CRS_STONES = [[0, -5], [5, 4], [-5, 4]]
const crsHeapTrue = (clue, stone, h) => {
  let dx = h[0] - stone[0], dz = h[1] - stone[1], d = Math.hypot(dx, dz)
  return clue[0] == 'n' ? dz < 0 : clue[0] == 's' ? dz > 0 : clue[0] == 'w' ? dx < 0 : clue[0] == 'e' ? dx > 0 : clue[0] == 'near' ? d < clue[1] : d > clue[1]
}
// no heap stands so close to the line of a clue that the eye could be wrong
const crsHeapClear = (clue, stone, h) => {
  let dx = h[0] - stone[0], dz = h[1] - stone[1]
  if (clue[0] == 'n' || clue[0] == 's') return Math.abs(dz) >= 2
  if (clue[0] == 'e' || clue[0] == 'w') return Math.abs(dx) >= 2
  return Math.abs(Math.hypot(dx, dz) - clue[1]) >= 2
}
function crsHeaps(seed) {
  let random = crsRandom(seed)
  for (let n = 0; n < 200; n++) {
    let heaps = []
    for (let i = 0; i < 60 && heaps.length < 5; i++) {
      let h = [Math.floor(random() * 29) - 14, Math.floor(random() * 29) - 14]
      if (heaps.concat(CRS_STONES).every(o => Math.hypot(o[0] - h[0], o[1] - h[1]) >= 5)) heaps.push(h)
    }
    if (heaps.length < 5) continue
    // what each stone may say, with the heaps it leaves as bits (1: the true one)
    let said = CRS_STONES.map(stone => crsShuffle([['n'], ['s'], ['e'], ['w'], ['near', 8], ['near', 12], ['far', 8], ['far', 12]], random)
      .filter(c => crsHeapTrue(c, stone, heaps[0]) && heaps.every(h => crsHeapClear(c, stone, h)))
      .map(c => ({ c: c, bits: heaps.reduce((sum, h, i) => sum + (crsHeapTrue(c, stone, h) ? 1 << i : 0), 0) })))
    // all three together leave one heap, and no two of them do
    let clues = null
    said[0].forEach(p => said[1].forEach(q => said[2].forEach(r => {
      if (!clues && (p.bits & q.bits & r.bits) == 1 && (p.bits & q.bits) != 1 && (q.bits & r.bits) != 1 && (p.bits & r.bits) != 1) clues = [p.c, q.c, r.c]
    })))
    if (!clues) continue
    let order = crsShuffle([0, 1, 2, 3, 4], random)
    return { heaps: order.map(i => heaps[i]), right: order.indexOf(0), clues: clues }
  }
  return { heaps: [[-10, -8], [10, -8], [0, 12], [-12, 9], [12, 9]], right: 2, clues: [['s'], ['w'], ['e']] }
}
// [question, the answer, two others]
const CRS_QUIZ = [
  ['worm', 'shai', 'muad', 'usul'], ['mouse', 'muad', 'shai', 'lisan'], ['people', 'zensunni', 'sardaukar', 'tleilax'],
  ['tooth', 'crys', 'kindjal', 'maula'], ['dead', 'tribe', 'killer', 'guild'], ['walk', 'broken', 'steady', 'run']
]
function crsQuestion(seed, n) {
  let q = CRS_QUIZ[crsShuffle([0, 1, 2, 3, 4, 5], crsRandom(seed))[n % CRS_QUIZ.length]]
  let opts = crsShuffle(q.slice(1), crsRandom(seed + 31 * (n + 1)))
  return { ask: q[0], opts: opts, right: opts.indexOf(q[1]) }
}

// ---------- the rock ----------
// A tower of 5 by 5 whose top has to be reached. Blocks from its middle, from the lowest ground up. The ledges climb round
// it, one block out and one step up for every two aside; the rope hangs on the only side column no ledge ever takes.
const crsRockHigh = tier => [8, 10, 12][tier - 1]
function crsRing(i) {
  let k = ((i % 24) + 24) % 24, s = k % 6
  return k < 6 ? [-3 + s, -3] : k < 12 ? [3, -3 + s] : k < 18 ? [3 - s, 3] : [-3, 3 - s]
}
function crsRock(high, low) {
  let out = []
  for (let y = low; y < high; y++) for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) {
    if (Math.abs(x) == 2 || Math.abs(z) == 2 || y == high - 1) out.push([x, y, z])
  }
  return out
}
function crsLedges(high, low) {
  let out = []
  for (let y = low; y < high - 1; y++) {
    // under the ground of the highest side the steps are lost in the slope: they begin once for all at `low`
    let at = crsRing(2 * (y - low))
    out.push([at[0], y, at[1]])
  }
  return out
}
const CRS_ROPE = crsRing(3)
function crsRope(high, low) {
  let out = []
  for (let y = low; y < high; y++) out.push([CRS_ROPE[0], y, CRS_ROPE[1]])
  return out
}

// ---------- the way ----------
const crsWays = kind => Object.keys(CRS_PROBLEMS[kind].ways)
const crsWay = leg => leg.way ? CRS_PROBLEMS[leg.kind].ways[leg.way] : null
const crsNow = leg => { let way = crsWay(leg); return way && !leg.solved ? way.acts[leg.act] || null : null }
const crsLeg = (kind, seed) => ({ kind: kind, seed: seed, way: null, act: 0, left: null, blow: null, noise: 0, open: 0, right: 0, asked: 0, fails: 0, paid: {}, solved: false, half: false, sec: 0, players: {} })
// what the group may use of an item: what it left with, and what this player still carries. ban: useless on this road
function crsUsable(run, key, carried) { return CRS_ROUTES[run.id].ban == key ? 0 : Math.min(run.kit[key] || 0, carried) }
// 'ban', 'item' or null when the way is open to somebody who carries so many of its item
function crsRefuse(run, leg, name, carried) {
  let way = CRS_PROBLEMS[leg.kind].ways[name]
  if (!way.need || (leg.paid[name] && way.need[2] == 'use')) return null
  if (CRS_ROUTES[run.id].ban == way.need[0]) return 'ban'
  return crsUsable(run, way.need[0], carried) < way.need[1] ? 'item' : null
}
// Gives what has to be taken now: { use: how many of the item, water: thirst }. A way is paid once in a leg, whatever comes after
function crsChoose(run, leg, name) {
  let way = CRS_PROBLEMS[leg.kind].ways[name], first = !leg.paid[name], out = { use: 0, water: 0 }
  leg.way = name
  crsAgain(leg)
  if (first) {
    leg.paid[name] = true
    out.water = way.water || 0
    if (way.need && way.need[2] == 'use') {
      out.use = way.need[1]
      run.kit[way.need[0]] -= way.need[1]
    }
  }
  if (!way.acts.length) crsSolve(leg)
  return out
}
// the way starts again from its first act
function crsAgain(leg) {
  leg.act = 0
  leg.left = null
  leg.blow = null
  leg.noise = 0
  leg.open = 0
}
function crsSolve(leg) { leg.solved = true; leg.act = 0; leg.left = null }
function crsFail(leg, once) {
  leg.fails++
  if (once) { leg.half = true; crsSolve(leg); return 'half' }
  crsAgain(leg)
  if (leg.fails >= CRS.tries) { crsSolve(leg); return 'through' }
  return 'fail'
}
const crsLegPay = leg => !leg.solved || !leg.way || leg.lost || leg.fails >= CRS.tries ? 0 : Math.floor(crsWay(leg).pay / (leg.half || leg.fails ? 2 : 1))

// One second of the present act. facts: what the players do now, all optional but goal:
//   goal, top, near(act), past(f), len, covered(cover), loud, band, foes, spotted, mate ('gone', 'here', 'goal'), picked, aimed, hot, still, said
// Gives null, 'step' (one act done), 'solved', 'fail', 'half' (over, for half), 'through' (over, for nothing)
function crsTick(run, facts) {
  let leg = run.leg, act = crsNow(leg), tier = CRS_ROUTES[run.id].tier
  if (!act) return null
  let ok = false, bad = false
  if (act.do == 'top') ok = facts.top
  else if (act.do == 'go') ok = facts.near(act)
  else if (act.do == 'gust') {
    if (leg.left === null) leg.left = [45, 40, 35][tier - 1]
    if (leg.left > 0) leg.left--
    else {
      if (leg.blow === null) leg.blow = CRS.blow
      if (!facts.covered(act.cover)) leg.open++
      leg.blow--
      bad = leg.open > CRS.open
      ok = !bad && leg.blow <= 0
    }
  } else if (act.do == 'race' || act.do == 'dash') {
    if (leg.left === null) leg.left = act.do == 'dash' ? act.sec[tier - 1] : Math.ceil(facts.len / act.pace) + 6
    ok = act.do == 'dash' ? facts.past(act.f) : facts.goal
    if (!ok && --leg.left <= 0) bad = true
  } else if (act.do == 'quiet') {
    if (facts.band) leg.noise = Math.max(0, leg.noise + facts.loud)
    bad = leg.noise >= act.max[tier - 1]
    ok = !bad && facts.past(act.f)
  } else if (act.do == 'stay' || act.do == 'find') {
    if (leg.left === null) leg.left = act.sec
    leg.left = (act.do == 'stay' ? facts.still : facts.hot) ? leg.left - 1 : act.sec
    ok = leg.left <= 0
  } else if (act.do == 'aim') {
    if (leg.left === null) leg.left = act.sec
    leg.left = facts.aimed ? leg.left - 1 : act.sec
    ok = leg.left <= 0
  } else if (act.do == 'pick') { ok = facts.picked == 'right'; bad = facts.picked == 'wrong' }
  else if (act.do == 'escort') {
    if (facts.mate == 'gone') { leg.lost = true; leg.fails++; crsSolve(leg); return 'through' }
    ok = facts.mate == 'goal' && facts.goal
  } else if (act.do == 'kill') ok = facts.foes === 0
  else if (act.do == 'unseen') { bad = facts.spotted; ok = !bad && facts.past(act.f) }
  else if (act.do == 'quiz') {
    if (facts.said) leg.asked++
    if (facts.said == 'right') leg.right++
    bad = facts.said == 'wrong'
    ok = leg.right >= act.of[tier - 1]
  }
  if (bad) return crsFail(leg, CRS_ONCE.indexOf(act.do) >= 0)
  if (!ok) return null
  leg.act++
  leg.left = null
  if (leg.act < crsWay(leg).acts.length) return 'step'
  crsSolve(leg)
  return 'solved'
}

// ---------- the pay and the plan ----------
// used: ways this player has used before, { 'kind.way': 1 }
function crsPay(run, used) {
  let fresh = 0, legs = 0
  run.done.forEach(x => {
    legs += x.pay
    if (x.pay > 0 && !(used || {})[x.kind + '.' + x.way]) fresh++
  })
  return { legs: legs, finish: CRS.finish, fresh: fresh * CRS.fresh, all: legs + CRS.finish + fresh * CRS.fresh }
}
const crsKindMin = kind => { let ways = crsWays(kind); return ways.reduce((sum, k) => sum + CRS_PROBLEMS[kind].ways[k].min, 0) / ways.length }
// planned minutes of a crossing: the two sure problems, and the mean of the others for the rest
function crsPlan(id) {
  let sure = CRS_ROUTES[id].sure, rest = Object.keys(CRS_PROBLEMS).filter(k => sure.indexOf(k) < 0)
  let own = sure.reduce((sum, k) => sum + crsKindMin(k), 0), other = rest.reduce((sum, k) => sum + crsKindMin(k), 0) / rest.length
  return CRS.prep + CRS.legs * CRS.walk + own + (CRS.legs - sure.length) * other
}
