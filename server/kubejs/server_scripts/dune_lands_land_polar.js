// priority: -1
// The Polar Cap, where the smugglers of Staban Tuek have the base of his dead father Esmar (the books put it in the polar regions). His ice pumps
// give the water, and nobody may break them. Each plan risks them in its own way: a man who falls by a pump cracks it
// (draw), so does an enemy left standing there (treat), and the sappers wreck an open valve (seize).
// The cap of the world is too rare to be found near anybody (dune:polar_cap): the ice house is built on the sand by the
// script, only into the air, and taken down after. The wiki export has no page for the ground itself: these rules are ours.
const POL_HEALTH = 3, POL_RING = 14, POL_STAND = 5, POL_VALVE = 10, POL_WRECK = 45, POL_QUICK = 22, POL_PAUSE = 20
// a man falls by a pump within this many blocks; the same pump does not crack again from a fall for this many seconds
const POL_FALL = 4, POL_REST = 15
const POL_COLUMNS = 3
// ---------- the rules ----------
const landsPolNew = () => ({ pumps: [POL_HEALTH, POL_HEALTH, POL_HEALTH], stand: [0, 0, 0], valve: [0, 0, 0], col: 0, wait: 0, wreck: POL_WRECK, horn: null, turn: 0, hit: [], calls: 0, rest: [0, 0, 0] })
// a wary house sends more men to talk with
const landsPolFoes = op => op.plan == 'treat' ? landsSize(op, op.fact == 'wary' ? 7 : 5) : op.plan == 'draw' ? landsSize(op, 12) : landsSize(op, 9)
// Which column comes from inside the ring, in the operation where one does
const landsPolInside = op => op.plan == 'treat' && op.fact == 'debt' && op.pol.col == 1
// pump i is struck. true: it is broken
function landsPolCrack(op, i) {
  const q = op.pol
  if (q.valve[i] >= POL_VALVE || q.pumps[i] <= 0) return q.pumps[i] <= 0
  return --q.pumps[i] <= 0
}
function landsPolStart(op) {
  const q = op.pol
  q.col = 0
  q.wait = 0
  q.stand = [0, 0, 0]
  q.horn = null
  q.hit = []
  q.calls = 0
  q.rest = [0, 0, 0]
  q.wreck = op.fact == 'charges' ? POL_QUICK : POL_WRECK
}
// a man fell at the foot of pump i. true: it cracked. Several falling together count for one
function landsPolFell(op, i) {
  const q = op.pol
  if (!q.rest) q.rest = [0, 0, 0]
  if (q.pumps[i] <= 0 || q.valve[i] >= POL_VALVE || q.rest[i] > op.t) return false
  q.rest[i] = op.t + POL_REST
  landsPolCrack(op, i)
  q.hit.push(i + 1)
  return true
}
// Where the men of the players stand. Drawing the guard out, they wait off the ring, then hold the place of the horn:
// sent among the pumps, they would break them by winning
function landsPolAnchor(op, off) {
  if (op.state != 'fight') return [op.site, 'hold']
  if (op.plan != 'draw') return [op.site, op.plan == 'treat' ? 'hold' : 'attack']
  return op.pol.horn ? [{ x: op.pol.horn.x, z: op.pol.horn.z }, 'attack'] : [off, 'hold']
}
// The horn draws the guard away from the pumps: all of it, or half of it when they are wary. at: { x, z }
function landsPolHorn(op, at) { op.pol.horn = { x: at.x, z: at.z, half: op.fact == 'wary' } }
// x: { near, foes: [enemies at each pump], men: [players at each pump] }
// Gives: crack (a: pump), column (a: number), shut (a: pump), wreck (a: pump), back, won, lost
function landsPolStep(op, x, rnd) {
  const out = [], q = op.pol
  if (landsWildAway(op, x, out)) return out
  landsCount(op)
  // the pumps cracked by a fall since the last second
  q.hit.splice(0).forEach(n => out.push({ what: 'crack', a: n }))
  for (let i = 0; i < 3; i++) {
    // only the columns that come for Tuek break what nobody watches: the guard of the other plans holds the pumps
    q.stand[i] = op.plan == 'treat' && x.foes[i] > 0 && !x.men[i] ? q.stand[i] + 1 : 0
    if (q.stand[i] >= POL_STAND) {
      q.stand[i] = 0
      if (q.valve[i] < POL_VALVE && q.pumps[i] > 0) { landsPolCrack(op, i); out.push({ what: 'crack', a: i + 1 }) }
    }
  }
  if (op.plan == 'seize') {
    for (let i = 0; i < 3; i++) {
      if (q.valve[i] >= POL_VALVE || !x.men[i] || x.foes[i]) continue
      if (++q.valve[i] >= POL_VALVE) out.push({ what: 'shut', a: i + 1 })
    }
    if (--q.wreck <= 0) {
      q.wreck = op.fact == 'charges' ? POL_QUICK : POL_WRECK
      let open = [0, 1, 2].filter(i => q.valve[i] < POL_VALVE && !x.men[i] && q.pumps[i] > 0)
      if (open.length) {
        let i = open[Math.floor(rnd() * open.length)]
        landsPolCrack(op, i)
        out.push({ what: 'wreck', a: i + 1 })
      }
    }
  }
  // no soldier left and nobody else to come: LANDS_EMPTY seconds to win with what is there
  if (q.pumps.some(h => h <= 0) || op.foes > 0 && landsBroken(op) || op.t >= LANDS_LIMIT) return out.concat([{ what: 'lost' }])
  if (op.plan == 'seize') { if (q.valve.every(v => v >= POL_VALVE)) out.push({ what: 'won' }) }
  else if (op.foes <= 0) {
    if (op.plan != 'treat' || q.col >= POL_COLUMNS - 1) out.push({ what: 'won' })
    else if (!q.wait) q.wait = POL_PAUSE
    else if (--q.wait == 0) {
      q.col++
      op.foes = landsPolFoes(op)
      out.push({ what: 'column', a: q.col + 1 })
    }
  }
  return out
}

// ---------- the game side ----------
const landsPolAt = (op, i) => landsSpots('polar_cap', op.site)[i]
const POL_PUMP = [[0, 0, 0, 'minecraft:packed_ice'], [0, 1, 0, 'minecraft:iron_block'], [0, 2, 0, 'minecraft:lightning_rod'],
  [1, 0, 0, 'minecraft:packed_ice'], [-1, 0, 0, 'minecraft:packed_ice'], [0, 0, 1, 'minecraft:packed_ice'], [0, 0, -1, 'minecraft:packed_ice']]
// The ice house, behind the flag as seen from the side of the columns: walls and a low dome of ice, the door towards the flag
function landsPolHouse(op) {
  const c = op.site, at = landsAt(c, -13, 0), cells = []
  const out = Math.abs(c.dx) >= Math.abs(c.dz) ? [c.dx < 0 ? -1 : 1, 0] : [0, c.dz < 0 ? -1 : 1]
  lndbSquare(3).forEach(f => {
    let a = f[0], b = f[1], far = Math.max(Math.abs(a), Math.abs(b)), door = a == out[0] * 3 && b == out[1] * 3
    cells.push([a, 0, b, 'minecraft:polished_deepslate'])
    cells.push([a, far == 3 ? 4 : 5, b, 'minecraft:packed_ice'])
    if (far < 3) return
    for (let y = 1; y <= 3; y++) if (!(door && y < 3)) cells.push([a, y, b, Math.abs(a) == Math.abs(b) ? 'minecraft:polished_deepslate' : 'minecraft:packed_ice'])
  })
  const way = { '1,0': 'west', '-1,0': 'east', '0,1': 'north', '0,-1': 'south' }[out[0] + ',' + out[1]], x = out[0] * 3, z = out[1] * 3
  cells.push([x, 1, z, `minecraft:dark_oak_door[half=lower,facing=${way}]`])
  cells.push([x, 2, z, `minecraft:dark_oak_door[half=upper,facing=${way}]`])
  cells.push([-out[0] * 2, 1, -out[1] * 2, 'minecraft:lantern'])
  lndbSteps(cells, [x, z], out, 'minecraft:polished_deepslate')
  return [lndbPiece('icehouse', at.x, at.z, lndbSquare(3), cells, { main: true })]
}
function landsPolSecond(s, op, near) {
  const q = op.pol
  for (let i = 0; i < 3; i++) {
    let at = landsPolAt(op, i), tag = 'pump' + i
    if (q.pumps[i] > 0 && !op.blocks.some(b => b[3] == tag)) landsWildBuild(s, op, { x: at.x, z: at.z, tag: tag }, POL_PUMP)
    else if (q.pumps[i] < POL_HEALTH && fieldLoaded(s, at.x, at.z)) landsWildDust(s, at, q.pumps[i] < 2 ? 30 : 8)
  }
  if (op.state != 'fight') return
  // a soldier of the players beside a pump watches it as well as they do; only a player turns a valve
  const foes = [0, 0, 0], held = [0, 0, 0]
  frontLevel(s).getEntities().forEach(en => {
    const tags = en.getTags()
    if (en.isPlayer() || !tags.contains('dfg_land-' + op.house + '-m')) return
    const count = tags.contains('dune_field_theirs') ? foes : held
    for (let i = 0; i < 3; i++) if (landsOff(en, landsPolAt(op, i)) <= 4) count[i]++
  })
  const men = [0, 1, 2].map(i => near.filter(p => !landsIsDown(op, p) && landsOff(p, landsPolAt(op, i)) <= 4).length + (op.plan == 'treat' ? held[i] : 0))
  landsPolStep(op, { near: near.length, foes: foes, men: men }, Math.random).forEach(ev => landsWildTell(s, op, ev, near))
  if (landsGet(s).ops[op.house] === op && op.plan != 'seize') landsWildStuck(s, op, near)
}
function landsPolSound(s, p) {
  const op = landsMine(s, p)
  if (!op || op.land != 'polar_cap' || op.state != 'fight' || op.plan != 'draw') return landsNo(p, 'none')
  if ([0, 1, 2].some(i => landsOff(p, landsPolAt(op, i)) < 22)) { p.tell(TR('lnd.pol.close').color('red')); return false }
  landsPolHorn(op, p)
  soundAt(frontLevel(s), p.x, p.y, p.z, 'minecraft:event.raid.horn', 'hostile', 4, 1.4)
  landsPut(s)
  p.tell(TR('lnd.pol.horned').color('gold'))
  return true
}
// The guard and Tuek, who stands by his ice house whatever happens to the others
function landsPolStand(s, ix, op) {
  const group = fieldGroup(ix, landsGroup(op, 'p')), at = landsAt(op.site, -7, 0)
  if (!group.ours.length && fieldLoaded(s, at.x, at.z) && fieldNear(s, at, LANDS_SHOWN).length) {
    landsSummon(s, ix, landsGroup(op, 'p'), 'smuggler_trooper', 'ours', at, at, 'hold')
  }
  // the second after: the man just summoned is not in this list yet
  group.ours.forEach(en => {
    if (en.getTags().contains('dune_pol_tuek')) return
    en.addTag('dune_pol_tuek')
    en.setInvulnerable(true)
    en.setCustomName(TR('lnd.pol.tuek'))
    en.setCustomNameVisible(true)
  })
  const h = op.pol.horn
  if (op.state != 'fight' || !h) return
  const y = frontHigh(frontLevel(s), Math.floor(h.x), Math.floor(h.z))
  // every man of the guard is called once, those who come up after the horn too; a wary house lets every other one go
  fieldGroup(ix, landsGroup(op, 'm')).theirs.forEach(en => {
    if (en.getTags().contains('dune_pol_heard')) return
    en.addTag('dune_pol_heard')
    if (!h.half || op.pol.calls++ % 2 == 0) en.frontOrder('attack', h.x, y, h.z, '')
  })
}

landsLand('polar_cap', {
  prefix: 'lnd.pol', plans: ['treat', 'draw', 'seize'], facts: ['debt', 'wary', 'charges'], neighbour: 'imperial_basin',
  price: { treat: { solari: 36, order: 1 }, draw: { order: 2 }, seize: { sheet: 8, order: 1 } }, held: { treat: 12, draw: 9, seize: 10 }, line: 8, more: 0.08,
  opened: op => { op.pol = landsPolNew() }, foes: landsPolFoes, build: op => landsPolHouse(op), keepFlags: true,
  // three pumps in a ring, then the ground the columns come from
  spots: c => [landsAt(c, POL_RING, 0), landsAt(c, -7, 12), landsAt(c, -7, -12), landsAt(c, 40, 0)],
  ways: s => [[s[3], s[0], true]],
  standing: op => Math.min(12, 8 + op.n), alive: op => Math.min(14, 8 + op.n),
  anchor: op => landsHeldAt(op) || landsPolAnchor(op, landsPolAt(op, 3)),
  from: (s, op) => landsPolAt(op, op.pol.turn % 3), aimAt: op => op.plan != 'draw',
  source: (s, op) => {
    const i = op.pol.turn++ % 3
    if (op.pit) return landsBeside(s, op.pit, 10)
    if (op.plan != 'treat') return landsBeside(s, landsPolAt(op, i), 3)
    return landsBeside(s, op.site, landsPolInside(op) ? 6 : 34)
  },
  begin: (s, p, op) => { op.foes = landsPolFoes(op); landsPolStart(op); return null },
  second: (s, op, near) => landsPolSecond(s, op, near), stand: (s, ix, op) => landsPolStand(s, ix, op),
  died: (op, en, theirs) => {
    // only the guard drawn away has to be beaten away from the pumps
    if (op.state != 'fight' || op.plan != 'draw') return
    for (let i = 0; i < 3; i++) if (landsOff(en, landsPolAt(op, i)) <= POL_FALL) landsPolFell(op, i)
  },
  state: (p, op) => p.tell(TR('lnd.pol.state', op.pol.pumps[0], op.pol.pumps[1], op.pol.pumps[2]).color('aqua')),
  after: (op, add) => {
    if (op.state == 'work') add('wild_begin', 'gold', 'begin')
    if (op.state == 'fight' && op.plan == 'draw') add('pol_horn', 'gold', 'horn')
  },
  commands: { begin: (s, p) => landsWildBegin(s, p), horn: (s, p) => landsPolSound(s, p) }
})
