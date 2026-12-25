// The fourth era (docs/LIVING_STORY.md, 6.6): spice by quota, under the eyes of the Fish Speakers. Rules only,
// without a game call (game side: dune_quota.js, test: tools/test_era4.js).
// Every mission won for the first time in this era brings a count of the spice. The group answers it: pay, hide or refuse.
// Nothing here waits for time, and nothing is ever stopped by an answer.
// Outside the fourth era every effect below is neutral: there is nothing to undo when the era ends.
const QUOTA_ERA = 4
const QUOTA = { due: 32, stipend: 1.5, hide: 0.5, most: 10, watched: 4, hunted: 7, spend: 16, levy: [0, 0.1, 0.2] }
const QUOTA_WATCH = { pay: -2, hide: 1, refuse: 3 }

function quotaState(raw) {
  return Object.assign({ watch: 0, hoard: 0, counts: 0, ways: {} }, raw ? JSON.parse(raw) : {})
}
const quotaIn = era => era == QUOTA_ERA
const quotaMove = (q, n) => { q.watch = Math.max(0, Math.min(QUOTA.most, q.watch + n)) }
// 0 calm, 1 watched, 2 hunted
const quotaBand = q => q.watch >= QUOTA.hunted ? 2 : q.watch >= QUOTA.watched ? 1 : 0
// spice asked by one count: more for a group, like the goods of a mission
const quotaDue = n => Math.ceil(QUOTA.due * opsRow(n)[1])

// What the mission that starts now will meet: kept in the run, so an answer given meanwhile changes the next one
function quotaFlags(q, era) {
  if (!quotaIn(era)) return []
  const flags = Object.keys(q.ways).map(id => id + '.' + q.ways[id])
  if (quotaBand(q) > 0) flags.push('watched')
  if (quotaBand(q) > 1) flags.push('hunted')
  if (q.hoard >= QUOTA.spend) flags.push('reserve')
  return flags
}
// The turns that change this way for these flags
const quotaTurns = (id, way, flags) => ((OPS[id].turns || {})[way] || []).filter(t => flags.indexOf(t.when) >= 0)

// A mission won for the first time. Returns true when a count begins.
function quotaWon(q, era, id, way, flags) {
  if (!quotaIn(era) || OPS[id].era != QUOTA_ERA) return false
  q.ways[id] = way
  quotaMove(q, (OPS[id].watch || {})[way] || 0)
  if (quotaTurns(id, way, flags || []).some(t => t.when == 'reserve')) q.hoard = Math.max(0, q.hoard - QUOTA.spend)
  q.counts = 1
  return true
}
// A new cycle forgets the count and the watch. The spice in the reserve belongs to the players: it stays
const quotaKept = raw => { const q = quotaState(raw); return q.hoard ? JSON.stringify({ hoard: q.hoard }) : '' }
// What an answer takes and gives: { spice, solari, kept }, null when no count is open
function quotaAnswer(q, how, n) {
  if (!q.counts || QUOTA_WATCH[how] === undefined) return null
  const due = how == 'refuse' ? 0 : quotaDue(n), kept = how == 'hide' ? Math.floor(due * QUOTA.hide) : 0
  return { spice: due, kept: kept, solari: how == 'pay' ? Math.floor(due * QUOTA.stipend) : 0 }
}
function quotaSettle(q, how, n) {
  const out = quotaAnswer(q, how, n)
  if (!out) return null
  // hunted, hiding is found out: half of the reserve goes to the Emperor
  out.found = how == 'hide' && quotaBand(q) > 1 ? Math.floor((q.hoard + out.kept) / 2) : 0
  q.hoard += out.kept - out.found
  quotaMove(q, QUOTA_WATCH[how])
  q.counts = 0
  return out
}

// ---------- the effects, neutral in every other era ----------
// what the watch takes from a profit, whole solari
const quotaLevy = (q, era, profit) => quotaIn(era) ? Math.floor(Math.max(0, profit) * QUOTA.levy[quotaBand(q)]) : 0
// green land has eaten the desert: the spice stays one stage further away
const quotaGreen = era => quotaIn(era) ? 1 : 0
