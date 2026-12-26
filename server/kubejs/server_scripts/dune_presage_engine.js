// Reading the deep sand: the rules of a field, without the game (tested by tools/test_presage.js). The game is in dune_presage.js.
// A field is 9 x 9 squares, columns A-I from the west, rows 1-9 from the north. Under one square a mass swells with a full
// swell of 8 to 11. A rod answers one number from 0 (silence); the blow comes 14 minus the full swell hours from now.
// The answer depends only on the field and on the square of the rod: a player can check every one by hand.

const PSG = {
  n: 9,
  swell: [8, 9, 10, 11],
  hours: 14,        // hour = hours - swell
  rock: 3,          // an echo that crosses the ridge loses this much
  worm: 6,          // what the worm sounds like on its own row, 1 less for each row away
  reach: 4,         // among sandtrout, a rod farther than this hears nothing
  twin: 2,          // the second mass is this much weaker
  rods: 3,
  free: 3,          // plantings that cost nothing; one more for a group
  wormAt: 6,        // from this planting on, the sand has heard you
  most: 9,
  cut: 0.1, cutMin: 0.5,   // pay lost for each planting beyond the free ones
  rate: 4,          // solari a minute of the plan
  paid: 2,          // fields of one kind that pay, for each player
  rep: 2,
  // of the plan's pay, to each: kept to oneself pays one player more than a shared harvest, and calls the worm
  share: { harvest: 1, warn: 0.6, keep: 1.25 }
}
// min: minutes planned for one field (a guess)
const PSG_KINDS = {
  clear: { min: 10 },
  rock: { min: 15 },
  worm: { min: 15 },
  twins: { min: 20 },
  trout: { min: 15 }
}

// squares between two squares: east-west plus north-south
const psgFar = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by)
const psgLabel = (x, y) => String.fromCharCode(65 + x) + (y + 1)
const psgHour = swell => PSG.hours - swell
// may a rod stand there
const psgOpen = (f, x, y) => x >= 0 && y >= 0 && x < PSG.n && y < PSG.n && !(f.kind == 'rock' && y == f.row)

// what a rod at x, y answers when the mass is under cx, cy with this full swell
function psgRead(f, x, y, cx, cy, swell) {
  let far = psgFar(x, y, cx, cy), v = swell - far
  if (f.kind == 'rock') { if ((y - f.row) * (cy - f.row) < 0) v -= PSG.rock }
  else if (f.kind == 'worm') v = Math.max(v, PSG.worm - Math.abs(y - f.row))
  else if (f.kind == 'twins') v = Math.max(v, swell - PSG.twin - psgFar(x, y, PSG.n - 1 - cx, PSG.n - 1 - cy))
  else if (f.kind == 'trout') { if (far > PSG.reach) v = 0 }
  return Math.max(0, v)
}
const psgAnswer = (f, x, y) => psgRead(f, x, y, f.x, f.y, f.swell)

// every mass the rules allow in a field of this kind: [x, y, swell]
function psgCandidates(f) {
  let out = [], mid = (PSG.n - 1) / 2
  for (let x = 0; x < PSG.n; x++) for (let y = 0; y < PSG.n; y++) {
    // never inside the ridge; twins never share the heart of the field
    if (!psgOpen(f, x, y) || (f.kind == 'twins' && x == mid && y == mid)) continue
    PSG.swell.forEach(s => out.push([x, y, s]))
  }
  return out
}
// the masses which give all these answers: [[x, y, v], ...]
const psgFits = (f, log) => psgCandidates(f).filter(c => log.every(r => psgRead(f, r[0], r[1], c[0], c[1], c[2]) == r[2]))

// Three squares whose answers leave this mass alone, or null: [[x, y], [x, y], [x, y]]
function psgSolve(f) {
  let all = psgCandidates(f), spots = []
  for (let x = 0; x < PSG.n; x++) for (let y = 0; y < PSG.n; y++) if (psgOpen(f, x, y)) spots.push([x, y])
  let others = all.filter(c => c[0] != f.x || c[1] != f.y || c[2] != f.swell)
  if (others.length != all.length - 1) return null
  const same = (list, at) => { let v = psgAnswer(f, at[0], at[1]); return list.filter(c => psgRead(f, at[0], at[1], c[0], c[1], c[2]) == v) }
  let first = spots.map(at => ({ at: at, left: same(others, at) })).sort((a, b) => a.left.length - b.left.length)
  for (let i = 0; i < first.length; i++) {
    let second = spots.map(at => ({ at: at, left: same(first[i].left, at) })).sort((a, b) => a.left.length - b.left.length)
    for (let j = 0; j < second.length; j++) {
      // three different squares: a rod stands on each
      if (second[j].at == first[i].at || second[j].at[0] == first[i].at[0] && second[j].at[1] == first[i].at[1]) continue
      for (let k = 0; k < spots.length; k++) {
        if (spots[k][0] == first[i].at[0] && spots[k][1] == first[i].at[1] || spots[k][0] == second[j].at[0] && spots[k][1] == second[j].at[1]) continue
        if (same(second[j].left, spots[k]).length == 0) return [first[i].at, second[j].at, spots[k]]
      }
    }
  }
  return null
}

// A new field of this kind, one that three rods can read. rnd: a number from 0 to 1
function psgDraw(kind, rnd) {
  const pick = list => list[Math.min(list.length - 1, Math.floor(rnd() * list.length))]
  for (let i = 0; i < 40; i++) {
    let f = { kind: kind, row: kind == 'rock' ? pick([2, 3, 4, 5, 6]) : kind == 'worm' ? pick([1, 2, 3, 4, 5, 6, 7]) : -1 }
    let at = pick(psgCandidates(f))
    f.x = at[0]
    f.y = at[1]
    f.swell = at[2]
    if (psgSolve(f)) return f
  }
  return null
}

// is what the player says good enough for what is done with it. say: { x, y, hour }
function psgRight(f, way, say) {
  if (say.x != f.x || say.y != f.y) return false
  if (way == 'keep') return true
  return way == 'warn' ? Math.abs(say.hour - psgHour(f.swell)) <= 1 : say.hour == psgHour(f.swell)
}
const psgFree = group => PSG.free + (group > 1 ? 1 : 0)
function psgPay(kind, way, plants, group) {
  let extra = Math.max(0, plants - psgFree(group))
  return Math.round(PSG_KINDS[kind].min * PSG.rate * PSG.share[way] * Math.max(PSG.cutMin, 1 - PSG.cut * extra))
}
// the kind of the next field: one that still pays, or any. done: { kind: fields paid }
function psgNext(done, rnd) {
  let all = Object.keys(PSG_KINDS), open = all.filter(k => (done[k] || 0) < PSG.paid)
  let list = open.length ? open : all
  return list[Math.min(list.length - 1, Math.floor(rnd() * list.length))]
}
