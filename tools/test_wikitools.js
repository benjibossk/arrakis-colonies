// Cutteray, solido, Ixian damper and the spice kitchen (dune_wikitools*.js) against a false server.
// What it cannot tell: protections, block displays, mob navigation and recipes of the real game.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const G = require('./fake_game.js')
const FILES = ['dune_war_engine.js', 'dune_leaders_engine.js', 'dune_smugglers.js', 'dune_wikitools_engine.js', 'dune_wikitools.js']
const NAMES = ['wktCut', 'wktCells', 'wktProject', 'wktSwitch', 'wktDamped', 'wktQuiet', 'wktSpy', 'wktServe', 'wktSell', 'wktImages', 'wktHostile',
  'WKT_HOSTS', 'WKT_BAR', 'WKT_DAMP', 'SMUG_RUNS', 'smugFate', 'warGet', 'warPut']
// the game merges every namespace's texts: names of the powers and of the planets live outside assets/dune
const ASSETS = path.join(__dirname, '../server/kubejs/assets')
const ALL_LANG = fs.readdirSync(ASSETS).map(d => path.join(ASSETS, d, 'lang/en_us.json')).filter(f => fs.existsSync(f))
  .reduce((all, f) => Object.assign(all, JSON.parse(fs.readFileSync(f, 'utf8'))), {})

const canceled = []  // blocks the protections refuse: 'x,y,z'
let chance = 0.99
function setup(house) {
  const w = G.makeWorld(7)
  const rolls = Object.create(Math); rolls.random = () => chance
  const hooks = { fireBlockBreak: (l, m, p, pos) => ({ isCanceled: () => canceled.indexOf(pos.x + ',' + pos.y + ',' + pos.z) >= 0 }) }
  const load = n => n.indexOf('CommonHooks') >= 0 ? hooks : n.indexOf('BlockPos') >= 0 ? function (x, y, z) { this.x = x; this.y = y; this.z = z } : {}
  const api = G.boot(w, FILES, NAMES, { Math: rolls,
    Java: { loadClass: load } })
  // the three helpers of other files the scripts lean on
  vm.runInContext("function warHouse(h) { return TR('faction.' + h) }; function wormWorld(p) { return String(p.level.dimension) === 'dune:arrakis' }; function dvKeyOfDim() { return '' }; var sand = false, drills = 0; function noiseSand() { return sand }; function noiseDrill() { drills++ }", api.ctx)
  const p = G.player(w, 'Paul', 0, 0, house)
  p.level = api.s.getLevel()
  const d = p.data = {}
  p.persistentData = { getString: k => String(d[k] || ''), putString: (k, v) => { d[k] = v }, getInt: k => Number(d[k] || 0), putInt: (k, v) => { d[k] = v },
    getDouble: k => Number(d[k] || 0), putDouble: (k, v) => { d[k] = v }, getBoolean: k => !!d[k], putBoolean: (k, v) => { d[k] = v } }
  p.mayBuild = () => true
  p.potionEffects = { add() {} }
  return { w, api, p, g: api.g, s: api.s }
}
function bad(w) { return w.bad.filter(t => { const m = /^no text: (\S+)$/.exec(t); return !(m && ALL_LANG['dune.' + m[1]]) }) }

// a wall of stone east of the player, and the level the ray works on
function wall(t) {
  const blocks = {}, k = (x, y, z) => x + ',' + y + ',' + z
  for (let x = 5; x <= 8; x++) for (let y = 63; y <= 67; y++) for (let z = -2; z <= 2; z++) blocks[k(x, y, z)] = 'minecraft:stone'
  const get = (x, y, z) => ({ x, y, z, get id() { return blocks[k(x, y, z)] || 'minecraft:air' }, blockState: {},
    set(id) { if (id == 'minecraft:air') delete blocks[k(x, y, z)]; else blocks[k(x, y, z)] = id } })
  const level = { getBlock: get, mayInteract: () => true, dimension: t.p.level.dimension }
  return { blocks, level, get, left: () => Object.keys(blocks).length }
}

let n = 0
function test(name, fn) {
  canceled.length = 0; chance = 0.99
  try { fn(); n++ } catch (e) { console.log('FAIL ' + name + ': ' + e.message); process.exitCode = 1 }
}

test('cutteray cuts 3x3x3 into the rock, gives the blocks, spends one cell for 12 cuts', () => {
  const t = setup(), rock = wall(t), p = t.p
  p.items['createaddition:capacitor'] = 2
  assert.strictEqual(t.g.wktCut(p, rock.level, rock.get(5, 65, 0), 'west', false), true)
  assert.strictEqual(rock.left(), 100 - 27)
  assert.strictEqual(p.items['minecraft:stone'], 27)
  assert.strictEqual(p.items['createaddition:capacitor'], 1)
  assert.strictEqual(p.data.wkt_ray, 11)
  assert.ok(!rock.blocks['7,65,0'] && rock.blocks['8,65,0'], 'depth is three, away from the player')
  assert.deepStrictEqual(bad(t.w), [])
})
test('cutteray in the open sand is heard like a drill', () => {
  const t = setup(), rock = wall(t), p = t.p
  p.items['createaddition:capacitor'] = 1
  t.g.wktCut(p, rock.level, rock.get(5, 65, 0), 'west', false)
  assert.strictEqual(vm.runInContext('drills', t.api.ctx), 0)
  t.w.tick += 20
  vm.runInContext('sand = true', t.api.ctx)
  t.g.wktCut(p, rock.level, rock.get(8, 65, 0), 'up', false)
  assert.strictEqual(vm.runInContext('drills', t.api.ctx), 1)
})
test('cutteray leaves what the protections refuse', () => {
  const t = setup(), rock = wall(t), p = t.p
  p.items['createaddition:capacitor'] = 1
  canceled.push('5,65,0', '6,65,1')
  t.g.wktCut(p, rock.level, rock.get(5, 65, 0), 'west', false)
  assert.ok(rock.blocks['5,65,0'] && rock.blocks['6,65,1'])
  assert.strictEqual(p.items['minecraft:stone'], 25)
})
test('cutteray wholly refused costs nothing', () => {
  const t = setup(), rock = wall(t), p = t.p
  p.items['createaddition:capacitor'] = 1
  rock.level.mayInteract = () => false
  t.g.wktCut(p, rock.level, rock.get(5, 65, 0), 'west', false)
  assert.strictEqual(rock.left(), 100)
  assert.strictEqual(p.items['createaddition:capacitor'], 1)
})
test('cutteray without a cell, on a chest, or in adventure does nothing', () => {
  const t = setup(), rock = wall(t), p = t.p
  t.g.wktCut(p, rock.level, rock.get(5, 65, 0), 'west', false)
  assert.strictEqual(rock.left(), 100)
  p.items['createaddition:capacitor'] = 1
  rock.blocks['4,65,0'] = 'minecraft:chest'
  assert.strictEqual(t.g.wktCut(p, rock.level, rock.get(4, 65, 0), 'west', false), false, 'the click goes to the chest')
  p.mayBuild = () => false
  assert.strictEqual(t.g.wktCut(p, rock.level, rock.get(5, 65, 0), 'west', false), false)
  assert.strictEqual(rock.left(), 101)
})
test('cutteray polishes one layer and waits between two shots', () => {
  const t = setup(), rock = wall(t), p = t.p
  p.items['createaddition:capacitor'] = 1
  t.g.wktCut(p, rock.level, rock.get(5, 65, 0), 'west', true)
  assert.strictEqual(Object.keys(rock.blocks).filter(k => rock.blocks[k] == 'minecraft:smooth_stone').length, 9)
  assert.strictEqual(p.items['minecraft:stone'], undefined)
  t.g.wktCut(p, rock.level, rock.get(5, 65, 0), 'west', false)
  assert.strictEqual(p.data.wkt_ray, 11)
})

function soldier(t, x, tags) {
  const en = new G.Entity(t.w, 'minecraft:husk', x, 64, 0, tags)
  en.getNavigation = () => ({ moveTo: (a, b, c) => { en.went = [a, b, c] } })
  en.nbt = { getString: () => '' }
  t.w.entities.push(en)
  return en
}
test('solido draws an enemy away, is seen through close by, and fades', () => {
  const t = setup(), p = t.p
  t.g.wktProject(p, { x: 0, y: 63, z: 0 }, false)
  assert.strictEqual(Object.keys(t.g.wktImages).length, 0, 'no cell, no picture')
  p.items['createaddition:capacitor'] = 2
  t.w.tick = 100
  t.g.wktProject(p, { x: 0, y: 63, z: 0 }, false)
  assert.strictEqual(p.items['createaddition:capacitor'], 1)
  const foe = soldier(t, 30, ['dune_patrol']), ours = soldier(t, 25, ['dune_front_ours', 'dune_patrol']), cow = soldier(t, 20, []), far = soldier(t, 80, ['dune_patrol'])
  foe.target = p
  G.seconds(t.w, t.api, 2)
  assert.deepStrictEqual(foe.went, [0.5, 64, 0.5])
  assert.strictEqual(foe.target, null)
  assert.ok(!ours.went && !cow.went && !far.went)
  foe.x = 3
  G.seconds(t.w, t.api, 2)
  assert.strictEqual(Object.keys(t.g.wktImages).length, 0)
  assert.ok(p.told.indexOf('wkt.img.seen') >= 0)
  t.w.tick += 100
  t.g.wktProject(p, { x: 0, y: 63, z: 0 }, true)
  foe.x = 30
  G.seconds(t.w, t.api, 65)
  assert.strictEqual(Object.keys(t.g.wktImages).length, 0)
  assert.ok(p.told.indexOf('wkt.img.off') >= 0)
  assert.deepStrictEqual(bad(t.w), [])
})

test('damper: one cell for a day, switching off and on again is free', () => {
  const t = setup(), p = t.p
  t.g.wktSwitch(p)
  assert.ok(!t.g.wktDamped(p))
  p.items['createaddition:capacitor'] = 3
  t.g.wktSwitch(p); assert.ok(t.g.wktDamped(p))
  t.g.wktSwitch(p); assert.ok(!t.g.wktDamped(p))
  t.g.wktSwitch(p); assert.strictEqual(p.items['createaddition:capacitor'], 2)
  t.w.tick += 24001
  assert.ok(!t.g.wktDamped(p))
  t.g.wktSwitch(p); assert.strictEqual(p.items['createaddition:capacitor'], 1)
  assert.deepStrictEqual(bad(t.w), [])
})
test('damper keeps a smuggling deal from the troops, not an empty crate', () => {
  const t = setup(), p = t.p
  p.data.smug_fate = 'trap'
  t.g.wktQuiet(p)
  assert.strictEqual(p.data.smug_fate, 'trap')
  p.items['createaddition:capacitor'] = 1
  t.g.wktSwitch(p)
  t.g.wktQuiet(p); assert.strictEqual(p.data.smug_fate, 'true')
  p.data.smug_fate = 'false'
  t.g.wktQuiet(p); assert.strictEqual(p.data.smug_fate, 'false')
})
test('smugglers call the damper when an offer is taken', () => {
  const s = G.read('dune_smugglers.js'), at = s.indexOf("putString('smug_fate'"), call = s.indexOf('wktQuiet(p)')
  assert.ok(at >= 0 && call > at)
})
test('eavesdropping: once a day, never on your own side, may be caught', () => {
  const t = setup('atreides'), p = t.p
  p.items['createaddition:capacitor'] = 9
  t.g.wktSpy(t.s, p, 'atreides')
  assert.strictEqual(p.items['createaddition:capacitor'], 9)
  Object.keys(t.g.WKT_HOSTS).forEach(k => { if (t.g.WKT_HOSTS[k] != 'atreides') t.g.wktSpy(t.s, p, t.g.WKT_HOSTS[k]) })
  assert.strictEqual(p.items['createaddition:capacitor'], 4)
  assert.ok(!p.rep)
  t.g.wktSpy(t.s, p, 'harkonnen')
  assert.strictEqual(p.items['createaddition:capacitor'], 4)
  assert.deepStrictEqual(bad(t.w), [])
  chance = 0.1
  t.w.tick += 24000
  t.g.wktSpy(t.s, p, 'harkonnen')
  assert.strictEqual(p.rep, -t.g.WKT_DAMP.cost)
})
test('spice coffee: one cup per host per day, more when nobody listens', () => {
  const t = setup(), p = t.p
  p.items['dune:spice_coffee'] = 5; p.items['createaddition:capacitor'] = 1
  t.g.wktServe(t.s, p, 'fremen')
  assert.strictEqual(p.rep, 2)
  t.g.wktServe(t.s, p, 'fremen')
  assert.strictEqual(p.items['dune:spice_coffee'], 4)
  t.g.wktSwitch(p)
  t.g.wktServe(t.s, p, 'corrino')
  assert.strictEqual(p.rep, 5)
  assert.deepStrictEqual(bad(t.w), [])
})
test('taverns buy eight drinks a day', () => {
  const t = setup(), p = t.p
  p.items['dune:spice_coffee'] = 6; p.items['dune:spice_beer'] = 6
  t.g.wktSell(t.s, p, 'dune:spice_coffee')
  t.g.wktSell(t.s, p, 'dune:spice_beer')
  t.g.wktSell(t.s, p, 'dune:spice_beer')
  assert.strictEqual(p.items['dune:solari'], 6 * 8 + 2 * 5)
  assert.strictEqual(p.items['dune:spice_beer'], 4)
  t.w.tick += 24000
  t.g.wktSell(t.s, p, 'dune:spice_beer')
  assert.strictEqual(p.items['dune:spice_beer'], 0)
  assert.deepStrictEqual(bad(t.w), [])
})
test('clicks: the right handler answers, and only for our things', () => {
  const t = setup(), p = t.p
  let stopped = 0
  const click = (tags, held, crouch) => {
    p.mainHandItem = { id: held }; p.isCrouching = () => !!crouch
    const ours = t.api.on['ItemEvents.entityInteracted'].slice(-1)[0][0]  // dune_wikitools.js is loaded last
    ours({ entity: p, server: t.s, hand: 'MAIN_HAND', target: { type: 'easy_npc:humanoid', getTags: () => ({ contains: x => tags.indexOf(x) >= 0 }) }, cancel: () => { stopped++ } })
    t.w.later.splice(0).forEach(x => x[1]())
  }
  p.items['dune:spice_coffee'] = 2; p.items['dune:spice_beer'] = 1
  click(['dune_npc_fremen_naib'], 'minecraft:bread')
  click(['dune_npc_nobody'], 'dune:spice_coffee')
  assert.strictEqual(stopped, 0)
  click(['dune_npc_fremen_naib'], 'dune:spice_coffee')
  click(['dune_npc_water_seller'], 'dune:spice_beer')
  assert.strictEqual(stopped, 2)
  assert.strictEqual(p.rep, 2)
  assert.strictEqual(p.items['dune:solari'], 5)
})
test('every host and buyer is a person the pack really places', () => {
  const dir = path.join(__dirname, '../server/kubejs'), all = []
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => { const q = path.join(d, e.name); if (e.isDirectory()) walk(q); else if (!/dune_wikitools|\\lang\\|\/lang\//.test(q) && /\.(js|json|snbt|mcfunction)$/.test(q)) all.push(fs.readFileSync(q, 'utf8')) })
  walk(dir); walk(path.join(__dirname, '../datapacks'))
  const text = all.join('\n'), t = setup()
  Object.keys(t.g.WKT_HOSTS).concat(['smuggler_contact', 'water_seller']).forEach(k => assert.ok(text.indexOf(k) >= 0, 'nobody is ' + k))
})

console.log(n + ' tests passed' + (process.exitCode ? ', some FAILED' : ''))
