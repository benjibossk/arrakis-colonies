// The villages generated with the world which become colonies: the rules, the places and what they need. node tools/test_colony_villages.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const root = path.join(__dirname, '..'), DATA = path.join(root, 'server/kubejs/data'), F = 'dune_villages_colonies.js'
const CODE = fs.readFileSync(path.join(root, 'server/kubejs/server_scripts', F), 'utf8').replace(/\r/g, '')
const WG = path.join(DATA, 'dune/worldgen'), json = f => JSON.parse(fs.readFileSync(f, 'utf8'))
const STYLES = path.join(root, 'mods-src/dune-pillards/src/main/resources/blueprints/dune_pillards')
const EN = json(path.join(root, 'server/kubejs/assets/dune/lang/en_us.json'))
const VIL_HOUSES = vm.runInNewContext(fs.readFileSync(path.join(root, 'server/kubejs/server_scripts/dune_villages_houses.js'), 'utf8') + ';({ VIL_HOUSES, vilSize, vilHouse })', { VIL: { seats: [] }, vilKind: v => String(v.k).split(':')[0] })

function boot(code) {
  const w = { store: {}, tick: null, cmds: [], errors: [], players: [], cols: {}, officers: [], saves: 0 }
  const ctx = vm.createContext({ console: { info() {}, error: m => w.errors.push(m) }, ServerEvents: { tick: f => { w.tick = f } }, Java: { loadClass: n => { throw Error('no class ' + n) } },
    longLoad: (d, k) => w.store[k], longSave: (d, k, v) => { w.store[k] = v; w.saves++ }, vilOn: () => !w.shut, joueurs: () => w.players,
    townMgr: () => ({ getColonyByWorld: id => w.cols[id] || null }), townChief: (on, v) => (on && v && v.chief) || '', townOfficer: (c, l, was, now) => w.officers.push([was, now]), vilGet: (st, k) => st[k] || null })
  vm.runInContext(code, ctx)
  w.s = { persistentData: {}, getLevel: () => ({}), runCommandSilent: c => w.cmds.push(c), getTickCount: () => w.t }
  return Object.assign(w, vm.runInContext('({ VCO, VCO_PEOPLES, VCO_KINDS, vcoRead, vcoNumber, vcoGrows, vcoRoom, vcoIs, vcoRanks, vcoCol, vcoLoad, vcoQueue, vcoLearn })', ctx), { ctx, code })
}
const tests = []
// A world begun before the capital has the old castle, in one piece: it is passed over. The town, in several pieces, is queued
function oldCastle(code) {
  const look = pieces => {
    const w = boot(code), box = { minX: () => 0, minZ: () => 0, maxX: () => 40, maxZ: () => 40, minY: () => 70 }
    const start = { getChunkPos: () => ({ x: 0, z: 0 }), getBoundingBox: () => box, getPieces: () => ({ size: () => pieces, get: i => { if (i >= pieces) throw Error('no piece ' + i); return { getBoundingBox: () => box } } }) }
    w.ctx.P = { x: 8, z: 8, level: { dimension: 'dune:caladan', getChunkSource: () => ({ getChunkNow: (x, z) => x || z ? null : { getPos: () => 0, getAllReferences: () => ({ isEmpty: () => false, forEach: f => f('K', { isEmpty: () => false }) }) } }),
      structureManager: () => ({ 'startsForStructure(net.minecraft.world.level.ChunkPos,java.util.function.Predicate)': () => ({ isEmpty: () => false, get: () => start }) }),
      registryAccess: () => ({ registryOrThrow: () => ({ getKey: () => 'dune:caladan_keep' }) }) } }
    w.ctx.ArkRegistries = {}; w.ctx.S = w.s
    vm.runInContext('vcoFind(S, P)', w.ctx)
    return w.vcoQueue.length
  }
  assert.strictEqual(look(1), 0); assert.strictEqual(look(46), 1)
}
oldCastle(CODE)
assert.throws(() => oldCastle(CODE.replace(/^.*getPieces\(\)\.size\(\).*$/m, '')), 'the test does not see the old castle')
const test = (name, f) => tests.push([name, f])

test('a broken store is an empty one', t => ['', null, '{', '[]', '3', 'null'].forEach(raw => assert.strictEqual(Object.keys(t.vcoRead(raw)).length, 0)))
test('a number for each village, kept for good', t => {
  const all = { 'colony_fremen_1:0,0': { n: 0 }, 'colony_fremen_3:9,9': { n: 2 } }
  assert.strictEqual(t.vcoNumber(all, 'colony_fremen_2:4,4', 0), 1, 'two villages with one name')
  assert.strictEqual(t.vcoNumber(all, 'colony_fremen_3:9,9', 7), 2, 'a village changes its name')
})
test('a village grows to its size, then one a day', t => {
  const g = (o, size, n, room, fresh, awake) => t.vcoGrows(o, size, n, room, fresh, awake)
  assert(g({}, 1, 4, 10, false, 0)); assert(!g({}, 1, 5, 10, true, 0), 'a hamlet as big as a town'); assert(!g({}, 3, 6, 6, true, 0), 'people without beds')
  assert(!g({ full: 1 }, 3, 6, 20, false, 0), 'the dead are back at once'); assert(g({ full: 1 }, 3, 6, 20, true, 0))
  assert(!g({}, 3, 1, 20, true, t.VCO.awake), 'no limit for the villages awake')
})
test('a full store forgets a plain village, never a colony', t => {
  const all = {}
  for (let i = 0; i < t.VCO.most; i++) all['colony_fremen_1:' + i + ',0'] = i == 3 ? {} : { id: i + 1 }
  assert(t.vcoRoom(all)); assert(!all['colony_fremen_1:3,0']); assert.strictEqual(Object.keys(all).length, t.VCO.most - 1)
  all.more = { id: 999 }; assert.strictEqual(t.vcoRoom(all), false); assert.strictEqual(Object.keys(all).length, t.VCO.most)
})
test('the colony of somebody else is never taken', t => {
  const own = u => ({ getPermissions: () => ({ getOwner: () => u }) })
  t.cols[4] = own('a-player')
  assert.strictEqual(t.vcoCol(t.s, 'colony_fremen_1:0,0', { id: 4 }), null)
  t.cols[4] = own(t.VCO_PEOPLES.fremen.owner); assert(t.vcoCol(t.s, 'colony_fremen_1:0,0', { id: 4 }))
})
test('who leads is an officer, once', t => {
  const k = 'colony_fremen_1:0,0'
  t.cols[4] = { getPermissions: () => ({ getOwner: () => t.VCO_PEOPLES.fremen.owner }) }; t.vcoLoad(t.s)[k] = { id: 4 }
  t.vcoRanks(t.s, { [k]: { k, chief: 'u1' } }); t.vcoRanks(t.s, { [k]: { k, chief: 'u1' } })
  assert.deepStrictEqual(JSON.parse(JSON.stringify(t.officers)), [['', 'u1']])
  t.vcoRanks(t.s, { [k]: { k, chief: null } }); assert.deepStrictEqual(JSON.parse(JSON.stringify(t.officers[1])), ['u1', ''], 'the old chief keeps the rank')
})
test('a capital has its own name, forty people and no place in the register', t => {
  const k = 'caladan_keep:4,4', st = json(path.join(WG, 'structure/caladan_keep.json')), kind = t.VCO_KINDS.caladan_keep
  assert.strictEqual(t.VCO.people[kind.size], 40); assert(t.vcoGrows({}, kind.size, 39, 40, false, 0)); assert(!t.vcoGrows({}, kind.size, 40, 60, true, 0))
  assert(kind.name && kind.start == 1, 'the ground is taken for the middle of the town')
  const far = Math.max(...[[0, 1], [0, 3], [2, 1], [2, 3]].map(c => Math.hypot(st.area[c[0]], st.area[c[1]])))
  assert(t.VCO.wide >= far, 'nobody looks after the corners of the town'); assert(t.VCO.wide > t.VCO.near)
  const mid = json(path.join(WG, 'structure_set/caladan_keep.json')).placement.around.middle, out = Math.max(...[[0, 1], [0, 3], [2, 1], [2, 3]].map(c => Math.hypot(st.area[c[0]] - mid[0], st.area[c[1]] - mid[1])))
  const OPS = vm.runInNewContext('const CHAPTERS = [], OPS_PLACES = {}, OPS = {}, OPS_BREAD = "", OPS_WATER = "", OPS_WOOL = "", opsStep = (id, kind, place) => ({ id, kind, place });' + fs.readFileSync(path.join(root, 'server/kubejs/server_scripts/dune_story_d1b.js'), 'utf8').split('\nObject.assign(').slice(0, 3).map((c, i) => (i ? 'Object.assign(' : '') + c).join('\n') + ';({ OPS_PLACES, OPS })', { OPS_IRON: '' })
  ;['count', 'boats'].forEach(n => assert(OPS.OPS_PLACES[n].near > out + 14, n + ' is inside the town'))
  Object.values(OPS.OPS.d1_caladan.ways).forEach(w => w.forEach(o => assert(o.place != 'castle', o.id + ' is played inside the town')))
})
test('a capital has done the research its forty people need, once', t => {
  const done = {}, gifts = [], e = { full: 1 }
  const law = id => ({ getBranch: () => 'minecolonies:civilian', getDepth: () => 1, getEffects: () => [id] })
  assert(t.code.indexOf('if (size == VCO.capital) vcoLearn(col, e)') < t.code.indexOf('const men = col.getCitizenManager(), n =') && t.code.includes('if (size == VCO.capital) vcoLearn(col, e)'), 'the research comes after the count, or never')
  t.ctx.ArkRL = { parse: s => s }
  t.ctx.Java.loadClass = n => n.endsWith('MinecoloniesAPIProxy') ? { getInstance: () => ({ getGlobalResearchTree: () => ({ getResearch: id => id.endsWith('keen') || id.endsWith('outpost') ? law(id) : null }) }) }
    : n.endsWith('LocalResearch') ? function (id) { this.id = id; this.setState = s => { this.state = s } } : n.endsWith('ResearchState') ? { FINISHED: 'finished' } : assert.fail(n)
  const col = { getResearchManager: () => ({ getResearchTree: () => ({ hasCompletedResearch: id => !!done[id], addResearch: (b, r) => { if (r.state == 'finished') done[r.id] = 1 } }), getResearchEffects: () => ({ applyEffect: g => gifts.push(g) }) }) }
  t.vcoLearn(col, e); assert(done['minecolonies:civilian/outpost'], 'a colony stops at 25 people'); assert.strictEqual(gifts.length, 2); assert(!('full' in e), 'the places are only filled the next day')
  e.full = 1; t.vcoLearn(col, e); assert.strictEqual(gifts.length, 2, 'the effects are added at each look'); assert(e.full)
})
test('nothing runs while the villages are closed, or on another world', t => {
  let asked = 0
  const p = { x: 0, z: 0, level: { dimension: 'dune:arrakis', getChunkSource() { asked++; return { getChunkNow: () => null } } } }
  t.players.push(p); const tick = n => { t.t = n; t.tick({ server: t.s }) }
  t.shut = true; tick(41); assert.strictEqual(asked, 0); t.shut = false
  p.level.dimension = 'minecraft:the_nether'; tick(41); assert.strictEqual(asked, 0, 'every world is searched')
  p.level.dimension = 'dune:arrakis'; for (let i = 0; i < 100; i++) tick(i); assert(asked > 0 && asked <= 9, 'looked at ' + asked + ' chunks in five seconds')
  assert.deepStrictEqual(t.errors, [])
})
test('each people has its places, its chief and its words', t => {
  const owners = new Set()
  Object.keys(t.VCO_PEOPLES).forEach(h => {
    const law = t.VCO_PEOPLES[h]
    assert(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(law.owner) && !owners.has(law.owner), h + ': owner'); owners.add(law.owner)
    assert(fs.existsSync(path.join(DATA, 'dune_peuples/easy_npc/preset/humanoid', law.preset + '.npc.snbt')), h + ': no chief')
    assert(EN['dune.vil.folk.' + law.folk[0]], h + ': the people have no name')
    assert(fs.readdirSync(STYLES).some(d => fs.existsSync(path.join(STYLES, d, 'pack.json')) && json(path.join(STYLES, d, 'pack.json')).name == law.pack), h + ': no style')
    const sets = fs.readdirSync(path.join(WG, 'structure_set')).map(f => json(path.join(WG, 'structure_set', f)))
    for (let i = 1; i <= 3; i++) {
      const id = 'colony_' + h + '_' + i, st = json(path.join(WG, 'structure', id + '.json'))
      assert(sets.some(s => s.structures.some(o => o.structure == 'dune:' + id && o.weight > 0)), id + ' is never placed')
      assert(fs.existsSync(path.join(WG, 'template_pool', String(st.start_pool).replace('dune:', '') + '.json')), id + ': no start')
      assert.strictEqual(VIL_HOUSES.vilSize({ k: id + ':0,0' }), i, id + ': size'); assert.strictEqual(VIL_HOUSES.vilHouse({ k: id + ':0,0' }), law.house, id + ': House')
    }
  })
})

const run = code => tests.forEach(([name, f]) => { try { f(boot(code)) } catch (err) { err.message = name + ': ' + err.message; throw err } })
run(CODE)
const defects = [
  ['while (used[n]) n++', '', 'two villages with one name'],
  ['if (all[k] && all[k].n !== undefined) return all[k].n', '', 'a village changes its name'],
  ['Math.min(VCO.people[size], room)', 'room', 'a hamlet as big as a town'],
  [' && awake < VCO.awake', '', 'no limit for the villages awake'],
  [' && (!e.full || fresh)', '', 'the dead are back at once'],
  ['.find(k => !all[k].id)', '[0]', 'a colony is forgotten'],
  [' && String(col.getPermissions().getOwner()) == VCO_PEOPLES[vcoKind(k).h].owner', '', 'the colony of a player is taken'],
  ["    if ((e.officer || '') == id) return\n", '', 'the rank is given at each save'],
  ['start: 1, huts', 'start: 0, huts', 'the ground of a capital is its middle'],
  ["'minecolonies:civilian/outpost'", '', 'a capital stops at 25 people'],
  ['if (size == VCO.capital) vcoLearn(col, e)', '', 'nobody calls the research'],
  ['wide: 160', 'wide: 110', 'the corners of a capital are forgotten'],
  ['t % VCO.scan == 41 && vilOn(s)', 't % VCO.scan == 41', 'searching while closed'],
  ['t % VCO.scan == 41', 't % 10 == 1', 'searching all the time'],
  ["fremen: { house: 'fremen'", "fremen: { house: 'atreides'", 'the wrong House']
]
defects.forEach(([from, to, why]) => {
  assert(CODE.includes(from), 'the defect is out of date: ' + why)
  assert.throws(() => run(CODE.replace(from, () => to)), undefined, 'not seen: ' + why)
})
console.log('colony villages: ' + tests.length + ' tests, ' + defects.length + ' defects seen')
