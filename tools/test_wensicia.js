// Wensicia at the workshop of Salusa (dune_wensicia.js): her era only, one of her, on free ground: node tools/test_wensicia.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const structure = require('./structure_blocks.js')
const kube = path.join(__dirname, '..', 'server', 'kubejs'), src = (...p) => fs.readFileSync(path.join(kube, ...p), 'utf8')
const place = structure('salusa_workshop')

let world = [], era = 3, open = true, done = {}, said = [], tick, click
const add = (type, x, y, z, tags) => { const en = { type, x, y, z, tags: { contains: t => tags.includes(t) }, discard: () => { world = world.filter(o => o != en) } }; world.push(en); return en }
place.entities.forEach(e => add('minecraft:marker', e.pos[0], e.pos[1], e.pos[2], e.nbt.Tags))
const p = { username: 'Ann', persistentData: {}, boundingBox: { inflate: r => r }, level: { getEntitiesWithin: () => world.slice() } }
const s = { tickCount: 35 }
vm.runInNewContext(src('server_scripts', 'dune_wensicia.js'), { SLH_WAKE: 48, SLH_DIM: 'dune:salusa_secundus', slhOn: () => true, slhLoad: () => ({ open }), joueurs: () => [p], eraLoad: () => ({ era }), opsLoad: () => ({ done }),
  opsCmd: (sv, dim, c) => { const m = c.match(/^easy_npc preset import data \S+\/wensicia\.npc\.snbt (\S+) (\S+) (\S+)$/); assert(m, c); add('easy_npc:humanoid', +m[1], +m[2], +m[3], ['dune_npc_wensicia']) },
  sietchSays: (q, who, text) => said.push(text), TR: k => k, ServerEvents: { tick: f => { tick = f } }, ItemEvents: { entityInteracted: f => { click = f } } })
const her = () => { tick({ server: s }); return world.filter(e => e.tags.contains('dune_npc_wensicia')) }
const talk = n => { said = []; for (let i = 0; i < n; i++) click({ player: p, server: s, hand: 'MAIN_HAND', target: her()[0], cancel() {} }); return said }

open = false; assert.strictEqual(her().length, 0, 'closed workshop')
open = true
for (const n of [1, 2, 4, 5, 6]) { era = n; assert.strictEqual(her().length, 0, 'era ' + n) }
era = 3; assert.strictEqual(her().length, 1); assert.strictEqual(her().length, 1, 'never two')
const at = her()[0], c = [at.x, at.y, at.z].map(Math.floor)
const solid = (x, y, z) => !structure.open(place.at(x, y, z))
assert(solid(c[0], c[1] - 1, c[2]) && !solid(c[0], c[1], c[2]) && !solid(c[0], c[1] + 1, c[2]), 'she stands on the ground, in the open')
world.filter(e => e.tags.contains('slh_at_convict') || e.tags.contains('slh_at_gardener')).forEach(e => assert(Math.hypot(e.x - at.x, e.z - at.z) > 1.5, 'not on somebody'))
add('easy_npc:humanoid', 1, 1, 1, ['dune_npc_wensicia']); assert.strictEqual(her().length, 1, 'a second one goes')
const lang = JSON.parse(src('assets', 'dune', 'lang', 'en_us.json')), all = talk(3)
done = { e3_faradn: true }; const after = talk(2)
assert(after.every(k => /banished/.test(k)) && all.every(k => /free/.test(k)))
assert.strictEqual(new Set(all.concat(after)).size, 5); all.concat(after).forEach(k => assert(lang['dune.' + k], k))
era = 4; assert.strictEqual(her().length, 0, 'gone with her era')
console.log('wensicia: her era only, one of her, on free ground, five lines')
