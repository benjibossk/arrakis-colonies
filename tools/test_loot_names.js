// A container whose loot table has a bad name stops the server when its chunk is made: read every .nbt of the pack.
const fs = require('fs'), path = require('path'), zlib = require('zlib')
const root = path.join(__dirname, '..', 'server', 'kubejs', 'data')
const files = []
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).forEach(e => {
  const p = path.join(dir, e.name)
  if (e.isDirectory()) walk(p)
  else if (e.name.endsWith('.nbt')) files.push(p)
})
walk(root)
const KEY = Buffer.from('\x08\x00\x09LootTable', 'latin1')
const names = raw => {
  const out = []
  for (let i = raw.indexOf(KEY); i >= 0; i = raw.indexOf(KEY, i + 1)) {
    const at = i + KEY.length
    out.push(raw.toString('utf8', at + 2, at + 2 + raw.readUInt16BE(at)))
  }
  return out
}
const wrong = name => {
  if (!/^[a-z0-9_.-]+:[a-z0-9/._-]+$/.test(name)) return 'not a name the game can read'
  const [ns, p] = name.split(':')
  if (fs.existsSync(path.join(root, ns)) && !fs.existsSync(path.join(root, ns, 'loot_table', p + '.json'))) return 'no such table'
  return ''
}
if (!wrong('dune:chests/dune:chests/x')) throw new Error('the check itself is blind')
const bad = []
let seen = 0
files.forEach(f => {
  let raw = fs.readFileSync(f)
  if (raw[0] === 0x1f && raw[1] === 0x8b) raw = zlib.gunzipSync(raw)
  names(raw).forEach(n => { seen++; const w = wrong(n); if (w) bad.push(`${path.basename(f)}: ${n}: ${w}`) })
})
if (!files.length || !seen) bad.push('no container read')
bad.forEach(b => console.log('BAD', b))
if (bad.length) process.exit(1)
console.log(`ok: ${seen} containers in ${files.length} structures`)
