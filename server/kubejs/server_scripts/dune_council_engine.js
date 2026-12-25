// The town council: the rules, without any call to the game (tested by tools/test_council.js).
const COUNCIL_START = 50, COUNCIL_HOUSE_AT = 60, COUNCIL_CRISIS = 25, COUNCIL_LAW_CAP = 4, COUNCIL_REPEAL = 10
const COUNCIL_REP_CAP = 20 // most a team can gain with one house from the council in one age; losses are never capped
const COUNCIL_ACCUSE = 6, COUNCIL_LEG = 70, COUNCIL_LEGS = 3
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
  return { g: g, laws: [], done: {}, opened: [], open: {}, cur: null }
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
// age: the number of the era. A matter an answer opened waits until another one was settled, or until nothing else is left.
const councilSettled = (col, cycle) => Object.keys(col.done).filter(id => col.done[id].cycle === cycle).length
function councilNext(col, facts, cycle, age) {
  let why = null
  const open = col.open || {}, settled = councilSettled(col, cycle)
  const all = Object.keys(COUNCIL_MATTERS).filter(id => (!col.done[id] || col.done[id].cycle !== cycle) &&
    (COUNCIL_MATTERS[id].era || 1) <= (age || 1) && (!COUNCIL_MATTERS[id].only || (open[id] && open[id].cycle === cycle)))
  const ripe = all.filter(id => open[id] && open[id].cycle === cycle && settled > open[id].at)
  const fresh = all.filter(id => COUNCIL_MATTERS[id].only && ripe.indexOf(id) < 0)
  const left = ripe.concat(all.filter(id => ripe.indexOf(id) < 0 && fresh.indexOf(id) < 0), fresh)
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
  // a block that must stand near a building the colony does not have could never be placed
  const bare = a.work && a.work.type === 'blocks' ? a.work.list.filter(x => x[3] && x[3].near && !councilOf(facts, x[3].near).length)[0] : null
  if (bare) return { key: 'building', arg: bare[3].near[0] }
  if (a.work && a.work.type === 'level' && !councilUpgradable(facts, a.work.types).length) return { key: 'level', arg: a.work.types[0] }
  return null
}

function councilBegin(col, id, n, cycle, names) {
  const m = COUNCIL_MATTERS[id]
  col.cur = { id: id, n: n, cycle: cycle, card: m.first, phase: m.cards[m.first].see ? 'see' : 'choose', votes: {}, answer: null, work: null,
    path: [], names: names, log: [], sec: 0, players: {},
    was: { g: Object.assign({}, col.g), laws: col.laws.slice(), opened: col.opened.slice(), open: Object.assign({}, col.open || {}) } }
  return col.cur
}
// a matter set aside changes nothing: gauges, laws and houses go back to what they were before it was heard
function councilDrop(col) {
  const was = col.cur.was
  if (was) { col.g = was.g; col.laws = was.laws; col.opened = was.opened; col.open = was.open || {} }
  col.cur = null
}
const councilCard = cur => COUNCIL_MATTERS[cur.id].cards[cur.card]
const councilAnswer = cur => cur.answer ? councilCard(cur).answers[cur.answer] : null

// the work asked by an answer, frozen with the number of players at the start of the matter
function councilWork(facts, a, n) {
  const w = a.work
  if (!w) return null
  if (w.type === 'blocks') return { type: 'blocks', list: w.list.map(x => ({ id: x[0], n: x[2] ? councilGoods(x[1], n) : x[1], at: [], rule: x[3] || null })) }
  if (w.type === 'give') return { type: 'give', item: w.item, n: councilGoods(w.n, n), have: 0 }
  if (w.type === 'level') {
    let from = {}
    councilOf(facts, w.types).forEach(b => { from[b.at] = b.level })
    return { type: 'level', types: w.types, from: from }
  }
  if (w.type === 'visit') return { type: 'visit', building: w.building, n: Math.min(w.n, councilOf(facts, [w.building]).length), seen: [] }
  if (w.type === 'trail') return { type: 'trail', mark: w.mark, step: 0, legs: null } // drawn by councilTrail
  if (w.type === 'inquiry') return { type: 'inquiry', list: null, liar: -1, heard: [], cleared: [] } // drawn by councilInquiry
  return { type: 'fight', men: councilMen(w.men, n), hp: councilCaptain(n), dead: 0, spawned: 0, at: null, foe: w.foe || 'paymaster', flee: w.flee || false, moved: false }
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
  if (a.open) {
    if (!col.open) col.open = {}
    col.open[a.open] = { cycle: cur.cycle, at: councilSettled(col, cur.cycle) + 1 }
  }
  const out = { card: cur.card, answer: cur.answer, gauges: a.gauges, law: a.law || null, reps: a.reps || {}, opened: councilOpen(col), ended: !a.next }
  if (a.next) {
    cur.card = a.next
    cur.phase = councilCard(cur).see ? 'see' : 'choose'
    cur.answer = null
    cur.work = null
    cur.votes = {}
  } else {
    if (col.open) delete col.open[cur.id]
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

// ---------- where the texts are ----------
const councilMatterKey = id => (COUNCIL_FIRST_MATTERS.indexOf(id) >= 0 ? 'council.m.' : 'tr_m.') + id
const councilWordKey = (kind, id) => (COUNCIL_FIRST_WORDS[kind].indexOf(id) >= 0 ? 'council.' : 'tr_') + kind + '.' + id

// ---------- blocks asked at a certain place ----------
// why a block placed there does not count, or null. at: [x, y, z]; x: a line of the work
function councilUnfit(facts, x, at) {
  const rule = x.rule
  if (!rule) return null
  if (rule.near && !councilOf(facts, rule.near).some(b => Math.hypot(b.x - at[0], b.z - at[2]) <= rule.r)) return 'near'
  if (rule.apart && x.at.some(a => Math.hypot(a[0] - at[0], a[2] - at[2]) < rule.apart)) return 'apart'
  const hall = councilOf(facts, ['townhall'])[0]
  if (rule.high && hall && at[1] < hall.y + rule.high) return 'high'
  return null
}

// ---------- a trail ----------
// Three legs that lead away from the town. At the start of each, two tracks part: the steps the card speaks of are the
// true ones, the others stop in the sand. rand: a function like Math.random. radius: the furthest building.
function councilTrail(rand, x0, z0, radius) {
  let angle = rand() * Math.PI * 2, x = x0 + Math.cos(angle) * radius, z = z0 + Math.sin(angle) * radius
  const legs = []
  for (let i = 0; i < COUNCIL_LEGS; i++) {
    // both tracks go outwards, 40 to 70 degrees on either side
    let side = rand() < 0.5 ? 1 : -1, open = (40 + rand() * 30) * Math.PI / 180
    let good = [Math.round(x + Math.cos(angle + side * open) * COUNCIL_LEG), Math.round(z + Math.sin(angle + side * open) * COUNCIL_LEG)]
    let bad = [Math.round(x + Math.cos(angle - side * open) * COUNCIL_LEG), Math.round(z + Math.sin(angle - side * open) * COUNCIL_LEG)]
    legs.push({ x: Math.round(x), z: Math.round(z), good: good, bad: bad, seen: false, wrong: false })
    x = good[0]
    z = good[1]
    angle = Math.atan2(z - z0, x - x0)
  }
  return legs
}
// where a point lies from another one, as in the keys dune.dir.*: 0 east, 1 south-east ... 7 north-east
const councilBearing = (x0, z0, x, z) => (Math.round(Math.atan2(z - z0, x - x0) / (Math.PI / 4)) + 8) % 8

// ---------- an inquiry ----------
// Four people speak of who did it; only the guilty one lies. {say: 'not'|'or', a, b}
const councilTrue = (st, who) => st.say === 'not' ? st.a !== who : st.a === who || st.b === who
// who can be guilty: exactly their own statement is false
const councilGuilty = list => list.map((x, i) => i).filter(who => list.every((st, i) => councilTrue(st, who) === (i !== who)))
function councilInquiry(rand) {
  for (let turn = 0; turn < 200; turn++) {
    let list = [0, 1, 2, 3].map(i => {
      let others = [0, 1, 2, 3].filter(k => k !== i), a = others.splice(Math.floor(rand() * 3), 1)[0]
      return rand() < 0.5 ? { say: 'not', a: a, b: -1 } : { say: 'or', a: a, b: others[Math.floor(rand() * 2)] }
    })
    let guilty = councilGuilty(list)
    if (guilty.length === 1) return { list: list, liar: guilty[0] }
  }
  // never seen in the test; one that is known to work
  return { list: [{ say: 'or', a: 1, b: 3 }, { say: 'or', a: 0, b: 3 }, { say: 'not', a: 0, b: -1 }, { say: 'not', a: 2, b: -1 }], liar: 1 }
}
// {done} | {wrong} | {why}
function councilAccuse(col, who) {
  const w = col.cur && col.cur.work
  if (!w || w.type !== 'inquiry' || !w.list || who < 0 || who > 3) return { why: 'not_now' }
  if (w.heard.length < 4) return { why: 'hear_all' }
  if (w.cleared.indexOf(who) >= 0) return { why: 'cleared' }
  if (who === w.liar) { w.done = true; return { done: true } }
  w.cleared.push(who)
  councilBump(col, { order: -COUNCIL_ACCUSE })
  return { wrong: true }
}

// ---------- what a team gains with the houses ----------
// used: {house: gained so far in this age}, brought up to date. Returns what is really given.
function councilRepShare(used, reps) {
  const out = {}
  Object.keys(reps).forEach(h => {
    let n = reps[h] > 0 ? Math.max(0, Math.min(reps[h], COUNCIL_REP_CAP - (used[h] || 0))) : reps[h]
    if (n > 0) used[h] = (used[h] || 0) + n
    if (n) out[h] = n
  })
  return out
}
