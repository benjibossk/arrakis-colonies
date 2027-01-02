// Arrival: explanatory text + starter kit (once per player).
// A new player wakes in the hold of a Heighliner (hlOath, dune_heighliner.js), chooses a House there, and only then
// lands: on the world of the House or at its site on Arrakis. Players of older worlds keep the wreck.
const GUIDE_BOOK = () => Item.of('patchouli:guide_book', '[patchouli:book="dune:guide"]')
function showGuide(p) {
  p.tell(TR(hlWaiting(p) ? 'welcome.aboard' : 'welcome.header').color('gold'))
  p.tell(TR('welcome.guide').color('yellow'))
  p.tell(TR('bug.hint').color('gray'))
}

// Crash site: ornithopter wreck + debris, built once at the arrival site (duneOrigin in main.js)
const Heightmap = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
function crashSite(server) {
  const d = server.persistentData
  if (d.getBoolean('dune_crash_done')) return d.getInt('dune_crash_y')
  const lvl = server.getLevel('dune:arrakis')
  const o = duneOrigin(server), ox = o.x, oz = o.z
  const zone = `${ox - 32} ${oz - 16} ${ox + 31} ${oz + 16}`
  server.runCommandSilent('execute in dune:arrakis run forceload add ' + zone)
  var cx, cz
  for (cx = (ox >> 4) - 2; cx <= (ox >> 4) + 1; cx++) for (cz = (oz >> 4) - 1; cz <= (oz >> 4) + 1; cz++) lvl.getChunk(cx, cz)
  const y = lvl.getHeight(Heightmap.WORLD_SURFACE, ox, oz)
  const run = c => server.runCommandSilent('execute in dune:arrakis run ' + c)
  // rock around the wreck: worms ignore a player who is not on sand
  for (let i = -14; i <= 14; i++) {
    let w = Math.floor(Math.sqrt(210 - i * i))
    for (let j = -w; j <= w; j++) {
      let h = lvl.getHeight(Heightmap.WORLD_SURFACE, ox + j, oz + i) - 1
      run(`fill ${ox + j} ${h} ${oz + i} ${ox + j} ${h} ${oz + i} dunemm:arrakis_sandstone replace sand`)
    }
  }
  // crater and debris trail
  run(`fill ${ox - 6} ${y - 1} ${oz - 6} ${ox + 6} ${y + 6} ${oz + 6} air`)
  run(`fill ${ox - 6} ${y - 2} ${oz - 6} ${ox + 6} ${y - 2} ${oz + 6} coarse_dirt replace sand`)
  run(`place template dune:ornithopter ${ox - 3} ${y - 1} ${oz - 3} clockwise_90`)
  const debris = [[8,2,'iron_block'],[10,-3,'anvil'],[13,1,'iron_bars'],[16,-2,'chain'],[19,3,'iron_trapdoor'],[-7,6,'blast_furnace'],
                  [-9,-5,'iron_bars'],[5,9,'barrel'],[12,6,'cut_copper_slab'],[-4,-9,'lightning_rod']]
  debris.forEach(([dx, dz, b]) => { const x = ox + dx, z = oz + dz, h = lvl.getHeight(Heightmap.WORLD_SURFACE, x, z); run(`setblock ${x} ${h} ${z} ${b}`) })
  ;[[6,0],[-5,3],[3,-6],[14,4]].forEach(([dx, dz]) => { const x = ox + dx, z = oz + dz, h = lvl.getHeight(Heightmap.WORLD_SURFACE, x, z)
    run(`setblock ${x} ${h} ${z} campfire[lit=true,signal_fire=true]`) })
  ;[[4,4],[-3,-5],[9,-1]].forEach(([dx, dz]) => { const x = ox + dx, z = oz + dz, h = lvl.getHeight(Heightmap.WORLD_SURFACE, x, z)
    run(`setblock ${x} ${h - 1} ${z} netherrack`); run(`setblock ${x} ${h} ${z} fire`) })
  // a bed at the edge of the crater
  const bed = Math.max(lvl.getHeight(Heightmap.WORLD_SURFACE, ox - 2, oz + 9), lvl.getHeight(Heightmap.WORLD_SURFACE, ox - 2, oz + 10))
  run(`fill ${ox - 3} ${bed - 1} ${oz + 9} ${ox - 2} ${bed - 1} ${oz + 10} dunemm:arrakis_sandstone`)
  run(`setblock ${ox - 2} ${bed} ${oz + 10} brown_bed[facing=north,part=foot]`)
  run(`setblock ${ox - 2} ${bed} ${oz + 9} brown_bed[facing=north,part=head]`)
  run(`setblock ${ox - 3} ${bed} ${oz + 9} lantern`)
  // survival chest from the wreck
  const ch = lvl.getHeight(Heightmap.WORLD_SURFACE, ox - 6, oz - 2)
  run(`setblock ${ox - 6} ${ch} ${oz - 2} chest[facing=east]{Items:[{Slot:0b,id:"minecraft:iron_ingot",count:6},{Slot:1b,id:"minecraft:copper_ingot",count:8},{Slot:2b,id:"minecraft:dried_kelp",count:16},{Slot:3b,id:"minecraft:string",count:8}]}`)
  run('forceload remove ' + zone)
  d.putBoolean('dune_crash_done', true); d.putInt('dune_crash_y', y)
  return y
}
// The wreck is still needed, by the Atreides and by the story: it is built while the first player chooses,
// one chunk at a time, so that nobody's landing freezes the server.
let wreckWork = false
function wreckReady(server) {
  if (wreckWork || server.persistentData.getBoolean('dune_crash_done')) return
  wreckWork = true
  const o = duneOrigin(server), chunks = []
  for (let cx = (o.x >> 4) - 2; cx <= (o.x >> 4) + 1; cx++) for (let cz = (o.z >> 4) - 1; cz <= (o.z >> 4) + 1; cz++) chunks.push([cx, cz])
  const force = (c, add) => server.runCommandSilent(`execute in dune:arrakis run forceload ${add ? 'add' : 'remove'} ${c[0] * 16} ${c[1] * 16}`)
  const step = i => {
    try {
      if (i < chunks.length) {
        force(chunks[i], true)
        server.getLevel('dune:arrakis').getChunk(chunks[i][0], chunks[i][1])
        server.scheduleInTicks(2, () => step(i + 1))
        return
      }
      crashSite(server)
    } catch (err) { console.error('[dune] wreck: ' + err) }
    wreckWork = false
    chunks.forEach(c => force(c, false))
  }
  step(0)
}
// New here: no House, and either never seen before or still waiting for the choice
function newcomer(p) {
  return getFaction(p) == '' && !p.isCreative() && !p.isSpectator()
    && (!p.persistentData.getBoolean('dune_arrived') || hlWaiting(p))
}
// The hold can refuse to be placed in the first seconds of a new world: it is tried again a few times before the
// newcomer lands at the wreck instead. False while the arrival is still pending.
const ARRIVE_TRIES = 5, ARRIVE_WAIT = 20
const arriving = {} // uuid -> failed tries
function sendToArrakis(server, p) {
  if (String(p.level.dimension) === 'dune:arrakis') return true
  if (arriving[String(p.uuid)] !== undefined) return false
  return arrive(server, p)
}
function arrive(server, p) {
  const id = String(p.uuid)
  if (newcomer(p)) {
    if (hlInHold(p) && hlWaiting(p)) { delete arriving[id]; return true }
    if (hlOath(server, p)) { delete arriving[id]; return true }
    var tries = (arriving[id] || 0) + 1
    if (tries < ARRIVE_TRIES) {
      arriving[id] = tries
      graceful(server, p)
      server.scheduleInTicks(ARRIVE_WAIT, () => arriveAgain(server, id))
      return false
    }
    console.error('[dune] the hold refused ' + ARRIVE_TRIES + ' times: landing at the wreck')
  }
  delete arriving[id]
  const site = landOf(p)
  if (site) landAt(server, p, site)
  else toWreck(server, p)
  return true
}
function arriveAgain(server, id) {
  var q = null
  server.players.forEach(p => { if (String(p.uuid) === id) q = p })
  // gone in the meantime: the next login starts over
  if (!q || String(q.level.dimension) !== 'minecraft:overworld') { delete arriving[id]; return }
  if (arrive(server, q)) welcome(server, q)
}
function toWreck(server, p) {
  const y = crashSite(server)
  const o = duneOrigin(server)
  const x = o.x + 2 + Math.floor(Math.random() * 6), z = o.z + 8 + Math.floor(Math.random() * 4)
  // height of the column actually used: the dune there can be higher than at the wreck
  const lvl = server.getLevel('dune:arrakis')
  lvl.getChunk(x >> 4, z >> 4)
  const top = lvl.getHeight(Heightmap.MOTION_BLOCKING, x, z)
  const h = top > lvl.getMinBuildHeight() ? top : y + 1
  server.runCommandSilent(`execute in dune:arrakis run tp ${p.username} ${x + 0.5} ${h} ${z + 0.5} 180 0`)
  server.runCommandSilent(`execute in dune:arrakis run spawnpoint ${p.username} ${x} ${h} ${z}`)
}
// ---------- Safe arrival ----------
// A new player used to be killed by a husk within 30 s of landing, then again on respawn.
// No patrol spawns by itself around the crash site, and arriving or respawning gives a short grace period.
const SAFE_RADIUS = 64
const SAFE_CLEAR = 24
const SAFE_SECONDS = 20
function graceful(server, p) {
  server.runCommandSilent(`effect give ${p.username} minecraft:resistance ${SAFE_SECONDS} 4 true`)
  server.runCommandSilent(`effect give ${p.username} minecraft:fire_resistance ${SAFE_SECONDS} 0 true`)
  // Untagged patrols only: camp soldiers and quest targets are left alone
  server.runCommandSilent(`execute at ${p.username} as @e[type=#dune:patrols,distance=..${SAFE_CLEAR},tag=] run tp @s ~ -400 ~`)
}
// Nor inside a colony or a claim, on any world: a colony is only threatened by the attacks we announce.
const noPatrolNearLanding = e => {
  if (IMM_WORLD_SPAWNS.indexOf(String(e.type)) < 0) return
  // reading a colony needs the finished chunk, which does not exist yet during generation
  if (String(e.type) !== 'CHUNK_GENERATION' && immInBase(e.entity)) return e.cancel()
  if (String(e.level.dimension) !== 'dune:arrakis') return
  const o = duneOrigin(e.level.server)
  const dx = e.x - o.x, dz = e.z - o.z
  if (dx * dx + dz * dz < SAFE_RADIUS * SAFE_RADIUS || landNear(e.level.server, e.x, e.z, LAND_PATROL)) e.cancel()
}
;[].concat(HARKONNEN.filter(t => t.indexOf('dune_creatures:') == 0), FREMEN_PATROL, BRIGANDS,
  'dune_creatures:sardaukar', 'dune_creatures:war_hound', 'dune_creatures:scorpion')
  .forEach(t => EntityEvents.checkSpawn(t, noPatrolNearLanding))

// ---------- The oath ----------
// A player without a House chooses it on a full screen (mods-src/dune-ui), which gives the oath.
// In the hold or near the wreck, before the choice, and anywhere until the ship leaves, the player cannot be hurt:
// no damage, no heat, no thirst, no worm (callWorm and sandRhythm ask awaitingOath).
const OathScreens = Java.loadClass('fr.dune.ui.Oaths')
const WAIT_RADIUS = 24
function undecided(p) {
  return !p.isCreative() && !p.isSpectator() && getFaction(p) == ''
    && (String(p.level.dimension) === 'dune:arrakis' || hlInHold(p) && hlWaiting(p))
}
function awaitingOath(p) {
  if (p.isCreative() || p.isSpectator()) return false
  if (hlInHold(p)) return hlWaiting(p)
  if (String(p.level.dimension) !== 'dune:arrakis') return false
  if (getFaction(p) != '') {
    return p.persistentData.getBoolean('dune_site_wait')
      || homePlanet(p) !== '' && !p.persistentData.getBoolean('dune_prologue_there')
  }
  const o = duneOrigin(p.server)
  const dx = p.x - o.x, dz = p.z - o.z
  return dx * dx + dz * dz < WAIT_RADIUS * WAIT_RADIUS
}
// A patrol born beyond the calm ground still walks in, and killed a newcomer who stood at the door of the sietch.
// Around the wreck and the sites, a natural patrol is gone before it sees who lives there. Troops of a battle, a camp or a
// mission carry a tag or are kept for good: they stay.
function patrolsKeepOut(server) {
  const o = duneOrigin(server), sites = landAll(server), homes = [{ cx: o.x, cz: o.z }]
  Object.keys(sites).forEach(f => homes.push(sites[f]))
  const there = []
  server.players.forEach(p => { if (String(p.level.dimension) === 'dune:arrakis') there.push(p) })
  homes.forEach(h => {
    if (!there.some(p => Math.abs(p.x - h.cx) < SAFE_RADIUS && Math.abs(p.z - h.cz) < SAFE_RADIUS)) return
    server.runCommandSilent(`execute in dune:arrakis positioned ${Math.floor(h.cx) - LAND_KEEP} -64 ${Math.floor(h.cz) - LAND_KEEP} as `
      + `@e[type=#dune:patrols,tag=,dx=${LAND_KEEP * 2},dy=400,dz=${LAND_KEEP * 2},nbt=!{PersistenceRequired:1b}] at @s run tp @s ~ -400 ~`)
  })
}

ServerEvents.tick(e => {
  if (e.server.tickCount % 20 == 3) patrolsKeepOut(e.server)
  if (e.server.tickCount % 40 != 7) return
  e.server.players.forEach(p => {
    if (!p.isAlive()) return
    houseOwed(p) // dune_houses.js: what did not fit in the bag
    if (undecided(p)) OathScreens.ask(p) // sent once per connection
    if (!awaitingOath(p)) return
    // A little longer than the interval: the protection ends soon after walking away
    p.potionEffects.add('minecraft:resistance', 100, 4, true, false)
    p.potionEffects.add('minecraft:fire_resistance', 100, 0, true, false)
    p.potionEffects.add('legendarysurvivaloverhaul:temperature_immunity', 100, 0, true, false)
    hydrate(p, 20)
  })
})
// The first quests start with the oath, however long the reading took
function oathGrace(p) {
  graceful(p.server, p)
  p.server.runCommandSilent(`effect give ${p.username} legendarysurvivaloverhaul:heat_immunity 600 0 true`)
}

// The first steps on Arrakis, once per player. The title waits for the one of the oath to go.
function landfall(server, p, wait) {
  const name = p.username
  p.persistentData.remove('dune_landfall')
  server.tell(TR('welcome.arrived', name).color('gold'))
  server.scheduleInTicks(wait, () => {
    server.runCommandSilent(`title ${name} title {"text":"Arrakis","color":"gold"}`)
    server.runCommandSilent(`title ${name} subtitle ${TJ('welcome.subtitle', 'yellow')}`)
  })
}

PlayerEvents.respawned(e => {
  if (String(e.player.level.dimension) === 'minecraft:overworld') sendToArrakis(e.server, e.player)
  graceful(e.server, e.player)
})

PlayerEvents.loggedIn(e => {
  const p = e.player
  if (String(p.level.dimension) === 'minecraft:overworld' && !sendToArrakis(e.server, p)) return
  welcome(e.server, p)
})

// Once the player is where they belong: the starter kit and the first words, once per player.
function welcome(server, p) {
  if (hlWaiting(p)) server.scheduleInTicks(100, () => wreckReady(server))
  if (!p.persistentData.getBoolean('dune_arrived')) {
    p.persistentData.putBoolean('dune_arrived', true)
    graceful(server, p)
    showGuide(p)
    ;[GUIDE_BOOK(), 'ftbquests:book', 'legendarysurvivaloverhaul:canteen', '4x legendarysurvivaloverhaul:purified_water_bottle', '8x minecraft:bread', 'minecraft:torch',
      '6x dunemm:plastic_fibers', // a literjon and a stillsuit hood before the 10 min of heat immunity run out
      '10x minecraft:iron_ingot', '8x minecraft:copper_ingot', '8x minecraft:string', '16x dunemm:mesquite_planks'] // each player's own pickaxe and windtrap: the wreck chest is shared
      .forEach(i => p.give(i))
    if (hlWaiting(p)) {
      p.persistentData.putBoolean('dune_landfall', true) // the first steps on Arrakis are still to come
      server.runCommandSilent(`title ${p.username} title ${TJ('heighliner.title', 'gold')}`)
      server.runCommandSilent(`title ${p.username} subtitle ${TJ('welcome.choose', 'yellow')}`)
    } else landfall(server, p, 1)
  } else {
    if (String(p.level.dimension) === 'dune:arrakis') p.tell(TR('welcome.back').color('yellow'))
  }
}
