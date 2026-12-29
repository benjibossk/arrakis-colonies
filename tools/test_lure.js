// The shield lure (dune_lure.js, fr.dune.worms.decoy): node tools/test_lure.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const root = path.join(__dirname, '..')
const file = f => fs.readFileSync(path.join(root, f), 'utf8')

const blocks = {}, on = {}, told = [], beats = [], data = {}, recipes = []
let base = false, later = false
const k = (x, y, z) => x + ',' + y + ',' + z
const level = {
  dimension: 'dune:arrakis', hasChunk: () => !later,
  getBlock: (x, y, z) => ({ id: blocks[k(x, y, z)] || 'minecraft:air', set: id => { blocks[k(x, y, z)] = id } })
}
const player = (name, x) => ({ username: name, x, z: 0, level, isPlayer: () => true, tell: t => told.push(name + ':' + t.key) })
const owner = player('Chani', 0), far = player('Stilgar', 500), near = player('Rabban', 40)
const server = {
  players: [owner, far, near], getLevel: () => level,
  persistentData: { getString: n => data[n] || '', putString: (n, v) => { data[n] = v } }
}
const group = name => new Proxy({}, { get: (_, ev) => (...a) => (on[name + '.' + ev] = on[name + '.' + ev] || []).push(a) })
const ctx = vm.createContext({
  console, SAND: ['minecraft:sand', 'dunemm:spice_sand'], immInBase: () => base,
  TR: key => ({ key, color () { return this } }),
  Java: { loadClass: () => ({ beat: (l, x, y, z) => beats.push(k(x, y, z)), runningBetween: () => beats.length > 0 }) },
  ServerEvents: group('ServerEvents'), BlockEvents: group('BlockEvents')
})
vm.runInContext(file('server/kubejs/server_scripts/dune_lure.js') + '\n;this.g = { dcyBetween, DCY_ARM, DCY_LIFE }', ctx)
const { DCY_ARM, DCY_LIFE } = ctx.g
const run = ticks => { told.length = 0; for (let i = 0; i < ticks; i++) on['ServerEvents.tick'].forEach(a => a[0]({ server })); return told.slice() }
const place = (x, y, z, by) => {
  told.length = 0
  let cancelled = false
  blocks[k(x, y, z)] = 'dune:shield_decoy'
  on['BlockEvents.placed'].forEach(a => a[1]({ entity: by || owner, server, block: { x, y, z, level, pos: {} }, cancel: () => { cancelled = true } }))
  if (cancelled) delete blocks[k(x, y, z)]
  return !cancelled
}
const list = () => JSON.parse(data.dcy_list || '[]')

// refused off the sand, and by a base or a colony
assert.ok(!place(0, 64, 0), 'not on rock')
assert.deepStrictEqual(told, ['Chani:dcy.sand_only'])
blocks[k(0, 63, 0)] = 'minecraft:sand'
base = true
assert.ok(!place(0, 64, 0), 'not by a base')
assert.deepStrictEqual(told, ['Chani:dcy.not_here'])
base = false
assert.ok(place(0, 64, 0))

// left bare on the sand it stays silent
run(DCY_ARM * 3)
assert.strictEqual(beats.length, 0, 'a lure that is not buried does not hum')
// covered: the delay to get away, then one beat a second
blocks[k(0, 65, 0)] = 'minecraft:sand'
assert.deepStrictEqual(run(20), ['Chani:dcy.armed'])
run(DCY_ARM - 20)
assert.strictEqual(beats.length, 0, 'it waits before humming')
assert.deepStrictEqual(run(20), ['Chani:dcy.humming', 'Rabban:dcy.humming'], 'the owner and whoever stands near are told, no side')
run(100)
assert.strictEqual(beats.length, 6)
assert.ok(ctx.g.dcyBetween(level, 100, 0, 80, 400))
// uncovered, it is silent again
delete blocks[k(0, 65, 0)]
beats.length = 0
run(200)
assert.strictEqual(beats.length, 0)
blocks[k(0, 65, 0)] = 'minecraft:sand'
// an unloaded chunk keeps it as it is
later = true
run(200)
assert.strictEqual(beats.length, 0)
assert.strictEqual(list().length, 1)
later = false
// it burns out into sand
run(DCY_ARM + DCY_LIFE + 40)
assert.strictEqual(blocks[k(0, 64, 0)], 'minecraft:sand')
assert.strictEqual(list().length, 0)
assert.ok(beats.length <= DCY_LIFE / 20, 'it does not hum forever')

// swallowed or dug up: forgotten
assert.ok(place(0, 64, 0))
delete blocks[k(0, 64, 0)]
run(20)
assert.strictEqual(list().length, 0)

// a few per player
for (let i = 1; i <= 2; i++) { blocks[k(i, 63, 0)] = 'minecraft:sand'; assert.ok(place(i, 64, 0)) }
blocks[k(3, 63, 0)] = 'minecraft:sand'
assert.ok(!place(3, 64, 0))
assert.deepStrictEqual(told, ['Chani:dcy.too_many'])
assert.ok(place(3, 64, 0, near), 'another player has their own')

on['ServerEvents.recipes'].forEach(a => a[0]({ shapeless: out => recipes.push(out) }))
assert.deepStrictEqual(recipes, ['dune:shield_decoy'])

// ---------- what the script leans on ----------
const J = 'mods-src/dune-worms/src/main/java/fr/dune/worms/'
const worm = file(J + 'entity/IK/worm/WormChainEntity.java')
assert.ok(/if \(ShieldDecoy\.humming\(level\(\), thumperTarget\)\) return thumperTarget;/.test(worm), 'the worm keeps a humming lure as its target')
assert.ok(/thumperTarget != null && ShieldDecoy\.humming\(level\(\), thumperTarget\)\) return;/.test(worm), 'a lure beats a shield bearer')
const decoy = file(J + 'decoy/ShieldDecoy.java')
assert.ok(/WaterGrid\.closed\(/.test(decoy) && /arriveSwimming\(\)/.test(decoy), 'no worm called inside a held canal, and it is seen coming')
assert.ok(/dcyBetween\(/.test(file('server/kubejs/server_scripts/dune_harvest.js')), 'the harvest counts a lure')
// the harvest names what drew the worm: a lure is not a thumper
const harvest = file('server/kubejs/server_scripts/dune_harvest.js')
const harvDecoy = (lure, thumper) => vm.runInNewContext(harvest.match(/function harvDecoy[\s\S]*?\r?\n}/)[0] + '; harvDecoy({}, { x: 0, z: 0 })', {
  deepBox: () => ({ w: 50, l: 76 }), HARV_DECOY: [4, 64], dcyBetween: () => lure, HarvThumper: { runningBetween: () => thumper }
})
assert.strictEqual(harvDecoy(true, false), 'decoy')
assert.strictEqual(harvDecoy(false, true), 'thumper')
assert.strictEqual(harvDecoy(false, false), false)
assert.ok(/TR\(by == 'decoy' \? 'harvest\.lured_decoy' : 'harvest\.lured'\)/.test(harvest))
assert.ok(/create\('dune:shield_decoy'\)/.test(file('server/kubejs/startup_scripts/dune_lure_items.js')))

// no lure takes away a worm called for a mission or a scene
assert.ok(/public boolean provoke\(Vec3 spot\) \{\s*if \(mounted \|\| escaping \|\| scripted\(\) \|\| ridden\(\)\) return false;/.test(worm), 'a scripted worm refuses the lure')
assert.ok(/tag\.startsWith\("dune_"\)/.test(worm))
assert.ok(/Tags:\["dune_young"/.test(file('server/kubejs/server_scripts/dune_agony.js')), 'the young maker is tagged')
const wakes = file(J + 'wake/WormWakes.java')
assert.ok(/if \(story\) worm\.addTag\("dune_story"\)/.test(wakes), 'a story wake tags its worm')
assert.ok(/duneWakes\.story\(run\.id\)/.test(file('server/kubejs/server_scripts/dune_wormsign.js')))
for (const [f, n] of [['dune_crossing', 1], ['dune_presage', 3]]) {
  const calls = file(`server/kubejs/server_scripts/${f}.js`).match(/callWorm\([^)]*\)/g)
  assert.strictEqual(calls.length, n, f)
  assert.ok(calls.every(c => /false, true\)$/.test(c)), f + ': every mission call is a story call')
}
// the mouth reaches a buried lure, and only then does the block go
assert.ok(/if \(ShieldDecoy\.humming\(this\.level\(\), thumperTarget\)\) swallowDecoy\(thumperBPos\);/.test(worm))
assert.ok(/getBoundingBox\(\)\.inflate\(GAPE\)\.contains\(spot\) \|\| \+\+circling > PATIENCE && near/.test(worm), 'taken from a few blocks off, or after a minute of circling')
assert.ok(/HUMMING\.remove\([^;]*\);\s*level\.destroyBlock\(pos, false\)/.test(decoy), 'the hum stops with the block')

const used = [...new Set((file('server/kubejs/server_scripts/dune_lure.js').match(/'dcy\.[a-z_]+'/g) || []).map(s => 'dune.' + s.slice(1, -1)))]
assert.strictEqual(used.length, 8)
const langs = fs.readdirSync(path.join(root, 'server/kubejs/assets/dune/lang'))
assert.strictEqual(langs.length, 11)
for (const l of langs) {
  const t = JSON.parse(file('server/kubejs/assets/dune/lang/' + l))
  for (const key of used.concat(['block.dune.shield_decoy'])) assert.ok(t[key], l + ' lacks ' + key)
}
console.log('shield lure: ok')
