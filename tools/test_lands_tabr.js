// Sietch Tabr (dune_lands_land_tabr.js, dune_lands_town.js): node tools/test_lands_tabr.js
const assert = require('assert')
const T = require('./lands_town_fake.js')
const FILE = 'dune_lands_land_tabr.js'
const NAMES = 'tabBegin, tabStep, tabAnswer, tabWave, TAB_DEAD, TAB_NEED, TAB_STRAY, TAB_CUP, TAB_BODY'
const load = () => T.rules(FILE, NAMES)
const FETCH = 150 // seconds: more water, in a dry season

function day(R, plan, fact, n, rnd) {
  const op = T.opened(R, 'sietch_tabr', plan, fact, n), w = T.stand()
  R.tabBegin(op)
  let at = 'basin', walk = 0, fetch = FETCH
  for (let s = 0; s < 1200; s++) {
    op.t++
    const busy = () => op.fact == 'dry' && plan == 'pour' && op.debt >= 2 && !op.more
    if (busy() && --fetch <= 0) { op.more = true; w.spent += T.price({ water: 32 }) }
    const want = op.stage == 'out' ? 'dead' : 'basin'
    if (plan == 'carry' && at != want) { walk = Math.round(R.TAB_DEAD / 4); at = want }
    if (plan == 'carry' && walk > 0) walk--
    else if (w.down > 0) w.down--
    else T.clash(op, w, n, 10, rnd)
    const there = plan == 'carry' && walk > 0 ? '' : at
    const out = R.tabStep(op, { basin: there == 'basin' && !busy() ? n : 0, strayed: 0, dead: there == 'dead' ? n : 0 })
    if (out.includes('lost')) return { won: false, gain: T.gain(R, 'sietch_tabr', plan, false, op, w) }
    if (op.asked) { const won = R.tabAnswer(op, 'nothing') == 'won'; return { won, gain: T.gain(R, 'sietch_tabr', plan, won, op, w) } }
  }
  assert.fail('the day never ends')
}

function checks(R, show) {
  const make = (plan, fact) => { const op = T.opened(R, 'sietch_tabr', plan, fact || 'none', 1); R.tabBegin(op); return op }
  const steps = (op, k, x) => { let out = []; for (let i = 0; i < k; i++) out = out.concat(R.tabStep(op, Object.assign({ basin: 0, strayed: 0, dead: 0 }, x))); return out }
  const pour = make('pour')
  assert(!steps(pour, 500).length && pour.debt == 0, 'the water pours itself')
  assert(steps(pour, R.TAB_CUP, { basin: 1 }).includes('cup') && pour.debt == 2)
  // walking away while the cup is poured insults them
  steps(pour, 5, { basin: 1 })
  assert(steps(pour, 1, { strayed: 1 }).includes('come'))
  assert(steps(pour, R.TAB_STRAY, { strayed: 1 }).includes('insult'), 'no insult in walking away')
  // a dry season asks for more
  const dry = make('pour', 'dry')
  steps(dry, 3 * R.TAB_CUP, { basin: 1 })
  assert.strictEqual(dry.debt, 2, 'a dry season changes nothing')
  dry.more = true
  assert(steps(dry, 2 * R.TAB_CUP, { basin: 1 }).includes('ask'))
  // three waves, and a horde is bigger
  const hold = make('hold'), horde = make('hold', 'horde')
  assert(R.tabWave(horde) > 1.5 * R.tabWave(hold), 'a horde is a wave')
  for (let k = 0; k < 3; k++) { steps(hold, 200); assert(hold.foes > 0, 'no wave'); assert(!hold.asked); hold.foes = 0; steps(hold, 1) }
  assert(hold.asked && hold.debt == R.TAB_NEED)
  // each fact weighs on a second plan too
  assert(R.tabWave(make('hold', 'dry')) > R.tabWave(make('hold')), 'thirst draws nobody')
  assert(make('carry', 'horde').foes > 0 && make('carry').foes == 0, 'the way to the dead is empty under a horde')
  const slip = make('pour', 'stalkers')
  assert(steps(slip, R.TAB_CUP, { basin: 1 }).includes('wave') && slip.foes > 0, 'nobody slips in while you pour')
  // carry: the dead are not left behind, and stalkers come twice
  const trip = fact => {
    const op = make('carry', fact)
    let raids = 0, k = 0
    op.foes = 0
    steps(op, 100)
    assert.strictEqual(op.stage, 'out', 'the dead come home alone')
    while (op.debt < 3 && k++ < 500) {
      if (op.foes > 0) { op.foes = 0; raids++ }
      steps(op, 1, op.stage == 'out' ? { dead: 1 } : { basin: 1 })
    }
    assert.strictEqual(op.debt, 3)
    return raids
  }
  assert.strictEqual(trip('none'), 1)
  assert.strictEqual(trip('stalkers'), 2, 'the stalkers stay away')
  // the question: only one answer is not an insult
  const ask = make('pour')
  assert.strictEqual(R.tabAnswer(ask, 'nothing'), 'none', 'an answer before the question')
  steps(ask, 3 * R.TAB_CUP, { basin: 1 })
  assert(ask.asked && steps(ask, 2000).length == 0, 'the question runs out')
  assert.strictEqual(R.tabAnswer(Object.assign({}, ask), 'men'), 'insult')
  assert.strictEqual(R.tabAnswer(Object.assign({}, ask), 'spice'), 'insult')
  assert.strictEqual(R.tabAnswer(Object.assign({}, ask), 'nothing'), 'won')
  const late = make('hold')
  late.t = R.TOWN_LIMIT
  assert(steps(late, 1).includes('lost'), 'the day never ends')
  T.ranks(R, 'sietch_tabr', (p, f, n, rnd) => day(R, p, f, n, rnd), show)
}

// ---------- the game side ----------
const open = (plan, n, seed, fact) => {
  const t = T.open(FILE, 'sietch_tabr', plan, n, seed)
  t.op().fact = fact || 'none'
  t.ready('tab_go')
  return t
}
const fight = t => () => {
  const op = t.op()
  if (!op || op.state != 'fight' || op.asked) return false
  t.strike(1)
  if (op.stage == 'out') t.to(t.spot(70))
  else t.to(op.site)
  return true
}
const solari = t => t.p.items['dune:solari'] || 0
function game() {
  ;['pour', 'hold', 'carry'].forEach((plan, i) => {
    const t = open(plan, 1 + i, 70 + i)
    t.run(700, fight(t))
    assert(t.op() && t.op().asked, plan + ': no question ' + t.p.told.slice(-5))
    t.to(t.op().site)
    t.do('tab_nothing')
    assert(t.w.said.includes('lnd.won'), plan + ': not won ' + t.p.told.slice(-5))
    T.empty(t, plan)
    assert(t.most <= 32)
  })
  // asking for anything loses the sietch and costs standing
  const men = open('pour', 1, 80)
  men.run(700, fight(men))
  men.p.rep = 0
  men.to(men.op().site)
  men.do('tab_men')
  assert(!men.w.said.includes('lnd.won') && men.p.rep < 0, 'men for water is no insult')
  T.empty(men, 'insulted')
  // one of theirs struck
  const hit = open('hold', 1, 81)
  hit.p.isPlayer = () => true
  hit.api.fire('EntityEvents.beforeHurt', { entity: { server: hit.api.s, type: 'dune_creatures:fremen_warrior', isPlayer: () => false, getTags: () => [] }, source: { actual: hit.p } }, 'dune_creatures:fremen_warrior')
  hit.run(3)
  assert.strictEqual(hit.op(), undefined, 'a Fremen struck is no insult')
  T.empty(hit, 'struck')
  // a dry season: the water is taken once, from who brings it
  const dry = open('pour', 1, 82, 'dry')
  dry.run(90, fight(dry))
  assert.strictEqual(dry.op().debt, 2)
  const water = dry.p.items['legendarysurvivaloverhaul:purified_water_bottle']
  dry.do('tab_water'); dry.do('tab_water')
  assert.strictEqual(water - dry.p.items['legendarysurvivaloverhaul:purified_water_bottle'], 32, 'the water is not taken once')
  dry.run(700, fight(dry))
  assert(dry.op().asked)
  // a restart and a long walk away in the middle, then the question kept
  const whole = open('hold', 1, 30)
  whole.run(700, fight(whole)); whole.to(whole.op().site); whole.do('tab_nothing')
  const t = open('hold', 1, 30)
  const paid = solari(t)
  t.run(50, fight(t))
  const state = () => JSON.stringify([t.op().debt, t.op().foes, t.op().stage, t.op().wave])
  const before = state()
  t.again()
  assert.strictEqual(state(), before, 'the restart changes the day')
  t.p.x += 500
  t.run(70)
  assert.strictEqual(t.op().state, 'work', 'the day goes on with nobody there')
  t.to(t.op().site)
  t.run(3)
  t.do('tab_go')
  assert.strictEqual(state(), before, 'the day starts over')
  assert.strictEqual(solari(t), paid)
  t.run(700, fight(t))
  t.again()
  assert(t.op().asked, 'the question is forgotten')
  t.to(t.op().site)
  t.run(3)
  t.do('tab_nothing')
  assert(t.w.said.includes('lnd.won'), 'not won ' + t.p.told.slice(-5))
  assert.strictEqual(solari(t), solari(whole), 'the restart pays twice or not at all')
  T.empty(t, 'after a restart')
}

const DEFECTS = [
  ['the water pours itself', FILE, 'if (x.basin > 0) {\n      op.stray', 'if (true) {\n      op.stray'],
  ['walking away is free', FILE, "if (op.stray >= TAB_STRAY) return ['insult', 'lost']", ''],
  ['a dry season changes nothing', FILE, "if (op.fact == 'dry' && op.debt >= 2 && !op.more) return []", ''],
  ['a horde is a wave', FILE, "op.fact == 'horde' ? 2 :", "op.fact == 'horde' ? 1 :"],
  ['the stalkers stay away', FILE, "op.again = op.fact == 'stalkers'", 'op.again = false'],
  ['the dead come home alone', FILE, 'x.dead > 0 && op.foes <= 0', 'op.foes <= 0'],
  ['men for water is fine', FILE, "if (what != 'nothing')", 'if (false)'],
  ['a Fremen struck is nothing', FILE, '  op.insult = true\n  landsPut(s)', '  landsPut(s)'],
  ['no limit of time', FILE, "if (op.t >= TOWN_LIMIT) return", 'if (false) return'],
  ['the water is taken for nothing', FILE, 'op.more = true\n      landsPut(s)', 'landsPut(s)'],
  ['thirst draws nobody', FILE, "op.fact == 'dry' ? TAB_DRY_WAVE : 1", '1'],
  ['the horde leaves the road', FILE, "op.fact == 'horde' ? townSize(op, TAB_ROAD) : 0", '0'],
  ['nobody slips in', FILE, "if (op.fact == 'stalkers' && op.debt == 2)", 'if (false)'],
  ['the day starts over', 'dune_lands_town.js', '  if (!op.phase) {', '  if (true) {']
]

const all = () => { checks(load()); game() }
checks(load(), process.argv[2] == 'x')
game()
T.defects(DEFECTS, all, 'lands tabr')
