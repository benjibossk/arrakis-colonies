// priority: 1
// The lost sietches, rules alone: the draw, the assembly, the reading of the traces, the answer and the pay.
// Nothing here touches the game (test: tools/test_lostsietch.js; game side: dune_lostsietch.js; blocks:
// dune_lostsietch_pieces.js, written by tools/place_lostsietch.py).
// Sources read: the wiki pages of the sietch (water stores, qanats, death-stills, windtraps). The three fates are ours.

const LSI = {
  fates: ['dry', 'raid', 'smugglers'],   // the water ran out; the Harkonnen came; smugglers live there still
  drawn: 4,                // rooms of a place besides the threshold and the council
  team: 16,                // blocks from the leader within which a friend joins
  runs: 2,                 // places standing at once on the whole server
  near: 150, far: 300,     // where the place lies from the leader
  wake: 48,                // blocks within which the place is looked for: every candidate is then loaded
  pay: 60, again: 20,      // solari to each walker: first time a fate is named; later
  paid: 9,                 // expeditions which pay, per walker
  rest: 24000,             // ticks between two paid expeditions
  water: 6,                // literjons of the sealed store, for a raid named
  foes: 16,
  put: 120,                // blocks put or taken back in one tick
  slope: 11,               // height between the lowest and the highest column of a site: dunes (measured on the world)
  looks: 121,              // candidates around the target, one a tick: rings of 16 blocks, the least rough is taken
  walk: 20,                // columns north of the rock in which the steps must reach the ground
  margin: 3,               // the rock around the walls: the site is that much larger on every side
  away: 7200000,           // ms without anybody: the place is given up
  after: 600000            // ms a finished place stands before it goes, if somebody stays in it
}
const LSI_ROOMS = ['cistern', 'windtrap', 'bunks', 'kitchen', 'still', 'suits', 'garden', 'stores', 'lookout', 'school']

// a small generator of its own, so that a seed gives the same place in a test, in the game and after a restart
function lsiRand(seed) {
  let x = (Math.floor(seed) % 2147483646 + 2147483646) % 2147483646 + 1
  for (let i = 0; i < 3; i++) x = x * 16807 % 2147483647
  return () => { x = x * 16807 % 2147483647; return (x - 1) / 2147483646 }
}
function lsiShuffle(list, rnd) {
  let out = list.slice()
  for (let i = out.length - 1; i > 0; i--) {
    let j = Math.floor(rnd() * (i + 1)), t = out[i]
    out[i] = out[j]; out[j] = t
  }
  return out
}

// { fate, rooms: [4 ids], out: [the fate each room's trace rules out] }. Both wrong fates are ruled out by two
// rooms each: no single room gives the answer, and one room missed still leaves it readable.
function lsiDraw(seed, fate) {
  let rnd = lsiRand(seed)
  let drawn = LSI.fates[Math.floor(rnd() * LSI.fates.length)]
  let real = LSI.fates.indexOf(fate) >= 0 ? fate : drawn
  let wrong = LSI.fates.filter(f => f != real)
  return { fate: real, rooms: lsiShuffle(LSI_ROOMS, rnd).slice(0, LSI.drawn),
    out: lsiShuffle([wrong[0], wrong[0], wrong[1], wrong[1]], rnd) }
}
// the fates still possible once these have been ruled out
const lsiLeft = ruled => LSI.fates.filter(f => ruled.indexOf(f) < 0)
// what the traces read so far (indexes of the drawn rooms) rule out
const lsiRuled = (draw, read) => read.map(i => draw.out[i])

// ---------- the assembly ----------
// Every block of the place, [x, y, z, id] from its north-west floor corner, in the order of building, with the
// places of the clues (candle of drawn room i) and of the council.
function lsiPlace(draw, pieces) {
  let at = {}, order = []
  let put = (x, y, z, id) => {
    let k = x + ',' + y + ',' + z
    if (!at[k]) order.push(k)
    at[k] = [x, y, z, id]
  }
  pieces.shell.forEach(b => put(b[0], b[1], b[2], b[3]))
  let origin = i => [pieces.cells[i][0] * 8 + 1, pieces.cells[i][1] * 8 + 1]
  let room = (i, list) => { let o = origin(i); list.forEach(b => put(o[0] + b[0], b[1], o[1] + b[2], b[3])) }
  room(0, pieces.threshold)
  let clues = []
  draw.rooms.forEach((id, i) => {
    let piece = pieces.rooms[id], trace = piece.trace[draw.out[i]]
    room(i + 1, piece.base)
    room(i + 1, trace)
    let candle = trace.find(b => b[3].indexOf('minecraft:candle[candles=1') == 0), o = origin(i + 1)
    clues.push([o[0] + candle[0], candle[1], o[1] + candle[2]])
  })
  room(5, pieces.council)
  let last = origin(5)
  let seal = pieces.seal.map(p => [last[0] + p[0], p[1], last[1] + p[2]])
  // what needs a support goes up last, whatever piece it came from
  let soft = id => /candle|carpet|potted_|flower_pot|cobweb|dead_bush|fern|azalea/.test(id) ? 1 : 0
  let blocks = order.map(k => at[k])
  blocks = blocks.filter(b => !soft(b[3])).concat(blocks.filter(b => soft(b[3])))
  return { blocks: blocks, clues: clues, seal: seal, exit: pieces.exit,
    council: [last[0] + 3.5, 1, last[1] + 3.5], entrance: [4, 1, 0], foes: [[1, 2], [5, 2], [2, 0], [4, 0], [0, 3], [6, 3], [2, 5], [1, 5]].map(p => [last[0] + p[0], 1, last[1] + p[1]]) }
}

// ---------- the answer ----------
// st: { tries, won, over }. Returns 'right', 'wrong' (one more try), 'lost' (no more) or 'done'.
function lsiAnswer(st, draw, fate) {
  if (st.won || st.over || LSI.fates.indexOf(fate) < 0) return 'done'
  if (fate == draw.fate) { st.won = true; return 'right' }
  st.tries = (st.tries || 0) + 1
  if (st.tries < 2) return 'wrong'
  st.over = true
  return 'lost'
}

// ---------- the pay ----------
// book: { seen: {fate: true}, paid: 0, at: world time of the last pay }. Changes it; returns { solari, water }
function lsiPay(book, draw, tries, time) {
  let none = { solari: 0, water: 0 }
  if (book.paid >= LSI.paid || (book.at !== null && time - book.at < LSI.rest)) return none
  let base = book.seen[draw.fate] ? LSI.again : LSI.pay
  let solari = tries ? Math.floor(base / 2) : base
  book.seen[draw.fate] = true
  book.paid++
  book.at = time
  return { solari: solari, water: draw.fate == 'raid' ? (tries ? Math.floor(LSI.water / 2) : LSI.water) : 0 }
}
const lsiBook = () => ({ seen: {}, paid: 0, at: null })
// smugglers for n walkers
const lsiFoeCount = n => Math.min(LSI.foes, 3 + 2 * (Math.max(1, Math.min(8, Math.floor(n) || 1)) - 1))

// ---------- the ground ----------
// ys: first air height of each column of the site (the walls and the rock around them), row by row. Null when the site is too uneven; else the floor height.
function lsiFloor(ys) {
  let low = 1e9, high = -1e9
  ys.forEach(y => { if (y < low) low = y; if (y > high) high = y })
  return high - low > LSI.slope ? null : high
}
// the site is [x0 - margin, x0 + 17 + margin[ by [z0 - margin, z0 + 25 + margin[
const lsiWide = () => 17 + 2 * LSI.margin
const lsiDeep = () => 25 + 2 * LSI.margin
// The steps before the cleft. front: the first air of the ground in the columns north of the rock, nearest first.
// Stair k+1 stands at base - k. Returns how many stairs lead down to ground one walks out on (each step one block at
// most, three columns of it), or null
function lsiFront(front, base) {
  let w = base + 1, k = 0
  while (k < front.length - 3 && base - k >= front[k]) { w = base - k + 1; k++ }
  if (k >= front.length - 3) return null
  for (let j = k; j < k + 3; j++) { if (Math.abs(front[j] - w) > 1) return null; w = front[j] }
  return k
}
// what stands under the floor and the steps: rock in beds
const lsiRock = y => y % 4 == 0 ? 'create:layered_ochrum' : 'create:ochrum'
// Every block in the world, in the order of building: footing under what stands on the floor where the ground is
// lower, then the place, then the steps. x0, z0: the north-west corner of the walls. front: three columns (x0 + 3..5)
function lsiWorld(place, site) {
  let out = [], m = LSI.margin
  place.blocks.filter(b => b[1] == 0).forEach(b => {
    for (let y = site.ys[(b[2] + m) * lsiWide() + b[0] + m]; y < site.base; y++) out.push([site.x0 + b[0], y, site.z0 + b[2], lsiRock(y)])
  })
  place.blocks.forEach(b => out.push([site.x0 + b[0], site.base + b[1], site.z0 + b[2], b[3]]))
  // three wide, down from the cleft towards the north, as far as the ground in the middle asks
  let steps = lsiFront(site.front[1], site.base) || 0
  for (let k = 0; k < steps; k++) for (let i = 0; i < 3; i++) {
    let y = site.base - k, x = site.x0 + 3 + i, z = site.z0 - m - 1 - k
    if (site.front[i][k] > y) continue   // the ground is already higher on this side
    for (let h = site.front[i][k]; h < y; h++) out.push([x, h, z, lsiRock(h)])
    out.push([x, y, z, 'create:polished_cut_tuff_stairs[facing=south,half=bottom,shape=straight,waterlogged=false]'])
  }
  return out
}
