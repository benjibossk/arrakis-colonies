// The rules of the crossings, off the game: every road on many seeds and packs can be finished, no puzzle is a guess,
// nothing pays twice, and the hours written in docs/HOURS.md are the ones computed here. node tools/test_crossing.js [-v]
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const file = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts', 'dune_crossing_engine.js')
const names = ['CRS', 'CRS_ITEMS', 'CRS_KIT', 'CRS_ROUTES', 'CRS_PROBLEMS', 'CRS_CLOTHS', 'CRS_STONES', 'CRS_QUIZ', 'CRS_ROPE', 'crsRandom', 'crsWeigh', 'crsCap', 'crsAdd', 'crsOpen', 'crsDraw', 'crsSwap', 'crsLoop',
  'crsSpot', 'crsAlong', 'crsStakes', 'crsClueTrue', 'crsHeaps', 'crsHeapTrue', 'crsQuestion', 'crsRockHigh', 'crsRock', 'crsLedges', 'crsRope', 'crsWays', 'crsWay', 'crsNow', 'crsLeg', 'crsRefuse', 'crsChoose',
  'crsTick', 'crsFail', 'crsLegPay', 'crsPay', 'crsPlan']
const E = vm.runInNewContext(fs.readFileSync(file, 'utf8') + '\n;({' + names.join(',') + '})', { Math, Object, console })
const plain = x => JSON.parse(JSON.stringify(x))
let failed = 0
function test(name, fn) { try { fn(); console.log('ok   ' + name) } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.stack.split('\n').slice(0, 5).join('\n     ')) } }
const ROUTES = Object.keys(E.CRS_ROUTES), KINDS = Object.keys(E.CRS_PROBLEMS)
const newRun = (id, seed, kit) => ({ id, seed, list: E.crsDraw(id, seed), i: 0, kit: Object.assign({}, kit), done: [] })

test('nine roads, nine problems, each with three ways and one that asks for no item', () => {
  assert.strictEqual(ROUTES.length, 9)
  assert.strictEqual(KINDS.length, 9)
  KINDS.forEach(k => {
    const ways = Object.values(E.CRS_PROBLEMS[k].ways)
    assert.strictEqual(ways.length, 3)
    assert.ok(ways.some(w => !w.need), k)
    ways.filter(w => !w.need).forEach(w => assert.ok(w.water || w.acts.length, k + ' has a free way'))
    ways.filter(w => w.need).forEach(w => assert.ok(E.CRS_ITEMS[w.need[0]] && ['use', 'keep'].includes(w.need[2])))
    // the way that does the most pays the most
    assert.ok(Math.max(...ways.filter(w => !w.need).map(w => w.pay)) >= Math.max(...ways.filter(w => w.need).map(w => w.pay)) || k == 'wounded')
  })
  ROUTES.forEach(id => { assert.strictEqual(new Set(E.CRS_ROUTES[id].sure).size, 2); assert.ok(!E.CRS_ROUTES[id].ban || E.CRS_ITEMS[E.CRS_ROUTES[id].ban]) })
})
test('the draw: five different problems, the two announced among them, every one seen on every road', () => {
  ROUTES.forEach(id => {
    const seen = new Set()
    for (let s = 1; s <= 400; s++) {
      const list = E.crsDraw(id, s * 7919)
      assert.strictEqual(new Set(list).size, 5)
      E.CRS_ROUTES[id].sure.forEach(k => assert.ok(list.includes(k)))
      list.forEach(k => seen.add(k))
      assert.deepStrictEqual(plain(list), plain(E.crsDraw(id, s * 7919)))
      for (let i = 0; i < 5; i++) if (!['storm', 'drum'].includes(list[i])) {
        const swapped = E.crsSwap(list, i)
        assert.ok(['storm', 'drum'].includes(swapped[i]) && swapped[i] != swapped[i - 1])
      }
    }
    assert.strictEqual(seen.size, 9, id)
  })
})
test('the pack: no pack holds everything, two fair packs differ, a fremkit saves weight, the belt is free', () => {
  const all = Object.values(E.CRS_ITEMS).map(i => ({ id: i.id, n: i.per }))
  ROUTES.forEach(id => { for (let n = 1; n <= 4; n++) assert.ok(E.crsWeigh(all).weight > E.crsCap(id, n), id) })
  const belt = [1, 2, 3, 4].map(i => ({ id: 'x:' + i, n: 1 }))
  assert.strictEqual(E.crsWeigh(belt).weight, 0)
  assert.strictEqual(E.crsWeigh(belt.concat([{ id: 'x:5', n: 64 }])).weight, 1)
  const kit = E.crsWeigh([{ id: 'dune:fremkit', n: 1 }])
  assert.strictEqual(kit.weight, 6)
  assert.deepStrictEqual(plain(kit.have), { tent: 1, water: 2, thumper: 1, compass: 1 })
  assert.strictEqual(E.crsWeigh([{ id: 'dune:solari', n: 41 }]).weight, 2)
  assert.strictEqual(E.crsWeigh([{ id: 'dune:solari', n: 30 }, { id: 'dune:solari', n: 10 }]).weight, 1)
})
test('the loop: every leg under 150 blocks, back where it began', () => {
  ROUTES.forEach(id => {
    for (let t = 0; t < 12; t++) for (const spin of [1, -1]) {
      const p = E.crsLoop(100.5, -300.5, E.CRS_ROUTES[id].side, t * Math.PI / 6, spin)
      assert.strictEqual(p.length, 6)
      for (let i = 0; i < 5; i++) { const d = Math.hypot(p[i][0] - p[i + 1][0], p[i][1] - p[i + 1][1]); assert.ok(d < 150 && d > 85, d) }
      assert.deepStrictEqual(plain(p[0]), plain(p[5]))
    }
  })
  assert.ok(Math.abs(E.crsAlong([0, 0], [100, 0], 60, 30) - 0.6) < 1e-9)
  assert.deepStrictEqual(plain(E.crsSpot([0, 0], [100, 0], 0.5, 20)), [50, 20])
})
test('the stakes: one answer, no idle clue, no clue that gives it alone', () => {
  const where = [0, 0, 0, 0]
  for (let s = 1; s <= 5000; s++) {
    const b = E.crsStakes(s * 101 + 3), fits = cl => [0, 1, 2, 3].filter(i => cl.every(c => E.crsClueTrue(c, b.cloths, b.lit, i)))
    assert.deepStrictEqual(plain(fits(b.clues)), [b.right])
    assert.ok(b.clues.length >= 2 && b.clues.length <= 4, b.clues.length)
    if (b.clues.length > 2) b.clues.forEach((c, k) => assert.ok(fits(b.clues.filter((x, j) => j != k)).length > 1))
    b.clues.forEach(c => assert.ok(fits([c]).length > 1, 'one clue is enough'))
    where[b.right]++
  }
  assert.ok(Math.min(...where) > 900, where.join())
})
test('the heaps: one answer, all three stones needed, nothing on a line', () => {
  let spare = 0
  const where = [0, 0, 0, 0, 0]
  for (let s = 1; s <= 2000; s++) {
    const b = E.crsHeaps(s * 7 + 1), fits = b.heaps.filter(h => b.clues.every((c, k) => E.crsHeapTrue(c, E.CRS_STONES[k], h)))
    assert.strictEqual(fits.length, 1)
    assert.strictEqual(b.heaps.indexOf(fits[0]), b.right)
    b.heaps.forEach(h => E.CRS_STONES.forEach(o => assert.ok(Math.hypot(h[0] - o[0], h[1] - o[1]) >= 4)))
    if (b.heaps[0][0] == -10 && b.heaps[0][1] == -8 && b.right == 2) spare++
    where[b.right]++
  }
  assert.ok(spare < 20, 'spare heaps too often: ' + spare)
  assert.ok(Math.min(...where) > 250, where.join())
})
test('the questions: never the same twice in a leg, the answer among three', () => {
  for (let s = 1; s < 300; s++) {
    assert.strictEqual(new Set([0, 1, 2].map(n => E.crsQuestion(s, n).ask)).size, 3)
    for (let n = 0; n < 6; n++) { const q = E.crsQuestion(s, n); assert.ok(q.opts.length == 3 && q.right >= 0 && E.CRS_QUIZ.some(x => x[0] == q.ask && x[1] == q.opts[q.right])) }
  }
})
test('the rock: the ledges can be jumped, nothing hangs over a head, the rope touches no ledge', () => {
  for (const tier of [1, 2, 3]) for (const low of [-3, -1, 0]) {
    const high = E.crsRockHigh(tier), rock = E.crsRock(high, low), steps = E.crsLedges(high, low), rope = E.crsRope(high, low)
    const solid = new Set(rock.concat(steps).map(String))
    assert.strictEqual(solid.size, rock.length + steps.length)
    steps.forEach((b, i) => {
      for (let h = 1; h <= 3; h++) assert.ok(!solid.has([b[0], b[1] + h, b[2]].join()), 'no room above a ledge')
      if (i) { const a = steps[i - 1]; assert.strictEqual(b[1] - a[1], 1); assert.ok(Math.hypot(a[0] - b[0], a[2] - b[2]) <= 2.01) }
    })
    const last = steps[steps.length - 1]
    assert.strictEqual(last[1], high - 2)
    assert.ok(Math.max(Math.abs(last[0]), Math.abs(last[2])) == 3)
    rope.forEach(b => { assert.ok(!solid.has(b.join())); assert.ok(solid.has([b[0], b[1], b[2] + 1].join()), 'a ladder on nothing') })
    assert.ok(rock.length < 260)
  }
})

// ---------- a player who only gives facts ----------
const good = { goal: false, top: true, near: () => true, past: () => true, len: 100, covered: () => true, loud: 0, band: true, foes: 0, spotted: false, mate: 'goal', picked: 'right', aimed: true, hot: true, still: true, said: 'right' }
const poor = { goal: false, top: false, near: () => false, past: () => false, len: 100, covered: () => false, loud: 2, band: true, foes: 3, spotted: true, mate: 'gone', picked: 'wrong', aimed: false, hot: false, still: false, said: 'wrong' }
// plays a leg to its solution; gives the seconds it took
function play(run, way, facts) {
  E.crsChoose(run, run.leg, way)
  let sec = 0
  while (!run.leg.solved) {
    assert.ok(++sec < 400, 'stuck: ' + run.leg.kind + '.' + way)
    E.crsTick(run, facts)
  }
  return sec
}
function close(run) { run.done.push({ kind: run.leg.kind, way: run.leg.way, pay: E.crsLegPay(run.leg) }); run.i++ }

test('every road, seed and pack: never a dead end, whatever is carried', () => {
  const random = E.crsRandom(99)
  let n = 0
  ROUTES.forEach(id => {
    for (let s = 1; s <= 300; s++) {
      const kit = {}
      Object.keys(E.CRS_ITEMS).forEach(k => { if (random() < 0.35) kit[k] = E.CRS_ITEMS[k].per * Math.ceil(random() * 2) })
      if (s % 10 == 0) Object.keys(kit).forEach(k => delete kit[k])
      for (const facts of [Object.assign({}, good, { goal: true }), poor]) {
        const run = newRun(id, s * 31, kit)
        run.list.forEach((kind, i) => {
          run.leg = E.crsLeg(kind, s * 31 + i)
          const open = E.crsWays(kind).filter(w => !E.crsRefuse(run, run.leg, w, 99))
          assert.ok(open.some(w => !E.CRS_PROBLEMS[kind].ways[w].need), 'no way without an item')
          const way = open[Math.floor(random() * open.length)]
          // only the acts which cannot be failed (climb, walk, stay, kill) wait for the player as long as needed
          if (facts === poor && E.CRS_PROBLEMS[kind].ways[way].acts.some(a => ['top', 'go', 'stay', 'find', 'aim', 'kill'].includes(a.do))) play(run, way, Object.assign({}, good, { goal: true }))
          else play(run, way, facts)
          close(run)
        })
        Object.values(run.kit).forEach(v => assert.ok(v >= 0))
        assert.strictEqual(run.done.length, 5)
        assert.ok(E.crsPay(run, {}).all >= E.CRS.finish)
        n++
      }
    }
  })
  console.log('     ' + n + ' crossings finished')
})
test('a way is paid once: failing or coming back to it costs no second item, and no item is spent that is not there', () => {
  const run = newRun('pan', 5, { thumper: 1 })
  run.leg = E.crsLeg('drum', 5)
  assert.deepStrictEqual(plain(E.crsChoose(run, run.leg, 'thumper')), { use: 1, water: 0 })
  assert.strictEqual(run.kit.thumper, 0)
  assert.deepStrictEqual(plain(E.crsChoose(run, run.leg, 'step')), { use: 0, water: 2 })
  assert.strictEqual(E.crsRefuse(run, run.leg, 'thumper', 0), null)
  assert.deepStrictEqual(plain(E.crsChoose(run, run.leg, 'thumper')), { use: 0, water: 0 })
  assert.strictEqual(E.crsRefuse(newRun('drums', 5, { thumper: 1 }), E.crsLeg('drum', 1), 'thumper', 9), 'ban')
  assert.strictEqual(E.crsRefuse(newRun('pan', 5, { thumper: 1 }), E.crsLeg('drum', 1), 'thumper', 0), 'item')
  assert.strictEqual(E.crsRefuse(newRun('pan', 5, {}), E.crsLeg('drum', 1), 'thumper', 9), 'item')
})
test('failing: half the pay once or twice, nothing the third time, the road goes on', () => {
  const run = newRun('pan', 5, {})
  run.leg = E.crsLeg('cache', 5)
  E.crsChoose(run, run.leg, 'stones')
  assert.strictEqual(E.crsTick(run, poor), 'fail')
  assert.strictEqual(E.crsTick(run, good), 'solved')
  assert.strictEqual(E.crsLegPay(run.leg), 10)
  run.leg = E.crsLeg('cache', 5)
  E.crsChoose(run, run.leg, 'stones')
  assert.deepStrictEqual([1, 2, 3].map(() => E.crsTick(run, poor)), ['fail', 'fail', 'through'])
  assert.strictEqual(E.crsLegPay(run.leg), 0)
  run.leg = E.crsLeg('storm', 5)
  play(run, 'dig', poor)
  assert.strictEqual(E.crsLegPay(run.leg), 10)
  run.leg = E.crsLeg('wounded', 5)
  play(run, 'slow', poor)
  assert.strictEqual(E.crsLegPay(run.leg), 0)
})
test('a leg is saved and read again at any second', () => {
  KINDS.forEach(kind => E.crsWays(kind).forEach(way => {
    let run = newRun('pan', 9, { water: 9, rope: 1, glass: 1, compass: 1, tent: 1, thumper: 1, bandage: 1, leather: 2, spice: 4, coin: 40 }), sec = 0
    run.leg = E.crsLeg(kind, 9)
    E.crsChoose(run, run.leg, way)
    while (!run.leg.solved) { run = plain(run); E.crsTick(run, Object.assign({}, good, { goal: true })); assert.ok(++sec < 200) }
    assert.strictEqual(E.crsLegPay(run.leg), E.CRS_PROBLEMS[kind].ways[way].pay)
  }))
})
test('pay and hours: under 400 solari an hour, and the table of docs/HOURS.md', () => {
  let min = 0, best = 0
  ROUTES.forEach(id => {
    const plan = E.crsPlan(id)
    assert.ok(plan > 20 && plan < 30, id + ' ' + plan)
    min += plan
    best += 5 * 20 + E.CRS.finish
  })
  const ways = KINDS.reduce((s, k) => s + E.crsWays(k).length, 0)
  best += ways * E.CRS.fresh
  assert.strictEqual(ways, 27)
  assert.ok(best / (min / 60) <= 400, best / (min / 60))
  const hours = n => (min / 9 * n / 60)
  console.log('     planned ' + ROUTES.map(id => id + ' ' + E.crsPlan(id).toFixed(1)).join(', '))
  console.log('     nine: ' + hours(9).toFixed(2) + ' h planned; most solari ' + best + ' (' + Math.round(best / hours(9)) + ' an hour)')
  ;[['explorer', 9], ['fighter', 6], ['trader', 3], ['builder', 2]].forEach(x => console.log('     ' + x[0] + ' ' + x[1] + ' crossings: low ' + (hours(x[1]) / 4).toFixed(2) + ' h, probable ' + (hours(x[1]) / 2).toFixed(2) + ' h'))
})
process.exit(failed ? 1 : 0)
