// The rules of dune_fall_engine.js, and the proof that these checks catch what they claim to: each defect put
// back into the source below must make one of them fail. node tools/test_fall_engine.js
const fs = require('fs'), vm = require('vm'), path = require('path')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts')
const read = f => fs.readFileSync(path.join(DIR, f), 'utf8')
const NAMES = 'fallNew,fallSecond,fallOrder,fallLeft,fallCrate,fallNeed,fallKill,fallWorm,fallTier,fallFree,fallStorm,fallPhase,fallFoes,fallAt,battleOurs,battleArmy,FALL_ARMY,FALL_LENGTH'

function load(source) {
  const ctx = vm.createContext({ Math, JSON, Object, Array })
  vm.runInContext(read('dune_battle_engine.js'), ctx)
  vm.runInContext(source, ctx)
  return vm.runInContext(`({${NAMES}})`, ctx)
}

// a fight to its end. orders: the companies are moved and told to attack; log: a crate every so many seconds
function play(E, ch, n, free, orders, log) {
  const b = E.fallNew(ch, n, free)
  const men = i => b.companies.reduce((s, c) => s + (c.sector == i ? c.n : 0), 0)
  while (!b.result && b.t < 2000) {
    if (log && b.t % log == 0) { const q = E.fallNeed(b); if (q) E.fallCrate(b, q.good, q.sector) }
    if (orders && b.t % 30 == 0) {
      const open = [0, 1, 2].filter(i => !b.sectors[i].lost), gap = i => men(i) - b.sectors[i].foe
      b.sectors.forEach(c => c.player = false)
      open.sort((i, j) => gap(i) - gap(j))
      if (open.length) b.sectors[open[0]].player = true
      b.companies.forEach(c => { if (c.order != 'escort') c.order = men(c.sector) > b.sectors[c.sector].foe * 1.2 ? 'attack' : 'hold' })
      const far = open[open.length - 1]
      if (open.length > 1 && gap(far) - gap(open[0]) > 20) { const c = b.companies.filter(x => x.sector == far && x.n > 0)[0]; if (c) c.sector = open[0] }
    }
    if (orders) {
      if (b.t == 800) b.jacks = 3
      if (b.t == 965) b.companies.filter(c => c.n > 0).slice(0, 2).forEach(c => E.fallOrder(b, c.id, 'escort', 2))
      if (ch == 'c') for (let i = 0; i < 3; i++) if (b.t > 300 + 160 * i && !b.exits[i]) b.exits[i] = 10
      if (ch == 'b' && (b.t == 730 || b.t == 830 || b.t == 930)) E.fallWorm(b, [0, 1, 2].sort((i, j) => b.sectors[j].foe - b.sectors[i].foe)[0])
    }
    E.fallSecond(b)
    for (const c of b.companies) if (!(c.n >= 0)) throw new Error('a company of ' + c.n)
    for (const c of b.sectors) if (!(c.foe >= 0) || Object.values(c.stock).some(v => !(v >= 0))) throw new Error('a sector below nothing')
  }
  return b
}

function checks(E) {
  const bad = [], ok = (cond, what) => { if (!cond) bad.push(what) }
  for (const n of [1, 2, 4, 8]) {
    const solo = Math.round(45 / Math.min(n, 3))
    ok(E.fallNew('a', n).army == E.fallAt(E.FALL_ARMY, n), 'army of ' + n)
    // b: with no company saved, won by orders and crates, lost by either neglect
    const full = play(E, 'b', n, 0, true, solo)
    ok(full.result == 'won', 'b not winnable with logistics, ' + n + ' players (' + full.result + ', ' + E.fallFoes(full) + ' foes, ' + full.army + ')')
    ok(play(E, 'b', n, 0, false, 0).result == 'lost', 'b won by doing nothing, ' + n)
    ok(play(E, 'b', n, 0, true, 0).result == 'lost', 'b won with no crate carried, ' + n)
    ok(play(E, 'b', n, 4, true, 0).result == 'lost', 'b won by saved companies alone, ' + n)
    // a: never won, but what the players do counts
    const idle = play(E, 'a', n, 0, false, 0), good = play(E, 'a', n, 0, true, solo)
    ok(idle.result == 'over' && good.result == 'over', 'a must always end in the fall, ' + n)
    ok(E.fallTier(idle) == 0 && idle.civ.safe == 0, 'a: nobody saved by doing nothing, ' + n)
    ok(E.fallTier(good) >= 1 && good.civ.safe >= 40, 'a: a good defence saves people, ' + n + ' (' + good.civ.safe + ', ' + good.army + ')')
    ok(good.t == E.FALL_LENGTH.a, 'a: a good defence lasts to the end, ' + n)
    const c0 = play(E, 'c', n, 0, false, 0), c1 = play(E, 'c', n, 0, true, solo)
    ok(c0.result == 'over' && c1.result == 'over', 'c always ends, ' + n)
    ok(E.fallTier(c0) == 0 && c0.civ.safe == 0, 'c: nobody leaves unaided, ' + n)
    ok(E.fallTier(c1) == 2, 'c: all families saved, ' + n + ' (' + c1.civ.safe + ', ' + c1.army + ')')
  }
  ok(E.fallFree(0) == 0 && E.fallFree(1) == 2 && E.fallFree(2) == 4, 'free companies')
  ok(E.fallNew('b', 1, 4).army > E.fallNew('b', 1, 0).army, 'saved companies join b')

  // the Fremen reinforcements and the storm
  const b = E.fallNew('b', 1), start = b.army
  ok(start < 96 && b.reserve.reduce((s, r) => s + r[1], start) == 96, 'b: three waves keep the army whole')
  b.t = 419; ok(!E.fallStorm(b), 'no storm yet'); b.t = 420; ok(E.fallStorm(b), 'storm'); b.t = 1020; ok(!E.fallStorm(b), 'storm ends')

  // orders: a lost sector takes no company, a wrong order none
  const o = E.fallNew('a', 2)
  ok(E.fallOrder(o, 1, 'follow', 0, 'me') && o.companies[0].owner == 'me', 'follow')
  ok(!E.fallOrder(o, 99, 'hold', 0) && !E.fallOrder(o, 1, 'dance', 0) && !E.fallOrder(o, 1, 'hold', 3), 'bad order refused')
  o.sectors[2].lost = true
  ok(!E.fallOrder(o, 1, 'hold', 2), 'no order into a lost sector')
  E.fallLeft(o, 'me')
  ok(o.companies[0].order == 'hold' && o.companies[0].owner == '', 'a player gone: the company holds')

  // crates come out of the depot, never more than it has
  const d = E.fallNew('a', 1), had = d.depot.water
  ok(E.fallCrate(d, 'water', 0) == 24 && d.depot.water == had - 24 && d.sectors[0].stock.water == 32, 'a crate')
  d.depot.water = 5
  ok(E.fallCrate(d, 'water', 0) == 5 && d.depot.water == 0 && E.fallCrate(d, 'fuel', 0) == 0, 'an empty depot')

  // real kills lower the figures
  const k = E.fallNew('a', 1)
  k.sectors[0].foe = 3
  const army = k.army
  E.fallKill(k, 0, false); E.fallKill(k, 0, true)
  ok(k.sectors[0].foe == 2 && k.army == army - 1, 'kills counted')

  // worms: only in their hour, three times, in the retaking alone
  const w = E.fallNew('b', 1)
  w.sectors[0].foe = 40
  ok(E.fallWorm(w, 0) == 0, 'no worm before their hour')
  w.t = 800
  ok(E.fallWorm(w, 0) == 16 && w.sectors[0].foe == 24, 'a wave of worms')
  E.fallWorm(w, 0); E.fallWorm(w, 0)
  ok(E.fallWorm(w, 0) == 0, 'three waves at most')
  const wa = E.fallNew('a', 1); wa.t = 800; wa.sectors[0].foe = 40
  ok(E.fallWorm(wa, 0) == 0, 'no worm in the fall')

  const g = E.fallNew('a', 1); g.t = 1200; g.sectors[2].lost = true; E.fallSecond(g)
  ok(g.civ.safe == 0, 'no ornithopter through a lost gate')

  // the battle is stored as text
  const s = play(E, 'a', 1, 0, false, 0)
  ok(JSON.stringify(s).length < 6000, 'the state stays small')
  return bad
}

const source = read('dune_fall_engine.js')
const bad = checks(load(source))
bad.forEach(x => console.log('FAIL ' + x))

// each line: what is broken, the text replaced, its replacement
const DEFECTS = [
  ['crates give nothing', 'c.stock[good] += n', 'c.stock[good] += 0'],
  ['lacking powder costs nothing', "if (k == 'powder') hit *= 0.55", 'if (false) hit *= 1'],
  ['no good is ever consumed', 'c.stock[k] -= got', 'c.stock[k] -= 0'],
  ['the fall can be won', "} else if (b.t >= FALL_LENGTH[b.ch] ||", "} else if (b.ch == 'zz' && b.t >= FALL_LENGTH[b.ch] ||"],
  ['saved companies ignored', '+ (free || 0) * BATTLE_COMPANY', ''],
  ['the worms never stop', 'b.worms >= 3', 'b.worms >= 30'],
  ['worms out of their hour', 'b.t < 720 || b.t >= 1080', 'false'],
  ['no storm', "b.ch == 'b' && b.t >= 420 && b.t < 1020", 'false'],
  ['the guard never needs breaking', 'fallFoes(b) <= 12', 'true'],
  ['a lost sector takes orders', 'if (b.sectors[sector].lost) return false', ''],
  ['a player gone leaves the order', "if (c.order != 'hold') c.order = 'hold'; ", ''],
  ['ornithopters leave through a lost gate', ' && !b.sectors[2].lost', ''],
  ['kills not counted', 'c.foe = Math.max(0, c.foe - 1); return', 'return']
]
let caught = 0
for (const [what, from, to] of DEFECTS) {
  if (source.indexOf(from) < 0) { console.log('FAIL the defect "' + what + '" no longer finds its text'); bad.push(what); continue }
  let found = []
  try { found = checks(load(source.replace(from, to))) } catch (e) { found = [String(e)] }
  if (found.length) caught++
  else { console.log('FAIL not caught: ' + what); bad.push(what) }
}
console.log(bad.length ? bad.length + ' failed' : 'ok: rules of the three battles, ' + caught + '/' + DEFECTS.length + ' defects caught')
process.exit(bad.length ? 1 : 0)
