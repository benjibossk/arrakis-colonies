// Non-lethal hand weapons and lingering poisons, in the game. Settings and rules: dune_handarms_engine.js.
// /dune_handarms on|off and /dune_handarms pvp on|off (operator); the lots open the first (dune_lots_engine.js), the second starts closed. Closed: the items can be
// crafted and do nothing; every creature gets its AI back and every lingering poison is removed.

const HNA_DAZE_TAG = 'dune_hna_dazed'
let hnaBook = {}       // the dazed and the immune (dune_handarms_engine.js)
let hnaBodies = {}     // id -> the entity, to give back what the daze took
let hnaShots = []      // needles in flight
let hnaBombs = []      // grenades in flight
let hnaSnares = []     // snares set; not saved: a restart takes them up
let hnaHolds = []      // garrotes being tightened
let hnaMarks = []      // the mark an inkvine leaves
let hnaClock = 0

const hnaOn = s => s.persistentData.getBoolean('dune_handarms')
const hnaPvp = s => s.persistentData.getBoolean('dune_handarms_pvp')
const hnaTime = s => Number(s.overworld().time)
const hnaId = en => String(en.uuid)
const hnaAt = (level, id, at, count) => level.server.runCommandSilent(
  `execute in ${level.dimension} run particle ${id} ${at.x.toFixed(2)} ${at.y.toFixed(2)} ${at.z.toFixed(2)} 0.2 0.2 0.2 0.01 ${count} force`)
const hnaSound = (level, at, sound, pitch) => soundAt(level, at.x.toFixed(1), at.y.toFixed(1), at.z.toFixed(1), sound, 'player', 1, pitch)
const hnaSay = (p, key, color) => p.setStatusMessage(TR('hna.' + key).color(color))
const hnaDuelling = en => !!en && (en.tags.contains('dune_duel') || (en.isPlayer() && !!(boutOf(en) || duelOf(en))))

// what the rules ask about a creature, seen by whoever strikes it
function hnaLook(t, by) {
  const type = String(t.type), player = t.isPlayer(), camp = player ? '' : duneCampOf(t)
  let ally = false
  if (by) {
    if (player) ally = planTeam(by).indexOf(hnaId(t)) >= 0 || (getFaction(by) != '' && getFaction(by) == getFaction(t))
    else if (camp) ally = duneIsFriend(getFaction(by), camp)
    else if (type.indexOf('dune_creatures:') == 0) {
      let house = type.slice(15).split('_')[0]
      ally = t.tags.contains('dune_front_ours') || t.tags.contains('dune_wounded') || (getFaction(by) != '' && duneIsFriend(getFaction(by), house))
    }
  }
  return {
    player: player, self: !!by && hnaId(t) == hnaId(by), living: !!t.living && t.alive,
    noAI: !player && (typeof t.isNoAi != 'function' || t.isNoAi() == true),
    invulnerable: !player && t.isInvulnerable() == true,
    villager: type == 'minecraft:villager' || type == 'minecraft:wandering_trader' || type.indexOf('minecolonies:citizen') == 0 || type.indexOf('minecolonies:visitor') == 0,
    // a person of the mod who belongs to no camp: a merchant, a story or city character
    merchant: type == 'easy_npc:humanoid' && !camp,
    ally: ally, has: tag => t.tags.contains(tag) == true
  }
}
function hnaJudge(by, t) {
  const s = t.level.server
  return hnaTarget(hnaLook(t, by), { on: hnaOn(s), pvp: hnaPvp(s), serverPvp: s.isPvpAllowed() == true, duel: hnaDuelling(by) || hnaDuelling(t) })
}
function hnaRefuse(by, why) {
  if (by && why != 'closed') hnaSay(by, 'no_' + why, 'gray')
}
const hnaStick = (p, verb) => p.level.server.runCommandSilent(
  `attribute ${p.username} minecraft:generic.jump_strength modifier ${verb}`)

// The daze itself. true when it took.
function hnaStrike(by, t, kind) {
  const why = hnaJudge(by, t), s = t.level.server, id = hnaId(t), now = hnaTime(s)
  if (why == 'resist') {
    t.potionEffects.add('minecraft:slowness', HNA.resist, 0)
    if (by) hnaSay(by, 'resists', 'gold')
    return false
  }
  // someone already dazed has no AI: say that he is immune, not that he is out of reach
  if (hnaBook[id] && now < hnaBook[id].free) { if (by) hnaSay(by, 'immune', 'gray'); return false }
  if (why != 'ok') { hnaRefuse(by, why); return false }
  const ticks = hnaDaze(hnaBook, id, kind, now)
  if (!ticks) return false
  hnaBook[id].ai = true
  hnaBodies[id] = t
  if (t.isPlayer()) {
    t.potionEffects.add('minecraft:slowness', ticks, 6)
    t.potionEffects.add('minecraft:mining_fatigue', ticks, 3)
    t.potionEffects.add('minecraft:weakness', ticks, 2)
    hnaStick(t, 'add dune:hna_daze -1 add_multiplied_total')
    hnaSay(t, 'dazed', 'red')
  } else {
    t.addTag(HNA_DAZE_TAG)
    t.setNoAi(true)
  }
  hnaAt(t.level, 'minecraft:electric_spark', { x: t.x, y: t.y + t.eyeHeight, z: t.z }, 12)
  hnaSound(t.level, t, 'minecraft:block.beacon.deactivate', 1.8)
  return true
}
// gives back what a daze took from a creature
function hnaFree(t) {
  if (t.isPlayer()) { hnaStick(t, 'remove dune:hna_daze'); return }
  t.removeTag(HNA_DAZE_TAG)
  if (hnaGiveBack(tag => t.tags.contains(tag) == true)) t.setNoAi(false)
}
function hnaWakeAll(all, now) {
  hnaWake(hnaBook, now, all).forEach(id => {
    let t = hnaBodies[id]
    delete hnaBodies[id]
    if (t && !t.isRemoved()) hnaFree(t)   // unloaded: its tag gives it back when it loads again
  })
}
// for dune_officers.js
const hnaOfficerYields = (v, health) => hnaYields(health, v.maxHealth, hnaOn(v.level.server) && hnaDazed(hnaBook, hnaId(v), hnaTime(v.level.server)))

// a creature that was unloaded, or a server that stopped, while it was dazed
EntityEvents.spawned(e => {
  const t = e.entity
  if (t.isPlayer() || !t.tags.contains(HNA_DAZE_TAG)) return
  e.server.scheduleInTicks(1, () => { if (!t.isRemoved() && !hnaDazed(hnaBook, hnaId(t), hnaTime(t.level.server))) hnaFree(t) })
})
ServerEvents.unloaded(e => { if (e.server) hnaWakeAll(true, 0) })
PlayerEvents.loggedIn(e => {
  const p = e.player
  hnaStick(p, 'remove dune:hna_daze')
  if (!hnaOn(e.server)) hnaCure(p)
})

// ---------- wear and ammunition ----------
function hnaWear(p, stack) {
  if (p.isCreative()) return
  const worn = stack.damageValue + 1
  if (worn >= stack.maxDamage) stack.count--
  else stack.damageValue = worn
}
const hnaReady = (p, stack) => !p.isSpectator() && !p.getCooldowns().isOnCooldown(stack.item)
const hnaRest = (p, stack, kind) => p.getCooldowns().addCooldown(stack.item, HNA.cooldown[kind])
const hnaShieldUp = t => !t.tags.contains('dune_boss') && BOUCLIER.isOn(t)

// ---------- aim ----------
function hnaBlocked(level, a) { return level.getBlock(Math.floor(a.x), Math.floor(a.y), Math.floor(a.z)).blockState.blocksMotion() }
function hnaAround(level, at, r) {
  const list = []
  level.getEntitiesWithin(AABB.of(at.x - r, at.y - r - 1, at.z - r, at.x + r, at.y + r, at.z + r)).forEach(t => { if (t.living && t.alive) list.push(t) })
  return list
}
const hnaTouches = (t, a) => Math.hypot(t.x - a.x, t.z - a.z) < 0.7 && a.y > t.y - 0.2 && a.y < t.y + t.eyeHeight + 0.5
// the first creature along the look, within reach and not behind a wall
function hnaAim(p, reach) {
  const l = p.getLookAngle()
  let d, at, found
  for (d = 0.5; d <= reach; d += 0.25) {
    at = { x: p.x + l.x() * d, y: p.eyeY + l.y() * d, z: p.z + l.z() * d }
    if (hnaBlocked(p.level, at)) return null
    found = hnaAround(p.level, at, 1.5).find(t => hnaId(t) != hnaId(p) && hnaTouches(t, at) == true)
    if (found) return found
  }
  return null
}

// ---------- stunner and grenade: visible, slow, can be stepped aside ----------
function hnaThrow(p, speed) {
  const l = p.getLookAngle()
  return { x: p.x, y: p.eyeY - 0.1, z: p.z, dx: l.x() * speed, dy: l.y() * speed, dz: l.z() * speed, gone: 0, age: 0, level: p.level, owner: p }
}
ItemEvents.rightClicked('dune:stunner', e => {
  const p = e.player, s = p.server
  if (!hnaReady(p, e.item)) return
  if (!hnaOn(s)) return hnaSay(p, 'closed', 'gray')
  if (!p.isCreative() && !hasItem(p, 'dune:stunner_needle')) return hnaSay(p, 'no_needle', 'red')
  hnaShots.push(hnaThrow(p, HNA.needle.speed))
  hnaRest(p, e.item, 'needle')
  p.swing(e.hand, true)
  hnaSound(p.level, p, 'minecraft:item.crossbow.shoot', 1.6)
  if (!p.isCreative()) s.runCommandSilent(`clear ${p.username} dune:stunner_needle 1`)
  hnaWear(p, e.item)
})
// a House shield dome stops the needle at its edge
function hnaDome(s, level, from, to) {
  if (typeof hshAll != 'function') return false
  const dim = String(level.dimension)
  return hshAll(s).some(st => {
    if (st.dim != dim || !hshLive(st) || !hshLoaded(s, st) || hshInside(st, from)) return false
    let at = hshEntry(st, from, to)
    return !!at && hshUp(st, hshSide(st, at.x, at.z)) == true
  })
}
// false once the needle is spent
function hnaNeedle(s, k) {
  const next = { x: k.x + k.dx, y: k.y + k.dy, z: k.z + k.dz }
  if (hnaDome(s, k.level, k, next)) return false
  k.x = next.x
  k.y = next.y
  k.z = next.z
  k.gone += HNA.needle.speed
  if (k.gone > HNA.needle.range || hnaBlocked(k.level, k)) return false
  hnaAt(k.level, 'minecraft:crit', k, 2)
  let hit = hnaAround(k.level, k, 1.5).find(t => hnaId(t) != hnaId(k.owner) && hnaTouches(t, k) == true)
  if (!hit) return true
  hnaStrike(k.owner, hit, 'needle')   // a needle goes through a body shield
  return false
}
ItemEvents.rightClicked('dune:stun_grenade', e => {
  const p = e.player
  if (!hnaReady(p, e.item)) return
  if (!hnaOn(p.server)) return hnaSay(p, 'closed', 'gray')
  hnaBombs.push(hnaThrow(p, HNA.grenade.speed))
  hnaRest(p, e.item, 'grenade')
  p.swing(e.hand, true)
  hnaSound(p.level, p, 'minecraft:entity.snowball.throw', 0.7)
  if (!p.isCreative()) e.item.count--
})
function hnaBoom(k) {
  const list = hnaAround(k.level, k, HNA.grenade.radius).map(t => ({ t: t, d: Math.hypot(t.x - k.x, t.y + 0.9 - k.y, t.z - k.z) }))
  hnaBurst(list).forEach(q => {
    let t = q.t
    // the thrower is not spared by his own blast
    if (hnaId(t) == hnaId(k.owner)) { t.potionEffects.add('minecraft:slowness', HNA.daze.grenade, 2); return }
    if (hnaShieldUp(t)) { BOUCLIER.stop(t, k.owner); return }
    hnaStrike(k.owner, t, 'grenade')
  })
  hnaAt(k.level, 'minecraft:flash', k, 1)
  hnaSound(k.level, k, 'minecraft:entity.firework_rocket.large_blast', 1.4)
}
function hnaBomb(k) {
  k.age++
  const next = { x: k.x + k.dx, y: k.y + k.dy, z: k.z + k.dz }
  if (hnaBlocked(k.level, next)) { k.dx = 0; k.dy = 0; k.dz = 0 }   // it lies where it landed
  else { k.x = next.x; k.y = next.y; k.z = next.z; k.dy -= 0.05 }
  hnaAt(k.level, 'minecraft:smoke', k, 2)
  if (k.age < HNA.grenade.fuse) return true
  hnaBoom(k)
  return false
}

// ---------- baton ----------
EntityEvents.beforeHurt(e => {
  const p = e.source.actual, v = e.entity
  if (!p || !p.isPlayer() || String(p.mainHandItem.id) != 'dune:stun_baton') return
  const direct = e.source.immediate, stack = p.mainHandItem
  if (!direct || direct.id != p.id || !hnaOn(v.level.server) || !hnaReady(p, stack)) return
  if (hnaShieldUp(v) && !p.isCrouching()) return   // the shield rules say what a fast blow does
  const why = hnaJudge(p, v)
  if (why != 'ok' && why != 'resist') return
  e.damage = hnaBlow('baton', v.health)
  hnaStrike(p, v, 'baton')
  hnaRest(p, stack, 'baton')
  hnaWear(p, stack)
})

// ---------- inkvine whip: pain and a mark, no daze ----------
ItemEvents.rightClicked('dune:inkvine_whip', e => {
  const p = e.player, s = p.server
  if (!hnaReady(p, e.item)) return
  if (!hnaOn(s)) return hnaSay(p, 'closed', 'gray')
  hnaRest(p, e.item, 'whip')
  p.swing(e.hand, true)
  hnaSound(p.level, p, 'minecraft:entity.fishing_bobber.throw', 0.5)
  const t = hnaAim(p, HNA.whipReach)
  if (!t) return
  const why = hnaJudge(p, t)
  if (why != 'ok' && why != 'resist') return hnaRefuse(p, why)
  if (hnaShieldUp(t) && !p.isCrouching()) { BOUCLIER.stop(t, p); return }
  let damage = hnaBlow('whip', t.health)
  if (why == 'resist') damage = damage / 2
  if (damage > 0) s.runCommandSilent(`damage ${t.uuid} ${damage} minecraft:player_attack by ${p.username}`)
  t.potionEffects.add('minecraft:slowness', why == 'resist' ? HNA.resist : 40, 0)
  hnaMarks.push({ t: t, left: 200 })
  hnaWear(p, e.item)
})

// ---------- shigawire: a snare on the ground, or a garrote from behind ----------
BlockEvents.rightClicked(e => {
  const p = e.player
  if (!p || String(e.hand) != 'MAIN_HAND' || String(p.mainHandItem.id) != 'dune:shigawire_snare' || p.isCrouching()) return
  if (String(e.facing) != 'up' || !hnaReady(p, p.mainHandItem)) return
  if (!hnaOn(p.server)) { hnaSay(p, 'closed', 'gray'); return }
  const stack = p.mainHandItem
  hnaSnares = hnaSnareAdd(hnaSnares, { owner: hnaId(p), by: p, level: p.level, x: e.block.x + 0.5, y: e.block.y + 1, z: e.block.z + 0.5, left: HNA.snareLife })
  hnaSay(p, 'snare_set', 'green')
  hnaRest(p, stack, 'snare')
  if (!p.isCreative()) stack.count--
})
// a blow on the ground where it lies tears it up
BlockEvents.leftClicked(e => {
  if (!hnaSnares.length || !e.player) return
  const x = e.block.x + 0.5, y = e.block.y + 1, z = e.block.z + 0.5, dim = String(e.player.level.dimension)
  const left = hnaSnares.filter(q => !(q.x == x && q.y == y && q.z == z && String(q.level.dimension) == dim))
  if (left.length < hnaSnares.length) hnaSay(e.player, 'snare_torn', 'gray')
  hnaSnares = left
})
function hnaSnareTick(s) {
  hnaSnares = hnaSnares.filter(q => {
    q.left -= 4
    if (q.left <= 0) return false
    if (hnaClock % 20 == 0) hnaAt(q.level, 'minecraft:wax_off', q, 3)
    let prey = hnaAround(q.level, q, 0.7).find(t => hnaId(t) != q.owner && Math.abs(t.y - q.y) < 0.6 && hnaJudge(q.by, t) == 'ok')
    if (!prey) return true
    return !hnaStrike(q.by, prey, 'snare')
  })
}
// behind a creature that is not after you
function hnaBehind(p, t) {
  const l = t.getLookAngle(), dx = p.x - t.x, dz = p.z - t.z
  return l.x() * dx + l.z() * dz < 0 && Math.hypot(dx, dz) < 2.5
}
const hnaUnaware = (p, t) => !t.target || hnaId(t.target) != hnaId(p)
ItemEvents.entityInteracted(e => {
  const p = e.player, t = e.target
  if (!p || !t || String(e.hand) != 'MAIN_HAND' || String(p.mainHandItem.id) != 'dune:shigawire_snare' || !p.isCrouching()) return
  if (!hnaOn(p.server)) { hnaSay(p, 'closed', 'gray'); return }
  if (t.isPlayer() || !hnaReady(p, p.mainHandItem) || hnaHolds.some(h => hnaId(h.p) == hnaId(p))) return
  const why = hnaJudge(p, t)
  if (why != 'ok') { hnaRefuse(p, why == 'resist' ? 'kept' : why); return }
  if (!hnaBehind(p, t) || !hnaUnaware(p, t)) { hnaSay(p, 'garrote_behind', 'gray'); return }
  hnaHolds.push({ p: p, t: t, left: 40 })
  hnaSay(p, 'garrote_hold', 'yellow')
  e.cancel()
})
function hnaHoldTick(s) {
  hnaHolds = hnaHolds.filter(h => {
    let p = h.p, t = h.t
    if (p.isRemoved() || t.isRemoved() || !t.alive || !p.isCrouching() || String(p.mainHandItem.id) != 'dune:shigawire_snare' || !hnaBehind(p, t)) {
      hnaSay(p, 'garrote_lost', 'gray')
      return false
    }
    h.left--
    if (h.left > 0) return true
    let damage = hnaBlow('snare', t.health), stack = p.mainHandItem
    if (!hnaStrike(p, t, 'snare')) return false
    if (damage > 0) s.runCommandSilent(`damage ${t.uuid} ${damage} minecraft:player_attack by ${p.username}`)
    hnaRest(p, stack, 'snare')
    if (!p.isCreative()) stack.count--
    return false
  })
}

// ---------- chaumas and residual poison ----------
const hnaPoisonOpen = s => hnaOn(s) && hnaPvp(s) && s.isPvpAllowed() == true
const hnaKind = stack => {
  const data = stack.isEmpty() ? null : stack.get($PoisonData.CUSTOM_DATA)
  return data == null ? '' : String(data.copyTag().getString('dune_hna'))
}
function hnaTaint(e, kind) {
  const p = e.player, held = e.item, other = p.getItemInHand('off_hand')
  if (String(e.hand) != 'MAIN_HAND') return
  if (!hnaOn(p.server)) return hnaSay(p, 'closed', 'gray')
  if (!hnaPoisonOpen(p.server)) return hnaSay(p, 'no_pvp', 'gray')
  if (!poisonFood(other) || poisonIn(other)) return p.tell(TR('poison.how').color('gray'))
  const one = other.copy()
  one.setCount(1)
  const tag = one.get($PoisonData.CUSTOM_DATA) == null ? new $CompoundTag() : one.get($PoisonData.CUSTOM_DATA).copyTag()
  tag.putBoolean('dune_poison', true)   // the snooper and the bags search find it like any other
  tag.putString('dune_hna', kind)
  one.set($PoisonData.CUSTOM_DATA, $PoisonTag.of(tag))
  other.shrink(1)
  held.shrink(1)
  p.give(one)
  p.tell(TR('poison.done').color('dark_green'))
  e.cancel()
}
ItemEvents.rightClicked('dune:chaumas', e => { hnaTaint(e, 'chaumas') })
ItemEvents.rightClicked('dune:residual_poison', e => { hnaTaint(e, 'residual') })

// called by dune_poison.js when tainted food is eaten; true when it was one of these two
function hnaAte(p, stack) {
  const kind = hnaKind(stack), d = p.persistentData
  if (!kind) return false
  if (!hnaPoisonOpen(p.server)) return true
  if (d.getDouble('poison_immune') > hnaTime(p.server)) { p.tell(TR('poison.immune').color('green')); return true }
  if (kind == 'chaumas') {
    d.putInt('hna_chaumas', HNA.onset)
    p.potionEffects.add('minecraft:nausea', HNA.onset, 0)
    p.tell(TR('hna.chaumas_felt').color('dark_red'))
  } else {
    hnaSaveResidual(p, hnaResidual())
    p.tell(TR('hna.residual_felt').color('dark_red'))
  }
  return true
}
const hnaReadResidual = p => p.persistentData.getInt('hna_res_left') > 0
  ? { left: p.persistentData.getInt('hna_res_left'), paid: p.persistentData.getInt('hna_res_paid') } : null
function hnaSaveResidual(p, r) {
  const d = p.persistentData, had = d.getInt('hna_res_left') > 0
  d.putInt('hna_res_left', r ? r.left : 0)
  d.putInt('hna_res_paid', r ? r.paid : 0)
  if (!r && !had) return
  const who = `attribute ${p.username} minecraft:generic.max_health modifier`
  p.server.runCommandSilent(`${who} remove dune:hna_residual`)
  if (hnaActive(r)) p.server.runCommandSilent(`${who} add dune:hna_residual -4 add_value`)
}
// every trace of this lot on a player
function hnaCure(p) {
  p.persistentData.putInt('hna_chaumas', 0)
  hnaSaveResidual(p, null)
}
function hnaPlayerStep(s, p, ticks) {
  const d = p.persistentData, open = hnaOn(s)
  let wait = d.getInt('hna_chaumas')
  if (wait > 0) {
    if (!open) d.putInt('hna_chaumas', 0)
    else {
      d.putInt('hna_chaumas', Math.max(0, wait - ticks))
      if (wait <= ticks) poisonStrike(p)
    }
  }
  const r = hnaReadResidual(p)
  if (!r) return
  const next = hnaResidualStep(r, ticks, open && hnaPvp(s))
  hnaSaveResidual(p, next)
  if (next) p.potionEffects.add('minecraft:unluck', 60, 0)   // the sign stays in sight, even held off
  else p.tell(TR('hna.residual_gone').color('green'))
}
ItemEvents.rightClicked('dune:counter_dose', e => {
  const p = e.player, r = hnaReadResidual(p)
  if (!r) return hnaSay(p, 'no_residual', 'gray')
  hnaSaveResidual(p, hnaCounterDose(r))
  e.item.shrink(1)
  p.give('minecraft:glass_bottle')
  p.tell(TR('hna.held_off').color('green'))
})
ItemEvents.rightClicked('dune:full_antidote', e => {
  const p = e.player
  hnaCure(p)
  p.persistentData.putDouble('poison_immune', hnaTime(p.server) + POISON.immune)
  ;['wither', 'poison', 'nausea', 'unluck'].forEach(n => p.server.runCommandSilent(`effect clear ${p.username} minecraft:${n}`))
  e.item.shrink(1)
  p.give('minecraft:glass_bottle')
  p.tell(TR('poison.cured', String(POISON.immune / 1200)).color('green'))
})
ItemEvents.rightClicked('dune:snooper', e => {
  if (hnaReadResidual(e.player)) e.player.tell(TR('hna.residual_found').color('red'))
})

// ---------- cibus hood: who wears it is slower to be recognised (dune_ops_acts4.js, acts5.js) ----------
const hnaHooded = p => hnaOn(p.level.server) && String(p.getItemBySlot('head').id) == 'dune:cibus_hood'

// a plain item cannot be dragged into the head slot: a right click swaps it with what is on the head
const $HnaEnchantments = Java.loadClass('net.minecraft.world.item.enchantment.EnchantmentHelper')
const $HnaEnchantEffects = Java.loadClass('net.minecraft.world.item.enchantment.EnchantmentEffectComponents')
ItemEvents.rightClicked('dune:cibus_hood', e => {
  const p = e.player, worn = p.getItemBySlot('head')
  // a cursed helmet stays on: the swap is not a way around the curse of binding
  if ($HnaEnchantments.has(worn, $HnaEnchantEffects.PREVENT_ARMOR_CHANGE)) return hnaSay(p, 'no_binding', 'red')
  const hood = e.item.copy(), taken = worn.copy()
  p.setItemSlot('head', hood)
  p.setItemInHand(e.hand, taken)
  p.swing(e.hand, true)
  hnaSound(p.level, p, 'minecraft:item.armor.equip_leather', 1)
  e.cancel()
})

// ---------- tick ----------
ServerEvents.tick(e => {
  const s = e.server
  hnaClock++
  if (hnaClock % 20 == 0) s.players.forEach(p => hnaPlayerStep(s, p, 20))
  if (hnaShots.length) hnaShots = hnaShots.filter(k => hnaNeedle(s, k))
  if (hnaBombs.length) hnaBombs = hnaBombs.filter(k => hnaBomb(k))
  if (hnaHolds.length) hnaHoldTick(s)
  if (hnaSnares.length && hnaClock % 4 == 0) hnaSnareTick(s)
  if (hnaMarks.length && hnaClock % 10 == 0) hnaMarks = hnaMarks.filter(m => {
    m.left -= 10
    if (m.left <= 0 || m.t.isRemoved() || !m.t.alive) return false
    hnaAt(m.t.level, 'minecraft:witch', { x: m.t.x, y: m.t.y + 1, z: m.t.z }, 2)
    return true
  })
  for (let id in hnaBook) { hnaWakeAll(false, hnaTime(s)); break }
})

// ---------- switches and the smugglers ----------
function hnaSet(s, on) {
  s.persistentData.putBoolean('dune_handarms', on)
  if (on) return
  hnaWakeAll(true, 0)
  hnaShots = []
  hnaBombs = []
  hnaSnares = []
  hnaHolds = []
  hnaMarks = []
  s.players.forEach(p => hnaCure(p))
}
// called by dune_poison.js under the smugglers' own goods
function hnaShop(s, p) {
  if (!hnaOn(s)) return
  Object.keys(HNA.price).forEach(id => dvTellraw(s, p, [dvButton('poison.buy', 'gold', '/dune_handarms buy ' + id, { translate: 'item.dune.' + id }, String(HNA.price[id]))]))
}
function hnaBuy(s, p, id) {
  const price = HNA.price[id]
  if (!price || !hnaOn(s)) return
  if (!poisonSeller(p) || getRep(p, 'smugglers') < 0) { p.tell(TR('poison.far').color('red')); return }
  if (dvCount(p, 'dune:solari') < price) { p.tell(TR('poison.poor', String(price)).color('red')); return }
  dvTake(p, 'dune:solari', price, 'handarms')
  p.give(Item.of('dune:' + id))
}

ServerEvents.commandRegistry(e => {
  const C = e.commands, A = e.arguments
  const flip = (on, run, said) => C.literal(on ? 'on' : 'off').requires(src => src.hasPermission(2)).executes(c => {
    const s = c.source.server
    s.scheduleInTicks(1, () => run(s, on))
    c.source.sendSystemMessage(TR('hna.' + said + (on ? 'on' : 'off')))
    return 1
  })
  const pvp = (s, on) => { s.persistentData.putBoolean('dune_handarms_pvp', on); if (!on) s.players.forEach(p => hnaCure(p)) }
  let root = C.literal('dune_handarms').then(flip(true, hnaSet, 'switched_')).then(flip(false, hnaSet, 'switched_'))
  root = root.then(C.literal('pvp').then(flip(true, pvp, 'pvp_')).then(flip(false, pvp, 'pvp_')))
  root = root.then(C.literal('buy').then(C.argument('item', A.STRING.create(e)).executes(c => {
    const p = c.source.player, s = c.source.server, id = String(A.STRING.getResult(c, 'item'))
    if (!p) return 0
    s.scheduleInTicks(1, () => hnaBuy(s, p, id))
    return 1
  })))
  e.register(root)
})
