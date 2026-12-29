// The rules of the last fight for Rakis (dune_rakis_engine.js inside dune_fall_engine.js), and each defect put
// back must be caught. node tools/test_rakis_engine.js
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts')
const read = f => fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\r/g, '')
const NAMES = 'fallNew,fallSecond,fallCrate,fallNeed,fallPhase,rakisTier,FALL_LENGTH'
const SRC = { fall: read('dune_fall_engine.js'), rakis: read('dune_rakis_engine.js') }

function load(src) {
  const ctx = vm.createContext({ Math, JSON, Object, Array, Error })
  vm.runInContext(read('dune_battle_engine.js'), ctx)
  vm.runInContext(src.fall, ctx)
  vm.runInContext(src.rakis, ctx)
  return vm.runInContext(`({${NAMES}})`, ctx)
}
// good: crates carried, companies ordered, escorts, a hand on the cradle. Otherwise nobody does anything
function play(E, n, good, setup) {
  const b = E.fallNew('r', n, 0)
  const men = i => b.companies.reduce((s, c) => s + (c.sector == i ? c.n : 0), 0)
  while (!b.result && b.t < 2000) {
    if (good) {
      if (b.t % Math.round(45 / Math.min(n, 3)) == 0) { const q = E.fallNeed(b); if (q) E.fallCrate(b, q.good, q.sector) }
      if (b.t % 30 == 0) {
        b.sectors.forEach((c, i) => c.player = i == 1 || n > 2)
        b.companies.forEach(c => c.order = b.t < 960 && c.id <= 3 ? 'escort' : men(c.sector) > b.sectors[c.sector].foe * 1.2 ? 'attack' : 'hold')
      }
      b.rk.hand = true
    }
    if (setup) setup(b)
    E.fallSecond(b)
  }
  return b
}
function checks(E) {
  const bad = [], ok = (c, what) => { if (!c) bad.push(what) }
  ok(E.fallNew('z', 1, 0) === null, 'an unknown chapter is refused')
  for (const n of [1, 2, 4, 8]) {
    const g = play(E, n, true), l = play(E, n, false), at = n + ' players: '
    ok(g.t == E.FALL_LENGTH.r && g.result == 'over', at + 'it lasts its whole time (' + g.t + ' ' + g.result + ')')
    ok(g.rk.aboard && g.rk.ships == 4 && g.civ.safe == 60, at + 'effort saves all (' + [g.rk.aboard, g.rk.ships, g.civ.safe] + ')')
    ok(E.rakisTier(g) == 2, at + 'the best tier')
    ok(!l.rk.aboard && l.civ.safe < g.civ.safe && E.rakisTier(l) < 2, at + 'neglect costs (' + [l.rk.aboard, l.civ.safe, l.t] + ')')
    ok(g.civ.safe + g.civ.lost == 60, at + 'everyone is counted')
  }
  // a lost sector gets no ship away
  const c = play(E, 4, true, b => { if (b.t == 700) { b.sectors[0].lost = true } })
  ok(c.rk.ships == 3 && c.civ.safe == 40 && c.civ.lost == 20, 'the ship of a lost pad stays (' + [c.rk.ships, c.civ.safe] + ')')
  // the worm: without a hand or an escort the centre alone is not enough
  const alone = play(E, 1, false, b => b.sectors.forEach(s => s.foe = 0))
  ok(!alone.rk.aboard && alone.rk.haul > 0, 'the worm is not hauled by itself (' + alone.rk.haul + ')')
  ok(alone.civ.safe == 36 && alone.rk.ships == 3, 'families nobody helps come in part, and no worm ship (' + [alone.civ.safe, alone.rk.ships] + ')')
  ok(E.rakisTier({ civ: { safe: 30, total: 60 }, rk: { aboard: false, ships: 2 } }) == 0, 'half saved without the worm is the lowest')
  ok(E.fallPhase(E.fallNew('r', 1, 0)) == 'posts', 'phase')
  return bad
}
assert.deepStrictEqual(checks(load(SRC)), [])
const DEFECTS = [
  ['fall', 'an unknown chapter is taken', 'if (FALL_CHAPTERS.indexOf(ch) < 0) return null', ''],
  ['fall', 'the chapter never runs', "else if (b.ch == 'r') rakisChapter(b, ev)", "else if (b.ch == 'r') ev.length"],
  ['rakis', 'families come unhelped in full', 'helped ? RK_GROUP : RK_UNHELPED', 'RK_GROUP'],
  ['rakis', 'the ship of a lost pad leaves', 'if (b.sectors[i].lost) { b.civ.lost += n', 'if (false) { b.civ.lost += n'],
  ['rakis', 'the worm hauls itself', 'r.haul += 0.15 +', 'r.haul += 1 +'],
  ['rakis', 'the cradle hand counts for nothing', '(r.hand ? 0.25 : 0)', '0'],
  ['rakis', 'the worm ship leaves empty', '&& r.aboard) { r.ships++', ') { r.ships++'],
  ['rakis', 'the worm weighs nothing', '(b.rk.aboard ? 0.3 : 0)', '0.3']
]
const missed = DEFECTS.filter(d => {
  assert.strictEqual(SRC[d[0]].split(d[2]).length, 2, 'defect no longer fits: ' + d[1])
  const src = Object.assign({}, SRC, { [d[0]]: SRC[d[0]].replace(d[2], () => d[3]) })
  try { return !checks(load(src)).length } catch (err) { return false }
}).map(d => d[1])
assert.deepStrictEqual(missed, [], 'defects not caught')
console.log(`ok: rules of the last fight for Rakis, ${DEFECTS.length}/${DEFECTS.length} defects caught`)
