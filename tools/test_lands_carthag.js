// Carthag (dune_lands_land_carthag.js, dune_lands_town.js): node tools/test_lands_carthag.js
const assert = require('assert')
const T = require('./lands_town_fake.js')
const FILE = 'dune_lands_land_carthag.js'
const NAMES = 'carBegin, carStep, carAlive, carNeed, CAR_PAD, CAR_HOLD, CAR_WORK, CAR_CROOK'
const load = () => T.rules(FILE, NAMES)

// the stand-in players: to the wall or the pad, a walk between the two, back to the fight
function day(R, plan, fact, n, rnd) {
  const op = T.opened(R, 'carthag', plan, fact, n), w = T.stand()
  R.carBegin(op)
  let at = 'fort', walk = 0
  for (let s = 0; s < 1200; s++) {
    op.t++
    let want = 'fort'
    if (op.stage == 'pad') want = 'pad'
    else if (!op.cut && op.foes <= 0 && op.stage == 'keep') want = 'pad'
    if (at != want) { walk = Math.round(R.CAR_PAD / 4); at = want }
    if (walk > 0) walk--
    else if (w.down > 0) w.down--
    else if (op.stage != 'wall' && (at == 'fort' || op.stage == 'pad')) T.clash(op, w, n, R.carAlive(op), rnd)
    const here = walk || w.down ? '' : at
    const out = R.carStep(op, { pad: here == 'pad' ? n : 0, wall: here == 'fort' ? n : 0 })
    if (out.includes('won') || out.includes('lost')) { const won = out.includes('won'); return { won, gain: T.gain(R, 'carthag', plan, won, op, w) } }
  }
  assert.fail('the day never ends')
}

function checks(R, show) {
  const make = (plan, fact) => { const op = T.opened(R, 'carthag', plan, fact || 'none', 1); R.carBegin(op); return op }
  const steps = (op, k, x) => { let out = []; for (let i = 0; i < k; i++) out = out.concat(R.carStep(op, x || { pad: 0, wall: 0 })); return out }
  // cut: the guard first, then somebody on the pad, then a fort that gets nothing more
  const cut = make('cut')
  steps(cut, 60, { pad: 1, wall: 0 })
  assert(!cut.cut, 'the pad is taken under its guard')
  cut.foes = 0
  steps(cut, 60)
  assert(!cut.cut, 'the pad is taken by nobody')
  assert(steps(cut, R.CAR_HOLD, { pad: 1, wall: 0 }).includes('cut') && cut.cut && cut.stage == 'keep' && cut.foes > 0)
  const men = cut.foes
  steps(cut, 100)
  assert.strictEqual(cut.foes, men, 'a cut pad still feeds the fort')
  cut.foes = 0
  assert(steps(cut, 1).includes('won'))
  // breach: the pad feeds while the wall stands, and can be cut by whoever goes there
  const breach = make('breach')
  steps(breach, 40)
  assert(breach.foes > 0 && breach.stock < T.opened(R, 'carthag', 'breach', 'none', 1).n * 100, 'nothing comes by the pad')
  const stock = breach.stock
  steps(breach, R.CAR_HOLD, { pad: 1, wall: 0 })
  assert(breach.cut)
  steps(breach, 40)
  assert(breach.stock >= stock - 3, 'the pad is cut and still sends')
  assert.strictEqual(breach.stage, 'wall', 'the wall falls with nobody at it')
  assert(steps(breach, R.CAR_WORK, { pad: 0, wall: 1 }).includes('breached'))
  // a thick wall takes three times as long
  const thick = make('breach', 'thick')
  assert(!steps(thick, R.CAR_WORK, { pad: 0, wall: 1 }).includes('breached') && steps(thick, 2 * R.CAR_WORK, { pad: 0, wall: 1 }).includes('breached'))
  // each fact weighs on a second plan too
  const wall = f => { const op = make('breach', f); steps(op, 3 * R.CAR_WORK, { pad: 0, wall: 1 }); return op.foes }
  assert(wall('double') < wall('none'), 'the men on the pad are on the wall too')
  const fort = f => { const op = make('cut', f); op.foes = 0; steps(op, R.CAR_HOLD, { pad: 1, wall: 0 }); return op.foes }
  assert(fort('thick') > fort('none'), 'nobody waits behind a thick wall')
  assert(make('cut', 'crook').foes < make('cut').foes, 'the crew sent nobody home')
  // a fort is not won while the pad can still send men
  const early = make('breach')
  steps(early, R.CAR_WORK, { pad: 0, wall: 1 })
  early.foes = 0
  assert(!steps(early, 1).includes('won'), 'won while the pad is open')
  // buy: no supply, unless the crew sells twice
  const buy = make('buy')
  assert(buy.cut && buy.foes > 0)
  assert(!steps(buy, 200).includes('sold') && buy.cut)
  const crook = make('buy', 'crook')
  assert(steps(crook, R.CAR_CROOK).includes('sold') && !crook.cut, 'the crew keeps its word')
  const late = make('cut')
  late.t = R.TOWN_LIMIT
  assert(R.carStep(late, { pad: 0, wall: 0 }).includes('lost'), 'the day never ends')
  T.ranks(R, 'carthag', (p, f, n, rnd) => day(R, p, f, n, rnd), show)
}

// ---------- the game side ----------
const open = (plan, n, seed, fact) => {
  const t = T.open(FILE, 'carthag', plan, n, seed)
  t.op().fact = fact || 'none'
  t.ready('car_go')
  return t
}
// ours strike down theirs; the players go where the day asks them
const fight = t => () => {
  const op = t.op()
  if (!op || op.state != 'fight') return false
  t.strike(1)
  const pad = t.spot(45)
  if (op.stage == 'pad' || op.stage == 'keep' && !op.cut && !op.foes) t.to(pad)
  else t.to(op.site)
  return true
}
const solari = t => t.p.items['dune:solari'] || 0
function game() {
  ;['cut', 'breach', 'buy'].forEach((plan, i) => {
    const t = open(plan, 1 + i, 50 + i)
    t.run(600, fight(t))
    assert(t.w.said.includes('lnd.won'), plan + ': not won ' + t.p.told.slice(-5))
    T.empty(t, plan)
    assert(t.most <= 32)
  })
  // before the wall is broken the garrison stays behind it
  const b = open('breach', 1, 60)
  b.p.x += 30
  b.run(40)
  assert.strictEqual(b.op().stage, 'wall')
  assert(b.op().foes > 0 && T.fake.tagged(b.w, 'dune_field_theirs').length == 0, 'the garrison is out before the wall falls')
  // a restart and a long walk away in the middle: nobody is added or lost, one prize
  const whole = open('buy', 1, 30)
  whole.run(600, fight(whole))
  const t = open('buy', 1, 30)
  const paid = solari(t)
  t.run(12, fight(t))
  const state = () => JSON.stringify([t.op().foes, t.op().stock, t.op().cut, t.op().stage])
  const before = state()
  t.again()
  assert.strictEqual(state(), before, 'the restart changes the day')
  t.p.x += 500
  t.run(70)
  assert.strictEqual(t.op().state, 'work', 'the day goes on with nobody there')
  t.to(t.op().site)
  t.run(3)
  t.do('car_go')
  assert.strictEqual(state(), before, 'the day starts over')
  assert.strictEqual(solari(t), paid)
  t.run(600, fight(t))
  assert(t.w.said.includes('lnd.won'))
  assert.strictEqual(solari(t), solari(whole), 'the restart pays twice or not at all')
  T.empty(t, 'after a restart')
}

const DEFECTS = [
  ['the pad is taken under its guard', FILE, 'op.foes <= 0 && x.pad > 0', 'x.pad > 0'],
  ['a cut pad still feeds', FILE, 'if (!op.cut && ++op.beat', 'if (++op.beat'],
  ['the pad sends nothing', FILE, 'op.stock--; op.foes++', 'op.stock--'],
  ['a thick wall is a wall', FILE, "op.fact == 'thick' ? CAR_THICK : CAR_WORK", 'CAR_WORK'],
  ['the wall falls alone', FILE, "op.stage == 'wall' && x.wall > 0", "op.stage == 'wall'"],
  ['won with the pad open', FILE, '(op.cut || op.stock <= 0)', 'true'],
  ['a crook keeps his word', FILE, "out.push('sold')", "out.push('x'); op.cut = true"],
  ['no limit of time', FILE, "if (op.t >= TOWN_LIMIT) return", 'if (false) return'],
  ['the garrison is out at once', FILE, "out: op => op.stage != 'wall',", 'out: op => true,'],
  ['the wall is never thin', FILE, "op.fact == 'double' ? CAR_THIN : 8", '8'],
  ['nobody fresh inside', FILE, "op.fact == 'thick' ? CAR_FRESH : 20", '20'],
  ['the guard stays', FILE, "op.fact == 'crook' ? CAR_GONE : 8", '8'],
  ['the day starts over', 'dune_lands_town.js', '  if (!op.phase) {', '  if (true) {']
]

const all = () => { checks(load()); game() }
checks(load(), process.argv[2] == 'x')
game()
T.defects(DEFECTS, all, 'lands carthag')
