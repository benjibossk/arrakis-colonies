// The excavations of the other worlds: Caladan, Giedi Prime, Kaitain, Salusa Secundus. An invention of the pack.
// One open file at a time: /dune_dig_world start on one of these worlds, two marks to cross, a piece of scenery
// that the pack already draws, a puzzle of its own, then give, show or sell. The ground is written down before the
// site is built and given back when the team has left. Rivals: dune_dig_rivals.js. Halls: dune_dig_museum.js.
// Tested by tools/test_dig_worlds.js.

const DGW_KEY = 'dune_dig_worlds'
const DGW_UNDER = 7          // blocks below the floor that are written down and given back
const DGW_PAD = 9            // side of the floor of a puzzle, east of the scenery
const DGW_NEAR = 40          // nobody closer than this to the edge when the ground comes back
const DGW_ARRIVE = 24
const DGW_BARE = ['minecraft:andesite', 'minecraft:basalt', 'minecraft:black_concrete_powder', 'minecraft:blackstone', 'minecraft:calcite',
  'minecraft:coarse_dirt', 'minecraft:cobbled_deepslate', 'minecraft:deepslate', 'minecraft:diorite', 'minecraft:dirt', 'minecraft:grass_block',
  'minecraft:gravel', 'minecraft:gray_concrete_powder', 'minecraft:moss_block', 'minecraft:mud', 'minecraft:packed_mud', 'minecraft:podzol',
  'minecraft:sand', 'minecraft:smooth_basalt', 'minecraft:stone', 'minecraft:tuff', 'minecraft:white_terracotta']

// size: of the scenery template; give / show / sell: what each choice earns
const DGW_WORLDS = {
  caladan: { dim: 'dune:caladan', template: 'dune:scenery/standing_stones_2', size: [12, 9, 5], floor: 'minecraft:smooth_stone', puzzle: 'lamps', price: 100,
    give: { atreides: 10 }, show: { bene_gesserit: 8 }, sell: { smugglers: 6, atreides: -4 } },
  giedi: { dim: 'dune:giedi_prime', template: 'dune:scenery/slag_heap_1', size: [20, 7, 19], floor: 'minecraft:polished_blackstone', puzzle: 'lockers', price: 110,
    give: { harkonnen: 10 }, show: { bene_gesserit: 8 }, sell: { smugglers: 6, harkonnen: -4 } },
  kaitain: { dim: 'dune:kaitain', template: 'dune:scenery/formal_garden_2', size: [23, 4, 23], floor: 'minecraft:smooth_quartz', puzzle: 'banners', price: 120,
    give: { corrino: 10 }, show: { bene_gesserit: 8 }, sell: { smugglers: 6, corrino: -4 } },
  salusa: { dim: 'dune:salusa_secundus', template: 'dune:scenery/prison_ruin_1', size: [12, 8, 10], floor: 'minecraft:polished_deepslate', puzzle: 'plates', price: 130,
    give: { corrino: 10 }, show: { bene_gesserit: 8 }, sell: { smugglers: 6, corrino: -6 } }
}

// ---------- the four puzzles: no call to the game ----------
// make(rnd) -> state, cells(f) -> [[x, y, z, block]], touch(f, cell) and brush(f, cell) -> null or { say, args, win, lost }
const dgwSame = (a, c) => a[0] == c[0] && a[1] == c[1] && a[2] == c[2]
function dgwMiss(f, say, args) {
  f.tries--
  return f.tries <= 0 ? { lost: true, say: say, args: args } : { say: say, args: args }
}
function dgwShuffle(list, rnd) {
  for (let i = list.length - 1; i > 0; i--) {
    let j = Math.floor(rnd() * (i + 1)), t = list[i]
    list[i] = list[j]
    list[j] = t
  }
  return list
}

// Caladan: a lantern turns itself and its neighbours. All nine lit. The 3 x 3 board has one set of presses for each start.
const DGW_LAMP = i => [1 + 2 * (i % 3), 1, 1 + 2 * Math.floor(i / 3)]
function dgwPress(lit, i) {
  const x = i % 3, z = Math.floor(i / 3)
  ;[[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(d => {
    const a = x + d[0], b = z + d[1]
    if (a >= 0 && a < 3 && b >= 0 && b < 3) lit[b * 3 + a] = 1 - lit[b * 3 + a]
  })
}
const DGW_LAMPS = {
  make: rnd => {
    const lit = [1, 1, 1, 1, 1, 1, 1, 1, 1], presses = dgwShuffle([0, 1, 2, 3, 4, 5, 6, 7, 8], rnd).slice(0, 4 + Math.floor(rnd() * 3))
    presses.forEach(i => dgwPress(lit, i))
    return { lit: lit, tries: 24 }
  },
  cells: f => f.lit.map((v, i) => DGW_LAMP(i).concat([v ? 'minecraft:sea_lantern' : 'minecraft:dark_prismarine'])),
  touch: (f, c) => {
    const i = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(k => dgwSame(DGW_LAMP(k), c) === true)[0]
    if (i === undefined) return null
    dgwPress(f.lit, i)
    if (f.lit.every(v => v == 1)) return { win: true, say: 'lamps.done', args: [] }
    f.tries--
    return f.tries <= 0 ? { lost: true, say: 'lamps.spent', args: [] } : { say: 'lamps.left', args: [f.tries] }
  },
  brush: () => null
}

// Giedi Prime: six plates, exactly two of them true, one locker holds the ledger. Touch reads, brush opens.
const DGW_LOCKER = i => [1 + 3 * (i % 3), 1, 1 + 3 * Math.floor(i / 3)]
// a plate: [kind, a, b] with locker numbers from 0
const DGW_PLATE = (p, x) => p[0] == 'here' ? x == p[1] : p[0] == 'not' ? x != p[1] : p[0] == 'either' ? x == p[1] || x == p[2] : x != p[1] && x != p[2]
const dgwHolds = plates => [0, 1, 2, 3, 4, 5].filter(x => plates.filter(p => DGW_PLATE(p, x) === true).length == 2)
function dgwPlates(rnd) {
  for (let guard = 0; guard < 2000; guard++) {
    let plates = [0, 1, 2, 3, 4, 5].map(() => {
      let kind = ['here', 'not', 'either', 'neither'][Math.floor(rnd() * 4)], two = dgwShuffle([0, 1, 2, 3, 4, 5], rnd)
      return [kind, Math.min(two[0], two[1]), Math.max(two[0], two[1])]
    })
    let words = plates.map(p => p[0] == 'here' || p[0] == 'not' ? p[0] + p[1] : p.join())
    if (dgwHolds(plates).length == 1 && words.every((w, i) => words.indexOf(w) == i)) return plates
  }
  return [['here', 0, 1], ['here', 0, 1], ['here', 1, 2], ['not', 2, 3], ['neither', 0, 3], ['either', 4, 5]]
}
const DGW_LOCKERS = {
  make: rnd => ({ plates: dgwPlates(rnd), shut: [], tries: 2 }),
  cells: f => [0, 1, 2, 3, 4, 5].map(i => DGW_LOCKER(i).concat([f.shut.indexOf(i) >= 0 ? 'minecraft:cracked_polished_blackstone_bricks' : 'minecraft:chiseled_polished_blackstone'])),
  touch: (f, c) => {
    const i = [0, 1, 2, 3, 4, 5].filter(k => dgwSame(DGW_LOCKER(k), c) === true)[0]
    if (i === undefined) return null
    const p = f.plates[i]
    return { say: 'lockers.' + p[0], args: p[0] == 'here' || p[0] == 'not' ? [i + 1, p[1] + 1] : [i + 1, p[1] + 1, p[2] + 1] }
  },
  brush: (f, c) => {
    const i = [0, 1, 2, 3, 4, 5].filter(k => dgwSame(DGW_LOCKER(k), c) === true)[0]
    if (i === undefined || f.shut.indexOf(i) >= 0) return null
    if (dgwHolds(f.plates)[0] == i) return { win: true, say: 'lockers.found', args: [i + 1] }
    f.shut.push(i)
    return dgwMiss(f, 'lockers.empty', [i + 1])
  }
}

// Kaitain: five seats, five banners, the order given by written clues. A seat turns its colour, the lodestone judges.
const DGW_COLOURS = ['red', 'blue', 'green', 'yellow', 'white']
const DGW_SEAT = i => [i * 2, 1, 2]
const DGW_JUDGE = [4, 1, 5]
const DGW_REGISTER = [2, 1, 5]
function dgwPerms(list) {
  if (list.length < 2) return [list]
  let out = []
  list.forEach((v, i) => dgwPerms(list.slice(0, i).concat(list.slice(i + 1))).forEach(q => out.push([v].concat(q))))
  return out
}
// a clue: ['before', a, b] a sits somewhere west of b; ['beside', a, b]; ['apart', a, b] not side by side; ['notat', a, seat]
function dgwClue(c, q) {
  const i = q.indexOf(c[1])
  if (c[0] == 'notat') return i != c[2]
  const j = q.indexOf(c[2])
  return c[0] == 'before' ? i < j : c[0] == 'beside' ? Math.abs(i - j) == 1 : Math.abs(i - j) != 1
}
const dgwOrders = clues => dgwPerms([0, 1, 2, 3, 4]).filter(q => clues.every(c => dgwClue(c, q) === true) === true)
function dgwClues(order, rnd) {
  let all = []
  for (let a = 0; a < 5; a++) {
    for (let b = 0; b < 5; b++) if (a != b) all.push(['before', a, b])
    for (let b = a + 1; b < 5; b++) all.push(['beside', a, b], ['apart', a, b])
    for (let k = 0; k < 5; k++) all.push(['notat', a, k])
  }
  const truths = dgwShuffle(all.filter(c => dgwClue(c, order) === true), rnd)
  let chosen = [], left = 120
  for (let i = 0; i < truths.length && left > 1; i++) {
    let n = dgwOrders(chosen.concat([truths[i]])).length
    if (n >= left) continue
    chosen.push(truths[i])
    left = n
  }
  // no clue that the others already say
  for (let i = chosen.length - 1; i >= 0; i--) {
    let rest = chosen.slice(0, i).concat(chosen.slice(i + 1))
    if (dgwOrders(rest).length == 1) chosen = rest
  }
  return chosen
}
const DGW_BANNERS = {
  make: rnd => {
    const order = dgwShuffle([0, 1, 2, 3, 4], rnd)
    return { clues: dgwClues(order, rnd), seats: [4, 4, 4, 4, 4], tries: 3 }
  },
  cells: f => f.seats.map((c, i) => DGW_SEAT(i).concat(['minecraft:' + DGW_COLOURS[c] + '_concrete']))
    .concat([DGW_JUDGE.concat(['minecraft:lodestone']), DGW_REGISTER.concat(['minecraft:chiseled_quartz_block'])]),
  touch: (f, c) => {
    if (dgwSame(DGW_REGISTER, c)) return { say: 'banners.read', args: [], clues: true }
    if (dgwSame(DGW_JUDGE, c)) {
      if (dgwOrders(f.clues).some(q => q.every((v, i) => f.seats[i] == v) === true)) return { win: true, say: 'banners.right', args: [] }
      return dgwMiss(f, 'banners.wrong', [f.tries - 1])
    }
    const i = [0, 1, 2, 3, 4].filter(k => dgwSame(DGW_SEAT(k), c) === true)[0]
    if (i === undefined) return null
    f.seats[i] = (f.seats[i] + 1) % 5
    return { quiet: true }
  },
  brush: () => null
}

// Salusa: a board of 4 x 4 plates hides four caches. Some plates show how many caches touch them. Brush marks, lodestone judges.
const DGW_CELL = i => [1 + i % 4, 1, 1 + Math.floor(i / 4)]
const DGW_STONE = [6, 1, 2]
const DGW_COUNTS = ['white', 'yellow', 'orange', 'red', 'brown']
const dgwTouching = (a, b) => a != b && Math.abs(a % 4 - b % 4) <= 1 && Math.abs(Math.floor(a / 4) - Math.floor(b / 4)) <= 1
const dgwCount = (caches, i) => caches.filter(k => dgwTouching(i, k) === true).length
function dgwChoices(list, k) {
  if (!k) return [[]]
  let out = []
  for (let i = 0; i <= list.length - k; i++) dgwChoices(list.slice(i + 1), k - 1).forEach(q => out.push([list[i]].concat(q)))
  return out
}
// every way to place the four caches that agrees with what is shown: shown = [[plate, count]]
function dgwFits(shown) {
  const known = shown.map(s => s[0]), hidden = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].filter(i => known.indexOf(i) < 0)
  return dgwChoices(hidden, 4).filter(q => shown.every(s => dgwCount(q, s[0]) == s[1]) === true)
}
const DGW_PLATES = {
  make: rnd => {
    const caches = dgwShuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], rnd).slice(0, 4).sort((a, b) => a - b)
    let shown = dgwShuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].filter(i => caches.indexOf(i) < 0), rnd).map(i => [i, dgwCount(caches, i)])
    // all the safe plates shown leaves the four others: hide what can be hidden with a single answer left
    for (let i = shown.length - 1; i >= 0; i--) {
      let rest = shown.slice(0, i).concat(shown.slice(i + 1))
      if (dgwFits(rest).length == 1) shown = rest
    }
    return { shown: shown, marks: [], tries: 3 }
  },
  cells: f => {
    let out = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map(i => {
      let s = f.shown.filter(q => q[0] == i)[0]
      return DGW_CELL(i).concat([s ? 'minecraft:' + DGW_COUNTS[s[1]] + '_terracotta' : f.marks.indexOf(i) >= 0 ? 'minecraft:raw_gold_block' : 'minecraft:smooth_basalt'])
    })
    return out.concat([DGW_STONE.concat(['minecraft:lodestone'])])
  },
  touch: (f, c) => {
    if (dgwSame(DGW_STONE, c)) {
      let fit = dgwFits(f.shown)[0]
      if (f.marks.length == 4 && fit.every(i => f.marks.indexOf(i) >= 0)) return { win: true, say: 'plates.right', args: [] }
      return f.marks.length != 4 ? { say: 'plates.four', args: [f.marks.length] } : dgwMiss(f, 'plates.wrong', [f.tries - 1])
    }
    const i = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].filter(k => dgwSame(DGW_CELL(k), c) === true)[0]
    if (i === undefined) return null
    const s = f.shown.filter(q => q[0] == i)[0]
    return s ? { say: 'plates.count', args: [s[1]] } : { say: 'plates.blank', args: [] }
  },
  brush: (f, c) => {
    const i = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].filter(k => dgwSame(DGW_CELL(k), c) === true)[0]
    if (i === undefined || f.shown.some(q => q[0] == i)) return null
    const at = f.marks.indexOf(i)
    if (at >= 0) f.marks.splice(at, 1)
    else f.marks.push(i)
    return { say: 'plates.marked', args: [f.marks.length] }
  }
}
const DGW_PUZZLES = { lamps: DGW_LAMPS, lockers: DGW_LOCKERS, banners: DGW_BANNERS, plates: DGW_PLATES }
const dgwRule = run => DGW_PUZZLES[DGW_WORLDS[run.planet].puzzle]
function dgwClueText(c) {
  const colour = i => TR('dgw.colour.' + DGW_COLOURS[i])
  return c[0] == 'notat' ? TR('dgw.clue.notat', colour(c[1]), c[2] + 1) : TR('dgw.clue.' + c[0], colour(c[1]), colour(c[2]))
}

// ---------- the saved file ----------
let dgwData = null, dgwServer = null
const dgwLast = {}                        // name -> tick of the last move: a held button is one move
function dgwLoad(s) {
  if (dgwData == null || dgwServer !== s) {
    try { dgwData = JSON.parse(String(longLoad(s.persistentData, DGW_KEY)) || '{}') } catch (err) { dgwData = {} }
    dgwServer = s
    if (!dgwData.old) dgwData.old = []
    if (!dgwData.done) dgwData.done = {}
  }
  return dgwData
}
function dgwSave(s) { longSave(s.persistentData, DGW_KEY, JSON.stringify(dgwData)) }
const dgwLive = data => !!data.run && data.run.phase != 'done'
const dgwOn = (s, planet) => s.players.filter(p => String(p.level.dimension) === DGW_WORLDS[planet].dim)
const dgwTeam = (s, run) => { let out = []; s.players.forEach(p => { if (run.who.indexOf(String(p.username)) >= 0) out.push(p) }); return out }
function dgwJoin(run, p) { const n = String(p.username); if (run.who.indexOf(n) < 0) run.who.push(n) }
function dgwTell(s, run, text) { s.players.forEach(p => { if (run.who.indexOf(String(p.username)) >= 0 || String(p.level.dimension) === DGW_WORLDS[run.planet].dim) p.tell(text) }) }
const dgwName = planet => TR('dgw.' + planet + '.name')
// the port of the world, that no site may cover
function dgwPort(s, planet) {
  const at = typeof dvStored == 'function' ? dvStored(s, planet) : null
  return at ? { x: at.x, z: at.z } : { x: 0, z: 0 }
}

// ---------- the ground ----------
const dgwBox = planet => { const w = DGW_WORLDS[planet]; return { w: w.size[0] + 1 + DGW_PAD, h: w.size[1] + 2, d: Math.max(w.size[2], DGW_PAD) } }
const dgwCorner = (planet, at) => { const b = dgwBox(planet); return { x: at.x - Math.floor(b.w / 2), z: at.z - Math.floor(b.d / 2) } }
const dgwTemplate = site => 'dune:dig_world_' + site.n
function dgwLoaded(lvl, planet, at) {
  const c = dgwCorner(planet, at), b = dgwBox(planet), src = lvl.getChunkSource()
  for (let cx = c.x >> 4; cx <= (c.x + b.w - 1) >> 4; cx++) for (let cz = c.z >> 4; cz <= (c.z + b.d - 1) >> 4; cz++)
    if (src.getChunkNow(cx, cz) == null) return false
  return true
}
const dgwHeld = (lvl, planet, site) => { const c = dgwCorner(planet, site), b = dgwBox(planet); return dffHeld(lvl, c.x, site.base - DGW_UNDER, c.z, b.w, DGW_UNDER + b.h, b.d) }
function dgwThings(lvl, planet, site) {
  const c = dgwCorner(planet, site), b = dgwBox(planet), src = lvl.getChunkSource()
  let n = 0
  for (let cx = c.x >> 4; cx <= (c.x + b.w - 1) >> 4; cx++) for (let cz = c.z >> 4; cz <= (c.z + b.d - 1) >> 4; cz++) {
    let chunk = src.getChunkNow(cx, cz)
    if (chunk) chunk.getBlockEntities().forEach(pos => {
      const x = pos.getX(), y = pos.getY(), z = pos.getZ()
      if (x >= c.x && x < c.x + b.w && z >= c.z && z < c.z + b.d && y >= site.base - DGW_UNDER && y < site.base + b.h) n++
    })
  }
  return n
}
// the level of the floor if the box suits, else null
function dgwGround(lvl, planet, x, z) {
  const b = dgwBox(planet), c = dgwCorner(planet, { x: x, z: z })
  if (!dgwLoaded(lvl, planet, { x: x, z: z })) return null
  let low = 9999, high = -9999
  for (let dx = 0; dx < b.w; dx++) for (let dz = 0; dz < b.d; dz++) {
    let y = Number(lvl.getHeight($Hauteur.MOTION_BLOCKING_NO_LEAVES, c.x + dx, c.z + dz)) - 1
    low = Math.min(low, y)
    high = Math.max(high, y)
    if (high - low > DGW_UNDER - 1) return null
    if (DGW_BARE.indexOf(String(lvl.getBlock(c.x + dx, y, c.z + dz).id)) < 0) return null
    if ((dx % 8 == 0 || dx == b.w - 1) && (dz % 8 == 0 || dz == b.d - 1) && !greenFree(lvl, c.x + dx, c.z + dz)) return null
  }
  return dgwHeld(lvl, planet, { x: x, z: z, base: high }) ? null : high
}
function dgwSpot(s, from) {
  const port = dgwPort(s, from.planet)
  let a = Math.random() * Math.PI * 2, far = 100 + Math.random() * 100
  let x = Math.floor(from.x + Math.cos(a) * far), z = Math.floor(from.z + Math.sin(a) * far)
  // too near the port: further out, on the side the team stands
  let dx = x - port.x, dz = z - port.z, d = Math.hypot(dx, dz)
  if (d < 160) {
    let k = 160 / Math.max(1, d)
    x = Math.floor(port.x + (d < 1 ? 160 : dx * k))
    z = Math.floor(port.z + (d < 1 ? 0 : dz * k))
  }
  return { x: x, z: z }
}
function dgwCmd(s, planet, text) { s.runCommandSilent(`execute in ${DGW_WORLDS[planet].dim} run ${text}`) }

// ---------- the file ----------
function dgwClueTell(s, run) {
  const m = run.marks
  dgwTell(s, run, TR('dgw.marks', m.east.x, m.east.z, m.northWest.x, m.northWest.z).color('yellow'))
}
function dgwStart(s, p) {
  const data = dgwLoad(s), planet = typeof dvKeyOfDim == 'function' ? dvKeyOfDim(p.level.dimension) : null
  if (!planet || !DGW_WORLDS[planet]) { p.tell(TR('dgw.nowhere').color('gray')); return }
  if (dgwLive(data)) { p.tell(TR('dgw.busy', dgwName(data.run.planet)).color('gray')); return }
  data.n = (data.n || 0) + 1
  const run = { n: data.n, planet: planet, phase: 'clue', who: [String(p.username)], players: typeof frontPlayerCount == 'function' ? frontPlayerCount(s) : 1 }
  data.run = run
  dgwOn(s, planet).forEach(q => dgwJoin(run, q))
  dgwAim(s, run, p)
  dgwTell(s, run, TR('dgw.start', dgwName(planet)).color('gold'))
  dgwTell(s, run, TR('dgw.' + planet + '.story').color('gray'))
  dgwClueTell(s, run)
  dgwSave(s)
}
function dgwAim(s, run, p) {
  const at = dgwSpot(s, { planet: run.planet, x: p.x, z: p.z })
  run.x = at.x
  run.z = at.z
  run.marks = digMarks(at.x, at.z, Math.random)
}
// someone stands near the marks: build there or close by, else the file gives another place
function dgwArrive(s, run, p) {
  const lvl = s.getLevel(DGW_WORLDS[run.planet].dim)
  if (!lvl) return
  let waiting = false
  for (let r = 0; r <= 48; r += 12) for (let k = 0; k < (r ? 8 : 1); k++) {
    let x = run.x + Math.round(Math.cos(k * Math.PI / 4) * r), z = run.z + Math.round(Math.sin(k * Math.PI / 4) * r)
    let port = dgwPort(s, run.planet)
    if (Math.hypot(x - port.x, z - port.z) < 100) continue
    if (!dgwLoaded(lvl, run.planet, { x: x, z: z })) { waiting = true; continue }
    let base = dgwGround(lvl, run.planet, x, z)
    if (base === null) continue
    dgwBuild(s, lvl, run, { x: x, z: z, base: base })
    return
  }
  if (waiting) return
  dgwAim(s, run, p)
  dgwTell(s, run, TR('dgw.moved').color('gray'))
  dgwClueTell(s, run)
  dgwSave(s)
}
function dgwBuild(s, lvl, run, site) {
  const planet = run.planet, w = DGW_WORLDS[planet], b = dgwBox(planet), c = dgwCorner(planet, site), y = site.base, manager = s.getStructureManager()
  site.n = run.n
  manager.getOrCreate(dgwTemplate(site)).fillFromWorld(lvl, new $Pos(c.x, y - DGW_UNDER, c.z), new $Pos(b.w, DGW_UNDER + b.h, b.d), false, null)
  if (manager.save(dgwTemplate(site)) === false) { console.error('[dig] the ground could not be saved, no site'); return }
  run.site = site
  run.phase = 'puzzle'
  dgwSave(s)   // written before the first block changes: a stop in the middle still gives the ground back
  // nobody is walled in
  dgwOn(s, planet).forEach(p => {
    if (p.x >= c.x - 1 && p.x <= c.x + b.w + 1 && p.z >= c.z - 1 && p.z <= c.z + b.d + 1) dgwCmd(s, planet, `tp ${p.username} ${c.x + w.size[0] + 5} ${y + 1} ${c.z + b.d - 1}`)
  })
  dgwCmd(s, planet, `place template ${w.template} ${c.x} ${y} ${c.z}`)
  dgwCmd(s, planet, `fill ${c.x} ${y - DGW_UNDER + 1} ${c.z} ${c.x + b.w - 1} ${y - 1} ${c.z + b.d - 1} minecraft:stone replace minecraft:air`)
  const px = c.x + w.size[0] + 1
  dgwCmd(s, planet, `fill ${px} ${y + 1} ${c.z} ${px + DGW_PAD - 1} ${y + 4} ${c.z + DGW_PAD - 1} minecraft:air`)
  dgwCmd(s, planet, `fill ${px} ${y} ${c.z} ${px + DGW_PAD - 1} ${y} ${c.z + DGW_PAD - 1} ${w.floor}`)
  run.f = dgwRule(run).make(Math.random)
  dgwDraw(lvl, run)
  site.things = dgwThings(lvl, planet, site)
  dgwTell(s, run, TR('dgw.' + planet + '.found').color('gold'))
  dgwHow(s, run)
  dgwTeam(s, run).forEach(p => dgwBrushGift(p))
  dgwSave(s)
}
function dgwBrushGift(p) { if (dvCount(p, 'minecraft:brush') == 0) p.give(Item.of('minecraft:brush')) }
function dgwHow(s, run) {
  dgwTell(s, run, TR('dgw.' + run.planet + '.how').color('yellow'))
  if (DGW_WORLDS[run.planet].puzzle == 'banners') run.f.clues.forEach(c => dgwTell(s, run, dgwClueText(c).color('aqua')))
}
// the corner of the floor of the puzzle
function dgwOrigin(run) {
  const c = dgwCorner(run.planet, run.site)
  return { x: c.x + DGW_WORLDS[run.planet].size[0] + 1, y: run.site.base, z: c.z }
}
function dgwDraw(lvl, run) {
  const o = dgwOrigin(run)
  dgwRule(run).cells(run.f).forEach(k => {
    const x = o.x + k[0], y = o.y + k[1], z = o.z + k[2]
    if (String(lvl.getBlock(x, y, z).id) != k[3]) lvl.setBlock(new $Pos(x, y, z), digState(k[3]), 18)
  })
}
function dgwCellAt(s, level, block) {
  const data = dgwLoad(s), run = data.run
  if (!run || run.phase != 'puzzle' || String(level.dimension) !== DGW_WORLDS[run.planet].dim) return null
  const o = dgwOrigin(run), x = block.x - o.x, y = block.y - o.y, z = block.z - o.z
  return dgwRule(run).cells(run.f).some(k => k[0] == x && k[1] == y && k[2] == z) ? [x, y, z] : null
}
function dgwPlay(s, p, cell, brush) {
  const name = String(p.username), data = dgwLoad(s), run = data.run
  if (dgwLast[name] !== undefined && s.tickCount >= dgwLast[name] && s.tickCount - dgwLast[name] < 5) return
  dgwLast[name] = s.tickCount
  const rule = dgwRule(run), r = brush ? rule.brush(run.f, cell) : rule.touch(run.f, cell)
  if (!r) return
  dgwJoin(run, p)
  dgwDraw(s.getLevel(DGW_WORLDS[run.planet].dim), run)
  soundAt(s.getLevel(DGW_WORLDS[run.planet].dim), p.x, p.y, p.z, brush ? 'minecraft:item.brush.brushing.sand.complete' : 'minecraft:block.stone_button.click_on', 'block', 1, 1)
  if (r.say) dgwTell(s, run, TR.apply(null, ['dgw.' + r.say].concat(r.args)).color(r.args.length ? 'aqua' : 'gray'))
  if (r.clues) run.f.clues.forEach(c => p.tell(dgwClueText(c).color('aqua')))
  if (r.win) {
    run.phase = 'choose'
    dgwTell(s, run, TR('dgw.won').color('green'))
    dgwTeam(s, run).forEach(q => dgwAsk(s, q))
  } else if (r.lost) {
    dgwTell(s, run, TR('dgw.spoiled').color('red'))
    dgwClose(s, data, 'buried')
  }
  dgwSave(s)
}
function dgwAsk(s, p) {
  p.tell(TR('dgw.ask').color('gold'))
  ;[['give', 'green'], ['show', 'aqua'], ['sell', 'red']].forEach(c => dvTellraw(s, p, [dvButton('dgw.button.' + c[0], c[1], '/dune_dig_world ' + c[0])]))
}
// the file is over: its ground waits for the team to leave
function dgwClose(s, data, outcome) {
  const run = data.run
  run.phase = 'done'
  run.outcome = outcome
  if (run.site) data.old.push({ planet: run.planet, x: run.site.x, z: run.site.z, base: run.site.base, n: run.site.n, things: run.site.things || 0 })
}
function dgwChoose(s, p, choice) {
  const data = dgwLoad(s), run = data.run
  if (!dgwLive(data) || run.phase != 'choose' || ['give', 'show', 'sell'].indexOf(choice) < 0) { p.tell(TR('dgw.not_now').color('gray')); return }
  if (digStranger(s, run, p, DGW_WORLDS[run.planet].dim, run.site)) return
  dgwJoin(run, p)
  const w = DGW_WORLDS[run.planet], again = data.done[run.planet] > 0
  let reward = { rep: w[choice], solari: choice == 'sell' ? Math.round(w.price * digScale(run.players)) : 0 }
  if (again) reward = dfmAgain(reward, choice == 'sell' ? w.price : 0, 1, run.players)
  if (typeof dgrCut == 'function') reward = dgrCut(s, 'w:' + run.n, choice, reward)
  data.done[run.planet] = (data.done[run.planet] || 0) + 1
  dgwClose(s, data, choice)
  dgwSave(s)
  digOwe(s, run.who, reward, 'dig_' + choice)
  digHand(s, run.who)
  dgwTell(s, run, TR('dgw.done', String(p.username)).color('gold'))
  if (again) dgwTell(s, run, TR('dgw.again').color('gray'))
  if (typeof eraDeed == 'function') eraDeed(s, 'dig')
  if (typeof dmuEarned == 'function') dmuEarned(s, run.who, run.planet)
}
function dgwStatus(s, p) {
  const data = dgwLoad(s), run = data.run
  if (!dgwLive(data)) {
    p.tell(TR('dgw.none').color('gray'))
    if (DGW_WORLDS[dvKeyOfDim(p.level.dimension)]) dvPick(s, p, [['csl.do.dig_start', '/dune_dig_world start']], 'green')
    return
  }
  p.tell(dgwName(run.planet).color('gold'))
  if (run.phase == 'clue') p.tell(TR('dgw.marks', run.marks.east.x, run.marks.east.z, run.marks.northWest.x, run.marks.northWest.z).color('yellow'))
  if (run.phase == 'puzzle') {
    p.tell(TR('dgw.' + run.planet + '.how').color('yellow'))
    if (DGW_WORLDS[run.planet].puzzle == 'banners') run.f.clues.forEach(c => p.tell(dgwClueText(c).color('aqua')))
    p.tell(TR('dgw.where', run.site.x, run.site.z).color('gray'))
  }
  if (run.phase == 'choose') dgwAsk(s, p)
  dvPick(s, p, [['csl.do.dig_tools', '/dune_dig_world recover'], ['csl.do.leave', '/dune_dig_world leave']], 'gray')
}
// back after a death or a disconnection: the brush, the floor redrawn, the text again
function dgwRecover(s, p) {
  const data = dgwLoad(s), run = data.run
  if (!dgwLive(data)) { p.tell(TR('dgw.none').color('gray')); return }
  if (digStranger(s, run, p, DGW_WORLDS[run.planet].dim, run.site)) return
  dgwJoin(run, p)
  if (run.phase == 'puzzle') {
    dgwBrushGift(p)
    let lvl = s.getLevel(DGW_WORLDS[run.planet].dim)
    if (lvl && dgwLoaded(lvl, run.planet, run.site)) dgwDraw(lvl, run)
  }
  dgwSave(s)
  dgwStatus(s, p)
}
// its team closes it, or anybody once the team is away
function dgwLeave(s, p) {
  const data = dgwLoad(s), run = data.run
  if (!dgwLive(data)) { p.tell(TR('dgw.none').color('gray')); return }
  if (run.who.indexOf(String(p.username)) < 0 && run.who.some(n => playerNamed(s, n))) { p.tell(TR('dgw.not_yours').color('gray')); return }
  dgwTell(s, run, TR('dgw.left', String(p.username)).color('gray'))
  dgwClose(s, data, 'left')
  dgwSave(s)
}
function dgwRestore(s, data) {
  const left = data.old.filter(o => {
    const lvl = s.getLevel(DGW_WORLDS[o.planet].dim)
    if (!lvl) return true
    const b = dgwBox(o.planet), c = dgwCorner(o.planet, o)
    if (dgwOn(s, o.planet).some(p => Math.hypot(p.x - o.x, p.z - o.z) < Math.max(b.w, b.d) / 2 + DGW_NEAR) || !dgwLoaded(lvl, o.planet, o)) return true
    // a claim, a colony or somebody's chest there since: the place is theirs now
    const free = [0, 0.5, 1].every(i => [0, 0.5, 1].every(j => greenFree(lvl, c.x + Math.floor(i * (b.w - 1)), c.z + Math.floor(j * (b.d - 1)))))
    if (free && dgwThings(lvl, o.planet, o) <= o.things && !dgwHeld(lvl, o.planet, o)) dgwCmd(s, o.planet, `place template ${dgwTemplate(o)} ${c.x} ${o.base - DGW_UNDER} ${c.z}`)
    return false
  })
  if (left.length == data.old.length) return
  data.old = left
  dgwSave(s)
}
function dgwTick(s) {
  const data = dgwLoad(s), run = data.run
  if (s.tickCount % 100 == 53 && data.old.length) dgwRestore(s, data)
  if (s.tickCount % 20 != 7 || !dgwLive(data) || run.phase != 'clue') return
  const near = dgwOn(s, run.planet).filter(p => Math.hypot(p.x - run.x, p.z - run.z) <= DGW_ARRIVE)
  if (near.length) {
    dgwJoin(run, near[0])
    dgwArrive(s, run, near[0])
  }
}
function dgwOperator(s, p, what) {
  const data = dgwLoad(s), run = data.run
  if (what == 'reset') {
    if (dgwLive(data)) { dgwClose(s, data, 'left'); dgwSave(s) }
    p.tell('File closed; its ground comes back once you are away.')
    return
  }
  if (!dgwLive(data)) { p.tell('No open file.'); return }
  if (what == 'where') p.tell(`${run.planet} ${run.phase} x=${run.x} z=${run.z}` + (run.site ? ` site=${run.site.x},${run.site.z} y=${run.site.base}` : ''))
  if (what == 'skip') {
    // the ground there is not loaded yet, so its height is unknown: from high up, falling slowly
    if (run.phase == 'clue') {
      dgwCmd(s, run.planet, `effect give ${p.username} minecraft:slow_falling 60 0 true`)
      dgwCmd(s, run.planet, `tp ${p.username} ${run.x} 200 ${run.z}`)
    }
    else if (run.phase == 'puzzle') { run.phase = 'choose'; dgwSave(s); dgwAsk(s, p) }
  }
}

// ---------- hooks ----------
BlockEvents.rightClicked(e => {
  if (!e.player || !e.server || String(e.hand) != 'MAIN_HAND') return
  const cell = dgwCellAt(e.server, e.player.level, e.block)
  if (!cell) return
  dgwPlay(e.server, e.player, cell, String(e.item.id) == 'minecraft:brush')
  e.cancel()
})
BlockEvents.broken(e => {
  if (!e.player || !e.server || !dgwCellAt(e.server, e.player.level, e.block)) return
  e.player.tell(TR('dgw.hands').color('gray'))
  e.cancel()
})
ServerEvents.tick(e => dgwTick(e.server))
ServerEvents.commandRegistry(e => {
  let C = e.commands
  let later = fn => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  let op = x => x.hasPermission(2)
  e.register(C.literal('dune_dig_world').executes(later(dgwStatus))
    .then(C.literal('start').executes(later(dgwStart)))
    .then(C.literal('recover').executes(later(dgwRecover)))
    .then(C.literal('leave').executes(later(dgwLeave)))
    .then(C.literal('give').executes(later((s, p) => dgwChoose(s, p, 'give'))))
    .then(C.literal('show').executes(later((s, p) => dgwChoose(s, p, 'show'))))
    .then(C.literal('sell').executes(later((s, p) => dgwChoose(s, p, 'sell'))))
    .then(C.literal('where').requires(op).executes(later((s, p) => dgwOperator(s, p, 'where'))))
    .then(C.literal('skip').requires(op).executes(later((s, p) => dgwOperator(s, p, 'skip'))))
    .then(C.literal('reset').requires(op).executes(later((s, p) => dgwOperator(s, p, 'reset')))))
})
