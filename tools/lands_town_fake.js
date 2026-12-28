// Shared by the tests of the three town lands (test_lands_arrakeen.js, _carthag.js, _tabr.js): the rules alone in a
// context of their own, stand-in players with a fixed seed, and the game side on the false server (fake_game.js).
// The stand-in players are guesses: they rank the plans, they do not measure the game. Guesses: a player downs one enemy
// in 5 s and a soldier one in 16 s, a player who has taken 60 s of blows falls; a plan costs its price in solari (a war
// order 24, 16 goods made and fetched 17), a minute is 5, a man left to hold the land 8, a hit on the town 8.
const assert = require('assert'), vm = require('vm'), fs = require('fs'), path = require('path')
const fake = require('./fake_game.js')
const DIR = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')

const MAN = 8, MINUTE = 5, FALL = 12, ORDER = 3
const VALUE = { order: 24, solari: 1, powder: 17 / 16, bread: 17 / 24, water: 17 / 16 }
const price = p => Object.keys(p).reduce((a, k) => a + VALUE[k] * p[k], 0)

// ---------- the rules ----------
// edit: { file, fn } rewrites one script before it runs, to try other values
function rules(file, names, edit) {
  const E = vm.createContext({ console, EntityEvents: { beforeHurt() { }, death() { } }, FRONT_FOES: {} })
  ;['dune_front_engine.js', 'dune_war_engine.js', 'dune_leaders_engine.js', 'dune_lands_engine.js', 'dune_lands_town.js', file].forEach(f => {
    let src = fake.read(f)
    if (edit && edit.file == f) src = edit.fn(src.replace(/\r/g, ''))
    vm.runInContext(src, E, { filename: f })
  })
  return vm.runInContext('({ LANDS_HOOKS, LANDS_RULES, TOWN_LIMIT, warNew, landsNew, landsOpen, landsChoose, landsLaunch, landsBack, townSize, ' + names + ' })', E)
}

// An operation of a land, the day just begun
function opened(R, land, plan, fact, n, house) {
  let x = 7
  const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647
  const op = R.landsOpen(R.landsNew(), R.warNew(), house || 'atreides', land, land == 'carthag' ? 'harkonnen' : land == 'sietch_tabr' ? 'fremen' : 'harkonnen', n || 1, 1, rnd)
  assert(op, 'no operation on ' + land)
  op.fact = fact
  const hook = R.LANDS_HOOKS[land]
  const men = ORDER * (hook.price[plan].order || 0)
  R.landsChoose(op, plan, Array(men).fill('soldier'))
  op.men = Array(men).fill('soldier')
  R.landsLaunch(op)
  op.t = 0
  return op
}

// Arms, one second of them. w: what the stand-in players carry from one second to the next
function clash(op, w, players, alive, rnd) {
  const near = Math.min(op.foes, alive), men = op.men.length
  if (!near) return
  let kill = players / 5 + men / 16
  while (kill >= 1) { op.foes--; kill-- }
  if (rnd() < kill) op.foes--
  if (op.foes < 0) op.foes = 0
  if (men && rnd() < near * (men / (men + 2)) / 60) { op.men.pop(); w.lost++ }
  w.hurt += near * (men ? 2 / (men + 2) : 1) / players
  if (w.hurt > 60) { w.hurt = 0; w.falls++; w.down = 30 }
}
const stand = () => ({ hurt: 0, lost: 0, falls: 0, down: 0, spent: 0 })

// What a day leaves: the share and the garrison when it is won, less the price, the minutes, the men and the falls
function gain(R, land, plan, won, op, w) {
  const hook = R.LANDS_HOOKS[land]
  return (won ? 60 + MAN * hook.held[plan] : 0) - price(hook.price[plan]) - MINUTE * op.t / 60 - MAN * w.lost - FALL * w.falls - w.spent
}

// Every plan against every fact, many times: a plan is the right one for one fact, none is right for two, and the fact
// at the same place in the list is the one that goes against it
function ranks(R, land, day, show) {
  let x = 1
  const rnd = () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296 }
  const { plans, facts } = R.LANDS_RULES[land], table = {}, won = {}, best = {}
  facts.forEach(fact => {
    table[fact] = {}
    plans.forEach(plan => {
      let a = 0, k = 0
      for (let i = 0; i < 200; i++) { const d = day(plan, fact, 1 + i % 3, rnd); a += d.gain; k += d.won ? 1 : 0 }
      table[fact][plan] = Math.round(a / 200)
      won[plan + '/' + fact] = k / 200
    })
    best[fact] = plans.slice().sort((a, b) => table[fact][b] - table[fact][a])[0]
  })
  if (show) console.log(land, JSON.stringify(table), JSON.stringify(best), JSON.stringify(won))
  assert.strictEqual(new Set(Object.values(best)).size, 3, land + ': a plan is never the right one ' + JSON.stringify({ table, best }))
  plans.forEach((plan, i) => assert(facts.every(f => f == facts[i] || table[f][plan] > table[facts[i]][plan]), `${land}: ${facts[i]} does not hurt ${plan} ` + JSON.stringify(table)))
  // no dead end: with any plan and any fact, alone or three, the day can be won
  Object.keys(won).forEach(k => assert(won[k] > 0.5, land + ': ' + k + ' is a dead end ' + won[k]))
}

// ---------- the game side ----------
const FILES = ['dune_convoy_engine.js', 'dune_outpost_engine.js', 'dune_war_engine.js', 'dune_leaders_engine.js', 'dune_field.js', 'dune_front_engine.js', 'dune_front.js', 'dune_convoy.js',
  'dune_lands.js', 'dune_lands_engine.js', 'dune_lands_fight.js', 'dune_lands_habbanya.js', 'dune_lands_retake.js', 'dune_lands_calm.js', 'dune_lands_seek.js', 'dune_lands_town.js', 'dune_outpost.js', 'dune_lands_build.js']
const NAMES = ['landsGet', 'landsMem', 'landsStart', 'landsPlan', 'landsCard', 'landsDawn', 'landsMine', 'LANDS_HOOKS', 'townSpot', 'warGet', 'warPut']
const NATURAL = id => id == 'minecraft:sand' || id == 'minecraft:air' || id == 'minecraft:sandstone'
const EXTRA = {
  deepNatural: NATURAL, deepRock: () => false, leadName: h => 'lead ' + h,
  sixBuilt: (level, x, z) => !NATURAL(String(level.getBlock(x, Number(level.getHeight(null, x, z)) - 1, z).id))
}
const PURSE = { 'dune:solari': 500, 'dune:muster_atreides': 12, 'minecraft:bread': 100, 'legendarysurvivaloverhaul:purified_water_bottle': 100, 'create:iron_sheet': 100, 'minecraft:gunpowder': 100 }

// A world, the players sworn to the Atreides, an operation on the land with its plan, its ground found
function open(file, land, plan, n, seed) {
  const w = fake.makeWorld(seed || 3), t = { w, most: 0 }, files = FILES.concat([file])
  t.api = fake.boot(w, files, NAMES, EXTRA)
  for (let i = 0; i < (n || 1); i++) { const p = fake.player(w, 'p' + i, 1000 + i, 1000); p.server = t.api.s; Object.assign(p.items, PURSE) }
  t.p = w.players[0]
  fake.seconds(w, t.api, 2)
  t.api.g.landsStart(t.api.s, t.p, land)
  t.op = () => t.api.g.landsGet(t.api.s).ops.atreides
  assert(t.op(), t.p.told.join())
  t.api.g.landsPlan(t.api.s, t.p, plan)
  assert.strictEqual(t.op().plan, plan, t.p.told.join())
  t.run = (sec, every) => fake.seconds(w, t.api, sec, i => { const f = fake.tagged(w, 'dune_field').length; t.most = Math.max(t.most, f); assert(f <= 32, 'too many soldiers: ' + f); return every ? every(i) : true })
  t.to = (at, who) => (who || w.players).forEach((p, i) => { p.x = at.x + i % 3; p.z = at.z; p.y = w.ground(p.x, p.z) })
  t.do = (name, p) => t.api.g.LANDS_HOOKS[land].commands[name](t.api.s, p || t.p)
  t.spot = side => t.api.g.townSpot(t.op().site, side)
  t.again = () => { t.api = fake.restart(w, files, NAMES, EXTRA); w.players.forEach(p => { p.server = t.api.s }) }
  t.ready = go => { t.to(t.op().site); t.run(3); assert(t.op().site.firm, 'the ground is never firm'); t.p.told = []; t.do(go); assert.strictEqual(t.op().state, 'fight', t.p.told.join()) }
  // the soldiers against us that stand on the field, struck down by ours
  t.strike = k => fake.tagged(w, 'dune_field_theirs').filter(en => en.tags.contains('dfg_land-atreides-m')).slice(0, k || 1).forEach(en => fake.kill(w, t.api, en))
  return t
}
const heard = (p, k) => p.told.indexOf('lnd.' + k) >= 0
// the day is over: no soldier, no flag, no block of ours left, nothing broken
function empty(t, why) {
  assert.strictEqual(t.op(), undefined, why + ': the operation is still there')
  t.run(12)
  assert.strictEqual(fake.tagged(t.w, 'dune_field').length, 0, why + ': soldiers left')
  assert.deepStrictEqual(Object.keys(t.w.blocks).filter(k => t.w.blocks[k]), [], why + ': blocks left')
  assert.deepStrictEqual(t.w.bad, [], why)
}

// ---------- the same checks on broken scripts: each defect must be seen ----------
function defects(list, checks, label) {
  const real = fs.readFileSync
  let missed = 0
  list.forEach(([name, file, from, to]) => {
    const src = real(path.join(DIR, file), 'utf8').replace(/\r/g, '')
    assert(src.includes(from), 'defect "' + name + '": the line has changed in ' + file)
    fs.readFileSync = (q, ...a) => String(q).replace(/\\/g, '/').endsWith('/' + file) ? src.replace(from, () => to) : real(q, ...a)
    let caught = ''
    try { checks() } catch (x) { if (x.name == 'SyntaxError') throw x; caught = String(x.message).split('\n')[0] } finally { fs.readFileSync = real }
    if (!caught) missed++
    if (process.argv[2] == '-v' || !caught) console.log('  defect "' + name + '": ' + (caught || 'NOT SEEN'))
  })
  assert.strictEqual(missed, 0, missed + ' defects not seen')
  console.log(label + ' ok, ' + list.length + ' defects put back and all seen')
}

module.exports = { rules, opened, clash, stand, gain, ranks, price, open, heard, empty, defects, fake, DIR }
