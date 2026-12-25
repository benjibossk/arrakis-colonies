// The town council: the rules, without any call to the game (tested by tools/test_council.js).
const COUNCIL_START = 50, COUNCIL_HOUSE_AT = 60, COUNCIL_CRISIS = 25, COUNCIL_LAW_CAP = 4, COUNCIL_REPEAL = 10
const COUNCIL_CITIZENS = 4, COUNCIL_SEE_MIN = 3, COUNCIL_CHOOSE_MIN = 3

// a value read on the line 1, 2, 4, 8 players
function councilLine(n, at) {
  const pts = [[1, at[0]], [2, at[1]], [4, at[2]], [8, at[3]]]
  const x = Math.max(1, Math.min(8, n))
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0])
  }
  return at[3]
}
const councilGoods = (base, n) => Math.max(1, Math.round(base * (0.4 + 0.6 * Math.max(1, Math.min(8, n)))))
const councilMen = (base, n) => Math.min(24, Math.round(base * councilLine(n, [1, 1.5, 2.5, 3.5])))
const councilCaptain = n => Math.round(councilLine(n, [300, 450, 750, 900]))

const councilFresh = () => {
  const g = {}
  COUNCIL_GAUGES.forEach(k => { g[k] = COUNCIL_START })
  return { g: g, laws: [], done: {}, opened: [], cur: null }
}

// facts: {citizens, dim, buildings: [{type, level, at:'x,y,z'}]}
const councilOf = (facts, types) => facts.buildings.filter(b => types.indexOf(b.type) >= 0 && b.level >= 1)
const councilTop = (facts, type) => councilOf(facts, [type]).reduce((m, b) => Math.max(m, b.level), 0)

// why the colony cannot hear this matter at all, or null
function councilMissing(facts, id) {
  if (facts.citizens < COUNCIL_CITIZENS) return { key: 'citizens', arg: COUNCIL_CITIZENS }
  if (councilTop(facts, 'townhall') < 1) return { key: 'building', arg: 'townhall' }
  const see = COUNCIL_MATTERS[id].see
  if (!councilOf(facts, see).length) return { key: 'building', arg: see[0] }
  return null
}
// the next matter of this era cycle: {id} or {why}
function councilNext(col, facts, cycle) {
  let why = null
  const left = Object.keys(COUNCIL_MATTERS).filter(id => !col.done[id] || col.done[id].cycle !== cycle)
  if (!left.length) return { why: { key: 'all_done' } }
  for (let i = 0; i < left.length; i++) {
    let m = councilMissing(facts, left[i])
    if (!m) return { id: left[i] }
    if (!why) why = m
  }
  return { why: why }
}

// an upgrade the colony's builder can still do
const councilUpgradable = (facts, types) => councilOf(facts, types)
  .filter(b => b.level < 5 && (b.type === 'builder' || councilTop(facts, 'builder') > b.level))

// why this answer is closed to this colony, or null
function councilClosed(col, facts, a) {
  const law = (a.closedBy || []).filter(l => col.laws.indexOf(l) >= 0)[0]
  if (law) return { key: 'law', arg: law }
  if (a.law && col.laws.indexOf(a.law) < 0 && col.laws.length >= COUNCIL_LAW_CAP) return { key: 'laws_full' }
  if (a.dim && facts.dim !== a.dim) return { key: 'dimension' }
  if (a.needs && councilOf(facts, a.needs.building).length < (a.needs.count || 1)) return { key: 'building', arg: a.needs.building[0] }
  if (a.work && a.work.type === 'level' && !councilUpgradable(facts, a.work.types).length) return { key: 'level', arg: a.work.types[0] }
  return null
}

function councilBegin(col, id, n, cycle, names) {
  const m = COUNCIL_MATTERS[id]
  col.cur = { id: id, n: n, cycle: cycle, card: m.first, phase: m.cards[m.first].see ? 'see' : 'choose', votes: {}, answer: null, work: null,
    path: [], names: names, log: [], sec: 0, players: {},
    was: { g: Object.assign({}, col.g), laws: col.laws.slice(), opened: col.opened.slice() } }
  return col.cur
}
// a matter set aside changes nothing: gauges, laws and houses go back to what they were before it was heard
function councilDrop(col) {
  const was = col.cur.was
  if (was) { col.g = was.g; col.laws = was.laws; col.opened = was.opened }
  col.cur = null
}
const councilCard = cur => COUNCIL_MATTERS[cur.id].cards[cur.card]
const councilAnswer = cur => cur.answer ? councilCard(cur).answers[cur.answer] : null

// the work asked by an answer, frozen with the number of players at the start of the matter
function councilWork(facts, a, n) {
  const w = a.work
  if (!w) return null
  if (w.type === 'blocks') return { type: 'blocks', list: w.list.map(x => ({ id: x[0], n: x[2] ? councilGoods(x[1], n) : x[1], at: [] })) }
  if (w.type === 'give') return { type: 'give', item: w.item, n: councilGoods(w.n, n), have: 0 }
  if (w.type === 'level') {
    let from = {}
    councilOf(facts, w.types).forEach(b => { from[b.at] = b.level })
    return { type: 'level', types: w.types, from: from }
  }
  if (w.type === 'visit') return { type: 'visit', building: w.building, n: Math.min(w.n, councilOf(facts, [w.building]).length), seen: [] }
  return { type: 'fight', men: councilMen(w.men, n), hp: councilCaptain(n), dead: 0, spawned: 0, at: null }
}

// Managers vote. More than half of those online decides; once all of them voted, the most voted, the owner breaking a tie.
function councilDecide(votes, online, owner, order) {
  const count = {}
  let voted = 0
  online.forEach(id => { if (votes[id]) { count[votes[id]] = (count[votes[id]] || 0) + 1; voted++ } })
  const half = order.filter(a => (count[a] || 0) > online.length / 2)[0]
  if (half) return half
  if (!voted || voted < online.length) return null
  const best = order.reduce((m, a) => Math.max(m, count[a] || 0), 0)
  const tied = order.filter(a => count[a] === best)
  return tied.indexOf(votes[owner]) >= 0 ? votes[owner] : tied[0]
}

// one step of the chronometer is over
function councilLog(cur, kind, min, skipped) {
  cur.log.push({ card: cur.card, kind: kind, answer: cur.answer, sec: cur.sec, min: min, players: cur.players, skipped: skipped || false })
  cur.sec = 0
  cur.players = {}
}

function councilBump(col, gauges) {
  Object.keys(gauges).forEach(k => { col.g[k] = Math.max(0, Math.min(100, col.g[k] + gauges[k])) })
}
// houses that open now, each only once
function councilOpen(col) {
  const fresh = COUNCIL_GAUGES.filter(k => col.g[k] >= COUNCIL_HOUSE_AT && col.opened.indexOf(COUNCIL_HOUSES[k].id) < 0)
  fresh.forEach(k => col.opened.push(COUNCIL_HOUSES[k].id))
  return fresh
}
const councilCrisis = col => COUNCIL_GAUGES.filter(k => col.g[k] < COUNCIL_CRISIS)

// The work of the chosen answer is done (or there is none): its consequences fall, the chain goes on or ends.
function councilApply(col) {
  const cur = col.cur, a = councilAnswer(cur)
  councilBump(col, a.gauges)
  Object.keys(a.helpedBy || {}).forEach(law => { if (col.laws.indexOf(law) >= 0) councilBump(col, a.helpedBy[law]) })
  if (a.law && col.laws.indexOf(a.law) < 0) col.laws.push(a.law)
  cur.path.push([cur.card, cur.answer])
  const out = { card: cur.card, answer: cur.answer, gauges: a.gauges, law: a.law || null, reps: a.reps || {}, opened: councilOpen(col), ended: !a.next }
  if (a.next) {
    cur.card = a.next
    cur.phase = councilCard(cur).see ? 'see' : 'choose'
    cur.answer = null
    cur.work = null
    cur.votes = {}
  } else {
    col.done[cur.id] = { cycle: cur.cycle, path: cur.path, names: cur.names }
    col.cur = null
  }
  return out
}

function councilTake(col, facts, id) {
  const cur = col.cur
  if (!cur || cur.phase !== 'choose') return { key: 'not_now' }
  const a = councilCard(cur).answers[id]
  if (!a) return { key: 'not_now' }
  const why = councilClosed(col, facts, a)
  if (why) return why
  councilLog(cur, 'choose', COUNCIL_CHOOSE_MIN)
  cur.answer = id
  cur.votes = {}
  cur.work = councilWork(facts, a, cur.n)
  cur.phase = 'work'
  return null
}
// back to the choice: what was built stays, nothing has been paid for yet
function councilReconsider(col) {
  const cur = col.cur
  if (!cur || cur.phase !== 'work') return false
  cur.phase = 'choose'
  cur.answer = null
  cur.work = null
  cur.votes = {}
  return true
}
// changing a law has a price on its gauge
function councilRepeal(col, law) {
  const i = col.laws.indexOf(law)
  if (i < 0) return false
  col.laws.splice(i, 1)
  const g = {}
  g[COUNCIL_LAWS[law]] = -COUNCIL_REPEAL
  councilBump(col, g)
  return true
}
