// House shield of a colony, in the game. Rules: dune_houseshield_engine.js.
// The projector is a block that reads the speed of a Create block against one of its faces. It stops arrows, darts,
// tridents and lasgun beams that cross its dome, either way; a blade or a body goes through. On the sand its hum calls the
// worm. A lasgun beam on the field blows up where it was fired and where it struck, and cuts the projector. No block is
// ever broken. Only the projectors of loaded chunks work; with none of them, nothing runs but the list being read.
//
// For the battles (not wired yet):
//   hshCovers(server, dim, x, y, z)                     the projector that shields that point, or null
//   hshShot(server, level, from, to, lasgun)            true if a shield stopped it (and paid for it)
//   hshStrike(server, st, amount)                       the enemy hits a projector

const HshVec = Java.loadClass('net.minecraft.world.phys.Vec3')
const HshBox = Java.loadClass('net.minecraft.world.phys.AABB')
const HSH_RAIDER = /^minecolonies:.*(barbarian|norsemen|shieldmaiden|pirate|mummy|pharao|amazon)/
const HSH_SPARED = ['item', 'item_frame', 'glow_item_frame', 'painting', 'armor_stand', 'experience_orb']
  .map(t => 'type=!minecraft:' + t).join(',')
const HSH_PROJECTILES = ['minecraft:arrow', 'minecraft:spectral_arrow', 'minecraft:trident', 'minecolonies:mcnormalarrow']

let hshList = null       // the projectors of the world, read once
let hshShots = []        // the shots in flight near a live projector
let hshClock = 0

function hshAll(server) {
  if (hshList == null) {
    let raw = String(server.persistentData.getString('dune_houseshield') || '')
    hshList = raw == '' ? [] : JSON.parse(raw)
  }
  return hshList
}
function hshSave(server) { server.persistentData.putString('dune_houseshield', JSON.stringify(hshAll(server))) }
// a damaged projector picked up and set down again is still damaged: the wear follows its owner
const hshWornKey = owner => 'dune_houseshield_worn_' + owner
const hshAt = (server, dim, x, y, z) => hshAll(server).find(q => q.dim == dim && q.x == x && q.y == y && q.z == z)
const hshLoaded = (server, st) => {
  let level = server.getLevel(st.dim)
  return level && level.isLoaded(new FrontPos(st.x, st.y, st.z)) ? level : null
}

function hshCovers(server, dim, x, y, z) {
  let p = { x: x, y: y, z: z }
  return hshAll(server).find(st => st.dim == dim && hshInside(st, p) && hshUp(st, hshSide(st, x, z)) && hshLoaded(server, st)) || null
}

const hshNear = (server, st, range) => {
  let found = []
  server.players.forEach(p => { if (String(p.level.dimension) == st.dim && Math.hypot(p.x - st.x, p.z - st.z) <= range) found.push(p) })
  return found
}
const hshTell = (server, st, key, color) => hshNear(server, st, HSH.radius[st.r] + 48).forEach(p => p.tell(TR(key).color(color)))

// The blast of a lasgun on a field: living things are hurt, no block, frame or dropped item is touched
function hshBlast(server, dim, p) {
  let at = `execute in ${dim} positioned ${p.x.toFixed(1)} ${p.y.toFixed(1)} ${p.z.toFixed(1)}`
  server.scheduleInTicks(1, () => {
    server.runCommandSilent(`${at} run particle minecraft:explosion_emitter ~ ~ ~ 0 0 0 0 1 force`)
    server.runCommandSilent(`${at} run playsound minecraft:entity.generic.explode hostile @a[distance=..64] ~ ~ ~ 3 0.8`)
    server.runCommandSilent(`${at} as @e[distance=..4,${HSH_SPARED}] run damage @s 8 minecraft:explosion`)
  })
}

function hshShot(server, level, from, to, lasgun) {
  let dim = String(level.dimension), list = hshAll(server)
  for (let k = 0; k < list.length; k++) {
    let st = list[k]
    if (st.dim != dim || !hshLive(st) || !hshLoaded(server, st)) continue
    let at = hshEntry(st, from, to)
    if (!at) continue
    let side = hshSide(st, at.x, at.z)
    if (!hshUp(st, side)) continue
    server.runCommandSilent(`execute in ${dim} run particle minecraft:electric_spark ${at.x.toFixed(2)} ${at.y.toFixed(2)} ${at.z.toFixed(2)} 0.3 0.3 0.3 0.2 24 force`)
    soundAt(level, Math.floor(at.x), Math.floor(at.y), Math.floor(at.z), 'minecraft:block.amethyst_block.hit', 'block', 1.5, 0.6)
    if (lasgun) {
      hshBeam(st)
      hshBlast(server, dim, from)
      hshBlast(server, dim, at)
      hshTell(server, st, st.hp > 0 ? 'hsh.lasgun' : 'hsh.broken', 'red')
    } else if (hshTake(st, side) == 'overload') {
      hshNear(server, st, HSH.radius[st.r] + 48).forEach(p => p.tell(TR('hsh.overload', TR('hsh.side.' + HSH_SIDES[side])).color('red')))
    } else {
      hshNear(server, st, HSH.radius[st.r]).forEach(p => p.setStatusMessage(TR('hsh.hit', TR('hsh.side.' + HSH_SIDES[side]),
        String(Math.floor(st.ch[side])), String(hshCap(st, side))).color('aqua')))
    }
    hshSave(server)
    return true
  }
  return false
}

// A shell of the siege or of a gun comes down from the sky on that spot: true when a dome takes it
function hshBombard(server, dim, x, y, z) { return hshShot(server, server.getLevel(dim), { x: x, y: y + 200, z: z }, { x: x, y: y + 0.5, z: z }, false) }

function hshStrike(server, st, amount) {
  if (st.hp <= 0) return
  let before = st.hp
  hshHurt(st, amount)
  if (st.hp == 0) hshTell(server, st, 'hsh.broken', 'red')
  else if (before == HSH.hp || Math.floor(before / 25) != Math.floor(st.hp / 25))
    hshNear(server, st, HSH.radius[st.r] + 48).forEach(p => p.tell(TR('hsh.struck', String(st.hp)).color('red')))
  hshSave(server)
}

// ---------- shots ----------
// A projectile is followed from its first tick, only if a live projector stands near it
HSH_PROJECTILES.forEach(type => {
  EntityEvents.spawned(type, e => {
    let en = e.entity, server = en.server
    if (!server || hshShots.length >= 200) return
    let dim = String(en.level.dimension)
    if (!hshAll(server).some(st => st.dim == dim && hshLive(st) && Math.hypot(en.x - st.x, en.z - st.z) <= HSH.radius[st.r] + 160)) return
    hshShots.push({ en: en, x: en.x, y: en.y, z: en.z, age: 0 })
  })
})

// false when the shot needs no more following
function hshFly(server, o) {
  let en = o.en
  if (en.isRemoved() || ++o.age > 200) return false
  let v = en.getDeltaMovement(), from = { x: o.x, y: o.y, z: o.z }
  let lasgun = en.getTags().contains('dune_lasgun') == true
  if (hshShot(server, en.level, from, { x: en.x + v.x(), y: en.y + v.y(), z: en.z + v.z() }, lasgun)) {
    if (lasgun) en.removeTag('dune_lasgun')
    // a trident is somebody's: it drops, it is not destroyed
    if (String(en.type) == 'minecraft:trident') en.setDeltaMovement(new HshVec(0, -0.1, 0))
    else en.discard()
    return false
  }
  o.x = en.x
  o.y = en.y
  o.z = en.z
  return Math.hypot(v.x(), v.y(), v.z()) > 0.05
}

// Whatever was not followed to the field is stopped when it would hurt
EntityEvents.beforeHurt(e => {
  let v = e.entity, server = v.server
  if (!server || !hshAll(server).length) return
  let shooter = e.source.actual
  if (!shooter || !shieldIsShot(e.source) || String(shooter.level.dimension) != String(v.level.dimension)) return
  let from = { x: shooter.x, y: shooter.y + 1, z: shooter.z }, to = { x: v.x, y: v.y + 1, z: v.z }
  // only across the wall of a dome: two bodies on the same side of it are nothing to the field
  let dim = String(v.level.dimension)
  if (!hshAll(server).some(st => st.dim == dim && hshInside(st, from) != hshInside(st, to))) return
  let beam = e.source.immediate
  let lasgun = beam.getTags().contains('dune_lasgun') == true
  if (!hshShot(server, v.level, from, to, lasgun)) return
  if (lasgun) beam.removeTag('dune_lasgun')
  e.cancel()
})

// ---------- every second ----------
// the fastest Create block against one of the six faces; an overstressed network reads 0
function hshSpeed(level, st) {
  let best = 0
  ;[[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach(d => {
    let be = level.getBlock(st.x + d[0], st.y + d[1], st.z + d[2]).entity
    if (be && typeof be.getSpeed == 'function') best = Math.max(best, Math.abs(Number(be.getSpeed())))
  })
  return best
}
function hshHostiles(level, st) {
  let found = 0
  level.getEntitiesWithin(new HshBox(st.x - 2, st.y - 1, st.z - 2, st.x + 3, st.y + 3, st.z + 3)).forEach(m => {
    if (!m.isAlive() || m.isPlayer()) return
    let foe = typeof m.getTarget == 'function' ? m.getTarget() : null
    if (HSH_RAIDER.test(String(m.type)) || foe && foe.isPlayer()) found++
  })
  return Math.min(3, found)
}
const hshOnSand = (level, st) => SAND.indexOf(String(level.getBlock(st.x, st.y - 1, st.z).id)) >= 0

// The hum on the sand: a worm comes for somebody standing by, and gives up if the field is switched off or they reach rock
function hshWorm(server, level, st) {
  if (st.wt > 0) { st.wt--; return }
  st.wt = 60
  if (!hshOnSand(level, st)) return
  let prey = hshNear(server, st, HSH.radius[st.r] + 24).find(p => overSand(p))
  if (!prey) return
  callWorm(prey, 'engine', q => hshLive(st) && hshList != null && hshList.indexOf(st) >= 0 && overSand(q) &&
    Math.hypot(q.x - st.x, q.z - st.z) <= HSH.radius[st.r] + 40, true)
}

// The wall of the dome at the height of the projector: drawn where it holds, a gap where it does not
function hshRing(server, st) {
  let r = HSH.radius[st.r]
  if (!hshNear(server, st, r + 40).length) return
  for (let i = 0; i < r * 3; i++) {
    let a = i / (r * 3) * Math.PI * 2, x = st.cx + 0.5 + Math.cos(a) * r, z = st.cz + 0.5 + Math.sin(a) * r
    if (hshUp(st, hshSide(st, x, z))) server.runCommandSilent(`execute in ${st.dim} run particle minecraft:end_rod ${x.toFixed(1)} ${st.y + 1.2} ${z.toFixed(1)} 0 0.6 0 0 2`)
  }
}

function hshTick(server) {
  let changed = false
  hshAll(server).slice().forEach(st => {
    let level = hshLoaded(server, st)
    if (!level) return
    if (String(level.getBlock(st.x, st.y, st.z).id) != HSH.block) {
      hshList.splice(hshList.indexOf(st), 1)
      changed = true
      return
    }
    if (!st.on) return
    let before = JSON.stringify(st)
    hshSecond(st, hshSpeed(level, st))
    if (st.hp > 0) {
      let foes = hshHostiles(level, st)
      if (foes) hshStrike(server, st, foes * HSH.raider)
    }
    if (hshLive(st)) {
      hshWorm(server, level, st)
      if (hshClock % 2 == 0) hshRing(server, st)
    }
    if (JSON.stringify(st) != before) changed = true
  })
  if (changed) hshSave(server)
}

let hshError = ''
ServerEvents.tick(e => {
  let server = e.server, t = server.tickCount
  try {
    if (hshShots.length) hshShots = hshShots.filter(o => hshFly(server, o) == true)
    if (t % 20 == 7 && hshAll(server).length) { hshClock++; hshTick(server) }
  } catch (err) {
    hshShots = []
    if (String(err) !== hshError) console.error('[dune] house shield: ' + err)
    hshError = String(err)
  }
})

ServerEvents.loaded(e => { hshList = null; hshShots = [] })

// ---------- the block ----------
const hshMay = (p, st) => !st.owner || planTeam(p).indexOf(st.owner) >= 0 || p.hasPermissions(2)

function hshCard(server, p, st) {
  p.tell(TR('hsh.card.title').color('aqua'))
  let need = String(HSH.rpm[st.r])
  if (st.hp <= 0) p.tell(TR('hsh.card.broken').color('red'))
  else if (!st.on) p.tell(TR('hsh.card.off').color('gray'))
  else if (st.pw == 0) p.tell(TR('hsh.card.slow', String(st.speed), need).color('red'))
  else p.tell(TR('hsh.card.on', String(st.speed), need).color('green'))
  p.tell(TR('hsh.card.state', String(HSH.radius[st.r]), String(st.hp)).color('gray'))
  for (let i = 0; i < 4; i++) {
    let line = st.off[i] > 0 ? TR('hsh.card.down', TR('hsh.side.' + HSH_SIDES[i]), String(st.off[i])).color('red')
      : TR('hsh.card.side', TR('hsh.side.' + HSH_SIDES[i]), String(Math.floor(st.ch[i])), String(hshCap(st, i))).color(hshUp(st, i) ? 'aqua' : 'gray')
    p.tell(line)
  }
  let cmd = '/dune_houseshield '
  dvTellraw(server, p, [st.on ? dvButton('hsh.button.off', 'red', cmd + 'off') : dvButton('hsh.button.on', 'green', cmd + 'on'), '  ',
    dvButton('hsh.button.here', 'yellow', cmd + 'here')])
  dvTellraw(server, p, [dvButton('hsh.size.0', 'white', cmd + 'small'), '  ', dvButton('hsh.size.1', 'white', cmd + 'medium'), '  ',
    dvButton('hsh.size.2', 'white', cmd + 'large')])
  let parts = [dvButton('hsh.button.balanced', 'light_purple', cmd + 'balanced')]
  HSH_SIDES.forEach(side => parts.push('  ', dvButton('hsh.side.' + side, 'light_purple', cmd + side)))
  dvTellraw(server, p, parts)
}

BlockEvents.placed(HSH.block, e => {
  let p = e.player, b = e.block, server = e.level.server
  if (!p || hshAt(server, String(e.level.dimension), b.x, b.y, b.z)) return
  let st = hshNew(String(e.level.dimension), b.x, b.y, b.z, String(p.uuid))
  let worn = String(server.persistentData.getString(hshWornKey(st.owner)) || '')
  if (worn != '') {
    st.hp = Number(worn)
    server.persistentData.putString(hshWornKey(st.owner), '')
  }
  hshAll(server).push(st)
  hshSave(server)
  p.tell(TR('hsh.placed').color('aqua'))
})

BlockEvents.broken(HSH.block, e => {
  let b = e.block, server = e.level.server
  let st = hshAt(server, String(e.level.dimension), b.x, b.y, b.z)
  if (!st) return
  if (st.hp < HSH.hp) server.persistentData.putString(hshWornKey(st.owner), String(st.hp))
  hshList.splice(hshList.indexOf(st), 1)
  hshSave(server)
})

BlockEvents.rightClicked(HSH.block, e => {
  if (e.hand != 'MAIN_HAND') return
  let p = e.player, b = e.block, server = e.level.server, dim = String(e.level.dimension)
  let st = hshAt(server, dim, b.x, b.y, b.z)
  if (!st) {   // set by a command or a structure: it is registered at the first touch
    st = hshNew(dim, b.x, b.y, b.z, String(p.uuid))
    hshAll(server).push(st)
  }
  if (!hshMay(p, st)) p.tell(TR('hsh.not_yours').color('red'))
  else if (e.item.id == 'dune:plasteel_sheet' && st.hp < HSH.hp) {
    if (!p.isCreative()) e.item.count--
    hshRepair(st)
    p.tell(TR('hsh.repaired', String(st.hp)).color('green'))
  } else if (e.item.id == 'createaddition:capacitor' && hshLive(st)) {
    if (!p.isCreative()) e.item.count--
    st.off = [0, 0, 0, 0]
    for (let i = 0; i < 4; i++) st.ch[i] = hshCap(st, i)
    p.tell(TR('hsh.refilled').color('green'))
  } else hshCard(server, p, st)
  hshSave(server)
  e.cancel()
})

// ---------- orders, from the card ----------
function hshOrder(p, order) {
  let server = p.server, dim = String(p.level.dimension), st = null, best = 0
  hshAll(server).forEach(q => {
    let d = Math.hypot(p.x - q.x, p.z - q.z)
    if (q.dim == dim && d <= HSH.radius[q.r] + 24 && hshMay(p, q) && (!st || d < best)) { st = q; best = d }
  })
  if (!st) { p.tell(TR('hsh.none').color('red')); return 0 }
  let size = ['small', 'medium', 'large'].indexOf(order)
  if (order == 'on') { st.on = true; st.wt = 10 }
  else if (order == 'off') { st.on = false; st.ch = [0, 0, 0, 0] }
  else if (HSH_SHARE[order]) hshShare(st, order)
  else if (size >= 0) {
    st.r = size
    st.pw = hshPower(st.speed, size)
    hshShare(st, st.share)
  } else if (order == 'here') {
    if (Math.hypot(p.x - st.x, p.z - st.z) > HSH.move) { p.tell(TR('hsh.too_far', String(HSH.move)).color('red')); return 0 }
    st.cx = Math.floor(p.x)
    st.cz = Math.floor(p.z)
    st.ch = [0, 0, 0, 0]       // a field moved is built up again
  }
  hshSave(server)
  server.scheduleInTicks(1, () => hshCard(server, p, st))
  return 1
}

ServerEvents.commandRegistry(event => {
  const { commands: Commands } = event
  let run = order => c => c.source.player == null ? 0 : hshOrder(c.source.player, order)
  let root = Commands.literal('dune_houseshield').executes(run('card'))
  ;['on', 'off', 'here', 'small', 'medium', 'large'].concat(Object.keys(HSH_SHARE)).forEach(order => {
    root = root.then(Commands.literal(order).executes(run(order)))
  })
  event.register(root)
})

ServerEvents.recipes(e => {
  e.shaped('dune:house_shield', ['PCP', 'MBM', 'PSP'], { P: 'dune:plasteel_sheet', C: 'createaddition:capacitor',
    M: 'create:precision_mechanism', B: 'create:brass_casing', S: 'create:shaft' }).id('dune:house_shield')
})
