// The two Create trains of the film places (tools/gen_trains.py, dune_trains.js): the data against the saved templates,
// the turning of a placed structure, and what the switch does or refuses to do, on a mock world.
// It sees nothing of Minecraft or Create: assembly itself is only known on a server.
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib'), assert = require('assert')
const { spawnSync } = require('child_process')
const kjs = path.join(__dirname, '../server/kubejs'), read = f => fs.readFileSync(path.join(kjs, f), 'utf8').replace(/\r/g, '')
const SRC = read('server_scripts/dune_trains.js'), DATA = read('server_scripts/dune_trains_data.js'), STP = read('server_scripts/dune_storyplaces.js')
const cut = (src, name) => { const a = src.indexOf('function ' + name + '('); assert(a >= 0, name); return src.slice(a, src.indexOf('\n}\n', a) + 3) }
const swap = (src, defect) => { if (!defect) return src; assert(src.includes(defect[0]), 'defect not found: ' + defect[0]); return src.replace(defect[0], () => defect[1]) }
const caught = (what, fn) => { let failed = false; try { fn() } catch (e) { if (!(e instanceof assert.AssertionError)) throw e; failed = true } assert(failed, 'the test does not see: ' + what) }
const LINES = JSON.parse(DATA.split('const TRN_LINES = ')[1])

// ---------- the data file is the one the generators write ----------
const py = spawnSync('python', ['-X', 'utf8', '-c', 'import sys; sys.path.insert(0, "tools"); import gen_trains; sys.stdout.write(gen_trains.text())'], { cwd: path.join(__dirname, '..'), encoding: 'utf8' })
// the generator needs nbtlib, which GitHub does not have: there, only this comparison is left out
const bare = /No module named 'nbtlib'/.test(py.stderr)
if (bare) console.log('test_trn: nbtlib missing, the data file is not compared with its generator')
else {
  assert.strictEqual(py.status, 0, py.stderr)
  assert.strictEqual(py.stdout.replace(/\r/g, ''), DATA, 'run python tools/gen_trains.py')
}

// ---------- the data against the templates ----------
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
  const root = value(10)
  return new Map(root.blocks.map(k => {
    const p = root.palette[k.state]
    return [k.pos.join(), p.Name + (p.Properties ? '[' + Object.entries(p.Properties).map(e => e.join('=')).join(',') + ']' : '')]
  }))
}
const inside = (p, box) => [0, 1, 2].every(i => p[i] >= box[i] && p[i] <= box[i + 3])
const facing = { '0,0,-1': 'north', '1,0,0': 'east', '0,0,1': 'south', '-1,0,0': 'west' }

function checkLine(line, blocks) {
  const at = p => blocks.get(p.join()) || 'minecraft:air'
  line.track.forEach(c => assert.strictEqual(at(c.slice(0, 3)), c[3], line.name + ': rail ' + c))
  assert(line.track.every(c => c[3].startsWith('railways:track_')), line.name + ': not a rail')
  const rails = new Set(line.track.map(c => c.slice(0, 3).join()))
  const { at: station, target, way } = line.station, aim = [0, 1, 2].map(i => station[i] + target[i])
  assert(rails.has(aim.join()), line.name + ': the station watches no rail')
  assert.strictEqual(at(station), 'minecraft:air', line.name + ': the cell of the station is taken')
  let bogies = []
  line.cars.forEach((car, n) => {
    car.blocks.forEach(c => {
      assert.strictEqual(at(c.slice(0, 3)), c[3], line.name + ': car ' + n + ' ' + c)
      assert(inside(c, car.box), line.name + ': block outside the glue ' + c)
      if (c[3].includes('bogey')) bogies.push(c)
    })
    assert(line.track.every(c => !inside(c, car.box) || c[1] != car.box[1]), line.name + ': the glue starts on the rail')
    assert(!inside(station, car.box), line.name + ': the station is glued')
    // whatever else stands in the glue box is taken along by Create: nothing may
    const own = new Set(car.blocks.map(c => c.slice(0, 3).join()))
    for (const [k, st] of blocks) {
      if (st != 'minecraft:air' && inside(k.split(',').map(Number), car.box) && !own.has(k) && !rails.has(k)) assert.fail(line.name + ': ' + st + ' in the glue of car ' + n + ' at ' + k)
    }
    line.cars.slice(n + 1).forEach(other => assert(![0, 1, 2].every(i => car.box[i] <= other.box[i + 3] && other.box[i] <= car.box[i + 3]), line.name + ': two glue boxes overlap'))
  })
  assert(bogies.length <= 4, line.name + ': more than four bogies')
  bogies.forEach(c => {
    const under = c[3].includes('upside_down=true')
    assert(rails.has([c[0], c[1] + (under ? 1 : -1), c[2]].join()), line.name + ': a bogey off the rail ' + c)
  })
  const front = bogies.map(c => [0, 1, 2].reduce((d, i) => d + (c[i] - aim[i]) * way[i], 0))
  assert.strictEqual(Math.min(...front), 1, line.name + ': the front bogey is not right after the station target')
  const controls = line.cars.flatMap(c => c.blocks).filter(c => c[3].startsWith('create:controls'))
  assert.strictEqual(controls.length, 1, line.name + ': one set of controls')
  assert(controls[0][3].includes('facing=' + facing[way.join()]), line.name + ': the controls look the other way')
}
assert.deepStrictEqual(LINES.map(l => l.name), ['giedi_tram', 'sbo_halt'])
const T = Object.fromEntries(LINES.map(l => [l.name, template(l.name)]))
LINES.forEach(l => checkLine(l, T[l.name]))
assert.strictEqual(LINES[1].cars.flatMap(c => c.blocks).filter(c => c[3].startsWith('minecraft:chest')).length, 4, 'four chests on the ore tubs')
const spoil = (i, change) => { const l = JSON.parse(JSON.stringify(LINES[i])); change(l); return () => checkLine(l, T[l.name]) }
caught('a station target beside the rail', spoil(0, l => l.station.target[2] += 3))
caught('a glue box too small', spoil(1, l => l.cars[0].box[4] -= 1))
caught('a glue box that takes the platform', spoil(1, l => l.cars[1].box[5] += 1))
caught('the assembly the wrong way', spoil(1, l => l.station.way = [-1, 0, 0]))

// ---------- the script on a mock world ----------
function world(defect, rot = 0) {
  const data = {}, cells = new Map(), trains = new Map(), said = [], commands = [], later = [], on = {}
  const persistentData = { getInt: k => data[k] || 0, putInt: (k, v) => data[k] = v, getString: k => data[k] || '', putString: (k, v) => data[k] = v }
  const ctx = {
    console: { info() {}, warn() {} }, TR: (k) => ({ key: k, color() { return this } }),
    ArkPos: function (x, y, z) { this.p = [x, y, z]; this.above = () => new ctx.ArkPos(x, y + 1, z) },
    ArkRegistries: { STRUCTURE: 0 }, STP_CHUNK: {},
    ServerEvents: { tick: f => on.tick = f, commandRegistry: f => on.commands = f },
    Java: { loadClass: n => n.endsWith('.Create') ? { RAILWAYS: { trains: { get: k => trains.get(k), keySet: () => [...trains.keys()] } } } : n.endsWith('UUID') ? { fromString: s => s, randomUUID: () => 'op' } : {} }
  }
  vm.createContext(ctx)
  vm.runInContext(cut(STP, 'stpAt') + swap(SRC, defect).replace(/^const /gm, 'var ') + DATA.replace(/^const /gm, 'var '), ctx)
  const id = p => (cells.get(p.join()) || 'minecraft:air').split(/[\[{]/)[0]
  const level = {
    getBlock: (x, y, z) => ({ id: id([x, y, z]) }), isPositionEntityTicking: () => true,
    getBlockEntity: pos => id(pos.p) == 'create:track_station' ? { getStation: () => ({ id: 'ours' }), getAssemblyDirection: () => 'north', refreshAssemblyInfo() {}, assemble: () => trains.set('t1', train('ours')), saveWithoutMetadata: () => ({ getString: () => '' }), } : null,
    registryAccess: () => ({})
  }
  const train = station => ({ station, taken: false, getCurrentStation() { return this.station && { id: this.station } }, disassemble() { this.taken = true; trains.delete('t1'); return true } })
  const server = {
    persistentData, tickCount: 57, players: [], getLevel: () => level, scheduleInTicks: (n, f) => later.push(f),
    runCommandSilent: c => {
      commands.push(c)
      const m = c.match(/setblock (-?\d+) (-?\d+) (-?\d+) (.+)$/)
      if (m) cells.set([+m[1], +m[2], +m[3]].join(), m[4])
    }
  }
  const run = () => { while (later.length) later.shift()() }
  const line = ctx.TRN_LINES[1], box = [100, 40, 200, 100 + (rot % 2 ? 29 : 39), 64, 200 + (rot % 2 ? 39 : 29)], start = { box, rot }
  const rec = { name: line.name, dim: 'dune:kaitain', box, rot, train: '' }
  persistentData.putString('trn_lines', JSON.stringify({ k: rec }))
  // the place as the structure puts it
  const place = p => ctx.trnAt(start, p).join()
  line.track.forEach(c => cells.set(place(c), ctx.trnState(rot, c[3])))
  line.cars.forEach(car => car.blocks.forEach(c => cells.set(place(c), ctx.trnState(rot, c[3]))))
  return { ctx, on, data, cells, trains, commands, server, run, line, start, place, train, level, rec: () => JSON.parse(data.trn_lines).k }
}

function behaves(defect) {
  // closed until the command: nothing happens by itself
  let w = world(defect)
  w.on.tick({ server: w.server }); w.run()
  assert.strictEqual(w.commands.length, 0, 'closed by default')

  // operators only
  let need = null
  const node = { requires(f) { need = f; return this }, then() { return this }, executes() { return this } }
  w.on.commands({ commands: { literal: () => Object.create(node) }, register() {} })
  assert(need && !need({ hasPermission: n => n < 2 }) && need({ hasPermission: n => n <= 2 }), 'the command is for operators')

  for (let rot = 0; rot < 4; rot++) {
    w = world(defect, rot)
    // what a player left in a chest, and a block they put where the car has a hole
    const chest = w.place(w.line.cars[1].blocks.find(c => c[3].startsWith('minecraft:chest')))
    const gap = w.line.cars[0].blocks.find(c => c[3].includes('glass'))
    w.cells.set(w.place(gap), 'minecraft:dirt')
    w.data.trn_open = 1
    w.on.tick({ server: w.server }); w.run()
    assert.strictEqual(w.rec().train, 't1', 'the train is assembled')
    assert(!w.commands.some(c => c.includes('setblock ' + chest.replace(/,/g, ' ') + ' ')), 'a chest is never set again')
    assert.strictEqual(w.cells.get(w.place(gap)), 'minecraft:dirt', 'the block of a player stays')
    const station = w.ctx.trnAt(w.start, w.line.station.at), aim = w.cells.get(station.join()).match(/I;(-?\d+),(-?\d+),(-?\d+)/).slice(1).map(Number)
    const on = [0, 1, 2].map(i => station[i] + aim[i])
    assert((w.cells.get(on.join()) || '').startsWith('railways:track_'), 'rot ' + rot + ': the turned station watches the rail')
    w.line.track.forEach(c => assert.strictEqual(w.cells.get(w.place(c)), w.ctx.trnState(rot, c[3])))
    assert(w.commands.filter(c => c.includes('summon create:super_glue')).length == 3, 'one glue a car')
    const n = w.commands.length
    w.on.tick({ server: w.server }); w.run()
    assert.strictEqual(w.commands.length, n, 'assembled once')

    // away from its station the train is left alone, with its station record
    w.trains.get('t1').station = null
    w.ctx.trnSwitch(w.server, 'off'); w.run()
    assert(w.trains.has('t1') && !w.trains.get('t1').taken && w.rec().train == 't1', 'a train that drove off is not removed')
    w.trains.get('t1').station = 'ours'
    w.ctx.trnSwitch(w.server, 'off'); w.run()
    assert(!w.trains.has('t1') && w.rec().train == '' && w.cells.get(station.join()) == 'minecraft:air', 'at its station it is taken apart')

    // destroyed: not back by itself, back with reset
    w.ctx.trnSwitch(w.server, 'on'); w.run()
    w.trains.clear()
    w.on.tick({ server: w.server }); w.run()
    assert.strictEqual(w.trains.size, 0, 'not rebuilt by itself')
    w.ctx.trnSwitch(w.server, 'reset'); w.run()
    assert.strictEqual(w.trains.size, 1, 'reset puts it back')
  }

  // a place generated before the train has no rail: it is left as it is
  w = world(defect)
  w.cells.clear()
  w.data.trn_open = 1
  w.on.tick({ server: w.server }); w.run()
  assert.strictEqual(w.commands.length, 0, 'an old place is not touched')
}
behaves()
caught('open by default', () => behaves(["s.persistentData.getInt('trn_open') == 1", "s.persistentData.getInt('trn_open') != 2"]))
caught('no operator level', () => behaves(['src.hasPermission(2)', 'true']))
caught('a car set over what stands there', () => behaves(["if (trnIdAt(level, p) == 'minecraft:air') trnSet", 'trnSet']))
caught('a train taken apart anywhere', () => behaves(["train.getCurrentStation() != null && String(train.getCurrentStation().id) == String(be.getStation().id)", 'true']))
caught('an old place built anyway', () => behaves(['* 2 < rails.length', '* 2 < 0']))
caught('the station offset not turned', () => behaves(['trnVec(rec.rot, line.station.target)', 'line.station.target']))

// ---------- the texts ----------
const langs = fs.readdirSync(path.join(kjs, 'assets/dune/lang')).filter(f => f.endsWith('.json'))
assert.strictEqual(langs.length, 11)
const keys = [...new Set([...SRC.matchAll(/'trn\.([a-z]+)'/g)].map(m => m[1]).concat(['built', 'removed', 'failed', 'away', 'old']))]
langs.forEach(f => {
  const t = JSON.parse(read('assets/dune/lang/' + f))
  keys.forEach(k => assert(t['dune.trn.' + k], f + ': dune.trn.' + k))
  assert(/%s|%1\$s/.test(t['dune.trn.failed']) && (t['dune.trn.failed'].match(/%/g) || []).length == 2, f + ': the failure names the line and the reason')
})
console.log('ok: trains, ' + LINES.map(l => l.name + ' ' + l.cars.length + ' cars').join(', ') + ', 4 turns, ' + keys.length + ' texts in ' + langs.length + ' languages')
