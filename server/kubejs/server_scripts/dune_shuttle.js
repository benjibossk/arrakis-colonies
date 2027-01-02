// The plan of the shuttle (the block-built ship dune_ships:shuttle), sold by the chief of the smugglers at the spaceport of
// Arrakis, in several payments. The rules are in dune_shuttle_engine.js. Not the suspensor shuttle, which is a vehicle.
// The coins stay in the save until the plan is paid: whoever put some in takes them back when they like.
const SHT_PLAN = 'dune:schematic_shuttle', SHT_SAVE = 'dune_shuttle'

function shtGet(s) {
  const raw = String(s.persistentData.getString(SHT_SAVE) || '')
  return raw ? Object.assign(shtNew(), JSON.parse(raw)) : shtNew()
}
function shtPut(s, st) { s.persistentData.putString(SHT_SAVE, JSON.stringify(st)) }

function shtWho(p) {
  const id = String(p.uuid)
  return { id: id, party: planParty(id) || id, team: potMembers(p), rep: getRep(p, 'smugglers'), purse: dvCount(p, DV_MONEY.solari),
    room: p.inventory.getFreeSlot() >= 0 }
}

function shtBoard(s, p) {
  if (!smugNear(p, 'smuggler_boss')) { p.tell(TR('smug.boss_far').color('red')); return }
  const who = shtWho(p), v = shtView(shtGet(s), who)
  if (!v.trusted) sietchSays(p, 'smuggler_boss', TR('shuttle.refuse', String(SHT.rep)))
  else {
    if (v.open) sietchSays(p, 'smuggler_boss', TR('shuttle.open', String(v.got), String(v.price), String(v.left)))
    else {
      sietchSays(p, 'smuggler_boss', TR('shuttle.offer', String(v.price), String(v.size)))
      if (v.made) p.tell(TR('shuttle.again').color('gray'))
    }
    let sums = shtSums(v, who.purse)
    sums.forEach(n => dvTellraw(s, p, [dvButton('shuttle.pay', 'gold', '/dune_shuttle pay ' + v.id + ' ' + v.got + ' ' + n, String(n))]))
    if (!sums.length) p.tell(TR('shuttle.poor', String(v.open ? 1 : SHT.first)).color('red'))
  }
  if (v.mine) dvTellraw(s, p, [dvButton('shuttle.back', 'yellow', '/dune_shuttle back', String(v.mine))])
}

function shtGivePay(s, p, id, got, amount) {
  if (!smugNear(p, 'smuggler_boss')) { p.tell(TR('smug.boss_far').color('red')); return }
  const st = shtGet(s), who = shtWho(p), r = shtPay(st, who, id, got, amount)
  if (r.why) {
    // asked before the last coins are taken: on the ground, the plan could be picked up by somebody else
    if (r.why == 'full') { p.tell(TR('shuttle.full').color('red')); return }
    if (r.why == 'old') p.tell(TR('shuttle.old').color('yellow'))
    shtBoard(s, p)
    return
  }
  dvTake(p, DV_MONEY.solari, r.take, 'smugglers.shuttle')
  shtPut(s, st)
  planTell(s, who.team, q => q.tell(TR('shuttle.paid', p.username, String(r.take), String(r.got), String(r.price)).color('gold')))
  if (!r.done) { shtBoard(s, p); return }
  p.give(Item.of(SHT_PLAN))
  sietchSays(p, 'smuggler_boss', TR('shuttle.given'))
  planTell(s, who.team, q => q.tell(TR('shuttle.done', p.username).color('green')))
}

function shtTakeBack(s, p) {
  if (!smugNear(p, 'smuggler_boss')) { p.tell(TR('smug.boss_far').color('red')); return }
  const st = shtGet(s), n = shtBack(st, String(p.uuid))
  if (n <= 0) { shtBoard(s, p); return }
  shtPut(s, st)
  dvGive(s, p, DV_MONEY.solari, n, 'back.smugglers.shuttle')
  planTell(s, potMembers(p), q => q.tell(TR('shuttle.returned', p.username, String(n)).color('yellow')))
}

ItemEvents.entityInteracted(e => {
  if (String(e.target.type) !== 'easy_npc:humanoid' || String(e.hand) !== 'MAIN_HAND') return
  if (!e.target.tags.contains('dune_npc_smuggler_boss') || e.target.tags.contains('dune_smb_chief')) return
  let p = e.player, s = e.server
  // after the words of the chief and the buttons of the contracts
  s.scheduleInTicks(3, () => dvTellraw(s, p, [dvButton('shuttle.ask', 'gold', '/dune_shuttle board')]))
})

ServerEvents.commandRegistry(e => {
  const C = e.commands, A = e.arguments
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const int = (c, k) => A.INTEGER.getResult(c, k)
  const arg = k => C.argument(k, A.INTEGER.create(e))
  e.register(C.literal('dune_shuttle')
    .then(C.literal('board').executes(later(shtBoard)))
    .then(C.literal('back').executes(later(shtTakeBack)))
    .then(C.literal('pay').then(arg('id').then(arg('got').then(arg('amount').executes(c => {
      const id = int(c, 'id'), got = int(c, 'got'), n = int(c, 'amount')
      return later((s, p) => shtGivePay(s, p, id, got, n))(c)
    }))))))
})
