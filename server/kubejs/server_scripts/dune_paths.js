// The path of each House in the game: reads the colonies of the team, its force and its machines, and completes the
// quests p1_town to p3_make of the chapters cf_<house> (task ids in dune_story.js). Then the ending of the House.
// Rules: dune_paths_engine.js. docs/HOUSE_PATHS.md.
// Nothing is read when nobody sworn is online; machines are only looked for around a player who stands in the colony.
const PathColonies = Java.loadClass('com.minecolonies.api.colony.IColonyManager')
const PathTeams = Java.loadClass('dev.ftb.mods.ftbteams.api.FTBTeamsAPI')
const PATH_KEY = 'dune_paths'
const PATH_REACH = 2         // chunks around the player: 5 x 5
const PATH_LOOK = 160        // ticks between two looks for the same player
const PATH_GUIDES = {        // who tells a player of the House what is missing
  fremen: 'fremen_naib', atreides: 'atreides_officer', harkonnen: 'harkonnen_officer', corrino: 'sardaukar_bashar',
  smugglers: 'smuggler_boss', bene_gesserit: 'reverend_mother'
}
const pathMem = { looks: {}, seen: {}, next: {}, said: {}, turn: 0, err: '' }
function pathOops(where, err) {
  if (String(err) != pathMem.err) console.error('[dune] paths, ' + where + ': ' + err)
  pathMem.err = String(err)
}

// ---------- the team and its colonies ----------
function pathTeam(p) {
  const ids = [String(p.uuid)]
  if (!PathTeams.api().isManagerLoaded()) return ids
  const team = PathTeams.api().getManager().getTeamForPlayerID(p.uuid)
  if (team.isPresent()) team.get().getMembers().forEach(id => { if (ids.indexOf(String(id)) < 0) ids.push(String(id)) })
  return ids
}
const pathOurs = (c, p, ids) => ids.indexOf(String(c.getPermissions().getOwner())) >= 0 || c.getPermissions().getRank(p.uuid).isColonyManager()
function pathFacts(c) {
  const out = { hall: 0, folk: Number(c.getCitizenManager().getCurrentCitizenCount()), huts: {}, jobs: {}, guards: 0, happy: Number(c.getOverallHappiness()) }
  c.getServerBuildingManager().getBuildings().values().forEach(b => {
    const type = String(b.getBuildingType().getRegistryName().getPath())
    out.huts[type] = Math.max(out.huts[type] || 0, Number(b.getBuildingLevel()))
  })
  c.getCitizenManager().getCitizens().forEach(d => {
    const job = d.getJob()
    if (job == null) return
    if (job.isGuard()) { out.guards++; return }
    const name = String(job.getJobRegistryEntry().getKey().getPath())
    out.jobs[name] = (out.jobs[name] || 0) + 1
  })
  return out
}
// read: what was already read in this pass, so that four friends cost one reading
function pathColonies(p, ids, read) {
  const out = []
  PathColonies.getInstance().getAllColonies().forEach(c => {
    try {
      if (!pathOurs(c, p, ids)) return
      let key = String(c.getDimension().location()) + '#' + c.getID()
      if (!read[key]) read[key] = pathFacts(c)
      out.push(read[key])
    } catch (err) { pathOops('a colony was not read', err) }
  })
  return out
}

// ---------- deeds ----------
const pathAll = s => frontJson(s, PATH_KEY, {})
function pathNote(s, id, what, n) {
  const all = pathAll(s)
  pathDeed(all, String(id), what, n)
  frontKeep(s, PATH_KEY, all)
}

// ---------- where a player stands ----------
// Games begun before the paths: whoever had already been called to the last act, or had won, keeps the way open
function pathKept(p, h) {
  const d = p.persistentData, flag = 'path_kept_' + h
  if (d.getInt('path_seen_' + h) == 0) {
    d.putInt('path_seen_' + h, 1)
    if (d.getBoolean('act_called_' + h) || storyWon(p, 'last') || storyWon(p, 'war_aim')) d.putBoolean(flag, true)
  }
  return d.getBoolean(flag)
}
const pathWhere = p => pathAct(key => storyWon(p, key))
// dune_acts.js: the last act opens on a town, a force and machines
function pathReady(p) {
  const h = getFaction(p)
  return !PATHS[h] || pathKept(p, h) || pathWhere(p) == 3
}
function pathMe(s, p) {
  const rep = {}, st = warGet(s)
  WAR_KEYS.forEach(k => { rep[k] = getRep(p, k) })
  return { rep: rep, sides: storyWebs(p) ? 1 : 0, courts: WAR_KEYS.filter(k => k != 'bene_gesserit' && st.agents[k] > 0).length }
}
const pathNoFront = s => s.persistentData.getBoolean('dune_front_off')
// What is missing: { town, army, make }, or { end } after the triumph
function pathLacks(s, p, read) {
  const h = getFaction(p), act = pathWhere(p), out = {}
  if (!PATHS[h]) return out
  const ids = pathTeam(p), colonies = pathColonies(p, ids, read)
  if (act < 3) {
    let step = PATHS[h][act], deeds = pathDeeds(pathAll(s), ids)
    if (!storyWon(p, pathKey(act, 'town'))) out.town = pathBest(colonies, c => pathTown(step.town, c))
    if (!storyWon(p, pathKey(act, 'army'))) out.army = pathBest(colonies, c => pathForce(h, step.force, c, deeds, pathNoFront(s)))
    if (!storyWon(p, pathKey(act, 'make'))) out.make = pathMade(pathAll(s), ids, h + '_' + act) ? [] : pathMake(step.make, pathMem.seen[String(p.uuid)] || {})
  }
  if (pathCrowned(p, h) && !storyWon(p, 'war_aim')) out.end = pathBest(colonies, c => pathEnd(h, c, pathMe(s, p)))
  return out
}

// ---------- the ending ----------
const pathCrowned = (p, h) => p.persistentData.getBoolean('path_crown_' + h)
// dune_war.js, warHonour: the House of this player rules. The ending waits for the rest
function pathHonour(s, p) {
  const h = getFaction(p)
  if (!PATHS[h] || pathKept(p, h)) return storyStep(s, p, 'war_aim')
  p.persistentData.putBoolean('path_crown_' + h, true)
  if (!storyWon(p, 'war_aim')) p.tell(TR('path.crowned').color('gold'))
}
function pathEpilogue(s, p, h) {
  storyStep(s, p, 'war_aim')
  p.tell(TR('path.end.' + h).color('gold'))
  musicMoment(p, 'credits')
}

function pathCheck(s, p, read) {
  const h = getFaction(p)
  if (!PATHS[h]) return
  const kept = pathKept(p, h), act = pathWhere(p), lacks = pathLacks(s, p, read)
  PATH_PARTS.forEach(part => {
    if (act == 3 || !lacks[part] || lacks[part].length) return
    // seen turning once is not enough: pathLook writes the machines down for the whole team after PATH_LOOKS looks
    if (part == 'make' && !pathMade(pathAll(s), pathTeam(p), h + '_' + act)) return
    storyStep(s, p, pathKey(act, part))
  })
  if (act < 3 && pathWhere(p) == act + 1) p.tell(TR(act == 2 ? 'path.ready' : 'path.act', String(act + 2)).color('gold'))
  if (lacks.end && !lacks.end.length && storyWon(p, 'last') && (kept || pathWhere(p) == 3)) pathEpilogue(s, p, h)
}

// ---------- the machines ----------
const pathBlock = id => id.indexOf(':') < 0 ? 'create:' + id : id
// How many of the wanted blocks turn around the player, inside the colony
function pathCount(p, colony, want) {
  const seen = {}, ids = {}, level = p.level, chunks = level.getChunkSource()
  Object.keys(want).forEach(k => { seen[k] = 0; ids[k == 'train' ? 'create:track_station' : pathBlock(k)] = k })
  const px = Math.floor(p.x) >> 4, pz = Math.floor(p.z) >> 4
  for (let cx = px - PATH_REACH; cx <= px + PATH_REACH; cx++) for (let cz = pz - PATH_REACH; cz <= pz + PATH_REACH; cz++) {
    let chunk = chunks.getChunkNow(cx, cz)
    if (chunk) chunk.getBlockEntities().forEach((pos, be) => {
      if (!be) return
      const turns = typeof be.getSpeed == 'function', station = want.train && typeof be.getStation == 'function'
      if (!turns && !station) return
      if (turns && !station && Math.abs(Number(be.getSpeed())) < PATH_SPEED) return
      const k = ids[String(level.getBlock(pos.getX(), pos.getY(), pos.getZ()).id)]
      if (!k || !colony.isCoordInColony(level, pos)) return
      if (k == 'train') {
        let at = be.getStation()
        if (at == null || at.getPresentTrain() == null) return
      }
      seen[k]++
    })
  }
  return seen
}
function pathLook(s, p) {
  const h = getFaction(p), id = String(p.uuid)
  if (!PATHS[h] || s.tickCount < (pathMem.next[id] || 0)) return
  const act = pathWhere(p)
  if (act == 3 || storyWon(p, pathKey(act, 'make'))) return
  pathMem.next[id] = s.tickCount + PATH_LOOK
  if (pathMade(pathAll(s), [id], h + '_' + act)) return
  const colony = PathColonies.getInstance().getColonyByPosFromWorld(p.level, p.blockPosition())
  if (colony == null || !pathOurs(colony, p, pathTeam(p))) return
  const want = PATHS[h][act].make, seen = pathCount(p, colony, want)
  pathMem.seen[id] = seen
  if (pathMake(want, seen).length) { pathMem.looks[id] = 0; return }
  pathMem.looks[id] = (pathMem.looks[id] || 0) + 1
  if (pathMem.looks[id] < PATH_LOOKS) return
  pathMem.looks[id] = 0
  pathMem.seen[id] = {}
  pathNote(s, id, 'made', h + '_' + act) // the next check gives the step to the team
}

ServerEvents.tick(e => {
  const s = e.server, t = s.tickCount
  // one player at a time, never two in the same tick
  if (t % 20 == 13 && s.players.size() > 0) {
    let all = joueurs(s), p = all[pathMem.turn++ % all.length]
    try { pathLook(s, p) } catch (err) { pathOops('machines', err) }
  }
  if (t % 200 != 151) return
  const read = {}
  s.players.forEach(p => { try { pathCheck(s, p, read) } catch (err) { pathOops('check', err) } })
})

// ---------- the guide of the House ----------
function pathLine(l) {
  const n = l[0], have = String(l[1]), want = String(l[2])
  if (n == 'hut') return TR('path.need.hut', Item.of('minecolonies:blockhut' + (l[3] == 'residence' ? 'citizen' : l[3])).getHoverName(), have, want)
  if (n == 'turn') return TR('path.need.turn', Item.of(pathBlock(l[3])).getHoverName(), have, want)
  if (n == 'men') return TR('path.need.men.' + (PATH_FORCE[l[3]] ? l[3] : 'soldiers'), have, want)
  if (n == 'rep') return TR('path.need.rep', TR('house.' + l[3]), have, want)
  return TR('path.need.' + n, have, want)
}
// { end, lines }: what the House path still asks of this player, each thing once. Read by dune_counsel.js too
function pathMissing(s, p) {
  const lacks = pathLacks(s, p, {}), lines = []
  // the town and the army may lack the same thing: say it once
  Object.keys(lacks).forEach(k => lacks[k].forEach(l => { if (!lines.some(x => x[0] == l[0] && x[3] == l[3] && x[2] == l[2])) lines.push(l) }))
  return { end: !!lacks.end, lines: lines }
}
const pathList = (p, lines) => lines.forEach(l => p.tell(Text.of('- ').append(pathLine(l)).color('yellow')))
function pathTell(s, p) {
  const m = pathMissing(s, p)
  if (!m.lines.length) return
  sietchSays(p, PATH_GUIDES[getFaction(p)], TR(m.end ? 'path.ask_end' : 'path.ask'))
  pathList(p, m.lines)
}
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server
  if (!p || !s || String(e.hand) != 'MAIN_HAND' || String(e.target.type) != 'easy_npc:humanoid' || p.isCrouching()) return
  const who = PATH_GUIDES[getFaction(p)], id = String(p.uuid)
  if (!who || !e.target.tags.contains('dune_npc_' + who) || s.tickCount < (pathMem.said[id] || 0)) return
  pathMem.said[id] = s.tickCount + 200
  s.scheduleInTicks(6, () => { try { pathTell(s, p) } catch (err) { pathOops('guide', err) } })
})
