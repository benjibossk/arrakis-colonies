// Shared colonies: the online FTB teammates of a colony owner become officers of
// that colony. Without this, a friend cannot open a chest or place a block there.
// Each rank is given once and remembered, so an owner can demote a teammate by hand.
// Leaving the team removes the rank we gave, never one given by the owner.
const TeamColonies = Java.loadClass('com.minecolonies.api.colony.IColonyManager')
const TeamApi = Java.loadClass('dev.ftb.mods.ftbteams.api.FTBTeamsAPI')
const TeamTag = Java.loadClass('net.minecraft.nbt.CompoundTag')
const TeamUUID = Java.loadClass('java.util.UUID')
const TeamList = Java.loadClass('java.util.ArrayList')

function shareColony(server, colony, manager, given) {
  const perms = colony.getPermissions()
  const owner = perms.getOwner()
  if (!owner) return
  const found = manager.getTeamForPlayerID(owner)
  if (!found.isPresent()) return
  const team = found.get()
  const members = team.getMembers()
  const key = `${colony.getDimension().location()}/${colony.getID()}/${owner}`
  const known = given.getCompound(key)
  let changed = false

  team.getOnlineMembers().forEach(p => {
    let id = String(p.uuid)
    if (id == String(owner) || known.contains(id)) return
    if (perms.getRank(p.uuid).getId() != perms.getRankNeutral().getId()) return
    // A player already listed as neutral has no other way to be promoted than setPlayerRank
    let ok = perms.getPlayers().containsKey(p.uuid)
      ? perms.setPlayerRank(p.uuid, perms.getRankOfficer(), server.overworld())
      : perms.addPlayer(p.uuid, p.username, perms.getRankOfficer())
    if (!ok) return
    known.putBoolean(id, true)
    changed = true
    p.tell(TR('team.officer', colony.getName()).color('gold'))
  })

  // Copied first: the loop removes keys, and Rhino's Array.from rejects a Java set
  new TeamList(known.getAllKeys()).forEach(k => {
    let uuid = TeamUUID.fromString(String(k))
    if (members.contains(uuid)) return
    if (perms.getRank(uuid).getId() == perms.getRankOfficer().getId()) perms.removePlayer(uuid)
    known.remove(k)
    changed = true
  })

  if (changed) given.put(key, known)
}

ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 100 != 50 || !TeamApi.api().isManagerLoaded()) return
  const d = s.persistentData
  const given = d.contains('dune_team_ranks') ? d.getCompound('dune_team_ranks') : new TeamTag()
  const manager = TeamApi.api().getManager()
  TeamColonies.getInstance().getAllColonies().forEach(c => shareColony(s, c, manager, given))
  d.put('dune_team_ranks', given)
})

// MineColonies lets every officer type /minecolonies colony setowner and setAbandoned: a teammate, made officer above,
// could take the colony. Only the owner and an operator keep these two commands. The rank itself stays a "colony manager":
// the council, the companies, the industry and the wars of our scripts ask for it.
const TEAM_TAKES = /^\/?(minecolonies|mc)\s+colony\s+(setowner|setabandoned)(\s|$)/i
function teamMayTake(ctx, p) {
  try {
    const c = Java.loadClass('com.minecolonies.core.commands.arguments.ColonyIdArgument').tryGetColony(ctx, 'colonyID', false)
    return c != null && String(c.getPermissions().getOwner()) == String(p.uuid)
  } catch (x) { return false }   // no colony to read: refused
}
function teamGuard(e) {
  const pr = e.getParseResults(), line = String(pr.getReader().getString())
  if (!TEAM_TAKES.test(line)) return
  const src = pr.getContext().getSource(), p = src.getEntity()
  if (p == null || src.hasPermission(2)) return
  if (teamMayTake(pr.getContext().getLastChild().build(line), p)) return
  e.setCanceled(true)
  p.tell(TR('team.owner_only').color('red'))
}
NativeEvents.onEvent('net.neoforged.neoforge.event.CommandEvent', e => {
  // an error thrown here would stop every command
  try { teamGuard(e) } catch (x) { console.error('dune_team: ' + x) }
})
