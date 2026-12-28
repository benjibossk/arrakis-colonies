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
