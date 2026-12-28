// Shuloch, Goygoa and the Citadel: the story leads there and stays playable without them, the maze has one way in and
// one way out, Shuloch holds the stranger and lets go. node tools/test_booksites.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib')
const structure = require('./structure_blocks.js')
const kjs = path.join(__dirname, '..', 'server', 'kubejs')
const read = f => fs.readFileSync(path.join(kjs, f), 'utf8').replace(/\r/g, '')
const json = f => JSON.parse(read('data/dune/' + f + '.json'))

// ---------- the story ----------
const ops = read('server_scripts/dune_ops.js')
const places = ops.slice(ops.indexOf('function opsFind('), ops.indexOf('// ---------- what the mission puts'))
const entry = (file, name) => read('server_scripts/' + file).split('\n').filter(l => l.indexOf('  ' + name + ': {') == 0)[0].trim().replace(/,\s*(\/\/.*)?$/, '')
const data = 'Object.assign(OPS_PLACES, {' + [entry('dune_story_c6.js', 'e4_goygoa'), entry('dune_story_c6.js', 'e4_sareer'), entry('dune_story_n1.js', 'n3_shuloch')].join(',') + '});'

// world: what /locate would answer, by structure name; nothing in an older world
function go(source, name, world) {
  const ctx = vm.createContext({ Math, Object, Array, Number, console, OPS_PLACES: {}, OPS_SEARCH: 8, OPS_ARRAKIS: 'dune:arrakis',
    DV_PLANETS: { arrakis: { dim: 'dune:arrakis', x: 0, z: 0 } }, ArkRegistries: { STRUCTURE: 0 }, ArkRL: { parse: x => x },
    ArkTagKey: { create: (r, n) => n }, ArkPos: function (x, y, z) { this.x = x; this.z = z }, opsSteps: () => [{ place: name }] })
  vm.runInContext(data + source + ';opsAround = (s, dim, x, z, near) => ({ dim: dim, x: x + near, z: z, drawn: true })', ctx)
  const level = { findNearestMapStructure: n => {
    const at = world[n.replace('dune:', '')]
    return at ? { getX: () => at[0], getZ: () => at[1] } : null
  } }
  return ctx.opsPlaces({ getLevel: () => level }, { x: 0, y: 70, z: 0 }, {})[name]
}
function story(source) {
  Array.from([['n3_shuloch', 'bks_shuloch'], ['e4_sareer', 'bks_citadel'], ['e4_goygoa', 'bks_goygoa']]).forEach(c => {
    const name = c[0], there = c[1]
    let at = go(source, name, { [there]: [600, -300] })
    assert.deepStrictEqual([at.x, at.z], [600, -300], name + ' does not lead to ' + there)
    at = go(source, name, { [there]: [9000, 100] })
    assert(!(at.x == 9000), name + ' sends the player too far')
    at = go(source, name, {})
    assert(at && at.drawn, name + ' is blocked in a world without the place')
  })
  const at = go(source, 'e4_goygoa', { fremen_ruins: [400, 300] })
  assert.deepStrictEqual([at.x, at.z], [400, 300], 'a world without Goygoa does not get the ruins')
}
story(places)
const line = places.split('\n').filter(l => l.indexOf('def.within && !def.or') >= 0)[0]
assert(line, 'no line that drops a far building in dune_ops.js')
assert.throws(() => story(places.replace(line, '')), /too far/)

// ---------- the buildings ----------
const PASS = /air$|globe|lantern|lectern/
// the openings of the maze at the level of the ground: groups of cells reached from the archive
function openings(at) {
  const G = 9, size = structure('bks_citadel').size
  let start = null
  for (let x = 0; x < size[0]; x++) for (let z = 0; z < size[2]; z++) if (at(x, 4, z) == 'minecraft:chest') start = [x, 5, z]
  assert(start, 'no archive chest in the maze')
  const seen = new Set([start.join()]), todo = [start], tops = []
  for (let i = 0; i < todo.length; i++) {
    const c = todo[i]
    if (c[1] == G) { tops.push(c); continue }
    Array.from([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]).forEach(d => {
      const n = [c[0] + d[0], c[1] + d[1], c[2] + d[2]]
      if (!seen.has(n.join()) && PASS.test(at(n[0], n[1], n[2]) || 'rock')) { seen.add(n.join()); todo.push(n) }
    })
  }
  const groups = []
  tops.forEach(c => {
    const near = groups.filter(g => g.some(o => Math.abs(o[0] - c[0]) + Math.abs(o[2] - c[2]) == 1))
    const g = [c].concat(...near)
    near.forEach(o => groups.splice(groups.indexOf(o), 1))
    groups.push(g)
  })
  return groups
}
const citadel = structure('bks_citadel')
assert.strictEqual(openings(citadel.at).length, 2, 'the maze wants one way in and one way out')
// the defect put back: a third shaft
assert.strictEqual(openings((x, y, z) => (y >= 6 && y <= 9 && x == 13 && z == 12 ? 'minecraft:air' : citadel.at(x, y, z))).length > 2, true, 'a third way is not seen')

Array.from(['shuloch', 'goygoa', 'citadel']).forEach(n => {
  const raw = zlib.gunzipSync(fs.readFileSync(path.join(kjs, 'data/dune/structure/bks_' + n + '.nbt')))
  assert(raw.includes('bks_heart_' + n), n + ': no heart marker')
  assert(!raw.includes('dune_spawn'), n + ': dune_camps.js would sweep its markers')
  assert.deepStrictEqual(json('worldgen/structure_set/bks_' + n).structures.map(s => s.structure), ['dune:bks_' + n])
  assert.strictEqual(json('worldgen/structure_set/bks_' + n).placement.type, 'dune_creatures:one_site', n + ': not one per world')
  assert.deepStrictEqual(json('tags/worldgen/structure/bks_' + n).values, ['dune:bks_' + n])
})

// ---------- the words ----------
const hold = read('server_scripts/dune_booksites.js')
const keys = new Set(['dune.bks.seen.shuloch', 'dune.bks.seen.goygoa', 'dune.bks.seen.citadel'])
Array.from(hold.matchAll(/TR\('(bks\.[a-z]+)'\)/g)).forEach(m => keys.add('dune.' + m[1]))
Array.from(['shuloch', 'goygoa', 'citadel', 'citadel_archive']).forEach(n => Array.from(read('data/dune/loot_table/chests/bks_' + n + '.json').matchAll(/dune\.bks\.[a-z0-9.]+/g)).forEach(m => keys.add(m[0])))
const langs = fs.readdirSync(path.join(kjs, 'assets/dune/lang'))
assert.strictEqual(langs.length, 11)
langs.forEach(f => keys.forEach(k => assert(JSON.parse(read('assets/dune/lang/' + f))[k], f + ': ' + k)))

// ---------- the hold of Shuloch ----------
function shuloch(source) {
  const on = {}, world = { away: 0, story: null }, said = []
  const capture = name => ({ tick: f => { on.tick = f }, rightClicked: (b, f) => { on.pay = f }, death: (t, f) => { on.death = f } })
  const p = { username: 'a', x: 0, z: 0, level: { dimension: 'dune:arrakis' }, persistentData: {}, mainHandItem: { count: 1 },
    isCreative: () => false, isSpectator: () => false, tell: t => said.push(t.key) }
  const s = { tickCount: 33, players: [p], runCommandSilent: c => { if (c.indexOf(' run tp ') > 0) world.away = 0 } }
  const ctx = vm.createContext({ Math, Number, String, ServerEvents: capture(), BlockEvents: capture(), EntityEvents: capture(),
    TR: k => ({ key: k, color() { return this } }), dvKeyOfDim: () => 'arrakis', garde: () => '', FREM: () => '',
    resultat: (srv, c) => { const m = c.match(/bks_heart_shuloch,distance=\.\.(\d+)/); return m && world.away <= Number(m[1]) ? 1 : 0 },
    opsLoad: () => ({ run: world.story }), opsLive: d => !!d.run, opsFar: (q, at) => at.far })
  vm.runInContext(source, ctx)
  const tick = () => { s.tickCount += 40; on.tick({ server: s }) }
  const use = id => on.pay({ player: p, hand: 'MAIN_HAND', item: { id: id }, server: s })

  world.away = 5; tick()
  assert(p.persistentData.bksHeld, 'the stranger walks free')
  world.away = 30; tick()
  assert.strictEqual(world.away, 0, 'the held stranger is not brought back')
  use('minecraft:stick')
  assert(p.persistentData.bksHeld, 'anything pays')
  use('dune:literjon')
  assert(!p.persistentData.bksHeld && p.mainHandItem.count == 0, 'water does not pay')
  tick()
  assert(!p.persistentData.bksHeld, 'held again after paying')

  p.persistentData = {}; world.away = 5; tick()
  for (let i = 0; i < 151; i++) tick()
  assert(!p.persistentData.bksHeld, 'held for good')

  p.persistentData = {}; world.story = { places: { n3_shuloch: { far: 10 } } }; tick()
  assert(!p.persistentData.bksHeld, 'the story holds its own messenger')
}
shuloch(hold)
assert.throws(() => shuloch(hold.replace('>= BKS_PATIENCE', '>= 1e9')), /held for good/)
assert.throws(() => shuloch(hold.replace('if (near(\'..\' + BKS_WARD)) return', 'return')), /not brought back/)

console.log('test_booksites: OK')
