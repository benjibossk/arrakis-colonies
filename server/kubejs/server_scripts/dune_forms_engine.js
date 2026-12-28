// The forms of the War of Assassins: declaration, means, and the answer before the Judge of the Change.
// Pure rules (tools/test_forms.js). Our own rules, only new campaigns carry them (camp.forms).

// price: taken from the blood price for each breach. standing: with the Imperium, for each
const FRM = { price: 40, standing: 5, slander: 10, witnesses: 2, surprise: 0.75, smoke: 0.5 }
function frmCamp(camp) {
  camp.forms = { move: null, wit: [], struck: false, smoke: false, proof: 0, tried: [] }
  return camp
}
function frmFiled(camp) { return camp.forms.move !== null && camp.forms.wit.length >= FRM.witnesses }
// those of the household who were the traitor in a case of this war
function frmTraitors(camp) {
  let out = []
  for (let k = 0; k < CASE.cases; k++) out.push(CASE_ROLES[caseDraw(camp.seed, k).culprit])
  return out
}
function frmBreaches(camp) {
  let f = camp.forms, out = [], traitors = frmTraitors(camp)
  if (!frmFiled(camp)) out.push('silent')
  else {
    if (f.move != caseHabit(camp.seed).move) out.push('grief')
    if (f.wit.some(r => traitors.indexOf(r) >= 0)) out.push('witness')
  }
  if (f.smoke) out.push('means')
  return out
}
// their breach: traces laid on an innocent. To bring it, both have been read, and what clears that person
function frmCanProve(d, read) {
  return d.planted.every(i => read.indexOf(i) >= 0) && read.some(i => d.clues[i].clear === d.frame)
}
// the blow: what is left of the captain's health
function frmStrike(camp, smoke) {
  let f = camp.forms
  f.struck = true
  if (smoke) f.smoke = true
  return smoke ? FRM.smoke : (frmFiled(camp) ? 1 : FRM.surprise)
}
// how: 'confess' or 'reprisal' (they broke the forms first). Each proof excuses one breach, never the forbidden means
function frmRule(h, how) {
  let n = h.breaches.length, means = h.breaches.indexOf('means') >= 0
  if (how == 'reprisal' && !h.proof) return { pay: 0, standing: -FRM.slander * n, excused: 0, slander: true }
  let excused = how == 'reprisal' ? Math.min(h.proof, n - (means ? 1 : 0)) : 0, left = n - excused
  return { pay: means ? 0 : Math.max(0, h.held - FRM.price * left), standing: 0 - FRM.standing * left, excused: excused, slander: false }
}
