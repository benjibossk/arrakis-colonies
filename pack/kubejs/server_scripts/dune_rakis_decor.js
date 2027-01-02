// What the battle of Rakis (dune_fall.js, chapter r) shows behind the lines: the sand the worm is hauled from,
// ringed by water, with its cradle; three launch aprons, a transport on each; the no-ship that takes the worm.
// One piece a second, every box noted by dune_fall.js before it is filled, so the end of the battle takes it all.

// outer ring x0..x1, z0..z1: a curb, two blocks of water, a curb, then the sand (9 x 7). (14,-48) stays free.
const RKD_PEN = { x0: 18, x1: 34, z0: -55, z1: -41 }
const RKD_APRON = { half: 19, z0: -132, z1: -80, gate: 4, ship: -131 }
const RKD_NOSHIP = { x: 66, z: -70 }              // beyond the field of the other chapters: its own chunks
const RKD_CURB = 'minecraft:smooth_sandstone', RKD_POST = 'minecraft:polished_deepslate'

// ---------- the chunks of the no-ship ----------
// held with the field of this chapter only, let go with it
function rkdForce(s, add) {
  if (add) {
    let x = fallLoad(s)
    if (!(x.run ? x.run.ch == 'r' : x.clean.some(job => job[3] > 79))) return
  }
  for (let cx = 5; cx <= 6; cx++) for (let cz = -5; cz <= -3; cz++) fallDo(s, `forceload ${add ? 'add' : 'remove'} ${cx * 16} ${cz * 16}`)
}

// ---------- boxes ----------
const rkdSet = (s, x, box, block) => fallBlock(s, x, box[0], box[1], box[2], box[3], box[4], box[5], block)
const rkdFill = (s, box, block) => fallDo(s, `fill ${box[0]} ${box[1]} ${box[2]} ${box[3]} ${box[4]} ${box[5]} ${block}`)
// the four sides of the ring `deep` blocks inside the pen, `wide` blocks broad
function rkdRing(deep, wide) {
  const x0 = RKD_PEN.x0 + deep, x1 = RKD_PEN.x1 - deep, z0 = RKD_PEN.z0 + deep, z1 = RKD_PEN.z1 - deep, y = FALL_Y
  return [[x0, y, z0, x1, y, z0 + wide - 1], [x0, y, z1 - wide + 1, x1, y, z1],
    [x0, y, z0 + wide, x0 + wide - 1, y, z1 - wide], [x1 - wide + 1, y, z0 + wide, x1, y, z1 - wide]]
}
const rkdInside = deep => [RKD_PEN.x0 + deep, FALL_Y, RKD_PEN.z0 + deep, RKD_PEN.x1 - deep, FALL_Y, RKD_PEN.z1 - deep]
const rkdSand = () => rkdInside(4)
// the two lines of the haul, from the drum out over the water to the sand
const rkdLines = () => [-50, -46].map(z => [17, FALL_Y + 1, z, 23, FALL_Y + 1, z])

// ---------- the pieces ----------
function rkdPen(s, x) {
  const y = FALL_Y
  // the whole floor in one box: the clearing takes the water and its curbs in one command, nothing can run out
  fallNote(s, x, [RKD_PEN.x0, y, RKD_PEN.z0, RKD_PEN.x1, y, RKD_PEN.z1])
  // the outer curb, then water everywhere inside it, then the inner curb and the sand over the water
  rkdRing(0, 1).forEach(box => rkdFill(s, box, RKD_CURB))
  rkdFill(s, rkdInside(1), 'minecraft:water')
  rkdFill(s, rkdInside(3), RKD_CURB)
  rkdFill(s, rkdSand(), x.run.b.rk.aboard ? 'minecraft:air' : 'minecraft:sand')
  Array.from([RKD_PEN.x0, RKD_PEN.x1]).forEach(px => Array.from([RKD_PEN.z0, RKD_PEN.z1]).forEach(pz => {
    rkdSet(s, x, [px, y + 1, pz, px, y + 1, pz], RKD_POST)
    rkdSet(s, x, [px, y + 2, pz, px, y + 2, pz], 'minecraft:lantern')
  }))
}
// a winch of dead blocks: two girder cheeks, a drum between them, its housing
function rkdCradle(s, x) {
  const y = FALL_Y, b = x.run.b
  Array.from([-51, -45]).forEach(z => rkdSet(s, x, [16, y, z, 16, y + 2, z], 'create:metal_girder'))
  rkdSet(s, x, [16, y + 1, -50, 16, y + 1, -46], 'minecraft:stripped_dark_oak_log[axis=z]')
  rkdSet(s, x, [17, y, -50, 17, y, -49], 'create:industrial_iron_block')
  if (b.rk.aboard) return
  rkdLines().forEach(box => rkdSet(s, x, box, 'minecraft:chain[axis=x]'))
}
// no floor: an edge of slabs, open to the south where the ramp looks, and six lantern masts
function rkdApron(s, x, i) {
  const y = FALL_Y, c = FALL_X[i], w = c - RKD_APRON.half, e = c + RKD_APRON.half, n = RKD_APRON.z0, so = RKD_APRON.z1
  const mid = (n + so) / 2, edge = [[w + 1, y, n, e - 1, y, n], [w + 1, y, so, c - RKD_APRON.gate - 1, y, so], [c + RKD_APRON.gate + 1, y, so, e - 1, y, so]]
  Array.from([w, e]).forEach(px => edge.push([px, y, n + 1, px, y, mid - 1], [px, y, mid + 1, px, y, so - 1]))
  edge.forEach(box => rkdSet(s, x, box, 'minecraft:smooth_stone_slab'))
  Array.from([w, e]).forEach(px => Array.from([n, mid, so]).forEach(pz => {
    rkdSet(s, x, [px, y, pz, px, y + 2, pz], 'minecraft:polished_blackstone_wall')
    rkdSet(s, x, [px, y + 3, pz, px, y + 3, pz], 'minecraft:lantern')
  }))
}
const rkdShipBox = i => {
  const size = FALL_SIZE.rakis_apron_transport, x0 = FALL_X[i] - (size[0] - 1) / 2
  return [x0, FALL_Y, RKD_APRON.ship, x0 + size[0] - 1, FALL_Y + size[1] - 1, RKD_APRON.ship + size[2] - 1]
}
const rkdNoShipBox = () => {
  const size = FALL_SIZE.rakis_apron_noship
  return [RKD_NOSHIP.x, FALL_Y, RKD_NOSHIP.z, RKD_NOSHIP.x + size[0] - 1, FALL_Y + size[1] - 1, RKD_NOSHIP.z + size[2] - 1]
}
// one a second, in this order; false: not yet, try again
const RKD_STEPS = [
  (s, x) => rkdPen(s, x),
  (s, x) => rkdCradle(s, x),
  (s, x) => rkdApron(s, x, 0), (s, x) => rkdApron(s, x, 1), (s, x) => rkdApron(s, x, 2)
].concat([0, 1, 2].map(i => (s, x, d) => {
  if (d.pad[i] == 1) return
  fallPiece(s, x, 'rakis_apron_transport', rkdShipBox(i)[0], RKD_APRON.ship)
  d.ship[i] = 1
}), [(s, x, d) => {
  const box = rkdNoShipBox()
  if (d.away) return
  if (!fallLoaded(s, box[0], box[2]) || !fallLoaded(s, box[3], box[5])) { rkdForce(s, true); return false }
  fallPiece(s, x, 'rakis_apron_noship', box[0], box[2])
  d.noship = 1
}])

// a ship lifts off: dust and roar where it stood, then nothing
function rkdLift(s, box) {
  const cx = (box[0] + box[3]) / 2, cz = (box[2] + box[5]) / 2
  fallSlices(box).forEach(part => rkdFill(s, part, 'minecraft:air'))      // larger than one /fill takes
  fallDo(s, `particle minecraft:campfire_signal_smoke ${cx} ${FALL_Y + 3} ${cz} 9 2 14 0.03 220 force`)
  fallDo(s, `particle minecraft:dust 0.82 0.72 0.55 3 ${cx} ${FALL_Y + 2} ${cz} 12 2 18 0 200 force`)
  fallDo(s, `playsound minecraft:entity.generic.explode master @a ${cx} ${FALL_Y} ${cz} 6 0.5`)
}

// Once a second while the battle of Rakis is fought: what has left goes, then one piece more is set
function rkdSecond(s, x) {
  const run = x.run, b = run.b
  const d = run.rkd || (run.rkd = { n: 0, pad: [0, 0, 0], ship: [0, 0, 0], boarded: 0, noship: 0, away: 0 })
  // 1: gone, 2: its sector has fallen, it stays on the ground
  RK_PADS.forEach((at, i) => {
    if (b.t < at || d.pad[i]) return
    d.pad[i] = b.sectors[i].lost ? 2 : 1
    if (d.pad[i] == 1 && d.ship[i]) rkdLift(s, rkdShipBox(i))
  })
  // the worm is aboard: its sand and its lines are gone
  if (b.rk.aboard && !d.boarded && d.n > 1) {
    d.boarded = 1
    rkdFill(s, rkdSand(), 'minecraft:air')
    rkdLines().forEach(box => rkdFill(s, box, 'minecraft:air'))
  }
  if (b.rk.aboard && b.t >= RK_WORM_SHIP && !d.away) {
    d.away = 1
    if (d.noship) rkdLift(s, rkdNoShipBox())
  }
  if (d.n < RKD_STEPS.length && RKD_STEPS[d.n](s, x, d) !== false) d.n++
}
