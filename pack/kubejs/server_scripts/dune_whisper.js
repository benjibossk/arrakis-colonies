// The second war of the War of Assassins, in the game: its offer, the sign and the stones of the yard, the six plays.
// Rules in dune_whisper_engine.js; yard, household, judgement and hunt are those of dune_case.js. Text keys 'wsp.'.
// Campaigns 5 to 7, offered to who has won the first one. Uses the store of dune_case.js (+ st.met: the moves met).

// from the corner of the yard: five stones, then the sign. Never [9, 5]: the yard is laid round the player, who stands there
const WSP_SPOTS = [[3, 12], [6, 12], [9, 12], [12, 12], [15, 12], [12, 6]]
const WSP_STONE = 'minecraft:chiseled_sandstone', WSP_SIGN = 'minecraft:cartography_table'

function wspIsRun(st, run) { return !!run && !run.hunt && caseSecond(st.camps[run.owner].seed) }
function wspPuzzleOf(st, run) {
  let camp = st.camps[run.owner]
  return wspPuzzle(camp.seed, camp.k, run.act.w.spare)
}
const wspName = i => TR('case.role.' + CASE_ROLES[i])
// a label only when there is one: an argument left undefined cannot be sent
const wspButton = (color, verb, n, label) => dvButton.apply(null, ['wsp.button.' + verb, color, '/dune_case w ' + verb + (n === null ? '' : ' ' + n)].concat(label === undefined ? [] : [label]))
function wspAt(p, run, i, far) { return Math.hypot(p.x - run.x0 - WSP_SPOTS[i][0] - 0.5, p.z - run.z0 - WSP_SPOTS[i][1] - 0.5) <= (far || WSP.stone) }

// ---------- the offer ----------
function wspMayStart(st, p) { return !st.camps[cseId(p)] && !!(st.done[cseId(p)] || {})[WSP.need] && st.open }
function wspStart(s, p) {
  let st = cseLoad(s), id = cseId(p)
  if (cseRunOf(st, p)) { cseCard(s, p); return }
  if (!st.open) { cseNo(p, 'closed'); return }
  if (st.camps[id]) { p.tell(TR('wsp.no.busy').color('red')); return }
  if (!(st.done[id] || {})[WSP.need]) { p.tell(TR('wsp.no.early').color('red')); return }
  if ((st.hearings || {})[id]) { cseCard(s, p); return }
  st.camps[id] = cseCamp(p, frmCamp(caseCampaign(wspNumber(st.done[id]), wspSeed((st.met || {})[id] || [], Math.random))))
  cseSave(s, st)
  p.tell(TR('wsp.intro').color('gold'))
  cseGo(s, p, null)
  // no yard could be laid: nothing is kept, to be asked again
  let after = cseLoad(s)
  if (!cseRunOf(after, p)) { delete after.camps[id]; cseSave(s, after) }
}
// a campaign won: its moves have been met by all who were there
function wspWon(st, camp, there) {
  if (!caseSecond(camp.seed) || camp.test) return
  if (!st.met) st.met = {}
  there.forEach(q => {
    let mine = st.met[cseId(q)] || (st.met[cseId(q)] = [])
    wspMovesOf(camp.seed).forEach(m => { if (mine.indexOf(m) < 0) mine.push(m) })
  })
}

// ---------- the yard ----------
// false: something stands where a stone should be
function wspLay(s, run) {
  return WSP_SPOTS.every((at, i) => csePut(s, run, run.x0 + at[0], run.ys[12 + i], run.z0 + at[1], i == 5 ? WSP_SIGN : WSP_STONE))
}
function wspSignLine(camp) {
  let d = caseDraw(camp.seed, camp.k)
  return TR('wsp.sign.' + d.move + '.' + wspSign(camp.seed, camp.k))
}
// one hour: what was tampered with, which tells the move from the other of its kind
function wspLook(s, p) {
  let st = cseLoad(s), run = cseRunOf(st, p)
  if (!wspIsRun(st, run) || run.act) { cseNo(p, 'none'); return }
  if (!wspAt(p, run, 5, CSE_REACH)) { cseNo(p, 'far'); return }
  if (!run.case.sign) {
    if (run.case.hours < 1) { cseNo(p, 'hours'); return }
    run.case.hours -= 1
    run.case.sign = true
    run.at = Date.now()
    cseSave(s, st)
  }
  cseSay(s, run, wspSignLine(st.camps[run.owner]).color('yellow'))
  cseSay(s, run, TR('case.left', String(run.case.hours)).color('aqua'))
}

// ---------- the play ----------
function wspBegin(s, st, run, how, i, slipped) {
  let camp = st.camps[run.owner], d = caseDraw(camp.seed, camp.k)
  let spare = wspSpare(d.move, i == d.culprit && !slipped, how, run.case.guards)
  run.act = { how: how, i: i, slipped: slipped, w: Object.assign(wspOpen(wspPuzzle(camp.seed, camp.k, spare)), { spare: spare }) }
  run.at = Date.now()
  cseSave(s, st)
  cseSay(s, run, TR('case.act.begin').color('dark_red'))
  cseMembers(s, run).forEach(q => wspShow(s, q, st, run))
}
const wspLetter = (puz, i) => { let x = puz.letters[i]; return TR('wsp.letter', String(i + 1), TR('wsp.courier.' + x.courier), String(x.day), TR('wsp.wax.' + x.wax), String(x.num)) }
const wspGauge = (puz, w) => TR('wsp.water.gauge', String(w.levels[0]), String(w.levels[1]), String(w.levels[2]), String(w.left))
// what the play asks, and where the hands are of use
function wspShow(s, p, st, run) {
  let puz = wspPuzzleOf(st, run), w = run.act.w
  p.tell(TR('wsp.act.' + puz.move).color('red'))
  if (puz.move == 'forgery') {
    puz.couriers.forEach((days, c) => p.tell(TR('wsp.forgery.days', TR('wsp.courier.' + c), String(days[0]), String(days[1])).color('white')))
    p.tell(TR('wsp.forgery.rules').color('gray'))
    puz.clean.forEach(i => p.tell(TR('wsp.forgery.clean', String(i + 1)).color('green')))
    if (w.took >= 0) p.tell(TR('wsp.forgery.hold', String(w.took + 1)).color('yellow'))
  } else if (puz.move == 'relief') {
    p.tell(TR('wsp.relief.rules').color('gray'))
    puz.seen.forEach((row, who) => p.tell(TR('wsp.relief.seen', TR('wsp.sentry.' + who), String(row[0] + 1), String(row[1] + 1), String(row[2] + 1)).color('white')))
    puz.clean.forEach(i => p.tell(TR('wsp.relief.clean', String(i + 1)).color('green')))
    if (w.left < 0) cseButtons(s, p, [wspButton('gold', 'ring', null)])
  } else if (puz.move == 'water') {
    puz.sluices.forEach((feeds, i) => {
      let line = TR('wsp.water.sluice', String(i + 1)).color('white')
      feeds.forEach((c, n) => { line = line.append(n ? ', ' : ' ').append(TR('wsp.water.channel.' + c)) })
      p.tell(line)
    })
    p.tell(TR('wsp.water.mark', String(puz.mark[0]), String(puz.mark[1]), String(puz.mark[2])).color('gray'))
    p.tell(wspGauge(puz, w).color('aqua'))
  } else if (puz.move == 'contract') {
    p.tell(TR('wsp.contract.terms', String(puz.advance), String(puz.part), String(puz.more)).color('white'))
    puz.clean.forEach(i => p.tell(TR(puz.answer.indexOf(i) >= 0 ? 'wsp.contract.in' : 'wsp.contract.out', String(puz.purses[i])).color('green')))
    p.tell(TR('wsp.contract.table', String(w.put.reduce((n, i) => n + puz.purses[i], 0))).color('aqua'))
  } else if (puz.move == 'double') {
    p.tell(TR('wsp.double.rules').color('gray'))
    puz.clean.forEach(i => p.tell(TR('wsp.double.clean', wspName(i)).color('green')))
  } else {
    p.tell(TR('wsp.gossip.rules').color('gray'))
    p.tell(TR('wsp.gossip.clock', String(w.left)).color('aqua'))
  }
}
function wspEnd(s, st, run, met) {
  if (!met) cseSay(s, run, TR('wsp.fail.' + wspPuzzleOf(st, run).move).color('red'))
  asnEnd(s, st, run, met)
}
// the run of p when it plays that move, or null and why is told
function wspPlay(s, p, move) {
  let st = cseLoad(s), run = cseRunOf(st, p)
  if (!run || !run.act || !run.act.w) { cseNo(p, 'none'); return null }
  let puz = wspPuzzleOf(st, run)
  if (puz.move != move) { cseNo(p, 'none'); return null }
  return { st: st, run: run, puz: puz, w: run.act.w }
}
const wspKeep = (s, g) => { g.run.at = Date.now(); cseSave(s, g.st) }

function wspTake(s, p, n) {
  let g = wspPlay(s, p, 'forgery')
  if (!g) return
  if (!wspAt(p, g.run, n)) { cseNo(p, 'far'); return }
  g.w.took = n
  wspKeep(s, g)
  cseSay(s, g.run, TR('wsp.forgery.hold', String(n + 1)).color('yellow'))
}
function wspBurn(s, p) {
  let g = wspPlay(s, p, 'forgery')
  if (!g) return
  if (!wspAt(p, g.run, 4)) { cseNo(p, 'far'); return }
  if (g.w.took < 0) { p.tell(TR('wsp.no.hands').color('red')); return }
  wspEnd(s, g.st, g.run, g.w.took == g.puz.answer)
}
function wspRing(s, p) {
  let g = wspPlay(s, p, 'relief')
  if (!g) return
  if (g.w.left >= 0) { cseNo(p, 'none'); return }
  if (!cseNear(g.run, p, 24)) { cseNo(p, 'far'); return }
  g.w.left = WSP.bell
  wspKeep(s, g)
  cseSay(s, g.run, TR('wsp.relief.ring', String(WSP.bell)).color('gold'))
}
function wspTurn(s, p, n) {
  let g = wspPlay(s, p, 'water')
  if (!g) return
  if (!wspAt(p, g.run, n)) { cseNo(p, 'far'); return }
  g.w.levels = wspFlow(g.w.levels, g.puz.sluices, [0, 1, 2, 3].map(i => i == n ? 1 : 0))
  g.w.left -= 1
  wspKeep(s, g)
  cseSay(s, g.run, wspGauge(g.puz, g.w).color('aqua'))
  if (g.w.levels.join() == g.puz.mark.join()) wspEnd(s, g.st, g.run, true)
  else if (g.w.left <= 0) wspEnd(s, g.st, g.run, false)
}
function wspPurse(s, p, n) {
  let g = wspPlay(s, p, 'contract')
  if (!g) return
  if (!wspAt(p, g.run, n)) { cseNo(p, 'far'); return }
  let at = g.w.put.indexOf(n)
  if (at >= 0) g.w.put.splice(at, 1)
  else g.w.put.push(n)
  wspKeep(s, g)
  let sum = String(g.w.put.reduce((t, i) => t + g.puz.purses[i], 0))
  cseSay(s, g.run, TR(at >= 0 ? 'wsp.contract.back' : 'wsp.contract.put', String(g.puz.purses[n]), sum).color('aqua'))
}
function wspSeal(s, p) {
  let g = wspPlay(s, p, 'contract')
  if (!g) return
  if (!wspAt(p, g.run, 4)) { cseNo(p, 'far'); return }
  if (!g.w.put.length) { p.tell(TR('wsp.no.hands').color('red')); return }
  wspEnd(s, g.st, g.run, g.w.put.reduce((t, i) => t + g.puz.purses[i], 0) == g.puz.target)
}
// seize the double, or name who began the rumour: the person is in front of you
function wspPoint(s, p, move, n) {
  let g = wspPlay(s, p, move)
  if (!g) return
  if (!cseBy(p, g.run.x0 + CSE_PEOPLE[n][0], g.run.z0 + CSE_PEOPLE[n][1])) { cseNo(p, 'far'); return }
  wspEnd(s, g.st, g.run, n == g.puz.answer)
}
function wspBookRead(s, p) {
  let g = wspPlay(s, p, 'double')
  if (!g) return
  if (!wspAt(p, g.run, 4)) { cseNo(p, 'far'); return }
  let camp = g.st.camps[g.run.owner], d = caseDraw(camp.seed, camp.k)
  d.people.forEach((w, i) => p.tell(TR('wsp.double.line', wspName(i), TR('case.shift.' + w.shift), TR('case.key.' + w.key)).color('white')))
  if (g.puz.swap) p.tell(TR('wsp.double.swap', wspName(g.puz.swap[0]), wspName(g.puz.swap[1])).color('yellow'))
}

// a person of the household clicked while a play goes on
function wspPerson(s, p, st, run, i) {
  let puz = wspPuzzleOf(st, run)
  if (puz.move == 'double') {
    let x = puz.says[i]
    p.tell(TR('wsp.double.says', wspName(i), TR('case.shift.' + x.shift), TR('case.key.' + x.key)).color('white'))
    cseButtons(s, p, [wspButton('red', 'seize', i)])
  } else if (puz.move == 'gossip') {
    let x = puz.says[i]
    p.tell(TR('wsp.gossip.says', wspName(i), wspName(x.from), String(x.hour)).color('white'))
    cseButtons(s, p, [wspButton('red', 'name', i)])
  } else wspShow(s, p, st, run)
}
// a stone or the sign clicked
function wspBlock(s, p, st, run, b) {
  if (!wspIsRun(st, run)) return false
  let i = WSP_SPOTS.findIndex(at => run.x0 + at[0] == b.x && run.z0 + at[1] == b.z)
  if (i < 0) return false
  if (!run.act) {
    if (i == 5) cseButtons(s, p, [wspButton('gold', 'sign', null)])
    else p.tell(TR('wsp.stone.idle').color('gray'))
    return true
  }
  let puz = wspPuzzleOf(st, run), w = run.act.w
  if (i == 5) p.tell(wspSignLine(st.camps[run.owner]).color('yellow'))
  else if (puz.move == 'forgery' && i < 4) { p.tell(wspLetter(puz, i).color('white')); cseButtons(s, p, [wspButton('gold', 'take', i, String(i + 1))]) }
  else if (puz.move == 'forgery') cseButtons(s, p, [wspButton('red', 'burn', null)])
  else if (puz.move == 'relief' && i < 4) p.tell(TR('wsp.relief.post', String(i + 1)).color('white'))
  else if (puz.move == 'water' && i < 4) cseButtons(s, p, [wspButton('aqua', 'turn', i, String(i + 1))])
  else if (puz.move == 'contract' && i < 4) cseButtons(s, p, [wspButton('gold', 'purse', i, String(puz.purses[i]))])
  else if (puz.move == 'contract') cseButtons(s, p, [wspButton('red', 'seal', null, String(w.put.reduce((t, n) => t + puz.purses[n], 0)))])
  else if (puz.move == 'double' && i == 4) wspBookRead(s, p)
  else wspShow(s, p, st, run)
  return true
}
// one second of a play with a clock. true: the store changed. The clock waits while nobody is there
function wspSecond(s, st, run) {
  let w = run.act.w
  if (w.left === undefined || w.left < 0) return false
  let puz = wspPuzzleOf(st, run)
  if (puz.move == 'water') return false
  let here = cseHere(s, run)
  // the post is held by the one whose case it is, so that three friends cannot fill every post
  let owner = here.find(q => cseId(q) == run.owner)
  if (!here.length || (puz.move == 'relief' && !owner)) return false
  w.left -= 1
  if (puz.move == 'relief') {
    if (w.left > 0) { here.forEach(q => q.setStatusMessage(TR('wsp.relief.count', String(w.left)).color('yellow'))); return true }
    wspEnd(s, st, run, wspAt(owner, run, puz.answer, WSP.post))
    return true
  }
  here.forEach(q => q.setStatusMessage(TR('wsp.gossip.clock', String(w.left)).color(w.left > 20 ? 'yellow' : 'red')))
  if (w.left <= 0) wspEnd(s, st, run, false)
  return true
}
function wspReveal(st, run) {
  let puz = wspPuzzleOf(st, run)
  if (puz.move == 'water') return 'turns ' + puz.turns
  if (puz.move == 'contract') return String(puz.target)
  if (puz.move == 'double' || puz.move == 'gossip') return wspName(puz.answer)
  return String(puz.answer + 1)
}

// ---------- commands ----------
// for the operators: a case of the second war whose move is that one, and its play at once
function wspRehearse(s, p, move) {
  let seed = 0
  for (let n = 1; n < 2000 && !seed; n++) if (caseDraw(CASE_SECOND + n, 0).move == move) seed = CASE_SECOND + n
  let st = cseLoad(s), old = cseRunOf(st, p)
  if (old) cseStop(s, st, old)
  delete st.camps[cseId(p)]
  cseSave(s, st)
  cseGo(s, p, seed, WSP.first)
  st = cseLoad(s)
  let run = cseRunOf(st, p)
  if (run) wspBegin(s, st, run, 'follow', caseDraw(seed, 0).culprit, false)
}
// the sub-commands of /dune_case which are this file's (dune_case.js registers them)
function wspCommands(root, C, later, op) {
  let w = C.literal('w')
  const each = (verb, count, fn) => {
    let one = C.literal(verb)
    // (a callback per number: a loop variable is not kept by each closure under Rhino)
    wspList(count).forEach(i => { one = one.then(C.literal(String(i)).executes(later((s, p) => fn(s, p, i)))) })
    w = w.then(one)
  }
  const plain = (verb, fn) => { w = w.then(C.literal(verb).executes(later(fn))) }
  plain('sign', wspLook)
  each('take', 4, wspTake)
  plain('burn', wspBurn)
  plain('ring', wspRing)
  each('turn', 4, wspTurn)
  each('purse', 4, wspPurse)
  plain('seal', wspSeal)
  each('seize', 6, (s, p, i) => wspPoint(s, p, 'double', i))
  each('name', 6, (s, p, i) => wspPoint(s, p, 'gossip', i))
  let rehearse = C.literal('rehearse').requires(op)
  CASE_MOVES2.forEach(m => { rehearse = rehearse.then(C.literal(m).executes(later((s, p) => wspRehearse(s, p, m)))) })
  return root.then(w).then(C.literal('whisper').executes(later(wspStart))).then(rehearse)
}
