// The desert campaign in the game: /dune_campaign. Rules in dune_campaign_engine.js, the general in
// dune_campaign_general.js. It fights nothing itself: it opens a front, a Lands operation or a raid as their own
// commands do, or waits for the next siege or convoy, and hears the result through one line in each of them.
// Closed until an operator opens it (/dune_campaign on); closed or idle, it changes nothing in those systems.

const CMP_SCOUT_STAY = 5      // seconds crouching on the spot for a true report
const CMP_SCOUT_NEAR = 6      // blocks around the spot
const CMP_SCOUT_LOUD = 40     // sprinting nearer than this gives the scout away
const cmpMem = { scout: {} }

const cmpOpen = s => s.persistentData.getBoolean('dune_campaign_on') == true
const cmpTesting = s => s.persistentData.getBoolean('dune_campaign_test') == true
function cmpGet(s) {
  let c = frontJson(s, 'dune_campaign', {})
  return c.v ? c : null
}
const cmpPut = (s, c) => frontKeep(s, 'dune_campaign', c)
const cmpCopy = v => JSON.parse(JSON.stringify(v))
// dune_front.js: the House whose war days the campaign has taken over
function cmpHouseNow(s) {
  if (!cmpOpen(s)) return ''
  let c = cmpGet(s)
  return c && c.state != 'over' ? c.house : ''
}

// ---------- what the other systems allow ----------
const cmpRaidLive = s => typeof drdLoad == 'function' && !!drdLive(drdLoad(s))
const cmpSiegeLive = () => typeof sgeMem != 'undefined' && !!sgeMem.live
function cmpShut(s, c, st) {
  let big = cmpRaidLive(s) || cmpSiegeLive() || (typeof landsBusy == 'function' && !!landsBusy(s))
  let shut = { lands: {}, busy: big ? 'busy' : '' }
  shut.front = s.persistentData.getBoolean('dune_front_off') ? 'closed' : frontLive(st) ? 'front' : st.day < (st.frontNext || 0) && !cmpTesting(s) ? 'wait' : ''
  Object.keys(WAR_LANDS).forEach(l => {
    if (typeof landsStart != 'function') { shut.lands[l] = 'closed'; return }
    let d = landsGet(s)
    shut.lands[l] = d.ops[c.house] || landsClosed(d, st, c.house, l) || (frontLive(st) && st.front.land == l) ? 'lands' : ''
  })
  shut.raid = typeof drdStartCmd != 'function' ? 'closed' : cmpRaidLive(s) ? 'raid' : ''
  shut.siege = typeof sgeOpen != 'function' || !sgeOpen(s) ? 'closed' : cmpSiegeLive() ? 'siege' : ''
  shut.convoy = typeof convoyList != 'function' ? 'closed' : ''
  return shut
}

// ---------- texts ----------
const cmpNo = (p, key, a) => { p.tell(TR('cmp.no.' + key, a === undefined ? '' : a).color('red')); return false }
const cmpLandName = l => TR('war.land.' + l)
const cmpHouseName = h => TR('house.' + h).color(WAR_TONES[h])
const cmpArg = a => typeof a == 'string' && a.charAt(0) == '@' ? cmpLandName(a.slice(1)) : String(a)
const cmpLine = row => TR.apply(null, ['cmp.r.' + row[0]].concat(row.slice(1).map(cmpArg)))
const cmpMates = (s, c) => joueurs(s).filter(p => getFaction(p) == c.house)
const cmpTellHouse = (s, c, text) => cmpMates(s, c).forEach(p => p.tell(text))
const cmpOpName = (o) => o.land ? TR('cmp.op.at', TR('cmp.op.' + o.op), cmpLandName(o.land)) : TR('cmp.op.' + o.op)

function cmpIntelText(c, note) {
  let land = cmpLandName(note.land), v = note.value
  if (note.what == 'force') return TR('cmp.intel.force', land, String(v))
  if (note.what == 'road') return v >= 0 && c.roads[v] ? TR('cmp.intel.road', cmpLandName(c.roads[v].a), cmpLandName(c.roads[v].b)) : TR('cmp.intel.noroad')
  if (v.kind == 'strike' && v.land) return TR('cmp.intel.strike', cmpLandName(v.land))
  if (v.kind == 'guard' && v.method) return TR('cmp.intel.guard', TR('cmp.method.' + v.method))
  return TR('cmp.intel.' + (v.kind == 'strike' || v.kind == 'guard' ? 'gather' : v.kind))
}

// Every button of the card goes in one message: the window shows the last one only
function cmpCard(s, p) {
  let c = cmpGet(s)
  let button = (key, color, command, a) => dvButton(key, color, command, a === undefined ? '' : a)
  if (!c || c.state == 'over') {
    if (c) p.tell(TR('cmp.end.' + c.end).color('gold'))
    else p.tell(TR('cmp.no.none').color('gray'))
    dvTellraw(s, p, [button('cmp.button.start', 'green', '/dune_campaign start')])
    return
  }
  // the plans of a House are not shown to another
  if (getFaction(p) != c.house) { cmpNo(p, 'other', cmpHouseName(c.house)); return }
  let who = CMP_GENERALS[c.gen.name]
  p.tell(TR('cmp.card.title', String(c.turn), String(CMP_LAST)).color('gold'))
  p.tell(TR('cmp.card.foe', cmpHouseName(c.foe), TR('cmp.general.' + c.gen.name), TR('cmp.temper.' + who.temper), TR('cmp.doc.' + who.doc)))
  p.tell(TR('cmp.card.force', String(c.force.ready), String(c.force.hurt)))
  p.tell(TR('cmp.card.ground', String(c.ground), String(CMP_GROUND), String(c.gen.supply), String(c.gen.supply0)))
  p.tell(TR('cmp.card.stock', String(c.stock.bread), String(c.stock.water), String(c.stock.powder), String(c.stock.sheet)).color('gray'))
  p.tell(TR('cmp.card.pick', String(c.pick.squads), TR('cmp.route.' + c.pick.route)).color('gray'))
  Object.keys(c.intel).map(k => c.intel[k]).filter(q => q.turn == c.turn).forEach(q => p.tell(cmpIntelText(c, q).color('aqua')))
  let out = []
  if (c.state == 'act') {
    p.tell(TR('cmp.card.acting', cmpOpName(c.order)).color('yellow'))
    out.push(button('cmp.button.cancel', 'red', '/dune_campaign cancel'))
    if (CMP_FRONT.indexOf(c.order.op) >= 0) {
      out.push(' ', button('cmp.button.front', 'aqua', '/dune_front'))
      out.push(' ', button('cmp.button.reserve', 'yellow', '/dune_campaign reserve'))
      out.push(' ', button('cmp.button.withdraw', 'gray', '/dune_campaign withdraw'))
    }
  } else {
    out.push(button('cmp.button.targets', 'green', '/dune_campaign land'))
    out.push(' ', button('cmp.button.rest', 'gray', '/dune_campaign order rest'))
    out.push(' ', button('cmp.button.squads', 'white', '/dune_campaign squads ' + (c.pick.squads % 3 + 1), c.pick.squads % 3 + 1))
    let other = c.pick.route == 'short' ? 'safe' : 'short'
    out.push(' ', button('cmp.button.route_' + other, 'white', '/dune_campaign route ' + other))
    out.push(' ', button('cmp.button.store', 'yellow', '/dune_campaign store'))
  }
  if (c.report.length) out.push(' ', button('cmp.button.report', 'aqua', '/dune_campaign report'))
  out.push(' ', dvButton('csl.pick', 'dark_red', '/dune_campaign stop', TO('csl.do.cmp_stop')))
  dvTellraw(s, p, out)
}

// Without a land: the lands one can act on. With one: every order there, its refusal, the road and the scouts
function cmpTargets(s, p, land) {
  let c = cmpMine(s, p)
  if (!c) return
  let st = warGet(s), list = cmpChoices(c, st, cmpShut(s, c, st))
  if (!land) {
    p.tell(TR('cmp.choose').color('gold'))
    let out = []
    Object.keys(WAR_LANDS).filter(l => st.own[l] == c.foe || st.own[l] == c.house).forEach(l => {
      out.push(dvButton('war.land.' + l, st.own[l] == c.foe ? 'red' : 'green', '/dune_campaign land ' + l), ' ')
    })
    ;['raid', 'siege', 'truce'].forEach(op => {
      let q = list.filter(x => x.op == op)[0]
      if (q && !q.no) out.push(dvButton('cmp.op.' + op, 'gold', '/dune_campaign order ' + op), ' ')
    })
    dvTellraw(s, p, out)
    return
  }
  let way = cmpSupply(c, st, land, c.pick.route), here = list.filter(q => q.land == land), out = []
  p.tell(TR('cmp.land.title', cmpLandName(land), String(Math.round(way.share * 100)), String(way.len)).color('gold'))
  here.forEach(q => {
    if (q.no) p.tell(TR('cmp.choice.no', TR('cmp.op.' + q.op), TR('cmp.no.' + q.no, '')).color('gray'))
    else out.push(dvButton('cmp.op.' + q.op, 'green', `/dune_campaign order ${q.op} ${land}`), ' ')
  })
  CMP_WHAT.forEach(w => out.push(dvButton('cmp.button.scout_' + w, 'aqua', `/dune_campaign scout ${land} ${w}`), ' '))
  CMP_WHAT.forEach(w => out.push(dvButton('csl.pick', 'white', `/dune_campaign ask ${land} ${w}`, TO('csl.do.cmp_ask_' + w)), ' '))
  out.push(dvButton('cmp.button.secure', 'yellow', '/dune_campaign secure ' + land))
  dvTellraw(s, p, out)
}

// ---------- orders ----------
// The campaign of this player's House, waiting or running; null with the reason told
function cmpMine(s, p) {
  if (!cmpOpen(s)) { cmpNo(p, 'closed'); return null }
  let c = cmpGet(s)
  if (!c || c.state == 'over') { cmpNo(p, 'none'); return null }
  if (getFaction(p) != c.house) { cmpNo(p, 'other', cmpHouseName(c.house)); return null }
  return c
}

function cmpStartCmd(s, p) {
  if (!cmpOpen(s)) return cmpNo(p, 'closed')
  let old = cmpGet(s), house = getFaction(p)
  if (old && old.state != 'over') return cmpNo(p, 'running', cmpHouseName(old.house))
  if (!house) return cmpNo(p, 'sworn')
  let st = warGet(s), c = cmpNew(st, house, Math.floor(Math.random() * 2147483000) + 1, frontPlayerCount(s), frontJson(s, 'dune_campaign_mem', {}))
  if (!c) return cmpNo(p, 'nofoe')
  cmpPut(s, c)
  cmpTellHouse(s, c, TR('cmp.started', cmpHouseName(c.foe), TR('cmp.general.' + c.gen.name)).color('gold'))
  cmpCard(s, p)
  return true
}

function cmpOrderCmd(s, p, op, land) {
  let c = cmpMine(s, p)
  if (!c) return
  let st = warGet(s), before = cmpCopy(c)
  let shut = cmpShut(s, c, st)
  let why = cmpOrder(c, st, { op: op, land: land }, shut, frontId(p), frontPlayerCount(s))
  if (why) return cmpNo(p, why)
  // the system it relies on may still refuse (no ground for the battle): the turn is then given back
  cmpPut(s, c)
  if (!cmpLaunch(s, p, c)) { cmpPut(s, before); return false }
  if (op == 'rest' || op == 'truce') return cmpDone(s, { how: 'won' }, [], warGet(s))
  cmpTellHouse(s, c, TR('cmp.ordered', String(p.username), cmpOpName(c.order)).color('gold'))
  cmpTellHouse(s, c, TR('cmp.go.' + (CMP_FRONT.indexOf(op) >= 0 ? 'front' : op)).color('gray'))
  return true
}
function cmpLaunch(s, p, c) {
  let o = c.order
  if (CMP_FRONT.indexOf(o.op) >= 0) return cmpFrontOpen(s, p, c)
  if (o.op == 'lands') {
    if (landsStart(s, p, o.land) !== true) return false
    o.ref = o.land
  } else if (o.op == 'raid') {
    drdStartCmd(s, p)
    let data = drdLoad(s)
    if (!drdLive(data)) return false
    o.ref = data.run.id
  } else if (o.op == 'convoy') {
    o.ref = convoyList(s).map(q => q.id)
  }
  cmpPut(s, c)
  return true
}
// As frontForceOpen (dune_front.js) with the aim of the campaign, its squads and what its column carried
function cmpFrontOpen(s, p, c) {
  let o = c.order, st = warGet(s), house = c.house
  frontInputs(s, st)
  let foe = c.foe
  if (SIX_OWN.indexOf(o.op) >= 0) {
    let own = sixScores(st, house, '')[o.op] || (o.op == 'hold' && st.own[o.land] == house ? { foe: c.foe } : null)
    if (!own) return cmpNo(p, 'unfair')
    if (warFoes(st, house).indexOf(foe) < 0) foe = own.foe
  } else foe = st.own[o.land]
  frontStart(st, house, o.land, st.frontN, st.frontD, true)
  if (o.op != 'attack') sixApply(st, { aim: o.op, land: o.land, foe: foe, why: o.op == 'attack' ? '' : o.op })
  let f = st.front, got = cmpArrives(o), left = 0
  o.had = {}
  Object.keys(f.need).forEach(k => {
    let add = Math.max(0, Math.min(f.need[k] - f.have[k], got[k] || 0))
    f.have[k] += add
    o.had[k] = add
  })
  for (let i = 0; i < o.men / FRONT_SQUAD; i++) {
    let q = frontAddSquad(f, frontId(p), house)
    q.cmp = true
  }
  o.ref = f.id
  warPut(s, st)
  cmpPut(s, c)
  if (!frontPlace(s)) p.tell(TR('front.op.no_site').color('red'))
  frontAnnounce(s, st)
  return true
}

// ---------- results ----------
// who: uuids of those who took part
function cmpDone(s, result, who, st) {
  let c = cmpGet(s)
  if (!c || c.state != 'act') return false
  let o = c.order, turn = c.turn
  if (o.op != 'rest' && o.op != 'truce' && result.how != 'gaveup') cmpActed(c, who.concat([o.by]))
  let report = cmpSettle(c, st, result, frontPlayerCount(s))
  let pay = c.state == 'over' ? cmpPay(c) : {}
  cmpPut(s, c) // written before anything is paid: never twice
  cmpTellHouse(s, c, TR('cmp.report.title', String(turn)).color('gold'))
  report.forEach(row => cmpTellHouse(s, c, cmpLine(row)))
  if (c.state == 'over') cmpEnded(s, c, pay)
  else cmpMates(s, c).forEach(p => dvTellraw(s, p, [dvButton('cmp.button.card', 'aqua', '/dune_campaign')]))
  return true
}
function cmpEnded(s, c, pay) {
  let mem = frontJson(s, 'dune_campaign_mem', {})
  mem[c.gen.name] = c.gen.saw
  frontKeep(s, 'dune_campaign_mem', mem)
  cmpTellHouse(s, c, TR('cmp.end.' + c.end).color('gold'))
  Object.keys(pay).forEach(id => {
    fieldGive(s, id, 'dune:solari', pay[id], 'campaign')
    let p = frontOnline(s, id)
    if (p) p.tell(TR('cmp.paid', String(pay[id])).color('green'))
  })
}

// ---------- heard from the other systems (one line in each) ----------
// dune_front.js frontSettle. result: won | lost | late | off
function cmpFront(s, st, f, result) {
  let c = cmpGet(s)
  if (!c || !c.order || CMP_FRONT.indexOf(c.order.op) < 0 || f.id !== c.order.ref) return
  let left = {}, kept = st.frontStock || {}
  if (result == 'off') {
    // switched off from outside: the column gets all it took, the rest of the depot stays to the House
    let had = c.order.had || {}
    Object.keys(had).forEach(k => { if (kept[k]) kept[k] = Math.max(0, kept[k] - had[k]) })
    cmpRefund(c, null)
    cmpPut(s, c)
    cmpTellHouse(s, c, TR('cmp.refunded').color('gray'))
    return
  }
  // what the depot keeps of a campaign operation goes back to the campaign, not to the next front of the House
  Object.keys(c.order.load).forEach(k => { left[k] = kept[k] || 0 })
  st.frontStock = {}
  let fought = !!frontMem.bat || result != 'late', withdrawn = cmpMem.withdraw === f.id
  cmpMem.withdraw = 0
  let alive = f.squads.filter(q => q.cmp).reduce((n, q) => n + q.men.length, 0)
  let gave = frontJson(s, 'dune_front_gave', {}), who = (frontMem.bat ? frontMem.bat.ids : []).concat(gave.op == f.id ? Object.keys(gave.by) : [])
  cmpDone(s, { how: result == 'won' ? 'won' : 'lost', alive: withdrawn || !fought ? c.order.men : alive, withdrawn: withdrawn, seen: fought, left: left }, who, st)
}
// dune_lands.js landsWon, landsLost, landsDrop. won: null when the operation was given up
function cmpLands(s, op, won) {
  let c = cmpGet(s)
  if (!c || !c.order || c.order.op != 'lands' || op.house != c.house || op.land != c.order.ref) return
  cmpDone(s, won === null ? { how: 'gaveup', alive: c.order.men } : { how: won ? 'won' : 'lost', seen: true, fought: true }, Object.keys(op.hands || {}), warGet(s))
}
// dune_raid.js drdEnd
function cmpRaid(s, run, won, names) {
  let c = cmpGet(s)
  if (!c || !c.order || c.order.op != 'raid' || run.id !== c.order.ref) return
  let who = names.map(n => playerNamed(s, n)).filter(p => !!p).map(p => frontId(p))
  cmpDone(s, { how: won ? 'won' : 'lost', seen: !won || !!run.alarmed, fought: true }, who, warGet(s))
}
// dune_siege.js sgeOver. The strongpoint of a player of the House, or of who gave the order
function cmpSiege(s, st, end, pay) {
  let c = cmpGet(s)
  if (!c || !c.order || c.order.op != 'siege' || st.robot) return
  let owner = frontOnline(s, st.owner)
  if (st.owner != c.order.by && (!owner || getFaction(owner) != c.house)) return
  cmpDone(s, { how: end == 'taken' ? 'lost' : 'won', seen: true, fought: true }, pay.map(q => q[0]).concat([st.owner]), warGet(s))
}
// dune_convoy.js convoyEnd: a convoy sent since the order, by or for the House
function cmpConvoy(s, convoy, how, arrived) {
  let c = cmpGet(s)
  if (!c || !c.order || c.order.op != 'convoy' || (convoy.team != c.house && convoy.house != c.house)) return
  if (c.order.ref.indexOf(convoy.id) >= 0 || (how != 'lost' && !arrived)) return
  cmpDone(s, { how: how == 'lost' ? 'lost' : 'won', seen: how == 'lost' }, Object.keys(convoy.load || {}).concat([convoy.owner]), warGet(s))
}

// ---------- during an operation ----------
function cmpCancel(s, p) {
  let c = cmpMine(s, p)
  if (!c) return
  if (c.state != 'act') return cmpNo(p, 'noorder')
  let o = c.order, st = warGet(s), front = CMP_FRONT.indexOf(o.op) >= 0 && frontLive(st) && st.front.id === o.ref
  if (front && frontMem.bat) return cmpNo(p, 'battle')
  // the turn is spent: calling an operation off is not a way to choose the dice again
  let left = {}
  Object.keys(o.load).forEach(k => { left[k] = front ? Math.min(st.front.have[k] || 0, (o.had || {})[k] || 0) : o.load[k] })
  cmpTellHouse(s, c, TR('cmp.cancelled', cmpOpName(o)).color('yellow'))
  cmpDone(s, { how: 'gaveup', alive: o.men, left: left }, [], st)
  // the order is gone: closing the front no longer reaches the campaign. Its goods left with the column
  if (front) cmpFrontOff(s, st, left)
}
function cmpFrontOrder(s, p) {
  let c = cmpMine(s, p)
  if (!c) return null
  let st = warGet(s)
  if (c.state != 'act' || CMP_FRONT.indexOf(c.order.op) < 0 || !frontLive(st) || st.front.id !== c.order.ref) { cmpNo(p, 'noorder'); return null }
  return { c: c, st: st, f: st.front }
}
function cmpReserve(s, p) {
  let q = cmpFrontOrder(s, p)
  if (!q) return
  if (q.c.force.ready < FRONT_SQUAD) return cmpNo(p, 'men')
  if (frontMen(q.f) + FRONT_SQUAD > FRONT_ARMY) return cmpNo(p, 'full')
  let squad = frontAddSquad(q.f, frontId(p), q.c.house)
  squad.cmp = true
  if (frontMem.bat && q.f.snap) q.f.snap.squads.push(cmpCopy(squad))
  q.c.force.ready -= FRONT_SQUAD
  q.c.order.men += FRONT_SQUAD
  warPut(s, q.st)
  cmpPut(s, q.c)
  let site = frontSite(s)
  if (site) frontStand(s, q.f, site, squad)
  cmpTellHouse(s, q.c, TR('cmp.reserve_sent').color('yellow'))
}
// A battle given up in time: the front is lost, the men of the column come back
function cmpWithdraw(s, p) {
  let q = cmpFrontOrder(s, p)
  if (!q) return
  if (!frontMem.bat) return cmpCancel(s, p)
  cmpMem.withdraw = q.f.id
  cmpTellHouse(s, q.c, TR('cmp.withdrawn').color('yellow'))
  frontEnd(s, q.st, 'lost')
}

function cmpStop(s, p, sure) {
  let c = cmpMine(s, p)
  if (!c) return
  if (!sure) { dvTellraw(s, p, [dvButton('cmp.button.stop', 'red', '/dune_campaign stop confirm')]); return }
  let o = c.order, st = warGet(s)
  let front = o && CMP_FRONT.indexOf(o.op) >= 0 && frontLive(st) && st.front.id === o.ref
  c.order = null
  c.state = 'over'
  c.end = 'abandon'
  cmpPut(s, c)
  cmpEnded(s, c, {})
  if (front) cmpFrontOff(s, st, o.had || {})
}
// goods taken back are no longer in the depot the front leaves behind
function cmpFrontOff(s, st, taken) {
  Object.keys(taken).forEach(k => { if (st.front.have[k] !== undefined) st.front.have[k] = Math.max(0, st.front.have[k] - taken[k]) })
  frontEnd(s, st, 'off')
}

// ---------- the depot, the roads ----------
function cmpStoreCmd(s, p) {
  let c = cmpMine(s, p)
  if (!c) return
  let took = {}
  Object.keys(CMP_STOCK).forEach(k => {
    let item = FRONT_NEEDS[k].item, n = Math.min(dvCount(p, item), CMP_STOCK[k][1] - c.stock[k])
    took[k] = 0
    if (n > 0) { dvTake(p, item, n, 'campaign'); took[k] = cmpStore(c, k, n) }
  })
  if (!Object.keys(took).some(k => took[k] > 0)) return cmpNo(p, 'nothing')
  cmpPut(s, c)
  p.tell(TR('cmp.stored', String(took.bread), String(took.water), String(took.powder), String(took.sheet)).color('green'))
}
function cmpSecureCmd(s, p, land) {
  let c = cmpMine(s, p)
  if (!c) return
  let why = cmpSecure(c, land)
  if (why) return cmpNo(p, why)
  cmpPut(s, c)
  p.tell(TR('cmp.secured', cmpLandName(land)).color('green'))
}
function cmpPick(s, p, key, value) {
  let c = cmpMine(s, p)
  if (!c) return
  c.pick[key] = value
  cmpPut(s, c)
  cmpCard(s, p)
}

// ---------- scouts ----------
function cmpHasReport(c, p) {
  c.scouts = c.scouts || {}
  return c.scouts[frontId(p)] === c.turn
}
function cmpReport(s, c, land, what, spotted) {
  let note = cmpScout(c, warGet(s), land, what, spotted)
  cmpPut(s, c)
  cmpTellHouse(s, c, cmpIntelText(c, note).color('aqua'))
}
// A peddler's word: no walk, and one time in two it is wrong
function cmpAsk(s, p, land, what) {
  let c = cmpMine(s, p)
  if (!c) return
  if (cmpHasReport(c, p)) return cmpNo(p, 'scouted')
  c.scouts[frontId(p)] = c.turn
  cmpReport(s, c, land, what, Math.random() < 0.5)
}
function cmpScoutCmd(s, p, land, what) {
  let c = cmpMine(s, p)
  if (!c) return
  if (cmpHasReport(c, p)) return cmpNo(p, 'scouted')
  if (String(p.level.dimension) != FRONT_DIM) return cmpNo(p, 'arrakis')
  let angle = Object.keys(WAR_LANDS).indexOf(land) * Math.PI / 4 + Math.random() * 0.5, far = 120 + Math.random() * 140
  let spot = { x: Math.floor(p.x + Math.cos(angle) * far), z: Math.floor(p.z + Math.sin(angle) * far), land: land, what: what, turn: c.turn, stay: 0, loud: false }
  cmpMem.scout[frontId(p)] = spot
  p.tell(TR('cmp.scout.go', cmpLandName(land), String(spot.x), String(spot.z), String(CMP_SCOUT_STAY)).color('yellow'))
}
// Once a second, only while someone is out
function cmpScoutTick(s) {
  Object.keys(cmpMem.scout).forEach(id => {
    let spot = cmpMem.scout[id], p = frontOnline(s, id), c = cmpGet(s)
    if (!c || c.turn != spot.turn || c.state == 'over' || !cmpOpen(s)) { delete cmpMem.scout[id]; return }
    if (!p || !p.isAlive() || getFaction(p) != c.house) return
    let far = frontFar(p, spot.x, spot.z)
    if (far <= CMP_SCOUT_LOUD && p.isSprinting()) spot.loud = true
    if (far > CMP_SCOUT_NEAR) { spot.stay = 0; return }
    // standing on the spot: seen from over there, and the report is false without their knowing
    if (!p.isCrouching()) { spot.loud = true }
    spot.stay++
    if (spot.stay < CMP_SCOUT_STAY) return
    delete cmpMem.scout[id]
    if (cmpHasReport(c, p)) return
    c.scouts[id] = c.turn
    cmpReport(s, c, spot.land, spot.what, spot.loud)
  })
}
ServerEvents.tick(e => {
  if (e.server.tickCount % 20 == 0 && Object.keys(cmpMem.scout).length) cmpScoutTick(e.server)
})

function cmpReportCmd(s, p) {
  let c = cmpGet(s)
  if (!c) return cmpNo(p, 'none')
  p.tell(TR('cmp.report.title', String(c.log.length ? c.log[c.log.length - 1].turn : 0)).color('gold'))
  c.report.forEach(row => p.tell(cmpLine(row)))
  c.log.forEach(q => p.tell(TR('cmp.log', String(q.turn), cmpOpName(q), TR('cmp.how.' + q.how)).color('gray')))
}

// ---------- operators ----------
function cmpSwitch(s, on) {
  s.persistentData.putBoolean('dune_campaign_on', on)
  if (!on) cmpMem.scout = {}
  s.tell(TR(on ? 'cmp.opened' : 'cmp.closed').color('gray'))
}
function cmpTestSwitch(s, on) {
  s.persistentData.putBoolean('dune_campaign_test', on)
  s.tell(TR(on ? 'cmp.test_on' : 'cmp.test_off').color('gray'))
}
// Decides the running operation, to play a campaign through without the battles
function cmpForce(s, p, won) {
  let c = cmpGet(s)
  if (!cmpTesting(s) || !c || c.state != 'act') return cmpNo(p, 'noorder')
  let st = warGet(s)
  if (CMP_FRONT.indexOf(c.order.op) >= 0 && frontLive(st) && st.front.id === c.order.ref) return frontEnd(s, st, won ? 'won' : 'lost')
  cmpDone(s, { how: won ? 'won' : 'lost', seen: true, fought: true }, [frontId(p)], st)
}
function cmpReset(s) {
  s.persistentData.remove('dune_campaign')
  s.persistentData.remove('dune_campaign_mem')
  cmpMem.scout = {}
  s.tell(TR('cmp.reset').color('gray'))
}

ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const ops = fn => c => {
    const s = c.source.server
    s.scheduleInTicks(1, () => fn(s))
    return 1
  }
  const op = src => src.hasPermission(2)
  const lands = make => {
    let out = []
    Object.keys(WAR_LANDS).forEach(l => out.push(make(l)))
    return out
  }
  const branch = (name, children) => {
    let node = C.literal(name)
    children.forEach(q => { node = node.then(q) })
    return node
  }
  const order = branch('order', CMP_OPS.map(name => {
    let node = C.literal(name)
    if (name == 'raid' || name == 'siege' || name == 'rest' || name == 'truce') return node.executes(later((s, p) => cmpOrderCmd(s, p, name, '')))
    lands(l => C.literal(l).executes(later((s, p) => cmpOrderCmd(s, p, name, l)))).forEach(q => { node = node.then(q) })
    return node
  }))
  const scout = (word, fn) => branch(word, lands(l => branch(l, CMP_WHAT.map(w => C.literal(w).executes(later((s, p) => fn(s, p, l, w)))))))
  const land = branch('land', lands(l => C.literal(l).executes(later((s, p) => cmpTargets(s, p, l))))).executes(later((s, p) => cmpTargets(s, p, '')))
  e.register(C.literal('dune_campaign').executes(later(cmpCard))
    .then(C.literal('start').executes(later(cmpStartCmd)))
    .then(land)
    .then(order)
    .then(branch('squads', [1, 2, 3].map(n => C.literal(String(n)).executes(later((s, p) => cmpPick(s, p, 'squads', n))))))
    .then(branch('route', ['short', 'safe'].map(r => C.literal(r).executes(later((s, p) => cmpPick(s, p, 'route', r))))))
    .then(C.literal('store').executes(later(cmpStoreCmd)))
    .then(scout('scout', cmpScoutCmd))
    .then(scout('ask', cmpAsk))
    .then(branch('secure', lands(l => C.literal(l).executes(later((s, p) => cmpSecureCmd(s, p, l))))))
    .then(C.literal('reserve').executes(later(cmpReserve)))
    .then(C.literal('withdraw').executes(later(cmpWithdraw)))
    .then(C.literal('cancel').executes(later(cmpCancel)))
    .then(C.literal('report').executes(later(cmpReportCmd)))
    .then(C.literal('stop').executes(later((s, p) => cmpStop(s, p, false)))
      .then(C.literal('confirm').executes(later((s, p) => cmpStop(s, p, true)))))
    .then(C.literal('on').requires(op).executes(ops(s => cmpSwitch(s, true))))
    .then(C.literal('off').requires(op).executes(ops(s => cmpSwitch(s, false))))
    .then(C.literal('reset').requires(op).executes(ops(cmpReset)))
    .then(C.literal('test').requires(op)
      .then(C.literal('on').executes(ops(s => cmpTestSwitch(s, true))))
      .then(C.literal('off').executes(ops(s => cmpTestSwitch(s, false))))
      .then(C.literal('win').executes(later((s, p) => cmpForce(s, p, true))))
      .then(C.literal('lose').executes(later((s, p) => cmpForce(s, p, false))))))
})
