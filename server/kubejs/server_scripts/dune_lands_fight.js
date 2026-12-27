// The fight of a land in the world (dune_lands.js; rules of the reserve: dune_lands_engine.js): soldiers who last longer and
// hit less hard, the camp they come from, players who are brought down instead of dying. docs/LIVING_STORY.md, 5.8.
// Only the soldiers of the lands are touched (tag dfg_land-): fronts, missions, forts and raids keep their own figures.
// This file is read before the engine is used: no rule may be used outside a function.
const LANDS_TOUGH = 2.5, LANDS_BLOW = 0.6, LANDS_ON_PLAYER = 0.25
const LANDS_TEMPO = 20                          // ticks between two blows of soldiers that count on one player, however many surround him
// The health of each troop as the mod gives it (Troop.java, dune_creatures)
const LANDS_HEALTH = { atreides_trooper: 24, harkonnen_trooper: 24, harkonnen_rifleman: 20, harkonnen_overseer: 44, sardaukar: 50,
  corrino_trooper: 26, fremen_warrior: 28, fremen_rifleman: 24, smuggler_trooper: 22, brigand: 20, brigand_rifleman: 18 }
const LANDS_CROWD = 40                          // soldiers of the lands at once
const LANDS_DOWN = 20, LANDS_HURT = 10          // seconds down; a death this soon after a blow of the fight is its doing
const LANDS_FROM = [80, 76, 84]                 // blocks from the goal to the camp
const landsHurtAt = {}                          // player id -> second of the last blow

// The NBT of a soldier of the lands: LANDS_TOUGH times the health of the troop
function landsVigour(troop) {
  const hp = (LANDS_HEALTH[troop] || 20) * LANDS_TOUGH
  return `,Health:${hp}f,attributes:[{id:"minecraft:generic.max_health",base:${hp}d}]`
}
// ix is read once a second: those born since are counted in ix.born
const landsRoom = ix => LANDS_CROWD - (ix.born || 0) - Object.keys(ix.groups).filter(k => k.indexOf('land-') == 0).reduce((a, k) => a + ix.groups[k].ours.length + ix.groups[k].theirs.length, 0)
// One soldier of the lands, with its health, if the field has room
function landsSummon(s, ix, key, troop, side, at, to, order) {
  if (landsRoom(ix) > 0 && fieldSummon(s, ix, key, troop, side, at, to, order, '', landsVigour(troop))) ix.born = (ix.born || 0) + 1
}

// ---------- blows ----------
// The House whose operation this soldier serves in, or ''
function landsSoldier(en) {
  let house = ''
  if (en && !en.isPlayer()) en.getTags().forEach(t => { if (String(t).indexOf('dfg_land-') == 0) house = String(t).split('-')[1] })
  return house
}
const landsWounded = p => { landsHurtAt[frontId(p)] = landsMem.clock }
const landsIsDown = (op, p) => !!op && !!op.down && op.down[frontId(p)] > 0
// /kill and the void are never stopped
const landsForced = source => { const t = source && source.getType ? String(source.getType()) : ''; return t == 'genericKill' || t == 'outOfWorld' }

EntityEvents.beforeHurt(e => {
  const v = e.entity, by = e.source.actual, s = v.server
  if (!s || landsForced(e.source)) return
  // who is down is out of the fight, both ways
  if (v.isPlayer() && landsIsDown(landsMine(s, v), v)) return e.cancel()
  if (by && by.isPlayer() && landsIsDown(landsMine(s, by), by)) return e.cancel()
  const house = by ? landsSoldier(by) : ''
  landsStruck(house, by, v)
  if (!house) return
  if (v.isPlayer()) {
    if (getFaction(v) == house) landsWounded(v)
    if (landsParried(s, v)) return e.cancel()
    e.damage = e.damage * LANDS_ON_PLAYER
  } else if (landsSoldier(v)) e.damage = e.damage * LANDS_BLOW
})

// ---------- the player brought down ----------
function landsDownable(s, op, p, source) {
  if (!op || op.state != 'fight' || !op.site || p.isCreative() || p.isSpectator() || frontFar(p, op.site.x, op.site.z) > landsReach(op)) return false
  if (landsForced(source)) return false
  const by = source && source.actual, hit = landsHurtAt[frontId(p)]
  return (!!by && landsSoldier(by) == op.house) || (hit !== undefined && landsMem.clock - hit <= LANDS_HURT)
}
// Where a player brought down is set: the camp, or behind the place where the fight began
function landsHomeOf(s, op) {
  const at = op.camp || landsPoint(op, op.land == 'habbanya' ? 0 : LANDS_START, 0)
  if (!fieldLoaded(s, at.x, at.z)) return null
  const x = Math.floor(at.x), z = Math.floor(at.z) + 3
  return { x: x + 0.5, y: frontHigh(frontLevel(s), x, z), z: z + 0.5 }
}
const landsBack2 = (s, name, at) => s.runCommandSilent(`execute in ${FRONT_DIM} run tp ${name} ${at.x} ${at.y} ${at.z}`)
function landsDown(s, op, p, at) {
  const id = frontId(p), name = String(p.username)
  op.down = op.down || {}
  op.down[id] = LANDS_DOWN
  delete landsHurtAt[id]
  const lost = landsFed(op) ? landsFallen(op) : (op.falls++, 0)
  landsPut(s)
  p.setHealth(p.getMaxHealth())
  p.removeTag('dune_front_fighter')
  // after the tick of the death, or what killed goes on burning the one who is back
  s.scheduleInTicks(1, () => {
    const q = playerNamed(s, name)
    if (!q) return
    landsBack2(s, name, at)
    Array.from(['minecraft:poison', 'minecraft:wither']).forEach(k => s.runCommandSilent(`effect clear ${name} ${k}`))
    Array.from(['slowness', 'weakness', 'resistance']).forEach(k => s.runCommandSilent(`effect give ${name} minecraft:${k} ${LANDS_DOWN} 255 true`))
    s.runCommandSilent(`effect give ${name} minecraft:fire_resistance ${LANDS_DOWN} 0 true`)
  })
  p.tell(TR('lnd.down', LANDS_DOWN, lost).color('red'))
}
EntityEvents.death('minecraft:player', e => {
  const s = e.server, p = e.entity, op = s ? landsMine(s, p) : null
  if (!op || landsForced(e.source)) return
  if (landsIsDown(op, p)) { p.setHealth(p.getMaxHealth()); return e.cancel() } // already counted
  if (!landsDownable(s, op, p, e.source)) return
  const at = landsHomeOf(s, op)
  if (!at) return // no ground to come back to: an ordinary death
  landsDown(s, op, p, at)
  e.cancel()
})
// The wait runs only while its owner is there: leaving the server saves it
function landsWait(s, op) {
  Object.keys(op.down || {}).forEach(id => {
    const p = frontOnline(s, id)
    if (!p || !p.isAlive()) return
    const at = landsHomeOf(s, op)
    op.down[id]--
    landsPut(s) // a stop of the server must not give the wait back
    if (op.down[id] <= 0 || String(p.level.dimension) != FRONT_DIM) {
      delete op.down[id]
      p.tell(TR('lnd.up').color('green'))
      landsPut(s)
      return
    }
    if (at && frontFar(p, at.x, at.z) > 6) landsBack2(s, p.username, at)
    fieldBar(s, [p], TJ('lnd.bar.down', 'red', String(op.down[id]), String(landsLeftMen(op))))
  })
}

// ---------- the camp ----------
// 75 to 85 blocks from the goal, on open sand a soldier can walk from, far from the posts and from any colony.
// Its flag, store, lantern and walls are those of an outpost, and leave with the operation (landsClear)
function landsCampSite(s, op) {
  const level = frontLevel(s), high = (x, z) => frontHigh(level, x, z), colonies = frontColonies(s), home = landsHomes(level)
  const goal = op.land == 'habbanya' ? op.site : landsPoint(op, LANDS_START, 0)
  // Habbanya: between two posts first. The Basin: behind the start
  const first = op.land == 'habbanya' ? [90, 210, 330, 60, 120, 180, 240, 300, 360] : [0, 15, -15, 30, -30, 45, -45]
  const base = op.land == 'habbanya' ? 0 : Math.atan2(op.site.dz, op.site.dx) * 180 / Math.PI
  let spare = null
  for (let i = 0; i < first.length; i++) {
    for (let k = 0; k < LANDS_FROM.length; k++) {
      let a = (base + first[i]) * Math.PI / 180, x = Math.floor(op.site.x + Math.cos(a) * LANDS_FROM[k]), z = Math.floor(op.site.z + Math.sin(a) * LANDS_FROM[k])
      let at = { x: x, z: z }
      if (!fieldLoaded(s, x - 8, z - 8) || !fieldLoaded(s, x + 8, z + 8) || !frontClear(colonies, x, z) || !frontErg(level, x, z) || home(at)) continue
      if (!spare) spare = at
      if (campRelief(level, x, z) <= LANDS_ROUGH && landsWalk(high, [at, goal])) return at
    }
  }
  return spare
}
function landsCampRaise(s, op) {
  if (!op.plan || !op.site.firm) return
  if (!op.camp) {
    let at = landsCampSite(s, op)
    if (!at) return
    op.camp = at
    landsPut(s)
  }
  const at = op.camp
  if (op.camp.built || !fieldLoaded(s, at.x - 8, at.z - 8) || !fieldLoaded(s, at.x + 8, at.z + 8)) return
  op.camp.built = true
  outpostBuild(s, { x: at.x, z: at.z, house: op.house, blocks: op.blocks })
  landsPut(s)
  landsNear(s, op).forEach(p => p.tell(TR('lnd.camp', Math.floor(at.x), Math.floor(at.z)).color('gold')))
  landsNear(s, op).forEach(landsDesert)
}

// ---------- each second ----------
function landsUpkeep(s, op, near) {
  if (op.plan && op.reserve === undefined) op.reserve = Math.max(0, landsForce(op) - op.men.length) // saved before the reserve
  if (near.length && op.plan && landsFeed(op)) landsPut(s)
  landsWait(s, op)
}

// ---------- one more order ----------
function landsReinforce(s, p) {
  const op = landsMine(s, p)
  if (!op || !landsFed(op)) return landsNo(p, 'none')
  if (op.state != 'work') return landsNo(p, 'fight')
  if (op.payer != frontId(p)) return landsNo(p, 'first') // one purse, one owner: it goes back to a single hand
  if (landsBrought(op) >= LANDS_ORDERS) return landsNo(p, 'full', LANDS_ORDERS)
  if (!landsTakes(s, p, { order: 1 })) return false
  landsReinforced(op)
  op.hands[frontId(p)] = 1
  landsPut(s)
  landsTell(s, op.house, TR('lnd.reinforced', String(p.username), op.men.length, op.reserve).color('gold'))
  return true
}
