// What goes with dune_story_x5d.js: the switch that keeps the new missions shut until an operator opens them, the
// Water of Life before the long road, what one memory leaves to the next, and the evening by the time one has
// (a short list of missions whose estimated minutes fit 30, 60 or 90). Saved in persistentData 'dune_d5x'.
// dune_eras.js asks d5xShut, dune_ops.js calls d5xStart and d5xClose. Tested by tools/test_dfive.js.

const D5X_LONG = ['d5x_flight', 'd5x_chains', 'd5x_crossing', 'd5x_thirst', 'd5x_sietch']
const D5X_ALL = D5X_LONG.concat(['d5x_salusa', 'd5x_pens'])
// the missions whose way is remembered, under the name the turns use
const D5X_KEPT = { d5x_flight: 'flight', d5x_chains: 'chains', d5x_crossing: 'crossing', d5x_thirst: 'thirst', d5x_sietch: 'sietch',
  d5x_salusa: 'salusa', d5x_pens: 'pens', n3_shuloch: 'n3' }
const D5X_TIMES = [30, 60, 90]

function d5xRead(s) {
  let x = null
  try { x = JSON.parse(String(s.persistentData.getString('dune_d5x') || '') || 'null') } catch (err) { x = null }
  x = x || {}
  return { open: !!x.open, evenings: !!x.evenings, ways: x.ways || {}, evening: x.evening || null }
}
const d5xWrite = (s, x) => s.persistentData.putString('dune_d5x', JSON.stringify(x))
const d5xDrunk = s => {
  let any = false
  s.players.forEach(p => { if (p.persistentData.getBoolean('dune_agony')) any = true }) // dune_agony.js
  return any
}

// dune_eras.js: the card and /dune_mission start show none of these while this says true
function d5xShut(s, id) {
  if (D5X_ALL.indexOf(id) < 0) return false
  if (!d5xRead(s).open) return true
  return D5X_LONG.indexOf(id) >= 0 && !d5xDrunk(s)
}

// the flags a mission starts with: one for each way remembered
function d5xFlags(s, id) {
  const ways = d5xRead(s).ways, flags = []
  // Shuloch may have been found before its way was remembered: the history of the operations still says which
  let village = ways.n3_shuloch
  if (!village) {
    let past = opsHistory(s).filter(h => h.id == 'n3_shuloch' && h.won)[0]
    if (past) village = past.way
  }
  Object.keys(D5X_KEPT).forEach(k => {
    const way = k == 'n3_shuloch' ? village : ways[k]
    if (k != id && way) flags.push('d5x.' + D5X_KEPT[k] + '.' + way)
  })
  return flags
}

// dune_ops.js, before the places
function d5xStart(s, run) {
  if (D5X_ALL.indexOf(run.id) < 0) return
  run.flags = (run.flags || []).concat(d5xFlags(s, run.id))
  const turns = (OPS[run.id].turns || {})[run.way] || [], told = []
  turns.forEach(t => {
    if (run.flags.indexOf(t.when) < 0 || told.indexOf(t.when) >= 0) return
    told.push(t.when)
    s.tell(TR('d5x.flag.' + t.when.substring(4).replace('.', '_')).color('aqua'))
  })
}

// dune_ops.js, when a mission is over: the way is remembered at its first win, the evening at every end
function d5xClose(s, run, won, first) {
  const x = d5xRead(s)
  if (first && D5X_KEPT[run.id]) { x.ways[run.id] = run.way; d5xWrite(s, x) }
  d5xEveningEnd(s, run, won)
}

// ---------- the evening by the time one has ----------
// the shortest estimate of the ways this player can start now, or 0 when there is none
function d5xMinutes(s, p, id) {
  let best = 0
  Object.keys(OPS[id].ways).forEach(way => {
    let shut = false
    OPS[id].ways[way].forEach(step => [step.place, step.from].forEach(name => {
      const def = OPS_PLACES[name]
      if (def && def.planet != 'arrakis' && (!dvTravelOpen(p) || dvShut(s, def.planet))) shut = true
      if (name == 'store' && (!dvTravelOpen(p) || dvShut(s, 'giedi'))) shut = true
    }))
    if (shut) return
    const min = opsEstimate(id, way)
    if (!best || min < best) best = min
  })
  return best
}

// the missions not yet won first, in the order of the card; missions already won only when nothing else fits
function d5xPlan(s, p, budget) {
  const done = opsLoad(s).done
  const shown = Object.keys(OPS).filter(id => !OPS[id].hidden && (typeof eraShows != 'function' || eraShows(s, id) === true))
  const fill = ids => {
    const list = []
    let total = 0
    ids.forEach(id => {
      const min = d5xMinutes(s, p, id)
      if (min && total + min <= budget) { list.push({ id: id, min: min, done: false }); total += min }
    })
    return list
  }
  const fresh = fill(shown.filter(id => !done[id]))
  return fresh.length ? fresh : fill(shown.filter(id => done[id]))
}

const d5xSum = list => list.reduce((sum, e) => sum + e.min, 0)
const d5xSeconds = run => run.log.reduce((sum, l) => sum + l.sec, 0)

function d5xEveningAsk(s, p) {
  const row = []
  D5X_TIMES.forEach(t => { row.push(dvButton('d5x.eve.button.time', 'aqua', `/dune_evening ${t}`, String(t)), ' ') })
  p.tell(TR('d5x.eve.ask').color('white'))
  dvTellraw(s, p, row)
}

function d5xEveningCard(s, p) {
  const x = d5xRead(s), ev = x.evening
  p.tell(TR('d5x.eve.title').color('gold'))
  if (!x.evenings) { p.tell(TR('d5x.eve.closed').color('gray')); return }
  if (!ev) { d5xEveningAsk(s, p); return }
  p.tell(TR('d5x.eve.plan', String(ev.budget), String(d5xSum(ev.list))).color('white'))
  let next = null
  ev.list.forEach(e => {
    p.tell(TR(e.done ? 'd5x.eve.item.done' : 'd5x.eve.item.todo', TR('op.' + e.id + '.name'), String(e.min)).color(e.done ? 'green' : 'white'))
    if (!e.done && !next) next = e
  })
  p.tell(TR('d5x.eve.note').color('dark_gray'))
  const data = opsLoad(s)
  if (next && !opsLive(data)) {
    p.tell(TR('d5x.eve.next', TR('op.' + next.id + '.name')).color('yellow'))
    let row = []
    Object.keys(OPS[next.id].ways).forEach(way => row.push(dvButton('op.' + next.id + '.way.' + way, 'aqua', `/dune_mission start ${next.id} ${way}`), ' '))
    dvTellraw(s, p, row)
  }
  dvTellraw(s, p, [dvButton('d5x.eve.button.stop', 'gray', '/dune_evening stop')])
}

function d5xEveningStart(s, p, budget) {
  const x = d5xRead(s)
  if (!x.evenings) { d5xEveningCard(s, p); return }
  const list = d5xPlan(s, p, budget)
  if (!list.length) { p.tell(TR('d5x.eve.none', String(budget)).color('red')); return }
  x.evening = { budget: budget, list: list, sec: 0 }
  d5xWrite(s, x)
  d5xEveningCard(s, p)
}

// how it ends, whatever ends it: what was done, what was estimated for it, what the steps took
function d5xEveningStop(s, x, why) {
  const ev = x.evening
  const done = ev.list.filter(e => e.done)
  s.tell(TR('d5x.eve.' + why).color('gold'))
  s.tell(TR('d5x.eve.sum', String(done.length), String(ev.list.length), String(d5xSum(done)), String(Math.round(ev.sec / 60))).color('white'))
  x.evening = null
  d5xWrite(s, x)
}

// a mission of the list is over. A lost one stays in the list; the time it took counts all the same
function d5xEveningEnd(s, run, won) {
  const x = d5xRead(s), ev = x.evening
  if (!ev) return
  const entry = ev.list.filter(e => e.id == run.id && !e.done)[0]
  if (!entry) return
  ev.sec += d5xSeconds(run)
  if (won) entry.done = true
  d5xWrite(s, x)
  const left = ev.list.filter(e => !e.done)
  if (!left.length) d5xEveningStop(s, x, 'done')
  else if (ev.sec >= ev.budget * 60) d5xEveningStop(s, x, 'over')
  else s.tell(TR(won ? 'd5x.eve.go_on' : 'd5x.eve.lost', String(left.length)).color('aqua'))
}

// ---------- commands ----------
function d5xCard(s, p) {
  p.tell(TR('d5x.title').color('gold'))
  if (!d5xRead(s).open) { p.tell(TR('d5x.closed').color('gray')); return }
  p.tell(TR(d5xDrunk(s) ? 'd5x.ready' : 'd5x.need_water').color('gray'))
  if (d5xDrunk(s)) dvPick(s, p, [['csl.do.mission', '/dune_mission']], 'gold')
}

ServerEvents.commandRegistry(e => {
  const C = e.commands
  // a command that writes to the chat from a command waits one tick
  const later = act => ctx => {
    const p = ctx.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => act(p.server, p))
    return 1
  }
  const flip = (key, value, say) => C.literal(value ? 'open' : 'close').requires(src => src.hasPermission(2)).executes(later((s, p) => {
    const x = d5xRead(s)
    x[key] = value
    if (key == 'evenings' && !value) x.evening = null
    d5xWrite(s, x)
    lotsSay(s, key == 'open' ? 'dfive' : 'evening')   // dune_lots.js: chosen by hand
    p.tell(TR(say).color('yellow'))
  }))
  e.register(C.literal('dune_dfive').executes(later((s, p) => d5xCard(s, p)))
    .then(flip('open', true, 'd5x.opened')).then(flip('open', false, 'd5x.shut')))
  let evening = C.literal('dune_evening').executes(later((s, p) => d5xEveningCard(s, p)))
    .then(flip('evenings', true, 'd5x.eve.opened')).then(flip('evenings', false, 'd5x.eve.shut'))
    .then(C.literal('stop').executes(later((s, p) => {
      const x = d5xRead(s)
      if (x.evening) d5xEveningStop(s, x, 'stopped')
      else d5xEveningCard(s, p)
    })))
  D5X_TIMES.forEach(t => { evening = evening.then(C.literal(String(t)).executes(later((s, p) => d5xEveningStart(s, p, t)))) })
  e.register(evening)
})
