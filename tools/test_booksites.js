// Shuloch, Goygoa and the Citadel: the story leads there and stays playable without them, the maze has one way in and
// one way out, Shuloch holds the stranger and lets go; one walks in and out of every place without a jump.
// node tools/test_booksites.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib')
const structure = require('./structure_blocks.js')
const kjs = path.join(__dirname, '..', 'server', 'kubejs')
const read = f => fs.readFileSync(path.join(kjs, f), 'utf8').replace(/\r/g, '')
const json = f => JSON.parse(read('data/dune/' + f + '.json'))

// ---------- the story ----------
const ops = read('server_scripts/dune_ops.js')
const places = ops.slice(ops.indexOf('function opsFind('), ops.indexOf('// ---------- what the mission puts'))
const entry = (file, name) => read('server_scripts/' + file).split('\n').filter(l => l.indexOf('  ' + name + ': {') == 0)[0].trim().replace(/,\s*(\/\/.*)?$/, '')
const data = 'Object.assign(OPS_PLACES, {' + [entry('dune_story_c6.js', 'e4_goygoa'), entry('dune_story_c6.js', 'e4_sareer'), entry('dune_story_n1.js', 'n3_shuloch'), entry('dune_story_c8.js', 'e6_citadel')].join(',') + '});'

// world: what /locate would answer, by structure name; nothing in an older world
function go(source, name, world) {
  const ctx = vm.createContext({ Math, Object, Array, Number, console, OPS_PLACES: {}, OPS_SEARCH: 8, OPS_ARRAKIS: 'dune:arrakis',
    DV_PLANETS: { arrakis: { dim: 'dune:arrakis', x: 0, z: 0 }, kaitain: { dim: 'dune:kaitain', x: 0, z: 0 } }, ArkRegistries: { STRUCTURE: 0 }, ArkRL: { parse: x => x },
    ArkTagKey: { create: (r, n) => n }, ArkPos: function (x, y, z) { this.x = x; this.z = z }, opsSteps: () => [{ place: name }] })
  vm.runInContext(data + source + ';opsAround = (s, dim, x, z, near) => ({ dim: dim, x: x + near, z: z, drawn: true })', ctx)
  const level = { findNearestMapStructure: n => {
    const at = world[n.replace('dune:', '')]
    return at ? { getX: () => at[0], getZ: () => at[1] } : null
  } }
  return ctx.opsPlaces({ getLevel: () => level }, { x: 0, y: 70, z: 0 }, {})[name]
}
function story(source) {
  Array.from([['n3_shuloch', 'bks_shuloch'], ['e4_sareer', 'bks_citadel'], ['e4_goygoa', 'bks_goygoa'], ['e6_citadel', 'bks_junction']]).forEach(c => {
    const name = c[0], there = c[1]
    let at = go(source, name, { [there]: [500, -300] })
    assert.deepStrictEqual([at.x, at.z], [500, -300], name + ' does not lead to ' + there)
    at = go(source, name, { [there]: [9000, 100] })
    assert(!(at.x == 9000), name + ' sends the player too far')
    at = go(source, name, {})
    assert(at && at.drawn, name + ' is blocked in a world without the place')
  })
  const at = go(source, 'e4_goygoa', { fremen_ruins: [400, 300] })
  assert.deepStrictEqual([at.x, at.z], [400, 300], 'a world without Goygoa does not get the ruins')
  const old = go(source, 'e6_citadel', { kaitain_places: [200, 90] })
  assert.deepStrictEqual([old.x, old.z], [200, 90], 'a world without Junction does not get a Kaitain building')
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
assert.strictEqual(openings((x, y, z) => (y >= 6 && y <= 9 && x == 21 && z == 20 ? 'minecraft:air' : citadel.at(x, y, z))).length > 2, true, 'a third way is not seen')

Array.from(['shuloch', 'goygoa', 'citadel', 'junction', 'ix']).forEach(n => {
  const raw = zlib.gunzipSync(fs.readFileSync(path.join(kjs, 'data/dune/structure/bks_' + n + '.nbt')))
  assert(raw.includes('bks_heart_' + n), n + ': no heart marker')
  assert(!raw.includes('dune_spawn'), n + ': dune_camps.js would sweep its markers')
  assert.deepStrictEqual(json('worldgen/structure_set/bks_' + n).structures.map(s => s.structure), ['dune:bks_' + n])
  assert.strictEqual(json('worldgen/structure_set/bks_' + n).placement.type, 'dune_creatures:one_site', n + ': not one per world')
  assert.deepStrictEqual(json('tags/worldgen/structure/bks_' + n).values, ['dune:bks_' + n])
})

// ---------- the ground read is the ground stood on ----------
Array.from(['shuloch', 'goygoa', 'citadel', 'junction', 'ix']).forEach(n => {
  const b = structure('bks_' + n), f = json('worldgen/structure_set/bks_' + n).placement.ground.footprint
  assert(f, n + ': the worldgen would read the ground round a corner of the place, not under it')
  assert.deepStrictEqual([f.width, f.depth], [b.size[0], b.size[2]], n + ': footprint of another size')
  const y = -json('worldgen/structure/bks_' + n).start_height.absolute - 1   // the layer level with the ground
  for (let x = 0; x < b.size[0]; x++) for (let z = 0; z < b.size[2]; z++) {
    if (!b.at(x, y, z) || /air$/.test(b.at(x, y, z))) continue
    assert(x >= f.x1 && x <= f.x2 && z >= f.z1 && z <= f.z2, n + ': stands outside its footprint at ' + x + ' ' + z)
  }
})

// ---------- on foot ----------
// from the heart, step by step: level, down three at most, up one only onto a stair or a slab (no jump)
function walk(name, ground, broken) {
  const b = structure('bks_' + name), size = b.size
  const at = (x, y, z) => (broken && broken(x, y, z)) || b.at(x, y, z) || (y > ground ? 'minecraft:air' : 'minecraft:stone')
  const open = n => structure.open(n) || /cobweb$/.test(n)
  const stands = (x, y, z) => open(at(x, y, z)) && open(at(x, y + 1, z)) && !open(at(x, y - 1, z))
  const where = tag => b.entities.filter(e => e.nbt.Tags.indexOf(tag) >= 0).map(e => [Math.floor(e.pos[0]), Math.floor(e.pos[1] + 0.1), Math.floor(e.pos[2])])
  const start = where('bks_heart_' + name)[0]
  const seen = new Set([start.join()]), todo = [start]
  for (let i = 0; i < todo.length; i++) {
    const c = todo[i]
    Array.from([[1, 0], [-1, 0], [0, 1], [0, -1]]).forEach(d => {
      const x = c[0] + d[0], z = c[2] + d[1]
      if (x < -1 || z < -1 || x > size[0] || z > size[2]) return
      for (let y = c[1] + 1; y >= c[1] - 3; y--) {
        if (!stands(x, y, z) || (y > c[1] && !(/_(stairs|slab)$/.test(at(x, y - 1, z)) && open(at(c[0], c[1] + 2, c[2]))))) continue
        if (y < c[1] && !open(at(x, c[1] + 1, z))) continue
        const n = [x, y, z]
        if (!seen.has(n.join())) { seen.add(n.join()); todo.push(n) }
        break
      }
    })
  }
  const got = c => seen.has(c.join())
  return {
    // out: at the rim of the template, or for the buried workshop up in the open air
    out: todo.some(c => name == 'ix' ? c[1] > ground : c[0] < 0 || c[2] < 0 || c[0] >= size[0] || c[2] >= size[2]),
    lost: b.entities.filter(e => !got([Math.floor(e.pos[0]), Math.floor(e.pos[1] + 0.1), Math.floor(e.pos[2])])).map(e => e.nbt.Tags.join('+') + '@' + e.pos.join())
  }
}
// not Shuloch: its rock is climbed
const GROUND = { goygoa: 5, citadel: 9, junction: 7, ix: 17 }
Object.keys(GROUND).forEach(n => {
  const w = walk(n, GROUND[n])
  if (process.env.BKS_WALK) console.log(n, w.out, w.lost)
  else assert(w.out, n + ': no way out on foot without a jump')
})
if (!process.env.BKS_WALK) {
  Array.from(['junction', 'ix']).forEach(n => assert.deepStrictEqual(walk(n, GROUND[n]).lost, [], n + ': markers out of walking reach'))
  Array.from(['goygoa', 'citadel', 'junction']).forEach(n => {
    const size = structure('bks_' + n).size
    assert(!walk(n, GROUND[n], (x, y, z) => ((x == 0 || z == 0 || x == size[0] - 1 || z == size[2] - 1) && y <= GROUND[n] + 3 ? 'minecraft:stone' : null)).out, n + ': a kerb all round is not seen')
  })
  // the defects put back: the winding stair of Ix loses its steps, the slabs get a kerb all round
  assert(!walk('ix', 17, (x, y, z) => (y > 6 && y < 12 && x < 8 && z > 30 && /stairs$/.test(structure('bks_ix').at(x, y, z) || '') ? 'minecraft:air' : null)).out, 'a broken stair is not seen')
}

// ---------- the words ----------
const hold = read('server_scripts/dune_booksites.js')
const keys = new Set(Array.from(['shuloch', 'goygoa', 'citadel', 'junction', 'ix']).map(n => 'dune.bks.seen.' + n).concat(['dune.bks.memory.junction', 'dune.bks.memory.ix']))
Array.from(hold.matchAll(/TR\('(bks\.[a-z]+)'\)/g)).forEach(m => keys.add('dune.' + m[1]))
Array.from(['shuloch', 'goygoa', 'citadel', 'citadel_archive', 'junction', 'ix']).forEach(n => Array.from(read('data/dune/loot_table/chests/bks_' + n + '.json').matchAll(/dune\.bks\.[a-z0-9.]+/g)).forEach(m => keys.add(m[0])))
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

// ---------- the later ones ----------
// the Matres and the Tleilaxu come with the fifth era, not before; each memory is told once
function kaitain(source, era) {
  const on = {}, run = [], said = []
  const capture = () => ({ tick: f => { on.tick = f }, rightClicked: () => {}, death: () => {} })
  const p = { username: 'a', level: { dimension: 'dune:kaitain' }, persistentData: {}, isCreative: () => false, isSpectator: () => false, tell: t => said.push(t.key) }
  const s = { tickCount: 33, players: [p], runCommandSilent: c => { run.push(c) } }
  const ctx = vm.createContext({ Math, Number, String, Array, ServerEvents: capture(), BlockEvents: capture(), EntityEvents: capture(),
    TR: k => ({ key: k, color() { return this } }), dvKeyOfDim: () => 'kaitain', garde: () => '', FREM: () => '', eraLoad: () => ({ era: era }),
    resultat: (srv, c) => (c.indexOf('shuloch') < 0 ? 1 : 0), opsLoad: () => ({}), opsLive: () => false, opsFar: () => 0 })
  vm.runInContext(source, ctx)
  on.tick({ server: s }); s.tickCount += 40; on.tick({ server: s })
  return { matres: run.filter(c => c.indexOf('errants/matre') > 0).length, told: said.filter(k => k == 'bks.memory.junction').length }
}
assert.deepStrictEqual(kaitain(hold, 2), { matres: 0, told: 1 })
assert(kaitain(hold, 5).matres > 0, 'no Matres in their era')
assert(kaitain(hold.replace('>= BKS_LATE', '>= 0'), 2).matres > 0, 'the defect put back is not seen')
assert.throws(() => story(places.replace('def.or, from.x', "'nothing', from.x")), Error)

console.log('test_booksites: OK')
