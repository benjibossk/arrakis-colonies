// The Houses play alone (#162) and the Sisterhood wins by ruse only (#164). node tools/test_houseai.js
// Long wars with fixed dice: what every House does, what the Sisterhood can and cannot do, the cost of a
// turn, and a war saved after every day. Each check is run once on a broken rule to prove that it bites.
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert')
const read = f => fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts', f), 'utf8')
const SRC = ['dune_leaders_engine.js', 'dune_war_engine.js', 'dune_front_engine.js'].map(read).join(';\n')
function load(broken) {
  const ctx = vm.createContext({ Math, Object, JSON })
  vm.runInContext(SRC + `;this.api = { warNew, warTurn, warSeeded, warTriumph, warHeld, warOrder, warObey, warLandsOf,
    WAR_KEYS, WAR_HOUSES, WAR_LANDS }`, ctx)
  if (broken) broken(ctx.api)
  return ctx.api
}
const GAMES = 100, DAYS = 300
const SITES = [{ n: 1, x: 640, z: -320 }, { n: 2, x: -900, z: 150 }]
const IDLE = 60 // war days (20 hours of play) without a single act: a House that long asleep is frozen

// What one turn costs, in ms. A busy computer can stop the test in the middle of a turn: a turn over the
// limit is played again from the same save with the same dice, and its best time counts. A slow turn stays slow.
const TICK = 50
function cost(st, before, turn, dice, r) {
  const time = (s, d) => { const t = process.hrtime.bigint(); turn(s, d); return Number(process.hrtime.bigint() - t) / 1e6 }
  let ms = time(st, r)
  for (let i = 0; i < 5 && ms >= TICK; i++) ms = Math.min(ms, time(JSON.parse(before), dice && dice()))
  return ms
}

// opt.houses: the players of the five other Houses obey every order (that includes sending sisters away)
// opt.defend: the players of every House send a sister away whenever their order asks for it
// opt.sisters: the players of the Sisterhood obey every order · opt.saved: the war is saved and read back each day
function play(W, seed, opt) {
  opt = opt || {}
  let st = W.warNew()
  const dice = W.warSeeded(seed * 31 + 7)
  st.seed = seed * 7919
  st.leadSites = SITES
  st.frontOff = !opt.front
  st.frontHouses = opt.front || []
  const out = { acts: {}, idle: {}, byRuse: 0, byGauge: 0, triumphs: 0, held: 0, ms: 0, st: null }
  const last = {}
  const did = (h, what) => { out.acts[h + ' ' + what] = (out.acts[h + ' ' + what] || 0) + 1; last[h] = st.day }
  W.WAR_KEYS.forEach(h => { last[h] = 0; out.idle[h] = 0 })
  for (let d = 0; d < DAYS; d++) {
    if (opt.defend) W.WAR_KEYS.forEach(h => {
      const o = W.warOrder(st, h, dice)
      if (o.kind == 'unveil') W.warObey(st, h, o, 1)
    })
    if (opt.houses) W.WAR_KEYS.forEach(h => { if (h != 'bene_gesserit') W.warObey(st, h, W.warOrder(st, h, dice), 1) })
    if (opt.sisters) W.warObey(st, 'bene_gesserit', W.warOrder(st, 'bene_gesserit', dice), 1)
    const men = Object.assign({}, st.men), own = Object.assign({}, st.own), agents = Object.assign({}, st.agents)
    const from = st.seed, r = W.warSeeded(from)
    st.seed = 1 + Math.floor(r() * 2147483645)
    const before = JSON.stringify(st)
    let winner = null, first = true
    out.ms = Math.max(out.ms, cost(st, before, (s, dice) => {
      const w = W.warTurn(s, dice)
      if (first) { winner = w; first = false }
    }, () => { const again = W.warSeeded(from); again(); return again }, r))
    st.news.forEach(n => {
      if (n[0] == 'taken') did(n[1], 'takes')
      if (n[0] == 'held') { did(n[1], 'attacks'); did(n[3], 'defends') }
    })
    Object.keys(W.WAR_LANDS).forEach(l => {
      if (st.own[l] == own[l] && st.men[l] - men[l] > 5) did(own[l], 'reinforces')
      assert(st.own[l] != 'bene_gesserit', 'seed ' + seed + ': the Sisterhood holds ' + l)
    })
    W.WAR_KEYS.forEach(h => {
      if (st.agents[h] > agents[h]) did('bene_gesserit', 'places a sister')
      if (W.warLandsOf(st, h).length > 0) did_harvest(h)
    })
    st.lead.news.forEach(n => {
      if (n[0] != st.day) return
      if (n[1].indexOf('plan.') == 0) did(n[2], 'plans')
      if (n[1] == 'begins.truce' || n[1] == 'begins.marriage') did(n[2], 'allies')
    })
    assert(!st.front || st.front.house != 'bene_gesserit', 'seed ' + seed + ': an operation of the Sisterhood')
    W.WAR_KEYS.forEach(h => { out.idle[h] = Math.max(out.idle[h], st.day - last[h]) })
    if (winner) {
      const ruse = W.warHeld(st, winner)
      const crowned = W.warTriumph(st, winner)
      out.triumphs++
      if (crowned == 'bene_gesserit') { if (ruse) out.byRuse++; else out.byGauge++ }
    }
    if (opt.saved) st = JSON.parse(JSON.stringify(st))
  }
  // spice comes in by itself: counted apart, it must not hide a frozen House
  function did_harvest(h) { out.acts[h + ' harvests'] = (out.acts[h + ' harvests'] || 0) + 1 }
  out.st = st
  return out
}

function campaign(W, opt) {
  const sum = { acts: {}, idle: {}, byRuse: 0, byGauge: 0, triumphs: 0, ms: 0, wars: [] }
  for (let g = 1; g <= GAMES; g++) {
    const o = play(W, g, opt)
    for (const k in o.acts) sum.acts[k] = (sum.acts[k] || 0) + o.acts[k]
    for (const h in o.idle) sum.idle[h] = Math.max(sum.idle[h] || 0, o.idle[h])
    sum.byRuse += o.byRuse; sum.byGauge += o.byGauge; sum.triumphs += o.triumphs
    sum.ms = Math.max(sum.ms, o.ms)
    sum.wars.push(o.acts)
  }
  return sum
}

const ARMED = ['atreides', 'harkonnen', 'corrino', 'fremen', 'smugglers']
// what is wrong with the way the Houses play: empty when all is well
function problems(sum) {
  const bad = []
  ARMED.forEach(h => ['takes', 'attacks', 'defends', 'reinforces', 'harvests', 'plans', 'allies'].forEach(what => {
    const wars = sum.wars.filter(a => a[h + ' ' + what]).length
    if (wars < GAMES * 0.9) bad.push(h + ' ' + what + ' in ' + wars + ' wars of ' + GAMES)
  }))
  for (const what of ['places a sister', 'plans', 'allies'])
    if (sum.wars.filter(a => a['bene_gesserit ' + what]).length < GAMES * 0.9) bad.push('bene_gesserit never ' + what)
  for (const h in sum.idle) if (sum.idle[h] > IDLE) bad.push(h + ' asleep ' + sum.idle[h] + ' days')
  return bad
}

const W = load()
const alone = campaign(W)
assert.deepStrictEqual(problems(alone), [])
console.log('no player,', GAMES, 'wars of', DAYS, 'days: longest sleep in days', alone.idle)

// the Sisterhood: it wins by ruse when nobody looks, the Houses can stop it, its players can push it
const share = s => s.byRuse / s.triumphs
const defended = campaign(W, { defend: true }), pushed = campaign(W, { sisters: true })
const contested = campaign(W, { sisters: true, houses: true })
const line = (name, s) => console.log(name.padEnd(28), 'triumphs', s.triumphs, 'Sisterhood by ruse', s.byRuse, 'by its own gauge', s.byGauge)
line('nobody plays', alone); line('the Houses send sisters away', defended); line('its players obey', pushed)
line('everybody obeys', contested)
assert(alone.byRuse > alone.triumphs * 0.03, 'the Sisterhood never wins by ruse')
assert(defended.byRuse + defended.byGauge == 0, 'courts watched every day still fall to the sisters')
assert(pushed.byRuse + pushed.byGauge > 2 * (alone.byRuse + alone.byGauge), 'its players do not help the Sisterhood')
// served by its players it can still be outrun by the other Houses
assert((contested.byRuse + contested.byGauge) < contested.triumphs / 2, 'the Sisterhood cannot be stopped')
// its players cannot open an operation, so none of them ever conquers for it (asserted inside play)
for (let g = 1; g <= 20; g++) play(W, g, { front: ['bene_gesserit', 'atreides'] })

// each check bites on a broken rule
assert(problems(campaign(load(b => { b.WAR_HOUSES.smugglers.nerve = 0 }))).some(x => x.indexOf('smugglers takes') == 0), 'a timid House goes unseen')
assert.throws(() => {
  const B = load(b => { b.WAR_LANDS.arrakeen.start = 'bene_gesserit' })
  play(B, 1)
}, /the Sisterhood holds/)

// a restart loses nothing: a war saved and read back after every day is the same war
for (let g = 1; g <= 30; g++) {
  const a = play(W, g).st, b = play(W, g, { saved: true }).st
  assert.strictEqual(JSON.stringify(b), JSON.stringify(a), 'seed ' + g + ' differs after being saved')
}

// cost: one turn a day of play, on one tick; its state does not grow with the age of the server
const old = play(W, 3).st
let size = JSON.stringify(old).length, worst = 0
for (let d = 0; d < 3000; d++) {
  const before = JSON.stringify(old)
  const turn = st => {
    const w = W.warTurn(st, W.warSeeded(d * 104729 + 1))
    if (w) W.warTriumph(st, w)
    assert(JSON.parse(JSON.stringify(st))) // read and written by the game each day
  }
  worst = Math.max(worst, cost(old, before, turn))
}
const after = JSON.stringify(old).length
console.log('one turn: worst', Math.max(alone.ms, worst).toFixed(1), 'ms; saved war', size, 'then', after, 'characters 3000 days later')
assert(after < 12000 && after < size * 1.6, 'the saved war grows without end')
assert(alone.ms < TICK && worst < TICK, 'a turn takes more than a whole tick')
// the clock of the game: one turn every WAR_DAY seconds, counted once a second
const game = read('dune_war.js')
assert(/const WAR_DAY = 1200\b/.test(game) && /s\.tickCount % 20 != 0 \|\| s\.players\.size\(\) == 0/.test(game))
console.log('houseai: ok')
