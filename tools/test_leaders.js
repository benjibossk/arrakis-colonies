// Checks the leaders of the Houses without Minecraft. node tools/test_leaders.js
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert')
const read = f => fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts', f), 'utf8')
function load(files) {
  const ctx = vm.createContext({ Math, Object, JSON })
  const names = `warNew, warTurn, warForecast, warSeeded, warLandsOf, warFoes, warTriumph, warAim, WAR_KEYS, WAR_LANDS, WAR_AFTER,
    frontClose, frontOpen, frontFair`
  const more = `, leadNew, leadTruce, leadEmbargo, leadSwitch, leadGive, leadOrder, leadGift, leadCarry, leadWatch, leadReach, leadForce,
    leadNote, leadPact, leadEscort, leadFeast, leadSpoil, leadKin, leadKinUse, leadPrey, leadShield, leadVoice, leadStopped, leadLand, leadOptions, LEAD_HOUSES, LEAD_PLANS, LEAD_GOODS, LEAD_ACTIVE, LEAD_TRUCES, LEAD_FLOOR, LEAD_CEIL, LEAD_DEARER`
  vm.runInContext(files.map(read).join(';\n') + `\n;this.api = { ${names}${files.length > 2 ? more : ''} }`, ctx)
  return ctx.api
}
const W = load(['dune_war_engine.js', 'dune_front_engine.js'])
const L = load(['dune_leaders_engine.js', 'dune_war_engine.js', 'dune_front_engine.js'])
const plain = x => JSON.parse(JSON.stringify(x))
const eq = (a, b, m) => assert.deepStrictEqual(plain(a), plain(b), m)
const WRECKS = [{ n: 1, x: 640, z: -320 }, { n: 2, x: -900, z: 150 }]
const ARMED = ['atreides', 'harkonnen', 'corrino', 'fremen', 'smugglers']

// A war of `days` days. mode: 'idle' (nobody plays, no front), 'play' (players fight, deliver and answer), 'off'
function campaign(api, seed, days, mode, houses) {
  const st = api.warNew(), people = api.warSeeded(seed * 7919 + 13)
  for (let i = 0; i < 8; i++) people()
  st.seed = seed
  st.frontOff = mode == 'idle'
  st.frontHouses = mode == 'idle' ? [] : houses || ['atreides']
  st.leadSites = WRECKS
  if (mode == 'off') st.leadOff = true
  const out = { st, winners: [], first: 0, taken: 0, ops: 0, log: [], hist: [], most: 0, least: 9, landDays: {}, opened: 0 }
  ARMED.concat('bene_gesserit').forEach(h => { out.landDays[h] = 0 })
  let lastFront = 0
  for (let d = 0; d < days; d++) {
    st.leadEra = Math.floor(d / 25) + 1
    const before = plain(st)
    const forecast = api.warForecast(st)
    const winner = api.warTurn(st, api.warSeeded(st.seed))
    eq(forecast, st.news.filter(n => n[0] == 'taken' || n[0] == 'held'), `seed ${seed} day ${st.day}: the forecast was wrong`)
    if (winner) { out.winners.push(winner); if (!out.first) out.first = st.day; api.warTriumph(st, winner) }
    out.taken += st.news.filter(n => n[0] == 'taken').length
    api.WAR_KEYS.forEach(h => {
      const n = api.warLandsOf(st, h).length
      out.landDays[h] += n
      if (d < 120) { if (h != 'bene_gesserit') out.most = Math.max(out.most, n); if (h != 'bene_gesserit') out.least = Math.min(out.least, n) }
    })
    if (st.lead && !st.leadOff) check(api, before, st, seed, out)
    st.seed = Math.floor(people() * 2147483646) + 1
    const f = st.front
    if (f && f.state == 'open' && f.id != lastFront) { lastFront = f.id; out.opened++ }
    if (mode == 'play') {
      if (f && f.state == 'open') { const r = people(); if (r < 0.3) api.frontClose(st, 'won'); else if (r < 0.55) api.frontClose(st, 'lost') }
      if (st.lead) answer(api, st, people)
    }
    out.hist.push(JSON.stringify(st.own))
  }
  return out
}

// what players of the armed Houses do about the plans
function answer(api, st, rnd) {
  const mine = st.frontHouses[0]
  const e = api.leadOrder(st, mine)
  if (e && rnd() < 0.5) api.leadGive(st, mine, 64)
  if (rnd() < 0.2) api.leadGift(st, mine)
  if (rnd() < 0.2) api.leadCarry(st, mine)
  if (rnd() < 0.2) api.leadWatch(st, mine)
  if (rnd() < 0.2) api.leadEscort(st, mine)
  if (rnd() < 0.2) api.leadFeast(st, mine)
  if (rnd() < 0.1) api.leadSpoil(st, mine)
  if (rnd() < 0.2) api.leadShield(st, mine, rnd() < 0.5 ? 'guard' : 'snooper')
  st.lead.plans.filter(p => p.kind == 'expedition').forEach(p => { if (rnd() < 0.2) api.leadReach(st, p.id, mine) })
  if (rnd() < 0.1) api.leadNote(st, 'strike', ARMED[Math.floor(rnd() * 5)], mine)
}

// the limits of 5.6, every day
function check(api, before, st, seed, out) {
  const at = `seed ${seed} day ${st.day}`
  const lead = st.lead
  const plans = lead.news.filter(n => n[1].indexOf('plan.') == 0)
  assert(plans.length <= 1, at + ': two plans announced in a day')
  plans.forEach(n => out.log.push([st.day, n[1].slice(5), n[2], n[3]]))
  lead.plans.forEach(p => assert(p.day > st.day, at + ': a plan without a day of warning'))
  const running = lead.effects.length + lead.plans.filter(p => p.kind != 'offensive').length
  assert(running <= api.LEAD_ACTIVE, at + ': too many plans at once: ' + running)
  assert(lead.effects.filter(api.leadPact).length <= api.LEAD_TRUCES, at)
  lead.effects.filter(api.leadPact).forEach(e => assert(api.warFoes(st, e.a).indexOf(e.b) < 0, at + ': attack under truce'))
  api.WAR_KEYS.filter(h => h != 'bene_gesserit').forEach(h => assert(api.warFoes(st, h).length >= 1, at + ': no foe left for ' + h))
  api.WAR_KEYS.forEach(h => assert(lead.purse[h] >= 0 && lead.memory[h].length <= 6, at))
  assert(lead.chronicle.length <= 30, at)
}

// ---------- old saves and the switch ----------
const old = W.warNew()
old.seed = 5
const carried = plain(old)
L.warForecast(carried)
L.warTurn(carried, L.warSeeded(5))
assert(carried.lead && carried.lead.plans.length <= 1 && carried.day == 1, 'an old save gets its leaders')
assert.strictEqual(L.leadTruce(W.warNew(), 'atreides', 'harkonnen'), false)
assert.strictEqual(L.leadVoice(W.warNew(), 'atreides', 'harkonnen'), '')
assert.strictEqual(L.leadOrder(W.warNew(), 'atreides'), null)
for (let seed = 1; seed <= 5; seed++) {
  const a = campaign(W, seed, 300, 'off'), b = campaign(L, seed, 300, 'off')
  eq(b.hist, a.hist, 'switched off, the war is the war of before')
  assert(!b.st.lead)
}
const sw = campaign(L, 3, 40, 'play').st
L.leadSwitch(sw, false)
eq([sw.lead.plans, sw.lead.effects], [[], []])
L.warTurn(sw, L.warSeeded(1))
eq(sw.lead.plans, [])
assert(!L.leadForce(sw, 'fremen', 'expedition', L.warSeeded(2)))
L.leadSwitch(sw, true)
assert(L.leadForce(sw, 'fremen', 'expedition', L.warSeeded(2)) && sw.lead.plans.length == 1)

// ---------- the answers ----------
function fresh() {
  const st = L.warNew()
  st.lead = L.leadNew(1)
  st.day = 10
  st.frontHouses = ['atreides']
  st.leadSites = WRECKS
  return st
}
let s = fresh()
s.lead.effects.push({ id: 1, kind: 'factory', h: 'atreides', item: 'create:iron_sheet', need: 128, unit: 1.1, got: 0, until: 13 })
eq(L.leadGive(s, 'harkonnen', 64), { take: 0, pay: 0, full: false })
let paid = 0, taken = 0
for (let i = 0; i < 128; i++) { const r = L.leadGive(s, 'atreides', 1); paid += r.pay; taken += r.take }
eq([taken, paid], [128, Math.floor(128 * 1.1)], 'one by one pays the same')
eq(L.leadGive(s, 'atreides', 64), { take: 0, pay: 0, full: false })

s = fresh()
s.lead.effects.push({ id: 1, kind: 'embargo', h: 'harkonnen', target: 'atreides', until: 13 })
assert(L.leadEmbargo(s, 'atreides') && !L.leadEmbargo(s, 'fremen'))
assert.strictEqual(L.leadGift(s, 'fremen'), '')
assert.strictEqual(L.leadGift(s, 'atreides'), 'harkonnen')
assert(!L.leadEmbargo(s, 'atreides'))
assert.strictEqual(L.leadVoice(s, 'harkonnen', 'atreides'), 'thanks')

s = fresh()
s.lead.plans.push({ id: 1, kind: 'truce', h: 'corrino', a: 'corrino', b: 'fremen', day: 11 })
assert.strictEqual(L.leadCarry(s, 'atreides'), '')
assert.strictEqual(L.leadCarry(s, 'fremen'), 'corrino')
assert.strictEqual(L.leadCarry(s, 'fremen'), '')
s.day = 10
L.warTurn(s, L.warSeeded(3))
eq(s.lead.effects.map(e => [e.kind, e.until - s.day]), [['truce', 7]])
assert(L.warFoes(s, 'corrino').indexOf('fremen') < 0)
L.warTriumph(s, 'corrino')
assert(L.warFoes(s, 'corrino').indexOf('fremen') >= 0 && !L.leadTruce(s, 'corrino', 'fremen'), 'a triumph breaks the truces')

s = fresh()
s.lead.effects.push({ id: 1, kind: 'truce', h: 'harkonnen', a: 'harkonnen', b: 'atreides', until: 16 })
s.lead.plans.push({ id: 2, kind: 'betrayal', h: 'harkonnen', target: 'atreides', day: 11 })
const caught = plain(s)
assert.strictEqual(L.leadWatch(caught, 'atreides'), 'harkonnen')
L.warTurn(caught, L.warSeeded(3))
assert(L.leadTruce(caught, 'harkonnen', 'atreides'), 'an informer keeps the truce')
L.warTurn(s, L.warSeeded(3))
assert(!L.leadTruce(s, 'harkonnen', 'atreides') && s.lead.news.some(n => n[1] == 'done.betrayal'))

s = fresh()
s.lead.plans.push({ id: 7, kind: 'expedition', h: 'fremen', x: 1, z: 2, day: 12 })
let t = plain(s)
assert.strictEqual(L.leadReach(t, 7, ''), '')
assert.strictEqual(L.leadReach(t, 7, 'fremen'), 'own')
assert.strictEqual(t.aim.fremen, 2)
assert.strictEqual(L.leadReach(s, 7, 'atreides'), 'thwart')
eq([s.aim.fremen, s.lead.plans], [0, []])

// a kind stopped twice weighs half, and two lost offensives change the method
s = fresh()
const weight = () => L.leadOptions(s, 'harkonnen').filter(p => p.kind == 'embargo' && p.target == 'atreides')[0].score
const full = weight()
s.lead.failed.harkonnen.embargo = { n: 2, day: 10 }
assert(Math.abs(weight() - full / 2) < 1e-9)
s.lead.failed.harkonnen.offensive = { n: 2, day: 10 }
s.men = Object.assign({}, s.men, { arrakeen: 30, habbanya: 30, southern_ergs: 2 })
assert.strictEqual(L.leadLand(s, 'harkonnen', L.warSeeded(1)), 'southern_ergs')

// no offensive on the House a teammate of the attackers serves
s = fresh()
s.leadFriends = { atreides: ['harkonnen'] }
assert(!L.frontFair(s, 'atreides', 'carthag'))
for (let i = 1; i < 40; i++) assert(s.own[L.leadLand(s, 'atreides', L.warSeeded(i * 977))] != 'harkonnen')

// absent players: with nobody, no factory order and no operation; who is away changes nothing else
for (let seed = 1; seed <= 6; seed++) {
  const r = campaign(L, seed, 250, 'idle')
  assert(r.opened == 0 && !r.log.some(p => p[1] == 'factory' || p[1] == 'offensive'), 'a clock ran with nobody there')
}

// plans never push a gauge out of 15..95
s = fresh()
s.aim.atreides = 94
s.lead.plans.push({ id: 1, kind: 'expedition', h: 'atreides', x: 0, z: 0, day: 12 })
L.leadReach(s, 1, 'atreides')
assert.strictEqual(s.aim.atreides, 95)

// ---------- long wars ----------
const SEEDS = 40, DAYS = 500
const stats = api => mode => {
  const runs = []
  for (let seed = 1; seed <= SEEDS; seed++) runs.push(campaign(api, seed * 101, DAYS, mode, [ARMED[seed % 5]]))
  const wins = {}, firsts = {}, lands = {}
  runs.forEach(r => {
    r.winners.forEach(h => { wins[h] = (wins[h] || 0) + 1 })
    if (r.winners.length) firsts[r.winners[0]] = (firsts[r.winners[0]] || 0) + 1
    api.WAR_KEYS.forEach(h => { lands[h] = (lands[h] || 0) + r.landDays[h] / DAYS / SEEDS })
  })
  const days = runs.map(r => r.first || DAYS).sort((a, b) => a - b)
  Object.keys(lands).forEach(h => { lands[h] = Math.round(lands[h] * 100) / 100 })
  return { runs, wins, firsts, lands, median: days[SEEDS / 2], earliest: days[0], early: days[Math.floor(SEEDS * 0.05)],
    most: Math.max(...runs.map(r => r.most)), crushed: runs.filter(r => r.most >= 7).length,
    taken: Math.round(runs.reduce((n, r) => n + r.taken, 0) / SEEDS / DAYS * 100) / 10,
    opened: Math.round(runs.reduce((n, r) => n + r.opened, 0) / SEEDS) }
}
const before = stats(W)('play'), after = stats(L)('play')
const show = (name, r) => console.log(name, JSON.stringify({ first: r.firsts, median: r.median, earliest: r.earliest, takenPer10: r.taken, opened: r.opened, mostLands120: r.most, runsWith7: r.crushed, lands: r.lands }))
show('without leaders', before)
show('with leaders   ', after)

// two games differ
const stories = new Set(after.runs.map(r => JSON.stringify(r.log.slice(0, 30))))
assert.strictEqual(stories.size, SEEDS, 'two wars told the same story')

// each leader is recognisable
const kinds = Object.keys(L.LEAD_PLANS), share = {}
ARMED.concat('bene_gesserit').forEach(h => {
  const mine = [].concat(...after.runs.map(r => r.log.filter(p => p[2] == h)))
  share[h] = { n: mine.length }
  kinds.forEach(k => { share[h][k] = Math.round(100 * mine.filter(p => p[1] == k).length / mine.length) })
})
console.log('plans of each leader, percent'); console.table(share)
const others = (h, k) => ARMED.concat('bene_gesserit').filter(x => x != h).map(x => share[x][k])
assert(share.harkonnen.betrayal > Math.max(...others('harkonnen', 'betrayal')), 'the Baron betrays most')
eq([share.atreides.betrayal, share.fremen.betrayal, share.bene_gesserit.betrayal], [0, 0, 0])
assert(share.fremen.expedition > Math.max(...others('fremen', 'expedition')), 'Stilgar leads the expeditions')
assert(share.smugglers.factory > Math.max(...others('smugglers', 'factory')), 'Staban orders most')
for (const k of ['truce', 'marriage']) assert(share.bene_gesserit[k] > Math.max(...others('bene_gesserit', k)), 'Mohiam mediates most: ' + k)
ARMED.concat('bene_gesserit').forEach(h => assert((share[h].assassination > 0) == ['harkonnen', 'corrino', 'smugglers'].includes(h), h + ': who sends assassins'))
after.runs.forEach(r => {
  const eras = r.log.filter(p => p[1] == 'marriage').map(p => Math.floor((p[0] - 1) / 25))
  assert.strictEqual(new Set(eras).size, eras.length, 'two marriages in an era')
})
assert.strictEqual(share.bene_gesserit.offensive, 0)
assert(share.atreides.truce > share.atreides.embargo && share.harkonnen.embargo > share.atreides.embargo)
assert(share.corrino.embargo > share.fremen.embargo)
ARMED.concat('bene_gesserit').forEach(h => assert(share[h].n > SEEDS * DAYS * 0.02, h + ' is silent'))

// no leader is a one-trick: nothing above half, at least three kinds seen regularly (one plan in ten)
ARMED.concat('bene_gesserit').forEach(h => {
  kinds.forEach(k => assert(share[h][k] <= 50, h + ' does ' + k + ' ' + share[h][k] + '% of the time'))
  assert(kinds.filter(k => share[h][k] >= 10).length >= 3, h + ' always does the same')
})

// nobody falls or rules too fast, compared with the war without leaders
// 5 % quantile, not the minimum: over 400 wars the minimum is day 83 to 87 whatever WAR_KEEP is (0, 2 or 3), so the
// minimum of 40 wars only tells how lucky one seed was. Measured 5 % quantile over 400 wars: 117, 113, 126
assert(after.early >= 100, 'a triumph too early: day ' + after.early)
assert(after.median >= before.median * 0.75 && after.median <= before.median * 1.4, 'the first triumph moved too much')
const total = Object.values(after.firsts).reduce((a, b) => a + b, 0)
ARMED.concat('bene_gesserit').forEach(h => assert((after.firsts[h] || 0) <= total * 0.4, h + ' wins too often'))
ARMED.forEach(h => assert(after.lands[h] >= 0.6 && after.lands[h] <= 3.2, h + ' holds ' + after.lands[h] + ' lands on average'))
// all the triumphs of a war, not the first one only: 40 wars give Corrino 3 to 9 first triumphs by luck alone. Over 400
// wars the first triumph is Corrino's 53 times without leaders, 51 times with them
const crowns = r => r.wins.corrino || 0
assert(crowns(after) >= crowns(before) * 0.7 - Math.sqrt(crowns(before)), `the leaders hold Corrino back: ${crowns(after)} triumphs for ${crowns(before)}`)
// over 400 wars the most is eight lands, with or without marriages, so wars are counted, not the maximum:
// seven lands or more in 43 wars of 400 with leaders, 42 without
assert(after.crushed <= before.crushed + 2, 'a House overruns the map too soon')
assert(after.opened >= before.opened * 0.6, 'the front dried up')

// ---------- marriage and murder ----------
const wedding = () => { const x = fresh(); x.lead.plans.push({ id: 1, kind: 'marriage', h: 'corrino', a: 'corrino', b: 'atreides', day: 11 }); return x }
s = wedding()
assert.strictEqual(L.leadEscort(s, 'fremen'), '')
assert.strictEqual(L.leadEscort(s, 'atreides'), 'corrino')
assert.strictEqual(L.leadEscort(s, 'corrino'), '', 'one escort')
assert.strictEqual(L.leadFeast(s, 'corrino'), 'atreides')
L.warTurn(s, L.warSeeded(3))
let wed = s.lead.effects.find(e => e.kind == 'marriage')
eq([wed.until - s.day, wed.lent], [13, { corrino: 2, atreides: 2 }])
assert(L.warFoes(s, 'corrino').indexOf('atreides') < 0, 'the spouses do not fight')
assert.strictEqual(L.leadFeast(s, 'atreides'), '', 'one banquet')
assert.strictEqual(L.leadKin(s, 'atreides', 'corrino'), 0, 'never against the family')
eq([L.leadKinUse(s, 'atreides', 'harkonnen'), L.leadKinUse(s, 'atreides', 'harkonnen'), L.leadKin(s, 'corrino', 'fremen'), L.leadKin(s, 'fremen', 'corrino')], [2, 0, 2, 0])
L.warTriumph(s, 'atreides')
assert(!s.lead.effects.some(e => e.kind == 'marriage'), 'a triumph ends the peace')
s = wedding()
L.warTurn(s, L.warSeeded(3))
assert.strictEqual(L.leadFeast(s, 'atreides'), 'corrino', 'a late banquet counts')
eq(s.lead.effects.find(e => e.kind == 'marriage').lent, { corrino: 2, atreides: 2 })
s = wedding()
assert.strictEqual(L.leadSpoil(s, 'atreides'), null)
eq(L.leadSpoil(s, 'fremen'), ['corrino', 'atreides'])
assert(!s.lead.plans.length && L.leadVoice(s, 'corrino', 'fremen') == 'grudge' && L.leadVoice(s, 'atreides', 'fremen') == 'grudge')
const murder = way => { const x = fresh(); x.lead.plans.push({ id: 1, kind: 'assassination', h: 'harkonnen', target: 'atreides', way: way, day: 11 }); return x }
s = murder('seeker')
assert(L.leadPrey(s, 'atreides') && !L.leadPrey(s, 'fremen'))
assert.strictEqual(L.leadShield(s, 'atreides', 'snooper'), '', 'a snooper does not find a hunter-seeker')
assert.strictEqual(L.leadShield(s, 'atreides', 'guard'), 'harkonnen')
assert(!s.lead.plans.length)
s = murder('poison')
assert.strictEqual(L.leadShield(s, 'atreides', 'snooper'), 'harkonnen')
s = murder('poison')
L.warTurn(s, L.warSeeded(3))
assert(s.lead.effects.some(e => e.kind == 'hurt' && e.h == 'atreides' && e.until - s.day == 3))
eq(L.leadOptions(s, 'atreides'), [])
for (let i = 0; i < 3; i++) { assert(!s.lead.plans.some(p => p.h == 'atreides' && p.kind != 'offensive'), 'he rests'); L.warTurn(s, L.warSeeded(3 + i)) }
assert(!s.lead.effects.some(e => e.kind == 'hurt'), 'back at work')

// ---------- what the leaders never touch ----------
const touch = /setblock|fill |summon|destroyBlock|\.setBlock|raid|colony|\.kill|\.give\(/i
assert(!touch.test(read('dune_leaders_engine.js').replace(/\/\/.*$/gm, '')), 'the rules only move figures')
const game = path.join(__dirname, '../server/kubejs/server_scripts/dune_leaders.js')
if (fs.existsSync(game)) assert(!/setblock|fill |summon|destroyBlock|\.setBlock|raid|minecolonies|colonies|\.kill/i.test(read('dune_leaders.js').replace(/\/\/.*$/gm, '')), 'a leader never touches a base or a colony')

console.log('leader rules: ok')
