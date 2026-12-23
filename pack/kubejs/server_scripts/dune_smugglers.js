// Smugglers (issue #14). The smuggler boss stands by the smugglers' ship at the Arrakis spaceport and
// hands out one sealed crate at a time; a contact waits at every other spaceport. A deposit is paid for
// the crate and comes back on delivery. Off Caladan, the local troops may search the traveller.
//   /dune_contract <caladan|giedi|kaitain>   accept, next to the boss (the chat buttons run it)
//   /dune_contract drop                      give up, the deposit is lost
//   /dune_contract reset <player>            op: forget everything
const SmugList = Java.loadClass('java.util.ArrayList')
const SMUG_CRATE = 'dune:contraband_crate'
const SMUG_DEPOSIT = 40
const SMUG_DAY = 24000
const SMUG_DAYS = 3
const SMUG_PATROL_TICKS = 2400
const SMUG_QUEST_TASK = '5B1D7E0A94C2F368'
// rep: smuggler reputation needed; pay in solari; gain: reputation on delivery; search: chance of a patrol
const SMUG_RUNS = {
  caladan: { rep: 0, pay: 130, gain: 3, search: 0 },
  giedi: { rep: 10, pay: 170, gain: 4, search: 0.5 },
  kaitain: { rep: 25, pay: 240, gain: 5, search: 0.75 }
}

function smugNow(server) { return Number(server.overworld().time) }
function smugDest(p) { return String(p.persistentData.getString('smug_dest')) }
function smugNear(p, who) {
  return !!p.level.getEntities().find(en => en.tags.contains('dune_npc_' + who) && en.distanceToSqr(p) < 64)
}
function smugDays(ticks) { return Math.max(1, Math.ceil(ticks / SMUG_DAY)) }
// ends the contract; wait: ticks before the boss offers another one
function smugClose(p, wait) {
  const d = p.persistentData
  d.putString('smug_dest', '')
  d.putDouble('smug_next', smugNow(p.server) + wait)
}

function smugBoss(server, p) {
  const d = p.persistentData, now = smugNow(server), rep = getRep(p, 'smugglers'), dest = smugDest(p)
  if (dest) {
    sietchSays(p, 'smuggler_boss', TR('smug.boss_busy', TR('voyage.dest.' + dest), smugDays(d.getDouble('smug_until') - now)))
    dvTellraw(server, p, [dvButton('smug.drop', 'red', '/dune_contract drop', SMUG_DEPOSIT)])
    return
  }
  if (rep < 0) { sietchSays(p, 'smuggler_boss', TR('smug.boss_refuse')); return }
  if (now < d.getDouble('smug_next')) { sietchSays(p, 'smuggler_boss', TR('smug.boss_wait')); return }
  sietchSays(p, 'smuggler_boss', TR('smug.boss_offer', SMUG_DEPOSIT, SMUG_DAYS))
  Object.keys(SMUG_RUNS).filter(k => rep >= SMUG_RUNS[k].rep).forEach(k =>
    dvTellraw(server, p, [dvButton('smug.offer', 'gold', '/dune_contract ' + k, TO('voyage.dest.' + k), SMUG_RUNS[k].pay)]))
}

function smugAccept(server, p, dest) {
  const d = p.persistentData, now = smugNow(server)
  if (!smugNear(p, 'smuggler_boss')) { p.tell(TR('smug.boss_far').color('red')); return }
  // the boss answers by himself when he has nothing to offer
  if (smugDest(p) || now < d.getDouble('smug_next') || getRep(p, 'smugglers') < SMUG_RUNS[dest].rep) { smugBoss(server, p); return }
  if (dvCount(p, DV_MONEY.solari) < SMUG_DEPOSIT) { sietchSays(p, 'smuggler_boss', TR('smug.poor', SMUG_DEPOSIT)); return }
  dvTake(p, DV_MONEY.solari, SMUG_DEPOSIT)
  dvTake(p, SMUG_CRATE, 99)   // a crate left over from a lost contract is worth nothing
  d.putString('smug_dest', dest)
  d.putDouble('smug_until', now + SMUG_DAYS * SMUG_DAY)
  d.putBoolean('smug_seen', false)
  p.give(Item.of(SMUG_CRATE))
  sietchSays(p, 'smuggler_boss', TR('smug.boss_accept', TR('voyage.dest.' + dest)))
}

function smugDrop(server, p) {
  if (!smugDest(p)) return
  smugClose(p, SMUG_DAY)
  dvTake(p, SMUG_CRATE, 99)
  p.tell(TR('smug.dropped', SMUG_DEPOSIT).color('red'))
  addRep(p, -2, 'contraband_lost', 'smugglers')
}

function smugContact(server, p) {
  const dest = smugDest(p)
  if (!dest) { sietchSays(p, 'smuggler_contact', TR('smug.contact_idle')); return }
  if (dvKeyOfDim(p.level.dimension) !== dest) {
    sietchSays(p, 'smuggler_contact', TR('smug.contact_wrong', TR('voyage.dest.' + dest)))
    return
  }
  if (dvCount(p, SMUG_CRATE) < 1) { sietchSays(p, 'smuggler_contact', TR('smug.contact_nocrate')); return }
  const run = SMUG_RUNS[dest]
  // written before the payment: a second click finds no contract
  smugClose(p, SMUG_DAY)
  p.persistentData.putInt('smug_done', p.persistentData.getInt('smug_done') + 1)
  dvTake(p, SMUG_CRATE, 1)
  server.runCommandSilent(`give ${p.username} ${DV_MONEY.solari} ${run.pay + SMUG_DEPOSIT}`)
  sietchSays(p, 'smuggler_contact', TR('smug.contact_paid', run.pay, SMUG_DEPOSIT))
  addRep(p, run.gain, 'contraband', 'smugglers')
  server.runCommandSilent(`ftbquests change_progress ${p.username} complete ${SMUG_QUEST_TASK}`)
  if (dest !== 'caladan') storyStep(server, p, 'run_' + dest)
}

// The search: troops come out from behind the booth, between the ships and the traveller
function smugSearch(server, p, key, port) {
  const at = `execute in ${DV_PLANETS[key].dim} positioned ${port.x + 0.5} ${port.y + 1} ${port.z - 11.5} run `
  if (key === 'kaitain') {
    [2, -2].forEach(x => server.runCommandSilent(at + summonSardaukar({ rank: 'levenbrech', type: 'campshieldmaiden', at: x, hp: 36 })
      .replace('Tags:["sardaukar"]', 'Tags:["sardaukar","dune_patrol"]')))
  } else {
    [-3, 0, 3].forEach(x => server.runCommandSilent(at + garde('harkonnen', `~${x} ~ ~`, ',"dune_patrol"', false)))
  }
  server.persistentData.putDouble(`smug_patrol_${key}`, smugNow(server) + SMUG_PATROL_TICKS)
  server.runCommandSilent(`title ${p.username} title ${TJ('smug.search_title', 'dark_red')}`)
  server.runCommandSilent(`title ${p.username} subtitle ${TJ('smug.search_sub', 'gray')}`)
}

ServerEvents.tick(e => {
  const server = e.server
  if (server.tickCount % 20 !== 7) return
  const now = smugNow(server)
  server.players.forEach(p => {
    const key = dvKeyOfDim(p.level.dimension), dest = smugDest(p)
    // a patrol goes home; removed, not killed: no loot, no reputation
    if (key && now > server.persistentData.getDouble(`smug_patrol_${key}`)) {
      if (server.persistentData.getDouble(`smug_patrol_${key}`) > 0) {
        let old = new SmugList()
        p.level.getEntities().forEach(en => { if (en.tags.contains('dune_patrol')) old.add(en) })
        old.forEach(en => en.discard())
        if (old.size() > 0) server.persistentData.putDouble(`smug_patrol_${key}`, 0)
      }
    }
    if (!dest) return
    const d = p.persistentData
    if (now > d.getDouble('smug_until')) {
      smugClose(p, 0)
      dvTake(p, SMUG_CRATE, 99)
      p.tell(TR('smug.expired', SMUG_DEPOSIT).color('red'))
      addRep(p, -3, 'contraband_lost', 'smugglers')
      return
    }
    if (key !== dest || d.getBoolean('smug_seen') || dvCount(p, SMUG_CRATE) < 1) return
    const port = dvStored(server, key)
    if (!port || dvTerminalDist(p, port) > 40) return
    d.putBoolean('smug_seen', true)
    if (Math.random() < SMUG_RUNS[dest].search) smugSearch(server, p, key, port)
  })
})

ItemEvents.entityInteracted(e => {
  if (String(e.target.type) !== 'easy_npc:humanoid' || String(e.hand) !== 'MAIN_HAND') return
  if (e.target.tags.contains('dune_npc_smuggler_boss')) smugBoss(e.server, e.player)
  else if (e.target.tags.contains('dune_npc_smuggler_contact')) smugContact(e.server, e.player)
})

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const cmd = C.literal('dune_contract')
  Object.keys(SMUG_RUNS).forEach(k => { cmd.then(C.literal(k).executes(later((s, p) => smugAccept(s, p, k)))) })
  cmd.then(C.literal('drop').executes(later(smugDrop)))
  cmd.then(C.literal('reset').requires(s => s.hasPermission(2)).then(C.argument('player', A.PLAYER.create(e)).executes(c => {
    const d = A.PLAYER.getResult(c, 'player').persistentData
    d.putString('smug_dest', '')
    d.putDouble('smug_next', 0)
    d.putInt('smug_done', 0)
    return 1
  })))
  e.register(cmd)
})
