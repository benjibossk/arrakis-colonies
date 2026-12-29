// The decor of Rakis and of Naraj (dune_rakis_decor.js, dune_x6_decor.js): node tools/test_rakis_decor.js
// Each defect listed at the end is put back in the scripts, and the scenarios must then fail.
const fs = require('fs'), path = require('path'), assert = require('assert'), zlib = require('zlib'), vm = require('vm')
const real = fs.readFileSync.bind(fs)
const DIR = path.join(__dirname, '../server/kubejs/server_scripts')
let defect = null
const script = name => real(path.join(DIR, name), 'utf8').replace(/\r/g, '')
const faulty = (name, text) => defect && defect[1] == name ? text.replace(defect[2], () => defect[3]) : text

// ================================ Rakis: the false field of test_fall.js, the blocks told apart ================================
const KINDS = ['air', 'ship', 'water', 'smooth_sandstone', 'sand', 'chain', 'other']
const kindOf = block => { const n = block.split('[')[0].split(':')[1]; return KINDS.indexOf(n) < 0 ? KINDS.indexOf('other') : KINDS.indexOf(n) }
let decorOn = true
function harness() {
  let text = real(path.join(__dirname, 'test_fall.js'), 'utf8').replace(/\r/g, '').split('// ---------- the scenarios ----------')[0]
  const swap = (a, b) => { assert.ok(text.includes(a), 'test_fall.js has changed: ' + a); text = text.split(a).join(b) }
  swap("'dune_fall.js']", "'dune_fall.js', 'dune_rakis_engine.js', 'dune_rakis.js'" + (decorOn ? ", 'dune_rakis_decor.js'" : '') + ']')
  swap('frontId:', "eraLoad: () => ({}), eraChoice: () => 'lost', frontId:")
  swap("'fallReset', 'fallSkip',", "'fallReset', 'fallSkip', 'fallTest', 'RK_CRADLE',")
  swap('W = 200', 'W = 240')
  swap('air ? 0 : 1)', 'air ? 0 : kindOf(q[7]))')
  swap("q[4] == 'minecraft:air' ? 0 : 1)", "q[4] == 'minecraft:air' ? 0 : kindOf(q[4])); wet(f, w, cmd)")
  swap('f.set(n[0], n[1], n[2], n[3], n[4], n[5], air ? 0 : kindOf(q[7]))', 'f.set(n[0], n[1], n[2], n[3], n[4], n[5], air ? 0 : kindOf(q[7])); wet(f, w, cmd)')
  return new Function('require', '__dirname', 'kindOf', 'wet', text + '\nreturn { world, clean, G, fs }')(require, __dirname, kindOf, wet)
}
// every block of water is held: below (the ground is under y 64) and on its four sides
const PEN = { x0: 18, x1: 34, z0: -55, z1: -41 }
function wet(f, w, cmd) {
  for (let x = PEN.x0 - 2; x <= PEN.x1 + 2; x++) for (let z = PEN.z0 - 2; z <= PEN.z1 + 2; z++) for (let y = 64; y <= 67; y++) {
    if (f.at(x, y, z) != KINDS.indexOf('water')) continue
    const held = (y == 64 || f.at(x, y - 1, z)) && f.at(x - 1, y, z) && f.at(x + 1, y, z) && f.at(x, y, z - 1) && f.at(x, y, z + 1)
    if (!held && w.bad.length < 5) w.bad.push(`water let out at ${x} ${y} ${z} after ${cmd}`)
  }
}
let mine
const boot = () => { mine = harness() }

function battle(names) {
  const t = mine.world(names || ['ana'])
  t.api.g.fallTest(t.api.s, t.people[0], 'r')
  t.run(2)
  t.api.g.fallJoin(t.api.s, t.people[0])
  return t
}
const patch = (t, change) => { const x = t.state(); change(x.run.b, x); t.api.g.fallSave(t.api.s, x) }
const count = (t, box, kind) => {
  let n = 0
  for (let x = box[0]; x <= box[3]; x++) for (let y = box[1]; y <= box[4]; y++) for (let z = box[2]; z <= box[5]; z++) {
    const v = t.f.at(x, y, z)
    if (kind === undefined ? v : v == KINDS.indexOf(kind)) n++
  }
  return n
}
const ship = i => [[-60, -12, 36][i], 64, -123, [-36, 12, 60][i], 81, -83]
const NOSHIP = [66, 64, -70, 106, 81, -42]
const AROUND = [13, 64, -55, 35, 70, -41]
const overlap = (a, b) => a[0] <= b[3] && b[0] <= a[3] && a[1] <= b[4] && b[1] <= a[4] && a[2] <= b[5] && b[2] <= a[5]
const names = t => t.f.placed.map(n => n.split('@')[0]).filter(n => n.startsWith('rakis_')).sort()
const ALL = ['rakis_apron_noship', 'rakis_apron_transport', 'rakis_apron_transport', 'rakis_apron_transport']
const extra = t => [...t.f.forced].filter(k => Number(k.split(',')[0]) > 4).length

const rakis = {
  'the pen, the cradle, the aprons and the ships': () => {
    const t = battle()
    t.run(20)
    assert.deepStrictEqual(names(t), ALL)
    assert.strictEqual(count(t, AROUND, 'water'), 96, 'water two blocks wide')
    assert.strictEqual(count(t, AROUND, 'sand'), 63, 'sand 9 x 7')
    assert.ok(count(t, [17, 65, -50, 23, 65, -46], 'chain') == 14, 'two lines')
    assert.strictEqual(count(t, [13, 64, -49, 15, 70, -47]), 0, 'the cradle point of the battle stays free')
    assert.strictEqual(extra(t), 6, 'the chunks of the no-ship')
    for (let i = 0; i < 3; i++) assert.ok(count(t, ship(i)) > 0)
    const boxes = t.state().run.boxes
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach(b => assert.ok(!overlap(a, b), 'boxes overlap: ' + a + ' / ' + b)))
    // what the decor added: the same battle without it
    decorOn = false
    boot()
    const bare = battle()
    bare.run(20)
    const had = bare.state().run.boxes.map(String)
    decorOn = true
    boot()
    const added = boxes.filter(b => had.indexOf(String(b)) < 0)
    assert.ok(added.length > 40)
    for (const c of [-48, 0, 48]) added.forEach(b => assert.ok(!overlap(b, [c - 4, 64, -80, c + 4, 90, -34]), 'in a lane: ' + b))
    added.forEach(b => assert.ok(!overlap(b, [-80, 64, -79, 79, 90, -74]) , 'between the depot and the aprons: ' + b))
    t.end()
    mine.clean(t, 'rakis')
  },
  'the ships of the sectors that hold leave, that of a fallen sector stays, the no-ship takes the worm': () => {
    const t = battle()
    t.run(20)
    patch(t, b => { b.t = 955; b.sectors[1].lost = true })
    t.run(200, () => { patch(t, b => { b.sectors.forEach((c, i) => c.lost = i == 1) }); return t.state().run.b.t < 1140 })
    assert.strictEqual(count(t, ship(0)), 0, 'left')
    assert.ok(count(t, ship(1)) > 0, 'stays')
    assert.strictEqual(count(t, ship(2)), 0, 'left')
    assert.ok(count(t, NOSHIP) > 0)
    patch(t, b => { b.rk.aboard = true; b.t = 1196 })
    t.run(8)
    assert.strictEqual(count(t, AROUND, 'sand'), 0)
    assert.strictEqual(count(t, [17, 65, -50, 23, 65, -46], 'chain'), 0)
    assert.strictEqual(count(t, AROUND, 'water'), 96, 'the water stays')
    assert.strictEqual(count(t, NOSHIP), 0, 'gone with the worm')
    t.end()
    mine.clean(t, 'departures')
  },
  'without the worm the no-ship stays': () => {
    const t = battle()
    t.run(20)
    patch(t, b => { b.t = 1196; b.rk.aboard = false; b.rk.haul = 0 })
    t.run(8)
    assert.ok(count(t, NOSHIP) > 0)
    assert.strictEqual(count(t, AROUND, 'sand'), 63)
  },
  'skipped past everything before it is built: nothing that has left is put down': () => {
    const t = battle()
    patch(t, b => { b.t = 1201; b.rk.aboard = true })
    t.run(20)
    assert.deepStrictEqual(names(t), [])
    assert.strictEqual(count(t, AROUND, 'sand'), 0)
    t.end()
    mine.clean(t, 'skipped')
  },
  'a restart while it is built: nothing twice, then nothing left': () => {
    const t = battle()
    t.run(5)
    t.restart()
    t.api.fire('PlayerEvents.loggedIn', { player: t.people[0], server: t.api.s })
    t.run(30)
    assert.deepStrictEqual(names(t), ALL, 'each once')
    const boxes = t.state().run.boxes.map(String)
    assert.strictEqual(new Set(boxes).size, boxes.length)
    t.end()
    mine.clean(t, 'restart')
  },
  'stopped, a restart in the middle of the clearing': () => {
    const t = battle()
    t.run(20)
    t.api.g.fallStop(t.api.s)
    t.run(1)
    t.restart()
    t.run(200, () => t.state().clean.length > 0)
    mine.clean(t, 'stopped')
  },
  'the other chapters have nothing of it': () => {
    const t = mine.world(['ana'])
    t.api.g.fallTest(t.api.s, t.people[0], 'a')
    t.run(2)
    t.api.g.fallJoin(t.api.s, t.people[0])
    t.run(20)
    assert.strictEqual(extra(t), 0)
    assert.deepStrictEqual(names(t), [])
    assert.strictEqual(count(t, AROUND, 'water'), 0)
  }
}

// ================================ Naraj: the true opsPut and opsTrash, on ground that is not flat ================================
const OPS = ['opsBlockId', 'opsFull', 'opsFilled', 'opsPut', 'opsUnmark', 'opsOurs', 'opsForget', 'opsTrash']
function opsReal() {
  const src = script('dune_ops.js')
  return OPS.map(n => {
    const m = new RegExp(`^(function ${n}\\(.*?\\n}|const ${n} = .*?)$`, 'ms').exec(src)
    assert.ok(m, n + ' not found in dune_ops.js')
    return m[0]
  }).join('\n')
}
function naraj(opt) {
  opt = opt || {}
  const blocks = {}, ground = opt.ground || ((x, z) => 70 + (x > 1012 ? 1 : 0) + (z > 1015 ? 1 : 0))
  const at = k => blocks[k] || null
  const idAt = (x, y, z) => at(x + ',' + y + ',' + z) || (y < ground(x, z) ? 'minecraft:red_sand' : 'minecraft:air')
  const high = (x, z) => { let y = ground(x, z); for (let k = y + 12; k >= y; k--) if (at(x + ',' + k + ',' + z) && at(x + ',' + k + ',' + z) != 'minecraft:short_grass') return k + 1; return y }
  const hooks = {}, stats = { puts: 0, bad: [] }
  const s = { getLevel: () => ({ getBlock: (x, y, z) => ({ id: idAt(x, y, z), entity: null }) }) }
  const data = { run: null }
  const ctx = {
    opsCmd: (server, dim, cmd) => {
      const q = /^setblock (-?\d+) (-?\d+) (-?\d+) ([a-z_:]+)/.exec(cmd), key = q[1] + ',' + q[2] + ',' + q[3]
      if (q[4] == 'minecraft:air') delete blocks[key]
      else { if (idAt(+q[1], +q[2], +q[3]) != 'minecraft:air') stats.bad.push('over ' + key); blocks[key] = q[4]; stats.puts++ }
    },
    opsHigh: (server, place, x, z) => high(x, z), opsLoaded: () => true, opsSave: () => {}, opsLive: d => !!d.run, opsLoad: () => data,
    opsFar: (p, place) => Math.hypot(p.x - place.x, p.z - place.z), opsSteps: () => [{ id: 'camp' }, { id: 'company' }, { id: 'line' }],
    opsCacheAt: () => -1, OPS_WAKE: 64, BlockEvents: { broken: f => hooks.broken = f, rightClicked: f => hooks.clicked = f }, Math, Array, String, Number, JSON
  }
  vm.createContext(ctx)
  vm.runInContext(faulty('dune_ops.js', opsReal()) + '\n' + faulty('dune_x6_decor.js', script('dune_x6_decor.js')) + '\nthis.api = { x6Decor, opsForget, opsTrash, X6D_PER, X6D_WARD }', ctx)
  const camp = { dim: 'd', x: 800.5, z: 1000.5 }, field = { dim: 'd', x: 1000.5, z: 1000.5 }
  if (opt.near) Object.assign(camp, opt.near)
  const caches = [[1012, 70, 1009], [989, 70, 1011], [1003, 70, 984]]
  data.run = { places: { d2n_camp: camp, d2n_crater: field }, step: 1, marks: [], caches: { step: 'company', dim: 'd', at: caches } }
  return { blocks, stats, data, hooks, s, camp, field, caches, ground, high, api: ctx.api, ctx,
    second: (where, n) => { for (let i = 0; i < (n || 1); i++) ctx.api.x6Decor(s, data.run, [{ x: where.x, z: where.z }]) } }
}
const cells = t => Object.keys(t.blocks).map(k => k.split(',').map(Number).concat(t.blocks[k]))

const x6 = {
  'craters on the ground of each column, the lane, the point and the caches left free': () => {
    const t = naraj()
    t.second(t.field)
    assert.ok(t.stats.puts <= 61, 'spread over the seconds')
    t.second(t.field, 30)
    const all = cells(t)
    assert.ok(all.length > 120, 'craters: ' + all.length)
    all.forEach(([x, y, z]) => {
      assert.strictEqual(y, t.ground(x, z), 'on the ground of its column')
      assert.ok(Math.hypot(x - 1000, z - 1000) >= 5, 'the point')
      assert.ok(!(x < 1000 && Math.abs(z - 1000) <= 1), 'the lane towards the camp')
      assert.ok(!t.caches.some(c => Math.abs(c[0] - x) <= 1 && Math.abs(c[2] - z) <= 1), 'a cache at ' + x + ' ' + z)
    })
    assert.strictEqual(all.length, t.data.run.marks.length, 'all noted')
    assert.ok(all.some(c => c[1] == 71), 'the rims climb with the ground')
    assert.deepStrictEqual(t.stats.bad, [])
  },
  'not before the caches of the search are set': () => {
    const t = naraj()
    t.data.run.caches = null
    t.data.run.step = 0
    t.second(t.field, 10)
    assert.strictEqual(cells(t).length, 0)
  },
  'the ward: open at both ends, an aisle three wide, eight beds, a restart half way, then nothing left': () => {
    const t = naraj()
    t.second(t.camp)
    assert.ok(t.stats.puts <= 61)
    t.data.run = JSON.parse(JSON.stringify(t.data.run))
    t.second(t.camp, 20)
    const all = cells(t), x0 = 805, z0 = 996
    assert.ok(all.length > 180, 'ward: ' + all.length)
    assert.strictEqual(all.length, t.data.run.marks.length, 'all noted')
    assert.strictEqual(t.stats.puts, all.length, 'nothing twice')
    assert.strictEqual(all.filter(c => c[3] == 'minecraft:brown_bed').length, 16)
    all.forEach(([x, y, z, id]) => {
      assert.ok(x >= x0 && x < x0 + 13 && z >= z0 && z < z0 + 9, 'within 13 x 9')
      if (z >= z0 + 3 && z <= z0 + 5 && y < t.ground(x, z) + 2) assert.fail('in the aisle: ' + id + ' ' + [x, y, z])
      assert.ok(y - t.ground(x, z) < 5, 'five high')
    })
    assert.ok(Math.hypot(t.camp.x + 2 - x0, t.camp.z - z0) > 2, 'the point of the camp stays free')
    // hands off while the mission runs
    const bed = all.find(c => c[3] == 'minecraft:brown_bed')
    let stopped = 0
    const e = { server: t.s, player: { isCreative: () => false }, block: { id: bed[3], x: bed[0], y: bed[1], z: bed[2], level: { dimension: 'd' } }, cancel: () => stopped++ }
    t.hooks.broken(e)
    t.hooks.clicked(e)
    assert.strictEqual(stopped, 2)
    t.api.opsForget(t.data)
    t.api.opsTrash(t.s, t.data)
    assert.strictEqual(cells(t).length, 0, 'nothing left')
  },
  'never over a block that is there': () => {
    const t = naraj()
    for (let x = 805; x < 818; x++) t.blocks[x + ',70,1000'] = 'minecraft:short_grass'
    // one half of a bed taken, the other free: the head of one, the foot of another
    t.blocks['807,70,997'] = t.blocks['809,70,998'] = 'minecraft:short_grass'
    t.second(t.camp, 20)
    assert.deepStrictEqual(t.stats.bad, [])
    assert.strictEqual(cells(t).filter(c => c[3] == 'minecraft:short_grass').length, 15)
    const beds = cells(t).filter(c => c[3] == 'minecraft:brown_bed')
    beds.forEach(([x, y, z]) => assert.ok(beds.some(o => o[0] == x && o[1] == y && Math.abs(o[2] - z) == 1), 'half a bed at ' + [x, y, z]))
  },
  'no flat ground beside the camp: no ward': () => {
    const t = naraj({ ground: (x, z) => 70 + (((x + z) % 4) + 4) % 4 })
    t.second(t.camp, 5)
    assert.strictEqual(cells(t).length, 0)
  }
}

// ================================ the two ships: nothing left to use or to take ================================
function ships() {
  for (const name of ['rakis_apron_transport', 'rakis_apron_noship']) {
    const raw = zlib.gunzipSync(real(path.join(__dirname, '../server/kubejs/data/dune/structure', name + '.nbt'))).toString('latin1')
    for (const word of ['minecraft:chest', 'minecraft:barrel', '_bed', '_seat', 'cushion', '_door', 'item_vault', 'fluid_tank', 'mechanical_pump', 'LootTable', 'stp_folk'])
      assert.ok(!raw.includes(word), name + ' holds ' + word)
  }
}

// ---------- run, then with each defect put back ----------
const under = () => {
  boot()
  // the harness patches fs for its own defects: ours go over it
  const inner = mine.fs.readFileSync
  if (!inner.rkd) {
    fs.readFileSync = function (file, enc) {
      const out = inner(file, enc)
      return defect && path.basename(String(file)) == defect[1] ? faulty(defect[1], String(out).replace(/\r/g, '')) : out
    }
    fs.readFileSync.rkd = true
  }
}
const passes = () => {
  const failed = []
  for (const [name, run] of Object.entries(Object.assign({}, rakis, x6))) {
    try { run() } catch (e) { failed.push(name + ': ' + String(e.message).split('\n').slice(0, 14).join(' ')); decorOn = true; boot() }
  }
  return failed
}
ships()
under()
const first = passes(); if (first.length) { console.log(first.join("\n")); process.exit(1) }

const R = 'dune_rakis_decor.js', X = 'dune_x6_decor.js'
const DEFECTS = [
  ['water without its inner curb', R, "rkdFill(s, rkdInside(3), RKD_CURB)", ''],
  ['the water before its curb', R, "rkdRing(0, 1).forEach(box => rkdFill(s, box, RKD_CURB))\n  rkdFill(s, rkdInside(1), 'minecraft:water')", "rkdFill(s, rkdInside(1), 'minecraft:water')\n  rkdRing(0, 1).forEach(box => rkdFill(s, box, RKD_CURB))"],
  ['curbs taken away before the water', R, 'fallNote(s, x, [RKD_PEN.x0, y, RKD_PEN.z0, RKD_PEN.x1, y, RKD_PEN.z1])', 'rkdRing(0, 1).concat(rkdRing(1, 2)).forEach(box => fallNote(s, x, box))\n  fallNote(s, x, rkdInside(3))'],
  ['the pen not noted', R, 'fallNote(s, x, [RKD_PEN.x0, y, RKD_PEN.z0, RKD_PEN.x1, y, RKD_PEN.z1])', ''],
  ['an apron closed to the south', R, 'const RKD_APRON = { half: 15, z0: -124, z1: -80, gate: 4', 'const RKD_APRON = { half: 15, z0: -124, z1: -80, gate: 0'],
  ['the ship of a fallen sector leaves', R, 'd.pad[i] = b.sectors[i].lost ? 2 : 1', 'd.pad[i] = 1'],
  ['a ship that has left is put down', R, 'if (d.pad[i] == 1) return', ''],
  ['pieces set again after a restart', R, 'run.rkd || (run.rkd =', '(run.rkd ='],
  ['the sand stays', R, "rkdFill(s, rkdSand(), 'minecraft:air')", ''],
  ['the no-ship leaves without the worm', R, 'if (b.rk.aboard && b.t >= RK_WORM_SHIP', 'if (b.t >= RK_WORM_SHIP'],
  ['the chunks of the no-ship kept', R, "for (let cx = 5;", "if (!add) return\n  for (let cx = 5;"],
  ['the chunks held for every chapter', R, "if (!(x.run ? x.run.ch == 'r' : x.clean.some(job => job[3] > 79))) return", ''],
  ['all in one second', X, 'const X6D_PER = 60', 'const X6D_PER = 6000'],
  ['a rim on a cache', X, 'return !caches.some(', 'return true || !caches.some('],
  ['no lane', X, 'if (along > 0 && ', 'if (false && '],
  ['one height for all', X, 'plan.push([x, y, z, id, more ||', 'plan.push([x, base, z, id, more ||'],
  ['craters before the caches', X, 'const ready = run.step > search ||', 'const ready = true ||'],
  ['beds in the aisle', X, "put(x, 0, 2, 'minecraft:brown_bed'", "put(x, 0, 3, 'minecraft:brown_bed'"],
  ['half a bed', X, "&& !todo.slice(0, 1)", "&& false && !todo.slice(0, 1)"],
  ['any ground will do', X, 'return top - low > 1 ? null :', 'return'],
  ['wool free to take', X, "String(e.block.id) != 'minecraft:barrel' && x6dKept(e.server, e.block)", 'false'],
  ['blocks not noted', 'dune_ops.js', '  run.marks.push([dim, x, y, z, id])\n', '']
]
assert.deepStrictEqual(DEFECTS.filter(d => script(d[1]).split(d[2]).length != 2).map(d => d[0]), [], 'defects that no longer fit the scripts')
const missed = DEFECTS.filter(d => {
  defect = d
  boot()
  const out = passes().length == 0
  defect = null
  return out
}).map(d => d[0])
assert.deepStrictEqual(missed, [], 'defects not caught')
console.log(`ok: ${Object.keys(rakis).length + Object.keys(x6).length} scenarios of the decor, ${DEFECTS.length}/${DEFECTS.length} defects caught`)
