// More quiet raids: two more forts, four more aims, and the habits a commander learns to answer (docs/MORE_CONTENT.md, addition 8).
// Data and pure rules only, like dune_raid_engine.js that it completes; the game is in dune_raid.js, the checks in tools/test_raid.js.
// An aim is one entry of DRD_RAIDS, a place one entry of DRD_PLACES with the points its aims need.

// ---------- the places ----------
// aims: played in turn against one commander, never the same twice; talk: guards who know a word of the password;
// key: who carries the key of the cells; cells: hatches in the floor, "front" where the food bearer stops;
// slack: whom each habit may take away (first one the other answer does not use); seal: bars that shut a way used twice
Object.assign(DRD_PLACES.bunker, {
  aims: ['orders', 'steal', 'capture'], guards: DRD_GUARDS, answers: DRD_ANSWERS, chests: [], lampZ: 14,
  talk: ['gate_w', 'back', 'officer'], vault: [15, 1, 9], listener: { posts: [[-5, 1, 10]], face: 90, out: true },
  slack: { listener: ['outer', 'gate_e'], pairs: ['outer', 'gate_e'], horn: ['roof', 'outer'], wary: ['gate_e', 'outer'] },
  seal: { gate: [[9, 1, 15], [10, 1, 15], [11, 1, 15], [9, 2, 15], [10, 2, 15], [11, 2, 15], [9, 3, 15], [10, 3, 15], [11, 3, 15]],
    drain: [[8, 1, 1], [8, 2, 1], [8, 1, 3], [8, 2, 3]], roof: [[6, 5, 4]] }
})
DRD_PLACES.tower = {
  template: 'dune:harkonnen_watchtower', size: [13, 24, 13], center: [6, 6], drain: [], caches: [], lampZ: 9,
  aims: ['free', 'steal'], chests: [[3, 1, 6], [9, 1, 6], [3, 17, 5], [9, 17, 6]],
  zones: [['roof', 0, 15.5, 0, 13, 26, 13], ['gate', 4.5, 0, 8, 8, 4, 12], ['breach', 3, 0, 3, 10, 15.5, 9]],
  guards: [
    { id: 'gate_w', troop: 'harkonnen_rifleman', posts: [[3, 1, 13]], face: 0, out: true, n: 1 },
    { id: 'gate_e', troop: 'harkonnen_rifleman', posts: [[9, 1, 13]], face: 0, out: true, n: 1 },
    { id: 'outer', troop: 'harkonnen_trooper', posts: [[-4, 1, -4], [16, 1, -4], [16, 1, 16], [-4, 1, 16]], out: true, n: 1 },
    { id: 'back', troop: 'harkonnen_trooper', posts: [[2, 1, -4], [11, 1, -4]], out: true, n: 1 },
    { id: 'officer', troop: 'harkonnen_overseer', posts: [[5, 8, 7], [7, 8, 7]], n: 1, note: 'first' },
    { id: 'roof', troop: 'harkonnen_rifleman', posts: [[3, 17, 7], [8, 17, 6]], n: 1, note: 'top' },
    { id: 'counter', troop: 'harkonnen_trooper', posts: [[16, 1, 16], [16, 1, -4], [-4, 1, -4], [-4, 1, 16]], out: true, n: 2 },
    { id: 'hall', troop: 'harkonnen_trooper', posts: [[6, 1, 7]], face: 0, n: 4, note: 'foot' },
    { id: 'west', troop: 'harkonnen_rifleman', posts: [[-6, 1, 1], [-6, 1, 11]], out: true, n: 4 },
    { id: 'east', troop: 'harkonnen_rifleman', posts: [[18, 1, 11], [18, 1, 1]], out: true, n: 8 },
    { id: 'roof_e', troop: 'harkonnen_trooper', posts: [[6, 13, 7]], face: 0, n: 8, note: 'stairs' }
  ],
  answers: {
    lamps: { after: 'gate', lamps: [[3, 4, 10], [9, 4, 10]], move: { roof: { posts: [[5, 17, 9], [7, 17, 9]] } } },
    roofpair: { after: 'roof', add: [{ id: 'roof_two', troop: 'harkonnen_rifleman', posts: [[6, 17, 3], [6, 17, 9]], n: 1 }],
      move: { back: { posts: [[5, 1, 7], [7, 1, 7]] } } },
    watch: { after: 'breach', add: [{ id: 'wall_two', troop: 'harkonnen_trooper', posts: [[-2, 1, -2], [14, 1, -2], [14, 1, 14], [-2, 1, 14]], out: true, n: 1 }],
      drop: ['gate_e'] }
  },
  talk: ['gate_w', 'back', 'officer'], vault: [9, 17, 6], key: 'officer',
  cells: [{ at: [4, 17, 3], front: [4, 17, 4] }, { at: [8, 17, 3], front: [8, 17, 4] }, { at: [8, 17, 8], front: [8, 17, 9] }], feeder: [6, 17, 7],
  listener: { posts: [[-7, 1, 6]], face: 90, out: true },
  slack: { listener: ['outer', 'gate_e'], pairs: ['outer', 'gate_e'], horn: ['roof', 'outer'], wary: ['gate_e', 'outer'] },
  seal: { gate: [[5, 1, 10], [6, 1, 10], [7, 1, 10], [5, 2, 10], [6, 2, 10], [7, 2, 10], [5, 3, 10], [6, 3, 10], [7, 3, 10]] }
}
DRD_PLACES.fort = {
  template: 'dune:harkonnen_fort', size: [49, 34, 49], center: [24, 24], tol: 5, under: 6, lampZ: 42, caches: [],
  drain: [[18, 1, 2], [18, 2, 2], [18, 1, 3], [18, 2, 3], [18, 1, 4], [18, 2, 4], [18, 1, 5], [18, 2, 5]],
  aims: ['store', 'free', 'capture'], chests: [[12, 1, 36], [14, 1, 36], [16, 14, 14], [16, 14, 13], [38, 1, 33]],
  zones: [['drain', 17.5, 0, 1.5, 19.5, 3.5, 6], ['gate', 21.5, 0, 40, 27.5, 7, 48], ['roof', 0, 8, 0, 49, 40, 49], ['breach', 3, 0, 3, 46, 8, 46]],
  guards: [
    { id: 'gate_w', troop: 'harkonnen_rifleman', posts: [[22, 1, 47]], face: 0, n: 1 },
    { id: 'gate_e', troop: 'harkonnen_rifleman', posts: [[26, 1, 47]], face: 0, n: 1 },
    { id: 'outer', troop: 'harkonnen_trooper', posts: [[-4, 1, -4], [52, 1, -4], [52, 1, 52], [-4, 1, 52]], out: true, n: 1 },
    { id: 'back', troop: 'harkonnen_trooper', posts: [[12, 1, -4], [30, 1, -4]], out: true, n: 1 },
    { id: 'officer', troop: 'harkonnen_overseer', posts: [[16, 1, 15], [27, 1, 15], [24, 1, 19]], n: 1 },
    { id: 'roof', troop: 'harkonnen_rifleman', posts: [[18, 9, 44], [30, 9, 44]], n: 1 },
    { id: 'court', troop: 'harkonnen_trooper', posts: [[18, 1, 27], [31, 1, 27], [31, 1, 34], [18, 1, 34]], n: 1 },
    { id: 'counter', troop: 'harkonnen_trooper', posts: [[52, 1, 52], [52, 1, -4], [-4, 1, -4], [-4, 1, 52]], out: true, n: 2 },
    { id: 'hall', troop: 'harkonnen_trooper', posts: [[24, 1, 24], [24, 1, 21]], n: 4 },
    { id: 'west', troop: 'harkonnen_rifleman', posts: [[-5, 1, 10], [-5, 1, 38]], out: true, n: 4 },
    { id: 'east', troop: 'harkonnen_rifleman', posts: [[53, 1, 38], [53, 1, 10]], out: true, n: 8 },
    { id: 'roof_e', troop: 'harkonnen_trooper', posts: [[28, 9, 43], [20, 9, 43]], n: 8 }
  ],
  answers: {
    bars: { after: 'drain', bars: [[18, 1, 3], [18, 2, 3]], move: { back: { posts: [[14, 1, 52], [20, 1, 52]], out: true } } },
    lamps: { after: 'gate', lamps: [[22, 5, 44], [26, 5, 44]], move: { roof: { posts: [[22, 9, 44], [26, 9, 44]] } } },
    roofpair: { after: 'roof', add: [{ id: 'roof_two', troop: 'harkonnen_rifleman', posts: [[30, 9, 43], [18, 9, 43]], n: 1 }],
      move: { back: { posts: [[21, 1, 29], [27, 1, 29]] } } },
    watch: { after: 'breach', add: [{ id: 'wall_two', troop: 'harkonnen_trooper', posts: [[-2, 1, 40], [-2, 1, -2], [50, 1, -2], [50, 1, 40]], out: true, n: 1 }],
      drop: ['gate_e'] }
  },
  key: 'court', feeder: [24, 1, 38],
  cells: [{ at: [10, 1, 26], front: [11, 1, 26] }, { at: [38, 1, 26], front: [37, 1, 26] }, { at: [35, 1, 31], front: [35, 1, 32] }],
  // the store: nine places in the court, three by three; the smoke over the gate tells the wind
  piles: [20, 24, 28].map(x => [26, 31, 36].map(z => [x, 1, z])).reduce((a, b) => a.concat(b), []), smoke: [24, 12, 46],
  listener: { posts: [[17, 1, 38]], face: 180 },
  slack: { listener: ['outer', 'gate_e'], pairs: ['outer', 'gate_e'], horn: ['roof', 'outer'], wary: ['gate_e', 'outer'] },
  seal: { drain: [[18, 1, 3], [18, 2, 3], [18, 1, 5], [18, 2, 5]],
    gate: [22, 23, 24, 25, 26].map(x => [1, 2, 3, 4, 5].map(y => [x, y, 43])).reduce((a, b) => a.concat(b), []) }
}
const DRD_ROUND = ['bunker', 'fort', 'tower']   // where the next commanders settle

// ---------- the aims ----------
// back: the step played again when what was won is lost; lost: what happens after two minutes of alarm;
// load: a bearer or a companion must get out; min: minutes a first game takes, see docs/MORE_CONTENT.md
Object.assign(DRD_RAIDS.orders, { back: 'copy', lost: 'burnt', load: true, prize: 'plan' })
DRD_RAIDS.steal = { back: 'chest', lost: 'emptied', load: true, heavy: true, prize: 'gold',
  steps: [{ id: 'approach', min: 2 }, { id: 'scout', min: 4 }, { id: 'words', min: 5 }, { id: 'chest', min: 2 }, { id: 'exit', min: 3 }] }
DRD_RAIDS.free = { back: 'cell', lost: 'moved', load: true, escort: 'prisoner', prize: 'friend',
  steps: [{ id: 'approach', min: 2 }, { id: 'scout', min: 4 }, { id: 'key', min: 3 }, { id: 'cell', min: 3 }, { id: 'exit', min: 4 }] }
DRD_RAIDS.capture = { back: 'seize', lost: 'shut', load: true, escort: 'officer', prize: 'known',
  steps: [{ id: 'approach', min: 2 }, { id: 'scout', min: 4 }, { id: 'seize', min: 4 }, { id: 'exit', min: 4 }] }
DRD_RAIDS.store = { back: 'fire', lost: 'doused', load: false, prize: 'short',
  steps: [{ id: 'approach', min: 2 }, { id: 'scout', min: 4 }, { id: 'fire', min: 5 }, { id: 'exit', min: 3 }] }

const drdPlaceId = x => x && x.place || 'bunker'   // forts saved before there were several are bunkers
const drdPlaceOf = x => DRD_PLACES[drdPlaceId(x)]
function drdAim(com) {
  const aims = drdPlaceOf(com).aims
  return aims[(com.won + (com.first || 0)) % aims.length]
}

// ---------- the habits of the raiders, and what he makes of them ----------
// Each one takes a man away somewhere (slack).
//   listener: they come by night: a man sits apart and hears any upright step
//   pairs: they kill: a dead man is missed twice as fast
//   horn: they were heard: help comes twice as fast
//   wary: nobody knew they were there: any wrong try starts a search
function drdHabit(com) {
  const l = com.last
  if (!l) return null
  return l.alarmed ? 'horn' : l.kills >= 3 ? 'pairs' : l.night ? 'listener' : 'wary'
}
// the same way twice running: it is shut, and nobody watches it any more
function drdSealed(com) {
  const w = com.ways || [], way = w[w.length - 1]
  return w.length > 1 && w[w.length - 2] == way && drdPlaceOf(com).seal[way] ? way : null
}
function drdSlack(place, habit, answer) {
  const a = answer ? place.answers[answer] : null
  return place.slack[habit].filter(id => !(a && (a.move && a.move[id] || a.drop && a.drop.indexOf(id) >= 0)))[0]
}
// The whole garrison of a raid
function drdGarrison(run) {
  const place = drdPlaceOf(run)
  let list = drdGuards(run.n, run.answer, place)
  if (run.habit) {
    let off = drdSlack(place, run.habit, run.answer)
    list = list.filter(g => g.id != off)
    if (run.habit == 'listener') list.push(Object.assign({ id: 'listener', troop: 'harkonnen_trooper', nose: true, n: 1 }, place.listener))
  }
  if (run.id == 'free') list.push({ id: 'feeder', troop: 'harkonnen_trooper', posts: [place.feeder, place.cells[drdCell(run)].front], n: 1 })
  return typeof drdPlanGuards == 'function' ? drdPlanGuards(run, list) : list   // dune_raid_plan.js
}
// The men who come at the alarm: half of them when his store has burnt, never more than 24 enemies with the garrison
const drdRelief = run => Math.min(Math.ceil(drdHelp(run.n, run.diff) / (run.short ? 2 : 1)), 24 - drdGarrison(run).length)
const DRD_NOSE = 10   // how far the listener hears a man who is not crouched
const drdNose = (who, d, factor) => !who.crouch && d <= DRD_NOSE ? 30 * factor : 0

// ---------- who did something ----------
// Only those who acted are paid: watched a guard, set foot in the fort, struck, opened, led out
function drdPart(run, name) { (run.part || (run.part = {}))[String(name)] = true }
const drdPaid = run => Object.keys(run.part || {})

// ---------- steal: a password of three words ----------
const DRD_WORDS = ['sand', 'iron', 'ash', 'salt', 'storm', 'lamp']
const DRD_HEAR = { range: 6, sec: 6 }
function drdWords(run) {
  let left = DRD_WORDS.map((w, i) => i), out = [], seed = run.seed
  for (let k = 0; k < 3; k++) { out.push(left.splice(seed % left.length, 1)[0]); seed = Math.floor(seed / 7) + 3 }
  return out
}
// One second near a guard who talks: the number of the word just made out, or -1
function drdListen(run, guard) {
  const k = drdPlaceOf(run).talk.indexOf(guard)
  if (run.id != 'steal' || k < 0) return -1
  const heard = run.heard || (run.heard = {})
  heard[k] = (heard[k] || 0) + 1
  return heard[k] == DRD_HEAR.sec ? k : -1
}
const drdHeard = run => [0, 1, 2].filter(k => (run.heard && run.heard[k] || 0) >= DRD_HEAR.sec)
// One word said to the lock: null, or { ok, right } after the third. The lock tells how many fell in the right place, so it can always be opened.
function drdSay(run, word) {
  if (run.id != 'steal' || run.copied || !(word >= 0 && word < DRD_WORDS.length)) return null
  run.said = (run.said || []).concat([word])
  if (run.said.length < 3) return null
  const want = drdWords(run), right = run.said.filter((w, i) => w == want[i]).length
  run.said = []
  if (right == 3) run.copied = true
  else run.trace = true
  return { ok: right == 3, right: right }
}

// ---------- free: the key, the right hatch ----------
const DRD_CAPTIVES = [{ troop: 'fremen_warrior', house: 'fremen' }, { troop: 'atreides_trooper', house: 'atreides' }, { troop: 'smuggler_trooper', house: 'smugglers' }]
const drdCaptive = run => DRD_CAPTIVES[Math.floor(run.seed / 5) % DRD_CAPTIVES.length]
const drdCell = run => run.seed % drdPlaceOf(run).cells.length
// 'done' | 'key' | 'empty' | 'ok'
function drdHatch(run, i) {
  if (run.copied) return 'done'
  if (!run.key) return 'key'
  if (i != drdCell(run)) { run.trace = true; return 'empty' }
  run.copied = true
  return 'ok'
}

// ---------- store: the wind carries the fire from pile to pile ----------
const DRD_WINDS = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const DRD_POTS = 2          // lights nobody notices at once; the next one raises the alarm
const DRD_SPREAD = 5        // seconds from one pile to the next
const drdNextPile = (i, wind) => {
  const w = DRD_WINDS[wind], x = Math.floor(i / 3) + w[0], z = i % 3 + w[1]
  return x < 0 || x > 2 || z < 0 || z > 2 ? -1 : x * 3 + z
}
const drdUpwind = (i, wind) => drdNextPile(i, wind ^ 1)
// The barrels that must be lit by hand: nothing burns up the wind of them
const drdHeads = store => store.piles.map((p, i) => i).filter(i => {
  const up = drdUpwind(i, store.wind)
  return store.piles[i] == 'b' && (up < 0 || !store.piles[up])
})
// Four or five barrels in two lines, one tent of the wounded at the end of a line
function drdStoreNew(seed) {
  for (let k = 0; k < 4000; k++) {
    let r = (seed + k * 7919) % 1000003, store = { wind: r % 4, piles: [], burn: {}, lit: 0 }
    for (let i = 0; i < 9; i++) { r = (r * 48271 + 11) % 2147483647; store.piles.push(r % 100 < 55 ? 'b' : '') }
    let n = store.piles.filter(p => p).length
    if (n < 4 || n > 5 || drdHeads(store).length != 2) continue
    let ends = store.piles.map((p, i) => i).filter(i => !store.piles[i] && drdUpwind(i, store.wind) >= 0 && store.piles[drdUpwind(i, store.wind)] == 'b' &&
      (drdNextPile(i, store.wind) < 0 || !store.piles[drdNextPile(i, store.wind)]))
    if (!ends.length) continue
    store.piles[ends[seed % ends.length]] = 't'
    return store
  }
  return { wind: 0, piles: ['b', '', '', 'b', 'b', '', 't', 'b', ''], burn: {}, lit: 0 }
}
// A light put to a pile: 'none' | 'burning' | 'lit' | 'seen' (one light too many)
function drdLight(run, i) {
  const st = run.store
  if (!st.piles[i] || st.piles[i] == 'x') return 'none'
  if (st.burn[i] != null) return 'burning'
  st.burn[i] = 0
  st.lit++
  return st.lit > DRD_POTS ? 'seen' : 'lit'
}
// The wounded are woken: their tent goes, the fire stops there
function drdWake(run, i) {
  if (run.store.piles[i] != 't' || run.store.burn[i] != null) return false
  run.store.piles[i] = ''
  return true
}
// One second of fire: the piles that have just burnt down
function drdFire(run) {
  const st = run.store, out = []
  Object.keys(st.burn).forEach(k => {
    const i = Number(k)
    st.burn[i]++
    if (st.burn[i] < DRD_SPREAD) return
    delete st.burn[i]
    if (st.piles[i] == 't') run.trace = run.tents = true
    st.piles[i] = 'x'
    out.push(i)
    const next = drdNextPile(i, st.wind)
    if (next >= 0 && (st.piles[next] == 'b' || st.piles[next] == 't') && st.burn[next] == null) st.burn[next] = 0
  })
  // the tent downwind of the last barrel may still burn: wait for the fire to end
  if (!run.copied && !Object.keys(st.burn).length && st.piles.indexOf('b') < 0) run.copied = true
  return out
}

// ---------- what a step waits for ----------
const drdStepDone = (run, step) => step == 'words' ? drdHeard(run).length == 3 || !!run.copied : step == 'key' ? !!run.key || !!run.copied
  : step == 'copy' || step == 'chest' || step == 'cell' || step == 'seize' || step == 'fire' || step == 'charge' ? !!run.copied : false
// What was won is lost: back to the step that wins it
function drdLost(run) {
  run.copied = false
  // the alarm may be older than what the fort needs to burn everything: a minute is left to win it again
  run.loud = Math.min(run.loud, DRD_ALERT.burn - 60)
  run.step = DRD_RAIDS[run.id].steps.map(x => x.id).indexOf(DRD_RAIDS[run.id].back)
}
