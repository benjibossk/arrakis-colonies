// CHOAM tenders, rules only (game side: dune_tender.js, test: tools/test_tender.js). docs/MORE_CONTENT.md, addition 1.
// A tender is one product card and two constraint cards. One more tender is one more record below, with its texts.

// n: goods for one player. raw: what the inspector counts, with the goods one unit gives. machine: must be turning.
const TENDER_PRODUCTS = {
  iron_plate: { item: 'create:iron_sheet', n: 48, raw: { 'minecraft:iron_ingot': 1, 'minecraft:iron_block': 9 }, machine: 'create:mechanical_press' },
  copper_plate: { item: 'create:copper_sheet', n: 48, raw: { 'minecraft:copper_ingot': 1, 'minecraft:copper_block': 9 }, machine: 'create:mechanical_press' }
}
// side: longest side of the plot. forbid: blocks refused in the plot. shaft: one source of rotation.
const TENDER_CARDS = {
  small_plot: { side: 12 },
  no_water: { forbid: ['minecraft:water'], waterlogged: true },
  no_fire: { forbid: ['minecraft:furnace', 'minecraft:blast_furnace', 'minecraft:smoker', 'minecraft:campfire', 'minecraft:soul_campfire',
    'minecraft:fire', 'minecraft:soul_fire', 'minecraft:lava', 'create:blaze_burner', 'create:lit_blaze_burner', 'create:steam_engine'] },
  one_shaft: { shaft: 1 }
}
const TENDER_PER_OFFER = 2   // constraint cards on a tender
// the fault of the proof run: seconds it lasts. stop: the fullest store of raw goods is sealed by the inspector
const TENDER_FAULTS = { input_stop: { kind: 'stop', seconds: 40 } }
const TENDER_RUN = { seconds: 180, faultFrom: 60, faultTo: 90, recover: 4, slack: 4 }
const TENDER_PLOT = { side: 32, high: 24 }
// estimated minutes of each step for a quick group of four, compared with /dune_mission times
const TENDER_STEPS = [['design', 20], ['build', 25], ['proof', 10]]
const TENDER_FEE = 40, TENDER_FREE_TRIES = 1, TENDER_HISTORY = 12
// an item moving block on the sealed ring would bring goods from outside
const TENDER_MOVERS = /(belt|chute|funnel|tunnel|mechanical_arm|ejector|conveyor|frogport|package|hopper|dropper|dispenser)/

const tenderKey = (product, cards) => product + '+' + cards.slice().sort().join('+')
function tenderPairs() {
  let ids = Object.keys(TENDER_CARDS), sets = []
  let pick = (from, got) => {
    if (got.length == TENDER_PER_OFFER) { sets.push(got); return }
    for (let i = from; i < ids.length; i++) pick(i + 1, got.concat([ids[i]]))
  }
  pick(0, [])
  let out = []
  Object.keys(TENDER_PRODUCTS).forEach(p => sets.forEach(c => out.push({ key: tenderKey(p, c), product: p, cards: c })))
  return out
}
// done: keys already won in this era. avoid: the one just dropped. null when the cards are used up.
function tenderDraw(done, avoid, rand) {
  let free = tenderPairs().filter(t => done.indexOf(t.key) < 0)
  let other = free.filter(t => t.key != avoid)
  if (other.length) free = other
  return free.length ? free[Math.floor(rand * free.length) % free.length] : null
}
const tenderPlayers = n => Math.max(1, Math.min(8, Math.floor(n)))
const tenderTarget = (product, n) => Math.round(TENDER_PRODUCTS[product].n * (0.4 + 0.6 * tenderPlayers(n)))
const tenderPay = target => 150 + 2 * target
const tenderFee = tries => tries > TENDER_FREE_TRIES ? TENDER_FEE : 0

// The box two corner posts mark: { box } or { why, args }
function tenderPlot(a, b, cards) {
  if (a.dim != b.dim) return { why: 'dim', args: [] }
  let box = { dim: a.dim, x1: Math.min(a.x, b.x), z1: Math.min(a.z, b.z), x2: Math.max(a.x, b.x), z2: Math.max(a.z, b.z), y1: Math.min(a.y, b.y) - 1 }
  box.y2 = box.y1 + TENDER_PLOT.high - 1
  let side = cards.reduce((m, c) => Math.min(m, TENDER_CARDS[c].side || m), TENDER_PLOT.side)
  let wx = box.x2 - box.x1 + 1, wz = box.z2 - box.z1 + 1
  if (Math.max(a.y, b.y) > box.y2 || wx > side || wz > side) return { why: 'size', args: [wx, wz, side] }
  return { box: box }
}
const tenderInside = (box, dim, x, y, z) => dim == box.dim && x >= box.x1 && x <= box.x2 && y >= box.y1 && y <= box.y2 && z >= box.z1 && z <= box.z2
const tenderAt = c => c.x + ' ' + c.y + ' ' + c.z

// How many of the raw goods of a product these contents are worth
const tenderRaw = (product, items) => Object.keys(TENDER_PRODUCTS[product].raw)
  .reduce((sum, id) => sum + (items[id] || 0) * TENDER_PRODUCTS[product].raw[id], 0)

// What the inspector sees: found = { stores: [{x,y,z,id,items,shell}], turning: [{x,y,z,id,speed,net,sources:[inside plot?]}],
// hits: [{x,y,z,id,water}], crate: store or null, loose: items on the ground }
function tenderShaft(cards, turning) {
  let live = turning.filter(k => k.speed != 0)
  let outside = live.find(k => k.sources.indexOf(false) >= 0)
  if (outside) return { why: 'outside_power', args: [tenderAt(outside)] }
  if (!cards.some(c => TENDER_CARDS[c].shaft)) return null
  let nets = {}
  live.forEach(k => { nets[k.net] = k.sources.length })
  let count = Object.keys(nets).reduce((sum, n) => sum + nets[n], 0)
  return count > 1 ? { why: 'shaft', args: [count] } : null
}
// The check before the run: the first fault found, or null
function tenderSeal(tender, found) {
  let P = TENDER_PRODUCTS[tender.product]
  for (let i = 0; i < tender.cards.length; i++) {
    let c = TENDER_CARDS[tender.cards[i]]
    let bad = found.hits.find(h => (c.forbid && c.forbid.indexOf(h.id) >= 0) || (c.waterlogged && h.water))
    if (bad) return { why: 'card_' + tender.cards[i], args: [tenderAt(bad)] }
  }
  let open = found.stores.find(x => x.shell)
  if (open) return { why: 'seal', args: [tenderAt(open)] }
  if (!found.crate) return { why: 'crate', args: [] }
  // a crate that feeds the line could not be told from one that only receives, nor be sealed by the fault
  if (tenderRaw(tender.product, found.crate.items) > 0) return { why: 'crate_raw', args: [tenderAt(found.crate)] }
  let full = found.stores.find(x => (x.items[P.item] || 0) > 0)
  if (full) return { why: 'stock', args: [tenderAt(full)] }
  if ((found.loose[P.item] || 0) > 0) return { why: 'loose', args: [] }
  if (!found.turning.some(k => k.id == P.machine && k.speed != 0)) return { why: 'machine', args: [] }
  let shaft = tenderShaft(tender.cards, found.turning)
  if (shaft) return shaft
  let raw = found.stores.reduce((sum, x) => sum + tenderRaw(tender.product, x.items), 0)
  if (raw < tender.target) return { why: 'raw', args: [raw, tender.target] }
  return null
}
// The check after the run. made: goods in the crate; used: raw goods gone from the plot; back: goods in the crate
// when the sealed store was given back
// cut: the goods still to be worked that the sealed store held. A line that had already finished has nothing to start again.
function tenderVerdict(tender, made, used, back, cut) {
  if (made < tender.target) return { why: 'short', args: [made, tender.target] }
  if (made > used + TENDER_RUN.slack) return { why: 'source', args: [made, used] }
  if (made - back < Math.min(TENDER_RUN.recover, Math.floor(cut))) return { why: 'recover', args: [] }
  return null
}
const tenderFaultAt = rand => TENDER_RUN.faultFrom + Math.floor(rand * (TENDER_RUN.faultTo - TENDER_RUN.faultFrom))

// ---------- the clock ----------
function tenderStart(pair, players) {
  let n = tenderPlayers(players)
  return { key: pair.key, product: pair.product, cards: pair.cards, n: n, target: tenderTarget(pair.product, n),
    stage: 'offer', tries: 0, sec: 0, players: {}, log: [], a: null, b: null, crate: null }
}
// real seconds of the current step, while somebody of the team is there
function tenderClock(t, sec, names) {
  if (t.stage == 'offer' || !names.length) return
  t.sec += sec
  names.forEach(name => { t.players[name] = (t.players[name] || 0) + sec })
}
// closes the step under way and opens the next one; a step never comes back
function tenderStage(t, stage) {
  let order = TENDER_STEPS.map(x => x[0])
  if (order.indexOf(stage) <= order.indexOf(t.stage) && stage != 'done') return
  let now = TENDER_STEPS.find(x => x[0] == t.stage)
  if (now) t.log.push({ step: now[0], sec: Math.round(t.sec), min: now[1], players: t.players })
  t.stage = stage
  t.sec = 0
  t.players = {}
}
