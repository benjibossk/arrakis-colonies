// The posts of the chase must be read on pale sand under the sun and in the dark, and the edge of the shield (dome) too, without one particle more.
// node tools/test_chase_marks.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const read = f => fs.readFileSync(path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts', f), 'utf8')

function check(src) {
let sent = [], hour = 0
const ctx = {
  BlockEvents: { rightClicked: () => {} }, EntityEvents: { hurt: () => {}, beforeHurt: () => {}, death: () => {}, spawned: () => {} }, ServerEvents: { commandRegistry: () => {}, tick: () => {} },
  opsMem: { clock: 0, ready: { m9: true } }, M10_DOME: 9,
  opsCmd: (s, dim, cmd) => sent.push(cmd),
  opsHigh: () => 64,
  opsSoldiers: () => [],
  opsRunTag: () => 'r', OPS_SESSION: 's'
}
vm.createContext(ctx)
// the packet of the game itself (dune_ops_acts5.js), not a copy of it
vm.runInContext(read('dune_ops_acts5.js').split(/\r?\n/).filter(l => l.startsWith('const m8Dust '))[0], ctx)
vm.runInContext(src['dune_ops_acts6.js'], ctx)
vm.runInContext(src['dune_ops_acts7.js'], ctx)
vm.runInContext('m9Post = (at, i) => [i * 4, 0]', ctx)
const s = { overworld: () => ({ dayTime: () => hour }) }

// what one pulse sends, every two seconds
function pulse(time, ropes) {
  sent = []
  hour = time
  ctx.opsMem.m9none = 0
  ctx.run = { step: 0 }
  ctx.st = { dim: 'd', node: 0, ropes: ropes, next: -1 }
  ctx.s = s
  vm.runInContext('m9Chasing(s, run, st, {}, {}, [], 1)', ctx)
  return packets()
}
const packets = () => sent.map(c => {
  const m = /^particle minecraft:(\w+)(?:\{color:\[([\d.,]+)\],scale:([\d.]+)\})? (\S+) (\S+) (\S+) \S+ (\S+) \S+ 0 (\d+) force$/.exec(c)
  assert.ok(m, 'not a mark: ' + c)
  return { kind: m[1], color: m[2] ? m[2].split(',').map(Number) : null, scale: Number(m[3] || 1), x: Number(m[4]), y: Number(m[5]), z: Number(m[6]), high: Number(m[7]), n: Number(m[8]) }
})
// how long a mark stays, in ticks, at the least (the classes of the game: dust 8 to 40 times its size, sparks 60, flames 12, magic blows 4)
const lasts = m => m.kind == 'end_rod' ? 60 : m.kind == 'dust' ? 8 * m.scale : m.kind == 'flame' ? 12 : 4
// what the old marks sent: 5 sparks a free post, 24 flames a roped one
const before = ropes => (7 - ropes.length) * 5 + ropes.length * 24
const light = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]

for (const ropes of [[], [1], [2, 5]]) {
  for (const time of [0, 6000, 11000, 23500, 24000 * 5 + 6000]) {
    const marks = pulse(time, ropes)
    assert.strictEqual(marks.length, 7, 'one packet a post')
    marks.forEach((m, i) => {
      assert.strictEqual(m.kind, 'dust', 'by day a spark is lost on the sand')
      assert.ok(m.scale >= 3, 'small dust is not seen from the ring')
      // pale sand is about 0.8 bright
      assert.ok(light(m.color) < 0.35, 'too pale for the sand')
      assert.ok(m.y >= 65, 'half of it in the ground')
      assert.ok(m.n >= 8)
    })
    const free = marks[[0, 1, 2, 3, 4, 5, 6].filter(i => ropes.indexOf(i) < 0)[0]]
    ropes.forEach(i => assert.ok(marks[i].color[0] > marks[i].color[2] && free.color[2] > free.color[0], 'a roped post is not told apart'))
    // no more at the worst than the old marks at their worst, two ropes
    assert.ok(marks.reduce((n, m) => n + m.n, 0) <= before([2, 5]), 'too many particles')
  }
  for (const time of [13000, 18000, 22999, 24000 * 3 + 18000]) {
    const marks = pulse(time, ropes)
    marks.forEach(m => assert.ok(m.kind == 'flame' || m.kind == 'end_rod', 'by night only what shines is seen'))
    assert.ok(marks.reduce((n, m) => n + m.n, 0) <= before(ropes), 'too many particles')
    // read from the far side of the ring: what lasts until the next pulse, and much higher on a roped post
    for (let i = 0; i < 7; i++) {
      const here = marks.filter(m => Math.floor(m.x) == i * 4), sure = here.filter(m => lasts(m) >= 40), top = Math.max(0, ...sure.map(m => m.y + m.high))
      assert.ok(sure.length, `post ${i} goes dark between two pulses`)
      if (ropes.indexOf(i) >= 0) assert.ok(top >= 69 && sure.reduce((n, m) => n + m.n, 0) >= 15 && here.some(m => m.kind == 'flame'), 'a roped post is hardly seen by night')
      else assert.ok(top < 66 && here.length == 1, 'a free post is not told apart by night')
    }
  }
}
// every other second only
ctx.opsMem.clock = 1
assert.strictEqual(pulse(6000, []).length, 0)

// the edge of the shield (dune_ops_acts7.js): all round, something at each second, small from close by, no more than the 100 of before in two seconds
for (const time of [6000, 18000]) {
  hour = time
  const turn = clock => { sent = []; ctx.opsMem.clock = clock; ctx.s = s; vm.runInContext("m10Ring(s, { dim: 'd', spot: [0, 64, 0] })", ctx); return packets() }
  const two = [turn(0), turn(1)], all = two[0].concat(two[1])
  const edge = all.filter(m => Math.abs(Math.hypot(m.x - 0.5, m.z - 0.5) - 9) < 0.2)
  assert.strictEqual(new Set(edge.map(m => m.x + ' ' + m.z)).size, 16, 'a hole in the edge of the shield')
  two.forEach(l => assert.ok(l.some(m => edge.indexOf(m) >= 0), 'the edge of the shield goes out every other second'))
  all.forEach(m => {
    if (time == 18000) assert.strictEqual(m.kind, 'end_rod', 'by night only what shines is seen')
    else assert.ok(m.kind == 'dust' && light(m.color) < 0.35, 'the edge of the shield is lost on the sand by day')
    assert.ok(m.scale >= 1 && m.scale <= 1.5, 'the edge of the shield: too small from outside or too big from close by')
  })
  assert.ok(all.reduce((n, m) => n + m.n, 0) <= 100, 'too many particles on the shield')
}
}
const FILES = ['dune_ops_acts6.js', 'dune_ops_acts7.js'], real = {}
FILES.forEach(f => { real[f] = read(f) })
check(real)
// the old marks put back, one by one: each must be seen
const DEFECTS = [
  ['a roped post is only flames', 'dune_ops_acts6.js', 'if (dark && shut) opsCmd', 'if (false) opsCmd'],
  ['the column of a roped post is low', 'dune_ops_acts6.js', '${y + 4} ${c[1] + 0.5} 0.1 2 0.1', '${y + 0.5} ${c[1] + 0.5} 0.1 0.8 0.1'],
  ['more particles than before', 'dune_ops_acts6.js', '(shut ? 6 : 5)', '(shut ? 24 : 5)'],
  ['sparks by day', 'dune_ops_acts6.js', 'shut ? M9_DAY_SHUT : M9_DAY_FREE', "'end_rod'"],
  ['the old edge of the shield', 'dune_ops_acts7.js', "m9Dark(s) ? 'end_rod' : M10_DAY", "'enchanted_hit'"],
  ['the edge of the shield every other second', 'dune_ops_acts7.js', 'let i = opsMem.clock % 2; i < 16', 'let i = opsMem.clock % 2 * 16; i < 16'],
  ['big dust on the shield', 'dune_ops_acts7.js', 'scale:1.2', 'scale:3.0']
]
DEFECTS.forEach(([name, file, from, to]) => {
  assert.ok(real[file].indexOf(from) >= 0, `defect "${name}": the line has changed in ${file}`)
  let seen = ''
  try { check(Object.assign({}, real, { [file]: real[file].replace(from, () => to) })) } catch (x) { if (x instanceof SyntaxError) throw x; seen = String(x.message).split('\n')[0] }
  if (process.argv[2] == '-v') console.log(`  defect "${name}": ${seen}`)
  assert.ok(seen, `defect "${name}" is not seen`)
})
console.log(`chase marks: ok, ${DEFECTS.length} defects put back and all seen`)
