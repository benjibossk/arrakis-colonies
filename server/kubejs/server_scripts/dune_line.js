// The smuggling line in the game. Rules in dune_line_engine.js.
// Closed until an operator writes /dune_line on. No block is built or changed: a cache is a place the owner
// remembers, chosen standing on it. What a patrol sees of it is measured there.
//   /dune_line                  the line, and the buttons
//   /dune_line cache | drop     a cache where you stand | forget the last one
//   /dune_line walk | stop      try the next stretch on foot | give up the try
//   /dune_line send [courier [cover [buyer [cut [purse|war]]]]]     at the first cache, 32 spice
//   /dune_line take             at the last cache
//   /dune_line pay | divert | sacrifice     when the shipment is stopped
//   /dune_line on|off|reset, test on|off    op; test: open to operators, caches 5 blocks apart, 5 s on the way

const lneMem = { walk: {} }
const lneOpen = s => s.persistentData.getBoolean('dune_lne_on') == true
const lneTesting = s => s.persistentData.getBoolean('dune_lne_test') == true
// test mode shortens the way for operators only, even once the line is open to all
const lneTrial = (s, p) => lneTesting(s) && p.hasPermissions(2)
const lneMay = (s, p) => lneOpen(s) || lneTrial(s, p)
const lneDay = s => warGet(s).day
const lneNow = s => Number(s.overworld().time)
function lneLoad(p) {
  let raw = null
  try { raw = JSON.parse(String(p.persistentData.getString('dune_lne')) || 'null') } catch (err) { console.error('[dune] a smuggling line could not be read: ' + err) }
  const l = lneRead(raw)
  lneCool(l, lneDay(p.server))
  return l
}
const lneSave = (p, l) => p.persistentData.putString('dune_lne', JSON.stringify(l))
const lneNo = (p, why) => { p.tell(TR('lne.no.' + why).color('red')) }
const lneFeet = p => [Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)]
const lneAt = (p, c) => String(p.level.dimension) == FRONT_DIM && Math.hypot(p.x - c[0], p.z - c[2]) <= 6 && Math.abs(p.y - c[1]) <= 6
const lneMark = (s, p, c) => frontRun(s, `particle minecraft:happy_villager ${c[0]} ${c[1] + 1} ${c[2]} 0.3 0.6 0.3 0 10 force ${p.username}`)
// the campaign of the player's House, the only one a shipment can feed
function lneCampaign(s, p) {
  if (typeof cmpHouseNow != 'function' || !cmpHouseNow(s) || cmpHouseNow(s) != getFaction(p)) return null
  return cmpGet(s)
}
// a stranger to the smugglers gets no courier
const lneStranger = (s, p) => !lneTrial(s, p) && getRep(p, 'smugglers') < LNE.rep

function lneMeasure(p, at) {
  const level = p.level, roof = frontHigh(level, at[0], at[2]) > at[1] + 1
  let high = 0
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    let far = dx && dz ? 4 : 6
    if ((dx || dz) && frontHigh(level, at[0] + dx * far, at[2] + dz * far) >= at[1] + 2) high++
  }
  return lneCover(roof, high)
}

function lneCard(s, p) {
  const l = lneLoad(p), day = lneDay(s), ship = l.ship
  p.tell(TR('lne.title').color('gold'))
  if (!l.caches.length) p.tell(TR('lne.intro', String(LNE.caches), String(LNE.cargo)).color('gray'))
  l.caches.forEach((c, i) => {
    p.tell(TR('lne.cache.' + c[3], String(i + 1), String(c[0]), String(c[2])).color('gray'))
    if (i) p.tell(TR('lne.leg.' + (c[4] ? 'open' : 'shut'), String(Math.round(lneDist(l.caches[i - 1], c))), String(l.heat[i - 1] || 0)).color(c[4] ? 'gray' : 'yellow'))
    if (String(p.level.dimension) == FRONT_DIM && Math.hypot(p.x - c[0], p.z - c[2]) <= 48) lneMark(s, p, c)
  })
  p.tell(TR('lne.watched', TR('lne.cover.' + lneWatched(day))).color('dark_aqua'))
  const parts = [TO('lne.pick')]
  const add = (key, color, word) => parts.push(' ', dvButton('lne.button.' + key, color, '/dune_line ' + word))
  if (ship) {
    p.tell(TR(ship.stop === null ? 'lne.ship' : 'lne.ship.stopped', TR('lne.buyer.' + ship.buyer), String(Math.round(ship.risk * 100))).color('yellow'))
    if (ship.stop === null) add('take', 'green', 'take')
    else lneOffer(s, p, l)
  } else {
    add('cache', 'aqua', 'cache')
    if (l.caches.length) add('drop', 'red', 'drop')
    if (lneToWalk(l)) add('walk', 'yellow', 'walk')
    if (lneReady(l)) {
      if (l.sent >= day) p.tell(TR('lne.no.today').color('gray'))
      else add('send', 'gold', 'send')
    }
  }
  if (parts.length > 1) dvTellraw(s, p, parts)
}

function lneCacheCmd(s, p) {
  if (lneStranger(s, p)) return lneNo(p, 'stranger')
  if (String(p.level.dimension) != FRONT_DIM) return lneNo(p, 'dim')
  const at = lneFeet(p), why = trlRefused(s, p, at[0], at[1], at[2]) // dune_trail.js: nobody's ground only
  if (why) return lneNo(p, why)
  const l = lneLoad(p), cover = lneMeasure(p, at), no = lneAdd(l, at[0], at[1], at[2], cover, lneTrial(s, p))
  if (no) return lneNo(p, no)
  lneSave(p, l)
  lneMark(s, p, at)
  p.tell(TR('lne.cache.' + cover, String(l.caches.length), String(at[0]), String(at[2])).color(cover > 1 ? 'green' : 'yellow'))
}
function lneDropCmd(s, p) {
  const l = lneLoad(p), no = lneDrop(l)
  if (no) return lneNo(p, no)
  delete lneMem.walk[frontId(p)]
  lneSave(p, l)
  p.tell(TR('lne.dropped', String(l.caches.length)).color('gray'))
}
function lneWalkCmd(s, p) {
  const l = lneLoad(p), to = lneToWalk(l)
  if (!to) return lneNo(p, l.caches.length < 2 ? 'closed_way' : 'walked')
  if (!lneAt(p, l.caches[to - 1])) { p.tell(TR('lne.no.start', String(to)).color('red')); return }
  lneMem.walk[frontId(p)] = to
  p.tell(TR('lne.walk.go', String(to + 1), String(l.caches[to][0]), String(l.caches[to][2])).color('gold'))
  dvPick(s, p, [['csl.do.walk_stop', '/dune_line stop']], 'gray')
}
function lneStopCmd(s, p) {
  delete lneMem.walk[frontId(p)]
  p.tell(TR('lne.walk.lost').color('gray'))
}
function lneSecond(s) {
  Object.keys(lneMem.walk).forEach(id => {
    const p = frontOnline(s, id), to = lneMem.walk[id]
    if (!p) { delete lneMem.walk[id]; return }
    if (!p.isAlive() || String(p.level.dimension) != FRONT_DIM) { lneStopCmd(s, p); return }
    const l = lneLoad(p), c = l.caches[to]
    if (!c || c[4]) { delete lneMem.walk[id]; return }
    if (Math.hypot(p.x - c[0], p.z - c[2]) <= 48) lneMark(s, p, c)
    if (!lneAt(p, c)) return
    c[4] = true
    delete lneMem.walk[id]
    lneSave(p, l)
    p.tell(TR('lne.walk.done', String(to), String(to + 1)).color('green'))
  })
}
ServerEvents.tick(e => {
  if (e.server.getTickCount() % 20 === 13 && Object.keys(lneMem.walk).length) lneSecond(e.server)
})

// ---------- a shipment ----------
const LNE_ASK = [['courier', Object.keys(LNE_COURIERS)], ['cover', LNE_COVERS], ['buyer', Object.keys(LNE_BUYERS)], ['cut', Object.keys(LNE_CUTS)], ['use', LNE_USES]]
// one button per answer to the next question, in one message
function lneAsk(s, p, words) {
  const q = LNE_ASK[words.length], parts = [TO('lne.ask.' + q[0])]
  q[1].forEach(w => parts.push(' ', dvButton('lne.' + q[0] + '.' + w, 'aqua', '/dune_line send ' + words.concat([w]).join(' '))))
  p.tell(TR('lne.help.' + q[0]).color('gray'))
  dvTellraw(s, p, parts)
}
function lneSendCmd(s, p, words) {
  if (lneStranger(s, p)) return lneNo(p, 'stranger')
  const l = lneLoad(p)
  if (l.ship) return lneNo(p, 'shipping')
  if (!lneReady(l)) return lneNo(p, 'closed_way')
  if (l.sent >= lneDay(s)) return lneNo(p, 'today')
  if (!lneAt(p, l.caches[0])) return lneNo(p, 'first')
  if (words.length < LNE_ASK.length) return lneAsk(s, p, words)
  const o = { courier: words[0], cover: words[1], buyer: words[2], cut: Number(words[3]), use: words[4] }
  if (o.use == 'war' && !lneCampaign(s, p)) return lneNo(p, 'nowar')
  if (dvCount(p, 'dunemm:spice') < LNE.cargo) { p.tell(TR('lne.no.spice', String(LNE.cargo)).color('red')); return }
  const no = lneSend(l, o, lneDay(s), lneNow(s), lneTrial(s, p))
  if (no) return lneNo(p, no)
  dvTake(p, 'dunemm:spice', LNE.cargo, 'line')
  lneSave(p, l)
  p.tell(TR('lne.sent', String(lneWait(l, lneTrial(s, p))), String(Math.round(l.ship.risk * 100))).color('gold'))
  if (o.use == 'purse') p.tell(TR('lne.promised', String(lneNet(l, l.ship)), String(o.cut)).color('gray'))
}
// the choices of a stopped shipment, with what each costs
function lneOffer(s, p, l) {
  const ship = l.ship
  p.tell(TR('lne.stopped', String(ship.stop + 1), String(ship.stop + 2)).color('red'))
  p.tell(TR('lne.choice.pay', String(lneBribe(l, ship))).color('gray'))
  p.tell(TR('lne.choice.divert').color('gray'))
  p.tell(TR('lne.choice.sacrifice', String(ship.stop + 2)).color('gray'))
  const parts = [TO('lne.pick')]
  ;['pay', 'divert', 'sacrifice'].forEach(w => parts.push(' ', dvButton('lne.button.' + w, w == 'sacrifice' ? 'red' : 'gold', '/dune_line ' + w)))
  dvTellraw(s, p, parts)
}
// written before anything is handed over: a second click finds no shipment
function lneSettle(s, p, l, out, use) {
  const war = use == 'war' ? lneCampaign(s, p) : null
  if (use == 'war' && !war) {
    // the war is over: the spice comes back
    l.sent = l.sent - 1
    lneSave(p, l)
    dvGive(s, p, 'dunemm:spice', LNE.cargo, 'line')
    p.tell(TR('lne.nowar_back').color('gray'))
    return
  }
  lneSave(p, l)
  if (out.pay > 0) routesPay(p, out.pay, 'line') // dune_plans.js
  if (war) {
    let took = {}
    Object.keys(out.goods).forEach(k => { took[k] = cmpStore(war, k, out.goods[k]) })
    cmpPut(s, war)
    p.tell(TR('lne.fed', String(took.powder), String(took.sheet)).color('green'))
  } else p.tell(TR('lne.paid', TR('lne.buyer.' + out.buyer), String(out.pay)).color('green'))
  addRep(p, 1, 'contraband', 'smugglers')
  if (out.talked) p.tell(TR('lne.talked', TR('lne.buyer.' + out.buyer)).color('yellow'))
}
function lneTake(s, p) {
  const l = lneLoad(p)
  if (!l.ship) return lneNo(p, 'none')
  if (!lneAt(p, l.caches[l.caches.length - 1])) return lneNo(p, 'last')
  if (l.ship.use == 'war' && !lneCampaign(s, p)) { l.ship = null; lneSettle(s, p, l, null, 'war'); return }
  const use = l.ship.use, out = lneArrive(l, lneNow(s), Math.random)
  if (out.state == 'early') { p.tell(TR('lne.no.early', String(out.wait)).color('yellow')); return }
  if (out.state == 'stopped') { lneSave(p, l); lneOffer(s, p, l); return }
  lneSettle(s, p, l, out, use)
}
function lneChooseCmd(s, p, what) {
  const l = lneLoad(p)
  if (!l.ship || l.ship.stop === null) return lneNo(p, 'none')
  if (what != 'sacrifice' && l.ship.use == 'war' && !lneCampaign(s, p)) { l.ship = null; lneSettle(s, p, l, null, 'war'); return }
  const use = l.ship.use, out = lneChoose(l, what, dvCount(p, DV_MONEY.solari), Math.random)
  if (out.state == 'poor') { p.tell(TR('lne.no.poor', String(out.cost)).color('red')); return }
  if (out.state == 'sacrificed') {
    delete lneMem.walk[frontId(p)]
    lneSave(p, l)
    p.tell(TR('lne.sacrificed', String(out.cache)).color('yellow'))
    return
  }
  if (out.cost) dvTake(p, DV_MONEY.solari, out.cost, 'line')
  lneSettle(s, p, l, out, use)
}

// ---------- operators ----------
function lneSwitch(s, p, on) {
  s.persistentData.putBoolean('dune_lne_on', on)
  if (!on) lneMem.walk = {}
  p.tell(TR(on ? 'lne.opened' : 'lne.shut').color(on ? 'green' : 'gray'))
}
function lneTestSwitch(s, p, on) {
  s.persistentData.putBoolean('dune_lne_test', on)
  if (!on) lneMem.walk = {}
  p.tell(TR(on ? 'lne.test_on' : 'lne.test_off').color('gray'))
}
function lneReset(s, p) {
  delete lneMem.walk[frontId(p)]
  p.persistentData.putString('dune_lne', '')
  p.tell(TR('lne.reset').color('gray'))
}

ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const op = src => src.hasPermission(2)
  const later = fn => c => {
    const s = c.source.server, p = c.source.player
    if (!p) return 0
    s.scheduleInTicks(1, () => {
      if (!lneMay(s, p)) { lneNo(p, 'closed'); return }
      fn(s, p)
    })
    return 1
  }
  const ops = fn => c => {
    const s = c.source.server, p = c.source.player
    if (!p) return 0
    s.scheduleInTicks(1, () => fn(s, p))
    return 1
  }
  // the answers are literals: one branch per question, each level runs with what was said so far
  const branch = (node, words) => {
    node.executes(later((s, p) => lneSendCmd(s, p, words)))
    if (words.length < LNE_ASK.length) LNE_ASK[words.length][1].forEach(w => { node.then(branch(C.literal(w), words.concat([w]))) })
    return node
  }
  e.register(C.literal('dune_line').executes(later(lneCard))
    .then(C.literal('cache').executes(later(lneCacheCmd)))
    .then(C.literal('drop').executes(later(lneDropCmd)))
    .then(C.literal('walk').executes(later(lneWalkCmd)))
    .then(C.literal('stop').executes(later(lneStopCmd)))
    .then(branch(C.literal('send'), []))
    .then(C.literal('take').executes(later(lneTake)))
    .then(C.literal('pay').executes(later((s, p) => lneChooseCmd(s, p, 'pay'))))
    .then(C.literal('divert').executes(later((s, p) => lneChooseCmd(s, p, 'divert'))))
    .then(C.literal('sacrifice').executes(later((s, p) => lneChooseCmd(s, p, 'sacrifice'))))
    .then(C.literal('on').requires(op).executes(ops((s, p) => lneSwitch(s, p, true))))
    .then(C.literal('off').requires(op).executes(ops((s, p) => lneSwitch(s, p, false))))
    .then(C.literal('reset').requires(op).executes(ops(lneReset)))
    .then(C.literal('test').requires(op)
      .then(C.literal('on').executes(ops((s, p) => lneTestSwitch(s, p, true))))
      .then(C.literal('off').executes(ops((s, p) => lneTestSwitch(s, p, false))))))
})
