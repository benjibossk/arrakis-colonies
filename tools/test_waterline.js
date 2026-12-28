// The water barrier (dune_waterline_engine.js, dune_waterline.js, fr.dune.worms.water): node tools/test_waterline.js
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os')
const assert = require('assert'), { execFileSync } = require('child_process')
const root = path.join(__dirname, '..')
const read = f => fs.readFileSync(path.join(root, 'server/kubejs/server_scripts', f), 'utf8')

// ---------- the rules ----------
const E = vm.createContext({})
vm.runInContext(read('dune_waterline_engine.js') + ';this.g = { wtlScan, wtlInside, wtlFed, WTL_MIN }', E)
const { wtlScan, wtlInside, wtlFed } = E.g

// a square canal of the given half width around 0,0
const ring = (r, holes) => (x, z) => Math.max(Math.abs(x), Math.abs(z)) == r && !(holes || []).some(h => h[0] == x && h[1] == z)

let res = wtlScan(0, 0, ring(6))
assert.strictEqual(res.state, 'closed')
assert.strictEqual(res.inside, 121)
assert.ok(wtlInside(res, 0, 0) && wtlInside(res, 5.9, -5) && wtlInside(res, 6, 0), 'inside and the canal are held')
assert.ok(!wtlInside(res, 7, 0) && !wtlInside(res, -20, 0), 'outside is not')

res = wtlScan(0, 0, ring(6, [[6, 2]]))
assert.strictEqual(res.state, 'open')
assert.deepStrictEqual([res.gap.x, res.gap.z], [6, 2], 'the gap is shown where it is')
res = wtlScan(1, -3, ring(9, [[-9, 0], [-9, 1], [-9, 2]]))
assert.strictEqual(res.state, 'open')
assert.strictEqual(res.gap.x, -9)
assert.ok(res.gap.z >= 0 && res.gap.z <= 2)

// a canal whose cells only touch by their corners closes too
assert.strictEqual(wtlScan(0, 0, (x, z) => Math.abs(x) + Math.abs(z) == 8).state, 'closed')
// a puddle, a bucket, a few cells: nothing
assert.strictEqual(wtlScan(0, 0, () => false).state, 'nowater')
assert.strictEqual(wtlScan(0, 0, (x, z) => x == 3 && z == 0).state, 'open')
assert.strictEqual(wtlScan(0, 0, ring(2)).state, 'small')
assert.strictEqual(wtlScan(6, 0, ring(6)).state, 'onwater')
// wider than the 63 block square: not held
assert.strictEqual(wtlScan(0, 0, ring(40)).state, 'nowater')
// a part not loaded: never "closed"; a seen way out stays "open"
assert.strictEqual(wtlScan(0, 0, (x, z) => x > 3 ? null : ring(6)(x, z)).state, 'unknown')
assert.strictEqual(wtlScan(0, 0, (x, z) => x > 3 ? null : ring(6, [[-6, 0]])(x, z)).state, 'open')
assert.strictEqual(wtlScan(0, 0, () => null).state, 'unknown')

const wall = [[6, 0, 64]]
const pump = o => Object.assign({ x: 8, y: 65, z: 1, turning: true, piped: true }, o)
assert.strictEqual(wtlFed(wall, [pump()]), 'ok')
assert.strictEqual(wtlFed(wall, [pump({ turning: false })]), 'stopped')
assert.strictEqual(wtlFed(wall, []), 'nopump')
assert.strictEqual(wtlFed(wall, [pump({ piped: false })]), 'nopump')
assert.strictEqual(wtlFed(wall, [pump({ x: 12 })]), 'nopump', 'too far from the canal')
assert.strictEqual(wtlFed(wall, [pump({ y: 80 })]), 'nopump')

// ---------- the game ----------
function game() {
  const on = {}, blocks = {}, data = {}, later = [], commands = [], told = [], recipes = []
  const G = 64, grid = {}
  const group = n => new Proxy({}, { get: (t, what) => function () { const a = Array.from(arguments); (on[n + '.' + what] = on[n + '.' + what] || []).push(a) } })
  const k = (x, y, z) => x + ',' + y + ',' + z
  const w = { blocks, grid, told, commands, unloaded: () => false }
  const at = (x, y, z) => blocks[k(x, y, z)] || { id: y < G ? 'minecraft:sand' : 'minecraft:air' }
  const level = {
    dimension: 'dune:arrakis',
    hasChunk: (cx, cz) => !w.unloaded(cx, cz),
    getHeight: (m, x, z) => { let y = G + 8; while (at(x, y - 1, z).id == 'minecraft:air') y--; return y },
    getBlock: (x, y, z) => {
      const b = at(x, y, z)
      return { id: b.id, x, y, z, level, entity: b.speed === undefined ? null : { getSpeed: () => b.speed }, properties: { get: n => b[n] },
        set: id => { blocks[k(x, y, z)] = { id } }, popItem: id => { w.popped = id } }
    },
    getChunk: (cx, cz) => ({ getBlockEntitiesPos: () => Object.keys(blocks).map(s => s.split(',').map(Number))
      .filter(p => blocks[k(p[0], p[1], p[2])].speed !== undefined && p[0] >> 4 == cx && p[2] >> 4 == cz)
      .map(p => ({ getX: () => p[0], getY: () => p[1], getZ: () => p[2] })) })
  }
  const player = { username: 'Paul', x: 0, y: G, z: 0, level, crouch: false, tell: t => told.push(t.key), isCrouching() { return this.crouch }, isCreative: () => false, hasPermissions: () => false }
  const server = { players: [player], getLevel: () => level, scheduleInTicks: (n, f) => later.push(f), runCommandSilent: c => commands.push(c),
    persistentData: { getString: n => data[n] || '', putString: (n, v) => { assert.ok(v.length < 20000, 'saved text stays small'); data[n] = v } } }
  const text = key => { const t = { key, color: () => t }; return t }
  const boot = () => {
    Object.keys(on).forEach(n => delete on[n])
    const ctx = vm.createContext({
      console, Math, JSON, String, Number, Object,
      Java: { loadClass: n => /WaterGrid/.test(n) ? { clear: () => Object.keys(grid).forEach(i => delete grid[i]), set: (d, id) => { grid[id] = true }, remove: (d, id) => { delete grid[id] } } : { MOTION_BLOCKING_NO_LEAVES: 1 } },
      ServerEvents: group('ServerEvents'), BlockEvents: group('BlockEvents'), TR: key => text(key)
    })
    vm.runInContext(read('dune_waterline_engine.js') + '\n' + read('dune_waterline.js') + '\n;this.g = { wtlAt }', ctx)
    w.wtlAt = ctx.g.wtlAt
  }
  boot()
  const fire = (name, e) => (on[name] || []).forEach(a => a[a.length - 1](e))
  w.boot = boot
  w.player = player
  w.recipes = () => { fire('ServerEvents.recipes', { shapeless: (out, ins) => recipes.push(out) }); return recipes }
  w.put = (x, y, z, b) => { blocks[k(x, y, z)] = b }
  w.canal = r => { for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) if (Math.max(Math.abs(x), Math.abs(z)) == r) w.put(x, G - 1, z, { id: 'minecraft:water' }) }
  w.pump = speed => { w.put(8, G, 0, { id: 'create:mechanical_pump', speed, facing: 'west' }); w.put(7, G, 0, { id: 'create:fluid_pipe' }); w.put(9, G, 0, { id: 'create:fluid_pipe' }) }
  w.click = (x, z, crouch) => {
    told.length = 0; player.crouch = !!crouch
    let cancelled = false
    fire('BlockEvents.rightClicked', { item: { id: 'dune:water_gauge' }, hand: 'MAIN_HAND', server, player, block: { x, y: G - 1, z }, cancel: () => { cancelled = true } })
    assert.ok(cancelled)
    return told.slice()
  }
  w.run = ticks => { told.length = 0; for (let i = 0; i < ticks; i++) fire('ServerEvents.tick', { server }); later.splice(0).forEach(f => f()); return told.slice() }
  w.dig = (x, z) => {
    let cancelled = false
    w.popped = null
    ;(on['BlockEvents.broken'] || []).filter(a => a[0] == 'dunemm:spice_sand').forEach(a => a[1]({ player, block: level.getBlock(x, G - 1, z), cancel: () => { cancelled = true } }))
    return cancelled
  }
  return w
}

let w = game()
assert.deepStrictEqual(w.recipes(), ['dune:water_gauge'])
w.canal(6)
// a canal with no pump does not hold
assert.ok(w.click(0, 0).includes('wtl.state.nopump'))
assert.ok(!w.wtlAt(0, 0) && !Object.keys(w.grid).length)
w.pump(0)
assert.ok(w.click(0, 0).includes('wtl.state.stopped'))
assert.ok(!Object.keys(w.grid).length)
w.pump(32)
assert.ok(w.click(0, 0).includes('wtl.held'))
assert.ok(w.wtlAt(0, 0) && w.wtlAt(6, 0) && !w.wtlAt(7, 0))
assert.strictEqual(Object.keys(w.grid).length, 1)
// spice sand inside is only sand; outside it is left to the others
w.put(1, 63, 1, { id: 'dunemm:spice_sand' })
assert.ok(w.dig(1, 1))
assert.strictEqual(w.popped, 'minecraft:sand')
assert.ok(!w.dig(20, 20))
// nothing changes: the watch is silent
assert.deepStrictEqual(w.run(600), [])
// the pump stops: told and reopened within one look
w.pump(0)
assert.ok(w.run(100).includes('wtl.breach'))
assert.ok(!w.wtlAt(0, 0) && !Object.keys(w.grid).length)
w.pump(32)
assert.ok(w.run(600).includes('wtl.closed_again'))
assert.ok(w.wtlAt(0, 0))
// a breach: one bucket taken, then a bridge over the canal
for (const hole of [() => w.put(-6, 63, 0, { id: 'minecraft:air' }), () => w.put(0, 64, 6, { id: 'minecraft:oak_planks' })]) {
  hole()
  const said = w.run(100)
  assert.ok(said.includes('wtl.breach') && said.includes('wtl.open_at'), said.join())
  assert.ok(!w.wtlAt(0, 0) && !Object.keys(w.grid).length)
  w.canal(6); w.put(0, 64, 6, { id: 'minecraft:air' })
  assert.ok(w.run(600).includes('wtl.closed_again'))
}
// part of the canal unloads: the last answer stands, nothing is announced
w.unloaded = cx => cx < 0
assert.deepStrictEqual(w.run(600), [])
assert.ok(w.wtlAt(0, 0))
// after a restart nothing is assumed for what is not loaded
w.boot()
assert.ok(!w.wtlAt(0, 0) && !Object.keys(w.grid).length)
assert.ok(w.click(0, 0).includes('wtl.state.unknown'))
assert.ok(!w.wtlAt(0, 0))
w.unloaded = () => false
assert.ok(w.run(100).includes('wtl.closed_again'))
// sneaking takes the worksite away
assert.ok(w.click(0, 0, true).includes('wtl.removed'))
assert.ok(!w.wtlAt(0, 0) && !Object.keys(w.grid).length)
// only three worksites each
w = game()
;[0, 100, 200].forEach(x => w.click(x, 50))
assert.ok(w.click(300, 50).includes('wtl.too_many'))

// ---------- the hooks in the other scripts, and the texts ----------
assert.ok(/landsCalmAt\(x, z\)\) \|\| \(typeof wtlAt == 'function' && wtlAt\(x, z\)\)\) return/.test(read('dune_survival.js')), 'eruption')
assert.ok(/WORM_TURNS\[i\][\s\S]*wtlAt\(Math\.floor/.test(read('dune_survival.js')), 'ridden worm lure')
assert.ok(/i = from; !dry && i < due/.test(read('dune_harvest.js')), 'harvester')
const java = f => fs.readFileSync(path.join(root, 'mods-src/dune-worms/src/main/java/fr/dune/worms', f), 'utf8')
assert.ok(/mountedWormAIBehavior\(\);\s+waterBarrier\(\);/.test(java('entity/IK/worm/WormChainEntity.java')), 'the worm steers')
;['wake/WormWakes.java', 'helper/WarningSpawnHelper.java'].forEach(f => assert.ok(/WaterGrid\.closed/.test(java(f)), 'no worm born inside: ' + f))
const src = read('dune_waterline.js') + java('entity/IK/worm/WormChainEntity.java')
const keys = ['held', 'open_at', 'state.open', 'state.nowater', 'state.small', 'state.onwater', 'state.unknown', 'state.stopped', 'state.nopump',
  'breach', 'closed_again', 'removed', 'none', 'not_yours', 'not_here', 'too_many', 'no_spice', 'old_mod', 'worm_turns']
;(src.match(/'wtl\.[a-z_]+'|"dune\.wtl\.[a-z_]+"/g) || []).forEach(m => {
  const key = m.slice(1, -1).replace(/^(dune\.)?wtl\./, '')
  if (key != 'state.') assert.ok(keys.includes(key), 'text not listed: ' + key)
})
const langs = ['de_de', 'en_us', 'es_es', 'fr_fr', 'it_it', 'ja_jp', 'ko_kr', 'pl_pl', 'pt_br', 'ru_ru', 'zh_cn']
const args = s => (s.match(/%(\d\$)?s/g) || []).length
let en
;['en_us'].concat(langs).forEach(l => {
  const t = JSON.parse(fs.readFileSync(path.join(root, 'server/kubejs/assets/dune/lang', l + '.json'), 'utf8'))
  if (!en) en = t
  keys.map(x => 'dune.wtl.' + x).concat('item.dune.water_gauge').forEach(x => {
    assert.ok(t[x], l + ' lacks ' + x)
    assert.strictEqual(args(t[x]), args(en[x]), l + ' arguments of ' + x)
  })
})

// ---------- the worm itself, with the mod's steering (needs a JDK) ----------
const bin = name => process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin', name) : name
let jdk = true
try { execFileSync(bin('javac'), ['-version'], { stdio: 'ignore' }) } catch (e) { jdk = false }
if (jdk) {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'wtl-'))
  try {
    execFileSync(bin('javac'), ['-d', out, path.join(root, 'mods-src/dune-worms/src/main/java/fr/dune/worms/water/WaterGrid.java'), path.join(__dirname, 'waterline/WaterGridCheck.java')])
    console.log(String(execFileSync(bin('java'), ['-cp', out, 'WaterGridCheck'])).trim())
  } finally { fs.rmSync(out, { recursive: true, force: true }) }
} else console.log('steering not run: no JDK (set JAVA_HOME)')
// machines: a drill fires no break event, so the loot itself turns to sand inside a held enclosure
{
  const res = 'mods-src/dune-worms/src/main/resources/data/'
  const json = f => JSON.parse(fs.readFileSync(path.join(root, res + f), 'utf8'))
  assert.deepStrictEqual(json('neoforge/loot_modifiers/global_loot_modifiers.json').entries, ['dune_worms:held_spice'])
  assert.strictEqual(json('dune_worms/loot_modifiers/held_spice.json').type, 'dune_worms:held_spice')
  const src = f => fs.readFileSync(path.join(root, 'mods-src/dune-worms/src/main/java/fr/dune/worms/' + f), 'utf8')
  const mod = src('water/HeldSpiceModifier.java')
  assert.ok(/SPICE_SAND\.equals/.test(mod) && /!WaterGrid\.closed\(/.test(mod) && /Items\.SAND/.test(mod))
  assert.ok(/register\("held_spice"/.test(src('DuneWorms.java')) && /LOOT_MODIFIERS\.register\(bus\)/.test(src('DuneWorms.java')))
  const scripts = path.join(root, 'server/kubejs/server_scripts')
  assert.ok(fs.readdirSync(scripts).filter(f => f.startsWith('dune_waterline')).every(f => !/NeighborNotify/.test(fs.readFileSync(path.join(scripts, f), 'utf8'))))
}
console.log('water barrier: ok')
