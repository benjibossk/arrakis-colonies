// Soldiers of the lands who look for each other, and who close ranks around a player who steps back (docs/LIVING_STORY.md, 5.8).
// A soldier keeps within 12 blocks of his post and only sees what no dune hides: with two posts 25 blocks apart, or a crest
// between them, both sides used to stand and wait. So the seconds without a blow are counted, and the longer it lasts, the more
// is done: they walk to the nearest opponent, then those who come no closer are set down where they can be reached.
// This file is read before the engine is used: no rule may be used outside a function.
const LANDS_LULL = 6                            // seconds without a blow: both sides look for the other
const LANDS_BREATH = 14                         // the same for the enemies while the players have stepped back: the time to eat or drink
const LANDS_AGAIN = 4                           // seconds between two orders
const LANDS_BRING = 14, LANDS_LATEST = 18       // seconds without a blow: the enemies who come no closer are moved, out of sight; then even in sight
const LANDS_SPOTS = [9, 11, 8, 12, 6]            // blocks: how far from an opponent they are set
const LANDS_LEASH = 28                          // blocks around the post a column does not leave: further, the post falls to it anyway
const LANDS_CLOSE = 3                           // blocks: near enough to strike
const LANDS_BACK_OFF = 12, LANDS_ENGAGED = 10   // blocks from the nearest enemy: a player has stepped back; he is in it again
const LANDS_BEHIND_MEN = 8                      // blocks: and this much further from the enemy than his squad
const LANDS_RANK = 4, LANDS_SHOUT = 40          // blocks: how far in front of him his soldiers stand; from how far they come back
const landsLull = {}                            // house -> { n: seconds without a blow, far: { soldier id: blocks }, back, ranks: place or null, said, met: a blow was struck }

// ---------- rules ----------
const landsGap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
function landsNearest(a, list) {
  let best = null, gap = 9999
  list.forEach(b => { let g = landsGap(a, b); if (g < gap) { gap = g; best = b } })
  return best ? { who: best, gap: gap } : null
}
const landsMiddle = list => ({ x: list.reduce((a, q) => a + q.x, 0) / list.length, y: list.reduce((a, q) => a + q.y, 0) / list.length, z: list.reduce((a, q) => a + q.z, 0) / list.length })
// Where the squad closes ranks, or null: every player on his feet has stepped back, and is not too far for them to hear.
// One player who still fights is enough for the men to stay with him
function landsRankAt(players, men, foes, closed) {
  if (!players.length || !men.length || !foes.length) return null
  const mid = landsMiddle(men), squad = landsNearest(mid, foes).gap
  const back = players.every(p => {
    let gap = landsNearest(p, foes).gap
    return closed ? gap > LANDS_ENGAGED : gap >= LANDS_BACK_OFF && gap >= squad + LANDS_BEHIND_MEN
  })
  if (!back) return null
  const lead = landsNearest(mid, players)
  if (lead.gap > LANDS_SHOUT) return null
  return landsToward(lead.who, landsNearest(lead.who, foes).who, LANDS_RANK)
}
// Is this place in sight of a player? eye: { x, y, z, dx, dz } (feet, and where he looks); high: the ground at x, z
function landsInSight(high, eye, at) {
  const dx = at.x - eye.x, dz = at.z - eye.z, far = Math.hypot(dx, dz), look = Math.hypot(eye.dx, eye.dz)
  if (far > 64) return false
  if (far > 2 && look > 0.2 && (dx * eye.dx + dz * eye.dz) / far / look < 0.2) return false // behind him, or well to the side
  for (let k = 2; k < far - 1; k += 1) {
    let line = eye.y + 1.6 + (at.y - eye.y) * k / far // from the eyes to the head
    if (high(Math.floor(eye.x + dx * k / far), Math.floor(eye.z + dz * k / far)) > line) return false
  }
  return true
}
// A place from which a soldier walks to this opponent. anyway: the least seen, if none is hidden
function landsSpot(high, to, eyes, anyway) {
  let best = null, least = 99
  for (let i = 0; i < LANDS_SPOTS.length; i++) for (let k = 0; k < 12; k++) {
    let a = k * Math.PI / 6, x = Math.floor(to.x + Math.cos(a) * LANDS_SPOTS[i]), z = Math.floor(to.z + Math.sin(a) * LANDS_SPOTS[i]), y = high(x, z)
    if (!isFinite(y) || Math.abs(y - to.y) > 3 || !landsWalk(high, [{ x: x, z: z }, { x: to.x, z: to.z }])) continue
    let at = { x: x + 0.5, y: y, z: z + 0.5 }, seen = eyes.filter(e => landsInSight(high, e, at)).length
    if (seen == 0) return at
    if (seen < least) { least = seen; best = at }
  }
  return anyway ? best : null
}

// ---------- in the world ----------
// A blow between the two sides (dune_lands_fight.js): the lull is over. house: the one of the soldier who strikes, or ''
function landsStruck(house, by, victim) {
  const hit = landsSoldier(victim), h = house || (by && by.isPlayer() ? hit : '')
  if (h && (hit || victim.isPlayer()) && landsLull[h]) { landsLull[h].n = 0; landsLull[h].met = true }
}
const landsWho = en => String(en.uuid)
const landsSpotOf = en => ({ en: en, x: Number(en.x), y: Number(en.y), z: Number(en.z) })
const landsSend = (en, at) => en.frontOrder('hold', at.x, at.y, at.z, '')

// One second, after landsStand (dune_lands.js)
function landsStir(s, ix, op, near) {
  const g = fieldGroup(ix, landsGroup(op, 'm'))
  if (op.state != 'fight' || op.phase == 3 || !g.theirs.length) {
    // no enemy left, or the officer comes to talk: they go back to their post, or they would strike him down
    if (landsLull[op.house]) delete landsMem.post[op.house]
    delete landsLull[op.house]
    return
  }
  const m = landsLull[op.house] || (landsLull[op.house] = { n: 0, far: {}, back: 0, ranks: null, said: false, met: false })
  const foes = g.theirs.map(landsSpotOf), men = g.ours.map(landsSpotOf), up = near.filter(p => !landsIsDown(op, p) && !p.isSpectator() && !p.isCreative()).map(landsSpotOf)
  m.n++
  landsRanksOf(s, op, m, men, foes, up)
  // the guards of a post are opponents too, but they never leave it
  const guards = []
  if (op.land == 'habbanya') [0, 1, 2].forEach(i => fieldGroup(ix, landsGroup(op, i)).ours.forEach(en => guards.push(landsSpotOf(en))))
  const mid = landsAnchor(op)[0]
  const close = q => landsOff(q, mid) <= (op.phase == 2 ? LANDS_LEASH : LANDS_SHOUT)
  const prey = men.concat(guards, up).filter(close), seen = up.filter(close)
  // nobody within reach: a column takes the post, that is its move; the others wait for the players to come back from the camp
  if (!prey.length) { m.n = 0; return }
  if (m.n < LANDS_LULL) return
  const late = m.n - (m.ranks ? LANDS_BREATH - LANDS_LULL : 0) // stepping back is worth a real pause
  if ((m.n - LANDS_LULL) % LANDS_AGAIN == 0 && !m.ranks) men.forEach(q => { let t = landsNearest(q, foes); if (t.gap > LANDS_CLOSE) landsSend(q.en, t.who) })
  if (late < LANDS_LULL || (late - LANDS_LULL) % LANDS_AGAIN != 0) return
  const high = (x, z) => fieldLoaded(s, x, z) ? frontHigh(frontLevel(s), x, z) : NaN
  let eyes = null, moved = 0
  foes.map(q => ({ q: q, t: landsNearest(q, prey) })).sort((a, b) => a.t.gap - b.t.gap).forEach(f => {
    let id = landsWho(f.q.en), was = m.far[id], to = f.t.who
    m.far[id] = f.t.gap
    if (f.t.gap <= LANDS_CLOSE) return
    let stuck = was !== undefined && was - f.t.gap < 3
    if (moved < 3 && late >= LANDS_BRING && stuck) {
      if (!eyes) eyes = near.map(p => { let l = p.getLookAngle(); return { x: p.x, y: p.y, z: p.z, dx: Number(l.x()), dz: Number(l.z()) } })
      let anyway = late >= LANDS_LATEST, at = anyway || !eyes.some(e => landsInSight(high, e, f.q)) ? landsSpot(high, seen.length ? landsNearest(f.q, seen).who : to, eyes, anyway) : null
      if (at) { f.q.en.teleportTo(at.x, at.y, at.z); delete m.far[id]; moved++; to = landsNearest(at, prey).who }
    }
    landsSend(f.q.en, to)
  })
}
// The squad around a player who has stepped back for three seconds
function landsRanksOf(s, op, m, men, foes, up) {
  const at = !m.met ? null : landsRankAt(up, men, foes, !!m.ranks)
  if (!at) {
    m.back = 0
    if (m.ranks) { m.ranks = null; delete landsMem.post[op.house] } // they go back to their place, with him
    return
  }
  if (++m.back < 3 || (m.ranks && landsOff(at, m.ranks) < 4)) return
  m.ranks = { x: at.x, z: at.z }
  const y = frontHigh(frontLevel(s), Math.floor(at.x), Math.floor(at.z))
  men.forEach(q => landsSend(q.en, { x: at.x, y: y, z: at.z }))
  if (!m.said) up.forEach(p => p.en.tell(TR('lnd.fight.ranks').color('green')))
  m.said = true
}
