// A new player chooses a House in the hold of the Heighliner, before any world, and lands at the right place.
// The real scripts run on a small imitation of the server. node tools/test_arrival.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const DIR = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')
const FILES = ['dune_heighliner.js', 'dune_homeworld.js', 'dune_houses.js', 'dune_landing.js', 'dune_welcome.js']
const HOMES = { atreides: 'caladan', harkonnen: 'giedi', corrino: 'kaitain', bene_gesserit: 'wallach' }
const HOLD = 'dune:heighliner', SAND = 'dune:arrakis', WORLD = 'minecraft:overworld'

function data(d) {
  return { d: d, getBoolean: k => !!d[k], putBoolean: (k, v) => { d[k] = v }, getString: k => d[k] || '', putString: (k, v) => { d[k] = v },
    getInt: k => d[k] || 0, putInt: (k, v) => { d[k] = v }, getDouble: k => d[k] || 0, putDouble: (k, v) => { d[k] = v }, remove: k => { delete d[k] }, contains: k => k in d }
}
const text = k => ({ key: k, color() { return this }, append() { return this }, bold() { return this } })

// disk: what a restart keeps. A second world() on the same disk is the server started again.
function world(disk, edit) {
  const on = { login: [], respawn: [], tick: [], hurt: [], death: [], use: [], entity: [], spawn: [] }
  const later = [], w = { on: on, players: [], prep: [], asks: [], said: [], cmds: [], holdFails: false }
  const server = w.server = { tickCount: 7000, persistentData: data(disk.server), players: w.players,
    getTickCount: () => server.tickCount, scheduleInTicks: (n, f) => { later.push([server.tickCount + n, f]) },
    tell: t => w.said.push(t.key), overworld: () => ({ time: 24000 }), getPlayerList: () => ({ getPlayers: () => w.players }),
    getLevel: dim => ({ dimension: dim, getChunk: () => ({}), getHeight: () => 70, getMinBuildHeight: () => -64, getEntities: () => [], getEntitiesWithin: () => [],
      getBlock: () => ({ id: dim === HOLD && !w.holdFails ? 'minecraft:polished_deepslate' : 'minecraft:air', set() {} }) }),
    runCommandSilent: c => { run(c); return 1 } }
  function run(c) {
    w.cmds.push(c)
    const dim = (c.match(/^execute in (\S+) run /) || [])[1]
    const m = c.match(/(?:^| )(tp|spawnpoint) (\w+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+)/)
    const p = m && w.players.find(q => q.username === m[2])
    if (!p) return
    const at = { x: +m[3], y: +m[4], z: +m[5] }
    if (m[1] === 'spawnpoint') { p.disk.spawn = Object.assign({ dim: dim }, at); return }
    move(p, dim, at)
  }
  function move(p, dim, at) { Object.assign(p.disk, { dim: dim }, at); p.disk.seen.push(dim) }
  const sites = disk.sites
  const mc = n => ({ of: () => ({}), Types: {}, WORLD_SURFACE: n })
  const ev = list => (a, b) => list.push(b || a)
  const ctx = vm.createContext({ ...require('./fake_ledger.js'),
    console: { error: t => { throw new Error(t) }, info() {}, log() {} }, JSON: JSON, Math: Math,
    PlayerEvents: { loggedIn: ev(on.login), respawned: ev(on.respawn), loggedOut() {}, tick() {} },
    ServerEvents: { tick: ev(on.tick), commandRegistry() {}, loaded() {} },
    EntityEvents: { beforeHurt: ev(on.hurt), death: ev(on.death), spawned: ev([]), checkSpawn: ev(on.spawn), afterHurt: ev([]) },
    ItemEvents: { entityInteracted: ev(on.use), rightClicked: ev([]) }, BlockEvents: { rightClicked: ev([]), broken: ev([]), placed: ev([]) },
    LevelEvents: { beforeExplosion() {} }, NativeEvents: { onEvent() {} },
    Java: { loadClass: n => n === 'fr.dune.ui.Oaths' ? {
      ask: p => { if (!p.asked) { p.asked = true; w.asks.push(p.username) } }, leaving: (p, h) => { p.leaving = h }, done: p => { p.asked = false; p.leaving = null }
    } : mc(n) },
    Item: { of: (id, n) => typeof id === 'object' ? id : ({ id: id, count: typeof n === 'number' ? n : 1, isEmpty: () => false }) },
    Text: { translate: text, of: text }, TR: text, TJ: k => `{"key":"${k}"}`, TO: k => k,
    DV_PLANETS: { arrakis: { dim: SAND }, caladan: { dim: 'dune:caladan', x: 0, z: 0 }, giedi: { dim: 'dune:giedi', x: 0, z: 0 },
      kaitain: { dim: 'dune:kaitain', x: 0, z: 0 }, wallach: { dim: 'dune:wallach', x: 0, z: 0 } },
    DV_HOMEWORLD: HOMES, DV_HALF: 16, dvStored: (s, k) => disk.ports[k], dvName: k => k, dvId: p => p.uuid,
    dvPlayer: (s, id) => w.players.find(p => p.uuid === id), playerNamed: (s, n) => w.players.find(p => p.username === n),
    dvSend: (s, p, k) => { disk.ports[k] = { x: 0, y: 80, z: 0 }; move(p, 'dune:' + k, { x: 0, y: 81, z: 0 }); return true },
    playNote() {}, dvTellraw() {}, dvButton: k => k, dvOfferHome() {}, dvInCombat: () => false, dvBusy: () => false,
    FactionTeams: { api: () => ({ isManagerLoaded: () => false }) },
    getFaction: p => p.persistentData.getString('faction'), duneOrigin: () => ({ x: 0, z: 0 }), sietchSays() {}, cslButton() {}, houseSkills() {}, hydrate() {}, HARKONNEN: [], FREMEN_PATROL: [], BRIGANDS: [], IMM_WORLD_SPAWNS: ['NATURAL'], immInBase: () => false, m10Spares: () => false
  })
  FILES.forEach(f => {
    let src = fs.readFileSync(path.join(DIR, f), 'utf8')
    if (edit) src = edit(f, src)
    vm.runInContext(src, ctx, { filename: f })
  })
  ctx.hlWaiting = vm.runInContext('hlWaiting', ctx)
  Object.assign(ctx, { landAll: () => sites, landPrepare: (s, f) => w.prep.push(f) }) // the ground search has its own test
  w.R = ctx
  w.pass = ticks => {
    for (let i = 0; i < ticks; i++) {
      server.tickCount++
      for (let j = later.length - 1; j >= 0; j--) if (later[j][0] <= server.tickCount) later.splice(j, 1)[0][1]()
      on.tick.forEach(f => f({ server: server }))
    }
  }
  w.built = f => { sites[f] = { x: 5000, y: 90, z: 5000 }; w.prep = w.prep.filter(x => x !== f); ctx.landDone(server, f, true) }
  w.join = name => {
    const k = disk.players[name] = disk.players[name] || { dim: WORLD, x: 0, y: 70, z: 0, seen: [], data: {}, bag: [], worn: {}, full: false, spawn: null }
    const p = { disk: k, username: name, uuid: 'id-' + name, server: server, persistentData: data(k.data), tags: { contains: () => false, add() {} },
      told: [], tell: t => p.told.push(t.key), isAlive: () => true, isCreative: () => !!k.creative, isSpectator: () => false, isPlayer: () => true,
      isPassenger: () => false, isCrouching: () => false, getMaxHealth: () => 20, setHealth() {}, getAttribute: () => null, removeEffect() {},
      potionEffects: { add() {} }, inventory: { getFreeSlot: () => k.full ? -1 : 3 }, mainHandItem: { id: 'minecraft:air' },
      give: i => k.bag.push(typeof i === 'string' ? i : i.id), getItemBySlot: s => k.worn[s] || { isEmpty: () => true }, setItemSlot: (s, i) => { k.worn[s] = i },
      get level() { return server.getLevel(k.dim) }, get x() { return k.x }, get y() { return k.y }, get z() { return k.z } }
    w.players.push(p)
    on.login.forEach(f => f({ player: p, server: server }))
    return p
  }
  w.leave = p => { w.players.splice(w.players.indexOf(p), 1) }
  // what serment() does in dune_factions.js, in the same order
  w.swear = (p, house) => { p.persistentData.putString('faction', house); ctx.houseGive(p, 'gift:' + house, 1); ctx.houseKit(p); ctx.landOath(p) }
  return w
}
const talk = (w, p) => ({ player: p, server: w.server, hand: 'MAIN_HAND', target: { type: 'easy_npc:humanoid', level: p.level, tags: { contains: t => t === 'dune_envoy' || t === 'dune_env_atreides' } }, cancel() {} })
const disk = () => ({ server: {}, players: {}, sites: {}, ports: {} })
const helmets = p => p.disk.bag.concat(Object.values(p.disk.worn).map(i => i.id)).filter(i => /helmet/.test(i)).length

function order(edit) {
  Object.keys(HOMES).concat('fremen', 'smugglers').forEach(house => {
    const w = world(disk(), edit), p = w.join('ana')
    w.pass(400)
    assert.strictEqual(p.disk.dim, HOLD)
    assert.strictEqual(p.disk.spawn.dim, HOLD, 'a death before the choice comes back to the hold')
    assert.deepStrictEqual(w.asks, ['ana'], 'the choice opens by itself')
    assert(w.R.awaitingOath(p), 'nothing hurts who has not chosen')
    assert(!w.said.includes('welcome.arrived'), 'Arrakis is announced before anybody is there')
    assert(!p.disk.seen.includes(SAND), 'on Arrakis before the choice')
    w.swear(p, house)
    w.pass(200)
    if (HOMES[house]) {
      assert.strictEqual(p.disk.dim, 'dune:' + HOMES[house])
      assert.strictEqual(p.disk.spawn.dim, p.disk.dim)
      assert(!p.disk.seen.includes(SAND), house + ': through Arrakis')
      assert(!w.R.hlWaiting(p))
      if (house !== 'atreides') w.built(house)
      p.disk.dim = SAND                // the passage bought at the Guild counter
    } else {
      assert.strictEqual(p.disk.dim, HOLD, 'waits in the hold while the site is built')
      assert(w.R.awaitingOath(p), 'nothing hurts who waits for the ship')
      const asked = w.asks.length
      w.on.use.forEach(f => f(talk(w, p)))
      assert(p.told.includes('landing.wait') && !p.told.includes('welcome.envoy') && w.asks.length === asked, 'asked to choose again after the oath')
      w.built(house)
    }
    w.pass(200)
    assert.strictEqual(p.disk.dim, SAND)
    assert.strictEqual(p.disk.spawn.dim, SAND)
    assert.strictEqual(p.persistentData.getString('dune_site'), house)
    if (house !== 'atreides') assert.strictEqual(p.disk.x, 5000.5, house + ': not at its site')
    assert(!w.R.hlWaiting(p) && !p.leaving)
    assert.strictEqual(w.said.filter(k => k === 'welcome.arrived').length, 1, 'announced once')
  })
}

// The passage is paid: no free way out of a prologue, and nobody is ever stuck without money.
function fare() {
  const w = world(disk()), p = w.join('ana')
  w.pass(400); w.swear(p, 'atreides'); w.pass(200)
  assert.strictEqual(p.disk.dim, 'dune:caladan')
  assert.strictEqual(w.R.landRefused(w.server, p), 'home.no_free', 'the old free button still works')
  const bag = {}, got = []
  let day = 0
  Object.assign(w.R, { DV_PLANETS: Object.assign({}, w.R.DV_PLANETS, { arrakis: { solari: 30, dim: SAND } }),
    dvAtTerminal: () => 'caladan', dvCount: (q, id) => bag[id] || 0, dvTake: (q, id, n) => { bag[id] -= n }, dvGive: (s, q, id, n) => got.push(n) })
  w.server.overworld = () => ({ time: day * 24000 })
  w.R.homeDuty(w.server, p)
  assert.deepStrictEqual(got, [], 'paid for nothing'); assert(p.told.includes('home.duty_none'))
  bag['minecraft:cobblestone'] = 32 * 5
  for (let i = 0; i < 5; i++) w.R.homeDuty(w.server, p)
  assert.deepStrictEqual(got, [10, 10, 10], 'three duties a day pay one passage')
  assert.strictEqual(bag['minecraft:cobblestone'], 64, 'only what was paid for is taken')
  day = 1; w.R.homeDuty(w.server, p)
  assert.strictEqual(got.length, 4, 'nothing the next day')
  const port = w.R.dvAtTerminal
  w.R.dvAtTerminal = () => null; w.R.homeDuty(w.server, p)
  assert(got.length === 4 && p.told.includes('home.duty_far'), 'handed over from anywhere')
  w.R.dvAtTerminal = port
  p.disk.dim = SAND; w.pass(100)   // a paid passage
  assert.strictEqual(p.persistentData.getString('dune_prologue'), '', 'the prologue did not end')
  assert.strictEqual(p.disk.spawn.dim, SAND)
  w.R.homeDuty(w.server, p)
  assert.strictEqual(got.length, 4, 'the duty outlives the prologue')
}

function comesBack() {
  // left before the choice, server restarted: same hold, asked again, one starter kit
  const d = disk()
  let w = world(d), p = w.join('ana')
  w.pass(100)
  const bag = p.disk.bag.length
  assert(bag > 5, 'the starter kit')
  w = world(d); p = w.join('ana'); w.pass(400)
  assert.strictEqual(p.disk.dim, HOLD); assert.deepStrictEqual(w.asks, ['ana']); assert.strictEqual(p.disk.bag.length, bag, 'starter kit twice')
  assert(!p.disk.seen.includes(SAND))
  assert(d.server.dune_crash_done, 'the wreck is built even after a restart')
  // an envoy opens the choice again after the screen was closed
  w.on.use.forEach(f => f(talk(w, p)))
  assert.strictEqual(w.asks.length, 2, 'the envoy does not open the choice'); assert(p.told.includes('welcome.envoy'))
  // a death in the hold
  w.on.death.forEach(f => f({ entity: p, player: p, server: w.server, cancel() {} })); w.pass(5)
  assert.strictEqual(p.disk.dim, HOLD); assert(w.R.undecided(p))
  // the oath, and gone in the very same tick
  w.swear(p, 'fremen'); w.leave(p); w.pass(10)
  w = world(d); p = w.join('ana'); w.pass(60)
  assert.deepStrictEqual(w.prep, ['fremen'], 'no ship after the return')
  // gone again while the site is built
  w = world(d); p = w.join('ana'); w.pass(60); w.built('fremen'); w.pass(100)
  assert.strictEqual(p.disk.dim, SAND)
  const items = p.disk.bag.length
  w = world(d); p = w.join('ana'); w.pass(200)
  assert.strictEqual(p.disk.dim, SAND, 'brought back to the hold'); assert.strictEqual(p.disk.bag.length, items); assert.strictEqual(w.asks.length, 0)
  assert.strictEqual(helmets(p), 1, 'one kit')
  // same, on the way to a home world
  const e = disk()
  w = world(e); p = w.join('leo'); w.pass(50); w.swear(p, 'harkonnen'); w.pass(1)
  w = world(e); p = w.join('leo'); w.pass(300)
  assert.strictEqual(p.disk.dim, 'dune:giedi'); assert.strictEqual(helmets(p), 1)
}

function friends() {
  let w = world(disk()), a = w.join('ana'), b = w.join('bob')
  w.pass(100)
  w.swear(a, 'fremen'); w.pass(60); w.swear(b, 'smugglers'); w.pass(60)
  assert.deepStrictEqual(w.prep.slice().sort(), ['fremen', 'smugglers'])
  w.built('fremen'); w.pass(60)
  assert.strictEqual(a.disk.dim, SAND); assert.strictEqual(b.disk.dim, HOLD, 'taken along with the friend')
  w.built('smugglers'); w.pass(60)
  assert.strictEqual(b.persistentData.getString('dune_site'), 'smugglers')
  w = world(disk()); a = w.join('ana'); b = w.join('bob'); w.pass(100)
  w.swear(a, 'fremen'); w.pass(60)
  assert(w.R.undecided(b), 'the choice of one is not the choice of the other')
  w.swear(b, 'fremen'); w.pass(60)
  assert.deepStrictEqual(w.prep, ['fremen'], 'one site for both')
  w.built('fremen'); w.pass(60)
  assert.strictEqual(a.disk.dim, SAND); assert.strictEqual(b.disk.dim, SAND); assert.strictEqual(helmets(a) + helmets(b), 2)
}

function old(edit) {
  // sworn long ago, at home on the sand, without a helmet in the kit of that time
  const d = disk()
  d.sites.harkonnen = { x: 5000, y: 90, z: 5000 }
  const was = (name, more) => { d.players[name] = { dim: SAND, x: 900, y: 80, z: 900, seen: [], bag: [], worn: {}, full: false, spawn: { dim: SAND, x: 900, y: 80, z: 900 }, data: Object.assign({ dune_arrived: true }, more) } }
  was('old', { faction: 'harkonnen', dune_house_kit: true, dune_site: 'harkonnen' })
  was('late', {})
  let w = world(d, edit), p = w.join('old'), q = w.join('late')
  w.pass(400)
  ;[p, q].forEach(x => {
    assert.deepStrictEqual(x.disk.seen, [], 'an old player was moved'); assert.deepStrictEqual(x.disk.bag, [], 'an old player got a kit'); assert.strictEqual(x.disk.x, 900)
  })
  w.R.houseKit(p)
  assert.strictEqual(helmets(p), 0, 'a second kit')
  assert.deepStrictEqual(w.asks, ['late'], 'without a House, the choice opens as before')
  // without a bed, both come back where they used to
  ;[p, q].forEach(x => { x.disk.dim = WORLD; w.on.respawn.forEach(f => f({ player: x, server: w.server })) }); w.pass(60)
  assert.deepStrictEqual([p.disk.dim, q.disk.dim], [SAND, SAND], 'an old player in the hold')
  assert.strictEqual(p.disk.x, 5000.5)
}

function others() {
  // the hold refuses for a moment (first seconds of a new world): tried again, and nothing is given before the arrival
  const quiet = (f, s) => s.split('console.error(').join('console.info(')
  let w = world(disk(), quiet)
  w.holdFails = true
  let p = w.join('ana')
  assert.strictEqual(p.disk.dim, WORLD); assert(!p.persistentData.getBoolean('dune_arrived'), 'marked before arriving')
  assert.strictEqual(p.disk.bag.length, 0, 'the kit before the arrival')
  w.pass(25); assert.strictEqual(p.disk.dim, WORLD)
  w.holdFails = false; w.pass(40)
  assert.strictEqual(p.disk.dim, HOLD); assert(p.persistentData.getBoolean('dune_arrived')); assert(p.disk.bag.length > 5)
  assert(!p.disk.seen.includes(SAND), 'sent to the sand while waiting')
  // it never accepts: a bounded number of tries, then the wreck, as before
  w = world(disk(), quiet)
  w.holdFails = true
  p = w.join('ana'); w.pass(300)
  assert.strictEqual(p.disk.dim, SAND); assert(!w.R.hlWaiting(p)); assert.strictEqual(w.asks.length, 1); assert(w.said.includes('welcome.arrived'))
  assert.strictEqual(w.cmds.filter(c => c.includes('dune:block_heighliner')).length, 5, 'tries')
  // creative: no choice, no hold
  const d = disk()
  d.players.dev = { creative: true, dim: WORLD, x: 0, y: 70, z: 0, seen: [], data: {}, bag: [], worn: {}, spawn: null }
  w = world(d); p = w.join('dev'); w.pass(100)
  assert.strictEqual(p.disk.dim, SAND); assert.strictEqual(w.asks.length, 0)
  // a full bag: nothing lost, nothing twice
  w = world(disk()); p = w.join('bob'); w.pass(60); p.disk.full = true
  const n = p.disk.bag.length
  w.swear(p, 'smugglers'); w.pass(100)
  assert.strictEqual(p.disk.bag.length, n); assert(p.told.includes('oath.kit_owed'))
  p.disk.full = false; w.pass(200)
  assert.deepStrictEqual(p.disk.bag.slice(n).sort(), ['dune:solari', 'dunemm:spice', 'gift:smugglers', 'minecraft:spyglass'])
}

// The ground around the landing sites: no patrol appears, and one that walks in is gone; the sweep costs nothing when nobody is home.
function calm(edit) {
  const d = disk()
  d.sites.fremen = { cx: 5000, cz: 5000, x: 5000, y: 90, z: 5000 }
  d.players.ana = { dim: SAND, x: 5010, y: 90, z: 5000, seen: [], bag: [], worn: {}, full: false, spawn: null, data: { dune_arrived: true, faction: 'fremen', dune_site: 'fremen', dune_house_kit: true } }
  const w = world(d, edit), p = w.join('ana'), born = (x, z) => {
    let stopped = false
    w.on.spawn.forEach(f => f({ type: 'NATURAL', level: p.level, x: x, z: z, entity: {}, cancel() { stopped = true } }))
    return stopped
  }
  assert(born(5000, 5060) && born(4940, 5000), 'a patrol appears at the door')
  assert(!born(5000, 5070), 'the desert is empty')
  const sweeps = () => w.cmds.filter(c => /type=#dune:patrols/.test(c) && /positioned/.test(c))
  w.cmds.length = 0; w.pass(40)
  assert.strictEqual(sweeps().length, 2)
  assert(sweeps()[0].includes('positioned 4952 -64 4952') && sweeps()[0].includes('tag=,dx=96,dy=400,dz=96') && sweeps()[0].includes('nbt=!{PersistenceRequired:1b}'), sweeps()[0])
  p.disk.x = 5100; w.cmds.length = 0; w.pass(40)
  assert.strictEqual(sweeps().length, 0, 'a sweep with nobody home')
  p.disk.x = 5010; p.disk.dim = 'dune:caladan'; w.pass(40)
  assert.strictEqual(sweeps().length, 0, 'a sweep for a player on another world')
}

order(); comesBack(); friends(); old(); others(); calm(); fare()
// the test sees the faults it is made for
assert.throws(() => order((f, s) => f === 'dune_welcome.js' ? s.replace('if (hlOath(server, p)) { delete arriving[id]; return true }', '') : s))
assert.throws(() => order((f, s) => f === 'dune_landing.js' ? s.replace('if (hlWaiting(q)) {', 'if (false) {') : s))
assert.throws(() => old((f, s) => f === 'dune_welcome.js' ? s.replace("(!p.persistentData.getBoolean('dune_arrived') || hlWaiting(p))", 'true') : s))
assert.throws(() => calm((f, s) => f === 'dune_welcome.js' ? s.replace('e.z, LAND_PATROL)', 'e.z, LAND_CALM)') : s))
console.log('arrival: ok')
