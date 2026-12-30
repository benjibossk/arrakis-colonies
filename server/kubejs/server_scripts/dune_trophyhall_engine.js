// priority: 1
// The trophy hall: numbers and rules, without the game (dune_trophyhall.js). Tests: node tools/test_trophyhall.js
// One breath at a time for the whole team, chosen at home before leaving. It helps a journey, it never strikes harder.
//  reach  blocks around the keeper where a framed trophy counts   near  blocks where a companion receives the breath
//  last   ticks of play the breath lasts                          wait  ticks before the team may choose again
const THR = { reach: 12, high: 6, near: 16, last: 48000, wait: 24000, step: 100, sip: 4800, heat: 2, noise: 0.5, fall: 4 }
// what each trophy gives, see thrTurn, dune_storms.js and dune_survival.js
const THR_POWERS = {
  atreides: 'water',          // a little water comes back
  harkonnen: 'heat',          // the furnace no longer weighs
  fremen: 'step',             // steps the worm hears half as well
  bene_gesserit: 'poison',    // poison is turned
  smugglers: 'storm',         // the storm neither blinds nor slows
  corrino: 'fall'             // a long fall is held back
}
function thrBook() { return { halls: {}, out: {} } }
// halls: team -> { at, next }   out: player -> { k, left, t: team }
function thrSame(a, b) { return a[0] == b[0] && a[1] == b[1] && a[2] == b[2] && a[3] == b[3] }
function thrOwner(book, at) { return Object.keys(book.halls).filter(id => thrSame(book.halls[id].at, at))[0] || null }
// '' when the stand is the team's hall from now on. One hall per team: a new stand takes the place of the old one,
// the wait stays the same.
function thrSettle(book, id, at) {
  let who = thrOwner(book, at)
  if (who) return who == id ? '' : 'other'
  book.halls[id] = { at: at, next: book.halls[id] ? book.halls[id].next : 0 }
  return ''
}
function thrForget(book, at) {
  let id = thrOwner(book, at)
  if (id) book.halls[id].at = ['', 0, 0, 0]
  return id
}
// What someone built alone follows them into the party; the longer wait is kept
function thrMerge(book, own, id) {
  if (own == id || !book.halls[own]) return false
  let mine = book.halls[own], team = book.halls[id]
  if (!team) book.halls[id] = mine
  else {
    team.next = Math.max(team.next, mine.next)
    if (!team.at[0]) team.at = mine.at
  }
  delete book.halls[own]
  Object.keys(book.out).forEach(u => { if (book.out[u].t == own) book.out[u].t = id })
  return true
}
// The team takes the breath of one trophy. shown: trophies in the frames; who: uuids of those present.
// Gives { why } or { lost: uuids whose former breath ends }
function thrChoose(book, id, k, shown, who, now) {
  let hall = book.halls[id]
  if (!hall || !hall.at[0]) return { why: 'none' }
  if (!THR_POWERS[k] || shown.indexOf(k) < 0) return { why: 'missing' }
  if (now < hall.next) return { why: 'wait' }
  if (!who.length) return { why: 'none' }
  let lost = Object.keys(book.out).filter(u => book.out[u].t == id || who.indexOf(u) >= 0)
  lost.forEach(u => { delete book.out[u] })
  who.forEach(u => { book.out[u] = { k: k, left: THR.last, t: id } })
  hall.next = now + THR.wait
  return { why: '', lost: lost.filter(u => who.indexOf(u) < 0) }
}
// Time of play only: the absent keep what is left
function thrTurn(book, uuid) {
  let r = book.out[uuid]
  if (!r) return null
  r.left -= THR.step
  if (r.left <= 0) { delete book.out[uuid]; return { k: r.k, end: true } }
  return { k: r.k, end: false, sip: r.k == 'atreides' && r.left % THR.sip == 0 }
}
function thrMinutes(ticks) { return Math.max(1, Math.ceil(ticks / 1200)) }
