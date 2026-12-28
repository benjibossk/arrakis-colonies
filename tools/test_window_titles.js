// The title of a dune-ui window with nobody speaking is the topic of its first message: a contract,
// the smugglers' account or a spice lease must not read "World". Topic.java is read, not run.
const fs = require('fs'), path = require('path'), assert = require('assert')
const root = path.join(__dirname, '..')
const java = fs.readFileSync(path.join(root, 'mods-src/dune-ui/src/main/java/fr/dune/ui/client/Topic.java'), 'utf8')
const topics = [...java.matchAll(/^ {4}([A-Z]+)\(0x\w+((?:,\s*"[^"]*")*)\)[,;]/gm)]
  .map(m => [m[1], [...m[2].matchAll(/"([^"]*)"/g)].map(x => x[1])])
const prefixes = [...java.matchAll(/parts\[1\]\.startsWith\("([^"]+)"\)\) \{\s*return (\w+);/g)].map(m => [m[1], m[2]])
const topicOf = key => {
  const part = key.split('.')[1]
  const found = prefixes.find(p => part.startsWith(p[0])) || topics.find(t => t[1].includes(part))
  if (!found) return 'WORLD'
  return Array.isArray(found[1]) ? found[0] : found[1]
}
assert(topics.length >= 5, 'Topic.java was not understood')
const words = JSON.parse(fs.readFileSync(path.join(root, 'server/kubejs/assets/dune/lang/en_us.json'), 'utf8'))
const keys = Object.keys(words).filter(k => /^dune\.(ct_|smb\.|spr\.)/.test(k))
assert(keys.includes('dune.ct_title') && keys.includes('dune.smb.card') && keys.includes('dune.spr.offer'))
for (const k of keys) assert.strictEqual(topicOf(k), 'TRADE', k + ' is titled ' + topicOf(k))
console.log('window titles: ' + keys.length + ' keys read as trade')
