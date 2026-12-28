// A message sent to a player takes components, never the plain object TO() makes for commands: that object cannot be
// encoded, and every player who should read the line is disconnected.
// Looks in every server script for TO(...), or a name that holds one, among the arguments of TR(...).
const fs = require('fs'), path = require('path'), assert = require('assert')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts')

// the text between the bracket at `from` and its partner; strings are skipped
function inside(src, from) {
  let depth = 0, quote = ''
  for (let i = from; i < src.length; i++) {
    const c = src[i]
    if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; continue }
    if (c === "'" || c === '"' || c === '`') quote = c
    else if (c === '(') depth++
    else if (c === ')' && --depth === 0) return src.slice(from + 1, i)
  }
  return src.slice(from + 1)
}
function faults(src) {
  const code = src.replace(/^[ \t]*\/\/.*$/gm, ''), out = [], held = []
  for (const m of code.matchAll(/\b(?:const|let|var)\s+(\w+)\s*=\s*TO\(/g)) held.push(m[1])
  for (const m of code.matchAll(/(?<![\w.])TR\(/g)) {
    const a = inside(code, m.index + 2)
    const bare = a.replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/g, "''")
    if (/(?<![\w.])TO\(/.test(bare) || held.some(n => new RegExp('(?<![\\w.])' + n + '(?![\\w.(])').test(bare))) out.push('TR(' + a.slice(0, 90))
  }
  return out
}

assert.strictEqual(faults("p.tell(TR('a', TO('b')).color('gold'))").length, 1)
assert.strictEqual(faults("p.tell(TR('a',\n  x ? TO('b') : 1))").length, 1)
assert.strictEqual(faults("const n = TO('b')\np.tell(TR('a', n))").length, 1)
assert.strictEqual(faults("p.tell(TR('a', TR('b'))); run(JSON.stringify(TO('c', TO('d'))))").length, 0)
let bad = 0, files = 0
for (const f of fs.readdirSync(DIR).filter(n => n.endsWith('.js'))) {
  files++
  for (const t of faults(fs.readFileSync(path.join(DIR, f), 'utf8'))) { bad++; console.log('FAIL ' + f + ': ' + t) }
}
console.log(bad + ' plain object(s) sent as text, ' + files + ' scripts')
process.exit(bad ? 1 : 0)
