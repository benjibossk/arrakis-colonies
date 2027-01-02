// The fight of a land (dune_lands_fight.js and the reserve of dune_lands_engine.js): node tools/test_lands_fight.js
// On the false server (fake_game.js), which cannot tell how a soldier walks or what an effect does: that is for a test in game.
// At the end, the same checks on scripts broken on purpose: each defect must be seen.
const assert = require('assert'), fs = require('fs'), path = require('path')
const { makeWorld, boot, player, seconds, kill, tagged, restart, read } = require('./fake_game.js')

const FILES = ['dune_convoy_engine.js', 'dune_outpost_engine.js', 'dune_war_engine.js', 'dune_leaders_engine.js', 'dune_field.js', 'dune_front_engine.js', 'dune_front.js', 'dune_convoy.js',
  'dune_lands.js', 'dune_lands_engine.js', 'dune_lands_fight.js', 'dune_lands_habbanya.js', 'dune_lands_retake.js', 'dune_lands_calm.js', 'dune_lands_seek.js', 'dune_outpost.js']
const NAMES = ['landsGet', 'landsStart', 'landsPlan', 'landsGo', 'landsStorm', 'landsStop', 'landsReinforce', 'landsPosts', 'landsPoint', 'fieldSummon', 'fieldScan']
const NATURAL = id => id == 'minecraft:sand' || id == 'minecraft:air' || id == 'minecraft:sandstone'
const EXTRA = {
  deepNatural: NATURAL, deepRock: () => false, leadName: h => 'lead ' + h,
  sixBuilt: (level, x, z) => !NATURAL(String(level.getBlock(x, Number(level.getHeight(null, x, z)) - 1, z).id))
}
const ORDER = 'dune:muster_atreides', PURSE = { 'dune:solari': 500, [ORDER]: 12, 'minecraft:bread': 100, 'legendarysurvivaloverhaul:purified_water_bottle': 100, 'create:iron_sheet': 100, 'minecraft:gunpowder': 100 }
const field = w => tagged(w, 'dune_field').length
const heard = (p, k) => p.told.indexOf('lnd.' + k) >= 0
const ours = w => tagged(w, 'dune_field_ours'), theirs = w => tagged(w, 'dune_field_theirs')

function hook(t) {
  t.cmds = []
  const run = t.api.s.runCommandSilent
  t.api.s.runCommandSilent = c => { t.cmds.push(String(c)); return run(c) }
  t.w.players.forEach(p => { p.server = t.api.s })
}
function open(land, plan, n, s) {
  const w = makeWorld(s), t = { w }
  t.api = boot(w, FILES, NAMES, EXTRA)
  for (let i = 0; i < (n || 1); i++) Object.assign(player(w, 'p' + i, 1000 + i, 1000).items, PURSE)
  t.p = w.players[0]
  hook(t)
  seconds(w, t.api, 2)
  t.api.g.landsStart(t.api.s, t.p, land)
  t.op = () => t.api.g.landsGet(t.api.s).ops.atreides
  t.run = (sec, every) => seconds(w, t.api, sec, i => { assert(field(w) <= 40, 'too many soldiers: ' + field(w)); return every ? every(i) : true })
  t.to = at => w.players.forEach((p, i) => { p.x = at.x + i; p.z = at.z; p.y = w.ground(p.x, p.z) })
  t.again = () => { t.api = restart(w, FILES, NAMES, EXTRA); hook(t) }
  t.to(t.op().site); t.run(3)
  if (plan) t.api.g.landsPlan(t.api.s, t.p, plan)
  t.run(3)
  return t
}
// Habbanya stormed: the players stand at the first post
function storm(n, s) {
  const t = open('habbanya', 'fight', n, s)
  t.op().fact = 'x' // no fact: the figures are under test, not the riddle
  const at = t.api.g.landsPosts(t.op())[0]
  t.to({ x: at.x + 1, z: at.z + 1 }); t.run(2)
  t.api.g.landsStorm(t.api.s, t.p)
  assert.strictEqual(t.op().state, 'fight', t.p.told.slice(-3).join())
  t.run(4)
  return t
}
const enemy = t => ({ isPlayer: () => false, getTags: () => ['dfg_land-atreides-m'] })
const hurt = (t, victim, by, type) => {
  const e = { entity: victim, source: { actual: by, getType: () => type || 'mob' }, damage: 10, cancelled: false, cancel() { this.cancelled = true } }
  victim.server = t.api.s
  t.w.tick += 40 // two seconds after the last blow
  if (by) by.server = t.api.s
  t.api.fire('EntityEvents.beforeHurt', e)
  return e
}
const die = (t, p, by, type) => {
  const e = { entity: p, server: t.api.s, source: { actual: by, getType: () => type || 'mob' }, cancelled: false, cancel() { this.cancelled = true } }
  t.api.fire('EntityEvents.death', e, 'minecraft:player')
  return e
}
const left = op => op.men.length + op.reserve
const goal = op => op.site

// ---------- health and blows ----------
function testVigour() {
  const t = storm(1, 1)
  const HP = { atreides_trooper: 60, harkonnen_trooper: 60, harkonnen_rifleman: 50, harkonnen_overseer: 110 }
  const all = ours(t.w).concat(theirs(t.w))
  assert(ours(t.w).length && theirs(t.w).length)
  all.forEach(en => { const k = String(en.type).split(':')[1]; assert.strictEqual(en.hp, HP[k], 'health of ' + k) })
  assert(t.cmds.filter(c => c.indexOf('summon') >= 0 && c.indexOf('dfg_land-') >= 0).every(c => c.indexOf('generic.max_health') >= 0), 'the health has no maximum to fill')
  const a = ours(t.w)[0], b = theirs(t.w)[0]
  assert.strictEqual(hurt(t, a, b).damage, 6, 'between soldiers')
  assert.strictEqual(hurt(t, t.p, b).damage, 2.5, 'on a player')
  assert.strictEqual(hurt(t, a, t.p).damage, 10, 'the blows of a player are their own')
  assert.strictEqual(hurt(t, t.p, null, 'fall').damage, 10)
  // three around him: one blow of the three in each second
  const three = [b, b, b].map(en => { const e = hurt(t, t.p, en); t.w.tick -= 40; return e })
  assert.deepStrictEqual(three.map(e => e.cancelled), [false, true, true], 'struck by all at once')
  t.w.tick += 40
  // the soldiers of the other systems: as before
  const other = tag => ({ isPlayer: () => false, getTags: () => ['dune_field', tag] })
  ;['dfg_front-3', 'dfg_ops-1', 'dune_fort', 'dune_raid'].forEach(tag => {
    assert.strictEqual(hurt(t, other(tag), other(tag)).damage, 10, tag)
    assert.strictEqual(hurt(t, t.p, other(tag)).damage, 10, tag)
  })
  t.cmds.length = 0
  t.api.g.fieldSummon(t.api.s, t.api.g.fieldScan(t.api.s), 'front-9', 'harkonnen_trooper', 'theirs', { x: t.p.x, z: t.p.z }, { x: t.p.x, z: t.p.z }, 'hold', '')
  const c = t.cmds.filter(x => x.indexOf('summon') >= 0)
  assert(c.length == 1 && c[0].indexOf('max_health') < 0 && c[0].indexOf('Health:') < 0, 'a soldier of the fronts is made stronger')
  // the great battle is new and uses the same soldiers and the same blows on purpose (dune_greatbattle.js)
  fs.readdirSync(path.join(__dirname, '../server/kubejs/server_scripts')).filter(f => f.indexOf('dune_lands') != 0 && f != 'dune_greatbattle.js').forEach(f =>
    assert(read(f).indexOf('landsVigour') < 0, f + ' uses the health of the lands'))
}
// ---------- the camp ----------
function testCamp() {
  ;[['habbanya', 'fight'], ['imperial_basin', 'wall']].forEach(([land, plan], k) => {
    const t = open(land, plan, 1, 10 + k), op = t.op()
    assert(op.camp && op.camp.built, land + ': no camp')
    const to = goal(op), far = Math.hypot(op.camp.x - to.x, op.camp.z - to.z)
    assert(far >= 70 && far <= 90, land + ': the camp is at ' + Math.round(far))
    assert(heard(t.p, 'camp'))
    const near = q => Math.hypot(Number(q.split(',')[0]) - op.camp.x, Number(q.split(',')[2]) - op.camp.z) < 12
    assert(Object.keys(t.w.blocks).filter(q => t.w.blocks[q]).some(near), 'no flag at the camp')
    t.w.blocks[(op.camp.x + 30) + ',64,' + op.camp.z] = { id: 'minecraft:oak_planks', mine: true }
    t.api.g.landsStop(t.api.s, t.p); t.api.g.landsStop(t.api.s, t.p)
    assert.strictEqual(t.op(), undefined)
    t.run(12)
    assert.deepStrictEqual(Object.keys(t.w.blocks).filter(q => t.w.blocks[q] && !t.w.blocks[q].mine), [], land + ': blocks of the camp left')
    assert.strictEqual(Object.keys(t.w.blocks).filter(q => t.w.blocks[q]).length, 1, 'the block of the player')
    assert.strictEqual(field(t.w), 0)
  })
}
// ---------- the reserve ----------
function testReserve() {
  const t = storm(1, 20), op = t.op()
  assert.strictEqual(left(op), 18, '12 of the House and 3 for each of 2 orders')
  assert.strictEqual(op.men.length, 16)
  op.reserve = 6
  assert(t.w.bars.some(b => /lnd\.bar\.(assault|signal)/.test(b)), 'no figures on the screen')
  // five fall: one comes back every 3 s, from the camp
  ours(t.w).slice(0, 5).forEach(en => kill(t.w, t.api, en))
  t.run(1)
  const had = t.op().reserve
  t.cmds.length = 0
  t.run(6)
  assert.strictEqual(had - t.op().reserve, 2, 'one man every 3 s')
  const born = t.cmds.filter(c => c.indexOf('summon') >= 0 && c.indexOf('dune_field_ours') >= 0)
  assert(born.length, 'nobody walks out of the camp')
  born.forEach(c => { const m = / summon \S+ (\S+) \S+ (\S+) /.exec(c); assert(Math.hypot(+m[1] - op.camp.x, +m[2] - op.camp.z) < 16, 'born away from the camp') })
  // orders: two more at most brought to six, by the one who paid, before the fight
  const u = open('habbanya', 'fight', 2, 21), force = left(u.op())
  u.api.g.landsReinforce(u.api.s, u.w.players[1])
  assert.strictEqual(left(u.op()), force, 'another purse')
  for (let i = 0; i < 9; i++) u.api.g.landsReinforce(u.api.s, u.p)
  assert.strictEqual(u.op().paid.order + u.op().extra, 6)
  assert.strictEqual(u.p.items[ORDER], 6)
  assert.strictEqual(left(u.op()), Math.round((12 + 18) * 1.08))
  u.api.g.landsStop(u.api.s, u.p); u.api.g.landsStop(u.api.s, u.p)
  assert.strictEqual(u.p.items[ORDER] + (u.p.items['dune:muster_mercenary'] || 0), 12, 'the orders come back whole')
  // the Basin keeps its own six
  const b = open('imperial_basin', 'wall', 1, 22)
  assert.strictEqual(b.op().reserve, 0)
}
// ---------- the player brought down ----------
function testDown() {
  const t = storm(2, 30)
  t.op().reserve = 6
  const items = JSON.stringify(t.p.items), reserve = t.op().reserve
  t.cmds.length = 0
  const e = die(t, t.p, enemy(t))
  assert(e.cancelled, 'the player dies')
  assert.strictEqual(t.op().down['id-p0'], 20)
  assert.strictEqual(reserve - t.op().reserve, 2, 'two men of the reserve')
  assert(die(t, t.p, enemy(t)).cancelled && reserve - t.op().reserve == 2, 'counted twice')
  assert(hurt(t, t.p, theirs(t.w)[0]).cancelled, 'struck while down')
  t.run(1)
  assert(t.cmds.some(c => c.indexOf('run tp p0 ') >= 0), 'not brought to the camp')
  assert.strictEqual(JSON.stringify(t.p.items), items, 'items lost')
  t.run(17)
  assert(t.op().down['id-p0'] > 0, 'up too soon')
  t.run(3)
  assert(!t.op().down['id-p0'] && heard(t.p, 'up'), 'never up')
  // deaths that are not of the battle are ordinary deaths
  const now = t.op().reserve
  t.run(12)
  assert(!die(t, t.p, null, 'fall').cancelled, 'a fall is taken for the battle')
  assert(!die(t, t.p, enemy(t), 'genericKill').cancelled, '/kill is stopped')
  assert(!die(t, t.p, { isPlayer: () => false, getTags: () => ['dfg_front-1'] }).cancelled, 'a soldier of a front')
  assert.strictEqual(t.op().reserve, now)
  // a blow of the battle, then the fall that follows
  hurt(t, t.p, theirs(t.w)[0])
  t.run(2)
  assert(die(t, t.p, null, 'fall').cancelled, 'the fall after a blow')
  // with no reserve left, two of those who stand; and never more than there are
  t.run(20)
  t.op().reserve = 0
  const stand = t.op().men.length
  assert(die(t, t.p, enemy(t)).cancelled)
  assert.strictEqual(stand - t.op().men.length, 2, 'a fall without a reserve is free')
  t.run(21)
  assert(die(t, t.p, enemy(t)).cancelled && t.op().down['id-p0'] == 20)
  // leaving the server saves the wait
  t.run(3)
  const wait = t.op().down['id-p0'], who = t.w.players.splice(0, 1)
  t.run(40)
  assert.strictEqual(t.op().down['id-p0'], wait, 'the wait runs without the player')
  t.w.players.unshift(...who)
  t.run(wait + 1)
  assert(!t.op().down['id-p0'])
  // out of the battle: an ordinary death
  t.p.x += 500
  assert(!die(t, t.p, enemy(t)).cancelled, 'far from the battle')
}
// ---------- defeat, victory ----------
function testEnd() {
  const t = storm(1, 40)
  t.op().reserve = 0
  ours(t.w).forEach(en => kill(t.w, t.api, en))
  t.run(27)
  assert(t.op() && t.op().state == 'fight', 'lost too soon')
  t.run(5)
  assert(t.w.said.indexOf('lnd.lost') >= 0 && !t.op(), 'never lost')
  t.again(); t.run(40)
  assert(!t.op() && !field(t.w), 'a battle comes back by itself')
  const u = storm(1, 41)
  u.run(3) // the signals are lit before the clock is moved on
  u.op().t = 1497
  u.run(6)
  assert(u.w.said.indexOf('lnd.lost') >= 0, 'no end after 25 minutes')
  // a lone player who wins: tools/test_lands_habbanya.js
}
// ---------- a restart in the middle of the battle ----------
function testRestart() {
  const t = storm(1, 50)
  ours(t.w).slice(0, 3).forEach(en => kill(t.w, t.api, en))
  t.run(2)
  die(t, t.p, enemy(t)); t.run(3)
  const before = JSON.parse(JSON.stringify(t.op())), blocks = Object.keys(t.w.blocks).filter(q => t.w.blocks[q]).length
  assert.strictEqual(left(before), 13, 'the dead are still counted')
  t.again()
  const saved = t.op()
  const figures = o => JSON.stringify([o.state, o.reserve, o.men.length, o.lost, o.camp, o.down])
  assert.strictEqual(figures(saved), figures(before))
  t.run(6)
  assert(ours(t.w).length <= t.op().men.length, 'soldiers twice: ' + ours(t.w).length + ' for ' + t.op().men.length)
  assert.strictEqual(Object.keys(t.w.blocks).filter(q => t.w.blocks[q]).length, blocks, 'the camp is raised twice')
  assert(left(t.op()) <= left(before), 'men from nowhere')
  // a fight saved by the version before: no reserve in it
  const u = storm(1, 51)
  const d = u.api.g.landsGet(u.api.s)
  delete d.ops.atreides.reserve
  u.run(3)
  assert(u.op().reserve >= 0 && u.op().state == 'fight')
}
// ---------- the cap ----------
function testCap() {
  const t = storm(8, 60)
  t.op().foes = 60
  for (let i = 0; i < 60; i++) t.op().men.push('atreides_trooper') // more men than the field takes
  t.run(60)
  assert(field(t.w) > 20 && field(t.w) <= 40, 'the cap: ' + field(t.w))
  assert(!t.w.bad.length, t.w.bad.join())
}

// ---------- the same checks on broken scripts: each defect must be seen ----------
const FIGHT = 'dune_lands_fight.js', ENGINE = 'dune_lands_engine.js', GAME = 'dune_lands.js'
const DEFECTS = [
  ['no more health', testVigour, FIGHT, 'const LANDS_TOUGH = 2.5', 'const LANDS_TOUGH = 1'],
  ['the maximum stays low', testVigour, FIGHT, ',attributes:[{id:"minecraft:generic.max_health",base:${hp}d}]', ''],
  ['soldiers hit each other as hard', testVigour, FIGHT, 'else if (landsSoldier(v)) e.damage = e.damage * LANDS_BLOW', ''],
  ['players are hit as hard', testVigour, FIGHT, 'e.damage = e.damage * LANDS_ON_PLAYER', ''],
  ['every soldier of the pack is softened', testVigour, FIGHT, "if (String(t).indexOf('dfg_land-') == 0)", 'if (true)'],
  ['the camp is beside the goal', testCamp, FIGHT, 'const LANDS_FROM = [80, 76, 84]', 'const LANDS_FROM = [20]'],
  ['the camp stays', testCamp, FIGHT, 'blocks: op.blocks })', 'blocks: [] })'],
  ['the reserve comes at once', testReserve, ENGINE, 'if (op.feed < LANDS_FEED) return false', ''],
  ['left in the cave', testBuried, 'dune_lands.js', 'if (y - en.y >= LANDS_BURIED)', 'if (false)'],
  ['born beside the player', testReserve, GAME, 'op.camp && !op.pit ? op.camp : from', 'from'],
  ['orders without a limit', testReserve, FIGHT, 'if (landsBrought(op) >= LANDS_ORDERS)', 'if (false)'],
  ['a fall costs nothing', testDown, ENGINE, 'const n = Math.min(LANDS_FALL, landsLeftMen(op)), kept', 'const n = 0, kept'],
  ['counted again while down', testDown, FIGHT, 'if (landsIsDown(op, p)) {', 'if (false) {'],
  ['any death is the battle', testDown, FIGHT, 'if (!landsDownable(s, op, p, e.source)) return', ''],
  ['/kill is stopped', testDown, FIGHT, "t == 'genericKill' || t == 'outOfWorld'", 'false'],
  ['the wait runs while away', testDown, FIGHT, 'if (!p || !p.isAlive()) return', 'if (!p) { op.down[id]--; return }'],
  ['the death is not stopped', testDown, FIGHT, '  landsDown(s, op, p, at)\n  e.cancel()', '  landsDown(s, op, p, at)'],
  ['never lost with nobody', testEnd, ENGINE, '(op.empty || 0) >= LANDS_EMPTY', 'false'],
  ['no limit of time', testEnd, ENGINE, 'op.t >= LANDS_LIMIT || ', ''],
  ['a fall without a reserve is free', testDown, ENGINE, 'const n = Math.min(LANDS_FALL, landsLeftMen(op))', 'const n = Math.min(LANDS_FALL, op.reserve || 0)'],
  ['all strike at once', testVigour, 'dune_lands_retake.js', 'now - was < LANDS_TEMPO', 'false'],
  ['the reserve is forgotten by a restart', testRestart, FIGHT, 'if (op.plan && op.reserve === undefined)', 'if (op.plan)'],
  ['no cap', testCap, FIGHT, 'landsRoom(ix) > 0 && ', ''],
  ['those born this second are not counted', testCap, FIGHT, '- (ix.born || 0) ', '']
]
// one of each side fallen into a cave under the sand
function testBuried() {
  const t = storm(1, 1)
  const lost = [ours(t.w)[0], theirs(t.w)[0]]
  lost.forEach(en => { en.y = t.w.ground(en.x, en.z) - 12 })
  t.run(2)
  lost.forEach(en => assert(en.y >= t.w.ground(en.x, en.z) - 1, 'left under the sand'))
}
const TESTS = [testBuried, testVigour, testCamp, testReserve, testDown, testEnd, testRestart, testCap]
TESTS.forEach(f => f())
console.log('lands fight: health, blows, camp, reserve, player down, end, restart and cap hold')
const real = fs.readFileSync
let missed = 0
DEFECTS.forEach(([name, test, file, from, to]) => {
  const src = read(file).replace(/\r/g, '')
  assert(src.indexOf(from) >= 0, `defect "${name}": the line has changed in ${file}`)
  fs.readFileSync = (path, ...a) => String(path).replace(/\\/g, '/').endsWith('/' + file) ? src.split(from).join(to) : real(path, ...a)
  let caught = ''
  try { test() } catch (x) { if (x.name == 'SyntaxError') throw x; caught = String(x.message).split('\n')[0] || 'failed' } finally { fs.readFileSync = real }
  if (!caught) missed++
  if (process.argv[2] == '-v' || !caught) console.log(`  defect "${name}": ${caught || 'NOT SEEN'}`)
})
assert.strictEqual(missed, 0, missed + ' defects not seen')
console.log(`lands fight ok, ${DEFECTS.length} defects put back and all seen`)
