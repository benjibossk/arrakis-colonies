// priority: 1
// The night of betrayal: the rules, without the game. In the game: dune_betrayal.js. Test: tools/test_betrayal.js.
// Once per House and per world, the shield of its base is brought down from inside. Three quiet signs come before,
// one game day apart: a player who looks into two of them may name the traitor before the night.
// Every person of this story is ours, none is taken from the books.

const BTR = {
  wait: 1,               // game days between the first time the base is seen and the first sign
  from: 12500,           // the night may begin from this hour (before anybody can sleep)...
  to: 22000,             // ...to this one
  near: 48,              // blocks from the projector: a player is at the base
  far: 64,               // further, a player has left the fight
  away: 120,             // seconds with nobody at the base: the base is lost
  lead: 15,              // seconds before the first wave
  rest: 20,              // seconds between two waves
  long: 150,             // the next wave does not wait longer than this
  length: 720,           // after this, the enemy gives up
  gauge: 100,            // what the projector can stand
  heart: 8,              // blocks around the projector where an enemy does harm
  harm: 0.5,             // each second and enemy there; twice that while the field is down
  crowd: 6,              // enemies counted at most
  mend: 5,               // blocks from the projector to repair the sabotage
  solari: 500,           // to each defender, night held
  tribute: 150,          // taken from each defender at most, night lost
  hurt: 25               // what is left of the projector at most, night lost
}
// foe: who comes. guilty: which of the three people of the household sold it
const BTR_HOUSES = {
  atreides:      { foe: 'harkonnen', guilty: 1 },
  harkonnen:     { foe: 'atreides', guilty: 2 },
  corrino:       { foe: 'fremen', guilty: 0 },
  fremen:        { foe: 'harkonnen', guilty: 2 },
  smugglers:     { foe: 'corrino', guilty: 1 },
  bene_gesserit: { foe: 'harkonnen', guilty: 0 }
}
// allies: soldiers of the household. inside: enemies the traitor let in. waves: enemies for one defender
const BTR_PLANS = {
  unmasked:   { waves: [3, 4], allies: 6, inside: 0 },
  forewarned: { waves: [3, 4, 4], allies: 6, inside: 0 },
  surprised:  { waves: [3, 4, 4], allies: 3, inside: 2 }
}

// clue: signs given; day: that of the last one; found: those looked into; accused: who was named, -1: nobody
function btrNew(day) { return { stage: 'wait', since: day, day: day, clue: 0, found: [false, false, false], accused: -1, result: '' } }
function btrClueDue(st, day) {
  if (st.stage == 'done' || st.clue >= 3) return false
  return st.clue == 0 ? day >= st.since + BTR.wait : day > st.day
}
function btrClue(st, day) { st.clue++; st.day = day; st.stage = 'signs' }
// only the last sign can still be looked into
function btrLook(st) {
  const i = st.clue - 1
  if (st.stage != 'signs' || i < 0 || st.found[i]) return -1
  st.found[i] = true
  return i
}
function btrFound(st) { return st.found.filter(x => x).length }
function btrMayAccuse(st) { return st.stage == 'signs' && st.accused < 0 && btrFound(st) >= 2 }
// true: the right one
function btrAccuse(h, st, i) { st.accused = i; return i == BTR_HOUSES[h].guilty }
// a full day after the last sign, at dusk
function btrDue(st, day, time) { return st.stage == 'signs' && st.clue >= 3 && day > st.day && time >= BTR.from && time < BTR.to }
// a wrong name warns the traitor: nothing of what was learned helps
function btrState(h, st) {
  if (st.accused >= 0) return st.accused == BTR_HOUSES[h].guilty ? 'unmasked' : 'surprised'
  return btrFound(st) >= 2 ? 'forewarned' : 'surprised'
}
// players: the defenders at the base when the night begins
function btrPlan(state, players) {
  const n = Math.max(1, Math.min(4, players)), k = BTR_PLANS[state]
  return { waves: k.waves.map(w => Math.round(w * (1 + 0.5 * (n - 1)))), allies: k.allies, inside: k.inside * n }
}
