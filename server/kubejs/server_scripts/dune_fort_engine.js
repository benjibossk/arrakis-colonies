// Forts drawn by players: the rules only, no game call (tools/test_fort_engine.js runs this file alone).
// A fort is a small square of cells (a cell: 2 by 2 blocks) written as a text, one letter a cell, row after row from the north.
// The builder sets pieces for a limited number of points, crosses the fort first, then six squads try six methods on it.
// A squad obeys the same rules as a player: a plate or an eye costs a life, a gate makes it wait, the clock runs.
// The squads are worked out here on the cells, a second at a time: in the game the soldiers only show what happened.
// To add a plan: a row in FRT_PLANS, its texts (frt.p.<id>, frt.how.<id>), and an answer in FRT_ANSWERS (the test checks both).

const FRT = {
  rate: 5,         // solari for a planned minute, like a crossing
  loss: 0.1,       // part of the pay lost with each squad that comes in, down to the half
  time: 75,        // seconds a squad has
  walk: 90,        // seconds a player has
  lives: 3,        // of a player; the third one lost ends the try
  rearm: 5,        // seconds before a plate or an eye can strike again
  grace: 3,        // seconds nothing more happens to someone just hit
  reach: 3,        // cells an eye sees in a straight line
  turn: 2,         // seconds before it turns by a quarter
  shoot: 5,        // cells from which a rifle reaches the water
  shut: 6,         // seconds a gate stays shut
  rest: 15,        // seconds before it can be shut again
  beat: [9, 3],    // nobody keeps the gates: every so many seconds they shut for so many
  keep: 60,        // forts kept for others to attack
  search: 6000     // cells looked at by one search, at most
}
// the letters. cost: in points. most: in one fort. open: one can walk there
const FRT_PIECES = {
  wall: { ch: 'W', cost: 1 },
  rampart: { ch: 'R', cost: 3 },
  plate: { ch: 'p', cost: 2, open: true },
  sand: { ch: 's', cost: 1, open: true },
  eye: { ch: 'e', cost: 4, most: 4 },
  gate: { ch: 'g', cost: 3, most: 3, open: true }
}
const FRT_OPEN = '.EHpsg'
// how the squads think. men, lives, gap: seconds between two of them. fear: what a cell under a plate or an eye is worth to them, in seconds
// charges: walls they can bring down, work: seconds for one. climb: seconds on top of a wall. aim: seconds to fire
const FRT_METHODS = {
  rush: { type: 'harkonnen_trooper', men: 4, lives: 1, gap: 2, fear: 0 },
  scouts: { type: 'brigand', men: 3, lives: 1, gap: 8, fear: 40, wait: true },
  shadow: { type: 'sardaukar', men: 2, lives: 2, gap: 4, fear: 0 },
  ladders: { type: 'corrino_trooper', men: 3, lives: 1, gap: 3, fear: 0, climb: 3 },
  sappers: { type: 'harkonnen_overseer', men: 3, lives: 1, gap: 2, fear: 0, charges: 2, work: 8 },
  rifles: { type: 'harkonnen_rifleman', men: 3, lives: 1, gap: 3, fear: 0, aim: 6 }
}
// the ground: # a rock, E a way in, H the water. min: planned minutes, a guess (walk there and draw, cross, squads and their reports, repairs)
const FRT_PLANS = {
  well: { n: 9, points: 28, pieces: ['wall', 'plate', 'sand'], methods: ['rush', 'scouts', 'rifles'], min: [3, 1, 4, 4],
    ground: ['.........', '....H....', '.........', '.........', '.........', '.........', '.........', '.........', '....E....'] },
  store: { n: 9, points: 36, pieces: ['wall', 'rampart', 'plate', 'sand', 'eye'], methods: ['rush', 'scouts', 'ladders', 'sappers'], min: [3, 1, 5, 6],
    ground: ['.........', '..H......', '.........', '......##.', '......##.', '.........', '.##......', '.........', '......E..'] },
  doors: { n: 11, points: 48, pieces: ['wall', 'rampart', 'plate', 'sand', 'eye', 'gate'], methods: ['rush', 'shadow', 'ladders', 'sappers', 'rifles'], min: [4, 1, 7, 7],
    ground: ['...........', '...........', '.....H.....', '...........', '...........', '..##...##..', '...........', '...........', '...........', '...........', '.E.......E.'] },
  heart: { n: 11, points: 58, pieces: ['wall', 'rampart', 'plate', 'sand', 'eye', 'gate'], methods: ['rush', 'scouts', 'shadow', 'ladders', 'sappers', 'rifles'], min: [5, 1, 8, 9],
    ground: ['.....E.....', '...........', '..#.....#..', '...........', '...........', '.....H.....', '...........', '...........', '..#.....#..', '...........', '.....E.....'] }
}
const FRT_ATTACK_MIN = 4       // planned minutes to take a fort: the walk, a look, two or three tries
// one drawing for each plan which holds against all its squads: what the garrison drew. It opens to attack once one's own fort of that plan has held
const FRT_ANSWERS = {
  well: ['..s.pW...', '...WH.W..', '...W.W...', 's.W.W....', '.WW.sss..', '..ss.W...', '....W.WW.', '...pp....', '...WE....'],
  store: ['...W.....', '..H.es...', '.W.essW.s', '..p..R##.', '.....s##.', '......W..', '.##....e.', '......Ws.', '.....WE.p'],
  doors: ['...........', '.....p.....', '...WsHe....', '....sR.....', '.W..g......', '..##...##..', '.....e.....', '.......e...', '..se.......', '.s.........', '.E.......E.'],
  heart: ['....eE.....', '....ssp....', '..#..e..#..', '.....e.....', '....s......', '....gH.....', '...........', '.....W.....', '..#.....#..', '.....W.....', '....WER....']
}

const frtIds = () => Object.keys(FRT_PLANS)
const frtMinutes = id => FRT_PLANS[id].min.reduce((a, b) => a + b, 0)
const frtPay = (id, fails) => Math.round(frtMinutes(id) * FRT.rate * Math.max(0.5, 1 - FRT.loss * fails))
const frtAttackPay = fails => Math.round(FRT_ATTACK_MIN * FRT.rate * Math.max(0.5, 1 - FRT.loss * fails))
const frtBlank = id => FRT_PLANS[id].ground.join('')
const frtPiece = ch => Object.keys(FRT_PIECES).find(k => FRT_PIECES[k].ch == ch) || null
const frtOpen = ch => FRT_OPEN.indexOf(ch) >= 0
const frtSwap = (grid, i, ch) => grid.slice(0, i) + ch + grid.slice(i + 1)
// A1: the north-west corner; the letter goes east, the number south
const frtCell = (n, i) => 'ABCDEFGHIJK'.charAt(i % n) + (Math.floor(i / n) + 1)
function frtFind(grid, ch) {
  let out = []
  for (let i = 0; i < grid.length; i++) if (grid.charAt(i) == ch) out.push(i)
  return out
}
function frtCost(grid) {
  let sum = 0
  Object.keys(FRT_PIECES).forEach(k => { sum += FRT_PIECES[k].cost * frtFind(grid, FRT_PIECES[k].ch).length })
  return sum
}
// is this text a fort of this plan? (a saved drawing may be older than the plan)
function frtFits(id, grid) {
  let plan = FRT_PLANS[id]
  if (!plan || typeof grid != 'string' || grid.length != plan.n * plan.n || frtCost(grid) > plan.points) return false
  let blank = frtBlank(id)
  for (let i = 0; i < grid.length; i++) {
    let a = grid.charAt(i), b = blank.charAt(i), piece = frtPiece(a)
    if (b != '.' ? a != b : a != '.' && (!piece || plan.pieces.indexOf(piece) < 0)) return false
  }
  return Object.keys(FRT_PIECES).every(k => frtFind(grid, FRT_PIECES[k].ch).length <= (FRT_PIECES[k].most || 999))
}
// one touch: an empty cell takes the piece, a piece is lifted and gives its points back. no: why nothing changes
function frtDraw(id, grid, i, piece) {
  let plan = FRT_PLANS[id], was = grid.charAt(i), it = FRT_PIECES[piece]
  if (frtPiece(was)) return { grid: frtSwap(grid, i, '.'), lift: frtPiece(was) }
  if (was != '.') return { no: 'fixed' }
  if (!it || plan.pieces.indexOf(piece) < 0) return { no: 'piece' }
  if (it.most && frtFind(grid, it.ch).length >= it.most) return { no: 'most' }
  if (frtCost(grid) + it.cost > plan.points) return { no: 'points' }
  return { grid: frtSwap(grid, i, it.ch) }
}
// turn: which side is looked at first (0 to 3): two ways of the same length are not always taken alike
function frtNear(n, i, turn) {
  let c = i % n, r = Math.floor(i / n), out = []
  if (r > 0) out.push(i - n)
  if (c < n - 1) out.push(i + 1)
  if (r < n - 1) out.push(i + n)
  if (c > 0) out.push(i - 1)
  return turn ? out.slice(turn).concat(out.slice(0, turn)) : out
}
const frtFace = (n, i, t) => (Math.floor(t / FRT.turn) + i % n + Math.floor(i / n)) % 4     // 0 north, 1 east, 2 south, 3 west
// cells from one, in a line, as far as one sees. top: the first wall counts, for who stands on it
function frtLine(grid, n, i, face, far, top) {
  let c = i % n, r = Math.floor(i / n), out = [], dc = [0, 1, 0, -1][face], dr = [-1, 0, 1, 0][face]
  for (let k = 1; k <= far; k++) {
    let x = c + dc * k, z = r + dr * k
    if (x < 0 || z < 0 || x >= n || z >= n) break
    let ch = grid.charAt(z * n + x)
    if (!frtOpen(ch)) {
      if (top && ch == 'W') out.push(z * n + x)
      break
    }
    out.push(z * n + x)
  }
  return out
}
// what the eyes see at each of the seconds of their round: seen[second][cell] is the list of the eyes. The last drawings are remembered
const frtSeen = { size: 0, of: {} }
function frtEyes(grid, n) {
  if (frtSeen.of[grid]) return frtSeen.of[grid]
  if (++frtSeen.size > 12) { frtSeen.of = {}; frtSeen.size = 1 }
  let eyes = frtFind(grid, FRT_PIECES.eye.ch), out = []
  for (let t = 0; t < FRT.turn * 4; t++) {
    let seen = {}
    eyes.forEach(i => frtLine(grid, n, i, frtFace(n, i, t), FRT.reach, true).forEach(k => { if (!seen[k]) seen[k] = []; seen[k].push(i) }))
    out.push(seen)
  }
  frtSeen.of[grid] = out
  return out
}
const frtSees = (eyes, t, i) => eyes[t % eyes.length][i] !== undefined
// the eye which strikes who stands there now: like a plate, it needs a while before the next one. armed: { cell of the eye: until when }
const frtStruck = (eyes, t, i, armed) => (eyes[t % eyes.length][i] || []).filter(k => !(armed[k] > t))[0]
// where a rifle can stand: the water in a straight line, two cells off at least
function frtPosts(grid, n) {
  let water = frtFind(grid, 'H')[0], out = {}
  for (let face = 0; face < 4; face++) frtLine(grid, n, water, face, FRT.shoot, false).forEach((i, k) => { if (k >= 1) out[i] = true })
  return out
}

// ---------- the search: the cheapest way in, for one method ----------
// Costs are whole seconds, so that the cells wait in buckets, one a second: each state is looked at once and the search is short.
// A state: the cell, the walls brought down so far, and the second of the round of the eyes for those who mind them.
function frtRoute(grid, n, m, turn) {
  let phases = m.fear ? FRT.turn * 4 : 1, charges = (m.charges || 0) + 1, eyes = m.fear ? frtEyes(grid, n) : null
  let water = frtFind(grid, 'H')[0], posts = m.aim ? frtPosts(grid, n) : null
  let best = {}, from = {}, buckets = [], looked = 0, end = null
  const add = (cost, i, t, used, prev, how) => {
    let key = (i * charges + used) * phases + t % phases
    if (best[key] !== undefined && best[key] <= cost) return
    best[key] = cost
    from[key] = [prev, how]
    if (!buckets[cost]) buckets[cost] = []
    buckets[cost].push([key, i, t, used])
  }
  const fear = (i, t) => !m.fear ? 0 : (grid.charAt(i) == 'p' ? m.fear : 0) + (frtSees(eyes, t, i) ? m.fear : 0)
  let doors = frtFind(grid, 'E')
  if (turn % 2 == 1) doors.reverse()
  doors.forEach(i => add(0, i, 0, 0, null, 'walk'))
  for (let cost = 0; cost < buckets.length && end === null; cost++) {
    let list = buckets[cost] || []
    for (let k = 0; k < list.length; k++) {
      let key = list[k][0], i = list[k][1], t = list[k][2], used = list[k][3]
      if (best[key] != cost) continue
      if (i == water || (posts && posts[i])) { end = key; break }
      if (++looked > FRT.search) return null
      let stay = frtStay(grid.charAt(i), m)
      frtNear(n, i, turn).forEach(j => {
        let ch = grid.charAt(j)
        if (frtOpen(ch)) add(cost + stay + fear(j, t + stay), j, t + stay, used, key, 'walk')
        else if (ch == 'W' && m.climb) add(cost + stay, j, t + stay, used, key, 'climb')
        else if (ch == 'W' && used < charges - 1) add(cost + stay + m.work, j, t + stay + m.work, used + 1, key, 'break')
      })
      if (m.wait) add(cost + 1 + fear(i, t + 1), i, t + 1, used, key, 'wait')
    }
  }
  if (end === null) return null
  let steps = []
  for (let key = end; key !== null; key = from[key][0]) steps.push([Math.floor(Math.floor(key / phases) / charges), from[key][1]])
  return steps.reverse()
}
// seconds spent on a cell before the next one
const frtStay = (ch, m) => ch == 's' ? 2 : ch == 'W' && m.climb ? m.climb : 1
// is there a way on foot, for anyone?
const frtWayIn = (grid, n) => frtRoute(grid, n, {}) !== null

// ---------- a squad ----------
// path: [{ i: the cell, d: seconds there, how }]. way: the cells the builder walked (the shadow follows them)
function frtSquad(id, grid, method, way, turn) {
  let n = FRT_PLANS[id].n, m = FRT_METHODS[method], path = []
  let steps = method == 'shadow' ? (way || []).map(i => [i, 'walk']) : frtRoute(grid, n, m, turn || 0)
  if (!steps || !steps.length) return null
  steps.forEach((x, k) => {
    let i = x[0], how = x[1]
    if (how == 'wait') { path[path.length - 1].d++; return }
    if (how == 'break') { path.push({ i: path[path.length - 1].i, d: m.work, how: 'break', wall: i }); how = 'walk' }
    path.push({ i: i, d: how == 'climb' ? m.climb : frtStay(grid.charAt(i), {}), how: how })
  })
  if (m.aim) path.push({ i: path[path.length - 1].i, d: m.aim, how: 'aim' })
  let men = []
  for (let k = 0; k < m.men; k++) men.push({ at: -1, left: k * m.gap, lives: m.lives, safe: 0 })
  return { m: method, n: n, grid: grid, path: path, men: men, t: 0, armed: {}, hits: { plate: 0, eye: 0 }, stops: 0, broken: [], over: null }
}
// One second. gates: the shut ones, { cell: true }. Gives what happened: [{ k: what, man, i: cell }]
function frtStep(sq, gates) {
  let out = [], eyes = frtEyes(sq.grid, sq.n), water = frtFind(sq.grid, 'H')[0]
  if (sq.over) return out
  const hit = (man, k, what, i) => {
    if (man.lives <= 0 || man.safe > sq.t) return false
    man.lives--
    man.safe = sq.t + FRT.grace
    sq.hits[what]++
    out.push({ k: what, man: k, i: i, dead: man.lives <= 0 })
    return true
  }
  sq.men.forEach((man, k) => {
    if (man.lives <= 0 || sq.over) return
    if (man.left > 0) {
      let step = sq.path[man.at]
      // a gate shut on the line of fire hides the water
      if (!(step && step.how == 'aim' && frtHidden(sq, step.i, water, gates))) man.left--
    }
    if (man.left <= 0) {
      let next = sq.path[man.at + 1]
      if (!next) { sq.over = 'in'; out.push({ k: 'in', man: k, i: sq.path[man.at].i }); return }
      if (gates && gates[next.i] && man.at >= 0 && sq.path[man.at].i != next.i) { sq.stops++; out.push({ k: 'gate', man: k, i: next.i }) }
      else {
        let done = man.at >= 0 ? sq.path[man.at] : null
        if (done && done.how == 'break' && sq.grid.charAt(done.wall) == 'W') {
          sq.grid = frtSwap(sq.grid, done.wall, '.')
          sq.broken.push(done.wall)
          eyes = frtEyes(sq.grid, sq.n)
          out.push({ k: 'break', man: k, i: done.wall })
        }
        man.at++
        man.left = next.d
        // the first one has brought the wall down: the others walk through
        if (next.how == 'break' && sq.grid.charAt(next.wall) != 'W') man.left = 1
        if (next.how == 'climb') out.push({ k: 'climb', man: k, i: next.i })
        if (next.how == 'walk' && sq.grid.charAt(next.i) == 'p' && !(sq.armed[next.i] > sq.t) && hit(man, k, 'plate', next.i)) sq.armed[next.i] = sq.t + FRT.rearm
      }
    }
    let eye = man.at >= 0 ? frtStruck(eyes, sq.t, sq.path[man.at].i, sq.armed) : undefined
    if (eye !== undefined && hit(man, k, 'eye', sq.path[man.at].i)) sq.armed[eye] = sq.t + FRT.rearm
  })
  sq.t++
  if (!sq.over && sq.men.every(man => man.lives <= 0)) sq.over = 'caught'
  if (!sq.over && sq.t >= FRT.time) sq.over = 'late'
  return out
}
function frtHidden(sq, i, water, gates) {
  if (!gates) return false
  let n = sq.n, dc = Math.sign(water % n - i % n), dr = Math.sign(Math.floor(water / n) - Math.floor(i / n))
  for (let k = i; k != water; k += dc + dr * n) if (gates[k]) return true
  return false
}
// the whole try at once, nobody at the gates
function frtTry(id, grid, method, way, turn) {
  let sq = frtSquad(id, grid, method, way, turn)
  if (!sq) return null
  while (!sq.over) frtStep(sq, null)
  return sq
}
// what a drawing is worth against a method: the first squad that comes in, whichever side it looks at first; null when none does
function frtWeak(id, grid, method, way) {
  for (let turn = 0; turn < 4; turn++) {
    let sq = frtTry(id, grid, method, way, turn)
    if (sq && sq.over == 'in') return sq
  }
  return null
}
// Why it held or not: { key, args, cells }. The cells are shown on the ground; the words must tell the builder what to change
function frtWhy(sq) {
  let n = sq.n, cell = i => frtCell(n, i), secs = String(sq.t)
  if (sq.over == 'caught') return { key: 'held.caught', args: [String(sq.hits.plate), String(sq.hits.eye)], cells: [] }
  if (sq.over == 'late') return { key: 'held.late', args: [String(FRT.time)], cells: [] }
  if (sq.m == 'rifles') {
    let post = sq.path[sq.path.length - 1].i
    return { key: 'lost.rifles', args: [cell(post), secs], cells: [post] }
  }
  if (sq.m == 'sappers' && sq.broken.length) return { key: 'lost.sappers', args: [sq.broken.map(cell).join(', '), secs], cells: sq.broken.slice() }
  let climbs = sq.path.filter(x => x.how == 'climb').map(x => x.i)
  if (climbs.length) return { key: 'lost.ladders', args: [climbs.map(cell).join(', '), secs], cells: climbs.slice(0, 4) }
  // the longest part of their way without a plate: a trap is missing in its middle
  let calm = frtCalm(sq)
  if (sq.m == 'shadow') return { key: 'lost.shadow', args: [String(sq.hits.plate + sq.hits.eye), secs, cell(calm)], cells: [calm] }
  if (sq.m == 'scouts') return { key: sq.hits.plate + sq.hits.eye ? 'lost.scouts_few' : 'lost.scouts', args: [cell(calm), secs], cells: [calm] }
  return { key: 'lost.rush', args: [String(sq.hits.plate + sq.hits.eye), String(sq.men.length), cell(calm)], cells: [calm] }
}
function frtCalm(sq) {
  let best = [0, 0], start = 0, cells = sq.path.map(x => x.i)
  for (let k = 0; k <= cells.length; k++) {
    if (k < cells.length && sq.grid.charAt(cells[k]) != 'p') continue
    if (k - start > best[1] - best[0]) best = [start, k]
    start = k + 1
  }
  return cells[Math.min(cells.length - 1, Math.floor((best[0] + best[1]) / 2))]
}

// ---------- a player on the cells ----------
// The walk of a player: { t, lives, at: cell, last: when it was hit, armed, way, eyed }. Called several times a second.
const frtWalker = () => ({ t: 0, lives: FRT.lives, at: -1, safe: 0, armed: {}, way: [], eyed: 0, over: null })
// i: the cell under them (-1: outside, before the start). low: feet on the floor. shut: the shut gates. Gives what happened, or null
function frtWalk(grid, n, w, i, low, dt, shut) {
  if (w.over) return null
  if (w.at < 0 && i < 0) return null
  w.t += dt
  if (w.t >= FRT.walk) { w.over = 'late'; return 'late' }
  if (i < 0) return null
  // through a wall, over it, or by a leap no legs can do: back to the last good cell
  let ch = grid.charAt(i), jump = w.at < 0 ? (ch == 'E' ? 0 : 99) : Math.max(Math.abs(i % n - w.at % n), Math.abs(Math.floor(i / n) - Math.floor(w.at / n)))
  if (!frtOpen(ch) || jump > 2 || (jump > 0 && w.at >= 0 && !frtJoined(grid, n, w.at, i, shut))) return 'back'
  if (i != w.at) {
    frtBetween(grid, n, w.at, i, shut).forEach(k => { if (w.way[w.way.length - 1] != k) w.way.push(k) })
    w.at = i
  }
  if (ch == 'H') { w.over = 'in'; return 'in' }
  if (w.safe > w.t) { w.eyed = 0; return null }
  let what = null
  if (ch == 'p' && low && !(w.armed[i] > w.t)) { what = 'plate'; w.armed[i] = w.t + FRT.rearm }
  // seen twice running: the edge of a look is forgiven
  let eye = frtStruck(frtEyes(grid, n), Math.floor(w.t), i, w.armed)
  w.eyed = eye !== undefined ? w.eyed + 1 : 0
  if (!what && w.eyed >= 2) { what = 'eye'; w.armed[eye] = w.t + FRT.rearm }
  if (!what) return null
  w.lives--
  w.safe = w.t + FRT.grace
  if (w.lives <= 0) { w.over = 'caught'; return 'out' }
  return what
}
// the cells walked from one to another two cells away at most; empty when walls or a shut gate keep them apart
function frtBetween(grid, n, a, b, shut) {
  if (a < 0 || a == b) return [b]
  let seen = {}, list = [[a, []]]
  seen[a] = true
  for (let k = 0; k < list.length; k++) {
    if (list[k][0] == b) return list[k][1]
    if (list[k][1].length >= 4) continue
    frtNear(n, list[k][0]).forEach(j => {
      if (seen[j] || !frtOpen(grid.charAt(j)) || (shut && shut[j] && j != b)) return
      seen[j] = true
      list.push([j, list[k][1].concat([j])])
    })
  }
  return []
}
const frtJoined = (grid, n, a, b, shut) => frtBetween(grid, n, a, b, shut).length > 0
// the walk of the builder without its loops: a squad does not turn in circles behind them
function frtStraight(way) {
  let out = []
  way.forEach(i => {
    let was = out.indexOf(i)
    if (was >= 0) out = out.slice(0, was)
    out.push(i)
  })
  return out
}
