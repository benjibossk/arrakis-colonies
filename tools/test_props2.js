// Second lot of props: the models and their textures, the lang keys, and the rules of dune_props2.js
// run in node with small stand-ins for the game. Usage: node tools/test_props2.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const K = path.join(__dirname, '..', 'server', 'kubejs')
const read = f => fs.readFileSync(path.join(K, f), 'utf8').replace(/^\uFEFF/, '')
const A = 'assets/dune/'

// models in relief, never the flat icon again
for (const m of ['item/poison_vial', 'item/wkd_baliset', 'item/baradye_pistol', 'item/cutteray', 'item/sapho', 'item/filmbook',
  'block/dew_collector', 'block/dew_collector_night']) {
  const j = JSON.parse(read(A + 'models/' + m + '.json'))
  assert(j.elements.length >= 15 && j.elements.length < 60, m + ': boxes')
  for (const t of Object.values(j.textures)) assert(fs.existsSync(path.join(K, A, 'textures', t.split(':')[1] + '.png')), m + ': ' + t)
  for (const v of ['gui', 'ground', 'firstperson_righthand', 'thirdperson_righthand']) assert(j.display[v], m + ': ' + v)
}

const code = read('server_scripts/dune_props2.js')
const keys = ['item.dune.filmbook', 'block.dune.dew_collector', 'block.dune.dew_collector_night']
  .concat(['lesson', 'dew.dry', 'dew.noplant', 'dew.empty', 'dew.enough', 'dew.drop', 'sapho.lips', 'sapho.crash'].map(k => 'dune.props2.' + k))
  .concat(code.match(/wks\.[a-z]+\.p\d/g).map(k => 'dune.' + k))
for (const l of ['en_us', 'fr_fr', 'de_de', 'es_es', 'it_it', 'pt_br', 'pl_pl', 'ru_ru', 'ja_jp', 'ko_kr', 'zh_cn']) {
  const lang = JSON.parse(read(A + 'lang/' + l + '.json'))
  for (const k of keys) assert(lang[k], l + ': ' + k)
}
assert(read('server_scripts/dune_war.js').includes('saphoPrice(p)'), 'dune_war.js calls the price of sapho')

// ---------- the rules ----------
const on = {}, later = [], said = []
const hook = name => (id, fn) => { on[name + ' ' + id] = fn }
const data = () => { const d = {}; return { getInt: k => d[k] || 0, putInt: (k, v) => { d[k] = v } } }
let clock = 0, water = 0
const blocks = {}
const level = { dimension: 'minecraft:overworld', getBlock: (x, y, z) => ({ id: blocks[[x, y, z]] || 'minecraft:air' }) }
const server = { persistentData: data(), overworld: () => ({ dayTime: () => clock }), players: [], scheduleInTicks: (t, fn) => later.push(fn) }
level.server = server
const player = () => {
  const p = { username: 'a', level, server, x: 0, y: 0, z: 0, persistentData: data(), effects: [], given: [], isCreative: () => false,
    isAlive: () => true, give: i => p.given.push(i), tell: m => said.push(m), setStatusMessage: m => said.push(m),
    potionEffects: { add: id => p.effects.push(id) } }
  return p
}
const text = key => ({ key, color: () => key })
vm.runInNewContext(code, { global: { dewHooks: {} }, TR: text, Item: { of: id => id }, soundAt: () => {}, hydrate: () => water++,
  playerNamed: (s, n) => s.players.find(q => q.username === n), ItemEvents: { rightClicked: hook('item') },
  BlockEvents: { rightClicked: hook('block'), broken: hook('broken') }, ServerEvents: { recipes: () => {} },
  exportHooks: null }, { filename: 'dune_props2.js' })

const click = (p, at, item) => {
  said.length = 0
  on['block dune:dew_collector']({ player: p, hand: 'MAIN_HAND', block: { x: at, y: 0, z: 0 }, cancel: () => {},
    item: { id: item, count: 1, isEmpty: () => item == 'minecraft:air' } })
  return said[said.length - 1]
}
const a = player()
server.players.push(a)
clock = 6000
assert.strictEqual(click(a, 0, 'minecraft:glass_bottle'), 'props2.dew.dry')
clock = 23500
assert.strictEqual(click(a, 0, 'minecraft:glass_bottle'), 'props2.dew.noplant')
for (let x = 0; x < 6; x++) blocks[[x * 10 + 2, 0, 0]] = 'dune:wkd_creosote'
assert.strictEqual(click(a, 0, 'minecraft:glass_bottle'), 'props2.dew.drop')
assert.deepStrictEqual(a.given, ['legendarysurvivaloverhaul:purified_water_bottle'])
clock = 24000 + 1000 // the same dawn, past midnight of the day count
assert.strictEqual(click(a, 0, 'minecraft:glass_bottle'), 'props2.dew.empty')
for (let x = 1; x < 4; x++) assert.strictEqual(click(a, x * 10, 'minecraft:glass_bottle'), 'props2.dew.drop')
assert.strictEqual(click(a, 40, 'minecraft:glass_bottle'), 'props2.dew.enough')
clock = 48000 - 200 // next dawn
assert.strictEqual(click(a, 0, 'minecraft:air'), 'props2.dew.drop')
assert.strictEqual(water, 1)

// filmbook: six lessons, then over again
const read6 = []
for (let i = 0; i < 7; i++) { said.length = 0; on['item dune:filmbook']({ player: a, cancel: () => {} }); read6.push(said[1]) }
assert.strictEqual(new Set(read6).size, 6)
assert.strictEqual(read6[6], read6[0])

// sapho: the body pays later, and at once on a second dose the same day
const ctx = { global: { dewHooks: {} }, TR: text, playerNamed: () => a, soundAt: () => {}, ItemEvents: { rightClicked: () => {} },
  BlockEvents: { rightClicked: () => {}, broken: () => {} }, ServerEvents: { recipes: () => {} } }
vm.createContext(ctx)
vm.runInContext(code, ctx)
a.effects.length = 0; later.length = 0
ctx.saphoPrice(a)
assert.deepStrictEqual(a.effects, [])
later.shift()()
assert.deepStrictEqual(a.effects, ['minecraft:hunger', 'minecraft:mining_fatigue'])
a.effects.length = 0
ctx.saphoPrice(a)
assert.deepStrictEqual(a.effects, ['minecraft:nausea'])

console.log('test_props2 OK')
