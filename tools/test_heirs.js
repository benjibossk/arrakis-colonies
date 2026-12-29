// The five people of dune_zz_envoys.js, on calm steps of era 3 missions: node tools/test_heirs.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const kube = path.join(__dirname, '..', 'server', 'kubejs')
const src = (...p) => fs.readFileSync(path.join(kube, ...p), 'utf8').replace(/\r/g, '')
const JOBS = ['ringer', 'copyist', 'drummer', 'cistern', 'usher']
const CALM = ['build', 'give', 'use', 'search', 'calm', 'terms']

// every mission of the story files, read for their steps only
const stories = fs.readdirSync(path.join(kube, 'server_scripts')).filter(f => /^dune_story_\w+\.js$/.test(f)).map(f => src('server_scripts', f))
function missions() {
  const OPS = {}
  stories.join('\n').split(/\n(?=  \w+: \{\n)/).forEach(block => {
    const id = block.match(/^  (\w+): \{\n/), ways = {}
    let way = null
    if (!id) return
    block.split(/\n  \}/)[0].split('\n').forEach(line => {
      const w = line.match(/^      (\w+): \[\s*$/), s = line.match(/^        opsStep\('(\w+)', '(\w+)'/)
      if (w) way = ways[w[1]] = []
      else if (s && way) way.push({ id: s[1], kind: s[2] })
    })
    if (Object.keys(ways).length) OPS[id[1]] = { ways, text: block.split(/\n  \}/)[0] }
  })
  return OPS
}
// the script run on a list of missions; what it names, and what it marked
function envoys(OPS, text) {
  const box = { OPS }
  vm.runInNewContext(text + ';this.table = ENV_FACES', box)
  return box.table
}
function check(OPS, text) {
  const table = envoys(OPS, text), used = []
  Object.keys(table).forEach(face => Object.keys(table[face]).forEach(op => table[face][op].forEach(id => {
    assert(OPS[op], 'mission gone: ' + op)
    const steps = [].concat(...Object.values(OPS[op].ways)).filter(s => s.id == id)
    assert.strictEqual(steps.length, 1, `step gone or not alone: ${op}.${id}`)
    assert(CALM.includes(steps[0].kind), `not a calm step: ${op}.${id} (${steps[0].kind})`)
    assert.strictEqual(steps[0].face, face, `no face on ${op}.${id}`)
    assert(!new RegExp(`at: '${id}'`).test(OPS[op].text), `a turn replaces ${op}.${id}`)
    assert(!new RegExp(`opsStep\\('${id}',.*face:`).test(OPS[op].text), `${op}.${id} has a face already`)
    used.push(face.split('@')[1])
  })))
  assert.deepStrictEqual([...new Set(used)].sort(), JOBS.slice().sort())
  return used.length
}
const script = src('server_scripts', 'dune_zz_envoys.js')
const count = check(missions(), script)
assert.strictEqual(count, 12)

// the faults are seen: a mission or a step that is gone, a fight, a step that ends on arrival
const broken = (from, to) => { assert(script.includes(from), from); return () => check(missions(), script.replace(from, to)) }
assert.throws(broken('m3_tyekanik:', 'm3_gone:'), /mission gone: m3_gone/)
assert.throws(broken("'ranks'", "'gone'"), /step gone or not alone: m3_tyekanik\.gone/)
assert.throws(broken("['price']", "['seller']"), /not a calm step/)
assert.throws(broken("'rail', 'alms'", "'sermon', 'alms'"), /not a calm step/)
assert.throws(broken("['ranks']", "['preacher']"), /not a calm step/)
// in game a step or a mission that is gone is only skipped: the text of the mission stays
assert.doesNotThrow(() => envoys({}, script))

// drawn, with skins and relief
const root = path.join(__dirname, '..')
const rules = JSON.parse(fs.readFileSync(path.join(root, 'mods-src/dune-pillards/src/main/resources/assets/dune_pillards/relief/_regles.json'), 'utf8'))
JOBS.forEach(j => {
  assert.strictEqual(rules.citoyens.errants[j], 'er_' + j)
  assert(fs.existsSync(path.join(root, `mods-src/dune-pillards/src/main/resources/assets/dune_pillards/relief/er_${j}.json`)), j)
  'abdw'.split('').forEach(t => assert(fs.existsSync(path.join(kube, `assets/minecolonies/textures/entity/citizen/errants/${j}male1_${t}.png`)), j + t))
})

// every text, in every language
const langs = fs.readdirSync(path.join(kube, 'assets/dune/lang'))
assert.strictEqual(langs.length, 11)
langs.forEach(l => {
  const t = JSON.parse(src('assets/dune/lang', l))
  JOBS.forEach(j => ['errant.' + j].concat([1, 2, 3].map(n => `lfc.${j}.${n}`)).forEach(k => assert(t['dune.' + k], `${l}: ${k}`)))
})
console.log('heirs ok:', JOBS.length, 'people,', count, 'steps,', langs.length, 'languages')
