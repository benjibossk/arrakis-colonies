// In KubeJS, e.cancel() leaves the handler at once: a line written after it never runs.
const fs = require('fs'), path = require('path')
const root = path.join(__dirname, '..', 'server', 'kubejs')
const bare = l => l.replace(/\/\/.*$/, '').trimEnd()
function dead(lines) {
  const out = []
  lines.forEach((l, i) => {
    if (!/^\s*(e|ev|event)\.cancel\(\)\s*;?$/.test(bare(l))) return
    let j = i + 1
    while (j < lines.length && !bare(lines[j]).trim()) j++
    const next = lines[j] || ''
    if (next.search(/\S/) == l.search(/\S/) && !/^\s*(return\b|\})/.test(next)) out.push(j + 1)
  })
  return out
}
if (dead(['  e.cancel()', '  menu()']).length != 1 || dead(['  menu()', '  e.cancel()   // last', '})']).length) { console.error('FAIL the check itself'); process.exit(1) }
let bad = 0, files = 0
;['server_scripts', 'startup_scripts'].forEach(d => fs.readdirSync(path.join(root, d), { recursive: true }).filter(f => String(f).endsWith('.js')).forEach(f => {
  files++
  dead(fs.readFileSync(path.join(root, d, String(f)), 'utf8').split(/\r?\n/)).forEach(n => { bad++; console.error(`FAIL ${f}:${n} never runs: it is written after cancel()`) })
}))
if (bad) process.exit(1)
console.log(`ok cancel() is last in ${files} scripts`)
