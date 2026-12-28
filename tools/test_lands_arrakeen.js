// Arrakeen (dune_lands_land_arrakeen.js, dune_lands_town.js): node tools/test_lands_arrakeen.js
const assert = require('assert')
const T = require('./lands_town_fake.js')
const NAMES = 'arkBegin, arkStep, arkShell, arkHit, arkAlive, arkGarrison, ARK_CAP, ARK_WAIT, ARK_SHELLS'
const FILE = 'dune_lands_land_arrakeen.js'
const load = () => T.rules(FILE, NAMES)
const HARM = 8

function day(R, plan, fact, n, rnd) {
  const op = T.opened(R, 'arrakeen', plan, fact, n), w = T.stand()
  R.arkBegin(op)
  for (let s = 0; s < 1200; s++) {
    op.t++
    // the battery is used as soon as it can, never up to the last straw
    if (op.foes > 0 && (op.plan != 'shell' || op.harm < R.ARK_CAP - 1)) R.arkShell(op)
    op.shelled = 0
    if (w.down > 0) w.down--
    else T.clash(op, w, n, R.arkAlive(op), rnd)
    const out = R.arkStep(op)
    if (out.length) { w.spent = HARM * op.harm; const won = out.includes('won'); return { won, gain: T.gain(R, 'arrakeen', plan, won, op, w), op } }
  }
  assert.fail('the day never ends')
}

function checks(R, show) {
  const op = T.opened(R, 'arrakeen', 'shell', 'snipers', 1)
  R.arkBegin(op)
  assert.strictEqual(R.arkShell(op), '')
  assert.strictEqual(op.harm, 1, 'a salvo on a full town hurts nobody')
  assert.strictEqual(R.arkShell(op), 'cool')
  // firing the whole battery turns the town
  for (let i = 1; i < R.ARK_SHELLS.shell; i++) { op.cool = 0; assert.strictEqual(R.arkShell(op), '') }
  assert.strictEqual(R.arkShell(op), 'none')
  assert(R.arkStep(op).includes('lost'), 'the town takes any number of hits')
  const warned = T.opened(R, 'arrakeen', 'warn', 'snipers', 1)
  R.arkBegin(warned)
  R.arkShell(warned)
  assert.strictEqual(warned.harm, 0, 'warned, the town is still hurt')
  // a player's blasts count, once every few seconds, and after a restart of the clock
  assert(R.arkHit(warned, 100) && !R.arkHit(warned, 101) && R.arkHit(warned, 104) && R.arkHit(warned, 0))
  assert.strictEqual(warned.harm, 3)
  // door by door: a few at a time, a pause between, longer under the snipers, and not won before the last door
  const pause = fact => {
    const d = T.opened(R, 'arrakeen', 'doors', fact, 1)
    R.arkBegin(d)
    assert(d.foes == 0 && d.left > 4, 'every door is open at once')
    let k = 0
    while (!d.foes && k < 100) { assert.strictEqual(R.arkStep(d).length, 0); k++ }
    assert(d.foes > 0 && d.foes <= 4, 'a house of ' + d.foes)
    d.foes = 0
    assert(!R.arkStep(d).includes('won'), 'won with doors still shut')
    let n = 1
    while (!d.foes && n < 100) { R.arkStep(d); n++ }
    return n
  }
  assert(pause('snipers') > 2 * pause('cellars'), 'the snipers slow nothing')
  const slow = T.opened(R, 'arrakeen', 'doors', 'informer', 1)
  R.arkBegin(slow)
  slow.t = R.TOWN_LIMIT
  assert(R.arkStep(slow).includes('lost'), 'the day never ends')
  // saved and read again in the middle of the day: nothing is added, nothing is lost
  const mid = T.opened(R, 'arrakeen', 'shell', 'cellars', 2)
  R.arkBegin(mid)
  R.arkShell(mid)
  assert.strictEqual(JSON.stringify(JSON.parse(JSON.stringify(mid))), JSON.stringify(mid))
  T.ranks(R, 'arrakeen', (p, f, n, rnd) => day(R, p, f, n, rnd), show)
}

// ---------- the game side ----------
const open = (plan, n, seed, fact) => {
  const t = T.open(FILE, 'arrakeen', plan, n, seed)
  t.op().fact = fact || 'none'
  t.ready('ark_go')
  return t
}
// ours strike down theirs, and the battery is used as the card allows
const fight = t => () => {
  const op = t.op()
  if (!op || op.state != 'fight') return false
  t.strike(1)
  if (op.shells > 0 && !op.cool && (op.plan != 'shell' || op.harm < 5)) t.do('ark_shell')
  return true
}
const solari = t => t.p.items['dune:solari'] || 0
function game() {
  ;['doors', 'shell', 'warn'].forEach((plan, i) => {
    const t = open(plan, 1 + i, 10 + i)
    let houses = 0
    t.run(400, () => { if (plan == 'doors') houses = Math.max(houses, T.fake.tagged(t.w, 'dune_field_theirs').length); return fight(t)() })
    assert(houses <= 4, 'a whole street comes out at once: ' + houses)
    assert(t.w.said.includes('lnd.won'), plan + ': not won ' + t.p.told.slice(-5))
    T.empty(t, plan)
    assert(t.most <= 32)
  })
  // the men the battery killed leave the field
  const g = open('shell', 1, 20)
  const out = () => T.fake.tagged(g.w, 'dune_field_theirs').length
  g.run(15)
  const men = out()
  assert(men > 4, 'nobody came out')
  g.op().foes = men
  g.do('ark_shell')
  g.run(1)
  assert(out() <= g.op().foes, 'shelled men still stand: ' + out() + ' for ' + g.op().foes)
  // a restart and a long walk away in the middle: nobody is added or lost, the battery and the price are kept, one prize
  const whole = open('warn', 1, 30)
  whole.run(400, fight(whole))
  const t = open('warn', 1, 30)
  const paid = solari(t)
  t.run(12, fight(t))
  const before = JSON.stringify([t.op().foes, t.op().harm, t.op().shells])
  t.again()
  assert.strictEqual(JSON.stringify([t.op().foes, t.op().harm, t.op().shells]), before, 'the restart changes the day')
  t.p.x += 500
  t.run(70)
  assert.strictEqual(t.op().state, 'work', 'the day goes on with nobody there')
  t.to(t.op().site)
  t.run(3)
  t.do('ark_go')
  assert.strictEqual(JSON.stringify([t.op().foes, t.op().harm, t.op().shells]), before, 'the day starts over')
  assert.strictEqual(solari(t), paid)
  t.run(400, fight(t))
  assert(t.w.said.includes('lnd.won'))
  assert.strictEqual(solari(t), solari(whole), 'the restart pays twice or not at all')
  T.empty(t, 'after a restart')
  // a blast of a player among the houses hurts the town
  const b = open('doors', 1, 40)
  b.p.isPlayer = () => true
  const blast = type => b.api.fire('EntityEvents.beforeHurt', { entity: { server: b.api.s, type: 'minecraft:zombie', isPlayer: () => false, getTags: () => [] }, source: { actual: b.p, getType: () => type } }, 'minecraft:zombie')
  blast('minecraft:player_attack')
  assert(!b.op().harm, 'a sword counts as a gun')
  blast('minecraft:explosion')
  assert.strictEqual(b.op().harm, 1, 'a blast hurts nobody')
  assert(b.p.rep < 0, 'no standing lost')
  // six of them and the town throws you out
  b.op().harm = 6
  b.run(3)
  assert.strictEqual(b.op(), undefined)
  assert(b.w.said.includes('lnd.won') === false)
  T.empty(b, 'the town turns')
}

const DEFECTS = [
  ['salvos hurt nobody', FILE, "if (op.plan == 'shell') op.harm++", ''],
  ['a warned town is still hurt', FILE, "if (op.plan == 'shell') op.harm++", 'op.harm++'],
  ['no reload', FILE, 'op.cool = ARK_WAIT', 'op.cool = 0'],
  ['the town never turns', FILE, "if (op.harm >= ARK_CAP) return", 'if (false) return'],
  ['no limit of time', FILE, "if (op.t >= TOWN_LIMIT) return", 'if (false) return'],
  ['cellars stop nothing', FILE, "op.fact == 'cellars' ? ARK_CELLARS : ARK_KILL", 'ARK_KILL'],
  ['snipers change nothing', FILE, "op.fact == 'snipers' ? ARK_WATCHED : ARK_DOOR", 'ARK_DOOR'],
  ['every door at once', FILE, 'Math.min(ARK_HOUSE, op.left)', 'op.left'],
  ['won with doors shut', FILE, "if (!(op.left > 0)) return ['won']", "return ['won']"],
  ['the informer says nothing', FILE, "op.fact == 'informer' ? 24 : 0", '0'],
  ['every blast counts twice', FILE, 'clock - op.hit < ARK_HIT && clock >= op.hit', 'false'],
  ['a sword counts', FILE, '/explosion|lasgun/i.test(type)', 'true'],
  ['the day starts over', 'dune_lands_town.js', '  if (!op.phase) {', '  if (true) {'],
  ['shelled men stand', 'dune_lands_town.js', 'splice(0, op.shelled).forEach', 'splice(0, 0).forEach']
]

const all = () => { checks(load()); game() }
checks(load(), process.argv[2] == 'x')
game()
T.defects(DEFECTS, all, 'lands arrakeen')
