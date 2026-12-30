// A script asks for a dressed soldier with "<troop>@<job>". A job that nobody drew or named shows the raw key above a bare
// soldier: this holds each one against its name in every language, its skin and its relief clothes.
const fs = require('fs'), path = require('path'), assert = require('assert')
const root = path.join(__dirname, '..'), kube = path.join(root, 'server', 'kubejs'), dir = path.join(kube, 'server_scripts')
const relief = path.join(root, 'mods-src/dune-pillards/src/main/resources/assets/dune_pillards/relief')
const worn = JSON.parse(fs.readFileSync(path.join(relief, '_regles.json'), 'utf8')).citoyens
const src = fs.readFileSync(path.join(dir, 'dune_ops.js'), 'utf8').replace(/\r/g, '')

// the real functions of dune_ops.js, alone
const from = src.indexOf('const OPS_GUISE'), to = src.indexOf('\n', src.indexOf('const opsHands'))
assert(from >= 0 && to > from, 'OPS_GUISE, opsLook and opsHands are no longer side by side in dune_ops.js')
const { opsLook, opsHands } = new Function(src.slice(from, to) + '\nreturn { opsLook, opsHands }')()

const langs = {}
fs.readdirSync(path.join(kube, 'assets')).forEach(ns => {
  const d = path.join(kube, 'assets', ns, 'lang')
  if (fs.existsSync(d)) fs.readdirSync(d).filter(f => /\.json$/.test(f)).forEach(f => {
    langs[f] = Object.assign(langs[f] || {}, JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')))
  })
})
assert(Object.keys(langs).length >= 11, 'languages are missing')

const jobs = {}
fs.readdirSync(dir).filter(f => /\.js$/.test(f)).forEach(f => {
  const text = fs.readFileSync(path.join(dir, f), 'utf8')
  for (const m of text.matchAll(/['"`][a-z_]+@([a-z_]+(?:\/[a-z_]+)?)['"`]/g)) (jobs[m[1]] = jobs[m[1]] || new Set()).add(f)
})
assert(Object.keys(jobs).length > 20, 'the dressed soldiers are no longer found in the scripts')

const wrong = []
Object.keys(jobs).forEach(job => {
  const bad = what => wrong.push(`@${job} (${[...jobs[job]].join(', ')}): ${what}`)
  const name = JSON.parse(/^,CustomName:'(.*)'$/.exec(opsLook(job))[1])
  const mark = /^dune:([a-z]+)\/([a-z]+)$/.exec(name.insertion)
  if (!mark) return bad(`the client does not read the marker ${name.insertion}`)
  Object.keys(langs).forEach(l => { if (!langs[l][name.translate]) bad(`no ${name.translate} in ${l}`) })
  const skins = path.join(kube, 'assets/minecolonies/textures/entity/citizen', mark[1])
  if (!fs.existsSync(skins) || !fs.readdirSync(skins).some(f => f.startsWith(mark[2] + 'male1'))) bad('no skin')
  const outfit = (worn[mark[1]] || {})[mark[2]]
  if (!outfit || !fs.existsSync(path.join(relief, outfit + '.json'))) bad('no relief clothes')
})
assert.strictEqual(wrong.length, 0, wrong.join('\n'))

// only those who do not fight have empty hands
assert(opsHands('pnj/waterseller') && opsHands('benegesserit/noble', true), 'a trader or a sister under escort carries the weapon of the troop')
assert(!opsHands('benegesserit/noble') && !opsHands('matretrooper', true) && !opsHands(undefined), 'a fighter lost their weapon')
console.log(`dressed soldiers: ${Object.keys(jobs).length} jobs, name, skin and relief OK`)
