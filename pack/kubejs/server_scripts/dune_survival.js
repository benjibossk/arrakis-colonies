// Phase 2 — Arrakis survival. Does not redo what the mods already do:
//  - thumper: dune_worms:thumper, right-click to start it (dune_immersion.js brings its worm into the active chunks)
//  - stillsuit: dunemm:stillsuit_* armour (we add water recycling to it)
//  - thirst / canteens / purifier: Legendary Survival Overhaul
//  - spice sand: dunemm:spice_sand (we add the eruptions)

const WORM = 'dune_worms:worm_chain'
const SAND = ['minecraft:sand', 'minecraft:red_sand', 'dunemm:spice_sand', 'dunemm:rocksand', 'dune:drum_sand', 'dune:soft_sand']
let AttachmentUtil = null
try { AttachmentUtil = Java.loadClass('sfiomn.legendarysurvivaloverhaul.util.AttachmentUtil') } catch (err) { console.warn('[dune] LSO not found: ' + err) }

function hydrate(player, amount) {
  try {
    let t = AttachmentUtil.getThirstAttachment(player)
    t.setHydrationLevel(Math.min(20, t.getHydrationLevel() + amount))
    t.setDirty()
    return true
  } catch (err) { console.warn('[dune] hydrate : ' + err); return false }
}

// Shai-Hulud lives on Arrakis only: a beach of Caladan is only a beach
function wormWorld(player) { return String(player.level.dimension) === 'dune:arrakis' }

function onSand(player) {
  if (!wormWorld(player)) return false
  const below = player.block.down
  return SAND.includes(String(below.id)) && player.level.canSeeSky(player.block.pos)
}

function hasItem(player, id) {
  return player.inventory.find(id) >= 0 || String(player.offHandItem.id) === id
}

// First solid block under the player, up to 4 blocks down: a jump does not count as leaving the sand.
// Buried with a sandsnork, feet and sky are asked two blocks higher, above the sand: the worm still finds them
function overSand(player) {
  const up = player.vehicle != null && String(player.vehicle.type) == 'dune_worms:sandsnork' ? 2 : 0
  if (!player.level.canSeeSky(up ? player.block.offset(0, up, 0).pos : player.block.pos)) return false
  for (let i = 1; i <= 4; i++) {
    let id = String(player.block.offset(0, up - i, 0).id)
    if (SAND.includes(id)) return true
    if (!id.endsWith('air')) return false
  }
  return false
}

// How a worm is called, seen coming and lost: dune_wormsign.js

// ---------- Wind trap: drink (empty hand) or fill a bottle ----------
BlockEvents.rightClicked('dune:windtrap', e => {
  const p = e.player
  if (e.hand != 'MAIN_HAND') return
  const now = p.level.time
  const last = p.persistentData.getLong('dune_windtrap') || 0
  if (now - last < 600) { p.setStatusMessage(TR('surv.windtrap_busy').color('gold')); return }
  const night = !p.level.isDay()
  if (e.item.id == 'minecraft:glass_bottle') {
    e.item.count--
    p.give(Item.of('legendarysurvivaloverhaul:purified_water_bottle', night ? 2 : 1))
  } else if (e.item.isEmpty()) {
    hydrate(p, night ? 8 : 4)
  } else return
  p.persistentData.putLong('dune_windtrap', now)
  soundAt(p.level, e.block.x + 0.5, e.block.y + 0.5, e.block.z + 0.5, 'minecraft:item.bottle.fill', 'block', 1, 1)
  p.setStatusMessage(TR(night ? 'surv.windtrap_night' : 'surv.windtrap_day').color('aqua'))
  e.cancel()
})

// ---------- Stilltent: seal it, rest, drink the water it took back from your breath (every 5 min) ----------
const STILLTENT_REST = 6000
BlockEvents.rightClicked('dune:stilltent', e => {
  const p = e.player
  if (e.hand != 'MAIN_HAND' || !e.item.isEmpty() || p.isCrouching()) return
  tentSpawn(p)
  const now = p.level.time
  const last = p.persistentData.getLong('dune_stilltent') || 0
  if (last > 0 && now >= last && now - last < STILLTENT_REST) { p.setStatusMessage(TR('surv.stilltent_busy').color('gold')); e.cancel(); return }
  hydrate(p, 6)
  p.potionEffects.add('minecraft:regeneration', 200, 0, false, false)
  p.persistentData.putLong('dune_stilltent', now)
  soundAt(p.level, e.block.x + 0.5, e.block.y + 0.5, e.block.z + 0.5, 'minecraft:item.armor.equip_leather', 'block', 1, 0.7)
  p.setStatusMessage(TR('surv.stilltent_rest').color('aqua'))
  e.cancel()
})

// ---------- Fremkit: right-click to unpack ----------
ItemEvents.rightClicked('dune:fremkit', e => {
  const p = e.player
  e.item.count--
  ;[['dune:stilltent', 1], ['dune:literjon', 2], ['dune_worms:thumper', 1], ['dune:wkd_paracompass', 1]].forEach(k => p.give(Item.of(k[0], k[1])))
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:item.bundle.drop_contents', 'players', 1, 0.8)
  p.setStatusMessage(TR('surv.fremkit_open').color('aqua'))
  e.cancel()
})

// ---------- Literjon: gives water back ----------
ItemEvents.foodEaten('dune:literjon', e => {
  hydrate(e.player, 6)
  e.player.give('minecraft:glass_bottle')
})

// ---------- Death still: the water of the dead returns to the tribe ----------
// A fallen fighter leaves a body; the death-still of a sietch takes it (dune_deathstill.js).
const HUMANOIDS = ['minecraft:villager', 'minecraft:player', 'easy_npc:humanoid', 'easy_npc:humanoid_slim']
EntityEvents.death(e => {
  const killer = e.source.player
  if (!killer) return
  if (!HUMANOIDS.includes(String(e.entity.type)) && !e.entity.tags.contains('dune_camp') &&
    !/^(minecolonies:.*(barbarian|norsemen|shieldmaiden)|dune_creatures:(harkonnen|sardaukar|brigand|fremen))/.test(String(e.entity.type))) return
  e.entity.block.popItem(Item.of('dune:fallen_body'))
  killer.setStatusMessage(TR('still.dropped').color('aqua'))
  if (killer.persistentData.getBoolean('still_hint')) return
  killer.persistentData.putBoolean('still_hint', true)
  killer.tell(TR('still.hint').color('aqua'))
})

// ---------- Holtzman shield ----------
// Stops and slow blades: dune_shield.js. A lasgun beam on a shield blows up at both ends, the shooter's and the
// target's (no terrain damage).
const LASGUN_BLAST = 2
function lasgunBlast(level, victim, shooter) {
  ;[victim, shooter].forEach(q => {
    if (q.isPlayer()) q.tell(TR('surv.lasgun_shield').color('red'))
    level.explode(null, q.x, q.y + 1, q.z, LASGUN_BLAST, 'none')
  })
}

// ---------- Periodic loops ----------
// ---------- Rhythmless walking: the worm hears regular steps ----------
// Every second on sand: running, jumping or walking straight at the same pace makes noise.
// Stopping, sneaking or changing direction lowers it. At 20, Shai-Hulud arrives.
let rhythm = {} // uuid -> { x, z, ang, noise, warned }
// The ground of a battle of the lands, where thumpers draw the worm away: dune_lands_calm.js
const calmGround = p => typeof landsCalm == 'function' && landsCalm(p)
function sandRhythm(p, t) {
  const k = String(p.uuid)
  const st = rhythm[k] || (rhythm[k] = { x: p.x, z: p.z, ang: null, noise: 0, warned: false })
  const dx = p.x - st.x, dz = p.z - st.z, dist = Math.sqrt(dx * dx + dz * dz)
  st.x = p.x; st.z = p.z
  if (awaitingOath(p) || wormSpares(p) || calmGround(p)) { st.noise = 0; st.ang = null; st.warned = false; return }
  // carried by a craft built by players, low over the sand: these are not steps
  if (!onSand(p) || (typeof noiseAboard == 'function' && noiseAboard(p))) { st.noise = Math.max(0, st.noise - 2); st.ang = null; return }
  let n = 0
  if (dist < 0.5) n = -2
  else if (p.isCrouching()) n = -1
  else {
    let ang = Math.atan2(dz, dx)
    let turn = st.ang == null ? 0 : Math.abs(ang - st.ang)
    if (turn > Math.PI) turn = 2 * Math.PI - turn
    st.ang = ang
    n = turn < 0.26 ? 1 : (turn > 0.5 ? -1 : 0) // straight: rhythm; zigzag: scrambles it
    if (p.isSprinting()) n += 2
    if (!p.onGround()) n += 2
  }
  // a worm on its way follows every step in rhythm; the others no longer tell it anything
  if (wormPending[k]) { if (n > 0) wormHear(p); st.noise = 0; st.warned = false; return }
  if (n > 0) n *= houseTraits(p).noise * difficulty(p.server).noise * (houseSkill(p, 'noise') ? 0.75 : 1) * (houseSkill(p, 'noise2') ? 0.75 : 1)
  st.noise = Math.max(0, st.noise + n)
  if (st.noise >= 12 && !st.warned) { st.warned = true; p.tell(TR('surv.steps_regular').color('yellow')) }
  if (st.noise >= 20) {
    st.noise = 6; st.warned = false
    p.tell(TR('surv.steps_heard').color('red'))
    callWorm(p, 'walk')
  }
  if (st.noise < 6) st.warned = false
}

// ---------- Shield on the sand: its hum always draws a worm, even from a player who stands still ----------
// Counted in seconds with the shield switched on, on sand under the sky. Off, or on rock, it fades twice as fast.
const HUM_WARN = 15
const HUM_CALL = 30
let hum = {} // uuid -> seconds
function shieldHum(p) {
  const k = String(p.uuid), was = hum[k] || 0
  // the tag is read by the worms (dune_worms): one already about goes mad and comes for the bearer
  if (overSand(p) && wormWorld(p) && BOUCLIER.isOn(p) && !awaitingOath(p) && !wormSpares(p) && !immInBase(p) && !calmGround(p)) p.addTag('dune_humming')
  else p.removeTag('dune_humming')
  if (wormPending[k] && BOUCLIER.isOn(p) && overSand(p) && !calmGround(p)) wormHear(p)
  if (wormPending[k] || awaitingOath(p) || wormSpares(p) || calmGround(p)) { hum[k] = 0; return }
  if (!onSand(p) || !BOUCLIER.isOn(p)) { hum[k] = Math.max(0, was - 2); return }
  hum[k] = was + 1
  if (hum[k] === HUM_WARN) p.tell(TR('surv.shield_vibrates').color('red'))
  if (hum[k] >= HUM_CALL) { hum[k] = 0; callWorm(p, 'walk') }
}

let drumCd = {} // uuid -> tick of the last call by drum sand
ServerEvents.tick(e => {
  const t = e.server.tickCount
  // Every second: drum sand and soft sand underfoot
  if (t % 20 == 0) e.server.players.forEach(p => {
    if (p.isSpectator() || p.isCreative()) return
    shieldHum(p)
    if (p.vehicle) return
    sandRhythm(p, t)
    const id = String(p.block.down.id)
    if (id == 'dune:soft_sand') {
      p.potionEffects.add('minecraft:slowness', 30, 2, false, false)
      if (!p.isCrouching()) p.potionEffects.add('minecraft:mining_fatigue', 30, 0, false, false)
    } else if (id == 'dune:drum_sand' && !p.isCrouching()) {
      soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.note_block.basedrum', 'block', 2, 0.5)
      let k = String(p.uuid)
      if (!wormPending[k] && !awaitingOath(p) && !calmGround(p) && (!drumCd[k] || t - drumCd[k] > 1200)) {
        drumCd[k] = t
        p.tell(TR('surv.drum').color('red'))
        callWorm(p, 'walk')
      }
    }
  })
  if (t % 400 != 0) return // every 20 s
  e.server.players.forEach(p => {
    if (p.isSpectator() || p.isCreative()) return

    // Full stillsuit (dunemm or Fremen): recycles body water
    const suit = ['head', 'chest', 'legs', 'feet'].every(s => isStillsuit(p, s))
    if (suit) hydrate(p, 1 + (typeof wkdSuitBonus == 'function' ? wkdSuitBonus(p) : 0)) // fit and filters: dune_wikidesert.js

    // The desert shifts: patches of drum sand or soft sand near players
    if (onSand(p) && Math.random() < 1 / 12) {
      let a = Math.random() * Math.PI * 2, d = 12 + Math.random() * 16
      let x = Math.floor(p.x + Math.cos(a) * d), z = Math.floor(p.z + Math.sin(a) * d)
      let b = Math.random() < 0.5 ? 'dune:drum_sand' : 'dune:soft_sand'
      p.server.runCommandSilent(`execute in ${p.level.dimension} positioned ${x} ${Math.floor(p.y)} ${z} run fill ~-3 ~-3 ~-3 ~3 ~1 ~3 ${b} replace minecraft:sand`)
    }
  })

  // Spice eruptions: every 5 min, one for two players, near those on sand who have waited longest
  if (t % 6000 == 0) eruptionsEpice(e)
})

// Storms and spice blows are Arrakis news: players on the other worlds do not hear about them
function tellArrakis(server, msg) {
  server.players.forEach(p => { if (String(p.level.dimension) === 'dune:arrakis') p.tell(msg) })
}

// In its own function: Rhino refuses to redeclare a block const on the 2nd pass
function eruptionsEpice(e) {
  const here = e.server.players.filter(p => !p.isSpectator() && String(p.level.dimension) === 'dune:arrakis')
  let list = here.filter(p => onSand(p) && !calmGround(p))
  for (let left = Math.ceil(here.length / 2); left > 0 && list.length > 0; left--) list = eruptionEpice(e, list)
}
// One eruption. Returns the players who may still get one: nobody within 100 blocks of this one.
function eruptionEpice(e, list) {
  const p = fairPick(list, 'eruption')
  const a = Math.random() * Math.PI * 2, d = 20 + Math.random() * 20
  const x = Math.floor(p.x + Math.cos(a) * d), z = Math.floor(p.z + Math.sin(a) * d)
  const dim = p.level.dimension
  // green land (dune_green.js): the higher its stage, the fewer the blows
<<<<<<< HEAD
  if (Math.random() * 3 < greenBlow(e.server, x, z) || (typeof landsCalmAt == 'function' && landsCalmAt(x, z))) return list.filter(q => String(q.uuid) != String(p.uuid))
  // the mass swells for 30 seconds before it blows: time to walk away, or to bring a harvester
  const y = wormSand(p.level, x, z)
  if (y === null || y === undefined) spiceBlow(e.server, p, dim, x, Math.floor(p.y), z)
  else preSpice(e.server, p, dim, x, y, z)
=======
  if (Math.random() * 3 < greenBlow(e.server, x, z) || (typeof landsCalmAt == 'function' && landsCalmAt(x, z)) || (typeof wtlAt == 'function' && wtlAt(x, z))) return list.filter(q => String(q.uuid) != String(p.uuid))
  const cmd = c => e.server.runCommandSilent(`execute in ${dim} positioned ${x} ${Math.floor(p.y)} ${z} run ${c}`)
  cmd('fill ~-2 ~-3 ~-2 ~2 ~ ~2 dunemm:spice_sand replace #minecraft:sand')
  cmd('particle minecraft:campfire_cosy_smoke ~ ~1 ~ 1.5 3 1.5 0.02 120 force')
  cmd('playsound minecraft:entity.generic.explode block @a[distance=..80] ~ ~ ~ 2 0.6')
  tellArrakis(e.server, TR('surv.eruption', p.username, x, z).color('gold'))
  e.server.scheduleInTicks(1200, () => callWorm(p, 'walk'))
>>>>>>> origin/main
  return list.filter(q => Math.hypot(q.x - p.x, q.z - p.z) >= 100)
}
// The pre-spice mass comes up in three stages (blocks: startup_scripts/dune_props_blocks.js), then blows.
// Each stage is written down, so that a server stopped in between clears it when it starts again.
const PRE_SPICE = 200   // ticks per stage
function preSpice(server, p, dim, x, y, z) {
  const spot = `${dim} ${x} ${y} ${z}`
  server.persistentData.putString('dune_prespice', preSpiceList(server).concat([spot]).join(';'))
  tellArrakis(server, TR('surv.prespice', p.username, x, z).color('gold'))
  preSpiceStage(server, dim, x, y, z, 1)
  server.scheduleInTicks(PRE_SPICE, () => preSpiceStage(server, dim, x, y, z, 2))
  server.scheduleInTicks(PRE_SPICE * 2, () => preSpiceStage(server, dim, x, y, z, 3))
  server.scheduleInTicks(PRE_SPICE * 3, () => {
    preSpiceClear(server, spot)
    server.persistentData.putString('dune_prespice', preSpiceList(server).filter(s => s != spot).join(';'))
    spiceBlow(server, p, dim, x, y, z)
  })
}
function preSpiceList(server) { return String(server.persistentData.getString('dune_prespice') || '').split(';').filter(s => s) }
// Only on air or on the stage before: what a player built there stays
function preSpiceStage(server, dim, x, y, z, n) {
  const at = `execute in ${dim} positioned ${x} ${y} ${z} run `
  const under = n == 1 ? 'minecraft:air' : 'dune:pre_spice_' + (n - 1)
  server.runCommandSilent(`execute in ${dim} if block ${x} ${y} ${z} ${under} run setblock ${x} ${y} ${z} dune:pre_spice_${n}`)
  server.runCommandSilent(at + `particle minecraft:campfire_cosy_smoke ~0.5 ~0.6 ~0.5 0.6 0.2 0.6 0.01 ${n * 8} force`)
  server.runCommandSilent(at + `playsound minecraft:block.sand.break block @a[distance=..48] ~ ~ ~ ${n * 0.6} ${0.8 - n * 0.1}`)
}
// getBlock loads the chunk if everyone has left: no stage is forgotten in the desert
function preSpiceClear(server, spot) {
  const s = spot.split(' '), level = server.getLevel(s[0])
  if (!level) return
  const b = level.getBlock(Number(s[1]), Number(s[2]), Number(s[3]))
  if (String(b.id).indexOf('dune:pre_spice_') == 0) b.set('minecraft:air')
}
function spiceBlow(server, p, dim, x, y, z) {
  const cmd = c => server.runCommandSilent(`execute in ${dim} positioned ${x} ${y} ${z} run ${c}`)
  cmd('fill ~-2 ~-3 ~-2 ~2 ~ ~2 dunemm:spice_sand replace #minecraft:sand')
  // the common map, and a second blow in the region the group chose with the network of Kynes (dune_network.js)
  if (typeof netBlown == 'function') netBlown(server, x, z)
  if (typeof netSpice == 'function' && netSpice(server, x, z)) cmd('fill ~10 ~-3 ~-2 ~14 ~ ~2 dunemm:spice_sand replace #minecraft:sand')
  cmd('particle minecraft:campfire_cosy_smoke ~ ~1 ~ 1.5 3 1.5 0.02 120 force')
  cmd('playsound minecraft:entity.generic.explode block @a[distance=..80] ~ ~ ~ 2 0.6')
  cmd('execute as @a[distance=..4] run damage @s 8 minecraft:explosion')
  tellArrakis(server, TR('surv.eruption', p.username, x, z).color('gold'))
  server.scheduleInTicks(1200, () => callWorm(p, 'walk'))
}
ServerEvents.loaded(e => {
  preSpiceList(e.server).forEach(s => preSpiceClear(e.server, s))
  e.server.persistentData.putString('dune_prespice', '')
})

// ---------- Maker hooks: mount and steer the worm ----------
// The worm mod has no mount: we seat the player on the head (worm_head_segment)
// and steer the worm with an invisible lure (marker armor stand) placed where the rider looks.
// The worm only switches target if its own disappears: the lure holds it as long as it exists.
const HM = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
const UUIDj = Java.loadClass('java.util.UUID')
const WormParts = Java.loadClass('java.util.ArrayList')
let wormRiders = {}   // player uuid -> { chain, lure, t }

// Height of the sand at x, z; null on rock, undefined while the chunk is still loading
// (its surface would read as the bottom of the world, and the worm would dive into the void).
function wormSand(level, x, z) {
  const bx = Math.floor(x), bz = Math.floor(z)
  if (!level.hasChunk(bx >> 4, bz >> 4)) return undefined
  const y = level.getHeight(HM.MOTION_BLOCKING_NO_LEAVES, bx, bz)
  return SAND.indexOf(String(level.getBlock(bx, y - 1, bz).id)) >= 0 ? y : null
}

// Shai-Hulud does not cross rock: when the rider looks at a cliff, the worm turns aside along it,
// by the smallest angle that keeps sand ahead, and keeps to that side until the way is clear.
const WORM_TURNS = [0, 25, 50, 75, 100, 130, 160]
function placeLure(st, p, dist) {
  const side = st.side || 1
  for (let i = 0; i < WORM_TURNS.length; i++) {
    for (let k = 0; k < (i ? 2 : 1); k++) {
      let s = k ? -side : side
      let yaw = (yawOf(p) + s * WORM_TURNS[i]) * Math.PI / 180
      let dx = -Math.sin(yaw), dz = Math.cos(yaw)
      let y = wormSand(p.level, p.x + dx * dist, p.z + dz * dist)
      if (y === undefined || y === null) continue
      if (typeof wtlAt == 'function' && wtlAt(Math.floor(p.x + dx * dist), Math.floor(p.z + dz * dist))) continue   // a fed canal (dune_waterline.js)
      if (wormSand(p.level, p.x + dx * dist / 2, p.z + dz * dist / 2) === null) continue
      if (wormSand(p.level, p.x + dx * dist * 1.8, p.z + dz * dist * 1.8) === null) continue
      if (i) st.side = s
      st.lure.teleportTo(p.x + dx * dist, y, p.z + dz * dist)
      st.chain.aggroTargetEntity = st.lure
      st.still = 0
      return
    }
  }
  st.still = (st.still || 0) + 1   // nowhere to go: the lure stays, the ride ends if this lasts
}

// Held between rocks the worm turns on the spot without end: under 12 blocks in 5 s, twice in a row, ends the ride
function wormStuck(st, p) {
  if (!st.from) { st.from = [p.x, p.z]; return false }
  if (st.t % 50 != 49) return false
  const dx = p.x - st.from[0], dz = p.z - st.from[1]
  st.from = [p.x, p.z]
  st.slow = dx * dx + dz * dz < 144 ? (st.slow || 0) + 1 : 0
  return st.slow > 1
}

// Left to itself the worm leaps, then dives 26 blocks under the sand before it turns back up, and the
// rider sees nothing but black. Its hooks hold it at the surface: every 2 ticks we correct its speed
// so that the head glides over the sand towards the lure (stage 1 = the worm mod does not steer).
const WormVec = Java.loadClass('net.minecraft.world.phys.Vec3')
const WORM_CRUISE = 0.95      // blocks per tick
const WORM_HEAD_ABOVE = 2     // height of the head above the sand
function glideWorm(st, p) {
  const h = p.vehicle
  const last = st.head
  st.head = [h.x, h.y, h.z]
  if (!last) return
  const vx = (h.x - last[0]) / 2, vy = (h.y - last[1]) / 2, vz = (h.z - last[2]) / 2
  const dx = st.lure.x - h.x, dz = st.lure.z - h.z
  const d = Math.max(1, Math.sqrt(dx * dx + dz * dz))
  // the highest sand under the head and just ahead, so that it climbs the dunes instead of piercing them
  let top = undefined
  for (let k = 0; k <= 12; k += 4) {
    let y = wormSand(p.level, h.x + dx / d * k, h.z + dz / d * k)
    if (typeof y == 'number' && (top === undefined || y > top)) top = y
  }
  if (top === undefined) top = st.sand ? st.sand[1] : h.y
  const cruise = st.pace || st.cruise || WORM_CRUISE   // tired or goaded (dune_wormcrew.js); the young worm is slower
  const climb = Math.max(-0.5, Math.min(0.8, (top + WORM_HEAD_ABOVE - h.y) * 0.12))
  st.chain.stage = 1
  st.chain.applyAcceleration(new WormVec(
    (dx / d * cruise - vx) * 0.25, (climb - vy) * 0.5 + 0.06, (dz / d * cruise - vz) * 0.25))
}

// The rider lets go up in the air or deep under the sand: bring them to the surface unhurt (back to
// the last sand they crossed if they are over rock), and let the rest of the worm go by before it can bite
// (as long as the lure leads it away).
function landRider(p, st) {
  let y = wormSand(p.level, p.x, p.z)
  if (typeof y != 'number' && st.sand) p.teleportTo(st.sand[0], st.sand[1], st.sand[2])
  else if (typeof y == 'number' && p.y < y) p.teleportTo(p.x, y, p.z)
  p.potionEffects.add('minecraft:slow_falling', 200, 0, false, false)
  p.potionEffects.add('minecraft:resistance', 200, 4, false, false)
}

// done: nobody takes over, the passengers get down too (dune_wormcrew.js)
function endRide(p, st, msg, done) {
  delete wormRiders[String(p.uuid)]
  if (p.isAlive()) { landRider(p, st); RideSail.open(p) }   // thrown clear under the sail
  p.addItemCooldown('dune:maker_hook', 200)   // no climbing back on by holding the button
  if (msg) p.tell(TR(msg).color('gold'))
  trialRideEnd(p, st)
  // a passenger took the reins: the worm goes on, this lure is no longer needed
  if (wcrOver(p, st, done)) { if (st.lure.isAlive()) st.lure.discard(); return }
  // the lure leads the worm straight ahead for 10 s, long enough to get away, then both disappear
  if (st.lure && st.lure.isAlive()) {
    try { placeLure(st, p, 70) } catch (err) {}
    p.server.scheduleInTicks(200, () => {
      if (st.lure.isAlive()) st.lure.discard()
      // ridden to exhaustion, the worm sinks back into the sand instead of turning on its rider
      if (st.chain.isAlive() && !Object.keys(wormRiders).some(k => wormRiders[k].chain == st.chain)) {
        new WormParts(st.chain.segments).forEach(sg => sg.discard())
        st.chain.discard()
      }
    })
  }
}

// Right-click throws the hook (an entity of the worm mod, with its cable). When it bites a worm, the
// cable pulls the player in for a moment, then they stand on the head with one hook in each hand.
const MakerHook = Java.loadClass('fr.dune.worms.entity.ride.MakerHookEntity')
const RideSail = Java.loadClass('fr.dune.worms.entity.ride.RideSailEntity')
const HOOK_PULL = 7      // steps of 2 ticks at the end of the cable, at most
let wormCasts = {}       // player uuid -> { hook, pull }

ItemEvents.rightClicked('dune:maker_hook', e => {
  const p = e.player
  const id = String(p.uuid)
  if (wcrAboard(id)) { wcrGoad(p); return }
  if (wormRiders[id] || wormCasts[id]) return
  wormCasts[id] = { hook: MakerHook.launch(p), pull: 0 }
  p.swing()
  p.addItemCooldown('dune:maker_hook', 30)
})

function castHook(p, id, c) {
  if (!p.isAlive()) { delete wormCasts[id]; if (c.hook.isAlive()) c.hook.discard(); return }
  if (!c.hook.isAlive() || (c.pull && !c.hook.isPlanted())) {
    delete wormCasts[id]
    p.setStatusMessage(TR('surv.no_worm').color('gray'))
    return
  }
  if (!c.hook.isPlanted()) return
  const dx = c.hook.x - p.x, dy = c.hook.y + 1 - p.y, dz = c.hook.z - p.z
  const d = Math.sqrt(dx * dx + dy * dy + dz * dz)
  if (!c.pull) p.potionEffects.add('minecraft:resistance', 100, 4, false, false)
  if (d > 4 && c.pull++ < HOOK_PULL) {
    let v = Math.min(1.6, d * 0.2)
    p.setDeltaMovement(new WormVec(dx / d * v, dy / d * v + 0.1, dz / d * v))
    p.hurtMarked = true
    return
  }
  delete wormCasts[id]
  const chain = c.hook.worm()
  c.hook.discard()
  if (chain && chain.isAlive()) startRide(p, chain)
}

function startRide(p, chain) {
  if (!wcrFresh(chain)) { p.tell(TR('wcr.spent').color('gray')); return }
  if (wcrGuide(chain)) { wcrBoard(p, chain); return }
  const head = chain.segments.get(chain.segments.size() - 1)
  if (!p.startRiding(head, true)) return
  MakerHook.rein(p, head, 1)   // both let go by themselves when the ride ends
  MakerHook.rein(p, head, -1)
  const lure = p.level.createEntity('minecraft:armor_stand')
  lure.mergeNbt({ Invisible: true, Marker: true, NoGravity: true, Invulnerable: true, Silent: true, Tags: ['dune_lure'] })
  lure.setPosition(p.x, p.y, p.z)
  lure.spawn()
  const st = { chain: chain, lure: lure, t: 0 }
  wormRiders[String(p.uuid)] = st
  placeLure(st, p, 25)
  p.potionEffects.add('minecraft:resistance', 100, 4, false, false)
  p.tell(TR('surv.ride_start').color('gold').append(TR('surv.ride_hint').color('gray')))
  p.addItemCooldown('dune:maker_hook', 100)
  rideRep(p)   // dune_factions.js
  wcrCall(p, chain)   // a follower climbs aboard
}

ServerEvents.tick(e => {
  if (e.server.tickCount % 2) return
  Object.keys(wormCasts).forEach(id => {
    const p = e.server.getPlayer(UUIDj.fromString(id))
    if (p) castHook(p, id, wormCasts[id])
    else delete wormCasts[id]
  })
  Object.keys(wormRiders).forEach(id => {
    const st = wormRiders[id]
    const p = e.server.getPlayer(UUIDj.fromString(id))
    if (!p) { if (st.lure.isAlive()) st.lure.discard(); delete wormRiders[id]; wcrDrop(id); wcrPromote(e.server, st.chain); return }
    if (!st.chain.isAlive() || !p.vehicle || !String(p.vehicle.type).startsWith('dune_worms:')) { endRide(p, st, 'surv.ride_end', !st.chain.isAlive()); return }
    if (wcrRide(p, st)) { p.stopRiding(); endRide(p, st, 'wcr.spent', true); return }
    let ground = wormSand(p.level, p.x, p.z)
    if (typeof ground == 'number') st.sand = [p.x, ground, p.z]
    placeLure(st, p, 25)
    if (wormStuck(st, p)) st.still = 99
    if (st.still > 40) { p.stopRiding(); endRide(p, st, 'surv.ride_end', true); return }
    glideWorm(st, p)
    trialRide(p, st)   // dune_sietch.js
    if (++st.t % 40 == 0) p.potionEffects.add('minecraft:resistance', 100, 4, false, false)
  })
})

// cleanup of orphaned lures (server restart)
ServerEvents.loaded(e => e.server.runCommandSilent('kill @e[type=armor_stand,tag=dune_lure]'))

// The Fremen armour is a stillsuit too
function isStillsuit(p, slot) {
  let id = String(p.getItemBySlot(slot).id)
  return id.startsWith('dunemm:stillsuit_') || id.startsWith('dune:fremen_')
}
