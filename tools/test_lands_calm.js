// The worm, the spice blows and the storms during a battle of the lands (dune_lands_calm.js, docs/LIVING_STORY.md 5.8): what is
// spared, what is not, and when it stops. On the false server of tools/fake_game.js. Defects are put back at the end.
const assert = require('assert'), fs = require('fs')
const { makeWorld, boot, player, seconds, restart, read } = require('./fake_game')
const FILES = ['dune_convoy_engine.js', 'dune_outpost_engine.js', 'dune_war_engine.js', 'dune_leaders_engine.js', 'dune_field.js', 'dune_front_engine.js', 'dune_front.js', 'dune_convoy.js',
  'dune_lands.js', 'dune_lands_engine.js', 'dune_lands_fight.js', 'dune_lands_habbanya.js', 'dune_lands_retake.js', 'dune_lands_calm.js', 'dune_lands_seek.js', 'dune_outpost.js']
const NAMES = ['landsGet', 'landsStart', 'landsPlan', 'landsStorm', 'landsStop', 'landsPut', 'landsPosts', 'landsReach', 'landsLook', 'landsCard', 'landsCalm', 'landsCalmAt', 'landsStormless', 'LANDS_THUMP']
const NATURAL = id => id == 'minecraft:sand' || id == 'minecraft:air' || id == 'minecraft:sandstone'
const PURSE = { 'dune:solari': 500, 'dune:muster_atreides': 12, 'minecraft:bread': 100, 'legendarysurvivaloverhaul:purified_water_bottle': 100, 'create:iron_sheet': 100, 'minecraft:gunpowder': 100 }
const heard = (p, k) => p.told.filter(x => x == 'lnd.' + k).length
function open(s, wormRuns, lost, wormUp) {
  const extra = { deepNatural: NATURAL, deepRock: () => false, leadName: h => 'lead ' + h, sixBuilt: () => false, wormRuns: wormRuns || {}, wormUp: wormUp || {}, wormLost: (srv, k) => { (lost || []).push(k) } }
  const w = makeWorld(s), t = { w }
  t.api = boot(w, FILES, NAMES, extra)
  t.p = player(w, 'p0', 1000, 1000); t.p.server = t.api.s; Object.assign(t.p.items, PURSE)
  seconds(w, t.api, 2)
  t.api.g.landsStart(t.api.s, t.p, 'habbanya')
  t.op = () => t.api.g.landsGet(t.api.s).ops.atreides
  t.run = (n, every) => seconds(w, t.api, n, every)
  t.to = (x, z) => { t.p.x = x; t.p.z = z; t.p.y = w.ground(x, z) }
  t.again = () => { t.api = restart(w, FILES, NAMES, extra); t.p.server = t.api.s }
  t.calm = () => t.api.g.landsCalm(t.p)
  t.to(t.op().site.x, t.op().site.z); t.run(3)
  t.api.g.landsPlan(t.api.s, t.p, 'fight'); t.run(3)
  t.op().fact = 'x'
  t.storm = () => {
    const at = t.api.g.landsPosts(t.op())[0]
    t.to(at.x + 1, at.z + 1); t.run(2)
    t.api.g.landsStorm(t.api.s, t.p)
    assert.strictEqual(t.op().state, 'fight', t.p.told.slice(-3).join())
    t.run(2)
  }
  return t
}

// ---------- only while a fight is open, only on its ground, and said each time ----------
function testTruce() {
  const t = open(701), site = t.op().site
  assert(!t.calm() && !t.api.g.landsStormless(), 'spared before any fight')
  t.storm()
  assert(t.calm() && t.api.g.landsStormless(), 'steps call the worm in the middle of the fight')
  assert.strictEqual(heard(t.p, 'calm.on'), 1, 'said once at the start')
  t.p.vehicle = {}; assert(!t.calm(), 'a vehicle is spared'); t.p.vehicle = null
  const r = t.api.g.landsReach(t.op())
  t.to(site.x + r + 3, site.z); t.run(1)
  assert(!t.calm(), 'the desert outside is spared')
  assert.strictEqual(heard(t.p, 'calm.out'), 1, 'he walks out without a word')
  t.to(site.x + r - 5, site.z); t.run(1)
  assert(t.calm() && heard(t.p, 'calm.on') == 2, 'nothing said when he comes back')
  t.to(site.x + r + 3, site.z); t.run(1)
  assert.strictEqual(heard(t.p, 'calm.out'), 1, 'the same warning again and again')
}
// the fight ends: a delay that is told, then nothing
function testGrace() {
  const t = open(702)
  t.storm(); t.p.told = []
  t.op().state = 'work'; t.op().at = -1 // the post is taken
  t.run(2)
  assert.strictEqual(heard(t.p, 'calm.end'), 1, 'the end is not announced')
  assert(t.calm(), 'cut without a delay')
  t.run(t.api.g.LANDS_THUMP - 5); assert(t.calm(), 'shorter than announced')
  t.run(6); assert(!t.calm() && !t.api.g.landsStormless(), 'it never stops')
  assert.strictEqual(heard(t.p, 'calm.off'), 1, 'the end is not said')
}
function testDropped() {
  const t = open(703)
  t.storm(); t.p.told = []
  t.api.g.landsStop(t.api.s, t.p); t.api.g.landsStop(t.api.s, t.p)
  assert(!t.op(), 'not given up')
  assert(!t.calm() && !t.api.g.landsStormless(), 'it outlives an operation given up')
  assert.strictEqual(heard(t.p, 'calm.off'), 1, 'given up: not said')
  t.run(3); assert(!t.calm())
}
function testRestart() {
  const t = open(704)
  t.storm(); t.again(); t.run(2)
  assert(t.op().state == 'fight' && t.calm(), 'a fight still open is no longer covered after a restart')
  t.op().state = 'work'; t.op().at = -1; t.run(2)
  assert(t.calm()); t.api.g.landsPut(t.api.s); t.again(); t.run(2)
  assert(!t.calm(), 'it survives a restart without a fight')
}
// a wake already on its way at the start turns away, unless a machine or a command called it
function testQuell() {
  const runs = {}, lost = [], k = 'id-p0'
  const start = run => { runs[k] = run; const u = open(706, runs, lost); u.storm(); return lost.splice(0).length }
  assert.strictEqual(start({ kind: 'walk', reach: null, loud: false }), 1, 'the wake called by his steps still comes')
  assert.strictEqual(start({ kind: 'walk', reach: () => true, loud: false }), 0, 'a machine is forgiven')
  assert.strictEqual(start({ kind: 'walk', reach: null, loud: true }), 0, 'a harvester is forgiven')
}

// A worm already out of the sand: drawn away and gone, if his steps called it; the one after somebody else is not touched
function testTurned() {
  const worm = (t, prey) => {
    const en = { type: 'dune_worms:worm_chain', uuid: 'w' + prey, x: t.p.x + 30, y: 60, z: t.p.z, gone: false, aggroTargetEntity: { uuid: prey }, thumperTarget: null,
      getTags: () => ({ isEmpty: () => true, contains: () => false }), isAlive() { return !en.gone }, discard() { en.gone = true }, lure(at) { if (en.mad) return; en.thumperTarget = at; en.aggroTargetEntity = null } }
    t.w.entities.push(en); return en
  }
  const start = (up, mad) => { const t = open(707, {}, [], up); t.mine = worm(t, 'id-p0'); t.mine.mad = mad; t.other = worm(t, 'id-p9'); t.storm(); return t }
  const t = start({ 'id-p0': 1 })
  assert(t.mine.thumperTarget && Math.hypot(t.mine.thumperTarget.x - t.p.x, t.mine.thumperTarget.z - t.p.z) > 300, 'the worm already out still hunts him')
  assert(!t.other.thumperTarget, 'the worm of somebody else is drawn too')
  assert(!t.mine.gone, 'it vanishes under his eyes')
  t.mine.x += 200; t.run(2)
  assert(t.mine.gone, 'it stays for ever once far away')
  const slow = start({ 'id-p0': 1 }); slow.run(30)
  assert(slow.mine.gone, 'a worm that does not leave stays')
  const machine = start({}); machine.run(30)
  assert(!machine.mine.thumperTarget && !machine.mine.gone, 'the worm of a machine is forgiven')
  const mad = start({ 'id-p0': 1 }, true); mad.run(30)
  assert(!mad.mine.gone, 'a maddened worm is removed')
}
function testStruck() {
  const strike = run => {
    const up = { u: 1 }, runs = { u: Object.assign({ dim: 'd', x: 0, z: 0, end: 0, safe: 0, told: 0, id: 1 }, run) }
    const p = { uuid: 'u', x: 0, z: 0, level: { dimension: 'd' }, isAlive: () => true, isCreative: () => false, isSpectator: () => false }
    new Function('wormRuns', 'wormUp', 'server', `const WORM_SAFE = 10, WORM_LATE = 60, WORMSIGN = { walk: { near: 40 }, harvester: { near: 64 } }, overSand = () => true, immInBase = () => false, pranaStill = () => false,
      duneWakes = { running: () => true, arrived: () => true, surface: () => true }, wormLost = () => {}, wormRest = () => {};
      ${cut('dune_wormsign.js', 'wormRun')}; wormRun(server, 'u', wormRuns.u, 0)`)(runs, up, { players: [p] })
    assert(!runs.u, 'the worm did not come up')
    return !!up.u
  }
  assert(strike({ kind: 'walk', reach: null, loud: false }), 'the worm of his steps is not known')
  assert(!strike({ kind: 'walk', reach: null, loud: true }), 'the worm of a harvester passes for his steps')
  assert(!strike({ kind: 'harvester', reach: () => true, loud: false }), 'the worm of a machine passes for his steps')
}

// ---------- the scripts that read it ----------
const src = name => read(name).replace(/\r/g, '')
const cut = (name, fn) => { const m = new RegExp('^function ' + fn + '\\([\\s\\S]*?^\\}', 'm').exec(src(name)); assert(m, fn); return m[0] }
const line = (name, start) => { const m = src(name).split('\n').filter(l => l.indexOf(start) == 0)[0]; assert(m, start); return m }
function testWorm() {
  const make = calm => {
    const runs = {}
    const f = new Function('landsCalm', 'wormRuns', `const wormPending = {}, WORMSIGN = { walk: { s: 20 }, harvester: { s: 90 } }, wormWorld = () => true, awaitingOath = () => false, wormSpares = () => false,
      immInBase = () => false, wakeStart = () => 1, wakeSeen = () => ({}), soundAt = () => {}, TR = k => ({ color: () => k });
      ${cut('dune_wormsign.js', 'callWorm')}; return callWorm`)(calm, runs)
    return { f, runs }
  }
  const p = { uuid: 'u', level: { dimension: 'dune:arrakis' }, x: 0, y: 0, z: 0, server: { tickCount: 0 }, tell() {} }
  const a = make(() => true); a.f(p, 'walk'); assert(!a.runs.u, 'steps call the worm')
  a.f(p, 'walk', null, true); assert(a.runs.u && a.runs.u.loud, 'a harvester calls nothing')
  const b = make(() => true); b.f(p, 'harvester'); assert(b.runs.u, 'a machine calls nothing')
  const c = make(() => false); c.f(p, 'walk'); assert(c.runs.u, 'the rest of the desert is safe')
  assert(/callWorm\(p, 'walk', null, true\)/.test(cut('dune_harvest.js', 'harvWorm')), 'the harvester is taken for steps')
}
function testSand() {
  const run = calm => {
    const called = []
    const f = new Function('landsCalm', 'callWorm', `const HUM_WARN = 15, HUM_CALL = 30, hum = {}, wormPending = {}, overSand = () => true, onSand = () => true, wormWorld = () => true, BOUCLIER = { isOn: () => true },
      awaitingOath = () => false, wormSpares = () => false, immInBase = () => false, wormHear = () => {}, TR = k => ({ color: () => k });
      ${line('dune_survival.js', 'const calmGround')}\n${cut('dune_survival.js', 'shieldHum')}; return shieldHum`)(calm, (p, k) => called.push(k))
    const p = { uuid: 'u', tags: {}, addTag(t) { this.tags[t] = 1 }, removeTag(t) { delete this.tags[t] }, tell() {} }
    for (let i = 0; i < 40; i++) f(p)
    return [called.length, !!p.tags.dune_humming]
  }
  assert.deepStrictEqual(run(() => true), [0, false], 'the shield calls the worm in the battle')
  assert.deepStrictEqual(run(() => false), [1, true], 'the shield is silent everywhere')
  // the blows of spice: neither for a player in the battle, nor on its ground
  const blow = (calm, at) => {
    let cmds = 0
    const f = new Function('landsCalm', 'landsCalmAt', 'hit', `const onSand = () => true, fairPick = l => l[0], greenBlow = () => 0;
      ${line('dune_survival.js', 'const calmGround')}\n${cut('dune_survival.js', 'eruptionEpice').replace(/const cmd = [\s\S]*$/, 'hit(); return [] }')}\n${cut('dune_survival.js', 'eruptionsEpice')}; return eruptionsEpice`)(calm, at, () => cmds++)
    f({ server: { players: [{ uuid: 'u', x: 0, y: 0, z: 0, level: { dimension: 'dune:arrakis' }, isSpectator: () => false }] } })
    return cmds
  }
  assert.strictEqual(blow(() => true, () => false), 0, 'a spice blow under a player who fights')
  assert.strictEqual(blow(() => false, () => true), 0, 'a spice blow on the ground of the battle')
  assert.strictEqual(blow(() => false, () => false), 1, 'no more spice blows at all')
}
function testStorm() {
  let tick = null
  const d = { storm_left: 0, storm_warn: 40 }, seen = []
  const data = { getInt: k => d[k] || 0, putInt: (k, v) => { d[k] = v }, getBoolean: () => false, getDouble: () => 1e12, putDouble() {} }
  let on = true
  const body = /^ServerEvents\.tick\(e => \{[\s\S]*?^\}\)/m.exec(src('dune_storms.js'))[0]
  new Function('ServerEvents', 'landsStormless', 'seen', `const stormBlow = () => seen.push('blow'), stormEnd = () => {}, stormStart = () => seen.push('start'), stormWarn = () => seen.push('warn'), stormPlayers = () => [1],
    stormNow = () => 2e12, STORM_DAY = 1, DEEP_WEEK = 7, STORM_WARN = 1, deepTick = () => {}; ${body}`)({ tick: f => { tick = f } }, () => on, seen)
  const go = n => { for (let i = 1; i <= n; i++) tick({ server: { tickCount: i * 10, persistentData: data } }) }
  go(80)
  assert(d.storm_warn == 40 && !seen.length, 'a storm breaks out over the battle')
  on = false; go(4); assert.deepStrictEqual(seen, ['start'], 'the storm announced is forgotten')
  on = true; d.storm_left = 100; d.storm_warn = 0; go(2)
  assert.strictEqual(d.storm_left, 80, 'a storm already there stands still')
}
// ---------- the columns are announced before the first attack, and not after ----------
function testColumns() {
  const t = open(707), g = t.api.g
  t.p.told = []; g.landsLook(t.api.s, t.p, 'fight'); assert.strictEqual(heard(t.p, 'columns'), 1, 'the plan says nothing of the columns')
  t.p.told = []; g.landsCard(t.api.s, t.p); assert.strictEqual(heard(t.p, 'columns'), 1, 'the card says nothing of the columns')
  Object.assign(t.op(), { phase: 2, queue: [0], wait: 5, grip: 0 }); t.p.told = []; g.landsCard(t.api.s, t.p); assert.strictEqual(heard(t.p, 'columns'), 0)
}

const CALM = 'dune_lands_calm.js', SURV = 'dune_survival.js', GAME = 'dune_lands.js', BACK = 'dune_lands_retake.js'
const DEFECTS = [
  ['spared everywhere', testTruce, CALM, '<= landsThumps[h].r)', '<= 9999)'],
  ['vehicles are spared', testTruce, CALM, '!p.vehicle && ', ''],
  ['he walks out without a word', testTruce, CALM, "p.tell(TR('lnd.calm.out').color('red'))", ''],
  ['the warning at each step', testTruce, CALM, 'landsMem.clock - at.told[id] < LANDS_EDGE', 'false'],
  ['no delay', testGrace, CALM, 'was.left < 0 ? LANDS_THUMP', 'was.left < 0 ? 0'],
  ['never ends', testGrace, CALM, ': was.left - 1', ': was.left'],
  ['the end is silent', testGrace, CALM, "else if (!now) p.tell(TR('lnd.calm.off').color('red'))", ''],
  ['outlives the operation', testDropped, GAME, 'landsUncalm(s, op.house)', ''],
  ['every wake forgiven', testQuell, CALM, ' && !run.reach && !run.loud', ''],
  ['the wake of before still comes', testQuell, CALM, 'if (!was) landsQuell(s, p)', ''],
  ['the worm already out still hunts', testTurned, CALM, ' if (typeof wormUp == \'object\' && wormUp[k]) landsLureOff(s, p, k)', ''],
  ['every worm drawn away', testTurned, CALM, " || String(prey.uuid) != k", ''],
  ['it never goes', testTurned, CALM, '  landsDrawnOff(s)\n', ''],
  ['gone under his eyes', testTurned, CALM, 'if (near && ++d.n < LANDS_DRAWN_FOR) continue', ''],
  ['a mad worm removed', testTurned, CALM, 'if (alive && d.en.thumperTarget)', 'if (alive)'],
  ['the worm of a machine forgiven', testStruck, 'dune_wormsign.js', "if (run.kind == 'walk' && !run.reach && !run.loud) wormUp[k] = 1", 'if (true) wormUp[k] = 1'],
  ['steps still heard', testWorm, 'dune_wormsign.js', "  if (kind == 'walk' && !loud && typeof landsCalm == 'function' && landsCalm(player)) return\n", ''],
  ['the harvester taken for steps', testWorm, 'dune_harvest.js', "callWorm(p, 'walk', null, true)", "callWorm(p, 'walk')"],
  ['the shield still heard', testSand, SURV, 'wormSpares(p) || calmGround(p)) { hum[k] = 0', 'wormSpares(p)) { hum[k] = 0'],
  ['spice under the fighters', testSand, SURV, 'onSand(p) && !calmGround(p))', 'onSand(p))'],
  ['spice on the battlefield', testSand, SURV, " || (typeof landsCalmAt == 'function' && landsCalmAt(x, z))", ''],
  ['the storm breaks out', testStorm, 'dune_storms.js', "typeof landsStormless == 'function' && landsStormless()", 'false'],
  ['the columns are a surprise (plan)', testColumns, GAME, '  landsColumns(p, op)\n', ''],
  ['told again once they are there', testColumns, BACK, "op.land != 'habbanya' || op.phase", "op.land != 'habbanya'"]
]
;[testTruce, testGrace, testDropped, testRestart, testQuell, testTurned, testStruck, testWorm, testSand, testStorm, testColumns].forEach(f => f())
const real = fs.readFileSync
let missed = 0
DEFECTS.forEach(([name, test, file, from, to]) => {
  const text = src(file)
  assert(text.indexOf(from) >= 0, `defect "${name}": the line has changed in ${file}`)
  fs.readFileSync = (path, ...a) => String(path).replace(/\\/g, '/').endsWith('/' + file) ? text.split(from).join(to) : real(path, ...a)
  let caught = ''
  try { test() } catch (x) { if (x.name == 'SyntaxError') throw x; caught = String(x.message).split('\n')[0] || 'failed' } finally { fs.readFileSync = real }
  if (!caught) missed++
  if (process.argv[2] == '-v' || !caught) console.log(`  defect "${name}": ${caught || 'NOT SEEN'}`)
})
assert.strictEqual(missed, 0, missed + ' defects not seen')
console.log(`lands calm ok, ${DEFECTS.length} defects put back and all seen`)
