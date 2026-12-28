// The Cold Hollow in the game (tools/place_smugglers_hollow.py): the chief in the office, the share of the pot,
// the forged papers, and the chart sold at the spaceports. Rules in dune_smugbase_engine.js.
// Closed until an operator writes /dune_smugbase on. The crate contracts stay those of dune_smugglers.js: the
// chief is one more smuggler boss, so they are offered at the hideout too.
//   /dune_smugbase                 where you stand
//   /dune_smugbase share|papers    at the chief
//   /dune_smugbase chart           at a smuggler boss of a spaceport
//   /dune_smugbase on|off          op
//   /dune_smugbase test            op: a free chart, the state of the hideout
//   /dune_smugbase reset [player]  op: forget a player's accounts, take the chief back

const SMB_PRESET = 'dune_peuples:easy_npc/preset/humanoid/smuggler_boss.npc.snbt'
const SmbList = Java.loadClass('java.util.ArrayList')

const smbOpen = server => server.persistentData.getBoolean('dune_smb_open')
const smbDone = p => p.persistentData.getInt('smug_done')
function smbLoad(p) {
  let st = null
  try { st = JSON.parse(String(p.persistentData.getString('dune_smb')) || 'null') } catch (err) { console.error('[dune] the accounts of the Cold Hollow could not be read: ' + err) }
  if (!st) return smbFresh(smbDone(p))
  st.base = Math.min(st.base, smbDone(p))   // /dune_contract reset counts from nothing again
  return st
}
const smbSave = (p, st) => p.persistentData.putString('dune_smb', JSON.stringify(st))
const smbNear = (p, tag) => !!p.level.getEntities().find(en => en.tags.contains(tag) && en.distanceToSqr(p) < 64)
const smbCase = p => ({ open: smbOpen(p.server), near: smbNear(p, 'dune_smb_chief'), rep: getRep(p, 'smugglers'), money: dvCount(p, DV_MONEY.solari) })
const smbNo = (p, why) => { p.tell(TR('smb.no.' + why).color('red')) }

// dune_smugglers.js asks before a search: the papers bought here turn one patrol away
function smbPapers(p) {
  if (!p.persistentData.getBoolean('dune_smb_papers')) return false
  p.persistentData.putBoolean('dune_smb_papers', false)
  p.tell(TR('smb.papers_used').color('dark_aqua'))
  return true
}

function smbCard(server, p) {
  if (!smbOpen(server)) { p.tell(TR('smb.no.closed').color('gray')); return }
  // nothing is shown to somebody the smugglers will not deal with: no account, no button
  if (getRep(p, 'smugglers') < 0) { smbNo(p, 'rep'); return }
  const st = smbLoad(p), done = smbDone(p), due = smbDue(st, done), next = smbNextGift(st, done)
  smbSave(p, st)
  p.tell(TR('smb.card', done, due.pay).color('gold'))
  if (next) p.tell(TR('smb.next', next[0] - done).color('gray'))
  if (!smbNear(p, 'dune_smb_chief')) return
  dvTellraw(server, p, [dvButton('smb.share_button', 'gold', '/dune_smugbase share', due.pay)])
  dvTellraw(server, p, [dvButton('smb.papers_button', 'aqua', '/dune_smugbase papers', SMB.papers)])
}

function smbShare(server, p) {
  const c = smbCase(p), st = smbLoad(p), done = smbDone(p), no = smbShareNo(c, st, done)
  if (no) { smbNo(p, no); return }
  const due = smbCollect(st, done)
  smbSave(p, st)   // written before the payment: a second click finds nothing owed
  if (due.pay > 0) server.runCommandSilent(`give ${p.username} ${DV_MONEY.solari} ${due.pay}`)
  due.gifts.forEach(g => server.runCommandSilent(`give ${p.username} ${g[1]} ${g[2]}`))
  sietchSays(p, 'smuggler_boss', TR(due.gifts.length ? 'smb.share_gift' : 'smb.share_paid', due.pay))
}

function smbBuyPapers(server, p) {
  const c = smbCase(p), dest = smugDest(p)
  c.contract = !!dest
  c.search = !!dest && SMUG_RUNS[dest].search > 0
  c.held = p.persistentData.getBoolean('dune_smb_papers')
  const no = smbPapersNo(c)
  if (no) { smbNo(p, no); return }
  dvTake(p, DV_MONEY.solari, SMB.papers)
  p.persistentData.putBoolean('dune_smb_papers', true)
  sietchSays(p, 'smuggler_boss', TR('smb.papers_sold'))
}

const smbGiveChart = (server, p) => server.runCommandSilent(`execute as ${p.username} at @s run loot give @s loot dune:gameplay/smugglers_chart`)

function smbBuyChart(server, p) {
  const c = smbCase(p)
  c.near = smbNear(p, 'dune_npc_smuggler_boss')
  const no = smbChartNo(c)
  if (no) { smbNo(p, no); return }
  if (dvKeyOfDim(p.level.dimension) != 'arrakis') { smbNo(p, 'world'); return }   // the chart is drawn of the ground under one's feet
  dvTake(p, DV_MONEY.solari, SMB.chart)
  smbGiveChart(server, p)
  sietchSays(p, 'smuggler_boss', TR('smb.chart_sold'))
}

// the chiefs loaded round a player go, their seats wait again
function smbUnseat(server, p) {
  let gone = new SmbList()
  p.level.getEntities().forEach(en => { if (en.tags.contains('dune_smb_chief')) gone.add(en) })
  gone.forEach(en => en.discard())
  const at = `execute at ${p.username} as @e[type=marker,tag=smb_held,distance=..96] run tag @s`
  server.runCommandSilent(`${at} add smb_tuek`)
  server.runCommandSilent(`${at} remove smb_held`)
}

// the seat is the marker of the office: smb_tuek while empty, smb_held once the chief is there
function smbSeat(server, p) {
  const at = `execute at ${p.username} as @e[type=marker,tag=smb_tuek,distance=..32] at @s`
  server.runCommandSilent(`${at} unless entity @e[tag=dune_smb_chief,distance=..3] run easy_npc preset import data ${SMB_PRESET} ~ ~ ~`)
  server.runCommandSilent(`${at} run tag @e[tag=dune_npc_smuggler_boss,distance=..1] add dune_smb_chief`)
  server.runCommandSilent(`${at} run tp @e[tag=dune_smb_chief,distance=..1] ~ ~ ~ 90 0`)
  // held only once somebody sits: an import that failed is tried again
  server.runCommandSilent(`${at} if entity @e[tag=dune_smb_chief,distance=..3] run tag @s add smb_held`)
  server.runCommandSilent(`execute at ${p.username} as @e[type=marker,tag=smb_held,tag=smb_tuek,distance=..40] run tag @s remove smb_tuek`)
}

ServerEvents.tick(e => {
  const server = e.server
  if (server.tickCount % 40 !== 11) return
  const open = smbOpen(server)
  server.players.forEach(p => {
    if (dvKeyOfDim(p.level.dimension) != 'arrakis') return
    if (open) smbSeat(server, p)
    else if (resultat(server, `execute at ${p.username} if entity @e[tag=dune_smb_chief,distance=..48]`)) smbUnseat(server, p)
  })
})

ItemEvents.entityInteracted(e => {
  if (String(e.target.type) !== 'easy_npc:humanoid' || String(e.hand) !== 'MAIN_HAND') return
  const t = e.target.tags, server = e.server, p = e.player
  if (!t.contains('dune_npc_smuggler_boss') || !smbOpen(server)) return
  const chief = t.contains('dune_smb_chief')
  // after the offers of dune_smugglers.js
  server.scheduleInTicks(2, () => {
    if (chief) smbCard(server, p)
    else if (dvKeyOfDim(p.level.dimension) == 'arrakis' && getRep(p, 'smugglers') >= SMB.chartRep)
      dvTellraw(server, p, [dvButton('smb.chart_button', 'dark_aqua', '/dune_smugbase chart', SMB.chart)])
  })
})

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const op = src => src.hasPermission(2)
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const set = open => c => {
    c.source.server.persistentData.putBoolean('dune_smb_open', open)
    c.source.sendSystemMessage(TR(open ? 'smb.opened' : 'smb.closed').color(open ? 'green' : 'gray'))
    return 1
  }
  const forget = (server, p) => {
    p.persistentData.putString('dune_smb', '')
    p.persistentData.putBoolean('dune_smb_papers', false)
    smbUnseat(server, p)
    p.tell(TR('smb.reset').color('gray'))
  }
  e.register(C.literal('dune_smugbase')
    .executes(later(smbCard))
    .then(C.literal('share').executes(later(smbShare)))
    .then(C.literal('papers').executes(later(smbBuyPapers)))
    .then(C.literal('chart').executes(later(smbBuyChart)))
    .then(C.literal('on').requires(op).executes(set(true)))
    .then(C.literal('off').requires(op).executes(set(false)))
    .then(C.literal('test').requires(op).executes(later((server, p) => {
      p.tell(TR(smbOpen(server) ? 'smb.opened' : 'smb.closed').color('gray'))
      if (dvKeyOfDim(p.level.dimension) != 'arrakis') { smbNo(p, 'world'); return }
      smbGiveChart(server, p)
      p.tell(TR('smb.test').color('gray'))
    })))
    .then(C.literal('reset').requires(op).executes(later(forget))
      .then(C.argument('player', A.PLAYER.create(e)).executes(c => {
        const server = c.source.server, q = A.PLAYER.getResult(c, 'player')
        server.scheduleInTicks(1, () => forget(server, q))
        return 1
      }))))
})
