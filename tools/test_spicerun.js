// The player's own spice harvest: node tools/test_spicerun.js
// The rules (dune_spr_engine.js), then the few things of the game script that must never happen twice.
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert')
const DIR = process.env.SPR_DIR || path.join(__dirname, '../server/kubejs/server_scripts')
const read = f => fs.readFileSync(path.join(DIR, f), 'utf8')

const ctx = vm.createContext({ console })
vm.runInContext(read('dune_spr_engine.js'), ctx)
vm.runInContext(';this.g = { SPR, SPR_FIELDS, sprOffer, sprNew, sprMen, sprAssign, sprFall, sprRaidSize, sprFlight, sprLift, sprCircle, sprAnswer, sprDraw, sprStep, sprClose, sprShares, sprDepot }', ctx)
const g = ctx.g
const plain = v => JSON.parse(JSON.stringify(v))

// the delays of the game: worm sign to worm of a harvester, as in dune_worms.js
const worms = read('dune_harvest.js') + fs.readdirSync(DIR).map(read).join('\n')
const WAIT = Number(/harvester:\s*\{[^}]*?\bs:\s*(\d+)/.exec(worms)[1])
assert(WAIT >= 240 && WAIT <= 300, 'four to five minutes between the sign and the worm, as in the film')

const make = (more) => {
  const run = g.sprNew(Object.assign({ id: 1, owner: 'a', kind: 'calm', house: 'atreides', wait: WAIT, spot: 60, lure: 90, seed: 7, depot: {} }, more))
  run.phase = 'work'
  return run
}
const see = o => Object.assign({ present: true, online: true, over: 0, lookouts: 0, air: false, lured: false, players: 1, diff: 'standard' }, o)
// runs until what() says so or the harvest ends; returns every event
const play = (run, o, until, hands) => {
  const said = []
  for (let i = 0; i < 3000 && run.phase == 'work'; i++) {
    const ev = g.sprStep(run, see(typeof o == 'function' ? o(run) : o))
    ev.forEach(e => { said.push(Object.assign({ at: run.t }, plain(e))); if (hands) hands(run, e) })
    if (until && ev.some(e => e.what == until)) break
  }
  return said
}

// the choice of the field: three different ones, the same for the same seed
{
  for (let seed = 0; seed < 300; seed++) {
    const list = g.sprOffer(seed)
    assert.strictEqual(new Set(list.map(o => o.kind)).size, 3)
    assert(list.every(o => g.SPR_FIELDS[o.kind] && o.far >= 250 && o.far <= 500))
  }
  assert.deepStrictEqual(plain(g.sprOffer(42)), plain(g.sprOffer(42)))
  assert(new Set(Array.from({ length: 40 }, (_, i) => g.sprOffer(i * 977)[0].kind)).size >= 3)
}

// six men, never more, never fewer whatever the orders
{
  const run = make()
  const posts = g.SPR.posts
  let seed = 3
  for (let i = 0; i < 500; i++) {
    seed = (seed * 48271) % 2147483647
    g.sprAssign(run, posts[seed % posts.length], (seed >> 5) % 9 - 1)
    assert.strictEqual(g.sprMen(run), 6, 'order ' + i)
    assert(posts.every(p => run.posts[p] >= 0), 'order ' + i)
  }
  assert.strictEqual(g.sprAssign(run, 'roof', 1), -1)
  g.sprAssign(run, 'watch', 1)
  assert(g.sprFall(run, 'watch') && !g.sprFall(run, 'watch'))
  assert.strictEqual(g.sprMen(run), 5)
}

// raiders follow the number of players and the difficulty; one player is a few men
{
  assert.strictEqual(g.sprRaidSize(2, 1, 'standard'), 2)
  assert.strictEqual(g.sprRaidSize(2, 2, 'standard'), 4)
  assert.strictEqual(g.sprRaidSize(3, 1, 'story'), 2)
  assert.strictEqual(g.sprRaidSize(3, 1, 'harsh'), 4)
  assert.strictEqual(g.sprRaidSize(4, 40, 'harsh'), g.SPR.raidMost)
}

// a man on watch: the sign is seen at once and the carryall has time, from base, in every field
{
  Object.keys(g.SPR_FIELDS).forEach(kind => {
    const run = make({ kind })
    const said = play(run, { lookouts: 1 }, null, (r, e) => { if (e.what == 'warn') g.sprLift(r) })
    const warn = said.find(e => e.what == 'warn')
    assert.strictEqual(warn.left, WAIT, kind)
    assert.strictEqual(run.result, 'saved', kind)
  })
}

// nobody on watch: the worm is heard late, the carryall of the base no longer makes it, the one overhead does
{
  const late = make()
  const said = play(late, {}, null, (r, e) => { if (e.what == 'warn') g.sprLift(r) })
  assert.strictEqual(said.find(e => e.what == 'warn').left, g.SPR.blind)
  assert.strictEqual(late.result, 'taken')
  const above = make()
  assert(g.sprCircle(above, true))
  play(above, {}, null, (r, e) => { if (e.what == 'warn') g.sprLift(r) })
  assert.strictEqual(above.result, 'saved')
  const never = make()
  play(never, { lookouts: 1 })
  assert.strictEqual(never.result, 'taken')
}

// hooked at the very second the worm comes: saved. One second later: taken. No sending the carryall back
{
  const at = late => {
    const run = make()
    play(run, { lookouts: 1 }, 'warn')
    while (run.t < run.worm - g.sprFlight(run) + late) g.sprStep(run, see({ lookouts: 1 }))
    assert(g.sprLift(run) !== null)
    assert.strictEqual(g.sprLift(run), null)
    assert.strictEqual(g.sprCircle(run, true), false)
    play(run, { lookouts: 1 })
    return run.result
  }
  assert.strictEqual(at(0), 'saved')
  assert.strictEqual(at(1), 'taken')
}

// a spotter in the air sees it sooner still; a thumper gives more time, once
{
  const run = make()
  const said = play(run, { air: true }, 'sign')
  assert(said.find(e => e.what == 'spotted').at <= run.t - 60)
  g.sprStep(run, see({ lured: true }))
  const worm = run.worm
  g.sprStep(run, see({ lured: true }))
  assert.strictEqual(run.worm, worm)
  assert(run.lured && worm >= run.t + WAIT + 80)
}

// disconnection: before the sign the harvest waits, then goes home; after it, a machine with nobody in the game is recalled
{
  const run = make()
  for (let i = 0; i < g.SPR.absent - 1; i++) g.sprStep(run, see({ present: false, online: false }))
  assert.strictEqual(run.t, 0, 'the clock does not run without its people')
  assert.strictEqual(run.phase, 'work')
  g.sprStep(run, see({ present: false, online: false }))
  assert.strictEqual(run.result, 'recalled')
  const signed = make()
  play(signed, { lookouts: 1 }, 'sign')
  const t = signed.t
  for (let i = 0; i < g.SPR.gone - 1; i++) g.sprStep(signed, see({ present: false, online: false }))
  assert(signed.phase == 'work' && signed.t == t, 'the clock waits for a lost connection')
  g.sprStep(signed, see({ present: false, online: false }))
  assert.strictEqual(signed.result, 'recalled')
  assert.strictEqual(g.sprShares(signed).a, Math.floor(signed.spice / 2), 'towed home: half')
  const away = make()
  play(away, { lookouts: 1 }, 'sign')
  play(away, { present: false })
  assert.strictEqual(away.result, 'taken', 'walking away does not stop the worm')
}

// the save of a restart: the run written and read back goes on the same way
{
  const a = make({ kind: 'rich' })
  for (let i = 0; i < 200; i++) g.sprStep(a, see({ lookouts: 1 }))
  const b = JSON.parse(JSON.stringify(a))
  const one = play(a, { lookouts: 1 }), two = play(b, { lookouts: 1 })
  assert.deepStrictEqual(one, two)
}

// raiders: seen coming by a lookout, bought off or one man more, and they drain the hold
{
  const run = make({ kind: 'contested' })
  const said = play(run, { lookouts: 1 }, 'wave')
  assert.strictEqual(said.find(e => e.what == 'scouted').left, g.SPR.early)
  assert.strictEqual(run.raiders, 3)
  const paid = make({ kind: 'calm' })
  paid.call = { id: 'scout', until: 999 }
  g.sprAnswer(paid, true)
  assert(play(paid, {}, 'bought').some(e => e.what == 'bought') && paid.raiders == 0)
  const refused = make({ kind: 'calm' })
  refused.call = { id: 'scout', until: 999 }
  g.sprAnswer(refused, false)
  play(refused, {}, 'wave')
  assert.strictEqual(refused.raiders, 3)
  const drained = make(), kept = make(), repaired = make({ depot: { repair: true } })
  ;[drained, kept, repaired].forEach(r => { r.spice = 50 })
  for (let i = 0; i < 10; i++) { g.sprStep(drained, see({ over: 2 })); g.sprStep(kept, see()); g.sprStep(repaired, see({ over: 2 })) }
  assert(drained.spice < repaired.spice && repaired.spice < kept.spice)
}

// the calls change what they say they change, and no answer is a no
{
  const answer = (id, yes) => { const r = make(); r.t = 100; r.call = { id, until: 140 }; g.sprAnswer(r, yes); return r }
  assert.strictEqual(answer('push', true).sign, 540 - 45)
  assert.strictEqual(answer('push', true).boost, 1.3)
  assert.strictEqual(answer('filter', true).sign, 570)
  assert.strictEqual(answer('filter', false).boost, 0.7)
  assert.strictEqual(answer('vein', true).extra, 30)
  assert.strictEqual(answer('rumble', true).sign, 600)
  const silent = make()
  const said = play(silent, {}, 'lapsed')
  assert.strictEqual(said.find(e => e.what == 'lapsed').at - said.find(e => e.what == 'call').at, g.SPR.callAnswer)
  const quiet = make()
  quiet.call = { id: 'push', until: 1 }
  g.sprStep(quiet, see())
  assert(quiet.sign == 540 && quiet.boost == 1, 'silence pushes nothing')
  for (let seed = 1; seed < 100; seed++) {
    const r = make({ seed })
    r.spice = g.SPR.holdMax
    r.waves = []
    for (let i = 0; i < 6; i++) assert(['push', 'filter', 'rumble'].indexOf(g.sprDraw(r)) >= 0)
  }
}

// the shares: everything is handed out once, nothing from the belly of the worm
{
  const run = make()
  run.crew = ['a', 'b', 'c']
  run.spice = 101.7
  run.result = 'saved'
  assert.deepStrictEqual(plain(g.sprShares(run)), { a: 35, b: 33, c: 33 })
  run.result = 'recalled'
  assert.strictEqual(Object.values(g.sprShares(run)).reduce((a, b) => a + b), 50)
  run.result = 'saved'
  run.depot = { sort: true }
  assert.strictEqual(Object.values(g.sprShares(run)).reduce((a, b) => a + b), Math.floor(101.7 * 1.15))
  run.result = 'taken'
  assert.deepStrictEqual(plain(g.sprShares(run)), {})
  g.sprClose(run, 'saved', [])
  assert.deepStrictEqual(plain(g.sprStep(run, see())), [], 'a finished harvest does nothing more')
  assert.deepStrictEqual(plain(g.sprDepot(['minecraft:chipped_anvil', 'minecraft:barrel', 'minecraft:stone'])), { repair: true, fuel: true, sort: false })
}

// ---------- the game script, with a server that keeps count ----------
{
  const given = [], told = []
  const none = () => {}
  const line = () => { const o = { color: () => o }; return o }
  const c2 = vm.createContext({
    console, TR: line, TO: () => ({}), frontId: p => p.id, frontOnline: () => undefined,
    fieldGive: (s, id, item, n) => given.push([id, item, n]), DV_MONEY: { solari: 'solari', spice: 'spice' },
    stormPlayers: () => [{ id: 'stranger', x: 0, z: 0, tell: t => told.push(t) }], DEEP_MARGIN: 12, DEEP_STEPS: { seek: () => false },
    deepForce: none, stormLevel: () => ({}), campNow: () => 0, wakeDrop: none,
    EntityEvents: { death: none }, BlockEvents: { broken: none, placed: none, rightClicked: none }, ServerEvents: { tick: none, commandRegistry: none }
  })
  vm.runInContext(read('dune_spr_engine.js') + '\n' + read('dune_spr.js') +
    ';this.g = { sprFinish, sprCancel, sprKeep, sprKeepSite, sprRun, sprSite, sprTick, sprNew, sprMem }', c2)
  const j = c2.g, box = {}
  const s = { persistentData: {
    getString: k => box[k] || '', putString: (k, v) => { box[k] = v }, putDouble: (k, v) => { box[k] = v }, getDouble: k => box[k] || 0,
    getBoolean: k => !!box[k], putBoolean: (k, v) => { box[k] = v }
  } }
  const start = () => {
    const run = j.sprNew({ id: 1, owner: 'a', kind: 'calm', house: 'atreides', wait: WAIT, spot: 60, lure: 90, seed: 7 })
    run.fee = 40
    j.sprKeep(s, run)
    j.sprKeepSite(s, { n: 21, s: 'seek', t: 0 })
    return run
  }
  // the same end ordered twice pays once
  let run = start()
  run.phase = 'done'; run.result = 'saved'; run.spice = 80
  j.sprFinish(s, run, j.sprSite(s))
  j.sprFinish(s, run, j.sprSite(s))
  assert.deepStrictEqual(plain(given), [['a', 'spice', 80]])
  given.length = 0
  // the same for the lease paid back
  run = start()
  j.sprCancel(s, run, j.sprSite(s), 'called_off')
  j.sprCancel(s, run, null, 'called_off')
  assert.deepStrictEqual(plain(given), [['a', 'solari', 40]])
  given.length = 0
  // the site lost: the lease comes back, with a stranger on the server
  run = start()
  j.sprKeepSite(s, null)
  j.sprTick(s)
  assert.deepStrictEqual(plain(given), [['a', 'solari', 40]])
  assert.strictEqual(j.sprRun(s), null)
  given.length = 0
  // a finished harvest found in the save is paid and closed
  run = start()
  run.phase = 'done'; run.result = 'recalled'; run.spice = 12
  j.sprKeep(s, run)
  j.sprMem.run = undefined
  j.sprTick(s)
  j.sprTick(s)
  assert.deepStrictEqual(plain(given), [['a', 'spice', 6]])
}

console.log('spicerun: all tests passed')
