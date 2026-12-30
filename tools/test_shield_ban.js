// Shields under the God Emperor (dune_shield_ban.js): the warning first, one note a day, never the hunt by a shield
// alone, the shield itself untouched, nothing in the other eras: node tools/test_shield_ban.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const src = f => fs.readFileSync(path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts', f), 'utf8').replace(/\r/g, '')

let era = 4, now = 1000, run = null, lit = true, near = [], told = [], tick
const level = { getEntitiesWithin: () => near }
const s = { tickCount: 71, players: [], persistentData: { v: {}, getString: k => s.persistentData.v[k] || '', putString: (k, v) => { s.persistentData.v[k] = v } },
  overworld: () => ({ time: now }), tell: t => told.push('all ' + t) }
s.players.size = () => s.players.length
const player = (name, mode) => ({ username: name, server: s, level, persistentData: {}, boundingBox: { inflate: r => r }, isCreative: () => mode == 'creative', isSpectator: () => mode == 'spectator' })
const guard = (look, type, dead) => ({ type: type || 'dune_creatures:atreides_trooper', alive: !dead, getCustomName: () => look && { getStyle: () => ({ getInsertion: () => look }) } })
const text = k => ({ color: () => k })
const box = { console, eraLoad: () => ({ era }), opsLoad: () => ({ run }), ServerEvents: { tick: f => { tick = f }, commandRegistry() {} }, BOUCLIER: { isOn: () => lit },
  TR: text, TO: k => ({ translate: k }), dvTellraw: (sv, p, parts) => told.push(p.username + ' ' + parts.map(x => x.translate || '').join('')) }
const quota = src('dune_quota.js')
vm.runInNewContext(src('dune_quota_engine.js') + quota.slice(quota.indexOf('const quotaLoad'), quota.indexOf('const quotaTakes')) + src('dune_shield_ban.js') + '\nthis.Q = { quotaLoad, quotaSave }', box)
const watch = n => { const q = box.Q.quotaLoad(s); if (n != null) { q.watch = n; box.Q.quotaSave(s, q) } return q.watch }
const look = () => { told = []; tick({ server: s }); return told.join(' | ') }

const paul = player('Ann'), bob = player('Bob'), fish = guard('dune:errants/fishspeaker')
s.players.push(paul)
assert.strictEqual(look(), '', 'nobody near')
near = [guard(null), guard('dune:atreides/trooper'), guard('dune:errants/fishspeaker', 'minecraft:villager'), guard('dune:errants/fishspeaker', null, true)]
assert.strictEqual(look(), '', 'other soldiers do not care')
near.push(fish)
lit = false; assert.strictEqual(look(), '', 'a shield put out'); lit = true
for (const other of [1, 2, 3, 5, 6]) { era = other; assert.strictEqual(look(), '', 'era ' + other) }
era = 4
assert(/warn/.test(look()) && watch() == 0, 'the warning comes first and costs nothing')
now += 100; assert.strictEqual(look(), '', 'time to put it out')
now += 200; assert(/noted/.test(look()) && watch() == 1, 'kept lit: noted')
now += 400; assert(look() == '' && watch() == 1, 'once a day')
s.players.push(bob); look(); now += 400
assert(look() == '' && watch() == 1, 'once a day for the whole group')
now += 24000; assert(/Ann.*warn/.test(look()) && watch() == 1, 'the next day starts with a warning again')
run = {}; now += 400; assert(look() == '' && watch() == 1, 'nothing is noted during a mission'); run = null
watch(5); now += 400; look(); assert.strictEqual(watch(), 6)
now += 24000; look(); now += 400; look(); assert.strictEqual(watch(), 6, 'a shield alone never starts the hunt')
now = 50; assert(/warn/.test(look()), 'a world set back')
s.players.splice(0, 2, player('Op', 'creative'), player('Eye', 'spectator')); assert.strictEqual(look(), '')
assert(!/setItem|count--|clear|curios|\.stop\(|\.cut\(/i.test(src('dune_shield_ban.js').replace(/\/\/.*/g, '')), 'the shield is never touched')
console.log('shield ban: warning, note, group limit, mission, other eras, world set back')
