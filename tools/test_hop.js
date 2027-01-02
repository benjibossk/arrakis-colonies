// Paid flights on Arrakis (dune_hop_engine.js, dune_hop.js): node tools/test_hop.js
// The rules, then the game in a stub world: paid once, finished once. Then injected defects: each must be seen.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts'), read = f => fs.readFileSync(path.join(DIR, f), 'utf8')

function world(defect) {
  let engine = read('dune_hop_engine.js'), game = read('dune_hop.js')
  if (defect) {
    const was = engine + game
    engine = defect(engine); game = defect(game)
    assert(engine + game != was, 'the defect changes something')
  }
  const handlers = {}, players = [], sent = [], nbt = {}
  const data = o => ({
    getString: k => String(o[k] || ''), putString: (k, v) => { o[k] = v }, getBoolean: k => !!o[k], putBoolean: (k, v) => { o[k] = v },
    getDouble: k => Number(o[k] || 0), putDouble: (k, v) => { o[k] = v }, getInt: k => Number(o[k] || 0), remove: k => { delete o[k] }, contains: k => k in o
  })
  const clock = { time: 100000 }
  const server = {
    tickCount: 7, persistentData: data(nbt), overworld: () => clock, getTickCount: () => server.tickCount,
    runCommandSilent: c => sent.push(c), scheduleInTicks: () => {}, getLevel: () => ({ getChunk: () => null })
  }
  const text = () => ({ color: () => text(), append: () => text() })
  const facts = { combat: false, prisoner: null }
  const c = vm.createContext({ ...require('./fake_ledger.js'),
    hlWaiting: p => p.persistentData.getBoolean('dune_hold_oath'),
    console,
    ServerEvents: { tick: f => { handlers.tick = f }, commandRegistry: f => { handlers.commands = f } },
    EntityEvents: { beforeHurt: f => { handlers.hurt = f }, death: f => { handlers.death = f } },
    ItemEvents: { entityInteracted: f => { handlers.click = f } },
    Text: { translate: text, of: text }, Item: { of: (id, n) => ({ id: id, n: n }) },
    TR: (k, ...a) => Object.assign(text(), { key: k, args: a }), TO: (k, ...a) => ({ translate: k, with: a }), TJ: k => k,
    DUNE_CITIES: {}, DUNE_SIDES: {}, getFaction: () => 'atreides', joueurs: () => players,
    frontOnline: (s, id) => players.filter(p => String(p.uuid) == id)[0],
    vilLoad: () => ({ list: [] }), vilGet: () => null, vilGuest: () => true, vilNpcHouse: () => '', vilSietch: () => 'x',
    opsLoad: () => ({}), opsLive: () => false, duelOf: () => null, officerOf: () => facts.prisoner, ctCarrying: () => false,
    convoyList: () => [], convoyMate: () => false, sgeMem: {}, battleMem: {}, dvInCombat: () => facts.combat, dvBusy: () => false,
    dvId: p => String(p.uuid), dvCount: (p, id) => p.items[id] || 0, dvTake: (p, id, n) => { p.items[id] -= n },
    dvSafe: () => true, dvStored: () => null, dvSend: (s, p) => sent.push('spaceport ' + p.username),
    dvButton: () => ({}), dvTellraw: () => {}, soundAt: () => {}, musicMoment: () => {}
  })
  vm.runInContext(engine + '\n' + game + '\n;this.R = { HOP, hopPrice, hopSecs, hopRefuse, hopPut, hopRead, hopChoices, hopById, hopStart, hopJoin, hopFlying }', c)
  const R = c.R
  const st = R.hopRead('')
  R.hopPut(st, 'port', 0, 70, 0, 'port'); R.hopPut(st, 'c:arrakeen', 2000, 70, 0, 'arrakeen'); R.hopPut(st, 'c:carthag', 100, 70, 0, 'carthag')
  nbt.hop_halts = JSON.stringify(st)
  nbt.hop_on = true
  const player = (name, solari) => {
    const o = { hop_seen: 'port|c:arrakeen|c:carthag' }
    const p = {
      username: name, uuid: name, x: 2, y: 70, z: 0, health: 20, maxHealth: 20, items: { 'dune:solari': solari }, store: o, persistentData: data(o),
      level: { dimension: 'dune:arrakis', x: 0 }, server: server, isAlive: () => true, isPlayer: () => true, isPassenger: () => false, isSpectator: () => false,
      distanceToEntity: q => Math.hypot(p.x - q.x, p.z - q.z), tell: () => {}, setStatusMessage: () => {},
      give: i => { p.items[i.id] = (p.items[i.id] || 0) + i.n }
    }
    p.level.getEntities = () => []
    p.level.dimension = 'dune:arrakis'
    players.push(p)
    return p
  }
  const seconds = n => { for (let i = 0; i < n; i++) { server.tickCount += 20; clock.time += 20; handlers.tick({ server: server }) } }
  return { R, server, nbt, players, player, seconds, handlers, sent, facts, clock }
}
const money = p => p.items['dune:solari']

function rules(w) {
  const R = w.R, H = R.HOP
  assert.strictEqual(R.hopPrice(400), 30)
  assert.strictEqual(R.hopPrice(100000), 150, 'capped')
  assert(R.hopPrice(H.near) >= 25 && R.hopPrice(2000) >= 60, 'not cheaper than the Guild short of the trip worth it')
  assert(R.hopSecs(300) >= 10 && R.hopSecs(100000) <= 30)
  assert.strictEqual(R.hopRefuse({ spice: H.spice }), null)
  assert.strictEqual(R.hopRefuse({ spice: H.spice + 1 }), 'spice')
  for (const k of ['combat', 'duel', 'busy', 'op', 'siege', 'battle', 'convoy', 'prisoner', 'riding', 'contract', 'beast', 'sled', 'storm', 'rest'])
    assert.strictEqual(R.hopRefuse({ [k]: true }), k, k)
  const st = R.hopRead('')
  R.hopPut(st, 'a', 0, 0, 0, ''); R.hopPut(st, 'b', 1000, 0, 0, ''); R.hopPut(st, 'c', 100, 0, 0, '')
  R.hopPut(st, 'a', 5, 0, 0, '')
  assert.strictEqual(st.list.a.n, 1, 'a halt keeps its number')
  assert.strictEqual(R.hopById(st, 2), 'b')
  const ids = (seen, closed) => R.hopChoices(st, seen, 'a', closed || (() => false)).map(x => x.id).join(' ')
  assert.strictEqual(ids('a|b|c'), 'b', 'known and far only')
  assert.strictEqual(ids('a|c'), '', 'never a place not visited')
  assert.strictEqual(ids('a|b', id => id == 'b'), '', 'never an enemy halt')
}

// one paid flight from the port (number 1) to Arrakeen (number 2, 2000 blocks: 70 solari)
function game(defect) {
  let w = world(defect)
  let p = w.player('ana', 200)
  w.R.hopStart(w.server, p, 2)
  assert.strictEqual(money(p), 200, 'nothing paid while boarding')
  w.seconds(3)
  assert.strictEqual(money(p), 130, 'paid at take-off')
  assert(w.R.hopFlying(p))
  w.R.hopStart(w.server, p, 2); w.seconds(2)
  assert.strictEqual(money(p), 130, 'never paid twice')
  // a logout in the air (nothing ticks for the absent), then the lot closed: still flown, once
  w.players.length = 0; w.seconds(100)
  w.nbt.hop_on = false; w.players.push(p); w.seconds(40)
  assert(!w.R.hopFlying(p) && money(p) == 130, 'landed once')
  assert.strictEqual(w.sent.filter(c => c.includes('run tp ana')).length, 1, 'one arrival')
  const [, y, face] = w.sent.find(c => c.includes('run tp ana')).match(/tp ana \S+ (\S+) \S+ facing \S+ (\S+)/)
  assert.strictEqual(y, face, 'on the floor of the pilot, eyes level')
  assert(p.persistentData.getDouble('hop_rest') > w.clock.time, 'a rest after the flight')
  // closed: no new flight
  p.persistentData.remove('hop_rest'); w.R.hopStart(w.server, p, 2); w.seconds(10)
  assert.strictEqual(money(p), 130, 'closed lot sells nothing')
  w.nbt.hop_on = true
  p.persistentData.putDouble('hop_rest', w.clock.time + 5000); w.R.hopStart(w.server, p, 2); w.seconds(10)
  assert.strictEqual(money(p), 130, 'rest between two flights')

  // refused: enemy at hand, too near, never seen, not enough money
  w = world(defect); p = w.player('ben', 200)
  w.facts.combat = true; w.R.hopStart(w.server, p, 2); w.seconds(10); assert.strictEqual(money(p), 200, 'not in a fight'); w.facts.combat = false
  w.R.hopStart(w.server, p, 3); w.seconds(10); assert.strictEqual(money(p), 200, 'not for a short walk')
  p.store.hop_seen = 'port'; w.R.hopStart(w.server, p, 2); w.seconds(10); assert.strictEqual(money(p), 200, 'not to a place never seen')
  p.store.hop_seen = 'port|c:arrakeen'; p.items['dune:solari'] = 10; w.R.hopStart(w.server, p, 2); w.seconds(10); assert.strictEqual(money(p), 10)
  assert(!w.R.hopFlying(p))

  // the load changes in the air: the fare comes back
  w = world(defect); p = w.player('cat', 200)
  w.R.hopStart(w.server, p, 2); w.seconds(3)
  p.items['dunemm:spice'] = 64; w.seconds(40)
  assert.strictEqual(money(p), 200, 'refunded once')

  // death in the air: alive, on the ground of the destination, nothing paid back and nothing paid again
  w = world(defect); p = w.player('dan', 200)
  w.R.hopStart(w.server, p, 2); w.seconds(3)
  let cancelled = 0
  p.health = 0
  // as in the game, cancel() leaves the handler
  try { w.handlers.death({ entity: p, cancel: () => { cancelled++; throw 'exit' } }) } catch (x) { if (x != 'exit') throw x }
  assert(cancelled == 1 && p.health == p.maxHealth && !w.R.hopFlying(p) && money(p) == 130, 'survives the flight')
  w.seconds(40)
  assert.strictEqual(w.sent.filter(c => c.includes('run tp dan')).length, 1)

  // nobody hurts a passenger
  w = world(defect); p = w.player('eve', 200)
  w.R.hopStart(w.server, p, 2); w.seconds(3)
  let stopped = 0
  w.handlers.hurt({ entity: p, source: { actual: null }, cancel: () => stopped++ })
  assert.strictEqual(stopped, 1, 'untouched in the air')

  // two friends: each pays their own fare
  w = world(defect); p = w.player('fay', 200)
  const q = w.player('gil', 200)
  w.R.hopStart(w.server, p, 2); w.R.hopJoin(w.server, q, p); w.seconds(15)
  assert(money(p) == 130 && money(q) == 130, 'each pays')
}

const all = defect => { rules(world(defect)); game(defect) }
all()

const swap = (from, to) => src => src.replace(from, to)
const DEFECTS = {
  'no cap on the fare': swap('Math.min(HOP.cap, ', 'Math.max(0, '),
  'spice never counted': swap("k == 'spice' ? f.spice > HOP.spice : !!f[k]", '!!f[k] && k != \'spice\''),
  'unknown halts offered': swap('known.indexOf(id) >= 0 && ', ''),
  'near halts offered': swap('.filter(c => !c.near)', ''),
  'halt renumbered': swap('n: old ? old.n : st.next++', 'n: st.next++'),
  'fare never taken': swap("dvTake(p, 'dune:solari', go.price, 'hop')", ''),
  'flight kept after landing': swap("p.persistentData.remove('hop_flight')\n  if", 'if'),
  'no rest': swap("p.persistentData.putDouble('hop_rest', hopNow(server) + HOP.rest)", ''),
  'closed lot sells': swap("if (!hopOn(server)) { hopPilotSays(p, TR('hop.closed')); return null }", ''),
  'no refund': swap('hopRefund(p, f.paid)', ''),
  'death cancelled too early': swap('  p.health = p.maxHealth', '  e.cancel()\n  p.health = p.maxHealth'),
  'death not caught': swap("  else p.persistentData.remove('hop_flight')\n  e.cancel()", "  else p.persistentData.remove('hop_flight')"),
  'passenger can be hurt': swap('v.isPlayer() && hopFlying(v) || ', ''),
  'friend rides free': swap('b.members[String(p.uuid)] = true', ''),
  'lands under the pilot': swap('[[0, 1, -1], [2, -2, 3]]', '[[-2, 0, 1], [-1, 2, 3]]')
}
let seen = 0
for (const name of Object.keys(DEFECTS)) {
  try { all(DEFECTS[name]) } catch (err) {
    if (/the defect changes something/.test(err.message)) throw new Error(name + ': the defect does not apply')
    if (process.env.SHOW) console.log(name, '->', err.message.split('\n')[0])
    seen++
    continue
  }
  throw new Error('defect not seen: ' + name)
}
console.log('hop: rules and flights hold, ' + seen + ' defects seen')
