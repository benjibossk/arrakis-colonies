let duneStorm = 0
// Phase 2 — Arrakis survival. Does not redo what the mods already do:
//  - thumper: sandworm_mod:thumper (already calls the worm)
//  - stillsuit: dunemm:stillsuit_* armour (we add water recycling to it)
//  - thirst / canteens / purifier: Legendary Survival Overhaul
//  - spice sand: dunemm:spice_sand (we add the eruptions)

const WORM = 'sandworm_mod:worm_chain'
const SAND = ['minecraft:sand', 'minecraft:red_sand', 'dunemm:spice_sand', 'dunemm:rocksand', 'dune:drum_sand', 'dune:soft_sand']
let AttachmentUtil = null
try { AttachmentUtil = Java.loadClass('sfiomn.legendarysurvivaloverhaul.util.AttachmentUtil') } catch (err) { console.warn('[dune] LSO introuvable : ' + err) }

function hydrate(player, amount) {
  try {
    const t = AttachmentUtil.getThirstAttachment(player)
    t.setHydrationLevel(Math.min(20, t.getHydrationLevel() + amount))
    t.setDirty()
    return true
  } catch (err) { console.warn('[dune] hydrate : ' + err); return false }
}

function onSand(player) {
  const below = player.block.down
  return SAND.includes(String(below.id)) && player.level.canSeeSky(player.block.pos)
}

function hasItem(player, id) {
  return player.inventory.find(id) >= 0 || String(player.offHandItem.id) === id
}

function callWorm(player, dist) {
  const a = Math.random() * Math.PI * 2
  const x = Math.floor(player.x + Math.cos(a) * dist), z = Math.floor(player.z + Math.sin(a) * dist)
  player.server.runCommandSilent(`execute in ${player.level.dimension} run summon ${WORM} ${x} ${Math.floor(player.y) - 4} ${z}`)
}

// ---------- Wind trap: drink (empty hand) or fill a bottle ----------
BlockEvents.rightClicked('dune:windtrap', e => {
  const p = e.player
  if (e.hand != 'MAIN_HAND') return
  const now = p.level.time
  const last = p.persistentData.getLong('dune_windtrap') || 0
  if (now - last < 600) { p.setStatusMessage(Text.gold('Le piège à vent condense encore…')); return }
  const night = !p.level.isDay()
  if (e.item.id == 'minecraft:glass_bottle') {
    e.item.count--
    p.give(Item.of('legendarysurvivaloverhaul:purified_water_bottle', night ? 2 : 1))
  } else if (e.item.isEmpty()) {
    hydrate(p, night ? 8 : 4)
  } else return
  p.persistentData.putLong('dune_windtrap', now)
  p.level.playSound(null, e.block.pos, 'minecraft:item.bottle.fill', 'blocks', 1, 1)
  p.setStatusMessage(Text.aqua(night ? 'La rosée de la nuit remplit le piège.' : "Un filet d'eau condensée."))
  e.cancel()
})

// ---------- Literjon: gives water back ----------
ItemEvents.foodEaten('dune:literjon', e => {
  hydrate(e.player, 6)
  e.player.give('minecraft:glass_bottle')
})

// ---------- Death still: the water of the dead returns to the tribe ----------
const HUMANOIDS = ['minecraft:zombie', 'minecraft:husk', 'minecraft:villager', 'minecraft:pillager', 'minecraft:vindicator', 'minecraft:player', 'easy_npc:humanoid', 'easy_npc:humanoid_slim']
EntityEvents.death(e => {
  const killer = e.source.player
  if (!killer) return
  if (!HUMANOIDS.includes(String(e.entity.type)) && !/^minecolonies:.*(barbarian|norsemen|shieldmaiden)/.test(String(e.entity.type))) return
  if (Math.random() < 0.35) {
    e.entity.block.popItem(Item.of('dune:literjon'))
    killer.setStatusMessage(Text.aqua("Vous rendez l'eau du mort à la tribu."))
  }
})

// ---------- Holtzman shield: blocks projectiles (not blades) ----------
EntityEvents.beforeHurt(e => {
  const p = e.entity
  if (!p.isPlayer() || !hasItem(p, 'dune:holtzman_shield')) return
  const direct = e.source.immediate
  if (direct && e.source.actual && direct.id != e.source.actual.id) {
    // projectile (arrow, TACZ bullet, trident...): the direct source is not the attacker
    p.level.playSound(null, p.block.pos, 'minecraft:block.beacon.deactivate', 'players', 0.6, 2)
    e.cancel()
  }
})

// ---------- Periodic loops ----------
// ---------- Rhythmless walking: the worm hears regular steps ----------
// Every second on sand: running, jumping or walking straight at the same pace makes noise.
// Stopping, sneaking or changing direction lowers it. At 20, Shai-Hulud arrives.
let rhythm = {} // uuid -> { x, z, ang, noise, warned }
function sandRhythm(p, t) {
  const k = String(p.uuid)
  const st = rhythm[k] || (rhythm[k] = { x: p.x, z: p.z, ang: null, noise: 0, warned: false })
  const dx = p.x - st.x, dz = p.z - st.z, dist = Math.sqrt(dx * dx + dz * dz)
  st.x = p.x; st.z = p.z
  if (!onSand(p)) { st.noise = Math.max(0, st.noise - 2); st.ang = null; return }
  let n = 0
  if (dist < 0.5) n = -2
  else if (p.isCrouching()) n = -1
  else {
    const ang = Math.atan2(dz, dx)
    let turn = st.ang == null ? 0 : Math.abs(ang - st.ang)
    if (turn > Math.PI) turn = 2 * Math.PI - turn
    st.ang = ang
    n = turn < 0.26 ? 1 : (turn > 0.5 ? -1 : 0) // straight: rhythm; zigzag: scrambles it
    if (p.isSprinting()) n += 2
    if (!p.onGround()) n += 2
  }
  st.noise = Math.max(0, st.noise + n)
  if (st.noise >= 12 && !st.warned) { st.warned = true; p.tell(Text.yellow('Tes pas sont trop réguliers… marche sans rythme, accroupi ou en zigzag.')) }
  if (st.noise >= 20) {
    st.noise = 6; st.warned = false
    p.tell(Text.red('Le sable tremble sous tes pas : Shai-Hulud a entendu ton rythme !'))
    callWorm(p, 30)
  }
  if (st.noise < 6) st.warned = false
}

let drumCd = {} // uuid -> tick of the last call by drum sand
ServerEvents.tick(e => {
  const t = e.server.tickCount
  // Every second: drum sand and soft sand underfoot
  if (t % 20 == 0) e.server.players.forEach(p => {
    if (p.isSpectator() || p.isCreative() || p.vehicle) return
    sandRhythm(p, t)
    const id = String(p.block.down.id)
    if (id == 'dune:soft_sand') {
      p.potionEffects.add('minecraft:slowness', 30, 2, false, false)
      if (!p.isCrouching()) p.potionEffects.add('minecraft:mining_fatigue', 30, 0, false, false)
    } else if (id == 'dune:drum_sand' && !p.isCrouching()) {
      p.level.playSound(null, p.block.pos, 'minecraft:block.note_block.basedrum', 'blocks', 2, 0.5)
      const k = String(p.uuid)
      if (!drumCd[k] || t - drumCd[k] > 1200) {
        drumCd[k] = t
        p.tell(Text.red('BOUM… BOUM… Le sable tambour résonne ! Accroupissez-vous pour le traverser sans bruit.'))
        callWorm(p, 30)
      }
    }
  })
  if (t % 400 != 0) return // every 20 s
  e.server.players.forEach(p => {
    if (p.isSpectator() || p.isCreative()) return

    // Full dunemm stillsuit: recycles body water
    const suit = ['head', 'chest', 'legs', 'feet'].every(s => String(p.getItemBySlot(s).id).startsWith('dunemm:stillsuit_'))
    if (suit) hydrate(p, 1)

    // Shield on sand: the worm goes mad (about a 1 in 5 chance every 20 s)
    if (hasItem(p, 'dune:holtzman_shield') && onSand(p) && Math.random() < 0.2) {
      p.tell(Text.red('Le sable vibre… le bouclier attire Shai-Hulud !'))
      callWorm(p, 35)
    }

    // The desert shifts: patches of drum sand or soft sand near players
    if (onSand(p) && Math.random() < 1 / 12) {
      const a = Math.random() * Math.PI * 2, d = 12 + Math.random() * 16
      const x = Math.floor(p.x + Math.cos(a) * d), z = Math.floor(p.z + Math.sin(a) * d)
      const b = Math.random() < 0.5 ? 'dune:drum_sand' : 'dune:soft_sand'
      p.server.runCommandSilent(`execute in ${p.level.dimension} positioned ${x} ${Math.floor(p.y)} ${z} run fill ~-3 ~-3 ~-3 ~3 ~1 ~3 ${b} replace minecraft:sand`)
    }
  })

  // Coriolis storm: roughly one every 30 min, lasts 3 min
  if (duneStorm > 0) {
    duneStorm -= 400
    e.server.players.forEach(p => {
      if (p.isSpectator() || p.isCreative() || !onSand(p) || !p.level.canSeeSky(p.blockPosition())) return
      p.potionEffects.add('minecraft:slowness', 440, 1)
      p.potionEffects.add('minecraft:blindness', 100, 0)
      const suit = String(p.getItemBySlot('head').id).startsWith('dunemm:stillsuit_')
      if (!suit) p.attack(2)
    })
    if (duneStorm <= 0) { e.server.runCommandSilent('weather clear'); e.server.tell(Text.yellow('La tempête de Coriolis se calme.')) }
  } else if (Math.random() < 1 / 90) {
    duneStorm = 3600
    e.server.runCommandSilent('weather thunder 3600')
    e.server.tell(Text.red('Tempête de Coriolis ! Abritez-vous ou portez un masque de distille.'))
  }

  // Spice eruption: every 5 min, near a random player on sand
  if (t % 6000 == 0) {
    eruptionEpice(e)
  }
})

// In its own function: Rhino refuses to redeclare a block const on the 2nd pass
function eruptionEpice(e) {
  const list = e.server.players.filter(p => onSand(p) && !p.isSpectator())
  if (list.length == 0) return
  const p = list[Math.floor(Math.random() * list.length)]
  const a = Math.random() * Math.PI * 2, d = 20 + Math.random() * 20
  const x = Math.floor(p.x + Math.cos(a) * d), z = Math.floor(p.z + Math.sin(a) * d)
  const dim = p.level.dimension
  const cmd = c => e.server.runCommandSilent(`execute in ${dim} positioned ${x} ${Math.floor(p.y)} ${z} run ${c}`)
  cmd('fill ~-2 ~-3 ~-2 ~2 ~ ~2 dunemm:spice_sand replace #minecraft:sand')
  cmd('particle minecraft:campfire_cosy_smoke ~ ~1 ~ 1.5 3 1.5 0.02 120 force')
  cmd('playsound minecraft:entity.generic.explode block @a[distance=..80] ~ ~ ~ 2 0.6')
  e.server.tell(Text.gold(`Éruption d'épice près de ${p.username} (${x}, ${z}) ! Récoltez vite : le ver arrive.`))
  e.server.scheduleInTicks(1200, () => callWorm(p, 30))
}

// ---------- Maker hooks: mount and steer the worm ----------
// The worm mod has no mount: we seat the player on the head (worm_head_segment)
// and steer the worm with an invisible lure (marker armor stand) placed where the rider looks.
// The worm only switches target if its own disappears: the lure holds it as long as it exists.
const HM = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
const UUIDj = Java.loadClass('java.util.UUID')
let wormRiders = {}   // player uuid -> { chain, lure, t }

function placeLure(st, p, dist) {
  const yaw = p.yRot * Math.PI / 180
  const x = p.x - Math.sin(yaw) * dist, z = p.z + Math.cos(yaw) * dist
  const y = p.level.getHeight(HM.WORLD_SURFACE, Math.floor(x), Math.floor(z))
  st.lure.teleportTo(x, y, z)
  st.chain.aggroTargetEntity = st.lure
}

function endRide(p, st, msg) {
  delete wormRiders[String(p.uuid)]
  p.removeEffect('minecraft:resistance')
  if (msg) p.tell(Text.gold(msg))
  // the lure goes straight ahead for 10 s, long enough to get away, then disappears
  if (st.lure && st.lure.isAlive()) {
    try { placeLure(st, p, 70) } catch (err) {}
    p.server.scheduleInTicks(200, () => { if (st.lure.isAlive()) st.lure.discard(); try { st.chain.aggroTargetEntity = null } catch (err) {} })
  }
}

ItemEvents.rightClicked('dune:maker_hook', e => {
  const p = e.player
  if (wormRiders[String(p.uuid)]) return
  const chain = p.level.getEntities().find(en => String(en.type) == 'sandworm_mod:worm_chain' &&
    en.segments.stream().anyMatch(sg => sg.distanceToEntity(p) < 10))
  if (!chain) { p.setStatusMessage(Text.gray('Aucun faiseur à portée de crochet.')); return }
  const head = chain.segments.get(chain.segments.size() - 1)
  p.startRiding(head, true)
  const lure = p.level.createEntity('minecraft:armor_stand')
  lure.mergeNbt({ Invisible: true, Marker: true, NoGravity: true, Invulnerable: true, Silent: true, Tags: ['dune_lure'] })
  lure.setPosition(p.x, p.y, p.z)
  lure.spawn()
  const st = { chain: chain, lure: lure, t: 0 }
  wormRiders[String(p.uuid)] = st
  placeLure(st, p, 25)
  p.potionEffects.add('minecraft:resistance', 100, 4, false, false)
  p.tell(Text.gold('Les crochets mordent dans les anneaux : vous chevauchez Shai-Hulud ! ').append(Text.gray('Regardez où aller, accroupi pour sauter.')))
  p.addItemCooldown('dune:maker_hook', 100)
})

ServerEvents.tick(e => {
  if (e.server.tickCount % 2) return
  for (const id in wormRiders) {
    const st = wormRiders[id]
    const p = e.server.getPlayer(UUIDj.fromString(id))
    if (!p) { if (st.lure.isAlive()) st.lure.discard(); delete wormRiders[id]; continue }
    if (!st.chain.isAlive() || !p.vehicle || !String(p.vehicle.type).startsWith('sandworm_mod:')) { endRide(p, st, 'Vous lâchez les crochets et roulez dans le sable. Éloignez-vous, vite !'); continue }
    placeLure(st, p, 25)
    if (++st.t % 40 == 0) p.potionEffects.add('minecraft:resistance', 100, 4, false, false)
  }
})

// cleanup of orphaned lures (server restart)
ServerEvents.loaded(e => e.server.runCommandSilent('kill @e[type=armor_stand,tag=dune_lure]'))
