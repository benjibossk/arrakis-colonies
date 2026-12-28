// An object in an item frame must stand in front of the back of the frame, or the frame looks empty.
// The frame draws the object at half size, half a pixel before its back panel: once turned, scaled and moved by
// display.fixed, a model shows only what is nearer than 1 pixel from its middle (the viewer is on the -z side).
const fs = require('fs'), path = require('path'), assert = require('assert')
const ROOT = path.join(__dirname, '../server/kubejs/assets')
const PANEL = 1

function load(id) {
  const [ns, p] = id.includes(':') ? id.split(':') : ['minecraft', id]
  const f = path.join(ROOT, ns, 'models', p + '.json')
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null
}
function resolve(m) {
  let elements = m.elements, fixed = (m.display || {}).fixed, up = m.parent, n = 0
  while (up && n++ < 9) {
    const q = load(up)
    if (!q) { if (/^(minecraft:)?block\//.test(up) && !fixed) fixed = { scale: [0.5, 0.5, 0.5] }; break }
    elements = elements || q.elements; fixed = fixed || (q.display || {}).fixed; up = q.parent
  }
  return { elements, fixed: fixed || {} }
}
// depth of the nearest and the farthest corner, in pixels
function depth(elements, fixed) {
  const [ax, ay, az] = (fixed.rotation || [0, 0, 0]).map(d => d * Math.PI / 180), s = fixed.scale || [1, 1, 1], t = fixed.translation || [0, 0, 0]
  let near = Infinity, far = -Infinity
  for (const e of elements) for (let i = 0; i < 8; i++) {
    let [x, y, z] = [0, 1, 2].map(k => ((i >> k & 1 ? e.to : e.from)[k] - 8) * s[k])
    ;[x, y] = [x * Math.cos(az) - y * Math.sin(az), x * Math.sin(az) + y * Math.cos(az)]
    ;[x, z] = [x * Math.cos(ay) + z * Math.sin(ay), z * Math.cos(ay) - x * Math.sin(ay)]
    z = y * Math.sin(ax) + z * Math.cos(ax) + t[2]
    near = Math.min(near, z); far = Math.max(far, z)
  }
  return [near, far]
}
const slab = [{ from: [1, 0, 1], to: [15, 3, 15] }]
assert.ok(depth(slab, { rotation: [-90, 180, 0] })[0] > PANEL, 'a slab on its back is behind the panel')
assert.ok(depth(slab, { rotation: [-90, 180, 0], translation: [0, 0, -7] })[0] < PANEL)

let bad = 0, seen = 0
for (const ns of fs.readdirSync(ROOT)) {
  for (const kind of ['item', 'block']) {
  const dir = path.join(ROOT, ns, 'models', kind)
  if (!fs.existsSync(dir)) continue
  for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.json'))) {
    const model = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
    if (kind === 'block' && !(model.display || {}).fixed) continue   // a block held as an item says so with its own display
    const { elements, fixed } = resolve(model)
    if (!elements || !elements.length) continue
    seen++
    const [near, far] = depth(elements, fixed)
    if (near > PANEL - 0.5) { bad++; console.log('FAIL ' + ns + ':' + f.slice(0, -5) + ' hidden in a frame, nearest ' + near.toFixed(1) + ', farthest ' + far.toFixed(1)) }
  }
  }
}
console.log(bad + ' object(s) hidden in an item frame, ' + seen + ' models in relief')
process.exit(bad ? 1 : 0)
