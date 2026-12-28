// priority: -1
// The Funeral Plain. Both sides harvest, and whatever shakes the sand calls the worm: the work of a crawler, blows, a shield
// switched on, a thumper. The louder side gets it, with a warning; a crawler lifted in time is saved with its load.
// The name is from the books (the wiki export has no page for the place): these rules are ours.
const FUN_WARN = 45, FUN_SHORT = 25, FUN_LIFT = 20, FUN_THEIRS = 30, FUN_FAST = 24 // seconds
const FUN_LOAD = 40, FUN_GOAL = 240, FUN_CREWS = 6, FUN_HOLD = 30, FUN_BACK = 90, FUN_CRAWL = 0.9, FUN_DRUM = 5, FUN_QUIET = 0.5
const FUN_THUMP = 40 // seconds a planted thumper beats
const FUN_THEIR_GOAL = 215, FUN_PACKS = 160 // their bank that loses the spice, and the ground
// ---------- the rules ----------
const landsFunNew = () => ({ noise: [0, 0], load: [0, 0], bank: [0, 0], lift: [0, 0], gone: [0, 0], eaten: [0, 0], coming: null, thumps: [], rescue: 0, saved: 0, hold: 0 })
const landsFunFoes = op => landsSize(op, op.plan == 'ground' ? (op.fact == 'rock' ? 18 : 12) : 8)
// side: 0 ours, 1 theirs, -1 far from both
function landsFunThump(op, side) { op.fp.thumps.push({ side: side, s: FUN_THUMP }) }
function landsFunLift(op) {
  const f = op.fp
  if (f.gone[0] || f.lift[0] || !(f.load[0] > 0)) return false
  f.lift[0] = FUN_LIFT
  return true
}
function landsFunShake(op, side, n) {
  const f = op.fp
  f.noise[side] = Math.max(0, Math.min(100, f.noise[side] + n))
}
// x: { near, at: [players at ours, at theirs], dead: [men fallen by ours, by theirs], shields: [ours, theirs] }
// Gives: coming (a: side), safe, eaten, stolen (theirs), banked, crew (a: saved), back, won, lost
function landsFunStep(op, x) {
  const out = [], f = op.fp
  if (landsWildAway(op, x, out)) return out
  for (let i = 0; i < 2; i++) {
    if (x.dead[i]) landsFunShake(op, i, 5 * x.dead[i])
    if (x.shields[i]) landsFunShake(op, i, 3 * x.shields[i])
  }
  f.thumps.forEach(t => {
    t.s--
    if (t.side >= 0) landsFunShake(op, t.side, 4)
    else { landsFunShake(op, 0, -4); landsFunShake(op, 1, -4) }
  })
  f.thumps = f.thumps.filter(t => t.s > 0)
  // their carryall comes when the load is worth it or the worm is coming, and only if no enemy stands by the crawler
  if (!f.gone[1] && !f.lift[1] && !x.at[1] && (f.load[1] >= 30 || (f.coming && f.coming.side == 1 && f.load[1] > 0))) f.lift[1] = op.fact == 'lift' ? FUN_FAST : FUN_THEIRS
  for (let i = 0; i < 2; i++) {
    if (f.gone[i]) { f.gone[i]--; continue }
    if (f.lift[i]) {
      if (i == 0 ? !x.at[0] : x.at[1] > 0) { f.lift[i] = 0; continue } // the lines are cut
      if (--f.lift[i]) continue
      f.bank[i] += f.load[i]
      out.push({ what: i ? 'stolen' : 'banked', a: f.bank[i] })
      f.load[i] = 0
      f.noise[i] = Math.floor(f.noise[i] * 0.3)
      if (f.coming && f.coming.side == i) { f.coming = null; f.rescue = 0 }
    } else {
      f.load[i] = Math.min(FUN_LOAD, f.load[i] + 1)
      // the drum sand under ours carries far; in the 'rock' operation theirs crawls on a shelf that is nearly deaf
      landsFunShake(op, i, FUN_CRAWL * (i == 0 && op.fact == 'drum' ? FUN_DRUM : i == 1 && op.fact == 'rock' ? FUN_QUIET : 1))
    }
  }
  if (!f.coming) {
    let side = f.noise[1] >= 100 && !f.gone[1] ? 1 : f.noise[0] >= 100 && !f.gone[0] ? 0 : -1
    if (side >= 0) {
      f.coming = { side: side, s: op.plan == 'crews' && op.fact == 'lift' ? FUN_SHORT : FUN_WARN, got: false }
      f.rescue = 0
      out.push({ what: side ? 'comingfoe' : 'coming', a: f.coming.s })
    }
  } else {
    let c = f.coming
    // the crew of the enemy is taken off by whoever goes and gets it
    if (op.plan == 'crews' && c.side == 1 && !c.got && x.at[1] > 0 && ++f.rescue >= 10) {
      c.got = true
      f.saved += 2
      out.push({ what: 'crew', a: f.saved })
    }
    if (--c.s <= 0) {
      f.eaten[c.side]++
      f.load[c.side] = 0
      f.lift[c.side] = 0
      f.noise[c.side] = 0
      f.gone[c.side] = FUN_BACK
      out.push({ what: c.side ? 'eatenfoe' : 'eaten' })
      f.coming = null
    }
  }
  f.hold = op.plan == 'ground' && op.foes <= 0 && x.at[1] > 0 ? f.hold + 1 : 0
  const won = op.plan == 'spice' ? f.bank[0] >= FUN_GOAL : op.plan == 'crews' ? f.saved >= FUN_CREWS : f.hold >= FUN_HOLD
  if (won) out.push({ what: 'won' })
  else if (f.eaten[0] >= 2 || (op.plan != 'crews' && f.bank[1] >= (op.plan == 'ground' ? FUN_PACKS : FUN_THEIR_GOAL)) || op.t >= LANDS_LIMIT) out.push({ what: 'lost' })
  return out
}

// ---------- the game side ----------
const FUN_SIDE = 12 // blocks: at a crawler
const landsFunAt = (op, i) => landsSpots('funeral_plain', op.site)[i]
const FUN_RIG = [[0, 0, 0, 'minecraft:iron_block'], [1, 0, 0, 'minecraft:iron_block'], [-1, 0, 0, 'minecraft:iron_block'], [0, 1, 0, 'minecraft:blast_furnace'],
  [2, 0, 0, 'minecraft:iron_bars'], [-2, 0, 0, 'minecraft:iron_bars']]
const landsFunMem = {} // house: the fallen since the last second
function landsFunSecond(s, op, near) {
  const f = op.fp
  for (let i = 0; i < 2; i++) {
    let at = landsFunAt(op, i), tag = 'rig' + i, stands = !f.gone[i]
    let built = op.blocks.some(b => b[3] == tag)
    if (stands && !built) landsWildBuild(s, op, { x: at.x, z: at.z, tag: tag }, FUN_RIG)
    else if (!stands && built) { landsWildRaze(s, op, tag); landsWildDust(s, at, 80) }
    else if (stands && fieldLoaded(s, at.x, at.z)) landsWildDust(s, at, 4)
  }
  if (op.state != 'fight') return
  const d = landsFunMem[op.house] || [0, 0]
  delete landsFunMem[op.house]
  const at = [0, 1].map(i => near.filter(p => !landsIsDown(op, p) && landsOff(p, landsFunAt(op, i)) <= FUN_SIDE).length)
  const shields = [0, 1].map(i => near.filter(p => typeof BOUCLIER == 'object' && BOUCLIER.isOn(p) && landsOff(p, landsFunAt(op, i)) <= 24).length)
  const events = landsFunStep(op, { near: near.length, at: at, dead: d, shields: shields })
  events.forEach(ev => {
    // the worm comes for who stands on the loud sand, and takes the men who are there
    if (ev.what == 'coming' || ev.what == 'comingfoe') {
      let spot = landsFunAt(op, ev.what == 'coming' ? 0 : 1), prey = near.filter(p => landsOff(p, spot) <= 30)[0]
      if (prey) callWorm(prey, 'walk', null, true)
    }
    if (ev.what == 'eaten' || ev.what == 'eatenfoe') landsFunEat(s, op, ev.what == 'eaten' ? 0 : 1)
    landsWildTell(s, op, ev, near)
  })
  if (landsGet(s).ops[op.house] === op) landsWildStuck(s, op, near)
}
function landsFunEat(s, op, i) {
  const spot = landsFunAt(op, i), level = frontLevel(s)
  level.getEntities().forEach(en => {
    const tags = en.getTags()
    if (en.isPlayer() || !tags.contains('dune_field') || !tags.contains('dfg_land-' + op.house + '-m') || landsOff(en, spot) > 8) return
    if (tags.contains('dune_field_theirs')) op.foes = Math.max(0, op.foes - 1)
    else {
      let k = op.men.indexOf(String(en.type).replace('dune_creatures:', ''))
      if (k >= 0) op.men.splice(k, 1)
    }
    en.discard()
  })
  soundAt(level, spot.x, frontHigh(level, Math.floor(spot.x), Math.floor(spot.z)), spot.z, 'minecraft:entity.warden.emerge', 'hostile', 3, 0.5)
}
function landsFunSound(s, p) {
  const op = landsMine(s, p)
  if (!op || op.land != 'funeral_plain' || op.state != 'fight') return landsNo(p, 'none')
  if (dvCount(p, 'dune_worms:thumper') < 1) { p.tell(TR('lnd.fun.thumper').color('red')); return false }
  dvTake(p, 'dune_worms:thumper', 1)
  const side = landsOff(p, landsFunAt(op, 0)) <= 20 ? 0 : landsOff(p, landsFunAt(op, 1)) <= 20 ? 1 : -1
  landsFunThump(op, side)
  soundAt(frontLevel(s), p.x, p.y, p.z, 'minecraft:block.note_block.basedrum', 'hostile', 4, 0.5)
  landsPut(s)
  p.tell(TR('lnd.fun.thump.' + (side + 1)).color('gold'))
  return true
}
function landsFunHoist(s, p) {
  const op = landsMine(s, p)
  if (!op || op.land != 'funeral_plain' || op.state != 'fight') return landsNo(p, 'none')
  if (landsOff(p, landsFunAt(op, 0)) > FUN_SIDE || !landsFunLift(op)) { p.tell(TR('lnd.fun.nolift').color('red')); return false }
  landsPut(s)
  p.tell(TR('lnd.fun.lifting', FUN_LIFT).color('gold'))
  return true
}

landsLand('funeral_plain', {
  prefix: 'lnd.fun', plans: ['spice', 'crews', 'ground'], facts: ['drum', 'lift', 'rock'], neighbour: 'imperial_basin',
  price: { spice: { sheet: 8 }, crews: { water: 8 }, ground: { order: 2 } }, held: { spice: 10, crews: 8, ground: 12 }, line: 8, more: 0.08,
  opened: op => { op.fp = landsFunNew() }, foes: landsFunFoes,
  spots: c => [landsAt(c, 28, 0), landsAt(c, -28, 0)], ways: s => [[s[0], s[1], true]],
  standing: op => Math.min(12, 8 + op.n), alive: op => Math.min(12, 6 + op.n),
  anchor: op => landsHeldAt(op) || (op.plan == 'ground' && op.state == 'fight' ? [landsFunAt(op, 1), 'attack'] : [landsFunAt(op, 0), 'hold']),
  from: (s, op) => landsFunAt(op, op.plan == 'ground' ? 1 : 0), aimAt: op => true,
  source: (s, op) => landsBeside(s, landsFunAt(op, 1), 8),
  begin: (s, p, op) => null, second: (s, op, near) => landsFunSecond(s, op, near),
  died: (op, en, theirs) => {
    if (op.state != 'fight') return
    const i = [0, 1].filter(k => landsOff(en, landsFunAt(op, k)) <= 24)[0]
    if (i === undefined) return
    const d = landsFunMem[op.house] || (landsFunMem[op.house] = [0, 0])
    d[i]++
  },
  state: (p, op) => {
    const f = op.fp
    if (op.state == 'fight') p.tell(TR('lnd.fun.state', Math.round(f.noise[0]), Math.round(f.noise[1]), f.bank[0], f.bank[1], f.saved).color('aqua'))
  },
  after: (op, add) => {
    if (op.state == 'work') add('wild_begin', 'gold', 'begin')
    if (op.state == 'fight') { add('fun_lift', 'aqua', 'lift'); add('fun_sound', 'gold', 'sound') }
  },
  commands: { begin: (s, p) => landsWildBegin(s, p), lift: (s, p) => landsFunHoist(s, p), sound: (s, p) => landsFunSound(s, p) },
  reach: op => 90
})
OUTPOST_BLOCKS.push.apply(OUTPOST_BLOCKS, LANDS_WILD_BLOCKS.filter(b => OUTPOST_BLOCKS.indexOf(b) < 0))
