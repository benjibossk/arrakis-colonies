// The crust halt of Ix (tools/place_sbo.py, tools/gen_sbo.py, dune_sbo.js) and the two Suboid memories
// (dune_story_sbo.js): the way in on foot, the chests, the markers, the worldgen files, the texts and the closing.
// It sees nothing of Minecraft: the look, the generation and the fights are only known in game.
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib'), assert = require('assert')
const kjs = path.join(__dirname, '../server/kubejs'), read = f => fs.readFileSync(path.join(kjs, f), 'utf8').replace(/\r/g, '')
const json = f => JSON.parse(read(f))
const script = f => read('server_scripts/' + f), SBO = script('dune_sbo.js'), STORY = script('dune_story_sbo.js')
const OPS = script('dune_ops.js'), ERAS = script('dune_eras.js'), STP = script('dune_storyplaces.js')
const cut = (src, name) => { const a = src.indexOf('function ' + name + '('); assert(a >= 0, name); return src.slice(a, src.indexOf('\n}\n', a) + 3) }
const swap = (src, defect) => { if (!defect) return src; assert(src.includes(defect[0]), 'defect not found: ' + defect[0]); return src.replace(defect[0], () => defect[1]) }
const caught = (what, fn) => { let failed = false; try { fn() } catch (e) { if (!(e instanceof assert.AssertionError)) throw e; failed = true } assert(failed, 'the test does not see: ' + what) }

// ---------- the template ----------
function template(name) {
  const b = zlib.gunzipSync(fs.readFileSync(path.join(kjs, 'data/dune/structure', name + '.nbt')))
  let at = 0
  const i16 = () => (at += 2, b.readInt16BE(at - 2)), i32 = () => (at += 4, b.readInt32BE(at - 4))
  const str = () => { const n = i16(); at += n; return b.toString('utf8', at - n, at) }
  const value = t => {
    if (t == 1) return b[at++]
    if (t == 2) return i16()
    if (t == 3) return i32()
    if (t == 5) return (at += 4, 0)
    if (t == 4 || t == 6) return (at += 8, 0)
    if (t == 8) return str()
    if (t == 9) { const of = b[at++], n = i32(); return Array.from({ length: n }, () => value(of)) }
    if (t == 10) { const o = {}; for (;;) { const k = b[at++]; if (!k) return o; const key = str(); o[key] = value(k) } }
    const n = i32(); at += n * (t == 7 ? 1 : t == 11 ? 4 : 8); return 0
  }
  at++; str()
  const root = value(10), names = root.palette.map(p => p.Name.replace('minecraft:', ''))
  const blocks = new Map(root.blocks.map(k => [k.pos.join(), names[k.state]]))
  const marks = root.entities.map(e => ({ at: e.blockPos, tags: e.nbt.Tags }))
  return { size: root.size, blocks, marks }
}
const T = template('sbo_halt'), SURF = 8, DECK = 5 // standing height on the ground and on the platform
const OPEN = /^(air|rail|chain)$|carpet$|sign$|torch$|button$|_door$/

// ---------- the template, walked from the forecourt ----------
function halt(blocks) {
  const block = (x, y, z) => blocks.get([x, y, z].join()) || 'air'
  const free = (x, y, z) => OPEN.test(block(x, y, z))
  const floor = (x, y, z) => !free(x, y, z) && !/(_fence|_wall|_pane|water|lantern|chest|girder)$/.test(block(x, y, z))
  const standing = (x, y, z) => free(x, y, z) && free(x, y + 1, z) && floor(x, y - 1, z)
  assert(standing(20, SURF, 27), 'the forecourt is not a floor')
  const walked = new Set(['20,8,27']), queue = [[20, SURF, 27]]
  for (let i = 0; i < queue.length; i++) {
    const [x, y, z] = queue[i]
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const dy of [0, 1, -1]) {
      const q = [x + dx, y + dy, z + dz]
      if (walked.has(q.join()) || q[0] < 0 || q[0] >= T.size[0] || q[2] < 0 || q[2] >= T.size[2] || !standing(...q)) continue
      if ((dy == 1 && !free(x, y + 2, z)) || (dy == -1 && !free(q[0], q[1] + 2, q[2]))) continue
      walked.add(q.join()); queue.push(q)
    }
  }
  const beside = (x, y, z) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, k]) => walked.has([x + i, y, z + k].join()))
  const chests = [...blocks].filter(([, n]) => n == 'chest').map(([p]) => p.split(',').map(Number))
  assert(chests.length >= 2, 'two chests')
  chests.forEach(c => assert(beside(...c), 'a chest nobody reaches: ' + c))
  // inside the car, behind its door, and on both sides of the platform
  assert([...walked].some(k => { const [x, y, z] = k.split(',').map(Number); return y == DECK && z <= 13 && x >= 9 && x <= 26 }), 'the car cannot be entered')
  T.marks.forEach(m => assert(walked.has(m.at.join()), 'a marker nobody reaches: ' + m.at))
  assert(![...blocks.values()].some(n => n.endsWith('_pane')), 'a pane: this place uses full glass only')
  return walked
}
const walked = halt(T.blocks)
assert.deepStrictEqual([...new Set(T.marks.flatMap(m => m.tags))].sort(), ['sbo', 'sbo_captain', 'sbo_foreman', 'sbo_halt', 'sbo_worker'])
assert(T.marks.every(m => !m.tags.includes('dune_spawn')), 'dune_camps.js would sweep the markers away')
assert(T.blocks.get('18,5,12') == 'air', 'the room of the car is not saved as air')
const broken = change => { const b = new Map(T.blocks); change(b); return () => halt(b) }
caught('the stairs down filled in', broken(b => { for (let x = 17; x <= 22; x++) for (let y = 4; y <= 9; y++) for (let z = 22; z <= 24; z++) b.set([x, y, z].join(), y <= 7 ? 'stone' : 'air'); for (let x = 26; x <= 30; x++) for (const y of [5, 6]) b.set([x, y, 21].join(), 'air') }))
caught('a pane in the car', broken(b => b.set('12,7,13', 'glass_pane')))
caught('a walled up chest', broken(b => [[26, 11], [28, 11], [27, 12]].forEach(([x, z]) => { b.set([x, 5, z].join(), 'stone'); b.set([x, 6, z].join(), 'stone') })))

// ---------- the switch, the placement and the people ----------
function boot(world, defect) {
  const on = {}, cmds = [], box = { console, Math, ServerEvents: { tick: f => { on.tick = f }, commandRegistry: f => { on.commands = f } },
    dvKeyOfDim: d => d == 'dune:kaitain' ? 'kaitain' : 'other',
    TR: k => ({ key: k, color: () => ({ key: k }) }), opsLoad: () => ({ run: world.run }), resultat: () => 1,
    opsFind: () => world.halt ? { dim: 'dune:kaitain', x: world.halt[0], z: world.halt[1] } : null,
    stpStart: () => {
      const [x, z] = world.halt, turned = world.rot % 2
      return { box: [x, 60, z, x + (turned ? 29 : 39), 84, z + (turned ? 39 : 29)], rot: world.rot }
    } }
  vm.createContext(box)
  vm.runInContext(cut(STP, 'stpAt') + cut(STP, 'stpMove') + read('server_scripts/dune_residents.js') + '\n' + swap(SBO, defect) + ';this.api={sboPlace,sboWake,sboShut}', box)
  return { api: box.api, on, cmds }
}
const server = open => ({ persistentData: { getInt: () => open ? 1 : 0 } })
function placing(defect) {
  for (let rot = 0; rot < 4; rot++) {
    const world = { halt: [800, 400], rot }, { api } = boot(world, defect), from = { x: 700, z: 300 }
    const ask = (open, name) => { const places = {}; const done = api.sboPlace(server(open), places, name, from, {}, 'dune:kaitain'); assert.strictEqual(done, !!places[name]); return places[name] }
    const at = ask(true, 'sbo_halt')
    assert(at && at.sbo && at.x >= 800 && at.x <= 839 && at.z >= 400 && at.z <= 439, 'not sent to the forecourt')
    assert(!ask(false, 'sbo_halt'), 'closed, and still used')
    assert(!ask(true, 'sbo_works'), 'the works are drawn, not this')
    world.halt = [5000, 300]
    assert(!ask(true, 'sbo_halt'), 'too far, and still used')
    world.halt = null
    assert(!ask(true, 'sbo_halt'), 'absent, and still used')
    assert(api.sboShut(server(false), 'sbo_rail') && !api.sboShut(server(true), 'sbo_rail'), 'the switch')
    assert(!api.sboShut(server(false), 'chk_x') && !api.sboShut(server(false), 'e2_sbo_x'), 'another lot closed')
  }
}
placing()
caught('the closed switch ignored by the place', () => placing(['!sboOpen(s)) return false', 'false) return false']))
caught('the missions offered while closed', () => placing(["== 0 && !sboOpen(s)", "== 0 && false"]))

function wake(defect) {
  const run = { state: 'run', places: { sbo_halt: { sbo: 1, dim: 'dune:kaitain', x: 0, z: 0 } } }, world = { run }
  const { api, on } = boot(world, defect), cmds = [], told = []
  const p = { username: 'tester', x: 10, y: 70, z: 10, level: { dimension: 'dune:kaitain' }, persistentData: {}, tell: m => told.push(m.key) }
  let open = 0
  const s = { tickCount: 33, players: [p], persistentData: { getInt: () => open, putInt: (k, v) => { open = v } }, runCommandSilent: c => cmds.push(c) }
  on.tick({ server: s })
  assert.strictEqual(cmds.length + told.length, 0, 'closed, and someone woke')
  // the op command, as a player types it
  const made = {}, lit = name => { const n = { name, kids: [], requires: f => { n.gate = f; return n }, then: k => { n.kids.push(k); return n }, executes: f => { n.run = f; return n } }; return n }
  on.commands({ commands: { literal: lit }, register: n => { made.root = n } })
  assert(made.root.name == 'dune_sbo' && !made.root.gate({ hasPermission: () => false }), 'not an op command')
  const type = word => made.root.kids.filter(k => k.name == word)[0].run({ source: { server: s, sendSystemMessage: () => {} } })
  type('on')
  on.tick({ server: s })
  assert(!cmds.some(c => c.includes('summon dune_creatures')), 'woken during a mission')
  assert.strictEqual(cmds.filter(c => c.includes('summon minecraft:marker')).length, 3)
  cmds.length = 0; world.run = null
  api.sboWake(s, p)
  const born = cmds.filter(c => c.includes('summon dune_creatures'))
  assert.strictEqual(born.length, 3)
  born.forEach(c => assert(/insertion":"dune:errants\/(sbocaptain|sboforeman|suboid)"/.test(c)))
  born.forEach(c => assert.strictEqual(c.includes('HandItems:[{},{}]'), !c.includes('sbocaptain'), 'only the captain is armed'))
  assert.deepStrictEqual(told, ['sbo.seen'], 'the place is told once')
  type('off')
  cmds.length = 0; on.tick({ server: s })
  assert.strictEqual(cmds.length, 0, 'closed again, and still waking')
}
wake()
caught('people woken in the middle of a mission', () => wake(['if (held) return', '']))
caught('the switch ignored by the tick', () => wake(['!= 33 || !sboOpen(s)) return', '!= 33) return']))

const hooks = (ops, eras) => {
  const hook = ops.indexOf("typeof sboPlace == 'function' && sboPlace(s, places, name, from, run, port.dim)) return")
  assert(hook > 0 && hook < ops.indexOf('if (def.find) places[name] = opsFind'), 'dune_ops.js does not ask for the halt')
  assert(/const eraShows = .*sboShut\(s, id\)/.test(eras), 'dune_eras.js does not ask the switch')
}
hooks(OPS, ERAS)
caught('the missions shown while closed', () => hooks(OPS, swap(ERAS, ["&& !(typeof sboShut == 'function' && sboShut(s, id)) ", ''])))

// ---------- the missions, the people, the texts, the files of the world ----------
const box = { OPS: {}, OPS_PLACES: {}, CHAPTERS: [], M3_THIEVES: ['brigand'], OPS_WIRE: 'wire', OPS_BREAD: 'bread', OPS_WATER: 'water',
  opsStep: (id, kind, place, roles, minutes, more) => Object.assign({ id, kind, place, roles }, more) }
vm.createContext(box)
vm.runInContext(STORY, box)
assert.deepStrictEqual(Object.keys(box.OPS), ['sbo_pillar', 'sbo_rail'])
const keys = ['dune.sbo.seen', 'dune.sbo.open', 'dune.sbo.closed', 'dune.era.who.sbo_foreman', 'dune.era.who.sbo_captain', 'dune.m7.side.sbo_rail.a', 'dune.m7.side.sbo_rail.b']
  .concat(['captain', 'foreman', 'worker'].map(w => 'dune.sbo.who.' + w), ['suboid', 'sboforeman', 'sbocaptain'].map(w => 'dune.errant.' + w))
Object.entries(box.OPS).forEach(([id, op]) => {
  const ways = Object.keys(op.ways)
  assert(ways.length == 2 && op.ways[ways[0]].map(s => s.kind).join() != op.ways[ways[1]].map(s => s.kind).join(), id + ': the two ways are alike')
  keys.push(`dune.op.${id}.name`, `dune.op.${id}.about`, `dune.op.${id}.won`)
  ways.forEach(w => {
    keys.push(`dune.op.${id}.way.${w}`)
    assert(op.ways[w].some(s => s.place == 'sbo_halt'), id + ' ' + w + ': the halt is not used')
    assert(op.ways[w].some(s => ['escort', 'hold', 'clear', 'carry', 'calm'].includes(s.kind)), id + ' ' + w + ': nothing to lose')
    op.ways[w].forEach(s => keys.push(`dune.op.${id}.step.${s.id}`))
  })
  Object.keys(box.CHAPTERS[0].voices[id]).forEach(s => keys.push(`dune.era.line.${id}.${s}`))
})
assert(box.CHAPTERS[0].free && box.CHAPTERS[0].era == 2)
const langs = fs.readdirSync(path.join(kjs, 'assets/dune/lang'))
assert.strictEqual(langs.length, 11)
langs.forEach(f => { const l = json('assets/dune/lang/' + f); keys.forEach(k => assert(l[k], f + ': ' + k)) })

const assets = path.join(kjs, '../../mods-src/dune-pillards/src/main/resources/assets/dune_pillards')
;['suboid', 'sboforeman', 'sbocaptain'].forEach(who => {
  for (const f of [`relief/er_${who}.json`, `textures/relief/er_${who}.png`]) assert(fs.existsSync(path.join(assets, f)), f)
  assert(fs.existsSync(path.join(kjs, `assets/minecolonies/textures/entity/citizen/errants/${who}male1_a.png`)), 'no flat texture for ' + who)
})

const sets = path.join(kjs, 'data/dune/worldgen/structure_set'), set = json('data/dune/worldgen/structure_set/sbo_halt.json').placement
const g = set.ground, fp = g.footprint
assert(fp.width == T.size[0] && fp.depth == T.size[2] && fp.x2 < fp.width && fp.z2 < fp.depth && g.radius <= 64)
fs.readdirSync(sets).filter(f => f != 'sbo_halt.json').forEach(f => assert(json('data/dune/worldgen/structure_set/' + f).placement.salt != set.salt, 'salt taken by ' + f))
set.clear_of.forEach(c => assert(!read(`data/dune/worldgen/structure_set/${c.set.slice(5)}.json`).includes('sbo_halt'), 'two sets that avoid each other: ' + c.set))
const pool = json('data/dune/worldgen/template_pool/sbo_halt/start.json').elements[0].element
assert(pool.ground_level_delta == SURF && pool.location == 'dune:sbo_halt', 'the halt would stand too high or too low')
json('data/dune/worldgen/structure/sbo_halt.json'); json('data/dune/tags/worldgen/structure/sbo_halt.json'); json('data/dune/tags/worldgen/biome/has_structure/sbo_halt.json')
// a container with a bad loot table name stops the server when its chunk is made
assert(zlib.gunzipSync(fs.readFileSync(path.join(kjs, 'data/dune/structure/sbo_halt.nbt'))).includes('dune:chests/sbo'))
json('data/dune/loot_table/chests/sbo.json')
console.log(`ok: halt ${T.size.join('x')}, ${walked.size} cells walked, ${T.marks.length} markers, ${keys.length} texts in 11 languages`)
