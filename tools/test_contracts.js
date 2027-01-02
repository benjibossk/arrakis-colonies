// Trade contracts: every rule (success, failure, given up, disconnection, restart), the whole catalogue against
// the shops of the pack, the income bound with the trade counter, and the game file driven with a false server.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const root = path.join(__dirname, '../server/kubejs'), dir = path.join(root, 'server_scripts')
const read = f => fs.readFileSync(path.join(dir, f), 'utf8')
const NAMES = 'CT,CT_RULES,CT_CLIENTS,CT_TO,CT_JOBS,ctJob,ctLots,ctGoods,ctMoney,ctLoadWorld,ctNew,ctRepair,ctDay,ctEligible,ctBoard,ctAcceptNo,ctAccept,ctLoadNo,ctLoad,ctHurt,ctKill,ctDeath,ctLate,ctAbandon,ctLaunderNo,ctLaunder,ctDeliverNo,ctDeliver,ctDock'
// a fresh script context: what a restart of the server leaves of the rules
const engine = () => { const c = vm.createContext({}); vm.runInContext(read('dune_contracts_engine.js') + ';this.api={' + NAMES + '}', c); return c.api }
const E = engine()
let failed = 0
const test = (name, fn) => { try { fn() } catch (err) { failed++; console.log('FAIL ' + name + ': ' + err.message) } }
const same = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m)
const restart = o => engine().ctRepair(JSON.parse(JSON.stringify(o)))   // saved data, read again by new scripts

// ---------- the rules ----------
const DAY = 10
const elsewhere = (A, j) => ['arrakis', 'caladan', 'giedi', 'kaitain', 'salusa', 'wallach'].filter(w => A.ctLoadWorld(j, w))[0]
const loadCtx = (A, j) => ({ world: elsewhere(A, j), have: A.ctGoods(j), crafted: A.ctGoods(j), armed: false, warDay: 3 })
const goodCtx = (A, o, extra) => Object.assign({ here: [A.ctLots(A.ctJob(o.job.id))[o.job.lots[0]].to], warDay: 3, armed: false, colours: false, bribe: false }, extra)
const house = j => j.rule == 'colours' ? 'x_house' : ''
function loaded(A, id) {
  const o = A.ctNew(), j = A.ctJob(id)
  A.ctAccept(o, id, DAY, {})
  assert.strictEqual(A.ctLoadNo(o, loadCtx(A, j)), null, id + ' cannot be loaded')
  same(A.ctLoad(o, loadCtx(A, j)), A.ctGoods(j))
  if (j.rule == 'launder') { assert.strictEqual(A.ctLaunderNo(o, { here: ['arrakis_port'], have: A.CT.fee }), null); A.ctLaunder(o) }
  return o
}
function finish(A, o, extra) {
  const j = A.ctJob(o.job.id)
  for (let i = 0; i < 4 && o.job; i++) {
    const ctx = goodCtx(A, o, extra)
    assert.strictEqual(A.ctDeliverNo(o, ctx), null, j.id)
    var out = A.ctDeliver(o, ctx, DAY, true, house(j))
  }
  assert.ok(out.done && !o.job, j.id + ' not finished')
  return out
}
// how each rule is broken: returns what the game would say
const BREAK = {
  fragile: (A, o) => { assert.strictEqual(A.ctHurt(o, 100), 'crack'); assert.strictEqual(A.ctHurt(o, 110), null, 'one blow counts once'); assert.strictEqual(A.ctHurt(o, 200), 'crack'); return A.ctHurt(o, 300) },
  customs: (A, o) => A.ctDeliverNo(o, goodCtx(A, o, { armed: true })),
  blood: (A, o) => A.ctKill(o),
  deadline: (A, o) => { assert.strictEqual(A.ctLate(o, 4), null, 'the next war day is still in time'); return A.ctLate(o, 5) },
  colours: (A, o) => A.ctDeliverNo(o, goodCtx(A, o, { colours: true })),
  handmade: (A) => { const o = A.ctNew(), id = 'juice'; A.ctAccept(o, id, DAY, { 'dune:sapho': 7 }); const ctx = loadCtx(A, A.ctJob(id)); ctx.crafted = { 'dune:sapho': 9 }; return A.ctLoadNo(o, ctx) },
  rivals: (A, o) => A.ctDeliverNo(o, goodCtx(A, o, { here: ['arrakis_port'] })),
  split: (A, o) => { A.ctDeliver(o, goodCtx(A, o), DAY, true, ''); const ctx = goodCtx(A, o, { here: [A.ctLots(A.ctJob(o.job.id))[0].to] }); return A.ctDeliverNo(o, ctx) },
  launder: (A) => { const o = A.ctNew(), j = A.ctJob('ivory'); A.ctAccept(o, j.id, DAY, {}); A.ctLoad(o, loadCtx(A, j)); return A.ctDeliverNo(o, goodCtx(A, o)) }
}
const SAYS = { fragile: 'broken', customs: 'armed', blood: 'blood', deadline: 'late', colours: 'colours', handmade: 'handmade', rivals: 'place', split: 'place', launder: 'dirty' }
assert.deepStrictEqual(Object.keys(BREAK).sort().join(), E.CT_RULES.slice().sort().join())
E.CT_RULES.forEach(rule => {
  const id = E.CT_JOBS.filter(j => j.rule == rule)[0].id
  test(rule + ': success', () => {
    const o = loaded(E, id), j = E.ctJob(id), out = finish(E, o)
    assert.ok(out.pay > 0 || out.frag || Object.keys(out.rep).length, 'no reward')
    assert.strictEqual(o.total, 1); same(o.owed, {})
    assert.strictEqual(o.debt, out.pay); assert.strictEqual(o.paid, out.pay)
    assert.strictEqual(E.ctDeliverNo(o, {}), 'none', 'paid twice')
    assert.strictEqual(E.ctAcceptNo(o, id, DAY, [id]), o.paid + E.ctMoney(j) > E.CT.cap ? 'cap' : null)
    assert.ok(o.done.indexOf(id) >= 0)
  })
  test(rule + ': failure', () => {
    assert.strictEqual(BREAK[rule](E, rule == 'handmade' || rule == 'launder' ? null : loaded(E, id)), SAYS[rule])
  })
  test(rule + ': given up', () => {
    const o = loaded(E, id), load = JSON.parse(JSON.stringify(o.job.load))
    assert.strictEqual(E.ctAbandon(o), true); same(o.owed, load); assert.strictEqual(o.paid, 0)
    assert.strictEqual(E.ctAbandon(o), false, 'returned twice'); same(o.owed, load)
    assert.ok(!E.ctEligible(o, E.ctJob(id), DAY, { foes: ['atreides', 'harkonnen', 'corrino', 'fremen'], plans: ['manta', 'interface', 'quickfiring'], missing: true }), 'offered again the same day')
  })
  test(rule + ': disconnection and restart', () => {
    let o = loaded(E, id)
    if (rule == 'fragile') E.ctHurt(o, 100)
    if (rule == 'split') E.ctDeliver(o, goodCtx(E, o), DAY, true, '')
    const before = JSON.stringify(o), after = restart(o), A = engine()
    assert.strictEqual(JSON.stringify(after), before)
    // a new cycle counts the days of the war from 0: the deadline does not become endless
    if (rule == 'deadline') {
      const late = engine(), again = restart(o)
      assert.strictEqual(late.ctLate(again, 0), null); assert.strictEqual(late.ctLate(again, 1), null); assert.strictEqual(late.ctLate(again, 2), 'late')
    }
    // days away: only the deadline runs
    assert.strictEqual(A.ctLate(after, 30) !== null, rule == 'deadline')
    if (rule != 'deadline') finish(A, after)
  })
})
test('death loses a loaded contract and half of the load, never an unloaded one', () => {
  E.CT_JOBS.forEach(j => {
    const o = loaded(E, j.id), load = o.job.load
    assert.strictEqual(E.ctDeath(o), 'dead')
    Object.keys(load).forEach(id => assert.strictEqual(o.owed[id] || 0, Math.floor(load[id] / 2)))
    const p = E.ctNew(); E.ctAccept(p, j.id, DAY, {}); assert.strictEqual(E.ctDeath(p), null); assert.ok(p.job)
  })
})
test('a blow or a kill only counts for its own rule', () => {
  E.CT_JOBS.forEach(j => {
    const o = loaded(E, j.id)
    if (j.rule != 'fragile') assert.strictEqual(E.ctHurt(o, 500), null)
    if (j.rule != 'blood') assert.strictEqual(E.ctKill(o), null)
    if (j.rule != 'deadline') assert.strictEqual(E.ctLate(o, 99), null)
    assert.ok(o.job)
  })
})
test('customs: a bribe passes and costs 30%', () => {
  const o = loaded(E, 'sapho'), out = finish(E, o, { armed: true, bribe: true })
  assert.strictEqual(out.pay, 70)
})
test('rivals: one load, the other client remembers', () => {
  E.CT_JOBS.filter(j => j.rule == 'rivals').forEach(j => [0, 1].forEach(i => {
    const o = loaded(E, j.id), out = finish(E, o, { here: [j.buyers[i].to] })
    assert.ok(out.rep[E.CT_CLIENTS[j.buyers[1 - i].client]] < 0)
    assert.strictEqual(out.pay > 0, !!j.buyers[i].pay && !j.buyers[i].frag)
  }))
})
test('a plan fragment, or solari when the team knows them all, one fragment every three days', () => {
  const o = loaded(E, 'gears'), out = E.ctDeliver(o, goodCtx(E, o), DAY, true, '')
  assert.ok(out.frag && !out.pay && !o.debt)
  const q = loaded(E, 'gears'), paid = E.ctDeliver(q, goodCtx(E, q), DAY, false, '')
  assert.ok(!paid.frag && paid.pay == 120)
  const ctx = { foes: [], plans: [], missing: true }
  for (let d = DAY; d < DAY + E.CT.fragDays; d++) assert.ok(!E.ctEligible(o, E.ctJob('snoopers'), d, ctx))
  assert.ok(E.ctEligible(o, E.ctJob('snoopers'), DAY + E.CT.fragDays, ctx))
})
test('a job removed by an update gives its load back; broken data starts empty', () => {
  const o = E.ctRepair({ job: { id: 'gone', load: { 'dune:sapho': 4 } } })
  assert.ok(!o.job); same(o.owed, { 'dune:sapho': 4 })
  same(E.ctRepair(null), E.ctNew()); same(E.ctRepair('x'), E.ctNew())
})

// ---------- the catalogue ----------
const startup = fs.readdirSync(path.join(root, 'startup_scripts')).map(f => fs.readFileSync(path.join(root, 'startup_scripts', f), 'utf8')).join('\n')
const PLANS = (() => { const c = vm.createContext({}); vm.runInContext(read('dune_plans_engine.js') + ';this.api=PLANS', c); return c.api })()
test('every job is complete: nine rules, known goods, plans, clients and places', () => {
  assert.strictEqual(E.CT_RULES.length, 9)
  const ids = E.CT_JOBS.map(j => j.id)
  assert.strictEqual(new Set(ids).size, ids.length, 'same id twice')
  E.CT_JOBS.forEach(j => {
    assert.ok(E.CT_RULES.indexOf(j.rule) >= 0, j.id)
    Object.keys(E.ctGoods(j)).forEach(id => {
      const [mod, name] = id.split(':')
      if (name.indexOf('schematic_') == 0) assert.ok(PLANS[name.slice(10)], j.id + ': no plan ' + name)
      else if (mod == 'dune') assert.ok(startup.indexOf(id) >= 0 || (name.indexOf('etendard_') == 0 && startup.indexOf("'dune:etendard_'") >= 0), j.id + ': no item ' + id)
      else assert.ok(['minecraft', 'dunemm', 'create'].indexOf(mod) >= 0, id)
    })
    E.ctLots(j).forEach(l => {
      const to = E.CT_TO[l.to]
      assert.ok(to, j.id + ': ' + l.to)
      if (to.tag) assert.ok(fs.existsSync(path.join(root, 'data/dune/tags/worldgen/structure', to.tag + '.json')), to.tag)
    })
    assert.ok(elsewhere(E, j), j.id + ' has no world to load on')
    ;(j.rule == 'rivals' ? j.buyers : [j]).forEach(d => {
      assert.ok(d.client in E.CT_CLIENTS, j.id + ': ' + d.client)
      assert.ok(d.pay || d.rep, j.id + ': no reward'); assert.ok((d.pay || 0) <= E.CT.cap, j.id)
      if (d.frag) assert.ok(d.pay, j.id + ': no solari once every plan is known')
      if (d.rep && !d.pay) assert.ok(E.CT_CLIENTS[d.client], j.id + ': standing with nobody')
    })
  })
  E.CT_RULES.forEach(r => assert.ok(E.CT_JOBS.filter(j => j.rule == r).length >= 3, r))
})
test('a board of four rules every day, all of them open to a player alone', () => {
  const WAR = (() => { const c = vm.createContext({}); vm.runInContext(read('dune_war_engine.js') + ';this.api={WAR_HOUSES,warFoes}', c); return c.api })()
  const seen = {}
  ;['', 'atreides', 'harkonnen', 'corrino', 'fremen', 'smugglers', 'bene_gesserit'].forEach(h => {
    const foes = WAR.WAR_HOUSES[h] ? (WAR.WAR_HOUSES[h].foes || []) : []
    for (let d = 0; d < 60; d++) {
      const board = E.ctBoard(E.ctNew(), 'uuid-' + h, d, { foes: foes, plans: [], missing: true })
      assert.strictEqual(board.length, E.CT.board)
      assert.strictEqual(new Set(board.map(id => E.ctJob(id).rule)).size, board.length, 'same rule twice')
      board.forEach(id => { seen[id] = 1; assert.ok(!Object.keys(E.ctGoods(E.ctJob(id))).some(g => g.indexOf('schematic') >= 0), 'unknown plan offered') })
      same(board, E.ctBoard(E.ctNew(), 'uuid-' + h, d, { foes: foes, plans: [], missing: true }))
    }
  })
  const later = E.ctBoard(E.ctNew(), 'u', 1, { foes: [], plans: [], missing: false })
  assert.ok(later.every(id => E.ctJob(id).rule != 'colours'), 'an enemy buyer without any enemy')
  E.CT_JOBS.filter(j => !Object.keys(E.ctGoods(j)).some(g => g.indexOf('schematic') >= 0)).forEach(j => assert.ok(seen[j.id], j.id + ' never offered'))
})

// ---------- no loop: what can be bought with solari is never sold back to a client for more ----------
test('no contract pays for goods that a shop sells for less', () => {
  const cheapest = {}
  const offer = (id, solari) => { if (!cheapest[id] || solari < cheapest[id]) cheapest[id] = solari }
  const war = read('dune_war_engine.js'), spice = Math.min.apply(null, [...war.matchAll(/sell: \d+, buy: (\d+)/g)].map(m => Number(m[1]))) / 4
  assert.ok(spice > 0)
  offer('dunemm:spice', spice)
  // the caravans: priced in spice, at the best discount a player can have (dune_houses.js housePrice)
  let n = 0
  for (const m of read('dune_factions.js').matchAll(/\bo\((\d+), '([\w:.]+)', (\d+)/g)) {
    if (m[2] == 'dune:solari') continue
    offer(m[2], Math.max(1, Math.round(Number(m[1]) * 0.75 * 0.9 * 0.9)) * spice / Number(m[3])); n++
  }
  assert.ok(n > 40, 'caravan offers not read: ' + n)
  // the shops that take solari
  const presets = path.join(root, 'data/dune_peuples/easy_npc/preset/humanoid')
  let direct = 0
  fs.readdirSync(presets).forEach(f => {
    const text = fs.readFileSync(path.join(presets, f), 'utf8').replace(/[\s"]/g, '')
    for (const m of text.matchAll(/buy:\{count:(\d+)b?,id:dune:solari\},[^{}]*?sell:\{count:(\d+)b?,id:([\w:.]+)/g)) { offer(m[3], Number(m[1]) / Number(m[2])); direct++ }
  })
  assert.ok(direct > 8, 'solari shops not read: ' + direct)
  offer('dunemm:spice_block', cheapest['dunemm:spice'] * 9)
  let bought = 0
  E.CT_JOBS.forEach(j => {
    const goods = E.ctGoods(j), ids = Object.keys(goods)
    if (!ids.every(id => cheapest[id])) return
    bought++
    const cost = ids.reduce((s, id) => s + goods[id] * cheapest[id], 0)
    assert.ok(E.ctMoney(j) <= 0.9 * cost, j.id + ' pays ' + E.ctMoney(j) + ' for goods sold ' + Math.round(cost))
  })
  console.log('contracts: ' + bought + ' of ' + E.CT_JOBS.length + ' can be filled from a shop, none at a profit')
  // and each job once a day, under one purse: a player who takes all he can never gets more than the cap
  const o = E.ctNew(); let got = 0
  E.CT_JOBS.forEach(j => {
    if (E.ctAcceptNo(o, j.id, DAY, [j.id])) return
    E.ctAccept(o, j.id, DAY, {}); E.ctLoad(o, loadCtx(E, j))
    if (j.rule == 'launder') E.ctLaunder(o)
    while (o.job) got += E.ctDeliver(o, goodCtx(E, o), DAY, false, '').pay
  })
  assert.ok(got <= E.CT.cap && got > 90, 'in one day: ' + got)
  assert.strictEqual(o.paid, got)
})

// ---------- with the trade counter ----------
test('trade and contracts together pay no more than the counter alone did', () => {
  const T = (() => { const c = vm.createContext({}); vm.runInContext(read('dune_trade_engine.js') + ';this.api={TRADE,tradeSell}', c); return c.api })()
  // a warehouse of crates, sold every `every` days down to cost, a full contract purse every day
  const run = (every, contracts) => {
    const book = {}, o = E.ctNew(); let total = 0
    for (let day = 0; day < 200; day++) {
      if (day % every == 0) Object.keys(T.TRADE).forEach(k => {
        for (let n = 0; n < 40; n++) {
          const trial = JSON.parse(JSON.stringify(book)), pay = T.tradeSell(trial, 'a', k, 1, day * 24000).solari
          if (pay <= T.TRADE[k].cost) break
          T.tradeSell(book, 'a', k, 1, day * 24000)
          total += pay - T.TRADE[k].cost - E.ctDock(o, pay - T.TRADE[k].cost)
        }
      })
      if (contracts) { total += E.CT.cap; o.debt = Math.min(o.debt + E.CT.cap, E.CT.cap * E.CT.debtDays) }
    }
    return total / 200
  }
  const worst = [1, 2, 3, 5, 10, 20].map(n => ({ n: n, alone: run(n, false), both: run(n, true) }))
  const top = Math.max.apply(null, worst.map(w => w.alone))
  worst.forEach(w => assert.ok(w.both <= Math.max(top, E.CT.cap) + 8, 'sold every ' + w.n + ' days: ' + w.both + ' against ' + top))
  console.log('contracts with trade: at most ' + Math.round(Math.max.apply(null, worst.map(w => w.both))) + ' solari a day, counter alone ' + Math.round(top))
})

// ---------- the game file, with a false server ----------
function world() {
  const events = {}, on = group => new Proxy({}, { get: (t, name) => (a) => { events[group + '.' + name] = a } })
  const tags = [], said = [], c = vm.createContext({ ...require('./fake_ledger.js'), console: console, JSON: JSON, Math: Math })
  const player = {
    username: 'Test', uuid: 'u1', x: 0, y: 70, z: 0, bag: {}, worn: {}, saved: {}, crafted: {}, house: '', rep: {}, frags: 0, alive: true,
    port: null, level: null, server: null,
    tell: m => said.push(String(m.key || m)), give: s => { player.bag[s.id] = (player.bag[s.id] || 0) + s.count },
    isPlayer: () => true, isAlive: () => player.alive, isLiving: () => true,
    persistentData: { getString: k => player.saved[k] || '', putString: (k, v) => { player.saved[k] = v }, getBoolean: k => !!player.saved[k], putBoolean: (k, v) => { player.saved[k] = v } },
    stats: { getItemsCrafted: i => player.crafted[i] || 0 },
    getInventory: () => {
      const list = Object.keys(player.bag).filter(id => player.bag[id] > 0).map(id => ({ isEmpty: () => false, id: id }))
      return { getContainerSize: () => 41, getItem: i => i >= 36 && player.worn[i] ? { isEmpty: () => false, id: player.worn[i] } : list[i] || { isEmpty: () => true } }
    }
  }
  const clock = { time: 24000 * DAY }, war = { day: 3 }, queue = []
  const server = { tickCount: 0, overworld: () => clock, scheduleInTicks: (n, f) => queue.push(f), runCommandSilent: () => {} }
  player.server = server
  player.level = { dimension: 'dune:arrakis', structureManager: () => ({ 'getStructureWithPieceAt(net.minecraft.core.BlockPos,net.minecraft.tags.TagKey)': (at, key) => ({ isValid: () => tags.indexOf(key) >= 0 }) }) }
  const builder = () => { const b = { then: () => b, executes: () => b, requires: () => b }; return b }
  Object.assign(c, {
    ServerEvents: on('server'), EntityEvents: on('entity'), PlayerEvents: on('player'),
    TR: (key) => ({ key: key, color: () => ({ key: key }) }), TO: key => ({ translate: 'dune.' + key }),
    Item: { of: (id, n) => ({ id: id, count: n || 1, maxStackSize: 64, item: Object.assign(new String(id), { getDescriptionId: () => id }) }) },
    ArkPos: function () {}, ArkRegistries: { STRUCTURE: 0 }, ArkRL: { parse: s => s }, ArkTagKey: { create: (r, s) => s.slice(5) },
    TRADE_REACH: 8, DV_PLANETS: { arrakis: { dim: 'dune:arrakis' }, caladan: { dim: 'dune:caladan' }, giedi: { dim: 'dune:giedi_prime' }, kaitain: { dim: 'dune:kaitain' }, salusa: { dim: 'dune:salusa' }, wallach: { dim: 'dune:wallach' } },
    dvAtTerminal: () => player.port, dvCount: (p, id) => p.bag[id] || 0, dvTake: (p, id, n) => { assert.ok((p.bag[id] || 0) >= n, 'takes what is not there: ' + id); p.bag[id] -= n },
    dvButton: () => ({}), dvTellraw: (s, p, parts) => JSON.stringify(parts), routesOpen: () => true, routesPay: (p, n) => p.give({ id: 'dune:solari', count: n }),
    getFaction: () => player.house, addRep: (p, n, why, h) => { p.rep[h] = (p.rep[h] || 0) + n }, musicMoment: () => {},
    warGet: () => war, warFoes: () => ['atreides', 'harkonnen', 'corrino', 'fremen'], WAR_HOUSES: { atreides: {}, fremen: {} },
    plansLoad: () => ({}), planTeam: () => 't', planOpen: () => true, planMissing: () => ['x'], planGift: () => { player.frags++; return true }, PLANS: PLANS,
    playerNamed: () => player.online === false ? null : player
  })
  const load = () => vm.runInContext(read('dune_contracts_engine.js').replace(/^const /gm, 'var ') + read('dune_contracts.js').replace(/^const /gm, 'var '), c)
  load()
  const run = () => { while (queue.length) queue.shift()() }
  return { c, events, player, server, clock, war, tags, said, run, load }
}
// takes the goods, the port and the job of one run of the game file
function start(w, id) {
  const j = w.c.ctJob(id), p = w.player
  p.bag = Object.assign({}, w.c.ctGoods(j))
  w.c.ctTake(w.server, p, id, true)
  Object.keys(w.c.ctGoods(j)).forEach(g => { p.crafted[g] = (p.crafted[g] || 0) + w.c.ctGoods(j)[g] })
  const at = elsewhere(E, j)
  p.port = at; p.level.dimension = w.c.DV_PLANETS[at].dim
  w.c.ctLoadIn(w.server, p); w.run()
  assert.strictEqual(w.c.ctRead(p).job.stage, 'loaded', id + ': ' + w.said.slice(-3))
}
function arrive(w, to) {
  const t = w.c.CT_TO[to]
  w.player.level.dimension = w.c.DV_PLANETS[t.world].dim
  w.player.port = t.port ? t.world : null
  w.tags.length = 0
  if (t.tag) w.tags.push(t.tag)
}
test('in the game: every job from the offer to the payment', () => {
  E.CT_JOBS.forEach(j => {
    const w = world(), p = w.player
    start(w, j.id)
    assert.ok(Object.keys(E.ctGoods(j)).every(g => !p.bag[g]), j.id + ': goods not taken')
    if (j.rule == 'launder') { arrive(w, 'arrakis_port'); p.bag['minecraft:paper'] = 8; p.bag['minecraft:ink_sac'] = 1; w.c.ctLaunderIn(w.server, p); assert.strictEqual(p.bag['minecraft:paper'], 0) }
    w.c.ctShow(w.server, p)
    E.ctLots(j).forEach((l, i) => { if (w.c.ctRead(p).job && (j.rule != 'rivals' || i == 0)) { arrive(w, l.to); w.c.ctDeliverIn(w.server, p, false) } })
    assert.ok(!w.c.ctRead(p).job, j.id + ': ' + w.said.slice(-3))
    assert.ok(p.bag['dune:solari'] > 0 || p.frags || Object.keys(p.rep).length, j.id + ': no reward')
  })
})
// the window of dune_ui drops a run of blanks between two texts: a title and its reward must not rely on one
test('in the game: a title, a place and a reward stay apart in the window', () => {
  let split = 0, lines = 0
  E.CT_JOBS.forEach(j => {
    const w = world(), sheets = []
    w.c.dvTellraw = (s, p, parts) => sheets.push(parts)
    w.c.ctHead(w.server, w.player, j)
    w.c.ctLines(w.server, w.player, j, E.ctLots(j).map((l, i) => i))
    sheets.forEach(all => all.filter(x => !(x && x.text === '')).forEach((x, i, parts) => {
      const reward = y => y && /ct_reward\.(solari|frag|rep)$/.test(y.translate)
      if (i == 0 || !reward(x) || reward(parts[i - 2])) return
      assert.strictEqual(parts[i - 1], ' - ', j.id + ': the reward is glued to what comes before it')
      if (j.rule == 'split') split++; else lines++
    }))
  })
  assert.ok(split > 0 && lines > 0)
})
test('in the game: a fall, a kill and a death break the contract and half comes back', () => {
  const hurt = w => w.events['entity.beforeHurt']({ entity: w.player, damage: 2, source: { actual: null, getType: () => 'fall' } })
  const w = world(); start(w, 'globes')
  w.events['entity.beforeHurt']({ entity: w.player, damage: 2, source: { actual: null, getType: () => 'starve' } })
  assert.strictEqual(w.c.ctRead(w.player).job.cracks, 0)
  for (let i = 1; i <= 3; i++) { w.server.tickCount = 100 * i; hurt(w) }
  w.run(); assert.strictEqual(w.player.bag['dune:glowglobe'], 3); assert.ok(!w.c.ctRead(w.player).job)
  const k = world(); start(k, 'water')
  k.events['entity.death']({ entity: { isPlayer: () => false, isLiving: () => true }, source: { player: k.player } })
  k.run(); assert.strictEqual(k.player.bag['dune:literjon'], 3); assert.ok(k.said.indexOf('ct_fail.blood') >= 0)
  const d = world(); start(d, 'traps')
  d.player.alive = false
  d.events['entity.death']({ entity: d.player, source: { player: null } })
  d.run(); assert.ok(!d.player.bag['dune:windtrap'], 'given to a dead player')
  d.player.alive = true
  d.events['player.respawned']({ server: d.server, player: d.player }); d.run()
  assert.strictEqual(d.player.bag['dune:windtrap'], 2)
})
test('in the game: a disconnection and a restart keep the contract; the deadline is seen at the login', () => {
  const w = world(); start(w, 'traps')
  w.war.day = 9
  w.load()   // the scripts read again: only the saved data of the player is left
  w.player.online = false
  w.events['player.loggedIn']({ server: w.server, player: w.player }); w.run()
  assert.ok(w.c.ctRead(w.player).job, 'judged while away')
  w.player.online = true
  w.events['player.loggedIn']({ server: w.server, player: w.player }); w.run()
  assert.ok(!w.c.ctRead(w.player).job); assert.strictEqual(w.player.bag['dune:windtrap'], 2)
})
test('in the game: customs, colours, and the levy of the counter', () => {
  const w = world(), p = w.player; start(w, 'sapho')
  arrive(w, 'salusa_town'); p.bag['dune:lame_contrebande'] = 1
  w.c.ctDeliverIn(w.server, p, false); assert.ok(w.c.ctRead(p).job)
  p.bag['dune:lame_contrebande'] = 0; p.worn[39] = 'dunemm:stillsuit_helmet'
  w.c.ctDeliverIn(w.server, p, false); assert.strictEqual(p.bag['dune:solari'], 100)
  assert.strictEqual(w.c.ctLevy(p, -40), 0)
  assert.strictEqual(w.c.ctLevy(p, 60), 60)
  assert.strictEqual(w.c.ctLevy(p, 60), 40)
  assert.strictEqual(w.c.ctLevy(p, 60), 0)
  const c = world(); c.player.house = 'fremen'; start(c, 'tents')
  arrive(c, 'caladan_town'); c.player.worn[38] = 'dune:fremen_chestplate'
  c.c.ctDeliverIn(c.server, c.player, false); assert.ok(c.c.ctRead(c.player).job)
  delete c.player.worn[38]
  c.c.ctDeliverIn(c.server, c.player, false); assert.ok(!c.c.ctRead(c.player).job); assert.ok(c.player.rep.fremen < 0)
})
test('the counter takes the levy and the spaceport offers the contracts', () => {
  const trade = read('dune_trade.js')
  assert.ok(trade.indexOf('const profit = got.solari - held * TRADE[k].cost') > 0 && trade.indexOf('ctLevy(p, profit - levy)') > 0, 'no levy')
  assert.ok(read('dune_voyages.js').indexOf("'/dune_contracts'") > 0)
})
test('every message of the game file is written in the language file', () => {
  const lang = JSON.parse(fs.readFileSync(path.join(root, 'assets/dune/lang/en_us.json'), 'utf8')), game = read('dune_contracts.js')
  const keys = [...game.matchAll(/(?:TR|TO|dvButton)\('(ct_[\w.]*)'/g)].map(m => m[1]).filter(k => !/[._]$/.test(k))
  E.CT_RULES.forEach(r => keys.push('ct_rule.' + r, 'ct_how.' + r))
  Object.keys(E.CT_CLIENTS).forEach(k => keys.push('ct_client.' + k))
  Object.keys(E.CT_TO).forEach(k => keys.push('ct_to.' + k))
  Object.values(SAYS).concat(['busy', 'offer', 'cap', 'none', 'loaded', 'port', 'near', 'goods', 'washed', 'broker', 'fee', 'load']).forEach(k => keys.push(['broken', 'blood', 'late'].indexOf(k) >= 0 ? 'ct_fail.' + k : 'ct_no.' + k))
  keys.push('ct_no.late', 'ct_fail.dead', 'why.ct_deal')
  assert.ok(keys.length > 80)
  keys.forEach(k => assert.ok(lang['dune.' + k], 'no text for ' + k))
})
console.log(failed ? failed + ' failure(s)' : 'contracts: all good')
process.exit(failed ? 1 : 0)
