// The written missions (dune_written_*.js): the six puzzles, then each operation from start to end on the false server
// of tools/fake_game.js, by the buttons a player sees. Both ways, both ends, failure and retry, two players, a restart.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const F = require('./fake_game.js')
const dir = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')
const voyages = F.read('dune_voyages.js').replace(/\r/g, ''), at0 = voyages.indexOf('const DV_PLANETS = {')
const PLANETS = new Function(voyages.slice(at0, voyages.indexOf('\n}', at0) + 2) + '; return DV_PLANETS')()
const FILES = ['dune_facing.js', 'dune_eras_engine.js', 'dune_war_engine.js', 'dune_ops_engine.js'].concat(
  fs.readdirSync(dir).filter(f => /^dune_story_.*\.js$/.test(f)).sort(),
  ['dune_follow.js', 'dune_ops.js', 'dune_ops_acts.js', 'dune_ops_acts4.js', 'dune_ops_acts5.js', 'dune_ops_acts6.js', 'dune_ops_acts7.js',
    'dune_written_engine.js', 'dune_written_data.js', 'dune_written_acts.js'])
const NAMES = ['OPS', 'WR', 'CHAPTERS', 'WR_CARGO', 'wrValveCost', 'wrFlight', 'wrLine', 'wrHolds', 'wrPerms', 'wrRange', 'opsLoad', 'opsNow', 'opsPay', 'opsStartCmd', 'opsGiveCmd', 'opsStopCmd', 'wrTake', 'warGet', 'eraGate']
const PUZZLES = ['wr_valves', 'wr_scales', 'wr_auction', 'wr_table', 'wr_lighter', 'wr_truce']
const MISSIONS = ['wr_nursery', 'wr_weights', 'wr_truce', 'wr_supper', 'wr_bazaar', 'wr_liftoff']

let done = 0
const test = (name, fn) => { try { fn(); done++ } catch (err) { console.error('FAIL ' + name); throw err } }
const random = seed => { let r = seed; return () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296 } }

// ---------- the false server ----------
const extra = () => ({ Item: { of: (id, n) => ({ id, n: n || 1, getHoverName: () => ({ component: true }) }) }, FrontPos: function (x, y, z) { this.x = x; this.y = y; this.z = z }, DV_PLANETS: PLANETS, dvTravelOpen: () => true, dvShut: () => false, frontPlayerCount: s => s.players.size(), frontGive: (s, p, n) => { p.pay = (p.pay || 0) + n } })
function up(g) {
  g.api = g.again ? F.restart(g.w, FILES, NAMES, extra()) : F.boot(g.w, FILES, NAMES, extra())
  g.again = true
  // the false barrel is read by its slots
  vm.runInContext('opsFilled = function (block) { const b = block.entity; for (let i = 0; b && i < b.getContainerSize(); i++) if (!b.getItem(i).isEmpty()) return true; return false }', g.api.ctx)
  g.s = g.api.s
  g.g = g.api.g
  g.P.forEach(p => { p.server = g.s })
}
function game(seed, n) {
  const w = F.makeWorld(seed)
  const g = { w, P: [] }
  for (let i = 0; i < (n || 1); i++) {
    const p = F.player(w, 'p' + i, i, 0), own = {}
    p.persistentData = { getString: k => own[k] || '', putString: (k, v) => { own[k] = v }, getInt: k => Number(own[k] || 0), putInt: (k, v) => { own[k] = v } }
    g.P.push(p)
  }
  up(g)
  return g
}
const data = g => g.g.opsLoad(g.s)
const run = g => data(g).run
const step = g => g.g.opsNow(run(g))
const place = g => run(g).places[step(g).place]
const wait = (g, n) => F.seconds(g.w, g.api, n || 2)
const stand = (g, at) => g.P.forEach((p, i) => { p.x = at.x + i; p.z = at.z })
const clean = g => assert.deepStrictEqual(g.w.bad, [])
const barrels = g => Object.keys(g.w.blocks).filter(k => g.w.blocks[k].id == 'minecraft:barrel')

// ---------- what a player does ----------
function start(g, id, way) {
  g.g.opsStartCmd(g.s, g.P[0], id, way)
  assert(run(g) && run(g).id == id, 'not started: ' + id)
  wait(g)
}
// a right click on a station: what it shows and the buttons it offers
function look(g, i, p) {
  p = p || g.P[0]
  const m = run(g).wr.marks[i]
  p.x = m[0] + 1
  p.z = m[2]
  g.w.rows = []
  let cancelled = false
  g.api.fire('BlockEvents.rightClicked', { player: p, server: g.s, hand: 'MAIN_HAND', cancel: () => { cancelled = true }, block: { id: 'minecraft:barrel', level: p.level, x: m[0], y: m[1], z: m[2] } })
  assert(cancelled, 'station ' + i + ' does not answer')
  return g.w.rows.filter(r => r.clickEvent).map(r => r.clickEvent.value)
}
// press a button that this station shows now
function press(g, i, verb, arg, p) {
  p = p || g.P[0]
  const want = `/dune_wr ${i} ${verb} ${arg === undefined ? '' : arg}`.trim(), shown = look(g, i, p)
  assert(shown.indexOf(want) >= 0, `no button "${want}" among ${shown.join(' | ')}`)
  wrCmd(g, p, i, verb, arg === undefined ? '' : String(arg))
}
// through the registered command, as the click runs it
function wrCmd(g, p, i, verb, arg) {
  const nodes = [], node = name => { const n = { name, kids: [], requires() { return this }, then(k) { this.kids.push(k); return this }, executes(f) { this.run = f; return this } }; return n }
  g.api.fire('ServerEvents.commandRegistry', { commands: { literal: node, argument: node }, arguments: { INTEGER: { create: () => 'int', getResult: (c, n) => c.args[n] }, WORD: { create: () => 'word', getResult: (c, n) => c.args[n] } }, register: n => nodes.push(n) })
  const root = nodes.filter(n => n.name == 'dune_wr')[0]
  assert(root, 'no command')
  const verbNode = root.kids[0].kids[0], target = arg === '' ? verbNode : verbNode.kids[0]
  target.run({ source: { getPlayer: () => p, server: g.s }, args: { station: i, verb, arg } })
  wait(g, 1)
}
function give(g, players) {
  stand(g, place(g))
  const need = step(g).items, n = run(g).step
  // the amounts grow with the players: everyone brings a part, the step takes what it lacks
  need.forEach(it => players.forEach(p => { p.items[it[0]] = (p.items[it[0]] || 0) + it[1] }))
  players.forEach(p => { if (run(g) && run(g).step == n) g.g.opsGiveCmd(g.s, p) })
}
function fight(g) {
  const n = run(g).step
  stand(g, place(g))
  for (let i = 0; i < 40 && run(g) && run(g).step == n; i++) {
    wait(g, 3)
    g.w.entities.filter(e => e.type != 'minecraft:item' && e.tags.contains('dop_foe' + n)).forEach(e => F.kill(g.w, g.api, e))
  }
}
function build(g) {
  const n = run(g).step, at = place(g), st = step(g)
  stand(g, at)
  for (let i = 0; i < st.count && run(g) && run(g).step == n; i++) g.api.fire('BlockEvents.placed', { player: g.P[i % g.P.length], server: g.s, block: { id: 'minecraft:stone' + st.block, level: g.P[0].level, x: at.x + i, y: 64, z: at.z + 3 } })
  wait(g)
}

// ---------- solving, with only what the stations tell ----------
function solveValves(g, end) {
  const st = () => run(g).wr.game
  for (let v = 0; v < 3; v++) press(g, v, 'open', v)
  const pipes = st().pipes, want = st().want
  let times = null
  for (let a = 1; a < 4; a++) for (let b = 1; b < 4; b++) for (let c = 1; c < 4; c++) {
    const level = [0, 0, 0, 0]
    ;[a, b, c].forEach((n, v) => pipes[v].forEach(bed => { level[bed] += n }))
    if (!times && level.every((l, k) => l == want[k])) times = [a, b, c]
  }
  assert(times, 'no way to the wanted levels')
  for (let v = 0; v < 3; v++) for (let k = 1; k < times[v]; k++) press(g, v, 'open', v)
  press(g, 3, 'choose', end || 'tribe')
}
// the weighing that leaves the fewest sacks possible in the worst case
const HYPOTHESES = []
for (let k = 0; k < 9; k++) HYPOTHESES.push([k, true], [k, false])
const WEIGHINGS = []
for (let n = 0; n < 19683; n++) {
  const pans = [[], [], []]
  for (let k = 0, m = n; k < 9; k++, m = Math.floor(m / 3)) pans[m % 3].push(k)
  if (pans[1].length && pans[1].length == pans[2].length && pans[1][0] < pans[2][0]) WEIGHINGS.push([pans[1], pans[2]])
}
const tilt = (w, h) => w[0].indexOf(h[0]) >= 0 ? (h[1] ? 'l' : 'r') : w[1].indexOf(h[0]) >= 0 ? (h[1] ? 'r' : 'l') : 'e'
function canSettle(left, weighings) {
  if (left.length < 2) return WEIGHINGS[0]
  if (!weighings || left.length > Math.pow(3, weighings)) return null
  for (const w of WEIGHINGS) {
    const parts = { l: [], r: [], e: [] }
    left.forEach(h => parts[tilt(w, h)].push(h))
    if (['l', 'r', 'e'].every(k => parts[k].length <= Math.pow(3, weighings - 1) && (!parts[k].length || canSettle(parts[k], weighings - 1)))) return w
  }
  return null
}
function solveScales(g, end) {
  const st = () => run(g).wr.game
  let left = HYPOTHESES.slice()
  for (let n = 3; n > 0 && left.length > 1; n--) {
    const w = canSettle(left, n)
    assert(w, 'no weighing settles it')
    press(g, 1, 'clear', '')
    w.forEach((pan, side) => pan.forEach(k => { for (let t = 0; t <= side; t++) press(g, 0, 'move', k) }))
    press(g, 1, 'weigh', '')
    const seen = st().log[st().log.length - 1][2]
    left = left.filter(h => tilt(w, h) == seen)
  }
  assert.strictEqual(left.length, 1)
  press(g, 2, 'pick', left[0][0])
  press(g, 2, 'accuse', left[0][1] ? 'heavy' : 'light')
  press(g, 2, 'choose', end || 'denounce')
}
// a careful buyer: opens the first two lots the other wants badly, outbids him by what his call tells
function solveAuction(g, end) {
  let good = 0, baitSeen = false
  for (let turn = 0; turn < 20 && run(g) && step(g).kind == 'wr_auction' && !run(g).wr.game.solved; turn++) {
    const st = run(g).wr.game, lot = st.lots[st.at]
    look(g, 1)
    const call = lot.limit - 1
    if (call < 3) { press(g, 0, 'pass', ''); continue }
    let sound = null
    if (!baitSeen && st.opens) {
      press(g, 2, 'open', '')
      sound = lot.good
      if (!sound) baitSeen = true
    }
    const bid = call == 3 ? 5 : 7
    if (sound === false || bid > st.purse) press(g, 0, 'pass', '')
    else press(g, 0, 'bid', bid)
  }
  if (run(g) && step(g).kind == 'wr_auction') press(g, 0, 'choose', end || 'healers')
}
function seating(g) {
  const st = run(g).wr.game
  return g.g.wrPerms(g.g.wrRange(5)).filter(seat => st.demands.every(d => g.g.wrHolds(seat, d)))
}
function solveTable(g, end) {
  // each guest is asked
  for (let i = 1; i < 6; i++) look(g, i)
  const seats = seating(g)
  assert.strictEqual(seats.length, 1, 'one seating only')
  for (let who = 0; who < 5; who++) if (run(g).wr.game.seat[who] != seats[0][who]) press(g, who + 1, 'seat', seats[0][who])
  press(g, 0, 'serve', '')
  press(g, 0, 'choose', end || 'heir')
}
function solveLighter(g, end) {
  const st = () => run(g).wr.game, weight = st().weight
  let plan = null
  for (let n = 0; n < 6561 && !plan; n++) {
    const hold = []
    for (let k = 0, m = n; k < 8; k++, m = Math.floor(m / 3)) hold.push(m % 3)
    if (!g.g.wrFlight({ weight, hold }) && hold[end == 'crystals' ? 2 : 1]) plan = hold
  }
  assert(plan, 'no load for ' + end)
  const station = k => k < 3 ? 0 : k < 6 ? 1 : 2
  plan.forEach((h, k) => { while (st().hold[k] != h) press(g, station(k), 'stow', k) })
  press(g, 3, 'takeoff', '')
}
function solveTruce(g, end) {
  const st = run(g).wr.game
  const order = g.g.wrPerms(g.g.wrRange(5)).filter(o => g.g.wrLine(st.ours, st.theirs, st.margin, o.slice(0, 4)) == 4)[0]
  order.slice(0, 4).forEach(i => press(g, i, 'call', i))
  press(g, 5, 'choose', end || 'faith')
}
const SOLVE = { wr_valves: solveValves, wr_scales: solveScales, wr_auction: solveAuction, wr_table: solveTable, wr_lighter: solveLighter, wr_truce: solveTruce }
const ENDS = { wr_nursery: ['tribe', 'duke'], wr_weights: ['denounce', 'cover'], wr_truce: ['faith', 'hidden'], wr_supper: ['heir', 'guard'], wr_bazaar: ['healers', 'sell'], wr_liftoff: ['cask', 'crystals'] }

// plays the current step, whatever it is
function play(g, end, players) {
  const st = step(g)
  if (st.kind == 'give') give(g, players || g.P)
  else if (st.kind == 'clear') fight(g)
  else if (st.kind == 'build') build(g)
  else if (st.kind == 'go') { stand(g, place(g)); wait(g, 3) }
  else {
    stand(g, place(g))
    wait(g, 3)
    assert(run(g).wr && run(g).wr.marks.length == g.g.WR[st.kind].count, 'stations of ' + st.kind)
    SOLVE[st.kind](g, end)
    // the stations go with their step, not only with the mission
    wait(g, 3)
    if (run(g) && !g.keeps) assert.deepStrictEqual(barrels(g), [], 'stations left after ' + st.kind)
  }
}
function toPuzzle(g) {
  for (let i = 0; i < 6 && PUZZLES.indexOf(step(g).kind) < 0; i++) play(g)
  stand(g, place(g))
  wait(g, 3)
  assert(run(g).wr, 'no stations')
}
function finish(g, end) {
  const kinds = []
  for (let i = 0; i < 8 && run(g); i++) {
    const n = run(g).step
    kinds.push(step(g).id)
    play(g, end)
    assert(!run(g) || run(g).step > n, 'stuck on ' + kinds[kinds.length - 1])
  }
  assert(!run(g), 'not finished')
  return kinds
}
const history = g => JSON.parse(g.w.data.dune_ops_history)[0]
// the night market is a gamble even for a careful buyer: another night
function retry(g, id, way, end) {
  for (let i = 0; i < 6 && id == 'wr_bazaar' && !history(g).won; i++) { start(g, id, way); finish(g, end) }
}
// the end of a mission: the world is given back once the players have passed by
function tidy(g, places) {
  places.forEach(at => { stand(g, at); wait(g, 12) })
  wait(g, 65)
}

// ---------- the tests ----------
test('locked until its age, open in it', () => {
  const g = game(1)
  MISSIONS.forEach(id => {
    const era = g.g.OPS[id].era
    assert(g.g.CHAPTERS.some(c => c.parts.indexOf(id) >= 0 && c.era == era && c.free), id)
    if (era > 1) assert(!g.g.eraGate({ era: era - 1, took: {} }, id, {}), id + ' open too early')
    assert(g.g.eraGate({ era, took: {} }, id, {}), id + ' shut in its age')
  })
})

// a text of the engine is in the lang file, with room for all it is given
const LANG = JSON.parse(fs.readFileSync(path.join(dir, '..', 'assets', 'dune', 'lang', 'en_us.json'), 'utf8'))
function known(d) {
  const text = LANG['dune.' + d[0]]
  assert(text !== undefined, 'no text: ' + d[0])
  assert.strictEqual((text.match(/%(\d\$)?s/g) || []).length, d.length - 1, 'arguments of ' + d[0])
  d.slice(1).filter(Array.isArray).forEach(known)
}
test('every text of every station is there, over many draws and many moves', () => {
  const g = game(2)
  PUZZLES.forEach((kind, n) => {
    const rnd = random(31 * n + 5)
    for (let i = 0; i < 60; i++) {
      const P = g.g.WR[kind], st = P.init(rnd)
      for (let k = 0; k < P.count; k++) {
        const view = P.view(st, k)
        view.buttons.forEach(b => assert(b.length >= 4 && /^wr\./.test(b[0]), kind + ' ' + b))
        view.lines.forEach(known)
        view.buttons.forEach(b => known([b[0]].concat(b.slice(4))))
      }
      // a station refuses what it does not offer, and rubbish
      const before = JSON.stringify(st)
      // random moves from the buttons shown, to the end of the puzzle: what is said has its text
      const moves = JSON.parse(JSON.stringify(st))
      for (let m = 0; m < 200; m++) {
        if (moves.lost) break // a lost puzzle is closed at once, no station is read again
        const k = Math.floor(rnd() * P.count), view = P.view(moves, k)
        view.lines.forEach(known)
        view.buttons.forEach(b => known([b[0]].concat(b.slice(4))))
        if (view.buttons.length) { const b = view.buttons[Math.floor(rnd() * view.buttons.length)]; P.act(moves, k, b[2], b[3]).forEach(known) }
      }
      for (let k = 0; k < P.count; k++) ['nope', 'choose'].forEach(v => ['x', '-3', '99', ''].forEach(a => P.act(st, k, v, a)))
      assert.strictEqual(st.done, undefined, kind)
      assert(!st.lost, kind)
      if (kind != 'wr_truce') assert.strictEqual(JSON.stringify(st), before, kind)
    }
  })
})

test('the sacks: three weighings are enough for any false sack', () => {
  assert(canSettle(HYPOTHESES, 3))
})

test('the sacks: a fourth weighing is not given, and the valves drink the water', () => {
  const g = game(8), sacks = g.g.WR.wr_scales, scales = sacks.init(random(3))
  sacks.act(scales, 0, 'move', '0')
  sacks.act(scales, 0, 'move', '1')
  sacks.act(scales, 0, 'move', '1')
  for (let i = 0; i < 6; i++) sacks.act(scales, 1, 'weigh', '')
  assert.strictEqual(scales.log.length, 3, 'more than three weighings')
  const valves = g.g.WR.wr_valves, st = valves.init(random(4)), water = st.water
  valves.act(st, 0, 'open', '0')
  assert.strictEqual(st.water, water - 2, 'a valve opened for free')
  st.water = 1
  const level = st.level.join()
  valves.act(st, 1, 'open', '1')
  assert.strictEqual(st.level.join(), level, 'opened with a dry tank')
})

test('the table: one seating only, the reserve draw included and rarely used', () => {
  const g = game(3), rnd = random(99)
  let reserve = 0
  for (let i = 0; i < 300; i++) {
    const st = g.g.WR.wr_table.init(rnd)
    const seats = g.g.wrPerms(g.g.wrRange(5)).filter(seat => st.demands.every(d => g.g.wrHolds(seat, d)))
    assert.strictEqual(seats.length, 1, JSON.stringify(st.demands))
    assert(st.demands.every(d => g.g.wrHolds(seats[0], d)))
    assert(!st.demands.every(d => g.g.wrHolds(st.seat, d)), 'served from the start')
    if (JSON.stringify(st.demands) == JSON.stringify([['end', 0], ['next', 1, 0], ['next', 2, 1], ['before', 2, 3], ['end', 4], ['before', 3, 4]])) reserve++
  }
  assert(reserve < 30, reserve + ' reserve draws')
})

test('the lighter and the lines: always a way, never a free one', () => {
  const g = game(4), rnd = random(7)
  for (let i = 0; i < 60; i++) {
    const st = g.g.WR.wr_lighter.init(rnd), found = {}
    for (let n = 0; n < 6561; n++) {
      const hold = []
      for (let k = 0, m = n; k < 8; k++, m = Math.floor(m / 3)) hold.push(m % 3)
      if (!g.g.wrFlight({ weight: st.weight, hold })) found[(hold[1] ? 'cask' : '') + (hold[2] ? 'crystals' : '')] = true
    }
    assert.deepStrictEqual(Object.keys(found).sort(), ['cask', 'crystals'])
    const t = g.g.WR.wr_truce.init(rnd)
    const good = g.g.wrPerms(g.g.wrRange(5)).filter(o => g.g.wrLine(t.ours, t.theirs, t.margin, o.slice(0, 4)) == 4).length
    assert(good > 0 && good < 120, good + ' good orders')
  }
})

MISSIONS.forEach((id, n) => {
  Object.keys(require_ways(id)).forEach((way, w) => ENDS[id].forEach((end, e) => {
    test(`${id}/${way}/${end}: from start to end`, () => {
      const g = game(100 + n * 8 + w * 2 + e)
      const war = JSON.parse(JSON.stringify(g.g.warGet(g.s).aim))
      start(g, id, way)
      toPuzzle(g)
      const places = [Object.assign({}, run(g).places.post), Object.assign({}, place(g))]
      finish(g, end)
      // the auction can be lost to the bait: then the test tries another draw
      retry(g, id, way, end)
      assert(history(g).won, id + ' lost')
      assert.strictEqual(history(g).way, way)
      const share = g.g.opsPay(id, 1)
      assert(share > 0)
      assert.strictEqual(g.P[0].pay, share, 'paid')
      // the war takes the win and the choice, each once
      const choice = g.g.OPS[id].choices[end].aim, gain = g.g.OPS[id].win.aim, after = g.g.warGet(g.s).aim
      Object.keys(after).forEach(h => assert.strictEqual(after[h], Math.max(0, Math.min(100, war[h] + (gain[h] || 0) + (choice[h] || 0))), `${end}: the aim of ${h}`))
      tidy(g, places)
      assert.deepStrictEqual(barrels(g), [], 'barrels left')
      clean(g)
      // once more: free to play, no second pay, the war unmoved
      const then = JSON.stringify(g.g.warGet(g.s).aim)
      start(g, id, way)
      finish(g, end)
      if (history(g).won) {
        assert.strictEqual(g.P[0].pay, share, 'paid twice')
        assert.strictEqual(JSON.stringify(g.g.warGet(g.s).aim), then, 'war moved twice')
      }
      clean(g)
    })
  }))
})
function require_ways(id) { return game(0).g.OPS[id].ways }

test('each end has its own last step', () => {
  MISSIONS.forEach((id, n) => {
    const last = ENDS[id].map((end, e) => {
      const g = game(300 + n * 4 + e)
      start(g, id, Object.keys(g.g.OPS[id].ways)[0])
      toPuzzle(g)
      play(g, end)
      if (!run(g)) return 'lost'
      return step(g).id + ':' + run(g).flags.join()
    })
    assert.notStrictEqual(last[0].split(':')[1], last[1].split(':')[1], id)
  })
})

// ---------- failure, then another try ----------
const FAIL = {
  wr_nursery: g => {
    for (let i = 0; i < 40 && run(g); i++) {
      const st = run(g).wr.game
      if (st.level.some(l => l > 0) && st.water % 2) press(g, 3, 'drain', st.level.findIndex(l => l > 0))
      else if (st.water >= 2) press(g, 0, 'open', 0)
      else press(g, 3, 'drain', st.level.findIndex(l => l > 0))
    }
  },
  wr_weights: g => {
    const bad = run(g).wr.game.bad
    press(g, 2, 'pick', (bad + 1) % 9)
    press(g, 2, 'accuse', 'heavy')
  },
  wr_truce: g => {
    for (let n = 0; n < 40 && run(g); n++) {
      const st = run(g).wr.game
      const order = g.g.wrPerms(g.g.wrRange(5)).filter(o => g.g.wrLine(st.ours, st.theirs, st.margin, o) < 4)[0]
      const stop = g.g.wrLine(st.ours, st.theirs, st.margin, order)
      order.slice(st.called.length, stop + 1).forEach(i => { if (run(g)) press(g, i, 'call', i) })
    }
  },
  wr_supper: g => { for (let i = 0; i < 3; i++) press(g, 0, 'serve', '') },
  wr_bazaar: g => { for (let i = 0; i < 12 && run(g); i++) press(g, 0, 'pass', '') },
  wr_liftoff: g => { for (let i = 0; i < 3; i++) press(g, 3, 'takeoff', '') }
}
MISSIONS.forEach((id, n) => {
  test(id + ': it can be lost, nothing stays, and it can be tried again', () => {
    const g = game(400 + n)
    start(g, id, Object.keys(g.g.OPS[id].ways)[1])
    toPuzzle(g)
    const places = [Object.assign({}, run(g).places.post), Object.assign({}, place(g))]
    FAIL[id](g)
    assert(!run(g), 'still running')
    assert(!history(g).won)
    assert(!g.P[0].pay, 'paid for a defeat')
    tidy(g, places)
    assert.deepStrictEqual(barrels(g), [])
    start(g, id, Object.keys(g.g.OPS[id].ways)[1])
    finish(g, ENDS[id][0])
    retry(g, id, 'force', ENDS[id][0])
    assert(history(g).won)
    assert.strictEqual(g.P[0].pay, g.g.opsPay(id, 1))
    clean(g)
  })
})

// ---------- two players, a restart, a disconnection ----------
MISSIONS.forEach((id, n) => {
  test(id + ': two players, a restart and a player who leaves in the middle', () => {
    const g = game(500 + n, 2), pay = []
    start(g, id, Object.keys(g.g.OPS[id].ways)[0])
    assert.strictEqual(run(g).n, 2)
    toPuzzle(g)
    // the second player reads and acts too
    look(g, 0, g.P[1])
    const before = JSON.stringify(run(g).wr)
    up(g)
    wait(g, 6)
    assert.strictEqual(JSON.stringify(run(g).wr), before, 'the puzzle is not kept')
    look(g, 0, g.P[1])
    const gone = g.g.WR && g.w.players.splice(1, 1)[0]
    wait(g, 6)
    assert.strictEqual(JSON.stringify(run(g).wr), before)
    g.w.players.push(gone)
    finish(g, ENDS[id][1])
    retry(g, id, 'toll', ENDS[id][1])
    assert(history(g).won)
    const share = Math.floor(g.g.opsPay(id, 2) / 2)
    g.P.forEach(p => pay.push(p.pay))
    assert.deepStrictEqual(pay, [share, share], 'one pay each')
    clean(g)
  })
})

test('the stations of a player are not ours to take, and theirs cannot be broken', () => {
  const g = game(600)
  start(g, 'wr_weights', 'clerk')
  toPuzzle(g)
  const m = run(g).wr.marks[0], at = Object.assign({}, place(g))
  let cancelled = false
  g.api.fire('BlockEvents.broken', { server: g.s, player: g.P[0], cancel: () => { cancelled = true }, block: { id: 'minecraft:barrel', level: g.P[0].level, x: m[0], y: m[1], z: m[2] } })
  assert(cancelled, 'a station can be broken')
  // lost to a piston: it comes back
  delete g.w.blocks[m.join()]
  wait(g, 12)
  assert(g.w.blocks[m.join()], 'the station is not back')
  // something put in it: the barrel stays at the end
  g.w.blocks[m.join()].box.slots[0] = { id: 'minecraft:diamond', n: 1 }
  g.keeps = true
  solveScales(g, 'cover')
  wait(g, 4)
  finish(g, 'cover')
  tidy(g, [at])
  assert.deepStrictEqual(barrels(g), [m.join()])
  clean(g)
})

test('a barrel with something in it is not taken away', () => {
  const g = game(602)
  start(g, 'wr_weights', 'clerk')
  toPuzzle(g)
  const marks = run(g).wr.marks.map(m => m.slice())
  g.w.blocks[marks[0].join()].box.slots[0] = { id: 'minecraft:diamond', n: 1 }
  // closed before the station had time to move away
  g.g.wrTake(g.s, run(g))
  assert.deepStrictEqual(barrels(g), [marks[0].join()])
  // and while the step runs, the station moves one block up and leaves the barrel
  const h = game(603)
  start(h, 'wr_weights', 'clerk')
  toPuzzle(h)
  const m = run(h).wr.marks[0].slice()
  h.w.blocks[m.join()].box.slots[0] = { id: 'minecraft:diamond', n: 1 }
  wait(h, 12)
  assert.strictEqual(run(h).wr.marks[0][1], m[1] + 1, 'the station has not moved')
  assert(h.w.blocks[m.join()].box.slots[0], 'the barrel was taken')
  clean(g)
  clean(h)
})

test('a station answers only near by, and only during its step', () => {
  const g = game(601)
  start(g, 'wr_supper', 'larder')
  toPuzzle(g)
  const m = run(g).wr.marks[0]
  g.P[0].x = m[0] + 30
  const before = JSON.stringify(run(g).wr)
  wrCmd(g, g.P[0], 0, 'serve', '')
  assert.strictEqual(JSON.stringify(run(g).wr), before, 'served from afar')
  finish(g, 'heir')
  wrCmd(g, g.P[0], 0, 'serve', '')
  assert(g.P[0].told.indexOf('op.nothing') >= 0)
  clean(g)
})

test('a careful buyer wins the auction most of the time', () => {
  let won = 0
  for (let i = 0; i < 40; i++) {
    const g = game(700 + i)
    start(g, 'wr_bazaar', 'toll')
    toPuzzle(g)
    solveAuction(g, 'sell')
    if (run(g) && step(g).kind != 'wr_auction') won++
    clean(g)
  }
  console.log('auction won by a careful buyer: ' + won + ' of 40')
  assert(won >= 28, String(won))
})

console.log(done + ' tests of the written missions passed')
