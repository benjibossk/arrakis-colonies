// A MineColonies raider (RaiderMeleeAI) that hits looks up a damage type under the translation key of its own name. No
// data/minecolonies/damage_type/<key>.json, and its AI fails at each blow. This lists every name the scripts give to one.
// A new place that calls a raider, or a new way to write its name, must be added below: the test fails until it is.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const root = path.join(__dirname, '..', 'server', 'kubejs'), dir = path.join(root, 'server_scripts')
const types = path.join(root, 'data', 'minecolonies', 'damage_type')
const real = {}
fs.readdirSync(dir).filter(f => /\.js$/.test(f)).forEach(f => { real[f] = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r/g, '') })
const files = fs.readdirSync(types).map(f => f.replace(/\.json$/, ''))

// a top-level table of a script, worked out alone
const table = (src, file, name) => {
  const at = src[file].search(new RegExp('^const ' + name + ' = ', 'm'))
  assert(at >= 0, `${name} is no longer in ${file}`)
  const from = src[file].slice(at), end = /\n[}\]]/.exec(from)
  return vm.runInNewContext('(' + from.slice(from.indexOf('=') + 1, end.index + 2) + ')')
}
// the names a script writes with a variable: [file, what is written, the keys it stands for]
const WRITTEN = [
  ['dune_camps.js', 'dune.npc.${f}_captain', src => { const c = table(src, 'dune_camps.js', 'DUNE_CAMPS'); return Object.keys(c).filter(f => c[f].chief).map(f => `dune.npc.${f}_captain`) }],
  // the opponents of the ladder of blades: the lines of dune_blade.js which added() reads
  ['dune_blade.js', '${k.name}', src => added({ 'dune_blade.js': src['dune_blade.js'] })],
  // the armed men of the network of Kynes: every name given to netMan, in both scripts
  ['dune_network.js', '${name}', src => [].concat(...['dune_network.js', 'dune_network_after.js'].map(f => [...src[f].matchAll(/ netMan\(s, [^'\n]*'([^']+)'( \+ kind)?/g)].map(m => m[2] ? [.../NET_BAND = \{([^}]*)\}/.exec(src['dune_network_engine.js'])[1].matchAll(/(\w+):/g)].map(k => k[1]).map(k => m[1] + k) : [m[1]]))).flat()],
  // the enemies of the trial of Salusa Secundus: one key for each kind of SLS_FOES
  ['dune_salusa.js', 'dune.salusa.foe.${kind}', () => ['hunter', 'prisoner', 'sardaukar', 'operator', 'head'].map(k => 'dune.salusa.foe.' + k)],
  // the master in his house and the pupil: NoAI and invulnerable, nobody dies by them
  ['dune_blade_after.js', '${name}', () => []],
  ['dune_champions.js', 'dune.champ.name.${k}', src => Object.keys(table(src, 'dune_champions_engine.js', 'CHAMPIONS')).map(k => 'dune.champ.name.' + k)],
  ['dune_duel.js', '${title}', src => Object.values(table(src, 'dune_duel.js', 'DUELS')).map(d => d.name).concat(added(src))],
  ['dune_imperium.js', 'entity.dune.sardaukar_${m.rank}', src => table(src, 'dune_imperium.js', 'SARDAUKAR_SQUAD').map(m => 'entity.dune.sardaukar_' + m.rank)]
]
// opponents added to DUELS by another script: DUELS[...] = { name: 'a' } or { name: x ? 'a' : 'b' }
const added = src => {
  const out = []
  Object.keys(src).forEach(f => (src[f].match(/DUELS\[[^\]]*\] = .*/g) || []).forEach(line => {
    const name = /name: (?:\w+ \? '([^']+)' : )?'([^']+)'/.exec(line)
    assert(name, `${f}: the name of this opponent cannot be read: ${line.slice(0, 80)}`)
    out.push(...name.slice(1).filter(x => x))
  }))
  return out
}
// where a raider is called, and how many times in each script
const PLACES = { 'dune_rockline.js': 1, 'dune_blade.js': 1, 'dune_blade_after.js': 1, 'dune_ixian.js': 1, 'dune_jihad.js': 1, 'dune_ixian_sources.js': 1, 'dune_network.js': 1, 'dune_boss.js': 1, 'dune_camps.js': 2, 'dune_case.js': 1, 'dune_champions.js': 1, 'dune_duel.js': 1, 'dune_enfeil.js': 1, 'dune_freight.js': 1, 'dune_imperium.js': 1, 'dune_industry.js': 1, 'dune_lostsietch.js': 1, 'dune_salusa.js': 1, 'dune_sea.js': 1, 'dune_dig_rivals.js': 1, 'dune_createlife.js': 1 }
// a call: the body written out, or any top-level constant of any script which holds a MineColonies body (or DUEL_TYPE)
const raider = src => {
  const consts = ['DUEL_TYPE']
  Object.keys(src).forEach(f => { for (const m of src[f].matchAll(/^const (\w+) = (?:['"`]minecolonies:|DUEL_TYPE\b)/gm)) consts.push(m[1]) })
  return new RegExp('summon (?:minecolonies:|\\$\\{(?:' + consts.join('|') + ')\\})', 'g')
}

function names(src) {
  const out = [], bodies = {}, RAIDER = raider(src)
  Object.keys(src).forEach(f => {
    const n = (src[f].match(RAIDER) || []).length
    assert.strictEqual(n, PLACES[f] || 0, `${f} calls ${n} raiders, ${PLACES[f] || 0} known: add it to PLACES`)
    if (!n) return
    // the text of each call, with the line above it (dune_enfeil.js writes the name first)
    for (const m of src[f].matchAll(RAIDER)) {
      const head = src[f].lastIndexOf('\n\n', m.index), tail = src[f].indexOf('Tags:', m.index)
      bodies[f] = (bodies[f] || '') + src[f].slice(head, tail)
    }
    for (const m of bodies[f].matchAll(/"translate":"([^"]+)"/g)) {
      if (m[1].indexOf('$') < 0) { out.push([f, m[1]]); continue }
      const known = WRITTEN.find(w => w[0] == f && w[1] == m[1])
      assert(known, `${f}: ${m[1]} is not known: add it to WRITTEN`)
      known[2](src).forEach(k => out.push([f, k]))
    }
  })
  // the fighters of a camp: a plain text, or a name to translate
  Object.values(table(src, 'dune_camps.js', 'DUNE_CAMPS')).forEach(c => { const m = /"translate":"([^"]+)"/.exec(c.name || ''); if (m) out.push(['dune_camps.js', m[1]]) })
  // the raiders of a siege, named after their House
  Object.values(table(src, 'dune_pillards.js', 'PILLARDS_MAISONS')).forEach(m => out.push(['dune_pillards.js', m.nom]))
  return out
}
function check(src, have) {
  const all = names(src), lost = [...new Set(all.filter(n => have.indexOf(n[1]) < 0).map(n => n[0] + ' ' + n[1]))]
  assert.deepStrictEqual(lost, [], 'no damage type for the name of a raider')
  return all
}
const all = check(real, files)
files.forEach(f => {
  const d = JSON.parse(fs.readFileSync(path.join(types, f + '.json'), 'utf8'))
  assert(d.message_id && d.scaling && typeof d.exhaustion == 'number', f + ': not a damage type')
})
const used = new Set(all.map(n => n[1]))
console.log(`raider names: ${used.size} names, each has its damage type` + (files.some(f => !used.has(f)) ? '; files no script uses: ' + files.filter(f => !used.has(f)).join(', ') : ''))

// each defect put back must be seen
const put = (file, from, to) => { assert(real[file].indexOf(from) >= 0, `the line has changed in ${file}: ${from}`); return Object.assign({}, real, { [file]: real[file].split(from).join(to) }) }
let defects = 0
const seen = (name, src, have, why) => { assert.throws(() => check(src, have), why, 'not seen: ' + name); defects++ }
;[...used].forEach(k => seen('the file of ' + k + ' is missing', real, files.filter(f => f != k), /no damage type/))
seen('a new champion', put('dune_champions_engine.js', "  atreides: { world: 'caladan'", "  ix: { world: 'ix' },\n  atreides: { world: 'caladan'"), files, /dune\.champ\.name\.ix/)
seen('a champion under another key', put('dune_champions.js', 'dune.champ.name.${k}', 'dune.champ.title.${k}'), files, /add it to WRITTEN/)
seen('a new kind of opponent', put('dune_tleilax.js', "name: 'dune.tleilax.dancer'", "name: 'dune.tleilax.other'"), files, /dune\.tleilax\.other/)
seen('a body under a constant of its own', Object.assign({}, real, { 'dune_new.js': "const NEW_BODY = 'minecolonies:barbarian'\nconst x = `summon ${NEW_BODY} ~ ~ ~`\n" }), files, /add it to PLACES/)
seen('another man of the network', put('dune_network_after.js', "'dune.net.band.' + kind", "'dune.net.gang.' + kind"), files, /dune\.net\.gang/)
seen('a raider called elsewhere', Object.assign({}, real, { 'dune_new.js': 'const x = `summon minecolonies:barbarian ~ ~ ~`\n' }), files, /add it to PLACES/)
console.log(`raider names ok, ${defects} defects put back and all seen`)
