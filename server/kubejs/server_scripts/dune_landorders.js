// Field orders, in the game (rules: dune_landorders_engine.js). Closed with the Lands (/dune_lands on).
// The order runs as the operation 'lor' of dune_ops.js, so there is one mission at a time on the server, it survives a
// restart with it, and /dune_mission stop gives it up. Saved apart in persistentData 'dune_landorders'.
// dune_ops.js calls lorClose at the end and lorDetail for its card; dune_lands.js calls lorLandLine under its own card.

const lorMem = { asked: 0 }

function lorLoad(s) {
  const raw = String(s.persistentData.getString('dune_landorders') || '')
  return raw == '' ? lorNew() : JSON.parse(raw)
}
const lorSave = (s, d) => s.persistentData.putString('dune_landorders', JSON.stringify(d))
const lorEra = s => typeof eraLoad == 'function' ? eraLoad(s).era : 1 // dune_eras.js
const lorLand = land => TR('war.land.' + land)
const lorNo = (p, why) => { p.tell(TR('lor.no.' + why).color('red')) }
const lorStepName = id => TR('op.lor.step.' + id)
const lorPlan = (land, plan) => TR(landsTx(land, 'plan', plan)) // a town has its own names
const lorSaid = w => TR('lor.cons.' + w.key, String(w.n), lorLand(w.land))

// the Lands where an operation can still be opened, or all of them
function lorLands(s, house) {
  const all = Object.keys(LANDS_RULES), d = landsGet(s), st = warGet(s)
  const open = all.filter(land => landsClosed(d, st, house, land) == '')
  return open.length ? open : all
}

// the House of the player, or null and the reason said
function lorMay(s, p) {
  if (!landsLive(s)) { lorNo(p, 'closed'); return null }
  const house = getFaction(p)
  if (!house) { lorNo(p, 'sworn'); return null }
  return house
}

// ---------- the card ----------
function lorCard(s, p) {
  const data = opsLoad(s)
  if (opsLive(data) && data.run.lor) { opsCard(s, p); return }
  const house = lorMay(s, p)
  if (!house) return
  const d = lorLoad(s), era = lorEra(s), wrote = d.wrote[house]
  p.tell(TR('lor.title').color('gold'))
  if (wrote) p.tell(lorSaid(wrote).color('dark_aqua'))
  d.help.filter(h => h.house == house).forEach(h => p.tell(TR('lor.help.waits', lorLand(h.land), lorPlan(h.land, h.plan)).color('dark_aqua')))
  if (landsGet(s).ops[house]) { lorNo(p, 'operation'); return }
  const shut = lorShut(d, house, era)
  if (shut) { lorNo(p, shut); return }
  const offer = lorOffer(d, house, era, lorLands(s, house), LANDS_RULES, Math.random)
  lorSave(s, d)
  p.tell(TR('lor.left', String(LOR_TAKES - (d.used[house] || 0)), lorLand(offer.land)).color('gray'))
  offer.list.forEach((o, i) => {
    p.tell(lorStepName('open_' + o.open).color('white'))
    p.tell(TR('lor.helps', lorPlan(offer.land, o.plan), lorLand(offer.land)).color('gray'))
    dvTellraw(s, p, [dvButton('lor.button.take', 'green', '/dune_fieldorders take ' + (i + 1), String(i + 1))])
  })
  if (opsLive(data)) lorNo(p, 'busy')
}

// ---------- taking one ----------
function lorStart(s, p, i) {
  const house = lorMay(s, p)
  if (!house) return
  if (landsGet(s).ops[house]) { lorNo(p, 'operation'); return }
  const d = lorLoad(s), era = lorEra(s), data = opsLoad(s)
  if (opsLive(data)) { lorNo(p, 'busy'); return }
  const shut = lorShut(d, house, era)
  if (shut) { lorNo(p, shut); return }
  if (String(p.level.dimension) != OPS_ARRAKIS) { p.tell(TR('op.from_arrakis').color('red')); return }
  const offer = d.offer[house]
  if (!offer || offer.era != era || !offer.list[i]) { lorNo(p, 'offer'); return }
  const o = lorPick(d, house, i), st = warGet(s)
  data.num++
  const run = opsStart('lor', 'order', frontPlayerCount(s), difficultyName(s), data.num)
  run.lor = { house: house, land: o.land, plan: o.plan, cid: o.cid, open: o.open, era: era, exit: '',
    foe: landsFoe(st, house, o.land, warFoes(st, house)), all: true }
  run.places = opsPlaces(s, p, run)
  delete run.lor.all
  data.run = run
  data.dims = opsDims(data)
  Object.keys(run.places).forEach(name => { if (data.dims.indexOf(run.places[name].dim) < 0) data.dims.push(run.places[name].dim) })
  opsMem.ready = {}
  opsMem.last = Date.now()
  lorMem.asked = 0
  opsLantern(s, run, run.places.post)
  opsSave(s, data)
  lorSave(s, d)
  s.tell(TR('lor.taken', String(p.username), lorLand(o.land)).color('gold'))
  opsBar(s, run)
  opsCard(s, p)
}

// ---------- the complication ----------
const lorAtFork = data => opsLive(data) && !!data.run.lor && opsNow(data.run).kind == 'fork'

// what happened, and the two ways out with their price and what they write
function lorDetail(p, run) {
  if (opsNow(run).kind != 'fork') return
  const s = p.server, o = run.lor, card = LOR_CARDS[o.cid]
  p.tell(TR('lor.c.' + o.cid).color('yellow'))
  Array.from(['a', 'b']).forEach(way => {
    let effect = card[way].effect
    p.tell(TR('lor.exit', lorStepName(o.cid + '_' + way), String(lorCost(o.cid, way, run.n)), TR('lor.will.' + effect[0], String(effect[1]))).color('gray'))
    dvTellraw(s, p, [dvButton('lor.button.' + way, way == 'a' ? 'aqua' : 'light_purple', '/dune_fieldorders choose ' + way)])
  })
}

function lorChoose(s, p, way) {
  const data = opsLoad(s)
  if (!lorAtFork(data)) { lorNo(p, 'fork'); return }
  const run = data.run
  if (getFaction(p) != run.lor.house) { lorNo(p, 'house'); return }
  const at = run.places.lor_spot
  if (opsFar(p, at) > 40) { p.tell(TR('op.too_far').color('red')); p.tell(opsWhere(p, at)); return }
  run.lor.exit = way
  const d = lorLoad(s)
  lorSee(d, run.lor.house, run.lor.era, run.lor.cid)
  lorSave(s, d)
  opsAdvance(s, data, false)
}

// ---------- the end (from opsClose) ----------
function lorClose(s, data, won, counts) {
  const run = data.run, o = run.lor, d = lorLoad(s), st = warGet(s)
  const past = [{ id: run.id, way: run.way, order: o.cid + '/' + o.open + '/' + o.exit, n: run.n, diff: run.diff, won: won, log: run.log }].concat(opsHistory(s)).slice(0, OPS_HISTORY)
  s.persistentData.putString('dune_ops_history', JSON.stringify(past))
  if (won) {
    let way = o.exit == 'b' ? 'b' : 'a', effect = LOR_CARDS[o.cid][way].effect
    let fee = lorFee(run.n), cost = lorCost(o.cid, way, run.n), team = opsTeam(run)
    let share = Math.floor((fee - cost) / Math.max(1, team.length))
    team.forEach(name => {
      let p = playerNamed(s, name)
      if (!p) { data.owed[name] = (data.owed[name] || 0) + share; return } // paid at the next login by dune_ops.js
      frontGive(s, p, share, 'landorders')
      addRep(p, LOR_REP, 'mission', o.house)
    })
    let wrote = { key: lorWrite(st, o.house, o.foe, o.land, effect), n: effect[1], land: o.land }
    d.wrote[o.house] = wrote
    lorSee(d, o.house, o.era, o.cid)
    d.help = d.help.filter(h => h.house != o.house || h.land != o.land || h.plan != o.plan).concat([{ house: o.house, land: o.land, plan: o.plan }])
    s.tell(TR('lor.won', lorLand(o.land), String(fee), String(cost)).color('green'))
    s.tell(lorSaid(wrote).color('green'))
    s.tell(TR('lor.help.waits', lorLand(o.land), lorPlan(o.land, o.plan)).color('dark_aqua'))
  } else if (counts) {
    // an order that fails: the enemy of the Land gains two men
    st.pool[o.foe] = (st.pool[o.foe] || 0) + 2
    s.tell(TR('lor.lost', lorLand(o.land)).color('red'))
  } else s.tell(TR('lor.dropped', lorLand(o.land)).color('gray'))
  warPut(s, st)
  lorSave(s, d)
  opsForget(data)
  opsBarOff(s)
  opsMem.ready = {}
  opsSave(s, data)
  opsSweep(s, data)
  opsTrash(s, data)
}

// ---------- every second ----------
function lorSecond(s) {
  const data = opsLoad(s)
  // the complication is told when somebody stands there, and again every minute
  if (lorAtFork(data)) {
    let run = data.run, at = run.places.lor_spot
    let there = opsAlive(s).filter(p => getFaction(p) == run.lor.house && opsFar(p, at) <= 40)
    if (there.length && Date.now() - lorMem.asked >= 60000) {
      lorMem.asked = Date.now()
      let d = lorLoad(s)
      lorSee(d, run.lor.house, run.lor.era, run.lor.cid)
      lorSave(s, d)
      there.forEach(p => lorDetail(p, run))
    }
  } else lorMem.asked = 0
  if (!landsLive(s)) return
  const ops = landsGet(s).ops, houses = Object.keys(ops)
  if (!houses.length) return
  const d = lorLoad(s)
  let changed = false
  houses.forEach(house => {
    let op = ops[house]
    if (lorOperation(d, house, op)) changed = true
    // the plan an order prepared is the one chosen: what was promised arrives, once
    let help = d.help.filter(h => h.house == house && h.land == op.land && h.plan == op.plan)[0]
    if (!help || !op.payer) return
    d.help.splice(d.help.indexOf(help), 1)
    changed = true
    lorHelpFor(LANDS_PRICE[op.plan]).forEach(g => fieldGive(s, op.payer, g[0] == 'order' ? 'dune:muster_' + (FRONT_SQUADS[house] ? house : 'mercenary') : landsItem(g[0]), g[1], 'back.landorders'))
    landsTell(s, house, TR('lor.help.given', lorPlan(op.land, op.plan)).color('green'))
  })
  if (changed) lorSave(s, d)
}
ServerEvents.tick(e => {
  if (e.server.getTickCount() % 20 == 11) lorSecond(e.server)
})

// under the card of the Lands: the way to the field orders, between two operations
function lorLandLine(s, p) {
  const house = getFaction(p)
  if (!landsLive(s) || !house || landsGet(s).ops[house]) return
  dvTellraw(s, p, [dvButton('lor.button.card', 'gold', '/dune_fieldorders')])
}

ServerEvents.commandRegistry(e => {
  const C = e.commands
  const later = fn => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  let take = C.literal('take'), choose = C.literal('choose')
  Array.from([1, 2, 3]).forEach(n => { take.then(C.literal(String(n)).executes(later((s, p) => lorStart(s, p, n - 1)))) })
  Array.from(['a', 'b']).forEach(way => { choose.then(C.literal(way).executes(later((s, p) => lorChoose(s, p, way)))) })
  e.register(C.literal('dune_fieldorders').executes(later(lorCard)).then(take).then(choose))
})
