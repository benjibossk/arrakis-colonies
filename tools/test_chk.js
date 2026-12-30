// The Chapterhouse Keep (tools/place_chk.py, tools/gen_chk.py, dune_chk.js): its markers, floors, texts, worldgen files
// and the missions played there, or where they were before when it is closed, absent or too far.
// It sees nothing of Minecraft: the look and the generation are only known in game.
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib'), assert = require('assert')
const kjs = path.join(__dirname, '../server/kubejs'), read = f => fs.readFileSync(path.join(kjs, f), 'utf8').replace(/\r/g, '')
const json = f => JSON.parse(read(f))
const script = f => read('server_scripts/' + f), CHK = script('dune_chk.js'), OPS = script('dune_ops.js'), STP = script('dune_storyplaces.js')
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
const T = template('chk_keep')
const block = (x, y, z) => T.blocks.get([x, y, z].join()) || 'air'
const free = (x, y, z) => /(^|:)(air|short_grass|dead_bush)$|carpet$|chain$|sign$|torch$/.test(block(x, y, z))
const floor = (x, y, z) => !free(x, y, z) && !/(_fence|_wall|_pane|water)$/.test(block(x, y, z))
const standing = (x, y, z) => free(x, y, z) && free(x, y + 1, z) && floor(x, y - 1, z)
const G = 5, F = G + 6
// no gap round the glass: along the wall, above and below, a pane meets a pane or a whole block
const openPanes = at => [...T.blocks].filter(([, n]) => /_pane$/.test(n)).map(([k]) => k.split(',').map(Number)).filter(([x, y, z]) => {
  const tight = (i, j, k) => { const n = at(x + i, y + j, z + k); return /_pane$/.test(n) || !/(^|:)air$|_(slab|stairs|wall|fence)$/.test(n) }
  return !tight(0, 1, 0) || !tight(0, -1, 0) || !((tight(1, 0, 0) && tight(-1, 0, 0)) || (tight(0, 0, 1) && tight(0, 0, -1)))
})
assert.deepStrictEqual(openPanes(block), [], 'the sky shows beside a window')
caught('a slab under a window', () => assert.deepStrictEqual(openPanes((x, y, z) => /_cut_limestone$/.test(block(x, y, z)) ? 'create:cut_limestone_slab' : block(x, y, z)), []))

// walked from the forecourt, one block up or down at a time (a stair is walked on from the cell above it)
const walked = new Set(), queue = [[32, G + 1, 76]]
assert(standing(32, G + 1, 76), 'the forecourt is not a floor')
walked.add(queue[0].join())
for (let i = 0; i < queue.length; i++) {
  const [x, y, z] = queue[i]
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const dy of [0, 1, -1]) {
    const q = [x + dx, y + dy, z + dz]
    if (walked.has(q.join()) || q[0] < 0 || q[0] >= T.size[0] || q[2] < 0 || q[2] >= T.size[2] || !standing(...q)) continue
    if ((dy == 1 && !free(x, y + 2, z)) || (dy == -1 && !free(q[0], q[1] + 2, q[2]))) continue
    walked.add(q.join()); queue.push(q)
  }
}
const ROOMS = { hall: [31, F + 1, 15], archives: [11, F + 1, 27], mezzanine: [6, F + 8, 25], council: [46, F + 1, 30], cells: [11, F + 1, 45],
  kitchen: [50, F + 1, 45], westTower: [50, G + 35, 12], westMid: [47, G + 21, 12], eastTower: [15, G + 28, 14], bridge: [31, G + 28, 14], court: [32, F + 1, 32], grove: [57, G + 1, 87] }
const near = ([x, y, z]) => [-1, 0, 1].some(i => [-1, 0, 1].some(k => walked.has([x + i, y, z + k].join())))
Object.entries(ROOMS).forEach(([n, p]) => assert(near(p), 'cannot walk to ' + n))

const tags = Array.from(new Set(T.marks.flatMap(m => m.tags))).sort()
assert.deepStrictEqual(tags, ['chk', 'chk_archivist', 'chk_gardener', 'chk_guard', 'chk_keep'])
T.marks.forEach(m => {
  assert(m.tags.includes('chk'), 'a marker without the common tag')
  assert(walked.has(m.at.join()), 'nobody can walk to the marker at ' + m.at)
})

// ---------- the points of the missions ----------
const soft = id => /(^|:)(air|short_grass|dead_bush)$/.test(id)
const top = (x, z) => { for (let y = T.size[1] - 1; y >= 0; y--) if (!soft(block(x, y, z)) && !/carpet|torch|button|leaves/.test(block(x, y, z))) return y + 1; return 0 }
const data = vm.runInNewContext(CHK.slice(0, CHK.indexOf('const chkOpen')) + ';({ CHK_AT, CHK_SHELVES, CHK_WHO })', {})
const points = Object.values(data.CHK_AT).flatMap(m => Object.values(m))
points.forEach(w => {
  const [x, z] = w.spot, y = top(x, z)
  assert(standing(x, y, z) && walked.has([x, y, z].join()), 'a mission point is under a roof or in a block: ' + w.spot)
  // the lantern of a load (opsLantern) and the vehicle of a drive (m3Drive, five blocks off): whichever way the keep is turned
  for (const d of [2, 5]) if (d == 2 || z == 76) for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const h = top(x + sx * d, z + sz * d)
    assert(Math.abs(h - y) <= 1, `no room ${d} blocks off ${w.spot}: height ${h - y}`)
  }
})
assert(data.CHK_SHELVES.length >= 14 && new Set(data.CHK_SHELVES.map(String)).size == data.CHK_SHELVES.length)
data.CHK_SHELVES.forEach(([x, y, z]) => {
  assert(block(x, y, z) == 'air' && floor(x, y - 1, z), 'a barrel cell is not free: ' + [x, y, z])
  assert([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, k]) => walked.has([x + i, y, z + k].join())), 'a barrel nobody reaches: ' + [x, y, z])
})

// ---------- the missions exist and use the place they are listed under ----------
const STORY = fs.readdirSync(path.join(kjs, 'server_scripts')).filter(f => /^dune_story.*\.js$/.test(f)).map(script).join('\n')
Object.entries(data.CHK_AT).forEach(([place, missions]) => Object.keys(missions).forEach(id => {
  const a = STORY.indexOf(`\n  ${id}: {\n`)
  assert(a >= 0, 'no mission ' + id)
  const body = STORY.slice(a, STORY.indexOf('\n  },', a) > 0 ? STORY.indexOf('\n  },', a) : undefined)
  assert(body.includes(`'${place}'`), id + ' has no step at ' + place)
}))

// ---------- the placement, on a world made of nothing ----------
function boot(world, defect) {
  const on = {}, box = { console, Math, ServerEvents: { tick: f => { on.tick = f }, commandRegistry: f => { on.commands = f } },
    dvKeyOfDim: d => d == 'dune:wallach_ix' ? 'wallach' : 'other',
    TR: k => ({ key: k, color: () => ({ key: k }) }), opsLoad: () => ({ run: world.run }),
    resultat: (s, c) => c.includes('tag=chk_keep') ? 1 : c.includes('tag=chk,') ? 1 : 0,
    opsFind: () => world.keep ? { dim: 'dune:wallach_ix', x: world.keep[0], z: world.keep[1] } : null,
    stpStart: () => {
      const [x, z] = world.keep, turned = world.rot % 2
      return { box: [x, 60, z, x + (turned ? 111 : 95), 109, z + (turned ? 95 : 111)], rot: world.rot }
    } }
  vm.createContext(box)
  vm.runInContext(cut(STP, 'stpAt') + cut(STP, 'stpMove') + read('server_scripts/dune_residents.js') + '\n' + swap(CHK, defect) + ';this.api={chkPlace,chkWake}', box)
  return { api: box.api, on }
}
const server = open => ({ persistentData: { getInt: () => open ? 1 : 0 } })
function missions(defect) {
  for (let rot = 0; rot < 4; rot++) Object.entries(data.CHK_AT).forEach(([name, list]) => Object.entries(list).forEach(([id, w]) => {
    const world = { keep: [800, 400], rot }, { api } = boot(world, defect), from = { x: 700, z: 300 }
    const ask = (open, run) => { const places = {}; const done = api.chkPlace(server(open), places, name, from, { id: run }, 'dune:wallach_ix'); assert.strictEqual(done, !!places[name]); return places[name] }
    const at = ask(true, id)
    assert(at && at.chk, id + ': not sent to the keep')
    assert(at.x >= 800 && at.x <= 911 && at.z >= 400 && at.z <= 511, 'the point left the building')
    assert.strictEqual((at.spots || []).length, w.caches ? data.CHK_SHELVES.length : 0)
    ;(at.spots || []).forEach(c => assert(c[1] == 72 && c[0] >= 800 && c[0] <= 911 && c[2] >= 400 && c[2] <= 511))
    assert(!ask(false, id), 'closed, and still used')
    assert(!ask(true, 'another_mission'), 'taken by a mission that is not listed')
    world.keep = [700 + w.max + 200, 300]
    assert(!ask(true, id), 'too far, and still used')
    world.keep = null
    assert(!ask(true, id), 'absent, and still used')
  }))
}
missions()
caught('the closed switch ignored', () => missions(['!w || !chkOpen(s)', '!w']))
caught('the distance ignored', () => missions(['> w.max) return false', '> 1e9) return false']))

// the card points at the archives when the barrels are there, at the point of the place otherwise
function aimed(defect) {
  const box = { Math }
  vm.createContext(box)
  vm.runInContext(swap(cut(script('dune_ops_acts.js'), 'm3Marks'), defect) + ';this.f=m3Marks', box)
  const world = { keep: [800, 400], rot: 0 }, places = {}
  boot(world).api.chkPlace(server(true), places, 'school', { x: 700, z: 300 }, { id: 'm6_streggi' }, 'dune:wallach_ix')
  const at = places.school, to = box.f(at, { caches: 7 }), near = Math.min(...at.spots.map(c => Math.hypot(c[0] - to.x, c[2] - to.z)))
  assert(to.dim == at.dim && near < 8, 'the card points away from the barrels')
  assert.strictEqual(box.f(at, { kind: 'judge' }), at)
}
aimed()
caught('the forecourt shown instead of the archives', () => aimed(['!step.caches ||', 'true ||']))
assert(script('dune_ops_acts.js').includes('return m3Marks(run.places[step.place], step)'), 'm3Aim does not ask for the barrels')

// while a mission is played there its people go back to markers, and none is woken
function wake(defect) {
  const cmds = [], told = [], run = { state: 'run', places: { school: { chk: 1, dim: 'dune:wallach_ix', x: 0, z: 0 } } }
  const world = { run }, { api } = boot(world, defect)
  const player = () => ({ username: 'tester', x: 10, y: 70, z: 10, level: { dimension: 'dune:wallach_ix' }, persistentData: {}, tell: m => told.push(m.key) })
  const s = { runCommandSilent: c => cmds.push(c) }, p = player()
  api.chkWake(s, p)
  assert(!cmds.some(c => c.includes('summon dune_creatures')), 'woken during a mission')
  assert.strictEqual(cmds.filter(c => c.includes('summon minecraft:marker')).length, 3)
  cmds.length = 0; world.run = null
  api.chkWake(s, p)
  const born = cmds.filter(c => c.includes('summon dune_creatures'))
  assert.strictEqual(born.length, 3)
  born.forEach(c => assert(/insertion":"dune:pnj\/chk(archivist|gardener|guard)"/.test(c)))
  born.forEach(c => assert.strictEqual(c.includes('HandItems:[{},{}]'), !c.includes('chkguard'), 'only the guard is armed'))
  assert.deepStrictEqual(told, ['chk.seen'], 'the place is told once')
}
wake()
caught('a gardener with a blade', () => wake([", who != 'guard')", ')']))
caught('people woken in the middle of a mission', () => wake(['if (held) return', '']))

// opsPlaces asks this file before it draws the place its own way
const hook = OPS.indexOf("typeof chkPlace == 'function' && chkPlace(s, places, name, from, run, port.dim)) return")
assert(hook > 0 && hook < OPS.indexOf('if (def.find) places[name] = opsFind'), 'dune_ops.js does not ask for the keep')

// ---------- the people, the texts, the files of the world ----------
const assets = path.join(kjs, '../../mods-src/dune-pillards/src/main/resources/assets/dune_pillards')
const rules = JSON.parse(fs.readFileSync(path.join(assets, 'relief/_regles.json'), 'utf8'))
data.CHK_WHO.forEach(who => {
  assert(JSON.stringify(rules).includes('chk' + who), 'no relief rule for ' + who)
  for (const f of [`relief/pn_chk${who}.json`, `textures/relief/pn_chk${who}.png`]) assert(fs.existsSync(path.join(assets, f)), f)
  assert(fs.existsSync(path.join(kjs, `assets/minecolonies/textures/entity/citizen/pnj/chk${who}male1.png`)), 'no flat texture for ' + who)
})
const keys = data.CHK_WHO.map(w => 'dune.chk.who.' + w).concat(['dune.chk.seen', 'dune.chk.open', 'dune.chk.closed'])
const langs = fs.readdirSync(path.join(kjs, 'assets/dune/lang'))
assert.strictEqual(langs.length, 11)
langs.forEach(f => { const l = json('assets/dune/lang/' + f); keys.forEach(k => assert(l[k], f + ': ' + k)) })

const set = json('data/dune/worldgen/structure_set/chk_keep.json').placement, g = set.ground, fp = g.footprint
assert(fp.width == T.size[0] && fp.depth == T.size[2] && fp.x2 < fp.width && fp.z2 < fp.depth && g.radius <= 64)
const sets = path.join(kjs, 'data/dune/worldgen/structure_set')
fs.readdirSync(sets).filter(f => f != 'chk_keep.json').forEach(f => assert(json('data/dune/worldgen/structure_set/' + f).placement.salt != set.salt, 'salt taken by ' + f))
set.clear_of.filter(c => c.set.startsWith('dune:')).forEach(c => {
  const other = json(`data/dune/worldgen/structure_set/${c.set.slice(5)}.json`)
  assert(!JSON.stringify(other).includes('chk_keep'), 'two sets that avoid each other: ' + c.set)
})
const pool = json('data/dune/worldgen/template_pool/chk_keep/start.json').elements[0].element
assert(pool.ground_level_delta == G && pool.location == 'dune:chk_keep')
json('data/dune/worldgen/structure/chk_keep.json'); json('data/dune/tags/worldgen/structure/chk_keep.json')

// a container with a bad loot table name stops the server when its chunk is made
const raw = zlib.gunzipSync(fs.readFileSync(path.join(kjs, 'data/dune/structure/chk_keep.nbt'))), KEY = Buffer.from('\x08\x00\x09LootTable', 'latin1')
let loots = 0
for (let i = raw.indexOf(KEY); i >= 0; i = raw.indexOf(KEY, i + 1)) {
  const a = i + KEY.length, name = raw.toString('utf8', a + 2, a + 2 + raw.readUInt16BE(a)), [ns, p] = name.split(':')
  assert(/^[a-z0-9_.-]+:[a-z0-9/._-]+$/.test(name), 'bad loot table name: ' + name)
  if (fs.existsSync(path.join(kjs, 'data', ns))) assert(fs.existsSync(path.join(kjs, 'data', ns, 'loot_table', p + '.json')), 'no such table: ' + name)
  loots++
}
assert(loots > 0, 'no container read')
console.log(`ok: keep ${T.size.join('x')}, ${walked.size} cells walked, ${points.length} mission points, ${loots} containers`)
