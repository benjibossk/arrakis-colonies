// Shared operations ("missions" in game): the rules, without a single game call (tested by tools/test_ops.js).
// docs/BOOKS_COVERAGE.md, section 6, "Forty shared operations". The game side is in dune_ops.js.
// An operation is data: ways (the choice of approach), and for each way a list of steps.

// Step kinds: give (hand real items in), go (reach a place), clear (beat the soldiers of a place),
// use (act on each cache with an item in hand), build (place blocks), escort (bring people from `from` to the place),
// hold (stay in a place against waves: nobody there for `grip` seconds loses it), carry (loads from `from` to the place,
// one each at a time), search (find the `need` true marks among `caches`), calm (win angry men over with an item, not a blade).
// trail, judge, guard, drive: dune_story_m0.js.
// limit: minutes of play the step may take before the operation is lost.
// min: estimated minutes for a quick group of four (docs/BOOKS_COVERAGE.md, 9.2), compared with the real times.
// Counted from the distances: 5 blocks a second on foot, 2 with the wounded. Only the second figure comes from a game
// (300 to 420 blocks and one ambush in 3 min 11 s); fights and gathering are still guesses.
const OPS_ROLES = ['builder', 'explorer', 'fighter', 'colony']
const OPS_BREAD = 'minecraft:bread', OPS_WATER = 'legendarysurvivaloverhaul:purified_water_bottle'
const OPS_IRON = 'create:iron_sheet', OPS_COPPER = 'create:copper_sheet', OPS_WIRE = 'minecraft:redstone'
const OPS_SOLARI = 'dune:solari', OPS_WOOL = 'minecraft:white_wool', OPS_CHARGE = 'dune:front_charge'

// Places that are data: planet (key of DV_PLANETS), find (a structure, by its tag) or a point near..far blocks
// from another place (the post, or the arrival point of the planet). A chapter adds its own (Object.assign).
// The older ones are written in opsPlaces, dune_ops.js.
const OPS_PLACES = {
  // measured from the crawler, wherever the post is: its steps are timed or walked with a load
  rocks: { planet: 'arrakis', from: 'crawler', near: 250, far: 350, rock: true },
  south: { planet: 'arrakis', from: 'sietch', near: 380, far: 520, rock: true },
  crawler: { planet: 'arrakis', find: 'harvester_harkonnen' },
  band: { planet: 'arrakis', find: 'harvester_smugglers' },
  fort: { planet: 'arrakis', find: 'harkonnen_fort' }
}

const opsStep = (id, kind, place, roles, min, more) => Object.assign({ id: id, kind: kind, place: place, roles: roles, min: min }, more || {})

const OPS = {
  // the Duke has Hawat organise a raid on the hidden, unlawful spice hoard of Giedi Prime
  hoard: {
    era: 1, house: 'atreides', solari: 160, rep: 6, hunt: true,
    win: { aim: { atreides: 4, harkonnen: -6 }, pool: { harkonnen: -3 } },
    lose: { aim: { harkonnen: 2 }, pool: {} },
    ways: {
      assault: [
        opsStep('muster', 'give', 'post', ['colony', 'builder'], 8, { items: [[OPS_BREAD, 16], [OPS_IRON, 16]] }),
        opsStep('passage', 'go', 'store', ['explorer'], 6, { radius: 48 }),
        opsStep('yard', 'clear', 'store', ['fighter'], 4, { troops: ['harkonnen_trooper', 'harkonnen_rifleman'], guards: 5 }),
        opsStep('burn', 'use', 'store', ['builder', 'fighter'], 4, { item: OPS_CHARGE, caches: 3, sneak: false }),
        opsStep('report', 'go', 'post', ['explorer'], 5, { radius: 16 })
      ],
      guile: [
        opsStep('bribe', 'give', 'post', ['colony'], 3, { items: [[OPS_SOLARI, 24]] }),
        opsStep('watch', 'go', 'watch', ['explorer'], 7, { radius: 12 }),
        opsStep('relief', 'clear', 'watch', ['fighter'], 2, { troops: ['harkonnen_trooper'], guards: 2 }),
        opsStep('burn', 'use', 'store', ['builder', 'explorer'], 5, { item: OPS_CHARGE, caches: 3, sneak: true }),
        opsStep('report', 'go', 'post', ['explorer'], 5, { radius: 16 })
      ]
    }
  },
  // the testing stations of the planetologist, to be set working again
  stations: {
    era: 1, house: 'fremen', solari: 140, rep: 6, hunt: true,
    win: { aim: { fremen: 5 }, pool: { fremen: 2 } },
    lose: { aim: {}, pool: {} },
    ways: {
      imperial: [
        opsStep('first', 'go', 'station_a', ['explorer'], 5, { radius: 40 }),
        opsStep('parts', 'give', 'station_a', ['builder', 'colony'], 10, { items: [[OPS_IRON, 12], [OPS_COPPER, 12], [OPS_WIRE, 8]] }),
        opsStep('second', 'go', 'station_b', ['explorer'], 6, { radius: 40 }),
        opsStep('patrol', 'clear', 'station_b', ['fighter'], 3, { troops: ['harkonnen_trooper', 'harkonnen_rifleman'], guards: 5 }),
        opsStep('mast', 'build', 'station_b', ['builder'], 2, { block: '_rod', count: 3 }),
        opsStep('stores', 'give', 'station_b', ['colony'], 5, { items: [[OPS_WATER, 8], [OPS_BREAD, 8]] })
      ],
      fremen: [
        opsStep('sietch', 'go', 'sietch', ['explorer'], 4, { radius: 40 }),
        opsStep('gift', 'give', 'sietch', ['colony'], 8, { items: [[OPS_WATER, 16]] }),
        opsStep('first', 'go', 'station_a', ['explorer'], 5, { radius: 40 }),
        opsStep('parts', 'give', 'station_a', ['builder', 'colony'], 10, { items: [[OPS_IRON, 12], [OPS_COPPER, 12], [OPS_WIRE, 8]] }),
        opsStep('second', 'go', 'station_b', ['explorer'], 6, { radius: 40 }),
        opsStep('patrol', 'clear', 'station_b', ['fighter'], 2, { troops: ['harkonnen_trooper'], guards: 3 }),
        opsStep('mast', 'build', 'station_b', ['builder'], 2, { block: '_rod', count: 3 })
      ]
    }
  },
  // Hawat and his last men hold a cave during the attack: the wounded have to come out
  wounded: {
    era: 1, house: 'atreides', solari: 140, rep: 6, hunt: true,
    win: { aim: { atreides: 3 }, pool: { atreides: 3 } },
    lose: { aim: {}, pool: { atreides: -1 } },
    ways: {
      force: [
        opsStep('infirmary', 'build', 'post', ['builder'], 5, { block: '_bed', count: 3 }),
        opsStep('cave', 'go', 'cave', ['explorer'], 2, { radius: 24 }),
        opsStep('siege', 'clear', 'cave', ['fighter'], 3, { troops: ['harkonnen_trooper', 'harkonnen_rifleman'], guards: 6 }),
        opsStep('dress', 'give', 'cave', ['colony'], 5, { items: [[OPS_WOOL, 8], [OPS_WATER, 8]] }),
        opsStep('halt', 'escort', 'halt_a', ['fighter', 'explorer'], 3, { radius: 16, wounded: 4, ambush: 3 }),
        opsStep('pass', 'clear', 'pass', ['fighter'], 3, { troops: ['harkonnen_rifleman', 'harkonnen_trooper'], guards: 4 }),
        opsStep('ridge', 'escort', 'halt_b', ['fighter', 'explorer'], 3, { radius: 16, wounded: 4, ambush: 3 }),
        opsStep('carry', 'escort', 'post', ['fighter', 'explorer'], 3, { radius: 16, wounded: 4, ambush: 3 })
      ],
      fremen: [
        opsStep('infirmary', 'build', 'post', ['builder'], 5, { block: '_bed', count: 3 }),
        opsStep('sietch', 'go', 'sietch', ['explorer'], 4, { radius: 40 }),
        opsStep('gift', 'give', 'sietch', ['colony'], 8, { items: [[OPS_WATER, 16]] }),
        opsStep('cave', 'go', 'cave', ['explorer'], 3, { radius: 24 }),
        opsStep('dress', 'give', 'cave', ['colony'], 3, { items: [[OPS_WOOL, 8]] }),
        opsStep('halt', 'escort', 'halt_a', ['fighter', 'explorer'], 3, { radius: 16, wounded: 4, ambush: 2, friends: 3 }),
        opsStep('ridge', 'escort', 'halt_b', ['fighter', 'explorer'], 3, { radius: 16, wounded: 4, ambush: 2 }),
        opsStep('carry', 'escort', 'post', ['fighter', 'explorer'], 3, { radius: 16, wounded: 4, ambush: 2 })
      ]
    }
  }
}

// ---------- size of the group and difficulty ----------
const OPS_DIFFICULTY = { story: 0.75, standard: 1, harsh: 1.25 }
// average recent players, goods multiplier, guard multiplier, pay multiplier, deaths allowed
const OPS_TABLE = [[1, 1, 1, 1, 6], [2, 1.25, 1.4, 1.5, 8], [4, 1.5, 2, 2.5, 12], [8, 2, 2.8, 4, 20]]
const opsRow = n => OPS_TABLE.filter(r => r[0] <= Math.max(1, n)).slice(-1)[0]
const opsFactor = diff => OPS_DIFFICULTY[diff] || 1
const opsGuards = (step, n, diff) => Math.max(1, Math.round(step.guards * opsRow(n)[2] * opsFactor(diff)))
// money stays the same; goods follow the group, never more than twice the solo list
const opsItems = (step, n) => step.items.map(i => [i[0], i[0] == OPS_SOLARI ? i[1] : Math.ceil(i[1] * opsRow(n)[1])])
const opsPay = (id, n) => Math.round(OPS[id].solari * opsRow(n)[3])
const opsEstimate = (id, way, flags) => id == 'lor' ? LOR_MINUTES : opsSteps({ id: id, way: way, flags: flags }).reduce((sum, s) => sum + s.min, 0)

// ---------- the running operation ----------
// turns: { way: [{ when: flag, at: step replaced (null drops it) | before: step it comes before, step }] }.
// The flags are written in the run when it starts: a mission never changes under the players.
function opsSteps(run) {
  if (run.lor) return lorSteps(run) // a field order: dune_landorders_engine.js
  const steps = OPS[run.id].ways[run.way], turns = (OPS[run.id].turns || {})[run.way]
  if (!turns || !run.flags || !run.flags.length) return steps
  const mine = turns.filter(t => run.flags.indexOf(t.when) >= 0), list = []
  steps.forEach(step => {
    mine.forEach(t => { if (t.before == step.id) list.push(t.step) })
    const other = mine.filter(t => t.at == step.id)[0]
    if (!other) list.push(step)
    else if (other.step) list.push(other.step)
  })
  return list
}
const opsNow = run => opsSteps(run)[run.step]

function opsFresh(run) {
  run.have = {}
  run.dead = 0
  run.used = []
  run.built = []
  run.spawned = 0
  run.ambushed = false
  run.leg = 0
  run.held = 0 // hold: seconds held, waves sent, seconds left empty
  run.wave = 0
  run.grip = 0
  run.carry = {} // carry: load in the arms of each player, loads brought
  run.brought = 0
  run.calm = 0
  run.cur = { sec: 0, players: {} }
}

function opsStart(id, way, n, diff, num) {
  if (!OPS[id] || !OPS[id].ways[way]) return null
  let run = { id: id, way: way, num: num, n: n, diff: diff, step: 0, state: 'run', deaths: 0, lost: 0, log: [], places: {} }
  opsFresh(run)
  return run
}

// Real seconds of the step, in all and per player who was there
function opsClock(run, sec, names) {
  if (run.state != 'run' || !names.length) return
  run.cur.sec += sec
  names.forEach(name => { run.cur.players[name] = (run.cur.players[name] || 0) + sec })
}

// Closes the step: 'next' or 'won'
function opsNext(run, skipped) {
  let step = opsNow(run), entry = { step: step.id, sec: Math.round(run.cur.sec), min: step.min, players: run.cur.players }
  if (skipped) entry.skipped = true
  if (step.kind == 'build') run.work = run.built // what a `guard` step defends (dune_story_m0.js)
  run.log.push(entry)
  run.step++
  opsFresh(run)
  if (run.step < opsSteps(run).length) return 'next'
  run.step = opsSteps(run).length - 1
  run.state = 'won'
  return 'won'
}

function opsFail(run) {
  if (run.state != 'run') return
  let step = opsNow(run)
  run.log.push({ step: step.id, sec: Math.round(run.cur.sec), min: step.min, players: run.cur.players, failed: true })
  run.state = 'lost'
}

// ----- give -----
function opsMissing(run) {
  let step = opsNow(run)
  if (step.kind != 'give') return []
  return opsItems(step, run.n).map(i => [i[0], i[1] - (run.have[i[0]] || 0)]).filter(i => i[1] > 0)
}
// How many of this item are taken
function opsGive(run, item, count) {
  let want = opsMissing(run).filter(i => i[0] == item)[0]
  if (!want) return 0
  let take = Math.max(0, Math.min(count, want[1]))
  if (take) run.have[item] = (run.have[item] || 0) + take
  return take
}

// ----- use -----
function opsUse(run, cache, item, sneaking) {
  let step = opsNow(run)
  if ((step.kind != 'use' && step.kind != 'search') || cache < 0 || cache >= step.caches) return 'no'
  if (run.used.indexOf(cache) >= 0) return 'done'
  if (step.item && item != step.item) return 'item'
  if (step.sneak && !sneaking) return 'sneak'
  run.used.push(cache)
  return step.kind == 'search' && cache >= step.need ? 'empty' : 'ok'
}
// search: the first `need` marks are the true ones (their spots are drawn at random)
const opsFound = run => run.used.filter(i => i < opsNow(run).need).length

// ----- carry -----
const opsLoads = run => Math.ceil(opsNow(run).loads * opsRow(run.n)[1])
function opsPick(run, load, name) {
  if (opsNow(run).kind != 'carry' || load < 0 || load >= opsLoads(run)) return 'no'
  if (run.used.indexOf(load) >= 0) return 'done'
  if (run.carry[name] !== undefined) return 'full'
  run.used.push(load)
  run.carry[name] = load
  return 'ok'
}
// The bearer fell or left: the load is back where it was
function opsDrop(run, name) {
  if (!run.carry || run.carry[name] === undefined) return false
  run.used.splice(run.used.indexOf(run.carry[name]), 1)
  delete run.carry[name]
  return true
}
function opsBring(run, name) {
  if (!run.carry || run.carry[name] === undefined) return false
  delete run.carry[name]
  run.brought++
  return true
}

// ----- hold -----
const OPS_GRIP = 240
const opsGrip = step => step.grip || OPS_GRIP
// The clock stands still while soldiers are in the place, and runs against the group when nobody is there.
function opsHold(run, sec, there, foes) {
  if (there) {
    run.grip = Math.max(0, run.grip - sec)
    if (!foes) run.held += sec
  } else if (run.held > 0) run.grip += sec
  return run.grip < opsGrip(opsNow(run))
}
const opsWaveDue = run => run.wave < opsNow(run).waves && run.held >= run.wave * opsNow(run).sec / opsNow(run).waves

// ----- calm -----
function opsCalm(run, item) {
  let step = opsNow(run)
  if (step.kind != 'calm' || run.calm + run.dead >= run.spawned) return 'no'
  if (item != step.item) return 'item'
  run.calm++
  return 'ok'
}
// more than a third of them killed: nobody listens any more
const opsCalmLost = run => opsNow(run).kind == 'calm' && run.dead * 3 > run.spawned

// ----- limit -----
const opsLeft = run => opsNow(run).limit ? Math.max(0, opsNow(run).limit * 60 - run.cur.sec) : -1

// ----- build -----
function opsBuild(run, block, spot) {
  let step = opsNow(run)
  if (step.kind != 'build' || String(block).slice(-step.block.length) != step.block) return false
  if (run.built.indexOf(spot) >= 0) return false
  run.built.push(spot)
  return true
}
function opsUnbuild(run, spot) {
  let i = run.built.indexOf(spot)
  if (i >= 0) run.built.splice(i, 1)
}

// ----- escort -----
// The straight way home is watched: a quarter of the way, then three quarters, both well aside, and a barrier between them.
// About one and a half times the straight line. side: 1 or -1
function opsRoute(post, cave, side) {
  const dx = post.x - cave.x, dz = post.z - cave.z, d = Math.max(1, Math.hypot(dx, dz)), aside = d * 0.42 * side
  const at = k => ({ dim: post.dim, x: Math.floor(cave.x + dx * k - dz / d * aside), z: Math.floor(cave.z + dz * k + dx / d * aside) })
  return { halt_a: at(0.25), pass: at(0.5), halt_b: at(0.75) }
}
// An ambush once on each stretch, when the first of the wounded is half-way to the next place
function opsAmbushDue(run, left) {
  if (!run.leg) run.leg = left
  return !run.ambushed && left < run.leg / 2
}
// A stretch of escort is under way or still to come
const opsLeads = run => opsSteps(run).slice(run.step).some(step => step.kind == 'escort')
const opsWoundedNeed = step => Math.ceil(step.wounded / 2)
const opsWoundedAlive = run => Math.max(0, opsNow(run).wounded - run.lost)
// After deaths on the way: the escort fails when fewer than half of the wounded are left
const opsEscortLost = run => opsNow(run).kind == 'escort' && opsWoundedAlive(run) < opsWoundedNeed(opsNow(run))

// A player fell during the operation: true when the group has fallen too often
function opsDeath(run) {
  run.deaths++
  return run.deaths >= opsRow(run.n)[4]
}

// facts: { there: a player is at the place, arrived: wounded at the post, guards: soldiers to beat }
function opsDone(run, facts) {
  let step = opsNow(run)
  if (run.state != 'run') return false
  if (step.kind == 'go') return !!facts.there
  if (step.kind == 'give') return opsMissing(run).length == 0
  if (step.kind == 'clear') return run.spawned > 0 && run.dead >= run.spawned
  if (step.kind == 'use') return run.used.length >= step.caches
  if (step.kind == 'build') return run.built.length >= step.count
  if (step.kind == 'escort') return !!facts.there && facts.arrived >= opsWoundedNeed(step)
  if (step.kind == 'hold') return run.held >= step.sec
  if (step.kind == 'carry') return run.brought >= opsLoads(run)
  if (step.kind == 'search') return opsFound(run) >= step.need
  if (step.kind == 'calm') return run.spawned > 0 && run.calm + run.dead >= run.spawned && !opsCalmLost(run)
  return typeof m3Done == 'function' && m3Done(run, facts) // trail, judge, guard, drive: dune_story_m0.js
}

// Effect on the war of Houses, applied to a war state (dune_war_engine.js)
function opsConsequence(st, id, won) {
  let out = OPS[id][won ? 'win' : 'lose']
  Object.keys(out.aim).forEach(h => { st.aim[h] = Math.max(0, Math.min(100, Math.round((st.aim[h] + out.aim[h]) * 100) / 100)) })
  Object.keys(out.pool).forEach(h => { st.pool[h] = Math.max(0, st.pool[h] + out.pool[h]) })
}
