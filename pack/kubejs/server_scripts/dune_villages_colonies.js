// The villages generated with the world (tools/gen_colony_villages.py) wake up as real colonies of MineColonies.
// The huts are already there: when a player comes near for the first time the colony is founded around them, one small
// step at a time, and belongs to its House. No block is placed, no operator is needed. The village then enters the
// register like the others: its chief, the standing, the challenge (dune_villages.js, docs/LIVING_VILLAGES.md).
// Cost: a colony sleeps when nobody is in it; here one look every ten seconds, only at villages with a player near.
const VCO_KEY = 'dune_colony_villages'
const VCO = {
  scan: 100, reach: 4, every: 200, near: 110, back: 32,   // ticks, chunks, ticks, blocks, blocks
  step: 3, tries: 2, most: 200,                           // ticks between two steps of a founding; failures allowed; villages kept
  people: [0, 5, 8, 14, 40], folk: [0, 2, 3, 4, 4], awake: 100,  // by size: citizens, other people; citizens grown over all the villages awake
  capital: 4, wide: 160, many: 4,                         // the size of a capital; from how far it is looked after, in blocks; citizens it takes in at each look
  memo: 6000                                              // chunks known to hold no village
}
// the peoples and their worlds, two of them on Arrakis; the first word of the key of the place is the name of its structure
const VCO_PEOPLES = {
  fremen: { house: 'fremen', dim: 'dune:arrakis', pack: 'Fremen - Sietch', dress: 'fremen', owner: 'a7e1de50-0000-4000-8000-00000f4e3e40', name: 'Fremen', preset: 'fremen_naib', folk: ['fremen', 'fremen/citizen'] },
  atreides: { house: 'atreides', dim: 'dune:caladan', pack: 'House Atreides - Caladan', dress: 'atreides', owner: 'a7e1de50-0000-4000-8000-00000f4e3e41', name: 'House Atreides', preset: 'caladan_steward', folk: ['atreides', 'atreides/citizen'] },
  harkonnen: { house: 'harkonnen', dim: 'dune:giedi_prime', pack: 'House Harkonnen - Giedi Prime', dress: 'harkonnen', owner: 'a7e1de50-0000-4000-8000-00000f4e3e42', name: 'House Harkonnen', preset: 'giedi_overseer', folk: ['harkonnen', 'harkonnen/citizen'] },
  corrino: { house: 'corrino', dim: 'dune:kaitain', pack: 'House Corrino - Kaitain', dress: 'corrino', owner: 'a7e1de50-0000-4000-8000-00000f4e3e43', name: 'House Corrino', preset: 'corrino_bailiff', folk: ['corrino', 'corrino/citizen'] },
  salusa: { house: 'salusa', dim: 'dune:salusa_secundus', pack: 'House Corrino - Kaitain', dress: 'corrino', owner: 'a7e1de50-0000-4000-8000-00000f4e3e44', name: 'Salusa Secundus', preset: 'salusa_warden', folk: ['salusa', 'corrino/citizen'] },
  bene_gesserit: { house: 'bene_gesserit', dim: 'dune:wallach_ix', pack: 'Bene Gesserit - Wallach IX', dress: 'bene_gesserit', owner: 'a7e1de50-0000-4000-8000-00000f4e3e45', name: 'Bene Gesserit', preset: 'wallach_proctor', folk: ['bene_gesserit', 'benegesserit/citizen'] },
  smugglers: { house: 'smugglers', dim: 'dune:arrakis', pack: 'Smugglers - Canyon Town', dress: 'smugglers', owner: 'a7e1de50-0000-4000-8000-00000f4e3e46', name: 'Smugglers', preset: 'smuggler_captain', folk: ['smugglers', 'contrebande/citizen'] }
}
const VCO_KINDS = {}   // name of a structure -> { people, size }
Object.keys(VCO_PEOPLES).forEach(h => [1, 2, 3].forEach(i => { VCO_KINDS['colony_' + h + '_' + i] = { h: h, size: i } }))
// The capitals (tools/gen_caladan_capital.py): the seat of a House. A colony as the others, but no village of the register: no chief to challenge,
// nobody takes it. start: the piece laid in the middle of the town, the first one being its ground. huts: how many it has, for it is too wide to be
// loaded whole around one player. name: in Dune (the book)
VCO_KINDS.caladan_keep = { h: 'atreides', size: VCO.capital, start: 1, huts: 38, name: 'Castle Caladan' }
const vcoKind = k => VCO_KINDS[String(k).split(':')[0]] || null

// ---------- rules, without the game (tools/test_colony_villages.js) ----------
function vcoRead(raw) {
  let st = null
  try { st = JSON.parse(String(raw || '')) } catch (err) { st = null }
  return st && typeof st == 'object' && !Array.isArray(st) ? st : {}
}
// its number among the villages of its people, and so its name, kept for good: the register may forget a village, not its colony
function vcoNumber(all, k, n) {
  const h = vcoKind(k).h, used = {}
  if (all[k] && all[k].n !== undefined) return all[k].n
  Object.keys(all).forEach(o => { if (o != k && vcoKind(o) && vcoKind(o).h == h) used[all[o].n] = true })
  while (used[n]) n++
  return n
}
// one more citizen? A new village fills up; later the dead are replaced one a day
const vcoGrows = (e, size, n, room, fresh, awake) => n < Math.min(VCO.people[size], room) && awake < VCO.awake && (!e.full || fresh)
// room for one more village: never one with a colony, only the oldest which stayed plain
function vcoRoom(all) {
  if (Object.keys(all).length < VCO.most) return true
  const old = Object.keys(all).find(k => !all[k].id)
  if (!old) return false
  delete all[old]
  return true
}

// ---------- the store ----------
let vcoAll = null
const vcoLoad = s => vcoAll || (vcoAll = vcoRead(longLoad(s.persistentData, VCO_KEY)))
const vcoSave = s => longSave(s.persistentData, VCO_KEY, JSON.stringify(vcoAll))
const vcoLevel = (s, k) => s.getLevel(VCO_PEOPLES[vcoKind(k).h].dim)
// the number of a deleted colony goes to the next one: it must still belong to this people
function vcoCol(s, k, e) {
  if (!e.id) return null
  const col = townMgr().getColonyByWorld(e.id, vcoLevel(s, k))
  return col != null && String(col.getPermissions().getOwner()) == VCO_PEOPLES[vcoKind(k).h].owner ? col : null
}
// the village of the register for this place, with the number of its colony. null: the register is full
function vcoVillage(s, k, e) {
  const st = vilLoad(s), had = vilGet(st, k), v = vilAdd(st, k, VCO_PEOPLES[vcoKind(k).h].dim, e.x, e.y, e.z)
  if (!v) return null
  if (had) return v
  e.n = v.n = vcoNumber(vcoLoad(s), k, v.n)
  vilSave(s, st)
  return v
}
// a village with a colony: its chief is an officer there (the card, dune_villages.js)
const vcoIs = (s, v) => !!(vcoLoad(s)[v.k] && vcoLoad(s)[v.k].id)
// who leads the village is an officer of its colony, as in the towns (dune_villages_town.js). Called at each save of the register
function vcoRanks(s, st) {
  const all = vcoLoad(s)
  let changed = false
  Object.keys(all).forEach(k => {
    const e = all[k]
    if (!e.id) return
    const v = vilGet(st, k), id = townChief(vilOn(s), v)
    if ((e.officer || '') == id) return
    const col = vcoCol(s, k, e)
    if (!col) return
    townOfficer(col, vcoLevel(s, k), e.officer || '', id, v)
    e.officer = id
    changed = true
  })
  if (changed) vcoSave(s)
}

// ---------- finding a village ----------
const vcoEmpty = {}
let vcoEmpties = 0
const vcoQueue = []   // villages to found, then the steps of the one at work
let vcoSteps = null, vcoNow = '', vcoSlow = 0
const vcoName = (level, structure) => String(level.registryAccess().registryOrThrow(ArkRegistries.STRUCTURE).getKey(structure)).replace('dune:', '')   // dune_arrakeen.js
const vcoChunk = (level, x, z) => level.getChunkSource().getChunkNow(x, z)   // null when it is not loaded
function vcoFind(s, p) {
  const level = p.level, dim = String(level.dimension), cx = Math.floor(p.x) >> 4, cz = Math.floor(p.z) >> 4
  for (let dx = -VCO.reach; dx <= VCO.reach; dx += 4) for (let dz = -VCO.reach; dz <= VCO.reach; dz += 4) {
    // a fixed grid, so that a chunk is read once: a village is always wider than four chunks
    let x = ((cx + dx) >> 2) << 2, z = ((cz + dz) >> 2) << 2, id = dim + x + ',' + z
    if (vcoEmpty[id]) continue
    let chunk = vcoChunk(level, x, z)
    if (chunk == null) continue
    let kind = '', refs = chunk.getAllReferences()
    if (!refs.isEmpty()) refs.forEach((structure, where) => { if (!kind && !where.isEmpty() && VCO_KINDS[vcoName(level, structure)]) kind = vcoName(level, structure) })
    if (!kind) {
      if (++vcoEmpties > VCO.memo) { Object.keys(vcoEmpty).forEach(o => { delete vcoEmpty[o] }); vcoEmpties = 0 }
      vcoEmpty[id] = true
      continue
    }
    let start = level.structureManager()['startsForStructure(net.minecraft.world.level.ChunkPos,java.util.function.Predicate)'](chunk.getPos(), o => vcoName(level, o) == kind)
    if (start.isEmpty()) continue
    let at = start.get(0).getChunkPos(), k = kind + ':' + Number(at.x) + ',' + Number(at.z)
    if (vcoLoad(s)[k] || vcoNow == k || vcoQueue.some(q => q.k == k)) continue
    // in a world begun before the capital, the castle is one piece and no town: nothing to found there
    if (Number(start.get(0).getPieces().size()) <= (VCO_KINDS[kind].start || 0)) { vcoEmpty[id] = true; continue }
    let box = start.get(0).getBoundingBox(), mid = start.get(0).getPieces().get(VCO_KINDS[kind].start || 0).getBoundingBox()
    vcoQueue.push({ k: k, level: level, box: [box.minX(), box.minZ(), box.maxX(), box.maxZ()].map(Number),
      x: (Number(mid.minX()) + Number(mid.maxX())) >> 1, y: Number(mid.minY()), z: (Number(mid.minZ()) + Number(mid.maxZ())) >> 1 })
  }
}
// MineColonies reads each chunk it claims, and waits for it if it is not there: a second or more without a tick. Nothing is
// founded before the land around is loaded: 4 chunks around the hall (initialColonySize), 3 around a watchtower, 2 around the others
function vcoLand(level, x, z, r) {
  for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (vcoChunk(level, (x >> 4) + i, (z >> 4) + j) == null) return false
  return true
}
const vcoReach = tile => (vcoHall(tile) ? 4 : String(tile.getBlockState().getBlock().getDescriptionId()).indexOf('guardtower') >= 0 ? 3 : 2)
// The huts and the furniture in the box: { huts: [tile], things: [[state, pos]], whole }. whole: everything was there to read
function vcoSurvey(level, box) {
  const Hut = Java.loadClass('com.minecolonies.core.tileentities.TileEntityColonyBuilding'), out = { huts: [], things: [], whole: true }
  for (let x = box[0] >> 4; x <= box[2] >> 4; x++) for (let z = box[1] >> 4; z <= box[3] >> 4; z++) {
    let chunk = vcoChunk(level, x, z)
    if (chunk == null) { out.whole = false; continue }
    chunk.getBlockEntities().forEach((pos, tile) => {
      if (tile instanceof Hut) {
        if (vcoLand(level, Number(pos.getX()), Number(pos.getZ()), vcoReach(tile))) out.huts.push(tile)
        else out.whole = false
      }
      else out.things.push([tile.getBlockState(), pos])
    })
  }
  return out
}

// every hut of a capital is known to its colony
const vcoFull = (k, col) => vcoKind(k).huts > 0 && Number(col.getServerBuildingManager().getBuildings().size()) >= vcoKind(k).huts

// ---------- the founding, step by step ----------
const vcoHall = tile => String(tile.getBlockState().getBlock().getDescriptionId()).indexOf('townhall') >= 0
function vcoSaveData(level) { return Java.loadClass('com.minecolonies.api.colony.savedata.IServerColonySaveData').getOrComputeSaveData(level) }
function vcoPlan(s, q) {
  const law = VCO_PEOPLES[vcoKind(q.k).h], level = q.level, seen = vcoSurvey(level, q.box), hall = seen.huts.find(vcoHall)
  if (!hall) return null   // the land around it is not loaded yet: at a later look
  const all = vcoLoad(s)
  if (!vcoRoom(all)) return []
  const e = { x: q.x, y: q.y, z: q.z, box: q.box }
  let top = Number(level.getHeight('motion_blocking_no_leaves', q.x, q.z))
  if (Math.abs(top - q.y) < 12) e.y = top
  // too close to the colony of a player, or the land is taken: the village stays as it was built, with its chief
  if (!townMgr().isFarEnoughFromColonies(level, hall.getPosition()) || Number(hall.getColonyId()) > 0) {
    all[q.k] = e
    vcoSave(s)
    return []
  }
  let col = null
  const steps = [
    () => {
      e.tries = 1
      all[q.k] = e
      const own = vcoKind(q.k).name, v = own ? null : vcoVillage(s, q.k, e)
      if (!own && !v) throw 'the register is full'
      col = vcoSaveData(level).createColony(level, own || vilSietch(v), hall.getPosition())
      if (col == null) throw 'refused by MineColonies'
      e.id = Number(col.getID())   // written at once: a stop of the server must not leave a colony nobody knows
      col.getRaiderManager().setCanHaveRaiderEvents(false)
      const perm = col.getPermissions()
      perm.addPlayer(Java.loadClass('java.util.UUID').fromString(law.owner), law.name, perm.getRankOwner())
      townGuard(perm)
      vcoSave(s)
    },
    () => {
      col.setStructurePack(law.pack)
      col.setCanBeAutoDeleted(false)   // it has no player as a member: MineColonies must not clear it away
      Java.loadClass('com.minecolonies.core.util.ChunkDataHelper').claimColonyChunks(level, true, col, col.getCenter())
    }
  ]
  seen.huts.sort((a, b) => (vcoHall(b) ? 1 : 0) - (vcoHall(a) ? 1 : 0)).forEach(tile => vcoHutSteps(steps, () => col, level, tile, seen.things))
  steps.push(() => duneHabiller(col, law.dress))   // dune_colonies.js: the clothes and the names of the people
  steps.push(() => {
    if (seen.whole || vcoFull(q.k, col)) e.whole = 1
    delete e.tries
    vcoSave(s)
    vcoFolk(s, q.k, e)
  })
  steps.fail = () => {
    if (e.id) s.runCommandSilent(`execute in ${law.dim} run minecolonies colony delete ${e.id} false true`)
    delete e.id
    vcoSave(s)
  }
  return steps
}
function vcoHutSteps(steps, colony, level, tile, things) {
  let b = null
  steps.push(() => {
    if (tile.isRemoved()) return
    b = colony().getServerBuildingManager().addNewBuilding(tile, level)
  })
  steps.push(() => {
    if (!b) return
    // without its plan: MineColonies would weigh every block of it, for a prestige nobody reads
    const lv = Number((/([1-5])\.blueprint$/.exec(String(tile.getBlueprintPath())) || [0, 1])[1])
    b.setBuildingLevel(lv)
    b.onUpgradeComplete(null, lv)
    // the beds, racks and ovens which a builder would have shown to the hut while placing them
    const c = b.getCorners(), A = c.getA(), B = c.getB()
    const x0 = Math.min(A.getX(), B.getX()), x1 = Math.max(A.getX(), B.getX()), y0 = Math.min(A.getY(), B.getY()), y1 = Math.max(A.getY(), B.getY()), z0 = Math.min(A.getZ(), B.getZ()), z1 = Math.max(A.getZ(), B.getZ())
    things.forEach(t => {
      let x = t[1].getX(), y = t[1].getY(), z = t[1].getZ()
      if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1) b.registerBlockPosition(t[0], t[1], level)
    })
  })
}
// the other people of the village: they trade, spread the word, and are not citizens
function vcoFolk(s, k, e) {
  const law = VCO_PEOPLES[vcoKind(k).h], level = vcoLevel(s, k)
  for (let i = 0; i < VCO.folk[vcoKind(k).size]; i++) {
    let at = duelSpot(level, e.x + (i % 2 ? 4 : -4), e.y, e.z + (i > 1 ? 4 : -4), 3, 0)   // dune_duel.js
    if (at) s.runCommandSilent(`execute in ${law.dim} run summon minecraft:villager ${at.x} ${at.y} ${at.z} {CustomName:'{"translate":"dune.vil.folk.${law.folk[0]}","insertion":"dune:${law.folk[1]}"}',Tags:["dune_seat_folk"],PersistenceRequired:1b,VillagerData:{profession:"minecraft:none",type:"minecraft:desert",level:1}}`)
  }
}
function vcoWork(s) {
  if (!vcoSteps) {
    let q = vcoQueue.shift()
    if (!q) return
    vcoNow = q.k
    vcoSlow = 0
    vcoSteps = vcoPlan(s, q)
    if (!vcoSteps) vcoNow = ''
    return
  }
  const step = vcoSteps.shift()
  if (!step) {
    if (vcoLoad(s)[vcoNow] && vcoLoad(s)[vcoNow].id) console.info('[dune] ' + vcoNow + ' is a colony, longest step ' + vcoSlow + ' ms')
    vcoSteps = null
    vcoNow = ''
    return
  }
  let from = Date.now()
  step()
  vcoSlow = Math.max(vcoSlow, Date.now() - from)
}

// ---------- the life of a village ----------
let vcoAwake = 0   // citizens of the villages seen at the last look
function vcoLook(s, k, e, near) {
  const law = VCO_PEOPLES[vcoKind(k).h], size = vcoKind(k).size, level = vcoLevel(s, k), day = vilDay(s), v = vcoKind(k).name ? null : vcoVillage(s, k, e)
  if (v) vcoChief(s, k, v, law, level, near)
  if (!e.id) return 0
  const col = vcoCol(s, k, e)
  if (!col) {   // deleted by an operator: the houses stay
    delete e.id
    vcoSave(s)
    return 0
  }
  // who already stood there at the founding is not seen by the colony
  const seen = col.getPackageManager().getCloseSubscribers()
  near.forEach(p => {
    let here = townMgr().getColonyByPosFromWorld(level, p.blockPosition())
    if (here && Number(here.getID()) == e.id && !seen.contains(p)) col.getPackageManager().addCloseSubscriber(p)
  })
  if (!e.whole && !vcoNow) {   // houses which were not loaded at the founding
    let more = vcoSurvey(level, e.box), steps = []
    more.huts.forEach(tile => { if (Number(tile.getColonyId()) != e.id || col.getServerBuildingManager().getBuilding(tile.getPosition()) == null) vcoHutSteps(steps, () => col, level, tile, more.things) })
    steps.push(() => { if (more.whole || vcoFull(k, col)) { e.whole = 1; vcoSave(s) } })
    vcoNow = k
    vcoSteps = steps
  }
  if (String(col.getState()) != 'ACTIVE' || col.getServerBuildingManager().getTownHall() == null) return 0
  if (size == VCO.capital) vcoLearn(col, e)
  const men = col.getCitizenManager(), n = Number(men.getCitizens().size()), room = Number(men.getMaxCitizens()), was = JSON.stringify(e), fresh = e.day != day
  if (vcoGrows(e, size, n, room, fresh, vcoAwake)) {
    for (let i = Math.min(size == VCO.capital ? VCO.many : 1, VCO.people[size] - n, room - n); i > 0; i--) men.spawnOrCreateCivilian(null, level, Java.loadClass('java.util.Collections').singletonList(col.getServerBuildingManager().getTownHall().getID()), true)
  } else if (n >= Math.min(VCO.people[size], room)) e.full = 1
  if (fresh) { townStock(col); e.day = day }
  if (JSON.stringify(e) != was) vcoSave(s)
  return n
}
// A colony holds 25 citizens at most until it has done its research: the one of a capital is done from the start.
const VCO_LEARNED = ['minecolonies:civilian/keen', 'minecolonies:civilian/outpost']   // the second one brings the limit to 50
function vcoLearn(col, e) {
  const known = col.getResearchManager(), tree = known.getResearchTree(), all = Java.loadClass('com.minecolonies.api.MinecoloniesAPIProxy').getInstance().getGlobalResearchTree()
  VCO_LEARNED.forEach(name => {
    let id = ArkRL.parse(name), law = all.getResearch(id)
    if (law == null || tree.hasCompletedResearch(id) == true) return
    let done = new (Java.loadClass('com.minecolonies.core.research.LocalResearch'))(id, law.getBranch(), law.getDepth())
    done.setState(Java.loadClass('com.minecolonies.api.research.util.ResearchState').FINISHED)
    tree.addResearch(law.getBranch(), done)
    law.getEffects().forEach(gift => known.getResearchEffects().applyEffect(gift))
    delete e.full
  })
}
// the chief is put back after two looks without them; only with a player close: their chunk is then loaded
function vcoChief(s, k, v, law, level, near) {
  if (!near.some(p => Math.hypot(p.x - v.x, p.z - v.z) < VCO.back)) return
  const tag = VIL_HOUSES[law.house].npc
  const there = []
  level.getEntitiesWithin(AABB.of(v.x - 24, v.y - 12, v.z - 24, v.x + 24, v.y + 12, v.z + 24)).forEach(en => { if (en.tags.contains(tag) == true) there.push(en) })
  if (there.length) { delete vilMissed[k]; if (!vilFighting(k)) vilTwins(there, v, k); return }
  vilMissed[k] = (vilMissed[k] || 0) + 1
  if (vilMissed[k] < 2 || vilFighting(k)) return
  delete vilMissed[k]
  const at = duelSpot(level, v.x, v.y, v.z, 3, 0)
  if (at) s.runCommandSilent(`execute in ${law.dim} run easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/${law.preset}.npc.snbt ${at.x} ${at.y} ${at.z}`)
}

ServerEvents.tick(e => {
  const s = e.server, t = s.getTickCount()
  if (t % VCO.step == 0 && (vcoSteps || vcoQueue.length)) {
    try { vcoWork(s) } catch (err) {
      console.error('[dune] the village ' + vcoNow + ' was not founded: ' + err)
      let fail = vcoSteps && vcoSteps.fail
      vcoSteps = null
      vcoNow = ''
      if (fail) fail()
    }
  }
  if (t % VCO.scan == 41 && vilOn(s)) joueurs(s).forEach(p => {
    const dim = String(p.level.dimension)
    if (!Object.keys(VCO_PEOPLES).some(h => VCO_PEOPLES[h].dim == dim)) return
    try { vcoFind(s, p) } catch (err) { console.error('[dune] no village could be looked for: ' + err) }
  })
  if (t % VCO.every != 161 || !vilOn(s)) return
  const all = vcoLoad(s), men = joueurs(s)
  let awake = 0
  Object.keys(all).forEach(k => {
    if (!vcoKind(k) || k == vcoNow) return
    const dim = VCO_PEOPLES[vcoKind(k).h].dim, near = men.filter(p => String(p.level.dimension) == dim && Math.hypot(p.x - all[k].x, p.z - all[k].z) < (vcoKind(k).name ? VCO.wide : VCO.near))
    if (!near.length) return
    try { awake += vcoLook(s, k, all[k], near) } catch (err) { console.error('[dune] the village ' + k + ' was not looked after: ' + err) }
  })
  vcoAwake = awake
})
