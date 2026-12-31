// The lost sietches: node tools/test_lostsietch.js. The draw and the deduction, the assembled place walked, then the
// game on a false server. It sees nothing of Minecraft: whether a trace reads at a glance is only known in game.
const assert = require('assert'), vm = require('vm'), cp = require('child_process'), path = require('path'), fs = require('fs')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts')
const PURE = ['dune_lostsietch_engine.js', 'dune_lostsietch_pieces.js']
const NAMES = ['LSI', 'LSI_ROOMS', 'LSI_PIECES', 'lsiDraw', 'lsiLeft', 'lsiRuled', 'lsiPlace', 'lsiAnswer', 'lsiPay', 'lsiBook', 'lsiFoeCount', 'lsiFloor', 'lsiFront', 'lsiWorld']
// what a walker goes through
const THIN = /(^air$|candle|carpet|potted_|flower_pot|cobweb|dead_bush|fern)/

// defect: [file, what is written, what replaces it]
function pure(defect) {
  const ctx = vm.createContext({})
  const code = PURE.map(f => {
    let text = fs.readFileSync(path.join(DIR, f), 'utf8')
    if (defect && defect[0] == f) { assert(text.indexOf(defect[1]) >= 0, 'defect not found: ' + defect[1]); text = text.replace(defect[1], () => defect[2]) }
    return text
  }).join('\n')
  vm.runInContext(code + '\n;globalThis.out = {' + NAMES.join(',') + '}', ctx)
  return ctx.out
}
const same = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m)

// ---------- the draw and the reading ----------
function deduction(g, seeds) {
  const fates = Array.from(g.LSI.fates), tally = {}, seen = {}
  for (let seed = 1; seed <= seeds; seed++) {
    const d = g.lsiDraw(seed)
    same(g.lsiDraw(seed), d, 'the same seed gives another place')
    assert.strictEqual(new Set(Array.from(d.rooms)).size, 4, seed + ': a room twice')
    Array.from(d.rooms).forEach(r => { assert(g.LSI_PIECES.rooms[r], 'no piece ' + r); seen[r] = true })
    const read = [0, 1, 2, 3]
    // exactly one fate agrees with every trace, and it is the one of the draw
    same(g.lsiLeft(g.lsiRuled(d, read)), [d.fate], seed + ': not one answer')
    // one room gives nothing away; any three are enough
    read.forEach(i => assert.strictEqual(g.lsiLeft(g.lsiRuled(d, [i])).length, 2, seed + ': one trace answers'))
    read.forEach(i => same(g.lsiLeft(g.lsiRuled(d, read.filter(j => j != i))), [d.fate], seed + ': a room missed leaves it open'))
    tally[d.fate] = (tally[d.fate] || 0) + 1
    fates.forEach(f => assert.strictEqual(g.lsiDraw(seed, f).fate, f, 'the fate asked for'))
  }
  fates.forEach(f => assert(tally[f] > seeds / 5, f + ' is seldom drawn: ' + tally[f]))
  assert.strictEqual(Object.keys(seen).length, 10, 'a room is never drawn')
}

// ---------- the place walked ----------
// the columns a walker reaches from the door, the exit shut or open
function reach(place, open) {
  const at = {}
  Array.from(place.blocks).forEach(b => { at[b[0] + ',' + b[1] + ',' + b[2]] = b[3] })
  if (open) Array.from(place.exit).forEach(p => delete at[p.join(',')])
  const solid = (x, y, z) => { const id = at[x + ',' + y + ',' + z]; return !!id && !THIN.test(id) }
  const start = [place.entrance[0], place.entrance[2]], seen = { [start.join(',')]: true }, todo = [start]
  while (todo.length) {
    const [x, z] = todo.pop()
    ;[[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dz]) => {
      const a = x + dx, b = z + dz
      if (a < 0 || a > 16 || b < 0 || b > 24 || seen[a + ',' + b] || solid(a, 1, b) || solid(a, 2, b)) return
      seen[a + ',' + b] = true; todo.push([a, b])
    })
  }
  return { seen, at }
}
function walked(g, seeds) {
  for (let seed = 1; seed <= seeds; seed++) {
    const d = g.lsiDraw(seed), place = g.lsiPlace(d, g.LSI_PIECES), shut = reach(place, false), m = seed + ' ' + d.fate + ' ' + Array.from(d.rooms)
    assert(!solidAt(shut, place.entrance), m + ': the door is filled')
    Array.from(place.clues).forEach((c, i) => {
      assert(shut.seen[c[0] + ',' + c[2]], m + ': clue ' + i + ' cannot be reached')
      assert(/minecraft:candle\[candles=1,lit=true/.test(shut.at[c.join(',')] || ''), m + ': no candle at clue ' + i)
    })
    assert(shut.seen[Math.floor(place.council[0]) + ',' + Math.floor(place.council[2])], m + ': the council cannot be reached')
    Array.from(place.foes).forEach(f => assert(shut.seen[f[0] + ',' + f[2]], m + ': a smuggler in a block'))
    assert(!Object.keys(shut.seen).some(k => +k.split(',')[0] >= 16), m + ': the way out is open before the answer')
    const open = reach(place, true)
    assert(open.seen['16,20'], m + ': the way out stays shut')
    // the two clefts in the rock
    for (let k = 1; k <= 3; k++) [[4, -k], [16 + k, 20]].forEach(([x, z]) =>
      assert(shut.at[x + ',0,' + z] && !solidAt(shut, [x, 1, z]), m + ': a cleft is choked at ' + [x, z]))
    Array.from(place.seal).forEach(p => assert(shut.at[p.join(',')], m + ': nothing to unseal'))
    // supports first: nothing thin comes before something solid
    const needs = b => THIN.test(b[3]) || /azalea/.test(b[3]), first = Array.from(place.blocks).findIndex(needs)
    assert(Array.from(place.blocks).slice(first).every(needs), m + ': a candle before its floor')
    Array.from(place.blocks).forEach(b => assert(b[0] >= -3 && b[0] < 20 && b[2] >= -3 && b[2] < 28 && b[1] >= 0 && b[1] <= 8, m + ': out of the site'))
  }
}
const solidAt = (r, p) => [1, 2].some(y => { const id = r.at[p[0] + ',' + y + ',' + p[2]]; return !!id && !THIN.test(id) })

// ---------- the pieces one by one ----------
function pieces(g) {
  const all = g.LSI_PIECES
  same(Object.keys(all.rooms), g.LSI_ROOMS)
  Object.keys(all.rooms).forEach(name => {
    const r = all.rooms[name], looks = new Set()
    Array.from(g.LSI.fates).forEach(f => {
      const blocks = Array.from(r.base).concat(Array.from(r.trace[f])), spots = {}
      blocks.forEach(b => {
        const k = b[0] + ',' + b[1] + ',' + b[2]
        assert(!spots[k], `${name}/${f}: two blocks at ${k}`); spots[k] = b[3]
        assert(b[0] >= 0 && b[0] < 7 && b[2] >= 0 && b[2] < 7 && b[1] >= 1 && b[1] <= 4, `${name}/${f}: outside its cell ${k}`)
        // the two middle lines stay free to walk, the lamp above apart
        if ((b[0] == 3 || b[2] == 3) && b[1] < 3) assert(THIN.test(b[3]), `${name}/${f}: ${b[3]} across a way at ${k}`)
      })
      Array.from(r.trace[f]).forEach(b => assert(b[0] <= 2 && b[2] <= 2, `${name}/${f}: a trace outside its corner`))
      assert.strictEqual(blocks.filter(b => b[3].indexOf('minecraft:candle[candles=1') == 0).length, 1, `${name}/${f}: one candle to read by`)
      looks.add(JSON.stringify(Array.from(r.trace[f]).map(b => b.join(' ')).sort()))
    })
    assert.strictEqual(looks.size, 3, name + ': two traces look alike')
  })
}

// ---------- the answer, the pay, the ground ----------
function rules(g) {
  const d = g.lsiDraw(5, 'raid')
  let st = { tries: 0 }
  assert.strictEqual(g.lsiAnswer(st, d, 'nonsense'), 'done'); assert.strictEqual(st.tries, 0)
  assert.strictEqual(g.lsiAnswer(st, d, 'raid'), 'right'); assert.strictEqual(g.lsiAnswer(st, d, 'raid'), 'done', 'paid twice')
  st = { tries: 0 }
  assert.strictEqual(g.lsiAnswer(st, d, 'dry'), 'wrong'); assert.strictEqual(g.lsiAnswer(st, d, 'raid'), 'right')
  st = { tries: 0 }
  assert.strictEqual(g.lsiAnswer(st, d, 'dry'), 'wrong'); assert.strictEqual(g.lsiAnswer(st, d, 'smugglers'), 'lost')
  assert.strictEqual(g.lsiAnswer(st, d, 'raid'), 'done', 'a third try')

  const book = g.lsiBook()
  same(g.lsiPay(book, d, 0, 100), { solari: 60, water: 6 })
  same(g.lsiPay(book, d, 0, 200), { solari: 0, water: 0 }, 'no rest')
  same(g.lsiPay(book, d, 0, 100 + 24000), { solari: 20, water: 6 }, 'the same fate again')
  same(g.lsiPay(book, g.lsiDraw(5, 'dry'), 1, 100 + 48000), { solari: 30, water: 0 }, 'after a wrong answer')
  let t = 100 + 72000, paid = 3
  while (g.lsiPay(book, d, 0, t).solari) { paid++; t += 24000; assert(paid < 100, 'paid without end') }
  assert.strictEqual(paid, 9)

  same([1, 2, 4, 8, 20].map(n => g.lsiFoeCount(n)), [3, 5, 9, 16, 16])
  assert.strictEqual(g.lsiFloor([64, 64, 65, 75]), 75); assert.strictEqual(g.lsiFloor([64, 76]), null, 'a cliff built on')

  // the steps: nearest column first. Flat at the floor: one step; lower ground: as many as it takes; a wall or a pit: no
  const even = (y, n) => Array(n || 20).fill(y)
  assert.strictEqual(g.lsiFront(even(66), 66), 1, 'the ground at the floor')
  assert.strictEqual(g.lsiFront(even(64), 66), 3)
  assert.strictEqual(g.lsiFront(even(56), 66), 11, 'the whole height a site may have')
  assert.strictEqual(g.lsiFront(even(40), 66), null, 'no ground within reach')
  assert.strictEqual(g.lsiFront([70].concat(even(64, 19)), 66), null, 'a wall before the door')
  assert.strictEqual(g.lsiFront([64, 64, 64, 65, 55].concat(even(55, 15)), 66), null, 'a pit at the foot of the steps')

  // on uneven ground: the footing closes the gap, the steps come down to the ground in front
  const place = g.lsiPlace(d, g.LSI_PIECES), ys = [], front = [even(58), even(58), even(60)]
  for (let z = -3; z < 28; z++) for (let x = -3; x < 20; x++) ys.push(x < 8 ? 66 : 58)
  const world = Array.from(g.lsiWorld(place, { x0: 100, z0: 200, base: 66, ys, front })), at = {}
  world.forEach(b => { const k = b[0] + ',' + b[1] + ',' + b[2]; assert(!at[k], 'two blocks at ' + k); at[k] = b[3] })
  Array.from(place.blocks).filter(b => b[1] == 0).forEach(b => {
    for (let y = ys[(b[2] + 3) * 23 + b[0] + 3]; y <= 66; y++) assert(at[(100 + b[0]) + ',' + y + ',' + (200 + b[2])], 'a hole under the floor at ' + [b[0], y, b[2]])
  })
  // from the ground in front to the floor, one step a block, three wide
  for (let i = 0; i < 3; i++) {
    let stand = 66 + 1
    for (let k = 0; k < 9; k++) {
      let y = 70
      while (y > front[i][k] && !at[(103 + i) + ',' + (y - 1) + ',' + (196 - k)]) y--
      assert(i == 1 || y <= stand, 'the side rises')
      assert(stand - y <= 1, 'a step too high at ' + k + ': ' + stand + ' to ' + y)
      for (let h = front[i][k]; h < y; h++) assert(at[(103 + i) + ',' + h + ',' + (196 - k)], 'a step in the air at ' + k)
      stand = y
    }
    assert(stand - front[i][9] <= 1 || i == 2, 'the steps end above the ground')
  }
  // flat ground: one step up to the floor, three wide, and nothing under
  const flat = Array.from(g.lsiWorld(place, { x0: 0, z0: 0, base: 64, ys: ys.map(() => 64), front: [even(64), even(64), even(64)] }))
  assert.strictEqual(flat.length, place.blocks.length + 3, 'flat ground takes more than one row of stairs')
}

cp.execFileSync('python', [path.join(__dirname, 'place_lostsietch.py'), '--check'], { stdio: 'pipe' })
const g = pure()
pieces(g)
rules(g)
deduction(g, 3000)
walked(g, 3000)
{
  // the page of the guide says these numbers, in every language (tools/lostsietch_guide.py)
  const books = path.join(__dirname, '../server/kubejs/assets/dune/patchouli_books/guide'), L = g.LSI
  const team = Number(fs.readFileSync(path.join(DIR, 'dune_lostsietch.js'), 'utf8').match(/lsiRunOf\(st, q\)\)\)\.slice\(0, (\d+)\)/)[1])
  let tries = 1
  for (const st = {}; g.lsiAnswer(st, { fate: 'dry' }, 'raid') == 'wrong';) tries++
  const nums = [team, L.drawn, tries, L.pay, L.again].sort((x, y) => x - y).join(), langs = fs.readdirSync(books).filter(l => /^[a-z]{2}_[a-z]{2}$/.test(l))
  assert.strictEqual(langs.length, 11)
  langs.forEach(l => {
    const page = JSON.parse(fs.readFileSync(path.join(books, l, 'entries/fremen.json'), 'utf8')).pages.find(p => p.anchor == 'lostsietch')
    assert.strictEqual(page.text.match(/\$\(l\)\d+/g).map(x => +x.slice(4)).sort((x, y) => x - y).join(), nums, l)
  })
}

// ---------- the tests catch what they are for ----------
const E = 'dune_lostsietch_engine.js', P = 'dune_lostsietch_pieces.js'
;[['a fate ruled out once only', [E, '[wrong[0], wrong[0], wrong[1], wrong[1]]', '[wrong[0], wrong[0], wrong[0], wrong[1]]'], x => deduction(x, 200)],
  ['a third try', [E, 'if (st.tries < 2)', 'if (st.tries < 3)'], rules],
  ['paid without rest', [E, 'time - book.at < LSI.rest', 'false'], rules],
  ['steps off by one', [E, 'let y = site.base - k,', 'let y = site.base - k - 1,'], rules],
  ['a pit at the foot of the steps', [E, 'if (Math.abs(front[j] - w) > 1) return null;', ''], rules],
  ['a way out already open', [E, 'exit: pieces.exit,', 'exit: [[9, 9, 9]],'], x => walked(x, 20)]
].forEach(([name, defect, run]) => {
  assert.throws(() => run(pure(defect)), undefined, 'not caught: ' + name)
})
// ---------- the game, on a false server ----------
const fake = require('./fake_game')
const FILES = ['dune_lostsietch_pieces.js', 'dune_lostsietch_engine.js', 'dune_lostsietch.js']
const GNAMES = ['LSI', 'LSI_PIECES', 'lsiFront', 'lsiLoad', 'lsiSave', 'lsiGeo', 'lsiPoint', 'lsiGo', 'lsiCard', 'lsiSwitch', 'lsiSayFate', 'lsiLeave', 'lsiReset', 'lsiTest', 'lsiFoeCount']

// the scripts as boot reads them, with the defect put back
function broken(defect, f) {
  if (!defect) return f()
  const real = fs.readFileSync
  fs.readFileSync = function (file) {
    let out = real.apply(fs, arguments)
    if (path.basename(String(file)) != defect[0]) return out
    out = String(out)
    assert(out.indexOf(defect[1]) >= 0, 'defect not found: ' + defect[1])
    return out.replace(defect[1], () => defect[2])
  }
  try { return f() } finally { fs.readFileSync = real }
}
function game(defect) {
  const w = fake.makeWorld(7)
  w.soil = () => 'minecraft:sand'
  w.view = 200
  const MORE = {
    CRS_AIR: ['minecraft:air', 'minecraft:cave_air'], crsFree: () => !w.claimed, crsTowns: () => [],
    opsCmd: (s, dim, c) => s.runCommandSilent(`execute in ${dim} run ${c}`), opsBlockId: (s, dim, x, y, z) => String(s.getLevel(dim).getBlock(x, y, z).id),
    opsLoaded: (s, at) => s.getLevel(at.dim).isLoaded({ x: at.x, z: at.z }), opsHigh: (s, at, x, z) => Number(s.getLevel(at.dim).getHeight(0, x, z)),
    opsFull: () => false, opsHandsOff: (p, key) => p.tell({ key: key }), opsAround: (s, dim, x, z) => ({ dim: dim, x: x + 200, z: z }),
    FrontPos: function (x, y, z) { this.x = x; this.y = y; this.z = z }, attribut: (id, v) => `{id:"${id}",base:${v}d}`,
    routesPay: (p, n) => { p.paid = (p.paid || 0) + n }
  }
  const t = { w }
  const load = again => {
    t.api = broken(defect, () => (again ? fake.restart : fake.boot)(w, FILES, GNAMES, MORE))
    t.g = t.api.g; t.s = t.api.s
    w.players.forEach(q => { q.server = t.s })
  }
  load(false)
  t.restart = () => load(true)
  t.p = fake.player(w, 'p0', 0.5, 0.5); t.friend = fake.player(w, 'p1', 3.5, 0.5)
  t.step = n => {
    for (let i = 0; i < n; i++) {
      w.tick++
      const now = w.later.filter(x => x[0] <= w.tick)
      w.later = w.later.filter(x => x[0] > w.tick)
      now.forEach(x => x[1]())
      t.api.fire('ServerEvents.tick', { server: t.s })
    }
  }
  t.sec = n => t.step(n * 20)
  t.run = () => t.g.lsiLoad(t.s).runs[0]
  t.draw = () => t.g.lsiGeo(t.run()).draw
  t.told = (q, k) => q.told.indexOf(k) >= 0
  t.put = (q, x, y, z) => { q.x = x; q.y = y; q.z = z }
  t.both = (x, y, z) => { t.put(t.p, x, y, z); t.put(t.friend, x + 1, y, z) }
  t.blocks = () => Object.keys(w.blocks).length
  t.id = at => (w.blocks[at.x + ',' + at.y + ',' + at.z] || { id: 'minecraft:air' }).id
  t.foes = () => fake.tagged(w, 'lsifoe')
  // to the sietch: asked, walked to, built
  t.start = fate => {
    t.g.lsiSwitch(t.s, t.p, true)
    t.g.lsiGo(t.s, t.p)
    if (fate) { const st = t.g.lsiLoad(t.s); st.runs[0].fate = fate; t.g.lsiSave(t.s, st) }
  }
  t.arrive = () => { const at = t.run().target; t.both(at.x + 0.5, fake.GROUND, at.z - 30.5) }
  t.build = () => { t.arrive(); for (let i = 0; i < 400 && !(t.run() && t.run().done); i++) t.step(5); assert(t.run().done, 'never built') }
  const event = (name, at, extra) => {
    let cancelled = false
    const block = Object.assign({}, t.api.blockAt(at.x, at.y, at.z))
    t.api.fire(name, Object.assign({ server: t.s, block: block, player: t.p, hand: 'MAIN_HAND', level: block.level, cancel: () => { cancelled = true } }, extra || {}))
    return cancelled
  }
  t.click = (at, q) => event('BlockEvents.rightClicked', at, { player: q || t.p })
  t.breaks = at => event('BlockEvents.broken', at)
  t.clue = i => t.g.lsiPoint(t.run(), t.g.lsiGeo(t.run()).place.clues[i])
  t.council = () => { const at = t.g.lsiPoint(t.run(), t.g.lsiGeo(t.run()).place.council); t.both(at.x, at.y, at.z) }
  t.say = (fate, q) => t.g.lsiSayFate(t.s, q || t.p, fate)
  t.away = () => t.both(t.run().site.x0 - 80, fake.GROUND, t.run().site.z0)
  t.gone = why => { t.sec(40); assert(!t.run(), why + ': the run stays'); assert.strictEqual(t.blocks(), 0, why + ': blocks left ' + JSON.stringify(w.blocks).slice(0, 200)); assert.strictEqual(t.foes().length, 0, why + ': foes left') }
  t.sound = () => assert.deepStrictEqual(w.bad, [])
  return t
}
const wrongOf = t => ['dry', 'raid', 'smugglers'].filter(f => f != t.draw().fate)

// the whole way, for each fate, two walkers
// worm: the worm takes the whole band ('thrown': it hits, and the fall kills; 'late': the fall comes long after); else the first one only
function wayOf(fate, defect, worm) {
  const t = game(defect), g = t.g
  g.lsiGo(t.s, t.p); assert(t.told(t.p, 'lsi.no.closed') && !t.run())
  t.start(fate)
  assert(t.run() && t.run().m.length == 2 && t.told(t.friend, 'lsi.begin'), 'the friend is left out')
  t.sec(3); assert(!t.run().site && !t.blocks(), 'built before anybody comes')
  t.arrive(); t.step(60); assert(!t.run().site, 'every candidate looked at in a few ticks')
  for (let i = 0; i < 100 && !t.run().site; i++) t.step(1)
  assert(t.run().site, 'no site on flat ground')
  t.step(2); assert(t.blocks() > 0 && t.blocks() <= 3 * t.g.LSI.put, 'the building is not sliced: ' + t.blocks())
  t.build()
  const run = t.run(), geo = t.g.lsiGeo(run)
  assert.strictEqual(t.blocks(), geo.list.length, 'blocks missing')
  assert(t.told(t.p, 'lsi.entrance') && t.told(t.friend, 'lsi.how'))
  // nothing is broken; a block beside the place is nobody's business
  const clue = t.clue(0)
  assert(t.breaks(clue) && t.told(t.p, 'lsi.no.touch'), 'a candle can be broken')
  assert(!t.breaks({ x: clue.x + 300, y: clue.y, z: clue.z }))
  // the traces, read by either; the answer only in the council hall
  for (let i = 0; i < 4; i++) {
    const q = i % 2 ? t.friend : t.p, d = t.draw()
    assert(t.click(t.clue(i), q), 'the candle can be put out')
    assert(t.told(q, 'lsi.clue.' + d.rooms[i] + '.' + d.out[i]), 'no clue in room ' + i)
  }
  assert.strictEqual(t.run().read.length, 4)
  const exit = g.lsiPoint(t.run(), g.LSI_PIECES.exit[0]), seal = g.lsiPoint(t.run(), geo.place.seal[0])
  assert(t.id(exit) != 'minecraft:air' && t.id(seal) != 'minecraft:air', 'open before anything is said')
  t.say(fate); assert(t.told(t.p, 'lsi.no.council') && !t.run().won)
  t.council(); t.sec(2); assert(t.told(t.p, 'lsi.council') && t.told(t.friend, 'lsi.council'))
  t.say(wrongOf(t)[0]); assert(t.told(t.friend, 'lsi.wrong') && !t.run().won)
  t.say(fate, t.friend); assert(t.run().won && t.told(t.p, 'lsi.right.' + fate))
  t.say(fate); assert(t.told(t.p, 'lsi.no.said'))
  if (fate == 'smugglers') {
    assert(!t.p.paid, 'paid before the fight')
    t.sec(2)
    assert.strictEqual(t.foes().length, t.g.lsiFoeCount(2), 'the wrong number of smugglers')
    assert(t.id(exit) != 'minecraft:air', 'the way out opens before the fight')
    fake.kill(t.w, t.api, t.foes()[0], 'worm'); t.sec(2)
    assert.strictEqual(t.run().fight, t.g.lsiFoeCount(2) - 1, 'a dead one comes back')
    if (worm == 'thrown' || worm == 'late') t.foes().forEach(en => {
      en.server = t.s
      ;(t.api.on['EntityEvents.beforeHurt'] || []).filter(a => a[0] == en.type).forEach(a => a[1]({ entity: en, source: { getType: () => 'worm' } }))
    })
    const late = worm == 'late'; if (late) { t.sec(12); worm = false }
    t.foes().slice().forEach(en => fake.kill(t.w, t.api, en, worm == 'thrown' || late ? 'fall' : worm ? 'worm' : 'player')); t.sec(2)
    assert(!t.foes().length)
    assert(t.told(t.p, worm ? 'f30.lsi.eaten' : 'lsi.cleared'), 'who took the smugglers')
    assert(!t.told(t.p, worm ? 'lsi.cleared' : 'f30.lsi.eaten'), 'who took the smugglers')
    assert(t.p.paid > 0, 'the reading is paid whoever took the band')
  }
  assert.strictEqual(t.id(exit), 'minecraft:air', 'the way out stays shut')
  assert.strictEqual(t.id(seal) == 'minecraft:air', fate == 'raid', 'the sealed store: ' + fate)
  // half pay after a wrong word, to each
  assert.strictEqual(t.p.paid, 30); assert.strictEqual(t.friend.paid, 30)
  assert.strictEqual(t.p.items['dune:literjon'] || 0, fate == 'raid' ? 3 : 0)
  t.sec(2); assert(t.run() && !t.run().gone, 'taken back under their feet')
  t.away()
  t.gone('after ' + fate)
  t.sound()
}

// two wrong words: no pay, no way out
function lostWay(defect) {
  const t = game(defect)
  t.start(); t.build(); t.council()
  const bad = wrongOf(t), exit = t.g.lsiPoint(t.run(), t.g.LSI_PIECES.exit[0]), good = t.draw().fate
  t.say(bad[0]); t.say(bad[1]); assert(t.told(t.p, 'lsi.lost') && t.run().over)
  t.say(good); assert(!t.p.paid && t.id(exit) != 'minecraft:air')
  t.away()
  t.gone('lost')
  t.sound()
}

// a restart in the middle of the building, and in the middle of the fight
function restarted(defect) {
  const t = game(defect)
  t.start('smugglers'); t.arrive(); for (let i = 0; i < 300 && !t.run().built; i++) t.step(1)
  t.step(3)
  assert(t.run().built > 0 && !t.run().done)
  t.restart()
  t.build()
  assert.strictEqual(t.blocks(), t.g.lsiGeo(t.run()).list.length, 'blocks missing after a restart')
  assert(!t.run().skip.length, 'its own blocks taken for another\'s')
  t.council(); t.say('smugglers'); t.sec(2)
  // everybody away: the smugglers are unloaded, called again, and the first ones come back with their chunk
  const were = t.foes().slice(), many = were.length
  t.w.entities = t.w.entities.filter(e => were.indexOf(e) < 0)
  were.forEach(en => { en.alive = false })
  t.sec(3)
  were.forEach(en => t.api.join(Object.assign(Object.create(Object.getPrototypeOf(en)), en)))
  t.sec(3)
  assert.strictEqual(t.foes().length, many, 'back in the sietch: ' + t.foes().length + ' smugglers for ' + many)
  fake.kill(t.w, t.api, t.foes()[0]); t.sec(2)
  const left = t.run().fight
  t.restart()
  t.w.unlisted = true; t.sec(2); t.w.unlisted = false
  t.sec(3)
  assert.strictEqual(t.foes().length, left, 'after a restart: ' + t.foes().length + ' smugglers for ' + left)
  // the last ones fall outside, after a chase
  const before = t.p.paid || 0
  t.p.x = t.run().site.x0 - 30
  t.foes().slice().forEach(en => fake.kill(t.w, t.api, en)); t.sec(2)
  assert(t.run().ended)
  assert(t.p.paid > before, 'no pay for a fight won outside')
  // a restart while the place is being taken back
  t.away(); t.step(30); assert(t.run().gone && t.blocks() > 0)
  t.restart()
  t.gone('restart')
  t.sound()
}

// everybody far away: the place waits in a small state, through a restart, and goes when its ground is loaded again
function faraway(defect) {
  const t = game(defect), loaded = t.w.loaded
  t.start(); t.build()
  const site = t.run().site, all = t.blocks()
  t.w.loaded = () => false
  t.g.lsiLeave(t.s, t.p); t.g.lsiLeave(t.s, t.friend)
  t.sec(20)
  assert.strictEqual(t.blocks(), all, 'taken back in a chunk that is away')
  assert(t.w.data.dune_lsi.length < 20000, 'the waiting place takes ' + t.w.data.dune_lsi.length + ' bytes')
  t.restart()
  t.sec(3)
  // half of it first
  t.w.loaded = x => x < site.x0 + 4
  t.sec(20)
  assert(t.blocks() < all && t.blocks() > 0, 'half loaded: ' + t.blocks() + ' of ' + all)
  t.w.loaded = loaded
  t.sec(20)
  assert.strictEqual(t.blocks(), 0, 'far away: blocks left')
  assert.strictEqual(t.g.lsiLoad(t.s).runs.length, 0, 'far away: the run stays')
  // a state longer than the game can write in one text comes back whole
  const st = t.g.lsiLoad(t.s)
  for (let i = 0; i < 4000; i++) st.p['f0000000-0000-4000-8000-' + String(i).padStart(12, '0')] = { n: i }
  t.g.lsiSave(t.s, st)
  t.restart()
  assert.strictEqual(JSON.stringify(t.g.lsiLoad(t.s)), JSON.stringify(st), 'a long state is lost')
  t.sound()
}

// the ground: a colony, a hand's work, a chunk away, a block already there
function ground(defect) {
  const t = game(defect)
  t.w.claimed = true
  t.start(); t.arrive()
  const first = t.run().target
  for (let i = 0; i < 40 && t.run().target.x == first.x && t.run().target.z == first.z; i++) t.sec(1)
  assert(!t.blocks() && !t.run().site, 'built in a colony')
  assert(t.told(t.p, 'lsi.moved'), 'no other place is tried')
  t.w.claimed = false
  t.w.soil = () => 'minecraft:oak_planks'
  t.arrive(); t.sec(20); assert(!t.blocks() && !t.run().site, 'built on a floor')
  t.w.soil = () => 'create:polished_cut_tuff'
  t.arrive(); t.sec(20); assert(!t.blocks() && !t.run().site, 'built on dressed stone')
  t.w.soil = () => 'minecraft:smooth_quartz'
  t.arrive(); t.sec(20); assert(!t.blocks() && !t.run().site, 'a quartz floor of the erg taken for the salt pan')
  t.w.soil = () => 'minecraft:sand'
  for (let i = 0; i < 1600 && !t.run().site; i++) { if (i % 160 == 0) t.arrive(); t.step(1) }
  assert(t.run().site)
  // somebody else's block in the volume stays, and is not taken back
  const geo = t.g.lsiGeo(t.run()), b = geo.list[geo.list.length - 40], k = b[0] + ',' + b[1] + ',' + b[2]
  t.w.blocks[k] = { id: 'minecraft:diamond_block' }
  // and one that looks like ours: it was there before, it is still there after
  const c = geo.list[geo.list.length - 41], like = c[0] + ',' + c[1] + ',' + c[2], same = c[3].split(/[\[{]/)[0]
  t.w.blocks[like] = { id: same }
  t.build()
  assert.strictEqual(t.w.blocks[k].id, 'minecraft:diamond_block', 'covered')
  t.away(); t.g.lsiLeave(t.s, t.p); t.g.lsiLeave(t.s, t.friend)
  t.sec(40)
  assert(!t.run() && t.blocks() == 2 && t.w.blocks[k] && t.w.blocks[like], 'a block of another is taken: ' + t.blocks())
  t.sound()
}

// leaving, reset, the test command, the time, two places
function ends(defect) {
  const t = game(defect)
  t.start(); t.g.lsiLeave(t.s, t.friend); assert.strictEqual(t.run().m.length, 1)
  t.g.lsiLeave(t.s, t.p); assert(!t.run(), 'a run of nobody stays')
  t.p.items = {}; t.g.lsiTest(t.s, t.p, 'raid'); assert(t.run().test && t.run().m.length == 1)
  t.both(0.5, fake.GROUND, 0.5); t.sec(10); assert(t.run().done, 'the test place is not built')
  t.council(); t.say('raid'); assert(t.told(t.p, 'lsi.test.won') && !t.p.paid)
  t.g.lsiReset(t.s, t.p); t.away0 = null
  t.gone('reset')
  // given up: two hours without anybody
  t.start(); t.build()
  t.both(9000, fake.GROUND, 9000); t.sec(2); assert(t.run() && !t.run().gone)
  const st = t.g.lsiLoad(t.s); st.runs[0].at -= t.g.LSI.away + 1000; t.g.lsiSave(t.s, st)
  t.sec(2); assert(t.told(t.p, 'lsi.faded'))
  t.both(st.runs[0].site.x0, fake.GROUND, st.runs[0].site.z0 - 90)
  t.gone('given up')
  // no more than two places
  t.both(0.5, fake.GROUND, 0.5); t.g.lsiGo(t.s, t.p)
  const far = fake.player(t.w, 'p2', 900.5, 0.5), more = fake.player(t.w, 'p3', 1900.5, 0.5); far.server = more.server = t.s
  t.g.lsiGo(t.s, far); t.g.lsiGo(t.s, more); assert(t.told(more, 'lsi.no.busy'))
  assert.strictEqual(t.g.lsiLoad(t.s).runs.length, 2)
  t.sound()
}

// real dunes (heights read on the world, mirrored so that they go on without end)
function dunes(defect) {
  const rows = require('./lostsietch_dunes.json').rows, n = rows.length
  const fold = v => { const a = ((v % (2 * n)) + 2 * n) % (2 * n); return a < n ? a : 2 * n - 1 - a }
  const t = game(defect), w = t.w
  w.hill = (x, z) => parseInt(rows[fold(Math.floor(z))][fold(Math.floor(x))], 36)
  t.start('dry')
  const target = t.run().target
  for (let i = 0; i < 40 && !t.run().site; i++) { if (i % 8 == 0) t.arrive(); t.sec(1) }
  const run = t.run(), site = run.site
  assert(site, 'no site in the dunes')
  assert(run.target.x == target.x && run.target.z == target.z, 'not at the first target')
  const spread = ys => Math.max.apply(null, ys) - Math.min.apply(null, ys)
  assert(spread(site.ys) > 2 && spread(site.ys) <= t.g.LSI.slope, 'spread ' + spread(site.ys))
  // no candidate the rule allows is less rough
  const ring = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5]
  ring.forEach(dx => ring.forEach(dz => {
    const x0 = target.x - 8 + 16 * dx, z0 = target.z - 12 + 16 * dz, ys = []
    for (let z = z0 - 3; z < z0 + 28; z++) for (let x = x0 - 3; x < x0 + 20; x++) ys.push(w.ground(x, z))
    if (spread(ys) >= spread(site.ys)) return
    const f = []
    for (let k = 0; k < 20; k++) f.push(w.ground(x0 + 4, z0 - 4 - k))
    // the players stand 30 north of the target: a site around them is refused
    const taken = [[target.x, target.z - 31], [target.x + 1, target.z - 31]].some(p => p[0] >= x0 - 7 && p[0] < x0 + 24 && p[1] >= z0 - 7 && p[1] < z0 + 32 || p[0] >= x0 && p[0] <= x0 + 8 && p[1] < z0 && p[1] >= z0 - 23)
    assert(taken || t.g.lsiFront(f, Math.max.apply(null, ys)) === null, 'a flatter site at ' + [dx, dz] + ' is passed over: ' + spread(ys) + ' for ' + spread(site.ys))
  }))
  t.build()
  const geo = t.g.lsiGeo(t.run())
  assert(!t.run().skip.length && t.blocks() == geo.list.length, 'blocks in the sand: ' + t.run().skip.length)
  // what one stands on in a column: the highest of the ground and of the blocks below the head
  const solid = (x, y, z) => w.blocks[x + ',' + y + ',' + z] !== undefined || y < w.ground(x, z)
  for (let i = 3; i <= 5; i++) {
    let stand = site.base + 1
    for (let z = site.z0 - 1; z >= site.z0 - 4 - 20; z--) {
      let y = stand + 1
      while (!solid(site.x0 + i, y - 1, z)) y--
      if (i == 4) assert(Math.abs(stand - y) <= 1 && !solid(site.x0 + i, y, z) && !solid(site.x0 + i, y + 1, z), 'no way on foot at ' + [i, z - site.z0, stand, y])
      stand = y
      if (z < site.z0 - 3 && y == w.ground(site.x0 + i, z)) break
    }
  }
  // the steps at the sides are part of the place
  const side = geo.list.filter(b => b[2] < site.z0 - 3 && b[0] == site.x0 + 5)
  if (side.length) assert(t.breaks({ x: side[0][0], y: side[0][1], z: side[0][2] }), 'a step can be broken')
  t.away(); t.g.lsiLeave(t.s, t.p); t.g.lsiLeave(t.s, t.friend)
  t.gone('dunes')
  t.sound()
}

;['dry', 'raid', 'smugglers'].forEach(f => wayOf(f))
wayOf('smugglers', null, true); wayOf('smugglers', null, 'thrown'); wayOf('smugglers', null, 'late'); lostWay(); restarted(); faraway(); ground(); ends(); dunes()
assert.throws(() => dunes(['dune_lostsietch_engine.js', 'slope: 11,', 'slope: 2,']), undefined, 'the old rule passes the dunes')
const G = 'dune_lostsietch.js'
;[['the worm taken for a win', "run.eaten >= lsiFoeCount(run.n_team)", 'false', d => wayOf('smugglers', d, true)],
  ['thrown by the worm forgotten', "how == 'fall'", 'false', d => wayOf('smugglers', d, 'thrown')],
  ['built over what is there', 'if (CRS_AIR.indexOf(opsBlockId(s, run.dim, b[0], b[1], b[2])) < 0) { run.skip.push(run.built); continue }', '', ground],
  ['built on a floor', 'if (!LSI_GROUND.test(under) || LSI_WORKED.test(under))', 'if (false)', ground],
  ['quartz anywhere', "== 'dune:salt_flats'", "!= ''", ground],
  ['the first that fits is taken', 'if (found.site) run.best = found', 'if (found.site) { run.best = found; run.n = LSI.looks }', dunes],
  ['built in one tick', 'n < LSI.put && run.built', 'run.built', d => wayOf('dry', d)],
  ['nothing protected', 'if (e.server && lsiOwn(', 'if (false && lsiOwn(', d => wayOf('dry', d)],
  ['old smugglers kept', '  else e.cancel()', '', restarted],
  ['looked for in the level', 'let en = lsiMem.came', 'let en = s.getLevel(run.dim).getEntities().find(o => o.getTags().contains(mark))', restarted],
  ['no pay outside', 'lsiInSite(run.site, q.x, q.z, 40)', 'lsiInSite(run.site, q.x, q.z, 8)', restarted],
  ['said from anywhere', "if (!lsiAtCouncil(run, p)) { lsiNo(p, 'council'); return }", '', d => wayOf('dry', d)],
  ['the store always open', "if (draw.fate == 'raid') lsiOpen", 'lsiOpen', d => wayOf('dry', d)],
  ['a long state in one text', "longSave(s.persistentData, 'dune_lsi', ", "s.persistentData.putString('dune_lsi', ", faraway],
  ['never gone through again', "if (s.tickCount % 20 != 0 || !opsLoaded(", 'if (true || !opsLoaded(', faraway],
  ['blocks away forgotten', 'geo.list[run.cur])) run.left = run.cur', 'geo.list[run.cur])) run.left = -1', faraway],
  ['nothing taken back', 'if (run.cur < 0 && run.left < 0) {', 'if (true) {', lostWay]
].forEach(([name, from, to, run]) => {
  assert(fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_lostsietch.js'), 'utf8').indexOf(from) >= 0, 'defect not found: ' + from)
  try { run(['dune_lostsietch.js', from, to]) } catch (e) { if (process.env.LSI_SHOW) console.log(name, '->', String(e.message).slice(0, 150)); return }
  assert.fail('not caught: ' + name)
})
console.log('lost sietches: ok')
