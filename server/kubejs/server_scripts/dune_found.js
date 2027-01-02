// The right to found a colony. House Atreides: the trust of the town, three tasks held at once, the Harkonnen
// cache, the title. The other Houses have the same start and the same end, and a mission of their own in between
// (dune_found_houses.js). Design: docs/FOUNDING_RIGHT.md. Only a player who swore to the House after its chain came in
// is asked for it (persistentData dune_found_due): worlds already running keep the old way.
// State of a team: server.persistentData 'dune_found', one JSON by FTB team (and by House, Atreides apart). Places come from structures by name.
const FND = { trust: 4, bread: 16, fish: 8, clues: 3, hold: 120, wave: 40, price: 60, reach: 56, cache: 40, calm: 3 }
// the ground the town of Caladan may take, from the middle of the castle (what /locate answers) as x1, z1, x2, z2:
// one box for each way the place may be turned, 16 blocks of margin in
const FND_TOWNS = [[-98, -59, 157, 196], [-196, -98, 59, 157], [-157, -196, 98, 59], [-59, -157, 196, 98]]
const FoundColonies = Java.loadClass('com.minecolonies.api.colony.IColonyManager')
const FND_HALL = 'minecolonies:blockhuttownhall', FND_WORLD = 'dune:caladan', FND_TOOL = 'structurize:sceptergold'
// where each House hands out the right: world, port (dune_voyages.js), who keeps it, the short name of its texts, whose
// requests earn trust (errKind), and whether they always have one until the title is bought (no duty of a home world pays there)
const FND_POSTS = {
  atreides: { dim: FND_WORLD, port: 'caladan', who: 'atreides_officer', kind: 'fisher' },
  harkonnen: { dim: 'dune:giedi_prime', port: 'giedi', who: 'harkonnen_officer', kind: 'worker', t: 'har' },
  corrino: { dim: 'dune:kaitain', port: 'kaitain', who: 'sardaukar_bashar', kind: 'court', t: 'cor' },
  bene_gesserit: { dim: 'dune:wallach_ix', port: 'wallach', who: 'reverend_mother', kind: 'sister', t: 'ben' },
  fremen: { dim: 'dune:arrakis', port: 'arrakis', who: 'fnd_water', kind: 'fremen', t: 'fre', poor: true },
  smugglers: { dim: 'dune:arrakis', port: 'arrakis', who: 'smuggler_boss', kind: 'port', t: 'smu', poor: true }
}
// a House asks for the right once its mission is written, never before
const fndOpen = f => f == 'atreides' || !!FND_POSTS[f] && typeof FND_MISSIONS != 'undefined' && !!FND_MISSIONS[f]
const fndFresh = () => ({ t: 0, m: 0, b: 0, c: 0, k: [], h: 0, out: 0, q: 0, a: 0, r: 0 })
const fndHeld = st => st.h >= FND.hold && st.q >= FND.calm
const fndTasks = st => st.b >= FND.bread && st.c >= FND.fish && st.k.length >= FND.clues && fndHeld(st)
// where the chain stands: what the officer's card shows
// another House: x is what its mission keeps (dune_found_houses.js), n how far it is
const fndStage = st => st.f ? (st.r ? 'title' : !st.m ? (st.t >= FND.trust ? 'offer' : 'trust') : st.a ? 'buy' : 'work') : st.r ? 'title' : !st.m ? (st.t >= FND.trust ? 'offer' : 'trust') : !fndTasks(st) ? 'tasks' : !st.a ? 'cache' : 'buy'
// one more of each enemy for each friend more
const fndWaveSize = n => 2 + Math.max(0, n - 1)
const fndGuards = n => 4 + 2 * Math.max(0, n - 1)

// the requests closed by somebody (never touched: the lot is still to open): nobody is held up then
const fndShut = s => s.persistentData.contains('dune_errands') && !s.persistentData.getBoolean('dune_errands')

// the House whose chain this player follows; a player due before the other Houses came in is of Atreides
const fndHouse = p => String(p.persistentData.getString('dune_found_house') || '') || 'atreides'
const fndKeyOf = (team, f) => f == 'atreides' ? team : team + '/' + f
const fndKey = p => fndKeyOf(fndTeamKey(p), fndHouse(p))
const fndKeyHouse = key => key.split('/')[1] || 'atreides'
function fndTeamKey(p) {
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
const fndBlank = key => fndKeyHouse(key) == 'atreides' ? fndFresh() : { f: fndKeyHouse(key), t: 0, m: 0, a: 0, r: 0, n: 0, x: null }
const fndState = (s, key) => Object.assign(fndBlank(key), fndAll(s)[key] || {})
function fndSave(s, key, st) {
  const all = fndAll(s)
  all[key] = st
  s.persistentData.putString('dune_found', JSON.stringify(all))
}
// the team changed: what was done follows the player, the most advanced of each wins. Nothing of a titled team is
// carried away by somebody who did not earn it.
function fndFollow(s, p, key) {
  const d = p.persistentData, last = String(d.getString('dune_found_key'))
  if (last == key) return
  d.putString('dune_found_key', key)
  const old = last ? fndAll(s)[last] : null
  if (!old) return
  if (old.r) { if (fndWon(old, p)) fndFree(s, p); return }
  fndSave(s, key, fndMerge(fndState(s, key), old))
}
function fndMerge(a, b) {
  if (a.f) {
    // a mission is not cut in two: the one that is further along is kept whole
    if (b.m && (!a.m || (b.n || 0) > (a.n || 0))) { a.x = b.x; a.n = b.n }
    ;['t', 'm', 'a'].forEach(k => { a[k] = Math.max(a[k] || 0, b[k] || 0) })
    return a
  }
  const most = ['t', 'm', 'b', 'c', 'h', 'q', 'a']
  most.forEach(k => { a[k] = Math.max(a[k] || 0, b[k] || 0) })
  let clues = a.k.slice()
  b.k.forEach(id => { if (clues.length < FND.clues && clues.indexOf(id) < 0) clues.push(id) })
  a.k = clues
  if (!a.keep && b.keep) a.keep = b.keep
  if (!a.cache && b.cache) a.cache = b.cache
  return a
}
// who was of the team when the title was bought
const fndWon = (st, p) => !st.won || st.won.indexOf(String(p.uuid)) >= 0
function fndMembers(p) {
  let ids = [String(p.uuid)]
  const api = FactionTeams.api()
  if (api.isManagerLoaded()) {
    let team = api.getManager().getTeamForPlayerID(p.uuid)
    if (team.isPresent()) team.get().getMembers().forEach(id => ids.push(String(id)))
  }
  return ids
}
// does this player still have to earn the right
const fndDue = p => p.persistentData.getBoolean('dune_found_due') && !p.persistentData.getBoolean('dune_found_done')
// the team of this player, whoever is online
const fndTeam = (s, key) => joueurs(s).filter(q => fndTeamKey(q) == key.split('/')[0])
// the chains followed by the members of this team who are here
function fndChains(s, p) {
  const team = fndTeamKey(p), out = []
  fndTeam(s, team).filter(fndDue).forEach(q => { let k = fndKey(q); if (out.indexOf(k) < 0) out.push(k) })
  return out
}
// the title of one House is the right of the whole team, whatever its members swore to
function fndTitled(s, p) {
  const all = fndAll(s), team = fndTeamKey(p), own = all[fndKey(p)]
  if (own && own.r) return own
  const f = Object.keys(FND_POSTS).filter(h => { let st = all[fndKeyOf(team, h)]; return !!st && !!st.r })[0]
  return f ? all[fndKeyOf(team, f)] : null
}
const fndTell = (list, text) => list.forEach(q => q.tell(text))

// at the oath (dune_factions.js)
function fndOath(p, f) {
  if (!fndOpen(f) || fndShut(p.server) || fndOwns(p)) return
  p.persistentData.putString('dune_found_house', f)
  p.persistentData.putBoolean('dune_found_due', true)
  p.tell(TR(f == 'atreides' ? 'found.brief' : 'found.' + FND_POSTS[f].t + '.brief').color('gold'))
}
function fndOwns(p) {
  let owns = false
  FoundColonies.getInstance().getAllColonies().forEach(c => { if (String(c.getPermissions().getOwner()) == String(p.uuid)) owns = true })
  return owns
}

// ---------- the trust of the town: small requests (dune_errands.js) ----------
function fndErrand(s, p, kind) {
  fndChains(s, p).forEach(key => {
    let f = fndKeyHouse(key), st = fndState(s, key)
    if (FND_POSTS[f].kind != kind || st.m || st.t >= FND.trust) return
    st.t++
    fndSave(s, key, st)
    fndTell(fndTeam(s, key), TR('found.' + (st.f ? 'g.' : '') + 'trust', String(st.t), String(FND.trust)).color('yellow'))
    if (st.f && st.t >= FND.trust) fndTell(fndTeam(s, key), TR('found.g.trusted', fndWho(f)).color('green'))
  })
}
// trust still to earn: every one of those the officer names has something to ask (dune_errands.js)
function fndWants(s, p, kind) {
  return fndChains(s, p).some(key => {
    let post = FND_POSTS[fndKeyHouse(key)], st = fndState(s, key)
    return post.kind == (kind || 'fisher') && (!st.m && st.t < FND.trust || !!post.poor && !st.r)
  })
}
// a word from somebody of Caladan is a clue; true: something was said
function fndClue(s, p, en) {
  if (!fndDue(p) || fndHouse(p) != 'atreides' || errKind(en) != 'fisher') return false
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
// who keeps the right, and where: said after a colon, whatever the House
const fndWho = f => TR('found.' + FND_POSTS[f].t + '.who')   // never Atreides: the texts of Caladan name the officer
function fndCard(s, p) {
  if (!fndDue(p)) return
  if (fndHouse(p) != 'atreides') return fndHouseCard(s, p)   // dune_found_houses.js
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
const fndAtOfficer = p => { const post = FND_POSTS[fndHouse(p)]; return String(p.level.dimension) == post.dim && smugNear(p, post.who) }

function fndAccept(s, p) {
  const key = fndKey(p), st = fndState(s, key)
  if (fndStage(st) != 'offer') return fndCard(s, p)
  if (st.f) return fndHouseAccept(s, p, key, st)   // dune_found_houses.js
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
  if (st.f || fndStage(st) != 'tasks') return fndCard(s, p)
  let given = 0
  const take = (item, have, want) => {
    let n = Math.min(want - have, dvCount(p, item))
    if (n <= 0) return have
    ledTakes(p, item, n, 'found')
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
// dry land 190 to 240 blocks from the middle of the castle, never on the ground of the town around it; the biome is
// asked of the noise, no chunk is loaded. Nothing dry after 60 draws: the first one out of the town
const fndInTown = (c, keep) => FND_TOWNS.some(t => c.x >= keep.x + t[0] && c.z >= keep.z + t[1] && c.x <= keep.x + t[2] && c.z <= keep.z + t[3])
function fndDry(s, keep) {
  const level = s.getLevel(FND_WORLD)
  let at = null, spare = null
  for (let i = 0; i < 60 && !at; i++) {
    let c = opsAround(s, FND_WORLD, keep.x, keep.z, 190, 240, false)
    if (fndInTown(c, keep)) continue
    spare = spare || c
    if (String(level.getUncachedNoiseBiome(c.x >> 2, 20, c.z >> 2).getRegisteredName()).indexOf('ocean') < 0) at = c
  }
  // 215 blocks south of the middle is out of all four boxes
  at = at || spare || { x: keep.x, z: keep.z + 215 }
  return { x: Math.floor(at.x), z: Math.floor(at.z) }
}
function fndBuy(s, p) {
  const key = fndKey(p), st = fndState(s, key)
  if (fndStage(st) != 'buy') return fndCard(s, p)
  if (dvCount(p, 'dune:solari') < FND.price) { p.tell(TR('found.poor', String(FND.price)).color('red')); return }
  ledTakes(p, 'dune:solari', FND.price, 'found')
  s.runCommandSilent(`clear ${p.username} dune:solari ${FND.price}`)
  st.r = 1
  st.won = fndMembers(p)
  fndTeam(s, key).forEach(q => st.won.push(String(q.uuid)))
  fndSave(s, key, st)
  dvGive(s, p, FND_HALL, 1, 'found')
  fndTool(s, p)
  fndTell(fndTeam(s, key), TR('found.title', p.username).color('green'))
  fndTeam(s, key).forEach(q => fndFree(s, q))
}
// the right is the player's for good; a hall kept back is handed over
function fndFree(s, p) {
  if (!fndDue(p)) return
  p.persistentData.putBoolean('dune_found_done', true)
  fndHand(s, p)
}
function fndHand(s, p) {
  const kept = p.persistentData.getInt('dune_found_hall')
  if (kept > 0) {
    dvGive(s, p, FND_HALL, kept, 'found')
    fndTool(s, p)
  }
  p.persistentData.putInt('dune_found_hall', 0)
}
// the hall is set down with the build tool only: one comes with it, once, and none to whoever carries one already
function fndTool(s, p) {
  if (p.persistentData.getBoolean('dune_found_tool')) return
  p.persistentData.putBoolean('dune_found_tool', true)
  if (dvCount(p, FND_TOOL) <= 0) dvGive(s, p, FND_TOOL, 1, 'found')
}
// Founded without the title, on a hall somebody else had set down (MineColonies asks nothing of us): a colony just
// born is given up, the block stays (MineColonies takes it away with the colony: set back). A colony already living is left alone, and its owner is a holder.
function fndRefuse(s, p) {
  let born = [], living = false
  FoundColonies.getInstance().getAllColonies().forEach(c => {
    if (String(c.getPermissions().getOwner()) != String(p.uuid)) return
    if (Number(c.getCitizenManager().getCurrentCitizenCount()) > 0 || Number(c.getServerBuildingManager().getBuildings().size()) > 1) living = true
    else born.push(c)
  })
  if (living) { fndFree(s, p); return }
  born.forEach(c => {
    let level = c.getWorld(), at = c.getCenter(), hall = level.getBlockState(at)
    FoundColonies.getInstance().deleteColonyByDimension(c.getID(), false, c.getDimension())
    if (level.getBlockState(at).isAir()) level.setBlockAndUpdate(at, hall)
    p.tell((fndHouse(p) == 'atreides' ? TR('found.not_yet') : TR('found.g.not_yet', fndWho(fndHouse(p)))).color('red'))
  })
}
// said before leaving for Arrakis (dune_voyages.js): a warning, never a refusal
function fndWarn(p) {
  const f = fndHouse(p)
  // the right of these is earned on Arrakis itself
  if (!fndDue(p) || FND_POSTS[f].port == 'arrakis' || fndTitled(p.server, p)) return
  p.tell((f == 'atreides' ? TR('found.leaving') : TR('found.g.leaving', fndWho(f))).color('gold'))
}

// ---------- the fishers of the port ----------
// Four who stay on the quay, south of the counter, so that requests and clues are at the port and nowhere far.
// [dx, dz, yaw] from the booth, between the two landing bays. Called by dvStaff (dune_voyages.js).
const FND_FISHERS = { port_fisher_1: [-3, 10, -90], port_fisher_2: [4, 10, 90], port_fisher_3: [-3, 15, -90], port_fisher_4: [4, 15, 90] }
// they also sell the bread and the line the port asks for, and never run out: standing still, they do not restock
function fndFisher(name, x, y, z, yaw) {
  const more = [['minecraft:bread', 6, 4], ['minecraft:string', 6, 4]]
    .map(o => `{buy:{id:"dune:solari",count:${o[2]}},sell:{id:"${o[0]}",count:${o[1]}},maxUses:16,rewardExp:0b}`).join(',')
  return CAMP_PECHEUR.replace('~ ~ ~', `${x} ${y} ${z}`)   // dune_camps.js
    .replace('Tags:["caladan"]', `Tags:["caladan","dune_npc_${name}"],NoAI:1b,Invulnerable:1b,Rotation:[${yaw}f,0f]`)
    .replace('Recipes:[', 'Recipes:[' + more + ',').split('maxUses:16').join('maxUses:9999')
}
function fndFolk(server, key, port) {
  if (key != 'caladan') {
    if (typeof fndHouseFolk == 'function') fndHouseFolk(server, key, port)   // dune_found_houses.js
    return
  }
  const level = server.getLevel(FND_WORLD), flag = 'dune_port_caladan_fishers'
  if (!dvStaffAwake(level, port, FND_FISHERS)) return
  let names = Object.keys(FND_FISHERS)
  if (server.persistentData.getBoolean(flag)) names = dvStaffGone(server, key, port, FND_WORLD, names)
  if (!names.length) return
  names.forEach(name => {
    let spot = FND_FISHERS[name]
    server.runCommandSilent(`execute in ${FND_WORLD} run kill @e[type=minecraft:villager,tag=dune_npc_${name}]`)
    server.runCommandSilent(`execute in ${FND_WORLD} run ${fndFisher(name, port.x + spot[0] + 0.5, port.y + 1, port.z + spot[1] + 0.5, spot[2])}`)
  })
  server.persistentData.putBoolean(flag, true)
}

// ---------- the town hall waits for the title ----------
// Kept back from the inventory, not only from the placing: the build tool sets a hut without a placing event
function fndKeep(s, p) {
  const n = dvCount(p, FND_HALL)
  if (n <= 0) return
  s.runCommandSilent(`clear ${p.username} ${FND_HALL} ${n}`)
  p.persistentData.putInt('dune_found_hall', p.persistentData.getInt('dune_found_hall') + n)
  fndHeldBack(p)
}
const fndHeldBack = p => p.tell((fndHouse(p) == 'atreides' ? TR('found.hall_kept') : TR('found.g.hall_kept', fndWho(fndHouse(p)))).color('red'))

// ---------- the gate and the cache ----------
const fndNear = (list, at, r) => list.filter(p => String(p.level.dimension) == FND_WORLD && p.isAlive() && Math.hypot(p.x - at.x, p.z - at.z) <= r)
function fndSoldiers(s, p, from, n, tag, min, max) {
  let sent = 0
  for (let i = 0; i < n; i++) {
    let spot = errSpot(p.level, from, min || 8, max || 20)
    if (!spot) continue
    opsCmd(s, FND_WORLD, garde('harkonnen', `${spot.x + 0.5} ${spot.y} ${spot.z + 0.5}`, `,"dune_fnd","${tag}"`, i % 3 == 2))
    sent++
  }
  return sent
}
// theirs still stand once the work is done: after 20 and 40 seconds they are brought to the player, after 60 they
// run. One out of reach never holds the team.
function fndLinger(s, st, foes, p, team, dim) {
  if (!foes.length) { st.w = 0; return }
  st.w = (st.w || 0) + 1
  if (st.w == 20 || st.w == 40) {
    foes.forEach(en => {
      let spot = errSpot(p.level, { x: p.x, y: p.y, z: p.z }, 3, 8)
      if (spot) opsCmd(s, dim || FND_WORLD, `tp ${en.uuid} ${spot.x + 0.5} ${spot.y} ${spot.z + 0.5}`)
    })
    fndTell(team, TR(dim ? 'found.g.come' : 'found.gate_come').color('gold'))
  } else if (st.w >= 60) {
    foes.forEach(en => en.discard())
    st.w = 0
    fndTell(team, TR(dim ? 'found.g.left' : 'found.gate_left').color('green'))
  }
}
function fndGate(s, key, st, team) {
  const centre = st.keep, near = fndNear(team, centre, FND.reach)
  if (!near.length || fndHeld(st)) return false
  const p = near[0], tag = 'fnd_g_' + key.substring(0, 8)
  if (st.h < FND.hold) {
    if (st.h % FND.wave == 0) {
      // up a tower or under the ground nobody can be sent to them: told to come down, and after a minute the wave
      // comes to the ground south of the walls, so the count never stops for good
      let from = { x: p.x, y: p.y, z: p.z }
      if ((st.w || 0) >= 60) {
        let z = centre.z + 45
        from = { x: centre.x, y: Number(p.level.getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, centre.x, z)), z: z }
      }
      if (!fndSoldiers(s, p, from, fndWaveSize(near.length), tag)) {
        st.w = (st.w || 0) + 1
        if (st.w % 30 == 10) fndTell(team, TR('found.gate_down').color('red'))
        return true
      }
      st.w = 0
      fndTell(team, TR(st.h ? 'found.wave' : 'found.gate').color('red'))
    }
    st.h++
    st.q = 0
  } else {
    // the time is held: the gate is safe when nobody of theirs stands
    let foes = opsSoldiers(s, FND_WORLD, tag)
    st.q = foes.length ? 0 : st.q + 1
    fndLinger(s, st, foes, p, team)
    if (fndHeld(st)) { st.w = 0; fndTell(team, TR('found.gate_held').color('green')) }
  }
  return true
}
// The cache is seen from afar: a Harkonnen stash, banner on a post and a signal fire whose smoke goes up high. The
// leaves and bushes around are cleared first, so that neither it nor its guards hide behind a hedge.
const FND_GREEN = ['#minecraft:leaves', 'minecraft:azalea', 'minecraft:flowering_azalea', 'minecraft:sweet_berry_bush']
const FND_FLAG = 'white_banner[rotation=8]{patterns:[{pattern:"dune:maison_harkonnen_toile",color:"white"}]}'
const fndRun = (s, c) => s.runCommandSilent(`execute in ${FND_WORLD} run ${c}`)
function fndMark(s, level, st) {
  const x = st.cache.x, z = st.cache.z
  const ground = () => Number(level.getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, x, z))
  const rough = ground()
  FND_GREEN.forEach(b => fndRun(s, `fill ${x - 11} ${rough - 3} ${z - 11} ${x + 11} ${rough + 8} ${z + 11} air replace ${b}`))
  const y = ground()
  st.cache.y = y
  st.marked = 1
  fndRun(s, `fill ${x - 1} ${y - 1} ${z - 1} ${x + 1} ${y - 1} ${z + 1} polished_blackstone`)
  fndRun(s, `fill ${x - 1} ${y} ${z - 1} ${x + 1} ${y + 3} ${z + 1} air`)
  fndRun(s, `setblock ${x} ${y} ${z} barrel[facing=up]`)
  fndRun(s, `fill ${x - 1} ${y} ${z - 1} ${x - 1} ${y + 1} ${z - 1} polished_blackstone_wall`)
  fndRun(s, `setblock ${x - 1} ${y + 2} ${z - 1} ${FND_FLAG}`)
  fndRun(s, `setblock ${x + 1} ${y - 1} ${z + 1} hay_block`)
  fndCamp(s, st, true)
}
function fndCamp(s, st, lit) {
  if (!st.marked) return
  fndRun(s, `setblock ${st.cache.x + 1} ${st.cache.y} ${st.cache.z + 1} campfire[lit=${lit},signal_fire=true]`)
}
// no guard could be set at the cache, ten seconds running: another cache, then one north of the port counter, then
// the cache is simply theirs. Always said, never a dead end
function fndRedraw(s, st, team) {
  st.miss = 0
  fndCamp(s, st, false)
  st.marked = 0
  st.tries = (st.tries || 0) + 1
  const port = st.tries >= 3 ? dvStored(s, 'caladan') : null
  if (st.tries <= 2) st.cache = fndDry(s, st.keep)
  else if (st.tries == 3 && port) st.cache = { x: port.x, z: port.z - 20 }
  else {
    st.a = 1
    fndTell(team, TR('found.cache_free').color('green'))
    return
  }
  team.forEach(p => { p.tell(TR('found.cache_moved').color('gold')); fndWhere(p, 'found.cache', st.cache) })
}
function fndCache(s, key, st, team) {
  const near = fndNear(team, st.cache, FND.cache)
  if (!near.length) return false
  const p = near[0], tag = 'fnd_c_' + key.substring(0, 8)
  if (!st.out) {
    if (!st.marked) fndMark(s, p.level, st)
    if (!fndSoldiers(s, p, { x: st.cache.x, y: st.cache.y, z: st.cache.z }, fndGuards(near.length), tag, 4, 11)) {
      st.miss = (st.miss || 0) + 1
      if (st.miss >= 10) fndRedraw(s, st, team)
      return true
    }
    st.out = 1
    st.miss = 0
    st.q = FND.calm
    st.z = 0
    st.w = 0
    fndTell(team, TR('found.assault').color('red'))
    return true
  }
  const foes = opsSoldiers(s, FND_WORLD, tag)
  st.z = foes.length ? 0 : (st.z || 0) + 1
  fndLinger(s, st, foes, p, team)
  if (st.z >= FND.calm) {
    st.a = 1
    fndCamp(s, st, false)
    fndTell(team, TR('found.taken').color('green'))
  }
  return true
}
function fndSecond(s) {
  const done = {}
  joueurs(s).forEach(p => {
    if (!fndDue(p)) return
    const key = fndKey(p), sworn = getFaction(p)
    // closed by somebody, or the House was left (dune_defection.js): nobody is held up
    if (fndShut(s) || sworn && sworn != fndHouse(p) || !fndOpen(fndHouse(p))) { fndFree(s, p); return }
    fndFollow(s, p, key)
    if (!fndDue(p)) return
    const won = fndTitled(s, p)
    if (won) {
      // earned: for good. A later comer may found while of the team only, and who does is a holder
      if (fndWon(won, p) || fndOwns(p)) fndFree(s, p)
      else fndHand(s, p)
      return
    }
    fndRefuse(s, p)
    if (!fndDue(p)) return
    fndKeep(s, p)
    const st = fndState(s, key)
    if (st.f) { if (!done[key]) fndHouseSecond(s, key, st); done[key] = true; return }   // dune_found_houses.js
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
  if (!p || !fndDue(p) || fndTitled(p.server, p)) return
  fndHeldBack(p)
  e.cancel()
})
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server
  if (!p || !s || String(e.hand) != 'MAIN_HAND' || !fndDue(p)) return
  const post = FND_POSTS[fndHouse(p)]
  if (!e.target.tags.contains('dune_npc_' + post.who) || String(p.level.dimension) != post.dim) return
  const name = String(p.username)
  s.scheduleInTicks(1, () => { let q = playerNamed(s, name); if (q) fndCard(s, q) })
})
ServerEvents.commandRegistry(e => {
  const C = e.commands
  const door = (verb, act) => C.literal(verb).executes(c => {
    const p = c.source.player
    if (!p || !fndDue(p)) return 0
    if (!fndAtOfficer(p)) { p.tell((fndHouse(p) == 'atreides' ? TR('found.officer_far') : TR('found.g.officer_far', fndWho(fndHouse(p)))).color('red')); return 0 }
    act(p.server, p)
    return 1
  })
  // the buttons of the people of a mission; the mission itself checks that they are near
  const choice = verb => C.literal(verb).then(C.argument('who', e.arguments.INTEGER.create(e)).executes(c => {
    const p = c.source.player
    if (!p || !fndDue(p) || fndHouse(p) == 'atreides') return 0
    fndHouseDo(p.server, p, verb + e.arguments.INTEGER.getResult(c, 'who'))   // dune_found_houses.js
    return 1
  }))
  e.register(C.literal('dune_found').then(door('accept', fndAccept)).then(door('give', fndGive)).then(door('buy', fndBuy))
    .then(choice('feed')).then(choice('break')).then(choice('name')))
})
