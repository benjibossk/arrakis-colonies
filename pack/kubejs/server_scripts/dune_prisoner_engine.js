// priority: 1
// Prisoner, not dead: the rules alone, no call into the game. The game side is dune_prisoner.js, the test
// tools/test_prisoner.js.
const PRI_RULES = {
  choose: 20,          // seconds to choose; silence means the normal death
  away: 40,            // seconds the jailer is away in each round (the last `warn` of them announced)
  warn: 4,
  near: 12,            // seconds the jailer is at the bars
  work: 240,           // seconds of digging to open the back wall
  caught: 30,          // seconds of digging lost when seen
  max: 600,            // after this long in the cell the guards throw the prisoner out
  guards: 2,           // per rescuer
  guardsMax: 8,
  lapse: 30,                    // seconds without a rescuer before the guards go back in
  back: 5                       // after returning, before a leaver's death lands: past the arrival shield
}
const PRI_FOES = ['harkonnen', 'sardaukar']

// hit: {foe: entity type of the attacker, damage, health (absorption included), totem, away (already in a scene
// that has its own fall), busy (downed or in the cell), gameMode}
function priEligible(open, hit) {
  if (!open || hit.busy || hit.away || hit.totem) return false
  if (hit.gameMode != 'survival' && hit.gameMode != 'adventure') return false
  if (!PRI_FOES.some(w => String(hit.foe).indexOf(w) >= 0)) return false
  return hit.damage >= hit.health
}
// answer: 'yield', 'die' or '' (nothing said yet). Only an explicit yes takes a player to the cell.
function priChoose(left, answer) {
  if (answer == 'yield') return 'yield'
  if (answer == 'die' || left <= 0) return 'die'
  return 'wait'
}
function priRecord() { return { served: 0, work: 0, told: false, seen: -1 } }
function priRound(served) {
  const cycle = PRI_RULES.away + PRI_RULES.near, at = served % cycle
  if (at >= PRI_RULES.away) return 'near'
  return at >= PRI_RULES.away - PRI_RULES.warn ? 'warn' : 'away'
}
const priNeed = fast => fast ? Math.ceil(PRI_RULES.work / 10) : PRI_RULES.work
const priLimit = fast => fast ? Math.ceil(PRI_RULES.max / 5) : PRI_RULES.max
// One second in the cell, counted only while the prisoner is there. digging: crouched at the loose stone.
// Returns 'dug' or 'time' (free), 'caught', 'dig' (one second gained) or ''.
function priStep(rec, digging, fast) {
  const phase = priRound(rec.served), round = Math.floor(rec.served / (PRI_RULES.away + PRI_RULES.near))
  rec.served++
  let out = ''
  if (digging && rec.told) {
    if (phase == 'near') {
      // seen once per round: staying crouched does not take everything
      if (rec.seen != round) {
        rec.seen = round
        rec.work = Math.max(0, rec.work - PRI_RULES.caught)
        out = 'caught'
      }
    } else {
      rec.work++
      out = 'dig'
    }
  }
  if (rec.work >= priNeed(fast)) return 'dug'
  if (rec.served >= priLimit(fast)) return 'time'
  return out
}
const priGuards = rescuers => Math.min(PRI_RULES.guardsMax, PRI_RULES.guards * Math.max(1, rescuers))
// rescue: {idle}. present: rescuers near the cell; guards: guards still alive.
// 'freed' when the last guard is down, 'lapsed' when the friends have left, else ''.
function priRescueStep(rescue, present, guards) {
  if (guards <= 0) return 'freed'
  if (present > 0) { rescue.idle = 0; return '' }
  rescue.idle++
  return rescue.idle >= PRI_RULES.lapse ? 'lapsed' : ''
}
// interior of the two cells and of the loose stone, from the corner of the floor
const PRI_CELL = { min: [1, 1, 1], max: [5, 4, 4], stand: [2.5, 1, 2.5], stone: [1, 1, 0], bars: 5, out: [5.5, 9.5] }
function priInCell(cell, x, y, z) {
  const a = [x - cell.x, y - cell.y, z - cell.z]
  return a.every((v, i) => v >= PRI_CELL.min[i] - 0.05 && v < PRI_CELL.max[i] + 0.05)
}
const priAtStone = (cell, x, y, z) => priInCell(cell, x, y, z) &&
  Math.abs(x - (cell.x + PRI_CELL.stone[0] + 0.5)) <= 1.2 && z - cell.z <= 2.2

// ---- the ground under the cell, kept before building and put back when it closes ----
// everything priBuild writes is inside this box, counted from the corner of the cell
const PRI_BOX = { dx: 10, low: -4, high: 4, dz: 9 }
const priBoxPlaces = () => {
  let out = []
  for (let y = PRI_BOX.low; y <= PRI_BOX.high; y++)
    for (let z = 0; z <= PRI_BOX.dz; z++)
      for (let x = 0; x <= PRI_BOX.dx; x++) out.push([x, y, z])
  return out
}
// states, in the order of priBoxPlaces, to a palette and runs: small enough for the server's saved data
function priPack(states) {
  let pal = [], run = []
  states.forEach(state => {
    let i = pal.indexOf(state)
    if (i < 0) i = pal.push(state) - 1
    if (run.length && run[run.length - 2] == i) run[run.length - 1]++
    else run.push(i, 1)
  })
  return { pal: pal, run: run }
}
// back to lines along x, lowest first so that sand has something to rest on: [x1, x2, y, z, state]
function priUnpack(packed) {
  let states = []
  for (let i = 0; i < packed.run.length; i += 2)
    for (let n = 0; n < packed.run[i + 1]; n++) states.push(packed.pal[packed.run[i]])
  let lines = []
  priBoxPlaces().forEach((at, i) => {
    let last = lines[lines.length - 1]
    if (last && last[2] == at[1] && last[3] == at[2] && last[4] == states[i]) last[1] = at[0]
    else lines.push([at[0], at[0], at[1], at[2], states[i]])
  })
  return lines
}
