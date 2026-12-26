// The posts of the chase must be read on pale sand under the sun and in the dark, without one packet more.
// node tools/test_chase_marks.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const read = f => fs.readFileSync(path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts', f), 'utf8')

let sent = [], hour = 0
const ctx = {
  BlockEvents: { rightClicked: () => {} }, EntityEvents: { hurt: () => {}, beforeHurt: () => {}, death: () => {}, spawned: () => {} }, ServerEvents: { commandRegistry: () => {}, tick: () => {} },
  opsMem: { clock: 0, ready: { m9: true } },
  opsCmd: (s, dim, cmd) => sent.push(cmd),
  opsHigh: () => 64,
  opsSoldiers: () => [],
  opsRunTag: () => 'r', OPS_SESSION: 's'
}
vm.createContext(ctx)
// the packet of the game itself (dune_ops_acts5.js), not a copy of it
vm.runInContext(read('dune_ops_acts5.js').split(/\r?\n/).filter(l => l.startsWith('const m8Dust '))[0], ctx)
vm.runInContext(read('dune_ops_acts6.js'), ctx)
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
  return sent.map(c => {
    const m = /^particle minecraft:(\w+)(?:\{color:\[([\d.,]+)\],scale:([\d.]+)\})? \S+ (\S+) \S+ \S+ \S+ \S+ 0 (\d+) force$/.exec(c)
    assert.ok(m, 'not a mark: ' + c)
    return { kind: m[1], color: m[2] ? m[2].split(',').map(Number) : null, scale: Number(m[3] || 1), y: Number(m[4]), n: Number(m[5]) }
  })
}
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
    assert.strictEqual(marks.length, 7)
    marks.forEach((m, i) => assert.strictEqual(m.kind, ropes.indexOf(i) >= 0 ? 'flame' : 'end_rod', 'by night only what shines is seen'))
    assert.strictEqual(marks.reduce((n, m) => n + m.n, 0), before(ropes))
  }
}
// every other second only
ctx.opsMem.clock = 1
assert.strictEqual(pulse(6000, []).length, 0)
console.log('chase marks: ok')
