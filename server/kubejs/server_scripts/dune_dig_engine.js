// Excavations: the rules and the site cards. No call to the game here, so tools/test_dig.js plays
// them under Node. The game side is dune_dig.js.
// The digs are an invention of the pack: nothing in the books speaks of excavation.
// This is the camp, which is dug square by square; the field sites and their puzzles are in dune_dig_more.js.

const DIGS = {
  zensunni_camp: {
    side: 8, cell: 3, layers: 3,          // 8 x 8 squares of 3 x 3 blocks, three layers 3 blocks deep
    objects: ['lamp', 'still', 'tablet'], // each in three pieces, evenly spaced on a line, in one layer
    graves: 3,
    slack: 14,                            // openings granted above the least that finds everything
    probes: 6,
    goods: [['minecraft:paper', 4], ['create:iron_sheet', 2], ['minecraft:glass', 2]],   // per restored object
    rooms: ['stores', 'writings'],
    price: 160,                           // solari for one restored object sold
    far: [200, 350]                       // blocks from the player who opens the file
  }
}
// minutes: find, probe and dig belong to the explorer, restore and choose to the other hands (docs/MORE_CONTENT.md)
const DIG_STEPS = [['find', 10], ['probe', 10], ['dig', 30], ['restore', 20], ['choose', 10]]
const DIG_COLS = 'ABCDEFGH'
const DIG_DIRS = []
for (let dc = -2; dc <= 2; dc++) for (let dr = -2; dr <= 2; dr++) if (dc > 0 || (dc == 0 && dr > 0)) DIG_DIRS.push([dc, dr])

function digClampPlayers(n) { return Math.max(1, Math.min(8, Math.round(n) || 1)) }
function digScale(n) { return 0.4 + 0.6 * digClampPlayers(n) }
function digPickOne(list, rnd) { return list[Math.floor(rnd() * list.length)] }
function digShuffle(list, rnd) {
  for (let i = list.length - 1; i > 0; i--) {
    let j = Math.floor(rnd() * (i + 1)), t = list[i]
    list[i] = list[j]; list[j] = t
  }
  return list
}

function digLabel(col, row) { return DIG_COLS.charAt(col) + (row + 1) }
function digParseSquare(sheet, text) {
  let m = /^([a-z])(\d+)$/i.exec(String(text))
  if (!m) return null
  let col = DIG_COLS.indexOf(m[1].toUpperCase()), row = Number(m[2]) - 1
  return col >= 0 && col < sheet.side && row >= 0 && row < sheet.side ? { col: col, row: row } : null
}

// three squares evenly spaced on one line, in any order
function digEven(a, b, c) {
  let l = [a, b, c].slice().sort((x, y) => x.col - y.col || x.row - y.row)
  return l[0].col + l[2].col == 2 * l[1].col && l[0].row + l[2].row == 2 * l[1].row
}

// every triple of one layer that forms such a line must be one object: a join has a single answer
function digUnique(pieces) {
  for (let i = 0; i < pieces.length; i++) for (let j = i + 1; j < pieces.length; j++) for (let k = j + 1; k < pieces.length; k++) {
    let a = pieces[i], b = pieces[j], c = pieces[k]
    if (a.layer != b.layer || b.layer != c.layer || !digEven(a, b, c)) continue
    if (a.obj != b.obj || b.obj != c.obj) return false
  }
  return true
}

function digLayout(sheet, rnd) {
  // two objects share a layer, the third lies in another one: the lines then have to be read
  let depths = digShuffle([1, 2, 3], rnd), layers = digShuffle([depths[0], depths[0], depths[1]], rnd)
  for (let attempt = 0; attempt < 500; attempt++) {
    let pieces = [], used = {}
    let ok = true
    for (let o = 0; ok && o < sheet.objects.length; o++) {
      let placed = false
      for (let t = 0; !placed && t < 200; t++) {
        let c = Math.floor(rnd() * sheet.side), r = Math.floor(rnd() * sheet.side), d = digPickOne(DIG_DIRS, rnd)
        let line = [0, 1, 2].map(k => ({ col: c + d[0] * k, row: r + d[1] * k }))
        if (line.some(s => s.col < 0 || s.col >= sheet.side || s.row < 0 || s.row >= sheet.side || used[digLabel(s.col, s.row)])) continue
        line.forEach(s => { used[digLabel(s.col, s.row)] = 1; pieces.push({ obj: sheet.objects[o], layer: layers[o], col: s.col, row: s.row }) })
        placed = true
      }
      ok = placed
    }
    if (!ok || !digUnique(pieces)) continue
    // piece numbers say nothing about the object they belong to
    digShuffle(pieces, rnd).forEach((p, i) => { p.n = i + 1 })
    let graves = []
    while (graves.length < sheet.graves) {
      let c = Math.floor(rnd() * sheet.side), r = Math.floor(rnd() * sheet.side)
      if (!graves.some(g => g.col == c && g.row == r)) graves.push({ col: c, row: r })
    }
    return { pieces: pieces, graves: graves, budget: pieces.reduce((s, p) => s + p.layer, 0) + sheet.slack }
  }
  return null
}

function digNew(site, n, rnd) {
  let sheet = DIGS[site], lay = digLayout(sheet, rnd)
  return {
    site: site, n: digClampPlayers(n), phase: 'seek', pieces: lay.pieces, graves: lay.graves, budget: lay.budget,
    probes: sheet.probes, open: {}, seen: {}, objects: {}, pick: [], room: null, outcome: null, who: [],
    step: 0, cur: { sec: 0, players: {} }, log: []
  }
}

function digPiece(run, col, row) { return run.pieces.find(p => p.col == col && p.row == row) || null }
function digDepth(run, col, row) { return run.open[digLabel(col, row)] || 0 }
function digGrave(run, col, row) { return run.graves.some(g => g.col == col && g.row == row) }

// squares to the nearest piece still buried in a layer (a diagonal step counts one), -1 when the layer is empty
function digNear(run, col, row, layer) {
  let best = -1
  run.pieces.forEach(p => {
    if (p.layer != layer || p.found) return
    let d = Math.max(Math.abs(p.col - col), Math.abs(p.row - row))
    if (best < 0 || d < best) best = d
  })
  return best
}

function digProbe(run, col, row) {
  if (run.phase != 'dig') return { result: 'closed' }
  if (run.probes <= 0) return { result: 'none' }
  run.probes--
  let near = []
  for (let l = 1; l <= 3; l++) near.push(digNear(run, col, row, l))
  return { result: 'ok', near: near, bones: digGrave(run, col, row) && !run.seen['grave' + digLabel(col, row)] }
}

// One stroke of the brush on a square. props: a fence stands in or beside the square.
// Returns {result, layer, piece, near}; only 'open' spends an opening.
function digStroke(sheet, run, col, row, props) {
  if (run.phase != 'dig') return { result: 'closed' }
  let at = digLabel(col, row), depth = digDepth(run, col, row), layer = depth + 1
  if (depth >= sheet.layers) return { result: 'bottom' }
  if (run.budget <= 0) return { result: 'spent' }
  if (layer == 1 && !props) return { result: 'prop', layer: layer }
  if (layer == 2) {
    // the sealed room: its air needs a way out through a side neighbour already open
    let side = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(d => {
      let c = col + d[0], r = row + d[1]
      return c >= 0 && c < sheet.side && r >= 0 && r < sheet.side && digDepth(run, c, r) >= 1
    })
    if (!side) return { result: 'air', layer: layer }
  }
  let disturbed = false
  if (layer == 3 && digGrave(run, col, row)) {
    if (!run.seen['grave' + at]) { run.seen['grave' + at] = 1; return { result: 'bones', layer: layer } }
    disturbed = true
  }
  run.open[at] = layer
  run.budget--
  let piece = digPiece(run, col, row), here = piece && piece.layer == layer ? piece : null
  if (here) here.found = true
  return { result: 'open', layer: layer, piece: here, near: digNear(run, col, row, layer), grave: disturbed }
}

function digFound(run) { return run.pieces.filter(p => p.found) }
// nothing left to look for, or no way to look
function digOver(run) { return run.budget <= 0 || digFound(run).length == run.pieces.length }
// objects whose three pieces are out of the ground and not yet restored
function digComplete(sheet, run) {
  return sheet.objects.filter(o => !run.objects[o] && run.pieces.filter(p => p.obj == o && p.found).length == 3)
}
function digRestored(run) { return Object.keys(run.objects) }
function digDirt(run) { return digFound(run).filter(p => !p.clean) }

// picks a cleaned piece for the bench; three picks try the join
function digPickPiece(run, n) {
  let p = run.pieces.find(q => q.n == n)
  if (!p || !p.found || !p.clean || run.objects[p.obj] || run.phase != 'restore') return { result: 'no' }
  let i = run.pick.indexOf(n)
  if (i >= 0) { run.pick.splice(i, 1); return { result: 'dropped' } }
  run.pick.push(n)
  if (run.pick.length < 3) return { result: 'picked' }
  let three = run.pick.map(k => run.pieces.find(q => q.n == k))
  if (three[0].obj != three[1].obj || three[1].obj != three[2].obj) { run.pick = []; return { result: 'wrong' } }
  return { result: 'match', obj: three[0].obj }
}

function digGoods(sheet, run) { return sheet.goods.map(g => [g[0], Math.ceil(g[1] * digScale(run.n))]) }

function digJoin(run, obj, layer) {
  run.objects[obj] = layer
  run.pick = []
}

// What each choice pays. Paid once: run.outcome is set by digDecide.
function digReward(sheet, run, choice) {
  let k = digRestored(run).length
  if (!k) return null
  if (choice == 'give') return { rep: { fremen: 6 + 3 * k }, solari: 0, plan: false, lead: true, fake: false }
  if (choice == 'show') return { rep: { fremen: 2, bene_gesserit: 3 + 2 * k }, solari: 0, plan: true, lead: false, fake: false }
  if (choice == 'sell') return { rep: { fremen: -6, smugglers: 4 + 2 * k }, solari: Math.round(sheet.price * k * digScale(run.n)), plan: false, lead: false, fake: true }
  return null
}

function digDecide(sheet, run, choice) {
  if (run.phase != 'restore' || run.outcome) return null
  let reward = digReward(sheet, run, choice)
  if (!reward) return null
  run.outcome = choice
  run.phase = 'done'
  return reward
}

// the steps of a run: a field site brings its own (dune_dig_more.js)
function digSteps(run) { return run.steps || DIG_STEPS }
// the clock counts only while somebody is at work (same idea as dune_ops_engine.js)
function digClock(run, sec, names) {
  if (run.step >= digSteps(run).length || !names.length) return
  run.cur.sec += sec
  names.forEach(n => { run.cur.players[n] = (run.cur.players[n] || 0) + sec })
}
// closes every step up to the one named, which becomes the current one; 'end' closes them all
function digReach(run, id) {
  let target = id == 'end' ? digSteps(run).length : digSteps(run).findIndex(s => s[0] == id)
  let closed = []
  while (run.step < target) {
    let s = digSteps(run)[run.step]
    let entry = { step: s[0], sec: Math.round(run.cur.sec), min: s[1], players: run.cur.players }
    run.log.push(entry); closed.push(entry)
    run.cur = { sec: 0, players: {} }
    run.step++
  }
  return closed
}

// The clue: the camp is due east of a first mark and exactly north-west of a second one. z grows southward.
function digMarks(x, z, rnd) {
  let a = 120 + Math.floor(rnd() * 180), b = 120 + Math.floor(rnd() * 180)
  return { east: { x: x - a, z: z }, northWest: { x: x + b, z: z + b } }
}
function digSolve(marks) { return { x: marks.northWest.x - (marks.northWest.z - marks.east.z), z: marks.east.z } }
