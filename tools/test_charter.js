// The Guild charter (dune_charter_engine.js, dune_charter.js): node tools/test_charter.js
// First the rules alone with stand-in merchants, then whole voyages on the false server (fake_game.js), stopped at every
// step, then the same checks on scripts broken on purpose. The merchants are guesses: they do not measure the game.
const assert = require('assert'), vm = require('vm'), fs = require('fs')
const { makeWorld, Entity, boot, player, seconds, read } = require('./fake_game.js')
const CARGO = ['rice', 'fur', 'shigawire']
const DAY = 24000, WALK = 4.3, MINUTE = 5   // a minute of work is paid 5 solari elsewhere in the pack
const clone = x => JSON.parse(JSON.stringify(x))
const RULES = ['dune_charter_engine.js', 'dune_war_engine.js', 'dune_leaders_engine.js', 'dune_trade_engine.js']

// ---------- 1. the rules ----------
function engine() {
  const E = vm.createContext({ console })
  RULES.forEach(f => vm.runInContext(read(f), E, { filename: f }))
  return vm.runInContext(`({ CHR, CHR_CARGO, CHR_PORTS, CHR_STORY, CHR_INCIDENTS, CHR_END, chrNew, chrPerson, chrOf, chrCrates, chrUsed, chrNews, chrDemand, chrSign, chrPack, chrErrand, chrHabit, chrKnows,
    chrIncident, chrBill, chrGoCheck, chrGo, chrAnswer, chrOpen, chrName, chrDuty, chrBribe, chrCustoms, chrStrain, chrSecond, chrFell, chrNeed, chrMet, chrNext, chrQuote, chrSettle, chrRepay, chrBack, chrOld, chrClean, chrHas, tradeShare, warNew })`, E)
}
const CALM = { embargo: [], works: [], market: 'normal', rich: '' }
const signed = (R, from, load) => {
  const d = R.chrNew()
  assert.strictEqual(R.chrSign(d, 'a', 'A', from, 0), '')
  CARGO.forEach(k => { if (load[k]) assert.strictEqual(R.chrPack(d.trips[0], k, load[k]), '', k) })
  return { d, t: d.trips[0], o: R.chrPerson(d, 'a') }
}

function testRules(R) {
  // two voyages in all, one per merchant, two ports only
  const d = R.chrNew()
  assert.strictEqual(R.chrSign(d, 'a', 'A', 'arrakis', 0), 'port')
  assert.strictEqual(R.chrSign(d, 'a', 'A', 'giedi', 0), '')
  assert.strictEqual(R.chrSign(d, 'a', 'A', 'giedi', 0), 'one')
  assert.strictEqual(R.chrSign(d, 'b', 'B', 'caladan', 0), '')
  assert.strictEqual(R.chrSign(d, 'c', 'C', 'caladan', 0), 'full')
  assert.strictEqual(d.trips.length, 2)
  // the hold, and the partition beside the wire
  assert.strictEqual(R.chrPack(d.trips[0], 'rice', 1), 'goods')
  assert.strictEqual(R.chrPack(d.trips[0], 'fur', -1), 'crate')
  assert.strictEqual(R.chrPack(d.trips[0], 'shigawire', 8), '')
  assert.strictEqual(R.chrUsed(d.trips[0]), 8)
  assert.strictEqual(R.chrPack(d.trips[1], 'rice', 4), '')
  assert.strictEqual(R.chrPack(d.trips[1], 'shigawire', 4), 'hold')
  assert.strictEqual(R.chrPack(d.trips[1], 'shigawire', 3), '')
  // what a world lacks comes from the war and its leaders, never from a die
  assert(!/Math\.random/.test(read('dune_charter_engine.js') + read('dune_charter.js')), 'a die in the charter')
  const st = R.warNew()
  st.lead = { effects: [{ kind: 'embargo', target: 'harkonnen' }], plans: [{ kind: 'factory', h: 'atreides' }] }
  const news = R.chrNews(st, '')
  assert.strictEqual(R.chrDemand(news, 'fur', 'giedi').why, 'embargo')
  assert.strictEqual(R.chrDemand(news, 'rice', 'caladan').why, 'works')
  assert.strictEqual(R.chrDemand(news, 'fur', 'caladan').why, news.market == 'dear' ? (news.rich == 'atreides' ? 'rich' : 'poor') : 'calm')
  assert.strictEqual(R.chrDemand(R.chrNews(R.warNew(), 'atreides'), 'rice', 'caladan').why, 'embargo')
  assert.strictEqual(R.chrDemand(CALM, 'rice', 'giedi').x, 1)
  // a record that is damaged or from another version keeps what can be read
  assert.strictEqual(R.chrClean({ trips: [null, { to: 'moon' }], people: { a: { debt: 5 } } }).people.a.debt, 5)
  assert.strictEqual(R.chrClean({ trips: [null, { to: 'moon' }] }).trips.length, 0)
}

// ---------- the road: each cargo has its own gesture ----------
// how: what the carrier does with a cargo at that gauge: walk, stand (open sky), shade, crouch, run
const HOW = {
  straight: () => 'walk',
  run: () => 'run',
  rice: g => g.rice >= 70 ? 'rest' : 'walk',
  fur: g => g.fur >= 70 ? 'shade' : 'walk',
  shigawire: g => g.shigawire >= 85 ? 'crouch' : 'walk'
}
// a rest goes on until the gauge is low again; seconds and crates lost for 130 blocks
function road(R, load, how) {
  const t = { load: Object.assign({ rice: 0, fur: 0, shigawire: 0 }, load), gauge: { rice: 0, fur: 0, shigawire: 0 }, hands: {} }
  const AT = { walk: { sky: true, moved: WALK }, run: { sky: true, moved: 5.6 }, rest: { sky: true, moved: 0 }, shade: { sky: false, moved: 0 }, crouch: { sky: true, moved: 0, crouch: true } }
  let left = 130, n = 0, lost = 0, rest = ''
  while (left > 0 && n < 900) {
    const g = t.gauge
    if (rest && Math.max(g.rice, g.fur, g.shigawire) < 15) rest = ''
    const act = rest || how(g)
    if (act != 'walk' && act != 'run') rest = act
    CARGO.forEach(k => { if (R.chrSecond(t, k, Object.assign({ night: false, wet: false, crouch: false }, AT[act]))) lost++ })
    left -= AT[act].moved
    n++
  }
  return { n, lost }
}
function testRoad(R) {
  const out = {}
  CARGO.forEach(k => {
    const load = { [k]: 6 }
    const good = road(R, load, HOW[k]), run = road(R, load, HOW.run)
    out[k] = [good.n, good.lost, run.n, run.lost]
    assert.strictEqual(good.lost, 0, k + ': the right gesture loses a crate ' + JSON.stringify(good))
    assert(good.n <= 60, k + ': the right gesture takes too long ' + good.n)
    assert(run.lost >= 1, k + ': running is free ' + JSON.stringify(run))
  })
  // three gestures, not one under three names: what saves one does not save another
  assert(R.chrStrain('fur', { sky: false, moved: 0 }) < 0 && R.chrStrain('rice', { sky: false, moved: 0 }) >= 0, 'the shade dries the rice')
  assert(R.chrStrain('rice', { sky: true, moved: 0 }) < 0 && R.chrStrain('fur', { sky: true, moved: 0 }) > 0, 'the open sky rests the fur')
  assert(R.chrStrain('shigawire', { sky: true, moved: WALK }) < 3 && R.chrStrain('rice', { sky: true, moved: WALK }) >= 4, 'the walk')
  assert(R.chrStrain('rice', { sky: true, wet: true, moved: 0 }) > 0, 'the rain dries the rice')
  assert(R.chrStrain('fur', { sky: true, night: true, moved: WALK }) < 0, 'the night spoils the fur')
  return out
}

// ---------- the incidents and the customs ----------
function testChoices(R) {
  // the one met the longest ago: four voyages, four incidents
  const { d, t, o } = signed(R, 'caladan', { rice: 3, fur: 2 }), met = []
  const again = () => { d.trips = []; R.chrSign(d, 'a', 'A', 'caladan', 0); R.chrPack(d.trips[0], 'rice', 3); R.chrGo(d, d.trips[0], false, CALM, 1, 0); return d.trips[0].incident }
  for (let i = 0; i < 8; i++) met.push(again())
  assert.strictEqual(new Set(met.slice(0, 4)).size, 4, 'incidents come back too soon ' + met)
  assert.deepStrictEqual(met.slice(0, 4), met.slice(4), 'the order')
  // each answer leaves a different voyage behind it
  Object.keys(R.CHR_INCIDENTS).forEach(inc => {
    const after = R.CHR_INCIDENTS[inc].map(a => {
      const x = signed(R, 'caladan', { rice: 3, fur: 2 })
      R.chrGo(x.d, x.t, false, CALM, 1, 0)
      x.t.incident = inc
      const r = R.chrAnswer(x.d, x.t, a, 100, 2)
      assert.strictEqual(r.why, '', inc + ' ' + a)
      assert.strictEqual(R.chrAnswer(x.d, x.t, a, 100, 2).why, 'late', 'answered twice')
      return JSON.stringify([r, x.t.load, x.t.gauge, x.t.secrets, x.t.short, x.o.mark, x.o.tip, x.o.clean])
    })
    assert.strictEqual(new Set(after).size, after.length, inc + ': two answers come to the same')
  })
  // the gate: a declared secret is lost, a hidden load is found only where the inspector looks
  const gate = (how, under, habit, more) => {
    const x = signed(R, 'caladan', { rice: 4, fur: 3 })
    R.chrGo(x.d, x.t, false, CALM, 1, 0)
    x.t.state = 'customs'; x.t.habit = habit; x.t.secrets = ['guest']
    if (more) more(x)
    return Object.assign(x, { r: R.chrCustoms(x.d, x.t, how, under, 500) })
  }
  assert.deepStrictEqual(clone(gate('declare', '', 'fur').r.took), ['guest'])
  assert.strictEqual(gate('bribe', '', 'fur').r.took.length, 0)
  assert.strictEqual(gate('hide', 'rice', 'fur').r.caught, false)
  assert.strictEqual(gate('hide', 'fur', 'fur').r.caught, true)
  assert.strictEqual(R.chrCrates(gate('hide', 'fur', 'fur').t), 5)
  assert.strictEqual(gate('hide', 'rice', 'fur', x => { x.o.shade = 3 }).r.caught, true, 'a bad name hides as well as a good one')
  assert.strictEqual(gate('declare', '', 'fur', x => { x.t.banned = true }).r.end, true, 'forbidden goods go through declared')
  const clean = gate('declare', '', 'fur', x => { x.o.clean = 3 }), plain = gate('declare', '', 'fur')
  assert(clean.r.solari < plain.r.solari, 'a clean name is worth nothing')
  // no purse at the gate: written down, nobody is stuck there
  const x = signed(R, 'caladan', { rice: 4 })
  R.chrGo(x.d, x.t, false, CALM, 1, 0)
  x.t.state = 'customs'
  const unpaid = R.chrCustoms(x.d, x.t, 'declare', '', 0)
  assert.strictEqual(unpaid.why, '')
  assert(x.o.debt > 0 && x.t.state == 'road')
  assert.strictEqual(unpaid.owed, x.o.debt, 'the gate does not say what it wrote down')
}

// ---------- the merchants ----------
// One merchant for so many voyages of so many minutes. style: { load(port, R, o), gate, deal, care (crates lost on the road), news(i) }
function career(R, style, voyages, minutes, purse) {
  const d = R.chrNew(), book = {}, log = []
  let now = 0, port = style.from || 'caladan', worst = purse
  for (let i = 0; i < voyages; i++) {
    const day = Math.floor(now / DAY) + 1, before = purse - R.chrPerson(d, 'a').debt, o = R.chrPerson(d, 'a'), news = style.news ? style.news(i) : CALM
    assert.strictEqual(R.chrSign(d, 'a', 'A', port, now), '')
    const t = d.trips[0]
    style.load(port, t, R, (k, n) => { for (let j = 0; j < n; j++) if (R.chrPack(t, k, 1)) return }, purse, o, k => R.tradeShare(book, 'a', k, now))
    // something is kept for the gate; a purse too thin buys less, then buys on credit; one who already owes carries for the Guild
    const poor = purse < 60
    while (R.chrBill(t) > (poor ? R.CHR.credit : Math.max(60, purse - (style.keep || 60))) && R.chrCrates(t) > 1) R.chrPack(t, CARGO.filter(k => t.load[k] > 0)[0], -1)
    const credit = purse < R.chrBill(t)
    if (credit && o.debt > 0) assert.strictEqual(R.chrErrand(d, t), '')
    const why = R.chrGoCheck(d, t, credit, purse)
    if (why) return { log, stuck: why, purse, o, d }
    const knew = R.chrKnows(o, t.to)
    R.chrGo(d, t, credit, news, day, now)
    if (!t.credit) purse -= t.cost
    const inc = R.CHR_INCIDENTS[t.incident], pick = (style.answers || {})[t.incident] || inc[0]
    let r = R.chrAnswer(d, t, pick, purse, 1)
    if (r.why) r = R.chrAnswer(d, t, inc[inc.length - 1], purse, 1)
    purse -= r.solari
    t.state = 'customs'
    const how = style.gate(t, R, o, knew)
    let c = R.chrCustoms(d, t, how[0], how[1], purse)
    if (c.why) c = R.chrCustoms(d, t, 'declare', '', purse)
    purse -= c.solari
    for (let j = 0, all = style.half ? Math.floor(R.chrCrates(t) / 2) : 0; j < all; j++) R.chrFell(t, 'a')
    let kind = 'end'
    if (c.end || !R.chrCrates(t)) purse += R.chrRepay(o, R.chrBack(d, t, c.end ? 0.75 : 0.5), t.credit).kept
    else {
      kind = t.incident + '/' + how[0]
      const s = R.chrSettle(d, t, style.deal == 'gift' && R.chrMet(R.chrNeed(o, t.to), t) ? 'gift' : style.deal == 'full' ? 'full' : 'fair', book, now)
      if (s.step) kind += '/chapter'
      purse += R.chrRepay(o, s.income, t.credit).kept
    }
    assert.strictEqual(d.trips.length, 0, 'a voyage is left behind')
    assert(purse >= 0 && o.debt >= 0, 'money below nothing')
    log.push({ net: purse - o.debt - before, kind, port, debt: o.debt })
    worst = Math.min(worst, purse)
    now += minutes * 1200
    port = R.CHR_PORTS[port].to
  }
  return { log, stuck: '', purse, o: R.chrPerson(d, 'a'), d }
}
const mix = (port, t, R, add) => { if (port == 'caladan') { add('rice', 4); add('fur', 4) } else { add('fur', 4); add('shigawire', 3) } }
// the best the prices of the day allow: the crate that leaves the most, one after the other
const greedy = (port, t, R, add, purse, o, share) => {
  const sh = {}
  CARGO.forEach(k => { sh[k] = share(k) })
  for (let i = 0; i < 8; i++) {
    const best = CARGO.filter(k => R.CHR_CARGO[k].from.indexOf(port) >= 0).sort((a, b) => R.CHR_CARGO[b].pay * sh[b] - R.CHR_CARGO[b].cost - R.CHR_CARGO[a].pay * sh[a] + R.CHR_CARGO[a].cost)[0]
    if (i && R.CHR_CARGO[best].pay * sh[best] <= R.CHR_CARGO[best].cost) break
    add(best, 1)
    sh[best] -= 0.08
  }
}
const declare = () => ['declare', '']
const bribe = () => ['bribe', '']
const hideBest = (t, R, o, knew) => ['hide', CARGO.filter(k => t.load[k] > 0 && (!knew || k != t.habit))[0] || CARGO.filter(k => t.load[k] > 0)[0]]
const hideKnowing = (t, R) => ['hide', CARGO.filter(k => t.load[k] > 0 && k != t.habit).sort((a, b) => t.load[a] - t.load[b])[0] || CARGO.filter(k => t.load[k] > 0)[0]]
const per = (log, from, to, minutes) => log.slice(from, to).reduce((n, x) => n + x.net, 0) / (Math.min(log.length, to) - from) / minutes
function testMerchants(R) {
  const seen = {}
  const styles = {
    honest: { load: greedy, gate: declare, deal: 'full', answers: { guest: 'hand', cold: 'water', box: 'refuse', weight: 'tell' } },
    hard: { load: greedy, gate: bribe, deal: 'full', answers: { guest: 'hand', cold: 'water', box: 'take', weight: 'keep' } },
    hidden: { load: greedy, gate: hideKnowing, deal: 'full', answers: { guest: 'pay', cold: 'water', box: 'take', weight: 'keep' } },
    kind: { load: mix, gate: bribe, deal: 'gift', answers: { guest: 'hide', cold: 'water', box: 'refuse', weight: 'tell' } }
  }
  CARGO.forEach(k => { styles['only ' + k] = { load: (port, t, R2, add) => { add(k, 8); add('shigawire', 1) }, gate: declare, deal: 'full', answers: styles.honest.answers } })
  Object.keys(styles).forEach(name => {
    ;[12, 25].forEach(minutes => {
      const c = career(R, styles[name], 40, minutes, 400)
      assert.strictEqual(c.stuck, '', name + ' is stuck')
      seen[name + ' ' + minutes] = [per(c.log, 0, 1, 1), per(c.log, 1, 4, 1), per(c.log, 10, 40, 1)].map(Math.round)
      // a loop never beats a production line: over the long run a minute at the counter is paid less than a minute of work
      const rate = per(c.log, 10, 40, minutes)
      assert(rate < MINUTE, `${name}, ${minutes} min: ${rate.toFixed(1)} solari a minute for ever`)
    })
  })
  // the first voyages are worth the trip for whoever pays attention
  const first = career(R, styles.honest, 3, 25, 400)
  assert(per(first.log, 0, 3, 1) > 40, 'an honest merchant earns nothing: ' + JSON.stringify(first.log))
  // no cargo pays for ever without a risk: declared, sold at once, each one ends under the price of the time
  CARGO.forEach(k => assert(seen['only ' + k + ' 12'][2] < 12 * MINUTE / 2, k + ' pays for ever ' + seen['only ' + k + ' 12']))
  // under an embargo the honest one is turned back and loses, the other one runs a risk or pays for it
  const shut = i => ({ embargo: ['atreides', 'harkonnen'], works: [], market: 'normal', rich: '' })
  const turned = career(R, Object.assign({}, styles.honest, { news: shut }), 4, 25, 800)
  assert(turned.log.every(x => x.net < 0), 'an embargo pays the honest merchant')
  const smug = career(R, Object.assign({}, styles.hard, { news: shut, keep: 200 }), 40, 25, 800)
  seen['hard, embargo for ever'] = [per(smug.log, 0, 1, 1), per(smug.log, 1, 4, 1), per(smug.log, 10, 40, 1)].map(Math.round)
  assert(per(smug.log, 0, 2, 1) > per(career(R, styles.hard, 2, 25, 800).log, 0, 2, 1), 'the embargo is worth no detour')
  assert(per(smug.log, 10, 40, 25) < MINUTE, 'an embargo pays for ever')
  // careless: no purse, everything on credit, the hold hidden in the wrong place, half of the load lost. Never without a way out
  const careless = { load: mix, gate: t => ['hide', t.load[t.habit] > 0 ? t.habit : CARGO.filter(k => t.load[k] > 0)[0]], deal: 'full', half: true, answers: { guest: 'hide', cold: 'fur', box: 'take', weight: 'keep' } }
  const c = career(R, careless, 60, 25, 0)
  assert.strictEqual(c.stuck, '', 'the careless one cannot leave any more: ' + c.stuck)
  assert(Math.max(...c.log.map(x => x.debt)) <= R.CHR.credit + 100, 'a debt without a floor ' + Math.max(...c.log.map(x => x.debt)))
  assert(c.log.filter(x => x.debt == 0).length >= 3, 'the debt is never paid back ' + JSON.stringify(c.log.map(x => x.debt)))
  // from the worst debt, errands alone, each delivered with one crate
  const w = R.chrNew(), o = R.chrPerson(w, 'a')
  o.debt = 260
  let trips = 0
  for (; o.debt > 0 && trips < 50; trips++) {
    R.chrSign(w, 'a', 'A', 'giedi', 0)
    const t = w.trips[0]
    assert.strictEqual(R.chrErrand(w, t), '')
    assert.strictEqual(R.chrGoCheck(w, t, false, 0), '', 'an errand asks for money')
    R.chrGo(w, t, false, CALM, 1, 0)
    t.state = 'road'
    t.load.shigawire = 1
    R.chrSettle(w, t, 'full', {}, 0)
  }
  assert(o.debt == 0 && trips <= 13, 'the worst debt takes ' + trips)
  seen['careless: debts'] = c.log.map(x => x.debt).slice(0, 12)
  // the four first voyages of one who takes what comes: no two alike
  const four = career(R, styles.kind, 8, 25, 400)
  seen['kind, voyage by voyage'] = four.log.map(x => x.port[0] + ':' + x.kind)
  assert.strictEqual(new Set(four.log.slice(0, 4).map(x => x.kind)).size, 4, 'the fourth voyage is one of the first three')
  assert(four.o.mark.giedi > 0 && four.o.mark.caladan > 0, 'kindness is not seen')
  return seen
}
// The two stories go to their end, by the kind road and by the other, and a lost nephew closes his
function testStory(R) {
  const tell = (deal, gate) => {
    const d = R.chrNew(), o = R.chrPerson(d, 'a')
    let port = 'caladan', n = 0
    while (n < 14 && (o.step.giedi < R.CHR_END || o.step.caladan < R.CHR_END)) {
      R.chrSign(d, 'a', 'A', port, n)
      const t = d.trips[0], need = R.chrNeed(o, t.to)
      if (need && need.k) assert.strictEqual(R.chrPack(t, need.k, need.n), '', 'what is asked cannot be bought: ' + t.to + ' ' + need.k)
      if (port == 'caladan') R.chrPack(t, 'rice', 1)
      if (!R.chrCrates(t)) R.chrPack(t, 'fur', 1)
      R.chrGo(d, t, false, CALM, n + 1, n)
      R.chrAnswer(d, t, R.CHR_INCIDENTS[t.incident][0], 100, 1)
      t.state = 'customs'
      R.chrCustoms(d, t, gate, '', 500)
      const r = R.chrSettle(d, t, deal == 'gift' && !R.chrMet(R.chrNeed(o, t.to), t) ? 'fair' : deal, {}, n)
      assert.strictEqual(r.why, '')
      port = R.CHR_PORTS[port].to
      n++
    }
    return { n, o }
  }
  const kind = tell('gift', 'bribe'), coin = tell('full', 'bribe'), lost = tell('full', 'declare')
  assert(kind.n >= 6 && kind.n <= 11, 'the story takes ' + kind.n)
  assert(kind.o.step.giedi == 4 && kind.o.step.caladan == 4, 'the story does not end')
  assert(R.chrKnows(kind.o, 'giedi') && R.chrKnows(kind.o, 'caladan'), 'friends say nothing')
  assert(!R.chrKnows(Object.assign({}, coin.o, { tip: false }), 'giedi'), 'a customer is told as much as a friend')
  assert.strictEqual(lost.o.mark.giedi <= -8, true, 'the son taken at the gate is forgotten ' + lost.o.mark.giedi)
  return { kind: kind.n, coin: coin.n, lost: lost.n }
}

// ---------- 2. the voyages on the false server ----------
const PORT = { caladan: { dim: 'dune:caladan', x: 0, z: 0 }, giedi: { dim: 'dune:giedi_prime', x: 3000, z: 500 } }
const FILES = ['dune_charter.js', 'dune_charter_engine.js', 'dune_leaders_engine.js', 'dune_trade_engine.js', 'dune_war_engine.js']
const VOYAGE_TEXT = JSON.parse(read('../assets/dune_voyages/lang/en_us.json'))
const NAMES = ['chrGet', 'chrMem', 'chrOf', 'chrPerson', 'chrFolk', 'chrCrates', 'chrStrain', 'CHR', 'CHR_CARGO']
// the real function of another file, without its events
const take = (file, name) => {
  const lines = read(file).replace(/\r/g, '').split('\n'), at = lines.findIndex(l => new RegExp(`^(function|const) ${name}\\b`).test(l))
  assert(at >= 0, `${name} is no longer in ${file}`)
  let end = at
  if (/\{( *\/\/.*)?$/.test(lines[at])) while (lines[end] != '}') end++
  return lines.slice(at, end + 1).join('\n')
}
const TAKEN = [['dune_front.js', ['frontJson', 'frontKeep', 'frontId', 'frontOnline', 'frontHigh']], ['dune_field.js', ['fieldGive', 'fieldPay']], ['dune_plans.js', ['routesDue', 'routesPay']],
  ['dune_trade.js', ['tradeName', 'tradeLoad', 'tradeNow', 'tradeSave']], ['dune_choam.js', ['choamDay']]]

function start(w) {
  const api = boot(w, FILES, NAMES, {
    DV_PLANETS: { caladan: PORT.caladan, giedi: PORT.giedi }, fieldMem: { owed: false },
    dvStored: (s, key) => ({ x: PORT[key].x, y: 64, z: PORT[key].z }), dvPort: (s, key) => w.noPort ? null : ({ x: PORT[key].x, y: 64, z: PORT[key].z }),
    dvAtTerminal: (s, p, far) => Object.keys(PORT).filter(k => PORT[k].dim == p.dim && Math.hypot(p.x - PORT[k].x, p.z - PORT[k].z) <= far)[0] || null,
    dvSend: (s, p, key) => { p.dim = PORT[key].dim; p.x = PORT[key].x + 2; p.z = PORT[key].z; w.sent = (w.sent || 0) + 1; return true },
    hlBoard: (s, p, key) => { if (!w.liner) return false; p.dim = 'dune:hold'; p.hold = [key, w.tick + 600]; return true },
    dvTellraw: (s, p, parts) => s.runCommandSilent(`tellraw ${p.username} ${JSON.stringify([''].concat(parts))}`),
    FrontPos: function (x, y, z) { this.x = x; this.y = y; this.z = z },
    hlAboard: p => p.hold ? p.hold[0] : '', dvInCombat: (s, p) => !!p.fight, dvBusy: () => false, dvTravelOpen: () => true, routesOpen: () => true,
    choamEmbargoed: (s, h) => w.shut == h, dvName: k => api0.TR('voyage.dest.' + k)
  })
  var api0 = { TR: api.ctx.TR }
  TAKEN.forEach(([file, names]) => names.forEach(n => vm.runInContext(take(file, n), api.ctx, { filename: file })))
  const s = api.s, plain = s.runCommandSilent, inDim = (en, dim) => en.dim == dim
  const level = dim => ({
    dimension: { toString: () => dim }, isLoaded: q => w.players.some(p => p.dim == dim && Math.hypot(p.x - q.x, p.z - q.z) <= w.view), getBlock: (x, y, z) => ({ id: y < 64 ? 'minecraft:stone' : 'minecraft:air' }),
    getHeight: () => 64, getEntities: () => w.entities.filter(en => inDim(en, dim)), canSeeSky: q => !w.shade, isDay: () => !w.night, isRainingAt: () => !!w.rain
  })
  s.getLevel = level
  w.levelOf = level
  // what the false server does not know: the persons of Easy NPC, their tags and their names
  s.runCommandSilent = text => {
    const m = /^execute in (\S+) positioned (\S+) (\S+) (\S+) run (.*)$/.exec(text)
    if (!m) {
      if (/^tellraw/.test(text)) (JSON.stringify(JSON.parse(text.replace(/^tellraw \S+ /, ''))).match(/"value":"([^"]*)"/g) || []).forEach(b => { const n = /^tellraw (\S+)/.exec(text)[1]; (w.offered[n] = w.offered[n] || []).push(b.slice(9, -1)) })
      return plain(text)
    }
    if (/NaN|undefined|\[object/.test(text)) w.bad.push(text)
    const at = w.entities.filter(en => en.type == 'easy_npc:humanoid' && en.dim == m[1] && Math.hypot(en.x - m[2], en.z - m[4]) <= 2)
    let q
    if ((q = /^easy_npc preset import data dune_peuples:easy_npc\/preset\/humanoid\/(\w+)\.npc\.snbt/.exec(m[5]))) {
      const en = new Entity(w, 'easy_npc:humanoid', +m[2], +m[3], +m[4], ['dune_npc_' + q[1]])
      en.dim = m[1]
      api.join(en)
    } else if ((q = /tag=(\w+),.*\] (add|remove) (\w+)$/.exec(m[5]))) at.filter(en => en.tags.contains(q[1])).forEach(en => q[2] == 'add' ? en.addTag(q[3]) : en.removeTag(q[3]))
    else if ((q = /^data merge entity .*\{CustomName:'(.*)'\}$/.exec(m[5]))) { at.filter(en => en.tags.contains('dune_chr')).forEach(en => { en.named = JSON.parse(q[1]) }) }
    else w.bad.push('unknown command: ' + m[5].slice(0, 80))
  }
  // the commands, as the game would find them
  const node = name => ({ name, kids: [], then(k) { this.kids.push(k); return this }, executes(f) { this.run = f; return this }, requires(f) { this.req = f; return this } })
  let root = null
  api.fire('ServerEvents.commandRegistry', { commands: { literal: node, argument: n => Object.assign(node(n), { arg: true }) }, arguments: { INTEGER: { create: () => 0, getResult: (c, n) => c.args[n] } }, register: r => { root = r } })
  api.run = (p, text) => {
    const words = text.replace(/^\//, '').split(' ')
    assert.strictEqual(words[0], root.name)
    let at = root
    const args = {}
    words.slice(1).forEach(x => {
      const next = at.kids.filter(k => k.name == x)[0] || at.kids.filter(k => k.arg)[0]
      assert(next, 'no such command: ' + text)
      if (next.arg) args[next.name] = Number(x)
      assert(!next.req || next.req({ hasPermission: () => !!p.op }), 'not allowed: ' + text)
      at = next
    })
    assert(at.run, 'nothing behind: ' + text)
    at.run({ source: { player: p }, args })
    seconds(w, api, 1)
  }
  // a button is pressed only when it was shown
  api.click = (p, text) => {
    w.offered[p.username] = []
    api.run(p, '/dune_charter')
    assert((w.offered[p.username] || []).indexOf('/dune_charter ' + text) >= 0, `no button for ${text}: ${w.offered[p.username]}`)
    api.run(p, '/dune_charter ' + text)
  }
  return api
}
function world() { const w = makeWorld(5); w.offered = {}; w.view = 200; return w }
function merchant(w, name, purse) {
  const p = player(w, name, 2, 0)
  Object.assign(p, { dim: 'dune:caladan', items: { 'dune:solari': purse, 'dune:literjon': 2 }, isInWater: () => false, blockPosition: () => ({ x: p.x, y: 64, z: p.z }), isCrouching: () => !!p.crouch })
  Object.defineProperty(p, 'level', { get: () => w.levelOf(p.dim) })
  return p
}
const due = (w, p) => { const a = JSON.parse(w.data.dune_field_owed || '{}'), b = JSON.parse(w.data.dune_pay_due || '{}'); return ((a[p.uuid] || {})['dune:solari'] || 0) + (b[p.uuid] || 0) }
const purseOf = (w, p) => p.items['dune:solari'] + due(w, p)

// One whole voyage from Caladan. between(step, api) may stop the server, throw out the captain or kill them: it returns the server to go on with
function voyage(w, p, between, opt) {
  const o = opt || {}
  let api = start(w), n = 0
  const step = name => { w.step = name; api = between(name, api) || api; api.g = api.ctx.g; check(name) }
  const trip = () => api.g.chrOf(api.g.chrGet(api.s), p.uuid)
  const check = name => {
    const t = trip(), d = api.g.chrGet(api.s)
    assert(d.trips.length <= 2)
    if (t) assert(api.g.chrCrates(t) >= 0 && api.g.chrCrates(t) <= 8, name + ': crates')
    ;['dune:caladan', 'dune:giedi_prime'].forEach(dim => { const folk = w.entities.filter(en => en.dim == dim && en.type == 'easy_npc:humanoid'); assert(folk.length <= 1, `${name}: ${folk.length} persons wait on ${dim}`) })
  }
  const settle = () => { if (p.hold) { seconds(w, api, 31); const key = p.hold[0]; p.hold = null; p.dim = PORT[key].dim; p.x = PORT[key].x + 2; p.z = PORT[key].z } }
  api.click(p, 'sign'); step('signed')
  for (let i = 0; i < 4; i++) api.click(p, 'more rice')
  for (let i = 0; i < 3; i++) api.click(p, 'more fur')
  step('loaded')
  api.click(p, o.credit ? 'credit' : 'go'); step('left')
  settle()
  seconds(w, api, 11); step('incident')
  const t0 = trip()
  assert.strictEqual(t0.incident, 'guest')
  api.click(p, 'answer hide'); step('answered')
  seconds(w, api, 3); step('customs')
  assert.strictEqual(trip().state, 'customs')
  api.click(p, 'bribe'); step('road')
  seconds(w, api, w.view < 150 ? 25 : 2)
  const site = api.g.chrGet(api.s).site.giedi
  assert(site, 'nobody waits anywhere')
  const far = () => Math.hypot(site.x - p.x, site.z - p.z)
  // the rice rests under the sky, the fur in the shade: with both, one stops twice
  let rest = 0, half = false
  while (far() > 6 && n++ < 900) {
    const g = trip().gauge
    if (g.rice > 60) rest = 1
    if (g.fur > 60) rest = 2
    if (rest && g.rice < 12 && g.fur < 20) rest = 0
    if (rest == 1 && g.rice < 12 || rest == 2 && g.fur < 20) rest = g.rice >= 12 ? 1 : g.fur >= 20 ? 2 : 0
    w.shade = rest == 2
    if (!rest) { p.x += (site.x - p.x) / far() * Math.min(WALK, far()); p.z += (site.z - p.z) / far() * Math.min(WALK, far()) }
    seconds(w, api, 1)
    if (!half && far() < 60) { half = true; step('half way') }
  }
  w.shade = false
  seconds(w, api, 6)
  assert.strictEqual(w.entities.filter(en => en.dim == 'dune:giedi_prime' && en.tags.contains('dune_chr')).length, 1, 'one person waits')
  step('arrived')
  seconds(w, api, 6)
  api.click(p, 'gift'); step('sold')
  seconds(w, api, 12)
  return { api, n, trip: trip() }
}
const same = (name, api) => api
// nothing is left once the voyage is over: no person, no voyage, nothing owed
function nothingLeft(w, api, what) {
  assert.strictEqual(w.entities.filter(en => en.type == 'easy_npc:humanoid').length, 0, what + ': somebody still waits')
  assert.strictEqual(api.g.chrGet(api.s).trips.length, 0, what + ': a voyage remains')
  // the false server reads one file of texts; the names of the worlds are in another
  const bad = w.bad.filter(x => !(/^no text: (voyage\..*)/.test(x) && VOYAGE_TEXT['dune.' + x.slice(9)]))
  assert.strictEqual(bad.length, 0, what + ': ' + bad.slice(0, 5).join(' | '))
}
const stop = (w, p) => () => {
  const saved = w.entities.slice()
  w.entities = []; w.later = []
  const api = start(w)
  saved.forEach(en => api.join(en))
  seconds(w, api, 2)
  return api
}
function testVoyages() {
  const plain = (between, opt, purse) => {
    const w = world(), p = merchant(w, 'Ada', purse === undefined ? 500 : purse), r = voyage(w, p, between ? between(w, p) : same, opt)
    nothingLeft(w, r.api, w.step)
    return { w, p, api: r.api, purse: purseOf(w, p), person: clone(r.api.g.chrGet(r.api.s).people[p.uuid]), book: w.data.dune_trade ? JSON.parse(w.data.dune_trade)[p.uuid] : null, n: r.n }
  }
  const base = plain()
  assert(base.purse > 300 && base.purse < 700, 'purse ' + base.purse)
  assert.strictEqual(base.person.step.giedi, 1)
  assert.strictEqual(Object.values(base.book).length, 2, 'the prices do not fall')
  const steps = ['signed', 'loaded', 'left', 'incident', 'answered', 'customs', 'road', 'half way', 'arrived', 'sold']
  // the server stops at each step: same purse, same story, same prices at the end
  steps.forEach(at => {
    const r = plain((w, p) => (name, api) => name == at ? stop(w, p)() : api)
    assert.strictEqual(r.purse, base.purse, 'stop at ' + at + ': ' + r.purse + ' instead of ' + base.purse)
    assert.deepStrictEqual(r.person, base.person, 'stop at ' + at)
  })
  // the captain is cut off for a minute at each step, and comes back where they were
  steps.forEach(at => {
    const r = plain((w, p) => (name, api) => {
      if (name != at) return api
      const all = w.players
      w.players = []
      seconds(w, api, 60)
      w.players = all
      api.fire('PlayerEvents.loggedIn', { player: p, server: api.s })
      seconds(w, api, 2)
      return api
    })
    assert.strictEqual(r.purse, base.purse, 'cut off at ' + at + ': ' + r.purse)
  })
  // a death: on the road one crate falls, before it nothing; the way back to the load is on the card
  ;['answered', 'half way'].forEach(at => {
    const r = plain((w, p) => (name, api) => {
      if (name != at) return api
      const t = api.g.chrOf(api.g.chrGet(api.s), p.uuid), before = api.g.chrCrates(t), x = p.x, z = p.z
      p.alive = false; p.server = api.s
      api.fire('EntityEvents.death', { entity: p, server: api.s }, 'minecraft:player')
      seconds(w, api, 3)
      assert.strictEqual(before - api.g.chrCrates(api.g.chrOf(api.g.chrGet(api.s), p.uuid)), at == 'half way' ? 1 : 0, 'a death at ' + at)
      p.alive = true; p.dim = 'dune:caladan'; p.x = 2; p.z = 0
      seconds(w, api, 2)
      api.click(p, 'back')
      assert.strictEqual(p.dim, 'dune:giedi_prime')
      seconds(w, api, 1)
      if (at == 'half way') { p.x = x; p.z = z; seconds(w, api, 0) }
      return api
    })
    assert(at == 'half way' ? r.purse < base.purse : r.purse == base.purse, 'purse after a death: ' + r.purse)
  })
  // the server shows little ground around a player: the person waits nearer, the voyage goes on
  assert.strictEqual(plain((w, p) => { w.view = 100; return same }).person.step.giedi, 1)
  // two captains for the same port: one person waits for both, and leaves after the second
  const two = plain((w, p) => {
    const bo = merchant(w, 'Bo', 500)
    return (name, api) => {
      if (name == 'loaded') { bo.server = api.s; api.click(bo, 'sign'); api.click(bo, 'more fur'); api.click(bo, 'go') }
      if (name == 'half way') { bo.x = p.x; bo.z = p.z; api.click(bo, 'answer hide'); seconds(w, api, 2); assert.strictEqual(api.g.chrOf(api.g.chrGet(api.s), bo.uuid).state, 'fly', 'customs far from the port') }
      if (name == 'sold') { assert.strictEqual(api.g.chrGet(api.s).trips.length, 1); api.run(bo, '/dune_charter drop'); assert.strictEqual(purseOf(w, bo), 500 - 40 - 20 + 20) }
      return api
    }
  })
  assert.strictEqual(two.purse, base.purse)
  return { purse: base.purse, seconds: base.n }
}
// Around the voyage: credit, two at once, a crew, an embargo, one who gives up, one who never comes back
// A seller reported takes the crate away, refunded: nothing was left on the quay for want of room
function testReport() {
  const w = world(), a = merchant(w, 'Ada', 500), api = start(w)
  const trip = () => api.g.chrOf(api.g.chrGet(api.s), a.uuid)
  api.click(a, 'sign'); api.click(a, 'more rice'); api.click(a, 'go')
  trip().incident = 'weight'
  seconds(w, api, 3)
  api.run(a, '/dune_charter answer report')
  assert.strictEqual(api.g.chrCrates(trip()), 0)
  assert(a.told.indexOf('chr.quay') < 0, 'a reported crate is not "left on the quay"')
}
function testAround() {
  let w = world(), a = merchant(w, 'Ada', 0), b = merchant(w, 'Bo', 500), c = merchant(w, 'Cy', 500), api = start(w)
  const trip = p => api.g.chrOf(api.g.chrGet(api.s), p.uuid), person = p => api.g.chrPerson(api.g.chrGet(api.s), p.uuid)
  api.click(a, 'sign')
  api.click(a, 'more rice'); api.click(a, 'more rice')
  api.run(a, '/dune_charter go')
  assert.strictEqual(a.told[a.told.length - 1], 'chr.no.money')
  assert.strictEqual(trip(a).state, 'load')
  api.click(b, 'join ' + trip(a).id)
  api.click(a, 'credit')
  assert.strictEqual(a.items['dune:solari'], 0)
  assert.strictEqual(person(a).debt, 2 * 40 + 2 * api.g.CHR.fee)
  assert(a.dim == 'dune:giedi_prime' && b.dim == 'dune:giedi_prime', 'the crew stays on the quay')
  api.click(c, 'sign')
  const late = merchant(w, 'Di', 500)
  late.server = api.s
  api.run(late, '/dune_charter sign')
  assert.strictEqual(late.told[late.told.length - 1], 'chr.no.full')
  assert.strictEqual(api.g.chrGet(api.s).trips.length, 2)
  // only the captain decides, and one hand at a time
  api.run(b, '/dune_charter answer hand')
  assert.strictEqual(b.told[b.told.length - 1], 'chr.no.captain')
  api.click(a, 'answer hand')
  seconds(w, api, 3)
  api.click(a, 'declare')
  assert(person(a).debt > 120, 'a duty that nobody pays')
  assert(a.told.includes('chr.owed'), 'the captain is not told that the duty went to the debt')
  assert.strictEqual(trip(a).state, 'road')
  api.click(b, 'carry rice')
  assert.strictEqual(trip(a).hands.rice, b.uuid)
  seconds(w, api, 2)
  const site = api.g.chrGet(api.s).site.giedi
  a.x = site.x + 3; a.z = site.z
  api.run(a, '/dune_charter full')
  assert.strictEqual(a.told[a.told.length - 1], 'chr.no.hands', 'sold without the carrier')
  b.x = site.x; b.z = site.z + 3
  seconds(w, api, 7)
  const owed = person(a).debt
  api.click(a, 'gift')
  assert.strictEqual(trip(a), null)
  assert(person(a).debt <= owed && b.items['dune:solari'] >= 500)
  seconds(w, api, 12)
  // one who owes carries for the Guild: no coin asked, the debt goes down, nothing is earned
  assert(person(a).debt > 0, 'the test needs a debt')
  const before = person(a).debt, had = purseOf(w, a)
  a.dim = 'dune:giedi_prime'; a.x = PORT.giedi.x; a.z = PORT.giedi.z
  api.click(a, 'sign'); api.click(a, 'errand'); api.click(a, 'go')
  assert.strictEqual(a.dim, 'dune:caladan')
  seconds(w, api, 11)
  const first = (R => R.CHR_INCIDENTS[trip(a).incident])(engine())
  api.click(a, 'answer ' + first[0])
  seconds(w, api, 3)
  api.click(a, 'declare')
  seconds(w, api, 2)
  const home = api.g.chrGet(api.s).site.caladan
  a.x = home.x + 2; a.z = home.z
  seconds(w, api, 6)
  api.click(a, 'full')
  assert(person(a).debt < before, 'an errand pays nothing back')
  assert(purseOf(w, a) <= had, 'an errand is a wage')
  seconds(w, api, 12)
  // given up before the departure: nothing taken; after it: half of the goods, no more
  api.run(c, '/dune_charter drop')
  assert.strictEqual(purseOf(w, c), 500)
  nothingLeft(w, api, 'around')
  Object.assign(c, { dim: 'dune:caladan', x: 2, z: 0 })
  api.click(c, 'sign'); api.click(c, 'more rice'); api.click(c, 'more fur')
  c.fight = true
  api.run(c, '/dune_charter go')
  assert(trip(c).state == 'load' && purseOf(w, c) == 500, 'left in the middle of a fight')
  c.fight = false
  w.noPort = true
  api.run(c, '/dune_charter go')
  assert(trip(c).state == 'load' && purseOf(w, c) == 500, 'paid for a port that is not there')
  w.noPort = false
  // pressed twice in the same second: paid once
  for (let i = 0; i < 2; i++) api.run(c, '/dune_charter go')
  assert.strictEqual(purseOf(w, c), 500 - 80 - api.g.CHR.fee)
  api.run(c, '/dune_charter drop')
  assert.strictEqual(purseOf(w, c), 500 - 80 - api.g.CHR.fee + 40)
  nothingLeft(w, api, 'given up')
  // under an embargo: declared, the ship is turned back; the price is told before the departure
  w.shut = 'harkonnen'
  Object.assign(c, { dim: 'dune:caladan', x: 2, z: 0 })
  c.items['dune:solari'] = 500; w.data.dune_field_owed = '{}'
  api.click(c, 'sign'); api.click(c, 'more rice'); api.click(c, 'more rice'); api.click(c, 'go')
  seconds(w, api, 11)
  api.click(c, 'answer ' + engine().CHR_INCIDENTS[trip(c).incident].slice(-1)[0])
  seconds(w, api, 3)
  assert(trip(c).banned)
  api.click(c, 'declare')
  assert.strictEqual(trip(c), null)
  assert(purseOf(w, c) < 500, 'turned back with a profit')
  assert(c.told.includes('chr.turned') && !c.told.includes('chr.turned.empty'), 'a load turned back is not said')
  w.shut = ''
  nothingLeft(w, api, 'embargo')
  // the captain never comes back: the voyage ends by itself, sold to the Guild, the place is free, the money waits
  Object.assign(c, { dim: 'dune:caladan', x: 2, z: 0 })
  api.click(c, 'sign'); api.click(c, 'more rice'); api.click(c, 'go')
  seconds(w, api, 11)
  api.click(c, 'answer ' + engine().CHR_INCIDENTS[trip(c).incident].slice(-1)[0])
  seconds(w, api, 3)
  if (trip(c).state == 'customs') api.click(c, 'declare')
  seconds(w, api, 2)
  const site2 = api.g.chrGet(api.s).site.giedi
  c.x = site2.x + 20; c.z = site2.z
  seconds(w, api, 6)
  assert.strictEqual(w.entities.filter(en => en.tags.contains('dune_chr')).length, 1)
  w.players = [a, b]
  w.tick += api.g.CHR.idle
  seconds(w, api, 90)
  assert.strictEqual(api.g.chrGet(api.s).trips.length, 0, 'a lost captain keeps a place for ever')
  w.players = [a, b, c]
  Object.assign(c, { x: site2.x + 20, z: site2.z })
  api.fire('PlayerEvents.loggedIn', { player: c, server: api.s })
  seconds(w, api, 20)
  nothingLeft(w, api, 'never came back')
  testEmptyHold()
}
// under an embargo with nothing left in the hold: no load is turned back, and none is said to be
function testEmptyHold() {
  const w = world(), api = start(w), c = merchant(w, 'Cy', 500), trip = () => api.g.chrOf(api.g.chrGet(api.s), c.uuid)
  w.shut = 'harkonnen'
  api.click(c, 'sign'); api.click(c, 'more rice'); api.click(c, 'go')
  seconds(w, api, 11)
  api.click(c, 'answer ' + engine().CHR_INCIDENTS[trip().incident].slice(-1)[0])
  seconds(w, api, 3)
  assert(trip().banned)
  const seen = () => { c.told = []; w.offered[c.username] = []; const names = [], plain = api.s.runCommandSilent; api.s.runCommandSilent = x => { names.push(x); return plain(x) }; api.run(c, '/dune_charter'); api.s.runCommandSilent = plain; return c.told.join(' ') + ' ' + names.join(' ') }
  const full = seen()
  assert(/chr\.gate\.banned( |$)/.test(full) && /chr\.b\.turn"/.test(full), 'a load is not told of the embargo')
  CARGO.forEach(k => { trip().load[k] = 0 })
  const bare = seen()
  assert(/chr\.gate\.banned\.empty/.test(bare) && !/chr\.gate\.banned( |$)/.test(bare), 'the gate speaks of goods to an empty hold')
  assert(/chr\.b\.turn\.empty"/.test(bare) && !/chr\.b\.turn"/.test(bare), 'the button speaks of goods to an empty hold')
  api.click(c, 'declare')
  assert.strictEqual(trip(), null)
  assert(c.told.includes('chr.turned.empty') && !c.told.includes('chr.turned'), 'an empty hold is said to be turned back')
  nothingLeft(w, api, 'empty hold')
}

// The amount on the screen is the amount paid: three crates, whatever the way of selling
function testPrices() {
  ;['full', 'fair', 'gift'].forEach(how => ['', 'tell'].forEach(short => [false, true].forEach(box => {
    const w = world(), api = start(w), c = merchant(w, 'Cy', 900), trip = () => api.g.chrOf(api.g.chrGet(api.s), c.uuid)
    const screen = [], paid = [], tell = c.tell, plain = api.s.runCommandSilent
    c.tell = t => { if (t.key == 'chr.paid') paid.push(Number(t.args[0])); return tell.call(c, t) }
    api.s.runCommandSilent = text => { if (/^tellraw/.test(text)) JSON.parse(text.replace(/^tellraw \S+ /, '')).forEach(x => { if (x.translate) screen.push(x) }); return plain(text) }
    const last = key => screen.filter(x => x.translate == 'dune.chr.' + key).slice(-1)[0]
    api.click(c, 'sign')
    // before the departure: the next crate is said to be cheaper than the one before
    const offers = [0, 1, 2].map(() => { const x = Number(screen.filter(y => y.translate == 'dune.chr.row' && /rice/.test(JSON.stringify(y.with[0]))).slice(-1)[0].with[3]); api.click(c, 'more rice'); return x })
    assert(offers[0] > offers[1] && offers[1] > offers[2], 'the load card promises the first price for every crate: ' + offers)
    api.click(c, 'go')
    const t = trip()
    Object.assign(t, { state: 'road', incident: '', short, secrets: box ? ['box'] : [] })
    seconds(w, api, 2)
    const site = api.g.chrGet(api.s).site.giedi
    c.x = site.x + 2; c.z = site.z
    api.run(c, '/dune_charter')
    const lines = screen.filter(x => x.translate == 'dune.chr.price').slice(-1)[0], button = last('b.' + how), had = c.items['dune:solari']
    assert(lines && button, 'no price on the screen')
    const said = Number(button.with[button.with.length - 1])
    if (how != 'gift') assert.strictEqual(Number(lines.with[how == 'full' ? 2 : 3]) + (box ? api.g.CHR.box : 0), said, 'the line and the button differ')
    if (how == 'full' && !short) assert.strictEqual(Number(lines.with[2]), offers.reduce((a, b) => a + b, 0), 'the load card and the buyer differ')
    api.click(c, how)
    assert.strictEqual(paid[0], said, `announced ${said}, paid ${paid[0]} (${how})`)
    assert.strictEqual(c.items['dune:solari'] - had, said, 'the purse did not get what was announced')
  })))
}
// A count of one must read well: no text sets a number beside a noun in the plural. Keys: where the count stands among the arguments.
const COUNTS = { 'chr.need': 1, 'chr.price': 1, 'chr.b.gift': 0, 'chr.gone': 0, 'chr.gone.credit': 0, 'chr.way': 0, 'chr.bar.way': 0, 'chr.caught': 0, 'lnd.where': 0, 'lnd.bar.cover': 3, 'lnd.no.done': 0, 'lnd.fell': 0 }
function testCounts() {
  const langs = 'en_us de_de es_es fr_fr it_it pl_pl pt_br ru_ru'.split(' ')
  langs.forEach(l => {
    const text = JSON.parse(read('../assets/dune/lang/' + l + '.json'))
    Object.keys(COUNTS).forEach(k => {
      const parts = text['dune.' + k].split('%s'), after = parts[COUNTS[k] + 1]
      assert(!/^\)? (?!x )[^\W\d_]{2,}/.test(after.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) && !/^ [\u0400-\u04ff]{2,}/.test(after), `${l} ${k}: a number before a noun: ${text['dune.' + k]}`)
    })
  })
}

// ---------- 3. the same checks on broken scripts: each defect must be seen ----------
const DEFECTS = [
  ['a third voyage', 'dune_charter_engine.js', /d\.trips\.length >= CHR\.trips/, 'false'],
  ['the prices never fall', 'dune_charter_engine.js', 'share - TRADE_RULE.fall', 'share'],
  ['the fur does not fear the sun', 'dune_charter_engine.js', '&& !at.wet ? 5 : -8', '&& !at.wet ? -8 : -8'],
  ['the rice rests as it walks', 'dune_charter_engine.js', 'at.moved > 0.5 ? 5', 'at.moved > 0.5 ? -5'],
  ['running does not harm the wire', 'dune_charter_engine.js', 'at.moved > 5 ? 8', 'at.moved > 5 ? 1'],
  ['the embargo lets everybody in', 'dune_charter_engine.js', 'if (t.banned) { out.end = true', 'if (false) { out.end = true'],
  ['an empty hold is turned back like a load', 'dune_charter.js', "(chrCrates(t) ? TR('chr.turned') : TR('chr.turned.empty'))", "TR('chr.turned')"],
  ['the inspector finds nothing', 'dune_charter_engine.js', 'if (seen) {', 'if (false) {'],
  ['the screen counts every crate at the first price', 'dune_charter.js', 'String(full.by[k]), String(fair.by[k])', "String(t.load[k] * chrPrice(o, t, k, 'full', tradeShare(book, t.owner, k, now))), String(fair.by[k])"],
  ['the button promises the first price', 'dune_charter.js', 'String(full.all)', "String(CHR_KEYS.reduce((n, k) => n + t.load[k] * chrPrice(o, t, k, 'full', tradeShare(book, t.owner, k, now)), 0))"],
  ['the gift is counted as sold', 'dune_charter.js', "String(chrQuote(o, t, 'gift', book, now).all)", 'String(full.all)'],
  ['looking at the price lowers it', 'dune_charter_engine.js', 'JSON.parse(JSON.stringify(book))', 'book'],
  ['the load card promises the first price', 'dune_charter_engine.js', ' - t.load[k] * TRADE_RULE.fall), demand', '), demand'],
  ['the gate turns back an empty hold', 'dune_charter.js', "'chr.gate.banned' + bare", "'chr.gate.banned'"],
  ['the button turns back an empty hold', 'dune_charter.js', "'chr.b.turn' + bare", "'chr.b.turn'"],
  ['one crates', '../assets/dune/lang/en_us.json', 'Crates loaded: %s. Paid', '%s crates loaded. Paid'],
  ['always the same incident', 'dune_charter_engine.js', 'return fit[0]', "return 'guest'"],
  ['the debt is not written', 'dune_charter_engine.js', 'if (t.credit) o.debt += t.cost', ''],
  ['an errand pays nothing back', 'dune_charter_engine.js', 'o.debt -= out.cleared', ''],
  ['the debt closes the errands', 'dune_charter_engine.js', 't.errand ? 0 : chrCost', 'false ? 0 : chrCost'],
  ['a story that stands still', 'dune_charter_engine.js', 'if (met) { o.step[t.to]++', 'if (met) { o.step[t.to] += 0'],
  ['the load is never paid', 'dune_charter.js', "if (!t.credit && t.cost > 0) dvTake(p, 'dune:solari', t.cost, 'charter')", ''],
  ['the voyage stays after the sale', 'dune_charter_engine.js', 'd.trips = d.trips.filter(x => x !== t)', 'd.trips = d.trips'],
  ['nothing is saved', 'dune_charter.js', "const chrPut = s => frontKeep(s, 'dune_charter', chrMem.d)", 'const chrPut = s => {}'],
  ['the persons are never taken away', 'dune_charter.js', 'const chrSweepLater = s => { s.scheduleInTicks(100, () => chrPeople(s)) }', 'const chrSweepLater = s => {}'],
  ['sold without the carrier', 'dune_charter.js', '!(q && chrClose(s, q, t))', 'false'],
  ['a death costs nothing', 'dune_charter_engine.js', "if (t.state != 'road' || !k) return ''", "return ''"],
  ['a lost captain keeps the place', 'dune_charter_engine.js', 'now - t.last > CHR.idle ||', '']
]

function all() {
  const R = engine()
  testRules(R)
  const gestures = testRoad(R)
  testChoices(R)
  const merchants = testMerchants(R), story = testStory(R), voyage = testVoyages()
  testReport()
  testAround()
  testPrices()
  testCounts()
  return { gestures, merchants, story, voyage }
}
const seen = all()
console.log('walk of 130 blocks, [seconds, crates lost] with the right gesture then running:', JSON.stringify(seen.gestures))
console.log('merchants, solari per voyage [first, 2 to 4, 11 to 40]:')
Object.keys(seen.merchants).forEach(k => console.log('  ' + k + ': ' + JSON.stringify(seen.merchants[k])))
console.log('voyages until both stories end:', JSON.stringify(seen.story), ' a whole voyage on the false server:', JSON.stringify(seen.voyage))
// The buttons that load a crate are gathered in one window, away from their line: each one names its goods, in every language
{
  const src = read('dune_charter.js')
  ;['more', 'less'].forEach(q => assert(src.indexOf(`'/dune_charter ${q} ' + k, chrGoods(k))`) >= 0, `the ${q} buttons of the hold are all alike`))
  'en_us de_de es_es fr_fr it_it ja_jp ko_kr pl_pl pt_br ru_ru zh_cn'.split(' ').forEach(l => {
    const text = JSON.parse(read('../assets/dune/lang/' + l + '.json'))
    ;['more', 'less'].forEach(q => assert(text['dune.chr.b.' + q].indexOf('%s') > 0, `${l}: the ${q} button does not name its goods`))
  })
}
const real = fs.readFileSync
let missed = 0
DEFECTS.forEach(([name, file, from, to]) => {
  const src = read(file)
  assert(from instanceof RegExp ? from.test(src) : src.indexOf(from) >= 0, `defect "${name}": the line has changed in ${file}`)
  fs.readFileSync = (path, ...a) => String(path).replace(/\\/g, '/').endsWith('/' + file.replace('../', '')) ? src.replace(from, () => to) : real(path, ...a)
  let caught = ''
  try { all() } catch (x) { caught = String(x.message).split('\n')[0] } finally { fs.readFileSync = real }
  if (!caught) missed++
  if (process.argv[2] == '-v' || !caught) console.log(`  defect "${name}": ${caught || 'NOT SEEN'}`)
})
assert.strictEqual(missed, 0, missed + ' defects not seen')
console.log(`charter ok, ${DEFECTS.length} defects put back and all seen`)
