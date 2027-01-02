// The fifth era (docs/LIVING_STORY.md, 6.7): the Exodus of Rakis. Rules only, without a game call
// (game side: dune_exodus.js, test: tools/test_era5.js).
// Four works, one for each taste. Each has two plans and the group takes one of them: the plans of the ship give berths,
// the plans of the wall give walls. What is ready, and what is not, changes the missions (`turns`, read by opsSteps).
// Nothing here waits for time, nothing is asked by a mission, and an empty exodus never closes the story.
// Outside the fifth era every effect below is neutral: there is nothing to undo when the era ends.
const EXODUS_ERA = 5
const EXODUS = { berths: 2, few: 6, thin: 4, pay: 120, pulse: 200, beat: 18 }

// The stages of a plan, by kind:
// site: a place the group builds as it likes, looked at around the player. needs: { function: number }, sky: 'open' | 'roof'
// feed: a running line keeps a barrel supplied with every part at once. A full chest emptied into it counts once
// bring: goods, in as many visits as wanted. deed: something won elsewhere since the stage began
// ports: other worlds, a deposit paid on each. search: kinds of places of Arrakis. colony: levels built since the stage began
const EXODUS_WORKS = {
  factory: {
    hull: [
      { id: 'yard', kind: 'site', sky: 'open', needs: { casing: 12, crane: 3, light: 6 } },
      { id: 'plates', kind: 'feed', parts: { 'create:iron_sheet': 2, 'create:copper_sheet': 1, 'createaddition:iron_wire': 2 } },
      { id: 'heart', kind: 'feed', parts: { 'dunemm:spice_fuel': 1, 'create:polished_rose_quartz': 1, 'create:electron_tube': 1 } }
    ],
    shields: [
      { id: 'hall', kind: 'site', sky: 'roof', needs: { casing: 8, power: 4, light: 6 } },
      { id: 'cells', kind: 'feed', parts: { 'createaddition:capacitor': 1, 'createaddition:barbed_wire': 2 } },
      { id: 'screens', kind: 'feed', parts: { 'create:golden_sheet': 2, 'createaddition:copper_spool': 1, 'create:electron_tube': 1 } }
    ]
  },
  colony: {
    camp: [
      { id: 'tents', kind: 'site', sky: 'open', needs: { bed: 8, kitchen: 2, water: 2, store: 4, light: 6 } },
      { id: 'families', kind: 'colony', types: ['residence', 'tavern', 'cook', 'hospital', 'farmer', 'baker'], gain: 3, most: 20 },
      { id: 'rations', kind: 'bring', items: [['minecraft:bread', 48], ['legendarysurvivaloverhaul:purified_water_bottle', 32], ['minecraft:baked_potato', 32]] }
    ],
    refuge: [
      { id: 'halls', kind: 'site', sky: 'roof', needs: { bed: 12, kitchen: 2, water: 4, store: 6, light: 8 } },
      { id: 'hands', kind: 'colony', types: ['builder', 'miner', 'stonemason', 'warehouse', 'guardtower', 'barracks'], gain: 3, most: 20 },
      { id: 'seeds', kind: 'bring', items: [['minecraft:wheat_seeds', 48], ['minecraft:bone_meal', 32], ['legendarysurvivaloverhaul:purified_water_bottle', 16]] }
    ]
  },
  trade: {
    charter: [
      { id: 'ports', kind: 'ports', worlds: ['caladan', 'giedi', 'kaitain', 'salusa', 'wallach'], n: 3, price: 30 },
      { id: 'trust', kind: 'deed', deeds: ['tender', 'enfeil_won', 'battle_enfeil'], n: 1 },
      { id: 'contract', kind: 'bring', items: [['dune:solari', 200], ['minecraft:paper', 24]] }
    ],
    stores: [
      { id: 'signs', kind: 'search', places: { ruins: 'fremen_ruins', village: 'fremen_village', station: 'ecological_station', sietch: 'sietch', wreck: 'harvester_wreck', temple: 'alia_temple' }, n: 4 },
      { id: 'vault', kind: 'deed', deeds: ['dig'], n: 1 },
      { id: 'catalogue', kind: 'bring', items: [['minecraft:book', 8], ['minecraft:paper', 24], ['minecraft:lantern', 8]] }
    ]
  },
  arms: {
    escort: [
      { id: 'raiders', kind: 'deed', deeds: ['raid', 'enfeil_won', 'battle_enfeil'], n: 1 },
      { id: 'crews', kind: 'bring', items: [['minecraft:iron_ingot', 32], ['dunemm:spice_fuel', 8], ['minecraft:gunpowder', 16]] },
      { id: 'hunter', kind: 'deed', deeds: ['warden', 'last_act'], n: 1 }
    ],
    line: [
      { id: 'posts', kind: 'site', sky: 'any', needs: { wall: 24, light: 6, store: 2 } },
      { id: 'guns', kind: 'bring', items: [['minecraft:tnt', 8], ['minecraft:iron_ingot', 32], ['minecraft:gunpowder', 32]] },
      { id: 'battle', kind: 'deed', deeds: ['battle_arrakeen', 'battle_enfeil', 'last_act'], n: 1 }
    ]
  }
}
const EXODUS_SHIP = ['hull', 'camp', 'charter', 'escort']
// berths taken in the ships. The worm has its own hold
const EXODUS_CARGO = { families: 4, library: 2, tanks: 3, veterans: 3, trout: 3 }

function exodusState(raw) {
  const x = Object.assign({ ways: {}, works: {}, load: [], saved: null, spare: {} }, raw ? JSON.parse(raw) : {})
  exodusCoin(x.spare)
  Object.keys(x.works).forEach(k => {
    const kept = x.works[k].kept || {}
    exodusCoin(x.works[k].got)
    Object.keys(kept).forEach(plan => exodusCoin(kept[plan]))
  })
  return x
}
// The contract asked 32 spice before 2027-01-02: what was handed in then counts as solari, at the base rate
function exodusCoin(bag) {
  const n = bag && bag['dunemm:spice']
  if (!n) return
  bag['dune:solari'] = (bag['dune:solari'] || 0) + Math.round(n * 2.5)
  delete bag['dunemm:spice']
}
const exodusIn = era => era == EXODUS_ERA
const exodusPlans = work => Object.keys(EXODUS_WORKS[work])
const exodusSide = plan => EXODUS_SHIP.indexOf(plan) >= 0 ? 'berths' : 'walls'
// the stage a work is at, null when no plan is taken or when all is done
function exodusStage(x, work) {
  const w = x.works[work]
  return w ? EXODUS_WORKS[work][w.plan][w.stage] || null : null
}
const exodusDone = (x, work) => !!x.works[work] && x.works[work].stage >= EXODUS_WORKS[work][x.works[work].plan].length
// every stage that is finished counts, not only a finished plan
function exodusTotals(x) {
  const out = { berths: EXODUS.berths, walls: 0, used: 0 }
  Object.keys(x.works).forEach(work => { out[exodusSide(x.works[work].plan)] += x.works[work].stage })
  x.load.forEach(c => { out.used += EXODUS_CARGO[c] })
  return out
}
// A plan can still be changed while its first stage is not finished. After that the other plan is closed.
// What was already paid or read for the plan left aside waits for it: a click never costs a deposit
function exodusPick(x, work, plan) {
  const w = x.works[work]
  if (!EXODUS_WORKS[work] || !EXODUS_WORKS[work][plan] || x.saved || (w && (w.stage > 0 || w.plan == plan))) return false
  const kept = Object.assign({}, w && w.kept)
  if (w) kept[w.plan] = w.got
  x.works[work] = { plan: plan, stage: 0, got: kept[plan] || {}, kept: kept }
  return true
}
// A new cycle: the goods given to a stage that was not finished yet, to whatever plan, wait in x.spare for the next works.
// Used by the fifth and the sixth era. The entry of the plan in hand in w.kept is an old copy of w.got: it is not counted
function exodusKeep(x) {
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
function exodusSpend(x, w, owed) {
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
// ends the stage. Returns 'stage', or 'plan' when the plan is finished
function exodusNext(x, work) {
  const w = x.works[work]
  w.stage++
  w.got = {}
  return exodusDone(x, work) ? 'plan' : 'stage'
}

// ---------- the stages ----------
// what is still missing of the goods: [[item, number]]. As in a mission (opsItems), the goods follow the group and the money never does
const exodusOwed = (stage, w, n) => opsItems(stage, n).map(i => [i[0], Math.max(0, i[1] - (w.got[i[0]] || 0))]).filter(i => i[1] > 0)

// One look at the barrel: `held` is what it holds now. Returns what to take away, null when a part has not come.
// Only what came in since the last look counts: a chest emptied by hand is worth one beat, a line is worth all of them
function exodusBeat(stage, w, held) {
  const left = w.got.left || {}, parts = Object.keys(stage.parts)
  parts.forEach(id => { left[id] = Math.min(left[id] || 0, held[id] || 0) })
  w.got.left = left
  if (parts.some(id => (held[id] || 0) - left[id] < stage.parts[id])) return null
  parts.forEach(id => { left[id] = held[id] - stage.parts[id] })
  w.got.beat = (w.got.beat || 0) + 1
  return stage.parts
}
// The use of a block in a place the group builds, '' for the others
function exodusUse(id) {
  const name = id.split(':')[1] || id, ends = list => list.some(x => name.length >= x.length && name.lastIndexOf(x) == name.length - x.length)
  if (ends(['_bed'])) return 'bed'
  if (ends(['lantern', '_lamp', 'glowglobe', 'glowstone', 'froglight', 'torch'])) return 'light'
  if (ends(['cauldron', 'fluid_tank'])) return 'water'
  if (ends(['furnace', 'smoker', 'campfire'])) return 'kitchen'
  if (ends(['barrel', 'chest', 'crate', 'item_vault', 'shulker_box', 'racks', 'rack'])) return 'store'
  if (ends(['_casing'])) return 'casing'
  if (ends(['deployer', 'mechanical_arm', 'rope_pulley', 'gantry_carriage', 'mechanical_piston', 'elevator_pulley'])) return 'crane'
  if (ends(['alternator', 'electric_motor', 'accumulator', 'tesla_coil', 'steam_engine', 'connector'])) return 'power'
  if (ends(['_wall', 'barbed_wire', 'iron_bars', 'sandbag'])) return 'wall'
  return ''
}
// a bed is two blocks
const exodusCount = (use, blocks) => use == 'bed' ? Math.floor(blocks / 2) : blocks
// what a site still lacks: [[function, number]], and 'sky' when it is open to the sky, or not
function exodusLacks(stage, found, open) {
  const out = Object.keys(stage.needs).map(k => [k, stage.needs[k] - exodusCount(k, found[k] || 0)]).filter(i => i[1] > 0)
  if ((stage.sky == 'open' && !open) || (stage.sky == 'roof' && open)) out.push(['sky_' + stage.sky, 1])
  return out
}
// deeds and buildings are counted from the moment the stage was opened
function exodusSince(w, now) {
  if (w.got.from === undefined) w.got.from = now
  return Math.max(0, now - w.got.from)
}
const exodusDeeds = (stage, tally) => stage.deeds.reduce((n, d) => n + (tally[d] || 0), 0)
const exodusLevels = (stage, buildings) => buildings.filter(b => stage.types.indexOf(b.type) >= 0).reduce((n, b) => n + b.level, 0)
// a town that is already large is not asked to grow: the stage takes it as it is
const exodusGrown = (stage, w, levels) => exodusSince(w, levels) >= stage.gain || levels >= stage.most

// ---------- the ships ----------
function exodusLoad(x, cargo) {
  const at = x.load.indexOf(cargo)
  if (!EXODUS_CARGO[cargo] || x.saved) return false
  if (at >= 0) { x.load.splice(at, 1); return true }
  const t = exodusTotals(x)
  if (t.used + EXODUS_CARGO[cargo] > t.berths) return false
  x.load.push(cargo)
  return true
}

// ---------- the missions ----------
// What the mission that starts now will meet, kept in the run
function exodusFlags(x, era) {
  if (!exodusIn(era)) return []
  const flags = Object.keys(x.ways).map(id => id + '.' + x.ways[id]), t = exodusTotals(x)
  Object.keys(x.works).forEach(work => { if (exodusDone(x, work)) flags.push(x.works[work].plan) })
  if (t.walls < EXODUS.thin) flags.push('thin')
  if (t.berths < EXODUS.few) flags.push('few')
  return flags.concat(x.load)
}
const exodusTurns = (id, way, flags) => ((OPS[id].turns || {})[way] || []).filter(t => flags.indexOf(t.when) >= 0)
// A mission won for the first time. Returns the cargo that left, or an empty list
function exodusWon(x, era, id, way) {
  if (!exodusIn(era) || OPS[id].era != EXODUS_ERA) return null
  x.ways[id] = way
  if (!OPS[id].leaves || x.saved) return []
  x.saved = x.load.slice()
  return x.saved
}
// ---------- the Honored Matres ----------
// They are faster than soldiers. The drill of the old Bashar answers it for the rest of the era: { swift, seen }
function exodusFoe(x, era) {
  const way = x.ways.e5_drill
  return exodusIn(era) ? { swift: way != 'pace', seen: way == 'see' } : { swift: false, seen: false }
}
