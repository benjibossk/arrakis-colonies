// The Jihad campaign (dune_crusade_engine.js, dune_crusade.js): node tools/test_crusade.js [-v]
// First the rules alone, then the game script on the false server of fake_game.js, with the real siege of dune_acts.js.
// At the end, the same checks on scripts broken on purpose: each defect must be seen.
const fs = require('fs'), vm = require('vm'), assert = require('assert')
const { makeWorld, Entity, boot, player, seconds, kill, read } = require('./fake_game')

const WORLDS = { giedi: 'dune:giedi_prime', kaitain: 'dune:kaitain', salusa: 'dune:salusa_secundus', wallach: 'dune:wallach_ix', caladan: 'dune:caladan', enfeil: 'dune:enfeil' }
const same = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m)

// ---------- the rules alone ----------
function engine() {
  const ctx = vm.createContext({})
  ;['dune_campaign_engine.js', 'dune_crusade_engine.js'].forEach(f => vm.runInContext(read(f), ctx))
  vm.runInContext(';this.g = { cruNew, cruBerths, cruLoaded, cruBerth, cruClear, cruOpenWorlds, cruSail, cruLand, cruSpot, cruRead, cruTerms, cruNegotiate,' +
    ' cruTalk, cruFightPlan, cruFight, cruBurn, cruFought, cruChoices, cruChoose, cruWithdraw, cruReport, CRU_WORLDS }', ctx)
  return ctx.g
}
function rules() {
  const g = engine()
  const start = (seed, linked, memory) => g.cruNew('fremen', seed || 7, linked, memory)
  const load = (c, t, s, e, h, n) => [['troops', t], ['supplies', s], ['envoys', e], ['healers', h]]
    .forEach(k => { for (let i = 0; i < k[1]; i++) g.cruBerth(c, k[0], n || 1) })
  const go = (c, world, t, s, e, h) => { load(c, t, s, e, h); assert.strictEqual(g.cruSail(c, world), ''); g.cruLand(c, 0, 64, 0) }

  // the berths are few, and a won desert campaign adds little
  let c = start(), v = start(7, true)
  same([g.cruBerths(c, 1), g.cruBerths(c, 2), g.cruBerths(c, 5), g.cruBerths(v, 1)], [6, 7, 8, 7])
  same([c.pool, v.pool], [10, 12])
  load(c, 6, 0, 0, 0)
  assert.strictEqual(g.cruBerth(c, 'envoys', 1), 'full')
  assert.strictEqual(g.cruBerth(c, 'tanks', 1), 'kind')
  assert.strictEqual(g.cruSail(start(), 'giedi'), 'notroops')
  assert.strictEqual(g.cruSail(c, 'caladan'), 'world', 'Caladan is spared by the Jihad: no campaign there')
  c = start(); c.pool = 2
  load(c, 3, 0, 0, 0)
  assert.strictEqual(c.load.troops, 2, 'more legions than the pool holds')

  // the three readings
  c = start()
  go(c, 'giedi', 3, 1, 2, 0)
  for (let i = 0; i < 3; i++) assert(Math.abs(Math.hypot(g.cruSpot(c, i).x, g.cruSpot(c, i).z) - 40) < 2)
  assert(g.cruRead(c, 'temper') && g.cruRead(c, 'walls') && g.cruRead(c, 'arsenal'))
  assert.strictEqual(g.cruRead(c, 'temper'), null)

  // talk: a minute standing there, broken by leaving; a refusal costs the envoys
  c = start()
  go(c, 'giedi', 1, 0, 1, 0)
  c.worlds.giedi.temper = 'weary'
  assert.strictEqual(g.cruNegotiate(c), '')
  for (let i = 0; i < 59; i++) g.cruTalk(c, true)
  g.cruTalk(c, false)
  for (let i = 0; i < 59; i++) assert.strictEqual(g.cruTalk(c, true), '', 'the talk did not start again after leaving')
  assert.strictEqual(g.cruTalk(c, true), 'show')
  same([c.state, c.load.envoys, c.refused], ['read', 0, true])
  assert.strictEqual(g.cruNegotiate(c), 'noenvoy')
  const calm = start(); go(calm, 'giedi', 2, 1, 1, 0); calm.worlds.giedi.temper = 'weary'
  assert.strictEqual(g.cruTerms(calm), '')
  assert(g.cruFightPlan(c, 1).waves.length > g.cruFightPlan(calm, 1).waves.length, 'a refusal warns nobody')

  // an accord opens no subjection
  g.cruNegotiate(calm)
  for (let i = 0; i < 60; i++) g.cruTalk(calm, true)
  same(g.cruChoices(calm, 1), ['spare', 'garrison'])

  // the stone burner goes off only when the arsenal was not read
  c = start(); go(c, 'giedi', 5, 0, 0, 0); c.worlds.giedi.burner = true
  assert(g.cruFightPlan(c, 1).burner)
  g.cruRead(c, 'arsenal')
  assert(!g.cruFightPlan(c, 1).burner)
  assert.strictEqual(g.cruBurn(c), 3)
  same([c.load.troops, c.pool, c.blinded, c.worlds.giedi.burner], [2, 7, 3, false])

  // losses: a third when won, all when lost, healers save some
  c = start(); go(c, 'giedi', 3, 0, 0, 0); g.cruFight(c, 'x')
  assert.strictEqual(g.cruFought(c, true, { men: 9 }), 1)
  same([c.pool, c.dead, c.theirs, c.state], [9, 1, 9, 'choose'])
  c = start(); go(c, 'giedi', 3, 0, 0, 2); g.cruFight(c, 'x')
  assert.strictEqual(g.cruFought(c, false, { men: 9 }), 1)
  same([c.done, c.state, c.worlds.giedi.state], [1, 'berth', 'free'])

  // the sequel: pay once, a crushed world rises once, a proud spared one betrays
  const take = (c, world, how) => {
    go(c, world, 3, 1, 0, 0); g.cruFight(c, 'x'); g.cruFought(c, true, { men: 6 })
    return g.cruChoose(c, how, 1)
  }
  c = start()
  Object.keys(c.worlds).forEach(k => { c.worlds[k].temper = 'weary' })
  c.worlds.giedi.temper = 'proud'
  same(take(c, 'giedi', 'spare'), { pay: 60, events: [] })
  same(take(c, 'kaitain', 'subdue'), { pay: 160, events: [['betray', 'giedi']] })
  same(take(c, 'salusa', 'garrison'), { pay: 100, events: [['revolt', 'kaitain']] })
  same(g.cruOpenWorlds(c), ['giedi', 'kaitain', 'wallach'])
  const back = take(c, 'kaitain', 'subdue')
  assert.strictEqual(back.pay, 0, 'a world paid twice')
  same(back.events, [], 'a world rose twice')
  assert.strictEqual(c.state, 'over', 'a fifth campaign')
  const r = g.cruReport(c)
  same([r.end, r.subdued, r.held, r.revolt], ['burning', 1, 1, 1])
  // risen once, taken back: it stays taken
  c = start()
  Object.keys(c.worlds).forEach(k => { c.worlds[k].temper = 'weary' })
  take(c, 'giedi', 'subdue')
  same(take(c, 'kaitain', 'garrison').events, [['revolt', 'giedi']])
  take(c, 'giedi', 'subdue')
  same(take(c, 'salusa', 'garrison').events, [], 'a world rose twice')
  // a second crusade remembers what was paid
  c = start(9, false, { giedi: 1 })
  assert.strictEqual(take(c, 'giedi', 'subdue').pay, 0)
  // a risen world does not talk
  c.worlds.kaitain.state = 'revolt'
  go(c, 'kaitain', 2, 0, 1, 0)
  assert.strictEqual(g.cruNegotiate(c), 'risen')
  // leaving costs half of the legions aboard
  c = start(); go(c, 'giedi', 4, 0, 0, 0)
  g.cruWithdraw(c)
  same([c.dead, c.done, c.pool], [2, 1, 10])
}

Entity.prototype.distanceToSqr = function (q) { return (this.x - q.x) * (this.x - q.x) + (this.z - q.z) * (this.z - q.z) }

// ---------- the game ----------
function game(seed, opts) {
  opts = opts || {}
  const w = makeWorld(seed || 3)
  const acts = read('dune_acts.js').replace(/\r/g, ''), front = read('dune_front.js').replace(/\r/g, ''),
    voy = read('dune_voyages.js').replace(/\r/g, ''), camp = read('dune_campaign.js').replace(/\r/g, '')
  const cut = (src, from, to) => {
    const a = src.indexOf(from), b = src.indexOf(to, a + from.length)
    assert(a >= 0 && b > a, 'no longer there: ' + from)
    return src.slice(a, b)
  }
  const api = boot(w, ['dune_war_engine.js', 'dune_campaign_engine.js', 'dune_crusade_engine.js', 'dune_jihad.js', 'dune_crusade.js'],
    ['cruGet', 'cruPut', 'cruOpen', 'cruHolds', 'cruSpot', 'jihadStart', 'jihadFight', 'jihadGet'],
    { duelFree: () => true, duelSpot: () => null, foeAim: (en, to) => en.setTarget(to), musicMoment() {}, warHouse: h => h,
      attribut: (id, v) => `{id:"${id}",base:${v}d}`,
      garde: f => `summon minecolonies:${f} ~ ~ ~ {Tags:[TAGS]}`, capitaine: f => `summon minecolonies:${f}_chief ~ ~ ~ {Tags:[TAGS]}` })
  // the tags of the real call are the third argument of garde and capitaine
  vm.runInContext("garde = (f, pos, tags) => `summon minecolonies:${f} ${pos} {Tags:[\"e\"${tags}]}`; capitaine = garde", api.ctx)
  vm.runInContext([
    /const DV_PLANETS = \{[\s\S]*?\n}\n/.exec(voy)[0],
    /function dvId.*\n/.exec(voy)[0],     /function dvKeyOfDim[\s\S]*?\n}\n/.exec(voy)[0], /function dvName.*\n/.exec(voy)[0], /function dvStored[\s\S]*?\n}\n/.exec(voy)[0],
    cut(front, 'const frontJson', 'const frontSite'), /function cmpGet[\s\S]*?\n}\n/.exec(camp)[0],
    cut(acts, 'const ACT_SESSION', 'const ACT_PEOPLE'), /const actMates = [\s\S]*?\n}\n/.exec(acts)[0],
    cut(acts, 'const ACT_SIEGES', '// ---------- Atreides: the night'),
    "ServerEvents.tick(e => { if (e.server.tickCount % 20 == 7) Object.keys(actSieges).forEach(id => actSiegeTick(e.server, id)) })",
    'const actFlights = {}, actCargos = {}', cut(acts, 'const actHeld', '// /dune_act:'),
    ';this.acts = { actSieges, actStray }'
  ].join('\n'), api.ctx)
  const run = api.s.runCommandSilent.bind(api.s), cmds = []
  api.s.runCommandSilent = text => {
    cmds.push(text)
    run(text.replace(/^execute in \S+ positioned (\S+) (\S+) (\S+) run summon (\S+) ~ ~ ~/, 'summon $4 $1 $2 $3'))
  }
  const t = { w, api, cmds, g: api.g, sieges: api.ctx.acts.actSieges }
  t.join = (name, house, op) => {
    const p = player(w, name, 0, 0, house)
    p.server = api.s
    p.op = op
    const kept = {}
    p.persistentData = { getInt: k => kept[k] || 0, putInt: (k, v) => { kept[k] = v }, getString: k => kept[k] || '', putString: (k, v) => { kept[k] = v },
      getBoolean: k => !!kept[k], putBoolean: (k, v) => { kept[k] = v } }
    p.distanceToSqr = q => (p.x - q.x) * (p.x - q.x) + (p.z - q.z) * (p.z - q.z)
    p.go = (world, x, z) => { p.level = { dimension: { toString: () => WORLDS[world] || 'dune:arrakis' } }; Object.assign(p.level, api.s.getLevel()); p.level.dimension = { toString: () => WORLDS[world] || 'dune:arrakis' }; p.x = x; p.z = z }
    p.go('arrakis', 0, 0)
    return p
  }
  const list = api.s.players
  ;['find', 'filter'].forEach(m => { list[m] = fn => w.players.slice()[m](fn) })
  const level = api.s.getLevel()
  api.s.getLevel = dim => dim === undefined ? level : Object.assign({}, level, { dimension: { toString: () => String(dim) } })
  w.players.forEach(p => { p.server = api.s })
  const node = name => {
    const n = { name, kids: {}, perm: null, fn: null }
    n.then = k => { n.kids[k.name] = k; return n }
    n.executes = fn => { n.fn = fn; return n }
    n.requires = fn => { n.perm = fn; return n }
    return n
  }
  let root = null
  for (const h of api.on['ServerEvents.commandRegistry']) {
    let got = null
    try { h[0]({ commands: { literal: node }, register: n => { got = n } }) } catch (e) { continue }
    if (got && got.name == 'dune_crusade') root = got
  }
  assert(root, 'no command dune_crusade')
  t.cmd = (p, line) => {
    let n = root
    const source = { server: api.s, player: p, hasPermission: () => !!p.op }
    for (const word of line.split(' ').filter(x => x)) {
      n = n.kids[word]
      assert(n, 'no such order: ' + line)
      if (n.perm && !n.perm(source)) return 'refused'
    }
    p.told = []
    n.fn({ source })
    t.wait(1)
  }
  t.wait = (n, every) => seconds(w, api, n, every)
  t.c = () => t.g.cruGet(api.s)
  t.put = fn => { const c = t.c(); fn(c); t.g.cruPut(api.s, c) }
  t.heard = (p, key) => p.told.indexOf('crus.' + key) >= 0
  t.foes = () => w.entities.filter(e => e.tags.contains('dune_act'))
  // open, start, load and land on a world
  t.open = () => { t.boss = t.join('Boss', 'fremen', true); t.cmd(t.boss, 'on'); t.cmd(t.boss, 'test'); t.cmd(t.boss, 'start'); return t.boss }
  t.to = (p, world, loads) => {
    loads.split(' ').forEach(k => t.cmd(p, 'berth ' + k))
    t.cmd(p, 'sail ' + world)
    p.go(world, 1000, 1000)
    t.cmd(p, 'land')
  }
  // kill the waves as they come
  t.win = () => t.wait(120, () => { t.foes().forEach(en => kill(w, api, en)); return t.c().state == 'fight' })
  // the names of the worlds are in the pack of dune_voyages, not in the lang file the false server reads
  t.clean = () => assert.strictEqual(w.bad.filter(x => x.indexOf('no text: voyage.dest.') != 0).join(' | '), '')
  return t
}

function play() {
  // closed until an operator opens it
  let t = game(3), p = t.join('Ann', 'fremen'), boss = t.join('Boss', 'ordos', true)
  t.cmd(p, 'start')
  assert(t.heard(p, 'no.closed') && !t.c(), 'open before anybody opened it')
  assert.strictEqual(t.cmd(p, 'on'), 'refused')
  assert.strictEqual(t.cmd(p, 'reset'), 'refused')
  t.cmd(boss, 'on')
  t.cmd(p, 'start')
  assert(t.heard(p, 'no.triumph') && !t.c(), 'no triumph asked for')
  t.api.s.persistentData.putInt('dune_war_won_fremen', 1)
  t.cmd(boss, 'start')
  assert(t.heard(boss, 'no.house'))
  t.cmd(p, 'start')
  assert(t.c() && !t.c().linked, 'no campaign')
  same([t.c().pool, t.heard(p, 'memoirs'), t.heard(p, 'linked')], [10, true, false])
  t.cmd(p, 'start')
  assert(t.heard(p, 'no.running'))
  t.cmd(p, '')
  t.clean()

  // with a desert campaign won by the same House, and with a lost or a foreign one
  for (const [house, end, linked] of [['fremen', 'capital', true], ['fremen', 'defeat', false], ['atreides', 'capital', false]]) {
    const u = game(4)
    u.api.s.persistentData.putString('dune_campaign', JSON.stringify({ v: 1, state: 'over', house, end }))
    assert(vm.runInContext('cmpGet', u.api.ctx)(u.api.s), 'the campaign of the test is not read')
    u.open()
    same([u.c().linked, u.c().pool], [linked, linked ? 12 : 10], 'veterans: ' + house + ' ' + end)
  }

  // the whole theatre: read, fight with the real siege, choose, be paid once
  t = game(5)
  p = t.open()
  t.cmd(p, 'berth troops'); t.cmd(p, 'sail giedi')
  t.cmd(p, 'land')
  assert(t.heard(p, 'no.planet'), 'landed from another world')
  t.cmd(p, 'withdraw')
  t.to(p, 'giedi', 'troops troops troops supplies envoys healers')
  assert.strictEqual(t.c().state, 'read')
  t.put(c => { c.worlds.giedi.burner = false })
  assert(t.g.cruHolds(t.api.s, p), 'the theatre is not held')
  p.go('kaitain', 1000, 1000)
  assert(!t.g.cruHolds(t.api.s, p), 'another world is held too')
  t.cmd(p, 'fight')
  assert(t.heard(p, 'no.far'), 'a second theatre')
  p.go('giedi', 1000, 1000)
  // reading: five seconds on each spot
  for (let i = 0; i < 3; i++) {
    const at = t.g.cruSpot(t.c(), i)
    p.go('giedi', at.x, at.z)
    t.wait(3)
    assert.strictEqual(Object.keys(t.c().read).length, i, 'read too fast')
    t.wait(4)
    assert.strictEqual(Object.keys(t.c().read).length, i + 1, 'not read')
  }
  p.go('giedi', 1000, 1000)
  t.cmd(p, 'fight')
  assert.strictEqual(t.c().state, 'fight')
  assert(t.sieges[p.uuid], 'no siege')
  t.cmd(p, 'spare')
  assert(t.heard(p, 'no.now'))
  t.wait(8)
  assert(t.foes().length > 0, 'no garrison came')
  t.win()
  assert.strictEqual(t.c().state, 'choose', 'the siege won is not counted')
  p.go('giedi', 1500, 1000)
  t.cmd(p, 'subdue')
  assert(t.heard(p, 'no.far'), 'judged from afar')
  p.go('giedi', 1000, 1000)
  t.cmd(p, 'subdue')
  same([t.c().state, t.c().worlds.giedi.state, p.items['dune:solari']], ['berth', 'subdued', 160])
  assert(!t.g.cruHolds(t.api.s, p))
  t.clean()

  // the same world again, after a reset: no second pay
  t.cmd(p, 'reset')
  p.go('arrakis', 0, 0)
  t.cmd(p, 'start')
  t.to(p, 'giedi', 'troops troops')
  t.put(c => { c.worlds.giedi.burner = false })
  t.cmd(p, 'fight'); t.win()
  t.cmd(p, 'subdue')
  assert.strictEqual(p.items['dune:solari'], 160, 'a world paid twice')
  assert(t.heard(p, 'unpaid'))
  t.clean()

  // the meeting: stand there for a minute
  t = game(6)
  p = t.open()
  t.to(p, 'giedi', 'troops troops supplies supplies envoys envoys')
  t.put(c => { c.worlds.giedi.temper = 'weary' })
  t.cmd(p, 'negotiate')
  p.go('giedi', 1030, 1000)
  t.wait(70)
  same([t.c().state, t.c().talk], ['talk', 0], 'talked without an envoy there')
  p.go('giedi', 1000, 1000)
  t.wait(62)
  assert.strictEqual(t.c().state, 'choose', 'the world did not yield')
  t.cmd(p, 'subdue')
  assert(t.heard(p, 'no.now'), 'a world that yielded is crushed')
  t.cmd(p, 'garrison')
  same([t.c().worlds.giedi.state, p.items['dune:solari']], ['held', 100])
  t.clean()

  // the one who began leaves the game: an ally on the spot goes on, with the same soldiers; nobody left, it ends
  for (const stays of [true, false]) {
    const u = game(8), first = u.open(), ally = u.join('Bo', 'fremen')
    u.to(first, 'giedi', 'troops troops')
    u.put(c => { c.worlds.giedi.burner = false })
    ally.go('giedi', stays ? 1003 : 1500, 1000)
    u.cmd(first, 'fight')
    u.wait(8)
    const men = u.foes().length
    assert(men > 0, 'no garrison came')
    ally.told = []
    u.w.players.splice(u.w.players.indexOf(first), 1)
    u.wait(3)
    if (!stays) {
      same([Object.keys(u.sieges).length, u.c().state], [0, 'read'], 'a siege nobody holds goes on')
      continue
    }
    same([Object.keys(u.sieges), u.c().by, u.c().state, u.foes().length], [[ally.uuid], ally.uuid, 'fight', men], 'the ally did not take over')
    assert.strictEqual(ally.told.filter(k => k == 'act.heir').length, 1, 'the ally is not told once')
    assert(u.cmds.indexOf('bossbar remove dune:act_' + first.uuid) >= 0, 'the old bar stays')
    u.win()
    assert.strictEqual(u.c().state, 'choose', 'the victory of the ally is not counted')
    u.clean()
  }

  // the stone burner blinds those who did not read the arsenal; leaving a fight is no defeat on top
  t = game(7)
  p = t.open()
  const mate = t.join('Bo', 'fremen')
  t.to(p, 'kaitain', 'troops troops troops troops')
  mate.go('kaitain', 1003, 1000)
  t.put(c => { c.worlds.kaitain.burner = true })
  t.cmd(p, 'fight')
  same([t.c().blinded, t.c().pool], [2, 8])
  assert(['Boss', 'Bo'].every(n => t.cmds.some(c => c.indexOf('effect give ' + n + ' minecraft:blindness') == 0)), 'nobody blinded')
  t.wait(8)
  t.cmd(p, 'withdraw')
  same([t.c().state, t.c().done, t.c().dead, t.c().log.length, t.foes().length], ['berth', 1, 1, 1, 0])
  assert(!t.sieges[p.uuid], 'the siege stays')
  assert(!t.heard(p, 'lost'), 'withdrawing is also told as a defeat')
  t.clean()

  // abandoned: the legions die; broken off by a restart: the gate again, nothing lost
  t = game(8)
  p = t.open()
  t.to(p, 'salusa', 'troops troops troops')
  t.put(c => { c.worlds.salusa.burner = false })
  t.cmd(p, 'fight')
  delete t.sieges[p.uuid]
  t.wait(2)
  same([t.c().state, t.c().pool, t.heard(p, 'retry')], ['read', 10, true], 'a fight lost to a restart')
  t.cmd(p, 'fight')
  p.go('salusa', 1300, 1000)
  t.wait(15)
  same([t.c().state, t.c().done, t.c().dead, t.c().pool], ['berth', 1, 3, 9])
  t.clean()

  // the reset in the middle of a fight leaves nothing behind
  t = game(9)
  p = t.open()
  t.to(p, 'giedi', 'troops')
  t.cmd(p, 'fight'); t.wait(8)
  t.cmd(p, 'reset')
  same([t.c(), t.foes().length, Object.keys(t.sieges).length], [null, 0, 0])
  t.clean()

  // the daily siege of dune_jihad.js leaves the theatre alone, and comes back elsewhere
  t = game(10)
  p = t.open()
  t.to(p, 'giedi', 'troops envoys')
  const war = vm.runInContext('warNew()', t.api.ctx)
  war.day = 3
  t.api.s.persistentData.putString('war', JSON.stringify(war))
  t.g.jihadStart(t.api.s, 3, 'fremen')
  // the offer is a tellraw row
  const offers = () => (t.w.rows || []).filter(r => r && r.translate == 'dune.jihad.offer').length
  t.wait(90)
  assert.strictEqual(offers(), 0, 'offered a second war in the theatre')
  p.go('kaitain', 1000, 1000)
  t.wait(90)
  assert.strictEqual(offers(), 1, 'the daily siege is gone everywhere')
}

// one theatre: nothing of this lot loads chunks
// The Jihad spares Caladan and fights the warriors of Enfeil in its place
function jihad() {
  let t = game(9), p = t.join('Ann', 'fremen')
  t.api.s.persistentData.putString('war', JSON.stringify(Object.assign(vm.runInContext('warNew()', t.api.ctx), { day: 3 })))
  t.g.jihadStart(t.api.s, 3, 'fremen')
  p.go('caladan', 1000, 1000)
  p.told = []
  t.g.jihadFight(t.api.s, p)
  same([p.told.indexOf('jihad.where') >= 0, !!t.sieges[p.uuid]], [true, false], 'Caladan is still a theatre of the Jihad')
  t.wait(100)
  assert(p.told.indexOf('jihad.offer') < 0 && !p.persistentData.getInt('jihad_offer'), 'a march offered on Caladan')

  // a fight begun on Caladan before the change goes on to its end and is paid
  const siege = vm.runInContext('actSiege', t.api.ctx), won = vm.runInContext('jihadWon', t.api.ctx)
  assert(siege(t.api.s, p, 'jihad_harkonnen', 1000, 64, 1000, (s, q) => won(s, q, true)))
  t.wait(120, () => { t.foes().forEach(en => kill(t.w, t.api, en)); return !!t.sieges[p.uuid] })
  same([!!t.sieges[p.uuid], p.items['dune:solari'], t.g.jihadGet(t.api.s).won], [false, 80, 1], 'a fight under way on Caladan is stuck')

  // soldiers asleep in an unloaded chunk: not beaten, taken back when they return, given up after a while, thrown out once it is over
  t = game(9); p = t.join('Ann', 'atreides')
  const sleep = () => { const men = t.foes(); t.w.entities = t.w.entities.filter(en => men.indexOf(en) < 0); men.forEach(en => { en.alive = false }); return men }
  // the game loads another object for the same soldier
  const wake = men => men.map(en => { const back = Object.assign(Object.create(Object.getPrototypeOf(en)), en); t.api.join(back); return back })
  assert(vm.runInContext('actSiege', t.api.ctx)(t.api.s, p, 'jihad_harkonnen', 0, 64, 0, () => {}))
  t.wait(60, () => t.foes().length == 0)
  const stray = t.api.ctx.acts.actStray, first = sleep(), held = t.sieges[p.uuid]
  assert(first.length > 0, 'no wave')
  t.wait(2)
  assert.strictEqual(held.foes.length, first.length, 'a sleeping wave is beaten')
  const back = wake(first)
  t.wait(2)
  assert(held.foes.length == back.length && back.every(en => held.foes.indexOf(en) >= 0 && en.alive && !stray(en)), 'the wave which returned is not taken back')
  sleep()
  t.wait(8)
  assert(held.foes.every(en => en.alive), 'a wave which never comes back blocks the siege')
  t.wait(60, () => t.foes().length == 0)
  const last = sleep()
  p.go('arrakis', 9000, 0)
  t.wait(30)
  assert(!t.sieges[p.uuid], 'the siege of nobody goes on')
  assert(wake(last).every(en => stray(en)), 'a sleeper of an ended siege stays')
  t.clean()

  // Enfeil: the warriors of the world, its officer in the last wave
  t = game(9); p = t.join('Ann', 'atreides')
  t.api.s.persistentData.putString('war', JSON.stringify(Object.assign(vm.runInContext('warNew()', t.api.ctx), { day: 3 })))
  t.g.jihadStart(t.api.s, 3, 'atreides')
  p.go('enfeil', 1000, 1000)
  // not while in the war party of the story on the same world
  vm.runInContext(`var enfRun = { members: { '${p.uuid}': 1 } }`, t.api.ctx)
  t.g.jihadFight(t.api.s, p)
  assert(!t.sieges[p.uuid], 'two wars on Enfeil at once')
  vm.runInContext('enfRun = null', t.api.ctx)
  t.g.jihadFight(t.api.s, p)
  assert(t.sieges[p.uuid], 'no march on Enfeil')
  const came = []
  t.wait(120, () => { t.foes().forEach(en => { came.push(en); kill(t.w, t.api, en) }); return !!t.sieges[p.uuid] })
  same([came.length, came.every(en => en.tags.contains('synoche')), t.cmds.filter(c => c.indexOf('entity.dune.synoche_officer') >= 0).length], [11, true, 1], 'not the warriors of Enfeil')
  assert(t.cmds.some(c => c.indexOf('dune:synoche/archer') >= 0) && t.cmds.some(c => c.indexOf('dune:synoche/sword') >= 0), 'a soldier without relief')
  same([p.items['dune:solari'], t.g.jihadGet(t.api.s).won], [80, 1])
  t.wait(8)
  assert(p.persistentData.getInt('jihad_day') && p.told.indexOf('jihad.cut') < 0, 'a fight to its end is given back')
  t.clean()

  // a restart in the middle of the fight: the day is given back, once, and said
  t = game(9); p = t.join('Ann', 'atreides')
  t.api.s.persistentData.putString('war', JSON.stringify(Object.assign(vm.runInContext('warNew()', t.api.ctx), { day: 3 })))
  t.g.jihadStart(t.api.s, 3, 'atreides')
  p.go('enfeil', 1000, 1000)
  t.g.jihadFight(t.api.s, p)
  t.wait(8)
  assert(t.sieges[p.uuid] && p.persistentData.getInt('jihad_day') && p.told.indexOf('jihad.cut') < 0, 'a living fight is given back')
  delete t.sieges[p.uuid]
  p.persistentData.putString('jihad_fight', 'act_s0') // the mark of the session before
  t.wait(12)
  same([p.persistentData.getInt('jihad_day') == 3, p.told.filter(k => k == 'jihad.cut').length], [false, 1], 'the fight cut by a restart is lost')
}

function files() {
  const src = read('dune_crusade.js') + read('dune_crusade_engine.js')
  assert(!/forceload|forceLoad|addRegionTicket/.test(src), 'a theatre force loaded')
  const names = fs.readFileSync(require('path').join(__dirname, '../pack/kubejs/assets/dune_voyages/lang/en_us.json'), 'utf8')
  Object.keys(WORLDS).forEach(k => assert(k == 'enfeil' || names.indexOf('dune.voyage.dest.' + k) >= 0, 'no name for ' + k))
}

const all = () => { rules(); play(); jihad(); files() }
all()

const DEFECTS = [
  ['the siege dies with the one who began', 'dune_acts.js', 'return heir ? actSiegeHand(s, id, heir, near) : actSiegeEnd', 'return actSiegeEnd'],
  ['the campaign loses the siege of the ally', 'dune_crusade.js', '  c.by = to', '  c.by = from'],
  ['a sleeping wave is beaten', 'dune_acts.js', 'en.isAlive() || (en.getHealth() > 0 && g.gone < 5))', 'en.isAlive())'],
  ['a wave which never comes back blocks', 'dune_acts.js', 'en.getHealth() > 0 && g.gone < 5)', 'en.getHealth() > 0)'],
  ['a sleeper of an ended siege stays', 'dune_acts.js', ' || !actHeld(en))', ')'],
  ['open by default', 'dune_crusade.js', "getBoolean('dune_crus_on') == true", "getBoolean('dune_crus_on') != true || true"],
  ['anybody opens', 'dune_crusade.js', 'C.literal(name).requires(op)', 'C.literal(name)'],
  ['no triumph needed', 'dune_crusade.js', 'if (!cruTriumph(s, house))', 'if (false)'],
  ['a lost campaign links', 'dune_crusade.js', "&& c.end != 'defeat'", ''],
  ['never linked', 'dune_crusade.js', 'if (typeof cmpGet != \'function\') return false', 'return false'],
  ['endless berths', 'dune_crusade_engine.js', 'if (cruLoaded(c) >= cruBerths(c, n)) return \'full\'', ''],
  ['talk goes on when gone', 'dune_crusade_engine.js', 'if (!inside) { c.talk = 0; return \'\' }', 'if (!inside) return \'\''],
  ['refusal is free', 'dune_crusade_engine.js', 'c.load.envoys = 0\n  c.refused = true', 'c.refused = false'],
  ['crush after accord', 'dune_crusade_engine.js', "(k != 'subdue' || !c.accord)", 'true'],
  ['burner despite reading', 'dune_crusade_engine.js', 'w.burner && !c.read.arsenal }', 'w.burner }'],
  ['no losses', 'dune_crusade_engine.js', 'fallen = Math.max(0, fallen - c.load.healers)', 'fallen = 0'],
  ['paid twice', 'dune_crusade_engine.js', 'pay = c.paid[key] ? 0 : CRU_PAY[how]', 'pay = CRU_PAY[how]'],
  ['memory lost', 'dune_crusade.js', "frontKeep(s, 'dune_crus_worlds', memory)", ''],
  ['rises for ever', 'dune_crusade_engine.js', '|| o.risen) return', ') return'],
  ['no fifth stop', 'dune_crusade_engine.js', 'c.done >= CRU_CAMPAIGNS ||', ''],
  ['reading at once', 'dune_crusade.js', 'const CRU_LOOK = 5 ', 'const CRU_LOOK = 1 '],
  ['judged from afar', 'dune_crusade.js', "if (!cruThere(c, p, 48)) return cruNo(p, 'far'", "if (false) return cruNo(p, 'far'"],
  ['fight from another world', 'dune_crusade.js', "=> !!c.at && dvKeyOfDim(p.level.dimension) == c.world && ", "=> !!c.at && "],
  ['restart is a defeat', 'dune_crusade.js', "c.state = 'read'; cruPut(s, c); cruTell(s, c, TR('crus.retry')", "cruPut(s, c); cruTell(s, c, TR('crus.retry')"],
  ['withdraw counts twice', 'dune_crusade.js', "{ c.state = 'read'; cruPut(s, c); actSiegeEnd", '{ actSiegeEnd'],
  ['reset leaves the siege', 'dune_crusade.js', "frontKeep(s, 'dune_crus', {}); actSiegeEnd(s, c.by, 'away')", "frontKeep(s, 'dune_crus', {})"],
  ['two wars in the theatre', 'dune_jihad.js', "cruHolds(s, p)) return", 'false) return'],
  ['held everywhere', 'dune_crusade.js', "cruMember(p) && dvKeyOfDim(p.level.dimension) == c.world\n}", 'cruMember(p)\n}'],
  ['Caladan not spared', 'dune_jihad.js', "'dune:enfeil': 'synoche', ", "'dune:enfeil': 'synoche', 'dune:caladan': 'harkonnen', "],
  ['two wars on Enfeil', 'dune_jihad.js', "enfRun && enfRun.members[dvId(p)]", 'false'],
  ['fight lost by a restart', 'dune_jihad.js', "  s.players.forEach(p => jihadCut(s, p))\n", ''],
  ['every fight given back', 'dune_jihad.js', "session == ACT_SESSION || ", ''],
  ['no soldiers of Enfeil', 'dune_acts.js', "l[0] == 'synoche' ? jihadSynoche", "l[0] == 'none' ? jihadSynoche"],
  ['no officer of Enfeil', 'dune_acts.js', "chief == 'synoche' ? jihadSynoche", "chief == 'none' ? jihadSynoche"],
]
const realRead = fs.readFileSync
let missed = 0
DEFECTS.forEach(d => {
  const name = d[0], file = d[1], from = d[2], to = d[3]
  const src = read(file).replace(/\r/g, '')
  assert(src.indexOf(from) >= 0, `defect "${name}": the line has changed in ${file}`)
  fs.readFileSync = (p, ...a) => String(p).replace(/\\/g, '/').endsWith('/' + file) ? src.replace(from, () => to) : realRead(p, ...a)
  let caught = ''
  try { all() } catch (e) { caught = String(e.message || e).split('\n')[0].slice(0, 120) }
  fs.readFileSync = realRead
  if (process.argv[2] == '-v' || !caught) console.log(`  defect "${name}": ${caught || 'NOT SEEN'}`)
  if (!caught) missed++
})
assert.strictEqual(missed, 0, missed + ' defects not seen')
console.log(`crusade ok, ${DEFECTS.length} defects put back and all seen`)
