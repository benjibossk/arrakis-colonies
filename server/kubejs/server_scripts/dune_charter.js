// The Guild charter in the world: the board of the two ports, the voyage, the road, the two people who wait
// (rules: dune_charter_engine.js, test: tools/test_charter.js). The load is a figure of the record, never an item.
// This file is read before its engine: no rule may be used outside a function.
const CHR_SEE = 90, CHR_TERMINAL = 16
const CHR_LOOK = { giedi: ['harkonnen_officer', 'dune:pnj/harkonnenofficer'], caladan: ['atreides_officer', 'dune:pnj/atreidesofficer'] }
const chrMem = { d: undefined, clock: 0, last: {}, tries: {}, clean: false }
const chrGet = s => {
  if (chrMem.d === undefined) chrMem.d = chrClean(frontJson(s, 'dune_charter', null))
  return chrMem.d
}
const chrPut = s => frontKeep(s, 'dune_charter', chrMem.d)
const chrGoods = k => ({ translate: 'item.dune.cargo_' + k })
const chrNo = (p, why) => { p.tell(TR('chr.no.' + why).color('red')) }
const chrDim = port => DV_PLANETS[port].dim
const chrHere = (p, port) => String(p.level.dimension) == chrDim(port)
const chrTeam = (s, t) => [t.owner].concat(t.crew).map(id => frontOnline(s, id)).filter(p => !!p)
const chrTell = (s, t, text) => chrTeam(s, t).forEach(p => p.tell(text))
const chrTouch = (s, t) => { t.last = tradeNow(s); chrPut(s) }
function chrSays(p, port, text) {
  p.tell(TR('chr.who.' + port).color('gold').append(Text.of(': ').color('gold')).append(text.color('gray')))
}
const chrStep = (o, port) => Math.min(o.step[port], CHR_END)
// what the person of a port says now: the chapter, or what became of it
const chrLine = (o, port) => TR('chr.' + port + '.' + (o.step[port] < CHR_END ? o.step[port] : o.mark[port] <= -9 ? 'lost' : o.mark[port] > 0 ? 'kin' : 'coin'))

// ---------- the card: always the right page ----------
function chrCard(s, p) {
  const d = chrGet(s), t = chrOf(d, frontId(p))
  if (!t) return chrBoard(s, p)
  if (t.state == 'load') return chrLoadCard(s, p, t)
  if (t.state == 'fly' && !t.answer) return chrIncidentCard(s, p, t)
  if (!chrHere(p, t.to)) return chrAway(s, p, t)
  if (t.state == 'customs') return chrGate(s, p, t)
  if (t.state == 'road' && chrClose(s, p, t)) return chrFace(s, p, t)
  if (t.state == 'road') return chrRoad(s, p, t)
  p.tell(TR('chr.wait').color('gray'))
}
function chrBoard(s, p) {
  const d = chrGet(s), here = dvAtTerminal(s, p, CHR_TERMINAL), o = chrPerson(d, frontId(p)), name = chrName(o)
  p.tell(TR('chr.title').color('gold'))
  if (o.debt > 0) p.tell(TR('chr.debt', String(o.debt)).color('red'))
  if (name) p.tell(TR('chr.name.' + name).color(name == 'clean' ? 'green' : 'yellow'))
  if (!here || !CHR_PORTS[here]) { p.tell(TR('chr.where').color('gray')); return }
  p.tell(TR('chr.board', dvName(CHR_PORTS[here].to), String(d.trips.length), String(CHR.trips)).color('gray'))
  chrWants(s, p, o, CHR_PORTS[here].to)
  const parts = d.trips.length < CHR.trips ? [dvButton('chr.b.sign', 'green', '/dune_charter sign')] : []
  d.trips.filter(t => t.state == 'load' && t.from == here && t.crew.length < CHR.crew)
    .forEach(t => { parts.push('  '); parts.push(dvButton('chr.b.join', 'aqua', '/dune_charter join ' + t.id, t.name)) })
  if (parts.length) dvTellraw(s, p, parts)
}
// The news of the port ahead: who lacks what, and why
function chrWants(s, p, o, to) {
  const st = warGet(s), h = CHR_PORTS[to].house, news = chrNews(st, choamEmbargoed(s, h) ? h : ''), why = {}
  CHR_KEYS.forEach(k => { why[chrDemand(news, k, to).why] = true })
  Object.keys(why).filter(x => x != 'calm').forEach(x => p.tell(TR('chr.why.' + x, TR('house.' + h)).color('yellow')))
  if (why.calm && Object.keys(why).length == 1) p.tell(TR('chr.why.calm', dvName(to)).color('gray'))
  chrSays(p, to, chrLine(o, to))
}
function chrLoadCard(s, p, t) {
  const d = chrGet(s), o = chrPerson(d, t.owner), news = chrNews(warGet(s), choamEmbargoed(s, CHR_PORTS[t.to].house) ? CHR_PORTS[t.to].house : '')
  const book = tradeLoad(s), now = tradeNow(s), mine = t.owner == frontId(p)
  p.tell(TR('chr.load', String(chrUsed(t)), String(CHR.hold), String(chrBill(t))).color('gold'))
  if (chrWall(t)) p.tell(TR('chr.wall').color('yellow'))
  if (!t.errand) CHR_KEYS.filter(k => CHR_CARGO[k].from.indexOf(t.from) >= 0).forEach(k => {
    let sale = chrNext(o, t, k, book, now, chrDemand(news, k, t.to).x)
    let row = [Object.assign(TO('chr.row', chrGoods(k), String(t.load[k]), String(CHR_CARGO[k].cost), String(sale)), { color: 'yellow' })]
    if (mine) row = row.concat(['  ', dvButton('chr.b.more', 'green', '/dune_charter more ' + k, chrGoods(k)), ' ', dvButton('chr.b.less', 'gray', '/dune_charter less ' + k, chrGoods(k))])
    dvTellraw(s, p, row)
  })
  const need = chrNeed(o, t.to)
  if (need && need.k && !t.errand) p.tell(TR('chr.need', TR('chr.who.' + t.to), String(need.n), tradeName(need.k)).color('aqua'))
  const carry = CHR_STORY[t.from][o.step[t.from]]
  if (carry && carry.carry && !t.errand) p.tell(TR('chr.carry.' + carry.carry).color('aqua'))
  if (chrKnows(o, t.to)) p.tell(TR('chr.tip', TR('chr.habit.' + chrHabit(t.to, choamDay(s)))).color('aqua'))
  if (!mine) { p.tell(TR('chr.crew.wait', t.name).color('gray')); return }
  const parts = [dvButton('chr.b.go', 'green', '/dune_charter go', String(chrBill(t)))]
  if (!t.errand && !(o.debt > 0)) parts.push('  ', dvButton('chr.b.credit', 'gold', '/dune_charter credit', String(CHR.credit)))
  if (!t.errand && o.debt > 0) parts.push('  ', dvButton('chr.b.errand', 'gold', '/dune_charter errand'))
  parts.push('  ', dvButton('chr.b.drop', 'red', '/dune_charter drop'))
  dvTellraw(s, p, parts)
}
function chrIncidentCard(s, p, t) {
  p.tell(TR('chr.inc.' + t.incident).color('gold'))
  const parts = []
  CHR_INCIDENTS[t.incident].forEach(a => {
    parts.push(dvButton('chr.a.' + t.incident + '.' + a, 'yellow', '/dune_charter answer ' + a))
    parts.push(' ')
  })
  if (t.owner == frontId(p)) dvTellraw(s, p, parts)
  else p.tell(TR('chr.crew.wait', t.name).color('gray'))
}
function chrAway(s, p, t) {
  if (hlAboard(p) != '') { p.tell(TR('chr.wait').color('gray')); return }
  p.tell(TR('chr.away', dvName(t.to)).color('yellow'))
  dvTellraw(s, p, (t.backs < CHR.backs ? [dvButton('chr.b.back', 'green', '/dune_charter back'), '  '] : []).concat([dvButton('chr.b.sell', 'red', '/dune_charter drop')]))
}
function chrGate(s, p, t) {
  const o = chrPerson(chrGet(s), t.owner)
  p.tell(TR('chr.gate', TR('chr.habit.' + t.habit)).color('gold'))
  if (chrName(o) == 'shade') p.tell(TR('chr.gate.known').color('red'))
  const bare = chrCrates(t) ? '' : '.empty'
  if (t.banned) p.tell(TR('chr.gate.banned' + bare).color('red'))
  t.secrets.forEach(x => p.tell(TR('chr.secret.' + x).color('aqua')))
  if (t.owner != frontId(p)) { p.tell(TR('chr.crew.wait', t.name).color('gray')); return }
  dvTellraw(s, p, [t.banned ? dvButton('chr.b.turn' + bare, 'gray', '/dune_charter declare') : dvButton('chr.b.declare', 'green', '/dune_charter declare', String(chrDuty(o, t))), '  ',
    dvButton('chr.b.bribe', 'gold', '/dune_charter bribe', String(chrBribe(o, t)))])
  const hide = []
  CHR_KEYS.filter(k => t.load[k] > 0).forEach(k => { hide.push(dvButton('chr.b.hide', 'yellow', '/dune_charter hide ' + k, chrGoods(k))); hide.push(' ') })
  dvTellraw(s, p, hide)
  chrBoxLine(s, p, t)
}
function chrBoxLine(s, p, t) {
  if (chrHas(t, 'box') && !t.opened && t.owner == frontId(p)) dvTellraw(s, p, [dvButton('chr.b.open', 'light_purple', '/dune_charter open')])
}
function chrRoad(s, p, t) {
  const at = chrGet(s).site[t.to]
  p.tell(TR('chr.road', TR('chr.who.' + t.to)).color('gold'))
  if (at) p.tell(TR('chr.way', String(Math.round(Math.hypot(at.x - p.x, at.z - p.z))), direction(at.x - p.x, at.z - p.z)).color('aqua'))
  CHR_KEYS.filter(k => t.load[k] > 0).forEach(k => {
    p.tell(TR('chr.care.' + k, String(t.load[k])).color('gray'))
    if (t.crew.length && chrHand(t, k) != frontId(p)) dvTellraw(s, p, [dvButton('chr.b.carry', 'aqua', '/dune_charter carry ' + k, chrGoods(k))])
  })
  chrBoxLine(s, p, t)
}
function chrFace(s, p, t) {
  const o = chrPerson(chrGet(s), t.owner), need = chrNeed(o, t.to)
  if (t.errand) chrSays(p, t.to, TR('chr.errand.face'))
  else chrSays(p, t.to, chrLine(o, t.to))
  if (chrHas(t, 'nephew')) chrSays(p, t.to, TR('chr.nephew.home'))
  if (chrHas(t, 'letter')) chrSays(p, t.to, TR('chr.letter.home'))
  if (chrHas(t, 'guest')) chrSays(p, t.to, TR('chr.guest.home'))
  if (t.owner != frontId(p)) { p.tell(TR('chr.crew.wait', t.name).color('gray')); return }
  if (t.errand) { dvTellraw(s, p, [dvButton('chr.b.hand', 'green', '/dune_charter full')]); return }
  const book = tradeLoad(s), now = tradeNow(s), full = chrQuote(o, t, 'full', book, now), fair = chrQuote(o, t, 'fair', book, now)
  CHR_KEYS.filter(k => t.load[k] > 0).forEach(k => {
    dvTellraw(s, p, [Object.assign(TO('chr.price', chrGoods(k), String(t.load[k]), String(full.by[k]), String(fair.by[k])), { color: 'yellow' })])
  })
  const parts = [dvButton('chr.b.full', 'gold', '/dune_charter full', String(full.all)), '  ', dvButton('chr.b.fair', 'green', '/dune_charter fair', String(fair.all))]
  if (chrMet(need, t)) parts.push('  ', dvButton('chr.b.gift', 'aqua', '/dune_charter gift', String(need.n), chrGoods(need.k), String(chrQuote(o, t, 'gift', book, now).all)))
  dvTellraw(s, p, parts)
}

// ---------- before the departure ----------
// the trip of the captain in the given state, or null and the reason said
function chrMine(s, p, state) {
  const t = chrOf(chrGet(s), frontId(p))
  const why = !t ? 'none' : t.owner != frontId(p) ? 'captain' : state && t.state != state ? 'late' : ''
  if (!why) return t
  chrNo(p, why)
  return null
}
function chrSignIn(s, p) {
  if (!routesOpen(p)) return
  const why = chrSign(chrGet(s), frontId(p), String(p.username), dvAtTerminal(s, p, CHR_TERMINAL) || '', tradeNow(s))
  if (why && why != 'one') { chrNo(p, why); return }
  chrPut(s)
  chrCard(s, p)
}
function chrJoin(s, p, id) {
  const d = chrGet(s), t = d.trips.filter(x => x.id == id)[0]
  if (!routesOpen(p)) return
  if (!t || t.state != 'load' || t.crew.length >= CHR.crew || dvAtTerminal(s, p, CHR_TERMINAL) != t.from) { chrNo(p, 'late'); return }
  if (chrOf(d, frontId(p))) { chrNo(p, 'one'); return }
  t.crew.push(frontId(p))
  chrPut(s)
  chrTell(s, t, TR('chr.joined', String(p.username)).color('green'))
}
function chrMore(s, p, k, n) {
  const t = chrMine(s, p, 'load')
  if (!t) return
  const why = chrPack(t, k, n)
  if (why) { chrNo(p, why); return }
  chrTouch(s, t)
  chrCard(s, p)
}
function chrErrandIn(s, p) {
  const t = chrMine(s, p, 'load')
  if (!t) return
  const why = chrErrand(chrGet(s), t)
  if (why) { chrNo(p, why); return }
  chrTouch(s, t)
  chrCard(s, p)
}
const chrStuck = (s, p) => !p.isAlive() ? 'late' : dvInCombat(s, p) ? 'combat' : p.isPassenger() ? 'riding' : dvBusy(frontId(p)) || hlAboard(p) != '' ? 'late' : ''
const chrSail = (s, p, key) => { if (!hlBoard(s, p, key)) dvSend(s, p, key) }   // dune_heighliner.js, dune_voyages.js
function chrLeave(s, p, credit) {
  const d = chrGet(s), t = chrMine(s, p, 'load')
  if (!t || !routesOpen(p)) return
  if (dvAtTerminal(s, p, CHR_TERMINAL) != t.from) { chrNo(p, 'port'); return }
  // whoever is not on the quay stays behind, and pays nothing
  t.crew = t.crew.filter(id => { let q = frontOnline(s, id); return !!q && !chrStuck(s, q) && dvAtTerminal(s, q, CHR_TERMINAL) == t.from })
  const why = chrStuck(s, p) || chrGoCheck(d, t, credit, dvCount(p, 'dune:solari'))
  if (why) { chrNo(p, why); return }
  if (!dvPort(s, t.to)) { p.tell(TR('voyage.port.failed').color('red')); return }
  const h = CHR_PORTS[t.to].house
  chrGo(d, t, credit, chrNews(warGet(s), choamEmbargoed(s, h) ? h : ''), choamDay(s), tradeNow(s))
  if (!t.credit && t.cost > 0) dvTake(p, 'dune:solari', t.cost, 'charter')
  chrPut(s)
  chrTell(s, t, TR(t.credit ? 'chr.gone.credit' : 'chr.gone', String(chrCrates(t)), String(t.cost)).color('green'))
  chrTeam(s, t).forEach(q => chrSail(s, q, t.to))
}
// The way back to one's load, after a death or a detour. Not a free passage: twice a voyage
function chrReturn(s, p) {
  const t = chrOf(chrGet(s), frontId(p)), why = !t ? 'none' : t.state == 'load' || chrHere(p, t.to) || t.backs >= CHR.backs ? 'late' : chrStuck(s, p)
  if (why) { chrNo(p, why); return }
  t.backs++
  chrTouch(s, t)
  dvSend(s, p, t.to)
}
// Money that comes back to the captain: the debt first, then the purse, now or when they return
function chrGiveBack(s, t, sum) {
  const o = chrPerson(chrGet(s), t.owner), r = chrRepay(o, sum, t.credit)
  chrPut(s)
  fieldGive(s, t.owner, 'dune:solari', r.kept, 'back.charter')
  return r
}
function chrDrop(s, p) {
  const d = chrGet(s), t = chrOf(d, frontId(p))
  if (!t) { chrNo(p, 'none'); return }
  if (t.owner != frontId(p)) {
    t.crew = t.crew.filter(id => id != frontId(p))
    CHR_KEYS.forEach(k => { if (t.hands[k] == frontId(p)) delete t.hands[k] })
    chrPut(s)
    p.tell(TR('chr.left').color('gray'))
    return
  }
  chrAbandon(s, t, 0.5)
}
function chrAbandon(s, t, part) {
  const paid = t.state != 'load', team = chrTeam(s, t)
  const r = chrGiveBack(s, t, chrBack(chrGet(s), t, part))
  chrSweep(s)
  team.forEach(q => q.tell((paid ? TR('chr.sold.guild', String(r.kept), String(r.cleared)) : TR('chr.tornup')).color('yellow')))
}

// ---------- on the way ----------
function chrAnswerIn(s, p, a) {
  const d = chrGet(s), t = chrMine(s, p, 'fly')
  if (!t) return
  const had = chrCrates(t), r = chrAnswer(d, t, a, dvCount(p, 'dune:solari'), dvCount(p, CHR.water))
  if (r.why) { chrNo(p, r.why); return }
  if (r.solari > 0) dvTake(p, 'dune:solari', r.solari, 'charter')
  if (r.water) dvTake(p, CHR.water, r.water, 'charter')
  chrTouch(s, t)
  if (r.solari < 0) fieldGive(s, t.owner, 'dune:solari', -r.solari, 'back.charter')
  chrTell(s, t, TR('chr.r.' + t.incident + '.' + a).color('gray'))
  if (chrCrates(t) < had && t.incident != 'weight') chrTell(s, t, TR('chr.quay').color('yellow'))
}
function chrOpenIn(s, p) {
  const t = chrMine(s, p, '')
  if (!t) return
  if (chrOpen(t)) { chrNo(p, 'late'); return }
  chrTouch(s, t)
  chrTell(s, t, TR('chr.box.inside').color('light_purple'))
}
function chrPass(s, p, how, under) {
  const d = chrGet(s), t = chrMine(s, p, 'customs')
  if (!t) return
  if (dvAtTerminal(s, p, 40) != t.to) { chrNo(p, 'port'); return }
  const r = chrCustoms(d, t, how, under, dvCount(p, 'dune:solari'))
  if (r.why) { chrNo(p, r.why); return }
  if (r.solari > 0) dvTake(p, 'dune:solari', r.solari, 'charter')
  chrTouch(s, t)
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:item.book.page_turn', 'player', 1, 0.8)
  if (r.took.length) chrTell(s, t, TR('chr.seized').color('red'))
  if (r.end) { chrTell(s, t, (chrCrates(t) ? TR('chr.turned') : TR('chr.turned.empty')).color('yellow')); chrAbandon(s, t, 0.75); return }
  chrTell(s, t, (r.caught ? TR('chr.caught', String(r.lost)) : how == 'declare' ? TR('chr.passed', String(r.solari)) : TR('chr.slipped')).color(r.caught ? 'red' : 'green'))
  if (r.owed > 0) chrTell(s, t, TR('chr.owed', String(r.owed)).color('gold'))
  chrTeam(s, t).forEach(q => chrRoad(s, q, t))
}
function chrCarry(s, p, k) {
  const t = chrOf(chrGet(s), frontId(p))
  if (!t || t.state != 'road' || !(t.load[k] > 0) || !chrHere(p, t.to)) { chrNo(p, 'late'); return }
  const other = frontOnline(s, chrHand(t, k))
  if (other && other.isAlive() && chrHere(other, t.to) && Math.hypot(other.x - p.x, other.z - p.z) > CHR.near) { chrNo(p, 'far'); return }
  t.hands[k] = frontId(p)
  chrTouch(s, t)
  chrTeam(s, t).forEach(q => dvTellraw(s, q, [Object.assign(TO('chr.carries', String(p.username), chrGoods(k)), { color: 'green' })]))
}

// ---------- face to face ----------
function chrClose(s, p, t) {
  const at = chrGet(s).site[t.to]
  return !!at && chrHere(p, t.to) && Math.hypot(at.x - p.x, at.z - p.z) <= CHR.near
}
function chrDeal(s, p, how) {
  const d = chrGet(s), t = chrMine(s, p, 'road')
  if (!t) return
  if (!p.isAlive() || !chrClose(s, p, t)) { chrNo(p, 'far'); return }
  // a crate is sold where its carrier stands
  if (CHR_KEYS.some(k => { let q = frontOnline(s, chrHand(t, k)); return t.load[k] > 0 && !(q && chrClose(s, q, t)) })) { chrNo(p, 'hands'); return }
  const o = chrPerson(d, t.owner), book = tradeLoad(s), r = chrSettle(d, t, how, book, tradeNow(s))
  if (r.why) { chrNo(p, r.why); return }
  if (t.errand) {
    chrPut(s)
    chrTell(s, t, TR('chr.cleared', String(r.cleared), String(o.debt)).color('green'))
    chrSweepLater(s)
    return
  }
  const profit = r.income - t.cost, levy = typeof quotaTakes == 'function' ? quotaTakes(s, profit) : 0   // dune_quota.js
  const paid = chrRepay(o, r.income - levy, t.credit)
  tradeSave(s, book)
  chrPut(s)
  // the crew shares what was earned, once the captain has their outlay back
  const crew = t.crew.filter(id => { let q = frontOnline(s, id); return !!q && chrClose(s, q, t) })
  const part = Math.max(0, Math.floor((paid.kept - (t.credit ? 0 : t.cost)) / (crew.length + 1)))
  crew.forEach(id => { fieldGive(s, id, 'dune:solari', part, 'charter'); frontOnline(s, id).tell(TR('chr.share', String(part)).color('green')) })
  const dock = typeof ctLevy == 'function' ? ctLevy(p, Math.max(0, part - levy)) : 0   // dune_contracts.js
  routesPay(p, paid.kept - part * crew.length - dock, 'charter')   // dune_plans.js
  p.tell(TR('chr.paid', String(r.income), String(t.cost)).color('green'))
  if (levy > 0) p.tell(TR('e4_quota.levy', String(levy)).color('gray'))
  if (paid.cleared > 0) p.tell(TR('chr.cleared', String(paid.cleared), String(o.debt)).color('gray'))
  if (r.box) p.tell(TR('chr.box.paid', String(CHR.box)).color('light_purple'))
  if (r.step) chrTell(s, t, TR('chr.thanks.' + t.to + '.' + (how == 'full' ? 'coin' : 'kin')).color('gold'))
  if (o.tip) p.tell(TR('chr.word').color('aqua'))
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.bell.use', 'player', 1, 0.9)
  chrSweepLater(s)
}

// ---------- the person who waits ----------
// A dry and flat spot 110 to 150 blocks from the port (nearer when a short view shows nothing), found once among the ground already loaded. Nothing is built.
function chrFindSite(s, port) {
  const d = chrGet(s), at = dvStored(s, port), level = s.getLevel(chrDim(port))
  if (d.site[port] || !at || !level) return
  const tries = chrMem.tries[port] = (chrMem.tries[port] || 0) + 1
  let best = null, rough = tries > 20 ? 900 : 7
  for (let i = 0; i < 24; i++) {
    let a = i * Math.PI / 12, far = (110 + (i % 3) * 20) * (tries > 20 ? 0.6 : 1), x = Math.floor(at.x + Math.cos(a) * far), z = Math.floor(at.z + Math.sin(a) * far)
    let ok = Array.from([[-8, -8], [8, -8], [-8, 8], [8, 8]]).every(q => level.isLoaded(new FrontPos(x + q[0], 64, z + q[1])))
    if (!ok) continue
    let bad = campRelief(level, x, z), y = frontHigh(level, x, z), under = String(level.getBlock(x, y - 1, z).id)
    if (under.indexOf('water') >= 0 || under.indexOf('lava') >= 0 || under.indexOf('ice') >= 0) bad += 500
    if (bad < rough) { rough = bad; best = { x: x, z: z } }
  }
  if (!best) return
  d.site[port] = best
  chrPut(s)
}
const chrFolk = (s, port) => {
  const level = s.getLevel(chrDim(port)), out = []
  if (level) level.getEntities().forEach(en => { if (en.tags.contains('dune_chr')) out.push(en) })
  return out
}
function chrSummon(s, port, at) {
  const level = s.getLevel(chrDim(port))
  if (!level.isLoaded(new FrontPos(at.x, 64, at.z))) return
  const look = CHR_LOOK[port], pos = `${at.x + 0.5} ${frontHigh(level, at.x, at.z)} ${at.z + 0.5}`
  const run = c => s.runCommandSilent(`execute in ${chrDim(port)} positioned ${pos} run ${c}`)
  run(`easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/${look[0]}.npc.snbt ${pos}`)
  run(`tag @e[type=easy_npc:humanoid,tag=dune_npc_${look[0]},distance=..2,limit=1,sort=nearest] add dune_chr`)
  run(`tag @e[type=easy_npc:humanoid,tag=dune_chr,distance=..2] remove dune_npc_${look[0]}`)
  run(`data merge entity @e[type=easy_npc:humanoid,tag=dune_chr,distance=..2,limit=1] {CustomName:'${JSON.stringify(Object.assign(TO('chr.who.' + port), { insertion: look[1] }))}'}`)
}
// There while a voyage needs them and somebody is near; one, never two
function chrPeople(s) {
  const d = chrGet(s)
  Object.keys(CHR_PORTS).forEach(port => {
    const at = d.site[port], due = d.trips.filter(t => t.to == port && t.state == 'road')
    const seen = !!at && due.some(t => chrTeam(s, t).some(p => chrHere(p, port) && Math.hypot(at.x - p.x, at.z - p.z) < CHR_SEE))
    if (!chrMem.folk) chrMem.folk = {}
    if (!seen && !chrMem.folk[port]) return
    const here = chrFolk(s, port)
    here.slice(seen ? 1 : 0).forEach(en => en.discard())
    if (seen && !here.length) chrSummon(s, port, at)
    chrMem.folk[port] = seen
  })
}
const chrSweep = s => { if (chrMem.folk) chrPeople(s) }
const chrSweepLater = s => { s.scheduleInTicks(100, () => chrPeople(s)) }
// Read back from a chunk: the one of before a stop, or of a road since closed. A new one gets its tag after it has appeared
EntityEvents.spawned('easy_npc:humanoid', e => { if (e.entity.getTags().contains('dune_chr')) e.cancel() })
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server
  if (!p || !s || String(e.hand) != 'MAIN_HAND' || String(e.target.type) != 'easy_npc:humanoid' || !e.target.tags.contains('dune_chr')) return
  const name = String(p.username)
  s.scheduleInTicks(1, () => { let q = playerNamed(s, name); if (q) chrCard(s, q) })
  e.cancel()
})

// ---------- the clock ----------
function chrGround(s, p) {
  const id = frontId(p), was = chrMem.last[id], dim = String(p.level.dimension)
  chrMem.last[id] = { x: p.x, z: p.z, dim: dim }
  const wet = p.isInWater() == true || p.level.isRainingAt(p.blockPosition()) == true
  // a passage or a new life is not a run
  return { moved: was && was.dim == dim && p.isAlive() ? Math.hypot(p.x - was.x, p.z - was.z) : 0, sky: p.level.canSeeSky(p.blockPosition()) == true,
    night: p.level.isDay() != true, wet: wet, crouch: p.isCrouching() == true }
}
function chrRoadSecond(s, t) {
  const team = chrTeam(s, t).filter(p => p.isAlive() && chrHere(p, t.to)), ground = {}
  team.forEach(p => { ground[frontId(p)] = chrGround(s, p) })
  CHR_KEYS.forEach(k => {
    const at = ground[chrHand(t, k)]
    if (at && chrSecond(t, k, at)) chrTell(s, t, TR('chr.lost.' + k).color('red'))
  })
  if (!chrCrates(t)) { chrTell(s, t, TR('chr.empty').color('red')); chrAbandon(s, t, 0.5); return }
  const site = chrGet(s).site[t.to]
  team.forEach(p => {
    const bar = ['']
    CHR_KEYS.filter(k => t.load[k] > 0 && chrHand(t, k) == frontId(p)).forEach(k => {
      let g = Math.round(t.gauge[k])
      bar.push(Object.assign(TO('chr.bar.' + k, String(g)), { color: g < 40 ? 'green' : g < 75 ? 'yellow' : 'red' }), '  ')
    })
    if (site) bar.push(Object.assign(TO('chr.bar.way', String(Math.round(Math.hypot(site.x - p.x, site.z - p.z)))), { color: 'aqua' }))
    s.runCommandSilent(`title ${p.username} actionbar ${JSON.stringify(bar)}`)
  })
}
function chrSecondIn(s) {
  const d = chrGet(s), now = tradeNow(s)
  chrMem.clock++
  if (!chrMem.clean) { chrMem.clean = true; Object.keys(CHR_PORTS).forEach(port => chrFolk(s, port).forEach(en => en.discard())) }   // left by a /reload
  if (!d.trips.length) return
  d.trips.slice().forEach(t => {
    if (chrOld(t, now)) { chrAbandon(s, t, 0.5); return }
    if (t.state == 'fly' && !t.told && now - t.last >= 200) {
      t.told = true
      chrTeam(s, t).forEach(p => chrIncidentCard(s, p, t))
    }
    if (t.state == 'fly' && t.answer) {
      let p = frontOnline(s, t.owner)
      if (p && p.isAlive() && dvAtTerminal(s, p, 40) == t.to) { t.state = 'customs'; chrTeam(s, t).forEach(q => chrGate(s, q, t)) }
    }
    if (t.state == 'customs' || t.state == 'road') chrFindSite(s, t.to)
    if (t.state == 'road') chrRoadSecond(s, t)
  })
  if (chrMem.clock % 5 == 0) chrPeople(s)
  chrPut(s)
}
ServerEvents.tick(e => { if (e.server.tickCount % 20 == 7) chrSecondIn(e.server) })
EntityEvents.death('minecraft:player', e => {
  const s = e.entity.server
  if (!s) return
  const id = frontId(e.entity), t = chrOf(chrGet(s), id), k = t ? chrFell(t, id) : ''
  if (!k) return
  chrPut(s)
  chrTell(s, t, TR('chr.fell').color('red'))
})
PlayerEvents.loggedIn(e => {
  const s = e.server, name = String(e.player.username)
  s.scheduleInTicks(260, () => {
    let p = playerNamed(s, name)
    if (p && chrOf(chrGet(s), frontId(p))) dvTellraw(s, p, [dvButton('chr.b.card', 'gold', '/dune_charter')])
  })
})
// The counter of CHOAM (dune_choam.js)
function chrCounter(s, p) {
  if (dvTravelOpen(p)) dvTellraw(s, p, [dvButton('chr.open', 'gold', '/dune_charter')])
}

// ---------- commands ----------
// For the operators. habit_*: what the inspector opens; inc_*: the next incident; site: beside the person; end: tears the record
function chrTest(s, p, what) {
  const d = chrGet(s), t = chrOf(d, frontId(p)), q = what.split('_')
  if (what == 'reset') { delete d.people[frontId(p)]; chrPut(s); p.tell(TR('chr.tornup').color('gray')); return }
  if (!t) { chrNo(p, 'none'); return }
  if (q[0] == 'habit') t.habit = q[1]
  if (q[0] == 'inc' && t.state == 'fly' && !t.answer) { t.incident = q[1]; chrIncidentCard(s, p, t) }
  if (what == 'site' && d.site[t.to]) s.runCommandSilent(`execute in ${chrDim(t.to)} run spreadplayers ${d.site[t.to].x} ${d.site[t.to].z} 0 6 false ${p.username}`)
  if (what == 'end') { chrAbandon(s, t, 0.5); return }
  chrPut(s)
}
ServerEvents.commandRegistry(e => {
  const C = e.commands
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  let root = C.literal('dune_charter').executes(later(chrCard)), join = C.literal('join'), answer = C.literal('answer')
  // the record keeps rising numbers: the button names the voyage, not its place in the list
  join = join.then(C.argument('id', e.arguments.INTEGER.create(e)).executes(c => {
    const id = e.arguments.INTEGER.getResult(c, 'id')
    return later((s, p) => chrJoin(s, p, Number(id)))(c)
  }))
  Array.from(['hide', 'pay', 'hand', 'fur', 'rice', 'water', 'take', 'refuse', 'keep', 'tell', 'report']).forEach(a => { answer = answer.then(C.literal(a).executes(later((s, p) => chrAnswerIn(s, p, a)))) })
  Array.from([['more', (s, p, k) => chrMore(s, p, k, 1)], ['less', (s, p, k) => chrMore(s, p, k, -1)], ['hide', (s, p, k) => chrPass(s, p, 'hide', k)], ['carry', chrCarry]]).forEach(q => {
    let part = C.literal(q[0])
    Array.from(['rice', 'fur', 'shigawire']).forEach(k => { part = part.then(C.literal(k).executes(later((s, p) => q[1](s, p, k)))) })
    root = root.then(part)
  })
  Array.from([['sign', chrSignIn], ['go', (s, p) => chrLeave(s, p, false)], ['credit', (s, p) => chrLeave(s, p, true)], ['errand', chrErrandIn], ['drop', chrDrop], ['back', chrReturn],
    ['open', chrOpenIn], ['declare', (s, p) => chrPass(s, p, 'declare', '')], ['bribe', (s, p) => chrPass(s, p, 'bribe', '')],
    ['full', (s, p) => chrDeal(s, p, 'full')], ['fair', (s, p) => chrDeal(s, p, 'fair')], ['gift', (s, p) => chrDeal(s, p, 'gift')]]).forEach(q => {
    root = root.then(C.literal(q[0]).executes(later(q[1])))
  })
  Array.from(['habit_rice', 'habit_fur', 'habit_shigawire', 'inc_guest', 'inc_cold', 'inc_box', 'inc_weight', 'site', 'end', 'reset']).forEach(what => {
    root = root.then(C.literal(what).requires(x => x.hasPermission(2)).executes(later((s, p) => chrTest(s, p, what))))
  })
  e.register(root.then(join).then(answer))
})
