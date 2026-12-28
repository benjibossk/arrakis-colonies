// The swordmaster's rapier and the slip-tip: the rules, without the game (tools/test_fence.js). In game: dune_fence.js.
const FENCE = {
  rapier: 'dune:lame_rapiere', slip: 'dune:lame_slip_tip',
  riposte: 40,            // ticks after being struck during which the rapier answers
  answer: 1.5,            // what the answering thrust is worth
  slipWait: 160,          // ticks between two blows of the left hand
  slipHit: 2, poison: 100 // its wound, and how long its venom lasts (ticks)
}
const fenceBlade = id => /:lame_|_sword$/.test(String(id))
// mem: { struck: { id: { foe, at } }, slip: { id: at } }
const fenceStruck = (mem, id, foe, t) => { mem.struck[id] = { foe: foe, at: t } }
// one answer for one blow, and only against the one who struck
function fenceRiposte(mem, id, weapon, foe, t) {
  if (weapon !== FENCE.rapier) return false
  const s = mem.struck[id]
  if (!s || s.foe !== foe || t < s.at || t - s.at > FENCE.riposte) return false
  delete mem.struck[id]
  return true
}
// the slip-tip in one hand, another blade in the other (Better Combat swaps the hands on the left-hand blow);
// never in a formal duel
function fenceSlip(mem, id, main, off, bout, t) {
  const armed = main === FENCE.slip ? fenceBlade(off) && off !== FENCE.slip : off === FENCE.slip && fenceBlade(main)
  if (!armed || bout) return false
  const last = mem.slip[id]
  if (last !== undefined && t >= last && t - last < FENCE.slipWait) return false
  mem.slip[id] = t
  return true
}
