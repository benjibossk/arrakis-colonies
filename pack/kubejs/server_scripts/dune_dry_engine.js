// The sixth era (docs/LIVING_STORY.md, 6.8): the New Desert. Rules only, without a game call
// (game side: dune_dry.js, test: tools/test_era6.js).
// The group turns one round piece of Wallach IX, which stands for Chapterhouse, from meadow into sand, brings young worms
// of Arrakis there and keeps them alive. Four works, one for each taste, each with two plans: one plan widens the
// desert (reach), the other looks after what lives in it (care). A wide desert with no care starves its worms, a small one
// has no room for them. Nothing here waits for time, no mission asks for it, and an empty desert never closes the story.
// Outside the sixth era every effect below is neutral. A new cycle gives the ground back (see dune_dry.js).
const DRY_ERA = 6
const DRY = { small: 16, wide: 48, full: 12, trout: 3, worms: 4, hp: 5, fresh: 3, pay: 120, spice: 3, tend: 12, batch: 24, log: 512, port: 150, wet: 0.1, beat: 18 }

// The stages of a plan, by kind, as in dune_exodus_engine.js. world: where a place is built or a barrel stands
const DRY_WORKS = {
  factory: {
    mirrors: [
      { id: 'tower', kind: 'site', sky: 'open', needs: { casing: 10, power: 4, light: 6 } },
      { id: 'glass', kind: 'feed', parts: { 'create:golden_sheet': 1, 'create:electron_tube': 1, 'minecraft:glass': 2 } },
      { id: 'launch', kind: 'bring', items: [['createaddition:capacitor', 8], ['create:polished_rose_quartz', 16], ['dunemm:spice_fuel', 8]] }
    ],
    canals: [
      { id: 'pumps', kind: 'site', sky: 'any', needs: { casing: 8, water: 6, crane: 2 } },
      { id: 'pipes', kind: 'feed', parts: { 'create:copper_sheet': 3, 'create:iron_sheet': 1 } },
      { id: 'locks', kind: 'bring', items: [['create:fluid_pipe', 32], ['create:mechanical_pump', 4], ['minecraft:iron_ingot', 32]] }
    ]
  },
  colony: {
    moving: [
      { id: 'homes', kind: 'site', sky: 'roof', needs: { bed: 8, kitchen: 2, store: 4, light: 6 } },
      { id: 'towns', kind: 'colony', types: ['residence', 'tavern', 'builder', 'warehouse', 'hospital'], gain: 3, most: 20 },
      { id: 'carts', kind: 'bring', items: [['minecraft:bread', 48], ['minecraft:apple', 24], ['legendarysurvivaloverhaul:purified_water_bottle', 24]] }
    ],
    orchard: [
      { id: 'house', kind: 'site', sky: 'roof', needs: { water: 4, light: 8, store: 4 } },
      { id: 'growers', kind: 'colony', types: ['farmer', 'florist', 'composter', 'cook', 'baker'], gain: 3, most: 20 },
      { id: 'grafts', kind: 'bring', items: [['minecraft:oak_sapling', 16], ['minecraft:bone_meal', 48], ['legendarysurvivaloverhaul:purified_water_bottle', 16]] }
    ]
  },
  trade: {
    stones: [
      { id: 'buyers', kind: 'ports', worlds: ['arrakis', 'caladan', 'giedi', 'kaitain', 'salusa'], n: 3, price: 30 },
      { id: 'divers', kind: 'bring', items: [['minecraft:cod', 32], ['minecraft:white_wool', 24], ['minecraft:iron_ingot', 24]] },
      { id: 'fame', kind: 'deed', deeds: ['tender', 'enfeil_won', 'matter'], n: 1 }
    ],
    memory: [
      { id: 'tracks', kind: 'search', places: { ruins: 'fremen_ruins', village: 'fremen_village', station: 'ecological_station', sietch: 'sietch', wreck: 'harvester_wreck', temple: 'alia_temple' }, n: 4 },
      { id: 'archive', kind: 'bring', items: [['minecraft:book', 12], ['minecraft:paper', 24], ['dunemm:spice', 16]] },
      { id: 'proof', kind: 'deed', deeds: ['dig'], n: 1 }
    ]
  },
  arms: {
    catchers: [
      { id: 'gear', kind: 'bring', items: [['minecraft:chain', 16], ['minecraft:lead', 6], ['dune_worms:thumper', 2]] },
      { id: 'chase', kind: 'deed', deeds: ['warden', 'last_act'], n: 1 },
      { id: 'catch', kind: 'deed', deeds: ['worm_carried'], n: 1 }
    ],
    watch: [
      { id: 'posts', kind: 'site', sky: 'any', needs: { wall: 24, light: 6, store: 2 } },
      { id: 'arms', kind: 'bring', items: [['minecraft:iron_ingot', 48], ['minecraft:gunpowder', 24], ['minecraft:bread', 32]] },
      { id: 'trial', kind: 'deed', deeds: ['raid', 'enfeil_won', 'battle_arrakeen', 'battle_enfeil', 'battle_junction'], n: 1 }
    ]
  }
}
const DRY_WIDENS = ['mirrors', 'moving', 'stones', 'catchers']

// What may happen to a desert where worms live: one question at most at a time, two answers, a day of the world to choose.
// cost: goods from the hands of the player who answers. here: the player stands in the desert. free: the plan that pays.
// worm: life taken from every worm, sold: one worm leaves, trout: the desert grows, solari: paid to the group
// late: the answer the desert takes alone when nobody chooses. No answer can close anything
const DRY_EVENTS = {
  rain: { burn: { cost: [['dunemm:spice_fuel', 4]], free: 'mirrors' }, wait: { worm: 1, free: 'canals' }, late: 'wait' },
  stray: { drum: { cost: [['dune_worms:thumper', 1]], here: true }, feed: { cost: [['minecraft:bread', 24]], free: 'moving' }, late: 'hurt' },
  buyer: { sell: { sold: true, solari: 120 }, refuse: {}, late: 'refuse' },
  hunters: { guard: { cost: [['dune:muster_mercenary', 1]], free: 'watch' }, hide: { worm: 1 }, late: 'hide' },
  children: { trout: { trout: true }, water: { heal: 1 }, late: 'water' }
}
const dryAnswer = (event, answer) => answer == 'hurt' ? { worm: 1 } : DRY_EVENTS[event][answer]
const dryAnswers = event => Object.keys(DRY_EVENTS[event]).filter(k => k != 'late')

function dryState(raw) {
  return Object.assign({ key: 'dune_dry', ways: {}, works: {}, site: null, sites: 0, worms: [], tanks: [], trout: 0, next: 1, day: -1, event: null, spice: -1, tend: -1, back: [], halt: false, spare: {} }, raw ? JSON.parse(raw) : {})
}
const dryIn = era => era == DRY_ERA
const dryPlans = work => Object.keys(DRY_WORKS[work])
function dryStage(x, work) {
  const w = x.works[work]
  return w ? DRY_WORKS[work][w.plan][w.stage] || null : null
}
const dryDone = (x, work) => !!x.works[work] && x.works[work].stage >= DRY_WORKS[work][x.works[work].plan].length
const dryHas = (x, plan) => Object.keys(x.works).some(work => x.works[work].plan == plan && dryDone(x, work))
// every stage that is finished counts, not only a finished plan
function dryTotals(x) {
  const out = { reach: 0, care: 1 }
  Object.keys(x.works).forEach(work => { out[DRY_WIDENS.indexOf(x.works[work].plan) >= 0 ? 'reach' : 'care'] += x.works[work].stage })
  out.reach = Math.min(DRY.full, out.reach + Math.min(DRY.trout, x.trout))
  out.radius = Math.round(DRY.small + (DRY.wide - DRY.small) * out.reach / DRY.full)
  out.room = Math.min(DRY.worms, 1 + Math.floor(out.reach / 3))
  return out
}
function dryPick(x, work, plan) {
  const w = x.works[work]
  if (!DRY_WORKS[work] || !DRY_WORKS[work][plan] || (w && (w.stage > 0 || w.plan == plan))) return false
  const kept = Object.assign({}, w && w.kept) // what was given to the other plan waits for it
  if (w) kept[w.plan] = w.got
  x.works[work] = { plan: plan, stage: 0, got: kept[plan] || {}, kept: kept }
  return true
}
// A new cycle: the goods given to a stage that was not finished yet, to whatever plan, wait in x.spare for the next works.
// The entry of the plan in hand in w.kept is an old copy of w.got: it is not counted
function dryKeep(x) {
  const out = Object.assign({}, x.spare)
  Object.keys(x.works).forEach(work => {
    const w = x.works[work], kept = w.kept || {}
    ;[w.got].concat(Object.keys(kept).filter(plan => plan != w.plan).map(plan => kept[plan])).forEach(got => {
      Object.keys(got).filter(k => k.indexOf(':') > 0).forEach(k => { out[k] = (out[k] || 0) + got[k] }) // an item, not a counter
    })
  })
  return out
}
// What waits goes to the stage first. owed: [[item, how many]]. Returns true when something moved
function drySpend(x, w, owed) {
  let some = false
  owed.forEach(i => {
    const take = Math.min(i[1], x.spare[i[0]] || 0)
    if (take <= 0) return
    x.spare[i[0]] -= take
    if (!x.spare[i[0]]) delete x.spare[i[0]]
    w.got[i[0]] = (w.got[i[0]] || 0) + take
    some = true
  })
  return some
}
function dryNext(x, work) {
  const w = x.works[work]
  w.stage++
  w.got = {}
  return dryDone(x, work) ? 'plan' : 'stage'
}

// ---------- the ground ----------
// The columns of the largest desert from its middle outwards: [dx, dz]. The work goes down this list and never skips
const DRY_COLUMNS = (() => {
  const list = []
  for (let x = -DRY.wide; x <= DRY.wide; x++) for (let z = -DRY.wide; z <= DRY.wide; z++) if (x * x + z * z <= DRY.wide * DRY.wide) list.push([x, z])
  return list.sort((a, b) => (a[0] * a[0] + a[1] * a[1]) - (b[0] * b[0] + b[1] * b[1]) || a[0] - b[0] || a[1] - b[1])
})()
function dryWant(radius) {
  let lo = 0, hi = DRY_COLUMNS.length
  while (lo < hi) {
    let mid = (lo + hi) >> 1, c = DRY_COLUMNS[mid]
    if (c[0] * c[0] + c[1] * c[1] <= radius * radius) lo = mid + 1
    else hi = mid
  }
  return lo
}
// the natural ground that may turn into sand, and the wild plants that die on it. Anything else is left as it is
const DRY_GROUND = ['minecraft:grass_block', 'minecraft:dirt', 'minecraft:coarse_dirt', 'minecraft:moss_block', 'minecraft:mud', 'minecraft:packed_mud',
  'minecraft:gravel', 'minecraft:clay', 'minecraft:podzol']
const DRY_STONE = ['minecraft:stone', 'minecraft:andesite', 'minecraft:tuff', 'minecraft:deepslate', 'minecraft:sand', 'minecraft:sandstone']
const DRY_PLANTS = ['minecraft:short_grass', 'minecraft:fern', 'minecraft:brown_mushroom', 'minecraft:snow', 'minecraft:dandelion', 'minecraft:poppy',
  'minecraft:azure_bluet', 'minecraft:cornflower', 'minecraft:oxeye_daisy', 'minecraft:dead_bush', 'minecraft:moss_carpet']
// the neighbours of a column that are looked at: those that touch it, and one step of three on each side
const DRY_AROUND = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1], [-3, 0], [3, 0], [0, -3], [0, 3]]
const DRY_SAND = 'minecraft:sand'
// What becomes of a column: '' it stays, 'sand' the ground turns, 'both' its plant goes too. ground, above, below: block ids;
// near: the ground of its neighbours, where anything that nobody finds in nature is the work of a player
function dryTurns(ground, above, below, near) {
  if (DRY_GROUND.indexOf(ground) < 0) return ''
  if (DRY_GROUND.indexOf(below) < 0 && DRY_STONE.indexOf(below) < 0) return '' // sand would fall
  if (near.some(id => id && DRY_GROUND.indexOf(id) < 0 && DRY_STONE.indexOf(id) < 0 && id != 'minecraft:water')) return ''
  return above == 'minecraft:air' ? 'sand' : DRY_PLANTS.indexOf(above) >= 0 ? 'both' : ''
}
// may the desert start here? samples: { water, held, home } for points of the whole circle
function dryRefuses(samples, port) {
  if (port < DRY.port) return 'port'
  if (samples.some(c => c.home)) return 'home'
  return samples.filter(c => c.water).length > samples.length * DRY.wet ? 'water' : ''
}

// ---------- the worms ----------
const dryRoom = x => dryTotals(x).room - x.worms.length - x.tanks.length
function dryCatch(x, who) {
  if (!x.site || dryRoom(x) <= 0 || x.tanks.some(t => t.who == who)) return false
  x.tanks.push({ who: who })
  return true
}
// the one who carried it is dead: the tank waits at the port of Arrakis for whoever takes it
function dryDrop(x, who) {
  const mine = x.tanks.filter(t => t.who == who)
  mine.forEach(t => { t.who = '' })
  return mine.length > 0
}
// here: the players who are there now. A tank whose carrier left the server may be taken over
function dryTake(x, who, here) {
  const free = x.tanks.filter(t => here.indexOf(t.who) < 0)[0]
  if (!free || x.tanks.some(t => t.who == who)) return false
  free.who = who
  return true
}
function drySettle(x, who) {
  const at = x.tanks.findIndex(t => t.who == who)
  if (at < 0) return null
  x.tanks.splice(at, 1)
  const worm = { id: x.next++, hp: DRY.fresh }
  x.worms.push(worm)
  return worm
}
// Takes life from the worms. One that dies breaks into sandtrout: they hold the water back and the desert grows
function dryHurt(x, n) {
  x.worms.forEach(w => { w.hp -= n })
  const dead = x.worms.filter(w => w.hp <= 0).length
  x.worms = x.worms.filter(w => w.hp > 0)
  x.trout += dead
  return dead
}
// A day of the world with someone there. The care feeds the oldest first; whoever is left out loses life.
// Returns { dead, event, late }: late, the question of the day before that nobody answered
function dryDay(x, day) {
  const out = { dead: 0, event: '', late: '' }
  if (x.day < 0 || day <= x.day) { if (x.day < 0) x.day = day; return out } // the first day is not counted, nor a clock set back
  x.day = day // days nobody saw are not caught up
  if (x.event) {
    out.late = x.event.id
    out.dead += dryApply(x, x.event.id, DRY_EVENTS[x.event.id].late).dead
  }
  if (!x.worms.length) return out
  const care = dryTotals(x).care
  x.worms.forEach((w, i) => { w.hp = Math.min(DRY.hp, w.hp + (i < care ? 1 : -1)) })
  out.dead += dryHurt(x, 0)
  const ids = Object.keys(DRY_EVENTS)
  if (x.worms.length && day % 2 == 0) {
    out.event = ids[Math.floor(day / 2) % ids.length]
    x.event = { id: out.event, day: day }
  }
  return out
}
// the goods an answer costs now: none when the plan that pays for it is finished
const dryCost = (x, event, answer) => {
  const a = dryAnswer(event, answer)
  return a.free && dryHas(x, a.free) ? [] : a.cost || []
}
function dryApply(x, event, answer) {
  const a = dryAnswer(event, answer), out = { dead: 0, solari: 0 }
  x.event = null
  if (a.worm && !(a.free && dryHas(x, a.free))) out.dead = dryHurt(x, a.worm)
  if (a.heal) x.worms.forEach(w => { w.hp = Math.min(DRY.hp, w.hp + a.heal) })
  if (a.trout) x.trout++
  if (a.sold && x.worms.length) { x.worms.pop(); out.solari = a.solari }
  return out
}
// once a day of the world, for the whole group: what the healthy worms leave on the sand, and the care of the weakest
function dryHarvest(x, day) {
  const strong = x.worms.filter(w => w.hp >= DRY.fresh).length
  if (!strong || x.spice == day) return 0
  x.spice = day
  return strong * DRY.spice
}
function dryTend(x, day) {
  const weak = x.worms.filter(w => w.hp < DRY.hp).sort((a, b) => a.hp - b.hp)[0]
  if (!weak || x.tend == day) return false
  x.tend = day
  weak.hp++
  return true
}

// ---------- the missions ----------
// What the mission that starts now will meet, kept in the run. past: the answers of the eras before (dune_dry.js),
// old: the state of the Exodus, junction: the result of the great battle
const DRY_PAST = { ghola: 'refused', desert: 'green', reserve: 'shared', matres: 'treaty', rakis: 'saved' }
function dryFlags(x, era, past, old, junction) {
  if (!dryIn(era)) return []
  const flags = Object.keys(x.ways).map(id => id + '.' + x.ways[id]), t = dryTotals(x)
  Object.keys(x.works).forEach(work => { if (dryDone(x, work)) flags.push(x.works[work].plan) })
  if (t.care < 4) flags.push('frail')
  if (x.worms.length) flags.push('worms')
  Object.keys(DRY_PAST).forEach(h => { if (past[h] == DRY_PAST[h]) flags.push('past.' + h) })
  if (old.saved) ['trout', 'veterans'].forEach(c => { if (old.saved.indexOf(c) >= 0) flags.push('old.' + c) })
  if (old.ways && old.ways.e5_drill == 'see') flags.push('old.see')
  if (junction == 'won') flags.push('junction')
  return flags
}
const dryTurns6 = (id, way, flags) => ((OPS[id].turns || {})[way] || []).filter(t => flags.indexOf(t.when) >= 0)
