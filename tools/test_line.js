// The smuggling line (dune_line_engine.js, dune_line.js): node tools/test_line.js
// What must hold: nothing is earned without the owner walking the way and standing at its end, one shipment leaves
// per war day, a shipment feeds the purse or the war and never both, a choice costs what it says, the line is closed
// until an operator opens it.
// At the end, the same checks on scripts broken on purpose: each defect must be seen.
const assert = require('assert'), fs = require('fs')
const { makeWorld, boot, player, seconds, read, GROUND } = require('./fake_game.js')
const FILES = ['dune_convoy_engine.js', 'dune_war_engine.js', 'dune_field.js', 'dune_front_engine.js', 'dune_front.js', 'dune_convoy.js', 'dune_outpost_engine.js', 'dune_outpost.js', 'dune_facing.js',
  'dune_campaign_engine.js', 'dune_line_engine.js', 'dune_line.js']
const NAMES = ['lneMem', 'lneNew', 'lneRead', 'lneAdd', 'lneDrop', 'lneToWalk', 'lneReady', 'lneCool', 'lneCover', 'lneRisk', 'lneWatched', 'lneGross', 'lneNet', 'lneBribe', 'lneWait', 'lneSend',
  'lneArrive', 'lneChoose', 'lneLoad', 'LNE', 'warGet', 'warPut']

const data = () => {
  const d = {}
  return { getBoolean: k => !!d[k], putBoolean: (k, v) => { d[k] = v }, getString: k => d[k] || '', putString: (k, v) => { d[k] = String(v) } }
}
const node = name => ({ name, kids: {}, then(x) { this.kids[x.name] = x; return this }, requires(f) { this.need = f; return this }, executes(f) { this.run = f; return this } })
const SPICE = 'dunemm:spice', SOLARI = 'dune:solari'

function start(seed) {
  const w = makeWorld(seed), t = { w, rows: [], roll: 0.99, taken: '', house: '', war: null, reps: [] }
  const real = w.random
  w.random = () => t.roll === null ? real() : t.roll
  t.api = boot(w, FILES, NAMES, {
    dvPick: (s, p, choices) => { if (choices.length) t.rows.push({ p, parts: choices.map(c => ({ key: c[0], command: c[1] })) }) },
    dvTellraw: (s, p, parts) => t.rows.push({ p, parts }),
    dvButton: (key, color, command) => ({ key, command }),
    DV_MONEY: { solari: SOLARI, spice: SPICE },
    dvGive: require('./fake_give.js'), dvCount: (p, id) => p.items[id] || 0,
    dvTake: (p, id, n) => { p.items[id] -= n },
    routesPay: (p, n) => { p.items[SOLARI] = (p.items[SOLARI] || 0) + n },
    getFaction: p => p.house, getRep: p => p.rep, addRep: (p, n) => { t.reps.push(n) },
    trlRefused: () => t.taken,
    cmpHouseNow: () => t.house, cmpGet: () => t.war, cmpPut: (s, c) => { t.war = c },
    CampHeightmap: { MOTION_BLOCKING_NO_LEAVES: 1 }
  })
  t.join = (name, x, z) => {
    const p = player(w, name, x, z, 'atreides')
    Object.assign(p, { server: t.api.s, level: Object.create(t.api.s.getLevel()), persistentData: data(), rep: 20, op: false, hasPermissions() { return this.op } })
    return p
  }
  t.p = t.join('ann', 1000, 1000)
  const root = {}
  ;(t.api.on['ServerEvents.commandRegistry'] || []).forEach(a => a[0]({
    register: n => { root[n.name] = n },
    commands: { literal: node, argument: n => node('<' + n + '>') },
    arguments: { INTEGER: { create: () => 0, getResult: (c, n) => Number(c.args[n]) }, STRING: { create: () => 0, getResult: (c, n) => c.args[n] } }
  }))
  // returns false when the game would refuse the command
  t.cmd = (text, p, op) => {
    p = p || t.p
    const words = text.split(' ')
    let n = root[words.shift()]
    for (const word of words) {
      n = n.kids[word]
      if (!n) return false
      if (n.need && !n.need({ hasPermission: () => !!op })) return false
    }
    if (!n.run) return false
    n.run({ source: { server: t.api.s, player: p } })
    w.tick++
    w.later.filter(x => x[0] <= w.tick + 1).forEach(x => x[1]())
    w.later = w.later.filter(x => x[0] > w.tick + 1)
    return true
  }
  t.at = (x, z, p) => { p = p || t.p; p.x = x; p.z = z; p.y = GROUND }
  t.go = s => seconds(w, t.api, s)
  t.said = (key, p) => (p || t.p).told.indexOf(key) >= 0
  t.clear = () => { t.p.told.length = 0; t.rows.length = 0 }
  t.line = p => t.api.g.lneLoad(p || t.p)
  t.spice = p => (p || t.p).items[SPICE] || 0
  t.money = p => (p || t.p).items[SOLARI] || 0
  t.day = n => { const st = t.api.g.warGet(t.api.s); st.day += n; t.api.g.warPut(t.api.s, st) }
  return t
}
const open = seed => { const t = start(seed); assert(t.cmd('dune_line on', t.p, true)); t.p.items[SPICE] = 320; return t }
// caches 100 blocks apart, the stretches walked
function line(t, n, walk) {
  for (let i = 0; i < (n || 3); i++) { t.at(1000 + i * 100, 1000); t.cmd('dune_line cache') }
  if (walk === false) return
  for (let i = 1; i < (n || 3); i++) {
    t.at(1000 + (i - 1) * 100, 1000); t.cmd('dune_line walk')
    t.at(1000 + i * 100, 1000); t.go(2)
  }
}
const SEND = 'dune_line send veteran water town 10 purse'
function ship(t, words) { t.at(1000, 1000); assert(t.cmd(words || SEND)); return t.line().ship }
const end = t => { const c = t.line().caches; t.at(c[c.length - 1][0], c[c.length - 1][2]) }
const arrive = t => { end(t); t.w.tick += 20 * 700 }

// ---------- the rules ----------
function rules() {
  const g = start().api.g, l = g.lneNew()
  assert.strictEqual(g.lneAdd(l, 0, 64, 0, 3), '')
  assert.strictEqual(g.lneAdd(l, 50, 64, 0, 3), 'near')
  assert.strictEqual(g.lneAdd(l, 401, 64, 0, 3), 'far')
  assert.strictEqual(g.lneReady(l), false, 'one cache is no line')
  assert.strictEqual(g.lneAdd(l, 100, 64, 0, 3), '')
  assert.strictEqual(g.lneAdd(l, 40, 64, 0, 3), 'near', 'near the first')
  assert.strictEqual(g.lneReady(l), false, 'not walked')
  assert.strictEqual(g.lneToWalk(l), 1)
  l.caches[1][4] = true
  assert(g.lneReady(l))
  for (let i = 2; i < 6; i++) assert.strictEqual(g.lneAdd(l, i * 100, 64, 0, 3), '')
  assert.strictEqual(g.lneAdd(l, 600, 64, 0, 3), 'full')
  assert.strictEqual(g.lneCover(false, 0), 0)
  assert.strictEqual(g.lneCover(true, 8), 3)
  l.caches.forEach(c => { c[4] = true })
  const o = { courier: 'veteran', cover: 'water', buyer: 'town', cut: 10, use: 'purse' }
  const quiet = [0, 1, 2].filter(d => g.lneWatched(d) != 'water')[0], seen = [0, 1, 2].filter(d => g.lneWatched(d) == 'water')[0]
  assert(g.lneRisk(l, o, seen) > g.lneRisk(l, o, quiet), 'the searched cover costs nothing')
  assert(g.lneRisk(l, { courier: 'runner', cover: 'water', cut: 10 }, quiet) > g.lneRisk(l, o, quiet))
  assert(g.lneRisk(l, { courier: 'veteran', cover: 'water', cut: 30 }, quiet) < g.lneRisk(l, o, quiet))
  assert(g.lneRisk(l, { courier: 'guide', cover: 'water', cut: 10 }, quiet) < g.lneRisk(l, o, quiet), 'a long line')
  assert(g.lneGross(l, 'choam') <= g.LNE.cap)
  assert(g.lneWait(l, false) <= 600)
  assert.strictEqual(g.lneSend(l, o, 3, 0), '')
  assert.strictEqual(g.lneSend(l, o, 4, 0), 'shipping')
  assert.strictEqual(g.lneDrop(l), 'shipping')
  assert.strictEqual(g.lneAdd(l, 700, 64, 0, 3), 'shipping')
  assert.strictEqual(g.lneArrive(l, 0, () => 0.99).state, 'early')
  assert.strictEqual(g.lneArrive(l, l.ship.due, () => 0.99).state, 'through')
  assert.strictEqual(g.lneSend(l, o, 3, 0), 'today')
  assert.strictEqual(g.lneSend(l, Object.assign({}, o, { use: 'both' }), 4, 0), 'bad')
  // patrols forget with the war days
  g.lneCool(l, 3)
  l.heat = [5, 5, 5, 5, 5]
  g.lneCool(l, 5)
  assert.strictEqual(l.heat.join(), '3,3,3,3,3')
}

// ---------- closed until opened ----------
function closed() {
  const t = start()
  t.p.items[SPICE] = 64
  assert(t.cmd('dune_line cache'))
  assert(t.said('lne.no.closed'))
  assert.strictEqual(t.line().caches.length, 0)
  assert(!t.cmd('dune_line on'), 'anyone opens it')
  assert(!t.cmd('dune_line reset'))
  assert(!t.cmd('dune_line test on'))
  t.cmd('dune_line test on', t.p, true)
  t.p.op = false
  t.clear(); t.cmd('dune_line cache')
  assert(t.said('lne.no.closed'), 'test mode opens to players')
  // the operator tries it: short stretches, no standing with the smugglers needed
  t.p.op = true; t.p.rep = 0
  t.cmd('dune_line cache'); t.at(1006, 1000); t.cmd('dune_line cache')
  assert.strictEqual(t.line().caches.length, 2)
}

// ---------- the caches ----------
function caches() {
  const t = open()
  t.p.rep = 0
  t.cmd('dune_line cache')
  assert(t.said('lne.no.stranger'))
  t.p.rep = 20; t.taken = 'claim'
  t.cmd('dune_line cache')
  assert(t.said('lne.no.claim'))
  t.taken = ''
  t.p.level.dimension = { toString: () => 'minecraft:overworld' }
  t.cmd('dune_line cache')
  assert(t.said('lne.no.dim'))
  assert.strictEqual(t.line().caches.length, 0)
  t.p.level.dimension = { toString: () => 'dune:arrakis' }
}
function cover() {
  const t = open()
  // walls all round and a roof: what the patrol sees is measured on the ground
  t.w.hill = (x, z) => x >= 990 && x <= 1010 ? 5 : 0
  t.cmd('dune_line cache')
  assert.strictEqual(t.line().caches[0][3], 3)
  t.at(1100, 1000); t.cmd('dune_line cache')
  assert.strictEqual(t.line().caches[1][3], 0, 'open ground hides nothing')
}

// ---------- the walk ----------
function walked() {
  const t = open()
  line(t, 3, false)
  assert(!t.api.g.lneReady(t.line()))
  t.at(1100, 1000); t.cmd('dune_line walk')
  assert(t.said('lne.no.start'), 'the walk starts anywhere')
  t.go(3)
  assert(!t.line().caches[1][4], 'walked without a start')
  t.at(1000, 1000); t.cmd('dune_line walk'); t.go(3)
  assert(!t.line().caches[1][4], 'open before arriving')
  t.at(1050, 1000); t.go(3)
  assert(!t.line().caches[1][4])
  t.at(1100, 1000); t.go(2)
  assert(t.line().caches[1][4])
  assert(!t.line().caches[2][4])
  // dying or leaving the desert loses the try
  t.cmd('dune_line walk'); t.p.alive = false; t.go(2)
  t.p.alive = true; t.at(1200, 1000); t.go(2)
  assert(!t.line().caches[2][4], 'the try survives a death')
}

// ---------- a shipment ----------
function sending() {
  const t = open()
  line(t)
  t.clear(); t.at(1000, 1000); t.cmd('dune_line send')
  assert.strictEqual(t.rows[0].parts.filter(x => x.command).length, 3, 'one message, three couriers')
  t.cmd('dune_line send veteran water town 10')
  assert.strictEqual(t.line().ship, null)
  t.at(1100, 1000); t.cmd(SEND)
  assert(t.said('lne.no.first'))
  t.at(1000, 1000); t.p.items[SPICE] = 31; t.cmd(SEND)
  assert(t.said('lne.no.spice'))
  assert.strictEqual(t.line().ship, null)
  t.p.items[SPICE] = 64
  assert(ship(t))
  assert.strictEqual(t.spice(), 32, 'the cargo is paid')
  t.cmd(SEND)
  assert.strictEqual(t.spice(), 32, 'paid twice')
  // nothing comes on its own, however long the owner stays away
  t.go(5); t.w.tick += 20 * 100000
  assert.strictEqual(t.money(), 0, 'earned without being there')
  t.cmd('dune_line take')
  assert(t.said('lne.no.last'))
  assert.strictEqual(t.money(), 0, 'taken from afar')
  end(t); t.cmd('dune_line take')
  const got = t.money()
  assert(got > 0 && got <= 320)
  assert.strictEqual(t.reps.length, 1)
  t.cmd('dune_line take')
  assert.strictEqual(t.money(), got, 'paid twice at the end')
  t.clear(); ship(t)
  assert(t.said('lne.no.today'), 'two shipments a day')
  t.day(1)
  assert(ship(t))
  // early
  end(t); t.clear(); t.cmd('dune_line take')
  assert(t.said('lne.no.early'))
}
function war() {
  const t = open()
  line(t)
  t.at(1000, 1000); t.cmd('dune_line send veteran water town 10 war')
  assert(t.said('lne.no.nowar'))
  t.house = 'harkonnen'; t.war = { stock: { bread: 0, water: 0, powder: 0, sheet: 0 } }
  t.cmd('dune_line send veteran water town 10 war')
  assert.strictEqual(t.line().ship, null, 'the war of another House')
  t.house = 'atreides'
  ship(t, 'dune_line send veteran water town 10 war')
  arrive(t); t.cmd('dune_line take')
  assert.strictEqual(t.war.stock.powder, 8)
  assert.strictEqual(t.war.stock.sheet, 16)
  assert.strictEqual(t.money(), 0, 'the war and the purse')
  // the war ends while the shipment is out: the spice comes back, and the day is not lost
  t.day(1)
  const before = t.spice()
  ship(t, 'dune_line send veteran water town 10 war')
  t.house = ''
  arrive(t); t.cmd('dune_line take')
  assert(t.said('lne.nowar_back'))
  assert.strictEqual(t.spice(), before)
  assert.strictEqual(t.money(), 0)
  assert(ship(t), 'the day is lost with the war')
}

// ---------- an incident ----------
function stopped(t) {
  ship(t)
  t.roll = 0
  arrive(t); t.cmd('dune_line take')
  t.roll = 0.99
  assert(t.line().ship.stop !== null, 'never stopped')
}
function incident() {
  const t = open()
  line(t)
  stopped(t)
  assert.strictEqual(t.rows[t.rows.length - 1].parts.filter(x => x.command).length, 3, 'one message, three choices')
  // asked again, it stays stopped
  t.cmd('dune_line take')
  assert.strictEqual(t.money(), 0)
  assert(t.line().ship.stop !== null)
  t.cmd('dune_line pay')
  assert(t.said('lne.no.poor'))
  assert(t.line().ship, 'paid with nothing')
  const l = t.line(), bribe = t.api.g.lneBribe(l, l.ship), net = t.api.g.lneNet(l, l.ship)
  t.p.items[SOLARI] = 500
  t.cmd('dune_line pay')
  assert.strictEqual(t.money(), 500 - bribe + net)
  t.cmd('dune_line pay')
  assert.strictEqual(t.money(), 500 - bribe + net, 'paid twice')
}
function divert() {
  const t = open()
  line(t)
  stopped(t)
  const l = t.line(), leg = l.ship.stop, heat = l.heat[leg], net = t.api.g.lneNet(l, l.ship)
  t.cmd('dune_line divert')
  assert.strictEqual(t.money(), Math.round(net / 2))
  assert(t.line().heat[leg] < heat, 'the stretch does not cool')
}
function sacrifice() {
  const t = open()
  line(t)
  stopped(t)
  t.cmd('dune_line sacrifice')
  const l = t.line()
  assert.strictEqual(l.ship, null)
  assert.strictEqual(l.caches.length, 2)
  assert(l.heat.every(h => h == 0), 'the patrols remember')
  assert.strictEqual(l.heat.length, 1)
  assert.strictEqual(t.money(), 0)
  assert(!t.api.g.lneReady(l), 'the way around the lost cache is known without walking it')
}

// ---------- operators ----------
function shutting() {
  const t = open()
  line(t, 2, false)
  t.at(1000, 1000); t.cmd('dune_line walk')
  t.cmd('dune_line off', t.p, true)
  t.at(1100, 1000); t.go(3)
  t.cmd('dune_line on', t.p, true)
  assert(!t.line().caches[1][4], 'a closed line goes on')
  t.cmd('dune_line reset', t.p, true)
  assert.strictEqual(t.line().caches.length, 0)
}

function texts() {
  const langs = ['en_us', 'fr_fr', 'de_de', 'es_es', 'it_it', 'pl_pl', 'pt_br', 'ru_ru', 'ja_jp', 'ko_kr', 'zh_cn']
  const all = langs.map(x => JSON.parse(fs.readFileSync(__dirname + '/../server/kubejs/assets/dune/lang/' + x + '.json', 'utf8')))
  const keys = Object.keys(all[0]).filter(k => k.indexOf('dune.lne.') == 0)
  all.forEach((f, i) => keys.forEach(k => assert(f[k], langs[i] + ' ' + k)))
  const want = (prefix, list) => list.forEach(x => assert(all[0]['dune.lne.' + prefix + x], prefix + x))
  want('courier.', ['runner', 'guide', 'veteran']); want('cover.', ['water', 'salvage', 'pilgrims']); want('buyer.', ['town', 'guild', 'choam'])
  want('cut.', ['10', '20', '30']); want('use.', ['purse', 'war']); want('cache.', ['0', '1', '2', '3'])
  want('ask.', ['courier', 'cover', 'buyer', 'cut', 'use']); want('help.', ['courier', 'cover', 'buyer', 'cut', 'use'])
  want('button.', ['take', 'cache', 'drop', 'walk', 'send', 'pay', 'divert', 'sacrifice'])
  want('no.', ['closed', 'stranger', 'dim', 'colony', 'claim', 'work', 'place', 'shipping', 'full', 'far', 'near', 'none', 'closed_way', 'walked', 'start', 'first', 'bad', 'nowar', 'spice', 'last', 'early', 'poor', 'today'])
}

const CHECKS = [rules, closed, caches, cover, walked, sending, war, incident, divert, sacrifice, shutting, texts]
CHECKS.forEach(c => c())

// ---------- the same checks on broken scripts ----------
const E = 'dune_line_engine.js', G = 'dune_line.js'
const DEFECTS = [
  ['the new stretch needs no walk', E, 'l.caches[s.stop + 1][4] = false', 'l.caches[s.stop + 1][4] = true'],
  ['an unwalked stretch is open', E, 'every(c => c[4])', 'every(c => true)'],
  ['two shipments a day', E, 'if (l.sent >= day)', 'if (l.sent > day)'],
  ['arrives at once', E, 'if (now < s.due)', 'if (false)'],
  ['the war and the purse', E, "s.use == 'purse' ? Math.round", 'true ? Math.round'],
  ['the searched cover is free', E, 'r += 0.2', 'r += 0'],
  ['patrols never forget', E, 'h - gone', 'h'],
  ['a sacrifice leaves the marks', E, 'lneHeatAll(l, -LNE.heatMax)', ''],
  ['anyone opens it', G, "C.literal('on').requires(op)", "C.literal('on')"],
  ['closed is open', G, 'const lneMay = (s, p) => lneOpen(s) || lneTrial(s, p)', 'const lneMay = (s, p) => true'],
  ['test mode is for all', G, 'lneTesting(s) && p.hasPermissions(2)', 'lneTesting(s)'],
  ['strangers are served', G, "getRep(p, 'smugglers') < LNE.rep", 'false'],
  ['claimed ground is taken', G, 'if (why) return lneNo(p, why)', ''],
  ['sent from anywhere', G, "if (!lneAt(p, l.caches[0])) return lneNo(p, 'first')", ''],
  ['taken from anywhere', G, "if (!lneAt(p, l.caches[l.caches.length - 1])) return lneNo(p, 'last')", ''],
  ['walked from afar', G, 'if (!lneAt(p, c)) return\n', '\n'],
  ['a walk starts anywhere', G, "if (!lneAt(p, l.caches[to - 1])) {", 'if (false) {'],
  ['the cargo is free', G, "dvTake(p, DV_MONEY.spice, LNE.cargo, 'line')", ''],
  ['the bribe is free', G, 'if (out.cost) dvTake', 'if (false) dvTake'],
  ['another war is fed', G, ' || cmpHouseNow(s) != getFaction(p)', ''],
  ['a closed line goes on', G, 'if (!on) lneMem.walk = {}\n  p.tell(TR(on ? \'lne.opened\'', 'p.tell(TR(on ? \'lne.opened\'']
]
const realRead = fs.readFileSync
let missed = 0
DEFECTS.forEach(([name, file, from, to]) => {
  const src = realRead(__dirname + '/../server/kubejs/server_scripts/' + file, 'utf8').replace(/\r/g, '')
  assert(src.indexOf(from) >= 0, `defect "${name}": the line has changed in ${file}`)
  fs.readFileSync = (p, ...a) => String(p).replace(/\\/g, '/').endsWith('/' + file) ? src.replace(from, () => to) : realRead(p, ...a)
  let caught = ''
  for (const c of CHECKS) { try { c() } catch (x) { caught = c.name + ': ' + String(x.message).split('\n')[0].slice(0, 90); break } }
  fs.readFileSync = realRead
  if (process.argv[2] == '-v' || !caught) console.log(`  defect "${name}": ${caught || 'NOT SEEN'}`)
  if (!caught) missed++
})
assert.strictEqual(missed, 0, missed + ' defects not seen')
console.log(`line ok, ${DEFECTS.length} defects put back and all seen`)
