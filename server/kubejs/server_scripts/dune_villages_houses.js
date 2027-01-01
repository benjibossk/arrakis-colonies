// priority: 1
// Living villages: what changes from one House to another, without the game (tools/test_villages.js).
// The sietches keep their numbers in VIL (dune_villages_engine.js); a House listed here replaces what it names.
// People and places which are not in the books are ours: docs/LIVING_VILLAGES.md marks them [INV].
const VIL_HOUSES = {
  fremen: { npc: 'dune_npc_fremen_naib', hand: 'naib', preset: 'fremen_naib', dim: 'dune:arrakis', places: [], town: 'town_fremen_arrakis_2', eras: [1, 3], rep: 'fremen' },
  // the steward of a fishing hamlet: an affair to settle, then the word of the Duke. No fight
  atreides: {
    npc: 'dune_npc_caladan_steward', hand: 'steward', preset: 'caladan_steward', dim: 'dune:caladan', anchor: 'caladan', folk: 'fisher', guard: 'atreides/knight',
    town: 'town_atreides_caladan_2',   // dune_villages_town.js
    places: ['caladan_hamlet', 'seat_atreides_caladan_1', 'seat_atreides_caladan_2', 'seat_atreides_caladan_3', 'colony_atreides_1', 'colony_atreides_2', 'colony_atreides_3'],
    officer: 'dune_npc_atreides_officer', foes: ['harkonnen', 'corrino'], eras: [1, 3], rep: 'atreides', rumours: 4,
    look: { naib: 'dune:atreides/aristocrat', keeper: 'dune:atreides/aristocrat' },
    needs: [['minecraft:barrel', 4], ['create:shaft', 12], ['minecraft:string', 16], ['create:andesite_alloy', 12], ['minecraft:lantern', 4], ['create:fluid_pipe', 6], ['create:cogwheel', 6]],
    share: [['minecraft:cooked_cod', 8], ['minecraft:oak_log', 16]], prize: ['dune:solari', 40],
    seats: ['Orsa', 'Tevin', 'Marrec', 'Calder', 'Ysolt', 'Brannoc', 'Penhal', 'Dunmor',
      'Carrow', 'Wenlock', 'Aldmere', 'Kerris', 'Tolvan', 'Rosmer', 'Pellin', 'Harrec', 'Morvane', 'Sennet', 'Cadwyn', 'Istrel', 'Lorne', 'Gwennor', 'Trevane', 'Ashlin'],
    heads: ['Aldren', 'Corvane', 'Maelis', 'Tobren', 'Ysane', 'Perrow', 'Lorcan', 'Edrin'], heirs: ['Senna', 'Halvor', 'Brisen', 'Odran'],
    own: ['naib_of', 'card', 'duty', 'rules', 'price', 'no.rest', 'claim_button', 'greet.0', 'greet.1', 'greet.2', 'rumour.1', 'rumour.2', 'rumour.3', 'rumour.4', 'won.trust', 'won.retrust']
  },
  // the overseer of a works on Giedi Prime: a quota, a false ledger, then the knife. Asleep once the House has fallen
  harkonnen: {
    npc: 'dune_npc_giedi_overseer', hand: 'overseer', preset: 'giedi_overseer', dim: 'dune:giedi_prime', folk: 'worker', guard: 'harkonnen/knight',
    town: 'town_harkonnen_giedi_2',   // dune_villages_town.js
    places: ['giedi_factory', 'seat_harkonnen_giedi_prime_1', 'seat_harkonnen_giedi_prime_2', 'seat_harkonnen_giedi_prime_3', 'colony_harkonnen_1', 'colony_harkonnen_2', 'colony_harkonnen_3'],
    spots: { giedi_factory: [31, 1, 35] },   // where the structure has no marker: a clear floor of the template, inside the gate
    officer: 'dune_npc_harkonnen_officer', foes: ['atreides', 'fremen'], eras: [1, 1], sleeps: true, rep: 'harkonnen', rumours: 4, champ: 'overseer_champ',
    prey: 'brigands',   // the only kills that count here: nobody is praised for killing the soldiers of the House
    look: { naib: 'dune:harkonnen/aristocrat', keeper: 'dune:harkonnen/mechanist' },
    needs: [['create:iron_sheet', 12], ['create:andesite_alloy', 16], ['create:cogwheel', 8], ['create:shaft', 16], ['create:large_cogwheel', 6], ['create:copper_sheet', 8], ['create:fluid_pipe', 8]],
    share: [['minecraft:iron_ingot', 8], ['create:andesite_alloy', 8]], prize: ['dune:solari', 40],
    seats: ['Korvash', 'Harn', 'Drevik', 'Ulmok', 'Skarn', 'Vostek', 'Brannik', 'Tolgar',
      'Grusk', 'Morgrad', 'Varkun', 'Szorn', 'Krevik', 'Dolgar', 'Rusk', 'Hadrak', 'Zegrim', 'Barkov', 'Stolgun', 'Nargis', 'Uldrek', 'Kragen', 'Vulgrad', 'Torvask'],
    heads: ['Drasko', 'Morvan', 'Veska', 'Gorun', 'Tarkh', 'Ilvek'], heirs: ['Radek', 'Sorva', 'Kelm', 'Yurga'],
    own: ['naib_of', 'keeper', 'card', 'need', 'duty', 'rules', 'rules_champ', 'price', 'no.rest', 'claim_button', 'retake_button', 'greet.0', 'greet.1', 'greet.2', 'rumour.1', 'rumour.2', 'rumour.3', 'rumour.4',
      'won.yield', 'won.death', 'won.champ', 'witness', 'witness_champ']
  },
  // the bailiff of an Imperial village: a good name at the court, then the trial of the patent against a Sardaukar.
  // Asleep once the Emperor has lost Kaitain: the villages of Salusa Secundus are still his
  corrino: {
    npc: 'dune_npc_corrino_bailiff', hand: 'bailiff', preset: 'corrino_bailiff', dim: 'dune:kaitain',
    town: 'town_corrino_kaitain_2',   // dune_villages_town.js
    places: ['colony_corrino_1', 'colony_corrino_2', 'colony_corrino_3'],
    foes: ['atreides', 'fremen', 'smugglers'], eras: [1, 1], sleeps: true, rep: 'corrino', champ: 'patent_trial', prey: 'brigands', rumours: 3,
    look: { naib: 'dune:corrino/aristocrat', keeper: 'dune:corrino/noble' },
    needs: [['minecraft:gold_ingot', 6], ['minecraft:candle', 8], ['create:brass_sheet', 8], ['minecraft:white_wool', 12], ['minecraft:glass_pane', 16], ['create:shaft', 12]],
    share: [['minecraft:gold_ingot', 4], ['minecraft:bread', 8]], prize: ['dune:solari', 40],
    seats: ['Corrath', 'Velisar', 'Ausonne', 'Merrant', 'Solenne', 'Tarquel', 'Isaure', 'Valmery', 'Ostrane', 'Cassarel', 'Junoy', 'Auriac', 'Perceval', 'Lisandre', 'Montvar', 'Selune', 'Ardenay', 'Vaucerre', 'Orsenne', 'Talmire', 'Belisar', 'Hautrive', 'Clarenne', 'Amberieu'],
    heads: ['Aurelan', 'Cassine', 'Theobar', 'Livane', 'Marsel', 'Octave', 'Seraine', 'Valdor'], heirs: ['Ismene', 'Corvin', 'Delphe', 'Ansgar'],
    own: ['naib_of', 'keeper', 'card', 'duty', 'rules', 'rules_champ', 'claim_button', 'retake_button', 'greet.0', 'greet.1', 'greet.2', 'rumour.1', 'rumour.2', 'rumour.3', 'won.yield', 'won.champ', 'witness', 'witness_champ']
  },
  salusa: {
    npc: 'dune_npc_salusa_warden', hand: 'warden', preset: 'salusa_warden', dim: 'dune:salusa_secundus',
    places: ['colony_salusa_1', 'colony_salusa_2', 'colony_salusa_3'],
    town: 'town_corrino_salusa_2',   // dune_villages_town.js
    foes: ['atreides', 'fremen', 'smugglers'], eras: [1, 3], words: 'corrino', rep: 'corrino', champ: 'patent_trial', prey: 'brigands', rumours: 3,
    look: { naib: 'dune:corrino/knight', keeper: 'dune:corrino/noble' },
    needs: [['minecraft:iron_ingot', 12], ['create:andesite_alloy', 12], ['minecraft:leather', 8], ['minecraft:arrow', 32], ['create:iron_sheet', 10], ['minecraft:bread', 16]],
    share: [['minecraft:iron_ingot', 8], ['minecraft:bread', 8]], prize: ['dune:solari', 40],
    seats: ['Karsk', 'Vorrun', 'Ashgar', 'Drumm', 'Stahl', 'Morghast', 'Ruskar', 'Teshk', 'Grimmar', 'Oskarn', 'Velgrad', 'Harrud', 'Brakka', 'Cindrel', 'Tormach', 'Urgath', 'Skarrow', 'Varn', 'Kholm', 'Drezna', 'Ferrak', 'Gantz', 'Holmgar', 'Zherin'],
    heads: ['Hargan', 'Brenna', 'Uskar', 'Velda', 'Dromund', 'Katrin'], heirs: ['Rurik', 'Sigra', 'Osten', 'Marga'],
    own: ['naib_of', 'keeper', 'card', 'duty', 'rules', 'rules_champ', 'claim_button', 'retake_button', 'greet.0', 'greet.1', 'greet.2', 'rumour.1', 'rumour.2', 'rumour.3', 'won.yield', 'won.champ', 'witness', 'witness_champ']
  },
  // a cave of free traders on Arrakis: it is not won, it is bought. The shares change hands, and their captain stays
  smugglers: {
    npc: 'dune_npc_smuggler_captain', hand: 'captain', preset: 'smuggler_captain', dim: 'dune:arrakis',
    places: ['colony_smugglers_1', 'colony_smugglers_2', 'colony_smugglers_3'],
    town: 'town_smugglers_arrakis_2',   // dune_villages_town.js
    foes: ['harkonnen', 'corrino'], eras: [1, 3], rep: 'smugglers', shares: [200, 350], rumours: 3,
    look: { naib: 'dune:contrebande/knight', keeper: 'dune:contrebande/knight' },
    needs: [['create:fluid_pipe', 8], ['create:cogwheel', 10], ['minecraft:barrel', 4], ['minecraft:leather', 8], ['create:iron_sheet', 10], ['minecraft:string', 16]],
    share: [['dunemm:spice', 6], ['dune:literjon', 1]], prize: ['dunemm:spice', 16],
    seats: ['Karrab', 'Dusk', 'Sahrel', 'Marrow', 'Tamrin', 'Lowgate', 'Vesh', 'Quarrel', 'Ombra', 'Latchkey', 'Rahim', 'Undertow', 'Kessab', 'Threewells', 'Moonscar', 'Zubair', 'Hollin', 'Nightfall', 'Yarrim', 'Sallow', 'Breaker', 'Qadesh', 'Farrow', 'Ember'],
    heads: ['Dessa', 'Marek', 'Tovek', 'Yamila', 'Corso', 'Rennic', 'Jalil', 'Vanda'], heirs: ['Nadir', 'Shiel', 'Bastan', 'Orla'],
    own: ['naib_of', 'card', 'duty', 'rules', 'price', 'claim_button', 'greet.0', 'greet.1', 'greet.2', 'rumour.1', 'rumour.2', 'rumour.3', 'won.trust', 'won.retrust']
  },
  // a village round a chapter house of the Sisterhood: nobody takes it, in any era. It teaches those who help
  bene_gesserit: {
    npc: 'dune_npc_wallach_proctor', hand: 'proctor', preset: 'wallach_proctor', dim: 'dune:wallach_ix',
    places: ['colony_bene_gesserit_1', 'colony_bene_gesserit_2', 'colony_bene_gesserit_3'],
    town: 'town_bene_gesserit_wallach_2',   // dune_villages_town.js
    foes: [], eras: [0, 0], never: true, rep: 'bene_gesserit', gift: ['minecraft:experience_bottle', 4], prey: 'brigands', rumours: 3,
    look: { naib: 'dune:benegesserit/noble', keeper: 'dune:benegesserit/noble' },
    needs: [['minecraft:paper', 16], ['minecraft:book', 4], ['minecraft:candle', 8], ['minecraft:white_wool', 12], ['minecraft:glass_bottle', 8], ['create:shaft', 12]],
    seats: ['Ansel', 'Wyrdale', 'Thessaly', 'Corvenna', 'Maristell', 'Hallow', 'Ysmere', 'Quillan', 'Ravenmoor', 'Lethe', 'Sorrel', 'Ashdown', 'Merewyn', 'Calloway', 'Vesper', 'Tarnholt', 'Elspeth', 'Dunmere', 'Orlaith', 'Fenwick', 'Isolde', 'Wintermark', 'Selwyn', 'Harrowgate'],
    heads: ['Amarie', 'Theodra', 'Celisse', 'Morwen', 'Ilsabet', 'Rhosyn'], heirs: ['Verity', 'Nerys', 'Oriel', 'Damaris'],
    own: ['naib_of', 'card', 'never', 'gift', 'greet.0', 'greet.1', 'rumour.1', 'rumour.2', 'rumour.3']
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
  return VIL_HOUSES[h].own.indexOf(key) >= 0 ? (VIL_HOUSES[h].words || h) + '.' + key : VIL_COMMON.indexOf(key) >= 0 ? 'v.' + key : key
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
