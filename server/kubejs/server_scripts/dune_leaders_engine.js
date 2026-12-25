// The leaders of the Houses: rules only, no game call (tested by tools/test_leaders.js).
// docs/LIVING_STORY.md, section 5. The game side is in dune_leaders.js; the state is st.lead inside the war state.
// A leader is a script: a temper, a memory, a choice weighed by it and drawn from the dice of the day (st.seed).
// Nothing here moves a block or takes anything from a player: a plan only changes figures of the war.
// Loaded before dune_war_engine.js by KubeJS: no war constant may be read outside a function.

// temper: the middle of each trait, drawn 0.15 around it; taste: how much a leader likes each kind of plan;
// hates: a House they never forgive; jealous: they go after whoever is closest to its aim.
// Speakers: Gurney Halleck, the Baron, Shaddam IV, Stilgar, Staban Tuek, Mohiam.
const LEAD_HOUSES = {
  atreides:      { temper: { bold: 0.55, greedy: 0.2, loyal: 0.85, patient: 0.6 }, hates: 'harkonnen', taste: { factory: 1, embargo: 0.4, truce: 0.85, expedition: 1, betrayal: 0, marriage: 0.8, assassination: 0 } },
  harkonnen:     { temper: { bold: 0.65, greedy: 0.8, loyal: 0.1, patient: 0.6 }, hates: 'atreides', taste: { factory: 0.6, embargo: 1.7, truce: 0.9, expedition: 0.4, betrayal: 3, marriage: 0.6, assassination: 1.6 } },
  corrino:       { temper: { bold: 0.45, greedy: 0.55, loyal: 0.25, patient: 0.8 }, jealous: true, taste: { factory: 0.8, embargo: 1.5, truce: 1.2, expedition: 0.6, betrayal: 1.2, marriage: 1.2, assassination: 1.1 } },
  fremen:        { temper: { bold: 0.7, greedy: 0.15, loyal: 0.9, patient: 0.85 }, hates: 'harkonnen', taste: { factory: 0.5, embargo: 0.3, truce: 0.65, expedition: 1.7, betrayal: 0, marriage: 0.5, assassination: 0 } },
  smugglers:     { temper: { bold: 0.4, greedy: 0.85, loyal: 0.4, patient: 0.5 }, taste: { factory: 2.2, embargo: 0.4, truce: 0.6, expedition: 1.4, betrayal: 0.8, marriage: 0.5, assassination: 0.7 } },
  bene_gesserit: { temper: { bold: 0.15, greedy: 0.3, loyal: 0.5, patient: 0.95 }, taste: { factory: 0.5, embargo: 1.2, truce: 1.4, expedition: 1.3, betrayal: 0, marriage: 1.5, assassination: 0 } }
}
// cost: taken from the purse; rest: war days before the same kind of plan comes back on the server
const LEAD_PLANS = {
  offensive:  { cost: 0, rest: 0 },
  factory:    { cost: 20, rest: 3 },
  embargo:    { cost: 15, rest: 10 },
  truce:      { cost: 6, rest: 3 },
  expedition: { cost: 10, rest: 5 },
  betrayal:   { cost: 15, rest: 8 },
  marriage:   { cost: 16, rest: 30 }, // and one an era (st.leadEra)
  assassination: { cost: 15, rest: 15 }
}
// item, how many, solari for one: always under what the piece costs at a caravan (tools/balance_model.py)
const LEAD_GOODS = [['create:iron_sheet', 128, 1.25], ['create:copper_sheet', 128, 0.6], ['create:brass_ingot', 64, 1.8]]
// what players of a House do, and what the leader who suffers or enjoys it remembers
const LEAD_DEEDS = { strike: -5, leak: 10, kanly: -25, delivered: 20, gift: 15, carry: 10, watch: -10, thwart: -10, beaten: -15, sabotage: -15 }
const LEAD_ACTIVE = 2        // plans waiting or running at the same time, the front apart
const LEAD_TRUCES = 2
const LEAD_TRUCE_DAYS = 5, LEAD_CARRY_DAYS = 2
const LEAD_WED_DAYS = 10, LEAD_ESCORT_DAYS = 3, LEAD_HURT_DAYS = 3 // a marriage, with its escort, a leader hurt
const LEAD_SABOTAGE = 24     // solari
const LEAD_ORDER_DAYS = 3, LEAD_EMBARGO_DAYS = 3
const LEAD_DEARER = 1.25
const LEAD_HATE = -30        // mood under which a leader may break a truce
const LEAD_EDGE = 1.25       // first attack after a betrayal
const LEAD_FLOOR = 15, LEAD_CEIL = 95 // no plan pushes a gauge beyond
const LEAD_PURSE = 60
const LEAD_PAPER = 1, LEAD_GIFT = 16, LEAD_INFORMER = 16, LEAD_FIND = 40 // costs and reward of the answers

const leadOn = st => !!st.lead && !st.leadOff
const leadClamp = (v, a, b) => Math.max(a, Math.min(b, v))

function leadNew(seed) {
  const r = warSeeded(seed)
  for (let i = 0; i < 6; i++) r() // the first draws of this generator follow the seed too closely
  const L = { temper: {}, purse: {}, mood: {}, favour: {}, memory: {}, failed: {}, spoke: {}, rest: {},
    plans: [], effects: [], blade: null, go: null, seq: 0, seen: 0, news: [], chronicle: [] }
  WAR_KEYS.forEach(h => {
    let t = {}, base = LEAD_HOUSES[h].temper
    Object.keys(base).forEach(k => { t[k] = Math.round(leadClamp(base[k] - 0.15 + 0.3 * r(), 0, 1) * 100) / 100 })
    L.temper[h] = t
    L.purse[h] = 20
    L.mood[h] = {}
    L.favour[h] = {}
    L.memory[h] = []
    L.failed[h] = {}
    L.spoke[h] = 0
  })
  return L
}

// ---------- truces, prices, memory ----------
const leadPact = x => x.kind == 'truce' || x.kind == 'marriage' // two Houses that do not attack each other
const leadTruce = (st, a, b) => leadOn(st) && st.lead.effects.some(e => leadPact(e) && ((e.a == a && e.b == b) || (e.a == b && e.b == a)))
const leadBound = (L, h) => L.effects.concat(L.plans).some(x => leadPact(x) && (x.a == h || x.b == h))
const leadEmbargo = (st, h) => leadOn(st) && st.lead.effects.some(e => e.kind == 'embargo' && e.target == h)

function leadLog(st, what, h, target, extra) {
  const line = [st.day, what, h, target || '', extra || '']
  st.lead.news.push(line)
  st.lead.chronicle.push(line)
  if (st.lead.chronicle.length > 30) st.lead.chronicle.shift()
}
function leadMood(table, h, k, n) { table[h][k] = leadClamp((table[h][k] || 0) + n, -100, 100) }
// Players of House `by` did something to the leader of House h
function leadNote(st, what, h, by) {
  if (!leadOn(st) || (h == by && what != 'delivered') || !by) return // a House only remembers its own deliveries
  leadMood(st.lead.favour, h, by, LEAD_DEEDS[what])
  st.lead.memory[h].unshift([what, by, st.day])
  if (st.lead.memory[h].length > 6) st.lead.memory[h].pop()
}
// A gauge moved by a plan stays between 15 and 95
function leadAim(st, h, n) {
  const now = st.aim[h]
  if (n > 0 && now < LEAD_CEIL) warAim(st, h, Math.min(n, LEAD_CEIL - now))
  if (n < 0 && now > LEAD_FLOOR) warAim(st, h, Math.max(n, LEAD_FLOOR - now))
}
// done: the plan went through; otherwise players stopped it
function leadResult(st, h, kind, done) {
  const f = st.lead.failed[h]
  if (done) delete f[kind]
  else f[kind] = { n: f[kind] ? f[kind].n + 1 : 1, day: st.day }
}
// A kind stopped twice in a row weighs half, so the leader changes method; forgotten after ten days
const leadStopped = (st, h, kind) => {
  const f = st.lead.failed[h][kind]
  return !!f && f.n >= 2 && st.day - f.day <= 10
}

// ---------- what temper changes in the war itself (dune_war_engine.js) ----------
const leadNerve = (st, h) => {
  if (!leadOn(st)) return 1
  if (st.lead.blade && st.lead.blade.h == h) return 10
  return 0.8 + 0.4 * st.lead.temper[h].bold
}
// how many times the men of a land a leader wants before an attack
const leadOdds = (st, h) => leadOn(st) ? 1.05 + 0.2 * (st.lead.temper[h].patient - 0.5) : 1.05
// weight of a land in the choice of an attack
function leadTaste(st, h, l) {
  if (!leadOn(st)) return 1
  const owner = st.own[l], blade = st.lead.blade
  let k = 1 + st.lead.temper[h].greedy * WAR_LANDS[l].spice / 30
  k *= 1 - (st.lead.mood[h][owner] || 0) / 250
  if (LEAD_HOUSES[h].hates == owner) k *= 1.15
  if (LEAD_HOUSES[h].jealous) k *= 1 + (st.aim[owner] || 0) / 300
  if (blade && blade.h == h && blade.foe == owner) k *= 10
  return k
}
// Strength of an attack: the first one after a betrayal
function leadEdge(st, h, l) {
  const blade = leadOn(st) ? st.lead.blade : null
  if (!blade || blade.h != h || blade.foe != st.own[l]) return 1
  st.lead.blade = null
  return warLandsOf(st, blade.foe).length > 1 ? LEAD_EDGE : 1 // no plan takes the last land of a House
}

// ---------- the front ----------
// The land a leader wants: rich for the greedy, well walled for the bold, held by those they dislike.
// After two lost offensives, the weakest land instead.
function leadLand(st, h, rnd) {
  const t = st.lead.temper[h], soft = leadStopped(st, h, 'offensive')
  let best = '', score = -1
  Object.keys(WAR_LANDS).forEach(l => {
    if (!frontFair(st, h, l)) return
    let owner = st.own[l], dislike = -((st.lead.mood[h][owner] || 0) + (st.lead.favour[h][owner] || 0)) / 100
    if (LEAD_HOUSES[h].hates == owner) dislike += 0.3
    let n = soft ? 30 / (st.men[l] * WAR_LANDS[l].wall + 1)
      : 1 + WAR_LANDS[l].spice * t.greedy + 3 * (WAR_LANDS[l].wall - 0.9) * t.bold + 2 * Math.max(0, dislike) + st.aim[owner] / (LEAD_HOUSES[h].jealous ? 20 : 40)
    n *= 0.7 + 0.6 * rnd()
    if (n > score) { score = n; best = l }
  })
  return best
}

// ---------- the choice ----------
const leadActive = L => L.effects.length + L.plans.filter(p => p.kind != 'offensive').length
const leadHas = (L, kind, h) => L.plans.concat(L.effects).some(x => x.kind == kind && (!h || x.h == h))
const leadHate = (L, h, k) => leadClamp(-((L.mood[h][k] || 0) + (L.favour[h][k] || 0) / 2) / 100 + (LEAD_HOUSES[h].hates == k ? 0.3 : 0), 0, 1)

// Every plan the leader of h could announce today, each with its score
function leadOptions(st, h) {
  const L = st.lead, t = L.temper[h], out = []
  const add = (kind, score, more) => {
    let p = Object.assign({ kind: kind, h: h }, more)
    p.score = score * LEAD_HOUSES[h].taste[kind] * (leadStopped(st, h, kind) ? 0.5 : 1)
    if (p.score > 0) out.push(p)
  }
  if (leadHas(L, 'hurt', h)) return out // a wounded leader decides nothing
  const ready = kind => L.purse[h] >= LEAD_PLANS[kind].cost && !(st.day < (L.rest[kind] || 0))
  const foes = warFoes(st, h).filter(k => k != 'bene_gesserit')

  if (ready('factory') && (st.frontHouses || []).indexOf(h) >= 0 && !leadHas(L, 'factory', h))
    add('factory', 0.2 + 0.8 * t.greedy + 0.4 * t.patient, {})

  if (ready('embargo') && !leadHas(L, 'embargo')) {
    // the Sisterhood has no foe: she starves the House that is closest to its aim
    let targets = h == 'bene_gesserit' ? WAR_KEYS.filter(k => k != h).sort((a, b) => st.aim[b] - st.aim[a]).slice(0, 2) : foes
    targets.forEach(y => add('embargo', 0.2 + 0.4 * t.greedy + 0.3 * t.patient + 0.6 * leadHate(L, h, y) + (LEAD_HOUSES[h].jealous ? 0.9 : 0.3) * st.aim[y] / 100, { target: y }))
  }

  const quiet = ready('truce'), wed = ready('marriage') && (!st.leadEra || L.wed != st.leadEra)
  if ((quiet || wed) && L.effects.concat(L.plans).filter(leadPact).length < LEAD_TRUCES) {
    let pairs = []
    if (h == 'bene_gesserit') WAR_KEYS.forEach((a, i) => WAR_KEYS.forEach((b, j) => { if (i < j && warFoes(st, a).indexOf(b) >= 0) pairs.push([a, b]) }))
    else foes.forEach(y => pairs.push([h, y]))
    pairs.forEach(pair => {
      let a = pair[0], b = pair[1]
      if (leadBound(L, a) || leadBound(L, b) || (st.anger > 0 && (a == st.ruler || b == st.ruler))) return
      if (frontLive(st) && ((st.front.house == a && st.front.foe == b) || (st.front.house == b && st.front.foe == a))) return
      let weaker = h != 'bene_gesserit' && warLandsOf(st, b).length > warLandsOf(st, h).length ? 0.5 : 0
      // the loyal want peace; the others want a quiet border next to those they hate
      if (quiet) add('truce', 0.3 + 0.5 * t.loyal + 0.3 * t.patient - 0.3 * t.bold + weaker + (1 - t.loyal) * leadHate(L, h, a == h ? b : a), { a: a, b: b })
      // nobody marries into the House they never forgive
      if (wed && LEAD_HOUSES[a].hates != b && LEAD_HOUSES[b].hates != a) add('marriage', 0.3 + 0.4 * t.loyal + 0.5 * t.patient + 0.4 * t.greedy, { a: a, b: b })
    })
  }

  if (ready('expedition') && !leadHas(L, 'expedition')) {
    let sites = st.leadSites || []
    if (sites.length) add('expedition', 0.2 + 0.4 * t.bold + 0.3 * t.patient + 0.2 * t.greedy, { sites: sites })
  }

  if (ready('betrayal') && !leadHas(L, 'betrayal')) L.effects.forEach(e => {
    if (!leadPact(e) || (e.a != h && e.b != h) || e.until <= st.day + 2) return
    let y = e.a == h ? e.b : e.a
    if ((L.mood[h][y] || 0) < LEAD_HATE || LEAD_HOUSES[h].hates == y) add('betrayal', 0.3 + 0.9 * (1 - t.loyal) + 0.5 * t.bold, { target: y })
  })

  if (ready('assassination') && !leadHas(L, 'assassination')) foes.forEach(y => {
    if (!leadHas(L, 'hurt', y)) add('assassination', 0.2 + 0.6 * (1 - t.loyal) + 0.8 * leadHate(L, h, y) + 0.4 * st.aim[y] / 100, { target: y })
  })
  return out
}

// One of the list, more often the heavier one
function leadDraw(list, rnd) {
  let total = list.reduce((s, p) => s + p.score, 0), at = rnd() * total
  for (let i = 0; i < list.length; i++) {
    at -= list[i].score
    if (at <= 0) return list[i]
  }
  return list[list.length - 1]
}

// Writes a chosen plan down and tells it: it happens at the next dawn at the earliest
function leadAnnounce(st, p, rnd) {
  const L = st.lead
  let plan = { id: ++L.seq, kind: p.kind, h: p.h, day: st.day + 1 }, target = p.target || '', extra = ''
  if (p.kind == 'offensive') { plan.land = p.land; target = st.own[p.land]; extra = p.land }
  if (p.kind == 'embargo' || p.kind == 'betrayal') plan.target = p.target
  if (p.kind == 'assassination') {
    plan.target = p.target
    plan.way = rnd() < 0.5 ? 'poison' : 'seeker' // a snooper only finds poison
    plan.day = st.day + 2
    extra = plan.way
  }
  if (p.kind == 'marriage') {
    plan.day = st.day + 2 // time for an escort, a banquet or worse
    L.wed = st.leadEra || 0
  }
  if (leadPact(p)) {
    plan.a = p.a
    plan.b = p.b
    target = p.a == p.h ? p.b : p.a
    extra = p.h == p.a || p.h == p.b ? '' : p.b // a third House speaks for two
  }
  if (p.kind == 'factory') {
    let g = LEAD_GOODS[Math.floor(rnd() * LEAD_GOODS.length)]
    plan.item = g[0]
    plan.need = g[1]
    // the greedy pay less
    plan.unit = Math.round(g[2] * leadClamp(1.25 - 0.5 * L.temper[p.h].greedy, 0.75, 1.25) * 1000) / 1000
  }
  if (p.kind == 'expedition') {
    let site = p.sites[Math.floor(rnd() * p.sites.length)]
    plan.x = site.x
    plan.z = site.z
    plan.day = st.day + 2 // the wreck may be far: two days to be there first
    extra = site.x + ' ' + site.z
  }
  L.purse[p.h] -= LEAD_PLANS[p.kind].cost
  if (p.kind != 'offensive') L.rest[p.kind] = st.day + LEAD_PLANS[p.kind].rest
  L.spoke[p.h] = st.day
  L.plans.push(plan)
  leadLog(st, 'plan.' + p.kind, p.h, target, extra)
  return plan
}

// The end of a day: the front first, then at most one other new plan
function leadPlan(st, rnd) {
  const L = st.lead
  if (!st.frontOff && !frontLive(st) && st.day + 1 >= (st.frontNext || 0) && !leadHas(L, 'offensive')) {
    let h = frontHouse(st), land = h ? leadLand(st, h, rnd) : ''
    if (land) { leadAnnounce(st, { kind: 'offensive', h: h, land: land }, rnd); return }
  }
  if (leadActive(L) >= LEAD_ACTIVE || rnd() < 0.2) return // some days nobody moves
  let offers = []
  WAR_KEYS.forEach(h => {
    let best = leadOptions(st, h).sort((a, b) => b.score - a.score)
    // the three best kinds, not three flavours of the same one
    best = best.filter(p => !!(best.filter(q => q.kind == p.kind)[0] === p)).slice(0, 3)
    if (!best.length) return
    let offer = leadDraw(best, rnd)
    offer.score *= leadClamp((st.day - L.spoke[h]) / 4, 0.25, 2) // the silent ones speak up
    offers.push(offer)
  })
  if (offers.length) leadAnnounce(st, leadDraw(offers, rnd), rnd)
}

// ---------- the plans of the day ----------
const leadTruceUntil = (st, p) => st.day + LEAD_TRUCE_DAYS + (p.carried ? LEAD_CARRY_DAYS : 0)

function leadRun(st, p) {
  const L = st.lead
  if (p.kind == 'offensive') { L.go = { h: p.h, land: p.land, day: st.day }; return }
  if (p.kind == 'factory') {
    L.effects.push({ id: p.id, kind: 'factory', h: p.h, item: p.item, need: p.need, unit: p.unit, got: 0, until: st.day + LEAD_ORDER_DAYS })
    leadLog(st, 'begins.factory', p.h, '', '')
  }
  if (p.kind == 'embargo') {
    L.effects.push({ id: p.id, kind: 'embargo', h: p.h, target: p.target, until: st.day + LEAD_EMBARGO_DAYS })
    leadMood(L.mood, p.target, p.h, -20)
    leadLog(st, 'begins.embargo', p.h, p.target, '')
  }
  if (p.kind == 'truce') {
    // the war may have changed since the announcement
    if (warFoes(st, p.a).indexOf(p.b) < 0 || (st.anger > 0 && (p.a == st.ruler || p.b == st.ruler))) return
    L.effects.push({ id: p.id, kind: 'truce', h: p.h, a: p.a, b: p.b, until: leadTruceUntil(st, p) })
    leadLog(st, 'begins.truce', p.h, p.a == p.h ? p.b : p.a, p.h == p.a || p.h == p.b ? '' : p.b)
  }
  if (p.kind == 'marriage') {
    let far = p.h == p.a || p.h == p.b ? '' : p.b, other = p.a == p.h ? p.b : p.a
    if (warFoes(st, p.a).indexOf(p.b) < 0 || (st.anger > 0 && (p.a == st.ruler || p.b == st.ruler))) { leadLog(st, 'stopped.marriage', p.h, other, far); return }
    let lent = {}
    lent[p.a] = lent[p.b] = p.feast ? 2 : 1 // companies each House owes the other's players
    L.effects.push({ id: p.id, kind: 'marriage', h: p.h, a: p.a, b: p.b, until: st.day + LEAD_WED_DAYS + (p.escort ? LEAD_ESCORT_DAYS : 0), lent: lent, feast: !!p.feast })
    leadResult(st, p.h, 'marriage', true)
    leadLog(st, 'begins.marriage', p.h, other, far)
  }
  if (p.kind == 'assassination') {
    L.effects.push({ id: p.id, kind: 'hurt', h: p.target, by: p.h, until: st.day + LEAD_HURT_DAYS })
    leadMood(L.mood, p.target, p.h, -40)
    leadResult(st, p.h, 'assassination', true)
    leadLog(st, 'done.assassination', p.h, p.target, '')
  }
  if (p.kind == 'expedition') {
    st.pool[p.h] = Math.min(WAR_CAP, st.pool[p.h] + 4)
    leadAim(st, p.h, 2)
    leadResult(st, p.h, 'expedition', true)
    leadLog(st, 'done.expedition', p.h, '', '')
  }
  if (p.kind == 'betrayal') {
    if (!leadTruce(st, p.h, p.target)) return
    L.effects = L.effects.filter(e => !leadPact(e) || !((e.a == p.h && e.b == p.target) || (e.b == p.h && e.a == p.target)))
    L.blade = { h: p.h, foe: p.target, until: st.day + 2 }
    leadMood(L.mood, p.target, p.h, -50)
    leadResult(st, p.h, 'betrayal', true)
    leadLog(st, 'done.betrayal', p.h, p.target, '')
  }
}

function leadFade(table) {
  WAR_KEYS.forEach(h => Object.keys(table[h]).forEach(k => {
    let v = table[h][k]
    table[h][k] = v > 0 ? Math.max(0, v - 2) : Math.min(0, v + 2)
  }))
}

function leadExpire(st, e) {
  const L = st.lead
  if (e.kind == 'factory') {
    let done = e.got / e.need
    st.pool[e.h] = Math.min(WAR_CAP, st.pool[e.h] + Math.round(6 * done))
    leadAim(st, e.h, Math.round(2 * done))
    // nobody of that House has played lately: that is not players stopping the plan
    if (e.got > 0 || (st.frontHouses || []).indexOf(e.h) >= 0) leadResult(st, e.h, 'factory', e.got > 0)
    leadLog(st, e.got >= e.need ? 'done.factory' : 'end.factory', e.h, '', '')
  }
  if (e.kind == 'embargo') {
    leadResult(st, e.h, 'embargo', true)
    leadLog(st, 'end.embargo', e.h, e.target, '')
  }
  if (e.kind == 'hurt') leadLog(st, 'end.hurt', e.h, '', '')
  if (leadPact(e)) {
    leadMood(L.mood, e.a, e.b, 20)
    leadMood(L.mood, e.b, e.a, 20)
    leadLog(st, 'end.' + e.kind, e.a, e.b, '')
  }
}

// The start of a war day, before any battle (called by warTurn)
function leadBegin(st, rnd) {
  if (st.leadOff) return
  if (!st.lead) st.lead = leadNew(1 + Math.floor(rnd() * 2147483645))
  const L = st.lead
  L.news = []
  L.go = null
  leadFade(L.mood)
  leadFade(L.favour)
  WAR_KEYS.forEach(h => {
    let spice = warLandsOf(st, h).reduce((s, l) => s + WAR_LANDS[l].spice, 0)
    L.purse[h] = Math.min(LEAD_PURSE, L.purse[h] + (h == 'bene_gesserit' ? 3 : 1 + spice * 0.2))
  })
  if (L.blade && L.blade.until < st.day) L.blade = null
  let over = L.effects.filter(e => st.day >= e.until)
  L.effects = L.effects.filter(e => st.day < e.until)
  over.forEach(e => leadExpire(st, e))
  let due = L.plans.filter(p => st.day >= p.day)
  L.plans = L.plans.filter(p => st.day < p.day)
  due.forEach(p => leadRun(st, p))
}

// The end of a war day: what the battles leave in the memory, then the next plan
function leadEnd(st, rnd) {
  if (!leadOn(st)) return
  const L = st.lead
  st.news.forEach(n => {
    if (n[0] == 'taken') leadMood(L.mood, n[3], n[1], -25)
    if (n[0] == 'held') leadMood(L.mood, n[3], n[1], -12)
  })
  const f = st.front
  if (f && !frontLive(st) && f.state != 'off' && L.seen != f.id) {
    L.seen = f.id
    leadResult(st, f.house, 'offensive', f.state == 'won')
    if (f.state == 'won') { leadNote(st, 'beaten', f.foe, f.house); leadMood(L.mood, f.foe, f.house, -25) }
    leadLog(st, 'front.' + (typeof sixOn == 'function' && sixOn(f) ? f.aim + '.' : '') + (f.state == 'won' ? 'won' : 'lost'), f.house, f.foe, f.land)
  }
  leadPlan(st, rnd)
}

// A triumph breaks the truces of the winner: everybody turns against it
function leadTriumph(st, h) {
  if (!leadOn(st)) return
  const L = st.lead
  L.effects = L.effects.filter(e => !leadPact(e) || (e.a != h && e.b != h))
  L.plans = L.plans.filter(p => (!leadPact(p) || (p.a != h && p.b != h)) && (p.kind != 'betrayal' || (p.h != h && p.target != h)))
  WAR_KEYS.filter(k => k != h).forEach(k => leadMood(L.mood, k, h, -20))
}

// ---------- the switch ----------
function leadSwitch(st, on) {
  st.leadOff = !on
  if (!on && st.lead) {
    st.lead.plans = []
    st.lead.effects = []
    st.lead.blade = null
    st.lead.go = null
    st.lead.news = []
  }
}

// ---------- the answers of the players, each of House `mine` ----------
const leadFind = (list, kind, fit) => list.filter(x => x.kind == kind && (!fit || fit(x)))[0] || null

// Goods for a factory order: what is taken and what it pays
const leadOrder = (st, mine) => leadOn(st) ? leadFind(st.lead.effects, 'factory', e => e.h == mine && e.got < e.need) : null
function leadGive(st, mine, count) {
  const e = leadOrder(st, mine)
  if (!e || count <= 0) return { take: 0, pay: 0, full: false }
  let take = Math.min(count, e.need - e.got)
  let pay = Math.floor((e.got + take) * e.unit + 1e-9) - Math.floor(e.got * e.unit + 1e-9)
  e.got += take
  if (e.got >= e.need) leadNote(st, 'delivered', mine, mine)
  return { take: take, pay: pay, full: e.got >= e.need }
}

// The embargo on the House, running or announced
const leadEmbargoBy = (st, mine) => !leadOn(st) ? null :
  leadFind(st.lead.effects, 'embargo', x => x.target == mine) || leadFind(st.lead.plans, 'embargo', x => x.target == mine)

// A gift lifts it. Returns the House that had decreed it, or ''
function leadGift(st, mine) {
  const found = leadEmbargoBy(st, mine)
  if (!found) return ''
  st.lead.effects = st.lead.effects.filter(x => x != found)
  st.lead.plans = st.lead.plans.filter(x => x != found)
  leadResult(st, found.h, 'embargo', false)
  leadNote(st, 'gift', found.h, mine)
  return found.h
}

// The message of an announced truce, carried by one of the two Houses: it lasts longer. Returns the other House, or ''
const leadMessage = (st, mine) => leadOn(st) ? leadFind(st.lead.plans, 'truce', p => !p.carried && (p.a == mine || p.b == mine)) : null
function leadCarry(st, mine) {
  const p = leadMessage(st, mine)
  if (!p) return ''
  p.carried = true
  let other = p.a == mine ? p.b : p.a
  leadNote(st, 'carry', other, mine)
  if (p.h != mine && p.h != other) leadNote(st, 'carry', p.h, mine)
  return other
}

// An informer finds the traitor the day before: the truce holds. Returns the House found out, or ''
const leadThreat = (st, mine) => leadOn(st) ? leadFind(st.lead.plans, 'betrayal', p => p.target == mine) : null
function leadWatch(st, mine) {
  const p = leadThreat(st, mine)
  if (!p) return ''
  st.lead.plans = st.lead.plans.filter(x => x != p)
  leadResult(st, p.h, 'betrayal', false)
  leadMood(st.lead.mood, mine, p.h, -20)
  leadNote(st, 'watch', p.h, mine)
  leadLog(st, 'stopped.betrayal', p.h, mine, '')
  return p.h
}

// The marriage a House has its word in, announced or running
const leadWedding = (st, mine, list) => leadOn(st) ? leadFind(list || st.lead.plans, 'marriage', p => p.a == mine || p.b == mine) : null
// A squad escorts the betrothed: the peace lasts longer. Returns the other House, or ''
const leadToEscort = (st, mine) => { const p = leadWedding(st, mine); return p && !p.escort ? p : null }
function leadEscort(st, mine) {
  const p = leadToEscort(st, mine)
  if (!p) return ''
  p.escort = true
  const other = p.a == mine ? p.b : p.a
  leadNote(st, 'carry', other, mine)
  return other
}
// A banquet for the marriage: each House lends one company more. Returns the other House, or ''
const leadToFeast = (st, mine) => {
  const p = leadWedding(st, mine) || (leadOn(st) ? leadWedding(st, mine, st.lead.effects) : null)
  return p && !p.feast ? p : null
}
function leadFeast(st, mine) {
  const p = leadToFeast(st, mine)
  if (!p) return ''
  p.feast = true
  if (p.lent) { p.lent[p.a]++; p.lent[p.b]++ }
  const other = p.a == mine ? p.b : p.a
  leadNote(st, 'gift', other, mine)
  return other
}
// Players of a third House may spoil it before it happens, and both Houses remember. Returns the two Houses, or null
const leadToSpoil = (st, mine) => leadOn(st) ? leadFind(st.lead.plans, 'marriage', p => p.a != mine && p.b != mine && p.h != mine) : null
function leadSpoil(st, mine) {
  const p = leadToSpoil(st, mine)
  if (!p) return null
  st.lead.plans = st.lead.plans.filter(x => x != p)
  leadResult(st, p.h, 'marriage', false)
  leadNote(st, 'sabotage', p.a, mine)
  leadNote(st, 'sabotage', p.b, mine)
  leadLog(st, 'stopped.marriage', p.h, p.a == p.h ? p.b : p.a, p.h == p.a || p.h == p.b ? '' : p.b)
  return [p.a, p.b]
}
// Companies the family of the other House sends to the next great battle, unless it is the enemy there
const leadKin = (st, h, foe) => {
  const e = leadOn(st) && h ? leadWedding(st, h, st.lead.effects) : null
  return e && e.lent && e.a != foe && e.b != foe ? e.lent[h] || 0 : 0
}
function leadKinUse(st, h, foe) {
  const n = leadKin(st, h, foe)
  if (n) leadWedding(st, h, st.lead.effects).lent[h] = 0
  return n
}

// An assassin is on the way to the leader of House `mine`. how: 'guard', a squad at the door, always enough;
// 'snooper', only against poison, but it says who sent it. Returns the author, or ''
const leadPrey = (st, mine) => leadOn(st) ? leadFind(st.lead.plans, 'assassination', p => p.target == mine) : null
function leadShield(st, mine, how) {
  const p = leadPrey(st, mine)
  if (!p || (how == 'snooper' && p.way != 'poison')) return ''
  st.lead.plans = st.lead.plans.filter(x => x != p)
  leadResult(st, p.h, 'assassination', false)
  if (how == 'snooper') {
    leadMood(st.lead.mood, mine, p.h, -20)
    leadNote(st, 'watch', p.h, mine)
    leadLog(st, 'stopped.assassination', p.h, mine, '')
  } else leadLog(st, 'stopped.guard', mine, '', '')
  return p.h
}

// A player of House `mine` stands on the wreck first. 'own': for their House, which keeps it; 'thwart': taken from another
function leadReach(st, id, mine) {
  const p = leadOn(st) ? leadFind(st.lead.plans, 'expedition', x => x.id == id) : null
  if (!p || !mine) return ''
  st.lead.plans = st.lead.plans.filter(x => x != p)
  if (p.h == mine) {
    st.pool[p.h] = Math.min(WAR_CAP, st.pool[p.h] + 4)
    leadAim(st, p.h, 2)
    leadResult(st, p.h, 'expedition', true)
    leadLog(st, 'done.expedition', p.h, '', '')
    return 'own'
  }
  leadResult(st, p.h, 'expedition', false)
  leadNote(st, 'thwart', p.h, mine)
  leadLog(st, 'stopped.expedition', p.h, mine, '')
  return 'thwart'
}

// An operator asks a leader for a plan of one kind, to test. Returns false when the rules do not allow it
function leadForce(st, h, kind, rnd) {
  if (st.leadOff) return false
  if (!st.lead) st.lead = leadNew(st.seed || 1)
  st.lead.purse[h] = LEAD_PURSE
  delete st.lead.rest[kind]
  if (kind == 'marriage') delete st.lead.wed
  if (kind == 'offensive') {
    let land = h == 'bene_gesserit' || leadHas(st.lead, 'offensive') ? '' : leadLand(st, h, rnd)
    if (land) leadAnnounce(st, { kind: kind, h: h, land: land }, rnd)
    return !!land
  }
  let list = leadOptions(st, h).filter(p => p.kind == kind)
  if (!list.length) return false
  leadAnnounce(st, leadDraw(list, rnd), rnd)
  return true
}

// What a leader thinks of the players of a House, from the last thing they remember
function leadVoice(st, h, mine) {
  if (!leadOn(st)) return ''
  const v = st.lead.favour[h][mine] || 0
  return v <= -10 ? 'grudge' : v >= 10 ? 'thanks' : ''
}
