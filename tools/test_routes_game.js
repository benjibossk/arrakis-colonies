// The side roads played on a false server (tools/routes_world.js): plans, champions, trade, orders.
const fs = require('fs'), path = require('path'), assert = require('assert')
const { makeWorld, boot } = require('./routes_world.js')
const texts = ns => JSON.parse(fs.readFileSync(path.join(__dirname, '../server/kubejs/assets/' + ns + '/lang/en_us.json'), 'utf8'))
const words = Object.assign(texts('dune_voyages'), texts('dune'))
const spoken = new Set()
let failed = 0
function test(name, fn) {
  const w = makeWorld()
  try {
    fn(w)
    assert.deepStrictEqual(w.bad, [])
  } catch (err) { failed++; console.log('FAIL ' + name + ': ' + err.stack.split('\n').slice(0, 3).join(' ')) }
  ;(w.keys || []).forEach(k => spoken.add(k))
}
const again = (w, files, names) => { w.later = []; w.tick = 100; return boot(w, files, names) }   // a restart

// ---------- plans ----------
const PF = ['dune_plans_engine.js', 'dune_plans.js'], PN = ['PLANS', 'plansLoad', 'planCount', 'planTeam', 'planGift']
const held = (api, p) => Object.keys(api.g.PLANS).reduce((n, k) => n + api.g.planCount(api.g.plansLoad(api.s), api.g.planTeam(p), k), 0)
test('a search gives one fragment to the team, once', w => {
  w.teams.t = ['id-Ann', 'id-Bob']
  const api = boot(w, PF, PN), a = api.enter('Ann', 'dune:arrakis', 0, 0), b = api.enter('Bob', 'dune:arrakis', 900, 0)
  api.run(a, 'dune_plans search')
  assert.ok(a.told.includes('plan.no.place'))
  w.place = { tag: 'dune:harkonnen_fort', cx: 3, cz: 4 }
  api.run(a, 'dune_plans search'); api.run(a, 'dune_plans search')
  api.ticks(200)
  assert.strictEqual(held(api, a), 1); assert.strictEqual(held(api, b), 1)
  assert.ok(b.told.includes('plan.found'))
  api.run(b, 'dune_plans search'); assert.ok(b.told.includes('plan.no.searched'))
  w.place.cx = 9; api.run(b, 'dune_plans search'); assert.ok(b.told.includes('plan.no.today'))
  w.time += 24000
  const api2 = again(w, PF, PN)
  api2.run(b, 'dune_plans search'); api2.ticks(200)
  assert.strictEqual(held(api2, a), 2)
})
test('two friends searching together get one fragment', w => {
  w.teams.t = ['id-Ann', 'id-Bob']
  const api = boot(w, PF, PN), a = api.enter('Ann', 'dune:arrakis', 0, 0), b = api.enter('Bob', 'dune:arrakis', 0, 0)
  w.wrecks = [{ s: 'live', k: 'harvester_smugglers', x: -5, y: 60, z: -5 }]
  api.run(a, 'dune_plans search'); api.run(b, 'dune_plans search'); api.ticks(200)
  assert.strictEqual(held(api, a), 1)
})
test('leaving, being hurt, dying or disconnecting stops a search and spends nothing', w => {
  const api = boot(w, PF, PN), a = api.enter('Ann', 'dune:arrakis', 0, 0)
  w.place = { tag: 'dune:sietch', cx: 0, cz: 0 }
  w.place.tag = 'dune:ecological_station'
  const tries = [() => { a.x = 40 }, () => { a.hp = 12 }, () => { a.alive = false }, () => api.leave(a)]
  tries.forEach(t => { Object.assign(a, { x: 0, hp: 20, alive: true }); api.run(a, 'dune_plans search'); t(); api.ticks(200); assert.strictEqual(held(api, a), 0) })
  api.enter('Ann'); Object.assign(a, { x: 0, hp: 20, alive: true })
  api.run(a, 'dune_plans search'); api.ticks(200)
  assert.strictEqual(held(api, a), 1)
})
test('the leader sells, the third fragment gives the plan, copies cost paper', w => {
  const api = boot(w, PF, PN), a = api.enter('Ann', 'dune:arrakis', 0, 0)
  a.items['dune:solari'] = 370
  a.rep = 10; api.run(a, 'dune_plans buy manta'); assert.ok(a.told.includes('plan.no.rep')); a.rep = 30
  w.embargo = true; api.run(a, 'dune_plans buy manta'); assert.ok(a.told.includes('plan.no.embargo')); w.embargo = false
  api.run(a, 'dune_plans copy manta'); assert.ok(a.told.includes('plan.no.whole'))
  for (let i = 0; i < 3; i++) { api.run(a, 'dune_plans buy manta'); api.run(a, 'dune_plans buy manta'); w.time += 72000 }
  assert.strictEqual(a.items['dune:solari'], 10); assert.strictEqual(a.items['dune:schematic_manta'], 1)
  api.run(a, 'dune_plans copy manta'); assert.ok(a.told.includes('plan.no.paper'))
  a.items['minecraft:paper'] = 4; api.run(a, 'dune_plans copy manta')
  assert.strictEqual(a.items['dune:schematic_manta'], 2)
  api.run(a, 'dune_plans')
  assert.strictEqual(api.run(a, 'dune_plans give manta'), false)
})
test('no work between two commands', w => {
  const api = boot(w, PF, PN); api.enter('Ann', 'dune:arrakis', 0, 0); api.ticks(1200)
  assert.strictEqual(w.sent.length + w.walks, 0)
})

// ---------- champions ----------
const CF = PF.concat(['dune_champions_engine.js', 'dune_champions.js']), CN = PN.concat(['CHAMPIONS', 'champMem', 'champStray', 'champLoad'])
const ready = (w, k, dim, extra) => {
  const api = boot(w, CF, CN), list = ['Ann'].concat(extra || []).map((n, i) => api.enter(n, dim, 10 + i, 10))
  api.run(list[0], 'dune_champion ' + k)
  return { api, list, a: list[0], foes: () => w.entities.filter(e => e.getTags().contains('dune_champion')) }
}
test('a champion alone: rule told, blows, reward once', w => {
  const { api, a, foes } = ready(w, 'atreides', 'dune:caladan')
  assert.ok(a.told.includes('champ.rule.shield'))
  api.ticks(110)
  assert.strictEqual(foes().length, 1); assert.ok(foes()[0].getTags().contains('dune_shield')); assert.strictEqual(foes()[0].prey, a)
  const s = api.enter('Sly', 'dune:caladan', 12, 10)
  assert.strictEqual(api.hurt(foes()[0], s, 50), false); assert.strictEqual(api.hurt(foes()[0], null, 50), false)
  assert.strictEqual(api.hurt(s, foes()[0], 5), false)
  api.hurt(foes()[0], a, 200); api.ticks(10)
  assert.strictEqual(api.g.champMem.run, null)
  assert.strictEqual(a.items['dune:solari'], 120); assert.strictEqual(a.items['dune:trophy_atreides'], 1); assert.strictEqual(held(api, a), 1)
  assert.strictEqual(s.items['dune:solari'], undefined)
  api.run(a, 'dune_champion atreides'); assert.ok(a.told.includes('champ.no.wait'))
  w.time += 5 * 24000
  api.run(a, 'dune_champion atreides'); api.ticks(410); api.hurt(foes().find(e => e.alive), a, 200); api.ticks(10)
  assert.strictEqual(a.items['dune:solari'], 240); assert.strictEqual(a.items['dune:trophy_atreides'], 1)
  api.run(a, 'dune_champion'); assert.deepStrictEqual(Object.keys(w.bars), [])
})
test('refused: wrong world, a base, no room, a battle, a fight under way', w => {
  const { api, a } = ready(w, 'harkonnen', 'dune:caladan')
  assert.ok(a.told.includes('champ.no.world')); a.dim = 'dune:giedi_prime'
  w.colony = {}; api.run(a, 'dune_champion harkonnen'); assert.ok(a.told.includes('champ.no.base')); w.colony = null
  w.noRoom = true; api.run(a, 'dune_champion harkonnen'); assert.ok(a.told.includes('champ.no.room')); w.noRoom = false
  w.battle.run = {}; api.run(a, 'dune_champion harkonnen'); assert.ok(a.told.includes('champ.no.busy')); w.battle.run = null
  // nor while an ambush or a raid aims at him (dune_field.js)
  a.told.length = 0; a.warTags = ['dune_front_fighter']; api.run(a, 'dune_champion harkonnen'); assert.ok(a.told.includes('champ.no.busy')); a.warTags = []
  a.told.length = 0; api.run(a, 'dune_champion harkonnen'); api.run(a, 'dune_champion harkonnen'); assert.ok(a.told.includes('champ.no.busy'))
  api.ticks(110); w.battle.run = {}; api.ticks(10); assert.ok(a.told.includes('champ.lost.void')); assert.strictEqual(w.entities.length, 0)
})
test('the poisoned blade spares who took the antidote', w => {
  const { api, a, foes } = ready(w, 'harkonnen', 'dune:giedi_prime'); api.ticks(110)
  api.hurt(a, foes()[0], 1); assert.ok(a.effects['minecraft:poison']); delete a.effects['minecraft:poison']
  a.data.poison_immune = w.time + 1000; api.hurt(a, foes()[0], 1); assert.ok(!a.effects['minecraft:poison'])
})
test('friends join, one dead and one gone are paid later, once', w => {
  w.teams.t = ['id-Ann', 'id-Bob']
  const { api, a, list, foes } = ready(w, 'smugglers', 'dune:arrakis', ['Bob', 'Cid']), b = list[1], c = list[2]
  api.run(b, 'dune_champion join'); api.run(b, 'dune_champion join'); api.run(c, 'dune_champion join')
  api.ticks(410)
  assert.strictEqual(foes()[0].max, 240)
  ;[a, b, c].forEach(p => api.hurt(foes()[0], p, 10))
  b.alive = false; api.ticks(10); api.leave(c)
  assert.strictEqual(api.hurt(foes()[0], b, 10), false)
  api.hurt(foes()[0], a, 900); api.ticks(10)
  assert.deepStrictEqual([a, b, c].map(p => p.items['dune:solari']), [120, undefined, undefined])
  const api2 = again(w, CF, CN)
  Object.assign(b, { alive: true, hp: 20 }); api2.fire('PlayerEvents.respawned', { player: b }); api2.ticks(30)
  api2.enter('Cid', 'dune:arrakis', 0, 0); api2.ticks(50); api2.leave(c); api2.enter('Cid'); api2.ticks(50)
  assert.deepStrictEqual([a, b, c].map(p => p.items['dune:solari']), [120, 120, 120])
  assert.strictEqual(held(api2, a), 1); assert.strictEqual(held(api2, c), 1)
})
test('the pair rises, then falls together', w => {
  const { api, a, foes } = ready(w, 'corrino', 'dune:salusa_secundus'); api.ticks(110)
  const live = () => foes().filter(e => e.alive)
  assert.strictEqual(live().length, 2)
  api.hurt(live()[0], a, 500); api.ticks(320, () => { a.hp = 20 })
  assert.strictEqual(live().length, 2); assert.ok(a.told.includes('champ.rise'))
  live().forEach(e => api.hurt(e, a, 500)); api.ticks(10)
  assert.strictEqual(a.items['dune:trophy_corrino'], 1)
})
test('Voice, worm and mines hurt who ignores them', w => {
  ;[['bene_gesserit', 'dune:wallach_ix', 5], ['fremen', 'dune:arrakis', 8], ['smugglers', 'dune:arrakis', 7]].forEach(([k, dim, n]) => {
    const w2 = makeWorld(), { api, a } = ready(w2, k, dim); api.ticks(400)
    assert.ok(a.hp <= 20 - n, k); assert.ok((w2.harm || []).length && w2.harm.every(x => x), k + ': a Dune blow is marked'); assert.ok(!a.getTags().contains('dune_foe_harm'), k + ': the mark is taken off'); assert.deepStrictEqual(w2.bad, []); (w2.keys || []).forEach(x => spoken.add(x))
  })
})
test('restart, unloaded chunk, flight: nothing kept, nothing spent', w => {
  const { api, a, foes } = ready(w, 'atreides', 'dune:caladan'); api.ticks(110)
  const stray = foes()[0], api2 = again(w, CF, CN)
  assert.strictEqual(api2.g.champStray(stray), true); stray.discard()
  api2.run(a, 'dune_champion atreides'); api2.ticks(110)
  foes()[0].alive = false; api2.ticks(10); assert.ok(a.told.includes('champ.lost.void')); w.entities = []
  api2.run(a, 'dune_champion atreides'); api2.ticks(110); a.x = 500; w.view = 9999; api2.ticks(230)
  assert.ok(a.told.includes('champ.lost.gone')); assert.strictEqual(foes().filter(e => e.alive).length, 0)
  assert.strictEqual(a.items['dune:solari'], undefined)
  a.x = 10; api2.run(a, 'dune_champion atreides'); a.x = 500; api2.ticks(110); assert.ok(a.told.includes('champ.off')); assert.strictEqual(api2.g.champMem.call, null)
  assert.strictEqual(api2.run(a, 'dune_champion again'), false)
})
test('nobody keeps the champions: who was refused during a fight goes first', w => {
  const { api, a, list, foes } = ready(w, 'atreides', 'dune:caladan', ['Bob']), b = list[1]; api.ticks(410)
  assert.strictEqual(foes().length, 1)
  api.run(b, 'dune_champion atreides'); assert.ok(b.told.includes('champ.no.busy'))
  const lose = p => { p.x = 500; api.ticks(230); p.x = 10 }
  w.view = 9999; lose(a); assert.ok(a.told.includes('champ.lost.gone')); assert.ok(b.told.includes('champ.free'))
  api.run(a, 'dune_champion atreides'); assert.ok(a.told.includes('champ.no.turn')); assert.strictEqual(api.g.champMem.call, null)
  api.run(b, 'dune_champion atreides'); assert.ok(api.g.champMem.call); assert.deepStrictEqual(Array.from(api.g.champMem.call.ids), ['id-Bob'])
  // his turn over, the one who waited meanwhile is next; a turn left unused is lost after a minute
  api.ticks(410); lose(b); assert.ok(a.told.includes('champ.free'))
  api.run(b, 'dune_champion atreides'); assert.ok(b.told.includes('champ.no.turn'))
  api.ticks(1210); api.run(b, 'dune_champion atreides'); assert.deepStrictEqual(Array.from(api.g.champMem.call.ids), ['id-Bob'])
  // the next in line has left the server: the others do not wait for him
  api.run(a, 'dune_champion atreides'); api.ticks(410); lose(b); api.leave(a)
  api.run(b, 'dune_champion atreides'); assert.ok(api.g.champMem.call)
})
test('no champion, no work', w => {
  const api = boot(w, CF, CN); api.enter('Ann', 'dune:arrakis', 0, 0); api.ticks(45); w.sent.length = w.walks = 0; api.ticks(1200)
  assert.strictEqual(w.sent.length + w.walks, 0)
})

// ---------- negotiated trade ----------
const TF = ['dune_plans_engine.js', 'dune_plans.js', 'dune_trade_engine.js', 'dune_trade.js'], TN = ['TRADE', 'tradeLoad']
test('a voyage of trade: bought here, sold there, the price falls and lives through a restart', w => {
  const api = boot(w, TF, TN), a = api.enter('Ann', 'dune:caladan', 0, 0)
  a.items['dune:solari'] = 200; a.port = true
  api.run(a, 'dune_trade buy rice 4'); api.ticks(3)
  assert.strictEqual(a.items['dune:cargo_rice'], 4); assert.strictEqual(a.items['dune:solari'], 40)
  api.run(a, 'dune_trade buy rice 4'); api.ticks(3); assert.ok(a.told.includes('trade.no.money'))
  api.run(a, 'dune_trade sell rice 4'); api.ticks(3); assert.ok(a.told.includes('trade.no.sell'))
  assert.strictEqual(a.items['dune:solari'], 40)
  a.dim = 'dune:arrakis'; api.run(a, 'dune_trade sell rice 1'); api.ticks(3)
  assert.strictEqual(a.items['dune:solari'], 130)
  const api2 = again(w, TF, TN)
  api2.run(a, 'dune_trade sell rice 4'); api2.ticks(3)
  assert.ok(!a.items['dune:cargo_rice']); assert.ok(a.items['dune:solari'] < 130 + 3 * 90 && a.items['dune:solari'] > 300)
  const had = a.items['dune:solari']
  api2.run(a, 'dune_trade sell rice 4'); api2.ticks(3); assert.ok(a.told.includes('trade.no.crate')); assert.strictEqual(a.items['dune:solari'], had)
  a.port = null; api2.run(a, 'dune_trade buy rice 1'); api2.ticks(3); assert.ok(a.told.includes('trade.no.buy'))
})
test('one bargain a day, none without goods; an embargo closes the counter', w => {
  const api = boot(w, TF, TN), a = api.enter('Ann', 'dune:arrakis', 0, 0); a.port = true
  api.run(a, 'dune_trade bargain rice'); api.ticks(3); assert.ok(a.told.includes('trade.no.crate'))
  a.items['dune:cargo_rice'] = 3
  api.run(a, 'dune_trade bargain rice'); api.ticks(3); assert.ok(a.told.includes('trade.deal') || a.told.includes('trade.refused'))
  api.run(a, 'dune_trade bargain rice'); api.ticks(3); assert.ok(a.told.includes('trade.no.asked'))
  w.embargo = 'smugglers'
  api.run(a, 'dune_trade sell rice 1'); api.ticks(3); assert.ok(a.told.includes('trade.no.embargo')); assert.strictEqual(a.items['dune:cargo_rice'], 3)
  assert.strictEqual(api.run(a, 'dune_trade again'), false)
  ;['dune.trade.deal', 'dune.trade.refused'].forEach(k => spoken.add(k))
})

// ---------- factory orders ----------
const OF = ['dune_plans_engine.js', 'dune_plans.js', 'dune_orders_engine.js', 'dune_orders.js'], ON = ['orderLoad', 'plansLoad', 'PLANS']
test('orders: shared by a team, paid once, a fragment for the large one, through a restart', w => {
  const api = boot(w, OF, ON), a = api.enter('Ann', 'dune:arrakis', 0, 0), b = api.enter('Bob', 'dune:arrakis', 2, 0)
  w.teams.t = ['id-Ann', 'id-Bob']
  api.run(a, 'dune_factory'); api.ticks(3); assert.ok(a.told.includes('order.where'))
  const row = i => api.g.orderLoad(api.s).teams[0].o[i], id = i => 'create:' + row(i)[1]
  assert.strictEqual(api.g.orderLoad(api.s).teams.length, 1)
  a.items[id(2)] = 100; api.run(a, 'dune_factory deliver large'); api.ticks(3); assert.strictEqual(a.items[id(2)], 100)   // no spaceport here
  a.port = b.port = true
  const need = row(2)[2], good = id(2)
  api.run(a, 'dune_factory deliver large'); api.ticks(3)
  assert.ok(!a.items[good]); assert.strictEqual(a.items['dune:solari'], 12); assert.strictEqual(row(2)[3], 100)
  const api2 = again(w, OF, ON)
  b.items[good] = need; api2.run(b, 'dune_factory deliver large'); api2.ticks(3)
  assert.strictEqual(b.items[good], 100); assert.strictEqual(a.items['dune:solari'] + b.items['dune:solari'], Math.floor(need * 0.12))
  assert.ok(b.told.includes('order.done')); assert.ok(b.told.includes('plan.found')); assert.ok(a.told.includes('order.done'))
  const had = b.items['dune:solari']
  api2.run(b, 'dune_factory deliver large'); api2.ticks(3); assert.ok(b.told.includes('order.full')); assert.strictEqual(b.items['dune:solari'], had); assert.strictEqual(b.items[good], 100)
  api2.run(b, 'dune_factory deliver small'); api2.ticks(3); assert.ok(b.told.includes('order.none'))
  w.time += 5 * 24000; api2.run(b, 'dune_factory'); api2.ticks(3); assert.strictEqual(api2.g.orderLoad(api2.s).teams[0].o[2][3], 0)
  assert.strictEqual(api2.run(b, 'dune_factory again'), false)
})

test('a large delivery is paid by stacks', w => {
  const api = boot(w, OF, ON), a = api.enter('Ann', 'dune:arrakis', 0, 0); a.port = true
  api.run(a, 'dune_factory'); const o = api.g.orderLoad(api.s).teams[0].o[2]
  a.items['create:' + o[1]] = o[2]; api.run(a, 'dune_factory deliver large')   // the false world refuses a pile of more than 64
  assert.strictEqual(a.items['dune:solari'], Math.floor(o[2] * 0.12))
})

test('before the voyages open, no champion, no trade and no delivery', w => {
  const api = boot(w, CF.concat(TF.slice(2), OF.slice(2)), CN), a = api.enter('Ann', 'dune:arrakis', 0, 0)
  Object.assign(a, { locked: true, port: true }); Object.assign(a.items, { 'dune:solari': 500, 'dune:cargo_rice': 2 })
  ;['dune_champion fremen', 'dune_trade buy spice 1', 'dune_trade sell rice 1', 'dune_trade bargain rice', 'dune_factory deliver small'].forEach(line => {
    a.told.length = 0; api.run(a, line); assert.ok(a.told.includes('voyage.locked'), line)
  })
  assert.strictEqual(api.g.champMem.call, null); assert.deepStrictEqual(a.items, { 'dune:solari': 500, 'dune:cargo_rice': 2 })
  a.locked = false; api.run(a, 'dune_trade sell rice 1'); assert.strictEqual(a.items['dune:solari'], 590)
})

// ---------- every text said exists ----------
test('texts', w => {
  const lost = Array.from(spoken).filter(k => !/voyage\.dest/.test(k) && !words[k])
  assert.deepStrictEqual(lost, [])
})
console.log(failed ? failed + ' failure(s)' : 'side roads: all good')
process.exit(failed ? 1 : 0)
