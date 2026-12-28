// What the three wild lands share (dune_lands_land_funeral.js, _ergs.js, _polar.js): the start of a fight, the men who are
// not there, and the small built things. Everything built goes into op.blocks and leaves the way the flags do.
const LANDS_WILD_NEAR = 60 // blocks from the ground: the word to begin is given there
const LANDS_WILD_BLOCKS = ['minecraft:iron_block', 'minecraft:iron_bars', 'minecraft:blast_furnace', 'minecraft:packed_ice', 'minecraft:lightning_rod']

// Nobody there: after LANDS_AWAY seconds the fight is broken off. true while nothing else may happen this second
function landsWildAway(op, x, out) {
  if (!x.near) {
    if (++op.away >= LANDS_AWAY) { landsBack(op); out.push({ what: 'back' }) }
    return true
  }
  op.away = 0
  op.t++
  return false
}
// ---------- the game side ----------
function landsWildBegin(s, p) {
  const op = landsMine(s, p)
  if (!op || !landsHook(op).begin) return landsNo(p, 'none')
  const no = landsHeld(s, op)
  if (no) return landsNo(p, no)
  if (frontFar(p, op.site.x, op.site.z) > LANDS_WILD_NEAR) { p.tell(TR('lnd.no.start', op.site.x, op.site.z).color('red')); return false }
  const why = landsHook(op).begin(s, p, op) // '' or a reason said by the land itself
  if (why) { p.tell(why.color('red')); return false }
  if (!(op.foes > 0)) op.foes = landsHook(op).foes(op)
  landsLaunch(op)
  op.hands[frontId(p)] = 1
  landsBegun(s, op, landsHook(op).prefix + '.go.' + op.plan)
  return true
}
// One event of a land's rule, said to the players near; won and lost close the operation
function landsWildTell(s, op, ev, near) {
  if (ev.what == 'won') return landsWon(s, op)
  if (ev.what == 'lost') return landsLost(s, op)
  // broken off because nobody is near: said to the whole house, or nobody would read it
  if (ev.what == 'back') landsTell(s, op.house, TR('lnd.wild.back').color('gold'))
  else near.forEach(p => p.tell(TR(landsHook(op).prefix + '.ev.' + ev.what, ev.a === undefined ? '' : ev.a).color('gold')))
  landsPut(s)
}
// The two sides cannot reach each other: brought together
function landsWildStuck(s, op, near) {
  const still = landsStill(op)
  if (still == 'stuck' && near.length) landsPull(op, near)
  if (still == 'drawn') op.foes = 0
}
// list: [dx, dy, dz, block]. Only into the air, standing on the ground as it is
function landsWildBuild(s, op, at, list) {
  const level = frontLevel(s), base = {}
  if (!fieldLoaded(s, at.x - 4, at.z - 4) || !fieldLoaded(s, at.x + 4, at.z + 4)) return false
  list.forEach(q => { let k = q[0] + ',' + q[2]; if (base[k] === undefined) base[k] = frontHigh(level, Math.floor(at.x) + q[0], Math.floor(at.z) + q[2]) })
  list.forEach(q => {
    let x = Math.floor(at.x) + q[0], z = Math.floor(at.z) + q[2], y = base[q[0] + ',' + q[2]] + q[1]
    frontRun(s, `setblock ${x} ${y} ${z} ${q[3]} keep`)
    if (q[3].indexOf(String(level.getBlock(x, y, z).id)) == 0) op.blocks.push([x, y, z, at.tag || ''])
  })
  return true
}
// Takes down what was built under one tag
function landsWildRaze(s, op, tag) {
  const gone = op.blocks.filter(b => b[3] == tag)
  if (!gone.length) return
  const posts = outpostGet(s)
  posts.rubble = posts.rubble.concat(gone)
  op.blocks = op.blocks.filter(b => b[3] != tag)
  outpostPut(s)
}
const landsWildDust = (s, at, n) => frontRun(s, `particle minecraft:campfire_cosy_smoke ${Math.floor(at.x)} ${frontHigh(frontLevel(s), Math.floor(at.x), Math.floor(at.z)) + 1} ${Math.floor(at.z)} 3 1 3 0.02 ${n} force`)
