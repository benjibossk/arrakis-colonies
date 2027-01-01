// Rules of the great battle (dune_battle_engine.js), played many times with several seeds.
const fs = require('fs')
const path = require('path')
const vm = require('vm')

const dir = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')
const ctx = vm.createContext({ Math, Object, JSON })
vm.runInContext(fs.readFileSync(path.join(dir, 'dune_battle_engine.js'), 'utf8') +
  ';this.api={battleScale,battleNeeds,battleCap,battleGovern,battleGovernNew,battleSplit,battleNew,battleStep,battleOrder,' +
  'battleLoss,battleKill,battleSilence,battleDefuse,battleHurt,battleForecast,battleAfter,battleGated,battleCeiling,battleOurs,' +
  'battleArmy,battleHeld,battleFoeLeft,battleFinish,battleRaise,battlePrepared,BATTLE_END}', ctx)
const E = ctx.api

let failed = 0
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL ' + what) } }

// what n players do in a battle: each one fights in a sector, one serves a gun, one is a sapper
function play(b, n, rnd) {
  for (let i = 0; i < 3; i++) b.sectors[i].players = 0
  for (let p = 0; p < n; p++) {
    const i = (p + Math.floor(b.t / 300)) % 3
    b.sectors[i].players++
    if (rnd() < 0.15) E.battleKill(b, i)                     // about one enemy a minute
    if (b.boss && rnd() < 0.5) E.battleHurt(b, 8)
  }
  if (b.phase == 'guns' && rnd() < 0.03 * Math.min(2, n)) E.battleSilence(b)
  if (b.charges.length && rnd() < 0.12 * Math.min(3, n)) E.battleDefuse(b)
}
const seeded = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647

// kind: full (supplied, all companies raised), dry (empty depot), lazy (supplied, no company raised),
// half (half of the goods and of the companies), alone (no soldier)
function run(n, kind, seed, diff) {
  const t = E.battleScale(n)
  const need = E.battleNeeds(n, diff || 'standard'), stock = {}
  if (kind != 'dry') Object.keys(need).forEach(k => { stock[k] = Math.floor(need[k] * (kind == 'half' ? 0.5 : 1)) })
  const b = E.battleNew({ n: n, b: n, diff: diff || 'standard', seed: seed * 977 + 13, raised: Math.round(t.raise * ({ full: 1, half: 0.5 }[kind] || 0)), stock: stock, noArmy: kind == 'alone' })
  const rnd = seeded(seed * 31 + n)
  let guard = 0
  while (!b.result && guard++ < 400) {
    E.battleStep(b)
    play(b, n, rnd)
    check(E.battleArmy(b) <= b.army && E.battleFoeLeft(b) <= b.foeStart, 'numbers only go down')
  }
  return b
}
const median = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)]
function series(n, kind, count, diff) {
  let won = 0, times = []
  for (let seed = 1; seed <= count; seed++) {
    const b = run(n, kind, seed, diff)
    check(b.result == 'won' || b.result == 'lost', 'a battle ends: ' + b.result)
    if (b.result == 'won') won++
    times.push(b.t / 60)
  }
  return { rate: won / count, time: median(times), max: Math.max.apply(null, times) }
}

// 1, 4 and 8 players. The battle is lost without the work of the players, and won by those who prepare it.
const table = {}
const pc = x => Math.round(x * 100)
;[1, 4, 8].forEach(n => {
  const r = table[n] = { full: series(n, 'full', 200), half: series(n, 'half', 200), lazy: series(n, 'lazy', 100),
    dry: series(n, 'dry', 20), alone: series(n, 'alone', 7) }
  console.log(`${n} players: full preparation ${pc(r.full.rate)} % won, median ${r.full.time.toFixed(0)} min; ` +
    `half ${pc(r.half.rate)} %, ${r.half.time.toFixed(0)} min; no company raised ${pc(r.lazy.rate)} %; empty depot ${pc(r.dry.rate)} %; ` +
    `no soldier ${pc(r.alone.rate)} %`)
  check(r.alone.rate == 0, `${n}: players without soldiers never win`)
  check(r.lazy.rate <= 0.1, `${n}: no company raised, at most one battle in ten`)
  check(r.dry.rate <= 0.1, `${n}: an empty depot loses`)
  check(r.half.rate >= 0.4 && r.half.rate <= 0.7, `${n}: half of the work is a gamble`)
  check(r.full.rate >= 0.85 && r.full.rate <= 0.95, `${n}: full preparation nearly always wins`)
  ;['full', 'half'].forEach(k => check(r[k].time >= 25 && r[k].time <= 40 && r[k].max <= 45, `${n}: 25 to 40 minutes (${k})`))
})
;['full', 'half', 'lazy'].forEach(k => {
  const rates = [1, 4, 8].map(n => table[n][k].rate)
  check(Math.max.apply(null, rates) - Math.min.apply(null, rates) < 0.15, `the number of players does not decide (${k})`)
})
check([1, 4, 8].every(n => series(n, 'lazy', 60, 'story').rate <= 0.1), 'the easy setting needs companies too')
check(series(4, 'full', 30, 'story').rate >= series(4, 'full', 30, 'harsh').rate, 'harsh is not easier than story')

// difficulty
check(E.battleScale(1).army == 120 && E.battleScale(8).army == 200 && E.battleScale(1).raise == 36 && E.battleScale(8).raise == 144, 'table of the plan')
check(E.battleScale(3).army == 155 && E.battleScale(6).guns == 4 && E.battleScale(20).army == 200, 'other numbers are interpolated')

// the cap of real soldiers and the governor
check(E.battleCap(0) == 120 && E.battleCap(40) == 40 && E.battleCap(5000) == 120, 'one setting')
const b = E.battleNew({ n: 8, raised: 144, stock: E.battleNeeds(8, 'standard'), seed: 5 })
for (const limit of [120, 40, 9, 0]) {
  const shown = E.battleSplit(b, [true, true, true], limit).reduce((s, w) => s + w.ours + w.foe, 0)
  check(shown <= limit, 'never more real soldiers than the limit ' + limit + ' (' + shown + ')')
}
check(E.battleSplit(b, [false, false, false], 120).every(w => !w.ours && !w.foe), 'no witness, no soldier')
const g = E.battleGovernNew(120)
for (let i = 0; i < 12; i++) E.battleGovern(g, 55, 120)
check(g.limit < 120 && g.think && g.wait && !g.abort, 'a slow server gets fewer soldiers')
const low = g.limit
for (let i = 0; i < 100; i++) E.battleGovern(g, 20, 120)
check(g.limit > low && g.limit <= 120, 'and more again, up to the cap')
for (let i = 0; i < 10; i++) E.battleGovern(g, 80, 120)
check(g.abort, 'far too slow: finished in figures')

// restart: the figures are all there is, a battle saved and read again ends
const half = E.battleNew({ n: 4, raised: 96, stock: E.battleNeeds(4, 'standard'), seed: 9 })
for (let i = 0; i < 100; i++) E.battleStep(half)
const back = JSON.parse(JSON.stringify(half))
check(E.battleFinish(back) != '', 'a saved battle goes on')

// orders: only soldiers who hold or attack keep posts; an attack costs powder
const o = E.battleNew({ n: 1, raised: 36, stock: E.battleNeeds(1, 'standard'), seed: 3 })
const powder = o.stock.powder, held = E.battleHeld(o)
o.companies.forEach(c => E.battleOrder(o, c.id, 'follow', undefined, 'p'))
check(held >= 4 && E.battleHeld(o) == 0, 'companies that follow hold nothing')
check(E.battleOrder(o, 1, 'attack', 0, 'p') == '' && o.stock.powder < powder, 'an attack costs ammunition')
o.stock.powder = 0
check(E.battleOrder(o, 2, 'attack', 0, 'p') == 'powder', 'no powder, no attack')
check(E.battleForecast(E.battleNew({ n: 1, noArmy: true }), 0) == 'breaks', 'an empty sector breaks')

// soldiers raised during the battle join a company of the reserve and count as work done
const late = E.battleNew({ n: 4, stock: E.battleNeeds(4, 'standard'), seed: 11 }), before = E.battleArmy(late)
for (let i = 0; i < 96; i++) E.battleRaise(late, 1)
check(E.battleArmy(late) == before + 96 && E.battlePrepared(late) == 1 && late.companies.every(c => c.n <= 12), 'late soldiers')

// after a defeat: half of the stock, the lines, a free company
const d = run(4, 'alone', 2)
d.stock.bread = 41
const after = E.battleAfter(d)
check(d.result == 'lost' && after.stock.bread == 20 && after.free == 1 && after.lines.every(l => l >= 0), 'a defeat is a delay')

// the end of the story
const gate = E.battleGated({ atreides: 30, harkonnen: 15, bene_gesserit: 30, corrino: 30 }, 30, { corrino: true })
check(gate.join() == 'atreides', 'the gauge stops for a House that is played and has not won its battle')
check(E.battleCeiling({ gate: gate }, 'atreides') == 95 && E.battleCeiling({ gate: gate }, 'harkonnen') == 100 && E.battleCeiling({}, 'atreides') == 100, 'ceiling')

// the war engine keeps the ceiling
const war = vm.createContext({ Math, Object, JSON })
vm.runInContext(['dune_war_engine.js', 'dune_battle_engine.js'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join(';\n') + ';this.api={warNew,warAim}', war)
const st = war.api.warNew()
st.gate = ['atreides']
war.api.warAim(st, 'atreides', 200)
war.api.warAim(st, 'harkonnen', 200)
check(st.aim.atreides == 95 && st.aim.harkonnen == 100, 'the war gauge stops at 95')

// a loaned vehicle arrives whole: the mod gives it the health of its kind, the summon never writes one
const lend = fs.readFileSync(path.join(dir, 'dune_battle.js'), 'utf8').match(/function battleLend[\s\S]*?\n}/)[0]
check(/summon dune_vehicles:/.test(lend) && !/Health/.test(lend), 'no health forced on a loaned vehicle')

console.log(failed ? failed + ' checks failed' : 'battle: ok')
process.exit(failed ? 1 : 0)
