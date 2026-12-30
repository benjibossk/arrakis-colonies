// Rules of the quiet raids (server/kubejs/server_scripts/dune_raid_engine.js and dune_raid_more.js), and what their game files need.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const root = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')
const ctx = vm.createContext({ Math, Object, JSON })
const read = f => fs.readFileSync(path.join(root, f), 'utf8')
vm.runInContext(read('dune_ops_engine.js') + read('dune_raid_engine.js') + read('dune_raid_more.js') + `
this.api = { DRD_PLACES, DRD_GUARDS, DRD_RAIDS, DRD_ANSWERS, DRD_NAMES, DRD_TEMPERS, DRD_SIGHT, DRD_ALERT, DRD_RETURNS, drdCommander, drdAnswer, drdLearn,
  drdGuards, drdFactor, drdAngle, drdSense, drdEye, drdWatch, drdSilent, drdHelp, drdStart, drdNow, drdCache, drdNext, drdLose, drdAlarm, drdSearch,
  drdSecond, drdKill, drdDeath, drdZone, drdUse, drdClue, drdOutNeed, drdClean, drdPay, drdEstimate, opsClock,
  DRD_ROUND, DRD_WORDS, DRD_HEAR, DRD_WINDS, DRD_POTS, DRD_SPREAD, DRD_CAPTIVES, drdPlaceId, drdPlaceOf, drdAim, drdHabit, drdSealed, drdSlack, drdGarrison, drdRelief, drdNose,
  drdPart, drdPaid, drdWords, drdListen, drdHeard, drdSay, drdCell, drdHatch, drdHeads, drdStoreNew, drdNextPile, drdLight, drdWake, drdFire, drdStepDone, drdLost }`, ctx)
const A = ctx.api, plain = x => JSON.parse(JSON.stringify(x))

// ---------- the data ----------
Object.keys(A.DRD_RAIDS).forEach(id => {
  const raid = A.DRD_RAIDS[id]
  assert(raid.steps.some(s => s.id == raid.back) && raid.lost && raid.prize, id)
  assert(A.DRD_ROUND.some(p => A.DRD_PLACES[p].aims.includes(id)), id + ' is never played')
  raid.steps.forEach(s => assert(s.id && s.min > 0))
})
assert.strictEqual(A.DRD_PLACES.bunker.caches.length, 3)
assert.strictEqual(A.drdEstimate('orders'), 13, 'the minutes of docs/MORE_CONTENT.md')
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
// what was won falls after a long alarm: a minute is left to win it again, not an instant defeat
A.drdLost(run)
assert(run.state != 'lost' && !run.copied)
assert.deepStrictEqual(seconds(run, 59, true), [])
assert.deepStrictEqual(seconds(run, 1, true), ['burnt'])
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
  assert.deepStrictEqual(plain(run.log.map(l => [l.step, l.sec, l.min])), [['approach', 60, 2], ['scout', 60, 5], ['copy', 60, 3], ['exit', 60, 3]])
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
const game = read('dune_raid.js') + read('dune_raid_aims.js')
const lang = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'server', 'kubejs', 'assets', 'dune', 'lang', 'en_us.json'), 'utf8'))
const want = []
;[...game.matchAll(/(?:TR|TO|dvButton)\('(raid\.[a-z_.]*)'([^+\w]|$)/gm)].forEach(m => { if (!m[1].endsWith('.')) want.push(m[1]) })
Object.keys(A.DRD_ANSWERS).forEach(k => want.push('raid.answer.' + k))
A.DRD_PLACES.bunker.caches.forEach(c => want.push('raid.clue.' + c.name))
A.DRD_NAMES.forEach(n => want.push('raid.name.' + n))
A.DRD_TEMPERS.forEach(n => want.push('raid.temper.' + n))
;['calm', 'search', 'alarm'].forEach(x => want.push('raid.bar.' + x))
;['unseen', 'doubt', 'seen', 'hunted', 'searched', 'lost'].forEach(x => want.push('raid.hud.' + x))
;['missed', 'search', 'calm'].forEach(x => want.push('raid.event.' + x))
;['burnt', 'deaths', 'given_up'].forEach(x => want.push('raid.lost.' + x))
;['empty', 'item', 'sneak', 'done'].forEach(x => want.push('raid.cache.' + x))
;['run', 'won', 'lost'].forEach(x => want.push('raid.state.' + x))
// the texts of the other forts and aims, asked for the way the game does
const keys = vm.createContext({ Math, Object, JSON, ItemEvents: { entityInteracted() {} } })
vm.runInContext(read('dune_ops_engine.js') + read('dune_raid_engine.js') + read('dune_raid_more.js') + read('dune_raid_aims.js') + '\nthis.k = { drdText, drdAimText, drdNoteText }', keys)
;[...game.matchAll(/(?:TR|TO|dvButton)\('(tr_raid\.[a-z_.]*)'([^+\w]|$)/gm)].forEach(m => { if (!m[1].endsWith('.')) want.push(m[1]) })
;[...game.matchAll(/drdTellNear\(s, data, '([a-z_.]*)'/g)].forEach(m => want.push(m[1]))
Object.keys(A.DRD_RAIDS).forEach(id => {
  A.DRD_RAIDS[id].steps.forEach(s => want.push(keys.k.drdText('step', s.id), keys.k.drdText('how', s.id)))
  want.push('tr_raid.aim.' + id, keys.k.drdText('lost', A.DRD_RAIDS[id].lost), ...[['won', 'won'], ['got', 'copied'], ['gone', 'copy_lost']]
    .filter(x => id != 'store' || x[0] != 'gone').map(x => keys.k.drdAimText({ id: id }, x[0], x[1])))
})
A.DRD_ROUND.forEach(p => {
  want.push('tr_raid.place.' + p)
  Object.keys(A.DRD_PLACES[p].seal).forEach(w => want.push('tr_raid.sealed.' + w))
  A.DRD_PLACES[p].aims.forEach(id => Object.keys(ways).map(w => ways[w]).concat(null).forEach(answer => {
    A.drdGarrison(Object.assign(A.drdStart(id, 1, 8, 'standard', 1, A.DRD_PLACES[p].answers[answer] ? answer : null, { place: p, habit: 'listener' }))).forEach(g => want.push(keys.k.drdNoteText({ id: id }, g)))
  }))
})
A.DRD_WORDS.forEach(w => want.push('tr_raid.word.' + w))
;['horn', 'pairs', 'listener', 'wary'].forEach(x => want.push('tr_raid.habit.' + x))
;['done', 'key', 'empty'].forEach(x => want.push('tr_raid.hatch.' + x))
;['known', 'short'].forEach(x => want.push('tr_raid.prize.' + x))
want.push('raid.lost.burnt', 'tr_raid.lost.killed', 'why.tr_raid')
const missing = [...new Set(want)].filter(k => !lang['dune.' + k])
assert.deepStrictEqual(missing, [], 'missing texts')

// ---------- the game file against a false desert ----------
function desert() {
  const W = { chests: [], ents: [], later: [], seconds: 0, cmds: [], told: [], free: true, saved: [], sweeps: 0, tick: 13, players: [], store: {}, on: {}, paid: [], reps: [], plans: 0 }
  const text = k => ({ k: k, color() { return this } })
  const lvl = { isLoaded: () => true, getHeight: () => 71, getBlock: () => ({ id: 'minecraft:sand' }),
    getChunkSource: () => ({ getChunkNow: (cx, cz) => ({ getBlockEntities: () => ({ forEach: f => W.chests.filter(c => c.at[0] >> 4 == cx && c.at[2] >> 4 == cz)
      .forEach(c => f({ getX: () => c.at[0], getY: () => c.at[1], getZ: () => c.at[2] }, { isEmpty: () => !c.full })) }) }) }), getEntities: () => { W.sweeps++; return W.ents } }
  W.s = { getLevel: () => lvl, getTickCount: () => W.tick, runCommandSilent: c => { W.cmds.push(c) }, tell: () => {}, scheduleInTicks: (n, fn) => { W.later.push(fn) },
    persistentData: { getString: k => W.store[k] || '', putString: (k, v) => { W.store[k] = v }, getInt: () => 0 },
    getStructureManager: () => ({ getOrCreate: () => ({ fillFromWorld: (l, a, b) => W.saved.push([a, b]) }), save: () => true }) }
  const events = new Proxy({}, { get: (t, n) => function () { (W.on[n] = W.on[n] || []).push(arguments[arguments.length - 1]) } })
  const g = { Math, Object, JSON, Date, console: { info() {}, error: m => { throw new Error(m) } }, Java: { loadClass: () => ({}) },
    ServerEvents: events, BlockEvents: events, EntityEvents: events, PlayerEvents: events, ItemEvents: events, FrontPos: function (x, y, z) { this.x = x; this.y = y; this.z = z },
    CampHeightmap: {}, joueurs: () => W.players, playerNamed: (s, n) => W.players.filter(p => p.username == n)[0] || null, greenFree: () => W.free, deepNatural: () => true, TR: text, TO: text, TJ: k => k,
    frontPlayerCount: () => 2, difficultyName: () => 'standard', soundAt() {}, dvButton: text, dvTellraw() {}, frontGive: (s, p, n) => W.paid.push([p.username, n]), addReps: (p, m) => W.reps.push(m), planGift: () => { W.plans++ }, opsTime: String, opsWhere: text }
  vm.createContext(g)
  vm.runInContext(read('dune_ops_engine.js') + read('dune_raid_engine.js') + read('dune_raid_more.js') + read('dune_raid_plan.js') + read('dune_dig_fields.js').match(/function dffHeld\([^]*?\n}/)[0] + 'const emptyChest = () => {}\n' + game + read('dune_raid_six.js') + `
this.f = { drdBuild, drdRestore, drdSecondTick, drdLoad, drdMem, drdStartCmd, drdStopCmd, drdSayCmd, drdSetAim, drdLook, drdScout, drdOperator, drdFree, drdFits, drdEnd,
  restart: () => { drdRun = null; drdForget() } }`, g)
  W.f = g.f
  W.player = name => { const p = { username: name, uuid: name, x: 0, y: 72, z: 0, level: { dimension: 'dune:arrakis' }, isAlive: () => true, isSpectator: () => false,
    crouch: false, isCrouching() { return this.crouch }, isSprinting: () => false, isPlayer: () => true, mainHandItem: { id: 'minecraft:air' }, tell: t => W.told.push(t.k) }; W.players.push(p); return p }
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
  // somebody's goods in a fort nobody claimed: neither the next raid nor the ground given back is written over them
  const W = desert(), data = W.f.drdLoad(W.s), p = W.player('ana')
  data.com = A.drdCommander(5)
  const again = () => { data.site = Object.assign(site(), { saved: true }); data.run = A.drdStart('orders', 1, 1, 'standard', 4, null); W.cmds.length = 0; W.f.drdSecondTick(W.s) }
  W.chests = [{ at: [6, 71, 6], full: true }]; again()
  assert(!data.run && !data.site && !W.cmds.some(c => / place | fill /.test(c)), 'a full chest in the fort is kept')
  data.old = [site()]; p.x = 300; W.f.drdRestore(W.s, data)
  assert(!data.old.length && !W.cmds.some(c => / place /.test(c)), 'and stays when the ground is given back')
  assert(!W.f.drdFits(W.s, 'bunker', 0, 0), 'no new fort over a small camp')
  W.chests = [{ at: [6, 71, 6], full: false }, { at: [60, 71, 6], full: true }]; p.x = 0
  assert(W.f.drdFits(W.s, 'bunker', 0, 0)); again()
  assert(data.run && data.run.built, 'the empty chests of the fort and those of a neighbour change nothing')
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
// ---------- the three forts: every post, hatch, pile stands in the open, nobody needed is ever taken away ----------
const structure = require('./structure_blocks.js')
A.DRD_ROUND.forEach(id => {
  const place = A.DRD_PLACES[id], st = structure(place.template)
  assert.deepStrictEqual(plain(st.size), plain(place.size), id)
  const stand = (c, what) => {
    assert(structure.open(st.at(c[0], c[1], c[2])) && structure.open(st.at(c[0], c[1] + 1, c[2])), `${id}: ${what} stands in a wall at ${c}`)
    assert(!structure.open(st.at(c[0], c[1] - 1, c[2])), `${id}: ${what} stands on nothing at ${c}`)
  }
  const inside = c => c[0] >= 0 && c[0] < place.size[0] && c[2] >= 0 && c[2] < place.size[2]
  place.aims.forEach(aim => {
    assert(A.DRD_RAIDS[aim], aim)
    if (aim == 'steal') assert(place.talk.length == 3 && /chest|barrel/.test(st.at(...place.vault)))
    if (aim == 'free') { assert(place.key && place.cells.length == 3); stand(place.feeder, 'feeder'); place.cells.forEach(c => { stand(c.at, 'hatch'); stand(c.front, 'bearer') }) }
    if (aim == 'store') place.piles.forEach(c => stand(c, 'pile'))
    if (aim == 'orders') assert(place.caches.every(c => /chest|barrel/.test(st.at(...c.at))))
    const needed = ['gate_w', 'back', 'officer', place.key, 'feeder'].filter(x => x)
    for (let n = 1; n <= 8; n++) [null].concat(Object.keys(place.answers)).forEach(answer => [null, 'horn', 'pairs', 'listener', 'wary'].forEach(habit => {
      const run = A.drdStart(aim, 1, n, 'harsh', n, answer, { place: id, habit: habit }), list = A.drdGarrison(run)
      assert(list.length + A.drdRelief(run) <= 24 && A.drdRelief(run) >= 2, 'more than 24 enemies')
      assert.strictEqual(new Set(list.map(g => g.id)).size, list.length, 'guard ids')
      needed.forEach(x => { if (x != 'feeder' || aim == 'free') assert(list.some(g => g.id == x), `${id} ${aim} ${answer} ${habit}: no ${x}`) })
      if (habit && answer) assert(A.drdSlack(place, habit, answer), 'each habit is paid for by a gap')
      if (habit) assert(list.length <= A.drdGarrison(A.drdStart(aim, 1, n, 'harsh', n, answer, { place: id })).length, 'a habit never adds men')
      list.forEach(g => g.posts.forEach(c => { if (!inside(c)) assert(g.out, `${g.id} outside the fort without the ground`); else if (!g.out) stand(c, g.id) }))
    }))
  })
  assert(new Set(place.aims).size >= 2)
})
// three meetings are three aims where there are three, and the next commander has another fort
{
  let seen = [], com2 = A.drdCommander(5), forts = [com2.place]
  for (let k = 0; k < 9; k++) {
    const aim = A.drdAim(com2), run2 = A.drdStart(aim, k, 1, 'standard', k, null, { place: com2.place })
    seen.push(com2.place + aim); run2.state = 'won'; run2.way = 'gate'; run2.night = k % 2 == 0
    if (k % 3 == 1) assert.strictEqual(A.drdSealed(com2), null, 'once is not a habit')
    if (k % 3 == 2) assert.strictEqual(A.drdSealed(com2), 'gate'), assert.strictEqual(A.drdAnswer(com2), null)
    com2 = plain(A.drdLearn(com2, run2, k * 11))
    if (k % 3 == 2) forts.push(com2.place)
  }
  assert.strictEqual(new Set(seen).size, 8, seen.join())
  assert.strictEqual(new Set(forts).size, 3)
  // a commander saved before there were several forts
  const old = { name: 0, temper: 0, won: 1, seed: 3, last: { way: 'drain', night: true, kills: 0, alarmed: false } }
  assert.strictEqual(A.drdPlaceId(old), 'bunker'); assert.strictEqual(A.drdAnswer(old), 'bars'); assert.strictEqual(A.drdHabit(old), 'listener'); assert(A.drdAim(old))
}
// the password: always found with what the lock tells, even with every talker dead
for (let seed = 0; seed < 300; seed++) {
  const run2 = A.drdStart('steal', 1, 1, 'standard', seed, null)
  const all = []
  for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) for (let c = 0; c < 6; c++) if (a != b && b != c && a != c) all.push([a, b, c])
  let left = all, tries = 0
  while (!run2.copied) {
    const say = left[0]; let got = null
    say.forEach(w => { got = A.drdSay(run2, w) })
    left = left.filter(x => x != say && x.filter((w, i) => w == say[i]).length == got.right)
    assert(++tries <= 9, 'the lock never opens')
  }
  assert.strictEqual(A.drdSay(run2, 1), null)
}
// the store: read the wind, two lights, no tent; wrong lights never close the raid
let blind = 0
for (let seed = 0; seed < 500; seed++) {
  const fire = (run2, wake) => { for (let k = 0; k < 60 && Object.keys(run2.store.burn).length; k++) A.drdFire(run2) }
  let run2 = A.drdStart('store', 1, 1, 'standard', seed, null)
  const heads = A.drdHeads(run2.store), tent = run2.store.piles.indexOf('t')
  assert(heads.length == 2 && tent >= 0, 'store ' + seed)
  assert(A.drdWake(run2, tent))
  heads.forEach(i => assert.strictEqual(A.drdLight(run2, i), 'lit'))
  fire(run2)
  assert(run2.copied && !run2.tents, 'store ' + seed)
  run2 = A.drdStart('store', 1, 1, 'standard', seed, null)
  for (let i = 0; i < 9; i++) if (run2.store.piles[i] == 'b') { if (A.drdLight(run2, i) == 'seen') blind++; fire(run2) }
  assert(run2.copied, 'every barrel can always be lit')
}
assert(blind > 100, 'without the wind the third light often shows')
// one habit each
assert.strictEqual(A.drdNose({ crouch: true }, 2, 1), 0); assert(A.drdNose({ crouch: false }, 9, 1) > 0)
{
  const help = habit => { const x = A.drdStart('orders', 1, 1, 'standard', 1, null, { habit: habit }); A.drdAlarm(x, null); let k = 0; while (!x.helped) { A.drdSecond(x, true); k++ } return k }
  assert(help('horn') < help(null))
  const missed = habit => { const x = A.drdStart('orders', 1, 1, 'standard', 1, null, { habit: habit }); A.drdKill(x, 'outer', {}); let k = 0; while (x.alert == 'calm') { A.drdSecond(x, false); k++ } return k }
  assert(missed('pairs') < missed(null))
}

// ---------- whole raids against the false desert, one for each aim of each fort ----------
function troops(W) {
  const summon = /summon dune_creatures:(\w+) (\S+) (\S+) (\S+) \{Tags:\[([^\]]*)\]/
  const plainRun = W.s.runCommandSilent
  W.s.runCommandSilent = c => {
    plainRun(c)
    const m = summon.exec(c)
    if (!m) return
    const tags = new Set(m[5].split(',').map(x => x.replace(/"/g, ''))), id = 'e' + W.cmds.length
    const en = { type: m[1], x: Number(m[2]), y: Number(m[3]), z: Number(m[4]), order: 'hold', yaw: 0, server: W.s,
      getTags: () => ({ contains: x => tags.has(x), forEach: fn => tags.forEach(x => fn(x)) }), removeTag: x => tags.delete(x), addTag: x => tags.add(x), isAlive: () => W.ents.includes(en),
      uuid: id, goalSelector: { removeAllGoals() {} }, hasLineOfSight: () => false, getYHeadRot: () => en.yaw, setYaw(y) { en.yaw = y }, setYHeadRot() {}, setBodyYaw() {},
      frontOrder(o, x, y, z) { en.order = o }, frontOrderName: () => en.order, setTarget() {}, getTarget: () => null, setGlowing(b) { en.glow = b }, setInvulnerable(b) { en.safe = b },
      discard() { W.ents = W.ents.filter(x => x != en) }, kill() { W.fire('death', { entity: en, source: { actual: W.players[0] }, server: W.s }, 0); en.discard() }, teleportTo(x, y, z) { Object.assign(en, { x, y, z }) },
      getUUID: () => id }
    W.ents.push(en)
  }
  W.s.overworld = () => ({ dayTime: () => W.time || 0, time: 0 })
  W.fire = (name, e, only) => { W.on[name].forEach((fn, i) => { if (only == null || only == i) fn(Object.assign(e, { cancel() { e.cancelled = true } })) }); return e }
  W.flush = () => { while (W.later.length) W.later.shift()() }
  W.second = n => { for (let k = 0; k < (n || 1); k++) { W.f.drdMem.last = Date.now() - 1000; W.f.drdSecondTick(W.s); W.flush() } }
  W.find = id => W.ents.filter(en => en.getTags().contains('drg_' + id))[0]
}
const goTo = (p, site, c) => Object.assign(p, { x: site.x + c[0] + 0.5, y: site.y + c[1], z: site.z + c[2] + 0.5 })
function begin(place, aim, extra) {
  const W = desert()
  troops(W)
  const ana = W.player('ana'), bo = W.player('bo'), idle = W.player('idle')
  W.f.drdSetAim(W.s, ana, place, aim)
  W.f.drdStartCmd(W.s, ana)
  const data = W.f.drdLoad(W.s)
  assert(data.run && data.run.id == aim && data.run.place == place && data.site.place == place, place + ' ' + aim)
  Object.assign(data.run, extra || {})
  W.second(); assert(data.run.built)
  ;[ana, bo].forEach(p => goTo(p, data.site, [-20, 1, 5]))
  Object.assign(idle, { x: data.site.x - 60, z: data.site.z })     // comes along and does nothing
  W.second(6)
  assert.strictEqual(A.drdNow(data.run).id, 'scout')
  assert.strictEqual(W.ents.length, A.drdGarrison(data.run).length, 'the whole garrison')
  return { W, ana, bo, idle, data }
}
// wins the goal by the real clicks
function win(T, who) {
  const { W, data } = T, p = who || T.ana, run = data.run, place = A.DRD_PLACES[run.place]
  const click = (c, item) => { p.mainHandItem = { id: item || 'minecraft:air' }; return W.fire('rightClicked', { player: p, server: W.s, hand: 'MAIN_HAND', block: { x: data.site.x + c[0], y: data.site.y + c[1], z: data.site.z + c[2], level: p.level } }) }
  const touch = (en, item) => { p.mainHandItem = { id: item || 'minecraft:air' }; return W.fire('entityInteracted', { player: p, server: W.s, hand: 'MAIN_HAND', target: en }) }
  const behind = en => Object.assign(p, { x: en.x, y: en.y, z: en.z - 1 })
  p.crouch = true
  goTo(p, data.site, place.center.length ? [place.zones.filter(z => z[0] == 'gate')[0][1] + 1, 1, place.zones.filter(z => z[0] == 'gate')[0][3] + 1] : [0, 1, 0])
  W.second()
  assert(run.way, 'the way in'); assert(run.part[p.username], 'setting foot in the fort counts')
  if (run.id == 'orders') { assert(click(place.caches[A.drdCache(run)].at, 'minecraft:paper').cancelled) }
  if (run.id == 'steal') {
    if (!A.drdHeard(run).length) place.talk.forEach(id => { const en = W.find(id); if (en) { behind(en); W.second(A.DRD_HEAR.sec) } })
    assert.strictEqual(A.drdHeard(run).length, 3, 'three words heard')
    goTo(p, data.site, place.vault); p.z += 1
    assert(click(place.vault).cancelled)
    A.drdWords(run).forEach(w => W.f.drdSayCmd(W.s, p, w))
  }
  if (run.id == 'free') {
    if (!run.key) {
      assert(click(place.cells[0].at).cancelled && !run.copied, 'no key yet')
      const en = W.find(place.key); en.yaw = 0; behind(en); touch(en)
      assert(run.key && run.alert == 'calm', 'the key without a cry')
    }
    goTo(p, data.site, place.cells[A.drdCell(run)].front); click(place.cells[A.drdCell(run)].at)
  }
  if (run.id == 'capture') {
    const en = W.find('officer'); en.yaw = 0; behind(en); touch(en); assert(!run.copied, 'a lead is needed')
    touch(en, 'minecraft:lead'); assert(!W.find('officer'))
  }
  if (run.id == 'store') {
    const tent = run.store.piles.indexOf('t'); if (tent >= 0) click(place.piles[tent])
    A.drdHeads(run.store).forEach(i => click(place.piles[i], 'minecraft:flint_and_steel'))
    W.second(40)
  }
  assert(run.copied, 'won: ' + run.id)
  W.second(6)
  if (A.DRD_RAIDS[run.id].escort) { const en = W.find('escort'); assert(en && en.safe && en.order == 'follow'); assert(Math.hypot(en.x - p.x, en.z - p.z) <= 10, 'he follows') }
  assert.strictEqual(A.drdNow(run).id, 'exit')
}
const leave = (T, p) => { Object.assign(p, { x: T.data.site.x - 90, y: 71 }); T.W.second(3) }
A.DRD_ROUND.forEach(place => A.DRD_PLACES[place].aims.forEach(aim => {
  const what = place + ' ' + aim
  // straight through
  let T = begin(place, aim)
  T.W.told.length = 0
  win(T)
  if (aim == 'store') { leave(T, T.bo) }
  leave(T, T.ana)
  assert(!T.data.run, what + ' ends')
  assert(T.W.paid.some(x => x[0] == 'ana') && !T.W.paid.some(x => x[0] == 'idle' || x[0] == 'bo'), what + ': only those who acted are paid')
  assert.strictEqual(T.W.ents.length, 0, what + ': nobody is left')
  assert.strictEqual(T.data.com.won, 1)
  const prize = A.DRD_RAIDS[aim].prize
  assert.strictEqual(T.W.plans, prize == 'plan' ? 1 : 0); assert.strictEqual(T.W.reps.length, prize == 'friend' ? 1 : 0)
  assert.deepStrictEqual(plain(T.data.boon || null), prize == 'known' || prize == 'short' ? { [prize]: true } : null)
  // a restart with the goal in hand, then the bearer leaves the game for good and the other goes on
  T = begin(place, aim)
  win(T)
  const before = plain(T.data)
  T.W.f.restart(); T.data = T.W.f.drdLoad(T.W.s)
  assert.deepStrictEqual(plain(T.data.run.part), before.run.part)
  T.W.ents = []                 // as if the chunks had come back empty
  T.W.second(6)
  assert.strictEqual(T.W.ents.length, A.drdGarrison(T.data.run).length - Object.keys(T.data.run.dead).length + (A.DRD_RAIDS[aim].escort ? 1 : 0) - (aim == 'capture' ? 1 : 0), what + ' after a restart')
  goTo(T.bo, T.data.site, A.DRD_PLACES[place].drain[0] || [6, 1, 9]); T.W.players = [T.bo, T.idle]
  T.W.second(61)
  if (aim != 'store') {
    assert(!T.data.run.copied && A.drdNow(T.data.run).id == A.DRD_RAIDS[aim].back, what + ': to be won again')
    assert(!T.W.find('escort'))
    T.W.second(3)
    if (aim == 'capture') assert(T.W.find('officer'), 'he is back at his post')
    win(T, T.bo)
  }
  leave(T, T.bo)
  assert(!T.data.run && T.W.paid.some(x => x[0] == 'bo'), what + ' finished by the other')
  assert.strictEqual(T.data.owed.ana > 0, true, 'and the first one is owed his pay')
  // two minutes of alarm close it, and giving up always does
  T = begin(place, aim)
  for (let k = 0; k < 40 && T.data.run; k++) { A.drdAlarm(T.data.run, { x: 0, y: 70, z: 0 }); T.W.second(5) }
  assert(!T.data.run && T.W.ents.length == 0, what + ' lost')
  T = begin(place, aim)
  T.W.f.drdStopCmd(T.W.s, T.ana); T.W.f.drdStopCmd(T.W.s, T.ana)
  assert(!T.data.run)
  // the operator can step through
  T = begin(place, aim)
  for (let k = 0; k < 6 && T.data.run; k++) T.W.f.drdOperator(T.W.s, T.ana, 'skip')
  assert(!T.data.run && T.data.com.won == 1, what + ' skipped')
  // the ground is given back from the depth it was filled to
  const deep = A.DRD_PLACES[place].under || 4
  assert(T.W.cmds.some(c => c.indexOf(`fill ${T.data.site.x} ${T.data.site.y - deep + 1} `) >= 0))
  assert.strictEqual(T.W.saved[0][0].y, T.data.site.y - deep)
}))
// the officer killed ends a capture; a dead bearer drops the prize; a dead key guard still gives the key
{
  let T = begin('fort', 'capture'); T.W.find('officer').kill()
  assert(!T.data.run, 'no officer, no capture')
  // struck from behind without a sound he dies by kill(), which names no killer: it is still the raider's doing
  T = begin('fort', 'capture')
  {
    const en = T.W.find('officer'), blow = Object.assign(T.ana, { x: en.x, y: en.y, z: en.z - 1, crouch: true })
    en.yaw = 0
    en.kill = () => { T.W.fire('death', { entity: en, source: { actual: null }, server: T.W.s }, 0); en.discard() }
    const hit = T.W.fire('beforeHurt', { entity: en, source: { actual: blow, immediate: blow }, server: T.W.s })
    assert(hit.cancelled, 'a silent blow'); T.W.flush()
    assert(!T.data.run && JSON.parse(T.W.store.dune_raid_history)[0].won === false, 'the overseer killed in silence loses the capture too')
  }
  T = begin('tower', 'free'); T.W.find('officer').kill(); assert(T.data.run.key)
  // a wrong hatch leaves a trace, the right one still opens
  T = begin('bunker', 'steal'); win(T); assert(T.W.cmds.some(c => /minecraft:slowness/.test(c)), 'the load weighs')
  T.W.fire('death', { entity: T.ana, server: T.W.s }, 1)
  assert(!T.data.run.copied && A.drdNow(T.data.run).id == 'chest')
  // a man asleep in an unloaded chunk is replaced: back with his chunk, he does not stand beside the other one
  T = begin('tower', 'free')
  const twin = id => {
    const W = T.W, asleep = W.find(id), count = () => W.ents.filter(x => x.getTags().contains('drg_' + id)).length
    W.ents = W.ents.filter(x => x != asleep); W.second(2); assert.strictEqual(count(), 1, id + ' is not replaced')
    W.ents.push(asleep); W.second(2); assert.strictEqual(count(), 1, id + ' is there twice')
  }
  twin('officer')
  // the companion waits, and the raid is not over without him
  win(T); twin('escort')
  const en = T.W.find('escort')
  T.W.fire('entityInteracted', { player: T.ana, server: T.W.s, hand: 'MAIN_HAND', target: en }); assert(T.data.run.wait)
  leave(T, T.ana); assert(T.data.run && T.data.run.wait)
  T.W.fire('entityInteracted', { player: T.ana, server: T.W.s, hand: 'MAIN_HAND', target: en }); T.W.second(2); assert(!T.data.run)
  const hurt = T.W.fire('beforeHurt', { entity: en, source: { actual: T.ana } }); assert(!hurt.cancelled)
}
// every base point of a large fort is looked at: a claim in its middle is enough
{
  const W = desert(), seen = []
  W.free = true
  const s2 = { x: 0, y: 70, z: 0, place: 'fort' }
  assert(W.f.drdFree(W.s, s2))
}

console.log('raid: ok')
