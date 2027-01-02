// The town council in the game: the colony read from MineColonies, the works checked, the chronometer and /dune_council.
// Rules: dune_council_engine.js. Matters: dune_council_cards.js and dune_council_more.js. The council is the pack's own invention.
const CouncilColonies = Java.loadClass('com.minecolonies.api.colony.IColonyManager')
const CouncilTeams = Java.loadClass('dev.ftb.mods.ftbteams.api.FTBTeamsAPI')
const COUNCIL_SESSION = 'dcos' + Math.floor(Math.random() * 1e9)
const COUNCIL_KEY = 'dune_council', COUNCIL_AT = 6, COUNCIL_HALL = 8, COUNCIL_WAKE = 48, COUNCIL_OUT = 64, COUNCIL_HISTORY = 12
const COUNCIL_KEPT = 'dune_council_kept', COUNCIL_SHOW = 48, COUNCIL_SIGN = 7
const COUNCIL_SHARE = ['dop', 'dune_front', 'dune_battle', 'dune_field', 'drd', 'dco'] // the soldiers under the common limit
const councilMem = { clock: 0, seen: {}, kept: null, sure: {}, full: {} }

// the only blocks the two placement handlers look at (worked out late: the cards load after this file)
function councilBlocks() {
  if (councilMem.blocks) return councilMem.blocks
  const out = {}
  Object.keys(COUNCIL_MATTERS).forEach(id => Object.keys(COUNCIL_MATTERS[id].cards).forEach(card => {
    let answers = COUNCIL_MATTERS[id].cards[card].answers
    Object.keys(answers).forEach(a => {
      let w = answers[a].work
      if (w && w.type === 'blocks') w.list.forEach(x => { out[x[0]] = true })
    })
  }))
  councilMem.blocks = out
  return out
}

// ---------- saved data ----------
const councilData = s => frontJson(s, COUNCIL_KEY, { colonies: {}, paid: {}, history: [] })
const councilKeep = (s, data) => frontKeep(s, COUNCIL_KEY, data)
const councilKey = c => String(c.getDimension().location()) + '#' + c.getID()
const councilState = (data, key) => data.colonies[key] || (data.colonies[key] = councilFresh())

// ---------- the colony ----------
const councilRank = (c, p) => c.getPermissions().getRank(p.uuid).isColonyManager()
const councilManagers = (s, c) => joueurs(s).filter(p => councilRank(c, p))
const councilHere = p => CouncilColonies.getInstance().getColonyByPosFromWorld(p.level, p.blockPosition())
function councilAll() {
  const out = []
  CouncilColonies.getInstance().getAllColonies().forEach(c => out.push(c))
  return out
}
const councilByKey = key => councilAll().filter(c => councilKey(c) === key)[0] || null
// the colony the player stands in, if they run it; else the only one they run
function councilMine(p) {
  const here = councilHere(p)
  if (here != null && councilRank(here, p)) return here
  const mine = councilAll().filter(c => councilRank(c, p))
  return mine.length === 1 ? mine[0] : null
}
function councilFacts(c) {
  const buildings = []
  c.getServerBuildingManager().getBuildings().values().forEach(b => {
    let at = b.getPosition()
    buildings.push({ type: String(b.getBuildingType().getRegistryName().getPath()), level: Number(b.getBuildingLevel()),
      at: at.getX() + ',' + at.getY() + ',' + at.getZ(), x: at.getX(), y: at.getY(), z: at.getZ() })
  })
  return { citizens: Number(c.getCitizenManager().getCurrentCitizenCount()), dim: String(c.getDimension().location()), buildings: buildings }
}
// three citizens of the colony speak for a matter, always the same ones for the same matter and colony
function councilNames(c, id) {
  const names = []
  c.getCitizenManager().getCitizens().forEach(d => names.push(String(d.getName())))
  names.sort()
  let start = c.getID()
  for (let i = 0; i < id.length; i++) start += id.codePointAt(i)
  const step = Math.max(1, Math.floor(names.length / 3))
  return [0, 1, 2].map(i => names.length ? names[(start + i * step) % names.length] : '?')
}
// matters pay once per team: the FTB team of the colony's owner
function councilTeam(c) {
  const owner = c.getPermissions().getOwner()
  if (CouncilTeams.api().isManagerLoaded()) {
    let team = CouncilTeams.api().getManager().getTeamForPlayerID(owner)
    if (team.isPresent()) return String(team.get().getId())
  }
  return String(owner)
}
// Who is asked before a matter pays: the colony, the FTB team of its owner, the owner. `all`: who is marked as paid, the
// members of that team too. So neither a new team nor the new colony of somebody already paid pays a second time
function councilPayees(c, all) {
  const owner = c.getPermissions().getOwner(), list = [councilKey(c)]
  if (!owner) return list
  const add = id => { if (list.indexOf(String(id)) < 0) list.push(String(id)) }
  add(councilTeam(c))
  add(owner)
  if (all && CouncilTeams.api().isManagerLoaded()) {
    let team = CouncilTeams.api().getManager().getTeamForPlayerID(owner)
    if (team.isPresent()) team.get().getMembers().forEach(add)
  }
  return list
}
// data.got: { payee: { house: [gifts], cycle: { m: { matter: 1 when closed, or [cards] }, r: { house: standing } } } }
function councilMarks(data, id, cycle) {
  if (!data.got) data.got = {}
  const all = data.got[id] = data.got[id] || { house: [] }
  Object.keys(all).forEach(k => { if (k != 'house' && Number(k) < cycle - 1) delete all[k] })
  if (!all[cycle]) all[cycle] = { m: {}, r: {} }
  return all[cycle]
}
const councilCycle = s => Number(eraLoad(s).cycle) || 0
const councilAge = s => Number(eraLoad(s).era) || 1

// ---------- what the players read ----------
const councilTitle = id => TR(councilMatterKey(id) + '.title')
const councilText = (cur, what) => councilMatterKey(cur.id) + '.' + cur.card + '.' + what
const councilTell = (s, c, parts) => councilManagers(s, c).forEach(p => parts.forEach(t => p.tell(t)))
const councilWhy = why => TR('council.why.' + why.key, why.key === 'building' || why.key === 'level' ? TR(councilWordKey('building', why.arg))
  : why.key === 'law' ? TR(councilWordKey('law', why.arg)) : String(why.arg || ''))
function councilSeeTypes(card, facts) {
  const have = card.see.filter(t => councilOf(facts, [t]).length)
  return have.length > 3 ? TR('council.see.workshop') : councilList(have.length ? have : [card.see[0]])
}
function councilList(types) {
  const list = TR(councilWordKey('building', types[0]))
  types.slice(1).forEach(t => list.append(Text.of(', ')).append(TR(councilWordKey('building', t))))
  return list
}
const councilBlockName = id => Text.translate('block.' + id.replace(':', '.'))
const councilItemName = id => Item.of(id).getHoverName()

// the work under way, one line per thing asked
function councilWorkLines(w) {
  if (!w) return []
  if (w.type === 'blocks') {
    let lines = []
    w.list.forEach(x => {
      lines.push(TR('council.work.blocks', councilBlockName(x.id), String(x.at.length), String(x.n)))
      if (x.rule) lines.push(councilRule(x.rule))
    })
    return lines
  }
  if (w.type === 'trail' && w.legs) {
    let leg = w.legs[w.step], mark = TR('tr_trail.' + w.mark)
    return [leg.seen ? TR('tr_work.follow', mark, String(w.step + 1), String(w.legs.length))
      : TR('tr_work.trail', String(leg.x), String(leg.z), mark)]
  }
  if (w.type === 'inquiry' && w.list) return councilInquiryLines(w)
  if (w.type === 'give') return [TR('council.work.give', councilItemName(w.item), String(w.have), String(w.n))]
  if (w.type === 'level') return [TR('council.work.level', councilList(w.types))]
  if (w.type === 'visit') return [TR('council.work.visit', TR(councilWordKey('building', w.building)), String(w.seen.length), String(w.n))]
  const at = w.at ? [String(w.at.x), String(w.at.z)] : ['?', '?']
  if (w.foe && w.foe !== 'paymaster') return [TR('tr_work.fight', TR('tr_foe.' + w.foe), String(w.men - w.dead), at[0], at[1])]
  return [TR('council.work.fight', String(w.men - w.dead), at[0], at[1])]
}
const councilRule = rule => rule.near ? TR('tr_rule.near', councilList(rule.near.slice(0, 3)), String(rule.r))
  : TR(rule.apart ? 'tr_rule.apart' : 'tr_rule.high', String(rule.apart || rule.high))
// what each of the four said, once somebody went to hear them
function councilInquiryLines(w) {
  const lines = [TR('tr_work.inquiry', String(w.heard.length))]
  w.list.forEach((st, i) => {
    if (w.heard.indexOf(i) < 0) lines.push(TR('tr_inq.at', w.names[i], TR(councilWordKey('building', w.where[i].type)), String(w.where[i].x), String(w.where[i].z)))
    else lines.push(TR('tr_inq.' + st.say, w.names[i], w.names[st.a], st.b >= 0 ? w.names[st.b] : ''))
  })
  return lines
}
function councilGauges(col) {
  return TR.apply(null, ['council.gauges'].concat(COUNCIL_GAUGES.map(k => String(col.g[k]))))
}

function councilShowCard(s, p, c, col) {
  const cur = col.cur, card = councilCard(cur)
  p.tell(TR('council.matter', councilTitle(cur.id)).color('gold'))
  p.tell(TR(councilText(cur, 'intro')))
  for (let i = 1; i <= card.say; i++) p.tell(TR(councilText(cur, 'say' + i), cur.names[(i - 1) % cur.names.length]).color('gray'))
  if (cur.phase === 'see') { p.tell(TR('council.see', councilSeeTypes(card, councilFacts(c))).color('yellow')); return }
  if (cur.phase === 'work') {
    p.tell(TR('council.chosen', TR(councilText(cur, 'a.' + cur.answer))).color('yellow'))
    councilWorkLines(cur.work).forEach(line => p.tell(line.color('white')))
    if (cur.work.type === 'inquiry' && cur.work.list && cur.work.heard.length >= 4) {
      let row = cur.work.names.map((name, i) => cur.work.cleared.indexOf(i) >= 0 ? null : dvButton('tr_button.accuse', 'red', '/dune_council accuse ' + (i + 1), name)).filter(b => b != null)
      dvTellraw(s, p, row)
    }
    let parts = []
    if (cur.work.type === 'give') parts.push(dvButton('council.button.give', 'green', '/dune_council give'))
    parts.push(dvButton('council.button.reconsider', 'gray', '/dune_council reconsider'), ' ', dvButton('csl.pick', 'dark_red', '/dune_council stop', TO('csl.do.council_stop')))
    dvTellraw(s, p, parts)
    return
  }
  const facts = councilFacts(c)
  Object.keys(card.answers).forEach(id => {
    let a = card.answers[id], why = councilClosed(col, facts, a)
    if (why) p.tell(TR('council.closed', TR(councilText(cur, 'a.' + id)), councilWhy(why)).color('dark_gray'))
    else {
      dvTellraw(s, p, [dvButton(councilText(cur, 'a.' + id), 'aqua', '/dune_council choose ' + id)])
      if (a.law) p.tell(TR('council.makes_law', TR(councilWordKey('law', a.law))).color('dark_aqua'))
    }
  })
  if (Object.keys(cur.votes).length) p.tell(TR('council.votes', String(Object.keys(cur.votes).length), String(councilManagers(s, c).length)).color('gray'))
}

function councilBoard(s, p) {
  const c = councilMine(p)
  if (!c) { p.tell(TR('council.no_colony').color('red')); return }
  const data = councilData(s), col = councilState(data, councilKey(c))
  p.tell(TR('council.head', String(c.getName())).color('gold'))
  p.tell(councilGauges(col))
  if (typeof qtrDoor == 'function') qtrDoor(s, p) // dune_quarters.js
  councilCrisis(col).forEach(k => p.tell(TR('council.crisis', TR('council.gauge.' + k)).color('red')))
  col.laws.forEach(law => dvTellraw(s, p, [TO('council.law.line', TO(councilWordKey('law', law))),
    dvButton('council.button.repeal', 'dark_red', '/dune_council repeal ' + law)]))
  col.opened.forEach(h => p.tell(TR('council.house.' + h).color('green')))
  const past = Object.keys(col.done)
  if (past.length) {
    let id = past[past.length - 1], done = col.done[id], first = done.path[0]
    p.tell(TR('council.memory', done.names[1], councilTitle(id), TR(councilMatterKey(id) + '.' + first[0] + '.r.' + first[1])).color('gray'))
  }
  if (col.cur) { councilShowCard(s, p, c, col); return }
  const next = councilNext(col, councilFacts(c), councilCycle(s), councilAge(s))
  if (next.why) { p.tell(councilWhy(next.why).color('gray')); return }
  dvTellraw(s, p, [TO('council.waiting', TO(councilMatterKey(next.id) + '.title')), dvButton('council.button.hear', 'green', '/dune_council hear')])
}

// ---------- the commands ----------
function councilHear(s, p, forced) {
  const c = councilHere(p)
  if (c == null || !councilRank(c, p)) { p.tell(TR('council.stand_in').color('red')); return }
  const data = councilData(s), col = councilState(data, councilKey(c))
  if (col.cur) { councilShowCard(s, p, c, col); return }
  const facts = councilFacts(c), cycle = councilCycle(s)
  let next = forced ? { id: forced } : councilNext(col, facts, cycle, councilAge(s))
  if (forced && councilMissing(facts, forced)) next = { why: councilMissing(facts, forced) }
  if (next.why) { p.tell(councilWhy(next.why).color('red')); return }
  councilBegin(col, next.id, frontPlayerCount(s), cycle, councilNames(c, next.id))
  councilKeep(s, data)
  councilManagers(s, c).forEach(q => councilShowCard(s, q, c, col))
}

// the consequences of a finished work
function councilSettle(s, c, data, col) {
  const cur = col.cur, team = councilTeam(c), key = team + '/' + cur.id + '/' + cur.cycle
  // data.paid and data.rep: what was saved by team only, before data.got; still read, no longer written
  const payees = councilPayees(c, true), marks = payees.map(k => councilMarks(data, k, cur.cycle))
  const askable = councilPayees(c), asked = marks.slice(0, askable.length)
  const pay = !data.paid[key] && !asked.some(g => g.m[cur.id] === 1)
  // each card pays once: a matter set aside then heard again does not pay twice
  const card = cur.card, had = !!data.paid[key + '/' + card] || asked.some(g => !!g.m[cur.id] && g.m[cur.id] !== 1 && g.m[cur.id].indexOf(card) >= 0)
  const work = councilAnswer(cur).work, min = work ? councilAnswer(cur).min : 0
  if (work) councilLog(cur, 'work', min)
  const id = cur.id, log = cur.log, n = cur.n, built = cur.work
  const out = councilApply(col)
  const told = [TR(councilMatterKey(id) + '.' + out.card + '.r.' + out.answer).color('yellow')]
  Object.keys(out.gauges).forEach(k => told.push(TR('council.moved', TR('council.gauge.' + k),
    (out.gauges[k] > 0 ? '+' : '') + out.gauges[k], String(col.g[k])).color(out.gauges[k] > 0 ? 'green' : 'red')))
  if (out.law) told.push(TR('council.law.adopted', TR(councilWordKey('law', out.law))).color('aqua'))
  councilTell(s, c, told)
  if (pay && !had) {
    // never more than COUNCIL_REP_CAP with one house in an age, however many matters are settled
    let used = Object.assign({}, (data.rep || {})[team + '/rep/' + cur.cycle] || {})
    asked.forEach(g => Object.keys(g.r).forEach(h => { used[h] = Math.max(used[h] || 0, g.r[h]) }))
    let given = councilRepShare(used, out.reps)
    marks.forEach(g => Object.keys(used).forEach(h => { g.r[h] = Math.max(g.r[h] || 0, used[h]) }))
    councilManagers(s, c).forEach(p => addReps(p, given, 'council'))
  }
  if (work && work.type === 'blocks') councilHold(s, c, built)
  marks.forEach(g => { if (g.m[id] !== 1 && (g.m[id] = g.m[id] || []).indexOf(card) < 0) g.m[id].push(card) })
  out.opened.forEach(k => {
    let house = COUNCIL_HOUSES[k], gift = 'house/' + team + '/' + house.id
    councilTell(s, c, [TR('council.house.' + house.id).color('green')])
    if (!data.paid[gift] && !askable.some(q => data.got[q].house.indexOf(house.id) >= 0)) councilManagers(s, c).forEach(p => { p.give(Item.of(house.item, house.n)); ledItem(p, house.item, house.n, 'council') })
    payees.forEach(q => { if (data.got[q].house.indexOf(house.id) < 0) data.got[q].house.push(house.id) })
  })
  if (out.ended) {
    if (pay && typeof eraDeed == 'function') eraDeed(s, 'matter') // dune_eras.js
    marks.forEach(g => { g.m[id] = 1 })
    data.history.unshift({ id: id, n: n, log: log, state: 'won' })
    data.history = data.history.slice(0, COUNCIL_HISTORY)
    councilTell(s, c, [TR('council.closed_matter', councilTitle(id)).color('gold'), councilGauges(col)])
  } else councilManagers(s, c).forEach(p => councilShowCard(s, p, c, col))
}

// enough votes: the answer is taken, and a decree settles at once
function councilResolve(s, c, data, col) {
  const cur = col.cur
  if (!cur || cur.phase !== 'choose') return false
  const card = councilCard(cur), online = councilManagers(s, c).map(frontId)
  const picked = councilDecide(cur.votes, online, String(c.getPermissions().getOwner()), Object.keys(card.answers))
  if (!picked) return false
  const why = councilTake(col, councilFacts(c), picked)
  if (why) {
    cur.votes = {}
    councilTell(s, c, [councilWhy(why).color('red')])
    return true
  }
  councilTell(s, c, [TR('council.decided', TR(councilText(cur, 'a.' + picked))).color('gold')])
  if (cur.work) {
    councilDraw(c, cur.work)
    councilManagers(s, c).forEach(p => councilShowCard(s, p, c, col))
  } else councilSettle(s, c, data, col)
  return true
}

function councilChoose(s, p, id) {
  const c = councilMine(p)
  if (!c) { p.tell(TR('council.no_colony').color('red')); return }
  const data = councilData(s), col = councilState(data, councilKey(c)), cur = col.cur
  if (!cur || cur.phase !== 'choose' || !councilCard(cur).answers[id]) { p.tell(TR('council.why.not_now').color('red')); return }
  const why = councilClosed(col, councilFacts(c), councilCard(cur).answers[id])
  if (why) { p.tell(councilWhy(why).color('red')); return }
  cur.votes[frontId(p)] = id
  if (!councilResolve(s, c, data, col)) councilTell(s, c, [TR('council.voted', p.username, TR(councilText(cur, 'a.' + id))).color('gray')])
  councilKeep(s, data)
}

// the colony of a command that needs a matter under way
function councilAct(s, p, fn) {
  const c = councilMine(p)
  if (!c) { p.tell(TR('council.no_colony').color('red')); return }
  const data = councilData(s), col = councilState(data, councilKey(c))
  fn(c, data, col)
  councilKeep(s, data)
}

function councilGive(s, p) {
  councilAct(s, p, (c, data, col) => {
    const w = col.cur && col.cur.work
    if (!w || w.type !== 'give') { p.tell(TR('council.why.not_now').color('red')); return }
    const hall = councilFacts(c).buildings.filter(b => b.type === 'townhall')[0]
    if (!hall || String(p.level.dimension) !== String(c.getDimension().location()) || Math.hypot(p.x - hall.x, p.z - hall.z) > COUNCIL_HALL) {
      p.tell(TR('council.at_hall').color('red'))
      return
    }
    const n = Math.min(w.n - w.have, dvCount(p, w.item))
    if (n <= 0) { p.tell(TR('council.nothing').color('red')); return }
    dvTake(p, w.item, n, 'council')
    w.have += n
    councilWorkLines(w).forEach(line => councilTell(s, c, [line.color('white')]))
    if (w.have >= w.n) councilSettle(s, c, data, col)
  })
}
// goods already handed over for a work that is dropped go back to the manager who drops it
function councilRefund(p, w) {
  if (!w || w.type !== 'give') return
  let left = w.have
  while (left > 0) {
    let n = Math.max(1, Math.min(left, Item.of(w.item).getMaxStackSize()))
    p.give(Item.of(w.item, n))
    left -= n
  }
  ledItem(p, w.item, w.have, 'back.council')
}
function councilBack(s, p) {
  councilAct(s, p, (c, data, col) => {
    const w = col.cur && col.cur.work
    if (!councilReconsider(col)) { p.tell(TR('council.why.not_now').color('red')); return }
    councilRefund(p, w)
    councilSweep(s, c)
    councilShowCard(s, p, c, col)
  })
}
function councilStop(s, p) {
  councilAct(s, p, (c, data, col) => {
    if (!col.cur) { p.tell(TR('council.why.not_now').color('red')); return }
    councilRefund(p, col.cur.work)
    councilDrop(col)
    councilSweep(s, c)
    councilTell(s, c, [TR('council.stopped').color('gray')])
  })
}
function councilLawOff(s, p, law) {
  councilAct(s, p, (c, data, col) => {
    if (!councilRepeal(col, law)) { p.tell(TR('council.why.not_now').color('red')); return }
    councilTell(s, c, [TR('council.law.repealed', TR(councilWordKey('law', law)), TR('council.gauge.' + COUNCIL_LAWS[law]),
      String(COUNCIL_REPEAL)).color('red')])
  })
}

// ---------- what the town keeps ----------
// The blocks of a settled work belong to the town: they would otherwise be picked up and placed again for the next matter.
// Kept apart from the matters, because this list is only read when such a block is broken.
const councilKeptAll = s => councilMem.kept || (councilMem.kept = frontJson(s, COUNCIL_KEPT, {}))
function councilHold(s, c, w) {
  const all = councilKeptAll(s), key = councilKey(c), mine = all[key] = all[key] || {}
  w.list.forEach(x => x.at.forEach(a => { mine[a.join(',')] = x.id }))
  frontKeep(s, COUNCIL_KEPT, all)
}
// true when the block belongs to a town: the first blow only warns, the second one breaks it and gives nothing back
function councilKeeps(e) {
  const p = e.player, b = e.block, id = String(b.id)
  if (p == null || !e.server || !councilBlocks()[id]) return false
  const all = councilKeptAll(e.server), dim = String(p.level.dimension) + '#', spot = b.x + ',' + b.y + ',' + b.z
  const key = Object.keys(all).filter(k => k.indexOf(dim) === 0 && all[k][spot])[0]
  if (!key) return false
  if (all[key][spot] !== id) { // something else stands there now
    delete all[key][spot]
    frontKeep(e.server, COUNCIL_KEPT, all)
    return false
  }
  const who = frontId(p) + '@' + spot, now = Date.now()
  if (!councilMem.sure[who] || now - councilMem.sure[who] > 10000) {
    councilMem.sure = {}
    councilMem.sure[who] = now
    p.tell(TR('tr_kept.warn').color('yellow'))
    return true
  }
  councilMem.sure = {}
  delete all[key][spot]
  frontKeep(e.server, COUNCIL_KEPT, all)
  b.set('minecraft:air')
  p.tell(TR('tr_kept.gone').color('gray'))
  return true
}

// ---------- works drawn once for a colony ----------
function councilShuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    let k = Math.floor(Math.random() * (i + 1)), x = list[i]
    list[i] = list[k]
    list[k] = x
  }
}
const councilRadius = c => {
  const at = c.getCenter()
  return councilFacts(c).buildings.reduce((m, b) => Math.max(m, Math.hypot(b.x - at.getX(), b.z - at.getZ())), 0)
}
function councilDraw(c, w) {
  if (w.type === 'fight') { if (!w.at) councilPlace(c, w); return }
  if (w.type === 'trail' && !w.legs) {
    w.legs = councilTrail(Math.random, c.getCenter().getX(), c.getCenter().getZ(), councilRadius(c) + COUNCIL_OUT)
    return
  }
  if (w.type !== 'inquiry' || w.list) return
  const facts = councilFacts(c), names = [], drawn = councilInquiry(Math.random)
  c.getCitizenManager().getCitizens().forEach(d => names.push(String(d.getName())))
  councilShuffle(names)
  w.names = [0, 1, 2, 3].map(i => {
    const name = names.length ? names[i % names.length] : '?'
    // two citizens of the same name must not be mistaken for each other
    return names.slice(0, i).indexOf(name) >= 0 || i >= names.length ? name + ' (' + (i + 1) + ')' : name
  })
  const homes = facts.buildings.filter(b => b.level >= 1)
  councilShuffle(homes)
  // people are met where players can recognise the building: only types that have a name here
  const known = homes.filter(b => councilKnown(b.type)), list = known.length ? known : homes
  w.where = [0, 1, 2, 3].map(i => list[i % list.length]).map(b => ({ type: b.type, x: b.x, y: b.y, z: b.z }))
  w.list = drawn.list
  w.liar = drawn.liar
}
const councilKnown = type => COUNCIL_FIRST_WORDS.building.indexOf(type) >= 0 || COUNCIL_MORE_BUILDINGS.indexOf(type) >= 0

function councilTrailTick(s, c, w, managers, dim, show) {
  councilDraw(c, w)
  const level = s.getLevel(dim), leg = w.legs[w.step]
  const there = managers.filter(p => String(p.level.dimension) === dim)
  const at = (x, z, r) => there.filter(p => Math.hypot(p.x - x, p.z - z) <= r).length > 0
  if (!leg.seen && at(leg.x, leg.z, COUNCIL_SIGN)) {
    leg.seen = true
    councilTell(s, c, [TR('tr_trail.here', TR('tr_trail.' + w.mark)).color('yellow')])
  }
  if (there.length && show) {
    // the two tracks: heavy steps are wide and close together, light ones small and far apart
    councilSteps(level, there, leg, leg.good, w.mark === 'deep')
    if (!leg.wrong) councilSteps(level, there, leg, leg.bad, w.mark !== 'deep')
  }
  if (leg.seen && !leg.wrong && at(leg.bad[0], leg.bad[1], COUNCIL_SIGN)) {
    leg.wrong = true
    councilTell(s, c, [TR('tr_trail.lost', String(leg.x), String(leg.z)).color('red')])
  }
  // walking straight to the end without having read the sign does not count: the place is only known from the tracks
  if (leg.seen && at(leg.good[0], leg.good[1], COUNCIL_SIGN)) {
    w.step++
    if (w.step < w.legs.length) councilTell(s, c, [TR('tr_trail.next', String(w.step), String(w.legs.length)).color('green')])
  }
  return w.step >= w.legs.length
}
function councilSteps(level, there, from, to, deep) {
  const dust = deep ? new EnfDust(new EnfVec3f(0.45, 0.25, 0.12), 2.4) : new EnfDust(new EnfVec3f(0.95, 0.9, 0.75), 1.1) // dune_enfeil.js
  const long = Math.hypot(to[0] - from.x, to[1] - from.z), dx = (to[0] - from.x) / long, dz = (to[1] - from.z) / long
  for (let d = 2, i = 0; d < long; d += deep ? 2 : 5, i++) {
    let x = from.x + dx * d + dz * (i % 2 ? 0.4 : -0.4), z = from.z + dz * d - dx * (i % 2 ? 0.4 : -0.4)
    if (!there.some(p => Math.hypot(p.x - x, p.z - z) < COUNCIL_SHOW)) continue
    if (!level.isLoaded(new FrontPos(Math.floor(x), 64, Math.floor(z)))) continue
    let y = Number(level.getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, Math.floor(x), Math.floor(z)))
    level.spawnParticles(dust, true, x, y + 0.15, z, 0.05, 0, 0.05, deep ? 3 : 1, 0)
  }
}

function councilInquiryTick(s, c, col, managers, dim) {
  const w = col.cur.work
  councilDraw(c, w)
  for (let i = 0; i < 4; i++) {
    if (w.heard.indexOf(i) >= 0) continue
    if (!managers.filter(p => councilNear(p, w.where[i], dim)).length) continue
    w.heard.push(i)
    councilTell(s, c, [TR('tr_inq.' + w.list[i].say, w.names[i], w.names[w.list[i].a], w.list[i].b >= 0 ? w.names[w.list[i].b] : '').color('white')])
    if (w.heard.length === 4) {
      councilTell(s, c, [TR('tr_inq.rule').color('yellow')])
      managers.forEach(p => councilShowCard(s, p, c, col))
    }
  }
  return w.done === true
}
function councilName(s, p, n) {
  councilAct(s, p, (c, data, col) => {
    const w = col.cur && col.cur.work, out = councilAccuse(col, n - 1)
    if (out.why) { p.tell(out.why === 'not_now' ? TR('council.why.not_now').color('red') : TR('tr_inq.' + out.why).color('red')); return }
    if (out.wrong) {
      councilTell(s, c, [TR('tr_inq.wrong', w.names[n - 1], TR('council.gauge.order'), String(COUNCIL_ACCUSE)).color('red')])
      return
    }
    councilTell(s, c, [TR('tr_inq.right', w.names[n - 1]).color('green')])
    councilSettle(s, c, data, col)
  })
}

// ---------- the fight ----------
const councilTag = c => 'dco_' + String(c.getDimension().location()).split(':')[1] + '_' + c.getID()
// a place outside the colony, worked out from its buildings, without loading a chunk
function councilPlace(c, w, turn) {
  const at = c.getCenter(), x0 = at.getX(), z0 = at.getZ()
  const far = councilFacts(c).buildings.reduce((m, b) => Math.max(m, Math.hypot(b.x - x0, b.z - z0)), 0) + COUNCIL_OUT
  const angle = (c.getID() * 137 + (turn || 0)) % 360 * Math.PI / 180
  w.at = { x: Math.round(x0 + Math.cos(angle) * far), z: Math.round(z0 + Math.sin(angle) * far), out: false }
}
function councilFoes(s, c) {
  const tag = councilTag(c), out = []
  s.getLevel(String(c.getDimension().location())).getEntities().forEach(en => {
    if (en.getTags().contains(tag) && en.isAlive()) out.push(en)
  })
  return out
}
function councilSweep(s, c) {
  councilFoes(s, c).forEach(en => en.discard())
}
function councilSummon(s, c, w, captain) {
  const dim = String(c.getDimension().location()), level = s.getLevel(dim)
  const x = w.at.x + Math.floor(Math.random() * 9) - 4, z = w.at.z + Math.floor(Math.random() * 9) - 4
  const y = Number(level.getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, x, z))
  const tags = ['dco', COUNCIL_SESSION, councilTag(c)].concat(captain ? ['dco_captain'] : [])
  const foe = COUNCIL_FOES[w.foe] ? w.foe : 'paymaster', troops = COUNCIL_FOES[foe].troops
  const troop = troops[Math.floor(Math.random() * troops.length)]
  const head = captain ? `CustomName:'${TJ(foe === 'paymaster' ? 'council.paymaster' : 'tr_foe.' + foe + '.captain', 'red')}',Health:${w.hp}f,attributes:[${attribut('minecraft:generic.max_health', w.hp)}],` : ''
  s.runCommandSilent(`execute in ${dim} run summon dune_creatures:${troop} ${x} ${y} ${z} {${head}Tags:[${tags.map(t => '"' + t + '"').join(',')}],` +
    `DuneSide:"theirs",DuneOrder:"hold",DunePost:[I;${x},${y},${z}],PersistenceRequired:1b,DeathLootTable:"minecraft:empty"}`)
}
// how many more soldiers the planet may take; none in a full battle: the band then comes later
function councilRoom(s, level) {
  const set = s.persistentData.getInt('dune_front_soldiers')
  let live = 0
  level.getEntities().forEach(en => {
    let tags = en.getTags()
    if (COUNCIL_SHARE.some(t => tags.contains(t) == true) && en.isAlive()) live++
  })
  return Math.max(0, (set > 0 ? set : 120) - live)
}
function councilFight(s, c, w, managers) {
  if (!w.at) councilPlace(c, w)
  // half of the band is down: the rest runs to a second place, where the captain waits
  if (w.flee && !w.moved && w.dead >= Math.floor(w.men / 2)) {
    councilSweep(s, c)
    w.moved = true
    w.spawned = 0
    councilPlace(c, w, 75)
    councilTell(s, c, [TR('tr_foe.flee').color('yellow')].concat(councilWorkLines(w).map(line => line.color('white'))))
    return
  }
  const dim = String(c.getDimension().location()), level = s.getLevel(dim)
  if (!managers.filter(p => String(p.level.dimension) === dim && Math.hypot(p.x - w.at.x, p.z - w.at.z) <= COUNCIL_WAKE).length) return
  if (!level.isLoaded(new FrontPos(w.at.x, 64, w.at.z))) return
  // the first time the ground is there: never inside a colony
  if (!w.at.out) {
    if (CouncilColonies.getInstance().getColonyByPosFromWorld(level, new FrontPos(w.at.x, 64, w.at.z)) != null) {
      let at = c.getCenter(), d = Math.max(1, Math.hypot(w.at.x - at.getX(), w.at.z - at.getZ()))
      w.at.x = Math.round(w.at.x + (w.at.x - at.getX()) / d * 48)
      w.at.z = Math.round(w.at.z + (w.at.z - at.getZ()) / d * 48)
      councilTell(s, c, councilWorkLines(w).map(line => line.color('white')))
      return
    }
    w.at.out = true
  }
  const key = councilKey(c)
  // strays of a former session or of a dropped choice
  const foes = councilFoes(s, c)
  foes.filter(en => !en.getTags().contains(COUNCIL_SESSION)).forEach(en => en.discard())
  const band = foes.filter(en => en.getTags().contains(COUNCIL_SESSION)), alive = band.length
  // soldiers of a side only look for soldiers: they are shown the managers they can see, late if they sneak
  band.forEach(en => {
    if (en.getTarget()) return
    let prey = managers.filter(p => String(p.level.dimension) === dim && !p.isCreative() && !p.isSpectator() &&
      en.distanceToEntity(p) < (p.isCrouching() ? 7 : 22))[0]
    if (prey) en.setTarget(prey)
  })
  const left = w.men - w.dead
  if (w.spawned !== COUNCIL_SESSION) {
    // after a restart, what was left comes back; the captain leads it if they were not beaten
    // one that flees is not there the first time
    let lead = !w.captain && (!w.flee || w.moved) && !band.some(en => en.getTags().contains('dco_captain') == true)
    let come = Math.min(left - alive, councilRoom(s, level))
    for (let i = 0; i < come; i++) councilSummon(s, c, w, i === 0 && lead)
    if (alive + come < left) { // the planet is full: the others come as soon as there is room
      if (!councilMem.full[key]) councilTell(s, c, [TR('tr_foe.wait').color('gray')])
      councilMem.full[key] = true
      return
    }
    delete councilMem.full[key]
    w.spawned = COUNCIL_SESSION
    councilMem.seen[key] = 0
    return
  }
  // men who vanished without a death (unloaded, removed) count as dead after half a minute
  councilMem.seen[key] = alive < left ? (councilMem.seen[key] || 0) + 1 : 0
  if (councilMem.seen[key] >= 30) {
    w.dead = w.men - alive
    councilMem.seen[key] = 0
  }
}

// ---------- once a second ----------
function councilNear(p, b, dim) {
  return String(p.level.dimension) === dim && Math.hypot(p.x - b.x, p.z - b.z) <= COUNCIL_AT && Math.abs(p.y - b.y) <= COUNCIL_AT
}
// placed blocks that are gone are struck off, where the ground is loaded
function councilStanding(level, x) {
  x.at = x.at.filter(a => {
    if (!level.isLoaded(new FrontPos(a[0], a[1], a[2]))) return true
    const id = String(level.getBlock(a[0], a[1], a[2]).id)
    return x.id === 'dunemm:mesquite_sapling' ? id.indexOf('mesquite') >= 0 : id === x.id
  })
}
function councilColonyTick(s, c, data, col) {
  const managers = councilManagers(s, c)
  // nobody of the colony online: the clock stands still
  if (!managers.length) return false
  const cur = col.cur
  cur.sec++
  managers.forEach(p => { cur.players[String(p.username)] = (cur.players[String(p.username)] || 0) + 1 })
  const dim = String(c.getDimension().location())
  if (cur.phase === 'see') {
    let types = councilCard(cur).see, facts = councilFacts(c)
    let there = councilOf(facts, types).filter(b => managers.filter(p => councilNear(p, b, dim)).length).length
    // the building may have been pulled down since the matter was heard
    if (there || !councilOf(facts, types).length) {
      councilLog(cur, 'see', COUNCIL_SEE_MIN, !there)
      cur.phase = 'choose'
      managers.forEach(p => councilShowCard(s, p, c, col))
    }
  } else if (cur.phase === 'choose') {
    // a manager who left no longer holds the vote back
    if (Object.keys(cur.votes).length) councilResolve(s, c, data, col)
  } else {
    let w = cur.work
    let done = false
    if (w.type === 'blocks') {
      if (w.list.every(x => x.at.length >= x.n)) {
        w.list.forEach(x => councilStanding(s.getLevel(dim), x))
        done = w.list.every(x => x.at.length >= x.n)
      }
    } else if (w.type === 'give') done = w.have >= w.n
    else if (w.type === 'level') done = councilOf(councilFacts(c), w.types).filter(b => b.level > (w.from[b.at] || 0)).length > 0
    else if (w.type === 'visit') {
      councilOf(councilFacts(c), [w.building]).forEach(b => {
        if (w.seen.length < w.n && w.seen.indexOf(b.at) < 0 && managers.filter(p => councilNear(p, b, dim)).length) {
          w.seen.push(b.at)
          councilTell(s, c, councilWorkLines(w).map(line => line.color('white')))
        }
      })
      done = w.seen.length >= w.n
    } else if (w.type === 'trail') done = councilTrailTick(s, c, w, managers, dim, cur.sec % 2 === 0)
    else if (w.type === 'inquiry') done = councilInquiryTick(s, c, col, managers, dim)
    else {
      councilFight(s, c, w, managers)
      done = w.dead >= w.men
    }
    if (done) councilSettle(s, c, data, col)
  }
  return true
}
ServerEvents.tick(e => {
  if (++councilMem.clock < 20) return
  councilMem.clock = 0
  const s = e.server
  if (!joueurs(s).length) return
  const data = councilData(s), keys = Object.keys(data.colonies).filter(k => data.colonies[k].cur)
  if (!keys.length) return
  const all = councilAll()
  let changed = false
  keys.forEach(key => {
    let c = all.filter(x => councilKey(x) === key)[0]
    if (c && councilColonyTick(s, c, data, data.colonies[key])) changed = true
  })
  if (changed) councilKeep(s, data)
})

// ---------- what the players do ----------
// the matter under way that wants this block, in the colony where it stands, for one of its managers
function councilWanted(e, fn) {
  const p = e.player, b = e.block
  if (p == null || !e.server) return
  const id = String(b.id)
  if (!councilBlocks()[id]) return
  const data = councilData(e.server)
  if (!Object.keys(data.colonies).filter(k => data.colonies[k].cur).length) return
  const c = CouncilColonies.getInstance().getColonyByPosFromWorld(p.level, b.pos)
  if (c == null || !councilRank(c, p)) return
  const col = data.colonies[councilKey(c)]
  const w = col && col.cur && col.cur.work
  if (!w || w.type !== 'blocks') return
  w.list.filter(x => x.id === id).forEach(x => {
    if (fn(x, [b.x, b.y, b.z], c)) {
      councilKeep(e.server, data)
      p.tell(TR('council.work.blocks', councilBlockName(x.id), String(x.at.length), String(x.n)).color('white'))
    }
  })
}
const councilSpot = (x, at) => x.at.filter(a => a[0] === at[0] && a[1] === at[1] && a[2] === at[2]).length > 0
BlockEvents.placed(e => councilWanted(e, (x, at, c) => {
  if (councilSpot(x, at) || x.at.length >= x.n) return false
  const bad = councilUnfit(councilFacts(c), x, at)
  if (bad) { e.player.tell(TR('tr_rule.not_here').color('red')); e.player.tell(councilRule(x.rule)); return false }
  x.at.push(at)
  return true
}))
BlockEvents.broken(e => {
  councilWanted(e, (x, at) => {
    if (!councilSpot(x, at)) return false
    x.at = x.at.filter(a => !(a[0] === at[0] && a[1] === at[1] && a[2] === at[2]))
    return true
  })
  if (councilKeeps(e)) e.cancel()
})

// Soldiers left in ground that was not loaded when their fight ended, or from before a restart, go as they come back.
// The troops of COUNCIL_FOES, written out: that list loads after this file.
;['brigand', 'brigand_rifleman', 'harkonnen_trooper', 'harkonnen_overseer', 'smuggler_trooper', 'corrino_trooper'].forEach(type => {
  EntityEvents.spawned('dune_creatures:' + type, e => {
    const tags = e.entity.getTags()
    if (!tags.contains('dco') || !e.server) return
    const all = councilData(e.server).colonies
    const fights = Object.keys(all).some(key => all[key].cur && all[key].cur.work && all[key].cur.work.type === 'fight' &&
      tags.contains('dco_' + key.split(':')[1].replace('#', '_')) == true)
    if (!fights || !tags.contains(COUNCIL_SESSION)) e.cancel()
  })
})

EntityEvents.death(e => {
  const tags = e.entity.getTags()
  if (!tags.contains('dco') || !tags.contains(COUNCIL_SESSION) || !e.server) return
  const data = councilData(e.server)
  Object.keys(data.colonies).forEach(key => {
    let cur = data.colonies[key].cur
    if (!cur || !cur.work || cur.work.type !== 'fight' || !tags.contains('dco_' + key.split(':')[1].replace('#', '_'))) return
    cur.work.dead = Math.min(cur.work.men, cur.work.dead + 1)
    if (tags.contains('dco_captain')) cur.work.captain = true
    councilKeep(e.server, data)
  })
})

// a manager hears of a waiting matter when they come back
PlayerEvents.loggedIn(e => {
  const s = e.server, name = e.player.username
  s.scheduleInTicks(200, () => {
    const p = playerNamed(s, name)
    if (!p) return
    const c = councilMine(p)
    if (!c) return
    const data = councilData(s), col = data.colonies[councilKey(c)] || councilFresh()
    if (!col.cur && councilNext(col, councilFacts(c), councilCycle(s), councilAge(s)).why) return
    p.tell(TR(col.cur ? 'council.resume' : 'council.call').color('gold')) // the matter waits with the counsellor
  })
})

// ---------- times, for the operators (part of /dune_mission times) ----------
function councilTimesOf(p, id, n, log, state) {
  p.tell(TR('council.time.head', councilTitle(id), String(n), TR('op.state.' + state)).color('gold'))
  let total = 0, plan = 0
  log.forEach(line => {
    total += line.sec
    plan += line.min
    let who = Object.keys(line.players).map(name => name + ' ' + opsTime(line.players[name])).join(', ')
    let step = TR('council.step.' + line.kind, line.answer ? TR(councilMatterKey(id) + '.' + line.card + '.a.' + line.answer) : councilTitle(id))
    p.tell(TR(line.skipped ? 'op.time.skipped' : 'op.time.line', step, opsTime(line.sec), String(line.min), who).color('gray'))
    console.info(`[mission] council/${id} ${line.card}.${line.answer || '-'} ${line.kind} players=${n} seconds=${line.sec} plan=${line.min}min ${who}`)
  })
  p.tell(TR('council.time.total', opsTime(total), String(plan)).color('white'))
}
// returns how many matters it wrote about
function councilTimes(s, p) {
  const data = councilData(s)
  let told = 0
  Object.keys(data.colonies).forEach(key => {
    let cur = data.colonies[key].cur
    if (!cur) return
    let now = { card: cur.card, kind: cur.phase, answer: cur.answer, sec: cur.sec,
      min: cur.phase === 'see' ? COUNCIL_SEE_MIN : cur.phase === 'choose' ? COUNCIL_CHOOSE_MIN : councilAnswer(cur).min, players: cur.players }
    councilTimesOf(p, cur.id, cur.n, cur.log.concat([now]), 'run')
    told++
  })
  data.history.slice(0, 3).forEach(h => { councilTimesOf(p, h.id, h.n, h.log, h.state); told++ })
  return told
}

// ---------- operators ----------
function councilOperator(s, p, what) {
  councilAct(s, p, (c, data, col) => {
    if (what === 'reset') {
      councilSweep(s, c)
      data.colonies[councilKey(c)] = councilFresh()
      let team = councilTeam(c)
      Object.keys(data.paid).filter(k => k.indexOf(team) >= 0).forEach(k => { delete data.paid[k] })
      Object.keys(data.rep || {}).filter(k => k.indexOf(team) >= 0).forEach(k => { delete data.rep[k] })
      councilPayees(c, true).forEach(k => { if (data.got) delete data.got[k] })
      p.tell(TR('council.reset').color('gray'))
      return
    }
    const cur = col.cur
    if (!cur) { p.tell(TR('council.why.not_now').color('red')); return }
    if (cur.phase === 'see') {
      councilLog(cur, 'see', COUNCIL_SEE_MIN, true)
      cur.phase = 'choose'
      councilShowCard(s, p, c, col)
    } else if (cur.phase === 'work') {
      councilSweep(s, c)
      councilSettle(s, c, data, col)
    } else p.tell(TR('council.why.not_now').color('red'))
  })
}

ServerEvents.commandRegistry(e => {
  const C = e.commands
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2)
  const choose = C.literal('choose'), repeal = C.literal('repeal'), force = C.literal('force').requires(op)
  const accuse = C.literal('accuse')
  ;[1, 2, 3, 4].forEach(n => { accuse.then(C.literal(String(n)).executes(later((s, p) => councilName(s, p, n)))) })
  const seen = {}
  Object.keys(COUNCIL_MATTERS).forEach(id => {
    force.then(C.literal(id).executes(later((s, p) => councilHear(s, p, id))))
    Object.keys(COUNCIL_MATTERS[id].cards).forEach(card => Object.keys(COUNCIL_MATTERS[id].cards[card].answers).forEach(a => {
      if (seen[a]) return
      seen[a] = true
      choose.then(C.literal(a).executes(later((s, p) => councilChoose(s, p, a))))
    }))
  })
  Object.keys(COUNCIL_LAWS).forEach(law => { repeal.then(C.literal(law).executes(later((s, p) => councilLawOff(s, p, law)))) })
  e.register(C.literal('dune_council').executes(later(councilBoard))
    .then(C.literal('hear').executes(later((s, p) => councilHear(s, p, null))))
    .then(choose)
    .then(C.literal('give').executes(later(councilGive)))
    .then(accuse)
    .then(C.literal('reconsider').executes(later(councilBack)))
    .then(C.literal('stop').executes(later(councilStop)))
    .then(repeal)
    .then(force)
    .then(C.literal('skip').requires(op).executes(later((s, p) => councilOperator(s, p, 'skip'))))
    .then(C.literal('reset').requires(op).executes(later((s, p) => councilOperator(s, p, 'reset')))))
})
