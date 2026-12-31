// priority: 1
// The great rally, pure rules: no game object here (tools/test_rally.js). A village that trusts a team takes one role,
// and each role costs something elsewhere: spice means fewer soldiers, a green desert feeds the harvest less.
// Nothing runs out while a team is away: what a village keeps for it waits, up to three days of work.
// The game is in dune_rally.js, the villages in dune_villages_engine.js.

const RLY = {
  trust: 40,                 // standing of the team that may ask, as for the banners
  change: 3,                 // days before a village changes its role again
  keep: 3,                   // days of work a village keeps for a team
  steps: [3, 6, 9],          // villages rallied: the steps of the rally
  gain: 0.1,                 // more goods at each step
  near: 1500, less: 0.25, floor: 0.25,   // each green village this close takes a quarter of the spice, never the last one
  green: 160                 // blocks around a green village where the desert is one stage greener
}
// goods: what a day of work leaves. men: soldiers more or less in its company. rest: war days less between two companies
const RLY_ROLES = {
  spice: { goods: [['dunemm:spice', 10]], men: -4, rest: 0 },
  war: { goods: [], men: 4, rest: 1 },
  green: { goods: [['dune:literjon', 2], ['dunemm:mesquite_sapling', 1]], men: -2, rest: 0 },
  fields: { goods: [['minecraft:bread', 12]], men: -2, rest: 0 }
}
// spice and green need the sand of Arrakis; the other worlds have fields
const rlyRoles = dim => (dim == 'dune:arrakis' ? ['spice', 'war', 'green'] : ['fields', 'war'])

function rlyRead(raw) {
  let st = null
  try { st = JSON.parse(String(raw || '')) } catch (err) { st = null }
  st = st && typeof st == 'object' ? st : {}
  return { open: st.open === true, v: st.v || {}, told: st.told || {} }
}
const rlyRole = (st, k) => (st.v[k] ? st.v[k].role : '')
// sum: id => standing of one player in this village
const rlyStanding = (ids, sum) => Math.min(100, ids.reduce((n, id) => n + sum(id), 0))
// w: { dim, chief, team, sum, day }. '' or the reason of the refusal
function rlyRefuse(st, k, role, w) {
  const e = st.v[k], mine = !!w.chief && w.team.indexOf(w.chief) >= 0
  if (rlyRoles(w.dim).indexOf(role) < 0) return 'place'
  if (w.chief && !mine) return 'chief'
  const have = rlyStanding(w.team, w.sum)
  if (!mine && have < RLY.trust) return 'trust'
  if (!e) return ''
  if (e.role == role) return 'same'
  // the voices of the village: those who chose last keep the choice while they are better liked
  if (!mine && !e.by.some(id => w.team.indexOf(id) >= 0) && rlyStanding(e.by, w.sum) >= have) return 'others'
  return w.day < e.day + RLY.change ? 'soon' : ''
}
const rlySoon = (st, k, day) => (st.v[k] ? Math.max(0, st.v[k].day + RLY.change - day) : 0)
function rlyChoose(st, k, role, w) {
  st.v[k] = { role: role, day: w.day, by: w.team.slice(), dim: w.dim, x: Math.round(w.x), z: Math.round(w.z), took: {} }
}
// trusted: keys of the villages where this team counts. Those without a role are not rallied
const rlyCount = (st, trusted) => trusted.filter(k => !!st.v[k]).length
const rlyStep = n => RLY.steps.filter(s => n >= s).length
// how much of the spice is left between green villages
function rlyDry(st, k) {
  const e = st.v[k]
  const green = Object.keys(st.v).filter(o => {
    let g = st.v[o]
    return o != k && g.role == 'green' && g.dim == e.dim && Math.sqrt((g.x - e.x) * (g.x - e.x) + (g.z - e.z) * (g.z - e.z)) <= RLY.near
  }).length
  return Math.max(RLY.floor, 1 - RLY.less * green)
}
// what waits for this team: [[item, count]]. A teammate who took it took it for all
function rlyOwed(st, k, team, day, step) {
  const e = st.v[k]
  if (!e) return []
  const last = team.reduce((n, id) => Math.max(n, e.took[id] || 0), e.day)
  const days = Math.min(RLY.keep, Math.max(0, day - last))
  const part = (1 + RLY.gain * step) * (e.role == 'spice' ? rlyDry(st, k) : 1)
  return days ? RLY_ROLES[e.role].goods.map(g => [g[0], Math.max(1, Math.round(g[1] * days * part))]) : []
}
function rlyTake(st, k, team, day, step) {
  const out = rlyOwed(st, k, team, day, step)
  if (out.length) team.forEach(id => { st.v[k].took[id] = day })
  return out
}
// the company of a village at the call of the banners. size 0: it sends nobody, whatever its role
const rlyMen = (st, k, size, step) => (size && st.v[k] ? Math.max(2, size + RLY_ROLES[st.v[k].role].men + step) : size)
const rlyRest = (st, k) => (st.v[k] ? RLY_ROLES[st.v[k].role].rest : 0)
// one stage greener around a green village
const rlyGreenAt = (st, x, z) => (Object.keys(st.v).some(k => {
  let g = st.v[k]
  return g.role == 'green' && Math.sqrt((g.x - x) * (g.x - x) + (g.z - z) * (g.z - z)) <= RLY.green
}) ? 1 : 0)
