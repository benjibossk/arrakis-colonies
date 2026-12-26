// The lists of a team that keeps a record (tenders, proving trials): who has left the FTB party leaves the record too.
// What a leaver had done goes with them, so nothing is earned twice.

// Those of a record who are still in its FTB team. When nobody is, the record goes with the greater part of them
function cmsStay(team) {
  let now = team.m.map(id => planParty(id)), count = {}   // dune_plans.js
  now.forEach(f => { if (f) count[f] = (count[f] || 0) + 1 })
  if (!Object.keys(count).length) return team.m
  if (!team.f || !count[team.f]) team.f = now.filter(f => !!f).reduce((best, f) => count[f] > count[best] ? f : best)
  return team.m.filter((id, i) => !now[i] || now[i] == team.f)
}
function rosterJoin(a, b) {
  let out = Object.assign({}, a || {})
  Object.keys(b || {}).forEach(k => {
    out[k] = Array.isArray(b[k]) ? (out[k] || []).concat(b[k].filter(x => (out[k] || []).indexOf(x) < 0)) : b[k]
  })
  return out
}
// st = { teams: [{ m, done }], got, used }
function rosterPrune(st) {
  st.teams.forEach(x => {
    let stay = cmsStay(x)
    if (stay.length == x.m.length) return
    let left = x.m.filter(id => stay.indexOf(id) < 0)
    st.got = st.got || {}
    left.forEach(id => { st.got[id] = rosterJoin(st.got[id], x.done) })
    // a craft already proved stays the craft of the team, not of the one who left
    if (st.used) st.used.forEach(u => { if (left.indexOf(u[1]) >= 0) u[1] = stay[0] })
    x.m = stay
  })
}
// What a new record starts with: what its first member had done elsewhere
const rosterDone = (st, id) => rosterJoin({}, (st.got || {})[id])
