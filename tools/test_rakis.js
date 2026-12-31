// The last fight for Rakis on the false server of test_fall.js (dune_rakis.js): node tools/test_rakis.js
const fs = require('fs'), path = require('path'), assert = require('assert')
const real = fs.readFileSync.bind(fs)
const DIR = path.join(__dirname, '../server/kubejs/server_scripts')
let defect = null
const harness = real(path.join(__dirname, 'test_fall.js'), 'utf8').replace(/\r/g, '').split('// ---------- the scenarios ----------')[0]
  .replace("'dune_fall.js']", "'dune_fall.js', 'dune_rakis_engine.js', 'dune_rakis.js']")
  .replace('frontId:', "eraLoad: () => ({}), eraChoice: () => told.rakis, frontId:")
  .replace("'fallReset', 'fallSkip',", "'fallReset', 'fallSkip', 'rakisCard', 'rakisSwitch', 'rakisOnly', 'fallTest', 'RK_CRADLE',")
const mine = new Function('require', '__dirname', "const told = { rakis: 'lost' }\n" + harness + '\nreturn { world, clean, inBattle, G, fs, told }')(require, __dirname)
const { world, clean, G } = mine
// the harness patches fs for its own defects: ours go over it
const under = fs.readFileSync
fs.readFileSync = function (file, enc) {
  const out = under(file, enc)
  if (!defect || path.basename(String(file)) != defect[1]) return out
  return String(out).replace(/\r/g, '').replace(defect[2], () => defect[3])
}

// the world's answer on Rakis, as dune_eras.js would tell it
const { told } = mine
const open = t => t.api.g.rakisSwitch(t.api.s, t.people[0], true)

const scenarios = {
  'closed until an operator opens it, and only where Rakis was lost': () => {
    told.rakis = 'lost'
    const t = world(['ana']), p = t.people[0], g = () => t.api.g
    assert.strictEqual(g().fallStart(t.api.s, p, 'r'), false, 'closed')
    t.open()
    assert.strictEqual(g().fallStart(t.api.s, p, 'r'), false, 'the switch of Arrakeen does not open it')
    open(t)
    told.rakis = 'saved'
    assert.strictEqual(g().fallStart(t.api.s, p, 'r'), false, 'Rakis was saved')
    told.rakis = ''
    assert.strictEqual(g().fallStart(t.api.s, p, 'r'), false, 'nothing decided')
    told.rakis = 'lost'
    assert.strictEqual(g().fallStart(t.api.s, p, 'r'), true)
  },
  'the op test works anywhere, skip ends it, nothing is left': () => {
    told.rakis = 'saved'
    const t = world(['ana']), p = t.people[0], g = () => t.api.g
    g().fallTest(t.api.s, p, 'r')
    assert.strictEqual(t.state().run.ch, 'r')
    t.run(2)
    g().fallJoin(t.api.s, p)
    t.run(200)
    assert.ok(G.tagged(t.w, 'dfl_ours').length > 0 && G.tagged(t.w, 'dfl_theirs').length > 0, 'soldiers of both sides')
    for (let i = 0; i < 30 && t.state().run; i++) { g().rakisOnly(t.api.s, p, g().fallSkip); t.run(2) }
    t.run(120)
    clean(t, 'skip')
    assert.strictEqual(p.x, 1000, 'back where they were')
  },
  'a player by the cradle hauls, and the end is paid once': () => {
    told.rakis = 'lost'
    const t = world(['ana']), p = t.people[0], g = () => t.api.g
    open(t)
    g().fallStart(t.api.s, p, 'r')
    t.run(2)
    g().fallJoin(t.api.s, p)
    const x = t.state()
    x.run.b.t = 620
    g().fallSave(t.api.s, x)
    const haul = () => t.state().run.b.rk.haul
    p.x = 60; p.z = 60
    let before = haul()
    t.run(10)
    const far = haul() - before
    p.x = g().RK_CRADLE.x; p.z = g().RK_CRADLE.z
    before = haul()
    t.run(10)
    assert.ok(haul() - before > far + 1, 'the hand counts: ' + (haul() - before) + ' against ' + far)
    const y = t.state()
    Object.assign(y.run.b, { t: 1318 })
    y.run.b.rk.aboard = false
    y.run.b.civ.safe = 60
    y.run.b.rk.ships = 0
    g().fallSave(t.api.s, y)
    t.run(10)
    t.run(120)
    clean(t, 'end')
    assert.deepStrictEqual(t.f.gifts, [["ana", 60]], "everyone saved but no worm and no ship: the middle tier")
    assert.strictEqual(JSON.stringify(t.state().done), '{"rakis|fair_end":1}')
  },
  'skip and clean leave a battle of Arrakeen alone': () => {
    told.rakis = 'lost'
    const t = world(['ana']), p = t.people[0], g = () => t.api.g
    t.open()
    t.treason()
    g().fallStart(t.api.s, p, 'a')
    g().rakisOnly(t.api.s, p, g().fallStop)
    assert.strictEqual(t.state().run.ch, 'a')
  }
}
const passes = () => Object.keys(scenarios).filter(name => {
  try { scenarios[name](); return false } catch (err) {
    if (!defect) console.error(name + ': ' + (err.stack || err.message).split('\n').slice(0, 6).join('\n'))
    return true
  }
})
assert.strictEqual(passes().length, 0, 'scenarios failed')
const DEFECTS = [
  ['offered where Rakis was saved', 'dune_rakis.js', "== 'lost'", "!= ''"],
  ['the gate is not asked', 'dune_fall.js', "if (ch == 'r') return rakisMay(s)", "if (ch == 'r') return true"],
  ['the switch of Arrakeen opens it', 'dune_fall.js', "!(ch == 'r' ? x.ron : x.on)", '!x.on'],
  ['the cradle is never asked', 'dune_fall.js', "if (run.ch == 'r') rakisWorks(s, x, here)", ''],
  ['another tier is paid', 'dune_fall.js', "ch == 'r' ? rakisTier(b) : ", ''],
  ['clean stops any battle', 'dune_rakis.js', "if (x.run && x.run.ch != 'r')", 'if (false)']
]
DEFECTS.forEach(d => assert.strictEqual(real(path.join(DIR, d[1]), 'utf8').replace(/\r/g, '').split(d[2]).length, 2, 'defect no longer fits: ' + d[0]))
const missed = DEFECTS.filter(d => { defect = d; const f = passes(); defect = null; return !f.length }).map(d => d[0])
assert.deepStrictEqual(missed, [], 'defects not caught')
console.log(`ok: ${Object.keys(scenarios).length} scenarios of the last fight for Rakis, ${DEFECTS.length}/${DEFECTS.length} defects caught`)
