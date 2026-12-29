// The death still is walked into and aimed at as it looks: every part of its model lies in its shape, and the
// shape holds little air above or around it. node tools/test_deathstill.js
const assert = require('assert'), vm = require('vm'), fs = require('fs'), path = require('path')
const ROOT = path.join(__dirname, '..', 'server', 'kubejs')
const boxes = {}
const builder = id => {
  const b = new Proxy({}, { get: (_, k) => (...a) => { if (k === 'box') (boxes[id] = boxes[id] || []).push(a); return b } })
  return b
}
const StartupEvents = { registry: (kind, fn) => { if (kind === 'block') fn({ create: builder }) } }
const any = new Proxy(function () { return any }, { get: (_, k) => k === Symbol.toPrimitive ? () => 0 : any })
const src = fs.readFileSync(path.join(ROOT, 'startup_scripts', 'dune_items.js'), 'utf8')
vm.runInNewContext(src, { StartupEvents, global: {}, Java: any, console })

const shape = boxes['dune:death_still']
assert(shape, 'the death still has no shape of its own: a full cube')
const model = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'dune', 'models', 'block', 'death_still.json'), 'utf8')).elements
const within = (p, lo, hi) => p.every((v, i) => v >= lo[i] - 1 && v <= hi[i] + 1)
model.forEach(e => assert(shape.some(b => within(e.from, b.slice(0, 3), b.slice(3)) && within(e.to, b.slice(0, 3), b.slice(3))),
  'a part of the model sticks out of the shape: ' + e.from + ' to ' + e.to))
const low = i => Math.min(...model.map(e => e.from[i])), top = i => Math.max(...model.map(e => e.to[i]))
shape.forEach(b => [0, 1, 2].forEach(i =>
  assert(b[i] >= low(i) - 1 && b[i + 3] <= top(i) + 1, 'the shape reaches where the model has nothing: ' + b)))
shape.forEach(b => assert(b.every(v => v >= -16 && v <= 32), 'past the neighbouring block the game no longer collides'))
console.log('death still shape: ok')
