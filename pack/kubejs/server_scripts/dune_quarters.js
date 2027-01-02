// Quarters, the plan of the town, in the game: the card, the reading of the colony, the comparison, the pay.
// Rules in dune_quarters_engine.js. Saved in persistentData 'dune_quarters' { towns: { colony: { done, base, bad, cur, last, kept } }, paid, history }.
// The surveyor only reads: no block, no home and no job of the player is ever changed, and no chunk is loaded.
// Nothing is read unless a manager asks. A reading takes a few milliseconds a tick until it is over; a restart forgets it, not the plan.

const QTR_KEY = 'dune_quarters', QTR_MS = 4, QTR_BUMP = 6
const qtrMem = { jobs: {}, idle: false, last: 0 }

function qtrLoad(s) {
  let st = null
  try { st = JSON.parse(String(s.persistentData.getString(QTR_KEY)) || 'null') } catch (err) { console.error('[dune] the plans of the towns could not be read: ' + err) }
  return Object.assign({ towns: {}, paid: [], history: [] }, st || {})
}
function qtrSave(s, st) {
  s.persistentData.putString(QTR_KEY, JSON.stringify(st))
  qtrMem.idle = !Object.keys(st.towns).some(k => !!st.towns[k].cur)
}
const qtrOf = (st, key) => st.towns[key] || (st.towns[key] = qtrTown())

// ---------- the colony, from its own books ----------
// known: what was asked already, emptied each tick by the reading, for a chunk may go between two ticks
function qtrThere(level, known) {
  return (x, z) => {
    let k = (x >> 4) + ',' + (z >> 4)
    if (known[k] === undefined) known[k] = level.isLoaded(new FrontPos(x, 64, z)) == true
    return known[k]
  }
}
function qtrBox(b, at) {
  const box = { x1: at.x - 5, z1: at.z - 5, x2: at.x + 5, z2: at.z + 5 }
  try {
    let two = b.getCorners(), a = two.getA(), c = two.getB()
    // a building never laid out has no corners
    if (a.getX() != c.getX() && Math.abs(a.getX() - at.x) < 80 && Math.abs(c.getX() - at.x) < 80 && Math.abs(a.getZ() - at.z) < 80) {
      box.x1 = Math.min(a.getX(), c.getX())
      box.x2 = Math.max(a.getX(), c.getX())
      box.z1 = Math.min(a.getZ(), c.getZ())
      box.z2 = Math.max(a.getZ(), c.getZ())
    }
  } catch (err) { console.warn('[dune] quarters: a building without corners: ' + err) }
  return box
}
function qtrFacts(c, there) {
  const list = [], places = {}, people = [], hub = c.getCenter()
  c.getServerBuildingManager().getBuildings().values().forEach(b => {
    let p = b.getPosition(), at = { x: Number(p.getX()), y: Number(p.getY()), z: Number(p.getZ()) }, level = Number(b.getBuildingLevel())
    let word = String(b.getBuildingType().getTranslationKey()), name = String(b.getBuildingDisplayName())
    let one = Object.assign({ type: String(b.getBuildingType().getRegistryName().getPath()), level: level, workers: 0, word: word, name: name == word ? '' : name, loaded: true }, at)
    Object.assign(one, level > 0 ? qtrBox(b, at) : { x1: at.x, z1: at.z, x2: at.x, z2: at.z })
    for (let x = one.x1; x < one.x2 + 16; x += 16) for (let z = one.z1; z < one.z2 + 16; z += 16) if (!there(Math.min(x, one.x2), Math.min(z, one.z2))) one.loaded = false
    places[at.x + ',' + at.y + ',' + at.z] = list.length
    list.push(one)
  })
  const place = b => {
    if (b == null) return -1
    let p = b.getPosition(), i = places[p.getX() + ',' + p.getY() + ',' + p.getZ()]
    return i === undefined ? -1 : i
  }
  c.getCitizenManager().getCitizens().forEach(d => {
    let home = place(d.getHomeBuilding()), work = place(d.getWorkBuilding())
    if (work >= 0) list[work].workers++
    people.push({ name: String(d.getName()), home: home, work: work, child: d.isChild() == true })
  })
  return { x: Number(hub.getX()), z: Number(hub.getZ()), citizens: people.length, buildings: list, people: people }
}

// ---------- the reading ----------
function qtrEyes(level, there, town, seer) {
  const kinds = {}
  const cell = (x, y, z) => {
    if (!there(x, z)) return -1
    let block = level.getBlock(x, y, z), state = block.blockState, text = String(state)
    if (kinds[text] === undefined) {
      let pos = new FrontPos(x, y, z), shape = state.getCollisionShape(level, pos)
      kinds[text] = qtrKind(String(block.id), text, shape.isEmpty() ? 0 : Number(shape.max(CmsAxis.Y)), state.getFluidState().isSource() == true, block.hasTag('minecolonies:pathblocks') == true)
    }
    return kinds[text]
  }
  return {
    cell: cell,
    // 1 under a roof, 2 under the open sky, 0 inside a building: that water belongs to the building
    water: (x, y, z) => {
      if (town.buildings.some(b => b.level > 0 && x >= b.x1 && x <= b.x2 && z >= b.z1 && z <= b.z2)) return 0
      let top = y
      while (top < y + 24 && cell(x, top + 1, z) == 5) top++
      return frontHigh(level, x, z) > top + 1 ? 1 : 2
    },
    // the highest point of a building; a guard stands on it, a home is seen by it
    top: b => {
      let best = null
      for (let x = b.x1; x <= b.x2; x++) for (let z = b.z1; z <= b.z2; z++) {
        if (!there(x, z)) return null
        let y = frontHigh(level, x, z)
        if (!best || y > best[1]) best = [x, y, z]
      }
      return [best[0] + 0.5, best[1] + (QTR_POSTS.indexOf(b.type) >= 0 ? 1.6 : 0.5), best[2] + 0.5]
    },
    sight: (a, b) => {
      let far = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.ceil(far / 4)), who = seer()
      if (!who) return -1
      for (let i = 0; i <= n; i++) if (!there(Math.floor(a[0] + (b[0] - a[0]) * i / n), Math.floor(a[2] + (b[2] - a[2]) * i / n))) return -1
      return enfClear(level, a, b, who) ? 1 : 0   // dune_enfeil.js
    }
  }
}
// what: first, measure, submit, free
function qtrSurvey(s, c, what) {
  const key = councilKey(c), level = s.getLevel(String(c.getDimension().location())), known = {}, there = qtrThere(level, known)
  if (qtrMem.jobs[key]) return
  const town = qtrFacts(c, there), run = { what: what, known: known, seer: null, job: null }
  run.job = qtrStart(town, qtrEyes(level, there, town, () => run.seer))
  qtrMem.jobs[key] = run
  councilTell(s, c, [TR('qtr.reading', String(run.job.homes.length)).color('gray')])
  s.scheduleInTicks(1, () => qtrGo(s, key, run))
}
function qtrGo(s, key, run) {
  if (qtrMem.jobs[key] !== run) return
  const c = councilByKey(key)
  run.seer = c ? councilManagers(s, c)[0] || null : null
  if (!run.seer) { delete qtrMem.jobs[key]; return }
  try {
    let start = Date.now(), over = false
    Object.keys(run.known).forEach(k => { delete run.known[k] })
    for (let i = 0; i < QTR.units && !over && Date.now() - start < QTR_MS; i++) over = qtrStep(run.job)
    if (!over) { s.scheduleInTicks(1, () => qtrGo(s, key, run)); return }
    delete qtrMem.jobs[key]
    qtrRead(s, c, key, run.what, qtrSum(run.job))
  } catch (err) {
    delete qtrMem.jobs[key]
    console.error('[dune] quarters: the reading stopped: ' + err)
    councilTell(s, c, [TR('qtr.stopped').color('red')])
  }
}
function qtrRead(s, c, key, what, R) {
  const st = qtrLoad(s), town = qtrOf(st, key), t = town.cur, figs = R.figs, before = town.last
  town.last = figs
  if (!t) {
    qtrSave(s, st)
    councilTell(s, c, [TR('qtr.free').color('gold')])
    qtrFigures(s, c, town.kept || before, figs, !!town.kept)
    councilManagers(s, c).forEach(p => dvTellraw(s, p, [dvButton('qtr.button.measure', 'yellow', '/dune_quarters measure'), ' ', dvButton('qtr.button.keep', 'aqua', '/dune_quarters keep')]))
    return
  }
  const plan = QTR_PLANS[t.id], first = !t.first, whole = R.read !== null && R.read >= QTR.read
  // a first reading with half of the town out of sight is no reading: the next one takes its place
  if (first && whole) {
    t.first = figs
    town.base[t.id] = Math.max(town.base[t.id] || 0, R.counts[plan.count])
  }
  const rules = qtrRules(t.id, R, { share: qtrShare(t.n), base: town.base[t.id], done: town.done }), bad = rules.filter(r => !r.ok)
  if (first && whole && bad.length) town.bad[t.id] = 1
  councilManagers(s, c).forEach(p => rules.forEach(r => qtrResult(p, r)))
  if (!first) qtrFigures(s, c, town.kept || t.first, figs, !!town.kept)
  qtrShowFaults(s, String(c.getDimension().location()), bad)
  if (!first) qtrStage(t, 'build')
  if (what == 'submit') {
    if (!bad.length) { qtrAccept(s, st, c, key, town, R); return }
    t.tries++
    qtrStage(t, 'proof')
    console.info(`[mission] quarters/${t.id} refused=${bad.map(r => r.k).join('+')} tries=${t.tries}`)
  }
  qtrSave(s, st)
  councilTell(s, c, [bad.length ? TR(what == 'submit' ? 'qtr.refused' : 'qtr.not_ready', String(bad.length)).color('yellow') : TR('qtr.ready').color('green')])
  councilManagers(s, c).forEach(p => qtrButtons(s, p))
}
function qtrAccept(s, st, c, key, town, R) {
  const t = town.cur, here = councilManagers(s, c), already = !town.bad[t.id], sum = already ? Math.floor(qtrPay(t.id) / QTR.already) : qtrPay(t.id)
  const team = councilTeam(c), pay = qtrShares(st.paid, t.id, key, team, here.map(p => String(p.uuid)), sum), again = !!town.done[t.id]
  qtrStage(t, 'done')
  st.history = [{ n: t.n, won: true, id: t.id, tries: t.tries, log: t.log }].concat(st.history).slice(0, QTR.history)
  t.log.forEach(line => console.info(`[mission] quarters/${t.id} ${line.step} players=${t.n} seconds=${line.sec} plan=${line.min}min`))
  town.done[t.id] = 1
  town.cur = null
  st.paid.push({ id: t.id, key: key, team: team, who: pay.who })
  // written down before anything is given
  qtrSave(s, st)
  if (!again && !already) {
    let data = councilData(s), up = {}
    up[qtrGauge(t.id, R)] = QTR_BUMP
    councilBump(councilState(data, key), up)
    councilKeep(s, data)
  }
  here.forEach(p => {
    p.tell(TR(already ? 'qtr.already' : 'qtr.accepted', TR('qtr.n.' + t.id)).color('gold'))
    if (pay.who.indexOf(String(p.uuid)) >= 0 && pay.each > 0) {
      routesPay(p, pay.each, 'quarters')   // dune_plans.js
      p.tell(TR('qtr.paid', String(pay.each)).color('green'))
    } else p.tell(TR('qtr.paid_before').color('gray'))
    soundAt(p.level, p.x, p.y, p.z, 'minecraft:ui.toast.challenge_complete', 'player', 1, 1)
  })
}

// ---------- what the player reads ----------
const qtrFig = (k, v) => v === null ? '-' : QTR_PERCENT.indexOf(k) >= 0 || k == 'haul' || k == 'hold' || k == 'read' ? v + ' %' : String(v)
function qtrArg(a) {
  if (a === null || typeof a != 'object') return String(a)
  if (a.rank) return TR('qtr.rank.' + a.rank)
  if (a.plan) return TR('qtr.n.' + a.plan)
  return a.name ? a.name : Text.translate(a.word)
}
const qtrRuleText = (k, need) => TR.apply(null, ['qtr.r.' + k].concat(need.map(qtrArg)))
function qtrWhere(p, at) {
  const me = { x: Math.floor(p.x), z: Math.floor(p.z) }, far = qtrFar(me, at)
  return far < 3 ? TR('qtr.here', at.x + ' ' + at.y + ' ' + at.z) : TR('qtr.where', at.x + ' ' + at.y + ' ' + at.z, String(far), TR('qtr.dir.' + qtrWind(me, at)))
}
function qtrResult(p, r) {
  p.tell(Text.of(r.ok ? '+ ' : '- ').color(r.ok ? 'green' : 'red').append(qtrRuleText(r.k, r.need).color(r.ok ? 'gray' : 'white')).append(Text.of(' ')).append(TR('cms.got', qtrFig(r.k, r.got)).color(r.ok ? 'green' : 'yellow')))
  r.faults.forEach(f => p.tell(Text.of('   ').append(TR.apply(null, ['qtr.w.' + f.why].concat(f.args.map(qtrArg))).color('red')).append(Text.of(' ')).append(qtrWhere(p, f.at).color('aqua'))))
}
// the worst way is drawn on the ground, else a light over each fault
function qtrShowFaults(s, dim, bad) {
  const faults = []
  bad.forEach(r => r.faults.forEach(f => faults.push(f)))
  const way = faults.find(f => !!f.spots)
  cmsPoint(s, dim, way ? way.spots : faults.map(f => f.at).slice(0, 12), 6)   // dune_commission.js
}
function qtrFigures(s, c, was, now, kept) {
  const lines = []
  if (!was) Object.keys(now).forEach(k => { if (now[k] !== null) lines.push(TR('qtr.fig.' + k, qtrFig(k, now[k])).color('gray')) })
  else {
    let two = qtrCompare(was, now)
    lines.push(TR(kept ? 'qtr.against_kept' : 'qtr.against_first').color('gold'))
    two.moved.forEach(m => lines.push(TR('qtr.fig.' + m.k, qtrFig(m.k, m.was) + ' > ' + qtrFig(m.k, m.now)).color(m.better > 0 ? 'green' : m.better < 0 ? 'red' : 'gray')))
    lines.push(TR('qtr.same', String(two.same)).color('gray'))
  }
  councilTell(s, c, lines)
}
function qtrButtons(s, p) {
  dvTellraw(s, p, [dvButton('qtr.button.measure', 'yellow', '/dune_quarters measure'), ' ', dvButton('qtr.button.keep', 'aqua', '/dune_quarters keep'), ' ',
    dvButton('qtr.button.submit', 'green', '/dune_quarters submit'), ' ', dvButton('qtr.button.drop', 'red', '/dune_quarters drop')])
}
function qtrCard(p, id, n, town) {
  const S = qtrShare(n), L = qtrSteps(town.citizens), homes = town.buildings.filter((b, i) => QTR_HOMES.indexOf(b.type) >= 0 && town.people.some(q => q.home == i)).length
  const ranked = town.buildings.filter((b, i) => b.type == 'residence' && town.people.some(q => q.home == i && q.work >= 0 && !q.child && !!qtrRank(town.buildings[q.work].type))).length
  const posts = Math.min(6, Math.max(2, Math.ceil(homes / 4))), rules = {
    ways: [['near', S, L], ['street', QTR.street]], water: [['wet', S, QTR.water], ['basins', Math.max(1, Math.ceil(homes / 2))]],
    watch: [['posts', posts, QTR.spaced], ['linked', posts], ['seen', S, QTR.watch]],
    smoke: [['apart', S, QTR.quiet], ['gather', S, QTR.gather], ['haul', S, L + QTR.haul]],
    ranks: [['pure', S], ['beside', S], ['hall', Math.max(2, Math.ceil(ranked / 4))]]
  }
  p.tell(TR('qtr.n.' + id).color('gold').append(Text.of(' - ').color('gray')).append(TR('qtr.voice.' + QTR_PLANS[id].voice).color('yellow')))
  p.tell(TR('qtr.d.' + id).color('white'))
  rules[id].forEach(r => p.tell(Text.of('- ').color('gray').append(qtrRuleText(r[0], r.slice(1)).color('gray'))))
  p.tell(TR('qtr.tip.' + id).color('aqua'))
  p.tell(TR('qtr.pay', String(qtrPay(id))).color('green'))
}

// ---------- the desk ----------
// the colony the player stands in and runs, or null once told why
function qtrMine(s, p) {
  const c = councilHere(p)
  if (c == null || !councilRank(c, p)) { p.tell(TR('council.no_colony').color('red')); return null }
  const st = qtrLoad(s), key = councilKey(c)
  return { c: c, key: key, st: st, town: qtrOf(st, key) }
}
function qtrFree(p, m) {
  if (!qtrMem.jobs[m.key]) return true
  p.tell(TR('qtr.busy').color('red'))
  return false
}
function qtrDesk(s, p) {
  const m = qtrMine(s, p)
  if (!m) return
  const facts = qtrFacts(m.c, qtrThere(p.level, {})), t = m.town.cur, ids = Object.keys(QTR_PLANS)
  p.tell(TR('qtr.title', String(ids.filter(id => !!m.town.done[id]).length), String(ids.length)).color('gold'))
  if (t) { qtrCard(p, t.id, t.n, facts); qtrButtons(s, p); return }
  ids.filter(id => !m.town.done[id]).forEach(id => {
    let no = qtrClosed(id, facts)
    if (no) p.tell(TR('qtr.n.' + id).color('dark_gray').append(Text.of(' ')).append(TR('qtr.closed.' + no.why, String(no.need), String(no.has)).color('gray')))
    else dvTellraw(s, p, [dvButton('qtr.n.' + id, 'aqua', '/dune_quarters read ' + id)])
  })
  dvTellraw(s, p, [dvButton('qtr.button.measure', 'yellow', '/dune_quarters measure')])
}
function qtrDoor(s, p) { dvTellraw(s, p, [dvButton('qtr.button.list', 'gold', '/dune_quarters')]) }   // the board of the council
function qtrShow(s, p, id) {
  const m = qtrMine(s, p)
  if (!m) return
  const facts = qtrFacts(m.c, qtrThere(p.level, {}))
  if (m.town.cur || m.town.done[id] || qtrClosed(id, facts)) { qtrDesk(s, p); return }
  qtrCard(p, id, councilManagers(s, m.c).length, facts)
  dvTellraw(s, p, [dvButton('qtr.button.take', 'green', '/dune_quarters take ' + id), ' ', dvButton('qtr.button.list', 'gray', '/dune_quarters')])
}
function qtrAsk(s, p, id, forced) {
  const m = qtrMine(s, p)
  if (!m || !qtrFree(p, m)) return
  if (!forced && (m.town.cur || m.town.done[id] || qtrClosed(id, qtrFacts(m.c, qtrThere(p.level, {}))))) { qtrDesk(s, p); return }
  m.town.cur = qtrTake(id, Math.max(1, councilManagers(s, m.c).length))
  m.town.kept = null
  qtrSave(s, m.st)
  councilTell(s, m.c, [TR('qtr.taken', TR('qtr.n.' + id)).color('gold')])
  qtrSurvey(s, m.c, 'first')
}
function qtrMeasure(s, p, what) {
  const m = qtrMine(s, p)
  if (!m || !qtrFree(p, m)) return
  if (what == 'submit' && !m.town.cur) { p.tell(TR('qtr.none').color('red')); return }
  // the first reading was cut: this one takes its place, and is never the last
  qtrSurvey(s, m.c, !m.town.cur ? 'free' : m.town.cur.first ? what : 'first')
}
function qtrKeep(s, p) {
  const m = qtrMine(s, p)
  if (!m || !qtrFree(p, m)) return
  if (!m.town.last) { p.tell(TR('qtr.nothing').color('red')); return }
  m.town.kept = m.town.last
  qtrSave(s, m.st)
  p.tell(TR('qtr.kept').color('green'))
}
function qtrDrop(s, p, sure) {
  const m = qtrMine(s, p)
  if (!m || !qtrFree(p, m)) return
  const t = m.town.cur
  if (!t) { p.tell(TR('qtr.none').color('red')); return }
  if (!sure) {
    p.tell(TR('qtr.drop_sure').color('yellow'))
    dvTellraw(s, p, [dvButton('qtr.button.drop', 'red', '/dune_quarters drop sure')])
    return
  }
  qtrStage(t, 'done')
  m.st.history = [{ n: t.n, won: false, id: t.id, tries: t.tries, log: t.log }].concat(m.st.history).slice(0, QTR.history)
  m.town.cur = null
  qtrSave(s, m.st)
  p.tell(TR('qtr.dropped').color('gray'))
}

// ---------- the time spent: counted while a manager is in the colony ----------
ServerEvents.tick(e => {
  if (e.server.getTickCount() % 20 != 11 || qtrMem.idle) return
  const s = e.server, now = Date.now(), dt = Math.min(5, qtrMem.last ? (now - qtrMem.last) / 1000 : 1), st = qtrLoad(s), here = {}
  qtrMem.last = now
  joueurs(s).forEach(p => {
    let c = councilHere(p)
    if (c == null || !councilRank(c, p)) return
    let key = councilKey(c)
    if (!here[key]) here[key] = []
    here[key].push(String(p.username))
  })
  Object.keys(st.towns).forEach(key => {
    let t = st.towns[key].cur
    if (!t || !here[key]) return
    t.sec += dt
    here[key].forEach(name => { t.players[name] = (t.players[name] || 0) + dt })
  })
  qtrSave(s, st)
})
// for the operators (called by /dune_mission times, dune_ops.js)
function qtrTimes(s, p) {
  const st = qtrLoad(s), open = Object.keys(st.towns).map(k => st.towns[k].cur).filter(t => !!t)
  const tell = (id, n, log, state) => {
    p.tell(TR('tender.time.head', TR('qtr.n.' + id), String(n), TR('op.state.' + state)).color('gold'))
    log.forEach(line => {
      let who = Object.keys(line.players).map(name => name + ' ' + opsTime(line.players[name])).join(', ')
      p.tell(TR('tender.time.line', TR('tender.step.' + line.step), opsTime(line.sec), String(line.min), who).color('gray'))
    })
    p.tell(TR('tender.time.total', opsTime(log.reduce((sum, x) => sum + x.sec, 0)), String(log.reduce((sum, x) => sum + x.min, 0))).color('white'))
  }
  open.forEach(t => tell(t.id, t.n, t.log.concat([{ step: t.stage, sec: Math.round(t.sec), min: QTR_PLANS[t.id].min[QTR_STEPS.indexOf(t.stage)], players: t.players }]), 'run'))
  st.history.slice(0, 3).forEach(h => tell(h.id, h.n, h.log, h.won ? 'won' : 'lost'))
  return open.length > 0 || st.history.length > 0
}

ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = fn => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2)
  let read = C.literal('read'), take = C.literal('take'), test = C.literal('test').requires(op)
  Object.keys(QTR_PLANS).forEach(id => {
    read = read.then(C.literal(id).executes(later((s, p) => qtrShow(s, p, id))))
    take = take.then(C.literal(id).executes(later((s, p) => qtrAsk(s, p, id, false))))
    // for the tests: any plan, taken at once
    test = test.then(C.literal(id).executes(later((s, p) => qtrAsk(s, p, id, true))))
  })
  e.register(C.literal('dune_quarters').executes(later(qtrDesk))
    .then(read).then(take).then(test)
    .then(C.literal('measure').executes(later((s, p) => qtrMeasure(s, p, 'measure'))))
    .then(C.literal('keep').executes(later(qtrKeep)))
    .then(C.literal('submit').executes(later((s, p) => qtrMeasure(s, p, 'submit'))))
    .then(C.literal('drop').executes(later((s, p) => qtrDrop(s, p, false))).then(C.literal('sure').executes(later((s, p) => qtrDrop(s, p, true)))))
    // for the tests: everything is forgotten, what was paid too
    .then(C.literal('reset').requires(op).executes(later((s, p) => {
      qtrMem.jobs = {}
      qtrSave(s, { towns: {}, paid: [], history: [] })
      p.tell(TR('qtr.reset').color('gray'))
    }))))
})
