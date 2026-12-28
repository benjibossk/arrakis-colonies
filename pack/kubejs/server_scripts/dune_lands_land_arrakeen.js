// priority: -1
// Arrakeen, a town (docs/LIVING_STORY.md, 5.8). People live behind those walls: heavy guns hurt them, and each hit costs
// standing. Slow and clean, or fast and hated? The script builds its own quarter in the sand: the town of the world is never touched.
// doors: house by house, a few men in each, a pause to break the next door, no gun. shell: a battery you bring powder for, it kills from afar and
// angers the town. warn: bread and a word to the people first, then the guns harm nobody, but the garrison has heard too.
// Pure rules first, the game side below. Any blast of a player in the quarter counts as a hit (arkHit).
const ARK_CAP = 6, ARK_WAIT = 30, ARK_KILL = 4, ARK_CELLARS = 1, ARK_HIT = 3
const ARK_HOUSE = 4, ARK_DOOR = 15, ARK_WATCHED = 45 // doors: men in a house, seconds to break the next door, under the snipers
const ARK_SHELLS = { shell: 6, warn: 3 }
const arkGarrison = op => Math.min(48, townSize(op, { doors: 28, shell: 22, warn: 18 }[op.plan] + (op.plan == 'warn' && op.fact == 'informer' ? 24 : 0)))
function arkBegin(op) {
  // doors: op.foes are the men of the open house, op.left those behind the doors still shut
  op.foes = op.plan == 'doors' ? 0 : arkGarrison(op)
  op.left = op.plan == 'doors' ? arkGarrison(op) : 0
  op.wait = 5
  op.shells = ARK_SHELLS[op.plan] || 0
  op.harm = 0
  op.cool = 0
}
// ---------- the quarter ----------
// Seven houses, one for each group of ARK_HOUSE men of the doors, around a small square that stays clear
const ARK_PLOTS = [[-11, -6], [-11, 6], [0, -12], [0, 12], [11, -6], [11, 6], [12, 0]]
const ARK_WAYS = { '1,0': 'west', '-1,0': 'east', '0,1': 'north', '0,-1': 'south' }
// towards the square
const arkOut = q => Math.abs(q[0]) >= Math.abs(q[1]) ? [q[0] > 0 ? -1 : 1, 0] : [0, q[1] > 0 ? -1 : 1]
function arkHouse(c, i) {
  const q = ARK_PLOTS[i], out = arkOut(q), cells = []
  lndbSquare(2).forEach(f => {
    let a = f[0], b = f[1], edge = Math.abs(a) == 2 || Math.abs(b) == 2
    cells.push([a, 0, b, 'minecraft:smooth_sandstone'])
    cells.push([a, 4, b, 'minecraft:smooth_sandstone'])
    if (!edge) return
    let door = a == out[0] * 2 && b == out[1] * 2
    // one narrow window in the middle of each other side
    for (let y = 1; y <= 3; y++) if (!(door && y < 3) && !(y == 2 && (a == 0 || b == 0))) cells.push([a, y, b, 'minecraft:cut_sandstone'])
    if (Math.abs(a) == 2 && Math.abs(b) == 2) cells.push([a, 5, b, 'minecraft:sandstone_wall'])
  })
  const way = ARK_WAYS[out[0] + ',' + out[1]], x = out[0] * 2, z = out[1] * 2
  cells.push([x, 1, z, `minecraft:dark_oak_door[half=lower,facing=${way}]`])
  cells.push([x, 2, z, `minecraft:dark_oak_door[half=upper,facing=${way}]`])
  cells.push([out[1] ? 1 : -out[0], 1, out[0] ? 1 : -out[1], 'minecraft:lantern'])
  lndbSteps(cells, [x, z], out, 'minecraft:smooth_sandstone')
  return lndbPiece('house' + i, c.x + q[0], c.z + q[1], lndbSquare(2), cells)
}
// The battery the players paid in powder: two guns north of the quarter, only with the plan that uses them
function arkGun(c, i) {
  const cells = []
  lndbSquare(1).forEach(f => cells.push([f[0], 0, f[1], 'minecraft:polished_deepslate']))
  cells.push([0, 1, 0, 'minecraft:polished_deepslate'])
  cells.push([0, 2, 0, 'minecraft:polished_deepslate'])
  cells.push([0, 2, 1, 'minecraft:lightning_rod[facing=south]'])
  return lndbPiece('gun' + i, c.x + (i ? 4 : -4), c.z - 18, lndbSquare(1), cells, { when: op => op.plan == 'shell' && !!op.phase })
}
function arkBuild(op) {
  const c = op.site, pieces = ARK_PLOTS.map((q, i) => arkHouse(c, i))
  pieces.push(lndbPiece('flag', c.x + 4, c.z + 4, [[0, 0]], [[0, 0, 0, 'minecraft:smooth_sandstone'], [0, 1, 0, outpostFlag(op.foe)]]))
  Array.from([[-4, -4], [4, -4], [-4, 4]]).forEach((q, i) => pieces.push(lndbPiece('lamp' + i, c.x + q[0], c.z + q[1], [[0, 0]],
    [[0, 0, 0, 'minecraft:smooth_sandstone'], [0, 1, 0, 'minecraft:sandstone_wall'], [0, 2, 0, 'minecraft:lantern']])))
  pieces.push(arkGun(c, 0), arkGun(c, 1))
  return pieces
}
// The house whose men come out: in front of its door, and the door stands open. null: no house there
function arkDoor(s, op) {
  if (op.plan != 'doors' || !(op.door > 0)) return null
  const i = (op.door - 1) % ARK_PLOTS.length, at = op.site.lay && op.site.lay['house' + i]
  if (!at || at.no) return null
  const q = ARK_PLOTS[i], out = arkOut(q)
  const x = Math.floor(op.site.x) + q[0] + out[0] * 2, z = Math.floor(op.site.z) + q[1] + out[1] * 2
  if (op.ajar != op.door && fieldLoaded(s, x, z) && String(frontLevel(s).getBlock(x, at.f + 1, z).id) == 'minecraft:dark_oak_door') {
    op.ajar = op.door
    // /setblock on one half takes its state back from the other half: the door itself opens both
    let level = frontLevel(s), foot = level.getBlock(x, at.f + 1, z), state = foot.blockState
    state.getBlock().setOpen(null, level, state, foot.pos, true)
  }
  return { x: x + out[0] * 4, z: z + out[1] * 4 }
}

// Men of theirs at the same time: the alleys are narrow for who goes in by the doors
const arkAlive = op => op.plan == 'doors' ? ARK_HOUSE : 7
// One salvo of the battery. '' or why not: none, cool
function arkShell(op) {
  if (op.state != 'fight' || !(op.shells > 0) || !(op.foes > 0)) return 'none'
  if (op.cool > 0) return 'cool'
  const kill = Math.min(op.foes, op.fact == 'cellars' ? ARK_CELLARS : ARK_KILL)
  op.shells--
  op.cool = ARK_WAIT
  op.foes -= kill
  op.shelled = (op.shelled || 0) + kill
  if (op.plan == 'shell') op.harm++
  return ''
}
// A blast of a player among the houses, once in a few seconds. true: it counts
function arkHit(op, clock) {
  if (op.hit !== undefined && clock - op.hit < ARK_HIT && clock >= op.hit) return false
  op.hit = clock
  op.harm = (op.harm || 0) + 1
  return true
}
// One second of the day
function arkStep(op) {
  if (op.cool > 0) op.cool--
  if (op.harm >= ARK_CAP) return ['turned', 'lost']
  if (op.foes <= 0) {
    if (!(op.left > 0)) return ['won']
    if (--op.wait <= 0) {
      op.foes = Math.min(ARK_HOUSE, op.left)
      op.door = (op.door || 0) + 1
      op.left -= op.foes
      op.wait = op.fact == 'snipers' ? ARK_WATCHED : ARK_DOOR
    }
  }
  if (op.t >= TOWN_LIMIT) return ['late', 'lost']
  return []
}

landsLand('arrakeen', {
  prefix: 'lnd.ark', plans: ['doors', 'shell', 'warn'], facts: ['snipers', 'cellars', 'informer'],
  price: { doors: { order: 2 }, shell: { powder: 16, order: 1 }, warn: { bread: 24, order: 1 } },
  held: { doors: 9, shell: 11, warn: 8 },
  spots: c => [c],
  build: op => arkBuild(op),
  source: (s, op, at, from) => arkDoor(s, op) || landsBeside(s, at, 24),
  foes: op => 0, alive: op => arkAlive(op),
  second: (s, op, near) => {
    if (!townDay(s, op, near)) return
    townTell(s, op, near, 'lnd.ark', arkStep(op), arkWon)
    if (op.state == 'fight') fieldBar(s, near, TJ('lnd.ark.bar', op.harm ? 'red' : 'gold', String(op.foes + op.left), String(op.harm), String(ARK_CAP), String(op.shells)))
  },
  stand: (s, ix, op) => townClearShelled(s, ix, op),
  state: (p, op) => { if (op.phase) p.tell(TR('lnd.ark.state', op.foes + op.left, op.harm, ARK_CAP, op.shells).color('aqua')) },
  buttons: (op, add) => add('ark_go', 'gold', 'ark_go'),
  after: (op, add) => { if (op.state == 'fight' && op.shells > 0) add('ark_shell', 'red', 'ark_shell') },
  commands: {
    ark_go: (s, p) => townGo(s, p, 'arrakeen', 'lnd.ark', arkBegin),
    ark_shell: (s, p) => {
      const op = landsMine(s, p)
      if (!op || op.land != 'arrakeen') return landsNo(p, 'none')
      let no = arkShell(op)
      if (no) { p.tell(TR('lnd.ark.no.' + no, op.cool).color('red')); return false }
      // the town holds it against who asked for it: not when the people were warned and left
      if (op.plan == 'shell') addRep(p, -2, 'front', op.house)
      landsPut(s)
      soundAt(frontLevel(s), op.site.x, frontHigh(frontLevel(s), op.site.x, op.site.z), op.site.z, 'minecraft:entity.generic.explode', 'hostile', 4, 0.7)
      landsNear(s, op).forEach(q => q.tell(TR(op.plan == 'shell' ? 'lnd.ark.say.shell' : 'lnd.ark.say.empty', op.harm, ARK_CAP).color('red')))
      return true
    }
  }
})
// A town that was hurt keeps fewer of your men
function arkWon(s, op) {
  const st = warGet(s)
  if (op.harm > 0 && st.own.arrakeen == op.house) { st.men.arrakeen = Math.max(1, st.men.arrakeen - op.harm); warPut(s, st) }
}
EntityEvents.beforeHurt(e => {
  const by = e.source.actual, s = e.entity.server
  if (!s || !by || !by.isPlayer()) return
  const type = e.source.getType ? String(e.source.getType()) : ''
  if (!/explosion|lasgun/i.test(type)) return
  const op = landsMine(s, by)
  if (!op || op.land != 'arrakeen' || op.state != 'fight' || frontFar(by, op.site.x, op.site.z) > 60) return
  if (!arkHit(op, landsMem.clock)) return
  addRep(by, -2, 'front', op.house)
  by.tell(TR('lnd.ark.say.hit', op.harm, ARK_CAP).color('red'))
  landsPut(s)
})
