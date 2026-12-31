// Shield breakers and the enchantments against Dune foes, in the game. Settings and rules: dune_breakers_engine.js.
// /dune_breakers on|off (operator); the lots open it (dune_lots_engine.js). Closed: the launcher does nothing, enchantments are the game's own,
// nothing is capped or given. The launcher and the rocket can still be crafted.
//
// The rocket is slow: a field stops what is fast. It flies to the locked target, slows at the field, and takes its time to
// cross it. During that time the wearer can step away, a player can strike it down, enemies close by can knock it down.
// Then the shield is off for a while, for everyone who fights: the Warden, a champion, a soldier, one side of a house shield.

const BRK_HARD = Java.loadClass('fr.dune.pillards.Durete')
const BrkBox = Java.loadClass('net.minecraft.world.phys.AABB')

let brkShots = []        // the rockets in flight
let brkReady = false     // the Java side knows the switch
let brkSerial = 0

const brkOn = server => server.persistentData.getBoolean('dune_breakers')
function brkApply(server) { BRK_HARD.set(brkOn(server), BRK_ENCH.share, BRK_ENCH.max) }
function brkSet(server, on) {
  server.persistentData.putBoolean('dune_breakers', on)
  brkApply(server)
}

const brkSlowBlade = (server, foe) => brkOn(server) && foe && foe.isPlayer() && BRK_HARD.level(foe, 'dune:slow_blade') > 0
// the Warden counts this blow twice (dune_boss.js)
const brkWardenWeight = foe => foe && foe.level && brkSlowBlade(foe.level.server, foe) ? 2 : 1
// with the Warden's reward (dune_boss.js)
function brkReward(server, p) {
  if (brkOn(server)) server.runCommandSilent(`give ${p.username} minecraft:enchanted_book[minecraft:stored_enchantments={levels:{"dune:slow_blade":1}}] 1`)
}

EntityEvents.beforeHurt(e => {
  const v = e.entity, foe = e.source.actual
  if (!foe || v.isPlayer() || !foe.isPlayer() || !brkOn(e.server)) return
  const direct = e.source.immediate
  // the enchanted blade, through a shield: a slow blow by hand
  if (direct && direct.id == foe.id && foe.isCrouching() && BOUCLIER.isOn(v) && brkSlowBlade(e.server, foe)) e.damage = e.damage + BRK_BLADE
  const tags = []
  v.tags.forEach(t => tags.push(String(t)))
  const capped = brkBossCap(e.damage, tags)
  if (capped < e.damage) e.damage = capped
})

// ---------- targets ----------
const brkChest = t => ({ x: t.x, y: t.y + t.eyeHeight * 0.6, z: t.z })
const brkBlocked = (level, p) => level.getBlock(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)).blockState.blocksMotion()
function brkClear(level, a, b) {
  let n = Math.ceil(brkDist(a, b) * 2), k
  for (k = 1; k < n; k++) if (brkBlocked(level, { x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n, z: a.z + (b.z - a.z) * k / n })) return false
  return true
}
const brkShielded = t => t.tags.contains('dune_boss') ? t.tags.contains('dune_shield') : BOUCLIER.isOn(t)

// Why this shooter may not take that shield down, as a language key; null when they may
function brkRefused(p, t) {
  if (t.tags.contains('dune_champion')) {
    let run = typeof champMem != 'undefined' && champMem.run
    return run && run.f.ids.indexOf(String(p.uuid)) >= 0 ? null : 'brk.champion_other'
  }
  if (!t.isPlayer()) return null
  if (!p.server.isPvpAllowed()) return 'brk.pvp_off'
  const mine = getFaction(p)
  if (planTeam(p).indexOf(String(t.uuid)) >= 0 || (mine != '' && mine == getFaction(t))) return 'brk.ally'
  return null
}

// The side of a house shield the player looks at, from outside: { st, side, at }, or null
function brkDome(p, eye, look) {
  const server = p.server, dim = String(p.level.dimension)
  const far = { x: eye.x + look.x * BRK.range, y: eye.y + look.y * BRK.range, z: eye.z + look.z * BRK.range }
  let best = null, bestD = BRK.range + 1
  hshAll(server).forEach(st => {
    if (st.dim != dim || !hshLive(st) || !hshLoaded(server, st) || hshInside(st, eye)) return
    const at = hshEntry(st, eye, far)
    if (!at) return
    const side = hshSide(st, at.x, at.z), d = brkDist(eye, at)
    if (hshUp(st, side) && d < bestD) { best = { st: st, side: side, at: at }; bestD = d }
  })
  return best
}

// { entity } or { dome }, or { why: language key }
function brkTarget(p) {
  const eye = { x: p.x, y: p.eyeY, z: p.z }, l = p.getLookAngle(), look = { x: l.x(), y: l.y(), z: l.z() }
  const list = [], points = []
  p.level.getEntitiesWithin(p.boundingBox.inflate(BRK.range)).forEach(t => {
    if (!t.living || !t.alive || String(t.uuid) == String(p.uuid) || !brkShielded(t)) return
    list.push(t)
    points.push(brkChest(t))
  })
  const i = brkAim(eye, look, points), dome = brkDome(p, eye, look)
  if (i >= 0 && (!dome || brkDist(eye, points[i]) <= brkDist(eye, dome.at))) {
    let why = brkRefused(p, list[i])
    if (why) return { why: why }
    return brkClear(p.level, eye, points[i]) ? { entity: list[i] } : { why: 'brk.wall' }
  }
  if (dome) {
    if (!p.isCreative() && planTeam(p).indexOf(String(dome.st.owner)) >= 0) return { why: 'brk.own_dome' }
    return brkClear(p.level, eye, dome.at) ? { dome: dome } : { why: 'brk.wall' }
  }
  return { why: 'brk.no_target' }
}

// ---------- the rocket ----------
function brkSpawn(level, c) {
  const body = level.createEntity('minecraft:item_display')
  body.mergeNbt('{item:{id:"dune:slow_charge",count:1},item_display:"none",teleport_duration:2,brightness:{sky:12,block:12}}')
  body.setPosition(c.x, c.y, c.z)
  body.addTag('dune_brk')
  body.spawn()
  // what a punch can reach
  const hit = level.createEntity('minecraft:interaction')
  hit.mergeNbt('{width:0.9f,height:0.7f,response:1b}')
  hit.setPosition(c.x, c.y - 0.35, c.z)
  hit.addTag('dune_brk')
  hit.spawn()
  return { body: body, hit: hit }
}

function brkLaunch(p, found) {
  const l = p.getLookAngle()
  const c = brkCharge(p.x + l.x(), p.eyeY - 0.2 + l.y(), p.z + l.z())
  const fx = brkSpawn(p.level, c)
  brkShots.push({ id: ++brkSerial, c: c, level: p.level, owner: p, target: found.entity || null, dome: found.dome || null, body: fx.body, hit: fx.hit })
  soundAt(p.level, p.x, p.eyeY, p.z, 'minecraft:entity.firework_rocket.launch', 'player', 1.5, 0.6)
}

ItemEvents.rightClicked('dune:slow_launcher', e => {
  const p = e.player, s = p.server
  if (p.isSpectator() || p.getCooldowns().isOnCooldown(e.item.item)) return
  if (!brkOn(s)) return p.setStatusMessage(TR('brk.closed').color('gray'))
  if (brkShots.some(k => String(k.owner.uuid) == String(p.uuid))) return p.setStatusMessage(TR('brk.busy').color('gray'))
  if (!p.isCreative() && !hasItem(p, 'dune:slow_charge')) return p.setStatusMessage(TR('brk.no_charge').color('red'))
  const found = brkTarget(p)
  if (found.why) return p.setStatusMessage(TR(found.why).color('red'))   // nothing is spent
  brkLaunch(p, found)
  p.getCooldowns().addCooldown(e.item.item, BRK.cooldown)
  p.swing(e.hand, true)
  if (p.isCreative()) return
  s.runCommandSilent(`clear ${p.username} dune:slow_charge 1`)
  const worn = e.item.damageValue + 1
  if (worn >= e.item.maxDamage) e.item.count--
  else e.item.damageValue = worn
})

const brkFx = (k, id, at, spread, speed, count) => k.level.server.runCommandSilent(
  `execute in ${k.level.dimension} run particle ${id} ${at.x.toFixed(2)} ${at.y.toFixed(2)} ${at.z.toFixed(2)} ${spread} ${spread} ${spread} ${speed} ${count} force`)
const brkHear = (k, sound, volume, pitch) => soundAt(k.level, k.c.x.toFixed(1), k.c.y.toFixed(1), k.c.z.toFixed(1), sound, 'hostile', volume, pitch)
const brkTellOwner = (k, key, color) => k.owner.setStatusMessage(TR(key).color(color))

// The enemies close enough to swat the rocket
function brkEnemies(k) {
  if (k.dome || k.target.isPlayer()) return 0
  let n = 0
  const c = k.c, r = BRK.knockRange
  k.level.getEntitiesWithin(new BrkBox(c.x - r, c.y - r, c.z - r, c.x + r, c.y + r, c.z + r)).forEach(t => {
    if (t.living && t.alive && !t.isPlayer() && (t.monster || String(t.uuid) == String(k.target.uuid))) n++
  })
  return n
}

function brkArrive(k) {
  const s = k.level.server
  brkFx(k, 'minecraft:electric_spark', k.c, 0.8, 0.5, 80)
  brkHear(k, 'minecraft:block.glass.break', 2, 0.6)
  if (k.dome) {
    let st = hshAll(s).find(q => q.dim == k.dome.st.dim && q.x == k.dome.st.x && q.y == k.dome.st.y && q.z == k.dome.st.z)
    if (!st) return
    let side = k.dome.side
    st.ch[side] = 0
    st.off[side] = Math.max(st.off[side], HSH.overload)
    hshSave(s)
    hshNear(s, st, HSH.radius[st.r] + 48).forEach(p => p.tell(TR('brk.dome_down', TR('hsh.side.' + HSH_SIDES[side])).color('gold')))
    return
  }
  const t = k.target
  if (t.tags.contains('dune_boss')) {
    if (k.owner.alive) wardenJoin(t, k.owner)
    wardenBreak(t)
  } else {
    BOUCLIER.cut(t, BRK.cut)
    if (t.isPlayer()) t.setStatusMessage(TR('brk.yours_down').color('red'))
  }
  s.runCommandSilent(`damage ${t.uuid} ${BRK.damage} minecraft:explosion by ${k.owner.uuid}`)
  brkTellOwner(k, 'brk.down', 'gold')
}

// One tick; false once the rocket is gone
function brkFly(k) {
  const t = k.target, c = k.c
  if (t && (!t.alive || t.isRemoved() || String(t.level.dimension) != String(k.level.dimension))) return false
  if (k.hit.nbt.contains('attack')) {      // struck down by a player
    brkHear(k, 'minecraft:block.anvil.land', 1, 1.6)
    brkTellOwner(k, 'brk.knocked', 'red')
    return false
  }
  const aim = t ? brkChest(t) : k.dome.at, said = brkStep(c, aim)
  if (said == 'spent' || brkBlocked(k.level, c)) {
    brkFx(k, 'minecraft:smoke', c, 0.2, 0.02, 20)
    brkHear(k, 'minecraft:block.fire.extinguish', 1, 0.8)
    brkTellOwner(k, 'brk.spent', 'gray')
    return false
  }
  if (said == 'enter') {
    brkHear(k, 'minecraft:block.beacon.deactivate', 2, 1.8)
    if (t && t.isPlayer()) t.setStatusMessage(TR('brk.warning').color('red'))
    brkTellOwner(k, 'brk.entering', 'aqua')
  }
  if (c.breach) {
    // the sign that can be seen and heard: a hiss, and the field sparking around the rocket
    if (c.age % 4 == 0) { brkFx(k, 'minecraft:electric_spark', c, 0.3, 0.1, 8); brkFx(k, 'minecraft:dust{color:[0.3,0.6,1.0],scale:1.2}', c, 0.5, 0, 10) }
    if (c.age % 6 == 0) brkHear(k, 'minecraft:block.fire.extinguish', 1.2, 1.4 + c.held / BRK.breach / 2)
    if (c.held % BRK.knockEvery == 0 && said != 'hit' && brkKnock(brkEnemies(k), Math.random())) {
      brkHear(k, 'minecraft:item.shield.block', 1.5, 0.8)
      brkTellOwner(k, 'brk.knocked', 'red')
      return false
    }
  } else if (c.age % 2 == 0) brkFx(k, 'minecraft:smoke', c, 0.05, 0.01, 2)
  const dx = aim.x - c.x, dy = aim.y - c.y, dz = aim.z - c.z, d = Math.max(0.001, Math.sqrt(dx * dx + dy * dy + dz * dz))
  k.body.setPositionAndRotation(c.x, c.y, c.z, -Math.atan2(dx, dz) * 180 / Math.PI, -Math.asin(dy / d) * 180 / Math.PI)
  k.hit.setPosition(c.x, c.y - 0.35, c.z)
  if (said == 'hit') { brkArrive(k); return false }
  return true
}

ServerEvents.tick(e => {
  const s = e.server
  if (!brkReady) {
    brkReady = true
    brkApply(s)
    s.runCommandSilent('kill @e[tag=dune_brk]')   // left behind by a restart or a script reload
  }
  if (!brkShots.length) return
  brkShots = brkShots.filter(k => {
    let flying = false
    try { flying = brkFly(k) } catch (err) { console.error('shield breaker: ' + err) }
    if (!flying) { k.body.discard(); k.hit.discard() }
    return flying
  })
})

ServerEvents.commandRegistry(e => {
  const { commands: Commands } = e
  const turn = on => c => {
    brkSet(c.source.server, on)
    // the console and RCON cannot read a language key
    c.source.sendSystemMessage(c.source.player ? TR(on ? 'brk.switch_on' : 'brk.switch_off').color('gold') : Text.of('Shield breakers and Dune enchantment limits: ' + (on ? 'on.' : 'off.')))
    return 1
  }
  e.register(Commands.literal('dune_breakers').requires(src => src.hasPermission(2))
    .then(Commands.literal('on').executes(turn(true)))
    .then(Commands.literal('off').executes(turn(false))))
})

ServerEvents.recipes(e => {
  const item = id => ({ item: id })
  // a tube of plasteel on a brass breech, with the mechanism that holds the lock
  e.custom({
    type: 'create:mechanical_crafting', accept_mirrored: false,
    pattern: ['PPPP ', 'BBMR ', ' S   '],
    key: {
      P: item('dune:plasteel_sheet'), B: item('create:brass_sheet'), M: item('create:precision_mechanism'),
      R: item('minecraft:redstone'), S: item('minecraft:stick')
    },
    result: { id: 'dune:slow_launcher', count: 1 }
  }).id('dune:slow_launcher')
  e.custom({
    type: 'create:mechanical_crafting', accept_mirrored: false,
    pattern: [' I ', 'BGB', 'IRI'],
    key: { I: item('create:iron_sheet'), B: item('create:brass_sheet'), G: item('minecraft:gunpowder'), R: item('minecraft:redstone') },
    result: { id: 'dune:slow_charge', count: 2 }
  }).id('dune:slow_charge')
})
