// The sietch farm: node tools/test_sietchfarm.js
// 1. the rules: what a parcel is worth, the day, the store, the steps  2. the game side, on the false server, with a
// harvester that really moves  3. the texts  4. injected defects: each must be seen
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const { makeWorld, Entity, boot, player, seconds, restart, GROUND, DIM } = require('./fake_game.js')
const ROOT = path.join(__dirname, '../server/kubejs'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8')
const LOCALES = ['de_de', 'en_us', 'es_es', 'fr_fr', 'it_it', 'ja_jp', 'ko_kr', 'pl_pl', 'pt_br', 'ru_ru', 'zh_cn']
const LANGS = LOCALES.map(l => [l, JSON.parse(read(`assets/dune/lang/${l}.json`))])
const GAME = read('server_scripts/dune_sietchfarm.js'), RULES = read('server_scripts/dune_sietchfarm_engine.js')
const NAMES = ['SF', 'SF_STEPS', 'SF_TOOL', 'sfState', 'sfHand', 'sfFarmOf', 'sfRecord', 'sfWork', 'sfSent', 'sfJudge', 'sfTake', 'sfEat', 'sfDue', 'sfShare', 'sfDayOf']
const plain = x => JSON.parse(JSON.stringify(x))
const FOOD = 'minecraft:bread', SOIL = 'create:tree_fertilizer'

function engine(defect) {
  const ctx = vm.createContext({})
  vm.runInContext(RULES, ctx)
  if (defect) vm.runInContext(defect, ctx)
  return vm.runInContext(`;({ ${NAMES.join(', ')} })`, ctx)
}
function rules(g) {
  const st = g.sfState(null), at = [0, 40, 0]
  assert.strictEqual(st.open, false)
  // the food can be made in survival, and what is given back can neither be eaten by the sietch nor sold for solaris here
  const made = new Set(['minecraft:bread', 'minecraft:baked_potato'])
  Object.keys(g.SF.food).forEach(id => assert(made.has(id), id))
  g.SF_STEPS.forEach(x => Object.keys(x.gift).forEach(id => assert(!g.SF.food[id] && id != g.SF.soil && !/solari|spice/.test(id), 'a gift that loops: ' + id)))
  const farm = g.sfRecord(st, 'a', 'd', at).farm
  assert.strictEqual(g.sfRecord(st, 'b', 'd', [30, 40, 0]).why, 'near', 'one machine works for two farms')
  assert(g.sfRecord(st, 'b', 'd', at).farm === farm && farm.hands.length == 2, 'a friend cannot join')
  ;['c', 'd'].forEach(u => assert(g.sfRecord(st, u, 'd', at).farm))
  assert.strictEqual(g.sfRecord(st, 'e', 'd', at).why, 'full')
  const judge = (goods, buckets, day) => g.sfJudge(st, farm, 'sietch', goods, buckets === undefined ? 90 : buckets, day || 0)
  assert.strictEqual(g.sfJudge(st, farm, 'arrakis', { [FOOD]: 1 }, 9, 0).why, 'address')
  assert.strictEqual(judge({ 'minecraft:dirt': 1, [FOOD]: 1 }).why, 'goods')
  assert.strictEqual(judge({ [FOOD]: 1 }).why, 'work', 'food without a machine')
  for (let i = 0; i < 500; i++) g.sfWork(farm)
  assert.strictEqual(farm.work, 32, 'work is kept without end')
  assert.strictEqual(judge({ [FOOD]: 8 }).why, 'soil')
  assert.strictEqual(judge({ [SOIL]: 9 }).why, 'rich')
  assert.strictEqual(judge({ [FOOD]: 32, [SOIL]: 4 }, 3).why, 'water', 'water is not counted')
  let got = judge({ [FOOD]: 32, [SOIL]: 4 }, 4)
  assert.deepStrictEqual(plain(got), { why: '', rations: 32, soil: 32, buckets: 4 })
  g.sfTake(st, farm, 'a', got, 0)
  assert.strictEqual(farm.soil, 0, 'the soil is not worn')
  assert(farm.work == 0 && st.food == 32 && st.who.a.given == 32)
  // one game day: 32 rations, whatever the machine does and wherever its packager goes
  for (let i = 0; i < 500; i++) g.sfWork(farm)
  assert.strictEqual(judge({ [FOOD]: 1, [SOIL]: 1 }).why, 'day', 'the day has no end')
  const moved = g.sfRecord(st, 'a', 'd', [500, 40, 0]).farm
  assert(moved !== farm && moved.work == 0 && g.sfSent(moved, 0) == 32, 'a new farm opens a new day')
  assert.strictEqual(judge({ [FOOD]: 1, [SOIL]: 1 }, 90, 1).why, '')
  // the store is bounded
  for (let d = 1; d < 9; d++) {
    for (let i = 0; i < 40; i++) g.sfWork(farm)
    got = judge({ [FOOD]: 32, [SOIL]: 4 }, 90, d)
    if (!got.why) g.sfTake(st, farm, 'a', got, d)
  }
  assert(got.why == 'store' && st.food == 128, 'the store has no end')
  // one meal for each look, however long the server was away
  assert.strictEqual(g.sfEat(st, 9), null)
  assert.strictEqual(g.sfEat(st, 9), null)
  assert.strictEqual(g.sfEat(st, 400), true)
  assert(st.food == 112 && st.fed == 1, 'the days away are eaten or counted')
  for (let d = 401; d < 420; d++) g.sfEat(st, d)
  assert(st.food == 0 && st.fed == 8 && st.last === false, 'the sietch is fed by an empty store')
  assert.strictEqual(g.sfShare(st, 'a', 420), 'hungry')
  // each thanks once, for those who gave
  assert.deepStrictEqual(plain(g.sfDue(st, 'a')).map(x => x.days), [3, 7])
  assert.deepStrictEqual(plain(g.sfDue(st, 'a')), [], 'thanks are given twice')
  assert.deepStrictEqual(plain(g.sfDue(st, 'b')), [], 'thanks for nothing')
  st.last = true
  assert.strictEqual(g.sfShare(st, 'b', 5), 'hungry')
  assert.strictEqual(g.sfShare(st, 'a', 5), ''); assert.strictEqual(g.sfShare(st, 'a', 5), 'ate')
}

function texts() {
  const used = new Set(['why.sietch_farm'])
  Array.from(GAME.matchAll(/'(sf\.[\w.]*[a-z])'/g), m => used.add(m[1]))
  used.delete('sf.no')
  Array.from(GAME.matchAll(/sfNo\(p, '(\w+)'\)/g), m => used.add('sf.no.' + m[1]))
  Array.from(RULES.matchAll(/why: '(\w+)'|return '(\w+)'/g), m => used.add('sf.no.' + (m[1] || m[2])))
  const holes = t => (t.match(/%(\d)\$s/g) || []).sort().join()
  LANGS.forEach(([l, d]) => {
    used.forEach(k => assert(d['dune.' + k], l + ' has no text ' + k))
    Object.keys(d).filter(k => k.startsWith('dune.sf.')).forEach(k => {
      assert(used.has(k.slice(5)), 'text nobody shows: ' + k)
      assert.strictEqual(holes(d[k]), holes(LANGS[1][1][k]), l + ' ' + k)
      if (l != 'en_us') assert.notStrictEqual(d[k], LANGS[1][1][k], l + ' ' + k + ' is still in English')
    })
  })
}

const AIR = { isEmpty: () => true }
const pack = (address, goods) => ({ n: 1, address, box: Object.keys(goods).map(id => ({ id, getCount: () => goods[id], isEmpty: () => false })), isEmpty() { return this.n == 0 }, shrink(k) { this.n -= k } })
const vec = (x, y, z) => ({ x: () => x, y: () => y, z: () => z })
function play(defect) {
  const w = makeWorld(5), water = { level: 20000 }
  let naib = true, guest = true
  const MORE = () => ({
    CL: { crate: 'create:packager' }, SROOM: { bucket: 1000 }, SROOM_DIM: DIM, CampHeightmap: {},
    sietchGuest: () => guest, sroomNaib: () => naib ? {} : null, sroomLoad: () => water, sroomSave: () => {}, sroomBuckets: st => Math.floor(st.level / 1000),
    clCrate: p => { const k = Object.keys(w.blocks).find(b => w.blocks[b].id == 'create:packager' && Math.hypot(b.split(',')[0] - p.x, b.split(',')[2] - p.z) <= 8); return k ? k.split(',').map(Number) : null },
    clParcel: st => !st.box || st.isEmpty() ? null : { address: st.address, goods: Object.fromEntries(st.box.map(i => [i.id, i.getCount()])) },
    dvTellraw: (s, p, parts) => { JSON.stringify(parts); assert(parts.every(x => x !== undefined)) }, dvButton: (k, c, cmd) => ({ translate: k, clickEvent: cmd }),
    dvGive: require('./fake_give.js'), addRep: (p, n) => { p.rep = (p.rep || 0) + n },
    opsLoaded: (s, at) => w.loaded(at.x, at.z), opsBlockId: (s, dim, x, y, z) => s.getLevel(dim).getBlock(x, y, z).id,
    AABB: { of: (...a) => a }, Vec3d: function (x, y, z) { return vec(x, y, z) }
  })
  const FILES = ['dune_sietchfarm_engine.js', 'dune_sietchfarm.js'], CALLS = ['sfCard', 'sfFarm', 'sfGive', 'sfTable', 'sfSwitch', 'sfReset', 'sfReady', 'sfLoad', 'sfRow', 'sfMem']
  let api, g, s, looks = 0, roof = GROUND + 9
  const load = a => { api = a; g = a.g; s = a.s; if (defect) vm.runInContext(defect, a.ctx) }
  load(boot(w, FILES, CALLS, MORE()))
  const under = s0 => {
    const level = s0.getLevel(DIM), get = level.getBlock.bind(level)
    level.getBlock = (x, y, z) => { const b = get(x, y, z); return Object.assign({}, b, { id: b.id, hasTag: t => t == 'minecraft:crops' && b.id == 'minecraft:wheat' }) }
    level.getEntitiesWithin = a => { looks++; return w.entities.filter(e => e.x >= a[0] && e.x <= a[3] && e.z >= a[2] && e.z <= a[5]) }
    level.getHeight = () => roof
    s0.getLevel = () => level
  }
  under(s)
  const person = (n, x, z) => { const p = player(w, n, x, z); p.mainHandItem = AIR; Object.defineProperty(p, 'server', { get: () => s }); Object.defineProperty(p, 'level', { get: () => s.getLevel(DIM) }); return p }
  const p = person('p0', 0, 0), q = person('p1', 3, 0)
  const told = (who, k) => { const yes = who.told.includes('sf.' + k); who.told.length = 0; return yes }
  const give = (who, goods, address) => { who.mainHandItem = pack(address || 'sietch', goods); g.sfGive(s, who); return who.mainHandItem.n == 0 }
  const farm = () => g.sfLoad(s).farms[0]

  g.sfFarm(s, p); assert(told(p, 'no.closed'), 'open before an operator says so')
  assert(!give(p, { [FOOD]: 1 }) && told(p, 'no.closed'))
  g.sfSwitch(s, p, true)
  guest = false; g.sfFarm(s, p); assert(told(p, 'no.guest')); guest = true
  g.sfFarm(s, p); assert(told(p, 'no.crate'))
  w.blocks[`4,${GROUND},4`] = { id: 'create:packager' }
  roof = GROUND + 1; g.sfFarm(s, p); assert(told(p, 'no.sun'), 'a farm in the open sun'); roof = GROUND + 9
  g.sfFarm(s, p); assert(told(p, 'farm'))
  g.sfFarm(s, q); g.sfCard(s, p); g.sfRow(s, p); p.told.length = 0

  // a contraption that carries one harvester, and turns or not
  const machine = (tool, x) => {
    const en = new Entity(w, 'create:stationary_contraption', x, GROUND, 8)
    en.getContraption = () => ({ getBlocks: () => new Map([[0, 'minecraft:oak_planks'], [1, tool]].map(([i, id]) => [{ getX: () => i, getY: () => 0, getZ: () => 0 }, { state: () => `Block{${id}}[facing=north]` }])) })
    en.getContraption = (old => () => { const m = old().getBlocks(); return { getBlocks: () => ({ entrySet: () => Array.from(m, ([k, v]) => ({ getKey: () => k, getValue: () => v })) }) } })(en.getContraption)
    en.toGlobalVector = v => vec(en.x + v.x(), en.y + v.y(), en.z + v.z())
    w.entities.push(en)
    return en
  }
  const run = (n, move) => { for (let i = 0; i < n; i++) { if (move) move(i); seconds(w, api, 5) } }
  const en = machine('create:mechanical_harvester', 8)
  for (let x = 4; x < 16; x++) w.blocks[`${x},${GROUND},8`] = { id: 'minecraft:wheat' }
  run(4); assert.strictEqual(farm().work, 0, 'a machine that stands still is paid')
  run(5, i => { en.x = 6 + i }); assert(farm().work >= 4, 'a harvester at work is not seen: ' + farm().work)
  let had = farm().work
  run(5, i => { en.x = 10 - i; en.z = 20 }); assert(farm().work <= had + 1, 'a harvester out of the field is paid'); en.z = 8
  en.discard(); had = farm().work
  const saw = machine('create:mechanical_saw', 8); run(5, i => { saw.x = 6 + i }); assert.strictEqual(farm().work, had, 'any machine is paid'); saw.discard()
  // nobody of the farm in the game: nothing is looked for
  const m2 = machine('create:mechanical_plough', 8), others = w.players
  looks = 0; w.players = []; run(4, i => { m2.x = 6 + i }); assert.strictEqual(looks, 0, 'entities are searched for nobody'); w.players = others
  run(40, i => { m2.x = 6 + i % 8 }); assert.strictEqual(farm().work, 32)
  looks = 0; run(4, i => { m2.x = 6 + i }); assert.strictEqual(looks, 0, 'a farm whose day is done is still searched')

  // the parcel
  p.told.length = 0
  naib = false; assert(!give(p, { [FOOD]: 8, [SOIL]: 1 }) && told(p, 'no.naib')); naib = true
  p.mainHandItem = AIR; g.sfGive(s, p); assert(told(p, 'no.parcel'))
  assert(!give(p, { [FOOD]: 8 }, 'arrakis') && told(p, 'no.address'))
  assert(!give(p, { [FOOD]: 8 }) && told(p, 'no.soil') && water.level == 20000)
  assert(give(p, { [FOOD]: 16, [SOIL]: 2 }) && told(p, 'taken'))
  assert.strictEqual(water.level, 18000, 'the water of the cistern is not counted')
  assert.strictEqual(g.sfLoad(s).food, 16)
  water.level = 1500
  assert(!give(q, { [FOOD]: 16, [SOIL]: 2 }) && told(q, 'no.water') && water.level == 1500)
  water.level = 20000
  assert(give(q, { [FOOD]: 16, [SOIL]: 2 }), 'a friend cannot send for the same farm')
  // a restart keeps everything, a day feeds the tribe
  load(restart(w, FILES, CALLS, MORE())); under(s)
  assert.strictEqual(g.sfLoad(s).food, 32)
  p.told.length = 0
  g.sfTable(s, p); assert(told(p, 'no.hungry'), 'a meal before the tribe has eaten')
  const day = n => { w.tick = Math.ceil(w.tick / 24000 + n - 1) * 24000 + 40; seconds(w, api, 12) }
  day(1); assert(told(p, 'fed') && g.sfLoad(s).food == 16)
  g.sfTable(s, p); assert(told(p, 'meal')); g.sfTable(s, p); assert(told(p, 'no.ate'))
  day(1); day(1); assert(told(p, 'hungry') && g.sfLoad(s).fed == 2)
  for (let i = 0; i < 2; i++) { g.sfReady(s, p); assert(give(p, { [FOOD]: 16 })); day(1) }
  p.told.length = 0; g.sfTable(s, p)
  assert(told(p, 'step') && p.items['create:brass_casing'] == 2 && p.rep == 2, 'no thanks after three days')
  g.sfTable(s, p); assert(p.items['create:brass_casing'] == 2 && p.rep == 2, 'thanked twice')
  // the packager is gone: the machine works for nobody
  g.sfLoad(s); const st = farm(); delete w.blocks[`4,${GROUND},4`]
  run(4, i => { m2.x = 6 + i }); assert.strictEqual(farm().work, st.work, 'a farm without its packager')
  g.sfReset(s, p); assert(g.sfLoad(s).open && !g.sfLoad(s).farms.length)
  g.sfSwitch(s, p, false); looks = 0; run(3); assert.strictEqual(looks, 0)
  assert(!Object.keys(p.items).some(id => /solari/.test(id)), 'solaris')
  assert.deepStrictEqual(w.bad, [])
}

rules(engine()); texts(); play()
const RULE_DEFECTS = {
  'work without end': 'sfWork = farm => { farm.work++; return true }',
  'the day is never counted': 'sfTake = (old => (st, farm, uid, got, day) => { old(st, farm, uid, got, day); farm.sent = 0 })(sfTake)',
  'the store has no floor': 'SF.store = 1e9',
  'water is free': 'SF.perWater = 1e9',
  'the soil lasts for ever': 'sfTake = (old => (st, farm, uid, got, day) => { old(st, farm, uid, got, day); farm.soil += got.rations })(sfTake)',
  'all the days away are eaten': 'sfEat = (old => (st, day) => { const n = st.day < 0 ? 1 : day - st.day; let r = null; for (let i = 0; i < Math.min(n, 9); i++) { st.day = day - 1; r = old(st, day) } return r })(sfEat)',
  'thanks without end': 'sfDue = (old => (st, uid) => { const l = old(st, uid); st.who[uid].steps = 0; return l })(sfDue)',
  'two farms on one machine': 'SF.apart = 1',
  'the gift feeds the sietch': `SF_STEPS[0].gift = { 'minecraft:bread': 64 }`
}
const GAME_DEFECTS = {
  'open from the start': 'sfLoad = (old => s => Object.assign(old(s), { open: true }))(sfLoad)',
  'a still machine is paid': 'SF.moved = 0',
  'the field is not looked at': 'sfOnField = () => true',
  'nothing is ever seen at work': 'sfWorking = () => false',
  'the cistern keeps its water': 'SROOM.bucket = 0; sroomBuckets = () => 20',
  'the parcel is taken when refused': `sfJudge = (old => (...a) => { const r = old(...a); return r.why ? { why: '', rations: 8, soil: 0, buckets: 1 } : r })(sfJudge)`,
  'the sun is no matter': 'CampHeightmap = {}; sfRecord = (old => (st, u, d, at) => old(st, u, d, at))(sfRecord); Number = x => typeof x == "number" && x == 65 ? 99 : +x',
  'the meal comes again and again': `sfShare = () => ''`
}
// the guide says the numbers of the rules, in every language (tools/sietchfarm_guide.py)
{
  const fs = require('fs'), path = require('path'), guide = path.join(__dirname, '..', 'server/kubejs/assets/dune/patchouli_books/guide')
  const c = require('vm').createContext({ console })
  require('vm').runInContext(fs.readFileSync(path.join(__dirname, '..', 'server/kubejs/server_scripts/dune_sietchfarm_engine.js'), 'utf8') + '\n;this.R = { SF, SF_STEPS }', c)
  const langs = fs.readdirSync(guide).filter(l => fs.existsSync(path.join(guide, l, 'entries/fremen.json')))
  assert(langs.length == 11, 'eleven guides')
  langs.forEach(l => {
    const pages = JSON.parse(fs.readFileSync(path.join(guide, l, 'entries/fremen.json'), 'utf8')).pages
    const text = a => (pages.filter(p => p.anchor == a)[0] || { text: '' }).text.replace(/\$\([^)]*\)/g, ' ')
    const has = (a, n) => assert((text(a).match(/\d+/g) || []).indexOf(String(n)) >= 0, `the guide ${l} says ${n}`)
    has('sietchfarm', c.R.SF.box); has('sietchfarm', c.R.SF.day); has('sietchfood', c.R.SF.perSoil); has('sietchfood', c.R.SF.eats)
    c.R.SF_STEPS.forEach(q => has('sietchfood', q.days))
    assert(text('sietchfood').indexOf(c.R.SF.address) >= 0, `the guide ${l} says the address`)
  })
}
const seen = (what, fn) => { let why = null; try { fn() } catch (err) { why = err } assert(why, 'defect not seen: ' + what); if (process.env.SHOW) console.log(what + ' -> ' + String(why.message).split('\n')[0]) }
Object.keys(RULE_DEFECTS).forEach(k => seen(k, () => rules(engine(RULE_DEFECTS[k]))))
Object.keys(GAME_DEFECTS).forEach(k => seen(k, () => play(GAME_DEFECTS[k])))
console.log(`sietchfarm: 11 languages, ${Object.keys(RULE_DEFECTS).length + Object.keys(GAME_DEFECTS).length} defects seen`)
