// The four people of dune_late_faces.js: where they stand, what they say, and that they leave: node tools/test_late_faces.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const kube = path.join(__dirname, '..', 'server', 'kubejs')
const src = (...p) => fs.readFileSync(path.join(kube, ...p), 'utf8').replace(/\r/g, '')
const JOBS = ['nursery', 'signaller', 'skywatcher', 'weigher']

// each one is on exactly one step, never one that ends on arrival or in a fight
const story = ['c6', 'c7', 'c8'].map(c => src('server_scripts', `dune_story_${c}.js`)).join('\n')
const faces = story.split('\n').filter(l => l.includes('face:'))
assert.strictEqual(faces.length, JOBS.length)
JOBS.forEach(j => assert.strictEqual(faces.filter(l => l.includes('@' + j + "'")).length, 1, j))
faces.forEach(l => assert(/opsStep\('\w+', '(build|give|use|search)'/.test(l), l))
assert(src('server_scripts', 'dune_ops.js').includes('lfcSecond(s, run, players)'))

// a small world: one mission, one place, one player
const cmds = []
let quit = null, soldiers = [], step = { face: 'a_soldier@weigher', place: 'here' }, loaded = true
const box = {
  OPS_WAKE: 64, console, opsLive: () => true, PlayerEvents: { loggedOut: f => { quit = f } },
  opsNow: () => step, opsLoad: () => ({}), opsDims: () => ['w'], opsLoaded: () => loaded,
  opsFar: (p, at) => Math.hypot(p.x - at.x, p.z - at.z),
  opsSoldiers: (s, dim, tag) => soldiers.filter(e => e.tags.includes(tag)),
  opsSummon: (s, run, troop, side, at, order, tags) => {
    const e = { x: at.x, z: at.z, tags, troop, side, getTags: () => ({ contains: t => tags.includes(t) }), discard: () => { soldiers = soldiers.filter(o => o != e) } }
    soldiers.push(e)
  },
  opsCmd: (s, dim, c) => cmds.push(c),
  TR: function () { return Array.from(arguments) }
}
vm.runInNewContext(src('server_scripts', 'dune_late_faces.js') + ';this.second = lfcSecond; this.line = lfcLine', box)
const run = { num: 1, step: 0, places: { here: { dim: 'w', x: 0, z: 0 } } }
const player = (uuid, x) => ({ uuid, x, z: 0, said: [], tell(t) { this.said.push(t) } })
const tick = (n, ps) => { for (let i = 0; i < n; i++) box.second({}, run, ps) }

const near = player('a', 5), far = player('b', 50)
loaded = false
tick(5, [near])
assert.strictEqual(soldiers.length, 0, 'nothing on ground that is not loaded')
loaded = true
tick(60, [near, far])
assert.strictEqual(soldiers.length, 1, 'one person, once')
assert.strictEqual(soldiers[0].side, 'ours')
assert.strictEqual(JSON.stringify(near.said.map(t => t[2][0])), JSON.stringify([1, 2, 3].map(n => 'lfc.weigher.' + n)), 'three lines, in order, once')
assert.strictEqual(far.said.length, 0)
assert(cmds.some(c => c.includes('NoAI:1b') && c.includes('Invulnerable:1b') && c.includes('HandItems:[{},{}]')))
soldiers = []
tick(5, [near])
assert.strictEqual(soldiers.length, 1, 'back when lost')
tick(5, [player('a', 90)])
assert.strictEqual(soldiers.length, 0, 'gone when the player walks away')
tick(9, [near])
assert.strictEqual(soldiers.length, 1)
assert.strictEqual(near.said.length, 3, 'nothing said twice')
box.opsSummon({}, run, step.face, 'ours', run.places.here, 'hold', ['lfc_face'])
tick(1, [near])
assert.strictEqual(soldiers.length, 1, 'never two')
quit({ server: {} })
assert.strictEqual(soldiers.length, 0, 'gone when the player leaves the game')
tick(5, [near])
assert.strictEqual(soldiers.length, 1)
step = { place: 'here' }
run.step = 1
tick(1, [near])
assert.strictEqual(soldiers.length, 0, 'gone with the step')
assert.strictEqual(box.line(0, 0, 1), 1)
assert.strictEqual(box.line(1, 1, 3), 0)
assert.strictEqual(box.line(3, 1, 99), 0)

// every text, in every language
const langs = fs.readdirSync(path.join(kube, 'assets/dune/lang'))
assert.strictEqual(langs.length, 11)
langs.forEach(l => {
  const t = JSON.parse(src('assets/dune/lang', l))
  JOBS.forEach(j => ['errant.' + j].concat([1, 2, 3].map(n => `lfc.${j}.${n}`)).forEach(k => assert(t['dune.' + k], `${l}: ${k}`)))
  assert.strictEqual(t['dune.lfc.say'].split('%s').length, 3, l)
})
console.log('late faces ok:', JOBS.length, 'people,', langs.length, 'languages')
