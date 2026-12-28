// Runs every server script once, in the order KubeJS loads them (priority, then name), in one shared scope.
// A script that uses, while it loads, a constant of a script loaded after it stops there in the game: whatever follows
// is never registered. The unit tests join the files by hand in the right order, so they cannot see it.
// Everything Minecraft or KubeJS gives is a stand-in that answers to anything; only names of our own scripts are judged.
const fs = require('fs'), vm = require('vm'), path = require('path')

const PER_FILE = 5000
function anything() {
  const it = new Proxy(function () {}, {
    get: (t, k) => k === Symbol.toPrimitive ? h => h == 'number' ? 0 : '' : k === Symbol.iterator ? () => [][Symbol.iterator]()
      : k == 'length' ? 0 : k == 'toString' ? () => '' : k == 'prototype' ? t.prototype : it,
    apply: () => it, construct: () => it, set: () => true, has: () => true
  })
  return it
}
function load(files) {
  const priority = f => { const m = f.text.match(/^\/\/ *priority: *(-?\d+)/m); return m ? Number(m[1]) : 0 }
  const order = files.slice().sort((a, b) => priority(b) - priority(a) || (a.name < b.name ? -1 : 1))
  const ours = {}
  order.forEach(f => { for (const m of f.text.matchAll(/^(?:const|let|var|function) +([A-Za-z_$][\w$]*)/gm)) ours[m[1]] = f.name })
  const given = {}
  // a name nobody of ours declares comes from KubeJS or a mod: give it, and start again
  for (;;) {
    const bad = [], other = []
    let missing = null
    // `global` can be read here, and changed only by the startup scripts
    const shared = new Proxy({}, { get: (t, k) => typeof k == 'string' ? anything() : undefined, set: (t, k) => { throw new Error(`global.${String(k)} written by a server script`) } })
    const ctx = vm.createContext(Object.assign({ console: { log() {}, info() {}, warn() {}, error() {} }, global: shared }, given))
    for (const f of order) {
      try { vm.runInContext(f.text, ctx, { filename: f.name, timeout: PER_FILE }) }
      catch (e) {
        const m = /^(?:Cannot access '([\w$]+)' before init|([\w$]+) is not defined)/.exec(e.message), name = m && (m[1] || m[2])
        const line = (String(e.stack).match(new RegExp(f.name.replace(/\./g, '\\.') + ':(\\d+)')) || [])[1]
        if (name && !ours[name] && !(name in given)) { missing = name; break }
        if (name && ours[name]) bad.push(`${f.name}:${line} uses ${name} of ${ours[name]}, which loads later`)
        else if (/^global\./.test(e.message)) bad.push(`${f.name}:${line} ${e.message}`)
        else other.push(`${f.name}:${line} ${e.message}`)
      }
    }
    if (!missing) return { bad, other, count: order.length }
    given[missing] = anything()
  }
}

// the check itself must see the faults it is for
const seen = l => load(l.map(q => ({ name: q[0], text: q[1] }))).bad.length
const engine = ['a_engine.js', 'const A_N = 3'], user = ['a.js', 'Hook.on(A_N, () => 1)']
if (seen([user, engine]) != 1 || seen([user, ['a_engine.js', '// priority: 1\n' + engine[1]]]) != 0 ||
  seen([['a.js', 'Hook.on(() => A_N)'], engine]) != 0 || seen([['a.js', 'global.x = 1']]) != 1) {
  console.log('FAIL: this check no longer sees a bad load order'); process.exit(1)
}

const dir = path.join(__dirname, '../server/kubejs/server_scripts')
const files = fs.readdirSync(dir, { recursive: true }).map(String).filter(f => f.endsWith('.js')).map(f => ({ name: f.replace(/\\/g, '/'), text: fs.readFileSync(path.join(dir, f), 'utf8') }))
const r = load(files)
r.bad.forEach(b => console.log('FAIL: ' + b))
// a stand-in cannot carry every script to its end: say which ones were not judged to the last line
r.other.forEach(b => console.log('not judged to the end: ' + b))
console.log(`${r.bad.length} problem(s), ${r.count} scripts`)
process.exit(r.bad.length ? 1 : 0)
