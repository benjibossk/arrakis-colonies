// A chest under a full block never opens: no building of the pack may hold one (tools/chest_lids.py mends them).
// node tools/test_chest_lids.js
const fs = require('fs'), path = require('path'), structure = require('./structure_blocks.js')
const FREE = /air|slab|stairs|chest|barrel|carpet|lantern|torch|glass|pane|trapdoor|candle|sign|button|lever|water|_wall|fence|chain|leaves|pot|head|skull|banner|rod|globe|plate|ladder/
const shut = (at, size) => {
  const bad = []
  for (let x = 0; x < size[0]; x++) for (let y = 0; y < size[1]; y++) for (let z = 0; z < size[2]; z++) {
    if (!/^minecraft:(trapped_)?chest$/.test(at(x, y, z) || '')) continue
    const up = at(x, y + 1, z)
    if (up && !FREE.test(up)) bad.push([x, y, z].join(' ') + ' under ' + up)
  }
  return bad
}
// the check itself must see one
const probe = shut((x, y) => (y ? 'create:cut_scoria' : 'minecraft:chest'), [1, 2, 1])
let problems = probe.length == 1 ? 0 : 1
const dir = path.join(__dirname, '..', 'server/kubejs/data/dune/structure')
const files = fs.readdirSync(dir, { recursive: true }).map(f => String(f).replace(/\\/g, '/')).filter(f => f.endsWith('.nbt'))
files.forEach(f => {
  const s = structure(f.slice(0, -4))
  shut(s.at, s.size).forEach(b => { problems++; console.log('  ' + f + ': chest ' + b) })
})
console.log(problems + ' problem(s), ' + files.length + ' buildings')
process.exit(problems ? 1 : 0)
