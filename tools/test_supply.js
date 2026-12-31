// Supply under fire (dune_supply_engine.js, dune_supply.js): node tools/test_supply.js
// 1. the rules  2. the front on a false server: closed, by hand, barrel, air, relief waves, ambush  3. injected defects:
// each must be seen (SHOW=1 prints by which check)
const assert = require('assert'), vm = require('vm')
const { makeWorld, Entity, boot, player, seconds, tagged, read, DIM } = require('./fake_game.js')
const eq = (a, b, m) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b, m)
const BREAD = 'minecraft:bread', WATER = 'legendarysurvivaloverhaul:purified_water_bottle', POWDER = 'minecraft:gunpowder', SHEET = 'create:iron_sheet'

function rules(defect) {
  const c = vm.createContext({})
  vm.runInContext(['dune_war_engine.js', 'dune_front_engine.js', 'dune_createlife_engine.js', 'dune_supply_engine.js'].map(read).join('\n') + '\n' + (defect || '') +
    ';this.R = { SUP, SUP_LOADS, FRONT_SQUADS, FRONT_ARMY, supFits, supLoad, supDone, supMissing, supTake, supCalled, supMen, supMeets, supFoes, supSpot }', c)
  const R = c.R, op = n => ({ n: n, diff: 'standard', posts: 3, squads: [] })
  const solo = R.supLoad(op(1), 0), four = R.supLoad(op(4), 0)
  assert(solo[BREAD] > 0 && solo[WATER] > 0 && four[BREAD] > solo[BREAD], 'more players, more goods')
  Object.keys(four).forEach(id => assert(R.supLoad(Object.assign(op(8), { diff: 'harsh' }), 0)[id] <= 9 * 64, 'a load fits in a parcel: nine stacks'))
  assert(!R.supFits({ posts: 0 }) && !R.supFits(null) && R.supFits(op(1)), 'only a front that holds posts')
  const f = op(1), take = (goods, address) => R.supTake(f, { address: address || 'front', goods: goods })
  assert.strictEqual(R.supTake(f, null).why, 'address'); assert.strictEqual(take(solo, 'town').why, 'address')
  assert.strictEqual(take({ [BREAD]: 1, 'minecraft:dirt': 1 }).why, 'goods', 'a thing not asked'); assert.strictEqual(take({ [BREAD]: 640 }).why, 'goods', 'too much')
  assert.strictEqual(f.sup, undefined, 'a refused parcel leaves nothing')
  eq(take({ [BREAD]: 1 }), { why: '', full: [] }); assert.strictEqual(R.supMissing(f, 0)[BREAD], solo[BREAD] - 1)
  assert(!R.supDone(f, 0)); eq(take(R.supMissing(f, 0)).full, ['rations'], 'in two parcels'); assert(R.supDone(f, 0) && !R.supDone(f, 1))
  assert.strictEqual(take({ [BREAD]: 1 }).why, 'goods', 'a full load takes no more')
  const both = op(1); eq(R.supTake(both, { address: 'front', goods: Object.assign({}, solo, R.supLoad(both, 1)) }).full, ['rations', 'arms'], 'one parcel for both')
  eq([0, 1, 2, 3, 4].map(R.supCalled), [-1, -1, 0, 1, -1])
  // the ambush: two in all, none for a load already there
  assert(R.supMeets(f)); f.sup.met = 1; assert(!R.supMeets(f)); assert(R.supMeets(op(1))); assert(!R.supMeets(both))
  eq([1, 2, 4, 9].map(R.supFoes), [3, 4, 6, 6])
  assert(!R.supSpot({ x: 20, z: 0 }, { x: 0, z: 0 }) && !R.supSpot({ x: 400, z: 0 }, { x: 0, z: 0 }))
  eq(R.supSpot({ x: 100, z: 0 }, { x: 0, z: 0 }), { x: 70, z: 0 }, 'between the carrier and the depot')
  // the places of the relief
  const kind = 'atreides', full = R.FRONT_SQUADS[kind], sq = men => ({ id: 1, kind: kind, men: men, post: 0 })
  assert.strictEqual(R.supMen(op(1)).how, 'squad')
  const hurt = Object.assign(op(1), { squads: [sq([full[0]]), sq([])] }), m = R.supMen(hurt)
  assert.strictEqual(m.how, 'fill'); eq(m.list.map(x => x.troop), [full[1], full[2], full[0]])
  assert.strictEqual(R.supMen(Object.assign(op(1), { squads: [1, 2, 3, 4].map(() => sq(full.slice())) })).how, 'care', 'never above the army')
}

function texts() {
  const en = JSON.parse(read('../assets/dune/lang/en_us.json')), keys = Object.keys(en).filter(k => k.startsWith('dune.sup.'))
  assert(keys.length == 22, 'texts: ' + keys.length)
  ;['de_de', 'es_es', 'fr_fr', 'it_it', 'ja_jp', 'ko_kr', 'pl_pl', 'pt_br', 'ru_ru', 'zh_cn'].forEach(l => {
    const t = JSON.parse(read('../assets/dune/lang/' + l + '.json')), holes = x => (x.match(/%\d\$s/g) || []).sort().join()
    keys.forEach(k => assert(t[k] && t[k] != en[k] && holes(t[k]) == holes(en[k]), l + ' ' + k))
  })
}

// the entry of the guide says the numbers of the rules, in every language (tools/front_guide.py)
function guide() {
  const fs = require('fs'), dir = require('path').join(__dirname, '../server/kubejs/assets/dune/patchouli_books/guide')
  const c = vm.createContext({})
  vm.runInContext(['dune_war_engine.js', 'dune_front_engine.js', 'dune_supply_engine.js'].map(read).join('\n') + ';this.R = { SUP, FRONT_DAYS, FRONT_HIRE }', c)
  const R = c.R, langs = fs.readdirSync(dir).filter(l => fs.existsSync(dir + '/' + l + '/entries/front.json'))
  assert.strictEqual(langs.length, 11, 'the front in the guide in 11 languages')
  langs.forEach(l => {
    const pages = JSON.parse(fs.readFileSync(dir + '/' + l + '/entries/front.json', 'utf8')).pages
    const said = a => pages.filter(p => p.anchor == a)[0].text.replace(/\$\([^)]*\)/g, ' ')
    ;[['front', [R.FRONT_DAYS, R.FRONT_HIRE]], ['supply', [R.SUP.close, R.SUP.sight]]].forEach(([a, ns]) =>
      ns.forEach(n => assert((said(a).match(/\d+/g) || []).indexOf(String(n)) >= 0, l + ' ' + a + ': the guide says ' + n)))
    assert(said('supply').indexOf(' ' + R.SUP.address + ' ') > 0, l + ': the address')
  })
}

const FILES = ['dune_convoy_engine.js', 'dune_outpost_engine.js', 'dune_company_engine.js', 'dune_war_engine.js', 'dune_createlife_engine.js', 'dune_supply_engine.js', 'dune_front_engine.js', 'dune_wargoods_engine.js',
  'dune_field.js', 'dune_front.js', 'dune_convoy.js', 'dune_outpost.js', 'dune_company.js', 'dune_wargoods.js', 'dune_supply.js']
const NAMES = ['SUP', 'SUP_LOADS', 'supMem', 'supCard', 'supSwitch', 'supFill', 'supMeet', 'supLoad', 'supMissing', 'supDone', 'frontForceOpen', 'frontCard', 'frontNextWave', 'frontMem', 'frontMen', 'warGet', 'warPut']
function play(defect) {
  const w = makeWorld(7), parcels = {}, towns = []
  let count = 0
  // a parcel: an item whose id is known here
  const parcel = (goods, address) => { const id = 'create:cardboard_package_' + ++count; parcels[id] = { goods: goods, address: address || 'front' }; return id }
  const stack = id => ({ id: id || 'minecraft:air', n: id ? 1 : 0, isEmpty() { return this.n <= 0 }, getCount() { return this.n }, shrink(k) { this.n -= k } })
  const contents = st => { const g = parcels[st.id].goods, ids = Object.keys(g); return { getSlots: () => ids.length, getStackInSlot: i => ({ id: ids[i], isEmpty: () => false, getCount: () => g[ids[i]] }) } }
  Object.defineProperty(Entity.prototype, 'level', { configurable: true, get() { return { server: this.w.server } } })
  const run = {}
  const extra = {
    Java: { loadClass: n => /BlockPos/.test(n) ? function (x, y, z) { this.x = x; this.y = y; this.z = z } : { getInstance: () => ({ getColonies: () => [] }) } },
    AABB: { of: (a, b, c, d, e, f) => [a, b, c, d, e, f] }, CRS_CLEAR: 110, crsTowns: () => towns, ctItem: id => ({ translate: id }),
    clParcel: st => !st || st.isEmpty() || !parcels[st.id] ? null : { address: parcels[st.id].address, goods: parcels[st.id].goods },
    opsLoaded: (s, o) => w.loaded(o.x, o.z), opsSoldiers: (s, dim, tag) => w.entities.filter(e => e.alive && e.tags.contains(tag))
  }
  const api = boot(w, FILES, NAMES, extra), g = api.g, s = api.s
  s.getLevel().getEntitiesWithin = b => w.entities.filter(e => e.x >= b[0] && e.x <= b[3] && e.y >= b[1] && e.y <= b[4] && e.z >= b[2] && e.z <= b[5])
  if (defect) vm.runInContext(defect, api.ctx)
  const p = player(w, 'p0', 1000, 1000)
  p.server = s; p.hand = stack(null); p.bag = []
  Object.defineProperty(p, 'mainHandItem', { get: () => p.hand })
  p.inventory = { getContainerSize: () => 5, getItem: i => i == 0 ? p.hand : stack(p.bag[i - 1]) }
  const told = k => { const yes = p.told.indexOf('sup.' + k) >= 0; p.told.length = 0; return yes }
  const said = k => { const yes = w.said.indexOf('sup.' + k) >= 0; w.said.length = 0; return yes }
  const f = () => g.warGet(s).front
  let site
  const open = () => {
    g.frontForceOpen(s, p, 'atreides', 'imperial_basin'); seconds(w, api, 3)
    site = JSON.parse(w.data.dune_front_site); p.x = site.x; p.z = site.z; seconds(w, api, 6)
    site = JSON.parse(w.data.dune_front_site)
  }
  const depot = () => w.blocks[[site.x, site.y, site.z].join()]
  const click = () => {
    let stop = false
    const e = { player: p, server: s, hand: 'MAIN_HAND', item: p.hand, level: s.getLevel(), block: api.blockAt(site.x, site.y, site.z), cancel: () => { stop = true } }
    e.block.level = { dimension: DIM }
    api.on['BlockEvents.rightClicked'].forEach(a => { if (!stop) a[a.length - 1](e) })
    return stop
  }
  const wave = n => {
    g.frontMem.bat = { wave: n - 1, gunT: 0, mark: 1, b: { n: 1, mult: 1 }, ids: [p.uuid] }
    g.frontNextWave(s, g.warGet(s), tagged(w, 'dune_front_ours')); g.frontMem.bat = null
  }
  const foes = () => tagged(w, 'sup_foe').length

  // closed: a parcel stays a parcel, the waves of the front are as before
  open()
  assert(depot() && depot().id == 'minecraft:barrel', 'the depot of the front is a barrel')
  p.hand = stack(parcel(g.supLoad(f(), 0))); w.said.length = 0
  click(); seconds(w, api, 5); assert.strictEqual(f().sup, undefined, 'closed, and it takes parcels'); assert.strictEqual(p.hand.n, 1)
  g.supCard(s, p); assert(told('closed')); g.frontCard(s, p); assert(!told('line'), 'closed, and shown on the card')
  p.x = site.x + 100; seconds(w, api, 5); assert.strictEqual(foes(), 0, 'closed, and there is an ambush')
  p.x = site.x; wave(2); assert(!said('lost') && g.frontMen(f()) == 0)

  // open: by hand
  g.supSwitch(s, p, true); assert(told('on')); g.frontCard(s, p); assert(told('line'))
  g.supCard(s, p); assert(told('wants'))
  p.hand = stack(parcel({ [BREAD]: 1 }, 'home')); assert(click()); assert(told('no.address') && p.hand.n == 1)
  p.hand = stack(parcel({ 'minecraft:dirt': 1 })); assert(click()); assert(told('no.goods') && p.hand.n == 1, 'a refused parcel is lost')
  p.hand = stack(parcel({ [BREAD]: 2 })); assert(click()); assert(told('taken') && p.hand.n == 0, 'taken, and still in the hand')
  assert.strictEqual(f().sup.got[BREAD], 2)

  // by train: the barrel of the depot. What is not for the front stays there
  const chest = depot().box, other = parcel({ [BREAD]: 1 }, 'home')
  chest.slots[0] = { id: other, n: 1 }; chest.slots[3] = { id: parcel(g.supMissing(f(), 0)), n: 1 }
  p.rep = 0; seconds(w, api, 3)
  assert(g.supDone(f(), 0) && !chest.slots[3], 'the parcel in the barrel is not taken'); assert(chest.slots[0], 'the parcel of another is taken')
  assert(told('full') && p.rep == 1, 'the thanks of the House')
  seconds(w, api, 6); assert.strictEqual(f().sup.got[BREAD], g.supLoad(f(), 0)[BREAD], 'a parcel is counted once')

  // the relief: a first squad, then nothing for the wave without its parcels
  w.said.length = 0; let men = g.frontMen(f())
  wave(1); assert(!said('relief.squad') && !said('lost'), 'the first wave calls nobody')
  wave(2); assert(said('relief.squad')); assert.strictEqual(g.frontMen(f()), men + 3); assert.strictEqual(tagged(w, 'dune_front_ours').length, men + 3, 'written, and nobody in the field')
  wave(3); assert(said('lost')); assert.strictEqual(g.frontMen(f()), men + 3, 'a relief for nothing')

  // under fire: a carrier on the ground, near the front. Once, and not in the air, in a creative hand, near a town, in peace
  p.hand = stack(null); p.bag = [parcel(g.supMissing(f(), 1))]
  const try_ = (why, set, back) => { set(); seconds(w, api, 4); assert.strictEqual(foes(), 0, why); back() }
  p.x = site.x + 100; p.z = site.z
  try_('in the air', () => { p.y += 60 }, () => { p.y -= 60 })
  try_('creative', () => { p.isCreative = () => true }, () => { p.isCreative = () => false })
  try_('near a town', () => { towns.push([site.x, site.z]) }, () => { towns.length = 0 })
  try_('in peace', () => { w.peaceful = true }, () => { w.peaceful = false })
  try_('without a parcel', () => { p.held = p.bag; p.bag = [] }, () => { p.bag = p.held })
  try_('far away', () => { p.x += 300 }, () => { p.x -= 300 })
  p.told.length = 0; seconds(w, api, 3); assert.strictEqual(foes(), 3, 'nobody waits for the carrier'); assert(told('ambush'))
  seconds(w, api, 2); assert(p.tags.has('dune_front_fighter'), 'the ambush does not aim at the carrier')
  assert.strictEqual(tagged(w, 'dune_front_theirs').length, tagged(w, 'dune_front_theirs').filter(e => !e.tags.contains('sup_foe')).length, 'they count in the battle')
  tagged(w, 'sup_foe').forEach(e => { e.discard() }); seconds(w, api, 10); assert.strictEqual(foes(), 0, 'a second ambush for the same load')
  assert(!p.tags.has('dune_front_fighter'), 'still a target after the ambush')
  assert.strictEqual(g.supMem.foes.length, 0)

  // by air: a parcel lying beside the depot
  p.x = site.x
  const en = new Entity(w, 'create:package', site.x + 6, site.y, site.z); const box = stack(p.bag[0]); en.getBox = () => box; p.bag = []
  w.entities.push(en); seconds(w, api, 3); assert(g.supDone(f(), 1) && !en.alive, 'a dropped parcel is left there')
  // holes are filled before a new squad
  { const st = g.warGet(s); st.front.squads[0].men = st.front.squads[0].men.slice(0, 1); g.warPut(s, st) }
  men = g.frontMen(f()); w.said.length = 0; wave(3); assert(said('relief.fill')); assert.strictEqual(g.frontMen(f()), men + 2)

  // the ambush of an operator, and its end: time, then the switch
  open(); w.data.dune_front_site = JSON.stringify(site); p.x = site.x + 100
  g.supMeet(s, p); assert.strictEqual(foes(), 3); seconds(w, api, 250); assert.strictEqual(foes(), 0, 'they stay for ever')
  g.supFill(s, p); assert(g.supDone(f(), 0) && !g.supDone(f(), 1))
  g.supMem.foes = []; { const st = g.warGet(s); st.front.sup = null; g.warPut(s, st) }
  g.supMeet(s, p); assert.strictEqual(foes(), 3); g.supSwitch(s, p, false); assert.strictEqual(foes(), 0, 'off, and they stay')
  // one of the ambush that comes back after a restart
  const back = new Entity(w, tagged(w, 'none')[0] || 'dune_creatures:' + vm.runInContext('FRONT_FOES[Object.keys(FRONT_CHIEFS)[0]][0]', api.ctx), 0, 60, 0, ['sup_foe'])
  api.join(back); assert(!back.alive, 'the ambush of another day comes back')
  assert.deepStrictEqual(w.bad, [])
}

rules(); texts(); guide(); play()
const RULE_DEFECTS = {
  'any address': 'SUP.address = "town"',
  'anything is taken': 'clAdd = (o, part, goods) => Object.assign({}, part, goods)',
  'the first wave calls the relief': 'SUP.first = 1',
  'the army has no limit': 'supMen = f => ({ list: [], how: "squad" })',
  'ambush after ambush': 'supDone = () => false',
  'the ambush in the depot': 'SUP.ahead = 90'
}
const GAME_DEFECTS = {
  'open by default': 'supOn = () => true',
  'the parcel stays in the hand': 'clParcel = (old => st => { let q = old(st); if (st) st.shrink = () => {}; return q })(clParcel)',
  'the barrel is not read': 'supCollect = () => {}',
  'the air is not read': 'SUP.drop = 1',
  'relief without goods': 'supDone = () => true',
  'relief only on paper': 'frontStand = () => {}',
  'the holes stay empty': 'frontSummon = () => {}; supMen = () => ({ list: [], how: "care" })',
  'nobody is ambushed': 'supAmbush = () => false',
  'the ambush only looks': 'supHunted = () => false',
  'a target for ever': 'fieldPeace = () => {}',
  'fliers are ambushed': 'SUP.high = 999',
  'the ambush never leaves': 'SUP.life = 1e9',
  'towns are not spared': 'crsTowns = () => []',
  'a parcel of another': 'supTake = (old => (f, q) => old(f, q && { address: "front", goods: q.goods }))(supTake)'
}
const seen = (what, fn) => { let why = null; try { fn() } catch (err) { why = err } assert(why, 'defect not seen: ' + what); assert(!/constant variable|is not defined/.test(why.message), 'broken defect: ' + what); if (process.env.SHOW) console.log(what + ' -> ' + String(why.message).split('\n')[0]) }
Object.keys(RULE_DEFECTS).forEach(k => seen(k, () => rules(RULE_DEFECTS[k])))
Object.keys(GAME_DEFECTS).forEach(k => seen(k, () => play(GAME_DEFECTS[k])))
console.log(`supply: 11 languages, ${Object.keys(RULE_DEFECTS).length + Object.keys(GAME_DEFECTS).length} defects seen`)
