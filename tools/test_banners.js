// Rules of the call of the banners (dune_banners_engine.js), with the great battle they feed.
const fs = require('fs')
const path = require('path')
const vm = require('vm')

const dir = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')
const ctx = vm.createContext({ Math, Object, JSON })
const load = (file, more) => vm.runInContext(fs.readFileSync(path.join(dir, file), 'utf8') + (more || ''), ctx)
load('dune_battle_engine.js')
load('dune_banners_engine.js', ';this.api={lvbFloor,battleScale,battleNeeds,battleNew,battleStep,battleKill,battleSilence,battleDefuse,battleHurt,' +
  'battleArmy,battleReserve,battleFoeLeft,lvbNew,lvbHas,lvbHere,lvbSoldiers,lvbCall,lvbClock,lvbLeave,lvbEat,lvbFeed,lvbFought,' +
  'lvbColonySize,lvbVillageSize,lvbRested,lvbRestLeft,LVB_FIRST,LVB_NEXT,LVB_MEAL,LVB_FAMINE,LVB_GOING,LVB_REST}')
const E = ctx.api

let failed = 0
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL ' + what) } }

// sizes and trust
check(E.lvbColonySize(0) == 0 && E.lvbColonySize(1) == 6 && E.lvbColonySize(5) == 12 && E.lvbColonySize(9) == 12, 'a company by barracks level')
check(E.lvbVillageSize(true, 0) == 12 && E.lvbVillageSize(false, 39) == 0 && E.lvbVillageSize(false, 40) == 8 && E.lvbVillageSize(false, 70) == 10, 'a village sends by trust')
check(E.lvbRested({}, 'a', 5) && !E.lvbRested({ a: 5 }, 'a', 7) && E.lvbRestLeft({ a: 5 }, 'a', 6) == 2 && E.lvbRested({ a: 5 }, 'a', 8), 'a village rests three war days')

// a host of companies, all on the road
function host(sizes) {
  const h = E.lvbNew('atreides', ['me'])
  sizes.forEach((n, i) => E.lvbCall(h, i % 2 ? 'v:' + i : 'c' + i, 'n' + i, n, 10))
  return h
}
let h = host([12, 8, 6])
check(h.companies.length == 3 && !E.lvbCall(h, 'c0', 'again', 12, 10) && !E.lvbCall(h, 'x', 'none', 0, 10), 'one company a colony or village, none of nobody')
check(E.lvbClock(h, E.LVB_FIRST - 1).length == 0 && E.lvbSoldiers(h) == 0, 'nobody before the first minute')
check(E.lvbClock(h, 1).length == 1 && E.lvbSoldiers(h) == 12 && h.food == 10, 'the first arrives, with its rations')
check(E.lvbClock(h, E.LVB_NEXT - 1).length == 0 && E.lvbClock(h, 1).length == 1 && E.lvbClock(h, E.LVB_NEXT).length == 1, 'then one after another')

// food: only battle seconds, and the companies leave one by one, the last arrived first
const battle = (n, raised, seed) => E.battleNew({ n: n, b: n, seed: seed || 7, raised: raised, stock: E.battleNeeds(n, 'standard') })
let b = battle(1, 0)
E.lvbEat(h, b, 0)
check(h.food == 30 && h.coh == 100, 'no battle second, nothing eaten')
h.food = 1
let e = E.lvbEat(h, b, E.LVB_MEAL)
check(e.hungry && h.food == 0 && h.coh < 100 && !e.left, 'the store runs out before anybody leaves')
const gone = []
let times = []
for (let t = 0; t < 1200 && h.companies.length; t += 10) {
  e = E.lvbEat(h, b, 10)
  if (e.left) { gone.push(e.left.name); times.push(t) }
}
check(gone.join() == 'n2,n1,n0', 'the last arrived leaves first: ' + gone.join())
check(times.length == 3 && times[1] - times[0] == E.LVB_GOING && times[2] - times[1] == E.LVB_GOING, 'one by one: ' + times.join())
check(h.gone.length == 3 && !E.lvbCall(h, 'c0', 'again', 12, 10), 'a company that left does not come back')

// feeding: never above the army of the battle, raised first, then reliefs while the reserve is thin
for (const n of [1, 4, 8]) {
  const t = E.battleScale(n)
  b = battle(n, 0)
  h = host(Array(40).fill(12))
  E.lvbClock(h, 1e6)
  let joined = 0, k
  while ((k = E.lvbFeed(h, b)) > 0) joined += k
  check(E.battleArmy(b) == t.army && b.raised == joined && b.raised <= t.raise && h.relief == 0, `${n}: the host fills the army, no more (${E.battleArmy(b)})`)
  // half of the army falls: the companies fill it again
  b.companies.forEach(c => { c.n = Math.floor(c.n / 2) })
  while (E.lvbFeed(h, b) > 0) check(E.battleArmy(b) <= t.army, `${n}: never above the army`)
  check(b.raised <= t.raise && h.relief <= t.raise, `${n}: reliefs do not make soldiers hit harder, and are bounded`)
  check(h.companies.every(c => c.left >= 0 && c.sent + c.left == c.size), `${n}: no soldier appears from nowhere`)
  // a company that goes takes its soldiers still waiting behind
  const c = h.companies.filter(x => x.sent > 0).pop(), before = E.battleArmy(b), share = Math.floor(c.sent * before / b.army)
  b.companies[0].owner = 'me'
  const led = b.companies[0].n
  E.lvbLeave(h, b, c)
  check(E.battleArmy(b) == before - share && !h.companies.includes(c) && b.companies[0].n == led, `${n}: it leaves with its share of the living, not the soldiers of a player`)
}
h = host([12, 12])
E.lvbClock(h, 1e6)
E.lvbFeed(h, battle(1, 0))
check(E.lvbFought(h).length == 0, 'a colony does not rest')
h.companies[1].sent = 3
check(E.lvbFought(h).join() == '1', 'a village whose company fought rests')

// The battle with the banners, played as in test_battle.js
const seeded = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647
function play(b, n, rnd) {
  for (let i = 0; i < 3; i++) b.sectors[i].players = 0
  for (let p = 0; p < n; p++) {
    const i = (p + Math.floor(b.t / 300)) % 3
    b.sectors[i].players++
    if (rnd() < 0.15) E.battleKill(b, i)
    if (b.boss && rnd() < 0.5) E.battleHurt(b, 8)
  }
  if (b.phase == 'guns' && rnd() < 0.03 * Math.min(2, n)) E.battleSilence(b)
  if (b.charges.length && rnd() < 0.12 * Math.min(3, n)) E.battleDefuse(b)
}
// levy: share of the companies raised at the depot; sizes: the banners; fed: bread enough
function series(n, levy, sizes, fed, count) {
  let won = 0
  for (let seed = 1; seed <= count; seed++) {
    const b = battle(n, Math.round(E.battleScale(n).raise * levy), seed * 977 + 13), rnd = seeded(seed * 31 + n)
    const h = host(sizes)
    E.lvbClock(h, 1e6)
    h.food = fed ? 1000 : 0
    h.coh = fed ? 100 : 0
    let guard = 0
    while (!b.result && guard++ < 400) {
      E.battleStep(b)
      play(b, n, rnd)
      E.lvbEat(h, b, 10)
      for (let s = 0; s < 10; s++) E.lvbFeed(h, b)
      check(E.battleArmy(b) <= E.battleScale(n).army, 'the army of the battle is the ceiling')
    }
    if (b.result == 'won') won++
  }
  return Math.round(won * 100 / count)
}
const few = [10, 8], some = [12, 10, 10, 8], many = Array(24).fill(12)
for (const n of [1, 4, 8]) {
  const r = { none: series(n, 0, [], true, 200), few: series(n, 0, few, true, 200), some: series(n, 0, some, true, 200),
    many: series(n, 0, many, true, 200), hungry: series(n, 0, some, false, 200),
    levy: series(n, 1, [], true, 200), both: series(n, 1, many, true, 200) }
  console.log(`${n} players, % won: no banner ${r.none}; 2 villages ${r.few}; 4 companies ${r.some}; 24 companies ${r.many}, ` +
    `4 companies never fed ${r.hungry}; levy alone ${r.levy}; levy and 24 companies ${r.both}`)
  check(r.none <= 10, `${n}: without soldiers raised the battle is lost`)
  check(r.few <= r.some + 5 && r.some <= r.many + 5, `${n}: more banners help`)
  check(r.both >= r.levy - 2 && r.both <= 97, `${n}: the banners never make victory certain (${r.both})`)
  check(r.hungry < r.some - 10, `${n}: without bread the host goes, and it shows`)
}

// the camp stands at 96 under an arch from 104 to 108
const rock = (...spans) => y => spans.some(r => y >= r[0] && y <= r[1])
check(E.lvbFloor(96, 109, rock([0, 95], [104, 108])) === 96, 'under an arch: the floor of the camp, not the top')
check(E.lvbFloor(96, 109, rock([0, 97], [104, 108])) === 98, 'under an arch, two blocks higher')
check(E.lvbFloor(96, 93, rock([0, 92])) === 93, 'lower ground in the open')
check(E.lvbFloor(96, 120, rock([0, 119])) === 120, 'inside a cliff: its top')

console.log(failed ? failed + ' check(s) failed' : 'banners: ok')
process.exit(failed ? 1 : 0)
