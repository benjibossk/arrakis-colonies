// The War of Assassins in the game, what goes with the drawn cases (dune_case.js): secrets and levers, the Face Dancer,
// the play of each move, our turn, the works and cards of the town. Rules in dune_assassins_engine.js.
// Uses the store and the helpers of dune_case.js ('dune_case': grudges, defs, works, eyes, last, times).

// whom a player of each House fights in the shadows
const ASN_ENEMY = { atreides: 'harkonnen', harkonnen: 'atreides', fremen: 'harkonnen', corrino: 'atreides' }
const asnEnemy = p => ASN_ENEMY[String(getFaction(p))] || 'harkonnen'
const asnList = (all, id) => all[id] || (all[id] = [])

// a card of the town, for what lives outside the cases too: the taster (dune_poison.js), the detector (dune_armes.js)
function cseHolds(p, card) {
  if (!p || !p.server || !p.uuid) return false
  if (!cseMem.defs) cseMem.defs = cseLoad(p.server).defs
  return (cseMem.defs[String(p.uuid)] || []).indexOf(card) >= 0
}
const asnPlotOf = (camp) => asnPlot(camp.seed, camp.n, camp.k)

// a case just drawn: the new matter, and perhaps a servant of a former wrong accusation
function asnBegin(st, run, camp, d) {
  asnOpen(run.case)
  let back = st.grudges[run.owner] || []
  if (!back.length || Math.random() < 0.5) return
  let i = CASE_ROLES.indexOf(back[0])
  if (i < 0 || i == d.culprit || i == run.case.silent) return
  back.shift()
  run.case.cold = i
}
function asnNotice(s, run, camp, d) {
  let who = camp.n == 1 ? TR(cseText(camp, 'case.master.piter')) : TR(cseText(camp, 'case.master.twisted'))
  cseSay(s, run, TR('case.master', who).color('dark_red'))
  cseSay(s, run, caseHidden(camp) ? TR(cseText(camp, 'case.notice.hidden')).color('gold') : TR(cseText(camp, 'case.notice'), TR('case.class.' + caseClassOf(d.move))).color('gold'))
  if (caseSecond(camp.seed)) cseSay(s, run, TR('wsp.notice').color('gray'))
  if (asnPlotOf(camp).dancer) cseSay(s, run, TR(cseText(camp, 'case.dancer.sign')).color('light_purple'))
  if (run.case.cold !== undefined) cseSay(s, run, TR('case.return', TR('case.role.' + CASE_ROLES[run.case.cold])).color('gray'))
}

// ---------- secrets and faces ----------
function asnSecret(camp, d, plot, i) {
  let x = plot.secrets[i], key = 'case.secret.' + CASE_ROLES[i] + '.' + x.kind
  if (x.kind == 'alibi') return TR(key, TR('case.role.' + CASE_ROLES[x.clear]))
  if (x.kind == 'forger') return TR(key, String(x.trace + 1))
  if (x.kind == 'rumour') return TR(key, TR(cseText(camp, 'case.move.' + x.not)))
  return TR(key)
}
// what a person shows when looked at: their weak point, to who can read it; what was already drawn out of them
function asnLook(p, st, run, camp, d, i) {
  let c = run.case
  if (!c.v) return []
  let plot = asnPlotOf(camp), row = []
  p.tell(TR('case.hint.' + d.people[i].motive + '.' + plot.hints[i]).color('gray'))
  if ((st.defs[run.owner] || []).indexOf('ledger') >= 0) p.tell(TR('case.ledger.weak', TR(cseText(camp, 'case.motive.' + d.people[i].motive))).color('gray'))
  if (c.tested.indexOf(i) >= 0) p.tell(TR(asnFace(d, plot, i) ? cseText(camp, 'case.dancer.found') : 'case.dancer.true', TR('case.role.' + CASE_ROLES[i])).color('light_purple'))
  else if (camp.n >= 2) row.push(dvButton('case.button.unmask', 'light_purple', '/dune_case unmask ' + i))
  if (c.cold === i) row.push(dvButton('case.button.amends', 'green', '/dune_case amends ' + i, String(ASN.amends)))
  else if (c.pressed[i] === true) p.tell(asnSecret(camp, d, plot, i).color('yellow'))
  else if (c.pressed[i] === false) p.tell(TR('case.press.closed').color('red'))
  else if (c.asked.indexOf(i) >= 0) ASN_LEVERS.forEach(l => row.push(dvButton('case.button.' + l, 'aqua', `/dune_case press ${i} ${l}`)))
  return row
}
function asnOnSpot(p, st, run, i) {
  if (!run || run.hunt || run.act || !run.case.v) { cseNo(p, 'none'); return false }
  if (!cseBy(p, run.x0 + CSE_PEOPLE[i][0], run.z0 + CSE_PEOPLE[i][1])) { cseNo(p, 'far'); return false }
  return true
}
function asnTell(s, run, camp, d, plot, i) {
  asnTold(run.case, plot, i)
  cseSay(s, run, asnSecret(camp, d, plot, i).color('yellow'))
  cseSay(s, run, TR('case.left', String(run.case.hours)).color('aqua'))
}
function asnPressDo(s, p, i, lever) {
  let st = cseLoad(s), run = cseRunOf(st, p)
  if (!asnOnSpot(p, st, run, i)) return
  let camp = st.camps[run.owner], d = caseDraw(camp.seed, camp.k)
  let why = asnPress(run.case, d, i, lever)
  if (why) { cseNo(p, why); return }
  run.at = Date.now()
  if (run.case.pressed[i]) asnTell(s, run, camp, d, asnPlotOf(camp), i)
  else cseSay(s, run, TR('case.press.closed').color('red'))
  cseSave(s, st)
}
function asnAmendDo(s, p, i) {
  let st = cseLoad(s), run = cseRunOf(st, p)
  if (!asnOnSpot(p, st, run, i)) return
  if (run.case.cold !== i) { cseNo(p, 'none'); return }
  if (dvCount(p, 'dune:solari') < ASN.amends) { cseNo(p, 'poor'); return }
  dvTake(p, 'dune:solari', ASN.amends, 'assassins')
  asnAmend(run.case, i)
  let camp = st.camps[run.owner]
  cseSay(s, run, TR('case.amends', TR('case.role.' + CASE_ROLES[i])).color('green'))
  asnTell(s, run, camp, caseDraw(camp.seed, camp.k), asnPlotOf(camp), i)
  cseSave(s, st)
}
function asnUnmaskDo(s, p, i) {
  let st = cseLoad(s), run = cseRunOf(st, p)
  if (!asnOnSpot(p, st, run, i)) return
  let camp = st.camps[run.owner], d = caseDraw(camp.seed, camp.k)
  if (camp.n < 2) { cseNo(p, 'none'); return }
  let why = asnUnmask(run.case, d, asnPlotOf(camp), i)
  if (why) { cseNo(p, why); return }
  run.at = Date.now()
  cseSay(s, run, TR(asnFace(d, asnPlotOf(camp), i) ? cseText(camp, 'case.dancer.found') : 'case.dancer.true', TR('case.role.' + CASE_ROLES[i])).color('light_purple'))
  cseSay(s, run, TR('case.left', String(run.case.hours)).color('aqua'))
  cseSave(s, st)
}

// ---------- the play of a move ----------
function asnPuzzleOf(st, run) {
  let camp = st.camps[run.owner], d = caseDraw(camp.seed, camp.k), a = run.act
  let spare = asnSpare(d.move, a.how, a.i == d.culprit && !a.slipped, st.works[run.owner] || [], st.defs[run.owner] || [])
  return asnPuzzle(camp.seed, camp.k, d.move, spare)
}
const asnThing = (puz, i) => TR('case.thing.' + puz.move, String(i + 1))
function asnShow(s, p, st, run) {
  if (run.act.w) { wspShow(s, p, st, run); return }   // dune_whisper.js
  let a = run.act, puz = asnPuzzleOf(st, run)
  p.tell(TR(cseText(st.camps[run.owner], 'case.act.' + puz.move)).color('red'))
  if (a.carry) { cseButtons(s, p, [dvButton('case.button.away', 'gold', '/dune_case away')]); return }
  // the eye of a hunter-seeker goes to what moves: nothing is learnt before one has stood still
  if (puz.move == 'seeker' && a.still < ASN.still) { cseButtons(s, p, [dvButton('case.button.still', 'gold', '/dune_case still', String(ASN.still))]); return }
  if (puz.form == 'weigh') {
    p.tell(TR('case.weigh.rule').color('gray'))
    puz.options.forEach((o, i) => p.tell(TR('case.weigh.line', asnThing(puz, i), String(o.said), String(o.found)).color('white')))
  } else if (puz.form == 'order') {
    p.tell(TR('case.order.rule').color('gray'))
    puz.clues.forEach(c => p.tell(TR('case.order.' + c[0], asnThing(puz, c[1])).color('white')))
  } else {
    puz.options.forEach((o, i) => p.tell(TR('case.sift.line', asnThing(puz, i), TR('case.light.' + o[0]), TR('case.sound.' + o[1])).color('white')))
    puz.clues.forEach(c => p.tell((c[0] == 'both' ? TR('case.sift.both', TR('case.light.' + c[1]), TR('case.sound.' + c[2]))
      : TR('case.sift.' + c[0], TR('case.' + c[0] + '.' + c[1]))).color('gray')))
  }
  puz.clean.forEach(i => p.tell(TR('case.act.clean', asnThing(puz, i)).color('green')))
  cseButtons(s, p, puz.options.map((o, i) => dvButton('case.button.answer', 'gold', '/dune_case answer ' + (i + 1), String(i + 1))))
}
// a judgement whose move no guard stops: it is played before the verdict
function asnStart(s, st, run, how, i, slipped) {
  let camp = st.camps[run.owner], d = caseDraw(camp.seed, camp.k)
  if (!run.case.v) return false
  if (caseSecond(camp.seed)) { wspBegin(s, st, run, how, i, slipped); return true }
  if (run.case.guards.indexOf(d.move) >= 0) return false
  run.act = { how: how, i: i, slipped: slipped, still: 0, carry: false, who: null, at: null }
  run.at = Date.now()
  cseSave(s, st)
  cseSay(s, run, TR('case.act.begin').color('dark_red'))
  cseMembers(s, run).forEach(q => asnShow(s, q, st, run))
  return true
}
function asnEnd(s, st, run, met) {
  let a = run.act
  cseSettle(s, st, run, a.how, a.i, met, a.slipped)
}
function asnAnswer(s, p, n) {
  let st = cseLoad(s), run = cseRunOf(st, p)
  if (!run || !run.act || run.act.w || run.act.carry) { cseNo(p, 'none'); return }
  if (!cseNear(run, p, 24)) { cseNo(p, 'far'); return }
  let puz = asnPuzzleOf(st, run)
  if (puz.move == 'seeker' && run.act.still < ASN.still) { cseNo(p, 'still'); return }
  if (n < 1 || n > puz.options.length) { cseNo(p, 'none'); return }
  if (n - 1 != puz.answer) { asnEnd(s, st, run, false); return }
  if (puz.move != 'gift') { asnEnd(s, st, run, true); return }
  // the transmitter is found: it must still be carried away from the household
  run.act.carry = true
  cseSave(s, st)
  cseMembers(s, run).forEach(q => { q.tell(TR('case.act.carry', String(ASN.carry)).color('gold')); cseButtons(s, q, [dvButton('case.button.away', 'gold', '/dune_case away')]) })
}
function asnAway(s, p) {
  let st = cseLoad(s), run = cseRunOf(st, p)
  if (!run || !run.act || !run.act.carry) { cseNo(p, 'none'); return }
  if (String(p.level.dimension) != run.dim || cseNear(run, p, ASN.carry)) { cseNo(p, 'near'); return }
  asnEnd(s, st, run, true)
}
function asnStill(s, p) {
  let st = cseLoad(s), run = cseRunOf(st, p)
  if (!run || !run.act || run.act.w || run.act.still >= ASN.still) { cseNo(p, 'none'); return }
  if (!cseNear(run, p, 24)) { cseNo(p, 'far'); return }
  run.act.who = cseId(p)
  run.act.at = [p.x, p.z]
  run.act.still = 0
  cseSave(s, st)
  p.tell(TR('case.act.stand', String(ASN.still)).color('gold'))
}
// one second of standing still. true: the store changed
function asnSecond(s, st, run) {
  let a = run.act
  if (!a || !a.who || a.still >= ASN.still) return false
  let p = cseMembers(s, run).find(q => cseId(q) == a.who)
  if (!p) return false
  if (Math.hypot(p.x - a.at[0], p.z - a.at[1]) > 0.3) { a.still = 0; a.at = [p.x, p.z]; p.setStatusMessage(TR('case.act.moved').color('red')); return true }
  a.still += 1
  p.setStatusMessage(TR('case.act.hold', String(ASN.still - a.still)).color('yellow'))
  if (a.still >= ASN.still) asnShow(s, p, st, run)
  return true
}

// ---------- what a judgement leaves ----------
function asnAfter(s, st, run, camp, there, o) {
  if (!run.case.v) return
  if (o.grudge) asnList(st.grudges, run.owner).push(o.grudge)
  if (o.right && o.how == 'turn' && !run.test) there.forEach(q => { st.eyes[cseId(q)] = eraLoad(s).era; if (camp.foe) (st.eyesFoe || (st.eyesFoe = {}))[cseId(q)] = camp.foe; q.tell(TR('case.eyes').color('aqua')) })
}
function asnTime(st, run, what) {
  st.times.push({ what: what, sec: Math.round((Date.now() - (run.born || run.at)) / 1000), n: run.m.length })
  while (st.times.length > 40) st.times.shift()
}
// the campaign is won: one card of the town for each habit foiled, and he will not use the same means again
function asnWin(st, run, camp, there) {
  if (!caseSecond(camp.seed)) st.last[run.owner] = caseHabit(camp.seed).move
  wspWon(st, camp, there)
  there.forEach(q => asnCards(camp).forEach(card => {
    let mine = asnList(st.defs, cseId(q))
    if (mine.indexOf(card) >= 0) return
    mine.push(card)
    q.tell(TR('case.defence', TR('case.defence.' + card)).color('green'))
  }))
}

// ---------- our turn ----------
function asnOurCard(s, p, camp) {
  if (!camp || camp.k < 1) return
  let done = camp.ours || [], say = (kind, list, name) => {
    if (done.indexOf(kind) >= 0) return
    p.tell(TR('case.ours.' + kind, String(ASN.ours)).color('white'))
    cseButtons(s, p, list.map(x => dvButton('case.button.said', 'gold', `/dune_case ours ${kind} ${x}`, TO(name(x)))))
  }
  if (done.length < ASN_OURS.length) p.tell(TR('case.ours.title').color('gold'))
  say('report', caseMovesOf(camp.seed), x => cseText(camp, 'case.move.' + x))
  say('bribe', CASE_MOTIVES, x => cseText(camp, 'case.motive.' + x))
  say('delivery', casePlacesOf(camp.seed), x => 'case.button.place.' + x)
}
function asnOursDo(s, p, kind, said) {
  let st = cseLoad(s), run = cseRunOf(st, p), camp = st.camps[cseId(p)]
  if (run || !camp) { cseNo(p, 'none'); return }
  if (dvCount(p, 'dune:solari') < ASN.ours) { cseNo(p, 'poor'); return }
  let why = asnOur(camp, kind, said)
  if (why == 'early' || why == 'done' || why == 'none') { cseNo(p, why); return }
  dvTake(p, 'dune:solari', ASN.ours, 'assassins')
  cseSave(s, st)
  if (why) { p.tell(TR('case.ours.failed').color('red')); return }
  p.tell(TR('case.ours.done.' + kind).color('green'))
  if (camp.test) return
  let war = warGet(s), foe = camp.foe || asnEnemy(p)
  warAim(war, foe, -ASN.setback)
  warPut(s, war)
  p.tell(TR('case.ours.setback', warHouse(foe), String(ASN.setback)).color('gray'))
}
// the turned agent: what the enemy House does at the next turn of the war, for the rest of the era
function asnWarning(s, p) {
  let st = cseLoad(s)
  if (st.eyes[cseId(p)] !== eraLoad(s).era) { cseNo(p, 'eyes'); return }
  let foe = (st.eyesFoe || {})[cseId(p)] || asnEnemy(p), moves = warForecast(warGet(s)).filter(n => n[1] == foe)
  if (!moves.length) p.tell(TR('case.ours.quiet', warHouse(foe)).color('gray'))
  moves.forEach(n => p.tell(TR('case.ours.warning', warHouse(foe), TR('war.land.' + n[2])).color('gold')))
}

// ---------- the works of the town ----------
// each is looked at once, around the player who asks; nothing is watched afterwards
function asnCount(s, p, far, up, match) {
  let dim = String(p.level.dimension), x0 = Math.floor(p.x), y0 = Math.floor(p.y), z0 = Math.floor(p.z), out = match.map(() => 0)
  for (let x = -far; x <= far; x++) for (let z = -far; z <= far; z++) for (let y = -1; y <= up; y++) {
    let id = String(opsBlockId(s, dim, x0 + x, y0 + y, z0 + z))
    match.forEach((fn, i) => { if (fn(id)) out[i]++ })
  }
  return out
}
const asnOpenCell = id => /(^minecraft:(air|cave_air)$|torch|lantern|_carpet$)/.test(id)
// a closed room: from the player's head through open air, never more than 150 blocks, with a door and a bed or a chest
function asnRoom(s, p) {
  let dim = String(p.level.dimension), todo = [[Math.floor(p.x), Math.floor(p.y) + 1, Math.floor(p.z)]], seen = {}, open = 0, door = false, goods = false
  seen[todo[0].join()] = true
  while (todo.length) {
    let at = todo.pop(), id = String(opsBlockId(s, dim, at[0], at[1], at[2]))
    if (!asnOpenCell(id)) {
      if (/_door$/.test(id)) door = true
      if (/(_bed|chest)$/.test(id)) goods = true
      continue
    }
    if (++open > 150) return false
    ;[[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach(n => {
      let to = [at[0] + n[0], at[1] + n[1], at[2] + n[2]], key = to.join()
      if (!seen[key]) { seen[key] = true; todo.push(to) }
    })
  }
  return open >= 18 && door && goods
}
function asnBuilt(s, p, id) {
  if (id == 'room') return asnRoom(s, p)
  if (id == 'wire') {
    let n = asnCount(s, p, 8, 2, [b => b == 'minecraft:tripwire', b => b == 'minecraft:tripwire_hook'])
    return n[0] >= 16 && n[1] >= 4
  }
  let n = asnCount(s, p, 4, 3, [b => b == 'minecraft:lightning_rod', b => b == 'minecraft:observer', b => /^minecraft:(waxed_)?copper_block$/.test(b)])
  return n[0] >= 1 && n[1] >= 4 && n[2] >= 4
}
// The alarm wire can also be strung from reels of one's own shigawire (addition 3): never needed, the tripwire still counts.
const ASN_REEL = 'dune:ind_reel', ASN_REELS = 4
function asnWorkDo(s, p, id, reel) {
  let st = cseLoad(s), mine = asnList(st.works, cseId(p))
  if (!st.open) { cseNo(p, 'closed'); return }
  if (mine.indexOf(id) >= 0) { p.tell(TR('case.work.have').color('gray')); return }
  if (reel) {
    if (dvCount(p, ASN_REEL) < ASN_REELS) { p.tell(TR('lse.case.noreel', ASN_REELS).color('red')); return }
    dvTake(p, ASN_REEL, ASN_REELS, 'assassins')
  } else if (!asnBuilt(s, p, id)) { p.tell(TR('case.work.need.' + id).color('red')); return }
  mine.push(id)
  cseSave(s, st)
  p.tell(TR('case.work.done.' + id).color('green'))
}
function asnWorks(s, p) {
  let mine = cseLoad(s).works[cseId(p)] || []
  p.tell(TR('case.work.title').color('gold'))
  ASN_WORKS.forEach(id => {
    p.tell(TR(mine.indexOf(id) >= 0 ? 'case.work.done.' + id : 'case.work.need.' + id).color(mine.indexOf(id) >= 0 ? 'green' : 'white'))
    if (mine.indexOf(id) >= 0) return
    let buttons = [dvButton('case.button.work', 'gold', '/dune_case work ' + id)]
    if (id == 'wire' && dvCount(p, ASN_REEL) >= ASN_REELS) buttons.push(dvButton('lse.case.reel', 'aqua', '/dune_case work wire reel'))
    cseButtons(s, p, buttons)
  })
}
function asnTimes(s, p) {
  let log = cseLoad(s).times
  if (!log.length) p.tell(TR('case.time.none').color('gray'))
  log.forEach(x => p.tell(TR('case.time.line', String(x.what), Math.floor(x.sec / 60) + ':' + ('0' + x.sec % 60).slice(-2), String(x.n)).color('gray')))
}

// the sub-commands of /dune_case which are this file's (dune_case.js registers them)
function asnCommands(root, C, later, op) {
  let press = C.literal('press'), unmask = C.literal('unmask'), amends = C.literal('amends'), answer = C.literal('answer'), work = C.literal('work')
  let ours = C.literal('ours')
  ;[0, 1, 2, 3, 4, 5].forEach(i => {
    let one = C.literal(String(i))
    ASN_LEVERS.forEach(l => { one = one.then(C.literal(l).executes(later((s, p) => asnPressDo(s, p, i, l)))) })
    press = press.then(one)
    unmask = unmask.then(C.literal(String(i)).executes(later((s, p) => asnUnmaskDo(s, p, i))))
    amends = amends.then(C.literal(String(i)).executes(later((s, p) => asnAmendDo(s, p, i))))
    answer = answer.then(C.literal(String(i + 1)).executes(later((s, p) => asnAnswer(s, p, i + 1))))
  })
  let said = { report: CASE_MOVES.concat(CASE_MOVES2), bribe: CASE_MOTIVES, delivery: CASE_PLACES.concat(CASE_PLACES2) }
  ASN_OURS.forEach(kind => {
    let one = C.literal(kind)
    said[kind].forEach(x => { one = one.then(C.literal(x).executes(later((s, p) => asnOursDo(s, p, kind, x)))) })
    ours = ours.then(one)
  })
  ASN_WORKS.forEach(id => {
    let one = C.literal(id).executes(later((s, p) => asnWorkDo(s, p, id)))
    if (id == 'wire') one = one.then(C.literal('reel').executes(later((s, p) => asnWorkDo(s, p, id, true))))
    work = work.then(one)
  })
  return root.then(press).then(unmask).then(amends).then(answer).then(ours).then(work.executes(later(asnWorks)))
    .then(C.literal('still').executes(later(asnStill)))
    .then(C.literal('away').executes(later(asnAway)))
    .then(C.literal('warning').executes(later(asnWarning)))
    .then(C.literal('times').requires(op).executes(later(asnTimes)))
}
