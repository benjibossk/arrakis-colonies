// priority: -1
// Carthag, the seat of the Harkonnen (docs/LIVING_STORY.md, 5.8). The garrison is supplied from a pad until the pad is
// cut: cut it first, or break the wall while they are few? The script builds its own fort and pad in the sand.
// cut: take the pad from its guard, then the fort, which gets nothing more. breach: powder and a hold at the wall while
// the garrison is small, but the pad keeps feeding it until somebody goes there. buy: pay the pad crew, then the whole
// garrison comes out at once. Holding the pad is standing on it, unharmed or not, with its guard gone.
// Pure rules first, the game side below. op.stage: pad, wall, keep.
const CAR_PAD = 45, CAR_BEAT = 12, CAR_HOLD = 20, CAR_WORK = 30, CAR_THICK = 90, CAR_CROOK = 120, CAR_NEAR = 8
// What a fact does to a second plan: men moved to the pad leave the wall thin, a thick wall keeps fresh hands in the fort,
// a crew that sells twice has already sent part of the pad guard home
const CAR_THIN = 4, CAR_FRESH = 26, CAR_GONE = 4
const carSpots = c => [c, townSpot(c, CAR_PAD)]
// ---------- the fort and the pad ----------
const CAR_HALF = 6, CAR_WALL = 'minecraft:polished_blackstone_bricks'
// The gate faces the pad: one of the four sides
const carFace = c => { const q = townSpot(c, 1); return [Math.round(q.x - c.x), Math.round(q.z - c.z)] }
const carGateAt = (face, i) => [face[0] * CAR_HALF + face[1] * i, face[1] * CAR_HALF + face[0] * i]
function carFort(op) {
  const c = op.site, face = carFace(c), cells = [], gate = [], foot = lndbSquare(CAR_HALF), seen = {}
  const inGate = (a, b) => [-1, 0, 1].some(i => { let q = carGateAt(face, i); return q[0] == a && q[1] == b })
  lndbSquare(CAR_HALF).forEach(f => {
    let a = f[0], b = f[1], edge = Math.max(Math.abs(a), Math.abs(b)) == CAR_HALF
    cells.push([a, 0, b, 'minecraft:polished_deepslate'])
    if (!edge) return
    for (let y = 1; y <= 4; y++) if (!(inGate(a, b) && y < 4)) cells.push([a, y, b, CAR_WALL])
    if ((a + b) % 2 == 0) cells.push([a, 5, b, CAR_WALL])
  })
  // a tower on each corner, above the wall
  Array.from([[-1, -1], [1, -1], [-1, 1], [1, 1]]).forEach(k => lndbSquare(1).forEach(f => {
    let a = k[0] * CAR_HALF + f[0], b = k[1] * CAR_HALF + f[1]
    if (!f[0] && !f[1]) return
    if (Math.max(Math.abs(a), Math.abs(b)) > CAR_HALF && !seen[a + ',' + b]) { seen[a + ',' + b] = true; foot.push([a, b]); cells.push([a, 0, b, CAR_WALL]) }
    for (let y = 1; y <= 6; y++) cells.push([a, y, b, CAR_WALL])
  }))
  Array.from([[-4, -4], [4, -4], [-4, 4], [4, 4]]).forEach(q => cells.push([q[0], 1, q[1], 'minecraft:lantern']))
  cells.push([-3, 1, -3, outpostFlag(op.foe)])
  Array.from([-1, 0, 1]).forEach(i => {
    let q = carGateAt(face, i)
    lndbSteps(cells, q, face, 'minecraft:polished_deepslate')
    // the weak part of the wall: it is what the powder is for
    for (let y = 1; y <= 3; y++) gate.push([q[0], y, q[1], 'minecraft:cracked_polished_blackstone_bricks'])
  })
  return [lndbPiece('fort', c.x, c.z, foot, cells, { main: true }),
    lndbPiece('gate', c.x, c.z, [], gate, { on: 'fort', until: op => op.stage == 'keep' && !!op.phase })]
}
function carPadPiece(op) {
  const at = townSpot(op.site, CAR_PAD), cells = []
  lndbSquare(4).forEach(f => cells.push([f[0], 0, f[1], (!f[0] && Math.abs(f[1]) <= 2) || (!f[1] && Math.abs(f[0]) <= 2) ? 'minecraft:yellow_terracotta' : 'minecraft:polished_deepslate']))
  Array.from([[-4, -4], [4, -4], [-4, 4], [4, 4]]).forEach(q => cells.push([q[0], 1, q[1], 'minecraft:lantern']))
  cells.push([-3, 1, -4, outpostFlag(op.foe)])
  Array.from([[1, 0], [-1, 0], [0, 1], [0, -1]]).forEach(d => Array.from([-1, 0, 1]).forEach(i =>
    lndbSteps(cells, [d[0] * 4 + d[1] * i, d[1] * 4 + d[0] * i], d, 'minecraft:polished_deepslate')))
  return lndbPiece('pad', at.x, at.z, lndbSquare(4), cells, { main: true })
}
const carBuild = op => carFort(op).concat([carPadPiece(op)])
// Once the wall is open or bought, the garrison comes from the yard of the fort and out of its gate
const carSource = (s, op, at) => {
  const fort = op.stage == 'keep' && op.site.lay && op.site.lay.fort
  return fort && !fort.no && at.x == op.site.x && at.z == op.site.z ? { x: op.site.x, z: op.site.z } : landsBeside(s, at, 24)
}

function carBegin(op) {
  op.stock = townSize(op, 16)
  op.cut = op.plan == 'buy'
  op.work = 0
  op.hold = 0
  op.beat = 0
  op.stage = op.plan == 'cut' ? 'pad' : op.plan == 'breach' ? 'wall' : 'keep'
  op.foes = op.plan == 'cut' ? townSize(op, op.fact == 'double' ? 20 : op.fact == 'crook' ? CAR_GONE : 8) : op.plan == 'buy' ? townSize(op, 16) : 0
  op.crook = op.plan == 'buy' && op.fact == 'crook' ? CAR_CROOK : 0
}
const carAlive = op => op.stage == 'pad' ? (op.fact == 'double' ? 8 : 6) : 10
const carNeed = op => op.fact == 'thick' ? CAR_THICK : CAR_WORK
// One second. x: { pad: players on the pad, wall: players at the wall }
function carStep(op, x) {
  const out = []
  if (op.crook > 0 && --op.crook == 0) { op.cut = false; out.push('sold') }
  if (op.stage == 'pad') {
    // the pad is taken once its guard is gone and somebody stands on it
    if (op.foes <= 0 && x.pad > 0 && ++op.hold >= CAR_HOLD) {
      op.cut = true
      op.stage = 'keep'
      op.foes = townSize(op, op.fact == 'thick' ? CAR_FRESH : 20)
      op.regroup = true
      out.push('cut')
    }
  } else {
    if (!op.cut && x.pad > 0) { if (++op.hold >= CAR_HOLD) { op.cut = true; out.push('cut') } }
    else if (!op.cut) op.hold = 0
    if (!op.cut && ++op.beat >= CAR_BEAT && op.stock > 0 && op.foes < 48) { op.beat = 0; op.stock--; op.foes++ }
    if (op.stage == 'wall' && x.wall > 0 && ++op.work >= carNeed(op)) {
      op.stage = 'keep'
      op.foes += townSize(op, op.fact == 'double' ? CAR_THIN : 8)
      out.push('breached')
    }
  }
  if (op.stage == 'keep' && op.foes <= 0 && (op.cut || op.stock <= 0)) return out.concat(['won'])
  if (op.t >= TOWN_LIMIT) return out.concat(['late', 'lost'])
  return out
}

landsLand('carthag', {
  prefix: 'lnd.car', plans: ['cut', 'breach', 'buy'], facts: ['double', 'thick', 'crook'],
  price: { cut: { order: 2, water: 8 }, breach: { order: 2, powder: 16 }, buy: { solari: 48, order: 1 } },
  held: { cut: 14, breach: 11, buy: 13 },
  spots: c => carSpots(c), ways: s => [[s[0], s[1], true]],
  flags: op => carSpots(op.site),
  build: op => carBuild(op),
  source: (s, op, at, from) => carSource(s, op, at),
  alive: op => carAlive(op),
  anchor: op => [op.stage == 'pad' || (op.state != 'fight' && op.plan == 'cut' && !op.phase) ? townSpot(op.site, CAR_PAD) : op.site, op.state == 'fight' ? 'attack' : 'hold'],
  // before the wall is broken the garrison stays behind it
  out: op => op.stage != 'wall',
  second: (s, op, near) => {
    if (!townDay(s, op, near)) return
    let pad = townSpot(op.site, CAR_PAD)
    townTell(s, op, near, 'lnd.car', carStep(op, { pad: near.filter(p => landsOff(p, pad) <= CAR_NEAR).length, wall: near.filter(p => landsOff(p, op.site) <= CAR_NEAR).length }))
    if (op.state != 'fight') return
    near.forEach(p => { if (!op.cut && landsOff(p, pad) < LANDS_SHOWN) landsMark(s, p, pad) })
    fieldBar(s, near, op.stage == 'wall' ? TJ('lnd.car.bar.wall', 'gold', String(op.work), String(carNeed(op)), String(op.foes)) : TJ(op.cut ? 'lnd.car.bar.cut' : 'lnd.car.bar.fed', op.cut ? 'gold' : 'red', String(op.foes), String(op.stock)))
  },
  state: (p, op) => {
    if (!op.phase) return
    let pad = townSpot(op.site, CAR_PAD)
    p.tell(TR('lnd.car.state', op.foes, op.stock, TR('lnd.car.pad.' + (op.cut ? 'cut' : 'open')), Math.floor(pad.x), Math.floor(pad.z)).color('aqua'))
  },
  buttons: (op, add) => add('car_go', 'gold', 'car_go'),
  commands: { car_go: (s, p) => townGo(s, p, 'carthag', 'lnd.car', carBegin) }
})
