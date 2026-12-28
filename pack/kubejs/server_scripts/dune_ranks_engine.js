// House ranks and offices: the rules, without the game (tools/test_ranks.js). In game: dune_ranks.js.
// A rank is earned by the standing of one's OWN House and by the enemy camps broken since the oath.
// The Bene Gesserit have no camps to break and keep their own path (dune_schools.js): no ladder here.
const RNK = {
  atreides:  [{ id: 'captain', rep: 10, deeds: 1 }, { id: 'assassins', rep: 25, deeds: 3 }, { id: 'warmaster', rep: 50, deeds: 8 }],
  harkonnen: [{ id: 'captain', rep: 10, deeds: 1 }, { id: 'assassins', rep: 25, deeds: 3 }, { id: 'warmaster', rep: 50, deeds: 8 }],
  corrino:   [{ id: 'levenbrech', rep: 10, deeds: 1 }, { id: 'bator', rep: 20, deeds: 3 }, { id: 'bashar', rep: 35, deeds: 6 }, { id: 'burseg', rep: 50, deeds: 12 }],
  fremen:    [{ id: 'warrior', rep: 10, deeds: 1 }, { id: 'fedaykin', rep: 25, deeds: 3, before: 'champion' }, { id: 'naib', rep: 50, deeds: 8 }],
  smugglers: [{ id: 'raider', rep: 10, deeds: 1 }, { id: 'henchman', rep: 25, deeds: 3 }, { id: 'captain_smuggler', rep: 50, deeds: 8 }]
}
// what each step opens, the lowest step first; a higher step keeps the lower offices
const RNK_OFFICES = ['guard', 'report', 'order']
const RNK_TRUST = 10        // standing below which the House no longer answers, whatever the rank
const RNK_MUAD_DIB = 2      // era from which there are Fedaykin (dune_eras.js)
const RNK_GUARD = { minutes: 5, men: [0, 2, 3, 4, 4] }
const RNK_AIM = 3, RNK_AIM_CAP = 99
const RNK_REACH = 3         // camps named by one report

const rnkState = raw => {
  let o = null
  try { o = JSON.parse(String(raw || '')) } catch (err) { o = null }
  if (!o || typeof o != 'object') o = {}
  return { h: String(o.h || ''), lv: Number(o.lv) || 0, deeds: Number(o.deeds) || 0, days: o.days || {} }
}
// a new House starts from nothing, but the day's offices stay spent: swearing again gives no second guard
function rnkOf(state, house) {
  if (state.h === house) return state
  return { h: house, lv: 0, deeds: 0, days: state.days }
}
// the step the standing and the deeds allow; a rank once given is not taken back
function rnkLevel(house, rep, deeds, held) {
  const l = RNK[house]
  if (!l) return 0
  let lv = 0
  while (lv < l.length && rep >= l[lv].rep && deeds >= l[lv].deeds) lv++
  return Math.max(lv, Math.min(Number(held) || 0, l.length))
}
function rnkTitle(house, lv, era) {
  const l = RNK[house]
  if (!l || lv < 1) return 'none'
  const step = l[Math.min(lv, l.length) - 1]
  return step.before && era < RNK_MUAD_DIB ? step.before : step.id
}
const rnkNext = (house, lv) => (RNK[house] && RNK[house][lv]) || null
// '' when the office may be used, else why not
function rnkRefuse(on, state, rep, office, day) {
  if (!on) return 'off'
  if (!RNK[state.h]) return 'house'
  const need = RNK_OFFICES.indexOf(office) + 1
  if (need < 1) return 'office'
  if (state.lv < need) return 'rank'
  if (rep < RNK_TRUST) return 'trust'
  if (state.days[office] === day) return 'day'
  return ''
}
const rnkSpend = (state, office, day) => { state.days[office] = day; return state }
const rnkMen = lv => RNK_GUARD.men[Math.max(0, Math.min(lv, RNK_GUARD.men.length - 1))]
const rnkRaise = aim => (aim >= RNK_AIM_CAP ? aim : Math.min(RNK_AIM_CAP, aim + RNK_AIM))
const RNK_WINDS = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']
// north is -z
const rnkWind = (dx, dz) => RNK_WINDS[(Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) + 8) % 8]
// camps: [{ f, x, z }]; only those of the enemy Houses, the nearest first
function rnkNearest(camps, x, z, enemies) {
  return camps.filter(c => enemies.indexOf(c.f) >= 0)
    .map(c => ({ f: c.f, x: c.x, z: c.z, dist: Math.round(Math.hypot(c.x - x, c.z - z) / 10) * 10, wind: rnkWind(c.x - x, c.z - z) }))
    .sort((a, b) => a.dist - b.dist).slice(0, RNK_REACH)
}
