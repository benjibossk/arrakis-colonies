// The rock line: node tools/test_rockline.js
// 1. the rules: the way, the order, the day, the gifts  2. the game side, on the false server, with trains that hold
// real slots  3. the texts  4. injected defects: each must be seen
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const { makeWorld, boot, player, seconds, restart, GROUND, DIM } = require('./fake_game.js')
const ROOT = path.join(__dirname, '../server/kubejs'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8')
const LOCALES = ['de_de', 'en_us', 'es_es', 'fr_fr', 'it_it', 'ja_jp', 'ko_kr', 'pl_pl', 'pt_br', 'ru_ru', 'zh_cn']
const LANGS = LOCALES.map(l => [l, JSON.parse(read(`assets/dune/lang/${l}.json`))])
const GAME = read('server_scripts/dune_rockline.js'), RULES = read('server_scripts/dune_rockline_engine.js')
const RAW = JSON.parse(read('../../tools/createlife_recipes.json')).raw   // what a player digs or gathers
const NAMES = ['RL', 'RL_GOODS', 'RL_STEPS', 'rlState', 'rlHand', 'rlLineOf', 'rlStart', 'rlEnd', 'rlWay', 'rlWant', 'rlLoad', 'rlTake', 'rlTaken', 'rlRaided', 'rlRaiders', 'rlStep', 'rlLoss', 'rlCount', 'rlDue']

function engine(defect) {
  const ctx = vm.createContext({})
  vm.runInContext(RULES, ctx)
  if (defect) vm.runInContext(defect, ctx)
  return vm.runInContext(`;({ ${NAMES.join(', ')} })`, ctx)
}
const sandAt = (x, z) => x > 40 && x < 260   // sand between two shelves
function rules(g) {
  const st = g.rlState(null), at = (id, x) => ({ id, dim: 'd', x, y: 70, z: 0 })
  assert.strictEqual(st.open, false)
  g.RL_GOODS.forEach(id => assert(RAW.includes(id), 'no way to get ' + id))
  g.RL_STEPS.forEach(x => Object.keys(x.gift).forEach(id => assert(!g.RL_GOODS.includes(id) && !/solari|spice/.test(id), 'a gift that loops: ' + id)))
  assert(g.RL.quota > 36 * 64, 'one person could carry the order')
  // the stations
  assert.strictEqual(g.rlEnd(st, 'a', at('B', 300), sandAt), 'line')
  assert.strictEqual(g.rlStart(st, 'a', at('A', 0)), '')
  assert.strictEqual(g.rlEnd(st, 'a', at('B', 100), sandAt), 'short')
  assert.strictEqual(g.rlEnd(st, 'a', at('B', 200), sandAt), 'rock', 'an arrival on the sand')
  assert.strictEqual(g.rlEnd(st, 'a', at('B', 300), () => false), 'sand', 'a line that never leaves its rock')
  assert.strictEqual(g.rlEnd(st, 'a', at('A', 0), sandAt), 'used')
  assert.strictEqual(g.rlEnd(st, 'a', at('B', 300), sandAt), '')
  assert.strictEqual(g.rlStart(st, 'x', at('B', 300)), 'used', 'one station serves two lines')
  ;['b', 'c', 'd'].forEach(u => assert.strictEqual(g.rlStart(st, u, at('A', 0)), ''))
  assert.strictEqual(g.rlStart(st, 'e', at('A', 0)), 'full')
  const line = st.lines[0], id = g.RL_GOODS[0]
  assert(st.lines.length == 1 && line.hands.length == 4)
  // the cargo: only what stood at the departure, never more than the order
  assert.strictEqual(g.rlTake(line, 't', g.rlWant(line, 5), 999), 0, 'goods that never saw the departure')
  g.rlLoad(line, 't', id, 1000)
  assert.strictEqual(g.rlTake(line, 't', g.rlWant(line, 5), 3000), 1000, 'goods added on the way are counted')
  assert.strictEqual(g.rlTake(line, 't', g.rlWant(line, 5), 700), 700)
  g.rlTaken(line, 't', 1000)
  assert.strictEqual(g.rlTake(line, 't', g.rlWant(line, 5), 1000), 0, 'one load is delivered twice')
  assert.strictEqual(g.rlCount(st, line, 1000, 5), false)
  g.rlLoad(line, 't', id, 5000)
  assert.strictEqual(g.rlTake(line, 't', g.rlWant(line, 5), 5000), g.RL.quota - 1000, 'more than the order is taken')
  for (let i = 0; i < 9; i++) g.rlLoad(line, 'x' + i, id, 5)
  assert(Object.keys(line.loads).length <= g.RL.trains, 'loads without end')
  assert.strictEqual(g.rlCount(st, line, g.RL.quota - 1000, 5), true)
  assert.strictEqual(g.rlWant(line, 5), null, 'two orders in one day')
  assert(g.rlWant(line, 6).id != id)
  assert.strictEqual(g.rlHand(st, 'a').orders, 1)
  // another line on the same day adds nothing to a hand
  assert.strictEqual(g.rlStart(st, 'a', at('C', 1000)), '')
  g.rlCount(st, g.rlLineOf(st, 'a'), g.RL.quota, 5)
  assert.strictEqual(g.rlHand(st, 'a').orders, 1, 'one order a day in each line')
  // the gifts, once each
  for (let d = 6; d < 30; d++) g.rlCount(st, line, g.RL.quota, d)
  assert.strictEqual(g.rlDue(st, 'b').length, 3)
  assert.strictEqual(g.rlDue(st, 'b').length, 0, 'gifts without end')
  // the raid ends whatever happens
  const run = { from: 0, gone: 0 }
  assert.strictEqual(g.rlStep(run, 10, 3, 1), 'wait'); assert.strictEqual(g.rlStep(run, 10, 0, 1), 'won')
  assert.strictEqual(g.rlStep(run, 10, 0, 0), 'wait', 'won by nobody')
  assert.strictEqual(g.rlStep(run, 200, 3, 1), 'lost', 'a raid without end')
  assert.strictEqual(g.rlStep({ from: 0, gone: 20 }, 30, 1, 0), 'lost')
  assert(g.rlLoss(1000) <= 250, 'a lost raid costs too much'); assert(g.rlRaiders(50) <= 6)
}
function texts() {
  const used = new Set(['why.rock_line'])
  Array.from(GAME.matchAll(/'(rl\.[\w.]*[a-z])'/g), m => used.add(m[1]))
  Array.from(GAME.matchAll(/(?:rlNo\(p, |why: )'(\w+)'/g), m => used.add('rl.no.' + m[1]))
  Array.from(RULES.matchAll(/return '(\w+)'|\? '(\w+)' : ''/g), m => used.add('rl.no.' + (m[1] || m[2])))
  used.delete('rl.no'); used.delete('rl.no.lost')   // the end of a raid, not a refusal
  const holes = t => (t.match(/%(\d)\$s/g) || []).sort().join()
  LANGS.forEach(([l, d]) => {
    used.forEach(k => assert(d['dune.' + k], l + ' has no text ' + k))
    Object.keys(d).filter(k => k.startsWith('dune.rl.')).forEach(k => {
      assert(used.has(k.slice(5)), 'text nobody shows: ' + k)
      assert.strictEqual(holes(d[k]), holes(LANGS[1][1][k]), l + ' ' + k)
      if (l != 'en_us') assert.notStrictEqual(d[k], LANGS[1][1][k], l + ' ' + k + ' is still in English')
    })
  })
}

const stack = (id, n) => ({ id, n, isEmpty() { return this.n <= 0 }, getCount() { return this.n } })
// a train of two wagons whose slots hold 64 at most, as in the game
function makeTrain() {
  const wagon = () => { const slots = Array.from({ length: 40 }, () => stack('minecraft:air', 0)); return { slots, storage: { getAllItems: () => ({
    getSlots: () => 40, getStackInSlot: i => slots[i],
    extractItem: (i, n, sim) => { const k = Math.min(n, slots[i].n); if (!sim) slots[i].n -= k; return stack(slots[i].id, k) }
  }) } } }
  const t = { currentStation: null, carriages: [wagon(), wagon()] }
  const all = () => t.carriages[0].slots.concat(t.carriages[1].slots)
  t.put = (id, n) => { for (const sl of all()) { if (n <= 0) break; if (sl.n > 0) continue; sl.id = id; sl.n = Math.min(64, n); n -= sl.n } assert(n <= 0, 'the train is too small') }
  t.has = id => all().reduce((a, sl) => a + (sl.id == id ? sl.n : 0), 0)
  return t
}
function play(defect) {
  const w = makeWorld(5), trains = new Map(), towns = []
  let looks = 0, biome = x => x > 40 && x < 260 ? 'dune:erg' : 'dune:shield_wall'
  const MORE = () => ({
    TrnCreate: { RAILWAYS: { trains: { keySet: () => { looks++; return Array.from(trains.keys()) }, get: k => trains.get(k) } } },
    SROOM_DIM: DIM, ORIGIN_SAND: ['dune:erg', 'dune:deep_desert', 'dune:salt_flats'], CampHeightmap: {}, CRS_CLEAR: 110, crsTowns: () => towns,
    longLoad: (d, k) => d.getString(k), longSave: (d, k, t) => d.putString(k, t), ctItem: id => ({ translate: id }), attribut: (a, b) => `{id:"${a}",base:${b}}`,
    dvGive: require('./fake_give.js'), addRep: (p, n, why, f) => { assert(f == 'smugglers' && why == 'rock_line'); p.rep = (p.rep || 0) + n },
    opsLoaded: (s, at) => w.loaded(at.x, at.z), opsCmd: (s, dim, c) => s.runCommandSilent(`execute in ${dim} run ${c}`)
  })
  const FILES = ['dune_rockline_engine.js', 'dune_rockline.js'], CALLS = ['rlCard', 'rlPlace', 'rlGifts', 'rlSwitch', 'rlReset', 'rlReady', 'rlLoadAll', 'rlMem']
  let api, g, s
  const load = a => {
    api = a; g = a.g; s = a.s
    if (defect) vm.runInContext(defect, a.ctx)
    const level = s.getLevel(DIM), get = level.getBlock.bind(level)
    level.getBlock = (x, y, z) => { const b = get(x, y, z), k = w.blocks[`${x},${y},${z}`]; return { id: b.id, entity: k && k.entity || null } }
    level.getUncachedNoiseBiome = x => ({ getRegisteredName: () => biome(x << 2) })
    s.getLevel = () => level
  }
  load(boot(w, FILES, CALLS, MORE()))
  const person = (n, x) => { const p = player(w, n, x, 0); Object.defineProperty(p, 'server', { get: () => s }); Object.defineProperty(p, 'level', { get: () => s.getLevel(DIM) }); return p }
  const p = person('p0', 0), q = person('p1', 0)
  const told = (who, k) => { const yes = who.told.includes('rl.' + k); who.told.length = 0; return yes }
  const go = x => { [p, q].forEach(o => { o.x = x }) }
  const line = () => g.rlLoadAll(s).lines[0]
  const raiders = () => w.entities.filter(e => e.alive && e.type == 'minecolonies:camppirate')
  const station = (x, id) => { w.blocks[`${x},${GROUND},2`] = { id: 'create:track_station', entity: { getStation: () => id ? { getId: () => id } : null } } }
  const A = 'a0000000-0000-4000-8000-000000000001', B = 'b0000000-0000-4000-8000-000000000002', T = 'c0000000-0000-4000-8000-000000000003'
  const GOOD = 'minecraft:cobblestone'

  g.rlPlace(s, p, false); assert(told(p, 'no.closed'), 'open before an operator says so')
  g.rlSwitch(s, p, true)
  g.rlPlace(s, p, false); assert(told(p, 'no.station'))
  station(2, null); g.rlPlace(s, p, false); assert(told(p, 'no.track'))
  station(2, A); station(302, B)
  g.rlPlace(s, p, false); assert(told(p, 'start'))
  go(300); g.rlPlace(s, p, true); assert(told(p, 'end'))
  go(0); g.rlPlace(s, q, false); assert(told(q, 'start') && line().hands.length == 2, 'a friend cannot join')
  g.rlCard(s, p); told(p, 'title')

  // the train
  const t = makeTrain(); trains.set(T, t)
  const trip = (id, n) => { if (n) t.put(id, n); t.currentStation = A; seconds(w, api, 4); t.currentStation = null; seconds(w, api, 4); t.currentStation = B; seconds(w, api, 4) }
  t.put(GOOD, 100); t.currentStation = B; seconds(w, api, 6); assert.strictEqual(line().sent, 0, 'goods that never saw the departure'); assert.strictEqual(t.has(GOOD), 100)
  trip(GOOD, 900)
  assert(told(p, 'sent') && line().sent == 1000 && t.has(GOOD) == 0, 'the freight did not leave the train: ' + line().sent + ' ' + t.has(GOOD))
  // the other goods stay on board
  t.put('minecraft:diamond', 5); trip(GOOD, 100)
  assert(line().sent == 1100 && t.has('minecraft:diamond') == 5, 'a raid far from everyone, or a good that was not asked for')
  assert.strictEqual(raiders().length, 0, 'raiders come far from the players')
  trip(GOOD, 100)
  // defenders at the arrival: every second delivery
  go(300); told(p, 'sent'); trip(GOOD, 400)
  assert(told(p, 'raid') && raiders().length == 4 && line().sent == 1200 && line().held == 400, 'the raid does not hold the cargo')
  assert(raiders().every(e => Math.abs(e.x - 302) < 20))
  g.rlPlace(s, p, true)
  raiders().forEach(e => { e.alive = false }); seconds(w, api, 3)
  assert(told(p, 'won') && line().sent == 1600 && line().held == 0 && p.rep == 2 && q.rep == 2)
  trip(GOOD, 100); trip(GOOD, 100); assert(raiders().length == 0 && line().sent == 1800, 'two raids in one day')
  // a lost raid: a quarter of the cargo, the train is whole
  g.rlReady(s, p); trip(GOOD, 400); assert(raiders().length == 4); go(2000); seconds(w, api, 20)
  assert(told(p, 'lost') && raiders().length == 0, 'the raiders stay after the raid')
  assert(line().sent == 2100 && t.carriages.length == 2 && t.has('minecraft:diamond') == 5, 'a lost raid costs too much: ' + line().sent)
  // near a colony, and in peaceful: none
  go(300); towns.push([350, 0]); g.rlReady(s, p); trip(GOOD, 100); assert.strictEqual(raiders().length, 0, 'raiders beside a colony'); towns.length = 0
  w.peaceful = true; g.rlReady(s, p); trip(GOOD, 100); assert.strictEqual(raiders().length, 0, 'raiders in peaceful'); w.peaceful = false
  assert.strictEqual(line().sent, 2300)
  // a restart in the middle of a raid: the raiders do not come back, the cargo is counted
  g.rlReady(s, p); trip(GOOD, 100); assert(raiders().length == 4)
  const saved = raiders()
  load(restart(w, FILES, CALLS, MORE())); saved.forEach(e => api.s.runCommandSilent(`summon minecolonies:camppirate 302 ${GROUND} 9 {Tags:["rl_raider","rl1_0"]}`))
  assert.strictEqual(raiders().filter(e => e.z == 9).length, 0, 'old raiders come back')
  w.entities = []; seconds(w, api, 4); assert(line().sent == 2400 && line().held == 0, 'the held cargo is lost by a restart')
  // the order is filled, the rest stays in the train, the next one waits for the next day
  told(p, ''); trip(GOOD, 400)
  assert(told(p, 'full') && line().done == 1 && t.has(GOOD) == 240, 'more than the order leaves the train: ' + t.has(GOOD))
  trip('minecraft:red_sand', 200); assert.strictEqual(t.has('minecraft:red_sand'), 200, 'two orders in one day')
  g.rlCard(s, p); assert(told(p, 'tomorrow'))
  w.tick = Math.ceil(w.tick / 24000) * 24000 + 40; go(2000); trip('', 0); assert.strictEqual(t.has('minecraft:red_sand'), 0)
  assert.strictEqual(line().sent, 200)
  // the gifts
  g.rlGifts(s, p); assert(told(p, 'no.due'))
  const st = g.rlLoadAll(s); st.who[String(p.uuid)].orders = 3; w.data['dune_rockline'] = JSON.stringify(st)
  g.rlGifts(s, p); assert(told(p, 'step') && p.items['create:railway_casing'] == 2 && p.rep == 4)
  g.rlGifts(s, p); assert(told(p, 'no.due') && p.items['create:railway_casing'] == 2, 'thanked twice')
  // nobody of the line, or closed: no train is looked at
  const all = w.players; looks = 0; w.players = []; seconds(w, api, 8); assert.strictEqual(looks, 0, 'trains are searched for nobody'); w.players = all
  trains.clear(); seconds(w, api, 4); assert(!Object.keys(line().loads).length, 'a train taken apart is kept')
  g.rlReset(s, p); assert(g.rlLoadAll(s).open && !g.rlLoadAll(s).lines.length)
  g.rlSwitch(s, p, false); looks = 0; seconds(w, api, 8); assert.strictEqual(looks, 0)
  assert(!Object.keys(p.items).some(id => /solari/.test(id)), 'solaris')
  assert.deepStrictEqual(w.bad, [])
}

rules(engine()); texts(); play()
const RULE_DEFECTS = {
  'a good nobody can get': `RL_GOODS[1] = 'create:creative_crate'`,
  'the gift is an asked good': `RL_STEPS[0].gift = { 'minecraft:andesite': 64 }`,
  'an order one person can carry': 'RL.quota = 1600',
  'stations on the sand': `rlWay = (old => (a, b, f) => { const r = old(a, b, f); return r == 'rock' ? '' : r })(rlWay)`,
  'no sand on the way': 'RL.sand = 0',
  'one load delivered twice': 'rlTaken = line => { line.runs++ }',
  'a second order on the same day': 'rlCount = (old => (st, l, n, d) => { const r = old(st, l, n, d); if (r) l.last = -1; return r })(rlCount)',
  'one order a day in each line': 'rlCount = (old => (st, l, n, d) => { l.hands.forEach(u => { if (st.who[u]) st.who[u].day = -1 }); return old(st, l, n, d) })(rlCount)',
  'gifts without end': 'rlDue = (old => (st, uid) => { const l = old(st, uid); st.who[uid].steps = 0; return l })(rlDue)',
  'a raid without end': 'RL.raidTime = 1e9',
  'a lost raid takes all': 'RL.loss = 1'
}
const GAME_DEFECTS = {
  'open from the start': 'rlLoadAll = (old => s => Object.assign(old(s), { open: true }))(rlLoadAll)',
  'the goods stay in the train': 'rlUnload = (t, id, n) => n',
  'any good leaves the train': 'rlUnload = (old => (t, id, n) => { rlSlots(t, (inv, i) => inv.extractItem(i, 64, false)); return n })(rlUnload)',
  'raiders far from everyone': 'RL.near = 1e9',
  'a raid every time': 'rlRaided = (l, d, near) => near',
  'raiders beside a colony': 'crsTowns = () => []',
  'the cargo is counted during the raid': 'rlRaid = (old => (s, l, n, d) => { old(s, l, n, d); return false })(rlRaid)',
  'the raiders stay': 'rlRaidStop = (s, run) => { rlMem.raids = rlMem.raids.filter(r => r !== run) }',
  'old raiders come back': "rlMem.raids.some = f => String(f).includes('contains') || rlMem.raids.filter(f).length > 0",
  'the held cargo is forgotten': 'rlSave = (old => (s, st) => { st.lines.forEach(l => { l.held = 0 }); old(s, st) })(rlSave)'
}
// the guide says the numbers of the rules, in every language (tools/rockline_guide.py)
{
  const guide = path.join(ROOT, 'assets/dune/patchouli_books/guide'), R = engine()
  LOCALES.forEach(l => {
    const pages = JSON.parse(fs.readFileSync(path.join(guide, l, 'entries/ressources.json'), 'utf8')).pages
    const text = a => (pages.filter(p => p.anchor == a)[0] || { text: '' }).text.replace(/\$\([^)]*\)/g, ' ')
    const has = (a, n) => assert((text(a).match(/\d+/g) || []).indexOf(String(n)) >= 0, `the guide ${l} says ${n}`)
    has('rockline', R.RL.far); has('rockorders', R.RL.quota); has('rockraid', R.RL.near); has('rockraid', R.RL.raidTime / 60)
    R.RL_STEPS.forEach(q => has('rockorders', q.orders))
  })
  assert(R.RL.loss == 0.25, 'the guide says a quarter')
}
const seen = (what, fn) => { let why = null; try { fn() } catch (err) { why = err } assert(why, 'defect not seen: ' + what); if (process.env.SHOW) console.log(what + ' -> ' + String(why.message).split('\n')[0]) }
Object.keys(RULE_DEFECTS).forEach(k => seen(k, () => rules(engine(RULE_DEFECTS[k]))))
Object.keys(GAME_DEFECTS).forEach(k => seen(k, () => play(GAME_DEFECTS[k])))
console.log(`rockline: 11 languages, ${Object.keys(RULE_DEFECTS).length + Object.keys(GAME_DEFECTS).length} defects seen`)
