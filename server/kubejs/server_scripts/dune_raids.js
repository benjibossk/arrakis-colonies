// The raids of the colonies follow the war of the Houses (dune_war_engine.js).
// MineColonies draws the raiders at random and knows two bands of ours: barbarians and norsemen (= Sardaukar).
// It ignores our Houses, which are stored in the colony's texture style (dune_colonies.js).
// - raid planned for the next night: its attacker is chosen here, among the foes of the House;
// - norsemen are always Sardaukar; barbarians are Harkonnen, unless another House attacks:
//   they are then tagged with it, and dune_pillards.js gives them its outfit and blade;
// - a colony without a guard is never raided; the others are warned a whole day before, with the name of the attacker;
// - Sardaukar already on their way to a colony of the Emperor or of his allies: called off, a foe comes instead.
const RAID_BARBARES = 'barbarian_raid', RAID_SARDAUKAR = 'norsemen_raid'
const RAID_SARDAUKAR_ALL = ['norsemen_raid', 'norsemen_ship_raid']
const RAID_BARBARES_TYPES = ['minecolonies:barbarian', 'minecolonies:archerbarbarian', 'minecolonies:chiefbarbarian']
const RAID_SARDAUKAR_TYPES = ['minecolonies:shieldmaiden', 'minecolonies:norsemenarcher', 'minecolonies:norsemenchief']
const RaidGestion = Java.loadClass('com.minecolonies.api.colony.IColonyManager')
const RaidReglages = Java.loadClass('com.minecolonies.api.colony.managers.interfaces.IRaiderManager$RaidSettings')
const RaidStatut = Java.loadClass('com.minecolonies.api.colony.colonyEvents.EventStatus')
// dune-pillards mutes MineColonies' victory message for a recalled raid (null with an older jar)
let RaidMuet = null
try { RaidMuet = Java.loadClass('fr.dune.pillards.RappelRaids') } catch (e) { console.warn('dune_raids: ' + e) }
const raidsPrevus = {}
let raidsTick = 0

// House of a colony, in the words of the war ('' = no House of ours)
const raidMaison = colonie => {
  if (cdrFree(colonie)) return '' // dune_colony_dress.js
  const m = duneMaison(colonie.getTextureStyleId())
  return m == 'contrebande' ? 'smugglers' : WAR_HOUSES[m] ? m : ''
}
const raidFriendOfThrone = m => m == 'corrino' || m == 'harkonnen'
// the throne punishes its own friends too, when the tribute is late (dune_tribute.js)
const raidPunished = (server, colonie) => typeof tbtPunished == 'function' && tbtPunished(server, colonie)
const raidKey = colonie => 'dune_raid_by_' + String(colonie.getDimension().location()) + '_' + colonie.getID()

// Draws the attacker, remembers it, returns the band MineColonies has to send
function raidAttacker(server, colonie, maison) {
  const by = warRaider(warGet(server), maison, Math.random)
  server.persistentData.putString(raidKey(colonie), by)
  return by == 'corrino' ? RAID_SARDAUKAR : RAID_BARBARES
}
// Attacker of the barbarians now at a colony. A raid asked by hand has none, or an impossible one: drawn again.
function raidCurrent(server, colonie, maison) {
  let by = String(server.persistentData.getString(raidKey(colonie)))
  if (by == '' || by == 'corrino' || by == maison) {
    by = maison == 'harkonnen' ? 'atreides' : maison == 'corrino' ? 'fremen' : 'harkonnen'
    server.persistentData.putString(raidKey(colonie), by)
  }
  return by
}

// Guards of a colony, whatever their building
function raidGuards(colonie) {
  let n = 0
  colonie.getCitizenManager().getCitizens().forEach(c => { let job = c.getJob(); if (job && job.isGuard()) n++ })
  return n
}
// Without a guard the raid is called off, and the owners are told why, once
function raidSpare(server, raids, colonie) {
  raids.setRaidNextNight(null)
  const told = raidKey(colonie).replace('_by_', '_spared_')
  if (server.persistentData.getBoolean(told)) return
  const there = colonie.getMessagePlayerEntities()
  if (there.isEmpty()) return // nobody to tell yet
  server.persistentData.putBoolean(told, true)
  there.forEach(p => p.tell(TR('raid.spared', colonie.getName()).color('gold')))
}
function raidAlert(server, colonie, guards) {
  const by = warHouse(String(server.persistentData.getString(raidKey(colonie))))
  colonie.getMessagePlayerEntities().forEach(p => p.tell(TR('raid.alert', by, colonie.getName(), guards).color('red')))
}

// kept apart: Rhino refuses a const declared in a block that runs more than once
function raidPrevoir(server, raids, colonie, maison) {
  const band = raidAttacker(server, colonie, maison)
  raids.setRaidNextNight(new RaidReglages(false, band, false, null, null))
  console.info('dune_raids: colony ' + colonie.getID() + ' (' + maison + '), next raid: ' + server.persistentData.getString(raidKey(colonie)))
}
function raidRappeler(server, raids, colonie, maison) {
  let lieu = null, called = 0
  colonie.getEventManager().getEvents().values().forEach(ev => {
    if (RAID_SARDAUKAR_ALL.indexOf(String(ev.getEventTypeID().getPath())) < 0) return
    let statut = String(ev.getStatus())
    if (statut == 'DONE' || statut == 'CANCELED') return
    if (RaidMuet) RaidMuet.rappeler(ev)
    ev.setStatus(RaidStatut.DONE) // MineColonies then removes the raiders and their campfires
    lieu = ev.getSpawnPos()
    called++
  })
  if (!called) return
  raidCurrent(server, colonie, maison)
  const resultat = raids.raiderEvent(new RaidReglages(true, RAID_BARBARES, false, null, lieu))
  console.info('dune_raids: colony ' + colonie.getID() + ' (' + maison + '), Sardaukar called off, replaced: ' + resultat)
  if (String(resultat) != 'SUCCESS') raidSansRemplacant(colonie, String(resultat))
}

// no foe can come instead (a colony too small is refused even a forced raid): say so
function raidSansRemplacant(colonie, resultat) {
  const key = resultat == 'TOO_SMALL' ? 'raid.recalled_small' : 'raid.recalled'
  colonie.getMessagePlayerEntities().forEach(p => p.tell(TR(key, colonie.getName()).color('gold')))
}

// MineColonies only speaks of "mysterious warriors": name the House, once per raid
function raidAnnoncer(server, colonie, maison) {
  const told = raidKey(colonie).replace('_by_', '_told_')
  colonie.getEventManager().getEvents().values().forEach(ev => {
    const type = String(ev.getEventTypeID().getPath()), sardaukar = RAID_SARDAUKAR_ALL.indexOf(type) >= 0
    if (!sardaukar && type != RAID_BARBARES) return
    let statut = String(ev.getStatus())
    if (statut == 'DONE' || statut == 'CANCELED') return
    if (server.persistentData.getInt(told) > ev.getID()) return
    server.persistentData.putInt(told, ev.getID() + 1)
    const by = sardaukar ? 'corrino' : raidCurrent(server, colonie, maison)
    colonie.getMessagePlayerEntities().forEach(p => p.tell(TR('raid.attacker', colonie.getName(), warHouse(by)).color('gold')))
  })
}

ServerEvents.tick(event => {
  if (raidsTick++ % 20 != 0) return
  const server = event.server
  RaidGestion.getInstance().getAllColonies().forEach(colonie => {
    const id = raidKey(colonie), maison = raidMaison(colonie)
    const raids = colonie.getRaiderManager()
    if (typeof tlrColony == 'function') tlrColony(server, colonie, raids) // dune_teller.js: may hold the raid back, or bring one
    const guards = raids.willRaidTonight() ? raidGuards(colonie) : 0
    if (!guards && raids.willRaidTonight()) raidSpare(server, raids, colonie)
    if (!raids.willRaidTonight()) delete raidsPrevus[id]
    else if (raidsPrevus[id] !== maison) {
      raidPrevoir(server, raids, colonie, maison)
      raidAlert(server, colonie, guards)
      raidsPrevus[id] = maison
    }
    if (raidFriendOfThrone(maison) && !raidPunished(server, colonie)) raidRappeler(server, raids, colonie, maison)
    raidAnnoncer(server, colonie, maison)
  })

  // Raiders of an ended raid stay behind when their chunk was not loaded: an ally never keeps besieging
  const partants = [] // removed after the loop: the entity list must not change while it is read
  server.getAllLevels().forEach(niveau => niveau.getAllEntities().forEach(ent => {
    if (!ent) return
    const type = String(ent.type), barbare = RAID_BARBARES_TYPES.indexOf(type) >= 0
    if (!barbare && RAID_SARDAUKAR_TYPES.indexOf(type) < 0) return
    const colonie = ent.getColony()
    if (!colonie) return
    const maison = raidMaison(colonie)
    if (!barbare) { if (raidFriendOfThrone(maison) && !raidPunished(server, colonie)) partants.push(ent); return }
    if (pillardMaison(ent)) return
    const by = raidCurrent(server, colonie, maison)
    if (PILLARDS_MAISONS[by]) ent.addTag(by)
  }))
  partants.forEach(ent => ent.discard())
})
