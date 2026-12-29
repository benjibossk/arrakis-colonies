// Plays the war of the Houses without Minecraft. node tools/test_war.js [games] [days] [--tune]
// Checks the rules and prints who wins, when, and how often lands change hands.
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert')
const src = fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_war_engine.js'), 'utf8')
const ctx = vm.createContext({ Math, Object, JSON })
vm.runInContext(src + ';this.api={warNew,warTurn,warForecast,warSeeded,warTriumph,warAim,warWinner,WAR_KEYS,WAR_LANDS,WAR_HOUSES,warOrder,warObey,warLeak,warRaider}', ctx)
const W = ctx.api, games = +process.argv[2] || 200, days = +process.argv[3] || 500
const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
const run = (seed, helped, every, whole) => {
  const r = rng(seed), first = { h: '', day: 0 }, st = W.warNew(); let taken = 0
  const held = {}
  for (let d = 0; d < days; d++) {
    if (helped && d % every == 0) W.warObey(st, helped, W.warOrder(st, helped, r), 1)
    const w = W.warTurn(st, r)
    st.news.forEach(n => { if (n[0] == 'taken') taken++ })
    Object.values(st.own).forEach(h => held[h] = (held[h] || 0) + 1)
    W.WAR_KEYS.forEach(h => assert(st.aim[h] >= 0 && st.aim[h] <= 100 && st.pool[h] >= 0 && !Number.isNaN(st.pool[h])))
    Object.values(st.men).forEach(m => assert(m > 0))
    if (w) { const by = W.warTriumph(st, w); assert(W.warWinner(st) == ''); if (!first.h) { first.h = by; first.day = d + 1 } if (!whole) break }
  }
  return { first, taken, held, st }
}
if (process.argv.includes('--tune')) { // prints the pace that gives every House the same chance
  for (let i = 0; i < 20; i++) {
    const w = {}; for (let g = 1; g <= 200; g++) { const h = run(g * 7919 + i).first.h; w[h] = (w[h] || 0) + 1 }
    for (const h of W.WAR_KEYS) W.WAR_HOUSES[h].pace *= 1 + 0.25 / (1 + i / 8) * (1 / 6 - (w[h] || 0) / 200)
    const mean = W.WAR_KEYS.reduce((s, h) => s + W.WAR_HOUSES[h].pace, 0) / 6
    if (i % 5 == 4) console.log(i, JSON.stringify(w), W.WAR_KEYS.map(h => h + ' ' + W.WAR_HOUSES[h].pace.toFixed(3)).join(', '), 'mean', mean.toFixed(2))
  }
  process.exit()
}
const median = l => l.sort((a, b) => a - b)[l.length >> 1]
const wins = {}, when = [], held = {}; let taken = 0
for (let g = 1; g <= games; g++) {
  const o = run(g * 7919, '', 0, true)
  wins[o.first.h || 'nobody'] = (wins[o.first.h || 'nobody'] || 0) + 1
  if (o.first.h) when.push(o.first.day)
  taken += o.taken
  for (const h in o.held) held[h] = (held[h] || 0) + o.held[h]
}
console.log('no player: first winner', wins, 'median day', median(when), 'earliest', when[0])
console.log('lands taken per 10 days', (taken / games / days * 10).toFixed(1), 'mean lands', Object.fromEntries(Object.entries(held).map(([h, n]) => [h, +(n / games / days).toFixed(1)])))
for (const h of W.WAR_KEYS) {
  const t = [], won = []
  for (let g = 1; g <= games; g++) { const o = run(g * 104729, h, 1); if (o.first.h == h) { won.push(1); t.push(o.first.day) } }
  console.log('one order a day for', h.padEnd(14), 'wins first', Math.round(won.length / games * 100) + '%', 'median day', median(t))
  assert(won.length / games > 0.6, h + ' cannot be carried by its players')
}
const again = JSON.parse(JSON.stringify(run(5).st)); W.warTurn(again, Math.random) // survives being saved
for (const m of ['', ...W.WAR_KEYS]) for (let i = 0; i < 200; i++) { // nobody is raided by its own side
  const by = W.warRaider(W.warNew(), m, Math.random)
  assert(by && by != m && by != 'bene_gesserit' && !(m == 'harkonnen' && by == 'corrino') && !(m == 'corrino' && by == 'harkonnen') && !(m == 'fremen' && by == 'atreides'))
}
// the Mentat plays tomorrow in advance: same seed, same battles, and the war itself is left untouched
for (let g = 1; g <= 50; g++) {
  const st = W.warNew()
  st.seed = g * 104729
  const before = JSON.stringify(st), told = W.warForecast(st)
  assert(JSON.stringify(st) == before)
  W.warTurn(st, W.warSeeded(st.seed))
  assert.strictEqual(JSON.stringify(told), JSON.stringify(st.news.filter(n => n[0] == 'taken' || n[0] == 'held')))
}
// a land just taken is left alone for WAR_KEEP (2) days: no land won and lost on the same day or the next one
{
  let taken = 0
  for (let g = 1; g <= 60; g++) {
    const st = W.warNew(), last = {}, rnd = W.warSeeded(g * 7919)
    delete st.taken // a save made before this rule
    for (let d = 0; d < 200; d++) {
      W.warTurn(st, rnd)
      st.news.filter(n => n[0] == 'taken').forEach(n => {
        assert(last[n[2]] === undefined || st.day - last[n[2]] >= 2, n[2] + ' taken again after ' + (st.day - last[n[2]]) + ' day(s)')
        last[n[2]] = st.day
        taken++
      })
    }
  }
  assert(taken > 60, 'the war stands still')
}
if (games >= 200) for (const h of W.WAR_KEYS) assert((wins[h] || 0) / games > 0.03 && (wins[h] || 0) / games < 0.45, h + ' is out of balance')
// the War window: the order of the day comes first, then the warning, whose violet is inside the sentence
{
  const game = fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_war.js'), 'utf8')
  const fn = game.match(/function warShowOrder[\s\S]*?\r?\n}/)[0]
  const rows = [], text = k => ({ k: k, kids: [], color(c) { this.c = c; return this }, append(x) { this.kids.push(x); return this } })
  const ctx = {
    getFaction: () => 'atreides', warToday: () => 'done', warHeld: () => false, WAR_SISTERS_WARN: 2, warOrderText: () => ({}), warHouseO: () => ({}),
    TR: text, TO: k => ({ k: k }), Text: { of: s => text(s) }, dvTellraw: (s, p, line) => rows.push(line[0])
  }
  vm.createContext(ctx)
  vm.runInContext(fn + '; this.show = warShowOrder', ctx)
  ctx.show({}, { tell: t => rows.push(t) }, { orders: { atreides: {} }, agents: { atreides: 2 } })
  assert.strictEqual(rows[0].k, 'war.order.title', 'the warning hides the order of the day')
  assert(rows[1].k === '' && !rows[1].c && rows[1].kids[0].k === 'war.sisters.warn' && rows[1].kids[0].c === 'light_purple', 'the window loses the violet')
  const dir = path.join(__dirname, '../server/kubejs/assets/dune/lang')
  fs.readdirSync(dir).filter(f => /\.json$/.test(f)).forEach(f => {
    const t = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
    for (const k of ['warn', 'held']) assert(t['dune.war.sisters.' + k].length <= 70, f + ' ' + k + ' is too long')
  })
}
console.log('ok')
