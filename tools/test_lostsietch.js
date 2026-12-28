// The lost sietches: node tools/test_lostsietch.js. The draw and the deduction, the assembled place walked, then the
// game on a false server. It sees nothing of Minecraft: whether a trace reads at a glance is only known in game.
const assert = require('assert'), vm = require('vm'), cp = require('child_process'), path = require('path'), fs = require('fs')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts')
const PURE = ['dune_lostsietch_engine.js', 'dune_lostsietch_pieces.js']
const NAMES = ['LSI', 'LSI_ROOMS', 'LSI_PIECES', 'lsiDraw', 'lsiLeft', 'lsiRuled', 'lsiPlace', 'lsiAnswer', 'lsiPay', 'lsiBook', 'lsiFoeCount', 'lsiFloor', 'lsiWorld']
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
  assert.strictEqual(g.lsiFloor([64, 64, 65, 66]), 66); assert.strictEqual(g.lsiFloor([64, 67]), null, 'a slope built on')

  // on uneven ground: the footing closes the gap, the steps come down to the ground in front
  const place = g.lsiPlace(d, g.LSI_PIECES), ys = [], front = [64, 64, 64]
  for (let z = -3; z < 28; z++) for (let x = -3; x < 20; x++) ys.push(x < 8 ? 66 : 64)
  const world = Array.from(g.lsiWorld(place, { x0: 100, z0: 200, base: 66, ys, front })), at = {}
  world.forEach(b => { const k = b[0] + ',' + b[1] + ',' + b[2]; assert(!at[k], 'two blocks at ' + k); at[k] = b[3] })
  Array.from(place.blocks).filter(b => b[1] == 0).forEach(b => {
    for (let y = ys[(b[2] + 3) * 23 + b[0] + 3]; y <= 66; y++) assert(at[(100 + b[0]) + ',' + y + ',' + (200 + b[2])], 'a hole under the floor at ' + [b[0], y, b[2]])
  })
  // from the ground in front to the floor, one step a block
  let stand = 66 + 1
  for (let k = 1; k <= 3; k++) {
    let y = 70
    while (y > 64 && !at['104,' + (y - 1) + ',' + (197 - k)]) y--
    assert(stand - y <= 1, 'a step too high at ' + k + ': ' + stand + ' to ' + y)
    for (let h = 64; h < y; h++) assert(at['104,' + h + ',' + (197 - k)], 'a step in the air at ' + k)
    stand = y
  }
  assert(stand - 64 <= 1, 'the steps end above the ground')
  // on flat ground: no step, nothing under
  const flat = Array.from(g.lsiWorld(place, { x0: 0, z0: 0, base: 64, ys: ys.map(() => 64), front }))
  assert.strictEqual(flat.length, place.blocks.length + 1, 'flat ground takes more than one stair')
}

cp.execFileSync('python', [path.join(__dirname, 'place_lostsietch.py'), '--check'], { stdio: 'pipe' })
const g = pure()
pieces(g)
rules(g)
deduction(g, 3000)
walked(g, 3000)

// ---------- the tests catch what they are for ----------
const E = 'dune_lostsietch_engine.js', P = 'dune_lostsietch_pieces.js'
;[['a fate ruled out once only', [E, '[wrong[0], wrong[0], wrong[1], wrong[1]]', '[wrong[0], wrong[0], wrong[0], wrong[1]]'], x => deduction(x, 200)],
  ['a third try', [E, 'if (st.tries < 2)', 'if (st.tries < 3)'], rules],
  ['paid without rest', [E, 'time - book.at < LSI.rest', 'false'], rules],
  ['steps off by one', [E, 'y <= site.base - k; y++', 'y < site.base - k; y++'], rules],
  ['a way out already open', [E, 'exit: pieces.exit,', 'exit: [[9, 9, 9]],'], x => walked(x, 20)]
].forEach(([name, defect, run]) => {
  assert.throws(() => run(pure(defect)), undefined, 'not caught: ' + name)
})
console.log('lost sietches: ok')
