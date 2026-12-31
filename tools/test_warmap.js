// The war table (dune_warmap_engine.js, dune_warmap.js): node tools/test_warmap.js
// 1. the map says the war as it is  2. nothing secret goes out  3. what changed since the last visit, the front
// 4. the game: closed, too far, jar, words  5. injected defects: each must be seen (SHOW=1 prints by which check)
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts'), read = f => fs.readFileSync(path.join(DIR, f), 'utf8')
const WAR = read('dune_war_engine.js'), ENGINE = read('dune_warmap_engine.js'), GAME = read('dune_warmap.js')
const plain = o => JSON.parse(JSON.stringify(o))

function engine(src) {
  return vm.runInNewContext(WAR + '\n' + (src || ENGINE) + '\n;({ WAR_LANDS, WAR_KEYS, WARMAP_CHIEFS, warNew, warTurn, warTake, warMarket, ' +
    'warSeeded, warmapData, warmapSeen, warmapChange, warmapSince, warmapFront })', { console })
}
const data = (R, st, mine, seen, ops, order) =>
  plain(R.warmapData(st, mine, seen || null, R.warMarket(st), ops || { mine: '', open: [] }, order || '', 'arrakis'))
const land = (d, id) => d.lands.filter(l => l.id == id)[0]

// ---------- 1 to 3. the rules ----------
function rules(R) {
  // hundreds of days of a real war: the map never differs from it
  const rnd = R.warSeeded(7), st = R.warNew()
  for (let i = 0; i < 300; i++) {
    R.warTurn(st, rnd)
    const d = data(R, st, 'atreides', null)
    assert.deepStrictEqual(d.lands.map(l => l.id), Object.keys(R.WAR_LANDS), 'every land')
    d.lands.forEach(l => {
      assert.strictEqual(l.owner, st.own[l.id], 'owner')
      assert.strictEqual(l.spice, R.WAR_LANDS[l.id].spice, 'spice')
      assert.strictEqual(l.men, Math.round(st.men[l.id]), 'garrison')
      if (st.taken && st.taken[l.id] !== undefined) assert.strictEqual(l.since, st.taken[l.id], 'held since')
    })
    assert.strictEqual(d.day, st.day, 'day')
  }

  // secrets: the sisters inside the Houses, the reserves, the dice, the leaders' plans, other Houses' orders
  const a = R.warNew()
  a.day = 12
  const b = plain(a)
  b.seed = 123456; b.lead = { plan: 'strike sietch_tabr' }; b.agents.atreides = 3; b.pool.harkonnen = 39
  b.orders = { harkonnen: { kind: 'strike', foe: 'atreides' } }
  assert.deepStrictEqual(data(R, b, 'atreides'), data(R, a, 'atreides'), 'a secret shows')
  assert(!/seed|agents|pool|orders|lead|plan/.test(JSON.stringify(data(R, b, 'atreides'))), 'a secret by its name')

  // since the last visit
  const w = R.warNew()
  w.day = 6
  const seen = plain(R.warmapSeen(w))
  assert(data(R, w, 'atreides', seen).lands.every(l => l.change == '' && l.was == ''), 'nothing moved, nothing said')
  w.day = 9
  R.warTake(w, 'imperial_basin', 'atreides'); R.warTake(w, 'arrakeen', 'harkonnen'); R.warTake(w, 'habbanya', 'fremen')
  w.news.push(['taken', 'atreides', 'imperial_basin', 'harkonnen'], ['held', 'corrino', 'carthag'])
  let d = data(R, w, 'atreides', seen)
  assert.strictEqual(land(d, 'imperial_basin').change, 'gain', 'gain')
  assert.strictEqual(land(d, 'arrakeen').change, 'loss', 'loss')
  assert.strictEqual(land(d, 'habbanya').change, 'other', 'other')
  assert.strictEqual(land(d, 'arrakeen').was, 'atreides', 'who had it')
  assert.strictEqual(d.seen, 6, 'day of the last visit')
  assert.deepStrictEqual([land(d, 'imperial_basin').news, land(d, 'imperial_basin').by], ['taken', 'harkonnen'], 'taken from')
  assert.deepStrictEqual([land(d, 'carthag').news, land(d, 'carthag').by], ['held', 'corrino'], 'thrown back')
  assert.strictEqual(land(d, 'arrakeen').since, 9, 'since the conquest')
  assert.strictEqual(land(d, 'southern_ergs').since, 0, 'since the war began')
  const old = plain(w)
  delete old.taken
  assert.strictEqual(land(data(R, old, 'atreides'), 'arrakeen').since, -1, 'an old save does not know')
  d = data(R, w, 'atreides', null)
  assert(d.seen == -1 && d.lands.every(l => l.change == ''), 'first visit')
  d = data(R, w, 'atreides', { day: 80, own: seen.own })
  assert(d.seen == -1 && d.lands.every(l => l.change == ''), 'a new war: nothing to compare')

  // front, operations, order
  w.front = { state: 'open', land: 'imperial_basin', house: 'harkonnen', foe: 'atreides', until: 11 }
  d = data(R, w, 'atreides', null, { mine: '', open: ['imperial_basin', 'habbanya'] }, 'harkonnen')
  assert.deepStrictEqual(d.front, { land: 'imperial_basin', house: 'harkonnen', foe: 'atreides', left: 2, battle: false }, 'the front')
  assert.deepStrictEqual(land(d, 'imperial_basin').acts, ['front', 'lands_open'], 'what can be done')
  assert.deepStrictEqual(land(d, 'arrakeen').acts, ['order'], 'the order')
  assert.deepStrictEqual(land(d, 'southern_ergs').acts, [], 'nothing to do')
  assert.deepStrictEqual(land(data(R, w, 'atreides', null, { mine: 'habbanya', open: ['habbanya'] }), 'habbanya').acts, ['lands_mine'])
  w.front.state = 'battle'
  assert.strictEqual(data(R, w, 'atreides').front.battle, true, 'the battle')
  w.front.state = 'done'
  assert.strictEqual(data(R, w, 'atreides').front, null, 'a front that is over')
  assert(Object.keys(R.WARMAP_CHIEFS).sort().join() == R.WAR_KEYS.slice().sort().join(), 'a keeper for every side')
}

// ---------- 4. the game ----------
function game(src, engineSrc, jar) {
  const told = [], sent = [], offered = [], events = {}, store = {}
  const R = engine(engineSrc)
  const st = R.warNew()
  st.day = 9
  st.orders = { atreides: { kind: 'strike', foe: 'harkonnen' }, fremen: { kind: 'strike', foe: 'corrino' } }
  let near = true, live = true
  const delays = []
  const server = { persistentData: { getBoolean: () => live, putBoolean: (k, v) => { live = v } }, scheduleInTicks: (n, f) => { delays.push(n); f() } }
  const msg = key => { const m = { key, color: () => m }; return m }
  const player = { server, mainHandItem: { isEmpty: () => true }, isCrouching: () => false, level: { dimension: 'x' },
    tell: m => told.push(m.key),
    persistentData: { getString: k => store[k] || '', putString: (k, v) => { store[k] = v } } }
  const ctx = vm.createContext({ console: { warn: () => {} }, TR: msg, TO: k => ({ translate: 'dune.' + k }),
    Java: { loadClass: () => { if (jar == 'none') throw new Error('no class'); return { send: (p, json) => { if (jar == 'old') return false; sent.push(JSON.parse(json)); return true } } } },
    ItemEvents: { entityInteracted: f => { events.talk = f } }, ServerEvents: { commandRegistry: () => {} },
    getFaction: () => 'atreides', smugNear: (p, who) => near && who == 'atreides_officer', warGet: () => st, warToday: () => '',
    landsMine: () => null, landsLive: () => false, LANDS_RULES: {}, frontLive: () => false, dvKeyOfDim: () => 'arrakis',
    warWorlds: () => told.push('worlds'), warHouse: h => h, WAR_HOMES: { caladan: 'atreides' },
    dvButton: (k, c, cmd) => ({ translate: 'dune.' + k, run: cmd }), dvTellraw: (s, p, parts) => offered.push(parts) })
  vm.runInContext(WAR + '\n' + (engineSrc || ENGINE) + '\n' + src + '\n;this.show = warmapShow', ctx)
  const talk = tag => events.talk({ player, server, hand: 'MAIN_HAND', target: { type: 'easy_npc:humanoid', tags: { contains: t => t == tag } } })
  const open = () => { told.length = 0; sent.length = 0; ctx.show(server, player) }

  live = false
  talk('dune_npc_atreides_officer'); open()
  assert(!offered.length && !sent.length && !told.length && !store.dune_map_seen, 'closed: nothing at all')
  live = true
  talk('dune_npc_harkonnen_officer')
  assert.strictEqual(offered.length, 0, 'the officer of another side')
  talk('dune_npc_atreides_officer')
  assert.strictEqual(offered.length, 1, 'the officer offers the table')
  assert(delays.every(n => n < 3), 'the offer comes after the window of the officer is shown')
  // the dune-ui window knows a message by its first text
  assert.strictEqual(offered[0][0].translate, 'dune.map.table', 'a text before the button')
  near = false; open()
  assert.deepStrictEqual(told, ['map.far'], 'too far')
  assert(!sent.length && !store.dune_map_seen, 'too far: nothing seen')
  near = true; open()
  if (jar) {
    assert.strictEqual(told[0], 'worlds', 'in words')
    assert.strictEqual(sent.length, 0)
  } else {
    assert(sent.length == 1 && !told.length, 'the screen, and no chat')
    assert.deepStrictEqual(sent[0].lands.filter(l => l.acts.indexOf('order') >= 0).map(l => l.owner).filter(h => h != 'harkonnen'), [], 'another House\'s order')
    assert(sent[0].lands.some(l => l.acts.indexOf('order') >= 0), 'the order of this side')
    assert.strictEqual(sent[0].worlds.caladan, 'atreides', 'the home worlds')
  }
  assert.strictEqual(JSON.parse(store.dune_map_seen).day, 9, 'the visit is remembered')
  st.day = 10; R.warTake(st, 'arrakeen', 'harkonnen'); open()
  if (jar) assert(told.indexOf('map.change.loss') >= 0, 'the loss in words')
  else assert.strictEqual(sent[0].lands.filter(l => l.change == 'loss')[0].id, 'arrakeen', 'the loss since the last visit')
}

const run = (e, g) => { rules(engine(e)); ['', 'old', 'none'].forEach(jar => game(g || GAME, e, jar)) }
run()

// ---------- 5. injected defects ----------
const edit = (src, a, b) => { assert(src.indexOf(a) >= 0, 'defect without a place: ' + a); return src.replace(a, b) }
const DEFECTS = {
  'the owner of the first day': ['e', 'const owner = st.own[l], ', 'const owner = WAR_LANDS[l].start, '],
  'the reserves go out': ['e', "return { day: st.day, mine: mine || '',", "return { day: st.day, pool: st.pool, mine: mine || '',"],
  'the sisters show in the garrison': ['e', 'men: Math.round(st.men[l])', 'men: Math.round(st.men[l]) + st.agents.atreides'],
  'a new war compared to the old': ['e', 'seen.day > st.day || ', ''],
  'a loss taken for a gain': ['e', "st.own[l] == mine ? 'gain'", "seen.own[l] == mine ? 'gain'"],
  'a finished front stays': ['e', "f.state != 'open' && f.state != 'battle' || ", ''],
  'an old save dates its lands': ['e', 'WAR_LANDS[l].start ? 0 : -1', 'WAR_LANDS[l].start ? 0 : 0'],
  'open although closed': ['g', 'if (!warmapLive(s)) return\n', ''],
  'from anywhere': ['g', "if (!warmapNear(p)) { p.tell(TR('map.far').color('gray')); return }", ''],
  'any officer offers it': ['g', "!e.target.tags.contains('dune_npc_' + who)", 'false'],
  'the order of another House': ['g', 'o = st.orders[mine]', 'o = st.orders.fremen'],
  'no words for an old jar': ['g', 'warmapTell(s, p, data)\n  p.', '{}\n  p.'],
  'the visit forgotten': ['g', 'p.persistentData.putString(WARMAP_SEEN', 'String(WARMAP_SEEN'],
  'the offer in a window of its own': ['g', 's.scheduleInTicks(1, () => dvTellraw', 's.scheduleInTicks(3, () => dvTellraw'],
  'a button alone in the chat': ['g', "[TO('map.table'), ' ', ", '[']
}
const lf = s => s.replace(/\r\n/g, '\n')
Object.keys(DEFECTS).forEach(name => {
  const d = DEFECTS[name], bad = edit(lf(d[0] == 'e' ? ENGINE : GAME), d[1], d[2])
  let seen = ''
  try { d[0] == 'e' ? run(bad) : run(undefined, bad) } catch (err) { seen = String(err.message).split('\n')[0] }
  assert(seen, 'not seen: ' + name)
  if (process.env.SHOW) console.log(name + ' -> ' + seen)
})
console.log('war table: 300 days of war, closed/far/old jar, ' + Object.keys(DEFECTS).length + ' defects seen')
