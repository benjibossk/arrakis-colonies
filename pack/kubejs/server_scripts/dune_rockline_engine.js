// priority: 1
// The rock line, rules only: a real Create train between two rock shelves, an order counted good by good, a raid with an end.
// Nothing here reads the world (dune_rockline.js does), so tools/test_rockline.js runs it alone.
const RL = {
  station: 'create:track_station',
  quota: 2560,       // of one good for an order: forty stacks, more than a person can carry
  reach: 8,          // blocks to the station block
  far: 160,          // blocks between the two stations, at least
  step: 16,          // blocks between two looks at the ground on the way
  sand: 0.33,        // part of the way that must be open sand
  hands: 4,          // players of one line
  trains: 4,         // trains of one line whose cargo is followed
  look: 2,           // seconds between two looks at the trains
  near: 64,          // blocks around the station of arrival where a defender counts
  ring: 14,          // blocks from the station to the raiders
  raiders: 2,        // and one more for each defender, to raidersMax
  raidersMax: 6,
  raidTime: 180,     // seconds a raid can last
  away: 15,          // seconds without a defender before the raid is lost
  loss: 0.25         // part of the cargo a lost raid costs, never more
}
// one after the other, an order each
const RL_GOODS = ['minecraft:cobblestone', 'minecraft:red_sand', 'minecraft:gravel', 'minecraft:andesite']
// given once each to a hand of the line: orders filled, the gift
const RL_STEPS = [
  { orders: 3, gift: { 'create:railway_casing': 2 }, rep: 2 },
  { orders: 7, gift: { 'create:electron_tube': 8 }, rep: 3 },
  { orders: 14, gift: { 'create:precision_mechanism': 2 }, rep: 4 }
]

const rlState = raw => Object.assign({ open: false, next: 1, lines: [], who: {} }, raw || {})
const rlHand = (st, uid) => (st.who[uid] = Object.assign({ orders: 0, day: -1, steps: 0, stood: false }, st.who[uid] || {}))
const rlLineOf = (st, uid) => st.lines.find(l => l.hands.indexOf(uid) >= 0) || null
const rlDayOf = time => Math.floor(time / 24000)
const rlUsed = (st, id, but) => st.lines.some(l => l !== but && (l.from.id == id || (l.to && l.to.id == id)))

// The station of departure. A second player who names the same one joins the line; a line of one's own moves.
function rlStart(st, uid, at) {
  let old = rlLineOf(st, uid), same = st.lines.find(l => l.from.id == at.id)
  if (same && same === old) return ''
  if (old && old.held) return 'held'
  if (same && same.hands.length >= RL.hands) return 'full'
  if (!same && rlUsed(st, at.id, old && old.hands.length == 1 ? old : null)) return 'used'
  if (!same && old && old.hands.length == 1) {   // what was sent and the day stay counted
    old.from = at
    old.to = null
    old.loads = {}
    return ''
  }
  if (old) old.hands = old.hands.filter(u => u != uid)
  if (same) same.hands.push(uid)
  else st.lines.push({ num: st.next++, from: at, to: null, hands: [uid], sent: 0, done: 0, last: -1, runs: 0, raid: -1, held: 0, loads: {} })
  st.lines = st.lines.filter(l => l.hands.length)
  return ''
}
// The station of arrival. sandAt(x, z): is this open sand?
function rlEnd(st, uid, at, sandAt) {
  let line = rlLineOf(st, uid)
  if (!line) return 'line'
  if (line.to && line.to.id == at.id) return ''
  if (line.held) return 'held'
  if (line.from.id == at.id || rlUsed(st, at.id, line)) return 'used'
  let why = rlWay(line.from, at, sandAt)
  if (why) return why
  line.to = at
  line.loads = {}
  return ''
}
function rlWay(a, b, sandAt) {
  let far = Math.hypot(b.x - a.x, b.z - a.z), n = Math.min(64, Math.floor(far / RL.step)), sand = 0
  if (a.dim != b.dim) return 'world'
  if (far < RL.far) return 'short'
  if (sandAt(a.x, a.z) || sandAt(b.x, b.z)) return 'rock'
  for (let i = 1; i < n; i++) if (sandAt(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n)) sand++
  return sand < (n - 1) * RL.sand ? 'sand' : ''
}

// The order of the day: { id, left }. null when the line has already filled one in this game day.
const rlWant = (line, day) => line.last == day ? null : { id: RL_GOODS[line.done % RL_GOODS.length], left: RL.quota - line.sent - line.held }
// a train stands at the departure with n of the good: this is what it may deliver, and nothing taken on the way
function rlLoad(line, train, id, n) {
  let old = line.loads[train]
  if (old && old.id == id && old.n == n) return false
  if (!n) { delete line.loads[train]; return !!old }
  if (!old && Object.keys(line.loads).length >= RL.trains) return false
  line.loads[train] = { id: id, n: n }
  return true
}
// what may be taken from this train at the arrival
function rlTake(line, train, want, inCargo) {
  let load = line.loads[train]
  if (!want || line.held || !load || load.id != want.id) return 0
  return Math.max(0, Math.min(load.n, inCargo, want.left))
}
function rlTaken(line, train, n) {
  line.loads[train].n -= n
  if (line.loads[train].n <= 0) delete line.loads[train]
  line.runs++
}
// a raid: with a hand of the line there, on every second delivery, once in a game day
function rlRaided(line, day, defended) { return defended && line.runs % 2 == 0 && line.raid != day }
const rlRaiders = players => Math.min(RL.raidersMax, RL.raiders + players)
function rlStep(run, now, left, present) {
  if (run.gone >= RL.away || now - run.from > RL.raidTime) return 'lost'
  return left == 0 && present > 0 ? 'won' : 'wait'
}
const rlLoss = n => Math.floor(n * RL.loss)
// the goods reach the store: true when the order is filled
function rlCount(st, line, n, day) {
  line.sent += n
  if (line.sent < RL.quota) return false
  line.sent = 0
  line.done++
  line.last = day
  line.hands.forEach(uid => {
    let hand = rlHand(st, uid)
    if (hand.day == day) return   // a player who changes line has one order a day all the same
    hand.day = day
    hand.orders++
  })
  return true
}
function rlDue(st, uid) {
  let hand = rlHand(st, uid), out = []
  while (hand.steps < RL_STEPS.length && hand.orders >= RL_STEPS[hand.steps].orders) out.push(RL_STEPS[hand.steps++])
  return out
}
