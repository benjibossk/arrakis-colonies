// A mission goes to the building near its road, not to the first one the game happens to name (dune_ops.js, opsFind).
// The game looks ring by ring of cells and gives the first cell of the ring that has one: played here as it does it.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const src = fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_ops.js'), 'utf8').replace(/\r/g, '')
const cut = name => { const at = src.indexOf('function ' + name + '('); assert(at >= 0, name); return src.slice(at, src.indexOf('\n}\n', at) + 3) }
const CELL = 512, cell = v => Math.floor(v / CELL)
let sites = [], asked = 0
const level = { findNearestMapStructure: (tag, pos, reach) => {
  asked++
  const cx = cell(pos.x), cz = cell(pos.z)
  for (let k = 0; k <= reach; k++) for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) {
    if (Math.abs(i) != k && Math.abs(j) != k) continue
    const at = sites.find(p => cell(p[0]) == cx + i && cell(p[1]) == cz + j)
    if (at) return { getX: () => at[0], getZ: () => at[1] }
  }
  return null
} }
const box = { Math, Number, console, OPS_ARRAKIS: 'a', OPS_SEARCH: 8, ArkPos: function (x, y, z) { this.x = x; this.z = z },
  ArkTagKey: { create: (a, b) => b }, ArkRegistries: {}, ArkRL: { parse: t => t } }
vm.createContext(box)
vm.runInContext(cut('opsFind') + cut('opsFindFirst'), box)
const find = (x, z, within) => { asked = 0; const at = box.opsFind({ getLevel: () => level }, 'it', x, z, 'a', within); return at && [at.x, at.z] }

// the case met in a real world: Dar-es-Balat 283 blocks away, and the game named the one at 1024 -3024
sites = [[1024, -3024], [2160, -3344]]
assert.deepStrictEqual(find(1928, -3506), [1024, -3024], 'this test no longer plays the game\'s own search')
assert.deepStrictEqual(find(1928, -3506, 900), [2160, -3344], 'the near place is missed')
sites = [[2160, -3344]]
find(1928, -3506, 900); assert.equal(asked, 1, 'a place within reach is looked for again')
sites = []
assert.equal(find(0, 0, 900), null); assert.equal(asked, 1, 'a world without the place is searched nine times')
sites = [[3000, 100]]
assert.deepStrictEqual(find(0, 0, 900), [3000, 100], 'a place that is only far is lost'); assert.equal(asked, 9)
// any world: how often a place within reach is found
let near = 0, before = 0, after = 0
for (let n = 0; n < 3000; n++) {
  sites = []
  for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) if (Math.random() < 0.3) sites.push([(i + Math.random() * 0.6) * CELL | 0, (j + Math.random() * 0.6) * CELL | 0])
  const x = Math.random() * CELL | 0, z = Math.random() * CELL | 0, d = p => p ? Math.hypot(p[0] - x, p[1] - z) : 1e9
  if (!sites.some(p => d(p) <= 900)) continue
  near++; if (d(find(x, z)) <= 900) before++; if (d(find(x, z, 900)) <= 900) after++
}
assert(after / near > 0.97, 'a place within reach is found only ' + after + ' times out of ' + near)
console.log('ok   a place within reach is found ' + (100 * after / near).toFixed(1) + '% of the time (' + (100 * before / near).toFixed(1) + '% with one search)')
