// The Emperor's camp on Arrakis (dune:imperial_hutment, tools/place_emperor.py): the suspensor column.
// The court is woken from the markers of the template (tagged emp_*, never dune_spawn: dune_camps.js would sweep them
// away). Closed until /dune_emperor on: the camp is there, without people nor text, and the mission
// (dune_story_z_emperor.js) is not offered.
// Right-click the lodestone at the centre of the hall to rise to the ship hanging above, and the lodestone of its lower
// deck to come down. The two stand on the axis of the template, EMP_RISE blocks apart, however the place is turned.

const EMP_RISE = 38          // gen: place_emperor.py LIFT
const EMP_STRUCTURE = 'dune:imperial_hutment'

function empInside(level, x, y, z) {
  try {
    let found = level.structureManager()['getStructureWithPieceAt(net.minecraft.core.BlockPos,net.minecraft.tags.TagKey)'](new ArkPos(x, y, z), ArkTagKey.create(ArkRegistries.STRUCTURE, ArkRL.parse(EMP_STRUCTURE)))
    return !!found && found.isValid() == true
  } catch (err) { console.error('[dune] the Emperor\'s column was not read: ' + err); return false }
}

// the floor the column would set one down on: up from the hall, down from the ship; null if it is not there or is blocked
function empLanding(level, x, y, z) {
  for (let way of [EMP_RISE, -EMP_RISE]) {
    let to = y + way
    if (String(level.getBlock(x, to, z).id) != 'minecraft:lodestone') continue
    let free = [1, 2].every(h => String(level.getBlock(x, to + h, z).id) == 'minecraft:air')
    return free ? to : null
  }
  return null
}

BlockEvents.rightClicked('minecraft:lodestone', e => {
  let p = e.player, b = e.block
  if (!p || String(e.hand) != 'MAIN_HAND' || String(e.item.id) == 'minecraft:compass') return
  if (!empInside(p.level, b.x, b.y, b.z)) return
  let to = empLanding(p.level, b.x, b.y, b.z)
  if (to === null) return
  p.fallDistance = 0
  p.teleportTo(b.x + 0.5, to + 1, b.z + 0.5)
  p.server.runCommandSilent(`execute at ${p.username} run playsound minecraft:block.beacon.power_select player ${p.username} ~ ~ ~ 0.7 1.6`)
  e.cancel()
})

// the pads are not to be carried off: without them the ship could not be reached
BlockEvents.broken('minecraft:lodestone', e => {
  if (e.player && !e.player.creative && empInside(e.player.level, e.block.x, e.block.y, e.block.z)) e.cancel()
})
// nor blown up (a lodestone withstands no more than stone): nothing explodes inside the Emperor's camp
LevelEvents.beforeExplosion(e => {
  if (e.level.getServer() && empInside(e.level, Math.floor(e.x), Math.floor(e.y), Math.floor(e.z))) e.cancel()
})

// ---------- the court ----------
const EMP_SPOT = [46, 40]    // before the steps of the throne, as saved (x east, z south)
const EMP_WHO = ['shaddam', 'irulan', 'reverend_mother', 'fenring', 'sardaukar_bashar', 'sardaukar_guard']
const EMP_FOE = -20          // standing with House Corrino at which the audience is refused

const empOpen = s => s.persistentData.getInt('emp_open') == 1
// read by eraShows (dune_eras.js)
const empShut = (s, id) => String(id).indexOf('emp_') == 0 && !empOpen(s)
const empEnemy = p => getRep(p, 'corrino') <= EMP_FOE
const empOwed = s => String(s.persistentData.getString('emp_owed')).split(',').filter(n => n != '')

// called by opsPlaces (dune_ops.js); false: the place is found or drawn as any other
function empPlace(s, places, name, from, run, dim) {
  if (name != 'emp_camp' || !empOpen(s)) return false
  let at = opsFind(s, 'imperial_hutment', from.x, from.z, dim)
  if (!at) return false
  let start = stpStart(s, 'imperial_hutment', at)
  if (!start) return false
  stpMove(at, start, EMP_SPOT)
  places[name] = at
  return true
}

function empWake(s, p) {
  const at = `execute at ${p.username} as @e[type=marker,distance=..64,tag=`
  if (!resultat(s, `${at}emp,limit=1] if entity @s`)) return
  // the message of the place, once for each player
  if (!p.persistentData.empSeen) {
    p.persistentData.empSeen = 1
    p.tell(TR(empEnemy(p) ? 'emp.refused' : 'emp.seen').color(empEnemy(p) ? 'red' : 'aqua'))
  }
  EMP_WHO.forEach(who => {
    const run = c => s.runCommandSilent(`${at}emp_${who}] at @s ${c}`)
    const made = `@e[type=easy_npc:humanoid,tag=dune_npc_${who},distance=..1.5]`
    run(`run easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/${who}.npc.snbt ~ ~ ~`)
    // its own tag instead of the common one: the lines of the other places (dune_acts.js) are not said here
    run(`run tag ${made} add emp_who_${who}`)
    run(`run tag @e[type=easy_npc:humanoid,tag=emp_who_${who},distance=..1.5] remove dune_npc_${who}`)
    // the marker goes only once somebody stands there
    run(`if entity @e[tag=emp_who_${who},distance=..1.5] run kill @s`)
  })
}

// closed again: the court goes back to being markers
function empSleep(s, p) {
  EMP_WHO.forEach(who => {
    const there = `execute at ${p.username} as @e[tag=emp_who_${who},distance=..128] at @s run `
    s.runCommandSilent(`${there}summon minecraft:marker ~ ~ ~ {Tags:["emp","emp_${who}"]}`)
    s.runCommandSilent(`${there}kill @s`)
  })
}

function empTalk(p, who) {
  if (empEnemy(p)) return sietchSays(p, who, TR('emp.refused.' + (who == 'sardaukar_guard' || who == 'sardaukar_bashar' ? 'guard' : 'court')))
  const won = who == 'shaddam' && opsLoad(p.server).done.emp_audience
  sietchSays(p, who, TR('emp.say.' + who + (won ? '.won' : '')))
  // the head of a House who has all it takes claims the throne here (dune_ladder.js); after the words, in the same window
  if (won && typeof ladCourt == 'function') p.server.scheduleInTicks(1, () => ladCourt(p.server, p))
}

ItemEvents.entityInteracted(e => {
  const p = e.player, t = e.target
  if (!p || !t || String(e.hand) != 'MAIN_HAND') return
  const who = EMP_WHO.filter(w => t.tags.contains('emp_who_' + w) == true)[0]
  if (!who || !empOpen(p.server)) return
  empTalk(p, who)
  e.cancel()
})

// ---------- the reward and the loss ----------
// called by opsClose (dune_ops.js)
function empClose(s, run, won, first) {
  if (run.id != 'emp_audience') return
  if (!won) {
    opsTeam(run).forEach(name => { let p = playerNamed(s, name); if (p) addRep(p, -10, 'mission', 'corrino') })
    return
  }
  if (!first) return
  const owed = empOwed(s)
  opsTeam(run).forEach(name => { if (owed.indexOf(name) < 0) owed.push(name) })
  s.persistentData.putString('emp_owed', owed.join(','))
  s.players.forEach(p => empReward(s, p))
}

// the court coat, once for each player; kept for later for who is away or held as an enemy
function empReward(s, p) {
  const owed = empOwed(s), name = String(p.username)
  if (owed.indexOf(name) < 0 || empEnemy(p)) return
  s.persistentData.putString('emp_owed', owed.filter(n => n != name).join(','))
  if (p.persistentData.empCoat) return
  p.persistentData.empCoat = 1
  let parts = ['helmet', 'chestplate', 'leggings', 'boots']
  parts.forEach(k => p.give(Item.of('dune:emperor_' + k)))
  p.tell(TR('emp.coat').color('gold'))
}

ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 40 != 37) return
  s.players.forEach(p => {
    empReward(s, p)
    // 'emp_used': the camp of a world that never opened it has nobody to put away
    if (!s.persistentData.getInt('emp_used') || dvKeyOfDim(p.level.dimension) != 'arrakis') return
    empOpen(s) ? empWake(s, p) : empSleep(s, p)
  })
})

ServerEvents.commandRegistry(e => {
  const { commands: Commands } = e
  const set = (ctx, open) => {
    ctx.source.server.persistentData.putInt('emp_open', open ? 1 : 0)
    ctx.source.server.persistentData.putInt('emp_used', 1)
    ctx.source.sendSystemMessage(TR(open ? 'emp.open' : 'emp.closed').color(open ? 'green' : 'gray'))
    return 1
  }
  e.register(Commands.literal('dune_emperor').requires(src => src.hasPermission(2))
    .then(Commands.literal('on').executes(ctx => set(ctx, true)))
    .then(Commands.literal('off').executes(ctx => set(ctx, false))))
})
