// The money of the quests is one pot for the team: base x (1 + 25 % for each friend more), in equal shares.
// docs/BALANCE.md, "The quest pot". Every share is rounded up, so a player alone gets exactly the base.
// Run by the quest book only (permission level 2): a player never types these.
function potShare(base, k) {
  const n = Math.max(1, k)
  return Math.floor((base * (n + 3) + 4 * n - 1) / (4 * n))
}

// Every member of the team, online or not; a player without a party is a team of one
function potMembers(p) {
  const api = FactionTeams.api(), ids = []
  if (api.isManagerLoaded()) {
    let team = api.getManager().getTeamForPlayerID(p.uuid)
    if (team.isPresent()) team.get().getMembers().forEach(id => ids.push(String(id)))
  }
  if (ids.indexOf(String(p.uuid)) < 0) ids.push(String(p.uuid))
  return ids
}

function potGive(server, p, n, friends) {
  dvGive(server, p, 'dune:solari', n, 'pot')
  if (friends > 1) p.tell(TR('pot.share', String(n), String(friends)).color('gold'))
}

// A quest that is claimed by each member: the claimer gets their share, the others theirs when they claim
function potClaim(server, p, base) {
  const k = potMembers(p).length
  potGive(server, p, potShare(base, k), k)
}

// A contract (repeatable) is claimed once for the team: every share goes out at once. The share of a member
// who is away waits in the world and is handed over when they come back.
function potSplit(server, p, base) {
  const ids = potMembers(p), n = potShare(base, ids.length), online = {}
  server.players.forEach(q => { online[String(q.uuid)] = q })
  const data = server.persistentData, due = data.getCompound('dune_pot_due')
  ids.forEach(id => {
    if (online[id]) potGive(server, online[id], n, ids.length)
    else { due.putInt(id, due.getInt(id) + n); ledAway(server, id, 'pot', n) }
  })
  data.put('dune_pot_due', due)
}

function potCollect(server, p) {
  const data = server.persistentData, due = data.getCompound('dune_pot_due'), id = String(p.uuid)
  const n = due.getInt(id)
  if (n <= 0) return
  due.remove(id)
  data.put('dune_pot_due', due)
  dvGive(server, p, 'dune:solari', n, null)
  ledPaid(p, n, 'pot')
  p.tell(TR('pot.away', String(n)).color('gold'))
}

PlayerEvents.loggedIn(e => potCollect(e.server, e.player))

ServerEvents.commandRegistry(e => {
  const C = e.commands, A = e.arguments
  const op = src => src.hasPermission(2)
  const pot = (name, pay) => e.register(C.literal(name).requires(op)
    .then(C.argument('player', A.PLAYER.create(e)).then(C.argument('base', A.INTEGER.create(e)).executes(c => {
      const p = A.PLAYER.getResult(c, 'player'), base = A.INTEGER.getResult(c, 'base')
      if (base <= 0) return 0
      pay(p.server, p, base)
      return 1
    }))))
  pot('dune_pot', potClaim)
  pot('dune_pot_team', potSplit)
})
