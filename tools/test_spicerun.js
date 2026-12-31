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

// the event says what drew the worm aside
{
  const run = make()
  play(run, { air: true }, 'sign')
  assert.strictEqual(g.sprStep(run, see({ lured: 'decoy' })).find(e => e.what == 'lured').by, 'decoy')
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
    deepForce: none, stormLevel: () => ({}), campNow: () => 0, wakeDrop: none, Java: { loadClass: () => null },
    EntityEvents: { death: none }, BlockEvents: { broken: none, placed: none, rightClicked: none }, ServerEvents: { tick: none, commandRegistry: none }
  })
  vm.runInContext(read('dune_spr_engine.js') + '\n' + read('dune_spr.js') + '\n' + read('dune_spr_ferry.js') +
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

// ---------- who gives the orders, and the hired carryall in sight ----------
// A server with players, teams, Houses and a sky: the ships are moved by their orders only, and a command may be refused
function world(opt) {
  const w = { opt: opt || {}, commands: [], run: [], noise: [], online: [], teams: {}, ships: new Map(), n: 0, effects: [], away: [], stored: {} }
  const msg = (k, a) => ({ k: k, a: a, color() { return this } })
  const player = (id, team, house, x, z) => {
    const p = { id: id, uuid: id, username: 'P_' + id, x: x, y: 66, z: z, said: [], level: { dimension: 'dune:arrakis' }, vehicle: null,
      tell: m => p.said.push(m), isAlive: () => true, isSpectator: () => false, isCreative: () => false, stopRiding: () => { p.got_off = true } }
    w.teams[id] = team
    Object.defineProperty(p, 'server', { get: () => w.s })
    p.house = house
    w[id] = p
    w.online.push(p)
    return p
  }
  player('a', 'T1', 'atreides', 1020, 1035)
  player('b', 'T1', 'atreides', 1030, 1035)
  player('c', 'T2', 'harkonnen', 1025, 1030)
  player('d', 'T3', 'atreides', 1025, 1040)
  const s = { players: w.online, tickCount: 0,
    persistentData: { getString: k => w.stored[k] || '', putString: (k, v) => { w.stored[k] = v }, getBoolean: k => w.stored[k] === true,
      putBoolean: (k, v) => { w.stored[k] = v }, putDouble: (k, v) => { w.stored[k] = v }, getDouble: k => w.stored[k] || 0,
      getInt: k => w.stored[k] || 0, putInt: (k, v) => { w.stored[k] = v } },
    scheduleInTicks: (n, f) => f(), runCommandSilent: c => { w.effects.push(c); return 1 } }
  w.s = s
  const craft = (id, x, y, z) => {
    const c = { id: id, x: x, y: y, z: z, v: 0, up: 0, getUniqueId: () => id,
      logicalPose: () => ({ position: () => ({ x: () => c.x, y: () => c.y, z: () => c.z }) }) }
    w.ships.set(id, c)
    return c
  }
  const newId = () => String(++w.n).padStart(8, '0') + '-aaaa'
  const short = id => Array.from(w.ships.keys()).filter(k => k.substring(0, 8) == id)[0]
  // the commands of dune_ships, as ShipCommands.java takes them: 0 when refused
  const command = c => {
    w.commands.push(c)
    let m
    if ((m = /dune_ship spawn (\S+) (-?\d+) (-?\d+) (-?\d+)$/.exec(c))) {
      if (w.opt.noRoom > 0) { w.opt.noRoom--; return 0 }
      craft(newId(), Number(m[2]), Number(m[3]), Number(m[4]) - 18)
      return 1
    }
    if ((m = /dune_ship drive (\S+) (\S+) 0 (\S+) (\S+)$/.exec(c))) {
      let ship = w.ships.get(short(m[1]))
      if (!ship) return 0
      ship.v = Number(m[2]); ship.up = Number(m[3])
      return 1
    }
    if ((m = /dune_ship hook (\S+) (.+)$/.exec(c))) {
      let ship = w.ships.get(short(m[1]))
      if (!ship || w.opt.noHook) return 0
      w.box = m[2].split(' ').map(Number)
      craft(newId(), ship.x, ship.y - 14, ship.z).load = true
      return 1
    }
    throw new Error('not a command of dune_ships: ' + c)
  }
  // fr.dune.ships.Lifts. Sable's own container class cannot be read by Rhino on a dedicated server: no script may load it
  const lifts = {
    crafts: () => ({ forEach: f => { if (!w.opt.unloaded) w.ships.forEach(c => f(c.id, `${c.x} ${c.y} ${c.z}`)) } }),
    takeAway: (lvl, id) => { w.away.push(id); return !w.opt.unloaded && w.ships.delete(id) }
  }
  const none = () => {}
  const g = {
    console, TR: (k, ...a) => msg(k, a), TO: (k, ...a) => ({ k: k, a: a }), frontId: p => p.id,
    frontOnline: (s, id) => w.online.filter(p => p.id == id)[0], joueurs: () => w.online, stormPlayers: () => w.online,
    planParty: id => w.opt.noTeams ? null : w.teams[id], getFaction: p => p.house,
    dvPick: (s, p, choices) => p.said.push({ k: 'pick', a: [], buttons: choices.map(c => c[1]) }), dvTellraw: (s, p, line) => p.said.push({ k: line[0].k, a: line[0].a, buttons: line.filter(x => x.clickEvent).map(x => x.clickEvent.value) }),
    dvButton: (key, color, cmd) => ({ k: key, clickEvent: { value: cmd } }), dvCount: () => 1000, dvTake: none,
    DV_MONEY: { solari: 'solari', spice: 'spice' }, fieldGive: (s, id, item, n) => w.stored.paid = (w.stored.paid || []).concat([[id, item, n]]),
    DEEP_MARGIN: 12, DEEP_STEPS: { seek: () => false }, deepBox: () => ({ w: 50, l: 76, h: 30 }), deepForce: none,
    deepLoaded: () => true, deepOwned: () => false, deepRun: (s, c) => w.run.push(c), frontHigh: () => 65, frontLevel: () => ({}),
    stormLevel: () => ({ getChunkSource: () => ({ getChunkNow: () => ({}) }) }), campNow: () => 0, wakeDrop: none, soundAt: none,
    wakeStart: () => null, duneWakes: null, fieldBar: none, TJ: none, difficultyName: () => 'standard', harvSpotter: () => null,
    harvDecoy: () => false, harvStrike: none, harvAt: () => '', liftOffer: none, liftAll: () => ({}), liftSave: none,
    liftBox: site => [site.x + 12, site.g, site.z + 12, site.x + 38, site.g + 20, site.z + 64], dvPort: () => null,
    liftRefuse: (p, why) => { p.said.push({ k: 'harvest.' + why }); return false }, directionKey: () => '',
    resultat: (s, c) => command(c), NOISE_NEAR: 64, noiseNearest: () => w.a, noiseCall: (p, why) => w.noise.push(why),
    WORMSIGN: { harvester: { s: WAIT } }, HARV_SIGN: 2400, HARV_SPOT: 1200, HARV_LURED: 1800, HARV_NEAR: 100,
    Java: { loadClass: name => { assert.strictEqual(name, 'fr.dune.ships.Lifts'); return lifts } },
    EntityEvents: { death: none }, BlockEvents: { broken: none, placed: none, rightClicked: none },
    ServerEvents: { tick: f => { w.tick = f }, commandRegistry: none }
  }
  const c = vm.createContext(g)
  vm.runInContext(read('dune_spr_engine.js') + '\n' + read('dune_spr.js') + '\n' + read('dune_spr_ferry.js') +
    // the drive commands go through deepRun, as in the game
    ';this.z = { SPR, sprOffer, sprMem, sprHire, sprCommand, sprRun, sprSite, sprKeep, sprKeepSite, sprTick, sprHook, sprFinish,' +
    ' sprTellEvent, sprShares, sprClose, sprFerry, sprFerryCall, sprFerryTick, sprLead, sprFerryClimbing }', c)
  g.deepRun = (s, cmd) => { if (cmd.indexOf('dune_ship ') == 0) command(cmd); else w.run.push(cmd) }
  w.z = g.z
  w.cmd = (id, verb, arg, n) => w.z.sprCommand(s, w[id], verb, arg || '', n || 0)
  w.lease = () => {
    s.persistentData.putBoolean('spr_on', true)
    w.z.sprMem.test = true
    w.z.sprMem.offers.a = w.z.sprOffer(1)
    assert(w.z.sprHire(s, w.a, 1))
    let site = w.z.sprSite(s)
    Object.assign(site, { s: 'live', x: 1000, y: 40, z: 1000, g: 64 })
    w.z.sprKeepSite(s, site)
    w.z.sprRun(s).phase = 'ready'
    return w.z.sprRun(s)
  }
  w.heard = (id, k) => w[id].said.filter(m => m.k == k)
  w.leave = id => w.online.splice(w.online.indexOf(w[id]), 1)
  // one second of the sky: the ships fly their last order, then the clock of the carryall
  w.sky = () => {
    w.ships.forEach(c => { if (!c.load) { c.z -= c.v * 9; c.y += c.up * 3.5 } })
    w.z.sprFerryTick(s)
  }
  return w
}

// only the chief gives orders; a team mate walks in, a stranger asks and takes nothing until accepted
{
  const w = world()
  const run = w.lease()
  assert.strictEqual(w.cmd('b', 'join'), 1)
  assert.strictEqual(w.cmd('c', 'join'), 1)
  assert.strictEqual(w.cmd('d', 'join'), 1)
  assert.deepStrictEqual(plain(run.crew), ['a', 'b'], 'same House is not enough while the teams are read')
  assert.strictEqual(w.heard('c', 'spr.join_asked')[0].a[0], 'P_a')
  assert.deepStrictEqual(plain(w.heard('a', 'spr.join_ask')[0].buttons), ['/dune_spicerun accept 1'])
  w.cmd('c', 'join')
  assert.strictEqual(w.heard('a', 'spr.join_ask').length, 2, 'one call to the chief for each who asks')
  for (const [verb, arg, n] of [['go'], ['post', 'watch', 1], ['yes'], ['no'], ['circle'], ['lift'], ['stop'], ['accept', '', 1]]) {
    assert.strictEqual(w.cmd('b', verb, arg, n), 0, verb + ' by a member who is not the chief')
    assert.strictEqual(w.heard('b', 'spr.chief_only').pop().a[0], 'P_a')
    assert.strictEqual(w.cmd('c', verb, arg, n), 0, verb + ' by a stranger')
  }
  assert(run.phase == 'ready' && run.posts.watch == 0 && w.z.sprRun(w.s) === run && run.crew.length == 2)
  assert.strictEqual(w.cmd('b', 'status'), 1)
  run.spice = 90; run.result = 'saved'
  assert.deepStrictEqual(plain(Object.keys(w.z.sprShares(run))), ['a', 'b'], 'a stranger at the machine takes no share')
  run.result = null
  assert.strictEqual(w.cmd('a', 'accept', '', 1), 1)
  assert.deepStrictEqual(plain(run.crew), ['a', 'b', 'c'])
  assert.strictEqual(w.cmd('a', 'accept', '', 1), 0, 'once only')
  assert.strictEqual(w.cmd('a', 'accept', '', 7), 0)
  w.d.x = 1300
  assert.strictEqual(w.cmd('d', 'join'), 0)
  assert.strictEqual(w.heard('d', 'spr.join_far').length, 1)
  // the question is for all, the buttons for the chief
  w.z.sprTellEvent(w.s, {}, run, w.z.sprSite(w.s), { what: 'call', id: 'water' })
  assert.strictEqual(w.heard('a', 'spr.call_water')[0].buttons.length, 2)
  assert.strictEqual(w.heard('b', 'spr.call_water')[0].buttons.length, 0)
  // a shield lure is not called a thumper
  w.z.sprTellEvent(w.s, {}, run, w.z.sprSite(w.s), { what: 'lured', by: 'decoy' })
  w.z.sprTellEvent(w.s, {}, run, w.z.sprSite(w.s), { what: 'lured', by: 'thumper' })
  assert.strictEqual(w.heard('a', 'harvest.lured_decoy').length, 1)
  assert.strictEqual(w.heard('a', 'harvest.lured').length, 1)
}

// teams that cannot be read: the House decides
{
  const w = world({ noTeams: true })
  const run = w.lease()
  w.cmd('d', 'join'); w.cmd('c', 'join')
  assert.deepStrictEqual(plain(run.crew), ['a', 'd'])
}

// the chief disconnects: the first member still there takes over, and hands back on return
{
  const w = world()
  const run = w.lease()
  w.cmd('b', 'join')
  w.leave('a')
  w.z.sprTick(w.s)
  assert.strictEqual(run.chief, 'b')
  assert.strictEqual(w.heard('b', 'spr.chief_new')[0].a[0], 'P_b')
  assert.strictEqual(w.cmd('b', 'go'), 1)
  w.online.push(w.a)
  assert.strictEqual(w.cmd('b', 'circle'), 0, 'the one who leased is back and leads again')
  assert.strictEqual(run.chief, 'a')
  assert.strictEqual(w.heard('b', 'spr.chief_back').length, 1)
}

// a member's own carryall serves only once the chief has decided to lift
{
  const w = world()
  const run = w.lease()
  w.cmd('b', 'join'); w.cmd('a', 'go')
  assert.strictEqual(w.z.sprHook(w.b, 'spr' + run.id), false)
  assert.strictEqual(w.z.sprHook(w.c, 'spr' + run.id), false)
  assert(w.z.sprRun(w.s) === run && !run.result && !run.own)
  w.cmd('a', 'lift')
  assert.strictEqual(w.z.sprHook(w.b, 'spr' + run.id), true)
  assert.strictEqual(w.z.sprRun(w.s), null)
  assert.strictEqual(w.commands.length, 0, 'the hired carryall takes nothing when another one has')
}

// the hired carryall: in from the south, takes the harvester, climbs before the sand returns, and leaves the world
function flight(opt, end) {
  const w = world(opt)
  const run = w.lease()
  w.cmd('a', 'go')
  run.test = false
  run.t = 500; run.signed = true; run.worm = run.t + WAIT; run.eta = run.t + 60
  const site = w.z.sprSite(w.s)
  w.z.sprFerryCall(w.s, {}, run, site)
  assert.strictEqual(w.commands.length, 0, 'not before it is near')
  run.eta = run.t + 22
  w.z.sprFerryCall(w.s, {}, run, site)
  w.z.sprFerryCall(w.s, {}, run, site)
  for (let i = 0; i < 22; i++) w.sky()
  return { w: w, run: run, site: site, mid: { x: 1025, z: 1038 } }
}
{
  const { w, run, site, mid } = flight()
  assert.strictEqual(w.commands.filter(c => c.indexOf('spawn') > 0).length, 1)
  const ship = Array.from(w.ships.values())[0]
  assert(Math.abs(ship.z - mid.z) < 8, 'over the machine when due: ' + ship.z)
  assert.strictEqual(ship.y, 64 + 34)
  assert.deepStrictEqual(plain(w.noise), ['land'])
  // a restart: the ship is found again by what was written down
  w.z.sprMem.ferry = undefined
  w.sky()
  assert(w.z.sprFerry(w.s).step == 'come' && w.ships.size == 1)
  w.z.sprClose(run, 'saved', [])
  w.z.sprFinish(w.s, run, site)
  assert.deepStrictEqual(plain(w.box), [1012, 64, 1012, 1038, 84, 1064])
  assert.strictEqual(w.ships.size, 2)
  assert.deepStrictEqual(plain(w.noise), ['land', 'takeoff'])
  w.a.y = 100; w.a.x = mid.x; w.a.z = mid.z - 100
  const restored = () => w.run.some(c => c.indexOf('place template') == 0)
  for (let i = 0; i < 9; i++) { w.sky(); w.z.sprTick(w.s); assert(!restored(), 'the sand waits, second ' + i) }
  w.sky(); w.z.sprTick(w.s)
  assert(restored())
  for (let i = 0; i < 6; i++) w.sky()
  assert.strictEqual(ship.up, 1)
  const at = Array.from(w.ships.values())[0]
  w.a.z = at.z
  for (let i = 0; i < 3; i++) w.sky()
  assert.strictEqual(w.ships.size, 0, 'ship and load are gone')
  assert.strictEqual(w.z.sprFerry(w.s), null)
  // Lifts.takeAway sets whoever is aboard down slowly: every craft has to leave through it
  assert.strictEqual(new Set(w.away).size, 2, 'ship and load both leave through takeAway')
  assert.strictEqual(w.commands.filter(c => c.indexOf(' hook ') > 0).length, 1)
}
// little time left: it appears near enough to still be there
{
  const w = world()
  const run = w.lease()
  w.cmd('a', 'go')
  run.test = false
  run.signed = true; run.eta = run.t + 10
  w.z.sprFerryCall(w.s, {}, run, w.z.sprSite(w.s))
  assert(w.commands[0].endsWith(' ' + (1038 + 18 + 48)), w.commands[0])
}
// no room anywhere: three places tried, once, and the harvest goes on without the sight
{
  const { w, run, site } = flight({ noRoom: 3 })
  assert.strictEqual(w.commands.length, 3)
  w.z.sprClose(run, 'saved', [])
  w.z.sprFinish(w.s, run, site)
  assert.strictEqual(w.stored.paid !== undefined || run.spice == 0, true)
  w.z.sprTick(w.s)
  assert(w.run.some(c => c.indexOf('place template') == 0))
}
// the nearer place when the farther one is taken
{
  const { w } = flight({ noRoom: 1 })
  assert.strictEqual(w.ships.size, 1)
}
// the worm has the machine: the ship goes away empty
{
  const { w, run, site } = flight()
  w.z.sprClose(run, 'taken', [])
  w.z.sprFinish(w.s, run, site)
  for (let i = 0; i < 20; i++) w.sky()
  assert(w.ships.size == 0 && !w.commands.some(c => c.indexOf(' hook ') > 0))
}
// a crew member's own carryall comes first: the hired one flies off empty
{
  const { w, run } = flight()
  assert.strictEqual(w.z.sprHook(w.a, 'spr' + run.id), true)
  for (let i = 0; i < 20; i++) w.sky()
  assert(w.ships.size == 0 && !w.commands.some(c => c.indexOf(' hook ') > 0))
}
// a hook refused: nothing to wait for
{
  const { w, run, site } = flight({ noHook: true })
  w.z.sprClose(run, 'saved', [])
  w.z.sprFinish(w.s, run, site)
  assert(!w.z.sprFerryClimbing(w.s))
}
// a ship out of the loaded world is remembered, and removed when it is seen again
{
  const { w, run, site } = flight()
  w.z.sprClose(run, 'recalled', [])
  w.z.sprFinish(w.s, run, site)
  w.opt.unloaded = true
  for (let i = 0; i < 30; i++) w.sky()
  assert(w.ships.size == 1 && w.z.sprFerry(w.s) != null)
  w.opt.unloaded = false
  w.sky()
  assert(w.ships.size == 0 && w.z.sprFerry(w.s) === null)
}
// ---------- the offer of the fields fits its window ----------
// The window of dune-ui at 854x480, GUI scale 2 (427x240): 379 px of text, 8 lines of 10 px above the three
// answers and the way out. A ninth line scrolls under the buttons and the third field is read cut.
{
  const told = []
  const c3 = vm.createContext({
    console, TR: (key, ...a) => { const o = { key, a, color: () => o }; return o }, TO: (key, ...a) => ({ key, a }),
    frontId: p => p.id, campNow: () => 0, dvPick: () => {}, dvTellraw: (s, p, parts) => told.push(parts.find(x => x.key && !/btn_/.test(x.key))),
    dvButton: key => ({ key }), directionKey: () => 'dir.5', EntityEvents: { death: () => {} },
    BlockEvents: { broken: () => {}, placed: () => {}, rightClicked: () => {} }, ServerEvents: { tick: () => {}, commandRegistry: () => {} }
  })
  vm.runInContext(read('dune_spr_engine.js') + '\n' + read('dune_spr.js') + ';this.g = { sprShowOffer, SPR_FIELDS, SPR }', c3)
  const px = c => c === ' ' ? 4 : c.charCodeAt(0) > 0x2e80 ? 9 : 6
  const wrapped = text => {
    let lines = 1, at = 0
    // a space is a break; Japanese and Chinese break between any two characters
    for (const word of text.match(/[\u2e80-\u9fff\uff00-\uffef]| |[^ \u2e80-\u9fff\uff00-\uffef]+/g)) {
      const w = [...word].reduce((n, c) => n + px(c), 0)
      if (at + w > 379 && word !== ' ') { lines++; at = 0 }
      at += w
    }
    return lines
  }
  const langs = path.join(__dirname, '../server/kubejs/assets/dune/lang')
  for (let seed = 0; seed < 40; seed++) {
    told.length = 0
    c3.g.sprShowOffer({}, { id: 'a', uuid: 'player-' + seed, tell: t => told.push(t) })
    for (const file of fs.readdirSync(langs)) {
      const words = JSON.parse(fs.readFileSync(path.join(langs, file), 'utf8'))
      const say = c => words['dune.' + c.key].replace(/%(\d)\$s|%s/g, (m, n) => { const a = c.a[(n || 1) - 1]; return typeof a === 'object' ? say(a) : a })
      const lines = told.reduce((n, c) => n + wrapped(say(c)), 0)
      assert(lines <= 8, file + ': the offer takes ' + lines + ' lines: ' + told.map(say).join(' / '))
    }
  }
}
// Rhino cannot read a Java array of numbers (a double[] stopped the hired carryall in the game): ids and positions go as text
{
  const java = fs.readFileSync(path.join(__dirname, '../mods-src/dune-ships/src/main/java/fr/dune/ships/Lifts.java'), 'utf8')
  assert(/public static Map<String, String> crafts\(/.test(java), 'Lifts.crafts gives the scripts something else than text')
}
// the leased machine: the foot of the stairs is at the level of the ground and is kept, the sand around it is free
{
  const src = fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_spr.js'), 'utf8')
  const ground = new Function('sprMem', /const sprGround = .*/.exec(src)[0] + '; return sprGround')({ site: { g: 70 } })
  assert(!ground({ y: 70, id: 'createdeco:industrial_iron_catwalk_stairs' }), 'the foot of the stairs can be taken away')
  assert(ground({ y: 70, id: 'minecraft:sand' }), 'the sand under the machine is kept')
  assert(!ground({ y: 71, id: 'minecraft:sand' }))
}
// a carryall kept overhead costs a little of any field, never the whole harvest
Object.keys(g.SPR_FIELDS).forEach(k => assert(g.SPR.fuel * 60 <= g.SPR_FIELDS[k].spice / 3, k + ': the circling carryall eats the harvest'))
// ---- the page of the guide says the numbers of the game ----
{
  const kube = path.join(__dirname, '../server/kubejs'), langs = fs.readdirSync(path.join(kube, 'assets/dune/lang')).filter(f => f.endsWith('.json'))
  const want = [g.SPR.men, g.SPR.fee, 3, g.SPR.holdMax, g.SPR.rest / 1200].map(String).sort()
  assert.strictEqual(plain(g.sprOffer(7, 1)).length, 3, 'three fields are offered')
  langs.forEach(f => {
    const page = JSON.parse(fs.readFileSync(path.join(kube, 'assets/dune/patchouli_books/guide', f.slice(0, -5), 'entries/epice.json'), 'utf8')).pages.find(p => p.anchor === 'spicerun')
    assert(page, f + ': no page')
    assert.deepStrictEqual([...page.text.matchAll(/\$\(l\)(\d+)\$\(\)/g)].map(m => m[1]).sort(), want, f + ': other numbers than the game')
  })
}
console.log('spicerun: all tests passed')
