// Coriolis storms, and the deep desert they reshape.
//  - Storm: about one every 30 min, announced one minute ahead, lasts 3 min. It only hurts on open sand.
//  - Great storm: every 7 days. When it dies down, the old deep desert wrecks are buried
//    (the terrain saved before placing them is put back) and three new ones are uncovered.
// Nothing a player owns is ever touched: claims, colonies and sites where someone has built are left alone.
// The whole state lives in server.persistentData, so a restart in the middle of a step resumes it.

const STORM_WARN = 1200
const STORM_TIME = 3600
const STORM_GREAT_TIME = 7200
const STORM_DAY = 24000
const DEEP_WEEK = 7 * STORM_DAY
const DEEP_SITES = 3
const DEEP_MARGIN = 12     // sand kept around the wreck, where the dune slopes down (or up) to it; saved with it
const DEEP_DEPTH = 5       // saved below the wreck
const DEEP_ABOVE = 3       // saved above it
const DEEP_ROUGH = 14      // height difference accepted on the first look (9 points)
const DEEP_STEEP = 22      // and once every column is known
const DEEP_TOP = 160       // above it: a rock plateau, as flat as a dune but far too high
const DEEP_KEEP = 8        // blocks placed by players from which a site is theirs
// A harvest lasts twelve minutes, so its site stays close: farthest draw after 1, 11 and 26 tries, then give up
const DEEP_REACH = [700, 1200, 1800]
const DEEP_REACH_TRIES = 40
const DEEP_KINDS = {
  ornithopter_atreides: { w: 35, h: 7, l: 45, name: 'ornithopter' },
  ornithopter_harkonnen: { w: 35, h: 7, l: 45, name: 'ornithopter' },
  carryall_wreck: { w: 55, h: 10, l: 61, name: 'carryall' },
  // The machines of the harvest patrols (dune_harvest.js), never drawn by a storm
  harvester_harkonnen: { w: 27, h: 21, l: 53, name: 'harvester', event: true },
  harvester_smugglers: { w: 27, h: 21, l: 53, name: 'harvester', event: true }
}
const DEEP_NATURAL = ['minecraft:air', 'minecraft:cave_air', 'minecraft:sand', 'minecraft:red_sand', 'minecraft:sandstone',
  'minecraft:smooth_sandstone', 'minecraft:red_sandstone', 'minecraft:smooth_red_sandstone', 'minecraft:terracotta', 'minecraft:stone', 'minecraft:calcite',
  'minecraft:cactus', 'minecraft:mossy_cobblestone', 'minecraft:gravel',
  'dunemm:spice_sand', 'dunemm:rocksand', 'dune:drum_sand', 'dune:soft_sand']
const $DeepTickets = Java.loadClass('net.minecraft.server.level.TicketType')
const $DeepChunk = Java.loadClass('net.minecraft.world.level.ChunkPos')
let deepList = null        // memory copy of deep_sites
let deepWait = {}          // slot -> server tick before which a postponed burial is not retried

function stormLevel(server) { return server.getLevel('dune:arrakis') }
function stormPlayers(server) { return server.players.filter(p => String(p.level.dimension) === 'dune:arrakis') }
function stormNow(server) { return Number(server.overworld().dayTime()) }

function deepSites(server) {
  if (deepList == null) {
    try { deepList = JSON.parse(String(server.persistentData.getString('deep_sites')) || '[]') } catch (err) { deepList = [] }
  }
  return deepList
}
function deepSave(server) { server.persistentData.putString('deep_sites', JSON.stringify(deepList)) }

function deepBiome(lvl, x, z) {
  return String(lvl.getUncachedNoiseBiome(x >> 2, 20, z >> 2).getRegisteredName()) === 'dune:deep_desert'
}

// ---------- Storms ----------
function stormWarn(server, great, delay) {
  let d = server.persistentData
  // a weather mind (dune_ixian.js) hears it first: the others are told at the usual time before the storm
  let early = typeof ixnStormLead == 'function' ? ixnStormLead(server, great) : 0
  d.putInt('storm_warn', delay + early)
  d.putInt('storm_hush', early > 0 ? delay : 0)
  d.putBoolean('storm_great', great)
  if (early <= 0) tellArrakis(server, TR(great ? 'storm.great_warn' : 'storm.warn').color(great ? 'red' : 'gold'))
}

function stormStart(server) {
  let d = server.persistentData, great = d.getBoolean('storm_great')
  let time = Math.round((great ? STORM_GREAT_TIME : STORM_TIME) * difficulty(server).storm / 10) * 10
  d.putInt('storm_warn', 0)
  d.putInt('storm_left', time)
  server.runCommandSilent('weather thunder ' + time + 't')
  tellArrakis(server, TR(great ? 'storm.great_start' : 'surv.storm_start').color('red'))
}

function stormEnd(server) {
  let d = server.persistentData, great = d.getBoolean('storm_great')
  d.putInt('storm_left', 0)
  d.putBoolean('storm_great', false)
  server.runCommandSilent('weather clear')
  tellArrakis(server, TR(great ? 'storm.great_end' : 'surv.storm_end').color('yellow'))
  if (great) deepRenew(server)
  if (great && typeof digStorm == 'function') digStorm(server)   // dune_dig.js
}

function stormExposed(p) {
  return !p.isSpectator() && p.isAlive() && p.level.canSeeSky(p.blockPosition())
}

// Sand in the air for everyone outside; only open sand hurts, rock and towns are shelter enough
function stormBlow(server, left, great) {
  stormPlayers(server).forEach(p => {
    if (!stormExposed(p)) return
    // behind something on the side the sand comes from (dune_ixian_sources.js)
    if (typeof ixnStormShelter == 'function' && ixnStormShelter(server, p)) return
    // a legend of the sign in the storm was called on (dune_missionaria.js)
    if (typeof mprStormSafe == 'function' && mprStormSafe(server, p)) return
    let at = p.x.toFixed(1) + ' ' + (p.y + 2).toFixed(1) + ' ' + p.z.toFixed(1)
    let who = ' force ' + p.username
    server.runCommandSilent('execute in dune:arrakis run particle dust{color:[0.85,0.65,0.4],scale:4} ' + at + ' 9 3 9 0 ' + (great ? 90 : 50) + who)
    server.runCommandSilent('execute in dune:arrakis run particle falling_dust{block_state:"minecraft:sand"} ' + at + ' 7 4 7 0.2 30' + who)
    if (left % 200 == 0) server.runCommandSilent('execute in dune:arrakis run playsound minecraft:item.elytra.flying weather ' + p.username + ' ' + at + ' 0.5 0.6')
    if (left % 400 != 0 || p.isCreative() || !onSand(p)) return
    const breath = typeof thrHas == 'function' && thrHas(p, 'smugglers')   // breath of the trophy hall (dune_trophyhall.js)
    if (!breath) p.potionEffects.add('minecraft:slowness', 440, 1)
    let hood = typeof jubHood == 'function' && jubHood(p)   // jubba with the hood up (dune_jubba.js)
    if (!breath) p.potionEffects.add('minecraft:blindness', hood ? 50 : 100, 0)
    if (!isStillsuit(p, 'head')) p.attack((great || deepBiome(p.level, Math.floor(p.x), Math.floor(p.z)) ? 3 : 2) - (hood ? 1 : 0))
  })
}

ServerEvents.tick(e => {
  let server = e.server, tick = server.tickCount
  if (tick % 10 != 0) return
  let d = server.persistentData
  let left = d.getInt('storm_left'), warn = d.getInt('storm_warn')
  if (left > 0) {
    stormBlow(server, left, d.getBoolean('storm_great'))
    if (left <= 10) stormEnd(server)
    else d.putInt('storm_left', left - 10)
  } else if (typeof landsStormless == 'function' && landsStormless()) {
    // a battle of the lands is on (dune_lands_calm.js): the storm announced waits, and no other is announced
  } else if (warn > 0) {
    let hush = d.getInt('storm_hush')
    if (hush > 0 && warn - 10 <= hush) {
      d.putInt('storm_hush', 0)
      let great = d.getBoolean('storm_great')
      tellArrakis(server, TR(great ? 'storm.great_warn' : 'storm.warn').color(great ? 'red' : 'gold'))
    }
    if (warn <= 10) stormStart(server)
    else d.putInt('storm_warn', warn - 10)
  } else if (tick % 400 == 0 && stormPlayers(server).length > 0) {
    let now = stormNow(server), next = d.getDouble('deep_next')
    // New world: the first great storm comes after two days. Clock set back by a command: never wait more than a week.
    if (next <= 0) { next = now + 2 * STORM_DAY; d.putDouble('deep_next', next) }
    else if (next - now > DEEP_WEEK) { next = now + DEEP_WEEK; d.putDouble('deep_next', next) }
    if (now >= next) {
      d.putDouble('deep_next', now + DEEP_WEEK)
      stormWarn(server, true, STORM_WARN)
    } else if (Math.random() < 1 / 90) stormWarn(server, false, STORM_WARN)
  }
  if (tick % 20 == 0) {
    try { deepTick(server) } catch (err) { console.error('[dune] deep desert: ' + err) }
  }
})

// ---------- Deep desert wrecks ----------
function deepRenew(server) {
  let list = deepSites(server)
  list = list.filter(s => s.s !== 'seek')
  list.forEach(s => { if (s.s === 'live') s.s = 'bury' })
  let kinds = Object.keys(DEEP_KINDS).filter(k => !DEEP_KINDS[k].event)
  for (let i = 0; i < DEEP_SITES; i++) {
    let slot = 0
    while (list.some(s => s.n === slot)) slot++
    if (slot > 7) break
    list.push({ n: slot, s: 'seek', k: kinds[Math.floor(Math.random() * kinds.length)], t: 0, b: 0 })
  }
  deepList = list
  deepSave(server)
  server.persistentData.putBoolean('deep_tell', true)
}

function deepBox(site) {
  let k = DEEP_KINDS[site.k]
  return { w: k.w + 2 * DEEP_MARGIN, h: site.h || k.h + DEEP_DEPTH + DEEP_ABOVE, l: k.l + 2 * DEEP_MARGIN }
}

function deepRun(server, cmd) { server.runCommandSilent('execute in dune:arrakis run ' + cmd) }

// Our own loading ticket: the chunks arrive in the background. /forceload would generate the whole
// site inside one tick and freeze the server for seconds. Renewed at each step, gone by itself after a minute.
const DEEP_TICKET = $DeepTickets.create('dune_deep', (m, n) => m.x - n.x || m.z - n.z, 1200)

function deepForce(server, site, on) {
  if (site.x != null) {
    let src = server.getLevel('dune:arrakis').getChunkSource()
    deepChunks(site, (cx, cz) => {
      let at = new $DeepChunk(cx, cz)
      if (on) src.addRegionTicket(DEEP_TICKET, at, 2, at)
      else src.removeRegionTicket(DEEP_TICKET, at, 2, at)
      return true
    })
  }
}

// Calls fn(chunkX, chunkZ) on every chunk of the site; stops and returns false as soon as one refuses
function deepChunks(site, fn) {
  let b = deepBox(site)
  for (let cx = site.x >> 4; cx <= (site.x + b.w - 1) >> 4; cx++) {
    for (let cz = site.z >> 4; cz <= (site.z + b.l - 1) >> 4; cz++) if (!fn(cx, cz)) return false
  }
  return true
}

// getChunkNow never waits; hasChunk says yes before the chunk exists, and the next read then blocks
function deepLoaded(server, lvl, site) {
  deepForce(server, site, true)
  let src = lvl.getChunkSource()
  return deepChunks(site, (cx, cz) => src.getChunkNow(cx, cz) != null)
}

function deepOwned(lvl, site) {
  if (typeof sgeHolds == 'function' && sgeHolds(lvl.getServer(), site.x + deepBox(site).w / 2, site.z + deepBox(site).l / 2, 100)) return true // dune_siege.js
  let colonies = ImmColonies.getInstance(), claims = ImmClaims.api().isManagerLoaded() ? ImmClaims.api().getManager() : null
  return !deepChunks(site, (cx, cz) => {
    let pos = new $Pos(cx * 16 + 8, 64, cz * 16 + 8)
    return colonies.getColonyByPosFromWorld(lvl, pos) == null && (claims == null || claims.getChunk(new ImmChunkPos(lvl, pos)) == null)
  })
}

function deepNear(server, site, dist) {
  let b = deepBox(site), x = site.x + b.w / 2, z = site.z + b.l / 2
  return stormPlayers(server).some(p => Math.abs(p.x - x) < dist + b.w / 2 && Math.abs(p.z - z) < dist + b.l / 2)
}

// A gentle stretch of deep desert, far from everyone, found without generating a single chunk
function deepSeek(server, lvl, site) {
  let players = stormPlayers(server)
  if (players.length == 0) return false
  let others = deepSites(server).slice(), harv = harvSite(server)
  if (harv != null) others.push(harv)
  let lease = typeof sprSite == 'function' ? sprSite(server) : null   // dune_spr.js
  if (lease != null) others.push(lease)
  let buried = typeof brgSite == 'function' ? brgSite(server) : null   // dune_buriedrig.js
  if (buried != null) others.push(buried)
  site.t++
  let b = deepBox(site), src = lvl.getChunkSource(), looks = 0
  // Reading a biome costs next to nothing, a height does not: many draws, few looks at the relief
  for (let i = 0; i < 200 && looks < 5; i++) {
    let p = players[Math.floor(Math.random() * players.length)]
    let reach = DEEP_REACH[site.t > 25 ? 2 : site.t > 10 ? 1 : 0]
    let a = Math.random() * Math.PI * 2
    let d = site.near ? 250 + Math.random() * (reach - 250) : 600 + Math.random() * (site.t > 20 ? 4400 : 1900)
    let x = Math.floor(p.x + Math.cos(a) * d - b.w / 2), z = Math.floor(p.z + Math.sin(a) * d - b.l / 2)
    if (site.at) {                      // a chosen field (dune_spr.js): around that point, wider when it will not do
      let r = Math.sqrt(Math.random()) * site.at.r * (site.t > 20 ? 3 : 1)
      x = Math.floor(site.at.x + Math.cos(a) * r - b.w / 2)
      z = Math.floor(site.at.z + Math.sin(a) * r - b.l / 2)
    }
    if (Math.abs(p.x) > 1e7) break      // still in the hold space of a ship
    if (!deepBiome(lvl, x, z) || !deepBiome(lvl, x + b.w, z + b.l)) continue
    // no harvest on green land (dune_green.js)
    if (site.k.indexOf('harvester_') == 0 && greenStage(server, x + b.w / 2, z + b.l / 2) > 0) continue
    if (others.some(o => o !== site && o.x != null && Math.abs(o.x - x) < 200 && Math.abs(o.z - z) < 200)) continue
    looks++
    let lo = 9999, hi = -9999
    for (let u = 0; u < 3; u++) for (let v = 0; v < 3; v++) {
      let y = Number(src.getGenerator().getBaseHeight(x + Math.floor(u * (b.w - 1) / 2), z + Math.floor(v * (b.l - 1) / 2), $Hauteur.WORLD_SURFACE_WG, lvl, src.randomState()))
      lo = Math.min(lo, y); hi = Math.max(hi, y)
    }
    if (hi - lo > DEEP_ROUGH || hi > DEEP_TOP) continue
    site.x = x; site.z = z; site.s = 'new'
    return true
  }
  if (site.t >= (site.near ? DEEP_REACH_TRIES : 60)) site.s = 'gone'
  return true
}

function deepReject(server, site) {
  deepForce(server, site, false)
  site.s = 'seek'
  site.x = null
  site.h = 0
  return true
}

// The rock spires, fins and arches of the deep desert. They are decoration: deepSeek cannot see them before the chunks
// exist, and they are too common to refuse a site for one of them. Lifted with the site, back with its burial.
function deepRock(id) { return id === 'minecraft:packed_mud' || id === 'minecraft:dripstone_block' || id.endsWith('terracotta') }

// Dead bushes do not count: the height taken is that of the blocks that stop a player
function deepNatural(id) { return DEEP_NATURAL.includes(id) || id.endsWith('_terracotta') || id.endsWith('_ore') }

function deepPlace(server, lvl, site) {
  if (!deepLoaded(server, lvl, site)) return true
  let b = deepBox(site), k = DEEP_KINDS[site.k], inner = [], lo = 9999, hi = -9999
  let rocks = 0, top = -9999
  if (deepOwned(lvl, site) || deepNear(server, site, site.near || 100)) return deepReject(server, site)
  for (let x = site.x; x < site.x + b.w; x++) for (let z = site.z; z < site.z + b.l; z++) {
    let y = Number(lvl.getHeight($Hauteur.MOTION_BLOCKING, x, z)) - 1
    let id = String(lvl.getBlock(x, y, z).id)
    if (deepRock(id)) {        // a quarter of rock is no longer open sand
      top = Math.max(top, y)
      if (++rocks > b.w * b.l / 4) return deepReject(server, site)
      continue
    }
    lo = Math.min(lo, y); hi = Math.max(hi, y)
    if (hi - lo > DEEP_STEEP || hi > DEEP_TOP) return deepReject(server, site)
    if (!deepNatural(id)) return deepReject(server, site)
    if (deepSlope(site, b, x, z) == 0) inner.push(y)
  }
  inner.sort((m, n) => m - n)
  let base = inner[Math.floor(inner.length * 0.4)]
  site.g = base
  site.y = Math.min(lo, base) - DEEP_DEPTH
  site.h = Math.max(hi, top, base + k.h) + DEEP_ABOVE - site.y + 1
  b = deepBox(site)

  // The terrain is saved first: no save, no wreck
  let manager = server.getStructureManager(), id = 'dune:deep_' + site.n
  manager.getOrCreate(id).fillFromWorld(lvl, new $Pos(site.x, site.y, site.z), new $Pos(b.w, b.h, b.l), false, null)
  if (!manager.save(id)) { console.error('[dune] deep desert: could not save the terrain of site ' + site.n); return deepReject(server, site) }

  site.c = 0
  site.s = 'shape'
  return true
}

// 0 under the wreck, 1 on the edge of the saved box
function deepSlope(site, b, x, z) {
  let out = Math.max(site.x + DEEP_MARGIN - x, x - (site.x + b.w - 1 - DEEP_MARGIN), site.z + DEEP_MARGIN - z, z - (site.z + b.l - 1 - DEEP_MARGIN), 0)
  let t = out / DEEP_MARGIN
  return t * t * (3 - 2 * t)
}

// The dune is levelled under the wreck and joins the natural slope around it, three chunks a second
function deepShape(server, lvl, site) {
  if (!deepLoaded(server, lvl, site)) return true
  let b = deepBox(site), index = 0, done = 0
  let air = Block.getBlock('minecraft:air').defaultBlockState(), sand = Block.getBlock('minecraft:sand').defaultBlockState()
  deepChunks(site, (cx, cz) => {
    if (index++ < site.c) return true
    for (let x = Math.max(site.x, cx * 16); x <= Math.min(site.x + b.w - 1, cx * 16 + 15); x++) {
      for (let z = Math.max(site.z, cz * 16); z <= Math.min(site.z + b.l - 1, cz * 16 + 15); z++) {
        let h = Number(lvl.getHeight($Hauteur.MOTION_BLOCKING, x, z)) - 1, t = deepSlope(site, b, x, z)
        // the rock around the wreck stays; only what stands under it is taken away
        if (t > 0 && deepRock(String(lvl.getBlock(x, h, z).id))) continue
        let v = Math.round(site.g * (1 - t) + h * t)
        for (let y = h + 1; y <= v; y++) lvl.setBlock(new $Pos(x, y, z), sand, 18)
        if (v >= h) continue
        for (let y = h + 1; y > v; y--) lvl.setBlock(new $Pos(x, y, z), air, 18)
        lvl.setBlock(new $Pos(x, v, z), sand, 18)
      }
    }
    return ++done < 3
  })
  site.c += done
  if (done == 3) return true
  deepSettle(server, site)
  return true
}

function deepSettle(server, site) {
  let b = deepBox(site), base = site.g
  deepRun(server, 'place template dune:' + site.k + ' ' + (site.x + DEEP_MARGIN) + ' ' + base + ' ' + (site.z + DEEP_MARGIN))
  for (let i = 0; i < 4; i++) {
    let x = site.x + (i % 2 == 0 ? 3 : b.w - 4), z = site.z + 3 + Math.floor(Math.random() * (b.l - 6))
    deepRun(server, 'fill ' + (x - 2) + ' ' + (base - 2) + ' ' + (z - 2) + ' ' + (x + 2) + ' ' + (base + 3) + ' ' + (z + 2) + ' dunemm:spice_sand replace #minecraft:sand')
  }
  deepForce(server, site, false)
  site.s = 'live'
  site.b = 0
}

// A chest a player set there and filled: the site is theirs, whatever the number of their blocks.
// Only their own blocks are read: looking into the chests of the wreck would draw their loot
function deepStocked(lvl, site) { return (site.p || []).some(b => opsFilled(lvl.getBlock(b[0], b[1], b[2]))) }

function deepMine(site, x, y, z) {
  site.b++
  site.p = (site.p || []).concat([[Number(x), Number(y), Number(z)]])
}

function deepBury(server, lvl, site) {
  if ((deepWait[site.n] || 0) > server.tickCount) return false
  if (deepNear(server, site, 64)) { deepWait[site.n] = server.tickCount + 1200; return false }
  if (!deepLoaded(server, lvl, site)) return true
  if (deepOwned(lvl, site) || deepStocked(lvl, site)) { deepForce(server, site, false); site.s = 'gone'; return true }
  deepRun(server, 'place template dune:deep_' + site.n + ' ' + site.x + ' ' + site.y + ' ' + site.z)
  site.s = 'clean'
  return true
}

// Replaced chests spill their content: it goes under the sand with the rest, along with the spawn markers left
function deepClean(server, lvl, site) {
  if (!deepLoaded(server, lvl, site)) return true
  let b = deepBox(site)
  let box = 'x=' + site.x + ',y=' + (site.y - 2) + ',z=' + site.z + ',dx=' + b.w + ',dy=' + (b.h + 4) + ',dz=' + b.l
  deepRun(server, 'kill @e[type=item,' + box + ']')
  deepRun(server, 'kill @e[type=marker,tag=dune_spawn,' + box + ']')
  deepForce(server, site, false)
  site.s = 'gone'
  return true
}

const DEEP_STEPS = { seek: deepSeek, new: deepPlace, shape: deepShape, bury: deepBury, clean: deepClean }

// One step of one site per second
function deepTick(server) {
  let list = deepSites(server)
  if (list.length == 0) return
  let lvl = stormLevel(server), busy = list.filter(s => DEEP_STEPS[s.s] != null)
  for (let i = 0; i < busy.length; i++) {
    if (!DEEP_STEPS[busy[i].s](server, lvl, busy[i])) continue
    deepList = list.filter(s => s.s !== 'gone')
    deepSave(server)
    break
  }
  let d = server.persistentData
  if (d.getBoolean('deep_tell') && !deepList.some(s => s.s === 'seek' || s.s === 'new' || s.s === 'shape')) {
    d.putBoolean('deep_tell', false)
    if (deepList.some(s => s.s === 'live')) stormPlayers(server).forEach(p => deepTell(server, p))
    else console.warn('[dune] deep desert: no place found for a wreck near the players')
  }
}

function deepTell(server, p) {
  let live = deepSites(server).filter(s => s.s === 'live')
  p.tell(TR(live.length > 0 ? 'storm.wrecks' : 'storm.none').color('gold'))
  live.forEach(s => {
    let b = deepBox(s)
    p.tell(TR('storm.wreck_at', TR('storm.k_' + DEEP_KINDS[s.k].name), String(Math.floor(s.x + b.w / 2)), String(Math.floor(s.z + b.l / 2))).color('yellow'))
  })
  let next = server.persistentData.getDouble('deep_next')
  if (next > 0) p.tell(TR('storm.next_days', String(Math.max(1, Math.ceil((next - stormNow(server)) / STORM_DAY)))).color('gray'))
}

// Someone settles in a wreck: past a few blocks the site is theirs and no storm takes it back
BlockEvents.placed(e => {
  if (deepList == null || deepList.length == 0 || e.player == null || String(e.level.dimension) !== 'dune:arrakis') return
  let x = e.block.x, y = e.block.y, z = e.block.z
  let site = deepList.find(s => {
    if (s.s !== 'live' && s.s !== 'bury') return false
    let b = deepBox(s)
    return x >= s.x && x < s.x + b.w && z >= s.z && z < s.z + b.l && y >= s.y && y < s.y + b.h
  })
  if (site == null) return
  deepMine(site, x, y, z)
  if (site.b >= DEEP_KEEP) {
    deepForce(e.server, site, false)
    deepList = deepList.filter(s => s !== site)
    e.player.tell(TR('storm.kept').color('green'))
  }
  deepSave(e.server)
})

ServerEvents.commandRegistry(event => {
  const { commands: Commands } = event
  event.register(Commands.literal('dune_wrecks').executes(ctx => {
    if (ctx.source.player == null) return 0
    deepTell(ctx.source.server, ctx.source.player)
    return 1
  }))
  let op = Commands.literal('dune_storm').requires(s => s.hasPermission(2))
  op.then(Commands.literal('start').executes(ctx => { stormWarn(ctx.source.server, false, 60); return 1 }))
  op.then(Commands.literal('great').executes(ctx => { stormWarn(ctx.source.server, true, 60); return 1 }))
  op.then(Commands.literal('end').executes(ctx => {
    let d = ctx.source.server.persistentData
    if (d.getInt('storm_left') <= 0) return 0
    d.putInt('storm_left', 10)
    return 1
  }))
  event.register(op)
})
