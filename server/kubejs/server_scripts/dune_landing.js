// Landing sites: each House starts at its own place on Arrakis, all within one basin (docs/GAMEPLAY_DESIGN.md, 5.2).
// A site is built at the first oath of its House. The Atreides site is the wreck itself (dune_welcome.js).
// Sites are for new oaths only: older players keep their respawn point.

// dx, dz: target from duneOrigin. half: half size of the template. sink: template layers below the ground surface.
// r: radius of the rock floor, wide enough for the building and the landing spot south of it.
// door: blocks from the middle of the building to its stairs, eastward.
const LAND_SITES = {
  corrino: { dx: 180, dz: -70, tpl: 'ship_corrino', size: [17, 21], sink: 0, r: 17 },
  bene_gesserit: { dx: 0, dz: -150, tpl: 'landing_bene_gesserit', size: [27, 35], sink: 2, r: 24 },
  smugglers: { dx: 150, dz: 150, tpl: 'ship_smugglers', size: [16, 22], sink: 0, r: 17 },
  harkonnen: { dx: -60, dz: 190, tpl: 'landing_harkonnen', size: [15, 15], sink: 1, r: 14 },
  fremen: { dx: -180, dz: -90, tpl: 'landing_fremen', size: [27, 27], sink: 1, r: 20, door: 4 }
}
const LAND_DIM = 'dune:arrakis'
const LAND_ROCK = 'dunemm:arrakis_sandstone'
const LAND_SEARCH = [32, 96] // blocks around the target where the flattest ground is looked for, nearest first
const LAND_TRIES = 24      // spots whose chunks are really looked at, for each distance
const LAND_SPREAD = 440    // two sites are never farther apart: friends must be able to meet
const LAND_RELIEF = 16     // steeper than this: the next spot is tried
const LAND_AUTO = 64       // an oath sworn this close to the wreck moves the player at once
const LAND_OFFER = 12000   // ticks during which "land with <name>" can be used after the oath
const LAND_CALM = 32       // no worm this close to a site
const LAND_PATROL = 64     // no natural patrol appears this close: as around the wreck
const LAND_KEEP = 48       // and one that walks in from farther away goes no further than this
const LandHeightmap = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
const LandTag = Java.loadClass('net.minecraft.nbt.CompoundTag')
const LandBlockPos = Java.loadClass('net.minecraft.core.BlockPos')
const landWork = {}   // House -> players (uuid) waiting for the site being built
const landOffer = {}  // uuid -> server tick when the offer ends
let landCache = null  // sites already built, read often by the worm and patrol rules

// ---------- stored sites ----------
function landAll(server) {
  if (landCache) return landCache
  const d = server.persistentData.getCompound('dune_sites')
  landCache = {}
  Object.keys(LAND_SITES).forEach(f => {
    if (!d.contains(f)) return
    const s = d.getCompound(f)
    landCache[f] = { cx: s.getInt('cx'), cz: s.getInt('cz'), x: s.getInt('x'), y: s.getInt('y'), z: s.getInt('z') }
  })
  return landCache
}
function landStore(server, f, site) {
  const d = server.persistentData.getCompound('dune_sites'), s = new LandTag()
  Object.keys(site).forEach(k => s.putInt(k, site[k]))
  d.put(f, s)
  server.persistentData.put('dune_sites', d)
  landCache = null
}
// The player's site, or null for the wreck
function landOf(p) {
  return landAll(p.server)[String(p.persistentData.getString('dune_site'))] || null
}
// True close to a built site of Arrakis. The wreck has its own, wider rule.
function landNear(server, x, z, range) {
  const all = landAll(server)
  return Object.keys(all).some(f => Math.abs(all[f].cx - x) < range && Math.abs(all[f].cz - z) < range)
}

// ---------- choice of the ground ----------
// Reads the terrain noise only: no chunk is generated. Flattest spots first.
function landCandidates(server, f, range) {
  const S = LAND_SITES[f], o = duneOrigin(server), lvl = server.getLevel(LAND_DIM)
  const source = lvl.getChunkSource(), gen = source.getGenerator(), rnd = source.randomState()
  const known = {}
  const height = (x, z) => {
    const k = x + ',' + z
    if (known[k] === undefined) known[k] = Number(gen.getBaseHeight(x, z, LandHeightmap.WORLD_SURFACE_WG, lvl, rnd))
    return known[k]
  }
  const list = []
  var i, j, a, b, h, lo, hi
  for (i = -range; i <= range; i += 8) {
    for (j = -range; j <= range; j += 8) {
      lo = 999; hi = -999
      for (a = -24; a <= 24; a += 8) {
        for (b = -24; b <= 24; b += 8) {
          if (a * a + b * b > (S.r + 4) * (S.r + 4)) continue
          h = height(o.x + S.dx + i + a, o.z + S.dz + j + b)
          if (h < lo) lo = h
          if (h > hi) hi = h
        }
      }
      if (hi - lo <= LAND_RELIEF) list.push({ x: o.x + S.dx + i, z: o.z + S.dz + j, score: hi - lo + Math.hypot(i, j) / 16 })
    }
  }
  return list.sort((m, n) => m.score - n.score)
}
// Spaceport, wreck and other sites: known without loading anything
function landClear(server, f, x, z) {
  const r = LAND_SITES[f].r + 6, port = dvStored(server, 'arrakis'), o = duneOrigin(server), all = landAll(server)
  if (port && Math.abs(port.x - x) < DV_HALF + r && Math.abs(port.z - z) < DV_HALF + r) return false
  if (Math.hypot(o.x - x, o.z - z) < 32 + r) return false
  if (getCamps(server).some(c => c.dim == LAND_DIM && Math.hypot(c.x - x, c.z - z) < 12 + r)) return false
  if (Math.hypot(o.x - x, o.z - z) > LAND_SPREAD) return false
  return !Object.keys(all).some(k => {
    const far = Math.hypot(all[k].cx - x, all[k].cz - z)
    return far < LAND_SITES[k].r + r || far > LAND_SPREAD
  })
}
function landChunks(f, x, z) {
  const r = LAND_SITES[f].r + 6, list = []
  var cx, cz
  for (cx = (x - r) >> 4; cx <= (x + r) >> 4; cx++) for (cz = (z - r) >> 4; cz <= (z + r) >> 4; cz++) list.push([cx, cz])
  return list
}
// A chunk is free without natural structure, container, colony, claim or long presence of players
// scenery (optional): blocks with a memory that the world itself puts down, no sign of a dweller
function landFree(lvl, cx, cz, scenery) {
  const c = lvl.getChunk(cx, cz), pos = new LandBlockPos(cx * 16 + 8, 64, cz * 16 + 8)
  let lived = 0
  c.getBlockEntitiesPos().forEach(at => { if (!scenery || scenery.indexOf(String(lvl.getBlock(at.getX(), at.getY(), at.getZ()).id)) < 0) lived++ })
  if (c.hasAnyStructureReferences() || lived > 0 || c.getInhabitedTime() > 72000) return false
  if (ImmColonies.getInstance().getColonyByPosFromWorld(lvl, pos) != null) return false
  const claims = ImmClaims.api()
  return !claims.isManagerLoaded() || claims.getManager().getChunk(new ImmChunkPos(lvl, pos)) == null
}

// ---------- building ----------
function landBuild(server, f, cx, cz) {
  const S = LAND_SITES[f], lvl = server.getLevel(LAND_DIM)
  const run = c => server.runCommandSilent(`execute in ${LAND_DIM} run ${c}`)
  // one fill per row of a disc: layers y1 to y2
  const disc = (r, y1, y2, block) => {
    for (let i = -r; i <= r; i++) {
      let w = Math.floor(Math.sqrt(r * r - i * i + r))
      run(`fill ${cx - w} ${y1} ${cz + i} ${cx + w} ${y2} ${cz + i} ${block}`)
    }
  }
  const heights = []
  var i, j, k
  for (i = -S.r - 4; i <= S.r + 4; i += 4) for (j = -S.r - 4; j <= S.r + 4; j += 4) heights.push(Number(lvl.getHeight(LandHeightmap.MOTION_BLOCKING, cx + i, cz + j)))
  heights.sort((a, b) => a - b)
  const y = heights[heights.length >> 1]        // first free layer above the rock floor
  const top = heights[heights.length - 1] + 1
  // cut the dune with a slope, from the top down so that no sand falls in
  for (k = Math.max(0, top - y); k >= 0; k--) disc(S.r + Math.min(k, 8), y + k, y + k, 'air')
  // the floor, and rock under it where the ground drops
  for (k = 8; k >= 2; k--) disc(S.r + Math.floor(k / 2), y - k, y - k, LAND_ROCK + ' replace #minecraft:air')
  disc(S.r, y - 3, y - 1, LAND_ROCK)
  // the landing spot is on the south side, facing the door
  const south = cz + S.r - 3, sx = cx + (S.door || 0)
  const z1 = Math.min(cz - (S.size[1] >> 1), south - 2 - S.size[1])
  run(`place template dune:${S.tpl} ${cx - (S.size[0] >> 1)} ${y - S.sink} ${z1}`)
  // the slope of the station and the sietch reaches the floor: only the landing spot itself is cleared
  run(`fill ${sx - 1} ${y} ${south} ${sx + 1} ${y + 2} ${south + 1} air`)
  const bx = sx + 4
  run(`setblock ${bx} ${y} ${south} brown_bed[facing=north,part=foot]`)
  run(`setblock ${bx} ${y} ${south - 1} brown_bed[facing=north,part=head]`)
  run(`setblock ${bx + 1} ${y} ${south - 1} lantern`)
  if (lvl.getBlock(sx, y - 1, south).id != LAND_ROCK) return false
  landStore(server, f, { cx: cx, cz: cz, x: sx, y: y, z: south })
  console.info(`[dune] ${f} landing site: ${cx} ${y} ${cz}`)
  return true
}

// Chunks are generated one by one, two ticks apart, so that an oath never freezes the server.
// bad: chunks already refused, so that the next spots avoid them without being looked at.
function landPrepare(server, f, pass, bad) {
  let list = []
  try {
    list = landCandidates(server, f, LAND_SEARCH[pass]).filter(c => landClear(server, f, c.x, c.z))
  } catch (err) { console.error('[dune] landing ground: ' + err) }
  landTry(server, f, list, pass, bad, 0)
}
function landTry(server, f, list, pass, bad, tries) {
  list = list.filter(c => !landChunks(f, c.x, c.z).some(k => bad[k.join(',')]))
  if (list.length === 0 || tries >= LAND_TRIES) {
    if (pass + 1 < LAND_SEARCH.length) { landPrepare(server, f, pass + 1, bad); return }
    console.warn(`[dune] no free ground for the ${f} landing site, the wreck is used`)
    landDone(server, f, false)
    return
  }
  const x = list[0].x, z = list[0].z, lvl = server.getLevel(LAND_DIM), chunks = landChunks(f, x, z)
  const force = (c, add) => server.runCommandSilent(`execute in ${LAND_DIM} run forceload ${add ? 'add' : 'remove'} ${c[0] * 16} ${c[1] * 16}`)
  const release = count => chunks.slice(0, count).forEach(c => force(c, false))
  const step = i => {
    try {
      if (i < chunks.length) {
        force(chunks[i], true)
        if (landFree(lvl, chunks[i][0], chunks[i][1])) { server.scheduleInTicks(2, () => step(i + 1)); return }
        release(i + 1)
        bad[chunks[i].join(',')] = true
        landTry(server, f, list, pass, bad, tries + 1)
        return
      }
      let ok = landBuild(server, f, x, z)
      server.scheduleInTicks(100, () => release(chunks.length))
      landDone(server, f, ok)
    } catch (err) {
      console.error(`[dune] ${f} landing site: ${err}`)
      release(chunks.length)
      landDone(server, f, false)
    }
  }
  step(0)
}
function landDone(server, f, ok) {
  const waiting = landWork[f] || []
  delete landWork[f]
  waiting.forEach(id => {
    const p = dvPlayer(server, id)
    if (p) landMove(p, ok ? f : 'atreides', ok ? 'landing.' + f : 'landing.failed')
  })
}

// ---------- players ----------
// Brings the player to a site and makes it their respawn point. key 'atreides' is the wreck.
function landMove(p, key, message) {
  const server = p.server, n = p.username
  const home = homePlanet(p) !== '' // the prologue ends here, whatever the way (dune_homeworld.js)
  const aboard = hlWaiting(p)       // straight from the hold where the House was chosen (dune_heighliner.js)
  OathScreens.done(p)
  p.persistentData.remove('dune_site_wait')
  p.persistentData.remove('dune_hold_oath')
  p.persistentData.remove('dune_prologue')
  p.persistentData.remove('dune_prologue_there')
  p.persistentData.putString('dune_site', key)
  if (p.isPassenger()) server.runCommandSilent(`ride ${n} dismount`)
  if (key === 'atreides') toWreck(server, p)
  else landAt(server, p, landAll(server)[key])
  if (home) {
    homeTask(p, 'ship')
    oathGrace(p) // the grace of the oath was spent on the home world
  } else if (aboard) oathGrace(p) // or in the hold, while the site was built
  else graceful(server, p)
  if (p.persistentData.getBoolean('dune_landfall')) landfall(server, p, 80) // dune_welcome.js
  p.tell(TR(message).color('gold'))
}
// Builds the site of a House before anybody needs it
function landReady(server, f) {
  if (!LAND_SITES[f] || landAll(server)[f] || landWork[f]) return
  landWork[f] = []
  landPrepare(server, f, 0, {})
}
function landAt(server, p, s) {
  server.runCommandSilent(`execute in ${LAND_DIM} run tp ${p.username} ${s.x + 0.5} ${s.y} ${s.z + 0.5} 180 0`)
  server.runCommandSilent(`execute in ${LAND_DIM} run spawnpoint ${p.username} ${s.x} ${s.y} ${s.z}`)
}
function landGo(server, p) {
  const f = getFaction(p)
  if (!LAND_SITES[f]) { landMove(p, 'atreides', 'landing.atreides'); return }
  if (landAll(server)[f]) { landMove(p, f, 'landing.' + f); return }
  p.persistentData.putBoolean('dune_site_wait', true) // resumed at login after a logout or a restart
  OathScreens.leaving(p, f)
  p.tell(TR('landing.wait').color('gray'))
  if (landWork[f]) { if (landWork[f].indexOf(dvId(p)) < 0) landWork[f].push(dvId(p)); return }
  landWork[f] = [dvId(p)]
  landPrepare(server, f, 0, {})
}
// Online teammates who already live at another site than the House of this player
function landFriends(p) {
  const api = FactionTeams.api(), list = []
  if (!api.isManagerLoaded()) return list
  const team = api.getManager().getTeamForPlayerID(p.uuid)
  if (!team.isPresent()) return list
  team.get().getOnlineMembers().forEach(q => {
    const site = String(q.persistentData.getString('dune_site'))
    if (String(q.uuid) != String(p.uuid) && site != '' && site != getFaction(p)) list.push(q)
  })
  return list
}
// Called by the oath, which may run inside a command: everything is done one tick later.
function landOath(p) {
  const server = p.server, id = dvId(p)
  server.scheduleInTicks(1, () => {
    const q = dvPlayer(server, id)
    if (!q) return
    landOffer[id] = server.getTickCount() + LAND_OFFER
    const o = duneOrigin(server)
    if (hlWaiting(q)) { // the usual case: the ship leaves from the hold, and the player with it
      if (DV_HOMEWORLD[getFaction(q)]) { homeStart(server, q, DV_HOMEWORLD[getFaction(q)]); return }
      landGo(server, q)
    // A player who already lives elsewhere is asked first
    } else if (String(q.level.dimension) === LAND_DIM && Math.hypot(q.x - o.x, q.z - o.z) < LAND_AUTO) {
      if (DV_HOMEWORLD[getFaction(q)]) { homeStart(server, q, DV_HOMEWORLD[getFaction(q)]); return }
      if (getFaction(q) === 'atreides') q.persistentData.putString('dune_site', 'atreides')
      else landGo(server, q)
    } else {
      OathScreens.done(q)
      dvOfferHome(server, q)
      q.tell(TR('landing.offer').color('gold'))
      dvTellraw(server, q, [dvButton('landing.go', 'aqua', '/dune_landing go')])
    }
    landTellFriends(server, q)
  })
}
function landTellFriends(server, q) {
  landFriends(q).forEach(m => {
    q.tell(TR('landing.friend', m.username, TR('house.' + getFaction(m))).color('gold'))
    dvTellraw(server, q, [dvButton('landing.join', 'aqua', '/dune_landing join ' + m.username, m.username)])
  })
}
function landRefused(server, p) {
  if (homePlanet(p) !== '') return 'home.no_free' // the passage of a prologue is bought (dune_homeworld.js)
  if (!p.isAlive() || !(landOffer[dvId(p)] > server.getTickCount())) return 'landing.expired'
  if (dvInCombat(server, p)) return 'voyage.combat'
  return p.persistentData.getBoolean('dune_site_wait') ? 'landing.wait' : null
}

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    const server = p.server, id = dvId(p), arg = fn.length > 2 ? String(A.WORD.getResult(c, 'name')) : ''
    server.scheduleInTicks(1, () => {
      const q = dvPlayer(server, id)
      if (!q) return
      const no = landRefused(server, q)
      if (no) q.tell(TR(no).color('red'))
      else fn(server, q, arg)
    })
    return 1
  }
  e.register(C.literal('dune_landing')
    .then(C.literal('go').executes(later((server, p) => landGo(server, p))))
    .then(C.literal('join').then(C.argument('name', A.WORD.create(e)).executes(later((server, p, name) => {
      const m = landFriends(p).filter(q => q.username == name)[0]
      if (!m) { p.tell(TR('landing.expired').color('red')); return }
      landMove(p, String(m.persistentData.getString('dune_site')), 'landing.joined')
    })))))
})

PlayerEvents.loggedIn(e => {
  // gone in the very moment of the oath: sworn, still in the hold, and no ship under way
  if (hlWaiting(e.player) && getFaction(e.player) !== '' && homePlanet(e.player) === '' && !e.player.persistentData.getBoolean('dune_site_wait')) {
    landOath(e.player)
    return
  }
  if (!e.player.persistentData.getBoolean('dune_site_wait')) return
  const server = e.server, id = dvId(e.player)
  server.scheduleInTicks(40, () => { const p = dvPlayer(server, id); if (p) landGo(server, p) })
})

// ---------- death and return ----------
const LAND_WORM_REST = 1200     // no worm for 60 s after a death in the first hour
const LAND_FIRST_HOUR = 72000
const landDied = {}             // uuid -> dimension of the last death
const landSpared = {}           // uuid -> server tick until which no worm is called
const LandResource = Java.loadClass('net.minecraft.resources.ResourceLocation')
const LandKey = Java.loadClass('net.minecraft.resources.ResourceKey')
const LandRegistries = Java.loadClass('net.minecraft.core.registries.Registries')

function wormSpares(p) { return landSpared[String(p.uuid)] > p.server.getTickCount() || typeof m10Spares == 'function' && m10Spares(p) }

EntityEvents.death(e => {
  if (e.entity.isPlayer()) landDied[String(e.entity.uuid)] = String(e.entity.level.dimension)
})

// The stilltent is a respawn point for one death. The bed or site used before comes back afterwards.
function tentSpawn(p) {
  const d = p.persistentData, at = p.blockPosition(), old = p.getRespawnPosition()
  const here = `${p.level.dimension} ${at.getX()} ${at.getY()} ${at.getZ()}`
  const now = old ? `${p.getRespawnDimension().location()} ${old.getX()} ${old.getY()} ${old.getZ()}` : ''
  // sealed again: the point from before the first tent is kept
  if (now === '' || now !== String(d.getString('dune_tent'))) d.putString('dune_tent_before', now === '' ? '' : `${now} ${p.isRespawnForced() ? 1 : 0}`)
  if (now === here) return
  d.putString('dune_tent', here)
  tentSet(p, here, true)
  p.tell(TR('surv.stilltent_spawn').color('aqua'))
}
function tentSet(p, text, forced) {
  const t = text.split(' ')
  p.setRespawnPosition(LandKey.create(LandRegistries.DIMENSION, LandResource.parse(t[0])), new LandBlockPos(Number(t[1]), Number(t[2]), Number(t[3])), 0, forced, false)
}
// True when the player has just come back at their tent
function tentUsed(p) {
  const d = p.persistentData, tent = String(d.getString('dune_tent')), before = String(d.getString('dune_tent_before'))
  if (tent === '') return false
  d.remove('dune_tent')
  d.remove('dune_tent_before')
  const at = p.getRespawnPosition()
  if (!at || `${p.getRespawnDimension().location()} ${at.getX()} ${at.getY()} ${at.getZ()}` !== tent) return false // a bed was used since
  if (before === '') p.server.runCommandSilent(`execute in ${LAND_DIM} run spawnpoint ${p.username} ${landHome(p).join(' ')}`)
  else tentSet(p, before, before.split(' ')[4] === '1')
  p.tell(TR('surv.stilltent_used').color('yellow'))
  return true
}
function landHome(p) {
  const s = landOf(p), o = duneOrigin(p.server)
  return s ? [s.x, s.y, s.z] : [o.x + 4, p.server.persistentData.getInt('dune_crash_y') + 1, o.z + 9]
}

PlayerEvents.respawned(e => {
  const p = e.player, server = e.server, id = String(p.uuid), died = landDied[id]
  delete landDied[id]
  if (died === undefined) return // back from the End, not a death
  if (p.stats.playTime < LAND_FIRST_HOUR) landSpared[id] = server.getTickCount() + LAND_WORM_REST
  if (tentUsed(p)) return
  // Without a bed, a death on another world brings back to the spaceport of that world, near the lost belongings
  const key = dvKeyOfDim(died)
  if (key && key !== 'arrakis' && (!p.getRespawnPosition() || p.isRespawnForced())) {
    server.scheduleInTicks(1, () => {
      const q = dvPlayer(server, id)
      if (q && dvSend(server, q, key)) graceful(server, q)
    })
  }
})
