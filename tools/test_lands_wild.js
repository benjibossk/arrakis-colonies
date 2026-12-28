// The three wild lands (dune_lands_land_*.js): node tools/test_lands_wild.js
// The rules alone with a fixed seed and stand-in players, then the game side on the false server (fake_game.js).
// The stand-in players are guesses: they rank the plans, they do not measure the game.
const assert = require('assert'), vm = require('vm')
const { makeWorld, boot, player, seconds, kill, tagged, restart, read, DIM } = require('./fake_game.js')
let seed = 1
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
const LAND_FILES = ['dune_lands_engine.js', 'dune_lands_wild.js', 'dune_lands_land_funeral.js', 'dune_lands_land_ergs.js', 'dune_lands_land_polar.js']
const LANDS = ['funeral_plain', 'southern_ergs', 'polar_cap']

// ---------- the rules ----------
const E = vm.createContext({ console, OUTPOST_BLOCKS: [] })
;['dune_front_engine.js', 'dune_war_engine.js', 'dune_leaders_engine.js', 'dune_lands_engine.js', 'dune_lands_habbanya.js'].concat(LAND_FILES.slice(1)).forEach(f => vm.runInContext(read(f), E, { filename: f }))
const R = vm.runInContext('({ LANDS_RULES, LANDS_PRICE, LANDS_HELD, LANDS_AWAY, LANDS_EMPTY, LANDS_LIMIT, warNew, landsNew, landsOpen, landsChoose, landsLaunch, landsSettle, landsSpots, landsWays,' +
  'landsFunStep, landsFunThump, landsFunLift, landsErgStep, landsErgStart, landsErgWhen, landsErgTo, landsErgFoes, landsPolStep, landsPolStart, landsPolHorn, landsPolCrack, landsPolFell, landsPolAnchor, landsFed })', E)
const fresh = (land, plan, fact, n) => {
  const d = R.landsNew(), st = R.warNew(), op = R.landsOpen(d, st, 'atreides', land, 'harkonnen', n || 1, 1, rnd)
  op.fact = fact
  op.site = { x: 0, z: 0, dx: 1, dz: 0 }
  R.landsChoose(op, plan, R.LANDS_PRICE[plan].order ? ['a', 'a', 'a', 'a', 'a', 'a'] : [])
  return { d, st, op }
}
const ended = ev => ev.some(e => e.what == 'won') ? 'won' : ev.some(e => e.what == 'lost') ? 'lost' : ''
const chance = p => rnd() < p

// ---------- the stand-in players ----------
// The Funeral Plain: they see the noise, and are some seconds late
function funeral(op) {
  R.landsLaunch(op)
  const f = op.fp
  let thumps = 8, late = 0, delay = 5 + Math.floor(rnd() * 25), guard = 0
  for (let s = 0; s < R.LANDS_LIMIT + 10; s++) {
    const x = { near: 1, at: [1, 0], dead: [0, 0], shields: [0, 0] }
    if (op.plan == 'spice') {
      // at our crawler; lift when the sand is loud or the hold full, fight the raiders
      if (!f.lift[0] && (f.coming && f.coming.side == 0 || f.noise[0] > 80 || f.load[0] >= 40)) { if (++late >= delay / 2) { R.landsFunLift(op); late = 0 } }
      if (chance(0.03)) x.dead[0] = 1
      if (thumps && s % 90 == 45) { R.landsFunThump(op, -1); thumps-- }
    } else if (op.plan == 'crews') {
      const c = f.coming
      if (thumps && !c && !f.gone[1] && s % 40 == 0) { R.landsFunThump(op, 1); thumps-- }
      if (c && c.side == 1) x.at = [0, ++late > delay ? 1 : 0]
      else { late = 0; if (!f.lift[0] && (f.noise[0] > 70 || c && c.side == 0)) R.landsFunLift(op) }
      if (x.at[1] && chance(0.04)) x.dead[1] = 1
    } else {
      x.at = [0, op.foes <= 4 ? 1 : 0]
      // a guard on rock is dug out man by man
      if (chance((op.fact == 'rock' ? 0.04 : 0.11) * (0.5 + delay / 30)) && op.foes > 0) { op.foes--; x.dead[1] = 1 }
      if (chance(0.05)) x.dead[1] += 1
      if (f.coming && f.coming.side == 0 && ++late > delay / 2) { x.at = [1, 0]; if (!f.lift[0]) R.landsFunLift(op) } else if (!f.coming) late = 0
      if (thumps && s % 100 == 30) { R.landsFunThump(op, -1); thumps-- }
    }
    const end = ended(R.landsFunStep(op, x))
    if (end) return end
  }
  return 'stuck'
}
// The Ergs: men fall one after the other; the storm cuts it short, or buries the ground
function ergs(op) {
  const skill = 0.7 + rnd() * 0.6, hour = op.erg.hour
  let now = 0
  // wait for the hour that suits the plan, as a player reads it on the card
  for (let k = 0; k < 2400 && R.landsErgWhen(op, now); k++) now += 200
  op.erg.hour = hour
  let all = 0
  for (let tries = 0; tries < 3; tries++) {
    if (!(op.foes > 0)) op.foes = R.landsErgFoes(op)
    R.landsErgStart(op, now)
    R.landsLaunch(op)
    let done = 0
    while (op.state == 'fight') {
      // seconds for one enemy: a full garrison holds, the blind are easy, the diggers come out one by one
      const rate = op.plan == 'before' ? (op.fact == 'early' ? 0.044 : op.fact == 'dug' ? 0.09 : 0.05) : op.plan == 'inside' ? (op.fact == 'great' ? 0.04 : 0.085) : op.fact == 'dug' ? 0.03 : 0.07
      done += rate * skill
      if (done >= 1 && op.foes > 0) { op.foes--; done-- }
      // in the open the storm and the guard bring a player down
      const fall = op.plan == 'inside' ? (op.fact == 'great' ? 0.004 : 0.0012) : op.plan == 'after' && op.fact == 'dug' ? 0.003 : 0.001
      if (chance(fall / skill) && ++all >= 2) return 'lost'
      const end = ended(R.landsErgStep(op, { near: 1 }))
      if (end) return end
    }
    now = Math.floor(rnd() * 24) * 1000
    for (let k = 0; k < 2400 && R.landsErgWhen(op, now); k++) now += 200
  }
  return 'lost'
}
// The Cap: the guard is worn down; some of it reaches the pumps
function polar(op) {
  const skill = 0.6 + rnd() * 0.8, q = op.pol
  R.landsPolStart(op)
  R.landsLaunch(op)
  let done = 0, i = 0, horned = false, walk = 0
  for (let s = 0; s < R.LANDS_LIMIT + 10; s++) {
    const x = { near: 1, foes: [0, 0, 0], men: [0, 0, 0] }
    if (op.plan == 'treat') {
      done += 0.09 * skill
      const inside = op.fact == 'debt' && q.col == 1
      if (done >= 1 && op.foes > 0) { op.foes--; done--; if (chance(inside ? 0.45 : op.fact == 'wary' ? 0.11 : 0.04)) R.landsPolCrack(op, Math.floor(rnd() * 3)) }
      if (op.foes > 0 && chance(inside ? 0.05 : 0.004)) x.foes[Math.floor(rnd() * 3)] = 1
    } else if (op.plan == 'draw') {
      if (!horned && ++walk > 25 / skill) { R.landsPolHorn(op, { x: 60, z: 0 }); horned = true }
      done += (horned ? 0.1 : 0.04) * skill
      if (done >= 1 && op.foes > 0) {
        op.foes--; done--
        // the half that did not come out falls at the foot of the pumps
        if (chance(!horned || (q.horn && q.horn.half && op.foes < R_start / 2) ? 0.5 : 0.05)) R.landsPolCrack(op, Math.floor(rnd() * 3))
      }
    } else {
      // one valve after the other
      const open = [0, 1, 2].filter(k => q.valve[k] < 10 && q.pumps[k] > 0)
      if (open.length) { if (++walk > 14 / skill) x.men[open[0]] = 1; if (x.men[open[0]] && q.valve[open[0]] >= 9) walk = 0 }
      if (chance(0.012 / skill) && open.length) walk = 0
    }
    const end = ended(R.landsPolStep(op, x, rnd))
    if (end) return end
  }
  return 'stuck'
}
let R_start = 0
const PLAY = { funeral_plain: funeral, southern_ergs: ergs, polar_cap: polar }

// each hidden fact goes against its own plan, and no plan is the right one every time
function ranks(land, N) {
  const rule = R.LANDS_RULES[land], table = {}
  rule.facts.forEach(fact => {
    table[fact] = rule.plans.map(plan => {
      let won = 0
      for (let i = 0; i < N; i++) {
        const { op } = fresh(land, plan, fact)
        R_start = op.foes
        const end = PLAY[land](op)
        assert(end == 'won' || end == 'lost', land + ' ' + plan + ' ' + fact + ': no end (' + end + ')')
        if (end == 'won') won++
      }
      return Math.round(100 * won / N)
    })
  })
  console.log(land, JSON.stringify(rule.plans), JSON.stringify(table))
  return table
}
LANDS.forEach(land => {
  seed = 7
  const rule = R.LANDS_RULES[land], table = ranks(land, 400), best = rule.facts.map(f => table[f].indexOf(Math.max(...table[f])))
  assert.strictEqual(new Set(best).size, 3, land + ': one plan is the best too often ' + best)
  rule.facts.forEach((f, i) => assert.strictEqual(Math.min(...rule.facts.map(g => table[g][i])), table[f][i], land + ': the fact ' + f + ' does not go against ' + rule.plans[i]))
})

// ---------- the rules, one by one ----------
{
  // nobody there: broken off, and nothing is lost
  LANDS.forEach(land => {
    const { op } = fresh(land, R.LANDS_RULES[land].plans[0], R.LANDS_RULES[land].facts[0])
    if (land == 'southern_ergs') R.landsErgStart(op, 0)
    R.landsLaunch(op)
    const step = { funeral_plain: x => R.landsFunStep(op, x), southern_ergs: x => R.landsErgStep(op, x), polar_cap: x => R.landsPolStep(op, x, rnd) }[land]
    let got = []
    for (let s = 0; s < R.LANDS_AWAY; s++) got = got.concat(step({ near: 0, at: [0, 0], dead: [0, 0], shields: [0, 0], foes: [0, 0, 0], men: [0, 0, 0] }))
    assert.deepStrictEqual(got.map(e => e.what), ['back'], land)
    assert.strictEqual(op.state, 'work', land)
    assert.strictEqual(op.t, 0, land)
  })
}
{
  // the plain: the louder side gets the worm, a lifted crawler is saved with its load, rock hides the worm from theirs
  const { op } = fresh('funeral_plain', 'ground', 'rock'), f = op.fp
  R.landsLaunch(op)
  for (let i = 0; i < 40; i++) R.landsFunThump(op, 1)
  R.landsFunStep(op, { near: 1, at: [0, 1], dead: [0, 0], shields: [0, 0] })
  assert.strictEqual(f.coming.side, 1, 'a thumper calls the worm even on rock')
  f.coming = null; f.noise = [100, 0]; f.thumps = []
  R.landsFunStep(op, { near: 1, at: [0, 1], dead: [0, 0], shields: [0, 0] })
  assert(R.landsFunLift(op))
  let got = []
  for (let s = 0; s < 25; s++) got = got.concat(R.landsFunStep(op, { near: 1, at: [1, 1], dead: [0, 0], shields: [0, 0] }))
  assert(got.some(e => e.what == 'banked') && !f.coming && f.bank[0] > 0 && !f.eaten[0], JSON.stringify(got))
}
{
  // the ergs: the hour comes back every day; before comes too late, after waits for the calm
  const { op } = fresh('southern_ergs', 'before', 'early')
  op.erg.hour = 6000
  assert.strictEqual(R.landsErgTo(6000, 0), 300)
  assert.strictEqual(R.landsErgTo(6000, 6000 + 24000), 0)
  assert.strictEqual(R.landsErgWhen(op, 0), '')
  assert.strictEqual(R.landsErgWhen(op, 5000), 'late')
  R.landsErgStart(op, 0)
  R.landsLaunch(op)
  let got = []
  for (let s = 0; s < 200 && op.state == 'fight'; s++) got = got.concat(R.landsErgStep(op, { near: 1 }))
  assert.deepStrictEqual(got.map(e => e.what), ['late'])
  assert.strictEqual(op.erg.missed, 1)
  R.landsErgStart(op, 0); R.landsLaunch(op); got = []
  for (let s = 0; s < 200 && op.state == 'fight'; s++) got = got.concat(R.landsErgStep(op, { near: 1 }))
  assert.strictEqual(ended(got), 'lost', 'two hours missed')
}
{
  // the cap: a valve shut is safe, a broken pump loses the operation
  const { op } = fresh('polar_cap', 'seize', 'charges')
  R.landsPolStart(op); R.landsLaunch(op)
  for (let s = 0; s < 10; s++) R.landsPolStep(op, { near: 1, foes: [0, 0, 0], men: [1, 0, 0] }, rnd)
  assert(!R.landsPolCrack(op, 0) && op.pol.pumps[0] == 3, 'a shut valve cracks')
  R.landsPolCrack(op, 1); R.landsPolCrack(op, 1); R.landsPolCrack(op, 1)
  assert.strictEqual(ended(R.landsPolStep(op, { near: 1, foes: [0, 0, 0], men: [0, 0, 0] }, rnd)), 'lost')
  // three men falling together by one pump crack it once, and it can crack again later
  const d = fresh('polar_cap', 'draw', 'x').op, off = { x: 40, z: 0 }
  R.landsPolStart(d); R.landsLaunch(d)
  assert.deepStrictEqual([0, 0, 0].map(i => R.landsPolFell(d, i)), [true, false, false], 'a pile of falls breaks a pump at once')
  assert.strictEqual(d.pol.pumps[0], 2)
  d.t += 15
  assert(R.landsPolFell(d, 0), 'the pump never cracks again')
  // the men stay off the pumps, then go to the horn
  assert.strictEqual(JSON.stringify(R.landsPolAnchor(d, off)), JSON.stringify([off, 'hold']), 'the men stand among the pumps before the horn')
  R.landsPolHorn(d, { x: 60, z: 5 })
  assert.strictEqual(JSON.stringify(R.landsPolAnchor(d, off)), JSON.stringify([{ x: 60, z: 5 }, 'attack']), 'the men do not go to the horn')
  // every plan brings soldiers
  ;['treat', 'draw', 'seize'].forEach(q => assert(R.landsFed({ land: 'polar_cap', plan: q }), q + ' brings no soldier'))
  // the last soldier dead: LANDS_EMPTY seconds, then it is lost; a reserve, or a guard already beaten, holds it open
  const spent = (reserve, foes) => {
    const o = fresh('polar_cap', 'draw', 'x').op
    R.landsPolStart(o); R.landsLaunch(o)
    o.men = []; o.reserve = reserve; o.foes = foes
    for (let s = 1; s <= R.LANDS_EMPTY + 5; s++) { const e = ended(R.landsPolStep(o, { near: 1, foes: [0, 0, 0], men: [0, 0, 0] }, rnd)); if (e) return e + s }
    return ''
  }
  assert.strictEqual(spent(0, 5), 'lost' + R.LANDS_EMPTY, 'no soldier left and the fight goes on')
  assert.strictEqual(spent(3, 5), '', 'lost with a reserve to come')
  assert.strictEqual(spent(0, 0), 'won1', 'the guard beaten by the last soldier is a loss')
  // an open valve nobody stands by is wrecked, and twice as often when they brought charges
  const wrecks = fact => {
    const o = fresh('polar_cap', 'seize', fact).op
    R.landsPolStart(o); R.landsLaunch(o)
    let n = 0
    for (let s = 0; s < 46; s++) n += R.landsPolStep(o, { near: 1, foes: [0, 0, 0], men: [0, 0, 0] }, rnd).filter(e => e.what == 'wreck').length
    return n
  }
  assert.strictEqual(wrecks('x'), 1, 'no sappers')
  assert.strictEqual(wrecks('charges'), 2, 'the charges change nothing')
}
console.log('lands wild: the rules hold')

// ---------- the game side, on the false server ----------
const FILES = ['dune_convoy_engine.js', 'dune_outpost_engine.js', 'dune_war_engine.js', 'dune_leaders_engine.js', 'dune_field.js', 'dune_front_engine.js', 'dune_front.js', 'dune_convoy.js',
  'dune_lands.js', 'dune_lands_engine.js', 'dune_lands_fight.js', 'dune_lands_habbanya.js', 'dune_lands_retake.js', 'dune_lands_calm.js', 'dune_lands_seek.js', 'dune_outpost.js', 'dune_lands_build.js'].concat(LAND_FILES.slice(1))
const NAMES = ['landsGet', 'landsStart', 'landsPlan', 'landsStop', 'landsDawn', 'landsWildBegin', 'landsFunHoist', 'landsFunSound', 'landsErgDrop', 'landsPolSound', 'landsSpots', 'warGet', 'warPut']
const NATURAL = id => id == 'minecraft:sand' || id == 'minecraft:air' || id == 'minecraft:sandstone'
const worms = [], storms = []
const EXTRA = {
  deepNatural: NATURAL, deepRock: () => false, leadName: h => 'lead ' + h,
  sixBuilt: (level, x, z) => !NATURAL(String(level.getBlock(x, Number(level.getHeight(null, x, z)) - 1, z).id)),
  callWorm: p => worms.push(p.username), stormStart: () => storms.push(1), stormExposed: () => true, BOUCLIER: { isOn: () => false }
}
const PURSE = { 'dune:solari': 500, 'dune:muster_atreides': 12, 'minecraft:bread': 100, 'legendarysurvivaloverhaul:purified_water_bottle': 100, 'create:iron_sheet': 100, 'minecraft:gunpowder': 100, 'dune_worms:thumper': 20 }
const field = w => tagged(w, 'dune_field').length
const heard = (p, k) => p.told.indexOf('lnd.' + k) >= 0
let most = 0
function open(land, plan, n, s) {
  const w = makeWorld(s), t = { w, day: 0 }
  // the hour of the storm reads the daytime of the world
  const hook = () => { const old = t.api.s.overworld; t.api.s.overworld = () => Object.assign(old(), { dayTime: () => t.day }) }
  t.api = boot(w, FILES, NAMES, EXTRA)
  hook()
  for (let i = 0; i < (n || 1); i++) { const p = player(w, 'p' + i, 1000 + i, 1000); p.server = t.api.s; Object.assign(p.items, PURSE) }
  t.p = w.players[0]
  seconds(w, t.api, 2)
  t.api.g.landsStart(t.api.s, t.p, land)
  t.op = () => t.api.g.landsGet(t.api.s).ops.atreides
  assert(t.op(), t.p.told.join())
  t.api.g.landsPlan(t.api.s, t.p, plan)
  assert.strictEqual(t.op().plan, plan, t.p.told.join())
  t.run = (sec, every) => seconds(w, t.api, sec, i => { most = Math.max(most, field(w)); assert(field(w) <= 32, 'too many soldiers: ' + field(w)); return every ? every(i) : true })
  t.spot = i => t.api.g.landsSpots(t.op().land, t.op().site)[i]
  t.move = (p, at, dx) => { p.x = at.x + (dx || 0); p.z = at.z; p.y = w.ground(p.x, p.z) }
  t.to = at => w.players.forEach((p, i) => t.move(p, at, i))
  t.go = () => { t.to(t.op().site); t.run(3); assert(t.op().site.firm, 'the ground is never firm') }
  t.again = () => { t.api = restart(w, FILES, NAMES, EXTRA); hook(); w.players.forEach(p => { p.server = t.api.s }) }
  return t
}
function empty(t, why) {
  assert.strictEqual(t.op(), undefined, why + ': the operation is still there')
  t.run(12)
  assert.strictEqual(field(t.w), 0, why + ': soldiers left')
  assert.deepStrictEqual(Object.keys(t.w.blocks).filter(k => t.w.blocks[k]), [], why + ': blocks left')
  assert.deepStrictEqual(t.w.bad, [], why)
}
const theirs = t => tagged(t.w, 'dune_field_theirs').filter(en => en.tags.contains('dfg_land-atreides-m'))
const strike = (t, k) => theirs(t).slice(0, k || 1).forEach(en => kill(t.w, t.api, en))
// the word to begin, with what each land asks first
function begin(t, why) {
  const g = t.api.g, op = () => t.op()
  if (op().land == 'southern_ergs') {
    assert(g.landsErgDrop(t.api.s, t.p), why + t.p.told.join())
    const hour = op().erg.hour
    t.day = op().plan == 'before' ? hour - 20 * 600 + 24000 : op().plan == 'inside' ? hour - 20 * 30 + 24000 : hour + 20 * 200
  }
  t.p.told = []
  assert(g.landsWildBegin(t.api.s, t.p), why + ': ' + t.p.told.join())
  assert.strictEqual(op().state, 'fight', why)
}
// one second of players who know what they are doing
function act(t, i) {
  const op = t.op(), g = () => t.api.g
  if (!op || op.state != 'fight') return false
  if (op.land == 'funeral_plain') {
    const f = op.fp, mate = t.w.players[1] || t.p
    if (op.plan == 'spice') {
      t.to(t.spot(0))
      if (!f.lift[0] && (f.noise[0] > 80 || f.load[0] >= 40)) g().landsFunHoist(t.api.s, t.p)
      strike(t, 1)
    } else if (op.plan == 'crews') {
      t.move(t.p, t.spot(0))
      if (mate !== t.p) t.move(mate, t.spot(1))
      if (i % 30 == 0 && !f.coming && !f.gone[1]) g().landsFunSound(t.api.s, mate)
      if (!f.lift[0] && f.noise[0] > 60) g().landsFunHoist(t.api.s, t.p)
    } else { t.to(t.spot(1)); strike(t, 1) }
  } else if (op.land == 'southern_ergs') {
    t.to(op.site)
    if (i % 2 == 0) strike(t, 1)
  } else if (op.plan == 'seize') {
    const k = [0, 1, 2].filter(n => op.pol.valve[n] < 10)[0]
    if (k !== undefined) t.to(t.spot(k))
    strike(t, 3)
  } else {
    if (op.plan == 'draw' && !op.pol.horn) { t.to({ x: t.spot(3).x + 10, z: t.spot(3).z }); g().landsPolSound(t.api.s, t.p) }
    // Tuek's pumps: a man is killed away from them, unless he stands at one
    const by = en => [0, 1, 2].some(n => Math.hypot(en.x - t.spot(n).x, en.z - t.spot(n).z) <= 6)
    const stands = op.pol.stand.some(n => n > 2)
    const en = theirs(t).filter(e => by(e) == stands)[0]
    if (i % 2 == 0 && en) kill(t.w, t.api, en)
  }
  return true
}
function finish(t, why) {
  let i = 0
  t.run(1500, () => act(t, i++))
  assert(t.w.said.indexOf('lnd.won') >= 0, why + ': not won ' + JSON.stringify(t.op() || {}).slice(0, 400) + ' ' + t.w.said.slice(-5) + ' ' + t.p.told.slice(-8))
}
let seedNo = 300
LANDS.forEach(land => vm.runInContext('LANDS_RULES', E)[land].plans.forEach(plan => {
  const n = land == 'funeral_plain' && plan == 'crews' ? 2 : 1, why = land + ' ' + plan
  // straight through
  const a = open(land, plan, n, ++seedNo)
  a.go(); a.op().fact = 'x'
  begin(a, why)
  finish(a, why)
  empty(a, why)
  // the server stops in the middle: nothing lost, nothing paid twice
  const b = open(land, plan, n, seedNo)
  b.go(); b.op().fact = 'x'
  begin(b, why)
  let i = 0
  b.run(12, () => act(b, i++))
  const before = JSON.parse(JSON.stringify(b.op())), purse = JSON.stringify(b.p.items)
  b.again()
  assert.strictEqual(field(b.w), 0, why + ': soldiers of before the stop came back')
  const saved = b.op()
  assert(saved, why + ': lost by the stop')
  assert.deepStrictEqual([saved.plan, saved.site.x, saved.blocks.length, saved.men.length], [before.plan, before.site.x, before.blocks.length, before.men.length], why)
  assert.strictEqual(JSON.stringify(b.p.items), purse, why + ': the purse changed with the stop')
  b.run(4)
  if (b.op().state != 'fight') begin(b, why + ' again')
  finish(b, why + ' after the stop')
  empty(b, why + ' after the stop')
  const won = JSON.stringify(b.p.items), times = b.w.said.filter(k => k == 'lnd.won').length
  b.again(); b.run(20)
  assert.strictEqual(JSON.stringify(b.p.items), won, why + ': paid twice')
  assert.strictEqual(times, 1, why + ': won twice')
}))
// a great storm hurts whoever stands in the open, and nobody else
{
  const run = exposed => {
    const was = EXTRA.stormExposed
    EXTRA.stormExposed = () => exposed
    const t = open('southern_ergs', 'inside', 1, 500)
    t.go(); t.op().fact = 'great'
    begin(t, 'great storm')
    let n = 0
    t.p.attack = () => n++
    t.run(60)
    EXTRA.stormExposed = was
    return n
  }
  assert(run(true) > 0, 'the great storm hurts nobody')
  assert.strictEqual(run(false), 0, 'the great storm hurts under cover')
}
// Tuek is named and nobody can hurt him, and his ice house stands, with the usual flag, whichever way the ground turns
;[[1, 0], [0, 1], [-1, 0], [0, -1]].forEach((d, k) => {
  const t = open('polar_cap', 'treat', 1, 510 + k), why = 'polar cap ' + d
  t.op().site.dx = d[0]; t.op().site.dz = d[1]
  t.go()
  t.op().fact = 'x'
  t.to({ x: t.op().site.x + 24, z: t.op().site.z + 24 })
  t.run(12)
  const tuek = tagged(t.w, 'dfg_land-atreides-p')
  assert.strictEqual(tuek.length, 1, why + ': not one Tuek but ' + tuek.length)
  assert(tuek[0].named && tuek[0].shown, why + ': Tuek has no name')
  assert(tuek[0].safe, why + ': Tuek can be killed')
  const house = t.op().blocks.filter(b => b[3] == 'icehouse'), is = (b, id) => t.w.blocks[b.slice(0, 3).join(',')].id == 'minecraft:' + id
  assert(house.filter(b => is(b, 'packed_ice')).length > 100, why + ': no ice house')
  const door = house.filter(b => is(b, 'dark_oak_door')), c = t.op().site
  assert.strictEqual(door.length, 2, why + ': no door')
  assert(Math.abs(Math.hypot(door[0][0] - c.x, door[0][2] - c.z) - 10) < 1.5, why + ': the door is not towards the flag')
  assert(t.op().blocks.some(b => !b[3] && is(b, 'white_banner') && Math.hypot(b[0] - c.x, b[2] - c.z) < 4), why + ': the flag is gone')
  // no pump inside the house
  ;[0, 1, 2].forEach(i => assert(!house.some(b => Math.hypot(b[0] - t.spot(i).x, b[2] - t.spot(i).z) < 4), why + ': the house stands on a pump'))
})
// the horn calls the whole guard, or every other man of a wary house
{
  const called = fact => {
    const t = open('polar_cap', 'draw', 1, 502)
    t.go(); t.op().fact = fact
    begin(t, 'the horn')
    t.run(3)
    t.to({ x: t.spot(3).x + 10, z: t.spot(3).z })
    assert(t.api.g.landsPolSound(t.api.s, t.p), t.p.told.join())
    t.run(2)
    const all = theirs(t)
    return [all.filter(en => en.to && Math.abs(en.to.x - t.p.x) < 2).length, all.length]
  }
  const whole = called('x'), half = called('wary')
  assert(whole[1] > 3 && whole[0] == whole[1], 'not the whole guard: ' + whole)
  assert(half[0] > 0 && half[0] < half[1], 'a wary guard all comes: ' + half)
}
// a crawler that is gone leaves the sand at once, not at the end of the fight
{
  const t = open('funeral_plain', 'spice', 1, 501)
  t.go(); t.op().fact = 'x'
  begin(t, 'a crawler gone')
  t.run(3)
  const rig = () => t.op().blocks.filter(b => b[3] == 'rig0')
  const first = rig()
  assert(first.length, 'no crawler on the sand')
  t.op().fp.gone[0] = 100
  t.run(12)
  assert.strictEqual(rig().length, 0, 'the crawler is still counted')
  assert.strictEqual(first.filter(b => t.w.blocks[b.slice(0, 3).join(',')]).length, 0, 'the crawler still stands')
}
// everybody leaves a fight: it is broken off; the operation given up takes everything down
LANDS.forEach((land, l) => {
  const plan = vm.runInContext('LANDS_RULES', E)[land].plans[0], t = open(land, plan, 1, 400 + l)
  t.go(); begin(t, land)
  t.run(10, i => act(t, i))
  t.w.players.forEach(p => { p.x = 9000; p.z = 9000 })
  t.run(70)
  assert.strictEqual(field(t.w), 0, land + ': soldiers without a player')
  assert(t.op().state != 'fight', land + ': a fight without anybody')
  t.to(t.op().site); t.run(4)
  t.api.g.landsStop(t.api.s, t.p)
  if (t.op()) t.api.g.landsStop(t.api.s, t.p)
  t.run(4)
  empty(t, land + ' given up')
})
console.log('lands wild: the game holds, at most', most, 'soldiers')
