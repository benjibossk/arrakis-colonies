// Roads between villages (server/kubejs/server_scripts/dune_villages_roads.js), without the game: node tools/test_village_roads.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const ROOT = path.join(__dirname, '..'), FILE = path.join(ROOT, 'server/kubejs/server_scripts/dune_villages_roads.js'), SRC = fs.readFileSync(FILE, 'utf8')
const load = src => { const c = { Java: { loadClass: () => ({ BLOCK: {} }) }, ServerEvents: { tick: () => { } }, Math, JSON, console }; vm.createContext(c); vm.runInContext(src + '\n;globalThis.t = { VRO, VRO_WORLDS, vroDice, vroOff, vroSearch, vroStep, vroBend, vroColumns, vroAside, vroPack, vroOpen, vroCovered }', c); return c.t }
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
  'the middle is better covered than the edges, never all of it'(t) {
    Object.values(t.VRO_WORLDS).forEach(law => {
      let n = [0, 0]
      for (let x = 0; x < 100; x++) for (let z = 0; z < 20; z++) { n[0] += t.vroCovered(x, z, 0.3, law); n[1] += t.vroCovered(x, z, 1.8, law) }
      assert(n[0] > n[1] * 1.3 && n[1] > 200, String(n))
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
  ['water crossed', 'if (up === null && !end) continue', ''],
  ['cliffs climbed', 'if (climb > VRO.rise) continue', ''],
  ['no bound to the search', '> j.long * VRO.wide + 2) continue', '> 1e9) continue'],
  ['corners stay on boulders', 'if (least < 0 || count < least)', 'if (least < 0)'],
  ['corners move for nothing', 'if (least >= 0 && least <= Math.abs(o) / 10) return', 'if (o == 10) { best = [c[0], c[1] + 10]; return }'],
  ['ends move', 'if (!p || !q) return c', 'if (!p || !q) return [c[0] + 10, c[1]]'],
  ['gap between two bends', '(q[0] + c[0]) / 2, (q[1]', '(q[0] + c[0]) / 3, (q[1]'],
  ['edges as the middle', 'law.full[d < 1.1 ? 0 : 1]', 'law.full[0]'],
  ['a set of its own missing', "set: 'dune:fremen_village'", "set: 'dune:arrakeen'"]
]
const all = t => Object.keys(TESTS).forEach(n => { try { TESTS[n](t) } catch (e) { e.message = n + ': ' + e.message; throw e } })
all(load(SRC))
FAULTS.forEach(([name, a, b]) => {
  assert(SRC.includes(a), 'fault not found: ' + name)
  let seen = false
  try { all(load(SRC.replace(a, b))) } catch (e) { seen = true }
  assert(seen, 'fault not seen: ' + name)
})
console.log(`village roads: ${Object.keys(TESTS).length} tests, ${FAULTS.length} defects seen`)
