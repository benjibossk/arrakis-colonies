// The sea of Caladan: node tools/test_sea.js. The rules alone, the places on uneven ground, then the game on a false
// server with a false ocean (water, kelp that dies when cut, a Create shaft one can turn). It sees nothing of
// Minecraft: the look, the swim and the crank itself are only known in game.
const assert = require('assert'), vm = require('vm'), path = require('path'), fs = require('fs')
const fake = require('./fake_game')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts')
const E = 'dune_sea_engine.js', G = 'dune_sea.js', FILES = [E, 'dune_sea_pieces.js', G]
const PURE = ['SEA', 'SEA_GROUNDS', 'SEA_STATES', 'SEA_CLUES', 'SEA_MARKS', 'SEA_PAIRS', 'SEA_LIFTS', 'SEA_RELICS', 'SEA_PIECES', 'seaDraw', 'seaClue', 'seaReadable', 'seaKnows',
  'seaAir', 'seaDry', 'seaDig', 'seaLift', 'seaRival', 'seaFoes', 'seaRobbed', 'seaShare', 'seaBook', 'seaPay', 'seaSite', 'seaWorld', 'seaAt', 'seaFree']
const GAME = PURE.concat(['seaLoad', 'seaSave', 'seaGeo', 'seaSwitch', 'seaGo', 'seaCard', 'seaCallUp', 'seaLeave', 'seaLiftNow', 'seaRivalTurn', 'seaTest', 'seaSkip', 'seaReset', 'seaDrawOf', 'seaMem', 'seaHaul'])
const same = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m)

// defect: [file, what is written, what replaces it]
function broken(defect, f) {
  if (!defect) return f()
  const real = fs.readFileSync
  fs.readFileSync = function (p) {
    const out = real.apply(fs, arguments)
    if (path.basename(String(p)) != defect[0]) return out
    assert(out.indexOf(defect[1]) >= 0, 'defect not found: ' + defect[1])
    return out.replace(defect[1], () => defect[2])
  }
  try { return f() } finally { fs.readFileSync = real }
}
function pure(defect) {
  const ctx = vm.createContext({})
  vm.runInContext(broken(defect, () => FILES.slice(0, 2).map(fake.read)).join('\n') + '\n;globalThis.out = {' + PURE.join(',') + '}', ctx)
  return ctx.out
}

// ---------- the rules ----------
function rules(defect) {
  const g = pure(defect), tally = {}
  for (let seed = 1; seed <= 4000; seed++) {
    const d = g.seaDraw(seed)
    same(g.seaDraw(seed), d, 'the same seed gives another dive')
    tally[d.ground] = (tally[d.ground] || 0) + 1; tally[d.sea] = (tally[d.sea] || 0) + 1; tally[d.good] = (tally[d.good] || 0) + 1
    assert.strictEqual(new Set(d.order).size, 4, 'a mark twice')
    // what a diver does with the sentences: under a current he believes the opposite of the debris; two clues are enough
    const left = clues => g.SEA_MARKS.filter(m => clues.every(c => {
      let side = g.seaClue(d, c)
      if (side < 0) return true
      if (c == 'debris' && d.sea == 'current') side = 1 - side
      return g.SEA_PAIRS[c][side].indexOf(m) >= 0
    }))
    const readable = Array.from(g.seaReadable(d))
    assert.strictEqual(readable.length, d.sea == 'murky' ? 2 : 3, 'clues to read')
    for (const a of readable) {
      assert.strictEqual(left([a]).length, 2, 'one clue is enough')
      for (const b of readable) if (a != b) same(left([a, b]), [d.good], seed + ': two clues give another heap')
    }
    assert(g.seaKnows(d, readable) && !g.seaKnows(d, readable.slice(1)))
  }
  Array.from(g.SEA_GROUNDS).concat(Array.from(g.SEA_STATES), Array.from(g.SEA_MARKS)).forEach(k => assert(tally[k] > 500, k + ' is rare: ' + tally[k]))
  // one hand crank carries a careful diver, in any sea; without it the bell runs dry
  const calm = g.seaDraw(1, 'barge', 'calm'), cold = g.seaDraw(1, 'barge', 'cold')
  assert(g.seaAir(calm, 100, 32, 1) > 100 && g.seaAir(cold, 100, 32, 1) > 100 && g.seaAir(calm, 100, 0, 1) < 100, 'the shaft gives no air')
  assert.strictEqual(g.seaAir(calm, 100, -32, 1), g.seaAir(calm, 100, 32, 1), 'a shaft turned the other way gives no air')
  assert.strictEqual(g.seaAir(calm, g.SEA.air, 256, 0), g.SEA.air); assert.strictEqual(g.seaAir(calm, 1, 0, 8), 0)
  assert(g.seaAir(cold, 100, 0, 2) < g.seaAir(calm, 100, 0, 2), 'the cold costs nothing')
  assert(!g.seaDry(false, 1) && g.seaDry(false, g.SEA.open) && g.seaDry(true, 1) && !g.seaDry(true, 0), 'the bell blinks')
  // the hold
  const run = { air: 200, dug: [], open: false, lifts: [], shut: false }, wrong = Array.from(g.SEA_MARKS).find(m => m != calm.good)
  assert.strictEqual(g.seaDig(run, calm, wrong), 'wrong'); assert(run.air == 200 - g.SEA.dig - g.SEA.wrong && run.air > 0)
  assert.strictEqual(g.seaDig(run, calm, wrong), 'dug'); assert.strictEqual(g.seaLift(run, calm, 'cargo'), 'closed')
  assert.strictEqual(g.seaDig(run, calm, calm.good), 'open')
  run.air = 5; assert.strictEqual(g.seaLift(run, calm, 'cargo'), 'air'); assert(!run.lifts.length)
  run.air = 240; assert.strictEqual(g.seaLift(run, calm, 'cargo'), 'up'); assert.strictEqual(g.seaLift(run, calm, 'cargo'), 'taken')
  assert.strictEqual(g.seaLift(run, calm, 'relic'), 'up'); assert.strictEqual(g.seaLift(run, calm, 'proof'), 'full')
  // the pay: beside the crates of the freight (26 to 40 solari), equal shares, no farm
  const best = g.seaShare(['cargo', 'proof'], 1, false)
  assert(best >= 40 && best <= 120, 'pay of one diver: ' + best)
  for (let n = 1; n < 5; n++) assert(g.seaShare(['cargo'], n + 1, false) < g.seaShare(['cargo'], n, false) && g.seaShare(['cargo'], n + 1, false) * (n + 1) > g.seaShare(['cargo'], n, false) * n, 'the crew does not share')
  assert(g.seaShare(['cargo'], 1, true) < g.seaShare(['cargo'], 1, false))
  const book = g.seaBook(), first = g.seaPay(book, calm, ['cargo', 'proof'], 1, false, 1000)
  assert(first.solari == best && first.rep.cargo + first.rep.proof <= g.SEA.repDay && first.relic === '')
  same(g.seaPay(book, calm, ['cargo'], 1, false, 2000), { solari: 0, rep: {}, relic: '' }, 'paid twice in a day')
  const later = g.seaPay(book, calm, ['cargo'], 1, false, 1000 + g.SEA.rest)
  assert(later.solari > 0 && later.solari < g.seaShare(['cargo'], 1, false), 'the same ground is paid whole again')
  assert.strictEqual(g.seaPay(g.seaBook(), calm, ['relic'], 1, false, 5).relic, g.SEA_RELICS.barge)
  assert(g.seaFoes(1) == 2 && g.seaFoes(9) == g.SEA.foes)
  assert.strictEqual(g.seaRobbed(['cargo', 'proof']).length, 1)
}

// ---------- the places, on every kind of ground ----------
const DRY = /(fence|lantern|campfire|crank)/
function places(defect) {
  const g = pure(defect), p = g.SEA_PIECES, wide = p.box[1] - p.box[0] + 1, deepOf = Object.assign({}, g.SEA.depth)
  let none = 0
  for (const ground of g.SEA_GROUNDS) for (const rough of [0, 1, 2]) for (const depth of deepOf[ground]) {
    const base = g.SEA.level - depth, ys = []
    for (let z = p.box[2]; z <= p.box[3]; z++) for (let x = p.box[0]; x <= p.box[1]; x++) ys.push(base + (rough == 0 ? 0 : rough == 1 ? Math.round(Math.sin(x / 4)) : Math.round(1.6 * Math.sin(x / 5) + 1.3 * Math.cos(z / 6))))
    const fit = g.seaSite(p, ys, ground, true)
    if (!fit && rough) { none++; continue }   // the middle of a rough ground may fall out of the band
    assert(fit, ground + ' at ' + depth + ', rough ' + rough + ': no place')
    for (let seed = 1; seed < 12; seed++) {
      const draw = g.seaDraw(seed, ground), all = g.seaWorld({ x: 0, z: 0, base: fit.base, bell: fit.bell, ys: ys }, draw, p), at = {}, floor = (x, z) => g.seaAt(p, ys, x, z)
      // a hull half in a mound: the ground stays, as in game
      const w = { list: all.list.filter(b => b[1] >= floor(b[0], b[2])), at: {}, heaps: all.heaps }
      assert(all.list.length - w.list.length < 45 + 45 * rough, ground + ': buried ' + (all.list.length - w.list.length))
      w.list.forEach((b, k) => { w.at[b[0] + ' ' + b[1] + ' ' + b[2]] = k })
      w.list.forEach((b, k) => { at[b[0] + ' ' + b[1] + ' ' + b[2]] = b[3]})
      const id = (x, y, z) => (at[x + ' ' + y + ' ' + z] || '').split('[')[0]
      assert.strictEqual(Object.keys(at).length, w.list.length, 'a block twice')
      w.list.forEach((b, k) => {
        const [x, y, z, s] = b
        assert(x >= p.box[0] && x <= p.box[1] && z >= p.box[2] && z <= p.box[3], 'out of the box ' + b)
        if (y < 63 && /waterlogged=false/.test(s)) assert(Math.abs(x) <= 1 && Math.abs(z) <= 1 && y >= fit.bell && y < fit.bell + 3 || /gearbox/.test(s), 'dry in the sea ' + b)
        if (y >= 63) assert(!/waterlogged=true/.test(s), 'water over the sea ' + b)
        // whatever needs a support is put after it
        if (/kelp|seagrass|sea_pickle|crank/.test(s) && !/kelp_block/.test(s)) { const under = w.at[x + ' ' + (y - 1) + ' ' + z]; assert(y == floor(x, z) || under !== undefined && under < k, 'no support ' + b) }
        if (/hanging=true/.test(s)) { const over = w.at[x + ' ' + (y + 1) + ' ' + z]; assert(over !== undefined && over < k, 'hangs from nothing ' + b) }
      })
      // nothing floats: every block below the sea is joined to the ground, or to the deck by its lines
      const todo = w.list.filter(b => b[1] == floor(b[0], b[2]) || b[1] >= 63).map(b => b.slice(0, 3)), seen = new Set(todo.map(String))
      while (todo.length) {
        const [x, y, z] = todo.pop()
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const n = [x + a, y + b, z + c]; if (id(...n) && !seen.has(String(n))) { seen.add(String(n)); todo.push(n) } }
      }
      const lost = w.list.filter(b => !seen.has(String(b.slice(0, 3))))
      assert(!lost.length, ground + ': floats ' + lost[0])
      p.wrecks[ground].filter(c => c[1] == 0).forEach(c => { const x = p.wreck[0] + c[0], z = p.wreck[1] + c[2]; for (let y = floor(x, z); y < fit.base; y++) assert(id(x, y, z), 'a hollow under the wreck at ' + [x, y, z]) })
      // the bell: water can come in by the mouth only
      for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) for (let y = fit.bell; y < fit.bell + 3; y++) for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]]) {
        const inside = Math.abs(x + a) <= 1 && Math.abs(z + c) <= 1 && y + b < fit.bell + 3
        assert(inside || /industrial_iron|weathered_iron|gearbox/.test(id(x + a, y + b, z + c)), 'the bell leaks at ' + [x + a, y + b, z + c] + ' ' + id(x + a, y + b, z + c))
      }
      // the mouth is open, a diver goes in from below and round the bell
      for (let y = fit.bell - 2; y < fit.bell; y++) assert(!id(0, y, 0), 'the mouth is shut')
      // one line of shafts from the crank to the head of the bell
      assert(/hand_crank\[facing=up/.test(at['0 64 0'] || at['0 65 0'] || ''), 'no crank over the bell')
      assert(/^create:gearbox/.test(at['0 63 0']))
      for (let y = 62; y >= fit.bell + 4; y--) assert(/^create:shaft\[axis=y/.test(at['0 ' + y + ' 0']), 'the shaft is broken at ' + y)
      assert(/^create:gearbox/.test(at['0 ' + (fit.bell + 3) + ' 0']))
      // each heap can be seen, and told by its mark
      for (const m of g.SEA_MARKS) { const h = w.heaps[m]; assert(id(h.x, h.y, h.z), 'no heap ' + m) }
      for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) { const a = w.heaps[g.SEA_MARKS[i]], b = w.heaps[g.SEA_MARKS[j]]; assert(Math.abs(a.x - b.x) + Math.abs(a.z - b.z) > 4, 'two heaps in one') }
      // on deck: a place to stand for the one hauled up, the fisherman and the rival's men
      ;[p.aboard, p.fisher].concat(Array.from(p.foes)).forEach(s => { assert(id(s[0], 62 + s[1], s[2]) && !DRY.test(id(s[0], 62 + s[1], s[2])), 'nothing to stand on at ' + s); assert(!id(s[0], 63 + s[1], s[2]) && !id(s[0], 64 + s[1], s[2]), 'no room at ' + s) })
    }
  }
  assert(none <= 6, 'rough grounds refused: ' + none)
  // no place where the bell or the wreck would not fit
  const flat = d => Array(wide * (p.box[3] - p.box[2] + 1)).fill(63 - d)
  assert.strictEqual(g.seaSite(p, flat(5), 'kelp', true), null); assert.strictEqual(g.seaSite(p, flat(30), 'cutter', true), null)
  assert.strictEqual(g.seaSite(p, flat(20), 'battery', false), null, 'the depth of the ground is not looked at')
  const cliff = flat(13); for (let i = 0; i < cliff.length; i++) { const x = i % wide + p.box[0], z = Math.floor(i / wide) + p.box[2]; if (x > p.wreck[0] + 2 && x < p.wreck[0] + 8 && Math.abs(z - p.wreck[1]) < 5) cliff[i] -= 8 }
  assert.strictEqual(g.seaSite(p, cliff, 'barge', true), null, 'a wreck over a cliff')
}

// ---------- a false ocean ----------
const key = (x, y, z) => x + ',' + y + ',' + z
function game(defect, opt) {
  opt = opt || {}
  const w = fake.makeWorld(7), t = { w }
  w.view = 160
  const depth = opt.depth || 13
  w.hill = (x, z) => 63 - depth - fake.GROUND + Math.round(1.2 * Math.sin(x / 9) + 1.1 * Math.cos(z / 11))
  w.sea = new Map(); w.speed = 0; w.sets = 0; w.most = 0
  const floor = (x, z) => w.ground(x, z)
  // plants of the place: kelp 5 high in one column out of 7, seagrass in one out of 5, tall seagrass (two halves) in another
  const LOW = 'minecraft:tall_seagrass', TOP = LOW + '|upper'
  const wild = (x, y, z) => {
    const f = floor(x, z), n = ((x * 7 + z * 13) % 35 + 35) % 35
    if (n % 7 == 0 && y >= f && y < f + 5) return y == f + 4 ? 'minecraft:kelp' : 'minecraft:kelp_plant'
    if (n % 7 && n % 5 == 0 && y == f) return 'minecraft:seagrass'
    if (n % 7 && n % 5 == 1 && (y == f || y == f + 1)) return y == f ? LOW : TOP
    return ''
  }
  const at0 = (x, y, z) => y < floor(x, z) ? (opt.bed || 'minecraft:gravel') : y < 63 ? wild(x, y, z) || 'minecraft:water' : 'minecraft:air'
  const get = (x, y, z) => { const v = w.sea.get(key(x, y, z)); return v === undefined ? at0(x, y, z) : v }
  const isKelp = v => v == 'minecraft:kelp' || v == 'minecraft:kelp_plant'
  const set = (x, y, z, id) => {
    const was = get(x, y, z)
    if (id == at0(x, y, z)) w.sea.delete(key(x, y, z)); else w.sea.set(key(x, y, z), id)
    if (isKelp(id) || id == 'minecraft:seagrass') { const under = get(x, y - 1, z); if (under == 'minecraft:water' || under == 'minecraft:air') { set(x, y, z, 'minecraft:water'); w.lost = (w.lost || 0) + 1 } }
    const over = get(x, y + 1, z)
    if ((isKelp(over) || over == 'minecraft:seagrass') && (id == 'minecraft:water' || id == 'minecraft:air')) set(x, y + 1, z, 'minecraft:water')
    // one half gone, the other goes too
    if (was == LOW && id != LOW && over == TOP) set(x, y + 1, z, 'minecraft:water')
    if (was == TOP && id != TOP && get(x, y - 1, z) == LOW) set(x, y - 1, z, 'minecraft:water')
  }
  t.id = get; t.set = set
  const dim = { toString: () => 'dune:caladan' }
  const cmd = (s, d, c) => {
    let m = /^setblock (\S+) (\S+) (\S+) ([^\s[]+)(\[half=upper\])?/.exec(c)
    if (m) {
      w.sets++
      if (!w.loaded(+m[1], +m[3])) { w.bad.push('unloaded ' + c); return }
      const old = get(+m[1], +m[2], +m[3])
      if (/^minecraft:(water|air|kelp|kelp_plant|seagrass|tall_seagrass)$/.test(m[4]) ? /gravel|foreign/.test(old) : !/^minecraft:(water|air|kelp|kelp_plant|seagrass|tall_seagrass(\|upper)?)$/.test(old)) w.bad.push('over ' + old + ': ' + c)
      set(+m[1], +m[2], +m[3], m[4] == LOW && m[5] ? TOP : m[4]); return
    }
    m = /^fill (\S+) (\S+) (\S+) (\S+) (\S+) (\S+) (\S+) replace (\S+)$/.exec(c)
    if (m) { for (let x = +m[1]; x <= +m[4]; x++) for (let y = +m[2]; y <= +m[5]; y++) for (let z = +m[3]; z <= +m[6]; z++) if (get(x, y, z) == m[8]) set(x, y, z, m[7]); return }
    s.runCommandSilent(`execute in ${d} run ${c}`)
  }
  const tank = { air: 100, max: 900 }
  t.tank = tank
  const MORE = {
    Java: { loadClass: () => ({ getAir: () => tank.air, maxAir: () => tank.max, consumeAir: (q, it, n) => { tank.air -= n } }) },
    crsFree: () => !w.claimed, crsTowns: () => [], opsCmd: cmd, opsBlockId: (s, d, x, y, z) => get(x, y, z).split('|')[0],
    opsLoaded: (s, a) => w.loaded(a.x, a.z), opsHigh: (s, a, x, z) => { for (let y = 70; y > 0; y--) if (get(x, y - 1, z) != 'minecraft:air') return y; return 0 },
    opsFull: (s, d, x, y, z) => !!(w.full && w.full == key(x, y, z)), opsHandsOff: (p, k) => p.tell({ key: k }),
    FrontPos: function (x, y, z) { this.x = x; this.y = y; this.z = z }, attribut: (id, v) => `{id:"${id}",base:${v}d}`,
    dvGive: require('./fake_give.js'), routesPay: (p, n) => { p.paid = (p.paid || 0) + n }, addRep: (p, n, why, f) => { assert(why == 'sea' && f, 'addRep'); p.rep = (p.rep || 0) + n }
  }
  const load = again => {
    t.api = broken(defect, () => (again ? fake.restart : fake.boot)(w, FILES, GAME, MORE))
    t.g = t.api.g; t.s = t.api.s
    w.players.forEach(q => { q.server = t.s })
    const level = t.s.getLevel()
    level.getUncachedNoiseBiome = (x, y, z) => ({ getRegisteredName: () => w.land && w.land(x * 4, z * 4) ? 'dune:caladan_coast' : 'dune:caladan_ocean' })
    level.getBlock = (x, y, z) => { const v = get(x, y, z); return { id: v, x, y, z, level: { dimension: dim }, entity: /^create:/.test(v) ? { getSpeed: () => w.speed } : null } }
  }
  load(false)
  t.restart = () => load(true)
  const diver = (n, x) => Object.assign(fake.player(w, n, x, 0.5), { y: 63, level: { dimension: dim }, breath: 300, getAirSupply() { return this.breath }, setAirSupply(v) { this.breath = v }, getMaxAirSupply: () => 300, getChestArmorItem: () => ({ id: 'minecraft:air' }), isSpectator: () => false })
  t.p = diver('p0', 0.5); t.friend = diver('p1', 3.5); t.diver = diver
  t.step = n => {
    for (let i = 0; i < n; i++) {
      w.tick++
      const before = w.sets, now = w.later.filter(x => x[0] <= w.tick)
      w.later = w.later.filter(x => x[0] > w.tick)
      now.forEach(x => x[1]())
      t.api.fire('ServerEvents.tick', { server: t.s })
      w.most = Math.max(w.most, w.sets - before)
    }
  }
  t.sec = n => t.step(n * 20)
  t.run = () => t.g.seaLoad(t.s).runs[0]
  t.change = fn => { const st = t.g.seaLoad(t.s); fn(st.runs[0], st); t.g.seaSave(t.s, st) }
  t.put = (q, x, y, z) => { q.x = x; q.y = y; q.z = z }
  t.both = (x, y, z) => { t.put(t.p, x, y, z); t.put(t.friend, x + 1, y, z) }
  t.told = (q, k) => q.told.indexOf(k) >= 0
  // out, found, built: a ground and a sea may be asked for
  t.start = (ground, sea) => {
    t.g.seaSwitch(t.s, t.p, true)
    t.g.seaGo(t.s, t.p)
    assert(t.run(), 'nothing begins: ' + t.p.told)
    t.change(run => { run.ground = ground || run.ground; run.sea = sea || run.sea; run.any = true })
  }
  t.build = () => {
    for (let i = 0; i < 60 && !(t.run() && t.run().done); i++) { if (!t.run().site) t.both(t.run().target.x + 0.5, 63, t.run().target.z + 0.5 + 12); t.sec(1) }
    assert(t.run().done, 'never built')
  }
  t.deck = () => { const a = t.run().site, d = t.g.SEA_PIECES.aboard; t.both(a.x + d[0] + 0.5, 63 + d[1], a.z + d[2] + 0.5) }
  t.under = q => { const a = t.run().site; t.put(q, a.x + 0.5, a.bell + 0.2, a.z + 0.5) }
  t.readAll = q => { const c = t.g.seaGeo(t.run()).clues; Object.keys(c).forEach(k => { t.put(q, c[k].x + 0.5, c[k].y + 1, c[k].z + 0.5); q.breath = 300; t.sec(1) }) }
  const event = (name, at, extra) => {
    let cancelled = false
    const block = Object.assign({}, t.s.getLevel().getBlock(at.x, at.y, at.z))
    t.api.fire(name, Object.assign({ server: t.s, block: block, player: t.p, hand: 'MAIN_HAND', level: block.level, item: { id: 'minecraft:air' }, cancel: () => { cancelled = true } }, extra || {}))
    return cancelled
  }
  t.click = (at, q, item) => event('BlockEvents.rightClicked', at, { player: q || t.p, item: { id: item || 'minecraft:air' } })
  t.breaks = at => event('BlockEvents.broken', at)
  t.heap = mark => t.g.seaGeo(t.run()).heaps[mark]
  t.wrong = () => Array.from(t.g.SEA_MARKS).filter(m => m != t.g.seaDrawOf(t.run()).good)
  t.foes = () => fake.tagged(w, 'seafoe'); t.fishers = () => fake.tagged(w, 'seafisher')
  // the sea as it was, to the last weed
  t.gone = why => { t.sec(30); assert(!t.run(), why + ': the run stays'); assert.strictEqual(JSON.stringify([...w.sea]), '[]', why + ': the sea has changed'); assert(!t.foes().length && !t.fishers().length, why + ': men left') }
  t.sound = () => { assert.deepStrictEqual(w.bad, []); assert(w.most <= 2 * t.g.SEA.put, 'too many blocks in one tick: ' + w.most) }
  return t
}

// the whole dive, two divers, for each ground and each sea
function dive(ground, sea, defect) {
  const t = game(defect), w = t.w
  t.g.seaGo(t.s, t.p); assert(!t.run() && t.told(t.p, 'sea.no.closed'), 'open by default')
  t.start(ground, sea); assert.strictEqual(t.run().m.length, 2, 'the friend is left behind')
  t.build()
  const run = t.run(), geo = t.g.seaGeo(run), a = run.site
  assert(run.skip.every(k => t.id(...geo.list[k]) == 'minecraft:gravel'), 'skipped without reason'); assert(run.skip.length < 80); assert(t.told(t.friend, 'sea.state.' + sea) && t.told(t.p, 'sea.look'))
  geo.list.slice(0, geo.hull).filter((b, k) => run.skip.indexOf(k) < 0).forEach(b => assert.strictEqual(t.id(b[0], b[1], b[2]), b[3].split('[')[0], 'not built ' + b))
  geo.list.slice(geo.hull).forEach(b => assert(/^minecraft:(air|water|kelp|kelp_plant|seagrass|tall_seagrass(\|upper)?)$/.test(t.id(b[0], b[1], b[2])), 'the rival is there at once'))
  t.deck(); t.sec(2); assert.strictEqual(t.fishers().length, 1)
  // without a hand on the crank the bell is full of water; turned, it is pushed dry and fills
  assert.strictEqual(t.id(a.x, a.bell, a.z), 'minecraft:water'); assert.strictEqual(t.run().air, 0)
  w.speed = 32; t.sec(5); assert.strictEqual(t.id(a.x, a.bell + 1, a.z), 'minecraft:air', 'the bell stays wet'); assert.strictEqual(t.id(a.x + 1, a.bell, a.z + 1), 'minecraft:air')
  t.sec(65); assert.strictEqual(t.run().air, t.g.SEA.air)
  w.speed = 0; t.under(t.p); t.under(t.friend); t.sec(10)
  assert.strictEqual(t.run().air, t.g.SEA.air - 10 * (sea == 'cold' ? 3 : 2), 'two breathe')
  // the clues, one diver each side
  t.readAll(t.friend); assert.strictEqual(t.run().read.length, sea == 'murky' ? 2 : 3)
  if (sea == 'murky') assert(t.told(t.friend, 'sea.clue.murky'))
  const draw = t.g.seaDrawOf(run), good = t.heap(draw.good)
  t.under(t.p); let air = t.run().air
  assert(t.click(t.heap(t.wrong()[0]))); assert(t.told(t.p, 'sea.dig.wrong') && !t.run().open && t.run().air < air, 'a mistake costs nothing'); assert(t.p.breath > 0 && t.p.alive)
  w.speed = 64; t.sec(40); w.speed = 0
  assert(t.click(good, t.friend)); assert(t.run().open && t.told(t.p, 'sea.dig.open.' + ground), 'the right heap does not open')
  w.speed = 64; t.sec(20); air = t.run().air; t.g.seaLiftNow(t.s, t.p, 'cargo'); assert(t.run().air < air, 'the cargo: ' + air + ' ' + t.p.told.slice(-3))
  w.speed = 64; t.sec(40); t.g.seaLiftNow(t.s, t.friend, 'relic'); assert.strictEqual(t.run().lifts.length, 2, String(t.p.told.slice(-3)))
  t.g.seaCallUp(t.s, t.p); assert(t.told(t.p, 'sea.no.deck') && t.run().stage == 'dive', 'hauled up from below')
  t.deck(); t.g.seaCallUp(t.s, t.p)
  if (t.run().stage == 'rival') t.g.seaRivalTurn(t.s, t.p, 'trick')
  assert.strictEqual(t.run().stage, 'ended'); assert(t.p.paid > 0 && t.p.paid == t.friend.paid, 'unequal shares'); assert(t.p.rep <= t.g.SEA.repDay)
  assert.strictEqual(t.p.items['minecraft:' + t.g.SEA_RELICS[ground] + '_pottery_sherd'], 1)
  t.sec(3); assert(t.run() && !t.run().gone, 'taken away under their feet')
  t.both(a.x + 70, 63, a.z); t.gone(ground + ' ' + sea); t.sound()
  assert(!w.lost, 'plants put back without a foot')
}

// the rival: pay, trick, fight, too late
function rival(defect) {
  const at = (how, read) => {
    const t = game(defect); t.start('kelp', 'calm'); t.build(); t.deck(); t.w.speed = 32; t.sec(60)
    if (read) { t.readAll(t.p); t.deck() }
    t.change(r => { r.open = true; r.lifts = ['cargo', 'proof'] })
    t.g.seaSkip(t.s, t.p); assert.strictEqual(t.run().stage, 'rival'); t.sec(3)
    const geo = t.g.seaGeo(t.run()); geo.list.slice(geo.hull).forEach(b => assert.strictEqual(t.id(b[0], b[1], b[2]), b[3].split('[')[0], 'no skiff'))
    if (how != 'trick') t.g.seaRivalTurn(t.s, t.p, how)
    return t
  }
  const whole = pure(defect).seaShare(['cargo', 'proof'], 2, false)
  let t = at('pay'); assert(t.p.paid < whole && t.p.paid > whole / 2 && t.friend.paid == t.p.paid); t.both(t.run().site.x + 70, 63, t.run().site.z); t.gone('paid'); t.sound()
  // the trick needs the clues
  t = at('trick', true); t.g.seaRivalTurn(t.s, t.p, 'trick'); assert.strictEqual(t.p.paid, whole); assert(!t.foes().length)
  t = at('trick'); t.g.seaRivalTurn(t.s, t.p, 'trick'); t.sec(2); assert(!t.p.paid && t.told(t.p, 'sea.rival.seen')); assert.strictEqual(t.foes().length, 3)
  // on deck, never in the water
  assert(t.foes().every(en => en.type == 'minecolonies:camppirate' && /"insertion":"dune:/.test(en.summoned) && en.y >= 63), 'who are they')
  const one = t.foes()[0]; one.y = 55; t.sec(1); assert(one.y >= 63, 'a fight below'); one.x += 40; t.sec(1); assert(Math.abs(one.x - t.run().site.x) < 12)
  fake.kill(t.w, t.api, t.foes()[0]); t.sec(2); assert.strictEqual(t.foes().length, 2, 'the dead come back')
  t.restart(); t.sec(2); assert.strictEqual(t.foes().length, 2, 'men doubled by a restart'); assert.strictEqual(t.fishers().length, 1, 'two fishermen')
  t.foes().slice().forEach(en => fake.kill(t.w, t.api, en)); t.sec(2); assert.strictEqual(t.p.paid, whole); t.both(t.run().site.x + 70, 63, t.run().site.z); t.gone('beaten')
  t = at('fight'); t.sec(t.g.SEA.fight + 3); assert(t.told(t.p, 'sea.rival.robbed') && t.p.paid > 0 && t.p.paid < whole, 'nothing is lost'); assert(!t.foes().length)
  t.both(t.run().site.x + 70, 63, t.run().site.z); t.gone('robbed'); t.sound()
}

// out of breath, death, disconnection, restart in the middle of everything
function trouble(defect) {
  const t = game(defect); t.start('scree', 'calm')
  t.both(t.run().target.x + 0.5, 63, t.run().target.z + 12.5)
  for (let i = 0; i < 900 && !(t.run().built > 60); i++) t.step(1)
  assert(!t.run().done, 'built in one go'); t.restart(); t.build(); const a = t.run().site
  t.w.speed = 32; t.deck(); t.sec(40); t.w.speed = 0
  // the breath: hauled up, whole, for some air of the bell
  t.put(t.p, a.x + 0.5, a.base + 1, a.z + 9.5); t.p.breath = 0; let air = t.run().air; t.step(10)
  assert(t.p.y >= 63 && t.p.breath == 300, 'a diver drowns'); assert.strictEqual(t.run().air, Math.max(0, air - t.g.SEA.line)); assert(t.told(t.p, 'sea.hauled'))
  // and the message never says more air than the bell gave
  const haul = (air, stage) => { const r = t.run(); r.air = air; if (stage) r.stage = stage; t.p.told.length = 0; t.put(t.p, a.x + 0.5, a.base + 1, a.z + 9.5); t.p.breath = 0; assert(t.g.seaHaul(t.s, r)) }
  haul(0); assert(t.told(t.p, 'f30.hauled_empty') && !t.told(t.p, 'sea.hauled'), 'an empty bell loses nothing')
  haul(200, 'lifted'); assert(t.told(t.p, 'f30.hauled') && !t.told(t.p, 'sea.hauled'), 'no dive, nothing lost')
  // a tank is filled under the bell
  t.w.speed = 64; t.sec(40); t.under(t.friend); t.friend.getChestArmorItem = () => ({ id: 'create:netherite_backtank' }); const held = t.tank.air; t.sec(3)
  assert(t.tank.air > held && t.tank.air <= held + 3 * t.g.SEA.tank, 'the tank is not filled'); t.deck()
  // the bell runs out: it floods, and comes back dry
  t.w.speed = 0; t.change(r => { r.air = 2 }); t.under(t.p); t.sec(4); assert.strictEqual(t.id(a.x, a.bell, a.z), 'minecraft:water', 'air for nothing')
  t.deck(); t.w.speed = 32; t.sec(20); assert.strictEqual(t.id(a.x, a.bell, a.z), 'minecraft:air')
  // the shaft broken by two hands is put back
  t.set(a.x, 60, a.z, 'minecraft:water'); t.sec(11); assert.strictEqual(t.id(a.x, 60, a.z), 'create:shaft', 'the shaft stays broken')
  t.restart(); t.sec(3); assert(t.run().done && t.run().air > 0, 'lost by a restart'); assert.strictEqual(t.fishers().length, 1)
  // one is dead, one is gone: the dive waits, and the pay too
  t.friend.alive = false; t.sec(3); assert(t.run()); t.friend.alive = true
  t.change(r => { r.open = true; r.lifts = ['cargo'] })
  t.w.players = t.w.players.filter(q => q !== t.friend); t.change(r => { r.stage = 'rival'; r.time = 100 })
  t.g.seaRivalTurn(t.s, t.p, 'pay'); assert(t.p.paid > 0 && !t.friend.paid)
  t.restart(); t.w.players.push(t.friend); t.friend.server = t.s; t.sec(2); assert.strictEqual(t.friend.paid, t.p.paid, 'the absent one loses his part'); t.sec(3); assert.strictEqual(t.friend.paid, t.p.paid, 'paid twice')
  // stopped while it is being taken back, and gone far: the rest goes when somebody comes near
  t.both(a.x + 70, 63, a.z); for (let i = 0; i < 60 && !t.run().gone; i++) t.step(1)
  t.step(1); assert(t.run().gone); t.both(a.x + 5000, 63, a.z); t.sec(5); t.restart(); t.sec(5); assert(t.run(), 'forgotten far away')
  t.both(a.x + 70, 63, a.z); t.gone('restart'); t.sound()
}

// what may not be touched, what may
function hands(defect) {
  const t = game(defect); t.start('barge', 'calm'); t.build(); t.deck(); t.w.speed = 32; t.sec(10)
  const a = t.run().site, geo = t.g.seaGeo(t.run()), deck = geo.list[0], crank = geo.list.find(b => /hand_crank/.test(b[3])), pos = b => ({ x: b[0], y: b[1], z: b[2] })
  assert(t.breaks(pos(deck)) && t.breaks(pos(geo.list[geo.hull - 1])), 'the site can be broken'); assert(!t.breaks({ x: a.x + 60, y: 40, z: a.z }))
  assert(!t.click(pos(crank)), 'the crank does not turn'); assert(t.click(pos(crank), t.p, 'create:wrench'), 'the wrench takes the crank away')
  assert(!t.click(pos(deck), t.p, 'create:water_wheel'), 'no machine on the deck'); assert(t.click(pos(deck), t.p, 'minecraft:dirt'))
  const chest = geo.list.find(b => /barrel/.test(b[3])); if (chest) assert(t.click(pos(chest)), 'a barrel can be opened')
  let stop = false; const e = { x: a.x, y: 60, z: a.z, level: { dimension: { toString: () => 'dune:caladan' }, getServer: () => t.s }, cancel: () => { stop = true } }
  t.api.fire('LevelEvents.beforeExplosion', e); assert(stop, 'a bomb opens the bell')
  // a machine set by a player, a block put in the bell: they stay, nothing else
  t.set(a.x + 3, 66, a.z, 'foreign:machine')
  t.g.seaReset(t.s, t.p); t.sec(30); assert(!t.run()); same([...t.w.sea], [[key(a.x + 3, 66, a.z), 'foreign:machine']], 'reset')
  t.sound()
}

// where it may be: never over what somebody built, claimed, or on a bed somebody laid
function ground(defect) {
  let t = game(defect, { bed: 'minecraft:cobblestone' }); t.start('barge', 'calm'); t.both(t.run().target.x, 63, t.run().target.z + 12); t.sec(12); assert(!t.run() || !t.run().site, 'on a floor somebody laid')
  t = game(defect); t.start('barge', 'calm'); t.w.claimed = true; t.both(t.run().target.x, 63, t.run().target.z + 12); t.sec(12); assert(!t.run() || !t.run().site, 'on claimed ground')
  // a raft of somebody, anywhere over the site
  t = game(defect); t.start('barge', 'calm'); let g0 = t.run().target
  for (let x = -200; x < 200; x += 3) for (let z = -200; z < 200; z += 3) t.set(g0.x + x, 63, g0.z + z, 'foreign:planks')
  t.both(g0.x, 63, g0.z + 12); t.sec(12); assert(!t.run() || !t.run().site, 'under a raft')
  // too deep, too shallow: moved, then given up, with nothing built
  t = game(defect, { depth: 34 }); t.start('kelp', 'calm'); t.change(r => { r.any = false })
  for (let i = 0; i < 80 && t.run(); i++) { t.both(t.run().target.x, 63, t.run().target.z + 12); t.sec(1) }
  assert(!t.run() && t.told(t.p, 'sea.nothing') && t.told(t.p, 'sea.moved')); assert.strictEqual(t.w.sea.size, 0)
  // no sea around
  t = game(defect); t.w.land = () => true; t.g.seaSwitch(t.s, t.p, true); t.g.seaGo(t.s, t.p); assert(!t.run() && t.told(t.p, 'sea.no.far'))
  // the rule of depth on the ground asked for
  t = game(defect, { depth: 20 }); t.start('battery', 'calm'); t.change(r => { r.any = false }); t.both(t.run().target.x, 63, t.run().target.z + 12); t.sec(6); assert(!t.run().site, 'any depth will do')
}

// ways to end: leaving, nobody there, the long dive, the tide; and the commands for operators
function ends(defect) {
  let t = game(defect); t.start('cutter', 'murky'); t.build(); t.g.seaLeave(t.s, t.p); assert(t.run() && !t.run().gone); t.g.seaLeave(t.s, t.friend); t.gone('left')
  t = game(defect); t.start('barge', 'calm'); t.build(); let a = t.run().site; t.both(a.x + 120, 63, a.z); t.sec(t.g.SEA.away - 5); assert(t.run(), 'given up too soon'); t.sec(10); t.gone('nobody'); t.sound()
  t = game(defect); t.start('barge', 'calm'); t.build(); t.deck(); t.w.speed = 64; t.sec(50); t.click(t.heap(t.g.seaDrawOf(t.run()).good)); assert(t.run().open)
  t.sec(t.g.SEA.tide + 2); assert(t.run().shut && t.told(t.p, 'sea.shut')); t.g.seaLiftNow(t.s, t.p, 'cargo'); assert(t.told(t.p, 'sea.no.lift.closed')); t.g.seaCallUp(t.s, t.p); assert(t.run().stage == 'ended' && !t.p.paid)
  t.sec(t.g.SEA.after + 2); t.gone('after')
  for (const ground of t.g.SEA_GROUNDS) {
    t = game(defect); t.g.seaTest(t.s, t.p, ground, 'current'); t.sec(12); assert(t.run().done, 'the test is not built'); assert(t.run().ground == ground && t.run().sea == 'current')
    t.deck(); t.g.seaSkip(t.s, t.p); assert(t.run().open); t.g.seaSkip(t.s, t.p); assert.strictEqual(t.run().stage, 'rival'); t.g.seaSkip(t.s, t.p); assert(t.run().stage == 'ended' && !t.p.paid, 'a test is paid')
    t.g.seaReset(t.s, t.p); t.gone('test'); t.sound()
  }
  // sites that wait far away do not close the sea to others
  t = game(defect); t.start('barge', 'calm'); t.change((r, st) => { for (let i = 0; i < 3; i++) st.runs.push(Object.assign(JSON.parse(JSON.stringify(r)), { num: 50 + i, gone: true, m: [], site: { x: 9000 + i, z: 9000, base: 50, bell: 52, ys: Array(1000).fill(50) }, built: 5, cur: 4, left: 4 })) })
  const c = t.diver('p2', 900); c.server = t.s; t.g.seaGo(t.s, c); assert(t.g.seaLoad(t.s).runs.some(r => r.m.indexOf('id-p2') >= 0), 'the sea is closed by what is far away')
}

const TESTS = { rules, places, dive: d => dive('barge', 'cold', d), rival, trouble, hands, ground, ends }
if (process.argv[2]) { TESTS[process.argv[2]](); console.log(process.argv[2] + ': ok'); process.exit(0) }
rules(); places()
const all = pure()
all.SEA_GROUNDS.forEach((g, i) => all.SEA_STATES.forEach((s, j) => { if (i == j || i == 4 || j == 1) dive(g, s) }))
rival(); trouble(); hands(); ground(); ends()

// each defect put back must be seen
const missed = []
;[['the current changes nothing', E, "return clue == 'debris' && draw.sea == 'current' ? 1 - side : side", 'return side', rules],
  ['a shaft turned backwards gives nothing', E, 'Math.abs(Number(speed) || 0)', 'Math.max(0, Number(speed) || 0)', rules],
  ['the bell blinks', E, 'dry ? air > 0 : air >= SEA.open', 'air > 0', rules],
  ['paid at each dive', E, 'if (book.rest > now && book.rest - now <= SEA.rest) return none', '', rules],
  ['the wreck floats over a hollow', E, "for (let y = floor(wx + c[0], wz + c[2]); y < site.base; y++) put(", 'for (let y = 0; y < 0; y++) put(', places],
  ['a wreck over a cliff', E, 'high - low > SEA.slope || ', '', places],
  ['the depth is not looked at', E, 'depth < band[0] || depth > band[1]', 'false', places],
  ['built over what is there', G, 'if (!seaFree(id, b[1])) { run.skip.push(k); return }', '', hands],
  ['on a floor somebody laid', G, 'SEA_BED.test(opsBlockId(', '!!(opsBlockId(', ground],
  ['on claimed ground', G, 'if (!crsFree(s, SEA_DIM, x, z, towns)) return null', '', ground],
  ['under a raft', G, 'let clear = (x, z) => opsHigh(', 'let clear = (x, z) => true || opsHigh(', ground],
  ['a dry hole left in the sea', G, 'if (run.dry && !seaFill(s, run, false)) return false', '', TESTS.dive],
  ['holes of air left', G, "b[1] < SEA.level ? 'minecraft:water' : 'minecraft:air'", "'minecraft:air'", TESTS.dive],
  ['weeds not put back', G, "if (id != 'minecraft:water') seaPlant(s, run, b[0], b[1], b[2], id)", '', TESTS.dive],
  ['tall weeds come back short', G, "if (w[3] == 't' && ", "if (false && ", TESTS.dive],
  ['the bell is never dry', G, 'if (dry != run.dry || run.time % 10 == 0) seaFill(s, run, dry)', '', TESTS.dive],
  ['built in one tick', G, 'n < SEA.put && run.built < to', 'run.built < to', TESTS.dive],
  ['divers drown', G, 'if (s.tickCount % 10 == 0 && seaHaul(s, run)) changed = true', '', trouble],
  ['the absent one is not paid', G, 'else (st.owed[id] || (st.owed[id] = [])).push(pay)', '', trouble],
  ['far blocks are forgotten', G, 'if (!seaTake(s, list[run.cur])) run.left = run.cur', 'seaTake(s, list[run.cur])', trouble],
  ['the shaft stays broken', G, 'if (second && run.done && !run.gone && s.tickCount % 200 == 0) seaMend(s, run)', '', trouble],
  ['the tank is not filled', G, 'if (given > 0) SeaTank.consumeAir(q, worn, -given)', '', trouble],
  ['men doubled by a restart', G, 'else e.cancel()\n}))', '}))', rival],
  ['a fight under water', G, 'en.y < SEA.level - 0.6 || ', '', rival],
  ['tricked without the clues', G, "how == 'trick' && seaKnows(seaDrawOf(run), run.read)", "how == 'trick'", rival],
  ['the rival never robs', G, 'run.lifts = seaRobbed(run.lifts)', '', rival],
  ['nothing is protected', G, 'if (e.server && seaOwn(', 'if (false && seaOwn(', hands],
  ['the wrench takes the crank', G, "if (String(b.id) == 'create:hand_crank' && !tool) return", "if (String(b.id) == 'create:hand_crank') return", hands],
  ['a test is paid', G, 'if (run.test) {', 'if (false) {', ends],
  ['open from the start', G, "if (!st.open) { seaNo(p, 'closed'); return }", '', TESTS.dive],
  ['closed by what is far away', G, 'st.runs.filter(run => !run.gone).length >= SEA.runs', 'st.runs.length >= SEA.runs', ends]
].forEach(([name, file, from, to, run]) => {
  let seen = ''
  // only an assertion of ours counts: a script that no longer loads proves nothing
  try { run([file, from, to]) } catch (e) { seen = (e.code == 'ERR_ASSERTION' ? '' : 'BROKEN ') + String(e.message).slice(0, 110) }
  if (!seen || /^BROKEN|defect not found/.test(seen)) missed.push(name + ' ' + seen)
  if (process.env.SEA_SHOW) console.log(name, '->', seen)
})
assert.deepStrictEqual(missed, [], 'defects not caught')
console.log('the sea of Caladan: ok')
