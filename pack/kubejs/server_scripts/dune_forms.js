// The forms of the War of Assassins in the game (rules: dune_forms_engine.js), played through /dune_case.
// The declaration goes to the enemy House of the campaign before the Judge of the Change; the Judge is one of the people of the yard.

const FRM_LOOK = 'corrino/noble'
function frmJudge(run, x, y, z) { return { i: 'judge', role: 'judge', name: 'dune.frm.judge', look: FRM_LOOK, x: x, y: y, z: z } }
// a filed declaration brings the Judge to one way out, over and above the posts of the player
function frmExit(s, run, camp) {
  if (!camp.forms || !frmFiled(camp) || !run.hunt || run.hunt.judge || run.fight) return
  let i = [1, 2, 3].filter(x => run.hunt.posts.indexOf(x) < 0)[0]
  if (!i) return
  run.hunt.judge = i
  let at = CSE_POSTS[i - 1], a = frmJudge(run, run.x0 + at[0], run.ys[i - 1], run.z0 + at[1] - 1)
  run.npcs.push(a)
  cseSummon(s, run, a)
  cseSay(s, run, TR('frm.judge.post', String(i)).color('aqua'))
}
// on the card of the hunt: what is declared, or how to declare it
function frmCard(s, p, camp) {
  let f = camp.forms
  if (f.proof) p.tell(TR('frm.proof', String(f.proof)).color('light_purple'))
  if (frmFiled(camp)) { p.tell(TR('frm.declared', TR('house.' + cseFoe(camp)), TR(cseText(camp, 'case.move.' + f.move)), TR('case.role.' + f.wit[0]), TR('case.role.' + f.wit[1])).color('aqua')); return }
  if (f.struck) return
  p.tell(TR('frm.offer').color('white'))
  if (f.move === null) {
    p.tell(TR('frm.grief', TR('house.' + cseFoe(camp))).color('gray'))
    cseButtons(s, p, caseMovesOf(camp.seed).map(m => dvButton('frm.button.declare', 'aqua', '/dune_case declare ' + m, TO(cseText(camp, 'case.move.' + m)))))
    return
  }
  p.tell(TR('frm.witnesses', TR(cseText(camp, 'case.move.' + f.move)), String(f.wit.length)).color('gray'))
  cseButtons(s, p, CASE_ROLES.map((r, i) => [r, i]).filter(x => f.wit.indexOf(x[0]) < 0).map(x => dvButton('frm.button.witness', 'aqua', '/dune_case witness ' + x[1], TO('case.role.' + x[0]))))
}
// the war of the caller, when its three cases are closed and nothing is struck yet
function frmOpen(st, p) {
  let run = cseRunOf(st, p)
  if (run && run.owner != cseId(p)) { cseNo(p, 'yours'); return null }
  let camp = st.camps[cseId(p)]
  if (!camp || !camp.forms || camp.k < CASE.cases) { cseNo(p, 'none'); return null }
  if (frmFiled(camp)) { p.tell(TR('frm.no.done').color('red')); return null }
  if (camp.forms.struck) { p.tell(TR('frm.no.late').color('red')); return null }
  return camp
}
function frmDeclare(s, p, move) {
  let st = cseLoad(s), camp = frmOpen(st, p)
  if (!camp) return
  if (caseMovesOf(camp.seed).indexOf(move) < 0) { cseNo(p, 'none'); return }
  camp.forms.move = move
  cseSave(s, st)
  cseHuntCard(s, p, camp)
}
function frmWitness(s, p, i) {
  let st = cseLoad(s), camp = frmOpen(st, p)
  if (!camp) return
  if (camp.forms.move === null || camp.forms.wit.indexOf(CASE_ROLES[i]) >= 0) { cseNo(p, 'none'); return }
  camp.forms.wit.push(CASE_ROLES[i])
  let run = cseRunOf(st, p)
  if (run) frmExit(s, run, camp)
  cseSave(s, st)
  cseHuntCard(s, p, camp)
}
// during a case: name the person the false traces were laid on
function frmCharge(s, p, i) {
  let st = cseLoad(s), run = cseRunOf(st, p)
  if (!run || !run.case || run.hunt || run.act) { cseNo(p, 'none'); return }
  if (run.owner != cseId(p)) { cseNo(p, 'yours'); return }
  if (!cseNear(run, p, 24)) { cseNo(p, 'far'); return }
  let camp = st.camps[run.owner]
  if (!camp.forms || camp.forms.tried.indexOf(camp.k) >= 0) { cseNo(p, 'none'); return }
  let d = caseDraw(camp.seed, camp.k)
  if (!frmCanProve(d, run.case.read)) { p.tell(TR('frm.charge.weak').color('gray')); return }
  camp.forms.tried.push(camp.k)
  if (i == d.frame) camp.forms.proof++
  cseSave(s, st)
  p.tell(TR(i == d.frame ? 'frm.charge.yes' : 'frm.charge.no').color(i == d.frame ? 'green' : 'red'))
}
// the captain is dead. True when the yard stays, for the players to answer the Judge in it
function frmWin(s, st, run, camp, there) {
  let breaches = frmBreaches(camp)
  if (!breaches.length) {
    if (run.test) { cseSay(s, run, TR('frm.clean').color('aqua')); return false }
    cseReward(s, st, there, 'win' + camp.n, CASE.hunt)
    st.favor = st.favor || {}
    there.forEach(q => { st.favor[cseId(q)] = 1; addRep(q, FRM.standing + camp.forms.proof, 'frm_kept', 'corrino'); q.tell(TR('frm.clean').color('aqua')) })
    return false
  }
  if (!there.length) return false
  st.hearings = st.hearings || {}
  there.forEach(q => { st.hearings[cseId(q)] = { n: camp.n, num: run.num, breaches: breaches, proof: camp.forms.proof, held: CASE.hunt, test: !!run.test } })
  run.fight = false
  run.judge = true
  if (!run.hunt.judge) {
    let a = frmJudge(run, run.x0 + 9, run.ys[3], run.z0 + 4)
    run.npcs.push(a)
    cseSummon(s, run, a)
  }
  there.forEach(q => frmHearing(s, q, st))
  return true
}
function frmHearing(s, p, st) {
  let h = (st.hearings || {})[cseId(p)]
  if (!h) { p.tell(TR('frm.heard').color('gray')); return }
  p.tell(TR('frm.hearing').color('gold'))
  h.breaches.forEach(b => p.tell(TR('frm.breach.' + b).color('red')))
  p.tell(TR('frm.proof', String(h.proof)).color('light_purple'))
  p.tell(TR('frm.stakes', String(FRM.price)).color('gray'))
  cseButtons(s, p, [dvButton('frm.button.confess', 'yellow', '/dune_case answer confess'), dvButton('frm.button.reprisal', 'light_purple', '/dune_case answer reprisal')])
}
function frmAnswer(s, p, how) {
  let st = cseLoad(s), id = cseId(p), h = (st.hearings || {})[id]
  if (!h) { p.tell(TR('frm.no.hearing').color('gray')); return }
  let run = st.runs.find(r => r.num == h.num && r.judge)
  let judge = run && run.npcs.find(a => a.i == 'judge')
  if (judge && !cseBy(p, Math.floor(judge.x), Math.floor(judge.z))) { cseNo(p, 'far'); return }
  let out = frmRule(h, how)
  delete st.hearings[id]
  if (out.slander) p.tell(TR('frm.slander').color('red'))
  else if (out.excused) p.tell(TR('frm.excused', String(out.excused)).color('green'))
  if (!h.test) {
    cseReward(s, st, [p], 'win' + h.n, out.pay)
    if (out.standing) {
      addRep(p, out.standing, 'frm_breach', 'corrino')
      s.tell(TR('frm.censure', p.username).color('red'))
    }
  }
  if (run) {
    run.m = run.m.filter(x => x != id)
    if (!run.m.length || !Object.keys(st.hearings).some(k => st.hearings[k].num == run.num)) cseStop(s, st, run)
  }
  cseSave(s, st)
}
function frmCommands(root, C, later) {
  let declare = C.literal('declare'), witness = C.literal('witness'), charge = C.literal('charge')
  CASE_MOVES.concat(CASE_MOVES2).forEach(m => { declare = declare.then(C.literal(m).executes(later((s, p) => frmDeclare(s, p, m)))) })
  ;[0, 1, 2, 3, 4, 5].forEach(i => {
    witness = witness.then(C.literal(String(i)).executes(later((s, p) => frmWitness(s, p, i))))
    charge = charge.then(C.literal(String(i)).executes(later((s, p) => frmCharge(s, p, i))))
  })
  return root.then(declare).then(witness).then(charge)
    .then(C.literal('answer').then(C.literal('confess').executes(later((s, p) => frmAnswer(s, p, 'confess'))))
      .then(C.literal('reprisal').executes(later((s, p) => frmAnswer(s, p, 'reprisal')))))
}
