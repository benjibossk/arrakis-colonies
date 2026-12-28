// The planted belt: the pure rules of the five grounds, then the scripts on a false server.
//   node tools/test_belt.js            the checks
//   node tools/test_belt.js --defects  each known defect put back into the sources: every one must be caught
const fs = require('fs'), path = require('path'), assert = require('assert'), cp = require('child_process')
const F = require('./fake_game')

// each defect: [file, from, to]
const DEFECTS = {
  'open channel loses no more': ['dune_belt_engine.js', 'open: 6, covered: 1', 'open: 1, covered: 1'],
  'grass stops no sand': ['dune_belt_engine.js', "lane[u].p == 'grass') power -= 2", "lane[u].p == 'grass') power -= 0"],
  'no wind at all': ['dune_belt_engine.js', "if (h[i] > h[u] && u - i <= reach * Math.min(3, h[i] - h[u])) return true", 'return true'],
  'any order holds': ['dune_belt_engine.js', "!(c.p == 'bush' ? grass : bush) ? 'order' : ", ''],
  'water from nowhere': ['dune_belt_engine.js', 'if (t.from && left >= need)', 'if (left >= need)'],
  'open water at the sietch': ['dune_belt_engine.js', 'evap: 2, trap: 40, closed: true', 'evap: 2, trap: 40'],
  'ditch counted as a wall': ['dune_belt_engine.js', 'if (!c.c) last = c.h; out.push(c.c ? last : c.h)', 'last = c.h; out.push(c.h)'],
  'covered read as open': ['dune_belt.js', "u == 'minecraft:water_cauldron' || bltWet(under)) c.c = 'covered'", "u == 'minecraft:water_cauldron' || bltWet(under)) c.c = 'open'"],
  'open when off': ['dune_belt.js', "if (!st.open) return bltNo(p, 'closed') && null", ''],
  'won twice': ['dune_belt.js', 'if (won.indexOf(site.kind) >= 0)', 'if (false)'],
  'stake lost at restart': ['dune_belt.js', "s.persistentData.putString('dune_belt', bltMem.raw)", ''],
  'two stakes starting cancel each other': ['dune_belt.js', "'new:' + site.by", "'new:'"],
  'any ground is a dune': ['dune_belt_engine.js', 'Math.min.apply(null, all) >= 3', 'Math.min.apply(null, all) >= 0'],
  'a branch hides the shrub': ['dune_belt.js', "{ c.p = ''; continue }", 'continue'],
  'whole plot in one tick': ['dune_belt.js', 's.scheduleInTicks(BLT_STEP, step); return', 'step(); return']
}
if (process.argv[2] == '--defects') {
  let missed = 0
  Object.keys(DEFECTS).forEach(name => {
    let r = cp.spawnSync(process.execPath, [__filename], { env: Object.assign({}, process.env, { BLT_DEFECT: name }), encoding: 'utf8' })
    let out = r.stdout + r.stderr, caught = r.status != 0 && !/SyntaxError|constant variable|DEFECT NOT FOUND/.test(out)
    if (!caught) missed++
    console.log((caught ? 'caught  ' : 'MISSED  ') + name)
  })
  process.exit(missed ? 1 : 0)
}
const defect = DEFECTS[process.env.BLT_DEFECT]
if (defect) {
  const real = fs.readFileSync
  fs.readFileSync = function (f) {
    let text = real.apply(fs, arguments)
    if (path.basename(String(f)) != defect[0]) return text
    if (String(text).indexOf(defect[1]) < 0) { console.log('DEFECT NOT FOUND'); process.exit(1) }
    return String(text).replace(defect[1], defect[2])
  }
}

const json = x => JSON.parse(JSON.stringify(x))
const KINDS = ['dune', 'hollow', 'basin', 'corridor', 'sietch']

// ---------- the rules ----------
const vm = require('vm')
const eng = vm.createContext({ Math, String, Number, Object })
vm.runInContext(F.read('dune_belt_engine.js') + '\nthis.T = { BLT, BLT_KINDS, bltJudge, bltGround, bltSand }', eng)
const { BLT, BLT_KINDS, bltJudge, bltGround } = eng.T
assert.deepStrictEqual(Object.keys(json(BLT_KINDS)), KINDS)

// A plot that holds everywhere: grass at the windward edge, a wall, shrubs, a covered channel between two
// windtraps, trees
const LAYOUT = { grass: [0, 1, 2], wall: 3, bush: 4, channel: 5, tree: 6 }
function plot(change) {
  let L = Object.assign({}, LAYOUT, change)
  return Array.from({ length: BLT.lanes }, (_, v) => Array.from({ length: BLT.len }, (_, u) => {
    let c = { h: 0, p: '', c: '', t: false }
    if (L.grass.indexOf(u) >= 0) c.p = 'grass'
    if (u == L.wall) c.h = 1
    if (u == L.bush) c.p = 'bush'
    if (u == L.tree) c.p = 'tree'
    if (u == L.channel) { if (v == 0 || (v == BLT.lanes - 1 && !L.oneTrap)) c.t = true; else c.c = L.open ? 'open' : 'covered' }
    return c
  }))
}
const reasons = r => Array.from(new Set([].concat.apply([], json(r.lanes).map(l => l.dead.map(d => d.why))))).sort()

KINDS.forEach(k => {
  let r = bltJudge(k, plot())
  assert.ok(r.holds, k + ' can be held: ' + JSON.stringify(r.lanes[0]))
  assert.ok(r.water.lost + r.used <= r.water.supply, k + ' water balance')
})
// every ground is lost by its own mistake
const FAIL = {
  dune: [{ grass: [0] }, ['order', 'sand']],
  hollow: [{ open: true }, ['order', 'water']],
  basin: [{ oneTrap: true }, ['water']],
  corridor: [{ wall: 1, grass: [0, 2, 3] }, ['order', 'wind']]
}
Object.keys(FAIL).forEach(k => {
  let r = bltJudge(k, plot(FAIL[k][0]))
  assert.ok(!r.holds, k + ' can be lost')
  reasons(r).forEach(w => assert.ok(FAIL[k][1].indexOf(w) >= 0, k + ' unexpected reason ' + w))
  assert.ok(reasons(r).indexOf(FAIL[k][1][FAIL[k][1].length - 1]) >= 0, k + ' ' + JSON.stringify(reasons(r)))
})
let wet = plot()
wet[3][5].c = 'open'
assert.ok(!bltJudge('sietch', wet).holds && bltJudge('sietch', wet).leak, 'one open place loses the sietch edge')
assert.ok(bltJudge('dune', wet).holds, 'and not the dune')
// planted against the order
assert.deepStrictEqual(reasons(bltJudge('dune', plot({ grass: [] }))), ['order'])
let nobush = bltJudge('dune', plot({ bush: 99 }))
assert.deepStrictEqual(reasons(nobush), ['order'])
assert.deepStrictEqual(json(nobush.lanes[0].miss), ['bush'])
// a channel dug below the ground is no windbreak and lets no sand in or out
let ditch = plot({ wall: 99 })
ditch.forEach(l => { l[3].c = 'covered'; l[3].h = 1 })
assert.ok(reasons(bltJudge('dune', ditch)).indexOf('wind') >= 0, 'a channel is not a wall')
// a channel that touches no windtrap carries nothing
let dry = plot()
dry.forEach(l => l.forEach(c => { c.t = false }))
assert.strictEqual(bltJudge('dune', dry).water.supply, 0)
assert.ok(reasons(bltJudge('dune', dry)).indexOf('water') >= 0)

// water left at the windtraps does not reach a plant more than three blocks from the channel
let short = plot()
short.forEach((l, v) => { if (v >= 2) l[5].c = '' })
let far2 = bltJudge('dune', short)
assert.ok(far2.left >= BLT.tree && far2.lanes[6].dead.some(d => d.why == 'water'), 'a lane out of reach of the channel is dry')

// the ground asked for
const rows = fn => Array.from({ length: BLT.lanes }, () => Array.from({ length: BLT.len }, (_, u) => fn(u)))
const flat = rows(() => 0), sides = [[0, 0, 0], [0, 0, 0]]
KINDS.forEach(k => assert.ok(!bltGround(k, flat, sides, 0, null), 'flat sand is no ' + k))
assert.ok(bltGround('dune', rows(u => u >> 2), sides, 0, null))
assert.ok(bltGround('hollow', rows(u => u > 3 && u < 12 ? 0 : 2), sides, 0, null))
assert.ok(bltGround('basin', flat, sides, 60, null))
assert.ok(bltGround('corridor', flat, [[3, 3, 3], [3, 3, 3]], 0, null))
assert.ok(!bltGround('corridor', flat, [[3, 3, 3], [0, 0, 0]], 0, null))
assert.ok(bltGround('sietch', flat, sides, 0, { x: 0, z: 0 }))

// ---------- in the game ----------
const FILES = ['dune_belt.js', 'dune_belt_engine.js', 'dune_green.js']
const NAMES = ['bltStart', 'bltMeasure', 'bltDrop', 'bltSwitch', 'bltLoad', 'bltAt', 'bltReset', 'bltStatus', 'greenData']
const extra = w => ({
  FrontPos: function (x, y, z) { this.x = x; this.y = y; this.z = z },
  opsFind: () => w.sietch || null, stormPlayers: () => []
})
const key = (x, y, z) => x + ',' + y + ',' + z

function game() {
  let w = F.makeWorld(7)
  w.soil = () => w.rock ? 'dunemm:rocksand' : 'minecraft:sand'
  let api = F.boot(w, FILES, NAMES, extra(w))
  return { w, api }
}
const said = p => JSON.stringify((p.told || []).map(t => t.key || t))
function heard(p) {
  let out = []
  p.tell = t => out.push(t.key)
  return out
}
// the plot of plot() built with blocks on the ground of the world
function build(w, api, site, change) {
  let cells = plot(change)
  cells.forEach((lane, v) => lane.forEach((c, u) => {
    let at = api.g.bltAt(site, u, v), x = at[0], z = at[1], y = w.ground(x, z)
    let put = (dy, id) => { w.blocks[key(x, y + dy, z)] = { id: id, soft: dy >= 0 && id.indexOf('dune:wkd') == 0 || id == 'dunemm:mesquite_sapling' } }
    if (c.h) put(0, 'minecraft:sandstone')
    else if (c.p == 'grass') put(0, 'dune:wkd_grass')
    else if (c.p == 'bush') put(0, 'dune:wkd_creosote')
    else if (c.p == 'tree') put(0, 'dunemm:mesquite_sapling')
    if (c.t) put(0, 'dune:windtrap')
    if (c.c == 'covered') { put(-1, 'minecraft:stone_slab'); put(-2, 'minecraft:water') }
    if (c.c == 'open') put(-1, 'minecraft:water')
  }))
}
const run = (g, n) => F.seconds(g.w, g.api, n || 3)

// closed by default: nothing is staked
let G = game(), p = F.player(G.w, 'Ana', 1000, 1000), told = heard(p), s = G.api.s
G.api.g.bltStart(s, p, 'basin')
run(G)
assert.strictEqual(G.api.g.bltLoad(s).sites.length, 0)
assert.deepStrictEqual(told, ['blt.no.closed'])

// flat sand is refused; rock is a basin
G.api.g.bltSwitch(s, p, true)
told.length = 0
G.api.g.bltStart(s, p, 'basin')
run(G)
assert.ok(told.indexOf('blt.ground.basin') >= 0, JSON.stringify(told))
G.w.rock = true
G.api.g.bltStart(s, p, 'basin')
assert.strictEqual(G.w.later.length, 1)
G.w.later.shift()[1]()
assert.strictEqual(G.api.g.bltLoad(s).sites.length, 0, 'the plot is not read in one tick')
assert.strictEqual(G.w.later.length, 1, 'one lane at a time')
run(G)
let site = G.api.g.bltLoad(s).sites[0]
assert.ok(site && site.kind == 'basin', JSON.stringify(told))
told.length = 0
G.api.g.bltStart(s, p, 'dune')
assert.deepStrictEqual(told, ['blt.no.one'])

// bare ground: told what is missing; planted right: won, once, and the spare water goes to the green region
told.length = 0
G.api.g.bltMeasure(s, p)
run(G)
assert.ok(told.indexOf('blt.lanes') >= 0 && told.indexOf('blt.lane') >= 0)
assert.ok(told.indexOf('blt.holds') < 0)
build(G.w, G.api, site)
// a branch of a grown mesquite reaching over bare ground is not a tree planted there
let bare = G.api.g.bltAt(site, 10, 2), low = G.w.ground(bare[0], bare[1])
G.w.blocks[key(bare[0], low, bare[1])] = { id: 'minecraft:moss_carpet' }
G.w.blocks[key(bare[0], low + 2, bare[1])] = { id: 'dunemm:mesquite_log', soft: true }
let before = JSON.stringify(G.w.blocks)
told.length = 0
G.api.g.bltMeasure(s, p)
G.api.g.bltMeasure(s, p)
assert.ok(told.indexOf('blt.no.busy') >= 0)
run(G)
assert.ok(told.indexOf('blt.won') >= 0, JSON.stringify(told))
assert.strictEqual(p.rep, 3)
assert.strictEqual(JSON.stringify(G.w.blocks), before, 'the game places and breaks nothing')
let green = G.api.g.greenData(s).cells
assert.ok(Object.keys(green).length == 1 && green[Object.keys(green)[0]].w > 0)
let water = green[Object.keys(green)[0]].w
told.length = 0
G.api.g.bltMeasure(s, p)
run(G)
assert.ok(told.indexOf('blt.holds') >= 0 && told.indexOf('blt.won') < 0)
assert.strictEqual(p.rep, 3)
assert.strictEqual(G.api.g.greenData(s).cells[Object.keys(green)[0]].w, water)

// after a restart the stake is there; a second player measures the same belt and is counted too
let again = F.boot(G.w, FILES, NAMES, extra(G.w))
G.api = again
s = again.s
let q = F.player(G.w, 'Bo', p.x + 3, p.z + 3), heardQ = heard(q)
q.server = s
p.server = s
assert.strictEqual(again.g.bltLoad(s).sites.length, 1)
again.g.bltMeasure(s, q)
run(G)
assert.ok(heardQ.indexOf('blt.won') >= 0, JSON.stringify(heardQ))
assert.strictEqual(q.rep, 3)

// far from any belt; drop keeps the blocks
let far = F.player(G.w, 'Cy', 3000, 3000), heardFar = heard(far)
far.server = s
again.g.bltMeasure(s, far)
assert.deepStrictEqual(heardFar, ['blt.no.none'])
again.g.bltDrop(s, p)
assert.strictEqual(again.g.bltLoad(s).sites.length, 0)
assert.strictEqual(JSON.stringify(G.w.blocks), before)

// two players stake at the same moment, far apart: both are staked
heardFar.length = 0
again.g.bltStart(s, p, 'basin')
again.g.bltStart(s, far, 'basin')
run(G, 4)
assert.strictEqual(again.g.bltLoad(s).sites.length, 2, JSON.stringify(heardFar))

assert.deepStrictEqual(G.w.bad, [])
console.log('OK planted belt')
