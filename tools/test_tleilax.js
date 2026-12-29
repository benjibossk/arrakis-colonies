// The figures of the Bene Tleilax (dune_tleilax.js) on the false server of fake_game.js: node tools/test_tleilax.js
// One waiting ghola is one figure, also when his chunk was unloaded while the scene ended.
// At the end, the same checks on a script broken on purpose: each defect must be seen.
const fs = require('fs'), assert = require('assert')
const { makeWorld, boot, player, tagged, read } = require('./fake_game.js')
const FILE = 'dune_tleilax.js'

function play() {
  const w = makeWorld(5), text = { color: () => text }
  const api = boot(w, [FILE], ['tlShowGhola', 'tlEndGhola', 'tlSweep'], {
    duelSpot: (level, x, y, z) => ({ x: x + 2, y, z }), duelOf: () => null, boutOf: () => null, frtHolds: () => false,
    dvAtTerminal: () => null, dvBusy: () => false, dvTellraw() {}, dvButton: () => '', TR: () => text })
  const { g, s } = api, p = player(w, 'Ann', 0, 0, 'atreides'), id = String(p.uuid), kept = { tl_ghola: 'jamis' }
  p.level = s.getLevel()
  s.getAllLevels = () => [{ getAllEntities: () => w.entities.slice() }]
  p.persistentData = { getString: k => kept[k] || '', putString: (k, v) => { kept[k] = v }, getInt: k => kept[k] || 0, getDouble: k => kept[k] || 0 }
  const figures = () => tagged(w, 'dune_tl')
  const sleep = () => { const en = figures()[0]; w.entities = w.entities.filter(x => x !== en); en.alive = false; return en }

  assert(g.tlShowGhola(s, p)); assert.strictEqual(figures().length, 1, 'no ghola')
  // the player walked off and came back in time: the same one still waits
  api.join(sleep()); g.tlSweep(s)
  assert.strictEqual(figures().length, 1, 'the ghola of a running scene is thrown out')
  // the scene ends while he sleeps: he does not come back
  const first = sleep()
  g.tlEndGhola(s, id)
  api.join(first)
  assert.strictEqual(figures().length, 0, 'the ghola of an ended scene comes back')
  // and not beside the next one either
  assert(g.tlShowGhola(s, p))
  api.join(first)
  assert.strictEqual(figures().length, 1, 'two gholas for one player')
  assert(figures()[0] !== first)
  // whoever comes in all the same is swept
  w.entities.push(first); g.tlSweep(s)
  assert(figures().length === 1 && figures()[0] !== first, 'the old ghola is not swept')
}
play()

const DEFECTS = [
  ['no look at who comes back', '!tlComing && !tlLive(e.entity)', 'false'],
  ['nobody can be summoned', '!tlComing && ', ''],
  ['any ghola of the player is the right one', ' && tlGholas[id].uuid === String(en.uuid)', '']
]
const real = fs.readFileSync, src = read(FILE).replace(/\r/g, '')
DEFECTS.forEach(([name, from, to]) => {
  assert(src.indexOf(from) >= 0, `defect "${name}": the line has changed`)
  fs.readFileSync = (f, ...a) => String(f).endsWith(FILE) ? src.replace(from, () => to) : real(f, ...a)
  let seen = false
  try { play() } catch (err) { if (err.name != 'AssertionError') throw err; seen = true } finally { fs.readFileSync = real }
  assert(seen, `defect not seen: ${name}`)
})
console.log(`test_tleilax: one figure for one scene, ${DEFECTS.length} defects put back and all seen`)
