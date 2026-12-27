// Rare plans in three fragments (docs/LIVING_STORY.md, section 7): the pure rules, nothing of Minecraft here.
// The game around them is dune_plans.js, the checks tools/test_plans.js.
// A fragment is written in the archive of the team, never held in hand: nothing to lose, nothing to duplicate, nothing to sell.
// Two paths to each: searching a place, or the leader of a House. The champions (dune_champions.js) are a third one.
const PLAN_NEED = 3
const PLAN_PRICE = { rep: 25, solari: 120, days: 3 }   // one fragment from a leader; days: between two purchases of a team
const PLAN_COPY = 4                                      // sheets of paper for one more copy of a finished plan
// at: kinds of places where its fragments lie; sells: the House that has it; opens: only things no quest asks for
const PLANS = {
  accumulator: { at: ['station', 'harvester'], sells: 'atreides' },
  interface: { at: ['station', 'flyer'], sells: 'fremen' },
  quickfiring: { at: ['fort', 'giedi'], sells: 'harkonnen' },
  loader: { at: ['fort', 'giedi'], sells: 'corrino' },
  fuze: { at: ['fort', 'salusa', 'enfeil'], sells: 'smugglers' },
  manta: { at: ['flyer', 'caladan'], sells: 'atreides' },
  worm_tractor: { at: ['harvester', 'ruins'], sells: 'smugglers' },
  troop_transport: { at: ['salusa', 'enfeil', 'flyer'], sells: 'corrino' }
}
// kinds of places -> tags of data/dune/tags/worldgen/structure; the wrecks of the deep desert come from dune_storms.js
const PLAN_PLACES = { station: 'ecological_station', fort: 'harkonnen_fort', harvester: 'harvester_wreck', ruins: 'fremen_ruins',
  giedi: 'giedi_places', caladan: 'caladan_places', salusa: 'salusa_places', enfeil: 'enfeil_battlefield' }

const plansNew = () => ({ of: {} })   // uuid -> { f: { plan: fragments }, s: [places searched], d: day of the last search, b: of the last purchase }
function plansRepair(st) {
  const out = plansNew(), of = st && typeof st.of == 'object' && st.of ? st.of : {}
  Object.keys(of).forEach(id => {
    let o = of[id] || {}, f = {}
    Object.keys(PLANS).forEach(k => { let n = Math.floor(Number(o.f && o.f[k]) || 0); if (n > 0) f[k] = Math.min(PLAN_NEED, n) })
    out.of[id] = { f: f, s: Array.isArray(o.s) ? o.s.map(String) : [], d: Number(o.d) || 0, b: Number(o.b) || 0 }
  })
  return out
}
// What a team knows is what its best member knows: joining a team shares it, leaving one loses nothing
const planCount = (st, team, plan) => team.reduce((n, id) => Math.max(n, st.of[id] && st.of[id].f[plan] || 0), 0)
const planOpen = (st, team, plan) => planCount(st, team, plan) >= PLAN_NEED
const planMissing = (st, team) => Object.keys(PLANS).filter(k => !planOpen(st, team, k))
const planLast = (st, team, what) => team.reduce((n, id) => Math.max(n, st.of[id] ? st.of[id][what] : 0), 0)

function planWrite(st, team, change) {
  team.forEach(id => {
    if (!st.of[id]) st.of[id] = { f: {}, s: [], d: 0, b: 0 }
    change(st.of[id])
  })
}
// n more fragments of a plan for the whole team. Returns how many it has now.
function planAdd(st, team, plan, n) {
  const now = Math.min(PLAN_NEED, planCount(st, team, plan) + n)
  planWrite(st, team, o => { o.f[plan] = now })
  return now
}
// The plan nearest to its end among those asked for; any other missing one when these are all known, or when nothing
// was asked for (wanted: null)
function planPick(st, team, wanted, roll) {
  const missing = planMissing(st, team), near = wanted ? missing.filter(k => wanted.indexOf(k) >= 0) : []
  const list = near.length ? near : missing
  const most = list.reduce((n, k) => Math.max(n, planCount(st, team, k)), 0)
  const best = list.filter(k => planCount(st, team, k) == most)
  return best.length ? best[Math.min(best.length - 1, Math.floor(roll * best.length))] : null
}
const plansAt = kind => Object.keys(PLANS).filter(k => PLANS[k].at.indexOf(kind) >= 0)

// Why a place gives nothing: 'known', 'searched', 'today' or null
function planSearchNo(st, team, place, day) {
  if (!planMissing(st, team).length) return 'known'
  if (team.some(id => st.of[id] && st.of[id].s.indexOf(place) >= 0)) return 'searched'
  return planLast(st, team, 'd') == day ? 'today' : null
}
// more: one fragment more (the legacy of a chapter, dune_eras.js). Returns { plan, now } or null.
function planSearch(st, team, kind, place, day, roll, more) {
  if (planSearchNo(st, team, place, day)) return null
  const plan = planPick(st, team, plansAt(kind), roll)
  planWrite(st, team, o => { if (o.s.indexOf(place) < 0) o.s.push(place); o.d = day })
  return { plan: plan, now: planAdd(st, team, plan, more ? 2 : 1) }
}
// Why the leader refuses: 'known', 'rep', 'wait', 'money' or null
function planBuyNo(st, team, plan, rep, solari, day) {
  if (planOpen(st, team, plan)) return 'known'
  if (rep < PLAN_PRICE.rep) return 'rep'
  const last = planLast(st, team, 'b')
  if (last && day >= last && day < last + PLAN_PRICE.days) return 'wait'   // a clock set back does not close the shop
  return solari < PLAN_PRICE.solari ? 'money' : null
}
function planBuy(st, team, plan, day) {
  planWrite(st, team, o => { o.b = day })
  return planAdd(st, team, plan, 1)
}
