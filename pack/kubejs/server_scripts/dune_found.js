// The right to found a colony, House Atreides: the trust of the town, three tasks held at once, the Harkonnen
// cache, the title. Design: docs/FOUNDING_RIGHT.md. Only a player who swore to the House after this came in is
// asked for it (persistentData dune_found_due): worlds already running and the other Houses keep the old way.
// State of a team: server.persistentData 'dune_found', one JSON by FTB team. Places come from structures by name.
const FND = { trust: 4, bread: 16, fish: 8, clues: 3, hold: 120, wave: 40, price: 60, reach: 48, cache: 40, calm: 3 }
const FoundColonies = Java.loadClass('com.minecolonies.api.colony.IColonyManager')
const FND_HALL = 'minecolonies:blockhuttownhall', FND_WORLD = 'dune:caladan'
const fndFresh = () => ({ t: 0, m: 0, b: 0, c: 0, k: [], h: 0, out: 0, q: 0, a: 0, r: 0 })
const fndHeld = st => st.h >= FND.hold && st.q >= FND.calm
const fndTasks = st => st.b >= FND.bread && st.c >= FND.fish && st.k.length >= FND.clues && fndHeld(st)
// where the chain stands: what the officer's card shows
const fndStage = st => st.r ? 'title' : !st.m ? (st.t >= FND.trust ? 'offer' : 'trust') : !fndTasks(st) ? 'tasks' : !st.a ? 'cache' : 'buy'
// one more of each enemy for each friend more
const fndWaveSize = n => 2 + Math.max(0, n - 1)
const fndGuards = n => 4 + 2 * Math.max(0, n - 1)

// the requests closed by somebody (never touched: the lot is still to open): nobody is held up then
const fndShut = s => s.persistentData.contains('dune_errands') && !s.persistentData.getBoolean('dune_errands')

function fndKey(p) {
  const api = FactionTeams.api()
  if (api.isManagerLoaded()) {
    let team = api.getManager().getTeamForPlayerID(p.uuid)
    if (team.isPresent()) return String(team.get().getId())
  }
  return String(p.uuid)
}
function fndAll(s) {
  try { return JSON.parse(String(s.persistentData.getString('dune_found')) || '{}') } catch (err) { return {} }
}
const fndState = (s, key) => Object.assign(fndFresh(), fndAll(s)[key] || {})
function fndSave(s, key, st) {
  const all = fndAll(s)
  all[key] = st
  s.persistentData.putString('dune_found', JSON.stringify(all))
}
// does this player still have to earn the right
const fndDue = p => p.persistentData.getBoolean('dune_found_due') && !p.persistentData.getBoolean('dune_found_done')
// the team of this player, whoever is online
const fndTeam = (s, key) => joueurs(s).filter(q => fndKey(q) == key)
const fndTell = (list, text) => list.forEach(q => q.tell(text))

// at the oath (dune_factions.js)
function fndOath(p, f) {
  if (f != 'atreides' || fndShut(p.server) || fndOwns(p)) return
  p.persistentData.putBoolean('dune_found_due', true)
  p.tell(TR('found.brief').color('gold'))
}
function fndOwns(p) {
  let owns = false
  FoundColonies.getInstance().getAllColonies().forEach(c => { if (String(c.getPermissions().getOwner()) == String(p.uuid)) owns = true })
  return owns
}

// ---------- the trust of the town: small requests (dune_errands.js) ----------
function fndErrand(s, p, kind) {
  if (kind != 'fisher') return
  const key = fndKey(p)
  if (!fndTeam(s, key).some(fndDue)) return
  const st = fndState(s, key)
  if (st.m || st.t >= FND.trust) return
  st.t++
  fndSave(s, key, st)
  fndTell(fndTeam(s, key), TR('found.trust', String(st.t), String(FND.trust)).color('yellow'))
}
// a word from somebody of Caladan is a clue; true: something was said
function fndClue(s, p, en) {
  if (!fndDue(p) || errKind(en) != 'fisher') return false
  const key = fndKey(p), st = fndState(s, key), id = String(en.uuid)
  if (!st.m || st.k.length >= FND.clues || st.k.indexOf(id) >= 0) return false
  st.k.push(id)
  fndSave(s, key, st)
  errSay(p, en, TR('found.clue_' + st.k.length))
  fndTell(fndTeam(s, key), TR('found.clues', String(st.k.length), String(FND.clues)).color('yellow'))
  fndMoved(s, key, st)
  return true
}

// ---------- the officer ----------
function fndCard(s, p) {
  if (!fndDue(p)) return
  const st = fndState(s, fndKey(p)), stage = fndStage(st), buttons = []
  if (stage == 'trust') p.tell(TR('found.card_trust', String(st.t), String(FND.trust)).color('gold'))
  else if (stage == 'offer') {
    p.tell(TR('found.card_offer').color('gold'))
    buttons.push(dvButton('found.btn_accept', 'green', '/dune_found accept'))
  } else if (stage == 'tasks') {
    p.tell(TR('found.card_tasks', String(st.b), String(FND.bread), String(st.c), String(FND.fish)).color('gold'))
    p.tell(TR('found.card_more', String(st.k.length), String(FND.clues), String(Math.min(st.h, FND.hold)), String(FND.hold)).color('gold'))
    fndWhere(p, 'found.keep', st.keep)
    if (st.b < FND.bread || st.c < FND.fish) buttons.push(dvButton('found.btn_give', 'aqua', '/dune_found give'))
  } else if (stage == 'cache') fndWhere(p, 'found.cache', st.cache)
  else if (stage == 'buy') {
    p.tell(TR('found.card_buy', String(FND.price)).color('gold'))
    buttons.push(dvButton('found.btn_buy', 'green', '/dune_found buy'))
  }
  if (buttons.length) dvTellraw(s, p, buttons)
}
function fndWhere(p, line, at) {
  if (!at) return
  p.tell(TR(line, String(Math.round(Math.hypot(at.x - p.x, at.z - p.z))), String(at.x), String(at.z)).color('aqua'))
}
const fndAtOfficer = p => String(p.level.dimension) == FND_WORLD && smugNear(p, 'atreides_officer')

function fndAccept(s, p) {
  const key = fndKey(p), st = fndState(s, key)
  if (fndStage(st) != 'offer') return fndCard(s, p)
  st.keep = fndPlace(s, p)
  st.m = 1
  fndSave(s, key, st)
  fndTell(fndTeam(s, key), TR('found.accepted').color('green'))
  fndCard(s, p)
}
// the capital, by the name of its structure: a castle today, a town later
function fndPlace(s, p) {
  const at = opsFind(s, 'caladan_keep', p.x, p.z, FND_WORLD) || opsFind(s, 'caladan_hamlet', p.x, p.z, FND_WORLD)
    || opsAround(s, FND_WORLD, p.x, p.z, 120, 200, false)
  return { x: Math.floor(at.x), z: Math.floor(at.z) }
}
function fndGive(s, p) {
  const key = fndKey(p), st = fndState(s, key)
  if (fndStage(st) != 'tasks') return fndCard(s, p)
  let given = 0
  const take = (item, have, want) => {
    let n = Math.min(want - have, dvCount(p, item))
    if (n <= 0) return have
    s.runCommandSilent(`clear ${p.username} ${item} ${n}`)
    given += n
    return have + n
  }
  st.b = take('minecraft:bread', st.b, FND.bread)
  st.c = take('minecraft:cooked_cod', st.c, FND.fish)
  if (!given) { p.tell(TR('found.give_none').color('red')); return }
  fndSave(s, key, st)
  fndTell(fndTeam(s, key), TR('found.given', p.username).color('yellow'))
  fndMoved(s, key, st)
  fndCard(s, p)
}
// the three tasks are done: the cache is named
function fndMoved(s, key, st) {
  if (!st.m || st.cache || !fndTasks(st)) return
  st.cache = fndDry(s, st.keep)
  fndSave(s, key, st)
  fndTeam(s, key).forEach(p => { p.tell(TR('found.tasks_done').color('green')); fndWhere(p, 'found.cache', st.cache) })
}
// dry land 150 to 200 blocks from the keep; the biome is asked of the noise, no chunk is loaded
function fndDry(s, from) {
  const level = s.getLevel(FND_WORLD)
  let at = null
  for (let i = 0; i < 40 && !at; i++) {
    let c = opsAround(s, FND_WORLD, from.x, from.z, 150, 200, false)
    if (i == 39 || String(level.getUncachedNoiseBiome(c.x >> 2, 20, c.z >> 2).getRegisteredName()).indexOf('ocean') < 0) at = c
  }
  return { x: at.x, z: at.z }
}
function fndBuy(s, p) {
  const key = fndKey(p), st = fndState(s, key)
  if (fndStage(st) != 'buy') return fndCard(s, p)
  if (dvCount(p, 'dune:solari') < FND.price) { p.tell(TR('found.poor', String(FND.price)).color('red')); return }
  s.runCommandSilent(`clear ${p.username} dune:solari ${FND.price}`)
  st.r = 1
  fndSave(s, key, st)
  dvGive(s, p, FND_HALL, 1)
  fndTell(fndTeam(s, key), TR('found.title', p.username).color('green'))
  fndTeam(s, key).forEach(q => fndFree(s, q))
}
// the right is the player's for good; a hall kept back is handed over
function fndFree(s, p) {
  if (!fndDue(p)) return
  p.persistentData.putBoolean('dune_found_done', true)
  const kept = p.persistentData.getInt('dune_found_hall')
  if (kept > 0) dvGive(s, p, FND_HALL, kept)
  p.persistentData.putInt('dune_found_hall', 0)
}

// ---------- the town hall waits for the title ----------
// Kept back from the inventory, not only from the placing: the build tool sets a hut without a placing event
function fndKeep(s, p) {
  const n = dvCount(p, FND_HALL)
  if (n <= 0) return
  s.runCommandSilent(`clear ${p.username} ${FND_HALL} ${n}`)
  p.persistentData.putInt('dune_found_hall', p.persistentData.getInt('dune_found_hall') + n)
  p.tell(TR('found.hall_kept').color('red'))
}

// ---------- the gate and the cache ----------
const fndNear = (list, at, r) => list.filter(p => String(p.level.dimension) == FND_WORLD && p.isAlive() && Math.hypot(p.x - at.x, p.z - at.z) <= r)
function fndSoldiers(s, p, from, n, tag) {
  let sent = 0
  for (let i = 0; i < n; i++) {
    let spot = errSpot(p.level, from, 8, 20)
    if (!spot) continue
    opsCmd(s, FND_WORLD, garde('harkonnen', `${spot.x + 0.5} ${spot.y} ${spot.z + 0.5}`, `,"dune_fnd","${tag}"`, i % 3 == 2))
    sent++
  }
  return sent
}
function fndGate(s, key, st, team) {
  const near = fndNear(team, st.keep, FND.reach)
  if (!near.length || fndHeld(st)) return false
  const p = near[0], tag = 'fnd_g_' + key.substring(0, 8)
  if (st.h < FND.hold) {
    if (st.h % FND.wave == 0) {
      if (!fndSoldiers(s, p, { x: p.x, y: p.y, z: p.z }, fndWaveSize(near.length), tag)) return false
      fndTell(team, TR(st.h ? 'found.wave' : 'found.gate').color('red'))
    }
    st.h++
    st.q = 0
  } else {
    // the time is held: the gate is safe when nobody of theirs stands
    st.q = opsSoldiers(s, FND_WORLD, tag).length ? 0 : st.q + 1
    if (fndHeld(st)) fndTell(team, TR('found.gate_held').color('green'))
  }
  return true
}
function fndCache(s, key, st, team) {
  const near = fndNear(team, st.cache, FND.cache)
  if (!near.length) return false
  const p = near[0], tag = 'fnd_c_' + key.substring(0, 8)
  if (!st.out) {
    let y = Number(p.level.getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, st.cache.x, st.cache.z))
    if (!fndSoldiers(s, p, { x: st.cache.x, y: y, z: st.cache.z }, fndGuards(near.length), tag)) return false
    st.out = 1
    st.q = FND.calm
    st.z = 0
    fndTell(team, TR('found.assault').color('red'))
    return true
  }
  st.z = opsSoldiers(s, FND_WORLD, tag).length ? 0 : (st.z || 0) + 1
  if (st.z >= FND.calm) {
    st.a = 1
    fndTell(team, TR('found.taken').color('green'))
  }
  return true
}
function fndSecond(s) {
  const done = {}
  joueurs(s).forEach(p => {
    if (!fndDue(p)) return
    const key = fndKey(p), st = fndState(s, key)
    if (st.r || fndShut(s)) { fndFree(s, p); return }
    fndKeep(s, p)
    if (done[key] || !st.m) return
    done[key] = true
    const team = fndTeam(s, key), stage = fndStage(st)
    if (stage == 'tasks' && fndGate(s, key, st, team)) { fndSave(s, key, st); fndMoved(s, key, st) }
    else if (stage == 'cache') {
      // a chain that reached here without a cache (one that could not be named) gets one now
      if (!st.cache) fndMoved(s, key, st)
      else if (fndCache(s, key, st, team)) fndSave(s, key, st)
    }
  })
}

let fndClock = 0
ServerEvents.tick(e => { if (++fndClock % 20 == 0) fndSecond(e.server) })
BlockEvents.placed(FND_HALL, e => {
  const p = e.player
  if (!p || !fndDue(p) || fndState(p.server, fndKey(p)).r) return
  p.tell(TR('found.hall_kept').color('red'))
  e.cancel()
})
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server
  if (!p || !s || String(e.hand) != 'MAIN_HAND' || !fndDue(p) || !e.target.tags.contains('dune_npc_atreides_officer')) return
  if (String(p.level.dimension) != FND_WORLD) return
  const name = String(p.username)
  s.scheduleInTicks(1, () => { let q = playerNamed(s, name); if (q) fndCard(s, q) })
})
ServerEvents.commandRegistry(e => {
  const C = e.commands
  const door = (verb, act) => C.literal(verb).executes(c => {
    const p = c.source.player
    if (!p || !fndDue(p)) return 0
    if (!fndAtOfficer(p)) { p.tell(TR('found.officer_far').color('red')); return 0 }
    act(p.server, p)
    return 1
  })
  e.register(C.literal('dune_found').then(door('accept', fndAccept)).then(door('give', fndGive)).then(door('buy', fndBuy)))
})
