// Rules and data of the quiet raids (docs/MORE_CONTENT.md, addition 8, first slice). No game calls here:
// the game is in dune_raid.js, the other forts and aims in dune_raid_more.js, the checks in tools/test_raid.js. The step clock is opsClock (dune_ops_engine.js).
// A new raid is one entry of DRD_RAIDS, a new answer of the commander one entry of DRD_ANSWERS.
// Positions are relative to the origin of the fort (north west corner, y 0 = the floor); a yaw is the game's (0 = south, +z).

const DRD_EVERY = 10   // ticks between two looks of the guards

// ---------- the place ----------
const DRD_PLACES = {
  bunker: {
    template: 'dune:harkonnen_bunker', size: [21, 9, 20], center: [10, 10],
    // the drain under the back wall, dug when the fort is built
    drain: [[8, 1, 0], [8, 2, 0], [8, 1, 1], [8, 2, 1], [8, 1, 2], [8, 2, 2], [8, 1, 3], [8, 2, 3]],
    caches: [{ at: [5, 1, 10], name: 'west' }, { at: [15, 1, 9], name: 'east' }, { at: [12, 1, 4], name: 'barrel' }],
    // zones of entry, first match wins: [way, x0, y0, z0, x1, y1, z1] (the far corner is left out)
    zones: [['drain', 7.5, 0, 0, 9.5, 3.5, 4], ['gate', 9, 0, 15, 12, 3.5, 20], ['roof', 0, 4, 0, 21, 12, 20], ['breach', 4, 0, 3.5, 17, 4, 15]]
  }
}

// ---------- the guards ----------
// posts: the round (one post: a sentry, turned to "face"); out: the height is the ground's; n: from that many players
// clue: watching him tells that one wrong cache is empty
const DRD_GUARDS = [
  { id: 'gate_w', troop: 'harkonnen_rifleman', posts: [[7, 1, 18]], face: 0, n: 1 },
  { id: 'gate_e', troop: 'harkonnen_rifleman', posts: [[13, 1, 18]], face: 0, n: 1 },
  { id: 'outer', troop: 'harkonnen_trooper', posts: [[-3, 1, -3], [23, 1, -3], [23, 1, 22], [-3, 1, 22]], out: true, n: 1 },
  { id: 'back', troop: 'harkonnen_trooper', posts: [[2, 1, -4], [18, 1, -4]], out: true, n: 1, clue: 1 },
  { id: 'officer', troop: 'harkonnen_overseer', posts: [[10, 1, 10], [6, 1, 7], [14, 1, 12]], n: 1, clue: 2 },
  { id: 'roof', troop: 'harkonnen_rifleman', posts: [[10, 6, 10], [7, 6, 12]], n: 1 },
  { id: 'counter', troop: 'harkonnen_trooper', posts: [[23, 1, 22], [23, 1, -3], [-3, 1, -3], [-3, 1, 22]], out: true, n: 2 },
  { id: 'hall', troop: 'harkonnen_trooper', posts: [[10, 1, 14], [10, 1, 7]], n: 4 },
  { id: 'west', troop: 'harkonnen_rifleman', posts: [[-4, 1, 4], [-4, 1, 16]], out: true, n: 4 },
  { id: 'east', troop: 'harkonnen_rifleman', posts: [[24, 1, 16], [24, 1, 4]], out: true, n: 8 },
  { id: 'roof_e', troop: 'harkonnen_trooper', posts: [[13, 6, 8], [13, 6, 12]], n: 8 }
]

// ---------- the raids ----------
// min: minutes of a first game, as counted in docs/MORE_CONTENT.md; dune_raid_more.js has the other aims
const DRD_RAIDS = {
  orders: {
    item: 'minecraft:paper',
    steps: [{ id: 'approach', min: 2 }, { id: 'scout', min: 5 }, { id: 'copy', min: 3 }, { id: 'exit', min: 3 }]
  }
}

// ---------- what the commander does about the last way in ----------
// move: new round for a guard; add: more guards; bars, lamps: what is put in the fort. Each gives up something.
const DRD_ANSWERS = {
  bars: { after: 'drain', bars: [[8, 1, 1], [8, 2, 1]], move: { back: { posts: [[2, 1, 22], [6, 1, 22]], out: true } } },
  lamps: { after: 'gate', lamps: [[8, 4, 19], [12, 4, 19]], move: { roof: { posts: [[11, 6, 13], [13, 6, 13]] } } },
  roofpair: { after: 'roof', add: [{ id: 'roof_two', troop: 'harkonnen_rifleman', posts: [[12, 6, 6], [7, 6, 6]], n: 1 }],
    move: { back: { posts: [[10, 1, 12], [6, 1, 12]] } } },
  watch: { after: 'breach', add: [{ id: 'wall_two', troop: 'harkonnen_trooper', posts: [[-2, 1, 10], [-2, 1, -2], [22, 1, -2], [22, 1, 10]], out: true, n: 1 }],
    drop: ['gate_e'] }
}
const DRD_NAMES = ['vorr', 'kest', 'ambar']
const DRD_TEMPERS = ['patient', 'proud', 'wary']
const DRD_RETURNS = 3   // successes before another commander takes the fort

// place: where he commands (none: the bunker); first: which of its aims comes first
const drdCommander = (seed, place, first) => ({ name: seed % DRD_NAMES.length, temper: Math.floor(seed / 7) % DRD_TEMPERS.length, won: 0, last: null, seed: seed,
  place: place || 'bunker', first: first || 0, ways: [] })
// A way he has shut is not watched any more
function drdAnswer(com) {
  if (!com.last || drdSealed(com)) return null   // dune_raid_more.js
  const all = drdPlaceOf(com).answers
  return Object.keys(all).filter(id => all[id].after == com.last.way)[0] || null
}
// After a raid: he learns how it was done; a beaten commander leaves after DRD_RETURNS
function drdLearn(com, run, seed) {
  if (run.state != 'won') return com
  const out = { name: com.name, temper: com.temper, seed: com.seed, won: com.won + 1,
    place: drdPlaceId(com), first: com.first || 0, ways: (com.ways || []).concat([run.way || 'breach']),
    last: { way: run.way || 'breach', night: !!run.night, kills: run.kills, alarmed: !!run.alarmed, seal: !!(run.tool && run.tool.id == 'seal' && run.tool.used) } }
  return out.won >= DRD_RETURNS ? drdCommander(seed, DRD_ROUND[(DRD_ROUND.indexOf(out.place) + 1) % DRD_ROUND.length], seed % 3) : out
}
function drdGuards(n, answer, place) {
  const at = place || DRD_PLACES.bunker, a = answer ? at.answers[answer] : null
  let list = at.guards.concat(a && a.add ? a.add : []).filter(g => n >= g.n && !(a && a.drop && a.drop.indexOf(g.id) >= 0))
  return list.map(g => a && a.move && a.move[g.id] ? Object.assign({}, g, { out: false }, a.move[g.id]) : g)
}

// ---------- seeing and hearing ----------
const DRD_SIGHT = { range: 22, crouch: 8, half: 65, close: 3, closeCrouch: 1.5, run: 8, throughWalls: 5, doubt: 30, seen: 100, decay: 8, shout: 6 }
const drdFactor = diff => diff == 'story' ? 0.7 : diff == 'harsh' ? 1.35 : 1

// angle in degrees between where the guard looks and the player
function drdAngle(yaw, dx, dz) {
  if (dx * dx + dz * dz < 0.0001) return 0
  const want = Math.atan2(-dx, dz) * 180 / Math.PI
  let d = Math.abs(want - yaw) % 360
  return d > 180 ? 360 - d : d
}
// What one look gives: 0 = nothing. eye {x,y,z,yaw}, who {x,y,z,crouch,sprint}, env {night,lamps,los,factor}
function drdSense(eye, who, env) {
  const S = DRD_SIGHT, dx = who.x - eye.x, dy = who.y - eye.y, dz = who.z - eye.z
  const d = Math.sqrt(dx * dx + dy * dy + dz * dz)
  const range = (who.crouch ? S.crouch : S.range) * (env.lamps ? 1.2 : env.night ? 0.6 : 1)
  if (who.sprint && d <= (env.los ? S.run : S.throughWalls)) return 30 * env.factor
  if (!env.los || d > range) return 0
  if (d > (who.crouch ? S.closeCrouch : S.close) && drdAngle(eye.yaw, dx, dz) > S.half) return 0
  return (15 + 45 * (1 - d / range)) * (who.crouch ? 0.6 : 1) * env.factor
}

const drdEye = () => ({ m: 0, at: null, full: 0, doubt: false })
// One look of one guard: '' | 'doubt' | 'spotted' | 'shout' | 'lost'
function drdWatch(g, gain, at) {
  const S = DRD_SIGHT
  if (gain > 0) { g.m = Math.min(S.seen, g.m + gain); g.at = at } else if (!g.full) g.m = Math.max(0, g.m - S.decay)
  if (g.full) {
    // he has seen: he shouts after a moment, unless silenced
    g.full++
    if (g.full == S.shout + 1) { g.full = 0; g.m = 60; return 'shout' }
    return ''
  }
  if (g.m >= S.seen) { g.full = 1; g.doubt = true; return 'spotted' }
  if (g.m >= S.doubt && !g.doubt) { g.doubt = true; return 'doubt' }
  if (g.m < S.doubt && g.doubt) { g.doubt = false; return 'lost' }
  return ''
}
// A blow in the back, crouched, on a calm man who has not made the player out: he dies without a cry
function drdSilent(run, g, eye, who) {
  return !!who.crouch && run.alert != 'alarm' && !g.full && drdAngle(eye.yaw, who.x - eye.x, who.z - eye.z) > 90
}

// ---------- the fort ----------
const DRD_ALERT = { search: 60, help: 90, fade: 60, burn: 120, missed: 40, deaths: 3 }
const DRD_HELP = [0, 3, 4, 5, 6, 6, 7, 7, 8]
const drdHelp = (n, diff) => Math.max(2, Math.round(DRD_HELP[Math.max(1, Math.min(8, n))] * drdFactor(diff)))

// more: { place, habit, sealed, short, notes }
function drdStart(id, num, n, diff, seed, answer, more) {
  if (!DRD_RAIDS[id]) return null
  const run = { id: id, num: num, n: n, diff: diff, seed: seed, answer: answer, state: 'run', step: 0, log: [], cur: { sec: 0, players: {} },
    alert: 'calm', since: 0, loud: 0, helped: false, alarmed: false, dead: {}, kills: 0, deaths: 0, way: null, night: false,
    clues: {}, tried: {}, trace: false, copied: false, last: null, place: 'bunker', notes: {}, part: {} }
  Object.assign(run, more || {})
  if (id == 'store') run.store = drdStoreNew(seed)   // dune_raid_more.js
  return run
}
const drdNow = run => DRD_RAIDS[run.id].steps[run.step]
const drdCache = run => run.seed % drdPlaceOf(run).caches.length
// Closes the step: 'next' or 'won'
function drdNext(run, skipped) {
  const step = drdNow(run), entry = { step: step.id, sec: Math.round(run.cur.sec), min: step.min, players: run.cur.players }
  if (skipped) entry.skipped = true
  run.log.push(entry)
  run.cur = { sec: 0, players: {} }
  if (run.step + 1 < DRD_RAIDS[run.id].steps.length) { run.step++; return 'next' }
  run.state = 'won'
  return 'won'
}
function drdLose(run, why) {
  if (run.state != 'run') return
  const step = drdNow(run)
  run.log.push({ step: step.id, sec: Math.round(run.cur.sec), min: step.min, players: run.cur.players, failed: true })
  run.state = 'lost'
  run.why = why
}
// A shout or a shot: everyone knows. True when the alarm begins.
function drdAlarm(run, at) {
  const fresh = run.alert != 'alarm'
  run.alert = 'alarm'
  run.since = 0
  run.alarmed = true
  run.last = at
  return fresh
}
function drdSearch(run, at) {
  if (run.alert != 'calm') { if (run.alert == 'search') run.since = 0; run.last = at; return false }
  run.alert = 'search'
  run.since = 0
  run.last = at
  return true
}
// One second of the fort. seen: a guard perceives a raider. Returns what happens: 'missed', 'help', 'burnt', 'search', 'calm'
function drdSecond(run, seen) {
  const A = DRD_ALERT, out = []
  if (run.state != 'run') return out
  // a dead man who does not come round is missed
  Object.keys(run.dead).forEach(id => {
    const d = run.dead[id]
    if (d.missed) return
    d.sec++
    if (d.sec >= (run.habit == 'pairs' ? A.missed / 2 : A.missed)) { d.missed = true; if (drdSearch(run, d.at)) out.push('missed') }
  })
  if (run.alert == 'calm') return out
  if (run.alert == 'alarm') {
    run.loud++
    run.since = seen ? 0 : run.since + 1
    if (!run.helped && run.loud >= (run.habit == 'horn' || run.card == 'exit' ? A.help / 2 : A.help)) { run.helped = true; out.push('help') }
    if (!run.copied && run.loud >= A.burn) { drdLose(run, DRD_RAIDS[run.id].lost); out.push('burnt'); return out }
    if (run.since >= A.fade) { run.alert = 'search'; run.since = 0; out.push('search') }
    return out
  }
  run.since = seen ? 0 : run.since + 1
  if (run.since >= A.search) { run.alert = 'calm'; run.since = 0; out.push('calm') }
  return out
}
function drdKill(run, id, at) {
  if (run.dead[id]) return
  run.dead[id] = { sec: 0, at: at, missed: false }
  run.kills++
}
// Three falls in the fort lose the raid
function drdDeath(run) {
  run.deaths++
  if (run.deaths < DRD_ALERT.deaths) return false
  drdLose(run, 'deaths')
  return true
}

// ---------- in, the papers, out ----------
// rel: position of a raider from the origin of the fort; '' outside
function drdZone(place, rel) {
  const hit = DRD_PLACES[place].zones.filter(z => rel.x >= z[1] && rel.x < z[4] && rel.y >= z[2] && rel.y < z[5] && rel.z >= z[3] && rel.z < z[6])[0]
  return hit ? hit[0] : ''
}
// A cache tried with what is in the hand: 'ok', 'empty' (a trace is left), 'item', 'sneak', 'done'
function drdUse(run, cache, item, sneaking) {
  if (run.copied) return 'done'
  if (!sneaking) return 'sneak'
  if (item != DRD_RAIDS[run.id].item) return 'item'
  if (cache != drdCache(run)) { run.tried[cache] = true; run.trace = true; return 'empty' }
  run.copied = true
  return 'ok'
}
// What watching this guard teaches: the number of a wrong cache, or -1
function drdClue(run, guard) {
  if (!guard.clue || run.id != 'orders') return -1
  const all = drdPlaceOf(run).caches.length
  const wrong = (drdCache(run) + guard.clue) % all
  run.clues[guard.id] = wrong
  return wrong
}
// a larger fort is left from further
// a second way out planned (dune_raid_plan.js): half as far
const drdOutNeed = run => Math.round(((run.alert == 'alarm' ? 64 : 40) + Math.max(0, Math.round(drdPlaceOf(run).size[0] / 2 - 11))) * (run.card == 'exit' ? 0.5 : 1))
const drdClean = run => !run.alarmed && !run.kills && !run.trace
// solari for each raider: more for the first success against a commander, half as much again for a clean one
const drdPay = (run, first) => Math.round((first ? 150 : 60) * (drdClean(run) ? 1.5 : 1) * (DRD_RAIDS[run.id].prize == 'gold' ? 1.5 : 1))
const drdEstimate = id => DRD_RAIDS[id].steps.reduce((n, s) => n + s.min, 0)
