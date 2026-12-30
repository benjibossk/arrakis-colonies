// priority: 1
// Living villages: what changes from one House to another, without the game (tools/test_villages.js).
// The sietches keep their numbers in VIL (dune_villages_engine.js); a House listed here replaces what it names.
// People and places which are not in the books are ours: docs/LIVING_VILLAGES.md marks them [INV].
const VIL_HOUSES = {
  fremen: { npc: 'dune_npc_fremen_naib', hand: 'naib', eras: [1, 3], rep: 'fremen' },
  // the steward of a fishing hamlet: an affair to settle, then the word of the Duke. No fight
  atreides: {
    npc: 'dune_npc_caladan_steward', hand: 'steward', preset: 'caladan_steward', dim: 'dune:caladan', anchor: 'caladan', folk: 'fisher', guard: 'atreides/knight',
    town: 'town_atreides_caladan_2',   // dune_villages_town.js
    places: ['caladan_hamlet', 'seat_atreides_caladan_1', 'seat_atreides_caladan_2', 'seat_atreides_caladan_3'],
    officer: 'dune_npc_atreides_officer', foes: ['harkonnen', 'corrino'], eras: [1, 3], rep: 'atreides', rumours: 4,
    look: { naib: 'dune:atreides/aristocrat', keeper: 'dune:atreides/aristocrat' },
    needs: [['minecraft:barrel', 4], ['create:shaft', 12], ['minecraft:string', 16], ['create:andesite_alloy', 12], ['minecraft:lantern', 4], ['create:fluid_pipe', 6], ['create:cogwheel', 6]],
    share: [['minecraft:cooked_cod', 8], ['minecraft:oak_log', 16]], prize: ['dune:solari', 40],
    seats: ['Orsa', 'Tevin', 'Marrec', 'Calder', 'Ysolt', 'Brannoc', 'Penhal', 'Dunmor'],
    heads: ['Aldren', 'Corvane', 'Maelis', 'Tobren', 'Ysane', 'Perrow', 'Lorcan', 'Edrin'], heirs: ['Senna', 'Halvor', 'Brisen', 'Odran'],
    own: ['naib_of', 'card', 'duty', 'rules', 'price', 'no.rest', 'claim_button', 'greet.0', 'greet.1', 'greet.2', 'rumour.1', 'rumour.2', 'rumour.3', 'rumour.4', 'won.trust', 'won.retrust']
  },
  // the overseer of a works on Giedi Prime: a quota, a false ledger, then the knife. Asleep once the House has fallen
  harkonnen: {
    npc: 'dune_npc_giedi_overseer', hand: 'overseer', preset: 'giedi_overseer', dim: 'dune:giedi_prime', folk: 'worker', guard: 'harkonnen/knight',
    places: ['giedi_factory', 'seat_harkonnen_giedi_prime_1', 'seat_harkonnen_giedi_prime_2', 'seat_harkonnen_giedi_prime_3'],
    spots: { giedi_factory: [31, 1, 35] },   // where the structure has no marker: a clear floor of the template, inside the gate
    officer: 'dune_npc_harkonnen_officer', foes: ['atreides', 'fremen'], eras: [1, 1], sleeps: true, rep: 'harkonnen', rumours: 4, champ: 'overseer_champ',
    prey: 'brigands',   // the only kills that count here: nobody is praised for killing the soldiers of the House
    look: { naib: 'dune:harkonnen/aristocrat', keeper: 'dune:harkonnen/mechanist' },
    needs: [['create:iron_sheet', 12], ['create:andesite_alloy', 16], ['create:cogwheel', 8], ['create:shaft', 16], ['create:large_cogwheel', 6], ['create:copper_sheet', 8], ['create:fluid_pipe', 8]],
    share: [['minecraft:iron_ingot', 8], ['create:andesite_alloy', 8]], prize: ['dune:solari', 40],
    seats: ['Korvash', 'Harn', 'Drevik', 'Ulmok', 'Skarn', 'Vostek', 'Brannik', 'Tolgar'],
    heads: ['Drasko', 'Morvan', 'Veska', 'Gorun', 'Tarkh', 'Ilvek'], heirs: ['Radek', 'Sorva', 'Kelm', 'Yurga'],
    own: ['naib_of', 'keeper', 'card', 'need', 'duty', 'rules', 'rules_champ', 'price', 'no.rest', 'claim_button', 'retake_button', 'greet.0', 'greet.1', 'greet.2', 'rumour.1', 'rumour.2', 'rumour.3', 'rumour.4',
      'won.yield', 'won.death', 'won.champ', 'witness', 'witness_champ']
  }
}
// kind of a place (its structure, or the word for a person placed by hand) -> House
const VIL_KINDS = {}
Object.keys(VIL_HOUSES).forEach(h => (VIL_HOUSES[h].places || []).concat([VIL_HOUSES[h].hand, VIL_HOUSES[h].town || VIL_HOUSES[h].hand]).forEach(kind => { VIL_KINDS[kind] = h }))
// 1 a village, 2 a town, 3 a capital: the seats of the chiefs (tools/colony_seats.py), the real towns and the villages of colonists. 0 for the older places
function vilSize(v) {
  const m = /^(?:seat|town|colony)_.+_([123])$/.exec(vilKind(v))
  return m ? Number(m[1]) : 0
}
// the two older kinds have markers for their people and a floor for the duel (dune_villages_people.js)
const vilSeat = v => vilSize(v) > 0 && vilKind(v).indexOf('colony_') != 0
// said the same way by every House but the Fremen, whose words name the sietch and its naib
const VIL_COMMON = ['button', 'sworn_to', 'need', 'thanks', 'defended', 'news', 'taken', 'share', 'share_first', 'not_chief', 'leave_button', 'leave_ask', 'left', 'side', 'no.held']
const vilHouse = v => VIL_KINDS[vilKind(v)] || 'fremen'
const vilLaw = v => VIL_HOUSES[vilHouse(v)]
// the language key of a word in this village, without 'vil.'
function vilWord(v, key) {
  const h = vilHouse(v)
  if (h == 'fremen') return key
  return VIL_HOUSES[h].own.indexOf(key) >= 0 ? h + '.' + key : VIL_COMMON.indexOf(key) >= 0 ? 'v.' + key : key
}
// a House that is gone from its world: its villages wait, and count for nobody
const vilAwake = (v, era) => !vilLaw(v).sleeps || (era >= vilLaw(v).eras[0] && era <= vilLaw(v).eras[1])

// ---------- the affair of a claimant ----------
// Kept with their standing: { s: step, o: who led when it was opened (vilHead), n: a number that decides the answer }.
// It is worth nothing once somebody else leads.
// Who leads now, a player since such a day or the heir of such a rank: the same player back in the chair is another chief
const vilHead = v => (v.chief ? v.chief + '@' + v.took : v.turn ? '#' + v.turn : '')
function vilCase(v, id) {
  const q = v.folk[id] ? v.folk[id].q : null
  return q && q.o == vilHead(v) ? q : null
}
function vilOpen(v, id, day) {
  const q = { s: 'open', o: vilHead(v), n: vilHash(v.k + id + day) }
  vilMan(v, id).q = q
  if (v.chief) v.tried = day
  return q
}
// a wrong answer: the points taken. The affair is closed, and days must pass
function vilWrong(v, id, day) {
  const m = vilMan(v, id)
  delete m.q
  m.t = day
  return vilLose(v, id)
}

// Giedi Prime: four shifts, what each made, sent and scrapped. One line does not add up, and its overseer sells the rest
function vilLedger(q) {
  const out = [], bad = q.n % 4
  for (let i = 0; i < 4; i++) {
    let made = 120 + (q.n * (i + 3)) % 83, lost = 5 + (q.n + i * 7) % 19
    out.push({ made: made, lost: lost, sent: made - lost - (i == bad ? 6 + q.n % 9 : 0) })
  }
  return out
}
// Caladan: fish vanish from the stores. Three people could do it, and two traits tell them apart
const VIL_SUSPECTS = [{ boat: true, night: true }, { boat: false, night: true }, { boat: false, night: false }]
const vilThief = q => q.n % VIL_SUSPECTS.length
const vilClue = (q, i) => (i == 0 ? (VIL_SUSPECTS[vilThief(q)].night ? 'night' : 'day') : (VIL_SUSPECTS[vilThief(q)].boat ? 'boat' : 'foot'))
// the next clue, from somebody who has not spoken yet. null: nothing more to learn from them
function vilHear(q, who) {
  const by = q.by || []
  if (q.s != 'open' || by.length >= 2 || by.indexOf(who) >= 0) return null
  q.by = by.concat([who])
  return vilClue(q, by.length)
}
