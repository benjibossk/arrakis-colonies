// Giedi Prime made again (docs/MORE_CONTENT.md, addition 7): the rules, without a single game call
// (tested by tools/test_giedi.js). The game side is in dune_giedi.js. Five districts, five steps each:
// survey (a deduction), break the hold, take apart (a machine puzzle), plant, settle.
// Every puzzle is drawn from a seed and checked by search: it has a solution, and the survey has one only.

const GDI = {
  radius: 32,       // a district is 64 x 64
  apart: 100,       // blocks between two districts
  near: 80,         // somebody this close: the district lives
  build: 40,        // blocks put in one second while somebody is near
  grow: 40,         // blocks of the forest put every five seconds
  most: 24,         // enemies alive in one district
  pay: 150,         // solari, once per player and district
  heartIron: 8      // ingots the kept heart gives once a day
}
const GDI_ORDER = ['foundry', 'quarters', 'oil', 'yard', 'reserve']
const GDI_TARGETS = ['pump', 'store', 'overseer']
const GDI_STEPS = ['survey', 'hold', 'apart', 'plant', 'settle', 'done']
const GDI_COLORS = ['red', 'orange', 'yellow', 'lime', 'cyan', 'blue', 'purple', 'white', 'brown']
const GDI_GROUNDS = ['gravel', 'clay', 'sandstone', 'moss']
const GDI_GROUND_BLOCK = { gravel: 'minecraft:gravel', clay: 'minecraft:clay', sandstone: 'minecraft:smooth_sandstone', moss: 'minecraft:moss_block' }
const GDI_SAPLINGS = ['oak', 'birch', 'spruce', 'acacia']
const GDI_NAMES = ['newshore', 'windward', 'greenford', 'longwater', 'stillwood', 'firstrain', 'minstrel', 'harbour']
const GDI_GROUPS = {
  freed: { beds: 4, goods: [['minecraft:bread', 24], ['minecraft:white_wool', 8]] },
  caladan: { beds: 3, goods: [['minecraft:cooked_cod', 16], ['minecraft:lantern', 6]] },
  overseers: { beds: 2, goods: [['minecraft:iron_ingot', 16], ['minecraft:paper', 16]] }
}

// rule: how the two sources of the survey are wrong. first: what must be cut first.
// guards: at each of the three posts. oil: black cells to clear and lay with soil. scrap: heaps to carry out.
const GDI_DISTRICTS = {
  foundry: { rule: 'old_map', machine: 'boiler', first: 'pump', captain: true, oil: 16, trees: 8, scrap: 14,
    guards: ['harkonnen_trooper', 'harkonnen_trooper', 'harkonnen_rifleman'] },
  quarters: { rule: 'relations', machine: 'locks', first: 'overseer', captain: false, oil: 12, trees: 12, scrap: 8,
    guards: ['harkonnen_trooper', 'harkonnen_rifleman', 'harkonnen_rifleman', 'harkonnen_overseer'] },
  oil: { rule: 'liar', machine: 'tanks', first: 'store', captain: true, oil: 36, trees: 8, scrap: 10,
    guards: ['harkonnen_rifleman', 'harkonnen_rifleman', 'harkonnen_trooper'] },
  yard: { rule: 'two_wrong', machine: 'shunt', first: 'overseer', captain: true, oil: 20, trees: 8, scrap: 20,
    guards: ['harkonnen_trooper', 'harkonnen_trooper', 'harkonnen_rifleman', 'harkonnen_overseer'] },
  reserve: { rule: 'pairs', machine: 'order', first: 'store', captain: true, oil: 8, trees: 16, scrap: 8,
    guards: ['harkonnen_rifleman', 'harkonnen_trooper', 'harkonnen_overseer', 'sardaukar'] }
}

// ---------- chance ----------
function gdiRand(seed) {
  let x = (Math.floor(Math.abs(seed)) % 2147483646) + 1
  return function () { x = (x * 48271) % 2147483647; return (x - 1) / 2147483646 }
}
const gdiPick = (rnd, list) => list[Math.floor(rnd() * list.length)]
function gdiShuffle(rnd, list) {
  let a = list.slice()
  for (let i = a.length - 1; i > 0; i--) { let j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t }
  return a
}

// ---------- step 1: the survey ----------
// eight posts, each the only one with its three marks: north or south, east or west, lamp lit or dark
const gdiPostProp = (post, prop) => (post >> prop) & 1     // prop 0: 1 = north; 1: 1 = east; 2: 1 = lit
function gdiAllAnswers() {
  let out = []
  for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) for (let c = 0; c < 8; c++) if (a != b && a != c && b != c) out.push([a, b, c])
  return out
}
// is what the source says true of this answer, taken at its word. A clue with "u" compares two places
const gdiSays = (clue, ans) => clue.u === undefined ? gdiPostProp(ans[clue.t], clue.p) == clue.v
  : (gdiPostProp(ans[clue.t], clue.p) == gdiPostProp(ans[clue.u], clue.p)) == (clue.v == 1)
// does the answer fit every statement, read as the district's rule reads them
function gdiFits(rule, clues, ans) {
  if (rule == 'old_map') // the map of the papers was printed upside down: their north is south
    return clues.every(c => (c.src == 'papers' && c.p == 0) ? !gdiSays(c, ans) : gdiSays(c, ans))
  if (rule == 'relations') // all true, but most of it only compares two places
    return clues.every(c => gdiSays(c, ans))
  if (rule == 'liar') // one of the two sources lies in every word, the other in none; what is seen by all is sure
    return ['papers', 'workers'].some(who => clues.every(c => gdiSays(c, ans) == (c.src != who)))
  if (rule == 'two_wrong') // exactly two statements are false
    return clues.filter(c => !gdiSays(c, ans)).length == 2
  // pairs: of each pair, one is true and one is false; what is seen by all is sure
  return clues.every(c => c.src == 'sure' ? gdiSays(c, ans) : c.src != 'papers' || gdiSays(c, ans) != gdiSays(clues[c.mate], ans))
}
const GDI_ANSWERS = gdiAllAnswers()
const gdiSolve = (rule, clues) => GDI_ANSWERS.filter(a => gdiFits(rule, clues, a))
// draws statements that are true or false as the rule wants, until one answer only is left
function gdiSurvey(rule, seed) {
  let rnd = gdiRand(seed)
  for (let tries = 0; tries < 400; tries++) {
    let ans = gdiShuffle(rnd, [0, 1, 2, 3, 4, 5, 6, 7]).slice(0, 3), clues = []
    let say = (src, t, p, truth) => clues.push({ src: src, t: t, p: p, v: truth ? gdiPostProp(ans[t], p) : 1 - gdiPostProp(ans[t], p) })
    let who = () => rnd() < 0.5 ? 'papers' : 'workers'
    let facts = []
    ;[0, 1, 2].forEach(t => [0, 1, 2].forEach(p => facts.push([t, p])))
    facts = gdiShuffle(rnd, facts)
    if (rule == 'old_map') {
      facts.slice(0, 8).forEach(f => { let src = who(); say(src, f[0], f[1], !(src == 'papers' && f[1] == 0)) })
    } else if (rule == 'relations') {
      let pairs = []
      ;[[0, 1], [0, 2], [1, 2]].forEach(q => [0, 1, 2].forEach(p => pairs.push([q[0], q[1], p])))
      gdiShuffle(rnd, pairs).slice(0, 7).forEach(q => clues.push({ src: who(), t: q[0], u: q[1], p: q[2], v: gdiPostProp(ans[q[0]], q[2]) == gdiPostProp(ans[q[1]], q[2]) ? 1 : 0 }))
      facts.slice(0, 3).forEach(f => say(who(), f[0], f[1], true))
    } else if (rule == 'liar') {
      let lies = who()
      facts.slice(0, 8).forEach((f, i) => { let src = i % 2 ? 'workers' : 'papers'; say(src, f[0], f[1], src != lies) })
      say('sure', facts[8][0], facts[8][1], true)
      say('sure', facts[0][0], facts[0][1], true)
    } else if (rule == 'two_wrong') {
      let list = facts.concat(facts.slice(0, 7)), bad = gdiShuffle(rnd, list.map((f, i) => i)).slice(0, 2)
      list.forEach((f, i) => say(who(), f[0], f[1], bad.indexOf(i) < 0))
    } else {
      let list = facts.slice(1).concat(gdiShuffle(rnd, facts).slice(0, 4))
      for (let i = 0; i + 1 < list.length; i += 2) {
        let first = rnd() < 0.5
        say('papers', list[i][0], list[i][1], first)
        say('workers', list[i + 1][0], list[i + 1][1], !first)
        clues[clues.length - 2].mate = clues.length - 1
      }
      say('sure', facts[0][0], facts[0][1], true)
    }
    // stop at the second answer: most draws have several, and this runs inside the game
    let found = 0
    for (let i = 0; i < GDI_ANSWERS.length && found < 2; i++) if (gdiFits(rule, clues, GDI_ANSWERS[i])) found++
    if (found == 1) return { rule: rule, answer: ans, clues: clues }
  }
  return null
}

// ---------- step 3: the machines ----------
// boiler: three gauges 0..8 to empty with four valves; a gauge under 0 or over 8 bursts
const GDI_VALVES = [[2, -1, 0], [0, 2, -1], [-1, 0, 2], [-2, -1, -1]]
// tanks: capacities and what each must hold at the end; a control pours one tank into another
const GDI_TANKS = [{ cap: [12, 7, 5], goal: [6, 6, 0] }, { cap: [16, 9, 7], goal: [8, 8, 0] }, { cap: [10, 7, 3], goal: [5, 5, 0] }]
const GDI_POURS = [[0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1]]
// shunt: cars on the line, two sidings; the train must leave in the order of the numbers
const GDI_MOVES = [['line', 'a'], ['line', 'b'], ['line', 'out'], ['a', 'out'], ['b', 'out'], ['a', 'b'], ['b', 'a']]
const GDI_CARS = 7
// lines of cars that two sidings can sort, none in fewer than 12 moves (searched once, checked again by tools/test_giedi.js)
const GDI_DEALS = [[5, 4, 6, 2, 7, 3, 1], [6, 4, 2, 3, 5, 1, 7], [6, 2, 4, 7, 3, 1, 5], [5, 2, 7, 4, 3, 6, 1], [2, 5, 6, 4, 7, 3, 1], [4, 3, 6, 2, 7, 1, 5], [7, 1, 3, 4, 5, 6, 2], [4, 5, 6, 3, 7, 2, 1], [7, 3, 5, 4, 6, 1, 2], [1, 6, 5, 3, 4, 7, 2], [5, 1, 3, 4, 6, 7, 2], [5, 6, 2, 4, 7, 1, 3], [4, 5, 3, 6, 2, 7, 1], [2, 5, 4, 3, 7, 6, 1], [2, 5, 6, 7, 3, 1, 4], [7, 3, 5, 6, 2, 1, 4]]
const gdiCopy = o => JSON.parse(JSON.stringify(o))
const gdiControls = kind => kind == 'boiler' ? 4 : kind == 'locks' ? 9 : kind == 'tanks' ? 6 : kind == 'shunt' ? 7 : 6

// one pull of a control: { m: the machine after, fault: it broke, done: it stands still, none: nothing moved }
function gdiTurn(machine, k) {
  let m = gdiCopy(machine), out = { m: m, fault: false, done: false, none: false }
  if (k < 0 || k >= gdiControls(m.kind)) { out.none = true; return out }
  m.pulls++
  if (m.kind == 'boiler') {
    let next = m.s.map((g, i) => g + GDI_VALVES[k][i])
    if (next.some(g => g < 0 || g > 8)) out.fault = true
    else m.s = next
    out.done = !out.fault && m.s.every(g => g == 0)
  } else if (m.kind == 'locks') {
    let x = k % 3, y = Math.floor(k / 3)
    ;[[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(d => {
      let i = x + d[0], j = y + d[1]
      if (i >= 0 && i < 3 && j >= 0 && j < 3) m.s[j * 3 + i] = 1 - m.s[j * 3 + i]
    })
    out.done = m.s.every(v => v == 0)
    out.fault = !out.done && m.pulls >= m.most
  } else if (m.kind == 'tanks') {
    let from = GDI_POURS[k][0], to = GDI_POURS[k][1], n = Math.min(m.s[from], m.cap[to] - m.s[to])
    if (n <= 0) { out.none = true; m.pulls--; return out }
    m.s[from] -= n; m.s[to] += n
    out.done = m.s.every((v, i) => v == m.goal[i])
    out.fault = !out.done && m.pulls >= m.most
  } else if (m.kind == 'shunt') {
    let from = GDI_MOVES[k][0], to = GDI_MOVES[k][1], src = m.s[from]
    if (!src.length) { out.none = true; m.pulls--; return out }
    // the line gives its first car, a siding its last one in
    let car = from == 'line' ? src.shift() : src.pop()
    if (to == 'out') {
      if (car != m.s.out + 1) out.fault = true
      else m.s.out = car
    } else m.s[to].push(car)
    out.done = !out.fault && m.s.out == GDI_CARS
  } else {
    if (k != m.order[m.s]) out.fault = true
    else m.s++
    out.done = !out.fault && m.s == m.order.length
  }
  return out
}
// shortest number of pulls that stops the machine, -1 if there is none (the order machine: its length)
function gdiShortest(machine) {
  if (machine.kind == 'order') return machine.order.length - machine.s
  let key = m => JSON.stringify(m.s), start = gdiCopy(machine)
  start.most = 1e9
  let seen = {}, row = [start], depth = 0
  seen[key(start)] = 1
  if (machine.kind == 'shunt' ? start.s.out == GDI_CARS : machine.kind == 'tanks' ? start.s.every((v, i) => v == start.goal[i]) : start.s.every(v => v == 0)) return 0
  while (row.length && depth < 60) {
    let next = []
    depth++
    for (let i = 0; i < row.length; i++) {
      for (let k = 0; k < gdiControls(machine.kind); k++) {
        let t = gdiTurn(row[i], k)
        if (t.fault || t.none) continue
        if (t.done) return depth
        if (!seen[key(t.m)]) { seen[key(t.m)] = 1; next.push(t.m) }
      }
    }
    row = next
  }
  return -1
}
function gdiPermutations(n) {
  if (n == 1) return [[0]]
  let out = []
  gdiPermutations(n - 1).forEach(p => { for (let i = 0; i <= p.length; i++) { let q = p.slice(); q.splice(i, 0, n - 1); out.push(q) } })
  return out
}
// inscriptions: a before b, a right before b, a not first
function gdiHolds(c, order) {
  let a = order.indexOf(c.a), b = order.indexOf(c.b)
  return c.kind == 'before' ? a < b : c.kind == 'right' ? a + 1 == b : a != c.b
}
function gdiOrderClues(rnd, order, all) {
  let pool = []
  for (let a = 0; a < order.length; a++) for (let b = 0; b < order.length; b++) {
    if (a == b) continue
    pool.push({ kind: 'before', a: a, b: b })
    pool.push({ kind: 'right', a: a, b: b })
  }
  for (let a = 0; a < order.length; a++) for (let b = 0; b < order.length; b++) pool.push({ kind: 'notat', a: a, b: b })
  pool = gdiShuffle(rnd, pool.filter(c => gdiHolds(c, order)))
  // only a few of the clues that give a neighbour away
  let right = 0
  pool = pool.filter(c => c.kind != 'right' || ++right <= 2)
  let clues = [], left = all
  for (let i = 0; i < pool.length && left.length > 1; i++) {
    let next = left.filter(o => gdiHolds(pool[i], o))
    if (next.length < left.length) { clues.push(pool[i]); left = next }
  }
  // none that the others already say
  for (let i = clues.length - 1; i >= 0; i--) {
    let rest = clues.slice(0, i).concat(clues.slice(i + 1))
    if (all.filter(o => rest.every(c => gdiHolds(c, o))).length == 1) clues = rest
  }
  return clues
}
function gdiMachine(kind, seed) {
  let rnd = gdiRand(seed)
  if (kind == 'boiler') {
    // walked back from the empty boiler: every state found can be emptied again
    let depth = {}, row = [[0, 0, 0]], d = 0, far = []
    depth['0,0,0'] = 0
    while (row.length) {
      let next = []
      d++
      row.forEach(s => GDI_VALVES.forEach(v => {
        let q = s.map((g, i) => g - v[i]), key = q.join(',')
        if (q.some(g => g < 0 || g > 8) || depth[key] !== undefined) return
        depth[key] = d
        next.push(q)
        if (d >= 9 && d <= 13) far.push(q)
      }))
      row = next
    }
    return { kind: kind, s: gdiPick(rnd, far).slice(), pulls: 0 }
  }
  if (kind == 'locks') {
    // the nine presses are independent: a set of presses has one solution, itself
    let presses = gdiShuffle(rnd, [0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 5 + Math.floor(rnd() * 3))
    let m = { kind: kind, s: [0, 0, 0, 0, 0, 0, 0, 0, 0], pulls: 0, most: 99 }
    presses.forEach(k => { m = gdiTurn(m, k).m })
    m.pulls = 0
    m.most = presses.length * 3
    return m
  }
  if (kind == 'tanks') {
    let t = gdiPick(rnd, GDI_TANKS)
    return { kind: kind, s: [t.cap[0], 0, 0], cap: t.cap.slice(), goal: t.goal.slice(), pulls: 0, most: 40 }
  }
  if (kind == 'shunt') return { kind: kind, s: { line: gdiPick(rnd, GDI_DEALS).slice(), a: [], b: [], out: 0 }, pulls: 0 }
  let all = gdiPermutations(6), order = gdiPick(rnd, all)
  return { kind: kind, s: 0, order: order, clues: gdiOrderClues(rnd, order, all), pulls: 0 }
}

// ---------- step 4: what grows on what ----------
function gdiPlanting(seed) {
  let rnd = gdiRand(seed), all = gdiPermutations(4), map = gdiPick(rnd, all) // map[ground] = sapling
  let pool = []
  for (let g = 0; g < 4; g++) for (let s = 0; s < 4; s++) if (map[g] != s) pool.push({ g: g, s: s })
  pool = gdiShuffle(rnd, pool)
  let clues = [], left = all
  for (let i = 0; i < pool.length && left.length > 1; i++) {
    let next = left.filter(m => m[pool[i].g] != pool[i].s)
    if (next.length < left.length) { clues.push(pool[i]); left = next }
  }
  return { map: map, clues: clues }
}

// ---------- the ground of a district, in blocks from its middle ----------
function gdiLayout(key) {
  let d = GDI_DISTRICTS[key], L = { posts: [], controls: [], cells: [], patches: [], basins: [], scrap: [], plots: [], rail: [] }
  // posts: bit 0 north (z below 0), bit 1 east, bit 2 lamp; a lit post stands on the outer ring
  for (let i = 0; i < 8; i++) {
    let far = i & 4 ? 18 : 9
    L.posts.push([(i & 2 ? 1 : -1) * far, (i & 1 ? -1 : 1) * far])
  }
  L.papers = [-3, -3]
  L.workers = [3, -3]
  let n = gdiControls(d.machine)
  for (let k = 0; k < n; k++) L.controls.push(d.machine == 'locks' ? [-2 + 2 * (k % 3), 2 + 2 * Math.floor(k / 3)] : [-(n - 1) + 2 * k, 4])
  L.heart = [0, -8]
  for (let i = 0; i < d.oil; i++) L.cells.push([-28 + (i % 6), -6 + Math.floor(i / 6) * 2])
  // trees stand three apart to have room to grow; their ground is told by the block beside them
  for (let i = 0; i < d.trees; i++) L.patches.push({ x: 21 + 3 * (i % 3), z: -9 + 3 * Math.floor(i / 3), g: i % 4 })
  ;[[-3, 24], [3, 24], [-3, -24], [3, -24]].forEach(b => L.basins.push(b))
  for (let i = 0; i < d.scrap; i++) L.scrap.push([-9 + (i % 10) * 2, 12 + Math.floor(i / 10) * 2])
  L.plots = [[-28, 20], [20, 20]]      // north-west corner of a plot of 9 x 9
  for (let x = -14; x <= 14; x++) L.rail.push([x, -29])
  return L
}

// ---------- growth ----------
// the trees of the forest of a district: [[x, z, height]], kept clear of everything built
function gdiForest(key, seed) {
  let rnd = gdiRand(seed), L = gdiLayout(key), busy = [], out = []
  L.posts.concat(L.controls, L.cells, L.basins, L.scrap, L.rail, [L.papers, L.workers, L.heart]).forEach(a => busy.push(a))
  L.patches.forEach(a => busy.push([a.x, a.z]))
  L.plots.forEach(a => { for (let i = 0; i < 9; i += 2) for (let j = 0; j < 9; j += 2) busy.push([a[0] + i, a[1] + j]) })
  for (let x = -28; x <= 28; x += 7) for (let z = -28; z <= 28; z += 7) {
    let tx = x + Math.floor(rnd() * 3) - 1, tz = z + Math.floor(rnd() * 3) - 1
    if (!busy.some(b => Math.abs(b[0] - tx) < 4 && Math.abs(b[1] - tz) < 4)) out.push([tx, tz, 3 + Math.floor(rnd() * 3)])
  }
  return out
}
// the famine years cut one tree in three, never in the reserve
const gdiCut = (key, i) => key != 'reserve' && i % 3 == 0

// ---------- the players ----------
const gdiScale = n => 0.4 + 0.6 * Math.max(1, Math.min(8, n))
const gdiFoes = n => n <= 1 ? 1 : n <= 2 ? 1.5 : n <= 4 ? 2.5 : 3.5
const gdiCaptain = n => n <= 1 ? 300 : n <= 2 ? 450 : n <= 4 ? 750 : 900
// the guards of one post once the first post has been cut (right: the right one came first)
function gdiGuards(key, n, right) {
  let d = GDI_DISTRICTS[key], want = Math.round(d.guards.length * gdiFoes(n)), out = []
  if (right === true) want = Math.ceil(want / 2)
  for (let i = 0; i < Math.min(want, GDI.most / 3); i++) out.push(d.guards[i % d.guards.length])
  return out
}
// what a group asks: [[item, count]]
function gdiNeeds(group, n, choice) {
  let more = gdiScale(n) * (choice == 'heart' ? 1.5 : 1)
  return GDI_GROUPS[group].goods.map(g => [g[0], Math.ceil(g[1] * more)])
}
// the districts that bear a forest, and whether it is enough for the veterans of Gammu
const gdiForests = districts => GDI_ORDER.filter(k => districts[k] && districts[k].step == 'done' && districts[k].choice == 'apart')
