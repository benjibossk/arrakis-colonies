// priority: 1
// The sea of Caladan, rules alone: the draw, the clues, the air of the bell, the lifts, the rival, the pay and the
// place of every block. Nothing here touches the game (test: tools/test_sea.js; game side: dune_sea.js; blocks:
// dune_sea_pieces.js, written by tools/place_sea.py).
// Sources read: the wiki pages of Caladan (a House of sea and air, fishing boats off the coast, rice, wine). The
// wrecks, the bell and the rivals are ours.
// Depths measured on worlds of the pack: 12 to 15 blocks of water as a rule, 23 at most over most of the deep ocean.

const SEA = {
  level: 63,               // the first layer of air over the sea
  runs: 3, team: 24,       // sites at once on the whole server; blocks from the leader within which a friend joins
  near: 96, far: 640,      // how far the fisherman sends a crew
  wake: 56,                // blocks within which the site is looked for: every candidate is then loaded
  looks: 121,              // candidates around the target, one a tick
  put: 120,                // blocks put or taken back in one tick
  slope: 6,                // lowest to highest ground under a wreck
  depth: { barge: [12, 17], cutter: [14, 24], battery: [9, 12], scree: [11, 15], kelp: [9, 14] },   // water over the ground
  shallow: 9, deep: 26,    // what the bell can do at all
  air: 240,                // seconds the bell holds
  open: 5,                 // seconds of air that push the water out of the bell
  gain: 8, most: 6,        // turns a minute for one second of air a second (a hand crank turns at 32); most it gains
  tank: 10,                // seconds of air a worn tank takes from the bell in a second
  dig: 20, wrong: 30,      // air of the lance on a heap; more when it was the wrong one
  line: 60,                // air lost when the line hauls up a diver out of breath
  cost: { cargo: 150, proof: 100, relic: 60 },
  worth: { cargo: 40, proof: 35, relic: 20 },   // solari
  lifts: 2, tide: 240,     // things one dive brings up; seconds the hold stays open
  crew: 0.6,               // what each more diver adds to the whole, shared in equal parts
  again: 0.6,              // of the pay, on a ground already dived
  toll: 0.25,              // what the rival asks
  rest: 24000,             // ticks between two paid dives
  rep: 2, repDay: 3,       // standing for a cargo or a proof; most in one day
  foes: 5, fight: 300,     // rival's men at most; seconds to be rid of them
  away: 1200, last: 3600, after: 180   // seconds: nobody there; the whole dive; before the site is taken back
}
const SEA_GROUNDS = ['barge', 'cutter', 'battery', 'scree', 'kelp']
const SEA_STATES = ['calm', 'current', 'murky', 'cold']
const SEA_CLUES = ['debris', 'current', 'weeds']
const SEA_MARKS = ['chain', 'post', 'barrel', 'stone']
const SEA_LIFTS = ['cargo', 'proof', 'relic']
// each clue leaves two heaps; any two clues leave one
const SEA_PAIRS = { debris: [['chain', 'post'], ['barrel', 'stone']], current: [['chain', 'barrel'], ['post', 'stone']], weeds: [['chain', 'stone'], ['post', 'barrel']] }
const SEA_RELICS = { barge: 'plenty', cutter: 'explorer', battery: 'danger', scree: 'mourner', kelp: 'angler' }

function seaRandom(seed) {
  let r = (Number(seed) * 48271 + 11) % 2147483647
  return () => { r = (r * 48271 + 11) % 2147483647; return r / 2147483647 }
}
function seaHash(text) {
  let h = 7
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.codePointAt(i)) % 1000003
  return h + 1
}
// the same seed gives the same dive; ground and sea may be asked for
function seaDraw(seed, ground, sea) {
  let next = seaRandom(seed), pick = list => list[Math.floor(next() * list.length)]
  let g = pick(SEA_GROUNDS), w = pick(SEA_STATES), good = pick(SEA_MARKS), order = SEA_MARKS.slice()
  for (let i = 3; i > 0; i--) { let j = Math.floor(next() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t }
  return { ground: ground || g, sea: sea || w, good: good, order: order, rival: next() }
}
const seaTrue = (draw, clue) => SEA_PAIRS[clue][SEA_PAIRS[clue][0].indexOf(draw.good) >= 0 ? 0 : 1]
// what a clue shows: 0 or 1 (the pair of SEA_PAIRS), -1 when nothing can be read. A strong current has carried the debris off
function seaClue(draw, clue) {
  if (clue == 'weeds' && draw.sea == 'murky') return -1
  let side = SEA_PAIRS[clue].indexOf(seaTrue(draw, clue))
  return clue == 'debris' && draw.sea == 'current' ? 1 - side : side
}
// the clues a careful diver reads: the rival can be tricked by one who has them all
const seaReadable = draw => SEA_CLUES.filter(c => seaClue(draw, c) >= 0)
const seaKnows = (draw, read) => seaReadable(draw).every(c => read.indexOf(c) >= 0)
const seaPrice = (draw, n) => draw.sea == 'cold' ? Math.ceil(n * 1.5) : n

// ---------- the air ----------
const seaGain = speed => Math.min(SEA.most, Math.abs(Number(speed) || 0) / SEA.gain)
// one second: the shaft turns, the divers under the bell breathe
const seaAir = (draw, air, speed, divers) => Math.max(0, Math.min(SEA.air, air + seaGain(speed) - seaPrice(draw, divers)))
// is the bell dry? It fills at nothing, and is pushed dry again a little later: it must not blink
const seaDry = (dry, air) => dry ? air > 0 : air >= SEA.open

// ---------- the heaps and the hold ----------
// run: { air, dug: [marks], open, lifts, shut }. Returns 'air' (not enough left) | 'dug' (already) | 'wrong' | 'open'
function seaDig(run, draw, mark) {
  if (run.open || run.dug.indexOf(mark) >= 0) return 'dug'
  let need = seaPrice(draw, SEA.dig)
  if (run.air < need) return 'air'
  run.dug.push(mark)
  run.air -= need
  if (mark != draw.good) {
    run.air = Math.max(0, run.air - seaPrice(draw, SEA.wrong))
    return 'wrong'
  }
  run.open = true
  run.tide = SEA.tide
  return 'open'
}
// 'closed' | 'taken' | 'full' | 'air' | 'up'
function seaLift(run, draw, what) {
  if (!run.open || run.shut) return 'closed'
  if (run.lifts.indexOf(what) >= 0) return 'taken'
  if (run.lifts.length >= SEA.lifts) return 'full'
  let need = seaPrice(draw, SEA.cost[what])
  if (run.air < need) return 'air'
  run.air -= need
  run.lifts.push(what)
  return 'up'
}

// ---------- the rival, the pay ----------
const seaRival = (draw, lifts) => lifts.length > 0 && draw.rival < (lifts.indexOf('proof') >= 0 ? 0.7 : 0.35)
const seaFoes = n => Math.min(SEA.foes, 1 + Math.max(1, n))
// what the rival leaves when he wins: he takes the best
function seaRobbed(lifts) {
  let best = lifts.slice().sort((a, b) => SEA.worth[b] - SEA.worth[a])[0]
  return lifts.filter(x => x != best)
}
// solari of one diver out of n
function seaShare(lifts, n, toll) {
  let all = lifts.reduce((sum, x) => sum + SEA.worth[x], 0) * (1 + SEA.crew * (n - 1)) * (toll ? 1 - SEA.toll : 1)
  return Math.round(all / n)
}
const seaBook = () => ({ done: {}, rest: 0, day: -1, rep: 0, n: 0 })
// one diver paid. Returns { solari, rep: { cargo, proof }, relic }, all empty while he rests; the book is changed
function seaPay(book, draw, lifts, n, toll, now) {
  let none = { solari: 0, rep: {}, relic: '' }, day = Math.floor(now / 24000)
  if (!lifts.length) return none
  book.n += 1
  if (book.rest > now && book.rest - now <= SEA.rest) return none
  let share = seaShare(lifts, n, toll)
  let pay = { solari: book.done[draw.ground] ? Math.round(share * SEA.again) : share, rep: {}, relic: lifts.indexOf('relic') >= 0 ? SEA_RELICS[draw.ground] : '' }
  if (book.day != day) { book.day = day; book.rep = 0 }
  Array.from(['cargo', 'proof']).forEach(x => {
    if (lifts.indexOf(x) < 0) return
    let more = Math.min(SEA.rep, SEA.repDay - book.rep)
    if (more > 0) { pay.rep[x] = more; book.rep += more }
  })
  book.done[draw.ground] = 1
  book.rest = now + SEA.rest
  return pay
}

// ---------- where every block goes ----------
// site: { x, z (the middle of the bell), base (first layer of water over the ground of the wreck), bell (mouth), ys: heights of the box }
const seaWide = p => p.box[1] - p.box[0] + 1
const seaAt = (p, ys, x, z) => ys[(z - p.box[2]) * seaWide(p) + x - p.box[0]]
const seaMiddle = list => list.slice().sort((a, b) => a - b)[Math.floor(list.length / 2)]
// heights over the box -> { base, bell, slope, depth }, or null when nothing can stand there. any: whatever the depth
function seaSite(p, ys, ground, any) {
  let under = [], bell = -99
  for (let x = -7; x <= 7; x++) for (let z = -4; z <= 4; z++) under.push(seaAt(p, ys, p.wreck[0] + x, p.wreck[1] + z))
  for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) bell = Math.max(bell, seaAt(p, ys, x, z))
  let low = Math.min.apply(null, under), high = Math.max.apply(null, under), base = seaMiddle(under), depth = SEA.level - base
  let band = any ? [SEA.shallow, SEA.deep] : SEA.depth[ground]
  if (high - low > SEA.slope || depth < band[0] || depth > band[1]) return null
  // the bell: 2 of water below it, 5 of metal, 2 of water at least over it. And not hanging far over the wreck
  if (bell + 9 > SEA.level || Math.abs(bell - base) > 6) return null
  let spots = p.heaps.concat(SEA_CLUES.map(c => p.spots[c]))
  if (spots.some(s => { let y = seaAt(p, ys, s[0], s[1]); return y > SEA.level - 6 || Math.abs(y - base) > 7 })) return null
  return { base: base, bell: bell + 2, slope: high - low, depth: depth }
}
// { list: [[x,y,z,id]] in the order of building, hull: how many without the skiff, at: {"x y z": index}, heaps: {mark: {x,y,z}}, clues: {clue: {x,y,z}} }
function seaWorld(site, draw, p) {
  let list = [], at = {}, heaps = {}, clues = {}
  let put = (x, y, z, id) => {
    let key = x + ' ' + y + ' ' + z
    if (at[key] !== undefined) return
    at[key] = list.length
    list.push([x, y, z, id])
  }
  let floor = (sx, sz) => seaAt(p, site.ys, sx, sz)
  // each column on its own ground
  let laid = (cells, sx, sz) => cells.forEach(c => { put(site.x + sx + c[0], floor(sx + c[0], sz + c[2]) + c[1], site.z + sz + c[2], c[3]) })
  p.deck.forEach(c => { put(site.x + c[0], SEA.level + c[1], site.z + c[2], c[3]) })
  // the lines go down from the deck, then the bell at their end
  for (let y = SEA.level - 1; y >= site.bell + 4; y--) {
    put(site.x, y, site.z, p.shaft)
    Array.from([[-1, -1], [1, -1], [-1, 1], [1, 1]]).forEach(c => put(site.x + c[0], y, site.z + c[1], p.chain))
  }
  p.bell.forEach(c => { put(site.x + c[0], site.bell + c[1], site.z + c[2], c[3]) })
  // the wreck stands on its ground: what hangs over a hollow is given a foot of mud
  let wreck = p.wrecks[draw.ground], wx = p.wreck[0], wz = p.wreck[1]
  wreck.filter(c => c[1] == 0).forEach(c => { for (let y = floor(wx + c[0], wz + c[2]); y < site.base; y++) put(site.x + wx + c[0], y, site.z + wz + c[2], 'minecraft:mud') })
  wreck.forEach(c => { put(site.x + wx + c[0], site.base + c[1], site.z + wz + c[2], c[3]) })
  draw.order.forEach((mark, i) => {
    let h = p.heaps[i], y = floor(h[0], h[1])
    // the middle column alone carries the top of the heap
    laid(p.heap, h[0], h[1])
    let side = floor(h[0] + 2, h[1])
    p.marks[mark].forEach(c => { put(site.x + h[0] + c[0], (c[0] == 2 && c[2] == 0 ? side : floor(h[0] + c[0], h[1] + c[2])) + c[1], site.z + h[1] + c[2], c[3]) })
    heaps[mark] = { x: site.x + h[0], y: y, z: site.z + h[1] }
  })
  SEA_CLUES.forEach(clue => {
    let c = p.spots[clue]
    laid(p.clues[clue], c[0], c[1])
    clues[clue] = { x: site.x + c[0], y: floor(c[0], c[1]), z: site.z + c[1] }
  })
  ;(p.plants[draw.ground] || []).forEach(k => {
    let y = floor(wx + k[0], wz + k[1]), top = Math.min(y + k[2], SEA.level - 4)
    for (let h = y; h <= top; h++) put(site.x + wx + k[0], h, site.z + wz + k[1], h == top ? 'minecraft:kelp[age=25]' : 'minecraft:kelp_plant')
  })
  let hull = list.length
  p.skiff.forEach(c => { put(site.x + c[0], SEA.level + c[1], site.z + c[2], c[3]) })
  return { list: list, hull: hull, at: at, heaps: heaps, clues: clues }
}
// may a block of ours take the place of this one? Only water and what grows in it, and the air over the sea
const SEA_WET = /^minecraft:(water|kelp|kelp_plant|seagrass|tall_seagrass)$/
const seaFree = (id, y) => y < SEA.level ? SEA_WET.test(id) : id == 'minecraft:air' || id == 'minecraft:cave_air' || id == 'minecraft:void_air'
