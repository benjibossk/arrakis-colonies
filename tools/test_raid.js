// Rules of the quiet raids (server/kubejs/server_scripts/dune_raid_engine.js), and what their game file needs.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const root = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')
const ctx = vm.createContext({ Math, Object, JSON })
const read = f => fs.readFileSync(path.join(root, f), 'utf8')
vm.runInContext(read('dune_ops_engine.js') + read('dune_raid_engine.js') + `
this.api = { DRD_PLACES, DRD_GUARDS, DRD_RAIDS, DRD_ANSWERS, DRD_NAMES, DRD_TEMPERS, DRD_SIGHT, DRD_ALERT, DRD_RETURNS, drdCommander, drdAnswer, drdLearn,
  drdGuards, drdFactor, drdAngle, drdSense, drdEye, drdWatch, drdSilent, drdHelp, drdStart, drdNow, drdCache, drdNext, drdLose, drdAlarm, drdSearch,
  drdSecond, drdKill, drdDeath, drdZone, drdUse, drdClue, drdOutNeed, drdClean, drdPay, drdEstimate, opsClock }`, ctx)
const A = ctx.api, plain = x => JSON.parse(JSON.stringify(x))

// ---------- the data ----------
Object.keys(A.DRD_RAIDS).forEach(id => {
  const raid = A.DRD_RAIDS[id], place = A.DRD_PLACES[raid.place]
  assert(place && place.caches.length == 3 && raid.item, id)
  raid.steps.forEach(s => assert(s.id && s.min > 0))
})
assert.strictEqual(A.drdEstimate('orders'), 80, '30 minutes of scouting and 50 of raid, as the document says')
// six guards alone, more posts with more players, never more than the cap of the document with the help
assert.strictEqual(A.drdGuards(1, null).length, 6)
assert.deepStrictEqual([2, 4, 8].map(n => A.drdGuards(n, null).length), [7, 9, 11])
for (let n = 1; n <= 8; n++) Object.keys(A.DRD_ANSWERS).concat(null).forEach(answer => {
  const list = A.drdGuards(n, answer)
  assert.strictEqual(new Set(list.map(g => g.id)).size, list.length, 'guard ids ' + answer)
  assert(list.length + A.drdHelp(n, 'harsh') <= 24, `${n} ${answer}: more than 24 enemies`)
  list.forEach(g => assert(g.posts.length && g.troop.indexOf('harkonnen_') == 0, g.id))
})
// each wrong cache can be ruled out by watching someone, whoever the commander and his answer are
Object.keys(A.DRD_ANSWERS).concat(null).forEach(answer => {
  assert.deepStrictEqual(plain(A.drdGuards(1, answer).map(g => g.clue).filter(c => c).sort()), [1, 2], 'clues ' + answer)
})
// one answer for each way in, and each gives something up
assert.deepStrictEqual(Object.keys(A.DRD_ANSWERS).map(k => A.DRD_ANSWERS[k].after).sort(), ['breach', 'drain', 'gate', 'roof'])
Object.values(A.DRD_ANSWERS).forEach(a => assert(a.move || a.drop, 'an answer weakens something'))

// ---------- seeing and hearing ----------
const eye = { x: 0, y: 0, z: 0, yaw: 0 }, env = { night: false, lamps: false, los: true, factor: 1 }
const who = (x, z, more) => Object.assign({ x, y: 0, z, crouch: false, sprint: false }, more)
assert.strictEqual(A.drdAngle(0, 0, 5), 0)
assert.strictEqual(A.drdAngle(90, -5, 0), 0)
assert.strictEqual(A.drdAngle(180, 0, 5), 180)
assert(A.drdSense(eye, who(0, 10), env) > 0, 'in front')
assert.strictEqual(A.drdSense(eye, who(0, -10), env), 0, 'behind')
assert.strictEqual(A.drdSense(eye, who(0, 10), Object.assign({}, env, { los: false })), 0, 'a wall')
assert.strictEqual(A.drdSense(eye, who(0, 23), env), 0, 'too far')
assert.strictEqual(A.drdSense(eye, who(0, 10, { crouch: true }), env), 0, 'crouched at 10')
assert(A.drdSense(eye, who(0, 7, { crouch: true }), env) > 0, 'crouched at 7')
assert.strictEqual(A.drdSense(eye, who(0, 7, { crouch: true }), Object.assign({}, env, { night: true })), 0, 'crouched at 7 by night')
assert(A.drdSense(eye, who(0, 7, { crouch: true }), Object.assign({}, env, { night: true, lamps: true })) > 0, 'but not under lamps')
assert(A.drdSense(eye, who(0, -2), env) > 0, 'a step behind is heard')
assert.strictEqual(A.drdSense(eye, who(0, -2, { crouch: true }), env), 0, 'unless crouched')
assert(A.drdSense(eye, who(0, -4, { sprint: true }), Object.assign({}, env, { los: false })) > 0, 'running is heard through a wall')

// a man in the open: doubt, then seen, then the shout, three seconds later
let g = A.drdEye(), at = { x: 1, y: 0, z: 1 }, said = []
for (let i = 0; i < 40 && said.indexOf('shout') < 0; i++) said.push(A.drdWatch(g, A.drdSense(eye, who(0, 12), env), at))
assert.deepStrictEqual(said.filter(x => x), ['doubt', 'spotted', 'shout'])
assert.strictEqual(said.indexOf('shout') - said.indexOf('spotted'), A.DRD_SIGHT.shout)
// a glimpse: doubt, then lost
g = A.drdEye()
assert.strictEqual(A.drdWatch(g, 40, at), 'doubt')
said = []
for (let i = 0; i < 20; i++) said.push(A.drdWatch(g, 0, null))
assert.deepStrictEqual(said.filter(x => x), ['lost'])
assert.strictEqual(g.m, 0)

// the blow in the back
let run = A.drdStart('orders', 1, 1, 'standard', 4, null)
assert(A.drdSilent(run, A.drdEye(), eye, who(0, -1.5, { crouch: true })))
assert(!A.drdSilent(run, A.drdEye(), eye, who(0, 1.5, { crouch: true })), 'from the front')
assert(!A.drdSilent(run, A.drdEye(), eye, who(0, -1.5)), 'standing')
A.drdAlarm(run, at)
assert(!A.drdSilent(run, A.drdEye(), eye, who(0, -1.5, { crouch: true })), 'during the alarm')

// ---------- the fort ----------
// help after 90 s, the alarm falls into a search then calm, the papers are burnt after 120 s of alarm
const seconds = (r, n, seen) => { let all = []; for (let i = 0; i < n; i++) all = all.concat(plain(A.drdSecond(r, seen))); return all }
run = A.drdStart('orders', 1, 1, 'standard', 4, null)
assert(A.drdAlarm(run, at) && !A.drdAlarm(run, at))
assert.deepStrictEqual(seconds(run, 60, false), ['search'])
assert.deepStrictEqual(seconds(run, 60, false), ['calm'])
assert.strictEqual(run.alert, 'calm')
A.drdAlarm(run, at)
assert.deepStrictEqual(seconds(run, 60, true), ['help', 'burnt'])
assert.strictEqual(run.state, 'lost')
assert.strictEqual(run.why, 'burnt')
// with the copy in hand, nothing burns
run = A.drdStart('orders', 1, 1, 'standard', 4, null)
run.copied = true
A.drdAlarm(run, at)
assert.deepStrictEqual(seconds(run, 200, true), ['help'])
// a dead man is missed after 40 s
run = A.drdStart('orders', 1, 1, 'standard', 4, null)
A.drdKill(run, 'back', at)
A.drdKill(run, 'back', at)
assert.strictEqual(run.kills, 1)
assert.deepStrictEqual(seconds(run, 39, false), [])
assert.deepStrictEqual(seconds(run, 1, false), ['missed'])
assert.strictEqual(run.alert, 'search')
// three falls
run = A.drdStart('orders', 1, 1, 'standard', 4, null)
assert(!A.drdDeath(run) && !A.drdDeath(run) && A.drdDeath(run))
assert.strictEqual(run.why, 'deaths')

// ---------- in, the papers, out ----------
assert.strictEqual(A.drdZone('bunker', { x: 10.5, y: 1, z: 18 }), 'gate')
assert.strictEqual(A.drdZone('bunker', { x: 8.5, y: 1, z: 2 }), 'drain')
assert.strictEqual(A.drdZone('bunker', { x: 10, y: 6, z: 10 }), 'roof')
assert.strictEqual(A.drdZone('bunker', { x: 6, y: 1, z: 8 }), 'breach')
assert.strictEqual(A.drdZone('bunker', { x: -3, y: 1, z: 8 }), '')
run = A.drdStart('orders', 1, 1, 'standard', 4, null)
const real = A.drdCache(run), bad = (real + 1) % 3
assert.strictEqual(A.drdUse(run, real, 'minecraft:paper', false), 'sneak')
assert.strictEqual(A.drdUse(run, real, 'minecraft:dirt', true), 'item')
assert.strictEqual(A.drdUse(run, bad, 'minecraft:paper', true), 'empty')
assert(!A.drdClean(run), 'a trace is left')
assert.strictEqual(A.drdUse(run, real, 'minecraft:paper', true), 'ok')
assert.strictEqual(A.drdUse(run, real, 'minecraft:paper', true), 'done')
// the two clues leave one cache
for (let seed = 0; seed < 6; seed++) {
  run = A.drdStart('orders', 1, 1, 'standard', seed, null)
  const wrong = A.drdGuards(1, null).map(x => A.drdClue(run, x)).filter(x => x >= 0)
  assert.deepStrictEqual([0, 1, 2].filter(c => wrong.indexOf(c) < 0), [A.drdCache(run)])
}

// ---------- the whole raid, the times, the commander who learns ----------
let com = A.drdCommander(5)
assert.strictEqual(A.drdAnswer(com), null)
const ways = { drain: 'bars', gate: 'lamps', roof: 'roofpair', breach: 'watch' }
Object.keys(ways).forEach(way => {
  run = A.drdStart('orders', 1, 1, 'standard', 4, null)
  run.way = way
  let out = ''
  while (out != 'won') { A.opsClock(run, 60, ['a']); out = A.drdNext(run) }
  assert.deepStrictEqual(plain(run.log.map(l => [l.step, l.sec, l.min])), [['approach', 60, 3], ['scout', 60, 27], ['copy', 60, 35], ['exit', 60, 15]])
  assert.deepStrictEqual(plain(run), plain(JSON.parse(JSON.stringify(run))), 'survives a save')
  assert.strictEqual(A.drdAnswer(A.drdLearn(com, run, 9)), ways[way])
})
assert(A.drdPay(run, true) > A.drdPay(run, false))
// a lost raid teaches him nothing, the third success removes him
let lost = A.drdStart('orders', 1, 1, 'standard', 4, null)
A.drdLose(lost, 'given_up')
assert.strictEqual(A.drdLearn(com, lost, 9), com)
assert.strictEqual(lost.log[0].failed, true)
for (let i = 1; i < A.DRD_RETURNS; i++) { com = A.drdLearn(com, run, 9); assert.strictEqual(com.won, i) }
com = A.drdLearn(com, run, 9)
assert.strictEqual(com.won, 0)

// ---------- the game file: every text it asks for exists in English ----------
const game = read('dune_raid.js')
const lang = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'server', 'kubejs', 'assets', 'dune', 'lang', 'en_us.json'), 'utf8'))
const want = []
;[...game.matchAll(/(?:TR|TO|dvButton)\('(raid\.[a-z_.]*)'([^+\w]|$)/gm)].forEach(m => { if (!m[1].endsWith('.')) want.push(m[1]) })
A.DRD_RAIDS.orders.steps.forEach(s => want.push('raid.step.' + s.id, 'raid.how.' + s.id))
A.DRD_GUARDS.forEach(x => want.push('raid.note.' + x.id))
Object.keys(A.DRD_ANSWERS).forEach(k => { want.push('raid.answer.' + k); (A.DRD_ANSWERS[k].add || []).forEach(x => want.push('raid.note.' + x.id)) })
A.DRD_PLACES.bunker.caches.forEach(c => want.push('raid.clue.' + c.name))
A.DRD_NAMES.forEach(n => want.push('raid.name.' + n))
A.DRD_TEMPERS.forEach(n => want.push('raid.temper.' + n))
;['calm', 'search', 'alarm'].forEach(x => want.push('raid.bar.' + x))
;['unseen', 'doubt', 'seen', 'hunted', 'searched', 'lost'].forEach(x => want.push('raid.hud.' + x))
;['missed', 'search', 'calm', 'burnt'].forEach(x => want.push('raid.event.' + x))
;['burnt', 'deaths', 'given_up'].forEach(x => want.push('raid.lost.' + x))
;['empty', 'item', 'sneak', 'done'].forEach(x => want.push('raid.cache.' + x))
;['run', 'won', 'lost'].forEach(x => want.push('raid.state.' + x))
const missing = [...new Set(want)].filter(k => !lang['dune.' + k])
assert.deepStrictEqual(missing, [], 'missing texts')

// ---------- the game file against a false desert ----------
function desert() {
  const W = { cmds: [], told: [], free: true, saved: [], sweeps: 0, tick: 13, players: [], store: {}, on: {} }
  const text = k => ({ k: k, color() { return this } })
  const lvl = { isLoaded: () => true, getHeight: () => 71, getBlock: () => ({ id: 'minecraft:sand' }), getEntities: () => { W.sweeps++; return [] } }
  W.s = { getLevel: () => lvl, getTickCount: () => W.tick, runCommandSilent: c => { W.cmds.push(c) }, tell: () => {}, scheduleInTicks: () => {},
    persistentData: { getString: k => W.store[k] || '', putString: (k, v) => { W.store[k] = v }, getInt: () => 0 },
    getStructureManager: () => ({ getOrCreate: () => ({ fillFromWorld: (l, a, b) => W.saved.push([a, b]) }), save: () => true }) }
  const events = new Proxy({}, { get: (t, n) => function () { (W.on[n] = W.on[n] || []).push(arguments[arguments.length - 1]) } })
  const g = { Math, Object, JSON, Date, console: { info() {}, error: m => { throw new Error(m) } }, Java: { loadClass: () => ({}) },
    ServerEvents: events, BlockEvents: events, EntityEvents: events, PlayerEvents: events, FrontPos: function (x, y, z) { this.x = x; this.y = y; this.z = z },
    CampHeightmap: {}, joueurs: () => W.players, playerNamed: () => null, greenFree: () => W.free, deepNatural: () => true, TR: text, TO: text, TJ: k => k,
    frontPlayerCount: () => 2, difficultyName: () => 'standard', soundAt() {}, dvButton: text, dvTellraw() {}, frontGive() {}, opsTime: String }
  vm.createContext(g)
  vm.runInContext(read('dune_ops_engine.js') + read('dune_raid_engine.js') + game + '\nthis.f = { drdBuild, drdRestore, drdSecondTick, drdLoad, drdMem }', g)
  W.f = g.f
  W.player = name => { const p = { username: name, uuid: name, x: 0, y: 72, z: 0, level: { dimension: 'dune:arrakis' }, isAlive: () => true, isSpectator: () => false,
    isCrouching: () => false, tell: t => W.told.push(t.k) }; W.players.push(p); return p }
  return W
}
const site = () => ({ x: 0, y: 70, z: 0, n: 1 })
{
  const W = desert(), size = A.DRD_PLACES.bunker.size, data = W.f.drdLoad(W.s)
  data.site = site(); data.run = A.drdStart('orders', 1, 1, 'standard', 4, null)
  assert(W.f.drdBuild(W.s, data))
  // the ground three blocks lower is saved, and filled under the fort
  assert(W.cmds.some(c => c.indexOf(`fill 0 67 0 ${size[0] - 1} 69 ${size[2] - 1} minecraft:sandstone replace minecraft:air`) >= 0), 'no floating fort')
  const from = W.saved[0][0], dim = W.saved[0][1]
  assert(from.y <= 67 && from.y + dim.y >= 70 + size[1], 'all that is written is saved')
  // given back at the very place it was taken, but never under a player nor over a new base
  data.run = null; data.old = [data.site]; data.site = null
  const p = W.player('ana'); p.x = 10; p.z = 10
  W.cmds.length = 0
  W.f.drdRestore(W.s, data); assert.strictEqual(data.old.length, 1, 'somebody stands there')
  p.x = 300; W.f.drdRestore(W.s, data)
  assert(W.cmds[0].endsWith(`place template dune:raid_1 ${from.x} ${from.y} ${from.z}`), W.cmds[0])
  W.cmds.length = 0; data.old = [site()]; W.free = false
  W.f.drdRestore(W.s, data)
  assert.strictEqual(W.cmds.length + data.old.length, 0, 'a base is never overwritten')
}
{
  // a base on the ground of the fort: the raid is called off, nothing is written
  const W = desert(), data = W.f.drdLoad(W.s), p = W.player('ana')
  data.site = Object.assign(site(), { saved: true }); data.run = A.drdStart('orders', 1, 1, 'standard', 4, null)
  W.free = false; W.f.drdSecondTick(W.s)
  assert(!data.run && !data.site && !W.cmds.some(c => / place | fill /.test(c)) && W.told.includes('raid.no_place'))
  // no raid: the men are looked for every ten seconds only
  W.sweeps = 0
  for (W.tick = 13; W.tick < 413; W.tick += 20) W.f.drdSecondTick(W.s)
  assert.strictEqual(W.sweeps, 2)
}
{
  // the bearer of the copy is gone for good: the others copy it again
  const W = desert(), data = W.f.drdLoad(W.s), p = W.player('ana'); p.x = 60
  data.com = A.drdCommander(1); data.site = site(); data.run = A.drdStart('orders', 1, 2, 'standard', 4, null)
  Object.assign(data.run, { built: true, way: 'gate', copied: true, holder: 'bo', step: A.DRD_RAIDS.orders.steps.findIndex(x => x.id == 'exit') })
  A.drdGuards(8, null).forEach(x => { data.run.dead[x.id] = true })
  for (let i = 0; i < 59; i++) W.f.drdSecondTick(W.s)
  assert(data.run.copied, 'a minute to come back')
  W.f.drdSecondTick(W.s)
  assert(!data.run.copied && A.drdNow(data.run).id == 'copy' && W.told.includes('raid.copy_lost'))
}
console.log('raid: ok')
