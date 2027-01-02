// The Cinder Rake in the game. Settings and rules: dune_flm_engine.js.
// /dune_flm on|off (operator); the lots open it (dune_lots_engine.js). Closed: the items can be crafted and do nothing; jets stop, sleds come
// back to their owners and an armed soldier is a plain soldier again. No block is ever set alight, placed or broken.

let flmJets = {}       // who holds a burning nozzle -> { who, until, steps, hose: [] }
let flmMen = {}        // id -> an armed soldier: { en, until, next, seen, dir, steps, sled }
let flmClock = 0
let flmSpawning = false

const flmOn = s => s.persistentData.getBoolean('dune_flm')
const flmSay = (p, key, color) => p.setStatusMessage(TR('flm.' + key).color(color))
function flmRead(s, key) {
  const raw = String(s.persistentData.getString(key))
  return raw ? JSON.parse(raw) : []
}
const flmWrite = (s, key, list) => s.persistentData.putString(key, JSON.stringify(list))
// the sleds set down by players: { id, owner, dim, x, y, z, fuel, ticks }
const flmSleds = s => flmRead(s, 'dune_flm_sleds')
const flmKeepSleds = (s, list) => flmWrite(s, 'dune_flm_sleds', list)
const flmRun = (level, cmd) => level.server.runCommandSilent(`execute in ${level.dimension} run ${cmd}`)
const flmBlocked = level => a => hnaBlocked(level, a)
const flmMiddle = t => ({ x: t.x, y: t.y + t.eyeHeight * 0.55, z: t.z, width: t.bbWidth })

// ---------- what is seen of a sled and of its hose ----------
function flmDisplay(level, item, x, y, z, tags, scale, lift) {
  const d = level.createEntity('minecraft:item_display')
  d.mergeNbt(`{item:{id:"dune:${item}",count:1},item_display:"none",teleport_duration:3,interpolation_duration:3,` +
    `transformation:{left_rotation:[0f,0f,0f,1f],right_rotation:[0f,0f,0f,1f],translation:[0f,${lift}f,0f],scale:[1f,1f,${scale.toFixed(3)}f]}}`)
  d.setPosition(x, y, z)
  tags.forEach(t => d.addTag(t))
  flmSpawning = true
  try { d.spawn() } finally { flmSpawning = false }
  return d
}
function flmShowSled(level, sled) {
  flmDisplay(level, 'flm_sled', sled.x, sled.y, sled.z, ['dune_flm_gear', 'flm_s' + sled.id], 1, 0.5)
  const hit = level.createEntity('minecraft:interaction')
  hit.mergeNbt('{width:1.4f,height:1.3f,response:1b}')
  hit.setPosition(sled.x, sled.y, sled.z)
  hit.addTag('dune_flm_gear')
  hit.addTag('flm_s' + sled.id)
  flmSpawning = true
  try { hit.spawn() } finally { flmSpawning = false }
}
const flmHideSled = (s, sled) => s.runCommandSilent(`execute in ${sled.dim} run kill @e[tag=flm_s${sled.id}]`)
function flmHoseDraw(level, jet, outlet, hand) {
  const at = flmHose(outlet, hand, 6)
  for (let i = 0; i < 6; i++) {
    let a = at[i], b = at[i + 1], turn = flmAngles(a, b), len = flmDist(a, b)
    let d = jet.hose[i]
    if (!d || d.isRemoved()) d = jet.hose[i] = flmDisplay(level, 'flm_hose', (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, ['dune_flm_hose'], len, 0.43)
    d.mergeNbt(`{Rotation:[${turn.across.toFixed(1)}f,${turn.down.toFixed(1)}f],start_interpolation:0,` +
      `transformation:{left_rotation:[0f,0f,0f,1f],right_rotation:[0f,0f,0f,1f],translation:[0f,0.43f,0f],scale:[1f,1f,${len.toFixed(3)}f]}}`)
    d.setPosition((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
  }
}
const flmHoseDrop = jet => { jet.hose.forEach(d => { if (d && !d.isRemoved()) d.discard() }); jet.hose = [] }
// gear left over by a restart or by a sled taken up while its ground was unloaded
EntityEvents.spawned(e => {
  const t = e.entity
  if (flmSpawning) return
  if (t.tags.contains('dune_flm_hose')) { e.cancel(); return }
  if (!t.tags.contains('dune_flm_gear')) return
  if (!flmSleds(e.server).some(q => t.tags.contains('flm_s' + q.id) == true)) e.cancel()
})

// ---------- the jet ----------
// who the flame may bite, for a player and for a soldier of the House
function flmPlayerMayBurn(p, t) {
  const s = p.server
  return flmBurns(hnaTarget(hnaLook(t, p), { on: flmOn(s), pvp: hnaPvp(s), serverPvp: s.isPvpAllowed() == true, duel: hnaDuelling(p) || hnaDuelling(t) }))
}
function flmSoldierMayBurn(t) {
  if (hnaDuelling(t)) return false
  if (t.isPlayer()) return !t.isCreative() && !t.isSpectator() && !duneIsFriend(getFaction(t), 'harkonnen')
  return t.tags.contains('dune_field_ours')
}
function flmFlames(level, from, dir, reach) {
  for (let d = 1; d <= reach; d += 1) {
    let w = (0.06 + d * 0.05).toFixed(2)
    flmRun(level, `particle minecraft:flame ${(from.x + dir.x * d).toFixed(2)} ${(from.y + dir.y * d).toFixed(2)} ${(from.z + dir.z * d).toFixed(2)} ${w} ${w} ${w} 0.02 4 force`)
  }
}
// one step of a jet: flames as far as the wall, and every other step the bite
function flmJet(level, by, from, dir, steps, mayBurn) {
  const s = level.server, blocked = flmBlocked(level)
  let reach = flmReach(blocked, from, dir)
  // the dome of a House shield stops the jet at its edge
  for (let d = 1; d <= reach; d += 1) {
    if (hnaDome(s, level, from, { x: from.x + dir.x * d, y: from.y + dir.y * d, z: from.z + dir.z * d })) { reach = d - 1; break }
  }
  flmFlames(level, from, dir, reach)
  if (steps % 4 == 0) soundAt(level, from.x.toFixed(1), from.y.toFixed(1), from.z.toFixed(1), 'minecraft:item.firecharge.use', 'player', 0.8, 0.6)
  if (!flmBites(steps)) return
  const half = FLM.range / 2 + 1
  hnaAround(level, { x: from.x + dir.x * half, y: from.y + dir.y * half, z: from.z + dir.z * half }, half + 1).forEach(t => {
    if (hnaId(t) == hnaId(by)) return
    let mid = flmMiddle(t)
    if (!flmInCone(from, dir, mid) || !flmClear(blocked, from, mid) || hnaDome(s, level, from, mid) || !mayBurn(t)) return
    s.runCommandSilent(`damage ${t.uuid} ${flmDamage(hnaShieldUp(t) == true)} minecraft:in_fire`)
    if (t.alive) t.setRemainingFireTicks(FLM.fire)
  })
}

// ---------- the player ----------
function flmStop(id) {
  if (!flmJets[id]) return
  flmHoseDrop(flmJets[id])
  delete flmJets[id]
}
function flmNearSled(p, list) {
  const dim = String(p.level.dimension), id = hnaId(p)
  return list.filter(q => q.owner == id && q.dim == dim && flmHoseOk(q, p)).sort((a, b) => flmDist(a, p) - flmDist(b, p))[0]
}
ItemEvents.rightClicked('dune:flm_rake', e => {
  const p = e.player, s = p.server, id = hnaId(p)
  if (String(e.hand) != 'MAIN_HAND' || p.isSpectator()) return
  if (!flmOn(s)) return flmSay(p, 'closed', 'gray')
  const sled = flmNearSled(p, flmSleds(s))
  if (!sled) return flmSay(p, 'no_sled', 'red')
  if (sled.fuel <= 0 && sled.ticks <= 0) return flmSay(p, 'empty', 'red')
  if (!flmAdmit(flmJets, id)) return flmSay(p, 'busy', 'gray')
  if (!flmJets[id]) flmJets[id] = { who: p, steps: 0, hose: [] }
  flmJets[id].until = flmClock + FLM.held
})
function flmPlayerStep(s, id, sleds) {
  const jet = flmJets[id], p = jet.who
  const sled = p.isRemoved() || !p.alive ? null : flmNearSled(p, sleds)
  if (!sled || flmClock > jet.until || String(p.mainHandItem.id) != 'dune:flm_rake' || !flmFeed(sled, FLM.step)) return flmStop(id)
  const l = p.getLookAngle(), dir = { x: l.x(), y: l.y(), z: l.z() }
  const from = { x: p.x, y: p.eyeY - 0.35, z: p.z }
  flmHoseDraw(p.level, jet, { x: sled.x, y: sled.y + 0.35, z: sled.z }, { x: p.x + dir.x * 0.4, y: p.y + 0.9, z: p.z + dir.z * 0.4 })
  flmJet(p.level, p, from, dir, jet.steps++, t => flmPlayerMayBurn(p, t))
  if (jet.steps % 4 == 0) p.setStatusMessage(TR('flm.fuel', String(sled.fuel)).color('gold'))
}

// ---------- the sled of a player ----------
BlockEvents.rightClicked(e => {
  const p = e.player
  if (!p || String(e.hand) != 'MAIN_HAND' || String(p.mainHandItem.id) != 'dune:flm_sled' || String(e.facing) != 'up') return
  const s = p.server, at = { x: e.block.x + 0.5, y: e.block.y + 1, z: e.block.z + 0.5 }
  if (!flmOn(s)) { flmSay(p, 'closed', 'gray'); return }
  const list = flmSleds(s)
  if (list.some(q => q.owner == hnaId(p))) { flmSay(p, 'one_sled', 'gray'); return }
  if (hnaBlocked(p.level, { x: at.x, y: at.y + 0.5, z: at.z })) { flmSay(p, 'no_room', 'red'); return }
  const sled = { id: Date.now().toString(36), owner: hnaId(p), dim: String(p.level.dimension), x: at.x, y: at.y, z: at.z, fuel: 0, ticks: 0 }
  list.push(sled)
  flmKeepSleds(s, list)
  flmShowSled(p.level, sled)
  if (!p.isCreative()) p.mainHandItem.count--
  flmSay(p, 'sled_set', 'green')
})
// a right click on a sled: spice fuel loads one flask; crouching with an empty hand takes it up
ItemEvents.entityInteracted(e => {
  const p = e.player, t = e.target
  if (!p || !t || String(e.hand) != 'MAIN_HAND' || String(t.type) != 'minecraft:interaction' || !t.tags.contains('dune_flm_gear')) return
  const s = p.server, list = flmSleds(s), sled = list.filter(q => t.tags.contains('flm_s' + q.id) == true)[0]
  if (!sled) return
  if (sled.owner != hnaId(p) && !p.hasPermissions(2)) return flmSay(p, 'not_yours', 'gray')
  const held = String(p.mainHandItem.id)
  if (held == 'dunemm:spice_fuel') {
    if (!flmLoad(sled)) return flmSay(p, 'full', 'gray')
    if (!p.isCreative()) p.mainHandItem.count--
    flmKeepSleds(s, list)
    flmSay2(p, sled)
  } else if (p.isCrouching() && p.mainHandItem.isEmpty()) {
    flmKeepSleds(s, list.filter(q => q.id != sled.id))
    flmHideSled(s, sled)
    flmReturn(p, sled)
    flmSay(p, 'sled_taken', 'green')
  } else flmSay2(p, sled)
})
const flmSay2 = (p, sled) => p.setStatusMessage(TR('flm.fuel', String(sled.fuel)).color('gold'))
function flmReturn(p, sled) {
  p.give('dune:flm_sled')
  if (flmGiveBack(sled) > 0) p.give(Item.of('dunemm:spice_fuel', flmGiveBack(sled)))
}
// sleds of players who were away when the lot was closed
function flmPay(s, p) {
  const owed = flmRead(s, 'dune_flm_owed'), id = hnaId(p)
  const mine = owed.filter(q => q.owner == id)
  if (!mine.length) return
  mine.forEach(q => flmReturn(p, q))
  flmWrite(s, 'dune_flm_owed', owed.filter(q => q.owner != id))
}
PlayerEvents.loggedIn(e => { flmPay(e.server, e.player) })
PlayerEvents.loggedOut(e => { flmStop(hnaId(e.player)) })

// ---------- the soldier of the House ----------
// called by dune_ambush.js with the men of a section: one of the troopers takes up the rake
function flmArm(s, fight, men) {
  const alive = Object.keys(flmMen).filter(i => !flmMen[i].en.isRemoved() && flmMen[i].en.alive).length
  if (!flmCanArm(flmOn(s), fight, alive)) return
  const t = men.filter(en => String(en.type) == 'dune_creatures:harkonnen_trooper' && en.alive && !en.tags.contains('dune_flm'))[0]
  if (!t) return
  fight.flm = 1
  t.addTag('dune_flm')
  s.runCommandSilent(`data merge entity ${t.uuid} {HandDropChances:[0f,0f],CustomName:'{"translate":"dune.flm.bearer","insertion":"dune:harkonnen/bruleur"}'}`)
  flmRun(t.level, `item replace entity ${t.uuid} weapon.mainhand with dune:flm_rake`)
  flmTake(t)
}
const flmTake = t => { flmMen[hnaId(t)] = { en: t, until: 0, next: 0, seen: 0, steps: 0, dir: null, sled: null, hose: [] } }
EntityEvents.spawned('dune_creatures:harkonnen_trooper', e => {
  const t = e.entity
  if (t.tags.contains('dune_flm') && flmOn(e.server)) flmTake(t)
})
function flmPack(s, man) {
  flmHoseDrop(man)
  if (man.sled) flmHideSled(s, man.sled)
  man.sled = null
}
// the soldier sets his sled down where the fight finds him; it is scenery, nothing can be taken from it
function flmSetDown(man) {
  const t = man.en, sled = { id: 'm' + hnaId(t).slice(0, 8), dim: String(t.level.dimension), x: t.x, y: t.y, z: t.z }
  flmSpawning = true
  try { flmDisplay(t.level, 'flm_sled', sled.x, sled.y, sled.z, ['dune_flm_gear', 'flm_s' + sled.id], 1, 0.5) } finally { flmSpawning = false }
  man.sled = sled
}
function flmManStep(s, id) {
  const man = flmMen[id], t = man.en
  if (t.isRemoved() || !t.alive) { flmPack(s, man); delete flmMen[id]; return }
  const from = { x: t.x, y: t.y + t.eyeHeight - 0.35, z: t.z }, blocked = flmBlocked(t.level)
  let foe = null
  if (flmClock >= man.until && flmClock >= man.next) {
    foe = hnaAround(t.level, from, FLM.range).filter(v => hnaId(v) != id && flmSoldierMayBurn(v) &&
      flmDist(from, flmMiddle(v)) <= FLM.range - 0.5 && flmClear(blocked, from, flmMiddle(v))).sort((a, b) => flmDist(a, t) - flmDist(b, t))[0]
  }
  if (man.sled && man.sled.dim != String(t.level.dimension)) flmPack(s, man)
  if (foe && !man.sled) flmSetDown(man)
  const state = flmBurst(man, flmClock, !!foe)
  if (state == 'start') man.dir = flmUnit(from, flmMiddle(foe))   // aimed once: stepping aside works
  if (man.sled && !flmHoseOk(man.sled, t)) {
    flmHoseDrop(man)
    t.getNavigation().moveTo(man.sled.x, man.sled.y, man.sled.z, 1.0)
    return
  }
  if (state == 'idle' || !man.sled) {
    flmHoseDrop(man)
    if (man.sled && flmClock - man.seen > FLM.packAway) flmPack(s, man)
    return
  }
  man.seen = flmClock
  t.getNavigation().stop()
  flmHoseDraw(t.level, man, { x: man.sled.x, y: man.sled.y + 0.35, z: man.sled.z }, { x: t.x + man.dir.x * 0.4, y: t.y + 0.9, z: t.z + man.dir.z * 0.4 })
  flmJet(t.level, t, from, man.dir, man.steps++, flmSoldierMayBurn)
}

// ---------- tick ----------
ServerEvents.tick(e => {
  flmClock++
  if (flmClock % FLM.step != 0) return
  const s = e.server, ids = Object.keys(flmJets)
  if (ids.length) {
    let sleds = flmSleds(s)
    ids.forEach(id => flmPlayerStep(s, id, sleds))
    // only the fuel is written back: a sled set down or taken up in the meantime stays so
    flmKeepSleds(s, flmSleds(s).map(q => sleds.filter(o => o.id == q.id)[0] || q))
  }
  Object.keys(flmMen).forEach(id => flmManStep(s, id))
})

// ---------- switch and the smugglers ----------
function flmDisarm(s, man) {
  const t = man.en
  flmPack(s, man)
  if (t.isRemoved()) return
  t.removeTag('dune_flm')
  s.runCommandSilent(`data remove entity ${t.uuid} CustomName`)
  flmRun(t.level, `item replace entity ${t.uuid} weapon.mainhand with dune:lame_harkonnen`)
}
function flmSet(s, on) {
  s.persistentData.putBoolean('dune_flm', on)
  if (on) { s.players.forEach(p => flmPay(s, p)); return }
  Object.keys(flmJets).forEach(id => flmStop(id))
  Object.keys(flmMen).forEach(id => flmDisarm(s, flmMen[id]))
  flmMen = {}
  const list = flmSleds(s)
  list.forEach(q => flmHideSled(s, q))
  flmKeepSleds(s, [])
  flmWrite(s, 'dune_flm_owed', flmRead(s, 'dune_flm_owed').concat(list))
  s.players.forEach(p => flmPay(s, p))
}
// called by dune_poison.js under the smugglers' own goods
function flmShop(s, p) {
  if (!flmOn(s)) return
  Object.keys(FLM.price).forEach(id => dvTellraw(s, p, [dvButton('poison.buy', 'gold', '/dune_flm buy ' + id, { translate: 'item.dune.' + id }, String(FLM.price[id]))]))
}
function flmBuy(s, p, id) {
  const price = FLM.price[id]
  if (!price || !flmOn(s)) return
  if (!poisonSeller(p) || getRep(p, 'smugglers') < 0) { p.tell(TR('poison.far').color('red')); return }
  if (dvCount(p, 'dune:solari') < price) { p.tell(TR('poison.poor', String(price)).color('red')); return }
  dvTake(p, 'dune:solari', price, 'flm')
  p.give(Item.of('dune:' + id))
}
ServerEvents.commandRegistry(e => {
  const C = e.commands, A = e.arguments
  const flip = on => C.literal(on ? 'on' : 'off').requires(src => src.hasPermission(2)).executes(c => {
    const s = c.source.server
    s.scheduleInTicks(1, () => flmSet(s, on))
    c.source.sendSystemMessage(TR('flm.switched_' + (on ? 'on' : 'off')))
    return 1
  })
  e.register(C.literal('dune_flm').then(flip(true)).then(flip(false))
    .then(C.literal('buy').then(C.argument('item', A.STRING.create(e)).executes(c => {
      const p = c.source.player, s = c.source.server, id = String(A.STRING.getResult(c, 'item'))
      if (!p) return 0
      s.scheduleInTicks(1, () => flmBuy(s, p, id))
      return 1
    }))))
})
