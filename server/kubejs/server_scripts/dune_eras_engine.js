// The ages of the story: the rules, without a single game call (tested by tools/test_eras.js).
// docs/LIVING_STORY.md, section 6. The game side is in dune_eras.js. An era and a chapter are data:
// a later one is added to ERAS or CHAPTERS with its texts, no rule changes.

// Real hours a council waits for the absent when no majority of the active players settles it before
const ERA_VOTE_HOURS = { next: 24, cycle: 72 }
const ERA_HISTORY = 24, ERA_LINES = 5
// useful deeds counted by eraDeed; the content of docs/MORE_CONTENT.md counts under these names
const ERA_DEEDS = ['warden', 'last_act', 'enfeil_won', 'battle_arrakeen', 'battle_enfeil', 'tender', 'industry', 'inspection', 'case',
  'station', 'dig', 'giedi', 'raid', 'trial', 'blade', 'matter', 'company', 'goods',
  'desert_green', 'desert_kept', 'alia_falls', 'alia_saved',
  'emperor_falls', 'emperor_stands', 'reserve_sealed', 'reserve_shared',
  'matres_refused', 'matres_treaty', 'rakis_lost', 'rakis_saved',
  'orders_joined', 'orders_split', 'worms_home', 'worms_scattered', 'worm_carried', 'battle_junction']

// milestones: done when any of its [fact, need] is reached, counted since the era began.
// hinges: two options, the first is the choice of the books. deed: [fact, option] settles it without a vote.
// war: what an option moves in the war map when the next era opens. year: only the first era has one.
const ERAS = [
  {
    n: 1, id: 'dune', year: '10191',
    banner: 'orange_banner[banner_patterns=[{pattern:"minecraft:half_horizontal_bottom",color:"brown"},{pattern:"minecraft:circle",color:"yellow"}]',
    milestones: [
      { id: 'expedition', any: [['mission', 1], ['c1', 1]] },
      { id: 'boss', any: [['warden', 1], ['mission', 3]] },
      // never the war won on its own: somebody has to have fought it
      { id: 'final', any: [['battle_arrakeen', 1], ['last_act', 1], ['c2', 1]] }
    ],
    hinges: [
      { id: 'throne', options: ['muaddib', 'other'], deed: [['crown_muaddib', 'muaddib'], ['crown_other', 'other']], war: {} },
      { id: 'spice', options: ['threatened', 'spared'], war: { threatened: { aim: { fremen: 5 }, pool: { fremen: 4 } }, spared: { aim: { corrino: 5 }, pool: { corrino: 4 } } } }
    ]
  },
  {
    n: 2, id: 'messiah',
    banner: 'white_banner[banner_patterns=[{pattern:"minecraft:stripe_middle",color:"gray"},{pattern:"minecraft:circle",color:"blue"}]',
    milestones: [
      { id: 'expedition', any: [['enfeil_won', 1], ['warden', 1], ['mission', 1]] },
      { id: 'boss', any: [['warden', 2], ['last_act', 1], ['mission', 3]] },
      { id: 'final', any: [['battle_enfeil', 1], ['enfeil_won', 1], ['c4', 1]] }
    ],
    hinges: [
      { id: 'conspiracy', options: ['found', 'missed'], deed: [['conspiracy_found', 'found'], ['conspiracy_missed', 'missed']], war: {} },
      { id: 'ghola', options: ['trusted', 'refused'], deed: [['ghola_trusted', 'trusted'], ['ghola_refused', 'refused']], war: {} }
    ]
  },
  {
    n: 3, id: 'children',
    banner: 'green_banner[banner_patterns=[{pattern:"minecraft:half_horizontal_bottom",color:"yellow"},{pattern:"minecraft:circle",color:"blue"}]',
    milestones: [
      { id: 'expedition', any: [['warden', 1], ['mission', 1]] },
      { id: 'boss', any: [['warden', 2], ['last_act', 1], ['mission', 3]] },
      // two ends for the same chapter, and the great battle for those who would rather fight it there
      { id: 'final', any: [['c5fall', 1], ['c5saved', 1], ['battle_arrakeen', 1]] }
    ],
    hinges: [
      { id: 'alia', options: ['falls', 'saved'], deed: [['alia_falls', 'falls'], ['alia_saved', 'saved']],
        war: { falls: { aim: { fremen: 5 }, pool: { fremen: 4 } }, saved: { aim: { atreides: 5 }, pool: { atreides: 4 } } } },
      // what it changes in the world: greenThirst and greenBlow (dune_green.js)
      { id: 'desert', options: ['green', 'kept'], deed: [['desert_green', 'green'], ['desert_kept', 'kept']], war: {} }
    ]
  },
  // its own economy: dune_quota_engine.js
  {
    n: 4, id: 'emperor',
    banner: 'blue_banner[banner_patterns=[{pattern:"minecraft:curly_border",color:"black"},{pattern:"minecraft:circle",color:"orange"}]',
    milestones: [
      { id: 'expedition', any: [['warden', 1], ['mission', 1]] },
      { id: 'boss', any: [['warden', 2], ['last_act', 1], ['mission', 3]] },
      { id: 'final', any: [['c6falls', 1], ['c6stands', 1], ['battle_arrakeen', 1]] }
    ],
    hinges: [
      { id: 'emperor', options: ['falls', 'stands'], deed: [['emperor_falls', 'falls'], ['emperor_stands', 'stands']],
        war: { falls: { aim: { fremen: 5 }, pool: { fremen: 4 } }, stands: { aim: { atreides: 5 }, pool: { atreides: 4 } } } },
      // the book leaves it hidden for fifteen centuries
      { id: 'reserve', options: ['sealed', 'shared'], deed: [['reserve_sealed', 'sealed'], ['reserve_shared', 'shared']],
        war: { sealed: { aim: { atreides: 3 }, pool: {} }, shared: { aim: { fremen: 3 }, pool: {} } } }
    ]
  },
  // its own works: dune_exodus_engine.js
  {
    n: 5, id: 'heretics',
    banner: 'orange_banner[banner_patterns=[{pattern:"minecraft:triangles_bottom",color:"yellow"},{pattern:"minecraft:rhombus",color:"black"}]',
    milestones: [
      { id: 'expedition', any: [['warden', 1], ['mission', 1]] },
      { id: 'boss', any: [['warden', 2], ['last_act', 1], ['mission', 3]] },
      { id: 'final', any: [['c7lost', 1], ['c7saved', 1], ['battle_arrakeen', 1]] }
    ],
    hinges: [
      { id: 'matres', options: ['refused', 'treaty'], deed: [['matres_refused', 'refused'], ['matres_treaty', 'treaty']],
        war: { refused: { aim: { atreides: 3 }, pool: {} }, treaty: { aim: { harkonnen: 3 }, pool: {} } } },
      // the book loses it. Only the map of the war and the words change: the world of the players stays as it is
      { id: 'rakis', options: ['lost', 'saved'], deed: [['rakis_lost', 'lost'], ['rakis_saved', 'saved']],
        war: { lost: { aim: { harkonnen: 5 }, pool: { harkonnen: 4 } }, saved: { aim: { fremen: 5 }, pool: { fremen: 4 } } } }
    ]
  },
  {
    n: 6, id: 'chapterhouse',
    banner: 'black_banner[banner_patterns=[{pattern:"minecraft:gradient_up",color:"orange"},{pattern:"minecraft:rhombus",color:"white"}]',
    milestones: [
      { id: 'expedition', any: [['warden', 1], ['mission', 1]] },
      { id: 'boss', any: [['warden', 2], ['worm_carried', 2], ['mission', 3]] },
      { id: 'final', any: [['c8joined', 1], ['c8war', 1], ['battle_junction', 1]] }
    ],
    hinges: [
      { id: 'orders', options: ['joined', 'war'], deed: [['orders_joined', 'joined'], ['orders_split', 'war']],
        war: { joined: { aim: { atreides: 3 }, pool: {} }, war: { aim: { harkonnen: 3 }, pool: {} } } },
      { id: 'worms', options: ['home', 'scattered'], deed: [['worms_home', 'home'], ['worms_scattered', 'scattered']],
        war: { home: { aim: { fremen: 3 }, pool: {} }, scattered: { aim: { atreides: 2 }, pool: {} } } }
    ]
  }
]
// The last words of the six eras, in the order of the story: one line for each great choice that the group really met
const ERA_LAST = [['desert', 3], ['reserve', 4], ['rakis', 5], ['orders', 6], ['worms', 6]]
function eraEpilogue(past) {
  const cycle = past.length ? past[past.length - 1].cycle : 0
  const lines = ERA_LAST.map(w => {
    const page = past.filter(p => p.cycle == cycle && p.era == w[1] && p.hinges && p.hinges[w[0]]).pop()
    return page ? 'e6_end.' + w[0] + '.' + page.hinges[w[0]] : ''
  }).filter(k => k)
  return ['e6_end.open'].concat(lines, 'e6_end.close')
}

// The chapters of the books (docs/BOOKS_COVERAGE.md, 9): filled by dune_story_<id>.js
// { id, era, parts: [operation, in order], voices: { operation: { step: speaker } } }
// after: the chapter that comes first. free: its operations are offered in any order.
// need: [hinge, answer] offers it for that answer only: another chapter then takes the other answer.
const CHAPTERS = []

// One per era, chosen by the group, kept through the eras and the cycles. off: the system it helps does not exist yet.
const LEGACIES = {
  squad: {},
  caravan: {},
  fragment: {}, // one more plan fragment in each place searched (dune_plans.js)
  veterans: {}
}

// ---------- the saved state ----------
function erasNew() {
  return { era: 1, cycle: 1, completed: 0, base: {}, tally: {}, past: [], pages: 0, legacy: [], vote: null }
}
// an older or missing save is completed, never refused
function erasState(raw) {
  const st = Object.assign(erasNew(), raw ? JSON.parse(raw) : {})
  st.pages = Math.max(st.pages, st.past.length)
  return st
}
// pages: ages closed since the start, `past` only keeps the last ones. seen: banners a player already has.
const eraOwed = (st, seen) => seen >= st.pages ? [] : st.past.slice(-Math.min(st.past.length, st.pages - seen))
// Lines of the leaders worth a page: what happened, not a plan that is only true on its day
const eraKeep = lines => lines.filter(n => String(n[1]).indexOf('plan.') != 0 && n[1] != 'begins.factory').slice(-ERA_LINES)
const eraOf = st => ERAS.filter(e => e.n == st.era)[0] || ERAS[ERAS.length - 1]
const eraNext = st => ERAS.filter(e => e.n == st.era + 1)[0] || null
const eraHas = (st, legacy) => st.legacy.indexOf(legacy) >= 0

// ---------- chapters ----------
const chapterOf = op => CHAPTERS.filter(c => c.parts.indexOf(op) >= 0)[0] || null
const chapterDone = (c, done) => c.parts.filter(op => !done[op]).length == 0
// may this operation be offered: its era has come and the parts before it are done
function eraGate(st, op, done) {
  const c = chapterOf(op)
  if (!c) return true
  if (st.era < c.era) return false
  if (c.after && CHAPTERS.some(x => x.id == c.after && !chapterDone(x, done))) return false
  if (c.need && eraTook(st, c.need[0], c.era) != c.need[1]) return false
  if (c.free) return true
  return c.parts.slice(0, c.parts.indexOf(op)).filter(x => !done[x]).length == 0
}
// facts the chapters and the operations give by themselves
function eraFacts(done, tally) {
  const facts = Object.assign({}, tally)
  facts.mission = Object.keys(done).length
  CHAPTERS.forEach(c => { facts[c.id] = chapterDone(c, done) ? 1 : 0 })
  return facts
}

// ---------- the milestones ----------
const eraSince = (st, facts, key) => Math.max(0, (facts[key] || 0) - (st.base[key] || 0))
function eraProgress(st, facts) {
  return eraOf(st).milestones.map(m => {
    let ways = m.any.map(w => [w[0], Math.min(w[1], eraSince(st, facts, w[0])), w[1]])
    return { id: m.id, ways: ways, done: ways.filter(w => w[1] >= w[2]).length > 0 }
  })
}
const eraReady = (st, facts) => eraProgress(st, facts).filter(m => !m.done).length == 0
// What counts from here on starts now
function eraBegin(st, facts) { st.base = Object.assign({}, facts) }

// ---------- the council ----------
const eraDeedOf = (st, hinge, facts) => (hinge.deed || []).filter(d => eraSince(st, facts, d[0]) > 0)[0] || null
const eraLegacies = st => Object.keys(LEGACIES).filter(k => !LEGACIES[k].off && !eraHas(st, k))
// what the group chose the last time it came to this hinge
function eraLast(st, hinge) {
  const pages = st.past.filter(p => !!p.hinges[hinge])
  return pages.length ? pages[pages.length - 1].hinges[hinge] : ''
}
// The answer to a hinge of this era: by a deed while the era runs (never the one of the cycle before), then as its page keeps it
function eraTook(st, hinge, era) {
  if (st.era != era) return eraLast(st, hinge)
  const h = ERAS.filter(e => e.n == era)[0].hinges.filter(x => x.id == hinge)[0], deed = eraDeedOf(st, h, st.tally)
  return deed ? deed[1] : ''
}
// The answer in force in the world: today's deed, else the last page that has one
function eraChoice(st, hinge) {
  const era = ERAS.filter(e => e.hinges.some(h => h.id == hinge))[0]
  return eraTook(st, hinge, era.n) || eraLast(st, hinge)
}
// "no" stays in the era. A new cycle opens once the second era has been lived.
function eraGoOptions(st) {
  const options = []
  if (eraNext(st)) options.push('yes')
  options.push('no')
  if (st.completed >= 2 || st.era >= 2) options.push('cycle')
  return options
}
function eraQuestions(st, facts) {
  const list = eraOf(st).hinges.filter(h => !eraDeedOf(st, h, facts)).map(h => ({ id: h.id, options: h.options }))
  if (eraLegacies(st).length) list.push({ id: 'legacy', options: eraLegacies(st) })
  list.push({ id: 'go', options: eraGoOptions(st) })
  return list
}
function eraOpen(st, facts, now) {
  if (st.vote || !eraReady(st, facts)) return false
  st.vote = { questions: eraQuestions(st, facts), votes: {}, at: now }
  return true
}
// Anybody may answer while the council is open, a newcomer too
function eraVote(st, who, question, choice) {
  if (!st.vote) return false
  const q = st.vote.questions.filter(x => x.id == question)[0]
  if (!q || q.options.indexOf(choice) < 0) return false
  if (!st.vote.votes[who]) st.vote.votes[who] = {}
  st.vote.votes[who][question] = choice
  return true
}
const eraAnswered = (vote, who) => !!vote.votes[who] && vote.questions.filter(q => !vote.votes[who][q.id]).length == 0
function eraCount(vote, question) {
  const count = {}
  Object.keys(vote.votes).forEach(who => {
    let choice = vote.votes[who][question]
    if (choice) count[choice] = (count[choice] || 0) + 1
  })
  return count
}
// What more than half of the votes cast ask for; without it the group does not move
function eraGoes(vote) {
  const count = eraCount(vote, 'go'), cast = Object.keys(count).reduce((sum, o) => sum + count[o], 0)
  return Object.keys(count).filter(o => count[o] * 2 > cast)[0] || 'no'
}
// Milliseconds the council may wait for the absent: longer when a new cycle is at stake
function eraLimit(vote) {
  const go = vote.questions.filter(q => q.id == 'go')[0]
  const cycle = go.options.indexOf('yes') < 0 || (eraCount(vote, 'go').cycle > 0 && eraGoes(vote) != 'yes')
  return (cycle ? ERA_VOTE_HOURS.cycle : ERA_VOTE_HOURS.next) * 3600000
}
const eraLeft = (vote, now) => Math.max(0, vote.at + eraLimit(vote) - now)
// active: those seen in the last seven real days. More than half of them for the same choice settle at once
// (alone on a server: one of one), as soon as they have answered everything. Otherwise the time decides.
function eraDue(st, active, now) {
  const vote = st.vote
  if (!vote) return false
  if (eraLeft(vote, now) == 0) return true
  const voters = Object.keys(vote.votes), all = voters.concat(active.filter(who => voters.indexOf(who) < 0))
  return ['yes', 'no', 'cycle'].some(o =>
    voters.filter(who => vote.votes[who].go == o && eraAnswered(vote, who)).length * 2 > all.length)
}
// Most votes; on a tie, the first of `order`
function eraWinner(count, order) {
  let best = order[0]
  order.forEach(o => { if ((count[o] || 0) > (count[best] || 0)) best = o })
  return best
}

// Closes the council. Returns 'none' (no council), 'lapsed' (nobody voted), 'stay', 'next' or 'cycle'.
// more: what the page of the chronicle keeps of the game (day, ruler, names, lines)
function eraClose(st, facts, more) {
  const vote = st.vote
  if (!vote) return 'none'
  st.vote = null
  if (!Object.keys(vote.votes).length) return 'lapsed'
  const asked = {}
  vote.questions.forEach(q => { asked[q.id] = q })
  const go = eraGoes(vote)
  if (go == 'no') return 'stay'
  const hinges = {}
  eraOf(st).hinges.forEach(h => {
    let deed = eraDeedOf(st, h, facts)
    hinges[h.id] = deed ? deed[1] : eraWinner(eraCount(vote, h.id), h.options)
  })
  let legacy = ''
  if (asked.legacy) {
    legacy = eraWinner(eraCount(vote, 'legacy'), asked.legacy.options)
    if (!eraHas(st, legacy)) st.legacy.push(legacy)
  }
  st.past.push(Object.assign({ cycle: st.cycle, era: st.era, hinges: hinges, legacy: legacy }, more || {}))
  st.pages++
  if (st.past.length > ERA_HISTORY) st.past.shift()
  st.completed = Math.max(st.completed, st.era)
  if (go == 'cycle') {
    st.cycle++
    st.era = 1
    return 'cycle'
  }
  st.era++
  return 'next'
}
// What the chosen hinges of a page move in the war: [['aim'|'pool', House, points]]
function eraWar(page) {
  const out = [], era = ERAS.filter(e => e.n == page.era)[0]
  if (!era) return out
  era.hinges.forEach(h => {
    let move = h.war[page.hinges[h.id]]
    if (!move) return
    Object.keys(move).forEach(kind => Object.keys(move[kind]).forEach(house => out.push([kind, house, move[kind][house]])))
  })
  return out
}

// ---------- a new cycle, for those who were away too ----------
// cycles lived by the server since this player was last seen (0 for a newcomer of the first)
const eraMissed = (st, seen) => Math.max(0, st.cycle - Math.max(1, seen))
// reputation goes halfway back to zero, once per cycle missed
function eraHalfway(r, times) {
  let v = r
  for (let i = 0; i < times; i++) v = v > 0 ? Math.floor(v / 2) : -Math.floor(-v / 2)
  return v
}
