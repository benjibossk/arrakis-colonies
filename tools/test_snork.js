// The sandsnork: dune_snork.js run against stubs, and the rules of the mod side read in its sources.
const fs = require('fs'), path = require('path'), assert = require('assert')
const root = path.join(__dirname, '..')
const read = f => fs.readFileSync(path.join(root, f), 'utf8')

const on = {}, told = [], buried = [], recipes = []
const Snork = { bury: (p, air) => { buried.push(air); return true } }
const env = {
  ItemEvents: { rightClicked: (id, fn) => { on[id] = fn } },
  ServerEvents: { recipes: fn => fn({ shapeless: (out, ins) => recipes.push([out, ins]) }) },
  Java: { loadClass: name => { assert.strictEqual(name, 'fr.dune.worms.snork.SandsnorkEntity'); return Snork } },
  TR: key => ({ key, color() { return this } }),
  SAND: ['minecraft:sand', 'dunemm:spice_sand'],
  isStillsuit: (p, slot) => p.suit.includes(slot),
}
new Function(...Object.keys(env), read('server/kubejs/server_scripts/dune_snork.js'))(...Object.values(env))

const click = (o = {}) => {
  told.length = 0; buried.length = 0
  const p = {
    vehicle: o.vehicle || null, spectator: false, suit: o.suit || [],
    cooldowns: { isOnCooldown: () => !!o.cooling },
    onGround: () => o.air !== true, isInWater: () => !!o.water,
    block: { down: { id: o.below || 'minecraft:sand' } },
    tell: t => told.push(t.key), swing: () => {},
  }
  on['dune:sand_snorkel']({ player: p, hand: o.hand || 'MAIN_HAND', item: { item: {} } })
  return { told: told.slice(), buried: buried.slice() }
}

assert.deepStrictEqual(click(), { told: ['snk.hint'], buried: [1200] }, 'on sand one is buried with a minute of air')
assert.deepStrictEqual(click({ below: 'dunemm:spice_sand' }).buried, [1200], 'every sand of the desert')
assert.deepStrictEqual(click({ suit: ['head', 'chest', 'legs', 'feet'] }).buried, [3600], 'a whole stillsuit triples it')
assert.deepStrictEqual(click({ suit: ['head', 'chest', 'legs'] }).buried, [1200], 'a part of a stillsuit does not')
assert.deepStrictEqual(click({ below: 'minecraft:stone' }), { told: ['snk.sand_only'], buried: [] })
assert.deepStrictEqual(click({ air: true }), { told: ['snk.stand'], buried: [] })
assert.deepStrictEqual(click({ water: true }), { told: ['snk.stand'], buried: [] })
for (const o of [{ vehicle: {} }, { cooling: true }, { hand: 'OFF_HAND' }]) assert.deepStrictEqual(click(o), { told: [], buried: [] })
assert.deepStrictEqual(recipes.map(r => r[0]), ['dune:sand_snorkel'])

assert(read('server/kubejs/startup_scripts/dune_snork_items.js').includes("create('dune:sand_snorkel')"))
for (const f of fs.readdirSync(path.join(root, 'server/kubejs/assets/dune/lang'))) {
  const lang = JSON.parse(read('server/kubejs/assets/dune/lang/' + f))
  for (const k of ['item.dune.sand_snorkel', 'dune.snk.air', 'dune.snk.out', 'dune.snk.stand', 'dune.snk.sand_only', 'dune.snk.hint']) assert(lang[k], f + ' ' + k)
  assert(lang['dune.snk.air'].includes('%s'), f + ' air without its number')
}

// The worm still finds the buried: over sand from under it, not under a roof nor in the rock
const survival = read('server/kubejs/server_scripts/dune_survival.js')
const overSand = new Function('SAND', survival.match(/function overSand\(player\) \{[\s\S]*?\r?\n\}/)[0] + '\nreturn overSand')(env.SAND)
const stands = (y, vehicle, o = {}) => {
  const id = h => h == o.roof ? 'minecraft:stone' : h > 90 ? 'minecraft:air' : o.ground || 'minecraft:sand'
  const block = h => ({ pos: { y: h }, id: id(h), offset: (x, dy) => block(h + dy) })
  return { vehicle, block: block(Math.floor(y)), level: { canSeeSky: pos => { for (let h = pos.y; h < 120; h++) if (!id(h).endsWith('air')) return false; return true } } }
}
const under = { type: 'dune_worms:sandsnork' }
assert.strictEqual(overSand(stands(91, null)), true, 'standing on the sand')
assert.strictEqual(overSand(stands(89.7, under)), true, 'the worm loses whoever is buried')
assert.strictEqual(overSand(stands(89.7, under, { roof: 100 })), false, 'buried under a roof')
assert.strictEqual(overSand(stands(89.7, under, { ground: 'minecraft:stone' })), false)
assert.strictEqual(overSand(stands(89.7, null)), false, 'in the ground without a sandsnork')

// Both models are in relief
const src = 'mods-src/dune-worms/src/main/'
for (const f of ['server/kubejs/assets/dune/models/item/sand_snorkel.json', src + 'resources/assets/dune_worms/models/item/sand_mound.json']) {
  const m = JSON.parse(read(f))
  assert(m.elements.length > 10, f)
  const [ns, tex] = m.textures['0'].split(':')
  const base = ns == 'dune' ? 'server/kubejs/assets/dune' : src + 'resources/assets/dune_worms'
  assert(fs.existsSync(path.join(root, base, 'textures', tex + '.png')), f + ' without its texture')
  for (const e of m.elements) assert(e.from.concat(e.to).every(v => v >= -16 && v <= 32), f + ' out of bounds')
}

// The mod side: unseen, untargeted, out when hurt or striking, never drawn
const java = src + 'java/fr/dune/worms/'
const events = read(java + 'snork/SandsnorkEvents.java'), entity = read(java + 'snork/SandsnorkEntity.java')
assert(/LivingVisibilityEvent[\s\S]*?modifyVisibility\(0\)/.test(events), 'patrols see the buried')
assert(/LivingChangeTargetEvent[\s\S]*?setCanceled\(true\)/.test(events), 'mobs target the buried')
assert(/LivingDamageEvent[\s\S]*?stopRiding/.test(events), 'hurt and still buried')
assert(/PlayerLoggedOutEvent[\s\S]*?stopRiding/.test(events), 'saved under the sand')
assert(/AttackEntityEvent[\s\S]*?stopRiding/.test(events), 'strikes from under the sand')
assert(/snork\.tickCount < 10\) return/.test(events), 'the burying click brings them out')
assert(/--air < 0\)[\s\S]*?stopRiding/.test(entity), 'the air is not counted')
const leaving = entity.slice(entity.indexOf('void removePassenger'), entity.indexOf('void positionRider'))
assert(!/^\s*discard\(\)/m.test(leaving), 'gone before the game asks where to put the rider down: left under the sand')
assert(/getDismountLocationForPassenger[\s\S]*?getY\(\) \+ DEPTH[\s\S]*?noCollision/.test(entity), 'not brought back over the sand')
assert(/IN_WALL\)[^\n]*buried[^\n]*setCanceled/.test(events), 'choked by the sand while breathing through the tube')
assert(/mob\.setTarget\(null\)/.test(entity), 'those after them keep them')
assert(/RenderPlayerEvent\.Pre[\s\S]*?buried[\s\S]*?setCanceled/.test(read(java + 'client/snork/SandsnorkRenderer.java')), 'still drawn')
assert(read(java + 'entity/ModEntities.java').includes('"sandsnork"'))
const client = read(java + 'client/ClientEvents.java')
assert(client.includes('SandsnorkRenderer.MOUND') && client.includes('SandsnorkRenderer::new'), 'mound not registered')
console.log('sandsnork: ok')
