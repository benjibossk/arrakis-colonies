// Lady Fenring's note in the garden of the Residency (dune_rsd.js): node tools/test_rsd_note.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const kube = path.join(__dirname, '..', 'server', 'kubejs'), src = (...p) => fs.readFileSync(path.join(kube, ...p), 'utf8')
const city = require('./structure_blocks.js')('arrakeen')
const gardener = city.entities.find(e => (e.nbt.Tags || []).includes('rsd_gardener')).pos.map(Math.floor)
let near = 0
for (let x = -8; x <= 8; x++) for (let y = -2; y <= 4; y++) for (let z = -8; z <= 8; z++)
  if (city.at(gardener[0] + x, gardener[1] + y, gardener[2] + z) == 'minecraft:big_dripleaf' && Math.hypot(x, y, z) < 7) near++
assert(near >= 3, 'great leaves near the gardener: ' + near)

const ids = {}, noop = () => 0, told = []
let era = 1, house = 'atreides', garden = true, person
const text = key => { const t = { key, color: () => t, append: o => { t.key += '+' + o.key; return t } }; return t }
const any = () => new Proxy(function () {}, { get: (t, k) => k == Symbol.toPrimitive ? () => '' : any(), apply: any, construct: any })
vm.runInNewContext(src('server_scripts', 'dune_rsd.js'), { console, Java: { loadClass: any }, TR: text, TO: text, Text: { of: text }, eraLoad: () => ({ era }), getFaction: () => house,
  resultat: (s, c) => { assert.strictEqual(c, 'execute at Ann if entity @e[tag=rsd_gardener,distance=..8]'); return garden ? 1 : 0 },
  ItemEvents: { entityInteracted: f => { person = person || f } }, ServerEvents: any(), PlayerEvents: any(), BlockEvents: new Proxy({}, { get: () => (id, f) => { ids[id] = f } }) })
const p = { username: 'Ann', tell: t => told.push(t.key) }
const leaf = hand => { told.length = 0; ids['minecraft:big_dripleaf']({ player: p, server: {}, hand: hand || 'MAIN_HAND' }); return told.join() }
const ask = () => { told.length = 0; person({ player: p, server: {}, hand: 'MAIN_HAND', target: { tags: { contains: t => t == 'rsd_gardener' } } }); return told.join() }
assert.strictEqual(leaf(), 'rsd.note,rsd.note.blind'); house = 'bene_gesserit'; assert.strictEqual(leaf(), 'rsd.note,rsd.note.dots')
assert.strictEqual(leaf('OFF_HAND'), ''); assert(ask().endsWith('rsd.gardener.note'))
garden = false; assert.strictEqual(leaf(), '', 'a leaf elsewhere'); garden = true
for (era = 2; era <= 6; era++) { assert.strictEqual(leaf(), ''); assert(ask().endsWith('rsd.gardener.say')) }
console.log(`residency note: ${near} great leaves by the gardener, first era only, the dots for a Sister`)
