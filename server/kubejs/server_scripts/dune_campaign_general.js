// priority: 1
// The enemy general of the desert campaign, rules only (dune_campaign_engine.js). He reads nothing but what he could
// have seen (gen.saw, gen.lands) and what stands on the war map: never the order, the stocks or the reports of the player.

// Six officers: a temper and a way of waging war. The names are invented.
const CMP_GENERALS = {
  vask:    { temper: 'bold',    doc: 'strike' },
  orlane:  { temper: 'bold',    doc: 'starve' },
  dessard: { temper: 'greedy',  doc: 'strike' },
  obrek:   { temper: 'greedy',  doc: 'starve' },
  ilvane:  { temper: 'patient', doc: 'strike' },
  tarsin:  { temper: 'patient', doc: 'starve' }
}
const CMP_METHODS = ['assault', 'harass', 'raid', 'convoy']
// The method a kind of operation shows him
const CMP_METHOD = { attack: 'assault', lands: 'assault', sabotage: 'harass', ambush: 'harass', raid: 'raid', convoy: 'convoy' }

function cmpGeneralNew(key, supply, past) {
  let saw = {}
  CMP_METHODS.forEach(m => { saw[m] = Math.floor(((past || {})[m] || 0) / 2) })
  return { name: key, saw: saw, lands: [], guard: '', next: null, last: '', supply: supply, supply0: supply }
}

// seen: false when nobody of his saw who did it (a raid without an alarm)
function cmpLearn(gen, kind, land, seen) {
  if (!seen) return false
  let m = CMP_METHOD[kind]
  if (m) gen.saw[m] = (gen.saw[m] || 0) + 1
  if (land) gen.lands = gen.lands.concat([land]).slice(-3)
  return !!m
}
// The method he has met the most, at least twice; '' when none
function cmpHabit(gen) {
  let best = '', most = 1
  CMP_METHODS.forEach(m => { if ((gen.saw[m] || 0) > most) { most = gen.saw[m]; best = m } })
  return best
}

// His next move: { kind: strike | cut | guard | gather, land, road, method }
function cmpAnswer(c, st, n, rnd) {
  let gen = c.gen, who = CMP_GENERALS[gen.name], habit = cmpHabit(gen)
  let mine = warLandsOf(st, c.house), w = {}
  // he may strike our last land too: a hold lost there never takes it (dune_sixfronts_engine.js)
  w.strike = mine.length ? (who.temper == 'bold' ? 3 : 1.5) + (who.doc == 'strike' ? 1 : 0) + 0.15 * Math.min(7, n - 1) : 0
  w.cut = (who.temper == 'greedy' ? 2 : 1) + (who.doc == 'starve' ? 1.5 : 0) + Math.min(3, gen.saw.convoy || 0)
  let total = CMP_METHODS.reduce((s, m) => s + (gen.saw[m] || 0), 0)
  w.guard = habit ? 4 * gen.saw[habit] / total + (who.temper == 'patient' ? 2 : 0.5) : 0
  w.gather = gen.supply < gen.supply0 ? (who.temper == 'greedy' ? 2 : 1) : 0
  if (gen.last && w[gen.last]) w[gen.last] *= 0.35
  let keys = Object.keys(w), sum = keys.reduce((s, k) => s + w[k], 0), at = rnd() * sum, kind = 'cut'
  for (let i = 0; i < keys.length; i++) {
    at -= w[keys[i]]
    if (w[keys[i]] > 0 && at < 0) { kind = keys[i]; break }
  }
  let next = { kind: kind, land: '', road: -1, method: '' }
  if (kind == 'strike') {
    // the worst kept of our lands, a little by chance
    let notes = {}
    mine.forEach(l => { notes[l] = st.men[l] * (0.6 + 0.8 * rnd()) })
    next.land = mine.slice().sort((a, b) => notes[a] - notes[b])[0]
  } else if (kind == 'cut') {
    // a road near a land where he met us, else any road
    let near = []
    c.roads.forEach((r, i) => { if (!r.cut && (gen.lands.indexOf(r.a) >= 0 || gen.lands.indexOf(r.b) >= 0)) near.push(i) })
    if (!near.length) c.roads.forEach((r, i) => { if (!r.cut) near.push(i) })
    next.road = near.length ? near[Math.floor(rnd() * near.length) % near.length] : -1
    if (next.road >= 0) next.land = c.roads[next.road].a
  } else if (kind == 'guard') next.method = habit
  return next
}
