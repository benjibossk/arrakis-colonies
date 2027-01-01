// Roads between villages (server/kubejs/server_scripts/dune_villages_roads.js), without the game: node tools/test_village_roads.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const ROOT = path.join(__dirname, '..'), FILE = path.join(ROOT, 'server/kubejs/server_scripts/dune_villages_roads.js'), SRC = fs.readFileSync(FILE, 'utf8')
const load = src => { const c = { Java: { loadClass: () => ({ BLOCK: {} }) }, ServerEvents: { tick: () => { } }, Math, JSON, console }; vm.createContext(c); vm.runInContext(src + '\n;globalThis.t = { VRO, VRO_WORLDS, vroDice, vroOff, vroNear, vroHeld, vroSearch, vroStep, vroBend, vroColumns, vroAside, vroPack, vroOpen, vroCovered, vroProfile }', c); c.t.world = c; return c.t }
const run = (t, a, b, h, most) => { const j = t.vroSearch(a, b); let n = 0; while (!t.vroStep(j, h)) if (++n > (most || 3000)) throw new Error('endless search'); return j.path && j.path.map(p => [p[0], p[1]]) }
const flat = () => 90
const TESTS = {
  'a road goes from one village to the other, cell by cell'(t) {
    const p = run(t, [8, 8], [600, 330], flat)
    assert.deepStrictEqual([p[0], p[p.length - 1]], [[0, 0].map(() => 16 * Math.round(8 / 16)), [608, 336]])
    p.slice(1).forEach((c, i) => assert(Math.abs(c[0] - p[i][0]) <= 16 && Math.abs(c[1] - p[i][1]) <= 16))
  },
  'it goes round water'(t) {
    const wet = (x, z) => x >= 160 && x <= 320 && z > -200 ? null : 90
    const p = run(t, [0, 0], [480, 0], wet)
    assert(p && p.every(c => wet(c[0], c[1]) !== null))
  },
  'no road when the water has no end'(t) { assert.strictEqual(run(t, [0, 0], [480, 0], x => x >= 160 && x <= 320 ? null : 90), null) },
  'it does not climb a cliff'(t) {
    const cliff = (x, z) => x > 200 && z > -96 ? 130 : x > 200 ? 90 + Math.max(0, (z + 288) / 8) : 90
    const p = run(t, [0, 0], [480, 0], cliff)
    assert(!p || p.slice(1).every((c, i) => Math.abs(cliff(c[0], c[1]) - cliff(p[i][0], p[i][1])) <= t.VRO.rise * 1.5))
    assert.strictEqual(run(t, [0, 0], [480, 0], x => x > 200 ? 130 : 90), null)
  },
  'where a road runs or will run is known before it is laid'(t) {
    const p = [[0, 0], [16, 0], [32, 16], [48, 16]], near = (d, x, z, r) => Array.from(t.vroNear([[p, d]], x, z, r), q => Array.from(q))
    const all = near('1100', 20, 8, 500)
    assert.deepStrictEqual(all[0], [0, 0, 8])
    assert.deepStrictEqual(all[all.length - 1], [48, 16, 20], 'the end is missing, or a corner that may move has no more room')
    for (let x = 0; x <= 48; x++) assert(all.some(q => Math.abs(q[0] - x) <= 2), 'a hole at ' + x)
    assert(near('1111', 0, 0, 10).every(q => q[0] <= 10) && near('1111', 0, 0, 10).length == 3)
    assert.strictEqual(near('1111', 900, 0, 100).length, 0)
  },
  'a road waits while a siege holds the ground, on Arrakis only'(t, c) {
    c.VCO_PEOPLES = { fremen: { dim: 'dune:arrakis' }, atreides: { dim: 'dune:caladan' } }
    c.sgeHolds = (s, x, z, d) => x >= 100 - d && x < 156 + d && z >= 100 - d && z < 156 + d
    assert(t.vroHeld({}, 'fremen', [90, 120]) && !t.vroHeld({}, 'fremen', [60, 120]) && !t.vroHeld({}, 'atreides', [120, 120]))
    assert.strictEqual(SRC.split('!vroHeld(s, h, c)').length, 3, 'a corner may be chosen, or a bend laid, on the plot')
  },
  'the same villages always have the same road'(t) { assert.deepStrictEqual(run(t, [0, 0], [500, 200], flat), run(t, [0, 0], [500, 200], flat)) },
  'the bends follow one another without a gap'(t) {
    const p = [[0, 0], [16, 0], [32, 16], [32, 32]]
    p.slice(1).forEach((c, i) => assert.deepStrictEqual(Array.from(t.vroBend(p, i)[32]), Array.from(t.vroBend(p, i + 1)[0])))
  },
  'a corner on a boulder moves aside, as little as it needs, and stays put on good ground'(t) {
    const p = [[0, 0], [16, 0], [32, 0]], rock = (x, z) => Math.hypot(x - 16, z) < 6
    assert.deepStrictEqual(Array.from(t.vroAside(p, 1, () => false)), [16, 0])
    const off = Math.abs(t.vroAside(p, 1, rock)[1])
    assert(off >= 10 && off <= 20, String(off))
    assert.deepStrictEqual(Array.from(t.vroAside(p, 0, () => true)), [0, 0], 'the ends do not move')
  },
  'a road is written and read back'(t) { const p = [[-16, 0], [0, 16]]; assert.deepStrictEqual(JSON.parse(JSON.stringify(t.vroOpen(t.vroPack(p)))), p) },
  'a walker is never stopped: one block up or down at the most, as near to the ground as it can'(t) {
    const far = Array.from({ length: 33 }, (o, i) => i * 0.7), walk = (g, ends) => Array.from(t.vroProfile(far, g, ends || [null, null]))
    assert.deepStrictEqual(walk(far.map(() => 90)), far.map(() => 90))
    const cliff = walk(far.map((o, i) => i < 16 ? 90 : 97)), high = walk(far.map((o, i) => i < 16 ? 90 : 97), [90, 97])
    ;[cliff, high].forEach(p => p.slice(1).forEach((y, i) => assert(Math.abs(y - p[i]) <= 1, String(p))))
    assert(cliff[0] == 90 && cliff[32] == 97 && Math.max(...cliff.map((y, i) => Math.abs(y - (i < 16 ? 90 : 97)))) <= 4, String(cliff))
    const held = walk(far.map(() => 90), [93, null])
    assert(held[0] == 93 && held[32] == 90, 'the road goes on from the bend already laid: ' + held)
    assert.deepStrictEqual(walk(far.map((o, i) => i % 5 ? null : 90)), far.map(() => 90), 'a boulder has no height')
    assert.strictEqual(walk(far.map(() => null))[4], null)
  },
  'the blocks of a road tell it from the ground, by a tag and to the caravans'(t) {
    const tag = JSON.parse(fs.readFileSync(path.join(ROOT, 'server/kubejs/data/dune/tags/block/village_roads.json'), 'utf8')).values
    Object.values(t.VRO_WORLDS).forEach(law => law.way.forEach(b => assert(tag.includes(b) && !law.ground.includes(b), b)))
  },
  'the middle is covered without a hole, the edges are worn'(t) {
    Object.values(t.VRO_WORLDS).forEach(law => {
      let n = [0, 0]
      for (let x = 0; x < 100; x++) for (let z = 0; z < 20; z++) { n[0] += t.vroCovered(x, z, 0.3, law); n[1] += t.vroCovered(x, z, 1.8, law) }
      assert(n[0] == 2000 && n[1] > 200 && n[1] < 1500, String(n))
    })
  },
  'the dice are fair enough and the same everywhere'(t) {
    let n = 0
    for (let x = -50; x < 50; x++) for (let z = -50; z < 50; z++) { let d = t.vroDice(x, z, 1); assert(d >= 0 && d < 100 && d === t.vroDice(x, z, 1)); if (d < 70) n++ }
    assert(n > 6700 && n < 7300, String(n))
  },
  'each people with a road has its set, and nothing built is replaced'(t) {
    Object.values(t.VRO_WORLDS).forEach(law => {
      const j = JSON.parse(fs.readFileSync(path.join(ROOT, 'server/kubejs/data/dune/worldgen/structure_set', law.set.split(':')[1] + '.json'), 'utf8'))
      assert(j.placement.spacing > 0 && j.structures.every(o => o.structure.startsWith('dune:colony_')))
      assert(law.ground.length && !law.ground.some(b => /planks|brick|fence|spice|slab|stairs/.test(b)))
    })
  }
}
const FAULTS = [
  ['a road over a siege', 'sgeHolds(s, c[0], c[1], 24)', 'false'],
  ['a corner that may move has no room', "== '0' ? 20 : 8", "== '0' ? 8 : 8"],
  ['only the corners are known', "q[1] - c[1]) / 4))", "q[1] - c[1]) / 99))"],
  ['roads from everywhere', "if (Math.hypot(px - x, pz - z) <= r) out", "out"],
  ['water crossed', 'if (up === null && !end) continue', ''],
  ['cliffs climbed', 'if (climb > VRO.rise) continue', ''],
  ['no bound to the search', '> j.long * VRO.wide + 2) continue', '> 1e9) continue'],
  ['corners stay on boulders', 'if (least < 0 || count < least)', 'if (least < 0)'],
  ['corners move for nothing', 'if (least >= 0 && least <= Math.abs(o) / 10) return', 'if (o == 10) { best = [c[0], c[1] + 10]; return }'],
  ['ends move', 'if (!p || !q) return c', 'if (!p || !q) return [c[0] + 10, c[1]]'],
  ['gap between two bends', '(q[0] + c[0]) / 2, (q[1]', '(q[0] + c[0]) / 3, (q[1]'],
  ['edges as the middle', 'd < 1.1 || vroDice', 'd < 9 || vroDice'],
  ['a hole in the middle', 'd < 1.1 || vroDice', 'vroDice'],
  ['too steep for an animal', 'slope: 0.6', 'slope: 3'],
  ['a step between two bends', 'if (o[1] === null) return', 'return'],
  ['a road like the ground', "'minecraft:smooth_sandstone']", "'minecraft:sandstone']"],
  ['a set of its own missing', "set: 'dune:fremen_village'", "set: 'dune:arrakeen'"]
]
const all = t => Object.keys(TESTS).forEach(n => { try { TESTS[n](t, t.world) } catch (e) { e.message = n + ': ' + e.message; throw e } })
all(load(SRC))
FAULTS.forEach(([name, a, b]) => {
  assert(SRC.includes(a), 'fault not found: ' + name)
  let seen = false
  try { all(load(SRC.replace(a, b))) } catch (e) { seen = true }
  assert(seen, 'fault not seen: ' + name)
})
console.log(`village roads: ${Object.keys(TESTS).length} tests, ${FAULTS.length} defects seen`)
