// The three marks of the trial of Salusa, at work (addition 9). Rules in dune_salusa_engine.js.
// Sardaukar: our squads stand in threes. Tigers: the collar, in the cases (dune_case.js). Head: the freed prisoners,
// one squad more a war day (dune_company.js). Each also brings men to the great battle of eras 2 and 3 (dune_battle.js).
// Nothing runs on a clock: the other files call these when a squad stands, a card is shown or a battle begins.

const slsHas = (s, id, guardian) => { let book = slsLoad(s).p[id]; return !!book && !!book.marks[guardian] }

// ---------- formation of three ----------
const slsForm = {}
// dune_front.js: a squad stands, its soldiers appear in the same tick
function slsFormation(s, f, q) {
  if (!slsHas(s, q.owner, 'sardaukar')) return
  slsForm[f.id + ':' + q.id] = frontSoldiers(s, 'dfq' + q.id)
  let p = joueurs(s).find(x => slsId(x) == q.owner)
  if (p) p.tell(TR('salusa.formation', String(q.id)).color('green'))
}
EntityEvents.beforeHurt(e => {
  let v = e.entity
  if (v.getTags().contains('dune_front_ours') != true) return
  let id = String(v.uuid)
  let key = Object.keys(slsForm).find(k => slsForm[k].some(en => String(en.uuid) == id))
  if (!key) return
  if (slsFormed(v, slsForm[key].filter(en => en.isAlive() && String(en.uuid) != id))) e.damage = e.damage * SLS.formed
})

// ---------- the freed prisoners ----------
function slsFreedReady(s, p, day) {
  let book = slsLoad(s).p[slsId(p)]
  return !!book && !!book.marks.head && book.freed !== day
}
function slsFreedTake(s, p, day) {
  let st = slsLoad(s)
  slsBook(st, slsId(p)).freed = day
  slsSave(s, st)
  p.tell(TR('salusa.freed').color('green'))
}

// ---------- the great battle ----------
function slsBattleMen(s, d, ids) {
  let era = eraLoad(s).era
  if (era != 2 && era != 3) return
  let st = slsLoad(s), have = SLS_GUARDIANS.filter(g => ids.some(id => !!st.p[id] && !!st.p[id].marks[g]))
  if (!have.length) return
  d.raised = (d.raised || 0) + SLS.men * have.length
  s.tell(TR('salusa.battle', String(SLS.men * have.length)).color('aqua'))
}

// ---------- the collar of the tigers ----------
// once a case, free of hours: one of the six who takes nobody's orders
function slsCollar(s, p) {
  let st = cseLoad(s), run = cseRunOf(st, p)
  if (!slsHas(s, slsId(p), 'tigers')) { slsNo(p, 'collar'); return }
  if (!run || run.hunt || !cseNear(run, p, 24)) { slsNo(p, 'yard'); return }
  let camp = st.camps[run.owner], d = caseDraw(camp.seed, camp.k)
  if (run.collar === undefined) run.collar = slsCleared(d.culprit, camp.seed * 7 + camp.k + 1)
  cseSave(s, st)
  cseSay(s, run, TR('salusa.collar', TR('case.role.' + d.people[run.collar].role)).color('aqua'))
}
function slsCollarButton(s, p, run) {
  if (run.collar === undefined && slsHas(s, slsId(p), 'tigers')) cseButtons(s, p, [dvButton('salusa.button.collar', 'aqua', '/dune_case collar')])
}
