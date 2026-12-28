// priority: 1
// The goods of the homeland (docs/MORE_CONTENT.md, addition 13): rules and data only, no game call.
// Caladan exports pundi rice, wine, orchard fruit and fish (wiki). The rules of the sites and of the road are ours.
// Sites: dune_freight_sites.js. Game side: dune_freight.js. Recipes: dune_freight_recipes.js.

const CLD_DIM = 'dune:caladan'
// raw: what a day's harvest of a site gives
const CLD_SITES = {
  rice: { raw: 'dune:cld_paddy', n: 16 },
  wine: { raw: 'dune:cld_grapes_', n: 32 },
  fruit: { raw: 'dune:cld_paradan', n: 16 },
  fish: { raw: 'dune:cld_catch', n: 16 }
}
// a crate: eight goods and a barrel. weight: room in the Guild's hold. pay: solari at full freshness
const CLD_CRATES = {
  rice: { of: 'rice', weight: 4, pay: 30, from: 'dune:cld_rice' },
  sun: { of: 'wine', weight: 3, pay: 36, from: 'dune:cld_wine_sun' },
  dawn: { of: 'wine', weight: 3, pay: 32, from: 'dune:cld_wine_dawn' },
  dusk: { of: 'wine', weight: 3, pay: 34, from: 'dune:cld_wine_dusk' },
  fruit: { of: 'fruit', weight: 2, pay: 26, from: 'dune:cld_dried' },
  fish: { of: 'fish', weight: 5, pay: 40, from: 'dune:cld_fish' }
}
// one obstacle each. like: the blend the counter pays a fifth more for
const CLD_ROUTES = {
  arrakeen: { dim: 'dune:arrakis', x: 80, z: 0, obstacle: 'pirate' },
  carthag: { dim: 'dune:arrakis', x: 80, z: 0, obstacle: 'tax' },
  giedi: { dim: 'dune:giedi_prime', x: 0, z: 0, obstacle: 'rival', like: 'dusk' },
  salusa: { dim: 'dune:salusa_secundus', x: 0, z: 0, obstacle: 'quarantine' },
  wallach: { dim: 'dune:wallach_ix', x: 0, z: 0, obstacle: 'clerk', like: 'dawn' },
  kaitain: { dim: 'dune:kaitain', x: 0, z: 0, obstacle: 'buyer', like: 'sun' }
}
// hold: weight one player may ship; fare: solari a unit of weight; dayCap: most a player earns by freight in a day
const CLD = { hold: 16, fare: 2, dayCap: 180, spoiled: 30, port: 300, tax: 0.25, rival: 0.5, like: 1.2, treaty: 1.15, brand: 1.1, buyer: 1.5,
  shut: 1.5, raiders: 3, near: 48, fresh: 12, ice: 60, reach: 32, box: 8, gauge: 6 }

const cldRaw = (good, blend) => CLD_SITES[good].raw + (good == 'wine' ? blend : '')
const cldWeight = load => Object.keys(load).reduce((n, k) => n + load[k] * CLD_CRATES[k].weight, 0)
// the closed ports of the second era weigh on every route
const cldFare = (kind, era) => Math.ceil(CLD_CRATES[kind].weight * CLD.fare * (era >= 2 ? CLD.shut : 1))

// one second on the road. at: { wet, sky, day, desert, fast, tick (seconds since loading), iced (ice found when due) }
// q: freshness of each good, 100 at loading. Returns q
function cldSpoil(q, at) {
  const hurt = (k, n) => { if (q[k] !== undefined) q[k] = Math.max(0, q[k] - n) }
  if (at.wet) hurt('rice', 4)
  Array.from(['sun', 'dawn', 'dusk']).forEach(k => {
    if (at.fast) hurt(k, 3)
    if (at.desert && at.day && at.sky) hurt(k, 1)
  })
  if (at.tick % CLD.fresh == 0) hurt('fruit', 1)
  if (at.iced === false) hurt('fish', 25)
  return q
}

// what the counter of a route does with a hold. o: { day, treaty, brand, left (of the day's cap), accepted }
// A crate the day's cap cannot pay in full stays in the hold (no crate is worth more than the cap)
// Returns { pay, take: crates that go, lost: crates spoiled } ; a buyer who wants everything: null when a good is missing
function cldSettle(route, load, q, o) {
  const r = CLD_ROUTES[route]
  const kinds = Object.keys(load).filter(k => load[k] > 0)
  if (r.obstacle == 'buyer' && !o.accepted && Object.keys(CLD_SITES).some(g => !kinds.some(k => CLD_CRATES[k].of == g && q[k] >= CLD.spoiled))) return null
  const out = { pay: 0, take: {}, lost: {} }
  let left = o.left
  const rival = Object.keys(CLD_SITES)[((o.day % 4) + 4) % 4]
  kinds.forEach(k => {
    if (q[k] < CLD.spoiled) { out.lost[k] = load[k]; return }
    let one = CLD_CRATES[k].pay * q[k] / 100
    if (r.like == k) one *= CLD.like
    if (r.obstacle == 'tax') one *= 1 - CLD.tax
    if (r.obstacle == 'rival' && CLD_CRATES[k].of == rival) one *= CLD.rival
    if (r.obstacle == 'buyer') one *= CLD.buyer
    if (o.treaty) one *= CLD.treaty
    if (o.brand) one *= CLD.brand
    one = Math.floor(one)
    for (let i = 0; i < load[k] && left >= one; i++) {
      out.take[k] = (out.take[k] || 0) + 1
      out.pay += one
      left -= one
    }
  })
  return out
}

// the Create lines: mill, press, drying house, cold room
function cldRecipes() {
  const i = id => ({ item: id })
  const r = (type, ing, results, more) => Object.assign({ type: type, ingredients: ing.map(i), results: results }, more || {})
  const out = [r('create:milling', ['dune:cld_paddy'], [{ id: 'dune:cld_rice' }], { processing_time: 100 }),
    { type: 'minecraft:smoking', ingredient: i('dune:cld_paradan'), result: { id: 'dune:cld_dried' }, cookingtime: 100, experience: 0 },
    r('create:cutting', ['dune:cld_catch'], [{ id: 'dune:cld_fillet' }], { processing_time: 100 }),
    r('create:mixing', ['dune:cld_fillet', 'minecraft:ice'], [{ id: 'dune:cld_fish' }])]
  Array.from(['sun', 'dawn', 'dusk']).forEach(b => {
    out.push(r('create:compacting', ['dune:cld_grapes_' + b, 'dune:cld_grapes_' + b], [{ id: 'dune:cld_must_' + b }]))
    out.push(r('create:mixing', ['dune:cld_must_' + b, 'minecraft:glass_bottle'], [{ id: 'dune:cld_wine_' + b }]))
  })
  return out
}
function cldCrafts() {
  return Object.keys(CLD_CRATES).map(k => ({ out: 'dune:cld_crate_' + k, in: [CLD_CRATES[k].from, CLD_CRATES[k].from, CLD_CRATES[k].from, CLD_CRATES[k].from,
    CLD_CRATES[k].from, CLD_CRATES[k].from, CLD_CRATES[k].from, CLD_CRATES[k].from, 'minecraft:barrel'] }))
}
